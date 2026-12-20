import { getEffectiveCompanyId } from '../middleware/auth';
import { RequestHandler } from 'express';
import Appointment from '../models/appointment.model';
import Apartment from '../models/apartment.model';
import { getSocketIO } from '../utils/socket';

/**
 * USER: create an appointment for a selected apartment
 * Notifies company & admin in real time
 */
export const createAppointment: RequestHandler = async (req, res) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthorized' });

    const { apartmentId, date, time, notes } = req.body;
    const userId = req.user.id;

    // apartment validation
    const apartment = await Apartment.findById(apartmentId).populate('company', 'id email name role');
    if (!apartment || apartment.deletedAt) {
      return res.status(404).json({ message: 'Apartment not found' });
    }

    const appointment = await Appointment.create({
      user: userId,
      apartment: apartment._id,
      date,
      time,
      notes,
      status: 'pending',
    });

    // Real-time notifications
    const io = getSocketIO();
    io.emit('notification', {
      type: 'appointment_created',
      to: ['admin', 'company'],
      companyId: apartment.company,
      userId,
      appointmentId: appointment._id,
      message: `New appointment created for apartment ${apartment._id}`,
    });

    res.status(201).json({ success: true, data: appointment, message: 'Appointment created' });
  } catch (err: any) {
    console.error('createAppointment error:', err.message || err);
    res.status(500).json({ message: 'Failed to create appointment' });
  }
};

/**
 * USER: edit his own appointment (cannot delete)
 * Allow editing only when status = pending (optional rule, enable if you want)
 */
export const updateMyAppointment: RequestHandler = async (req, res) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthorized' });

    const { id } = req.params;
    const userId = req.user.id;

    const appointment = await Appointment.findById(id);
    if (!appointment || appointment.deletedAt)
      return res.status(404).json({ message: 'Appointment not found' });

    if (appointment.user.toString() !== userId) {
      return res.status(403).json({ message: 'You can only edit your own appointment' });
    }

    // Restrict edit if not pending
    if (appointment.status !== 'pending') {
      return res
        .status(400)
        .json({ message: 'You can only edit pending appointments' });
    }

    Object.assign(appointment, req.body);
    await appointment.save();

    res.json({ success: true, data: appointment, message: 'Appointment updated' });
  } catch (err: any) {
    console.error('updateMyAppointment error:', err.message || err);
    res.status(500).json({ message: 'Failed to update appointment' });
  }
};

/**
 * ADMIN/USER: delete appointment (soft delete)
 * Users can delete their own appointments, admins can delete any
 */
export const deleteAppointment: RequestHandler = async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const { id } = req.params;
    const appointment = await Appointment.findById(id);
    if (!appointment || appointment.deletedAt) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    // Check authorization: admin can delete any, users can only delete their own
    if (req.user.role !== 'admin') {
      // For non-admin users, verify ownership
      const appointmentUserId = typeof appointment.user === 'string' 
        ? appointment.user 
        : (appointment.user as any)?._id?.toString() || (appointment.user as any)?.id?.toString();
      
      if (appointmentUserId !== req.user.id) {
        return res.status(403).json({ message: 'Not authorized to delete this appointment' });
      }
    }

    appointment.deletedAt = new Date();
    await appointment.save();

    res.json({ success: true, message: 'Appointment deleted successfully' });
  } catch (err: any) {
    console.error('deleteAppointment error:', err.message || err);
    res.status(500).json({ message: 'Failed to delete appointment' });
  }
};

/**
 * COMPANY: confirm an appointment that belongs to its apartment
 * Notifies the user in real time
 */
export const confirmAppointment: RequestHandler = async (req, res) => {
  try {
    if (!req.user || (req.user.role !== 'company' && req.user.role !== 'company_agent' && req.user.role !== 'admin')) {
      return res.status(403).json({ message: 'Company or Admin access only' });
    }

    const { id } = req.params;
    const appointment = await Appointment.findById(id).populate('apartment user');
    if (!appointment) return res.status(404).json({ message: 'Appointment not found' });

    // If company or company_agent, enforce ownership
    if (req.user.role === 'company' || req.user.role === 'company_agent') {
      const apartment = await Apartment.findById(appointment.apartment);
      if (!apartment || apartment.company.toString() !== getEffectiveCompanyId(req.user)) {
        return res.status(403).json({ message: 'Not authorized to confirm this appointment' });
      }
    }

    appointment.status = 'confirmed';
    await appointment.save();

    // Notify user & admin
    const io = getSocketIO();
    io.emit('notification', {
      type: 'appointment_confirmed',
      to: ['user', 'admin'],
      userId: appointment.user,
      appointmentId: appointment._id,
      message: 'Your appointment has been confirmed',
    });

    res.json({ success: true, data: appointment, message: 'Appointment confirmed' });
  } catch (err: any) {
    console.error('confirmAppointment error:', err.message || err);
    res.status(500).json({ message: 'Failed to confirm appointment' });
  }
};

