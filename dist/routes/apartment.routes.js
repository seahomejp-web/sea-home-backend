"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const apartment_controller_1 = require("../controllers/apartment.controller");
const auth_1 = require("../middleware/auth");
const upload_1 = require("../utils/upload");
const router = (0, express_1.Router)();
// Public
router.get('/', apartment_controller_1.getPublicApartments);
// Count endpoint (simple, no sorting) - MUST be before /:id
router.get('/count', apartment_controller_1.getApartmentCount);
// Test endpoint for debugging - MUST be before /:id
router.get('/test-connection', apartment_controller_1.testApartmentConnection);
// Company-specific routes (must be before /:id to avoid conflicts)
router.get('/company/properties', auth_1.authMiddleware, apartment_controller_1.getCompanyProperties);
// Featured apartments - MUST be before /:id
router.get('/featured', apartment_controller_1.getFeaturedApartments);
// Individual apartment by ID (must be last to avoid conflicts)
router.get('/:id', apartment_controller_1.getApartmentById);
// Protected - with error handling for file uploads
router.post('/', auth_1.authMiddleware, (req, res, next) => {
    upload_1.upload.array('images', 15)(req, res, (err) => {
        if (err) {
            console.error('❌ File upload error:', err);
            let errorMessage = 'File upload failed';
            if (err.code === 'LIMIT_FILE_SIZE') {
                errorMessage = 'File too large. Maximum file size is 5MB per image. Please compress or resize your images before uploading.';
            }
            else if (err.code === 'LIMIT_FILE_COUNT') {
                errorMessage = 'Too many files. Maximum 15 images allowed.';
            }
            else if (err.code === 'LIMIT_UNEXPECTED_FILE') {
                errorMessage = 'Unexpected file field. Please use the correct upload field.';
            }
            else {
                errorMessage = err.message || 'File upload failed';
            }
            return res.status(400).json({
                success: false,
                message: errorMessage,
                code: err.code
            });
        }
        next();
    });
}, apartment_controller_1.createApartment);
// Upload images for an existing apartment (used by admin edit modal)
router.post('/:id/upload-images', auth_1.authMiddleware, (req, res, next) => {
    upload_1.upload.array('images', 15)(req, res, (err) => {
        if (err) {
            console.error('❌ File upload error:', err);
            let errorMessage = 'File upload failed';
            if (err.code === 'LIMIT_FILE_SIZE') {
                errorMessage = 'File too large. Maximum file size is 5MB per image. Please compress or resize your images before uploading.';
            }
            else if (err.code === 'LIMIT_FILE_COUNT') {
                errorMessage = 'Too many files. Maximum 15 images allowed.';
            }
            else if (err.code === 'LIMIT_UNEXPECTED_FILE') {
                errorMessage = 'Unexpected file field. Please use the correct upload field.';
            }
            else {
                errorMessage = err.message || 'File upload failed';
            }
            return res.status(400).json({
                success: false,
                message: errorMessage,
                code: err.code
            });
        }
        next();
    });
}, apartment_controller_1.uploadApartmentImages);
router.put('/:id', auth_1.authMiddleware, apartment_controller_1.updateApartment);
router.put('/:id/reject', auth_1.authMiddleware, apartment_controller_1.rejectApartment);
router.delete('/:id', auth_1.authMiddleware, apartment_controller_1.softDeleteApartment);
router.get('/my-lent', auth_1.authMiddleware, apartment_controller_1.getMyLentApartments);
router.patch('/:id/feature', auth_1.authMiddleware, apartment_controller_1.markAsFeatured);
// Admin routes
router.get('/admin/all', auth_1.authMiddleware, auth_1.isAdmin, apartment_controller_1.getAllApartmentsForAdmin);
exports.default = router;
