import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import { getMyActivityLogs, getCompanyActivityLogs } from '../controllers/activity-log.controller';

const router = Router();

router.use(authMiddleware);

router.get('/me', getMyActivityLogs);
router.get('/company', getCompanyActivityLogs);

export default router;
