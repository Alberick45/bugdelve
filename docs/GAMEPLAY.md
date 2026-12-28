# How to play Bugdelve

## The idea
Every creature is a small Python program with a bug in it and a set of tests. Fix the program so all tests pass and the
creature dies. A floor is one long hall guarded by three small bugs, a gate, and a boss room.

1. Walk the hall. Small bugs wait on glowing rings. Walk up to one and **examine** it.
2. Read the **Mission** (what the function must do) and the visible **tests**, fix the code, press **Run & Test**.
3. When **all** tests pass the bug is squashed. Kill all three small bugs and the boss gate rises.
4. In the boss room, the boss has 3 to 5 bugs; each one is a glowing head. Fixing a function destroys its head.
   When every head is dead the boss collapses and a **portal** opens.
5. Step into the portal to reach the next floor.

## Controls

| Action | Desktop | Phone / tablet |
|---|---|---|
| Move | `W A S D` (or arrows) | Left thumb: floating joystick (touch anywhere on the left half) |
| Look | Mouse (click the view to capture it) | Right thumb: drag on the right half |
| Sprint | `Shift` | **RUN** button (toggle) |
| Interact (examine bug, take scroll, portal) | `E` or left click | **TAP** button that appears when you are close |
| Run code | `Ctrl+Enter` or the Run button | Run & Test button |
| Close editor | `Esc` or Close | Close |
| Free the mouse / pause | `Esc` | **MENU** button |
| Chat (waiting room) | `Enter` | **Chat** button |

## The code editor
- Tabs on small screens: **Mission & tests** and **Code**. On a phone the symbol bar above the keyboard inserts
  `Tab ( ) [ ] { } : " ' = # _ + - * / < > , . % \ !`.
- A syntax or runtime error highlights the failing line and prints `ErrorType on line N` in the console.
- Output of your `print()` calls and top-level code appears in the console. Use it to investigate.
- Code that runs longer than **5 seconds** is stopped ("TIMEOUT": probably an infinite loop).
- Your edits are kept per monster until you leave the floor. **Reset** restores the original buggy version.
- **Hint** shows the clue only if you picked up that creature's scroll. Clue scrolls are the glowing items on pedestals
  along the hall walls and inside the side chambers (labelled CLUE). Using hints is optional; solo mode counts how many
  you used.

## Monster types
| Type | What it means |
|---|---|
| Small bug | One defect, visible tests |
| **Fog** monster (title says "print debugging!") | Tests are hidden. You only see pass/fail; investigate with `print()` |
| Boss | 3 to 5 independent bugs, tests grouped per head. Heads die as soon as their function is correct |

## Floors
| # | Name | Topics |
|---|---|---|
| 1 | The Crypt Gate | loops, off-by-one, sums, method calls |
| 2 | Catacombs of Keys | mutable defaults, dict counting, string cleaning, dict merging |
| 3 | Flooded Mines | Caesar cipher, config parsing, binary conversion (fog), chained decode/extract/unlock |
| 4 | The Forge | classes, JSON/API data, rate limiter, bank account |
| 5 | The Abyss | recursion, flattening, sorting (fog), stats helpers |
| 6 | Library of Lists | slicing, chunking, de-duplicating (fog), matrices, rotation, merging |
| 7 | Tomb of Exceptions | try/except, defaults, averages (fog), validation, retry, parsing |
| 8 | Clockwork Citadel | dunder methods, inheritance, shared state, shopping cart |
| 9 | Canyon of Closures | generators, decorators, running totals (fog), compose/memoize/group_by/take_while |
| 10 | The Core | binary search, anagrams, Roman numerals (fog), primes/fizzbuzz/gcd/top words/brackets |

## Solo play
**Solo play** on the menu offers three modes (no network needed beyond loading the page):

| Mode | What it is |
|---|---|
| **Quick Delve** | A fresh random dungeon of 5-10 floors. Bonus basketball rounds optional. |
| **Daily Dungeon** | The same 7-floor dungeon for everybody today (seeded by the date). Chase your best score. |
| **Endless Descent** | No bottom. 3 hearts, each wraith hit costs one, difficulty keeps climbing. How deep can you get? |

**Scoring:** 100 per small bug and 300 per boss (+100 per boss head), multiplied by a **combo** (x1 to x3) when you
kill things within 45 seconds of each other. A wraith hit costs 50 points and breaks your combo. At the end of each
floor a **summary** awards up to 3 stars: finished under par time, took no hits, used no hints. Each star is +100 and
faster-than-par earns a time bonus. Personal bests (per floor count, per day, deepest endless floor) are saved in your browser.

## Multiplayer

### 1. The dungeon browser
Enter your name and choose a cloak colour. The right side lists dungeons live: name, host, floors, players (coloured
dots) and status:

| Badge | Meaning |
|---|---|
| WAITING | open for joining |
| STARTING | host pressed Play, countdown running, no more joiners |
| IN PROGRESS | race underway |
| FULL | 10 players |

You see dungeons appear the moment someone creates one, before you enter. The join code is **never** shown here.

### 2. Creating a dungeon (host)
Press **Create Dungeon**, pick a name (3 to 24 characters, unique among open dungeons) and the number of **floors, 5 to 10**.
You enter the waiting room and receive a 5-character **code** (letters and digits, no look-alikes). Share it.

### 3. Joining
Tap a dungeon in the list, type its code (case-insensitive), press **Enter**. Wrong code: refused with "Wrong code".

