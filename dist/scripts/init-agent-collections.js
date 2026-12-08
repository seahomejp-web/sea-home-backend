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
const mongoose_1 = __importDefault(require("mongoose"));
const dotenv_1 = __importDefault(require("dotenv"));
const environment_config_1 = __importDefault(require("../config/environment.config"));
const agent_task_model_1 = __importDefault(require("../models/agent-task.model"));
const memory_note_model_1 = __importDefault(require("../models/memory-note.model"));
dotenv_1.default.config();
const initAgentCollections = () => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // Connect to database
        const mongoURI = environment_config_1.default.MONGO_URI || 'mongodb://127.0.0.1:27017';
        console.log('🔧 Connecting to MongoDB...');
        yield mongoose_1.default.connect(mongoURI, {
            dbName: environment_config_1.default.DB_NAME,
        });
        console.log('✅ Connected to MongoDB\n');
        // Check if collections exist
        const db = mongoose_1.default.connection.db;
        if (!db) {
            throw new Error('Database connection not established');
        }
        const collections = yield db.listCollections().toArray();
        // Initialize AgentTask collection
        console.log('📋 Initializing AgentTask collection...');
        const agentTaskCollection = collections.find(col => col.name === 'agenttasks');
        if (agentTaskCollection) {
            console.log('✅ AgentTask collection exists: agenttasks');
        }
        else {
            console.log('⚠️  AgentTask collection not found (will be created on first save)');
        }
        // Create indexes for AgentTask
        try {
            console.log('📑 Creating indexes for AgentTask...');
            // Single-field indexes (work with Cosmos DB)
            yield agent_task_model_1.default.collection.createIndex({ agentId: 1 });
            yield agent_task_model_1.default.collection.createIndex({ dueDate: -1 });
            yield agent_task_model_1.default.collection.createIndex({ status: 1 });
            yield agent_task_model_1.default.collection.createIndex({ type: 1 });
            yield agent_task_model_1.default.collection.createIndex({ createdAt: -1 });
            // Composite indexes
            try {
                yield agent_task_model_1.default.collection.createIndex({ agentId: 1, dueDate: -1 });
                yield agent_task_model_1.default.collection.createIndex({ agentId: 1, status: 1 });
                yield agent_task_model_1.default.collection.createIndex({ agentId: 1, type: 1 });
                yield agent_task_model_1.default.collection.createIndex({ agentId: 1, createdAt: -1 });
                console.log('✅ Composite indexes created for AgentTask');
            }
            catch (error) {
                console.log('⚠️  Composite indexes may already exist or failed:', error.message);
            }
            console.log('✅ AgentTask indexes created successfully\n');
        }
        catch (error) {
            console.error('❌ Error creating AgentTask indexes:', error.message);
        }
        // Initialize MemoryNote collection
        console.log('📋 Initializing MemoryNote collection...');
        const memoryNoteCollection = collections.find(col => col.name === 'memorynotes');
        if (memoryNoteCollection) {
            console.log('✅ MemoryNote collection exists: memorynotes');
        }
        else {
            console.log('⚠️  MemoryNote collection not found (will be created on first save)');
        }
        // Create indexes for MemoryNote
        try {
            console.log('📑 Creating indexes for MemoryNote...');
            // Single-field indexes (work with Cosmos DB)
            yield memory_note_model_1.default.collection.createIndex({ agentId: 1 });
            yield memory_note_model_1.default.collection.createIndex({ date: -1 });
            yield memory_note_model_1.default.collection.createIndex({ createdAt: -1 });
            // Composite indexes
            try {
                yield memory_note_model_1.default.collection.createIndex({ agentId: 1, date: -1 });
                yield memory_note_model_1.default.collection.createIndex({ agentId: 1, createdAt: -1 });
                console.log('✅ Composite indexes created for MemoryNote');
            }
            catch (error) {
                console.log('⚠️  Composite indexes may already exist or failed:', error.message);
            }
            console.log('✅ MemoryNote indexes created successfully\n');
        }
        catch (error) {
            console.error('❌ Error creating MemoryNote indexes:', error.message);
        }
        // List all indexes
        console.log('📊 Current indexes:');
        const agentTaskIndexes = yield agent_task_model_1.default.collection.getIndexes();
        console.log('   AgentTask indexes:', Object.keys(agentTaskIndexes));
        const memoryNoteIndexes = yield memory_note_model_1.default.collection.getIndexes();
        console.log('   MemoryNote indexes:', Object.keys(memoryNoteIndexes));
        console.log('\n✅ Agent collections initialization complete!');
    }
    catch (error) {
        console.error('❌ Error initializing agent collections:', error);
        throw error;
    }
    finally {
        yield mongoose_1.default.connection.close();
        console.log('\n🔌 Database connection closed');
    }
});
// Run the script
if (require.main === module) {
    initAgentCollections()
        .then(() => {
        console.log('\n✅ Script completed successfully');
        process.exit(0);
    })
        .catch((error) => {
        console.error('\n❌ Script failed:', error);
        process.exit(1);
    });
}
exports.default = initAgentCollections;
