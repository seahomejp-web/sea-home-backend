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
    await mongoose.connect(mongoURI, connectionOptions);

    const total = await Apartment.countDocuments({});
    const withDeletedAt = await Apartment.countDocuments({ deletedAt: { $ne: null } });

    if (withDeletedAt === 0) {
      return;
    }
    const result = await Apartment.updateMany(
      { deletedAt: { $ne: null } },
      { $unset: { deletedAt: 1 } }
    );

    const afterWithDeletedAt = await Apartment.countDocuments({ deletedAt: { $ne: null } });
  } catch (err: any) {
    console.error('❌ Restore error:', err?.message || err);
    console.error('❌ Error stack:', err?.stack);
    process.exitCode = 1;
  } finally {
    try {
      await mongoose.disconnect();
    } catch {
      // ignore
    }
  }
};

restoreApartments();

