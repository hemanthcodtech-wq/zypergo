const Booking = require('../models/Booking');
const Partner = require('../models/Partner');
const User = require('../models/User');
const Hub = require('../models/Hub');
const NotificationService = require('../services/notificationService');

// --- Dashboard KPIs ---
exports.getDashboardStats = async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const totalBookings = await Booking.countDocuments();
    const todaysBookings = await Booking.countDocuments({ createdAt: { $gte: today } });
    
    const inTransit = await Booking.countDocuments({ status: { $in: ['In Transit', 'Out for Delivery', 'Rider On the Way'] } });
    const pendingPickups = await Booking.countDocuments({ status: { $in: ['Pending', 'Booking Confirmed', 'Rider Assigned'] } });
    const delivered = await Booking.countDocuments({ status: 'Delivered' });
    const failed = await Booking.countDocuments({ status: 'Failed' });
    const returns = await Booking.countDocuments({ status: 'Returned' });
    const exceptions = await Booking.countDocuments({ status: { $in: ['Delayed', 'Failed', 'Returned', 'Cancelled'] } });

    // Financial Aggregation
    const financialStats = await Booking.aggregate([
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: '$pricing.total' },
          cashCollection: {
            $sum: {
              $cond: [
                { $eq: ['$payment.mode', 'Cash'] },
                '$pricing.total',
                0
              ]
            }
          }
        }
      }
    ]);

    const revenue = financialStats.length > 0 ? financialStats[0].totalRevenue : 0;
    const cashCollection = financialStats.length > 0 ? financialStats[0].cashCollection : 0;

    // Hub-wise Aggregation (using sourceHub)
    const hubWiseParcels = await Booking.aggregate([
      { $match: { "metadata.sourceHub": { $exists: true, $ne: null } } },
      { $group: { _id: "$metadata.sourceHub", count: { $sum: 1 } } },
      { $lookup: { from: 'hubs', localField: '_id', foreignField: '_id', as: 'hubInfo' } },
      { $unwind: { path: '$hubInfo', preserveNullAndEmptyArrays: true } },
      { $project: { _id: 1, count: 1, hubName: { $ifNull: ["$hubInfo.name", "Unknown Hub"] } } }
    ]);

    res.status(200).json({
      success: true,
      data: {
        totalBookings,
        todaysBookings,
        inTransit,
        pendingPickups,
        delivered,
        failed,
        returns,
        exceptions,
        revenue,
        cashCollection,
        hubWiseParcels,
        // Mock Alerts for now
        alerts: {
          delayedRoutes: 2,
          highRisk: 1,
          unscanned: 3,
          partnerExceptions: 0,
          complaints: 1
        }
      }
    });
  } catch (error) {
    console.error('Stats error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch stats' });
  }
};

// --- Booking Management ---
exports.getAllBookings = async (req, res) => {
  try {
    const { status, search, deliveryType, startDate, endDate } = req.query;
    let filter = {};
    if (status && status !== 'All') filter.status = status;
    if (deliveryType) filter['metadata.deliveryType'] = deliveryType;
    if (startDate && endDate) {
      filter.createdAt = { $gte: new Date(startDate), $lte: new Date(endDate) };
    }
    if (search) {
      const regex = new RegExp(search, 'i');
      filter.$or = [
        { trackingId: regex },
        { 'receiver.name': regex },
        { 'receiver.phone': regex },
        { 'pickupLocation.pincode': regex },
        { 'dropLocation.pincode': regex }
      ];
    }
    const bookings = await Booking.find(filter)
      .populate('metadata.sourceHub', 'name')
      .populate('metadata.assignedPartner', 'companyName')
      .populate('sender', 'name phone')
      .populate('assignedRiders.riderId', 'name phone')
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: bookings });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch bookings' });
  }
};

