"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const appointment_controller_1 = require("../controllers/appointment.controller");
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
// user must be logged in for all below
router.use(auth_1.authMiddleware);
// USER
router.post('/', appointment_controller_1.createAppointment);
router.get('/me', appointment_controller_1.getMyAppointments);
router.put('/:id', appointment_controller_1.updateMyAppointment);
// COMPANY
router.get('/company', appointment_controller_1.getCompanyAppointments);
router.put('/:id/confirm', appointment_controller_1.confirmAppointment);
router.put('/:id/cancel', appointment_controller_1.cancelAppointment);
// ADMIN
router.get('/admin/all', appointment_controller_1.getAllAppointments);
router.delete('/:id', appointment_controller_1.deleteAppointment);
exports.default = router;
