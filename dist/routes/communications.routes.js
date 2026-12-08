"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const upload_1 = require("../utils/upload");
const communications_controller_1 = require("../controllers/communications.controller");
const router = (0, express_1.Router)();
// All routes require authentication
router.use(auth_1.authMiddleware);
// User routes
router.post('/upload-attachments', upload_1.upload.array('files', 10), communications_controller_1.uploadCommunicationAttachments);
router.get('/download-attachment', communications_controller_1.downloadAttachment);
router.post('/send', communications_controller_1.sendCommunication);
router.get('/my-communications', communications_controller_1.getMyCommunications);
router.get('/:id', communications_controller_1.getCommunicationById);
router.put('/:id/read', communications_controller_1.markAsRead);
// Admin routes
router.get('/', auth_1.isAdmin, communications_controller_1.getCommunications);
router.get('/stats', auth_1.isAdmin, communications_controller_1.getCommunicationStats);
router.get('/admin/stats', auth_1.isAdmin, communications_controller_1.getAdminCommunicationStats);
exports.default = router;
