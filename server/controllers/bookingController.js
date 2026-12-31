const Booking = require('../models/Booking');
const User = require('../models/User');
const jwt = require('jsonwebtoken');
const RoutingRule = require('../models/RoutingRule');
const VehicleConfig = require('../models/VehicleConfig');
const Hub = require('../models/Hub');
const Transaction = require('../models/Transaction');
const razorpayService = require('../services/razorpayService');
const { ensureUserPickupOtp, resolveCustomerForBooking, generateUniquePickupOtp } = require('../utils/pickupOtpHelper');

// Calculate distance based on pincode difference (Mock implementation)
const calculateMockDistance = (pin1, pin2) => {
  // If pincodes are same, it's very local. If different, we mock a distance based on the absolute difference.
  if (pin1 === pin2) return 10;
  const diff = Math.abs(parseInt(pin1) - parseInt(pin2));
  return Math.min(diff, 1500); // cap at 1500km
};

exports.createBooking = async (req, res) => {
  try {
    const bookingData = req.body;

    const pickupPin = bookingData.pickupLocation.pincode;
    const dropPin = bookingData.dropLocation.pincode;
    
    // Check Allow List and Routing Overrides
    const routingRule = await RoutingRule.findOne({ originPincode: pickupPin, destPincode: dropPin });
    
    // Default to open unless explicitly blocked
    if (routingRule && !routingRule.isAllowed) {
      return res.status(400).json({ 
        success: false, 
        error: `Service is not available between postcodes ${pickupPin} and ${dropPin}.` 
      });
    }

    const distance = calculateMockDistance(pickupPin, dropPin);

    // Delivery Type Routing
    let deliveryType = 'Intercity Hub-and-Spoke';
    
    // Apply Admin Override if present
    if (routingRule && routingRule.overrideDeliveryType) {
      deliveryType = routingRule.overrideDeliveryType;
    } else {
      // Default Distance Rules
      if (distance <= 10) deliveryType = 'Local Direct';
      else if (distance <= 65) deliveryType = 'Local Transshipment';
    }
    
    const isIntracity = deliveryType !== 'Intercity Hub-and-Spoke';
    
    // Vehicle Auto-Suggestion based on Configs
    const actualWeight = bookingData.packageDetails.weight || 0;
    const volWeight = bookingData.packageDetails.dimensions ? 
      (bookingData.packageDetails.dimensions.length * bookingData.packageDetails.dimensions.width * bookingData.packageDetails.dimensions.height) / 5000 : 0;
    
    // Fallback defaults
    let vehicleType = 'Heavy Vehicle';
    
    // Fetch configs sorted by maxWeight ascending to find the smallest suitable vehicle
    const vehicleConfigs = await VehicleConfig.find({ isActive: true }).sort({ maxWeight: 1 });
    
    if (vehicleConfigs.length > 0) {
      // Find the first vehicle that can handle BOTH actual and volumetric weight (or just use actual)
      const suitableVehicle = vehicleConfigs.find(v => v.maxWeight >= Math.max(actualWeight, volWeight));
      if (suitableVehicle) {
        vehicleType = suitableVehicle.vehicleType;
      } else {
        // If it exceeds all, pick the largest (which is the last one in the sorted list)
        vehicleType = vehicleConfigs[vehicleConfigs.length - 1].vehicleType;
      }
    } else {
      // Hardcoded fallback if DB is empty
      if (actualWeight <= 20) vehicleType = 'Scooter';
      else if (actualWeight <= 90) vehicleType = 'Mini 3W';
      else if (actualWeight <= 500) vehicleType = '3 Wheeler';
      else if (actualWeight <= 750) vehicleType = 'Tata Ace';
      else if (actualWeight <= 1200) vehicleType = 'Pickup 8ft';
      else if (actualWeight <= 1700) vehicleType = 'Pickup 9ft';
      else if (actualWeight <= 3500) vehicleType = '14ft';
      else vehicleType = '17ft';
    }

    // Check client requested vehicle
    const clientVehicle = bookingData.metadata?.vehicleType || bookingData.vehicleType;
    if (clientVehicle) {
      vehicleType = clientVehicle;
    }

    const HEAVY_TRUCK_VEHICLES = ['Pickup 8ft', 'Pickup 9ft', '14ft', '14ft Truck', '17ft', '17ft Truck'];
    const requestedMode = bookingData.deliveryMode;
    let deliveryMode = 'DIRECT_INTRACITY';
    if (!isIntracity) {
      if (requestedMode === 'DIRECT_OUTSTATION' || (HEAVY_TRUCK_VEHICLES.includes(vehicleType) && requestedMode !== 'HUB_RELAY')) {
        deliveryMode = 'DIRECT_OUTSTATION';
        deliveryType = 'Direct Outstation Truck';
      } else {
        deliveryMode = 'HUB_RELAY';
      }
    }
    bookingData.deliveryMode = deliveryMode;

    let sourceHubId = null;
    let destHubId = null;
    let sourceHubDistKm = 0;

    if (deliveryMode === 'HUB_RELAY') {
      deliveryType = 'Intercity Hub-and-Spoke';
      const hubs = await Hub.find({ isActive: true });
      if (hubs.length > 0) {
        const calcDistKm = (lat1, lng1, lat2, lng2) => {
          if (lat1 == null || lng1 == null || lat2 == null || lng2 == null) return Infinity;
          const toRad = (v) => (v * Math.PI) / 180;
          const R = 6371;
          const dLat = toRad(lat2 - lat1);
          const dLon = toRad(lng2 - lng1);
          const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
          return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        };
        const findNearestWithDist = (lat, lng) => {
          let best = hubs[0];
          let bestDist = Infinity;
          for (const h of hubs) {
            const d = calcDistKm(lat, lng, h.address?.lat, h.address?.lng);
            if (d < bestDist) {
              bestDist = d;
              best = h;
            }
          }
          return { hub: best, distKm: Number.isFinite(bestDist) ? Number(bestDist.toFixed(1)) : 0 };
        };
        const pLat = Number(bookingData.pickupLocation?.lat);
        const pLng = Number(bookingData.pickupLocation?.lng);
        const dLat = Number(bookingData.dropLocation?.lat);
        const dLng = Number(bookingData.dropLocation?.lng);
        const nearestSource = findNearestWithDist(isNaN(pLat) ? null : pLat, isNaN(pLng) ? null : pLng);
        const nearestDest = findNearestWithDist(isNaN(dLat) ? null : dLat, isNaN(dLng) ? null : dLng);
        sourceHubId = nearestSource.hub?._id || hubs[0]._id;
        sourceHubDistKm = nearestSource.distKm;
        destHubId = nearestDest.hub?._id || (hubs.length > 1 ? hubs[1]._id : hubs[0]._id);
      }
    } else {
      deliveryType = 'Within City';
    }

    bookingData.metadata = { 
      intracity: isIntracity,
      deliveryType,
      vehicleType,
      sourceHub: sourceHubId,
      destinationHub: destHubId
    };

    // Structured 3-Charge Payment Flow (PREPAID vs TO_PAY)
    const rawTotal = Number(bookingData.pricing?.total) || 0;
    const flowMode = (bookingData.paymentFlow?.payment_mode === 'TO_PAY' || bookingData.payment?.payer === 'Receiver') ? 'TO_PAY' : 'PREPAID';
    const isOnlinePaid = bookingData.payment?.status === 'Completed' && bookingData.payment?.mode !== 'Cash';
    const nowTs = new Date();

    if (deliveryMode === 'HUB_RELAY') {
      const pCharge = bookingData.paymentFlow?.pickup_charge != null
        ? Number(bookingData.paymentFlow.pickup_charge)
        : Math.max(rawTotal >= 100 ? 40 : 0, Math.round(rawTotal * 0.25));
      const lmCharge = bookingData.paymentFlow?.last_mile_charge != null
        ? Number(bookingData.paymentFlow.last_mile_charge)
        : Math.max(rawTotal >= 100 ? 40 : 0, Math.round(rawTotal * 0.20));
      const sCharge = bookingData.paymentFlow?.shipment_charge != null
        ? Number(bookingData.paymentFlow.shipment_charge)
        : Math.max(0, rawTotal - pCharge - lmCharge);

      bookingData.paymentFlow = {
        payment_mode: flowMode,
        pickup_charge: pCharge,
        shipment_charge: sCharge,
        last_mile_charge: lmCharge,
        pickup_payment: {
          status: isOnlinePaid ? 'PAID' : 'PENDING',
          method: isOnlinePaid ? 'ONLINE' : 'NONE',
          payment_by: 'SENDER',
          collected_by: isOnlinePaid ? 'ONLINE' : 'NONE',
          ...(isOnlinePaid ? { collected_at: nowTs } : {})
        },
        shipment_payment: flowMode === 'PREPAID'
          ? {
              status: isOnlinePaid ? 'PAID' : 'PENDING',
              method: isOnlinePaid ? 'ONLINE' : 'NONE',
              payment_by: 'SENDER',
              collected_by: isOnlinePaid ? 'ONLINE' : 'NONE',
              ...(isOnlinePaid ? { collected_at: nowTs } : {})
            }
          : {
              status: 'PENDING',
              method: 'NONE',
              payment_by: 'RECEIVER',
              collected_by: 'NONE'
            },
        last_mile_payment: {
          status: 'PENDING',
          method: 'NONE',
          payment_by: 'RECEIVER',
          collected_by: 'NONE'
        }
      };
    } else {
      bookingData.paymentFlow = {
        payment_mode: flowMode,
        pickup_charge: 0,
        shipment_charge: rawTotal,
        last_mile_charge: 0,
        pickup_payment: { status: 'PAID', method: 'ONLINE', payment_by: 'SENDER', collected_by: 'NONE' },
        shipment_payment: {
          status: isOnlinePaid ? 'PAID' : 'PENDING',
          method: isOnlinePaid ? 'ONLINE' : 'NONE',
          payment_by: flowMode === 'TO_PAY' ? 'RECEIVER' : 'SENDER',
          collected_by: isOnlinePaid ? 'ONLINE' : 'NONE',
          ...(isOnlinePaid ? { collected_at: nowTs } : {})
        },
        last_mile_payment: { status: 'PAID', method: 'ONLINE', payment_by: 'RECEIVER', collected_by: 'NONE' }
      };
    }

    // Helper Fee Calculation
    let helperFee = 0;
    if (bookingData.helpers?.needed) {
      const count = Number(bookingData.helpers.count) || 1;
      let rawWorkType = bookingData.helpers.workType || 'Load & Unload';
      if (rawWorkType === 'Both Load & Unload' || rawWorkType === 'Both') rawWorkType = 'Load & Unload';
      const ratePerHelper = (rawWorkType === 'Load & Unload') ? 350 : 200;
      helperFee = count * ratePerHelper;
      const helperPayout = Math.round(helperFee * 0.80);
      bookingData.helpers = {
        needed: true,
        count,
        workType: rawWorkType,
        ratePerHelper,
        totalFee: helperFee,
        helperPayout: helperPayout
      };
    } else {
      bookingData.helpers = {
        needed: false,
        count: 0,
        workType: 'None',
        ratePerHelper: 0,
        totalFee: 0,
        helperPayout: 0
      };
    }

    // Dynamic Vehicle Pricing Calculation from VehicleConfig in DB
    const vConfig = await VehicleConfig.findOne({ vehicleType });
    let baseCharge = vConfig?.baseFare || (isIntracity ? 50 : 200);
    const baseKm = vConfig?.baseKm || (isIntracity ? 3 : 10);
    const perKmRate = vConfig?.perKm || (isIntracity ? 7 : 15);
    const extraKm = Math.max(0, distance - baseKm);
    const distanceCharge = Math.round(extraKm * perKmRate);
    
    let volumetricWeight = 0;
    if (bookingData.packageDetails?.dimensions && bookingData.packageDetails.dimensions.length) {
      const { length, width, height } = bookingData.packageDetails.dimensions;
      volumetricWeight = (length * width * height) / 5000;
    }
    
    const chargeableWeight = Math.max(actualWeight, volumetricWeight);
    const weightCharge = chargeableWeight > (vConfig?.maxWeight || 50) ? (chargeableWeight - (vConfig?.maxWeight || 50)) * 10 : 0;
    
    let speedModifier = 1;
    if (bookingData.preferences && bookingData.preferences.speed === 'Express') {
      speedModifier = 1.5;
    }

    const totalBeforeSpeed = baseCharge + distanceCharge + weightCharge;
    const calculatedTotal = Math.round(totalBeforeSpeed * speedModifier) + helperFee;
    const finalTotal = bookingData.pricing?.total ? Number(bookingData.pricing.total) : calculatedTotal;

    // Single Admin Commission cut ALWAYS taken once from Total Customer Bill
    const { ensureCommissionConfig } = require('../models/CommissionConfig');
    const commCfg = await ensureCommissionConfig();
    const adminPct = Number(commCfg?.riderCommissionPercent ?? 20);
    const adminCommission = Math.round(finalTotal * (adminPct / 100));
    const partnerPool = Math.max(0, finalTotal - adminCommission);

    let computedRiderPayout = partnerPool; // Direct (Intracity / Outstation) gets full 80% Partner Pool
    if (deliveryMode === 'HUB_RELAY') {
      // Pickup Captain gets exact distance-based fare (Pickup -> Nearest Hub) with NO extra 20% cut
      const firstMileExtraKm = Math.max(0, sourceHubDistKm - baseKm);
      const firstMileFare = Math.round(baseCharge + (firstMileExtraKm * perKmRate));
      computedRiderPayout = Math.min(partnerPool, firstMileFare);
    }

    bookingData.pricing = {
      base: baseCharge,
      distance: distanceCharge,
      weight: weightCharge,
      volumetric: volumetricWeight,
      helperFee: helperFee,
      riderPayout: computedRiderPayout,
      helperPayout: bookingData.helpers?.helperPayout || 0,
      total: finalTotal
    };

    bookingData.commissionSplit = {
      ...(bookingData.commissionSplit || {}),
      totalAdminCommission: adminCommission,
      riderNet: computedRiderPayout
    };

    // Tracking & Confirmation Rules
    // Generate Unique Tracking ID
    const trackingId = 'ZYP' + Math.random().toString().slice(2, 10);
    bookingData.trackingId = trackingId;
    bookingData.status = 'Booking Confirmed';

    // Assign customer's permanent unique 4-digit Pickup OTP
    const customerUser = await resolveCustomerForBooking({
      authHeader: req.headers.authorization,
      senderId: bookingData.sender,
      phone: bookingData.senderDetails?.phone || bookingData.customerPhone,
      email: bookingData.senderDetails?.email || bookingData.customerEmail
    });
    if (customerUser && !bookingData.sender) {
      bookingData.sender = customerUser._id;
    }

    // Apply Rewards Wallet discount if requested and customer has available balance
    if (customerUser && bookingData.useWallet && (Number(customerUser.customerWallet?.balance) || 0) > 0) {
      try {
        const { ensureReferralConfig } = require('../models/ReferralConfig');
        const refCfg = await ensureReferralConfig();
        const maxPerOrder = Number(refCfg?.maxWalletUsagePerOrder) || 50;
        const walletBal = Number(customerUser.customerWallet?.balance) || 0;
        const walletDiscount = Math.min(walletBal, maxPerOrder, bookingData.pricing.total);
        if (walletDiscount > 0) {
          if (!customerUser.customerWallet) customerUser.customerWallet = { balance: 0, transactions: [] };
          customerUser.customerWallet.balance = Math.max(0, walletBal - walletDiscount);
          customerUser.customerWallet.transactions.push({
            title: `Used on Order #${trackingId}`,
            amount: walletDiscount,
            type: 'debit',
            createdAt: new Date()
          });
          await customerUser.save();
          bookingData.pricing.walletDiscount = walletDiscount;
          bookingData.pricing.total = Math.max(0, bookingData.pricing.total - walletDiscount);
        }
      } catch (wErr) {
        console.warn('Wallet discount apply skipped:', wErr.message);
      }
    }
    const permanentPickupOtp = customerUser
      ? await ensureUserPickupOtp(customerUser)
      : await generateUniquePickupOtp();
    bookingData.pickupOtp = permanentPickupOtp;
    bookingData.proofOfDelivery = { otp: permanentPickupOtp };

    // Dynamic Rapido-style Instant ETA calculation (No hardcoded multi-day delays for city deliveries)
    const estMinutes = Math.max(12, Math.min(75, Math.round((distance || 5) * 3 + 8)));
    if (isIntracity || distance <= 60) {
      bookingData.eta = `Arriving in ~${estMinutes} mins`;
    } else {
      bookingData.eta = `Intercity Delivery (~${Math.max(2, Math.ceil(distance / 50))} hrs)`;
    }

    bookingData.trackingHistory = [
      { status: 'Booking Confirmed', location: 'System', description: 'Booking received and verified.' }
    ];

    let verifiedPaymentRef = null;
    let verifiedOrderRef = null;
    if (bookingData.payment?.razorpayPaymentId && bookingData.payment?.razorpayOrderId && bookingData.payment?.razorpaySignature) {
      const isValidPayment = razorpayService.verifyPaymentSignature({
        orderId: bookingData.payment.razorpayOrderId,
        paymentId: bookingData.payment.razorpayPaymentId,
        signature: bookingData.payment.razorpaySignature
      });
      if (!isValidPayment) {
        return res.status(400).json({ success: false, error: 'Invalid Razorpay payment signature.' });
      }
      verifiedPaymentRef = bookingData.payment.razorpayPaymentId;
      verifiedOrderRef = bookingData.payment.razorpayOrderId;
      bookingData.payment = {
        mode: bookingData.payment.mode || 'UPI',
        status: 'Completed',
        payer: bookingData.payment.payer || 'Sender',
        transactionId: verifiedPaymentRef,
        razorpayOrderId: verifiedOrderRef
      };
    }

    const booking = new Booking(bookingData);
    await booking.save();

    if (verifiedPaymentRef) {
      try {
        const existingTx = await Transaction.findOne({ referenceId: verifiedPaymentRef });
        if (!existingTx) {
          const paidAmount = booking.pricing?.total || bookingData.pricing?.total || 0;
          await Transaction.create({
            booking: booking._id,
            type: 'Payment',
            method: 'Online',
            amount: paidAmount,
            netAmount: paidAmount,
            status: 'Completed',
            referenceId: verifiedPaymentRef,
            notes: `Razorpay Order ${verifiedOrderRef}`
          });
        }
      } catch (txErr) {
        console.error('Failed to log Razorpay booking transaction:', txErr.message);
      }
    }

    // Automated Notifications & Invoice Dispatch via NotificationService
    const NotificationService = require('../services/notificationService');
    const customerPhone = bookingData.senderDetails?.phone || bookingData.customerPhone;
    const customerEmail = bookingData.senderDetails?.email || bookingData.customerEmail;
    const receiverPhone = bookingData.receiver?.phone;
    const receiverEmail = bookingData.receiver?.email;

    try {
      NotificationService.notifyBookingConfirmed(booking, customerPhone, customerEmail);
      
      if (receiverPhone) {
        const trackingUrl = `${NotificationService.getFrontendBaseUrl()}/track/${trackingId}`;
        NotificationService.sendSMS(
          receiverPhone, 
          `Hi ${bookingData.receiver?.name || 'there'}! A parcel (${trackingId}) was booked for you by ${bookingData.senderDetails?.name || 'Sender'}. Track live: ${trackingUrl}`
        );
        NotificationService.sendWhatsApp(
          receiverPhone,
          `Hi ${bookingData.receiver?.name || ''}! A parcel (${trackingId}) is on its way to you. Track live: ${trackingUrl}`
        );
      }
    } catch (notifErr) {
      console.error('Notification dispatch error:', notifErr.message);
    }

    // Automatically Broadcast to nearby riders (include vehicleType metadata so clients can filter cleanly)
    try {
      const socketService = require('../socket');
      const io = socketService.getIO();
      io.to('available_riders').emit('new_booking_available', {
        bookingId: booking._id,
        pickupLocation: booking.pickupLocation,
        dropLocation: booking.dropLocation,
        packageDetails: booking.packageDetails,
        pricing: booking.pricing,
        metadata: booking.metadata,
        vehicleType: booking.metadata?.vehicleType || '',
        deliveryMode: booking.deliveryMode
      });
      console.log(`[Socket] Broadcasted new booking ${trackingId} (${booking.metadata?.vehicleType || 'N/A'}) to available riders.`);
    } catch (e) {
      console.log('[Socket] Not initialized or failed to broadcast.');
    }

    // High-Priority FCM Push Notification with Buzzer Sound ONLY to matching vehicle Captains
    try {
      const fcmService = require('../services/fcmService');
      const User = require('../models/User');

      const normalizeVehicleBucket = (raw = '') => {
        const s = String(raw || '').trim().toLowerCase();
        if (!s) return '';
        if (s.includes('bike') || s.includes('scooter') || s.includes('2-wheeler') || s.includes('2 wheeler') || s.includes('two wheeler') || s.includes('two-wheeler')) return '2w';
        if (s.includes('3w') || s.includes('3 wheeler') || s.includes('3-wheeler') || s.includes('three wheeler') || s.includes('auto')) return '3w';
        if (s.includes('tata ace') || s.includes('ace')) return 'tata_ace';
        if (s.includes('8ft')) return 'pickup_8ft';
        if (s.includes('9ft')) return 'pickup_9ft';
        if (s.includes('14ft')) return 'truck_14ft';
        if (s.includes('17ft')) return 'truck_17ft';
        return s;
      };

      const bookingVehicleRaw = booking.metadata?.vehicleType || '';
      const bookingVehicleBucket = normalizeVehicleBucket(bookingVehicleRaw);

      const activeCaptains = await User.find({
        role: 'Rider',
        isActive: true,
        fcmToken: { $exists: true, $ne: null }
      }).select('fcmToken riderDetails.vehicleType riderDetails.partnerMode riderDetails.localAndHubOnly');

      const matchedCaptains = activeCaptains.filter((c) => {
        const rd = c.riderDetails || {};
        // Helper-only partners only receive alerts when helpers are requested
        if (rd.partnerMode === 'Helper') {
          return Boolean(booking.helpers?.needed);
        }
        // Respect "Local & Hub Trips Only" preference for long-distance Direct Outstation jobs
        if (rd.localAndHubOnly && booking.deliveryMode === 'DIRECT_OUTSTATION') {
          return false;
        }
        // Strict vehicle type matching so e.g. 14ft Truck orders never ring 2-Wheeler phones
        const captainVehicleBucket = normalizeVehicleBucket(rd.vehicleType);
        if (!bookingVehicleBucket || !captainVehicleBucket) return false;
        return captainVehicleBucket === bookingVehicleBucket;
      });

      const fcmTokens = [...new Set(matchedCaptains.map(c => c.fcmToken).filter(Boolean))];
      if (fcmTokens.length > 0) {
        // Immediate ring at t = 0s
        fcmService.sendOrderBuzzerNotification(fcmTokens, booking);
        console.log(`[FCM] Dispatched ${bookingVehicleRaw} order buzzer alert to ${fcmTokens.length} matching captain device(s) (skipped ${activeCaptains.length - matchedCaptains.length} non-matching).`);

        // Continuous background buzzer loop: re-ring every 6s (up to 5 more times = 30s total)
        // Automatically stops the instant ANY captain accepts or cancels the order
        const bookingIdForLoop = booking._id;
        let ringAttempt = 0;
        const maxExtraRings = 5;
        const repeatTimer = setInterval(async () => {
          ringAttempt += 1;
          try {
            const latestBooking = await Booking.findById(bookingIdForLoop).select('status').lean();
            if (!latestBooking || latestBooking.status !== 'Booking Confirmed') {
              clearInterval(repeatTimer);
              console.log(`[FCM] Stopped buzzer loop for ${bookingIdForLoop} (status: ${latestBooking?.status || 'deleted'}).`);
              return;
            }
            await fcmService.sendOrderBuzzerNotification(fcmTokens, booking);
            console.log(`[FCM] Repeat buzzer ring #${ringAttempt} sent for ${trackingId} (${bookingVehicleRaw}).`);
          } catch (loopErr) {
            console.warn('[FCM] Repeat buzzer check error:', loopErr.message);
          }
          if (ringAttempt >= maxExtraRings) {
            clearInterval(repeatTimer);
          }
        }, 6000);
        if (typeof repeatTimer.unref === 'function') repeatTimer.unref();
      } else {
        console.log(`[FCM] No matching ${bookingVehicleRaw} captain devices with FCM token found (checked ${activeCaptains.length} total).`);
      }
    } catch (fcmErr) {
      console.error('[FCM] Error dispatching FCM buzzer notification:', fcmErr.message);
    }

    res.status(201).json({
      success: true,
      message: 'Booking created successfully',
      data: booking
    });

  } catch (error) {
    console.error('Error creating booking:', error);
    res.status(500).json({ success: false, error: 'Failed to create booking', details: error.message });
  }
};