exports.updateBookingAdmin = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const booking = await Booking.findById(id);
    if (!booking) return res.status(404).json({ success: false, error: 'Booking not found' });

    if (updates.pricing) {
      booking.pricing = { ...(booking.pricing?.toObject() || {}), ...updates.pricing };
    }
    if (updates.helpers) {
      booking.helpers = { ...(booking.helpers?.toObject() || {}), ...updates.helpers };
    }
    if (updates.helperPayout !== undefined) {
      if (!booking.pricing) booking.pricing = {};
      booking.pricing.helperPayout = Number(updates.helperPayout);
      if (!booking.helpers) booking.helpers = {};
      booking.helpers.helperPayout = Number(updates.helperPayout);
    }
    if (updates.riderPayout !== undefined) {
      if (!booking.pricing) booking.pricing = {};
      booking.pricing.riderPayout = Number(updates.riderPayout);
    }
    if (updates.totalPrice !== undefined) {
      if (!booking.pricing) booking.pricing = {};
      booking.pricing.total = Number(updates.totalPrice);
    }
    if (updates.paymentStatus) {
      if (!booking.payment) booking.payment = {};
      booking.payment.status = updates.paymentStatus;
    }
    if (updates.status) {
      booking.status = updates.status;
      booking.trackingHistory.push({
        status: updates.status,
        description: updates.description || 'Updated by Admin manually.'
      });
    }

    // Apply any other top-level fields
    Object.keys(updates).forEach(key => {
      if (!['pricing', 'helpers', 'helperPayout', 'riderPayout', 'totalPrice', 'paymentStatus', 'status'].includes(key)) {
        booking[key] = updates[key];
      }
    });

    await booking.save();
    res.status(200).json({ success: true, data: booking });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to update booking', details: error.message });
  }
};

exports.assignRider = async (req, res) => {
  try {
    const { id } = req.params;
    const { riderId } = req.body;
    const mongoose = require('mongoose');

    const validScannedBy = (req.user?._id && mongoose.Types.ObjectId.isValid(req.user._id)) 
      ? req.user._id 
      : (mongoose.Types.ObjectId.isValid(riderId) ? riderId : undefined);

    const historyEntry = {
      status: 'Rider Assigned',
      description: 'Captain has accepted the booking and is on the way to pickup.'
    };
    if (validScannedBy) {
      historyEntry.scannedBy = validScannedBy;
    }

    const booking = await Booking.findOneAndUpdate(
      { 
        _id: id, 
        status: { $in: ['Pending', 'Booking Confirmed', 'Relay Handoff Pending', 'Searching', 'Finding Captain', 'Booked'] } 
      },
      {
        status: 'Rider Assigned',
        currentRider: riderId,
        assignedRider: riderId,
        $push: {
          assignedRiders: { riderId, status: 'Active' },
          trackingHistory: historyEntry
        }
      },
      { new: true }
    );

    if (!booking) return res.status(400).json({ success: false, error: 'Booking not available or already assigned' });

    // Populate full rider and customer details for real-time tracking broadcast
    const fullBooking = await Booking.findById(booking._id)
      .populate('currentRider', 'name phone photoUrl avatar riderDetails')
      .populate('assignedRider', 'name phone photoUrl avatar riderDetails')
      .populate('sender', 'name phone email pickupOtp');

    // Real-Time Socket Broadcast to Customer Tracking Room
    try {
      const socketService = require('../socket');
      const io = socketService.getIO();
      if (io) {
        io.to(`track_${booking.trackingId}`).emit('rider_assigned', {
          trackingId: booking.trackingId,
          status: 'Rider Assigned',
          rider: fullBooking?.currentRider || fullBooking?.assignedRider,
          currentRider: fullBooking?.currentRider || fullBooking?.assignedRider,
          booking: fullBooking
        });
        io.to(`track_${booking.trackingId}`).emit('order_status_update', {
          trackingId: booking.trackingId,
          status: 'Rider Assigned',
          booking: fullBooking
        });
        io.to('available_riders').emit('booking_accepted_by_other', {
          bookingId: booking._id,
          trackingId: booking.trackingId
        });
      }
    } catch (sockErr) {
      console.warn('Socket broadcast error on assignRider:', sockErr.message);
    }

    // Trigger Customer Push Notification
    try {
      const NotificationService = require('../services/notificationService');
      const customerPhone = fullBooking?.sender?.phone || booking?.customerPhone || booking?.pickupLocation?.phone;
      if (NotificationService && customerPhone) {
        NotificationService.notifyRiderAssigned(booking, customerPhone);
      }
    } catch (notifErr) {
      console.warn('Notification error on assignRider:', notifErr.message);
    }

    res.status(200).json({ success: true, data: fullBooking || booking });
  } catch (error) {
    console.error('Error in assignRider:', error);
    res.status(500).json({ success: false, error: 'Failed to assign rider' });
  }
};

