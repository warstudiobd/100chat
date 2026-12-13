# Agora RTC audio setup

## Current status

The project App ID is available in the launch defaults, and the user confirmed rotating the certificate that was exposed in chat. A protected `POST /api/v1/agora/token` handler verifies a Supabase session and active room membership before issuing a 15-minute RTC token; the browser-side Agora helper is in `src/lib/agora-audio.js`. The standalone audio-test page at `/?audio-test=1` now supports email OTP sign-in, creating/joining real test rooms, and mic control. **The main room demo UI is still not connected to real room data/audio.** Keep the rotated certificate private; do not put it in source code, a `VITE_*` variable, or chat.

## Quick audio test

Open the Vercel preview with `?audio-test=1` appended. Sign in with an email magic link, create a test room, and copy its UUID. A second signed-in account can join using that UUID. Share the second account's user UUID with the host; the host grants its speaker seat, then the second account leaves and rejoins to refresh its role. Use the microphone button to publish audio.

For testing, both people must be able to access the Vercel deployment and use separate Supabase accounts/devices. The App Certificate must be correctly saved in Vercel. If sign-in links do not return to the app, verify Supabase Auth's Site URL and Redirect URLs include the app's production and preview origins.

## 1. Configure the Agora project

1. Open the [Agora Console](https://console.agora.io/) and select the project for this app.
2. Confirm **App Certificate / token authentication** is enabled for the project. Use the newly rotated certificate only; keep the previous exposed certificate revoked.
3. Copy the App ID for configuration. The App ID is not a signing secret. The App Certificate is.
4. Do not create production tokens in the browser. The trusted API must sign them.

## 2. Set environment variables

Set these on the API runtime's private environment (local development may use an ignored `.env` file):

```dotenv
AGORA_APP_ID=your-agora-app-id
AGORA_APP_CERTIFICATE=your-new-app-certificate
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_ANON_KEY=your-supabase-publishable-or-anon-key
```

The web client may receive only the App ID:

```dotenv
VITE_AGORA_APP_ID=your-agora-app-id
```

`VITE_*` variables are compiled into browser assets. **Never** name the certificate `VITE_AGORA_APP_CERTIFICATE`. If the API is on Vercel, enter the certificate under the Vercel project's private Environment Variables, scoped to the API deployment's environment; do not add it to Git. The Vercel project cannot be created from this workspace until its GitHub Login Connection is connected.

## 3. Add the authenticated token API

The project now has `POST /api/v1/agora/token` implemented both as a Vercel function and on the local Express API. It:

1. Requires `Authorization: Bearer <Supabase access token>`.
2. Verify the session with Supabase Auth; do not trust a user ID sent in JSON.
3. Validate the requested room ID, then check that the authenticated user is an active member of that room (`room_members.left_at IS NULL`). Reject non-members.
4. Choose Agora role from server-side membership/seat permissions. Listeners should not receive publish permission until promoted to speaker/host.
5. Build an RTC token for a room-specific channel and the authenticated user's stable account ID. Use a short expiration (for example 15 minutes) and support renewal while the session remains authorized.
6. Return only `{ appId, channel, token, uid/account, expiresAt }`. Never log the token or certificate.
7. Rate-limit token creation and return generic authorization errors.

The project has a Supabase `room_members` table with RLS and `join_room`, `leave_room`, and `set_room_member_role` RPCs. The audio-test page signs in with email OTP and uses these real membership rows. Main demo rooms still use mock IDs/data and do not use this backend.

## 4. Join and publish from the web client

After the user taps the room microphone button (with explicit microphone permission), the client should:

1. Request a token from `/api/v1/agora/token` using the signed-in session token and room ID.
2. Create an Agora RTC client in `rtc` mode, then join using the returned App ID, channel, token, and account/UID.
3. Create a microphone audio track only when the user explicitly unmutes; publish it only if the server granted publisher permission.
4. On mute, mute/unpublish the track; on leave, stop and close the track and leave the channel.
5. Renew the token before expiry. Handle permission denial, device changes, reconnects, and token errors without leaving the mic open.

Serve the app over HTTPS for microphone access. Browser WebRTC carries audio; Supabase Realtime/API should handle room membership and application events, not audio packets.

## 5. Android setup

For a native Android client, add the Agora Android RTC SDK to the Android app and request `RECORD_AUDIO` at runtime only when the user chooses to speak. Handle denied permission, audio focus, headset/Bluetooth changes, lifecycle/background behavior, and leave/cleanup on room exit. Reuse the same authenticated token API; never embed the App Certificate in the APK. The current repository has not yet been converted into a native Android project, so native SDK setup remains a separate implementation step.

## 6. Acceptance tests before real rooms

- Two signed-in test users can join the same authorized room and hear one another on real devices/browsers.
- A user outside the room cannot obtain its token; a listener cannot publish audio.
- Muting stops upstream audio; leaving releases the mic and removes the participant.
- Expired token renewal succeeds only while the user remains an active room member.
- Revoked/rotated certificates are not present in Git, browser bundles, logs, or app packages.
- Test on HTTPS, Android physical devices, Bluetooth headsets, background/foreground transitions, and weak mobile networks.

Do not enable live voice or claim the room microphone is functional until these tests pass.
