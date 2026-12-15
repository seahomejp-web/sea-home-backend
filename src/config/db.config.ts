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
  } else if (config.MONGO_URI) {
    mongoURI = config.MONGO_URI;
  } else {
    mongoURI = 'mongodb://127.0.0.1:27017';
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

  // Some self-hosted MongoDB instances store credentials in the "admin"
  // database while the connection URI omits authSource.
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
  }

  // In hosted environments, transient disconnects can occur on cold start. Retry with backoff.
  const maxRetries = config.NODE_ENV === 'production' ? 8 : 2;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      await mongoose.connect(mongoURI, connectionOptions);
      if (isCosmosDB) {
      } else {
        const dbInfo = mongoose.connection;
      }
      break;
    } catch (err: any) {
      console.error(`❌ Database connection attempt ${attempt}/${maxRetries} failed:`, err?.message || err);
      if (attempt === maxRetries) {
        break;
      }
      // Exponential backoff (1s, 2s, 4s, ...)
      const delayMs = Math.min(30000, 1000 * Math.pow(2, attempt - 1));
      await sleep(delayMs);
    }
  }

  // Log state changes
  mongoose.connection.on('disconnected', () => {
    console.warn('⚠️ MongoDB disconnected:', getDbStatus());
  });
  mongoose.connection.on('reconnected', () => {
  });
  mongoose.connection.on('error', (err) => {
    console.error('❌ MongoDB connection error event:', err);
  });
};

export default connectDB;
