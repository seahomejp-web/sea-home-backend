import mongoose from 'mongoose';
import connectDB from '../config/db.config';
import ApartmentApplication from '../models/apartment-application.model';

async function run() {
  try {
    await connectDB();

    const testUserId = new mongoose.Types.ObjectId('689de707fb4199322c329a05');
    const testApartmentId = new mongoose.Types.ObjectId('69cdea414dbc4ddbcceac084');

    const doc = await ApartmentApplication.create({
      user: testUserId,
      apartment: testApartmentId,
      status: 'pending',
      personalInfo: {
        desiredMoveInDate: new Date('2025-09-01'),
        firstName: 'Test',
        lastName: 'Applicant',
        email: 'test.applicant@example.com',
        phone: '+81-90-0000-0000',
        currentAddress: 'Tokyo, Japan',
      },
      employmentInfo: {
        occupation: 'Engineer',
        companyName: 'Test Corp',
        monthlySalary: 500000,
      },
      emergencyContactJapan: {
        name: 'Taro Yamada',
        relationship: 'Friend',
        phone: '+81-80-1111-2222',
      },
      emergencyContactHomeCountry: {
        name: 'Home Contact',
        relationship: 'Parent',
        phone: '+1-555-123-4567',
      },
      documents: {
        residentCard: [{ name: 'resident-card.jpg' }],
        passport: [{ name: 'passport.jpg' }],
      },

      trackingStage: 'application_taken',
      managementCompanyStatus: 'pending',
      guaranteeCompanyStatus: 'pending',
      contractCancelled: false,
    });

    console.log(
      '✅ Inserted test apartment application with _id:',
      (doc as any)._id?.toString?.() || String((doc as any)._id)
    );
    console.log(
      'DB:',
      (mongoose.connection as any).client?.s?.options?.dbName || 'sea-home-net-db'
    );
    console.log('Collection: apartmentapplications');
  } catch (err) {
    console.error('❌ Failed to insert test application:', err);
  } finally {
    await mongoose.connection.close();
  }
}

run();