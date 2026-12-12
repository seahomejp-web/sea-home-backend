import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User from '../models/user.model';
import PropertyRequest from '../models/property-request.model';
import HomepagePropertyRequest from '../models/homepage-property-request.model';
import { uploadToLocal } from '../utils/uploadToLocal';
import { appendClientToGoogleSheet } from '../integrations/googleSheetsWebhook';
import config from '../config/environment.config';
import crypto from 'crypto';
import AuthSession from '../models/auth-session.model';
import { createAuthCredentials } from '../services/auth-token.service';

// Agent registration
export const agentRegister = async (req: Request, res: Response) => {
  try {
    const { name, email, password, phone } = req.body;

    // Check if agent already exists
    const existingAgent = await User.findOne({ email, role: 'agent' });
    if (existingAgent) {
      return res.status(400).json({ success: false, message: 'Agent with this email already exists' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Create new agent
    const agent = new User({
      name,
      email,
      password: hashedPassword,
      phone,
      role: 'agent',
      isVerified: false // Agents need to be verified by admin
    });

    await agent.save();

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
  } catch (error: any) {
    console.error('Agent registration error:', error);
    res.status(500).json({ success: false, message: 'Server error during agent registration' });
  }
};

// Agent login
export const agentLogin = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    // Find agent by email
    const agent = await User.findOne({ email, role: 'agent' });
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
    const isPasswordValid = await bcrypt.compare(password, agent.password);
    if (!isPasswordValid) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const sessionId = crypto.randomUUID();
    const credentials = createAuthCredentials({
      userId: String(agent._id),
      role: agent.role,
      tokenVersion: Number(agent.tokenVersion || 0),
      sessionId,
      secret: config.JWT_SECRET,
    });
    await AuthSession.create({
      userId: agent._id,
      sessionId,
      refreshTokenHash: credentials.refreshTokenHash,
      active: true,
      expiresAt: credentials.refreshExpiresAt,
      lastUsedAt: new Date(),
      userAgent: String(req.headers['user-agent'] || ''),
      ipAddress: String(req.ip || ''),
    });

    res.json({
      success: true,
      message: 'Agent login successful',
      token: credentials.accessToken,
      accessToken: credentials.accessToken,
      refreshToken: credentials.refreshToken,
      agent: {
        _id: agent._id,
        name: agent.name,
        email: agent.email,
        role: agent.role,
        phone: agent.phone,
        isVerified: agent.isVerified
      }
    });
  } catch (error: any) {
    console.error('Agent login error:', error);
    res.status(500).json({ success: false, message: 'Server error during agent login' });
  }
};

// Get agent profile
export const getAgentProfile = async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const agentId = user?.userId || user?.id || (user as any)?._id;
    
    if (!agentId) {
      return res.status(401).json({ 
        success: false, 
        message: 'Unauthorized - Agent ID not found' 
      });
    }

    const agent = await User.findById(agentId).select('-password');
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
  } catch (error: any) {
    console.error('Get agent profile error:', error);
    res.status(500).json({ success: false, message: 'Server error while fetching agent profile' });
  }
};

