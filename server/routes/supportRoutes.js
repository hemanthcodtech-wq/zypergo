const express = require('express');
const router = express.Router();
const supportController = require('../controllers/supportController');
const { ensureSupportFaqConfig } = require('../models/SupportFaqConfig');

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
