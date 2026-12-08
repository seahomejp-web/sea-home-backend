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
/**
 * Restores apartments that were "soft deleted" by clearing deletedAt.
 * This makes them eligible to show up in public lists again.
 *
 * NOTE: This script does NOT delete anything.
 */
const restoreApartments = () => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c, _d, _e;
    try {
        console.log('🛠️  Restoring apartments (clearing deletedAt)...\n');
        const mongoURI = environment_config_1.default.AZURE_COSMOS_DB_CONNECTION_STRING || environment_config_1.default.MONGO_URI || 'mongodb://127.0.0.1:27017';
        const connectionOptions = {
            dbName: environment_config_1.default.DB_NAME,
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
        console.log('🔧 Connecting to database...');
        yield mongoose_1.default.connect(mongoURI, connectionOptions);
        console.log(`✅ Connected to database: ${((_a = mongoose_1.default.connection.db) === null || _a === void 0 ? void 0 : _a.databaseName) || connectionOptions.dbName}\n`);
        const total = yield apartment_model_1.default.countDocuments({});
        const withDeletedAt = yield apartment_model_1.default.countDocuments({ deletedAt: { $ne: null } });
        console.log(`📊 Total apartments: ${total}`);
        console.log(`📊 Apartments with deletedAt set: ${withDeletedAt}\n`);
        if (withDeletedAt === 0) {
            console.log('✅ Nothing to restore. All apartments already have deletedAt = null/absent.');
            return;
        }
        // For compatibility across providers, we do BOTH:
        // - $unset (preferred; makes field absent)
        // - $set deletedAt: null (fallback for providers that don't fully support sparse queries)
        // We use $unset because your API treats missing deletedAt as "not deleted".
        console.log('🔄 Updating apartments: clearing deletedAt...');
        const result = yield apartment_model_1.default.updateMany({ deletedAt: { $ne: null } }, { $unset: { deletedAt: 1 } });
        console.log('✅ Update complete:', {
            matched: (_c = (_b = result.matchedCount) !== null && _b !== void 0 ? _b : result.n) !== null && _c !== void 0 ? _c : 0,
            modified: (_e = (_d = result.modifiedCount) !== null && _d !== void 0 ? _d : result.nModified) !== null && _e !== void 0 ? _e : 0,
        });
        const afterWithDeletedAt = yield apartment_model_1.default.countDocuments({ deletedAt: { $ne: null } });
        console.log(`\n📊 Apartments with deletedAt set AFTER restore: ${afterWithDeletedAt}`);
        console.log('\n✅ Restore completed successfully!');
    }
    catch (err) {
        console.error('❌ Restore error:', (err === null || err === void 0 ? void 0 : err.message) || err);
        console.error('❌ Error stack:', err === null || err === void 0 ? void 0 : err.stack);
        process.exitCode = 1;
    }
    finally {
        try {
            yield mongoose_1.default.disconnect();
            console.log('\n🔌 Database connection closed.');
        }
        catch (_f) {
            // ignore
        }
    }
});
restoreApartments();
