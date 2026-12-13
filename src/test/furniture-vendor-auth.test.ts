jest.mock('bcryptjs', () => ({
  __esModule: true,
  default: { compare: jest.fn().mockResolvedValue(true) },
}));

jest.mock('../models/furniture-vendor.model', () => ({
  __esModule: true,
  default: { findOne: jest.fn() },
}));

jest.mock('../models/auth-session.model', () => ({
  __esModule: true,
  default: { create: jest.fn() },
}));

jest.mock('../services/auth-token.service', () => ({
  createAuthCredentials: jest.fn(),
}));

import FurnitureVendor from '../models/furniture-vendor.model';
import AuthSession from '../models/auth-session.model';
import { loginFurnitureVendor } from '../controllers/furniture-vendors.controller';

const mockFindOne = FurnitureVendor.findOne as jest.Mock;
const mockCreateSession = AuthSession.create as jest.Mock;
const mockCreateCredentials = jest.requireMock('../services/auth-token.service')
  .createAuthCredentials as jest.Mock;

describe('furniture vendor login', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCreateCredentials.mockReturnValue({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      refreshTokenHash: 'refresh-token-hash',
      refreshExpiresAt: new Date(Date.now() + 60_000),
    });
  });

  it('does not issue a session before admin verification', async () => {
    mockFindOne.mockResolvedValue({
      _id: 'vendor-1',
      email: 'vendor@example.test',
      password: 'hashed-password',
      isVerified: false,
      isActive: true,
      toObject: () => ({ _id: 'vendor-1', email: 'vendor@example.test' }),
    });
    const response = {
      statusCode: 200,
      body: undefined as any,
      status(code: number) {
        this.statusCode = code;
        return this;
      },
      json(body: any) {
        this.body = body;
        return this;
      },
    };

    await loginFurnitureVendor(
      {
        body: { email: 'vendor@example.test', password: 'password' },
        headers: { 'user-agent': 'jest' },
        ip: '127.0.0.1',
      } as any,
      response as any
    );

    expect(response.statusCode).toBe(403);
    expect(response.body.message).toMatch(/pending admin verification/i);
    expect(mockCreateSession).not.toHaveBeenCalled();
  });
});
