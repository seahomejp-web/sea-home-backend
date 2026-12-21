import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { logActivity } from '../utils/activityLogger';
import mongoose from 'mongoose';
import User from '../models/user.model';
import Company from '../models/company.model';
// Email delivery is handled by the frontend mail service.
import fetch from 'node-fetch';
import config from '../config/environment.config';
import AuthSession from '../models/auth-session.model';
import TokenBlacklist from '../models/token-blacklist.model';
import { createAuthCredentials, hashRefreshToken, isValidObjectId } from '../services/auth-token.service';
import { generateOtp, hashOtp, verifyOtp as verifyOtpHash } from '../services/otp.service';
import FurnitureVendor from '../models/furniture-vendor.model';

// Utility: normalize and decode email from clients that may send URL-encoded values
const normalizeEmail = (raw: unknown): string => {
  let value = String(raw || '').trim().toLowerCase();
  try {
    value = decodeURIComponent(value);
  } catch {
    // ignore decode errors
  }
  return value;
};

const isPlaceholderValue = (val: string): boolean => {
  const lower = val.trim().toLowerCase();
  return (
    !lower ||
    lower.startsWith('your-') ||
    lower.includes('example.com') ||
    lower === 'changeme'
  );
};

const isProductionEnv = (): boolean => config.NODE_ENV === 'production';

const generateOTP = () => generateOtp();

const buildWelcomeOtpEmail = (params: { name?: string; email: string; otp: string }) => {
  const name = (params.name || '').trim() || 'there';
  const otp = params.otp;
  const supportEmail = process.env.SUPPORT_EMAIL || 'support@seahomenet.com';
  const year = new Date().getFullYear();

  const subject = 'Welcome to SeaHomeNet — Verify your email';
  const text = `Welcome to SeaHomeNet!\n\nYour verification code is: ${otp}\n\nThis code expires in 10 minutes.\n\nIf you didn’t request this, you can ignore this email.\n\n— SeaHomeNet`;

  const html = `
  <!doctype html>
  <html>
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>${subject}</title>
    </head>
    <body style="margin:0;padding:0;background:#f6f7fb;font-family:Arial,Helvetica,sans-serif;">
      <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">
        Your SeaHomeNet verification code is ${otp}. Expires in 10 minutes.
      </div>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f6f7fb;padding:24px 12px;">
        <tr>
          <td align="center">
            <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 10px 30px rgba(0,0,0,0.08);">
              <tr>
                <td style="padding:22px 24px;background:linear-gradient(135deg,#dc2626,#ef4444);color:#ffffff;">
                  <div style="font-size:20px;font-weight:700;letter-spacing:0.5px;">SEA HOME NET</div>
                  <div style="font-size:12px;opacity:0.9;margin-top:6px;">Your dream home in Japan</div>
                </td>
              </tr>
              <tr>
                <td style="padding:28px 24px 10px 24px;color:#111827;">
                  <div style="font-size:18px;font-weight:700;margin-bottom:10px;">Welcome, ${name}!</div>
                  <div style="font-size:14px;line-height:1.6;color:#374151;">
                    Thanks for signing up for <b>SeaHomeNet</b>. To complete your registration, please verify your email using the code below:
                  </div>
                </td>
              </tr>
              <tr>
                <td align="center" style="padding:18px 24px 6px 24px;">
                  <div style="font-size:12px;color:#6b7280;margin-bottom:10px;">Verification code (expires in 10 minutes)</div>
                  <div style="display:inline-block;padding:14px 18px;border-radius:12px;background:#111827;color:#ffffff;font-size:26px;letter-spacing:6px;font-weight:800;">
                    ${otp}
                  </div>
                </td>
              </tr>
              <tr>
                <td style="padding:18px 24px 26px 24px;color:#374151;font-size:13px;line-height:1.6;">
                  If you didn’t request this, you can safely ignore this email.
                  <br/><br/>
                  Need help? Contact us at <a href="mailto:${supportEmail}" style="color:#dc2626;text-decoration:none;">${supportEmail}</a>.
                </td>
              </tr>
              <tr>
                <td style="padding:16px 24px;background:#f9fafb;color:#6b7280;font-size:12px;line-height:1.5;">
                  © ${year} SeaHomeNet. All rights reserved.
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
  </html>
  `;

  return { subject, html, text };
};

