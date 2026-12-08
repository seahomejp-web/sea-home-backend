"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getAllAppointments = exports.getCompanyAppointments = exports.getMyAppointments = exports.cancelAppointment = exports.confirmAppointment = exports.deleteAppointment = exports.updateMyAppointment = exports.createAppointment = void 0;
const appointment_model_1 = __importDefault(require("../models/appointment.model"));
const apartment_model_1 = __importDefault(require("../models/apartment.model"));
const socket_1 = require("../utils/socket");
/**
 * USER: create an appointment for a selected apartment
 * Notifies company & admin in real time
 */
const createAppointment = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        if (!req.user)
            return res.status(401).json({ message: 'Unauthorized' });
        const { apartmentId, date, time, notes } = req.body;
        const userId = req.user.id;
        // apartment validation
        const apartment = yield apartment_model_1.default.findById(apartmentId).populate('company', 'id email name role');
        if (!apartment || apartment.deletedAt) {
            return res.status(404).json({ message: 'Apartment not found' });
        }
        const appointment = yield appointment_model_1.default.create({
            user: userId,
            apartment: apartment._id,
            date,
            time,
            notes,
            status: 'pending',
        });
        // Real-time notifications
        const io = (0, socket_1.getSocketIO)();
        io.emit('notification', {
            type: 'appointment_created',
            to: ['admin', 'company'],
            companyId: apartment.company,
            userId,
            appointmentId: appointment._id,
            message: `New appointment created for apartment ${apartment._id}`,
        });
        res.status(201).json({ success: true, data: appointment, message: 'Appointment created' });
    }
    catch (err) {
        console.error('createAppointment error:', err.message || err);
        res.status(500).json({ message: 'Failed to create appointment' });
    }
});
exports.createAppointment = createAppointment;
/**
 * USER: edit his own appointment (cannot delete)
 * Allow editing only when status = pending (optional rule, enable if you want)
 */
const updateMyAppointment = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        if (!req.user)
            return res.status(401).json({ message: 'Unauthorized' });
        const { id } = req.params;
        const userId = req.user.id;
        const appointment = yield appointment_model_1.default.findById(id);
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
        yield appointment.save();
        res.json({ success: true, data: appointment, message: 'Appointment updated' });
    }
    catch (err) {
        console.error('updateMyAppointment error:', err.message || err);
        res.status(500).json({ message: 'Failed to update appointment' });
    }
});
exports.updateMyAppointment = updateMyAppointment;
/**
 * ADMIN/USER: delete appointment (soft delete)
 * Users can delete their own appointments, admins can delete any
 */
const deleteAppointment = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c, _d;
    try {
        if (!req.user) {
            return res.status(401).json({ message: 'Authentication required' });
        }
        const { id } = req.params;
        const appointment = yield appointment_model_1.default.findById(id);
        if (!appointment || appointment.deletedAt) {
            return res.status(404).json({ message: 'Appointment not found' });
        }
        // Check authorization: admin can delete any, users can only delete their own
        if (req.user.role !== 'admin') {
            // For non-admin users, verify ownership
            const appointmentUserId = typeof appointment.user === 'string'
                ? appointment.user
                : ((_b = (_a = appointment.user) === null || _a === void 0 ? void 0 : _a._id) === null || _b === void 0 ? void 0 : _b.toString()) || ((_d = (_c = appointment.user) === null || _c === void 0 ? void 0 : _c.id) === null || _d === void 0 ? void 0 : _d.toString());
            if (appointmentUserId !== req.user.id) {
                return res.status(403).json({ message: 'Not authorized to delete this appointment' });
            }
        }
        appointment.deletedAt = new Date();
        yield appointment.save();
        res.json({ success: true, message: 'Appointment deleted successfully' });
    }
    catch (err) {
        console.error('deleteAppointment error:', err.message || err);
        res.status(500).json({ message: 'Failed to delete appointment' });
    }
});
exports.deleteAppointment = deleteAppointment;
/**
 * COMPANY: confirm an appointment that belongs to its apartment
 * Notifies the user in real time
 */
const confirmAppointment = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        if (!req.user || (req.user.role !== 'company' && req.user.role !== 'admin')) {
            return res.status(403).json({ message: 'Company or Admin access only' });
        }
        const { id } = req.params;
        const appointment = yield appointment_model_1.default.findById(id).populate('apartment user');
        if (!appointment)
            return res.status(404).json({ message: 'Appointment not found' });
        // If company, enforce ownership
        if (req.user.role === 'company') {
            const apartment = yield apartment_model_1.default.findById(appointment.apartment);
            if (!apartment || apartment.company.toString() !== req.user.id) {
                return res.status(403).json({ message: 'Not authorized to confirm this appointment' });
            }
        }
        appointment.status = 'confirmed';
        yield appointment.save();
        // Notify user & admin
        const io = (0, socket_1.getSocketIO)();
        io.emit('notification', {
            type: 'appointment_confirmed',
            to: ['user', 'admin'],
            userId: appointment.user,
            appointmentId: appointment._id,
            message: 'Your appointment has been confirmed',
        });
        res.json({ success: true, data: appointment, message: 'Appointment confirmed' });
    }
    catch (err) {
        console.error('confirmAppointment error:', err.message || err);
        res.status(500).json({ message: 'Failed to confirm appointment' });
    }
});
exports.confirmAppointment = confirmAppointment;
/**
 * COMPANY/ADMIN/USER: cancel an appointment
 * Users can cancel their own appointments, companies can cancel appointments for their apartments, admins can cancel any
 */
