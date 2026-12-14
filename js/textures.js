// Procedural PBR-ish textures (albedo + normal map) generated on a canvas, so the game ships zero image files.
import * as THREE from 'three';

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Tileable value noise: lattice of frequency f wraps around, so the texture tiles.
function makeNoise(seed) {
  const N = 128;
  const r = mulberry32(seed);
  const g = new Float32Array(N * N);
  for (let i = 0; i < g.length; i++) g[i] = r();
  return (x, y, f) => {
    const fx = x * f, fy = y * f;
    const x0 = Math.floor(fx), y0 = Math.floor(fy);
    const tx = fx - x0, ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const xa = ((x0 % f) + f) % f, xb = (xa + 1) % f;
    const ya = ((y0 % f) + f) % f, yb = (ya + 1) % f;
    const a = g[ya * N + xa], b = g[ya * N + xb], c = g[yb * N + xa], d = g[yb * N + xb];
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}

const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * kind: 'brick' | 'flag' | 'rock'
 * base: [r,g,b] 0-255
 */
export function makeSurface({ kind = 'brick', base = [110, 105, 100], seed = 1, size = 512, cols = 4, rows = 8, bump = 2.4, renderer }) {
  const noise = makeNoise(seed);
  const rnd = mulberry32(seed * 7 + 3);
  const H = new Float32Array(size * size);
  const color = new Float32Array(size * size * 3);
  const bw = size / cols, bh = size / rows;
  const mortar = kind === 'flag' ? 6 : 4;
  const brickShade = [];
  for (let i = 0; i < rows * (cols + 1); i++) brickShade.push(0.78 + rnd() * 0.45);
  const brickTint = [];
  for (let i = 0; i < rows * (cols + 1); i++) brickTint.push([(rnd() - 0.5) * 18, (rnd() - 0.5) * 14, (rnd() - 0.5) * 14]);

  for (let py = 0; py < size; py++) {
    const v = py / size;
    const row = Math.floor(py / bh);
    const off = kind === 'flag' ? ((row * 37) % cols) * (bw / 3) : (row % 2) * (bw / 2);
    for (let px = 0; px < size; px++) {
      const u = px / size;
      const ux = (px + off) % size;
      const bi = Math.floor(ux / bw);
      const lx = ux - bi * bw, ly = py - row * bh;
      const idx = row * (cols + 1) + bi;
      let h, shade, tint;
      if (kind === 'rock') {
        const n = noise(u, v, 4) * 0.5 + noise(u, v, 8) * 0.3 + noise(u, v, 16) * 0.2;
        h = n;
        shade = 0.6 + n * 0.8;
        tint = [0, 0, 0];
      } else {
        const dEdge = Math.min(lx, bw - lx, ly, bh - ly);
        const edge = smooth(mortar * 0.4, mortar * 2.2, dEdge);
        const grain = noise(u, v, 32) * 0.5 + noise(u, v, 64) * 0.3 + noise(u, v, 128) * 0.2;
        const chips = noise(u, v, 12);
        h = edge * (0.55 + grain * 0.45) - (dEdge < mortar ? 0.35 : 0) + chips * 0.15;
        shade = brickShade[idx] * (0.65 + grain * 0.7) * (0.35 + 0.65 * edge);
        tint = brickTint[idx];
      }
      const grime = noise(u, v, 6) * 0.6 + noise(u, v, 24) * 0.4;
      const dirt = 0.72 + 0.4 * grime;
      const o = py * size + px;
      H[o] = h;
      color[o * 3] = (base[0] + tint[0]) * shade * dirt;
      color[o * 3 + 1] = (base[1] + tint[1]) * shade * dirt;
      color[o * 3 + 2] = (base[2] + tint[2]) * shade * dirt;
    }
  }

  const mk = () => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    return c;
  };
  const cMap = mk(), cNorm = mk();
  const iMap = cMap.getContext('2d').createImageData(size, size);
  const iNorm = cNorm.getContext('2d').createImageData(size, size);
  const at = (x, y) => H[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const o = y * size + x;
      iMap.data[o * 4] = Math.min(255, color[o * 3]);
      iMap.data[o * 4 + 1] = Math.min(255, color[o * 3 + 1]);
      iMap.data[o * 4 + 2] = Math.min(255, color[o * 3 + 2]);
      iMap.data[o * 4 + 3] = 255;
      const dx = (at(x + 1, y) - at(x - 1, y)) * bump;
      const dy = (at(x, y + 1) - at(x, y - 1)) * bump;
      const len = Math.hypot(dx, dy, 1);
      iNorm.data[o * 4] = (-dx / len * 0.5 + 0.5) * 255;
      iNorm.data[o * 4 + 1] = (dy / len * 0.5 + 0.5) * 255;
      iNorm.data[o * 4 + 2] = (1 / len * 0.5 + 0.5) * 255;
      iNorm.data[o * 4 + 3] = 255;
    }
  }
  cMap.getContext('2d').putImageData(iMap, 0, 0);
  cNorm.getContext('2d').putImageData(iNorm, 0, 0);

  const prep = (canvas, srgb) => {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return { map: prep(cMap, true), normalMap: prep(cNorm, false) };
}

/** Soft radial glow sprite texture. */
export function makeGlowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.25, inner.replace(/[\d.]+\)$/, '0.6)'));
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Parchment texture for clue scrolls. */
export function makeParchment() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  const n = makeNoise(99);
  const img = g.createImageData(128, 128);
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 128; x++) {
      const v = 0.8 + n(x / 128, y / 128, 8) * 0.25 + n(x / 128, y / 128, 32) * 0.1;
      const o = (y * 128 + x) * 4;
      img.data[o] = 232 * v; img.data[o + 1] = 205 * v; img.data[o + 2] = 150 * v; img.data[o + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  g.fillStyle = 'rgba(60,30,10,0.75)';
  g.font = 'bold 22px monospace';
  g.fillText('def()', 18, 50);
  g.fillText('  ...', 18, 80);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}