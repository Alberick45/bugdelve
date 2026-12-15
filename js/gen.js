// Dungeon generator: builds a different set of floors for every run from the puzzle bank.
//   buildDungeon({ seed, floors }) -> levels[]   (same shape as the hand-written levels in levels.js)
import { BANK1 } from './bank1.js';
import { BANK2 } from './bank2.js';
import { BANK3 } from './bank3.js';
import { LEVELS as CLASSIC } from './levels.js';

export const BANK = [...BANK1, ...BANK2, ...BANK3];

// ───────────── seeded random ─────────────
export function hashSeed(...parts) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  const s = parts.join(':');
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0) * 4294967296 + (h1 >>> 0);
}
export function makeRng(seed) {
  let a = Number(BigInt(Math.floor(seed)) % 4294967296n) >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const r = {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    float: (lo, hi) => lo + next() * (hi - lo),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
    shuffle: (arr) => { const a2 = arr.slice(); for (let i = a2.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [a2[i], a2[j]] = [a2[j], a2[i]]; } return a2; },
  };
  return r;
}

// ───────────── flavour pools ─────────────
const KINDS = ['beetle', 'spider', 'centipede', 'wasp', 'larva'];
const NOUN = { beetle: 'Beetle', spider: 'Spider', centipede: 'Crawler', wasp: 'Wasp', larva: 'Grub' };
const COLORS = [0x5d7a2e, 0x8a6a3a, 0xc9a227, 0x2c2f3a, 0x6b2a2a, 0xcfcfd8, 0x9a3b2a, 0x2b5d78, 0x39507a, 0x5a2a1a, 0x4a6a2a, 0x7a4a2a, 0x3a4a5a, 0x4a2a6a, 0x2a5a6a, 0x6a3a2a];
const GLOWS = [0xb6ff3c, 0xffd34a, 0xff5a2a, 0x9a6bff, 0xff6a3c, 0x57f0ff, 0xff4ad8, 0x4affea, 0xffe05a, 0x6ad4ff];
const BOSS_A = ['Null', 'Stack', 'Root', 'Syntax', 'Logic', 'Binary', 'Runtime', 'Heap', 'Kernel', 'Segfault', 'Lambda', 'Hex'];
const BOSS_B = ['Hydra', 'Colossus', 'Kraken', 'Titan', 'Daemon', 'Leviathan', 'Lich', 'Golem', 'Overseer', 'Wyrm', 'Behemoth'];
const PLACE_A = ['Whispering', 'Forgotten', 'Sunken', 'Burning', 'Hollow', 'Silent', 'Twisted', 'Frozen', 'Gilded', 'Shattered', 'Endless', 'Hidden', 'Rusted', 'Haunted'];
const PLACE_B = ['Crypt', 'Catacombs', 'Vault', 'Mines', 'Forge', 'Library', 'Tomb', 'Citadel', 'Canyon', 'Abyss', 'Cellar', 'Sanctum', 'Warren', 'Archive', 'Gallery'];
const INTROS = [
  'Something scuttles in the dark. Squash every bug to open the boss gate.',
  'The torches sputter. Fix the code, free the floor.',
  'Every creature here is a bug in disguise. Read the tests, then strike.',
  'The air smells of stale exceptions. Find the clues, then fix the code.',
  'Another floor, another set of broken functions. Stay sharp.',
  'The walls hum with unfinished code. Clear the hall, then face the boss.',
];
const THEME_POOL = CLASSIC.map((l) => l.theme);

const tierOf = (i, n) => 1 + Math.floor((i * 5) / n);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function expand(s, name) { return s.split('{fn}').join(name); }

