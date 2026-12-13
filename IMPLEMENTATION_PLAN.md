# Implementation Plan — Nepal Video Chat Platform

What to build, in what order, and how we know each part is finished.

**Read first:**

- `CLAUDE.md` — engineering rules (types, constants, reuse, security, git). Binding.
- `PRD_Nepal_Chat_App.md` — product requirements.
- `Nepal Video Chat Architecture.pdf` / the published artifact — architecture, ADRs, cost model.

Coding conventions are **not** repeated here; they live in `CLAUDE.md`. This document covers
sequence, scope, and exit criteria only.

---

## 1. How this plan is structured

Work is organized into phases. Each phase is a **vertical slice**: schema → API → client → test,
shipped and demoable end to end. We do not build a "backend milestone" and a "frontend milestone"
separately — a phase that can't be clicked through isn't done.

Within a phase, chunks are ordered by dependency. Across phases, the order is mandatory where the
dependency graph says so.

**Guiding constraints** (from the architecture doc):

- Modular monolith. One API process, domain modules inside it.
- Server-authoritative for anything involving money, time limits, or trust.
- No Redis, no SFU, no microservices at MVP — each has a named trigger to revisit (§11).
- Every external provider sits behind a swappable interface.

Decisions that revise the architecture doc are recorded in §13. Read that section before P2 —
one of them changes the video cost model.

---

## 2. Stack

| Layer    | Choice                                              | Note                                                                                                               |
| -------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Monorepo | pnpm workspaces + Turborepo                         | Matches the sibling project (Outfiqe)                                                                              |
| Backend  | Node 22, Express 5, Zod, Socket.IO                  | Express+Zod for consistency with Outfiqe; Fastify was the original architecture pick and is equivalent technically |
| ORM / DB | Prisma + PostgreSQL 16 (Neon in prod)               | See architecture doc §Database                                                                                     |
| Web      | Next.js 16 (App Router), React 19, TanStack Query   | Vercel                                                                                                             |
| Admin    | React 19 + Vite, TanStack Query                     | Deployment target decided in Phase 6                                                                               |
| Realtime | Socket.IO on the Express HTTP server                | Signaling + matching only                                                                                          |
| Video    | P2P WebRTC + self-hosted coturn                     | No SFU — see architecture doc §Video                                                                               |
| Payments | eSewa ePay v2                                       | Server-authoritative                                                                                               |
| OTP      | Swappable provider; Sparrow SMS first               | `mock` provider in dev/CI                                                                                          |
| Hosting  | Vercel (web) + DigitalOcean (API, TURN) + Neon (DB) |                                                                                                                    |

---

## 3. Repository layout

```
apps/
  api/            Express 5 + Socket.IO — modular monolith, one folder per domain
  web/            Next.js App Router — features mirror the API's modules
  admin/          Vite + React internal panel
packages/
  client/         Typed axios client + typed socket client. The only path to the API.
  types/          Enums, DTOs, API response envelope
  utils/          Phone (+977), Asia/Kathmandu date keys, HMAC signing
  design-system/  Tokens + UI primitives — single source of truth for styling
  components/     Layout shells (HeaderBar, Sidebar, AdminLayout)
  hooks/          useSocket, useMatchmaking, useWebRTC, useHeartbeat, useInfiniteCursorPage
docker-compose.yml
turbo.json
pnpm-workspace.yaml
```

### `apps/api`

```
apps/api/
  prisma/           schema.prisma, migrations/, seed.ts
  src/
    modules/        auth trust matching realtime chat social usage payments
                    subscriptions moderation admin
    shared/
      config/       Zod-validated env — boot fails on invalid config
      prisma/       Client singleton
      middleware/   requireAuth, requireRole, rateLimit, errorHandler, requestId
      socket/       Socket.IO setup + connection auth
      errors/       AppError types + codes
      redis/        Stage 2 only — not created at MVP
    app.ts          Express assembly, no listen()
    server.ts       Boots app.ts + Socket.IO on one HTTP server
```

Each module owns routes, services, and Zod schemas. Boundary rules are in `CLAUDE.md` §6.

### `apps/web`

