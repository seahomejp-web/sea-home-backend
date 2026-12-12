import { Router } from 'express';
import { authMiddleware, isAdmin } from '../middleware/auth';
import { 
  agentRegister, 
  agentLogin, 
  getAgentProfile, 
  updateAgentProfile,
  uploadAgentAvatar,
  getAgentPreferences,
  updateAgentPreferences,
  getAllAgents,
  approveAgent,
  deactivateAgent,
  createClientAccount,
  getAgentClients,
  removeClient,
  updateClientStatus,
  getAgentPropertyRequests,
  deleteAgentPropertyRequest,
  getClientsByAgentId
} from '../controllers/agent.controller';
import {
  getAgentTasks,
  createAgentTask,
  updateAgentTask,
  deleteAgentTask
} from '../controllers/agent-task.controller';
import { getAgentStats } from '../controllers/agent-stats.controller';
import { getMyCommunications } from '../controllers/communications.controller';
import { uploadSingle } from '../utils/upload';

const router = Router();

// Agent authentication routes (no auth required)
router.post('/auth/register', agentRegister);
router.post('/auth/login', agentLogin);

// Agent profile routes (auth required)
// Note: More specific routes should come before less specific ones
router.post('/profile/avatar', authMiddleware, (req, res, next) => {
  uploadSingle.single('avatar')(req, res, (err) => {
    if (err) {
      console.error('Multer error:', err);
      return res.status(400).json({
        success: false,
        message: err.message || 'File upload error',
        code: (err as any).code
      });
    }
    next();
  });
}, uploadAgentAvatar);
// Profile routes - support both /profile and /auth/profile for compatibility
router.get('/auth/profile', authMiddleware, getAgentProfile);
router.put('/auth/profile', authMiddleware, updateAgentProfile);
router.get('/profile', authMiddleware, getAgentProfile);
router.put('/profile', authMiddleware, updateAgentProfile);
router.get('/preferences', authMiddleware, getAgentPreferences);
router.put('/preferences', authMiddleware, updateAgentPreferences);

// Agent client management routes (auth required)
// Note: More specific routes should come before parameterized routes
router.get('/clients', authMiddleware, getAgentClients);
router.post('/clients/create-account', authMiddleware, createClientAccount);
router.put('/clients/:clientId/status', authMiddleware, updateClientStatus);
router.delete('/clients/remove/:clientId', authMiddleware, removeClient);
router.get('/property-requests', authMiddleware, getAgentPropertyRequests);
router.delete('/property-requests/:requestId', authMiddleware, deleteAgentPropertyRequest);

// Agent stats route (auth required)
router.get('/stats', authMiddleware, getAgentStats);

// Agent communications route (auth required)
router.get('/communications', authMiddleware, getMyCommunications);

// Agent tasks routes (auth required)
router.get('/tasks', authMiddleware, getAgentTasks);
router.post('/tasks', authMiddleware, createAgentTask);
router.put('/tasks/:id', authMiddleware, updateAgentTask);
router.delete('/tasks/:id', authMiddleware, deleteAgentTask);

// Admin management routes (auth required)
router.get('/admin/all', authMiddleware, isAdmin, getAllAgents);
router.get('/admin/clients/:agentId', authMiddleware, isAdmin, getClientsByAgentId);
router.put('/admin/approve/:agentId', authMiddleware, isAdmin, approveAgent);
router.put('/admin/deactivate/:agentId', authMiddleware, isAdmin, deactivateAgent);

export default router;
