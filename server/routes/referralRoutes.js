const express = require('express');
const router = express.Router();
const referralController = require('../controllers/referralController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.get('/config', referralController.getReferralConfig);
router.put('/config', protect, authorize('SuperAdmin', 'OperationsAdmin', 'FinanceAdmin'), referralController.updateReferralConfig);
router.get('/commission-config', referralController.getCommissionConfig);
router.put('/commission-config', protect, authorize('SuperAdmin', 'OperationsAdmin', 'FinanceAdmin'), referralController.updateCommissionConfig);
router.get('/me', protect, referralController.getMyReferralData);

module.exports = router;
