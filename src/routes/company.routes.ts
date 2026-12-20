import { Router } from 'express';
import {
  requestCompanyRole,
  approveCompany,
  rejectCompany,
  listCompanies,
  updateCompany,
  getMyCompany,
  createCompanyEmail,
  getCompanyEmails,
  getPublicCompanies,
  uploadCompanyLogo,
} from '../controllers/company.controller';
import {
  listCompanySubAgents,
  createCompanySubAgent,
  updateCompanySubAgent,
  toggleCompanySubAgentStatus,
  resetCompanySubAgentPassword,
  deleteCompanySubAgent,
} from '../controllers/company-agent.controller';
import { authMiddleware, isAdmin, isMainCompanyOwner, requireCompanyPermission } from '../middleware/auth';
import { uploadSingle } from '../utils/upload';

const router = Router();

router.post('/request', authMiddleware, requestCompanyRole);
router.get('/my-company', authMiddleware, getMyCompany);
router.put('/my-company', authMiddleware, requireCompanyPermission('settings'), updateCompany);
router.put('/update', authMiddleware, requireCompanyPermission('settings'), updateCompany); // Keep for backward compatibility
router.post('/upload-logo', authMiddleware, requireCompanyPermission('settings'), uploadSingle.single('logo'), uploadCompanyLogo);
router.post('/my-company/emails', authMiddleware, createCompanyEmail);
router.get('/my-company/emails', authMiddleware, getCompanyEmails);

// Main company owner: manage company sub-agents & their feature permissions
router.get('/agents', authMiddleware, isMainCompanyOwner, listCompanySubAgents);
router.post('/agents', authMiddleware, isMainCompanyOwner, createCompanySubAgent);
router.put('/agents/:id', authMiddleware, isMainCompanyOwner, updateCompanySubAgent);
router.patch('/agents/:id/toggle-status', authMiddleware, isMainCompanyOwner, toggleCompanySubAgentStatus);
router.put('/agents/:id/reset-password', authMiddleware, isMainCompanyOwner, resetCompanySubAgentPassword);
router.delete('/agents/:id', authMiddleware, isMainCompanyOwner, deleteCompanySubAgent);

// Public endpoint for approved companies (no auth required)
router.get('/public', getPublicCompanies);

// Admin routes (must be after public routes)
router.get('/', authMiddleware, isAdmin, listCompanies);
router.put('/:id/approve', authMiddleware, isAdmin, approveCompany);
router.put('/:id/reject', authMiddleware, isAdmin, rejectCompany);

export default router;