// sendOtpToEmail removed — OTP emails are dispatched by the frontend mail service.

// Auth validation & brute-force rate limiting helpers
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_REGEX = /^[+]?[0-9\s\-()]{7,20}$/;
const LOGIN_RATE_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 10;
const loginAttemptsMap = new Map<string, { count: number; resetAt: number }>();

const sanitizeText = (val: unknown): string =>
  String(val || '').replace(/[<>]/g, '').trim();

const getLoginAttemptKey = (req: Request, email: string): string => {
  const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.ip || 'unknown';
  return `${ip}:${email}`;
};

const checkLoginRateLimit = (key: string): { blocked: boolean; retryAfterMinutes: number } => {
  const now = Date.now();
  const entry = loginAttemptsMap.get(key);
  if (!entry || now > entry.resetAt) {
    return { blocked: false, retryAfterMinutes: 0 };
  }
  if (entry.count >= MAX_LOGIN_ATTEMPTS) {
    return { blocked: true, retryAfterMinutes: Math.max(1, Math.ceil((entry.resetAt - now) / 60000)) };
  }
  return { blocked: false, retryAfterMinutes: 0 };
};

const recordFailedLogin = (key: string): void => {
  const now = Date.now();
  const entry = loginAttemptsMap.get(key);
  if (!entry || now > entry.resetAt) {
    loginAttemptsMap.set(key, { count: 1, resetAt: now + LOGIN_RATE_WINDOW_MS });
  } else {
    entry.count += 1;
    loginAttemptsMap.set(key, entry);
  }
};

const clearLoginAttempts = (key: string): void => {
  loginAttemptsMap.delete(key);
};

