# Lol — product and launch plan

**Purpose:** Single source of truth for product decisions, launch defaults, recommended architecture, current implementation status, and next steps. Detailed reference docs remain linked below.

## Product at a glance

A social voice-chat app with live audio rooms, profiles, chat, gifts, cosmetic inventory, moderation, and a coin wallet. The first release targets Android and web/PWA.

## Decisions and defaults

| Area | Current decision |
|---|---|
| First release | Android app + responsive web/PWA |
| Android package/application ID | `com.warstudiobd.lol` (user-approved; use consistently before creating the Play app) |
| Initial market | Bangladesh first; expand after localization, billing, and moderation checks |
| Languages | English (default), Bangla, Hindi, Urdu, Filipino, Dari, Pashto, Arabic |
| Layout direction | RTL for Urdu, Dari, Pashto, Arabic; LTR for other locales |
| Voice | Agora RTC for audio media; backend-authorized, short-lived room tokens |
| Database/auth/files | Supabase PostgreSQL, Auth, and Storage (staging project provisioned; app integration pending) |
| Initial realtime | Supabase Realtime Broadcast/Presence for app events; test under load |
| API | Trusted Node.js/TypeScript API; current Express endpoint is only the animation-upload prototype |
| Web hosting | Vercel recommended; not deployed/configured yet |
| Android payments | Google Play Billing for coin purchases, with server-side purchase verification |
| Web payments | PayWise only after provider, merchant setup, launch markets, and policy are confirmed |
| Coin rate | **8,000 coins = US$1.00 reference price** |
| Coin packs | 8,000 / $1; 40,000 / $5; 80,000 / $10; 200,000 / $25; 400,000 / $50 |
| Coin bonuses | None in the starter pack plan; straight proportional rate |
| Cash withdrawals | Off for first release; coin value is not a cash-out promise |
| Payments state | Test/demo only. No live billing, purchase verification, or wallet credits are implemented |

Customer-facing prices must come from the applicable store's localized product pricing. The USD amounts are configuration references, not hard-coded display prices. Google Play policy and billing-program eligibility must be rechecked for launch markets before any non-Play Android checkout is offered.

## Recommended system shape

```text
Android app / Web-PWA
        │ HTTPS + authenticated session
        ▼
Trusted Node.js API ─────── Supabase PostgreSQL (durable source of truth)
   │       │                Supabase Auth + Storage
   │       └── payment verification/webhooks → transactional wallet ledger
   ├── Agora token minting → Agora RTC audio
   └── authorized app events ↔ Supabase Realtime (initial realtime layer)

Web/PWA hosting: Vercel
Push notifications: Firebase Cloud Messaging
Redis/worker service: add only when measured load or job volume needs it
```

Use PostgreSQL for durable users, rooms, membership, messages, catalog, inventory, reports, and an append-only wallet ledger. Store media in object storage, not database blobs. Use integer coin amounts and integer fiat minor units with an ISO currency code. Wallet mutations and ledger entries must be committed transactionally and idempotently. Clients must never write balances, roles, purchase status, or moderation decisions directly.

Supabase Realtime is the initial choice for room presence and app events; Agora carries audio packets. If load testing shows room fanout needs more throughput, move ephemeral event fanout to a dedicated WebSocket service while keeping PostgreSQL authoritative.

See [backend architecture](backend-architecture.md) for the schema outline, API route examples, security checklist, and rollout plan.

## Hosted setup status (2026-12-13)

