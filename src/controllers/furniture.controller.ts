import { Request, Response } from 'express';
import Furniture from '../models/furniture.model';
import FurnitureVendor from '../models/furniture-vendor.model';
import User from '../models/user.model';
import { uploadToAzure } from '../utils/uploadToAzure';

interface AuthedRequest extends Request {
  user?: any;
}

// Get all furniture (public)
export const getAllFurniture = async (req: Request, res: Response) => {
  try {
    // Check database connection
    const mongoose = require('mongoose');
    if (mongoose.connection.readyState !== 1) {
      console.error('❌ Database not connected. ReadyState:', mongoose.connection.readyState);
      return res.status(503).json({
        success: false,
        message: 'Database connection unavailable',
        furniture: [],
        pagination: {
          current: 1,
          pageSize: 12,
          total: 0,
          pages: 0
        }
      });
    }

    const {
      page = 1,
      limit = 12,
      sort = 'createdAt',
      order = 'desc',
      category,
      search,
      minPrice,
      maxPrice,
      isNew,
      isFeatured,
      isBestSeller
    } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    // Build filter
    const filter: any = { status: 'active' };

    if (category) filter.category = category;
    if (isNew === 'true') filter.isNewProduct = true;
    if (isFeatured === 'true') filter.isFeatured = true;
    if (isBestSeller === 'true') filter.isBestSeller = true;

    if (minPrice || maxPrice) {
      filter.price = {};
      if (minPrice) filter.price.$gte = parseFloat(minPrice as string);
      if (maxPrice) filter.price.$lte = parseFloat(maxPrice as string);
    }

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { brand: { $regex: search, $options: 'i' } },
        { tags: { $in: [new RegExp(search as string, 'i')] } }
      ];
    }

    // Build sort
    const sortObj: any = {};
    sortObj[sort as string] = order === 'desc' ? -1 : 1;

    // Try to query furniture, but handle errors gracefully
    let furniture: any[] = [];
    let total = 0;

    try {
      furniture = await Furniture.find(filter)
        .sort(sortObj)
        .skip(skip)
        .limit(limitNum)
        .lean(); // Use lean() to avoid populate issues

      total = await Furniture.countDocuments(filter);
    } catch (dbError: any) {
      console.error('❌ Database query error:', dbError.message);
      // Return empty result instead of 500 error
      furniture = [];
      total = 0;
    }

    res.json({
      success: true,
      furniture,
      pagination: {
        current: pageNum,
        pageSize: limitNum,
        total,
        pages: Math.ceil(total / limitNum)
      }
    });
  } catch (error: any) {
    console.error('getAllFurniture error:', error.message);
    console.error('Error stack:', error.stack);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch furniture',
      error: process.env.NODE_ENV === 'production' ? 'Internal server error' : error.message,
      furniture: [],
      pagination: {
        current: 1,
        pageSize: 12,
        total: 0,
        pages: 0
      }
    });
  }
};

// Get furniture by ID (public)
export const getFurnitureById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const furniture = await Furniture.findById(id)
      .populate('vendor._id', 'companyName email rating');

    if (!furniture) {
      return res.status(404).json({
        success: false,
        message: 'Furniture not found'
      });
    }

    res.json({
      success: true,
      furniture
    });
  } catch (error: any) {
    console.error('getFurnitureById error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch furniture',
      error: error.message
    });
  }
};

