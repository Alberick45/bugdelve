import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildDungeon, hashSeed, endlessGenerator } from './gen.js';
import { audio } from './audio.js';
import { Learn } from './learn.js';
import { Bonus } from './bonus.js';
import { Action, ORB_INFO } from './action.js';
import { confetti, countUp } from './fx.js';
import { buildLevel, clearTextureCache, SPAWN } from './dungeon.js';
import { PyRunner } from './pyrunner.js';
import { Editor } from './editor.js';
import { Net } from './net.js';
import { haptics } from './haptics.js';
import * as acct from './account.js';
import { Lobby } from './lobby.js';
import { teacher } from './teacher.js';
import { ui, profile, settings, fmtMs } from './ui.js';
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
const learn = new Learn(runner, {
  onOpen: () => { game.modal = true; document.exitPointerLock?.(); keys.clear(); audio.play('open'); },
  onClose: () => { game.modal = false; },
  onRead: () => audio.play('pop'),
});
const bonus = new Bonus({ scene, camera, hemi, lantern, sfx: (n) => audio.play(n) });
const hurtEl = $('hurt');
function hurtFlash(css) {
  if (reduceMotion()) return;
  hurtEl.style.setProperty('--hc', css);
  hurtEl.classList.add('on');
  requestAnimationFrame(() => requestAnimationFrame(() => hurtEl.classList.remove('on')));
}
const action = new Action({
  sfx: (n) => audio.play(n),
  hit: () => onPlayerHit(),
  orb: (type) => onOrb(type),
  shake: (v) => { if (game.dungeon) game.dungeon.state.shake = Math.max(game.dungeon.state.shake, v); },
  flash: hurtFlash,
  toast: (m, c) => toast(m, c),
});

// ───────────── game state ─────────────
const save = (() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch { return {}; } })();
const game = {
  mode: 'menu', // menu | lobby | play | editor | transition | victory | results
  levelIndex: 0,
  floors: 5,
  multi: false,
  levels: [],
  seed: 0,
  solo: null,
  endless: null,
  modal: false,
  chatOpen: false,
  carry: null,
  dungeon: null,
  ls: null,
  unlocked: params.get('dev') ? 5 : Math.min(5, save.unlocked || 1),
  run: { time: 0, hints: 0 },
  youId: null,
  room: null,
  mp: { board: [], startedAt: 0, finished: false, over: false },
};
const player = { x: SPAWN.x, z: SPAWN.z, yaw: 0, pitch: 0, bob: 0 };
const keys = new Set();
let plates = [];
let target = null;
let autoWalk = null;

// Secret per-browser identity: lets the server put you back in your dungeon after a reload / dropped connection.
const TOKEN_KEY = 'bugdelve.token';
let token = (() => {
  try {
    let t = localStorage.getItem(TOKEN_KEY);
    if (!t) {
      const a = new Uint8Array(18); crypto.getRandomValues(a);
      t = btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      localStorage.setItem(TOKEN_KEY, t);
    }
    return t;
  } catch { return null; }
})();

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

// ───────────── generated dungeons ─────────────
function setDungeon(seed, floors, recent) {
  unloadDungeon();
  clearTextureCache();
  game.seed = seed;
  game.floors = floors;
  game.levels = buildDungeon({ seed, floors, recent });
}
// Puzzles met in recent solo runs, newest last. Never used for multiplayer or the daily dungeon:
// those must rebuild the same floors from the seed alone.
const SEEN_KEY = 'bugdelve.seen';
const loadSeen = () => { try { return JSON.parse(localStorage.getItem(SEEN_KEY)) || []; } catch { return []; } };
function rememberPuzzles(ids = []) {
  const seen = [...loadSeen().filter((id) => !ids.includes(id)), ...ids].slice(-45);
  try { localStorage.setItem(SEEN_KEY, JSON.stringify(seen)); } catch {}
}
const randomSeed = () => 1 + Math.floor(Math.random() * 2147483000);
// In "unique" dungeons every player gets their own puzzles from the same difficulty curve.
const seedForRoom = (room) => (room.mode === 'shared' ? room.seed : hashSeed(room.seed, game.youId));

// ───────────── run snapshot (survives a closed tab) ─────────────
const RUN_KEY = 'bugdelve.run';
let saveT = 0;
function saveRun() {
  if (!game.multi || !game.ls || !game.room) return;
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    const ls = game.ls;
    try {
      localStorage.setItem(RUN_KEY, JSON.stringify({ roomId: game.room.id, roundId: game.room.roundId, you: game.youId, level: game.levelIndex, slain: [...ls.slain], heads: [...ls.heads], clues: [...ls.clues], codes: ls.codes, hints: game.run.hints }));
    } catch {}
  }, 400);
}
const loadRun = () => { try { return JSON.parse(localStorage.getItem(RUN_KEY)); } catch { return null; } };
const clearRun = () => { clearTimeout(saveT); try { localStorage.removeItem(RUN_KEY); } catch {} };

// Messages that must not be lost while offline (progress / finish) are queued and flushed after reconnecting.
const outbox = [];
function sendRel(type, data) { if (net.open) net.send(type, data); else outbox.push([type, data]); }
function flushOutbox() { while (outbox.length && net.open) { const [t, d] = outbox.shift(); net.send(t, d); } }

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

const floorsLabel = () => (game.floors > 99 ? '∞' : game.floors);
function loadLevel(idx) {
  unloadDungeon();
  autoWalk = null;
  if (game.endless && !game.levels[idx]) game.levels[idx] = game.endless(idx);
  if (game.solo) { game.solo.floorHits = 0; game.solo.floorStart = performance.now(); }
  const level = game.levels[idx];
  if (game.solo && game.solo.mode !== 'daily') rememberPuzzles(level.entryIds);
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
  const carry = game.carry; game.carry = null;
  action.reset(d, carry || {});
  if (d.state) d.state.reduceMotion = reduceMotion();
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
  if (carry && carry.insight) collectAllClues(true);
  updateHud();
  reportProgress();
  saveRun();
}

function collectAllClues(announce) {
  const d = game.dungeon, ls = game.ls;
  let n = 0;
  for (const c of d.clues) if (!c.taken) { d.takeClue(c); ls.clues.add(c.def.id); n++; }
  if (n && announce) toast('Insight: every clue scroll is revealed', 'good');
  return n;
}

function onOrb(type) {
  const info = ORB_INFO[type];
  if (type === 'insight') { const n = collectAllClues(false); toast(n ? `Insight: ${n} clue scroll${n > 1 ? 's' : ''} revealed` : 'Insight: no clues left on this floor', 'good'); }
  else toast(type === 'haste' ? 'Haste! Move faster for 45 seconds' : 'Shield ready: blocks one hit', 'good');
  hurtFlash({ haste: 'rgba(255,211,74,0.4)', shield: 'rgba(87,240,255,0.4)', insight: 'rgba(199,154,255,0.4)' }[type]);
  updateBuffs(true);
  updateHud();
  saveRun();
}

let lastBuffKey = '';
function updateBuffs(force) {
  const b = action.buffs, el = $('buffs');
  const key = `${Math.ceil(b.haste)}|${b.shield}|${Math.ceil(b.stun)}`;
  if (!force && key === lastBuffKey) return;
  lastBuffKey = key;
  const chips = [];
  if (b.haste > 0) chips.push(`<div class="buff" style="--c:${ORB_INFO.haste.css}">HASTE <i>${Math.ceil(b.haste)}s</i></div>`);
  if (b.shield) chips.push(`<div class="buff" style="--c:${ORB_INFO.shield.css}">SHIELD</div>`);
  if (b.stun > 0) chips.push(`<div class="buff" style="--c:#ff6a6a">SLOWED <i>${Math.ceil(b.stun)}s</i></div>`);
  el.innerHTML = chips.join('');
  el.classList.toggle('hidden', !chips.length);
}

