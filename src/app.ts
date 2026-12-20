import express from 'express';
import path from 'path';
import cors from 'cors';
import connectDB from './config/db.config';
import { getDbStatus } from './config/db.config';
import mongoose from 'mongoose';
import config from './config/environment.config';
import userRoutes from './routes/user.routes';
import authRoutes from './routes/auth.routes';
import adminRoute from './routes/admin.routes';
import companyRoutes from './routes/company.routes';
import apartmentRoutes from './routes/apartment.routes';
import appointmentRoutes from './routes/appointment.routes';
import visitRequestRoutes from './routes/visit-requests.routes';
import propertyPermissionRequestRoutes from './routes/property-permission-requests.routes';
import activityLogRoutes from './routes/activity-log.routes';
import favoriteRoutes from './routes/favorite.routes';
import inquiryRoutes from './routes/inquiry.routes';
import propertyRequestRoutes from './routes/property-requests.routes';
import homepagePropertyRequestRoutes from './routes/homepage-property-requests.routes';
import notificationRoutes from './routes/notifications.routes';
import communicationRoutes from './routes/communications.routes';
import furnitureVendorRoutes from './routes/furniture-vendors.routes';
import furnitureRoutes from './routes/furniture.routes';
import agentRoutes from './routes/agent.routes';
import apartmentApplicationRoutes from './routes/apartment-application.routes';
import paymentRoutes from './routes/payment.routes';
import blogPostRoutes from './routes/blog-posts.routes';
import memoryNoteRoutes from './routes/memory-notes.routes';
import testimonialsRoutes from './routes/testimonials.routes';
import marketingRoutes from './routes/marketing.routes';
import feedbackRoutes from './routes/feedback.routes';
import withdrawalRoutes from './routes/withdrawal.routes';

connectDB();

const app = express();

// Trust the Render reverse proxy headers (X-Forwarded-For, X-Forwarded-Proto).
app.set('trust proxy', 1);

// Security and CORS configuration
const allowedOrigins = config.ALLOWED_ORIGINS;

app.use(cors({
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);

    const normalizedOrigin = origin.replace(/\/+$/, '');
    if (allowedOrigins.includes(normalizedOrigin)) {
      callback(null, true);
    } else {
      const corsError: any = new Error('Not allowed by CORS');
      corsError.status = 403;
      callback(corsError);
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type', 
    'Authorization', 
    'X-Requested-With', 
    'X-API-Key',
    'Accept',
    'Origin',
    'Access-Control-Request-Method',
    'Access-Control-Request-Headers'
  ],
  exposedHeaders: ['X-Total-Count', 'X-Page-Count'],
  maxAge: 86400 // 24 hours
}));

// Body parsing middleware
app.use(express.json({ 
  limit: config.NODE_ENV === 'production' ? '10mb' : '50mb' 
}));
app.use(express.urlencoded({ 
  extended: true, 
  limit: config.NODE_ENV === 'production' ? '10mb' : '50mb' 
}));

// Serve uploaded files from the same directory used by the upload helper.
app.use('/uploads', express.static(path.resolve(config.UPLOADS_DIR)));

// Security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});

// Root status endpoint
app.get('/', (req, res) => {
  res.json({
    status: 'OK',
    message: 'SeaHome Net Backend is running',
    health: '/api/health',
  });
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  const dbStatus = getDbStatus();
  const databaseReady = dbStatus.readyState === 1;
  res.status(databaseReady ? 200 : 503).json({
    status: databaseReady ? 'OK' : 'DEGRADED',
    message: 'SeaHome Net Backend is running',
    environment: config.NODE_ENV,
    frontendUrl: config.FRONTEND_URL,
    backendUrl: config.BACKEND_URL,
    database: {
      provider: (config.AZURE_COSMOS_DB_CONNECTION_STRING || config.MONGO_URI?.includes('cosmos.azure.com')) ? 'Azure Cosmos DB (Mongo API)' : 'MongoDB',
      configured: config.HAS_REMOTE_MONGO_URI,
      ...dbStatus
    },
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0'
  });
});

// Health check endpoint for monitoring
app.get('/health', (req, res) => {
  res.status(200).send('OK');
});

// Global DB guard for Azure/Cosmos outages:
// When DB is disconnected, many controllers would otherwise throw 500s or time out.
// Return 503 quickly for DB-dependent routes.
app.use((req, res, next) => {
  if (!req.path.startsWith('/api/')) return next();

  // Allow health checks even when DB is down
  if (req.path === '/api/health' || req.path === '/health') return next();

  // Auth routes already do their own DB checks / can return meaningful errors.
  if (req.path.startsWith('/api/auth')) return next();

  // If DB isn't connected, fail fast
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      success: false,
      message: 'Database connection unavailable. Please try again later.',
    });
  }

  return next();
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/admin', adminRoute);
app.use('/api/companies', companyRoutes);
app.use('/api/apartments', apartmentRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/visit-requests', visitRequestRoutes);
app.use('/api/property-permission-requests', propertyPermissionRequestRoutes);
app.use('/api/activity-logs', activityLogRoutes);
app.use('/api/apartment-applications', apartmentApplicationRoutes);
app.use('/api/favorites', favoriteRoutes);
app.use('/api/inquiries', inquiryRoutes);
app.use('/api/property-requests', propertyRequestRoutes);
app.use('/api/homepage-property-requests', homepagePropertyRequestRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/communications', communicationRoutes);
app.use('/api/furniture-vendors', furnitureVendorRoutes);
app.use('/api/furniture', furnitureRoutes);
app.use('/api/agent', agentRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/blog-posts', blogPostRoutes);
app.use('/api/memory-notes', memoryNoteRoutes);
app.use('/api/testimonials', testimonialsRoutes);
app.use('/api/marketing', marketingRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/withdrawals', withdrawalRoutes);

// 404 handler - log all unmatched routes for debugging
app.use('*', (req, res) => {
  if (req.path.startsWith('/api/')) {
  }
  res.status(404).json({ 
    success: false, 
    message: 'Route not found',
    path: req.originalUrl,
    method: req.method
  });
});

// Error handling middleware (must be registered after routes and 404 handler)
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  const statusCode = err.status || 500;
  console.error('❌ Error:', {
    message: err.message,
    status: statusCode,
    stack: config.NODE_ENV === 'development' ? err.stack : undefined,
    url: req.url,
    method: req.method,
    timestamp: new Date().toISOString()
  });
  
  res.status(statusCode).json({ 
    success: false, 
    message: config.NODE_ENV === 'production' && statusCode >= 500 ? 'Internal server error' : err.message,
    ...(config.NODE_ENV === 'development' && { stack: err.stack })
  });
});

export default app;
