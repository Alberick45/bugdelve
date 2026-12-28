// DOM for the menu, dungeon browser, create dialog, waiting-room panel, leaderboard and results.
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const COLORS = ['#ff9a3c', '#5ac8fa', '#7bd88f', '#e86a92', '#b48cff', '#f2d45c', '#ff5a5a', '#9ad0c2'];
const PROFILE_KEY = 'debugdepths.profile';
const SETTINGS_KEY = 'bugdelve.settings';

export const profile = (() => {
  let p = {};
  try { p = JSON.parse(localStorage.getItem(PROFILE_KEY)) || {}; } catch {}
  return { name: p.name || '', color: COLORS.includes(p.color) ? p.color : COLORS[Math.floor(Math.random() * COLORS.length)] };
})();
const saveProfile = () => { try { localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch {} };

export let account = { user: null, enabled: false, dbDown: false };
export function setAccount(a){ account = { ...account, ...a }; }
export const settings = (() => {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}; } catch {}
  const prefersReduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  return { reduceMotion: typeof s.reduceMotion === 'boolean' ? s.reduceMotion : prefersReduce, music: Number.isFinite(s.music) ? Math.max(0, Math.min(1, s.music)) : 0.7, sfx: Number.isFinite(s.sfx) ? Math.max(0, Math.min(1, s.sfx)) : 0.8, vibrate: typeof s.vibrate === 'boolean' ? s.vibrate : true };
})();
const saveSettings = () => { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch {} };

export const fmtMs = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

