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
    console.log('🚀 Initializing seahomenet database...\n');

    // Connect to database
    const mongoURI = config.MONGO_URI || 'mongodb://127.0.0.1:27017';
    console.log('🔧 Connecting to MongoDB...');

    const connectionOptions: any = {
      dbName: config.DB_NAME,
    };

    await mongoose.connect(mongoURI, connectionOptions);

    const db = mongoose.connection.db;
    if (!db) {
      throw new Error('Database connection not established');
    }

    const databaseName = db.databaseName;
    console.log(`✅ Connected to database: ${databaseName}\n`);

    // List existing collections
    const collections = await db.listCollections().toArray();
    console.log(`📦 Existing collections in '${databaseName}':`);
    if (collections.length > 0) {
      collections.forEach((col: any) => {
        console.log(`   - ${col.name}`);
      });
    } else {
      console.log('   (No collections found - database is empty)');
    }
    console.log('');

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
      console.log('✅ Test document created - database is ready');
      
      // Clean up test document
      await testCollection.deleteOne({ type: 'database_initialization' });
      console.log('✅ Test document cleaned up\n');
    } catch (testError: any) {
      console.warn('⚠️ Could not create test document:', testError.message);
      console.log('💡 Database will be created automatically when first document is written\n');
    }

    // Verify database name
    console.log(`📊 Database Information:`);
    console.log(`   Name: ${databaseName}`);
    console.log(`   Collections: ${collections.length}`);
    console.log(`   Status: ✅ Ready\n`);

    console.log('✅ seahomenet database initialization complete!');
    console.log('💡 Collections will be created automatically when models are used.\n');

  } catch (error: any) {
    console.error('❌ Error initializing database:', error.message);
    console.error('❌ Error stack:', error.stack);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log('🔌 Database connection closed');
  }
};

// Run the script
initSeahomenetDatabase();
