import { Router } from 'express';
import {
  createVisitRequest,
  getMyVisitRequests,
  getCompanyVisitRequests,
  getAllVisitRequests,
  confirmVisitRequest,
  cancelVisitRequest,
  completeVisitRequest,
  updateVisitRequestStatus,
  updateVisitRequest,
  getVisitRequestById,
  getApartmentVisitRequests,
  deleteVisitRequest,
} from '../controllers/visit-request.controller';
import { authMiddleware } from '../middleware/auth';

const router = Router();

// user must be logged in for all below
router.use(authMiddleware);

// USER
router.post('/', createVisitRequest);
router.get('/me', getMyVisitRequests);

// COMPANY
router.get('/company', getCompanyVisitRequests);

// ADMIN
router.get('/admin/all', getAllVisitRequests);

// APARTMENT SPECIFIC (must come before /:id to avoid route conflicts)
router.get('/apartment/:apartmentId', getApartmentVisitRequests);

// ID-based routes (must come after more specific routes)
router.get('/:id', getVisitRequestById);
router.put('/:id', updateVisitRequest);
router.delete('/:id', deleteVisitRequest);
router.patch('/:id/status', updateVisitRequestStatus);
router.put('/:id/confirm', confirmVisitRequest);
router.put('/:id/cancel', cancelVisitRequest);
router.put('/:id/complete', completeVisitRequest);

export default router;


