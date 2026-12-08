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
exports.uploadFurnitureImages = exports.getFurnitureCategories = exports.getFurnitureStats = exports.getAdminFurniture = exports.getVendorFurniture = exports.deleteFurniture = exports.updateFurniture = exports.createFurniture = exports.getFurnitureById = exports.getAllFurniture = void 0;
const furniture_model_1 = __importDefault(require("../models/furniture.model"));
const furniture_vendor_model_1 = __importDefault(require("../models/furniture-vendor.model"));
const user_model_1 = __importDefault(require("../models/user.model"));
const uploadToAzure_1 = require("../utils/uploadToAzure");
// Get all furniture (public)
const getAllFurniture = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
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
        const { page = 1, limit = 12, sort = 'createdAt', order = 'desc', category, search, minPrice, maxPrice, isNew, isFeatured, isBestSeller } = req.query;
        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        const skip = (pageNum - 1) * limitNum;
        // Build filter
        const filter = { status: 'active' };
        if (category)
            filter.category = category;
        if (isNew === 'true')
            filter.isNewProduct = true;
        if (isFeatured === 'true')
            filter.isFeatured = true;
        if (isBestSeller === 'true')
            filter.isBestSeller = true;
        if (minPrice || maxPrice) {
            filter.price = {};
            if (minPrice)
                filter.price.$gte = parseFloat(minPrice);
            if (maxPrice)
                filter.price.$lte = parseFloat(maxPrice);
        }
        if (search) {
            filter.$or = [
                { name: { $regex: search, $options: 'i' } },
                { description: { $regex: search, $options: 'i' } },
                { brand: { $regex: search, $options: 'i' } },
                { tags: { $in: [new RegExp(search, 'i')] } }
            ];
        }
        // Build sort
        const sortObj = {};
        sortObj[sort] = order === 'desc' ? -1 : 1;
        // Try to query furniture, but handle errors gracefully
        let furniture = [];
        let total = 0;
        try {
            furniture = yield furniture_model_1.default.find(filter)
                .sort(sortObj)
                .skip(skip)
                .limit(limitNum)
                .lean(); // Use lean() to avoid populate issues
            total = yield furniture_model_1.default.countDocuments(filter);
        }
        catch (dbError) {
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
    }
    catch (error) {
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
});
exports.getAllFurniture = getAllFurniture;
// Get furniture by ID (public)
const getFurnitureById = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const furniture = yield furniture_model_1.default.findById(id)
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
    }
    catch (error) {
        console.error('getFurnitureById error:', error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch furniture',
            error: error.message
        });
    }
});
exports.getFurnitureById = getFurnitureById;
// Create furniture (vendor only)
const createFurniture = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c;
    try {
        const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
        // Check both role and type fields (for backward compatibility)
        const userRole = ((_b = req.user) === null || _b === void 0 ? void 0 : _b.role) || ((_c = req.user) === null || _c === void 0 ? void 0 : _c.type);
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
            const user = yield user_model_1.default.findById(userId);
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
        }
        else {
            // Dedicated furniture vendor - check if exists
            vendor = yield furniture_vendor_model_1.default.findById(userId);
            if (!vendor) {
                return res.status(404).json({
                    success: false,
                    message: 'Vendor not found'
                });
            }
        }
        const furnitureData = Object.assign(Object.assign({}, req.body), { vendor: {
                _id: vendor._id,
                companyName: vendor.companyName,
                email: vendor.email,
                rating: vendor.rating || 0
            } });
        const furniture = yield furniture_model_1.default.create(furnitureData);
        res.status(201).json({
            success: true,
            furniture,
            message: 'Furniture created successfully'
        });
    }
    catch (error) {
        console.error('❌ createFurniture error:', error);
        console.error('❌ Error message:', error.message);
        console.error('❌ Error stack:', error.stack);
        console.error('❌ Error name:', error.name);
        console.error('❌ Request body:', req.body);
        // Handle validation errors
        if (error.name === 'ValidationError') {
            const validationErrors = Object.values(error.errors || {}).map((err) => err.message);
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
});
exports.createFurniture = createFurniture;
// Update furniture (vendor only)
const updateFurniture = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const { id } = req.params;
        const vendorId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
        if (!vendorId) {
            return res.status(401).json({
                success: false,
                message: 'Unauthorized'
            });
        }
        const furniture = yield furniture_model_1.default.findById(id);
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
        const updatedFurniture = yield furniture_model_1.default.findByIdAndUpdate(id, req.body, { new: true, runValidators: true }).populate('vendor._id', 'companyName email rating');
        res.json({
            success: true,
            furniture: updatedFurniture,
            message: 'Furniture updated successfully'
        });
    }
    catch (error) {
        console.error('updateFurniture error:', error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to update furniture',
            error: error.message
        });
    }
});
exports.updateFurniture = updateFurniture;
// Delete furniture (vendor or admin)
const deleteFurniture = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c;
    try {
        const { id } = req.params;
        const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
        const userRole = ((_b = req.user) === null || _b === void 0 ? void 0 : _b.role) || ((_c = req.user) === null || _c === void 0 ? void 0 : _c.type);
        if (!userId) {
            return res.status(401).json({
                success: false,
                message: 'Unauthorized'
            });
        }
        const furniture = yield furniture_model_1.default.findById(id);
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
        yield furniture_model_1.default.findByIdAndDelete(id);
        res.json({
            success: true,
            message: 'Furniture deleted successfully'
        });
    }
    catch (error) {
        console.error('deleteFurniture error:', error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to delete furniture',
            error: error.message
        });
    }
});
exports.deleteFurniture = deleteFurniture;
// Get vendor's furniture (vendor only)
const getVendorFurniture = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const vendorId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
        if (!vendorId) {
            return res.status(401).json({
                success: false,
                message: 'Unauthorized'
            });
        }
        const furniture = yield furniture_model_1.default.find({ 'vendor._id': vendorId })
            .sort({ createdAt: -1 })
            .populate('vendor._id', 'companyName email rating');
        res.json({
            success: true,
            furniture
        });
    }
    catch (error) {
        console.error('getVendorFurniture error:', error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch vendor furniture',
            error: error.message
        });
    }
});
exports.getVendorFurniture = getVendorFurniture;
// Get admin furniture (admin only)
const getAdminFurniture = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const furniture = yield furniture_model_1.default.find()
            .sort({ createdAt: -1 })
            .populate('vendor._id', 'companyName email rating');
        res.json({
            success: true,
            furniture
        });
    }
    catch (error) {
        console.error('getAdminFurniture error:', error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch furniture',
            error: error.message
        });
    }
});
exports.getAdminFurniture = getAdminFurniture;
// Get furniture stats (admin only)
const getFurnitureStats = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const totalFurniture = yield furniture_model_1.default.countDocuments();
        const activeFurniture = yield furniture_model_1.default.countDocuments({ status: 'active' });
        const outOfStock = yield furniture_model_1.default.countDocuments({ status: 'out_of_stock' });
        const featuredFurniture = yield furniture_model_1.default.countDocuments({ isFeatured: true });
        const categoryStats = yield furniture_model_1.default.aggregate([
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
        const priceStats = yield furniture_model_1.default.aggregate([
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
    }
    catch (error) {
        console.error('getFurnitureStats error:', error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch furniture stats',
            error: error.message
        });
    }
});
exports.getFurnitureStats = getFurnitureStats;
// Get furniture categories
const getFurnitureCategories = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // Get unique categories from furniture collection (filter out null/undefined)
        const categories = yield furniture_model_1.default.distinct('category');
        const validCategories = categories.filter(cat => cat != null && cat !== '');
        // Also get category counts
        const categoryStats = yield furniture_model_1.default.aggregate([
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
                const stat = categoryStats.find((s) => s._id === cat);
                return {
                    name: cat,
                    count: (stat === null || stat === void 0 ? void 0 : stat.count) || 0
                };
            })
        });
    }
    catch (error) {
        console.error('getFurnitureCategories error:', error.message);
        // Return empty array instead of error if collection doesn't exist or is empty
        res.json({
            success: true,
            data: []
        });
    }
});
exports.getFurnitureCategories = getFurnitureCategories;
// Upload furniture images (multer middleware is applied at route level)
const uploadFurnitureImages = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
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
        let files = [];
        if (Array.isArray(req.files)) {
            console.log('📸 Files is array, length:', req.files.length);
            files = req.files;
        }
        else if (req.files && typeof req.files === 'object') {
            // If it's an object with fieldnames, extract all files
            console.log('📸 Files is object, extracting...');
            const filesObj = req.files;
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
        const uploadedFiles = yield Promise.all(files.map((file) => __awaiter(void 0, void 0, void 0, function* () {
            try {
                // Ensure file.buffer exists (from memoryStorage)
                if (!file.buffer) {
                    throw new Error('File buffer is missing. Ensure multer is configured with memoryStorage.');
                }
                console.log('📸 Uploading file to Azure:', file.originalname);
                const azureUrl = yield (0, uploadToAzure_1.uploadToAzure)(file.buffer, file.originalname, file.mimetype, 'furniture');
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
            }
            catch (uploadError) {
                console.error('❌ Error uploading file to Azure:', uploadError);
                throw new Error(`Failed to upload ${file.originalname}: ${uploadError.message}`);
            }
        })));
        console.log('✅ Upload successful, returning', uploadedFiles.length, 'files');
        res.json({
            success: true,
            message: 'Images uploaded successfully',
            files: uploadedFiles
        });
    }
    catch (error) {
        console.error('❌ uploadFurnitureImages error:', error.message);
        console.error('❌ Error stack:', error.stack);
        res.status(500).json({
            success: false,
            message: 'Failed to process uploaded files',
            error: error.message
        });
    }
});
exports.uploadFurnitureImages = uploadFurnitureImages;