export const register = async (req: Request, res: Response) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      console.error('❌ Database not connected. ReadyState:', mongoose.connection.readyState);
      return res.status(503).json({
        success: false,
        message: 'Database connection unavailable. Please try again later.'
      });
    }

    const { email, password, name, visaType, phone, role } = req.body;
    const normalizedEmail = normalizeEmail(email);
    const trimmedPhone = typeof phone === 'string' ? phone.trim() : '';

    let createdByUser: string | null = null;
    try {
      const authHeader = String((req.headers as any)?.authorization || '');
      if (authHeader.toLowerCase().startsWith('bearer ')) {
        const token = authHeader.slice(7).trim();
        const decoded = jwt.verify(token, config.JWT_SECRET) as any;
        if (decoded?.role === 'user' && decoded?.id) {
          createdByUser = String(decoded.id);
        }
      }
    } catch {
      createdByUser = null;
    }

    if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address'
      });
    }

    if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
      return res.status(400).json({
        success: false,
        message: 'Password must be between 8 and 128 characters'
      });
    }

    if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      return res.status(400).json({
        success: false,
        message: 'Password must contain at least one letter and one number'
      });
    }

    if (!trimmedPhone || !PHONE_REGEX.test(trimmedPhone)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid phone number (7–20 digits)'
      });
    }

    // Prevent privilege escalation: public registration only allows 'user' or 'company'
    const safeRole = role === 'company' ? 'company' : 'user';

    const existing = await User.findOne({ email: normalizedEmail });
    if (existing && existing.isVerified && !existing.deletedAt) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists. Please log in.'
      });
    }

    const hashed = await bcrypt.hash(password, 10);
    const otp = generateOTP();
    const otpExpiry = new Date(Date.now() + 10 * 60 * 1000);

    let userName = sanitizeText(name);
    if (!userName) {
      userName = normalizedEmail.split('@')[0];
      console.warn('⚠️ Name not provided, using email prefix:', userName);
    } else if (userName.length < 2 || userName.length > 80) {
      return res.status(400).json({
        success: false,
        message: 'Name must be between 2 and 80 characters'
      });
    }

    let user: any;
    const isReRegistration = Boolean(existing);

    if (existing) {
      // Allow re-registering an unverified (or soft-deleted) account by refreshing OTP and credentials
      existing.name = userName;
      existing.password = hashed;
      existing.role = safeRole as any;
      existing.otp = hashOtp(otp);
      existing.otpExpiry = otpExpiry;
      existing.isVerified = false;
      existing.deletedAt = undefined;
      if (visaType) existing.visaType = visaType;
      if (trimmedPhone) existing.phone = trimmedPhone;
      if (createdByUser) existing.createdByUser = createdByUser;
      user = await existing.save();
    } else {
      const createPayload: any = {
        email: normalizedEmail,
        password: hashed,
        name: userName,
        role: safeRole,
        otp: hashOtp(otp),
        otpExpiry,
        isVerified: false,
        ...(visaType ? { visaType } : {}),
        ...(trimmedPhone ? { phone: trimmedPhone } : {}),
        ...(createdByUser ? { createdByUser } : {}),
      };

      Object.keys(createPayload).forEach((key) => {
        if (
          createPayload[key] === undefined ||
          createPayload[key] === null ||
          createPayload[key] === ''
        ) {
          delete createPayload[key];
        }
      });

      user = await User.create(createPayload);
    }

    const dbName = mongoose.connection.db?.databaseName || 'sea-home-net';
    const dbHost = mongoose.connection.host || 'localhost';
    const dbPort = mongoose.connection.port || 27017;

    const savedUser = await User.findById(user._id);
    if (!savedUser) {
      console.error('❌ CRITICAL: User was not saved to MongoDB!');
      return res.status(500).json({
        success: false,
        message: 'Failed to save user data. Please try again.',
      });
    }

    // Email delivery is handled by the frontend mail service using the response payload
    const responseData: any = {
      success: true,
      message: 'User registered successfully. Please check your email for the verification code.',
      data: {
        userId: user._id,
        email: user.email,
        name: user.name,
        role: user.role,
        isVerified: user.isVerified,
        otp,
        emailSent: false,
        emailPayload: {
          type: 'verify_otp',
          to: user.email,
          userName: user.name,
          otp,
        },
      }
    };

    if (!isProductionEnv()) {
      responseData.data.otpExpiry = user.otpExpiry;
    }

    return res.status(isReRegistration ? 200 : 201).json(responseData);
  } catch (err: any) {
    console.error('❌ Registration error:', err);
    console.error('❌ Duplicate debug:', {
      code: err?.code,
      message: err?.message,
      keyPattern: err?.keyPattern,
      keyValue: err?.keyValue,
      index: err?.index,
      errorResponse: err?.errorResponse,
    });

    if (err.code === 11000 || String(err?.message || '').includes('duplicate')) {
      return res.status(400).json({
        success: false,
        message: 'Email already exists. Please use a different email or try logging in.'
      });
    }

    if (err.name === 'ValidationError') {
      const validationErrors = Object.values(err.errors || {})
        .map((e: any) => e.message)
        .join(', ');

      return res.status(400).json({
        success: false,
        message: `Validation error: ${validationErrors}`,
        error: process.env.NODE_ENV === 'development' ? err.message : undefined
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Registration failed',
      error: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
    });
  }
};

