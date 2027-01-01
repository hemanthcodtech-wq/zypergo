const express = require('express');
const router = express.Router();
const hubController = require('../controllers/hubController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { logAction } = require('../middleware/auditMiddleware');

// Public Hub Onboarding endpoint (Pending Admin Approval)
router.post('/onboard', hubController.onboardHub);

// All other hub routes must be authenticated
router.use(protect);

// --- HUB SETUP (SuperAdmin, OperationsAdmin) ---
router.get('/requests', authorize('SuperAdmin', 'OperationsAdmin'), hubController.getHubRequests);
router.put('/:id/approve', authorize('SuperAdmin', 'OperationsAdmin'), logAction('Hub'), hubController.approveHub);
router.put('/:id/reject', authorize('SuperAdmin', 'OperationsAdmin'), logAction('Hub'), hubController.rejectHub);
router.get('/', authorize('SuperAdmin', 'OperationsAdmin', 'HubManager', 'HubOperator'), hubController.getAllHubs);
router.get('/destinations', authorize('SuperAdmin', 'OperationsAdmin', 'HubManager', 'HubOperator'), hubController.getDestinationHubs);
router.post('/', authorize('SuperAdmin', 'OperationsAdmin'), logAction('Hub'), hubController.createHub);
router.put('/:id/location', authorize('SuperAdmin', 'OperationsAdmin', 'HubManager', 'HubOperator'), logAction('Hub'), hubController.updateHubLocation);
router.put('/:id', authorize('SuperAdmin', 'OperationsAdmin'), logAction('Hub'), hubController.updateHub);
router.delete('/:id', authorize('SuperAdmin', 'OperationsAdmin'), logAction('Hub'), hubController.deleteHub);
router.post('/:id/riders', authorize('SuperAdmin', 'OperationsAdmin', 'HubManager'), logAction('Hub'), hubController.assignRidersToHub);

// --- HUB INVENTORY ---
router.get('/:id/inventory', authorize('SuperAdmin', 'OperationsAdmin', 'HubManager', 'HubOperator'), hubController.getHubInventory);
router.get('/:id/orders', authorize('SuperAdmin', 'OperationsAdmin', 'HubManager', 'HubOperator'), hubController.getHubOrders);
router.get('/:id/notifications', authorize('SuperAdmin', 'OperationsAdmin', 'HubManager', 'HubOperator'), hubController.getHubNotifications);
router.post('/:id/notifications/read', authorize('SuperAdmin', 'OperationsAdmin', 'HubManager', 'HubOperator'), hubController.markHubNotificationsRead);
router.get('/:id/earnings', authorize('SuperAdmin', 'OperationsAdmin', 'HubManager', 'HubOperator'), hubController.getHubEarnings);
router.post('/:id/withdraw', authorize('SuperAdmin', 'OperationsAdmin', 'HubManager', 'HubOperator'), logAction('Hub'), hubController.withdrawHubEarnings);
router.get('/:id/withdrawals', authorize('SuperAdmin', 'OperationsAdmin', 'HubManager', 'HubOperator'), hubController.getHubWithdrawals);
router.get('/:id/records', authorize('SuperAdmin', 'OperationsAdmin', 'HubManager', 'HubOperator'), hubController.getHubRecords);

// --- HUB OPERATIONS (HubManager, HubOperator) ---
router.post('/receive', authorize('HubManager', 'HubOperator'), logAction('Booking'), hubController.receiveParcel);
router.post('/sort', authorize('HubManager', 'HubOperator'), logAction('Booking'), hubController.sortParcel);
router.post('/manifest', authorize('HubManager', 'HubOperator'), logAction('Manifest'), hubController.createManifest);
router.post('/last-mile', authorize('HubManager', 'HubOperator', 'DispatchManager'), logAction('Booking'), hubController.createLastMileRoute);
router.post('/dispatch-to-hub', authorize('SuperAdmin', 'OperationsAdmin', 'HubManager', 'HubOperator'), logAction('Booking'), hubController.dispatchToHub);
router.post('/arrive-destination', authorize('SuperAdmin', 'OperationsAdmin', 'HubManager', 'HubOperator'), logAction('Booking'), hubController.arriveAtDestinationHub);
router.post('/book-last-mile', authorize('SuperAdmin', 'OperationsAdmin', 'HubManager', 'HubOperator', 'DispatchManager'), logAction('Booking'), hubController.bookLastMileRider);
router.post('/request-loader', authorize('SuperAdmin', 'OperationsAdmin', 'HubManager', 'HubOperator', 'DispatchManager'), logAction('Booking'), hubController.requestHubLoader);

module.exports = router;