```
apps/web/src/
  app/
    (marketing)/    Public SSR pages — landing, ToS, privacy. Real metadata.
    (app)/          Guest + authenticated shell — chat, video, connections, account
  features/         Mirrors API modules: auth matching video chat social payments usage
  components/       Web-only, non-shared
  lib/              Client + socket instances
```

### `apps/admin`

```
apps/admin/src/
  features/         reports users payments audit-log team
  components/
  lib/
```

No login page — see §6.

---

## 4. Local development with Docker

**Principle: containers hold the infrastructure, the host runs the apps.** Postgres, coturn, and
(later) Redis run in Docker; `apps/*` run on the host via `pnpm dev`. Running Next.js or the API
inside a container costs you fast HMR and clean debugger attachment for no benefit at this size.

```
docker compose up -d      # infrastructure
pnpm dev                  # all three apps, on the host, via Turbo
```

### Services

| Service    | Phase        | Notes                                                                                                                                                                         |
| ---------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `postgres` | P0           | `postgres:16-alpine`, named volume, healthcheck                                                                                                                               |
| `coturn`   | P2           | `coturn/coturn`, static-auth secret shared with the API                                                                                                                       |
| `redis`    | Stage 2 only | Behind a compose **profile** so it doesn't start by default — matching the "no Redis at MVP" decision. `docker compose --profile stage2 up -d` when the trigger in §11 fires. |

### Requirements

- **Healthchecks on `postgres`**, with `pnpm dev` waiting on it. Without this, the API races the
  database on a cold start and fails confusingly on first boot after a reboot.
- **Named volumes**, not bind mounts, for Postgres data — bind-mounting a Postgres data directory
  on Windows is a known source of permission and corruption problems.
- **Credentials come from root `.env`**, the same file `DATABASE_URL` in `apps/api/.env` points at.
  One source of truth; no hardcoded passwords in `docker-compose.yml`.
- **`docker compose down -v` is the documented reset path** — drop volumes, re-run
  `db:migrate` + `db:seed`. Every developer should be able to get back to a known state in one
  command.

### coturn on Windows/macOS — a real gotcha

Docker Desktop has no host networking on Windows or macOS, and coturn wants a wide UDP relay port
range. Publishing thousands of UDP ports is slow to start and unreliable.

Configure coturn with a **deliberately narrow relay range** for local dev (e.g.
`min-port=49160 max-port=49200`) and publish only that range. Twenty ports is plenty for a couple of
local sessions and starts instantly. Production has no such constraint — the droplet gets the full
range.

Because §13.1 forces `iceTransportPolicy: 'relay'`, **video does not work locally without coturn
running**. That makes it dev-critical infrastructure, not an optional extra — a failing local TURN
setup looks identical to broken matching code, so P2's first task after the compose service is a
connectivity check that fails loudly and specifically.

### Production images

Local compose is not a deployment artifact. The API gets a separate multi-stage `Dockerfile`
(P7, for the droplet) that installs production dependencies only and runs as a non-root user. Web
deploys to Vercel and needs no image at all. Do not try to make one compose file serve both dev and
prod.

---

## 5. Dependency graph

```
P0 Foundation
   └─> P1 Auth ──┬─> P2 Video chat ──┬─> P3 Usage ──> P4 Payments
                 │                   │
                 │                   └─> P5 Text + Social
                 └─> (P6 Admin shell can start early, screens need P2/P4/P5 data)
P2..P5 ──> P6 Moderation + Admin ──> P7 Ads + Hardening
```

P3 depends on P2 (needs live sessions to meter). P4 depends on P3 (needs the subscription flag it
activates). P5 reuses P2's matching engine. P6 needs real data from P2/P4/P5 to review.

---

## 6. Admin access

Mirrors Outfiqe, adapted for phone-only auth (this platform has no passwords anywhere).

- Login always happens on `apps/web` `/login` (phone + OTP). An `ADMIN`-role user is redirected to
  `apps/admin`; same session, client-side redirect on role.
- `apps/admin` has no `/login`. Signed-out visitors bounce to web and back.
- **First admin:** `ADMIN_BOOTSTRAP_PHONE` in `apps/api/.env`. While zero `ADMIN` users exist, the
  next successful OTP verification for that number promotes that user to `ADMIN`. Fires once.
- Further admins are invited from the Team screen (P6) via SMS invite link.

