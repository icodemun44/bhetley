# Realtime architecture — Redis, Socket.IO, WebRTC, Coturn

How NepChat's realtime layer is split. This is the application architecture; it
does not imply any particular hosting. See "Future production scaling" at the
bottom for what changes when there is more than one API instance — **not built
yet**.

## Data ownership

| Layer                              | Owns                                                                                                                                                                                                           | Never owns                                                                                |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| **PostgreSQL / Neon** (via Prisma) | Users, auth sessions, `ChatSession` (every match, its `endedAt`/`endReason`), messages, reports, blocks, payments, subscriptions, usage ledger, moderation events, admin/audit records                         | —                                                                                         |
| **Redis / Valkey**                 | Ephemeral realtime state only: matchmaking queue, active-match lookup, presence, recently-matched exclusion, socket-event rate-limit counters, the pairing-tick lock                                           | Money, usage accounting, identity, moderation records, anything that must survive a flush |
| **WebRTC (browser ↔ browser)**     | The actual audio/video media                                                                                                                                                                                   | —                                                                                         |
| **Socket.IO**                      | Application realtime events (`chat:matched`, `chat:ended`, `queue:status`, `usage:update`, `chat:message:received`) **and** WebRTC signaling relay (`webrtc:offer` / `webrtc:answer` / `webrtc:ice-candidate`) | Media. No audio/video byte ever transits Node.                                            |
| **Coturn (TURN)**                  | Relaying media **only when direct P2P fails**                                                                                                                                                                  | —                                                                                         |

The rule: **persistent business state in Postgres, ephemeral realtime state in
Redis, media over direct P2P WebRTC, Coturn as fallback relay only.**

## Network flow

```
User A
  ├── HTTPS ──────────────► API (REST via @nepchat/client)        ← Postgres
  ├── Socket.IO ──────────► API (matchmaking, signaling relay)    ← Redis
  └── WebRTC ─────────────► User B         (direct P2P media)
                              └── if P2P fails ──► Coturn ──► User B
```

Node relays signaling SDP/ICE between the two matched sockets and nothing else.

## Realtime driver

`REALTIME_DRIVER` (env) selects where ephemeral state lives:

- **`memory`** — process-local `Map`s. Single instance only; all queue / match /
  presence state is lost on restart. Fine for Mode 1–3 local dev and CI.
- **`redis`** — `ioredis` against `REDIS_URL` (a `rediss://` TLS URL for a hosted
  Redis such as Upstash).

Blank `REALTIME_DRIVER` auto-selects: `redis` when `REDIS_URL` is set, else
`memory`. **Production refuses to boot on the memory driver** — set `REDIS_URL`.
Outside production, an unreachable `REDIS_URL` degrades to `memory` with a
`redis:error` log rather than crashing (`server.ts` probes it at boot).

The **Socket.IO Redis adapter** (`@socket.io/redis-adapter`, so `io.to(socketId)`
reaches a socket on another node) is installed only when `API_INSTANCE_COUNT > 1`.
On one instance it is pure overhead — a Redis `PUBLISH` per broadcast with no
other node listening — so the Redis driver runs without it until you actually
scale out.

Single reusable connection: `shared/redis/redis.client.ts#getRedis()` is the only
place an `ioredis` client is constructed (the adapter gets two `.duplicate()`s).
Modules never `new Redis()`.

### Redis key namespace (`REDIS_KEY_PREFIX`, default `nepchat:`)

