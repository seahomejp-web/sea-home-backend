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
const CommunicationSchema = new mongoose_1.Schema({
    senderId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    senderType: {
        type: String,
        enum: ['user', 'admin', 'company'],
        required: true
    },
    senderName: {
        type: String,
        required: true,
        trim: true
    },
    senderEmail: {
        type: String,
        required: true,
        trim: true,
        lowercase: true
    },
    recipientId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    recipientType: {
        type: String,
        enum: ['user', 'admin', 'company'],
        required: true
    },
    recipientName: {
        type: String,
        required: true,
        trim: true
    },
    recipientEmail: {
        type: String,
        required: true,
        trim: true,
        lowercase: true
    },
    subject: {
        type: String,
        required: true,
        trim: true
    },
    message: {
        type: String,
        required: true,
        trim: true
    },
    messageType: {
        type: String,
        enum: ['email', 'internal_note', 'system_notification'],
        default: 'email'
    },
    status: {
        type: String,
        enum: ['sent', 'delivered', 'read', 'failed', 'pending'],
        default: 'pending'
    },
    priority: {
        type: String,
        enum: ['low', 'medium', 'high', 'urgent'],
        default: 'medium'
    },
    category: {
        type: String,
        enum: ['property_request', 'team_coordination', 'company_collaboration', 'user_support', 'system_update'],
        required: true
    },
    relatedRequestId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: 'PropertyRequest'
    },
    relatedPropertyId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: 'Apartment'
    },
    attachments: [{
            filename: {
                type: String,
                required: true
            },
            path: {
                type: String,
                required: true
            },
            size: {
                type: Number,
                required: true
            },
            type: {
                type: String,
                required: true
            }
        }],
    readAt: {
        type: Date
    },
    deliveredAt: {
        type: Date
    },
    sentAt: {
        type: Date,
        default: Date.now
    },
    tags: [String]
}, {
    timestamps: true
});
// Indexes for better query performance
CommunicationSchema.index({ senderId: 1, createdAt: -1 });
CommunicationSchema.index({ recipientId: 1, status: 1, createdAt: -1 });
CommunicationSchema.index({ status: 1, createdAt: -1 });
CommunicationSchema.index({ category: 1, createdAt: -1 });
exports.default = mongoose_1.default.model('Communication', CommunicationSchema);
