const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false // Mocking auth, so this can be optional for now
  },
  senderDetails: {
    name: { type: String },
    phone: { type: String },
    email: { type: String }
  },
  pickupLocation: {
    address: { type: String, required: true },
    pincode: { type: String, required: true },
    landmark: { type: String },
    lat: { type: Number },
    lng: { type: Number }
  },
  dropLocation: {
    address: { type: String, required: true },
    pincode: { type: String, required: true },
    landmark: { type: String },
    lat: { type: Number },
    lng: { type: Number }
  },
  receiver: {
    name: { type: String, required: true },
    phone: { type: String, required: true },
    alternatePhone: { type: String },
    email: { type: String }
  },
  packageDetails: {
    category: { type: String, required: true },
    weight: { type: Number, required: true }, // in kg
    dimensions: {
      length: { type: Number }, // in cm
      width: { type: Number },
      height: { type: Number }
    },
    value: { type: Number, required: true },
    description: { type: String },
    fragile: { type: Boolean, default: false },
    prohibitedDeclared: { type: Boolean, required: true }
  },
  photos: {
    parcelUrl: { type: String },
    parcelUrls: [{ type: String }],
    senderUrl: { type: String },
    billUrl: { type: String }
  },
  scheduling: {
    type: { type: String, enum: ['Now', 'Instant', 'Later'], default: 'Now' },
    date: { type: String },
    timeSlot: { type: String }
  },
  preferences: {
    speed: { type: String, enum: ['Standard', 'Express'], default: 'Standard' },
    handlingNotes: { type: String }
  },
  payment: {
    mode: { type: String, enum: ['UPI', 'Card', 'NetBanking', 'Wallet', 'Cash'], required: true },
    status: { type: String, enum: ['Pending', 'Completed', 'Failed', 'Refunded'], default: 'Pending' },
    payer: { type: String, enum: ['Sender', 'Receiver'], required: true },
    transactionId: { type: String },
    razorpayOrderId: { type: String }
  },
  paymentFlow: {
    payment_mode: { type: String, enum: ['PREPAID', 'TO_PAY'], default: 'PREPAID' },
    pickup_charge: { type: Number, default: 0 },
    shipment_charge: { type: Number, default: 0 },
    last_mile_charge: { type: Number, default: 0 },
    pickup_payment: {
      status: { type: String, enum: ['PENDING', 'PAID'], default: 'PENDING' },
      method: { type: String, enum: ['ONLINE', 'CASH', 'UPI', 'NONE'], default: 'NONE' },
      payment_by: { type: String, enum: ['SENDER', 'RECEIVER'], default: 'SENDER' },
      collected_by: { type: String, enum: ['ONLINE', 'PICKUP_BOY', 'DESTINATION_BOY', 'NONE'], default: 'NONE' },
      collected_by_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      collected_at: { type: Date }
    },
    shipment_payment: {
      status: { type: String, enum: ['PENDING', 'PAID'], default: 'PENDING' },
      method: { type: String, enum: ['ONLINE', 'CASH', 'UPI', 'NONE'], default: 'NONE' },
      payment_by: { type: String, enum: ['SENDER', 'RECEIVER'], default: 'SENDER' },
      collected_by: { type: String, enum: ['ONLINE', 'PICKUP_BOY', 'DESTINATION_BOY', 'NONE'], default: 'NONE' },
      collected_by_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      collected_at: { type: Date }
    },
    last_mile_payment: {
      status: { type: String, enum: ['PENDING', 'PAID'], default: 'PENDING' },
      method: { type: String, enum: ['ONLINE', 'CASH', 'UPI', 'NONE'], default: 'NONE' },
      payment_by: { type: String, enum: ['SENDER', 'RECEIVER'], default: 'RECEIVER' },
      collected_by: { type: String, enum: ['ONLINE', 'PICKUP_BOY', 'DESTINATION_BOY', 'NONE'], default: 'NONE' },
      collected_by_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      collected_at: { type: Date }
    }
  },
  pricing: {
    base: { type: Number, default: 0 },
    distance: { type: Number, default: 0 },
    weight: { type: Number, default: 0 },
    volumetric: { type: Number, default: 0 },
    helperFee: { type: Number, default: 0 },
    riderPayout: { type: Number, default: 0 },
    helperPayout: { type: Number, default: 0 },
    total: { type: Number, default: 0 }
  },
  helpers: {
    needed: { type: Boolean, default: false },
    count: { type: Number, default: 0 },
    workType: { type: String, enum: ['Load Only', 'Unload Only', 'Load & Unload', 'Both Load & Unload', 'None'], default: 'None' },
    ratePerHelper: { type: Number, default: 0 },
    totalFee: { type: Number, default: 0 },
    helperPayout: { type: Number, default: 0 }
  },
  deliveryMode: {
    type: String,
    enum: ['DIRECT_INTRACITY', 'DIRECT_DEDICATED', 'DIRECT_OUTSTATION', 'HUB_RELAY'],
    default: 'DIRECT_INTRACITY'
  },
  assignedHelpers: [{
    helperId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    name: String,
    phone: String,
    roleType: { type: String, enum: ['Loader', 'Unloader', 'Both'], default: 'Both' },
    status: { type: String, enum: ['Assigned', 'Arrived', 'Completed'], default: 'Assigned' },
    fee: { type: Number, default: 0 }
  }],
  metadata: {
    intracity: { type: Boolean, default: true },
    vehicleType: { type: String },
    sourceHub: { type: mongoose.Schema.Types.ObjectId, ref: 'Hub' },
    destinationHub: { type: mongoose.Schema.Types.ObjectId, ref: 'Hub' },
    assignedPartner: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner' },
    deliveryType: { type: String },
    lastMileRequested: { type: Boolean, default: false },
    hubCollectionOnly: { type: Boolean, default: false },
    transitDetails: {
      mode: { type: String },
      collectionPoint: { type: String },
      carrierRef: { type: String },
      lrNumber: { type: String },
      expectedArrival: { type: String },
      receiptPhoto: { type: String },
      dispatchedAt: { type: Date }
    }
  },
  commissionSplit: {
    riderCommission: { type: Number, default: 0 },
    hubCommission: { type: Number, default: 0 },
    totalAdminCommission: { type: Number, default: 0 },
    originHubNet: { type: Number, default: 0 },
    destHubNet: { type: Number, default: 0 },
    linehaulNet: { type: Number, default: 0 }
  },
  assignedRiders: [{
    riderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    assignedAt: { type: Date, default: Date.now },
    status: { type: String, enum: ['Active', 'Handed Over'], default: 'Active' }
  }],
  assignedRider: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  currentRider: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  transhipmentLogs: [{
    fromRider: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    toRider: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    location: { lat: Number, lng: Number },
    timestamp: { type: Date, default: Date.now },
    status: { type: String, default: 'Transhipment Complete' }
  }],
  intercityTransitLog: [{
    carrierName: String,
    vehicleNumber: String,
    dispatchTime: Date,
    arrivalTime: Date,
    loggedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    timestamp: { type: Date, default: Date.now }
  }],
  status: {
    type: String,
    enum: [
      'Pending', 'Booking Confirmed', 'Rider Assigned', 'Rider On the Way', 
      'Arrived at Pickup', 'Picked Up', 'Arrived at Origin Hub', 'Source Hub Received', 'Sorted', 'Partner Handover', 
      'In Transit', 'Destination Hub Received', 'Out for Delivery', 
      'Delivered', 'Delayed', 'Failed', 'Returned', 'Cancelled', 'Relay Handoff Pending'
    ],
    default: 'Pending'
  },
  trackingId: { type: String, unique: true },
  hubHandoffCode: { type: String, index: true },
  eta: { type: String },
  pickupOtp: { type: String },
  proofOfDelivery: {
    otp: { type: String },
    signatureUrl: { type: String },
    gpsLocation: {
      lat: { type: Number },
      lng: { type: Number }
    },
    timestamp: { type: Date }
  },
  rating: {
    pickupRider: { type: Number, min: 1, max: 5 },
    deliveryRider: { type: Number, min: 1, max: 5 },
    overall: { type: Number, min: 1, max: 5 },
    feedback: { type: String }
  },
  trackingHistory: [{
    status: String,
    scanType: { type: String },
    timestamp: { type: Date, default: Date.now },
    location: String,
    description: String,
    scannedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    hubId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hub' },
    deviceId: { type: String },
    gps: { lat: Number, lng: Number },
    parcelCondition: { type: String, default: 'Good' }
  }]
}, { timestamps: true });

bookingSchema.pre('save', function (next) {
  const isHubOrder =
    this.deliveryMode === 'HUB_RELAY' ||
    this.metadata?.deliveryType === 'Intercity Hub-and-Spoke' ||
    Boolean(this.metadata?.sourceHub);
  if (isHubOrder && !this.hubHandoffCode) {
    const suffix = String(this._id || '').slice(-4).toUpperCase();
    const rand = Math.floor(10 + Math.random() * 90);
    this.hubHandoffCode = `HB${rand}${suffix}`;
  }
  if (typeof next === 'function') next();
});

module.exports = mongoose.model('Booking', bookingSchema);
