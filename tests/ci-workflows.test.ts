import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

test('GitHub Actions workflow is consolidated into one unified CI, APK, EXE, and Release pipeline', () => {
  const workflowFiles = fs
    .readdirSync('.github/workflows')
    .filter((file) => /\.ya?ml$/i.test(file));
  assert.deepEqual(workflowFiles, ['release.yml']);

  const release = fs.readFileSync('.github/workflows/release.yml', 'utf8');

  // Unified pipeline jobs & triggers
  assert.ok(release.includes('push:'));
  assert.ok(release.includes('pull_request:'));
  assert.ok(release.includes('workflow_dispatch:'));
  assert.ok(release.includes('\n  verify:\n'));
  assert.ok(release.includes('\n  e2e:\n'));
  assert.ok(release.includes('\n  build-android:\n'));
  assert.ok(release.includes('\n  build-windows:\n'));
  assert.ok(release.includes('\n  release:\n'));
  assert.ok(release.includes('npx eslint firestore.rules'));
  assert.ok(release.includes('softprops/action-gh-release@v2'));
  assert.ok(release.includes('SHA256SUMS.txt'));
  assert.ok(release.includes('name: web-dist'));

  // Android build safety & outputs
  assert.ok(release.includes('assembleRelease assembleDebug bundleRelease'));
  assert.ok(release.includes('-PappVersionName='));
  assert.ok(release.includes('-PappVersionCode='));
  assert.ok(release.includes('apksigner'));
  assert.ok(release.includes('verify --print-certs'));
  assert.ok(release.includes('trap cleanup EXIT'));
  assert.ok(release.includes('CAD-Master-Android.apk'));
  assert.ok(release.includes('CAD-Master-Android.aab'));
  assert.ok(release.includes('CAD-Master-Android-Debug.apk'));

  // Windows build outputs & signing fallback
  assert.ok(release.includes('windows-latest'));
  assert.ok(release.includes('electron-builder --win --x64 --config electron-builder.yml'));
  assert.ok(release.includes('-c.extraMetadata.version='));
  assert.ok(release.includes('CAD-Master-Setup.exe'));
  assert.ok(release.includes('CAD-Master-Portable.exe'));
  assert.ok(release.includes('WIN_CSC_LINK'));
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

  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
  const lock = JSON.parse(fs.readFileSync('package-lock.json', 'utf8')) as {
    packages?: Record<string, { version?: string; dependencies?: Record<string, string>; devDependencies?: Record<string, string> }>;
  };
  const lockPackages = lock.packages || {};
  const lockRoot = lockPackages[''] || {};
  for (const section of ['dependencies', 'devDependencies'] as const) {
    for (const [dep, range] of Object.entries(pkg[section] || {})) {
      assert.equal(lockRoot[section]?.[dep], range, `package-lock.json root ${section}.${dep} is out of sync with package.json`);
      assert.ok(lockPackages[`node_modules/${dep}`], `package-lock.json is missing node_modules/${dep}`);
    }
  }
});
