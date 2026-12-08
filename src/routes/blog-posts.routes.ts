import { Router } from 'express';
import { authMiddleware, isAdmin, optionalAuth } from '../middleware/auth';
import { uploadSingle } from '../utils/upload';
import {
  getAllBlogPosts,
  getBlogPostById,
  createBlogPost,
  updateBlogPost,
  deleteBlogPost,
  searchBlogPosts,
  getBlogCategories,
  uploadBlogPostImage
} from '../controllers/blog-post.controller';

const router = Router();

// Public routes (with optional auth for role-based filtering)
router.get('/', optionalAuth, getAllBlogPosts);
router.get('/featured', optionalAuth, getAllBlogPosts); // Featured posts (query param featured=true)
router.get('/search', optionalAuth, searchBlogPosts);
router.get('/categories', getBlogCategories);
router.get('/:id', optionalAuth, getBlogPostById);

// Protected routes (admin only)
router.post('/upload-image', authMiddleware, isAdmin, uploadSingle.single('image'), uploadBlogPostImage);
router.post('/', authMiddleware, isAdmin, createBlogPost);
router.put('/:id', authMiddleware, isAdmin, updateBlogPost);
router.delete('/:id', authMiddleware, isAdmin, deleteBlogPost);

export default router;

