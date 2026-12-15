// The waiting room: a cosy guild hall where players walk around (third person) and see each other.
import * as THREE from 'three';
import { makeSurface, makeGlowTexture } from './textures.js';
import { signTexture, swirlTexture } from './dungeon.js';
import { LESSONS } from './lessons.js';

export const LOBBY = { x0: -13, x1: 13, z0: -10, z1: 10, h: 7.5 };
const rand = (a, b) => a + Math.random() * (b - a);

function planeUV(w, h, tile) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / tile, (uv.getY(i) * h) / tile);
  return g;
}

function emblemTexture(color) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = color; g.fillRect(0, 0, 128, 256);
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0, 10, 256); g.fillRect(118, 0, 10, 256);
  g.strokeStyle = '#ffd98a'; g.lineWidth = 5; g.strokeRect(14, 14, 100, 228);
  g.fillStyle = '#ffd98a'; g.font = 'bold 44px Consolas, monospace'; g.textAlign = 'center';
  g.fillText('{ }', 64, 120); g.font = 'bold 20px Consolas, monospace'; g.fillText('BUG', 64, 170); g.fillText('DELVE', 64, 196);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function rulesTexture() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#e8d3a0'; g.fillRect(0, 0, 1024, 512);
  g.strokeStyle = '#6a4a22'; g.lineWidth = 10; g.strokeRect(10, 10, 1004, 492);
  g.fillStyle = '#5a1f1f'; g.font = 'bold 64px Georgia, serif'; g.textAlign = 'center';
  g.fillText('HOW TO PLAY', 512, 96);
  g.fillStyle = '#3a2a14'; g.font = '36px Georgia, serif'; g.textAlign = 'left';
  ['1. Every monster is broken Python.', '2. Fix the code. Pass the tests.', '3. Squash 3 bugs, open the boss gate.', '4. Slay the boss, take the portal.', '5. First to the bottom wins.'].forEach((s, i) => g.fillText(s, 70, 170 + i * 56));
  g.fillStyle = '#5a1f1f'; g.font = 'bold 34px Georgia, serif'; g.textAlign = 'center';
  g.fillText('click me for the full rules  ·  read the books to learn Python', 512, 478);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function rugTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const rings = ['#6a1f1f', '#d9a441', '#6a1f1f', '#2a2a5a', '#d9a441', '#7a2a2a'];
  rings.forEach((col, i) => {
    g.fillStyle = col;
    g.beginPath(); g.arc(128, 128, 128 - i * 20, 0, Math.PI * 2); g.fill();
  });
  g.strokeStyle = '#ffe9a8'; g.lineWidth = 3;
  for (let a = 0; a < 12; a++) {
    g.beginPath(); g.moveTo(128, 128);
    g.lineTo(128 + Math.cos((a * Math.PI) / 6) * 60, 128 + Math.sin((a * Math.PI) / 6) * 60); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A little cloaked adventurer. Faces +Z. */
export function makeAvatar(hex) {
  const g = new THREE.Group();
  const cloak = new THREE.MeshStandardMaterial({ color: new THREE.Color(hex), roughness: 0.75 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a1c14, roughness: 0.8 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xf0c9a0, roughness: 0.6 });
  const hair = new THREE.MeshStandardMaterial({ color: 0x3a2412, roughness: 0.8 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  add(new THREE.CylinderGeometry(0.24, 0.42, 0.95, 16), cloak, 0, 0.95, 0);
  const sh = add(new THREE.SphereGeometry(0.3, 16, 12), cloak, 0, 1.42, 0); sh.scale.set(1.1, 0.55, 0.8);
  add(new THREE.CylinderGeometry(0.2, 0.2, 0.18, 12), dark, 0, 0.98, 0).scale.set(1.15, 1, 0.9);
  add(new THREE.SphereGeometry(0.22, 18, 14), skin, 0, 1.68, 0);
  const h = add(new THREE.SphereGeometry(0.235, 18, 14), hair, 0, 1.73, -0.03); h.scale.set(1, 0.75, 1.02);
  const e = new THREE.SphereGeometry(0.03, 8, 6);
  add(e, dark, 0.08, 1.68, 0.2); add(e, dark, -0.08, 1.68, 0.2);
  const armGeo = new THREE.CapsuleGeometry(0.07, 0.4, 4, 8);
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group();
    a.position.set(s * 0.36, 1.38, 0);
    const m = new THREE.Mesh(armGeo, cloak); m.position.y = -0.26; m.castShadow = true;
    a.add(m); g.add(a);
    return a;
  });
  const legGeo = new THREE.CapsuleGeometry(0.09, 0.3, 4, 8);
  const legs = [-1, 1].map((s) => {
    const l = new THREE.Group();
    l.position.set(s * 0.14, 0.42, 0);
    const m = new THREE.Mesh(legGeo, dark); m.position.y = -0.14; m.castShadow = true;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.1, 0.26), dark); boot.position.set(0, -0.3, 0.05);
    l.add(m, boot); g.add(l);
    return l;
  });
  // little lantern in the right hand
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd080, toneMapped: false }));
  lamp.position.set(0.42, 0.88, 0.18); g.add(lamp);
  let phase = 0;
  return {
    group: g,
    update(dt, moving) {
      phase += dt * (moving ? 9 : 0);
      const s = moving ? Math.sin(phase) : 0;
      legs[0].rotation.x = s * 0.7; legs[1].rotation.x = -s * 0.7;
      arms[0].rotation.x = -s * 0.6; arms[1].rotation.x = s * 0.6;
      g.position.y = moving ? Math.abs(Math.sin(phase)) * 0.06 : 0;
      lamp.position.y = 0.88 + Math.sin(phase * 0.5) * 0.01;
    },
  };
}

