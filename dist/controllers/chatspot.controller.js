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
exports.uploadFiles = exports.deleteMessage = exports.updateMessageStatus = exports.markMessageAsRead = exports.sendMessage = exports.getMessages = exports.updateStatus = exports.updateProfile = exports.getCurrentUser = exports.getUsers = exports.getConversations = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const chatspot_message_model_1 = __importDefault(require("../models/chatspot-message.model"));
const user_model_1 = __importDefault(require("../models/user.model"));
const chatspot_user_model_1 = __importDefault(require("../models/chatspot-user.model"));
const socket_1 = require("../utils/socket");
const uploadToAzure_1 = require("../utils/uploadToAzure");
// Get Conversations
const getConversations = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c, _d, _e, _f;
    try {
        // Handle different token formats (id, userId, _id)
        const userId = ((_a = req.user) === null || _a === void 0 ? void 0 : _a.id) || ((_b = req.user) === null || _b === void 0 ? void 0 : _b.userId) || ((_c = req.user) === null || _c === void 0 ? void 0 : _c._id);
        console.log('📋 getConversations called for userId:', userId);
        // Convert userId to ChatSpotUser ID (same logic as sendMessage and getMessages)
        let chatspotUserId = userId;
        let sender = yield chatspot_user_model_1.default.findById(userId);
        if (!sender) {
            console.log('🔍 User not found in ChatSpot, checking User model...');
            const mainUser = yield user_model_1.default.findById(userId);
            if (mainUser) {
                sender = yield chatspot_user_model_1.default.findOne({ email: mainUser.email });
                if (sender) {
                    chatspotUserId = String(sender._id);
                    console.log('✅ Found ChatSpotUser for user:', sender.email);
                }
                else {
                    console.log('⚠️ ChatSpotUser not found, using original userId');
                }
            }
        }
        else {
            chatspotUserId = String(sender._id);
        }
        // Ensure chatspotUserId is a valid ObjectId
        if (!mongoose_1.default.Types.ObjectId.isValid(chatspotUserId)) {
            console.error('❌ Invalid chatspotUserId format:', chatspotUserId);
            return res.status(400).json({
                success: false,
                message: 'Invalid user ID format'
            });
        }
        const chatspotUserObjectId = new mongoose_1.default.Types.ObjectId(chatspotUserId);
        console.log('🔍 Searching conversations for ChatSpotUser ID:', chatspotUserObjectId.toString());
        // Get all unique conversations for the user
        const conversations = yield chatspot_message_model_1.default.aggregate([
            {
                $match: {
                    $or: [
                        { senderId: chatspotUserObjectId },
                        { receiverId: chatspotUserObjectId }
                    ]
                }
            },
            {
                $group: {
                    _id: {
                        $cond: [
                            { $eq: ['$senderId', chatspotUserObjectId] },
                            '$receiverId',
                            '$senderId'
                        ]
                    },
                    lastMessage: { $last: '$$ROOT' },
                    unreadCount: {
                        $sum: {
                            $cond: [
                                {
                                    $and: [
                                        { $eq: ['$receiverId', chatspotUserObjectId] },
                                        { $ne: ['$status', 'read'] }
                                    ]
                                },
                                1,
                                0
                            ]
                        }
                    }
                }
            },
            {
                $lookup: {
                    from: 'chatspotusers',
                    localField: '_id',
                    foreignField: '_id',
                    as: 'user'
                }
            },
            {
                $unwind: {
                    path: '$user',
                    preserveNullAndEmptyArrays: true // Don't filter out conversations if user not found
                }
            },
            {
                $project: {
                    _id: 1,
                    user: {
                        _id: { $ifNull: ['$user._id', '$_id'] },
                        name: { $ifNull: ['$user.name', 'Unknown User'] },
                        email: { $ifNull: ['$user.email', ''] }
                    },
                    lastMessage: 1,
                    unreadCount: 1
                }
            },
            {
                $sort: { 'lastMessage.createdAt': -1 }
            }
        ]);
        console.log(`✅ Found ${conversations.length} conversations for user ${chatspotUserObjectId.toString()}`);
        if (conversations.length > 0) {
            console.log('📋 Sample conversation:', {
                _id: conversations[0]._id,
                userName: (_d = conversations[0].user) === null || _d === void 0 ? void 0 : _d.name,
                lastMessage: (_f = (_e = conversations[0].lastMessage) === null || _e === void 0 ? void 0 : _e.content) === null || _f === void 0 ? void 0 : _f.substring(0, 50)
            });
        }
        res.json({
            success: true,
            data: conversations
        });
    }
    catch (err) {
        console.error('getConversations error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch conversations',
            error: err.message
        });
    }
});
exports.getConversations = getConversations;
// Get all ChatSpot users
const getUsers = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const users = yield chatspot_user_model_1.default.find({}).select('-password').sort({ createdAt: -1 });
        res.json({
            success: true,
            data: users
        });
    }
    catch (err) {
        console.error('getUsers error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch users',
            error: err.message
        });
    }
});
exports.getUsers = getUsers;
// Get current ChatSpot user
const getCurrentUser = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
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
        const user = yield chatspot_user_model_1.default.findById(userId).select('-password');
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }
        res.json({
            success: true,
            data: user
        });
    }
    catch (err) {
        console.error('getCurrentUser error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch current user',
            error: err.message
        });
    }
});
exports.getCurrentUser = getCurrentUser;
// Update ChatSpot user profile
const updateProfile = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c;
    try {
        // Handle different token formats (id, userId, _id)
        const userId = ((_a = req.user) === null || _a === void 0 ? void 0 : _a.id) || ((_b = req.user) === null || _b === void 0 ? void 0 : _b.userId) || ((_c = req.user) === null || _c === void 0 ? void 0 : _c._id);
        const { name, status } = req.body;
        if (!userId) {
            return res.status(401).json({
                success: false,
                message: 'User not authenticated'
            });
        }
        const updateData = {};
        if (name)
            updateData.name = name;
        if (status)
            updateData.status = status;
        const user = yield chatspot_user_model_1.default.findByIdAndUpdate(userId, updateData, { new: true }).select('-password');
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }
        res.json({
            success: true,
            data: user
        });
    }
    catch (err) {
        console.error('updateProfile error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to update profile',
            error: err.message
        });
    }
});
exports.updateProfile = updateProfile;
// Update ChatSpot user status
const updateStatus = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c;
    try {
        // Handle different token formats (id, userId, _id)
        const userId = ((_a = req.user) === null || _a === void 0 ? void 0 : _a.id) || ((_b = req.user) === null || _b === void 0 ? void 0 : _b.userId) || ((_c = req.user) === null || _c === void 0 ? void 0 : _c._id);
        const { status } = req.body;
        if (!userId) {
            return res.status(401).json({
                success: false,
                message: 'User not authenticated'
            });
        }
        if (!status || !['online', 'offline', 'away'].includes(status)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid status. Must be online, offline, or away'
            });
        }
        const user = yield chatspot_user_model_1.default.findByIdAndUpdate(userId, { status }, { new: true }).select('-password');
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }
        res.json({
            success: true,
            data: user
        });
    }
    catch (err) {
        console.error('updateStatus error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to update status',
            error: err.message
        });
    }
});
exports.updateStatus = updateStatus;
// Get Messages
const getMessages = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c;
    try {
        const { receiverId } = req.params;
        const { page = 1, limit = 50 } = req.query;
        // Handle different token formats (id, userId, _id)
        const userId = ((_a = req.user) === null || _a === void 0 ? void 0 : _a.id) || ((_b = req.user) === null || _b === void 0 ? void 0 : _b.userId) || ((_c = req.user) === null || _c === void 0 ? void 0 : _c._id);
        console.log('📥 getMessages called:', {
            userId,
            receiverId,
            userIdType: typeof userId,
            receiverIdType: typeof receiverId
        });
        // Ensure both IDs are valid ObjectIds
        if (!mongoose_1.default.Types.ObjectId.isValid(userId)) {
            console.error('❌ Invalid userId format:', userId);
            return res.status(400).json({
                success: false,
                message: 'Invalid user ID format'
            });
        }
        if (!mongoose_1.default.Types.ObjectId.isValid(receiverId)) {
            console.error('❌ Invalid receiverId format:', receiverId);
            return res.status(400).json({
                success: false,
                message: 'Invalid receiver ID format'
            });
        }
        // Convert senderId to ChatSpotUser ID (same logic as sendMessage)
        let chatspotSenderId = userId;
        let sender = yield chatspot_user_model_1.default.findById(userId);
        if (!sender) {
            console.log('🔍 Sender not found in ChatSpot, checking User model...');
            const mainSender = yield user_model_1.default.findById(userId);
            if (mainSender) {
                sender = yield chatspot_user_model_1.default.findOne({ email: mainSender.email });
                if (sender) {
                    chatspotSenderId = String(sender._id);
                    console.log('✅ Found ChatSpotUser for sender:', sender.email);
                }
            }
        }
        else {
            chatspotSenderId = String(sender._id);
        }
        // Convert receiverId to ChatSpotUser ID (same logic as sendMessage)
        let chatspotReceiverId = receiverId;
        let receiver = yield chatspot_user_model_1.default.findById(receiverId);
        if (!receiver) {
            console.log('🔍 Receiver not found in ChatSpot, checking User model...');
            // Try to find by mainUserId
            receiver = yield chatspot_user_model_1.default.findOne({ mainUserId: new mongoose_1.default.Types.ObjectId(receiverId) });
            if (!receiver) {
                // Try to find by email
                const mainUser = yield user_model_1.default.findById(receiverId);
                if (mainUser) {
                    receiver = yield chatspot_user_model_1.default.findOne({ email: mainUser.email });
                    if (receiver) {
                        chatspotReceiverId = String(receiver._id);
                        console.log('✅ Found ChatSpotUser for receiver:', receiver.email);
                    }
                }
            }
            else {
                chatspotReceiverId = String(receiver._id);
                console.log('✅ Found ChatSpotUser for receiver by mainUserId');
            }
        }
        else {
            chatspotReceiverId = String(receiver._id);
        }
        const senderObjectId = new mongoose_1.default.Types.ObjectId(chatspotSenderId);
        const receiverObjectId = new mongoose_1.default.Types.ObjectId(chatspotReceiverId);
        const skip = (Number(page) - 1) * Number(limit);
        console.log('🔍 Searching for messages between:', {
            originalSender: userId,
            originalReceiver: receiverId,
            chatspotSender: senderObjectId.toString(),
            chatspotReceiver: receiverObjectId.toString()
        });
        const messages = yield chatspot_message_model_1.default.find({
            $or: [
                { senderId: senderObjectId, receiverId: receiverObjectId },
                { senderId: receiverObjectId, receiverId: senderObjectId }
            ]
        })
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(Number(limit))
            .populate('senderId', 'name email')
            .populate('receiverId', 'name email');
        console.log(`✅ Found ${messages.length} messages`);
        const total = yield chatspot_message_model_1.default.countDocuments({
            $or: [
                { senderId: senderObjectId, receiverId: receiverObjectId },
                { senderId: receiverObjectId, receiverId: senderObjectId }
            ]
        });
        // Mark messages as read (use ChatSpotUser IDs)
        yield chatspot_message_model_1.default.updateMany({
            senderId: receiverObjectId,
            receiverId: senderObjectId,
            status: { $ne: 'read' }
        }, {
            status: 'read',
            readAt: new Date()
        });
        res.json({
            success: true,
            data: messages.reverse(),
            pagination: {
                page: Number(page),
                limit: Number(limit),
                total,
                pages: Math.ceil(total / Number(limit))
            }
        });
    }
    catch (err) {
        console.error('getMessages error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch messages',
            error: err.message
        });
    }
});
exports.getMessages = getMessages;
// Send Message
const sendMessage = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c;
    try {
        console.log('📨 sendMessage called:', {
            method: req.method,
            path: req.path,
            body: req.body,
            user: req.user
        });
        const { receiverId, content, messageType = 'text', files = [] } = req.body;
        if (!receiverId || !content) {
            return res.status(400).json({
                success: false,
                message: 'Receiver ID and content are required'
            });
        }
        // Handle different token formats (id, userId, _id)
        const senderId = ((_a = req.user) === null || _a === void 0 ? void 0 : _a.id) || ((_b = req.user) === null || _b === void 0 ? void 0 : _b.userId) || ((_c = req.user) === null || _c === void 0 ? void 0 : _c._id);
        console.log('👤 Sender ID extracted:', senderId, 'from user:', req.user);
        if (!senderId) {
            console.error('❌ User ID not found in token');
            return res.status(401).json({
                success: false,
                message: 'User ID not found in token'
            });
        }
        // Check if receiver exists - try multiple lookup methods
        let receiver = null;
        // Try to find by ChatSpotUser ID first
        if (mongoose_1.default.Types.ObjectId.isValid(receiverId)) {
            try {
                receiver = yield chatspot_user_model_1.default.findById(receiverId);
                if (receiver) {
                    console.log('✅ Receiver found in ChatSpotUser by ID');
                }
            }
            catch (err) {
                console.log('⚠️ Error finding receiver by ID:', err);
            }
        }
        // If not found by ID, try to find by mainUserId (link to User model)
        if (!receiver && mongoose_1.default.Types.ObjectId.isValid(receiverId)) {
            console.log('🔍 Receiver not found by ID, trying mainUserId lookup...');
            try {
                receiver = yield chatspot_user_model_1.default.findOne({ mainUserId: new mongoose_1.default.Types.ObjectId(receiverId) });
                if (receiver) {
                    console.log('✅ Receiver found in ChatSpotUser by mainUserId');
                }
            }
            catch (err) {
                console.log('⚠️ Error finding receiver by mainUserId:', err);
            }
        }
        // If still not found, try to find by email (if receiverId is actually an email)
        if (!receiver) {
            console.log('🔍 Receiver not found by mainUserId, trying email lookup...');
            try {
                receiver = yield chatspot_user_model_1.default.findOne({ email: receiverId });
                if (receiver) {
                    console.log('✅ Receiver found in ChatSpotUser by email');
                }
            }
            catch (err) {
                console.log('⚠️ Error finding receiver by email:', err);
            }
        }
        // If still not found, try to create from User model
        if (!receiver && mongoose_1.default.Types.ObjectId.isValid(receiverId)) {
            console.log('🔍 Receiver not found in ChatSpot, checking User model...');
            try {
                const mainUser = yield user_model_1.default.findById(receiverId);
                if (mainUser) {
                    console.log('✅ Found user in main User model, creating ChatSpot user...');
                    // Check if ChatSpotUser already exists with this email
                    let existingChatSpotUser = yield chatspot_user_model_1.default.findOne({ email: mainUser.email });
                    if (existingChatSpotUser) {
                        receiver = existingChatSpotUser;
                        console.log('✅ Found existing ChatSpotUser with email:', mainUser.email);
                    }
                    else {
                        // Create ChatSpot user from main User
                        receiver = new chatspot_user_model_1.default({
                            name: mainUser.name,
                            email: mainUser.email,
                            status: 'offline',
                            mainUserId: mainUser._id,
                            role: mainUser.role || 'user'
                        });
                        yield receiver.save();
                        console.log('✅ Created ChatSpot user:', receiver.name);
                    }
                }
            }
            catch (err) {
                console.error('⚠️ Error creating ChatSpotUser from User model:', err.message);
            }
        }
        if (!receiver) {
            console.error('❌ Receiver not found in any collection:', receiverId);
            return res.status(404).json({
                success: false,
                message: 'Receiver not found. Please ensure the user has logged into ChatSpot at least once.'
            });
        }
        console.log('✅ Receiver found:', receiver.name, 'ID:', receiver._id);
        // Use the ChatSpotUser ID for the message, not the original receiverId
        const chatspotReceiverId = String(receiver._id);
        // Ensure senderId is also a ChatSpotUser ID
        let chatspotSenderId = senderId;
        // Check if sender exists in ChatSpotUser, if not, find or create
        let sender = yield chatspot_user_model_1.default.findById(senderId);
        if (!sender) {
            console.log('🔍 Sender not found in ChatSpot, checking User model...');
            const mainSender = yield user_model_1.default.findById(senderId);
            if (mainSender) {
                console.log('✅ Found sender in main User model, creating ChatSpot user...');
                sender = yield chatspot_user_model_1.default.findOne({ email: mainSender.email });
                if (!sender) {
                    sender = new chatspot_user_model_1.default({
                        name: mainSender.name,
                        email: mainSender.email,
                        status: 'online',
                        mainUserId: mainSender._id,
                        role: mainSender.role || 'user'
                    });
                    yield sender.save();
                    console.log('✅ Created ChatSpot user for sender:', sender.name);
                }
                chatspotSenderId = String(sender._id);
            }
            else {
                console.error('❌ Sender not found in any collection:', senderId);
                return res.status(404).json({
                    success: false,
                    message: 'Sender not found. Please ensure you are logged in correctly.'
                });
            }
        }
        else {
            chatspotSenderId = String(sender._id);
        }
        console.log('📝 Creating message with:', {
            senderId: chatspotSenderId,
            receiverId: chatspotReceiverId,
            content: content.substring(0, 50) + '...',
            messageType
        });
        // Ensure both IDs are valid ObjectIds
        if (!mongoose_1.default.Types.ObjectId.isValid(chatspotSenderId)) {
            console.error('❌ Invalid senderId format:', chatspotSenderId);
            return res.status(400).json({
                success: false,
                message: 'Invalid sender ID format'
            });
        }
        if (!mongoose_1.default.Types.ObjectId.isValid(chatspotReceiverId)) {
            console.error('❌ Invalid receiverId format:', chatspotReceiverId);
            return res.status(400).json({
                success: false,
                message: 'Invalid receiver ID format'
            });
        }
        const message = yield chatspot_message_model_1.default.create({
            senderId: new mongoose_1.default.Types.ObjectId(chatspotSenderId),
            receiverId: new mongoose_1.default.Types.ObjectId(chatspotReceiverId),
            content,
            messageType,
            files,
            status: 'sent'
        });
        // Populate message with user details
        let populatedMessage;
        try {
            populatedMessage = yield chatspot_message_model_1.default.findById(message._id)
                .populate('senderId', 'name email')
                .populate('receiverId', 'name email');
            // If populate failed, use the message without population
            if (!populatedMessage) {
                console.log('⚠️ Populate failed, using message without population');
                populatedMessage = message;
            }
        }
        catch (populateError) {
            console.error('⚠️ Error populating message:', populateError.message);
            populatedMessage = message; // Use message without population
        }
        // Real-time notification
        try {
            const io = (0, socket_1.getSocketIO)();
            const receiverRoom = `user_${String(chatspotReceiverId)}`;
            const senderRoom = `user_${String(chatspotSenderId)}`;
            console.log('📡 Emitting new_message to receiver room:', receiverRoom);
            console.log('📡 Emitting message_sent to sender room:', senderRoom);
            console.log('📡 Receiver ID:', chatspotReceiverId);
            console.log('📡 Sender ID:', chatspotSenderId);
            // Get receiver's mainUserId if available (for additional room join)
            let receiverMainUserId = null;
            try {
                const receiverUser = yield chatspot_user_model_1.default.findById(chatspotReceiverId);
                if (receiverUser === null || receiverUser === void 0 ? void 0 : receiverUser.mainUserId) {
                    receiverMainUserId = String(receiverUser.mainUserId);
                }
            }
            catch (err) {
                console.log('⚠️ Could not fetch receiver mainUserId');
            }
            // Get sender's mainUserId if available
            let senderMainUserId = null;
            try {
                const senderUser = yield chatspot_user_model_1.default.findById(chatspotSenderId);
                if (senderUser === null || senderUser === void 0 ? void 0 : senderUser.mainUserId) {
                    senderMainUserId = String(senderUser.mainUserId);
                }
            }
            catch (err) {
                console.log('⚠️ Could not fetch sender mainUserId');
            }
            // Format message for Socket.IO
            const socketMessage = Object.assign(Object.assign({}, populatedMessage.toObject ? populatedMessage.toObject() : populatedMessage), { senderId: populatedMessage.senderId || chatspotSenderId, receiverId: populatedMessage.receiverId || chatspotReceiverId });
            // Emit to receiver - try multiple room names for compatibility
            io.to(receiverRoom).emit('new_message', {
                message: socketMessage,
                conversationId: null
            });
            console.log('✅ Message emitted to receiver room:', receiverRoom);
            // Also emit to receiver's mainUserId room if different
            if (receiverMainUserId && receiverMainUserId !== String(chatspotReceiverId)) {
                const receiverMainRoom = `user_${receiverMainUserId}`;
                io.to(receiverMainRoom).emit('new_message', {
                    message: socketMessage,
                    conversationId: null
                });
                console.log('✅ Message also emitted to receiver mainUserId room:', receiverMainRoom);
            }
            // Emit to sender for confirmation
            io.to(senderRoom).emit('message_sent', {
                message: socketMessage
            });
            console.log('✅ Message sent confirmation emitted to sender room:', senderRoom);
            // Also emit to sender's mainUserId room if different
            if (senderMainUserId && senderMainUserId !== String(chatspotSenderId)) {
                const senderMainRoom = `user_${senderMainUserId}`;
                io.to(senderMainRoom).emit('message_sent', {
                    message: socketMessage
                });
                console.log('✅ Message sent confirmation also emitted to sender mainUserId room:', senderMainRoom);
            }
            // Also broadcast to all connected clients as fallback
            io.emit('new_message_broadcast', {
                message: socketMessage,
                conversationId: null
            });
            console.log('✅ Message broadcasted to all clients as fallback');
        }
        catch (socketError) {
            console.error('⚠️ Socket.IO error (non-fatal):', socketError.message);
            console.error('⚠️ Socket.IO error stack:', socketError.stack);
            // Continue even if socket fails
        }
        res.status(201).json({
            success: true,
            data: populatedMessage,
            message: 'Message sent successfully'
        });
    }
    catch (err) {
        console.error('❌ sendMessage error:', {
            message: err.message,
            stack: err.stack,
            name: err.name,
            body: req.body,
            user: req.user
        });
        res.status(500).json(Object.assign({ success: false, message: 'Failed to send message', error: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error' }, (process.env.NODE_ENV === 'development' && { stack: err.stack })));
    }
});
exports.sendMessage = sendMessage;
// Mark Message as Read
const markMessageAsRead = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c;
    try {
        const { messageId } = req.params;
        // Handle different token formats (id, userId, _id)
        const userId = ((_a = req.user) === null || _a === void 0 ? void 0 : _a.id) || ((_b = req.user) === null || _b === void 0 ? void 0 : _b.userId) || ((_c = req.user) === null || _c === void 0 ? void 0 : _c._id);
        const message = yield chatspot_message_model_1.default.findOneAndUpdate({
            _id: messageId,
            receiverId: userId
        }, {
            status: 'read',
            readAt: new Date()
        }, { new: true }).populate('senderId', 'name email')
            .populate('receiverId', 'name email');
        if (!message) {
            return res.status(404).json({
                success: false,
                message: 'Message not found'
            });
        }
        res.json({
            success: true,
            data: message,
            message: 'Message marked as read'
        });
    }
    catch (err) {
        console.error('markMessageAsRead error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to mark message as read',
            error: err.message
        });
    }
});
exports.markMessageAsRead = markMessageAsRead;
// Update Message Status
const updateMessageStatus = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c;
    try {
        const { messageId } = req.params;
        const { status } = req.body;
        // Handle different token formats (id, userId, _id)
        const userId = ((_a = req.user) === null || _a === void 0 ? void 0 : _a.id) || ((_b = req.user) === null || _b === void 0 ? void 0 : _b.userId) || ((_c = req.user) === null || _c === void 0 ? void 0 : _c._id);
        const updateData = { status };
        if (status === 'read') {
            updateData.readAt = new Date();
        }
        else if (status === 'delivered') {
            updateData.deliveredAt = new Date();
        }
        const message = yield chatspot_message_model_1.default.findOneAndUpdate({
            _id: messageId,
            $or: [
                { senderId: userId },
                { receiverId: userId }
            ]
        }, updateData, { new: true }).populate('senderId', 'name email')
            .populate('receiverId', 'name email');
        if (!message) {
            return res.status(404).json({
                success: false,
                message: 'Message not found'
            });
        }
        res.json({
            success: true,
            data: message,
            message: 'Message status updated'
        });
    }
    catch (err) {
        console.error('updateMessageStatus error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to update message status',
            error: err.message
        });
    }
});
exports.updateMessageStatus = updateMessageStatus;
// Delete Message
const deleteMessage = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c;
    try {
        const { messageId } = req.params;
        // Handle different token formats (id, userId, _id)
        const userId = ((_a = req.user) === null || _a === void 0 ? void 0 : _a.id) || ((_b = req.user) === null || _b === void 0 ? void 0 : _b.userId) || ((_c = req.user) === null || _c === void 0 ? void 0 : _c._id);
        const message = yield chatspot_message_model_1.default.findOneAndDelete({
            _id: messageId,
            senderId: userId // Only sender can delete their own messages
        });
        if (!message) {
            return res.status(404).json({
                success: false,
                message: 'Message not found or you are not authorized to delete it'
            });
        }
        res.json({
            success: true,
            message: 'Message deleted successfully'
        });
    }
    catch (err) {
        console.error('deleteMessage error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to delete message',
            error: err.message
        });
    }
});
exports.deleteMessage = deleteMessage;
// Upload Files for ChatSpot
const uploadFiles = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        if (!req.files || !Array.isArray(req.files) || req.files.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'No files uploaded'
            });
        }
        const uploadedFiles = [];
        for (const file of req.files) {
            try {
                // Check if Azure is configured
                const azureConnectionString = process.env.AZURE_STORAGE_CONNECTION_STRING;
                if (azureConnectionString) {
                    // Upload to Azure if configured
                    const fileUrl = yield (0, uploadToAzure_1.uploadToAzure)(file.buffer, file.originalname, file.mimetype, 'chatspot');
                    uploadedFiles.push({
                        originalName: file.originalname,
                        fileType: file.mimetype,
                        fileSize: file.size,
                        url: fileUrl,
                        gridfsId: fileUrl // Using URL as gridfsId for compatibility
                    });
                }
                else {
                    // Fallback: Store file info without actual upload (for development)
                    const fileId = `file_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
                    uploadedFiles.push({
                        originalName: file.originalname,
                        fileType: file.mimetype,
                        fileSize: file.size,
                        url: `http://localhost:5000/api/chatspot/files/${fileId}`,
                        gridfsId: fileId
                    });
                    console.log(`File ${file.originalname} processed (development mode - no actual upload)`);
                }
            }
            catch (uploadError) {
                console.error('File upload error:', uploadError);
                return res.status(500).json({
                    success: false,
                    message: `Failed to upload file ${file.originalname}: ${uploadError.message}`
                });
            }
        }
        res.json({
            success: true,
            data: uploadedFiles,
            message: 'Files uploaded successfully'
        });
    }
    catch (err) {
        console.error('uploadFiles error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to upload files',
            error: err.message
        });
    }
});
exports.uploadFiles = uploadFiles;