exports.getMyBookings = async (req, res) => {
  try {
    let userId = req.user?.id || req.user?._id;

    if (!userId && req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      const token = req.headers.authorization.split(' ')[1];
      if (token && token !== 'null' && token !== 'undefined') {
        try {
          const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret');
          userId = decoded.id || decoded._id;
        } catch (err) {
          return res.status(200).json({ success: true, data: [] });
        }
      }
    }

    if (!userId) {
      return res.status(200).json({ success: true, data: [] });
    }

    const user = await User.findById(userId).select('phone').lean();
    const query = user?.phone
      ? { $or: [{ sender: userId }, { 'senderDetails.phone': user.phone }] }
      : { sender: userId };

    const bookings = await Booking.find(query)
      .populate('sender', 'name phone email pickupOtp')
      .sort({ createdAt: -1 })
      .limit(20);
    
    res.status(200).json({
      success: true,
      data: bookings
    });
  } catch (error) {
    console.error('Error fetching bookings:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch bookings' });
  }
};

exports.getBookingDetails = async (req, res) => {
  try {
    const id = req.params.id;
    let booking;
    
    // Check if it's a tracking ID (ZYP... or ZGO...) or an ObjectId
    if (id.startsWith('ZYP') || id.startsWith('ZGO')) {
      booking = await Booking.findOne({ trackingId: id })
        .populate('currentRider', 'name phone photoUrl avatar riderDetails')
        .populate('assignedRider', 'name phone photoUrl avatar riderDetails')
        .populate('sender', 'name phone email pickupOtp');
    } else {
      booking = await Booking.findById(id)
        .populate('currentRider', 'name phone photoUrl avatar riderDetails')
        .populate('assignedRider', 'name phone photoUrl avatar riderDetails')
        .populate('sender', 'name phone email pickupOtp');
    }
    
    if (!booking) {
      return res.status(404).json({ success: false, error: 'Booking not found' });
    }
    
    res.status(200).json({
      success: true,
      data: booking
    });
  } catch (error) {
    console.error('Error fetching booking details:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch booking details' });
  }
};

