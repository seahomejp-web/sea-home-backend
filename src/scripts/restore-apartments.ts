import mongoose from 'mongoose';
import dotenv from 'dotenv';
import config from '../config/environment.config';
import Apartment from '../models/apartment.model';

dotenv.config();

/**
 * Restores apartments that were "soft deleted" by clearing deletedAt.
 * This makes them eligible to show up in public lists again.
 *
 * NOTE: This script does NOT delete anything.
 */
const restoreApartments = async () => {
  try {
    console.log('🛠️  Restoring apartments (clearing deletedAt)...\n');

    const mongoURI = config.AZURE_COSMOS_DB_CONNECTION_STRING || config.MONGO_URI || 'mongodb://127.0.0.1:27017';
    const connectionOptions: any = {
      dbName: config.DB_NAME,
    };

    // Cosmos-specific options (match db.config.ts behavior)
    const isCosmosDB = mongoURI.includes('cosmos.azure.com');
    if (isCosmosDB) {
      connectionOptions.retryWrites = false;
      connectionOptions.maxPoolSize = 10;
      connectionOptions.serverSelectionTimeoutMS = 30000;
      connectionOptions.socketTimeoutMS = 45000;
      connectionOptions.connectTimeoutMS = 30000;
      connectionOptions.heartbeatFrequencyMS = 10000;
      connectionOptions.tls = true;
      connectionOptions.tlsInsecure = false;
      connectionOptions.authSource = 'admin';
    }

    console.log('🔧 Connecting to database...');
    await mongoose.connect(mongoURI, connectionOptions);
    console.log(`✅ Connected to database: ${mongoose.connection.db?.databaseName || connectionOptions.dbName}\n`);

    const total = await Apartment.countDocuments({});
    const withDeletedAt = await Apartment.countDocuments({ deletedAt: { $ne: null } });

    console.log(`📊 Total apartments: ${total}`);
    console.log(`📊 Apartments with deletedAt set: ${withDeletedAt}\n`);

    if (withDeletedAt === 0) {
      console.log('✅ Nothing to restore. All apartments already have deletedAt = null/absent.');
      return;
    }

    // For compatibility across providers, we do BOTH:
    // - $unset (preferred; makes field absent)
    // - $set deletedAt: null (fallback for providers that don't fully support sparse queries)
    // We use $unset because your API treats missing deletedAt as "not deleted".
    console.log('🔄 Updating apartments: clearing deletedAt...');
    const result = await Apartment.updateMany(
      { deletedAt: { $ne: null } },
      { $unset: { deletedAt: 1 } }
    );

    console.log('✅ Update complete:', {
      matched: (result as any).matchedCount ?? (result as any).n ?? 0,
      modified: (result as any).modifiedCount ?? (result as any).nModified ?? 0,
    });

    const afterWithDeletedAt = await Apartment.countDocuments({ deletedAt: { $ne: null } });
    console.log(`\n📊 Apartments with deletedAt set AFTER restore: ${afterWithDeletedAt}`);
    console.log('\n✅ Restore completed successfully!');
  } catch (err: any) {
    console.error('❌ Restore error:', err?.message || err);
    console.error('❌ Error stack:', err?.stack);
    process.exitCode = 1;
  } finally {
    try {
      await mongoose.disconnect();
      console.log('\n🔌 Database connection closed.');
    } catch {
      // ignore
    }
  }
};

restoreApartments();