---

## 7. Schema rollout

Models land in the phase that needs them. Enums land in `packages/types` in the same change.

| Phase | Models                                                                  |
| ----- | ----------------------------------------------------------------------- |
| P1    | `Participant`, `User`, `AnonymousIdentity`, `AuthSession`, `OtpAttempt` |
| P2    | `ChatSession`, `Block`, `Report` (minimal)                              |
| P3    | `UsageLedger`, `Subscription`, `AdReward`                               |
| P4    | `PaymentAttempt`, `SubscriptionEvent`                                   |
| P5    | `Message`, `Follow`                                                     |
| P6    | `ModerationEvent`, `AuditLog`; `Report` extended with review fields     |

`Participant` is introduced in P1 and sits above both `User` and `AnonymousIdentity`. This is what
makes blocking work for guests; retrofitting it later would be a painful migration, so it is not
deferrable.

**Seeding.** `prisma/seed.ts` grows with each phase: P1 seeds a verified user + an admin; P2 seeds
two participants and a completed session; P4 seeds payment attempts in each terminal state; P6 seeds
open reports. Seeds exist so admin screens and integration tests have realistic data without manual
clicking.

---

## 8. Quality gates

| Gate                        | When                                                        |
| --------------------------- | ----------------------------------------------------------- |
| `turbo run lint build test` | Every change                                                |
| `/code-review`              | Every phase PR                                              |
| `/security-review`          | **Mandatory** before P1, P4, P6 merge; full-repo pass in P7 |
| `web-design-guidelines`     | P2, P5, P6 — the UI-heavy phases                            |
| `agent-browser`             | P1+ — end-to-end flow verification                          |
| `run`                       | End of every phase — manual smoke test                      |

**Testing WebRTC headlessly:** launch Chromium with `--use-fake-device-for-media-stream` and
`--use-fake-ui-for-media-stream` so two automated sessions can complete a real handshake without
cameras. Set this up in P2; it's the only way matching/video gets regression coverage.

**Coverage:** start the threshold low (50%) at P0 and ratchet upward each phase. Do not gate P0/P1
velocity on an 80% target against a nearly empty repo.

---

## 9. Phases

Each phase lists tasks, explicit non-goals, and exit criteria. Exit criteria are testable
statements, not "looks done".

---

### P0 — Foundation

_A running, empty, properly-tooled monorepo._

- [ ] pnpm workspaces, Turborepo pipeline, root `tsconfig` with strict mode
- [ ] ESLint flat config + Prettier shared across workspaces
- [ ] Husky + lint-staged; commitlint with scopes derived from `apps/*`/`packages/*`
- [ ] `apps/api` skeleton: `app.ts`/`server.ts` split, `GET /healthz`, empty module folders,
      `shared/config/env.ts` (Zod, fail-fast), `shared/errors`, error-handling middleware,
      request-id middleware, `requireAuth`/`requireRole` stubs that throw
- [ ] `apps/web` skeleton: App Router, root metadata, placeholder landing
- [ ] `apps/admin` skeleton: Vite shell, no login page
- [ ] `packages/types`: response envelope + initial enums (`ParticipantKind`, `UserRole`)
- [ ] `packages/utils`: `+977` validator/formatter, `getNepalDateKey()`, HMAC helper
- [ ] `packages/design-system`: tokens + Button, Input, Modal, Form
- [ ] `packages/components`: HeaderBar, Sidebar, AdminLayout
- [ ] `packages/hooks`: `useApiClient`
- [ ] `packages/client`: typed axios instance, envelope unwrapping, auth interceptor (stub)
- [ ] **i18n from day one** — `next-intl` in `apps/web` with `en` and `ne` message catalogs, even
      if `ne` starts as a copy of `en`. No user-facing string is ever hardcoded in a component.
      The PRD requires Nepali UI; retrofitting i18n after five phases of hardcoded strings is a
      multi-day rewrite, so the wiring goes in before there are strings to migrate.
- [ ] **Sentry wired in all three apps** at scaffold time (free tier), plus structured logging with
      request ids. Debugging P1 auth without error tracking wastes more time than setting it up now.
- [ ] Feature-flag helper reading from Zod-validated env (`FEATURE_TEXT_CHAT`, `FEATURE_ADS`, ...)
      so later phases can ship dark and be enabled per environment
