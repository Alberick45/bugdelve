// Bonus court: a 25 second basketball shootout played between floors. Swipe up on the ball (power), left/right (aim).
import * as THREE from 'three';
import { signTexture } from './dungeon.js';
import { launch, step, idealPower, BALL_R, RIM_R, RIM_Y, START } from './hoops.js';

const $ = (id) => document.getElementById(id);
const OFF = 600; // the court lives far away from the dungeon / lobby in world space
const TIME = 25;
const DIST = [6, 6.5, 7, 7.5, 8, 6, 8.5, 7];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function woodTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  for (let i = 0; i < 16; i++) {
    const l = 52 + Math.random() * 14;
    g.fillStyle = `hsl(32, 62%, ${l}%)`; g.fillRect(i * 32, 0, 32, 512);
    g.strokeStyle = 'rgba(60,30,10,0.35)'; g.strokeRect(i * 32, 0, 32, 512);
    for (let k = 0; k < 14; k++) { g.fillStyle = 'rgba(70,40,15,0.08)'; g.fillRect(i * 32 + Math.random() * 28, Math.random() * 512, 2, 40 + Math.random() * 90); }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 4); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function ballTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#e8741c'; g.fillRect(0, 0, 256, 128);
  g.strokeStyle = '#2a1408'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(0, 64); g.lineTo(256, 64); g.stroke();
  [0, 128, 256].forEach((x) => { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 128); g.stroke(); });
  [64, 192].forEach((x) => { g.beginPath(); g.ellipse(x, 64, 46, 90, 0, 0, Math.PI * 2); g.stroke(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Bonus {
  constructor({ scene, camera, hemi, lantern, sfx }) {
    Object.assign(this, { scene, camera, hemi, lantern, sfx });
    this.group = null;
    this.active = false;
    this.drag = null;
    this.onDone = null;
    this.parts = [];
    const pad = $('bonus-ui');
    pad.addEventListener('pointerdown', (e) => this.down(e));
    pad.addEventListener('pointermove', (e) => this.move(e));
    pad.addEventListener('pointerup', (e) => this.up(e));
    pad.addEventListener('pointercancel', () => { this.drag = null; this.meter(0); });
    $('bn-skip').addEventListener('click', () => this.finish(true));
    $('bn-go').addEventListener('click', () => this.finish(false));
  }

  build() {
    const g = new THREE.Group(); g.position.x = OFF;
    const wood = new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.4, metalness: 0.05 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x15131d, roughness: 0.9 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 26), wood); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -6); floor.receiveShadow = true; g.add(floor);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(18, 10), dark); back.position.set(0, 5, -13); g.add(back);
    [-9, 9].forEach((x) => { const w = new THREE.Mesh(new THREE.PlaneGeometry(26, 10), dark); w.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2; w.position.set(x, 5, -6); g.add(w); });
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(18, 26), dark); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 9, -6); g.add(ceil);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.6), new THREE.MeshBasicMaterial({ map: signTexture('BONUS COURT', '#ffb35c'), toneMapped: false })); sign.position.set(0, 7.2, -12.9); g.add(sign);
    // painted lines: shooting spot + free-throw ring
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xfff1c8, transparent: true, opacity: 0.85 });
    const spot = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.62, 40), lineMat); spot.rotation.x = -Math.PI / 2; spot.position.set(0, 0.01, START.z); g.add(spot);
    // crowd glow dots on the side walls
    for (let i = 0; i < 90; i++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL(Math.random(), 0.7, 0.55), toneMapped: false }));
      d.position.set((Math.random() < 0.5 ? -1 : 1) * (8.8 - Math.random() * 0.1), 1 + Math.random() * 3.5, -1 - Math.random() * 11); g.add(d);
      d.userData.ph = Math.random() * 6; (this.crowd ||= []).push(d);
    }
    // lights
    [[-4, 8, -2], [4, 8, -2], [0, 8, -9]].forEach(([x, y, z]) => { const l = new THREE.PointLight(0xfff0d0, 90, 30, 1.6); l.position.set(x, y, z); g.add(l); });
    const strips = new THREE.Mesh(new THREE.BoxGeometry(10, 0.1, 0.3), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); strips.position.set(0, 8.9, -5); g.add(strips);

    // hoop
    const hoop = new THREE.Group();
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.15, 0.06), new THREE.MeshStandardMaterial({ color: 0xf4f6fa, roughness: 0.3, transparent: true, opacity: 0.95 }));
    board.position.set(0, 0.48, -RIM_R - 0.19);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.065), new THREE.MeshBasicMaterial({ color: 0xd03030 })); frame.position.set(0, 0.28, -RIM_R - 0.19);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(RIM_R, 0.03, 10, 36), new THREE.MeshStandardMaterial({ color: 0xff5a1a, emissive: 0xff3a00, emissiveIntensity: 0.6, metalness: 0.5, roughness: 0.3 })); rim.rotation.x = Math.PI / 2;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.2), new THREE.MeshStandardMaterial({ color: 0x222 })); arm.position.set(0, 0, -RIM_R - 0.05);
    const net = new THREE.Mesh(new THREE.CylinderGeometry(RIM_R * 0.97, RIM_R * 0.5, 0.5, 14, 4, true), new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.8 })); net.position.y = -0.25;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 9, 10), new THREE.MeshStandardMaterial({ color: 0x2a2a34, metalness: 0.6, roughness: 0.4 })); pole.position.set(0, 1.5, -RIM_R - 1.1);
    hoop.add(board, frame, rim, arm, net, pole);
    g.add(hoop);
    // ball + shadow
    const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 24, 16), new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.7 })); ball.castShadow = true; g.add(ball);
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(BALL_R * 1.3, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4 })); shadow.rotation.x = -Math.PI / 2; g.add(shadow);
    // particles
    const N = 80, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const pts = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.14, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); pts.frustumCulled = false; g.add(pts);
    this.pdata = { N, pos, col, vel: new Float32Array(N * 3), life: new Float32Array(N), next: 0, pts };
    for (let i = 0; i < N; i++) pos[i * 3 + 1] = -50;
    Object.assign(this, { group: g, hoopObj: hoop, net, ball, shadow, board });
  }

  spawnBurst(x, y, z, n = 30) {
    const p = this.pdata;
    for (let k = 0; k < n; k++) {
      const i = p.next++ % p.N;
      p.pos.set([x, y, z], i * 3);
      const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * 3;
      p.vel.set([Math.cos(a) * s, 1 + Math.random() * 3, Math.sin(a) * s], i * 3);
      const c = new THREE.Color().setHSL(0.08 + Math.random() * 0.12, 1, 0.6);
      p.col.set([c.r, c.g, c.b], i * 3); p.life[i] = 0.9;
    }
  }

  start(onDone) {
    if (!this.group) this.build();
    this.onDone = onDone;
    this.scene.add(this.group);
    this.saved = { bg: this.scene.background, fog: this.scene.fog, hi: this.hemi.intensity, li: this.lantern.intensity };
    this.scene.background = new THREE.Color(0x07060c);
    this.scene.fog = new THREE.Fog(0x07060c, 14, 34);
    this.hemi.color.set(0x665544); this.hemi.groundColor.set(0x221810); this.hemi.intensity = 1.2;
    this.lantern.intensity = 0;
    this.active = true;
    this.t = 0; this.timeLeft = TIME; this.score = 0; this.streak = 0; this.best = 0; this.shots = 0; this.swishes = 0;
    this.phase = 'ready'; this.ballState = null; this.hoop = { x: 0, y: RIM_Y, z: -DIST[0] }; this.hz = -DIST[0]; this.netPulse = 0; this.resolveT = 0;
    this.msgT = 0;
    $('bonus-ui').classList.remove('hidden'); $('bn-result').classList.add('hidden');
    $('bn-skip').classList.remove('hidden'); $('bn-hint').classList.remove('hidden');
    this.hud(); this.say('GET READY', 'info');
    this.resetBall();
    this.sfx('go');
  }

  resetBall() {
    this.ballState = null;
    this.ball.position.set(START.x, START.y, START.z);
    this.ball.rotation.set(0, 0, 0);
    this.phase = 'ready';
  }

  hud() {
    $('bn-time').textContent = Math.ceil(Math.max(0, this.timeLeft));
    $('bn-score').textContent = this.score;
    $('bn-streak').textContent = this.streak;
    $('bn-time').classList.toggle('low', this.timeLeft <= 5);
  }
  say(text, cls = '') {
    const el = $('bn-msg'); el.textContent = text; el.className = cls;
    void el.offsetWidth; el.classList.add('pop'); this.msgT = 1.3;
  }
  meter(p) {
    $('bn-fill').style.height = `${Math.round(p * 100)}%`;
    $('bn-meter').classList.toggle('on', p > 0);
    $('bn-sweet').style.bottom = `${Math.round(idealPower(this.hoop.x, this.hoop.z) * 100)}%`;
  }
  powerOf(dyUp) { return clamp(dyUp / Math.min(innerHeight * 0.5, 440), 0, 1); }

  down(e) {
    if (!this.active || e.target.closest('button') || this.phase !== 'ready' || this.timeLeft <= 0) return;
    this.drag = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
    $('bn-hint').classList.add('hidden');
  }
  move(e) {
    if (!this.drag) return;
    this.drag.x = e.clientX; this.drag.y = e.clientY;
    this.meter(this.powerOf(this.drag.y0 - e.clientY));
  }
  up() {
    const d = this.drag; this.drag = null;
    if (!d || this.phase !== 'ready') { this.meter(0); return; }
    this.meter(0);
    const up = d.y0 - d.y;
    if (up < 40) return; // too short: not a shot
    let p = this.powerOf(up);
    const ideal = idealPower(this.hoop.x, this.hoop.z);
    if (Math.abs(p - ideal) < 0.035) p = ideal; // magnet: a well judged swipe is a perfect swipe
    const base = Math.atan2(this.hoop.x - START.x, -(this.hoop.z - START.z));
    const user = clamp((d.x - d.x0) / (innerWidth * 0.3), -1, 1) * 0.3;
    this.ballState = launch(p, base + user * 0.35);
    this.hoop.frozen = true;
    this.phase = 'flying'; this.shots++;
    this.sfx('shoot');
  }

  update(dt, t) {
    if (!this.active) return;
    this.t += dt;
    const g = this.group;
    // camera: gentle sway
    this.camera.position.set(OFF + Math.sin(t * 0.5) * 0.15, 1.8, 2.7);
    this.camera.lookAt(OFF, 2.5, -6);
    // clock
    if (this.phase !== 'over') { this.timeLeft -= dt; if (this.timeLeft <= 0 && this.phase === 'ready') this.over(); }
    // hoop motion (sways side to side more as you score; slides to the next distance after each shot)
    const amp = Math.min(2.0, this.score * 0.45);
    if (!this.hoop.frozen) this.hoop.x = Math.sin(this.t * 0.9) * amp;
    this.hz += (this.hoop.z - this.hz) * Math.min(1, dt * 4);
    this.hoopObj.position.set(this.hoop.x, this.hoop.y, this.hz);
    // ball
    const b = this.ballState;
    if (b) {
      b.ev.length = 0;
      step(b, this.hoop, dt);
      this.ball.position.set(b.x, b.y, b.z);
      this.ball.rotation.x -= b.vz * dt * 3; this.ball.rotation.z += b.vx * dt * 3;
      for (const ev of b.ev) {
        if (ev === 'rim') this.sfx('rim'); else if (ev === 'board') this.sfx('board'); else if (ev === 'floor') this.sfx('bounce');
        else if (ev === 'score') this.onScore(b);
      }
      if (b.dead && this.phase === 'flying') { if (!b.scored) this.onMiss(b); this.phase = 'resolve'; this.resolveT = 0.7; }
    } else if (this.phase === 'ready') {
      this.ball.position.y = START.y + Math.sin(this.t * 3) * 0.04;
      this.ball.rotation.y += dt;
    }
    if (this.phase === 'resolve') { this.resolveT -= dt; if (this.resolveT <= 0) { if (this.timeLeft <= 0) this.over(); else this.nextShot(); } }
    this.shadow.position.set(this.ball.position.x, 0.011, this.ball.position.z);
    const hh = Math.max(0, this.ball.position.y); this.shadow.scale.setScalar(clamp(1.2 - hh * 0.15, 0.3, 1.2)); this.shadow.material.opacity = clamp(0.45 - hh * 0.06, 0.08, 0.45);
    // net swish
    this.netPulse = Math.max(0, this.netPulse - dt * 2.5);
    this.net.scale.set(1 - this.netPulse * 0.15, 1 + Math.sin(this.netPulse * 8) * 0.18 * this.netPulse + this.netPulse * 0.35, 1 - this.netPulse * 0.15);
    // crowd bob + particles
    if (this.crowd) this.crowd.forEach((d) => (d.position.y += Math.sin(t * 6 + d.userData.ph) * 0.002 * (1 + this.score)));
    const p = this.pdata;
    for (let i = 0; i < p.N; i++) {
      if (p.life[i] <= 0) continue;
      p.life[i] -= dt; p.vel[i * 3 + 1] -= 6 * dt;
      p.pos[i * 3] += p.vel[i * 3] * dt; p.pos[i * 3 + 1] += p.vel[i * 3 + 1] * dt; p.pos[i * 3 + 2] += p.vel[i * 3 + 2] * dt;
      if (p.life[i] <= 0) p.pos[i * 3 + 1] = -50;
    }
    p.pts.geometry.attributes.position.needsUpdate = true; p.pts.geometry.attributes.color.needsUpdate = true;
    this.hud();
    if (this.msgT > 0) { this.msgT -= dt; if (this.msgT <= 0) $('bn-msg').className = ''; }
  }

  onScore(b) {
    this.score++; this.streak++; this.best = Math.max(this.best, this.streak);
    if (b.swish) this.swishes++;
    this.netPulse = 1;
    this.spawnBurst(this.hoop.x, this.hoop.y, this.hoop.z, 36);
    this.say(b.swish ? 'SWISH!' : b.board ? 'BANK SHOT!' : 'BASKET!', 'good');
    if (this.streak >= 3) setTimeout(() => this.say(`ON FIRE x${this.streak}`, 'fire'), 450);
    this.sfx(b.swish ? 'swish' : 'basket');
    if (this.timeLeft > 0) this.timeLeft += 1.5; // a little extra time per basket
  }
  onMiss() { this.streak = 0; this.say('MISS', 'bad'); this.sfx('miss'); }

  nextShot() {
    this.hoop.frozen = false;
    this.hoop.z = -DIST[this.shots % DIST.length];
    this.resetBall();
    this.meter(0);
  }

  over() {
    this.phase = 'over';
    $('bn-skip').classList.add('hidden'); $('bn-hint').classList.add('hidden');
    this.sfx('buzzer');
    const r = this.rewards();
    $('bn-rtitle').textContent = this.score ? `${this.score} basket${this.score > 1 ? 's' : ''}!` : 'No baskets this time';
    $('bn-rewards').innerHTML = r.list.length ? r.list.map((x) => `<div class="rw"><b>${x.t}</b><span>${x.d}</span></div>`).join('') : '<div class="rw"><span>Score a basket next time for a power-up.</span></div>';
    $('bn-result').classList.remove('hidden');
    if (r.list.length) setTimeout(() => this.sfx('powerup'), 300);
    this.result = r;
  }

  rewards() {
    const s = this.score, list = [], out = { haste: 0, insight: false, shield: false, baskets: s, best: this.best, swishes: this.swishes };
    if (s >= 1) { out.haste = s >= 5 ? 120 : 60; list.push({ t: 'Haste', d: `Move faster for ${out.haste} seconds` }); }
    if (s >= 2) { out.shield = true; list.push({ t: 'Shield', d: 'Blocks the first wraith hit' }); }
    if (s >= 3) { out.insight = true; list.push({ t: 'Insight', d: 'Clue scrolls on the next floor are revealed' }); }
    out.list = list;
    return out;
  }

  abort() { this.onDone = null; if (this.active) this.finish(true); }

  finish(skipped) {
    if (!this.active) return;
    this.active = false;
    this.scene.remove(this.group);
    this.scene.background = this.saved.bg; this.scene.fog = this.saved.fog;
    this.hemi.intensity = this.saved.hi; this.lantern.intensity = this.saved.li;
    $('bonus-ui').classList.add('hidden');
    const r = skipped || !this.result ? { haste: 0, insight: false, shield: false, baskets: 0, skipped: true } : this.result;
    this.result = null;
    this.onDone && this.onDone(r);
  }
}