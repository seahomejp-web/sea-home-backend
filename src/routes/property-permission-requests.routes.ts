import express from 'express';
import { authMiddleware } from '../middleware/auth';
import {
  createPermissionRequest,
  getCompanyPermissionRequests,
  decidePermissionRequest,
  deletePermissionRequest,
} from '../controllers/property-permission-request.controller';

const router = express.Router();

router.get('/', authMiddleware, getCompanyPermissionRequests);
router.post('/', authMiddleware, createPermissionRequest);
router.patch('/:id/decide', authMiddleware, decidePermissionRequest);
router.delete('/:id', authMiddleware, deletePermissionRequest);

export default router;
