import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { JWTPayload } from '../types';
import config from '../config/environment.config';
import mongoose from 'mongoose';
import AuthSession from '../models/auth-session.model';
import TokenBlacklist from '../models/token-blacklist.model';
import User from '../models/user.model';
import FurnitureVendor from '../models/furniture-vendor.model';

// Extend Express Request interface to include user
declare global {
  namespace Express {
    interface Request {
      user?: JWTPayload;
    }
  }
}

interface AuthRequest extends Request {
  user?: any;
}

const normalizePayload = (payload: any) => {
  if (payload.type && !payload.role) payload.role = payload.type;
  // Older agent/vendor tokens use userId while user auth tokens use id.
  if (!payload.id && payload.userId) payload.id = payload.userId;
  if (!payload.userId && payload.id) payload.userId = payload.id;
  return payload;
};

export const authMiddleware = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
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
    const decoded = normalizePayload(jwt.verify(token, config.JWT_SECRET) as any);

    if (!decoded.id || !decoded.jti || !decoded.sid) {
      res.status(401).json({ success: false, message: 'Invalid or expired token' });
      return;
    }

    if (mongoose.connection.readyState !== 1) {
      res.status(503).json({ success: false, message: 'Database connection unavailable. Please try again later.' });
      return;
    }

    const [blacklisted, session] = await Promise.all([
      TokenBlacklist.exists({ jti: decoded.jti }),
      AuthSession.findOne({
        sessionId: decoded.sid,
        userId: decoded.id,
        active: true,
        expiresAt: { $gt: new Date() },
      }),
    ]);

    if (blacklisted || !session) {
      res.status(401).json({ success: false, message: 'Invalid or expired token' });
      return;
    }

    let account: any;
    if (decoded.role === 'furniture_vendor') {
      account = await FurnitureVendor.findById(decoded.id).select('isVerified isActive');
      if (!account || !account.isActive || !account.isVerified) {
        res.status(401).json({ success: false, message: 'Invalid or expired token' });
        return;
      }
    } else {
      account = await User.findById(decoded.id).select('role isVerified deletedAt tokenVersion');
      if (!account || account.deletedAt) {
        res.status(401).json({ success: false, message: 'Invalid or expired token' });
        return;
      }
    }

    const tokenVersion = Number(decoded.tokenVersion ?? 0);
    const accountTokenVersion = decoded.role === 'furniture_vendor'
      ? 0
      : Number(account.tokenVersion || 0);
    if (tokenVersion !== accountTokenVersion) {
      res.status(401).json({ success: false, message: 'Invalid or expired token' });
      return;
    }

    const accountRole = decoded.role === 'furniture_vendor'
      ? 'furniture_vendor'
      : account.role;
    if (decoded.role !== accountRole) {
      res.status(401).json({ success: false, message: 'Invalid or expired token' });
      return;
    }

    await AuthSession.updateOne(
      { _id: session._id },
      { $set: { lastUsedAt: new Date() } }
    );
    
    req.user = decoded as JWTPayload;
    next();
  } catch (error) {
    res.status(401).json({
      success: false,
      message: 'Invalid or expired token'
    });
    return;
  }
};

// Optional auth middleware - doesn't fail if no token, but sets user if token is valid
export const optionalAuth = (req: Request, res: Response, next: NextFunction): void => {
  try {
    const authHeader = req.headers.authorization;
    
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      try {
        const decoded = normalizePayload(jwt.verify(token, config.JWT_SECRET) as any);
        
        (req as any).user = decoded as JWTPayload;
      } catch (error) {
        // Invalid token, but continue without user (public access)
        (req as any).user = undefined;
      }
    }
    next();
  } catch (error) {
    // Continue without user (public access)
    next();
  }
};

export const isAdmin = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ message: 'Admin access only' });
  }
  next();
};

// Middleware to allow both admin and agent roles
export const isAdminOrAgent = (req: AuthRequest, res: Response, next: NextFunction) => {
  const userRole = req.user?.role;
  if (userRole !== 'admin' && userRole !== 'agent') {
    return res.status(403).json({ message: 'Admin or Agent access required' });
  }
  next();
};

export const requireRole = (roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      console.log('❌ requireRole: No user found in request');
      res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
      return;
    }

    // Check both role and type fields (for backward compatibility)
    const userRole = (req.user as any).role || (req.user as any).type;
    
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
