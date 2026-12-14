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
3. Save it — you'll paste it into Render in step 4.

### 2. TURN relay — Oracle Cloud Always Free VM + coturn

1. Sign up at oracle.com/cloud/free, create a VM instance (Ubuntu, either the
   `VM.Standard.E2.1.Micro` or an Ampere `A1.Flex` shape — both are in the
   Always Free tier).
2. Note the VM's public IP.
3. In the Oracle console: Networking → Virtual Cloud Networks → your VCN →
   Security Lists → Default Security List → **Add Ingress Rules**:
   - UDP 3478, source `0.0.0.0/0`
   - TCP 3478, source `0.0.0.0/0`
   - UDP 49160-49200, source `0.0.0.0/0`
   - TCP 49160-49200, source `0.0.0.0/0`
     (The VM's own firewall is opened by the install script below, but Oracle's
     Security List blocks traffic before it even reaches the VM — both are
     required. This trips up almost everyone on the free tier.)
4. SSH into the VM, copy up `apps/api/deploy/coturn/turnserver.conf.example`
   and `apps/api/deploy/coturn/install.sh` from this repo, then run:
   ```bash
   VM_PUBLIC_IP=<the VM's public IP> \
   TURN_STATIC_AUTH_SECRET=<TURN_STATIC_AUTH_SECRET from the secrets file> \
   bash install.sh
   ```
5. Verify: `sudo systemctl status coturn` should show active/running.

### 3. Google OAuth — Google Cloud Console (free)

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
4. Authorized redirect URI: `https://<your-render-service-name>.onrender.com/auth/google/callback`
   (you'll get the exact Render URL in step 4 below — Render assigns it from
   the service name immediately, even before the first deploy finishes).
5. Copy the Client ID and Client Secret.

### 4. API — Render (free)

1. Sign up at render.com, connect your GitHub account, give it access to
   this repo.
2. New → Blueprint → select this repo. Render should detect `render.yaml` at
   the repo root and propose one service, `bhetley-api`.
3. Before the first deploy, it'll prompt you to fill in every env var marked
   `sync: false`. Fill in:
   - `DATABASE_URL` — from step 1
   - `TURN_HOST` — the Oracle VM's public IP from step 2
   - `TURN_STATIC_AUTH_SECRET`, `JWT_SECRET`, `HASH_SECRET`,
     `PII_ENCRYPTION_KEY`, `GUEST_COOKIE_SECRET`, `OAUTH_STATE_SIGNING_SECRET`,
     `AD_REWARD_SIGNING_SECRET` — from the generated secrets file
   - `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET` — from step 3
   - `API_BASE_URL` — the Render URL Render shows you for this service
     (e.g. `https://bhetley-api.onrender.com`)
   - `ADMIN_BOOTSTRAP_EMAIL` — your own Google account email, so you become
     `SUPER_ADMIN` the first time you sign in
   - `ALLOWED_ORIGINS`, `WEB_APP_URL` — leave a placeholder for now
     (`https://placeholder.vercel.app`), you'll fix these in step 6
4. Deploy. `preDeployCommand` in the blueprint runs `prisma migrate deploy`
   automatically before each deploy, so the schema lands on first boot.
5. Confirm `https://<service>.onrender.com/healthz` returns 200 once it's up.

Free-tier note: the service spins down after ~15 minutes idle and takes
10-30s to wake on the next request. Expect that on the first hit after a gap.

### 5. Web — Vercel (free)

1. Sign up at vercel.com, connect GitHub, import this repo.
2. Framework preset: Next.js (auto-detected). **Root Directory: `apps/web`**
   — this is the one setting that must be set manually in a monorepo.
3. Env vars:
   - `NEXT_PUBLIC_API_URL` and `API_URL` — the Render URL from step 4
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
