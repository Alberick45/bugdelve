# Bugdelve

> **Race your friends down a dungeon of broken code.**

Bugdelve is a multiplayer 3D dungeon crawler for programmers. Every monster is a buggy Python program: find the bug,
fix the code, pass the tests, and the creature dies. Clear a floor's small bugs to open the boss gate, fix every bug
in the boss to open the portal, and drop to the next floor. In multiplayer, up to 10 players enter the same dungeon at
the same moment and race to the bottom; the first to slay the last boss wins.

It runs entirely in the browser (desktop and phone). Python executes locally via WebAssembly (Pyodide), so there is
nothing to install for players and no untrusted code ever runs on your server.

**Short description (for a repo / store page):**
Bugdelve is a multiplayer 3D dungeon crawler where you fix buggy Python to slay monsters. Create a dungeon, share the
code, and race friends 5 to 10 floors down. Works in the browser, on phones too.

## Features
- **Fix-the-bug combat.** Small bugs have one defect; bosses have 3 to 5 (one glowing head per bug).
- **Fog monsters** hide their tests, so you must debug with `print()`.
- **Every dungeon is different.** Puzzles, creatures, floor layouts and colours are generated per run from a bank of 61
  puzzle entries (176 name/variant combinations) plus 10 hand-written floors. In multiplayer the host picks *unique puzzles
  per player* (nobody can copy answers) or *the same puzzles for everyone*.
- **Difficulty curve** from loops and strings up to generators, decorators and classic algorithms.
- **Sound and music:** synthesised effects and generative music per floor, menu and waiting room (mute button, no audio files).
- **Never logged out:** close the tab, reload or lose Wi-Fi and you (and the host) are put straight back in your
  dungeon, with your floor, slain bugs and code restored.
- **Tap straight on creatures** on a phone: if far, your character walks there first.
- **Solo play:** Quick Delve, a seeded Daily Dungeon and Endless Descent (hearts), with scores, combos, per-floor stars and saved personal bests.
- **Learn Python in the waiting room:** 28 clickable books on the shelves, each with runnable examples and a bug-avoiding tip.
- **More action:** glitch wraiths to shoot, power-up orbs, a roaring boss, and an optional **basketball bonus court** between floors that earns power-ups.
- **Chat stays on during runs**, animated floor intros / descending elevator / live leaderboard, and a deliberate pause menu with a red, confirmed *Leave*.
- **Clue scrolls** hidden in each hall unlock hints.
- **Multiplayer:** live dungeon browser, 5-character join codes, a 3D waiting room with avatars and chat, a 10 second
  countdown, and a live in-dungeon leaderboard. Players cannot see each other inside the dungeon.
- **Mobile friendly:** joystick + drag-to-look, TAP button, full-screen code editor with a symbol bar, keyboard-aware chat.
- **Solo practice** (floors 1 to 5) needs no server connection beyond the page itself.

## Quick start (local)
Requires Node.js 18 or newer.

    npm install
    npm start                # or: node server.js 8080   (Windows: double-click start.bat)

Open http://localhost:8080. The console also prints a LAN address for friends on the same Wi-Fi
(for example `http://192.168.1.20:8080`).

## Documentation
| Guide | What is in it |
|---|---|
| [docs/GAMEPLAY.md](docs/GAMEPLAY.md) | How to play: controls (desktop + touch), solo, multiplayer flow, floors, tips |
| [docs/HOSTING.md](docs/HOSTING.md) | **Putting it online**: why plain Vercel does not work, Render / Railway / Fly / VPS / Docker, Vercel + separate server |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Code map, state machine, rendering, Python sandbox, mobile layer |
| [docs/PROTOCOL.md](docs/PROTOCOL.md) | WebSocket message reference and server rules |
| [docs/CREATING-LEVELS.md](docs/CREATING-LEVELS.md) | Add levels and monsters, test format, validating solutions |

## Project layout
    server.js            HTTP static files + WebSocket rooms (single Node process)
    index.html style.css the whole UI (menu, lobby panel, editor, HUD, touch overlay)
    js/                  game client (see docs/ARCHITECTURE.md)
    vendor/              Three.js + Pyodide, shipped locally so the game works offline
    tools/               level validator, protocol test, reference solutions (never served)
    docs/                documentation
    Dockerfile render.yaml fly.toml vercel.json   hosting configs

## Tests
    node tools/validate.mjs        hand-written floors: buggy fails, reference solution passes, each boss bug is isolated
    node tools/validate-variants.mjs   the whole puzzle bank + 40 random generated dungeons
    node tools/validate-lessons.mjs    every library lesson example runs
    node tools/test-hoops.mjs          basketball physics (ideal shots score, bad ones miss)
    node tools/mp-test.mjs         protocol test (starts its own server): create/join/code/countdown/leaderboard/finish/reconnect/host migration

## License and credits
Three.js (MIT) and Pyodide (MPL-2.0) are bundled under `vendor/`. Add a LICENSE file of your choice for your own code.