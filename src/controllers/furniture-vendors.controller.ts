import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import FurnitureVendor from '../models/furniture-vendor.model';
import config from '../config/environment.config';
import crypto from 'crypto';
import AuthSession from '../models/auth-session.model';
import { createAuthCredentials } from '../services/auth-token.service';

interface AuthedRequest extends Request {
  user?: any;
}

// Register Furniture Vendor
export const registerFurnitureVendor = async (req: Request, res: Response) => {
  try {
    const {
      name,
      email,
      password,
      phone,
      companyName,
      businessLicense,
      address,
      description,
      specialties,
      website,
      socialMedia
    } = req.body;

    // Check if vendor already exists
    const existingVendor = await FurnitureVendor.findOne({ 
      $or: [{ email }, { businessLicense }] 
    });
    
    if (existingVendor) {
      return res.status(400).json({
        success: false,
        message: 'Vendor with this email or business license already exists'
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create vendor
    const vendor = await FurnitureVendor.create({
      name,
      email,
      password: hashedPassword,
      phone,
      companyName,
      businessLicense,
      address,
      description,
      specialties,
      website,
      socialMedia,
      isActive: true, // Set to active by default
      isVerified: false, // Set to false by default, admin can verify later
      rating: 0,
      reviewCount: 0
    });

    // Remove password from response
    const vendorResponse = vendor.toObject();
    delete (vendorResponse as any).password;

    res.status(201).json({
      success: true,
      data: vendorResponse,
      message: 'Furniture vendor registered successfully'
    });
  } catch (err: any) {
    console.error('registerFurnitureVendor error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to register furniture vendor',
      error: err.message 
    });
  }
};

// Login Furniture Vendor
export const loginFurnitureVendor = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = String(email || '').trim().toLowerCase();

    const vendor = await FurnitureVendor.findOne({ email: normalizedEmail });
    if (!vendor) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    const isPasswordValid = await bcrypt.compare(password, vendor.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    if (!vendor.isActive) {
      return res.status(403).json({
        success: false,
        message: 'This vendor account is inactive'
      });
    }

    if (!vendor.isVerified) {
      return res.status(403).json({
        success: false,
        message: 'Account pending admin verification'
      });
    }

    const sessionId = crypto.randomUUID();
    const credentials = createAuthCredentials({
      userId: String(vendor._id),
      role: 'furniture_vendor',
      tokenVersion: 0,
      sessionId,
      secret: config.JWT_SECRET,
    });
    await AuthSession.create({
      userId: vendor._id,
      sessionId,
      refreshTokenHash: credentials.refreshTokenHash,
      active: true,
      expiresAt: credentials.refreshExpiresAt,
      lastUsedAt: new Date(),
      userAgent: String(req.headers['user-agent'] || ''),
      ipAddress: String(req.ip || ''),
    });

    const vendorResponse = vendor.toObject();
    delete (vendorResponse as any).password;

    res.json({
      success: true,
      data: vendorResponse,
      token: credentials.accessToken,
      accessToken: credentials.accessToken,
      refreshToken: credentials.refreshToken,
      message: 'Login successful'
    });
  } catch (err: any) {
    console.error('loginFurnitureVendor error:', err.message || err);
    res.status(500).json({
      success: false,
      message: 'Login failed',
      error: err.message
    });
  }
};

// Get All Furniture Vendors (Admin)
export const getFurnitureVendors = async (req: AuthedRequest, res: Response) => {
  try {
    const { page = 1, limit = 10, isVerified, isActive, city } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const filter: any = {};
    if (isVerified !== undefined) filter.isVerified = isVerified;
    if (isActive !== undefined) filter.isActive = isActive;
    if (city) filter['address.city'] = new RegExp(city as string, 'i');

    const vendors = await FurnitureVendor.find(filter)
      .select('-password')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit));

    const total = await FurnitureVendor.countDocuments(filter);

    res.json({
      success: true,
      data: vendors,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit))
      }
    });
  } catch (err: any) {
    console.error('getFurnitureVendors error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch furniture vendors',
      error: err.message 
    });
  }
};

