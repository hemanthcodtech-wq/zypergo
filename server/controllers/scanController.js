const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const ScanEvent = require('../models/ScanEvent');
const User = require('../models/User');

// Parse QR JSON payload, partial/malformed JSON, URL, #ZYP..., or plain trackingId / hubHandoffCode string
function parseScanPayload(rawInput) {
  if (!rawInput) return { code: '', bookingId: null, trackingId: null };
  const trimmed = String(rawInput).trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed);
      return {
        code: String(parsed.code || parsed.hubHandoffCode || parsed.handoffCode || parsed.trackingId || '').replace(/^#/, '').trim(),
        bookingId: parsed.bookingId || parsed.id || null,
        trackingId: parsed.trackingId ? String(parsed.trackingId).replace(/^#/, '').trim() : null
      };
    } catch (_) {
      // Fallback to regex extraction below
    }
  }
  const zypMatch = trimmed.match(/ZYP\d{4,}/i);
  if (zypMatch) {
    return { code: zypMatch[0].toUpperCase(), bookingId: null, trackingId: zypMatch[0].toUpperCase() };
  }
  const oidMatch = trimmed.match(/\b[a-f0-9]{24}\b/i);
  if (oidMatch) {
    return { code: oidMatch[0], bookingId: oidMatch[0], trackingId: null };
  }
  const hubCodeMatch = trimmed.match(/(?:HUB-[A-Z0-9]{4,}|HB[A-Z0-9]{4,})/i);
  if (hubCodeMatch) {
    return { code: hubCodeMatch[0].toUpperCase(), bookingId: null, trackingId: null };
  }
  const stripped = trimmed.replace(/^#/, '').trim();
  return { code: stripped, bookingId: null, trackingId: stripped };
}

function isHubEligibleBooking(booking) {
  if (!booking) return false;
  return Boolean(
    booking.deliveryMode === 'HUB_RELAY' ||
    booking.metadata?.deliveryType === 'Intercity Hub-and-Spoke' ||
    booking.metadata?.sourceHub ||
    booking.metadata?.destinationHub
  );
}

