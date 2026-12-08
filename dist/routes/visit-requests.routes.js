"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const visit_request_controller_1 = require("../controllers/visit-request.controller");
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
// user must be logged in for all below
router.use(auth_1.authMiddleware);
// USER
router.post('/', visit_request_controller_1.createVisitRequest);
router.get('/me', visit_request_controller_1.getMyVisitRequests);
// COMPANY
router.get('/company', visit_request_controller_1.getCompanyVisitRequests);
// ADMIN
router.get('/admin/all', visit_request_controller_1.getAllVisitRequests);
// APARTMENT SPECIFIC (must come before /:id to avoid route conflicts)
router.get('/apartment/:apartmentId', visit_request_controller_1.getApartmentVisitRequests);
// ID-based routes (must come after more specific routes)
router.get('/:id', visit_request_controller_1.getVisitRequestById);
router.delete('/:id', visit_request_controller_1.deleteVisitRequest);
router.patch('/:id/status', visit_request_controller_1.updateVisitRequestStatus);
router.put('/:id/confirm', visit_request_controller_1.confirmVisitRequest);
router.put('/:id/cancel', visit_request_controller_1.cancelVisitRequest);
router.put('/:id/complete', visit_request_controller_1.completeVisitRequest);
exports.default = router;
