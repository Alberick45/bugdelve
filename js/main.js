import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { LEVELS } from './levels.js';
import { buildLevel, SPAWN } from './dungeon.js';
import { PyRunner } from './pyrunner.js';
import { Editor } from './editor.js';
import { Net } from './net.js';
import { Lobby } from './lobby.js';
import { ui, profile, fmtMs } from './ui.js';
import { isTouch, touch, initTouch, initViewport } from './touch.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const SAVE_KEY = 'debugdepths.v1';

// ───────────── renderer ─────────────
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.25 : 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = !isTouch; // phones: skip shadow maps for speed
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.08, 120);
scene.add(camera);
const lantern = new THREE.PointLight(0xffe2b8, 14, 13, 1.6);
lantern.position.set(0.15, -0.1, 0.1);
lantern.castShadow = !isTouch;
lantern.shadow.mapSize.set(1024, 1024);
lantern.shadow.bias = -0.002;
lantern.shadow.normalBias = 0.03;
lantern.shadow.camera.near = 0.2;
lantern.shadow.camera.far = 14;
camera.add(lantern);
const hemi = new THREE.HemisphereLight(0x443322, 0x050505, 1.4);
scene.add(hemi);

const composer = new EffectComposer(
  renderer,
  new THREE.WebGLRenderTarget(innerWidth * renderer.getPixelRatio(), innerHeight * renderer.getPixelRatio(), { type: THREE.HalfFloatType, samples: isTouch ? 0 : 4 })
);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.55, 0.7, 0.82);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// Portrait phones need a taller vertical FOV so the view is not a narrow slit.
function updateCamera() {
  const a = innerWidth / innerHeight;
  let v = 72;
  if (a < 1.5) v = Math.min(95, Math.max(72, (2 * Math.atan(Math.tan((85 * Math.PI) / 360) / a) * 180) / Math.PI));
  camera.fov = v;
  camera.aspect = a;
  camera.updateProjectionMatrix();
}
function onResize() {
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  updateCamera();
}
addEventListener('resize', onResize);
addEventListener('orientationchange', () => setTimeout(onResize, 250));
initViewport();
updateCamera();

// ───────────── python + editor + net ─────────────
const runner = new PyRunner();
runner.onStatus = (s, msg) => {
  const el = $('pystatus');
  el.className = s === 'ready' ? 'ready' : s === 'error' ? 'error' : '';
  el.textContent = s === 'ready' ? 'Python: ready' : s === 'error' ? 'Python error: ' + msg : 'Python: summoning…';
};
const editor = new Editor(runner);
const net = new Net();
const lobby = new Lobby({ scene, camera, renderer, net, plates: $('plates'), hemi, lantern });

// ───────────── game state ─────────────
const save = (() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch { return {}; } })();
const game = {
  mode: 'menu', // menu | lobby | play | editor | transition | victory | results
  levelIndex: 0,
  floors: 5,
  multi: false,
  dungeon: null,
  ls: null,
  unlocked: params.get('dev') ? 5 : Math.min(5, save.unlocked || 1),
  run: { time: 0, hints: 0 },
  youId: null,
  room: null,
  mp: { board: [], startedAt: 0, finished: false },
};
const player = { x: SPAWN.x, z: SPAWN.z, yaw: 0, pitch: 0, bob: 0 };
const keys = new Set();
let plates = [];
let target = null;

function lockPointer() {
  if (isTouch) return;
  try { const r = canvas.requestPointerLock?.(); if (r && r.catch) r.catch(() => {}); } catch {}
}
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ unlocked: game.unlocked })); } catch {} };

function toast(msg, cls = '') {
  const el = document.createElement('div');
  el.className = 'toast ' + cls;
  el.textContent = msg;
  $('toasts').appendChild(el);
  setTimeout(() => el.remove(), 3700);
}

