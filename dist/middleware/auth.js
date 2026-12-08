"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireRole = exports.isAdminOrAgent = exports.isAdmin = exports.optionalAuth = exports.authMiddleware = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const environment_config_1 = __importDefault(require("../config/environment.config"));
const authMiddleware = (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            res.status(401).json({
                success: false,
                message: 'Access token required'
            });
            return;
        }
        const token = authHeader.substring(7);
        const decoded = jsonwebtoken_1.default.verify(token, environment_config_1.default.JWT_SECRET);
        // Normalize the decoded token - handle both 'type' and 'role' fields
        // If token has 'type' field (from furniture vendor login), map it to 'role'
        if (decoded.type && !decoded.role) {
            decoded.role = decoded.type;
        }
        // Debug logging for role extraction
        console.log('🔍 authMiddleware - JWT decoded:', {
            id: decoded.id,
            role: decoded.role,
            type: decoded.type,
            allFields: Object.keys(decoded),
            fullDecoded: decoded
        });
        req.user = decoded;
        next();
    }
    catch (error) {
        res.status(401).json({
            success: false,
            message: 'Invalid or expired token'
        });
        return;
    }
};
exports.authMiddleware = authMiddleware;
// Optional auth middleware - doesn't fail if no token, but sets user if token is valid
const optionalAuth = (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            const token = authHeader.substring(7);
            try {
                const decoded = jsonwebtoken_1.default.verify(token, environment_config_1.default.JWT_SECRET);
                // Normalize the decoded token - handle both 'type' and 'role' fields
                if (decoded.type && !decoded.role) {
                    decoded.role = decoded.type;
                }
                req.user = decoded;
            }
            catch (error) {
                // Invalid token, but continue without user (public access)
                req.user = undefined;
            }
        }
        next();
    }
    catch (error) {
        // Continue without user (public access)
        next();
    }
};
exports.optionalAuth = optionalAuth;
const isAdmin = (req, res, next) => {
    var _a;
    if (((_a = req.user) === null || _a === void 0 ? void 0 : _a.role) !== 'admin') {
        return res.status(403).json({ message: 'Admin access only' });
    }
    next();
};
exports.isAdmin = isAdmin;
// Middleware to allow both admin and agent roles
const isAdminOrAgent = (req, res, next) => {
    var _a;
    const userRole = (_a = req.user) === null || _a === void 0 ? void 0 : _a.role;
    if (userRole !== 'admin' && userRole !== 'agent') {
        return res.status(403).json({ message: 'Admin or Agent access required' });
    }
    next();
};
exports.isAdminOrAgent = isAdminOrAgent;
const requireRole = (roles) => {
    return (req, res, next) => {
        if (!req.user) {
            console.log('❌ requireRole: No user found in request');
            res.status(401).json({
                success: false,
                message: 'Authentication required'
            });
            return;
        }
        // Check both role and type fields (for backward compatibility)
        const userRole = req.user.role || req.user.type;
        console.log('🔍 requireRole check:', {
            userRole,
            requiredRoles: roles,
            userObject: req.user,
            hasRole: userRole && roles.includes(userRole)
        });
        if (!userRole || !roles.includes(userRole)) {
            console.log('❌ requireRole: Insufficient permissions', {
                userRole,
                requiredRoles: roles
            });
            res.status(403).json({
                success: false,
                message: 'Insufficient permissions',
                debug: process.env.NODE_ENV === 'development' ? {
                    userRole,
                    requiredRoles: roles,
                    user: req.user
                } : undefined
            });
            return;
        }
        console.log('✅ requireRole: Access granted');
        next();
    };
};
exports.requireRole = requireRole;
