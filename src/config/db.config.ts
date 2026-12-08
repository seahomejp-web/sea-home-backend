import mongoose from 'mongoose';
import config from './environment.config';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const extractDbNameFromUri = (uri: string): string | undefined => {
  const withoutProtocol = uri.replace(/^mongodb(\+srv)?:\/\//i, '');
  const slashIndex = withoutProtocol.indexOf('/');
  if (slashIndex === -1) return undefined;
  const pathPart = withoutProtocol.slice(slashIndex + 1).split('?')[0].trim();
  return pathPart || undefined;
};

export const getDbStatus = () => {
  return {
    readyState: mongoose.connection.readyState, // 0=disconnected,1=connected,2=connecting,3=disconnecting
    dbName: mongoose.connection.db?.databaseName || config.DB_NAME,
    host: mongoose.connection.host,
    port: mongoose.connection.port,
  };
};

const connectDB = async () => {
  if (config.NODE_ENV === 'production' && !config.HAS_REMOTE_MONGO_URI) {
    console.warn('⚠️  Skipping database connection in production until MONGO_URI or MONGO_URL is configured.');
    return;
  }

  let mongoURI: string;
  const isCosmosDB = config.MONGO_URI?.includes('cosmos.azure.com') || !!config.AZURE_COSMOS_DB_CONNECTION_STRING;

  if (config.AZURE_COSMOS_DB_CONNECTION_STRING) {
    mongoURI = config.AZURE_COSMOS_DB_CONNECTION_STRING;
    console.log('🌐 Connecting to Azure Cosmos DB...');
  } else if (config.MONGO_URI) {
    mongoURI = config.MONGO_URI;
    if (isCosmosDB) console.log('🌐 Connecting to Azure Cosmos DB...');
    else {
      console.log('🔧 Connecting to MongoDB...');
      if (mongoURI.includes('localhost') || mongoURI.includes('127.0.0.1')) {
        console.log(`   📍 Local MongoDB: ${mongoURI}`);
        console.log(`   💾 Database: ${config.DB_NAME}`);
      }
    }
  } else {
    mongoURI = 'mongodb://127.0.0.1:27017';
    console.log('🏠 Connecting to local MongoDB...');
    console.log(`   📍 Connection: ${mongoURI}`);
    console.log(`   💾 Database: ${config.DB_NAME}`);
  }

  const uriDbName = extractDbNameFromUri(mongoURI);
  const resolvedDbName = config.DB_NAME_EXPLICIT
    ? config.DB_NAME
    : (uriDbName || config.DB_NAME);

  const connectionOptions: any = {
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
  const maxRetries = config.NODE_ENV === 'production' ? 8 : 2;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      await mongoose.connect(mongoURI, connectionOptions);
      if (isCosmosDB) {
        console.log(`✅ Azure Cosmos DB connected successfully to database: ${connectionOptions.dbName}`);
      } else {
        const dbInfo = mongoose.connection;
        console.log(`✅ MongoDB connected successfully!`);
        console.log(`   📊 Database: ${connectionOptions.dbName}`);
        console.log(`   🖥️  Host: ${dbInfo.host || 'localhost'}`);
        console.log(`   🔌 Port: ${dbInfo.port || 27017}`);
        console.log(`   📝 Ready State: ${dbInfo.readyState === 1 ? 'Connected' : dbInfo.readyState}`);
        console.log(`   💡 All registration data will be saved here`);
      }
      break;
    } catch (err: any) {
      console.error(`❌ Database connection attempt ${attempt}/${maxRetries} failed:`, err?.message || err);
      if (attempt === maxRetries) {
        console.log('⚠️  Server will continue without database connection');
        break;
      }
      // Exponential backoff (1s, 2s, 4s, ...)
      const delayMs = Math.min(30000, 1000 * Math.pow(2, attempt - 1));
      console.log(`⏳ Retrying database connection in ${delayMs}ms...`);
      await sleep(delayMs);
    }
  }

  // Log state changes
  mongoose.connection.on('disconnected', () => {
    console.warn('⚠️ MongoDB disconnected:', getDbStatus());
  });
  mongoose.connection.on('reconnected', () => {
    console.log('✅ MongoDB reconnected:', getDbStatus());
  });
  mongoose.connection.on('error', (err) => {
    console.error('❌ MongoDB connection error event:', err);
  });
};

export default connectDB;
