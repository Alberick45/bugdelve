// Protocol test of the multiplayer server. Starts its own server (short grace periods) on port 8091.
//   node tools/mp-test.mjs
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 8091;
const srv = spawn(process.execPath, ['server.js', String(PORT)], { cwd: root, env: { ...process.env, LOBBY_GRACE_S: '3', PLAY_GRACE_S: '3', HOST_GRACE_S: '1' }, stdio: 'ignore' });
const stop = () => srv.kill();
process.on('exit', stop);

const URL = `ws://localhost:${PORT}/ws`;
let fails = 0;
const ok = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) fails++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tokenOf = (n) => (n + '_token_0123456789abcdef').padEnd(24, 'x');

function client(name) {
  const c = { name, token: tokenOf(name), msgs: [], id: null };
  c.connect = () => {
    c.ws = new WebSocket(URL);
    c.ws.on('message', (d) => { const m = JSON.parse(d); c.msgs.push(m); if (m.type === 'hello_ok') c.id = m.id; });
    c.open = new Promise((r) => c.ws.on('open', () => { c.hello(); r(); }));
    return c.open;
  };
  c.hello = () => c.ws.send(JSON.stringify({ type: 'hello', name, color: '#ff9a3c', token: c.token }));
  c.send = (type, data = {}) => c.ws.send(JSON.stringify({ type, ...data }));
  c.last = (type) => [...c.msgs].reverse().find((m) => m.type === type);
  c.all = (type) => c.msgs.filter((m) => m.type === type);
  c.clear = () => (c.msgs.length = 0);
  c.drop = () => c.ws.terminate();
  return c;
}

await sleep(1200);
const A = client('Alice'), B = client('Bob'), C = client('Cleo'), D = client('Dan');
await Promise.all([A, B, C, D].map((c) => c.connect()));
await sleep(200);
ok(A.last('hello_ok')?.token === A.token, 'server accepts the client token as identity');

// ── validation ──
A.send('create', { name: 'ab', floors: 7 }); await sleep(100);
ok(A.last('error')?.message.includes('3 characters'), 'rejects short name');
A.send('create', { name: 'Crypt of Doom', floors: 3 }); await sleep(100);
A.send('create', { name: 'Crypt of Doom', floors: 11 }); await sleep(100);
ok(A.all('error').length === 3, 'rejects floors outside 5-10');
A.send('create', { name: 'Crypt of Doom', floors: 6 }); await sleep(200);
const joined = A.last('joined');
ok(joined && joined.room.floors === 6 && joined.room.code.length === 5, 'host creates dungeon, gets code ' + joined?.room.code);
ok(joined.room.mode === 'unique' && Number.isInteger(joined.room.seed), 'default puzzle mode is unique, room has a seed');
ok(joined.room.bonus === true, 'bonus rounds are on by default');
await sleep(150);
const rooms = B.last('rooms')?.rooms || [];
ok(rooms.length === 1 && !('code' in rooms[0]) && rooms[0].mode === 'unique', 'others see the dungeon (no code, shows mode) before entering');
B.send('create', { name: 'crypt of doom', floors: 5 }); await sleep(100);
ok(B.last('error')?.message.includes('already exists'), 'duplicate dungeon name rejected');
B.send('join', { roomId: rooms[0].id, code: 'ZZZZZ' }); await sleep(100);
ok(B.last('error')?.wrongCode, 'wrong code rejected');
B.send('join', { roomId: rooms[0].id, code: joined.room.code.toLowerCase() }); await sleep(150);
ok(!!B.last('joined'), 'correct code (any case) joins');
C.send('join', { roomId: rooms[0].id, code: joined.room.code }); await sleep(150);
ok(!!C.last('joined'), 'third player joins');
B.send('move', { x: 3.5, z: 2, yaw: 1, moving: 1 }); await sleep(250);
ok(A.last('pos')?.p.some((p) => p[0] === B.id && p[1] === 3.5), 'positions are relayed');

// ── persistence in the waiting room ──
A.drop(); await sleep(250);
ok(B.last('player_away')?.id === A.id, 'others are told the host is away (seat held)');
ok((await (async () => B.last('player_leave'))()) === undefined, 'host is NOT removed on disconnect');
await A.connect(); await sleep(300);
ok(A.last('hello_ok')?.resumed === true, 'host reconnects with token: resumed');
const back = A.last('joined');
ok(back && back.resumed && back.room.id === rooms[0].id && back.room.hostId === A.id, 'host is put straight back in the same dungeon, still host (no code needed)');
ok(B.last('player_back')?.id === A.id, 'others are told the host is back');

A.drop(); await sleep(1700); // longer than HOST_GRACE (1s) but shorter than LOBBY_GRACE (3s)
ok(B.last('host')?.hostId === B.id, 'host role moves on after the host grace period');
await A.connect(); await sleep(300);
const back2 = A.last('joined');
ok(back2?.resumed && back2.room.hostId === B.id, 'returning ex-host rejoins as a normal player');

C.drop(); await sleep(3600);
ok(B.last('player_leave')?.id === C.id, 'seat is released after the lobby grace period');
await C.connect(); await sleep(300);
ok(C.last('hello_ok')?.resumed === false, 'expired player starts fresh');
C.send('join', { roomId: rooms[0].id, code: joined.room.code }); await sleep(200);
ok(!!C.last('joined'), 'and can simply join again with the code');

// second tab with the same token replaces the first
const A2 = client('Alice'); await A2.connect(); await sleep(300);
ok(A2.last('hello_ok')?.resumed === true, 'second connection with the same token takes over the seat');
await sleep(100);
ok(A.ws.readyState === 2 || A.ws.readyState === 3, 'the older connection is closed');
A.ws = A2.ws; A.msgs = A2.msgs;