// Update agent profile
export const updateAgentProfile = async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const agentId = user?.userId || user?.id || (user as any)?._id;
    
    if (!agentId) {
      return res.status(401).json({ 
        success: false, 
        message: 'Unauthorized - Agent ID not found' 
      });
    }
    const {
      name, email, phone, bio, position, location, region, specializations,
      languages, certifications, stats, rating,
    } = req.body;

    const agent = await User.findById(agentId);
    if (!agent || agent.role !== 'agent') {
      return res.status(404).json({ success: false, message: 'Agent not found' });
    }

    // Update fields
    if (name !== undefined) agent.name = name;
    if (email !== undefined) {
      const normalizedEmail = String(email).trim().toLowerCase();
      const existingUser = await User.findOne({ email: normalizedEmail, _id: { $ne: agentId }, deletedAt: null });
      if (existingUser) {
        return res.status(400).json({ success: false, message: 'Email is already in use' });
      }
      agent.email = normalizedEmail;
    }
    if (phone !== undefined) agent.phone = phone;
    if (bio !== undefined) agent.bio = bio;
    if (position !== undefined) agent.position = position;
    if (location !== undefined) agent.location = location;
    if (region !== undefined) agent.region = region;
    if (Array.isArray(specializations)) agent.specializations = specializations;
    if (Array.isArray(languages)) agent.languages = languages;
    if (Array.isArray(certifications)) agent.certifications = certifications;
    if (stats && typeof stats === 'object' && !Array.isArray(stats)) agent.stats = stats;
    if (typeof rating === 'number' && Number.isFinite(rating)) agent.rating = rating;

    await agent.save();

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
        avatar: agent.avatar,
        bio: agent.bio,
        position: agent.position,
        location: agent.location,
        region: agent.region,
        specializations: agent.specializations,
        languages: agent.languages,
        certifications: agent.certifications,
        stats: agent.stats,
        rating: agent.rating
      }
    });
  } catch (error: any) {
    console.error('Update agent profile error:', error);
    res.status(500).json({ success: false, message: 'Server error while updating agent profile' });
  }
};

export const getAgentPreferences = async (req: Request, res: Response) => {
  try {
    const requester = (req as any).user;
    const userId = requester?.id || requester?.userId;
    if (!userId || requester?.role !== 'agent') {
      return res.status(403).json({ success: false, message: 'Agent access required' });
    }

    const agent = await User.findById(userId).select('preferences');
    if (!agent) return res.status(404).json({ success: false, message: 'Agent not found' });

    return res.json({
      success: true,
      data: {
        notifications: agent.preferences?.notifications !== false,
        emailNotifications: agent.preferences?.emailNotifications !== false,
        smsNotifications: agent.preferences?.smsNotifications === true,
        language: agent.preferences?.language || 'en',
      },
    });
  } catch (error) {
    console.error('Get agent preferences error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load agent preferences' });
  }
};

export const updateAgentPreferences = async (req: Request, res: Response) => {
  try {
    const requester = (req as any).user;
    const userId = requester?.id || requester?.userId;
    if (!userId || requester?.role !== 'agent') {
      return res.status(403).json({ success: false, message: 'Agent access required' });
    }

    const agent = await User.findById(userId);
    if (!agent) return res.status(404).json({ success: false, message: 'Agent not found' });

    const current = agent.preferences || {};
    const next = { ...current };
    for (const key of ['notifications', 'emailNotifications', 'smsNotifications'] as const) {
      if (typeof req.body?.[key] === 'boolean') next[key] = req.body[key];
    }
    if (typeof req.body?.language === 'string' && req.body.language.trim()) {
      next.language = req.body.language.trim().slice(0, 12);
    }

    agent.preferences = next;
    await agent.save();
    return res.json({ success: true, message: 'Preferences saved successfully', data: agent.preferences });
  } catch (error) {
    console.error('Update agent preferences error:', error);
    return res.status(500).json({ success: false, message: 'Failed to save agent preferences' });
  }
};

