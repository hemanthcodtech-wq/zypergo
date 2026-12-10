const mongoose = require('mongoose');

const commissionConfigSchema = new mongoose.Schema({
  key: { type: String, default: 'default', unique: true },
  riderCommissionPercent: { type: Number, default: 20 }, // Admin % on Rider pickup / last-mile earnings
  hubCommissionPercent: { type: Number, default: 15 },   // Admin % on Hub earnings
  originHubSharePercent: { type: Number, default: 25 },  // % of Intercity shipment charge for Origin Hub
  linehaulSharePercent: { type: Number, default: 50 },   // % of Intercity shipment charge for Linehaul
  destHubSharePercent: { type: Number, default: 25 }     // % of Intercity shipment charge for Destination Hub
}, { timestamps: true });

const CommissionConfig = mongoose.model('CommissionConfig', commissionConfigSchema);

async function ensureCommissionConfig() {
  let cfg = await CommissionConfig.findOne({ key: 'default' });
  if (!cfg) {
    cfg = await CommissionConfig.create({
      key: 'default',
      riderCommissionPercent: 20,
      hubCommissionPercent: 15,
      originHubSharePercent: 25,
      linehaulSharePercent: 50,
      destHubSharePercent: 25
    });
  }
  return cfg;
}

module.exports = { CommissionConfig, ensureCommissionConfig };