// Create furniture (vendor only)
export const createFurniture = async (req: AuthedRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    // Check both role and type fields (for backward compatibility)
    const userRole = (req.user as any)?.role || (req.user as any)?.type;

    console.log('🪑 createFurniture - User info:', {
      userId,
      userRole,
      user: req.user
    });

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized'
      });
    }

    // Check if user is a furniture vendor (either dedicated vendor or user with furniture_vendor role)
    let vendor;
    if (userRole === 'furniture_vendor') {
      // User with furniture_vendor role - get user details and create virtual vendor object
      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }
      
      vendor = {
        _id: userId,
        companyName: user.name || 'Furniture Vendor',
        email: user.email,
        contactPerson: user.name || 'Contact Person',
        phone: user.phone || '',
        address: '', // User model doesn't have address field
        status: 'active',
        rating: 0,
        totalProducts: 0,
        totalSales: 0,
        commission: 0,
        isVerified: user.isVerified || true,
        createdAt: new Date(),
        updatedAt: new Date()
      };
    } else {
      // Dedicated furniture vendor - check if exists
      vendor = await FurnitureVendor.findById(userId);
      if (!vendor) {
        return res.status(404).json({
          success: false,
          message: 'Vendor not found'
        });
      }
    }

    const furnitureData = {
      ...req.body,
      vendor: {
        _id: vendor._id,
        companyName: vendor.companyName,
        email: vendor.email,
        rating: vendor.rating || 0
      }
    };

    const furniture = await Furniture.create(furnitureData);

    res.status(201).json({
      success: true,
      furniture,
      message: 'Furniture created successfully'
    });
  } catch (error: any) {
    console.error('❌ createFurniture error:', error);
    console.error('❌ Error message:', error.message);
    console.error('❌ Error stack:', error.stack);
    console.error('❌ Error name:', error.name);
    console.error('❌ Request body:', req.body);
    
    // Handle validation errors
    if (error.name === 'ValidationError') {
      const validationErrors = Object.values(error.errors || {}).map((err: any) => err.message);
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: validationErrors,
        error: error.message
      });
    }
    
    res.status(500).json({
      success: false,
      message: 'Failed to create furniture',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error',
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
};

// Update furniture (vendor only)
export const updateFurniture = async (req: AuthedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const vendorId = req.user?.id;

    if (!vendorId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized'
      });
    }

    const furniture = await Furniture.findById(id);
    if (!furniture) {
      return res.status(404).json({
        success: false,
        message: 'Furniture not found'
      });
    }

    // Check if vendor owns this furniture
    if (furniture.vendor._id.toString() !== vendorId) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this furniture'
      });
    }

    const updatedFurniture = await Furniture.findByIdAndUpdate(
      id,
      req.body,
      { new: true, runValidators: true }
    ).populate('vendor._id', 'companyName email rating');

    res.json({
      success: true,
      furniture: updatedFurniture,
      message: 'Furniture updated successfully'
    });
  } catch (error: any) {
    console.error('updateFurniture error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to update furniture',
      error: error.message
    });
  }
};

// Delete furniture (vendor or admin)
export const deleteFurniture = async (req: AuthedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id;
    const userRole = req.user?.role || (req.user as any)?.type;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized'
      });
    }

    const furniture = await Furniture.findById(id);
    if (!furniture) {
      return res.status(404).json({
        success: false,
        message: 'Furniture not found'
      });
    }

    // Admins can delete any furniture, vendors can only delete their own
    const isAdmin = userRole === 'admin';
    const isVendorOwner = furniture.vendor._id.toString() === userId.toString();

    if (!isAdmin && !isVendorOwner) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this furniture'
      });
    }

    await Furniture.findByIdAndDelete(id);

    res.json({
      success: true,
      message: 'Furniture deleted successfully'
    });
  } catch (error: any) {
    console.error('deleteFurniture error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to delete furniture',
      error: error.message
    });
  }
};

// Get vendor's furniture (vendor only)
export const getVendorFurniture = async (req: AuthedRequest, res: Response) => {
  try {
    const vendorId = req.user?.id;

    if (!vendorId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized'
      });
    }

    const furniture = await Furniture.find({ 'vendor._id': vendorId })
      .sort({ createdAt: -1 })
      .populate('vendor._id', 'companyName email rating');

    res.json({
      success: true,
      furniture
    });
  } catch (error: any) {
    console.error('getVendorFurniture error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch vendor furniture',
      error: error.message
    });
  }
};

// Get admin furniture (admin only)
export const getAdminFurniture = async (req: AuthedRequest, res: Response) => {
  try {
    const furniture = await Furniture.find()
      .sort({ createdAt: -1 })
      .populate('vendor._id', 'companyName email rating');

    res.json({
      success: true,
      furniture
    });
  } catch (error: any) {
    console.error('getAdminFurniture error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch furniture',
      error: error.message
    });
  }
};

// Get furniture stats (admin only)
export const getFurnitureStats = async (req: AuthedRequest, res: Response) => {
  try {
    const totalFurniture = await Furniture.countDocuments();
    const activeFurniture = await Furniture.countDocuments({ status: 'active' });
    const outOfStock = await Furniture.countDocuments({ status: 'out_of_stock' });
    const featuredFurniture = await Furniture.countDocuments({ isFeatured: true });

    const categoryStats = await Furniture.aggregate([
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 },
          avgPrice: { $avg: '$price' }
        }
      },
      {
        $sort: { count: -1 }
      }
    ]);

    const priceStats = await Furniture.aggregate([
      {
        $group: {
          _id: null,
          minPrice: { $min: '$price' },
          maxPrice: { $max: '$price' },
          avgPrice: { $avg: '$price' }
        }
      }
    ]);

    res.json({
      success: true,
      stats: {
        totalFurniture,
        activeFurniture,
        outOfStock,
        featuredFurniture,
        categoryStats,
        priceStats: priceStats[0] || {}
      }
    });
  } catch (error: any) {
    console.error('getFurnitureStats error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch furniture stats',
      error: error.message
    });
  }
};

