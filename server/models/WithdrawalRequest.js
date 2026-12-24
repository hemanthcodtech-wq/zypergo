const mongoose = require('mongoose');

const withdrawalRequestSchema = new mongoose.Schema({
  requesterRole: {
    type: String,
    enum: ['Rider', 'Hub', 'Customer'],
    default: 'Rider'
  },
  rider: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  hub: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Hub'
  },
  amount: {
    type: Number,
    required: true,
    min: 1
  },
  payoutMethod: {
    type: String,
    enum: ['UPI', 'BANK', 'QR'],
    default: 'UPI'
  },
  status: {
    type: String,
    enum: ['Pending', 'Approved', 'Rejected'],
    default: 'Pending'
  },
  bankDetails: {
    accountHolderName: String,
    bankName: String,
    accountNumber: String,
    ifscCode: String,
    upiId: String
  },
  qrCodeUrl: {
    type: String,
    default: ''
  },
  paymentProofUrl: {
    type: String,
    default: ''
  },
  transactionRef: {
    type: String,
    default: ''
  },
  adminNote: {
    type: String,
    default: ''
  },
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  reviewedAt: Date
}, { timestamps: true });

module.exports = mongoose.model('WithdrawalRequest', withdrawalRequestSchema);