// ───────────── dungeon loading ─────────────
function unloadDungeon() {
  if (game.dungeon) {
    scene.remove(game.dungeon.root);
    game.dungeon.dispose();
    game.dungeon = null;
  }
  plates.forEach((p) => p.el.remove());
  plates = [];
}

function loadLevel(idx) {
  unloadDungeon();
  const level = LEVELS[idx];
  game.levelIndex = idx;
  const th = level.theme;
  scene.background = new THREE.Color(th.fog);
  scene.fog = new THREE.FogExp2(th.fog, th.fogDensity);
  hemi.color.set(th.ambient);
  hemi.groundColor.set(new THREE.Color(th.ambient).multiplyScalar(0.25));
  hemi.intensity = 1.4;
  lantern.intensity = 14;
  const d = buildLevel(level, renderer);
  scene.add(d.root);
  game.dungeon = d;
  game.ls = { slain: new Set(), clues: new Set(), codes: {}, heads: new Set(), start: performance.now(), hints: 0, gateOpen: false };
  d.updateSign(0, level.monsters.length);
  player.x = SPAWN.x; player.z = SPAWN.z; player.yaw = 0; player.pitch = 0;
  for (const mo of d.monsters) {
    const el = document.createElement('div');
    el.className = 'plate' + (mo.isBoss ? ' boss' : '');
    $('plates').appendChild(el);
    plates.push({ kind: 'monster', mo, el });
  }
  for (const c of d.clues) {
    const el = document.createElement('div');
    el.className = 'plate clue';
    el.textContent = 'CLUE';
    $('plates').appendChild(el);
    plates.push({ kind: 'clue', c, el });
  }
  updateHud();
  reportProgress();
}

function showLevelCard(level) {
  $('lc-sub').textContent = level.subtitle;
  $('lc-name').textContent = level.name;
  $('lc-intro').textContent = level.intro;
  const el = $('levelcard');
  el.classList.remove('hidden');
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  clearTimeout(showLevelCard.t);
  showLevelCard.t = setTimeout(() => el.classList.add('hidden'), 5100);
}

const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const bugsInLevel = (idx) => LEVELS[idx].monsters.length + LEVELS[idx].boss.bugs;

function updateHud() {
  if (!game.ls) return;
  const level = LEVELS[game.levelIndex];
  const ls = game.ls;
  $('hud-level').innerHTML = `<b>Floor ${game.levelIndex + 1}/${game.floors}</b> · ${level.name}`;
  const done = level.monsters.filter((m) => ls.slain.has(m.id)).length;
  const boss = ls.slain.has(level.boss.id);
  $('hud-progress').textContent = boss
    ? 'Boss slain. Find the portal.'
    : ls.gateOpen
    ? `Boss gate open · heads fixed ${ls.heads.size}/${level.boss.bugs}`
    : `Bugs squashed ${done}/${level.monsters.length}`;
  const elapsed = game.multi ? (performance.now() - game.mp.startedAt) / 1000 : (performance.now() - ls.start) / 1000;
  $('hud-clues').textContent = `Clues ${ls.clues.size}/${level.clues.length} · ${fmtTime(elapsed)}`;
}

function reportProgress() {
  if (!game.multi || !game.ls) return;
  const level = LEVELS[game.levelIndex];
  const minions = level.monsters.filter((m) => game.ls.slain.has(m.id)).length;
  const bugs = minions + (game.ls.slain.has(level.boss.id) ? level.boss.bugs : game.ls.heads.size);
  net.send('progress', { level: game.levelIndex, bugs });
}

// ───────────── game flow ─────────────
function setPlayUi(on) {
  $('hud').classList.toggle('hidden', !on);
  $('crosshair').classList.toggle('hidden', !on);
  if (!on) $('prompt').classList.add('hidden');
  document.body.classList.toggle('mp', on && game.multi);
}

