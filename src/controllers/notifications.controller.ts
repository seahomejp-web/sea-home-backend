import { Request, Response } from 'express';
import mongoose from 'mongoose';
import Notification from '../models/notification.model';

interface AuthedRequest extends Request {
  user?: any;
}

const getPagination = (page: number = 1, limit: number = 10) => {
  const skip = (page - 1) * limit;
  return { page, limit, skip };
};

// Get Notifications
export const getNotifications = async (req: AuthedRequest, res: Response) => {
  try {
    // If DB is down / auth to Cosmos failed, fail fast (prevents buffering timeouts)
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        success: false,
        message: 'Database connection unavailable. Please try again later.',
      });
    }

    const userObj = req.user;
    const userId = userObj?.id || userObj?.userId || userObj?._id;
    
    console.log('🔍 getNotifications called:', {
      userId,
      userObject: userObj,
      hasUser: !!userObj,
      userObjectKeys: userObj ? Object.keys(userObj) : []
    });
    
    if (!userId) {
      console.warn('⚠️ No user ID found in request');
      return res.status(401).json({ 
        success: false,
        message: 'User not authenticated' 
      });
    }

    // Convert userId to string if it's an ObjectId
    const userIdString = userId.toString ? userId.toString() : String(userId);
    
    console.log(`🔍 Looking up notifications for user ID: ${userIdString}`);

    const { page = 1, limit = 10, type, status, priority } = req.query;
    const { skip } = getPagination(Number(page), Number(limit));

    const filter: any = { userId: userIdString };
    if (type) filter.type = type;
    if (status) filter.status = status;
    if (priority) filter.priority = priority;

    const notifications = await Notification.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit))
      .lean()
      .exec();

    const total = await Notification.countDocuments(filter);

    console.log(`✅ Found ${notifications.length} notifications for user ${userIdString}`);

    res.json({
      success: true,
      data: notifications || [],
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total: total || 0,
        pages: Math.ceil((total || 0) / Number(limit))
      }
    });
  } catch (err: any) {
    console.error('❌ getNotifications error:', err);
    console.error('❌ Error message:', err.message);
    console.error('❌ Error stack:', err.stack);
    console.error('❌ Error name:', err.name);
    
    // Check if it's a MongoDB connection error
    if (err.name === 'MongoServerError' || err.message?.includes('Mongo')) {
      console.error('❌ MongoDB connection error detected');
      return res.status(500).json({ 
        success: false,
        message: 'Database connection error. Please try again later.',
        error: 'Database error'
      });
    }
    
    // Return empty array instead of failing completely
    res.json({
      success: true,
      data: [],
      pagination: {
        page: Number(req.query.page) || 1,
        limit: Number(req.query.limit) || 10,
        total: 0,
        pages: 0
      },
      message: 'No notifications found or error occurred'
    });
  }
};

// Get Notification by ID
export const getNotificationById = async (req: AuthedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const notification = await Notification.findOne({
      _id: id,
      userId: req.user?.id
    });

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found'
      });
    }

    res.json({
      success: true,
      data: notification
    });
  } catch (err: any) {
    console.error('getNotificationById error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch notification',
      error: err.message 
    });
  }
};

// Mark Notification as Read
export const markAsRead = async (req: AuthedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const notification = await Notification.findOneAndUpdate(
      {
        _id: id,
        userId: req.user?.id
      },
      {
        status: 'read',
        readAt: new Date()
      },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found'
      });
    }

    res.json({
      success: true,
      data: notification,
      message: 'Notification marked as read'
    });
  } catch (err: any) {
    console.error('markAsRead error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to mark notification as read',
      error: err.message 
    });
  }
};

// Mark All Notifications as Read
export const markAllAsRead = async (req: AuthedRequest, res: Response) => {
  try {
    const result = await Notification.updateMany(
      {
        userId: req.user?.id,
        status: 'unread'
      },
      {
        status: 'read',
        readAt: new Date()
      }
    );

    res.json({
      success: true,
      message: `${result.modifiedCount} notifications marked as read`,
      data: { modifiedCount: result.modifiedCount }
    });
  } catch (err: any) {
    console.error('markAllAsRead error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to mark notifications as read',
      error: err.message 
    });
  }
};

// Delete Notification
export const deleteNotification = async (req: AuthedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const notification = await Notification.findOneAndDelete({
      _id: id,
      userId: req.user?.id
    });

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found'
      });
    }

    res.json({
      success: true,
      message: 'Notification deleted successfully'
    });
  } catch (err: any) {
    console.error('deleteNotification error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to delete notification',
      error: err.message 
    });
  }
};

// Get Notification Stats (Admin)
export const getNotificationStats = async (req: AuthedRequest, res: Response) => {
  try {
    const stats = await Notification.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    const typeStats = await Notification.aggregate([
      {
        $group: {
          _id: '$type',
          count: { $sum: 1 }
        }
      }
    ]);

    const priorityStats = await Notification.aggregate([
      {
        $group: {
          _id: '$priority',
          count: { $sum: 1 }
        }
      }
    ]);

    const totalNotifications = await Notification.countDocuments();
    const unreadNotifications = await Notification.countDocuments({ status: 'unread' });
    const readNotifications = await Notification.countDocuments({ status: 'read' });

    res.json({
      success: true,
      data: {
        total: totalNotifications,
        unread: unreadNotifications,
        read: readNotifications,
        statusBreakdown: stats,
        typeBreakdown: typeStats,
        priorityBreakdown: priorityStats
      }
    });
  } catch (err: any) {
    console.error('getNotificationStats error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch notification stats',
      error: err.message 
    });
  }
};
