import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { getDb, type StoredPartner, type StoredUser } from './store.ts';
import type { PartnerOrganization, UserProfile, UserRole } from '../src/lib/types.ts';

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : EPHEMERAL_SESSION_SECRET;
}

export function hashSecret(value: string, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(value, salt, 64).toString('hex');
  return { hash, salt };
}

export function hashSecretAsync(
  value: string,
  salt = crypto.randomBytes(16).toString('hex')
): Promise<{ hash: string; salt: string }> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(value, salt, 64, (err, derivedKey) => {
      if (err) return reject(err);
      resolve({ hash: derivedKey.toString('hex'), salt });
    });
  });
}

export function verifySecret(value: string, expectedHash: string, salt: string): boolean {
  const candidate = crypto.scryptSync(value, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

export function verifySecretAsync(
  value: string,
  expectedHash: string,
  salt: string
): Promise<boolean> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(value, salt, 64, (err, candidate) => {
      if (err) return reject(err);
      const expected = Buffer.from(expectedHash, 'hex');
      if (candidate.length !== expected.length) return resolve(false);
      resolve(crypto.timingSafeEqual(candidate, expected));
    });
  });
}

interface TokenPayload {
  sub: string;
  email: string;
  role: UserRole;
  exp: number;
}

export function signAuthToken(user: StoredUser): string {
  const payload: TokenPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAuthToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const payload = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as TokenPayload;
    if (!payload.sub || typeof payload.exp !== 'number' || payload.exp < Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function sanitizeUser(user: StoredUser): UserProfile {
  return {
    id: user.id,
    full_name: user.full_name,
    email: user.email,
    role: user.role,
    partner_id: user.partner_id ?? null,
    education_level: user.education_level,
    field_of_study: user.field_of_study,
    email_digest_enabled: user.email_digest_enabled,
    alert_subscription_preference: user.alert_subscription_preference ?? true,
    deadline_reminder_preference: user.deadline_reminder_preference ?? true,
    created_at: user.created_at,
    updated_at: user.updated_at,
  };
}

export function sanitizePartner(partner: StoredPartner): PartnerOrganization {
  const { invite_code_hash: _h, invite_code_salt: _s, ...publicPartner } = partner;
  return publicPartner;
}

export interface AuthedRequest extends Request {
  authUser?: StoredUser;
}

export function attachOptionalUser(req: AuthedRequest, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    const payload = verifyAuthToken(token);
    if (payload) {
      const db = getDb();
      const user = db.users.find((u) => u.id === payload.sub);
      if (user) {
        req.authUser = user;
      }
    }
  }
  next();
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  attachOptionalUser(req, res, () => {
    if (!req.authUser) {
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }
    return next();
  });
}

export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    if (req.authUser?.role !== 'admin') {
      return res.status(403).json({ error: 'Forbidden: Administrator access required.' });
    }
    return next();
  });
}

export function requirePartner(req: AuthedRequest, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    const role = req.authUser?.role;
    if (role !== 'partner' && role !== 'admin') {
      return res.status(403).json({
        error: 'Partner access required. Claim your organization invite code first.',
      });
    }
    return next();
  });
}

export function verifyEnvAdminPasscode(passcode: string): boolean {
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (!envPasscode) return false;
  const a = Buffer.from(passcode);
  const b = Buffer.from(envPasscode);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