async function findBookingByCode(rawInput, explicitBookingId, populateDetails = false) {
  const { code, bookingId: parsedBookingId, trackingId } = parseScanPayload(rawInput);
  const targetBookingId = explicitBookingId || parsedBookingId;

  const buildQuery = (filter) => {
    let q = Booking.findOne(filter);
    if (populateDetails) {
      q = q
        .populate('sender', 'name phone email')
        .populate('currentRider', 'name phone riderDetails')
        .populate('assignedRider', 'name phone riderDetails')
        .populate('assignedRiders.riderId', 'name phone riderDetails')
        .populate('metadata.sourceHub')
        .populate('metadata.destinationHub');
    }
    return q;
  };

  if (targetBookingId && mongoose.Types.ObjectId.isValid(targetBookingId)) {
    const byId = await buildQuery({ _id: targetBookingId });
    if (byId) return byId;
  }

  const lookup = (code || trackingId || '').trim();
  if (!lookup) return null;

  const escaped = lookup.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const exactRegex = new RegExp(`^${escaped}$`, 'i');

  // 1. Exact match on trackingId or hubHandoffCode
  let booking = await buildQuery({
    $or: [
      { trackingId: exactRegex },
      { hubHandoffCode: exactRegex }
    ]
  });
  if (booking) return booking;

  // 2. Valid ObjectId passed as code
  if (mongoose.Types.ObjectId.isValid(lookup)) {
    booking = await buildQuery({ _id: lookup });
    if (booking) return booking;
  }

  // 3. Fallback: short suffix code (e.g. HUB-XXXXXX, HBXXXXXX, or last 6 chars of trackingId)
  const cleanCode = lookup.replace(/^(?:#|HUB-|HB-)/i, '').trim();
  if (cleanCode.length >= 4) {
    const suffixRegex = new RegExp(`${cleanCode.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    booking = await buildQuery({
      $or: [
        { trackingId: suffixRegex },
        { hubHandoffCode: suffixRegex }
      ]
    });
    if (booking) return booking;
  }

  return null;
}

function formatBookingSummary(booking) {
  const activeRider =
    booking.currentRider ||
    booking.assignedRider ||
    (booking.assignedRiders && booking.assignedRiders.length > 0
      ? booking.assignedRiders[booking.assignedRiders.length - 1]?.riderId
      : null);

  const computedHandoffCode =
    booking.hubHandoffCode ||
    `HUB-${String(booking.trackingId || booking._id || '').slice(-6).toUpperCase()}`;

  return {
    bookingId: booking._id,
    trackingId: booking.trackingId,
    hubHandoffCode: computedHandoffCode,
    status: booking.status,
    deliveryMode: booking.deliveryMode,
    deliveryType: booking.metadata?.deliveryType || (booking.deliveryMode === 'HUB_RELAY' ? 'Intercity Hub-and-Spoke' : 'Direct'),
    isHubOrder: isHubEligibleBooking(booking),
    createdAt: booking.createdAt,
    sender: {
      name: booking.senderDetails?.name || booking.sender?.name || 'N/A',
      phone: booking.senderDetails?.phone || booking.sender?.phone || 'N/A',
      email: booking.senderDetails?.email || booking.sender?.email || ''
    },
    receiver: {
      name: booking.receiver?.name || 'N/A',
      phone: booking.receiver?.phone || 'N/A',
      email: booking.receiver?.email || ''
    },
    pickupLocation: booking.pickupLocation || {},
    dropLocation: booking.dropLocation || {},
    sourceHub: booking.metadata?.sourceHub
      ? {
          _id: booking.metadata.sourceHub._id || booking.metadata.sourceHub,
          name: booking.metadata.sourceHub.name || 'Origin Hub',
          city: booking.metadata.sourceHub.address?.city || booking.metadata.sourceHub.city || '',
          address: booking.metadata.sourceHub.address?.line1 || booking.metadata.sourceHub.addressLine1 || ''
        }
      : null,
    destinationHub: booking.metadata?.destinationHub
      ? {
          _id: booking.metadata.destinationHub._id || booking.metadata.destinationHub,
          name: booking.metadata.destinationHub.name || 'Destination Hub',
          city: booking.metadata.destinationHub.address?.city || booking.metadata.destinationHub.city || '',
          address: booking.metadata.destinationHub.address?.line1 || booking.metadata.destinationHub.addressLine1 || ''
        }
      : null,
    packageDetails: booking.packageDetails || {},
    photos: booking.photos || {},
    preferences: booking.preferences || {},
    pricing: booking.pricing || {},
    payment: booking.payment || {},
    paymentFlow: booking.paymentFlow || null,
    rider: activeRider
      ? {
          _id: activeRider._id || activeRider,
          name: activeRider.name || 'Assigned Rider',
          phone: activeRider.phone || 'N/A',
          vehicleType: activeRider.riderDetails?.vehicleType || booking.metadata?.vehicleType || '',
          vehicleNumber: activeRider.riderDetails?.vehicleNumber || ''
        }
      : null,
    alreadyReceivedAtSourceHub: ['Source Hub Received', 'Sorted', 'Partner Handover', 'In Transit', 'Destination Hub Received', 'Out for Delivery', 'Delivered'].includes(booking.status)
  };
}

// Map scan types to booking statuses
const SCAN_STATUS_MAP = {
  Pickup: 'Picked Up',
  SourceHubReceive: 'Source Hub Received',
  Sort: 'Sorted',
  PartnerHandover: 'Partner Handover',
  PartnerAccept: 'In Transit',
  DestinationHubReceive: 'Destination Hub Received',
  OutForDelivery: 'Out for Delivery',
  Delivered: 'Delivered',
  Return: 'Returned'
};

// Expected scan order for mismatch detection
const SCAN_ORDER = [
  'Pickup', 'SourceHubReceive', 'Sort', 'PartnerHandover',
  'PartnerAccept', 'DestinationHubReceive', 'OutForDelivery', 'Delivered'
];

// --- MAIN SCAN ENDPOINT ---
exports.processscan = async (req, res) => {
  try {
    const {
      trackingId, bookingId, scanType,
      hubId, partnerId, deviceId,
      gps, parcelCondition, notes
    } = req.body;

    if (!scanType || !SCAN_STATUS_MAP[scanType]) {
      return res.status(400).json({ success: false, error: 'Invalid scan type.' });
    }

    // 1. Lookup booking (supports QR JSON payload, hubHandoffCode, trackingId, or bookingId)
    const booking = await findBookingByCode(trackingId || req.body.code, bookingId, true);
    if (!booking) {
      return res.status(404).json({ success: false, error: 'Parcel not found. Check QR code or Handoff/Tracking ID.' });
    }

    // 1.1 Enforce Hub-only rule for Hub Receive scans (Within-City Direct Deliveries skip hub)
    if ((scanType === 'SourceHubReceive' || scanType === 'DestinationHubReceive') && !isHubEligibleBooking(booking)) {
      return res.status(400).json({
        success: false,
        isDirectCityOrder: true,
        error: 'This is a Within-City Direct Delivery order. Hub QR scan is not required for direct city deliveries.'
      });
    }

    // 1.2 Strict Hub ownership check — only the assigned Hub can scan & receive this order
    if (hubId && (scanType === 'SourceHubReceive' || scanType === 'DestinationHubReceive')) {
      const assignedHubRef = scanType === 'SourceHubReceive'
        ? booking.metadata?.sourceHub
        : booking.metadata?.destinationHub;
      const assignedHubId = assignedHubRef ? String(assignedHubRef._id || assignedHubRef) : '';
      if (assignedHubId && assignedHubId !== String(hubId)) {
        return res.status(403).json({
          success: false,
          wrongHub: true,
          error: 'This order is not related to this hub.'
        });
      }
    }

    // 2. Duplicate scan detection
    const existingScan = await ScanEvent.findOne({
      bookingId: booking._id,
      scanType,
      isDuplicate: false
    });
    if (existingScan) {
      // Record as duplicate but do not update booking
      await ScanEvent.create({
        bookingId: booking._id,
        trackingId: booking.trackingId,
        scanType,
        scannedBy: req.user?.id,
        hubId, partnerId, deviceId: deviceId || 'Web',
        gps, parcelCondition: parcelCondition || 'Good',
        notes,
        isDuplicate: true,
        isMismatch: false
      });
      return res.status(409).json({
        success: false,
        warning: 'DUPLICATE_SCAN',
        error: `This parcel was already scanned at checkpoint "${scanType}" on ${existingScan.createdAt.toLocaleString()}.`
      });
    }

    // 3. Mismatch detection (out-of-order scan check)
    const currentStatusIdx = SCAN_ORDER.indexOf(
      Object.keys(SCAN_STATUS_MAP).find(k => SCAN_STATUS_MAP[k] === booking.status)
    );
    const newScanIdx = SCAN_ORDER.indexOf(scanType);
    let isMismatch = false;
    let mismatchReason = null;

    if (newScanIdx !== -1 && currentStatusIdx !== -1 && newScanIdx < currentStatusIdx) {
      isMismatch = true;
      mismatchReason = `Scan type "${scanType}" is out of order. Current status is "${booking.status}".`;
    }

    // 4. Build new status
    const newStatus = SCAN_STATUS_MAP[scanType];

    // 5. Save ScanEvent record
    await ScanEvent.create({
      bookingId: booking._id,
      trackingId: booking.trackingId,
      scanType,
      scannedBy: req.user?.id,
      hubId,
      partnerId,
      deviceId: deviceId || 'Web',
      gps,
      parcelCondition: parcelCondition || 'Good',
      notes,
      isDuplicate: false,
      isMismatch,
      mismatchReason
    });

    // 5.1 Create HubRecord if applicable
    if (hubId) {
      const HubRecord = require('../models/HubRecord');
      let recordType = 'Other';
      if (scanType === 'SourceHubReceive' || scanType === 'DestinationHubReceive') {
        recordType = scanType === 'SourceHubReceive' ? 'Inbound From Rider' : 'Inbound From Hub';
      } else if (scanType === 'OutForDelivery') {
        recordType = 'Outbound To Rider';
      }

      if (recordType !== 'Other') {
        await HubRecord.create({
          hubId,
          bookingId: booking._id,
          trackingId: booking.trackingId,
          recordType,
          actionBy: req.user?.id,
          customerDetails: booking.senderDetails ? { name: booking.senderDetails.name, phone: booking.senderDetails.phone } : undefined,
          destination: booking.dropLocation ? { address: booking.dropLocation.address, pincode: booking.dropLocation.pincode } : undefined,
          notes: notes || `Scan: ${scanType}`
        });
      }
    }

    // 6. Update booking status and trackingHistory
    const previousRiderId =
      booking.currentRider?._id ||
      booking.currentRider ||
      booking.assignedRider?._id ||
      booking.assignedRider ||
      null;

    // 6.1 If Hub is receiving from Rider (SourceHubReceive), complete rider's 1st-mile handoff & credit exact payout (NO double cut!)
    let riderPayoutCredited = 0;
    if (scanType === 'SourceHubReceive' && previousRiderId) {
      try {
        riderPayoutCredited = Math.max(
          0,
          Math.round(Number(booking.pricing?.riderPayout) || Number(booking.paymentFlow?.pickup_charge) || 0)
        );

        await User.findByIdAndUpdate(previousRiderId, {
          $inc: {
            'riderDetails.earnings.totalEarnings': riderPayoutCredited,
            'riderDetails.earnings.walletBalance': riderPayoutCredited,
            'riderDetails.earnings.completedTrips': 1
          }
        });
      } catch (payoutErr) {
        console.warn('[Scan] Rider handoff payout fallback:', payoutErr.message);
      }

      if (Array.isArray(booking.assignedRiders)) {
        booking.assignedRiders.forEach((entry) => {
          if (entry.status === 'Active') entry.status = 'Handed Over';
        });
      }
      booking.currentRider = null;
      booking.assignedRider = null;
    }

    booking.status = newStatus;
    if (hubId && scanType === 'SourceHubReceive' && !booking.metadata?.sourceHub) {
      booking.metadata = booking.metadata || {};
      booking.metadata.sourceHub = hubId;
    }
    booking.trackingHistory.push({
      status: newStatus,
      scanType,
      description: notes || `Scanned at checkpoint: ${scanType}`,
      scannedBy: req.user?.id,
      hubId,
      deviceId: deviceId || 'Web',
      gps,
      parcelCondition: parcelCondition || 'Good'
    });
    await booking.save();

    // 6.2 Real-Time Socket Notification to Rider & Customer
    try {
      const socketService = require('../socket');
      const io = socketService.getIO();
      const eventPayload = {
        bookingId: booking._id,
        trackingId: booking.trackingId,
        status: newStatus,
        scanType,
        hubId,
        riderPayoutCredited,
        scannedAt: new Date().toISOString()
      };
      io.to(`track_${booking.trackingId}`).emit('order_status_update', eventPayload);
      io.to(`order_${booking._id}`).emit('order_status_update', eventPayload);
      if (scanType === 'SourceHubReceive') {
        io.to(`order_${booking._id}`).emit('hub_handoff_completed', eventPayload);
        io.to(`track_${booking.trackingId}`).emit('hub_handoff_completed', eventPayload);
        if (previousRiderId) {
          io.to(`rider_${previousRiderId}`).emit('hub_handoff_completed', eventPayload);
        }
      }
    } catch (sockErr) {
      console.warn('[Scan] Socket broadcast skipped:', sockErr.message);
    }

    return res.status(200).json({
      success: true,
      data: {
        trackingId: booking.trackingId,
        newStatus,
        scanType,
        isMismatch,
        mismatchReason,
        parcelCondition: parcelCondition || 'Good',
        riderPayoutCredited,
        scannedAt: new Date().toISOString(),
        booking: formatBookingSummary(booking)
      },
      warning: isMismatch ? mismatchReason : null
    });
  } catch (error) {
    console.error('[Scan] Error:', error.message);
    res.status(500).json({ success: false, error: 'Scan processing failed.' });
  }
};

// --- GET SCAN HISTORY FOR A PARCEL ---
exports.getScanHistory = async (req, res) => {
  try {
    const { trackingId } = req.params;
    const booking = await Booking.findOne({ trackingId });
    if (!booking) return res.status(404).json({ success: false, error: 'Parcel not found.' });

    const scans = await ScanEvent.find({ bookingId: booking._id })
      .populate('scannedBy', 'name role')
      .populate('hubId', 'name hubType')
      .sort({ createdAt: 1 });

    res.status(200).json({ success: true, data: scans });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch scan history.' });
  }
};

// --- GET UNSCANNED ALERT LIST ---
// Parcels that haven't been scanned past "SourceHubReceive" within 24h of pickup
exports.getUnscannedAlerts = async (req, res) => {
  try {
    const { hubId } = req.query;
    if (!hubId && req.user?.role === 'HubManager') {
      return res.status(200).json({ success: true, data: [], count: 0 });
    }

    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const filter = {
      status: { $in: ['Picked Up', 'Source Hub Received'] },
      updatedAt: { $lte: twentyFourHoursAgo }
    };

    if (hubId) {
      filter.$or = [
        { 'metadata.sourceHub': hubId },
        { 'metadata.destinationHub': hubId }
      ];
    }

    // Find bookings that are stuck at Picked Up or Source Hub Received for > 24 hours
    const stuckBookings = await Booking.find(filter)
      .select('trackingId status updatedAt pickupLocation dropLocation receiver')
      .limit(100);

    res.status(200).json({ success: true, data: stuckBookings, count: stuckBookings.length });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch unscanned alerts.' });
  }
};

// --- GET ALL SCAN EVENTS (with filters) ---
exports.getAllScans = async (req, res) => {
  try {
    const { scanType, isDuplicate, isMismatch, hubId, from, to } = req.query;
    const filter = {};
    if (scanType) filter.scanType = scanType;
    if (isDuplicate !== undefined) filter.isDuplicate = isDuplicate === 'true';
    if (isMismatch !== undefined) filter.isMismatch = isMismatch === 'true';
    if (hubId) filter.hubId = hubId;
    if (from || to) {
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = new Date(from);
      if (to) filter.createdAt.$lte = new Date(to);
    }

    const scans = await ScanEvent.find(filter)
      .populate('scannedBy', 'name role')
      .populate('hubId', 'name')
      .sort({ createdAt: -1 })
      .limit(200);

    res.status(200).json({ success: true, data: scans, count: scans.length });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch scans.' });
  }
};

// --- VERIFY HUB WEIGHT & RECALCULATE INTERCITY CHARGE ---
exports.verifyHubWeight = async (req, res) => {
  try {
    const { trackingId, verifiedWeight } = req.body;
    const weightNum = Number(verifiedWeight);
    if (!trackingId || isNaN(weightNum) || weightNum <= 0) {
      return res.status(400).json({ success: false, error: 'Valid trackingId and verifiedWeight (kg) are required.' });
    }

    const booking = await Booking.findOne({ trackingId: trackingId.trim() });
    if (!booking) {
      return res.status(404).json({ success: false, error: 'Parcel not found.' });
    }

    const { ensureIntercityRateCard, computeIntercityQuote } = require('../models/IntercityRateCard');
    const card = await ensureIntercityRateCard();

    // Estimate route distance from pickup/drop lat/lng or fallback
    let distKm = 150;
    const pLat = booking.pickupLocation?.lat;
    const pLng = booking.pickupLocation?.lng;
    const dLat = booking.dropLocation?.lat;
    const dLng = booking.dropLocation?.lng;
    if (pLat && pLng && dLat && dLng) {
      const toRad = (v) => (v * Math.PI) / 180;
      const dLa = toRad(dLat - pLat);
      const dLo = toRad(dLng - pLng);
      const a = Math.sin(dLa / 2) ** 2 + Math.cos(toRad(pLat)) * Math.cos(toRad(dLat)) * Math.sin(dLo / 2) ** 2;
      distKm = Math.max(10, Math.round(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 1.25));
    }

    const quote = computeIntercityQuote(card, {
      distanceKm: distKm,
      actualWeight: weightNum,
      serviceType: booking.preferences?.speed === 'Express' ? 'Express' : 'Standard'
    });

    const oldWeight = Number(booking.packageDetails?.weight) || 1;
    booking.packageDetails = booking.packageDetails || {};
    booking.packageDetails.weight = weightNum;

    let extraDue = 0;
    if (booking.paymentFlow && booking.deliveryMode === 'HUB_RELAY') {
      const oldShipment = Number(booking.paymentFlow.shipment_charge) || 0;
      if (quote.shipmentCharge > oldShipment) {
        extraDue = quote.shipmentCharge - oldShipment;
        booking.paymentFlow.shipment_charge = quote.shipmentCharge;
        if (booking.paymentFlow.shipment_payment?.status === 'PAID') {
          // Difference to be collected at destination
          booking.paymentFlow.shipment_payment.status = 'PENDING';
          booking.paymentFlow.shipment_payment.payment_by = 'RECEIVER';
        }
        booking.pricing.total = (Number(booking.pricing?.total) || 0) + extraDue;
      }
    }

    await booking.save();
    res.status(200).json({
      success: true,
      message: extraDue > 0
        ? `Weight updated (${oldWeight}kg -> ${weightNum}kg). Extra ₹${extraDue} added to Receiver To-Pay.`
        : `Weight verified at ${weightNum}kg. No extra charge.`,
      data: { trackingId: booking.trackingId, verifiedWeight: weightNum, extraDue, paymentFlow: booking.paymentFlow }
    });
  } catch (error) {
    console.error('verifyHubWeight error:', error);
    res.status(500).json({ success: false, error: 'Failed to verify weight.' });
  }
};

// --- PREVIEW ORDER A-TO-Z DETAILS FROM QR CODE OR HANDOFF CODE ---
exports.previewScan = async (req, res) => {
  try {
    const rawCode = req.body?.code || req.body?.trackingId || req.params?.code || req.query?.code;
    const explicitBookingId = req.body?.bookingId;
    const hubId = req.body?.hubId || req.query?.hubId;
    const scanType = req.body?.scanType || req.query?.scanType || 'SourceHubReceive';

    if (!rawCode && !explicitBookingId) {
      return res.status(400).json({ success: false, error: 'QR code or Handoff/Tracking code is required.' });
    }

    const booking = await findBookingByCode(rawCode, explicitBookingId, true);
    if (!booking) {
      console.warn('[Scan Preview] 404 — rawCode:', JSON.stringify(rawCode), 'hubId:', hubId);
      return res.status(404).json({ success: false, error: 'Order not found. Please check the QR code or Handoff Code.' });
    }

    if (!isHubEligibleBooking(booking)) {
      return res.status(400).json({
        success: false,
        isDirectCityOrder: true,
        error: 'This is a Within-City Direct Delivery order. Hub QR/Code scan is only for Hub Relay / Outstation orders.'
      });
    }

    // Strict Hub ownership check — reject other hubs with exact clear message
    if (hubId && (scanType === 'SourceHubReceive' || scanType === 'DestinationHubReceive')) {
      const assignedHubRef = scanType === 'SourceHubReceive'
        ? booking.metadata?.sourceHub
        : booking.metadata?.destinationHub;
      const assignedHubId = assignedHubRef ? String(assignedHubRef._id || assignedHubRef) : '';
      if (assignedHubId && assignedHubId !== String(hubId)) {
        return res.status(403).json({
          success: false,
          wrongHub: true,
          error: 'This order is not related to this hub.'
        });
      }
    }

    return res.status(200).json({
      success: true,
      data: formatBookingSummary(booking)
    });
  } catch (error) {
    console.error('[Scan Preview] Error:', error.message);
    res.status(500).json({ success: false, error: 'Failed to fetch order details for scan.' });
  }
};
