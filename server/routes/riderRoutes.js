const express = require('express');
const router = express.Router();
const riderController = require('../controllers/riderController');

router.get('/nearby', riderController.getNearbyCaptains);
router.get('/jobs', riderController.getAvailableJobs);
router.get('/scheduled-jobs', riderController.getScheduledJobs);
router.get('/jobs/:id', riderController.getJobById);
router.post('/jobs/:id/reserve-scheduled', riderController.reserveScheduledJob);
router.post('/jobs/:id/accept', riderController.acceptJob);
router.post('/jobs/:id/update-status', riderController.updateJobStatus);
router.post('/jobs/:id/transhipment', riderController.handleTranshipment);
router.post('/jobs/:id/accept-handover', riderController.acceptHandover);
router.post('/jobs/:id/confirm-payment', riderController.confirmPaymentCollection);
router.post('/jobs/:id/create-qr', riderController.createDeliveryQr);
router.get('/jobs/:id/qr-status', riderController.checkDeliveryQrStatus);

router.post('/jobs/:id/verify-otp', riderController.verifyOtp);
router.post('/shift', riderController.updateShift);
router.post('/location', riderController.updateLocation);
router.post('/onboard', riderController.onboardRider);
router.post('/withdraw', riderController.withdrawEarnings);
router.get('/withdrawals', riderController.getMyWithdrawals);
router.post('/fcm-token', riderController.updateFcmToken);
router.get('/helpers', riderController.getMyHelpers);
router.post('/helpers', riderController.addHelper);
router.get('/me', riderController.getMe);
router.get('/history', riderController.getHistory);

module.exports = router;
