// Bugdelve server: static files + WebSocket lobby/rooms. Run: node server.js [port]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import zlib from 'node:zlib';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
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
    res.end(JSON.stringify({ ok: true, rooms: rooms.size, players: clients.size, uptime: Math.round(process.uptime()) }));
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
let nextId = 1;
const clients = new Set();
const rooms = new Map(); // id -> room
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const rand = (a, b) => a + Math.random() * (b - a);
const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
const send = (c, msg) => { if (c.ws.readyState === 1) c.ws.send(JSON.stringify(msg)); };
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
  id: r.id, name: r.name, host: hostOf(r)?.name ?? '?', floors: r.floors, count: r.players.size, max: MAX_PLAYERS,
  state: r.state, players: [...r.players.values()].slice(0, 8).map((p) => ({ name: p.name, color: p.color })),
});
const roomInfo = (r) => ({ id: r.id, name: r.name, code: r.code, floors: r.floors, hostId: r.hostId, state: r.state });
const playerInfo = (p) => ({ id: p.id, name: p.name, color: p.color, x: p.x, z: p.z, yaw: p.yaw });

let roomsDirty = false;
function broadcastRooms() {
  if (roomsDirty) return;
  roomsDirty = true;
  setTimeout(() => {
    roomsDirty = false;
    const list = [...rooms.values()].map(roomPublic);
    clients.forEach((c) => { if (!c.room && c.hello) send(c, { type: 'rooms', rooms: list }); });
  }, 50);
}

function boardOf(room) {
  const arr = [...room.board.values()];
  arr.sort((a, b) => (Number(b.finished) - Number(a.finished)) ||
    (a.finished ? a.finishTime - b.finishTime : (b.level - a.level) || (b.bugs - a.bugs) || (a.at - b.at)));
  return arr.map((e, i) => ({ id: e.id, name: e.name, color: e.color, level: e.level, bugs: e.bugs, finished: e.finished, finishTime: e.finishTime, connected: e.connected, rank: i + 1 }));
}
const sendBoard = (room, extra = {}) => sendRoom(room, { type: 'board', board: boardOf(room), floors: room.floors, ...extra });

function detach(c) {
  const room = c.room;
  if (!room) return;
  c.room = null;
  room.players.delete(c.id);
  if (room.state === 'playing') {
    const e = room.board.get(c.id);
    if (e) e.connected = false;
    sendBoard(room);
    checkEnd(room);
  } else {
    if (room.players.size === 0) {
      clearInterval(room.timer);
      rooms.delete(room.id);
    } else {
      sendRoom(room, { type: 'player_leave', id: c.id });
      if (room.hostId === c.id) {
        room.hostId = room.players.keys().next().value;
        sendRoom(room, { type: 'host', hostId: room.hostId });
        if (room.state === 'countdown') cancelCountdown(room);
      }
    }
  }
  broadcastRooms();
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
  room.players.forEach((p) => room.board.set(p.id, { id: p.id, name: p.name, color: p.color, level: 0, bugs: 0, finished: false, finishTime: 0, connected: true, at: room.startedAt }));
  sendRoom(room, { type: 'begin', floors: room.floors, startedAt: room.startedAt, board: boardOf(room) });
  broadcastRooms();
}

function checkEnd(room) {
  if (room.state !== 'playing') return;
  if (![...room.board.values()].every((e) => e.finished || !e.connected)) return;
  room.state = 'finished';
  sendBoard(room, { over: true });
  room.players.forEach((p) => (p.room = null));
  rooms.delete(room.id);
  broadcastRooms();
}

