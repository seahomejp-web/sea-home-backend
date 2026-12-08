"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const marketing_controller_1 = require("../controllers/marketing.controller");
const router = (0, express_1.Router)();
router.use(auth_1.authMiddleware);
router.use((0, auth_1.requireRole)(['admin', 'marketing']));
// List all emails known to the platform (users + company emails)
router.get('/emails', marketing_controller_1.listEmails);
// Send a bulk marketing email (supports testTo)
router.post('/email/bulk', marketing_controller_1.sendBulkEmail);
exports.default = router;