function buildHall(renderer) {
  const root = new THREE.Group();
  const wall = makeSurface({ kind: 'brick', base: [150, 134, 112], seed: 101, cols: 4, rows: 8, renderer });
  const floor = makeSurface({ kind: 'brick', base: [124, 86, 56], seed: 102, cols: 2, rows: 14, bump: 1.6, renderer });
  const ceil = makeSurface({ kind: 'rock', base: [78, 56, 38], seed: 103, bump: 3, renderer });
  const mat = (t) => new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughness: 0.9, normalScale: new THREE.Vector2(1.1, 1.1) });
  const wallMat = mat(wall), floorMat = mat(floor), ceilMat = mat(ceil);
  const wood = new THREE.MeshStandardMaterial({ color: 0x4a2f1a, roughness: 0.8 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.45, metalness: 0.8 });
  const L = LOBBY, W = L.x1 - L.x0, D = L.z1 - L.z0;
  const plane = (w, h, m, x, y, z, rx, ry) => {
    const p = new THREE.Mesh(planeUV(w, h, 4), m);
    p.position.set(x, y, z); p.rotation.set(rx, ry, 0); p.receiveShadow = true; root.add(p); return p;
  };
  plane(W, D, floorMat, 0, 0, 0, -Math.PI / 2, 0);
  plane(W, D, ceilMat, 0, L.h, 0, Math.PI / 2, 0);
  plane(D, L.h, wallMat, L.x0, L.h / 2, 0, 0, Math.PI / 2);
  plane(D, L.h, wallMat, L.x1, L.h / 2, 0, 0, -Math.PI / 2);
  plane(W, L.h, wallMat, 0, L.h / 2, L.z1, 0, Math.PI);
  plane(W, L.h, wallMat, 0, L.h / 2, L.z0, 0, 0);

  const obstacles = [];
  const lights = [];
  // ceiling beams + corner pillars
  for (let x = -10; x <= 10; x += 5) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, D), wood);
    b.position.set(x, L.h - 0.25, 0); root.add(b);
  }
  [[-12.4, -9.4], [12.4, -9.4], [-12.4, 9.4], [12.4, 9.4]].forEach(([x, z]) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, L.h, 14), wallMat);
    p.position.set(x, L.h / 2, z); p.castShadow = true; root.add(p);
  });

  // dungeon gate arch on the north wall
  const gate = new THREE.Group();
  gate.position.set(0, 0, L.z0 + 0.3);
  [-2.6, 2.6].forEach((x) => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.9, 5.2, 0.8), wallMat); p.position.set(x, 2.6, 0); p.castShadow = true; gate.add(p); });
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.9, 0.8), wallMat); lintel.position.set(0, 5.4, 0); gate.add(lintel);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(2.1, 48), new THREE.MeshBasicMaterial({ map: swirlTexture(0xffa24a), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  disc.position.set(0, 2.6, 0.05); disc.scale.set(0.95, 1.25, 1);
  gate.add(disc);
  const pl = new THREE.PointLight(0xffa24a, 35, 14, 1.5); pl.position.set(0, 2.6, 1.5); gate.add(pl);
  root.add(gate);
  const signMat = new THREE.MeshBasicMaterial({ map: signTexture('...', '#ffb35c'), toneMapped: false });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.3), signMat);
  sign.position.set(0, 6.5, L.z0 + 0.75); root.add(sign);

  // rug + crystal
  const rug = new THREE.Mesh(new THREE.CircleGeometry(4.2, 64), new THREE.MeshStandardMaterial({ map: rugTexture(), roughness: 1 }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.02, 1.5); rug.receiveShadow = true; root.add(rug);
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), new THREE.MeshStandardMaterial({ color: 0x101010, emissive: 0xffa24a, emissiveIntensity: 2.2, roughness: 0.2 }));
  crystal.position.set(0, 1.8, 1.5); crystal.scale.y = 1.5; root.add(crystal);
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.55, 0.9, 12), wallMat); ped.position.set(0, 0.45, 1.5); ped.castShadow = true; root.add(ped);
  obstacles.push({ x: 0, z: 1.5, r: 0.8 });

  // tables with stools
  const tableSpots = [[-8, -3], [8, -3], [-8, 4], [8, 4]];
  tableSpots.forEach(([x, z]) => {
    const top = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.12, 24), wood); top.position.set(x, 1.0, z); top.castShadow = top.receiveShadow = true;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.25, 1.0, 10), wood); leg.position.set(x, 0.5, z);
    root.add(top, leg);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.22, 0.55, 10), wood);
      st.position.set(x + Math.cos(a) * 1.6, 0.28, z + Math.sin(a) * 1.6); st.castShadow = true; root.add(st);
    }
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.2, 10), new THREE.MeshStandardMaterial({ color: 0xb08a4a, metalness: 0.6, roughness: 0.4 }));
    cup.position.set(x + 0.3, 1.16, z + 0.1); root.add(cup);
    obstacles.push({ x, z, r: 1.35 });
  });

  // ── library: bookshelves along the west wall; every titled book is a clickable Python lesson ──
  const pickables = [];
  const lessonBooks = [];
  for (let i = 0; i < 3; i++) {
    const z = -6 + i * 4.6;
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.8, 4.2, 3.2), wood); shelf.position.set(L.x0 + 0.5, 2.1, z); shelf.castShadow = true; root.add(shelf);
    for (let r = 0; r < 4; r++) for (let b = 0; b < 12; b++) {
      const h = rand(0.35, 0.65);
      const book = new THREE.Mesh(new THREE.BoxGeometry(0.5, h, 0.18), new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(Math.random(), 0.5, 0.35), roughness: 0.7 }));
      book.position.set(L.x0 + 0.95, 0.5 + r * 1.0 + h / 2, z - 1.4 + b * 0.25); root.add(book);
    }
    obstacles.push({ x: L.x0 + 0.9, z, r: 1.7 });
  }
  LESSONS.forEach((lesson, idx) => {
    const shelf = idx % 3, k = Math.floor(idx / 3);
    const r = 1 + (k % 3), slot = 1 + 3 * Math.floor(k / 3);
    const z = -6 + shelf * 4.6 - 1.4 + slot * 0.25;
    const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(lesson.color), roughness: 0.55, emissive: new THREE.Color(lesson.color), emissiveIntensity: 0.12 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xe8c872, roughness: 0.4, metalness: 0.6 });
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.78, 0.46), mat);
    const band1 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.47), gold); band1.position.y = 0.2;
    const band2 = band1.clone(); band2.position.y = -0.2;
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), gold); dot.position.set(0.29, 0.0, 0);
    g.add(body, band1, band2, dot);
    g.position.set(L.x0 + 1.0, 0.5 + r * 1.0 + 0.39, z + 0.1);
    root.add(g);
    body.userData.pick = { type: 'book', lesson };
    pickables.push(body);
    lessonBooks.push({ lesson, mat, g, baseX: g.position.x, body, pos: g.position, hot: 0 });
  });

  // ── "How to play" board on the east wall ──
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.15, 3.4, 6.4), wood); board.position.set(L.x1 - 0.2, 2.5, 0); root.add(board);
  const rules = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), new THREE.MeshStandardMaterial({ map: rulesTexture(), roughness: 0.9, emissive: 0x332211, emissiveIntensity: 0.25 }));
  rules.rotation.y = -Math.PI / 2; rules.position.set(L.x1 - 0.3, 2.5, 0); root.add(rules);
  rules.userData.pick = { type: 'rules' };
  pickables.push(rules);
  obstacles.push({ x: L.x1 - 1, z: 0, r: 0.2 });
  // banners
  [['#7a1f1f', -6, L.z1 - 0.06, Math.PI], ['#1f3a7a', 6, L.z1 - 0.06, Math.PI], ['#1f6a3a', -7, L.z0 + 0.06, 0], ['#6a1f6a', 7, L.z0 + 0.06, 0]].forEach(([c, x, z, ry]) => {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 3), new THREE.MeshStandardMaterial({ map: emblemTexture(c), roughness: 0.9, side: THREE.DoubleSide }));
    b.position.set(x, 4.4, z); b.rotation.y = ry; root.add(b);
  });

  // lanterns hanging from the beams
  const flare = makeGlowTexture('rgba(255,210,140,1)', 'rgba(255,120,30,0)');
  const lanternPos = [[-7, 5], [7, 5], [-7, -5], [7, -5], [0, 6], [0, -3]];
  const flick = [];
  lanternPos.forEach(([x, z]) => {
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.6, 6), iron); chain.position.set(x, L.h - 0.8, z);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffe0a0, toneMapped: false })); lamp.position.set(x, L.h - 1.7, z);
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: flare, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9 })); spr.scale.set(2.2, 2.2, 1); spr.position.copy(lamp.position);
    const light = new THREE.PointLight(0xffc880, 38, 18, 1.5); light.position.set(x, L.h - 1.8, z);
    root.add(chain, lamp, spr, light);
    lights.push(light); flick.push({ light, spr, base: 38, phase: Math.random() * 9 });
  });

  // dust
  const N = 260, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) pos.set([rand(L.x0, L.x1), rand(0.3, 7), rand(L.z0, L.z1)], i * 3);
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ size: 0.05, color: 0xffd9a0, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  dust.frustumCulled = false; root.add(dust);

  return {
    root, obstacles, pickables, lessonBooks,
    setSign(name, floors) {
      signMat.map.dispose();
      signMat.map = signTexture(`${name.toUpperCase().slice(0, 20)}  ·  ${floors} FLOORS`.slice(0, 30), '#ffb35c');
      signMat.needsUpdate = true;
    },
    tick(t, dt) {
      flick.forEach((f) => {
        const n = Math.sin(t * 7 + f.phase) * 0.06 + Math.sin(t * 19 + f.phase * 2) * 0.04;
        f.light.intensity = f.base * (1 + n); f.spr.material.opacity = 0.8 + n;
      });
      lessonBooks.forEach((b) => { const want = b.hot > 0 ? 1 : 0; b.hotV = (b.hotV || 0) + (want - (b.hotV || 0)) * Math.min(1, dt * 10); b.pos.x = b.baseX + b.hotV * 0.18; b.mat.emissiveIntensity = 0.12 + b.hotV * 0.8; b.g.rotation.z = Math.sin(t * 3 + b.baseX) * 0.02 * b.hotV; b.hot = 0; });
      crystal.rotation.y = t * 0.8; crystal.position.y = 1.8 + Math.sin(t * 1.5) * 0.12;
      disc.rotation.z -= dt * 0.6;
      const p = dg.attributes.position;
      for (let i = 0; i < N; i++) {
        p.array[i * 3 + 1] += Math.sin(t * 0.4 + i) * 0.08 * dt;
        p.array[i * 3] += Math.cos(t * 0.3 + i * 1.3) * 0.06 * dt;
      }
      p.needsUpdate = true;
    },
  };
}