exports.logTransit = async (req, res) => {
  try {
    const { id } = req.params;
    const { carrierName, vehicleNumber, dispatchTime, arrivalTime } = req.body;
    const booking = await Booking.findById(id);
    if (!booking) return res.status(404).json({ success: false, error: 'Booking not found' });

    booking.intercityTransitLog.push({
      carrierName, vehicleNumber, dispatchTime, arrivalTime, loggedBy: req.user?._id
    });
    
    if (dispatchTime) {
      booking.status = 'In Transit';
      booking.trackingHistory.push({
        status: 'In Transit',
        description: `Dispatched via ${carrierName} (${vehicleNumber})`
      });
    }

    await booking.save();
    res.status(200).json({ success: true, data: booking });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to log transit details' });
  }
};

exports.getAvailableRiders = async (req, res) => {
  try {
    const riders = await User.find({ role: 'Rider', 'riderDetails.isOnline': true }).select('name phone riderDetails');
    res.status(200).json({ success: true, data: riders });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch riders' });
  }
};

// --- Partner Management ---
exports.getPartners = async (req, res) => {
  try {
    const partners = await Partner.find();
    res.status(200).json({ success: true, data: partners });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch partners' });
  }
};

exports.createPartner = async (req, res) => {
  try {
    const partner = new Partner(req.body);
    await partner.save();
    res.status(201).json({ success: true, data: partner });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to create partner' });
  }
};

exports.sendBroadcast = async (req, res) => {
  try {
    const { title, body, target } = req.body;
    // Mock FCM push notification blast
    console.log(`[FCM Broadcast]: ${title} - ${body} (Target: ${target})`);
    res.status(200).json({ success: true, message: 'Broadcast sent via FCM' });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to send broadcast' });
  }
};

// --- Admin Management ---
exports.createUser = async (req, res) => {
  try {
    const { name, email, phone, password, role } = req.body;
    
    // Check if user already exists
    const existingUser = await User.findOne({ phone });
    if (existingUser) {
      return res.status(400).json({ success: false, error: 'User with this phone already exists' });
    }

    const user = new User({
      name,
      email,
      phone,
      password, // Password will be hashed in the pre-save hook
      role
    });

    await user.save();
    
    // Don't return password
    user.password = undefined;

    res.status(201).json({ success: true, data: user });
  } catch (error) {
    console.error('Error creating user:', error);
    res.status(500).json({ success: false, error: 'Failed to create user' });
  }
};

exports.approveRider = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id);
    if (!user || user.role !== 'Rider') {
      return res.status(404).json({ success: false, error: 'Rider not found' });
    }

    user.riderDetails.approvalStatus = 'Approved';
    user.riderDetails.rejectionReason = '';
    
    // Generate secure random 8 character password if not already set
    let generatedPassword = '';
    if (!user.password) {
      generatedPassword = Math.random().toString(36).slice(-8);
      user.password = generatedPassword;
    }

    await user.save();

    if (user.email) {
       try {
         const { getFrontendUrl } = require('../utils/urlHelper');
         const riderUrl = getFrontendUrl('rider');

         const htmlBody = NotificationService.generateEmailTemplate({
           title: 'You are Approved! 🎉',
           message: `Hello ${user.name},<br><br>Your Captain application has been <b>approved</b> by the admin team! You can now log in to the ZyperGo Captain App and start receiving orders.`,
           ...(generatedPassword ? { otpCode: generatedPassword } : {}),
           buttonText: 'Login to ZyperGo Captain',
           buttonUrl: riderUrl,
           footerNote: 'Welcome to the ZyperGo Fleet!'
         });

         await NotificationService.sendEmail(
           user.email,
           'You are approved! Welcome to ZyperGo Captains',
           htmlBody
         );
       } catch (emailErr) {
         console.warn('Approval email warning:', emailErr.message);
       }
    }

    res.status(200).json({ success: true, data: user });
  } catch (error) {
    console.error('Error approving rider:', error);
    res.status(500).json({ success: false, error: 'Failed to approve rider' });
  }
};

