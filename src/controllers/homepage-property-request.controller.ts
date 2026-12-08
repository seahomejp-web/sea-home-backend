import { Request, Response } from 'express';
import mongoose, { Types } from 'mongoose';
import jwt from 'jsonwebtoken';
import HomepagePropertyRequest from '../models/homepage-property-request.model';
import User from '../models/user.model';
import Notification from '../models/notification.model';
import { getSocketIO } from '../utils/socket';
import config from '../config/environment.config';

interface AuthedRequest extends Request {
  user?: any;
}

// Create a new homepage property request
export const createHomepagePropertyRequest = async (req: AuthedRequest, res: Response) => {
  try {
    console.log('📥 Received request body:', req.body);
    
    const {
      customerId,
      customerUserId,
      customerName,
      customerEmail,
      rentBudget,
      initialCost,
      residents,
      moveInDate,
      layout,
      japaneseLevel,
      visaType,
      city,
      stationName,
      numberOfPersons,
      hasChildrenUnder10,
      additionalNotes,
      countryCode,
      phoneNumber,
      whatsappAvailable
    } = req.body;

    // Validate required fields
    const requiredFields = [
      'customerName',
      'customerEmail',
      'rentBudget',
      'initialCost',
      'residents',
      'moveInDate'
    ];

    const missingFields = requiredFields.filter(field => !req.body[field]);
    if (missingFields.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Missing required fields: ${missingFields.join(', ')}`
      });
    }

    // Validate conditional fields
    if ((residents === 'family' || residents === 'friends') && !numberOfPersons) {
      return res.status(400).json({
        success: false,
        message: 'Number of persons is required for family or friends'
      });
    }

    if (residents === 'family' && !hasChildrenUnder10) {
      return res.status(400).json({
        success: false,
        message: 'Children under 10 information is required for family'
      });
    }

    // Create the property request
    const requestData: any = {
      customerId: customerId || 'anonymous',
      customerName: customerName || 'Anonymous User',
      customerEmail: customerEmail || 'anonymous@seahome.net',
      requestDate: new Date(),
      rentBudget,
      initialCost,
      residents,
      moveInDate,
      layout: layout || '',
      japaneseLevel: japaneseLevel || '',
      visaType: visaType || '',
      city: city || '',
      stationName: stationName || '',
      hasChildrenUnder10: hasChildrenUnder10 === 'yes' || hasChildrenUnder10 === true ? 'yes' : 'no',
      additionalNotes: additionalNotes || '',
      countryCode: countryCode || '',
      phoneNumber: phoneNumber || '',
      whatsappAvailable: whatsappAvailable || false,
      source: 'homepage'
    };
    
    // Only set numberOfPersons if residents is family or friends
    if ((residents === 'family' || residents === 'friends') && numberOfPersons) {
      requestData.numberOfPersons = numberOfPersons;
    }
    
    // Include customerUserId if provided (for agent-submitted requests)
    if (customerUserId && customerUserId.trim() !== '') {
      requestData.customerUserId = customerUserId.trim();
      console.log('🤵 Agent-submitted request detected. customerUserId:', requestData.customerUserId);
      
      // Try to get agent info from authenticated user first
      let agentId: string | null = null;
      let agentEmail: string | null = null;
      
      // Check if request has authenticated user (from middleware)
      const user = (req as AuthedRequest).user;
      if (user && user.role === 'agent') {
        agentId = user.userId || user.id || user._id?.toString();
        agentEmail = user.email;
        console.log('👤 Agent authenticated via middleware. Agent ID:', agentId);
      } else {
        // Try to extract from auth token if present
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
          try {
            const token = authHeader.substring(7);
            const decoded = jwt.verify(token, config.JWT_SECRET) as any;
            if (decoded && decoded.role === 'agent') {
              const agent = await User.findById(decoded.id);
              if (agent && agent.role === 'agent') {
                agentId = (agent._id as mongoose.Types.ObjectId).toString();
                agentEmail = agent.email;
                console.log('👤 Agent authenticated via token. Agent ID:', agentId);
              }
            }
          } catch (tokenError) {
            console.log('⚠️ Could not decode token');
          }
        }
      }
      
      // If we have agent info, set it
      if (agentId) {
        requestData.createdByAgent = new mongoose.Types.ObjectId(agentId);
        requestData.createdBy = agentId;
        if (agentEmail) {
          requestData.createdByEmail = agentEmail;
        }
      } else {
        // Fallback: Try to find agent from customerUserId (the client's createdByAgent)
        try {
          const client = await User.findById(customerUserId);
          if (client && client.createdByAgent) {
            requestData.createdByAgent = client.createdByAgent;
            const agent = await User.findById(client.createdByAgent);
            if (agent) {
              requestData.createdBy = (agent._id as mongoose.Types.ObjectId).toString();
              requestData.createdByEmail = agent.email;
              console.log('👤 Found agent from client. Agent ID:', agent._id);
            }
          }
        } catch (error) {
          console.log('⚠️ Could not find agent from customerUserId');
        }
      }
    }
    
    console.log('📋 Creating property request with data:', requestData);
    
    const propertyRequest = await HomepagePropertyRequest.create(requestData);

    // Create notifications for all admin users
    try {
      const adminUsers = await User.find({ role: 'admin' });
      const notificationPromises = adminUsers.map(admin => 
        Notification.create({
          userId: admin._id,
          title: 'New Property Request',
          message: `${propertyRequest.customerName || 'A user'} submitted a new property request${propertyRequest.city ? ` in ${propertyRequest.city}` : ''}`,
          type: 'property_request',
          category: 'property_request',
          priority: 'medium',
          status: 'unread',
          relatedRequestId: propertyRequest._id as Types.ObjectId,
          metadata: {
            requestId: String(propertyRequest._id),
            customerName: propertyRequest.customerName,
            city: propertyRequest.city,
            stationName: propertyRequest.stationName,
            rentBudget: propertyRequest.rentBudget,
            source: 'homepage'
          }
        })
      );
      await Promise.all(notificationPromises);
      console.log(`✅ Created ${adminUsers.length} notifications for admins`);
    } catch (notifError) {
      console.error('⚠️ Error creating notifications:', notifError);
      // Don't fail the request if notification creation fails
    }

    // Emit real-time Socket.IO notification
    try {
      const io = getSocketIO();
      io.to('role_admin').emit('notification', {
        type: 'property_request_created',
        requestId: propertyRequest._id,
        customerName: propertyRequest.customerName,
        city: propertyRequest.city,
        message: `New property request from ${propertyRequest.customerName || 'User'}${propertyRequest.city ? ` in ${propertyRequest.city}` : ''}`,
        timestamp: new Date().toISOString()
      });
      console.log('✅ Emitted Socket.IO notification for property request');
    } catch (socketError) {
      console.error('⚠️ Error emitting Socket.IO notification:', socketError);
      // Don't fail the request if Socket.IO fails
    }

    res.status(201).json({
      success: true,
      message: 'Property request submitted successfully',
      data: propertyRequest
    });
  } catch (error: any) {
    console.error('createHomepagePropertyRequest error:', error);
    console.error('Error details:', {
      message: error.message,
      stack: error.stack,
      name: error.name
    });
    res.status(500).json({
      success: false,
      message: 'Failed to submit property request',
      error: error.message
    });
  }
};

// Get homepage property requests for a specific user
export const getUserHomepagePropertyRequests = async (req: AuthedRequest, res: Response) => {
  try {
    // Handle different token formats (id, userId, _id)
    const userId = req.user?.id || req.user?.userId || req.user?._id;
    
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'User not authenticated'
      });
    }

    // Get user's email from database to ensure we filter correctly
    const user = await User.findById(userId);
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Filter by both customerId and customerEmail to ensure we only get this user's requests
    const filter: any = {
      $or: [
        { customerId: userId },
        { customerUserId: userId },
        { customerEmail: user.email }
      ]
    };

    console.log('🔍 Searching for homepage property requests with filter:', {
      userId: userId.toString(),
      userEmail: user.email,
      filter
    });

    const propertyRequests = await HomepagePropertyRequest.find(filter)
      .sort({ createdAt: -1 })
      .populate('assignedAgent', 'name email')
      .populate('assignedCompany', 'name');

    console.log(`✅ Found ${propertyRequests.length} homepage property requests for user ${userId.toString()}`);

    res.json({
      success: true,
      data: propertyRequests
    });
  } catch (error: any) {
    console.error('getUserHomepagePropertyRequests error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch user property requests',
      error: error.message
    });
  }
};

// Get all homepage property requests (Admin only)
export const getAllHomepagePropertyRequests = async (req: AuthedRequest, res: Response) => {
  try {
    const { page = 1, limit, status, city, source } = req.query;
    // Default was 10 which caused the admin UI to only ever show 10.
    // Allow higher limits but clamp to protect the DB.
    const limitNumRaw = typeof limit === 'undefined' ? 1000 : Number(limit);
    const limitNum = Number.isFinite(limitNumRaw) ? Math.min(Math.max(1, limitNumRaw), 5000) : 1000;
    const skip = (Number(page) - 1) * limitNum;

    const filter: any = {};
    if (status) filter.status = status;
    if (city) filter.city = new RegExp(city as string, 'i');
    if (source) filter.source = source;

    const propertyRequests = await HomepagePropertyRequest.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .populate('assignedAgent', 'name email')
      .populate('createdByAgent', 'name email')
      .populate('assignedCompany', 'name');

    const total = await HomepagePropertyRequest.countDocuments(filter);

    res.json({
      success: true,
      data: propertyRequests,
      pagination: {
        page: Number(page),
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum)
      }
    });
  } catch (error: any) {
    console.error('getAllHomepagePropertyRequests error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch property requests',
      error: error.message
    });
  }
};

// Get homepage property request by ID
export const getHomepagePropertyRequestById = async (req: AuthedRequest, res: Response) => {
  try {
    const { id } = req.params;

    const propertyRequest = await HomepagePropertyRequest.findById(id)
      .populate('assignedAgent', 'name email')
      .populate('assignedCompany', 'name');

    if (!propertyRequest) {
      return res.status(404).json({
        success: false,
        message: 'Property request not found'
      });
    }

    res.json({
      success: true,
      data: propertyRequest
    });
  } catch (error: any) {
    console.error('getHomepagePropertyRequestById error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch property request',
      error: error.message
    });
  }
};

// Update homepage property request (Admin only)
export const updateHomepagePropertyRequest = async (req: AuthedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    // Don't allow updating certain fields
    delete updateData.customerId;
    delete updateData.customerName;
    delete updateData.customerEmail;
    delete updateData.requestDate;
    delete updateData.source;

    const propertyRequest = await HomepagePropertyRequest.findByIdAndUpdate(
      id,
      updateData,
      { new: true, runValidators: true }
    ).populate('assignedAgent', 'name email')
     .populate('assignedCompany', 'name');

    if (!propertyRequest) {
      return res.status(404).json({
        success: false,
        message: 'Property request not found'
      });
    }

    res.json({
      success: true,
      message: 'Property request updated successfully',
      data: propertyRequest
    });
  } catch (error: any) {
    console.error('updateHomepagePropertyRequest error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to update property request',
      error: error.message
    });
  }
};

// Delete user's own homepage property request
export const deleteUserHomepagePropertyRequest = async (req: AuthedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id || req.user?.userId || req.user?._id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'User not authenticated'
      });
    }

    // Get user's email from database to ensure we verify ownership correctly
    const user = await User.findById(userId);
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Find the property request
    const propertyRequest = await HomepagePropertyRequest.findById(id);

    if (!propertyRequest) {
      return res.status(404).json({
        success: false,
        message: 'Property request not found'
      });
    }

    // Verify that the user owns this request
    const isOwner = 
      propertyRequest.customerId?.toString() === userId.toString() ||
      propertyRequest.customerUserId?.toString() === userId.toString() ||
      propertyRequest.customerEmail?.toLowerCase() === user.email?.toLowerCase();

    if (!isOwner) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to delete this property request'
      });
    }

    // Delete the property request
    await HomepagePropertyRequest.findByIdAndDelete(id);

    res.json({
      success: true,
      message: 'Property request deleted successfully'
    });
  } catch (error: any) {
    console.error('deleteUserHomepagePropertyRequest error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to delete property request',
      error: error.message
    });
  }
};

// Delete homepage property request (Admin only)
export const deleteHomepagePropertyRequest = async (req: AuthedRequest, res: Response) => {
  try {
    const { id } = req.params;

    const propertyRequest = await HomepagePropertyRequest.findByIdAndDelete(id);

    if (!propertyRequest) {
      return res.status(404).json({
        success: false,
        message: 'Property request not found'
      });
    }

    res.json({
      success: true,
      message: 'Property request deleted successfully'
    });
  } catch (error: any) {
    console.error('deleteHomepagePropertyRequest error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to delete property request',
      error: error.message
    });
  }
};

// Get homepage property request stats (Admin only)
export const getHomepagePropertyRequestStats = async (req: AuthedRequest, res: Response) => {
  try {
    const totalRequests = await HomepagePropertyRequest.countDocuments();
    const pendingRequests = await HomepagePropertyRequest.countDocuments({ status: 'pending' });
    const assignedRequests = await HomepagePropertyRequest.countDocuments({ status: 'assigned' });
    const inProgressRequests = await HomepagePropertyRequest.countDocuments({ status: 'in_progress' });
    const completedRequests = await HomepagePropertyRequest.countDocuments({ status: 'completed' });

    // Get requests by city
    const cityStats = await HomepagePropertyRequest.aggregate([
      {
        $group: {
          _id: '$city',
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

    // Get requests by residents type
    const residentsStats = await HomepagePropertyRequest.aggregate([
      {
        $group: {
          _id: '$residents',
          count: { $sum: 1 }
        }
      },
      {
        $sort: { count: -1 }
      }
    ]);

    // Get recent requests (last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const recentRequests = await HomepagePropertyRequest.countDocuments({
      createdAt: { $gte: sevenDaysAgo }
    });

    res.json({
      success: true,
      data: {
        total: totalRequests,
        pending: pendingRequests,
        assigned: assignedRequests,
        inProgress: inProgressRequests,
        completed: completedRequests,
        recent: recentRequests,
        cityBreakdown: cityStats,
        residentsBreakdown: residentsStats
      }
    });
  } catch (error: any) {
    console.error('getHomepagePropertyRequestStats error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch property request stats',
      error: error.message
    });
  }
};