export class Lobby {
  constructor({ scene, camera, renderer, net, plates, hemi, lantern }) {
    Object.assign(this, { scene, camera, renderer, net, platesEl: plates, hemi, lantern });
    this.hall = null;
    this.players = new Map();
    this.active = false;
    this.me = null;
    this.sendT = 0;
    this.lastSent = '';
    this.t = 0;
    this.near = null;
    this.bookEls = null;
    this.ray = new THREE.Raycaster();
  }

  /** Nearest clickable thing (book / rules board) to the avatar, for the E / TAP prompt. */
  nearest() { return this.near; }

  /** Raycast a screen point (pixels). Returns { type:'book', lesson } | { type:'rules' } | null. */
  pick(x, y) {
    if (!this.hall) return null;
    this.ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1), this.camera);
    const h = this.ray.intersectObjects(this.hall.pickables, false)[0];
    return h ? h.object.userData.pick : null;
  }

  _buildBookPlates() {
    if (this.bookEls) return;
    this.bookEls = this.hall.lessonBooks.map((b) => { const el = document.createElement('div'); el.className = 'plate booktag'; el.textContent = b.lesson.title; el.style.display = 'none'; this.platesEl.appendChild(el); return el; });
  }

  enter(room, players, youId) {
    if (!this.hall) this.hall = buildHall(this.renderer);
    this.scene.add(this.hall.root);
    this.scene.background = new THREE.Color(0x120c08);
    this.scene.fog = new THREE.FogExp2(0x120c08, 0.012);
    this.hemi.color.set(0x8a6a48); this.hemi.groundColor.set(0x2a1c10); this.hemi.intensity = 1.5;
    this.lantern.intensity = 0;
    this.youId = youId;
    this.room = room;
    this.hall.setSign(room.name, room.floors);
    this._buildBookPlates();
    players.forEach((p) => this.addPlayer(p));
    this.active = true;
    const me = this.players.get(youId);
    this.me = me;
    this.yaw = Math.PI; this.pitch = 0.25; // camera starts behind the player looking north (-z)
    this.yaw = 0;
  }

  exit() {
    this.active = false;
    if (this.hall) this.scene.remove(this.hall.root);
    this.players.forEach((p) => { this.scene.remove(p.avatar.group); p.el.remove(); });
    this.players.clear();
    this.me = null;
    this.near = null;
    if (this.bookEls) this.bookEls.forEach((e) => (e.style.display = 'none'));
    this.hemi.intensity = 1.4;
  }

  setRoom(room) { this.room = room; }

  addPlayer(p) {
    if (this.players.has(p.id)) return;
    const avatar = makeAvatar(p.color);
    avatar.group.position.set(p.x, 0, p.z);
    avatar.group.rotation.y = p.yaw;
    this.scene.add(avatar.group);
    const el = document.createElement('div');
    el.className = 'plate avatar' + (p.id === this.youId ? ' me' : '');
    el.innerHTML = '<div class="bubble"></div><div class="nm"></div>';
    el.querySelector('.nm').textContent = p.name;
    this.platesEl.appendChild(el);
    this.players.set(p.id, { id: p.id, name: p.name, color: p.color, avatar, el, x: p.x, z: p.z, yaw: p.yaw, tx: p.x, tz: p.z, tyaw: p.yaw, moving: false, bubbleT: 0, away: false });
    if (p.away) this.setAway(p.id, true);
  }

  /** A player lost their connection: their avatar stays (their seat is held) but is shown as away. */
  setAway(id, away) {
    const p = this.players.get(id);
    if (!p) return;
    p.away = away;
    p.el.classList.toggle('away', away);
    p.el.querySelector('.nm').textContent = p.name + (away ? ' (away)' : '');
    p.avatar.group.traverse((o) => { if (o.material && !o.material.isSpriteMaterial && o.material.color && o.isMesh) { o.material.transparent = away; o.material.opacity = away ? 0.45 : 1; } });
  }

  removePlayer(id) {
    const p = this.players.get(id);
    if (!p) return;
    this.scene.remove(p.avatar.group);
    p.el.remove();
    this.players.delete(id);
  }

  applyPos(list) {
    for (const [id, x, z, yaw, moving] of list) {
      if (id === this.youId) continue;
      const p = this.players.get(id);
      if (p) { p.tx = x; p.tz = z; p.tyaw = yaw; p.moving = !!moving; }
    }
  }

  say(id, text) {
    const p = this.players.get(id);
    if (!p) return;
    p.el.querySelector('.bubble').textContent = text;
    p.bubbleT = 6;
  }

  canStand(x, z) {
    const L = LOBBY;
    if (x < L.x0 + 0.8 || x > L.x1 - 0.8 || z < L.z0 + 1.2 || z > L.z1 - 0.8) return false;
    return !this.hall.obstacles.some((o) => Math.hypot(x - o.x, z - o.z) < o.r + 0.35);
  }

  /** input: { f, s, sprint, yaw, pitch } */
  update(dt, t, input) {
    this.t = t;
    this.hall.tick(t, dt);
    const me = this.me;
    if (me) {
      let { f, s } = input;
      const moving = !!(f || s);
      if (moving) {
        const sin = Math.sin(input.yaw), cos = Math.cos(input.yaw);
        const len = Math.hypot(f, s);
        const sp = (input.sprint ? 6 : 3.6) * dt * Math.min(1, len);
        const dx = ((-sin * f + cos * s) / len) * sp, dz = ((-cos * f - sin * s) / len) * sp;
        if (this.canStand(me.x + dx, me.z)) me.x += dx;
        if (this.canStand(me.x, me.z + dz)) me.z += dz;
        me.tyaw = Math.atan2(dx, dz);
      }
      me.moving = moving;
      let d = me.tyaw - me.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      me.yaw += d * Math.min(1, dt * 12);
      this.sendT += dt;
      if (this.sendT > 0.1) {
        this.sendT = 0;
        const key = `${me.x.toFixed(2)},${me.z.toFixed(2)},${me.yaw.toFixed(2)},${moving ? 1 : 0}`;
        if (key !== this.lastSent) { this.lastSent = key; this.net.send('move', { x: me.x, z: me.z, yaw: me.yaw, moving }); }
      }
    }
    for (const p of this.players.values()) {
      if (p !== me) {
        const k = Math.min(1, dt * 10);
        const ox = p.x, oz = p.z;
        p.x += (p.tx - p.x) * k; p.z += (p.tz - p.z) * k;
        let d = p.tyaw - p.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
        p.yaw += d * Math.min(1, dt * 10);
        p.moving = p.moving || Math.hypot(p.x - ox, p.z - oz) / Math.max(dt, 1e-3) > 0.5;
        if (Math.hypot(p.tx - p.x, p.tz - p.z) < 0.02) p.moving = false;
      }
      p.avatar.group.position.x = p.x; p.avatar.group.position.z = p.z;
      p.avatar.group.rotation.y = p.yaw;
      p.avatar.update(dt, p.moving);
      if (p.bubbleT > 0) { p.bubbleT -= dt; if (p.bubbleT <= 0) p.el.querySelector('.bubble').textContent = ''; }
    }
    // third-person camera
    if (me) {
      const tgt = new THREE.Vector3(me.x, 1.55, me.z);
      const cp = Math.cos(input.pitch);
      const dir = new THREE.Vector3(-Math.sin(input.yaw) * cp, Math.sin(input.pitch), -Math.cos(input.yaw) * cp);
      const pos = tgt.clone().addScaledVector(dir, this.camera.aspect < 1 ? -8 : -5.6);
      pos.x = Math.max(LOBBY.x0 + 0.4, Math.min(LOBBY.x1 - 0.4, pos.x));
      pos.z = Math.max(LOBBY.z0 + 0.4, Math.min(LOBBY.z1 - 0.4, pos.z));
      pos.y = Math.max(0.5, Math.min(LOBBY.h - 0.5, pos.y));
      this.camera.position.lerp(pos, Math.min(1, dt * 14));
      this.camera.lookAt(tgt);
    }
    // books: titles float above the shelves, the closest one lights up and becomes the E/TAP target
    if (me && this.bookEls) {
      const bx = LOBBY.x0 + 1, books = this.hall.lessonBooks;
      let best = null, bd = 4.6;
      const ranked = books.map((b, i) => ({ b, i, d: Math.hypot(me.x - bx, me.z - b.pos.z) + Math.abs(b.pos.y - 2.4) * 0.15 })).sort((p, q) => p.d - q.d);
      const v2 = new THREE.Vector3();
      const hw2 = innerWidth / 2, hh2 = innerHeight / 2;
      this.bookEls.forEach((e) => (e.style.display = 'none'));
      ranked.slice(0, 4).forEach(({ b, i, d }, k) => {
        if (d < bd) { bd = d; best = { type: 'book', lesson: b.lesson }; }
        v2.set(b.pos.x, b.pos.y + 0.55, b.pos.z).project(this.camera);
        if (v2.z > 1 || v2.z < -1 || d > 8) return;
        const el = this.bookEls[i];
        el.style.display = ''; el.style.left = `${v2.x * hw2 + hw2}px`; el.style.top = `${-v2.y * hh2 + hh2 - (k % 2) * 26}px`; el.style.opacity = Math.max(0.35, 1 - d / 9);
        el.classList.toggle('hot', best && best.lesson === b.lesson);
      });
      const rd = Math.hypot(me.x - (LOBBY.x1 - 1.6), me.z);
      if (rd < 4.2 && rd < bd) best = { type: 'rules' };
      if (best && best.type === 'book') ranked.find((r) => r.b.lesson === best.lesson).b.hot = 1;
      this.near = best;
    }
    // nameplates
    const v = new THREE.Vector3();
    const hw = innerWidth / 2, hh = innerHeight / 2;
    for (const p of this.players.values()) {
      v.set(p.x, 2.3, p.z).project(this.camera);
      if (v.z > 1 || v.z < -1) { p.el.style.display = 'none'; continue; }
      p.el.style.display = '';
      p.el.style.left = `${v.x * hw + hw}px`; p.el.style.top = `${-v.y * hh + hh}px`;
    }
  }
}