"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
var _a, _b, _c;
Object.defineProperty(exports, "__esModule", { value: true });
const crypto_1 = __importDefault(require("crypto"));
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const dotenv_1 = __importDefault(require("dotenv"));
// Load local .env once before reading process.env (only when a .env file exists,
// avoiding noisy 0-variable logs in hosted environments like Railway).
const envPaths = [
    path_1.default.resolve(__dirname, '../../.env'),
    path_1.default.resolve(process.cwd(), '.env'),
];
for (const envPath of new Set(envPaths)) {
    if (fs_1.default.existsSync(envPath)) {
        dotenv_1.default.config({ path: envPath });
        break;
    }
}
const isHostedEnvironment = Boolean(process.env.RAILWAY_ENVIRONMENT ||
    process.env.RAILWAY_PROJECT_ID ||
    process.env.RAILWAY_PUBLIC_DOMAIN ||
    process.env.RENDER ||
    process.env.WEBSITE_HOSTNAME);
const nodeEnv = process.env.NODE_ENV || (isHostedEnvironment ? 'production' : 'development');
const isProduction = nodeEnv === 'production';
const parsedPort = parseInt(process.env.PORT || '4500', 10);
const port = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 4500;
const normalizeOrigin = (value) => {
    const trimmed = value === null || value === void 0 ? void 0 : value.trim();
    if (!trimmed)
        return undefined;
    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
            return parsed.origin;
        }
    }
    catch (_a) {
        // Fall back to stripping trailing slashes if someone passed a bare origin string.
    }
    return trimmed.replace(/\/+$/, '');
};
const isLocalMongoUri = (uri) => {
    if (!uri)
        return true;
    const trimmed = uri.trim();
    if (!/^mongodb(\+srv)?:\/\//i.test(trimmed))
        return true;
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
    if (hosts.length === 0)
        return true;
    return hosts.every((host) => ['localhost', '127.0.0.1', '::1'].includes(host));
};
// Resolve JWT secret safely. In production, avoid crashing on initial deploy if
// JWT_SECRET hasn't been configured yet by generating an ephemeral random secret
// and logging a prominent warning.
const PLACEHOLDER_JWT_SECRET = 'your-local-jwt-secret-change-this';
const rawJwtSecret = (_a = process.env.JWT_SECRET) === null || _a === void 0 ? void 0 : _a.trim();
let jwtSecret;
if (rawJwtSecret && (!isProduction || rawJwtSecret !== PLACEHOLDER_JWT_SECRET)) {
    jwtSecret = rawJwtSecret;
}
else if (isProduction) {
    jwtSecret = crypto_1.default.randomBytes(48).toString('hex');
    console.warn('⚠️  WARNING: JWT_SECRET is not set to a secure value in production. ' +
        'Generated a temporary random secret for this process — set JWT_SECRET in your Railway service variables so login sessions persist across restarts.');
}
else {
    jwtSecret = PLACEHOLDER_JWT_SECRET;
}
// Resolve MongoDB URI across Railway, Render, Azure Cosmos, and local env conventions.
const rawMongoURI = (_b = (process.env.MONGO_URI ||
    process.env.MONGODB_URI ||
    process.env.MONGO_URL ||
    process.env.MONGO_PRIVATE_URL ||
    process.env.MONGO_PUBLIC_URL ||
    process.env.AZURE_COSMOS_DB_CONNECTION_STRING)) === null || _b === void 0 ? void 0 : _b.trim();
const hasRemoteMongoUri = Boolean(rawMongoURI && !isLocalMongoUri(rawMongoURI));
if (isProduction && !hasRemoteMongoUri) {
    console.error('❌ WARNING: No remote MongoDB connection string is configured in production. ' +
        'Set MONGO_URI or MONGO_URL (for example by linking a Railway MongoDB service) in your Railway variables.');
}
const railwayPublicUrl = process.env.RAILWAY_PUBLIC_DOMAIN
    ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN.replace(/^https?:\/\//i, '').replace(/\/+$/, '')}`
    : undefined;
const frontendUrl = normalizeOrigin(process.env.FRONTEND_URL) ||
    (isProduction ? 'https://seahomenet.com' : 'http://localhost:3000');
const backendUrl = normalizeOrigin(process.env.BACKEND_URL) ||
    normalizeOrigin(railwayPublicUrl) ||
    normalizeOrigin(process.env.RENDER_EXTERNAL_URL) ||
    `http://localhost:${port}`;
const extraOrigins = (process.env.CORS_ORIGINS || process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((origin) => normalizeOrigin(origin))
    .filter(Boolean);
const allowedOrigins = Array.from(new Set([
    'http://localhost:3000',
    'http://localhost:3001',
    'http://192.168.11.68:3001',
    'https://seahomenet.com',
    'https://www.seahomenet.com',
    'https://ashy-sky-0e1fdde00.6.azurestaticapps.net',
    'https://blue-field-0aab21800.6.azurestaticapps.net',
    frontendUrl,
    backendUrl,
    ...extraOrigins,
]
    .map((origin) => normalizeOrigin(origin))
    .filter(Boolean)));
const explicitDbName = (_c = process.env.DB_NAME) === null || _c === void 0 ? void 0 : _c.trim();
const defaultUploadsDir = process.env.RAILWAY_VOLUME_MOUNT_PATH
    ? path_1.default.join(process.env.RAILWAY_VOLUME_MOUNT_PATH, 'uploads')
    : path_1.default.join(process.cwd(), 'uploads');
// Environment Configuration
const config = {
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
    UPLOADS_DIR: path_1.default.resolve(process.env.UPLOADS_DIR || defaultUploadsDir),
    SMTP_USER: process.env.SMTP_USER,
    SMTP_PASS: process.env.SMTP_PASS,
    AZURE_COSMOS_DB_CONNECTION_STRING: process.env.AZURE_COSMOS_DB_CONNECTION_STRING ||
        ((rawMongoURI === null || rawMongoURI === void 0 ? void 0 : rawMongoURI.includes('cosmos.azure.com')) ? rawMongoURI : undefined),
    GOOGLE_SHEETS_WEBHOOK_URL: process.env.GOOGLE_SHEETS_WEBHOOK_URL,
    GOOGLE_SHEETS_WEBHOOK_SECRET: process.env.GOOGLE_SHEETS_WEBHOOK_SECRET,
};
const finalConfig = config;
exports.default = finalConfig;
