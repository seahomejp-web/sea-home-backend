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
const dotenv_1 = __importDefault(require("dotenv"));
const environment_config_1 = __importDefault(require("../config/environment.config"));
const apartment_model_1 = __importDefault(require("../models/apartment.model"));
dotenv_1.default.config();
const testApartmentQueries = () => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        console.log('🔍 Testing apartment queries...\n');
        // Connect to database
        const mongoURI = environment_config_1.default.MONGO_URI || 'mongodb://127.0.0.1:27017';
        console.log('🔧 Connecting to MongoDB...');
        const connectionOptions = {
            dbName: environment_config_1.default.DB_NAME,
        };
        yield mongoose_1.default.connect(mongoURI, connectionOptions);
        console.log(`✅ Connected to database: ${((_a = mongoose_1.default.connection.db) === null || _a === void 0 ? void 0 : _a.databaseName) || connectionOptions.dbName}\n`);
        // Test queries
        console.log('📊 Testing apartment queries...\n');
        // 1. Count all apartments
        const totalCount = yield apartment_model_1.default.countDocuments({});
        console.log(`1. Total apartments in database: ${totalCount}`);
        // 2. Get all apartments
        const allApartments = yield apartment_model_1.default.find({}).lean().limit(5).exec();
        console.log(`2. Sample apartments (first 5):`);
        allApartments.forEach((apt, index) => {
            console.log(`   ${index + 1}. ${apt.title || 'no-title'} (ID: ${apt._id})`);
            console.log(`      - Status: ${apt.status || 'NO STATUS'}`);
            console.log(`      - deletedAt: ${apt.deletedAt || 'null/undefined'}`);
            console.log(`      - Has deletedAt field: ${'deletedAt' in apt}`);
            console.log(`      - deletedAt type: ${typeof apt.deletedAt}`);
        });
        // 3. Test filtering logic
        const allApartmentsFull = yield apartment_model_1.default.find({}).lean().exec();
        console.log(`\n3. Filtering test:`);
        console.log(`   Total fetched: ${allApartmentsFull.length}`);
        const filtered = allApartmentsFull.filter((apt) => {
            const isDeleted = apt.deletedAt !== undefined && apt.deletedAt !== null;
            const validStatus = !apt.status || apt.status === null || ['active', 'applied', 'sold'].includes(apt.status);
            return !isDeleted && validStatus;
        });
        console.log(`   After filtering: ${filtered.length}`);
        console.log(`   Filtered out: ${allApartmentsFull.length - filtered.length}`);
        // 4. Show why apartments are filtered out
        const filteredOut = allApartmentsFull.filter((apt) => {
            const isDeleted = apt.deletedAt !== undefined && apt.deletedAt !== null;
            const validStatus = !apt.status || apt.status === null || ['active', 'applied', 'sold'].includes(apt.status);
            return isDeleted || !validStatus;
        });
        if (filteredOut.length > 0) {
            console.log(`\n4. Why apartments are filtered out (first 5):`);
            filteredOut.slice(0, 5).forEach((apt, index) => {
                const isDeleted = apt.deletedAt !== undefined && apt.deletedAt !== null;
                const invalidStatus = apt.status && !['active', 'applied', 'sold'].includes(apt.status);
                console.log(`   ${index + 1}. ${apt.title || 'no-title'}`);
                console.log(`      - Is deleted: ${isDeleted} (deletedAt: ${apt.deletedAt || 'null'})`);
                console.log(`      - Invalid status: ${invalidStatus} (status: ${apt.status || 'none'})`);
            });
        }
        console.log('\n✅ Test completed successfully!');
    }
    catch (err) {
        console.error('❌ Test error:', err);
        console.error('❌ Error stack:', err.stack);
    }
    finally {
        yield mongoose_1.default.disconnect();
        console.log('\n🔌 Database connection closed.');
    }
});
testApartmentQueries();
