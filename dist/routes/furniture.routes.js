"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const multer_1 = __importDefault(require("multer"));
const auth_1 = require("../middleware/auth");
const furniture_controller_1 = require("../controllers/furniture.controller");
const router = (0, express_1.Router)();
// Configure multer for image uploads - use memory storage for Azure Blob Storage
const upload = (0, multer_1.default)({
    storage: multer_1.default.memoryStorage(), // Store files in memory as buffers for Azure upload
    limits: {
        fileSize: 5 * 1024 * 1024, // 5MB limit
    },
    fileFilter: (req, file, cb) => {
        // Allow only images
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        }
        else {
            cb(new Error('Only image files are allowed'));
        }
    }
});
// Public routes
router.get('/', furniture_controller_1.getAllFurniture);
router.get('/categories', furniture_controller_1.getFurnitureCategories);
router.get('/:id', furniture_controller_1.getFurnitureById);
// Protected routes - allow furniture_vendor role or admin
router.use(auth_1.authMiddleware);
// Vendor routes (with role check)
router.post('/', (0, auth_1.requireRole)(['furniture_vendor', 'admin']), furniture_controller_1.createFurniture);
router.put('/:id', (0, auth_1.requireRole)(['furniture_vendor', 'admin']), furniture_controller_1.updateFurniture);
router.delete('/:id', (0, auth_1.requireRole)(['furniture_vendor', 'admin']), furniture_controller_1.deleteFurniture);
router.get('/vendor/me', (0, auth_1.requireRole)(['furniture_vendor', 'admin']), furniture_controller_1.getVendorFurniture);
// Handle OPTIONS preflight for upload route
router.options('/upload-images', (req, res) => {
    res.header('Access-Control-Allow-Origin', req.headers.origin || '*');
    res.header('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.header('Access-Control-Max-Age', '86400');
    res.sendStatus(200);
});
// Upload images route with multer middleware and error handling
router.post('/upload-images', (0, auth_1.requireRole)(['furniture_vendor', 'admin']), (req, res, next) => {
    console.log('📸 Upload request received');
    console.log('📸 Content-Type:', req.headers['content-type']);
    console.log('📸 Content-Length:', req.headers['content-length']);
    console.log('📸 User:', req.user);
    console.log('📸 Origin:', req.headers.origin);
    upload.array('images', 10)(req, res, (err) => {
        if (err) {
            console.error('❌ Multer upload error:', err);
            console.error('❌ Multer error code:', err.code);
            console.error('❌ Multer error field:', err.field);
            console.error('❌ Multer error name:', err.name);
            // Provide more detailed error messages
            let errorMessage = err.message || 'Upload failed';
            if (err.code === 'LIMIT_FILE_SIZE') {
                errorMessage = 'File size exceeds 5MB limit';
            }
            else if (err.code === 'LIMIT_FILE_COUNT') {
                errorMessage = 'Too many files. Maximum 10 files allowed';
            }
            else if (err.code === 'LIMIT_UNEXPECTED_FILE') {
                errorMessage = 'Unexpected file field. Use "images" field name';
            }
            return res.status(400).json({
                success: false,
                message: errorMessage,
                error: process.env.NODE_ENV === 'development' ? err.stack : undefined,
                code: err.code
            });
        }
        next();
    });
}, furniture_controller_1.uploadFurnitureImages);
// Admin routes
router.get('/admin/all', auth_1.isAdmin, furniture_controller_1.getAdminFurniture);
router.get('/admin/stats', auth_1.isAdmin, furniture_controller_1.getFurnitureStats);
exports.default = router;
