// Dungeon action layer: glitch wraiths drift toward you, debug bolts shoot them down, they drop power-up orbs.
import * as THREE from 'three';
import { makeGlowTexture } from './textures.js';

const rand = (a, b) => a + Math.random() * (b - a);
const WORDS = ['404', 'NaN', 'None', 'null', '0xDEAD', 'TODO', 'KeyError', 'undefined', 'segfault', 'off-by-1', 'EOF', 'bug!'];
const ORBS = {
  haste: { color: 0xffd34a, css: '#ffd34a', label: 'HASTE' },
  shield: { color: 0x57f0ff, css: '#57f0ff', label: 'SHIELD' },
  insight: { color: 0xc79aff, css: '#c79aff', label: 'INSIGHT' },
};
export const ORB_INFO = ORBS;

function wraithTexture(word) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255,230,255,0.95)'); grad.addColorStop(0.35, 'rgba(255,70,200,0.7)'); grad.addColorStop(1, 'rgba(120,0,160,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#1a0420'; g.font = 'bold 22px Consolas, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(word, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Action {
  constructor(hooks) {
    this.h = hooks; // { sfx(name), hit(), orb(type), shake(v), flash(css), toast(msg) }
    this.root = null;
    this.wraiths = []; this.bolts = []; this.orbs = [];
    this.buffs = { haste: 0, shield: false, stun: 0 };
    this.cool = 0; this.spawnT = 8; this.glow = makeGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)');
    this.boltMat = new THREE.SpriteMaterial({ map: this.glow, color: 0x7fe8ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  }

  /** call after the dungeon for a floor was built */
  reset(dungeon, carry = {}) {
    this.d = dungeon;
    this.root = new THREE.Group();
    dungeon.root.add(this.root);
    this.wraiths = []; this.bolts = []; this.orbs = [];
    this.spawnT = rand(7, 11); this.roar = false;
    this.buffs.stun = 0;
    if (carry.haste) this.buffs.haste = Math.max(this.buffs.haste, carry.haste);
    if (carry.shield) this.buffs.shield = true;
    for (let i = 0; i < 3; i++) this.dropOrb(rand(-4.2, 4.2), rand(-28, -3), ['haste', 'shield', 'insight'][i % 3], true);
    dungeon.monsters.forEach((m) => { m.model.group.rotation.order = 'YXZ'; });
  }

  speedMul() { return (this.buffs.haste > 0 ? 1.35 : 1) * (this.buffs.stun > 0 ? 0.4 : 1); }

  dropOrb(x, z, type, floating = false) {
    const info = ORBS[type];
    const g = new THREE.Group();
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), new THREE.MeshStandardMaterial({ color: 0x111111, emissive: info.color, emissiveIntensity: 2.4 }));
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: info.color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9 }));
    halo.scale.set(1.5, 1.5, 1);
    g.add(core, halo);
    g.position.set(x, floating ? 1.2 : 0.7, z);
    this.root.add(g);
    this.orbs.push({ g, core, halo, type, x, z, ph: Math.random() * 6, life: floating ? 1e9 : 18 });
  }

  spawnWraith(player) {
    const inRoom = player.z < -38;
    const z = inRoom ? rand(-62, -40) : rand(-32, 6);
    const x = inRoom ? rand(-9, 9) : rand(-4.5, 4.5);
    if (Math.hypot(x - player.x, z - player.z) < 11) return;
    const word = WORDS[Math.floor(Math.random() * WORDS.length)];
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: wraithTexture(word), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    spr.scale.set(1.6, 1.6, 1);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.025, 6, 24), new THREE.MeshBasicMaterial({ color: 0xff55e0, toneMapped: false }));
    const g = new THREE.Group(); g.add(spr, ring);
    g.position.set(x, 1.35, z);
    g.scale.setScalar(0.01);
    this.root.add(g);
    this.wraiths.push({ g, spr, ring, x, z, ph: Math.random() * 6, hp: 1, born: 0 });
    this.h.sfx('spawn');
  }

  fire(camera) {
    if (this.cool > 0 || !this.root) return false;
    this.cool = 0.32;
    const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
    const from = camera.position.clone().addScaledVector(dir, 0.6); from.y -= 0.15;
    const spr = new THREE.Sprite(this.boltMat.clone()); spr.scale.set(0.5, 0.5, 1); spr.position.copy(from);
    this.root.add(spr);
    this.bolts.push({ spr, pos: from, vel: dir.multiplyScalar(26), life: 1.1 });
    this.h.sfx('bolt');
    return true;
  }

  killWraith(w, byBolt) {
    this.d.particles.burst(w.g.position.x, w.g.position.y, w.g.position.z, 0xff55e0, 40, 3);
    this.root.remove(w.g);
    this.wraiths = this.wraiths.filter((x) => x !== w);
    this.h.sfx(byBolt ? 'zap' : 'hurt');
    if (byBolt && Math.random() < 0.5) this.dropOrb(w.g.position.x, w.g.position.z, ['haste', 'haste', 'shield', 'insight'][Math.floor(Math.random() * 4)]);
  }

  update(dt, t, player, camera) {
    if (!this.root) return;
    this.cool = Math.max(0, this.cool - dt);
    const b = this.buffs;
    const hadHaste = b.haste > 0;
    b.haste = Math.max(0, b.haste - dt); b.stun = Math.max(0, b.stun - dt);
    if (hadHaste && b.haste === 0) this.h.toast('Haste wore off');

    // boss roar the first time you enter the boss room
    if (!this.roar && player.z < -39) { this.roar = true; this.h.sfx('roar'); this.h.shake(0.9); this.h.flash('rgba(255,60,60,0.35)'); this.h.toast('The boss roars!'); }

    // creatures rear up when you get close
    for (const mo of this.d.monsters) {
      if (!mo.alive) continue;
      const dx = player.x - mo.model.group.position.x, dz = player.z - mo.model.group.position.z, d = Math.hypot(dx, dz);
      const want = mo.isBoss ? (d < 14 ? 1 : 0) : d < 7 ? 1 : 0;
      mo.alert = (mo.alert || 0) + (want - (mo.alert || 0)) * Math.min(1, dt * 5);
      if (!mo.isBoss) {
        mo.model.group.rotation.x = -0.32 * mo.alert * (0.65 + 0.35 * Math.sin(t * 11 + mo.def.pos[0]));
        mo.model.group.position.x = mo.def.pos[0] + Math.sin(t * 22) * 0.025 * mo.alert;
        if (want && !mo.hissed && d < 5) { mo.hissed = true; this.h.sfx('hiss'); }
        if (!want) mo.hissed = false;
      } else {
        mo.model.group.rotation.x = -0.05 * mo.alert * Math.sin(t * 3);
      }
    }

    // spawn
    this.spawnT -= dt;
    const cap = player.z < -38 ? 2 : 3;
    if (this.spawnT <= 0) { this.spawnT = rand(9, 14); if (this.wraiths.length < cap) this.spawnWraith(player); }

    // wraiths
    for (const w of [...this.wraiths]) {
      w.born = Math.min(1, w.born + dt * 1.5);
      const dx = player.x - w.g.position.x, dz = player.z - w.g.position.z, d = Math.hypot(dx, dz);
      const sp = 1.5 + Math.min(1.2, this.d.monsters.filter((m) => !m.alive).length * 0.15);
      w.g.position.x += (dx / d) * sp * dt + Math.sin(t * 2 + w.ph) * 0.6 * dt;
      w.g.position.z += (dz / d) * sp * dt;
      w.g.position.y = 1.35 + Math.sin(t * 3 + w.ph) * 0.25;
      w.g.scale.setScalar(w.born * (1 + Math.sin(t * 8 + w.ph) * 0.06));
      w.ring.rotation.x = t * 3; w.ring.rotation.y = t * 2;
      if (d < 0.95 && w.born > 0.8) {
        this.killWraith(w, false);
        if (b.shield) { b.shield = false; this.h.toast('Shield absorbed the hit', 'good'); this.h.sfx('shield'); this.h.flash('rgba(87,240,255,0.25)'); }
        else { b.stun = 2; this.h.hit(); this.h.shake(0.7); this.h.flash('rgba(255,40,40,0.45)'); this.h.toast('Glitch hit! You are slowed'); }
      }
    }

    // bolts
    for (const bo of [...this.bolts]) {
      bo.life -= dt;
      bo.pos.addScaledVector(bo.vel, dt); bo.spr.position.copy(bo.pos);
      if (bo.life > 0) for (const w of this.wraiths) {
        if (w.born < 0.5) continue;
        const wp = w.g.position;
        if (Math.hypot(bo.pos.x - wp.x, bo.pos.y - wp.y, bo.pos.z - wp.z) < 0.75) { bo.life = 0; this.killWraith(w, true); break; }
      }
      if (bo.life <= 0 || !this.d.canStand(bo.pos.x, bo.pos.z, 0.01)) { this.root.remove(bo.spr); this.bolts = this.bolts.filter((x) => x !== bo); }
    }

    // orbs
    for (const o of [...this.orbs]) {
      o.life -= dt;
      o.g.position.y = (o.life > 1e8 ? 1.2 : 0.8) + Math.sin(t * 3 + o.ph) * 0.12;
      o.core.rotation.y = t * 2; o.core.rotation.x = t;
      o.halo.material.opacity = 0.6 + Math.sin(t * 4 + o.ph) * 0.3;
      if (Math.hypot(player.x - o.x, player.z - o.z) < 1.1) {
        this.root.remove(o.g); this.orbs = this.orbs.filter((x) => x !== o);
        this.d.particles.burst(o.x, 1, o.z, ORBS[o.type].color, 30, 2.5);
        if (o.type === 'haste') b.haste = Math.max(b.haste, 45);
        else if (o.type === 'shield') b.shield = true;
        this.h.orb(o.type); this.h.sfx('orb');
      } else if (o.life <= 0) { this.root.remove(o.g); this.orbs = this.orbs.filter((x) => x !== o); }
    }
  }
}