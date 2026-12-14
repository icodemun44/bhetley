# Claude Design prompt — Bhetley design system + screens

Paste everything in the fenced block below into **Claude Design** (the `/design` canvas skill).
It produces a multi-artboard canvas: design-system foundations, a component sheet, and every
marketing / app / admin screen, in light + dark, mobile + desktop, English + Nepali.

Regenerate the canvas from this file whenever the product scope in `PRD_Nepal_Chat_App.md`
or the token contract in `packages/design-system/src/styles/tokens.css` changes.

---

```text
Design a complete, production-grade design system and full screen set for **Bhetley**, then lay
it out as one pan/zoom canvas of labelled artboards. Give the visual language a real point of
view — this must not read as a template or as generic AI output. Explore the art direction, commit
to one, and apply it consistently across every artboard.

## 1. What Bhetley is

Bhetley is a **Nepal-only, anonymous 1:1 video and text chat** web app — an Omegle-style random
matcher, but restricted to people verified as being in Nepal so matches share language, city and
context. "Bhetley" is Nepali for roughly "we met". The product also keeps the good matches: you
can follow someone, DM them later, and send them coin gifts.

Positioning and tone, in the product's own words:
- "Meet new people across Nepal."
- "Video and text chat with people across Nepal — matched by interest or city, not just at random."
- "Made for the quiet moments. Not every conversation needs a reason. Bhetley is here for the slow
  afternoons, the nights you can't sleep, and the days you just want to talk to someone new."
- "Real moderation, not just rules." "Report and block in one tap." "You must be 18 or older."

So the feeling is **warm, calm, human, a little intimate** — a friendly place to talk to a
stranger, not a hyper-stimulating roulette. It is emphatically *not* a neon Gen-Z Omegle clone and
*not* corporate SaaS. Safety and trust are visible without being cold or clinical.

### Audience and device reality
- Nepali youth and young adults, 18+. Primary language English UI with full **Nepali (Devanagari)**
  localisation — every text style must look right set in `Noto Sans Devanagari` as well as Latin.
- **Mobile-first, budget Android.** Design 390px-wide phone frames as the primary target; assume
  mid-range devices, small screens, one-handed use, and metered / slow connections. Then provide
  1440px desktop frames for the marketing pages and the admin panel.
- Low-bandwidth mindset: no heavy hero video, no giant image payloads, graceful states when a
  camera or the network fails.

## 2. Business model (design the surfaces for it)

- **Free tier:** a limited number of chat minutes per day. A visible countdown ("Free time left
  today") runs during a chat; warn near the end; hard stop with an upgrade prompt at zero.
- **Premium (monthly, `Rs. {price}/month`, paid via eSewa):** unlimited daily chat time, no ads,
  and access to Chat History (past random conversations kept beyond the normal 30-day deletion).
- **Coins:** bought in packs via eSewa, spent to send coin gifts to people you've connected with.
  Recipients **claim** a pending gift before it lands in their balance.
- **Rewarded ads:** free users can "Watch an ad for more time" to earn bonus minutes (ad network
  is a placeholder for now — design the dialog states anyway).
- Auth is **Google sign-in only** — no passwords anywhere, no email/OTP form. Guests can try a
  chat without signing in; signing in unlocks follow, DM, coins, history, premium.

Everything money- or time-related is server-authoritative — the countdown and prices shown are
display-only, so design them as calm status, never as something the user "controls".

## 3. Token contract — match this exactly

The codebase already ships a token file. Re-derive the palette for beauty and contrast if you
want (OKLCH-based, harmonious, WCAG AA text minimum, AAA for body where feasible), **but keep the
exact token names and the light / dark / explicit-theme structure below** so the output drops
straight into `packages/design-system/src/styles/tokens.css`:

- Core roles: `--background`, `--foreground`, `--card`, `--card-foreground`, `--popover`,
  `--popover-foreground`, `--primary`, `--primary-foreground`, `--secondary`,
  `--secondary-foreground`, `--muted`, `--muted-foreground`, `--accent`, `--accent-foreground`,
  `--destructive`, `--destructive-foreground`, `--success`, `--success-foreground`, `--warning`,
  `--warning-foreground`, `--border`, `--input`, `--ring`.
- Radius: `--radius` (currently 1.25rem — soft, friendly; keep it generous).
- Elevation: `--shadow-sm`, `--shadow-md`, `--shadow-lg` (low-contrast, large-blur, warm).
- Type: `--font-sans` (a humanist sans that has a real Devanagari companion —
  `"Noto Sans", "Noto Sans Devanagari", system-ui` today; propose a better pairing if you have
  one, but the Devanagari coverage requirement stands), `--font-mono`.
- Video call chrome (overlaid on a live video feed, must read on any background):
  `--video-chrome-bg`, `--video-chrome-bg-strong`, `--video-chrome-text`, `--video-chrome-border`.
- Three theme states to define fully: bare `:root` (light), `@media (prefers-color-scheme: dark)`
  under `:root:not([data-theme="light"])`, and `:root[data-theme="dark"]`.

The current light palette is a warm near-white (`#fdfcf9`) with soft ink (`#23262b`) and a muted
dusty blue primary (`#3b6ea5`); dark is a warm near-black (`#1c1a17`) with cream text. Treat that
as the starting mood — warm neutrals, one confident accent — and improve on it. Add any extra
scale you need (e.g. numbered surface / text steps, a data-viz ramp for admin) as **new** tokens,
documented on the foundations artboard.

