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
  getUserHomepagePropertyRequests,
  getCompanyHomepagePropertyRequests,
  toggleIgnoreHomepagePropertyRequest,
  acceptCompanyHomepagePropertyRequest
} from '../controllers/homepage-property-request.controller';

const router = Router();

// Public route - anyone can submit a property request
router.post('/', createHomepagePropertyRequest);

// User routes - Get and delete user's own homepage property requests
router.get('/user', authMiddleware, getUserHomepagePropertyRequests);
router.delete('/user/:id', authMiddleware, deleteUserHomepagePropertyRequest);

// Company routes - View all active property requests, ignore/restore, accept, update, and delete
router.get('/company', authMiddleware, requireRole(['company', 'admin', 'agent']), getCompanyHomepagePropertyRequests);
router.patch('/company/:id/ignore', authMiddleware, requireRole(['company', 'admin', 'agent']), toggleIgnoreHomepagePropertyRequest);
router.patch('/company/:id/accept', authMiddleware, requireRole(['company', 'admin', 'agent']), acceptCompanyHomepagePropertyRequest);
router.put('/company/:id', authMiddleware, requireRole(['company', 'admin', 'agent']), updateHomepagePropertyRequest);
router.delete('/company/:id', authMiddleware, requireRole(['company', 'admin', 'agent']), deleteHomepagePropertyRequest);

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

