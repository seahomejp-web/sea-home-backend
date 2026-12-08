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
exports.getHomepagePropertyRequestStats = exports.deleteHomepagePropertyRequest = exports.deleteUserHomepagePropertyRequest = exports.updateHomepagePropertyRequest = exports.getHomepagePropertyRequestById = exports.getAllHomepagePropertyRequests = exports.getUserHomepagePropertyRequests = exports.createHomepagePropertyRequest = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const homepage_property_request_model_1 = __importDefault(require("../models/homepage-property-request.model"));
const user_model_1 = __importDefault(require("../models/user.model"));
const notification_model_1 = __importDefault(require("../models/notification.model"));
const socket_1 = require("../utils/socket");
const environment_config_1 = __importDefault(require("../config/environment.config"));
// Create a new homepage property request
const createHomepagePropertyRequest = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        console.log('📥 Received request body:', req.body);
        const { customerId, customerUserId, customerName, customerEmail, rentBudget, initialCost, residents, moveInDate, layout, japaneseLevel, visaType, city, stationName, numberOfPersons, hasChildrenUnder10, additionalNotes, countryCode, phoneNumber, whatsappAvailable } = req.body;
        // Validate required fields
        const requiredFields = [
            'customerName',
            'customerEmail',
            'rentBudget',
            'initialCost',
            'residents',
            'moveInDate'
        ];
        const missingFields = requiredFields.filter(field => !req.body[field]);
        if (missingFields.length > 0) {
            return res.status(400).json({
                success: false,
                message: `Missing required fields: ${missingFields.join(', ')}`
            });
        }
        // Validate conditional fields
        if ((residents === 'family' || residents === 'friends') && !numberOfPersons) {
            return res.status(400).json({
                success: false,
                message: 'Number of persons is required for family or friends'
            });
        }
        if (residents === 'family' && !hasChildrenUnder10) {
            return res.status(400).json({
                success: false,
                message: 'Children under 10 information is required for family'
            });
        }
        // Create the property request
        const requestData = {
            customerId: customerId || 'anonymous',
            customerName: customerName || 'Anonymous User',
            customerEmail: customerEmail || 'anonymous@seahome.net',
            requestDate: new Date(),
            rentBudget,
            initialCost,
            residents,
            moveInDate,
            layout: layout || '',
            japaneseLevel: japaneseLevel || '',
            visaType: visaType || '',
            city: city || '',
            stationName: stationName || '',
            hasChildrenUnder10: hasChildrenUnder10 === 'yes' || hasChildrenUnder10 === true ? 'yes' : 'no',
            additionalNotes: additionalNotes || '',
            countryCode: countryCode || '',
            phoneNumber: phoneNumber || '',
            whatsappAvailable: whatsappAvailable || false,
            source: 'homepage'
        };
        // Only set numberOfPersons if residents is family or friends
        if ((residents === 'family' || residents === 'friends') && numberOfPersons) {
            requestData.numberOfPersons = numberOfPersons;
        }
        // Include customerUserId if provided (for agent-submitted requests)
        if (customerUserId && customerUserId.trim() !== '') {
            requestData.customerUserId = customerUserId.trim();
            console.log('🤵 Agent-submitted request detected. customerUserId:', requestData.customerUserId);
            // Try to get agent info from authenticated user first
            let agentId = null;
            let agentEmail = null;
            // Check if request has authenticated user (from middleware)
            const user = req.user;
            if (user && user.role === 'agent') {
                agentId = user.userId || user.id || ((_a = user._id) === null || _a === void 0 ? void 0 : _a.toString());
                agentEmail = user.email;
                console.log('👤 Agent authenticated via middleware. Agent ID:', agentId);
            }
            else {
                // Try to extract from auth token if present
                const authHeader = req.headers.authorization;
                if (authHeader && authHeader.startsWith('Bearer ')) {
                    try {
                        const token = authHeader.substring(7);
                        const decoded = jsonwebtoken_1.default.verify(token, environment_config_1.default.JWT_SECRET);
                        if (decoded && decoded.role === 'agent') {
                            const agent = yield user_model_1.default.findById(decoded.id);
                            if (agent && agent.role === 'agent') {
                                agentId = agent._id.toString();
                                agentEmail = agent.email;
                                console.log('👤 Agent authenticated via token. Agent ID:', agentId);
                            }
                        }
                    }
                    catch (tokenError) {
                        console.log('⚠️ Could not decode token');
                    }
                }
            }
            // If we have agent info, set it
            if (agentId) {
                requestData.createdByAgent = new mongoose_1.default.Types.ObjectId(agentId);
                requestData.createdBy = agentId;
                if (agentEmail) {
                    requestData.createdByEmail = agentEmail;
                }
            }
            else {
                // Fallback: Try to find agent from customerUserId (the client's createdByAgent)
                try {
                    const client = yield user_model_1.default.findById(customerUserId);
                    if (client && client.createdByAgent) {
                        requestData.createdByAgent = client.createdByAgent;
                        const agent = yield user_model_1.default.findById(client.createdByAgent);
                        if (agent) {
                            requestData.createdBy = agent._id.toString();
                            requestData.createdByEmail = agent.email;
                            console.log('👤 Found agent from client. Agent ID:', agent._id);
                        }
                    }
                }
                catch (error) {
                    console.log('⚠️ Could not find agent from customerUserId');
                }
            }
        }
        console.log('📋 Creating property request with data:', requestData);
        const propertyRequest = yield homepage_property_request_model_1.default.create(requestData);
        // Create notifications for all admin users
        try {
            const adminUsers = yield user_model_1.default.find({ role: 'admin' });
            const notificationPromises = adminUsers.map(admin => notification_model_1.default.create({
                userId: admin._id,
                title: 'New Property Request',
                message: `${propertyRequest.customerName || 'A user'} submitted a new property request${propertyRequest.city ? ` in ${propertyRequest.city}` : ''}`,
                type: 'property_request',
                category: 'property_request',
                priority: 'medium',
                status: 'unread',
                relatedRequestId: propertyRequest._id,
                metadata: {
                    requestId: String(propertyRequest._id),
                    customerName: propertyRequest.customerName,
                    city: propertyRequest.city,
                    stationName: propertyRequest.stationName,
                    rentBudget: propertyRequest.rentBudget,
                    source: 'homepage'
                }
            }));
            yield Promise.all(notificationPromises);
            console.log(`✅ Created ${adminUsers.length} notifications for admins`);
        }
        catch (notifError) {
            console.error('⚠️ Error creating notifications:', notifError);
            // Don't fail the request if notification creation fails
        }
        // Emit real-time Socket.IO notification
        try {
            const io = (0, socket_1.getSocketIO)();
            io.to('role_admin').emit('notification', {
                type: 'property_request_created',
                requestId: propertyRequest._id,
                customerName: propertyRequest.customerName,
                city: propertyRequest.city,
                message: `New property request from ${propertyRequest.customerName || 'User'}${propertyRequest.city ? ` in ${propertyRequest.city}` : ''}`,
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
            message: 'Property request submitted successfully',
            data: propertyRequest
        });
    }
    catch (error) {
        console.error('createHomepagePropertyRequest error:', error);
        console.error('Error details:', {
            message: error.message,
            stack: error.stack,
            name: error.name
        });
        res.status(500).json({
            success: false,
            message: 'Failed to submit property request',
            error: error.message
        });
    }
});
exports.createHomepagePropertyRequest = createHomepagePropertyRequest;
// Get homepage property requests for a specific user
const getUserHomepagePropertyRequests = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c;
    try {
        // Handle different token formats (id, userId, _id)
        const userId = ((_a = req.user) === null || _a === void 0 ? void 0 : _a.id) || ((_b = req.user) === null || _b === void 0 ? void 0 : _b.userId) || ((_c = req.user) === null || _c === void 0 ? void 0 : _c._id);
        if (!userId) {
            return res.status(401).json({
                success: false,
                message: 'User not authenticated'
            });
        }
        // Get user's email from database to ensure we filter correctly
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
                { customerUserId: userId },
                { customerEmail: user.email }
            ]
        };
        console.log('🔍 Searching for homepage property requests with filter:', {
            userId: userId.toString(),
            userEmail: user.email,
            filter
        });
        const propertyRequests = yield homepage_property_request_model_1.default.find(filter)
            .sort({ createdAt: -1 })
            .populate('assignedAgent', 'name email')
            .populate('assignedCompany', 'name');
        console.log(`✅ Found ${propertyRequests.length} homepage property requests for user ${userId.toString()}`);
        res.json({
            success: true,
            data: propertyRequests
        });
    }
    catch (error) {
        console.error('getUserHomepagePropertyRequests error:', error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch user property requests',
            error: error.message
        });
    }
});
exports.getUserHomepagePropertyRequests = getUserHomepagePropertyRequests;
// Get all homepage property requests (Admin only)
const getAllHomepagePropertyRequests = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { page = 1, limit, status, city, source } = req.query;
        // Default was 10 which caused the admin UI to only ever show 10.
        // Allow higher limits but clamp to protect the DB.
        const limitNumRaw = typeof limit === 'undefined' ? 1000 : Number(limit);
        const limitNum = Number.isFinite(limitNumRaw) ? Math.min(Math.max(1, limitNumRaw), 5000) : 1000;
        const skip = (Number(page) - 1) * limitNum;
        const filter = {};
        if (status)
            filter.status = status;
        if (city)
            filter.city = new RegExp(city, 'i');
        if (source)
            filter.source = source;
        const propertyRequests = yield homepage_property_request_model_1.default.find(filter)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limitNum)
            .populate('assignedAgent', 'name email')
            .populate('createdByAgent', 'name email')
            .populate('assignedCompany', 'name');
        const total = yield homepage_property_request_model_1.default.countDocuments(filter);
        res.json({
            success: true,
            data: propertyRequests,
            pagination: {
                page: Number(page),
                limit: limitNum,
                total,
                pages: Math.ceil(total / limitNum)
            }
        });
    }
    catch (error) {
        console.error('getAllHomepagePropertyRequests error:', error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch property requests',
            error: error.message
        });
    }
});
exports.getAllHomepagePropertyRequests = getAllHomepagePropertyRequests;
// Get homepage property request by ID
const getHomepagePropertyRequestById = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const propertyRequest = yield homepage_property_request_model_1.default.findById(id)
            .populate('assignedAgent', 'name email')
            .populate('assignedCompany', 'name');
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
    catch (error) {
        console.error('getHomepagePropertyRequestById error:', error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch property request',
            error: error.message
        });
    }
});
exports.getHomepagePropertyRequestById = getHomepagePropertyRequestById;
// Update homepage property request (Admin only)
const updateHomepagePropertyRequest = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const updateData = req.body;
        // Don't allow updating certain fields
        delete updateData.customerId;
        delete updateData.customerName;
        delete updateData.customerEmail;
        delete updateData.requestDate;
        delete updateData.source;
        const propertyRequest = yield homepage_property_request_model_1.default.findByIdAndUpdate(id, updateData, { new: true, runValidators: true }).populate('assignedAgent', 'name email')
            .populate('assignedCompany', 'name');
        if (!propertyRequest) {
            return res.status(404).json({
                success: false,
                message: 'Property request not found'
            });
        }
        res.json({
            success: true,
            message: 'Property request updated successfully',
            data: propertyRequest
        });
    }
    catch (error) {
        console.error('updateHomepagePropertyRequest error:', error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to update property request',
            error: error.message
        });
    }
});
exports.updateHomepagePropertyRequest = updateHomepagePropertyRequest;
// Delete user's own homepage property request
const deleteUserHomepagePropertyRequest = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c, _d, _e, _f, _g;
    try {
        const { id } = req.params;
        const userId = ((_a = req.user) === null || _a === void 0 ? void 0 : _a.id) || ((_b = req.user) === null || _b === void 0 ? void 0 : _b.userId) || ((_c = req.user) === null || _c === void 0 ? void 0 : _c._id);
        if (!userId) {
            return res.status(401).json({
                success: false,
                message: 'User not authenticated'
            });
        }
        // Get user's email from database to ensure we verify ownership correctly
        const user = yield user_model_1.default.findById(userId);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }
        // Find the property request
        const propertyRequest = yield homepage_property_request_model_1.default.findById(id);
        if (!propertyRequest) {
            return res.status(404).json({
                success: false,
                message: 'Property request not found'
            });
        }
        // Verify that the user owns this request
        const isOwner = ((_d = propertyRequest.customerId) === null || _d === void 0 ? void 0 : _d.toString()) === userId.toString() ||
            ((_e = propertyRequest.customerUserId) === null || _e === void 0 ? void 0 : _e.toString()) === userId.toString() ||
            ((_f = propertyRequest.customerEmail) === null || _f === void 0 ? void 0 : _f.toLowerCase()) === ((_g = user.email) === null || _g === void 0 ? void 0 : _g.toLowerCase());
        if (!isOwner) {
            return res.status(403).json({
                success: false,
                message: 'You do not have permission to delete this property request'
            });
        }
        // Delete the property request
        yield homepage_property_request_model_1.default.findByIdAndDelete(id);
        res.json({
            success: true,
            message: 'Property request deleted successfully'
        });
    }
    catch (error) {
        console.error('deleteUserHomepagePropertyRequest error:', error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to delete property request',
            error: error.message
        });
    }
});
exports.deleteUserHomepagePropertyRequest = deleteUserHomepagePropertyRequest;
// Delete homepage property request (Admin only)
const deleteHomepagePropertyRequest = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const propertyRequest = yield homepage_property_request_model_1.default.findByIdAndDelete(id);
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
    catch (error) {
        console.error('deleteHomepagePropertyRequest error:', error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to delete property request',
            error: error.message
        });
    }
});
exports.deleteHomepagePropertyRequest = deleteHomepagePropertyRequest;
// Get homepage property request stats (Admin only)
const getHomepagePropertyRequestStats = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const totalRequests = yield homepage_property_request_model_1.default.countDocuments();
        const pendingRequests = yield homepage_property_request_model_1.default.countDocuments({ status: 'pending' });
        const assignedRequests = yield homepage_property_request_model_1.default.countDocuments({ status: 'assigned' });
        const inProgressRequests = yield homepage_property_request_model_1.default.countDocuments({ status: 'in_progress' });
        const completedRequests = yield homepage_property_request_model_1.default.countDocuments({ status: 'completed' });
        // Get requests by city
        const cityStats = yield homepage_property_request_model_1.default.aggregate([
            {
                $group: {
                    _id: '$city',
                    count: { $sum: 1 }
                }
            },
            {
                $sort: { count: -1 }
            },
            {
                $limit: 10
            }
        ]);
        // Get requests by residents type
        const residentsStats = yield homepage_property_request_model_1.default.aggregate([
            {
                $group: {
                    _id: '$residents',
                    count: { $sum: 1 }
                }
            },
            {
                $sort: { count: -1 }
            }
        ]);
        // Get recent requests (last 7 days)
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        const recentRequests = yield homepage_property_request_model_1.default.countDocuments({
            createdAt: { $gte: sevenDaysAgo }
        });
        res.json({
            success: true,
            data: {
                total: totalRequests,
                pending: pendingRequests,
                assigned: assignedRequests,
                inProgress: inProgressRequests,
                completed: completedRequests,
                recent: recentRequests,
                cityBreakdown: cityStats,
                residentsBreakdown: residentsStats
            }
        });
    }
    catch (error) {
        console.error('getHomepagePropertyRequestStats error:', error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch property request stats',
            error: error.message
        });
    }
});
exports.getHomepagePropertyRequestStats = getHomepagePropertyRequestStats;
