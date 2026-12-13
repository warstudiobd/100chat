# Recommended backend architecture

## Short recommendation

For the first Android + web/PWA release, use **Supabase (PostgreSQL, Auth, Storage, and Realtime) as the managed backend**, keep a **small trusted Node.js/TypeScript API** for privileged business logic, and use **Agora only for live audio media**. Host the web/PWA on Vercel. Keep the current Express upload API as a prototype until it is deliberately hardened/replaced; it is not yet the production application API.

Choose a Supabase region close to the first users (Singapore is a sensible candidate for Bangladesh if available for the project), and keep the database, API, and object storage in compatible nearby regions. Confirm provider availability and latency before locking the region.

## Components and responsibilities

| Need | First-release choice | Responsibility |
|---|---|---|
| Main database | Supabase PostgreSQL | Users, rooms, memberships, chat metadata, gifts, store catalog, wallet ledger, reports, moderation audit |
| Authentication | Supabase Auth | User identity and sessions; clients send verified access tokens to the API |
| Object/media storage | Supabase Storage | Avatars, approved user uploads, catalog assets; private buckets for review/moderation content |
| App realtime | Supabase Realtime Broadcast + Presence | Room chat events, participant presence, typing indicators, lightweight room state |
| Voice media | Agora RTC | Audio transport only; do not treat Agora as the source of truth for users, permissions, or coin balances |
| Business API | Node.js + TypeScript (retain Express initially, or move to Fastify when there is a clear need) | Authorization, room actions, gifting, wallet ledger, payment verification/webhooks, Agora token minting, moderation actions |
| Android billing | Google Play Billing | Android digital coin purchase flow; server verifies purchase tokens before crediting coins |
| Web checkout | PayWise only after provider/market/account verification | Web-only payment flow initially; signed callback/webhook is verified server-side before crediting coins |
| Web hosting | Vercel | Static PWA and admin web UI; API calls use HTTPS endpoints, never browser `localhost` |
| Push notifications | Firebase Cloud Messaging | Android push and web push where supported; store device tokens server-side with user consent |
| Cache/queue (later) | Redis-compatible managed service | Rate limits, high-volume ephemeral presence, job queues and fanout only once measured load requires it |
| Monitoring | Sentry + structured server logs | Client/server errors, API latency, payment reconciliation failures, moderation audit signals |

Supabase Realtime is a suitable starting point, not a promise that one channel can support every room size or traffic profile. Load-test it. If a very large room or high event volume needs a dedicated realtime service, move ephemeral room fanout to a separate WebSocket service later; keep PostgreSQL as the durable source of truth.

## Data model (initial)

Use UUID primary keys, UTC timestamps, foreign keys, and indexes that match query patterns. Keep durable financial records append-only.

- `profiles`: `id` references `auth.users`, display name, locale, avatar path, status, created/updated timestamps.
- `rooms`: owner, title, category, visibility, capacity, state, created/closed timestamps.
- `room_members`: room/user, role, joined/left timestamps; unique active membership per room/user.
- `messages`: room, sender, text or safe attachment reference, created timestamp, moderation state; paginate by `(room_id, created_at, id)`.
- `gifts` and `store_items`: catalog identifiers, type, price in integer coins, asset key, availability window and metadata. Do not store uploaded media as database blobs.
- `wallets`: one row per user with a cached balance, updated only in the same database transaction as ledger entries.
- `wallet_ledger`: immutable credit/debit rows with integer coin amounts, reason, reference ID, idempotency key, and timestamps. Add constraints to prevent duplicate provider events and invalid amounts.
- `payment_events`: provider, provider transaction/purchase token reference (store a protected reference or hash as appropriate), status, verification timestamps, and unique provider event/idempotency key.
- `reports`, `moderation_actions`, `admin_audit`: restricted access and append-only action history.
- `user_entitlements` / `inventory`: purchased/equipped catalog items, ownership, expiry, and equip state.

Never use floating-point values for coins or money. Store coin counts as integers and fiat minor units as integers with an explicit ISO currency code. Treat the configured 8,000 coins = US$1 as a product pricing reference, not as a wallet cash-conversion promise.

## API boundaries

