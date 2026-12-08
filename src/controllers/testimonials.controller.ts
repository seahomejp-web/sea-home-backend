import { Request, Response } from 'express';

// Simple testimonials controller - returns empty array for now
// This prevents 404 errors on the frontend
export const getAllTestimonials = async (req: Request, res: Response) => {
  try {
    const { language, limit, featured, sort } = req.query;
    
    // For now, return empty array
    // TODO: Implement testimonials model and database storage if needed
    res.json({
      success: true,
      data: [],
      message: 'Testimonials feature coming soon'
    });
  } catch (error: any) {
    console.error('getAllTestimonials error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch testimonials',
      data: []
    });
  }
};

export const getFeaturedTestimonials = async (req: Request, res: Response) => {
  try {
    res.json({
      success: true,
      data: [],
      message: 'Featured testimonials coming soon'
    });
  } catch (error: any) {
    console.error('getFeaturedTestimonials error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch featured testimonials',
      data: []
    });
  }
};
