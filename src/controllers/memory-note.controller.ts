import { Request, Response } from 'express';
import mongoose from 'mongoose';
import MemoryNote from '../models/memory-note.model';

interface AuthedRequest extends Request {
  user?: any;
}

// Get all memory notes for an agent
export const getMemoryNotes = async (req: AuthedRequest, res: Response) => {
  const user = (req as any).user;
  
  try {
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

    const { date, startDate, endDate } = req.query;
    
    // Convert agentId to string for query
    const agentIdString = agentId.toString();
    
    // For Cosmos DB compatibility, use string format only
    const query: any = {
      agentId: agentIdString
    };
    
    // Filter by specific date
    if (date) {
      try {
        const targetDate = new Date(date as string);
        const startOfDay = new Date(targetDate);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(targetDate);
        endOfDay.setHours(23, 59, 59, 999);
        query.date = { $gte: startOfDay, $lte: endOfDay };
      } catch (dateError) {
        console.error('❌ Error parsing date filter:', dateError);
        // Skip date filter if invalid
      }
    }
    
    // Filter by date range
    if (startDate && endDate) {
      try {
        query.date = {
          $gte: new Date(startDate as string),
          $lte: new Date(endDate as string)
        };
      } catch (dateError) {
        console.error('❌ Error parsing date range filter:', dateError);
        // Skip date filter if invalid
      }
    }
    
    let notes;
    try {
      // Try with string agentId first (Cosmos DB compatible)
      // Use single-field sort for Cosmos DB compatibility
      notes = await MemoryNote.find(query)
        .sort({ createdAt: -1 })
        .lean();
    } catch (queryError: any) {
      console.error('❌ Query error with string agentId, trying ObjectId format:', queryError);
      // Fallback: try with ObjectId format
      try {
        const agentObjectId = new mongoose.Types.ObjectId(agentIdString);
        notes = await MemoryNote.find({ agentId: agentObjectId })
          .sort({ createdAt: -1 })
          .lean();
      } catch (objectIdError: any) {
        console.error('❌ Query error with ObjectId format:', objectIdError);
        // Last resort: try $or query
        notes = await MemoryNote.find({
          $or: [
            { agentId: agentIdString },
            { agentId: new mongoose.Types.ObjectId(agentIdString) }
          ]
        })
        .sort({ createdAt: -1 })
        .lean();
      }
    }
    
    console.log('📝 Memory notes fetched:', {
      count: notes?.length || 0,
      agentId: agentIdString,
      database: 'MongoDB'
    });
    
    res.json({
      success: true,
      data: notes || []
    });
  } catch (error: any) {
    console.error('❌ Get memory notes error:', error);
    console.error('❌ Error stack:', error.stack);
    console.error('❌ User object:', user);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch memory notes',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Create a new memory note
export const createMemoryNote = async (req: AuthedRequest, res: Response) => {
  try {
    const user = (req as any).user;
    
    if (!user) {
      return res.status(401).json({ 
        success: false, 
        message: 'User not authenticated' 
      });
    }
    
    const { title, content, date, time, tags } = req.body;
    
    if (!title || !content || !date) {
      return res.status(400).json({
        success: false,
        message: 'Title, content, and date are required'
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
    
    const memoryNote = new MemoryNote({
      agentId: agentIdString,
      title,
      content,
      date: new Date(date),
      time: time || undefined,
      tags: tags ? (Array.isArray(tags) ? tags : tags.split(',').map((t: string) => t.trim())) : []
    });
    
    await memoryNote.save();
    
    console.log('✅ Memory note created successfully:', {
      id: memoryNote._id,
      agentId: memoryNote.agentId,
      title: memoryNote.title,
      date: memoryNote.date,
      time: memoryNote.time,
      database: 'MongoDB'
    });
    
    res.status(201).json({
      success: true,
      data: memoryNote
    });
  } catch (error: any) {
    console.error('❌ Create memory note error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to create memory note',
      error: error.message 
    });
  }
};

// Update a memory note
export const updateMemoryNote = async (req: AuthedRequest, res: Response) => {
  try {
    const user = (req as any).user;
    const { id } = req.params;
    
    if (!user) {
      return res.status(401).json({ 
        success: false, 
        message: 'User not authenticated' 
      });
    }
    
    const { title, content, date, time, tags } = req.body;
    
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
    
    const note = await MemoryNote.findOne({ 
      _id: id, 
      $or: [
        { agentId: agentIdString },
        { agentId: agentObjectId }
      ]
    });
    
    if (!note) {
      return res.status(404).json({ 
        success: false, 
        message: 'Memory note not found' 
      });
    }
    
    if (title) note.title = title;
    if (content) note.content = content;
    if (date) note.date = new Date(date);
    if (time !== undefined) note.time = time;
    if (tags) note.tags = Array.isArray(tags) ? tags : tags.split(',').map((t: string) => t.trim());
    
    await note.save();
    
    console.log('✅ Memory note updated successfully:', note._id);
    
    res.json({
      success: true,
      data: note
    });
  } catch (error: any) {
    console.error('❌ Update memory note error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to update memory note',
      error: error.message 
    });
  }
};

// Delete a memory note
export const deleteMemoryNote = async (req: AuthedRequest, res: Response) => {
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
    
    const note = await MemoryNote.findOneAndDelete({ 
      _id: id, 
      $or: [
        { agentId: agentIdString },
        { agentId: agentObjectId }
      ]
    });
    
    if (!note) {
      return res.status(404).json({ 
        success: false, 
        message: 'Memory note not found' 
      });
    }
    
    console.log('✅ Memory note deleted successfully:', id);
    
    res.json({
      success: true,
      message: 'Memory note deleted successfully'
    });
  } catch (error: any) {
    console.error('❌ Delete memory note error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to delete memory note',
      error: error.message 
    });
  }
};

