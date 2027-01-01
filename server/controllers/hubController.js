const mongoose = require('mongoose');
const Hub = require('../models/Hub');
const Booking = require('../models/Booking');
const Manifest = require('../models/Manifest');
const User = require('../models/User');
const NotificationService = require('../services/notificationService');

// --- HUB SETUP ---
exports.getAllHubs = async (req, res) => {
  try {
    let filter = { approvalStatus: { $nin: ['Pending', 'Rejected'] } };
    if (['HubManager', 'HubOperator'].includes(req.user.role)) {
       const user = await User.findById(req.user.id);
       if (user && user.assignedHubForStaff) {
          filter._id = user.assignedHubForStaff;
       } else {
          return res.status(200).json({ success: true, data: [] });
       }
    }
    const hubs = await Hub.find(filter).sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: hubs });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch hubs' });
  }
};

exports.getDestinationHubs = async (req, res) => {
  try {
    // Return a simplified list of all active hubs for destination selection
    const hubs = await Hub.find({ isActive: true }).select('_id name address.city').sort({ name: 1 });
    res.status(200).json({ success: true, data: hubs });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch destination hubs' });
  }
};

// Public: Hub Manager Self-Onboarding Application (Pending Admin Approval)
exports.onboardHub = async (req, res) => {
  try {
    const { name, imageUrl, address, contactDetails, capacity, password } = req.body;
    if (!name?.trim() || !contactDetails?.managerName?.trim() || !contactDetails?.phone?.trim()) {
      return res.status(400).json({ success: false, error: 'Hub Name, Manager Name, and Mobile Number are required.' });
    }
    if (password !== undefined && String(password).length < 6) {
      return res.status(400).json({ success: false, error: 'Password must be at least 6 characters.' });
    }

    const cleanPhone = String(contactDetails.phone).replace(/\D/g, '').slice(-10);
    const cleanEmail = (contactDetails.email || '').trim().toLowerCase();

    const existingUser = await User.findOne({
      role: { $in: ['HubManager', 'HubOperator'] },
      $or: [
        { phone: cleanPhone },
        ...(cleanEmail ? [{ email: cleanEmail }] : [])
      ]
    });

    if (existingUser) {
      return res.status(400).json({ success: false, error: 'A Hub Manager account with this phone or email already exists.' });
    }

    const finalPassword = (password && String(password).length >= 6)
      ? String(password)
      : `Hub-${Math.floor(100000 + Math.random() * 900000)}`;
    const manager = new User({
      name: contactDetails.managerName.trim(),
      email: cleanEmail || undefined,
      phone: cleanPhone,
      password: finalPassword,
      role: 'HubManager',
      isActive: false // Blocked until Admin approves
    });
    await manager.save();

    const hub = new Hub({
      name: name.trim(),
      imageUrl: imageUrl || '',
      address: {
        line1: address?.line1 || '',
        city: address?.city || '',
        state: address?.state || '',
        pincode: address?.pincode || '',
        lat: address?.lat ? Number(address.lat) : undefined,
        lng: address?.lng ? Number(address.lng) : undefined
      },
      contactDetails: {
        managerName: contactDetails.managerName.trim(),
        phone: cleanPhone,
        email: cleanEmail
      },
      capacity: {
        maxCapacity: Number(capacity?.maxCapacity) || 5000,
        currentParcels: 0
      },
      managerId: manager._id,
      approvalStatus: 'Pending',
      isActive: false
    });
    await hub.save();

    manager.assignedHubForStaff = hub._id;
    await manager.save();

    // Notify Admin via Email (zypergo2026@gmail.com)
    NotificationService.notifyAdminNewApproval({
      subject: `New Hub Approval Request: ${hub.name}`,
      title: 'New Hub Registration Request',
      message: `A new Hub onboarding application has been submitted and is waiting for Admin approval.<br/><br/>
        <strong>Hub Name:</strong> ${hub.name}<br/>
        <strong>Location:</strong> ${[address?.line1, address?.city, address?.state, address?.pincode].filter(Boolean).join(', ') || 'N/A'}<br/>
        <strong>Manager Name:</strong> ${contactDetails.managerName.trim()}<br/>
        <strong>Mobile:</strong> ${cleanPhone}<br/>
        <strong>Email:</strong> ${cleanEmail || 'Not provided'}`,
      ctaText: 'Review Hub Requests',
      ctaUrl: 'https://zypergo.com/admin/hub-approvals'
    });

    res.status(201).json({
      success: true,
      message: 'Hub onboarding application submitted! Please wait for Admin approval before logging in.',
      data: { hubId: hub._id, approvalStatus: 'Pending' }
    });
  } catch (error) {
    console.error('onboardHub error:', error);
    res.status(500).json({ success: false, error: 'Failed to submit hub onboarding request.' });
  }
};

// Admin: List Hub Approval Requests (Pending / Rejected)
exports.getHubRequests = async (req, res) => {
  try {
    const hubs = await Hub.find({ approvalStatus: { $in: ['Pending', 'Rejected'] } })
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: hubs });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch hub approval requests' });
  }
};

// Admin: Approve Hub Request
exports.approveHub = async (req, res) => {
  try {
    const hub = await Hub.findById(req.params.id);
    if (!hub) return res.status(404).json({ success: false, error: 'Hub not found' });

    hub.approvalStatus = 'Approved';
    hub.isActive = true;
    hub.rejectionReason = '';
    await hub.save();

    await User.updateMany(
      { assignedHubForStaff: hub._id, role: { $in: ['HubManager', 'HubOperator'] } },
      { $set: { isActive: true } }
    );

    if (hub.contactDetails?.email) {
      const { getFrontendUrl } = require('../utils/urlHelper');
      const hubUrl = getFrontendUrl('hub');
      const htmlBody = NotificationService.generateEmailTemplate({
        title: `Hub Approved: ${hub.name}`,
        message: `Congratulations ${hub.contactDetails.managerName || 'Partner'}! Your Hub application for <b>${hub.name}</b> has been approved by Admin.<br><br>You can now log in to your Hub Operations Console using your mobile number or email.<br><br><b>Hub Login:</b> <a href="${hubUrl}">${hubUrl}</a>`,
        buttonText: 'Login to Hub Portal',
        buttonUrl: hubUrl
      });
      NotificationService.sendEmail(hub.contactDetails.email, 'ZyperGo Hub Approved — You Can Now Log In', htmlBody).catch(() => {});
    }

    res.status(200).json({ success: true, data: hub, message: 'Hub approved and activated.' });
  } catch (error) {
    console.error('approveHub error:', error);
    res.status(500).json({ success: false, error: 'Failed to approve hub' });
  }
};