const handlers = {
  hello(c, m) {
    c.name = clean(m.name, 16) || `Coder${c.id}`;
    c.color = /^#[0-9a-f]{6}$/i.test(m.color) ? m.color : '#ff9a3c';
    c.hello = true;
    send(c, { type: 'hello_ok', id: c.id, limits: { minFloors: MIN_FLOORS, maxFloors: MAX_FLOORS, maxPlayers: MAX_PLAYERS } });
    send(c, { type: 'rooms', rooms: [...rooms.values()].map(roomPublic) });
  },

  create(c, m) {
    if (c.room) return send(c, { type: 'error', message: 'Leave your current dungeon first.' });
    const name = clean(m.name, 24);
    if (name.length < 3) return send(c, { type: 'error', message: 'Dungeon name must be at least 3 characters.' });
    const floors = Math.floor(Number(m.floors));
    if (!(floors >= MIN_FLOORS && floors <= MAX_FLOORS)) return send(c, { type: 'error', message: `Floors must be ${MIN_FLOORS}-${MAX_FLOORS}.` });
    if ([...rooms.values()].some((r) => r.name.toLowerCase() === name.toLowerCase())) return send(c, { type: 'error', message: 'A dungeon with that name already exists.' });
    const room = { id: 'r' + nextId++, name, code: makeCode(), floors, hostId: c.id, state: 'waiting', players: new Map(), board: new Map(), startedAt: 0, timer: null };
    rooms.set(room.id, room);
    enter(c, room);
    broadcastRooms();
  },

  join(c, m) {
    if (c.room) return send(c, { type: 'error', message: 'Leave your current dungeon first.' });
    const room = rooms.get(m.roomId);
    if (!room) return send(c, { type: 'error', message: 'That dungeon no longer exists.' });
    if (room.state !== 'waiting') return send(c, { type: 'error', message: 'That dungeon has already started.' });
    if (room.players.size >= MAX_PLAYERS) return send(c, { type: 'error', message: 'That dungeon is full.' });
    if (clean(m.code, 8).toUpperCase() !== room.code) return send(c, { type: 'error', message: 'Wrong code.', wrongCode: true });
    enter(c, room);
    broadcastRooms();
  },

  leave(c) { detach(c); send(c, { type: 'left' }); send(c, { type: 'rooms', rooms: [...rooms.values()].map(roomPublic) }); },

  start(c) {
    const room = c.room;
    if (!room || room.hostId !== c.id || room.state !== 'waiting') return;
    room.state = 'countdown';
    let n = COUNTDOWN;
    sendRoom(room, { type: 'countdown', n });
    broadcastRooms();
    room.timer = setInterval(() => {
      n--;
      if (n > 0) sendRoom(room, { type: 'countdown', n });
      else beginRun(room);
    }, 1000);
  },

  cancel(c) {
    const room = c.room;
    if (room && room.hostId === c.id && room.state === 'countdown') { cancelCountdown(room); broadcastRooms(); }
  },

  move(c, m) {
    if (!c.room || c.room.state === 'playing') return;
    const num = (v, lo, hi) => Math.min(hi, Math.max(lo, Number(v) || 0));
    c.x = num(m.x, -13, 13); c.z = num(m.z, -10, 10); c.yaw = num(m.yaw, -10, 10); c.moving = m.moving ? 1 : 0;
    c.dirty = true;
  },

  chat(c, m) {
    if (!c.room) return;
    const now = Date.now();
    if (now - c.lastChat < 400) return;
    c.lastChat = now;
    const text = clean(m.text, 120);
    if (text) sendRoom(c.room, { type: 'chat', id: c.id, name: c.name, color: c.color, text });
  },

  progress(c, m) {
    const room = c.room;
    if (!room || room.state !== 'playing') return;
    const e = room.board.get(c.id);
    if (!e || e.finished) return;
    const level = Math.floor(Number(m.level)), bugs = Math.floor(Number(m.bugs));
    if (!(level >= 0 && level < room.floors && bugs >= 0 && bugs <= 40)) return;
    if (level < e.level) return;
    if (level > e.level + 1) return; // cannot skip floors
    e.level = level; e.bugs = bugs; e.at = Date.now();
    sendBoard(room);
  },

  finished(c) {
    const room = c.room;
    if (!room || room.state !== 'playing') return;
    const e = room.board.get(c.id);
    if (!e || e.finished || e.level !== room.floors - 1) return;
    e.finished = true;
    e.finishTime = Date.now() - room.startedAt;
    e.at = Date.now();
    const rank = [...room.board.values()].filter((x) => x.finished).length;
    sendRoom(room, { type: 'finish', id: c.id, name: c.name, rank, time: e.finishTime });
    sendBoard(room);
    checkEnd(room);
  },
};

function enter(c, room) {
  let name = c.name, k = 2;
  while ([...room.players.values()].some((p) => p.name.toLowerCase() === name.toLowerCase())) name = `${c.name} ${k++}`;
  c.name = name;
  c.room = room;
  c.x = rand(-3, 3); c.z = rand(5, 8); c.yaw = 0; c.moving = 0; c.dirty = false;
  room.players.set(c.id, c);
  send(c, { type: 'joined', you: c.id, room: roomInfo(room), players: [...room.players.values()].map(playerInfo) });
  room.players.forEach((p) => { if (p !== c) send(p, { type: 'player_join', player: playerInfo(c) }); });
}

// ───────────────────────── websocket ─────────────────────────
// Optional origin allow-list (comma separated), e.g. ALLOWED_ORIGINS=https://bugdelve.vercel.app,https://play.example.com
// Leave unset to accept any origin (fine for same-host deployments and local play).
const ALLOWED = (process.env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
const wss = new WebSocketServer({
  server, path: '/ws', maxPayload: 4096,
  verifyClient: ({ origin }) => !ALLOWED.length || ALLOWED.includes(origin),
});
wss.on('connection', (ws) => {
  const c = { id: nextId++, ws, name: '', color: '#ff9a3c', room: null, hello: false, x: 0, z: 0, yaw: 0, moving: 0, dirty: false, lastChat: 0, tokens: 60, alive: true };
  clients.add(c);
  ws.on('pong', () => (c.alive = true));
  ws.on('message', (data) => {
    if (c.tokens-- <= 0) return;
    let m;
    try { m = JSON.parse(data); } catch { return; }
    if (!m || typeof m.type !== 'string') return;
    if (m.type !== 'hello' && !c.hello) return;
    const h = handlers[m.type];
    if (h) { try { h(c, m); } catch (e) { console.error('handler error', m.type, e); } }
  });
  ws.on('close', () => { detach(c); clients.delete(c); });
  ws.on('error', () => {});
});

setInterval(() => clients.forEach((c) => (c.tokens = Math.min(60, c.tokens + 30))), 1000);
setInterval(() => {
  clients.forEach((c) => { if (!c.alive) return c.ws.terminate(); c.alive = false; c.ws.ping(); });
}, 25000);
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