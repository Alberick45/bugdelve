import fs from 'node:fs';

// Load local env files when present (Neon deploy writes .env.local). No-op if already set.
for (const file of ['.env.local', '.env']) {
  try { if (!process.env.DATABASE_URL && fs.existsSync(file)) process.loadEnvFile(file); } catch {}
}
const num = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
export const config = {
  port: num(process.env.PORT, 8080),
  databaseUrl: process.env.DATABASE_URL || '',
  dbSsl: process.env.DATABASE_SSL === 'true' || /neon.tech/.test(process.env.DATABASE_URL || ''),
  recoveryPepper: process.env.RECOVERY_PEPPER || '',
  sessionCookie: process.env.SESSION_COOKIE || 'bd_session',
  sessionTtlDays: num(process.env.SESSION_TTL_DAYS, 30),
  sessionSecure: process.env.SESSION_SECURE === 'true' || process.env.NODE_ENV === 'production',
  dbTimeoutMs: num(process.env.DB_TIMEOUT_MS, 10000),
  loginWindowMs: num(process.env.LOGIN_WINDOW_MS, 10 * 60 * 1000),
  loginMax: num(process.env.LOGIN_MAX, 20),
  signupWindowMs: num(process.env.SIGNUP_WINDOW_MS, 60 * 60 * 1000),
  signupMax: num(process.env.SIGNUP_MAX, 10),
  accountsEnabled: process.env.ACCOUNTS_ENABLED !== 'false',
};
export const FEATURES = { ranked: false, coins: false, ratings: false };
