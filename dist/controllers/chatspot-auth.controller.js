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
exports.getProfile = exports.logout = exports.register = exports.login = exports.loginWithMainCredentials = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const user_model_1 = __importDefault(require("../models/user.model"));
const chatspot_user_model_1 = __importDefault(require("../models/chatspot-user.model"));
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';
// Login with main SeaHome credentials
const loginWithMainCredentials = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { email, name } = req.body;
        if (!email || !name) {
            return res.status(400).json({
                success: false,
                message: 'Email and name are required'
            });
        }
        // First, check if user exists in main users collection
        const mainUser = yield user_model_1.default.findOne({ email });
        if (!mainUser) {
            return res.status(404).json({
                success: false,
                message: 'User not found in SeaHome system'
            });
        }
        // Check if ChatSpot user already exists
        let chatspotUser = yield chatspot_user_model_1.default.findOne({ email });
        if (!chatspotUser) {
            // Create new ChatSpot user
            chatspotUser = new chatspot_user_model_1.default({
                name: mainUser.name || name,
                email: mainUser.email,
                status: 'online',
                mainUserId: mainUser._id,
                role: mainUser.role || 'user'
            });
            yield chatspotUser.save();
        }
        else {
            // Update existing ChatSpot user
            chatspotUser.name = mainUser.name || name;
            chatspotUser.status = 'online';
            chatspotUser.mainUserId = mainUser._id;
            chatspotUser.role = mainUser.role || 'user';
            yield chatspotUser.save();
        }
        // Generate JWT token
        const token = jsonwebtoken_1.default.sign({
            id: chatspotUser._id,
            email: chatspotUser.email,
            role: chatspotUser.role,
            mainUserId: mainUser._id
        }, JWT_SECRET, { expiresIn: '7d' });
        res.json({
            success: true,
            data: {
                token,
                user: {
                    _id: chatspotUser._id,
                    name: chatspotUser.name,
                    email: chatspotUser.email,
                    status: chatspotUser.status,
                    role: chatspotUser.role,
                    mainUserId: mainUser._id
                }
            }
        });
    }
    catch (error) {
        console.error('ChatSpot login error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});
exports.loginWithMainCredentials = loginWithMainCredentials;
// Regular ChatSpot login
const login = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Email and password are required'
            });
        }
        // Find ChatSpot user
        const chatspotUser = yield chatspot_user_model_1.default.findOne({ email });
        if (!chatspotUser) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }
        // Check password
        const isPasswordValid = yield bcryptjs_1.default.compare(password, chatspotUser.password || '');
        if (!isPasswordValid) {
            return res.status(401).json({
                success: false,
                message: 'Invalid password'
            });
        }
        // Update status to online
        chatspotUser.status = 'online';
        yield chatspotUser.save();
        // Generate JWT token
        const token = jsonwebtoken_1.default.sign({
            id: chatspotUser._id,
            email: chatspotUser.email,
            role: chatspotUser.role
        }, JWT_SECRET, { expiresIn: '7d' });
        res.json({
            success: true,
            data: {
                token,
                user: {
                    _id: chatspotUser._id,
                    name: chatspotUser.name,
                    email: chatspotUser.email,
                    status: chatspotUser.status,
                    role: chatspotUser.role
                }
            }
        });
    }
    catch (error) {
        console.error('ChatSpot login error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});
exports.login = login;
// Register new ChatSpot user
const register = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { name, email, password } = req.body;
        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Name, email, and password are required'
            });
        }
        // Check if user already exists
        const existingUser = yield chatspot_user_model_1.default.findOne({ email });
        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: 'User already exists'
            });
        }
        // Hash password
        const hashedPassword = yield bcryptjs_1.default.hash(password, 12);
        // Create new ChatSpot user
        const chatspotUser = new chatspot_user_model_1.default({
            name,
            email,
            password: hashedPassword,
            status: 'online',
            role: 'user'
        });
        yield chatspotUser.save();
        // Generate JWT token
        const token = jsonwebtoken_1.default.sign({
            id: chatspotUser._id,
            email: chatspotUser.email,
            role: chatspotUser.role
        }, JWT_SECRET, { expiresIn: '7d' });
        res.status(201).json({
            success: true,
            data: {
                token,
                user: {
                    _id: chatspotUser._id,
                    name: chatspotUser.name,
                    email: chatspotUser.email,
                    status: chatspotUser.status,
                    role: chatspotUser.role
                }
            }
        });
    }
    catch (error) {
        console.error('ChatSpot registration error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});
exports.register = register;
// Logout
const logout = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.userId;
        if (userId) {
            // Update user status to offline
            yield chatspot_user_model_1.default.findByIdAndUpdate(userId, { status: 'offline' });
        }
        res.json({
            success: true,
            message: 'Logged out successfully'
        });
    }
    catch (error) {
        console.error('ChatSpot logout error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});
exports.logout = logout;
// Get current user profile
const getProfile = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.userId;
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
    catch (error) {
        console.error('Get profile error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});
exports.getProfile = getProfile;