| Key                                 | Type          | TTL                                    | Purpose                                 |
| ----------------------------------- | ------------- | -------------------------------------- | --------------------------------------- |
| `mm:queue:{mode}`                   | list          | — (entries expire)                     | FIFO queue of socket ids                |
| `mm:queue:{mode}:set`               | set           | —                                      | O(1) dedupe / membership                |
| `mm:entry:{socketId}`               | string (JSON) | `QUEUE_ENTRY_TTL_SECONDS`              | queue entry payload; absence ⇒ stale id |
| `match:{sessionId}`                 | hash          | `MATCH_STATE_TTL_SECONDS`              | active-match record                     |
| `match:sock:{socketId}`             | string        | `MATCH_STATE_TTL_SECONDS`              | socket → sessionId                      |
| `match:participant:{participantId}` | string        | `MATCH_STATE_TTL_SECONDS`              | participant → sessionId                 |
| `rm:{participantId}`                | zset          | `RECENTLY_MATCHED_EXCLUSION_WINDOW_MS` | recently-matched partners               |
| `presence:{participantId}`          | string        | `PRESENCE_TTL_SECONDS`                 | online marker (value = socketId)        |
| `lock:matching:tick`                | string        | `MATCHING_TICK_LOCK_TTL_MS`            | one pairing tick at a time              |
| `rl:{name}:{subject}`               | string        | per-limiter window                     | socket-event rate-limit counter         |

### Concurrency safety

- **`claimPair`** — a Lua script that atomically checks both socket ids are still
  queued, then `LREM`/`SREM`/`DEL`s both. Two ticks (or two instances) racing for
  the same candidate: exactly one wins.
- **Pairing tick lock** — `withLock("lock:matching:tick", …)` guards each tick in
  redis mode, so N instances don't all pair simultaneously. Lock TTL means a
  crashed holder is recovered on the next tick.
- **Queue dedupe** — `SADD` gate on enqueue; a socket can hold at most one entry
  per mode.
- Self-match is blocked in `findValidPair` (`participantId` equality); blocked
  pairs are checked at pairing time via `moderation`/`safety` services (Postgres);
  recently-matched pairs are excluded via the `rm:` zset.

## Presence

Heartbeat + TTL, not `socket.on("disconnect")` alone:

```
socket connect ─► presence:{p} = socketId  EX PRESENCE_TTL_SECONDS
client emits presence:heartbeat every ~12s ─► EXPIRE refresh
heartbeats stop (crash / sleep / network drop) ─► key expires ─► offline
socket disconnect ─► compare-and-delete (a newer socket's marker is kept)
```

A queued candidate is eligible to be matched if its socket is **connected to
this instance** (`io.sockets.sockets.has(socketId)`) — the live socket is the
authority, so a mobile browser that throttled its heartbeat timer while idle is
still matchable. The `presence:` key is only the fallback signal for a socket on
another instance. Presence is advisory; session time is still accrued from
server wall-clock on `usage:heartbeat`
(`usage/accrual-clock.ts`), never from presence.

## Redis failure behaviour

| Operation                                                | Redis down                                                                                      |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| REST endpoints, admin queries, auth, payments (Postgres) | unaffected — still serve                                                                        |
| `/healthz`                                               | still `200`; body carries `redis: "up" \| "down" \| "disabled"`                                 |
| Boot with `REDIS_URL` set, **`NODE_ENV=production`**     | `server.ts` probes Redis first; unreachable ⇒ `logger.fatal` + exit                             |
| Boot with `REDIS_URL` set, **non-production**            | probe fails ⇒ logs `redis:error`, sets `REALTIME_DRIVER=memory`, serves on the in-memory driver |
| Redis drops _after_ a successful boot (redis mode)       | `queue:join` returns `error { code: REALTIME_UNAVAILABLE }`; no crash; **no silent fall-back**  |
| Recovery                                                 | `ioredis` reconnects (`redis:reconnecting` → `redis:connected`); matchmaking resumes            |

The pairing tick is skipped entirely unless at least **two** connected sockets
are currently in the queue (`socket.data.queued`) — a lone waiter can only be
matched when a second person joins, and a join fires the tick directly. So an
instance with idle users, in-call users, or a single person searching costs
**no** Redis commands; the per-second Redis work only happens while ≥ 2 people
are actually waiting to be paired.

## Development modes

