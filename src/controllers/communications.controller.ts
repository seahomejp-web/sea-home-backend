import { Request, Response } from 'express';
import mongoose from 'mongoose';
import Communication from '../models/communication.model';
import User from '../models/user.model';
import Company from '../models/company.model';
import { getSocketIO } from '../utils/socket';
import { uploadToAzure } from '../utils/uploadToAzure';

interface AuthedRequest extends Request {
  user?: any;
}

const getPagination = (page: number = 1, limit: number = 10) => {
  const skip = (page - 1) * limit;
  return { page, limit, skip };
};

// Send Communication
export const sendCommunication = async (req: AuthedRequest, res: Response) => {
  try {
    console.log('📧 sendCommunication called with:', {
      recipientId: req.body.recipientId,
      recipientType: req.body.recipientType,
      subject: req.body.subject,
      messageLength: req.body.message?.length,
      category: req.body.category,
      senderId: req.user?.id
    });

    const {
      recipientId,
      recipientType,
      subject,
      message,
      messageType = 'email',
      priority = 'medium',
      category = 'user_support',
      relatedRequestId,
      relatedPropertyId,
      attachments,
      tags
    } = req.body;

    // Ensure arrays are properly initialized
    const attachmentsArray = Array.isArray(attachments) ? attachments : [];
    const tagsArray = Array.isArray(tags) ? tags : [];

    // Validate required fields
    if (!recipientId) {
      return res.status(400).json({
        success: false,
        message: 'Recipient ID is required'
      });
    }

    if (!recipientType) {
      return res.status(400).json({
        success: false,
        message: 'Recipient type is required'
      });
    }

    if (!subject && subject !== '') {
      return res.status(400).json({
        success: false,
        message: 'Subject is required'
      });
    }

    if (!message || message.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Message is required'
      });
    }

    // Get sender info
    const sender = await User.findById(req.user?.id);
    if (!sender) {
      return res.status(404).json({
        success: false,
        message: 'Sender not found'
      });
    }

    // Validate recipientId is a valid ObjectId
    if (!mongoose.Types.ObjectId.isValid(recipientId)) {
      console.error('❌ Invalid recipientId format:', recipientId);
      return res.status(400).json({
        success: false,
        message: 'Invalid recipient ID format'
      });
    }

    // Get recipient info
    let recipient: any;
    if (recipientType === 'company') {
      recipient = await Company.findById(recipientId);
    } else {
      recipient = await User.findById(recipientId);
    }

    if (!recipient) {
      return res.status(404).json({
        success: false,
        message: 'Recipient not found'
      });
    }

    // Determine sender type
    let senderType = 'user';
    if (sender.role === 'admin' || sender.role === 'agent') {
      senderType = 'admin';
    } else if (sender.role === 'company') {
      senderType = 'company';
    }

    // Get sender email (prefer seahomeEmail if available, fallback to email)
    let senderEmail = sender.seahomeEmail || sender.email;
    if (!senderEmail || typeof senderEmail !== 'string') {
      senderEmail = sender.email || `${sender.name?.toLowerCase().replace(/\s+/g, '.') || 'user'}@seahomenet.com`;
    }
    senderEmail = senderEmail.toLowerCase().trim();
    
    // Get recipient email (prefer seahomeEmail if available, but companies don't have seahomeEmail)
    let recipientEmail: string;
    if (recipientType === 'company') {
      recipientEmail = recipient.email;
      if (!recipientEmail || typeof recipientEmail !== 'string') {
        recipientEmail = `${recipient.name?.toLowerCase().replace(/\s+/g, '.') || 'company'}@seahomenet.com`;
      }
    } else {
      recipientEmail = recipient.seahomeEmail || recipient.email;
      if (!recipientEmail || typeof recipientEmail !== 'string') {
        recipientEmail = recipient.email || `${recipient.name?.toLowerCase().replace(/\s+/g, '.') || 'user'}@seahomenet.com`;
      }
    }
    recipientEmail = recipientEmail.toLowerCase().trim();

    // Ensure ObjectIds are properly formatted
    const senderId = sender._id ? (typeof sender._id === 'string' ? sender._id : String(sender._id)) : null;
    const recipientIdObj = recipient._id ? (typeof recipient._id === 'string' ? recipient._id : String(recipient._id)) : null;

    if (!senderId || !recipientIdObj) {
      return res.status(400).json({
        success: false,
        message: 'Invalid sender or recipient ID'
      });
    }

    // Prepare communication data
    const communicationData: any = {
      senderId: senderId,
      senderType: senderType as 'admin' | 'user' | 'company',
      senderName: (sender.name || sender.email || 'Unknown').trim(),
      senderEmail: senderEmail,
      recipientId: recipientIdObj,
      recipientType,
      recipientName: (recipient.name || recipient.email || 'Unknown').trim(),
      recipientEmail: recipientEmail,
      subject: (subject || 'No Subject').trim(),
      message: message.trim(),
      messageType,
      priority,
      category: category || 'user_support',
      status: 'sent',
      sentAt: new Date()
    };

    // Add optional fields only if they exist
    if (relatedRequestId && mongoose.Types.ObjectId.isValid(relatedRequestId)) {
      communicationData.relatedRequestId = relatedRequestId;
    }
    if (relatedPropertyId && mongoose.Types.ObjectId.isValid(relatedPropertyId)) {
      communicationData.relatedPropertyId = relatedPropertyId;
    }
    if (attachmentsArray.length > 0) {
      // Validate attachment structure
      const validAttachments = attachmentsArray.filter(att => 
        att && typeof att === 'object' && att.filename && att.path
      ).map(att => ({
        filename: String(att.filename || ''),
        path: String(att.path || ''),
        size: Number(att.size || 0),
        type: String(att.type || 'application/octet-stream')
      }));
      if (validAttachments.length > 0) {
        communicationData.attachments = validAttachments;
      }
    }
    if (tagsArray.length > 0) {
      const validTags = tagsArray.filter(tag => typeof tag === 'string');
      if (validTags.length > 0) {
        communicationData.tags = validTags;
      }
    }

    console.log('📧 Creating communication with data:', {
      senderId: communicationData.senderId,
      recipientId: communicationData.recipientId,
      subject: communicationData.subject,
      messageLength: communicationData.message.length,
      category: communicationData.category,
      senderEmail: communicationData.senderEmail,
      recipientEmail: communicationData.recipientEmail
    });

    let communication;
    try {
      // Validate all required fields before creating
      if (!communicationData.senderId || !communicationData.recipientId) {
        throw new Error('Sender ID and Recipient ID are required');
      }
      if (!communicationData.senderEmail || !communicationData.recipientEmail) {
        throw new Error('Sender email and Recipient email are required');
      }
      if (!communicationData.message || communicationData.message.trim() === '') {
        throw new Error('Message is required');
      }

      communication = await Communication.create(communicationData);
      console.log('✅ Communication created successfully:', communication._id);
    } catch (createError: any) {
      console.error('❌ Error creating communication:', createError);
      if (createError.errors) {
        console.error('❌ Validation errors:', JSON.stringify(createError.errors, null, 2));
      }
      if (createError.message) {
        console.error('❌ Error message:', createError.message);
      }
      console.error('❌ Communication data that failed:', JSON.stringify(communicationData, null, 2));
      
      // Return a more helpful error message
      return res.status(400).json({
        success: false,
        message: createError.message || 'Failed to create communication',
        error: process.env.NODE_ENV === 'development' ? createError.message : undefined
      });
    }

    // Real-time notification to recipient (optional, don't fail if Socket.IO is not available)
    try {
      const io = getSocketIO();
      const recipientRoom = `user_${recipientIdObj}`;
      
      // Emit notification event
      io.to(recipientRoom).emit('notification', {
        type: 'communication_received',
        communicationId: communication._id,
        message: `New ${messageType} from ${sender.name || sender.email}: ${subject}`,
        communication: {
          id: communication._id,
          from: sender.name || sender.email,
          fromEmail: senderEmail,
          subject: subject || 'No Subject',
          preview: message ? (message.length > 100 ? message.substring(0, 100) + '...' : message) : '',
          date: new Date().toISOString()
        }
      });
      
      // Also emit direct communication_received event for easier handling
      io.to(recipientRoom).emit('communication_received', {
        communicationId: communication._id,
        senderId: sender._id,
        senderName: sender.name || sender.email,
        senderEmail: senderEmail,
        subject: subject || 'No Subject',
        message: message,
        timestamp: new Date().toISOString()
      });
      
      console.log('✅ Socket notification sent to room:', recipientRoom);
    } catch (socketError: any) {
      console.warn('⚠️ Socket.IO not available, skipping notification:', socketError.message);
      // Don't fail the request if Socket.IO fails
    }

    res.status(201).json({
      success: true,
      data: communication,
      message: 'Communication sent successfully'
    });
  } catch (err: any) {
    console.error('sendCommunication error:', err);
    console.error('Error details:', {
      message: err.message,
      stack: err.stack,
      name: err.name,
      code: err.code
    });
    res.status(500).json({ 
      success: false,
      message: 'Failed to send communication',
      error: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
    });
  }
};

