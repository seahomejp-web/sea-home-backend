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
exports.updateUser = exports.changeSeaHomeEmail = exports.findUserBySeahomeEmail = exports.searchUsersByEmail = exports.checkSeahomeEmailAvailability = exports.generateSeaHomeCredentials = exports.getAgents = exports.softDeleteUser = exports.getUserProfile = exports.getUsers = void 0;
const user_model_1 = __importDefault(require("../models/user.model"));
const getUsers = (_req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const users = yield user_model_1.default.find({ deletedAt: null });
        res.json({ success: true, data: users });
    }
    catch (_a) {
        res.status(500).json({ message: 'Failed to fetch users' });
    }
});
exports.getUsers = getUsers;
const getUserProfile = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const userObj = req.user;
        const userId = (userObj === null || userObj === void 0 ? void 0 : userObj.id) || (userObj === null || userObj === void 0 ? void 0 : userObj.userId) || (userObj === null || userObj === void 0 ? void 0 : userObj._id);
        console.log('🔍 getUserProfile called:', {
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
        console.log(`🔍 Looking up user with ID: ${userIdString}`);
        const user = yield user_model_1.default.findById(userIdString)
            .select('-password -otp -otpExpiry -resetToken -resetTokenExpiry')
            .lean()
            .exec();
        if (!user) {
            console.warn(`⚠️ User not found for ID: ${userIdString}`);
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }
        console.log(`✅ User profile found for ID: ${userIdString}`);
        res.json({
            success: true,
            data: user
        });
    }
    catch (error) {
        console.error('❌ Get user profile error:', error);
        console.error('❌ Error message:', error.message);
        console.error('❌ Error stack:', error.stack);
        console.error('❌ Error name:', error.name);
        // Check if it's a MongoDB connection error
        if (error.name === 'MongoServerError' || ((_a = error.message) === null || _a === void 0 ? void 0 : _a.includes('Mongo'))) {
            console.error('❌ MongoDB connection error detected');
            return res.status(500).json({
                success: false,
                message: 'Database connection error. Please try again later.',
                error: 'Database error'
            });
        }
        res.status(500).json({
            success: false,
            message: 'Failed to fetch user profile',
            error: error.message || 'Unknown error'
        });
    }
});
exports.getUserProfile = getUserProfile;
const softDeleteUser = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        yield user_model_1.default.findByIdAndUpdate(id, { deletedAt: new Date() });
        res.json({ message: 'User soft deleted' });
    }
    catch (_a) {
        res.status(500).json({ message: 'Failed to delete user' });
    }
});
exports.softDeleteUser = softDeleteUser;
const getAgents = (_req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        console.log('🔍 getAgents called');
        const agents = yield user_model_1.default.find({
            role: { $in: ['agent', 'company'] },
            deletedAt: null
        })
            .select('_id name email phone role avatar')
            .lean()
            .exec();
        // Ensure we return an array even if query fails
        const safeAgents = Array.isArray(agents) ? agents : [];
        console.log(`✅ Found ${safeAgents.length} agents`);
        res.json({
            success: true,
            data: safeAgents
        });
    }
    catch (error) {
        console.error('❌ Get agents error:', error);
        console.error('❌ Error stack:', error.stack);
        // Return empty array instead of failing completely
        res.json({
            success: true,
            data: [],
            message: 'No agents found or error occurred'
        });
    }
});
exports.getAgents = getAgents;
// Generate SeaHome credentials for a user
const generateSeaHomeCredentials = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    try {
        const { id } = req.params;
        const requesterId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
        if (!requesterId || requesterId !== id) {
            return res.status(401).json({ success: false, message: 'Unauthorized' });
        }
        const user = yield user_model_1.default.findById(id);
        if (!user)
            return res.status(404).json({ success: false, message: 'User not found' });
        if (user.seahomeEmail && user.seahomeId) {
            return res.json({ success: true, data: { seahomeEmail: user.seahomeEmail, seahomeId: user.seahomeId } });
        }
        // Simple generator (replace with real provisioning later)
        const base = ((_b = user.name) === null || _b === void 0 ? void 0 : _b.toLowerCase().replace(/[^a-z0-9.]/g, '.')) || 'user';
        const unique = Math.random().toString(36).slice(2, 7);
        const seahomeEmail = `${base}.${unique}@seahomenet.com`;
        const seahomeId = `SHN-${Date.now().toString().slice(-6)}-${unique.toUpperCase()}`;
        user.seahomeEmail = seahomeEmail;
        user.seahomeId = seahomeId;
        yield user.save();
        res.json({ success: true, data: { seahomeEmail, seahomeId } });
    }
    catch (error) {
        console.error('❌ generateSeaHomeCredentials error:', error);
        res.status(500).json({ success: false, message: 'Failed to generate SeaHome email' });
    }
});
exports.generateSeaHomeCredentials = generateSeaHomeCredentials;
// Change SeaHome email name
// Check if SeaHome email is available
const checkSeahomeEmailAvailability = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { emailName } = req.body;
        if (!emailName || !/^[a-zA-Z0-9.]{3,20}$/.test(emailName)) {
            return res.json({ success: true, available: false });
        }
        const email = `${emailName}@seahomenet.com`;
        // Check if the email is already in use by another user
        const existingUser = yield user_model_1.default.findOne({
            seahomeEmail: email,
            deletedAt: null
        });
        res.json({
            success: true,
            available: !existingUser
        });
    }
    catch (error) {
        console.error('❌ checkSeahomeEmailAvailability error:', error);
        res.json({ success: true, available: true }); // Default to available on error
    }
});
exports.checkSeahomeEmailAvailability = checkSeahomeEmailAvailability;
// Search users by email (for autocomplete)
const searchUsersByEmail = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { query } = req.query;
        if (!query || typeof query !== 'string' || query.length < 1) {
            return res.json({
                success: true,
                data: []
            });
        }
        let searchQuery = query.toLowerCase().trim();
        // If query doesn't contain @, assume it's a partial email name
        // If it contains @, search for full email match
        let emailRegex;
        if (searchQuery.includes('@')) {
            // Full email search
            emailRegex = { $regex: searchQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
        }
        else {
            // Partial email name search - match beginning of email name
            emailRegex = { $regex: `^${searchQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, $options: 'i' };
        }
        // Search for users with seahomeEmail matching the query
        const users = yield user_model_1.default.find({
            $or: [
                { seahomeEmail: emailRegex },
                { email: emailRegex }
            ],
            deletedAt: null,
            seahomeEmail: { $ne: null } // Only users with seahomeEmail
        })
            .select('name email seahomeEmail role')
            .limit(10)
            .sort({ seahomeEmail: 1 });
        // Format results for autocomplete
        const results = users.map(user => ({
            value: user.seahomeEmail || user.email,
            label: `${user.name} (${user.seahomeEmail || user.email})`,
            email: user.seahomeEmail || user.email,
            name: user.name,
            role: user.role
        }));
        res.json({
            success: true,
            data: results
        });
    }
    catch (error) {
        console.error('❌ searchUsersByEmail error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to search users'
        });
    }
});
exports.searchUsersByEmail = searchUsersByEmail;
// Find user by seahomeEmail
const findUserBySeahomeEmail = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { email } = req.query;
        if (!email || typeof email !== 'string') {
            return res.status(400).json({
                success: false,
                message: 'Email parameter is required'
            });
        }
        // Check if it's a seahomenet.com email
        if (!email.includes('@seahomenet.com')) {
            return res.status(400).json({
                success: false,
                message: 'Only @seahomenet.com emails are supported'
            });
        }
        const user = yield user_model_1.default.findOne({
            seahomeEmail: email.toLowerCase(),
            deletedAt: null
        }).select('-password -otp -otpExpiry -resetToken -resetTokenExpiry');
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User with this SeaHome email not found'
            });
        }
        res.json({
            success: true,
            data: user
        });
    }
    catch (error) {
        console.error('❌ findUserBySeahomeEmail error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to find user by email'
        });
    }
});
exports.findUserBySeahomeEmail = findUserBySeahomeEmail;
const changeSeaHomeEmail = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    try {
        const { id } = req.params;
        const requesterId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
        if (!requesterId || requesterId !== id) {
            return res.status(401).json({ success: false, message: 'Unauthorized' });
        }
        const { newEmailName } = req.body;
        if (!newEmailName || !/^[a-zA-Z0-9.]{3,20}$/.test(newEmailName)) {
            return res.status(400).json({ success: false, message: 'Invalid email name' });
        }
        const user = yield user_model_1.default.findById(id);
        if (!user)
            return res.status(404).json({ success: false, message: 'User not found' });
        // Check if email has already been changed
        if (user.seahomeEmailChanged) {
            return res.status(400).json({
                success: false,
                message: 'You can only change your SeaHome email once. Your current email is permanent.'
            });
        }
        // Check if user has a SeaHome email
        if (!user.seahomeEmail) {
            return res.status(400).json({
                success: false,
                message: 'You must create a SeaHome email first before changing it.'
            });
        }
        const newEmail = `${newEmailName}@seahomenet.com`;
        // Check if the new email is already in use by another user
        const existingUser = yield user_model_1.default.findOne({
            seahomeEmail: newEmail,
            _id: { $ne: id },
            deletedAt: null
        });
        if (existingUser) {
            return res.status(400).json({
                success: false,
                message: 'This email is already in use by another user. Please choose a different email name.'
            });
        }
        // Update email and mark as changed
        user.seahomeEmail = newEmail;
        user.seahomeEmailChanged = true;
        yield user.save();
        res.json({
            success: true,
            data: {
                seahomeEmail: user.seahomeEmail,
                seahomeId: user.seahomeId,
                seahomeEmailChanged: user.seahomeEmailChanged
            }
        });
    }
    catch (error) {
        console.error('❌ changeSeaHomeEmail error:', error);
        // Handle duplicate key error (unique constraint violation)
        if (error.code === 11000 && ((_b = error.keyPattern) === null || _b === void 0 ? void 0 : _b.seahomeEmail)) {
            return res.status(400).json({
                success: false,
                message: 'This email is already in use by another user. Please choose a different email name.'
            });
        }
        res.status(500).json({ success: false, message: 'Failed to change SeaHome email' });
    }
});
exports.changeSeaHomeEmail = changeSeaHomeEmail;
// Admin: Update user fields (name, email, phone, visaType)
const updateUser = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const { id } = req.params;
        const requester = req.user;
        // Check if requester is admin
        if (!requester || requester.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Only admins can update user details'
            });
        }
        const { name, email, phone, visaType } = req.body;
        const user = yield user_model_1.default.findById(id);
        if (!user || user.deletedAt) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }
        // Update fields if provided
        if (name !== undefined)
            user.name = name;
        if (email !== undefined) {
            // Check if email is already in use by another user
            const existingUser = yield user_model_1.default.findOne({
                email: email.toLowerCase(),
                _id: { $ne: id },
                deletedAt: null
            });
            if (existingUser) {
                return res.status(400).json({
                    success: false,
                    message: 'Email is already in use by another user'
                });
            }
            user.email = email.toLowerCase();
        }
        if (phone !== undefined)
            user.phone = phone;
        if (visaType !== undefined)
            user.visaType = visaType;
        yield user.save();
        // Return updated user without sensitive data
        const updatedUser = yield user_model_1.default.findById(id)
            .select('-password -otp -otpExpiry -resetToken -resetTokenExpiry')
            .lean();
        res.json({
            success: true,
            message: 'User updated successfully',
            data: updatedUser
        });
    }
    catch (error) {
        console.error('❌ updateUser error:', error);
        // Handle duplicate key error (unique constraint violation)
        if (error.code === 11000 && ((_a = error.keyPattern) === null || _a === void 0 ? void 0 : _a.email)) {
            return res.status(400).json({
                success: false,
                message: 'Email is already in use by another user'
            });
        }
        res.status(500).json({
            success: false,
            message: 'Failed to update user'
        });
    }
});
exports.updateUser = updateUser;
