// Procedural bug monsters. All face +Z in local space. Each builder returns
// { group, update(t, dt), eyes: [materials], heads?: [...] }.
import * as THREE from 'three';

const V3 = THREE.Vector3;
const UP = new V3(0, 1, 0);
const sphereGeo = new THREE.SphereGeometry(1, 20, 14);
const coneGeo = new THREE.ConeGeometry(1, 1, 10);

function chitin(color, rough = 0.38, metal = 0.35) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
}
function glow(color, intensity = 2.5) {
  return new THREE.MeshStandardMaterial({ color: 0x050505, emissive: color, emissiveIntensity: intensity, roughness: 0.3 });
}
function ball(mat, x, y, z, sx, sy = sx, sz = sx, shadow = true) {
  const m = new THREE.Mesh(sphereGeo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = shadow;
  return m;
}
function cone(mat, x, y, z, r, h, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(coneGeo, mat);
  m.position.set(x, y, z);
  m.scale.set(r, h, r);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  return m;
}
function limb(a, b, r, mat) {
  const d = new V3().subVectors(b, a);
  const len = d.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r, len, 7), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(UP, d.normalize());
  m.castShadow = true;
  return m;
}
/** A jointed arthropod leg pointing along +X. */
function makeLeg(len, r, mat, hipH) {
  const g = new THREE.Group();
  const knee = new V3(len * 0.55, len * 0.6, 0);
  const foot = new V3(len * 1.15, -hipH, 0);
  g.add(limb(new V3(0, 0, 0), knee, r, mat));
  g.add(limb(knee, foot, r * 0.78, mat));
  g.add(ball(mat, knee.x, knee.y, knee.z, r * 1.25, r * 1.25, r * 1.25, false));
  return g;
}

function addLegs(group, legs, defs, len, r, mat, hipH) {
  for (const d of defs) {
    const leg = makeLeg(len, r, mat, hipH);
    const holder = new THREE.Group();
    holder.position.set(d.x, d.y, d.z);
    holder.scale.x = d.side;
    holder.rotation.y = d.side > 0 ? d.ang : -d.ang;
    holder.add(leg);
    group.add(holder);
    legs.push({ holder, baseY: holder.rotation.y, phase: d.phase, side: d.side });
  }
}

function animateLegs(legs, t, speed, amp) {
  for (const l of legs) {
    const s = Math.sin(t * speed + l.phase);
    l.holder.rotation.y = l.baseY + s * amp * l.side;
    l.holder.position.y += 0;
  }
}

// ─────────────────────────── Beetle ───────────────────────────
function beetle(color, glowColor) {
  const group = new THREE.Group();
  const shell = chitin(color, 0.22, 0.55);
  const dark = chitin(0x121212, 0.6, 0.2);
  const eye = glow(glowColor, 3);
  const legs = [];
  const hemi = new THREE.Mesh(new THREE.SphereGeometry(1, 26, 16, 0, Math.PI * 2, 0, Math.PI / 2), shell);
  hemi.scale.set(0.62, 0.55, 0.95);
  hemi.position.y = 0.38;
  hemi.castShadow = true;
  group.add(hemi);
  group.add(ball(dark, 0, 0.36, 0, 0.6, 0.18, 0.92));
  const seam = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.02, 1.7), dark);
  seam.position.set(0, 0.93 * 0.55 + 0.37, 0);
  group.add(seam);
  group.add(ball(shell, 0, 0.42, 0.95, 0.3, 0.26, 0.3));
  group.add(ball(eye, 0.14, 0.5, 1.18, 0.07), ball(eye, -0.14, 0.5, 1.18, 0.07));
  group.add(cone(shell, 0, 0.62, 1.1, 0.07, 0.4, -0.9, 0, 0));
  group.add(cone(dark, 0.12, 0.34, 1.25, 0.05, 0.28, 1.2, 0, 0.5), cone(dark, -0.12, 0.34, 1.25, 0.05, 0.28, 1.2, 0, -0.5));
  const defs = [];
  [-0.5, 0, 0.5].forEach((z, i) => [1, -1].forEach((side) => defs.push({ x: 0.45, y: 0.35, z, side, ang: (i - 1) * 0.55, phase: i * 2.1 + (side > 0 ? 0 : Math.PI) })));
  addLegs(group, legs, defs, 0.55, 0.035, dark, 0.35);
  return { group, eyes: [eye], update: (t) => { animateLegs(legs, t, 5, 0.25); group.position.y = Math.abs(Math.sin(t * 5)) * 0.015; } };
}

