// Builds one dungeon level (hall -> gate -> boss chamber -> portal) as a Three.js scene graph.
import * as THREE from 'three';
import { makeSurface, makeGlowTexture, makeParchment } from './textures.js';
import { buildMonster } from './monsters.js';

export const HALL = { x0: -6, x1: 6, z0: -34, z1: 8, h: 6.5 };
export const TUNNEL = { x0: -2.5, x1: 2.5, z0: -38, z1: -34, h: 4.6 };
export const ROOM = { x0: -11, x1: 11, z0: -64, z1: -38, h: 10 };
export const SPAWN = { x: 0, z: 5.5 };
export const PORTAL_POS = { x: 0, z: -59 };
export const ALCOVE = { half: 2, depth: 4, h: 4.2 };

// a torn cloth banner in the floor's accent colour
function bannerTexture(accent) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  const col = new THREE.Color(accent).multiplyScalar(0.45);
  g.fillStyle = `#${col.getHexString()}`;
  g.beginPath();
  g.moveTo(8, 0); g.lineTo(120, 0); g.lineTo(120, 232); g.lineTo(92, 214); g.lineTo(64, 252); g.lineTo(36, 214); g.lineTo(8, 232);
  g.closePath(); g.fill();
  for (let x = 8; x < 120; x += 14) { g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(x, 0, 6, 232); }
  g.strokeStyle = 'rgba(232,200,130,0.7)'; g.lineWidth = 4; g.strokeRect(18, 14, 92, 188);
  g.fillStyle = 'rgba(232,200,130,0.85)'; g.font = 'bold 54px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('{ }', 64, 108);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const rand = (a, b) => a + Math.random() * (b - a);

function planeUV(w, h, tile) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / tile, (uv.getY(i) * h) / tile);
  return g;
}

class Particles {
  constructor(max = 400) {
    this.max = max;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max).fill(1);
    this.next = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    const m = new THREE.PointsMaterial({
      size: 0.28, map: makeGlowTexture(), vertexColors: true, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
    });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
    for (let i = 0; i < max; i++) this.pos[i * 3 + 1] = -100;
  }
  burst(x, y, z, color, count = 60, speed = 3) {
    if (document.body.classList.contains('reduce-motion')) { count = Math.min(count, 8); speed *= 0.4; }
    const c = new THREE.Color(color);
    for (let n = 0; n < count; n++) {
      const i = this.next++ % this.max;
      this.pos.set([x + rand(-0.3, 0.3), y + rand(-0.2, 0.4), z + rand(-0.3, 0.3)], i * 3);
      const a = Math.random() * Math.PI * 2, u = rand(-0.2, 1), s = rand(0.3, 1) * speed;
      this.vel.set([Math.cos(a) * s * (1 - u * 0.4), 1.5 + u * s, Math.sin(a) * s * (1 - u * 0.4)], i * 3);
      this.col.set([c.r * 1.5, c.g * 1.5, c.b * 1.5], i * 3);
      this.life[i] = this.maxLife[i] = rand(0.7, 1.6);
    }
  }
  update(dt) {
    const reduce = document.body.classList.contains('reduce-motion');
    if (reduce) dt *= 0.35;
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      const k = Math.max(0, this.life[i] / this.maxLife[i]);
      this.vel[i * 3 + 1] -= 3.5 * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      if (reduce && this.life[i] > 0.2) this.life[i] -= dt * 2;
      if (this.life[i] <= 0) this.pos[i * 3 + 1] = -100;
      this.col[i * 3] *= 0.5 + k * 0.5; this.col[i * 3 + 1] *= 0.5 + k * 0.5; this.col[i * 3 + 2] *= 0.5 + k * 0.5;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
}

const textureCache = new Map();
function getTextures(level, renderer) {
  const th = level.theme;
  const key = `${level.id}:${level.texSeed || 0}:${th.wall}:${th.floor}`;
  if (textureCache.has(key)) return textureCache.get(key);
  const seed = level.texSeed || level.id * 11;
  const t = {
    wall: makeSurface({ kind: 'brick', base: th.wall, seed, cols: 4, rows: 8, renderer }),
    floor: makeSurface({ kind: 'flag', base: th.floor, seed: seed + 1, cols: 3, rows: 3, bump: 3, renderer }),
    ceil: makeSurface({ kind: 'rock', base: th.wall.map((v) => v * 0.55), seed: seed + 2, bump: 4, renderer }),
  };
  textureCache.set(key, t);
  return t;
}

