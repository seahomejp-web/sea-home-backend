import { Request, Response } from 'express';
import BlogPost from '../models/blog-post.model';
import mongoose from 'mongoose';
import { uploadToLocal } from '../utils/uploadToLocal';

interface AuthedRequest extends Request {
  user?: any;
}

// Get all blog posts (public or filtered by status for admin)
export const getAllBlogPosts = async (req: Request, res: Response) => {
  try {
    // Check database connection
    if (mongoose.connection.readyState !== 1) {
      console.error('❌ Database not connected. ReadyState:', mongoose.connection.readyState);
      return res.json({
        success: true,
        data: [],
        message: 'Database connection unavailable'
      });
    }

    console.log('📥 Received request to get all blog posts');
    console.log('📥 Query params:', req.query);
    console.log('📥 User from request:', (req as any).user ? 'Authenticated' : 'Not authenticated');
    
    const { status, language, limit, sort, featured } = req.query;
    const user = (req as any).user; // Get user from auth middleware if present
    
    const query: any = {};
    
    // Only admins can see non-published posts
    // For public access or non-admin users, only show published posts
    if (!user || user.role !== 'admin') {
      query.status = 'published';
      console.log('🔒 Non-admin user - filtering for published posts only');
    } else if (status) {
      // Admin can filter by status if provided
      query.status = status;
      console.log('👤 Admin user - filtering by status:', status);
    } else {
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
    let sortOption: any = { createdAt: -1 }; // Default sort (single field, works with Cosmos DB)
    
    // Handle sort parameter - normalize it to handle variations
    const sortParam = typeof sort === 'string' ? sort.split(':')[0] : sort; // Remove any :1 suffix
    
    // For Cosmos DB compatibility, use single-field sorts only
    // Composite sorts like { publishDate: -1, createdAt: -1 } require composite indexes
    if (sortParam === '-publishDate' || sortParam === '-createdAt') {
      // Use createdAt for descending (always indexed, works with Cosmos DB)
      sortOption = { createdAt: -1 };
    } else if (sortParam === 'publishDate' || sortParam === 'createdAt') {
      // Use createdAt for ascending
      sortOption = { createdAt: 1 };
    }
    const limitNum = limit ? parseInt(limit as string) : undefined;
    
    console.log('🔍 Blog posts query:', JSON.stringify(query, null, 2));
    console.log('🔍 Original sort param:', sort);
    console.log('🔍 Normalized sort param:', sortParam);
    console.log('🔍 Sort option:', JSON.stringify(sortOption, null, 2));
    console.log('🔍 Limit:', limitNum);
    
    // Check if BlogPost model is available
    if (!BlogPost) {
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
    
    let posts: any[] = [];
    
    try {
      // Try to execute the query with sort
      let queryBuilder = BlogPost.find(query).sort(sortOption);
      
      // Only apply limit if it's a valid positive number
      if (limitNum && limitNum > 0) {
        queryBuilder = queryBuilder.limit(limitNum);
      }
      
      posts = await queryBuilder.lean();
      console.log('✅ MongoDB query executed successfully with sort');
    } catch (sortError: any) {
      console.error('❌ Error with sort, trying without sort:', sortError.message);
      
      // If sort fails (e.g., Cosmos DB index issue), try without sort
      // We'll sort in memory instead
      try {
        let queryBuilder = BlogPost.find(query);
        
        if (limitNum && limitNum > 0) {
          queryBuilder = queryBuilder.limit(limitNum * 2); // Get more to sort in memory
        }
        
        posts = await queryBuilder.lean();
        console.log('✅ MongoDB query executed successfully without sort');
        
        // Sort in memory by createdAt (newest first)
        posts.sort((a: any, b: any) => {
          const dateA = new Date(a.createdAt || 0).getTime();
          const dateB = new Date(b.createdAt || 0).getTime();
          return dateB - dateA; // Descending order
        });
        
        // Apply limit after sorting
        if (limitNum && limitNum > 0) {
          posts = posts.slice(0, limitNum);
        }
        
        console.log('✅ Posts sorted in memory');
      } catch (fallbackError: any) {
        console.error('❌ Error with fallback query:', fallbackError.message);
        // Return empty array instead of throwing
        posts = [];
      }
    }
    
    console.log(`📊 Found ${posts.length} blog posts`);
    
    // Ensure published posts have publishDate set (for backward compatibility)
    const postsWithDates = posts.map((post: any) => {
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
  } catch (error: any) {
    console.error('❌ Get all blog posts error:', error);
    console.error('❌ Error stack:', error.stack);
    // Return empty array instead of 500 error
    res.json({
      success: true,
      data: [],
      message: 'Failed to fetch blog posts'
    });
  }
};

// Get blog post by ID
export const getBlogPostById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    // Try to find by ID first, then by slug
    let post = await BlogPost.findById(id).lean();
    
    if (!post) {
      post = await BlogPost.findOne({ 'seo.slug': id }).lean();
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
  } catch (error: any) {
    console.error('❌ Get blog post by ID error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch blog post',
      error: error.message 
    });
  }
};

// Create blog post (admin only)
export const createBlogPost = async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    
    if (!user) {
      return res.status(401).json({ 
        success: false, 
        message: 'User not authenticated' 
      });
    }
    
    const {
      title,
      excerpt,
      content,
      category,
      tags,
      status,
      publishDate,
      scheduledDate,
      featured,
      seo,
      media,
      language,
      template
    } = req.body;
    
    // Generate slug if not provided
    let slug = seo?.slug || title?.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '') || 'untitled-post';
    
    // Ensure slug is unique
    const existingPost = await BlogPost.findOne({ 'seo.slug': slug });
    if (existingPost) {
      slug = `${slug}-${Date.now()}`;
    }
    
    const blogPost = new BlogPost({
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
        metaTitle: seo?.metaTitle || title || '',
        metaDescription: seo?.metaDescription || excerpt || '',
        keywords: seo?.keywords || [],
        slug: slug
      },
      media: {
        featuredImage: media?.featuredImage || '',
        images: media?.images || []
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
    
    await blogPost.save();
    
    console.log('✅ Blog post created successfully:', blogPost._id);
    
    res.status(201).json({
      success: true,
      data: blogPost
    });
  } catch (error: any) {
    console.error('❌ Create blog post error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to create blog post',
      error: error.message 
    });
  }
};

