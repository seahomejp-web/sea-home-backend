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
exports.io = void 0;
const http_1 = __importDefault(require("http"));
const app_1 = __importDefault(require("./app"));
const socket_io_1 = require("socket.io");
const socket_1 = require("./utils/socket");
const environment_config_1 = __importDefault(require("./config/environment.config"));
const mongoose_1 = __importDefault(require("mongoose"));
// Log unhandled errors
process.on('unhandledRejection', (reason) => {
    console.error('❌ Unhandled Promise Rejection:', reason);
});
process.on('uncaughtException', (err) => {
    console.error('❌ Uncaught Exception:', (err === null || err === void 0 ? void 0 : err.message) || err);
    console.error(err === null || err === void 0 ? void 0 : err.stack);
});
// Create HTTP server
const server = http_1.default.createServer(app_1.default);
// Allowed frontend origins (shared with Express CORS configuration)
const allowedOrigins = environment_config_1.default.ALLOWED_ORIGINS;
// Create Socket.IO server with CORS
exports.io = new socket_io_1.Server(server, {
    cors: {
        origin: (origin, callback) => {
            // allow non-browser requests or requests without origin
            if (!origin)
                return callback(null, true);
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
(0, socket_1.setSocketIO)(exports.io);
// Handle Socket.IO connections
exports.io.on('connection', (socket) => {
    console.log('🔌 New client connected:', socket.id);
    socket.on('join', (data) => {
        if (typeof data === 'string') {
            socket.join(data);
            console.log(`👤 User joined room: ${data}`);
        }
        else {
            const userRoom = `user_${data.userId}`;
            const roleRoom = `role_${data.role}`;
            socket.join(userRoom);
            socket.join(roleRoom);
            console.log(`👤 User joined rooms: ${userRoom}, ${roleRoom}`);
        }
    });
    socket.on('join_room', (room) => {
        socket.join(room);
        console.log(`👤 User joined room directly: ${room}`);
    });
    socket.on('join_property_requests', (data) => {
        if (typeof data === 'string') {
            const room = `property_requests_${data}`;
            socket.join(room);
            console.log(`👤 User joined property requests room: ${room}`);
        }
        else {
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
const port = environment_config_1.default.PORT;
const host = '0.0.0.0';
server.listen(port, host, () => {
    console.log('🚀 SeaHome Net Backend Server Started');
    console.log(`📍 Environment: ${environment_config_1.default.NODE_ENV}`);
    console.log(`🌐 Server running on: http://${host}:${port}`);
    console.log(`🔌 Socket.IO enabled on: ws://${host}:${port}`);
    console.log(`🎨 Frontend URL: ${environment_config_1.default.FRONTEND_URL}`);
    console.log(`🔗 Backend URL: ${environment_config_1.default.BACKEND_URL}`);
    console.log(`🔧 Allowed origins:`, allowedOrigins);
    if (process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_PUBLIC_DOMAIN) {
        console.log(`🚂 Railway mode (${process.env.RAILWAY_ENVIRONMENT || 'production'})`);
        if (process.env.RAILWAY_PUBLIC_DOMAIN) {
            console.log(`🌍 Railway Public Domain: https://${process.env.RAILWAY_PUBLIC_DOMAIN}`);
        }
    }
    else if (process.env.RENDER) {
        console.log('☁️ Render mode');
    }
    else if (process.env.WEBSITE_HOSTNAME) {
        console.log('☁️ Azure App Service mode');
        console.log(`🌍 Website Hostname: ${process.env.WEBSITE_HOSTNAME}`);
    }
    else {
        console.log('🏠 Local development mode');
    }
});
// Graceful shutdown helper
let isShuttingDown = false;
const shutdown = (reason, after) => __awaiter(void 0, void 0, void 0, function* () {
    if (isShuttingDown)
        return;
    isShuttingDown = true;
    const forceExitTimer = setTimeout(() => {
        console.warn('⚠️ Graceful shutdown timed out, forcing exit');
        if (after)
            after();
    }, 8000);
    forceExitTimer.unref();
    try {
        console.log(`🛑 ${reason} received, shutting down gracefully`);
        try {
            exports.io.close();
        }
        catch (e) {
            // ignore
        }
        yield new Promise((resolve) => {
            server.close(() => {
                console.log('✅ HTTP server closed');
                resolve();
            });
        });
        try {
            if (mongoose_1.default.connection.readyState !== 0) {
                yield mongoose_1.default.connection.close(false);
                console.log('✅ MongoDB connection closed');
            }
        }
        catch (e) {
            console.warn('⚠️ Error closing MongoDB connection:', (e === null || e === void 0 ? void 0 : e.message) || e);
        }
    }
    finally {
        clearTimeout(forceExitTimer);
        if (after)
            after();
    }
});
// Handle server errors
server.on('error', (error) => {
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
