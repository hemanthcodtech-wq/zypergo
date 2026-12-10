const express = require('express');
const router = express.Router();
const pc = require('../controllers/pricingController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { logAction } = require('../middleware/auditMiddleware');

// Public routes for Customer App (unprotected)
router.get('/public-vehicles', pc.getVehiclePricingPublic);
router.get('/additional-services', pc.getAdditionalServicesPublic);
router.get('/intercity-matrix/public', pc.getIntercityMatrixPublic);
router.post('/intercity-quote', pc.getIntercityQuote);

router.use(protect);

const ADMIN_ROLES = ['SuperAdmin', 'OperationsAdmin', 'FinanceManager'];

// Dynamic Additional Services (Fragile Handling, Secure Packaging) Pricing
router.get('/admin-additional-services', authorize(...ADMIN_ROLES), pc.getAdditionalServices);
router.put('/admin-additional-services', authorize(...ADMIN_ROLES), logAction('Pricing'), pc.updateAdditionalServices);

// Intercity Distance & Weight Rate Matrix (Admin Full Edit)
router.get('/intercity-matrix', authorize(...ADMIN_ROLES), pc.getIntercityMatrixPublic);
router.put('/intercity-matrix', authorize(...ADMIN_ROLES), logAction('Pricing'), pc.updateIntercityMatrix);

// Dynamic Vehicle Per-KM Pricing management
router.get('/vehicles', authorize(...ADMIN_ROLES), pc.getVehiclePricing);
router.put('/vehicles/:id', authorize(...ADMIN_ROLES), logAction('VehicleConfig'), pc.updateVehiclePricing);

// Rules
router.get('/rules', authorize(...ADMIN_ROLES), pc.getRules);
router.post('/rules', authorize(...ADMIN_ROLES), logAction('PricingRule'), pc.createRule);
router.put('/rules/:id', authorize(...ADMIN_ROLES), logAction('PricingRule'), pc.updateRule);
router.delete('/rules/:id', authorize(...ADMIN_ROLES), logAction('PricingRule'), pc.deleteRule);

// Calculation / Simulation engine
router.post('/calculate', authorize(...ADMIN_ROLES, 'HubManager', 'DispatchManager'), pc.calculatePrice);
router.post('/preview', authorize(...ADMIN_ROLES), pc.calculatePrice); // Same logic, used by Simulator

module.exports = router;
