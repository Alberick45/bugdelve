# Hosting Bugdelve

## Short answer: not plain Vercel

Bugdelve is two things in one Node process (`server.js`):

1. a static file server for the game page, and
2. a **long-lived WebSocket server** that keeps every dungeon (room, players, countdown, leaderboard) **in memory**.

Vercel runs your backend as **serverless functions**: short-lived, stateless, and unable to accept WebSocket
connections. A function cannot hold a room open between requests, and two players may even hit two different function
instances. So you **cannot** deploy `server.js` to Vercel and get multiplayer.

You have two good options:

| Option | Effort | Notes |
|---|---|---|
| **A. One service on a Node host** (Render, Railway, Fly.io, a VPS) | easiest | Everything (page + WebSocket) on one URL. **Recommended.** |
| **B. Vercel for the page + a Node host for the WebSocket server** | a bit more | Vercel only serves static files; set `WS_URL` so the page connects to the other server. |

Either way you need *a* always-on Node process somewhere. Solo practice works from any static host, but the dungeon
browser, lobby and races need the server.

### Constraints that apply to every host
- **Run exactly one instance.** Rooms live in that process's memory. Two instances = two separate worlds; players on
  different instances cannot see each other's dungeons. Do not enable autoscaling or multiple replicas.
- **HTTPS is automatic** on the hosts below; the client then uses `wss://` by itself.
- A restart or redeploy wipes active dungeons (players return to the menu). Deploy when no race is running.
- The server listens on `process.env.PORT` (default 8080) and on `0.0.0.0`. Every host below sets `PORT` for you.
- `GET /healthz` returns `{ "ok": true, "rooms": n, "players": n, "uptime": s }`. Use it as the health check.

---

## Option A1: Render (easiest, free tier available)

1. Push this project to GitHub (see "Publishing the code" below).
2. On https://render.com choose **New + > Blueprint**, pick the repo. Render reads `render.yaml` and creates a Node web
   service. (Or **New + > Web Service** and set: Runtime *Node*, Build `npm ci --omit=dev`, Start `node server.js`,
   Health check path `/healthz`.)
3. Wait for the deploy. Your game is at `https://bugdelve.onrender.com` (or the name you chose). Open it, create a
   dungeon, share the code.

Free plan caveat: the service **sleeps after about 15 minutes without traffic** and takes 30 to 60 seconds to wake;
sleeping also deletes any waiting dungeon. For regular play use the paid *Starter* plan (change `plan: free` to
`plan: starter` in `render.yaml`).

## Option A2: Railway

1. https://railway.app > **New Project > Deploy from GitHub repo**.
2. Railway detects Node and runs `npm start` (which is `node server.js`). No variables required.
3. **Settings > Networking > Generate Domain**. Open the domain.
4. Make sure the service has a single replica. Railway bills by usage; a small always-on service costs a few dollars a month.

## Option A3: Fly.io (Docker, close to your players)

    npm i -g flyctl            # or the installer from fly.io/docs
    fly auth login
    fly launch --copy-config --no-deploy      # keep the existing fly.toml; pick a unique app name when asked
    fly deploy
    fly status && fly open

`fly.toml` already sets `auto_stop_machines = "off"` and `min_machines_running = 1` so the machine is never stopped.
Keep it at **one** machine (`fly scale count 1`). Pick `primary_region` closest to your players for lower latency.

## Option A4: Any VPS (DigitalOcean, Hetzner, Lightsail, ...)

    sudo apt update && sudo apt install -y git
    curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs
    git clone https://github.com/YOU/bugdelve.git /opt/bugdelve && cd /opt/bugdelve
    npm ci --omit=dev

Run it with systemd (`/etc/systemd/system/bugdelve.service`):

    [Unit]
    Description=Bugdelve
    After=network.target

    [Service]
    WorkingDirectory=/opt/bugdelve
    Environment=PORT=8080
    ExecStart=/usr/bin/node server.js
    Restart=always
    User=www-data

    [Install]
    WantedBy=multi-user.target

    sudo systemctl enable --now bugdelve

Put a reverse proxy with HTTPS in front. **Caddy** is the simplest because it proxies WebSockets and gets certificates
automatically (`/etc/caddy/Caddyfile`):

    game.example.com {
        reverse_proxy localhost:8080
    }

For **nginx** you must forward the upgrade headers:

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_read_timeout 3600s;
    }