// ─────────────────────────── Spider ───────────────────────────
function spider(color, glowColor) {
  const group = new THREE.Group();
  const body = chitin(color, 0.5, 0.2);
  const eye = glow(glowColor, 3.2);
  const legs = [];
  group.add(ball(body, 0, 0.55, -0.55, 0.45, 0.4, 0.55));
  const mark = glow(glowColor, 1.2);
  group.add(ball(mark, 0, 0.82, -0.55, 0.12, 0.03, 0.2, false));
  group.add(ball(body, 0, 0.5, 0.15, 0.3, 0.26, 0.34));
  [[-0.1, 0.62, 0.45], [0.1, 0.62, 0.45], [-0.2, 0.55, 0.4], [0.2, 0.55, 0.4], [-0.05, 0.52, 0.48], [0.05, 0.52, 0.48]].forEach(([x, y, z], i) =>
    group.add(ball(eye, x, y, z, i < 2 ? 0.06 : 0.04, i < 2 ? 0.06 : 0.04, i < 2 ? 0.06 : 0.04, false)));
  group.add(cone(body, -0.08, 0.38, 0.5, 0.05, 0.25, 2.8, 0, 0), cone(body, 0.08, 0.38, 0.5, 0.05, 0.25, 2.8, 0, 0));
  const defs = [];
  [-0.3, -0.1, 0.1, 0.3].forEach((a, i) => [1, -1].forEach((side) => defs.push({ x: 0.2, y: 0.5, z: 0.12 + (i - 1.5) * 0.14, side, ang: (i - 1.5) * 0.55, phase: i * 1.7 + (side > 0 ? 0 : Math.PI) })));
  addLegs(group, legs, defs, 0.85, 0.035, body, 0.5);
  return { group, eyes: [eye, mark], update: (t) => { animateLegs(legs, t, 4, 0.2); group.position.y = Math.sin(t * 2) * 0.01; } };
}

// ─────────────────────────── Centipede ───────────────────────────
function centipede(color, glowColor) {
  const group = new THREE.Group();
  const a = chitin(color, 0.4, 0.3), b = chitin(new THREE.Color(color).multiplyScalar(0.55).getHex(), 0.45, 0.3);
  const eye = glow(glowColor, 3);
  const segs = [];
  const N = 10;
  for (let i = 0; i < N; i++) {
    const s = new THREE.Group();
    const z = -i * 0.34 + 0.9;
    s.position.z = z;
    const r = 0.27 - Math.abs(i - 2) * 0.012;
    s.add(ball(i % 2 ? b : a, 0, 0.3, 0, r * 1.1, r * 0.85, 0.2));
    const legPair = [];
    [1, -1].forEach((side) => {
      const lg = makeLeg(0.4, 0.02, b, 0.3);
      const h = new THREE.Group();
      h.position.set(0.12 * side, 0.3, 0);
      h.scale.x = side;
      h.add(lg);
      s.add(h);
      legPair.push({ h, side });
    });
    group.add(s);
    segs.push({ s, legPair, i });
  }
  const head = new THREE.Group();
  head.position.set(0, 0.32, 1.25);
  head.add(ball(a, 0, 0, 0, 0.26, 0.2, 0.28));
  head.add(ball(eye, 0.12, 0.06, 0.2, 0.05), ball(eye, -0.12, 0.06, 0.2, 0.05));
  head.add(cone(b, 0.1, 0.0, 0.3, 0.03, 0.25, 1.5, 0, 0.4), cone(b, -0.1, 0.0, 0.3, 0.03, 0.25, 1.5, 0, -0.4));
  head.add(limb(new V3(0.08, 0.15, 0.2), new V3(0.4, 0.5, 0.7), 0.012, b), limb(new V3(-0.08, 0.15, 0.2), new V3(-0.4, 0.5, 0.7), 0.012, b));
  group.add(head);
  return {
    group, eyes: [eye],
    update: (t) => {
      segs.forEach(({ s, legPair, i }) => {
        s.position.x = Math.sin(t * 2.5 - i * 0.6) * 0.18;
        s.rotation.y = Math.cos(t * 2.5 - i * 0.6) * 0.25;
        legPair.forEach(({ h, side }) => (h.rotation.y = side * (0.5 + Math.sin(t * 9 - i * 0.9) * 0.45)));
      });
      head.position.x = Math.sin(t * 2.5 + 0.6) * 0.18;
    },
  };
}