// ── start / countdown / run ──
A.send('start'); await sleep(150);
ok(!A.last('countdown'), 'non-host cannot start');
const host = B; // B holds the host role after the transfer
host.send('start'); await sleep(300);
ok(host.last('countdown')?.n === 10, 'host starts a 10 s countdown');
D.send('join', { roomId: rooms[0].id, code: joined.room.code }); await sleep(100);
ok(D.last('error')?.message.includes('already started') || D.last('error')?.message.includes('no longer'), 'cannot join during countdown');
await sleep(10500);
const begin = host.last('begin');
ok(begin && begin.floors === 6 && begin.board.length === 3 && begin.room.seed === joined.room.seed, 'begin after countdown with 3 players and the dungeon seed');

host.send('progress', { level: 0, bugs: 2 }); await sleep(100);
A.send('progress', { level: 1, bugs: 0 }); await sleep(100);
ok(C.last('board').board[0].name === 'Alice', 'leaderboard ranks by floor');
A.send('progress', { level: 4, bugs: 0 }); await sleep(100);
ok(C.last('board').board.find((e) => e.name === 'Alice').level === 1, 'cannot skip floors');

// persistence during a run
A.drop(); await sleep(300);
ok(B.last('board').board.find((e) => e.name === 'Alice').connected === false, 'board shows a dropped player as away');
await A.connect(); await sleep(300);
const rr = A.last('resume_run');
ok(rr && rr.entry.level === 1 && rr.floors === 6 && rr.room.seed === joined.room.seed && rr.room.roundId === begin.room.roundId, 'reconnecting player gets resume_run with floor, seed and roundId');
ok(B.last('board').board.find((e) => e.name === 'Alice').connected === true, 'board shows them back');
for (let l = 2; l < 6; l++) { A.send('progress', { level: l, bugs: 3, roundId: begin.room.roundId }); await sleep(30); }
A.send('finished', { roundId: begin.room.roundId }); await sleep(150);
ok(A.last('finish')?.rank === 1, 'finish is recorded');
const fw = A.last('finish_window');
ok(fw && fw.finishAt > Date.now() && fw.roundId === begin.room.roundId, 'server starts finish window on first finisher');
A.send('finished', { roundId: begin.room.roundId }); await sleep(100);
ok(A.all('finish').filter((m) => m.id === A.id).length === 1, 'duplicate finish is ignored');
const fwAt = fw.finishAt;
A.drop(); await sleep(300);
await A.connect(); await sleep(300);
const rr2 = A.last('resume_run');
ok(rr2?.entry.finished === true && rr2.room.finishAt === fwAt, 'refresh during finish window keeps same finishAt');
C.send('leave'); await sleep(150);
ok(B.last('board').board.find((e) => e.name === 'Cleo').gone === true, 'explicit leave marks the player as gone');
await sleep(Math.max(0, fwAt - Date.now()) + 500);
const overBoard = A.last('board');
ok(overBoard?.over === true && overBoard.reason === 'timeout', 'server closes race after finish window');
const bobRow = overBoard.board.find((e) => e.name === 'Bob');
ok(bobRow && bobRow.finished && bobRow.dnf && bobRow.level === 0, 'unfinished player ranked by progress as DNF when time runs out');

// rematch (item 2) + kick token block (item 4)
B.clear(); A.clear();
A.send('rematch'); await sleep(150);
ok(!!A.last('error'), 'non-host cannot rematch');
B.send('rematch'); await sleep(250);
const rem = B.last('rematch') || A.last('rematch');
ok(rem && rem.room.roundId && rem.room.roundId !== begin.room.roundId, 'rematch creates a new roundId');
ok(rem.room.seed !== joined.room.seed, 'rematch generates a new seed');
ok(rem.players.some((p) => p.id === B.id) && rem.players.some((p) => p.id === A.id), 'connected players return to waiting room on rematch');
const K = client('KickMe'); await K.connect(); await sleep(150);
K.send('join', { roomId: rem.room.id, code: rem.room.code }); await sleep(200);
ok(!!K.last('joined'), 'extra player joins rematched room');
A.send('kick', { id: K.id }); await sleep(150);
ok(A.last('error')?.message?.toLowerCase().includes('host'), 'non-host cannot kick');
B.send('kick', { id: K.id }); await sleep(200);
ok(K.last('kicked') || K.last('left'), 'host can kick a player');
K.send('join', { roomId: rem.room.id, code: rem.room.code }); await sleep(200);
ok(K.last('error')?.code === 'kicked', 'kicked token is blocked from rejoining');
A.send('leave'); B.send('leave'); await sleep(200);



// ── shared puzzle mode ──
D.send('create', { name: 'Same Puzzles', floors: 5, mode: 'shared' }); await sleep(200);
ok(D.last('joined')?.room.mode === 'shared' && D.last('joined')?.room.bonus === true, 'host can choose shared puzzles');
D.send('leave'); await sleep(150);
D.send('create', { name: 'No Bonus', floors: 5, bonus: false }); await sleep(200);
ok(D.last('joined')?.room.bonus === false, 'host can switch bonus rounds off');
D.send('leave'); await sleep(200);
const probe = client('Probe'); await probe.connect(); await sleep(200);
ok((probe.last('rooms')?.rooms || []).length === 0, 'empty waiting room is deleted after everyone leaves');
[A, B, C, D, probe].forEach((c) => { try { c.ws.close(); } catch {} });
console.log(fails ? `\n${fails} FAILED` : '\nAll multiplayer protocol checks passed.');
stop();
process.exit(fails ? 1 : 0);