function startGame(idx) {
  ui.showMenu(false);
  ui.hideLobby();
  ui.hideResults();
  setPlayUi(true);
  game.run = { time: 0, hints: 0 };
  loadLevel(idx);
  showLevelCard(LEVELS[idx]);
  game.mode = 'play';
  if (!document.pointerLockElement) lockPointer();
  if (isTouch && innerHeight > innerWidth && !startGame.tipped) { startGame.tipped = true; toast('Tip: rotate your phone for a wider view'); }
}

function goToMenu() {
  editor.open && editor.close();
  ui.hideResults(); ui.hideLobby(); ui.hideBoard();
  $('victory').classList.add('hidden');
  $('pause').classList.add('hidden');
  $('levelcard').classList.add('hidden');
  $('fade').classList.remove('on');
  setPlayUi(false);
  if (lobby.active) lobby.exit();
  game.multi = false; game.room = null; game.floors = 5;
  game.mp = { board: [], startedAt: 0, finished: false };
  document.exitPointerLock?.();
  loadLevel(0);
  game.mode = 'menu';
  ui.resetJoin();
  ui.showMenu(true);
  net.send('hello', { name: profile.name || 'Coder', color: profile.color });
}

function slayMonster(mo) {
  const d = game.dungeon, ls = game.ls, level = LEVELS[game.levelIndex];
  d.slay(mo);
  ls.slain.add(mo.def.id);
  if (!mo.isBoss) {
    toast(`Bug squashed: ${mo.def.name}`, 'good');
    const done = level.monsters.filter((m) => ls.slain.has(m.id)).length;
    d.updateSign(done, level.monsters.length);
    if (done === level.monsters.length) {
      setTimeout(() => {
        if (game.dungeon !== d) return;
        d.openGate();
        ls.gateOpen = true;
        d.state.shake = 1;
        toast('The boss gate grinds open!', 'good');
        updateHud();
      }, 1200);
    }
  } else {
    toast(`${mo.def.name} is DEFEATED`, 'good');
    const last = game.levelIndex >= game.floors - 1;
    setTimeout(() => {
      if (game.dungeon !== d) return;
      d.showPortal();
      toast(last ? 'The final portal opens.' : 'A portal opens. Descend deeper.', 'good');
    }, 2400);
    if (!game.multi) {
      game.unlocked = Math.max(game.unlocked, Math.min(5, level.id + 1));
      persist();
    } else if (last) {
      net.send('finished');
    }
  }
  reportProgress();
  updateHud();
}

function openEditor(mo) {
  if (game.mode !== 'play') return;
  const ls = game.ls, level = LEVELS[game.levelIndex];
  game.mode = 'editor';
  document.exitPointerLock?.();
  const clue = level.clues.find((c) => c.for === mo.def.id);
  editor.show(mo, {
    code: ls.codes[mo.def.id] ?? mo.def.code,
    hint: clue && ls.clues.has(clue.id) ? clue.text : null,
    slain: ls.slain.has(mo.def.id),
    bossHeads: ls.heads,
    onChange: (c) => (ls.codes[mo.def.id] = c),
    onHintUsed: () => { ls.hints++; game.run.hints++; },
    onResult: ({ allPass, groups }) => {
      if (game.ls !== ls) return;
      if (mo.isBoss) {
        for (const g of groups) {
          if (!ls.heads.has(g)) {
            ls.heads.add(g);
            game.dungeon.killHead(g);
            toast(`Head destroyed: ${mo.def.headNames[g]}`, 'good');
          }
        }
        reportProgress();
        updateHud();
      }
      if (allPass && !ls.slain.has(mo.def.id)) {
        slayMonster(mo);
        setTimeout(() => editor.open && editor.close(), 1500);
      }
    },
    onClose: () => {
      if (game.mode === 'editor') game.mode = 'play';
      if (game.mode === 'play' && !isTouch) $('pause').classList.remove('hidden');
    },
  });
}

function takeClue(c) {
  game.dungeon.takeClue(c);
  game.ls.clues.add(c.def.id);
  const lv = LEVELS[game.levelIndex];
  const m = [...lv.monsters, lv.boss].find((x) => x.id === c.def.for);
  toast(`Clue found: use Hint on ${m.name}`, '');
  updateHud();
}

