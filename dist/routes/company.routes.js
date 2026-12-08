"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const company_controller_1 = require("../controllers/company.controller");
const auth_1 = require("../middleware/auth");
const upload_1 = require("../utils/upload");
const router = (0, express_1.Router)();
router.post('/request', auth_1.authMiddleware, company_controller_1.requestCompanyRole);
router.get('/my-company', auth_1.authMiddleware, company_controller_1.getMyCompany);
router.put('/my-company', auth_1.authMiddleware, company_controller_1.updateCompany);
router.put('/update', auth_1.authMiddleware, company_controller_1.updateCompany); // Keep for backward compatibility
router.post('/upload-logo', auth_1.authMiddleware, upload_1.uploadSingle.single('logo'), company_controller_1.uploadCompanyLogo);
router.post('/my-company/emails', auth_1.authMiddleware, company_controller_1.createCompanyEmail);
router.get('/my-company/emails', auth_1.authMiddleware, company_controller_1.getCompanyEmails);
// Public endpoint for approved companies (no auth required)
router.get('/public', company_controller_1.getPublicCompanies);
// Admin routes (must be after public routes)
router.get('/', auth_1.authMiddleware, auth_1.isAdmin, company_controller_1.listCompanies);
router.put('/:id/approve', auth_1.authMiddleware, auth_1.isAdmin, company_controller_1.approveCompany);
router.put('/:id/reject', auth_1.authMiddleware, auth_1.isAdmin, company_controller_1.rejectCompany);
exports.default = router;
