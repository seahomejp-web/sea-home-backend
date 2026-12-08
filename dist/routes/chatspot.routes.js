"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const upload_1 = require("../utils/upload");
const chatspot_controller_1 = require("../controllers/chatspot.controller");
const router = (0, express_1.Router)();
// Test route to verify router is working (before auth middleware)
router.get('/test', (req, res) => {
    res.json({ success: true, message: 'ChatSpot routes are working' });
});
// Skip auth middleware for auth routes and test route
router.use((req, res, next) => {
    if (req.path.startsWith('/auth/') || req.path === '/test') {
        return next();
    }
    // Log all requests for debugging
    console.log(`🔍 ChatSpot route: ${req.method} ${req.path}`, {
        headers: req.headers.authorization ? 'Has auth' : 'No auth',
        body: req.body
    });
    (0, auth_1.authMiddleware)(req, res, next);
});
// User routes
router.get('/users', chatspot_controller_1.getUsers);
router.get('/users/profile', chatspot_controller_1.getCurrentUser);
router.put('/users/profile', chatspot_controller_1.updateProfile);
router.put('/users/status', chatspot_controller_1.updateStatus);
// Conversation routes
router.get('/conversations', chatspot_controller_1.getConversations);
// Message routes - POST must come before GET with params to avoid route conflicts
router.post('/messages', (req, res, next) => {
    console.log('✅ POST /messages route matched!', {
        method: req.method,
        path: req.path,
        url: req.url,
        originalUrl: req.originalUrl,
        body: req.body,
        hasAuth: !!req.headers.authorization
    });
    next();
}, chatspot_controller_1.sendMessage);
router.get('/messages/:receiverId', chatspot_controller_1.getMessages);
router.put('/messages/:messageId/read', chatspot_controller_1.markMessageAsRead);
router.put('/messages/:messageId/status', chatspot_controller_1.updateMessageStatus);
router.delete('/messages/:messageId', chatspot_controller_1.deleteMessage);
// File upload route (temporarily bypass auth for testing)
router.post('/upload', upload_1.upload.array('files', 10), (req, res, next) => {
    // Temporarily set a mock user for testing
    req.user = { id: 'test-user-id' };
    next();
}, chatspot_controller_1.uploadFiles);
// File download route (for development fallback)
router.get('/files/:fileId', (req, res) => {
    res.json({
        success: false,
        message: 'File download not implemented in development mode. Configure Azure Storage for production use.'
    });
});
exports.default = router;
