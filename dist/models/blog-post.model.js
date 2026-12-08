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
const BlogPostSchema = new mongoose_1.Schema({
    title: { type: String, required: true },
    excerpt: { type: String, default: '' },
    content: { type: String, required: true },
    author: {
        id: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User', required: true },
        name: { type: String, required: true },
        avatar: { type: String, default: '' },
        role: { type: String, default: 'admin' }
    },
    category: { type: String, default: 'Uncategorized' },
    tags: [{ type: String }],
    status: {
        type: String,
        enum: ['draft', 'published', 'scheduled', 'archived'],
        default: 'draft'
    },
    publishDate: { type: Date },
    scheduledDate: { type: Date },
    featured: { type: Boolean, default: false },
    seo: {
        metaTitle: { type: String, default: '' },
        metaDescription: { type: String, default: '' },
        keywords: [{ type: String }],
        slug: { type: String, required: true, unique: true }
    },
    media: {
        featuredImage: { type: String, default: '' },
        images: [{ type: String }]
    },
    analytics: {
        views: { type: Number, default: 0 },
        likes: { type: Number, default: 0 },
        comments: { type: Number, default: 0 },
        shares: { type: Number, default: 0 }
    },
    language: { type: String, default: 'en' },
    template: { type: String, default: 'default' },
    relatedPosts: [{ type: mongoose_1.Schema.Types.ObjectId, ref: 'BlogPost' }]
}, {
    timestamps: true
});
// Index for faster queries
BlogPostSchema.index({ status: 1, publishDate: -1 });
BlogPostSchema.index({ slug: 1 });
BlogPostSchema.index({ language: 1, status: 1 });
BlogPostSchema.index({ featured: 1, status: 1 });
// Index for createdAt sorting (single field, works with Cosmos DB)
BlogPostSchema.index({ createdAt: -1 });
const BlogPost = mongoose_1.default.model('BlogPost', BlogPostSchema);
exports.default = BlogPost;
