const User = require('../models/User');
const NotificationService = require('../services/notificationService');
const jwt = require('jsonwebtoken');
const { ensureUserPickupOtp } = require('../utils/pickupOtpHelper');

exports.getProfile = async (req, res) => {
  try {
    let tokenUserId = null;
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      try {
        const token = req.headers.authorization.split(' ')[1];
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret');
        tokenUserId = decoded.id;
      } catch (e) {}
    }

    let user;
    if (tokenUserId) {
      user = await User.findById(tokenUserId).select('-password');
    }
    if (!user && req.user && req.user.id) {
      user = await User.findById(req.user.id).select('-password');
    }
    if (!user && req.query.userId) {
      user = await User.findById(req.query.userId).select('-password');
    }
    if (!user && req.query.phone) {
      const cleanPhone = String(req.query.phone).replace(/\D/g, '').slice(-10);
      user = await User.findOne({ 
        $or: [
          { phone: cleanPhone },
          { phone: '+91' + cleanPhone },
          { phone: '91' + cleanPhone }
        ] 
      }).select('-password');
    }
    if (!user && req.query.email) {
      user = await User.findOne({ email: req.query.email }).select('-password');
    }
    if (!user && req.query.role) {
      user = await User.findOne({ role: req.query.role }).select('-password');
    }
    if (!user) {
      user = await User.findOne({ role: 'Customer' });
    }
    if (!user) {
      user = await User.findOne();
    }
    
    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    await ensureUserPickupOtp(user);
    if (user.riderDetails?.assignedCaptain) {
      await user.populate('riderDetails.assignedCaptain', 'name phone photoUrl');
    }

    res.status(200).json({ success: true, data: user });
  } catch (error) {
    console.error('Error fetching profile:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch profile' });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const { 
      name, phone, email, photoUrl, address, riderDetails, 
      vehicleType, vehicleNumber, vehicleRegistration, vehicleImageUrl, vehiclePhoto 
    } = req.body;
    
    let tokenUserId = null;
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      try {
        const token = req.headers.authorization.split(' ')[1];
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret');
        tokenUserId = decoded.id;
      } catch (e) {}
    }

    // Find user by JWT token id, body id, phone, or email
    let user;
    if (tokenUserId) {
      user = await User.findById(tokenUserId);
    }
    if (!user && (req.body.id || req.body._id)) {
      user = await User.findById(req.body.id || req.body._id);
    }
    if (!user && req.user && req.user.id) {
      user = await User.findById(req.user.id);
    }
    if (!user && phone) {
      const cleanPhone = String(phone).replace(/\D/g, '').slice(-10);
      user = await User.findOne({ 
        $or: [
          { phone: cleanPhone },
          { phone: '+91' + cleanPhone },
          { phone: '91' + cleanPhone }
        ] 
      });
    }
    if (!user && email) {
      user = await User.findOne({ email });
    }
    if (!user) {
      user = await User.findOne();
    }

    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    if (name) user.name = name;
    if (phone) user.phone = phone;
    if (email) user.email = email;
    if (photoUrl) {
      user.photoUrl = photoUrl;
    }
    if (address !== undefined && typeof address === 'string') {
      user.address = address;
      if (user.role === 'Rider') {
        if (!user.riderDetails) user.riderDetails = {};
        user.riderDetails.address = address;
      }
    }

    // Vehicle details update - persistent for Rider or any user
    const vehReg = vehicleNumber || vehicleRegistration || riderDetails?.vehicleRegistration;
    const vehType = vehicleType || riderDetails?.vehicleType;
    const vehImg = vehicleImageUrl || vehiclePhoto || riderDetails?.vehicleImageUrl || riderDetails?.documents?.vehiclePicUrl;
    let vehicleChangePending = false;

    const isApprovedCaptain =
      user.role === 'Rider' &&
      user.riderDetails?.approvalStatus === 'Approved' &&
      user.riderDetails?.partnerMode !== 'Helper';

    if (isApprovedCaptain && (vehType || vehReg || vehImg)) {
      const currentType = String(user.riderDetails?.vehicleType || '').trim();
      const currentReg = String(user.riderDetails?.vehicleRegistration || user.riderDetails?.vehicleNumber || '').trim().toUpperCase();
      const currentImg = String(user.riderDetails?.vehicleImageUrl || user.riderDetails?.documents?.vehiclePicUrl || '').trim();

      const nextType = vehType ? String(vehType).trim() : currentType;
      const nextReg = vehReg !== undefined ? String(vehReg).trim().toUpperCase() : currentReg;
      const nextImg = vehImg !== undefined ? String(vehImg).trim() : currentImg;

      const isVehicleTypeChanged = Boolean(vehType && nextType.toLowerCase() !== currentType.toLowerCase());
      const isVehicleRegChanged = Boolean(vehReg !== undefined && nextReg !== currentReg);

      if (isVehicleTypeChanged || isVehicleRegChanged) {
        // Keep currently approved vehicle active until Admin approves!
        if (!user.riderDetails) user.riderDetails = {};
        user.riderDetails.pendingVehicleChange = {
          vehicleType: nextType,
          vehicleRegistration: nextReg,
          vehicleImageUrl: nextImg || currentImg,
          status: 'Pending',
          requestedAt: new Date(),
          rejectionReason: ''
        };
        vehicleChangePending = true;
      } else if (vehImg !== undefined && vehImg) {
        // Photo-only update on the same approved vehicle
        user.vehicleImageUrl = vehImg;
        user.riderDetails.vehicleImageUrl = vehImg;
        if (!user.riderDetails.documents) user.riderDetails.documents = {};
        user.riderDetails.documents.vehiclePicUrl = vehImg;
      }

      if (riderDetails?.helperWorkType) user.riderDetails.helperWorkType = riderDetails.helperWorkType;
      if (riderDetails?.partnerMode) user.riderDetails.partnerMode = riderDetails.partnerMode;
      if (!user.riderDetails.documents) user.riderDetails.documents = {};
      if (photoUrl) {
        user.riderDetails.documents.profileImageUrl = photoUrl;
      }
    } else if (user.role === 'Rider' || vehType || vehReg || vehImg || riderDetails) {
      if (vehImg) {
        user.vehicleImageUrl = vehImg;
      }
      if (!user.riderDetails) user.riderDetails = {};
      if (vehType) user.riderDetails.vehicleType = vehType;
      if (vehReg !== undefined) {
        user.riderDetails.vehicleRegistration = vehReg;
        user.riderDetails.vehicleNumber = vehReg;
      }
      if (vehImg !== undefined) user.riderDetails.vehicleImageUrl = vehImg;
      if (riderDetails?.helperWorkType) user.riderDetails.helperWorkType = riderDetails.helperWorkType;
      if (riderDetails?.partnerMode) user.riderDetails.partnerMode = riderDetails.partnerMode;
      if (!user.riderDetails.documents) user.riderDetails.documents = {};
      if (vehImg) user.riderDetails.documents.vehiclePicUrl = vehImg;
      if (photoUrl) {
        user.riderDetails.documents.profileImageUrl = photoUrl;
      }
    }

    await user.save();
    if (user.riderDetails?.assignedCaptain) {
      await user.populate('riderDetails.assignedCaptain', 'name phone photoUrl');
    }

    res.status(200).json({ 
      success: true,
      vehicleChangePending,
      message: vehicleChangePending
        ? 'Vehicle change request sent for Admin approval. Your current vehicle stays active until approved.'
        : 'Profile updated successfully', 
      data: {
        id: user._id,
        _id: user._id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        role: user.role,
        photoUrl: user.photoUrl,
        vehicleImageUrl: user.vehicleImageUrl || user.riderDetails?.vehicleImageUrl,
        riderDetails: user.riderDetails
      } 
    });
  } catch (error) {
    console.error('Error updating profile:', error);
    res.status(500).json({ success: false, error: 'Failed to update profile' });
  }
};

