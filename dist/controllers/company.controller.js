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
exports.getCompanyEmails = exports.createCompanyEmail = exports.uploadCompanyLogo = exports.updateCompany = exports.getMyCompany = exports.getPublicCompanies = exports.listCompanies = exports.rejectCompany = exports.approveCompany = exports.requestCompanyRole = void 0;
const company_model_1 = __importDefault(require("../models/company.model"));
const user_model_1 = __importDefault(require("../models/user.model"));
const server_1 = require("../server");
const uploadToAzure_1 = require("../utils/uploadToAzure");
// Create company request
const requestCompanyRole = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        console.log('📝 Company request received:', {
            body: req.body,
            user: req.user
        });
        const { name, description, phone, address, website, logo, businessType, contactPerson, email, prefecture, city, yearsInBusiness, numberOfProperties, licenseNumber, motivation, additionalInfo, serviceAreas, supportedLanguages } = req.body;
        // Check if user is authenticated
        if (!req.user) {
            console.error('❌ No user found in request');
            return res.status(401).json({ message: 'Unauthorized. Please login first.' });
        }
        // Handle different JWT payload structures (id, userId, _id)
        const userId = req.user.id || req.user.userId || req.user._id;
        if (!userId) {
            console.error('❌ User ID not found in JWT payload:', req.user);
            return res.status(401).json({ message: 'User ID not found in token' });
        }
        console.log('✅ User ID extracted:', userId);
        // Validate required fields
        const companyName = name === null || name === void 0 ? void 0 : name.trim();
        if (!companyName || companyName === '') {
            console.error('❌ Company name is missing or empty:', {
                name,
                nameType: typeof name,
                nameLength: name === null || name === void 0 ? void 0 : name.length
            });
            return res.status(400).json({
                success: false,
                message: 'Company name is required'
            });
        }
        console.log('✅ Company name validated:', companyName);
        const existing = yield company_model_1.default.findOne({ user: userId });
        if (existing) {
            console.log('⚠️ Company already exists for user:', userId);
            const statusMessage = existing.status === 'pending'
                ? 'Your company application is already pending review.'
                : existing.status === 'approved'
                    ? 'Your company has already been approved.'
                    : 'You have already submitted a company application.';
            return res.status(400).json({
                success: false,
                message: statusMessage,
                existingApplication: {
                    status: existing.status,
                    companyName: existing.name
                }
            });
        }
        // Prepare company data with ALL registration fields
        const companyData = {
            name: companyName, // Company Name (required)
            user: userId, // User reference (required)
            status: 'pending', // Status (required)
            // Company Information
            businessType: businessType || undefined, // Business Type
            contactPerson: contactPerson || undefined, // Contact Person
            phone: phone || undefined, // Company Phone Number
            address: address || undefined, // Company Address
            email: email || undefined, // Email
            website: website || undefined, // Website (Optional)
            // Location (for Real Estate Agency)
            prefecture: prefecture || undefined, // Company Located Prefecture
            city: city || undefined, // City
            // Business Details
            yearsInBusiness: yearsInBusiness ? Number(yearsInBusiness) : undefined, // Years in Business
            numberOfProperties: numberOfProperties || undefined, // Number of Own Properties (Average)
            licenseNumber: licenseNumber || undefined, // License Number (Optional)
            // Additional Information
            motivation: motivation || undefined, // Why do you want to work with SeaHome Net?
            additionalInfo: additionalInfo || undefined, // Additional Information (Optional)
            // Service Areas and Languages
            serviceAreas: serviceAreas && Array.isArray(serviceAreas) && serviceAreas.length > 0 ? serviceAreas : undefined,
            supportedLanguages: supportedLanguages && Array.isArray(supportedLanguages) && supportedLanguages.length > 0 ? supportedLanguages : undefined,
            // Legacy fields
            description: description || motivation || additionalInfo || '', // Description (fallback)
            logo: logo || undefined, // Logo (if provided)
        };
        // Remove undefined and empty string fields (but keep empty strings for description if needed)
        Object.keys(companyData).forEach(key => {
            if (companyData[key] === undefined || (key !== 'description' && companyData[key] === '')) {
                delete companyData[key];
            }
        });
        console.log('📦 Creating company with ALL registration data:', {
            name: companyData.name,
            businessType: companyData.businessType,
            contactPerson: companyData.contactPerson,
            phone: companyData.phone,
            address: companyData.address,
            email: companyData.email,
            website: companyData.website,
            prefecture: companyData.prefecture,
            city: companyData.city,
            yearsInBusiness: companyData.yearsInBusiness,
            numberOfProperties: companyData.numberOfProperties,
            licenseNumber: companyData.licenseNumber,
            motivation: companyData.motivation,
            additionalInfo: companyData.additionalInfo,
            user: companyData.user,
            status: companyData.status
        });
        const company = yield company_model_1.default.create(companyData);
        console.log('✅ Company created successfully:', company._id);
        // 🔔 Emit real-time notification to all connected admins
        if (server_1.io) {
            server_1.io.emit('admin-notification', {
                type: 'company_request',
                message: `New company request from user ID: ${userId}`,
                companyId: company._id,
            });
        }
        res.status(201).json({
            success: true,
            message: 'Company profile submitted for approval',
            data: company,
        });
    }
    catch (err) {
        console.error('❌ Error creating company request:', err);
        // Handle duplicate company error
        if (err.code === 11000 || ((_a = err.message) === null || _a === void 0 ? void 0 : _a.includes('duplicate'))) {
            return res.status(400).json({
                success: false,
                message: 'Company application already exists for this user'
            });
        }
        // Handle validation errors
        if (err.name === 'ValidationError') {
            const validationErrors = Object.values(err.errors || {}).map((e) => e.message).join(', ');
            return res.status(400).json({
                success: false,
                message: `Validation error: ${validationErrors}`,
                details: validationErrors,
                error: process.env.NODE_ENV === 'development' ? err.message : undefined
            });
        }
        // Return more detailed error message
        const errorMessage = err.message || 'Request failed';
        const errorDetails = err.errors ? Object.values(err.errors).map((e) => e.message).join(', ') : '';
        res.status(500).json({
            success: false,
            message: errorMessage,
            details: errorDetails,
            error: process.env.NODE_ENV === 'development' ? err.stack : undefined
        });
    }
});
exports.requestCompanyRole = requestCompanyRole;
// Admin approves company
const approveCompany = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const company = yield company_model_1.default.findByIdAndUpdate(id, { status: 'approved' }, { new: true });
        if (!company)
            return res.status(404).json({ message: 'Company not found' });
        yield user_model_1.default.findByIdAndUpdate(company.user, { role: 'company' });
        // Notify user (optional email/notification system)
        console.log(`[USER NOTIFY] Company approved for user ${company.user}`);
        res.json({ success: true, message: 'Company approved', data: company });
    }
    catch (_a) {
        res.status(500).json({ message: 'Approval failed' });
    }
});
exports.approveCompany = approveCompany;
// Admin rejects company
const rejectCompany = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const company = yield company_model_1.default.findByIdAndUpdate(id, { status: 'rejected' }, { new: true });
        res.json({ success: true, message: 'Company rejected', data: company });
    }
    catch (_a) {
        res.status(500).json({ message: 'Rejection failed' });
    }
});
exports.rejectCompany = rejectCompany;
// Get company list (admin)
const listCompanies = (_req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const companies = yield company_model_1.default.find().populate('user', 'email role');
        res.json({ success: true, data: companies });
    }
    catch (_a) {
        res.status(500).json({ message: 'Failed to list companies' });
    }
});
exports.listCompanies = listCompanies;
// Get public company list (all companies with company role - no auth required)
const getPublicCompanies = (_req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        console.log('📡 Fetching public companies (all companies)...');
        // First, check total count in database
        try {
            const totalCount = yield company_model_1.default.countDocuments({});
            console.log(`📊 Total companies in database: ${totalCount}`);
            // Also check with different queries to debug
            const countWithStatus = yield company_model_1.default.countDocuments({ status: { $exists: true } });
            const countPending = yield company_model_1.default.countDocuments({ status: 'pending' });
            const countApproved = yield company_model_1.default.countDocuments({ status: 'approved' });
            console.log(`📊 Companies by status - All: ${countWithStatus}, Pending: ${countPending}, Approved: ${countApproved}`);
        }
        catch (countError) {
            console.error('❌ Error counting companies:', countError);
        }
        // Find all companies directly - simplified approach
        let companies = [];
        try {
            // Try the simplest possible query first
            console.log('🔍 Attempting to find all companies...');
            companies = yield company_model_1.default.find({}).lean().exec();
            console.log(`✅ Query 1 (find with lean): Found ${(companies === null || companies === void 0 ? void 0 : companies.length) || 0} companies`);
            // If no companies, try without lean
            if (companies.length === 0) {
                console.log('🔄 Trying query without lean()...');
                const companiesWithoutLean = yield company_model_1.default.find({}).exec();
                console.log(`✅ Query 2 (find without lean): Found ${(companiesWithoutLean === null || companiesWithoutLean === void 0 ? void 0 : companiesWithoutLean.length) || 0} companies`);
                if (companiesWithoutLean.length > 0) {
                    // Convert to plain objects manually
                    companies = companiesWithoutLean.map((c) => {
                        try {
                            const obj = c.toObject ? c.toObject() : c;
                            return Object.assign(Object.assign({}, obj), { _id: obj._id ? obj._id.toString() : obj._id, user: obj.user ? (obj.user.toString ? obj.user.toString() : (obj.user._id ? obj.user._id.toString() : obj.user)) : null });
                        }
                        catch (convError) {
                            console.error('❌ Error converting company:', convError);
                            return null;
                        }
                    }).filter((c) => c !== null);
                    console.log(`✅ Converted ${companies.length} companies to plain objects`);
                }
            }
            // If still no companies, try with populate (like admin endpoint)
            if (companies.length === 0) {
                console.log('🔄 Trying query with populate (like admin endpoint)...');
                const companiesWithPopulate = yield company_model_1.default.find({}).populate('user', 'email name').exec();
                console.log(`✅ Query 3 (find with populate): Found ${(companiesWithPopulate === null || companiesWithPopulate === void 0 ? void 0 : companiesWithPopulate.length) || 0} companies`);
                if (companiesWithPopulate.length > 0) {
                    companies = companiesWithPopulate.map((c) => {
                        try {
                            const obj = c.toObject ? c.toObject() : c;
                            return Object.assign(Object.assign({}, obj), { _id: obj._id ? obj._id.toString() : obj._id, user: obj.user ? {
                                    _id: obj.user._id ? obj.user._id.toString() : obj.user._id,
                                    email: obj.user.email || '',
                                    name: obj.user.name || ''
                                } : null });
                        }
                        catch (convError) {
                            console.error('❌ Error converting company:', convError);
                            return null;
                        }
                    }).filter((c) => c !== null);
                    console.log(`✅ Converted ${companies.length} companies from populated query`);
                }
            }
            // Sort by createdAt if we have companies
            if (companies.length > 0) {
                companies.sort((a, b) => {
                    const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
                    const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
                    return dateB - dateA; // Newest first
                });
            }
            console.log(`✅ Final result: ${(companies === null || companies === void 0 ? void 0 : companies.length) || 0} total companies found`);
            // Log first few companies for debugging
            if (companies.length > 0) {
                console.log('📋 Sample companies:', companies.slice(0, 3).map((c) => ({
                    _id: c._id,
                    name: c.name,
                    status: c.status,
                    hasUser: !!c.user,
                    userType: typeof c.user
                })));
            }
            else {
                console.warn('⚠️ No companies found - checking if collection exists...');
                // Try to get collection stats
                try {
                    const db = company_model_1.default.db;
                    const collections = yield db.listCollections();
                    const companyCollectionExists = collections.some((col) => col.name === 'companies' || col.name === 'company');
                    console.log(`📊 Company collection exists: ${companyCollectionExists}`);
                    console.log(`📊 Available collections: ${collections.map((c) => c.name).join(', ')}`);
                }
                catch (dbError) {
                    console.error('❌ Error checking collections:', dbError.message);
                }
            }
        }
        catch (companyError) {
            console.error('❌ Error fetching companies directly:', companyError);
            console.error('Company error stack:', companyError.stack);
            console.error('Company error name:', companyError.name);
            // Return empty array instead of failing completely
            return res.json({ success: true, data: [] });
        }
        if (!companies || companies.length === 0) {
            console.log('⚠️ No companies found in database after all attempts');
            return res.json({ success: true, data: [] });
        }
        // Strategy 2: Get user data for companies that have user references (optional)
        const userMap = new Map();
        try {
            // Get all unique user IDs from companies
            const userIds = companies
                .map((c) => c.user)
                .filter((id) => id != null)
                .map((id) => {
                try {
                    return id.toString ? id.toString() : String(id);
                }
                catch (_a) {
                    return null;
                }
            })
                .filter((id) => id != null);
            if (userIds.length > 0) {
                try {
                    const companyUsers = yield user_model_1.default.find({
                        _id: { $in: userIds }
                    }).select('_id email name').lean().exec();
                    console.log(`✅ Found ${(companyUsers === null || companyUsers === void 0 ? void 0 : companyUsers.length) || 0} users for companies`);
                    // Create a Map for efficient user lookup
                    if (companyUsers && companyUsers.length > 0) {
                        companyUsers.forEach((user) => {
                            if (user && user._id) {
                                try {
                                    const userId = user._id.toString();
                                    userMap.set(userId, {
                                        _id: user._id,
                                        email: user.email || '',
                                        name: user.name || ''
                                    });
                                }
                                catch (err) {
                                    console.warn('⚠️ Error processing user for map:', err);
                                }
                            }
                        });
                    }
                }
                catch (userQueryError) {
                    console.warn('⚠️ Error querying users (non-fatal):', userQueryError.message);
                    // Continue without user data
                }
            }
        }
        catch (userLookupError) {
            console.warn('⚠️ Error in user lookup (non-fatal):', userLookupError.message);
            // Continue even if user lookup fails - we can still return companies without user data
        }
        // Ensure all companies have valid data and filter out invalid ones
        // Be more lenient - only require a name, user reference is optional
        const validCompanies = companies
            .map((company, index) => {
            try {
                // Only require company to have a name - this is the minimum requirement
                if (!company.name || typeof company.name !== 'string' || company.name.trim() === '') {
                    console.warn(`⚠️ Company at index ${index} (${company._id}) has no valid name - skipping`);
                    return null;
                }
                // User reference is helpful but not required for display
                // If user is not populated, we'll use company data directly
                let userData = company.user;
                if (!userData || !userData._id) {
                    // Try to get user data from the userMap if available
                    if (company.user) {
                        const companyUserId = company.user.toString ? company.user.toString() : String(company.user);
                        userData = userMap.get(companyUserId) || null;
                    }
                    // If still no user data, create a fallback
                    if (!userData) {
                        userData = {
                            _id: company.user || null,
                            email: company.email || '',
                            name: company.contactPerson || company.name
                        };
                    }
                }
                // Return clean company object - include even if user is missing
                const processedCompany = {
                    _id: company._id,
                    name: company.name,
                    description: company.description || company.motivation || company.additionalInfo || '',
                    phone: company.phone,
                    address: company.address,
                    website: company.website,
                    logo: company.logo,
                    user: userData,
                    status: company.status || 'pending',
                    businessType: company.businessType,
                    contactPerson: company.contactPerson,
                    email: company.email,
                    prefecture: company.prefecture,
                    city: company.city,
                    yearsInBusiness: company.yearsInBusiness,
                    numberOfProperties: company.numberOfProperties,
                    licenseNumber: company.licenseNumber,
                    motivation: company.motivation,
                    additionalInfo: company.additionalInfo,
                    serviceAreas: company.serviceAreas || [],
                    supportedLanguages: company.supportedLanguages || [],
                    createdAt: company.createdAt,
                    updatedAt: company.updatedAt
                };
                console.log(`✅ Processed company ${index + 1}/${companies.length}: ${processedCompany.name}`);
                return processedCompany;
            }
            catch (mapError) {
                console.error(`❌ Error processing company at index ${index} (${company._id}):`, mapError);
                console.error('❌ Company data:', JSON.stringify(company, null, 2));
                return null;
            }
        })
            .filter((company) => company !== null); // Remove null entries
        console.log(`✅ Returning ${validCompanies.length} valid companies out of ${companies.length} total`);
        if (validCompanies.length === 0 && companies.length > 0) {
            console.warn('⚠️ All companies were filtered out! This might indicate a data issue.');
            console.warn('⚠️ Raw companies sample:', JSON.stringify(companies.slice(0, 2), null, 2));
        }
        res.json({ success: true, data: validCompanies });
    }
    catch (error) {
        console.error('❌ Unexpected error in getPublicCompanies:', error);
        console.error('Error stack:', error.stack);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch companies',
            error: error.message || 'Unknown error',
            stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
        });
    }
});
exports.getPublicCompanies = getPublicCompanies;
// Get my company (by owner)
const getMyCompany = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c;
    try {
        const userId = ((_a = req.user) === null || _a === void 0 ? void 0 : _a.id) || ((_b = req.user) === null || _b === void 0 ? void 0 : _b.userId) || ((_c = req.user) === null || _c === void 0 ? void 0 : _c._id);
        if (!userId) {
            return res.status(401).json({
                success: false,
                message: 'User ID not found in token'
            });
        }
        const company = yield company_model_1.default.findOne({ user: userId });
        if (!company) {
            return res.status(404).json({
                success: false,
                message: 'Company not found'
            });
        }
        res.json({
            success: true,
            data: company
        });
    }
    catch (err) {
        console.error('Error fetching company:', err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch company',
            error: err.message
        });
    }
});
exports.getMyCompany = getMyCompany;
// Update company (by owner)
const updateCompany = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c;
    try {
        const userId = ((_a = req.user) === null || _a === void 0 ? void 0 : _a.id) || ((_b = req.user) === null || _b === void 0 ? void 0 : _b.userId) || ((_c = req.user) === null || _c === void 0 ? void 0 : _c._id);
        if (!userId) {
            return res.status(401).json({
                success: false,
                message: 'User ID not found in token'
            });
        }
        const { name, phone, address, logo, supportedLanguages } = req.body;
        const update = {};
        if (name)
            update.name = name.trim();
        if (phone)
            update.phone = phone.trim();
        if (address !== undefined)
            update.address = address.trim();
        if (logo !== undefined)
            update.logo = logo;
        if (supportedLanguages !== undefined) {
            // Ensure it's an array
            if (Array.isArray(supportedLanguages)) {
                update.supportedLanguages = supportedLanguages;
            }
            else if (typeof supportedLanguages === 'string') {
                // Handle comma-separated string
                update.supportedLanguages = supportedLanguages.split(',').map((lang) => lang.trim()).filter((lang) => lang);
            }
        }
        const company = yield company_model_1.default.findOneAndUpdate({ user: userId }, update, { new: true });
        if (!company) {
            return res.status(404).json({
                success: false,
                message: 'Company not found'
            });
        }
        res.json({
            success: true,
            message: 'Company updated successfully',
            data: company
        });
    }
    catch (err) {
        console.error('Error updating company:', err);
        res.status(500).json({
            success: false,
            message: 'Update failed',
            error: err.message
        });
    }
});
exports.updateCompany = updateCompany;
// Upload company logo
const uploadCompanyLogo = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c;
    try {
        const userId = ((_a = req.user) === null || _a === void 0 ? void 0 : _a.id) || ((_b = req.user) === null || _b === void 0 ? void 0 : _b.userId) || ((_c = req.user) === null || _c === void 0 ? void 0 : _c._id);
        if (!userId) {
            return res.status(401).json({
                success: false,
                message: 'User ID not found in token'
            });
        }
        const file = req.file;
        if (!file) {
            return res.status(400).json({
                success: false,
                message: 'No file uploaded'
            });
        }
        // Validate file type
        if (!file.mimetype.startsWith('image/')) {
            return res.status(400).json({
                success: false,
                message: 'Only image files are allowed'
            });
        }
        // Validate file size (5MB max)
        const maxSize = 5 * 1024 * 1024; // 5MB
        if (file.size > maxSize) {
            return res.status(400).json({
                success: false,
                message: 'File size must be less than 5MB'
            });
        }
        // Upload to Azure
        const logoUrl = yield (0, uploadToAzure_1.uploadToAzure)(file.buffer, file.originalname, file.mimetype, 'company-logos');
        // Update company with logo URL
        const company = yield company_model_1.default.findOneAndUpdate({ user: userId }, { logo: logoUrl }, { new: true });
        if (!company) {
            return res.status(404).json({
                success: false,
                message: 'Company not found'
            });
        }
        res.json({
            success: true,
            message: 'Logo uploaded successfully',
            data: { url: logoUrl }
        });
    }
    catch (err) {
        console.error('Error uploading company logo:', err);
        res.status(500).json({
            success: false,
            message: 'Logo upload failed',
            error: err.message
        });
    }
});
exports.uploadCompanyLogo = uploadCompanyLogo;
// Create company email address
const createCompanyEmail = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c;
    try {
        const userId = ((_a = req.user) === null || _a === void 0 ? void 0 : _a.id) || ((_b = req.user) === null || _b === void 0 ? void 0 : _b.userId) || ((_c = req.user) === null || _c === void 0 ? void 0 : _c._id);
        if (!userId) {
            return res.status(401).json({
                success: false,
                message: 'User ID not found in token'
            });
        }
        const { localPart } = req.body;
        if (!localPart || typeof localPart !== 'string' || localPart.trim() === '') {
            return res.status(400).json({
                success: false,
                message: 'Email local part is required (e.g., "info", "contact", "sales")'
            });
        }
        // Validate local part format (alphanumeric, dots, hyphens, underscores)
        const sanitizedLocalPart = localPart.toLowerCase().trim().replace(/[^a-z0-9._-]/g, '');
        if (sanitizedLocalPart.length < 2 || sanitizedLocalPart.length > 50) {
            return res.status(400).json({
                success: false,
                message: 'Email local part must be between 2 and 50 characters'
            });
        }
        const company = yield company_model_1.default.findOne({ user: userId });
        if (!company) {
            return res.status(404).json({
                success: false,
                message: 'Company not found'
            });
        }
        // Generate company domain from company name
        const companySlug = company.name
            .toLowerCase()
            .replace(/[^a-z0-9]/g, '')
            .replace(/\s+/g, '');
        if (!companySlug || companySlug.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid company name for email domain generation'
            });
        }
        const companyDomain = `${companySlug}.jp`;
        const fullEmail = `${sanitizedLocalPart}@${companyDomain}`;
        // Check if email already exists for this company
        if (company.companyEmails && company.companyEmails.length > 0) {
            const existingEmail = company.companyEmails.find((email) => email.email === fullEmail || email.localPart === sanitizedLocalPart);
            if (existingEmail) {
                return res.status(400).json({
                    success: false,
                    message: `Email ${fullEmail} already exists for this company`
                });
            }
        }
        // Add email to company
        if (!company.companyEmails) {
            company.companyEmails = [];
        }
        company.companyEmails.push({
            email: fullEmail,
            localPart: sanitizedLocalPart,
            createdAt: new Date()
        });
        yield company.save();
        res.json({
            success: true,
            message: `Company email ${fullEmail} created successfully`,
            data: {
                email: fullEmail,
                localPart: sanitizedLocalPart,
                domain: companyDomain
            }
        });
    }
    catch (err) {
        console.error('Error creating company email:', err);
        res.status(500).json({
            success: false,
            message: 'Failed to create company email',
            error: err.message
        });
    }
});
exports.createCompanyEmail = createCompanyEmail;
// Get company emails
const getCompanyEmails = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c;
    try {
        const userId = ((_a = req.user) === null || _a === void 0 ? void 0 : _a.id) || ((_b = req.user) === null || _b === void 0 ? void 0 : _b.userId) || ((_c = req.user) === null || _c === void 0 ? void 0 : _c._id);
        if (!userId) {
            return res.status(401).json({
                success: false,
                message: 'User ID not found in token'
            });
        }
        const company = yield company_model_1.default.findOne({ user: userId });
        if (!company) {
            return res.status(404).json({
                success: false,
                message: 'Company not found'
            });
        }
        res.json({
            success: true,
            data: company.companyEmails || []
        });
    }
    catch (err) {
        console.error('Error fetching company emails:', err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch company emails',
            error: err.message
        });
    }
});
exports.getCompanyEmails = getCompanyEmails;
