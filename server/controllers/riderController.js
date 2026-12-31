const Booking = require('../models/Booking');
const User = require('../models/User');
const ExceptionNDR = require('../models/ExceptionNDR');
const Settlement = require('../models/Settlement');
const WithdrawalRequest = require('../models/WithdrawalRequest');
const NotificationService = require('../services/notificationService');
const locationService = require('../services/locationService');
const razorpayService = require('../services/razorpayService');
const { upsertHelperAccount } = require('../utils/partnerHelper');

exports.getAvailableJobs = async (req, res) => {
  try {
    const { userId, lat, lng } = req.query;
    let riderUser = null;
    // Only fetch unassigned, active bookings created within the last 15 minutes
    const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);
    let query = { 
      status: { $in: ['Booking Confirmed', 'Pending', 'Relay Handoff Pending', 'Transhipment Pending'] },
      $or: [
        { createdAt: { $gte: fifteenMinutesAgo } },
        { status: { $in: ['Relay Handoff Pending', 'Transhipment Pending'] } }
      ],
      assignedRider: null,
      currentRider: null
    };
    
    if (userId) {
      const user = await User.findById(userId);
      riderUser = user;
      // Captain is active if isOnline is true and not on break (do not block on legacy isOnShift flag)
      const isOnline = user?.riderDetails?.isOnline && !user?.riderDetails?.isOnBreak;
      if (!isOnline) {
        return res.status(200).json({ success: true, data: [] });
      }
      
      // Filter by the partner's mode & specific vehicle type with flexible matching
      if (user.riderDetails?.partnerMode === 'Helper') {
        // Independent Helpers see all jobs where loading/unloading assistance is requested
        query['helpers.needed'] = true;
      } else if (user.riderDetails?.vehicleType) {
        const vType = (user.riderDetails.vehicleType || '').trim();
        const lowerV = vType.toLowerCase();

        // 2-Wheeler (Bike / Scooter)
        if (lowerV.includes('bike') || lowerV.includes('scooter') || lowerV.includes('2-wheeler') || lowerV.includes('two wheeler')) {
          query['metadata.vehicleType'] = { 
            $in: ['Scooter', 'Bike', '2 Wheeler', '2-Wheeler', 'Two Wheeler', 'Two-Wheeler', new RegExp('scooter|bike|2-wheeler|two wheeler', 'i')] 
          };
        }
        // 3-Wheeler (Auto / Mini 3W / 3 Wheeler)
        else if (lowerV.includes('3w') || lowerV.includes('3 wheeler') || lowerV.includes('auto') || lowerV.includes('three wheeler')) {
          query['metadata.vehicleType'] = { 
            $in: ['Mini 3W', '3 Wheeler', '3-Wheeler', 'Auto', new RegExp('3 wheeler|mini 3w|auto', 'i')] 
          };
        }
        // Tata Ace
        else if (lowerV.includes('tata ace') || lowerV.includes('ace')) {
          query['metadata.vehicleType'] = { $in: ['Tata Ace', new RegExp('tata ace', 'i')] };
        }
        // Pickup 8ft
        else if (lowerV.includes('8ft')) {
          query['metadata.vehicleType'] = { $in: ['Pickup 8ft', new RegExp('8ft', 'i')] };
        }
        // Pickup 9ft
        else if (lowerV.includes('9ft')) {
          query['metadata.vehicleType'] = { $in: ['Pickup 9ft', new RegExp('9ft', 'i')] };
        }
        // 14ft Truck
        else if (lowerV.includes('14ft')) {
          query['metadata.vehicleType'] = { $in: ['14ft', '14ft Truck', new RegExp('14ft', 'i')] };
        }
        // 17ft Truck
        else if (lowerV.includes('17ft')) {
          query['metadata.vehicleType'] = { $in: ['17ft', '17ft Truck', new RegExp('17ft', 'i')] };
        } else {
          query['metadata.vehicleType'] = { $in: [vType, new RegExp(vType, 'i')] };
        }
      }

      // If driver toggled "Local & Hub Trips Only", exclude long-distance Direct Outstation jobs
      if (user.riderDetails?.localAndHubOnly) {
        query.deliveryMode = { $ne: 'DIRECT_OUTSTATION' };
      }
    }
    
    let availableJobs = await Booking.find(query)
      .populate('metadata.sourceHub')
      .populate('metadata.destinationHub')
      .sort({ createdAt: -1 });

    // "On My Way to Home" corridor filtering (works for any vehicle size)
    if (riderUser?.riderDetails?.onMyWayToHome && riderUser?.riderDetails?.homeLocation?.lat != null && riderUser?.riderDetails?.homeLocation?.lng != null) {
      const hLat = Number(riderUser.riderDetails.homeLocation.lat);
      const hLng = Number(riderUser.riderDetails.homeLocation.lng);
      const rLat = lat != null ? Number(lat) : Number(riderUser.riderDetails?.currentLocation?.lat);
      const rLng = lng != null ? Number(lng) : Number(riderUser.riderDetails?.currentLocation?.lng);

      const haversineKm = (aLat, aLng, bLat, bLng) => {
        if (!Number.isFinite(aLat) || !Number.isFinite(aLng) || !Number.isFinite(bLat) || !Number.isFinite(bLng)) return null;
        const toRad = (v) => (v * Math.PI) / 180;
        const R = 6371;
        const dLat = toRad(bLat - aLat);
        const dLon = toRad(bLng - aLng);
        const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLon / 2) ** 2;
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      };

      const riderToHomeKm = haversineKm(rLat, rLng, hLat, hLng);

      availableJobs = availableJobs.filter(job => {
        const dropTarget = (job.deliveryMode === 'HUB_RELAY' && job.metadata?.sourceHub?.address?.lat != null)
          ? { lat: job.metadata.sourceHub.address.lat, lng: job.metadata.sourceHub.address.lng }
          : job.dropLocation;
        const dropToHomeKm = haversineKm(dropTarget?.lat, dropTarget?.lng, hLat, hLng);
        if (dropToHomeKm === null) return true;
        if (dropToHomeKm <= 8) return true;
        if (riderToHomeKm !== null) {
          return dropToHomeKm < riderToHomeKm;
        }
        return true;
      });
    }

    res.status(200).json({ success: true, data: availableJobs });
  } catch (error) {
    console.error('Error fetching available jobs:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch jobs' });
  }
};

exports.updateLocation = async (req, res) => {
  try {
    const { userId, lat, lng, address } = req.body;
    if (!userId) return res.status(400).json({ success: false, error: 'User ID is required' });
    
    let resolvedAddress = address;
    if (!resolvedAddress && lat && lng) {
      const loc = await locationService.reverseGeocode(lat, lng);
      if (loc) resolvedAddress = loc.formattedAddress;
    }

    await User.findByIdAndUpdate(userId, {
      'riderDetails.currentLocation': { lat, lng, address: resolvedAddress, updatedAt: new Date() },
      'riderDetails.lastLocationUpdate': new Date()
    });

    // Real-Time Captain Tracking: Broadcast rider's live GPS coordinates to active customer tracking room
    try {
      if (lat && lng) {
        const activeBooking = await Booking.findOne({
          currentRider: userId,
          status: { $in: ['Rider Assigned', 'Rider On the Way', 'Arrived at Pickup', 'Picked Up', 'In Transit', 'Arrived at Origin Hub', 'Out for Delivery'] }
        }).select('trackingId status pickupLocation dropLocation');

        if (activeBooking) {
          const socketService = require('../socket');
          const io = socketService.getIO();
          io.to(`track_${activeBooking.trackingId}`).emit('rider_location', {
            riderId: userId,
            trackingId: activeBooking.trackingId,
            lat: Number(lat),
            lng: Number(lng),
            status: activeBooking.status,
            timestamp: new Date()
          });
        }
      }
    } catch (sockErr) {
      // Non-blocking socket broadcast
    }

    res.status(200).json({ success: true, message: 'Location updated', address: resolvedAddress });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to update location' });
  }
};

