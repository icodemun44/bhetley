# Product Requirements Document (PRD)

## Product Name: [Working Title — e.g., "NepChat" / "HimalChat"]

**Document Version:** 1.0
**Prepared for:** Nepal-exclusive anonymous chat platform (Omegle-style)
**Status:** Draft

---

## 1. Overview

### 1.1 Product Summary

A mobile/web application that randomly connects users for one-on-one text/video chats, restricted exclusively to users physically located in and verified as being from Nepal. The product also includes a social "Follow" feature to retain connections made during random chats, and a freemium monetization model where free users get limited daily chat time, after which they must upgrade to a Premium subscription.

### 1.2 Problem Statement

Existing random-chat platforms (Omegle, Chatroulette, etc.) match users globally, making it hard for Nepali users to consistently connect with other Nepali users who share language, culture, and context. There's no dedicated, safe, Nepal-only social discovery platform.

### 1.3 Target Audience

- Nepali youth and young adults (18+) seeking to meet new people within Nepal
- Users looking for language/culture-matched conversations (Nepali, Newari, Maithili, etc.)
- Users interested in casual social discovery, not global random chat

### 1.4 Goals & Objectives

| Goal                                | Metric                                               |
| ----------------------------------- | ---------------------------------------------------- |
| Restrict access to Nepal-only users | 0% non-Nepal accounts active                         |
| Drive premium conversion            | X% of active users convert to premium within 30 days |
| Retain users via social features    | Follow/return rate, DAU/MAU ratio                    |
| Ensure safe usage                   | Low report/abuse rate, fast moderation response      |

---

## 2. Core Features

### 2.1 Nepal-Only Access Control (Critical/Differentiating Feature)

This is the hardest technical requirement, so it needs multiple layers — no single method is fully reliable on its own.

**Requirements:**

- **Phone number verification:** Require signup via a Nepali mobile number (+977) with OTP verification. This is the strongest and most standard signal.
- **GPS/location check:** Request device location at signup and periodically during use; block or flag users whose GPS falls outside Nepal's borders.
- **IP geolocation check:** Cross-check IP address against Nepal IP ranges as a secondary signal (catches obvious VPN mismatches, though not foolproof alone).
- **ID/document verification (optional, for trust tier):** Allow optional citizenship/ID upload for a "verified" badge — improves match trust and can gate premium or dating-adjacent features.
- **Ongoing re-verification:** Periodically re-check location (e.g., every login or weekly) to catch users who travel abroad or spoof location after signup.
- **VPN/proxy detection:** Integrate a VPN/proxy detection service to flag and challenge suspicious connections.
- **Decision logic:** Define what happens on mismatch — e.g., phone number matches but GPS doesn't (traveling abroad) vs. neither matches (likely non-Nepali or spoofing). Recommend: soft-block with manual appeal for edge cases, hard-block for clear spoofing.

**Note:** Consider your legal obligations — if you're collecting phone numbers, GPS, and ID documents, Nepal's data protection expectations and your own privacy policy need to cover this clearly (see Section 6).

### 2.2 Random Match Chat (Core "Omegle-style" Feature)

- **Text chat:** Random 1:1 anonymous text matching
- **Video chat:** Random 1:1 video matching (webcam-based)
- **Matching logic:** Random pairing from the pool of currently online, verified Nepal users; optional filters (language, province, gender preference — if you choose to include)
- **Skip/Next button:** Instantly disconnect and re-match
- **Report/Block button:** Available on every chat screen, one tap, no friction
- **Session timer:** Visible countdown for free-tier users (see 2.4)

### 2.3 Follow Feature

- During or after a random chat, users can send/accept a "Follow" request to keep the connection beyond that single session
- Followed users appear in a "Connections" or "Following" list
- Users can direct-message users they follow (outside of random matching) — this is effectively a mini social graph on top of the random chat core
- Users can unfollow/block at any time
- Consider: mutual follow = "Friends," one-way follow = more like a bookmark — decide which model fits your product

### 2.4 Freemium Time Limit & Premium Upgrade

- **Free tier:** X minutes/day of chat time (e.g., 30–60 minutes/day — to be decided based on testing)
- **Timer behavior:** Visible countdown during chat; warning at ~80% used; hard stop with upgrade prompt when time expires
- **Premium tier:** Unlimited (or significantly higher) chat time, ad-free experience, and optionally: profile boosts, advanced filters, priority matching, verified badge
- **Payment integration:** Nepal-relevant payment gateways — eSewa, Khalti, ConnectIPS, and/or IME Pay are the standard local options; consider also supporting Fonepay QR
- **Subscription management:** Monthly/yearly plans, auto-renewal, cancellation flow, receipt/invoice via app