function instantiate(entry, r, usedVariants) {
  const idx = [...entry.variants.keys()];
  const fresh = idx.filter((k) => !usedVariants.has(`${entry.id}:${k}`));
  const vi = r.pick(fresh.length ? fresh : idx);
  usedVariants.add(`${entry.id}:${vi}`);
  const v = entry.variants[vi];
  const name = r.pick(entry.names);
  const tests = v.tests.map(([call, expect, o = {}]) => ({ call: expand(call, name), expect: expand(expect, name), ...(o.setup ? { setup: expand(o.setup, name) } : {}), ...(o.raises ? { raises: o.raises } : {}) }));
  const cls = /^class (\w+)/m.exec(v.buggy);
  return {
    entry, name, tag: entry.tag, story: entry.story,
    task: expand(v.task, name), hint: expand(v.hint, name),
    code: expand(v.buggy, name), fixed: expand(v.fixed, name), tests,
    label: name ? `${name}()` : cls ? cls[1] : entry.tag,
  };
}

function pickEntries(r, tier, count, usedEntries, filter = () => true) {
  const near = BANK.filter((e) => Math.abs(e.tier - tier) <= 1 && filter(e));
  const exact = r.shuffle(near.filter((e) => e.tier === tier));
  const adj = r.shuffle(near.filter((e) => e.tier !== tier));
  const ordered = [...exact, ...adj];
  const fresh = ordered.filter((e) => !usedEntries.has(e.id));
  const stale = ordered.filter((e) => usedEntries.has(e.id));
  const out = [...fresh, ...stale].slice(0, count);
  out.forEach((e) => usedEntries.add(e.id));
  return out;
}

function jitterTheme(r, base) {
  const j = (v) => clamp(v + r.int(-12, 12), 40, 160);
  return {
    ...base,
    wall: base.wall.map(j), floor: base.floor.map(j),
    fogDensity: clamp(base.fogDensity + r.float(-0.008, 0.01), 0.035, 0.07),
  };
}

function makeLayout(r) {
  const pillarZ = [0, -8, -16, -24, -32].filter(() => !r.chance(0.2));
  const torchZ = [3, -5, -13, -21, -29, -32].map((z) => [r.chance(0.5) ? 1 : -1, z + r.int(-1, 1)]);
  return { pillarZ, torchZ, rubble: r.int(30, 80), beams: r.chance(0.8) };
}

function placeMonsters(r, monsters) {
  const zs = r.shuffle([-5, -13, -22]);
  monsters.forEach((m, k) => { m.pos = [clamp(r.float(-2.3, 2.3), -2.3, 2.3), zs[k] + r.int(-1, 1)]; });
}
function placeClues(r, clues) {
  const zs = r.shuffle([-9, -17, -26, -31]);
  clues.forEach((c, k) => { c.pos = [(r.chance(0.5) ? 1 : -1) * 4.7, zs[k]]; });
}

function creature(r, def) {
  def.kind = r.pick(KINDS);
  def.color = r.pick(COLORS);
  def.glow = r.pick(GLOWS);
}

