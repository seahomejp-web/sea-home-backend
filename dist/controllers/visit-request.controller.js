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
exports.deleteVisitRequest = exports.getApartmentVisitRequests = exports.getVisitRequestById = exports.updateVisitRequestStatus = exports.completeVisitRequest = exports.cancelVisitRequest = exports.confirmVisitRequest = exports.getAllVisitRequests = exports.getCompanyVisitRequests = exports.getMyVisitRequests = exports.createVisitRequest = void 0;
const visit_request_model_1 = __importDefault(require("../models/visit-request.model"));
const apartment_model_1 = __importDefault(require("../models/apartment.model"));
const user_model_1 = __importDefault(require("../models/user.model"));
const socket_1 = require("../utils/socket");
/**
 * USER: create a visit request for a selected apartment
 * Notifies company & admin in real time
 */
const createVisitRequest = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        if (!req.user)
            return res.status(401).json({ message: 'Unauthorized' });
        const { apartmentId, apartmentTitle, apartmentLocation, preferredDate, preferredTime, additionalNotes } = req.body;
        const userId = req.user.id;
        console.log('🔍 Creating visit request:', {
            apartmentId,
            apartmentTitle,
            apartmentLocation,
            preferredDate,
            preferredTime,
            userId
        });
        // Validate required fields
        if (!apartmentId || !apartmentTitle || !apartmentLocation || !preferredDate || !preferredTime) {
            return res.status(400).json({
                message: 'Missing required fields',
                required: ['apartmentId', 'apartmentTitle', 'apartmentLocation', 'preferredDate', 'preferredTime']
            });
        }
        // Get user details
        const user = yield user_model_1.default.findById(userId);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        // Apartment validation
        const apartment = yield apartment_model_1.default.findById(apartmentId).populate('company', 'id email name role');
        if (!apartment || apartment.deletedAt) {
            return res.status(404).json({ message: 'Apartment not found' });
        }
        console.log('✅ Apartment found:', {
            id: apartment._id,
            title: apartment.title,
            location: apartment.location,
            propertyAddress: apartment.propertyAddress
        });
        // Create visit request
        const visitRequest = yield visit_request_model_1.default.create({
            apartmentId: apartment._id,
            apartmentTitle,
            apartmentLocation,
            userId: user._id,
            userName: user.name,
            userEmail: user.email,
            userPhone: user.phone || 'N/A',
            preferredDate,
            preferredTime,
            additionalNotes,
            status: 'pending',
            companyId: apartment.company,
            companyName: ((_a = apartment.company) === null || _a === void 0 ? void 0 : _a.name) || 'Unknown Company'
        });
        // Real-time notifications
        const io = (0, socket_1.getSocketIO)();
        io.emit('notification', {
            type: 'visit_request_created',
            to: ['admin', 'company'],
            companyId: apartment.company,
            userId,
            visitRequestId: visitRequest._id,
            message: `New visit request created for apartment ${apartment.title}`,
        });
        res.status(201).json({ success: true, data: visitRequest, message: 'Visit request created successfully' });
    }
    catch (err) {
        console.error('❌ createVisitRequest error:', err.message || err);
        console.error('❌ Error details:', err);
        // Handle specific MongoDB validation errors
        if (err.name === 'ValidationError') {
            const validationErrors = Object.values(err.errors).map((error) => error.message);
            return res.status(400).json({
                message: 'Validation error',
                errors: validationErrors
            });
        }
        // Handle duplicate key errors
        if (err.code === 11000) {
            return res.status(400).json({
                message: 'Duplicate visit request found'
            });
        }
        res.status(500).json({
            message: 'Failed to create visit request',
            error: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
        });
    }
});
exports.createVisitRequest = createVisitRequest;
/**
 * USER: get his own visit requests
 */
