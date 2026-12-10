const mongoose = require('mongoose');

const referralConfigSchema = new mongoose.Schema({
  key: { type: String, default: 'default', unique: true },
  referrerReward: { type: Number, default: 100 }, // Person A gets ₹100
  refereeReward: { type: Number, default: 50 },   // Person B gets ₹50
  maxWalletUsagePerOrder: { type: Number, default: 50 } // Max ₹ redeemable per booking
}, { timestamps: true });

const ReferralConfig = mongoose.model('ReferralConfig', referralConfigSchema);

async function ensureReferralConfig() {
  let cfg = await ReferralConfig.findOne({ key: 'default' });
  if (!cfg) {
    cfg = await ReferralConfig.create({
      key: 'default',
      referrerReward: 100,
      refereeReward: 50,
      maxWalletUsagePerOrder: 50
    });
  }
  return cfg;
}

module.exports = { ReferralConfig, ensureReferralConfig };
