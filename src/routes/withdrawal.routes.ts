import { Router } from 'express';
import {
  createWithdrawalRequest,
  getAdminWithdrawalRequests,
  getMyWithdrawalRequests,
  reviewWithdrawalRequest,
} from '../controllers/withdrawal.controller';
import { authMiddleware, isAdmin } from '../middleware/auth';

const router = Router();

router.post('/', authMiddleware, createWithdrawalRequest);
router.get('/my', authMiddleware, getMyWithdrawalRequests);
router.get('/admin', authMiddleware, isAdmin, getAdminWithdrawalRequests);
router.patch('/:id/review', authMiddleware, isAdmin, reviewWithdrawalRequest);

export default router;
