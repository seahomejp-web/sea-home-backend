import { Request, Response } from 'express';
import mongoose, { Types } from 'mongoose';
import PropertyRequest from '../models/property-request.model';
import User from '../models/user.model';
import Company from '../models/company.model';
import Notification from '../models/notification.model';
import { getSocketIO } from '../utils/socket';

interface AuthedRequest extends Request {
  user?: any;
}

const getPagination = (page: number = 1, limit: number = 10) => {
  const skip = (page - 1) * limit;
  return { page, limit, skip };
};

// Create Property Request (Public)
export const createPropertyRequest = async (req: Request, res: Response) => {
  try {
    const propertyRequest = await PropertyRequest.create(req.body);

    // Create notifications for all admin users
    try {
      const adminUsers = await User.find({ role: 'admin' });
      const notificationPromises = adminUsers.map(admin => 
        Notification.create({
          userId: admin._id,
          title: 'New Property Request',
          message: `${propertyRequest.customerName || 'A user'} submitted a new property request${propertyRequest.location?.city ? ` in ${propertyRequest.location.city}` : ''}`,
          type: 'property_request',
          category: 'property_request',
          priority: 'medium',
          status: 'unread',
          relatedRequestId: propertyRequest._id as Types.ObjectId,
          metadata: {
            requestId: String(propertyRequest._id),
            customerName: propertyRequest.customerName,
            propertyType: propertyRequest.propertyType,
            city: propertyRequest.location?.city,
            source: 'regular'
          }
        })
      );
      await Promise.all(notificationPromises);
      console.log(`✅ Created ${adminUsers.length} notifications for admins`);
    } catch (notifError) {
      console.error('⚠️ Error creating notifications:', notifError);
      // Don't fail the request if notification creation fails
    }

    // Real-time notifications
    try {
      const io = getSocketIO();
      const adminRoom = 'role_admin';
      
      io.to(adminRoom).emit('notification', {
        type: 'property_request_created',
        requestId: String(propertyRequest._id),
        customerName: propertyRequest.customerName,
        city: propertyRequest.location?.city,
        message: `New property request from ${propertyRequest.customerName || 'User'}${propertyRequest.location?.city ? ` in ${propertyRequest.location.city}` : ''}`,
        timestamp: new Date().toISOString()
      });
      console.log('✅ Emitted Socket.IO notification for property request');
    } catch (socketError) {
      console.error('⚠️ Error emitting Socket.IO notification:', socketError);
      // Don't fail the request if Socket.IO fails
    }

    res.status(201).json({
      success: true,
      data: propertyRequest,
      message: 'Property request created successfully'
    });
  } catch (err: any) {
    console.error('createPropertyRequest error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to create property request',
      error: err.message 
    });
  }
};

// Get All Property Requests (Admin)
export const getPropertyRequests = async (req: AuthedRequest, res: Response) => {
  try {
    const { page = 1, limit = 10, status, priority, assignedAgent } = req.query;
    const { skip } = getPagination(Number(page), Number(limit));

    const filter: any = {};
    if (status) filter.status = status;
    if (priority) filter.priority = priority;
    if (assignedAgent) filter.assignedAgent = assignedAgent;

    const propertyRequests = await PropertyRequest.find(filter)
      .populate('assignedAgent', 'name email')
      .populate('assignedCompany', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit));

    const total = await PropertyRequest.countDocuments(filter);

    res.json({
      success: true,
      data: propertyRequests,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit))
      }
    });
  } catch (err: any) {
    console.error('getPropertyRequests error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch property requests',
      error: err.message 
    });
  }
};

// Get Property Request by ID
export const getPropertyRequestById = async (req: AuthedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const propertyRequest = await PropertyRequest.findById(id)
      .populate('assignedAgent', 'name email')
      .populate('assignedCompany', 'name email');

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
  } catch (err: any) {
    console.error('getPropertyRequestById error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch property request',
      error: err.message 
    });
  }
};

// Update Property Request
export const updatePropertyRequest = async (req: AuthedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const propertyRequest = await PropertyRequest.findByIdAndUpdate(
      id,
      req.body,
      { new: true, runValidators: true }
    ).populate('assignedAgent', 'name email')
     .populate('assignedCompany', 'name email');

    if (!propertyRequest) {
      return res.status(404).json({
        success: false,
        message: 'Property request not found'
      });
    }

    res.json({
      success: true,
      data: propertyRequest,
      message: 'Property request updated successfully'
    });
  } catch (err: any) {
    console.error('updatePropertyRequest error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to update property request',
      error: err.message 
    });
  }
};

// Delete Property Request
export const deletePropertyRequest = async (req: AuthedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const propertyRequest = await PropertyRequest.findByIdAndDelete(id);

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
  } catch (err: any) {
    console.error('deletePropertyRequest error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to delete property request',
      error: err.message 
    });
  }
};

