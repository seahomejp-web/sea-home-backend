import { Request, Response } from 'express';
import mongoose from 'mongoose';
import AgentTask from '../models/agent-task.model';

interface AuthedRequest extends Request {
  user?: any;
}

// Get all tasks for an agent
export const getAgentTasks = async (req: AuthedRequest, res: Response) => {
  try {
    const user = (req as any).user;
    
    if (!user) {
      return res.status(401).json({ 
        success: false, 
        message: 'User not authenticated' 
      });
    }

    // Extract agent ID - handle different formats
    const agentId = user.id || user._id || user.userId;
    
    if (!agentId) {
      return res.status(401).json({ 
        success: false, 
        message: 'Agent ID not found in token' 
      });
    }

    const { status, type, startDate, endDate } = req.query;
    
    // Convert agentId to string for query
    const agentIdString = agentId.toString();
    
    // For Cosmos DB compatibility, use string format only
    // Try ObjectId format as fallback if string doesn't work
    const query: any = {
      agentId: agentIdString
    };
    
    // If Cosmos DB, we might need to try ObjectId format as well
    // But let's start with string format which is more compatible
    
    if (status) {
      query.status = status;
    }
    
    if (type) {
      query.type = type;
    }
    
    if (startDate && endDate) {
      query.dueDate = {
        $gte: new Date(startDate as string),
        $lte: new Date(endDate as string)
      };
    }
    
    let tasks;
    try {
      // Try with string agentId first (Cosmos DB compatible)
      // Use single-field sort for Cosmos DB compatibility
      tasks = await AgentTask.find(query)
        .sort({ createdAt: -1 })
        .lean();
    } catch (queryError: any) {
      console.error('❌ Query error with string agentId, trying ObjectId format:', queryError);
      // Fallback: try with ObjectId format
      try {
        const agentObjectId = new mongoose.Types.ObjectId(agentIdString);
        tasks = await AgentTask.find({ agentId: agentObjectId })
          .sort({ createdAt: -1 })
          .lean();
      } catch (objectIdError: any) {
        console.error('❌ Query error with ObjectId format:', objectIdError);
        // Last resort: try $or query
        tasks = await AgentTask.find({
          $or: [
            { agentId: agentIdString },
            { agentId: new mongoose.Types.ObjectId(agentIdString) }
          ]
        })
        .sort({ createdAt: -1 })
        .lean();
      }
    }
    
    console.log('📋 Agent tasks fetched:', {
      count: tasks?.length || 0,
      agentId: agentIdString,
      database: 'MongoDB'
    });
    
    res.json({
      success: true,
      data: tasks || []
    });
  } catch (error: any) {
    console.error('❌ Get agent tasks error:', error);
    console.error('❌ Error stack:', error.stack);
    console.error('❌ User object:', (req as any).user);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch tasks',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Create a new task
export const createAgentTask = async (req: AuthedRequest, res: Response) => {
  try {
    const user = (req as any).user;
    
    if (!user) {
      return res.status(401).json({ 
        success: false, 
        message: 'User not authenticated' 
      });
    }
    
    const { 
      title, 
      description, 
      type, 
      priority, 
      status, 
      dueDate, 
      startTime, 
      endTime,
      clientId, 
      clientName,
      propertyId,
      propertyTitle,
      propertyAddress
    } = req.body;
    
    if (!title || !dueDate) {
      return res.status(400).json({
        success: false,
        message: 'Title and due date are required'
      });
    }
    
    // Extract agent ID - handle different formats
    const agentId = user.id || user._id || user.userId;
    
    if (!agentId) {
      return res.status(401).json({ 
        success: false, 
        message: 'Agent ID not found in token' 
      });
    }
    
    const agentIdString = agentId.toString();
    
    const task = new AgentTask({
      agentId: agentIdString,
      assignedTo: agentIdString,
      title,
      description: description || '',
      type: type || 'other',
      priority: priority || 'medium',
      status: status || 'pending',
      dueDate: new Date(dueDate),
      startTime: startTime || undefined,
      endTime: endTime || undefined,
      clientId: clientId || '',
      clientName: clientName || '',
      propertyId: propertyId || undefined,
      propertyTitle: propertyTitle || undefined,
      propertyAddress: propertyAddress || undefined
    });
    
    await task.save();
    
    console.log('✅ Agent task created successfully:', {
      id: task._id,
      agentId: task.agentId,
      title: task.title,
      type: task.type,
      dueDate: task.dueDate,
      database: 'MongoDB'
    });
    
    res.status(201).json({
      success: true,
      data: task
    });
  } catch (error: any) {
    console.error('❌ Create agent task error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to create task',
      error: error.message 
    });
  }
};

// Update a task
export const updateAgentTask = async (req: AuthedRequest, res: Response) => {
  try {
    const user = (req as any).user;
    const { id } = req.params;
    
    if (!user) {
      return res.status(401).json({ 
        success: false, 
        message: 'User not authenticated' 
      });
    }
    
    const updateData: any = {};
    const allowedFields = [
      'title', 'description', 'type', 'priority', 'status', 
      'dueDate', 'startTime', 'endTime', 'clientId', 'clientName',
      'propertyId', 'propertyTitle', 'propertyAddress'
    ];
    
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        if (field === 'dueDate') {
          updateData[field] = new Date(req.body[field]);
        } else {
          updateData[field] = req.body[field];
        }
      }
    });
    
    // Extract agent ID - handle different formats
    const agentId = user.id || user._id || user.userId;
    
    if (!agentId) {
      return res.status(401).json({ 
        success: false, 
        message: 'Agent ID not found in token' 
      });
    }
    
    const agentIdString = agentId.toString();
    let agentObjectId;
    try {
      agentObjectId = typeof agentId === 'string' 
        ? new mongoose.Types.ObjectId(agentId) 
        : agentId;
    } catch (error) {
      agentObjectId = agentId;
    }
    
    const task = await AgentTask.findOneAndUpdate(
      { 
        _id: id, 
        $or: [
          { agentId: agentIdString },
          { agentId: agentObjectId }
        ]
      },
      updateData,
      { new: true, runValidators: true }
    );
    
    if (!task) {
      return res.status(404).json({ 
        success: false, 
        message: 'Task not found' 
      });
    }
    
    console.log('✅ Agent task updated successfully:', task._id);
    
    res.json({
      success: true,
      data: task
    });
  } catch (error: any) {
    console.error('❌ Update agent task error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to update task',
      error: error.message 
    });
  }
};

