# WebSocket protocol

Endpoint: `/ws` on the same host as the page (`ws://` locally, `wss://` over HTTPS), or `WS_URL` / `?ws=`.
All messages are JSON objects with a string `type`. Max message size 4 KiB. Clients are rate limited
(token bucket: 60 burst, refilled 30 per second); excess messages are dropped silently.
The first message must be `hello`; anything before it is ignored.

## Client to server

| type | fields | notes |
|---|---|---|
| `hello` | `name` (max 16 chars), `color` (`#rrggbb`) | Registers/updates the profile. Reply: `hello_ok` + `rooms`. Send again after changing name/colour (only while not in a room) |
| `create` | `name` (3-24 chars), `floors` (5-10) | Creates a dungeon and joins it as host. Errors: short name, bad floors, duplicate name (case-insensitive), already in a room |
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
| `hello_ok` | `id`, `limits {minFloors,maxFloors,maxPlayers}` | your connection id |
| `rooms` | `rooms[]` | live dungeon list for clients **not** in a room (sent on every change). Never contains the code |
| `error` | `message`, `wrongCode?` | request refused |
| `joined` | `you`, `room {id,name,code,floors,hostId,state}`, `players[]` | you entered a room (create or join). `players[]` = `{id,name,color,x,z,yaw}` |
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

### Objects
Room list item: `{ id, name, host, floors, count, max, state, players: [{name,color}] }`
with `state` one of `waiting`, `countdown`, `playing`.

Board entry: `{ id, name, color, level, bugs, finished, finishTime, connected, rank }`. Sorted by:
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