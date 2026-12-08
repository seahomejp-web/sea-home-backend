import { Router } from 'express';
import { authMiddleware, isAdmin } from '../middleware/auth';
import { upload } from '../utils/upload';
import {
  sendCommunication,
  getMyCommunications,
  getCommunications,
  getCommunicationById,
  markAsRead,
  getCommunicationStats,
  getAdminCommunicationStats,
  uploadCommunicationAttachments,
  downloadAttachment
} from '../controllers/communications.controller';

const router = Router();

// All routes require authentication
router.use(authMiddleware);

// User routes
router.post('/upload-attachments', upload.array('files', 10), uploadCommunicationAttachments);
router.get('/download-attachment', downloadAttachment);
router.post('/send', sendCommunication);
router.get('/my-communications', getMyCommunications);
router.get('/:id', getCommunicationById);
router.put('/:id/read', markAsRead);

// Admin routes
router.get('/', isAdmin, getCommunications);
router.get('/stats', isAdmin, getCommunicationStats);
router.get('/admin/stats', isAdmin, getAdminCommunicationStats);

export default router;
