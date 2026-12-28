// The in-game code editor: textarea + syntax highlight overlay + line gutter + test runner UI.
import { isTouch } from './touch.js';
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const RUN_LABEL = isTouch ? 'Run & Test' : 'Run & Test (Ctrl+Enter)';
const KEYS = ['Tab', '(', ')', '[', ']', '{', '}', ':', '"', "'", '=', '#', '_', '+', '-', '*', '/', '<', '>', ',', '.', '%', '\\', '!'];

const KW = 'def|class|return|if|elif|else|for|while|in|not|and|or|is|import|from|as|try|except|finally|raise|with|pass|break|continue|lambda|None|True|False|yield|del|global|assert';
const TOKEN = new RegExp(
  `(#[^\\n]*)|("""[\\s\\S]*?"""|'''[\\s\\S]*?'''|f?"(?:\\\\.|[^"\\\\\\n])*"|f?'(?:\\\\.|[^'\\\\\\n])*')|\\b(${KW})\\b|\\b(\\d+(?:\\.\\d+)?)\\b|\\b([A-Za-z_]\\w*)(?=\\()`,
  'g'
);
function highlight(src) {
  return esc(src).replace(TOKEN, (m, com, str, kw, num, fn) => {
    if (com) return `<span class="t-com">${com}</span>`;
    if (str) return `<span class="t-str">${str}</span>`;
    if (kw) return `<span class="t-kw">${kw}</span>`;
    if (num) return `<span class="t-num">${num}</span>`;
    if (fn) return `<span class="t-fn">${fn}</span>`;
    return m;
  });
}

