// The teacher's screen in a classroom race: live progress, what students struggle with, and a CSV download.
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

let report = []; // [{ id, name, topics: { tag: { tries, fails, hints, solved } } }]
let board = [];
let floors = 5;

/** One row per topic across the class, hardest first. */
export function topicTotals(rows) {
  const by = new Map();
  for (const s of rows) {
    for (const [tag, t] of Object.entries(s.topics)) {
      const sum = by.get(tag) || { tag, tries: 0, fails: 0, hints: 0, solved: 0, stuck: [] };
      sum.tries += t.tries; sum.fails += t.fails; sum.hints += t.hints; sum.solved += t.solved;
      if (!t.solved || t.fails >= 3) sum.stuck.push(s.name);
      by.set(tag, sum);
    }
  }
  return [...by.values()].sort((a, b) => b.stuck.length - a.stuck.length || b.fails - a.fails);
}

/** CSV cell. A leading = + - @ would run as a formula in a spreadsheet, and names are typed by students. */
const cell = (v) => {
  const s = String(v);
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

export function toCsv(rows, standings) {
  const out = [['Student', 'Floor reached', 'Topic', 'Attempts', 'Failed attempts', 'Hints', 'Solved']];
  for (const e of standings) {
    const topics = Object.entries(rows.find((r) => r.id === e.id)?.topics || {});
    const floor = e.level + 1;
    if (!topics.length) out.push([e.name, floor, '(no attempts)', 0, 0, 0, 0]);
    for (const [tag, t] of topics) out.push([e.name, floor, tag, t.tries, t.fails, t.hints, t.solved]);
  }
  return out.map((r) => r.map(cell).join(',')).join('\r\n');
}

function renderTopics() {
  const totals = topicTotals(report);
  $('tc-topics').innerHTML = totals.length
    ? `<table><tr><th>Topic</th><th>Failed tries</th><th>Hints</th><th>Solved</th><th>Who may need help</th></tr>${totals.map((t) =>
      `<tr><td>${esc(t.tag)}</td><td>${t.fails}</td><td>${t.hints}</td><td>${t.solved}</td><td>${t.stuck.length ? esc(t.stuck.join(', ')) : '—'}</td></tr>`).join('')}</table>`
    : '<p class="dim">Nothing yet. Rows appear as students run their code.</p>';
}

export const teacher = {
  init({ end, rematch, leave }) {
    $('tc-end').addEventListener('click', () => { if (confirm('End the race for everyone now?')) end(); });
    $('tc-again').addEventListener('click', rematch);
    $('tc-leave').addEventListener('click', leave);
    $('tc-csv').addEventListener('click', () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\ufeff' + toCsv(report, board)], { type: 'text/csv' }));
      a.download = `bugdelve-class-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
  },
  show(room, standings) {
    floors = room.floors;
    report = [];
    $('tc-name').textContent = room.name;
    $('teacher').classList.remove('hidden');
    this.board(standings, false);
    renderTopics();
  },
  hide() { $('teacher').classList.add('hidden'); },
  board(standings, over) {
    board = standings;
    const done = standings.filter((e) => e.finished && !e.dnf).length;
    $('tc-sub').textContent = over
      ? `Race over. ${done} of ${standings.length} reached the bottom.`
      : `${standings.length} racing, ${done} finished.`;
    $('tc-end').classList.toggle('hidden', over);
    $('tc-again').classList.toggle('hidden', !over);
    $('tc-board').innerHTML = `<table><tr><th>#</th><th>Student</th><th>Progress</th></tr>${standings.map((e) => {
      const where = e.finished && !e.dnf ? 'Finished' : `Floor ${e.level + 1}/${floors} · ${e.bugs} bug${e.bugs === 1 ? '' : 's'}${e.gone ? ' · left' : !e.connected ? ' · away' : ''}`;
      return `<tr><td>${e.rank}</td><td>${esc(e.name)}</td><td>${where}</td></tr>`;
    }).join('')}</table>`;
  },
  report(rows) { report = rows; renderTopics(); },
};
