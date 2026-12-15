import { pathToFileURL } from 'node:url';
import path from 'node:path';
const H = await import(pathToFileURL(path.resolve('js/hoops.js')).href);
function shoot(hx, hz, power, heading = 0) {
  const hoop = { x: hx, y: H.RIM_Y, z: hz };
  const b = H.launch(power, heading);
  let i = 0;
  while (!b.dead && i++ < 3000) H.step(b, hoop, 1 / 60);
  return b;
}
let fail = 0, total = 0;
const ok = (c, m) => { total++; if (!c) { fail++; console.log('FAIL', m); } };
for (const D of [5.5, 6.5, 7.5, 8.5]) for (const hx of [-1.5, 0, 1.5]) {
  const hz = -D, p = H.idealPower(hx, hz);
  const head = Math.atan2(hx, D + H.START.z);
  ok(p > 0.05 && p < 0.98, `power in range D=${D} hx=${hx} p=${p.toFixed(2)}`);
  const b = shoot(hx, hz, p, head);
  ok(b.scored, `ideal shot scores D=${D} hx=${hx}`);
  ok(!shoot(hx, hz, p * 0.6, head).scored, `short shot misses D=${D}`);
  ok(!shoot(hx, hz, Math.min(1, p * 1.6), head).scored, `long shot misses D=${D}`);
  let hit = 0; for (const f of [0.95, 0.97, 1.03, 1.05]) if (shoot(hx, hz, p * f, head).scored) hit++;
  ok(hit >= 1, `some power tolerance D=${D} hx=${hx} (${hit}/4)`);
  let hitH = 0; for (const dh of [-0.02, 0.02]) if (shoot(hx, hz, p, head + dh).scored) hitH++;
  ok(hitH >= 1, `some aim tolerance D=${D} hx=${hx} (${hitH}/2)`);
}
console.log(fail ? `${fail}/${total} FAILED` : `All ${total} basketball physics checks passed.`);
process.exit(fail ? 1 : 0);