// Get My Communications (as sender or recipient)
export const getMyCommunications = async (req: AuthedRequest, res: Response) => {
  try {
    const { page = 1, limit = 10, category, status, priority } = req.query;
    const { skip } = getPagination(Number(page), Number(limit));

    const filter: any = {
      $or: [
        { senderId: req.user?.id },
        { recipientId: req.user?.id }
      ]
    };
    if (category) filter.category = category;
    if (status) filter.status = status;
    if (priority) filter.priority = priority;

    const communications = await Communication.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit));

    const total = await Communication.countDocuments(filter);

    res.json({
      success: true,
      data: communications,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit))
      }
    });
  } catch (err: any) {
    console.error('getMyCommunications error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch communications',
      error: err.message 
    });
  }
};

// Get All Communications (Admin)
export const getCommunications = async (req: AuthedRequest, res: Response) => {
  try {
    const { page = 1, limit = 10, category, status, priority, senderType, recipientType } = req.query;
    const { skip } = getPagination(Number(page), Number(limit));

    const filter: any = {};
    if (category) filter.category = category;
    if (status) filter.status = status;
    if (priority) filter.priority = priority;
    if (senderType) filter.senderType = senderType;
    if (recipientType) filter.recipientType = recipientType;

    const communications = await Communication.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit));

    const total = await Communication.countDocuments(filter);

    res.json({
      success: true,
      data: communications,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit))
      }
    });
  } catch (err: any) {
    console.error('getCommunications error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch communications',
      error: err.message 
    });
  }
};

