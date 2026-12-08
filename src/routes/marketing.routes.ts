import { Router } from 'express';
import { authMiddleware, requireRole } from '../middleware/auth';
import { listEmails, sendBulkEmail } from '../controllers/marketing.controller';

const router = Router();

router.use(authMiddleware);
router.use(requireRole(['admin', 'marketing']));

// List all emails known to the platform (users + company emails)
router.get('/emails', listEmails);

// Send a bulk marketing email (supports testTo)
router.post('/email/bulk', sendBulkEmail);

export default router;

