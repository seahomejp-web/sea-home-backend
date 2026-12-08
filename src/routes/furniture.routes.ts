import { Router } from 'express';
import multer from 'multer';
import { authMiddleware, isAdmin, requireRole } from '../middleware/auth';
import {
  getAllFurniture,
  getFurnitureById,
  createFurniture,
  updateFurniture,
  deleteFurniture,
  getVendorFurniture,
  getAdminFurniture,
  getFurnitureStats,
  uploadFurnitureImages,
  getFurnitureCategories
} from '../controllers/furniture.controller';

const router = Router();

// Configure multer for image uploads - use memory storage for Azure Blob Storage
const upload = multer({
  storage: multer.memoryStorage(), // Store files in memory as buffers for Azure upload
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
  fileFilter: (req, file, cb) => {
    // Allow only images
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

// Public routes
router.get('/', getAllFurniture);
router.get('/categories', getFurnitureCategories);
router.get('/:id', getFurnitureById);

// Protected routes - allow furniture_vendor role or admin
router.use(authMiddleware);

// Vendor routes (with role check)
router.post('/', requireRole(['furniture_vendor', 'admin']), createFurniture);
router.put('/:id', requireRole(['furniture_vendor', 'admin']), updateFurniture);
router.delete('/:id', requireRole(['furniture_vendor', 'admin']), deleteFurniture);
router.get('/vendor/me', requireRole(['furniture_vendor', 'admin']), getVendorFurniture);

// Handle OPTIONS preflight for upload route
router.options('/upload-images', (req, res) => {
  res.header('Access-Control-Allow-Origin', req.headers.origin || '*');
  res.header('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.header('Access-Control-Max-Age', '86400');
  res.sendStatus(200);
});

// Upload images route with multer middleware and error handling
router.post('/upload-images', requireRole(['furniture_vendor', 'admin']), (req, res, next) => {
  console.log('📸 Upload request received');
  console.log('📸 Content-Type:', req.headers['content-type']);
  console.log('📸 Content-Length:', req.headers['content-length']);
  console.log('📸 User:', req.user);
  console.log('📸 Origin:', req.headers.origin);
  
  upload.array('images', 10)(req, res, (err) => {
    if (err) {
      console.error('❌ Multer upload error:', err);
      console.error('❌ Multer error code:', (err as any).code);
      console.error('❌ Multer error field:', (err as any).field);
      console.error('❌ Multer error name:', err.name);
      
      // Provide more detailed error messages
      let errorMessage = err.message || 'Upload failed';
      if ((err as any).code === 'LIMIT_FILE_SIZE') {
        errorMessage = 'File size exceeds 5MB limit';
      } else if ((err as any).code === 'LIMIT_FILE_COUNT') {
        errorMessage = 'Too many files. Maximum 10 files allowed';
      } else if ((err as any).code === 'LIMIT_UNEXPECTED_FILE') {
        errorMessage = 'Unexpected file field. Use "images" field name';
      }
      
      return res.status(400).json({
        success: false,
        message: errorMessage,
        error: process.env.NODE_ENV === 'development' ? err.stack : undefined,
        code: (err as any).code
      });
    }
    next();
  });
}, uploadFurnitureImages);

// Admin routes
router.get('/admin/all', isAdmin, getAdminFurniture);
router.get('/admin/stats', isAdmin, getFurnitureStats);

export default router;
