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
const countApartments = () => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        console.log('🔍 Counting apartments in database...\n');
        // Connect to database
        const mongoURI = environment_config_1.default.MONGO_URI || 'mongodb://127.0.0.1:27017';
        console.log('🔧 Connecting to MongoDB...');
        const connectionOptions = {
            dbName: environment_config_1.default.DB_NAME,
        };
        yield mongoose_1.default.connect(mongoURI, connectionOptions);
        const dbName = ((_a = mongoose_1.default.connection.db) === null || _a === void 0 ? void 0 : _a.databaseName) || connectionOptions.dbName;
        console.log(`✅ Connected to database: ${dbName}\n`);
        // Count all apartments
        const totalCount = yield apartment_model_1.default.countDocuments({});
        console.log(`📊 Total apartments in database: ${totalCount}`);
        // Count by status
        const activeCount = yield apartment_model_1.default.countDocuments({ status: 'active' });
        const appliedCount = yield apartment_model_1.default.countDocuments({ status: 'applied' });
        const soldCount = yield apartment_model_1.default.countDocuments({ status: 'sold' });
        const rejectedCount = yield apartment_model_1.default.countDocuments({ status: 'rejected' });
        const noStatusCount = yield apartment_model_1.default.countDocuments({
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
        const allApartments = yield apartment_model_1.default.find({}).lean().exec();
        const notDeleted = allApartments.filter((apt) => {
            return !apt.deletedAt || apt.deletedAt === null;
        });
        const deleted = allApartments.filter((apt) => {
            return apt.deletedAt !== undefined && apt.deletedAt !== null;
        });
        console.log(`\n📊 Apartments by deletedAt:`);
        console.log(`   - Not deleted: ${notDeleted.length}`);
        console.log(`   - Deleted: ${deleted.length}`);
        // Count that would pass the filter (not deleted, valid status)
        const passedFilter = allApartments.filter((apt) => {
            const isDeleted = apt.deletedAt !== undefined && apt.deletedAt !== null;
            const validStatus = !apt.status || apt.status === null || ['active', 'applied', 'sold'].includes(apt.status);
            return !isDeleted && validStatus;
        });
        console.log(`\n📊 Apartments that would show in lists:`);
        console.log(`   - Pass filter (not deleted, valid status): ${passedFilter.length}`);
        console.log(`   - Filtered out: ${allApartments.length - passedFilter.length}`);
        // Show recent apartments
        if (totalCount > 0) {
            const recentApartments = yield apartment_model_1.default.find({})
                .lean()
                .sort({ createdAt: -1 })
                .limit(10)
                .exec();
            console.log(`\n📋 Recent apartments (last 10):`);
            recentApartments.forEach((apt, index) => {
                console.log(`   ${index + 1}. ${apt.title || 'no-title'}`);
                console.log(`      - ID: ${apt._id}`);
                console.log(`      - Status: ${apt.status || 'NO STATUS'}`);
                console.log(`      - deletedAt: ${apt.deletedAt || 'null'}`);
                console.log(`      - Created: ${apt.createdAt || 'unknown'}`);
            });
        }
        console.log('\n✅ Count completed successfully!');
    }
    catch (err) {
        console.error('❌ Count error:', err);
        console.error('❌ Error stack:', err.stack);
    }
    finally {
        yield mongoose_1.default.disconnect();
        console.log('\n🔌 Database connection closed.');
    }
});
countApartments();
