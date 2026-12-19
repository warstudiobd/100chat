# OpenMontage Pocket Studio

A small, offline-first Android companion inspired by [OpenMontage](https://github.com/OpenMontageInc/OpenMontage). It helps you turn a video idea into a structured creative brief that you can copy or share into an OpenMontage agent workflow.

## What it does

- Builds a production brief from your idea, format, duration, mood, scene count, and sound direction.
- Includes four starter recipes for documentary, product, animation, and social-video concepts.
- Saves drafts locally on the device using WebView storage; nothing is uploaded.
- Copies or shares a completed brief using Android's native share sheet.
- Works offline after installation.

**Pocket Studio prepares briefs; it does not generate or render videos itself.** Run the OpenMontage repository in its supported desktop/agent environment to produce a video.

## Build an installable APK

### GitHub Actions

The `Build Android APK` workflow builds on pushes that change the Android app and can also be started manually from the repository's **Actions** tab (`workflow_dispatch`). Download `openmontage-pocket-debug-apk` from the completed run's artifacts. The output is a debug-signed APK suitable for direct installation/testing (Android may prompt you to allow installs from your download source).

### Local build

Requirements: JDK 17, Android SDK Platform 35, and Gradle 8.9.

```bash
gradle --no-daemon assembleDebug
```

The APK is created at `app/build/outputs/apk/debug/app-debug.apk`.

## Install with Android Debug Bridge

```bash
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

## Project layout

- `app/src/main/assets/index.html` — offline-first brief builder.
- `app/src/main/java/com/openmontage/pocket/MainActivity.java` — minimal Android WebView shell and native share/copy bridge.
- `.github/workflows/android-apk.yml` — APK build and artifact upload.

## Upstream project & license

This community companion is based on the creative-brief and video-production workflow of OpenMontage. It does not bundle OpenMontage's Python video-production runtime or its Backlot server. OpenMontage is licensed under the GNU Affero General Public License v3.0; this companion is distributed under the same license. See [`LICENSE`](LICENSE) and the upstream [OpenMontage repository](https://github.com/OpenMontageInc/OpenMontage).
