"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const upload_1 = require("../utils/upload");
const blog_post_controller_1 = require("../controllers/blog-post.controller");
const router = (0, express_1.Router)();
// Public routes (with optional auth for role-based filtering)
router.get('/', auth_1.optionalAuth, blog_post_controller_1.getAllBlogPosts);
router.get('/featured', auth_1.optionalAuth, blog_post_controller_1.getAllBlogPosts); // Featured posts (query param featured=true)
router.get('/search', auth_1.optionalAuth, blog_post_controller_1.searchBlogPosts);
router.get('/categories', blog_post_controller_1.getBlogCategories);
router.get('/:id', auth_1.optionalAuth, blog_post_controller_1.getBlogPostById);
// Protected routes (admin only)
router.post('/upload-image', auth_1.authMiddleware, auth_1.isAdmin, upload_1.uploadSingle.single('image'), blog_post_controller_1.uploadBlogPostImage);
router.post('/', auth_1.authMiddleware, auth_1.isAdmin, blog_post_controller_1.createBlogPost);
router.put('/:id', auth_1.authMiddleware, auth_1.isAdmin, blog_post_controller_1.updateBlogPost);
router.delete('/:id', auth_1.authMiddleware, auth_1.isAdmin, blog_post_controller_1.deleteBlogPost);
exports.default = router;
