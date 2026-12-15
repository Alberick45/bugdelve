# Architecture

Bugdelve is a no-build web app: plain ES modules in the browser, one Node file on the server. There is no bundler,
framework or image asset; all 3D content and textures are generated in code.

    browser                                        server (server.js)
    ───────                                        ──────────────────
    index.html + style.css                         HTTP: serves /, /js, /vendor, style.css, /healthz
    js/main.js  (renderer, state machine)  <──ws──> WebSocket /ws: rooms, countdown, leaderboard
      ├ dungeon.js / monsters.js / textures.js
      ├ lobby.js (waiting room)
      ├ editor.js ─ pyrunner.js ─ pyworker.js (Pyodide in a Web Worker)
      ├ ui.js (menu, panels)  net.js  touch.js  config.js
      └ levels.js, levels_b/c/d.js (content)

## Client modules

| File | Responsibility |
|---|---|
| `js/main.js` | Creates the Three.js renderer + post-processing, owns the **state machine** (`game.mode`), per-frame loop, input, level loading, slaying logic, multiplayer message handlers |
| `js/dungeon.js` | `buildLevel(level)` builds one floor: hall, boss gate (portcullis), tunnel, boss room, pillars, torches with flicker, clue pedestals, portal, dust, particles. Exposes collision (`canStand`) and effects (`slay`, `killHead`, `openGate`, `showPortal`) |
| `js/monsters.js` | Procedural creatures: `beetle`, `spider`, `centipede`, `wasp`, `larva`, and the multi-headed `boss` (one head + glowing eye material per bug) |
| `js/textures.js` | Canvas-generated albedo + normal maps (brick / flagstone / rock), glow sprites, parchment |
| `js/lobby.js` | The waiting room: hall geometry, `makeAvatar`, third-person camera, remote player interpolation, name plates and chat bubbles |
| `js/editor.js` | Code editor (textarea + syntax-highlight overlay + gutter), test result UI, Mission/Code tabs, symbol bar, error-line marker |
| `js/pyworker.js` | Web Worker that loads Pyodide and runs the **test harness** (see below) |
| `js/pyrunner.js` | Main-thread wrapper: posts jobs, enforces the 5 s timeout by terminating and restarting the worker |
| `js/ui.js` | Menu, dungeon browser, create dialog, waiting-room panel, chat, leaderboard, results; profile in `localStorage` |
| `js/net.js` | WebSocket client with auto-reconnect and `on(type, fn)` handlers; URL from `config.js` / `?ws=` |
| `js/touch.js` | Joystick + look zone + buttons, `isTouch`, visual-viewport tracking (`--vvh`, `--vvt`, body classes) |
| `js/config.js` | `WS_URL` override for split hosting |
| `js/levels*.js` | The 10 hand-written floors (also part of the random pool) |
| `js/gen.js`, `js/bank*.js`, `js/bank_util.js` | **Dungeon generator**: seeded RNG, puzzle bank (61 entries / 176 combinations), floor assembly, layout/theme randomisation |
| `js/audio.js` | Web Audio synth: sound effects and generative per-floor / menu / lobby music, mute state |

## State machine (`game.mode`)

    menu ──create/join──▶ lobby ──begin──▶ play ◀──▶ editor
      ▲                      │                │
      │◀────────left─────────┘                ├─descend──▶ transition ─▶ play (next floor)
      │                                       └─last floor─▶ victory (solo) | results (multiplayer)
      └──────────────── leave / Back to menu ◀────────────────────────────┘

`document.body.dataset.mode` mirrors the mode each frame, so CSS can show/hide the touch overlay.
In `menu` mode floor 1 is loaded as a slow cinematic backdrop behind the overlay.

## Rendering
- Three.js `WebGLRenderer`, ACES filmic tone mapping, `UnrealBloomPass`, `OutputPass`.
- Lighting: warm point lights with sin-noise flicker (torches), a lantern attached to the camera (casts shadows on
  desktop only), a hemisphere fill, exponential fog per level theme.
- Desktop: shadow maps + 4x MSAA render target, pixel ratio up to 1.75. Touch devices: no shadow maps, no MSAA, pixel
  ratio up to 1.25 (see the top of `main.js`).
- Portrait screens widen the vertical FOV (up to 95 degrees) so the view is not a narrow slit.
- Collision: a union of walkable rectangles (hall, tunnel when the gate is open, boss room) plus circular obstacles
  (pillars, pedestals, living monsters). `canStand` tests nine sample points around the player.

## Python execution
`pyworker.js` embeds a Python harness (`run_all(code, tests_json)`):

1. Compile and `exec` the player's code with filename `<your_code>`; stdout is captured. A load-time exception is
   reported with its line number.
2. For **each** test the player's code is executed again in a **fresh namespace** (so tests are independent and state
   cannot leak), the test's optional `setup` runs, then `call` is evaluated and compared with `expect`.
   `raises: 'Name'` expects an exception of that type instead.
