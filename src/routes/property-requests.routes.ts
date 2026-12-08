import { Router } from 'express';
import { authMiddleware, requireRole } from '../middleware/auth';
import {
  createPropertyRequest,
  getPropertyRequests,
  getPropertyRequestById,
  updatePropertyRequest,
  deletePropertyRequest,
  getPropertyRequestsByUser,
  getPropertyRequestStats,
  assignAgentToRequest,
  updateRequestStatus
} from '../controllers/property-requests.controller';

const router = Router();

// Public routes
router.post('/', createPropertyRequest);

// Protected routes
router.use(authMiddleware);

// IMPORTANT: Place literal paths BEFORE parameterized paths (/:id),
// otherwise `/stats` will be captured by `/:id` and cause ObjectId cast errors.

// User routes
router.get('/user', getPropertyRequestsByUser);

// Admin/Marketing routes
router.get('/stats', requireRole(['admin', 'marketing']), getPropertyRequestStats);
router.get('/', requireRole(['admin', 'marketing']), getPropertyRequests);
router.put('/:id/assign-agent', requireRole(['admin', 'marketing']), assignAgentToRequest);
router.put('/:id/status', requireRole(['admin', 'marketing']), updateRequestStatus);

// Shared routes (must come after /stats)
router.get('/:id', getPropertyRequestById);
router.put('/:id', updatePropertyRequest);
router.delete('/:id', deletePropertyRequest);

export default router;
