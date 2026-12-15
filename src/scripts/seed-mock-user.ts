import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from '../models/user.model';
import config from '../config/environment.config';
import dotenv from 'dotenv';

dotenv.config();

// Generate OTP
const generateOTP = () => Math.floor(100000 + Math.random() * 900000).toString();

// Mock user data
const mockUsers = [
  {
    name: 'John Doe',
    email: 'john.doe@example.com',
    password: 'password123',
    role: 'user' as const,
    visaType: 'Engineer/Specialist in Humanities/International Services',
    phone: '+81-90-1234-5678',
  },
  {
    name: 'Jane Smith',
    email: 'jane.smith@example.com',
    password: 'password123',
    role: 'user' as const,
    visaType: 'Student',
    phone: '+81-80-9876-5432',
  },
  {
    name: 'Test Company',
    email: 'company@example.com',
    password: 'password123',
    role: 'company' as const,
    phone: '+81-70-5555-1234',
  },
];

const seedMockUsers = async () => {
  try {

    // Connect to MongoDB
    const mongoURI = config.MONGO_URI || 'mongodb://127.0.0.1:27017';
    
    await mongoose.connect(mongoURI, {
      dbName: config.DB_NAME || 'sea-home-net-db',
    });

    const db = mongoose.connection.db;
    if (!db) {
      throw new Error('Database connection not established');
    }

    // Process each mock user
    for (const userData of mockUsers) {
      try {
        // Check if user already exists
        const existing = await User.findOne({ email: userData.email });
        if (existing) {
          continue;
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(userData.password, 10);

        // Generate OTP
        const otp = generateOTP();
        const otpExpiry = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

        // Create user
        const user = await User.create({
          email: userData.email,
          password: hashedPassword,
          name: userData.name,
          role: userData.role,
          visaType: userData.visaType,
          phone: userData.phone,
          otp,
          otpExpiry,
          isVerified: false,
        });

        // Get MongoDB connection info
        const dbName = mongoose.connection.db?.databaseName || 'sea-home-net-db';
        const dbHost = mongoose.connection.host || 'localhost';
        const dbPort = mongoose.connection.port || 27017;
      } catch (error: any) {
        console.error(`❌ Error creating user ${userData.email}:`, error.message);
        if (error.code === 11000) {
        }
      }
    }

    // Count total users
    const totalUsers = await User.countDocuments();

    // Close connection
    await mongoose.connection.close();
    process.exit(0);
  } catch (error: any) {
    console.error('❌ Error:', error.message);
    console.error(error.stack);
    await mongoose.connection.close();
    process.exit(1);
  }
};

// Run the script
seedMockUsers();
