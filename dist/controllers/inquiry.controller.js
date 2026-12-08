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
exports.getInquiryAnalytics = exports.deleteInquiry = exports.updateInquiryStatus = exports.getCompanyInquiries = exports.getMyInquiries = exports.getAllInquiries = exports.createInquiry = void 0;
const inquiry_model_1 = __importDefault(require("../models/inquiry.model"));
const apartment_model_1 = __importDefault(require("../models/apartment.model"));
const socket_1 = require("../utils/socket");
const getPagination = (req) => {
    const page = parseInt(req.query.page || '1', 10);
    const limit = parseInt(req.query.limit || '10', 10);
    const skip = (page - 1) * limit;
    return { page, limit, skip };
};
// Create Inquiry (User)
const createInquiry = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        if (!req.user)
            return res.status(401).json({ message: 'Unauthorized' });
        const { apartmentId, message } = req.body;
        const apartment = yield apartment_model_1.default.findById(apartmentId).select('title company');
        if (!apartment) {
            return res.status(404).json({ message: 'Apartment not found' });
        }
        const inquiry = yield inquiry_model_1.default.create({
            user: req.user.id,
            apartment: apartmentId,
            message,
        });
        // Real-time notifications
        const io = (0, socket_1.getSocketIO)();
        const companyRoom = `user_${apartment.company}`;
        const adminRoom = `role_admin`;
        io.to(companyRoom).emit('notification', {
            type: 'inquiry_created',
            apartmentId,
            inquiryId: inquiry._id,
            message: `A new inquiry was created for apartment "${apartment.title}".`
        });
        io.to(adminRoom).emit('notification', {
            type: 'inquiry_created_admin',
            inquiryId: inquiry._id,
            message: `New inquiry for apartment "${apartment.title}".`
        });
        res.status(201).json({ success: true, data: inquiry });
    }
    catch (err) {
        console.error('createInquiry error:', err.message || err);
        res.status(500).json({ message: 'Failed to create inquiry' });
    }
});
exports.createInquiry = createInquiry;
// Get All Inquiries (Admin)
// export const getAllInquiries = async (req: AuthedRequest, res: Response) => {
//   try {
//     if (!req.user || req.user.role !== 'admin') {
//       return res.status(403).json({ message: 'Admin access only' });
//     }
//     const inquiries = await Inquiry.find()
//       .populate('user', 'name email')
//       .populate('apartment', 'title location company');
//     res.json({ success: true, data: inquiries });
//   } catch (err: any) {
//     console.error('getAllInquiries error:', err.message || err);
//     res.status(500).json({ message: 'Failed to fetch inquiries' });
//   }
// };
const getAllInquiries = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        if (!req.user || (req.user.role !== 'admin' && req.user.role !== 'marketing')) {
            return res.status(403).json({ message: 'Admin or Marketing access only' });
        }
        const { status } = req.query;
        const { page, limit, skip } = getPagination(req);
        const filter = { deletedAt: null };
        if (status && ['pending', 'replied', 'closed'].includes(status)) {
            filter.status = status;
        }
        const [total, inquiries] = yield Promise.all([
            inquiry_model_1.default.countDocuments(filter),
            inquiry_model_1.default.find(filter)
                .populate('user', 'name email')
                .populate('apartment', 'title location company')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit),
        ]);
        res.json({
            success: true,
            data: inquiries,
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit),
            },
        });
    }
    catch (err) {
        console.error('getAllInquiries error:', err.message || err);
        res.status(500).json({ message: 'Failed to fetch inquiries' });
    }
});
exports.getAllInquiries = getAllInquiries;
// Get Inquiries of Logged-in User
// export const getMyInquiries = async (req: AuthedRequest, res: Response) => {
//   try {
//     if (!req.user) return res.status(401).json({ message: 'Unauthorized' });
//     const inquiries = await Inquiry.find({ user: req.user.id })
//       .populate('apartment', 'title location company');
//     res.json({ success: true, data: inquiries });
//   } catch (err: any) {
//     console.error('getMyInquiries error:', err.message || err);
//     res.status(500).json({ message: 'Failed to fetch inquiries' });
//   }
// };
const getMyInquiries = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        if (!req.user)
            return res.status(401).json({ message: 'Unauthorized' });
        const { status } = req.query;
        const { page, limit, skip } = getPagination(req);
        const filter = { user: req.user.id, deletedAt: null };
        if (status && ['pending', 'replied', 'closed'].includes(status)) {
            filter.status = status;
        }
        const [total, inquiries] = yield Promise.all([
            inquiry_model_1.default.countDocuments(filter),
            inquiry_model_1.default.find(filter)
                .populate('apartment', 'title location company')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit),
        ]);
        res.json({
            success: true,
            data: inquiries,
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit),
            },
        });
    }
    catch (err) {
        console.error('getMyInquiries error:', err.message || err);
        res.status(500).json({ message: 'Failed to fetch inquiries' });
    }
});
exports.getMyInquiries = getMyInquiries;
// Get Inquiries for Company Apartments
// export const getCompanyInquiries = async (req: AuthedRequest, res: Response) => {
//   try {
//     if (!req.user || req.user.role !== 'company') {
//       return res.status(403).json({ message: 'Company access only' });
//     }
//     const inquiries = await Inquiry.find()
//       .populate({
//         path: 'apartment',
//         match: { company: req.user.id },
//         select: 'title location'
//       })
//       .populate('user', 'name email');
//     const companyInquiries = inquiries.filter(i => i.apartment != null);
//     res.json({ success: true, data: companyInquiries });
//   } catch (err: any) {
//     console.error('getCompanyInquiries error:', err.message || err);
//     res.status(500).json({ message: 'Failed to fetch inquiries' });
//   }
// };
const getCompanyInquiries = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        if (!req.user || req.user.role !== 'company') {
            return res.status(403).json({ message: 'Company access only' });
        }
        const { status } = req.query;
        const { page, limit, skip } = getPagination(req);
        const companyApartments = yield apartment_model_1.default.find({ company: req.user.id }, { _id: 1 });
        const apartmentIds = companyApartments.map((a) => a._id);
        const filter = { apartment: { $in: apartmentIds }, deletedAt: null };
        if (status && ['pending', 'replied', 'closed'].includes(status)) {
            filter.status = status;
        }
        const [total, inquiries] = yield Promise.all([
            inquiry_model_1.default.countDocuments(filter),
            inquiry_model_1.default.find(filter)
                .populate('user', 'name email')
                .populate('apartment', 'title location')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit),
        ]);
        res.json({
            success: true,
            data: inquiries,
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit),
            },
        });
    }
    catch (err) {
        console.error('getCompanyInquiries error:', err.message || err);
        res.status(500).json({ message: 'Failed to fetch inquiries' });
    }
});
exports.getCompanyInquiries = getCompanyInquiries;
// Update Inquiry Status (Admin or Company)
const updateInquiryStatus = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    try {
        const { id } = req.params;
        const { status } = req.body;
        if (!['pending', 'replied', 'closed'].includes(status)) {
            return res.status(400).json({ message: 'Invalid status' });
        }
        const inquiry = yield inquiry_model_1.default.findById(id).populate('apartment');
        if (!inquiry)
            return res.status(404).json({ message: 'Inquiry not found' });
        // Only admin or company that owns the apartment can update
        if (((_a = req.user) === null || _a === void 0 ? void 0 : _a.role) !== 'admin') {
            const apartment = inquiry.apartment;
            if (!apartment || apartment.company.toString() !== ((_b = req.user) === null || _b === void 0 ? void 0 : _b.id)) {
                return res.status(403).json({ message: 'Access denied' });
            }
        }
        inquiry.status = status;
        yield inquiry.save();
        const io = (0, socket_1.getSocketIO)();
        io.to(`user_${inquiry.user}`).emit('notification', {
            type: 'inquiry_status_updated',
            inquiryId: inquiry._id,
            message: `Your inquiry status is updated to ${status}.`
        });
        res.json({ success: true, data: inquiry });
    }
    catch (err) {
        console.error('updateInquiryStatus error:', err.message || err);
        res.status(500).json({ message: 'Failed to update inquiry' });
    }
});
exports.updateInquiryStatus = updateInquiryStatus;
// Delete Inquiry (Admin Only)
const deleteInquiry = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        if (!req.user || req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Admin access only' });
        }
        const { id } = req.params;
        const inquiry = yield inquiry_model_1.default.findById(id);
        if (!inquiry || inquiry.deletedAt) {
            return res.status(404).json({ message: 'Inquiry not found' });
        }
        inquiry.deletedAt = new Date();
        yield inquiry.save();
        res.json({ success: true, message: 'Inquiry soft deleted' });
    }
    catch (err) {
        console.error('deleteInquiry error:', err.message || err);
        res.status(500).json({ message: 'Failed to delete inquiry' });
    }
});
exports.deleteInquiry = deleteInquiry;
// Get Inquiry Analytics (Admin)
const getInquiryAnalytics = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        if (!req.user || (req.user.role !== 'admin' && req.user.role !== 'marketing')) {
            return res.status(403).json({ success: false, message: 'Admin or Marketing access only' });
        }
        const totalInquiries = yield inquiry_model_1.default.countDocuments({ deletedAt: null });
        const pendingInquiries = yield inquiry_model_1.default.countDocuments({ status: 'pending', deletedAt: null });
        const repliedInquiries = yield inquiry_model_1.default.countDocuments({ status: 'replied', deletedAt: null });
        const closedInquiries = yield inquiry_model_1.default.countDocuments({ status: 'closed', deletedAt: null });
        // Get inquiries from last 30 days
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        const recentInquiries = yield inquiry_model_1.default.countDocuments({
            createdAt: { $gte: thirtyDaysAgo },
            deletedAt: null
        });
        res.json({
            success: true,
            data: {
                totalInquiries,
                pendingInquiries,
                repliedInquiries,
                closedInquiries,
                recentInquiries
            }
        });
    }
    catch (err) {
        console.error('getInquiryAnalytics error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch inquiry analytics',
            error: err.message
        });
    }
});
exports.getInquiryAnalytics = getInquiryAnalytics;
