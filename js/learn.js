// Library / lesson / rules windows (opened from the waiting room). Examples run in the same Python sandbox as the game.
import { LESSONS } from './lessons.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const TOPICS = { basics: 'The basics', control: 'Decisions', loops: 'Loops', data: 'Collections', functions: 'Functions', errors: 'Errors & debugging', objects: 'Objects', advanced: 'Advanced' };

export class Learn {
  constructor(runner, hooks = {}) {
    this.runner = runner;
    this.hooks = hooks;
    this.el = $('learn');
    this.cur = null;
    this.read = new Set(JSON.parse(localStorage.getItem('bugdelve.read') || '[]'));
    $('ln-close').addEventListener('click', () => this.close());
    $('ln-back').addEventListener('click', () => this.show('library'));
    $('ls-run').addEventListener('click', () => this.run());
    $('ls-reset').addEventListener('click', () => { $('ls-code').value = this.cur.code; $('ls-out').textContent = ''; });
    $('ls-prev').addEventListener('click', () => this.step(-1));
    $('ls-next').addEventListener('click', () => this.step(1));
    $('ls-code').addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); this.run(); }
      else if (e.key === 'Tab') { e.preventDefault(); const t = e.target, s = t.selectionStart; t.setRangeText('    ', s, t.selectionEnd, 'end'); }
    });
    addEventListener('keydown', (e) => { if (this.isOpen() && e.key === 'Escape') { e.preventDefault(); this.close(); } });
    this.buildShelf();
  }

  isOpen() { return !this.el.classList.contains('hidden'); }

  buildShelf() {
    const grid = $('shelf-grid');
    grid.innerHTML = '';
    for (const [key, label] of Object.entries(TOPICS)) {
      const items = LESSONS.filter((l) => l.topic === key);
      if (!items.length) continue;
      const sec = document.createElement('div');
      sec.className = 'shelf';
      sec.innerHTML = `<h4>${esc(label)}</h4><div class="books"></div>`;
      const row = sec.querySelector('.books');
      items.forEach((l) => {
        const b = document.createElement('button');
        b.className = 'bookbtn' + (this.read.has(l.id) ? ' read' : '');
        b.style.setProperty('--c', l.color);
        b.dataset.id = l.id;
        b.innerHTML = `<span class="spine"></span><span class="t">${esc(l.title)}</span><span class="ck">✔</span>`;
        b.addEventListener('click', () => this.openLesson(l.id));
        row.appendChild(b);
      });
      grid.appendChild(sec);
    }
  }

  show(view) {
    this.el.dataset.view = view;
    $('ln-back').style.visibility = view === 'lesson' ? 'visible' : 'hidden';
    $('ln-title').textContent = view === 'library' ? 'The Library' : view === 'rules' ? 'How to play' : this.cur.title;
    if (view === 'library') this.buildShelf();
  }

  open(view) {
    const was = this.isOpen();
    this.el.classList.remove('hidden');
    this.show(view);
    if (!was) this.hooks.onOpen && this.hooks.onOpen();
  }
  openLibrary() { this.open('library'); }
  openRules() { this.open('rules'); }
  openLesson(id) {
    const l = LESSONS.find((x) => x.id === id);
    if (!l) return;
    this.cur = l;
    $('ls-topic').textContent = TOPICS[l.topic];
    $('ls-topic').style.setProperty('--c', l.color);
    $('ls-text').innerHTML = l.text.map((p) => `<p>${esc(p).replace(/`([^`]+)`/g, '<code>$1</code>')}</p>`).join('');
    $('ls-code').value = l.code;
    $('ls-out').textContent = 'Press Run (Ctrl+Enter) to see the output. Change the code and run it again!';
    $('ls-tip').innerHTML = `<b>Remember:</b> ${esc(l.tip)}`;
    this.open('lesson');
    this.read.add(l.id);
    try { localStorage.setItem('bugdelve.read', JSON.stringify([...this.read])); } catch {}
    this.hooks.onRead && this.hooks.onRead(l);
  }
  step(d) {
    const i = LESSONS.indexOf(this.cur);
    this.openLesson(LESSONS[(i + d + LESSONS.length) % LESSONS.length].id);
  }

  async run() {
    const btn = $('ls-run');
    if (btn.disabled) return;
    btn.disabled = true; btn.textContent = 'Running…';
    const res = await this.runner.run($('ls-code').value, [], 5000);
    btn.disabled = false; btn.textContent = 'Run';
    const out = $('ls-out');
    if (res.timeout) out.textContent = 'TIMEOUT: your code ran for more than 5 seconds (infinite loop?).';
    else if (res.internal) out.textContent = 'Internal error: ' + res.internal;
    else if (res.load_error) {
      const e = res.load_error;
      out.textContent = `${res.stdout}\n${e.type}${e.line ? ' on line ' + e.line : ''}: ${e.msg}`.trim();
    } else out.textContent = res.stdout.trim() || '(no output)';
    this.hooks.onRun && this.hooks.onRun(!res.load_error && !res.timeout);
  }

  close() {
    if (!this.isOpen()) return;
    this.el.classList.add('hidden');
    this.hooks.onClose && this.hooks.onClose();
  }
}