- [ ] Prisma init + `db:generate|migrate|deploy|seed|studio` scripts
- [ ] `docker-compose.yml` per §4 — Postgres 16 with a healthcheck and named volume, credentials
      from root `.env`, `redis` defined behind a `stage2` profile but not started
- [ ] `pnpm dev` waits for the Postgres healthcheck before starting the API
- [ ] CI: install → typecheck → lint → test → build via Turbo, Postgres service container
- [ ] `.env.example` for root/api/web/admin showing the full eventual shape
- [ ] Root `README.md` in the sibling project's style

**Non-goals:** no auth, no domain logic, no Redis, no Docker for the app itself.

**Split this across 2–3 PRs** (tooling / packages / apps+CI) rather than one review-proof
mega-diff.

**Exit:** `pnpm install && docker compose up -d && pnpm dev` boots all three apps; CI green on a
clean clone; `/code-review` passed.

---

### P1 — Authentication

_Phone OTP, guest identity, sessions. Everything downstream depends on this._

- [ ] Schema: `Participant`, `User`, `AnonymousIdentity`, `AuthSession`, `OtpAttempt`
- [ ] OTP provider interface + `MockOtpProvider` (dev/CI) and `SparrowSmsProvider`
- [ ] `POST /auth/otp/send`, `POST /auth/otp/verify` — hashed codes, 5-min TTL, 5-attempt cap,
      3/hr per phone, 10/hr per IP
- [ ] Guest identity middleware — signed cookie → `AnonymousIdentity` → `Participant`, issued
      silently on first visit
- [ ] Sessions: short-lived JWT + httpOnly/Secure/SameSite rotating refresh cookie;
      `POST /auth/session/refresh`; `AuthSession` row per device
- [ ] Real `requireAuth` / `requireRole`
- [ ] Turnstile verified server-side before an OTP is sent
- [ ] ToS + 18+ attestation recorded with a timestamp
- [ ] Web `/login` flow, guest banner, ToS modal, role-based redirect helpers
- [ ] `packages/client` auth methods + working refresh interceptor
- [ ] `ADMIN_BOOTSTRAP_PHONE` promotion

**Non-goals:** no passwords ever, no email, no social login, no device-management UI (the rows
exist; the screen comes later).

**Exit:** integration test covers send → verify → session → refresh → revoke; rate limits proven by
test, not by inspection; `agent-browser` completes guest → OTP → authenticated; **`/security-review`
passed**.

---

### P2 — Random Video Chat

_The core product. Video first, per product priority. The matching engine built here is reused by
text in P5._

- [ ] `shared/socket`: Socket.IO on the Express server, connect-time auth resolving `Participant`,
      heartbeat wiring
- [ ] Matching module: in-memory FIFO queue, pairing loop, recently-matched exclusion (~10
      partners / 1 hour), `join_queue` / `leave_queue` / `skip`
- [ ] Realtime module: offer/answer/ICE relay between paired sockets. Signaling only — never media.
- [ ] `ChatSession` created on match, closed with an `end_reason` on skip/disconnect/timeout
- [ ] `Block` model + enforcement in the candidate pool at pairing time, working for anonymous
      participants
- [ ] `Report` (minimal) → immediate mutual block. The full pipeline is P6; this part is not
      safely deferrable.
- [ ] **Force `iceTransportPolicy: 'relay'`** so peers never learn each other's IP address (§13.1).
      Behind a feature flag so the policy can be changed without a deploy.
- [ ] coturn: compose service with a narrow local relay port range (§4), static-auth secret shared
      with the API, plus droplet provisioning notes for prod
- [ ] TURN connectivity check that fails loudly on startup — a misconfigured local TURN is
      indistinguishable from broken matching code otherwise
- [ ] **Graceful shutdown**: on SIGTERM, notify queued and in-call clients to re-queue, drain, then
      exit. A single-instance in-memory queue means every deploy otherwise drops live calls
      silently (§13.4).
- [ ] Web: lobby, `getUserMedia` + `RTCPeerConnection` driven by signaling, video tiles,
      skip/report/block controls, searching/connecting/failed states, and an explicit
      camera-permission-denied state
