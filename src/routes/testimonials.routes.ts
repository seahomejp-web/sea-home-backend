import { Router } from 'express';
import { getAllTestimonials, getFeaturedTestimonials } from '../controllers/testimonials.controller';

const router = Router();

// Public routes - no authentication required
router.get('/', getAllTestimonials);
router.get('/featured', getFeaturedTestimonials);

export default router;