// Update blog post (admin only)
export const updateBlogPost = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const user = (req as any).user;
    
    if (!user) {
      return res.status(401).json({ 
        success: false, 
        message: 'User not authenticated' 
      });
    }
    
    const updateData: any = { ...req.body };
    
    // Handle slug uniqueness if slug is being updated
    if (updateData.seo?.slug) {
      const existingPost = await BlogPost.findOne({ 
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
    
    const post = await BlogPost.findByIdAndUpdate(
      id,
      { $set: updateData },
      { new: true, runValidators: true }
    );
    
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
  } catch (error: any) {
    console.error('❌ Update blog post error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to update blog post',
      error: error.message 
    });
  }
};

// Delete blog post (admin only)
export const deleteBlogPost = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    const post = await BlogPost.findByIdAndDelete(id);
    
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
  } catch (error: any) {
    console.error('❌ Delete blog post error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to delete blog post',
      error: error.message 
    });
  }
};

// Search blog posts
export const searchBlogPosts = async (req: Request, res: Response) => {
  try {
    const { q, language, limit, status } = req.query;
    
    const query: any = {
      status: status || 'published',
      $or: [
        { title: { $regex: q, $options: 'i' } },
        { excerpt: { $regex: q, $options: 'i' } },
        { content: { $regex: q, $options: 'i' } },
        { tags: { $in: [new RegExp(q as string, 'i')] } }
      ]
    };
    
    if (language) {
      query.language = language;
    }
    
    const limitNum = limit ? parseInt(limit as string) : 10;
    
    const posts = await BlogPost.find(query)
      .sort({ publishDate: -1 })
      .limit(limitNum)
      .lean();
    
    res.json(posts);
  } catch (error: any) {
    console.error('❌ Search blog posts error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to search blog posts',
      error: error.message 
    });
  }
};

// Upload blog post featured image
export const uploadBlogPostImage = async (req: AuthedRequest, res: Response) => {
  try {
    const user = (req as any).user;
    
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

    // Upload image to local storage
    const imageUrl = await uploadToLocal(
      req.file.buffer,
      req.file.originalname,
      req.file.mimetype,
      'blog-posts'
    );

    console.log('✅ Blog post image uploaded successfully:', imageUrl);

    res.json({
      success: true,
      message: 'Image uploaded successfully',
      data: {
        url: imageUrl,
        filename: req.file.originalname
      }
    });
  } catch (error: any) {
    console.error('❌ Upload blog post image error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to upload image',
      error: error.message 
    });
  }
};

// Get blog categories
export const getBlogCategories = async (req: Request, res: Response) => {
  try {
    const { language } = req.query;
    
    const query: any = { status: 'published' };
    if (language) {
      query.language = language;
    }
    
    const categories = await BlogPost.distinct('category', query);
    
    res.json(categories);
  } catch (error: any) {
    console.error('❌ Get blog categories error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch categories',
      error: error.message 
    });
  }
};

