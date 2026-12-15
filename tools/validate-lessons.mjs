// Every lesson example must run without errors.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { loadPyodide } = require(path.join(root, 'vendor/pyodide/pyodide.js'));
const { LESSONS } = await import(pathToFileURL(path.join(root, 'js/lessons.js')).href);
const worker = fs.readFileSync(path.join(root, 'js/pyworker.js'), 'utf8');
const py = await loadPyodide({ indexURL: path.join(root, 'vendor/pyodide') + path.sep });
py.runPython(worker.match(/const HARNESS = `([\s\S]*?)`;/)[1]);
let bad = 0;
const ids = new Set();
for (const l of LESSONS) {
  if (ids.has(l.id)) { bad++; console.log('duplicate id', l.id); }
  ids.add(l.id);
  py.globals.set('_code', l.code); py.globals.set('_tests', '[]');
  const r = JSON.parse(py.runPython('run_all(_code, _tests)'));
  if (r.load_error) { bad++; console.log(`FAIL ${l.id}: ${r.load_error.type} line ${r.load_error.line}: ${r.load_error.msg}`); }
  else if (!r.stdout.trim()) { bad++; console.log(`FAIL ${l.id}: no output`); }
}
console.log(bad ? `${bad} problem(s)` : `All ${LESSONS.length} lesson examples run.`);
process.exit(bad ? 1 : 0);