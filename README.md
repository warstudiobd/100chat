# Huddle

Live group voice rooms in the browser — a web take on tag-discovered voice parties (think YoHo / Hapi, but as React + WebRTC instead of an Android app).

## What's inside

- **Discovery** — browse rooms by category tag (just-chat, music, gaming, study, language, comedy), with search, live listener counts and featured rooms.
- **Rooms** — create a room with a name, tag and description; join with one click. Rooms hold up to 12 listeners.
- **Voice** — full-mesh WebRTC audio (getUserMedia + WebSocket signaling), mic/camera controls, mute, deafen, per-peer volume and mute, camera device selection, and push-to-talk (hold the PTT button or Space; releasing restores your mute preference).
- **Chat** — in-room text chat, emote reactions that float over the stage, and a floating gift tray.
- **Gifts** — simulated cosmetic gifts (rose, confetti, diamond, crown) with a coin economy; gifts are cosmetic only, no real money.
- **Host controls** — lock/unlock the room, mute or remove a participant, hand-raising, host failover when the host leaves.
- **Profiles** — edit your display name and colour; presence snapshots for everyone in the room.

## Run it

Requires Node 18+ (developed on Node 22).

```bash
npm install
npm run dev        # Vite dev server on http://localhost:5173 (proxies /api and /ws to :4000)
node server/index.js   # backend on http://0.0.0.0:4000
```

Two terminals, or use `npm start` once the frontend has been built:

```bash
npm run build
npm start           # serves the built SPA + API on http://localhost:4000
```

Open `http://localhost:5173` (dev) or `http://localhost:4000` (production build). Allow microphone permission when a room asks for it — audio is optional, so you can always join muted.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Vite dev server (HMR) on port 5173 |
| `npm run build` | Type-check with `tsc --noEmit`, then `vite build` into `dist/` |
| `npm start` | Run the Express + WebSocket backend, serving `dist/` |
| `npm test` | End-to-end smoke test (`scripts/smoke-test.mjs`); requires `node server/index.js` to be running on `:4000` |

## Architecture

```
src/            React 19 + TypeScript SPA (Vite, Tailwind, lucide icons)
  components/   UI primitives, room stage, chat, controls, modals
  lib/          voice engine, socket client, API client, hooks, router
server/         Express 4 + ws: rooms, presence, chat, gifts, moderation
scripts/        end-to-end smoke test
```

- **Frontend** — React 19 with TypeScript, Vite, Tailwind CSS and `lucide-react` icons. Routing is a small `pushState`-based helper (`src/lib/router.ts`) rather than a full router.
- **Backend** — a single Express process with an in-memory store (`server/state.js` seeds tags, gifts and rooms) and a `ws` WebSocket server at `/ws`. All state lives in memory; restarting resets rooms, messages and coin balances.
- **Signaling** — the WebSocket carries room events plus WebRTC offers, answers and ICE candidates. Media flows directly peer-to-peer; there is no SFU.
- **Voice engine** — full mesh, one `RTCPeerConnection` per pair of participants. That is fine for rooms of up to ~8 real humans; larger rooms would want an SFU. ICE uses Google STUN only, so peers on restrictive NATs may need a TURN server (none is configured).

## HTTP / WebSocket surface

`GET /api/health` · `GET /api/tags` · `GET /api/rooms` · `POST /api/rooms`

`join` · `leave` · `signal` · `chat` · `gift` · `reaction` · `mute` · `hand` · `camera` · `host-action` · `profile`

Server pushes `joined` (snapshot + peers + recent messages + coins + role), `presence`, `peer-joined`, `peer-left`, `signal`, `chat`, `gift`, `coins`, `reaction` and `error`.

## Notes

- Seed rooms include demo participants (marked as bots) so an empty room is not silent; bots never open WebRTC.
- Room locks are enforced server-side; a locked room rejects joins with an error toast.
- No analytics, no external services, no real-money transactions.
