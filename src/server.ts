import http from 'http';
import app from './app';
import { Server } from 'socket.io';
import { setSocketIO } from './utils/socket';
import config from './config/environment.config';
import mongoose from 'mongoose';

// Log unhandled errors
process.on('unhandledRejection', (reason: any) => {
  console.error('❌ Unhandled Promise Rejection:', reason);
});

process.on('uncaughtException', (err: any) => {
  console.error('❌ Uncaught Exception:', err?.message || err);
  console.error(err?.stack);
});

// Create HTTP server
const server = http.createServer(app);

// Allowed frontend origins (shared with Express CORS configuration)
const allowedOrigins = config.ALLOWED_ORIGINS;

// Create Socket.IO server with CORS
export const io = new Server(server, {
  cors: {
    origin: (origin, callback) => {
      // allow non-browser requests or requests without origin
      if (!origin) return callback(null, true);

      const normalizedOrigin = origin.replace(/\/+$/, '');
      if (allowedOrigins.includes(normalizedOrigin)) {
        return callback(null, true);
      }

      console.error(`❌ Socket.IO CORS blocked origin: ${origin}`);
      return callback(new Error('Not allowed by Socket.IO CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  },
  transports: ['websocket', 'polling'],
});

// Set Socket.IO instance globally
setSocketIO(io);

// Handle Socket.IO connections
io.on('connection', (socket) => {
  console.log('🔌 New client connected:', socket.id);

  socket.on('join', (data: { userId: string; role: string } | string) => {
    if (typeof data === 'string') {
      socket.join(data);
      console.log(`👤 User joined room: ${data}`);
    } else {
      const userRoom = `user_${data.userId}`;
      const roleRoom = `role_${data.role}`;
      socket.join(userRoom);
      socket.join(roleRoom);
      console.log(`👤 User joined rooms: ${userRoom}, ${roleRoom}`);
    }
  });

  socket.on('join_room', (room: string) => {
    socket.join(room);
    console.log(`👤 User joined room directly: ${room}`);
  });

  socket.on('join_property_requests', (data: { userId: string; userEmail?: string } | string) => {
    if (typeof data === 'string') {
      const room = `property_requests_${data}`;
      socket.join(room);
      console.log(`👤 User joined property requests room: ${room}`);
    } else {
      const room = `property_requests_${data.userId}`;
      socket.join(room);
      console.log(`👤 User joined property requests room: ${room} (${data.userEmail || 'no email'})`);
    }
  });

  socket.on('disconnect', () => {
    console.log('🔌 Client disconnected:', socket.id);
  });
});

// Railway, Render, and Azure require binding to 0.0.0.0 on the assigned PORT
const port: number = config.PORT;
const host: string = '0.0.0.0';

server.listen(port, host, () => {
  console.log('🚀 SeaHome Net Backend Server Started');
  console.log(`📍 Environment: ${config.NODE_ENV}`);
  console.log(`🌐 Server running on: http://${host}:${port}`);
  console.log(`🔌 Socket.IO enabled on: ws://${host}:${port}`);
  console.log(`🎨 Frontend URL: ${config.FRONTEND_URL}`);
  console.log(`🔗 Backend URL: ${config.BACKEND_URL}`);
  console.log(`🔧 Allowed origins:`, allowedOrigins);

  if (process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_PUBLIC_DOMAIN) {
    console.log(`🚂 Railway mode (${process.env.RAILWAY_ENVIRONMENT || 'production'})`);
    if (process.env.RAILWAY_PUBLIC_DOMAIN) {
      console.log(`🌍 Railway Public Domain: https://${process.env.RAILWAY_PUBLIC_DOMAIN}`);
    }
  } else if (process.env.RENDER) {
    console.log('☁️ Render mode');
  } else if (process.env.WEBSITE_HOSTNAME) {
    console.log('☁️ Azure App Service mode');
    console.log(`🌍 Website Hostname: ${process.env.WEBSITE_HOSTNAME}`);
  } else {
    console.log('🏠 Local development mode');
  }
});

// Graceful shutdown helper
let isShuttingDown = false;

const shutdown = async (reason: string, after?: () => void) => {
  if (isShuttingDown) return;
  isShuttingDown = true;

  const forceExitTimer = setTimeout(() => {
    console.warn('⚠️ Graceful shutdown timed out, forcing exit');
    if (after) after();
  }, 8000);
  forceExitTimer.unref();

  try {
    console.log(`🛑 ${reason} received, shutting down gracefully`);

    try {
      io.close();
    } catch (e) {
      // ignore
    }

    await new Promise<void>((resolve) => {
      server.close(() => {
        console.log('✅ HTTP server closed');
        resolve();
      });
    });

    try {
      if (mongoose.connection.readyState !== 0) {
        await mongoose.connection.close(false);
        console.log('✅ MongoDB connection closed');
      }
    } catch (e: any) {
      console.warn('⚠️ Error closing MongoDB connection:', e?.message || e);
    }
  } finally {
    clearTimeout(forceExitTimer);
    if (after) after();
  }
};

// Handle server errors
server.on('error', (error: NodeJS.ErrnoException) => {
  if (error.syscall !== 'listen') {
    throw error;
  }

  const bind = typeof port === 'string' ? 'Pipe ' + port : 'Port ' + port;

  switch (error.code) {
    case 'EACCES':
      console.error(`❌ ${bind} requires elevated privileges`);
      process.exit(1);
      break;
    case 'EADDRINUSE':
      console.error(`❌ ${bind} is already in use`);
      process.exit(1);
      break;
    default:
      throw error;
  }
});

// Graceful shutdown signals
process.on('SIGTERM', () => shutdown('SIGTERM', () => process.exit(0)));
process.on('SIGINT', () => shutdown('SIGINT', () => process.exit(0)));
process.once('SIGUSR2', () => shutdown('SIGUSR2', () => process.kill(process.pid, 'SIGUSR2')));