// ─────────────────────────── Wasp ───────────────────────────
function wasp(color, glowColor) {
  const group = new THREE.Group();
  const yellow = chitin(color, 0.35, 0.2), black = chitin(0x101010, 0.4, 0.3);
  const eye = glow(glowColor, 3.2);
  const body = new THREE.Group();
  body.add(ball(black, 0, 0, 0.25, 0.26, 0.24, 0.3));
  for (let i = 0; i < 4; i++) body.add(ball(i % 2 ? black : yellow, 0, -0.05 - i * 0.03, -0.1 - i * 0.2, 0.22 - i * 0.025, 0.2 - i * 0.02, 0.2));
  body.add(cone(black, 0, -0.18, -1.0, 0.04, 0.3, -Math.PI / 2 - 0.4, 0, 0));
  body.add(ball(yellow, 0, 0.06, 0.62, 0.2, 0.18, 0.2));
  body.add(ball(eye, 0.12, 0.1, 0.74, 0.08), ball(eye, -0.12, 0.1, 0.74, 0.08));
  body.add(limb(new V3(0.05, 0.2, 0.75), new V3(0.18, 0.55, 1.1), 0.012, black), limb(new V3(-0.05, 0.2, 0.75), new V3(-0.18, 0.55, 1.1), 0.012, black));
  const wingMat = new THREE.MeshStandardMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.38, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false });
  const wings = [];
  [[1, 0.35], [-1, 0.35], [1, -0.2], [-1, -0.2]].forEach(([side, z], i) => {
    const w = new THREE.Group();
    const geo = new THREE.PlaneGeometry(0.9, 0.3);
    geo.translate(0.45, 0, 0);
    const m = new THREE.Mesh(geo, wingMat);
    m.rotation.x = -Math.PI / 2;
    w.add(m);
    w.position.set(0.12 * side, 0.22, z * 0.5);
    w.scale.x = side;
    w.rotation.z = 0.2;
    body.add(w);
    wings.push({ w, i });
  });
  [-0.1, 0.15, 0.4].forEach((z) => [1, -1].forEach((s) => body.add(limb(new V3(0.1 * s, -0.12, z), new V3(0.22 * s, -0.55, z + 0.08), 0.012, black))));
  group.add(body);
  body.position.y = 1.1;
  return {
    group, eyes: [eye],
    update: (t) => {
      body.position.y = 1.1 + Math.sin(t * 2.1) * 0.12;
      body.rotation.x = Math.sin(t * 1.7) * 0.06;
      wings.forEach(({ w, i }) => (w.rotation.z = 0.2 + Math.sin(t * 60 + i * 0.5) * 0.5));
    },
  };
}

// ─────────────────────────── Larva ───────────────────────────
function larva(color, glowColor) {
  const group = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color, roughness: 0.28, metalness: 0.0 });
  const spot = glow(glowColor, 2.4);
  const eye = glow(glowColor, 3.4);
  const segs = [];
  const sizes = [0.32, 0.4, 0.44, 0.42, 0.36, 0.28];
  sizes.forEach((r, i) => {
    const m = ball(skin, 0, r * 0.85, -i * 0.4 + 0.6, r, r * 0.85, r * 0.9);
    group.add(m);
    segs.push(m);
    group.add(ball(spot, r * 0.55, r * 1.35, -i * 0.4 + 0.6, 0.06, 0.05, 0.06, false), ball(spot, -r * 0.55, r * 1.35, -i * 0.4 + 0.6, 0.06, 0.05, 0.06, false));
  });
  const head = new THREE.Group();
  head.position.set(0, 0.35, 1.05);
  head.add(ball(skin, 0, 0, 0, 0.26, 0.23, 0.26));
  head.add(limb(new V3(0.08, 0.15, 0.1), new V3(0.16, 0.5, 0.2), 0.02, skin), limb(new V3(-0.08, 0.15, 0.1), new V3(-0.16, 0.5, 0.2), 0.02, skin));
  head.add(ball(eye, 0.16, 0.52, 0.2, 0.06), ball(eye, -0.16, 0.52, 0.2, 0.06));
  group.add(head);
  return {
    group, eyes: [eye, spot],
    update: (t) => {
      segs.forEach((m, i) => (m.scale.y = sizes[i] * 0.85 * (1 + Math.sin(t * 3 - i * 0.7) * 0.1)));
      head.position.y = 0.35 + Math.sin(t * 3 + 0.7) * 0.04;
      head.rotation.z = Math.sin(t * 1.5) * 0.15;
    },
  };
}

