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
exports.getDbStatus = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const environment_config_1 = __importDefault(require("./environment.config"));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const extractDbNameFromUri = (uri) => {
    const withoutProtocol = uri.replace(/^mongodb(\+srv)?:\/\//i, '');
    const slashIndex = withoutProtocol.indexOf('/');
    if (slashIndex === -1)
        return undefined;
    const pathPart = withoutProtocol.slice(slashIndex + 1).split('?')[0].trim();
    return pathPart || undefined;
};
const getDbStatus = () => {
    var _a;
    return {
        readyState: mongoose_1.default.connection.readyState, // 0=disconnected,1=connected,2=connecting,3=disconnecting
        dbName: ((_a = mongoose_1.default.connection.db) === null || _a === void 0 ? void 0 : _a.databaseName) || environment_config_1.default.DB_NAME,
        host: mongoose_1.default.connection.host,
        port: mongoose_1.default.connection.port,
    };
};
exports.getDbStatus = getDbStatus;
const connectDB = () => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    if (environment_config_1.default.NODE_ENV === 'production' && !environment_config_1.default.HAS_REMOTE_MONGO_URI) {
        console.warn('⚠️  Skipping database connection in production until MONGO_URI or MONGO_URL is configured.');
        return;
    }
    let mongoURI;
    const isCosmosDB = ((_a = environment_config_1.default.MONGO_URI) === null || _a === void 0 ? void 0 : _a.includes('cosmos.azure.com')) || !!environment_config_1.default.AZURE_COSMOS_DB_CONNECTION_STRING;
    if (environment_config_1.default.AZURE_COSMOS_DB_CONNECTION_STRING) {
        mongoURI = environment_config_1.default.AZURE_COSMOS_DB_CONNECTION_STRING;
        console.log('🌐 Connecting to Azure Cosmos DB...');
    }
    else if (environment_config_1.default.MONGO_URI) {
        mongoURI = environment_config_1.default.MONGO_URI;
        if (isCosmosDB)
            console.log('🌐 Connecting to Azure Cosmos DB...');
        else {
            console.log('🔧 Connecting to MongoDB...');
            if (mongoURI.includes('localhost') || mongoURI.includes('127.0.0.1')) {
                console.log(`   📍 Local MongoDB: ${mongoURI}`);
                console.log(`   💾 Database: ${environment_config_1.default.DB_NAME}`);
            }
        }
    }
    else {
        mongoURI = 'mongodb://127.0.0.1:27017';
        console.log('🏠 Connecting to local MongoDB...');
        console.log(`   📍 Connection: ${mongoURI}`);
        console.log(`   💾 Database: ${environment_config_1.default.DB_NAME}`);
    }
    const uriDbName = extractDbNameFromUri(mongoURI);
    const resolvedDbName = environment_config_1.default.DB_NAME_EXPLICIT
        ? environment_config_1.default.DB_NAME
        : (uriDbName || environment_config_1.default.DB_NAME);
    const connectionOptions = {
        dbName: resolvedDbName,
        serverSelectionTimeoutMS: 10000,
        connectTimeoutMS: 10000,
    };
    // Railway MongoDB and similar self-hosted Mongo instances use credentials
    // stored in the "admin" database while MONGO_URL omits authSource.
    const hasCredentials = /^mongodb:\/\/[^/@]+:[^/@]*@/i.test(mongoURI);
    const hasExplicitAuthSource = /[?&]authSource=/i.test(mongoURI);
    if (!isCosmosDB && hasCredentials && !hasExplicitAuthSource) {
        connectionOptions.authSource = 'admin';
    }
    // Add Azure Cosmos DB specific options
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
        console.log('🌐 Using Azure Cosmos DB connection options');
        console.log('🔍 Connection string preview:', mongoURI.replace(/:[^:@]+@/, ':****@'));
    }
    // In hosted environments, transient disconnects can occur on cold start. Retry with backoff.
    const maxRetries = environment_config_1.default.NODE_ENV === 'production' ? 8 : 2;
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            yield mongoose_1.default.connect(mongoURI, connectionOptions);
            if (isCosmosDB) {
                console.log(`✅ Azure Cosmos DB connected successfully to database: ${connectionOptions.dbName}`);
            }
            else {
                const dbInfo = mongoose_1.default.connection;
                console.log(`✅ MongoDB connected successfully!`);
                console.log(`   📊 Database: ${connectionOptions.dbName}`);
                console.log(`   🖥️  Host: ${dbInfo.host || 'localhost'}`);
                console.log(`   🔌 Port: ${dbInfo.port || 27017}`);
                console.log(`   📝 Ready State: ${dbInfo.readyState === 1 ? 'Connected' : dbInfo.readyState}`);
                console.log(`   💡 All registration data will be saved here`);
            }
            break;
        }
        catch (err) {
            console.error(`❌ Database connection attempt ${attempt}/${maxRetries} failed:`, (err === null || err === void 0 ? void 0 : err.message) || err);
            if (attempt === maxRetries) {
                console.log('⚠️  Server will continue without database connection');
                break;
            }
            // Exponential backoff (1s, 2s, 4s, ...)
            const delayMs = Math.min(30000, 1000 * Math.pow(2, attempt - 1));
            console.log(`⏳ Retrying database connection in ${delayMs}ms...`);
            yield sleep(delayMs);
        }
    }
    // Log state changes
    mongoose_1.default.connection.on('disconnected', () => {
        console.warn('⚠️ MongoDB disconnected:', (0, exports.getDbStatus)());
    });
    mongoose_1.default.connection.on('reconnected', () => {
        console.log('✅ MongoDB reconnected:', (0, exports.getDbStatus)());
    });
    mongoose_1.default.connection.on('error', (err) => {
        console.error('❌ MongoDB connection error event:', err);
    });
});
exports.default = connectDB;
