"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const inquiry_controller_1 = require("../controllers/inquiry.controller");
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
router.use(auth_1.authMiddleware);
// User
router.post('/', inquiry_controller_1.createInquiry);
router.get('/me', inquiry_controller_1.getMyInquiries);
// Company
router.get('/company', inquiry_controller_1.getCompanyInquiries);
router.put('/:id/status', inquiry_controller_1.updateInquiryStatus);
// Admin
router.get('/admin/all', inquiry_controller_1.getAllInquiries);
router.get('/analytics', inquiry_controller_1.getInquiryAnalytics);
router.delete('/:id', inquiry_controller_1.deleteInquiry);
exports.default = router;
