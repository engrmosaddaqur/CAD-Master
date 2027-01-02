# CAD MASTER — GitHub Actions Build Automation (Android APK & Windows EXE)

This repository includes automated GitHub Actions pipelines to verify, build, sign, checksum, and publish both **Android (`.apk` / `.aab`)** and **Windows x64 (`.exe`)** installers.

## Workflow

This repository uses **one single unified workflow**: `.github/workflows/release.yml` (**CAD MASTER — CI, Build & Release**).

| Job | Purpose | Runs On |
| --- | --- | --- |
| `verify` | Runs `npm run lint`, `npx eslint firestore.rules`, `npm test`, `npm run build`, verifies `libredwg-web.wasm` and icons, and uploads `web-dist`. | Push (`main`/`master`/`v*.*.*`), PR, manual |
| `e2e` | Downloads `web-dist`, ensures Playwright + Chromium are installed, and runs smoke E2E tests against `server.ts`. | Push, PR, manual |
| `build-android` | Builds installable Release APK, Debug APK, and Play Store AAB with Capacitor 7 + Android SDK 35 + Java 21. | Push, manual (`both` / `android`) |
| `build-windows` | Builds `CAD-Master-Setup.exe` (NSIS installer) and `CAD-Master-Portable.exe` with Electron 35 + electron-builder. | Push, manual (`both` / `windows`) |
| `release` | Generates `SHA256SUMS.txt` and publishes a GitHub Release with all built artifacts. | Push, manual (when `publish_release` is true) |

## Output Files

- **Android**: `CAD-Master-Android.apk` (release, zipaligned & signed), `CAD-Master-Android-Debug.apk`, `CAD-Master-Android.aab`
- **Windows x64**: `CAD-Master-Setup.exe` (NSIS installer), `CAD-Master-Portable.exe` (no-install portable app)
- **Checksums**: `SHA256SUMS.txt`

## Optional Signing Secrets (Repository → Settings → Secrets and variables → Actions)

Everything builds and installs **out of the box** without secrets (Android uses a temporary test keystore; Windows produces unsigned executables). For production distribution:

### Android (Play Store / consistent upgrades)
- `ANDROID_KEYSTORE_BASE64` — Base64-encoded `.jks`/`.keystore` file
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

### Windows (Authenticode)
- `WIN_CSC_LINK` — Base64-encoded `.pfx` code-signing certificate
- `WIN_CSC_KEY_PASSWORD`

## Triggering a Versioned Release

```bash
git tag v1.0.0
git push origin v1.0.0
```

Or open the **Actions** tab → **CAD MASTER — CI, Build & Release** → **Run workflow**, choose `both`, `android`, `windows`, or `verify_only`, and optionally specify a version override.
