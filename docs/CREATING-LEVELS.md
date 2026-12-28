# Creating levels and monsters

All content lives in `js/levels.js` (floors 1-5), `js/levels_b.js` (6-7), `js/levels_c.js` (8-9) and `js/levels_d.js` (10);
`levels.js` concatenates them into `LEVELS`. A dungeon with N floors uses `LEVELS[0..N-1]`, so keep the list ordered
by difficulty and add new floors at the end (the server caps floors at 10: raise `MAX_FLOORS` in `server.js` and the
slider in `index.html` if you add more).

## Level shape

    {
      id: 11, name: 'Floor name', subtitle: 'Level 11 · Topic', intro: 'Shown on the level card.',
      theme: { wall: [r,g,b], floor: [r,g,b], fog: 0x0b0907, fogDensity: 0.05,
               torch: 0xff9a3c, ambient: 0x3a2a1c, accent: 0xffb35c, lava: false },
      monsters: [ m1, m2, m3 ],      // normally 3 small bugs
      boss: { ... },
      clues: [ one per monster + one for the boss ],
    }

### Small monster
    {
      id: 'l11m1', name: 'Display Name', kind: 'beetle',   // beetle | spider | centipede | wasp | larva
      color: 0x5d7a2e, glow: 0xb6ff3c, pos: [-1.8, -5],     // pos = [x, z] in the hall (z from +8 to -34)
      fog: true,                                           // optional: marks a hidden-test monster
      title: 'The Missing Number', story: 'Flavour text.',
      task: 'What the function must do, precisely.',
      code: `def numbers_up_to(n): ...`,                     // the buggy program shown to the player
      tests: [ T('numbers_up_to(3)', '[1, 2, 3]') ],
    }

Station positions used by the existing floors: `[-1.8,-5]`, `[2,-13]`, `[-1.5,-22]` (keep monsters off the pillars at x = +-4.3).

### Boss
Same fields plus `kind: 'boss'`, `pos: [0, -52]`, `bugs: N` (3 to 5 works best), `headNames: [...]` (N labels) and every
test carries `group: 0..N-1` (which head it belongs to). A head dies when **all** tests of its group pass.

### Clue
    { id: 'l11c1', for: 'l11m1', pos: [4.7, -9], text: 'Hint text.' }
Use the pedestal slots `[4.7,-9]`, `[-4.7,-17]`, `[4.7,-26]` and `[-4.7,-31]`.

## Writing tests
`const T = (call, expect, opts) => ({ call, expect, ...opts })`

| Field | Meaning |
|---|---|
| `call` | Python **expression** evaluated after the player's code (fresh namespace per test) |
| `expect` | Python expression for the expected value, compared with `==` (ints and floats compare by value) |
| `setup` | Python statements run before `call` (use `\n`; may define helpers, create objects, monkey-patch the player's globals) |
| `raises` | exception class name that `call` must raise (then `expect` is ignored) |
| `hidden` | hide `call` and expected value in the UI (use for fog monsters: set it on every test) |
| `group` | boss head index |
| `label` | friendly name shown in the test list |

Good practice:
- One bug per head, and tests that fail **only** because of that bug. To isolate a function from the others use `setup`
  to replace dependencies, e.g. `setup: "caesar_decode = lambda t, s: 'x'"` (see floor 3 boss).
- Include a test the buggy code *passes* (shows the function mostly works) and tests it fails.
- Avoid `${` and backticks inside the Python code (the sources are JS template literals); use `\${` if you need `${`.
- Avoid tests that take more than a fraction of a second (the whole run has a 5 s cap).

## Reference solutions and validation
Add a fixed version of every monster to `tools/solutions*.mjs` (`SOLUTIONS['l11m1'] = ...` / `SOLUTIONS_B`), then run

    node tools/validate.mjs

which proves for each monster that the buggy code fails, the solution passes all tests, and for bosses that every group
fails in the buggy version. CI-friendly: exit code 1 on any problem.

## Themes and visuals
`theme.wall` / `theme.floor` are base RGB values for the procedural brick / flagstone textures; `fog` and
`fogDensity` set mood; `torch` colours the flames and their lights; `ambient` tints the hemisphere light; `accent` colours
the portal and dust; `lava: true` adds glowing lava channels beside the hall.

## Adding a new creature shape
Add a builder in `js/monsters.js` (return `{ group, eyes, update(t, dt) }`, face +Z) and register it in
`buildMonster`'s `switch`. Boss heads are produced by the `boss(color, glow, heads)` builder.
---

# The puzzle bank and dungeon generator (what players actually get)

Every run is **generated**: `buildDungeon({ seed, floors })` in `js/gen.js` assembles N floors from the *puzzle bank*
(`js/bank0.js` to `bank4.js`), so no two dungeons are alike. The hand-written floors above remain in the pool
(about a 1 in 4 chance per floor after the first, adapted to the new theme/layout).

## What varies
- **Puzzles:** per floor, 3 small bugs and a boss made of 2 to 5 independent single-bug functions drawn from the bank.
  Difficulty is a curve over depth (`tierForFloor`): floor 1 is always the tier 0 warm-up (variables, maths, `if`/`else`),
  then tiers climb to 5 (tier 1 = loops/strings ... tier 5 = generators, decorators, algorithms). When a tier runs out the
  generator reaches one tier down, never up. Hidden-test "fog" monsters start at tier 2.
- **Variants & names:** an entry has several *variants* (different bug, different task) and a pool of function *names*.
- **Creatures:** shape (beetle, spider, centipede, wasp, larva), body colour, glow colour and names are random.
- **Layout:** monster stations, clue pedestals (either side), pillar rows, torch positions, rubble, theme palette (with RGB
  jitter), fog density, floor/wall texture seeds, level and boss names, intro text.
- **Per player or shared:** the room's `mode` decides whether all players use the same seed (`shared`) or each uses
  `hashSeed(room.seed, playerId)` (`unique`).

Current size: **61 entries, 176 entry/variant/name combinations**, plus the 10 hand-written floors. Multiplied by the random
combinations of 3 + 3..5 puzzles per floor and 5-10 floors, the number of distinct dungeons is astronomically large.

## Adding a puzzle to the bank
Open the bank file for the tier and add an entry:

    E('id', tier, ['name_a', 'name_b'], 'Tag', 'story shown in the editor', [
      V('{fn}(x) must do ...',           // task text
        'hint shown after finding the clue',
        `def {fn}(x): ...buggy...`,      // buggy code
        `def {fn}(x): ...fixed...`,      // reference solution
        [['{fn}(1)', '2'], ['{fn}(0)', '0'], ['{fn}(5)', 'None', { raises: 'ValueError' }]]),  // [call, expect, {setup, raises}]
    ], { fog: true /* good as a hidden-test monster */, boss: true /* may be one head of a boss */ })

Rules:
- `{fn}` is replaced by one of the `names`. Use `['']` for classes (the class names are then fixed in the code) and keep
  every function name **unique across the whole bank** (validated), because bosses combine several entries into one file.
- One bug per variant. The buggy code must fail at least one test and the fixed code must pass all of them.
- Avoid f-strings and the sequence `${` in the Python code (the sources are JS template literals).
- `fixed` ships to the browser with the rest of the bank (it is needed to prove solvability); it is never shown in the UI.

## Validating
    node tools/validate-variants.mjs [dungeons]

Checks **every** entry x variant x name (buggy fails, fixed passes) and then generates N random dungeons (default 40) and
re-checks every monster and every boss head. `node tools/validate.mjs` still validates the hand-written floors.