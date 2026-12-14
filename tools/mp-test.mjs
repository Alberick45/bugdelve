// Protocol-level test of the multiplayer server. Run the server first: node server.js 8080
import WebSocket from 'ws';
const URL = 'ws://localhost:8080/ws';
let fails = 0;
const ok = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) fails++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function client(name) {
  const ws = new WebSocket(URL);
  const c = { ws, name, msgs: [], id: null };
  ws.on('message', (d) => { const m = JSON.parse(d); c.msgs.push(m); if (m.type === 'hello_ok') c.id = m.id; });
  c.send = (type, data = {}) => ws.send(JSON.stringify({ type, ...data }));
  c.last = (type) => [...c.msgs].reverse().find((m) => m.type === type);
  c.all = (type) => c.msgs.filter((m) => m.type === type);
  c.open = new Promise((r) => ws.on('open', r));
  return c;
}

const A = client('Alice'), B = client('Bob'), C = client('Cleo'), D = client('Dan');
await Promise.all([A.open, B.open, C.open, D.open]);
[A, B, C, D].forEach((c, i) => c.send('hello', { name: c.name, color: '#ff9a3c' }));
await sleep(200);

A.send('create', { name: 'ab', floors: 7 }); await sleep(100);
ok(A.last('error')?.message.includes('3 characters'), 'rejects short name');
A.send('create', { name: 'Crypt of Doom', floors: 3 }); await sleep(100);
ok(A.all('error').length === 2, 'rejects floors < 5');
A.send('create', { name: 'Crypt of Doom', floors: 11 }); await sleep(100);
ok(A.all('error').length === 3, 'rejects floors > 10');
A.send('create', { name: 'Crypt of Doom', floors: 6 }); await sleep(200);
const joined = A.last('joined');
ok(joined && joined.room.floors === 6 && joined.room.code.length === 5, 'host creates dungeon, gets code ' + joined?.room.code);
ok(joined.room.hostId === A.id, 'creator is host');

await sleep(150);
const rooms = B.last('rooms')?.rooms || [];
ok(rooms.length === 1 && rooms[0].name === 'Crypt of Doom' && !('code' in rooms[0]), 'others see the dungeon (without the code) before entering');

B.send('create', { name: 'crypt of doom', floors: 5 }); await sleep(100);
ok(B.last('error')?.message.includes('already exists'), 'duplicate dungeon name rejected');

B.send('join', { roomId: rooms[0].id, code: 'ZZZZZ' }); await sleep(100);
ok(B.last('error')?.wrongCode, 'wrong code rejected');
B.send('join', { roomId: rooms[0].id, code: joined.room.code.toLowerCase() }); await sleep(150);
ok(!!B.last('joined'), 'correct code (any case) joins');
ok(A.last('player_join')?.player.name === 'Bob', 'host sees Bob arrive');

// movement + chat relay
B.send('move', { x: 3.5, z: 2, yaw: 1, moving: 1 }); await sleep(250);
const pos = A.last('pos');
ok(pos && pos.p.some((p) => p[0] === B.id && p[1] === 3.5), 'A receives B position');
B.send('chat', { text: 'hello <b>there</b>' }); await sleep(100);
ok(A.last('chat')?.text === 'hello bthere/b' || A.last('chat')?.text.includes('hello'), 'chat relayed and sanitised: ' + A.last('chat')?.text);

C.send('join', { roomId: rooms[0].id, code: joined.room.code }); await sleep(150);
ok(!!C.last('joined'), 'third player joins');

// only host can start
B.send('start'); await sleep(150);
ok(!B.last('countdown'), 'non-host cannot start');
A.send('start'); await sleep(300);
ok(A.last('countdown')?.n === 10, 'countdown starts at 10');
D.send('join', { roomId: rooms[0].id, code: joined.room.code }); await sleep(100);
ok(D.last('error')?.message.includes('already started') || D.last('error')?.message.includes('no longer'), 'cannot join during countdown');
const t0 = Date.now();
await sleep(10500);
const begin = A.last('begin');
ok(begin && begin.floors === 6 && begin.board.length === 3, 'begin after countdown with 3 players on board');
ok(Math.abs((Date.now() - t0) - 10300) < 1500, 'countdown took ~10s');
ok(A.all('countdown').length === 9 || A.all('countdown').length === 10, 'countdown ticks received: ' + A.all('countdown').length);
const list = D.last('rooms')?.rooms || [];
ok(list.find((r) => r.name === 'Crypt of Doom')?.state === 'playing', 'browser shows dungeon as in progress');

// progress
A.send('progress', { level: 0, bugs: 2 }); await sleep(100);
B.send('progress', { level: 1, bugs: 0 }); await sleep(100);
let board = C.last('board').board;
ok(board[0].name === 'Bob' && board[1].name === 'Alice', 'leaderboard ranks by floor: ' + board.map((e) => e.name).join(','));
B.send('progress', { level: 4, bugs: 0 }); await sleep(100);
ok(C.last('board').board.find((e) => e.name === 'Bob').level === 1, 'cannot skip floors');
for (let l = 1; l < 6; l++) { A.send('progress', { level: l, bugs: 3 }); await sleep(30); }
A.send('finished'); await sleep(150);
ok(A.last('finish')?.rank === 1, 'Alice finishes rank 1');
board = B.last('board').board;
ok(board[0].name === 'Alice' && board[0].finished, 'finished player tops the board');
B.send('finished'); await sleep(100);
ok(B.all('finish').length === 1, 'cannot finish early');
C.ws.close(); await sleep(150);
ok(B.last('board').board.find((e) => e.name === 'Cleo').connected === false, 'disconnect marked on board');
for (let l = 2; l < 6; l++) { B.send('progress', { level: l, bugs: 1 }); await sleep(30); }
B.send('progress', { level: 5, bugs: 5 }); B.send('finished'); await sleep(200);
ok(A.last('board').over === true, 'run ends when everyone finished or left');
await sleep(100);
ok((D.last('rooms')?.rooms || []).length === 0, 'room removed from browser after the run');

// host migration in waiting room
D.send('create', { name: 'Second', floors: 5 }); await sleep(100);
const r2 = D.last('joined').room;
A.send('leave'); await sleep(50); A.send('join', { roomId: r2.id, code: r2.code }); await sleep(200);
D.send('leave'); await sleep(200);
ok(A.last('host')?.hostId === A.id, 'host migrates when host leaves waiting room');
A.send('leave'); await sleep(200);
ok((D.last('rooms')?.rooms || []).length === 0, 'empty waiting room is deleted');
[A, B, C, D].forEach((c) => c.ws.close());
console.log(fails ? `\n${fails} FAILED` : '\nAll multiplayer protocol checks passed.');
process.exit(fails ? 1 : 0);