// Get furniture categories
export const getFurnitureCategories = async (req: Request, res: Response) => {
  try {
    // Get unique categories from furniture collection (filter out null/undefined)
    const categories = await Furniture.distinct('category');
    const validCategories = categories.filter(cat => cat != null && cat !== '');
    
    // Also get category counts
    const categoryStats = await Furniture.aggregate([
      {
        $match: { 
          category: { 
            $exists: true, 
            $nin: [null, ''] 
          } 
        }
      },
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 }
        }
      },
      {
        $sort: { count: -1 }
      }
    ]);

    res.json({
      success: true,
      data: validCategories.map(cat => {
        const stat = categoryStats.find((s: any) => s._id === cat);
        return {
          name: cat,
          count: stat?.count || 0
        };
      })
    });
  } catch (error: any) {
    console.error('getFurnitureCategories error:', error.message);
    // Return empty array instead of error if collection doesn't exist or is empty
    res.json({
      success: true,
      data: []
    });
  }
};

// Upload furniture images (multer middleware is applied at route level)
export const uploadFurnitureImages = async (req: AuthedRequest, res: Response) => {
  try {
    console.log('📸 uploadFurnitureImages called');
    console.log('📸 req.files:', req.files);
    console.log('📸 req.files type:', typeof req.files);
    console.log('📸 req.files is array:', Array.isArray(req.files));
    console.log('📸 req.body:', req.body);
    console.log('📸 req.headers:', req.headers);
    console.log('📸 User:', req.user);
    
    if (!req.files) {
      console.log('❌ No files in req.files');
      return res.status(400).json({
        success: false,
        message: 'No files uploaded. Please ensure you are uploading image files.'
      });
    }

    // Handle both array and single file cases
    let files: Express.Multer.File[] = [];
    
    if (Array.isArray(req.files)) {
      console.log('📸 Files is array, length:', req.files.length);
      files = req.files;
    } else if (req.files && typeof req.files === 'object') {
      // If it's an object with fieldnames, extract all files
      console.log('📸 Files is object, extracting...');
      const filesObj = req.files as { [fieldname: string]: Express.Multer.File[] };
      files = Object.values(filesObj).flat();
      console.log('📸 Extracted files count:', files.length);
    }

    if (files.length === 0) {
      console.log('❌ No files after processing');
      return res.status(400).json({
        success: false,
        message: 'No files uploaded'
      });
    }

    console.log('📸 Processing', files.length, 'files');
    
    // Upload files to Azure Blob Storage
    const uploadedFiles = await Promise.all(
      files.map(async (file: Express.Multer.File) => {
        try {
          // Ensure file.buffer exists (from memoryStorage)
          if (!file.buffer) {
            throw new Error('File buffer is missing. Ensure multer is configured with memoryStorage.');
          }
          
          console.log('📸 Uploading file to Azure:', file.originalname);
          const azureUrl = await uploadToAzure(
            file.buffer,
            file.originalname,
            file.mimetype,
            'furniture'
          );
          
          const fileData = {
            filename: file.originalname,
            originalname: file.originalname,
            mimetype: file.mimetype,
            size: file.size,
            path: azureUrl, // Azure Blob Storage URL
            url: azureUrl // Full Azure Blob Storage URL
          };
          console.log('✅ File uploaded to Azure:', azureUrl);
          return fileData;
        } catch (uploadError: any) {
          console.error('❌ Error uploading file to Azure:', uploadError);
          throw new Error(`Failed to upload ${file.originalname}: ${uploadError.message}`);
        }
      })
    );

    console.log('✅ Upload successful, returning', uploadedFiles.length, 'files');
    res.json({
      success: true,
      message: 'Images uploaded successfully',
      files: uploadedFiles
    });
  } catch (error: any) {
    console.error('❌ uploadFurnitureImages error:', error.message);
    console.error('❌ Error stack:', error.stack);
    res.status(500).json({
      success: false,
      message: 'Failed to process uploaded files',
      error: error.message
    });
  }
};
