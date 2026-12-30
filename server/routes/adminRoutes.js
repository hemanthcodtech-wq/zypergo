const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { logAction } = require('../middleware/auditMiddleware');

// All admin routes must be authenticated
router.use(protect);

// Dashboard - Broad access
router.get('/dashboard-stats', authorize('SuperAdmin', 'OperationsAdmin', 'OperationsStaff', 'FinanceManager', 'HubManager', 'DispatchManager'), adminController.getDashboardStats);
router.get('/pending-counts', authorize('SuperAdmin', 'OperationsAdmin', 'OperationsStaff'), adminController.getPendingApprovalCounts);

// Bookings
router.get('/bookings', authorize('SuperAdmin', 'OperationsAdmin', 'OperationsStaff', 'HubManager', 'HubOperator', 'DispatchManager', 'SupportExecutive', 'Auditor', 'Rider'), adminController.getAllBookings);
router.put('/bookings/:id', authorize('SuperAdmin', 'OperationsAdmin', 'OperationsStaff', 'HubManager', 'DispatchManager', 'SupportExecutive', 'Rider'), logAction('Booking'), adminController.updateBookingAdmin);
router.put('/bookings/:id/assign-rider', authorize('SuperAdmin', 'OperationsAdmin', 'OperationsStaff', 'DispatchManager', 'HubManager', 'Rider'), logAction('Booking'), adminController.assignRider);
router.put('/bookings/:id/transit-log', authorize('SuperAdmin', 'OperationsAdmin', 'OperationsStaff', 'DispatchManager', 'HubManager', 'Rider'), logAction('Booking'), adminController.logTransit);
router.get('/riders/available', authorize('SuperAdmin', 'OperationsAdmin', 'OperationsStaff', 'DispatchManager', 'HubManager'), adminController.getAvailableRiders);

// Partners
router.get('/partners', authorize('SuperAdmin', 'OperationsAdmin', 'PartnerManager', 'FinanceManager'), adminController.getPartners);
router.post('/partners', authorize('SuperAdmin', 'OperationsAdmin', 'PartnerManager'), logAction('Partner'), adminController.createPartner);

// Users
router.get('/users', authorize('SuperAdmin', 'OperationsAdmin', 'OperationsStaff', 'SupportExecutive'), adminController.getUsers);
router.put('/users/:id/toggle-status', authorize('SuperAdmin', 'OperationsAdmin'), logAction('User'), adminController.toggleUserStatus);
router.delete('/users/:id', authorize('SuperAdmin', 'OperationsAdmin'), logAction('User'), adminController.deleteUser);
router.post('/users', authorize('SuperAdmin'), logAction('User'), adminController.createUser);

// Broadcast
router.post('/broadcast', authorize('SuperAdmin', 'OperationsAdmin'), logAction('Broadcast'), adminController.sendBroadcast);

// Rider Approvals
router.get('/riders', authorize('SuperAdmin', 'OperationsAdmin', 'OperationsStaff'), adminController.getRiders);
router.put('/riders/:id/approve', authorize('SuperAdmin', 'OperationsAdmin', 'OperationsStaff'), adminController.approveRider);
router.put('/riders/:id/reject', authorize('SuperAdmin', 'OperationsAdmin', 'OperationsStaff'), adminController.rejectRider);
router.put('/riders/:id/vehicle-change/approve', authorize('SuperAdmin', 'OperationsAdmin', 'OperationsStaff'), adminController.approveVehicleChange);
router.put('/riders/:id/vehicle-change/reject', authorize('SuperAdmin', 'OperationsAdmin', 'OperationsStaff'), adminController.rejectVehicleChange);

// Payment Withdrawal Requests (Manual Admin Payouts)
router.get('/withdrawals', authorize('SuperAdmin', 'OperationsAdmin', 'FinanceManager'), adminController.getWithdrawalRequests);
router.put('/withdrawals/:id/approve', authorize('SuperAdmin', 'OperationsAdmin', 'FinanceManager'), adminController.approveWithdrawalRequest);
router.put('/withdrawals/:id/reject', authorize('SuperAdmin', 'OperationsAdmin', 'FinanceManager'), adminController.rejectWithdrawalRequest);

module.exports = router;
