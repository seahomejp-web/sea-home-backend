"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const user_model_1 = __importDefault(require("../models/user.model"));
const environment_config_1 = __importDefault(require("../config/environment.config"));
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
// Generate OTP
const generateOTP = () => Math.floor(100000 + Math.random() * 900000).toString();
// Mock user data
const mockUsers = [
    {
        name: 'John Doe',
        email: 'john.doe@example.com',
        password: 'password123',
        role: 'user',
        visaType: 'Engineer/Specialist in Humanities/International Services',
        phone: '+81-90-1234-5678',
    },
    {
        name: 'Jane Smith',
        email: 'jane.smith@example.com',
        password: 'password123',
        role: 'user',
        visaType: 'Student',
        phone: '+81-80-9876-5432',
    },
    {
        name: 'Test Company',
        email: 'company@example.com',
        password: 'password123',
        role: 'company',
        phone: '+81-70-5555-1234',
    },
];
const seedMockUsers = () => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        console.log('🚀 Starting mock user registration...\n');
        // Connect to MongoDB
        const mongoURI = environment_config_1.default.MONGO_URI || 'mongodb://127.0.0.1:27017';
        console.log(`🔧 Connecting to MongoDB: ${mongoURI}`);
        yield mongoose_1.default.connect(mongoURI, {
            dbName: environment_config_1.default.DB_NAME || 'sea-home-net-db',
        });
        const db = mongoose_1.default.connection.db;
        if (!db) {
            throw new Error('Database connection not established');
        }
        console.log(`✅ Connected to database: ${db.databaseName}\n`);
        // Process each mock user
        for (const userData of mockUsers) {
            try {
                // Check if user already exists
                const existing = yield user_model_1.default.findOne({ email: userData.email });
                if (existing) {
                    console.log(`⚠️  User ${userData.email} already exists. Skipping...`);
                    continue;
                }
                // Hash password
                const hashedPassword = yield bcryptjs_1.default.hash(userData.password, 10);
                // Generate OTP
                const otp = generateOTP();
                const otpExpiry = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
                // Create user
                const user = yield user_model_1.default.create({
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
                const dbName = ((_a = mongoose_1.default.connection.db) === null || _a === void 0 ? void 0 : _a.databaseName) || 'sea-home-net-db';
                const dbHost = mongoose_1.default.connection.host || 'localhost';
                const dbPort = mongoose_1.default.connection.port || 27017;
                console.log('\n' + '='.repeat(70));
                console.log('✅ MOCK USER REGISTERED AND SAVED TO MONGODB');
                console.log('='.repeat(70));
                console.log(`📧 Email: ${user.email}`);
                console.log(`👤 Name: ${user.name}`);
                console.log(`🔑 Role: ${user.role}`);
                console.log(`🆔 User ID: ${user._id}`);
                console.log(`📊 Database: ${dbName}`);
                console.log(`🖥️  MongoDB: ${dbHost}:${dbPort}`);
                console.log(`📁 Collection: users`);
                console.log('='.repeat(70));
                console.log('\n' + '🔐'.repeat(35));
                console.log(`   VERIFICATION CODE (OTP)`);
                console.log('🔐'.repeat(35));
                console.log(`   📧 Email: ${user.email}`);
                console.log(`   🔢 OTP Code: ${otp}`);
                console.log(`   ⏰ Expires: ${otpExpiry}`);
                console.log(`   📍 Location in MongoDB Compass:`);
                console.log(`      → Database: ${dbName}`);
                console.log(`      → Collection: users`);
                console.log(`      → Document: Find by email "${user.email}"`);
                console.log(`      → Field: "otp" (contains: ${otp})`);
                console.log(`   🆔 User ID: ${user._id}`);
                console.log(`   🔑 Password: ${userData.password} (for testing)`);
                console.log('🔐'.repeat(35) + '\n');
            }
            catch (error) {
                console.error(`❌ Error creating user ${userData.email}:`, error.message);
                if (error.code === 11000) {
                    console.log(`   ⚠️  Duplicate email detected. User may already exist.`);
                }
            }
        }
        // Count total users
        const totalUsers = yield user_model_1.default.countDocuments();
        console.log(`\n📊 Total users in database: ${totalUsers}`);
        console.log('✅ Mock user registration completed!\n');
        // Close connection
        yield mongoose_1.default.connection.close();
        console.log('✅ Database connection closed');
        process.exit(0);
    }
    catch (error) {
        console.error('❌ Error:', error.message);
        console.error(error.stack);
        yield mongoose_1.default.connection.close();
        process.exit(1);
    }
});
// Run the script
seedMockUsers();
