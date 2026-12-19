# CineAI Studio — Horror & Psycho Edition

A suspense-focused creator workspace with horror prompt presets, atmospheric shot controls, eerie Bangla voice profiles, ambience-aware long-form timelines, and mock late-night social publishing plans.

A mobile-first video production and Bangla localization dashboard, built as a single offline-capable Android WebView app and a static web app. It is a **mockable frontend** for LTX-Video/CogVideoX, FaceFusion/OpenJutsu, Open-Dubbing, and FFmpeg worker APIs; it does not bundle those GPU services.

## Studio modules

- **Video Generator:** horror/psychological preset chips (abandoned 3 AM corridor, delayed mirror, fog village, interrogation mind-game, flickering hospital), text/image/video-to-video, and OpenMontage script → storyboard → render; negative prompt, lighting mood, camera style, model, aspect ratio, and 5–60 second duration.
- **Auto-Publish Scheduler:** mock YouTube, Facebook Page, and Instagram account toggles; up to five late-night schedule slots, a daily episode planner that increments episode numbers and dates, 1–60 minute full-story routing, optional 45–90 second vertical suspense-Reel trim requests, Bangla horror title/hashtag suggestions, genre tags, quota estimate, Bangla-dub badges, and a persistent local upload-queue preview.
- **Face & Character Swap:** image, video, and 1–4 character modes with local previews, blend strength, and background/outfit toggles.
- **Bangla Dubbing:** auto-detect or specify Chinese, Hindi, English, Arabic, Korean, Japanese, Spanish, or other language; edit horror/psycho sample utterances; set generic voice profiles by gender, age, preset, and 0.70×–1.50× speed; and request subtle eerie reverb while preserving ambience/SFX metadata.
- **Movie Timeline:** add/reorder/remove scenes, calculate multi-hour runtime, create a 70–150 minute horror/psychological feature outline, assign Rain/Heartbeat/Drone/Silence ambience layers, and prepare 720p/1080p/4K stitch requests.
- **Backend settings:** configure HTTPS endpoints, switch between demo and live mode, and inspect/copy the exact JSON payload for each task.

### Demo and live modes

Demo mode runs simulated progress and updates mock shots/timeline metadata locally. It does not create real video, translated subtitles, or dubbed audio. The browser voice-preview control uses the device's speech engine if it has a Bangla voice; it is not a production dub.

Live mode posts the selected JSON payload to the configured HTTPS endpoint. The settings modal includes OpenMontage orchestration, video, face-swap, Open-Dubbing, FFmpeg, and social-publishing webhook endpoints. Web backends must permit browser CORS. The Android shell sends requests through a native HTTPS bridge to avoid WebView CORS restrictions. Payloads include the selected media's name/type/size metadata; connect an upload-capable worker to transfer media bytes and return real outputs. Do not put provider secrets in public endpoint URLs.

The scheduler's account switches are deliberately **mock status controls**, not OAuth connections. Its demo queue simulates success locally and never uploads. Live publication requires an authorized n8n/cron worker that handles platform OAuth, account eligibility, duration rules, retries, quotas, and platform-specific API responses. The quota figure is an illustrative estimate, not a guaranteed YouTube API cost; verify current API policies and quotas before scheduling production uploads.

Backend settings are saved on the device; timeline state lasts for the current session. Local media is previewed with temporary object URLs. The static web deployment does not upload or persist media.

## Online web app

[Vercel deployment](https://openmontage-pocket-studio.vercel.app) — the project is under the connected Vercel team's access policy. The `link.work` domain was not configured because its DNS currently points to another host.

## Build an installable APK

The `Build Android APK` GitHub Actions workflow runs on Android app changes and can also be started manually from **Actions**. Download `openmontage-pocket-debug-apk` from a completed run; extract `app-debug.apk` and install it on Android.

Local requirements: JDK 17, Android SDK Platform 35, and Gradle 8.9.

```bash
gradle --no-daemon assembleDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

## Source layout

- `app/src/main/assets/index.html` — complete single-page web/mobile studio.
- `app/src/main/java/com/openmontage/pocket/MainActivity.java` — Android WebView, file picker, media share, clipboard, and HTTPS JSON bridge.
- `.github/workflows/android-apk.yml` — APK build and artifact upload.

## License

Distributed under AGPL-3.0; see [`LICENSE`](LICENSE). Inspired by [OpenMontage](https://github.com/OpenMontageInc/OpenMontage); no upstream Python rendering runtime is bundled.
