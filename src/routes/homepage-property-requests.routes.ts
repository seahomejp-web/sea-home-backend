import { Router } from 'express';
import { authMiddleware, requireRole } from '../middleware/auth';
import {
  createHomepagePropertyRequest,
  getAllHomepagePropertyRequests,
  getHomepagePropertyRequestById,
  updateHomepagePropertyRequest,
  deleteHomepagePropertyRequest,
  deleteUserHomepagePropertyRequest,
  getHomepagePropertyRequestStats,
  getUserHomepagePropertyRequests
} from '../controllers/homepage-property-request.controller';

const router = Router();

// Public route - anyone can submit a property request
router.post('/', createHomepagePropertyRequest);

// User routes - Get and delete user's own homepage property requests
router.get('/user', authMiddleware, getUserHomepagePropertyRequests);
router.delete('/user/:id', authMiddleware, deleteUserHomepagePropertyRequest);

// Protected routes - Admin only
router.use(authMiddleware);
router.use(requireRole(['admin', 'marketing']));

// Admin routes
router.get('/', getAllHomepagePropertyRequests);
router.get('/stats', getHomepagePropertyRequestStats);
router.get('/:id', getHomepagePropertyRequestById);
router.put('/:id', updateHomepagePropertyRequest);
router.delete('/:id', deleteHomepagePropertyRequest);

export default router;

