import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

// Load local .env once before reading process.env (only when a .env file exists).
const envPaths = [
  path.resolve(__dirname, '../../.env'),
  path.resolve(process.cwd(), '.env'),
];
for (const envPath of new Set(envPaths)) {
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath });
    break;
  }
}

// Environment Configuration
export interface EnvironmentConfig {
  NODE_ENV: string;
  PORT: number;
  HOST: string;
  FRONTEND_URL: string;
  BACKEND_URL: string;
  ALLOWED_ORIGINS: string[];
  DB_NAME: string;
  DB_NAME_EXPLICIT: boolean;
  MONGO_URI?: string;
  HAS_REMOTE_MONGO_URI: boolean;
  JWT_SECRET: string;
  UPLOADS_DIR: string;
  SMTP_USER?: string;
  SMTP_PASS?: string;
  AZURE_COSMOS_DB_CONNECTION_STRING?: string;
  GOOGLE_SHEETS_WEBHOOK_URL?: string;
  GOOGLE_SHEETS_WEBHOOK_SECRET?: string;
  N8N_PROPERTY_WEBHOOK_URL?: string;
  N8N_WEBHOOK_SECRET?: string;
  N8N_AUTOMATION_ENABLED: boolean;
  N8N_DRY_RUN: boolean;
  N8N_REQUEST_TIMEOUT_MS: number;
  PUBLIC_FRONTEND_URL: string;
}

const isHostedEnvironment = Boolean(process.env.RENDER);

const nodeEnv = process.env.NODE_ENV || (isHostedEnvironment ? 'production' : 'development');
const isProduction = nodeEnv === 'production';

const parsedPort = parseInt(process.env.PORT || '5001', 10);
const port = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 5001;

const normalizeOrigin = (value?: string): string | undefined => {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin;
    }
  } catch {
    // Fall back to stripping trailing slashes if someone passed a bare origin string.
  }
  return trimmed.replace(/\/+$/, '');
};

