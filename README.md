# Debug Depths

A multiplayer 3D dungeon race for programmers. Small bug-monsters are buggy Python programs: fix the code, pass the
tests, and the bug dies. Kill every small bug to open the boss gate (each boss has several bugs = several heads), then
take the portal down. In multiplayer everyone enters the same dungeon at the same time and races to the bottom.

## Run
Needs Node.js and a modern browser. Three.js and Pyodide (Python in WebAssembly) are vendored in `vendor/`.

    npm install          (once: installs the `ws` WebSocket library)
    node server.js       (or double-click start.bat)  ->  http://localhost:8080

The server prints your LAN address (e.g. `http://192.168.1.20:8080`): friends on the same Wi-Fi open that link.
To play over the internet, expose port 8080 with a tunnel (e.g. `cloudflared tunnel --url http://localhost:8080` or
`ngrok http 8080`) and share the https link. The page automatically uses `wss://` behind https.

## Multiplayer flow
1. **Dungeon browser.** Enter your name + pick a cloak colour. The right side lists dungeons live: you see them being
   created (name, host, floors, players, status) before entering.
2. **Create.** The host picks a dungeon name and 5-10 floors and gets a 5-character **code** to share.
3. **Join.** Click a dungeon in the list, type its code, press Enter. Wrong code = refused. Codes are never sent to the
   browser list, only to people inside the room.
4. **Waiting room.** A 3D guild hall where you walk around (third person), see everyone else, and chat
   (Enter to chat, bubbles over heads). The host presses **Play**.
5. **10 second countdown**, then everyone enters floor 1 together (up to 10 players). Players cannot see each other in the
   dungeon: a **live leaderboard** shows each player's floor, bugs squashed this floor, and finish time.
6. First to slay the last boss wins; the results screen keeps updating until everyone has finished or left.
   If the host leaves the waiting room, the next player becomes host.

Controls: WASD move, mouse look (click to capture), Shift sprint, E interact, Enter chat (waiting room),
Ctrl+Enter run code, Esc close editor / free mouse.

## Floors (10 levels)
1 loops, 2 dicts/mutability, 3 ciphers/parsing, 4 classes/API JSON, 5 recursion/sorting, 6 slicing/matrices,
7 exceptions/retries, 8 inheritance/OOP, 9 generators/decorators, 10 classic algorithms.
"Fog" monsters (floors 3, 5, 6, 7, 9, 10) hide their tests so you must debug with `print()`.
Solo practice = floors 1-5.

## Files
- `server.js`        static files + WebSocket rooms (only `index.html`, `style.css`, `js/`, `vendor/` are public).
- `js/main.js`       game loop + state machine (menu / lobby / play / editor / results).
- `js/ui.js`, `js/net.js`, `js/lobby.js`   menu + browser + panels, WebSocket client, 3D waiting room + avatars.
- `js/levels*.js`    all level content (code, tests, clues). `tools/solutions*.mjs` are the reference solutions.
- `js/dungeon.js`, `js/monsters.js`, `js/textures.js`   procedural 3D. `js/editor.js`, `js/pyworker.js`   code editor + sandbox.

## Tests
    node tools/validate.mjs               every buggy program fails, every reference solution passes, each boss bug detectable
    node server.js 8080 &  node tools/mp-test.mjs    protocol test: create/join/code/countdown/leaderboard/finish/host migration

## Known limits
- Progress is reported by each client, so a determined cheater could fake it. For friendly races this is fine; for
  competitive use, move test execution to the server (the harness in `js/pyworker.js` is portable).
- No persistence: dungeons live in server memory.