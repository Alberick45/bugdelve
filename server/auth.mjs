import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { config } from './config.mjs';
import { query, hasDb } from './db.mjs';

const USER_RE = /^[A-Za-z0-9_]{3,20}$/;
const PASS_MIN = 8;
const PASS_MAX = 72; // bcrypt max useful length
const DISPLAY_MAX = 16;

const BAD = ['fuck','shit','bitch','cunt','nigger','faggot','rape','slut','whore','dick','pussy','asshole','nazi','hitler','kike'];
const norm = (s) => String(s || '').trim();
const lower = (s) => norm(s).toLowerCase();
export const cleanName = (s) => norm(s).replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, DISPLAY_MAX);

export function nameBlocked(s) {
  const n = lower(s).replace(/[^a-z0-9]/g, '');
  return BAD.some((w) => n.includes(w));
}

export function validateSignup({ username, password, displayName }) {
  const u = norm(username);
  const dn = cleanName(displayName || username);
  if (!USER_RE.test(u)) return 'Username must be 3-20 chars: letters, numbers, underscore.';
  if (nameBlocked(u) || nameBlocked(dn)) return 'Please pick a different name.';
  if (!dn || dn.length < 2) return 'Display name is too short.';
  const p = String(password || '');
  if (p.length < PASS_MIN) return 'Password must be at least 8 characters.';
  if (p.length > PASS_MAX) return 'Password is too long.';
  return null;
}

export function makeRecoveryCode() {
  // 12 chars, grouped for readability; shown once
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let raw = '';
  for (let i = 0; i < 12; i++) raw += alphabet[crypto.randomInt(alphabet.length)];
  return raw.match(/.{1,4}/g).join('-');
}
export function normalizeRecoveryCode(code) { return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
export function hashRecoveryCode(code) {
  const normalized = normalizeRecoveryCode(code);
  // Pepper is required in production; dev fallback keeps local setup easy.
  const pepper = process.env.RECOVERY_PEPPER || config.recoveryPepper || 'dev-only-recovery-pepper-change-me';
  return crypto.createHmac('sha256', pepper).update(normalized).digest('hex');
}
export function hashToken(token) { return crypto.createHash('sha256').update(String(token)).digest('hex'); }
export function makeSessionToken() { return crypto.randomBytes(32).toString('base64url'); }

export async function hashPassword(password) {
  return bcrypt.hash(String(password), 12);
}
export async function verifyPassword(password, hash) {
  try { return await bcrypt.compare(String(password), String(hash || '')); } catch { return false; }
}

// In-memory rate limiter (works even if DB is down)
const buckets = new Map();
export function rateLimit(key, limit, windowMs) {
  const now = Date.now();
  let b = buckets.get(key);
  if (!b || now > b.resetAt) { b = { n: 0, resetAt: now + windowMs }; buckets.set(key, b); }
  b.n++;
  if (buckets.size > 5000) { for (const [k, v] of buckets) if (now > v.resetAt) buckets.delete(k); }
  return { ok: b.n <= limit, remaining: Math.max(0, limit - b.n), resetAt: b.resetAt };
}

function cookieBase(req) {
  const secure = config.sessionSecure || (req.headers['x-forwarded-proto'] === 'https');
  return { name: config.sessionCookie, secure, sameSite: 'Lax', path: '/', httpOnly: true, maxAge: config.sessionTtlDays * 24 * 60 * 60 };
}
export function makeSessionCookie(req, token) {
  const c = cookieBase(req);
  return `${c.name}=${encodeURIComponent(token)}; Path=${c.path}; Max-Age=${c.maxAge}; HttpOnly; SameSite=${c.sameSite}${c.secure ? '; Secure' : ''}`;
}
export function clearSessionCookie(req) {
  const c = cookieBase(req);
  return `${c.name}=; Path=${c.path}; Max-Age=0; HttpOnly; SameSite=${c.sameSite}${c.secure ? '; Secure' : ''}`;
}
export function readCookie(req, name = config.sessionCookie) {
  const h = req.headers.cookie || '';
  for (const part of h.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return decodeURIComponent(rest.join('=') || '');
  }
  return '';
}

export async function createSession(userId, req) {
  const token = makeSessionToken();
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + config.sessionTtlDays * 24 * 60 * 60 * 1000);
  await query('insert into sessions (user_id, token_hash, expires_at) values ($1,$2,$3)', [userId, tokenHash, expiresAt]);
  return { token, cookie: makeSessionCookie(req, token), expiresAt };
}

