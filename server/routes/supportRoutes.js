const express = require('express');
const router = express.Router();
const supportController = require('../controllers/supportController');
const { ensureSupportFaqConfig } = require('../models/SupportFaqConfig');
const { ensurePromoBannerConfig } = require('../models/PromoBannerConfig');

// --- Public / Global Customer Ad Banners & Story Ads ---
router.get('/banners', async (req, res) => {
  try {
    const cfg = await ensurePromoBannerConfig();
    res.json({
      success: true,
      data: {
        homeIntervalMs: cfg.homeIntervalMs || 1000,
        homeBanners: cfg.homeBanners || [],
        storyAds: cfg.storyAds || []
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.put('/banners', async (req, res) => {
  try {
    const { homeBanners, storyAds, homeIntervalMs } = req.body || {};
    const cfg = await ensurePromoBannerConfig();

    if (Array.isArray(homeBanners)) {
      cfg.homeBanners = homeBanners
        .filter((b) => b && String(b.imageUrl || '').trim())
        .map((b) => ({
          imageUrl: String(b.imageUrl).trim(),
          title: String(b.title || '').trim(),
          linkUrl: String(b.linkUrl || '').trim(),
          isActive: b.isActive !== false
        }));
    }

    if (Array.isArray(storyAds)) {
      cfg.storyAds = storyAds
        .filter((s) => s && String(s.mediaUrl || '').trim())
        .map((s) => ({
          mediaUrl: String(s.mediaUrl).trim(),
          mediaType: s.mediaType === 'video' ? 'video' : 'image',
          title: String(s.title || '').trim(),
          durationSec: Math.max(2, Math.min(30, Number(s.durationSec) || 5)),
          linkUrl: String(s.linkUrl || '').trim(),
          isActive: s.isActive !== false
        }));
    }

    if (homeIntervalMs !== undefined) {
      cfg.homeIntervalMs = Math.max(500, Math.min(10000, Number(homeIntervalMs) || 1000));
    }

    await cfg.save();
    res.json({
      success: true,
      data: {
        homeIntervalMs: cfg.homeIntervalMs,
        homeBanners: cfg.homeBanners,
        storyAds: cfg.storyAds
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// --- Public / Global Support FAQs (Popular Queries) ---
router.get('/faqs', async (req, res) => {
  try {
    const cfg = await ensureSupportFaqConfig();
    res.json({ success: true, data: cfg.faqs || [] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.put('/faqs', async (req, res) => {
  try {
    const incoming = Array.isArray(req.body?.faqs) ? req.body.faqs : [];
    const cleaned = incoming
      .map((item) => ({
        question: String(item?.question || '').trim(),
        answer: String(item?.answer || '').trim()
      }))
      .filter((item) => item.question.length > 0 && item.answer.length > 0);

    const cfg = await ensureSupportFaqConfig();
    cfg.faqs = cleaned;
    await cfg.save();

    res.json({ success: true, data: cfg.faqs });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/tickets', supportController.createTicket);
router.get('/tickets', supportController.getMyTickets);

// --- Admin CRM & Support Routes ---
// In a real application, these would be protected by the `protect` and `authorize('SuperAdmin', 'SupportExecutive', ...)` middlewares.
router.get('/admin/tickets', supportController.getAdminTickets);
router.put('/admin/tickets/:id', supportController.updateAdminTicket);
router.get('/admin/crm/:userId', supportController.getCRMProfile);
router.post('/admin/bulk-update', supportController.bulkUpdateDelayedRoutes);

module.exports = router;