const getMyVisitRequests = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        if (!req.user)
            return res.status(401).json({ message: 'Unauthorized' });
        // Filter out soft-deleted visit requests
        const visitRequests = yield visit_request_model_1.default.find({
            userId: req.user.id,
            deletedAt: null
        }).sort({ createdAt: -1 });
        res.json({ success: true, data: visitRequests });
    }
    catch (err) {
        console.error('getMyVisitRequests error:', err.message || err);
        res.status(500).json({ message: 'Failed to fetch visit requests' });
    }
});
exports.getMyVisitRequests = getMyVisitRequests;
/**
 * COMPANY: get visit requests for apartments owned by the company
 */
const getCompanyVisitRequests = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        if (!req.user || req.user.role !== 'company') {
            return res.status(403).json({ message: 'Company access only' });
        }
        const visitRequests = yield visit_request_model_1.default.find({
            companyId: req.user.id
        }).sort({ createdAt: -1 });
        res.json({ success: true, data: visitRequests });
    }
    catch (err) {
        console.error('getCompanyVisitRequests error:', err.message || err);
        res.status(500).json({ message: 'Failed to fetch visit requests' });
    }
});
exports.getCompanyVisitRequests = getCompanyVisitRequests;
/**
 * ADMIN: get all visit requests
 */
const getAllVisitRequests = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        console.log('🔍 getAllVisitRequests called, user:', req.user ? { id: req.user.id, role: req.user.role } : 'no user');
        if (!req.user || req.user.role !== 'admin') {
            console.warn('⚠️ Unauthorized access attempt to getAllVisitRequests');
            return res.status(403).json({ success: false, message: 'Admin access only' });
        }
        // Filter out soft-deleted visit requests
        const visitRequests = yield visit_request_model_1.default.find({ deletedAt: null })
            .sort({ createdAt: -1 })
            .lean();
        console.log(`✅ Found ${visitRequests.length} visit requests`);
        res.json({ success: true, data: visitRequests });
    }
    catch (err) {
        console.error('❌ getAllVisitRequests error:', err.message || err);
        console.error('❌ Error stack:', err.stack);
        res.status(500).json({ success: false, message: 'Failed to fetch visit requests', error: err.message });
    }
});
exports.getAllVisitRequests = getAllVisitRequests;
/**
 * COMPANY/ADMIN: confirm a visit request
 * Notifies the user in real time
 */
const confirmVisitRequest = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        if (!req.user || (req.user.role !== 'company' && req.user.role !== 'admin')) {
            return res.status(403).json({ message: 'Company or Admin access only' });
        }
        const { id } = req.params;
        const visitRequest = yield visit_request_model_1.default.findById(id);
        if (!visitRequest || visitRequest.deletedAt) {
            return res.status(404).json({ message: 'Visit request not found' });
        }
        // If company, enforce ownership
        if (req.user.role === 'company') {
            if (((_a = visitRequest.companyId) === null || _a === void 0 ? void 0 : _a.toString()) !== req.user.id) {
                return res.status(403).json({ message: 'Not authorized to confirm this visit request' });
            }
        }
        visitRequest.status = 'confirmed';
        yield visitRequest.save();
        // Notify user & admin
        const io = (0, socket_1.getSocketIO)();
        io.emit('notification', {
            type: 'visit_request_confirmed',
            to: ['user', 'admin'],
            userId: visitRequest.userId,
            visitRequestId: visitRequest._id,
            message: 'Your visit request has been confirmed',
        });
        res.json({ success: true, data: visitRequest, message: 'Visit request confirmed' });
    }
    catch (err) {
        console.error('confirmVisitRequest error:', err.message || err);
        res.status(500).json({ message: 'Failed to confirm visit request' });
    }
});
exports.confirmVisitRequest = confirmVisitRequest;
/**
 * COMPANY/ADMIN: cancel a visit request
 */
