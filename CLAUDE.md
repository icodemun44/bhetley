# Engineering Rules

Binding rules for this codebase. Read `IMPLEMENTATION_PLAN.md` for what to build and in what
order; this file is how to build it. When a rule here conflicts with a suggestion elsewhere,
this file wins.

---

## 1. Reuse before writing

Before creating anything, search for what exists. In order:

1. `packages/design-system` — every UI primitive (Button, Input, Modal, Form, VideoTile,
   CallControls). Never hand-roll a button, never inline a hex color, never re-implement a
   primitive that exists.
2. `packages/components` — layout shells (HeaderBar, Sidebar, AdminLayout).
3. `packages/hooks` — shared React hooks.
4. `packages/utils` — runtime helpers (phone validation, date keys, signing).
5. `packages/types` — enums, DTOs, the API response envelope.
6. `packages/client` — the only way web/admin talk to the API. No raw `fetch`/`axios` in an app.

A new primitive belongs in `packages/design-system`, not in an app. If it's needed twice, it
belongs in a package the first time you notice. Duplicating a component into `apps/*` is a
review-blocking defect.

Styling comes from design tokens. No magic hex values, no ad-hoc spacing numbers, no one-off
font sizes in app code.

---

## 2. Types

- TypeScript strict everywhere. `any` is banned — use `unknown` and narrow it.
- No non-null assertions (`!`). Handle the null case or prove it away with a type guard.
- Types shared by more than one workspace live in `packages/types`. An app never re-declares a
  shape the API already defines.
- Prisma is the source of truth for persisted shapes. Derive from generated types rather than
  hand-copying model fields.
- Validate at every boundary with Zod: HTTP request bodies/params/query, socket event payloads,
  environment variables, and third-party webhook payloads. Infer the TypeScript type from the
  Zod schema (`z.infer`), never maintain both by hand.
- Every API response uses the shared envelope from `packages/types`. No bespoke response shapes.

## 3. Constants and enums

- No magic numbers or magic strings in logic. Name them, and put them where they belong:
  module-level `const` for a single module, `packages/types` (enum) or a shared config module
  when crossed between workspaces.
- Fixed sets of values are enums or `as const` unions in `packages/types` — never loose strings.
  This covers: participant kind, session end reason, report reason, moderation event type,
  payment status, subscription plan, chat mode, user role.
- Tunables (daily free seconds, OTP TTL, rate limits, heartbeat interval, queue exclusion
  window) live in one config module per app, sourced from Zod-validated env where they differ
  per environment. Never inline a tunable at its call site.
- Enum values persisted to the database are stable strings. Renaming one requires a migration.

## 4. Comments

**No comments in code. None.** Not `//`, not `/* */`, not JSDoc, not section banners, not "why"
explanations, not TODOs. This is strict, with no exception for a non-obvious rationale, a provider
quirk, or a protocol requirement — put that in the commit message, `IMPLEMENTATION_PLAN.md`, or
`MEMORY.md` instead, never in the file itself.

If something feels like it needs a comment to be understood, rename things or extract a function
until it doesn't. Naming carries the intent: `secondsUsedToday`, not `n`; `isBlockedPair()`, not
`check()`. Booleans read as assertions (`isActive`, `hasVerifiedPhone`). Functions are verbs.
Types are nouns.

This applies to Prisma schema doc-comments (`///`) too — model and field names must be
self-explanatory without them.

## 5. Git

- Conventional Commits, enforced by commitlint:
  `<type>(<scope>): <subject, lower-case, no trailing period>`
- Types: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `build`, `ci`, `perf`, `style`, `revert`.
- Scopes come from `apps/*` and `packages/*`, plus `deps`, `config`, `ci`, `release`.
- Branches: `<type>/<short-kebab-case-description>`.
- **No AI/Claude attribution in commits, PR bodies, or code.** No `Co-Authored-By: Claude`, no
  "Generated with Claude Code", no session links, no attribution comments. Commits read as if
  written by the team, because they are the team's.
- Never commit `.env` files, keys, tokens, or real phone numbers. Only `.env.example` templates.
- Commit or push only when asked.

## 6. Module boundaries (`apps/api`)

- One folder per domain under `src/modules/`. A module owns its routes, services, and schemas.
- Modules do not reach into each other's internals. Cross-module needs go through an exported
  service function (`moderation.isBlocked(a, b)`), never a raw Prisma query against another
  module's tables.
