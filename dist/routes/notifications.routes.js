"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const notifications_controller_1 = require("../controllers/notifications.controller");
const router = (0, express_1.Router)();
// All routes require authentication
router.use(auth_1.authMiddleware);
// User routes
router.get('/my-notifications', notifications_controller_1.getNotifications);
router.get('/:id', notifications_controller_1.getNotificationById);
router.put('/:id/read', notifications_controller_1.markAsRead);
router.put('/mark-all-read', notifications_controller_1.markAllAsRead);
router.delete('/:id', notifications_controller_1.deleteNotification);
// Admin routes
router.get('/', auth_1.isAdmin, notifications_controller_1.getNotifications);
router.get('/stats', auth_1.isAdmin, notifications_controller_1.getNotificationStats);
exports.default = router;
