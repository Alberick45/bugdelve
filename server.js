// Bugdelve server: static files + WebSocket lobby/rooms. Run: node server.js [port]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import zlib from 'node:zlib';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import { WebSocketServer } from 'ws';
import { config, FEATURES } from './server/config.mjs';
import { initDb, hasDb, healthCheck } from './server/db.mjs';
import { signup, login, resetPassword, createSession, getSessionUser, deleteSession, clearSessionCookie, publicUser, rateLimit } from './server/auth.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.argv[2]) || config.port;

const MAX_PLAYERS = 10;
const MAX_CLASS = 41; // classroom rooms: a teacher (who watches) plus 40 students
const MIN_FLOORS = 5;
const MAX_FLOORS = 10;
const COUNTDOWN = 10;
const FINISH_WINDOW_SEC = 60;
const newRoundId = () => crypto.randomBytes(6).toString('hex');

// ───────────────────────── static files ─────────────────────────
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.wasm': 'application/wasm', '.zip': 'application/zip',
};
// Only these are public (keeps tools/solutions*.mjs, node_modules and the server source private).
const gzip = promisify(zlib.gzip);
const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.wasm']);
const cache = new Map(); // file -> { mtime, etag, raw, gz }  (assets are ~15 MB total, kept in RAM)
async function load(file) {
  const st = await fs.promises.stat(file);
  let c = cache.get(file);
  if (!c || c.mtime !== st.mtimeMs) {
    c = { mtime: st.mtimeMs, etag: `\"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}\"`, raw: await fs.promises.readFile(file), gz: null };
    cache.set(file, c);
  }
  return c;
}
const PUBLIC = [/^\/$/, /^\/index\.html$/, /^\/style\.css$/, /^\/js\//, /^\/vendor\//];

const json = (res, status, body, extraHeaders = {}) => {
  const data = JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(data), ...extraHeaders });
  res.end(data);
};
const readJson = async (req, max = 8192) => {
  let raw = '';
  for await (const chunk of req) { raw += chunk; if (raw.length > max) throw new Error('too_large'); }
  try { return raw ? JSON.parse(raw) : {}; } catch { throw new Error('bad_json'); }
};
const ipOf = (req) => (req.headers['x-forwarded-for'] || '').toString().split(',')[0].trim() || req.socket?.remoteAddress || 'unknown';
const isLocal = (req) => ['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket?.remoteAddress);
const acctDisabled = () => !hasDb();
const withAcct = async (req, res, fn) => {
  if (acctDisabled()) return json(res, 503, { ok: false, guestOk: true, error: 'Accounts are unavailable right now. Guest play still works.' });
  try { return await fn(); }
  catch (e) { return json(res, 503, { ok: false, guestOk: true, error: 'Accounts are unavailable right now. Guest play still works.' }); }
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  let p = decodeURIComponent(url.pathname);
  if (p === '/healthz') {
    const db = await healthCheck().catch(() => ({ ok: false, enabled: hasDb() }));
    return json(res, 200, {
      ok: true,
      rooms: rooms.size,
      players: players.size,
      uptime: Math.round(process.uptime()),
      ranked: FEATURES.ranked,
      accounts: { enabled: !!db.enabled, ok: !!db.ok, guestOk: true },
    });
  }

  if (p.startsWith('/api/auth/')) {
    const method = req.method || 'GET';
    const ip = ipOf(req);
    if (p === '/api/auth/status' && method === 'GET') {
      if (acctDisabled()) return json(res, 200, { ok: true, accountsEnabled: false, guestOk: true, user: null, reason: 'not_configured' });
      try {
        const user = await getSessionUser(req);
        return json(res, 200, { ok: true, accountsEnabled: true, guestOk: true, user: publicUser(user) });
      } catch {
        return json(res, 200, { ok: true, accountsEnabled: true, guestOk: true, user: null, dbDown: true, error: 'Accounts are unavailable right now. Guest play still works.' });
      }
    }
    if (p === '/api/auth/signup' && method === 'POST') {
      const rl = rateLimit('signup:' + ip, config.signupMax, config.signupWindowMs);
      if (!rl.ok) return json(res, 429, { ok: false, guestOk: true, error: 'Too many signup attempts. Try again later.' });
      return withAcct(req, res, async () => {
        const body = await readJson(req);
        const out = await signup(body);
        if (out.error) return json(res, out.status || 400, { ok: false, guestOk: true, error: out.error });
        const sess = await createSession(out.user.id, req);
        return json(res, 201, { ok: true, user: out.user, recoveryCode: out.recoveryCode, recoveryNote: 'Save this recovery code now. It is shown only once. Do not use your real name.' }, { 'Set-Cookie': sess.cookie });
      });
    }
    if (p === '/api/auth/login' && method === 'POST') {
      const rl = rateLimit('login:' + ip, config.loginMax, config.loginWindowMs);
      if (!rl.ok) return json(res, 429, { ok: false, guestOk: true, error: 'Too many login attempts. Try again later.' });
      return withAcct(req, res, async () => {
        const body = await readJson(req);
        const out = await login(body);
        if (out.error) return json(res, out.status || 400, { ok: false, guestOk: true, error: out.error });
        const sess = await createSession(out.user.id, req);
        return json(res, 200, { ok: true, user: out.user }, { 'Set-Cookie': sess.cookie });
      });
    }
    if (p === '/api/auth/logout' && method === 'POST') {
      return withAcct(req, res, async () => {
        await deleteSession(req);
        return json(res, 200, { ok: true, guestOk: true }, { 'Set-Cookie': clearSessionCookie(req) });
      });
    }
    if (p === '/api/auth/recover' && method === 'POST') {
      const rl = rateLimit('recover:' + ip, config.loginMax, config.loginWindowMs);
      if (!rl.ok) return json(res, 429, { ok: false, guestOk: true, error: 'Too many attempts. Try again later.' });
      return withAcct(req, res, async () => {
        const body = await readJson(req);
        const out = await resetPassword(body);
        if (out.error) return json(res, out.status || 400, { ok: false, guestOk: true, error: out.error });
        return json(res, 200, { ok: true, recoveryCode: out.recoveryCode, recoveryNote: 'Password reset. Save this new recovery code now. It is shown only once.' }, { 'Set-Cookie': clearSessionCookie(req) });
      });
    }
    if (p === '/api/auth/migrate' && method === 'POST') {
      if (!isLocal(req)) return json(res, 403, { ok: false, error: 'Local only.' });
      return withAcct(req, res, async () => {
        // lazy import to avoid startup cost
        const { execSync } = await import('node:child_process');
        execSync('node tools/migrate.mjs', { cwd: root, stdio: 'inherit' });
        return json(res, 200, { ok: true });
      });
    }
    return json(res, 404, { ok: false, error: 'Not found.' });
  }

  if (p === '/api/leaderboard' || p === '/api/leaderboard/submit') {
    const method = req.method || 'GET';
    if (p === '/api/leaderboard/submit' && method === 'POST') {
      return withAcct(req, res, async () => {
        const user = await getSessionUser(req);
        if (!user) return json(res, 401, { ok: false, error: 'Login required.' });
        const body = await readJson(req);
        const mode = String(body.mode || 'quick');
        const score = Number(body.score) || 0;
        const floorReached = Number(body.floorReached) || 1;
        const floors = Number(body.floors) || 0;
        const stars = Number(body.stars) || 0;
        const hints = Number(body.hints) || 0;
        const timeMs = Number(body.timeMs) || 0;
        const { query } = await import('./server/db.mjs');
        await query('insert into scores (user_id, mode, floors, floor_reached, score, stars, hints, time_ms) values ($1,$2,$3,$4,$5,$6,$7,$8)',
          [user.id, mode, floors, floorReached, score, stars, hints, timeMs]);
        return json(res, 200, { ok: true });
      });
    }
    if (p === '/api/leaderboard' && method === 'GET') {
      return withAcct(req, res, async () => {
        const mode = url.searchParams.get('mode') || 'quick';
        const limit = Math.min(50, Number(url.searchParams.get('limit')) || 20);
        const { query } = await import('./server/db.mjs');
        const r = await query('select s.score, s.mode, s.floor_reached, s.floors, s.stars, s.created_at, u.display_name, u.username from scores s join users u on u.id=s.user_id where s.mode=$1 order by s.score desc, s.floor_reached desc limit $2', [mode, limit]);
        return json(res, 200, { ok: true, entries: r.rows });
      });
    }
    return json(res, 404, { ok: false, error: 'Not found.' });
  }

  if (p === '/') p = '/index.html';
  const file = path.resolve(root, '.' + p);
  if (!file.startsWith(root + path.sep) || !PUBLIC.some((r) => r.test(p))) {
    res.writeHead(404).end('Not found');
    return;
  }
  load(file)
    .then(async (c) => {
      if (req.headers['if-none-match'] === c.etag) {
        res.writeHead(304, { ETag: c.etag });
        return res.end();
      }
      const ext = path.extname(file);
      const headers = {
        'Content-Type': types[ext] || 'application/octet-stream',
        // vendor files never change: cache for a week. Everything else revalidates with the ETag (cheap 304).
        'Cache-Control': p.startsWith('/vendor/') ? 'public, max-age=604800' : 'no-cache',
        ETag: c.etag,
        Vary: 'Accept-Encoding',
      };
      let body = c.raw;
      if (COMPRESSIBLE.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
        c.gz ||= await gzip(c.raw, { level: 6 }); // compressed once, then served from memory
        body = c.gz;
        headers['Content-Encoding'] = 'gzip';
      }
      headers['Content-Length'] = body.length;
      res.writeHead(200, headers);
      res.end(body);
    })
    .catch(() => res.writeHead(404).end('Not found'));
});

