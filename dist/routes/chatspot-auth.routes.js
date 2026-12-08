"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const chatspot_auth_controller_1 = require("../controllers/chatspot-auth.controller");
const router = (0, express_1.Router)();
// Public routes (no authentication required)
router.get('/test', (req, res) => {
    res.json({ success: true, message: 'ChatSpot auth test route working' });
});
router.post('/login-main', chatspot_auth_controller_1.loginWithMainCredentials);
router.post('/login', chatspot_auth_controller_1.login);
router.post('/register', chatspot_auth_controller_1.register);
// Protected routes (authentication required)
router.use(auth_1.authMiddleware);
router.post('/logout', chatspot_auth_controller_1.logout);
router.get('/profile', chatspot_auth_controller_1.getProfile);
exports.default = router;