function genLevel(r, i, n, used) {
  const tier = tierOf(i, n);
  const bossBugs = tier === 1 ? 3 : tier === 2 ? r.pick([3, 4]) : tier === 3 ? r.pick([3, 4]) : tier === 4 ? r.pick([4, 4, 5]) : r.pick([4, 5, 5]);
  const bossEntries = pickEntries(r, tier, bossBugs, used.entries, (e) => e.boss);
  const minionEntries = pickEntries(r, tier, 2, used.entries);
  const fogEntry = pickEntries(r, tier, 1, used.entries, (e) => e.fog)[0] || pickEntries(r, tier, 1, used.entries)[0];
  const place = `${r.pick(PLACE_A)} ${r.pick(PLACE_B)}`;
  const id = i + 1;

  const minions = [...minionEntries, fogEntry].map((e, k) => {
    const inst = instantiate(e, r, used.variants);
    const fog = k === 2;
    const def = {
      id: `f${id}m${k + 1}`, name: '', fog,
      title: fog ? `The Hidden ${inst.tag} Problem (print debugging!)` : `The ${inst.tag} Problem`,
      story: inst.story, task: inst.task, code: inst.code, fixed: inst.fixed,
      tests: inst.tests.map((t) => (fog ? { ...t, hidden: true } : t)),
      hint: inst.hint, tag: inst.tag,
    };
    creature(r, def);
    def.name = `${inst.tag} ${NOUN[def.kind]}`;
    return def;
  });

  const bossInst = r.shuffle(bossEntries).map((e) => instantiate(e, r, used.variants));
  const boss = {
    id: `f${id}boss`, name: `${r.pick(BOSS_A)} ${r.pick(BOSS_B)}`, kind: 'boss', color: r.pick(COLORS), glow: r.pick(GLOWS), pos: [0, -52],
    bugs: bossInst.length,
    title: 'Boss: several bugs, one head each', story: `${bossInst.length} heads, ${bossInst.length} bugs. Slay every head to proceed.`,
    task: bossInst.map((b) => b.task).join('\n'),
    code: bossInst.map((b) => b.code).join('\n\n'),
    fixed: bossInst.map((b) => b.fixed).join('\n\n'),
    tests: bossInst.flatMap((b, g) => b.tests.map((t) => ({ ...t, group: g, label: b.label }))),
    headNames: bossInst.map((b) => b.label),
    hint: bossInst.map((b) => b.hint).join(' · '), tag: 'Boss',
  };
  boss.title = `Boss: ${boss.name}`;
  boss.name = boss.name;

  const clues = [...minions, boss].map((m, k) => ({ id: `f${id}c${k + 1}`, for: m.id, text: m.hint }));
  placeMonsters(r, minions);
  placeClues(r, clues);

  const topics = [...new Set([...minions.map((m) => m.tag), ...bossInst.map((b) => b.tag)])].slice(0, 4).join(', ');
  return {
    id, name: place, subtitle: `Floor ${id} · ${topics}`, intro: r.pick(INTROS),
    theme: jitterTheme(r, r.pick(THEME_POOL)), texSeed: r.int(1, 99999),
    layout: makeLayout(r), monsters: minions, boss, clues, generated: true,
  };
}

function adaptClassic(r, src, i) {
  const l = structuredClone(src);
  l.id = i + 1;
  l.subtitle = `Floor ${i + 1} · ${(src.subtitle.split('·')[1] || '').trim()}`;
  l.theme = jitterTheme(r, l.theme);
  l.texSeed = r.int(1, 99999);
  l.layout = makeLayout(r);
  placeMonsters(r, l.monsters);
  placeClues(r, l.clues);
  return l;
}

/**
 * Build `floors` levels. Difficulty rises with depth (tier 1..5 spread over the floors).
 * Same seed => same dungeon (so players of a "shared" dungeon see identical floors).
 */
export function buildDungeon({ seed, floors }) {
  const r = makeRng(seed);
  const used = { entries: new Set(), variants: new Set() };
  const classicUsed = new Set();
  const out = [];
  for (let i = 0; i < floors; i++) {
    const tier = tierOf(i, floors);
    const candidates = [2 * (tier - 1), 2 * (tier - 1) + 1].filter((k) => !classicUsed.has(k));
    if (candidates.length && r.chance(0.22)) {
      const k = r.pick(candidates);
      classicUsed.add(k);
      out.push(adaptClassic(r, CLASSIC[k], i));
    } else out.push(genLevel(r, i, floors, used));
  }
  return out;
}
/**
 * Endless mode: floors are generated one at a time, forever. Difficulty ramps up slowly (tier 5 from about floor 13),
 * and from floor 10 on bosses carry an extra bug or two.
 */
export function endlessGenerator(seed) {
  const used = { entries: new Set(), variants: new Set() };
  return (i) => {
    const r = makeRng(hashSeed(seed, 'endless', i));
    const k = Math.min(9, Math.floor(i * 0.72));
    const lvl = genLevel(r, k, 10, used);
    lvl.id = i + 1;
    lvl.subtitle = `Floor ${i + 1} · ${lvl.subtitle.split('·')[1]?.trim() || ''}`;
    return lvl;
  };
}