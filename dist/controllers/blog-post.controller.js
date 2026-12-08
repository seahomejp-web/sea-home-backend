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
exports.getBlogCategories = exports.uploadBlogPostImage = exports.searchBlogPosts = exports.deleteBlogPost = exports.updateBlogPost = exports.createBlogPost = exports.getBlogPostById = exports.getAllBlogPosts = void 0;
const blog_post_model_1 = __importDefault(require("../models/blog-post.model"));
const mongoose_1 = __importDefault(require("mongoose"));
const uploadToAzure_1 = require("../utils/uploadToAzure");
// Get all blog posts (public or filtered by status for admin)
const getAllBlogPosts = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // Check database connection
        if (mongoose_1.default.connection.readyState !== 1) {
            console.error('❌ Database not connected. ReadyState:', mongoose_1.default.connection.readyState);
            return res.json({
                success: true,
                data: [],
                message: 'Database connection unavailable'
            });
        }
        console.log('📥 Received request to get all blog posts');
        console.log('📥 Query params:', req.query);
        console.log('📥 User from request:', req.user ? 'Authenticated' : 'Not authenticated');
        const { status, language, limit, sort, featured } = req.query;
        const user = req.user; // Get user from auth middleware if present
        const query = {};
        // Only admins can see non-published posts
        // For public access or non-admin users, only show published posts
        if (!user || user.role !== 'admin') {
            query.status = 'published';
            console.log('🔒 Non-admin user - filtering for published posts only');
        }
        else if (status) {
            // Admin can filter by status if provided
            query.status = status;
            console.log('👤 Admin user - filtering by status:', status);
        }
        else {
            console.log('👤 Admin user - showing all posts regardless of status');
        }
        if (language) {
            query.language = language;
        }
        if (featured === 'true') {
            query.featured = true;
        }
        // Sort by publishDate if available, otherwise by createdAt
        // Cosmos DB requires single-field indexes or composite indexes for sorting
        // Use createdAt as primary sort since it's always present and indexed
        let sortOption = { createdAt: -1 }; // Default sort (single field, works with Cosmos DB)
        // Handle sort parameter - normalize it to handle variations
        const sortParam = typeof sort === 'string' ? sort.split(':')[0] : sort; // Remove any :1 suffix
        // For Cosmos DB compatibility, use single-field sorts only
        // Composite sorts like { publishDate: -1, createdAt: -1 } require composite indexes
        if (sortParam === '-publishDate' || sortParam === '-createdAt') {
            // Use createdAt for descending (always indexed, works with Cosmos DB)
            sortOption = { createdAt: -1 };
        }
        else if (sortParam === 'publishDate' || sortParam === 'createdAt') {
            // Use createdAt for ascending
            sortOption = { createdAt: 1 };
        }
        const limitNum = limit ? parseInt(limit) : undefined;
        console.log('🔍 Blog posts query:', JSON.stringify(query, null, 2));
        console.log('🔍 Original sort param:', sort);
        console.log('🔍 Normalized sort param:', sortParam);
        console.log('🔍 Sort option:', JSON.stringify(sortOption, null, 2));
        console.log('🔍 Limit:', limitNum);
        // Check if BlogPost model is available
        if (!blog_post_model_1.default) {
            console.error('❌ BlogPost model is not available');
            return res.json({
                success: true,
                data: [],
                message: 'BlogPost model not available'
            });
        }
        console.log('🔍 Executing MongoDB query...');
        console.log('🔍 Query:', JSON.stringify(query, null, 2));
        console.log('🔍 Sort option:', JSON.stringify(sortOption, null, 2));
        let posts = [];
        try {
            // Try to execute the query with sort
            let queryBuilder = blog_post_model_1.default.find(query).sort(sortOption);
            // Only apply limit if it's a valid positive number
            if (limitNum && limitNum > 0) {
                queryBuilder = queryBuilder.limit(limitNum);
            }
            posts = yield queryBuilder.lean();
            console.log('✅ MongoDB query executed successfully with sort');
        }
        catch (sortError) {
            console.error('❌ Error with sort, trying without sort:', sortError.message);
            // If sort fails (e.g., Cosmos DB index issue), try without sort
            // We'll sort in memory instead
            try {
                let queryBuilder = blog_post_model_1.default.find(query);
                if (limitNum && limitNum > 0) {
                    queryBuilder = queryBuilder.limit(limitNum * 2); // Get more to sort in memory
                }
                posts = yield queryBuilder.lean();
                console.log('✅ MongoDB query executed successfully without sort');
                // Sort in memory by createdAt (newest first)
                posts.sort((a, b) => {
                    const dateA = new Date(a.createdAt || 0).getTime();
                    const dateB = new Date(b.createdAt || 0).getTime();
                    return dateB - dateA; // Descending order
                });
                // Apply limit after sorting
                if (limitNum && limitNum > 0) {
                    posts = posts.slice(0, limitNum);
                }
                console.log('✅ Posts sorted in memory');
            }
            catch (fallbackError) {
                console.error('❌ Error with fallback query:', fallbackError.message);
                // Return empty array instead of throwing
                posts = [];
            }
        }
        console.log(`📊 Found ${posts.length} blog posts`);
        // Ensure published posts have publishDate set (for backward compatibility)
        const postsWithDates = posts.map((post) => {
            if (post.status === 'published' && !post.publishDate) {
                post.publishDate = post.createdAt || new Date();
            }
            return post;
        });
        console.log(`✅ Returning ${postsWithDates.length} blog posts`);
        res.json({
            success: true,
            data: postsWithDates
        });
    }
    catch (error) {
        console.error('❌ Get all blog posts error:', error);
        console.error('❌ Error stack:', error.stack);
        // Return empty array instead of 500 error
        res.json({
            success: true,
            data: [],
            message: 'Failed to fetch blog posts'
        });
    }
});
exports.getAllBlogPosts = getAllBlogPosts;
// Get blog post by ID
const getBlogPostById = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        // Try to find by ID first, then by slug
        let post = yield blog_post_model_1.default.findById(id).lean();
        if (!post) {
            post = yield blog_post_model_1.default.findOne({ 'seo.slug': id }).lean();
        }
        if (!post) {
            return res.status(404).json({
                success: false,
                message: 'Blog post not found'
            });
        }
        // For public access, only show published posts
        if (!req.headers.authorization && post.status !== 'published') {
            return res.status(404).json({
                success: false,
                message: 'Blog post not found'
            });
        }
        res.json(post);
    }
    catch (error) {
        console.error('❌ Get blog post by ID error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch blog post',
            error: error.message
        });
    }
});
exports.getBlogPostById = getBlogPostById;
// Create blog post (admin only)
const createBlogPost = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const user = req.user;
        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'User not authenticated'
            });
        }
        const { title, excerpt, content, category, tags, status, publishDate, scheduledDate, featured, seo, media, language, template } = req.body;
        // Generate slug if not provided
        let slug = (seo === null || seo === void 0 ? void 0 : seo.slug) || (title === null || title === void 0 ? void 0 : title.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')) || 'untitled-post';
        // Ensure slug is unique
        const existingPost = yield blog_post_model_1.default.findOne({ 'seo.slug': slug });
        if (existingPost) {
            slug = `${slug}-${Date.now()}`;
        }
        const blogPost = new blog_post_model_1.default({
            title: title || 'Untitled Post',
            excerpt: excerpt || '',
            content: content || '',
            author: {
                id: user.id || user._id,
                name: req.body.authorName || user.name || 'Admin',
                avatar: user.avatar || '',
                role: user.role || 'admin'
            },
            category: category || 'Uncategorized',
            tags: tags || [],
            status: status || 'draft',
            publishDate: status === 'published' ? (publishDate || new Date()) : undefined,
            scheduledDate: scheduledDate ? new Date(scheduledDate) : undefined,
            featured: featured || false,
            seo: {
                metaTitle: (seo === null || seo === void 0 ? void 0 : seo.metaTitle) || title || '',
                metaDescription: (seo === null || seo === void 0 ? void 0 : seo.metaDescription) || excerpt || '',
                keywords: (seo === null || seo === void 0 ? void 0 : seo.keywords) || [],
                slug: slug
            },
            media: {
                featuredImage: (media === null || media === void 0 ? void 0 : media.featuredImage) || '',
                images: (media === null || media === void 0 ? void 0 : media.images) || []
            },
            analytics: {
                views: 0,
                likes: 0,
                comments: 0,
                shares: 0
            },
            language: language || 'en',
            template: template || 'default',
            relatedPosts: []
        });
        yield blogPost.save();
        console.log('✅ Blog post created successfully:', blogPost._id);
        res.status(201).json({
            success: true,
            data: blogPost
        });
    }
    catch (error) {
        console.error('❌ Create blog post error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to create blog post',
            error: error.message
        });
    }
});
exports.createBlogPost = createBlogPost;
// Update blog post (admin only)
const updateBlogPost = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const { id } = req.params;
        const user = req.user;
        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'User not authenticated'
            });
        }
        const updateData = Object.assign({}, req.body);
        // Handle slug uniqueness if slug is being updated
        if ((_a = updateData.seo) === null || _a === void 0 ? void 0 : _a.slug) {
            const existingPost = yield blog_post_model_1.default.findOne({
                'seo.slug': updateData.seo.slug,
                _id: { $ne: id }
            });
            if (existingPost) {
                updateData.seo.slug = `${updateData.seo.slug}-${Date.now()}`;
            }
        }
        // Update publishDate if status is being changed to published
        if (updateData.status === 'published' && !updateData.publishDate) {
            updateData.publishDate = new Date();
        }
        const post = yield blog_post_model_1.default.findByIdAndUpdate(id, { $set: updateData }, { new: true, runValidators: true });
        if (!post) {
            return res.status(404).json({
                success: false,
                message: 'Blog post not found'
            });
        }
        console.log('✅ Blog post updated successfully:', post._id);
        res.json({
            success: true,
            data: post
        });
    }
    catch (error) {
        console.error('❌ Update blog post error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update blog post',
            error: error.message
        });
    }
});
exports.updateBlogPost = updateBlogPost;
// Delete blog post (admin only)
const deleteBlogPost = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const post = yield blog_post_model_1.default.findByIdAndDelete(id);
        if (!post) {
            return res.status(404).json({
                success: false,
                message: 'Blog post not found'
            });
        }
        console.log('✅ Blog post deleted successfully:', id);
        res.json({
            success: true,
            message: 'Blog post deleted successfully'
        });
    }
    catch (error) {
        console.error('❌ Delete blog post error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to delete blog post',
            error: error.message
        });
    }
});
exports.deleteBlogPost = deleteBlogPost;
// Search blog posts
const searchBlogPosts = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { q, language, limit, status } = req.query;
        const query = {
            status: status || 'published',
            $or: [
                { title: { $regex: q, $options: 'i' } },
                { excerpt: { $regex: q, $options: 'i' } },
                { content: { $regex: q, $options: 'i' } },
                { tags: { $in: [new RegExp(q, 'i')] } }
            ]
        };
        if (language) {
            query.language = language;
        }
        const limitNum = limit ? parseInt(limit) : 10;
        const posts = yield blog_post_model_1.default.find(query)
            .sort({ publishDate: -1 })
            .limit(limitNum)
            .lean();
        res.json(posts);
    }
    catch (error) {
        console.error('❌ Search blog posts error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to search blog posts',
            error: error.message
        });
    }
});
exports.searchBlogPosts = searchBlogPosts;
// Upload blog post featured image
const uploadBlogPostImage = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const user = req.user;
        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'User not authenticated'
            });
        }
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'No image file provided'
            });
        }
        console.log('📷 Uploading blog post image:', req.file.originalname);
        // Upload to Azure Blob Storage
        const imageUrl = yield (0, uploadToAzure_1.uploadToAzure)(req.file.buffer, req.file.originalname, req.file.mimetype, 'blog-posts');
        console.log('✅ Blog post image uploaded successfully:', imageUrl);
        res.json({
            success: true,
            message: 'Image uploaded successfully',
            data: {
                url: imageUrl,
                filename: req.file.originalname
            }
        });
    }
    catch (error) {
        console.error('❌ Upload blog post image error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to upload image',
            error: error.message
        });
    }
});
exports.uploadBlogPostImage = uploadBlogPostImage;
// Get blog categories
const getBlogCategories = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { language } = req.query;
        const query = { status: 'published' };
        if (language) {
            query.language = language;
        }
        const categories = yield blog_post_model_1.default.distinct('category', query);
        res.json(categories);
    }
    catch (error) {
        console.error('❌ Get blog categories error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch categories',
            error: error.message
        });
    }
});
exports.getBlogCategories = getBlogCategories;
