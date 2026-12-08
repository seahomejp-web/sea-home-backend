"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const homepage_property_request_controller_1 = require("../controllers/homepage-property-request.controller");
const router = (0, express_1.Router)();
// Public route - anyone can submit a property request
router.post('/', homepage_property_request_controller_1.createHomepagePropertyRequest);
// User routes - Get and delete user's own homepage property requests
router.get('/user', auth_1.authMiddleware, homepage_property_request_controller_1.getUserHomepagePropertyRequests);
router.delete('/user/:id', auth_1.authMiddleware, homepage_property_request_controller_1.deleteUserHomepagePropertyRequest);
// Protected routes - Admin only
router.use(auth_1.authMiddleware);
router.use((0, auth_1.requireRole)(['admin', 'marketing']));
// Admin routes
router.get('/', homepage_property_request_controller_1.getAllHomepagePropertyRequests);
router.get('/stats', homepage_property_request_controller_1.getHomepagePropertyRequestStats);
router.get('/:id', homepage_property_request_controller_1.getHomepagePropertyRequestById);
router.put('/:id', homepage_property_request_controller_1.updateHomepagePropertyRequest);
router.delete('/:id', homepage_property_request_controller_1.deleteHomepagePropertyRequest);
exports.default = router;