exports.acceptJob = async (req, res) => {
  try {
    const { id } = req.params;
    const riderId = req.user ? req.user._id : (req.body.userId || req.body.riderId);

    const existingBooking = await Booking.findOne({
      _id: id,
      status: { $in: ['Pending', 'Booking Confirmed', 'Relay Handoff Pending', 'Searching', 'Finding Captain', 'Booked'] }
    });

    if (!existingBooking) {
      return res.status(400).json({ success: false, error: 'Job already taken or invalid.' });
    }

    const isLastMileHubJob = !!(
      existingBooking.metadata?.lastMileRequested ||
      existingBooking.trackingHistory?.some(h => h.status === 'Destination Hub Received')
    );

    const nextStatus = isLastMileHubJob ? 'Out for Delivery' : 'Rider Assigned';
    const updatePayload = {
      status: nextStatus,
      currentRider: riderId,
      assignedRider: riderId,
      $push: {
        assignedRiders: { riderId, status: 'Active' },
        trackingHistory: {
          status: nextStatus,
          description: isLastMileHubJob
            ? 'Destination Captain accepted last-mile delivery and is Out for Delivery.'
            : 'Captain has accepted the booking and is on the way to pickup.'
        }
      }
    };

    if (isLastMileHubJob) {
      const generatedOtp = Math.floor(1000 + Math.random() * 9000).toString();
      updatePayload['proofOfDelivery.otp'] = generatedOtp;
    }

    const booking = await Booking.findOneAndUpdate(
      { _id: id, status: { $in: ['Pending', 'Booking Confirmed', 'Relay Handoff Pending', 'Searching', 'Finding Captain', 'Booked'] } },
      updatePayload,
      { new: true }
    ).populate('metadata.sourceHub').populate('metadata.destinationHub');

    if (!booking) {
      return res.status(400).json({ success: false, error: 'Job already taken or invalid.' });
    }

    // Populate full rider and customer details
    const fullBooking = await Booking.findById(booking._id)
      .populate('currentRider', 'name phone photoUrl avatar riderDetails')
      .populate('assignedRider', 'name phone photoUrl avatar riderDetails')
      .populate('sender', 'name phone email pickupOtp')
      .populate('metadata.sourceHub')
      .populate('metadata.destinationHub');

    if (isLastMileHubJob) {
      try {
        const receiverPhone = booking.receiver?.phone || '8888888888';
        const receiverEmail = booking.receiver?.email;
        NotificationService.notifyOutForDelivery(booking, receiverPhone, receiverEmail, booking.proofOfDelivery?.otp);
      } catch (e) {}
    }

    // Trigger Notification
    try {
      const customerPhone = fullBooking?.sender?.phone || booking?.customerPhone || booking?.pickupLocation?.phone || '9999999999';
      NotificationService.notifyRiderAssigned(booking, customerPhone);
    } catch (e) {}

    // Real-Time Socket Broadcast to Customer Tracking Room & Available Riders Room
    try {
      const socketService = require('../socket');
      const io = socketService.getIO();
      if (io) {
        io.to(`track_${booking.trackingId}`).emit('rider_assigned', {
          trackingId: booking.trackingId,
          status: nextStatus,
          rider: fullBooking?.currentRider || fullBooking?.assignedRider,
          currentRider: fullBooking?.currentRider || fullBooking?.assignedRider,
          booking: fullBooking
        });
        io.to(`track_${booking.trackingId}`).emit('order_status_update', {
          trackingId: booking.trackingId,
          status: nextStatus,
          booking: fullBooking
        });
        io.to('available_riders').emit('booking_accepted_by_other', {
          bookingId: booking._id,
          trackingId: booking.trackingId
        });
      }
    } catch (sockErr) {
      console.warn('Socket broadcast error on acceptJob:', sockErr.message);
    }

    res.status(200).json({ success: true, data: fullBooking || booking });
  } catch (error) {
    console.error('Error accepting job:', error);
    res.status(500).json({ success: false, error: 'Failed to accept job' });
  }
};

