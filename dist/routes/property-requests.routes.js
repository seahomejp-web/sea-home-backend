"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const property_requests_controller_1 = require("../controllers/property-requests.controller");
const router = (0, express_1.Router)();
// Public routes
router.post('/', property_requests_controller_1.createPropertyRequest);
// Protected routes
router.use(auth_1.authMiddleware);
// IMPORTANT: Place literal paths BEFORE parameterized paths (/:id),
// otherwise `/stats` will be captured by `/:id` and cause ObjectId cast errors.
// User routes
router.get('/user', property_requests_controller_1.getPropertyRequestsByUser);
// Admin/Marketing routes
router.get('/stats', (0, auth_1.requireRole)(['admin', 'marketing']), property_requests_controller_1.getPropertyRequestStats);
router.get('/', (0, auth_1.requireRole)(['admin', 'marketing']), property_requests_controller_1.getPropertyRequests);
router.put('/:id/assign-agent', (0, auth_1.requireRole)(['admin', 'marketing']), property_requests_controller_1.assignAgentToRequest);
router.put('/:id/status', (0, auth_1.requireRole)(['admin', 'marketing']), property_requests_controller_1.updateRequestStatus);
// Shared routes (must come after /stats)
router.get('/:id', property_requests_controller_1.getPropertyRequestById);
router.put('/:id', property_requests_controller_1.updatePropertyRequest);
router.delete('/:id', property_requests_controller_1.deletePropertyRequest);
exports.default = router;