// ───────────────────────── multiplayer state ─────────────────────────
// Identity is a secret per-browser TOKEN. A player survives disconnects (closed tab, dropped Wi-Fi, phone locked):
// they keep their seat, host status and race progress for a grace period and are put straight back in on return.
const LOBBY_GRACE = (Number(process.env.LOBBY_GRACE_S) || 300) * 1000;   // waiting room: 5 min
const PLAY_GRACE = (Number(process.env.PLAY_GRACE_S) || 900) * 1000;     // during a race: 15 min
const HOST_GRACE = (Number(process.env.HOST_GRACE_S) || 45) * 1000;      // host may be away this long before the host role moves on

let nextId = 1;
const players = new Map(); // token -> player record (online or inside its grace period)
const rooms = new Map();   // id -> room
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const rand = (a, b) => a + Math.random() * (b - a);
const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
const send = (p, msg) => { if (p.ws && p.ws.readyState === 1) p.ws.send(JSON.stringify(msg)); };
const sendRoom = (room, msg) => room.players.forEach((p) => send(p, msg));

function makeCode() {
  for (;;) {
    let s = '';
    for (let i = 0; i < 5; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    if (![...rooms.values()].some((r) => r.code === s)) return s;
  }
}

const hostOf = (room) => room.players.get(room.hostId);
const maxOf = (r) => (r.classroom ? MAX_CLASS : MAX_PLAYERS);
const isTeacher = (r, p) => !!r.classroom && r.hostId === p.id;

/** Send the teacher the per-topic results (batched: a whole class reports at once). */
function sendReport(room, now = false) {
  if (!room.classroom) return;
  const flush = () => {
    room.reportTimer = null;
    const teacher = hostOf(room);
    if (teacher) send(teacher, { type: 'class_report', roundId: room.roundId, report: [...room.stats.values()] });
  };
  if (now) { clearTimeout(room.reportTimer); flush(); } else room.reportTimer ||= setTimeout(flush, 1000);
}

const roomPublic = (r) => ({
  id: r.id, name: r.name, host: hostOf(r)?.name ?? '?', floors: r.floors, mode: r.mode, count: r.players.size, max: maxOf(r), classroom: !!r.classroom,
  state: r.state, locked: !!r.locked, players: [...r.players.values()].slice(0, 8).map((p) => ({ name: p.name, color: p.color })),
});
const roomInfo = (r) => ({ id: r.id, name: r.name, code: r.code, floors: r.floors, hostId: r.hostId, state: r.state, seed: r.seed, mode: r.mode, bonus: r.bonus, roundId: r.roundId, locked: !!r.locked, hintsEnabled: r.hintsEnabled !== false, finishCloseSec: r.finishCloseSec ?? FINISH_WINDOW_SEC, finishAt: r.finishAt || 0, classroom: !!r.classroom });
const playerInfo = (p) => ({ id: p.id, name: p.name, color: p.color, x: p.x, z: p.z, yaw: p.yaw, away: !p.ws });

let roomsDirty = false;
function broadcastRooms() {
  if (roomsDirty) return;
  roomsDirty = true;
  setTimeout(() => {
    roomsDirty = false;
    const list = [...rooms.values()].map(roomPublic);
    players.forEach((p) => { if (!p.room && p.ws && p.hello) send(p, { type: 'rooms', rooms: list }); });
  }, 50);
}

function boardOf(room) {
  const arr = [...room.board.values()];
  arr.sort((a, b) => {
    const af = a.finished && !a.dnf, bf = b.finished && !b.dnf;
    if (af !== bf) return Number(bf) - Number(af);
    if (af && bf) return a.finishTime - b.finishTime;
    return (b.level - a.level) || (b.bugs - a.bugs) || (a.at - b.at);
  });
  return arr.map((e, i) => ({ id: e.id, name: e.name, color: e.color, level: e.level, bugs: e.bugs, finished: e.finished, finishTime: e.finishTime, connected: e.connected, gone: e.gone, dnf: !!e.dnf, rank: i + 1 }));
}
const sendBoard = (room, extra = {}) => sendRoom(room, { type: 'board', board: boardOf(room), floors: room.floors, roundId: room.roundId, finishAt: room.finishAt || 0, ...extra });

const roomHost = (room, p) => room && p && room.hostId === p.id;
const requireHost = (p, room, states) => {
  if (!room || !p.room || p.room !== room) return 'You are not in that dungeon.';
  if (!roomHost(room, p)) return 'Only the host can do that.';
  if (states && !states.includes(room.state)) return 'That action is not available right now.';
  return null;
};
const activeBoard = (room) => [...room.board.values()].filter((e) => !e.finished && !e.gone);
const clearFinishTimer = (room) => { clearTimeout(room.finishTimer); room.finishTimer = null; };

function transferHost(room) {
  clearTimeout(room.hostTimer);
  const next = [...room.players.values()].find((q) => q.ws) || room.players.values().next().value;
  if (!next || next.id === room.hostId) return;
  room.hostId = next.id;
  sendRoom(room, { type: 'host', hostId: room.hostId });
  broadcastRooms();
}

/** Remove a player from their room for good (explicit leave, or grace period over). */
function detach(p) {
  const room = p.room;
  if (!room) return;
  p.room = null;
  clearTimeout(p.graceTimer);
  if (room.state === 'playing') {
    const e = room.board.get(p.id);
    if (e) { e.connected = false; e.gone = true; }
    room.players.delete(p.id);
    sendBoard(room);
    checkEnd(room);
  } else {
    room.players.delete(p.id);
    if (room.players.size === 0) {
      clearInterval(room.timer); clearTimeout(room.hostTimer); clearFinishTimer(room); clearTimeout(room.cleanupTimer);
      rooms.delete(room.id);
    } else {
      sendRoom(room, { type: 'player_leave', id: p.id });
      if (room.hostId === p.id) {
        room.classroom = false; // the teacher left for good: a student must not inherit a watch-only role
        room.hostId = [...room.players.values()].find((q) => q.ws)?.id ?? room.players.keys().next().value;
        sendRoom(room, { type: 'host', hostId: room.hostId });
        if (room.state === 'countdown') cancelCountdown(room);
      }
    }
  }
  broadcastRooms();
}

/** Connection lost: keep the seat for a while. */
function goAway(p) {
  const room = p.room;
  if (!room) return;
  if (room.state === 'playing') {
    const e = room.board.get(p.id);
    if (e) e.connected = false;
    sendBoard(room);
  } else {
    sendRoom(room, { type: 'player_away', id: p.id });
    if (room.hostId === p.id && !room.classroom) {
      clearTimeout(room.hostTimer);
      room.hostTimer = setTimeout(() => { if (!p.ws && room.hostId === p.id) transferHost(room); }, HOST_GRACE);
    }
  }
  clearTimeout(p.graceTimer);
  p.graceTimer = setTimeout(() => expire(p), room.state === 'playing' ? PLAY_GRACE : LOBBY_GRACE);
}

function expire(p) {
  p.graceTimer = null;
  if (p.ws) return;
  detach(p);
  players.delete(p.token);
}

function cancelCountdown(room) {
  clearInterval(room.timer);
  room.state = 'waiting';
  sendRoom(room, { type: 'countdown_cancel' });
}

function beginRun(room) {
  clearInterval(room.timer);
  clearFinishTimer(room);
  clearTimeout(room.cleanupTimer);
  room.state = 'playing';
  room.startedAt = Date.now();
  room.finishAt = 0;
  room.roundId = newRoundId();
  room.board = new Map();
  room.stats = new Map();
  room.players.forEach((p) => {
    if (isTeacher(room, p)) return; // the teacher watches, they do not race
    room.board.set(p.id, { id: p.id, name: p.name, color: p.color, level: 0, bugs: 0, finished: false, finishTime: 0, connected: !!p.ws, gone: false, at: room.startedAt });
    if (!p.ws) { clearTimeout(p.graceTimer); p.graceTimer = setTimeout(() => expire(p), PLAY_GRACE); }
  });
  sendRoom(room, { type: 'begin', floors: room.floors, startedAt: room.startedAt, board: boardOf(room), room: roomInfo(room) });
  broadcastRooms();
}

function finalizeRun(room, reason = 'done') {
  if (room.state !== 'playing') return;
  clearFinishTimer(room);
  room.finishAt = room.finishAt || Date.now();
  // anyone not finished (still racing, away, or gone) is ranked by progress behind finishers
  room.board.forEach((e) => { if (!e.finished) { e.finished = true; e.finishTime = Date.now() - room.startedAt; e.dnf = true; } });
  room.state = 'finished';
  sendBoard(room, { over: true, reason });
  sendReport(room, true);
  // keep connected players seated for rematch; disconnected players keep normal grace.
  room.players.forEach((p) => { clearTimeout(p.graceTimer); if (!p.ws) p.graceTimer = setTimeout(() => expire(p), LOBBY_GRACE); });
  clearTimeout(room.cleanupTimer);
  room.cleanupTimer = setTimeout(() => {
    if (room.state !== 'finished') return;
    [...room.players.values()].forEach((p) => { send(p, { type: 'left' }); p.room = null; clearTimeout(p.graceTimer); if (!p.ws) players.delete(p.token); });
    room.players.clear();
    rooms.delete(room.id);
    broadcastRooms();
  }, (room.classroom ? 60 : 10) * 60 * 1000); // a teacher may sit and discuss the results
  broadcastRooms();
}

function startFinishWindow(room) {
  if (room.classroom || room.finishAt || room.state !== 'playing') return; // in class the teacher ends the race
  const sec = Math.max(10, Math.min(300, Number(room.finishCloseSec) || FINISH_WINDOW_SEC));
  room.finishCloseSec = sec;
  room.finishAt = Date.now() + sec * 1000;
  sendRoom(room, { type: 'finish_window', roundId: room.roundId, finishAt: room.finishAt, sec });
  clearFinishTimer(room);
  room.finishTimer = setTimeout(() => finalizeRun(room, 'timeout'), room.finishAt - Date.now() + 50);
}

function checkEnd(room) {
  if (room.state !== 'playing') return;
  const left = activeBoard(room);
  if (left.length === 0) { finalizeRun(room, 'done'); return; }
  // if the finish window is already running and nobody can still finish, close now
  if (room.finishAt && !left.some((e) => e.connected)) finalizeRun(room, 'done');
}

/** Put a (re)connected player back where they were. */
function resume(p) {
  const room = p.room;
  if (room.state === 'playing') {
    const e = room.board.get(p.id);
    if (e) e.connected = true;
    send(p, { type: 'resume_run', you: p.id, room: roomInfo(room), floors: room.floors, startedAt: room.startedAt, elapsed: Date.now() - room.startedAt, board: boardOf(room), entry: e });
    sendBoard(room);
    if (isTeacher(room, p)) sendReport(room, true);
  } else {
    clearTimeout(room.hostTimer);
    send(p, { type: 'joined', you: p.id, resumed: true, room: roomInfo(room), players: [...room.players.values()].map(playerInfo) });
    if (room.state === 'countdown') send(p, { type: 'countdown', n: room.cd });
    room.players.forEach((q) => { if (q !== p) send(q, { type: 'player_back', id: p.id }); });
  }
}

const handlers = {
  hello(conn, m) {
    let token = typeof m.token === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(m.token) ? m.token : null;
    let p = token && players.get(token);
    if (p) {
      const old = p.ws;
      p.ws = conn.ws;
      if (old && old !== conn.ws) { try { old.close(4000, 'replaced'); } catch {} }
      clearTimeout(p.graceTimer); p.graceTimer = null;
    } else {
      token = token || crypto.randomBytes(18).toString('base64url');
      p = { id: nextId++, token, ws: conn.ws, name: '', color: '#ff9a3c', room: null, hello: false, x: 0, z: 0, yaw: 0, moving: 0, dirty: false, lastChat: 0, graceTimer: null };
      players.set(token, p);
    }
    conn.p = p;
    if (!p.room) {
      p.name = clean(m.name, 16) || p.name || `Coder${p.id}`;
      p.color = /^#[0-9a-f]{6}$/i.test(m.color) ? m.color : p.color;
    }
    p.hello = true;
    send(p, { type: 'hello_ok', id: p.id, token, resumed: !!p.room, limits: { minFloors: MIN_FLOORS, maxFloors: MAX_FLOORS, maxPlayers: MAX_PLAYERS } });
    if (p.room) resume(p);
    else send(p, { type: 'rooms', rooms: [...rooms.values()].map(roomPublic) });
  },

  create(p, m) {
    if (p.room) return send(p, { type: 'error', code: 'in_room', message: 'Leave your current dungeon first.' });
    const name = clean(m.name, 24);
    if (name.length < 3) return send(p, { type: 'error', code: 'name', message: 'Dungeon name must be at least 3 characters.' });
    const floors = Math.floor(Number(m.floors));
    if (!(floors >= MIN_FLOORS && floors <= MAX_FLOORS)) return send(p, { type: 'error', code: 'floors', message: `Floors must be ${MIN_FLOORS}-${MAX_FLOORS}.` });
    if ([...rooms.values()].some((r) => r.name.toLowerCase() === name.toLowerCase())) return send(p, { type: 'error', code: 'name_taken', message: 'A dungeon with that name already exists.' });
    const mode = m.mode === 'shared' ? 'shared' : 'unique';
    const bonus = m.bonus !== false; // bonus (basketball) rounds between floors, on by default
    const finishCloseSec = Math.max(10, Math.min(300, Math.floor(Number(m.finishCloseSec) || FINISH_WINDOW_SEC)));
    const room = { id: 'r' + nextId++, name, code: makeCode(), floors, mode, bonus, seed: 1 + Math.floor(Math.random() * 2147483000), hostId: p.id, state: 'waiting', players: new Map(), board: new Map(), startedAt: 0, timer: null, hostTimer: null, finishTimer: null, cd: 0, roundId: newRoundId(), locked: false, hintsEnabled: true, finishCloseSec, finishAt: 0, kicked: new Set(), classroom: m.classroom === true, stats: new Map(), reportTimer: null };
    rooms.set(room.id, room);
    enter(p, room);
    broadcastRooms();
  },

  join(p, m) {
    if (p.room) return send(p, { type: 'error', code: 'in_room', message: 'Leave your current dungeon first.' });
    const code = clean(m.code, 8).toUpperCase();
    const byId = m.roomId ? rooms.get(m.roomId) : null;
    const byCode = code ? [...rooms.values()].find((r) => r.code === code) : null;
    const room = byId || byCode;
    if (!room) return send(p, { type: 'error', code: byCode === undefined && code ? 'not_found' : 'not_found', message: code ? 'No dungeon found for that code.' : 'That dungeon no longer exists.' });
    if (byId && byCode && byId !== byCode) return send(p, { type: 'error', code: 'wrong_code', wrongCode: true, message: 'That code does not match this dungeon.' });
    if (room.kicked && room.kicked.has(p.token)) return send(p, { type: 'error', code: 'kicked', message: 'You were removed from this dungeon by the host.' });
    if (room.state !== 'waiting') return send(p, { type: 'error', code: 'started', message: 'That dungeon has already started.' });
    if (room.locked) return send(p, { type: 'error', code: 'locked', message: 'That dungeon is locked by the host.' });
    if (room.players.size >= maxOf(room)) return send(p, { type: 'error', code: 'full', message: 'That dungeon is full.' });
    if (code !== room.code) return send(p, { type: 'error', code: 'wrong_code', wrongCode: true, message: 'Wrong code.' });
    enter(p, room);
    broadcastRooms();
  },

  leave(p) { detach(p); send(p, { type: 'left' }); send(p, { type: 'rooms', rooms: [...rooms.values()].map(roomPublic) }); },

  start(p) {
    const room = p.room;
    const err = requireHost(p, room, ['waiting']);
    if (err) return send(p, { type: 'error', code: 'host', message: err });
    if (room.classroom && room.players.size < 2) return send(p, { type: 'error', code: 'host', message: 'Wait for at least one student to join.' });
    room.state = 'countdown';
    room.cd = COUNTDOWN;
    sendRoom(room, { type: 'countdown', n: room.cd });
    broadcastRooms();
    room.timer = setInterval(() => {
      room.cd--;
      if (room.cd > 0) sendRoom(room, { type: 'countdown', n: room.cd });
      else beginRun(room);
    }, 1000);
  },

  cancel(p) {
    const room = p.room;
    const err = requireHost(p, room, ['countdown']);
    if (err) return send(p, { type: 'error', code: 'host', message: err });
    cancelCountdown(room); broadcastRooms();
  },

  room_settings(p, m) {
    const room = p.room;
    const err = requireHost(p, room, ['waiting']);
    if (err) return send(p, { type: 'error', code: 'host', message: err });
    if (typeof m.locked === 'boolean') room.locked = m.locked;
    if (typeof m.hintsEnabled === 'boolean') room.hintsEnabled = m.hintsEnabled;
    if (m.finishCloseSec != null) room.finishCloseSec = Math.max(10, Math.min(300, Math.floor(Number(m.finishCloseSec) || FINISH_WINDOW_SEC)));
    sendRoom(room, { type: 'room_settings', room: roomInfo(room) });
    broadcastRooms();
  },

  kick(p, m) {
    const room = p.room;
    const err = requireHost(p, room, ['waiting', 'countdown']);
    if (err) return send(p, { type: 'error', code: 'host', message: err });
    const target = [...room.players.values()].find((q) => q.id === m.id);
    if (!target) return send(p, { type: 'error', code: 'not_found', message: 'Player not found.' });
    if (target.id === p.id) return send(p, { type: 'error', code: 'self', message: 'You cannot kick yourself.' });
    room.kicked.add(target.token);
    send(target, { type: 'kicked', roomId: room.id, message: 'You were removed from this dungeon by the host.' });
    detach(target);
    if (room.state === 'countdown') { cancelCountdown(room); }
    sendRoom(room, { type: 'chat', id: p.id, name: 'Host', color: '#ff9a3c', text: `${target.name} was removed by the host.` });
    if (target.ws) send(target, { type: 'left' });
    broadcastRooms();
  },

  rematch(p) {
    const room = p.room;
    const err = requireHost(p, room, ['finished']);
    if (err) return send(p, { type: 'error', code: 'host', message: err });
    clearFinishTimer(room);
    clearInterval(room.timer);
    room.state = 'waiting';
    room.seed = 1 + Math.floor(Math.random() * 2147483000);
    room.roundId = newRoundId();
    room.startedAt = 0; room.finishAt = 0; room.cd = 0;
    room.board = new Map();
    const roster = [...room.players.values()];
    roster.forEach((q) => {
      clearTimeout(q.graceTimer); q.graceTimer = null;
      // disconnected players lose their seat on rematch (they were told/held only for the old round)
      if (!q.ws) { room.players.delete(q.id); players.delete(q.token); q.room = null; return; }
      q.x = rand(-3, 3); q.z = rand(5, 8); q.yaw = 0; q.moving = 0; q.dirty = false;
    });
    if (room.players.size === 0) { rooms.delete(room.id); broadcastRooms(); return; }
    if (!room.players.has(room.hostId)) {
      room.hostId = room.players.keys().next().value;
    }
    room.players.forEach((q) => send(q, { type: 'rematch', you: q.id, room: roomInfo(room), players: [...room.players.values()].map(playerInfo) }));
    broadcastRooms();
  },

  move(p, m) {
    if (!p.room || p.room.state === 'playing') return;
    const num = (v, lo, hi) => Math.min(hi, Math.max(lo, Number(v) || 0));
    p.x = num(m.x, -13, 13); p.z = num(m.z, -10, 10); p.yaw = num(m.yaw, -10, 10); p.moving = m.moving ? 1 : 0;
    p.dirty = true;
  },

  chat(p, m) {
    if (!p.room) return;
    const now = Date.now();
    if (now - p.lastChat < 400) return;
    p.lastChat = now;
    const text = clean(m.text, 120);
    if (text) sendRoom(p.room, { type: 'chat', id: p.id, name: p.name, color: p.color, text });
  },

  // classroom only: a student reports how an attempt at a topic went, for the teacher's table
  stat(p, m) {
    const room = p.room;
    if (!room || !room.classroom || room.state !== 'playing' || !room.board.has(p.id)) return;
    if (m.roundId && m.roundId !== room.roundId) return;
    let s = room.stats.get(p.id);
    if (!s) room.stats.set(p.id, (s = { id: p.id, name: p.name, topics: {} }));
    for (const it of Array.isArray(m.items) ? m.items.slice(0, 8) : []) {
      const tag = clean(it?.tag, 40);
      if (!tag || tag === '__proto__' || (!Object.hasOwn(s.topics, tag) && Object.keys(s.topics).length >= 60)) continue;
      const t = Object.hasOwn(s.topics, tag) ? s.topics[tag] : (s.topics[tag] = { tries: 0, fails: 0, hints: 0, solved: 0 });
      if (it.hint === true) t.hints++;
      else { t.tries++; if (it.ok === true) t.solved++; else t.fails++; }
    }
    sendReport(room);
  },

  end_race(p) {
    const room = p.room;
    const err = requireHost(p, room, ['playing']);
    if (err) return send(p, { type: 'error', code: 'host', message: err });
    if (room.classroom) finalizeRun(room, 'teacher');
  },

  progress(p, m) {
    const room = p.room;
    if (!room || room.state !== 'playing') return;
    if (m.roundId && m.roundId !== room.roundId) return; // stale message from previous round
    const e = room.board.get(p.id);
    if (!e || e.finished) return;
    const level = Math.floor(Number(m.level)), bugs = Math.floor(Number(m.bugs));
    if (!(level >= 0 && level < room.floors && bugs >= 0 && bugs <= 40)) return;
    if (level < e.level) return;
    if (level > e.level + 1) return; // cannot skip floors
    e.level = level; e.bugs = bugs; e.at = Date.now();
    sendBoard(room);
  },

  finished(p, m) {
    const room = p.room;
    if (!room || room.state !== 'playing') return;
    if (m.roundId && m.roundId !== room.roundId) return; // stale
    if (room.finishAt && Date.now() > room.finishAt) return; // late
    const e = room.board.get(p.id);
    if (!e || e.finished) return; // duplicate/late
    if (e.level !== room.floors - 1) return;
    e.finished = true;
    e.finishTime = Date.now() - room.startedAt;
    e.at = Date.now();
    const rank = [...room.board.values()].filter((x) => x.finished && !x.dnf).length;
    sendRoom(room, { type: 'finish', id: p.id, name: p.name, rank, time: e.finishTime, roundId: room.roundId });
    startFinishWindow(room);
    sendBoard(room);
    checkEnd(room);
  },
};

function enter(p, room) {
  let name = p.name, k = 2;
  while ([...room.players.values()].some((q) => q.name.toLowerCase() === name.toLowerCase())) name = `${p.name} ${k++}`;
  p.name = name;
  p.room = room;
  p.x = rand(-3, 3); p.z = rand(5, 8); p.yaw = 0; p.moving = 0; p.dirty = false;
  room.players.set(p.id, p);
  send(p, { type: 'joined', you: p.id, room: roomInfo(room), players: [...room.players.values()].map(playerInfo) });
  room.players.forEach((q) => { if (q !== p) send(q, { type: 'player_join', player: playerInfo(p) }); });
}

// ───────────────────────── websocket ─────────────────────────
// Optional origin allow-list (comma separated), e.g. ALLOWED_ORIGINS=https://bugdelve.vercel.app,https://play.example.com
// Leave unset to accept any origin (fine for same-host deployments and local play).
const ALLOWED = (process.env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
const wss = new WebSocketServer({
  server, path: '/ws', maxPayload: 4096,
  verifyClient: ({ origin }) => !ALLOWED.length || ALLOWED.includes(origin),
});
const conns = new Set();
wss.on('connection', (ws) => {
  const conn = { ws, p: null, tokens: 60, alive: true };
  conns.add(conn);
  ws.on('pong', () => (conn.alive = true));
  ws.on('message', (data) => {
    if (conn.tokens-- <= 0) return;
    let m;
    try { m = JSON.parse(data); } catch { return; }
    if (!m || typeof m.type !== 'string') return;
    try {
      if (m.type === 'hello') handlers.hello(conn, m);
      else if (conn.p && conn.p.ws === ws && handlers[m.type]) handlers[m.type](conn.p, m);
    } catch (e) { console.error('handler error', m.type, e); }
  });
  ws.on('close', () => {
    conns.delete(conn);
    const p = conn.p;
    if (!p || p.ws !== ws) return; // replaced by a newer connection
    p.ws = null;
    if (!p.room) { players.delete(p.token); return; }
    goAway(p);
  });
  ws.on('error', () => {});
});

setInterval(() => conns.forEach((c) => (c.tokens = Math.min(60, c.tokens + 30))), 1000);
setInterval(() => conns.forEach((c) => { if (!c.alive) return c.ws.terminate(); c.alive = false; c.ws.ping(); }), 25000);
// position relay for waiting rooms (10 Hz)
setInterval(() => {
  rooms.forEach((room) => {
    if (room.state === 'playing') return;
    const moved = [...room.players.values()].filter((p) => p.dirty);
    if (!moved.length) return;
    moved.forEach((p) => (p.dirty = false));
    sendRoom(room, { type: 'pos', p: moved.map((p) => [p.id, +p.x.toFixed(2), +p.z.toFixed(2), +p.yaw.toFixed(2), p.moving]) });
  });
}, 100);

if (hasDb()) initDb();
server.listen(port, '0.0.0.0', () => {
  console.log(`Bugdelve running at http://localhost:${port}`);
  if (hasDb()) console.log('Accounts: Neon Postgres configured (run: node tools/migrate.mjs)');
  else console.log('Accounts: disabled (no DATABASE_URL): guest play works');
  for (const list of Object.values(os.networkInterfaces()))
    for (const i of list || []) if (i.family === 'IPv4' && !i.internal) console.log(`  friends on your network: http://${i.address}:${port}`);
});