exports.updateJobStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, otp, photoUrl, reason, cashCollected, gpsLocation, parcelCondition, userId } = req.body;

    const booking = await Booking.findById(id).populate('sender').populate('metadata.sourceHub').populate('metadata.destinationHub');
    if (!booking) {
      return res.status(404).json({ success: false, error: 'Job not found' });
    }

    // Notify when Rider Arrives at Pickup (Customer app already displays the permanent 4-digit OTP prominently)
    if (status === 'Arrived at Pickup') {
      const expectedOtp = booking.pickupOtp || booking.sender?.pickupOtp || booking.proofOfDelivery?.otp || '1234';
      const customerEmail = booking.sender?.email || booking.senderDetails?.email;
      // Send email notification asynchronously in background so API responds with zero delay
      if (customerEmail) {
        setImmediate(() => {
          try {
            NotificationService.notifyPickupOTP(null, customerEmail, expectedOtp, booking.trackingId);
          } catch (notifErr) {
            console.warn('Background pickup OTP email notice:', notifErr.message);
          }
        });
      }
    }

    // Generate and notify OTP when Rider is Out for Delivery
    if (status === 'Out for Delivery') {
      const generatedOtp = Math.floor(1000 + Math.random() * 9000).toString();
      if (!booking.proofOfDelivery) booking.proofOfDelivery = {};
      booking.proofOfDelivery.otp = generatedOtp;
      
      const receiverPhone = booking.receiver?.phone || '8888888888';
      const receiverEmail = booking.receiver?.email; // Now populated from the form
      NotificationService.notifyOutForDelivery(booking, receiverPhone, receiverEmail, generatedOtp);
    }

    // Strict Validations per step
    if (status === 'Picked Up') {
      if ((booking.paymentFlow?.pickup_charge || 0) > 0 && booking.paymentFlow?.pickup_payment?.status !== 'PAID') {
        return res.status(400).json({ success: false, error: 'Pickup payment must be confirmed as PAID before starting the ride.' });
      }
      const expectedOtp = booking.pickupOtp || booking.sender?.pickupOtp || booking.proofOfDelivery?.otp || '1234';
      if (!otp || String(otp).trim() !== String(expectedOtp).trim()) { 
        return res.status(400).json({ success: false, error: `Invalid Pickup OTP. Please check with customer and try again.` });
      }
      booking.photos = booking.photos || {};
      booking.photos.senderUrl = photoUrl || 'https://zypergo.com/images/default-parcel.png';
    }

    if (status === 'Delivered') {
      const lmCharge = Number(booking.paymentFlow?.last_mile_charge) || 0;
      const isToPay = booking.paymentFlow?.payment_mode === 'TO_PAY';
      if (lmCharge > 0 && booking.paymentFlow?.last_mile_payment?.status !== 'PAID') {
        return res.status(400).json({ success: false, error: 'Destination delivery fee must be confirmed as PAID before completing delivery.' });
      }
      if (isToPay && (booking.paymentFlow?.shipment_charge || 0) > 0 && booking.paymentFlow?.shipment_payment?.status !== 'PAID') {
        return res.status(400).json({ success: false, error: 'To-Pay shipment payment must be confirmed as PAID before completing delivery.' });
      }
      const expectedOtp = booking.proofOfDelivery?.otp || '1234';
      if (otp && String(otp) !== String(expectedOtp)) {
        return res.status(400).json({ success: false, error: `Invalid Delivery OTP. Please check and try again.` });
      }
      booking.proofOfDelivery = {
        signatureUrl: photoUrl || 'https://zypergo.com/images/default-delivery.png',
        timestamp: new Date(),
        gpsLocation: gpsLocation
      };
    }

    booking.status = status;
    
    let description = reason || `Package marked as ${status}`;
    if (cashCollected) {
        description += ` | Cash Collected: ₹${cashCollected}`;
        
        // Add to Rider's pending deposit
        await User.findByIdAndUpdate(userId, {
            $inc: {
                'riderDetails.earnings.pendingDeposit': Number(cashCollected),
                'riderDetails.earnings.cashCollected': Number(cashCollected)
            }
        });
    }

    booking.trackingHistory.push({
      status,
      description,
      location: gpsLocation ? `${gpsLocation.lat}, ${gpsLocation.lng}` : undefined,
      parcelCondition: parcelCondition || 'Good'
    });

    if (status === 'Failed' || status === 'Cancelled') {
      const isPickup = booking.status === 'Rider On the Way' || booking.status === 'Rider Assigned';
      const type = isPickup ? 'Pickup Exception' : 'Delivery NDR';
      
      const ndr = new ExceptionNDR({
        booking: booking._id,
        type: type,
        reason: reason || 'Task Failed',
        status: 'Open',
        evidence: {
          photoUrl: photoUrl,
          gps: gpsLocation,
          notes: `Raised by Rider via App`
        },
        raisedBy: userId
      });
      await ndr.save();
    }

    if (status === 'Delivered' || status === 'Source Hub Received') {
      booking.proofOfDelivery = {
        ...(booking.proofOfDelivery || {}),
        signatureUrl: photoUrl,
        timestamp: new Date(),
        gpsLocation: gpsLocation
      };

      if (status === 'Source Hub Received') {
        booking.currentRider = null;
        booking.assignedRider = null;
      }
      
      // Calculate Rider Net Payout & Admin Commission from CommissionConfig
      let estimatedPayout = Math.floor((booking.pricing?.total || 800) * 0.70);
      try {
        const { ensureCommissionConfig } = require('../models/CommissionConfig');
        const commCfg = await ensureCommissionConfig();
        const riderCommPct = Number(commCfg?.riderCommissionPercent ?? 20);
        let grossStage = booking.pricing?.total || 300;
        if (booking.deliveryMode === 'HUB_RELAY') {
          if (status === 'Source Hub Received') {
            grossStage = Number(booking.paymentFlow?.pickup_charge) || Math.round((booking.pricing?.total || 300) * 0.15);
          } else {
            grossStage = Number(booking.paymentFlow?.last_mile_charge) || Math.round((booking.pricing?.total || 300) * 0.25);
          }
        }
        const adminCut = Math.round(grossStage * (riderCommPct / 100));
        estimatedPayout = Math.max(0, grossStage - adminCut);
        if (!booking.commissionSplit) booking.commissionSplit = {};
        booking.commissionSplit.riderCommission = (Number(booking.commissionSplit.riderCommission) || 0) + adminCut;
        booking.commissionSplit.totalAdminCommission = (Number(booking.commissionSplit.totalAdminCommission) || 0) + adminCut;
      } catch (commErr) {
        console.warn('Commission split calc fallback:', commErr.message);
      }

      if (userId) {
        await User.findByIdAndUpdate(userId, {
          $inc: {
            'riderDetails.earnings.totalEarnings': estimatedPayout,
            'riderDetails.earnings.walletBalance': estimatedPayout
          }
        });
      }
    }

    await booking.save();

    // Credit one-time Referral Rewards on first Delivered parcel
    if (status === 'Delivered' && booking.sender) {
      try {
        const senderId = booking.sender._id || booking.sender;
        const senderUser = await User.findById(senderId);
        if (senderUser && senderUser.referredBy && !senderUser.referralRewardClaimed) {
          const { ensureReferralConfig } = require('../models/ReferralConfig');
          const refCfg = await ensureReferralConfig();
          const referrerReward = Number(refCfg?.referrerReward) || 100;
          const refereeReward = Number(refCfg?.refereeReward) || 50;

          senderUser.referralRewardClaimed = true;
          if (!senderUser.customerWallet) senderUser.customerWallet = { balance: 0, transactions: [] };
          if (refereeReward > 0) {
            senderUser.customerWallet.balance = (Number(senderUser.customerWallet.balance) || 0) + refereeReward;
            senderUser.customerWallet.transactions.push({
              title: 'Referral Welcome Bonus',
              amount: refereeReward,
              type: 'credit',
              bookingId: booking._id,
              createdAt: new Date()
            });
          }
          await senderUser.save();

          const referrerUser = await User.findById(senderUser.referredBy);
          if (referrerUser && referrerReward > 0) {
            if (!referrerUser.customerWallet) referrerUser.customerWallet = { balance: 0, transactions: [] };
            referrerUser.customerWallet.balance = (Number(referrerUser.customerWallet.balance) || 0) + referrerReward;
            referrerUser.customerWallet.transactions.push({
              title: `Referral Reward - ${senderUser.name || 'Friend'}`,
              amount: referrerReward,
              type: 'credit',
              bookingId: booking._id,
              createdAt: new Date()
            });
            await referrerUser.save();
          }
        }
      } catch (refErr) {
        console.warn('Referral reward credit skipped:', refErr.message);
      }
    }

    // Real-Time Socket Broadcast to Customer Tracking Room on every status transition
    try {
      const socketService = require('../socket');
      const io = socketService.getIO();
      const updatedBooking = await Booking.findById(booking._id)
        .populate('currentRider', 'name phone riderDetails')
        .populate('sender', 'name phone email pickupOtp')
        .populate('metadata.sourceHub')
        .populate('metadata.destinationHub');
      io.to(`track_${booking.trackingId}`).emit('order_status_update', {
        trackingId: booking.trackingId,
        status: status,
        reason: reason || undefined,
        cancelledBy: (status === 'Cancelled' || status === 'Failed') ? 'Captain' : undefined,
        booking: updatedBooking
      });
      io.to(`order_${booking._id}`).emit('order_status_update', {
        trackingId: booking.trackingId,
        status: status,
        reason: reason || undefined,
        cancelledBy: (status === 'Cancelled' || status === 'Failed') ? 'Captain' : undefined,
        booking: updatedBooking
      });
      if (status === 'Cancelled' || status === 'Failed') {
        const cancelPayload = {
          bookingId: booking._id,
          trackingId: booking.trackingId,
          status,
          reason: reason || 'Cancelled by Captain',
          cancelledBy: 'Captain',
          booking: updatedBooking
        };
        io.to(`track_${booking.trackingId}`).emit('booking_cancelled', cancelPayload);
        io.to(`order_${booking._id}`).emit('booking_cancelled', cancelPayload);
        io.to('available_riders').emit('booking_removed', cancelPayload);
      }

      if (status === 'Arrived at Pickup') {
        io.to(`track_${booking.trackingId}`).emit('captain_arrived_pickup', {
          trackingId: booking.trackingId,
          status: 'Arrived at Pickup',
          title: '🔔 Captain is waiting for you!',
          message: 'Your ZyperGo Captain has arrived at your pickup location.',
          booking: updatedBooking
        });
      }

      if (status === 'Arrived at Origin Hub') {
        const originHubName = updatedBooking?.metadata?.sourceHub?.name || 'Origin Hub';
        io.to(`track_${booking.trackingId}`).emit('hub_arrived', {
          trackingId: booking.trackingId,
          status: 'Arrived at Origin Hub',
          title: '🏢 Parcel Arrived at Origin Hub!',
          message: `Your parcel #${booking.trackingId} has reached the Origin Hub (${originHubName}).`,
          booking: updatedBooking
        });
        io.to(`order_${booking._id}`).emit('order_status_update', {
          trackingId: booking.trackingId,
          status: 'Arrived at Origin Hub',
          booking: updatedBooking
        });
      }
    } catch (sockErr) {
      console.warn('Socket broadcast error on updateJobStatus:', sockErr.message);
    }

    // Trigger Notifications based on status asynchronously in background without blocking HTTP response
    const customerPhone = booking.sender?.phone || '9999999999';
    const receiverPhone = booking.receiver?.phone || '8888888888';

    setImmediate(() => {
      try {
        if (status === 'Picked Up') NotificationService.notifyPickedUp(booking, customerPhone, receiverPhone);
        if (status === 'In Transit') NotificationService.notifyInTransit(booking, receiverPhone);
        if (status === 'Arrived at Origin Hub') {
          const originHubName = booking?.metadata?.sourceHub?.name || 'Origin Hub';
          const msg = `Your ZyperGo parcel (#${booking.trackingId}) has arrived at the Origin Hub (${originHubName}). It will be dispatched shortly to the destination hub.`;
          NotificationService.sendSMS(customerPhone, msg);
          NotificationService.sendWhatsApp(customerPhone, msg);
          if (receiverPhone && receiverPhone !== customerPhone) {
            NotificationService.sendWhatsApp(receiverPhone, msg);
          }
        }
        if (status === 'Delivered') NotificationService.notifyDelivered(booking, customerPhone, receiverPhone);
        if (status === 'Failed' || status === 'Cancelled') NotificationService.notifyException(booking, '7777777777');
      } catch (notifErr) {
        console.warn('Background notification error:', notifErr.message);
      }
    });

    res.status(200).json({ success: true, data: booking });
  } catch (error) {
    console.error('Error updating job status:', error);
    res.status(500).json({ success: false, error: 'Failed to update job status', details: error.message, stack: error.stack });
  }
};