function descend() {
  if (game.mode !== 'play') return;
  game.mode = 'transition';
  game.run.time += (performance.now() - game.ls.start) / 1000;
  $('fade').classList.add('on');
  setTimeout(() => {
    if (game.mode !== 'transition') return;
    if (game.levelIndex >= game.floors - 1) {
      document.exitPointerLock?.();
      setPlayUi(false);
      $('fade').classList.remove('on');
      if (game.multi) {
        ui.hideBoard();
        game.mode = 'results';
        ui.showResults(game.mp.board, game.floors, game.youId, !!game.mp.over);
      } else {
        game.mode = 'victory';
        $('vic-stats').textContent = `Total time ${fmtTime(game.run.time)} · Hints used ${game.run.hints}`;
        $('victory').classList.remove('hidden');
      }
      return;
    }
    loadLevel(game.levelIndex + 1);
    showLevelCard(LEVELS[game.levelIndex]);
    $('fade').classList.remove('on');
    game.mode = 'play';
  }, 900);
}

// ───────────── multiplayer wiring ─────────────
const playerList = () => [...lobby.players.values()].map((p) => ({ id: p.id, name: p.name, color: p.color }));
const sendHello = () => net.send('hello', { name: profile.name || 'Coder', color: profile.color });

function enterLobby(room, players, youId) {
  game.youId = youId;
  game.room = room;
  game.multi = true;
  game.floors = room.floors;
  unloadDungeon();
  ui.showMenu(false);
  ui.closeCreate();
  ui.resetJoin();
  setPlayUi(false);
  lobby.enter(room, players, youId);
  const me = lobby.players.get(youId);
  if (me) { me.yaw = Math.PI; me.tyaw = Math.PI; camera.position.set(me.x, 3.2, me.z + 5.6); }
  player.yaw = 0; player.pitch = -0.3;
  ui.showLobby(room);
  ui.renderPlayers(playerList(), room.hostId, youId);
  game.mode = 'lobby';
}

net.on('open', () => { ui.setOnline(true); sendHello(); });
net.on('close', () => {
  ui.setOnline(false);
  if (game.multi) { toast('Disconnected from server'); goToMenu(); }
});
net.on('rooms', (m) => { if (game.mode === 'menu') ui.renderRooms(m.rooms); });
net.on('error', (m) => { ui.joinError(m.message); toast(m.message); });
net.on('joined', (m) => enterLobby(m.room, m.players, m.you));
net.on('player_join', (m) => {
  if (game.mode !== 'lobby') return;
  lobby.addPlayer(m.player);
  ui.chat(null, null, `${m.player.name} joined.`, true);
  ui.renderPlayers(playerList(), game.room.hostId, game.youId);
});
net.on('player_leave', (m) => {
  if (game.mode !== 'lobby') return;
  const p = lobby.players.get(m.id);
  if (p) ui.chat(null, null, `${p.name} left.`, true);
  lobby.removePlayer(m.id);
  ui.renderPlayers(playerList(), game.room.hostId, game.youId);
});
net.on('host', (m) => {
  if (game.mode !== 'lobby') return;
  game.room.hostId = m.hostId;
  ui.renderPlayers(playerList(), m.hostId, game.youId);
  const h = lobby.players.get(m.hostId);
  ui.chat(null, null, `${h ? h.name : 'Someone'} is now the host.`, true);
});
net.on('pos', (m) => { if (game.mode === 'lobby') lobby.applyPos(m.p); });
net.on('chat', (m) => {
  if (game.mode !== 'lobby') return;
  ui.chat(m.name, m.color, m.text);
  lobby.say(m.id, m.text);
});
net.on('countdown', (m) => { if (game.mode === 'lobby') ui.setCountdown(m.n, game.room.hostId === game.youId); });
net.on('countdown_cancel', () => { ui.setCountdown(null); ui.chat(null, null, 'Countdown cancelled.', true); });
net.on('begin', (m) => {
  if (game.mode !== 'lobby') return;
  ui.setCountdown(null);
  game.floors = m.floors;
  game.multi = true;
  game.mp = { board: m.board, startedAt: performance.now(), finished: false };
  $('fade').classList.add('on');
  setTimeout(() => {
    if (!game.multi || !game.room) return;
    lobby.exit();
    ui.hideLobby();
    startGame(0);
    $('fade').classList.remove('on');
    ui.showBoard(game.mp.board, game.floors, game.youId, bugsInLevel);
  }, 700);
});
net.on('board', (m) => {
  game.mp.board = m.board;
  if (m.over) game.mp.over = true;
  if (game.mode === 'results') ui.showResults(m.board, m.floors, game.youId, !!m.over);
  else if (game.multi && game.mode !== 'lobby') ui.showBoard(m.board, m.floors, game.youId, bugsInLevel);
});
net.on('finish', (m) => {
  if (m.id === game.youId) { game.mp.finished = true; toast(`You finished #${m.rank} in ${fmtMs(m.time)}!`, 'good'); }
  else toast(`${m.name} finished #${m.rank}`);
});
net.on('left', () => { if (game.mode !== 'menu') goToMenu(); });