export class Editor {
  constructor(runner) {
    this.runner = runner;
    if (isTouch) { $('ed-close').textContent = 'Close'; $('ed-run').textContent = RUN_LABEL; }
    this.ta = $('code');
    this.hl = $('hl');
    this.gutter = $('gutter');
    this.errline = $('errline');
    this.open = false;
    this.mo = null;
    this.running = false;
    this.errorLine = null;

    this.ta.addEventListener('input', (e) => {
      // Some mobile keyboards send Enter without a keydown we can intercept: auto-indent after the fact.
      if (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') this.fixIndent();
      this.refresh(); this.onChange && this.onChange(this.ta.value); });
    this.ta.addEventListener('scroll', () => this.syncScroll());
    this.ta.addEventListener('keydown', (e) => this.onKey(e));
    $('ed-run').addEventListener('click', () => this.run());
    $('ed-reset').addEventListener('click', () => this.reset());
    $('ed-hint').addEventListener('click', () => this.showHint());
    $('ed-close').addEventListener('click', () => this.close());
    // Mission / Code tabs (compact layouts)
    document.querySelectorAll('.ed-tabs button').forEach((b) => b.addEventListener('click', () => this.setTab(b.dataset.tab)));
    // symbol bar for phones (no Tab, awkward punctuation)
    const bar = $('keybar');
    KEYS.forEach((k) => {
      const b = document.createElement('button');
      b.textContent = k === 'Tab' ? 'Tab' : k;
      b.addEventListener('pointerdown', (e) => e.preventDefault()); // keep the textarea focused
      b.addEventListener('click', () => this.insert(k === 'Tab' ? '    ' : k));
      bar.appendChild(b);
    });
    window.addEventListener('keydown', (e) => {
      if (this.open && e.key === 'Escape') { e.preventDefault(); this.close(); }
    });
  }

  setTab(tab) {
    $('editor').dataset.tab = tab;
    document.querySelectorAll('.ed-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    if (tab === 'code') this.refresh();
  }

  insert(text) {
    const ta = this.ta, s = ta.selectionStart, e = ta.selectionEnd;
    ta.setRangeText(text, s, e, 'end');
    ta.focus();
    ta.dispatchEvent(new Event('input'));
  }

  fixIndent() {
    const ta = this.ta, s = ta.selectionStart, v = ta.value;
    const prevStart = v.lastIndexOf('\n', s - 2) + 1;
    const prev = v.slice(prevStart, s - 1);
    let indent = prev.match(/^\s*/)[0];
    if (/:\s*$/.test(prev)) indent += '    ';
    if (indent) { ta.setRangeText(indent, s, s, 'end'); }
  }

  show(mo, opts) {
    // opts: { code, hint, slain, bossHeads:Set, onChange, onResult, onClose, hintTaken }
    this.mo = mo;
    this.opts = opts;
    this.onChange = opts.onChange;
    this.open = true;
    this.errorLine = null;
    const d = mo.def;
    $('editor').classList.remove('hidden');
    $('ed-title').textContent = d.name;
    $('ed-sub').textContent = d.title;
    $('ed-story').textContent = d.story;
    $('ed-task').textContent = d.task;
    $('ed-fog').classList.toggle('hidden', !d.fog);
    $('ed-hintbox').classList.add('hidden');
    this.ta.value = opts.code;
    this.setTab(this.seen ? 'code' : 'mission'); // first time: read the mission first
    this.seen = true;
    this.renderTests(null);
    this.renderHeads();
    const hintBtn = $('ed-hint');
    hintBtn.disabled = opts.hintsEnabled === false;
    hintBtn.title = opts.hintsEnabled === false ? 'Hints are disabled by the host' : 'Use a clue';
    $('ed-console').textContent = d.fog
      ? 'Fog beast: the tests are hidden. Use print() to investigate; output appears here.'
      : 'Press "Run & Test" (Ctrl+Enter) to attack.';
    $('ed-status').textContent = opts.slain ? 'This bug is already squashed. You can still experiment.' : '';
    $('ed-status').className = 'status';
    this.refresh();
    if (!document.body.classList.contains('touch')) this.ta.focus(); // phones: do not pop the keyboard up immediately
    this.ta.setSelectionRange(0, 0);
    this.ta.scrollTop = 0;
  }

  close() {
    if (!this.open) return;
    this.open = false;
    $('editor').classList.add('hidden');
    this.opts.onClose && this.opts.onClose();
  }

  refresh() {
    const v = this.ta.value;
    this.hl.innerHTML = highlight(v) + '\n';
    const n = v.split('\n').length;
    let g = '';
    for (let i = 1; i <= n; i++) g += `<div class="${i === this.errorLine ? 'ln-err' : ''}">${i}</div>`;
    this.gutter.innerHTML = g;
    this.syncScroll();
  }

  syncScroll() {
    this.hl.scrollTop = this.ta.scrollTop;
    this.hl.scrollLeft = this.ta.scrollLeft;
    this.gutter.scrollTop = this.ta.scrollTop;
    if (this.errorLine) {
      const cs = getComputedStyle(this.ta);
      const LH = parseFloat(cs.lineHeight) || 21, PAD = parseFloat(cs.paddingTop) || 12;
      this.errline.style.display = 'block';
      this.errline.style.height = `${LH}px`;
      this.errline.style.top = `${PAD + (this.errorLine - 1) * LH - this.ta.scrollTop}px`;
    } else this.errline.style.display = 'none';
  }

  setErrorLine(line) {
    this.errorLine = line || null;
    this.refresh();
  }

  onKey(e) {
    e.stopPropagation();
    const ta = this.ta;
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); this.run(); return; }
    if (e.key === 'Tab') {
      e.preventDefault();
      const s = ta.selectionStart, en = ta.selectionEnd, v = ta.value;
      if (e.shiftKey) {
        const ls = v.lastIndexOf('\n', s - 1) + 1;
        if (v.slice(ls, ls + 4) === '    ') {
          ta.value = v.slice(0, ls) + v.slice(ls + 4);
          ta.setSelectionRange(Math.max(ls, s - 4), Math.max(ls, en - 4));
        }
      } else {
        ta.value = v.slice(0, s) + '    ' + v.slice(en);
        ta.setSelectionRange(s + 4, s + 4);
      }
      ta.dispatchEvent(new Event('input'));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const s = ta.selectionStart, v = ta.value;
      const ls = v.lastIndexOf('\n', s - 1) + 1;
      const line = v.slice(ls, s);
      let indent = line.match(/^\s*/)[0];
      if (/:\s*$/.test(line)) indent += '    ';
      ta.value = v.slice(0, s) + '\n' + indent + v.slice(ta.selectionEnd);
      ta.setSelectionRange(s + 1 + indent.length, s + 1 + indent.length);
      ta.dispatchEvent(new Event('input'));
    }
  }

  reset() {
    this.ta.value = this.mo.def.code;
    this.errorLine = null;
    this.refresh();
    this.onChange && this.onChange(this.ta.value);
    $('ed-console').textContent = 'Code reset to the original buggy version.';
    this.renderTests(null);
  }

  showHint() {
    const box = $('ed-hintbox');
    box.classList.remove('hidden');
    const text = this.opts.hint;
    if (text) {
      box.innerHTML = `<b>Clue:</b> ${esc(text)}`;
      this.opts.onHintUsed && this.opts.onHintUsed();
    } else {
      box.innerHTML = '<b>No clue yet.</b> Explore the hall: a glowing scroll for this creature lies on a pedestal.';
    }
  }

  renderHeads() {
    const box = $('ed-heads');
    const d = this.mo.def;
    if (!this.mo.isBoss) { box.classList.add('hidden'); return; }
    box.classList.remove('hidden');
    const fixed = this.opts.bossHeads;
    box.innerHTML = '<h3>Heads (bugs)</h3>' + d.headNames.map((n, i) => `<div class="head ${fixed.has(i) ? 'dead' : ''}" id="head-${i}"><span class="pip"></span>${esc(n)}</div>`).join('');
  }

