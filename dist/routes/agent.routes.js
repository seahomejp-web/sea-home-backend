"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const agent_controller_1 = require("../controllers/agent.controller");
const agent_task_controller_1 = require("../controllers/agent-task.controller");
const agent_stats_controller_1 = require("../controllers/agent-stats.controller");
const communications_controller_1 = require("../controllers/communications.controller");
const upload_1 = require("../utils/upload");
const router = (0, express_1.Router)();
// Agent authentication routes (no auth required)
router.post('/auth/register', agent_controller_1.agentRegister);
router.post('/auth/login', agent_controller_1.agentLogin);
// Agent profile routes (auth required)
// Note: More specific routes should come before less specific ones
router.post('/profile/avatar', auth_1.authMiddleware, (req, res, next) => {
    upload_1.uploadSingle.single('avatar')(req, res, (err) => {
        if (err) {
            console.error('Multer error:', err);
            return res.status(400).json({
                success: false,
                message: err.message || 'File upload error',
                code: err.code
            });
        }
        next();
    });
}, agent_controller_1.uploadAgentAvatar);
// Profile routes - support both /profile and /auth/profile for compatibility
router.get('/auth/profile', auth_1.authMiddleware, agent_controller_1.getAgentProfile);
router.put('/auth/profile', auth_1.authMiddleware, agent_controller_1.updateAgentProfile);
router.get('/profile', auth_1.authMiddleware, agent_controller_1.getAgentProfile);
router.put('/profile', auth_1.authMiddleware, agent_controller_1.updateAgentProfile);
// Agent client management routes (auth required)
// Note: More specific routes should come before parameterized routes
router.get('/clients', auth_1.authMiddleware, agent_controller_1.getAgentClients);
router.post('/clients/create-account', auth_1.authMiddleware, agent_controller_1.createClientAccount);
router.put('/clients/:clientId/status', auth_1.authMiddleware, agent_controller_1.updateClientStatus);
router.delete('/clients/remove/:clientId', auth_1.authMiddleware, agent_controller_1.removeClient);
router.get('/property-requests', auth_1.authMiddleware, agent_controller_1.getAgentPropertyRequests);
router.delete('/property-requests/:requestId', auth_1.authMiddleware, agent_controller_1.deleteAgentPropertyRequest);
// Agent stats route (auth required)
router.get('/stats', auth_1.authMiddleware, agent_stats_controller_1.getAgentStats);
// Agent communications route (auth required)
router.get('/communications', auth_1.authMiddleware, communications_controller_1.getMyCommunications);
// Agent tasks routes (auth required)
router.get('/tasks', auth_1.authMiddleware, agent_task_controller_1.getAgentTasks);
router.post('/tasks', auth_1.authMiddleware, agent_task_controller_1.createAgentTask);
router.put('/tasks/:id', auth_1.authMiddleware, agent_task_controller_1.updateAgentTask);
router.delete('/tasks/:id', auth_1.authMiddleware, agent_task_controller_1.deleteAgentTask);
// Admin management routes (auth required)
router.get('/admin/all', auth_1.authMiddleware, auth_1.isAdmin, agent_controller_1.getAllAgents);
router.get('/admin/clients/:agentId', auth_1.authMiddleware, auth_1.isAdmin, agent_controller_1.getClientsByAgentId);
router.put('/admin/approve/:agentId', auth_1.authMiddleware, auth_1.isAdmin, agent_controller_1.approveAgent);
router.put('/admin/deactivate/:agentId', auth_1.authMiddleware, auth_1.isAdmin, agent_controller_1.deactivateAgent);
exports.default = router;
