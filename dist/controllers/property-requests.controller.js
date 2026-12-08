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
exports.updateRequestStatus = exports.assignAgentToRequest = exports.getPropertyRequestStats = exports.getPropertyRequestsByUser = exports.deletePropertyRequest = exports.updatePropertyRequest = exports.getPropertyRequestById = exports.getPropertyRequests = exports.createPropertyRequest = void 0;
const property_request_model_1 = __importDefault(require("../models/property-request.model"));
const user_model_1 = __importDefault(require("../models/user.model"));
const notification_model_1 = __importDefault(require("../models/notification.model"));
const socket_1 = require("../utils/socket");
const getPagination = (page = 1, limit = 10) => {
    const skip = (page - 1) * limit;
    return { page, limit, skip };
};
// Create Property Request (Public)
const createPropertyRequest = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    try {
        const propertyRequest = yield property_request_model_1.default.create(req.body);
        // Create notifications for all admin users
        try {
            const adminUsers = yield user_model_1.default.find({ role: 'admin' });
            const notificationPromises = adminUsers.map(admin => {
                var _a, _b;
                return notification_model_1.default.create({
                    userId: admin._id,
                    title: 'New Property Request',
                    message: `${propertyRequest.customerName || 'A user'} submitted a new property request${((_a = propertyRequest.location) === null || _a === void 0 ? void 0 : _a.city) ? ` in ${propertyRequest.location.city}` : ''}`,
                    type: 'property_request',
                    category: 'property_request',
                    priority: 'medium',
                    status: 'unread',
                    relatedRequestId: propertyRequest._id,
                    metadata: {
                        requestId: String(propertyRequest._id),
                        customerName: propertyRequest.customerName,
                        propertyType: propertyRequest.propertyType,
                        city: (_b = propertyRequest.location) === null || _b === void 0 ? void 0 : _b.city,
                        source: 'regular'
                    }
                });
            });
            yield Promise.all(notificationPromises);
            console.log(`✅ Created ${adminUsers.length} notifications for admins`);
        }
        catch (notifError) {
            console.error('⚠️ Error creating notifications:', notifError);
            // Don't fail the request if notification creation fails
        }
        // Real-time notifications
        try {
            const io = (0, socket_1.getSocketIO)();
            const adminRoom = 'role_admin';
            io.to(adminRoom).emit('notification', {
                type: 'property_request_created',
                requestId: String(propertyRequest._id),
                customerName: propertyRequest.customerName,
                city: (_a = propertyRequest.location) === null || _a === void 0 ? void 0 : _a.city,
                message: `New property request from ${propertyRequest.customerName || 'User'}${((_b = propertyRequest.location) === null || _b === void 0 ? void 0 : _b.city) ? ` in ${propertyRequest.location.city}` : ''}`,
                timestamp: new Date().toISOString()
            });
            console.log('✅ Emitted Socket.IO notification for property request');
        }
        catch (socketError) {
            console.error('⚠️ Error emitting Socket.IO notification:', socketError);
            // Don't fail the request if Socket.IO fails
        }
        res.status(201).json({
            success: true,
            data: propertyRequest,
            message: 'Property request created successfully'
        });
    }
    catch (err) {
        console.error('createPropertyRequest error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to create property request',
            error: err.message
        });
    }
});
exports.createPropertyRequest = createPropertyRequest;
// Get All Property Requests (Admin)
const getPropertyRequests = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { page = 1, limit = 10, status, priority, assignedAgent } = req.query;
        const { skip } = getPagination(Number(page), Number(limit));
        const filter = {};
        if (status)
            filter.status = status;
        if (priority)
            filter.priority = priority;
        if (assignedAgent)
            filter.assignedAgent = assignedAgent;
        const propertyRequests = yield property_request_model_1.default.find(filter)
            .populate('assignedAgent', 'name email')
            .populate('assignedCompany', 'name email')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(Number(limit));
        const total = yield property_request_model_1.default.countDocuments(filter);
        res.json({
            success: true,
            data: propertyRequests,
            pagination: {
                page: Number(page),
                limit: Number(limit),
                total,
                pages: Math.ceil(total / Number(limit))
            }
        });
    }
    catch (err) {
        console.error('getPropertyRequests error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch property requests',
            error: err.message
        });
    }
});
exports.getPropertyRequests = getPropertyRequests;
// Get Property Request by ID
const getPropertyRequestById = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const propertyRequest = yield property_request_model_1.default.findById(id)
            .populate('assignedAgent', 'name email')
            .populate('assignedCompany', 'name email');
        if (!propertyRequest) {
            return res.status(404).json({
                success: false,
                message: 'Property request not found'
            });
        }
        res.json({
            success: true,
            data: propertyRequest
        });
    }
    catch (err) {
        console.error('getPropertyRequestById error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch property request',
            error: err.message
        });
    }
});
exports.getPropertyRequestById = getPropertyRequestById;
// Update Property Request
const updatePropertyRequest = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const propertyRequest = yield property_request_model_1.default.findByIdAndUpdate(id, req.body, { new: true, runValidators: true }).populate('assignedAgent', 'name email')
            .populate('assignedCompany', 'name email');
        if (!propertyRequest) {
            return res.status(404).json({
                success: false,
                message: 'Property request not found'
            });
        }
        res.json({
            success: true,
            data: propertyRequest,
            message: 'Property request updated successfully'
        });
    }
    catch (err) {
        console.error('updatePropertyRequest error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to update property request',
            error: err.message
        });
    }
});
exports.updatePropertyRequest = updatePropertyRequest;
// Delete Property Request
const deletePropertyRequest = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const propertyRequest = yield property_request_model_1.default.findByIdAndDelete(id);
        if (!propertyRequest) {
            return res.status(404).json({
                success: false,
                message: 'Property request not found'
            });
        }
        res.json({
            success: true,
            message: 'Property request deleted successfully'
        });
    }
    catch (err) {
        console.error('deletePropertyRequest error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to delete property request',
            error: err.message
        });
    }
});
exports.deletePropertyRequest = deletePropertyRequest;
// Get Property Requests by User (by email and customerId)
const getPropertyRequestsByUser = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c;
    try {
        const { page = 1, limit = 10 } = req.query;
        const { skip } = getPagination(Number(page), Number(limit));
        // Handle different token formats (id, userId, _id)
        const userId = ((_a = req.user) === null || _a === void 0 ? void 0 : _a.id) || ((_b = req.user) === null || _b === void 0 ? void 0 : _b.userId) || ((_c = req.user) === null || _c === void 0 ? void 0 : _c._id);
        if (!userId) {
            return res.status(401).json({
                success: false,
                message: 'User not authenticated'
            });
        }
        // Get user's email and ID from the authenticated user
        const user = yield user_model_1.default.findById(userId);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }
        // Filter by both customerId and customerEmail to ensure we only get this user's requests
        const filter = {
            $or: [
                { customerId: userId },
                { customerEmail: user.email }
            ]
        };
        console.log('🔍 Filtering property requests for user:', {
            userId: userId.toString(),
            userEmail: user.email,
            filter
        });
        const propertyRequests = yield property_request_model_1.default.find(filter)
            .populate('assignedAgent', 'name email')
            .populate('assignedCompany', 'name email')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(Number(limit));
        const total = yield property_request_model_1.default.countDocuments(filter);
        console.log(`✅ Found ${propertyRequests.length} property requests for user ${userId.toString()}`);
        res.json({
            success: true,
            data: propertyRequests,
            pagination: {
                page: Number(page),
                limit: Number(limit),
                total,
                pages: Math.ceil(total / Number(limit))
            }
        });
    }
    catch (err) {
        console.error('getPropertyRequestsByUser error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch user property requests',
            error: err.message
        });
    }
});
exports.getPropertyRequestsByUser = getPropertyRequestsByUser;
// Get Property Request Stats
const getPropertyRequestStats = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        if (!req.user || (req.user.role !== 'admin' && req.user.role !== 'marketing')) {
            return res.status(403).json({
                success: false,
                message: 'Admin or Marketing access only'
            });
        }
        const totalRequests = yield property_request_model_1.default.countDocuments();
        const pendingRequests = yield property_request_model_1.default.countDocuments({ status: 'pending' });
        const assignedRequests = yield property_request_model_1.default.countDocuments({ status: 'assigned' });
        const completedRequests = yield property_request_model_1.default.countDocuments({ status: 'completed' });
        // Get requests from last 30 days for monthly revenue calculation
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        const monthlyRequests = yield property_request_model_1.default.countDocuments({
            createdAt: { $gte: thirtyDaysAgo }
        });
        // Calculate monthly revenue (placeholder - adjust based on your revenue model)
        const monthlyRevenueYen = 0; // TODO: Calculate actual revenue from completed requests
        let stats = [];
        let priorityStats = [];
        try {
            stats = yield property_request_model_1.default.aggregate([
                {
                    $group: {
                        _id: '$status',
                        count: { $sum: 1 }
                    }
                }
            ]);
        }
        catch (aggError) {
            console.warn('⚠️ Error aggregating status stats:', aggError);
        }
        try {
            priorityStats = yield property_request_model_1.default.aggregate([
                {
                    $group: {
                        _id: '$priority',
                        count: { $sum: 1 }
                    }
                }
            ]);
        }
        catch (aggError) {
            console.warn('⚠️ Error aggregating priority stats:', aggError);
        }
        res.json({
            success: true,
            data: {
                total: totalRequests,
                pending: pendingRequests,
                assigned: assignedRequests,
                completed: completedRequests,
                monthlyRequests,
                monthlyRevenueYen,
                statusBreakdown: stats,
                priorityBreakdown: priorityStats
            }
        });
    }
    catch (err) {
        console.error('getPropertyRequestStats error:', err.message || err);
        console.error('Error stack:', err.stack);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch property request stats',
            error: err.message
        });
    }
});
exports.getPropertyRequestStats = getPropertyRequestStats;
// Assign Agent to Property Request
const assignAgentToRequest = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const { agentId } = req.body;
        const agent = yield user_model_1.default.findById(agentId);
        if (!agent || agent.role !== 'agent') {
            return res.status(400).json({
                success: false,
                message: 'Invalid agent ID'
            });
        }
        const propertyRequest = yield property_request_model_1.default.findByIdAndUpdate(id, {
            assignedAgent: agentId,
            status: 'assigned'
        }, { new: true, runValidators: true }).populate('assignedAgent', 'name email')
            .populate('assignedCompany', 'name email');
        if (!propertyRequest) {
            return res.status(404).json({
                success: false,
                message: 'Property request not found'
            });
        }
        // Real-time notification to agent
        const io = (0, socket_1.getSocketIO)();
        const agentRoom = `user_${agentId}`;
        io.to(agentRoom).emit('notification', {
            type: 'property_request_assigned',
            requestId: String(propertyRequest._id),
            message: `You have been assigned a new property request from ${propertyRequest.customerName}`
        });
        res.json({
            success: true,
            data: propertyRequest,
            message: 'Agent assigned successfully'
        });
    }
    catch (err) {
        console.error('assignAgentToRequest error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to assign agent',
            error: err.message
        });
    }
});
exports.assignAgentToRequest = assignAgentToRequest;
// Update Request Status
const updateRequestStatus = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const { status } = req.body;
        const propertyRequest = yield property_request_model_1.default.findByIdAndUpdate(id, { status }, { new: true, runValidators: true }).populate('assignedAgent', 'name email')
            .populate('assignedCompany', 'name email');
        if (!propertyRequest) {
            return res.status(404).json({
                success: false,
                message: 'Property request not found'
            });
        }
        res.json({
            success: true,
            data: propertyRequest,
            message: 'Status updated successfully'
        });
    }
    catch (err) {
        console.error('updateRequestStatus error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to update status',
            error: err.message
        });
    }
});
exports.updateRequestStatus = updateRequestStatus;