export async function getSessionUser(req) {
  if (!hasDb()) return null;
  const token = readCookie(req);
  if (!token) return null;
  const tokenHash = hashToken(token);
  const r = await query(
    `select s.id as session_id, s.expires_at, u.id, u.username, u.display_name
     from sessions s join users u on u.id = s.user_id
     where s.token_hash = $1 and s.expires_at > now() limit 1`,
    [tokenHash]
  );
  const row = r.rows[0];
  if (!row) return null;
  // touch occasionally; ignore errors
  query('update sessions set last_seen_at = now() where id = $1', [row.session_id]).catch(() => {});
  return { id: row.id, username: row.username, displayName: row.display_name, sessionId: row.session_id };
}

export async function deleteSession(req) {
  if (!hasDb()) return;
  const token = readCookie(req);
  if (!token) return;
  await query('delete from sessions where token_hash = $1', [hashToken(token)]).catch(() => {});
}

export async function signup({ username, password, displayName }) {
  const err = validateSignup({ username, password, displayName });
  if (err) return { error: err, status: 400 };
  const recoveryCode = makeRecoveryCode();
  const passwordHash = await hashPassword(password);
  const recoveryHash = hashRecoveryCode(recoveryCode);
  const u = norm(username);
  const dn = cleanName(displayName || username);
  try {
    const r = await query(
      `insert into users (username_norm, username, display_name, password_hash, recovery_code_hash)
       values ($1,$2,$3,$4,$5)
       returning id, username, display_name`,
      [lower(u), u, dn, passwordHash, recoveryHash]
    );
    return { user: { id: r.rows[0].id, username: r.rows[0].username, displayName: r.rows[0].display_name }, recoveryCode };
  } catch (e) {
    if (String(e.message).includes('duplicate key')) return { error: 'That username is taken.', status: 409 };
    throw e;
  }
}

export async function login({ username, password }) {
  const u = norm(username);
  const p = String(password || '');
  if (!u || !p) return { error: 'Username and password are required.', status: 400 };
  const r = await query('select id, username, display_name, password_hash from users where username_norm = $1 limit 1', [lower(u)]);
  const user = r.rows[0];
  if (!user || !(await verifyPassword(p, user.password_hash))) return { error: 'Wrong username or password.', status: 401 };
  return { user: { id: user.id, username: user.username, displayName: user.display_name } };
}

export async function resetPassword({ username, recoveryCode, newPassword }) {
  const u = norm(username);
  const code = normalizeRecoveryCode(recoveryCode);
  const p = String(newPassword || '');
  if (!u || code.length < 8) return { error: 'Username and recovery code are required.', status: 400 };
  if (p.length < PASS_MIN) return { error: 'Password must be at least 8 characters.', status: 400 };
  if (p.length > PASS_MAX) return { error: 'Password is too long.', status: 400 };
  const r = await query('select id, recovery_code_hash from users where username_norm = $1 limit 1', [lower(u)]);
  const user = r.rows[0];
  if (!user) return { error: 'Wrong username or recovery code.', status: 401 };
  const ok = hashRecoveryCode(code) === user.recovery_code_hash;
  if (!ok) return { error: 'Wrong username or recovery code.', status: 401 };
  const nextCode = makeRecoveryCode();
  const passwordHash = await hashPassword(p);
  const recoveryHash = hashRecoveryCode(nextCode);
  await query('update users set password_hash=$1, recovery_code_hash=$2, recovery_code_issued_at=now(), updated_at=now() where id=$3', [passwordHash, recoveryHash, user.id]);
  await query('delete from sessions where user_id=$1', [user.id]).catch(() => {});
  return { ok: true, recoveryCode: nextCode };
}

export function publicUser(u) { return u ? { id: u.id, username: u.username, displayName: u.displayName } : null; }
