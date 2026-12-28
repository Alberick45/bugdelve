// Proves the puzzle bank is sound:
//  1. EVERY entry x variant x name: buggy code fails at least one test, the fixed code passes all.
//  2. N random generated dungeons: every monster/boss is solvable, every boss head is an independent bug.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { loadPyodide } = require(path.join(root, 'vendor/pyodide/pyodide.js'));
const gen = await import(pathToFileURL(path.join(root, 'js/gen.js')).href);

const worker = fs.readFileSync(path.join(root, 'js/pyworker.js'), 'utf8');
const harness = worker.match(/const HARNESS = `([\s\S]*?)`;/)[1];
const py = await loadPyodide({ indexURL: path.join(root, 'vendor/pyodide') + path.sep });
py.runPython(harness);
const run = (code, tests) => {
  py.globals.set('_code', code);
  py.globals.set('_tests', JSON.stringify(tests));
  return JSON.parse(py.runPython('run_all(_code, _tests)'));
};

let bad = 0, checks = 0;
const fail = (msg) => { bad++; console.log('  FAIL:', msg); };
const expandT = (tests, name) => tests.map(([call, expect, o = {}]) => ({ call: call.split('{fn}').join(name), expect: expect.split('{fn}').join(name), ...(o.setup ? { setup: o.setup.split('{fn}').join(name) } : {}), ...(o.raises ? { raises: o.raises } : {}) }));

console.log(`Bank: ${gen.BANK.length} entries, ${gen.BANK.reduce((n, e) => n + e.variants.length * e.names.length, 0)} entry/variant/name combinations`);
const ids = new Set();
for (const e of gen.BANK) {
  if (ids.has(e.id)) fail(`duplicate entry id ${e.id}`);
  ids.add(e.id);
  e.variants.forEach((v, vi) => {
    for (const name of e.names) {
      checks++;
      const sub = (s) => s.split('{fn}').join(name);
      const tests = expandT(v.tests, name);
      const buggy = run(sub(v.buggy), tests);
      const fixed = run(sub(v.fixed), tests);
      const tag = `${e.id}[v${vi}] ${name || '(class)'}`;
      if (!(buggy.load_error || buggy.tests.some((t) => !t.pass))) fail(`${tag}: buggy code passes all tests`);
      if (fixed.load_error || fixed.tests.some((t) => !t.pass)) fail(`${tag}: fixed code fails ${JSON.stringify(fixed.load_error || fixed.tests.filter((t) => !t.pass).map((t) => [t.call, t.got, t.error]))}`);
    }
  });
}
const seen = new Set();
for (const e of gen.BANK) for (const nm of e.names) { const k = `${nm}`; if (nm && seen.has(k)) fail(`function name "${nm}" is used by two entries`); if (nm) seen.add(k); }

// bosses join several entries into one file, so class names must be unique across entries too
const classOwner = new Map();
for (const e of gen.BANK) for (const v of e.variants) for (const [, c] of v.fixed.matchAll(/^class (\w+)/gm)) {
  if (classOwner.has(c) && classOwner.get(c) !== e.id) fail(`class name "${c}" is used by entries ${classOwner.get(c)} and ${e.id}`);
  classOwner.set(c, e.id);
}

const DUNGEONS =Number(process.argv[2]) || 40;
let monsters = 0;
for (let s = 1; s <= DUNGEONS; s++) {
  const floors = 5 + (s % 6);
  const levels = gen.buildDungeon({ seed: s * 7919, floors });
  if (levels.length !== floors) fail(`seed ${s}: expected ${floors} floors`);
  levels.forEach((lvl) => {
    for (const m of [...lvl.monsters, lvl.boss]) {
      if (!m.fixed) continue; // hand-written classic levels are validated by validate.mjs
      monsters++;
      const buggy = run(m.code, m.tests), fixed = run(m.fixed, m.tests);
      const tag = `seed ${s} floor ${lvl.id} ${m.id}`;
      if (!(buggy.load_error || buggy.tests.some((t) => !t.pass))) fail(`${tag}: buggy passes`);
      if (fixed.load_error || fixed.tests.some((t) => !t.pass)) fail(`${tag}: fixed fails`);
      if (m.bugs) for (let g = 0; g < m.bugs; g++) {
        const gt = buggy.tests.filter((t) => t.group === g);
        if (!gt.length || !gt.some((t) => !t.pass)) fail(`${tag}: head ${g} (${m.headNames[g]}) is not failing in buggy code`);
      }
    }
  });
}
// endless mode: 25 floors of a few seeds are solvable too
for (let s = 1; s <= 3; s++) {
  const next = gen.endlessGenerator(s * 104729);
  for (let i = 0; i < 25; i++) {
    const lvl = next(i);
    for (const m of [...lvl.monsters, lvl.boss]) {
      monsters++;
      const buggy = run(m.code, m.tests), fixed = run(m.fixed, m.tests);
      if (!(buggy.load_error || buggy.tests.some((t) => !t.pass))) fail(`endless seed ${s} floor ${i + 1} ${m.id}: buggy passes`);
      if (fixed.load_error || fixed.tests.some((t) => !t.pass)) fail(`endless seed ${s} floor ${i + 1} ${m.id}: fixed fails`);
    }
  }
}
const distinct = new Set();
for (let s = 1; s <= 30; s++) distinct.add(JSON.stringify(gen.buildDungeon({ seed: s, floors: 5 }).map((l) => l.name + l.monsters.map((m) => m.name + m.code.length).join())));
console.log(`${checks} bank combinations + ${DUNGEONS} dungeons (${monsters} generated monsters/bosses) checked; ${distinct.size}/30 distinct 5-floor dungeons`);
console.log(bad ? `\n${bad} problem(s)` : '\nAll variants valid.');
process.exit(bad ? 1 : 0);