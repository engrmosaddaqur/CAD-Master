import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

test('GitHub Actions workflows for APK and EXE automation are modular and complete', () => {
  const ci = fs.readFileSync('.github/workflows/ci-tests.yml', 'utf8');
  const android = fs.readFileSync('.github/workflows/android-build.yml', 'utf8');
  const windows = fs.readFileSync('.github/workflows/windows-build.yml', 'utf8');
  const release = fs.readFileSync('.github/workflows/release.yml', 'utf8');

  // Reusable workflow orchestration
  assert.ok(ci.includes('workflow_call:'));
  assert.ok(android.includes('workflow_call:'));
  assert.ok(windows.includes('workflow_call:'));
  assert.ok(release.includes('uses: ./.github/workflows/ci-tests.yml'));
  assert.ok(release.includes('uses: ./.github/workflows/android-build.yml'));
  assert.ok(release.includes('uses: ./.github/workflows/windows-build.yml'));
  assert.ok(release.includes('secrets: inherit'));
  assert.ok(release.includes('softprops/action-gh-release@v2'));
  assert.ok(release.includes('SHA256SUMS.txt'));

  // Android build safety & outputs
  assert.ok(android.includes('assembleRelease assembleDebug bundleRelease'));
  assert.ok(android.includes('-PappVersionName='));
  assert.ok(android.includes('-PappVersionCode='));
  assert.ok(android.includes('apksigner'));
  assert.ok(android.includes('verify --print-certs'));
  assert.ok(android.includes('trap cleanup EXIT'));
  assert.ok(android.includes('CAD-Master-Android.apk'));
  assert.ok(android.includes('CAD-Master-Android.aab'));
  assert.ok(android.includes('CAD-Master-Android-Debug.apk'));

  // Windows build outputs & signing fallback
  assert.ok(windows.includes('windows-latest'));
  assert.ok(windows.includes('electron-builder --win --x64 --config electron-builder.yml'));
  assert.ok(windows.includes('-c.extraMetadata.version='));
  assert.ok(windows.includes('CAD-Master-Setup.exe'));
  assert.ok(windows.includes('CAD-Master-Portable.exe'));
  assert.ok(windows.includes('WIN_CSC_LINK'));
});

test('Electron, Android, and binary assets support CAD MASTER .cmd, .dwg, and .dxf builds', () => {
  const eb = fs.readFileSync('electron-builder.yml', 'utf8');
  assert.ok(eb.includes('ext: cmd'));
  assert.ok(eb.includes('ext: dwg'));
  assert.ok(eb.includes('ext: dxf'));
  assert.ok(eb.includes('CAD-Master-Setup.exe'));
  assert.ok(eb.includes('CAD-Master-Portable.exe'));

  const mainCjs = fs.readFileSync('electron/main.cjs', 'utf8');
  assert.ok(mainCjs.includes("'cmd'"));
  assert.ok(mainCjs.includes("'dwg'"));
  assert.ok(mainCjs.includes("'xml'"));
  assert.ok(mainCjs.includes("'geojson'"));

  const gradle = fs.readFileSync('android/app/build.gradle', 'utf8');
  assert.ok(gradle.includes('appVersionCode'));
  assert.ok(gradle.includes('appVersionName'));
  assert.ok(gradle.includes("noCompress 'wasm'"));

  const manifest = fs.readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');
  assert.ok(manifest.includes('.*\\\\.cmd'));
  assert.ok(manifest.includes('.*\\\\.dwg'));
  assert.ok(manifest.includes('.*\\\\.dxf'));

  for (const requiredAsset of [
    'assets/icons/icon.ico',
    'assets/icons/icon.png',
    'public/app-icon.png',
    'public/wasm/libredwg-web.wasm',
  ]) {
    assert.ok(fs.existsSync(requiredAsset) && fs.statSync(requiredAsset).size > 0, `Missing asset: ${requiredAsset}`);
  }
});
