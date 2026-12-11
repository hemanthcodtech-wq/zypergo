const mongoose = require('mongoose');

const DEFAULT_SUPPORT_FAQS = [
  {
    question: 'How to book a parcel?',
    answer:
      'Go to the Home screen, enter your Pickup and Drop locations, enter parcel weight & type, choose a suitable delivery vehicle, and tap Proceed to confirm your booking.'
  },
  {
    question: 'How to track my order?',
    answer:
      'Open "My Bookings" from your Profile or tap Track on an active order to view live GPS tracking for local deliveries or step-by-step shipment milestones for outstation Hub Relay orders.'
  },
  {
    question: 'What is cash on delivery?',
    answer:
      'With To-Pay (COD), the receiver pays the delivery charges at the time of delivery. For outstation Hub Relay orders, pickup charges are paid by the sender and the remaining amount can be paid by the receiver on delivery.'
  },
  {
    question: 'How are delivery charges calculated?',
    answer:
      'Delivery charges are calculated based on the distance (km) between pickup and drop locations, parcel weight, selected vehicle type, and any optional add-ons such as Fragile Handling or Secure Packaging.'
  }
];

const faqItemSchema = new mongoose.Schema(
  {
    question: { type: String, required: true, trim: true },
    answer: { type: String, required: true, trim: true }
  },
  { _id: true }
);

const supportFaqConfigSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'default', unique: true },
    faqs: { type: [faqItemSchema], default: () => DEFAULT_SUPPORT_FAQS }
  },
  { timestamps: true }
);

const SupportFaqConfig = mongoose.model('SupportFaqConfig', supportFaqConfigSchema);

async function ensureSupportFaqConfig() {
  let cfg = await SupportFaqConfig.findOne({ key: 'default' });
  if (!cfg) {
    cfg = await SupportFaqConfig.create({
      key: 'default',
      faqs: DEFAULT_SUPPORT_FAQS
    });
  }
  return cfg;
}

module.exports = { SupportFaqConfig, ensureSupportFaqConfig, DEFAULT_SUPPORT_FAQS };