/**
 * COMPANY/ADMIN/USER: cancel an appointment
 * Users can cancel their own appointments, companies can cancel appointments for their apartments, admins can cancel any
 */
export const cancelAppointment: RequestHandler = async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const { id } = req.params;
    const appointment = await Appointment.findById(id).populate('apartment user');
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    // Check authorization
    if (req.user.role === 'user') {
      // Users can only cancel their own appointments
      const appointmentUserId = typeof appointment.user === 'string' 
        ? appointment.user 
        : (appointment.user as any)?._id?.toString() || (appointment.user as any)?.id?.toString();
      
      if (appointmentUserId !== req.user.id) {
        return res.status(403).json({ message: 'Not authorized to cancel this appointment' });
      }
    } else if (req.user.role === 'company' || req.user.role === 'company_agent') {
      // Companies and sub-agents can cancel appointments for their apartments
      const apartment = await Apartment.findById(appointment.apartment);
      if (!apartment || apartment.company.toString() !== getEffectiveCompanyId(req.user)) {
        return res.status(403).json({ message: 'Not authorized to cancel this appointment' });
      }
    }
    // Admins can cancel any appointment (no additional check needed)

    appointment.status = 'cancelled';
    await appointment.save();

    // Extract userId for notification
    const appointmentUserId = typeof appointment.user === 'string' 
      ? appointment.user 
      : (appointment.user as any)?._id?.toString() || (appointment.user as any)?.id?.toString() || appointment.user;

    const io = getSocketIO();
    io.emit('notification', {
      type: 'appointment_cancelled',
      to: ['user', 'admin'],
      userId: appointmentUserId,
      appointmentId: appointment._id,
      message: 'Your appointment has been cancelled',
    });

    res.json({ success: true, data: appointment, message: 'Appointment cancelled' });
  } catch (err: any) {
    console.error('cancelAppointment error:', err.message || err);
    res.status(500).json({ message: 'Failed to cancel appointment' });
  }
};

/**
 * USER: get his appointments
 */
export const getMyAppointments: RequestHandler = async (req, res) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthorized' });

    const appointments = await Appointment.find({ user: req.user.id })
      .populate('apartment', 'title location company')
      .sort({ createdAt: -1 });

    res.json({ success: true, data: appointments });
  } catch (err: any) {
    console.error('getMyAppointments error:', err.message || err);
    res.status(500).json({ message: 'Failed to fetch appointments' });
  }
};

/**
 * COMPANY: get appointments for apartments owned by the company
 */
export const getCompanyAppointments: RequestHandler = async (req, res) => {
  try {
    if (!req.user || (req.user.role !== 'company' && req.user.role !== 'company_agent')) {
      return res.status(403).json({ message: 'Company access only' });
    }

    const myApartments = await Apartment.find({ company: getEffectiveCompanyId(req.user) }, { _id: 1 });
    const aptIds = myApartments.map((a) => a._id);

    const appointments = await Appointment.find({ apartment: { $in: aptIds } })
      .populate('user', 'name email')
      .populate('apartment', 'title location')
      .sort({ createdAt: -1 });

    res.json({ success: true, data: appointments });
  } catch (err: any) {
    console.error('getCompanyAppointments error:', err.message || err);
    res.status(500).json({ message: 'Failed to fetch appointments' });
  }
};

/**
 * ADMIN: get every appointment
 */
export const getAllAppointments: RequestHandler = async (req, res) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Admin access only' });
    }

    const appointments = await Appointment.find()
      .populate('user', 'name email')
      .populate('apartment', 'title location company')
      .sort({ createdAt: -1 });

    res.json({ success: true, data: appointments });
  } catch (err: any) {
    console.error('getAllAppointments error:', err.message || err);
    res.status(500).json({ message: 'Failed to fetch appointments' });
  }
};