let cb = {};
let selectedId = null;
let knownRooms = new Set();
let rooms = [];
let online = false;
let unread = 0;
let currentRoom = null;
let youId = null;
let pendingInvite = null;
let autoJoin = false; // true only when the invite link was opened by someone who already has a name
const cleanCode = (v) => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);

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

    const rm = $('set-reduce'), mv = $('set-music'), sv = $('set-sfx'), vb = $('set-vibrate');
    if (rm) { rm.checked = !!settings.reduceMotion; rm.addEventListener('change', () => { settings.reduceMotion = rm.checked; saveSettings(); cb.settingsChanged && cb.settingsChanged(); }); }
    if (mv) { mv.value = String(Math.round(settings.music * 100)); mv.addEventListener('input', () => { settings.music = Number(mv.value) / 100; saveSettings(); cb.settingsChanged && cb.settingsChanged(); }); }
    if (sv) { sv.value = String(Math.round(settings.sfx * 100)); sv.addEventListener('input', () => { settings.sfx = Number(sv.value) / 100; saveSettings(); cb.settingsChanged && cb.settingsChanged(); }); }
    if (vb) { vb.checked = settings.vibrate !== false; vb.addEventListener('change', () => { settings.vibrate = vb.checked; saveSettings(); cb.settingsChanged && cb.settingsChanged(); }); }

    $('btn-create').addEventListener('click', () => {
      $('create-err').textContent = '';
      $('in-dname').value = $('in-dname').value || `${profile.name || 'Coder'}'s dungeon`;
      $('create-modal').classList.remove('hidden');
      $('in-dname').focus();
      $('in-dname').select();
    });
    $('btn-create-cancel').addEventListener('click', () => $('create-modal').classList.add('hidden'));
    $('in-floors').addEventListener('input', () => ($('floors-val').textContent = $('in-floors').value));
    $('in-close').addEventListener('input', () => ($('close-val').textContent = $('in-close').value));
    let puzzleMode = 'unique';
    document.querySelectorAll('#mode-seg button').forEach((b) => b.addEventListener('click', () => {
      puzzleMode = b.dataset.mode;
      document.querySelectorAll('#mode-seg button').forEach((x) => x.classList.toggle('on', x === b));
      $('mode-hint').textContent = puzzleMode === 'unique'
        ? 'Every player gets their own puzzles (same difficulty). Nobody can copy answers.'
        : 'Everyone gets exactly the same puzzles. Pure speed race.';
    }));
    const doCreate = () => cb.create($('in-dname').value.trim(), Number($('in-floors').value), puzzleMode, $('in-bonus').checked, Number($('in-close').value), $('in-class').checked);
    $('btn-library').addEventListener('click', () => cb.library && cb.library());
    $('btn-rules').addEventListener('click', () => cb.rules && cb.rules());
    $('btn-create-go').addEventListener('click', doCreate);
    $('in-dname').addEventListener('keydown', (e) => { if (e.key === 'Enter') doCreate(); });

    const doJoin = () => {
      const code = $('in-code').value.trim().toUpperCase();
      if (!code) { $('join-err').textContent = 'Enter a 5-letter room code.'; return; }
      $('join-err').textContent = '';
      cb.join(selectedId, code);
    };
    $('btn-join').addEventListener('click', doJoin);
    nameIn.addEventListener('keydown', (e) => { if (e.key === 'Enter' && pendingInvite && online && profile.name) doJoin(); });
    $('in-code').addEventListener('keydown', (e) => { if (e.key === 'Enter') doJoin(); });
    $('in-code').addEventListener('input', () => { $('in-code').value = $('in-code').value.toUpperCase(); $('join-err').textContent = ''; });

    $('btn-solo').addEventListener('click', () => cb.solo(0));
    $('btn-play').addEventListener('click', () => cb.start());
    $('btn-cancel').addEventListener('click', () => cb.cancel());
    $('btn-leave').addEventListener('click', () => cb.leave());
    $('btn-res-leave').addEventListener('click', () => (cb.leaveNow || cb.leave)());
    $('btn-rematch').addEventListener('click', () => cb.rematch && cb.rematch());
    $('btn-copy').addEventListener('click', async () => {
      const code = String($('lp-code').textContent || '').trim().toUpperCase();
      const url = new URL(location.href);
      url.search = '';
      url.hash = '';
      url.searchParams.set('join', code);
      const link = url.toString();
      const msg = `Join my Bugdelve dungeon: ${link}`;
      try {
        if (navigator.share) {
          await navigator.share({ title: 'Bugdelve', text: msg, url: link });
          $('btn-copy').textContent = 'Shared!'; setTimeout(() => { $('btn-copy').textContent = 'Copy invite'; }, 1200); return;
        }
      } catch (e) { /* user cancelled share */ }
      try {
        await navigator.clipboard.writeText(link); // no clipboard on plain http: throws, so the fallback runs
      } catch {
        const ta = document.createElement('textarea'); ta.value = link; ta.style.position='fixed'; ta.style.opacity='0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch {} ta.remove();
      }
      $('btn-copy').textContent = 'Copied!'; setTimeout(() => { $('btn-copy').textContent = 'Copy invite'; }, 1200);
    });
    $('btn-copy').textContent = 'Copy invite';
    $('lp-toggle').addEventListener('click', () => this.toggleChat());
    $('chat-in').addEventListener('focus', () => this.toggleChat(true));
    const chat = $('chat-in');
    chat.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') { if (chat.value.trim()) cb.chat(chat.value.trim()); chat.value = ''; chat.blur(); }
      else if (e.key === 'Escape') chat.blur();
    });
    $('host-lock').addEventListener('change', () => cb.roomSettings && cb.roomSettings({ locked: $('host-lock').checked }));
    $('host-hints').addEventListener('change', () => cb.roomSettings && cb.roomSettings({ hintsEnabled: $('host-hints').checked }));
    this.refreshButtons();
    this.applySettings();
  },

  applySettings() {
    document.body.classList.toggle('reduce-motion', !!settings.reduceMotion);
  },

  refreshButtons() {
    $('btn-create').disabled = !online || !profile.name;
    $('btn-join').disabled = !online || !profile.name;
  },

  setOnline(on) {
    online = on;
    const el = $('net-status');
    el.className = 'net ' + (on ? 'on' : 'off');
    el.textContent = on ? 'Connected to server' : 'Offline: run "node server.js" (retrying...)';
    this.refreshButtons();
  },
  clearInvite() { pendingInvite = null; },

  setInvite(code) {
    pendingInvite = cleanCode(code);
    autoJoin = !!profile.name;
    if (!pendingInvite) return;
    $('in-code').value = pendingInvite;
    $('join-box').classList.remove('hidden');
    $('join-title').innerHTML = `Join with invite code <b>${esc(pendingInvite)}</b>`;
    $('join-err').textContent = profile.name ? 'Connecting to server...' : 'Type your name, then press Enter to join.';
  },
  // Called once the server has accepted our hello. Only a player whose name is already saved joins by itself;
  // a new visitor finishes typing and presses Enter (joining on the first keystroke would name them "Coder").
  tryInvite() {
    if (!autoJoin || !pendingInvite || !online || currentRoom || !profile.name) return;
    const code = pendingInvite;
    const r = rooms.find((x) => x.code === code);
    if (r) this.selectRoom(r.id, true);
    $('in-code').value = code;
    $('join-box').classList.remove('hidden');
    $('join-title').innerHTML = r ? `Enter the code for <b>${esc(r.name)}</b>` : `Join with invite code <b>${esc(code)}</b>`;
    pendingInvite = null;
    $('join-err').textContent = 'Checking invite...';
    cb.join(r ? r.id : null, code);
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

  selectRoom(id, keepCode, fromClick) {
    selectedId = id;
    const r = rooms.find((x) => x.id === id);
    $('join-box').classList.toggle('hidden', !r && !pendingInvite);
    if (r) {
      $('join-title').innerHTML = `Enter the code for <b>${esc(r.name)}</b>${r.locked ? ' <span class="warn">(locked)</span>' : ''}${r.state !== 'waiting' ? ' <span class="warn">(already started)</span>' : ''}${r.count >= r.max ? ' <span class="warn">(full)</span>' : ''}`;
      if (!keepCode) $('in-code').value = '';
      if (r.state !== 'waiting') $('join-err').textContent = 'That dungeon has already started.';
      else if (r.locked) $('join-err').textContent = 'That dungeon is locked by the host.';
      else if (r.count >= r.max) $('join-err').textContent = 'That dungeon is full.';
      else $('join-err').textContent = '';
      if (fromClick && (r.state !== 'waiting' || r.locked || r.count >= r.max)) {
        // still show the message, but don't focus code entry as a join CTA
      } else $('in-code').focus();
    }
    this.renderRooms(rooms);
  },

  joinError(msg, code) { $('join-err').textContent = msg; $('create-err').textContent = msg; if (code !== 'in_room') pendingInvite = null; },
  closeCreate() { $('create-modal').classList.add('hidden'); },
  resetJoin() { selectedId = null; $('in-code').value = ''; $('join-err').textContent = ''; $('join-box').classList.add('hidden'); },

  showMenu(show) { $('menu').classList.toggle('hidden', !show); if (!show) $('create-modal').classList.add('hidden'); },

  // ───── waiting room ─────
  showLobby(room, you) {
    currentRoom = room; youId = you;
    $('lobby-panel').classList.remove('hidden');
    $('lp-name').textContent = room.name;
    $('lp-sub').textContent = `${room.floors} floors ${room.mode === 'shared' ? '· same puzzles' : '· unique puzzles'}`;
    $('lp-code').textContent = room.code;
    $('chat-log').innerHTML = '';
    unread = 0; $('lp-unread').classList.add('hidden'); $('lobby-panel').classList.remove('open');
    $('host-lock').checked = !!room.locked;
    $('host-hints').checked = room.hintsEnabled !== false;
    this.chat(null, null, 'Welcome! Share the invite link/code so friends can join.', true);
    this.chat(null, null, room.hintsEnabled === false ? 'Hints are off for this room (host setting).' : 'Hints are available (casual room setting; not cheat-proof).', true);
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

  hideLobby() { $('lobby-panel').classList.add('hidden'); this.setCountdown(null); currentRoom = null; },
  updateRoom(room) {
    currentRoom = room; if (!room) return;
    $('host-lock').checked = !!room.locked;
    $('host-hints').checked = room.hintsEnabled !== false;
    $('lp-sub').textContent = `${room.floors} floors ${room.mode === 'shared' ? '· same puzzles' : '· unique puzzles'}${room.locked ? ' · locked' : ''}`;
  },
  updateRoom(room) {
    currentRoom = room; if (!room) return;
    $('host-lock').checked = !!room.locked;
    $('host-hints').checked = room.hintsEnabled !== false;
    $('lp-sub').textContent = `${room.floors} floors ${room.mode === 'shared' ? '· same puzzles' : '· unique puzzles'}${room.locked ? ' · locked' : ''}`;
  },

  renderPlayers(players, hostId, you) {
    youId = you; if (currentRoom) currentRoom.hostId = hostId;
    $('lp-count').textContent = `(${players.length})`;
    const host = hostId === youId;
    $('lp-players').innerHTML = players.map((p) =>
      `<div class="lp-p ${p.away ? 'away' : ''}"><span class="dot" style="background:${esc(p.color)}"></span><span class="nm">${esc(p.name)}</span>${p.id === hostId ? '<span class="crown">HOST</span>' : ''}${p.id === youId ? '<span class="you">(you)</span>' : ''}${p.away ? '<span class="you">away</span>' : ''}${host && p.id !== youId ? `<button class="mini kick" data-kick="${p.id}" data-name="${esc(p.name)}">Kick</button>` : ''}</div>`).join('');
    $('lp-players').querySelectorAll('[data-kick]').forEach((b) => b.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      const id = Number(b.dataset.kick); const name = b.dataset.name || 'this player';
      if (confirm(`Kick ${name} from this dungeon? They can't rejoin this room.`)) cb.kick && cb.kick(id);
    }));
    $('btn-play').classList.toggle('hidden', !host);
    $('host-ctrls').classList.toggle('hidden', !host);
    $('lp-hint').textContent = host && currentRoom?.classroom
      ? 'You are the teacher: share the invite link, then press Play. You watch while students race.'
      : host
      ? 'You are the host: lock/kick if needed, then press Play.'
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
  showBoard(board, floors, you, bugMax, opts = {}) {
    youId = you;
    $('board').classList.remove('hidden');
    if (document.body.classList.contains('compact') && board.length > 5) {
      const me = board.find((e) => e.id === youId);
      board = board.slice(0, 4);
      if (me && !board.includes(me)) board.push(me);
    }
    const note = $('board-note');
    if (note) {
      if (opts.finishAt && opts.finishAt > Date.now()) { const s = Math.max(0, Math.ceil((opts.finishAt - Date.now())/1000)); note.textContent = `First finisher in · race ends in ${s}s`; note.classList.remove('hidden'); }
      else note.classList.add('hidden');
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