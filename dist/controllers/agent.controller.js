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
exports.deleteAgentPropertyRequest = exports.getAgentPropertyRequests = exports.updateClientStatus = exports.removeClient = exports.createClientAccount = exports.getClientsByAgentId = exports.getAgentClients = exports.deactivateAgent = exports.approveAgent = exports.getAllAgents = exports.uploadAgentAvatar = exports.updateAgentProfile = exports.getAgentProfile = exports.agentLogin = exports.agentRegister = void 0;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const mongoose_1 = __importDefault(require("mongoose"));
const user_model_1 = __importDefault(require("../models/user.model"));
const property_request_model_1 = __importDefault(require("../models/property-request.model"));
const homepage_property_request_model_1 = __importDefault(require("../models/homepage-property-request.model"));
const uploadToAzure_1 = require("../utils/uploadToAzure");
const googleSheetsWebhook_1 = require("../integrations/googleSheetsWebhook");
const environment_config_1 = __importDefault(require("../config/environment.config"));
// Agent registration
const agentRegister = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { name, email, password, phone } = req.body;
        // Check if agent already exists
        const existingAgent = yield user_model_1.default.findOne({ email, role: 'agent' });
        if (existingAgent) {
            return res.status(400).json({ success: false, message: 'Agent with this email already exists' });
        }
        // Hash password
        const salt = yield bcryptjs_1.default.genSalt(10);
        const hashedPassword = yield bcryptjs_1.default.hash(password, salt);
        // Create new agent
        const agent = new user_model_1.default({
            name,
            email,
            password: hashedPassword,
            phone,
            role: 'agent',
            isVerified: false // Agents need to be verified by admin
        });
        yield agent.save();
        res.status(201).json({
            success: true,
            message: 'Agent registered successfully. Please wait for admin approval.',
            agent: {
                _id: agent._id,
                name: agent.name,
                email: agent.email,
                role: agent.role,
                isVerified: agent.isVerified
            }
        });
    }
    catch (error) {
        console.error('Agent registration error:', error);
        res.status(500).json({ success: false, message: 'Server error during agent registration' });
    }
});
exports.agentRegister = agentRegister;
// Agent login
const agentLogin = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { email, password } = req.body;
        // Find agent by email
        const agent = yield user_model_1.default.findOne({ email, role: 'agent' });
        if (!agent) {
            return res.status(401).json({ success: false, message: 'Invalid credentials' });
        }
        // Check if agent is verified
        if (!agent.isVerified) {
            return res.status(401).json({ success: false, message: 'Your account is pending approval. Please contact admin.' });
        }
        // Check if agent is deleted
        if (agent.deletedAt) {
            return res.status(401).json({ success: false, message: 'Account has been deactivated' });
        }
        // Verify password
        const isPasswordValid = yield bcryptjs_1.default.compare(password, agent.password);
        if (!isPasswordValid) {
            return res.status(401).json({ success: false, message: 'Invalid credentials' });
        }
        // Generate JWT token
        const token = jsonwebtoken_1.default.sign({
            userId: agent._id,
            email: agent.email,
            role: agent.role
        }, environment_config_1.default.JWT_SECRET, { expiresIn: '7d' });
        res.json({
            success: true,
            message: 'Agent login successful',
            token,
            agent: {
                _id: agent._id,
                name: agent.name,
                email: agent.email,
                role: agent.role,
                phone: agent.phone,
                isVerified: agent.isVerified
            }
        });
    }
    catch (error) {
        console.error('Agent login error:', error);
        res.status(500).json({ success: false, message: 'Server error during agent login' });
    }
});
exports.agentLogin = agentLogin;
// Get agent profile
const getAgentProfile = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const user = req.user;
        const agentId = (user === null || user === void 0 ? void 0 : user.userId) || (user === null || user === void 0 ? void 0 : user.id) || (user === null || user === void 0 ? void 0 : user._id);
        if (!agentId) {
            return res.status(401).json({
                success: false,
                message: 'Unauthorized - Agent ID not found'
            });
        }
        const agent = yield user_model_1.default.findById(agentId).select('-password');
        if (!agent || agent.role !== 'agent') {
            return res.status(404).json({ success: false, message: 'Agent not found' });
        }
        res.json({
            success: true,
            data: {
                _id: agent._id,
                name: agent.name,
                email: agent.email,
                role: agent.role,
                phone: agent.phone,
                isVerified: agent.isVerified,
                avatar: agent.avatar
            }
        });
    }
    catch (error) {
        console.error('Get agent profile error:', error);
        res.status(500).json({ success: false, message: 'Server error while fetching agent profile' });
    }
});
exports.getAgentProfile = getAgentProfile;
// Update agent profile
const updateAgentProfile = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const user = req.user;
        const agentId = (user === null || user === void 0 ? void 0 : user.userId) || (user === null || user === void 0 ? void 0 : user.id) || (user === null || user === void 0 ? void 0 : user._id);
        if (!agentId) {
            return res.status(401).json({
                success: false,
                message: 'Unauthorized - Agent ID not found'
            });
        }
        const { name, phone, bio } = req.body;
        const agent = yield user_model_1.default.findById(agentId);
        if (!agent || agent.role !== 'agent') {
            return res.status(404).json({ success: false, message: 'Agent not found' });
        }
        // Update fields
        if (name !== undefined)
            agent.name = name;
        if (phone !== undefined)
            agent.phone = phone;
        if (bio !== undefined)
            agent.bio = bio;
        yield agent.save();
        res.json({
            success: true,
            message: 'Agent profile updated successfully',
            data: {
                _id: agent._id,
                name: agent.name,
                email: agent.email,
                role: agent.role,
                phone: agent.phone,
                isVerified: agent.isVerified,
                avatar: agent.avatar
            }
        });
    }
    catch (error) {
        console.error('Update agent profile error:', error);
        res.status(500).json({ success: false, message: 'Server error while updating agent profile' });
    }
});
exports.updateAgentProfile = updateAgentProfile;
// Upload agent avatar
const uploadAgentAvatar = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        console.log('📸 Upload agent avatar endpoint called');
        console.log('📸 Request file:', req.file ? 'File present' : 'No file');
        console.log('📸 Request body:', req.body);
        const user = req.user;
        const agentId = (user === null || user === void 0 ? void 0 : user.userId) || (user === null || user === void 0 ? void 0 : user.id) || (user === null || user === void 0 ? void 0 : user._id);
        console.log('📸 Agent ID:', agentId);
        if (!agentId) {
            console.error('❌ No agent ID found in request');
            return res.status(401).json({
                success: false,
                message: 'Unauthorized - Agent ID not found'
            });
        }
        if (!req.file) {
            console.error('❌ No file in request');
            return res.status(400).json({
                success: false,
                message: 'No file uploaded'
            });
        }
        const agent = yield user_model_1.default.findById(agentId);
        if (!agent || agent.role !== 'agent') {
            return res.status(404).json({ success: false, message: 'Agent not found' });
        }
        // Validate file type
        if (!req.file.mimetype.startsWith('image/')) {
            return res.status(400).json({
                success: false,
                message: 'Only image files are allowed'
            });
        }
        // Validate file size (max 5MB)
        const maxSize = 5 * 1024 * 1024; // 5MB
        if (req.file.size > maxSize) {
            return res.status(400).json({
                success: false,
                message: 'File size exceeds 5MB limit'
            });
        }
        console.log('📸 Uploading file to Azure:', {
            filename: req.file.originalname,
            size: req.file.size,
            mimetype: req.file.mimetype
        });
        // Upload to Azure Blob Storage with unique path for each agent
        const avatarUrl = yield (0, uploadToAzure_1.uploadToAzure)(req.file.buffer, req.file.originalname, req.file.mimetype, `agents/${agentId}/avatars` // Unique folder for each agent
        );
        console.log('✅ File uploaded to Azure:', avatarUrl);
        // Update agent's avatar
        agent.avatar = avatarUrl;
        yield agent.save();
        console.log('✅ Agent avatar updated in database');
        res.json({
            success: true,
            message: 'Avatar uploaded successfully',
            data: {
                avatar: avatarUrl
            }
        });
    }
    catch (error) {
        console.error('Upload agent avatar error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while uploading avatar',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
});
exports.uploadAgentAvatar = uploadAgentAvatar;
// Get all agents (for admin)
const getAllAgents = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const agents = yield user_model_1.default.find({ role: 'agent' }).select('-password');
        res.json({
            success: true,
            data: agents
        });
    }
    catch (error) {
        console.error('Get all agents error:', error);
        res.status(500).json({ success: false, message: 'Server error while fetching agents' });
    }
});
exports.getAllAgents = getAllAgents;
// Approve agent (for admin)
const approveAgent = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { agentId } = req.params;
        const agent = yield user_model_1.default.findById(agentId);
        if (!agent || agent.role !== 'agent') {
            return res.status(404).json({ success: false, message: 'Agent not found' });
        }
        agent.isVerified = true;
        yield agent.save();
        res.json({
            success: true,
            message: 'Agent approved successfully',
            data: {
                _id: agent._id,
                name: agent.name,
                email: agent.email,
                role: agent.role,
                isVerified: agent.isVerified
            }
        });
    }
    catch (error) {
        console.error('Approve agent error:', error);
        res.status(500).json({ success: false, message: 'Server error while approving agent' });
    }
});
exports.approveAgent = approveAgent;
// Deactivate agent (for admin)
const deactivateAgent = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { agentId } = req.params;
        const agent = yield user_model_1.default.findById(agentId);
        if (!agent || agent.role !== 'agent') {
            return res.status(404).json({ success: false, message: 'Agent not found' });
        }
        agent.deletedAt = new Date();
        yield agent.save();
        res.json({
            success: true,
            message: 'Agent deactivated successfully'
        });
    }
    catch (error) {
        console.error('Deactivate agent error:', error);
        res.status(500).json({ success: false, message: 'Server error while deactivating agent' });
    }
});
exports.deactivateAgent = deactivateAgent;
// Get agent's clients
const getAgentClients = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const user = req.user;
        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'User not authenticated'
            });
        }
        const agentId = (user === null || user === void 0 ? void 0 : user.userId) || (user === null || user === void 0 ? void 0 : user.id) || (user === null || user === void 0 ? void 0 : user._id);
        if (!agentId) {
            console.error('❌ Agent ID not found in user object:', { userId: user === null || user === void 0 ? void 0 : user.userId, id: user === null || user === void 0 ? void 0 : user.id, _id: user === null || user === void 0 ? void 0 : user._id });
            return res.status(401).json({
                success: false,
                message: 'Unauthorized - Agent ID not found'
            });
        }
        const agentIdString = agentId.toString();
        // Convert agentId to ObjectId if it's a string (for fallback queries)
        let agentObjectId;
        try {
            agentObjectId = typeof agentId === 'string'
                ? new mongoose_1.default.Types.ObjectId(agentId)
                : agentId;
        }
        catch (error) {
            console.log('⚠️ Could not convert agentId to ObjectId, will use string format only:', error.message);
            agentObjectId = null; // Will skip ObjectId queries
        }
        console.log('🔍 Fetching clients for agent:', {
            agentId,
            agentIdString,
            agentObjectId: agentObjectId === null || agentObjectId === void 0 ? void 0 : agentObjectId.toString(),
            userObject: { userId: user === null || user === void 0 ? void 0 : user.userId, id: user === null || user === void 0 ? void 0 : user.id, _id: user === null || user === void 0 ? void 0 : user._id }
        });
        // DIAGNOSTIC: Check if ANY users have createdByAgent field at all
        try {
            const totalUsersWithCreatedByAgent = yield user_model_1.default.countDocuments({
                createdByAgent: { $exists: true, $ne: null }
            });
            console.log(`🔍 DIAGNOSTIC: Total users with createdByAgent field: ${totalUsersWithCreatedByAgent}`);
            // Also check total users with role 'user'
            const totalUsers = yield user_model_1.default.countDocuments({
                role: 'user',
                deletedAt: null
            });
            console.log(`🔍 DIAGNOSTIC: Total users with role 'user': ${totalUsers}`);
            // Check if there are ANY users with this specific agentId in createdByAgent
            const usersWithThisAgent = yield user_model_1.default.countDocuments({
                createdByAgent: agentIdString,
                deletedAt: null
            });
            console.log(`🔍 DIAGNOSTIC: Users with createdByAgent = ${agentIdString}: ${usersWithThisAgent}`);
            if (agentObjectId) {
                const usersWithThisAgentObjectId = yield user_model_1.default.countDocuments({
                    createdByAgent: agentObjectId,
                    deletedAt: null
                });
                console.log(`🔍 DIAGNOSTIC: Users with createdByAgent = ObjectId(${agentObjectId.toString()}): ${usersWithThisAgentObjectId}`);
            }
        }
        catch (diagError) {
            console.log('⚠️ Diagnostic query failed:', diagError.message);
        }
        // Get all users created by this agent only
        // For Cosmos DB compatibility, try multiple query formats
        let clients = [];
        // First, let's check what format createdByAgent is stored in by querying without role filter
        try {
            // Debug: Check all users with createdByAgent field (temporary for debugging)
            const debugQuery = yield user_model_1.default.find({
                createdByAgent: { $exists: true, $ne: null }
            }).select('createdByAgent name email role').limit(10).lean();
            console.log('🔍 Debug - Sample createdByAgent values:', debugQuery.map(u => {
                var _a, _b;
                return ({
                    createdByAgent: u.createdByAgent,
                    createdByAgentType: typeof u.createdByAgent,
                    createdByAgentStr: (_a = u.createdByAgent) === null || _a === void 0 ? void 0 : _a.toString(),
                    name: u.name,
                    email: u.email,
                    role: u.role,
                    matchesAgentId: ((_b = u.createdByAgent) === null || _b === void 0 ? void 0 : _b.toString()) === agentIdString
                });
            }));
            console.log(`🔍 Total users with createdByAgent: ${debugQuery.length}`);
            console.log(`🔍 Looking for agentId: ${agentIdString} (original: ${agentId})`);
        }
        catch (debugError) {
            console.log('⚠️ Debug query failed:', debugError.message);
        }
        try {
            // Strategy 0: Query all users with createdByAgent and filter in memory (MOST RELIABLE)
            // This is the most reliable method as it handles any format mismatch
            try {
                console.log('🔍 Strategy 0: Querying all users with createdByAgent field and filtering in memory...');
                console.log(`🔍 Searching for agentId: ${agentIdString} (original: ${agentId}, ObjectId: ${agentObjectId === null || agentObjectId === void 0 ? void 0 : agentObjectId.toString()})`);
                // First, query ALL users with createdByAgent (without role filter) to see what we have
                const allUsersWithAgent = yield user_model_1.default.find({
                    createdByAgent: { $exists: true, $ne: null },
                    deletedAt: null
                }).select('-password').sort({ createdAt: -1 }).lean();
                console.log(`🔍 Strategy 0: Found ${allUsersWithAgent.length} total users with createdByAgent field`);
                // Filter to only users with role 'user'
                const usersWithRole = allUsersWithAgent.filter((u) => u.role === 'user');
                console.log(`🔍 Strategy 0: ${usersWithRole.length} users have role 'user'`);
                // Filter in memory to match agentId in any format
                const matchedClients = usersWithRole.filter((user) => {
                    const createdByAgent = user.createdByAgent;
                    if (!createdByAgent)
                        return false;
                    // Convert to string for comparison
                    const createdByAgentStr = createdByAgent.toString();
                    const agentIdStr = agentIdString;
                    // Try multiple comparison methods
                    const match1 = createdByAgentStr === agentIdStr;
                    const match2 = createdByAgentStr === agentId.toString();
                    const match3 = agentObjectId && createdByAgentStr === agentObjectId.toString();
                    const match4 = createdByAgent && createdByAgent.equals && agentObjectId && createdByAgent.equals(agentObjectId);
                    const matches = match1 || match2 || match3 || match4;
                    if (matches) {
                        console.log(`✅ Found matching client: ${user.name} (${user.email})`);
                        console.log(`   - createdByAgent: ${createdByAgentStr} (type: ${typeof createdByAgent})`);
                        console.log(`   - agentId: ${agentIdStr}`);
                        console.log(`   - Match methods: ${match1 ? 'str==str ' : ''}${match2 ? 'str==orig ' : ''}${match3 ? 'str==objId ' : ''}${match4 ? 'equals()' : ''}`);
                    }
                    return matches;
                });
                if (matchedClients.length > 0) {
                    console.log(`✅ Strategy 0 (in-memory filter): Found ${matchedClients.length} clients`);
                    clients = matchedClients;
                }
                else {
                    console.log(`⚠️ Strategy 0 (in-memory filter): Found 0 matching clients`);
                    // Log detailed information about what we found
                    if (usersWithRole.length > 0) {
                        console.log('🔍 All users with createdByAgent and role "user":', usersWithRole.slice(0, 10).map((u) => {
                            var _a, _b;
                            return ({
                                createdByAgent: u.createdByAgent,
                                createdByAgentType: typeof u.createdByAgent,
                                createdByAgentStr: (_a = u.createdByAgent) === null || _a === void 0 ? void 0 : _a.toString(),
                                name: u.name,
                                email: u.email,
                                matches: ((_b = u.createdByAgent) === null || _b === void 0 ? void 0 : _b.toString()) === agentIdString,
                                agentIdLookingFor: agentIdString
                            });
                        }));
                    }
                    else if (allUsersWithAgent.length > 0) {
                        console.log('⚠️ Found users with createdByAgent but none have role "user":', allUsersWithAgent.slice(0, 5).map((u) => {
                            var _a;
                            return ({
                                createdByAgent: (_a = u.createdByAgent) === null || _a === void 0 ? void 0 : _a.toString(),
                                name: u.name,
                                role: u.role
                            });
                        }));
                    }
                    else {
                        console.log('⚠️ No users found with createdByAgent field at all!');
                    }
                }
            }
            catch (memoryError) {
                console.log('⚠️ Strategy 0 (in-memory filter) query failed:', memoryError.message);
                console.log('⚠️ Error stack:', memoryError.stack);
            }
            // Strategy 1: Try with string format first (Cosmos DB compatible)
            if (clients.length === 0) {
                try {
                    clients = yield user_model_1.default.find({
                        createdByAgent: agentIdString,
                        role: 'user',
                        deletedAt: null
                    }).select('-password').sort({ createdAt: -1 });
                    console.log(`✅ Strategy 1 (string): Found ${clients.length} clients for agent ${agentIdString}`);
                }
                catch (error) {
                    console.log('⚠️ Strategy 1 (string) query failed:', error.message);
                }
            }
            // Strategy 2: If no results and we have ObjectId, try ObjectId format
            if (clients.length === 0 && agentObjectId) {
                try {
                    const objectIdClients = yield user_model_1.default.find({
                        createdByAgent: agentObjectId,
                        role: 'user',
                        deletedAt: null
                    }).select('-password').sort({ createdAt: -1 });
                    if (objectIdClients.length > 0) {
                        console.log(`✅ Strategy 2 (ObjectId): Found ${objectIdClients.length} clients`);
                        clients = objectIdClients;
                    }
                    else {
                        console.log(`⚠️ Strategy 2 (ObjectId): Found 0 clients`);
                    }
                }
                catch (objectIdError) {
                    console.log('⚠️ Strategy 2 (ObjectId) query failed:', objectIdError.message);
                }
            }
            // Strategy 3: Try $or query with both formats
            if (clients.length === 0 && agentObjectId) {
                try {
                    const orClients = yield user_model_1.default.find({
                        $or: [
                            { createdByAgent: agentIdString },
                            { createdByAgent: agentObjectId }
                        ],
                        role: 'user',
                        deletedAt: null
                    }).select('-password').sort({ createdAt: -1 });
                    if (orClients.length > 0) {
                        console.log(`✅ Strategy 3 ($or): Found ${orClients.length} clients`);
                        clients = orClients;
                    }
                    else {
                        console.log(`⚠️ Strategy 3 ($or): Found 0 clients`);
                    }
                }
                catch (orError) {
                    console.log('⚠️ Strategy 3 ($or) query failed:', orError.message);
                }
            }
            // Strategy 4: Try querying without role filter (in case role is not set correctly)
            if (clients.length === 0) {
                try {
                    const noRoleClients = yield user_model_1.default.find({
                        $or: [
                            { createdByAgent: agentIdString },
                            ...(agentObjectId ? [{ createdByAgent: agentObjectId }] : [])
                        ],
                        deletedAt: null
                    }).select('-password').sort({ createdAt: -1 });
                    // Filter to only users with role 'user'
                    const filteredClients = noRoleClients.filter((c) => c.role === 'user');
                    if (filteredClients.length > 0) {
                        console.log(`✅ Strategy 4 (no role filter): Found ${filteredClients.length} clients after filtering`);
                        clients = filteredClients;
                    }
                    else {
                        console.log(`⚠️ Strategy 4 (no role filter): Found ${noRoleClients.length} total, ${filteredClients.length} with role 'user'`);
                    }
                }
                catch (noRoleError) {
                    console.log('⚠️ Strategy 4 (no role filter) query failed:', noRoleError.message);
                }
            }
            // Strategy 5: LAST RESORT - Query ALL users and filter in memory (bypasses any index issues)
            if (clients.length === 0) {
                try {
                    console.log('🔍 Strategy 5 (LAST RESORT): Querying ALL users and filtering in memory...');
                    const allUsers = yield user_model_1.default.find({
                        deletedAt: null
                    }).select('-password').sort({ createdAt: -1 }).lean();
                    console.log(`🔍 Strategy 5: Found ${allUsers.length} total users (not deleted)`);
                    // Filter in memory: role 'user' AND createdByAgent matches agentId
                    const matchedClients = allUsers.filter((user) => {
                        // Must have role 'user'
                        if (user.role !== 'user')
                            return false;
                        // Must have createdByAgent field
                        const createdByAgent = user.createdByAgent;
                        if (!createdByAgent)
                            return false;
                        // Convert to string for comparison
                        const createdByAgentStr = createdByAgent.toString();
                        const agentIdStr = agentIdString;
                        // Try all comparison methods
                        const match1 = createdByAgentStr === agentIdStr;
                        const match2 = createdByAgentStr === agentId.toString();
                        const match3 = agentObjectId && createdByAgentStr === agentObjectId.toString();
                        const match4 = createdByAgent && createdByAgent.equals && agentObjectId && createdByAgent.equals(agentObjectId);
                        // Also try partial matches (in case of formatting issues)
                        const match5 = createdByAgentStr.includes(agentIdStr) || agentIdStr.includes(createdByAgentStr);
                        const matches = match1 || match2 || match3 || match4 || match5;
                        if (matches) {
                            console.log(`✅ Strategy 5: Found matching client: ${user.name} (${user.email})`);
                            console.log(`   - createdByAgent: ${createdByAgentStr}`);
                            console.log(`   - agentId: ${agentIdStr}`);
                            console.log(`   - Match: ${match1 ? 'exact1 ' : ''}${match2 ? 'exact2 ' : ''}${match3 ? 'exact3 ' : ''}${match4 ? 'exact4 ' : ''}${match5 ? 'partial' : ''}`);
                        }
                        return matches;
                    });
                    if (matchedClients.length > 0) {
                        console.log(`✅ Strategy 5 (LAST RESORT): Found ${matchedClients.length} clients`);
                        clients = matchedClients;
                    }
                    else {
                        console.log(`⚠️ Strategy 5 (LAST RESORT): Found 0 matching clients`);
                        // Log sample users to see what we have
                        const sampleUsers = allUsers.filter((u) => u.role === 'user').slice(0, 5);
                        console.log('🔍 Strategy 5: Sample users with role "user":', sampleUsers.map((u) => {
                            var _a;
                            return ({
                                _id: u._id,
                                name: u.name,
                                email: u.email,
                                createdByAgent: (_a = u.createdByAgent) === null || _a === void 0 ? void 0 : _a.toString(),
                                createdByAgentType: typeof u.createdByAgent,
                                hasCreatedByAgent: !!u.createdByAgent
                            });
                        }));
                    }
                }
                catch (lastResortError) {
                    console.log('⚠️ Strategy 5 (LAST RESORT) query failed:', lastResortError.message);
                }
            }
        }
        catch (error) {
            console.error('❌ Error fetching clients:', error);
            console.error('❌ Error stack:', error.stack);
            // Fallback to empty array
            clients = [];
        }
        console.log(`✅ Final result: Found ${clients.length} clients for agent ${agentIdString}`);
        // Format clients data
        const formattedClients = clients.map(client => {
            const clientDoc = client; // Type assertion for timestamps
            // Get status from user document if it exists, otherwise default to 'pending'
            const clientStatus = clientDoc.clientStatus || 'pending';
            return {
                _id: client._id,
                name: client.name,
                email: client.email,
                phone: client.phone || '',
                visaType: client.visaType || '',
                status: clientStatus,
                lastContact: clientDoc.updatedAt || clientDoc.createdAt || new Date(),
                createdAt: clientDoc.createdAt || new Date(),
                updatedAt: clientDoc.updatedAt || new Date()
            };
        });
        res.json({
            success: true,
            data: formattedClients
        });
    }
    catch (error) {
        console.error('Get agent clients error:', error);
        res.status(500).json({ success: false, message: 'Server error while fetching clients' });
    }
});
exports.getAgentClients = getAgentClients;
// Get clients by agent ID (for admin)
const getClientsByAgentId = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { agentId } = req.params;
        if (!agentId) {
            return res.status(400).json({
                success: false,
                message: 'Agent ID is required'
            });
        }
        const agentIdString = agentId.toString();
        // Convert agentId to ObjectId if it's a string (for fallback queries)
        let agentObjectId;
        try {
            agentObjectId = typeof agentId === 'string'
                ? new mongoose_1.default.Types.ObjectId(agentId)
                : agentId;
        }
        catch (error) {
            console.log('⚠️ Could not convert agentId to ObjectId, will use string format only:', error.message);
            agentObjectId = null;
        }
        console.log('🔍 Admin fetching clients for agent:', {
            agentId,
            agentIdString,
            agentObjectId: agentObjectId === null || agentObjectId === void 0 ? void 0 : agentObjectId.toString()
        });
        // Get all users created by this agent
        let clients = [];
        try {
            // Strategy 0: Query all users with createdByAgent and filter in memory (MOST RELIABLE)
            const allUsersWithAgent = yield user_model_1.default.find({
                createdByAgent: { $exists: true, $ne: null },
                deletedAt: null
            }).select('-password').sort({ createdAt: -1 }).lean();
            const usersWithRole = allUsersWithAgent.filter((u) => u.role === 'user');
            // Filter in memory to match agentId in any format
            const matchedClients = usersWithRole.filter((user) => {
                const createdByAgent = user.createdByAgent;
                if (!createdByAgent)
                    return false;
                const createdByAgentStr = createdByAgent.toString();
                const agentIdStr = agentIdString;
                const match1 = createdByAgentStr === agentIdStr;
                const match2 = createdByAgentStr === agentId.toString();
                const match3 = agentObjectId && createdByAgentStr === agentObjectId.toString();
                const match4 = createdByAgent && createdByAgent.equals && agentObjectId && createdByAgent.equals(agentObjectId);
                return match1 || match2 || match3 || match4;
            });
            clients = matchedClients;
            // Fallback strategies if no results
            if (clients.length === 0) {
                try {
                    clients = yield user_model_1.default.find({
                        createdByAgent: agentIdString,
                        role: 'user',
                        deletedAt: null
                    }).select('-password').sort({ createdAt: -1 });
                }
                catch (error) {
                    console.log('⚠️ Fallback query failed:', error.message);
                }
            }
            if (clients.length === 0 && agentObjectId) {
                try {
                    clients = yield user_model_1.default.find({
                        createdByAgent: agentObjectId,
                        role: 'user',
                        deletedAt: null
                    }).select('-password').sort({ createdAt: -1 });
                }
                catch (error) {
                    console.log('⚠️ ObjectId query failed:', error.message);
                }
            }
        }
        catch (error) {
            console.error('❌ Error fetching clients:', error);
            clients = [];
        }
        console.log(`✅ Admin found ${clients.length} clients for agent ${agentIdString}`);
        // Format clients data
        const formattedClients = clients.map(client => {
            const clientDoc = client;
            const clientStatus = clientDoc.clientStatus || 'pending';
            return {
                _id: client._id,
                name: client.name,
                email: client.email,
                phone: client.phone || '',
                visaType: client.visaType || '',
                status: clientStatus,
                lastContact: clientDoc.updatedAt || clientDoc.createdAt || new Date(),
                createdAt: clientDoc.createdAt || new Date(),
                updatedAt: clientDoc.updatedAt || new Date()
            };
        });
        res.json({
            success: true,
            data: formattedClients
        });
    }
    catch (error) {
        console.error('Get clients by agent ID error:', error);
        res.status(500).json({ success: false, message: 'Server error while fetching clients' });
    }
});
exports.getClientsByAgentId = getClientsByAgentId;
// Create client user account (for agent)
const createClientAccount = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c, _d, _e, _f;
    try {
        const user = req.user;
        const agentId = (user === null || user === void 0 ? void 0 : user.userId) || (user === null || user === void 0 ? void 0 : user.id) || (user === null || user === void 0 ? void 0 : user._id);
        if (!agentId) {
            return res.status(401).json({
                success: false,
                message: 'Unauthorized - Agent ID not found'
            });
        }
        const { name, email, password, phone, visaType } = req.body;
        // Validate required fields
        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Name, email, and password are required'
            });
        }
        // Check if user already exists
        const existingUser = yield user_model_1.default.findOne({ email });
        if (existingUser) {
            return res.status(400).json({
                success: false,
                message: 'User with this email already exists. Cannot create account for existing user.'
            });
        }
        // Hash password
        const salt = yield bcryptjs_1.default.genSalt(10);
        const hashedPassword = yield bcryptjs_1.default.hash(password, salt);
        // Convert agentId to string for Cosmos DB compatibility
        // Store as string to ensure compatibility with both MongoDB and Cosmos DB
        const agentIdString = agentId.toString();
        let agentObjectId;
        try {
            agentObjectId = typeof agentId === 'string'
                ? new mongoose_1.default.Types.ObjectId(agentId)
                : agentId;
        }
        catch (error) {
            agentObjectId = agentId;
        }
        console.log('👤 Creating client account for agent:', {
            agentId,
            agentIdString,
            agentObjectId: agentObjectId === null || agentObjectId === void 0 ? void 0 : agentObjectId.toString(),
            userObject: { userId: user === null || user === void 0 ? void 0 : user.userId, id: user === null || user === void 0 ? void 0 : user.id, _id: user === null || user === void 0 ? void 0 : user._id },
            clientEmail: email
        });
        // Create new user account for client
        // Store createdByAgent as string for Cosmos DB compatibility, but also support ObjectId
        const clientUser = new user_model_1.default({
            name,
            email,
            password: hashedPassword,
            phone: phone || '',
            role: 'user',
            visaType: visaType || '',
            isVerified: true, // Auto-verify accounts created by agents
            createdByAgent: agentIdString, // Store as string for Cosmos DB compatibility
            clientStatus: 'pending' // Default status for new clients
        });
        yield clientUser.save();
        // Mongoose typing: in this project, Document._id is inferred as unknown in some places.
        // Normalize it once so the rest of this function is type-safe for tsc.
        const clientUserId = clientUser._id;
        // Optional: append to Google Sheet via webhook (do not block response if it fails)
        (0, googleSheetsWebhook_1.appendClientToGoogleSheet)({
            agentId: agentIdString,
            clientId: (_b = (_a = clientUserId === null || clientUserId === void 0 ? void 0 : clientUserId.toString) === null || _a === void 0 ? void 0 : _a.call(clientUserId)) !== null && _b !== void 0 ? _b : String(clientUserId),
            name: clientUser.name,
            email: clientUser.email,
            phone: clientUser.phone || '',
            visaType: clientUser.visaType || '',
            createdAt: clientUser.createdAt ? new Date(clientUser.createdAt).toISOString() : new Date().toISOString(),
        }).catch(() => { });
        // Verify the client was saved with correct createdByAgent
        const savedClientRaw = yield user_model_1.default.findById(clientUserId)
            .select('createdByAgent name email role')
            .lean();
        const savedClient = savedClientRaw;
        console.log('✅ Client saved with createdByAgent:', {
            clientId: savedClient === null || savedClient === void 0 ? void 0 : savedClient._id,
            createdByAgent: savedClient === null || savedClient === void 0 ? void 0 : savedClient.createdByAgent,
            createdByAgentType: typeof (savedClient === null || savedClient === void 0 ? void 0 : savedClient.createdByAgent),
            createdByAgentString: (_d = (_c = savedClient === null || savedClient === void 0 ? void 0 : savedClient.createdByAgent) === null || _c === void 0 ? void 0 : _c.toString) === null || _d === void 0 ? void 0 : _d.call(_c),
            name: savedClient === null || savedClient === void 0 ? void 0 : savedClient.name,
            email: savedClient === null || savedClient === void 0 ? void 0 : savedClient.email,
            role: savedClient === null || savedClient === void 0 ? void 0 : savedClient.role,
            agentIdUsed: agentIdString,
            agentIdOriginal: agentId,
            matchesAgentId: ((_f = (_e = savedClient === null || savedClient === void 0 ? void 0 : savedClient.createdByAgent) === null || _e === void 0 ? void 0 : _e.toString) === null || _f === void 0 ? void 0 : _f.call(_e)) === agentIdString
        });
        // Also verify we can query it back immediately
        try {
            const verifyQuery = yield user_model_1.default.find({
                createdByAgent: agentIdString,
                role: 'user',
                _id: clientUserId
            }).select('_id name email createdByAgent').lean();
            console.log(`🔍 Verification query found ${verifyQuery.length} client(s) immediately after save`);
            if (verifyQuery.length === 0) {
                console.warn('⚠️ WARNING: Client was saved but cannot be queried back immediately!');
                console.warn('⚠️ This suggests a format mismatch or indexing delay');
            }
        }
        catch (verifyError) {
            console.error('⚠️ Verification query failed:', verifyError.message);
        }
        const clientUserDoc = clientUser; // Type assertion for timestamps
        res.status(201).json({
            success: true,
            message: 'Client account created successfully',
            data: {
                _id: clientUserId,
                name: clientUser.name,
                email: clientUser.email,
                phone: clientUser.phone || '',
                visaType: clientUser.visaType || '',
                role: clientUser.role,
                isVerified: clientUser.isVerified,
                createdAt: clientUserDoc.createdAt || new Date(),
                updatedAt: clientUserDoc.updatedAt || new Date()
            }
        });
    }
    catch (error) {
        console.error('Create client account error:', error);
        res.status(500).json({ success: false, message: 'Server error while creating client account' });
    }
});
exports.createClientAccount = createClientAccount;
// Remove client from agent's dashboard
const removeClient = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // Get agent ID from authenticated user (handle both id and userId)
        const user = req.user;
        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'Unauthorized - User not found'
            });
        }
        // Try both id and userId (different JWT tokens might use different field names)
        const agentId = user.userId || user.id || user._id;
        if (!agentId) {
            console.error('❌ No agent ID found in user object:', user);
            return res.status(401).json({
                success: false,
                message: 'Unauthorized - Agent ID not found',
                debug: process.env.NODE_ENV === 'development' ? { user } : undefined
            });
        }
        const { clientId } = req.params;
        console.log('🔍 Remove client request:', { agentId, clientId });
        // Validate clientId format
        if (!clientId || !mongoose_1.default.Types.ObjectId.isValid(clientId)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid client ID format'
            });
        }
        // Validate agentId format
        if (!mongoose_1.default.Types.ObjectId.isValid(agentId)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid agent ID format'
            });
        }
        // Convert IDs to ObjectId
        const agentObjectId = new mongoose_1.default.Types.ObjectId(agentId);
        const clientObjectId = new mongoose_1.default.Types.ObjectId(clientId);
        // Find the client and verify it was created by this agent
        const client = yield user_model_1.default.findById(clientObjectId);
        if (!client) {
            return res.status(404).json({
                success: false,
                message: 'Client not found'
            });
        }
        // Check if this client was created by the requesting agent
        const clientCreatedBy = client.createdByAgent;
        if (!clientCreatedBy) {
            return res.status(400).json({
                success: false,
                message: 'This client is not associated with any agent'
            });
        }
        const clientCreatedByString = clientCreatedBy.toString();
        const agentIdString = agentObjectId.toString();
        if (clientCreatedByString !== agentIdString) {
            return res.status(403).json({
                success: false,
                message: 'You can only remove clients that you created'
            });
        }
        // Remove the association by unsetting createdByAgent
        // This removes the client from the agent's dashboard but keeps the user account
        yield user_model_1.default.updateOne({ _id: clientObjectId }, { $unset: { createdByAgent: "" } });
        console.log(`✅ Client ${clientId} removed from agent ${agentId} dashboard`);
        res.json({
            success: true,
            message: 'Client removed from your dashboard successfully'
        });
    }
    catch (error) {
        console.error('❌ Remove client error:', error);
        console.error('Error details:', {
            message: error.message,
            stack: error.stack,
            name: error.name
        });
        res.status(500).json({
            success: false,
            message: 'Server error while removing client',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
});
exports.removeClient = removeClient;
// Update client status
const updateClientStatus = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const user = req.user;
        const agentId = (user === null || user === void 0 ? void 0 : user.userId) || (user === null || user === void 0 ? void 0 : user.id) || (user === null || user === void 0 ? void 0 : user._id);
        const { clientId } = req.params;
        const { status } = req.body;
        if (!agentId) {
            return res.status(401).json({
                success: false,
                message: 'Unauthorized - Agent ID not found'
            });
        }
        // Validate status
        const validStatuses = ['pending', 'in-progress', 'done'];
        if (!status || !validStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: `Invalid status. Must be one of: ${validStatuses.join(', ')}`
            });
        }
        // Validate clientId format
        if (!clientId || !mongoose_1.default.Types.ObjectId.isValid(clientId)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid client ID format'
            });
        }
        // Convert IDs to ObjectId
        const agentObjectId = new mongoose_1.default.Types.ObjectId(agentId);
        const clientObjectId = new mongoose_1.default.Types.ObjectId(clientId);
        // Find the client and verify it was created by this agent
        const client = yield user_model_1.default.findById(clientObjectId);
        if (!client) {
            return res.status(404).json({
                success: false,
                message: 'Client not found'
            });
        }
        // Check if this client was created by the requesting agent
        const clientCreatedBy = client.createdByAgent;
        if (!clientCreatedBy) {
            return res.status(400).json({
                success: false,
                message: 'This client is not associated with any agent'
            });
        }
        const clientCreatedByString = clientCreatedBy.toString();
        const agentIdString = agentObjectId.toString();
        if (clientCreatedByString !== agentIdString) {
            return res.status(403).json({
                success: false,
                message: 'You can only update status for clients that you created'
            });
        }
        // Update the client status
        yield user_model_1.default.updateOne({ _id: clientObjectId }, { $set: { clientStatus: status } });
        console.log(`✅ Client ${clientId} status updated to ${status} by agent ${agentId}`);
        res.json({
            success: true,
            message: 'Client status updated successfully'
        });
    }
    catch (error) {
        console.error('❌ Update client status error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while updating client status',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
});
exports.updateClientStatus = updateClientStatus;
const getAgentPropertyRequests = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c, _d, _e;
    try {
        const agentId = ((_a = req.user) === null || _a === void 0 ? void 0 : _a.userId) || ((_b = req.user) === null || _b === void 0 ? void 0 : _b.id) || ((_c = req.user) === null || _c === void 0 ? void 0 : _c._id);
        const agentEmail = (_e = (_d = req.user) === null || _d === void 0 ? void 0 : _d.email) === null || _e === void 0 ? void 0 : _e.toLowerCase();
        if (!agentId && !agentEmail) {
            return res.status(401).json({
                success: false,
                message: 'Agent authentication required'
            });
        }
        const agentIdString = agentId === null || agentId === void 0 ? void 0 : agentId.toString();
        const agentClients = yield user_model_1.default.find({ createdByAgent: agentIdString }).select('_id email').lean();
        const clientIds = agentClients.map(client => { var _a; return (_a = client._id) === null || _a === void 0 ? void 0 : _a.toString(); }).filter(Boolean);
        const clientEmails = agentClients.map(client => { var _a; return (_a = client.email) === null || _a === void 0 ? void 0 : _a.toLowerCase(); }).filter(Boolean);
        const propertyRequestFilters = [];
        if (clientEmails.length) {
            propertyRequestFilters.push({ customerEmail: { $in: clientEmails } });
        }
        if (agentIdString) {
            propertyRequestFilters.push({ assignedAgent: agentIdString });
        }
        const propertyRequests = propertyRequestFilters.length
            ? yield property_request_model_1.default.find({ $or: propertyRequestFilters })
                .sort({ createdAt: -1 })
                .populate('assignedAgent', 'name email')
            : [];
        const homepageFilters = [];
        if (clientEmails.length) {
            homepageFilters.push({ customerEmail: { $in: clientEmails } });
        }
        if (clientIds.length) {
            homepageFilters.push({ customerUserId: { $in: clientIds } });
        }
        if (agentIdString) {
            homepageFilters.push({ customerUserId: agentIdString });
            homepageFilters.push({ customerId: agentIdString });
            homepageFilters.push({ assignedAgent: agentIdString });
            homepageFilters.push({ createdByAgent: agentIdString });
            homepageFilters.push({ createdBy: agentIdString });
        }
        if (agentEmail) {
            homepageFilters.push({ assignedAgentEmail: agentEmail });
            homepageFilters.push({ createdByEmail: agentEmail });
            homepageFilters.push({ customerEmail: agentEmail });
        }
        const homepagePropertyRequests = homepageFilters.length
            ? yield homepage_property_request_model_1.default.find({ $or: homepageFilters })
                .sort({ createdAt: -1 })
                .populate('assignedAgent', 'name email')
            : [];
        res.json({
            success: true,
            data: {
                propertyRequests,
                homepagePropertyRequests
            },
            meta: {
                clientCount: agentClients.length,
                propertyRequestCount: propertyRequests.length,
                homepageRequestCount: homepagePropertyRequests.length
            }
        });
    }
    catch (error) {
        console.error('getAgentPropertyRequests error:', error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch agent property requests',
            error: error.message
        });
    }
});
exports.getAgentPropertyRequests = getAgentPropertyRequests;
const deleteAgentPropertyRequest = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m;
    try {
        const agentId = ((_a = req.user) === null || _a === void 0 ? void 0 : _a.userId) || ((_b = req.user) === null || _b === void 0 ? void 0 : _b.id) || ((_c = req.user) === null || _c === void 0 ? void 0 : _c._id);
        if (!agentId) {
            return res.status(401).json({
                success: false,
                message: 'Agent authentication required'
            });
        }
        const agentIdString = agentId.toString();
        const { requestId } = req.params;
        const agentClients = yield user_model_1.default.find({ createdByAgent: agentIdString }).select('_id email').lean();
        const clientIds = agentClients.map(client => { var _a; return (_a = client._id) === null || _a === void 0 ? void 0 : _a.toString(); }).filter(Boolean);
        const clientEmails = agentClients.map(client => { var _a; return (_a = client.email) === null || _a === void 0 ? void 0 : _a.toLowerCase(); }).filter(Boolean);
        const propertyRequest = yield property_request_model_1.default.findById(requestId);
        if (propertyRequest) {
            const assignedAgentId = (_d = propertyRequest.assignedAgent) === null || _d === void 0 ? void 0 : _d.toString();
            const createdByAgentId = (_e = propertyRequest === null || propertyRequest === void 0 ? void 0 : propertyRequest.createdByAgent) === null || _e === void 0 ? void 0 : _e.toString();
            const customerEmail = (_f = propertyRequest.customerEmail) === null || _f === void 0 ? void 0 : _f.toLowerCase();
            const isAuthorized = assignedAgentId === agentIdString ||
                createdByAgentId === agentIdString ||
                (customerEmail && clientEmails.includes(customerEmail));
            if (!isAuthorized) {
                return res.status(403).json({
                    success: false,
                    message: 'You are not authorized to delete this property request'
                });
            }
            yield propertyRequest.deleteOne();
            return res.json({
                success: true,
                message: 'Property request removed successfully',
                data: {
                    type: 'regular',
                    requestId
                }
            });
        }
        const homepageRequest = yield homepage_property_request_model_1.default.findById(requestId).lean();
        if (homepageRequest) {
            const assignedAgentId = (_g = homepageRequest.assignedAgent) === null || _g === void 0 ? void 0 : _g.toString();
            const createdByAgentId = (_h = homepageRequest === null || homepageRequest === void 0 ? void 0 : homepageRequest.createdByAgent) === null || _h === void 0 ? void 0 : _h.toString();
            const createdById = (_j = homepageRequest === null || homepageRequest === void 0 ? void 0 : homepageRequest.createdBy) === null || _j === void 0 ? void 0 : _j.toString();
            const customerId = (_k = homepageRequest.customerId) === null || _k === void 0 ? void 0 : _k.toString();
            const customerUserId = (_l = homepageRequest.customerUserId) === null || _l === void 0 ? void 0 : _l.toString();
            const customerEmail = (_m = homepageRequest.customerEmail) === null || _m === void 0 ? void 0 : _m.toLowerCase();
            const isAuthorized = assignedAgentId === agentIdString ||
                createdByAgentId === agentIdString ||
                createdById === agentIdString ||
                customerId === agentIdString ||
                customerUserId === agentIdString ||
                (customerUserId && clientIds.includes(customerUserId)) ||
                (customerEmail && clientEmails.includes(customerEmail));
            if (!isAuthorized) {
                return res.status(403).json({
                    success: false,
                    message: 'You are not authorized to delete this property request'
                });
            }
            yield homepage_property_request_model_1.default.findByIdAndDelete(requestId);
            return res.json({
                success: true,
                message: 'Property request removed successfully',
                data: {
                    type: 'homepage',
                    requestId
                }
            });
        }
        return res.status(404).json({
            success: false,
            message: 'Property request not found'
        });
    }
    catch (error) {
        console.error('deleteAgentPropertyRequest error:', error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to remove property request',
            error: error.message
        });
    }
});
exports.deleteAgentPropertyRequest = deleteAgentPropertyRequest;
