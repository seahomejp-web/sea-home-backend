"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const furniture_vendors_controller_1 = require("../controllers/furniture-vendors.controller");
const router = (0, express_1.Router)();
// Public routes
router.post('/register', furniture_vendors_controller_1.registerFurnitureVendor);
router.post('/login', furniture_vendors_controller_1.loginFurnitureVendor);
// Protected routes - allow furniture_vendor role or admin
router.use(auth_1.authMiddleware);
router.use((0, auth_1.requireRole)(['furniture_vendor', 'admin']));
// Vendor routes
router.get('/profile', furniture_vendors_controller_1.getFurnitureVendorById);
router.put('/profile', furniture_vendors_controller_1.updateFurnitureVendor);
router.get('/stats', furniture_vendors_controller_1.getVendorStats);
router.get('/orders', furniture_vendors_controller_1.getVendorOrders);
router.get('/customers', furniture_vendors_controller_1.getVendorCustomers);
router.get('/inventory', furniture_vendors_controller_1.getVendorInventory);
router.get('/payments', furniture_vendors_controller_1.getVendorPayments);
router.get('/promotions', furniture_vendors_controller_1.getVendorPromotions);
router.get('/analytics', furniture_vendors_controller_1.getVendorAnalytics);
router.get('/settings', furniture_vendors_controller_1.getVendorSettings);
router.get('/deliveries', furniture_vendors_controller_1.getVendorDeliveries);
// Admin routes (must be placed after vendor routes to avoid conflicts)
router.get('/', auth_1.isAdmin, furniture_vendors_controller_1.getFurnitureVendors);
router.get('/:id', auth_1.isAdmin, furniture_vendors_controller_1.getFurnitureVendorById);
router.put('/:id', auth_1.isAdmin, furniture_vendors_controller_1.updateFurnitureVendor);
router.delete('/:id', auth_1.isAdmin, furniture_vendors_controller_1.deleteFurnitureVendor);
exports.default = router;
