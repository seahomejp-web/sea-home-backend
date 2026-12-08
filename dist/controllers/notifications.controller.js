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
exports.getNotificationStats = exports.deleteNotification = exports.markAllAsRead = exports.markAsRead = exports.getNotificationById = exports.getNotifications = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const notification_model_1 = __importDefault(require("../models/notification.model"));
const getPagination = (page = 1, limit = 10) => {
    const skip = (page - 1) * limit;
    return { page, limit, skip };
};
// Get Notifications
const getNotifications = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        // If DB is down / auth to Cosmos failed, fail fast (prevents buffering timeouts)
        if (mongoose_1.default.connection.readyState !== 1) {
            return res.status(503).json({
                success: false,
                message: 'Database connection unavailable. Please try again later.',
            });
        }
        const userObj = req.user;
        const userId = (userObj === null || userObj === void 0 ? void 0 : userObj.id) || (userObj === null || userObj === void 0 ? void 0 : userObj.userId) || (userObj === null || userObj === void 0 ? void 0 : userObj._id);
        console.log('🔍 getNotifications called:', {
            userId,
            userObject: userObj,
            hasUser: !!userObj,
            userObjectKeys: userObj ? Object.keys(userObj) : []
        });
        if (!userId) {
            console.warn('⚠️ No user ID found in request');
            return res.status(401).json({
                success: false,
                message: 'User not authenticated'
            });
        }
        // Convert userId to string if it's an ObjectId
        const userIdString = userId.toString ? userId.toString() : String(userId);
        console.log(`🔍 Looking up notifications for user ID: ${userIdString}`);
        const { page = 1, limit = 10, type, status, priority } = req.query;
        const { skip } = getPagination(Number(page), Number(limit));
        const filter = { userId: userIdString };
        if (type)
            filter.type = type;
        if (status)
            filter.status = status;
        if (priority)
            filter.priority = priority;
        const notifications = yield notification_model_1.default.find(filter)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(Number(limit))
            .lean()
            .exec();
        const total = yield notification_model_1.default.countDocuments(filter);
        console.log(`✅ Found ${notifications.length} notifications for user ${userIdString}`);
        res.json({
            success: true,
            data: notifications || [],
            pagination: {
                page: Number(page),
                limit: Number(limit),
                total: total || 0,
                pages: Math.ceil((total || 0) / Number(limit))
            }
        });
    }
    catch (err) {
        console.error('❌ getNotifications error:', err);
        console.error('❌ Error message:', err.message);
        console.error('❌ Error stack:', err.stack);
        console.error('❌ Error name:', err.name);
        // Check if it's a MongoDB connection error
        if (err.name === 'MongoServerError' || ((_a = err.message) === null || _a === void 0 ? void 0 : _a.includes('Mongo'))) {
            console.error('❌ MongoDB connection error detected');
            return res.status(500).json({
                success: false,
                message: 'Database connection error. Please try again later.',
                error: 'Database error'
            });
        }
        // Return empty array instead of failing completely
        res.json({
            success: true,
            data: [],
            pagination: {
                page: Number(req.query.page) || 1,
                limit: Number(req.query.limit) || 10,
                total: 0,
                pages: 0
            },
            message: 'No notifications found or error occurred'
        });
    }
});
exports.getNotifications = getNotifications;
// Get Notification by ID
const getNotificationById = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const { id } = req.params;
        const notification = yield notification_model_1.default.findOne({
            _id: id,
            userId: (_a = req.user) === null || _a === void 0 ? void 0 : _a.id
        });
        if (!notification) {
            return res.status(404).json({
                success: false,
                message: 'Notification not found'
            });
        }
        res.json({
            success: true,
            data: notification
        });
    }
    catch (err) {
        console.error('getNotificationById error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch notification',
            error: err.message
        });
    }
});
exports.getNotificationById = getNotificationById;
// Mark Notification as Read
const markAsRead = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const { id } = req.params;
        const notification = yield notification_model_1.default.findOneAndUpdate({
            _id: id,
            userId: (_a = req.user) === null || _a === void 0 ? void 0 : _a.id
        }, {
            status: 'read',
            readAt: new Date()
        }, { new: true });
        if (!notification) {
            return res.status(404).json({
                success: false,
                message: 'Notification not found'
            });
        }
        res.json({
            success: true,
            data: notification,
            message: 'Notification marked as read'
        });
    }
    catch (err) {
        console.error('markAsRead error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to mark notification as read',
            error: err.message
        });
    }
});
exports.markAsRead = markAsRead;
// Mark All Notifications as Read
const markAllAsRead = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const result = yield notification_model_1.default.updateMany({
            userId: (_a = req.user) === null || _a === void 0 ? void 0 : _a.id,
            status: 'unread'
        }, {
            status: 'read',
            readAt: new Date()
        });
        res.json({
            success: true,
            message: `${result.modifiedCount} notifications marked as read`,
            data: { modifiedCount: result.modifiedCount }
        });
    }
    catch (err) {
        console.error('markAllAsRead error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to mark notifications as read',
            error: err.message
        });
    }
});
exports.markAllAsRead = markAllAsRead;
// Delete Notification
const deleteNotification = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const { id } = req.params;
        const notification = yield notification_model_1.default.findOneAndDelete({
            _id: id,
            userId: (_a = req.user) === null || _a === void 0 ? void 0 : _a.id
        });
        if (!notification) {
            return res.status(404).json({
                success: false,
                message: 'Notification not found'
            });
        }
        res.json({
            success: true,
            message: 'Notification deleted successfully'
        });
    }
    catch (err) {
        console.error('deleteNotification error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to delete notification',
            error: err.message
        });
    }
});
exports.deleteNotification = deleteNotification;
// Get Notification Stats (Admin)
const getNotificationStats = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const stats = yield notification_model_1.default.aggregate([
            {
                $group: {
                    _id: '$status',
                    count: { $sum: 1 }
                }
            }
        ]);
        const typeStats = yield notification_model_1.default.aggregate([
            {
                $group: {
                    _id: '$type',
                    count: { $sum: 1 }
                }
            }
        ]);
        const priorityStats = yield notification_model_1.default.aggregate([
            {
                $group: {
                    _id: '$priority',
                    count: { $sum: 1 }
                }
            }
        ]);
        const totalNotifications = yield notification_model_1.default.countDocuments();
        const unreadNotifications = yield notification_model_1.default.countDocuments({ status: 'unread' });
        const readNotifications = yield notification_model_1.default.countDocuments({ status: 'read' });
        res.json({
            success: true,
            data: {
                total: totalNotifications,
                unread: unreadNotifications,
                read: readNotifications,
                statusBreakdown: stats,
                typeBreakdown: typeStats,
                priorityBreakdown: priorityStats
            }
        });
    }
    catch (err) {
        console.error('getNotificationStats error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch notification stats',
            error: err.message
        });
    }
});
exports.getNotificationStats = getNotificationStats;
