// Proves every level is solvable: buggy code must FAIL, reference solution must PASS (all tests / all groups).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { loadPyodide } = require(path.join(root, 'vendor/pyodide/pyodide.js'));
const { LEVELS } = await import(pathToFileURL(path.join(root, 'js/levels.js')).href);
const { SOLUTIONS: S1 } = await import(pathToFileURL(path.join(root, 'tools/solutions.mjs')).href);
const { SOLUTIONS_B } = await import(pathToFileURL(path.join(root, 'tools/solutions_b.mjs')).href);
const SOLUTIONS = { ...S1, ...SOLUTIONS_B };

const worker = fs.readFileSync(path.join(root, 'js/pyworker.js'), 'utf8');
const harness = worker.match(/const HARNESS = `([\s\S]*?)`;/)[1];

const py = await loadPyodide({ indexURL: path.join(root, 'vendor/pyodide') + path.sep });
py.runPython(harness);

const run = (code, tests) => {
  py.globals.set('_code', code);
  py.globals.set('_tests', JSON.stringify(tests));
  return JSON.parse(py.runPython('run_all(_code, _tests)'));
};

let bad = 0;
const check = (cond, msg) => {
  if (!cond) {
    bad++;
    console.log('  FAIL:', msg);
  }
};

for (const lvl of LEVELS) {
  console.log(`Level ${lvl.id}: ${lvl.name}`);
  for (const m of [...lvl.monsters, lvl.boss]) {
    const sol = SOLUTIONS[m.id];
    check(!!sol, `${m.id} has no solution`);
    const buggy = run(m.code, m.tests);
    const fixed = run(sol, m.tests);
    const buggyFails = buggy.load_error || buggy.tests.some((t) => !t.pass);
    const fixedOk = !fixed.load_error && fixed.tests.every((t) => t.pass);
    check(buggyFails, `${m.id}: buggy code already passes!`);
    check(fixedOk, `${m.id}: reference solution fails: ${JSON.stringify(fixed.load_error || fixed.tests.filter((t) => !t.pass))}`);
    if (m.bugs) {
      // every group must fail in the buggy code and pass in the fix
      for (let g = 0; g < m.bugs; g++) {
        const gb = buggy.tests.filter((t) => t.group === g);
        check(gb.length > 0 && gb.some((t) => !t.pass), `${m.id}: group ${g} is not failing in buggy code`);
      }
    }
    console.log(`  ${m.id.padEnd(8)} buggy fails: ${!!buggyFails}   fixed passes: ${fixedOk}`);
  }
}
console.log(bad ? `\n${bad} problem(s)` : '\nAll levels valid.');
process.exit(bad ? 1 : 0);