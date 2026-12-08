"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const user_controller_1 = require("../controllers/user.controller");
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
router.get('/', auth_1.authMiddleware, auth_1.isAdminOrAgent, user_controller_1.getUsers);
router.get('/profile', auth_1.authMiddleware, user_controller_1.getUserProfile);
router.get('/agents', user_controller_1.getAgents); // Public endpoint - no auth required
router.get('/search-email', auth_1.authMiddleware, user_controller_1.searchUsersByEmail); // Search users by email for autocomplete
router.get('/find-by-email', auth_1.authMiddleware, user_controller_1.findUserBySeahomeEmail); // Find user by seahomeEmail
router.post('/:id/generate-seahome-credentials', auth_1.authMiddleware, user_controller_1.generateSeaHomeCredentials);
router.post('/check-seahome-email-availability', auth_1.authMiddleware, user_controller_1.checkSeahomeEmailAvailability);
router.put('/:id/change-seahome-email', auth_1.authMiddleware, user_controller_1.changeSeaHomeEmail); // More specific route first
router.put('/:id', auth_1.authMiddleware, auth_1.isAdmin, user_controller_1.updateUser); // Admin: Update user fields
router.delete('/:id', auth_1.authMiddleware, auth_1.isAdmin, user_controller_1.softDeleteUser);
exports.default = router;