## Option A5: Docker anywhere

    docker build -t bugdelve .
    docker run -d --name bugdelve -p 8080:8080 --restart unless-stopped bugdelve

The image only contains what the server needs (`tools/`, docs and secrets are excluded by `.dockerignore`).

## Option A6: Play with friends without deploying anything

- **Same Wi-Fi:** run `npm start` on your PC; friends open the LAN address the console prints (allow Node through the
  Windows firewall on private networks).
- **Over the internet, temporarily:** expose your local server through a tunnel and share the https link.

      cloudflared tunnel --url http://localhost:8080      # or: ngrok http 8080

  Your PC must stay on and the program running while people play.

---

## Option B: Vercel for the page, another host for the server

Useful if you want your domain/CDN on Vercel. Vercel will only serve static files.

1. Deploy the server first with Option A (Render/Railway/Fly). Note its address, e.g. `https://bugdelve-server.onrender.com`.
2. Edit `js/config.js` in your repo:

       export const WS_URL = 'wss://bugdelve-server.onrender.com/ws';

   (Use `wss://` for https hosts.) Commit and push.
3. On https://vercel.com **Add New > Project**, import the repo. Settings:
   - Framework Preset: **Other**
   - Build Command: *(empty)*   Install Command: *(empty)*   Output Directory: `.`
   (`vercel.json` and `.vercelignore` already do this and keep `server.js`, `tools/` and `node_modules/` out of the deploy.)
4. Lock the server to your site: on the Node host set the environment variable

       ALLOWED_ORIGINS=https://your-project.vercel.app

   (comma separated list; unset = accept any origin). Redeploy the server.
5. Open the Vercel URL. The menu's status dot should say *Connected to server*.

For quick experiments you can skip step 2 and append `?ws=wss://bugdelve-server.onrender.com/ws` to the Vercel URL.

---

## Environment variables

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `8080` | HTTP + WebSocket port (also accepted as the first CLI argument) |
| `ALLOWED_ORIGINS` | *(unset)* | Comma-separated origins allowed to open the WebSocket. Unset = any |
| `LOBBY_GRACE_S` | `300` | Seconds a disconnected player keeps their seat in a waiting room |
| `PLAY_GRACE_S` | `900` | Seconds a disconnected player keeps their seat during a race |
| `HOST_GRACE_S` | `45` | Seconds a disconnected host stays host before the role moves to another player |

Tunable constants at the top of `server.js`: `MAX_PLAYERS` (10), `MIN_FLOORS` (5), `MAX_FLOORS` (10), `COUNTDOWN` (10 s).

## Publishing the code

    git init                       # skip if already a repo
    git add -A && git commit -m "Bugdelve"
    git branch -M main
    git remote add origin https://github.com/YOU/bugdelve.git
    git push -u origin main

Keep the repository **private** if you do not want players to read the reference solutions in
`tools/solutions*.mjs` (they are never served by the server or Vercel, but a public repo exposes them). The level
content in `js/levels*.js` is served to browsers by design: tests are visible to anyone who inspects the page.

## Sizing and cost

A room costs a few kilobytes. Position updates are 10 Hz while players are in the waiting room only; during a race the
server handles a handful of small progress messages per minute. One 256 MB instance comfortably runs dozens of
simultaneous rooms. The page itself is about 16 MB on first load (Pyodide is the bulk) and is cached by the browser.

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| Menu says "Offline: run node server.js" | Page loaded but the WebSocket failed. Same-host deploy: check the service is running and not asleep. Vercel split: check `WS_URL` (must start with `wss://` and end with `/ws`) and `ALLOWED_ORIGINS`. |
| Works locally, fails behind nginx | Missing `Upgrade` / `Connection` headers (see nginx snippet). |
| Players see different dungeons | More than one instance is running. Scale to exactly 1. |
| Everything vanished | The service restarted or slept (Render free tier). Use an always-on plan. |
| "Python: summoning..." forever | Browser blocked WebAssembly workers, or `vendor/pyodide/` was not deployed (check `.gitignore`/`.vercelignore` did not exclude `vendor`). |
| Copy button does nothing | Clipboard needs HTTPS or localhost. Use the hosted https URL. |
| Mouse look does not capture on desktop | Click the 3D view once; some browsers need a user gesture. Mobile uses touch and never needs pointer lock. |