export const login = async (req: Request, res: Response) => {
  try {

    const { email, password } = req.body;
    const normalizedEmail = normalizeEmail(email);

    if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail) || typeof password !== 'string' || !password || password.length > 128) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email and password'
      });
    }

    const attemptKey = getLoginAttemptKey(req, normalizedEmail);
    const rateCheck = checkLoginRateLimit(attemptKey);
    if (rateCheck.blocked) {
      return res.status(429).json({
        success: false,
        message: `Too many failed login attempts. Please try again in ${rateCheck.retryAfterMinutes} minute(s).`
      });
    }

    const user = await User.findOne({ email: normalizedEmail, deletedAt: null });

    if (!user) {
      recordFailedLogin(attemptKey);
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      recordFailedLogin(attemptKey);
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    clearLoginAttempts(attemptKey);

    if (user.isActive === false) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been disabled by your company. Please contact your company administrator.',
      });
    }

    const userRoleString = String(user.role || '');
    const isFurnitureVendor = userRoleString.toLowerCase() === 'furniture_vendor';
    const privilegedRoles = ['admin', 'agent', 'marketing', 'company_agent'];
    const isPrivilegedRole = privilegedRoles.includes(userRoleString);

    if (isFurnitureVendor) {
      user.isVerified = true;
      user.otp = null;
      user.otpExpiry = null;
      await user.save();
    } else if (!user.isVerified && !isPrivilegedRole) {
      const otpToSend = generateOTP();
      user.otp = hashOtp(otpToSend);
      user.otpExpiry = new Date(Date.now() + 10 * 60 * 1000);
      await user.save();

      return res.status(403).json({
        success: false,
        message: 'Please verify your email before logging in. A verification code is being sent to your email.',
        code: 'EMAIL_NOT_VERIFIED',
        email: user.email,
        otp: otpToSend,
        emailSent: false,
        emailPayload: {
          type: 'verify_otp',
          to: user.email,
          userName: user.name,
          otp: otpToSend,
        },
      });
    } else if (!user.isVerified && isPrivilegedRole) {
      user.isVerified = true;
      user.otp = null;
      user.otpExpiry = null;
      await user.save();
    }

    const sessionId = crypto.randomUUID();
    const credentials = createAuthCredentials({
      userId: String(user._id),
      role: user.role,
      tokenVersion: Number(user.tokenVersion || 0),
      sessionId,
      secret: config.JWT_SECRET,
    });

    await AuthSession.create({
      userId: user._id,
      sessionId,
      refreshTokenHash: credentials.refreshTokenHash,
      active: true,
      expiresAt: credentials.refreshExpiresAt,
      lastUsedAt: new Date(),
      userAgent: String(req.headers['user-agent'] || ''),
      ipAddress: String(req.ip || ''),
    });

    await logActivity({
      actorId: user._id as any,
      actorRole: user.role,
      actorName: user.name || user.email,
      targetUserId: user.role === 'user' ? (user._id as any) : undefined,
      targetCompanyId:
        user.role === 'company'
          ? (user._id as any)
          : user.role === 'company_agent' && user.parentCompanyId
          ? (user.parentCompanyId as any)
          : undefined,
      category: 'auth',
      action: 'login',
      title: 'Account Logged In',
      description: `${user.name || user.email} logged in to SeaHome (${user.role}).`,
    });

    return res.json({
      success: true,
      token: credentials.accessToken,
      accessToken: credentials.accessToken,
      refreshToken: credentials.refreshToken,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isVerified: user.isVerified,
        avatar: user.avatar || null,
        phone: user.phone || '',
        address: user.address || '',
        position: user.position || '',
        isActive: user.isActive !== false,
        parentCompanyId: user.parentCompanyId ? String(user.parentCompanyId) : null,
        agentPermissions:
          user.role === 'company_agent'
            ? user.agentPermissions || {
                overview: true,
                properties: false,
                appliedProperties: false,
                propertyRequests: false,
                visitRequests: false,
                settings: false,
              }
            : undefined,
      }
    });
  } catch (err: any) {
    console.error('Login error:', err.message, err.stack);
    return res.status(500).json({
      success: false,
      message: 'Login failed',
      error: err.message
    });
  }
};

export const logout = async (req: Request, res: Response) => {
  try {
    const payload = (req as any).user;
    if (!payload?.id || !payload?.sid || !payload?.jti) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }

    const expiresAt = payload.exp ? new Date(payload.exp * 1000) : new Date(Date.now() + 15 * 60 * 1000);
    await Promise.all([
      AuthSession.updateOne(
        { sessionId: payload.sid, userId: payload.id },
        { $set: { active: false, revokedAt: new Date() } }
      ),
      TokenBlacklist.updateOne(
        { jti: payload.jti },
        {
          $setOnInsert: {
            jti: payload.jti,
            userId: payload.id,
            reason: 'logout',
            expiresAt,
          },
        },
        { upsert: true }
      ),
    ]);

    return res.clearCookie('token').json({ success: true, message: 'Logged out' });
  } catch (error) {
    console.error('Logout error:', error);
    return res.status(500).json({ success: false, message: 'Logout failed' });
  }
};