ui.init({
  profileChanged: () => { if (net.open && !game.room) sendHello(); },
  create: (name, floors) => net.send('create', { name, floors }),
  join: (roomId, code) => net.send('join', { roomId, code }),
  solo: (idx) => { game.multi = false; game.floors = 5; startGame(idx); },
  start: () => net.send('start'),
  cancel: () => net.send('cancel'),
  leave: () => { if (net.open) net.send('leave'); else goToMenu(); },
  chat: (text) => net.send('chat', { text }),
});
ui.setOnline(false);

// solo level select
const lsEl = $('levelselect');
for (let i = 0; i < 5; i++) {
  const b = document.createElement('button');
  b.textContent = String(i + 1);
  b.title = `Solo: start at level ${i + 1}`;
  b.disabled = i >= game.unlocked;
  b.addEventListener('click', () => { game.multi = false; game.floors = 5; startGame(i); });
  lsEl.appendChild(b);
}
$('btn-again').addEventListener('click', () => goToMenu());
$('btn-pause-leave').addEventListener('click', (e) => {
  e.stopPropagation();
  $('pause').classList.add('hidden');
  if (game.multi && net.open) net.send('leave'); else goToMenu();
});

// ───────────── input ─────────────
const typing = () => ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName);
addEventListener('keydown', (e) => {
  if (game.mode === 'editor' || typing()) return;
  if (game.mode === 'lobby' && e.code === 'Enter') {
    e.preventDefault();
    document.exitPointerLock?.();
    $('chat-in').focus();
    keys.clear();
    return;
  }
  keys.add(e.code);
  if (e.code === 'KeyE' && game.mode === 'play' && target) {
    e.preventDefault();
    interact();
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
addEventListener('mousedown', (e) => {
  if (e.target !== canvas || isTouch) return;
  if (game.mode === 'lobby' && !document.pointerLockElement) lockPointer();
  else if (game.mode === 'play' && document.pointerLockElement === canvas && e.button === 0 && target) interact();
});
addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== canvas) return;
  if (game.mode === 'play') {
    player.yaw -= e.movementX * 0.0022;
    player.pitch = Math.max(-1.3, Math.min(1.3, player.pitch - e.movementY * 0.0022));
  } else if (game.mode === 'lobby') {
    player.yaw -= e.movementX * 0.0025;
    player.pitch = Math.max(-1.1, Math.min(0.5, player.pitch + e.movementY * 0.0025));
  }
});
document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === canvas;
  if (game.mode === 'play') $('pause').classList.toggle('hidden', locked);
});
document.addEventListener('pointerlockerror', () => {
  if (game.mode === 'play') $('pause').classList.remove('hidden');
});
$('pause').addEventListener('click', () => {
  $('pause').classList.add('hidden');
  lockPointer();
});

