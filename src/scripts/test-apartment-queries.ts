import mongoose from 'mongoose';
import dotenv from 'dotenv';
import config from '../config/environment.config';
import Apartment from '../models/apartment.model';

dotenv.config();

const testApartmentQueries = async () => {
  try {
    console.log('🔍 Testing apartment queries...\n');

    // Connect to database
    const mongoURI = config.MONGO_URI || 'mongodb://127.0.0.1:27017';
    console.log('🔧 Connecting to MongoDB...');

    const connectionOptions: any = {
      dbName: config.DB_NAME,
    };

    await mongoose.connect(mongoURI, connectionOptions);
    console.log(`✅ Connected to database: ${mongoose.connection.db?.databaseName || connectionOptions.dbName}\n`);

    // Test queries
    console.log('📊 Testing apartment queries...\n');

    // 1. Count all apartments
    const totalCount = await Apartment.countDocuments({});
    console.log(`1. Total apartments in database: ${totalCount}`);

    // 2. Get all apartments
    const allApartments = await Apartment.find({}).lean().limit(5).exec();
    console.log(`2. Sample apartments (first 5):`);
    allApartments.forEach((apt: any, index: number) => {
      console.log(`   ${index + 1}. ${apt.title || 'no-title'} (ID: ${apt._id})`);
      console.log(`      - Status: ${apt.status || 'NO STATUS'}`);
      console.log(`      - deletedAt: ${apt.deletedAt || 'null/undefined'}`);
      console.log(`      - Has deletedAt field: ${'deletedAt' in apt}`);
      console.log(`      - deletedAt type: ${typeof apt.deletedAt}`);
    });

    // 3. Test filtering logic
    const allApartmentsFull = await Apartment.find({}).lean().exec();
    console.log(`\n3. Filtering test:`);
    console.log(`   Total fetched: ${allApartmentsFull.length}`);
    
    const filtered = allApartmentsFull.filter((apt: any) => {
      const isDeleted = apt.deletedAt !== undefined && apt.deletedAt !== null;
      const validStatus = !apt.status || apt.status === null || ['active', 'applied', 'sold'].includes(apt.status);
      return !isDeleted && validStatus;
    });
    
    console.log(`   After filtering: ${filtered.length}`);
    console.log(`   Filtered out: ${allApartmentsFull.length - filtered.length}`);

    // 4. Show why apartments are filtered out
    const filteredOut = allApartmentsFull.filter((apt: any) => {
      const isDeleted = apt.deletedAt !== undefined && apt.deletedAt !== null;
      const validStatus = !apt.status || apt.status === null || ['active', 'applied', 'sold'].includes(apt.status);
      return isDeleted || !validStatus;
    });

    if (filteredOut.length > 0) {
      console.log(`\n4. Why apartments are filtered out (first 5):`);
      filteredOut.slice(0, 5).forEach((apt: any, index: number) => {
        const isDeleted = apt.deletedAt !== undefined && apt.deletedAt !== null;
        const invalidStatus = apt.status && !['active', 'applied', 'sold'].includes(apt.status);
        console.log(`   ${index + 1}. ${apt.title || 'no-title'}`);
        console.log(`      - Is deleted: ${isDeleted} (deletedAt: ${apt.deletedAt || 'null'})`);
        console.log(`      - Invalid status: ${invalidStatus} (status: ${apt.status || 'none'})`);
      });
    }

    console.log('\n✅ Test completed successfully!');

  } catch (err: any) {
    console.error('❌ Test error:', err);
    console.error('❌ Error stack:', err.stack);
  } finally {
    await mongoose.disconnect();
    console.log('\n🔌 Database connection closed.');
  }
};

testApartmentQueries();