### 4. The waiting room
A 3D guild hall. Walk around, see everyone as cloaked avatars with name tags, chat (messages also float over heads).
The panel shows the code (with a Copy button), the adventurer list (the host has a star) and chat.
Only the **host** sees **Play**. If the host leaves, the next player becomes host automatically.

### 5. Countdown and race
Press **Play**: a **10 second countdown** appears for everyone (the host can Cancel). Then all players enter floor 1 at once.
Inside the dungeon you **cannot see other players**. A **leaderboard** shows each player's floor, bugs squashed on that
floor, and finish time; bars show overall progress. Ranking: finished players by time, then by floor, then by bugs on
the current floor, then by who got there first.

### 6. Finishing
Slay the last floor's boss to finish (your time is recorded at that moment). Step into the final portal to see the
results screen, which keeps updating until everyone has finished or left. **Back to dungeons** returns you to the menu.

### Rules and limits
- 1 to 10 players per dungeon; 5 to 10 floors.
- You cannot join after the countdown starts.
- Leaving mid-race marks you as "left" on the board; if everyone finished or left the run ends and the dungeon closes.
- Floors cannot be skipped; progress is reported by each client (see Known limits in the README).

## Classroom mode
Tick **Classroom** when creating a dungeon. Up to 40 students can join, and the host is the teacher: they do not race.
Their screen shows each student's progress and, per topic, failed tries, hints, solves and who may need help, with a
**Download CSV** button. The race ends when everyone finishes or the teacher presses **End race**. Results live only in
the server's memory and on the teacher's screen, so download the CSV before closing.

## The waiting-room library and rules
The guild hall is also a study room. The **bookshelves** hold 28 clickable Python books (variables, strings, loops, slicing,
dicts, default arguments, try/except, classes, generators, decorators, recursion...). Walk up to one (its title floats above
it) and press **E**, click it, or tap it. Each lesson has a short explanation, **editable code you can run** right there, and a
"Remember" tip about the bugs it causes in the dungeon. The **board on the east wall** (and the Rules button in the panel)
shows the full how-to-play. Books you opened get a check mark in the Library list.

## Action in the halls
- **Glitch wraiths** (glowing words like `404`, `NaN`) drift toward you. Shoot them with **debug bolts**: `Space` or left click
  on desktop, the **FIRE** button or a tap on empty space on a phone. If one touches you you are slowed for 2 seconds.
- They drop **power-up orbs**, and a few float in every hall: **Haste** (faster), **Shield** (blocks one hit), **Insight**
  (reveals every clue scroll on the floor).
- Creatures rear up and hiss when you get close; the boss roars when you enter its room.

## Bonus court (between floors)
After a boss dies and you take the portal, you may play a 25 second **basketball shootout**: swipe or drag up on the ball
(longer = more power; the green mark on the meter is the sweet spot) and sideways to aim. The hoop moves and changes
distance as you score; each basket adds 1.5 s. Rewards: 1 basket = Haste, 2 = Shield, 3 = Insight, 5 = a longer Haste.
They carry to the next floor. **Skip** any time; the race clock keeps running. Hosts can turn bonus rounds off when creating
the dungeon.

## Chat during a run
In multiplayer the chat stays on screen: recent messages fade in at the bottom-left. Press **Enter** (desktop) or the **CHAT**
button (phone) to type. It is hidden only while the code editor or the bonus court is open.

## Pause menu, free mouse, leaving
`Esc` releases the mouse so you can click things (chat, sound button, leaderboard) without opening a blocking menu; a small
bar says "Mouse is free, click the game to continue" with a **Menu** button. Press `Esc` again (or the Menu button) for the
menu. **Leave dungeon** is red, separated from Resume, and always asks for confirmation.

## Tap straight on things (phones)
You do not need the TAP button: **tap a creature, scroll or portal in the 3D view**. If it is close you interact right
away; if it is far, your character walks to it first and then opens it (touch the joystick to cancel).

## Sound and music
Everything is synthesised, no audio files. Each floor gets its own generated music (key, mode and tempo come from the
dungeon seed and floor number; it intensifies in the boss room), the menu and the waiting room have their own themes, and
there are effects for footsteps, clues, tests passing/failing, slaying, boss heads, the gate, portals, countdown, chat and
finishing. The **SOUND** button (bottom-left) cycles *Sound on / SFX only / Muted* and is remembered. Browsers only allow
audio after your first click or tap.

## Reconnecting (no more "needs a code to re-enter")
Closing the tab, reloading, a locked phone or a Wi-Fi drop does **not** remove you. Your browser keeps a secret token and the
server holds your seat: 5 minutes in a waiting room, 15 minutes during a race. When you come back you land in the same
dungeon (waiting room or the exact floor, with slain bugs, fixed boss heads, clues and your code restored). If the host is
away for more than 45 seconds the host role passes to another player; they come back as a normal player. While offline a red
banner shows and you can keep playing; your progress is sent when the connection returns. If the *server* restarts, dungeons
are lost and you return to the menu.

## Every dungeon is different
Puzzles, creatures, floor layouts and colours are generated per run. When creating a dungeon the host chooses
**Unique per player** (default: everyone gets different puzzles of the same difficulty, so answers cannot be copied) or
**Same for everyone** (identical puzzles: a pure speed race).

## Tips
- Read the mission twice: most bugs are one character (`<` vs `<=`, `range(1, n)`, a missing `()`).
- Run early, run often. The test list tells you which case fails and what it got.
- In boss fights fix the *failing group first*; heads die independently, and progress is kept even if you later break one.
- Phone players: landscape gives a much wider view; use the symbol bar instead of hunting punctuation.