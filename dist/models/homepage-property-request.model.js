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
const HomepagePropertyRequestSchema = new mongoose_1.Schema({
    customerId: {
        type: String,
        trim: true
    },
    customerUserId: {
        type: String,
        trim: true
    },
    customerName: {
        type: String,
        required: true,
        trim: true
    },
    customerEmail: {
        type: String,
        required: true,
        trim: true,
        lowercase: true
    },
    requestDate: {
        type: Date,
        required: true,
        default: Date.now
    },
    status: {
        type: String,
        enum: ['pending', 'assigned', 'in_progress', 'completed', 'cancelled'],
        default: 'pending'
    },
    // Form fields from homepage
    rentBudget: {
        type: String,
        required: true,
        trim: true
    },
    initialCost: {
        type: String,
        required: true,
        trim: true
    },
    residents: {
        type: String,
        required: true,
        enum: ['alone', 'family', 'friends', 'couple']
    },
    moveInDate: {
        type: String,
        required: true,
        trim: true
    },
    layout: {
        type: String,
        required: false,
        trim: true
    },
    japaneseLevel: {
        type: String,
        required: false,
        enum: ['none', 'basic', 'conversational', 'fluent', 'native']
    },
    visaType: {
        type: String,
        required: false,
        trim: true
    },
    city: {
        type: String,
        required: false,
        trim: true
    },
    stationName: {
        type: String,
        trim: true
    },
    numberOfPersons: {
        type: String,
        enum: ['2', '3', '4', '5', '6+']
    },
    hasChildrenUnder10: {
        type: String,
        enum: ['yes', 'no']
    },
    additionalNotes: {
        type: String,
        trim: true
    },
    countryCode: {
        type: String,
        trim: true
    },
    phoneNumber: {
        type: String,
        trim: true
    },
    whatsappAvailable: {
        type: Boolean,
        default: false
    },
    // Admin fields
    assignedAgent: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: 'User'
    },
    assignedCompany: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: 'Company'
    },
    createdByAgent: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: 'User'
    },
    createdBy: {
        type: String,
        trim: true
    },
    createdByEmail: {
        type: String,
        trim: true,
        lowercase: true
    },
    priority: {
        type: String,
        enum: ['low', 'medium', 'high', 'urgent'],
        default: 'medium'
    },
    notes: String,
    source: {
        type: String,
        enum: ['homepage', 'phone', 'email', 'chat', 'referral'],
        default: 'homepage'
    },
    tags: [String]
}, {
    timestamps: true
});
// Indexes for better query performance
HomepagePropertyRequestSchema.index({ status: 1, createdAt: -1 });
HomepagePropertyRequestSchema.index({ assignedAgent: 1, status: 1 });
HomepagePropertyRequestSchema.index({ customerEmail: 1 });
HomepagePropertyRequestSchema.index({ customerUserId: 1 }); // Index for agent-submitted requests
HomepagePropertyRequestSchema.index({ city: 1, status: 1 });
HomepagePropertyRequestSchema.index({ source: 1, createdAt: -1 });
exports.default = mongoose_1.default.model('HomepagePropertyRequest', HomepagePropertyRequestSchema);
