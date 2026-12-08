import mongoose from 'mongoose';
import dotenv from 'dotenv';
import config from '../config/environment.config';
import AgentTask from '../models/agent-task.model';
import MemoryNote from '../models/memory-note.model';

dotenv.config();

const initAgentCollections = async () => {
  try {
    // Connect to database
    const mongoURI = config.MONGO_URI || 'mongodb://127.0.0.1:27017';
    console.log('🔧 Connecting to MongoDB...');

    await mongoose.connect(mongoURI, {
      dbName: config.DB_NAME,
    });

    console.log('✅ Connected to MongoDB\n');

    // Check if collections exist
    const db = mongoose.connection.db;
    if (!db) {
      throw new Error('Database connection not established');
    }
    
    const collections = await db.listCollections().toArray();
    
    // Initialize AgentTask collection
    console.log('📋 Initializing AgentTask collection...');
    const agentTaskCollection = collections.find(col => col.name === 'agenttasks');
    
    if (agentTaskCollection) {
      console.log('✅ AgentTask collection exists: agenttasks');
    } else {
      console.log('⚠️  AgentTask collection not found (will be created on first save)');
    }

    // Create indexes for AgentTask
    try {
      console.log('📑 Creating indexes for AgentTask...');
      
      // Single-field indexes (work with Cosmos DB)
      await AgentTask.collection.createIndex({ agentId: 1 });
      await AgentTask.collection.createIndex({ dueDate: -1 });
      await AgentTask.collection.createIndex({ status: 1 });
      await AgentTask.collection.createIndex({ type: 1 });
      await AgentTask.collection.createIndex({ createdAt: -1 });
      
      // Composite indexes
      try {
        await AgentTask.collection.createIndex({ agentId: 1, dueDate: -1 });
        await AgentTask.collection.createIndex({ agentId: 1, status: 1 });
        await AgentTask.collection.createIndex({ agentId: 1, type: 1 });
        await AgentTask.collection.createIndex({ agentId: 1, createdAt: -1 });
        console.log('✅ Composite indexes created for AgentTask');
      } catch (error: any) {
        console.log('⚠️  Composite indexes may already exist or failed:', error.message);
      }
      
      console.log('✅ AgentTask indexes created successfully\n');
    } catch (error: any) {
      console.error('❌ Error creating AgentTask indexes:', error.message);
    }

    // Initialize MemoryNote collection
    console.log('📋 Initializing MemoryNote collection...');
    const memoryNoteCollection = collections.find(col => col.name === 'memorynotes');
    
    if (memoryNoteCollection) {
      console.log('✅ MemoryNote collection exists: memorynotes');
    } else {
      console.log('⚠️  MemoryNote collection not found (will be created on first save)');
    }

    // Create indexes for MemoryNote
    try {
      console.log('📑 Creating indexes for MemoryNote...');
      
      // Single-field indexes (work with Cosmos DB)
      await MemoryNote.collection.createIndex({ agentId: 1 });
      await MemoryNote.collection.createIndex({ date: -1 });
      await MemoryNote.collection.createIndex({ createdAt: -1 });
      
      // Composite indexes
      try {
        await MemoryNote.collection.createIndex({ agentId: 1, date: -1 });
        await MemoryNote.collection.createIndex({ agentId: 1, createdAt: -1 });
        console.log('✅ Composite indexes created for MemoryNote');
      } catch (error: any) {
        console.log('⚠️  Composite indexes may already exist or failed:', error.message);
      }
      
      console.log('✅ MemoryNote indexes created successfully\n');
    } catch (error: any) {
      console.error('❌ Error creating MemoryNote indexes:', error.message);
    }

    // List all indexes
    console.log('📊 Current indexes:');
    const agentTaskIndexes = await AgentTask.collection.getIndexes();
    console.log('   AgentTask indexes:', Object.keys(agentTaskIndexes));
    
    const memoryNoteIndexes = await MemoryNote.collection.getIndexes();
    console.log('   MemoryNote indexes:', Object.keys(memoryNoteIndexes));

    console.log('\n✅ Agent collections initialization complete!');
    
  } catch (error: any) {
    console.error('❌ Error initializing agent collections:', error);
    throw error;
  } finally {
    await mongoose.connection.close();
    console.log('\n🔌 Database connection closed');
  }
};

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

export default initAgentCollections;