exports.verifyOtp = async (req, res) => {
  try {
    const { id } = req.params;
    const { otp, type } = req.body;
    
    const booking = await Booking.findById(id).populate('sender', 'pickupOtp');
    if (!booking) {
      return res.status(404).json({ success: false, error: 'Job not found' });
    }
    
    const isPickupStage = type === 'pickup' || ['Booking Confirmed', 'Rider Assigned', 'Rider On the Way', 'Arrived at Pickup'].includes(booking.status);
    const expectedOtp = isPickupStage
      ? (booking.pickupOtp || booking.sender?.pickupOtp || booking.proofOfDelivery?.otp || '1234')
      : (booking.proofOfDelivery?.otp || '1234');
    if (!otp || String(otp).trim() !== String(expectedOtp).trim()) { 
      return res.status(400).json({ success: false, error: `Invalid OTP. Please check and try again.` });
    }
    
    res.status(200).json({ success: true, message: 'OTP Verified successfully' });
  } catch (error) {
    console.error('Error verifying OTP:', error);
    res.status(500).json({ success: false, error: 'Failed to verify OTP' });
  }
};

exports.handleTranshipment = async (req, res) => {
  try {
    const { id } = req.params;
    const { currentRiderId } = req.body; 

    const booking = await Booking.findById(id);
    if (!booking) return res.status(404).json({ success: false, error: 'Job not found' });

    // Generate Handover OTP
    const generatedOtp = Math.floor(1000 + Math.random() * 9000).toString();
    if (!booking.proofOfDelivery) booking.proofOfDelivery = {};
    booking.proofOfDelivery.otp = generatedOtp;

    booking.status = 'Relay Handoff Pending';
    
    booking.trackingHistory.push({
      status: 'Relay Handoff Pending',
      description: 'Current Rider has initiated a handover. Waiting for another Rider to accept.'
    });

    await booking.save();

    // Real-Time Socket Broadcast to Customer Tracking Room on every status transition
    try {
      const socketService = require('../socket');
      const io = socketService.getIO();
      const updatedBooking = await Booking.findById(booking._id)
        .populate('currentRider', 'name phone riderDetails')
        .populate('sender', 'name phone email pickupOtp');
      io.to(`track_${booking.trackingId}`).emit('order_status_update', {
        trackingId: booking.trackingId,
        status: status,
        booking: updatedBooking
      });

      if (status === 'Arrived at Pickup') {
        io.to(`track_${booking.trackingId}`).emit('captain_arrived_pickup', {
          trackingId: booking.trackingId,
          status: 'Arrived at Pickup',
          title: '🔔 Captain is waiting for you!',
          message: 'Your ZyperGo Captain has arrived at your pickup location.',
          booking: updatedBooking
        });
      }

      if (status === 'Arrived at Origin Hub') {
        const originHubName = updatedBooking?.metadata?.sourceHub?.name || 'Origin Hub';
        io.to(`track_${booking.trackingId}`).emit('hub_arrived', {
          trackingId: booking.trackingId,
          status: 'Arrived at Origin Hub',
          title: '🏢 Parcel Arrived at Origin Hub!',
          message: `Your parcel #${booking.trackingId} has reached the Origin Hub (${originHubName}).`,
          booking: updatedBooking
        });
        io.to(`order_${booking._id}`).emit('order_status_update', {
          trackingId: booking.trackingId,
          status: 'Arrived at Origin Hub',
          booking: updatedBooking
        });
      }
    } catch (sockErr) {
      console.warn('Socket broadcast error on updateJobStatus:', sockErr.message);
    }
    // Return OTP to the initiating rider so they can display it
    res.status(200).json({ success: true, data: booking, handoverOtp: generatedOtp });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to initiate transhipment' });
  }
};