## 4. Deliverables — artboards to produce

Group the canvas into five bands. Label every artboard. For shared screens provide **both** a
390px mobile frame and a 1440px desktop frame; app chat screens can be mobile-only if that's the
honest primary. Show **light and dark** side by side for the foundations and for 4–5 hero screens;
the rest can be light with a dark chip.

### Band A — Foundations
1. **Art direction** — the chosen direction in one board: mood words, the "why", 2–3 rejected
   directions as thumbnails with a sentence on why they were wrong for Bhetley.
2. **Color** — every token above as swatches with hex + OKLCH + role + contrast pairings, light
   and dark, plus the video-chrome tokens shown over a sample video still.
3. **Typography** — the scale (display → caption), each step in Latin and Devanagari, line-height,
   tracking, weight, and where it's used. Show a real paragraph in both scripts.
4. **Spacing, radius, elevation, layout grid** — the spacing ramp, radius usage, the three
   shadows in context, mobile and desktop grids, safe-area treatment.
5. **Iconography & motion** — icon style (stroke weight, corner treatment; line-icons, no emoji),
   key sizes, and motion principles: durations, easing, what animates, and the
   `prefers-reduced-motion` fallback for each.

### Band B — Component sheet (cover every primitive in `packages/design-system`)
Button (variants + sizes + loading + disabled), IconButton, Badge (all variants), Avatar (image +
fallback initials), Input & Form (label, hint, error, filled, disabled), Checkbox, Dialog (header/
body/footer), Tooltip, Spinner, Table (admin data table with header/row/caption), plus the chat
primitives: **MessageThread** (incoming/outgoing bubbles, system lines, timestamps),
**MessageComposer** (idle, typing, send-disabled), **VideoTile / VideoStage** (self + remote,
connecting, camera-off, poor-connection), **CallControls** (mic, camera, flip, skip, report, end —
with the overlay chrome). Show each component's full state set and its focus-visible ring.

### Band C — Marketing (SSR public pages, desktop + mobile, real metadata in mind)
6. **Landing** — hero ("Meet new people across Nepal"), the 4 feature cards (video-or-text,
   match by interest/city, built to feel safe, keep the good ones), the 3-step "how it works",
   the "Made for the quiet moments" why-section, final CTA, footer ("Anonymous chat for Nepal."),
   the 18+ notice.
7. **Pricing** — Free vs Premium comparison, `Rs. {price}/month`, eSewa mention, FAQ.
8. **Legal shell** — Terms / Privacy / Community Guidelines reading layout (long-form text page).

### Band D — App (mobile-first; these are the product)
9. **Login** — "Welcome to Bhetley", "Continue with Google", the "I accept the Terms" and
   "I am 18 or older" checkboxes, OAuth-error state.
10. **Region blocked** — "Bhetley is only available in Nepal" with retry.
11. **Chat lobby / intro** — "Ready to meet someone?", Start chatting (video) + Text chat instead,
    camera-preview with "this is what the other person will see", the "Free time left today" pill,
    signed-out vs signed-in variants.
12. **Camera permission states** — requesting, denied, no camera found.
13. **Searching / matching** — "Looking for someone to chat with…", cancelable, plus the
    queue-error state.
14. **Video call — connected** — remote video full-bleed, self-view (with flip), CallControls,
    the running free-time countdown, the connected announcement, a "poor connection / TURN relay"
    indicator. Design the **80%-time-used warning** and the **time's-up** overlay.
15. **Report flow** — the report dialog (reason list: Nudity, Sexual content, Harassment,
    Violence, Suspected minor, Spam, Other), the "this ends the chat and blocks them" note,
    submitted confirmation.