- [ ] `packages/hooks`: real `useSocket`, `useMatchmaking`, `useWebRTC`
- [ ] `packages/design-system`: `VideoTile`, `CallControls`
- [ ] Fake-media-device harness for automated two-session tests (§8)

**Non-goals:** no text chat yet, no filters (gender/province/language), no reconnect-to-same-peer,
no recording, no SFU.

**Exit:** two automated sessions match and exchange media; skip and block both provably prevent
re-match; a mid-call disconnect frees the peer back to the queue; a deploy during an active call
re-queues both users instead of hanging them; neither peer can observe the other's IP;
`web-design-guidelines` passed on the call UI.

---

### P3 — Server-Authoritative Usage

_The free-tier limit, enforced where it can't be tampered with._

- [ ] `UsageLedger` keyed `(participantId, dateKey)` via `getNepalDateKey()` — a new row appears
      naturally each Kathmandu day, no reset cron
- [ ] Heartbeat handler (~20s) accruing seconds from server wall-clock
- [ ] Limit check per heartbeat → `time_expired` event + server-forced session end
- [ ] `Subscription` model; limit check skipped while active (admin-settable flag for now)
- [ ] Web countdown driven by a `usage_update` socket event, not a poll
- [ ] `AdReward` model + ad-reward granting designed for **server-side verification from the start**
      (§13.5) — the endpoint accepts the ad network's signed server-side-verification callback, not
      a client claim of "I watched it". Stubbed with a signed test payload until P7 wires a real SDK.

**Non-goals:** no real ad SDK (P7), no payments (P4), no per-device metering — the ledger is per
participant across all devices by design.

**Exit:** a test drives heartbeats past the cap and asserts a server-forced disconnect; a date-key
unit test proves rollover without waiting for midnight; a second tab cannot earn extra time.

---

### P4 — Payments (eSewa)

_Real subscription activation._

- [ ] `PaymentAttempt` with a unique constraint on `transaction_uuid`
- [ ] `POST /payments/initiate` — server-generated uuid, server-derived amount from a plan config,
      server-computed signature
- [ ] `POST /payments/callback` — verify signature, then independently confirm via eSewa's status
      API before trusting success
- [ ] State machine `PENDING → PROCESSING → SUCCESS | FAILED | EXPIRED`, idempotent transitions
- [ ] Reconciliation job (systemd timer → `pnpm --filter api reconcile:payments`, hourly) resolving
      stuck attempts
- [ ] `subscriptions`: activation from a verified attempt; repeat purchase extends rather than
      duplicates; `SubscriptionEvent` per change
- [ ] Web: pricing/upgrade modal, redirect, success/failure return pages
- [ ] `packages/types`: `PaymentStatus`, `SubscriptionPlan`

**Non-goals:** no coins/wallet ledger, no auto-renewal billing, no refund flow, no second gateway
(Khalti/IME) — all deliberately deferred.

**Exit:** tests prove duplicate callback is a no-op, tampered amount is rejected, forged signature
is rejected, and a timed-out attempt is resolved by reconciliation. **`/security-review` passed.**

---

### P5 — Text Chat & Social Graph

_Reuse the matching engine; add the retention layer._

- [ ] Matching partitioned by `mode: text | video`, same loop and exclusion logic
- [ ] `Message` + retention purge (>30 days, unless attached to an open report)
- [ ] Text chat UI over the existing `ChatSession` machinery
- [ ] `social`: follow/unfollow, cursor-paginated connections (`useInfiniteCursorPage`)
- [ ] DMs over REST + TanStack Query — not a new socket channel
- [ ] Web: Connections tab, DM threads

**Non-goals:** no group chat, no media attachments in DMs, no read receipts, no typing indicators.

**Exit:** cursor pagination verified against a seeded large follow list; retention purge covered by
a test; `web-design-guidelines` passed on the new screens.

---

### P6 — Moderation & Admin

_Reactive moderation and a real internal tool._

- [ ] `ModerationService` with `moderateText()` (keyword/regex) and `moderateFrame()` (self-hosted
      NSFW classifier) behind a swappable interface
- [ ] **Sample the _remote_ stream on the receiving peer, never the local stream** (§13.2). The
      person being sampled must not be the one running the sampler.
