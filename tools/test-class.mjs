// Classroom room protocol test. Starts its own server on port 8093.
//   node tools/test-class.mjs
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';
import { toCsv, topicTotals } from '../js/teacher.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 8093;
const srv = spawn(process.execPath, ['server.js', String(PORT)], { cwd: root, stdio: 'ignore' });
process.on('exit', () => srv.kill());

let fails = 0;
const ok = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) fails++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function client(name) {
  const c = { msgs: [] };
  c.ws = new WebSocket(`ws://localhost:${PORT}/ws`);
  c.ws.on('message', (d) => c.msgs.push(JSON.parse(d)));
  await new Promise((r) => c.ws.on('open', r));
  c.send = (type, data = {}) => c.ws.send(JSON.stringify({ type, ...data }));
  c.last = (type) => [...c.msgs].reverse().find((m) => m.type === type);
  c.send('hello', { name, color: '#ff9a3c' });
  return c;
}

await sleep(1200);
const T = await client('Teacher');
T.send('create', { name: 'Class 10B', floors: 5, classroom: true });
await sleep(200);
const code = T.last('joined').room.code;
T.send('start'); await sleep(200);
ok(T.last('error')?.message.includes('student'), 'cannot start with no students');

const students = [];
for (let i = 0; i < 14; i++) { const s = await client(`Pupil${i}`); s.send('join', { code }); students.push(s); }
await sleep(400);
ok(students.every((s) => s.last('joined')), 'more than 10 students can join');

T.send('start');
await sleep(11000);
const begin = T.last('begin');
ok(begin && begin.board.length === 14, 'teacher is not on the race board');

const [a, b] = students;
a.send('stat', { items: [{ tag: 'Maths', ok: false }] });
a.send('stat', { items: [{ tag: 'Maths', hint: true }] });
b.send('stat', { items: [{ tag: 'Maths', ok: true }, { tag: '__proto__', ok: false }, { tag: 'constructor', ok: true }] });
T.send('stat', { items: [{ tag: 'Teacher', ok: true }] });
await sleep(1500);
const report = T.last('class_report')?.report || [];
ok(report.length === 2, 'teacher receives a report for students who tried');
const maths = topicTotals(report).find((t) => t.tag === 'Maths');
ok(maths.fails === 1 && maths.hints === 1 && maths.solved === 1 && maths.stuck.join() === 'Pupil0', 'topic totals name who is stuck');
ok(!a.last('class_report'), 'students do not receive the report');

a.send('end_race'); await sleep(200);
ok(!T.last('board')?.over, 'a student cannot end the race');
T.send('end_race'); await sleep(300);
ok(T.last('board')?.over === true, 'teacher ends the race');

const csv = toCsv([{ id: 1, name: '=HYPERLINK("x")', topics: {} }], [{ id: 1, name: '=HYPERLINK("x")', level: 0 }]);
ok(csv.includes(`"'=HYPERLINK(""x"")"`), 'CSV neutralises formula-like names');

console.log(fails ? `\n${fails} check(s) failed` : '\nAll classroom checks passed.');
process.exit(fails ? 1 : 0);
