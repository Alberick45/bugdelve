# WebSocket protocol

Endpoint: `/ws` on the same host as the page (`ws://` locally, `wss://` over HTTPS), or `WS_URL` / `?ws=`.
All messages are JSON objects with a string `type`. Max message size 4 KiB. Clients are rate limited
(token bucket: 60 burst, refilled 30 per second); excess messages are dropped silently.
The first message must be `hello`; anything before it is ignored.

## Client to server

| type | fields | notes |
|---|---|---|
| `hello` | `name` (max 16 chars), `color` (`#rrggbb`), `token` (16-64 chars `A-Za-z0-9_-`) | Registers/updates the profile and **identifies you by token**. A known token re-attaches you to your previous seat (see Persistence). Reply: `hello_ok`, then `rooms` or the resume messages. Re-send after changing name/colour (only while not in a room) |
| `create` | `name` (3-24 chars), `floors` (5-10), `mode` (`unique` default, or `shared`), `bonus` (default `true`: basketball rounds between floors) | Creates a dungeon and joins it as host. Errors: short name, bad floors, duplicate name (case-insensitive), already in a room |
| `join` | `roomId`, `code` | Code compared case-insensitively. Errors: unknown room, not `waiting`, full (10), wrong code (`wrongCode: true`) |
| `leave` | | Leaves the current room. Reply: `left`, then `rooms` |
| `start` | | Host only, room must be `waiting`. Starts the 10 s countdown |
| `cancel` | | Host only, during countdown |
| `move` | `x`, `z`, `yaw`, `moving` | Waiting room only. Clamped to the hall (x +-13, z +-10). Relayed at 10 Hz |
| `chat` | `text` (max 120) | Max one per 400 ms. `<` `>` and control characters are stripped |
| `progress` | `level` (0-based floor), `bugs` (0-40) | During a run. `level` may stay or increase by exactly 1; decreases are ignored |
| `finished` | | Valid only when the player's reported level is the last floor. Records the finish time |

## Server to client

| type | fields | meaning |
|---|---|---|
| `hello_ok` | `id`, `token`, `resumed`, `limits {minFloors,maxFloors,maxPlayers}` | your player id (stable across reconnects) and token; `resumed: true` means you still hold a seat in a dungeon |
| `rooms` | `rooms[]` | live dungeon list for clients **not** in a room (sent on every change). Never contains the code |
| `error` | `message`, `wrongCode?` | request refused |
| `joined` | `you`, `resumed?`, `room {id,name,code,floors,hostId,state,seed,mode}`, `players[]` | you entered a room (create/join) or were put back in it (`resumed: true`). `players[]` = `{id,name,color,x,z,yaw,away}`. `seed` + `mode` let every client generate the dungeon locally |
| `player_join` | `player` | someone entered your room |
| `player_leave` | `id` | someone left (waiting/countdown) |
| `host` | `hostId` | host changed |
| `pos` | `p: [[id,x,z,yaw,moving], ...]` | batched positions of players that moved |
| `chat` | `id,name,color,text` | chat line |
| `countdown` | `n` | 10, 9, ... 1 (one per second) |
| `countdown_cancel` | | host cancelled or host left |
| `begin` | `floors`, `startedAt` (server ms), `board[]` | the run starts now |
| `board` | `board[]`, `floors`, `over?` | leaderboard update; `over: true` on the final one |
| `finish` | `id,name,rank,time` | a player finished (`time` in ms since `startedAt`) |
| `left` | | you are out of the room |
| `player_away` / `player_back` | `id` | a waiting-room player lost / regained their connection (seat held) |
| `resume_run` | `you`, `room`, `floors`, `startedAt`, `elapsed`, `board[]`, `entry` | sent instead of `joined` when you reconnect during a race. `entry` is your board row (`level`, `bugs`, `finished`) |

### Objects
Room list item: `{ id, name, host, floors, count, max, state, players: [{name,color}] }`
with `state` one of `waiting`, `countdown`, `playing`.

Board entry: `{ id, name, color, level, bugs, finished, finishTime, connected, gone, rank }` (`connected: false, gone: false` = away, seat held; `gone: true` = left or timed out). Sorted by:
finished first (by `finishTime`), then `level` desc, `bugs` desc, then earliest update.

## Room lifecycle

    waiting ──start──▶ countdown ──10 s──▶ playing ──all finished or left──▶ finished (room deleted)
       ▲                   │
       └──cancel / host left┘

- Waiting/countdown: empty room is deleted; if the host leaves, the first remaining player becomes host
  (and a running countdown is cancelled).
- Playing: a disconnect marks the player `connected: false` (stays on the board). When every entry is finished or
  disconnected the server sends a last `board` with `over: true` and deletes the room.
- Names inside a room are made unique (`Sam`, `Sam 2`, ...).

## Writing a bot / testing
`tools/mp-test.mjs` is a complete example client built on the `ws` package: it creates a room, joins with several
clients, plays through the countdown and finishes the race.
## Persistence (reconnecting)
Identity is the `token` the browser generates once and keeps in `localStorage`. The server keeps a player record per
token, so a closed tab, a reload, a locked phone or a Wi-Fi drop does not log anyone out:

| Situation | What the server does | Default |
|---|---|---|
| Disconnect in the waiting room | Seat held; others get `player_away` | `LOBBY_GRACE_S` = 300 s |
| Disconnected player is the host | After `HOST_GRACE_S` the host role moves to a connected player (`host`); the ex-host returns as a normal player | `HOST_GRACE_S` = 45 s |
| Disconnect during a race | Board shows `connected: false`; the player keeps their floor | `PLAY_GRACE_S` = 900 s |
| Grace period expires | Player removed (`player_leave` / `gone: true`); an empty room is deleted | |
| Reconnect with the same token | `hello_ok {resumed: true}`, then `joined {resumed}` or `resume_run`; others get `player_back` | |
| Second connection with the same token | Takes over the seat; the older socket is closed (code 4000) | |
| Explicit `leave` | Seat released immediately | |

The client also stores a **run snapshot** (`localStorage`: floor, slain monsters, fixed boss heads, clues, your code) so a
reloaded page restores the exact floor state, and queues `progress` / `finished` messages while offline and replays them
after reconnecting. If the *server* restarts, rooms are lost (they live in memory); `hello_ok.resumed` is then `false`
and the client returns to the menu.

## Dungeon generation
The server only stores a random `seed` and the `mode` per room. Every client runs the same generator
(`js/gen.js`) from that seed: `mode: "shared"` uses the room seed for everyone (identical puzzles); `mode: "unique"`
uses `hash(room.seed, playerId)` so each player gets different puzzles of the same difficulty curve.