const cancelVisitRequest = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        if (!req.user || (req.user.role !== 'company' && req.user.role !== 'admin')) {
            return res.status(403).json({ message: 'Company or Admin access only' });
        }
        const { id } = req.params;
        const visitRequest = yield visit_request_model_1.default.findById(id);
        if (!visitRequest || visitRequest.deletedAt) {
            return res.status(404).json({ message: 'Visit request not found' });
        }
        // If company, enforce ownership
        if (req.user.role === 'company') {
            if (((_a = visitRequest.companyId) === null || _a === void 0 ? void 0 : _a.toString()) !== req.user.id) {
                return res.status(403).json({ message: 'Not authorized to cancel this visit request' });
            }
        }
        visitRequest.status = 'cancelled';
        yield visitRequest.save();
        // Notify user & admin
        const io = (0, socket_1.getSocketIO)();
        io.emit('notification', {
            type: 'visit_request_cancelled',
            to: ['user', 'admin'],
            userId: visitRequest.userId,
            visitRequestId: visitRequest._id,
            message: 'Your visit request has been cancelled',
        });
        res.json({ success: true, data: visitRequest, message: 'Visit request cancelled' });
    }
    catch (err) {
        console.error('cancelVisitRequest error:', err.message || err);
        res.status(500).json({ message: 'Failed to cancel visit request' });
    }
});
exports.cancelVisitRequest = cancelVisitRequest;
/**
 * COMPANY/ADMIN: mark visit request as completed
 */
const completeVisitRequest = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        if (!req.user || (req.user.role !== 'company' && req.user.role !== 'admin')) {
            return res.status(403).json({ message: 'Company or Admin access only' });
        }
        const { id } = req.params;
        const visitRequest = yield visit_request_model_1.default.findById(id);
        if (!visitRequest || visitRequest.deletedAt) {
            return res.status(404).json({ message: 'Visit request not found' });
        }
        // If company, enforce ownership
        if (req.user.role === 'company') {
            if (((_a = visitRequest.companyId) === null || _a === void 0 ? void 0 : _a.toString()) !== req.user.id) {
                return res.status(403).json({ message: 'Not authorized to complete this visit request' });
            }
        }
        visitRequest.status = 'completed';
        yield visitRequest.save();
        // Notify user & admin
        const io = (0, socket_1.getSocketIO)();
        io.emit('notification', {
            type: 'visit_request_completed',
            to: ['user', 'admin'],
            userId: visitRequest.userId,
            visitRequestId: visitRequest._id,
            message: 'Your visit request has been marked as completed',
        });
        res.json({ success: true, data: visitRequest, message: 'Visit request completed' });
    }
    catch (err) {
        console.error('completeVisitRequest error:', err.message || err);
        res.status(500).json({ message: 'Failed to complete visit request' });
    }
});
exports.completeVisitRequest = completeVisitRequest;
/**
 * Update visit request status (generic method)
 */
const updateVisitRequestStatus = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        if (!req.user || (req.user.role !== 'company' && req.user.role !== 'admin')) {
            return res.status(403).json({ message: 'Company or Admin access only' });
        }
        const { id } = req.params;
        const { status } = req.body;
        if (!['pending', 'confirmed', 'cancelled', 'completed'].includes(status)) {
            return res.status(400).json({ message: 'Invalid status' });
        }
        const visitRequest = yield visit_request_model_1.default.findById(id);
        if (!visitRequest || visitRequest.deletedAt) {
            return res.status(404).json({ message: 'Visit request not found' });
        }
        // If company, enforce ownership
        if (req.user.role === 'company') {
            if (((_a = visitRequest.companyId) === null || _a === void 0 ? void 0 : _a.toString()) !== req.user.id) {
                return res.status(403).json({ message: 'Not authorized to update this visit request' });
            }
        }
        visitRequest.status = status;
        yield visitRequest.save();
        // Notify user & admin
        const io = (0, socket_1.getSocketIO)();
        io.emit('notification', {
            type: 'visit_request_status_updated',
            to: ['user', 'admin'],
            userId: visitRequest.userId,
            visitRequestId: visitRequest._id,
            message: `Your visit request status has been updated to ${status}`,
        });
        res.json({ success: true, data: visitRequest, message: 'Visit request status updated' });
    }
    catch (err) {
        console.error('updateVisitRequestStatus error:', err.message || err);
        res.status(500).json({ message: 'Failed to update visit request status' });
    }
});
exports.updateVisitRequestStatus = updateVisitRequestStatus;
/**
 * Get visit request by ID
 */
