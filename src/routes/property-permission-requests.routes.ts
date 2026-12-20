import express from 'express';
import { authMiddleware, requireCompanyPermission } from '../middleware/auth';
import {
  createPermissionRequest,
  getCompanyPermissionRequests,
  decidePermissionRequest,
  deletePermissionRequest,
} from '../controllers/property-permission-request.controller';

const router = express.Router();

router.get('/', authMiddleware, requireCompanyPermission('properties'), getCompanyPermissionRequests);
router.post('/', authMiddleware, requireCompanyPermission('properties'), createPermissionRequest);
router.patch('/:id/decide', authMiddleware, requireCompanyPermission('properties'), decidePermissionRequest);
router.delete('/:id', authMiddleware, requireCompanyPermission('properties'), deletePermissionRequest);

export default router;
