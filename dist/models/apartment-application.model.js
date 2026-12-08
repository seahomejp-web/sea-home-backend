"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importStar(require("mongoose"));
const ApartmentApplicationSchema = new mongoose_1.Schema({
    user: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User', required: true },
    apartment: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Apartment', required: true },
    status: { type: String, enum: ['pending', 'under_review', 'approved', 'rejected', 'withdrawn'], default: 'pending' },
    personalInfo: { type: mongoose_1.Schema.Types.Mixed, default: {} },
    employmentInfo: { type: mongoose_1.Schema.Types.Mixed, default: {} },
    emergencyContactJapan: { type: mongoose_1.Schema.Types.Mixed, default: {} },
    emergencyContactHomeCountry: { type: mongoose_1.Schema.Types.Mixed, default: {} },
    documents: { type: mongoose_1.Schema.Types.Mixed, default: {} },
    reviewNotes: { type: String },
    reviewedAt: { type: Date },
    reviewedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User' },
    // Application tracking stages
    trackingStage: {
        type: String,
        enum: ['application_taken', 'management_company_examination', 'management_company_pass', 'guarantee_company_examination', 'guarantee_company_pass', 'moving_date_set', 'contract_started', 'completed'],
        default: 'application_taken'
    },
    managementCompanyStatus: { type: String, enum: ['pending', 'under_examination', 'passed', 'rejected'], default: 'pending' },
    managementCompanyExaminedAt: { type: Date },
    managementCompanyPassedAt: { type: Date },
    guaranteeCompanyStatus: { type: String, enum: ['pending', 'under_examination', 'passed', 'rejected'], default: 'pending' },
    guaranteeCompanyExaminedAt: { type: Date },
    guaranteeCompanyPassedAt: { type: Date },
    movingDate: { type: Date },
    contractStartDate: { type: Date },
    // Utility companies
    utilityCompanies: {
        gas: {
            companyName: { type: String },
            contactPhone: { type: String },
            accountNumber: { type: String },
            connectedDate: { type: Date }
        },
        water: {
            companyName: { type: String },
            contactPhone: { type: String },
            accountNumber: { type: String },
            connectedDate: { type: Date }
        },
        electricity: {
            companyName: { type: String },
            contactPhone: { type: String },
            accountNumber: { type: String },
            connectedDate: { type: Date }
        }
    },
    // Agreement documents
    agreementDocuments: {
        contract: { type: String },
        gasAgreement: { type: String },
        waterAgreement: { type: String },
        electricityAgreement: { type: String },
        otherDocuments: [{ type: String }]
    },
    // Contract cancellation
    contractCancelled: { type: Boolean, default: false },
    cancellationDate: { type: Date },
    cancellationReason: { type: String },
    cancellationDetails: { type: String }
}, { timestamps: true });
ApartmentApplicationSchema.index({ user: 1, createdAt: -1 });
ApartmentApplicationSchema.index({ apartment: 1, createdAt: -1 });
exports.default = mongoose_1.default.model('ApartmentApplication', ApartmentApplicationSchema);