exports.cancelBooking = async (req, res) => {
  try {
    const { id } = req.params;
    const booking = await Booking.findById(id);
    
    if (!booking) {
      return res.status(404).json({ success: false, error: 'Booking not found' });
    }

    if (booking.status === 'Cancelled') {
      return res.status(400).json({ success: false, error: 'Booking is already cancelled' });
    }

    // Customer can cancel anytime before package is picked up (even after rider accepted / arrived at pickup)
    const nonCancellableStatuses = [
      'Picked Up', 'Source Hub Received', 'Sorted', 'Partner Handover',
      'In Transit', 'Destination Hub Received', 'Out for Delivery',
      'Delivered', 'Returned'
    ];

    if (nonCancellableStatuses.includes(booking.status)) {
      return res.status(400).json({ success: false, error: 'Cancellation not permitted once parcel is picked up.' });
    }

    const previousRiderId = booking.assignedRider || booking.currentRider?._id || booking.currentRider;
    booking.status = 'Cancelled';
    booking.assignedRider = null;
    booking.trackingHistory.push({
      status: 'Cancelled',
      location: 'System',
      description: 'Booking cancelled by customer.'
    });

    await booking.save();

    // Broadcast cancellation via Socket.io to rider and tracking rooms
    try {
      const socketService = require('../socket');
      const io = socketService.getIO();
      if (io) {
        const payload = {
          bookingId: booking._id,
          trackingId: booking.trackingId,
          message: 'Order has been cancelled by the customer.'
        };

        if (previousRiderId) {
          io.to(`rider_${previousRiderId}`).emit('booking_cancelled', payload);
        }
        io.to(`booking_${booking._id}`).emit('booking_cancelled', payload);
        io.to(`track_${booking.trackingId}`).emit('booking_cancelled', payload);
        io.to('available_riders').emit('booking_removed', payload);
        io.to('available_riders').emit('booking_cancelled', payload);
        io.emit('booking_cancelled', payload);
        io.emit('booking_removed', payload);
      }
    } catch (sErr) {
      console.warn('Socket broadcast warning on cancel:', sErr.message);
    }

    res.status(200).json({
      success: true,
      message: 'Booking cancelled successfully.',
      data: booking
    });

  } catch (error) {
    console.error('Error cancelling booking:', error);
    res.status(500).json({ success: false, error: 'Failed to cancel booking' });
  }
};

