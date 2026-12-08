"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const payment_controller_1 = require("../controllers/payment.controller");
const router = (0, express_1.Router)();
// User routes
router.get('/my-payments', auth_1.authMiddleware, payment_controller_1.getUserPayments);
router.put('/:paymentId/status', auth_1.authMiddleware, payment_controller_1.updatePaymentStatus);
// Admin routes
router.post('/send', auth_1.authMiddleware, auth_1.isAdmin, payment_controller_1.sendPaymentDetails);
router.get('/all', auth_1.authMiddleware, auth_1.isAdmin, payment_controller_1.getAllPayments);
exports.default = router;
