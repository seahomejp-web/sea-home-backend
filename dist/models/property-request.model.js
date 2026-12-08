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
const PropertyRequestSchema = new mongoose_1.Schema({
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
    customerPhone: {
        type: String,
        trim: true
    },
    requestType: {
        type: String,
        enum: ['rent', 'buy', 'sell', 'consultation'],
        required: true
    },
    propertyType: {
        type: String,
        enum: ['apartment', 'house', 'condo', 'office', 'land'],
        required: true
    },
    budget: {
        min: {
            type: Number,
            required: true
        },
        max: {
            type: Number,
            required: true
        },
        currency: {
            type: String,
            default: 'JPY'
        }
    },
    location: {
        city: {
            type: String,
            required: true
        },
        district: String,
        preferredAreas: [String]
    },
    requirements: {
        bedrooms: Number,
        bathrooms: Number,
        size: {
            min: Number,
            max: Number,
            unit: {
                type: String,
                enum: ['sqm', 'sqft'],
                default: 'sqm'
            }
        },
        furnished: Boolean,
        petFriendly: Boolean,
        visaFriendly: Boolean,
        noGuarantor: Boolean,
        moveInDate: Date,
        leaseTerm: Number
    },
    status: {
        type: String,
        enum: ['pending', 'assigned', 'in_progress', 'completed', 'cancelled'],
        default: 'pending'
    },
    priority: {
        type: String,
        enum: ['low', 'medium', 'high', 'urgent'],
        default: 'medium'
    },
    assignedAgent: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: 'User'
    },
    assignedCompany: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: 'Company'
    },
    notes: String,
    source: {
        type: String,
        enum: ['website', 'phone', 'email', 'chat', 'referral'],
        default: 'website'
    },
    tags: [String]
}, {
    timestamps: true
});
// Indexes for better query performance
PropertyRequestSchema.index({ status: 1, createdAt: -1 });
PropertyRequestSchema.index({ assignedAgent: 1, status: 1 });
PropertyRequestSchema.index({ customerEmail: 1 });
PropertyRequestSchema.index({ 'location.city': 1, status: 1 });
exports.default = mongoose_1.default.model('PropertyRequest', PropertyRequestSchema);
