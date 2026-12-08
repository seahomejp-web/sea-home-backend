"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const memory_note_controller_1 = require("../controllers/memory-note.controller");
const router = (0, express_1.Router)();
// All routes require authentication
router.get('/', auth_1.authMiddleware, memory_note_controller_1.getMemoryNotes);
router.post('/', auth_1.authMiddleware, memory_note_controller_1.createMemoryNote);
router.put('/:id', auth_1.authMiddleware, memory_note_controller_1.updateMemoryNote);
router.delete('/:id', auth_1.authMiddleware, memory_note_controller_1.deleteMemoryNote);
exports.default = router;
