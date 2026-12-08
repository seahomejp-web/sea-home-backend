import { Router } from 'express';
import { authMiddleware, isAdmin } from '../middleware/auth';
import {
  getUserPayments,
  sendPaymentDetails,
  getAllPayments,
  updatePaymentStatus
} from '../controllers/payment.controller';

const router = Router();

// User routes
router.get('/my-payments', authMiddleware, getUserPayments);
router.put('/:paymentId/status', authMiddleware, updatePaymentStatus);

// Admin routes
router.post('/send', authMiddleware, isAdmin, sendPaymentDetails);
router.get('/all', authMiddleware, isAdmin, getAllPayments);

export default router;