exports.rejectRider = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body || {};
    const user = await User.findById(id);
    if (!user || user.role !== 'Rider') {
      return res.status(404).json({ success: false, error: 'Rider not found' });
    }

    user.riderDetails.approvalStatus = 'Rejected';
    user.riderDetails.rejectionReason = reason || 'Application did not meet verification requirements.';
    user.riderDetails.isOnline = false;
    user.riderDetails.isOnShift = false;
    await user.save();

    res.status(200).json({ success: true, data: user });
  } catch (error) {
    console.error('Error rejecting rider:', error);
    res.status(500).json({ success: false, error: 'Failed to reject rider' });
  }
};

exports.approveVehicleChange = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id).lean();
    if (!user || user.role !== 'Rider') {
      return res.status(404).json({ success: false, error: 'Rider not found' });
    }
    const pending = user.riderDetails?.pendingVehicleChange;
    if (!pending || pending.status !== 'Pending') {
      return res.status(400).json({ success: false, error: 'No pending vehicle change request found.' });
    }

    const setFields = {};
    if (pending.vehicleType) {
      setFields['riderDetails.vehicleType'] = pending.vehicleType;
    }
    if (pending.vehicleRegistration !== undefined && pending.vehicleRegistration !== '') {
      setFields['riderDetails.vehicleRegistration'] = pending.vehicleRegistration;
      setFields['riderDetails.vehicleNumber'] = pending.vehicleRegistration;
    }
    if (pending.vehicleImageUrl) {
      setFields['vehicleImageUrl'] = pending.vehicleImageUrl;
      setFields['riderDetails.vehicleImageUrl'] = pending.vehicleImageUrl;
      setFields['riderDetails.documents.vehiclePicUrl'] = pending.vehicleImageUrl;
    }

    const updated = await User.findByIdAndUpdate(
      id,
      {
        $set: setFields,
        $unset: { 'riderDetails.pendingVehicleChange': '' }
      },
      { returnDocument: 'after' }
    ).select('-password');

    res.status(200).json({ success: true, message: 'Vehicle change approved!', data: updated });
  } catch (error) {
    console.error('Error approving vehicle change:', error);
    res.status(500).json({ success: false, error: 'Failed to approve vehicle change' });
  }
};

exports.rejectVehicleChange = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body || {};
    const user = await User.findById(id).lean();
    if (!user || user.role !== 'Rider') {
      return res.status(404).json({ success: false, error: 'Rider not found' });
    }
    if (!user.riderDetails?.pendingVehicleChange) {
      return res.status(400).json({ success: false, error: 'No pending vehicle change request found.' });
    }

    const updated = await User.findByIdAndUpdate(
      id,
      {
        $set: {
          'riderDetails.pendingVehicleChange.status': 'Rejected',
          'riderDetails.pendingVehicleChange.rejectionReason': reason || 'Vehicle change request rejected by Admin.'
        }
      },
      { returnDocument: 'after' }
    ).select('-password');

    res.status(200).json({ success: true, message: 'Vehicle change rejected.', data: updated });
  } catch (error) {
    console.error('Error rejecting vehicle change:', error);
    res.status(500).json({ success: false, error: 'Failed to reject vehicle change' });
  }
};

exports.getRiders = async (req, res) => {
  try {
    const riders = await User.find({ role: 'Rider' }).select('-password').sort({ createdAt: -1 }).lean();
    res.status(200).json({ success: true, data: riders });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch riders' });
  }
};

exports.getUsers = async (req, res) => {
  try {
    const { role } = req.query;
    const filter = role && role !== 'all' ? { role } : {};

    const [users, bookingStats] = await Promise.all([
      User.find(filter)
        .select('-password -otp -otpExpiry -resetPasswordToken -resetPasswordExpires')
        .sort({ createdAt: -1 })
        .lean(),
      Booking.aggregate([
        { $match: { customer: { $ne: null } } },
        {
          $group: {
            _id: '$customer',
            bookingCount: { $sum: 1 },
            totalSpent: { $sum: { $ifNull: ['$pricing.totalAmount', 0] } },
            lastBookingAt: { $max: '$createdAt' }
          }
        }
      ])
    ]);

    const statsMap = new Map(
      bookingStats.map(s => [String(s._id), s])
    );

    const enriched = users.map(u => {
      const st = statsMap.get(String(u._id));
      return {
        ...u,
        bookingCount: st?.bookingCount || 0,
        totalSpent: st?.totalSpent || 0,
        lastBookingAt: st?.lastBookingAt || null
      };
    });

    res.status(200).json({ success: true, data: enriched });
  } catch (error) {
    console.error('getUsers error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch users' });
  }
};

