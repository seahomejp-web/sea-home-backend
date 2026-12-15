import mongoose from 'mongoose';
import dotenv from 'dotenv';
import config from '../config/environment.config';
import Apartment from '../models/apartment.model';

dotenv.config();

const testApartmentQueries = async () => {
  try {

    // Connect to database
    const mongoURI = config.MONGO_URI || 'mongodb://127.0.0.1:27017';

    const connectionOptions: any = {
      dbName: config.DB_NAME,
    };

    await mongoose.connect(mongoURI, connectionOptions);

    // 1. Count all apartments
    const totalCount = await Apartment.countDocuments({});

    // 2. Get all apartments
    const allApartments = await Apartment.find({}).lean().limit(5).exec();
    allApartments.forEach((apt: any, index: number) => {
    });

    // 3. Test filtering logic
    const allApartmentsFull = await Apartment.find({}).lean().exec();
    
    const filtered = allApartmentsFull.filter((apt: any) => {
      const isDeleted = apt.deletedAt !== undefined && apt.deletedAt !== null;
      const validStatus = !apt.status || apt.status === null || ['active', 'applied', 'sold'].includes(apt.status);
      return !isDeleted && validStatus;
    });

    // 4. Show why apartments are filtered out
    const filteredOut = allApartmentsFull.filter((apt: any) => {
      const isDeleted = apt.deletedAt !== undefined && apt.deletedAt !== null;
      const validStatus = !apt.status || apt.status === null || ['active', 'applied', 'sold'].includes(apt.status);
      return isDeleted || !validStatus;
    });

    if (filteredOut.length > 0) {
      filteredOut.slice(0, 5).forEach((apt: any, index: number) => {
        const isDeleted = apt.deletedAt !== undefined && apt.deletedAt !== null;
        const invalidStatus = apt.status && !['active', 'applied', 'sold'].includes(apt.status);
      });
    }

  } catch (err: any) {
    console.error('❌ Test error:', err);
    console.error('❌ Error stack:', err.stack);
  } finally {
    await mongoose.disconnect();
  }
};

testApartmentQueries();