| Mode           | Command                                                                                                   | What runs                                                                 |
| -------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| 1 — Basic      | `REDIS_URL` blank in `apps/api/.env`, then `pnpm dev`                                                     | Next.js + API + Postgres, memory realtime driver                          |
| 2 — Realtime   | `docker compose up -d` (starts Postgres + Redis + coturn), `REDIS_URL=redis://localhost:6380`, `pnpm dev` | + Redis-backed matchmaking / presence / rate limiting / Socket.IO adapter |
| 3 — WebRTC     | Mode 2 + open `/chat` in two browser tabs                                                                 | + `getUserMedia` → `RTCPeerConnection` → direct P2P media (STUN)          |
| 4 — TURN relay | Mode 3 with coturn reachable; NAT blocks the direct path, or set `FEATURE_FORCE_TURN_RELAY=true`          | + media falls back through Coturn                                         |

`docker compose up -d` now starts **Postgres + Redis + Coturn** (Redis is no
longer behind a `stage2` profile). NepChat's Redis is published on host port
**6380** (6379 is a common collision).

## STUN / TURN

The browser never receives a permanent TURN secret. `modules/realtime/ice-config.ts`
mints short-lived HMAC credentials (`TURN_CREDENTIAL_TTL_SECONDS`) per participant
from `TURN_STATIC_AUTH_SECRET` (self-hosted) or fetches them from Metered, and
delivers them over the `webrtc:ice-servers` socket event. STUN URLs come from
`STUN_URLS`.

**P2P first (default).** `FEATURE_FORCE_TURN_RELAY=false` → the client sets
`iceTransportPolicy: "all"`: ICE gathers host + STUN-discovered (srflx) + relay
candidates and picks the best working pair, so a call only rides the TURN relay
when the direct path is blocked. This conserves the Metered free-tier quota
(forced relay burns ~0.5 GB/month in well under an hour of calling).

`FEATURE_FORCE_TURN_RELAY=true` reverts to `iceTransportPolicy: "relay"` — every
call goes through the relay, hiding both peers' public IPs at the cost of
bandwidth. Flip it once relay capacity is paid for.

## WebRTC connection lifecycle

`useWebRtc` exposes `connectionState` (`new → connecting → connected`, or
`failed` / `closed`). `ChatExperience`:

- shows a "connecting…" overlay until `connected`
- on `failed`, or if `connected` is not reached within 25s, emits
  `webrtc:failed` → the server ends the `ChatSession` with
  `SessionEndReason.ConnectionFailed` and notifies **both** peers, who then
  auto-requeue

`webrtc:failed` is the one signaling event with server-side behaviour; a fuller
`webrtc:ready / connected / ended` telemetry set is a possible follow-up.

---

## Future production scaling — **do not build now**

The application is single-instance today and correct that way. When traffic
justifies more than one API instance:

```
                         Internet
                            │
                    ┌───────┴───────┐
                 Frontend          Load balancer (sticky by socket)
                                    │
                        ┌───────────┼───────────┐
                     API #1       API #2       API #3
                        └───────────┼───────────┘
                                    │
                         ┌──────────┴──────────┐
                   Managed Redis/Valkey   Neon / Postgres
                                    │
                              Socket.IO adapter
                                    │
                            WebRTC P2P (A ↔ B)
                                    │
                        Dedicated Coturn server(s)  ← TURN fallback
```

What that needs, none of which is in scope here:

- Multiple API instances behind a load balancer. Set `API_INSTANCE_COUNT` to the
  real count — that installs the `@socket.io/redis-adapter`. Cross-node **match
  handoff** in `pairOnce` (both matched sockets may be on different instances) is
  the one remaining code change; today an instance only pairs its own sockets,
  and skips the tick when none of them are queued.
- Managed Redis/Valkey (a `rediss://` URL) instead of the compose container.
- One or more dedicated Coturn hosts with public IPs (`apps/api/deploy/coturn/`).
- `accrual-clock.ts` and `moderation/sampling-tracker.ts` still hold process-local
  `Map`s — acceptable single-instance, must move to Redis before scaling out.

Do not migrate hosting (Render, Neon, the frontend host) until real
traffic/load measurements justify it.