// ─────────────────────────── Boss ───────────────────────────
function boss(color, glowColor, heads) {
  const group = new THREE.Group();
  const shell = chitin(color, 0.3, 0.5);
  const dark = chitin(0x0e0e10, 0.55, 0.3);
  const legs = [];
  const hemi = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 20, 0, Math.PI * 2, 0, Math.PI / 2), shell);
  hemi.scale.set(2.2, 1.7, 3);
  hemi.position.y = 1.0;
  hemi.castShadow = true;
  group.add(hemi);
  group.add(ball(dark, 0, 1.0, 0, 2.2, 0.35, 3));
  // armour spikes along the back
  for (let i = 0; i < 7; i++) group.add(cone(dark, 0, 2.5 - Math.abs(i - 3) * 0.2, -1.9 + i * 0.55, 0.16, 0.7 - Math.abs(i - 3) * 0.06, 0.3, 0, 0));
  for (let i = 0; i < 5; i++) [1, -1].forEach((s) => group.add(cone(dark, s * (1.9 - i * 0.12), 1.55 - i * 0.05, -1.2 + i * 0.6, 0.12, 0.55, 0, 0, -s * 1.1)));
  const defs = [];
  [-1.2, 0, 1.2].forEach((z, i) => [1, -1].forEach((side) => defs.push({ x: 1.8, y: 1.2, z, side, ang: (i - 1) * 0.45, phase: i * 2.2 + (side > 0 ? 0 : Math.PI) })));
  addLegs(group, legs, defs, 1.5, 0.12, dark, 1.2);
  const headObjs = [];
  const eyeMats = [];
  for (let i = 0; i < heads; i++) {
    const a = heads === 1 ? 0 : -1 + (2 * i) / (heads - 1);
    const hg = new THREE.Group();
    hg.position.set(a * 1.4, 1.9, 2.0 - Math.abs(a) * 0.5);
    const eyeMat = glow(glowColor, 4);
    eyeMats.push(eyeMat);
    // neck: chain of segments curving up and forward
    const pts = [new V3(0, 0, 0), new V3(a * 0.3, 0.6, 0.3), new V3(a * 0.5, 1.3, 0.7), new V3(a * 0.55, 1.7, 1.4)];
    for (let k = 0; k < pts.length - 1; k++) hg.add(limb(pts[k], pts[k + 1], 0.2 - k * 0.03, shell));
    pts.forEach((p, k) => hg.add(ball(shell, p.x, p.y, p.z, 0.21 - k * 0.025)));
    const hd = new THREE.Group();
    hd.position.copy(pts[3]);
    hd.add(ball(shell, 0, 0, 0.1, 0.34, 0.28, 0.42));
    hd.add(ball(eyeMat, 0.17, 0.1, 0.36, 0.1), ball(eyeMat, -0.17, 0.1, 0.36, 0.1));
    hd.add(cone(dark, 0.14, -0.12, 0.5, 0.06, 0.4, 1.9, 0, 0.3), cone(dark, -0.14, -0.12, 0.5, 0.06, 0.4, 1.9, 0, -0.3));
    hd.add(cone(dark, 0, 0.3, 0.0, 0.05, 0.4, 0, 0, 0));
    hg.add(hd);
    group.add(hg);
    headObjs.push({ hg, hd, eyeMat, alive: true, phase: i * 1.3, droop: 0 });
  }
  return {
    group, eyes: eyeMats, heads: headObjs,
    update: (t, dt) => {
      animateLegs(legs, t, 2.4, 0.18);
      headObjs.forEach((h) => {
        const k = h.alive ? 1 : 0.15;
        h.droop += ((h.alive ? 0 : 1) - h.droop) * Math.min(1, dt * 2.5);
        h.hg.rotation.z = Math.sin(t * 1.4 + h.phase) * 0.12 * k;
        h.hd.rotation.x = Math.sin(t * 1.9 + h.phase) * 0.15 * k + h.droop * 1.1;
        h.hg.rotation.x = h.droop * 0.5;
      });
      group.position.y = Math.sin(t * 1.2) * 0.03;
    },
  };
}

export function buildMonster(def) {
  const color = def.color, g = def.glow;
  let m;
  switch (def.kind) {
    case 'beetle': m = beetle(color, g); break;
    case 'spider': m = spider(color, g); break;
    case 'centipede': m = centipede(color, g); break;
    case 'wasp': m = wasp(color, g); break;
    case 'larva': m = larva(color, g); break;
    case 'boss': m = boss(color, g, def.bugs); break;
    default: m = beetle(color, g);
  }
  m.group.traverse((o) => { if (o.isMesh) o.receiveShadow = false; });
  const s = def.kind === 'boss' ? 1 : 1.15;
  m.group.scale.setScalar(s);
  return m;
}