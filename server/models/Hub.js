const mongoose = require('mongoose');

const hubSchema = new mongoose.Schema({
  name: { type: String, required: true },
  imageUrl: { type: String, default: '' },
  hubType: {
    type: String,
    default: 'City'
  },
  address: {
    line1: String,
    city: String,
    state: String,
    pincode: String,
    lat: Number,
    lng: Number
  },
  servicePincodes: [String],
  workingHours: {
    start: { type: String, default: '09:00' },
    end: { type: String, default: '18:00' }
  },
  staffRoles: [{ type: String }],
  holidayCalendar: [{ type: Date }],
  contactDetails: {
    phone: String,
    email: String,
    managerName: String
  },
  capacity: {
    currentParcels: { type: Number, default: 0 },
    maxCapacity: { type: Number, required: true },
    capacityThresholdAlert: { type: Number, default: 90 } // Percentage
  },
  assignedRiders: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  assignedPartners: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Partner' }],
  assignedRoutes: [{ type: String }], // Mocking Route as String for now
  managerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  approvalStatus: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Approved' },
  rejectionReason: { type: String, default: '' },
  isActive: { type: Boolean, default: true },
  wallet: {
    balance: { type: Number, default: 0 },
    totalEarned: { type: Number, default: 0 },
    adminCommissionDeducted: { type: Number, default: 0 },
    transactions: [{
      title: String,
      grossAmount: Number,
      commissionAmount: Number,
      netAmount: Number,
      type: { type: String, enum: ['credit', 'debit'], default: 'credit' },
      bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking' },
      createdAt: { type: Date, default: Date.now }
    }]
  },
  notifications: [{
    title: String,
    message: String,
    type: { type: String, enum: ['dispatch', 'arrival', 'last_mile', 'info'], default: 'dispatch' },
    trackingId: String,
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking' },
    read: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now }
  }]
}, { timestamps: true });

module.exports = mongoose.model('Hub', hubSchema);
