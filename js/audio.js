// Procedural audio: all sound effects and music are synthesised with the Web Audio API (no audio files).
// Call audio.unlock() from a user gesture; everything is silent until then (browser autoplay rules).
const KEY = 'bugdelve.sound';
const KEY_MUSIC = 'bugdelve.music';
const KEY_FX = 'bugdelve.fx';
const MODES = {
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  pent: [0, 2, 4, 7, 9],
  major: [0, 2, 4, 5, 7, 9, 11],
};
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp01 = (v) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.level = 2; // legacy
    this.musicVol = 0.7;
    this.sfxVol = 0.8;
    try {
      const m = localStorage.getItem(KEY_MUSIC); const f = localStorage.getItem(KEY_FX); const v = localStorage.getItem(KEY);
      if (m !== null || f !== null) { this.musicVol = m !== null ? clamp01(Number(m)) : 0.7; this.sfxVol = f !== null ? clamp01(Number(f)) : 0.8; }
      else if (v !== null) { const l = Math.max(0, Math.min(2, Number(v))); this.musicVol = l === 2 ? 0.7 : 0; this.sfxVol = l >= 1 ? 0.8 : 0; }
    } catch {}
    this.theme = null;
    this.intensity = 0;
    this.duck = 1;
    this.listeners = [];
  }

  /** Create the AudioContext (must be called from a click/tap/key). Safe to call repeatedly. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const c = this.ctx;
      this.master = c.createGain(); this.master.gain.value = 0.9;
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
      this.master.connect(comp); comp.connect(c.destination);
      this.musicBus = c.createGain(); this.sfxBus = c.createGain();
      this.musicBus.connect(this.master); this.sfxBus.connect(this.master);
      // small reverb from decaying noise
      const len = Math.floor(c.sampleRate * 1.8), buf = c.createBuffer(2, len, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5); }
      this.verb = c.createConvolver(); this.verb.buffer = buf;
      this.verbGain = c.createGain(); this.verbGain.gain.value = 0.35;
      this.verb.connect(this.verbGain); this.verbGain.connect(this.master);
      this.noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const nd = this.noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
      this.apply();
      this.nextBeat = c.currentTime + 0.1;
      this.beat = 0;
      setInterval(() => this.tick(), 90);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  setLevel(l) {
    this.level = Math.max(0, Math.min(2, Number(l)));
    this.musicVol = this.level === 2 ? 0.7 : 0;
    this.sfxVol = this.level >= 1 ? 0.8 : 0;
    this.persist(); this.apply(); this.emit();
  }
  setMusic(v) { this.musicVol = clamp01(v); this.persist(); this.apply(); this.emit(); }
  setSfx(v) { this.sfxVol = clamp01(v); this.persist(); this.apply(); this.emit(); }
  persist() { try { localStorage.setItem(KEY_MUSIC, String(this.musicVol)); localStorage.setItem(KEY_FX, String(this.sfxVol)); localStorage.setItem(KEY, String(this.musicVol > 0 ? 2 : this.sfxVol > 0 ? 1 : 0)); } catch {} }
  cycle() { this.setLevel(this.level === 2 ? 1 : this.level === 1 ? 0 : 2); return this.level; }
  onChange(f) { this.listeners.push(f); }
  emit() { this.listeners.forEach((f) => f(this.level)); }
  label() { if (this.musicVol <= 0 && this.sfxVol <= 0) return 'MUTED'; if (this.musicVol <= 0) return 'SFX ONLY'; return 'SOUND ON'; }

  apply() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.musicBus.gain.setTargetAtTime(this.musicVol * 0.7 * this.duck, t, 0.15);
    this.sfxBus.gain.setTargetAtTime(this.sfxVol, t, 0.05);
  }
  /** Lower the music while the code editor is open. */
  setDuck(d) { this.duck = d; this.apply(); }

  // ───────────────── building blocks ─────────────
  osc(type, f, t, dur, vol = 0.2, { to, bus, verb = 0, detune = 0, attack = 0.005 } = {}) {
    const c = this.ctx;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune;
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || this.sfxBus);
    if (verb) { const s = c.createGain(); s.gain.value = verb; g.connect(s); s.connect(this.verb); }
    o.start(t); o.stop(t + dur + 0.05);
    return g;
  }
  noise(t, dur, vol, { type = 'lowpass', f = 800, to, q = 1, bus } = {}) {
    const c = this.ctx;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (to) fl.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(bus || this.sfxBus);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  // ───────────────── sound effects ─────────────────
  play(name, arg) {
    if (!this.ctx || this.sfxVol <= 0 || this.ctx.state !== 'running') return;
    const fn = this.fx[name];
    if (fn) fn.call(this, this.ctx.currentTime, arg);
  }

  get fx() {
    return FX;
  }

  // ───────────────── music ─────────────────
  /** theme: 'menu' | 'lobby' | { floor, seed } */
  setTheme(theme) {
    const key = typeof theme === 'string' ? theme : `f${theme.floor}:${theme.seed}`;
    if (this.themeKey === key) return;
    this.themeKey = key;
    let p;
    if (theme === 'bonus') p = { root: 52, mode: 'major', bpm: 118, pad: false, arp: 0.9, drums: 0.8, bright: 1.2, oct: 1, warm: true };
    else if (theme === 'menu') p = { root: 45, mode: 'minor', bpm: 62, pad: true, arp: 0.55, drums: 0, bright: 0.6, oct: 0 };
    else if (theme === 'lobby') p = { root: 53, mode: 'pent', bpm: 84, pad: true, arp: 0.7, drums: 0.5, bright: 1, oct: 1, warm: true };
    else {
      let s = (theme.seed * 2654435761 + theme.floor * 97) >>> 0;
      const r = () => { s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0; return s / 4294967296; };
      const modes = ['minor', 'dorian', 'phrygian', 'minor'];
      p = { root: 38 + Math.floor(r() * 9), mode: modes[Math.floor(r() * modes.length)], bpm: 66 + Math.floor(r() * 22) + theme.floor * 1.5, pad: true, arp: 0.35 + r() * 0.35, drums: 0.15 + Math.min(0.5, theme.floor * 0.04), bright: 0.5 + r() * 0.4, oct: 0 };
    }
    this.theme = p;
    this.beat = 0;
    if (this.ctx) this.nextBeat = this.ctx.currentTime + 0.2;
  }
  setIntensity(v) { this.intensity = v; }
  stopMusic() { this.theme = null; this.themeKey = null; }

  tick() {
    const c = this.ctx;
    if (!c || c.state !== 'running' || !this.theme || this.musicVol <= 0) { if (c && this.nextBeat < c.currentTime) this.nextBeat = c.currentTime + 0.1; return; }
    while (this.nextBeat < c.currentTime + 0.3) {
      this.scheduleBeat(this.nextBeat, this.beat);
      const bpm = this.theme.bpm * (1 + this.intensity * 0.25);
      this.nextBeat += 60 / bpm / 2; // eighth notes
      this.beat++;
    }
  }

  scheduleBeat(t, i) {
    const th = this.theme, c = this.ctx;
    const scale = MODES[th.mode];
    const eighth = 30 / (th.bpm * (1 + this.intensity * 0.25));
    const bar = i % 32; // 4 beats * 8 eighths
    const deg = (k) => th.root + 12 * th.oct + scale[((k % scale.length) + scale.length) % scale.length] + 12 * Math.floor(k / scale.length);
    // chord progression per bar (scale degrees)
    const prog = th.warm ? [0, 3, 4, 0] : [0, 5, 3, 4];
    const chordRoot = prog[Math.floor(bar / 8) % 4];
    if (bar % 8 === 0) {
      // bass + pad
      this.osc('sawtooth', mtof(deg(chordRoot) - 12), t, eighth * 8, 0.16, { bus: this.musicBus, attack: 0.08 });
      if (th.pad) [0, 2, 4].forEach((k, n) => {
        this.osc('triangle', mtof(deg(chordRoot + k) + 12 * (th.warm ? 0 : 0)), t, eighth * 8.5, 0.07, { bus: this.musicBus, verb: 0.5, detune: (n - 1) * 8, attack: 0.4 });
      });
    }
    // arpeggio / melody pluck
    if (Math.random() < th.arp * (bar % 2 === 0 ? 1 : 0.55)) {
      const k = chordRoot + [0, 2, 4, 7, 9, 4, 2][Math.floor(Math.random() * 7)];
      this.osc(th.warm ? 'triangle' : 'sine', mtof(deg(k) + 12), t, eighth * 3, 0.11 * th.bright, { bus: this.musicBus, verb: 0.6 });
    }
    // soft percussion
    const d = th.drums + this.intensity * 0.4;
    if (d > 0.05) {
      if (bar % 8 === 0 || (this.intensity > 0.5 && bar % 8 === 4)) this.osc('sine', 120, t, 0.18, 0.28 * Math.min(1, d + 0.3), { to: 40, bus: this.musicBus });
      if (bar % 4 === 2 && Math.random() < d + 0.2) this.noise(t, 0.05, 0.05 * (d + 0.5), { type: 'highpass', f: 6000, bus: this.musicBus });
    }
    // slow dungeon ambience: low rumble swell every 4 bars
    if (!th.warm && bar === 0 && (Math.floor(i / 32) % 4 === 0)) this.noise(t, eighth * 28, 0.05, { type: 'lowpass', f: 160, to: 90, bus: this.musicBus });
  }
}