16. **Text chat — connected** — MessageThread + MessageComposer, "Say hello to get started"
    empty state, skip / report / follow affordances, the countdown.
17. **Chat ended** — one board with the end-reason variants: skipped, peer disconnected,
    time-limit reached, reported, moderation-blocked, server-shutdown, connection-failed —
    each with "Find another match" / "Back to home", and a "Follow this person" option where
    it applies.
18. **Send coins** — the in-chat "Send coins" dialog (amount, confirm, insufficient-balance,
    guest-recipient-not-allowed, sent confirmation).
19. **Watch an ad for more time** — dialog stages: playing, crediting, granted ("+N minutes"),
    no-fill, error.
20. **Connections** — Following / Followers tabs, list rows (avatar, name, Follow/Unfollow,
    Message), both empty states, signed-out prompt.
21. **Direct messages** — conversation list + a DM thread (empty "say hello", send error,
    load error).
22. **Coins** — balance, buy-coins packs, eSewa confirm dialog, received/sent gifts tabs with
    Claim / Claimed / Pending, the eSewa return states (checking, confirmed, failed, error).
23. **Upgrade to Premium** — plan card, eSewa confirm ("You'll be redirected to eSewa to pay
    Rs. {price}"), and the return states (confirming, successful, not-completed, error).
24. **Chat History (Premium)** — list of past sessions (video/text badge, date, anonymous
    partner), a session detail with transcript, the "Premium feature — upgrade" gate for
    non-premium users, the "hide me from others' history" toggle, empty and not-found states.
25. **Account / settings** — profile (nickname, city from the Nepal city list, interests from
    the fixed interest set), language toggle (English / नेपाली), light/dark/system theme,
    blocked list, delete account, sign out.
26. **Admin invite accept** — "Accept invite" happy path plus wrong-account and
    expired/revoked states.

### Band E — Admin panel (desktop, `apps/admin` — internal tool, dense but not ugly)
27. **Shell** — sidebar + header, the admin identity, nav: Dashboard, Moderation, Users,
    Payments, Team, Config.
28. **Dashboard** — key counts (active chats, reports open, conversions, revenue), a couple of
    simple charts using a documented data-viz ramp.
29. **Moderation queue** — report table (reason, status Open / Under review / Action taken /
    Dismissed, risk Low/Med/High, reporter, time), filters, bulk-ish actions.
30. **Report detail** — the report, the session context, moderation events (text flagged, frame
    flagged, sampling missing, report filed), and the action panel: suspend / ban / reinstate /
    dismiss, with an audit note.
31. **User management** — search, user detail (account status Active/Suspended/Banned/Deleted,
    subscription, coin balance, report history), the suspend/ban dialogs.
32. **Payment lookup** — search a transaction, payment status (Pending / Processing / Success /
    Failed / Expired), subscription events, manual reconcile note.
33. **Team** — admin list, roles (Member / Admin / Super admin), send-invite, revoke-invite.
34. **Platform config** — the tunables screen (daily free seconds, ad reward minutes, premium
    price, feature flags) with "server-authoritative, changes are audited" framing.

## 5. Rules for every artboard

- **Real states, never a spinner alone.** Every async surface gets explicit loading, empty,
  error, and success. Show them.
- **Accessibility is part of the design, not a later pass.** Visible focus rings on every
  interactive element (use `--ring`), labelled controls, 44px minimum touch targets, colour is
  never the only signal, honour `prefers-reduced-motion`. Call these out on the component sheet.
- **One-hand ergonomics** for the call and chat screens — primary actions in the thumb zone,
  destructive actions (end, report) reachable but guarded.
- **Bilingual by construction** — every screen must survive Nepali text expansion; show at least
  the landing hero, the chat lobby, and one dialog fully in Devanagari.
- **Trust, shown quietly** — safety/report/moderation UI should feel supportive and calm, using
  `--warning` / `--destructive` with restraint, never alarmist red everywhere.
- **No generic tells:** no stock-photo hero, no meaningless gradient blobs, no default
  Inter-on-flat-white, no drop-shadow-on-everything, no emoji standing in for icons, no
  five-accent-colour rainbow. Every colour, weight and space is a decision you can defend.

## 6. Output

- Lay all of the above out on one canvas, grouped and labelled by band (A–E).
- Start with a one-screen **style tile** (logo idea / wordmark, core palette, headline + body
  specimen in both scripts, one primary button, one card) so the direction is legible at a glance
  before the detail.
- Where a screen has many state variants, use a compact variant grid on a single artboard rather
  than one artboard per state.
- Keep the wordmark simple and typographic — "Bhetley" set in the display face, no mascot.
```