- Only `shared/prisma` constructs the Prisma client. Modules import that singleton.
- Route handlers stay thin: validate, call a service, shape the response. Business logic lives in
  services, which are independently testable without HTTP.
- `app.ts` assembles the Express app and never calls `listen()`; `server.ts` boots it alongside
  Socket.IO. Keeping them split is what makes integration tests possible.
- The dependency direction is one-way: `apps/*` may import `packages/*`; `packages/*` never
  imports from `apps/*`. `packages/types` and `packages/utils` depend on nothing internal.

## 7. Security rules that are not negotiable

These map to the Critical/High risks in the architecture doc.

- **Money is server-authoritative.** Amounts, transaction IDs, and signatures are computed
  server-side. Never trust a client-reported price or success flag. Verify every payment against
  the provider's status API before granting anything, and make activation idempotent on
  `transaction_uuid`.
- **Usage limits are server-authoritative.** The client countdown is cosmetic. Time accrues from
  server wall-clock on heartbeat receipt — never from a client-supplied timestamp.
- **Secrets never reach the client.** Signing keys, provider API keys, and JWT secrets exist only
  in API env. Anything named `NEXT_PUBLIC_*` or `VITE_*` is public by definition — treat it that way.
- **Every state-changing endpoint is authenticated and rate-limited.** Both HTTP routes and socket
  events. Socket connections authenticate at connect time and re-check on privileged events.
- **OTP codes are hashed at rest**, short-TTL, attempt-capped, and rate-limited per phone and per
  IP. Auth responses never reveal whether a phone number exists.
- **Blocks are enforced at the `Participant` level**, so they hold for anonymous users too. Check
  blocks at pairing time, not just in the UI.
- **Never log secrets, raw OTP codes, full phone numbers, or tokens.** Redact or hash first.

## 8. Testing

- Vitest, `unit` and `integration` projects per app, mirroring the sibling project's setup.
- New or changed logic ships with its own tests. Bug fixes ship with a test that fails without
  the fix.
- Integration tests run against a real Postgres (the compose service), not mocks. Mock only at
  true external boundaries — SMS provider, payment provider, ad SDK.
- Tests assert behavior, not implementation details. No snapshotting entire DOM trees.
- The OTP provider is `mock` in dev and CI. CI never hits a real SMS or payment provider.

## 9. Errors and logging

- Throw typed application errors (a shared `AppError` with a code and HTTP status); a single
  Express error-handling middleware maps them to the response envelope. No `res.status(500).json(...)`
  scattered through handlers.
- Client-facing error messages say what went wrong and what to do next. Internal detail and stack
  traces stay server-side.
- Structured logs with a request/correlation id. No `console.log` in committed code.
- A failed external call (SMS, eSewa, moderation) degrades gracefully and is logged with enough
  context to reconcile later. Never fail silently.

## 10. Frontend

- Server Components by default in `apps/web`; `"use client"` only where interactivity requires it.
- Server state belongs to TanStack Query — not `useEffect` + `useState` fetching. Local UI state
  stays local.
- Real loading, empty, and error states for every async surface. No spinner-only screens, no
  unhandled rejected promises.
- Marketing/public routes are SSR'd with real per-page metadata. `sitemap.ts`/`robots.ts` are
  generated, not static files.
- Accessibility is part of done: labelled controls, keyboard reachable, visible focus, honored
  `prefers-reduced-motion`.
- Sockets carry matching, signaling, and session events only. Everything else is REST via
  `packages/client`.

## 11. Database

- Every schema change is a Prisma migration, committed with the code that needs it. Never edit a
  applied migration — write a new one.
- Foreign keys and unique constraints are declared in the schema, not assumed in application code.
  `transaction_uuid` and one-follow-per-pair are unique constraints, not `findFirst` checks.
- Index what you filter and sort on. Cursor pagination for anything unbounded — never `skip`/`take`
  over a large table, never an unpaginated list endpoint.
- Multi-step writes that must hold together run in a transaction.
- Delete on a retention schedule as designed in the architecture doc. Storing less is the default.

## 12. Local environment

- Infrastructure runs in Docker (Postgres, Redis, coturn); apps run on the host via `pnpm dev`.
  Don't containerize `apps/*` for development. Redis holds ephemeral realtime state only
  (matchmaking queue, presence, active-match lookup, socket rate limits, pairing lock) — never
  money, usage, identity, or moderation, which stay in Postgres. `REDIS_URL` blank falls back to
  a single-instance in-memory driver; production refuses to boot that way. See
  `docs/architecture/realtime.md`.