exports.resolveMapLink = async (req, res) => {
  try {
    const rawUrl = String(req.query.url || '').trim();
    if (!rawUrl) {
      return res.status(400).json({ success: false, error: 'URL is required' });
    }
    let parsed;
    try {
      parsed = new URL(rawUrl);
    } catch (e) {
      return res.status(400).json({ success: false, error: 'Invalid URL' });
    }
    const allowedHosts = ['maps.app.goo.gl', 'goo.gl', 'maps.google.com', 'www.google.com', 'google.com'];
    if (!allowedHosts.includes(parsed.hostname.toLowerCase())) {
      return res.status(400).json({ success: false, error: 'Unsupported map host' });
    }

    const response = await fetch(rawUrl, {
      method: 'GET',
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
      }
    });
    const finalUrl = response.url || rawUrl;

    const patterns = [
      /@(-?\d+\.\d+),(-?\d+\.\d+)/,
      /[?&](?:q|query|ll)=(-?\d+\.\d+),(-?\d+\.\d+)/,
      /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/
    ];
    let lat = null;
    let lng = null;
    for (const p of patterns) {
      const m = finalUrl.match(p);
      if (m) {
        lat = parseFloat(m[1]);
        lng = parseFloat(m[2]);
        break;
      }
    }

    // Extract place name / formatted address from /maps/place/<ADDRESS>/
    let placeAddress = '';
    const placeMatch = finalUrl.match(/\/maps\/place\/([^/]+)/i);
    if (placeMatch && placeMatch[1]) {
      try {
        placeAddress = decodeURIComponent(placeMatch[1].replace(/\+/g, ' ')).trim();
      } catch {
        placeAddress = placeMatch[1].replace(/\+/g, ' ').trim();
      }
    }

    // Fallback 1: If we have placeAddress from /maps/place/..., geocode it first (avoids server-IP viewport coords in HTML)
    if ((lat === null || lng === null) && placeAddress) {
      try {
        const apiKey = process.env.GOOGLE_MAPS_API_KEY || 'AIzaSyC6rEOoYoGpWqOFzSNcWNqjtthNOznD2_k';
        const geoRes = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(placeAddress)}&region=in&key=${apiKey}`);
        const geoData = await geoRes.json();
        if (geoData?.status === 'OK' && geoData.results?.[0]?.geometry?.location) {
          lat = geoData.results[0].geometry.location.lat;
          lng = geoData.results[0].geometry.location.lng;
        }
      } catch {}
    }

    // Fallback 2: Scan HTML body of Google Maps response for exact place pin coordinates (!3d...!4d...)
    if ((lat === null || lng === null) && response.ok) {
      try {
        const html = await response.text();
        const htmlPatterns = [
          /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/,
          /\[null,null,(-?\d+\.\d+),(-?\d+\.\d+)\]/
        ];
        for (const hp of htmlPatterns) {
          const hm = html.match(hp);
          if (hm) {
            const cLat = parseFloat(hm[1]);
            const cLng = parseFloat(hm[2]);
            if (!Number.isNaN(cLat) && !Number.isNaN(cLng) && Math.abs(cLat) <= 90 && Math.abs(cLng) <= 180) {
              lat = cLat;
              lng = cLng;
              break;
            }
          }
        }
      } catch {}
    }

    res.status(200).json({ success: true, finalUrl, lat, lng, placeAddress });
  } catch (err) {
    console.warn('resolveMapLink error:', err.message);
    res.status(500).json({ success: false, error: 'Failed to resolve map link' });
  }
};

function decodeGooglePolyline(encoded = '') {
  const coords = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let b;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlat = (result & 1) ? ~(result >> 1) : (result >> 1);
    lat += dlat;

    shift = 0;
    result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlng = (result & 1) ? ~(result >> 1) : (result >> 1);
    lng += dlng;

    coords.push([lat / 1e5, lng / 1e5]);
  }
  return coords;
}

exports.getRouteDistance = async (req, res) => {
  try {
    const oLat = Number(req.query.originLat);
    const oLng = Number(req.query.originLng);
    const dLat = Number(req.query.destLat);
    const dLng = Number(req.query.destLng);
    const withPolyline = req.query.withPolyline === '1' || req.query.withPolyline === 'true';

    if ([oLat, oLng, dLat, dLng].some((v) => !Number.isFinite(v))) {
      return res.status(400).json({ success: false, error: 'Valid originLat, originLng, destLat, destLng are required' });
    }

    const apiKey = process.env.GOOGLE_MAPS_API_KEY;
    if (apiKey) {
      try {
        const fieldMask = withPolyline
          ? 'routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline'
          : 'routes.duration,routes.distanceMeters';

        const gRes = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': apiKey,
            'X-Goog-FieldMask': fieldMask
          },
          body: JSON.stringify({
            origin: { location: { latLng: { latitude: oLat, longitude: oLng } } },
            destination: { location: { latLng: { latitude: dLat, longitude: dLng } } },
            travelMode: 'DRIVE',
            routingPreference: req.query.static === '1' ? 'TRAFFIC_UNAWARE' : 'TRAFFIC_AWARE'
          })
        });

        if (gRes.ok) {
          const gData = await gRes.json();
          const route = gData?.routes?.[0];
          if (route && typeof route.distanceMeters === 'number') {
            const durationSec = route.duration ? parseInt(String(route.duration).replace('s', ''), 10) : null;
            const coordinates = (withPolyline && route.polyline?.encodedPolyline)
              ? decodeGooglePolyline(route.polyline.encodedPolyline)
              : undefined;

            return res.status(200).json({
              success: true,
              source: 'google_routes',
              distanceMeters: route.distanceMeters,
              distanceKm: Number((route.distanceMeters / 1000).toFixed(2)),
              durationSec: Number.isFinite(durationSec) ? durationSec : null,
              durationMin: Number.isFinite(durationSec) ? Math.max(1, Math.round(durationSec / 60)) : null,
              ...(coordinates ? { coordinates } : {})
            });
          }
        }
      } catch (gErr) {
        console.warn('Google Routes API fallback to OSRM:', gErr.message);
      }
    }

    // Fallback to OSRM if Google Routes API is unavailable
    const overview = withPolyline ? 'full' : 'false';
    const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${oLng},${oLat};${dLng},${dLat}?overview=${overview}&geometries=geojson`;
    const oRes = await fetch(osrmUrl);
    const oData = await oRes.json();
    const oRoute = oData?.routes?.[0];

    if (oRoute && typeof oRoute.distance === 'number') {
      const coordinates = (withPolyline && oRoute.geometry?.coordinates?.length)
        ? oRoute.geometry.coordinates.map(([lng, lat]) => [lat, lng])
        : undefined;

      return res.status(200).json({
        success: true,
        source: 'osrm',
        distanceMeters: Math.round(oRoute.distance),
        distanceKm: Number((oRoute.distance / 1000).toFixed(2)),
        durationSec: typeof oRoute.duration === 'number' ? Math.round(oRoute.duration) : null,
        durationMin: typeof oRoute.duration === 'number' ? Math.max(1, Math.round(oRoute.duration / 60)) : null,
        ...(coordinates ? { coordinates } : {})
      });
    }

    return res.status(404).json({ success: false, error: 'Route not found' });
  } catch (err) {
    console.error('getRouteDistance error:', err.message);
    res.status(500).json({ success: false, error: 'Failed to calculate route distance' });
  }
};
