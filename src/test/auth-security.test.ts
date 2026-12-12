import jwt from 'jsonwebtoken';
import { authMiddleware } from '../middleware/auth';
import AuthSession from '../models/auth-session.model';
import TokenBlacklist from '../models/token-blacklist.model';
import User from '../models/user.model';
import {
  hashRefreshToken,
  createAuthCredentials,
  rotateRefreshTokenHash,
} from '../services/auth-token.service';
import { hashOtp, verifyOtp } from '../services/otp.service';
import authRoutes from '../routes/auth.routes';
import fs from 'fs';
import path from 'path';
import { resolveSmtpConfig } from '../utils/smtp-config';

describe('authentication persistence contracts', () => {
  it('supports Gmail credential aliases for SMTP configuration', () => {
    const config = resolveSmtpConfig({
      GOOGLE_EMAIL: 'smtp-user@example.com',
      GOOGLE_APP_PASSWORD: 'app pass word',
    });

    expect(config.user).toBe('smtp-user@example.com');
    expect(config.pass).toBe('apppassword');
  });
  it('keeps real credentials out of backend environment examples', () => {
    const envExample = fs.readFileSync(
      path.resolve(process.cwd(), '.env.example'),
      'utf8'
    );

    expect(envExample).not.toMatch(/mongodb(?:\+srv):\/\/(?!<)[^:\s]+:[^@\s]+@/i);
    expect(envExample).not.toMatch(/GOOGLE_APP_PASSWORD=(?!replace-with-google-app-password(?:\s|$))[^#\r\n]+/i);
  });
  it('does not expose legacy debug or test-auth endpoints', () => {
    const paths = (authRoutes.stack as any[])
      .filter((layer: any) => layer.route)
      .map((layer: any) => layer.route.path);

    expect(paths).not.toContain('/debug-user-status');
    expect(paths).not.toContain('/test-backend');
    expect(paths).not.toContain('/test-email-verification');
    expect(paths).not.toContain('/test-login-unverified');
  });
  it('creates distinct access and refresh tokens for a persisted session', () => {
    const credentials = createAuthCredentials({
      userId: '507f1f77bcf86cd799439011',
      role: 'user',
      tokenVersion: 2,
      sessionId: 'session-123',
      secret: 'test-secret',
    });

    expect(credentials.accessToken).not.toBe(credentials.refreshToken);
    expect(credentials.refreshTokenHash).not.toBe(credentials.refreshToken);
    expect(credentials.accessExpiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('rotates the refresh token by invalidating the previous hash', () => {
    const firstHash = hashRefreshToken('first-refresh-token');
    const rotated = rotateRefreshTokenHash('first-refresh-token', 'second-refresh-token');

    expect(rotated.previousHash).toBe(firstHash);
    expect(rotated.nextHash).not.toBe(firstHash);
  });

  it('exports AuthSession and TokenBlacklist models', () => {
    expect(AuthSession.modelName).toBe('AuthSession');
    expect(TokenBlacklist.modelName).toBe('TokenBlacklist');
  });

  it('adds tokenVersion to the user model', () => {
    expect(User.schema.path('tokenVersion')).toBeDefined();
  });

  it('rejects an access token without a session id', () => {
    const req: any = {
      headers: {
        authorization: `Bearer ${jwt.sign({ id: 'user-1', role: 'user' }, 'test-secret')}`,
      },
    };
    const res: any = {
      statusCode: 200,
      body: undefined,
      status(code: number) {
        this.statusCode = code;
        return this;
      },
      json(body: any) {
        this.body = body;
        return this;
      },
    };
    const next = jest.fn();

    authMiddleware(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(401);
  });

  it('rejects a token whose jti is blacklisted', async () => {
    const req: any = {
      headers: {
        authorization: `Bearer ${jwt.sign(
          { id: '507f1f77bcf86cd799439011', role: 'user', jti: 'blacklisted-jti', sid: 'session-1', tokenVersion: 0 },
          'test-secret'
        )}`,
      },
    };
    const res: any = {
      statusCode: 200,
      body: undefined,
      status(code: number) {
        this.statusCode = code;
        return this;
      },
      json(body: any) {
        this.body = body;
        return this;
      },
    };
    const next = jest.fn();

    await authMiddleware(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(401);
  });

  it('stores hashed OTP values and rejects wrong OTP codes', () => {
    const hash = hashOtp('123456');

    expect(hash).not.toBe('123456');
    expect(verifyOtp('123456', hash)).toBe(true);
    expect(verifyOtp('654321', hash)).toBe(false);
  });
});
