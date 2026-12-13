# Hybrid animation engine

The client animation layer supports `.json` / `.lottie` through `@lottiefiles/dotlottie-react`, `.svga` through `svga-web` (`Downloader`, `Parser`, `Player`), animated `.gif`, `.mp4` video, and PNG/WebP image assets. `AUTO` detects the type from the URL path extension (query strings are ignored); an explicit format value takes precedence. LottieFiles exports Lottie assets; SVGA remains a separate upload format.

## Run locally

1. Copy `.env.example` to `.env` and set `JWT_SECRET` and `DATABASE_URL` for your environment. Do not add real secrets to git or frontend variables.
2. Install dependencies with `npm install`.
3. Start the upload API with `npm run dev:api` and the user/admin preview with `npm run dev` in separate terminals. Vite proxies relative `/api` and `/uploads/animations` requests to the API.
4. Apply the Prisma schema and seed the sample catalog with `npm run db:generate`, `npx prisma migrate dev --name hybrid_animation_assets`, and `npm run db:seed`.

The upload endpoint is `POST /api/admin/upload-animation`, multipart form field `file`, with `Authorization: Bearer <staff JWT>`. The JWT must be signed with the API's `JWT_SECRET`, use HS256, identify an active `MAIN_ADMIN` or `OFFICIAL` role, and not be expired. The API accepts `.svga`, `.json`, `.lottie`, `.gif`, `.mp4`, `.png`, and `.webp` files up to 15 MB, validates Lottie JSON, stores them under `public/uploads/animations/`, and returns the public path plus detected type. The repository does not yet include the platform's staff login/token issuer; connect this endpoint to the same staff JWT issuer used by the real Admin Panel before production.

## Room event contract

`UnifiedAnimationStage` queues jobs FIFO and listens for `room:play_animation`, `room:play_svga`, and `room:join` on browser custom events. It also subscribes to those names on an optional Socket.IO socket object. Example payload:

```js
socket.emit('room:play_animation', {
  animationUrl: '/uploads/animations/rose.json',
  animationType: 'LOTTIE',
  label: 'Rose gift',
  comboCount: 10,
});
```

A join payload may include `user.username`, `user.entryAnimationUrl`, and `user.animationType`. The overlay is pointer-transparent so room controls remain usable. `AvatarFrameBadge` is a looping animation wrapper suitable for seat/profile/store avatars.

## Demo limitations

- The sample catalog generates 1,000 gift listings plus 36 frames, 36 entry effects, 36 colored name tags, VIP 1–7, SVIP 1–5, and 24 badges. The 1,000 gift listings currently reuse bundled demo Lottie effects; they are catalog variants, not 1,000 individually authored animation files.
- The Admin asset catalog and moderation actions are local demo state; asset catalog edits are stored in browser localStorage. The upload API persists files but catalog mutations still need authenticated CRUD API routes.
- The Sports Car `.svga` asset is intentionally a placeholder text file, not a playable SVGA animation. Upload a valid SVGA file to test that renderer.
- Real gift transactions, entry effects, and room broadcasts must be emitted only after the backend commits the corresponding transaction/state change.
