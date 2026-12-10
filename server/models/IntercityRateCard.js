const mongoose = require('mongoose');

const DEFAULT_SLABS = [
  { maxKm: 50, label: '≤ 50 km', routeType: 'Local / Short', eta: 'Same Day', minCharge5Kg: 60, rate6to10: 10, rate11to20: 9, rate21to50: 8, rate51to100: 7 },
  { maxKm: 100, label: '51 – 100 km', routeType: 'Local / Intercity', eta: 'Same / Next Day', minCharge5Kg: 90, rate6to10: 14, rate11to20: 12, rate21to50: 11, rate51to100: 10 },
  { maxKm: 150, label: '101 – 150 km', routeType: 'Intercity', eta: 'Next Day', minCharge5Kg: 120, rate6to10: 16, rate11to20: 14, rate21to50: 13, rate51to100: 12 },
  { maxKm: 200, label: '151 – 200 km', routeType: 'Regional Intercity', eta: 'Next Day', minCharge5Kg: 160, rate6to10: 18, rate11to20: 16, rate21to50: 15, rate51to100: 14 },
  { maxKm: 250, label: '201 – 250 km', routeType: 'Regional Intercity', eta: 'Next Day', minCharge5Kg: 190, rate6to10: 20, rate11to20: 18, rate21to50: 17, rate51to100: 16 },
  { maxKm: 300, label: '251 – 300 km', routeType: 'Long Intercity', eta: '1 – 2 Days', minCharge5Kg: 220, rate6to10: 22, rate11to20: 20, rate21to50: 19, rate51to100: 18 },
  { maxKm: 350, label: '301 – 350 km', routeType: 'Long Intercity', eta: '1 – 2 Days', minCharge5Kg: 250, rate6to10: 24, rate11to20: 22, rate21to50: 21, rate51to100: 20 },
  { maxKm: 400, label: '351 – 400 km', routeType: 'Long Intercity', eta: '1 – 2 Days', minCharge5Kg: 290, rate6to10: 26, rate11to20: 24, rate21to50: 23, rate51to100: 22 },
  { maxKm: 450, label: '401 – 450 km', routeType: 'Long Intercity', eta: '1 – 3 Days', minCharge5Kg: 330, rate6to10: 28, rate11to20: 26, rate21to50: 25, rate51to100: 24 },
  { maxKm: 99999, label: '> 450 km', routeType: 'Metro / Interstate', eta: '2 – 4 Days', minCharge5Kg: 360, rate6to10: 30, rate11to20: 28, rate21to50: 26, rate51to100: 25 }
];

const slabSchema = new mongoose.Schema({
  maxKm: { type: Number, required: true },
  label: { type: String, required: true },
  routeType: { type: String, default: 'Intercity' },
  eta: { type: String, default: 'Next Day' },
  minCharge5Kg: { type: Number, required: true },
  rate6to10: { type: Number, required: true },
  rate11to20: { type: Number, required: true },
  rate21to50: { type: Number, required: true },
  rate51to100: { type: Number, required: true }
}, { _id: false });

const intercityRateCardSchema = new mongoose.Schema({
  key: { type: String, unique: true, default: 'default' },
  slabs: { type: [slabSchema], default: DEFAULT_SLABS },
  serviceMultipliers: {
    Economy: { type: Number, default: 1.0 },
    Standard: { type: Number, default: 1.15 },
    Express: { type: Number, default: 1.35 }
  },
  pickupDeliveryBands: {
    within10Km: { type: Number, default: 40 },
    within20Km: { type: Number, default: 65 },
    above20Km: { type: Number, default: 100 }
  },
  volumetricDivisor: { type: Number, default: 5000 },
  gstPercent: { type: Number, default: 18 },
  gstEnabled: { type: Boolean, default: true },
  updatedBy: { type: String, default: 'Super Admin' }
}, { timestamps: true });

const IntercityRateCard = mongoose.model('IntercityRateCard', intercityRateCardSchema);

async function ensureIntercityRateCard() {
  let card = await IntercityRateCard.findOne({ key: 'default' });
  if (!card) {
    card = await IntercityRateCard.create({ key: 'default', slabs: DEFAULT_SLABS });
  }
  return card;
}

function getBandCharge(card, km = 5) {
  const d = Number(km) || 0;
  const bands = card?.pickupDeliveryBands || { within10Km: 40, within20Km: 65, above20Km: 100 };
  if (d <= 10) return Number(bands.within10Km) || 40;
  if (d <= 20) return Number(bands.within20Km) || 65;
  return Number(bands.above20Km) || 100;
}

function computeIntercityQuote(card, params = {}) {
  const distanceKm = Math.max(1, Number(params.distanceKm) || 50);
  const actualWeight = Math.max(0.5, Number(params.actualWeight) || 1);
  const l = Number(params.lengthCm) || 0;
  const w = Number(params.widthCm) || 0;
  const h = Number(params.heightCm) || 0;
  const divisor = Number(card?.volumetricDivisor) || 5000;
  const volumetricWeight = (l > 0 && w > 0 && h > 0) ? Number(((l * w * h) / divisor).toFixed(2)) : 0;
  const chargeableWeight = Math.max(actualWeight, volumetricWeight);

  const slabs = (card?.slabs?.length ? card.slabs : DEFAULT_SLABS).slice().sort((a, b) => a.maxKm - b.maxKm);
  const slab = slabs.find(s => distanceKm <= s.maxKm) || slabs[slabs.length - 1];

  let baseShipment = slab.minCharge5Kg;
  if (chargeableWeight > 5) {
    let perKg = slab.rate6to10;
    if (chargeableWeight > 50) perKg = slab.rate51to100;
    else if (chargeableWeight > 20) perKg = slab.rate21to50;
    else if (chargeableWeight > 10) perKg = slab.rate11to20;
    baseShipment = Math.max(slab.minCharge5Kg, Math.round(chargeableWeight * perKg));
  }

  const serviceType = ['Economy', 'Standard', 'Express'].includes(params.serviceType) ? params.serviceType : 'Standard';
  const mult = Number(card?.serviceMultipliers?.[serviceType]) || 1.15;
  const shipmentBeforeGst = Math.round(baseShipment * mult);
  const gstAmount = card?.gstEnabled ? Math.round((shipmentBeforeGst * (Number(card.gstPercent) || 18)) / 100) : 0;
  const shipmentCharge = shipmentBeforeGst + gstAmount;

  const pickupCharge = getBandCharge(card, params.pickupHubDistKm ?? 6);
  const lastMileCharge = getBandCharge(card, params.dropHubDistKm ?? 6);
  const totalAmount = pickupCharge + shipmentCharge + lastMileCharge;

  return {
    distanceKm,
    actualWeight,
    volumetricWeight,
    chargeableWeight: Number(chargeableWeight.toFixed(2)),
    slabLabel: slab.label,
    routeType: slab.routeType,
    eta: slab.eta,
    serviceType,
    multiplier: mult,
    baseShipment,
    shipmentBeforeGst,
    gstAmount,
    shipmentCharge,
    pickupCharge,
    lastMileCharge,
    totalAmount
  };
}

module.exports = {
  IntercityRateCard,
  DEFAULT_SLABS,
  ensureIntercityRateCard,
  computeIntercityQuote
};