function lookDelta(dx, dy) {
  if (game.mode === 'play') {
    player.yaw -= dx * 0.0048;
    player.pitch = Math.max(-1.3, Math.min(1.3, player.pitch - dy * 0.0048));
  } else if (game.mode === 'lobby') {
    player.yaw -= dx * 0.0052;
    player.pitch = Math.max(-1.1, Math.min(0.5, player.pitch + dy * 0.0052));
  }
}
initTouch({
  onLook: lookDelta,
  onMenu: () => { if (game.mode === 'play') $('pause').classList.remove('hidden'); },
});
document.addEventListener('open-chat', () => ui.toggleChat(true));
$('prompt').addEventListener('click', () => { if (isTouch && game.mode === 'play') interact(); });
const fsBtn = $('btn-fs');
if (!document.documentElement.requestFullscreen) fsBtn.style.display = 'none';
fsBtn.addEventListener('click', () => {
  const r = document.documentElement.requestFullscreen?.();
  if (r && r.then) r.then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
});

function interact() {
  if (!target) return;
  if (target.type === 'monster') openEditor(target.mo);
  else if (target.type === 'clue') takeClue(target.c);
  else if (target.type === 'portal') descend();
}

// ───────────── per-frame ─────────────
const fwd = new THREE.Vector3();
const tmp = new THREE.Vector3();
const clock = new THREE.Clock();

function movePlayer(dt) {
  const d = game.dungeon;
  let f = 0, s = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) f += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) f -= 1;
  if (keys.has('KeyD')) s += 1;
  if (keys.has('KeyA')) s -= 1;
  if (keys.has('ArrowLeft')) player.yaw += 1.8 * dt;
  if (keys.has('ArrowRight')) player.yaw -= 1.8 * dt;
  f += -touch.y; s += touch.x;
  if (Math.hypot(f, s) > 0.12) {
    const len = Math.hypot(f, s);
    const speed = (keys.has('ShiftLeft') || keys.has('ShiftRight') || touch.sprint ? 6.2 : 3.6) * dt * Math.min(1, len);
    const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
    const dx = ((-sin * f + cos * s) / len) * speed;
    const dz = ((-cos * f - sin * s) / len) * speed;
    if (d.canStand(player.x + dx, player.z)) player.x += dx;
    if (d.canStand(player.x, player.z + dz)) player.z += dz;
    player.bob += dt * (keys.has('ShiftLeft') || touch.sprint ? 11 : 7.5);
  }
}

function updateTarget() {
  const d = game.dungeon;
  camera.getWorldDirection(fwd);
  fwd.y = 0; fwd.normalize();
  let best = null, bestScore = 1e9;
  const consider = (type, obj, x, z, range, minDot = 0.55) => {
    const dx = x - player.x, dz = z - player.z;
    const dist = Math.hypot(dx, dz);
    if (dist > range) return;
    const dot = (dx * fwd.x + dz * fwd.z) / (dist || 1);
    if (dot < minDot && dist > 1.2) return;
    const score = dist * (2 - dot);
    if (score < bestScore) { bestScore = score; best = { type, dist, text: '', ...obj }; }
  };
  for (const mo of d.monsters) {
    if (!mo.alive) continue;
    consider('monster', { mo, text: `Examine <b>${mo.def.name}</b>` }, mo.model.group.position.x, mo.model.group.position.z, mo.isBoss ? 6.2 : 3.4, mo.isBoss ? 0.2 : 0.5);
  }
  for (const c of d.clues) if (!c.taken) consider('clue', { c, text: 'Take the clue scroll' }, c.group.position.x, c.group.position.z, 2.6);
  if (d.state.portalOn) consider('portal', { text: game.levelIndex < game.floors - 1 ? 'Descend to the next floor' : 'Enter the final portal' }, d.portalPos.x, d.portalPos.z, 3.6, 0);
  target = best;
  const p = $('prompt');
  if (best && game.mode === 'play') {
    p.innerHTML = `<kbd>${isTouch ? 'TAP' : 'E'}</kbd>${best.text}`;
    p.classList.remove('hidden');
  } else p.classList.add('hidden');
  $('crosshair').classList.toggle('active', !!best);
}