// ───────────────── effect recipes ─────────────────
const FX = {
  click(t) { this.osc('square', 900, t, 0.04, 0.05); },
  hover(t) { this.osc('sine', 1200, t, 0.03, 0.03); },
  step(t) { this.noise(t, 0.09, 0.07, { type: 'bandpass', f: rnd(150, 230), q: 1.2 }); this.osc('sine', rnd(70, 90), t, 0.08, 0.08, { to: 45 }); },
  clue(t) { [880, 1320, 1760].forEach((f, i) => this.osc('sine', f, t + i * 0.07, 0.35, 0.12, { verb: 0.6 })); },
  open(t) { this.noise(t, 0.18, 0.08, { type: 'bandpass', f: 2500, to: 900 }); this.osc('sine', 330, t, 0.15, 0.05); },
  pass(t) { [523, 659, 784, 1047].forEach((f, i) => this.osc('triangle', f, t + i * 0.08, 0.3, 0.13, { verb: 0.3 })); },
  fail(t) { this.osc('sawtooth', 170, t, 0.28, 0.14, { to: 80 }); this.osc('square', 120, t, 0.22, 0.07, { to: 60 }); },
  error(t) { this.osc('square', 220, t, 0.12, 0.1); this.osc('square', 165, t + 0.12, 0.2, 0.1); },
  slay(t) {
    this.noise(t, 0.5, 0.35, { type: 'lowpass', f: 3000, to: 200 });
    this.osc('square', 440, t, 0.35, 0.13, { to: 55 });
    [784, 988, 1319, 1568].forEach((f, i) => this.osc('sine', f, t + 0.12 + i * 0.06, 0.5, 0.1, { verb: 0.7 }));
  },
  head(t) {
    this.noise(t, 0.6, 0.4, { type: 'lowpass', f: 1800, to: 120 });
    this.osc('sawtooth', 200, t, 0.5, 0.2, { to: 40 });
    this.osc('sine', 80, t, 0.6, 0.3, { to: 30 });
  },
  boss(t) {
    this.noise(t, 2.2, 0.45, { type: 'lowpass', f: 2500, to: 60 });
    [110, 164, 220].forEach((f, i) => this.osc('sawtooth', f, t + i * 0.05, 2.0, 0.14, { to: f / 4 }));
    [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.osc('triangle', f, t + 0.6 + i * 0.11, 1.0, 0.1, { verb: 0.8 }));
  },
  gate(t) {
    this.noise(t, 1.8, 0.28, { type: 'lowpass', f: 300, to: 700, q: 3 });
    this.osc('sawtooth', 55, t, 1.8, 0.2, { to: 70 });
    for (let i = 0; i < 6; i++) this.noise(t + i * 0.28, 0.08, 0.2, { type: 'bandpass', f: 1200, q: 4 });
  },
  portal(t) { [196, 294, 392, 587, 784].forEach((f, i) => this.osc('sine', f, t + i * 0.18, 2.2, 0.1, { verb: 0.9, attack: 0.5 })); },
  descend(t) { this.noise(t, 1.1, 0.3, { type: 'bandpass', f: 300, to: 3500, q: 1.2 }); this.osc('sine', 600, t, 0.9, 0.12, { to: 100 }); },
  tick(t) { this.osc('sine', 880, t, 0.12, 0.14); },
  go(t) { [523, 659, 784, 1047].forEach((f) => this.osc('square', f, t, 0.7, 0.07, { verb: 0.4 })); },
  chat(t) { this.osc('sine', 700, t, 0.08, 0.08, { to: 1000 }); },
  join(t) { this.osc('sine', 660, t, 0.18, 0.1, { verb: 0.4 }); this.osc('sine', 880, t + 0.1, 0.25, 0.1, { verb: 0.4 }); },
  leave(t) { this.osc('sine', 660, t, 0.18, 0.08); this.osc('sine', 440, t + 0.1, 0.25, 0.08); },
  finish(t) {
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.osc('triangle', f, t + i * 0.13, 0.5, 0.15, { verb: 0.6 }));
    this.noise(t, 0.3, 0.1, { type: 'highpass', f: 5000 });
  },
  rumble(t) { this.noise(t, 0.9, 0.3, { type: 'lowpass', f: 140, to: 60 }); },
  toast(t) { this.osc('sine', 1000, t, 0.06, 0.05); },
  spawn(t) { this.osc('sawtooth', 90, t, 0.5, 0.08, { to: 300, verb: 0.5 }); this.noise(t, 0.4, 0.05, { type: 'bandpass', f: 600, to: 2400, q: 4 }); },
  bolt(t) { this.osc('square', 1400, t, 0.12, 0.07, { to: 300 }); this.noise(t, 0.08, 0.05, { type: 'highpass', f: 4000 }); },
  zap(t) { this.noise(t, 0.3, 0.2, { type: 'bandpass', f: 3000, to: 400, q: 3 }); this.osc('sawtooth', 600, t, 0.25, 0.12, { to: 60 }); this.osc('sine', 1568, t + 0.1, 0.25, 0.09, { verb: 0.5 }); },
  hurt(t) { this.osc('sawtooth', 220, t, 0.4, 0.2, { to: 50 }); this.noise(t, 0.35, 0.18, { type: 'lowpass', f: 900, to: 100 }); },
  hiss(t) { this.noise(t, 0.4, 0.08, { type: 'highpass', f: 3500, to: 7000 }); },
  roar(t) { this.noise(t, 1.4, 0.35, { type: 'lowpass', f: 700, to: 90 }); this.osc('sawtooth', 70, t, 1.3, 0.25, { to: 38 }); this.osc('sawtooth', 73, t, 1.3, 0.2, { to: 40 }); },
  shield(t) { [880, 1320].forEach((f, i) => this.osc('sine', f, t + i * 0.05, 0.4, 0.1, { verb: 0.7 })); },
  orb(t) { [660, 880, 1320, 1760].forEach((f, i) => this.osc('triangle', f, t + i * 0.05, 0.3, 0.1, { verb: 0.5 })); },
  shoot(t) { this.noise(t, 0.2, 0.08, { type: 'bandpass', f: 600, to: 1800, q: 1 }); },
  rim(t) { this.osc('triangle', 780, t, 0.25, 0.14, { to: 640 }); this.osc('square', 1560, t, 0.06, 0.05); },
  board(t) { this.osc('sine', 150, t, 0.15, 0.25, { to: 90 }); this.noise(t, 0.08, 0.1, { type: 'lowpass', f: 900 }); },
  bounce(t) { this.osc('sine', 130, t, 0.14, 0.22, { to: 60 }); },
  swish(t) { this.noise(t, 0.35, 0.16, { type: 'highpass', f: 2500, to: 6000 }); [784, 988, 1175].forEach((f, i) => this.osc('triangle', f, t + 0.05 + i * 0.07, 0.3, 0.09, { verb: 0.4 })); },
  basket(t) { this.noise(t, 0.25, 0.1, { type: 'highpass', f: 2000 }); [659, 880].forEach((f, i) => this.osc('triangle', f, t + i * 0.07, 0.3, 0.1)); },
  miss(t) { this.osc('sine', 300, t, 0.25, 0.08, { to: 180 }); },
  buzzer(t) { this.osc('square', 190, t, 0.9, 0.16); this.osc('square', 196, t, 0.9, 0.1); },
  powerup(t) { [392, 523, 659, 784, 1047, 1319].forEach((f, i) => this.osc('square', f, t + i * 0.06, 0.25, 0.07, { verb: 0.3 })); },
  whoosh(t) { this.noise(t, 0.7, 0.18, { type: 'bandpass', f: 400, to: 4000, q: 1.5 }); },
  thud(t) { this.osc('sine', 90, t, 0.35, 0.3, { to: 35 }); this.noise(t, 0.2, 0.12, { type: 'lowpass', f: 400 }); },
  pop(t) { this.osc('sine', 500, t, 0.08, 0.08, { to: 900 }); },
};

export const audio = new AudioEngine();