exports.acceptHandover = async (req, res) => {
  try {
    const { id } = req.params;
    const { otp, newRiderId } = req.body;
    
    const booking = await Booking.findById(id);
    if (!booking) return res.status(404).json({ success: false, error: 'Job not found' });
    
    if (booking.status !== 'Relay Handoff Pending' && booking.status !== 'Transhipment Pending') {
      return res.status(400).json({ success: false, error: 'Job is not pending a handover' });
    }
    
    const expectedOtp = booking.proofOfDelivery?.otp || '1234';
    if (!otp || otp !== expectedOtp) {
      return res.status(400).json({ success: false, error: `Invalid Handover OTP (use ${expectedOtp} for testing).` });
    }
    
    // Mark previous as handed over, add new rider
    if (booking.assignedRiders && booking.assignedRiders.length > 0) {
      booking.assignedRiders[booking.assignedRiders.length - 1].status = 'Handed Over';
      
      booking.transhipmentLogs.push({
        fromRider: booking.assignedRiders[booking.assignedRiders.length - 1].riderId,
        toRider: newRiderId,
        timestamp: new Date(),
        status: 'Transhipment Complete'
      });
    }
    
    booking.assignedRiders.push({
      riderId: newRiderId,
      status: 'Active'
    });
    
    booking.currentRider = newRiderId;
    
    booking.status = 'In Transit'; 
    
    booking.trackingHistory.push({
      status: 'In Transit',
      description: 'Package handed over successfully to a new Rider.'
    });
    
    await booking.save();

    // Real-Time Socket Broadcast to Customer Tracking Room on every status transition
    try {
      const socketService = require('../socket');
      const io = socketService.getIO();
      const updatedBooking = await Booking.findById(booking._id)
        .populate('currentRider', 'name phone riderDetails')
        .populate('sender', 'name phone email pickupOtp');
      io.to(`track_${booking.trackingId}`).emit('order_status_update', {
        trackingId: booking.trackingId,
        status: status,
        booking: updatedBooking
      });

      if (status === 'Arrived at Pickup') {
        io.to(`track_${booking.trackingId}`).emit('captain_arrived_pickup', {
          trackingId: booking.trackingId,
          status: 'Arrived at Pickup',
          title: '🔔 Captain is waiting for you!',
          message: 'Your ZyperGo Captain has arrived at your pickup location.',
          booking: updatedBooking
        });
      }

      if (status === 'Arrived at Origin Hub') {
        const originHubName = updatedBooking?.metadata?.sourceHub?.name || 'Origin Hub';
        io.to(`track_${booking.trackingId}`).emit('hub_arrived', {
          trackingId: booking.trackingId,
          status: 'Arrived at Origin Hub',
          title: '🏢 Parcel Arrived at Origin Hub!',
          message: `Your parcel #${booking.trackingId} has reached the Origin Hub (${originHubName}).`,
          booking: updatedBooking
        });
        io.to(`order_${booking._id}`).emit('order_status_update', {
          trackingId: booking.trackingId,
          status: 'Arrived at Origin Hub',
          booking: updatedBooking
        });
      }
    } catch (sockErr) {
      console.warn('Socket broadcast error on updateJobStatus:', sockErr.message);
    }
    res.status(200).json({ success: true, data: booking });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to accept handover' });
  }
};

exports.toggleShift = async (req, res) => {
  try {
    const { isOnline, isOnShift, isOnBreak, hubCheckIn } = req.body;
    // Mock user for now since no auth
    // Update logic would go here: await User.findByIdAndUpdate(req.user._id, { 'riderDetails.isOnline': isOnline, 'riderDetails.isOnShift': isOnShift, 'riderDetails.isOnBreak': isOnBreak });
    
    let message = 'Status updated';
    if (hubCheckIn) message = 'Checked in at Hub successfully';
    
    res.status(200).json({ success: true, message });
  } catch (error) {
    console.error('Error toggling shift:', error);
    res.status(500).json({ success: false, error: 'Failed to update status' });
  }
};

// --- Onboarding & Profile ---
exports.onboardRider = async (req, res) => {
  try {
    const { userId, vehicleType, vehicleRegistration, roleFlexibility, address, bankDetails, emergencyContact, documents } = req.body;
    
    // In a real app, use req.user._id
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });

    if (!user.riderDetails) user.riderDetails = {};
    if (vehicleType) user.riderDetails.vehicleType = vehicleType;
    if (vehicleRegistration) user.riderDetails.vehicleRegistration = vehicleRegistration;
    if (roleFlexibility) user.riderDetails.roleFlexibility = roleFlexibility;
    if (address) user.riderDetails.address = address;
    if (bankDetails) user.riderDetails.bankDetails = bankDetails;
    if (emergencyContact) user.riderDetails.emergencyContact = emergencyContact;
    if (documents) user.riderDetails.documents = documents;
    user.riderDetails.approvalStatus = 'Pending';
    user.riderDetails.isOnline = false;
    user.riderDetails.isOnShift = false;

    await user.save();
    res.status(200).json({ success: true, data: user });
  } catch (error) {
    console.error('Error in onboarding:', error);
    res.status(500).json({ success: false, error: 'Failed to process onboarding' });
  }
};

exports.getMe = async (req, res) => {
  try {
    const { userId } = req.query;
    const user = await User.findById(userId)
      .select('-password')
      .populate('riderDetails.assignedCaptain', 'name phone photoUrl');
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });

    res.status(200).json({ success: true, data: user });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch profile' });
  }
};

exports.updateShift = async (req, res) => {
  try {
    const { userId, isOnline, isOnShift, isOnBreak, hubCheckIn, localAndHubOnly, onMyWayToHome, homeLocation } = req.body;
    
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });

    if (!user.riderDetails) user.riderDetails = {};
    if (isOnline !== undefined) {
      user.riderDetails.isOnline = !!isOnline;
      user.riderDetails.isOnShift = !!isOnline; // Keep in sync
    }
    if (isOnShift !== undefined) user.riderDetails.isOnShift = !!isOnShift;
    if (isOnBreak !== undefined) user.riderDetails.isOnBreak = !!isOnBreak;
    if (localAndHubOnly !== undefined) user.riderDetails.localAndHubOnly = !!localAndHubOnly;
    if (onMyWayToHome !== undefined) user.riderDetails.onMyWayToHome = !!onMyWayToHome;
    if (homeLocation && homeLocation.lat != null && homeLocation.lng != null) {
      user.riderDetails.homeLocation = {
        lat: Number(homeLocation.lat),
        lng: Number(homeLocation.lng),
        address: homeLocation.address || 'Saved Home Location'
      };
    }

    await user.save();
    
    let message = 'Shift updated';
    if (hubCheckIn) message = 'Checked in at Hub successfully';
    
    res.status(200).json({ success: true, data: user, message });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to update shift' });
  }
};