// Delete a task
export const deleteAgentTask = async (req: AuthedRequest, res: Response) => {
  try {
    const user = (req as any).user;
    const { id } = req.params;
    
    if (!user) {
      return res.status(401).json({ 
        success: false, 
        message: 'User not authenticated' 
      });
    }
    
    // Extract agent ID - handle different formats
    const agentId = user.id || user._id || user.userId;
    
    if (!agentId) {
      return res.status(401).json({ 
        success: false, 
        message: 'Agent ID not found in token' 
      });
    }
    
    const agentIdString = agentId.toString();
    let agentObjectId;
    try {
      agentObjectId = typeof agentId === 'string' 
        ? new mongoose.Types.ObjectId(agentId) 
        : agentId;
    } catch (error) {
      agentObjectId = agentId;
    }
    
    const task = await AgentTask.findOneAndDelete({ 
      _id: id, 
      $or: [
        { agentId: agentIdString },
        { agentId: agentObjectId }
      ]
    });
    
    if (!task) {
      return res.status(404).json({ 
        success: false, 
        message: 'Task not found' 
      });
    }
    
    console.log('✅ Agent task deleted successfully:', id);
    
    res.json({
      success: true,
      message: 'Task deleted successfully'
    });
  } catch (error: any) {
    console.error('❌ Delete agent task error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to delete task',
      error: error.message 
    });
  }
};

