import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { db } from './db.ts';

export type SubscriptionState =
  | 'none'
  | 'pending_request'
  | 'payment_review'
  | 'active'
  | 'expired'
  | 'suspended'
  | 'rejected';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: 'student' | 'admin';
  status: 'active' | 'suspended';
  subscription_status: SubscriptionState;
  subscription_plan_id: number | null;
  subscription_starts_at: string | null;
  subscription_expires_at: string | null;
  must_change_password: number;
}

export interface AuthRequest extends Request {
  user?: AuthUser;
  sessionTokenHash?: string;
}

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function hashToken(rawToken: string): string {
  return crypto.createHmac('sha256', SESSION_SECRET).update(rawToken).digest('hex');
}

export function createSession(userId: number): string {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
  db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(
    tokenHash,
    userId,
    expiresAt
  );
  db.prepare("UPDATE users SET last_activity_at = datetime('now') WHERE id = ?").run(userId);
  return rawToken;
}

export function setSessionCookie(req: Request, res: Response, rawToken: string) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.cookie('cm_session', rawToken, {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    ...(isHttps ? { partitioned: true } : {}),
    maxAge: 14 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearSessionCookie(req: Request, res: Response) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.clearCookie('cm_session', {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    path: '/',
  });
}

function parseCookies(cookieHeader?: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx > -1) {
      const key = part.slice(0, idx).trim();
      const val = part.slice(idx + 1).trim();
      result[key] = decodeURIComponent(val);
    }
  }
  return result;
}

export function getTokenFromRequest(req: Request): string {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookies = parseCookies(req.headers.cookie);
  if (cookies.cm_session) {
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      const hasCustomHeader = req.headers['x-requested-with'] === 'XMLHttpRequest';
      const origin = req.headers.origin;
      const host = req.headers['x-forwarded-host'] || req.headers.host;
      let originOk = false;
      if (origin && host) {
        try {
          originOk = new URL(origin).host === host;
        } catch {
          originOk = false;
        }
      }
      if (!hasCustomHeader && !originOk) {
        return '';
      }
    }
    return cookies.cm_session;
  }
  return '';
}

export function attachAuth(req: AuthRequest, _res: Response, next: NextFunction) {
  const rawToken = getTokenFromRequest(req);
  if (!rawToken) return next();

  const tokenHash = hashToken(rawToken);
  const row = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.phone, u.role, u.status, u.subscription_status,
              u.subscription_plan_id, u.subscription_starts_at, u.subscription_expires_at,
              u.must_change_password, s.expires_at as session_expires
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .get(tokenHash) as (AuthUser & { session_expires: string }) | undefined;

  if (!row) return next();
  if (new Date(row.session_expires).getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(tokenHash);
    return next();
  }

  // Update last activity silently
  db.prepare("UPDATE users SET last_activity_at = datetime('now') WHERE id = ?").run(row.id);

  // Auto-expire annual subscription if past expiry
  if (
    row.subscription_status === 'active' &&
    row.subscription_expires_at &&
    new Date(row.subscription_expires_at).getTime() < Date.now()
  ) {
    db.prepare("UPDATE users SET subscription_status = 'expired' WHERE id = ?").run(row.id);
    row.subscription_status = 'expired';
  }

  req.user = {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    status: row.status,
    subscription_status: row.subscription_status,
    subscription_plan_id: row.subscription_plan_id,
    subscription_starts_at: row.subscription_starts_at,
    subscription_expires_at: row.subscription_expires_at,
    must_change_password: row.must_change_password,
  };
  req.sessionTokenHash = tokenHash;
  next();
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({ error: 'Autenticação necessária. Inicia sessão para continuar.' });
  }
  if (req.user.status === 'suspended') {
    return res.status(403).json({
      error: 'A tua conta encontra-se suspensa. Contacta a administração.',
      code: 'ACCOUNT_SUSPENDED',
      subscription_status: 'suspended',
    });
  }
  next();
}

export function hasValidPremiumAccess(user?: AuthUser | null): boolean {
  if (!user) return false;
  if (user.status === 'suspended') return false;
  if (user.role === 'admin') return true;
  if (user.subscription_status !== 'active') return false;
  if (user.subscription_expires_at && new Date(user.subscription_expires_at).getTime() < Date.now()) {
    return false;
  }
  return true;
}

export function requireActiveSubscription(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({
      error: 'Inicia sessão e activa a tua assinatura para aceder ao conteúdo exclusivo.',
      code: 'AUTH_REQUIRED',
      subscription_status: 'none',
    });
  }
  if (req.user.status === 'suspended' || req.user.subscription_status === 'suspended') {
    return res.status(403).json({
      error: 'O teu acesso foi suspenso pela administração.',
      code: 'SUBSCRIPTION_SUSPENDED',
      subscription_status: 'suspended',
    });
  }
  if (req.user.role === 'admin') {
    return next();
  }
  if (
    req.user.subscription_status === 'active' &&
    req.user.subscription_expires_at &&
    new Date(req.user.subscription_expires_at).getTime() < Date.now()
  ) {
    db.prepare("UPDATE users SET subscription_status = 'expired' WHERE id = ?").run(req.user.id);
    req.user.subscription_status = 'expired';
  }
  if (req.user.subscription_status !== 'active') {
    const messages: Record<string, string> = {
      none: 'Ainda não tens uma assinatura activa. Submete o teu pedido de assinatura para desbloquear as aulas.',
      pending_request: 'O teu pedido de assinatura está pendente. Conclui o envio do comprovativo para análise.',
      payment_review: 'O teu pagamento está em análise pela administração. Receberás notificação após aprovação.',
      expired: 'A tua assinatura expirou. Renova o plano para recuperar o acesso imediato.',
      rejected: 'O teu pedido de assinatura foi recusado. Verifica os detalhes e submete um novo pedido.',
      suspended: 'O teu acesso está suspenso pela administração.',
    };
    return res.status(403).json({
      error: messages[req.user.subscription_status] || messages.none,
      code: 'SUBSCRIPTION_REQUIRED',
      subscription_status: req.user.subscription_status,
    });
  }
  next();
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({ error: 'Autenticação necessária.' });
  }
  if (req.user.status === 'suspended') {
    return res.status(403).json({ error: 'Conta suspensa.' });
  }
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Acesso exclusivo à administração.' });
  }
  next();
}

const attempts = new Map<string, { count: number; resetAt: number }>();

export function rateLimitAuth(req: Request, res: Response, next: NextFunction) {
  const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.ip || 'local';
  const now = Date.now();
  const entry = attempts.get(ip);
  if (!entry || entry.resetAt < now) {
    attempts.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return next();
  }
  if (entry.count >= 50) {
    return res.status(429).json({ error: 'Demasiadas tentativas. Aguarda alguns minutos.' });
  }
  entry.count += 1;
  next();
}

export function logAudit(
  actorUserId: number | null,
  action: string,
  targetType: string,
  targetId: string | number,
  details: Record<string, unknown> = {}
) {
  db.prepare(
    'INSERT INTO audit_logs (actor_user_id, action, target_type, target_id, details_json) VALUES (?, ?, ?, ?, ?)'
  ).run(actorUserId, action, targetType, String(targetId), JSON.stringify(details));
}
