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
import { authMiddleware, isAdmin } from '../middleware/auth';
import { uploadSingle } from '../utils/upload';

const router = Router();

router.post('/request', authMiddleware, requestCompanyRole);
router.get('/my-company', authMiddleware, getMyCompany);
router.put('/my-company', authMiddleware, updateCompany);
router.put('/update', authMiddleware, updateCompany); // Keep for backward compatibility
router.post('/upload-logo', authMiddleware, uploadSingle.single('logo'), uploadCompanyLogo);
router.post('/my-company/emails', authMiddleware, createCompanyEmail);
router.get('/my-company/emails', authMiddleware, getCompanyEmails);

// Public endpoint for approved companies (no auth required)
router.get('/public', getPublicCompanies);

// Admin routes (must be after public routes)
router.get('/', authMiddleware, isAdmin, listCompanies);
router.put('/:id/approve', authMiddleware, isAdmin, approveCompany);
router.put('/:id/reject', authMiddleware, isAdmin, rejectCompany);

export default router;
