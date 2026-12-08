import { Request, Response } from 'express';
import mongoose from 'mongoose';
import User from '../models/user.model';
import AgentTask from '../models/agent-task.model';
import PropertyRequest from '../models/property-request.model';
import HomepagePropertyRequest from '../models/homepage-property-request.model';

interface AuthedRequest extends Request {
  user?: any;
}

// Get agent statistics
export const getAgentStats = async (req: AuthedRequest, res: Response) => {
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

    const agentIdString = agentId.toString();
    let agentObjectId;
    try {
      agentObjectId = typeof agentId === 'string' 
        ? new mongoose.Types.ObjectId(agentId) 
        : agentId;
    } catch (error) {
      agentObjectId = agentId;
    }

    // Get client count
    const clientCount = await User.countDocuments({ 
      $or: [
        { createdByAgent: agentObjectId },
        { createdByAgent: agentIdString }
      ],
      role: 'user',
      deletedAt: null
    });

    // Get task counts
    const taskCounts = await AgentTask.aggregate([
      {
        $match: {
          $or: [
            { agentId: agentIdString },
            { agentId: agentObjectId }
          ]
        }
      },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    // Get property request counts
    const propertyRequestCount = await PropertyRequest.countDocuments({
      $or: [
        { assignedAgent: agentIdString },
        { createdByAgent: agentIdString }
      ]
    });

    const homepageRequestCount = await HomepagePropertyRequest.countDocuments({
      $or: [
        { assignedAgent: agentIdString },
        { createdByAgent: agentIdString },
        { customerUserId: agentIdString }
      ]
    });

    // Format task counts
    const tasksByStatus: Record<string, number> = {
      pending: 0,
      'in-progress': 0,
      completed: 0,
      overdue: 0
    };
    
    taskCounts.forEach((item: any) => {
      tasksByStatus[item._id] = item.count;
    });

    res.json({
      success: true,
      data: {
        clients: clientCount,
        tasks: {
          total: Object.values(tasksByStatus).reduce((a, b) => a + b, 0),
          pending: tasksByStatus.pending,
          'in-progress': tasksByStatus['in-progress'],
          completed: tasksByStatus.completed,
          overdue: tasksByStatus.overdue
        },
        propertyRequests: {
          regular: propertyRequestCount,
          homepage: homepageRequestCount,
          total: propertyRequestCount + homepageRequestCount
        }
      }
    });
  } catch (error: any) {
    console.error('❌ Get agent stats error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch agent statistics',
      error: error.message 
    });
  }
};








