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

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.argv[2]) || Number(process.env.PORT) || 8080;

const MAX_PLAYERS = 10;
const MIN_FLOORS = 5;
const MAX_FLOORS = 10;
const COUNTDOWN = 10;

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

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size, players: players.size, uptime: Math.round(process.uptime()) }));
    return;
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
const roomPublic = (r) => ({
  id: r.id, name: r.name, host: hostOf(r)?.name ?? '?', floors: r.floors, mode: r.mode, count: r.players.size, max: MAX_PLAYERS,
  state: r.state, players: [...r.players.values()].slice(0, 8).map((p) => ({ name: p.name, color: p.color })),
});
const roomInfo = (r) => ({ id: r.id, name: r.name, code: r.code, floors: r.floors, hostId: r.hostId, state: r.state, seed: r.seed, mode: r.mode, bonus: r.bonus });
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
  arr.sort((a, b) => (Number(b.finished) - Number(a.finished)) ||
    (a.finished ? a.finishTime - b.finishTime : (b.level - a.level) || (b.bugs - a.bugs) || (a.at - b.at)));
  return arr.map((e, i) => ({ id: e.id, name: e.name, color: e.color, level: e.level, bugs: e.bugs, finished: e.finished, finishTime: e.finishTime, connected: e.connected, gone: e.gone, rank: i + 1 }));
}
const sendBoard = (room, extra = {}) => sendRoom(room, { type: 'board', board: boardOf(room), floors: room.floors, ...extra });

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
      clearInterval(room.timer); clearTimeout(room.hostTimer);
      rooms.delete(room.id);
    } else {
      sendRoom(room, { type: 'player_leave', id: p.id });
      if (room.hostId === p.id) {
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
    if (room.hostId === p.id) {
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
  room.state = 'playing';
  room.startedAt = Date.now();
  room.board = new Map();
  room.players.forEach((p) => {
    room.board.set(p.id, { id: p.id, name: p.name, color: p.color, level: 0, bugs: 0, finished: false, finishTime: 0, connected: !!p.ws, gone: false, at: room.startedAt });
    if (!p.ws) { clearTimeout(p.graceTimer); p.graceTimer = setTimeout(() => expire(p), PLAY_GRACE); }
  });
  sendRoom(room, { type: 'begin', floors: room.floors, startedAt: room.startedAt, board: boardOf(room), room: roomInfo(room) });
  broadcastRooms();
}

function checkEnd(room) {
  if (room.state !== 'playing') return;
  if (![...room.board.values()].every((e) => e.finished || e.gone)) return;
  room.state = 'finished';
  sendBoard(room, { over: true });
  room.players.forEach((p) => { p.room = null; if (!p.ws) { clearTimeout(p.graceTimer); players.delete(p.token); } });
  rooms.delete(room.id);
  broadcastRooms();
}

/** Put a (re)connected player back where they were. */
function resume(p) {
  const room = p.room;
  if (room.state === 'playing') {
    const e = room.board.get(p.id);
    if (e) e.connected = true;
    send(p, { type: 'resume_run', you: p.id, room: roomInfo(room), floors: room.floors, startedAt: room.startedAt, elapsed: Date.now() - room.startedAt, board: boardOf(room), entry: e });
    sendBoard(room);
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
    if (p.room) return send(p, { type: 'error', message: 'Leave your current dungeon first.' });
    const name = clean(m.name, 24);
    if (name.length < 3) return send(p, { type: 'error', message: 'Dungeon name must be at least 3 characters.' });
    const floors = Math.floor(Number(m.floors));
    if (!(floors >= MIN_FLOORS && floors <= MAX_FLOORS)) return send(p, { type: 'error', message: `Floors must be ${MIN_FLOORS}-${MAX_FLOORS}.` });
    if ([...rooms.values()].some((r) => r.name.toLowerCase() === name.toLowerCase())) return send(p, { type: 'error', message: 'A dungeon with that name already exists.' });
    const mode = m.mode === 'shared' ? 'shared' : 'unique';
    const bonus = m.bonus !== false; // bonus (basketball) rounds between floors, on by default
    const room = { id: 'r' + nextId++, name, code: makeCode(), floors, mode, bonus, seed: 1 + Math.floor(Math.random() * 2147483000), hostId: p.id, state: 'waiting', players: new Map(), board: new Map(), startedAt: 0, timer: null, hostTimer: null, cd: 0 };
    rooms.set(room.id, room);
    enter(p, room);
    broadcastRooms();
  },

  join(p, m) {
    if (p.room) return send(p, { type: 'error', message: 'Leave your current dungeon first.' });
    const room = rooms.get(m.roomId);
    if (!room) return send(p, { type: 'error', message: 'That dungeon no longer exists.' });
    if (room.state !== 'waiting') return send(p, { type: 'error', message: 'That dungeon has already started.' });
    if (room.players.size >= MAX_PLAYERS) return send(p, { type: 'error', message: 'That dungeon is full.' });
    if (clean(m.code, 8).toUpperCase() !== room.code) return send(p, { type: 'error', message: 'Wrong code.', wrongCode: true });
    enter(p, room);
    broadcastRooms();
  },

  leave(p) { detach(p); send(p, { type: 'left' }); send(p, { type: 'rooms', rooms: [...rooms.values()].map(roomPublic) }); },

  start(p) {
    const room = p.room;
    if (!room || room.hostId !== p.id || room.state !== 'waiting') return;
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
    if (room && room.hostId === p.id && room.state === 'countdown') { cancelCountdown(room); broadcastRooms(); }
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

  progress(p, m) {
    const room = p.room;
    if (!room || room.state !== 'playing') return;
    const e = room.board.get(p.id);
    if (!e || e.finished) return;
    const level = Math.floor(Number(m.level)), bugs = Math.floor(Number(m.bugs));
    if (!(level >= 0 && level < room.floors && bugs >= 0 && bugs <= 40)) return;
    if (level < e.level) return;
    if (level > e.level + 1) return; // cannot skip floors
    e.level = level; e.bugs = bugs; e.at = Date.now();
    sendBoard(room);
  },

  finished(p) {
    const room = p.room;
    if (!room || room.state !== 'playing') return;
    const e = room.board.get(p.id);
    if (!e || e.finished || e.level !== room.floors - 1) return;
    e.finished = true;
    e.finishTime = Date.now() - room.startedAt;
    e.at = Date.now();
    const rank = [...room.board.values()].filter((x) => x.finished).length;
    sendRoom(room, { type: 'finish', id: p.id, name: p.name, rank, time: e.finishTime });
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

server.listen(port, '0.0.0.0', () => {
  console.log(`Bugdelve running at http://localhost:${port}`);
  for (const list of Object.values(os.networkInterfaces()))
    for (const i of list || []) if (i.family === 'IPv4' && !i.internal) console.log(`  friends on your network: http://${i.address}:${port}`);
});