exports.toggleUserStatus = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });
    if (user.role === 'SuperAdmin') {
      return res.status(403).json({ success: false, error: 'Cannot deactivate SuperAdmin account' });
    }
    user.isActive = !user.isActive;
    await user.save();
    res.status(200).json({ success: true, data: { _id: user._id, isActive: user.isActive } });
  } catch (error) {
    console.error('toggleUserStatus error:', error);
    res.status(500).json({ success: false, error: 'Failed to update user status' });
  }
};

exports.deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });
    if (user.role === 'SuperAdmin') {
      return res.status(403).json({ success: false, error: 'Cannot delete SuperAdmin account' });
    }
    await User.findByIdAndDelete(req.params.id);
    res.status(200).json({ success: true, message: 'User deleted permanently' });
  } catch (error) {
    console.error('deleteUser error:', error);
    res.status(500).json({ success: false, error: 'Failed to delete user' });
  }
};

exports.getWithdrawalRequests = async (req, res) => {
  try {
    const WithdrawalRequest = require('../models/WithdrawalRequest');
    const requests = await WithdrawalRequest.find()
      .populate('rider', 'name phone email role photoUrl riderDetails.bankDetails riderDetails.earnings customerWallet.balance')
      .populate('hub', 'name address.city contactDetails wallet.balance')
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: requests });
  } catch (error) {
    console.error('getWithdrawalRequests error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch withdrawal requests' });
  }
};

exports.approveWithdrawalRequest = async (req, res) => {
  try {
    const WithdrawalRequest = require('../models/WithdrawalRequest');
    const Settlement = require('../models/Settlement');
    const { id } = req.params;
    const { paymentProofUrl, transactionRef, adminNote } = req.body || {};

    if (!paymentProofUrl) {
      return res.status(400).json({ success: false, error: 'Payment proof screenshot/receipt is required before approving.' });
    }

    const requestDoc = await WithdrawalRequest.findById(id);
    if (!requestDoc) {
      return res.status(404).json({ success: false, error: 'Withdrawal request not found' });
    }
    if (requestDoc.status !== 'Pending') {
      return res.status(400).json({ success: false, error: `Request is already ${requestDoc.status}` });
    }

    let newBalance = 0;

    if (requestDoc.requesterRole === 'Hub' && requestDoc.hub) {
      const Hub = require('../models/Hub');
      const updatedHub = await Hub.findOneAndUpdate(
        { _id: requestDoc.hub, 'wallet.balance': { $gte: requestDoc.amount } },
        {
          $inc: { 'wallet.balance': -requestDoc.amount },
          $push: {
            'wallet.transactions': {
              type: 'DEBIT',
              amount: requestDoc.amount,
              description: `Manual Payout Approved${transactionRef ? ` (Ref: ${transactionRef})` : ''}`,
              createdAt: new Date()
            }
          }
        },
        { new: true }
      );
      if (!updatedHub) {
        return res.status(400).json({ success: false, error: 'Insufficient wallet balance on Hub account.' });
      }
      newBalance = updatedHub.wallet?.balance ?? 0;

      await Settlement.create({
        entityType: 'Hub',
        entityId: requestDoc.hub,
        entityTypeModel: 'Hub',
        type: 'Payout',
        amount: requestDoc.amount,
        status: 'Settled',
        notes: `Manual Hub Payout Approved${transactionRef ? ` (Ref: ${transactionRef})` : ''}`,
        processedBy: req.user?.id || requestDoc.rider
      });
    } else if (requestDoc.requesterRole === 'Customer') {
      const updatedCustomer = await User.findOneAndUpdate(
        { _id: requestDoc.rider, 'customerWallet.balance': { $gte: requestDoc.amount } },
        {
          $inc: { 'customerWallet.balance': -requestDoc.amount },
          $push: {
            'customerWallet.transactions': {
              title: `Wallet Withdrawal Paid${transactionRef ? ` (Ref: ${transactionRef})` : ''}`,
              amount: requestDoc.amount,
              type: 'debit',
              createdAt: new Date()
            }
          }
        },
        { new: true }
      );
      if (!updatedCustomer) {
        return res.status(400).json({ success: false, error: 'Insufficient wallet balance on Customer account.' });
      }
      newBalance = updatedCustomer.customerWallet?.balance ?? 0;
    } else {
      const updatedRider = await User.findOneAndUpdate(
        { _id: requestDoc.rider, 'riderDetails.earnings.walletBalance': { $gte: requestDoc.amount } },
        { $inc: { 'riderDetails.earnings.walletBalance': -requestDoc.amount } },
        { new: true }
      );

      if (!updatedRider) {
        return res.status(400).json({ success: false, error: 'Insufficient wallet balance on Captain account.' });
      }
      newBalance = updatedRider.riderDetails?.earnings?.walletBalance ?? 0;

      await Settlement.create({
        entityType: 'Rider',
        entityId: requestDoc.rider,
        entityTypeModel: 'User',
        type: 'Payout',
        amount: requestDoc.amount,
        status: 'Settled',
        notes: `Manual Payout Approved${transactionRef ? ` (Ref: ${transactionRef})` : ''}`,
        processedBy: req.user?.id || requestDoc.rider
      });
    }

    requestDoc.status = 'Approved';
    requestDoc.paymentProofUrl = paymentProofUrl;
    requestDoc.transactionRef = transactionRef || '';
    requestDoc.adminNote = adminNote || '';
    requestDoc.reviewedBy = req.user?.id || undefined;
    requestDoc.reviewedAt = new Date();
    await requestDoc.save();

    res.status(200).json({
      success: true,
      data: requestDoc,
      newBalance,
      message: 'Withdrawal approved, payment proof attached, and wallet debited!'
    });
  } catch (error) {
    console.error('approveWithdrawalRequest error:', error);
    res.status(500).json({ success: false, error: 'Failed to approve withdrawal request' });
  }
};

