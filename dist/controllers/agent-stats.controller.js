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
exports.getAgentStats = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const user_model_1 = __importDefault(require("../models/user.model"));
const agent_task_model_1 = __importDefault(require("../models/agent-task.model"));
const property_request_model_1 = __importDefault(require("../models/property-request.model"));
const homepage_property_request_model_1 = __importDefault(require("../models/homepage-property-request.model"));
// Get agent statistics
const getAgentStats = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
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
        // Get client count
        const clientCount = yield user_model_1.default.countDocuments({
            $or: [
                { createdByAgent: agentObjectId },
                { createdByAgent: agentIdString }
            ],
            role: 'user',
            deletedAt: null
        });
        // Get task counts
        const taskCounts = yield agent_task_model_1.default.aggregate([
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
        const propertyRequestCount = yield property_request_model_1.default.countDocuments({
            $or: [
                { assignedAgent: agentIdString },
                { createdByAgent: agentIdString }
            ]
        });
        const homepageRequestCount = yield homepage_property_request_model_1.default.countDocuments({
            $or: [
                { assignedAgent: agentIdString },
                { createdByAgent: agentIdString },
                { customerUserId: agentIdString }
            ]
        });
        // Format task counts
        const tasksByStatus = {
            pending: 0,
            'in-progress': 0,
            completed: 0,
            overdue: 0
        };
        taskCounts.forEach((item) => {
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
    }
    catch (error) {
        console.error('❌ Get agent stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch agent statistics',
            error: error.message
        });
    }
});
exports.getAgentStats = getAgentStats;
