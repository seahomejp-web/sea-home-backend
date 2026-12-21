import { RequestHandler, Router } from 'express';
import {
  getPublicApartments,
  createApartment,
  updateApartment,
  softDeleteApartment,
  rejectApartment,
  getFeaturedApartments,
  markAsFeatured,
  getApartmentById,
  getMyLentApartments,
  getCompanyProperties,
  getAllApartmentsForAdmin,
  testApartmentConnection,
  getApartmentCount,
  uploadApartmentImages,
  getFacebookPublishPreview,
  publishApartmentToFacebook
} from '../controllers/apartment.controller';
import { authMiddleware, isAdmin, requireCompanyPermission } from '../middleware/auth';
import { upload } from '../utils/upload';

const router = Router();

// Public
router.get('/', getPublicApartments);
// Count endpoint (simple, no sorting) - MUST be before /:id
router.get('/count', getApartmentCount);
// Test endpoint for debugging - MUST be before /:id
router.get('/test-connection', testApartmentConnection);
// Company-specific routes (must be before /:id to avoid conflicts)
router.get('/company/properties', authMiddleware, getCompanyProperties as RequestHandler);
// Featured apartments - MUST be before /:id
router.get('/featured', getFeaturedApartments);
router.get('/my-lent', authMiddleware, getMyLentApartments);
// Facebook Page Publishing endpoints
router.get('/:id/facebook-preview', authMiddleware, requireCompanyPermission('properties'), getFacebookPublishPreview as RequestHandler);
router.post('/:id/publish-facebook', authMiddleware, requireCompanyPermission('properties'), publishApartmentToFacebook as RequestHandler);
// Individual apartment by ID (must be last to avoid conflicts)
router.get('/:id', getApartmentById);

// Protected - with error handling for file uploads
router.post('/', authMiddleware, requireCompanyPermission('properties'), (req, res, next) => {
  upload.array('images', 5)(req, res, (err: any) => {
    if (err) {
      console.error('❌ File upload error:', err);
      let errorMessage = 'File upload failed';
      
      if (err.code === 'LIMIT_FILE_SIZE') {
        errorMessage = 'File too large. Maximum file size is 5MB per image. Please compress or resize your images before uploading.';
      } else if (err.code === 'LIMIT_FILE_COUNT') {
        errorMessage = 'Too many files. Maximum 15 images allowed.';
      } else if (err.code === 'LIMIT_UNEXPECTED_FILE') {
        errorMessage = 'Unexpected file field. Please use the correct upload field.';
      } else {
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
}, createApartment as RequestHandler);

// Upload images for an existing apartment (used by admin edit modal)
router.post('/:id/upload-images', authMiddleware, (req, res, next) => {
  upload.array('images', 5)(req, res, (err: any) => {
    if (err) {
      console.error('❌ File upload error:', err);
      let errorMessage = 'File upload failed';

      if (err.code === 'LIMIT_FILE_SIZE') {
        errorMessage = 'File too large. Maximum file size is 5MB per image. Please compress or resize your images before uploading.';
      } else if (err.code === 'LIMIT_FILE_COUNT') {
        errorMessage = 'Too many files. Maximum 15 images allowed.';
      } else if (err.code === 'LIMIT_UNEXPECTED_FILE') {
        errorMessage = 'Unexpected file field. Please use the correct upload field.';
      } else {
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
}, uploadApartmentImages as RequestHandler);

router.put('/:id', authMiddleware, requireCompanyPermission('properties'), (req, res, next) => {
  if (req.is('multipart/form-data')) {
    return upload.array('images', 5)(req, res, (err: any) => {
      if (err) {
        return res.status(400).json({ success: false, message: err.message || 'File upload failed' });
      }
      next();
    });
  }
  next();
}, updateApartment as RequestHandler);
router.put('/:id/reject', authMiddleware, rejectApartment);
router.delete('/:id', authMiddleware, requireCompanyPermission('properties'), softDeleteApartment);
router.patch('/:id/feature', authMiddleware, markAsFeatured);

// Admin routes
router.get('/admin/all', authMiddleware, isAdmin, getAllApartmentsForAdmin);

export default router;