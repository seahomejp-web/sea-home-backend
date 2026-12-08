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
const chatspotUserSchema = new mongoose_1.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },
    password: {
        type: String,
        required: false // Optional for users who login with main credentials
    },
    status: {
        type: String,
        enum: ['online', 'offline', 'away'],
        default: 'offline'
    },
    role: {
        type: String,
        default: 'user',
        enum: ['user', 'admin', 'agent', 'company']
    },
    mainUserId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: 'User',
        required: false // Optional, only for users who login with main credentials
    },
    lastSeen: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true
});
// Index for faster queries
chatspotUserSchema.index({ email: 1 });
chatspotUserSchema.index({ status: 1 });
chatspotUserSchema.index({ mainUserId: 1 });
// Update lastSeen when status changes
chatspotUserSchema.pre('save', function (next) {
    if (this.isModified('status')) {
        this.lastSeen = new Date();
    }
    next();
});
exports.default = mongoose_1.default.model('ChatSpotUser', chatspotUserSchema);
