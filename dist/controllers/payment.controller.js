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
exports.updatePaymentStatus = exports.getAllPayments = exports.sendPaymentDetails = exports.getUserPayments = void 0;
const payment_model_1 = __importDefault(require("../models/payment.model"));
const user_model_1 = __importDefault(require("../models/user.model"));
// Get all payments for a user
const getUserPayments = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c;
    try {
        const userId = ((_a = req.user) === null || _a === void 0 ? void 0 : _a.userId) || ((_b = req.user) === null || _b === void 0 ? void 0 : _b.id) || ((_c = req.user) === null || _c === void 0 ? void 0 : _c._id);
        if (!userId) {
            return res.status(401).json({
                success: false,
                message: 'User not authenticated'
            });
        }
        const payments = yield payment_model_1.default.find({ userId })
            .sort({ dueDate: -1, createdAt: -1 })
            .populate('sentBy', 'name email')
            .populate('propertyId', 'title location rent');
        res.json({
            success: true,
            data: payments
        });
    }
    catch (error) {
        console.error('Get user payments error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch payments',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
});
exports.getUserPayments = getUserPayments;
// Admin: Send payment details to user
const sendPaymentDetails = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c;
    try {
        const adminId = ((_a = req.user) === null || _a === void 0 ? void 0 : _a.userId) || ((_b = req.user) === null || _b === void 0 ? void 0 : _b.id) || ((_c = req.user) === null || _c === void 0 ? void 0 : _c._id);
        const admin = yield user_model_1.default.findById(adminId);
        if (!admin || admin.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Only admins can send payment details'
            });
        }
        const { userId, propertyId, propertyName, paymentType, amount, dueDate, description, notes, monthlyRentDetails, initialCostDetails } = req.body;
        if (!userId || !paymentType || !amount || !dueDate) {
            return res.status(400).json({
                success: false,
                message: 'userId, paymentType, amount, and dueDate are required'
            });
        }
        // Validate user exists
        const user = yield user_model_1.default.findById(userId);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }
        // Create payment record
        const payment = new payment_model_1.default({
            userId,
            propertyId,
            propertyName,
            paymentType,
            amount,
            dueDate: new Date(dueDate),
            status: 'pending',
            description,
            notes,
            monthlyRentDetails,
            initialCostDetails,
            sentBy: adminId,
            sentAt: new Date()
        });
        yield payment.save();
        // Populate before sending response
        yield payment.populate('sentBy', 'name email');
        if (propertyId) {
            yield payment.populate('propertyId', 'title location');
        }
        res.json({
            success: true,
            message: 'Payment details sent successfully',
            data: payment
        });
    }
    catch (error) {
        console.error('Send payment details error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to send payment details',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
});
exports.sendPaymentDetails = sendPaymentDetails;
// Admin: Get all payments (for admin dashboard)
const getAllPayments = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c;
    try {
        const adminId = ((_a = req.user) === null || _a === void 0 ? void 0 : _a.userId) || ((_b = req.user) === null || _b === void 0 ? void 0 : _b.id) || ((_c = req.user) === null || _c === void 0 ? void 0 : _c._id);
        const admin = yield user_model_1.default.findById(adminId);
        if (!admin || admin.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Only admins can view all payments'
            });
        }
        const { userId, status, paymentType } = req.query;
        const filter = {};
        if (userId)
            filter.userId = userId;
        if (status)
            filter.status = status;
        if (paymentType)
            filter.paymentType = paymentType;
        const payments = yield payment_model_1.default.find(filter)
            .sort({ dueDate: -1, createdAt: -1 })
            .populate('userId', 'name email')
            .populate('sentBy', 'name email')
            .populate('propertyId', 'title location rent');
        res.json({
            success: true,
            data: payments
        });
    }
    catch (error) {
        console.error('Get all payments error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch payments',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
});
exports.getAllPayments = getAllPayments;
// Update payment status (mark as paid, etc.)
const updatePaymentStatus = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c;
    try {
        const userId = ((_a = req.user) === null || _a === void 0 ? void 0 : _a.userId) || ((_b = req.user) === null || _b === void 0 ? void 0 : _b.id) || ((_c = req.user) === null || _c === void 0 ? void 0 : _c._id);
        const { paymentId } = req.params;
        const { status, paymentMethod, transactionId } = req.body;
        if (!paymentId || !status) {
            return res.status(400).json({
                success: false,
                message: 'paymentId and status are required'
            });
        }
        const payment = yield payment_model_1.default.findById(paymentId);
        if (!payment) {
            return res.status(404).json({
                success: false,
                message: 'Payment not found'
            });
        }
        // Check if user owns this payment or is admin
        const user = yield user_model_1.default.findById(userId);
        const isOwner = payment.userId.toString() === userId;
        const isAdmin = (user === null || user === void 0 ? void 0 : user.role) === 'admin';
        if (!isOwner && !isAdmin) {
            return res.status(403).json({
                success: false,
                message: 'You do not have permission to update this payment'
            });
        }
        payment.status = status;
        if (paymentMethod)
            payment.paymentMethod = paymentMethod;
        if (transactionId)
            payment.transactionId = transactionId;
        if (status === 'paid') {
            payment.paidDate = new Date();
        }
        yield payment.save();
        res.json({
            success: true,
            message: 'Payment status updated successfully',
            data: payment
        });
    }
    catch (error) {
        console.error('Update payment status error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update payment status',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
});
exports.updatePaymentStatus = updatePaymentStatus;
