import { Router } from 'express';
import { createFeedback, getMyFeedback } from '../controllers/feedback.controller';
import { authMiddleware } from '../middleware/auth';

const router = Router();

router.post('/', authMiddleware, createFeedback);
router.get('/my', authMiddleware, getMyFeedback);

export default router;