3. Returns JSON: per-test `pass`, `got`, `error {type,msg,line}`, `group`, plus captured stdout (max 4000 chars).

Numbers compare by value (`2 == 2.0`), but `bool` is not accepted for numbers. Infinite loops are cut off by terminating the
worker after 5 s (it restarts in the background). Code runs inside the player's own browser sandbox, never on the server.

## Server (`server.js`)
A single process, no database. Data structures: `clients` (Set), `rooms` (Map id to room). A room holds `players`, the
`board` (leaderboard entries), `state` (`waiting | countdown | playing | finished`), the 5-char `code`, and a countdown
timer. See [PROTOCOL.md](PROTOCOL.md) for messages and rules. Safeguards: 4 KiB max message, token-bucket rate limit
(60 burst, +30/s), sanitised names/chat, heartbeat ping every 25 s, optional `ALLOWED_ORIGINS`.
Only `index.html`, `style.css`, `js/` and `vendor/` are served; `tools/`, `server.js`, `node_modules` are not.

## Mobile layer
- `touch.js` sets `body.touch` (coarse pointer or mobile UA), `body.compact` (touch or window under 900x520),
  `body.portrait`, and `body.kb` when the on-screen keyboard shrinks the visual viewport.
- CSS variables `--vvh` / `--vvt` (visual viewport height/top) size the editor, waiting-room sheet and dialogs so the
  keyboard never covers inputs. Safe-area insets (`env(safe-area-inset-*)`) keep controls off notches.
- On touch devices there is no pointer lock; the look zone feeds the same yaw/pitch as the mouse.
- Compact CSS lives at the end of `style.css` (look for "mobile / compact layout").

## Tests and tooling (`tools/`)
- `validate.mjs`: loads Pyodide in Node, runs every monster's buggy code (must fail) and reference solution (must pass),
  and checks every boss group fails in the buggy code.
- `mp-test.mjs`: 30 protocol-level checks against a running server (create, join, wrong code, countdown, leaderboard,
  finish, disconnect, host migration).
- `seed-demo.mjs`: creates three sample dungeons so the browser list has content (handy for screenshots).
- `solutions*.mjs`: reference solutions, kept out of every deployment.

## Known limitations
- Progress reports come from clients and are only sanity-checked (cannot skip floors, finish requires the last floor).
  A determined cheater can still fake a finish. For competitive use, run the test harness on the server.
- Rooms are in memory: restarts end all runs; run a single instance.
- Test expectations ship to the browser (they are part of the game).
## Generation, persistence and tap picking (added later)
- **Generation:** clients (not the server) build the dungeon: `buildDungeon({seed, floors})`. Same seed = same dungeon, so
  `shared` rooms only need to agree on one integer. The server never sees puzzles.
- **Sessions:** the server keeps `players: Map<token, player>`; sockets are just attachments. See PROTOCOL.md "Persistence".
- **Client resume:** `main.js` handles `joined{resumed}` and `resume_run`, restores floor state from the `bugdelve.run`
  snapshot (`restoreFloor`), queues offline messages (`sendRel` / `flushOutbox`) and shows a reconnect banner.
- **Tap picking:** monsters, clues and the portal each carry an invisible sphere (`hit`); `tapAt()` raycasts through the tap
  point, and `stepAutoWalk()` walks the player into range before interacting.
- **Audio:** one `AudioContext`, a music scheduler (eighth-note look-ahead) per theme, and effect recipes; unlocked by the
  first pointer/key event.
## Library, action and bonus court
- `js/lessons.js` (28 lessons) feeds both the 3D books in `lobby.js` (each titled book is a raycast target with a floating
  title plate) and the `learn.js` windows (library / lesson / rules). Lesson code runs through the same `PyRunner`.
  `tools/validate-lessons.mjs` proves every example runs.
- `js/action.js`: wraiths, bolts, orbs and buffs (haste/shield/stun) layered on a floor; added to `dungeon.root` so it is
  disposed with the floor. `main.js` reads `action.speedMul()` for movement.
- `js/hoops.js` is pure basketball physics (ball, rim ring, backboard, scoring, ideal-power solver), tested by
  `tools/test-hoops.mjs`. `js/bonus.js` renders the court far from the origin (x = 600), handles the swipe input and rewards.
  `game.mode = 'bonus'` pauses everything else; results go to `game.carry`, consumed by the next `loadLevel`.
- `js/fx.js`: confetti and count-up. Floor-intro card, HUD floor pips, elevator "descending" overlay, animated leaderboard
  (rows slide to new ranks) are CSS + small helpers in `main.js` / `ui.js`.
- In-run chat reuses the server's `chat` message (it was never limited to the waiting room); `#gchat` is the client UI.