const getVisitRequestById = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        if (!req.user)
            return res.status(401).json({ message: 'Unauthorized' });
        const { id } = req.params;
        const visitRequest = yield visit_request_model_1.default.findById(id);
        if (!visitRequest || visitRequest.deletedAt) {
            return res.status(404).json({ message: 'Visit request not found' });
        }
        // Check access permissions
        if (req.user.role === 'user' && visitRequest.userId.toString() !== req.user.id) {
            return res.status(403).json({ message: 'Not authorized to view this visit request' });
        }
        if (req.user.role === 'company' && ((_a = visitRequest.companyId) === null || _a === void 0 ? void 0 : _a.toString()) !== req.user.id) {
            return res.status(403).json({ message: 'Not authorized to view this visit request' });
        }
        res.json({ success: true, data: visitRequest });
    }
    catch (err) {
        console.error('getVisitRequestById error:', err.message || err);
        res.status(500).json({ message: 'Failed to fetch visit request' });
    }
});
exports.getVisitRequestById = getVisitRequestById;
/**
 * Get visit requests for a specific apartment
 */
const getApartmentVisitRequests = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        if (!req.user)
            return res.status(401).json({ message: 'Unauthorized' });
        const { apartmentId } = req.params;
        // Verify apartment exists and user has access
        const apartment = yield apartment_model_1.default.findById(apartmentId);
        if (!apartment || apartment.deletedAt) {
            return res.status(404).json({ message: 'Apartment not found' });
        }
        // Check access permissions
        if (req.user.role === 'user') {
            // Users can only see their own visit requests for this apartment
            const visitRequests = yield visit_request_model_1.default.find({
                apartmentId,
                userId: req.user.id
            }).sort({ createdAt: -1 });
            return res.json({ success: true, data: visitRequests });
        }
        if (req.user.role === 'company') {
            // Companies can only see visit requests for their own apartments
            if (apartment.company.toString() !== req.user.id) {
                return res.status(403).json({ message: 'Not authorized to view visit requests for this apartment' });
            }
            const visitRequests = yield visit_request_model_1.default.find({
                apartmentId
            }).sort({ createdAt: -1 });
            return res.json({ success: true, data: visitRequests });
        }
        if (req.user.role === 'admin') {
            // Admins can see all visit requests
            const visitRequests = yield visit_request_model_1.default.find({
                apartmentId
            }).sort({ createdAt: -1 });
            return res.json({ success: true, data: visitRequests });
        }
        res.status(403).json({ message: 'Access denied' });
    }
    catch (err) {
        console.error('getApartmentVisitRequests error:', err.message || err);
        res.status(500).json({ message: 'Failed to fetch apartment visit requests' });
    }
});
exports.getApartmentVisitRequests = getApartmentVisitRequests;
/**
 * ADMIN/USER: delete visit request (soft delete)
 * Users can delete their own visit requests, admins can delete any
 */
const deleteVisitRequest = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        if (!req.user) {
            return res.status(401).json({ message: 'Authentication required' });
        }
        const { id } = req.params;
        const visitRequest = yield visit_request_model_1.default.findById(id);
        if (!visitRequest || visitRequest.deletedAt) {
            return res.status(404).json({ message: 'Visit request not found' });
        }
        // Check authorization: admin can delete any, users can only delete their own
        if (req.user.role !== 'admin') {
            // For non-admin users, verify ownership
            if (visitRequest.userId.toString() !== req.user.id) {
                return res.status(403).json({ message: 'Not authorized to delete this visit request' });
            }
        }
        visitRequest.deletedAt = new Date();
        yield visitRequest.save();
        res.json({ success: true, message: 'Visit request deleted successfully' });
    }
    catch (err) {
        console.error('deleteVisitRequest error:', err.message || err);
        res.status(500).json({ message: 'Failed to delete visit request' });
    }
});
exports.deleteVisitRequest = deleteVisitRequest;
