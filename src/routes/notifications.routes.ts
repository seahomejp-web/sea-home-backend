import { Router } from 'express';
import { authMiddleware, isAdmin } from '../middleware/auth';
import {
  getNotifications,
  getNotificationById,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  getNotificationStats
} from '../controllers/notifications.controller';

const router = Router();

// All routes require authentication
router.use(authMiddleware);

// User routes
router.get('/my-notifications', getNotifications);
router.get('/:id', getNotificationById);
router.put('/:id/read', markAsRead);
router.put('/mark-all-read', markAllAsRead);
router.delete('/:id', deleteNotification);

// Admin routes
router.get('/', isAdmin, getNotifications);
router.get('/stats', isAdmin, getNotificationStats);

export default router;
