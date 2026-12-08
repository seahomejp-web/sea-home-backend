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
exports.permanentlyDeleteUser = exports.updateUserRole = exports.approveCompanyRole = void 0;
const user_model_1 = __importDefault(require("../models/user.model"));
const approveCompanyRole = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { userId } = req.params;
        const user = yield user_model_1.default.findById(userId);
        if (!user || user.deletedAt) {
            return res.status(404).json({ message: 'User not found' });
        }
        user.role = 'company';
        yield user.save();
        // Simulate success notification
        console.log(`✅ Admin approved company role for ${user.email}`);
        res.json({ message: 'User role updated to company' });
    }
    catch (_a) {
        res.status(500).json({ message: 'Failed to approve company role' });
    }
});
exports.approveCompanyRole = approveCompanyRole;
const updateUserRole = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { userId } = req.params;
        const { role } = req.body;
        // Validate role
        const validRoles = ['user', 'admin', 'company', 'agent', 'furniture_vendor', 'marketing'];
        if (!validRoles.includes(role)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid role. Must be one of: user, admin, company, agent, furniture_vendor, marketing'
            });
        }
        const user = yield user_model_1.default.findById(userId);
        if (!user || user.deletedAt) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }
        // Store the old role for logging
        const oldRole = user.role;
        // Update the role
        user.role = role;
        // If user is already verified, keep them verified (no need to re-verify email)
        // Only set isVerified to true if they weren't verified before
        if (!user.isVerified) {
            user.isVerified = true;
            // Clear any pending OTP
            user.otp = null;
            user.otpExpiry = null;
        }
        yield user.save();
        console.log(`✅ Admin updated user ${user.email} role from ${oldRole} to ${role}`);
        console.log(`   User verification status: ${user.isVerified ? 'Verified' : 'Not verified'}`);
        res.json({
            success: true,
            message: `User role updated to ${role}`,
            user: {
                id: user._id,
                email: user.email,
                role: user.role,
                isVerified: user.isVerified
            }
        });
    }
    catch (error) {
        console.error('❌ Admin update user role error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update user role'
        });
    }
});
exports.updateUserRole = updateUserRole;
const permanentlyDeleteUser = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const { userId } = req.params;
        const user = yield user_model_1.default.findById(userId);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }
        // Prevent admin from deleting themselves
        const adminId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
        if (adminId === userId) {
            return res.status(400).json({
                success: false,
                message: 'You cannot delete your own account'
            });
        }
        // Store user info for logging before deletion
        const userEmail = user.email;
        const userRole = user.role;
        // Permanently delete the user
        yield user_model_1.default.findByIdAndDelete(userId);
        console.log(`🗑️ Admin permanently deleted user: ${userEmail} (${userRole})`);
        res.json({
            success: true,
            message: `User ${userEmail} has been permanently deleted`
        });
    }
    catch (error) {
        console.error('❌ Admin permanent delete user error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to permanently delete user'
        });
    }
});
exports.permanentlyDeleteUser = permanentlyDeleteUser;
