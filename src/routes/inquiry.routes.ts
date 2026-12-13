import { Router } from 'express';
import {
  createInquiry,
  getAllInquiries,
  getMyInquiries,
  getCompanyInquiries,
  replyToInquiry,
  updateInquiryStatus,
  deleteInquiry,
  getInquiryAnalytics
} from '../controllers/inquiry.controller';
import { authMiddleware } from '../middleware/auth';

const router = Router();

router.use(authMiddleware);

// User
router.post('/', createInquiry);
router.get('/me', getMyInquiries);

// Company
router.get('/company', getCompanyInquiries);
router.post('/:id/reply', replyToInquiry);
router.put('/:id/status', updateInquiryStatus);

// Admin
router.get('/admin/all', getAllInquiries);
router.get('/analytics', getInquiryAnalytics);
router.delete('/:id', deleteInquiry);

export default router;
