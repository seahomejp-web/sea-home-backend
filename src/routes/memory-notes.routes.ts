import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import {
  getMemoryNotes,
  createMemoryNote,
  updateMemoryNote,
  deleteMemoryNote
} from '../controllers/memory-note.controller';

const router = Router();

// All routes require authentication
router.get('/', authMiddleware, getMemoryNotes);
router.post('/', authMiddleware, createMemoryNote);
router.put('/:id', authMiddleware, updateMemoryNote);
router.delete('/:id', authMiddleware, deleteMemoryNote);

export default router;