const cancelAppointment = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c, _d, _e, _f, _g, _h;
    try {
        if (!req.user) {
            return res.status(401).json({ message: 'Authentication required' });
        }
        const { id } = req.params;
        const appointment = yield appointment_model_1.default.findById(id).populate('apartment user');
        if (!appointment) {
            return res.status(404).json({ message: 'Appointment not found' });
        }
        // Check authorization
        if (req.user.role === 'user') {
            // Users can only cancel their own appointments
            const appointmentUserId = typeof appointment.user === 'string'
                ? appointment.user
                : ((_b = (_a = appointment.user) === null || _a === void 0 ? void 0 : _a._id) === null || _b === void 0 ? void 0 : _b.toString()) || ((_d = (_c = appointment.user) === null || _c === void 0 ? void 0 : _c.id) === null || _d === void 0 ? void 0 : _d.toString());
            if (appointmentUserId !== req.user.id) {
                return res.status(403).json({ message: 'Not authorized to cancel this appointment' });
            }
        }
        else if (req.user.role === 'company') {
            // Companies can cancel appointments for their apartments
            const apartment = yield apartment_model_1.default.findById(appointment.apartment);
            if (!apartment || apartment.company.toString() !== req.user.id) {
                return res.status(403).json({ message: 'Not authorized to cancel this appointment' });
            }
        }
        // Admins can cancel any appointment (no additional check needed)
        appointment.status = 'cancelled';
        yield appointment.save();
        // Extract userId for notification
        const appointmentUserId = typeof appointment.user === 'string'
            ? appointment.user
            : ((_f = (_e = appointment.user) === null || _e === void 0 ? void 0 : _e._id) === null || _f === void 0 ? void 0 : _f.toString()) || ((_h = (_g = appointment.user) === null || _g === void 0 ? void 0 : _g.id) === null || _h === void 0 ? void 0 : _h.toString()) || appointment.user;
        const io = (0, socket_1.getSocketIO)();
        io.emit('notification', {
            type: 'appointment_cancelled',
            to: ['user', 'admin'],
            userId: appointmentUserId,
            appointmentId: appointment._id,
            message: 'Your appointment has been cancelled',
        });
        res.json({ success: true, data: appointment, message: 'Appointment cancelled' });
    }
    catch (err) {
        console.error('cancelAppointment error:', err.message || err);
        res.status(500).json({ message: 'Failed to cancel appointment' });
    }
});
exports.cancelAppointment = cancelAppointment;
/**
 * USER: get his appointments
 */
const getMyAppointments = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        if (!req.user)
            return res.status(401).json({ message: 'Unauthorized' });
        const appointments = yield appointment_model_1.default.find({ user: req.user.id })
            .populate('apartment', 'title location company')
            .sort({ createdAt: -1 });
        res.json({ success: true, data: appointments });
    }
    catch (err) {
        console.error('getMyAppointments error:', err.message || err);
        res.status(500).json({ message: 'Failed to fetch appointments' });
    }
});
exports.getMyAppointments = getMyAppointments;
/**
 * COMPANY: get appointments for apartments owned by the company
 */
const getCompanyAppointments = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        if (!req.user || req.user.role !== 'company') {
            return res.status(403).json({ message: 'Company access only' });
        }
        const myApartments = yield apartment_model_1.default.find({ company: req.user.id }, { _id: 1 });
        const aptIds = myApartments.map((a) => a._id);
        const appointments = yield appointment_model_1.default.find({ apartment: { $in: aptIds } })
            .populate('user', 'name email')
            .populate('apartment', 'title location')
            .sort({ createdAt: -1 });
        res.json({ success: true, data: appointments });
    }
    catch (err) {
        console.error('getCompanyAppointments error:', err.message || err);
        res.status(500).json({ message: 'Failed to fetch appointments' });
    }
});
exports.getCompanyAppointments = getCompanyAppointments;
/**
 * ADMIN: get every appointment
 */
const getAllAppointments = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        if (!req.user || req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Admin access only' });
        }
        const appointments = yield appointment_model_1.default.find()
            .populate('user', 'name email')
            .populate('apartment', 'title location company')
            .sort({ createdAt: -1 });
        res.json({ success: true, data: appointments });
    }
    catch (err) {
        console.error('getAllAppointments error:', err.message || err);
        res.status(500).json({ message: 'Failed to fetch appointments' });
    }
});
exports.getAllAppointments = getAllAppointments;