- `docker compose up -d && pnpm dev` is the entire setup path after `pnpm install`. Compose now
  starts Postgres + Redis + coturn (Redis is no longer behind a `stage2` profile). If a change
  breaks that, fix the change or update the README in the same commit.
- Compose credentials come from root `.env`, never hardcoded in `docker-compose.yml`.
- `docker compose down -v` then `db:migrate` + `db:seed` is the documented reset. Keep it working.
- Video is P2P first with coturn (local) / Metered (deployed) as the TURN fallback when a direct
  connection cannot be established. `FEATURE_FORCE_TURN_RELAY=true` reverts to forcing every call
  through the relay (IP privacy, higher bandwidth cost). Either way, a TURN failure must report
  itself as a TURN failure, not as a silent matching bug.

## 13. Definition of done

A change is done when: it type-checks, lints, and tests pass (`turbo run lint build test`); new
logic has tests; no new `any`, no debug logging, no commented-out code; `.env.example` updated if
config changed; and the phase's skill checkpoints in `IMPLEMENTATION_PLAN.md` §8 have been run
(`/security-review` is mandatory before auth, payments, and admin/moderation ship).

If implementation reveals that a decision in `IMPLEMENTATION_PLAN.md` or the architecture doc is
wrong, update the doc in the same change. Docs that drift are worse than no docs.

## 14. Skills available in this project

Installed under `.claude/skills/`. Use the one that matches the task instead of hand-rolling the
equivalent work.

- **agent-browser** (`/agent-browser`, or just invoke when a flow needs verifying) — real
  Chrome-via-CDP browser automation. Use it to click through any user-facing flow (login, OTP,
  the `/chat` lobby → call state machine) against the running dev stack before calling a frontend
  change done. Run `agent-browser skills get core` first for the current command set; this file
  does not duplicate it.
- **web-design-guidelines** (`/web-design-guidelines <file-or-pattern>`, or ask to "review my UI",
  "check accessibility", "audit design") — fetches Vercel's Web Interface Guidelines fresh and
  checks the given files against them. Run this against any new or reworked component in
  `packages/design-system`, `packages/components`, or `apps/web`/`apps/admin` pages before
  shipping — it is the accessibility/UX audit pass, not a substitute for `agent-browser`'s
  behavioral check.
- **graphify** — codebase knowledge graph. See the dedicated section below; it is the first stop
  for "where is X" / "how does A relate to B" questions once `graphify-out/` exists.

There is no separate "SEO skill" — SEO is engineering work, not a review pass, and is governed
directly by rule 10: real per-page `generateMetadata` (title, description, Open Graph, canonical
URL) on every public route, `sitemap.ts`/`robots.ts` generated from route data rather than hand
maintained, semantic HTML landmarks, and JSON-LD structured data where a page represents a
concrete entity (organization, FAQ). Treat missing metadata on a shipped public page the same as
a missing test: not done.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:

- For codebase questions, first run `graphify query "<question>"` when graphify-out/graph.json exists. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).

## Session context: graphify + MEMORY.md, not assumed memory

A new session has no memory of prior conversations. Do not assume you know this codebase's
current state, recent decisions, or open questions from anything other than what's actually on
disk. At the start of a session, before substantive work:

1. Run `graphify update .` so the graph reflects the current code, then use `graphify query`
   (per the rules above) as the primary source for codebase-structure questions — not a cold
   `grep`/`Read` pass, and not recollection from earlier in the conversation.
2. Read `MEMORY.md` at the repo root for the smaller context that doesn't belong in the graph (a
   structural index) or in the rules above (binding conventions): open questions blocking a
   phase, decisions already made and why, and dead ends already ruled out so they don't get
   re-tried. It's listed in `.git/info/exclude`, not `.gitignore` — local to this machine, not
   shared via git, so treat it as a durable local notebook rather than something to skip because
   "it's not tracked."
3. When something is decided, reversed, or discovered mid-session that isn't obvious from the
   code and would matter to a future session, add a short dated entry to `MEMORY.md` before the
   session ends — don't rely on the conversation transcript to carry it forward.

Verify against the live source before asserting behavior as fact — the graph and `MEMORY.md` are
fast indexes, not a substitute for reading the code when precision matters.
