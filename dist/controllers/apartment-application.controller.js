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
exports.deleteApartmentApplication = exports.updateApartmentApplicationTracking = exports.updateApartmentApplicationStatus = exports.getApartmentApplicationById = exports.getCompanyApartmentApplications = exports.getAllApartmentApplications = exports.getApartmentApplicationsByApartment = exports.getMyApartmentApplications = exports.createApartmentApplication = void 0;
const apartment_application_model_1 = __importDefault(require("../models/apartment-application.model"));
const apartment_model_1 = __importDefault(require("../models/apartment.model"));
const createApartmentApplication = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
        if (!userId)
            return res.status(401).json({ success: false, message: 'Unauthorized' });
        const { apartmentId, personalInfo, employmentInfo, emergencyContactJapan, emergencyContactHomeCountry, documents } = req.body;
        const apartment = yield apartment_model_1.default.findById(apartmentId);
        if (!apartment)
            return res.status(404).json({ success: false, message: 'Apartment not found' });
        const application = yield apartment_application_model_1.default.create({
            user: userId,
            apartment: apartmentId,
            personalInfo,
            employmentInfo,
            emergencyContactJapan,
            emergencyContactHomeCountry,
            documents,
            status: 'pending'
        });
        return res.status(201).json({ success: true, data: application });
    }
    catch (err) {
        console.error('createApartmentApplication error:', err);
        return res.status(500).json({ success: false, message: 'Failed to create apartment application' });
    }
});
exports.createApartmentApplication = createApartmentApplication;
const getMyApartmentApplications = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
        if (!userId)
            return res.status(401).json({ success: false, message: 'Unauthorized' });
        const apps = yield apartment_application_model_1.default.find({ user: userId })
            .populate('apartment')
            .populate('reviewedBy', 'name email')
            .sort({ createdAt: -1 });
        return res.json({ success: true, data: apps });
    }
    catch (err) {
        console.error('getMyApartmentApplications error:', err);
        return res.status(500).json({ success: false, message: 'Failed to fetch applications' });
    }
});
exports.getMyApartmentApplications = getMyApartmentApplications;
const getApartmentApplicationsByApartment = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { apartmentId } = req.params;
        const apps = yield apartment_application_model_1.default.find({ apartment: apartmentId }).sort({ createdAt: -1 });
        return res.json({ success: true, data: apps });
    }
    catch (err) {
        console.error('getApartmentApplicationsByApartment error:', err);
        return res.status(500).json({ success: false, message: 'Failed to fetch applications' });
    }
});
exports.getApartmentApplicationsByApartment = getApartmentApplicationsByApartment;
const getAllApartmentApplications = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const apps = yield apartment_application_model_1.default.find({})
            .populate('apartment', 'title location rent layout area images propertyAddress')
            .populate({
            path: 'apartment',
            populate: {
                path: 'company',
                select: 'name email phone'
            }
        })
            .populate('user', 'name email phone')
            .populate('reviewedBy', 'name email')
            .sort({ createdAt: -1 });
        return res.json({ success: true, data: apps });
    }
    catch (err) {
        console.error('getAllApartmentApplications error:', err);
        return res.status(500).json({ success: false, message: 'Failed to fetch applications' });
    }
});
exports.getAllApartmentApplications = getAllApartmentApplications;
// Get apartment applications for a company's properties
const getCompanyApartmentApplications = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const user = req.user;
        if (!user) {
            return res.status(401).json({ success: false, message: 'Unauthorized' });
        }
        // Only allow company role to access this endpoint
        if (user.role !== 'company') {
            return res.status(403).json({ success: false, message: 'Access denied. Company role required.' });
        }
        const userId = user.id || user.userId || user._id;
        if (!userId) {
            return res.status(401).json({ success: false, message: 'User ID not found' });
        }
        console.log('🏢 Fetching apartment applications for company:', userId);
        // First, get all apartments belonging to this company
        const companyApartments = yield apartment_model_1.default.find({
            company: userId,
            deletedAt: null
        }).select('_id');
        const apartmentIds = companyApartments.map(apt => apt._id);
        if (apartmentIds.length === 0) {
            return res.json({ success: true, data: [] });
        }
        // Find all applications for these apartments
        const apps = yield apartment_application_model_1.default.find({
            apartment: { $in: apartmentIds }
        })
            .populate('apartment', 'title location rent layout area images propertyAddress')
            .populate({
            path: 'apartment',
            populate: {
                path: 'company',
                select: 'name email phone'
            }
        })
            .populate('user', 'name email phone')
            .populate('reviewedBy', 'name email')
            .sort({ createdAt: -1 });
        console.log(`✅ Found ${apps.length} applications for company properties`);
        return res.json({ success: true, data: apps });
    }
    catch (err) {
        console.error('❌ getCompanyApartmentApplications error:', err);
        return res.status(500).json({
            success: false,
            message: 'Failed to fetch company apartment applications',
            error: err.message
        });
    }
});
exports.getCompanyApartmentApplications = getCompanyApartmentApplications;
const getApartmentApplicationById = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const app = yield apartment_application_model_1.default.findById(id)
            .populate('apartment', 'title location rent layout area images propertyAddress description')
            .populate('reviewedBy', 'name email');
        if (!app)
            return res.status(404).json({ success: false, message: 'Application not found' });
        return res.json({ success: true, data: app });
    }
    catch (err) {
        console.error('getApartmentApplicationById error:', err);
        return res.status(500).json({ success: false, message: 'Failed to fetch application' });
    }
});
exports.getApartmentApplicationById = getApartmentApplicationById;
const updateApartmentApplicationStatus = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const { id } = req.params;
        const { status, reviewNotes } = req.body;
        const reviewerId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
        const app = yield apartment_application_model_1.default.findByIdAndUpdate(id, {
            status,
            reviewNotes,
            reviewedAt: new Date(),
            reviewedBy: reviewerId,
        }, { new: true });
        if (!app)
            return res.status(404).json({ success: false, message: 'Application not found' });
        return res.json({ success: true, data: app });
    }
    catch (err) {
        console.error('updateApartmentApplicationStatus error:', err);
        return res.status(500).json({ success: false, message: 'Failed to update application status' });
    }
});
exports.updateApartmentApplicationStatus = updateApartmentApplicationStatus;
const updateApartmentApplicationTracking = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const user = req.user;
        if (!user) {
            return res.status(401).json({ success: false, message: 'Unauthorized' });
        }
        // Only admin can update tracking
        if (user.role !== 'admin') {
            return res.status(403).json({ success: false, message: 'Admin access required' });
        }
        const { id } = req.params;
        const { trackingStage, movingDate, contractStartDate, managementCompanyStatus, guaranteeCompanyStatus } = req.body;
        const updaterId = user.id;
        const updateData = {};
        if (trackingStage) {
            updateData.trackingStage = trackingStage;
            // Auto-update related fields based on tracking stage
            if (trackingStage === 'management_company_examination') {
                updateData.managementCompanyStatus = 'under_examination';
                updateData.managementCompanyExaminedAt = new Date();
            }
            else if (trackingStage === 'management_company_pass') {
                updateData.managementCompanyStatus = 'passed';
                updateData.managementCompanyPassedAt = new Date();
            }
            else if (trackingStage === 'guarantee_company_examination') {
                updateData.guaranteeCompanyStatus = 'under_examination';
                updateData.guaranteeCompanyExaminedAt = new Date();
            }
            else if (trackingStage === 'guarantee_company_pass') {
                updateData.guaranteeCompanyStatus = 'passed';
                updateData.guaranteeCompanyPassedAt = new Date();
            }
        }
        if (movingDate) {
            updateData.movingDate = new Date(movingDate);
        }
        if (contractStartDate) {
            updateData.contractStartDate = new Date(contractStartDate);
        }
        if (managementCompanyStatus) {
            updateData.managementCompanyStatus = managementCompanyStatus;
            if (managementCompanyStatus === 'under_examination') {
                updateData.managementCompanyExaminedAt = new Date();
            }
            else if (managementCompanyStatus === 'passed') {
                updateData.managementCompanyPassedAt = new Date();
            }
        }
        if (guaranteeCompanyStatus) {
            updateData.guaranteeCompanyStatus = guaranteeCompanyStatus;
            if (guaranteeCompanyStatus === 'under_examination') {
                updateData.guaranteeCompanyExaminedAt = new Date();
            }
            else if (guaranteeCompanyStatus === 'passed') {
                updateData.guaranteeCompanyPassedAt = new Date();
            }
        }
        const app = yield apartment_application_model_1.default.findByIdAndUpdate(id, { $set: updateData }, { new: true })
            .populate('apartment', 'title location rent layout area images propertyAddress description')
            .populate('reviewedBy', 'name email');
        if (!app)
            return res.status(404).json({ success: false, message: 'Application not found' });
        console.log(`✅ Application ${id} tracking updated to ${trackingStage || 'N/A'} by ${updaterId}`);
        return res.json({ success: true, data: app, message: 'Tracking stage updated successfully' });
    }
    catch (err) {
        console.error('updateApartmentApplicationTracking error:', err);
        return res.status(500).json({ success: false, message: 'Failed to update application tracking' });
    }
});
exports.updateApartmentApplicationTracking = updateApartmentApplicationTracking;
const deleteApartmentApplication = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        yield apartment_application_model_1.default.findByIdAndDelete(id);
        return res.json({ success: true });
    }
    catch (err) {
        console.error('deleteApartmentApplication error:', err);
        return res.status(500).json({ success: false, message: 'Failed to delete application' });
    }
});
exports.deleteApartmentApplication = deleteApartmentApplication;