// Get Property Requests by User (by email and customerId)
export const getPropertyRequestsByUser = async (req: AuthedRequest, res: Response) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const { skip } = getPagination(Number(page), Number(limit));

    // Handle different token formats (id, userId, _id)
    const userId = req.user?.id || req.user?.userId || req.user?._id;
    
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'User not authenticated'
      });
    }

    // Get user's email and ID from the authenticated user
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
        { customerEmail: user.email }
      ]
    };

    console.log('🔍 Filtering property requests for user:', {
      userId: userId.toString(),
      userEmail: user.email,
      filter
    });

    const propertyRequests = await PropertyRequest.find(filter)
      .populate('assignedAgent', 'name email')
      .populate('assignedCompany', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit));

    const total = await PropertyRequest.countDocuments(filter);

    console.log(`✅ Found ${propertyRequests.length} property requests for user ${userId.toString()}`);

    res.json({
      success: true,
      data: propertyRequests,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit))
      }
    });
  } catch (err: any) {
    console.error('getPropertyRequestsByUser error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch user property requests',
      error: err.message 
    });
  }
};

// Get Property Request Stats
export const getPropertyRequestStats = async (req: AuthedRequest, res: Response) => {
  try {
    if (!req.user || (req.user.role !== 'admin' && req.user.role !== 'marketing')) {
      return res.status(403).json({ 
        success: false,
        message: 'Admin or Marketing access only' 
      });
    }

    const totalRequests = await PropertyRequest.countDocuments();
    const pendingRequests = await PropertyRequest.countDocuments({ status: 'pending' });
    const assignedRequests = await PropertyRequest.countDocuments({ status: 'assigned' });
    const completedRequests = await PropertyRequest.countDocuments({ status: 'completed' });

    // Get requests from last 30 days for monthly revenue calculation
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const monthlyRequests = await PropertyRequest.countDocuments({
      createdAt: { $gte: thirtyDaysAgo }
    });

    // Calculate monthly revenue (placeholder - adjust based on your revenue model)
    const monthlyRevenueYen = 0; // TODO: Calculate actual revenue from completed requests

    let stats: any[] = [];
    let priorityStats: any[] = [];
    
    try {
      stats = await PropertyRequest.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 }
          }
        }
      ]);
    } catch (aggError) {
      console.warn('⚠️ Error aggregating status stats:', aggError);
    }

    try {
      priorityStats = await PropertyRequest.aggregate([
        {
          $group: {
            _id: '$priority',
            count: { $sum: 1 }
          }
        }
      ]);
    } catch (aggError) {
      console.warn('⚠️ Error aggregating priority stats:', aggError);
    }

    res.json({
      success: true,
      data: {
        total: totalRequests,
        pending: pendingRequests,
        assigned: assignedRequests,
        completed: completedRequests,
        monthlyRequests,
        monthlyRevenueYen,
        statusBreakdown: stats,
        priorityBreakdown: priorityStats
      }
    });
  } catch (err: any) {
    console.error('getPropertyRequestStats error:', err.message || err);
    console.error('Error stack:', err.stack);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch property request stats',
      error: err.message 
    });
  }
};

// Assign Agent to Property Request
export const assignAgentToRequest = async (req: AuthedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { agentId } = req.body;

    const agent = await User.findById(agentId);
    if (!agent || agent.role !== 'agent') {
      return res.status(400).json({
        success: false,
        message: 'Invalid agent ID'
      });
    }

    const propertyRequest = await PropertyRequest.findByIdAndUpdate(
      id,
      { 
        assignedAgent: agentId,
        status: 'assigned'
      },
      { new: true, runValidators: true }
    ).populate('assignedAgent', 'name email')
     .populate('assignedCompany', 'name email');

    if (!propertyRequest) {
      return res.status(404).json({
        success: false,
        message: 'Property request not found'
      });
    }

    // Real-time notification to agent
    const io = getSocketIO();
    const agentRoom = `user_${agentId}`;
    
    io.to(agentRoom).emit('notification', {
      type: 'property_request_assigned',
      requestId: String(propertyRequest._id),
      message: `You have been assigned a new property request from ${propertyRequest.customerName}`
    });

    res.json({
      success: true,
      data: propertyRequest,
      message: 'Agent assigned successfully'
    });
  } catch (err: any) {
    console.error('assignAgentToRequest error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to assign agent',
      error: err.message 
    });
  }
};

// Update Request Status
export const updateRequestStatus = async (req: AuthedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const propertyRequest = await PropertyRequest.findByIdAndUpdate(
      id,
      { status },
      { new: true, runValidators: true }
    ).populate('assignedAgent', 'name email')
     .populate('assignedCompany', 'name email');

    if (!propertyRequest) {
      return res.status(404).json({
        success: false,
        message: 'Property request not found'
      });
    }

    res.json({
      success: true,
      data: propertyRequest,
      message: 'Status updated successfully'
    });
  } catch (err: any) {
    console.error('updateRequestStatus error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to update status',
      error: err.message 
    });
  }
};
