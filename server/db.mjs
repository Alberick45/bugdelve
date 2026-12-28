import pg from 'pg';
import { config } from './config.mjs';

const { Pool } = pg;
export let pool = null;
export let dbReady = false;
export let dbError = null;

export function hasDb() { return !!config.databaseUrl && config.accountsEnabled; }

export function initDb() {
  if (!hasDb()) return null;
  pool = new Pool({
    connectionString: config.databaseUrl,
    ssl: config.dbSsl ? { rejectUnauthorized: false } : undefined,
    max: 3,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: Math.min(10000, config.dbTimeoutMs),
  });
  pool.on('error', (e) => { dbError = e.message; dbReady = false; });
  return pool;
}

export async function query(text, params = [], ms = config.dbTimeoutMs) {
  if (!pool) throw new Error('db_unavailable');
  let timer;
  const timeout = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('db_timeout')), ms); });
  try {
    const res = await Promise.race([pool.query(text, params), timeout]);
    dbReady = true; dbError = null;
    return res;
  } catch (e) {
    dbError = e.message;
    throw e;
  } finally { clearTimeout(timer); }
}

export async function healthCheck() {
  if (!hasDb()) return { ok: false, enabled: false };
  try { await query('select 1 as ok', [], Math.min(config.dbTimeoutMs, 10000)); return { ok: true, enabled: true }; }
  catch (e) { return { ok: false, enabled: true, error: e.message }; }
}

export async function closeDb() { if (pool) await pool.end().catch(() => {}); }
