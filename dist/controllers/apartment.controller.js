"use strict";
// import { Request, Response } from 'express';
// import Apartment from '../models/apartment.model';
// import User from '../models/user.model';
// import { getSocketIO } from '../utils/socket';
// import { v4 as uuidv4 } from 'uuid';
// import path from 'path';
// import { uploadToAzure } from '../utils/uploadToAzure';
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
exports.markAsFeatured = exports.getCompanyProperties = exports.testApartmentConnection = exports.getApartmentCount = exports.getAllApartmentsForAdmin = exports.getMyLentApartments = exports.getFeaturedApartments = exports.rejectApartment = exports.softDeleteApartment = exports.uploadApartmentImages = exports.updateApartment = exports.createApartment = exports.getApartmentById = exports.getPublicApartments = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const apartment_model_1 = __importDefault(require("../models/apartment.model"));
const user_model_1 = __importDefault(require("../models/user.model"));
const company_model_1 = __importDefault(require("../models/company.model"));
const socket_1 = require("../utils/socket");
const uploadToAzure_1 = require("../utils/uploadToAzure");
const getPublicApartments = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        console.log('🔍 getPublicApartments called');
        console.log('📊 Database connection state:', {
            readyState: mongoose_1.default.connection.readyState,
            databaseName: ((_a = mongoose_1.default.connection.db) === null || _a === void 0 ? void 0 : _a.databaseName) || 'unknown',
            host: mongoose_1.default.connection.host,
            port: mongoose_1.default.connection.port
        });
        // First, verify database connection and count all apartments
        try {
            const totalCount = yield apartment_model_1.default.countDocuments({});
            console.log(`📊 Total apartments in database: ${totalCount}`);
            // Try different count queries to see what works
            try {
                const withoutDeleted = yield apartment_model_1.default.countDocuments({ deletedAt: null });
                console.log(`📊 Apartments with deletedAt: null: ${withoutDeleted}`);
            }
            catch (e) {
                console.log(`📊 Could not count with deletedAt filter (Cosmos DB might not support this)`);
            }
            // Get a sample apartment to see its structure
            const sampleApt = yield apartment_model_1.default.findOne({}).lean();
            if (sampleApt) {
                console.log(`📊 Sample apartment structure:`, {
                    _id: sampleApt._id,
                    title: sampleApt.title,
                    status: sampleApt.status,
                    deletedAt: sampleApt.deletedAt,
                    hasStatus: 'status' in sampleApt,
                    hasDeletedAt: 'deletedAt' in sampleApt
                });
            }
            else {
                console.log(`⚠️ No apartments found in database at all!`);
            }
        }
        catch (countError) {
            console.error('❌ Could not count apartments:', countError.message);
            console.error('❌ Count error stack:', countError.stack);
        }
        // Check if company query parameter is provided
        const companyId = req.query.company;
        // For Cosmos DB compatibility, get ALL apartments and filter in code
        // This is more reliable than complex MongoDB queries
        let apartments = [];
        try {
            // Get all apartments first (simplest query for Cosmos DB)
            // NOTE: Don't use .sort() here as Cosmos DB requires indexes for sorting
            // We'll sort in code after fetching
            apartments = yield apartment_model_1.default.find({})
                .lean()
                .exec();
            console.log(`📊 Found ${apartments.length} total apartments before filtering`);
            // Sort by createdAt in code (newest first)
            apartments.sort((a, b) => {
                const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
                const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
                return dateB - dateA; // Descending order (newest first)
            });
            // Filter in code: not deleted, not rejected, and optionally match company
            const beforeFilterCount = apartments.length;
            let filteredOutCount = 0;
            apartments = apartments.filter((apt) => {
                var _a, _b, _c, _d;
                // Not deleted
                const notDeleted = !apt.deletedAt || apt.deletedAt === null;
                // Status check: accept if missing, null, or one of: active, applied, sold
                // Reject only if status is explicitly 'rejected'
                const validStatus = !apt.status || apt.status === null || ['active', 'applied', 'sold'].includes(apt.status);
                // Company filter (if provided)
                let matchesCompany = true;
                if (companyId) {
                    try {
                        const aptCompanyId = ((_a = apt.company) === null || _a === void 0 ? void 0 : _a.toString()) || String(apt.company) || ((_c = (_b = apt.company) === null || _b === void 0 ? void 0 : _b._id) === null || _c === void 0 ? void 0 : _c.toString());
                        matchesCompany = aptCompanyId === companyId;
                    }
                    catch (_e) {
                        matchesCompany = false;
                    }
                }
                const passes = notDeleted && validStatus && matchesCompany;
                if (!passes) {
                    filteredOutCount++;
                    // Log first few filtered apartments for debugging
                    if (filteredOutCount <= 5) {
                        console.log(`⚠️ Apartment filtered out:`, {
                            _id: ((_d = apt._id) === null || _d === void 0 ? void 0 : _d.toString()) || 'no-id',
                            title: apt.title || 'no-title',
                            status: apt.status || 'no-status',
                            deletedAt: apt.deletedAt || 'no-deletedAt',
                            notDeleted,
                            validStatus,
                            matchesCompany
                        });
                    }
                }
                return passes;
            });
            console.log(`✅ Found ${apartments.length} apartments after filtering (${filteredOutCount} filtered out from ${beforeFilterCount} total)`);
        }
        catch (error) {
            console.error('❌ Error fetching apartments:', error);
            console.error('❌ Error stack:', error.stack);
            // Return empty array instead of error
            return res.json({ success: true, data: [] });
        }
        // Manually populate company data if needed
        // Note: apartment.company references User (not Company), so we need to:
        // 1. Get User data for company users
        // 2. Optionally get Company document data if it exists
        if (apartments.length > 0) {
            try {
                // Extract unique company user IDs from apartments
                const companyUserIdsSet = new Set();
                apartments.forEach((apt) => {
                    if (apt.company) {
                        let companyId = null;
                        try {
                            // Handle different formats of company field
                            if (apt.company instanceof mongoose_1.default.Types.ObjectId) {
                                companyId = apt.company.toString();
                            }
                            else if (typeof apt.company === 'string') {
                                companyId = apt.company;
                            }
                            else if (apt.company && typeof apt.company === 'object') {
                                // If it's already populated, use _id
                                if (apt.company._id) {
                                    companyId = apt.company._id.toString ? apt.company._id.toString() : String(apt.company._id);
                                }
                                else {
                                    // Try to convert to string
                                    companyId = apt.company.toString ? apt.company.toString() : String(apt.company);
                                }
                            }
                            if (companyId && companyId.length === 24) { // Valid ObjectId length
                                companyUserIdsSet.add(companyId);
                            }
                        }
                        catch (idError) {
                            console.warn('⚠️ Error extracting company ID from apartment:', idError);
                        }
                    }
                });
                const companyUserIdsArray = Array.from(companyUserIdsSet)
                    .map((id) => {
                    try {
                        return new mongoose_1.default.Types.ObjectId(id);
                    }
                    catch (_a) {
                        console.warn('⚠️ Invalid ObjectId format:', id);
                        return null;
                    }
                })
                    .filter((id) => id != null);
                if (companyUserIdsArray.length > 0) {
                    // Get User data (company user accounts)
                    const companyUsers = yield user_model_1.default.find({ _id: { $in: companyUserIdsArray } })
                        .select('_id name email phone')
                        .lean()
                        .exec();
                    // Get Company documents (if they exist) by user ID
                    const companyDocs = yield company_model_1.default.find({ user: { $in: companyUserIdsArray } })
                        .select('_id user name email phone logo')
                        .lean()
                        .exec();
                    // Create maps for efficient lookup
                    const userMap = new Map();
                    companyUsers.forEach((user) => {
                        if (user && user._id) {
                            const userId = user._id.toString();
                            userMap.set(userId, {
                                _id: user._id,
                                name: user.name || 'Unknown Company',
                                email: user.email || '',
                                phone: user.phone || ''
                            });
                        }
                    });
                    const companyMap = new Map();
                    companyDocs.forEach((company) => {
                        if (company && company.user) {
                            const userId = company.user.toString ? company.user.toString() : String(company.user);
                            companyMap.set(userId, {
                                _id: company._id,
                                name: company.name || 'Unknown Company',
                                email: company.email || '',
                                phone: company.phone || '',
                                logo: company.logo || ''
                            });
                        }
                    });
                    // Populate company data - prefer Company document, fallback to User
                    apartments.forEach((apt) => {
                        if (apt.company) {
                            try {
                                let companyUserId = null;
                                // Extract company user ID
                                if (apt.company instanceof mongoose_1.default.Types.ObjectId) {
                                    companyUserId = apt.company.toString();
                                }
                                else if (typeof apt.company === 'string') {
                                    companyUserId = apt.company;
                                }
                                else if (apt.company && typeof apt.company === 'object') {
                                    if (apt.company._id) {
                                        companyUserId = apt.company._id.toString ? apt.company._id.toString() : String(apt.company._id);
                                    }
                                    else {
                                        companyUserId = apt.company.toString ? apt.company.toString() : String(apt.company);
                                    }
                                }
                                if (companyUserId) {
                                    // Try to get Company document first, fallback to User
                                    apt.company = companyMap.get(companyUserId) || userMap.get(companyUserId) || {
                                        _id: apt.company,
                                        name: 'Unknown Company',
                                        email: '',
                                        phone: ''
                                    };
                                }
                                else {
                                    // Fallback if we can't extract ID
                                    apt.company = {
                                        _id: apt.company,
                                        name: 'Unknown Company',
                                        email: '',
                                        phone: ''
                                    };
                                }
                            }
                            catch (populateError) {
                                console.warn('⚠️ Error populating company for apartment:', populateError);
                                apt.company = {
                                    _id: apt.company,
                                    name: 'Unknown Company',
                                    email: '',
                                    phone: ''
                                };
                            }
                        }
                    });
                }
                else {
                    // No valid company IDs found, set default
                    apartments.forEach((apt) => {
                        if (apt.company) {
                            apt.company = {
                                _id: apt.company,
                                name: 'Unknown Company',
                                email: '',
                                phone: ''
                            };
                        }
                    });
                }
            }
            catch (populateError) {
                console.error('❌ Error populating company data:', populateError);
                console.error('❌ Populate error stack:', populateError.stack);
                // Continue without company data rather than failing completely
                apartments.forEach((apt) => {
                    if (apt.company) {
                        try {
                            apt.company = {
                                _id: apt.company instanceof mongoose_1.default.Types.ObjectId ? apt.company : (apt.company._id || apt.company),
                                name: 'Unknown Company',
                                email: '',
                                phone: ''
                            };
                        }
                        catch (_a) {
                            // If all else fails, just set a minimal object
                            apt.company = { name: 'Unknown Company', email: '', phone: '' };
                        }
                    }
                });
            }
        }
        // Ensure all apartments are plain objects and serializable
        const safeApartments = apartments.map((apt) => {
            var _a, _b;
            try {
                // Convert Mongoose document to plain object if needed
                let plainApt;
                if (apt.toObject && typeof apt.toObject === 'function') {
                    plainApt = apt.toObject();
                }
                else {
                    plainApt = Object.assign({}, apt);
                }
                // Ensure _id is a string
                if (plainApt._id) {
                    if (plainApt._id.toString && typeof plainApt._id.toString === 'function') {
                        plainApt._id = plainApt._id.toString();
                    }
                    else if (typeof plainApt._id === 'object') {
                        plainApt._id = String(plainApt._id);
                    }
                }
                // Ensure company is properly formatted
                if (plainApt.company) {
                    if (typeof plainApt.company === 'object') {
                        // If company is already populated, ensure _id is string
                        if (plainApt.company._id) {
                            if (plainApt.company._id.toString && typeof plainApt.company._id.toString === 'function') {
                                plainApt.company._id = plainApt.company._id.toString();
                            }
                        }
                    }
                    else if (plainApt.company.toString && typeof plainApt.company.toString === 'function') {
                        // If it's an ObjectId, convert to string
                        plainApt.company = plainApt.company.toString();
                    }
                }
                // Ensure dates are strings
                if (plainApt.createdAt && plainApt.createdAt instanceof Date) {
                    plainApt.createdAt = plainApt.createdAt.toISOString();
                }
                if (plainApt.updatedAt && plainApt.updatedAt instanceof Date) {
                    plainApt.updatedAt = plainApt.updatedAt.toISOString();
                }
                return plainApt;
            }
            catch (serializeError) {
                console.warn('⚠️ Error serializing apartment:', serializeError);
                // Return minimal safe object
                return {
                    _id: ((_a = apt._id) === null || _a === void 0 ? void 0 : _a.toString()) || 'unknown',
                    title: apt.title || 'Unknown Property',
                    company: ((_b = apt.company) === null || _b === void 0 ? void 0 : _b.toString()) || apt.company || null
                };
            }
        });
        console.log(`✅ Returning ${safeApartments.length} apartments`);
        res.json({ success: true, data: safeApartments });
    }
    catch (error) {
        console.error('❌ Error fetching public apartments:', error);
        console.error('❌ Error stack:', error.stack);
        console.error('❌ Error name:', error.name);
        console.error('❌ Error message:', error.message);
        // Try to return empty array instead of 500 error to prevent frontend crashes
        try {
            console.log('⚠️ Returning empty array due to error');
            return res.json({ success: true, data: [] });
        }
        catch (responseError) {
            console.error('❌ Error sending response:', responseError);
            res.status(500).json({
                success: false,
                message: 'Failed to fetch apartments',
                error: error.message || 'Unknown error'
            });
        }
    }
});
exports.getPublicApartments = getPublicApartments;
const getApartmentById = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const apartment = yield apartment_model_1.default.findById(id).populate('company', 'id name email phone');
        if (!apartment) {
            return res.status(404).json({ success: false, message: 'Apartment not found' });
        }
        res.json({ success: true, data: apartment, message: 'Apartment fetched successfully' });
    }
    catch (_a) {
        res.status(500).json({ success: false, message: 'Failed to fetch apartment' });
    }
});
exports.getApartmentById = getApartmentById;
const normalizeStations = (stations) => {
    return stations.map(s => {
        var _a, _b, _c, _d;
        return ({
            name: s.name,
            line: s.line || 'Train Station',
            distanceKm: (_b = (_a = s.distance) !== null && _a !== void 0 ? _a : s.distanceKm) !== null && _b !== void 0 ? _b : 0,
            walkingMinutes: (_d = (_c = s.walkingTime) !== null && _c !== void 0 ? _c : s.walkingMinutes) !== null && _d !== void 0 ? _d : 0,
        });
    });
};
const createApartment = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    console.log('🏠 Creating apartment with data:', req.body);
    console.log('📝 Additional Details received:', {
        exists: !!req.body.additionalDetails,
        value: req.body.additionalDetails,
        type: typeof req.body.additionalDetails,
        length: (_a = req.body.additionalDetails) === null || _a === void 0 ? void 0 : _a.length
    });
    try {
        const user = req.user;
        if (!user) {
            console.log('❌ createApartment: No user found in request');
            return res.status(401).json({ message: 'Unauthorized' });
        }
        // Get user ID from JWT
        const userId = user.id || user._id || user.userId;
        // Debug logging for role check
        console.log('🔍 createApartment - User role check:', {
            userObject: user,
            userRole: user.role,
            roleType: typeof user.role,
            isAdmin: user.role === 'admin',
            isCompany: user.role === 'company',
            userId: userId
        });
        // Verify role from database (in case JWT has stale role)
        let actualRole = user.role;
        if (userId) {
            try {
                const dbUser = yield user_model_1.default.findById(userId).select('role');
                if (dbUser) {
                    actualRole = dbUser.role;
                    console.log('🔍 createApartment - Database role check:', {
                        jwtRole: user.role,
                        dbRole: actualRole,
                        match: user.role === actualRole
                    });
                    // If roles don't match, use database role (more authoritative)
                    if (user.role !== actualRole) {
                        console.log('⚠️ createApartment - JWT role mismatch with database, using database role');
                    }
                }
            }
            catch (dbError) {
                console.error('❌ createApartment - Error fetching user from database:', dbError);
                // Continue with JWT role if database check fails
            }
        }
        // Check role - handle both string and case variations
        const userRole = String(actualRole || '').toLowerCase().trim();
        if (userRole !== 'admin' && userRole !== 'company') {
            console.log('❌ createApartment: Access denied - Invalid role:', {
                jwtRole: user.role,
                dbRole: actualRole,
                normalizedRole: userRole,
                allowedRoles: ['admin', 'company'],
                userId: userId
            });
            return res.status(403).json({
                message: 'Access denied. Only admin and company users can create properties.',
                debug: process.env.NODE_ENV === 'development' ? {
                    jwtRole: user.role,
                    dbRole: actualRole,
                    normalizedRole: userRole,
                    userId: userId
                } : undefined
            });
        }
        console.log('✅ createApartment: Role check passed - User has permission to create apartment');
        const files = req.files;
        if (!files || files.length < 1 || files.length > 15) {
            return res.status(400).json({ message: 'Upload 1 to 15 images only' });
        }
        const imageUrls = yield Promise.all(files.map(file => (0, uploadToAzure_1.uploadToAzure)(file.buffer, file.originalname, file.mimetype, 'apartments')));
        let rentItems = [], initialCostItems = [];
        let nearbyStations = [];
        let roomNumbers = [];
        let amenities = [];
        let visaType = [];
        try {
            if (req.body.rentItems) {
                rentItems = JSON.parse(req.body.rentItems);
                // Filter out items missing required fields
                rentItems = rentItems.filter((item) => item.information && typeof item.price === 'number');
            }
            if (req.body.initialCostItems) {
                initialCostItems = JSON.parse(req.body.initialCostItems);
                // Filter out items missing required fields
                initialCostItems = initialCostItems.filter((item) => item.information && typeof item.price === 'number');
            }
            if (req.body.nearbyStations) {
                const parsedStations = JSON.parse(req.body.nearbyStations);
                nearbyStations = normalizeStations(parsedStations);
                // Filter out stations missing required fields
                nearbyStations = nearbyStations.filter((station) => station.name &&
                    typeof station.distanceKm === 'number' &&
                    typeof station.walkingMinutes === 'number');
            }
            if (req.body.roomNumbers)
                roomNumbers = JSON.parse(req.body.roomNumbers);
            if (req.body.amenities)
                amenities = JSON.parse(req.body.amenities);
            if (req.body.visaType)
                visaType = JSON.parse(req.body.visaType);
        }
        catch (err) {
            return res.status(400).json({ message: 'Invalid JSON in rentItems, initialCostItems, nearbyStations, roomNumbers, amenities, or visaType' });
        }
        // Convert numeric fields
        const numericFields = ['rent', 'deposit', 'keyMoney', 'maintenanceFee', 'bedrooms', 'area', 'latitude', 'longitude'];
        const apartmentData = {
            title: req.body.title,
            type: req.body.type || req.body.propertyType,
            description: req.body.description,
            layout: req.body.layout,
            propertyAddress: req.body.propertyAddress || req.body.address,
            location: req.body.location,
            googleMapsUrl: req.body.googleMapsUrl,
            visaType: visaType.join(', '),
            furnished: req.body.furnished === 'true' || req.body.furnished === true,
            petFriendly: req.body.petFriendly === 'true' || req.body.petFriendly === true,
            noGuarantor: req.body.noGuarantor === 'true' || req.body.noGuarantor === true,
            amenities: amenities,
            rentItems,
            initialCostItems,
            nearbyStations,
            agentName: req.body.agentName,
            contactEmail: req.body.contactEmail,
            contactPhone: req.body.contactPhone || undefined,
            roomNumbers: roomNumbers,
            additionalDetails: req.body.additionalDetails && req.body.additionalDetails.trim() ? req.body.additionalDetails.trim() : undefined,
            images: imageUrls,
            company: req.body.agentId || user.id,
        };
        // Convert numeric fields
        for (const field of numericFields) {
            if (req.body[field] !== undefined) {
                const numValue = Number(req.body[field]);
                // Special handling for latitude and longitude to prevent NaN
                if ((field === 'latitude' || field === 'longitude') && (isNaN(numValue) || numValue === 0)) {
                    // Use default Tokyo coordinates if invalid
                    apartmentData[field] = field === 'latitude' ? 35.6762 : 139.6503;
                }
                else {
                    apartmentData[field] = numValue;
                }
            }
        }
        // Convert date fields
        if (req.body.availableFrom) {
            apartmentData.availableFrom = new Date(req.body.availableFrom);
        }
        if (req.body.availableTo) {
            apartmentData.availableTo = new Date(req.body.availableTo);
        }
        // Explicitly set status to 'active' for new apartments (unless admin sets it differently)
        if (!apartmentData.status) {
            apartmentData.status = 'active';
        }
        console.log('🏠 Final apartment data:', apartmentData);
        console.log('📝 Additional Details in apartmentData:', {
            exists: !!apartmentData.additionalDetails,
            value: apartmentData.additionalDetails
        });
        console.log('📊 Apartment status:', apartmentData.status);
        const apartment = yield apartment_model_1.default.create(apartmentData);
        console.log('✅ Apartment created with ID:', apartment._id);
        console.log('✅ Apartment status after creation:', apartment.status);
        console.log('✅ Apartment deletedAt after creation:', apartment.deletedAt);
        console.log('✅ Apartment created:', {
            id: apartment._id,
            title: apartment.title,
            additionalDetails: apartment.additionalDetails
        });
        (0, socket_1.getSocketIO)().emit('notification', {
            type: 'apartment_created',
            by: user.role,
            apartmentId: apartment._id,
            title: apartment.title,
            message: `A new apartment was created by ${user.role}`,
        });
        res.status(201).json({ success: true, message: 'Apartment created', data: apartment });
    }
    catch (err) {
        console.error('❌ Apartment creation error:', err);
        console.error('❌ Error details:', {
            message: err.message,
            stack: err.stack,
            name: err.name,
            errors: err.errors
        });
        // Check for validation errors
        if (err.name === 'ValidationError') {
            const validationErrors = Object.values(err.errors || {}).map((e) => e.message);
            console.error('❌ Validation errors:', validationErrors);
            return res.status(400).json({
                message: 'Validation failed',
                errors: validationErrors,
                details: err.message
            });
        }
        res.status(500).json({
            message: 'Creation failed',
            error: err.message,
            details: process.env.NODE_ENV === 'development' ? err.stack : undefined
        });
    }
});
exports.createApartment = createApartment;
// export const updateApartment = async (req: ApartmentRequest, res: Response) => {
//   try {
//     const { id } = req.params;
//     const apartment = await Apartment.findById(id);
//     if (!apartment || apartment.deletedAt) return res.status(404).json({ message: 'Apartment not found' });
//     if (req.user?.role !== 'admin' && apartment.company.toString() !== req.user?.id) {
//       return res.status(403).json({ message: 'Unauthorized' });
//     }
//     const updatedData: any = { ...req.body };
//     if (req.body.rentItems) {
//       try {
//         updatedData.rentItems = JSON.parse(req.body.rentItems);
//       } catch {
//         return res.status(400).json({ message: 'Invalid rentItems JSON' });
//       }
//     }
//     if (req.body.initialCostItems) {
//       try {
//         updatedData.initialCostItems = JSON.parse(req.body.initialCostItems);
//       } catch {
//         return res.status(400).json({ message: 'Invalid initialCostItems JSON' });
//       }
//     }
//     if (req.body.nearbyStations) {
//       try {
//         updatedData.nearbyStations = JSON.parse(req.body.nearbyStations);
//       } catch {
//         return res.status(400).json({ message: 'Invalid nearbyStations JSON' });
//       }
//     }
//     Object.assign(apartment, updatedData);
//     await apartment.save();
//     res.json({ success: true, message: 'Apartment updated', data: apartment });
//   } catch (err: any) {
//     console.error('Update error:', err);
//     res.status(500).json({ message: 'Update failed' });
//   }
// };
const updateApartment = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c;
    try {
        const { id } = req.params;
        const apartment = yield apartment_model_1.default.findById(id);
        if (!apartment || apartment.deletedAt) {
            return res.status(404).json({ message: 'Apartment not found' });
        }
        // Check permission
        if (((_a = req.user) === null || _a === void 0 ? void 0 : _a.role) !== 'admin' &&
            ((_b = apartment.company) === null || _b === void 0 ? void 0 : _b.toString()) !== ((_c = req.user) === null || _c === void 0 ? void 0 : _c.id)) {
            return res.status(403).json({ message: 'Unauthorized' });
        }
        const updatedData = Object.assign({}, req.body);
        // Convert numbers (form-data comes as strings)
        const numericFields = [
            'rent',
            'deposit',
            'keyMoney',
            'maintenanceFee',
            'bedrooms',
            'area',
        ];
        for (const field of numericFields) {
            if (req.body[field] !== undefined) {
                updatedData[field] = Number(req.body[field]);
            }
        }
        // Convert date fields
        if (req.body.availableFrom) {
            updatedData.availableFrom = new Date(req.body.availableFrom);
        }
        if (req.body.availableTo) {
            updatedData.availableTo = new Date(req.body.availableTo);
        }
        // Handle amenities - can be array or JSON string
        if (req.body.amenities !== undefined) {
            if (typeof req.body.amenities === 'string') {
                try {
                    updatedData.amenities = JSON.parse(req.body.amenities);
                }
                catch (_d) {
                    updatedData.amenities = Array.isArray(req.body.amenities) ? req.body.amenities : [];
                }
            }
            else if (Array.isArray(req.body.amenities)) {
                updatedData.amenities = req.body.amenities;
            }
        }
        // Handle visaType - can be array or string
        if (req.body.visaType !== undefined) {
            if (Array.isArray(req.body.visaType)) {
                updatedData.visaType = req.body.visaType.join(', ');
            }
            else if (typeof req.body.visaType === 'string') {
                updatedData.visaType = req.body.visaType;
            }
        }
        // JSON parse object fields if they're strings
        try {
            if (req.body.rentItems && typeof req.body.rentItems === 'string') {
                updatedData.rentItems = JSON.parse(req.body.rentItems);
            }
            else if (Array.isArray(req.body.rentItems)) {
                updatedData.rentItems = req.body.rentItems;
            }
            if (req.body.initialCostItems && typeof req.body.initialCostItems === 'string') {
                updatedData.initialCostItems = JSON.parse(req.body.initialCostItems);
            }
            else if (Array.isArray(req.body.initialCostItems)) {
                updatedData.initialCostItems = req.body.initialCostItems;
            }
            if (req.body.nearbyStations && typeof req.body.nearbyStations === 'string') {
                updatedData.nearbyStations = JSON.parse(req.body.nearbyStations);
            }
            else if (Array.isArray(req.body.nearbyStations)) {
                updatedData.nearbyStations = req.body.nearbyStations;
            }
        }
        catch (err) {
            console.error('Error parsing JSON fields:', err);
            return res.status(400).json({
                message: 'Invalid JSON in rentItems, initialCostItems, or nearbyStations',
            });
        }
        // Convert boolean fields
        if (req.body.furnished !== undefined) {
            updatedData.furnished = req.body.furnished === true || req.body.furnished === 'true';
        }
        if (req.body.visaFriendly !== undefined) {
            updatedData.visaFriendly = req.body.visaFriendly === true || req.body.visaFriendly === 'true';
        }
        if (req.body.petFriendly !== undefined) {
            updatedData.petFriendly = req.body.petFriendly === true || req.body.petFriendly === 'true';
        }
        if (req.body.noGuarantor !== undefined) {
            updatedData.noGuarantor = req.body.noGuarantor === true || req.body.noGuarantor === 'true';
        }
        if (req.body.isFeatured !== undefined) {
            updatedData.isFeatured = req.body.isFeatured === true || req.body.isFeatured === 'true';
        }
        // Handle additionalDetails
        if (req.body.additionalDetails !== undefined) {
            updatedData.additionalDetails = req.body.additionalDetails && req.body.additionalDetails.trim()
                ? req.body.additionalDetails.trim()
                : undefined;
        }
        console.log('📝 Updating apartment:', id);
        console.log('📝 Updated data:', updatedData);
        // Preserve required fields that might not be in updatedData
        // Location is required but might not be in the update request
        if (!updatedData.location || updatedData.location.trim() === '') {
            // Keep existing location if not provided in update or if empty string
            if (apartment.location && apartment.location.trim()) {
                updatedData.location = apartment.location;
            }
            else if (apartment.propertyAddress && apartment.propertyAddress.trim()) {
                // Fallback to propertyAddress if location is not available
                updatedData.location = apartment.propertyAddress;
            }
            else {
                // Last resort fallback
                updatedData.location = 'Location not specified';
            }
        }
        // Description is required but might not be in the update request
        if (!updatedData.description || updatedData.description.trim() === '') {
            // Keep existing description if not provided in update or if empty string
            if (apartment.description && apartment.description.trim()) {
                updatedData.description = apartment.description;
            }
            else if (apartment.title && apartment.title.trim()) {
                // Fallback to title if description is not available
                updatedData.description = apartment.title;
            }
            else {
                // Last resort fallback
                updatedData.description = 'No description provided';
            }
        }
        console.log('📝 Final updated data before save:', updatedData);
        // Update fields
        Object.assign(apartment, updatedData);
        yield apartment.save();
        console.log('✅ Apartment updated successfully');
        res.json({
            success: true,
            message: 'Apartment updated',
            data: apartment,
        });
    }
    catch (err) {
        console.error('❌ Update error:', err);
        console.error('❌ Error details:', {
            message: err.message,
            stack: err.stack,
            name: err.name,
            errors: err.errors
        });
        // Check for validation errors
        if (err.name === 'ValidationError') {
            const validationErrors = Object.values(err.errors || {}).map((e) => e.message);
            console.error('❌ Validation errors:', validationErrors);
            return res.status(400).json({
                message: 'Validation failed',
                errors: validationErrors,
                details: err.message
            });
        }
        res.status(500).json({
            message: 'Update failed',
            error: err.message,
            details: process.env.NODE_ENV === 'development' ? err.stack : undefined
        });
    }
});
exports.updateApartment = updateApartment;
// Upload apartment images (returns uploaded URLs; does not mutate apartment until client saves)
const uploadApartmentImages = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c;
    try {
        const { id } = req.params;
        const apartment = yield apartment_model_1.default.findById(id);
        if (!apartment || apartment.deletedAt) {
            return res.status(404).json({ success: false, message: 'Apartment not found' });
        }
        // Check permission (admin or owning company)
        if (((_a = req.user) === null || _a === void 0 ? void 0 : _a.role) !== 'admin' && ((_b = apartment.company) === null || _b === void 0 ? void 0 : _b.toString()) !== ((_c = req.user) === null || _c === void 0 ? void 0 : _c.id)) {
            return res.status(403).json({ success: false, message: 'Unauthorized' });
        }
        const files = (req.files || []);
        if (!files || files.length < 1 || files.length > 15) {
            return res.status(400).json({ success: false, message: 'Upload 1 to 15 images only' });
        }
        const imageUrls = yield Promise.all(files.map((file) => (0, uploadToAzure_1.uploadToAzure)(file.buffer, file.originalname, file.mimetype, 'apartments')));
        return res.json({
            success: true,
            message: 'Images uploaded',
            data: imageUrls,
        });
    }
    catch (err) {
        console.error('❌ uploadApartmentImages error:', err);
        return res.status(500).json({ success: false, message: 'Image upload failed' });
    }
});
exports.uploadApartmentImages = uploadApartmentImages;
const softDeleteApartment = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const { id } = req.params;
        if (((_a = req.user) === null || _a === void 0 ? void 0 : _a.role) !== 'admin') {
            return res.status(403).json({ message: 'Admin access only' });
        }
        const apartment = yield apartment_model_1.default.findByIdAndUpdate(id, { deletedAt: new Date() });
        if (!apartment)
            return res.status(404).json({ message: 'Apartment not found' });
        res.json({ success: true, message: 'Apartment soft deleted' });
    }
    catch (_b) {
        res.status(500).json({ message: 'Deletion failed' });
    }
});
exports.softDeleteApartment = softDeleteApartment;
const rejectApartment = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        if (((_a = req.user) === null || _a === void 0 ? void 0 : _a.role) !== 'admin') {
            return res.status(403).json({ message: 'Admin access only' });
        }
        const apartment = yield apartment_model_1.default.findByIdAndUpdate(req.params.id, { status: 'rejected' }, { new: true });
        res.json({ success: true, message: 'Apartment rejected', data: apartment });
    }
    catch (_b) {
        res.status(500).json({ message: 'Rejection failed' });
    }
});
exports.rejectApartment = rejectApartment;
const getFeaturedApartments = (_req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const apartments = yield apartment_model_1.default.find({
            deletedAt: null,
            status: 'active',
            isFeatured: true
        }).populate('company', 'name email phone');
        res.json({ success: true, data: apartments });
    }
    catch (err) {
        console.error('Featured apartment error:', err);
        res.status(500).json({ message: 'Failed to fetch featured apartments' });
    }
});
exports.getFeaturedApartments = getFeaturedApartments;
const getMyLentApartments = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
        if (!userId)
            return res.status(401).json({ success: false, message: 'Unauthorized' });
        // Cosmos/Mongo API can be picky with null filtering (deletedAt: null).
        // Fetch by company only and filter deleted records in code.
        // Also support company stored as string or ObjectId.
        const companyMatches = [{ company: userId }];
        if (mongoose_1.default.Types.ObjectId.isValid(userId)) {
            companyMatches.push({ company: new mongoose_1.default.Types.ObjectId(userId) });
        }
        let apartments = [];
        try {
            apartments = yield apartment_model_1.default.find({ $or: companyMatches })
                .lean()
                .exec();
        }
        catch (queryErr) {
            console.error('getMyLentApartments query error:', queryErr);
            // fallback: try without $or (some Cosmos setups are strict)
            apartments = yield apartment_model_1.default.find({ company: userId }).lean().exec();
        }
        // Filter out deleted apartments in code (keep if deletedAt is null/undefined)
        apartments = (apartments || []).filter((apt) => (apt === null || apt === void 0 ? void 0 : apt.deletedAt) === null || typeof (apt === null || apt === void 0 ? void 0 : apt.deletedAt) === 'undefined');
        // Sort by createdAt in code (newest first)
        apartments.sort((a, b) => {
            const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
            const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
            return dateB - dateA; // Descending order (newest first)
        });
        return res.json({ success: true, data: apartments });
    }
    catch (err) {
        console.error('getMyLentApartments error:', err);
        return res.status(500).json({ success: false, message: 'Failed to fetch lent apartments' });
    }
});
exports.getMyLentApartments = getMyLentApartments;
// Get all apartments for admin (no status filter, includes all apartments)
const getAllApartmentsForAdmin = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    try {
        console.log('🔍 getAllApartmentsForAdmin called');
        console.log('📊 Database name:', ((_a = mongoose_1.default.connection.db) === null || _a === void 0 ? void 0 : _a.databaseName) || 'unknown');
        // Get all apartments regardless of status (but exclude soft-deleted)
        // Try multiple query strategies for Cosmos DB compatibility
        let apartments = [];
        // For Cosmos DB, always use Strategy 2 (get all and filter in code)
        // Strategy 1 often fails with Cosmos DB due to null handling
        try {
            // First, try to get count to verify connection
            const totalCount = yield apartment_model_1.default.countDocuments({});
            console.log(`📊 Total apartments in database: ${totalCount}`);
            if (totalCount === 0) {
                console.log('⚠️ Database query returned 0 apartments - database might be empty or wrong database');
                return res.json({ success: true, data: [] });
            }
            // Get all apartments (Cosmos DB compatible)
            apartments = yield apartment_model_1.default.find({})
                .lean()
                .sort({ createdAt: -1 })
                .exec();
            console.log(`📊 Found ${apartments.length} total apartments before filtering`);
            // Log first few apartments raw structure
            if (apartments.length > 0) {
                console.log(`📊 First apartment raw structure:`, {
                    _id: apartments[0]._id,
                    title: apartments[0].title,
                    status: apartments[0].status,
                    deletedAt: apartments[0].deletedAt,
                    hasDeletedAt: 'deletedAt' in apartments[0],
                    deletedAtType: typeof apartments[0].deletedAt,
                    createdAt: apartments[0].createdAt
                });
            }
            // Filter out deleted apartments in code
            const beforeDeleteFilter = apartments.length;
            apartments = apartments.filter((apt) => {
                var _a;
                // Check if deletedAt exists and is not null
                const isDeleted = apt.deletedAt !== undefined && apt.deletedAt !== null;
                if (isDeleted) {
                    console.log(`⚠️ Filtering out deleted apartment:`, {
                        _id: (_a = apt._id) === null || _a === void 0 ? void 0 : _a.toString(),
                        title: apt.title,
                        deletedAt: apt.deletedAt
                    });
                }
                return !isDeleted;
            });
            console.log(`✅ After filtering: Found ${apartments.length} apartments (${beforeDeleteFilter - apartments.length} deleted)`);
            // Log sample apartments to verify they have status
            if (apartments.length > 0) {
                console.log(`📊 Sample apartment statuses:`, apartments.slice(0, 3).map((apt) => {
                    var _a;
                    return ({
                        _id: ((_a = apt._id) === null || _a === void 0 ? void 0 : _a.toString()) || 'no-id',
                        title: apt.title || 'no-title',
                        status: apt.status || 'NO STATUS',
                        deletedAt: apt.deletedAt || null
                    });
                }));
            }
            else if (beforeDeleteFilter > 0) {
                console.log(`⚠️ All ${beforeDeleteFilter} apartments were filtered out as deleted!`);
                // Get the unfiltered apartments to see why they were filtered
                const allApartments = yield apartment_model_1.default.find({}).lean().limit(3).exec();
                console.log(`📊 Sample unfiltered apartments (to see why filtered):`, allApartments.map((apt) => {
                    var _a;
                    return ({
                        _id: (_a = apt._id) === null || _a === void 0 ? void 0 : _a.toString(),
                        title: apt.title,
                        deletedAt: apt.deletedAt,
                        deletedAtType: typeof apt.deletedAt,
                        hasDeletedAt: 'deletedAt' in apt
                    });
                }));
            }
        }
        catch (queryError) {
            console.error('❌ Error fetching apartments:', queryError);
            console.error('❌ Error message:', queryError.message);
            console.error('❌ Error stack:', queryError.stack);
            // Try fallback without lean()
            try {
                console.log('🔄 Trying fallback query without lean()...');
                // NOTE: Don't use .sort() here as Cosmos DB requires indexes for sorting
                const apartmentsWithoutLean = yield apartment_model_1.default.find({})
                    .exec();
                apartments = apartmentsWithoutLean
                    .filter((apt) => {
                    const isDeleted = apt.deletedAt !== undefined && apt.deletedAt !== null;
                    return !isDeleted;
                })
                    .map((apt) => {
                    try {
                        return apt.toObject ? apt.toObject() : JSON.parse(JSON.stringify(apt));
                    }
                    catch (_a) {
                        return apt;
                    }
                });
                console.log(`✅ Fallback: Found ${apartments.length} apartments (without lean, filtered in code)`);
            }
            catch (finalError) {
                console.error('❌ All query strategies failed:', finalError);
                console.error('❌ Final error stack:', finalError.stack);
                // Return empty array instead of error
                return res.json({ success: true, data: [] });
            }
        }
        console.log(`📊 Total apartments found: ${apartments.length}`);
        // Manually populate company data if needed
        if (apartments.length > 0) {
            try {
                // Extract unique company user IDs from apartments
                const companyUserIdsSet = new Set();
                apartments.forEach((apt) => {
                    if (apt.company) {
                        let companyId = null;
                        try {
                            if (apt.company instanceof mongoose_1.default.Types.ObjectId) {
                                companyId = apt.company.toString();
                            }
                            else if (typeof apt.company === 'string') {
                                companyId = apt.company;
                            }
                            else if (apt.company && typeof apt.company === 'object') {
                                if (apt.company._id) {
                                    companyId = apt.company._id.toString ? apt.company._id.toString() : String(apt.company._id);
                                }
                                else {
                                    companyId = apt.company.toString ? apt.company.toString() : String(apt.company);
                                }
                            }
                            if (companyId && companyId.length === 24) {
                                companyUserIdsSet.add(companyId);
                            }
                        }
                        catch (idError) {
                            console.warn('⚠️ Error extracting company ID from apartment:', idError);
                        }
                    }
                });
                const companyUserIdsArray = Array.from(companyUserIdsSet)
                    .map((id) => {
                    try {
                        return new mongoose_1.default.Types.ObjectId(id);
                    }
                    catch (_a) {
                        return null;
                    }
                })
                    .filter((id) => id != null);
                if (companyUserIdsArray.length > 0) {
                    // Get User data (company user accounts)
                    const companyUsers = yield user_model_1.default.find({ _id: { $in: companyUserIdsArray } })
                        .select('_id name email phone')
                        .lean()
                        .exec();
                    // Get Company documents (if they exist) by user ID
                    const companyDocs = yield company_model_1.default.find({ user: { $in: companyUserIdsArray } })
                        .select('_id user name email phone logo')
                        .lean()
                        .exec();
                    // Create maps for efficient lookup
                    const userMap = new Map();
                    companyUsers.forEach((user) => {
                        if (user && user._id) {
                            const userId = user._id.toString();
                            userMap.set(userId, {
                                _id: user._id,
                                name: user.name || 'Unknown Company',
                                email: user.email || '',
                                phone: user.phone || ''
                            });
                        }
                    });
                    const companyMap = new Map();
                    companyDocs.forEach((company) => {
                        if (company && company.user) {
                            const userId = company.user.toString ? company.user.toString() : String(company.user);
                            companyMap.set(userId, {
                                _id: company._id,
                                name: company.name || 'Unknown Company',
                                email: company.email || '',
                                phone: company.phone || '',
                                logo: company.logo || ''
                            });
                        }
                    });
                    // Populate company data - prefer Company document, fallback to User
                    apartments.forEach((apt) => {
                        if (apt.company) {
                            try {
                                let companyUserId = null;
                                if (apt.company instanceof mongoose_1.default.Types.ObjectId) {
                                    companyUserId = apt.company.toString();
                                }
                                else if (typeof apt.company === 'string') {
                                    companyUserId = apt.company;
                                }
                                else if (apt.company && typeof apt.company === 'object') {
                                    if (apt.company._id) {
                                        companyUserId = apt.company._id.toString ? apt.company._id.toString() : String(apt.company._id);
                                    }
                                    else {
                                        companyUserId = apt.company.toString ? apt.company.toString() : String(apt.company);
                                    }
                                }
                                if (companyUserId) {
                                    apt.company = companyMap.get(companyUserId) || userMap.get(companyUserId) || {
                                        _id: apt.company,
                                        name: 'Unknown Company',
                                        email: '',
                                        phone: ''
                                    };
                                }
                                else {
                                    apt.company = {
                                        _id: apt.company,
                                        name: 'Unknown Company',
                                        email: '',
                                        phone: ''
                                    };
                                }
                            }
                            catch (populateError) {
                                console.warn('⚠️ Error populating company for apartment:', populateError);
                                apt.company = {
                                    _id: apt.company,
                                    name: 'Unknown Company',
                                    email: '',
                                    phone: ''
                                };
                            }
                        }
                    });
                }
            }
            catch (populateError) {
                console.error('❌ Error populating company data:', populateError);
                // Continue without company data
                apartments.forEach((apt) => {
                    if (apt.company) {
                        try {
                            apt.company = {
                                _id: apt.company instanceof mongoose_1.default.Types.ObjectId ? apt.company : (apt.company._id || apt.company),
                                name: 'Unknown Company',
                                email: '',
                                phone: ''
                            };
                        }
                        catch (_a) {
                            apt.company = { name: 'Unknown Company', email: '', phone: '' };
                        }
                    }
                });
            }
        }
        // Ensure all apartments are plain objects and serializable
        const safeApartments = apartments.map((apt) => {
            var _a, _b;
            try {
                let plainApt;
                if (apt.toObject && typeof apt.toObject === 'function') {
                    plainApt = apt.toObject();
                }
                else {
                    plainApt = Object.assign({}, apt);
                }
                // Ensure _id is a string
                if (plainApt._id) {
                    if (plainApt._id.toString && typeof plainApt._id.toString === 'function') {
                        plainApt._id = plainApt._id.toString();
                    }
                    else if (typeof plainApt._id === 'object') {
                        plainApt._id = String(plainApt._id);
                    }
                }
                // Ensure company is properly formatted
                if (plainApt.company) {
                    if (typeof plainApt.company === 'object') {
                        if (plainApt.company._id) {
                            if (plainApt.company._id.toString && typeof plainApt.company._id.toString === 'function') {
                                plainApt.company._id = plainApt.company._id.toString();
                            }
                        }
                    }
                    else if (plainApt.company.toString && typeof plainApt.company.toString === 'function') {
                        plainApt.company = plainApt.company.toString();
                    }
                }
                // Ensure dates are strings
                if (plainApt.createdAt && plainApt.createdAt instanceof Date) {
                    plainApt.createdAt = plainApt.createdAt.toISOString();
                }
                if (plainApt.updatedAt && plainApt.updatedAt instanceof Date) {
                    plainApt.updatedAt = plainApt.updatedAt.toISOString();
                }
                return plainApt;
            }
            catch (serializeError) {
                console.warn('⚠️ Error serializing apartment:', serializeError);
                return {
                    _id: ((_a = apt._id) === null || _a === void 0 ? void 0 : _a.toString()) || 'unknown',
                    title: apt.title || 'Unknown Property',
                    company: ((_b = apt.company) === null || _b === void 0 ? void 0 : _b.toString()) || apt.company || null
                };
            }
        });
        console.log(`✅ Returning ${safeApartments.length} apartments for admin`);
        if (safeApartments.length > 0) {
            console.log(`📊 Sample apartment (first):`, {
                _id: safeApartments[0]._id,
                title: safeApartments[0].title,
                status: safeApartments[0].status,
                company: safeApartments[0].company
            });
        }
        else {
            console.log('⚠️ No apartments found - checking database...');
            // Try a simple count query to verify database connection
            try {
                const totalCount = yield apartment_model_1.default.countDocuments({});
                console.log(`📊 Total apartments in database (any status): ${totalCount}`);
                const activeCount = yield apartment_model_1.default.countDocuments({ deletedAt: null });
                console.log(`📊 Active apartments (not deleted): ${activeCount}`);
            }
            catch (countError) {
                console.error('❌ Error counting apartments:', countError.message);
            }
        }
        res.json({ success: true, data: safeApartments });
    }
    catch (error) {
        console.error('❌ Error fetching all apartments for admin:', error);
        console.error('❌ Error name:', error.name);
        console.error('❌ Error message:', error.message);
        console.error('❌ Error stack:', error.stack);
        // Log database connection info
        console.log('📊 Database connection state:', {
            readyState: mongoose_1.default.connection.readyState,
            databaseName: (_b = mongoose_1.default.connection.db) === null || _b === void 0 ? void 0 : _b.databaseName,
            host: mongoose_1.default.connection.host,
            port: mongoose_1.default.connection.port
        });
        try {
            return res.json({ success: true, data: [] });
        }
        catch (responseError) {
            res.status(500).json({
                success: false,
                message: 'Failed to fetch apartments',
                error: error.message || 'Unknown error'
            });
        }
    }
});
exports.getAllApartmentsForAdmin = getAllApartmentsForAdmin;
// Simple count endpoint (no sorting to avoid Cosmos DB index issues)
const getApartmentCount = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    try {
        console.log('🔍 getApartmentCount called');
        console.log('📊 Database name:', ((_a = mongoose_1.default.connection.db) === null || _a === void 0 ? void 0 : _a.databaseName) || 'unknown');
        const totalCount = yield apartment_model_1.default.countDocuments({});
        console.log(`📊 Total apartments in database: ${totalCount}`);
        // Get all apartments without sorting (to avoid index issues)
        const allApartments = yield apartment_model_1.default.find({}).lean().exec();
        // Count by status
        const activeCount = allApartments.filter((apt) => apt.status === 'active').length;
        const appliedCount = allApartments.filter((apt) => apt.status === 'applied').length;
        const soldCount = allApartments.filter((apt) => apt.status === 'sold').length;
        const rejectedCount = allApartments.filter((apt) => apt.status === 'rejected').length;
        const noStatusCount = allApartments.filter((apt) => !apt.status || apt.status === null).length;
        // Count by deletedAt
        const notDeleted = allApartments.filter((apt) => !apt.deletedAt || apt.deletedAt === null).length;
        const deleted = allApartments.filter((apt) => apt.deletedAt !== undefined && apt.deletedAt !== null).length;
        // Count that would pass filter
        const passedFilter = allApartments.filter((apt) => {
            const isDeleted = apt.deletedAt !== undefined && apt.deletedAt !== null;
            const validStatus = !apt.status || apt.status === null || ['active', 'applied', 'sold'].includes(apt.status);
            return !isDeleted && validStatus;
        }).length;
        res.json({
            success: true,
            database: ((_b = mongoose_1.default.connection.db) === null || _b === void 0 ? void 0 : _b.databaseName) || 'unknown',
            totalApartments: totalCount,
            byStatus: {
                active: activeCount,
                applied: appliedCount,
                sold: soldCount,
                rejected: rejectedCount,
                noStatus: noStatusCount
            },
            byDeletedAt: {
                notDeleted: notDeleted,
                deleted: deleted
            },
            wouldShowInLists: passedFilter,
            filteredOut: totalCount - passedFilter
        });
    }
    catch (error) {
        console.error('❌ getApartmentCount error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to count apartments',
            error: error.message
        });
    }
});
exports.getApartmentCount = getApartmentCount;
// Test endpoint to verify database connection and apartment data
const testApartmentConnection = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const dbInfo = {
            readyState: mongoose_1.default.connection.readyState,
            databaseName: ((_a = mongoose_1.default.connection.db) === null || _a === void 0 ? void 0 : _a.databaseName) || 'unknown',
            host: mongoose_1.default.connection.host,
            port: mongoose_1.default.connection.port,
            collections: []
        };
        // Get list of collections
        if (mongoose_1.default.connection.db) {
            const collections = yield mongoose_1.default.connection.db.listCollections().toArray();
            dbInfo.collections = collections.map((col) => col.name);
        }
        // Count apartments
        const totalCount = yield apartment_model_1.default.countDocuments({});
        // Get first 10 apartments as samples (no sorting to avoid index issues)
        const allApartmentsSample = yield apartment_model_1.default.find({})
            .limit(10)
            .lean()
            .exec();
        // Sort in code
        const sampleApartments = allApartmentsSample.sort((a, b) => {
            const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
            const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
            return dateB - dateA; // Descending order (newest first)
        });
        // Try to get apartments with different queries
        const allApartments = yield apartment_model_1.default.find({}).lean().exec();
        // Test filtering logic
        const filteredOut = allApartments.filter((apt) => {
            const isDeleted = apt.deletedAt !== undefined && apt.deletedAt !== null;
            const validStatus = !apt.status || apt.status === null || ['active', 'applied', 'sold'].includes(apt.status);
            return isDeleted || !validStatus;
        });
        const passedFilter = allApartments.filter((apt) => {
            const isDeleted = apt.deletedAt !== undefined && apt.deletedAt !== null;
            const validStatus = !apt.status || apt.status === null || ['active', 'applied', 'sold'].includes(apt.status);
            return !isDeleted && validStatus;
        });
        res.json({
            success: true,
            database: dbInfo,
            counts: {
                total: totalCount,
                fetched: allApartments.length,
                passedFilter: passedFilter.length,
                filteredOut: filteredOut.length
            },
            sampleApartments: sampleApartments.map((apt) => {
                var _a, _b;
                return ({
                    _id: ((_a = apt._id) === null || _a === void 0 ? void 0 : _a.toString()) || 'no-id',
                    title: apt.title || 'no-title',
                    status: apt.status || 'NO STATUS',
                    deletedAt: apt.deletedAt || null,
                    hasStatus: 'status' in apt,
                    hasDeletedAt: 'deletedAt' in apt,
                    deletedAtType: typeof apt.deletedAt,
                    company: ((_b = apt.company) === null || _b === void 0 ? void 0 : _b.toString()) || 'no-company',
                    createdAt: apt.createdAt
                });
            }),
            filteredOutSample: filteredOut.slice(0, 3).map((apt) => {
                var _a;
                return ({
                    _id: ((_a = apt._id) === null || _a === void 0 ? void 0 : _a.toString()) || 'no-id',
                    title: apt.title || 'no-title',
                    status: apt.status || 'NO STATUS',
                    deletedAt: apt.deletedAt || null,
                    whyFiltered: {
                        isDeleted: apt.deletedAt !== undefined && apt.deletedAt !== null,
                        invalidStatus: apt.status && !['active', 'applied', 'sold'].includes(apt.status)
                    }
                });
            }),
            allApartmentIds: allApartments.map((apt) => { var _a; return ((_a = apt._id) === null || _a === void 0 ? void 0 : _a.toString()) || 'no-id'; })
        });
    }
    catch (error) {
        console.error('❌ testApartmentConnection error:', error);
        res.status(500).json({
            success: false,
            error: error.message,
            stack: error.stack
        });
    }
});
exports.testApartmentConnection = testApartmentConnection;
// Get company properties (for company dashboard)
const getCompanyProperties = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const user = req.user;
        if (!user) {
            return res.status(401).json({ success: false, message: 'Unauthorized' });
        }
        // Only allow company role to access this endpoint
        if (user.role !== 'company') {
            return res.status(403).json({ success: false, message: 'Access denied. Company role required.' });
        }
        const userId = user.id || user.userId || user._id;
        if (!userId) {
            return res.status(401).json({ success: false, message: 'User ID not found' });
        }
        console.log('🏢 Fetching company properties for user:', userId);
        // Find all apartments where company matches the user ID
        // NOTE: Don't use .sort() here as Cosmos DB requires indexes for sorting
        // We'll sort in code after fetching
        let apartments = yield apartment_model_1.default.find({
            company: userId,
            deletedAt: null
        })
            .populate('company', 'name email phone')
            .lean()
            .exec();
        // Sort by createdAt in code (newest first)
        apartments.sort((a, b) => {
            const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
            const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
            return dateB - dateA; // Descending order (newest first)
        });
        console.log(`✅ Found ${apartments.length} properties for company`);
        return res.json({ success: true, data: apartments });
    }
    catch (err) {
        console.error('❌ getCompanyProperties error:', err);
        return res.status(500).json({
            success: false,
            message: 'Failed to fetch company properties',
            error: err.message
        });
    }
});
exports.getCompanyProperties = getCompanyProperties;
const markAsFeatured = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        if (((_a = req.user) === null || _a === void 0 ? void 0 : _a.role) !== 'admin') {
            return res.status(403).json({ message: 'Admin access only' });
        }
        const apartment = yield apartment_model_1.default.findByIdAndUpdate(req.params.id, { isFeatured: true }, { new: true });
        if (!apartment)
            return res.status(404).json({ message: 'Apartment not found' });
        res.json({ success: true, message: 'Apartment marked as featured', data: apartment });
    }
    catch (_b) {
        res.status(500).json({ message: 'Update failed' });
    }
});
exports.markAsFeatured = markAsFeatured;
