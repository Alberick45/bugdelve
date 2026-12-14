// Runs Python (Pyodide) inside a Web Worker so infinite loops can be killed.
importScripts('../vendor/pyodide/pyodide.js');

const HARNESS = `
import sys, io, json, traceback

def _err(e):
    line = None
    for fr in traceback.extract_tb(e.__traceback__):
        if fr.filename == "<your_code>":
            line = fr.lineno
    if isinstance(e, SyntaxError) and e.filename == "<your_code>":
        line = e.lineno
    msg = e.msg if isinstance(e, SyntaxError) else str(e)
    return {"type": type(e).__name__, "msg": msg, "line": line}

def _repr(v):
    try:
        s = repr(v)
    except BaseException as e:
        s = "<unprintable " + type(v).__name__ + ">"
    return s if len(s) <= 300 else s[:300] + "..."

class _Null:
    def write(self, s): return len(s)
    def flush(self): pass

def run_all(code, tests_json):
    tests = json.loads(tests_json)
    buf = io.StringIO()
    old = sys.stdout
    res = {"load_error": None, "tests": [], "stdout": ""}
    try:
        sys.stdout = buf
        try:
            ns = {"__name__": "__main__"}
            exec(compile(code, "<your_code>", "exec"), ns)
        except BaseException as e:
            res["load_error"] = _err(e)
        if res["load_error"] is None:
            for t in tests:
                r = {"pass": False, "got": None, "error": None, "call": t["call"],
                     "expect": t.get("expect"), "hidden": bool(t.get("hidden")),
                     "group": t.get("group"), "raises": t.get("raises")}
                try:
                    sys.stdout = _Null()
                    local = {"__name__": "__main__"}
                    exec(compile(code, "<your_code>", "exec"), local)
                    if t.get("setup"):
                        exec(t["setup"], local)
                    sys.stdout = buf
                    if t.get("raises"):
                        try:
                            eval(t["call"], local)
                            r["got"] = "no exception raised"
                        except BaseException as e:
                            r["got"] = type(e).__name__
                            r["pass"] = type(e).__name__ == t["raises"]
                    else:
                        want = eval(t["expect"], {})
                        got = eval(t["call"], local)
                        r["got"] = _repr(got)
                        r["pass"] = (got == want) and (type(got) == type(want) or isinstance(got, (int, float)) and isinstance(want, (int, float)) and not isinstance(got, bool) and not isinstance(want, bool))
                except BaseException as e:
                    r["error"] = _err(e)
                finally:
                    sys.stdout = buf
                res["tests"].append(r)
    finally:
        sys.stdout = old
    res["stdout"] = buf.getvalue()[:4000]
    return json.dumps(res)
`;

let py = null;
(async () => {
  py = await loadPyodide({ indexURL: new URL('../vendor/pyodide/', self.location.href).href });
  py.runPython(HARNESS);
  postMessage({ type: 'ready' });
})().catch((e) => postMessage({ type: 'fatal', error: String(e) }));

onmessage = (e) => {
  const { id, code, tests } = e.data;
  try {
    py.globals.set('_code', code);
    py.globals.set('_tests', JSON.stringify(tests));
    const out = py.runPython('run_all(_code, _tests)');
    postMessage({ type: 'result', id, result: JSON.parse(out) });
  } catch (err) {
    postMessage({ type: 'result', id, result: { internal: String(err) } });
  }
};