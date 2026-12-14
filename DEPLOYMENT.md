# Trial deployment (friends-testing scope)

Not a production launch. Runs with `NODE_ENV=development` on the deployed API so
Google sign-in can be real while eSewa stays sandbox and moderation stays mock.
**Do not share the deployed URL beyond people you want testing** — matching is a
global queue with no private-room concept, and there is no real content
moderation active in this configuration.

Generated secrets for this deployment are in a local file outside the repo
(ask Claude for the path if you've lost it) — never commit them.

## Order of operations

### 1. Postgres — Neon (free)

1. Sign up at neon.tech, create a project.
2. Dashboard → Connection Details → select the **Prisma** snippet → copy the
   full `DATABASE_URL` (it already includes `?sslmode=require`) - this is
   the pooled connection, and is what the running app uses.
3. Also copy the **direct (non-pooled)** connection string from the same
   panel - same host with the `-pooler` suffix dropped, same credentials.
   This becomes `DIRECT_URL` - Prisma migrations need it (see Gotchas).
4. Save both — you'll paste them into Render in step 3.

### 2. TURN relay — Metered.ca (free, 0.5GB/month)

No server to run yourself. Self-hosting coturn (see
`apps/api/deploy/coturn/` for that path if you ever have a VM with a public
IP available) was the original plan, but Oracle Cloud's Always Free tier
requires a credit card for identity verification even though it doesn't
charge one, which rules it out for anyone without a card.

1. Sign up at metered.ca (no card required for the free tier).
2. Create/select an app — its name is the subdomain in
   `https://<appname>.metered.live/...`.
3. Left sidebar → **TURN Server** → find the **App Name** and **API Key**.
4. These become `METERED_APP_NAME` and `METERED_API_KEY` in Render (step 3).

Note the quota: 0.5GB/month. Forced TURN relay means _all_ call media goes
through it, at roughly 1-3 Mbps per side — that's realistically a few dozen
minutes of video calling per month before the free quota runs out and the
TURN server stops working entirely (per Metered's own dashboard warning).
Fine for short test calls, not something to leave running.

### 2b. Realtime driver — memory now, Redis later

The trial runs the **in-memory** realtime driver: matchmaking, presence, and
rate limiting all work on the single Render instance, but queue / match /
presence state is lost on each deploy or restart. That is fine for
friends-testing, and it costs nothing.

`render.yaml` pins `REALTIME_DRIVER=memory`, so it stays on memory even if a
`REDIS_URL` is set on the service. Outside production, an unreachable or
misconfigured `REDIS_URL` also just logs `redis:error` and falls back to memory
rather than crashing the deploy — `server.ts` probes it at boot.

#### Switching to Redis (only when you run more than one instance)

You need **all** of the following to line up, or boot fails / silently stays on
memory:

1. **`render.yaml`** — change `REALTIME_DRIVER` from `memory` to `redis` (or
   delete the line so it auto-selects from `REDIS_URL`). This is blueprint-synced,
   so editing the file is the reliable way; a manual change on the service is
   reset on the next sync.
2. **`REDIS_URL`** on the Render service — a **`rediss://`** URL (TLS). Upstash's
   and most hosted Redis TCP endpoints require TLS; a plain `redis://` URL
   connects and is immediately dropped (`Error: Connection is closed.`). Example:
   `rediss://default:<password>@<host>.upstash.io:6379` — get it from the
   provider's "Node / ioredis" connect tab, not the REST URL.
3. **`API_INSTANCE_COUNT`** on the service — set to the real instance count. The
   Socket.IO Redis adapter is only installed when this is `> 1`; on one instance
   it is pure overhead.

Production (`NODE_ENV=production`) **requires** a reachable `REDIS_URL` — it
refuses to boot on the memory driver, and an unreachable Redis is fatal there.

#### Cost note (hosted free tiers)

The pairing loop only touches Redis while **two or more** connected sockets are
searching at once (a lone waiter is matched by the next join, not by the loop),
and the adapter is off below two instances — so an idle instance, or one with a
single person waiting, issues no Redis commands. Under active use, budget for
the per-connection presence heartbeats (~5/min each), rate-limit checks, one
pairing pass per second while ≥ 2 people are queued (~6–8 commands), and ~40
commands per completed match. Upstash's free tier (~500K commands/month) covers
light use; size a paid plan against real traffic for a busy app.

### 3. API — Render (free)

1. Sign up at render.com, connect your GitHub account, give it access to
   this repo.
2. New → Blueprint → select this repo. It reads `render.yaml` at the repo
   root and proposes one service, `bhetley-api`.
3. It prompts for every env var marked `sync: false` in the blueprint. Fill
   in what you have now (`DATABASE_URL` from step 1, the generated secrets,
   `METERED_APP_NAME`/`METERED_API_KEY` from step 2); leave
   `GOOGLE_OAUTH_CLIENT_ID`/`SECRET` blank for now (step 5 needs the URL this
   step assigns first) and `ALLOWED_ORIGINS`/`WEB_APP_URL` as placeholders
   (step 6 fixes those once Vercel exists).
4. Create the service. Render assigns a URL immediately
   (`https://bhetley-api.onrender.com`-shaped) even before the first deploy
   finishes — note it down, Google OAuth needs it next.
5. The container runs `prisma migrate deploy` from its own entrypoint before
   starting the server (Render's free tier supports neither
   `preDeployCommand` nor a Docker `startCommand` override, so it's baked
   into the image's `CMD` instead — safe to repeat on every boot).

Free-tier note: the service spins down after ~15 minutes idle and takes
10-30s to wake on the next request.

**Driving Render via its API instead of the dashboard:** if you generate a
Render API key (Account Settings → API Keys), env vars can be read/written
and deploys triggered directly:

```bash
# List services to find the service ID
curl -H "Authorization: Bearer $RENDER_API_KEY" "https://api.render.com/v1/services?name=bhetley-api"

# Read current env vars - always pass a high limit and confirm the count
# comes back below it, or you're only seeing the first page (see Gotchas)
curl -H "Authorization: Bearer $RENDER_API_KEY" "https://api.render.com/v1/services/$SERVICE_ID/env-vars?limit=100"

# Replace ALL env vars (this is a full replace, not a merge - fetch current
# values first and include everything you want kept)
curl -X PUT -H "Authorization: Bearer $RENDER_API_KEY" -H "Content-Type: application/json" \
  --data '[{"key":"FOO","value":"bar"}]' \
  "https://api.render.com/v1/services/$SERVICE_ID/env-vars"

# Trigger a deploy
curl -X POST -H "Authorization: Bearer $RENDER_API_KEY" -H "Content-Type: application/json" \
  --data '{}' "https://api.render.com/v1/services/$SERVICE_ID/deploys"
```

### 4. Google OAuth — Google Cloud Console (free)

1. Create a project at console.cloud.google.com, then APIs & Services →
   OAuth consent screen.
2. User type: **External**. Publishing status: leave it in **Testing** — this
   caps sign-in to explicitly listed test users without needing Google's app
   review, which is exactly right for a friends trial. Add each friend's
   Google email under **Test users**.
   - Note: this only gates _sign-in_ (premium features, coins, history,
     follow). The core video/text chat matching works for anyone with the
     URL without signing in at all, guest-style — so this doesn't replace
     keeping the URL private.
3. APIs & Services → Credentials → Create Credentials → OAuth client ID →
   type **Web application**.
4. Authorized redirect URI: `https://<your-render-service>.onrender.com/auth/google/callback`
   (the real URL from step 3.4).
5. Copy the Client ID and Client Secret into Render's
   `GOOGLE_OAUTH_CLIENT_ID` / `GOOGLE_OAUTH_CLIENT_SECRET`, then redeploy.

### 5. Web — Vercel (free)

1. Sign up at vercel.com, connect GitHub, import this repo.
2. Framework preset: Next.js (auto-detected). **Root Directory: `apps/web`**
   — this is the one setting that must be set manually in a monorepo.
3. Env vars:
   - `NEXT_PUBLIC_API_URL` and `API_URL` — the Render URL from step 3
   - `SITE_URL` — leave blank for now, Vercel assigns the URL on first
     deploy; come back and set it once you know it
     (`https://<project>.vercel.app`)
   - `NEXT_PUBLIC_ADMIN_URL` — leave blank, admin isn't deployed for this trial
   - `NEXT_PUBLIC_TURN_URLS` — leave blank, unused by the current client
4. Deploy. Note the assigned URL.

### 6. Close the loop

Back in Render, update:

- `ALLOWED_ORIGINS` → the real Vercel URL from step 5
- `WEB_APP_URL` → the same Vercel URL

Redeploy the API. Then in Vercel, set `SITE_URL` to its own URL and redeploy
web too.

### 7. Sanity check

- Open the Vercel URL, sign in with a Google account you added as a test
  user, confirm the app loads.
- Open it in a second browser/incognito window (or have a friend open it),
  start a chat from both sides, confirm matching and video/text both work
  through the TURN relay.
- Confirm the admin-bootstrap email became `SUPER_ADMIN` (no deployed admin
  UI to check this in for now — ask Claude to verify via a one-off DB query
  against the Neon database if you want confirmation).

## Gotchas already hit and fixed (don't rediscover these)

- **Render free tier supports neither `preDeployCommand` nor a Docker
  `startCommand` override.** The migration runs from the image's own `CMD`
  instead (`apps/api/Dockerfile`).
- **The runtime container runs as a non-root user with no writable home
  directory.** `npx --yes <pkg>@version` tries to write a download cache
  there and crashes with `EACCES` on every boot. Fixed by making `prisma` a
  real dependency (not dev) so it's already installed locally - `npx prisma`
  resolves it from `node_modules` instead of fetching anything.
- **The logger picked `pino-pretty`** (a devDependency, correctly excluded
  from the production install) **whenever `NODE_ENV !== production`**, which
  fires for this deployment on purpose. Fixed by also requiring
  `process.stdout.isTTY` - a container never has one, regardless of
  `NODE_ENV`.
- **An env var saved as an empty string on a dashboard is not the same as
  unset.** `?? fallback` only catches `null`/`undefined`. `apps/web`'s
  `SITE_URL` was saved as `""` rather than left blank, which fed straight
  into `new URL("")` in the root layout and 500'd every single page. Fixed
  with a shared `envOrDefault()` helper (`packages/utils`) that treats `""`
  the same as unset. If you ever see every page 500 with a generic Next.js
  error page after a deploy that otherwise built fine, check for this first.
- **Before pushing a Dockerfile/runtime change again, build and run it
  locally first**: `docker build -f apps/api/Dockerfile -t bhetley-api-test .`
  then `docker run` it with the real env vars against the real Neon
  database. This caught both container crashes above before burning a
  Render deploy cycle on each.
- **Text/video matching silently failed with no error anywhere** — REST
  endpoints (login, etc.) worked fine, but the socket connection carrying
  matching/signaling never authenticated, and nothing logged why. Root
  cause: guest/session cookies were hardcoded `SameSite=Lax`, which browsers
  never attach to cross-site `fetch`/WebSocket requests (only top-level
  navigations) — and Vercel and Render are different origins. Every socket
  handshake arrived with zero cookies, so the server treated every visitor
  as unauthenticated and rejected the connection before any log line fired.
  Whether cookies use `SameSite=None; Secure` (required whenever `apps/web`
  and this API are on different origins) vs `SameSite=Lax` (same-origin
  setups) is derived automatically in `apps/api/src/shared/config/env.ts`
  from whether `WEB_APP_URL` and `API_BASE_URL` have different hostnames —
  no env var to set or forget.
- **`GET /v1/services/{id}/env-vars` is cursor-paginated** (each item in the
  response carries its own `cursor`) **and defaults to a page size around
  20 if you don't pass `limit` explicitly.** Fetching it bare after making a
  change repeatedly looked like existing vars (`DATABASE_URL`, `JWT_SECRET`,
  then 7 more at once after a `render.yaml` push, which also auto-resyncs
  the whole blueprint on its own) had silently vanished, when the real
  service almost certainly still had them — the response was just the first
  page. **Always pass `?limit=100` (or higher) and confirm the returned
  count is below the limit** before concluding anything is actually missing;
  a bare `GET` here is not trustworthy evidence of loss. Separately, dropping
  `PORT` entirely (tried as a way to reduce the var count before the
  pagination explanation was found) is its own real hazard, unrelated to
  the above: Render remembers the service's last bound port, and if a
  redeploy binds a different one (its own injected default is 10000), it
  auto-restarts the deploy mid-flight to "update network configuration" —
  which can race a second `prisma migrate deploy` against the first. Keep
  `PORT=4000` pinned explicitly in `render.yaml` to avoid that restart
  entirely. `render.yaml`'s fixed list is still kept trimmed to only values that
  differ from the app's own Zod defaults (`RECENTLY_MATCHED_EXCLUSION_WINDOW_MS`,
  `TURN_PROVIDER`, etc — `LOG_LEVEL=info`/`ESEWA_MODE=sandbox`/etc are
  simply omitted since they already match the default) purely for
  cleanliness, not because of a confirmed hard cap.
- **Text chat "worked" for video but silently never matched for text
  between the same two people** right after they'd already matched for
  video. Not a bug: `RECENTLY_MATCHED_EXCLUSION_WINDOW_MS` (app default
  3,600,000ms / 1 hour) excludes a pair from rematching in _any_ mode for
  that long, to stop two strangers getting instantly re-paired. With only
  2-3 friends testing, that's the entire queue, so any second attempt at a
  different mode has nobody left to match with until the window expires.
  Set short for this trial: `RECENTLY_MATCHED_EXCLUSION_WINDOW_MS=60000`
  (1 minute) in `render.yaml`.
- **Deploys intermittently failed with `Error: P1002 ... Timed out trying to
acquire a postgres advisory lock`**, sometimes after a totally unrelated
  (even web-only) commit, with no port change or other trigger involved.
  Root cause: `DATABASE_URL` is Neon's pooled connection (the `-pooler`
  host, PgBouncer-style, transaction-mode). `prisma migrate deploy`'s
  advisory lock needs a persistent session to hold across statements,
  which a transaction-mode pooler can't reliably guarantee - it worked on
  most deploys by luck, then didn't. Fixed by adding `directUrl` to the
  `datasource db` block in `schema.prisma` and setting `DIRECT_URL` in
  Render to the same Neon project's non-pooled connection string (same
  host, minus the `-pooler` suffix, same credentials) - Prisma now runs
  migrations through the direct connection while the app keeps using the
  pooled one for normal query traffic, exactly the pattern Neon's own
  Prisma docs recommend.
