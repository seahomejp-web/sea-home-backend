import { Router } from 'express';
import { authMiddleware, requireCompanyPermission } from '../middleware/auth';
import { createApartmentApplication, getMyApartmentApplications, getApartmentApplicationsByApartment, getAllApartmentApplications, getApartmentApplicationById, updateApartmentApplication, updateApartmentApplicationStatus, updateApartmentApplicationTracking, deleteApartmentApplication, cancelMyApartmentApplication, getCompanyApartmentApplications } from '../controllers/apartment-application.controller';

const router = Router();

router.use(authMiddleware);

router.post('/', createApartmentApplication);
router.get('/me', getMyApartmentApplications);
router.get('/apartment/:apartmentId', getApartmentApplicationsByApartment);
router.get('/company', getCompanyApartmentApplications);
router.get('/', getAllApartmentApplications);
router.get('/:id', getApartmentApplicationById);
router.put('/:id', updateApartmentApplication);
router.put('/:id/status', requireCompanyPermission('appliedProperties'), updateApartmentApplicationStatus);
router.put('/:id/tracking', requireCompanyPermission('appliedProperties'), updateApartmentApplicationTracking);
router.delete('/:id/cancel', cancelMyApartmentApplication);
router.delete('/:id', deleteApartmentApplication);

export default router;