### 2.5 Safety & Moderation (Strongly Recommended — Not Optional)

Anonymous random-chat products are historically prone to abuse (harassment, explicit content, exploitation, and — critically — risk to minors). Since you're building this from scratch, it's much cheaper to design safety in now than retrofit it later.

- **Age gate:** Enforce 18+ minimum age at signup (with ID verification tier reinforcing this)
- **AI content moderation:** Real-time nudity/explicit content detection on video streams (auto-disconnect + flag on detection)
- **Text moderation:** Profanity/harassment filtering, keyword flagging for grooming/exploitation language
- **Report system:** One-tap report with reason categories; reported users auto-reviewed, repeat offenders auto-suspended
- **Block list:** Prevents re-matching with blocked users
- **Rate limiting:** Prevent bot spam / mass account creation (ties back to Nepal-only verification)
- **Community guidelines:** Clear, visible rules; in-app warnings before first chat

---

## 3. User Flows (High-Level)

1. **Onboarding:** Download → Phone OTP (+977) → GPS permission → optional ID verification → profile setup (name/nickname, gender, interests, language) → community guidelines acceptance
2. **Random Chat:** Home screen → "Start Chat" → matching animation → connected → chat/video → Skip/Report/Follow options → session timer running (if free tier)
3. **Follow & DM:** During/after chat → tap Follow → request sent → accepted → appears in Connections tab → can DM anytime
4. **Upgrade Flow:** Timer expires → upgrade modal → plan selection → payment gateway (eSewa/Khalti) → confirmation → unlimited access unlocked

---

## 4. Non-Functional Requirements

| Category     | Requirement                                                                                                     |
| ------------ | --------------------------------------------------------------------------------------------------------------- |
| Performance  | Match-making should resolve in <3 seconds under normal load                                                     |
| Scalability  | Architecture should support horizontal scaling of matchmaking/video servers                                     |
| Availability | Target 99.5%+ uptime                                                                                            |
| Latency      | Video chat latency should stay under ~300ms for usable real-time video                                          |
| Security     | End-to-end encryption for DMs recommended; secure storage of ID documents (if collected) with restricted access |
| Data Privacy | Clear privacy policy; minimize retained data; secure deletion on account removal                                |
| Localization | Nepali language UI support in addition to English                                                               |

---

## 5. Tech Stack Considerations (Suggested Starting Points)

- **Frontend:** React Native / Flutter (cross-platform mobile) or React (web)
- **Backend:** Node.js or similar, with WebSocket support for real-time matching/chat
- **Video/WebRTC:** WebRTC for peer-to-peer video, with a media server (e.g., mediasoup/Janus) for scale
- **Matchmaking queue:** Redis-backed queue for real-time pairing
- **Location/verification:** Twilio or local SMS gateway for OTP; device GPS API; third-party VPN-detection API
- **Payments:** eSewa / Khalti developer APIs
- **Moderation:** Third-party AI moderation API (e.g., for nudity detection) + custom text filters

---

## 6. Legal & Compliance Notes (Non-Exhaustive — Consult a Lawyer)

- Age verification and child-safety obligations are critical for any anonymous chat/video product — treat this as a first-class requirement, not an afterthought
- Nepal Electronic Transactions Act and Individual Privacy Act (2018) have implications for how you collect/store phone numbers, ID documents, and location data
- Payment gateway integration (eSewa/Khalti) requires business registration/KYC on your end
- Consider Terms of Service that clearly define acceptable use and your moderation/removal rights

---

## 7. Success Metrics (KPIs)

- Daily/Monthly Active Users (DAU/MAU)
- Average session length
- Free-to-premium conversion rate
- Follow-to-DM engagement rate
- Report rate per 1,000 chats (safety health indicator)
- Churn/retention (Day 1, Day 7, Day 30)

---

## 8. Open Questions / Decisions Needed

- Exact free-tier time limit (minutes/day)?
- Will gender/interest filters be included, and will they be free or premium-only?
- Text-only, video-only, or both at launch (recommend starting with text-only to reduce moderation complexity, then adding video)?
- One-way follow vs. mutual-friend model?
- ID verification: mandatory for all, or optional trust badge?

---

_This is a v1.0 draft. Recommend validating the Nepal-only verification approach and safety/moderation stack with a technical lead and legal advisor before development begins, given the sensitivity of anonymous chat + video products._
