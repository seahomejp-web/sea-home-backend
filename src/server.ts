import http from 'http';
import app from './app';
import { Server } from 'socket.io';
import { setSocketIO } from './utils/socket';
import config from './config/environment.config';
import mongoose from 'mongoose';
import { recoverPendingPublications } from './services/n8nPropertyAutomation.service';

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

  socket.on('join', (data: { userId: string; role: string } | string) => {
    if (typeof data === 'string') {
      socket.join(data);
    } else {
      const userRoom = `user_${data.userId}`;
      const roleRoom = `role_${data.role}`;
      socket.join(userRoom);
      socket.join(roleRoom);
    }
  });

  socket.on('join_room', (room: string) => {
    socket.join(room);
  });

  socket.on('join_property_requests', (data: { userId: string; userEmail?: string } | string) => {
    if (typeof data === 'string') {
      const room = `property_requests_${data}`;
      socket.join(room);
    } else {
      const room = `property_requests_${data.userId}`;
      socket.join(room);
    }
  });

  socket.on('disconnect', () => {
  });
});

// Render requires binding to 0.0.0.0 on its assigned PORT.
const port: number = config.PORT;
const host: string = '0.0.0.0';

server.listen(port, host, () => {

  // Resume any durable 'pending' n8n publication jobs after a Railway restart
  const runRecovery = () => {
    void recoverPendingPublications().catch((err) => {
      console.error('⚠️ [n8nAutomation] Startup recovery error:', err?.message || err);
    });
  };
  if (mongoose.connection.readyState === 1) {
    runRecovery();
  } else {
    mongoose.connection.once('open', runRecovery);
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

    try {
      io.close();
    } catch (e) {
      // ignore
    }

    await new Promise<void>((resolve) => {
      server.close(() => {
        resolve();
      });
    });

    try {
      if (mongoose.connection.readyState !== 0) {
        await mongoose.connection.close(false);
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
