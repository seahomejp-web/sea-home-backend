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
exports.getVendorDeliveries = exports.getVendorSettings = exports.getVendorAnalytics = exports.getVendorPromotions = exports.getVendorPayments = exports.getVendorInventory = exports.getVendorCustomers = exports.getVendorOrders = exports.getFurnitureVendorStats = exports.getVendorStats = exports.deleteFurnitureVendor = exports.updateFurnitureVendor = exports.getFurnitureVendorById = exports.getFurnitureVendors = exports.loginFurnitureVendor = exports.registerFurnitureVendor = void 0;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const furniture_vendor_model_1 = __importDefault(require("../models/furniture-vendor.model"));
const environment_config_1 = __importDefault(require("../config/environment.config"));
// Register Furniture Vendor
const registerFurnitureVendor = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { name, email, password, phone, companyName, businessLicense, address, description, specialties, website, socialMedia } = req.body;
        // Check if vendor already exists
        const existingVendor = yield furniture_vendor_model_1.default.findOne({
            $or: [{ email }, { businessLicense }]
        });
        if (existingVendor) {
            return res.status(400).json({
                success: false,
                message: 'Vendor with this email or business license already exists'
            });
        }
        // Hash password
        const hashedPassword = yield bcryptjs_1.default.hash(password, 10);
        // Create vendor
        const vendor = yield furniture_vendor_model_1.default.create({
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
        // Generate JWT token
        const token = jsonwebtoken_1.default.sign({ id: vendor._id, role: 'furniture_vendor' }, environment_config_1.default.JWT_SECRET, { expiresIn: '7d' });
        // Remove password from response
        const vendorResponse = vendor.toObject();
        delete vendorResponse.password;
        res.status(201).json({
            success: true,
            data: vendorResponse,
            token,
            message: 'Furniture vendor registered successfully'
        });
    }
    catch (err) {
        console.error('registerFurnitureVendor error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to register furniture vendor',
            error: err.message
        });
    }
});
exports.registerFurnitureVendor = registerFurnitureVendor;
// Login Furniture Vendor
const loginFurnitureVendor = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { email, password } = req.body;
        const normalizedEmail = String(email || '').trim().toLowerCase();
        const vendor = yield furniture_vendor_model_1.default.findOne({ email: normalizedEmail });
        if (!vendor) {
            return res.status(401).json({
                success: false,
                message: 'Invalid credentials'
            });
        }
        const isPasswordValid = yield bcryptjs_1.default.compare(password, vendor.password);
        if (!isPasswordValid) {
            return res.status(401).json({
                success: false,
                message: 'Invalid credentials'
            });
        }
        const token = jsonwebtoken_1.default.sign({ id: vendor._id, role: 'furniture_vendor' }, environment_config_1.default.JWT_SECRET, { expiresIn: '7d' });
        const vendorResponse = vendor.toObject();
        delete vendorResponse.password;
        res.json({
            success: true,
            data: vendorResponse,
            token,
            message: 'Login successful'
        });
    }
    catch (err) {
        console.error('loginFurnitureVendor error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Login failed',
            error: err.message
        });
    }
});
exports.loginFurnitureVendor = loginFurnitureVendor;
// Get All Furniture Vendors (Admin)
const getFurnitureVendors = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { page = 1, limit = 10, isVerified, isActive, city } = req.query;
        const skip = (Number(page) - 1) * Number(limit);
        const filter = {};
        if (isVerified !== undefined)
            filter.isVerified = isVerified;
        if (isActive !== undefined)
            filter.isActive = isActive;
        if (city)
            filter['address.city'] = new RegExp(city, 'i');
        const vendors = yield furniture_vendor_model_1.default.find(filter)
            .select('-password')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(Number(limit));
        const total = yield furniture_vendor_model_1.default.countDocuments(filter);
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
    }
    catch (err) {
        console.error('getFurnitureVendors error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch furniture vendors',
            error: err.message
        });
    }
});
exports.getFurnitureVendors = getFurnitureVendors;
// Get Furniture Vendor by ID
const getFurnitureVendorById = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const { id } = req.params;
        const vendorId = id || ((_a = req.user) === null || _a === void 0 ? void 0 : _a.id);
        const vendor = yield furniture_vendor_model_1.default.findById(vendorId).select('-password');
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
    }
    catch (err) {
        console.error('getFurnitureVendorById error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch furniture vendor',
            error: err.message
        });
    }
});
exports.getFurnitureVendorById = getFurnitureVendorById;
// Update Furniture Vendor
const updateFurnitureVendor = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const { id } = req.params;
        const vendorId = id || ((_a = req.user) === null || _a === void 0 ? void 0 : _a.id);
        const updateData = req.body;
        // Don't allow password update through this endpoint
        delete updateData.password;
        const vendor = yield furniture_vendor_model_1.default.findByIdAndUpdate(vendorId, updateData, { new: true, runValidators: true }).select('-password');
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
    }
    catch (err) {
        console.error('updateFurnitureVendor error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to update furniture vendor',
            error: err.message
        });
    }
});
exports.updateFurnitureVendor = updateFurnitureVendor;
// Delete Furniture Vendor (Admin)
const deleteFurnitureVendor = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const vendor = yield furniture_vendor_model_1.default.findByIdAndDelete(id);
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
    }
    catch (err) {
        console.error('deleteFurnitureVendor error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to delete furniture vendor',
            error: err.message
        });
    }
});
exports.deleteFurnitureVendor = deleteFurnitureVendor;
// Get Vendor Stats (for individual vendor)
const getVendorStats = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c;
    try {
        const vendorId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
        if (!vendorId) {
            return res.status(401).json({
                success: false,
                message: 'Vendor ID not found'
            });
        }
        // Get vendor's furniture stats
        const Furniture = require('../models/furniture.model').default;
        const totalProducts = yield Furniture.countDocuments({ vendor: vendorId });
        const activeProducts = yield Furniture.countDocuments({
            vendor: vendorId,
            status: 'active'
        });
        const featuredProducts = yield Furniture.countDocuments({
            vendor: vendorId,
            isFeatured: true
        });
        const lowStockProducts = yield Furniture.countDocuments({
            vendor: vendorId,
            stock: { $lt: 10 }
        });
        // Calculate average rating
        const ratingStats = yield Furniture.aggregate([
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
            totalSales: ((_b = ratingStats[0]) === null || _b === void 0 ? void 0 : _b.totalSales) || 0,
            avgRating: ((_c = ratingStats[0]) === null || _c === void 0 ? void 0 : _c.avgRating) || 0
        };
        res.json({
            success: true,
            data: stats
        });
    }
    catch (err) {
        console.error('getVendorStats error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch vendor stats',
            error: err.message
        });
    }
});
exports.getVendorStats = getVendorStats;
// Get Furniture Vendor Stats (Admin)
const getFurnitureVendorStats = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const totalVendors = yield furniture_vendor_model_1.default.countDocuments();
        const verifiedVendors = yield furniture_vendor_model_1.default.countDocuments({ isVerified: true });
        const activeVendors = yield furniture_vendor_model_1.default.countDocuments({ isActive: true });
        const pendingVerification = yield furniture_vendor_model_1.default.countDocuments({
            isVerified: false,
            isActive: true
        });
        const cityStats = yield furniture_vendor_model_1.default.aggregate([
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
        const ratingStats = yield furniture_vendor_model_1.default.aggregate([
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
    }
    catch (err) {
        console.error('getFurnitureVendorStats error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch furniture vendor stats',
            error: err.message
        });
    }
});
exports.getFurnitureVendorStats = getFurnitureVendorStats;
// Get vendor orders (stub - returns empty array for now)
const getVendorOrders = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // TODO: Implement actual orders logic
        res.json({
            success: true,
            data: [],
            message: 'Orders fetched successfully'
        });
    }
    catch (err) {
        console.error('getVendorOrders error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch orders',
            error: err.message
        });
    }
});
exports.getVendorOrders = getVendorOrders;
// Get vendor customers (stub - returns empty array for now)
const getVendorCustomers = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // TODO: Implement actual customers logic
        res.json({
            success: true,
            data: [],
            message: 'Customers fetched successfully'
        });
    }
    catch (err) {
        console.error('getVendorCustomers error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch customers',
            error: err.message
        });
    }
});
exports.getVendorCustomers = getVendorCustomers;
// Get vendor inventory (stub - returns empty array for now)
const getVendorInventory = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // TODO: Implement actual inventory logic
        res.json({
            success: true,
            data: [],
            message: 'Inventory fetched successfully'
        });
    }
    catch (err) {
        console.error('getVendorInventory error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch inventory',
            error: err.message
        });
    }
});
exports.getVendorInventory = getVendorInventory;
// Get vendor payments (stub - returns empty array for now)
const getVendorPayments = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // TODO: Implement actual payments logic
        res.json({
            success: true,
            data: [],
            message: 'Payments fetched successfully'
        });
    }
    catch (err) {
        console.error('getVendorPayments error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch payments',
            error: err.message
        });
    }
});
exports.getVendorPayments = getVendorPayments;
// Get vendor promotions (stub - returns empty array for now)
const getVendorPromotions = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // TODO: Implement actual promotions logic
        res.json({
            success: true,
            data: [],
            message: 'Promotions fetched successfully'
        });
    }
    catch (err) {
        console.error('getVendorPromotions error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch promotions',
            error: err.message
        });
    }
});
exports.getVendorPromotions = getVendorPromotions;
// Get vendor analytics (stub - returns empty object for now)
const getVendorAnalytics = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // TODO: Implement actual analytics logic
        res.json({
            success: true,
            data: {},
            message: 'Analytics fetched successfully'
        });
    }
    catch (err) {
        console.error('getVendorAnalytics error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch analytics',
            error: err.message
        });
    }
});
exports.getVendorAnalytics = getVendorAnalytics;
// Get vendor settings
const getVendorSettings = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c;
    try {
        const vendorId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
        if (!vendorId) {
            return res.status(401).json({
                success: false,
                message: 'Unauthorized'
            });
        }
        // Check if user is a furniture vendor (User model with furniture_vendor role)
        const userRole = ((_b = req.user) === null || _b === void 0 ? void 0 : _b.role) || ((_c = req.user) === null || _c === void 0 ? void 0 : _c.type);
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
        const vendor = yield furniture_vendor_model_1.default.findById(vendorId).select('-password');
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
                notifications: vendor.notifications || {},
                preferences: vendor.preferences || {},
                businessHours: vendor.businessHours || {}
            },
            message: 'Settings fetched successfully'
        });
    }
    catch (err) {
        console.error('getVendorSettings error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch settings',
            error: err.message
        });
    }
});
exports.getVendorSettings = getVendorSettings;
// Get vendor deliveries (stub - returns empty array for now)
const getVendorDeliveries = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // TODO: Implement actual deliveries logic
        res.json({
            success: true,
            data: [],
            message: 'Deliveries fetched successfully'
        });
    }
    catch (err) {
        console.error('getVendorDeliveries error:', err.message || err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch deliveries',
            error: err.message
        });
    }
});
exports.getVendorDeliveries = getVendorDeliveries;