// Get Communication by ID
export const getCommunicationById = async (req: AuthedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const communication = await Communication.findOne({
      _id: id,
      $or: [
        { senderId: req.user?.id },
        { recipientId: req.user?.id }
      ]
    });

    if (!communication) {
      return res.status(404).json({
        success: false,
        message: 'Communication not found'
      });
    }

    res.json({
      success: true,
      data: communication
    });
  } catch (err: any) {
    console.error('getCommunicationById error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch communication',
      error: err.message 
    });
  }
};

// Mark Communication as Read
export const markAsRead = async (req: AuthedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const communication = await Communication.findOneAndUpdate(
      {
        _id: id,
        recipientId: req.user?.id
      },
      {
        status: 'read',
        readAt: new Date()
      },
      { new: true }
    );

    if (!communication) {
      return res.status(404).json({
        success: false,
        message: 'Communication not found'
      });
    }

    res.json({
      success: true,
      data: communication,
      message: 'Communication marked as read'
    });
  } catch (err: any) {
    console.error('markAsRead error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to mark communication as read',
      error: err.message 
    });
  }
};

// Get Communication Stats
export const getCommunicationStats = async (req: AuthedRequest, res: Response) => {
  try {
    const stats = await Communication.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    const categoryStats = await Communication.aggregate([
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 }
        }
      }
    ]);

    const priorityStats = await Communication.aggregate([
      {
        $group: {
          _id: '$priority',
          count: { $sum: 1 }
        }
      }
    ]);

    const totalCommunications = await Communication.countDocuments();
    const sentCommunications = await Communication.countDocuments({ status: 'sent' });
    const readCommunications = await Communication.countDocuments({ status: 'read' });

    res.json({
      success: true,
      data: {
        total: totalCommunications,
        sent: sentCommunications,
        read: readCommunications,
        statusBreakdown: stats,
        categoryBreakdown: categoryStats,
        priorityBreakdown: priorityStats
      }
    });
  } catch (err: any) {
    console.error('getCommunicationStats error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch communication stats',
      error: err.message 
    });
  }
};

