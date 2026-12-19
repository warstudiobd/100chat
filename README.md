# OpenMontage Pocket Studio

A small, offline-first Android companion inspired by [OpenMontage](https://github.com/OpenMontageInc/OpenMontage). It prepares structured production requests for five workflows: text-to-video, image-to-video, video-to-video, image swap, and video swap.

## What it does

- Builds workflow-specific prompts with direction, format, duration, mood, scene count, and sound settings.
- Lets you attach starting images, source video, and replacement-reference images using Android's file picker.
- Shares the request and selected media together via Android's native share sheet when the receiving app supports attachments.
- Includes four starter recipes for documentary, product, animation, and social-video concepts.
- Saves drafts locally on the device using WebView storage; media and drafts are not uploaded.
- Works offline after installation.

**Pocket Studio is a prompt-and-media handoff app; it does not run AI generation or render videos itself.** Actual generation requires an OpenMontage tool/provider workflow that supports the selected operation and inputs. Image/video swap availability depends on the configured provider; the prompt cannot add a capability a provider does not have.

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
- `app/src/main/java/com/openmontage/pocket/MainActivity.java` — Android WebView shell, media picker, and native share/copy bridge.
- `.github/workflows/android-apk.yml` — APK build and artifact upload.

## Upstream project & license

This community companion is based on the creative-brief and video-production workflow of OpenMontage. It does not bundle OpenMontage's Python video-production runtime or its Backlot server. OpenMontage is licensed under the GNU Affero General Public License v3.0; this companion is distributed under the same license. See [`LICENSE`](LICENSE) and the upstream [OpenMontage repository](https://github.com/OpenMontageInc/OpenMontage).