// Admin: Reject Hub Request
exports.rejectHub = async (req, res) => {
  try {
    const hub = await Hub.findById(req.params.id);
    if (!hub) return res.status(404).json({ success: false, error: 'Hub not found' });

    hub.approvalStatus = 'Rejected';
    hub.isActive = false;
    hub.rejectionReason = req.body?.reason || 'Application rejected by Admin';
    await hub.save();

    await User.updateMany(
      { assignedHubForStaff: hub._id, role: { $in: ['HubManager', 'HubOperator'] } },
      { $set: { isActive: false } }
    );

    res.status(200).json({ success: true, data: hub, message: 'Hub request rejected.' });
  } catch (error) {
    console.error('rejectHub error:', error);
    res.status(500).json({ success: false, error: 'Failed to reject hub' });
  }
};

exports.createHub = async (req, res) => {
  try {
    const { contactDetails, ...hubData } = req.body;
    
    let createdManager = null;
    // Automatic Hub Manager Provisioning
    if (contactDetails && contactDetails.email && contactDetails.phone) {
      const existingUser = await User.findOne({ 
        role: { $in: ['HubManager', 'HubOperator'] },
        $or: [{ email: contactDetails.email }, { phone: contactDetails.phone }] 
      });

      if (existingUser) {
        return res.status(400).json({ success: false, error: 'User with this email or phone already exists.' });
      }

      // Generate a simple random password
      const generatedPassword = `Hub-${Math.floor(1000 + Math.random() * 9000)}`;

      createdManager = new User({
        name: contactDetails.managerName || 'Hub Manager',
        email: contactDetails.email,
        phone: contactDetails.phone,
        password: generatedPassword,
        role: 'HubManager',
        isActive: true
      });

      await createdManager.save();

      const { getFrontendUrl } = require('../utils/urlHelper');
      const hubUrl = getFrontendUrl('hub');

      // Fire-and-forget email
      const htmlBody = NotificationService.generateEmailTemplate({
        title: `Welcome, ${createdManager.name}!`,
        message: `Your Hub Manager account has been created. You can now log in to the ZyperGo Hub Portal to manage your hub operations.<br><br><b>Login Portal:</b> <a href="${hubUrl}">${hubUrl}</a><br><b>Phone Number:</b> ${createdManager.phone}<br><b>Password:</b> ${generatedPassword}`,
        buttonText: 'Login to Hub Portal',
        buttonUrl: hubUrl,
        footerNote: 'Please change your password after first login. If you did not request this access, contact your administrator.'
      });

      NotificationService.sendEmail(
        contactDetails.email,
        'Welcome to ZyperGo \u2014 Your Hub Manager Access',
        htmlBody
      ).then(() => {
        console.log(`[Hub Provisioning] Email sent to ${contactDetails.email}`);
      }).catch(err => {
        console.error(`[Hub Provisioning] Email failed for ${contactDetails.email}:`, err.message);
      });

    }

    const hub = new Hub({
      ...hubData,
      contactDetails
    });
    
    await hub.save();

    if (createdManager) {
      createdManager.assignedHubForStaff = hub._id;
      await createdManager.save();
    }

    if (createdManager) {
      createdManager.assignedHubForStaff = hub._id;
      await createdManager.save();
    }

    res.status(201).json({ success: true, data: hub });
  } catch (error) {
    console.error('Error creating hub:', error);
    res.status(500).json({ success: false, error: 'Failed to create hub' });
  }
};

exports.updateHub = async (req, res) => {
  try {
    const existingHub = await Hub.findById(req.params.id);
    if (!existingHub) return res.status(404).json({ success: false, error: 'Hub not found' });

    const oldEmail = existingHub.contactDetails?.email;
    const oldPhone = existingHub.contactDetails?.phone;

    const hub = await Hub.findByIdAndUpdate(req.params.id, req.body, { new: true });

    // Sync linked HubManager user account if manager name, email, or phone changed
    const nextName = hub.contactDetails?.managerName;
    const nextEmail = hub.contactDetails?.email;
    const nextPhone = hub.contactDetails?.phone;
    if (nextName || nextEmail || nextPhone) {
      const orClauses = [{ assignedHubForStaff: hub._id }];
      if (oldEmail) orClauses.push({ email: oldEmail });
      if (oldPhone) orClauses.push({ phone: oldPhone });
      const managerUser = await User.findOne({ role: 'HubManager', $or: orClauses });
      if (managerUser) {
        if (nextName) managerUser.name = nextName;
        if (nextEmail) managerUser.email = nextEmail;
        if (nextPhone) managerUser.phone = nextPhone;
        managerUser.assignedHubForStaff = hub._id;
        await managerUser.save();
      }
    }

    res.status(200).json({ success: true, data: hub });
  } catch (error) {
    console.error('updateHub error:', error);
    res.status(500).json({ success: false, error: error.message || 'Failed to update hub' });
  }
};

exports.deleteHub = async (req, res) => {
  try {
    const hub = await Hub.findById(req.params.id);
    if (!hub) return res.status(404).json({ success: false, error: 'Hub not found' });

    // Cascade delete the linked HubManager user by email or phone
    if (hub.contactDetails?.email || hub.contactDetails?.phone) {
      const query = {};
      if (hub.contactDetails.email) query.$or = [{ email: hub.contactDetails.email }];
      if (hub.contactDetails.phone) {
        if (query.$or) query.$or.push({ phone: hub.contactDetails.phone });
        else query.$or = [{ phone: hub.contactDetails.phone }];
      }
      const deletedUser = await User.findOneAndDelete({ ...query, role: 'HubManager' });
      if (deletedUser) {
        console.log(`[Hub Delete] Manager user ${deletedUser.email} removed from DB.`);
      }
    }

    await Hub.findByIdAndDelete(req.params.id);
    res.status(200).json({ success: true, message: 'Hub and associated manager account deleted successfully.' });
  } catch (error) {
    console.error('[Hub Delete] Error:', error.message);
    res.status(500).json({ success: false, error: 'Failed to delete hub' });
  }
};