export const logoutAll = async (req: Request, res: Response) => {
  try {
    const payload = (req as any).user;
    if (!payload?.id) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }
    if (!isValidObjectId(payload.id)) {
      return res.status(400).json({ success: false, message: 'Invalid user session' });
    }

    const revoke = [
      AuthSession.updateMany(
        { userId: payload.id, active: true },
        { $set: { active: false, revokedAt: new Date() } }
      ),
    ] as any[];
    if (payload.jti) {
      const expiresAt = payload.exp ? new Date(payload.exp * 1000) : new Date(Date.now() + 15 * 60 * 1000);
      revoke.push(
        TokenBlacklist.updateOne(
          { jti: payload.jti },
          { $setOnInsert: { jti: payload.jti, userId: payload.id, reason: 'logout_all', expiresAt } },
          { upsert: true }
        )
      );
    }
    if (payload.role !== 'furniture_vendor') {
      revoke.push(
        User.updateOne(
          { _id: payload.id },
          { $inc: { tokenVersion: 1 } }
        )
      );
    }
    await Promise.all(revoke);

    return res.clearCookie('token').json({ success: true, message: 'Logged out from all devices' });
  } catch (error) {
    console.error('Logout all error:', error);
    return res.status(500).json({ success: false, message: 'Logout failed' });
  }
};

export const refresh = async (req: Request, res: Response) => {
  try {
    const supplied = String(req.body?.refreshToken || '').trim();
    if (!supplied) {
      return res.status(400).json({ success: false, message: 'Refresh token required' });
    }

    const separatorIndex = supplied.indexOf('.');
    if (separatorIndex < 1) {
      return res.status(401).json({ success: false, message: 'Invalid refresh token' });
    }
    const decoded = jwt.verify(supplied.slice(separatorIndex + 1), config.JWT_SECRET) as any;
    if (decoded.type !== 'refresh' || !decoded.id || !decoded.sid) {
      return res.status(401).json({ success: false, message: 'Invalid refresh token' });
    }
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ success: false, message: 'Database connection unavailable' });
    }

    const refreshTokenHash = hashRefreshToken(supplied);
    const session = await AuthSession.findOne({
      sessionId: decoded.sid,
      userId: decoded.id,
      active: true,
      expiresAt: { $gt: new Date() },
      refreshTokenHash,
    });

    if (!session) {
      return res.status(401).json({ success: false, message: 'Refresh token has been revoked or reused' });
    }

    let account: any;
    let accountRole = decoded.role;
    let accountTokenVersion = Number(decoded.tokenVersion ?? 0);

    if (decoded.role === 'furniture_vendor') {
      account = await FurnitureVendor.findById(decoded.id).select('isVerified isActive');
      accountTokenVersion = 0;
      if (!account || !account.isActive || !account.isVerified) {
        await AuthSession.updateOne({ _id: session._id }, { $set: { active: false, revokedAt: new Date() } });
        return res.status(401).json({ success: false, message: 'Invalid refresh token' });
      }
    } else {
      account = await User.findById(decoded.id).select('role isVerified deletedAt tokenVersion');
      if (!account || account.deletedAt) {
        await AuthSession.updateOne({ _id: session._id }, { $set: { active: false, revokedAt: new Date() } });
        return res.status(401).json({ success: false, message: 'Invalid refresh token' });
      }
      accountRole = account.role;
      accountTokenVersion = Number(account.tokenVersion || 0);
    }

    if (
      accountRole !== decoded.role ||
      Number(decoded.tokenVersion ?? 0) !== accountTokenVersion
    ) {
      await AuthSession.updateOne({ _id: session._id }, { $set: { active: false, revokedAt: new Date() } });
      return res.status(401).json({ success: false, message: 'Invalid refresh token' });
    }

    const credentials = createAuthCredentials({
      userId: String(account._id),
      role: accountRole,
      tokenVersion: accountTokenVersion,
      sessionId: decoded.sid,
      secret: config.JWT_SECRET,
    });

    const rotated = await AuthSession.findOneAndUpdate(
      { _id: session._id, refreshTokenHash, active: true },
      {
        $set: {
          refreshTokenHash: credentials.refreshTokenHash,
          expiresAt: credentials.refreshExpiresAt,
          lastUsedAt: new Date(),
        },
      },
      { new: true }
    );

    if (!rotated) {
      return res.status(401).json({ success: false, message: 'Refresh token reuse detected' });
    }

    return res.json({
      success: true,
      token: credentials.accessToken,
      accessToken: credentials.accessToken,
      refreshToken: credentials.refreshToken,
    });
  } catch (error: any) {
    if (error?.name === 'JsonWebTokenError' || error?.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, message: 'Invalid or expired refresh token' });
    }
    console.error('Refresh token error:', error);
    return res.status(500).json({ success: false, message: 'Token refresh failed' });
  }
};

