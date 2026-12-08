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
exports.deleteAgentTask = exports.updateAgentTask = exports.createAgentTask = exports.getAgentTasks = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const agent_task_model_1 = __importDefault(require("../models/agent-task.model"));
// Get all tasks for an agent
const getAgentTasks = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const user = req.user;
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
        const query = {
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
                $gte: new Date(startDate),
                $lte: new Date(endDate)
            };
        }
        let tasks;
        try {
            // Try with string agentId first (Cosmos DB compatible)
            // Use single-field sort for Cosmos DB compatibility
            tasks = yield agent_task_model_1.default.find(query)
                .sort({ createdAt: -1 })
                .lean();
        }
        catch (queryError) {
            console.error('❌ Query error with string agentId, trying ObjectId format:', queryError);
            // Fallback: try with ObjectId format
            try {
                const agentObjectId = new mongoose_1.default.Types.ObjectId(agentIdString);
                tasks = yield agent_task_model_1.default.find({ agentId: agentObjectId })
                    .sort({ createdAt: -1 })
                    .lean();
            }
            catch (objectIdError) {
                console.error('❌ Query error with ObjectId format:', objectIdError);
                // Last resort: try $or query
                tasks = yield agent_task_model_1.default.find({
                    $or: [
                        { agentId: agentIdString },
                        { agentId: new mongoose_1.default.Types.ObjectId(agentIdString) }
                    ]
                })
                    .sort({ createdAt: -1 })
                    .lean();
            }
        }
        console.log('📋 Agent tasks fetched:', {
            count: (tasks === null || tasks === void 0 ? void 0 : tasks.length) || 0,
            agentId: agentIdString,
            database: 'MongoDB'
        });
        res.json({
            success: true,
            data: tasks || []
        });
    }
    catch (error) {
        console.error('❌ Get agent tasks error:', error);
        console.error('❌ Error stack:', error.stack);
        console.error('❌ User object:', req.user);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch tasks',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
});
exports.getAgentTasks = getAgentTasks;
// Create a new task
const createAgentTask = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const user = req.user;
        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'User not authenticated'
            });
        }
        const { title, description, type, priority, status, dueDate, startTime, endTime, clientId, clientName, propertyId, propertyTitle, propertyAddress } = req.body;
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
        const task = new agent_task_model_1.default({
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
        yield task.save();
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
    }
    catch (error) {
        console.error('❌ Create agent task error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to create task',
            error: error.message
        });
    }
});
exports.createAgentTask = createAgentTask;
// Update a task
const updateAgentTask = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const user = req.user;
        const { id } = req.params;
        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'User not authenticated'
            });
        }
        const updateData = {};
        const allowedFields = [
            'title', 'description', 'type', 'priority', 'status',
            'dueDate', 'startTime', 'endTime', 'clientId', 'clientName',
            'propertyId', 'propertyTitle', 'propertyAddress'
        ];
        allowedFields.forEach(field => {
            if (req.body[field] !== undefined) {
                if (field === 'dueDate') {
                    updateData[field] = new Date(req.body[field]);
                }
                else {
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
                ? new mongoose_1.default.Types.ObjectId(agentId)
                : agentId;
        }
        catch (error) {
            agentObjectId = agentId;
        }
        const task = yield agent_task_model_1.default.findOneAndUpdate({
            _id: id,
            $or: [
                { agentId: agentIdString },
                { agentId: agentObjectId }
            ]
        }, updateData, { new: true, runValidators: true });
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
    }
    catch (error) {
        console.error('❌ Update agent task error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update task',
            error: error.message
        });
    }
});
exports.updateAgentTask = updateAgentTask;
// Delete a task
const deleteAgentTask = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const user = req.user;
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
                ? new mongoose_1.default.Types.ObjectId(agentId)
                : agentId;
        }
        catch (error) {
            agentObjectId = agentId;
        }
        const task = yield agent_task_model_1.default.findOneAndDelete({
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
    }
    catch (error) {
        console.error('❌ Delete agent task error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to delete task',
            error: error.message
        });
    }
});
exports.deleteAgentTask = deleteAgentTask;