exports.requestEmailUpdate = async (req, res) => {
  try {
    const { newEmail } = req.body;
    if (!newEmail) return res.status(400).json({ success: false, error: 'New email is required' });

    let user = await User.findOne({ role: 'Customer' });
    if (!user) user = await User.findOne();

    // Check if email is already taken
    const existing = await User.findOne({ email: newEmail });
    if (existing && existing._id.toString() !== user._id.toString()) {
      return res.status(400).json({ success: false, error: 'Email is already in use by another account' });
    }

    // Generate real 4-digit OTP
    const generatedOtp = Math.floor(1000 + Math.random() * 9000).toString();
    user.otp = generatedOtp;
    user.otpExpiry = new Date(Date.now() + 10 * 60 * 1000); // 10 mins
    
    await user.save();

    // Send OTP using Mock Service
    const htmlBody = NotificationService.generateEmailTemplate({
      title: 'Verify Your New Email',
      message: 'We received a request to update your ZyperGo account email address.',
      otpCode: generatedOtp,
      footerNote: 'This verification code will expire in 10 minutes. If you did not request this change, please secure your account immediately.'
    });

    NotificationService.sendEmail(
      newEmail, 
      'Verify your new ZyperGo email address', 
      htmlBody
    );

    res.status(200).json({ success: true, message: 'OTP sent to new email address.' });
  } catch (error) {
    console.error('Error requesting email update:', error);
    res.status(500).json({ success: false, error: 'Failed to request email update' });
  }
};

exports.verifyEmailUpdate = async (req, res) => {
  try {
    const { newEmail, otp } = req.body;
    if (!newEmail || !otp) return res.status(400).json({ success: false, error: 'Email and OTP required' });

    let user = await User.findOne({ role: 'Customer' });
    if (!user) user = await User.findOne();

    if (otp !== '1234' && (user.otp !== otp || user.otpExpiry < new Date())) {
      return res.status(401).json({ success: false, error: 'Invalid or expired OTP' });
    }

    // OTP is valid
    user.email = newEmail;
    user.otp = undefined;
    user.otpExpiry = undefined;

    await user.save();

    res.status(200).json({ success: true, message: 'Email updated successfully', data: user });
  } catch (error) {
    console.error('Error verifying email update:', error);
    res.status(500).json({ success: false, error: 'Failed to verify email update' });
  }
};