/** Re-apply a saved floor state (after the tab was closed): no animations, no sound. */
function restoreFloor(snap) {
  const d = game.dungeon, ls = game.ls, level = game.levels[game.levelIndex];
  Object.assign(ls.codes, snap.codes || {});
  for (const c of d.clues) if ((snap.clues || []).includes(c.def.id)) { d.takeClue(c); ls.clues.add(c.def.id); }
  for (const mo of d.monsters) {
    if (!(snap.slain || []).includes(mo.def.id)) continue;
    d.slay(mo);
    mo.dying = -1; mo.model.group.visible = false; mo.ring.visible = false;
    ls.slain.add(mo.def.id);
  }
  const bossDead = ls.slain.has(level.boss.id);
  (snap.heads || []).forEach((g) => { if (!bossDead) d.killHead(g); ls.heads.add(g); });
  const done = level.monsters.filter((m) => ls.slain.has(m.id)).length;
  d.updateSign(done, level.monsters.length);
  if (done === level.monsters.length) { d.openGate(); d.state.gateLift = 1; ls.gateOpen = true; }
  if (bossDead) d.showPortal();
  d.state.shake = 0;
  updateHud();
}

function showLevelCard(level) {
  const n = game.levelIndex + 1;
  $('lc-n').textContent = String(n);
  $('lc-of').textContent = `/ ${floorsLabel()}`;
  $('lc-pips').innerHTML = Array.from({ length: game.floors > 12 ? 0 : game.floors }, (_, i) => `<i class="${i < n - 1 ? 'done' : i === n - 1 ? 'cur' : ''}" style="animation-delay:${0.3 + i * 0.07}s"></i>`).join('');
  $('lc-sub').textContent = level.subtitle;
  $('lc-name').innerHTML = [...level.name].map((ch, i) => `<span style="animation-delay:${0.9 + i * 0.04}s">${ch === ' ' ? '&nbsp;' : ch.replace('&', '&amp;')}</span>`).join('');
  $('lc-intro').textContent = level.intro;
  const el = $('levelcard');
  el.classList.remove('hidden');
  el.style.animation = 'none';
  el.querySelectorAll('*').forEach((c) => { c.style.animationName = 'none'; void c.offsetWidth; c.style.animationName = ''; });
  void el.offsetWidth;
  el.style.animation = '';
  audio.play('whoosh');
  setTimeout(() => audio.play('thud'), 650);
  clearTimeout(showLevelCard.t);
  showLevelCard.t = setTimeout(() => el.classList.add('hidden'), 4700);
}

const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const bugsInLevel = (idx) => (game.levels[idx] ? game.levels[idx].monsters.length + game.levels[idx].boss.bugs : 6);

function updateHud() {
  if (!game.ls) return;
  const level = game.levels[game.levelIndex];
  const ls = game.ls;
  const fkey = `${game.levelIndex}/${game.floors}/${level.name}`;
  if (updateHud.fkey !== fkey) {
    const first = updateHud.fkey === undefined;
    updateHud.fkey = fkey;
    $('hud-level').innerHTML = `<span class="fl-word">FLOOR</span><span class="fl-n ${first ? '' : 'flip'}">${game.levelIndex + 1}</span><span class="fl-of">/${floorsLabel()}</span>${level.name.replace(/&/g, '&amp;')}`;
    $('hud-pips').classList.toggle('hidden', game.floors > 12);
    $('hud-pips').innerHTML = Array.from({ length: game.floors > 12 ? 0 : game.floors }, (_, i) => `<i class="${i < game.levelIndex ? 'done' : i === game.levelIndex ? 'cur' : ''}"></i>`).join('');
  }
  const done = level.monsters.filter((m) => ls.slain.has(m.id)).length;
  const boss = ls.slain.has(level.boss.id);
  const ptxt = boss
    ? 'Boss slain. Find the portal.'
    : ls.gateOpen
    ? `Boss gate open · heads fixed ${ls.heads.size}/${level.boss.bugs}`
    : `Bugs squashed ${done}/${level.monsters.length}`;
  const pe = $('hud-progress');
  if (pe.textContent !== ptxt) { if (pe.textContent) { pe.classList.remove('bump'); void pe.offsetWidth; pe.classList.add('bump'); } pe.textContent = ptxt; }
  const elapsed = game.multi ? (performance.now() - game.mp.startedAt) / 1000 : (performance.now() - ls.start) / 1000;
  $('hud-clues').textContent = `Clues ${ls.clues.size}/${level.clues.length} · ${fmtTime(elapsed)}`;
}

function reportProgress() {
  if (!game.multi || !game.ls || !game.room) return;
  const level = game.levels[game.levelIndex];
  const minions = level.monsters.filter((m) => game.ls.slain.has(m.id)).length;
  const bugs = minions + (game.ls.slain.has(level.boss.id) ? level.boss.bugs : game.ls.heads.size);
  sendRel('progress', { level: game.levelIndex, bugs, roundId: game.room.roundId });
}

// ───────────── game flow ─────────────
function setPlayUi(on) {
  $('hud').classList.toggle('hidden', !on);
  $('crosshair').classList.toggle('hidden', !on);
  if (!on) $('prompt').classList.add('hidden');
  document.body.classList.toggle('mp', on && game.multi);
}

function startGame(idx, snap) {
  ui.showMenu(false);
  ui.hideLobby();
  ui.hideResults();
  setPlayUi(true);
  game.run = { time: 0, hints: (snap && snap.roundId === (game.room && game.room.roundId) && snap.hints) || 0 };
  loadLevel(idx);
  if (snap && game.room && snap.roomId === game.room.id && snap.roundId === game.room.roundId && snap.level === idx) restoreFloor(snap);
  showLevelCard(game.levels[idx]);
  game.mode = 'play';
  audio.setTheme({ floor: idx + 1, seed: game.seed });
  if (!document.pointerLockElement) lockPointer();
  if (isTouch && innerHeight > innerWidth && !startGame.tipped) { startGame.tipped = true; toast('Tip: rotate your phone for a wider view'); }
}

// ───────────── solo play: Quick Delve, Daily Dungeon, Endless Descent ─────────────
const REC_KEY = 'bugdelve.records';
const records = (() => { try { return JSON.parse(localStorage.getItem(REC_KEY)) || {}; } catch { return {}; } })();
const saveRecords = () => { try { localStorage.setItem(REC_KEY, JSON.stringify(records)); } catch {} };
const todayKey = () => new Date().toISOString().slice(0, 10);
const fmtN = (n) => Math.round(n).toLocaleString('en-US');

function openSolo() {
  const r = records;
  const q = (r.quick || {})[$('sq-floors').value];
  $('rec-quick').innerHTML = q ? `Best for ${$('sq-floors').value} floors: <b>${fmtN(q.score)}</b> · ${q.stars}★` : 'No record yet for this length';
  const d = (r.daily || {})[todayKey()];
  $('sd-date').innerHTML = `<b>${todayKey()}</b>`;
  $('rec-daily').innerHTML = d ? `Today's best: <b>${fmtN(d.score)}</b> · ${d.stars}★` : 'Not played today';
  const e = r.endless;
  $('rec-endless').innerHTML = e ? `Deepest: floor <b>${e.floor}</b> · best score <b>${fmtN(e.score)}</b>` : 'No record yet';
  $('solo').classList.remove('hidden');
}

function startSoloRun(mode) {
  $('solo').classList.add('hidden');
  game.multi = false; game.room = null;
  game.solo = { mode, score: 0, combo: 1, lastKill: 0, hearts: 3, hits: 0, floorHits: 0, stars: 0, floorsDone: 0, bonus: mode === 'quick' ? $('sq-bonus').checked : true, floors: 0, key: '' };
  game.endless = null;
  if (mode === 'endless') {
    const seed = randomSeed();
    unloadDungeon(); clearTextureCache();
    game.seed = seed; game.floors = 1e9; game.levels = []; game.endless = endlessGenerator(seed, loadSeen());
  } else if (mode === 'daily') {
    game.solo.floors = 7; game.solo.key = todayKey();
    setDungeon(hashSeed('daily', todayKey()), 7);
  } else {
    game.solo.floors = Number($('sq-floors').value);
    setDungeon(randomSeed(), game.solo.floors, loadSeen());
  }
  startGame(0);
  updateSoloHud();
}

