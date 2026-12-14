# Analytics metrics — canonical definitions

Every number in the admin Analytics page (`apps/admin/src/features/analytics/AnalyticsPage.tsx`)
is derived from server-authoritative rows already written by the product's normal operation —
`ChatSession`, `Follow`, `Message` — via `apps/api/src/modules/admin-analytics/`. Nothing here is
computed from client timers, `localStorage`, or admin-entered values. This document is the
reference for what each number means and how to reproduce it by hand against Postgres.

## Identity

`Participant.id` is the one identity used everywhere. It's a server-generated cuid, stable across
a guest's entire lifetime via a signed, HttpOnly `nc_gid` cookie (400-day max-age,
`apps/api/src/modules/auth/guest-cookie.ts`) — never IP-derived, never exposed in the admin UI.
For an authenticated user it's the same `Participant.id` the `User` row hangs off of
(`User.participantId`). Guest vs. authenticated is `Participant.kind`.

## Timezone

All timestamps are stored in UTC. Every "day" in this document means a **Asia/Kathmandu**
calendar day (UTC+5:45, no DST). `packages/utils/src/nepal-date.ts` provides
`getNepalDateKey()`/`nepalDateKeyToUtcRange()`, the single source of truth for that conversion —
every query in `admin-analytics` uses it, never the server's own (UTC) day boundary.

## The chat session entity

Bhetley already has exactly the entity the product needs: `ChatSession`
(`apps/api/prisma/schema.prisma`). One row is created the moment two queued participants are
_matched_ (`startChatSession()`, called from `pairOnce()` in
`apps/api/src/modules/matching/pairing.ts`) — this is "match found." There is no separate
"matchmaking attempt" row for a search that never finds a match; that state is ephemeral
(Redis/in-memory queue only) and is intentionally not persisted (see **DAU** below for why).

A session's fields:

- `startedAt` — match-found time.
- `connectedAt` — when the two sides actually established media. Set immediately at creation for
  `TEXT` mode (no connection phase). For `VIDEO` mode, set the first time either peer's
  `RTCPeerConnection` reaches `connectionState === "connected"` and reports it via the
  `webrtc:connected` socket event (new — see below). `NULL` means the match never actually
  connected.
- `endedAt` / `endReason` — set once, idempotently, by `endChatSession()`
  (`apps/api/src/modules/chat-session/service.ts`), which every ending path (skip, report,
  disconnect, WebRTC failure, time limit, moderation block, server shutdown) already funnels
  through. A duplicate end event is a no-op (`updateMany({ where: { endedAt: null } })`).

## DAU

**Distinct participants with qualifying activity in the range.** Qualifying activity is:
appearing as a participant in a `ChatSession` created in the range, sending a direct message
(`Message.kind = DIRECT`) in the range, or creating/accepting a `Follow` in the range.

**Decision, stated explicitly:** raw matchmaking-queue joins that never produce a match are _not_
qualifying activity and are not persisted at all — the queue is Redis-only today, and writing a
Postgres row for every search (most of which succeed in well under a second) would add
non-trivial write volume to the hottest path in the app for activity that, by definition, never
resulted in the person doing anything with another human. "Successfully entering the matching
flow" is interpreted as _the match succeeding_, not merely clicking start.

Admin activity, health checks, and page views are never qualifying activity — there's no event
for any of them in this model to begin with.

```sql
SELECT COUNT(DISTINCT participant_id) FROM (
  SELECT "participantAId" AS participant_id FROM chat_sessions WHERE started_at >= :from AND started_at < :to
  UNION SELECT "participantBId" FROM chat_sessions WHERE started_at >= :from AND started_at < :to
  UNION SELECT sender_participant_id FROM messages WHERE kind = 'DIRECT' AND created_at >= :from AND created_at < :to
  UNION SELECT recipient_participant_id FROM messages WHERE kind = 'DIRECT' AND created_at >= :from AND created_at < :to
) qualifying;
```

## Sessions / user

`total ChatSessions in range / DAU-qualifying participants in range` (same population as DAU, so
the two numbers are always consistent with each other on the dashboard). A "session" here is a
matched pair, per the model above — a search that never matched is not a session.

## Average / median / p25 / p75 / p90 conversation duration

Over `ChatSession` rows in range where **`connectedAt IS NOT NULL`** (excludes matchmaking time,
failed WebRTC connections, and anything that never connected): `endedAt - connectedAt`, in
seconds. Uses Postgres `PERCENTILE_CONT` for the percentiles. A session still open (no `endedAt`)
at query time is excluded, not counted as zero-length.

## Skip rate

`sessions ended with endReason = SKIPPED / sessions with connectedAt IS NOT NULL`, both within
range. The denominator is _connected_ sessions specifically — a session that failed to connect
was never available to be skipped, so it can't inflate or deflate the skip rate. `PEER_DISCONNECTED`,
`CONNECTION_FAILED`, `TIME_LIMIT_REACHED`, `REPORTED`, and `MODERATION_BLOCKED` are all reported
as their own separate breakdown, never folded into "skipped."