const isLocalMongoUri = (uri?: string): boolean => {
  if (!uri) return true;
  const trimmed = uri.trim();
  if (!/^mongodb(\+srv)?:\/\//i.test(trimmed)) return true;

  // Strip protocol, credentials, and path/query so multi-host URIs
  // (e.g. mongodb://u:p@host1:27017,host2:27017/db) parse reliably.
  const withoutProtocol = trimmed.replace(/^mongodb(\+srv)?:\/\//i, '');
  const withoutPath = withoutProtocol.split('/')[0].split('?')[0];
  const hostSection = withoutPath.includes('@')
    ? withoutPath.slice(withoutPath.lastIndexOf('@') + 1)
    : withoutPath;

  const hosts = hostSection
    .split(',')
    .map((entry) => entry.trim().toLowerCase().replace(/^\[|\]$/g, '').replace(/:\d+$/, ''))
    .filter(Boolean);

  if (hosts.length === 0) return true;
  return hosts.every((host) => ['localhost', '127.0.0.1', '::1'].includes(host));
};

// Resolve JWT secret safely. In production, avoid crashing on initial deploy if
// JWT_SECRET hasn't been configured yet by generating an ephemeral random secret
// and logging a prominent warning.
const PLACEHOLDER_JWT_SECRET = 'your-local-jwt-secret-change-this';
const rawJwtSecret = process.env.JWT_SECRET?.trim();
let jwtSecret: string;
if (rawJwtSecret && (!isProduction || rawJwtSecret !== PLACEHOLDER_JWT_SECRET)) {
  jwtSecret = rawJwtSecret;
} else if (isProduction) {
  throw new Error('JWT_SECRET must be configured with a secure value in production');
} else {
  jwtSecret = PLACEHOLDER_JWT_SECRET;
}

// Resolve MongoDB URI across Render, Azure Cosmos, and local env conventions.
const rawMongoURI = (
  process.env.MONGO_URI ||
  process.env.MONGODB_URI ||
  process.env.AZURE_COSMOS_DB_CONNECTION_STRING
)?.trim();

const hasRemoteMongoUri = Boolean(rawMongoURI && !isLocalMongoUri(rawMongoURI));
if (isProduction && !hasRemoteMongoUri) {
  throw new Error(
    'MONGO_URI or AZURE_COSMOS_DB_CONNECTION_STRING must be configured in production'
  );
}

const frontendUrl =
  normalizeOrigin(process.env.FRONTEND_URL) ||
  (isProduction ? 'https://www.seahomenet.com' : 'http://localhost:3000');

const backendUrl =
  normalizeOrigin(process.env.BACKEND_URL) ||
  normalizeOrigin(process.env.RENDER_EXTERNAL_URL) ||
  `http://localhost:${port}`;

const extraOrigins = (process.env.CORS_ORIGINS || process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((origin) => normalizeOrigin(origin))
  .filter(Boolean) as string[];

const allowedOrigins = Array.from(
  new Set(
    [
      'http://localhost:3000',
      'http://localhost:3001',
      'http://192.168.11.68:3001',
      'https://seahomenet.com',
      'https://www.seahomenet.com',
      frontendUrl,
      backendUrl,
      ...extraOrigins,
    ]
      .map((origin) => normalizeOrigin(origin))
      .filter(Boolean) as string[]
  )
);

const explicitDbName = process.env.DB_NAME?.trim();
const defaultUploadsDir = path.join(process.cwd(), 'uploads');

// Environment Configuration
const config: EnvironmentConfig = {
  NODE_ENV: nodeEnv,
  PORT: port,
  HOST: process.env.HOST || (isProduction || isHostedEnvironment ? '0.0.0.0' : 'localhost'),
  FRONTEND_URL: frontendUrl,
  BACKEND_URL: backendUrl,
  ALLOWED_ORIGINS: allowedOrigins,
  DB_NAME: explicitDbName || 'sea-home-net-db',
  DB_NAME_EXPLICIT: Boolean(explicitDbName),
  MONGO_URI: rawMongoURI || (isProduction ? undefined : 'mongodb://127.0.0.1:27017'),
  HAS_REMOTE_MONGO_URI: hasRemoteMongoUri,
  JWT_SECRET: jwtSecret,
  UPLOADS_DIR: path.resolve(process.env.UPLOADS_DIR || defaultUploadsDir),
  SMTP_USER: process.env.SMTP_USER,
  SMTP_PASS: process.env.SMTP_PASS,
  AZURE_COSMOS_DB_CONNECTION_STRING:
    process.env.AZURE_COSMOS_DB_CONNECTION_STRING ||
    (rawMongoURI?.includes('cosmos.azure.com') ? rawMongoURI : undefined),
  GOOGLE_SHEETS_WEBHOOK_URL: process.env.GOOGLE_SHEETS_WEBHOOK_URL,
  GOOGLE_SHEETS_WEBHOOK_SECRET: process.env.GOOGLE_SHEETS_WEBHOOK_SECRET,
  N8N_PROPERTY_WEBHOOK_URL: process.env.N8N_PROPERTY_WEBHOOK_URL?.trim() || undefined,
  N8N_WEBHOOK_SECRET: process.env.N8N_WEBHOOK_SECRET?.trim() || undefined,
  N8N_AUTOMATION_ENABLED: String(process.env.N8N_AUTOMATION_ENABLED || 'false').toLowerCase() === 'true',
  N8N_DRY_RUN: String(process.env.N8N_DRY_RUN ?? 'true').toLowerCase() !== 'false',
  N8N_REQUEST_TIMEOUT_MS: (() => {
    const parsed = parseInt(process.env.N8N_REQUEST_TIMEOUT_MS || '10000', 10);
    return Number.isFinite(parsed) && parsed >= 1000 ? parsed : 10000;
  })(),
  PUBLIC_FRONTEND_URL:
    normalizeOrigin(process.env.PUBLIC_FRONTEND_URL) ||
    (frontendUrl.startsWith('https://') ? frontendUrl : 'https://www.seahomenet.com'),
};

const finalConfig: EnvironmentConfig = config;

export default finalConfig;