// Get Furniture Vendor by ID
export const getFurnitureVendorById = async (req: AuthedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const vendorId = id || req.user?.id;

    const vendor = await FurnitureVendor.findById(vendorId).select('-password');
    if (!vendor) {
      return res.status(404).json({
        success: false,
        message: 'Furniture vendor not found'
      });
    }

    res.json({
      success: true,
      data: vendor
    });
  } catch (err: any) {
    console.error('getFurnitureVendorById error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch furniture vendor',
      error: err.message 
    });
  }
};

// Update Furniture Vendor
export const updateFurnitureVendor = async (req: AuthedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const vendorId = id || req.user?.id;
    const updateData = req.body;

    // Don't allow password update through this endpoint
    delete updateData.password;

    const vendor = await FurnitureVendor.findByIdAndUpdate(
      vendorId,
      updateData,
      { new: true, runValidators: true }
    ).select('-password');

    if (!vendor) {
      return res.status(404).json({
        success: false,
        message: 'Furniture vendor not found'
      });
    }

    res.json({
      success: true,
      data: vendor,
      message: 'Furniture vendor updated successfully'
    });
  } catch (err: any) {
    console.error('updateFurnitureVendor error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to update furniture vendor',
      error: err.message 
    });
  }
};

// Delete Furniture Vendor (Admin)
export const deleteFurnitureVendor = async (req: AuthedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const vendor = await FurnitureVendor.findByIdAndDelete(id);

    if (!vendor) {
      return res.status(404).json({
        success: false,
        message: 'Furniture vendor not found'
      });
    }

    res.json({
      success: true,
      message: 'Furniture vendor deleted successfully'
    });
  } catch (err: any) {
    console.error('deleteFurnitureVendor error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to delete furniture vendor',
      error: err.message 
    });
  }
};

// Get Vendor Stats (for individual vendor)
export const getVendorStats = async (req: AuthedRequest, res: Response) => {
  try {
    const vendorId = req.user?.id;
    
    if (!vendorId) {
      return res.status(401).json({
        success: false,
        message: 'Vendor ID not found'
      });
    }

    // Get vendor's furniture stats
    const Furniture = require('../models/furniture.model').default;
    
    const totalProducts = await Furniture.countDocuments({ vendor: vendorId });
    const activeProducts = await Furniture.countDocuments({ 
      vendor: vendorId, 
      status: 'active' 
    });
    const featuredProducts = await Furniture.countDocuments({ 
      vendor: vendorId, 
      isFeatured: true 
    });
    const lowStockProducts = await Furniture.countDocuments({ 
      vendor: vendorId, 
      stock: { $lt: 10 } 
    });

    // Calculate average rating
    const ratingStats = await Furniture.aggregate([
      { $match: { vendor: vendorId } },
      {
        $group: {
          _id: null,
          avgRating: { $avg: '$rating' },
          totalSales: { $sum: '$totalSales' }
        }
      }
    ]);

    const stats = {
      totalProducts,
      activeProducts,
      featuredProducts,
      lowStockProducts,
      totalSales: ratingStats[0]?.totalSales || 0,
      avgRating: ratingStats[0]?.avgRating || 0
    };

    res.json({
      success: true,
      data: stats
    });
  } catch (err: any) {
    console.error('getVendorStats error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch vendor stats',
      error: err.message 
    });
  }
};

// Get Furniture Vendor Stats (Admin)
export const getFurnitureVendorStats = async (req: AuthedRequest, res: Response) => {
  try {
    const totalVendors = await FurnitureVendor.countDocuments();
    const verifiedVendors = await FurnitureVendor.countDocuments({ isVerified: true });
    const activeVendors = await FurnitureVendor.countDocuments({ isActive: true });
    const pendingVerification = await FurnitureVendor.countDocuments({ 
      isVerified: false, 
      isActive: true 
    });

    const cityStats = await FurnitureVendor.aggregate([
      {
        $group: {
          _id: '$address.city',
          count: { $sum: 1 }
        }
      },
      {
        $sort: { count: -1 }
      },
      {
        $limit: 10
      }
    ]);

    const ratingStats = await FurnitureVendor.aggregate([
      {
        $group: {
          _id: null,
          avgRating: { $avg: '$rating' },
          maxRating: { $max: '$rating' },
          minRating: { $min: '$rating' }
        }
      }
    ]);

    res.json({
      success: true,
      data: {
        total: totalVendors,
        verified: verifiedVendors,
        active: activeVendors,
        pendingVerification,
        cityBreakdown: cityStats,
        ratingStats: ratingStats[0] || { avgRating: 0, maxRating: 0, minRating: 0 }
      }
    });
  } catch (err: any) {
    console.error('getFurnitureVendorStats error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch furniture vendor stats',
      error: err.message 
    });
  }
};