## Successful connection rate

`sessions with connectedAt IS NOT NULL / all ChatSessions` in range. Every `ChatSession` row is,
by construction, a produced match candidate (see "The chat session entity" above), so this is
exactly "matches that actually connected / matches found." Distinguishing this from a raw skip or
a `SERVER_SHUTDOWN` is why `connectedAt` exists as its own field rather than being inferred from
`endReason`.

## Meaningful conversations (north-star)

A connected conversation (`connectedAt IS NOT NULL`, `endedAt IS NOT NULL`) lasting **at least
120 seconds** (`endedAt - connectedAt >= 120`). Shown with a period-over-period % change like DAU.
This exists because raw DAU treats someone who opened the app and immediately left the same as
someone who had a real conversation — meaningful conversations don't.

## Repeat / returning users

- **Daily repeat user**: a participant with ≥2 qualifying `ChatSession`s on the same Nepal
  calendar day.
- **Weekly returning user**: a participant with qualifying activity on ≥2 distinct Nepal calendar
  days within a rolling 7-day window.
- **D1 / D7 / D30 retention**: cohort-based. A participant's cohort day is the Nepal calendar day
  of their _first-ever_ qualifying activity. They count toward D*N* if they also have qualifying
  activity on cohort-day + N. Computed over a bounded lookback (60 days) so the query stays cheap;
  a cohort whose +N day hasn't happened yet, or falls outside the lookback, reports `null`
  ("no historical data yet"), never a fabricated 0%.

## Follows

`Follow` rows with `status = ACCEPTED` (mutual). "New follows today" = accepted in range.
"Follows / active user" = new-in-range / DAU. A follow can only be created once per pair
(`@@unique([followerUserId, followingUserId])` — re-requesting an already-accepted follow is a
no-op in `sendFollowRequest()`), so duplicate requests never double-count.

**Conversation → follow conversion** = distinct `ChatSession`s that have at least one `Follow`
with `originChatSessionId` pointing at them, divided by connected sessions in range.
`originChatSessionId` (new field) is set only when a follow is sent from inside an active call
(`ChatExperience.tsx`'s follow button passes the live `sessionId`), and only after the server
verifies that session really did pair the two people involved — never trusted blindly from the
client. Follows made from the Connections page or elsewhere have no origin and are excluded from
this specific ratio (they still count in the plain follow totals above).

## DMs

`Message.kind = DIRECT` only — session-chat messages (`kind = SESSION`) are a different, ephemeral
concern (30-day retention, `purgeExpiredSessionMessages`) and are not part of DM analytics.
"DM users" = distinct participants who sent or received a direct message in range. "Messages" =
count in range. "New DM threads" = distinct unordered (participant, participant) pairs whose
_earliest-ever_ direct message falls inside the range. Only metadata (sender, recipient, thread,
timestamp, count) is ever used — message bodies are never read for analytics.

## Funnel

```
Matches found (ChatSession count)
  → Connections established (connectedAt IS NOT NULL)
  → Meaningful conversations (>= 120s connected)
  → Follows (accepted, in range)
  → DMs (participants who sent >= 1 DM, in range)
```

Each step reports `pctOfPrevious`. This is a simplification for readability — follows/DMs aren't
literally a subset of that range's meaningful conversations (a DM can follow a connection made
days earlier), so treat the funnel as showing _relative scale_, not a strict cohort waterfall;
the exact cohort number for the one step that _is_ strictly attributable is the conversion ratio
above.

## Pre-migration data cutover

`connectedAt` did not exist before this feature shipped. Existing `TEXT`-mode `ChatSession` rows
were backfilled with `connectedAt = startedAt` in the same migration (deterministic — text mode
never had a connection phase, so this isn't a guess). Existing `VIDEO`-mode rows were **left
`NULL`** — there is no way to know, after the fact, whether an old video call actually connected,
and guessing would violate "don't fabricate historical data." Any metric that depends on
`connectedAt` (connection rate, duration, meaningful conversations, skip rate) is only accurate
for date ranges starting at or after this migration's deploy date; the admin UI labels this
cutover rather than silently under-reporting older ranges. `Follow.originChatSessionId` has the
same shape of limitation — only follows created after this shipped have an origin, so conversion
data for older ranges is right-censored.

## Deliberately not built yet

No `daily_platform_metrics` rollup table. At Bhetley's current scale, direct Postgres aggregation
queries over properly indexed columns (`ChatSession.startedAt`/`endReason`/`connectedAt`,
`Follow.createdAt`/`status`, `Message.kind`/`createdAt`) are fast enough on every admin page load.
If/when that stops being true, a daily rollup keyed by Nepal date is the natural next step — it
would be a derived cache of exactly the queries in this document, not a new source of truth.
