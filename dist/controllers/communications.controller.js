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
exports.downloadAttachment = exports.uploadCommunicationAttachments = exports.getAdminCommunicationStats = exports.getCommunicationStats = exports.markAsRead = exports.getCommunicationById = exports.getCommunications = exports.getMyCommunications = exports.sendCommunication = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const communication_model_1 = __importDefault(require("../models/communication.model"));
const user_model_1 = __importDefault(require("../models/user.model"));
const company_model_1 = __importDefault(require("../models/company.model"));
const socket_1 = require("../utils/socket");
const uploadToAzure_1 = require("../utils/uploadToAzure");
const getPagination = (page = 1, limit = 10) => {
    const skip = (page - 1) * limit;
    return { page, limit, skip };
};
// Send Communication
const sendCommunication = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c, _d, _e, _f;
    try {
        console.log('📧 sendCommunication called with:', {
            recipientId: req.body.recipientId,
            recipientType: req.body.recipientType,
            subject: req.body.subject,
            messageLength: (_a = req.body.message) === null || _a === void 0 ? void 0 : _a.length,
            category: req.body.category,
            senderId: (_b = req.user) === null || _b === void 0 ? void 0 : _b.id
        });
        const { recipientId, recipientType, subject, message, messageType = 'email', priority = 'medium', category = 'user_support', relatedRequestId, relatedPropertyId, attachments, tags } = req.body;
        // Ensure arrays are properly initialized
        const attachmentsArray = Array.isArray(attachments) ? attachments : [];
        const tagsArray = Array.isArray(tags) ? tags : [];
        // Validate required fields
        if (!recipientId) {
            return res.status(400).json({
                success: false,
                message: 'Recipient ID is required'
            });
        }
        if (!recipientType) {
            return res.status(400).json({
                success: false,
                message: 'Recipient type is required'
            });
        }
        if (!subject && subject !== '') {
            return res.status(400).json({
                success: false,
                message: 'Subject is required'
            });
        }
        if (!message || message.trim() === '') {
            return res.status(400).json({
                success: false,
                message: 'Message is required'
            });
        }
        // Get sender info
        const sender = yield user_model_1.default.findById((_c = req.user) === null || _c === void 0 ? void 0 : _c.id);
        if (!sender) {
            return res.status(404).json({
                success: false,
                message: 'Sender not found'
            });
        }
        // Validate recipientId is a valid ObjectId
        if (!mongoose_1.default.Types.ObjectId.isValid(recipientId)) {
            console.error('❌ Invalid recipientId format:', recipientId);
            return res.status(400).json({
                success: false,
                message: 'Invalid recipient ID format'
            });
        }
        // Get recipient info
        let recipient;
        if (recipientType === 'company') {
            recipient = yield company_model_1.default.findById(recipientId);
        }
        else {
            recipient = yield user_model_1.default.findById(recipientId);
        }
        if (!recipient) {
            return res.status(404).json({
                success: false,
                message: 'Recipient not found'
            });
        }
        // Determine sender type
        let senderType = 'user';
        if (sender.role === 'admin' || sender.role === 'agent') {
            senderType = 'admin';
        }
        else if (sender.role === 'company') {
            senderType = 'company';
        }
        // Get sender email (prefer seahomeEmail if available, fallback to email)
        let senderEmail = sender.seahomeEmail || sender.email;
        if (!senderEmail || typeof senderEmail !== 'string') {
            senderEmail = sender.email || `${((_d = sender.name) === null || _d === void 0 ? void 0 : _d.toLowerCase().replace(/\s+/g, '.')) || 'user'}@seahomenet.com`;
        }
        senderEmail = senderEmail.toLowerCase().trim();
        // Get recipient email (prefer seahomeEmail if available, but companies don't have seahomeEmail)
        let recipientEmail;
        if (recipientType === 'company') {
            recipientEmail = recipient.email;
            if (!recipientEmail || typeof recipientEmail !== 'string') {
                recipientEmail = `${((_e = recipient.name) === null || _e === void 0 ? void 0 : _e.toLowerCase().replace(/\s+/g, '.')) || 'company'}@seahomenet.com`;
            }
        }
        else {
            recipientEmail = recipient.seahomeEmail || recipient.email;
            if (!recipientEmail || typeof recipientEmail !== 'string') {
                recipientEmail = recipient.email || `${((_f = recipient.name) === null || _f === void 0 ? void 0 : _f.toLowerCase().replace(/\s+/g, '.')) || 'user'}@seahomenet.com`;
            }
        }
        recipientEmail = recipientEmail.toLowerCase().trim();
        // Ensure ObjectIds are properly formatted
        const senderId = sender._id ? (typeof sender._id === 'string' ? sender._id : String(sender._id)) : null;
        const recipientIdObj = recipient._id ? (typeof recipient._id === 'string' ? recipient._id : String(recipient._id)) : null;
        if (!senderId || !recipientIdObj) {
            return res.status(400).json({
                success: false,
                message: 'Invalid sender or recipient ID'
            });
        }
        // Prepare communication data
        const communicationData = {
            senderId: senderId,
            senderType: senderType,
            senderName: (sender.name || sender.email || 'Unknown').trim(),
            senderEmail: senderEmail,
            recipientId: recipientIdObj,
            recipientType,
            recipientName: (recipient.name || recipient.email || 'Unknown').trim(),
            recipientEmail: recipientEmail,
            subject: (subject || 'No Subject').trim(),
            message: message.trim(),
            messageType,
            priority,
            category: category || 'user_support',
            status: 'sent',
            sentAt: new Date()
        };
        // Add optional fields only if they exist
        if (relatedRequestId && mongoose_1.default.Types.ObjectId.isValid(relatedRequestId)) {
            communicationData.relatedRequestId = relatedRequestId;
        }
        if (relatedPropertyId && mongoose_1.default.Types.ObjectId.isValid(relatedPropertyId)) {
            communicationData.relatedPropertyId = relatedPropertyId;
        }
        if (attachmentsArray.length > 0) {
            // Validate attachment structure
            const validAttachments = attachmentsArray.filter(att => att && typeof att === 'object' && att.filename && att.path).map(att => ({
                filename: String(att.filename || ''),
                path: String(att.path || ''),
                size: Number(att.size || 0),
                type: String(att.type || 'application/octet-stream')
            }));
            if (validAttachments.length > 0) {
                communicationData.attachments = validAttachments;
            }
        }
        if (tagsArray.length > 0) {
            const validTags = tagsArray.filter(tag => typeof tag === 'string');
            if (validTags.length > 0) {
                communicationData.tags = validTags;
            }
        }
        console.log('📧 Creating communication with data:', {
            senderId: communicationData.senderId,
            recipientId: communicationData.recipientId,
            subject: communicationData.subject,
            messageLength: communicationData.message.length,
            category: communicationData.category,
            senderEmail: communicationData.senderEmail,
            recipientEmail: communicationData.recipientEmail
        });
        let communication;
        try {
            // Validate all required fields before creating
            if (!communicationData.senderId || !communicationData.recipientId) {
                throw new Error('Sender ID and Recipient ID are required');
            }
            if (!communicationData.senderEmail || !communicationData.recipientEmail) {
                throw new Error('Sender email and Recipient email are required');
            }
            if (!communicationData.message || communicationData.message.trim() === '') {
                throw new Error('Message is required');
            }
            communication = yield communication_model_1.default.create(communicationData);
            console.log('✅ Communication created successfully:', communication._id);
        }
        catch (createError) {
            console.error('❌ Error creating communication:', createError);
            if (createError.errors) {
                console.error('❌ Validation errors:', JSON.stringify(createError.errors, null, 2));
            }
            if (createError.message) {
                console.error('❌ Error message:', createError.message);
            }
            console.error('❌ Communication data that failed:', JSON.stringify(communicationData, null, 2));
            // Return a more helpful error message
            return res.status(400).json({
                success: false,
                message: createError.message || 'Failed to create communication',
                error: process.env.NODE_ENV === 'development' ? createError.message : undefined
            });
        }
        // Real-time notification to recipient (optional, don't fail if Socket.IO is not available)
        try {
            const io = (0, socket_1.getSocketIO)();
            const recipientRoom = `user_${recipientIdObj}`;
            // Emit notification event
            io.to(recipientRoom).emit('notification', {
                type: 'communication_received',
                communicationId: communication._id,
                message: `New ${messageType} from ${sender.name || sender.email}: ${subject}`,
                communication: {
                    id: communication._id,
                    from: sender.name || sender.email,
                    fromEmail: senderEmail,
                    subject: subject || 'No Subject',
                    preview: message ? (message.length > 100 ? message.substring(0, 100) + '...' : message) : '',
                    date: new Date().toISOString()
                }
            });
            // Also emit direct communication_received event for easier handling
            io.to(recipientRoom).emit('communication_received', {
                communicationId: communication._id,
                senderId: sender._id,
                senderName: sender.name || sender.email,
                senderEmail: senderEmail,
                subject: subject || 'No Subject',
                message: message,
                timestamp: new Date().toISOString()
            });
            console.log('✅ Socket notification sent to room:', recipientRoom);
        }
        catch (socketError) {
            console.warn('⚠️ Socket.IO not available, skipping notification:', socketError.message);
            // Don't fail the request if Socket.IO fails
        }
        res.status(201).json({
            success: true,
            data: communication,
            message: 'Communication sent successfully'
        });
    }
    catch (err) {
        console.error('sendCommunication error:', err);
        console.error('Error details:', {
            message: err.message,
            stack: err.stack,
            name: err.name,
            code: err.code
        });
        res.status(500).json({
            success: false,
            message: 'Failed to send communication',
            error: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
        });
    }
});
exports.sendCommunication = sendCommunication;
// Get My Communications (as sender or recipient)
const getMyCommunications = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    try {
        const { page = 1, limit = 10, category, status, priority } = req.query;
        const { skip } = getPagination(Number(page), Number(limit));
        const filter = {
            $or: [
                { senderId: (_a = req.user) === null || _a === void 0 ? void 0 : _a.id },
                { recipientId: (_b = req.user) === null || _b === void 0 ? void 0 : _b.id }
            ]
        };
        if (category)
            filter.category = category;
        if (status)
            filter.status = status;
        if (priority)
            filter.priority = priority;
        const communications = yield communication_model_1.default.find(filter)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(Number(limit));
        const total = yield communication_model_1.default.countDocuments(filter);
        res.json({
            success: true,
            data: communications,
            pagination: {
                page: Number(page),
                limit: Number(limit),
                total,
                pages: Math.ceil(total / Number(limit))
            }
        });
    }
    catch (err) {
        console.error('getMyCommunications error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch communications',
            error: err.message
        });
    }
});
exports.getMyCommunications = getMyCommunications;
// Get All Communications (Admin)
const getCommunications = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { page = 1, limit = 10, category, status, priority, senderType, recipientType } = req.query;
        const { skip } = getPagination(Number(page), Number(limit));
        const filter = {};
        if (category)
            filter.category = category;
        if (status)
            filter.status = status;
        if (priority)
            filter.priority = priority;
        if (senderType)
            filter.senderType = senderType;
        if (recipientType)
            filter.recipientType = recipientType;
        const communications = yield communication_model_1.default.find(filter)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(Number(limit));
        const total = yield communication_model_1.default.countDocuments(filter);
        res.json({
            success: true,
            data: communications,
            pagination: {
                page: Number(page),
                limit: Number(limit),
                total,
                pages: Math.ceil(total / Number(limit))
            }
        });
    }
    catch (err) {
        console.error('getCommunications error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch communications',
            error: err.message
        });
    }
});
exports.getCommunications = getCommunications;
// Get Communication by ID
const getCommunicationById = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    try {
        const { id } = req.params;
        const communication = yield communication_model_1.default.findOne({
            _id: id,
            $or: [
                { senderId: (_a = req.user) === null || _a === void 0 ? void 0 : _a.id },
                { recipientId: (_b = req.user) === null || _b === void 0 ? void 0 : _b.id }
            ]
        });
        if (!communication) {
            return res.status(404).json({
                success: false,
                message: 'Communication not found'
            });
        }
        res.json({
            success: true,
            data: communication
        });
    }
    catch (err) {
        console.error('getCommunicationById error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch communication',
            error: err.message
        });
    }
});
exports.getCommunicationById = getCommunicationById;
// Mark Communication as Read
const markAsRead = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const { id } = req.params;
        const communication = yield communication_model_1.default.findOneAndUpdate({
            _id: id,
            recipientId: (_a = req.user) === null || _a === void 0 ? void 0 : _a.id
        }, {
            status: 'read',
            readAt: new Date()
        }, { new: true });
        if (!communication) {
            return res.status(404).json({
                success: false,
                message: 'Communication not found'
            });
        }
        res.json({
            success: true,
            data: communication,
            message: 'Communication marked as read'
        });
    }
    catch (err) {
        console.error('markAsRead error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to mark communication as read',
            error: err.message
        });
    }
});
exports.markAsRead = markAsRead;
// Get Communication Stats
const getCommunicationStats = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const stats = yield communication_model_1.default.aggregate([
            {
                $group: {
                    _id: '$status',
                    count: { $sum: 1 }
                }
            }
        ]);
        const categoryStats = yield communication_model_1.default.aggregate([
            {
                $group: {
                    _id: '$category',
                    count: { $sum: 1 }
                }
            }
        ]);
        const priorityStats = yield communication_model_1.default.aggregate([
            {
                $group: {
                    _id: '$priority',
                    count: { $sum: 1 }
                }
            }
        ]);
        const totalCommunications = yield communication_model_1.default.countDocuments();
        const sentCommunications = yield communication_model_1.default.countDocuments({ status: 'sent' });
        const readCommunications = yield communication_model_1.default.countDocuments({ status: 'read' });
        res.json({
            success: true,
            data: {
                total: totalCommunications,
                sent: sentCommunications,
                read: readCommunications,
                statusBreakdown: stats,
                categoryBreakdown: categoryStats,
                priorityBreakdown: priorityStats
            }
        });
    }
    catch (err) {
        console.error('getCommunicationStats error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch communication stats',
            error: err.message
        });
    }
});
exports.getCommunicationStats = getCommunicationStats;
// Get Admin Communication Stats
const getAdminCommunicationStats = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const today = new Date();
        const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
        const startOfWeek = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay());
        const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
        const todayStats = yield communication_model_1.default.countDocuments({
            createdAt: { $gte: startOfDay }
        });
        const weekStats = yield communication_model_1.default.countDocuments({
            createdAt: { $gte: startOfWeek }
        });
        const monthStats = yield communication_model_1.default.countDocuments({
            createdAt: { $gte: startOfMonth }
        });
        const unreadCount = yield communication_model_1.default.countDocuments({
            status: 'sent'
        });
        res.json({
            success: true,
            data: {
                today: todayStats,
                thisWeek: weekStats,
                thisMonth: monthStats,
                unread: unreadCount
            }
        });
    }
    catch (err) {
        console.error('getAdminCommunicationStats error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch admin communication stats',
            error: err.message
        });
    }
});
exports.getAdminCommunicationStats = getAdminCommunicationStats;
// Upload communication attachments
const uploadCommunicationAttachments = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        console.log('📎 uploadCommunicationAttachments called');
        if (!req.files || (Array.isArray(req.files) && req.files.length === 0)) {
            return res.status(400).json({
                success: false,
                message: 'No files uploaded'
            });
        }
        // Handle both array and single file cases
        let files = [];
        if (Array.isArray(req.files)) {
            files = req.files;
        }
        else if (req.files && typeof req.files === 'object') {
            // If it's an object with fieldnames, extract all files
            files = Object.values(req.files).flat();
        }
        if (files.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'No files found'
            });
        }
        console.log('📎 Processing', files.length, 'attachment files');
        // Upload files to Azure Blob Storage
        const uploadedFiles = yield Promise.all(files.map((file) => __awaiter(void 0, void 0, void 0, function* () {
            try {
                if (!file.buffer) {
                    throw new Error('File buffer is missing');
                }
                console.log('📎 Uploading attachment to Azure:', file.originalname);
                const azureUrl = yield (0, uploadToAzure_1.uploadToAzure)(file.buffer, file.originalname, file.mimetype, 'communications');
                return {
                    filename: file.originalname,
                    path: azureUrl,
                    size: file.size,
                    type: file.mimetype
                };
            }
            catch (uploadError) {
                console.error('❌ Error uploading attachment:', uploadError);
                throw new Error(`Failed to upload ${file.originalname}: ${uploadError.message}`);
            }
        })));
        console.log('✅ Upload successful, returning', uploadedFiles.length, 'files');
        res.json({
            success: true,
            message: 'Attachments uploaded successfully',
            data: uploadedFiles
        });
    }
    catch (error) {
        console.error('❌ uploadCommunicationAttachments error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to upload attachments',
            error: error.message
        });
    }
});
exports.uploadCommunicationAttachments = uploadCommunicationAttachments;
// Download attachment via proxy (to avoid CORS issues)
const downloadAttachment = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { url } = req.query;
        if (!url || typeof url !== 'string') {
            return res.status(400).json({
                success: false,
                message: 'File URL is required'
            });
        }
        console.log('📥 Downloading attachment via proxy:', url);
        // Fetch the file from Azure Blob Storage
        const response = yield fetch(url, {
            method: 'GET',
            headers: {
                'Accept': '*/*'
            }
        });
        if (!response.ok) {
            return res.status(response.status).json({
                success: false,
                message: 'Failed to fetch file from storage'
            });
        }
        // Get the file content
        const buffer = yield response.arrayBuffer();
        const contentType = response.headers.get('content-type') || 'application/octet-stream';
        // Extract filename from URL
        const urlParts = url.split('/');
        const filename = urlParts[urlParts.length - 1] || 'attachment';
        // Set headers for download
        res.setHeader('Content-Type', contentType);
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.setHeader('Content-Length', buffer.byteLength);
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET');
        // Send the file
        res.send(Buffer.from(buffer));
    }
    catch (error) {
        console.error('❌ downloadAttachment error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to download attachment',
            error: error.message
        });
    }
});
exports.downloadAttachment = downloadAttachment;
