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