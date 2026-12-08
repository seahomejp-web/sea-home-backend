import mongoose from 'mongoose';
import dotenv from 'dotenv';
import config from '../config/environment.config';
import Apartment from '../models/apartment.model';

dotenv.config();

const countApartments = async () => {
  try {
    console.log('🔍 Counting apartments in database...\n');

    // Connect to database
    const mongoURI = config.MONGO_URI || 'mongodb://127.0.0.1:27017';
    console.log('🔧 Connecting to MongoDB...');

    const connectionOptions: any = {
      dbName: config.DB_NAME,
    };

    await mongoose.connect(mongoURI, connectionOptions);
    const dbName = mongoose.connection.db?.databaseName || connectionOptions.dbName;
    console.log(`✅ Connected to database: ${dbName}\n`);

    // Count all apartments
    const totalCount = await Apartment.countDocuments({});
    console.log(`📊 Total apartments in database: ${totalCount}`);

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

    console.log(`\n📊 Apartments by status:`);
    console.log(`   - Active: ${activeCount}`);
    console.log(`   - Applied: ${appliedCount}`);
    console.log(`   - Sold: ${soldCount}`);
    console.log(`   - Rejected: ${rejectedCount}`);
    console.log(`   - No status: ${noStatusCount}`);

    // Count with deletedAt
    const allApartments = await Apartment.find({}).lean().exec();
    const notDeleted = allApartments.filter((apt: any) => {
      return !apt.deletedAt || apt.deletedAt === null;
    });
    const deleted = allApartments.filter((apt: any) => {
      return apt.deletedAt !== undefined && apt.deletedAt !== null;
    });

    console.log(`\n📊 Apartments by deletedAt:`);
    console.log(`   - Not deleted: ${notDeleted.length}`);
    console.log(`   - Deleted: ${deleted.length}`);

    // Count that would pass the filter (not deleted, valid status)
    const passedFilter = allApartments.filter((apt: any) => {
      const isDeleted = apt.deletedAt !== undefined && apt.deletedAt !== null;
      const validStatus = !apt.status || apt.status === null || ['active', 'applied', 'sold'].includes(apt.status);
      return !isDeleted && validStatus;
    });

    console.log(`\n📊 Apartments that would show in lists:`);
    console.log(`   - Pass filter (not deleted, valid status): ${passedFilter.length}`);
    console.log(`   - Filtered out: ${allApartments.length - passedFilter.length}`);

    // Show recent apartments
    if (totalCount > 0) {
      const recentApartments = await Apartment.find({})
        .lean()
        .sort({ createdAt: -1 })
        .limit(10)
        .exec();

      console.log(`\n📋 Recent apartments (last 10):`);
      recentApartments.forEach((apt: any, index: number) => {
        console.log(`   ${index + 1}. ${apt.title || 'no-title'}`);
        console.log(`      - ID: ${apt._id}`);
        console.log(`      - Status: ${apt.status || 'NO STATUS'}`);
        console.log(`      - deletedAt: ${apt.deletedAt || 'null'}`);
        console.log(`      - Created: ${apt.createdAt || 'unknown'}`);
      });
    }

    console.log('\n✅ Count completed successfully!');

  } catch (err: any) {
    console.error('❌ Count error:', err);
    console.error('❌ Error stack:', err.stack);
  } finally {
    await mongoose.disconnect();
    console.log('\n🔌 Database connection closed.');
  }
};

countApartments();
