import mongoose from 'mongoose';
import dotenv from 'dotenv';
import config from '../config/environment.config';
import Apartment from '../models/apartment.model';

dotenv.config();

const countApartments = async () => {
  try {

    // Connect to database
    const mongoURI = config.MONGO_URI || 'mongodb://127.0.0.1:27017';

    const connectionOptions: any = {
      dbName: config.DB_NAME,
    };

    await mongoose.connect(mongoURI, connectionOptions);
    const dbName = mongoose.connection.db?.databaseName || connectionOptions.dbName;

    // Count all apartments
    const totalCount = await Apartment.countDocuments({});

    // Count by status
    const activeCount = await Apartment.countDocuments({ status: 'active' });
    const appliedCount = await Apartment.countDocuments({ status: 'applied' });
    const soldCount = await Apartment.countDocuments({ status: 'sold' });
    const rejectedCount = await Apartment.countDocuments({ status: 'rejected' });
    const noStatusCount = await Apartment.countDocuments({ 
      $or: [
        { status: { $exists: false } },
        { status: null }
      ]
    });

    // Count with deletedAt
    const allApartments = await Apartment.find({}).lean().exec();
    const notDeleted = allApartments.filter((apt: any) => {
      return !apt.deletedAt || apt.deletedAt === null;
    });
    const deleted = allApartments.filter((apt: any) => {
      return apt.deletedAt !== undefined && apt.deletedAt !== null;
    });

    // Count that would pass the filter (not deleted, valid status)
    const passedFilter = allApartments.filter((apt: any) => {
      const isDeleted = apt.deletedAt !== undefined && apt.deletedAt !== null;
      const validStatus = !apt.status || apt.status === null || ['active', 'applied', 'sold'].includes(apt.status);
      return !isDeleted && validStatus;
    });

    // Show recent apartments
    if (totalCount > 0) {
      const recentApartments = await Apartment.find({})
        .lean()
        .sort({ createdAt: -1 })
        .limit(10)
        .exec();
      recentApartments.forEach((apt: any, index: number) => {
      });
    }

  } catch (err: any) {
    console.error('❌ Count error:', err);
    console.error('❌ Error stack:', err.stack);
  } finally {
    await mongoose.disconnect();
  }
};

countApartments();