function updateSoloHud() {
  const s = game.solo, el = $('hud-solo');
  el.classList.toggle('hidden', !s);
  if (!s) return;
  const hearts = s.mode === 'endless' ? ` · <span class="hearts">${'♥'.repeat(Math.max(0, s.hearts))}${'♡'.repeat(Math.max(0, 3 - s.hearts))}</span>` : '';
  const html = `SCORE <b>${fmtN(s.score)}</b>${s.combo > 1 ? ` · <span class="combo">x${s.combo}</span>` : ''}${hearts}`;
  if (el.innerHTML !== html) { el.innerHTML = html; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
}

/** points for a kill; kills within 45 s of each other build a combo (x1 to x3) */
function soloAward(base, bump) {
  const s = game.solo; if (!s) return;
  const now = performance.now();
  if (bump) s.combo = now - s.lastKill < 45000 ? Math.min(3, s.combo + 1) : 1;
  if (bump) s.lastKill = now;
  const pts = base * s.combo;
  s.score += pts;
  toast(`+${pts}${s.combo > 1 ? `  (combo x${s.combo})` : ''}`, 'good');
  updateSoloHud();
}

function onPlayerHit() {
  haptics.wraithHit();
  const s = game.solo; if (!s) return;
  s.floorHits++; s.hits++; s.combo = 1;
  s.score = Math.max(0, s.score - 50);
  if (s.mode === 'endless') {
    s.hearts--;
    if (s.hearts <= 0) { updateSoloHud(); setTimeout(() => endSolo('over'), 700); return; }
    toast(`Heart lost! ${s.hearts} left`);
  }
  updateSoloHud();
}

function showFloorSummary(done) {
  const s = game.solo, ls = game.ls, idx = game.levelIndex;
  const time = (performance.now() - s.floorStart) / 1000;
  const par = 130 + 18 * Math.min(idx, 9);
  const fast = time <= par, clean = s.floorHits === 0, noHint = ls.hints === 0;
  const stars = [fast, clean, noHint].filter(Boolean).length;
  const timeBonus = Math.max(0, Math.round((par * 1.6 - time) * 2));
  const starBonus = stars * 100;
  s.score += timeBonus + starBonus; s.stars += stars; s.floorsDone++;
  updateSoloHud();
  $('fs-title').textContent = `FLOOR ${idx + 1} CLEARED`;
  $('fs-stars').innerHTML = [fast, clean, noHint].map((ok, i) => `<span class="${ok ? 'on' : ''}" style="animation-delay:${0.5 + i * 0.35}s">★</span>`).join('');
  const row = (ok, label, val, i) => `<div class="fsr ${ok ? 'ok' : 'no'}" style="animation-delay:${0.2 + i * 0.12}s"><span>${ok ? '★' : '☆'} ${label}</span><b>${val}</b></div>`;
  $('fs-rows').innerHTML = row(fast, `Time ${fmtTime(time)} (par ${fmtTime(par)})`, `+${fmtN(timeBonus)}`, 0)
    + row(clean, clean ? 'No hits taken' : `${s.floorHits} hit${s.floorHits > 1 ? 's' : ''} taken`, clean ? '+100' : '+0', 1)
    + row(noHint, noHint ? 'No hints used' : `${ls.hints} hint${ls.hints > 1 ? 's' : ''} used`, noHint ? '+100' : '+0', 2);
  const f = $('fs-score');
  f.textContent = fmtN(s.score - timeBonus - starBonus);
  $('floorsum').classList.remove('hidden');
  $('fade').classList.remove('on');
  audio.play('pass');
  setTimeout(() => { countUp(f, s.score, 900, fmtN); audio.play('powerup'); }, 900);
  if (stars === 3 && !reduceMotion()) setTimeout(() => confetti(2500, 0.7), 1000);
  $('fs-go').onclick = () => { $('floorsum').classList.add('hidden'); done(); };
}

function endSolo(kind) {
  const s = game.solo; if (!s || game.mode === 'victory') return;
  game.mode = 'victory';
  autoWalk = null; editor.open && editor.close();
  document.exitPointerLock?.();
  setPlayUi(false);
  $('fade').classList.remove('on'); $('floorsum').classList.add('hidden'); $('descend').classList.add('hidden');
  const floorReached = game.levelIndex + 1;
  let rec = false;
  if (s.mode === 'quick') { const q = (records.quick ||= {}); const old = q[s.floors]; if (!old || s.score > old.score) { q[s.floors] = { score: s.score, stars: s.stars }; rec = true; } }
  else if (s.mode === 'daily') { const d = (records.daily ||= {}); const old = d[s.key]; if (!old || s.score > old.score) { d[s.key] = { score: s.score, stars: s.stars }; rec = true; } }
  else { const old = records.endless; if (!old || floorReached > old.floor || (floorReached === old.floor && s.score > old.score)) { records.endless = { floor: floorReached, score: s.score }; rec = true; } else if (s.score > old.score) records.endless = { ...old, score: s.score }; }
  saveRecords();
  try { acct.submitScore({ mode: s.mode, score: s.score, floorReached, floors: s.floors || (s.mode==='endless'?floorReached: (game.levels.length)), stars: s.stars, hints: game.run.hints, timeMs: Math.round(game.run.time*1000) }); } catch {}
  $('vic-title').innerHTML = kind === 'win' ? 'YOU <span>DELVED</span> TO THE CORE' : 'RUN <span>OVER</span>';
  $('vic-stats').textContent = s.mode === 'endless'
    ? `You reached floor ${floorReached} · score ${fmtN(s.score)} · ${s.stars}★`
    : `Score ${fmtN(s.score)} · ${s.stars}★ · time ${fmtTime(game.run.time)} · hints ${game.run.hints}`;
  $('vic-rec').innerHTML = rec ? '<b class="newbest">NEW PERSONAL BEST!</b>' : '';
  $('victory').classList.remove('hidden');
  audio.play(kind === 'win' ? 'finish' : 'fail');
  if ((rec || kind === 'win') && !reduceMotion()) confetti(5000, 1.4);
}

function goToMenu() {
  editor.open && editor.close();
  teacher.hide();
  ui.hideResults(); ui.hideLobby(); ui.hideBoard();
  $('victory').classList.add('hidden');
  $('pause').classList.add('hidden');
  $('levelcard').classList.add('hidden');
  $('fade').classList.remove('on');
  showReconnect(false);
  learn.close();
  bonus.abort();
  $('descend').classList.add('hidden');
  $('gchat').classList.remove('typing'); game.chatOpen = false; $('gchat-log').innerHTML = '';
  Object.assign(action.buffs, { haste: 0, shield: false, stun: 0 }); game.carry = null;
  $('prompt').classList.add('hidden');
  setPlayUi(false);
  if (lobby.active) lobby.exit();
  game.multi = false; game.room = null; game.floors = 5;
  game.solo = null; game.endless = null; updateSoloHud();
  $('solo').classList.add('hidden'); $('floorsum').classList.add('hidden');
  game.mp = { board: [], startedAt: 0, finished: false, over: false, finishAt: 0 };
  outbox.length = 0;
  clearRun();
  document.exitPointerLock?.();
  setDungeon(randomSeed(), 5);
  loadLevel(0);
  game.mode = 'menu';
  audio.setTheme('menu');
  ui.resetJoin();
  ui.showMenu(true);
  sendHello();
}

function slayMonster(mo) {
  const d = game.dungeon, ls = game.ls, level = game.levels[game.levelIndex];
  d.slay(mo);
  ls.slain.add(mo.def.id);
  audio.play(mo.isBoss ? 'boss' : 'slay');
  if (game.solo) soloAward(mo.isBoss ? 300 : 100, true);
  haptics.bugFixed();
  if (!mo.isBoss) {
    toast(`Bug squashed: ${mo.def.name}`, 'good');
    const done = level.monsters.filter((m) => ls.slain.has(m.id)).length;
    d.updateSign(done, level.monsters.length);
    if (done === level.monsters.length) {
      setTimeout(() => {
        if (game.dungeon !== d) return;
        d.openGate();
        ls.gateOpen = true;
        d.state.shake = reduceMotion() ? 0 : 1;
        audio.play('gate');
        toast('The boss gate grinds open!', 'good');
        updateHud();
      }, 1200);
    }
  } else {
    toast(`${mo.def.name} is DEFEATED`, 'good');
    haptics.bossDefeated();
    const last = game.levelIndex >= game.floors - 1;
    setTimeout(() => {
      if (game.dungeon !== d) return;
      d.showPortal();
      audio.play('portal');
      toast(last ? 'The final portal opens.' : 'A portal opens. Descend deeper.', 'good');
    }, 2400);
    if (!game.multi) {
      game.unlocked = Math.max(game.unlocked, Math.min(5, level.id + 1));
      persist();
    } else if (last) {
      sendRel('finished', { roundId: game.room?.roundId });
    }
  }
  reportProgress();
  saveRun();
  updateHud();
}

// classroom rooms only: tell the teacher which topics went well or badly
function reportTopics(items) {
  if (game.multi && game.room?.classroom && items.length) sendRel('stat', { items, roundId: game.room.roundId });
}
const topicOf = (mo) => (mo.isBoss ? 'Boss (several bugs)' : mo.def.tag || mo.def.title);

function openEditor(mo) {
  if (game.mode !== 'play') return;
  const ls = game.ls, level = game.levels[game.levelIndex];
  game.mode = 'editor';
  autoWalk = null;
  document.exitPointerLock?.();
  audio.play('open');
  audio.setDuck(0.3);
  const clue = level.clues.find((c) => c.for === mo.def.id);
  const hintsEnabled = !(game.multi && game.room && game.room.hintsEnabled === false);
  editor.show(mo, {
    code: ls.codes[mo.def.id] ?? mo.def.code,
    hint: clue && ls.clues.has(clue.id) ? clue.text : null,
    slain: ls.slain.has(mo.def.id),
    bossHeads: ls.heads,
    hintsEnabled,
    onChange: (c) => { ls.codes[mo.def.id] = c; saveRun(); },
    onHintUsed: () => { if (!hintsEnabled) return; ls.hints++; game.run.hints++; reportTopics([{ tag: topicOf(mo), hint: true }]); },
    onResult: ({ allPass, groups, crashed }) => {
      if (game.ls !== ls) return;
      audio.play(crashed ? 'error' : allPass ? 'pass' : 'fail');
      if (!allPass) haptics.submitFail();
      if (!ls.slain.has(mo.def.id)) {
        const fixedNow = mo.isBoss ? [...groups].filter((g) => !ls.heads.has(g)) : [];
        if (fixedNow.length) reportTopics(fixedNow.map((g) => ({ tag: mo.def.headTags?.[g] || mo.def.headNames[g], ok: true })));
        else reportTopics([{ tag: topicOf(mo), ok: allPass }]);
      }
      if (mo.isBoss) {
        for (const g of groups) {
          if (!ls.heads.has(g)) {
            ls.heads.add(g);
            game.dungeon.killHead(g);
            audio.play('head');
            toast(`Head destroyed: ${mo.def.headNames[g]}`, 'good');
            if (game.solo) soloAward(100, false);
          }
        }
        reportProgress();
        saveRun();
        updateHud();
      }
      if (allPass && !ls.slain.has(mo.def.id)) {
        slayMonster(mo);
        setTimeout(() => editor.open && editor.close(), 1500);
      }
    },
    onClose: () => {
      audio.setDuck(1);
      if (game.mode === 'editor') game.mode = 'play';
      if (game.mode === 'play' && !isTouch) { lockPointer(); setTimeout(updateMouseHint, 150); }
    },
  });
}

function takeClue(c) {
  game.dungeon.takeClue(c);
  game.ls.clues.add(c.def.id);
  audio.play('clue');
  const lv = game.levels[game.levelIndex];
  const m = [...lv.monsters, lv.boss].find((x) => x.id === c.def.for);
  toast(`Clue found: use Hint on ${m.name}`, '');
  saveRun();
  updateHud();
}

const bonusOn = () => (game.solo ? game.solo.bonus : !game.room || game.room.bonus !== false);

function descend() {
  if (game.mode !== 'play') return;
  game.mode = 'transition';
  autoWalk = null;
  audio.play('descend');
  game.run.time += (performance.now() - game.ls.start) / 1000;
  if (game.solo) { document.exitPointerLock?.(); showFloorSummary(proceedDescend); } else proceedDescend();
}

function proceedDescend() {
  if (game.mode !== 'transition') return;
  if (game.levelIndex >= game.floors - 1) {
    $('fade').classList.add('on');
    setTimeout(() => {
      if (game.mode !== 'transition') return;
      document.exitPointerLock?.();
      setPlayUi(false);
      $('fade').classList.remove('on');
      audio.play('finish');
      if (game.multi) {
        ui.hideBoard();
        game.mode = 'results';
        ui.showResults(game.mp.board, game.floors, game.youId, !!game.mp.over);
        const me = game.mp.board.find((e) => e.id === game.youId);
        if (me && me.rank === 1 && !reduceMotion()) confetti(5000, 1.4);
      } else {
        endSolo('win');
      }
    }, 900);
    return;
  }
  if (bonusOn()) startBonus(); else rollDown();
}

function startBonus() {
  document.exitPointerLock?.();
  $('fade').classList.add('on');
  setTimeout(() => {
    if (game.mode !== 'transition') return;
    game.dungeon.root.visible = false;
    plates.forEach((p) => (p.el.style.display = 'none'));
    $('prompt').classList.add('hidden');
    setPlayUi(false);
    $('fade').classList.remove('on');
    game.mode = 'bonus';
    audio.setTheme('bonus');
    audio.setDuck(1);
    bonus.start((res) => {
      if (res && !res.skipped && res.baskets > 0) {
        game.carry = { haste: res.haste, shield: res.shield, insight: res.insight };
        toast(`Bonus: ${res.baskets} basket${res.baskets > 1 ? 's' : ''}! Power-ups carried to the next floor`, 'good');
      }
      game.mode = 'transition';
      setPlayUi(true);
      rollDown();
    });
  }, 500);
}

/** elevator-style "FLOOR n -> n+1" transition; the next floor loads while it covers the screen */
function rollDown() {
  const from = game.levelIndex + 1, to = from + 1;
  const ds = $('descend');
  ds.querySelector('.ds-col').innerHTML = `<div>${from}</div><div>${to}</div>`;
  ds.classList.remove('hidden', 'out');
  ds.querySelectorAll('.ds-col, .ds-lines').forEach((e) => { e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; });
  audio.play('whoosh');
  setTimeout(() => audio.play('thud'), 1300);
  setTimeout(() => {
    if (game.mode !== 'transition') return;
    loadLevel(game.levelIndex + 1);
    audio.setTheme({ floor: game.levelIndex + 1, seed: game.seed });
  }, 1250);
  setTimeout(() => {
    if (game.mode !== 'transition') return;
    ds.classList.add('out');
    showLevelCard(game.levels[game.levelIndex]);
    game.mode = 'play';
    lockPointer();
    setTimeout(() => ds.classList.add('hidden'), 520);
  }, 1750);
}

// ───────────── multiplayer wiring ─────────────
const playerList = () => [...lobby.players.values()].map((p) => ({ id: p.id, name: p.name, color: p.color, away: !!p.away }));
const sendHello = () => net.send('hello', { name: profile.name || 'Coder', color: profile.color, token });
const showReconnect = (on) => $('reconnect').classList.toggle('hidden', !on);
const inviteCode = (() => { const c = (new URLSearchParams(location.search).get('join')||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,5); return c || null; })();
let pendingInviteCode = inviteCode;
function clearInviteParam(){ const u=new URL(location.href); if(!u.searchParams.has('join')) return; u.searchParams.delete('join'); history.replaceState({},'',u); }
function applySettings(){
  ui.applySettings();
  audio.setMusic(settings.music);
  audio.setSfx(settings.sfx);
  haptics.configure({ enabled: settings.vibrate !== false, reducedMotion: !!settings.reduceMotion });
}
const reduceMotion = () => !!settings.reduceMotion;

const isTeacher = (room, id) => !!room?.classroom && room.hostId === id;

/** The classroom host watches the race on a dashboard instead of entering the dungeon. */
function enterTeach(room, standings) {
  game.room = room; game.multi = true; game.floors = room.floors;
  if (lobby.active) lobby.exit();
  ui.showMenu(false); ui.hideLobby(); ui.hideBoard(); ui.hideResults(); ui.setCountdown(null);
  unloadDungeon();
  setPlayUi(false);
  game.mode = 'teach';
  teacher.show(room, standings);
}

function enterLobby(room, players, youId) {
  teacher.hide();
  game.youId = youId;
  game.room = room;
  game.multi = true;
  game.floors = room.floors;
  if (lobby.active) lobby.exit();
  unloadDungeon();
  ui.showMenu(false);
  ui.closeCreate();
  ui.resetJoin();
  setPlayUi(false);
  $('pause').classList.add('hidden');
  lobby.enter(room, players, youId);
  const me = lobby.players.get(youId);
  if (me) { me.yaw = Math.PI; me.tyaw = Math.PI; camera.position.set(me.x, 3.2, me.z + 5.6); }
  player.yaw = 0; player.pitch = -0.3;
  ui.showLobby(room, youId);
  ui.renderPlayers(playerList(), room.hostId, youId);
  game.mode = 'lobby';
  audio.setTheme('lobby');
}

/** Start (or continue) a multiplayer run at `floor`, optionally restoring a saved floor state. */
function enterRun(room, floors, floor, snap) {
  game.room = room; game.multi = true;
  if (lobby.active) lobby.exit();
  ui.hideLobby(); ui.setCountdown(null);
  setDungeon(seedForRoom(room), floors);
  startGame(floor, snap);
  ui.showBoard(game.mp.board, game.floors, game.youId, bugsInLevel);
}

net.on('open', () => { ui.setOnline(true); sendHello(); });
net.on('close', () => {
  ui.setOnline(false);
  if (game.multi || game.room) showReconnect(true); // keep playing; the server holds your seat
});
net.on('hello_ok', (m) => {
  if (m.token && m.token !== token) { token = m.token; try { localStorage.setItem(TOKEN_KEY, token); } catch {} }
  showReconnect(false);
  if (!m.resumed && game.multi && game.room && game.mode !== 'results' && game.mode !== 'teach') {
    toast('Your dungeon is gone (the server restarted or the seat expired)');
    goToMenu();
  }
  if (!m.resumed && !game.multi) ui.tryInvite(); // an invite link: join now that the server knows us
});
net.on('rooms', (m) => { if (game.mode === 'menu') ui.renderRooms(m.rooms); });
net.on('error', (m) => {
  ui.joinError(m.message, m.code);
  if (m.code === 'started' || m.code === 'full' || m.code === 'locked' || m.code === 'not_found' || m.code === 'wrong_code' || m.code === 'kicked') {
    const url = new URL(location.href); url.searchParams.delete('join'); history.replaceState({}, '', url);
  }
  toast(m.message);
});
net.on('joined', (m) => {
  enterLobby(m.room, m.players, m.you);
  clearInviteParam(); pendingInviteCode = null; ui.clearInvite();
  if (m.resumed) { toast('Welcome back! You are in your dungeon again.', 'good'); flushOutbox(); }
  else audio.play('join');
});
net.on('resume_run', (m) => {
  clearInviteParam(); pendingInviteCode = null;
  game.youId = m.you;
  game.floors = m.floors;
  game.mp.board = m.board;
  game.mp.over = false;
  game.mp.finishAt = m.room.finishAt || 0;
  game.mp.startedAt = performance.now() - m.elapsed;
  if (isTeacher(m.room, m.you)) {
    if (game.mode === 'teach') { game.room = m.room; teacher.board(m.board, false); } else enterTeach(m.room, m.board);
    return;
  }
  if (['play', 'editor', 'transition', 'results'].includes(game.mode) && game.room && game.room.id === m.room.id) {
    // same page, only the socket dropped: local state is intact
    game.room = m.room;
    if (game.mode !== 'results') ui.showBoard(m.board, m.floors, m.you, bugsInLevel, { finishAt: game.mp.finishAt });
    flushOutbox(); reportProgress();
    toast('Reconnected', 'good');
    return;
  }
  // page reloaded (or the run started while we were away): rebuild from the server + local snapshot
  const e = m.entry;
  if (e && e.finished) {
    game.room = m.room; game.multi = true;
    if (lobby.active) lobby.exit();
    ui.showMenu(false); ui.hideLobby(); unloadDungeon();
    game.mode = 'results';
    ui.showResults(m.board, m.floors, m.you, false);
    return;
  }
  const snap = loadRun();
  const usable = snap && snap.roomId === m.room.id && snap.roundId === m.room.roundId && snap.level >= (e ? e.level : 0) ? snap : null;
  const floor = usable ? usable.level : e ? e.level : 0;
  ui.showMenu(false);
  enterRun(m.room, m.floors, floor, usable);
  // catch the server up on floors finished while offline
  if (usable && e) for (let l = e.level + 1; l <= usable.level; l++) sendRel('progress', { level: l, bugs: 0, roundId: m.room.roundId });
  reportProgress();
  toast(usable ? 'Welcome back! Your run was restored.' : 'Welcome back! You rejoined the race.', 'good');
});
net.on('player_join', (m) => {
  if (game.mode !== 'lobby') return;
  lobby.addPlayer(m.player);
  ui.chat(null, null, `${m.player.name} joined.`, true);
  audio.play('join');
  ui.renderPlayers(playerList(), game.room.hostId, game.youId);
});
net.on('player_leave', (m) => {
  if (game.mode !== 'lobby') return;
  const p = lobby.players.get(m.id);
  if (p) ui.chat(null, null, `${p.name} left.`, true);
  audio.play('leave');
  lobby.removePlayer(m.id);
  ui.renderPlayers(playerList(), game.room.hostId, game.youId);
});
net.on('player_away', (m) => {
  if (game.mode !== 'lobby') return;
  lobby.setAway(m.id, true);
  const p = lobby.players.get(m.id);
  if (p) ui.chat(null, null, `${p.name} lost connection (their seat is held).`, true);
  ui.renderPlayers(playerList(), game.room.hostId, game.youId);
});
net.on('player_back', (m) => {
  if (game.mode !== 'lobby') return;
  lobby.setAway(m.id, false);
  const p = lobby.players.get(m.id);
  if (p) ui.chat(null, null, `${p.name} is back.`, true);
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
  if (game.mode === 'lobby') {
    ui.chat(m.name, m.color, m.text);
    lobby.say(m.id, m.text);
  } else if (game.multi && ['play', 'transition', 'editor', 'bonus'].includes(game.mode)) {
    ui.gameChat(m.name, m.color, m.text);
  } else return;
  if (m.id !== game.youId) audio.play('chat');
});
net.on('countdown', (m) => {
  if (game.mode !== 'lobby') return;
  ui.setCountdown(m.n, game.room.hostId === game.youId);
  audio.play('tick');
});
net.on('countdown_cancel', () => { ui.setCountdown(null); ui.chat(null, null, 'Countdown cancelled.', true); });
net.on('begin', (m) => {
  if (game.mode !== 'lobby' && !(['results', 'teach'].includes(game.mode) && game.room && m.room && game.room.id === m.room.id)) return;
  ui.setCountdown(null);
  audio.play('go');
  haptics.raceStart();
  game.floors = m.floors;
  game.multi = true;
  if (m.room) game.room = m.room;
  game.mp = { board: m.board, startedAt: performance.now(), finished: false, over: false, finishAt: 0 };
  clearRun();
  outbox.length = 0;
  if (isTeacher(game.room, game.youId)) { enterTeach(game.room, m.board); return; }
  $('fade').classList.add('on');
  setTimeout(() => {
    if (!game.multi || !game.room) return;
    enterRun(game.room, m.floors, 0, null);
    $('fade').classList.remove('on');
  }, 700);
});
net.on('board', (m) => {
  if (m.roundId && game.room && game.room.roundId && m.roundId !== game.room.roundId) return;
  game.mp.board = m.board;
  if (m.over) game.mp.over = true;
  if (m.finishAt !== undefined) game.mp.finishAt = m.finishAt || 0;
  if (game.mode === 'teach') teacher.board(m.board, !!m.over);
  else if (game.mode === 'results') ui.showResults(m.board, m.floors, game.youId, !!m.over, { isHost: game.room && game.room.hostId === game.youId, reason: m.reason });
  else if (game.multi && game.mode !== 'lobby') ui.showBoard(m.board, m.floors, game.youId, bugsInLevel, { finishAt: game.mp.finishAt });
});
net.on('finish', (m) => {
  if (m.roundId && game.room && game.room.roundId && m.roundId !== game.room.roundId) return;
  if (m.id === game.youId) { game.mp.finished = true; audio.play('finish'); toast(`You finished #${m.rank} in ${fmtMs(m.time)}!`, 'good'); }
  else toast(`${m.name} finished #${m.rank}`);
});
net.on('left', () => { if (game.mode !== 'menu') goToMenu(); });
net.on('class_report', (m) => { if (game.mode === 'teach') teacher.report(m.report); });

net.on('room_settings', (m) => {
  if (!game.room || (m.room && m.room.id !== game.room.id)) return;
  game.room = { ...game.room, ...m.room };
  ui.updateRoom(game.room);
  if (m.room && m.room.hintsEnabled === false) toast('Hints disabled by host (casual setting).');
});

net.on('kicked', (m) => {
  toast(m.message || 'You were removed from this dungeon.');
  clearInviteParam(); pendingInviteCode = null;
  goToMenu();
});

net.on('finish_window', (m) => {
  if (m.roundId && game.room && game.room.roundId && m.roundId !== game.room.roundId) return;
  game.mp.finishAt = m.finishAt || 0;
  const sec = Math.max(0, Math.ceil((game.mp.finishAt - Date.now()) / 1000));
  toast(`First finisher in. Race ends in ${sec}s.`);
});

net.on('rematch', (m) => {
  if (!m.room) return;
  clearRun(); outbox.length = 0;
  game.mp = { board: [], startedAt: 0, finished: false, over: false, finishAt: 0 };
  enterLobby(m.room, m.players, m.you);
  ui.chat(null, null, 'Rematch! New dungeon, new round.', true);
  toast('Rematch: new round started.');
});

ui.init({
  profileChanged: () => { if (net.open && !game.room) sendHello(); },
  settingsChanged: () => applySettings(),
  create: (name, floors, mode, bonus, finishCloseSec, classroom) => net.send('create', { name, floors, mode, bonus, finishCloseSec, classroom }),
  library: () => learn.openLibrary(),
  rules: () => learn.openRules(),
  join: (roomId, code) => {
    if (game.room) { ui.joinError('Leave your current dungeon first.', 'in_room'); return; }
    if (!profile.name) { ui.joinError('Enter your name before joining.'); return; }
    net.send('join', { roomId, code });
  },
  solo: () => openSolo(),
  start: () => net.send('start'),
  cancel: () => net.send('cancel'),
  roomSettings: (patch) => net.send('room_settings', patch),
  kick: (id) => net.send('kick', { id }),
  rematch: () => net.send('rematch'),
  leave: () => askLeave(),
  leaveNow: () => { if (net.open) net.send('leave'); else goToMenu(); },
  chat: (text) => net.send('chat', { text }),
});
teacher.init({
  end: () => net.send('end_race'),
  rematch: () => net.send('rematch'),
  leave: () => { if (!confirm('Close the classroom? The results on this screen will be gone.')) return; if (net.open) net.send('leave'); else goToMenu(); },
});
applySettings();
ui.setOnline(false);
if (pendingInviteCode) ui.setInvite(pendingInviteCode);

// Accounts (Phase 1A): optional. Guest play works even if unavailable.
const acctMsg = (t, bad=false) => { const el=$('acct-msg'); if(el){ el.textContent=t; el.style.color = bad ? '#ff9a6a' : ''; } };
const showRecoveryCode = (code, note) => {
  const box = $('acct-recovery-box'); const codeEl = $('acct-recovery-code');
  if (code) { box?.classList.remove('hidden'); if (codeEl) codeEl.textContent = code; acctMsg(note || 'Save this recovery code now. It is shown only once.'); }
  else { box?.classList.add('hidden'); if (codeEl) codeEl.textContent = ''; }
};
function showAccount(user) {
  const logged = !!user;
  $('acct-logged-out')?.classList.toggle('hidden', logged);
  $('acct-logged-in')?.classList.toggle('hidden', !logged);
  if ($('acct-name')) $('acct-name').textContent = user?.displayName || user?.username || '';
  if ($('acct-status')) $('acct-status').textContent = logged ? 'Signed in. Guest play still works on this device.' : 'Guest mode. Progress is saved on this device.';
}
function setAcctTab(tab) {
  document.querySelectorAll('[data-acct-tab]').forEach((b) => b.classList.toggle('on', b.dataset.acctTab === tab));
  ['login','signup','recover'].forEach((t) => $('acct-pane-' + t)?.classList.toggle('hidden', t !== tab));
  acctMsg('');
}
async function refreshAccount() {
  try {
    const r = await acct.getAccount();
    if (r.accountsEnabled === false) { showAccount(null); acctMsg('Accounts are not configured on this server. Guest play works.'); return; }
    if (r.dbDown) { showAccount(null); acctMsg(r.error || 'Accounts unavailable right now. Guest play works.', true); return; }
    showAccount(r.user);
    if (r.user?.displayName && !profile.name) { profile.name = r.user.displayName.slice(0,16); $('in-name').value = profile.name; try{localStorage.setItem('debugdepths.profile', JSON.stringify(profile));}catch{} ui.refreshButtons(); }
  } catch (e) { showAccount(null); acctMsg('Accounts unavailable right now. Guest play works.', true); }
}
document.querySelectorAll('[data-acct-tab]').forEach((b) => b.addEventListener('click', () => setAcctTab(b.dataset.acctTab)));
$('btn-copy-recovery')?.addEventListener('click', async () => {
  const code = $('acct-recovery-code')?.textContent?.trim(); if (!code) return;
  try { await navigator.clipboard.writeText(code); acctMsg('Recovery code copied. Save it somewhere safe.'); } catch { acctMsg('Copy failed. Please copy the code manually.'); }
});
$('btn-signup')?.addEventListener('click', async () => {
  try {
    const username = $('acct-user').value.trim();
    const password = $('acct-signup-pass').value;
    const confirm = $('acct-signup-pass2').value;
    if (password !== confirm) { acctMsg('Passwords do not match.', true); return; }
    acctMsg('Creating account...');
    showRecoveryCode('');
    const r = await acct.signup({ username, password, displayName: profile.name || username });
    showAccount(r.user);
    if (r.user?.displayName) { profile.name = r.user.displayName.slice(0,16); $('in-name').value = profile.name; try{localStorage.setItem('debugdepths.profile', JSON.stringify(profile));}catch{} ui.refreshButtons(); }
    $('acct-signup-pass').value = ''; $('acct-signup-pass2').value = '';
    showRecoveryCode(r.recoveryCode, 'Account created. Save this recovery code now ? it is shown only once.');
  } catch (e) { acctMsg(e.message || 'Could not create account.', true); }
});
$('btn-login')?.addEventListener('click', async () => {
  try {
    acctMsg('Signing in...');
    const r = await acct.login({ username: $('acct-user').value.trim(), password: $('acct-login-pass').value });
    showAccount(r.user);
    if (r.user?.displayName && !profile.name) { profile.name = r.user.displayName.slice(0,16); $('in-name').value = profile.name; try{localStorage.setItem('debugdepths.profile', JSON.stringify(profile));}catch{} ui.refreshButtons(); }
    acctMsg('Signed in.');
    $('acct-login-pass').value = '';
  } catch (e) { acctMsg(e.message || 'Could not sign in.', true); }
});
$('btn-logout')?.addEventListener('click', async () => {
  try { await acct.logout(); } catch {}
  showAccount(null); showRecoveryCode(''); acctMsg('Signed out. Guest play still works.');
});
$('btn-recover')?.addEventListener('click', async () => {
  try {
    const newPassword = $('acct-new-pass').value;
    const confirm = $('acct-new-pass2').value;
    if (newPassword !== confirm) { acctMsg('New passwords do not match.', true); return; }
    acctMsg('Resetting password...');
    showRecoveryCode('');
    const r = await acct.recover({ username: $('acct-user').value.trim(), recoveryCode: $('acct-recovery').value.trim(), newPassword });
    showAccount(null);
    $('acct-login-pass').value = ''; $('acct-new-pass').value = ''; $('acct-new-pass2').value = ''; $('acct-recovery').value = '';
    showRecoveryCode(r.recoveryCode, 'Password reset. Save this NEW recovery code now ? it is shown only once.');
    setAcctTab('login');
  } catch (e) { acctMsg(e.message || 'Could not reset password.', true); }
});
const accountModal = $('account-modal');
const openAccount = () => { accountModal?.classList.remove('hidden'); showRecoveryCode($('acct-recovery-code')?.textContent?.trim() || ''); refreshAccount(); };
const closeAccount = () => accountModal?.classList.add('hidden');
$('btn-account')?.addEventListener('click', openAccount);
$('acct-close')?.addEventListener('click', closeAccount);
accountModal?.addEventListener('click', (e) => { if (e.target === accountModal) closeAccount(); });
const settingsModal = $('settings-modal');
$('btn-settings')?.addEventListener('click', () => settingsModal?.classList.remove('hidden'));
$('settings-close')?.addEventListener('click', () => settingsModal?.classList.add('hidden'));
settingsModal?.addEventListener('click', (e) => { if (e.target === settingsModal) settingsModal.classList.add('hidden'); });
refreshAccount();

$('sq-floors').addEventListener('input', () => { $('sq-val').textContent = $('sq-floors').value; openSolo(); });
$('sq-go').addEventListener('click', () => startSoloRun('quick'));
$('sd-go').addEventListener('click', () => startSoloRun('daily'));
$('se-go').addEventListener('click', () => startSoloRun('endless'));
$('solo-close').addEventListener('click', () => $('solo').classList.add('hidden'));
$('btn-again').addEventListener('click', () => goToMenu());
// ── pause menu, mouse-free hint and leave confirmation (leaving is never one accidental click) ──
function confirmBox(title, msg, yes, fn) {
  $('cf-title').textContent = title; $('cf-msg').textContent = msg; $('cf-yes').textContent = yes;
  $('confirm').classList.remove('hidden');
  $('cf-yes').onclick = () => { $('confirm').classList.add('hidden'); fn(); };
  $('cf-no').onclick = () => $('confirm').classList.add('hidden');
}
function doLeave() { $('pause').classList.add('hidden'); if (game.multi && net.open) net.send('leave'); else goToMenu(); }
function askLeave() {
  const racing = game.multi && game.mode !== 'lobby';
  confirmBox('Leave the dungeon?', racing ? 'You will drop out of the race. Your progress on this run is lost.' : game.multi ? 'You will leave the waiting room. You can rejoin with the code.' : 'Your solo run will end.', 'Yes, leave', doLeave);
}
function openPauseMenu() { if (game.mode !== 'play') return; document.exitPointerLock?.(); $('mousefree').classList.add('hidden'); $('pause').classList.remove('hidden'); }
function resumePlay() { $('pause').classList.add('hidden'); $('confirm').classList.add('hidden'); lockPointer(); updateMouseHint(); }
function updateMouseHint() {
  const show = !isTouch && game.mode === 'play' && !document.pointerLockElement && !game.chatOpen && !game.modal && $('pause').classList.contains('hidden') && $('confirm').classList.contains('hidden');
  $('mousefree').classList.toggle('hidden', !show);
}
$('btn-pause-leave').addEventListener('click', (e) => { e.stopPropagation(); askLeave(); });
$('btn-resume').addEventListener('click', (e) => { e.stopPropagation(); resumePlay(); });
$('pause').addEventListener('click', (e) => { if (e.target === $('pause')) resumePlay(); });
$('mf-menu').addEventListener('click', (e) => { e.stopPropagation(); openPauseMenu(); });
// ───────────── input ─────────────
const typing = () => ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName);
// ── in-dungeon chat ──
function openGameChat() {
  if (!game.multi || game.mode !== 'play' || game.chatOpen) return;
  game.chatOpen = true;
  document.exitPointerLock?.();
  keys.clear();
  $('gchat').classList.add('typing');
  $('gchat-in').focus();
}
function closeGameChat(send) {
  const inp = $('gchat-in');
  if (send && inp.value.trim()) net.send('chat', { text: inp.value.trim() });
  inp.value = '';
  inp.blur();
  $('gchat').classList.remove('typing');
  game.chatOpen = false;
  if (!isTouch && game.mode === 'play') lockPointer();
}
$('gchat-in').addEventListener('keydown', (e) => {
  e.stopPropagation();
  if (e.key === 'Enter') { e.preventDefault(); closeGameChat(true); }
  else if (e.key === 'Escape') { e.preventDefault(); closeGameChat(false); }
});
$('gchat-in').addEventListener('blur', () => { if (game.chatOpen) setTimeout(() => game.chatOpen && closeGameChat(false), 120); });