export const debugUserStatus = async (req: Request, res: Response) => {
  try {
    const normalizedEmail = normalizeEmail(req.body?.email);
    const user = await User.findOne({ email: normalizedEmail, deletedAt: null });

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    return res.json({
      success: true,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isVerified: user.isVerified,
        otpExpiry: user.otpExpiry
      }
    });
  } catch (err: any) {
    console.error('Debug user status error:', err.message);
    return res.status(500).json({ success: false, message: 'Debug failed', error: err.message });
  }
};

export const testBackend = async (_req: Request, res: Response) => {
  return res.json({
    success: true,
    message: 'Backend is updated',
    timestamp: new Date().toISOString(),
    version: '2.2.0'
  });
};

export const testEmailVerification = async (_req: Request, res: Response) => {
  return res.status(403).json({
    success: false,
    message: 'Please verify your email before logging in',
    code: 'EMAIL_NOT_VERIFIED',
    email: 'test@example.com'
  });
};

export const testLoginWithUnverifiedUser = async (req: Request, res: Response) => {
  try {
    const normalizedEmail = normalizeEmail(req.body?.email);
    const { password } = req.body;

    const user = await User.findOne({ email: normalizedEmail, deletedAt: null });

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid password' });
    }

    user.isVerified = false;
    await user.save();

    return res.status(403).json({
      success: false,
      message: 'Please verify your email before logging in',
      code: 'EMAIL_NOT_VERIFIED',
      email: user.email
    });
  } catch (error) {
    console.error('Test login error:', error);
    return res.status(500).json({
      success: false,
      message: 'Test failed',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

export const forgotPassword = async (req: Request, res: Response) => {
  try {
    const normalizedEmail = normalizeEmail(req.body?.email);
    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(404).json({ success: false, message: 'Email not found' });
    }

    const token = crypto.randomBytes(20).toString('hex');
    const expiry = new Date(Date.now() + 3600000);

    user.resetToken = hashRefreshToken(token);
    user.resetTokenExpiry = expiry;
    await user.save();

    return res.json({
      success: true,
      message: 'Reset token generated',
      emailPayload: {
        type: 'password_reset',
        to: user.email,
        userName: user.name,
        token,
      },
    });
  } catch {
    return res.status(500).json({ success: false, message: 'Failed to process reset request' });
  }
};

export const resetPassword = async (req: Request, res: Response) => {
  try {
    const { token, newPassword } = req.body;

    const user = await User.findOne({
      resetToken: hashRefreshToken(token),
      resetTokenExpiry: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid or expired token' });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    user.resetToken = null;
    user.resetTokenExpiry = null;
    user.tokenVersion = Number(user.tokenVersion || 0) + 1;
    await user.save();
    await AuthSession.updateMany(
      { userId: user._id, active: true },
      { $set: { active: false, revokedAt: new Date() } }
    );

    return res.json({ success: true, message: 'Password updated successfully' });
  } catch {
    return res.status(500).json({ success: false, message: 'Failed to reset password' });
  }
};

export const resendOtp = async (req: Request, res: Response) => {
  try {
    const normalizedEmail = normalizeEmail(req.body?.email);
    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const otp = generateOTP();
    user.otp = hashOtp(otp);
    user.otpExpiry = new Date(Date.now() + 10 * 60 * 1000);
    await user.save();

    return res.json({
      success: true,
      emailSent: false,
      otp,
      message: 'Verification code generated.',
      emailPayload: {
        type: 'verify_otp',
        to: normalizedEmail,
        userName: user.name,
        otp,
      },
    });
  } catch {
    return res.status(500).json({ success: false, message: 'Failed to process resend OTP' });
  }
};

export const verifyOtp = async (req: Request, res: Response) => {
  try {
    const submittedOtp = String(req.body?.otp || '').trim();
    const normalizedEmail = normalizeEmail(req.body?.email);

    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const isOtpInvalid = !user.otp || !verifyOtpHash(submittedOtp, String(user.otp));
    const isOtpExpired = !user.otpExpiry || user.otpExpiry < new Date();

    if (isOtpInvalid || isOtpExpired) {
      const newOtp = generateOTP();
      user.otp = hashOtp(newOtp);
      user.otpExpiry = new Date(Date.now() + 10 * 60 * 1000);
      await user.save();

      return res.status(400).json({
        success: false,
        message: 'Invalid or expired OTP. A new OTP is being sent to your email.',
        newOtpSent: true,
        otp: newOtp,
        emailSent: false,
        emailPayload: {
          type: 'verify_otp',
          to: normalizedEmail,
          userName: user.name,
          otp: newOtp,
        },
      });
    }

    user.isVerified = true;
    user.otp = null;
    user.otpExpiry = null;
    await user.save();

    return res.json({
      success: true,
      message: 'User verified successfully',
      data: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isVerified: user.isVerified,
      }
    });
  } catch (error) {
    console.error('❌ OTP verification error:', error);
    return res.status(500).json({ success: false, message: 'OTP verification failed' });
  }
};

export const sendPhoneOtp = async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const userId = user?.userId || user?.id || user?._id;
    const { phone } = req.body;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'User not authenticated'
      });
    }

    if (!phone) {
      return res.status(400).json({
        success: false,
        message: 'Phone number is required'
      });
    }

    const phoneRegex = /^\+?[1-9]\d{1,14}$/;
    if (!phoneRegex.test(String(phone).replace(/\s|-|\(|\)/g, ''))) {
      return res.status(400).json({
        success: false,
        message: 'Invalid phone number format'
      });
    }

    const userDoc = await User.findById(userId);
    if (!userDoc) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const phoneOtp = generateOTP();
    userDoc.phoneOtp = hashOtp(phoneOtp);
    userDoc.phoneOtpExpiry = new Date(Date.now() + 10 * 60 * 1000);
    userDoc.phone = phone;
    await userDoc.save();

    if (process.env.NODE_ENV !== 'production') {
      return res.json({
        success: true,
        message: 'OTP sent to phone number',
      });
    }

    return res.json({ success: true, message: 'OTP sent to phone number' });
  } catch (error: any) {
    console.error('❌ Send phone OTP error:', error);
    return res.status(500).json({ success: false, message: 'Failed to send phone OTP' });
  }
};