exports.assignRidersToHub = async (req, res) => {
  try {
    const { riderIds } = req.body;
    const hub = await Hub.findByIdAndUpdate(
      req.params.id, 
      { $addToSet: { assignedRiders: { $each: riderIds } } },
      { new: true }
    );
    res.status(200).json({ success: true, data: hub });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to assign riders' });
  }
};

// --- HUB INVENTORY & ALERTS ---
exports.getHubInventory = async (req, res) => {
  try {
    const hubId = req.params.id;
    const hub = await Hub.findById(hubId);
    if (!hub) return res.status(404).json({ success: false, error: 'Hub not found' });

    const parcels = await Booking.aggregate([
      { 
        $match: { 
          $or: [
            { 'metadata.sourceHub': new mongoose.Types.ObjectId(hubId) },
            { 'metadata.destinationHub': new mongoose.Types.ObjectId(hubId) }
          ],
          status: { $in: ['Source Hub Received', 'Sorted', 'Partner Handover', 'Destination Hub Received', 'Returned'] }
        }
      },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    res.status(200).json({ 
      success: true, 
      data: {
        capacity: hub.capacity,
        inventoryStatus: parcels
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch inventory' });
  }
};

// --- HUB OPERATIONS ---

// 1. Receive parcel from rider through scan and digital acknowledgement.
exports.receiveParcel = async (req, res) => {
  try {
    const { bookingId, hubId, acknowledgementType } = req.body;
    
    const hub = await Hub.findById(hubId);
    if (!hub) return res.status(404).json({ success: false, error: 'Hub not found' });

    // Capacity Check
    if (hub.capacity.currentParcels >= hub.capacity.maxCapacity) {
      return res.status(400).json({ success: false, error: 'Hub capacity exceeded. Cannot receive parcel.' });
    }

    let warning = null;
    const loadPercentage = ((hub.capacity.currentParcels + 1) / hub.capacity.maxCapacity) * 100;
    if (loadPercentage >= hub.capacity.capacityThresholdAlert) {
      warning = `WARNING: Hub capacity is at ${loadPercentage.toFixed(1)}%, exceeding threshold of ${hub.capacity.capacityThresholdAlert}%`;
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) return res.status(404).json({ success: false, error: 'Booking not found' });

    let newStatus = 'Source Hub Received';
    if (booking.status === 'In Transit' || booking.status === 'Partner Handover') {
       newStatus = 'Destination Hub Received';
    }

    booking.status = newStatus;
    booking.trackingHistory.push({
      status: newStatus,
      description: `Received at hub. Ack: ${acknowledgementType || 'Digital'}`,
      location: hub.name
    });
    
    if(booking.assignedRiders && booking.assignedRiders.length > 0) {
       booking.assignedRiders[booking.assignedRiders.length - 1].status = 'Handed Over';
    }

    await booking.save();
    
    hub.capacity.currentParcels += 1;
    await hub.save();

    const HubRecord = require('../models/HubRecord');
    
    // Determine the rider who dropped it off
    let dropOffRider = null;
    if (booking.assignedRiders && booking.assignedRiders.length > 0) {
      dropOffRider = booking.assignedRiders[booking.assignedRiders.length - 1].riderId;
    }

    await HubRecord.create({
      hubId: hub._id,
      bookingId: booking._id,
      recordType: 'Inbound From Rider',
      trackingId: booking.trackingId,
      customerDetails: {
        name: booking.receiver?.name,
        phone: booking.receiver?.phone
      },
      destination: {
        address: booking.dropLocation?.address,
        pincode: booking.dropLocation?.pincode
      },
      actionBy: dropOffRider || (req.user ? req.user.id : null),
      notes: `Received at hub. Ack: ${acknowledgementType || 'Digital'}`
    });

    res.status(200).json({ success: true, data: booking, warning });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to receive parcel' });
  }
};

// 2. Sort parcels
exports.sortParcel = async (req, res) => {
  try {
    const { bookingId, hubId, route, partnerId, sortType } = req.body;
    
    const booking = await Booking.findByIdAndUpdate(bookingId, {
      status: 'Sorted',
      $push: {
        trackingHistory: {
          status: 'Sorted',
          description: `Sorted via ${sortType || 'Manual'} (Route: ${route || 'N/A'}, Partner: ${partnerId || 'N/A'})`
        }
      }
    }, { new: true });

    if (hubId) {
      const HubRecord = require('../models/HubRecord');
      await HubRecord.create({
        hubId: hubId,
        bookingId: booking._id,
        recordType: 'Other',
        trackingId: booking.trackingId,
        customerDetails: {
          name: booking.receiver?.name,
          phone: booking.receiver?.phone
        },
        destination: {
          address: booking.dropLocation?.address,
          pincode: booking.dropLocation?.pincode
        },
        route: route,
        notes: `Sorted via ${sortType || 'Manual'} (Route: ${route || 'N/A'})`,
        actionBy: req.user ? req.user.id : null
      });
    }

    res.status(200).json({ success: true, data: booking });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to sort parcel' });
  }
};

// 3. Create manifest (bag, bundle, consignment, partner manifest)
exports.createManifest = async (req, res) => {
  try {
    const { type, sourceHub, destinationHub, assignedPartner, parcels } = req.body;
    
    const manifestId = `MF-${Date.now()}`;
    const manifest = new Manifest({
      manifestId,
      type,
      sourceHub,
      destinationHub,
      assignedPartner,
      parcels,
      createdBy: req.user ? req.user.id : null
    });
    
    await manifest.save();
    
    await Booking.updateMany(
      { _id: { $in: parcels } },
      { 
        status: assignedPartner ? 'Partner Handover' : 'In Transit',
        $push: { trackingHistory: { status: assignedPartner ? 'Partner Handover' : 'In Transit', description: `Added to ${type} ${manifestId}` } }
      }
    );

    res.status(201).json({ success: true, data: manifest });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to create manifest' });
  }
};

// 4. Create last-mile route
exports.createLastMileRoute = async (req, res) => {
  try {
    const { bookingIds, riderId, hubId } = req.body;
    
    await Booking.updateMany(
      { _id: { $in: bookingIds } },
      { 
        status: 'Out for Delivery',
        $push: {
          assignedRiders: { riderId, status: 'Active' },
          trackingHistory: { status: 'Out for Delivery', description: `Assigned for last mile delivery.` }
        }
      }
    );

    const hub = await Hub.findById(hubId);
    if(hub) {
      hub.capacity.currentParcels = Math.max(0, hub.capacity.currentParcels - bookingIds.length);
      await hub.save();
    }

    res.status(200).json({ success: true, message: 'Last-mile route created successfully' });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to create last-mile route' });
  }
};

// --- HUB RECORDS ---
exports.getHubRecords = async (req, res) => {
  try {
    const hubId = req.params.id;
    const { recordType, startDate, endDate, page = 1, limit = 50 } = req.query;

    const filter = { hubId: new mongoose.Types.ObjectId(hubId) };
    if (recordType) {
      filter.recordType = recordType;
    }
    if (startDate || endDate) {
      filter.timestamp = {};
      if (startDate) filter.timestamp.$gte = new Date(startDate);
      if (endDate) filter.timestamp.$lte = new Date(endDate);
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const HubRecord = require('../models/HubRecord');
    
    const records = await HubRecord.find(filter)
      .populate('actionBy', 'name role')
      .populate('associatedHub', 'name')
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(parseInt(limit));
      
    const total = await HubRecord.countDocuments(filter);

    res.status(200).json({
      success: true,
      data: records,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    console.error('Error fetching hub records:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch hub records' });
  }
};

// --- HUB RELAY WORKFLOW ENDPOINTS ---
exports.getHubOrders = async (req, res) => {
  try {
    const hubId = req.params.id;
    const allHubs = await Hub.find({ isActive: true, approvalStatus: 'Approved' })
      .select('name code address contactPerson contactPhone')
      .lean();

    const filter = hubId === 'all'
      ? { deliveryMode: 'HUB_RELAY' }
      : {
          deliveryMode: 'HUB_RELAY',
          $or: [
            { 'metadata.sourceHub': hubId },
            { 'metadata.destinationHub': hubId }
          ]
        };

    const orders = await Booking.find(filter)
      .select('trackingId hubHandoffCode status deliveryMode pickupLocation dropLocation sender senderDetails receiver packageDetails photos pricing payment paymentFlow helpers metadata updatedAt createdAt')
      .populate('sender', 'name phone')
      .populate('metadata.sourceHub', 'name code address contactPhone')
      .populate('metadata.destinationHub', 'name code address contactPhone')
      .sort({ updatedAt: -1 })
      .limit(30)
      .lean();

    res.status(200).json({
      success: true,
      data: { orders, hubs: allHubs }
    });
  } catch (error) {
    console.error('Error fetching hub orders:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch hub orders' });
  }
};

exports.dispatchToHub = async (req, res) => {
  try {
    const {
      bookingId, targetHubId, sourceHubId,
      carrierName, vehicleNumber,
      transitMode, customTransitMode, collectionPoint,
      carrierRef, lrNumber, expectedArrival, receiptPhoto
    } = req.body;
    if (!bookingId || !targetHubId) {
      return res.status(400).json({ success: false, error: 'bookingId and targetHubId are required' });
    }

    const targetHub = await Hub.findById(targetHubId);
    if (!targetHub) {
      return res.status(404).json({ success: false, error: 'Target destination hub not found' });
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({ success: false, error: 'Booking not found' });
    }

    const finalMode = (transitMode === 'Other' && customTransitMode?.trim())
      ? customTransitMode.trim()
      : (transitMode || carrierName || 'Road / Truck');
    const finalCollectionPoint = (collectionPoint || '').trim();
    const finalCarrierRef = (carrierRef || vehicleNumber || '').trim();
    const finalLrNumber = (lrNumber || '').trim();
    const finalExpectedArrival = (expectedArrival || '').trim();

    if (!booking.metadata) booking.metadata = {};
    if (sourceHubId && !booking.metadata.sourceHub) {
      booking.metadata.sourceHub = sourceHubId;
    }
    booking.metadata.destinationHub = targetHub._id;
    booking.metadata.transitDetails = {
      mode: finalMode,
      collectionPoint: finalCollectionPoint,
      carrierRef: finalCarrierRef,
      lrNumber: finalLrNumber,
      expectedArrival: finalExpectedArrival,
      receiptPhoto: receiptPhoto || '',
      dispatchedAt: new Date()
    };
    booking.status = 'In Transit';
    booking.currentRider = null;
    booking.assignedRider = null;
    booking.trackingHistory.push({
      status: 'In Transit',
      location: finalCollectionPoint || `${targetHub.name} (${targetHub.address?.city || ''})`,
      description: `Dispatched via ${finalMode} to ${targetHub.name}${finalCollectionPoint ? ` (Collect from: ${finalCollectionPoint})` : ''}${finalLrNumber ? ` • LR: ${finalLrNumber}` : ''}`,
      timestamp: new Date()
    });

    booking.intercityTransitLog.push({
      carrierName: finalMode,
      vehicleNumber: finalCarrierRef || finalLrNumber || 'HUB-TRANSIT',
      dispatchTime: new Date(),
      status: 'Dispatched'
    });

    // Credit Origin Hub wallet (Origin Hub Share + Linehaul Share from post-commission Partner Pool — NO double commission)
    try {
      const originHubId = booking.metadata?.sourceHub || sourceHubId;
      if (originHubId) {
        const { ensureCommissionConfig } = require('../models/CommissionConfig');
        const commCfg = await ensureCommissionConfig();
        const shipmentGross = Number(booking.paymentFlow?.shipment_charge) || Math.round((booking.pricing?.total || 300) * 0.60);
        const adminPct = Number(commCfg.riderCommissionPercent ?? 20);
        const singleAdminComm = Math.round(shipmentGross * (adminPct / 100));
        const partnerPool = Math.max(0, shipmentGross - singleAdminComm);
        const originSharePct = (Number(commCfg.originHubSharePercent) || 25) + (Number(commCfg.linehaulSharePercent) || 50);
        const originNet = Math.round(partnerPool * (originSharePct / 100));

        const originHub = await Hub.findById(originHubId);
        if (originHub) {
          if (!originHub.wallet) originHub.wallet = { balance: 0, totalEarned: 0, adminCommissionDeducted: 0, transactions: [] };
          originHub.wallet.balance = (Number(originHub.wallet.balance) || 0) + originNet;
          originHub.wallet.totalEarned = (Number(originHub.wallet.totalEarned) || 0) + originNet;
          originHub.wallet.adminCommissionDeducted = (Number(originHub.wallet.adminCommissionDeducted) || 0) + singleAdminComm;
          originHub.wallet.transactions.push({
            title: `Origin Hub + Linehaul Dispatch #${booking.trackingId}`,
            grossAmount: shipmentGross,
            commissionAmount: singleAdminComm,
            netAmount: originNet,
            type: 'credit',
            bookingId: booking._id,
            createdAt: new Date()
          });
          await originHub.save();
        }
        if (!booking.commissionSplit) booking.commissionSplit = {};
        booking.commissionSplit.originHubNet = originNet;
        booking.commissionSplit.hubCommission = 0;
        booking.commissionSplit.totalAdminCommission = (Number(booking.commissionSplit.totalAdminCommission) || 0) + singleAdminComm;
      }
    } catch (e) {}

    await booking.save();

    const populated = await Booking.findById(booking._id)
      .populate('metadata.sourceHub', 'name code address')
      .populate('metadata.destinationHub', 'name code address');

    const originHubName = populated?.metadata?.sourceHub?.name || 'Origin Hub';
    const etaFormatted = finalExpectedArrival
      ? new Date(finalExpectedArrival).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
      : '';
    const notifTitle = `Incoming #${booking.trackingId} via ${finalMode}`;
    const notifMessage = [
      `From ${originHubName}`,
      finalCollectionPoint ? `Collect from: ${finalCollectionPoint}` : '',
      finalCarrierRef ? `Carrier/No.: ${finalCarrierRef}` : '',
      finalLrNumber ? `LR/PNR: ${finalLrNumber}` : '',
      etaFormatted ? `ETA: ${etaFormatted}` : ''
    ].filter(Boolean).join(' • ');

    // 1. Persist in-panel notification on Destination Hub
    try {
      await Hub.findByIdAndUpdate(targetHub._id, {
        $push: {
          notifications: {
            $each: [{
              title: notifTitle,
              message: notifMessage,
              type: 'dispatch',
              trackingId: booking.trackingId,
              bookingId: booking._id,
              read: false,
              createdAt: new Date()
            }],
            $position: 0,
            $slice: 100
          }
        }
      });
    } catch (nErr) {
      console.warn('Hub notification save notice:', nErr.message);
    }

    // 2. Real-time Socket.IO alert to Destination Hub panel + tracking room
    try {
      const io = require('../socket').getIO();
      if (io) {
        io.to(`track_${booking.trackingId}`).emit('order_status_update', {
          trackingId: booking.trackingId,
          status: 'In Transit',
          booking: populated
        });
        io.emit('hub_dispatch_alert', {
          targetHubId: String(targetHub._id),
          trackingId: booking.trackingId,
          bookingId: String(booking._id),
          title: notifTitle,
          message: notifMessage,
          createdAt: new Date().toISOString()
        });
      }
    } catch (e) {}

    // 3. Email notification to Destination Hub manager (includes all 5 transit details, non-blocking)
    try {
      const destEmail = targetHub.contactDetails?.email;
      if (destEmail) {
        const htmlBody = `
          <div style="font-family:Arial,sans-serif;max-width:580px;margin:0 auto;padding:20px;border:1px solid #e2e8f0;border-radius:12px;">
            <h2 style="color:#006D77;margin-top:0;">Incoming Parcel Dispatched to ${targetHub.name}</h2>
            <p>A parcel has been dispatched from <strong>${originHubName}</strong> to your hub.</p>
            <table style="width:100%;border-collapse:collapse;margin:12px 0;font-size:14px;">
              <tr><td style="padding:6px 0;color:#64748b;width:42%;">Tracking ID</td><td style="font-weight:bold;">#${booking.trackingId}</td></tr>
              <tr><td style="padding:6px 0;color:#64748b;">1. Transit Mode</td><td style="font-weight:bold;color:#006D77;">${finalMode}</td></tr>
              <tr><td style="padding:6px 0;color:#64748b;">2. Collection Point</td><td style="font-weight:bold;">${finalCollectionPoint || 'Direct to Hub'}</td></tr>
              <tr><td style="padding:6px 0;color:#64748b;">3. Carrier / Vehicle No.</td><td>${finalCarrierRef || '-'}</td></tr>
              <tr><td style="padding:6px 0;color:#64748b;">3b. LR / PNR / Receipt No.</td><td style="font-family:monospace;font-weight:bold;">${finalLrNumber || '-'}</td></tr>
              <tr><td style="padding:6px 0;color:#64748b;">4. Expected Arrival</td><td style="font-weight:bold;color:#d97706;">${etaFormatted || 'Not specified'}</td></tr>
              <tr><td style="padding:6px 0;color:#64748b;">5. Receipt Photo</td><td>${receiptPhoto ? 'Attached (view in Hub Panel)' : 'Not attached'}</td></tr>
              <tr><td style="padding:6px 0;color:#64748b;">Category / Weight</td><td>${booking.packageDetails?.category || 'Parcel'} • ${booking.packageDetails?.weight || '-'} kg</td></tr>
              <tr><td style="padding:6px 0;color:#64748b;">Final Drop</td><td>${booking.dropLocation?.address || '-'}</td></tr>
              <tr><td style="padding:6px 0;color:#64748b;">Receiver</td><td>${booking.receiver?.name || '-'} (${booking.receiver?.phone || '-'})</td></tr>
            </table>
            <a href="https://zypergo.com/dashboard/incoming" style="display:inline-block;background:#006D77;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:bold;">Open Incoming &amp; Last-Mile</a>
          </div>
        `;
        NotificationService.sendEmail(destEmail, `Incoming #${booking.trackingId} via ${finalMode} — Collect at ${finalCollectionPoint || targetHub.name} | ZyperGo`, htmlBody).catch(() => {});
      }
    } catch (e) {}

    res.status(200).json({ success: true, data: populated, message: `Dispatched to ${targetHub.name}` });
  } catch (error) {
    console.error('Error dispatching to hub:', error);
    res.status(500).json({ success: false, error: 'Failed to dispatch order to destination hub' });
  }
};

exports.getHubNotifications = async (req, res) => {
  try {
    const hub = await Hub.findById(req.params.id).select('notifications').lean();
    if (!hub) return res.status(404).json({ success: false, error: 'Hub not found' });
    const list = Array.isArray(hub.notifications) ? hub.notifications : [];
    const unreadCount = list.filter(n => !n.read).length;
    res.status(200).json({ success: true, data: list, unreadCount });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch hub notifications' });
  }
};

exports.markHubNotificationsRead = async (req, res) => {
  try {
    await Hub.updateOne(
      { _id: req.params.id },
      { $set: { 'notifications.$[].read': true } }
    );
    res.status(200).json({ success: true, message: 'All notifications marked as read' });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to mark notifications as read' });
  }
};

exports.arriveAtDestinationHub = async (req, res) => {
  try {
    const { bookingId, hubId } = req.body;
    if (!bookingId) {
      return res.status(400).json({ success: false, error: 'bookingId is required' });
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({ success: false, error: 'Booking not found' });
    }

    const hub = hubId ? await Hub.findById(hubId) : (booking.metadata?.destinationHub ? await Hub.findById(booking.metadata.destinationHub) : null);
    if (hub) {
      if (!booking.metadata) booking.metadata = {};
      booking.metadata.destinationHub = hub._id;
    }

    booking.status = 'Destination Hub Received';
    booking.currentRider = null;
    booking.assignedRider = null;
    booking.trackingHistory.push({
      status: 'Destination Hub Received',
      location: hub ? `${hub.name} (${hub.address?.city || ''})` : 'Destination Hub',
      description: `Arrived at Destination Hub${hub ? `: ${hub.name}` : ''}. Ready for last-mile delivery.`,
      timestamp: new Date()
    });

    // Credit Destination Hub wallet share from post-commission Partner Pool (NO double commission)
    if (hub) {
      try {
        const { ensureCommissionConfig } = require('../models/CommissionConfig');
        const commCfg = await ensureCommissionConfig();
        const shipmentGross = Number(booking.paymentFlow?.shipment_charge) || Math.round((booking.pricing?.total || 300) * 0.60);
        const adminPct = Number(commCfg.riderCommissionPercent ?? 20);
        const singleAdminComm = Math.round(shipmentGross * (adminPct / 100));
        const partnerPool = Math.max(0, shipmentGross - singleAdminComm);
        const destSharePct = Number(commCfg.destHubSharePercent) || 25;
        const destNet = Math.round(partnerPool * (destSharePct / 100));

        if (!hub.wallet) hub.wallet = { balance: 0, totalEarned: 0, adminCommissionDeducted: 0, transactions: [] };
        hub.wallet.balance = (Number(hub.wallet.balance) || 0) + destNet;
        hub.wallet.totalEarned = (Number(hub.wallet.totalEarned) || 0) + destNet;
        hub.wallet.transactions.push({
          title: `Destination Hub Receive #${booking.trackingId}`,
          grossAmount: destNet,
          commissionAmount: 0,
          netAmount: destNet,
          type: 'credit',
          bookingId: booking._id,
          createdAt: new Date()
        });
        await hub.save();

        if (!booking.commissionSplit) booking.commissionSplit = {};
        booking.commissionSplit.destHubNet = destNet;
        booking.commissionSplit.hubCommission = 0;
      } catch (e) {}
    }

    await booking.save();

    const populated = await Booking.findById(booking._id)
      .populate('metadata.sourceHub', 'name code address')
      .populate('metadata.destinationHub', 'name code address');

    try {
      const io = require('../socket').getIO();
      if (io) {
        io.to(`track_${booking.trackingId}`).emit('order_status_update', {
          trackingId: booking.trackingId,
          status: 'Destination Hub Received',
          booking: populated
        });
      }
    } catch (e) {}

    res.status(200).json({ success: true, data: populated, message: 'Marked as Arrived at Destination Hub' });
  } catch (error) {
    console.error('Error receiving at destination hub:', error);
    res.status(500).json({ success: false, error: 'Failed to mark arrived at destination hub' });
  }
};

exports.bookLastMileRider = async (req, res) => {
  try {
    const { bookingId, hubId, vehicleType, estimatedPayout, distanceKm } = req.body;
    if (!bookingId) {
      return res.status(400).json({ success: false, error: 'bookingId is required' });
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({ success: false, error: 'Booking not found' });
    }

    const hub = hubId ? await Hub.findById(hubId) : (booking.metadata?.destinationHub ? await Hub.findById(booking.metadata.destinationHub) : null);
    if (!booking.metadata) booking.metadata = {};
    booking.metadata.lastMileRequested = true;
    if (vehicleType && String(vehicleType).trim()) {
      booking.metadata.vehicleType = String(vehicleType).trim();
    }
    if (Number(estimatedPayout) > 0) {
      if (!booking.pricing) booking.pricing = {};
      booking.pricing.riderPayout = Math.round(Number(estimatedPayout));
    }
    if (Number(distanceKm) > 0) {
      booking.metadata.distanceKm = Number(Number(distanceKm).toFixed(1));
    }

    const selectedVehicle = booking.metadata.vehicleType || 'Tata Ace';
    booking.status = 'Relay Handoff Pending';
    booking.currentRider = null;
    booking.assignedRider = null;
    booking.trackingHistory.push({
      status: 'Relay Handoff Pending',
      location: hub ? `${hub.name} (${hub.address?.city || ''})` : 'Destination Hub',
      description: `Destination Hub requested a ${selectedVehicle} Captain for final last-mile delivery.`,
      timestamp: new Date()
    });

    await booking.save();

    const populated = await Booking.findById(booking._id)
      .populate('metadata.sourceHub', 'name code address')
      .populate('metadata.destinationHub', 'name code address');

    // Strict vehicle-type matching + 20km radius-first with all-online fallback
    const normalizeVehicleBucket = (raw = '') => {
      const s = String(raw || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      if (!s) return '';
      if (s.includes('bike') || s.includes('scooter') || s.includes('2w') || s.includes('two')) return '2w';
      if (s.includes('mini3') || s.includes('3wmini')) return 'mini_3w';
      if (s.includes('3w') || s.includes('auto') || s.includes('three')) return '3w';
      if (s.includes('tataace') || s.includes('ace') || s.includes('chotahathi')) return 'tata_ace';
      if (s.includes('8ft')) return 'pickup_8ft';
      if (s.includes('9ft')) return 'pickup_9ft';
      if (s.includes('14ft')) return 'truck_14ft';
      if (s.includes('17ft')) return 'truck_17ft';
      return s;
    };

    const haversineKm = (aLat, aLng, bLat, bLng) => {
      const R = 6371;
      const dLat = (bLat - aLat) * Math.PI / 180;
      const dLng = (bLng - aLng) * Math.PI / 180;
      const a = Math.sin(dLat / 2) ** 2 +
        Math.cos(aLat * Math.PI / 180) * Math.cos(bLat * Math.PI / 180) *
        Math.sin(dLng / 2) ** 2;
      return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    };

    const targetBucket = normalizeVehicleBucket(selectedVehicle);
    const allOnlineCaptains = await User.find({
      role: 'Rider',
      isActive: true,
      'riderDetails.isOnline': true
    }).select('fcmToken riderDetails.vehicleType riderDetails.partnerMode riderDetails.currentLocation');

    const matchingVehicleCaptains = allOnlineCaptains.filter(c => {
      const rd = c.riderDetails || {};
      if (rd.partnerMode === 'Helper') return false;
      const cBucket = normalizeVehicleBucket(rd.vehicleType);
      return Boolean(targetBucket && cBucket && cBucket === targetBucket);
    });

    const hubLat = hub?.address?.lat;
    const hubLng = hub?.address?.lng;
    const nearbyCaptains = (hubLat != null && hubLng != null)
      ? matchingVehicleCaptains.filter(c => {
          const cl = c.riderDetails?.currentLocation;
          const cLat = cl?.lat ?? cl?.coordinates?.[1];
          const cLng = cl?.lng ?? cl?.coordinates?.[0];
          if (cLat == null || cLng == null) return false;
          return haversineKm(hubLat, hubLng, cLat, cLng) <= 20;
        })
      : [];

    // 20 km radius first; if none found nearby, fall back to ALL online Captains of that matching vehicle type
    const targetCaptains = nearbyCaptains.length > 0 ? nearbyCaptains : matchingVehicleCaptains;
    const alertScope = nearbyCaptains.length > 0 ? 'nearby_20km' : 'all_online_fallback';
    const targetRiderIds = targetCaptains.map(c => String(c._id));
    const fcmTokens = [...new Set(targetCaptains.map(c => c.fcmToken).filter(Boolean))];

    try {
      const io = require('../socket').getIO();
      if (io) {
        const socketPayload = {
          ...(populated.toObject ? populated.toObject() : populated),
          vehicleType: selectedVehicle,
          targetRiderIds,
          alertScope
        };
        io.to('available_riders').emit('new_booking', socketPayload);
        io.to(`track_${booking.trackingId}`).emit('order_status_update', {
          trackingId: booking.trackingId,
          status: 'Relay Handoff Pending',
          booking: populated
        });
      }
    } catch (e) {}

    // High-priority FCM background buzzer push notification
    try {
      const fcmService = require('../services/fcmService');
      if (fcmTokens.length > 0) {
        fcmService.sendOrderBuzzerNotification(fcmTokens, populated);
      }
    } catch (fErr) {
      console.warn('[FCM] Last-mile buzzer notice:', fErr.message);
    }

    const scopeText = alertScope === 'nearby_20km'
      ? `within 20 km of ${hub?.name || 'Hub'}`
      : `all online (none within 20 km)`;

    res.status(200).json({
      success: true,
      data: populated,
      alertedCount: targetCaptains.length,
      fcmCount: fcmTokens.length,
      alertScope,
      vehicleType: selectedVehicle,
      message: targetCaptains.length > 0
        ? `Alert sent to ${targetCaptains.length} online ${selectedVehicle} captain(s) — ${scopeText}!`
        : `No online ${selectedVehicle} captains found right now. Order queued as Relay Handoff Pending.`
    });
  } catch (error) {
    console.error('Error booking last-mile rider:', error);
    res.status(500).json({ success: false, error: 'Failed to broadcast last-mile rider request' });
  }
};

exports.requestHubLoader = async (req, res) => {
  try {
    const { bookingId, hubId, workType } = req.body;
    if (!bookingId) {
      return res.status(400).json({ success: false, error: 'bookingId is required' });
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({ success: false, error: 'Booking not found' });
    }

    const hub = hubId ? await Hub.findById(hubId) : null;
    if (!booking.helpers) booking.helpers = {};
    booking.helpers.needed = true;
    booking.helpers.count = Math.max(1, booking.helpers.count || 1);
    booking.helpers.workType = workType || 'Load & Unload';
    booking.trackingHistory.push({
      status: booking.status,
      location: hub ? `${hub.name} (${hub.address?.city || ''})` : 'ZyperGo Hub',
      description: `Hub requested Loader/Unloader (${booking.helpers.workType}) for parcel handling.`,
      timestamp: new Date()
    });

    await booking.save();

    const populated = await Booking.findById(booking._id)
      .populate('metadata.sourceHub', 'name code address')
      .populate('metadata.destinationHub', 'name code address');

    try {
      const io = require('../socket').getIO();
      if (io) {
        io.to('available_riders').emit('new_booking', populated);
        io.to(`track_${booking.trackingId}`).emit('order_status_update', {
          trackingId: booking.trackingId,
          status: booking.status,
          booking: populated
        });
      }
    } catch (e) {}

    res.status(200).json({ success: true, data: populated, message: 'Loader/Unloader alert sent to nearby Helpers!' });
  } catch (error) {
    console.error('Error requesting hub loader:', error);
    res.status(500).json({ success: false, error: 'Failed to request loader/unloader' });
  }
};

exports.getHubEarnings = async (req, res) => {
  try {
    const hub = await Hub.findById(req.params.id).select('name wallet').lean();
    if (!hub) return res.status(404).json({ success: false, error: 'Hub not found' });
    res.status(200).json({
      success: true,
      data: {
        hubName: hub.name,
        balance: Number(hub.wallet?.balance) || 0,
        totalEarned: Number(hub.wallet?.totalEarned) || 0,
        adminCommissionDeducted: Number(hub.wallet?.adminCommissionDeducted) || 0,
        transactions: (hub.wallet?.transactions || []).slice().reverse()
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch hub earnings' });
  }
};

exports.withdrawHubEarnings = async (req, res) => {
  try {
    const WithdrawalRequest = require('../models/WithdrawalRequest');
    const hubId = req.params.id;
    const {
      amount,
      payoutMethod,
      vpa,
      upiId,
      accountNumber,
      ifscCode,
      accountHolderName,
      bankName,
      qrCodeUrl
    } = req.body || {};

    const withdrawAmount = Number(amount);
    if (!Number.isFinite(withdrawAmount) || withdrawAmount <= 0) {
      return res.status(400).json({ success: false, error: 'Valid withdrawal amount is required.' });
    }

    const hub = await Hub.findById(hubId);
    if (!hub) return res.status(404).json({ success: false, error: 'Hub not found' });

    const currentBalance = Number(hub.wallet?.balance) || 0;
    if (currentBalance <= 0) {
      return res.status(400).json({ success: false, error: 'Hub wallet balance is zero or negative.' });
    }

    const pendingRequests = await WithdrawalRequest.find({ hub: hub._id, requesterRole: 'Hub', status: 'Pending' });
    const pendingSum = pendingRequests.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);

    if (currentBalance - pendingSum < withdrawAmount) {
      return res.status(400).json({
        success: false,
        error: pendingSum > 0
          ? 'Insufficient available hub balance (some amount is already pending Admin approval).'
          : 'Amount exceeds available hub wallet balance.'
      });
    }

    const cleanUpi = (upiId || vpa || '').trim();
    const cleanQr = (qrCodeUrl || '').trim();
    const cleanAcc = (accountNumber || '').trim();
    const cleanIfsc = (ifscCode || '').toUpperCase().trim();
    const cleanHolder = (accountHolderName || hub.contactDetails?.managerName || hub.name || '').trim();
    const cleanBank = (bankName || '').trim();

    let resolvedMethod = (payoutMethod || '').toUpperCase();
    if (!['UPI', 'BANK', 'QR'].includes(resolvedMethod)) {
      if (cleanQr) resolvedMethod = 'QR';
      else if (cleanUpi) resolvedMethod = 'UPI';
      else resolvedMethod = 'BANK';
    }

    if (resolvedMethod === 'UPI' && !cleanUpi) {
      return res.status(400).json({ success: false, error: 'Please enter a valid UPI ID.' });
    }
    if (resolvedMethod === 'BANK' && (!cleanAcc || !cleanIfsc)) {
      return res.status(400).json({ success: false, error: 'Please enter Bank Account Number and IFSC Code.' });
    }
    if (resolvedMethod === 'QR' && !cleanQr) {
      return res.status(400).json({ success: false, error: 'Please upload your Payment QR Code image.' });
    }

    const requestDoc = await WithdrawalRequest.create({
      requesterRole: 'Hub',
      rider: req.user?.id || hub.managerId,
      hub: hub._id,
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
      message: 'Hub withdrawal request of Rs.' + withdrawAmount + ' submitted! Admin will transfer and upload payment proof.'
    });
  } catch (error) {
    console.error('withdrawHubEarnings error:', error);
    res.status(500).json({ success: false, error: 'Failed to submit hub withdrawal request' });
  }
};

exports.getHubWithdrawals = async (req, res) => {
  try {
    const WithdrawalRequest = require('../models/WithdrawalRequest');
    const list = await WithdrawalRequest.find({ hub: req.params.id, requesterRole: 'Hub' }).sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: list });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch hub withdrawal requests' });
  }
};

exports.updateHubLocation = async (req, res) => {
  try {
    const hub = await Hub.findById(req.params.id);
    if (!hub) {
      return res.status(404).json({ success: false, error: 'Hub not found' });
    }

    // Security: HubManager / HubOperator can only update their own hub
    const role = req.user?.role;
    if (role === 'HubManager' || role === 'HubOperator') {
      const userId = String(req.user?._id || req.user?.id || '');
      const assignedHub = String(req.user?.assignedHubForStaff || '');
      const isOwner = String(hub.managerId || '') === userId || (assignedHub && assignedHub === String(hub._id));
      if (!isOwner) {
        return res.status(403).json({ success: false, error: 'You can only update your own hub location.' });
      }
    }

    const { address } = req.body || {};
    if (!address || (!address.line1 && !address.city && (address.lat == null || address.lng == null))) {
      return res.status(400).json({ success: false, error: 'Please provide hub address or GPS coordinates.' });
    }

    hub.address = {
      line1: String(address.line1 ?? hub.address?.line1 ?? '').trim(),
      city: String(address.city ?? hub.address?.city ?? '').trim(),
      state: String(address.state ?? hub.address?.state ?? '').trim(),
      pincode: String(address.pincode ?? hub.address?.pincode ?? '').trim(),
      lat: address.lat !== '' && address.lat !== undefined && address.lat !== null && !Number.isNaN(Number(address.lat))
        ? Number(address.lat)
        : hub.address?.lat,
      lng: address.lng !== '' && address.lng !== undefined && address.lng !== null && !Number.isNaN(Number(address.lng))
        ? Number(address.lng)
        : hub.address?.lng
    };
    hub.markModified('address');
    await hub.save();

    res.status(200).json({
      success: true,
      message: 'Hub location updated successfully!',
      data: hub
    });
  } catch (error) {
    console.error('updateHubLocation error:', error);
    res.status(500).json({ success: false, error: 'Failed to update hub location.' });
  }
};
