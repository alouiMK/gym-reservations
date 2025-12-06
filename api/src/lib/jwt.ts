import jwt from 'jsonwebtoken';

const accessSecret = process.env.JWT_SECRET || 'devsecret';
const refreshSecret = process.env.JWT_REFRESH_SECRET || 'devrefresh';

export interface TokenPayload {
  userId: number;
  role: string;
}

export const signAccessToken = (payload: TokenPayload) =>
  jwt.sign(payload, accessSecret, { expiresIn: '30m' });

export const signRefreshToken = (payload: TokenPayload) =>
  jwt.sign(payload, refreshSecret, { expiresIn: '7d' });

export const verifyAccessToken = (token: string): TokenPayload =>
  jwt.verify(token, accessSecret) as TokenPayload;

export const verifyRefreshToken = (token: string): TokenPayload =>
  jwt.verify(token, refreshSecret) as TokenPayload;