// Upload agent avatar
export const uploadAgentAvatar = async (req: Request, res: Response) => {
  try {
    console.log('📸 Upload agent avatar endpoint called');
    console.log('📸 Request file:', req.file ? 'File present' : 'No file');
    console.log('📸 Request body:', req.body);
    
    const user = (req as any).user;
    const agentId = user?.userId || user?.id || (user as any)?._id;
    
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

    const agent = await User.findById(agentId);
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

    // Upload to local storage with unique path for each agent
    const avatarUrl = await uploadToLocal(
      req.file.buffer,
      req.file.originalname,
      req.file.mimetype,
      `agents/${agentId}/avatars` // Unique folder for each agent
    );

    console.log('✅ File uploaded:', avatarUrl);

    // Update agent's avatar
    agent.avatar = avatarUrl;
    await agent.save();

    console.log('✅ Agent avatar updated in database');

    res.json({
      success: true,
      message: 'Avatar uploaded successfully',
      data: {
        avatar: avatarUrl
      }
    });
  } catch (error: any) {
    console.error('Upload agent avatar error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error while uploading avatar',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Get all agents (for admin)
export const getAllAgents = async (req: Request, res: Response) => {
  try {
    const agents = await User.find({ role: 'agent' }).select('-password');
    
    res.json({
      success: true,
      data: agents
    });
  } catch (error: any) {
    console.error('Get all agents error:', error);
    res.status(500).json({ success: false, message: 'Server error while fetching agents' });
  }
};

// Approve agent (for admin)
export const approveAgent = async (req: Request, res: Response) => {
  try {
    const { agentId } = req.params;

    const agent = await User.findById(agentId);
    if (!agent || agent.role !== 'agent') {
      return res.status(404).json({ success: false, message: 'Agent not found' });
    }

    agent.isVerified = true;
    await agent.save();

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
  } catch (error: any) {
    console.error('Approve agent error:', error);
    res.status(500).json({ success: false, message: 'Server error while approving agent' });
  }
};

// Deactivate agent (for admin)
export const deactivateAgent = async (req: Request, res: Response) => {
  try {
    const { agentId } = req.params;

    const agent = await User.findById(agentId);
    if (!agent || agent.role !== 'agent') {
      return res.status(404).json({ success: false, message: 'Agent not found' });
    }

    agent.deletedAt = new Date();
    await agent.save();

    res.json({
      success: true,
      message: 'Agent deactivated successfully'
    });
  } catch (error: any) {
    console.error('Deactivate agent error:', error);
    res.status(500).json({ success: false, message: 'Server error while deactivating agent' });
  }
};

// Get agent's clients
export const getAgentClients = async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    
    if (!user) {
      return res.status(401).json({ 
        success: false, 
        message: 'User not authenticated' 
      });
    }
    
    const agentId = user?.userId || user?.id || (user as any)?._id;
    
    if (!agentId) {
      console.error('❌ Agent ID not found in user object:', { userId: user?.userId, id: user?.id, _id: user?._id });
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
        ? new mongoose.Types.ObjectId(agentId) 
        : agentId;
    } catch (error: any) {
      console.log('⚠️ Could not convert agentId to ObjectId, will use string format only:', error.message);
      agentObjectId = null; // Will skip ObjectId queries
    }
    console.log('🔍 Fetching clients for agent:', {
      agentId,
      agentIdString,
      agentObjectId: agentObjectId?.toString(),
      userObject: { userId: user?.userId, id: user?.id, _id: user?._id }
    });

    // DIAGNOSTIC: Check if ANY users have createdByAgent field at all
    try {
      const totalUsersWithCreatedByAgent = await User.countDocuments({ 
        createdByAgent: { $exists: true, $ne: null }
      });
      console.log(`🔍 DIAGNOSTIC: Total users with createdByAgent field: ${totalUsersWithCreatedByAgent}`);
      
      // Also check total users with role 'user'
      const totalUsers = await User.countDocuments({ 
        role: 'user',
        deletedAt: null
      });
      console.log(`🔍 DIAGNOSTIC: Total users with role 'user': ${totalUsers}`);
      
      // Check if there are ANY users with this specific agentId in createdByAgent
      const usersWithThisAgent = await User.countDocuments({
        createdByAgent: agentIdString,
        deletedAt: null
      });
      console.log(`🔍 DIAGNOSTIC: Users with createdByAgent = ${agentIdString}: ${usersWithThisAgent}`);
      
      if (agentObjectId) {
        const usersWithThisAgentObjectId = await User.countDocuments({
          createdByAgent: agentObjectId,
          deletedAt: null
        });
        console.log(`🔍 DIAGNOSTIC: Users with createdByAgent = ObjectId(${agentObjectId.toString()}): ${usersWithThisAgentObjectId}`);
      }
    } catch (diagError: any) {
      console.log('⚠️ Diagnostic query failed:', diagError.message);
    }

    // Get all users created by this agent only
    // For Cosmos DB compatibility, try multiple query formats
    let clients: any[] = [];
    
    // First, let's check what format createdByAgent is stored in by querying without role filter
    try {
      // Debug: Check all users with createdByAgent field (temporary for debugging)
      const debugQuery = await User.find({ 
        createdByAgent: { $exists: true, $ne: null }
      }).select('createdByAgent name email role').limit(10).lean();
      console.log('🔍 Debug - Sample createdByAgent values:', debugQuery.map(u => ({
        createdByAgent: u.createdByAgent,
        createdByAgentType: typeof u.createdByAgent,
        createdByAgentStr: u.createdByAgent?.toString(),
        name: u.name,
        email: u.email,
        role: u.role,
        matchesAgentId: u.createdByAgent?.toString() === agentIdString
      })));
      console.log(`🔍 Total users with createdByAgent: ${debugQuery.length}`);
      console.log(`🔍 Looking for agentId: ${agentIdString} (original: ${agentId})`);
    } catch (debugError: any) {
      console.log('⚠️ Debug query failed:', debugError.message);
    }
    
    try {
      // Strategy 0: Query all users with createdByAgent and filter in memory (MOST RELIABLE)
      // This is the most reliable method as it handles any format mismatch
      try {
        console.log('🔍 Strategy 0: Querying all users with createdByAgent field and filtering in memory...');
        console.log(`🔍 Searching for agentId: ${agentIdString} (original: ${agentId}, ObjectId: ${agentObjectId?.toString()})`);
        
        // First, query ALL users with createdByAgent (without role filter) to see what we have
        const allUsersWithAgent = await User.find({ 
          createdByAgent: { $exists: true, $ne: null },
          deletedAt: null
        }).select('-password').sort({ createdAt: -1 }).lean();
        
        console.log(`🔍 Strategy 0: Found ${allUsersWithAgent.length} total users with createdByAgent field`);
        
        // Filter to only users with role 'user'
        const usersWithRole = allUsersWithAgent.filter((u: any) => u.role === 'user');
        console.log(`🔍 Strategy 0: ${usersWithRole.length} users have role 'user'`);
        
        // Filter in memory to match agentId in any format
        const matchedClients = usersWithRole.filter((user: any) => {
          const createdByAgent = user.createdByAgent;
          if (!createdByAgent) return false;
          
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
        } else {
          console.log(`⚠️ Strategy 0 (in-memory filter): Found 0 matching clients`);
          // Log detailed information about what we found
          if (usersWithRole.length > 0) {
            console.log('🔍 All users with createdByAgent and role "user":', 
              usersWithRole.slice(0, 10).map((u: any) => ({
                createdByAgent: u.createdByAgent,
                createdByAgentType: typeof u.createdByAgent,
                createdByAgentStr: u.createdByAgent?.toString(),
                name: u.name,
                email: u.email,
                matches: u.createdByAgent?.toString() === agentIdString,
                agentIdLookingFor: agentIdString
              }))
            );
          } else if (allUsersWithAgent.length > 0) {
            console.log('⚠️ Found users with createdByAgent but none have role "user":', 
              allUsersWithAgent.slice(0, 5).map((u: any) => ({
                createdByAgent: u.createdByAgent?.toString(),
                name: u.name,
                role: u.role
              }))
            );
          } else {
            console.log('⚠️ No users found with createdByAgent field at all!');
          }
        }
      } catch (memoryError: any) {
        console.log('⚠️ Strategy 0 (in-memory filter) query failed:', memoryError.message);
        console.log('⚠️ Error stack:', memoryError.stack);
      }
      
      // Strategy 1: Try with string format first (Cosmos DB compatible)
      if (clients.length === 0) {
        try {
          clients = await User.find({ 
            createdByAgent: agentIdString,
            role: 'user',
            deletedAt: null
          }).select('-password').sort({ createdAt: -1 });
          
          console.log(`✅ Strategy 1 (string): Found ${clients.length} clients for agent ${agentIdString}`);
        } catch (error: any) {
          console.log('⚠️ Strategy 1 (string) query failed:', error.message);
        }
      }
      
      // Strategy 2: If no results and we have ObjectId, try ObjectId format
      if (clients.length === 0 && agentObjectId) {
        try {
          const objectIdClients = await User.find({ 
            createdByAgent: agentObjectId,
            role: 'user',
            deletedAt: null
          }).select('-password').sort({ createdAt: -1 });
          
          if (objectIdClients.length > 0) {
            console.log(`✅ Strategy 2 (ObjectId): Found ${objectIdClients.length} clients`);
            clients = objectIdClients;
          } else {
            console.log(`⚠️ Strategy 2 (ObjectId): Found 0 clients`);
          }
        } catch (objectIdError: any) {
          console.log('⚠️ Strategy 2 (ObjectId) query failed:', objectIdError.message);
        }
      }
      
      // Strategy 3: Try $or query with both formats
      if (clients.length === 0 && agentObjectId) {
        try {
          const orClients = await User.find({ 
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
          } else {
            console.log(`⚠️ Strategy 3 ($or): Found 0 clients`);
          }
        } catch (orError: any) {
          console.log('⚠️ Strategy 3 ($or) query failed:', orError.message);
        }
      }
      
      // Strategy 4: Try querying without role filter (in case role is not set correctly)
      if (clients.length === 0) {
        try {
          const noRoleClients = await User.find({ 
            $or: [
              { createdByAgent: agentIdString },
              ...(agentObjectId ? [{ createdByAgent: agentObjectId }] : [])
            ],
            deletedAt: null
          }).select('-password').sort({ createdAt: -1 });
          
          // Filter to only users with role 'user'
          const filteredClients = noRoleClients.filter((c: any) => c.role === 'user');
          
          if (filteredClients.length > 0) {
            console.log(`✅ Strategy 4 (no role filter): Found ${filteredClients.length} clients after filtering`);
            clients = filteredClients;
          } else {
            console.log(`⚠️ Strategy 4 (no role filter): Found ${noRoleClients.length} total, ${filteredClients.length} with role 'user'`);
          }
        } catch (noRoleError: any) {
          console.log('⚠️ Strategy 4 (no role filter) query failed:', noRoleError.message);
        }
      }

      // Strategy 5: LAST RESORT - Query ALL users and filter in memory (bypasses any index issues)
      if (clients.length === 0) {
        try {
          console.log('🔍 Strategy 5 (LAST RESORT): Querying ALL users and filtering in memory...');
          const allUsers = await User.find({ 
            deletedAt: null
          }).select('-password').sort({ createdAt: -1 }).lean();
          
          console.log(`🔍 Strategy 5: Found ${allUsers.length} total users (not deleted)`);
          
          // Filter in memory: role 'user' AND createdByAgent matches agentId
          const matchedClients = allUsers.filter((user: any) => {
            // Must have role 'user'
            if (user.role !== 'user') return false;
            
            // Must have createdByAgent field
            const createdByAgent = user.createdByAgent;
            if (!createdByAgent) return false;
            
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
          } else {
            console.log(`⚠️ Strategy 5 (LAST RESORT): Found 0 matching clients`);
            // Log sample users to see what we have
            const sampleUsers = allUsers.filter((u: any) => u.role === 'user').slice(0, 5);
            console.log('🔍 Strategy 5: Sample users with role "user":', 
              sampleUsers.map((u: any) => ({
                _id: u._id,
                name: u.name,
                email: u.email,
                createdByAgent: u.createdByAgent?.toString(),
                createdByAgentType: typeof u.createdByAgent,
                hasCreatedByAgent: !!u.createdByAgent
              }))
            );
          }
        } catch (lastResortError: any) {
          console.log('⚠️ Strategy 5 (LAST RESORT) query failed:', lastResortError.message);
        }
      }
      
      
    } catch (error: any) {
      console.error('❌ Error fetching clients:', error);
      console.error('❌ Error stack:', error.stack);
      // Fallback to empty array
      clients = [];
    }

    console.log(`✅ Final result: Found ${clients.length} clients for agent ${agentIdString}`);

    // Format clients data
    const formattedClients = clients.map(client => {
      const clientDoc = client as any; // Type assertion for timestamps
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
  } catch (error: any) {
    console.error('Get agent clients error:', error);
    res.status(500).json({ success: false, message: 'Server error while fetching clients' });
  }
};

// Get clients by agent ID (for admin)
export const getClientsByAgentId = async (req: Request, res: Response) => {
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
        ? new mongoose.Types.ObjectId(agentId) 
        : agentId;
    } catch (error: any) {
      console.log('⚠️ Could not convert agentId to ObjectId, will use string format only:', error.message);
      agentObjectId = null;
    }

    console.log('🔍 Admin fetching clients for agent:', {
      agentId,
      agentIdString,
      agentObjectId: agentObjectId?.toString()
    });

    // Get all users created by this agent
    let clients: any[] = [];

    try {
      // Strategy 0: Query all users with createdByAgent and filter in memory (MOST RELIABLE)
      const allUsersWithAgent = await User.find({ 
        createdByAgent: { $exists: true, $ne: null },
        deletedAt: null
      }).select('-password').sort({ createdAt: -1 }).lean();
      
      const usersWithRole = allUsersWithAgent.filter((u: any) => u.role === 'user');
      
      // Filter in memory to match agentId in any format
      const matchedClients = usersWithRole.filter((user: any) => {
        const createdByAgent = user.createdByAgent;
        if (!createdByAgent) return false;
        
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
          clients = await User.find({ 
            createdByAgent: agentIdString,
            role: 'user',
            deletedAt: null
          }).select('-password').sort({ createdAt: -1 });
        } catch (error: any) {
          console.log('⚠️ Fallback query failed:', error.message);
        }
      }
      
      if (clients.length === 0 && agentObjectId) {
        try {
          clients = await User.find({ 
            createdByAgent: agentObjectId,
            role: 'user',
            deletedAt: null
          }).select('-password').sort({ createdAt: -1 });
        } catch (error: any) {
          console.log('⚠️ ObjectId query failed:', error.message);
        }
      }
    } catch (error: any) {
      console.error('❌ Error fetching clients:', error);
      clients = [];
    }

    console.log(`✅ Admin found ${clients.length} clients for agent ${agentIdString}`);

    // Format clients data
    const formattedClients = clients.map(client => {
      const clientDoc = client as any;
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
  } catch (error: any) {
    console.error('Get clients by agent ID error:', error);
    res.status(500).json({ success: false, message: 'Server error while fetching clients' });
  }
};

// Create client user account (for agent)
export const createClientAccount = async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const agentId = user?.userId || user?.id || (user as any)?._id;
    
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
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ 
        success: false, 
        message: 'User with this email already exists. Cannot create account for existing user.' 
      });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Convert agentId to string for Cosmos DB compatibility
    // Store as string to ensure compatibility with both MongoDB and Cosmos DB
    const agentIdString = agentId.toString();
    let agentObjectId;
    try {
      agentObjectId = typeof agentId === 'string' 
        ? new mongoose.Types.ObjectId(agentId) 
        : agentId;
    } catch (error) {
      agentObjectId = agentId;
    }

    console.log('👤 Creating client account for agent:', {
      agentId,
      agentIdString,
      agentObjectId: agentObjectId?.toString(),
      userObject: { userId: user?.userId, id: user?.id, _id: user?._id },
      clientEmail: email
    });

    // Create new user account for client
    // Store createdByAgent as string for Cosmos DB compatibility, but also support ObjectId
    const clientUser = new User({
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

    await clientUser.save();

    // Mongoose typing: in this project, Document._id is inferred as unknown in some places.
    // Normalize it once so the rest of this function is type-safe for tsc.
    const clientUserId = (clientUser as any)._id;

    // Optional: append to Google Sheet via webhook (do not block response if it fails)
    appendClientToGoogleSheet({
      agentId: agentIdString,
      clientId: clientUserId?.toString?.() ?? String(clientUserId),
      name: clientUser.name,
      email: clientUser.email,
      phone: clientUser.phone || '',
      visaType: (clientUser as any).visaType || '',
      createdAt: (clientUser as any).createdAt ? new Date((clientUser as any).createdAt).toISOString() : new Date().toISOString(),
    }).catch(() => {});
    
    // Verify the client was saved with correct createdByAgent
    const savedClientRaw = await User.findById(clientUserId)
      .select('createdByAgent name email role')
      .lean();

    const savedClient = savedClientRaw as any;

    console.log('✅ Client saved with createdByAgent:', {
      clientId: savedClient?._id,
      createdByAgent: savedClient?.createdByAgent,
      createdByAgentType: typeof savedClient?.createdByAgent,
      createdByAgentString: savedClient?.createdByAgent?.toString?.(),
      name: savedClient?.name,
      email: savedClient?.email,
      role: savedClient?.role,
      agentIdUsed: agentIdString,
      agentIdOriginal: agentId,
      matchesAgentId: savedClient?.createdByAgent?.toString?.() === agentIdString
    });
    
    // Also verify we can query it back immediately
    try {
      const verifyQuery = await User.find({
        createdByAgent: agentIdString,
        role: 'user',
        _id: clientUserId
      }).select('_id name email createdByAgent').lean();
      console.log(`🔍 Verification query found ${verifyQuery.length} client(s) immediately after save`);
      if (verifyQuery.length === 0) {
        console.warn('⚠️ WARNING: Client was saved but cannot be queried back immediately!');
        console.warn('⚠️ This suggests a format mismatch or indexing delay');
      }
    } catch (verifyError: any) {
      console.error('⚠️ Verification query failed:', verifyError.message);
    }

    const clientUserDoc = clientUser as any; // Type assertion for timestamps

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
  } catch (error: any) {
    console.error('Create client account error:', error);
    res.status(500).json({ success: false, message: 'Server error while creating client account' });
  }
};

// Remove client from agent's dashboard
export const removeClient = async (req: Request, res: Response) => {
  try {
    // Get agent ID from authenticated user (handle both id and userId)
    const user = (req as any).user;
    if (!user) {
      return res.status(401).json({ 
        success: false, 
        message: 'Unauthorized - User not found' 
      });
    }

    // Try both id and userId (different JWT tokens might use different field names)
    const agentId = user.userId || user.id || (user as any)._id;
    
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
    if (!clientId || !mongoose.Types.ObjectId.isValid(clientId)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid client ID format' 
      });
    }

    // Validate agentId format
    if (!mongoose.Types.ObjectId.isValid(agentId)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid agent ID format' 
      });
    }

    // Convert IDs to ObjectId
    const agentObjectId = new mongoose.Types.ObjectId(agentId);
    const clientObjectId = new mongoose.Types.ObjectId(clientId);

    // Find the client and verify it was created by this agent
    const client = await User.findById(clientObjectId);
    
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
    await User.updateOne(
      { _id: clientObjectId },
      { $unset: { createdByAgent: "" } }
    );

    console.log(`✅ Client ${clientId} removed from agent ${agentId} dashboard`);

    res.json({
      success: true,
      message: 'Client removed from your dashboard successfully'
    });
  } catch (error: any) {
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
};

// Update client status
export const updateClientStatus = async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const agentId = user?.userId || user?.id || (user as any)?._id;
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
    if (!clientId || !mongoose.Types.ObjectId.isValid(clientId)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid client ID format' 
      });
    }

    // Convert IDs to ObjectId
    const agentObjectId = new mongoose.Types.ObjectId(agentId);
    const clientObjectId = new mongoose.Types.ObjectId(clientId);

    // Find the client and verify it was created by this agent
    const client = await User.findById(clientObjectId);
    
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
    await User.updateOne(
      { _id: clientObjectId },
      { $set: { clientStatus: status } }
    );

    console.log(`✅ Client ${clientId} status updated to ${status} by agent ${agentId}`);

    res.json({
      success: true,
      message: 'Client status updated successfully'
    });
  } catch (error: any) {
    console.error('❌ Update client status error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error while updating client status',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

interface AuthedRequest extends Request {
  user?: any;
}

export const getAgentPropertyRequests = async (req: AuthedRequest, res: Response) => {
  try {
    const agentId = req.user?.userId || req.user?.id || req.user?._id;
    const agentEmail = req.user?.email?.toLowerCase();

    if (!agentId && !agentEmail) {
      return res.status(401).json({
        success: false,
        message: 'Agent authentication required'
      });
    }

    const agentIdString = agentId?.toString();

    const agentClients = await User.find({ createdByAgent: agentIdString }).select('_id email').lean();
    const clientIds = agentClients.map(client => client._id?.toString()).filter(Boolean);
    const clientEmails = agentClients.map(client => client.email?.toLowerCase()).filter(Boolean);

    const propertyRequestFilters: any[] = [];
    if (clientEmails.length) {
      propertyRequestFilters.push({ customerEmail: { $in: clientEmails } });
    }
    if (agentIdString) {
      propertyRequestFilters.push({ assignedAgent: agentIdString });
    }

    const propertyRequests = propertyRequestFilters.length
      ? await PropertyRequest.find({ $or: propertyRequestFilters })
          .sort({ createdAt: -1 })
          .populate('assignedAgent', 'name email')
      : [];

    const homepageFilters: any[] = [];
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
      ? await HomepagePropertyRequest.find({ $or: homepageFilters })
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
  } catch (error: any) {
    console.error('getAgentPropertyRequests error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch agent property requests',
      error: error.message
    });
  }
};

export const deleteAgentPropertyRequest = async (req: AuthedRequest, res: Response) => {
  try {
    const agentId = req.user?.userId || req.user?.id || req.user?._id;
    if (!agentId) {
      return res.status(401).json({
        success: false,
        message: 'Agent authentication required'
      });
    }

    const agentIdString = agentId.toString();
    const { requestId } = req.params;

    const agentClients = await User.find({ createdByAgent: agentIdString }).select('_id email').lean();
    const clientIds = agentClients.map(client => client._id?.toString()).filter(Boolean);
    const clientEmails = agentClients.map(client => client.email?.toLowerCase()).filter(Boolean);

    const propertyRequest = await PropertyRequest.findById(requestId);
    if (propertyRequest) {
      const assignedAgentId = (propertyRequest.assignedAgent as any)?.toString();
      const createdByAgentId = (propertyRequest as any)?.createdByAgent?.toString();
      const customerEmail = propertyRequest.customerEmail?.toLowerCase();

      const isAuthorized =
        assignedAgentId === agentIdString ||
        createdByAgentId === agentIdString ||
        (customerEmail && clientEmails.includes(customerEmail));

      if (!isAuthorized) {
        return res.status(403).json({
          success: false,
          message: 'You are not authorized to delete this property request'
        });
      }

      await propertyRequest.deleteOne();
      return res.json({
        success: true,
        message: 'Property request removed successfully',
        data: {
          type: 'regular',
          requestId
        }
      });
    }

    const homepageRequest = await HomepagePropertyRequest.findById(requestId).lean();
    if (homepageRequest) {
      const assignedAgentId = (homepageRequest.assignedAgent as any)?.toString();
      const createdByAgentId = (homepageRequest as any)?.createdByAgent?.toString();
      const createdById = (homepageRequest as any)?.createdBy?.toString();
      const customerId = homepageRequest.customerId?.toString();
      const customerUserId = homepageRequest.customerUserId?.toString();
      const customerEmail = homepageRequest.customerEmail?.toLowerCase();

      const isAuthorized =
        assignedAgentId === agentIdString ||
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

      await HomepagePropertyRequest.findByIdAndDelete(requestId);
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
  } catch (error: any) {
    console.error('deleteAgentPropertyRequest error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to remove property request',
      error: error.message
    });
  }
};
