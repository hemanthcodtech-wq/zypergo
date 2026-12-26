const mongoose = require('mongoose');

const homeBannerSchema = new mongoose.Schema(
  {
    imageUrl: { type: String, required: true, trim: true },
    title: { type: String, default: '', trim: true },
    linkUrl: { type: String, default: '', trim: true },
    isActive: { type: Boolean, default: true }
  },
  { _id: true }
);

const storyAdSchema = new mongoose.Schema(
  {
    mediaUrl: { type: String, required: true, trim: true },
    mediaType: { type: String, enum: ['image', 'video'], default: 'image' },
    title: { type: String, default: '', trim: true },
    durationSec: { type: Number, default: 5 },
    linkUrl: { type: String, default: '', trim: true },
    isActive: { type: Boolean, default: true }
  },
  { _id: true }
);

const promoBannerConfigSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'default', unique: true },
    homeIntervalMs: { type: Number, default: 1000 },
    homeBanners: { type: [homeBannerSchema], default: [] },
    storyAds: { type: [storyAdSchema], default: [] }
  },
  { timestamps: true }
);

const PromoBannerConfig = mongoose.model('PromoBannerConfig', promoBannerConfigSchema);

async function ensurePromoBannerConfig() {
  let cfg = await PromoBannerConfig.findOne({ key: 'default' });
  if (!cfg) {
    cfg = await PromoBannerConfig.create({
      key: 'default',
      homeIntervalMs: 1000,
      homeBanners: [],
      storyAds: []
    });
  }
  return cfg;
}

module.exports = { PromoBannerConfig, ensurePromoBannerConfig };
