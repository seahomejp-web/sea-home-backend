import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { JWTPayload } from '../types';
import config from '../config/environment.config';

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

export const authMiddleware = (req: Request, res: Response, next: NextFunction): void => {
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
    const decoded = jwt.verify(token, config.JWT_SECRET) as any;
    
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
        const decoded = jwt.verify(token, config.JWT_SECRET) as any;
        
        // Normalize the decoded token - handle both 'type' and 'role' fields
        if (decoded.type && !decoded.role) {
          decoded.role = decoded.type;
        }
        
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