- [ ] Flagging policy, in priority order: every participant's **first few sessions** at a low rate
      (catches first-time abuse before anyone is harmed), reported participants at a high rate, and
      everyone else at a low random rate. Reactive-only sampling means the first incident always
      lands on a real user (§13.3).
- [ ] Frame pipeline: downsampled frame → moderation endpoint → auto-disconnect +
      `ModerationEvent` on a hit. Frames are classified and discarded, never stored, unless
      attached to a report as evidence.
- [ ] Missing-sample detection: a session that should be sampling but sends nothing is itself a
      signal — flag rather than assume healthy.
- [ ] `AuditLog` written through by every admin action
- [ ] `Report` extended with status/review fields
- [ ] Admin screens: reports queue, user search/suspend/ban, payment lookup, audit log, team invite
- [ ] Admin deployment target decided and provisioned

**Non-goals:** no paid moderation API, no scanning of _every_ frame of every session, no ML
training, no appeals workflow beyond a manual admin action.

**Exit:** `agent-browser` walks report → auto-flag → admin ban end to end; every destructive admin
action provably writes an audit row; **`/security-review` passed**.

---

### P7 — Ads & Production Hardening

- [ ] Rewarded-video SDK wired to P3's ad-reward endpoint via its server-side-verification callback,
      with an explicit no-fill fallback
- [ ] Lobby banner/sponsorship placement
- [ ] Rate-limit pass across every route and socket event; CSP headers; Turnstile coverage audit
- [ ] UptimeRobot on web, API, and TURN (Sentry already landed in P0)
- [ ] Nepali (`ne`) translation pass — catalogs exist from P0; this is the review, not the wiring
- [ ] Load test of the matching/signaling path (k6 or artillery)
- [ ] Full-repo `/security-review`
- [ ] Multi-stage production `Dockerfile` for the API — production deps only, non-root user (§4)
- [ ] Legal review of ToS, privacy policy, retention windows
- [ ] Production runbook: droplet provisioning, Caddy, systemd units, Vercel project, Neon prod
      branch, DNS cutover order (root → Vercel; `api.` → Cloudflare-proxied → DO)

**Exit:** the launch checklist in §12 is fully green.

---

## 10. Per-change checklist

- [ ] Migration written and applied; `packages/types` updated if enums changed
- [ ] Tests for new logic; a failing-without-the-fix test for bug fixes
- [ ] `turbo run lint build test` clean
- [ ] `/code-review` addressed
- [ ] Phase skill checkpoints run (§8)
- [ ] `.env.example` updated if config changed
- [ ] Plan or architecture doc updated if a decision changed

---

## 11. Deferred, with triggers

Nothing here is built until its trigger fires. Named triggers exist so these are decisions, not
drift.

| Deferred                           | Trigger to revisit                                                                                                 |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Redis (Sorted Set queue + Pub/Sub) | A second API instance exists. Not Streams — see architecture ADR.                                                  |
| SFU (self-hosted or managed)       | TURN relay bandwidth approaches managed-SFU pricing, or recording/adaptive-bitrate/group calls become requirements |
| Paid moderation API                | Report volume outpaces the self-hosted classifier                                                                  |
| Read replica                       | Admin/analytics reads contend with the write path                                                                  |
| Native mobile app                  | Web retention proves the product                                                                                   |
| Second payment gateway             | eSewa coverage proves insufficient                                                                                 |
| Coins/wallet ledger                | A monetization need the subscription + ad model cannot express                                                     |
| Microservice split                 | A single module demonstrably needs independent scaling                                                             |

---

## 12. Launch checklist

- [ ] Legal review of ToS, privacy policy, retention complete
- [ ] Full-repo `/security-review` with no open Critical/High findings
- [ ] Payment reconciliation verified running on schedule in production
- [ ] Report → mutual block verified for anonymous participants
- [ ] Sentry + uptime live on web, API, TURN
- [ ] Real eSewa production credentials configured; one real transaction completed
- [ ] SMS provider account funded; production rate limits confirmed
- [ ] Backups verified restorable, not just enabled

---

## 13. Revisions to the architecture doc

Issues found reviewing the plan against the architecture. Each is a deliberate change, not drift.
The architecture doc should be updated to match.

