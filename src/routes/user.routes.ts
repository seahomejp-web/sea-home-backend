import { Router } from 'express';
import { softDeleteUser, getUsers, getUserProfile, getAgents, generateSeaHomeCredentials, changeSeaHomeEmail, checkSeahomeEmailAvailability, findUserBySeahomeEmail, searchUsersByEmail, updateUser } from '../controllers/user.controller';
import { authMiddleware, isAdmin, isAdminOrAgent } from '../middleware/auth';

const router = Router();

router.get('/', authMiddleware, isAdminOrAgent, getUsers);
router.get('/profile', authMiddleware, getUserProfile);
router.get('/agents', getAgents); // Public endpoint - no auth required
router.get('/search-email', authMiddleware, searchUsersByEmail); // Search users by email for autocomplete
router.get('/find-by-email', authMiddleware, findUserBySeahomeEmail); // Find user by seahomeEmail
router.post('/:id/generate-seahome-credentials', authMiddleware, generateSeaHomeCredentials);
router.post('/check-seahome-email-availability', authMiddleware, checkSeahomeEmailAvailability);
router.put('/:id/change-seahome-email', authMiddleware, changeSeaHomeEmail); // More specific route first
router.put('/:id', authMiddleware, isAdmin, updateUser); // Admin: Update user fields
router.delete('/:id', authMiddleware, isAdmin, softDeleteUser);

export default router;
