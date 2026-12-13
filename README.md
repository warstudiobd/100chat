# lol

lol — live group voice rooms in the browser — a web take on tag-discovered voice parties (think YoHo / Hapi, but as React + WebRTC instead of an Android app).

## What's inside

- **Discovery** — browse rooms by category and subcategory, with search, live listener counts and featured rooms. The tab row, categories and subcategories are served from the backend catalogue, so an admin can reshape the home page without touching the client.
- **Rooms** — create a room with a name, category, optional subcategory and description; join with one click. Rooms hold up to 12 listeners.
- **Voice** — full-mesh WebRTC audio (getUserMedia + WebSocket signaling), mic/camera controls, mute, deafen, per-peer volume and mute, camera device selection, and push-to-talk (hold the PTT button or Space; releasing restores your mute preference).
- **Chat** — in-room text chat, emote reactions that float over the stage, and a floating gift tray.
- **Gift shop** — a `/store` page plus the in-room gift tray, grouped by backend-owned gift categories. Gifts are cosmetic and simulated; there is no real-money transaction.
- **Tiers** — Normal / VIP / SVIP definitions live in the backend; admins assign tiers to members, and the badge appears in profiles and presence.
- **Host controls** — lock/unlock the room, mute all, remove a participant, hand-raising, host failover when the host leaves.
- **Profiles** — edit your display name and colour; presence snapshots for everyone in the room.

## Run it

Requires Node 18+ (developed on Node 22).

```bash
npm install
npm run dev          # Vite dev server on http://localhost:5173 (proxies /api and /ws to :4000)
node server/index.js # backend on http://0.0.0.0:4000
```

Two terminals, or use `npm start` once the frontend has been built:

```bash
npm run build
npm start            # serves the built SPA + API on http://localhost:4000
```

Open `http://localhost:5173` (dev) or `http://localhost:4000` (production build). Allow microphone permission when a room asks for it — audio is optional, so you can always join muted.

### Admin sign-in

The server seeds one super admin on first start:

- email: `admin@lol.chat`
- password: `admin1234`

Override the seed with environment variables before starting the backend:

```bash
ADMIN_EMAIL=root@example.com ADMIN_PASSWORD='a-long-password' node server/index.js
```

The console is reachable from the gear icon in the header (`/admin`). Passwords are hashed with scrypt; sessions are opaque bearer tokens kept in memory, so a restart signs everyone out.

## Admin console

The console is the control surface for everything that used to be hard-coded:

| Section | What it edits |
| --- | --- |
| Overview | Account, organisation and catalogue counts |
| Discovery tabs | The tab row on the home page (label, icon, enabled, order) |
| Room categories | Categories with name, description, emoji/icon, accent colour and subcategories |
| Gift categories | Grouping for the gift shop |
| Gift shop | Gift name, emoji, coin cost, category and effect |
| VIP / SVIP | Tier name, badge, accent, order, coin price and benefit lines |
| Gift effects | Effect type (`burst`, `float`, `glow`) and JSON parameters |
| Entry effects | Welcome/entry animations, including the VIP entrance |
| Sub-accounts | Agency managers, coin sellers and office managers |
| Agencies & offices | Organizations that scoped sub-accounts belong to |
| Members & tiers | Guest accounts with their coin balance and assigned tier |

Changes are applied immediately: the client fetches `/api/config` on load and reads categories, gifts, tiers and effects from the backend. Room creation validates the chosen category and subcategory against the live catalogue.

## Roles and scope

- **super** — full access: catalogue editing, account creation, tier assignment.
- **agency** — reads the catalogue and its own organization plus its member list; cannot edit global configuration.
- **seller** — scoped read access for coin-seller workflows.
- **office** — scoped read access for regional office workflows.

Scoped roles see the same public catalogue (it is not secret) but the admin routes reject writes with `403`.

## Backend-owned catalogue

`server/config.js` holds the mutable lists, seeded from `DEFAULT_*` constants:

- `tabs` — discovery tabs
- `categories` — room categories, each with `subcategories`
- `giftCategories` — gift-shop groupings
- `gifts` — `{ id, name, emoji, cost, category, effect }`
- `tiers` — `{ id, name, badge, color, order, price, benefits }`
- `effects` — `{ id, name, type, json }` animation parameters
- `entryEffects` — entry animations

Every item is normalised on write (id format, required names, numeric costs/prices, unique subcategory ids) and validated against the live lists (a gift must point at an existing category).

## HTTP surface

Public:

- `GET /api/health`
- `GET /api/config` — full catalogue snapshot
- `GET /api/tags` — category projection used by the legacy tag helpers
- `GET /api/rooms` · `POST /api/rooms`
- `POST /api/auth/login` · `GET /api/auth/me` · `POST /api/auth/logout`

Admin (bearer token):

- `GET /api/admin/overview` · `GET /api/admin/scope`
- `GET/POST /api/admin/users` · `PATCH/DELETE /api/admin/users/:id`
- `GET/POST /api/admin/organizations` · `GET/PATCH/DELETE /api/admin/organizations/:type/:id`
- `GET/POST /api/admin/members` · `PATCH /api/admin/members/:userId` (tier assignment)
- `GET/POST /api/admin/{tabs,categories,giftCategories,gifts,tiers,effects,entryEffects}`
- `PUT/DELETE /api/admin/{section}/:id`

WebSocket: `join` · `leave` · `signal` · `chat` · `gift` · `reaction` · `mute` · `hand` · `camera` · `host-action` · `profile`

Server pushes `joined` (snapshot + peers + recent messages + coins + tier + role), `presence`, `peer-joined`, `peer-left`, `signal`, `chat`, `gift`, `coins`, `reaction`, `error` and `kicked`.

## Architecture

```
src/            React 19 + TypeScript SPA (Vite, Tailwind, lucide icons)
  components/   UI primitives, room stage, chat, controls, modals
  lib/          voice engine, socket client, API clients, hooks, router
  pages/        Home, Store, Admin
server/         Express 4 + ws: rooms, presence, chat, gifts, moderation
scripts/        end-to-end smoke test
```

- **Frontend** — React 19 with TypeScript, Vite, Tailwind CSS and `lucide-react`. Routing is a small `pushState` helper (`src/lib/router.ts`).
- **Backend** — a single Express process with an in-memory store (`server/state.js` seeds rooms; `server/config.js` seeds the catalogue; `server/accounts.js` holds admin accounts and tokens; `server/organizations.js` holds agencies, sellers and offices) and a `ws` WebSocket server at `/ws`. Restarting resets rooms, messages and catalogue edits; the seeded super admin is recreated.
- **Signaling** — the WebSocket carries room events plus WebRTC offers, answers and ICE candidates. Media flows directly peer-to-peer; there is no SFU.
- **Voice engine** — full mesh, one `RTCPeerConnection` per pair of participants. That is fine for rooms of up to ~8 real humans; larger rooms would want an SFU. ICE uses Google STUN only, so peers on restrictive NATs may need a TURN server (none is configured).

## Notes

- Seed rooms include demo participants (marked as bots) so an empty room is not silent; bots never open WebRTC.
- Room locks are enforced server-side; a locked room rejects joins with an error toast.
- No analytics, no external services, no real-money transactions. Gifts and tiers are cosmetic/simulated.
- Text chat is not word-filtered; moderation is host-driven (lock, mute all, remove).
