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
exports.deleteMemoryNote = exports.updateMemoryNote = exports.createMemoryNote = exports.getMemoryNotes = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const memory_note_model_1 = __importDefault(require("../models/memory-note.model"));
// Get all memory notes for an agent
const getMemoryNotes = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const user = req.user;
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
        const query = {
            agentId: agentIdString
        };
        // Filter by specific date
        if (date) {
            try {
                const targetDate = new Date(date);
                const startOfDay = new Date(targetDate);
                startOfDay.setHours(0, 0, 0, 0);
                const endOfDay = new Date(targetDate);
                endOfDay.setHours(23, 59, 59, 999);
                query.date = { $gte: startOfDay, $lte: endOfDay };
            }
            catch (dateError) {
                console.error('❌ Error parsing date filter:', dateError);
                // Skip date filter if invalid
            }
        }
        // Filter by date range
        if (startDate && endDate) {
            try {
                query.date = {
                    $gte: new Date(startDate),
                    $lte: new Date(endDate)
                };
            }
            catch (dateError) {
                console.error('❌ Error parsing date range filter:', dateError);
                // Skip date filter if invalid
            }
        }
        let notes;
        try {
            // Try with string agentId first (Cosmos DB compatible)
            // Use single-field sort for Cosmos DB compatibility
            notes = yield memory_note_model_1.default.find(query)
                .sort({ createdAt: -1 })
                .lean();
        }
        catch (queryError) {
            console.error('❌ Query error with string agentId, trying ObjectId format:', queryError);
            // Fallback: try with ObjectId format
            try {
                const agentObjectId = new mongoose_1.default.Types.ObjectId(agentIdString);
                notes = yield memory_note_model_1.default.find({ agentId: agentObjectId })
                    .sort({ createdAt: -1 })
                    .lean();
            }
            catch (objectIdError) {
                console.error('❌ Query error with ObjectId format:', objectIdError);
                // Last resort: try $or query
                notes = yield memory_note_model_1.default.find({
                    $or: [
                        { agentId: agentIdString },
                        { agentId: new mongoose_1.default.Types.ObjectId(agentIdString) }
                    ]
                })
                    .sort({ createdAt: -1 })
                    .lean();
            }
        }
        console.log('📝 Memory notes fetched:', {
            count: (notes === null || notes === void 0 ? void 0 : notes.length) || 0,
            agentId: agentIdString,
            database: 'MongoDB'
        });
        res.json({
            success: true,
            data: notes || []
        });
    }
    catch (error) {
        console.error('❌ Get memory notes error:', error);
        console.error('❌ Error stack:', error.stack);
        console.error('❌ User object:', user);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch memory notes',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
});
exports.getMemoryNotes = getMemoryNotes;
// Create a new memory note
const createMemoryNote = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const user = req.user;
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
        const memoryNote = new memory_note_model_1.default({
            agentId: agentIdString,
            title,
            content,
            date: new Date(date),
            time: time || undefined,
            tags: tags ? (Array.isArray(tags) ? tags : tags.split(',').map((t) => t.trim())) : []
        });
        yield memoryNote.save();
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
    }
    catch (error) {
        console.error('❌ Create memory note error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to create memory note',
            error: error.message
        });
    }
});
exports.createMemoryNote = createMemoryNote;
// Update a memory note
const updateMemoryNote = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const user = req.user;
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
                ? new mongoose_1.default.Types.ObjectId(agentId)
                : agentId;
        }
        catch (error) {
            agentObjectId = agentId;
        }
        const note = yield memory_note_model_1.default.findOne({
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
        if (title)
            note.title = title;
        if (content)
            note.content = content;
        if (date)
            note.date = new Date(date);
        if (time !== undefined)
            note.time = time;
        if (tags)
            note.tags = Array.isArray(tags) ? tags : tags.split(',').map((t) => t.trim());
        yield note.save();
        console.log('✅ Memory note updated successfully:', note._id);
        res.json({
            success: true,
            data: note
        });
    }
    catch (error) {
        console.error('❌ Update memory note error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update memory note',
            error: error.message
        });
    }
});
exports.updateMemoryNote = updateMemoryNote;
// Delete a memory note
const deleteMemoryNote = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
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
        const note = yield memory_note_model_1.default.findOneAndDelete({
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
    }
    catch (error) {
        console.error('❌ Delete memory note error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to delete memory note',
            error: error.message
        });
    }
});
exports.deleteMemoryNote = deleteMemoryNote;
