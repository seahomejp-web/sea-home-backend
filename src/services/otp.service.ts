import bcrypt from 'bcryptjs';

export const generateOtp = (): string =>
  Math.floor(100000 + Math.random() * 900000).toString();

export const hashOtp = (otp: string): string =>
  bcrypt.hashSync(String(otp).trim(), 10);

export const verifyOtp = (otp: string, hash: string): boolean =>
  Boolean(hash) && bcrypt.compareSync(String(otp).trim(), hash);