- **Supabase staging:** created as `lol-voice-chat-staging` in `ap-southeast-1` on the Free plan (project ref `qekqikzgamhjaonaszwz`). Auth, database, Realtime, and Storage report healthy.
- **Database migrations applied:** `initial_app_schema` and `room_membership_rpc`. Local copies are in [`supabase/migrations/`](../supabase/migrations/). This creates the initial RLS-protected account, room, chat, catalog, wallet-ledger, payment-event, inventory, and reporting tables. Wallet/payment/inventory mutations have no direct client write policies.
- **Vercel:** dedicated `lol-voice-chat` project created and linked to `warstudiobd/100`; Vite build settings are configured. Deployment from `arena/7ca3511b-100` is READY at [lol-voice-chat.vercel.app](https://lol-voice-chat.vercel.app). Agora variables are set as Sensitive across environments (values are hidden from this workspace); Supabase server keys and public `VITE_*` app settings are configured. Supabase email sign-in redirect URLs include production, preview, and local test origins. The isolated audio-test page is implemented; the main room UI still uses mock data.
- **Agora:** user confirmed the previously exposed certificate has been rotated. The replacement certificate has not been configured in a private API environment; do not reuse or store the exposed value.
- **Google Play Console:** a new app is intended; package ID selected as `com.warstudiobd.lol`, but the Play app has not been created. Google Play Console has no available connector here, so app/product setup must be completed in the Play Console UI. No native Android client or Play Billing flow is built yet.

## Current implementation status

### Present in the prototype

- Vite/React web UI with room discovery, profile, store, gift catalog, animation preview, and moderation/admin demo screens.
- Starter locale selector and translations for primary navigation and selected home/store copy; the rest of the UI is not fully translated or professionally reviewed.
- Demo catalog of 1,000 luxury gift listings, 36 frames, 36 entry effects, 36 colored name tags, VIP 1–7, SVIP 1–5, and 24 badges. Many catalog variants reuse a few bundled demo animations; this is not a finished unique asset library.
- Animation renderer code for Lottie, SVGA, GIF, MP4, PNG, and WebP. A valid native SVGA sample still needs render testing.
- Standalone `/?audio-test=1` test page with Supabase email OTP sign-in, room creation/join, speaker promotion, and Agora microphone flow. This is a test harness, not yet the main app's room UI.
- Express animation upload endpoint with role/JWT gating when configured, plus a Supabase-authenticated Agora token endpoint at `/api/v1/agora/token` in both the local Express API and Vercel serverless API.
- Prisma schema and seed files, not yet validated/generated/migrated against a live database.

### Not implemented / not launch-ready

- App code connection to Supabase Auth/queries/Realtime, production RLS review, durable profile/catalog/inventory workflows, and server-side wallet mutations. A staging Supabase project and initial schema/RLS migrations now exist, but the app is not connected to them.
- Native Android application packaging and Play Console setup.
- Integration of the audio test flow into the primary room UI, remaining production room/chat features, and real-device audio validation. A test page already uses Supabase Auth, persistent test rooms, the Agora token endpoint, and the client audio helper; its behavior still needs end-to-end testing with two signed-in devices.
- Actual multiplayer backend, persistent chat, room membership, or production realtime authorization.
- Transactional wallet ledger, Play purchase verification, PayWise integration, or cash-out.
- Production moderation operations, push delivery, account-deletion/privacy workflows, load testing, backups, and monitoring.

Store purchases, coin balance, and some catalog state are currently demo/localStorage behavior. Do not treat the displayed balances or purchase controls as real money features.

## Delivery sequence

1. **Foundation:** Create staging Supabase project; select nearby region; write SQL migrations; configure Auth, RLS, Storage buckets, secrets, backups, and environments.
2. **Accounts/catalog:** Connect app sessions and durable profiles/catalog; replace local-only state for account-owned data.
3. **Rooms/realtime:** Implement room and membership APIs, persistent chat, authenticated Realtime policies, rate limits, and reconnect behavior.
4. **Voice:** Add Agora token minting and room authorization; test device-to-device audio and token expiry.
5. **Wallet/store:** Implement append-only ledger and transaction-safe gifting/inventory. Keep all purchase UI clearly test-only until server verification is ready.
6. **Payments:** Configure Play managed products for the five packs and implement server-side token verification, idempotency, refund/revocation handling, and reconciliation. Add web PayWise only after the provider and merchant/market details are confirmed.
7. **Android/release:** Build the Android client, test billing and audio on real devices, complete privacy/account deletion and safety requirements, review translations, run security/load tests, and release gradually.

## Before production

- Configure all credentials privately on the relevant trusted services; never commit or paste signing secrets, service-role keys, Play credentials, or Agora certificates.
- Verify current Google Play rules for each launch region and billing program.
- Review Filipino, Dari, Pashto, Arabic, Bangla, Hindi, and Urdu UI with fluent human reviewers.
- Decide service limits, moderation escalation, age/safety requirements, data retention, and incident response.
- Enable backups and demonstrate a restore; monitor purchase reconciliation and failed webhooks.

## Reference documents

- [Backend architecture and rollout](backend-architecture.md)
- [Launch defaults and purchase requirements](launch-defaults.md)
- [Hybrid animation engine setup and limitations](hybrid-animation-engine.md)
