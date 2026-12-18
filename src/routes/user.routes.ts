import { Router } from 'express';
import { softDeleteUser, getUsers, getUserProfile, updateOwnUserProfile, getAgents, generateSeaHomeCredentials, changeSeaHomeEmail, checkSeahomeEmailAvailability, findUserBySeahomeEmail, searchUsersByEmail, updateUser, changePassword, uploadUserAvatar, searchCustomers } from '../controllers/user.controller';
import { authMiddleware, isAdmin, isAdminOrAgent } from '../middleware/auth';
import { uploadSingle } from '../utils/upload';

const router = Router();

router.get('/', authMiddleware, isAdminOrAgent, getUsers);
router.get('/customers', authMiddleware, searchCustomers);
router.get('/profile', authMiddleware, getUserProfile);
router.put('/profile', authMiddleware, updateOwnUserProfile);
router.post('/change-password', authMiddleware, changePassword);
router.post('/:id/upload-avatar', authMiddleware, (req, res, next) => {
  uploadSingle.single('avatar')(req, res, (error) => {
    if (error) {
      return res.status(400).json({ success: false, message: error.message || 'File upload failed' });
    }
    next();
  });
}, uploadUserAvatar);
router.get('/agents', getAgents); // Public endpoint - no auth required
router.get('/search-email', authMiddleware, searchUsersByEmail); // Search users by email for autocomplete
router.get('/find-by-email', authMiddleware, findUserBySeahomeEmail); // Find user by seahomeEmail
router.post('/:id/generate-seahome-credentials', authMiddleware, generateSeaHomeCredentials);
router.post('/check-seahome-email-availability', authMiddleware, checkSeahomeEmailAvailability);
router.put('/:id/change-seahome-email', authMiddleware, changeSeaHomeEmail); // More specific route first
router.put('/:id', authMiddleware, isAdmin, updateUser); // Admin: Update user fields
router.delete('/:id', authMiddleware, isAdmin, softDeleteUser);

export default router;
