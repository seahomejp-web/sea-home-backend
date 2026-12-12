import jwt from 'jsonwebtoken';
import { authMiddleware } from '../middleware/auth';
import AuthSession from '../models/auth-session.model';
import TokenBlacklist from '../models/token-blacklist.model';
import User from '../models/user.model';

describe('authentication persistence contracts', () => {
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
});
