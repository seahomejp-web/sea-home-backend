/**
 * Initialize seahomenet Database in MongoDB
 * This script ensures the database exists and creates initial collections
 * Run with: npx ts-node src/scripts/init-seahomenet-database.ts
 */

import mongoose from 'mongoose';
import dotenv from 'dotenv';
import config from '../config/environment.config';

dotenv.config();

const initSeahomenetDatabase = async () => {
  try {

    // Connect to database
    const mongoURI = config.MONGO_URI || 'mongodb://127.0.0.1:27017';

    const connectionOptions: any = {
      dbName: config.DB_NAME,
    };

    await mongoose.connect(mongoURI, connectionOptions);

    const db = mongoose.connection.db;
    if (!db) {
      throw new Error('Database connection not established');
    }

    const databaseName = db.databaseName;

    // List existing collections
    const collections = await db.listCollections().toArray();
    if (collections.length > 0) {
      collections.forEach((col: any) => {
      });
    } else {
    }

    // Create a test document to ensure database exists
    // In Cosmos DB, databases and collections are created automatically on first write
    const testCollection = db.collection('_init_test');
    try {
      await testCollection.insertOne({
        _id: new mongoose.Types.ObjectId(),
        type: 'database_initialization',
        timestamp: new Date(),
        message: 'seahomenet database initialized'
      });
      
      // Clean up test document
      await testCollection.deleteOne({ type: 'database_initialization' });
    } catch (testError: any) {
      console.warn('⚠️ Could not create test document:', testError.message);
    }

  } catch (error: any) {
    console.error('❌ Error initializing database:', error.message);
    console.error('❌ Error stack:', error.stack);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
  }
};

// Run the script
initSeahomenetDatabase();