### 13.1 P2P WebRTC exposes each peer's IP address to the other peer — force relay

**The problem.** Direct P2P is what makes the video budget work, but it has a consequence the
architecture doc never stated: in a direct connection, both browsers learn each other's public IP.
On a platform that pairs _anonymous strangers_, that is a doxxing vector — an IP is enough to
approximate a city, identify an ISP, or feed a harassment campaign, and this product's whole
premise is connecting people who don't know each other.

**The fix.** Set `iceTransportPolicy: 'relay'` so all media flows through our TURN server and
neither peer ever sees the other's address. TURN acts as a privacy proxy, not just a NAT fallback.

**The cost.** This is the part that changes the model. The architecture doc assumed ~18% of
sessions relay; forcing relay makes it 100% — roughly **5.5× the projected TURN bandwidth**. At MVP
scale (100–500 users) that is a few hundred NPR — cheap insurance. At 1,000 DAU it is roughly
NPR 3,000–5,500 instead of 500–1,000. At 10,000 DAU it becomes the dominant infrastructure cost and
forces the SFU conversation earlier than §11 assumed.

**Recommendation:** ship relay-forced. Safety is not the place to save NPR 500/month at launch, and
a doxxing incident on a Nepal-only anonymous app is not a recoverable reputational event. Revisit
at ~1–2k DAU, when the delta becomes material — by then there is revenue and real usage data.
Implemented behind a feature flag so it can be flipped without a deploy.

### 13.2 Client-side frame sampling can't be trusted on the sampled client

**The problem.** P6 originally had each client sample its own camera and post frames for
classification. An abuser controls their own client — they simply don't send frames, or send clean
ones. The moderation pipeline would have been theatre against exactly the person it targets. And
because media is P2P, the server cannot sample it independently.

**The fix.** Sample the **remote** stream on the _receiving_ peer's device. The victim's browser
captures frames of what it is being shown and submits them. An abuser cannot tamper with their
victim's client. A session where sampling is expected but no frames arrive is itself suspicious and
gets flagged.

This preserves the P2P cost advantage while making moderation meaningfully enforceable.

### 13.3 Reactive-only moderation guarantees the first incident lands on a user

**The problem.** Sampling only _reported_ participants means detection begins after harm. For
anonymous video with minors plausibly present, "we catch it the second time" is not a defensible
posture.

**The fix.** Sample every participant's first few sessions at a low rate, reported participants at
a high rate, and a small random share of everyone else. New-account abuse — the dominant pattern on
this kind of platform — is caught on the first attempt, and cost still scales with risk rather than
with total traffic.

### 13.4 A single instance with an in-memory queue makes every deploy an outage

**The problem.** One API droplet holding queue state in memory means each deploy silently drops
everyone queued or in a call.

**The fix.** Graceful shutdown on SIGTERM: stop accepting new matches, tell connected clients to
re-queue, drain, exit. Clients already reconnect with backoff; they just need to be told. Deploy
during low-traffic hours until there is a second instance (which is also the Redis trigger in §11).

### 13.5 Ad rewards must be server-verified

Granting bonus minutes on a client's word that an ad played is free money for anyone with dev
tools. The endpoint takes the ad network's signed server-side-verification callback instead. Built
this way from P3 rather than retrofitted in P7, since the data model differs.

### 13.6 i18n cannot be retrofitted cheaply

The PRD requires a Nepali UI. Hardcoding English strings through five phases and extracting them
later is a multi-day mechanical rewrite with a long tail of missed strings. `next-intl` goes in at
P0, before there are strings to migrate, even though the `ne` catalog starts as a copy of `en`.

### 13.7 Observability at P7 is too late

Error tracking was scheduled for hardening, but the phases that most need it are the earliest ones
— debugging OTP delivery or a WebRTC handshake failure without Sentry means reproducing from user
reports. Moved to P0.

---

## 14. Open before P1

- **Free daily limit (minutes).** The mechanism doesn't care; the config value must be decided
  before P3 ships.
- **eSewa merchant account + sandbox credentials.** Needed for P4; merchant onboarding takes time,
  so start it during P0/P1.
- **SMS provider account and current per-SMS pricing.** Needed before P1 goes beyond `MockOtpProvider`.
