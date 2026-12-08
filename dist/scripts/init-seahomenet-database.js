"use strict";
/**
 * Initialize seahomenet Database in MongoDB
 * This script ensures the database exists and creates initial collections
 * Run with: npx ts-node src/scripts/init-seahomenet-database.ts
 */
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
dotenv_1.default.config();
const initSeahomenetDatabase = () => __awaiter(void 0, void 0, void 0, function* () {
    try {
        console.log('🚀 Initializing seahomenet database...\n');
        // Connect to database
        const mongoURI = environment_config_1.default.MONGO_URI || 'mongodb://127.0.0.1:27017';
        console.log('🔧 Connecting to MongoDB...');
        const connectionOptions = {
            dbName: environment_config_1.default.DB_NAME,
        };
        yield mongoose_1.default.connect(mongoURI, connectionOptions);
        const db = mongoose_1.default.connection.db;
        if (!db) {
            throw new Error('Database connection not established');
        }
        const databaseName = db.databaseName;
        console.log(`✅ Connected to database: ${databaseName}\n`);
        // List existing collections
        const collections = yield db.listCollections().toArray();
        console.log(`📦 Existing collections in '${databaseName}':`);
        if (collections.length > 0) {
            collections.forEach((col) => {
                console.log(`   - ${col.name}`);
            });
        }
        else {
            console.log('   (No collections found - database is empty)');
        }
        console.log('');
        // Create a test document to ensure database exists
        // In Cosmos DB, databases and collections are created automatically on first write
        const testCollection = db.collection('_init_test');
        try {
            yield testCollection.insertOne({
                _id: new mongoose_1.default.Types.ObjectId(),
                type: 'database_initialization',
                timestamp: new Date(),
                message: 'seahomenet database initialized'
            });
            console.log('✅ Test document created - database is ready');
            // Clean up test document
            yield testCollection.deleteOne({ type: 'database_initialization' });
            console.log('✅ Test document cleaned up\n');
        }
        catch (testError) {
            console.warn('⚠️ Could not create test document:', testError.message);
            console.log('💡 Database will be created automatically when first document is written\n');
        }
        // Verify database name
        console.log(`📊 Database Information:`);
        console.log(`   Name: ${databaseName}`);
        console.log(`   Collections: ${collections.length}`);
        console.log(`   Status: ✅ Ready\n`);
        console.log('✅ seahomenet database initialization complete!');
        console.log('💡 Collections will be created automatically when models are used.\n');
    }
    catch (error) {
        console.error('❌ Error initializing database:', error.message);
        console.error('❌ Error stack:', error.stack);
        process.exit(1);
    }
    finally {
        yield mongoose_1.default.connection.close();
        console.log('🔌 Database connection closed');
    }
});
// Run the script
initSeahomenetDatabase();