exports.withdrawEarnings = async (req, res) => {
  try {
    const {
      userId,
      amount,
      payoutMethod,
      vpa,
      upiId,
      accountNumber,
      ifscCode,
      accountHolderName,
      bankName,
      qrCodeUrl
    } = req.body;
    const withdrawAmount = Number(amount);

    if (!Number.isFinite(withdrawAmount) || withdrawAmount <= 0) {
      return res.status(400).json({ success: false, error: 'Valid withdrawal amount is required.' });
    }

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });

    const currentBalance = user.riderDetails?.earnings?.walletBalance || 0;
    if (currentBalance <= 0) {
      return res.status(400).json({ success: false, error: 'Wallet balance is zero or negative. Clear pending dues first.' });
    }

    const pendingRequests = await WithdrawalRequest.find({ rider: userId, requesterRole: 'Rider', status: 'Pending' });
    const pendingSum = pendingRequests.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);

    if (currentBalance - pendingSum < withdrawAmount) {
      return res.status(400).json({
        success: false,
        error: pendingSum > 0
          ? 'Insufficient available balance (some amount is already pending Admin approval).'
          : 'Insufficient balance'
      });
    }

    const cleanUpi = (upiId || vpa || '').trim();
    const cleanQr = (qrCodeUrl || '').trim();
    const cleanAcc = (accountNumber || '').trim();
    const cleanIfsc = (ifscCode || '').toUpperCase().trim();
    const cleanHolder = (accountHolderName || user.name || '').trim();
    const cleanBank = (bankName || '').trim();

    let resolvedMethod = (payoutMethod || '').toUpperCase();
    if (!['UPI', 'BANK', 'QR'].includes(resolvedMethod)) {
      if (cleanQr) resolvedMethod = 'QR';
      else if (cleanUpi) resolvedMethod = 'UPI';
      else resolvedMethod = 'BANK';
    }

    if (resolvedMethod === 'UPI' && !cleanUpi) {
      return res.status(400).json({ success: false, error: 'Please enter a valid UPI ID (e.g. name@upi).' });
    }
    if (resolvedMethod === 'BANK' && (!cleanAcc || !cleanIfsc)) {
      return res.status(400).json({ success: false, error: 'Please enter Bank Account Number and IFSC Code.' });
    }
    if (resolvedMethod === 'QR' && !cleanQr) {
      return res.status(400).json({ success: false, error: 'Please upload your Payment QR Code image.' });
    }

    const requestDoc = await WithdrawalRequest.create({
      requesterRole: 'Rider',
      rider: user._id,
      amount: withdrawAmount,
      payoutMethod: resolvedMethod,
      status: 'Pending',
      bankDetails: {
        accountHolderName: cleanHolder,
        bankName: cleanBank,
        accountNumber: cleanAcc,
        ifscCode: cleanIfsc,
        upiId: cleanUpi
      },
      qrCodeUrl: cleanQr
    });

    res.status(201).json({
      success: true,
      data: requestDoc,
      message: 'Withdrawal request of Rs.' + withdrawAmount + ' submitted! Admin will transfer and upload payment proof.'
    });
  } catch (error) {
    console.error('withdrawEarnings error:', error);
    res.status(500).json({ success: false, error: 'Failed to submit withdrawal request' });
  }
};

exports.getMyWithdrawals = async (req, res) => {
  try {
    const { userId } = req.query;
    if (!userId) return res.status(400).json({ success: false, error: 'User ID is required' });
    const list = await WithdrawalRequest.find({ rider: userId }).sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: list });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch withdrawal requests' });
  }
};
exports.getHistory = async (req, res) => {
  try {
    const { userId } = req.query;
    if (!userId) return res.status(400).json({ success: false, error: 'User ID is required' });

    const ongoingStatuses = ['Rider Assigned', 'Rider On the Way', 'Arrived at Pickup', 'Picked Up', 'In Transit', 'Arrived at Origin Hub', 'Out for Delivery', 'Relay Handoff Pending', 'Transhipment Pending'];
    const completedStatuses = ['Delivered', 'Source Hub Received', 'Destination Hub Received', 'Cancelled', 'Failed'];

    const allRiderBookings = await Booking.find({
      $or: [
        { currentRider: userId },
        { 'assignedRiders.riderId': userId },
        { riderId: userId },
        { assignedRider: userId }
      ]
    })
    .populate('metadata.sourceHub')
    .populate('metadata.destinationHub')
    .sort({ updatedAt: -1 });

    const ongoing = allRiderBookings.filter(b => ongoingStatuses.includes(b.status));
    const completed = allRiderBookings.filter(b => completedStatuses.includes(b.status));

    res.status(200).json({ 
      success: true, 
      data: allRiderBookings,
      ongoing,
      completed
    });
  } catch (error) {
    console.error('Error fetching rider history:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch history' });
  }
};

exports.getMyHelpers = async (req, res) => {
  try {
    const { captainId } = req.query;
    if (!captainId) {
      return res.status(400).json({ success: false, error: 'Captain ID is required.' });
    }
    const helpers = await User.find({
      role: 'Rider',
      'riderDetails.partnerMode': 'Helper',
      'riderDetails.assignedCaptain': captainId
    })
      .select('-password -otp -otpExpiry')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, data: helpers });
  } catch (error) {
    console.error('Error fetching helpers:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch helpers.' });
  }
};

exports.addHelper = async (req, res) => {
  try {
    const { captainId, name, phone, email, helperWorkType, profilePhoto } = req.body;
    if (!captainId || !name || !phone) {
      return res.status(400).json({ success: false, error: 'Captain ID, Helper Name, and Phone Number are required.' });
    }

    const captain = await User.findById(captainId);
    if (!captain) {
      return res.status(404).json({ success: false, error: 'Captain account not found.' });
    }

    const helperUser = await upsertHelperAccount({
      name,
      phone,
      email,
      helperWorkType,
      profilePhoto,
      captain
    });

    res.status(201).json({
      success: true,
      data: helperUser,
      message: `Helper ${helperUser.name} (${helperUser.riderDetails?.helperWorkType || 'Load & Unload'}) registered under you successfully!`
    });
  } catch (error) {
    console.error('Error adding helper:', error);
    const status = error.message?.includes('Valid 10-digit') || error.message?.includes('already registered') ? 400 : 500;
    res.status(status).json({ success: false, error: error.message || 'Failed to register helper.' });
  }
};

