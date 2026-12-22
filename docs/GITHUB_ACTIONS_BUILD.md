# CAD MASTER — GitHub Actions Build Automation (Android APK & Windows EXE)

This repository includes automated GitHub Actions pipelines to verify, build, sign, checksum, and publish both **Android (`.apk` / `.aab`)** and **Windows x64 (`.exe`)** installers.

## Workflows

| File | Purpose | Triggers |
| --- | --- | --- |
| `.github/workflows/release.yml` | Runs verification, builds **Android APK/AAB** and **Windows EXE** in parallel, generates `SHA256SUMS.txt`, and publishes a GitHub Release. | Push to `main`/`master`, tag `v*.*.*`, or manual **Run workflow** (choose `both`, `android`, or `windows`). |
| `.github/workflows/android-build.yml` | Builds installable Release APK, Debug APK, and Play Store AAB with Capacitor 7 + Android SDK 35 + Java 21. | Reusable by `release.yml` or manual **Run workflow**. |
| `.github/workflows/windows-build.yml` | Builds `CAD-Master-Setup.exe` (NSIS installer) and `CAD-Master-Portable.exe` with Electron 35 + electron-builder, registering `.cmd`, `.dwg`, and `.dxf` file associations. | Reusable by `release.yml` or manual **Run workflow**. |
| `.github/workflows/ci-tests.yml` | Runs `npm run lint`, `npm test`, `npm run build`, and verifies `libredwg-web.wasm` and icon assets. | Reusable by `release.yml`, PRs, or manual **Run workflow**. |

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

Or open the **Actions** tab → **Cross-Platform Release (Android APK & Windows EXE)** → **Run workflow**, choose `both`, `android`, or `windows`, and optionally specify a version override.
