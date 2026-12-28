// Dungeon generator: builds a different set of floors for every run from the puzzle bank.
//   buildDungeon({ seed, floors }) -> levels[]   (same shape as the hand-written levels in levels.js)
import { BANK0 } from './bank0.js';
import { BANK1 } from './bank1.js';
import { BANK2 } from './bank2.js';
import { BANK3 } from './bank3.js';
import { BANK4 } from './bank4.js';
import { LEVELS as CLASSIC } from './levels.js';

export const BANK = [...BANK0, ...BANK1,...BANK2, ...BANK3, ...BANK4];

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

/**
 * The curriculum ramp. Floor 1 is always the warm-up (tier 0: variables, maths, if/else), then tiers climb
 * step by step: 1 loops & strings, 2 dicts, 3 classes & recursion, 4 slicing & errors, 5 algorithms.
 */
export const tierForFloor = (i, n) => Math.round((i * Math.min(5, n - 1)) / Math.max(1, n - 1));
// hand-written floors (indexes into CLASSIC) that belong to each tier; none are beginner enough for the warm-up
const CLASSIC_BY_TIER = [[], [0], [1], [2, 3, 4], [5, 6, 7], [8, 9]];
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

// Never picks above the floor's tier. When the tier runs short it reaches one tier DOWN (then repeats), not up.
// `recent` (solo play) holds puzzles the player met in earlier runs: they go to the back of their tier's queue.
function pickEntries(r, tier, count, usedEntries, filter = () => true, onFloor = new Set(), recent = new Set()) {
  const near = BANK.filter((e) => e.tier <= tier && e.tier >= tier - 1 && filter(e) && !onFloor.has(e.id));
  const unseenFirst = (list) => r.shuffle(list).sort((a, b) => recent.has(a.id) - recent.has(b.id));
  const exact = unseenFirst(near.filter((e) => e.tier === tier));
  const lower = unseenFirst(near.filter((e) => e.tier !== tier));
  const ordered = [...exact, ...lower];
  const fresh = ordered.filter((e) => !usedEntries.has(e.id));
  const stale = ordered.filter((e) => usedEntries.has(e.id));
  const out = [...fresh, ...stale].slice(0, count);
  out.forEach((e) => { usedEntries.add(e.id); onFloor.add(e.id); });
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
  // two side chambers branch off the hall, placed between the pillars
  const alcoves = r.shuffle([-12, -20, -28]).slice(0, 2).map((z) => ({ z, side: r.chance(0.5) ? 1 : -1 }));
  return { pillarZ, torchZ, alcoves, rubble: r.int(30, 80), beams: r.chance(0.8) };
}

function placeMonsters(r, monsters) {
  const zs = r.shuffle([-5, -13, -22]);
  monsters.forEach((m, k) => { m.pos = [clamp(r.float(-2.3, 2.3), -2.3, 2.3), zs[k] + r.int(-1, 1)]; });
}
// scrolls hide in the side chambers first; the rest stand along the hall walls
function placeClues(r, clues, alcoves = []) {
  const zs = r.shuffle([-7, -16, -24, -32]);
  r.shuffle(clues).forEach((c, k) => {
    if (alcoves[k]) c.pos = [alcoves[k].side * 8.4, alcoves[k].z];
    else c.pos = [(r.chance(0.5) ? 1 : -1) * 4.7, zs[k]];
  });
}

function creature(r, def) {
  def.kind = r.pick(KINDS);
  def.color = r.pick(COLORS);
  def.glow = r.pick(GLOWS);
}

function genLevel(r, i, tier, used) {
  const bossBugs = tier === 0 ? 2 : tier === 1 ? 3 : tier <= 3 ? r.pick([3, 4]) : tier === 4 ? r.pick([4, 4, 5]) : r.pick([4, 5, 5]);
  const onFloor = new Set();
  const bossEntries = pickEntries(r, tier, bossBugs, used.entries, (e) => e.boss, onFloor, used.recent);
  const minionEntries = pickEntries(r, tier, 2, used.entries, undefined, onFloor, used.recent);
  // hidden-test "fog" beasts only appear once the player has met loops and strings
  const foggy = tier >= 2;
  const third = (foggy && pickEntries(r, tier, 1, used.entries, (e) => e.fog, onFloor, used.recent)[0]) || pickEntries(r, tier, 1, used.entries, undefined, onFloor, used.recent)[0];
  const place = `${r.pick(PLACE_A)} ${r.pick(PLACE_B)}`;
  const id = i + 1;

  const minions = [...minionEntries, third].map((e, k) => {
    const inst = instantiate(e, r, used.variants);
    const fog = foggy && k === 2 && e.fog;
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
    headNames: bossInst.map((b) => b.label), headTags: bossInst.map((b) => b.tag),
    hint: bossInst.map((b) => b.hint).join(' · '), tag: 'Boss',
  };
  boss.title = `Boss: ${boss.name}`;

  const clues = [...minions, boss].map((m, k) => ({ id: `f${id}c${k + 1}`, for: m.id, text: m.hint }));
  const layout = makeLayout(r);
  placeMonsters(r, minions);
  placeClues(r, clues, layout.alcoves);

  const topics = [...new Set([...minions.map((m) => m.tag), ...bossInst.map((b) => b.tag)])].slice(0, 4).join(', ');
  const flavour = r.pick(INTROS);
  const intro = tier === 0 ? 'A warm-up floor: variables, maths and if statements. Walk up to a creature and fix its code.' : flavour;
  return {
    id, name: place, subtitle: `Floor ${id} · ${topics}`, intro,
    theme: jitterTheme(r, r.pick(THEME_POOL)), texSeed: r.int(1, 99999),
    layout, monsters: minions, boss, clues, generated: true, entryIds: [...onFloor],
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
  placeClues(r, l.clues, l.layout.alcoves);
  return l;
}

/**
 * Build `floors` levels. Difficulty rises with depth (tier 0 on floor 1, up to tier 5).
 * Same seed => same dungeon (so players of a "shared" dungeon see identical floors).
 */
export function buildDungeon({ seed, floors, recent = [] }) {
  const r = makeRng(seed);
  const used = { entries: new Set(), variants: new Set(), recent: new Set(recent) };
  const classicUsed = new Set();
  const out = [];
  for (let i = 0; i < floors; i++) {
    const tier = tierForFloor(i, floors);
    const candidates = CLASSIC_BY_TIER[tier].filter((k) => !classicUsed.has(k));
    if (candidates.length && r.chance(0.22)) {
      const k = r.pick(candidates);
      classicUsed.add(k);
      out.push(adaptClassic(r, CLASSIC[k], i));
    } else out.push(genLevel(r, i, tier, used));
  }
  return out;
}
/**
 * Endless mode: floors are generated one at a time, forever. Difficulty ramps up slowly from the warm-up tier
 * (tier 5 from about floor 11).
 */
export function endlessGenerator(seed, recent = []) {
  const used = { entries: new Set(), variants: new Set(), recent: new Set(recent) };
  return (i) => {
    const r = makeRng(hashSeed(seed, 'endless', i));
    const lvl = genLevel(r, i, Math.min(5, Math.ceil(i * 0.42)), used);
    lvl.id = i + 1;
    lvl.subtitle = `Floor ${i + 1} · ${lvl.subtitle.split('·')[1]?.trim() || ''}`;
    return lvl;
  };
}