export const verifyPhoneOtp = async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const userId = user?.userId || user?.id || user?._id;
    const { otp } = req.body;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'User not authenticated'
      });
    }

    if (!otp) {
      return res.status(400).json({
        success: false,
        message: 'OTP is required'
      });
    }

    const userDoc = await User.findById(userId);
    if (!userDoc) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const isOtpInvalid = !userDoc.phoneOtp || !verifyOtpHash(String(otp).trim(), String(userDoc.phoneOtp));
    const isOtpExpired = !userDoc.phoneOtpExpiry || userDoc.phoneOtpExpiry < new Date();

    if (isOtpInvalid || isOtpExpired) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired OTP. Please request a new one.'
      });
    }

    userDoc.phoneVerified = true;
    userDoc.phoneOtp = null;
    userDoc.phoneOtpExpiry = null;
    await userDoc.save();

    return res.json({
      success: true,
      message: 'Phone verified successfully',
      data: {
        phone: userDoc.phone,
        phoneVerified: true
      }
    });
  } catch (error: any) {
    console.error('❌ Verify phone OTP error:', error);
    return res.status(500).json({ success: false, message: 'Failed to verify phone OTP' });
  }
};

export const googleAuth = async (req: Request, res: Response) => {
  try {
    const { accessToken, role } = req.body;
    const safeRole: 'user' | 'company' = role === 'company' ? 'company' : 'user';

    if (!accessToken) {
      return res.status(400).json({
        success: false,
        message: 'Google access token is required'
      });
    }

    const googleResponse = await fetch(
      `https://www.googleapis.com/oauth2/v2/userinfo?access_token=${accessToken}`
    );

    if (!googleResponse.ok) {
      return res.status(401).json({
        success: false,
        message: 'Invalid Google access token'
      });
    }

    const googleUser = await googleResponse.json() as {
      id: string;
      email: string;
      name: string;
      picture?: string;
      verified_email?: boolean;
    };

    if (!googleUser.email) {
      return res.status(400).json({
        success: false,
        message: 'Email not provided by Google'
      });
    }

    const normalizedEmail = normalizeEmail(googleUser.email);
    let user = await User.findOne({ email: normalizedEmail, deletedAt: null });

    if (user) {
      if ((user as any).isActive === false) {
        return res.status(403).json({
          success: false,
          message: 'Your account has been disabled. Please contact your administrator.',
        });
      }
      user.isVerified = true;
      user.otp = null;
      user.otpExpiry = null;
      if (googleUser.picture && !user.avatar) {
        user.avatar = googleUser.picture;
      }
      await user.save();
    } else {
      const randomPassword = crypto.randomBytes(32).toString('hex');
      const hashedPassword = await bcrypt.hash(randomPassword, 10);

      user = await User.create({
        email: normalizedEmail,
        password: hashedPassword,
        name: googleUser.name || normalizedEmail.split('@')[0],
        role: safeRole,
        isVerified: true,
        otp: null,
        otpExpiry: null,
        avatar: googleUser.picture || undefined,
      });

      if (safeRole === 'company') {
        const existingCompany = await Company.findOne({ user: user._id });
        if (!existingCompany) {
          await Company.create({
            user: user._id,
            name: user.name,
            email: user.email,
            logo: user.avatar || '',
            status: 'approved',
          });
        }
      }
    }

    const sessionId = crypto.randomUUID();
    const credentials = createAuthCredentials({
      userId: String(user._id),
      role: user.role,
      tokenVersion: Number(user.tokenVersion || 0),
      sessionId,
      secret: config.JWT_SECRET,
    });

    await AuthSession.create({
      userId: user._id,
      sessionId,
      refreshTokenHash: credentials.refreshTokenHash,
      active: true,
      expiresAt: credentials.refreshExpiresAt,
      lastUsedAt: new Date(),
      userAgent: String(req.headers['user-agent'] || ''),
      ipAddress: String(req.ip || ''),
    });

    return res.json({
      success: true,
      message: 'Google authentication successful',
      token: credentials.accessToken,
      accessToken: credentials.accessToken,
      refreshToken: credentials.refreshToken,
      user: {
        _id: user._id,
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
        isVerified: user.isVerified,
        avatar: user.avatar || undefined,
        parentCompanyId: (user as any).parentCompanyId ? String((user as any).parentCompanyId) : null,
        agentPermissions: (user as any).agentPermissions || undefined,
        isActive: (user as any).isActive !== false,
      }
    });
  } catch (error: any) {
    console.error('❌ Google OAuth error:', error);
    return res.status(500).json({
      success: false,
      message: 'Google authentication failed',
      error: error.message
    });
  }
};