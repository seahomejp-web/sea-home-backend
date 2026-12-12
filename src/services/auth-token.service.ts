import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { Types } from 'mongoose';

export interface AuthCredentialInput {
  userId: string;
  role: string;
  tokenVersion: number;
  sessionId: string;
  secret: string;
}

export const hashRefreshToken = (token: string): string =>
  crypto.createHash('sha256').update(token).digest('hex');

export const rotateRefreshTokenHash = (
  previousToken: string,
  nextToken: string
): { previousHash: string; nextHash: string } => ({
  previousHash: hashRefreshToken(previousToken),
  nextHash: hashRefreshToken(nextToken),
});

export const createAuthCredentials = (input: AuthCredentialInput) => {
  const accessJti = crypto.randomUUID();
  const refreshJti = crypto.randomUUID();
  const refreshToken = crypto.randomBytes(48).toString('base64url');
  const accessExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
  const refreshExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  const accessToken = jwt.sign(
    {
      id: input.userId,
      role: input.role,
      jti: accessJti,
      sid: input.sessionId,
      tokenVersion: input.tokenVersion,
      type: 'access',
    },
    input.secret,
    { expiresIn: '15m' }
  );

  const refreshTokenJwt = jwt.sign(
    {
      id: input.userId,
      role: input.role,
      jti: refreshJti,
      sid: input.sessionId,
      tokenVersion: input.tokenVersion,
      type: 'refresh',
    },
    input.secret,
    { expiresIn: '7d' }
  );

  return {
    accessToken,
    refreshToken: `${refreshToken}.${refreshTokenJwt}`,
    refreshTokenHash: hashRefreshToken(`${refreshToken}.${refreshTokenJwt}`),
    accessExpiresAt,
    refreshExpiresAt,
  };
};

export const isValidObjectId = (value: unknown): value is Types.ObjectId =>
  Types.ObjectId.isValid(String(value || ''));
