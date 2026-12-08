import { Router } from 'express';
import { approveCompanyRole, updateUserRole, permanentlyDeleteUser } from '../controllers/admin.controller';
import { authMiddleware, isAdmin } from '../middleware/auth';

const router = Router();

router.put('/approve-company/:userId', authMiddleware, isAdmin, approveCompanyRole);
router.put('/update-user-role/:userId', authMiddleware, isAdmin, updateUserRole);
router.delete('/permanently-delete-user/:userId', authMiddleware, isAdmin, permanentlyDeleteUser);

export default router;