import { Router } from 'express';
import {
  createAppointment,
  updateMyAppointment,
  deleteAppointment,
  confirmAppointment,
  cancelAppointment,
  getMyAppointments,
  getCompanyAppointments,
  getAllAppointments,
} from '../controllers/appointment.controller';
import { authMiddleware } from '../middleware/auth';

const router = Router();

// user must be logged in for all below
router.use(authMiddleware);

// USER
router.post('/', createAppointment);
router.get('/me', getMyAppointments);
router.put('/:id', updateMyAppointment);

// COMPANY
router.get('/company', getCompanyAppointments);
router.put('/:id/confirm', confirmAppointment);
router.put('/:id/cancel', cancelAppointment);

// ADMIN
router.get('/admin/all', getAllAppointments);
router.delete('/:id', deleteAppointment);

export default router;