// Get Admin Communication Stats
export const getAdminCommunicationStats = async (req: AuthedRequest, res: Response) => {
  try {
    const today = new Date();
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const startOfWeek = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay());
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    const todayStats = await Communication.countDocuments({
      createdAt: { $gte: startOfDay }
    });

    const weekStats = await Communication.countDocuments({
      createdAt: { $gte: startOfWeek }
    });

    const monthStats = await Communication.countDocuments({
      createdAt: { $gte: startOfMonth }
    });

    const unreadCount = await Communication.countDocuments({
      status: 'sent'
    });

    res.json({
      success: true,
      data: {
        today: todayStats,
        thisWeek: weekStats,
        thisMonth: monthStats,
        unread: unreadCount
      }
    });
  } catch (err: any) {
    console.error('getAdminCommunicationStats error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch admin communication stats',
      error: err.message 
    });
  }
};

// Upload communication attachments
export const uploadCommunicationAttachments = async (req: AuthedRequest, res: Response) => {
  try {
    console.log('📎 uploadCommunicationAttachments called');
    
    if (!req.files || (Array.isArray(req.files) && req.files.length === 0)) {
      return res.status(400).json({
        success: false,
        message: 'No files uploaded'
      });
    }

    // Handle both array and single file cases
    let files: Express.Multer.File[] = [];
    if (Array.isArray(req.files)) {
      files = req.files;
    } else if (req.files && typeof req.files === 'object') {
      // If it's an object with fieldnames, extract all files
      files = Object.values(req.files).flat() as Express.Multer.File[];
    }

    if (files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No files found'
      });
    }

    console.log('📎 Processing', files.length, 'attachment files');

    // Upload files to Azure Blob Storage
    const uploadedFiles = await Promise.all(
      files.map(async (file: Express.Multer.File) => {
        try {
          if (!file.buffer) {
            throw new Error('File buffer is missing');
          }

          console.log('📎 Uploading attachment to Azure:', file.originalname);
          const azureUrl = await uploadToAzure(
            file.buffer,
            file.originalname,
            file.mimetype,
            'communications'
          );

          return {
            filename: file.originalname,
            path: azureUrl,
            size: file.size,
            type: file.mimetype
          };
        } catch (uploadError: any) {
          console.error('❌ Error uploading attachment:', uploadError);
          throw new Error(`Failed to upload ${file.originalname}: ${uploadError.message}`);
        }
      })
    );

    console.log('✅ Upload successful, returning', uploadedFiles.length, 'files');

    res.json({
      success: true,
      message: 'Attachments uploaded successfully',
      data: uploadedFiles
    });
  } catch (error: any) {
    console.error('❌ uploadCommunicationAttachments error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to upload attachments',
      error: error.message
    });
  }
};

// Download attachment via proxy (to avoid CORS issues)
export const downloadAttachment = async (req: AuthedRequest, res: Response) => {
  try {
    const { url } = req.query;
    
    if (!url || typeof url !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'File URL is required'
      });
    }

    console.log('📥 Downloading attachment via proxy:', url);

    // Fetch the file from Azure Blob Storage
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Accept': '*/*'
      }
    });

    if (!response.ok) {
      return res.status(response.status).json({
        success: false,
        message: 'Failed to fetch file from storage'
      });
    }

    // Get the file content
    const buffer = await response.arrayBuffer();
    const contentType = response.headers.get('content-type') || 'application/octet-stream';
    
    // Extract filename from URL
    const urlParts = url.split('/');
    const filename = urlParts[urlParts.length - 1] || 'attachment';

    // Set headers for download
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', buffer.byteLength);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET');

    // Send the file
    res.send(Buffer.from(buffer));
  } catch (error: any) {
    console.error('❌ downloadAttachment error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to download attachment',
      error: error.message
    });
  }
};