function updatePlates() {
  const half = [innerWidth / 2, innerHeight / 2];
  for (const p of plates) {
    let show = true;
    if (p.kind === 'monster') {
      if (!p.mo.alive) { p.el.style.display = 'none'; continue; }
      const g = p.mo.model.group.position;
      tmp.set(g.x, p.mo.height, g.z);
      if (!p.el._init) {
        p.el._init = true;
        p.el.innerHTML = `<div class="nm">${p.mo.def.name}</div><div class="pips"></div>`;
      }
      if (p.mo.isBoss) {
        const total = p.mo.def.bugs;
        p.el.querySelector('.pips').textContent = '◆'.repeat(total - game.ls.heads.size) + '◇'.repeat(game.ls.heads.size);
      }
      show = Math.hypot(g.x - player.x, g.z - player.z) < (p.mo.isBoss ? 30 : 13);
    } else {
      if (p.c.taken) { p.el.style.display = 'none'; continue; }
      tmp.set(p.c.group.position.x, 2.0, p.c.group.position.z);
      show = Math.hypot(tmp.x - player.x, tmp.z - player.z) < 9;
    }
    tmp.project(camera);
    if (tmp.z > 1 || tmp.z < -1 || !show) { p.el.style.display = 'none'; continue; }
    p.el.style.display = '';
    p.el.style.left = `${tmp.x * half[0] + half[0]}px`;
    p.el.style.top = `${-tmp.y * half[1] + half[1]}px`;
  }
}

let t = 0;
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, clock.getDelta());
  t += dt;
  if (document.body.dataset.mode !== game.mode) document.body.dataset.mode = game.mode;

  if (game.mode === 'lobby') {
    let f = 0, s = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) f += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) f -= 1;
    if (keys.has('KeyD')) s += 1;
    if (keys.has('KeyA')) s -= 1;
    if (keys.has('ArrowLeft')) player.yaw += 1.8 * dt;
    if (keys.has('ArrowRight')) player.yaw -= 1.8 * dt;
    f += -touch.y; s += touch.x;
    if (Math.hypot(f, s) < 0.12) { f = 0; s = 0; }
    lobby.update(dt, t, { f, s, sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') || touch.sprint, yaw: player.yaw, pitch: player.pitch });
    if (!window.__noRender) composer.render();
    return;
  }

  const d = game.dungeon;
  if (!d) return;

  if (game.mode === 'play') {
    movePlayer(dt);
    updateTarget();
    if (Math.floor(t * 4) !== Math.floor((t - dt) * 4)) updateHud();
  } else if (game.mode === 'menu') {
    player.yaw = Math.sin(t * 0.15) * 0.35;
    player.pitch = -0.02;
    player.z = SPAWN.z - 2 - ((t * 0.6) % 14);
    player.x = Math.sin(t * 0.2) * 1.2;
    $('prompt').classList.add('hidden');
  }

  const bobY = Math.sin(player.bob) * 0.045;
  const sh = d.state.shake;
  camera.position.set(
    player.x + (sh ? (Math.random() - 0.5) * sh * 0.12 : 0),
    1.7 + bobY + (sh ? (Math.random() - 0.5) * sh * 0.1 : 0),
    player.z
  );
  camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');
  d.update(t, dt, camera.position);
  updatePlates();
  if (!window.__noRender) composer.render();
}

loadLevel(0);
frame();

window.__dd = { game, player, LEVELS, editor, runner, slayMonster, startGame, net, lobby, ui, profile };