  renderTests(results) {
    const tests = this.mo.def.tests;
    const list = $('ed-tests');
    let hiddenN = 0;
    list.innerHTML = tests.map((t, i) => {
      const r = results ? results[i] : null;
      const hidden = !!t.hidden;
      if (hidden) hiddenN++;
      const name = hidden ? `Hidden test #${hiddenN}` : (t.label ? `${esc(t.label)}: ` : '') + `<code>${esc(t.call)}</code>`;
      let detail = '';
      if (r && !r.pass) {
        if (r.error) detail = `<div class="detail">${esc(r.error.type)}: ${esc(r.error.msg)}${r.error.line ? ` (line ${r.error.line})` : ''}</div>`;
        else if (r.raises) detail = `<div class="detail">expected ${esc(r.raises)}, got ${esc(r.got)}</div>`;
        else if (!hidden) detail = `<div class="detail">expected <code>${esc(t.expect)}</code><br>got <code>${esc(r.got)}</code></div>`;
        else detail = '<div class="detail">failed (expected value hidden)</div>';
      }
      const cls = r ? (r.pass ? 'pass' : 'fail') : '';
      const icon = r ? (r.pass ? '✔' : '✘') : '•';
      const exp = !hidden && !r && !t.raises ? ` <span class="exp">→ ${esc(t.expect)}</span>` : '';
      return `<div class="test ${cls}"><span class="ic">${icon}</span><div>${name}${exp}${detail}</div></div>`;
    }).join('');
  }

  async run() {
    if (this.running) return;
    this.running = true;
    const btn = $('ed-run');
    btn.disabled = true;
    btn.textContent = 'Casting…';
    $('ed-status').textContent = '';
    this.setErrorLine(null);
    const res = await this.runner.run(this.ta.value, this.mo.def.tests, 5000);
    btn.disabled = false;
    btn.textContent = RUN_LABEL;
    this.running = false;
    const con = $('ed-console');
    const st = $('ed-status');
    if (res.timeout) {
      con.textContent = 'TIMEOUT: your code ran for more than 5 seconds. Infinite loop?';
      st.textContent = 'Timed out'; st.className = 'status bad';
      this.renderTests(null);
      return;
    }
    if (res.internal) {
      con.textContent = 'Internal error: ' + res.internal;
      st.textContent = 'Error'; st.className = 'status bad';
      return;
    }
    let out = res.stdout ? res.stdout : '';
    if (res.load_error) {
      const e = res.load_error;
      this.setErrorLine(e.line);
      out += `\n${e.type}${e.line ? ' on line ' + e.line : ''}: ${e.msg}`;
      con.textContent = out.trim();
      st.textContent = 'Your code crashed before the tests could run'; st.className = 'status bad';
      this.renderTests(null);
      this.opts.onResult && this.opts.onResult({ allPass: false, groups: new Set(), crashed: true });
      return;
    }
    const firstErr = res.tests.find((t) => t.error && t.error.line);
    if (firstErr) this.setErrorLine(firstErr.error.line);
    const errs = res.tests.filter((t) => t.error);
    if (errs.length) out += `\n${errs[0].error.type}${errs[0].error.line ? ' on line ' + errs[0].error.line : ''}: ${errs[0].error.msg}`;
    const fails = res.tests.map((t, i) => [t, this.mo.def.tests[i]]).filter(([r]) => !r.pass && !r.error);
    if (fails.length) {
      out += '\n' + fails.slice(0, 3).map(([r, t]) => (t.hidden ? '✘ hidden test failed' : `✘ ${t.call}  expected ${t.raises || t.expect}, got ${r.got}`)).join('\n');
      if (fails.length > 3) out += `\n… and ${fails.length - 3} more`;
    }
    con.textContent = out.trim() || '(no output)';
    this.renderTests(res.tests);
    const passN = res.tests.filter((t) => t.pass).length;
    const allPass = passN === res.tests.length;
    // groups (boss heads) that fully pass
    const groups = new Set();
    if (this.mo.isBoss) {
      for (let g = 0; g < this.mo.def.bugs; g++) {
        const gt = res.tests.filter((t) => t.group === g);
        if (gt.length && gt.every((t) => t.pass)) groups.add(g);
      }
    }
    st.textContent = allPass ? 'ALL TESTS PASSED' : `${passN}/${res.tests.length} tests passed`;
    st.className = 'status ' + (allPass ? 'good' : 'bad');
    this.opts.onResult && this.opts.onResult({ allPass, groups, passN, total: res.tests.length });
    this.renderHeads();
  }
}