Expose a versioned HTTPS API (for example `/api/v1`). Keep client access to public catalog/profile reads narrow; require a verified user session for user-scoped routes. Suggested first routes:

- `GET /api/v1/catalog` — available gifts, store items, and coin packs.
- `POST /api/v1/rooms` / `POST /api/v1/rooms/:id/join` / `POST /api/v1/rooms/:id/leave` — authorize capacity and membership changes.
- `POST /api/v1/rooms/:id/messages` — validate membership, content, rate limits, and moderation rules before publish.
- `POST /api/v1/rooms/:id/agora-token` — mint short-lived, role-scoped Agora tokens after verifying room membership.
- `POST /api/v1/gifts` — transactionally debit sender, credit recipient/host according to policy, create inventory/event rows, and publish a realtime event.
- `POST /api/v1/purchases/google/verify` — verify Play purchase token with Google from the server; grant coins once using an idempotency key.
- `POST /api/v1/webhooks/paywise` — verify provider signature, replay-protect, persist the event, and enqueue/apply the credit idempotently.
- `POST /api/v1/moderation/reports` — accept user reports; staff-only review and enforcement endpoints.

Do not let the browser directly update wallet balances, ledger rows, roles, purchase status, moderation decisions, or Agora credentials. Use a database transaction for each wallet mutation and enforce a non-negative balance. Every payment handler must safely tolerate duplicate and out-of-order callbacks.

## Realtime event contract

Use authenticated, room-scoped channels and a small versioned payload format. Persist chat and other records that must survive reconnects; use ephemeral Broadcast for typing/presence. Authorize channel joins server-side or with database-backed Realtime policies. Do not expose private user data in channel payloads. Treat all client-sent events as untrusted and validate them server-side.

Agora handles audio packets; Supabase Realtime/API handles room membership and app events. A user must be authorized by the app backend before receiving an Agora token, and tokens should expire promptly.

## Agora credentials

Create an Agora project with App Certificate/token authentication enabled. Configure `AGORA_APP_ID` and `AGORA_APP_CERTIFICATE` only in the trusted API runtime's private environment. The browser may receive the App ID (`VITE_AGORA_APP_ID`), but must never receive the App Certificate. Generate a short-lived, user-scoped token on the API only after validating the signed-in user's access to the requested room. Revoke/rotate the certificate if it is exposed. The names are listed in `.env.example`; no actual credentials are stored in the repository.

## Security and operations checklist

1. Enable Row Level Security on every exposed Supabase table; add least-privilege policies and test them with anon, authenticated, and staff roles.
2. Keep Supabase service-role keys, Agora App Certificate, Play service credentials, PayWise secrets, and webhook signing secrets on trusted servers only. Never put them in Vite `VITE_*` browser variables or commit them.
3. Verify Play purchases server-side and reconcile with Google purchase/subscription notifications. Credit once; handle refunds/revocations with explicit compensating ledger entries rather than editing history.
4. Verify webhook signatures and timestamps, enforce replay protection, idempotency, rate limits, request-size limits, and audit logging.
5. Configure automated backups and point-in-time recovery appropriate to the launch plan. Test restoration before launch.
6. Use signed upload URLs or authenticated upload APIs, MIME/size validation, malware/content review as appropriate, and private quarantine before publishing user media.
7. Add privacy policy, account deletion/export flows, retention rules, child-safety/reporting controls, and market-specific compliance before launch.
8. Keep a staging Supabase project and separate Play/Agora/payment test credentials from production.

## Rollout order

1. Provision Supabase staging, define SQL migrations, enable RLS, and connect Auth.
2. Implement profile/catalog reads and replace browser-only/localStorage persistence for account-owned state.
3. Add rooms, membership, chat persistence, and authenticated Realtime policies; test reconnect and abuse/rate limits.
4. Add Agora token minting and real device-to-device audio tests.
5. Implement the transactional coin ledger and Play purchase verification in a test environment; payment UI remains clearly test-only until verification is complete.
6. Add PayWise only after its exact product, merchant account, launch countries, and applicable platform/payment rules are confirmed.
7. Load-test, configure alerts/backups, conduct security review, then enable production purchases gradually.

This is a recommendation and implementation plan, not a claim that these services or integrations are already provisioned. The current app still has demo/local state and its existing Express endpoint is animation upload only.