// ─── Utility: Haversine distance (km) ───────────────────────────────────────
function haversineKm(lat1, lng1, lat2, lng2) {
  if (!lat1 || !lng1 || !lat2 || !lng2) return 9999;
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ─── Real-Time Nearby Captains for Customer Map ─────────────────────────────
exports.getNearbyCaptains = async (req, res) => {
  try {
    const lat = parseFloat(req.query.lat);
    const lng = parseFloat(req.query.lng);
    const radius = parseFloat(req.query.radius) || 15; // default 15 km
    const { vehicleType } = req.query;

    if (isNaN(lat) || isNaN(lng)) {
      return res.status(400).json({ success: false, error: 'Valid lat and lng query params are required' });
    }

    const query = {
      role: 'Rider',
      isActive: true,
      'riderDetails.partnerMode': { $ne: 'Helper' },
      'riderDetails.isOnline': true,
      'riderDetails.isOnBreak': { $ne: true },
      'riderDetails.currentLocation.lat': { $exists: true, $ne: null },
      'riderDetails.currentLocation.lng': { $exists: true, $ne: null }
    };

    if (vehicleType) {
      query['riderDetails.vehicleType'] = vehicleType;
    }

    const riders = await User.find(query)
      .select('name phone avatar riderDetails.vehicleType riderDetails.vehicleRegistration riderDetails.currentLocation riderDetails.lastLocationUpdate')
      .lean();

    const nearby = [];
    for (const r of riders) {
      const cLat = r.riderDetails?.currentLocation?.lat;
      const cLng = r.riderDetails?.currentLocation?.lng;
      if (typeof cLat === 'number' && typeof cLng === 'number' && !isNaN(cLat) && !isNaN(cLng)) {
        const dist = haversineKm(lat, lng, cLat, cLng);
        if (dist <= radius) {
          const etaMins = Math.max(1, Math.round(dist * 2.5)); // ~25 km/h avg city speed
          nearby.push({
            id: r._id.toString(),
            name: r.name || 'Captain',
            lat: cLat,
            lng: cLng,
            distanceKm: Number(dist.toFixed(2)),
            etaMins,
            etaText: `${etaMins} min${etaMins > 1 ? 's' : ''}`,
            vehicleType: r.riderDetails?.vehicleType || 'Scooter',
            vehicleRegistration: r.riderDetails?.vehicleRegistration || '',
            lastUpdate: r.riderDetails?.currentLocation?.updatedAt || r.riderDetails?.lastLocationUpdate || null
          });
        }
      }
    }

    // Sort nearest first
    nearby.sort((a, b) => a.distanceKm - b.distanceKm);

    return res.status(200).json({
      success: true,
      count: nearby.length,
      data: nearby
    });
  } catch (error) {
    console.error('Error fetching nearby captains:', error);
    return res.status(500).json({ success: false, error: 'Failed to fetch nearby captains.' });
  }
};

exports.getJobById = async (req, res) => {
  try {
    const job = await Booking.findById(req.params.id)
      .populate('metadata.sourceHub', 'name address contactDetails phone managerPhone')
      .populate('metadata.destinationHub', 'name address contactDetails phone managerPhone');
    if (!job) {
      return res.status(404).json({ success: false, error: 'Job not found' });
    }
    res.status(200).json({ success: true, data: job });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch job' });
  }
};

exports.updateFcmToken = async (req, res) => {
  try {
    const { userId, fcmToken } = req.body;
    if (!userId || !fcmToken) {
      return res.status(400).json({ success: false, error: 'User ID and FCM token are required' });
    }
    await User.findByIdAndUpdate(userId, { fcmToken });
    res.status(200).json({ success: true, message: 'FCM token updated successfully' });
  } catch (error) {
    console.error('Error updating FCM token:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
};


// ==============================================================================
// SCHEDULED / UPCOMING ADVANCE ORDERS (CAPTAIN RESERVATION FLOW)
// ==============================================================================
exports.getScheduledJobs = async (req, res) => {
  try {
    const { userId } = req.query;
    const captainId = req.user ? req.user._id : userId;

    // 1. Available Scheduled Jobs: Unassigned bookings with Later/Scheduled type
    let availableQuery = {
      $or: [
        { 'scheduling.type': 'Later' },
        { 'scheduling.date': { $nin: ['Today', null, ''] } }
      ],
      status: { $in: ['Pending', 'Booking Confirmed'] },
      assignedRider: null,
      currentRider: null
    };

    // Filter by vehicle if user exists
    if (captainId) {
      try {
        const user = await User.findById(captainId);
        if (user?.riderDetails?.vehicleType) {
          const vType = user.riderDetails.vehicleType.toLowerCase();
          if (vType.includes('bike') || vType.includes('scooter') || vType.includes('2-wheeler')) {
            availableQuery['metadata.vehicleType'] = { $in: ['Scooter', 'Bike', '2 Wheeler', '2-Wheeler', new RegExp('scooter|bike', 'i')] };
          } else if (vType.includes('3w') || vType.includes('3 wheeler') || vType.includes('auto')) {
            availableQuery['metadata.vehicleType'] = { $in: ['Mini 3W', '3 Wheeler', '3-Wheeler', 'Auto', new RegExp('3 wheeler|auto', 'i')] };
          } else if (vType.includes('tata ace') || vType.includes('ace')) {
            availableQuery['metadata.vehicleType'] = { $in: ['Tata Ace', new RegExp('tata ace', 'i')] };
          }
        }
      } catch (e) {}
    }

    const availableScheduled = await Booking.find(availableQuery)
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();

    // 2. My Reserved Scheduled Jobs: Bookings reserved by this captain
    let myReservedScheduled = [];
    if (captainId) {
      myReservedScheduled = await Booking.find({
        $or: [{ assignedRider: captainId }, { currentRider: captainId }],
        $or: [
          { 'scheduling.type': 'Later' },
          { 'scheduling.date': { $nin: ['Today', null, ''] } }
        ],
        status: { $in: ['Rider Assigned', 'Booking Confirmed'] }
      })
      .sort({ createdAt: -1 })
      .lean();
    }

    return res.status(200).json({
      success: true,
      data: {
        available: availableScheduled,
        reserved: myReservedScheduled
      }
    });
  } catch (error) {
    console.error('Error fetching scheduled jobs:', error);
    return res.status(500).json({ success: false, error: 'Failed to fetch scheduled jobs' });
  }
};

exports.reserveScheduledJob = async (req, res) => {
  try {
    const { id } = req.params;
    const riderId = req.user ? req.user._id : (req.body.userId || req.body.riderId);

    const booking = await Booking.findOneAndUpdate(
      { 
        _id: id, 
        status: { $in: ['Pending', 'Booking Confirmed'] },
        assignedRider: null 
      },
      {
        status: 'Rider Assigned',
        assignedRider: riderId,
        currentRider: riderId,
        $push: {
          assignedRiders: { riderId, status: 'Active' },
          trackingHistory: {
            status: 'Rider Assigned',
            description: 'Advance scheduled booking reserved by Captain.'
          }
        }
      },
      { new: true }
    ).populate('sender', 'name phone email');

    if (!booking) {
      return res.status(400).json({ success: false, error: 'Job already reserved or unavailable.' });
    }

    // Trigger Notification to Customer
    try {
      const customerPhone = booking?.sender?.phone || booking?.pickupLocation?.phone || '9999999999';
      NotificationService.notifyRiderAssigned(booking, customerPhone);
    } catch (e) {}

    // Real-Time Socket Broadcast
    try {
      const socketService = require('../socket');
      const io = socketService.getIO();
      if (io) {
        io.to(`track_${booking.trackingId}`).emit('rider_assigned', {
          trackingId: booking.trackingId,
          status: 'Rider Assigned',
          booking
        });
      }
    } catch (e) {}

    return res.status(200).json({
      success: true,
      message: 'Scheduled mission successfully reserved for tomorrow!',
      data: booking
    });
  } catch (error) {
    console.error('Error reserving scheduled job:', error);
    return res.status(500).json({ success: false, error: 'Failed to reserve scheduled job' });
  }
};

// Confirm Pickup or Delivery Payment Collection (Cash / UPI) with Duplicate Guard
exports.confirmPaymentCollection = async (req, res) => {
  try {
    const { id } = req.params;
    const { stage, method, riderId } = req.body; // stage: 'PICKUP' | 'DELIVERY', method: 'CASH' | 'UPI'
    if (!['PICKUP', 'DELIVERY'].includes(stage)) {
      return res.status(400).json({ success: false, error: 'Invalid payment stage.' });
    }
    const cleanMethod = ['CASH', 'UPI'].includes((method || '').toUpperCase()) ? method.toUpperCase() : 'CASH';

    const booking = await Booking.findById(id)
      .populate('metadata.sourceHub')
      .populate('metadata.destinationHub');
    if (!booking) return res.status(404).json({ success: false, error: 'Booking not found.' });

    const pf = booking.paymentFlow || {};
    const now = new Date();
    const collectorId = riderId || req.user?.id || undefined;

    if (stage === 'PICKUP') {
      if (pf.pickup_payment?.status === 'PAID') {
        return res.status(409).json({ success: false, error: 'Pickup payment has already been confirmed.' });
      }
      booking.paymentFlow.pickup_payment = {
        status: 'PAID',
        method: cleanMethod,
        payment_by: 'SENDER',
        collected_by: 'PICKUP_BOY',
        collected_by_id: collectorId,
        collected_at: now
      };
      if (pf.payment_mode === 'PREPAID' && pf.shipment_payment?.status !== 'PAID') {
        booking.paymentFlow.shipment_payment = {
          status: 'PAID',
          method: cleanMethod,
          payment_by: 'SENDER',
          collected_by: 'PICKUP_BOY',
          collected_by_id: collectorId,
          collected_at: now
        };
      }
      if (booking.deliveryMode !== 'HUB_RELAY' && pf.shipment_payment?.status !== 'PAID') {
        booking.paymentFlow.shipment_payment = {
          status: 'PAID',
          method: cleanMethod,
          payment_by: 'SENDER',
          collected_by: 'PICKUP_BOY',
          collected_by_id: collectorId,
          collected_at: now
        };
      }
    } else {
      // DELIVERY stage (Destination Boy)
      const lmAlreadyPaid = pf.last_mile_payment?.status === 'PAID';
      const shipNeeded = pf.payment_mode === 'TO_PAY' && pf.shipment_payment?.status !== 'PAID';
      if (lmAlreadyPaid && !shipNeeded) {
        return res.status(409).json({ success: false, error: 'Delivery payment has already been confirmed.' });
      }
      booking.paymentFlow.last_mile_payment = {
        status: 'PAID',
        method: cleanMethod,
        payment_by: 'RECEIVER',
        collected_by: 'DESTINATION_BOY',
        collected_by_id: collectorId,
        collected_at: now
      };
      if (pf.payment_mode === 'TO_PAY') {
        booking.paymentFlow.shipment_payment = {
          status: 'PAID',
          method: cleanMethod,
          payment_by: 'RECEIVER',
          collected_by: 'DESTINATION_BOY',
          collected_by_id: collectorId,
          collected_at: now
        };
      }
      if (booking.payment) {
        booking.payment.status = 'Completed';
      }
    }

    await booking.save();
    res.status(200).json({ success: true, data: booking, message: `${stage} payment confirmed (${cleanMethod}).` });
  } catch (error) {
    console.error('confirmPaymentCollection error:', error);
    res.status(500).json({ success: false, error: 'Failed to confirm payment.' });
  }
};

exports.createDeliveryQr = async (req, res) => {
  try {
    const { id } = req.params;
    const { stage = 'DELIVERY' } = req.body;
    const booking = await Booking.findById(id);
    if (!booking) return res.status(404).json({ success: false, error: 'Booking not found' });

    const pf = booking.paymentFlow || {};
    let amount = 0;
    if (stage === 'PICKUP') {
      amount = Number(pf.pickup_charge) || Number(booking.pricing?.total) || 50;
    } else {
      amount = (Number(pf.last_mile_charge) || 0) + (pf.payment_mode === 'TO_PAY' ? (Number(pf.shipment_charge) || 0) : 0);
      if (amount <= 0) amount = Number(booking.pricing?.total) || 50;
    }

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      return res.status(500).json({ success: false, error: 'Razorpay credentials not configured on server' });
    }
    const authHeader = 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64');

    // 1. Try Razorpay Dedicated QR Codes API first
    try {
      const qrRes = await fetch('https://api.razorpay.com/v1/payments/qr_codes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: authHeader },
        body: JSON.stringify({
          type: 'upi_qr',
          name: `ZyperGo #${booking.trackingId}`,
          usage: 'single_use',
          fixed_amount: true,
          payment_amount: Math.round(amount * 100),
          description: `ZyperGo ${stage} #${booking.trackingId}`
        })
      });
      if (qrRes.ok) {
        const qrJson = await qrRes.json();
        return res.status(200).json({
          success: true,
          data: {
            qrId: qrJson.id,
            qrType: 'qr_code',
            qrImageUrl: qrJson.image_url,
            paymentUrl: qrJson.image_url,
            amount
          }
        });
      }
    } catch {}

    // 2. Fallback to Razorpay Payment Links API (200 OK verified) rendered as QR
    const plRes = await fetch('https://api.razorpay.com/v1/payment_links', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: authHeader },
      body: JSON.stringify({
        amount: Math.round(amount * 100),
        currency: 'INR',
        accept_partial: false,
        description: `ZyperGo ${stage} Payment - #${booking.trackingId}`,
        reference_id: `${booking.trackingId}_${stage}_${Date.now()}`.slice(0, 40)
      })
    });
    const plJson = await plRes.json();
    if (!plRes.ok) {
      return res.status(400).json({ success: false, error: plJson?.error?.description || 'Failed to generate Razorpay QR' });
    }

    const shortUrl = plJson.short_url;
    const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(shortUrl)}`;

    res.status(200).json({
      success: true,
      data: {
        qrId: plJson.id,
        qrType: 'payment_link',
        qrImageUrl,
        paymentUrl: shortUrl,
        amount
      }
    });
  } catch (error) {
    console.error('createDeliveryQr error:', error);
    res.status(500).json({ success: false, error: 'Failed to create delivery QR code' });
  }
};

exports.checkDeliveryQrStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { qrId, qrType = 'payment_link', stage = 'DELIVERY', riderId } = req.query;
    if (!qrId) return res.status(400).json({ success: false, error: 'qrId is required' });

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    const authHeader = 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64');

    const url = qrType === 'qr_code'
      ? `https://api.razorpay.com/v1/payments/qr_codes/${qrId}`
      : `https://api.razorpay.com/v1/payment_links/${qrId}`;

    const rzRes = await fetch(url, { headers: { Authorization: authHeader } });
    const rzJson = await rzRes.json();
    if (!rzRes.ok) {
      return res.status(200).json({ success: true, data: { paid: false, status: 'pending' } });
    }

    const isPaid = qrType === 'qr_code'
      ? (Number(rzJson.payments_amount_received) > 0 || rzJson.status === 'closed')
      : (rzJson.status === 'paid');

    if (!isPaid) {
      return res.status(200).json({ success: true, data: { paid: false, status: rzJson.status || 'created' } });
    }

    const booking = await Booking.findById(id);
    if (!booking) return res.status(404).json({ success: false, error: 'Booking not found' });

    if (!booking.paymentFlow) booking.paymentFlow = {};
    const now = new Date();
    const collectorId = riderId || booking.currentRider || booking.assignedRider;

    if (stage === 'PICKUP') {
      booking.paymentFlow.pickup_payment = {
        status: 'PAID',
        method: 'UPI',
        payment_by: 'SENDER',
        collected_by: 'PICKUP_BOY',
        collected_by_id: collectorId,
        collected_at: now
      };
    } else {
      booking.paymentFlow.last_mile_payment = {
        status: 'PAID',
        method: 'UPI',
        payment_by: 'RECEIVER',
        collected_by: 'DESTINATION_BOY',
        collected_by_id: collectorId,
        collected_at: now
      };
      if (booking.paymentFlow.payment_mode === 'TO_PAY') {
        booking.paymentFlow.shipment_payment = {
          status: 'PAID',
          method: 'UPI',
          payment_by: 'RECEIVER',
          collected_by: 'DESTINATION_BOY',
          collected_by_id: collectorId,
          collected_at: now
        };
      }
      if (booking.payment) booking.payment.status = 'Completed';
    }

    await booking.save();
    res.status(200).json({ success: true, data: { paid: true, paymentFlow: booking.paymentFlow } });
  } catch (error) {
    console.error('checkDeliveryQrStatus error:', error);
    res.status(500).json({ success: false, error: 'Failed to check QR payment status' });
  }
};