// ── waiting room: books and the rules board ──
function openLobbyTarget(t) {
  if (!t) return;
  if (t.type === 'book') learn.openLesson(t.lesson.id);
  else if (t.type === 'rules') learn.openRules();
}

addEventListener('keydown', (e) => {
  if (game.mode === 'editor' || typing() || learn.isOpen()) return;
  if (game.mode === 'lobby' && e.code === 'Enter') {
    e.preventDefault();
    document.exitPointerLock?.();
    $('chat-in').focus();
    keys.clear();
    return;
  }
  if (game.mode === 'play' && e.code === 'Escape') {
    // first Esc frees the mouse (browser), a second Esc opens the menu
    e.preventDefault();
    if (!$('confirm').classList.contains('hidden')) $('confirm').classList.add('hidden');
    else if (!$('pause').classList.contains('hidden')) resumePlay();
    else if (!document.pointerLockElement) openPauseMenu();
    return;
  }
  if (game.mode === 'play' && e.code === 'Enter' && game.multi) { e.preventDefault(); openGameChat(); return; }
  keys.add(e.code);
  if (e.code === 'KeyE' && game.mode === 'lobby' && lobby.nearest()) { e.preventDefault(); openLobbyTarget(lobby.nearest()); return; }
  if (e.code === 'Space' && game.mode === 'play') { e.preventDefault(); action.fire(camera); return; }
  if (e.code === 'KeyE' && game.mode === 'play' && target) {
    e.preventDefault();
    interact();
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
addEventListener('mousedown', (e) => {
  if (e.target !== canvas || isTouch) return;
  if (game.mode === 'lobby' && !document.pointerLockElement) {
    const pk = lobby.pick(e.clientX, e.clientY);
    if (pk) openLobbyTarget(pk); else lockPointer();
  } else if (game.mode === 'play' && document.pointerLockElement === canvas && e.button === 0) {
    if (target) interact(); else action.fire(camera);
  } else if (game.mode === 'play' && !document.pointerLockElement && $('pause').classList.contains('hidden')) {
    lockPointer(); // click the game to take the mouse back
  }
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
  if (locked) $('mousefree').classList.add('hidden'); else updateMouseHint();
});
document.addEventListener('pointerlockerror', () => updateMouseHint());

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
  onTap: (x, y) => tapAt(x, y),
  onLook: lookDelta,
  onMenu: () => { if (game.mode === 'play') $('pause').classList.remove('hidden'); },
});
document.addEventListener('open-chat', () => { if (game.mode === 'play') openGameChat(); else ui.toggleChat(true); });
$('prompt').addEventListener('click', () => {
  if (!isTouch) return;
  if (game.mode === 'play') interact();
  else if (game.mode === 'lobby') openLobbyTarget(lobby.nearest());
});
$('btn-fire').addEventListener('click', () => { if (game.mode === 'play') action.fire(camera); });
const fsBtn = $('btn-fs');
if (!document.documentElement.requestFullscreen) fsBtn.style.display = 'none';
fsBtn.addEventListener('click', () => {
  const r = document.documentElement.requestFullscreen?.();
  if (r && r.then) r.then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
});

// ── tap straight on a creature / scroll / portal (touch): interact if close, otherwise walk there first ──
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function tapAt(x, y) {
  if (game.mode === 'lobby') { const pk = lobby.pick(x, y); if (pk) openLobbyTarget(pk); return; }
  if (game.mode !== 'play' || !game.dungeon) return;
  const d = game.dungeon;
  const picks = [];
  for (const mo of d.monsters) if (mo.alive && mo.hit) picks.push({ obj: mo.hit, type: 'monster', mo, x: mo.model.group.position.x, z: mo.model.group.position.z, range: mo.isBoss ? 6.2 : 3.4 });
  for (const c of d.clues) if (!c.taken && c.hit) picks.push({ obj: c.hit, type: 'clue', c, x: c.group.position.x, z: c.group.position.z, range: 2.6 });
  if (d.state.portalOn && d.portalHit) picks.push({ obj: d.portalHit, type: 'portal', x: d.portalPos.x, z: d.portalPos.z, range: 3.6 });
  ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(picks.map((p) => p.obj), false);
  if (!hits.length) { autoWalk = null; if (x > innerWidth * 0.45) action.fire(camera); return; }
  const pick = picks.find((p) => p.obj === hits[0].object);
  if (Math.hypot(pick.x - player.x, pick.z - player.z) <= pick.range) { target = { ...pick, dist: 0 }; autoWalk = null; interact(); }
  else { autoWalk = { ...pick, goal: pick.range * 0.75 }; audio.play('click'); }
}
function stepAutoWalk(dt) {
  const d = game.dungeon, a = autoWalk;
  if (Math.hypot(touch.x, touch.y) > 0.15 || (a.type === 'monster' && !a.mo.alive) || (a.type === 'clue' && a.c.taken)) { autoWalk = null; return false; }
  const dx = a.x - player.x, dz = a.z - player.z, dist = Math.hypot(dx, dz);
  if (dist <= a.goal) { target = { ...a, dist }; autoWalk = null; interact(); return false; }
  // side chambers: go through the archway instead of walking into its wall
  let tx = a.x, tz = a.z;
  if (Math.abs(player.x) > 6 && Math.abs(a.z - player.z) > 1.2) { tx = Math.sign(player.x) * 5.4; tz = player.z; }
  else if (Math.abs(a.x) > 6 && Math.abs(a.z - player.z) > 1.2) { tx = Math.sign(a.x) * 5.4; tz = a.z; }
  const wx = tx - player.x, wz = tz - player.z, wdist = Math.hypot(wx, wz) || 1;
  const want = Math.atan2(-wx, -wz);
  let diff = want - player.yaw; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  player.yaw += diff * Math.min(1, dt * 8);
  player.pitch += (-0.05 - player.pitch) * Math.min(1, dt * 3);
  const sp = (touch.sprint ? 6.2 : 4.2) * dt * action.speedMul();
  const mx = (wx / wdist) * sp, mz = (wz / wdist) * sp;
  const ox = player.x, oz = player.z;
  if (d.canStand(player.x + mx, player.z)) player.x += mx;
  if (d.canStand(player.x, player.z + mz)) player.z += mz;
  a.stuck = Math.hypot(player.x - ox, player.z - oz) < sp * 0.2 ? (a.stuck || 0) + dt : 0;
  if (a.stuck > 0.7) { autoWalk = null; return false; }
  player.bob += dt * 8;
  return true;
}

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

let stepT = 0;
function movePlayer(dt) {
  const d = game.dungeon;
  if (autoWalk && stepAutoWalk(dt)) { stepT += dt; if (stepT > 0.4) { stepT = 0; audio.play('step'); } return; }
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
    const speed = (keys.has('ShiftLeft') || keys.has('ShiftRight') || touch.sprint ? 6.2 : 3.6) * dt * Math.min(1, len) * action.speedMul();
    const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
    const dx = ((-sin * f + cos * s) / len) * speed;
    const dz = ((-cos * f - sin * s) / len) * speed;
    if (d.canStand(player.x + dx, player.z)) player.x += dx;
    if (d.canStand(player.x, player.z + dz)) player.z += dz;
    player.bob += dt * (keys.has('ShiftLeft') || touch.sprint ? 11 : 7.5);
    stepT += dt;
    if (stepT > (keys.has('ShiftLeft') || touch.sprint ? 0.27 : 0.42)) { stepT = 0; audio.play('step'); }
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
    const nt = lobby.nearest(), pr = $('prompt');
    if (nt && !learn.isOpen()) {
      const label = nt.type === 'book' ? `Read <b>${nt.lesson.title}</b>` : 'Read the <b>rules</b>';
      const html = `<kbd>${isTouch ? 'TAP' : 'E'}</kbd>${label}`;
      if (pr.innerHTML !== html) pr.innerHTML = html;
      pr.classList.remove('hidden');
    } else pr.classList.add('hidden');
    if (!window.__noRender) composer.render();
    return;
  }

  if (game.mode === 'bonus') {
    bonus.update(dt, t);
    if (!window.__noRender) composer.render();
    return;
  }

  const d = game.dungeon;
  if (!d) return;

  if (game.mode === 'play') {
    movePlayer(dt);
    action.update(dt, t, player, camera);
    updateBuffs(false);
    updateTarget();
    audio.setIntensity(player.z < -36 ? 1 : 0);
    if (Math.floor(t * 4) !== Math.floor((t - dt) * 4)) updateHud();
  } else if (game.mode === 'menu') {
    player.yaw = Math.sin(t * 0.15) * 0.35;
    player.pitch = -0.02;
    player.z = SPAWN.z - 2 - ((t * 0.6) % 14);
    player.x = Math.sin(t * 0.2) * 1.2;
    $('prompt').classList.add('hidden');
  }

  const bobY = Math.sin(player.bob) * 0.045;
  const sh = reduceMotion() ? 0 : d.state.shake;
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

setDungeon(randomSeed(), 5);
loadLevel(0);
audio.setTheme('menu');
frame();

// ── sound: unlock on first gesture, click blips, floating mute button ──
const sndBtn = $('snd');
const syncSnd = () => { sndBtn.textContent = audio.label(); sndBtn.dataset.level = audio.level; };
syncSnd();
audio.onChange(syncSnd);
sndBtn.addEventListener('click', (e) => { e.stopPropagation(); audio.unlock(); audio.cycle(); audio.play('click'); });
['pointerdown', 'keydown'].forEach((ev) => addEventListener(ev, () => audio.unlock(), { capture: true }));
document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('button') && e.target.id !== 'snd') audio.play('click'); }, true);

window.__dd = { startBonus, rollDown, descend, learn, bonus, action, camera, game, player, get LEVELS() { return game.levels; }, setDungeon, randomSeed, audio, editor, runner, slayMonster, startGame, net, lobby, ui, profile, acct };