function stdMat(tex, tile, repeat) {
  const map = tex.map.clone(), normalMap = tex.normalMap.clone();
  [map, normalMap].forEach((t) => { t.repeat.set(repeat, repeat); t.needsUpdate = true; });
  return new THREE.MeshStandardMaterial({ map, normalMap, roughness: 0.93, metalness: 0.02, normalScale: new THREE.Vector2(1.3, 1.3) });
}

export function signTexture(text, color = '#ff5050') {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#0a0a0a'; g.fillRect(0, 0, 512, 128);
  g.strokeStyle = color; g.lineWidth = 6; g.strokeRect(6, 6, 500, 116);
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  let fs = 60;
  for (; fs > 18; fs -= 2) { g.font = `bold ${fs}px Consolas, monospace`; if (g.measureText(text).width <= 470) break; }
  g.fillText(text, 256, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function swirlTexture(color) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const col = new THREE.Color(color);
  const css = (a) => `rgba(${col.r * 255 | 0},${col.g * 255 | 0},${col.b * 255 | 0},${a})`;
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.35, css(0.85)); grad.addColorStop(1, css(0));
  g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
  g.lineWidth = 5;
  for (let arm = 0; arm < 4; arm++) {
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.beginPath();
    for (let a = 0; a < 7; a += 0.05) {
      const r = a * 17, ang = a + arm * Math.PI / 2;
      g.lineTo(128 + Math.cos(ang) * r, 128 + Math.sin(ang) * r);
    }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function clearTextureCache() {
  textureCache.forEach((t) => Object.values(t).forEach((s) => { s.map.dispose(); s.normalMap.dispose(); }));
  textureCache.clear();
}

export function buildLevel(level, renderer) {
  const th = level.theme;
  const root = new THREE.Group();
  const tex = getTextures(level, renderer);
  const wallMat = stdMat(tex.wall, 4, 1);
  const floorMat = stdMat(tex.floor, 4, 1);
  const ceilMat = stdMat(tex.ceil, 4, 1);
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.45, metalness: 0.85 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x3a2412, roughness: 0.85, metalness: 0.0 });
  const flameTex = makeGlowTexture('rgba(255,200,120,1)', 'rgba(255,90,0,0)');
  const lights = [];
  const flickers = [];

  const addPlane = (w, h, mat, x, y, z, rx, ry, tile = 4) => {
    const m = new THREE.Mesh(planeUV(w, h, tile), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    m.receiveShadow = true;
    root.add(m);
    return m;
  };

  // ── Hall ──
  const hl = HALL.z1 - HALL.z0, hz = (HALL.z0 + HALL.z1) / 2, hw = HALL.x1 - HALL.x0;
  addPlane(hw, hl, floorMat, 0, 0, hz, -Math.PI / 2, 0);
  addPlane(hw, hl, ceilMat, 0, HALL.h, hz, Math.PI / 2, 0);
  // side walls are built in segments so chambers can open off the hall
  const alcoves = level.layout?.alcoves || [];
  const trimMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(...th.wall.map((v) => (v / 255) * 0.75)), roughness: 0.9, flatShading: true });
  const addBox = (w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    root.add(m);
    return m;
  };
  for (const s of [-1, 1]) {
    const x = s < 0 ? HALL.x0 : HALL.x1, ry = s < 0 ? Math.PI / 2 : -Math.PI / 2;
    const run = (a, b) => {
      if (b - a < 0.05) return;
      addPlane(b - a, HALL.h, wallMat, x, HALL.h / 2, (a + b) / 2, 0, ry);
      addBox(0.3, 0.45, b - a, trimMat, x - s * 0.1, 0.22, (a + b) / 2);       // plinth
      addBox(0.34, 0.3, b - a, trimMat, x - s * 0.1, HALL.h - 0.9, (a + b) / 2); // cornice
    };
    let from = HALL.z0;
    for (const al of alcoves.filter((q) => q.side === s).sort((a, b) => a.z - b.z)) {
      const z0 = al.z - ALCOVE.half, z1 = al.z + ALCOVE.half, mid = s * (HALL.x1 + ALCOVE.depth / 2);
      run(from, z0);
      from = z1;
      addPlane(z1 - z0, HALL.h - ALCOVE.h, wallMat, x, ALCOVE.h + (HALL.h - ALCOVE.h) / 2, al.z, 0, ry);
      addPlane(ALCOVE.depth, z1 - z0, floorMat, mid, 0.002, al.z, -Math.PI / 2, 0);
      addPlane(ALCOVE.depth, z1 - z0, ceilMat, mid, ALCOVE.h, al.z, Math.PI / 2, 0);
      addPlane(z1 - z0, ALCOVE.h, wallMat, s * (HALL.x1 + ALCOVE.depth), ALCOVE.h / 2, al.z, 0, ry);
      addPlane(ALCOVE.depth, ALCOVE.h, wallMat, mid, ALCOVE.h / 2, z0, 0, 0);
      addPlane(ALCOVE.depth, ALCOVE.h, wallMat, mid, ALCOVE.h / 2, z1, 0, Math.PI);
      // stone archway
      [z0, z1].forEach((jz) => addBox(0.5, ALCOVE.h, 0.4, trimMat, x, ALCOVE.h / 2, jz));
      addBox(0.55, 0.45, z1 - z0 + 0.7, trimMat, x, ALCOVE.h + 0.1, al.z);
      addBox(0.62, 0.6, 0.55, trimMat, x, ALCOVE.h + 0.15, al.z); // keystone
    }
    run(from, HALL.z1);
  }
  addPlane(hw, HALL.h, wallMat, 0, HALL.h / 2, HALL.z1, 0, Math.PI);
  // archway round the boss gate
  [-2.7, 2.7].forEach((ax) => addBox(0.5, TUNNEL.h, 0.4, trimMat, ax, TUNNEL.h / 2, HALL.z0 + 0.15));
  addBox(6, 0.45, 0.45, trimMat, 0, TUNNEL.h + 0.2, HALL.z0 + 0.15);
  // end wall with doorway (opening 5 wide, 4.6 tall)
  const side = (hw - 5) / 2;
  addPlane(side, HALL.h, wallMat, -(2.5 + side / 2), HALL.h / 2, HALL.z0, 0, 0);
  addPlane(side, HALL.h, wallMat, 2.5 + side / 2, HALL.h / 2, HALL.z0, 0, 0);
  addPlane(5, HALL.h - TUNNEL.h, wallMat, 0, TUNNEL.h + (HALL.h - TUNNEL.h) / 2, HALL.z0, 0, 0);

  // ── Tunnel ──
  const tl = TUNNEL.z1 - TUNNEL.z0, tz = (TUNNEL.z0 + TUNNEL.z1) / 2;
  addPlane(5, tl, floorMat, 0, 0, tz, -Math.PI / 2, 0);
  addPlane(5, tl, ceilMat, 0, TUNNEL.h, tz, Math.PI / 2, 0);
  addPlane(tl, TUNNEL.h, wallMat, TUNNEL.x0, TUNNEL.h / 2, tz, 0, Math.PI / 2);
  addPlane(tl, TUNNEL.h, wallMat, TUNNEL.x1, TUNNEL.h / 2, tz, 0, -Math.PI / 2);

  // ── Boss room ──
  const rw = ROOM.x1 - ROOM.x0, rl = ROOM.z1 - ROOM.z0, rz = (ROOM.z0 + ROOM.z1) / 2;
  addPlane(rw, rl, floorMat, 0, 0, rz, -Math.PI / 2, 0);
  addPlane(rw, rl, ceilMat, 0, ROOM.h, rz, Math.PI / 2, 0);
  addPlane(rl, ROOM.h, wallMat, ROOM.x0, ROOM.h / 2, rz, 0, Math.PI / 2);
  addPlane(rl, ROOM.h, wallMat, ROOM.x1, ROOM.h / 2, rz, 0, -Math.PI / 2);
  addPlane(rw, ROOM.h, wallMat, 0, ROOM.h / 2, ROOM.z0, 0, 0);
  const rs = (rw - 5) / 2;
  addPlane(rs, ROOM.h, wallMat, -(2.5 + rs / 2), ROOM.h / 2, ROOM.z1, 0, Math.PI);
  addPlane(rs, ROOM.h, wallMat, 2.5 + rs / 2, ROOM.h / 2, ROOM.z1, 0, Math.PI);
  addPlane(5, ROOM.h - TUNNEL.h, wallMat, 0, TUNNEL.h + (ROOM.h - TUNNEL.h) / 2, ROOM.z1, 0, Math.PI);

  // ── Entrance door (sealed behind you) ──
  const door = new THREE.Mesh(new THREE.BoxGeometry(3.2, 4.4, 0.25), woodMat);
  door.position.set(0, 2.2, HALL.z1 - 0.13);
  door.castShadow = door.receiveShadow = true;
  root.add(door);
  [0.8, 2.2, 3.6].forEach((y) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.14, 0.3), ironMat);
    b.position.set(0, y, HALL.z1 - 0.15);
    root.add(b);
  });

  // ── glowing floor number painted on the floor where you arrive ──
  {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const g2 = c.getContext('2d');
    g2.textAlign = 'center'; g2.textBaseline = 'middle';
    const col = '#' + new THREE.Color(th.accent).getHexString();
    g2.shadowColor = col; g2.shadowBlur = 28; g2.fillStyle = col;
    g2.font = 'bold 40px "Segoe UI", sans-serif'; g2.fillText('F L O O R', 256, 52);
    g2.font = '900 150px Georgia, serif'; g2.fillText(String(level.id), 256, 160);
    g2.shadowBlur = 0; g2.strokeStyle = col; g2.lineWidth = 6; g2.strokeRect(16, 16, 480, 224);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }));
    decal.rotation.x = -Math.PI / 2; decal.position.set(0, 0.03, 1.6);
    root.add(decal);
    flickers.push({ decal: decal.material, phase: 0 });
  }

  // ── Pillars + ceiling beams ──
  const obstacles = [];
  const pillarMat = stdMat(tex.wall, 1, 1);
  pillarMat.map.repeat.set(2, 3); pillarMat.normalMap.repeat.set(2, 3);
  const addPillar = (x, z, h, r = 0.6) => {
    const g = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.05, h, 20), pillarMat);
    shaft.position.y = h / 2;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.45, r * 1.55, 0.45, 20), pillarMat);
    base.position.y = 0.22;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.5, r * 1.1, 0.5, 20), pillarMat);
    cap.position.y = h - 0.25;
    [shaft, base, cap].forEach((m) => { m.castShadow = m.receiveShadow = true; g.add(m); });
    g.position.set(x, 0, z);
    root.add(g);
    obstacles.push({ x, z, r: r * 1.5 });
  };
  (level.layout?.pillarZ || [0, -8, -16, -24, -32]).forEach((z) => { addPillar(-4.3, z, HALL.h); addPillar(4.3, z, HALL.h); });
  [-4, -12, -20, -28].forEach((z) => {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(hw, 0.55, 0.7), pillarMat);
    beam.position.set(0, HALL.h - 0.28, z);
    beam.castShadow = beam.receiveShadow = true;
    root.add(beam);
  });
  [[-8, -44], [8, -44], [-8, -58], [8, -58]].forEach(([x, z]) => addPillar(x, z, ROOM.h, 0.9));

  // ── Gate (portcullis) ──
  const gate = new THREE.Group();
  for (let i = -8; i <= 8; i++) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, TUNNEL.h + 0.3, 8), ironMat);
    bar.position.set(i * 0.29, (TUNNEL.h + 0.3) / 2, 0);
    bar.castShadow = true;
    gate.add(bar);
  }
  [0.5, 1.7, 2.9, 4.1].forEach((y) => {
    const h = new THREE.Mesh(new THREE.BoxGeometry(5, 0.12, 0.14), ironMat);
    h.position.set(0, y, 0);
    gate.add(h);
  });
  gate.position.set(0, 0, HALL.z0 + 0.35);
  root.add(gate);
  const signMat = new THREE.MeshBasicMaterial({ map: signTexture('BUGS 0/3'), toneMapped: false });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8), signMat);
  sign.position.set(0, 5.4, HALL.z0 + 0.05);
  root.add(sign);

  // ── Torches (hall + room) ──
  const addTorch = (x, y, z, rotY, intensity, dist, bowl = false) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.8, 8), ironMat);
    stem.rotation.z = 0.5; stem.position.set(0.15, -0.1, 0);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.08, 0.2, 10), ironMat);
    cup.position.set(0.3, 0.2, 0);
    g.add(stem, cup);
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, color: th.torch, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    spr.scale.set(0.9, 1.3, 1); spr.position.set(0.3, 0.55, 0);
    g.add(spr);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff0c0, toneMapped: false }));
    core.scale.y = 1.6; core.position.set(0.3, 0.42, 0);
    g.add(core);
    const wp = new THREE.Vector3(0.3, 0.55, 0).applyEuler(new THREE.Euler(0, rotY, 0)).add(g.position);
    const light = new THREE.PointLight(th.torch, intensity, dist, 1.6);
    light.position.copy(wp);
    root.add(g, light);
    lights.push(light);
    flickers.push({ light, spr, core, base: intensity, phase: Math.random() * 10 });
  };
  const hallTorches = level.layout?.torchZ || [[-1, 3], [1, -5], [-1, -13], [1, -21], [-1, -29], [1, -32]];
  hallTorches
    .filter(([s, z]) => !alcoves.some((a) => a.side === s && Math.abs(a.z - z) < ALCOVE.half + 0.6))
    .forEach(([s, z]) => addTorch(s * 5.85, 2.7, z, s < 0 ? 0 : Math.PI, 28, 15));
  alcoves.forEach((a) => addTorch(a.side * (HALL.x1 + ALCOVE.depth - 0.15), 2.5, a.z, a.side < 0 ? 0 : Math.PI, 22, 11));

  // ── Banners, barrels and hanging chains ──
  const bannerMat = new THREE.MeshStandardMaterial({ map: bannerTexture(th.accent), roughness: 1, transparent: true, side: THREE.DoubleSide });
  [[-1, -1], [1, -1], [-1, -9], [1, -17], [-1, -25], [1, -25]]
    .filter(([s, z]) => !alcoves.some((a) => a.side === s && Math.abs(a.z - z) < ALCOVE.half + 0.8))
    .forEach(([s, z]) => {
      const b = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.6), bannerMat);
      b.position.set(s * 5.9, 3.7, z);
      b.rotation.y = s < 0 ? Math.PI / 2 : -Math.PI / 2;
      root.add(b);
      addBox(0.12, 0.1, 1.6, ironMat, s * 5.88, 5.05, z);
    });
  const addBarrel = (x, z) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.32, 0.95, 14), woodMat);
    b.position.set(x, 0.475, z);
    b.castShadow = b.receiveShadow = true;
    root.add(b);
    [0.16, 0.79].forEach((y) => {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.355, 0.025, 6, 20), ironMat);
      hoop.rotation.x = Math.PI / 2; hoop.position.set(x, y, z);
      root.add(hoop);
    });
    obstacles.push({ x, z, r: 0.4 });
  };
  alcoves.forEach((a) => {
    addBarrel(a.side * 9.45, a.z - 1.35);
    addBarrel(a.side * 8.85, a.z - 1.5);
    addBarrel(a.side * 9.45, a.z + 1.35);
  });
  const linkGeo = new THREE.TorusGeometry(0.09, 0.022, 6, 10);
  [[-2.8, -10], [3, -23], [-7, -48], [7, -48]].forEach(([x, z]) => {
    const top = z < ROOM.z1 ? ROOM.h : HALL.h;
    for (let k = 0; k < 11; k++) {
      const l = new THREE.Mesh(linkGeo, ironMat);
      l.position.set(x, top - 0.1 - k * 0.14, z);
      l.rotation.y = k % 2 ? Math.PI / 2 : 0;
      root.add(l);
    }
  });
  addTorch(-2.45, 2.7, -36, 0, 22, 11); addTorch(2.45, 2.7, -36, Math.PI, 22, 11);
  [[-10.85, -42, 0], [10.85, -42, Math.PI], [-10.85, -52, 0], [10.85, -52, Math.PI], [-10.85, -60, 0], [10.85, -60, Math.PI]].forEach(([x, z, r]) =>
    addTorch(x, 3.2, z, r, 40, 19));

  // ── Floor details: rubble, glowing rune circles, lava channels ──
  const rubbleMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(...th.wall.map((v) => (v / 255) * 0.55)), roughness: 1, flatShading: true });
  const rubbleN = level.layout?.rubble || 60;
  for (let i = 0; i < rubbleN; i++) {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(rand(0.06, 0.22), 0), rubbleMat);
    const inRoom = i > rubbleN * 0.65;
    r.position.set(inRoom ? rand(-10, 10) : rand(-5.5, 5.5), 0.05, inRoom ? rand(-63, -39) : rand(-33, 7));
    r.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
    r.castShadow = r.receiveShadow = true;
    root.add(r);
  }
  if (th.lava) {
    const lavaMat = new THREE.MeshStandardMaterial({ color: 0x300800, emissive: 0xff4a10, emissiveIntensity: 2.2, roughness: 0.5 });
    [-5.2, 5.2].forEach((x) => {
      const l = new THREE.Mesh(new THREE.PlaneGeometry(0.6, hl - 1), lavaMat);
      l.rotation.x = -Math.PI / 2; l.position.set(x, 0.02, hz);
      root.add(l);
    });
    flickers.push({ lava: lavaMat, phase: 0 });
  }
  const ringGeo = new THREE.TorusGeometry(1.2, 0.04, 8, 48);
  const rings = [];
  const addRing = (x, z, color, r = 1) => {
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, opacity: 0.9 }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.03, z); m.scale.setScalar(r);
    root.add(m);
    rings.push(m);
    return m;
  };

  // ── Monsters ──
  const monsters = [];
  const addMonster = (def, isBoss) => {
    const model = buildMonster(def);
    model.group.position.set(def.pos[0], 0, def.pos[1]);
    model.group.rotation.y = rand(-0.4, 0.4);
    model.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    root.add(model.group);
    const ring = addRing(def.pos[0], def.pos[1], def.glow, isBoss ? 3.1 : 1.1);
    const obs = { x: def.pos[0], z: def.pos[1], r: isBoss ? 3.0 : 0.95 };
    obstacles.push(obs);
    // invisible, generous tap/click target (thin legs are hard to hit)
    const hit = new THREE.Mesh(new THREE.SphereGeometry(isBoss ? 3.0 : 1.0, 10, 8), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(0, isBoss ? 2.4 : 0.8, 0);
    model.group.add(hit);
    const mo = { def, isBoss, model, ring, obs, hit, alive: true, dying: 0, height: isBoss ? 5.2 : 1.9, fixedHeads: new Set() };
    monsters.push(mo);
    return mo;
  };
  level.monsters.forEach((m) => addMonster(m, false));
  const bossMo = addMonster(level.boss, true);

  // ── Clues ──
  const parch = makeParchment();
  const scrollMat = new THREE.MeshStandardMaterial({ map: parch, roughness: 0.8, emissive: 0xffc860, emissiveIntensity: 0.35 });
  const stoneMat = pillarMat;
  const clues = level.clues.map((def) => {
    const g = new THREE.Group();
    g.position.set(def.pos[0], 0, def.pos[1]);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 1.0, 12), stoneMat);
    ped.position.y = 0.5; ped.castShadow = ped.receiveShadow = true;
    g.add(ped);
    const scroll = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.5, 14), scrollMat);
    body.rotation.z = Math.PI / 2;
    const knobL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), woodMat), knobR = knobL.clone();
    knobL.position.x = -0.27; knobR.position.x = 0.27;
    scroll.add(body, knobL, knobR);
    scroll.position.y = 1.35;
    g.add(scroll);
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, color: 0xffd36a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 }));
    spr.scale.set(1.2, 1.2, 1); spr.position.y = 1.35;
    g.add(spr);
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 1.2;
    g.add(hit);
    root.add(g);
    obstacles.push({ x: def.pos[0], z: def.pos[1], r: 0.5 });
    return { def, group: g, scroll, spr, hit, taken: false, phase: Math.random() * 6 };
  });

  // ── Boss-room centrepiece & portal ──
  addRing(0, -52, th.accent, 4.2).material.opacity = 0.5;
  const portal = new THREE.Group();
  portal.position.set(PORTAL_POS.x, 0, PORTAL_POS.z);
  const frame = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.16, 14, 48), new THREE.MeshStandardMaterial({ color: 0x050505, emissive: th.accent, emissiveIntensity: 2.2 }));
  frame.position.y = 2.1;
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.65, 48), new THREE.MeshBasicMaterial({ map: swirlTexture(th.accent), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  disc.position.y = 2.1;
  const pLight = new THREE.PointLight(th.accent, 0, 16, 1.6);
  pLight.position.set(0, 2.1, 1);
  portal.add(frame, disc, pLight);
  const portalHit = new THREE.Mesh(new THREE.SphereGeometry(2.4, 10, 8), new THREE.MeshBasicMaterial({ visible: false }));
  portalHit.position.y = 2;
  portal.add(portalHit);
  portal.visible = false;
  root.add(portal);
  // steps leading to portal
  const stepMat = pillarMat;
  for (let i = 0; i < 3; i++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(5 - i * 0.6, 0.15, 2.4 - i * 0.5), stepMat);
    st.position.set(PORTAL_POS.x, 0.075 + i * 0.15, PORTAL_POS.z + 0.2 + (2 - i) * 0.2);
    st.receiveShadow = true;
    root.add(st);
  }

  // ── Dust motes ──
  const dustN = 350;
  const dustPos = new Float32Array(dustN * 3);
  for (let i = 0; i < dustN; i++) dustPos.set([rand(-5.5, 5.5), rand(0.2, 5.5), rand(-62, 7)], i * 3);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 0.05, color: th.accent, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
  dust.frustumCulled = false;
  root.add(dust);

  const particles = new Particles(500);
  root.add(particles.points);

  // ── World state ──
  const zones = [
    { x0: HALL.x0, x1: HALL.x1, z0: HALL.z0, z1: HALL.z1, on: () => true },
    { x0: TUNNEL.x0, x1: TUNNEL.x1, z0: TUNNEL.z0 - 0.01, z1: TUNNEL.z1 + 0.01, on: () => state.gateOpen },
    { x0: ROOM.x0, x1: ROOM.x1, z0: ROOM.z0, z1: ROOM.z1, on: () => true },
    // chambers overlap the hall by a metre so the player can walk through the opening
    ...alcoves.map((a) => ({
      x0: a.side < 0 ? HALL.x0 - ALCOVE.depth : HALL.x1 - 1,
      x1: a.side < 0 ? HALL.x0 + 1 : HALL.x1 + ALCOVE.depth,
      z0: a.z - ALCOVE.half + 0.2, z1: a.z + ALCOVE.half - 0.2, on: () => true,
    })),
  ];
  const state = { gateOpen: false, gateLift: 0, portalOn: false, shake: 0 };
  const inZone = (x, z) => zones.some((q) => q.on() && x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1);
  const canStand = (x, z, r = 0.38) => {
    const pts = [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r * 0.7, r * 0.7], [-r * 0.7, r * 0.7], [r * 0.7, -r * 0.7], [-r * 0.7, -r * 0.7]];
    if (!pts.every(([dx, dz]) => inZone(x + dx, z + dz))) return false;
    return !obstacles.some((o) => (o.dead ? false : Math.hypot(x - o.x, z - o.z) < o.r + r));
  };

  const setSign = (text, color) => {
    signMat.map.dispose();
    signMat.map = signTexture(text, color);
    signMat.needsUpdate = true;
  };

  const api = {
    root, monsters, clues, boss: bossMo, particles, lights, state, canStand, obstacles,
    spawn: SPAWN, portalPos: PORTAL_POS, portalHit,
    updateSign(done, total) { setSign(`BUGS ${done}/${total}`, done >= total ? '#6bff8a' : '#ff5050'); },
    openGate() {
      state.gateOpen = true;
      setSign('GATE OPEN', '#6bff8a');
    },
    killHead(i) {
      const h = bossMo.model.heads[i];
      if (!h || !h.alive) return;
      h.alive = false;
      h.eyeMat.emissiveIntensity = 0.05;
      const p = new THREE.Vector3();
      h.hd.getWorldPosition(p);
      particles.burst(p.x, p.y, p.z, bossMo.def.glow, 70, 3.5);
      state.shake = 0.5;
    },
    slay(mo) {
      if (!mo.alive) return;
      mo.alive = false;
      mo.dying = 0.0001;
      mo.obs.dead = true;
      const p = mo.model.group.position;
      particles.burst(p.x, 0.8 * (mo.isBoss ? 3 : 1), p.z, mo.def.glow, mo.isBoss ? 300 : 120, mo.isBoss ? 6 : 3.5);
      state.shake = mo.isBoss ? 1.2 : 0.4;
      mo.ring.material.opacity = 0.15;
    },
    showPortal() {
      state.portalOn = true;
      portal.visible = true;
      particles.burst(PORTAL_POS.x, 2, PORTAL_POS.z, th.accent, 150, 4);
    },
    takeClue(c) {
      c.taken = true;
      particles.burst(c.group.position.x, 1.4, c.group.position.z, 0xffd36a, 40, 2);
      c.scroll.visible = false;
      c.spr.visible = false;
    },
    update(t, dt, camPos) {
      // flicker
      for (const f of flickers) {
        if (f.lava) { f.lava.emissiveIntensity = 2 + Math.sin(t * 1.3) * 0.4; continue; }
        if (f.decal) { f.decal.opacity = 0.65 + Math.sin(t * 2) * 0.2; continue; }
        const n = Math.sin(t * 9 + f.phase) * 0.12 + Math.sin(t * 23 + f.phase * 3) * 0.08 + Math.sin(t * 3.7 + f.phase) * 0.06;
        f.light.intensity = f.base * (1 + n);
        f.spr.scale.set(0.9 + n * 0.5, 1.3 + n * 1.1, 1);
        f.core.scale.set(1, 1.6 + n, 1);
      }
      // gate
      const target = state.gateOpen ? 1 : 0;
      state.gateLift += (target - state.gateLift) * Math.min(1, dt * 1.2);
      gate.position.y = state.gateLift * (TUNNEL.h + 0.4);
      // monsters
      for (const mo of monsters) {
        mo.model.update(t, dt);
        if (mo.alive) {
          const dx = camPos.x - mo.model.group.position.x, dz = camPos.z - mo.model.group.position.z;
          if (!mo.isBoss && Math.hypot(dx, dz) < 12) {
            const want = Math.atan2(dx, dz);
            let d = want - mo.model.group.rotation.y;
            d = Math.atan2(Math.sin(d), Math.cos(d));
            mo.model.group.rotation.y += d * Math.min(1, dt * 2);
          }
        } else if (mo.dying > 0) {
          mo.dying += dt;
          const k = Math.min(1, mo.dying / (mo.isBoss ? 2.4 : 0.9));
          const s = (mo.isBoss ? 1 : 1.15) * (1 - k);
          mo.model.group.scale.setScalar(Math.max(0.0001, s));
          mo.model.group.rotation.y += dt * (mo.isBoss ? 0.2 : 6) * (1 - k);
          mo.model.group.position.y = mo.isBoss ? -k * 2 : k * 0.6;
          if (k >= 1) { mo.model.group.visible = false; mo.dying = -1; }
        }
      }
      rings.forEach((r, i) => (r.rotation.z = t * 0.4 * (i % 2 ? 1 : -1)));
      clues.forEach((c) => {
        if (c.taken) return;
        c.scroll.position.y = 1.35 + Math.sin(t * 2 + c.phase) * 0.08;
        c.scroll.rotation.y = t * 1.2;
        c.spr.material.opacity = 0.55 + Math.sin(t * 3 + c.phase) * 0.25;
      });
      if (state.portalOn) {
        disc.rotation.z -= dt * 0.8;
        pLight.intensity += (45 + Math.sin(t * 5) * 6 - pLight.intensity) * Math.min(1, dt * 2);
        frame.rotation.z += dt * 0.2;
      }
      // dust
      const p = dustGeo.attributes.position;
      for (let i = 0; i < dustN; i++) {
        p.array[i * 3 + 1] += Math.sin(t * 0.5 + i) * 0.1 * dt;
        p.array[i * 3] += Math.cos(t * 0.3 + i * 1.7) * 0.08 * dt;
        if (p.array[i * 3 + 1] > 6) p.array[i * 3 + 1] = 0.2;
      }
      p.needsUpdate = true;
      particles.update(dt);
      state.shake = Math.max(0, state.shake - dt * 1.5);
    },
    dispose() {
      root.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
      });
    },
  };
  return api;
}