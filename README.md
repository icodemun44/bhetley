# NepChat

Nepal-only anonymous 1:1 video and text chat. Node.js + React monorepo, structured as a modular
monolith so it can move fast now and split into separate services later without a rewrite.

## Stack

- **Monorepo:** pnpm workspaces + Turborepo
- **API:** Node 22+, Express 5, Zod, Socket.IO, Prisma + PostgreSQL 16
- **Web:** Next.js 16 (App Router, SSR/ISR), React 19, TanStack Query, next-intl (en/ne)
- **Admin:** React 19 + Vite, TanStack Query — internal panel for moderation queues, user
  management, and payment lookup
- **Video:** peer-to-peer WebRTC with a self-hosted coturn relay (no SFU)
- **Language:** TypeScript

## Getting Started

```bash
# 1. Install dependencies
pnpm install

# 2. Copy env files
cp .env.example .env
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
cp apps/admin/.env.example apps/admin/.env

# 3. Start infrastructure (Postgres + Redis + coturn)
docker compose up -d

# 4. Set up the database
pnpm --filter @nepchat/api db:generate
pnpm --filter @nepchat/api db:migrate
pnpm --filter @nepchat/api db:seed

# 5. Run everything
pnpm dev
```

- API: [http://localhost:4000](http://localhost:4000) (health: `/healthz`)
- Web: [http://localhost:3000](http://localhost:3000)
- Admin: [http://localhost:5173](http://localhost:5173) — no login form of its own; sign in via
  Web and an `ADMIN` account is redirected here (see "Admin access")

Set `JWT_SECRET` in `apps/api/.env` to any string of at least 32 characters before starting the
API — it refuses to boot on invalid config rather than failing later at runtime.

## Project Structure

```
apps/
  api/            Express API + Socket.IO (modular monolith — one folder per domain)
  web/            Next.js app (App Router) — features mirror the API's modules. SSR for SEO.
  admin/          Vite + React admin panel. No login form — reuses web's session.
packages/
  client/         Typed HTTP client (axios) shared by web + admin — the only path to the API
  components/     Shared layout shells (HeaderBar, Sidebar, AdminLayout) — apps plug in their
                   own router
  design-system/  Design tokens + UI primitives (Button, Input, Modal, Form), the single source
                   of truth for web + admin styling
  hooks/          Shared React hooks
  types/          Types shared across api/web/admin (enums, API response envelope)
  utils/          Runtime helpers shared across workspaces (+977 phone, Nepal date keys, HMAC)
docker-compose.yml  Local Postgres + Redis + coturn
```

Planning documents:

- `CLAUDE.md` — binding engineering rules
- `PRD_Nepal_Chat_App.md` — product requirements
- `Nepal Video Chat Architecture.pdf` — architecture, ADRs, cost model

`IMPLEMENTATION_PLAN.md` (phases, scope, exit criteria) and `MEMORY.md` (decisions and open
questions) also exist at the repo root but are local-only — see `.git/info/exclude`.

## Local infrastructure

Containers hold the infrastructure; the apps run on the host via `pnpm dev`. Running Next.js or
the API inside a container costs fast HMR and clean debugger attachment for no benefit at this
size.

Postgres is published on **5433** and Redis on **6380**, not their defaults (5432 / 6379), so
they do not collide with anything else already running on the machine. Change `POSTGRES_PORT` /
`REDIS_PORT` in `.env` (and `DATABASE_URL` / `REDIS_URL` in `apps/api/.env`) if you prefer other
ports.

Reset to a clean state:

```bash
docker compose down -v
docker compose up -d
pnpm --filter @nepchat/api db:migrate
pnpm --filter @nepchat/api db:migrate:test   # applies the same migrations to nepchat_test
pnpm --filter @nepchat/api db:seed
```

`docker compose up -d` creates the `nepchat_test` database automatically on a fresh volume (see
`docker/postgres-initdb/`) — tests and app code never share a database.

### Realtime driver (Redis vs in-memory)

Redis holds ephemeral realtime state — the matchmaking queue, active-match
lookup, presence, recently-matched history, socket-event rate limits, the pairing
lock — and, once there is more than one API instance, backs the Socket.IO
adapter. It is **never** the source of truth for money, usage, identity, or
moderation; those stay in Postgres.

- `REDIS_URL` set (the `.env.example` default, `redis://localhost:6380`) → the
  API runs Redis-backed matchmaking and presence.
- `REDIS_URL` blank → the API runs a process-local in-memory driver
  (single-instance, state lost on restart) — fine for basic feature work, not
  for chat load testing. Production refuses to boot in this mode.
- `REALTIME_DRIVER=redis|memory` forces the choice; blank auto-selects from
  `REDIS_URL`.

See `docs/architecture/realtime.md` for the full picture (key namespace, failure
behaviour, the four dev modes, WebRTC/Coturn split).

## Admin access

There is no self-serve signup for the admin panel and no separate login form — `apps/admin` has no
`/login` page. Signing in always happens on `apps/web`; on success, an `ADMIN`-role account is sent
to the admin panel instead of the regular app shell (same shared session, client-side redirect).
Visiting the admin panel while signed out bounces you to web's login and back.

This platform has no passwords anywhere — authentication is Google sign-in only. The **first**
admin in an environment is therefore bootstrapped by email: set `ADMIN_BOOTSTRAP_EMAIL` in
`apps/api/.env`, and while zero `ADMIN` users exist, the next Google sign-in matching that exact
email promotes the account to `ADMIN`. It fires once. From there, invite further admins from the
Team screen.

## Database Scripts

Run from `apps/api` (or via `pnpm --filter @nepchat/api <script>`):

| Script        | Purpose                                   |
| ------------- | ----------------------------------------- |
| `db:migrate`  | Create + apply a migration (dev)          |
| `db:deploy`   | Apply existing migrations (CI/production) |
| `db:generate` | Regenerate the Prisma client              |
| `db:seed`     | Seed demo data                            |
| `db:studio`   | Browse the database in Prisma Studio      |

## Environment Variables

| File              | Used by              | Notes                                                                                                                       |
| ----------------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `.env`            | `docker-compose.yml` | Postgres + Redis credentials and published ports (`POSTGRES_PORT` 5433, `REDIS_PORT` 6380)                                  |
| `apps/api/.env`   | API                  | `DATABASE_URL`, `REDIS_URL` (+ `REALTIME_DRIVER`), `JWT_SECRET`, token TTLs, `ALLOWED_ORIGINS`, Google OAuth, feature flags |
| `apps/web/.env`   | Web                  | `API_URL`, `SITE_URL` (server-only); `NEXT_PUBLIC_*` values are exposed to the browser                                      |
| `apps/admin/.env` | Admin                | `VITE_API_URL`, `VITE_WEB_URL` — both sent to the browser bundle                                                            |

`.env` files are gitignored; only the `.env.example` templates are committed. The API validates its
environment with Zod at boot and refuses to start on invalid config.

### GitHub Variables (CI only)

`.github/workflows/ci.yml` runs its own Postgres and Redis service containers and
addresses them directly (`localhost:5432` / `localhost:6379`) — `DATABASE_URL`, `DIRECT_URL`,
and `REDIS_URL` are fixed in the workflow, not configurable. Migrations are applied with
`db:deploy` before the test step.

The remaining placeholder values are read from repo **Settings → Secrets and variables →
Actions → Variables** and fall back to working defaults if unset. They are Variables, not
Secrets — nothing they point to is reachable.

| Variable        | Example value              |
| --------------- | -------------------------- |
| `CI_JWT_SECRET` | any string ≥ 32 characters |
| `CI_API_URL`    | `http://localhost:4000`    |
| `CI_SITE_URL`   | `http://localhost:3000`    |

A previously documented `CI_DATABASE_URL` variable is no longer used — delete it if set; a
stale value (e.g. pointing at port 5433) will otherwise just be ignored.

## Code Quality & Commits

- `pnpm lint` / `pnpm format` — ESLint (flat config, shared across all packages) and Prettier.
- `pnpm typecheck` — TypeScript in strict mode across every workspace.
- **Pre-commit:** staged files are auto-linted and formatted (Husky + lint-staged).
- **Branch names:**

  ```
  <type>/<short-kebab-case-description>

  feat/otp-verify-endpoint
  fix/matching-queue-double-pop
  refactor/usage-ledger-date-key
  ```

- **Commit messages** follow [Conventional Commits](https://www.conventionalcommits.org), enforced
  by a commit-msg hook (commitlint):

  ```
  <type>(<scope>): <subject, lower-case, no trailing period>

  feat(web): add phone login screen
  fix(api): reject payment callbacks with a tampered amount
  docs: update implementation plan
  ```

  - **Types:** `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `build`, `ci`, `perf`, `style`, `revert`.
  - **Scope** is optional, but if given must match a real workspace folder or one of the
    cross-cutting scopes — `deps`, `config`, `ci`, `release`. Scopes are read from `apps/*` and
    `packages/*` in `commitlint.scopes.cjs`, so a new package becomes a valid scope with no config
    change.

Hooks install automatically via `pnpm install` (the `prepare` script) — no manual step.

## Status

Phase 0 (foundation) is complete: the monorepo, shared packages, three app shells, local Docker
infrastructure, CI, and the quality gates all run green. No product features exist yet —
authentication is Phase 1. See `IMPLEMENTATION_PLAN.md` for what lands when.

"MVP" here means a scoped feature set, not a lower engineering bar. The security rules in
`CLAUDE.md` §7 are binding from the first feature: money and usage limits are server-authoritative,
secrets never reach the client, and `/security-review` is a required gate before authentication,
payments, and the admin panel ship.
