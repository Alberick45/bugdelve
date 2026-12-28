// Run Phase 1A SQL migrations against DATABASE_URL (Neon/Postgres). Safe to re-run.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initDb, query, closeDb, hasDb } from '../server/db.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'migrations');

async function main() {
  if (!hasDb()) { console.log('No DATABASE_URL / accounts disabled; nothing to migrate.'); return; }
  initDb();
  await query(`create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())`);
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  for (const f of files) {
    const done = await query('select 1 from schema_migrations where name=$1', [f]);
    if (done.rowCount) { console.log('skip', f); continue; }
    const sql = fs.readFileSync(path.join(dir, f), 'utf8');
    await query('begin');
    try {
      await query(sql);
      await query('insert into schema_migrations (name) values ($1)', [f]);
      await query('commit');
      console.log('applied', f);
    } catch (e) {
      await query('rollback').catch(() => {});
      throw e;
    }
  }
  console.log('migrations complete');
}

main().catch((e) => { console.error(e.message); process.exitCode = 1; }).finally(() => closeDb());
