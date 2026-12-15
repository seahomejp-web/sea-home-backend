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

    await mongoose.connect(mongoURI, {
      dbName: config.DB_NAME,
    });

    // Check if collections exist
    const db = mongoose.connection.db;
    if (!db) {
      throw new Error('Database connection not established');
    }
    
    const collections = await db.listCollections().toArray();
    const agentTaskCollection = collections.find(col => col.name === 'agenttasks');
    
    if (agentTaskCollection) {
    } else {
    }

    // Create indexes for AgentTask
    try {
      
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
      } catch (error: any) {
      }
    } catch (error: any) {
      console.error('❌ Error creating AgentTask indexes:', error.message);
    }
    const memoryNoteCollection = collections.find(col => col.name === 'memorynotes');
    
    if (memoryNoteCollection) {
    } else {
    }

    // Create indexes for MemoryNote
    try {
      
      // Single-field indexes (work with Cosmos DB)
      await MemoryNote.collection.createIndex({ agentId: 1 });
      await MemoryNote.collection.createIndex({ date: -1 });
      await MemoryNote.collection.createIndex({ createdAt: -1 });
      
      // Composite indexes
      try {
        await MemoryNote.collection.createIndex({ agentId: 1, date: -1 });
        await MemoryNote.collection.createIndex({ agentId: 1, createdAt: -1 });
      } catch (error: any) {
      }
    } catch (error: any) {
      console.error('❌ Error creating MemoryNote indexes:', error.message);
    }
    const agentTaskIndexes = await AgentTask.collection.getIndexes();
    
    const memoryNoteIndexes = await MemoryNote.collection.getIndexes();
    
  } catch (error: any) {
    console.error('❌ Error initializing agent collections:', error);
    throw error;
  } finally {
    await mongoose.connection.close();
  }
};

// Run the script
if (require.main === module) {
  initAgentCollections()
    .then(() => {
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Script failed:', error);
      process.exit(1);
    });
}

export default initAgentCollections;








