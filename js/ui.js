// DOM for the menu, dungeon browser, create dialog, waiting-room panel, leaderboard and results.
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const COLORS = ['#ff9a3c', '#5ac8fa', '#7bd88f', '#e86a92', '#b48cff', '#f2d45c', '#ff5a5a', '#9ad0c2'];
const PROFILE_KEY = 'debugdepths.profile';

export const profile = (() => {
  let p = {};
  try { p = JSON.parse(localStorage.getItem(PROFILE_KEY)) || {}; } catch {}
  return { name: p.name || '', color: COLORS.includes(p.color) ? p.color : COLORS[Math.floor(Math.random() * COLORS.length)] };
})();
const saveProfile = () => { try { localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch {} };

export const fmtMs = (ms) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

let cb = {};
let selectedId = null;
let knownRooms = new Set();
let rooms = [];
let online = false;
let unread = 0;

export const ui = {
  init(callbacks) {
    cb = callbacks;
    const nameIn = $('in-name');
    nameIn.value = profile.name;
    nameIn.addEventListener('input', () => { profile.name = nameIn.value.trim(); saveProfile(); this.refreshButtons(); cb.profileChanged && cb.profileChanged(); });
    const sw = $('swatches');
    COLORS.forEach((c) => {
      const d = document.createElement('div');
      d.className = 'sw' + (c === profile.color ? ' sel' : '');
      d.style.background = c;
      d.addEventListener('click', () => {
        profile.color = c; saveProfile();
        sw.querySelectorAll('.sw').forEach((x) => x.classList.toggle('sel', x === d));
        cb.profileChanged && cb.profileChanged();
      });
      sw.appendChild(d);
    });

    $('btn-create').addEventListener('click', () => {
      $('create-err').textContent = '';
      $('in-dname').value = $('in-dname').value || `${profile.name || 'Coder'}'s dungeon`;
      $('create-modal').classList.remove('hidden');
      $('in-dname').focus();
      $('in-dname').select();
    });
    $('btn-create-cancel').addEventListener('click', () => $('create-modal').classList.add('hidden'));
    $('in-floors').addEventListener('input', () => ($('floors-val').textContent = $('in-floors').value));
    let puzzleMode = 'unique';
    document.querySelectorAll('#mode-seg button').forEach((b) => b.addEventListener('click', () => {
      puzzleMode = b.dataset.mode;
      document.querySelectorAll('#mode-seg button').forEach((x) => x.classList.toggle('on', x === b));
      $('mode-hint').textContent = puzzleMode === 'unique'
        ? 'Every player gets their own puzzles (same difficulty). Nobody can copy answers.'
        : 'Everyone gets exactly the same puzzles. Pure speed race.';
    }));
    const doCreate = () => cb.create($('in-dname').value.trim(), Number($('in-floors').value), puzzleMode, $('in-bonus').checked);
    $('btn-library').addEventListener('click', () => cb.library && cb.library());
    $('btn-rules').addEventListener('click', () => cb.rules && cb.rules());
    $('btn-create-go').addEventListener('click', doCreate);
    $('in-dname').addEventListener('keydown', (e) => { if (e.key === 'Enter') doCreate(); });

    const doJoin = () => {
      if (!selectedId) return;
      $('join-err').textContent = '';
      cb.join(selectedId, $('in-code').value.trim());
    };
    $('btn-join').addEventListener('click', doJoin);
    $('in-code').addEventListener('keydown', (e) => { if (e.key === 'Enter') doJoin(); });
    $('in-code').addEventListener('input', () => { $('in-code').value = $('in-code').value.toUpperCase(); $('join-err').textContent = ''; });

    $('btn-solo').addEventListener('click', () => cb.solo(0));
    $('btn-play').addEventListener('click', () => cb.start());
    $('btn-cancel').addEventListener('click', () => cb.cancel());
    $('btn-leave').addEventListener('click', () => cb.leave());
    $('btn-res-leave').addEventListener('click', () => (cb.leaveNow || cb.leave)());
    $('btn-copy').addEventListener('click', () => {
      const code = $('lp-code').textContent;
      (navigator.clipboard?.writeText(code) || Promise.resolve()).then(() => { $('btn-copy').textContent = 'Copied!'; setTimeout(() => ($('btn-copy').textContent = 'Copy'), 1200); });
    });
    $('lp-toggle').addEventListener('click', () => this.toggleChat());
    $('chat-in').addEventListener('focus', () => this.toggleChat(true));
    const chat = $('chat-in');
    chat.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') { if (chat.value.trim()) cb.chat(chat.value.trim()); chat.value = ''; chat.blur(); }
      else if (e.key === 'Escape') chat.blur();
    });
    this.refreshButtons();
  },

  refreshButtons() {
    $('btn-create').disabled = !online || !profile.name;
    $('btn-join').disabled = !online || !profile.name;
  },

  setOnline(on) {
    online = on;
    const el = $('net-status');
    el.className = 'net ' + (on ? 'on' : 'off');
    el.textContent = on ? '● Connected to server' : '● Offline: run "node server.js" (retrying…)';
    this.refreshButtons();
  },

  // ───── dungeon browser ─────
  renderRooms(list) {
    rooms = list;
    const box = $('room-list');
    const fresh = new Set(list.map((r) => r.id));
    if (selectedId && !fresh.has(selectedId)) this.selectRoom(null);
    if (!list.length) {
      box.innerHTML = '<div class="empty">No dungeons yet.<br>Create one and share the code with your friends.</div>';
      knownRooms = fresh;
      return;
    }
    box.innerHTML = '';
    for (const r of list) {
      const full = r.count >= r.max;
      const joinable = r.state === 'waiting' && !full;
      const el = document.createElement('div');
      el.className = `room ${r.id === selectedId ? 'sel' : ''} ${joinable ? '' : 'locked'} ${knownRooms.size && !knownRooms.has(r.id) ? 'new' : ''}`;
      const badge = r.state === 'waiting' ? (full ? 'full' : 'waiting') : r.state;
      const label = { waiting: 'WAITING', countdown: 'STARTING', playing: 'IN PROGRESS', full: 'FULL' }[badge] || badge.toUpperCase();
      el.innerHTML = `<div class="r-top"><b>${esc(r.name)}</b><span class="badge ${badge}">${label}</span></div>
        <div class="r-meta">Host <b>${esc(r.host)}</b> · ${r.floors} floors · ${r.count}/${r.max} players · ${r.mode === 'shared' ? 'same puzzles' : 'unique puzzles'}</div>
        <div class="r-players">${r.players.map((p) => `<span class="dot" style="background:${esc(p.color)}" title="${esc(p.name)}"></span>`).join('')}</div>`;
      el.addEventListener('click', () => { if (joinable) this.selectRoom(r.id); });
      box.appendChild(el);
    }
    knownRooms = fresh;
  },

  selectRoom(id) {
    selectedId = id;
    const r = rooms.find((x) => x.id === id);
    $('join-box').classList.toggle('hidden', !r);
    if (r) {
      $('join-title').innerHTML = `Enter the code for <b>${esc(r.name)}</b>`;
      $('in-code').focus();
    }
    this.renderRooms(rooms);
  },

  joinError(msg) { $('join-err').textContent = msg; $('create-err').textContent = msg; },
  closeCreate() { $('create-modal').classList.add('hidden'); },
  resetJoin() { selectedId = null; $('in-code').value = ''; $('join-err').textContent = ''; $('join-box').classList.add('hidden'); },

  showMenu(show) { $('menu').classList.toggle('hidden', !show); if (!show) $('create-modal').classList.add('hidden'); },

  // ───── waiting room ─────
  showLobby(room) {
    $('lobby-panel').classList.remove('hidden');
    $('lp-name').textContent = room.name;
    $('lp-sub').textContent = `${room.floors} floors`;
    $('lp-code').textContent = room.code;
    $('chat-log').innerHTML = '';
    unread = 0; $('lp-unread').classList.add('hidden'); $('lobby-panel').classList.remove('open');
    this.chat(null, null, 'Welcome! Share the code so friends can join.', true);
    this.setCountdown(null);
  },
  /** Compact layouts: the waiting-room panel is a top sheet that expands to show players + chat. */
  toggleChat(open) {
    const p = $('lobby-panel');
    const want = open === undefined ? !p.classList.contains('open') : open;
    p.classList.toggle('open', want);
    if (want) { unread = 0; $('lp-unread').classList.add('hidden'); const log = $('chat-log'); log.scrollTop = log.scrollHeight; }
    if (open === true && document.body.classList.contains('touch') && !document.activeElement?.matches('input')) setTimeout(() => $('chat-in').focus(), 50);
  },

  hideLobby() { $('lobby-panel').classList.add('hidden'); this.setCountdown(null); },

  renderPlayers(players, hostId, youId) {
    $('lp-count').textContent = `(${players.length})`;
    $('lp-players').innerHTML = players.map((p) =>
      `<div class="lp-p ${p.away ? 'away' : ''}"><span class="dot" style="background:${esc(p.color)}"></span><span>${esc(p.name)}</span>${p.id === hostId ? '<span class="crown">★ HOST</span>' : ''}${p.id === youId ? '<span class="you">(you)</span>' : ''}${p.away ? '<span class="you">away</span>' : ''}</div>`).join('');
    const host = hostId === youId;
    $('btn-play').classList.toggle('hidden', !host);
    $('lp-hint').textContent = host
      ? 'You are the host: press Play when everyone is here.'
      : 'Waiting for the host to start. Click the room to walk around; Esc frees the mouse; Enter to chat.';
  },

  chat(name, color, text, sys = false) {
    const log = $('chat-log');
    const d = document.createElement('div');
    if (sys) { d.className = 'sys'; d.textContent = text; }
    else d.innerHTML = `<b style="color:${esc(color)}">${esc(name)}:</b> ${esc(text)}`;
    log.appendChild(d);
    log.scrollTop = log.scrollHeight;
    if (!sys && !$('lobby-panel').classList.contains('open')) {
      unread++;
      const u = $('lp-unread');
      u.textContent = unread; u.classList.remove('hidden');
    }
  },

  setCountdown(n, isHost) {
    const el = $('countdown');
    if (n == null) { el.classList.add('hidden'); $('btn-cancel').classList.add('hidden'); $('btn-play').disabled = false; return; }
    el.classList.remove('hidden');
    const num = $('cd-num');
    num.textContent = n;
    num.classList.remove('tick'); void num.offsetWidth; num.classList.add('tick');
    $('btn-play').disabled = true;
    $('btn-cancel').classList.toggle('hidden', !isHost);
  },

  // ───── in-dungeon leaderboard ─────
  showBoard(board, floors, youId, bugMax) {
    $('board').classList.remove('hidden');
    if (document.body.classList.contains('compact') && board.length > 5) {
      const me = board.find((e) => e.id === youId);
      board = board.slice(0, 4);
      if (me && !board.includes(me)) board.push(me);
    }
    const rowsEl = $('bd-rows');
    const before = new Map([...rowsEl.children].map((r) => [r.dataset.id, { top: r.getBoundingClientRect().top, status: r.dataset.status, w: r.dataset.w }]));
    rowsEl.innerHTML = board.map((e) => {
      const frac = e.finished ? 1 : (e.level + Math.min(1, e.bugs / (bugMax(e.level) || 1))) / floors;
      const status = e.finished ? `✔ ${fmtMs(e.finishTime)}` : !e.connected ? (e.gone ? 'left' : 'away') : `F${e.level + 1}/${floors} · ${e.bugs} bug${e.bugs === 1 ? '' : 's'}`;
      const pw = before.get(String(e.id));
      return `<div data-id="${e.id}" data-status="${esc(status)}" data-w="${Math.round(frac * 100)}" data-from="${pw ? pw.w : 0}" class="bd-row ${e.id === youId ? 'me' : ''} ${e.finished ? 'done' : ''} ${!e.connected && !e.finished ? 'gone' : ''}">
        <span class="rk">${e.rank}</span><span class="nm"><span class="dot" style="background:${esc(e.color)}"></span>${esc(e.name)}</span><span class="fl">${status}</span>
        <div class="bar"><i style="width:${pw ? pw.w : 0}%"></i></div></div>`;
    }).join('');
    // animate: rows slide to their new rank, changed rows flash, bars grow
    [...rowsEl.children].forEach((r) => {
      const old = before.get(r.dataset.id);
      if (old) {
        const dy = old.top - r.getBoundingClientRect().top;
        if (Math.abs(dy) > 2) { r.style.transform = `translateY(${dy}px)`; r.style.transition = 'none'; requestAnimationFrame(() => { r.style.transition = 'transform 0.55s cubic-bezier(.2,1.2,.4,1)'; r.style.transform = ''; }); }
        if (old.status !== r.dataset.status) { r.classList.add('chg'); const fl = r.querySelector('.fl'); fl.classList.add('up'); }
      } else r.classList.add('chg');
      const bar = r.querySelector('.bar i');
      requestAnimationFrame(() => requestAnimationFrame(() => (bar.style.width = `${r.dataset.w}%`)));
    });
  },
  /** short chat feed shown during a run */
  gameChat(name, color, text) {
    const log = $('gchat-log');
    const d = document.createElement('div');
    d.innerHTML = `<b style="color:${esc(color)}">${esc(name)}:</b> ${esc(text)}`;
    log.appendChild(d);
    while (log.children.length > 6) log.removeChild(log.firstChild);
    setTimeout(() => d.remove(), 9000);
  },
  hideBoard() { $('board').classList.add('hidden'); },

  // ───── results ─────
  showResults(board, floors, youId, over) {
    const me = board.find((e) => e.id === youId);
    $('results').classList.remove('hidden');
    $('res-title').textContent = me && me.finished ? `#${me.rank}` + (me.rank === 1 ? ' · VICTORY' : ' · FINISHED') : 'RACE';
    $('res-sub').textContent = me && me.finished ? `You reached the bottom in ${fmtMs(me.finishTime)}.` : '';
    if (over) $('res-sub').textContent += ' Everyone is done.';
    else $('res-sub').textContent += ' Others are still racing: standings update live.';
    $('res-rows').innerHTML = board.map((e, i) =>
      `<div class="res-row ${e.id === youId ? 'me' : ''}" style="animation-delay:${i * 0.09}s"><span>${e.rank}</span><span><span class="dot" style="background:${esc(e.color)}"></span>${esc(e.name)}</span>
       <span class="${e.finished ? 'tm' : 'st'}">${e.finished ? fmtMs(e.finishTime) : e.connected ? `Floor ${e.level + 1}/${floors}` : e.gone ? 'left' : 'away'}</span></div>`).join('');
  },
  hideResults() { $('results').classList.add('hidden'); },
};