const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const userSchema = new mongoose.Schema({
  role: {
    type: String,
    enum: ['Customer', 'Rider', 'SuperAdmin', 'OperationsAdmin', 'OperationsStaff', 'HubManager', 'HubOperator', 'DispatchManager', 'PartnerManager', 'FinanceManager', 'SupportExecutive', 'Auditor'],
    required: true,
    default: 'Customer'
  },
  phone: { type: String, required: true },
  email: { type: String },
  password: {
    type: String
  },
  resetPasswordToken: String,
  resetPasswordExpires: Date,
  otp: String,
  otpExpiry: Date,
  pickupOtp: {
    type: String,
    unique: true,
    sparse: true
  },
  name: {
    type: String,
    required: true
  },
  photoUrl: String,
  fcmToken: { type: String, default: null },
  vehicleImageUrl: String,
  preferredLanguage: {
    type: String,
    default: 'EN'
  },
  isActive: {
    type: Boolean,
    default: true
  },

  // --- Customer Specific Fields ---
  savedAddresses: [{
    type: { type: String, enum: ['Pickup', 'Drop'] },
    addressLine1: String,
    addressLine2: String,
    pincode: String,
    city: String,
    state: String,
    lat: Number,
    lng: Number,
    isDefault: Boolean
  }],
  kycVerified: {
    type: Boolean,
    default: false
  },

  // --- Rider Specific Fields ---
  riderDetails: {
    vehicleType: {
      type: String,
      default: 'Bike'
    },
    vehicleRegistration: String,
    vehicleImageUrl: String,
    vehicleMake: String,
    vehicleModel: String,
    rcNumber: String,
    partnerMode: {
      type: String,
      enum: ['Captain', 'Helper'],
      default: 'Captain'
    },
    helperWorkType: {
      type: String,
      enum: ['Load Only', 'Unload Only', 'Load & Unload'],
      default: 'Load & Unload'
    },
    assignedCaptain: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    captainName: String,
    captainPhone: String,
    approvalStatus: {
      type: String,
      enum: ['Pending', 'Approved', 'Rejected', 'Suspended'],
      default: 'Pending'
    },
    rejectionReason: String,
    pendingVehicleChange: {
      vehicleType: String,
      vehicleRegistration: String,
      vehicleImageUrl: String,
      status: {
        type: String,
        enum: ['Pending', 'Approved', 'Rejected'],
        default: 'Pending'
      },
      requestedAt: Date,
      rejectionReason: String
    },
    localAndHubOnly: {
      type: Boolean,
      default: false
    },
    homeLocation: {
      lat: Number,
      lng: Number,
      address: String
    },
    onMyWayToHome: {
      type: Boolean,
      default: false
    },
    isOnline: {
      type: Boolean,
      default: false
    },
    currentLocation: {
      lat: Number,
      lng: Number,
      address: String,
      updatedAt: Date
    },
    address: {
      type: String
    },

    assignedHub: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hub'
    },
    documents: {
      drivingLicenseUrl: String,
      rcUrl: String,
      aadhaarUrl: String,
      panUrl: String,
      vehiclePicUrl: String,
      profileImageUrl: String,
      idProofUrl: String // Legacy
    },
    bankDetails: { accountHolderName: String, bankName: String, accountNumber: String, ifscCode: String, upiId: String },
    emergencyContact: {
      name: String,
      phone: String
    },
    isOnShift: {
      type: Boolean,
      default: false
    },
    isOnBreak: {
      type: Boolean,
      default: false
    },
    earnings: {
      cashCollected: { type: Number, default: 0 },
      pendingDeposit: { type: Number, default: 0 },
      totalEarnings: { type: Number, default: 0 },
      walletBalance: { type: Number, default: 0 }
    },
    performance: {
      completionRate: { type: Number, default: 100 },
      failedTasks: { type: Number, default: 0 },
      punctualityScore: { type: Number, default: 100 },
      totalDistance: { type: Number, default: 0 } // in km
    }
  },

  // --- Staff Specific Fields ---
  assignedHubForStaff: { // For HubStaff role
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Hub'
  },

  // --- Customer Referral & Rewards Wallet ---
  referralCode: { type: String, unique: true, sparse: true },
  referredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  referralRewardClaimed: { type: Boolean, default: false },
  customerWallet: {
    balance: { type: Number, default: 0 },
    transactions: [{
      title: String,
      amount: Number,
      type: { type: String, enum: ['credit', 'debit'] },
      bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking' },
      createdAt: { type: Date, default: Date.now }
    }]
  }
}, { timestamps: true });

// Pre-save hook to hash password
userSchema.pre('save', async function () {
  if (!this.isModified('password') || !this.password) return;
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// Method to compare password
userSchema.methods.comparePassword = async function (candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

userSchema.index({ phone: 1, role: 1, 'riderDetails.partnerMode': 1 }, { unique: true, name: 'unique_phone_per_role_mode' });
userSchema.index({ email: 1, role: 1, 'riderDetails.partnerMode': 1 }, { unique: true, name: 'unique_email_per_role_mode', partialFilterExpression: { email: { $type: 'string' } } });

module.exports = mongoose.model('User', userSchema);