// Get vendor orders (stub - returns empty array for now)
export const getVendorOrders = async (req: AuthedRequest, res: Response) => {
  try {
    // TODO: Implement actual orders logic
    res.json({
      success: true,
      data: [],
      message: 'Orders fetched successfully'
    });
  } catch (err: any) {
    console.error('getVendorOrders error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch orders',
      error: err.message 
    });
  }
};

// Get vendor customers (stub - returns empty array for now)
export const getVendorCustomers = async (req: AuthedRequest, res: Response) => {
  try {
    // TODO: Implement actual customers logic
    res.json({
      success: true,
      data: [],
      message: 'Customers fetched successfully'
    });
  } catch (err: any) {
    console.error('getVendorCustomers error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch customers',
      error: err.message 
    });
  }
};

// Get vendor inventory (stub - returns empty array for now)
export const getVendorInventory = async (req: AuthedRequest, res: Response) => {
  try {
    // TODO: Implement actual inventory logic
    res.json({
      success: true,
      data: [],
      message: 'Inventory fetched successfully'
    });
  } catch (err: any) {
    console.error('getVendorInventory error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch inventory',
      error: err.message 
    });
  }
};

// Get vendor payments (stub - returns empty array for now)
export const getVendorPayments = async (req: AuthedRequest, res: Response) => {
  try {
    // TODO: Implement actual payments logic
    res.json({
      success: true,
      data: [],
      message: 'Payments fetched successfully'
    });
  } catch (err: any) {
    console.error('getVendorPayments error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch payments',
      error: err.message 
    });
  }
};

// Get vendor promotions (stub - returns empty array for now)
export const getVendorPromotions = async (req: AuthedRequest, res: Response) => {
  try {
    // TODO: Implement actual promotions logic
    res.json({
      success: true,
      data: [],
      message: 'Promotions fetched successfully'
    });
  } catch (err: any) {
    console.error('getVendorPromotions error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch promotions',
      error: err.message 
    });
  }
};

// Get vendor analytics (stub - returns empty object for now)
export const getVendorAnalytics = async (req: AuthedRequest, res: Response) => {
  try {
    // TODO: Implement actual analytics logic
    res.json({
      success: true,
      data: {},
      message: 'Analytics fetched successfully'
    });
  } catch (err: any) {
    console.error('getVendorAnalytics error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch analytics',
      error: err.message 
    });
  }
};

// Get vendor settings
export const getVendorSettings = async (req: AuthedRequest, res: Response) => {
  try {
    const vendorId = req.user?.id;
    if (!vendorId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized'
      });
    }

    // Check if user is a furniture vendor (User model with furniture_vendor role)
    const userRole = req.user?.role || (req.user as any)?.type;
    if (userRole === 'furniture_vendor') {
      // User with furniture_vendor role - return default settings
      return res.json({
        success: true,
        data: {
          notifications: {},
          preferences: {},
          businessHours: {}
        },
        message: 'Settings fetched successfully'
      });
    }

    // Dedicated furniture vendor - get from FurnitureVendor model
    const vendor = await FurnitureVendor.findById(vendorId).select('-password');
    if (!vendor) {
      return res.status(404).json({
        success: false,
        message: 'Vendor not found'
      });
    }

    // Return vendor settings (with fallbacks for fields that might not exist)
    res.json({
      success: true,
      data: {
        notifications: (vendor as any).notifications || {},
        preferences: (vendor as any).preferences || {},
        businessHours: (vendor as any).businessHours || {}
      },
      message: 'Settings fetched successfully'
    });
  } catch (err: any) {
    console.error('getVendorSettings error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch settings',
      error: err.message 
    });
  }
};

// Get vendor deliveries (stub - returns empty array for now)
export const getVendorDeliveries = async (req: AuthedRequest, res: Response) => {
  try {
    // TODO: Implement actual deliveries logic
    res.json({
      success: true,
      data: [],
      message: 'Deliveries fetched successfully'
    });
  } catch (err: any) {
    console.error('getVendorDeliveries error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch deliveries',
      error: err.message 
    });
  }
};