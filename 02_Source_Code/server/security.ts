import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import jwt from 'jsonwebtoken';
import path from 'path';
import { UserRole } from '../src/types/pathfinder';

const DEV_JWT_SECRET_PATH = path.resolve(process.cwd(), '.jwt-secret');

export function resolveJwtSecret(): string {
  const envSecret = process.env.JWT_SECRET?.trim() || process.env.SESSION_SECRET?.trim();
  if (process.env.NODE_ENV === 'production') {
    if (!envSecret || envSecret.length < 16) {
      throw new Error(
        'FATAL: JWT_SECRET environment variable (at least 16 chars) is required when NODE_ENV=production.'
      );
    }
    return envSecret;
  }

  if (envSecret) {
    return envSecret;
  }

  try {
    if (fs.existsSync(DEV_JWT_SECRET_PATH)) {
      const existing = fs.readFileSync(DEV_JWT_SECRET_PATH, 'utf8').trim();
      if (existing.length >= 32) {
        return existing;
      }
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(DEV_JWT_SECRET_PATH, generated, { encoding: 'utf8', mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

const JWT_SECRET = resolveJwtSecret();

export interface AuthTokenPayload {
  sub: string;
  role: UserRole;
  name: string;
  iat?: number;
  exp?: number;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthTokenPayload;
}

export function hashPassword(password: string): string {
  const salt = bcrypt.genSaltSync(10);
  return bcrypt.hashSync(password, salt);
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash) return false;
  return bcrypt.compareSync(password, storedHash);
}

export function verifyTimingSafeString(input: string, expected: string): boolean {
  const a = Buffer.from(input, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function hashOneTimeToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function generateOneTimeToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(32).toString('hex');
  return { rawToken, tokenHash: hashOneTimeToken(rawToken) };
}

export function signAuthToken(payload: Omit<AuthTokenPayload, 'iat' | 'exp'>, expiresIn = '12h'): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: expiresIn as jwt.SignOptions['expiresIn'] });
}

export function verifyAuthToken(token: string): AuthTokenPayload | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as AuthTokenPayload;
    if (!decoded?.sub || !decoded?.role) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please start a student session or sign in.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifyAuthToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
    return;
  }
  req.user = payload;
  next();
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    requireAuth(req, res, () => {
      if (!req.user || !allowedRoles.includes(req.user.role)) {
        res.status(403).json({
          error: `Authorization restricted. Required role: ${allowedRoles.join(' or ')}.`,
        });
        return;
      }
      next();
    });
  };
}

export const requireCounsellor = requireRole('counsellor', 'admin');
export const requireAdmin = requireRole('admin');