exports.rejectWithdrawalRequest = async (req, res) => {
  try {
    const WithdrawalRequest = require('../models/WithdrawalRequest');
    const { id } = req.params;
    const { adminNote } = req.body || {};

    const requestDoc = await WithdrawalRequest.findById(id);
    if (!requestDoc) {
      return res.status(404).json({ success: false, error: 'Withdrawal request not found' });
    }
    if (requestDoc.status !== 'Pending') {
      return res.status(400).json({ success: false, error: `Request is already ${requestDoc.status}` });
    }

    requestDoc.status = 'Rejected';
    requestDoc.adminNote = adminNote || 'Rejected by Admin';
    requestDoc.reviewedBy = req.user?.id || undefined;
    requestDoc.reviewedAt = new Date();
    await requestDoc.save();

    res.status(200).json({ success: true, data: requestDoc, message: 'Withdrawal request rejected.' });
  } catch (error) {
    console.error('rejectWithdrawalRequest error:', error);
    res.status(500).json({ success: false, error: 'Failed to reject withdrawal request' });
  }
};

exports.getPendingApprovalCounts = async (req, res) => {
  try {
    const [hubApprovals, riderApprovals, vehicleChangeApprovals] = await Promise.all([
      Hub.countDocuments({ approvalStatus: 'Pending' }),
      User.countDocuments({ role: 'Rider', 'riderDetails.approvalStatus': 'Pending' }),
      User.countDocuments({
        role: 'Rider',
        'riderDetails.pendingVehicleChange.status': 'Pending',
        'riderDetails.pendingVehicleChange.vehicleType': { $exists: true, $ne: '' }
      })
    ]);
    res.status(200).json({
      success: true,
      data: {
        hubApprovals,
        riderApprovals: riderApprovals + vehicleChangeApprovals,
        newRiderApprovals: riderApprovals,
        vehicleChangeApprovals
      }
    });
  } catch (error) {
    console.error('getPendingApprovalCounts error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch pending approval counts' });
  }
};
