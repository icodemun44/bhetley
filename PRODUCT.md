# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: Nepali youth and young adults (18+), on mid-range Android phones, often on slow or
metered mobile data, reaching for the product in private low-key moments — evenings, sleepless
nights, slow afternoons — to talk to someone new inside Nepal. They want conversation partners
who share language (Nepali and regional languages), city, and cultural context, which global
random-chat platforms cannot reliably give them.

Secondary: internal moderation and operations staff using the admin panel (roles: `MEMBER`,
`ADMIN`, `SUPER_ADMIN`) to work report queues, manage users, look up payments, invite teammates,
and tune platform limits.

## Product Purpose

Bhetley randomly pairs two people in Nepal for a one-to-one video conversation (text chat exists
behind a feature flag) — Omegle-style, but restricted to people resolved by IP as being in Nepal
so matches share context. Either person can skip to the next match instantly, or report and
block. Connections that click can be kept: follow someone, message them later outside random
matching, and send them coin gifts.

Success = a Nepali user reliably reaches a real, relevant conversation within seconds, feels safe
enough to stay and come back, and — for some — converts to Premium or buys coins.

## Positioning

A Nepal-only random-chat network: geographic restriction (Cloudflare IP country gating) is the
core mechanism, not a filter bolted onto a global product. Every match is someone else in Nepal,
so shared language, city, and culture are the default rather than a lucky accident. A retained
social graph — follow → direct messages → coin gifts — sits on top of the anonymous core, which
pure roulette products do not have. The tone is deliberately calm and warm ("made for the quiet
moments") rather than high-stimulation roulette.

## Operating Context

- Entry: marketing site (landing, pricing, legal) → sign in with Google, or start a chat as a
  guest with no sign-in.
- Core loop: lobby → "Start chatting" → matching (target: a few seconds) → connected video call
  with self-view, call controls, and a running "free time left today" countdown → skip / report /
  follow / end → "chat ended" → find another.
- Free usage accrues against a server wall-clock daily limit (default 7200s / 2 hours,
  admin-configurable). Around 80% used: a warning. At zero: a hard stop with an upgrade prompt.
  Free users can watch a rewarded ad for +5 minutes (max 5/day) when ads are enabled.
- Retained layer: Connections (Following / Followers), direct-message threads, Coins (buy packs
  via eSewa at 1 coin = Rs. 1, send gifts, recipient must claim), Chat History (Premium only —
  random-match transcripts kept past the normal 30-day deletion).
- Payments: eSewa redirect flow for Premium (Rs. 499/month default) and coin purchases; return
  screens confirm or deny; activation is server-verified against eSewa and idempotent on
  `transaction_uuid`.
- Moderation: AI frame/text moderation and one-tap user reports feed an admin queue; blocks are
  enforced at the participant level so they hold for guests too.
- Localization: English and Nepali (Devanagari) via next-intl; every surface must also work set
  in Noto Sans Devanagari and absorb Nepali text expansion.
- Legal context: 18+ only; Nepal Electronic Transactions Act and Individual Privacy Act 2018
  shape data retention — store less, delete on a schedule.

## Capabilities and Constraints

- Confirmed live: Google OAuth + guest sessions; random video matching over Socket.IO; skip;
  report (reasons: nudity, sexual content, harassment, violence, suspected minor, spam, other) +
  participant-level block; follow / connections / direct messages; coins (purchase, gift, claim)
  via eSewa; Premium monthly subscription via eSewa; usage accrual + daily free limit + admin
  platform config; chat history (Premium); admin panel (moderation queue, user management,
  payment lookup, team invites, platform config, audit log).
- Behind feature flags, planned and off by default: text chat (`FEATURE_TEXT_CHAT`), rewarded
  ads (`FEATURE_ADS`), forced TURN relay (`FEATURE_FORCE_TURN_RELAY`). Design must accommodate
  text chat and ads even though they are dark at launch.
- Nepal gating is IP-only via Cloudflare `cf-ipcountry`. The earlier PRD's phone-OTP, GPS,
  ID-document, and VPN-detection layers are not implemented and are not currently planned. Auth
  has no passwords and no phone number anywhere.
- Money and usage time are server-authoritative; the client countdown and displayed prices are
  cosmetic. Payment success is verified against the provider; activation is idempotent.
- Video is peer-to-peer WebRTC with a self-hosted coturn relay (no SFU); a TURN failure must
  surface to the user as a connection failure, never as a silent no-match.
- Fixed value sets the UI must mirror exactly: chat modes (video, text); session end reasons
  (skipped, peer disconnected, time limit reached, reported, moderation blocked, server shutdown,
  connection failed); 12 interests; 20 Nepal cities; subscription plans (free, premium monthly);
  payment statuses (pending, processing, success, failed, expired); coin gift statuses (pending,
  claimed); user roles (member, admin, super admin); account statuses (active, suspended, banned,
  deleted).
- Stack is fixed by the existing monorepo: Next.js 16 App Router + React 19 + TanStack Query +
  next-intl for web; a shared `packages/design-system` (design tokens + primitives: Button,
  IconButton, Input, Form, Checkbox, Dialog, Avatar, Badge, Table, Tooltip, Spinner, LiveRegion,
  SkipLink, MessageThread, MessageComposer, VideoTile / VideoStage, CallControls); a typed API
  client package as the only path to the API; Vite + React for admin. All UI primitives and
  tokens are owned by `packages/design-system`; apps never hand-roll or inline styling
  (CLAUDE.md rule 1). Tailwind v4 is present in web.
- Undecided / not yet set: exact coin-pack denominations and pricing; whether interest/city
  match filters are free or Premium-only; final launch date; ad network.

## Brand Commitments

- Name: **Bhetley** (Nepali, roughly "we met"). Package scopes still read `@nepchat/*` and the
  repo folder is "Kairos"; both are legacy and not user-facing.
- Voice, as established in shipped copy: plain, warm, low-pressure, reassuring; short sentences.
  "Say hello to get the conversation started." "Not vibing? Skip to the next person, no questions
  asked." "Made for the quiet moments." Safety language is supportive, never alarmist.
- Tagline in use: "Anonymous chat for Nepal."
- The product must never feel like a high-stimulation Omegle clone, and never like corporate SaaS.
- Bilingual (English / Nepali) is a permanent requirement, not a phase.
- No mascot; the wordmark is typographic.

## Evidence on Hand

- Real UI copy: `apps/web/messages/en.json` (landing, auth, chat, social, history, payments,
  coins, ads, admin-invite).
- Product / architecture docs: `PRD_Nepal_Chat_App.md`, `README.md`, `DEPLOYMENT.md`,
  `docs/architecture/realtime.md`, `Nepal Video Chat Architecture.pdf`, `CLAUDE.md` (binding
  engineering rules).
- Prompt written for the standalone Claude Design canvas tool: `docs/design/claude-design-brief.md`.
- Existing tokens + primitives: `packages/design-system/src` (`styles/tokens.css`, ~20 components).
- No real user testimonials, usage numbers, press, partner logos, or customer names exist yet —
  future work must not fabricate them.
- No photography or illustration library exists yet; no brand logo file beyond the typographic
  wordmark implied by the copy.

## Product Principles

1. Nepal-only is the product, not a setting — every match and every surface assumes both people
   are in Nepal and share context.
2. Safety is server-enforced and always one tap away; reporting and blocking are frictionless,
   without making the space itself feel dangerous.
3. Trust the server, not the client — time limits, prices, and payment outcomes are authoritative
   on the backend; the UI only reflects them.
4. Calm over stimulation — this is for quiet moments; pacing, motion, and color should soothe,
   not amp.
5. Works on a cheap phone on bad data — mobile-first, lightweight, graceful when camera or
   network fails, fully legible in Nepali.

## Accessibility & Inclusion

- 18+ product; age is gated at sign-in.
- WCAG 2.1 AA minimum (CLAUDE.md rule 10): labelled controls, keyboard reachable, visible focus,
  honored `prefers-reduced-motion`.
- Full English / Nepali (Devanagari) parity; the type system must hold up in Noto Sans
  Devanagari and layouts must absorb Nepali text expansion.
- Primary device is a mid-range Android phone: touch-target size, one-hand reach for call
  controls, and low-bandwidth behavior are accessibility concerns here, not just polish.
