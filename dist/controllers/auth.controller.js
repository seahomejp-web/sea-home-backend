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
exports.googleAuth = exports.verifyPhoneOtp = exports.sendPhoneOtp = exports.verifyOtp = exports.resendOtp = exports.resetPassword = exports.forgotPassword = exports.testLoginWithUnverifiedUser = exports.testEmailVerification = exports.testBackend = exports.debugUserStatus = exports.logout = exports.login = exports.register = void 0;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const crypto_1 = __importDefault(require("crypto"));
const mongoose_1 = __importDefault(require("mongoose"));
const user_model_1 = __importDefault(require("../models/user.model"));
const nodemailer_1 = __importDefault(require("nodemailer"));
const node_fetch_1 = __importDefault(require("node-fetch"));
const environment_config_1 = __importDefault(require("../config/environment.config"));
// Utility: normalize and decode email from clients that may send URL-encoded values
const normalizeEmail = (raw) => {
    let value = String(raw || '').trim().toLowerCase();
    try {
        value = decodeURIComponent(value);
    }
    catch (_a) {
        // ignore decode errors
    }
    return value;
};
const isPlaceholderValue = (val) => {
    const lower = val.trim().toLowerCase();
    return (!lower ||
        lower.startsWith('your-') ||
        lower.includes('example.com') ||
        lower === 'changeme');
};
const isProductionEnv = () => environment_config_1.default.NODE_ENV === 'production';
const createTransporter = () => {
    const user = String(process.env.SMTP_USER || '').trim();
    const pass = String(process.env.SMTP_PASS || '').trim();
    if (isPlaceholderValue(user) || isPlaceholderValue(pass))
        return null;
    const isProduction = isProductionEnv();
    const host = String(process.env.SMTP_HOST || '').trim();
    const port = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : undefined;
    const secure = process.env.SMTP_SECURE !== undefined && process.env.SMTP_SECURE !== ''
        ? String(process.env.SMTP_SECURE).toLowerCase() === 'true'
        : port === 465;
    const service = String(process.env.SMTP_SERVICE || '').trim();
    const transportOptions = host
        ? {
            host,
            port: port || (secure ? 465 : 587),
            secure,
            auth: { user, pass },
        }
        : {
            service: service || 'Gmail',
            auth: { user, pass },
        };
    if (!isProduction) {
        transportOptions.tls = { rejectUnauthorized: false };
    }
    return nodemailer_1.default.createTransport(transportOptions);
};
const generateOTP = () => Math.floor(100000 + Math.random() * 900000).toString();
const getMailFrom = () => {
    return (process.env.SMTP_FROM ||
        process.env.MAIL_FROM ||
        (process.env.SMTP_USER
            ? `SeaHomeNet <${process.env.SMTP_USER}>`
            : 'SeaHomeNet <no-reply@seahomenet.com>'));
};
const buildWelcomeOtpEmail = (params) => {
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
const sendOtpToEmail = (params) => __awaiter(void 0, void 0, void 0, function* () {
    const transporter = createTransporter();
    if (!transporter) {
        const err = new Error('Email service is not configured (missing SMTP_USER/SMTP_PASS)');
        err.code = 'EMAIL_NOT_CONFIGURED';
        throw err;
    }
    const { subject, html, text } = buildWelcomeOtpEmail(params);
    yield transporter.sendMail({
        from: getMailFrom(),
        to: params.email,
        subject,
        text,
        html,
        replyTo: process.env.REPLY_TO || process.env.SUPPORT_EMAIL || undefined,
    });
});
const register = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    try {
        if (mongoose_1.default.connection.readyState !== 1) {
            console.error('❌ Database not connected. ReadyState:', mongoose_1.default.connection.readyState);
            return res.status(503).json({
                success: false,
                message: 'Database connection unavailable. Please try again later.'
            });
        }
        const { email, password, name, visaType, phone, role } = req.body;
        const normalizedEmail = normalizeEmail(email);
        let createdByUser = null;
        try {
            const authHeader = String(((_a = req.headers) === null || _a === void 0 ? void 0 : _a.authorization) || '');
            if (authHeader.toLowerCase().startsWith('bearer ')) {
                const token = authHeader.slice(7).trim();
                const decoded = jsonwebtoken_1.default.verify(token, environment_config_1.default.JWT_SECRET);
                if ((decoded === null || decoded === void 0 ? void 0 : decoded.role) === 'user' && (decoded === null || decoded === void 0 ? void 0 : decoded.id)) {
                    createdByUser = String(decoded.id);
                }
            }
        }
        catch (_c) {
            createdByUser = null;
        }
        if (!normalizedEmail || !password) {
            return res.status(400).json({
                success: false,
                message: 'Email and password are required'
            });
        }
        const existing = yield user_model_1.default.findOne({ email: normalizedEmail });
        if (existing && existing.isVerified && !existing.deletedAt) {
            return res.status(409).json({
                success: false,
                message: 'An account with this email already exists. Please log in.'
            });
        }
        const hashed = yield bcryptjs_1.default.hash(password, 10);
        const otp = generateOTP();
        const otpExpiry = new Date(Date.now() + 10 * 60 * 1000);
        let userName = String(name || '').trim();
        if (!userName) {
            userName = normalizedEmail.split('@')[0];
            console.warn('⚠️ Name not provided, using email prefix:', userName);
        }
        let user;
        const isReRegistration = Boolean(existing);
        if (existing) {
            // Allow re-registering an unverified (or soft-deleted) account by refreshing OTP and credentials
            existing.name = userName;
            existing.password = hashed;
            existing.role = (role || existing.role || 'user');
            existing.otp = otp;
            existing.otpExpiry = otpExpiry;
            existing.isVerified = false;
            existing.deletedAt = undefined;
            if (visaType)
                existing.visaType = visaType;
            if (phone)
                existing.phone = phone;
            if (createdByUser)
                existing.createdByUser = createdByUser;
            user = yield existing.save();
        }
        else {
            const createPayload = Object.assign(Object.assign(Object.assign({ email: normalizedEmail, password: hashed, name: userName, role: role || 'user', otp,
                otpExpiry, isVerified: false }, (visaType ? { visaType } : {})), (phone ? { phone } : {})), (createdByUser ? { createdByUser } : {}));
            Object.keys(createPayload).forEach((key) => {
                if (createPayload[key] === undefined ||
                    createPayload[key] === null ||
                    createPayload[key] === '') {
                    delete createPayload[key];
                }
            });
            user = yield user_model_1.default.create(createPayload);
        }
        const dbName = ((_b = mongoose_1.default.connection.db) === null || _b === void 0 ? void 0 : _b.databaseName) || 'sea-home-net';
        const dbHost = mongoose_1.default.connection.host || 'localhost';
        const dbPort = mongoose_1.default.connection.port || 27017;
        console.log('\n' + '='.repeat(70));
        console.log(isReRegistration ? '✅ UNVERIFIED USER REFRESHED IN MONGODB' : '✅ USER REGISTERED AND SAVED TO MONGODB');
        console.log('='.repeat(70));
        console.log(`📧 Email: ${user.email}`);
        console.log(`👤 Name: ${user.name}`);
        console.log(`🆔 User ID: ${user._id}`);
        console.log(`🔑 Role: ${user.role}`);
        console.log(`📊 Database: ${dbName}`);
        console.log(`🖥️  MongoDB: ${dbHost}:${dbPort}`);
        console.log(`📁 Collection: users`);
        console.log('='.repeat(70));
        if (!isProductionEnv()) {
            console.log('\n' + '🔐'.repeat(35));
            console.log('   VERIFICATION CODE (OTP)');
            console.log('🔐'.repeat(35));
            console.log(`   📧 Email: ${user.email}`);
            console.log(`   🔢 OTP Code: ${otp}`);
            console.log(`   ⏰ Expires: ${user.otpExpiry}`);
            console.log(`   🆔 User ID: ${user._id}`);
            console.log('🔐'.repeat(35) + '\n');
        }
        const savedUser = yield user_model_1.default.findById(user._id);
        if (!savedUser) {
            console.error('❌ CRITICAL: User was not saved to MongoDB!');
            return res.status(500).json({
                success: false,
                message: 'Failed to save user data. Please try again.',
            });
        }
        try {
            yield sendOtpToEmail({ email: normalizedEmail, otp, name: userName });
            console.log('✅ OTP email sent successfully');
        }
        catch (emailErr) {
            console.error('❌ Failed to send OTP email:', (emailErr === null || emailErr === void 0 ? void 0 : emailErr.message) || emailErr);
            if (!isProductionEnv()) {
                return res.status(isReRegistration ? 200 : 201).json({
                    success: true,
                    message: 'Account saved, but verification email was not sent because SMTP is not configured in backend/.env. Use the local development code shown on screen or in the server console.',
                    data: {
                        userId: user._id,
                        email: user.email,
                        name: user.name,
                        role: user.role,
                        isVerified: user.isVerified,
                        emailSent: false,
                        otp,
                        otpExpiry: user.otpExpiry,
                    },
                });
            }
            if (!isReRegistration) {
                try {
                    yield user_model_1.default.deleteOne({ _id: user._id });
                }
                catch (cleanupErr) {
                    console.error('⚠️ Failed to cleanup user after email failure:', cleanupErr);
                }
            }
            return res.status(503).json({
                success: false,
                message: 'We could not send your verification code email. Please try again in a few minutes.',
            });
        }
        const token = jsonwebtoken_1.default.sign({ id: user._id, role: user.role }, environment_config_1.default.JWT_SECRET, { expiresIn: '7d' });
        const responseData = {
            success: true,
            message: 'User registered successfully. Please check your email for the verification code.',
            data: {
                userId: user._id,
                email: user.email,
                name: user.name,
                role: user.role,
                isVerified: user.isVerified,
                emailSent: true,
            },
            token
        };
        if (!isProductionEnv()) {
            responseData.data.otp = otp;
            responseData.data.otpExpiry = user.otpExpiry;
        }
        return res.status(isReRegistration ? 200 : 201).json(responseData);
    }
    catch (err) {
        console.error('❌ Registration error:', err);
        console.error('❌ Duplicate debug:', {
            code: err === null || err === void 0 ? void 0 : err.code,
            message: err === null || err === void 0 ? void 0 : err.message,
            keyPattern: err === null || err === void 0 ? void 0 : err.keyPattern,
            keyValue: err === null || err === void 0 ? void 0 : err.keyValue,
            index: err === null || err === void 0 ? void 0 : err.index,
            errorResponse: err === null || err === void 0 ? void 0 : err.errorResponse,
        });
        if (err.code === 11000 || String((err === null || err === void 0 ? void 0 : err.message) || '').includes('duplicate')) {
            return res.status(400).json({
                success: false,
                message: 'Email already exists. Please use a different email or try logging in.'
            });
        }
        if (err.name === 'ValidationError') {
            const validationErrors = Object.values(err.errors || {})
                .map((e) => e.message)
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
});
exports.register = register;
const login = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        console.log('🚀 LOGIN FUNCTION CALLED');
        const { email, password } = req.body;
        const normalizedEmail = normalizeEmail(email);
        const user = yield user_model_1.default.findOne({ email: normalizedEmail, deletedAt: null });
        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password'
            });
        }
        const isMatch = yield bcryptjs_1.default.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password'
            });
        }
        const userRoleString = String(user.role || '');
        const isFurnitureVendor = userRoleString.toLowerCase() === 'furniture_vendor';
        const privilegedRoles = ['admin', 'agent', 'marketing'];
        const isPrivilegedRole = privilegedRoles.includes(userRoleString);
        if (isFurnitureVendor) {
            user.isVerified = true;
            user.otp = null;
            user.otpExpiry = null;
            yield user.save();
        }
        else if (!user.isVerified && !isPrivilegedRole) {
            // Refresh OTP if missing or expired, then attempt to deliver it so the user can verify right away
            const needsNewOtp = !user.otp || !user.otpExpiry || user.otpExpiry < new Date();
            const otpToSend = needsNewOtp ? generateOTP() : String(user.otp);
            if (needsNewOtp) {
                user.otp = otpToSend;
                user.otpExpiry = new Date(Date.now() + 10 * 60 * 1000);
                yield user.save();
            }
            let emailSent = false;
            try {
                yield sendOtpToEmail({ email: user.email, otp: otpToSend, name: user.name });
                emailSent = true;
            }
            catch (emailErr) {
                console.error('❌ Failed to send OTP email during unverified login:', (emailErr === null || emailErr === void 0 ? void 0 : emailErr.message) || emailErr);
            }
            if (!isProductionEnv()) {
                console.log(`🔐 [DEV] Unverified login OTP for ${user.email}: ${otpToSend} (emailSent=${emailSent})`);
            }
            return res.status(403).json(Object.assign({ success: false, message: emailSent
                    ? 'Please verify your email before logging in. A verification code has been sent to your email.'
                    : 'Please verify your email before logging in.', code: 'EMAIL_NOT_VERIFIED', email: user.email, emailSent }, (!isProductionEnv() && !emailSent ? { otp: otpToSend } : {})));
        }
        else if (!user.isVerified && isPrivilegedRole) {
            user.isVerified = true;
            user.otp = null;
            user.otpExpiry = null;
            yield user.save();
        }
        const token = jsonwebtoken_1.default.sign({ id: user._id, role: user.role }, environment_config_1.default.JWT_SECRET, { expiresIn: '1d' });
        return res.json({
            success: true,
            token,
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                isVerified: user.isVerified
            }
        });
    }
    catch (err) {
        console.error('Login error:', err.message, err.stack);
        return res.status(500).json({
            success: false,
            message: 'Login failed',
            error: err.message
        });
    }
});
exports.login = login;
const logout = (_req, res) => __awaiter(void 0, void 0, void 0, function* () {
    return res.clearCookie('token').json({ message: 'Logged out' });
});
exports.logout = logout;
const debugUserStatus = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const normalizedEmail = normalizeEmail((_a = req.body) === null || _a === void 0 ? void 0 : _a.email);
        const user = yield user_model_1.default.findOne({ email: normalizedEmail, deletedAt: null });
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
                otp: user.otp,
                otpExpiry: user.otpExpiry
            }
        });
    }
    catch (err) {
        console.error('Debug user status error:', err.message);
        return res.status(500).json({ success: false, message: 'Debug failed', error: err.message });
    }
});
exports.debugUserStatus = debugUserStatus;
const testBackend = (_req, res) => __awaiter(void 0, void 0, void 0, function* () {
    return res.json({
        success: true,
        message: 'Backend is updated',
        timestamp: new Date().toISOString(),
        version: '2.2.0'
    });
});
exports.testBackend = testBackend;
const testEmailVerification = (_req, res) => __awaiter(void 0, void 0, void 0, function* () {
    return res.status(403).json({
        success: false,
        message: 'Please verify your email before logging in',
        code: 'EMAIL_NOT_VERIFIED',
        email: 'test@example.com'
    });
});
exports.testEmailVerification = testEmailVerification;
const testLoginWithUnverifiedUser = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const normalizedEmail = normalizeEmail((_a = req.body) === null || _a === void 0 ? void 0 : _a.email);
        const { password } = req.body;
        const user = yield user_model_1.default.findOne({ email: normalizedEmail, deletedAt: null });
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        const isMatch = yield bcryptjs_1.default.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ success: false, message: 'Invalid password' });
        }
        user.isVerified = false;
        yield user.save();
        return res.status(403).json({
            success: false,
            message: 'Please verify your email before logging in',
            code: 'EMAIL_NOT_VERIFIED',
            email: user.email
        });
    }
    catch (error) {
        console.error('Test login error:', error);
        return res.status(500).json({
            success: false,
            message: 'Test failed',
            error: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});
exports.testLoginWithUnverifiedUser = testLoginWithUnverifiedUser;
const forgotPassword = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const normalizedEmail = normalizeEmail((_a = req.body) === null || _a === void 0 ? void 0 : _a.email);
        const user = yield user_model_1.default.findOne({ email: normalizedEmail });
        if (!user) {
            return res.status(404).json({ success: false, message: 'Email not found' });
        }
        const token = crypto_1.default.randomBytes(20).toString('hex');
        const expiry = new Date(Date.now() + 3600000);
        user.resetToken = token;
        user.resetTokenExpiry = expiry;
        yield user.save();
        try {
            const transporter = createTransporter();
            if (!transporter)
                throw new Error('Email not configured');
            yield transporter.sendMail({
                from: getMailFrom(),
                to: user.email,
                subject: 'SeaHomeNet — Password reset',
                html: `<p>Use this token to reset your password: <strong>${token}</strong></p>`,
            });
        }
        catch (error) {
            console.error('❌ Failed to send reset email:', error);
        }
        return res.json({ success: true, message: 'Reset token generated' });
    }
    catch (_b) {
        return res.status(500).json({ success: false, message: 'Failed to process reset request' });
    }
});
exports.forgotPassword = forgotPassword;
const resetPassword = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { token, newPassword } = req.body;
        const user = yield user_model_1.default.findOne({
            resetToken: token,
            resetTokenExpiry: { $gt: new Date() },
        });
        if (!user) {
            return res.status(400).json({ success: false, message: 'Invalid or expired token' });
        }
        user.password = yield bcryptjs_1.default.hash(newPassword, 10);
        user.resetToken = null;
        user.resetTokenExpiry = null;
        yield user.save();
        return res.json({ success: true, message: 'Password updated successfully' });
    }
    catch (_a) {
        return res.status(500).json({ success: false, message: 'Failed to reset password' });
    }
});
exports.resetPassword = resetPassword;
const resendOtp = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const normalizedEmail = normalizeEmail((_a = req.body) === null || _a === void 0 ? void 0 : _a.email);
        const user = yield user_model_1.default.findOne({ email: normalizedEmail });
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        const otp = generateOTP();
        user.otp = otp;
        user.otpExpiry = new Date(Date.now() + 10 * 60 * 1000);
        yield user.save();
        let emailSent = false;
        try {
            yield sendOtpToEmail({ email: normalizedEmail, otp, name: user.name });
            emailSent = true;
        }
        catch (error) {
            console.error('❌ Failed to send OTP email on resend:', (error === null || error === void 0 ? void 0 : error.message) || error);
            if (isProductionEnv()) {
                return res.status(503).json({
                    success: false,
                    message: 'Could not send verification code. Please try again shortly.'
                });
            }
        }
        if (!isProductionEnv()) {
            console.log(`🔐 [DEV] Resend OTP for ${normalizedEmail}: ${otp} (emailSent=${emailSent})`);
            return res.json({
                success: true,
                emailSent,
                message: emailSent
                    ? 'Verification code sent to your email.'
                    : 'Verification code generated, but email could not be sent (configure SMTP_USER and SMTP_PASS in backend/.env).',
                otp,
            });
        }
        return res.json({ success: true, emailSent: true, message: 'Verification code sent to your email.' });
    }
    catch (_b) {
        return res.status(500).json({ success: false, message: 'Failed to process resend OTP' });
    }
});
exports.resendOtp = resendOtp;
const verifyOtp = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    try {
        const submittedOtp = String(((_a = req.body) === null || _a === void 0 ? void 0 : _a.otp) || '').trim();
        const normalizedEmail = normalizeEmail((_b = req.body) === null || _b === void 0 ? void 0 : _b.email);
        const user = yield user_model_1.default.findOne({ email: normalizedEmail });
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        const isOtpInvalid = !user.otp || String(user.otp) !== submittedOtp;
        const isOtpExpired = !user.otpExpiry || user.otpExpiry < new Date();
        if (isOtpInvalid || isOtpExpired) {
            const newOtp = generateOTP();
            user.otp = newOtp;
            user.otpExpiry = new Date(Date.now() + 10 * 60 * 1000);
            yield user.save();
            let newOtpEmailSent = false;
            try {
                yield sendOtpToEmail({ email: normalizedEmail, otp: newOtp, name: user.name });
                newOtpEmailSent = true;
            }
            catch (error) {
                console.error('❌ Failed to send new OTP email:', (error === null || error === void 0 ? void 0 : error.message) || error);
                if (isProductionEnv()) {
                    return res.status(503).json({
                        success: false,
                        message: 'Invalid or expired OTP. We could not send a new code right now — please try again shortly.',
                        newOtpSent: false,
                    });
                }
            }
            if (!isProductionEnv()) {
                console.log(`🔐 [DEV] Replacement OTP for ${normalizedEmail}: ${newOtp} (emailSent=${newOtpEmailSent})`);
                return res.status(400).json({
                    success: false,
                    message: newOtpEmailSent
                        ? 'Invalid or expired OTP. A new OTP has been sent to your email.'
                        : 'Invalid or expired OTP. A new verification code was generated (SMTP not configured locally).',
                    newOtpSent: newOtpEmailSent,
                    emailSent: newOtpEmailSent,
                    otp: newOtp
                });
            }
            return res.status(400).json({
                success: false,
                message: 'Invalid or expired OTP. A new OTP has been sent to your email.',
                newOtpSent: true,
                emailSent: true
            });
        }
        user.isVerified = true;
        user.otp = null;
        user.otpExpiry = null;
        yield user.save();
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
    }
    catch (error) {
        console.error('❌ OTP verification error:', error);
        return res.status(500).json({ success: false, message: 'OTP verification failed' });
    }
});
exports.verifyOtp = verifyOtp;
const sendPhoneOtp = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const user = req.user;
        const userId = (user === null || user === void 0 ? void 0 : user.userId) || (user === null || user === void 0 ? void 0 : user.id) || (user === null || user === void 0 ? void 0 : user._id);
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
        const userDoc = yield user_model_1.default.findById(userId);
        if (!userDoc) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        const phoneOtp = generateOTP();
        userDoc.phoneOtp = phoneOtp;
        userDoc.phoneOtpExpiry = new Date(Date.now() + 10 * 60 * 1000);
        userDoc.phone = phone;
        yield userDoc.save();
        if (process.env.NODE_ENV !== 'production') {
            console.log(`📱 [DEV] Phone OTP for ${phone}: ${phoneOtp}`);
            return res.json({
                success: true,
                message: 'OTP sent to phone number',
                otp: phoneOtp
            });
        }
        return res.json({ success: true, message: 'OTP sent to phone number' });
    }
    catch (error) {
        console.error('❌ Send phone OTP error:', error);
        return res.status(500).json({ success: false, message: 'Failed to send phone OTP' });
    }
});
exports.sendPhoneOtp = sendPhoneOtp;
const verifyPhoneOtp = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const user = req.user;
        const userId = (user === null || user === void 0 ? void 0 : user.userId) || (user === null || user === void 0 ? void 0 : user.id) || (user === null || user === void 0 ? void 0 : user._id);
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
        const userDoc = yield user_model_1.default.findById(userId);
        if (!userDoc) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        const isOtpInvalid = !userDoc.phoneOtp || String(userDoc.phoneOtp) !== String(otp).trim();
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
        yield userDoc.save();
        return res.json({
            success: true,
            message: 'Phone verified successfully',
            data: {
                phone: userDoc.phone,
                phoneVerified: true
            }
        });
    }
    catch (error) {
        console.error('❌ Verify phone OTP error:', error);
        return res.status(500).json({ success: false, message: 'Failed to verify phone OTP' });
    }
});
exports.verifyPhoneOtp = verifyPhoneOtp;
const googleAuth = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { accessToken } = req.body;
        if (!accessToken) {
            return res.status(400).json({
                success: false,
                message: 'Google access token is required'
            });
        }
        const googleResponse = yield (0, node_fetch_1.default)(`https://www.googleapis.com/oauth2/v2/userinfo?access_token=${accessToken}`);
        if (!googleResponse.ok) {
            return res.status(401).json({
                success: false,
                message: 'Invalid Google access token'
            });
        }
        const googleUser = yield googleResponse.json();
        if (!googleUser.email) {
            return res.status(400).json({
                success: false,
                message: 'Email not provided by Google'
            });
        }
        const normalizedEmail = normalizeEmail(googleUser.email);
        let user = yield user_model_1.default.findOne({ email: normalizedEmail, deletedAt: null });
        if (user) {
            user.isVerified = true;
            user.otp = null;
            user.otpExpiry = null;
            if (googleUser.picture && !user.avatar) {
                user.avatar = googleUser.picture;
            }
            yield user.save();
        }
        else {
            const randomPassword = crypto_1.default.randomBytes(32).toString('hex');
            const hashedPassword = yield bcryptjs_1.default.hash(randomPassword, 10);
            user = yield user_model_1.default.create({
                email: normalizedEmail,
                password: hashedPassword,
                name: googleUser.name || normalizedEmail.split('@')[0],
                role: 'user',
                isVerified: true,
                otp: null,
                otpExpiry: null,
                avatar: googleUser.picture || undefined,
            });
        }
        const token = jsonwebtoken_1.default.sign({ id: user._id, role: user.role }, environment_config_1.default.JWT_SECRET, { expiresIn: '7d' });
        return res.json({
            success: true,
            message: 'Google authentication successful',
            token,
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                isVerified: user.isVerified,
                avatar: user.avatar || undefined
            }
        });
    }
    catch (error) {
        console.error('❌ Google OAuth error:', error);
        return res.status(500).json({
            success: false,
            message: 'Google authentication failed',
            error: error.message
        });
    }
});
exports.googleAuth = googleAuth;
