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
   full `DATABASE_URL` (it already includes `?sslmode=require`).
3. Save it — you'll paste it into Render in step 3.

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

# Read current env vars
curl -H "Authorization: Bearer $RENDER_API_KEY" "https://api.render.com/v1/services/$SERVICE_ID/env-vars"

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
  Fixed with `COOKIE_CROSS_SITE=true` in Render (see `.env.example`), which
  switches cookies to `SameSite=None; Secure` — required whenever
  `apps/web` and this API are served from different origins. Leave it
  `false` for same-origin setups (local dev, or a same-domain reverse proxy).
- **Render's free tier appears to cap a service at ~20 env vars, and adding a
  new key past the cap silently evicts an existing one** (not necessarily
  the one you'd expect) rather than erroring. This bit twice: once during
  initial setup (bulk `PUT` dropping ~5 vars per call), and again later when
  a single-key `PUT` adding a brand-new key evicted `DATABASE_URL`, and
  restoring that then evicted `JWT_SECRET` in turn. If you need to add a var
  and you're at the cap, delete something safely-defaultable first (`PORT`
  is the one deliberately dropped from `render.yaml` for exactly this
  reason — Render auto-detects the open port fine without it) rather than
  just adding and hoping. After any env var change, always
  `GET /v1/services/{id}/env-vars` and diff the full key list against what
  you expect before trusting the deploy.
- **Text chat "worked" for video but silently never matched for text
  between the same two people** right after they'd already matched for
  video. Not a bug: `RECENTLY_MATCHED_EXCLUSION_WINDOW_MS` (app default
  3,600,000ms / 1 hour) excludes a pair from rematching in _any_ mode for
  that long, to stop two strangers getting instantly re-paired. With only
  2-3 friends testing, that's the entire queue, so any second attempt at a
  different mode has nobody left to match with until the window expires.
  Set short for this trial: `RECENTLY_MATCHED_EXCLUSION_WINDOW_MS=60000`
  (1 minute) in `render.yaml`.
