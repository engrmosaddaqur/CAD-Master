import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  assessBigFileGuardrails,
  buildPackedLineScene,
  decimatePolylineLod,
  extractCameraRelativeFloat32Positions,
  queryPackedSceneTiles,
} from '../src/engine/bigDwgScene';
import {
  checkDwgTileServerStatus,
  requestServerDwgTileManifest,
} from '../src/engine/dwgTileClient';
import { cancelActiveDwgImports, releaseDwgWorkerMemory } from '../src/engine/dwg';
import type { CadEntity, Layer } from '../src/engine/types';

test('assessBigFileGuardrails activates Fast Viewer protections for 30 MB DWG files', () => {
  const small = assessBigFileGuardrails(512 * 1024, 2500);
  assert.equal(small.isLargeFile, false);
  assert.equal(small.recommendedMode, 'editor');

  const big = assessBigFileGuardrails(30 * 1024 * 1024, 250_000);
  assert.equal(big.isLargeFile, true);
  assert.equal(big.recommendedMode, 'fast_viewer');
  assert.equal(big.disableLocalAutosave, true);
  assert.equal(big.disableSnapshotUndo, true);
  assert.equal(big.disableJsonDeltaDiff, true);
  assert.equal(big.releaseWasmAfterImport, true);
  assert.equal(big.useObjectStorageOnly, true);
});

test('buildPackedLineScene packs 50k entities into compact typed arrays with fast CSR tile culling', () => {
  const layers: Layer[] = [
    {
      id: '0',
      name: '0',
      color: '#38bdf8',
      linetype: 'Continuous',
      lineweight: 0.25,
      transparency: 0,
      visible: true,
      locked: false,
      frozen: false,
      plot: true,
    },
  ];
  const entities: CadEntity[] = [];
  for (let i = 0; i < 50_000; i++) {
    const gx = (i % 250) * 10;
    const gy = Math.floor(i / 250) * 10;
    entities.push({
      id: `l_${i}`,
      type: 'line',
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      p1: { x: 500_000 + gx, y: 4_500_000 + gy },
      p2: { x: 500_000 + gx + 4, y: 4_500_000 + gy + 2 },
    });
  }

  entities.push({
    id: 'poly_check',
    type: 'polyline',
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    closed: true,
    points: [
      { x: 500_010, y: 4_500_010 },
      { x: 500_020, y: 4_500_010 },
      { x: 500_020, y: 4_500_020 },
    ],
  });

  const scene = buildPackedLineScene(entities, layers, { tileGridSize: 16 });
  assert.equal(scene.segmentCount, 50_003);
  assert.ok(scene.memoryEstimateBytes < 3_000_000, `Unexpectedly high packed bytes: ${scene.memoryEstimateBytes}`);

  // Query one small corner tile at large UTM coordinates
  const subset = queryPackedSceneTiles(scene, {
    minX: 500_000,
    minY: 4_500_000,
    maxX: 500_120,
    maxY: 4_500_120,
  });
  assert.ok(subset.length > 0 && subset.length < 2500, `Expected culled subset, got ${subset.length}`);

  // Verify Float64 camera-origin subtraction preserves sub-millimeter precision on UTM coordinates
  const gpu = extractCameraRelativeFloat32Positions(scene, 500_000, 4_500_000, subset.subarray(0, 4));
  assert.equal(gpu.vertexCount, 8);
  assert.ok(Math.abs(gpu.positions[0] - (scene.coords[subset[0] * 4] - 500_000)) < 1e-3);
});

test('decimatePolylineLod simplifies dense collinear points while preserving endpoints', () => {
  const pts = [];
  for (let i = 0; i < 200; i++) {
    pts.push({ x: i, y: i === 100 ? 10 : Math.sin(i * 0.1) * 0.05 });
  }
  const simplified = decimatePolylineLod(pts, 0.25);
  assert.ok(simplified.length < 20, `Expected simplified polyline (<20 pts), got ${simplified.length}`);
  assert.deepEqual(simplified[0], pts[0]);
  assert.deepEqual(simplified[simplified.length - 1], pts[pts.length - 1]);
});

test('dwgTileClient rejects HTML SPA fallbacks and DWG worker memory helpers are callable', async () => {
  releaseDwgWorkerMemory();
  cancelActiveDwgImports();

  const origFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response('<!doctype html><html></html>', {
      status: 200,
      headers: { 'content-type': 'text/html' },
    })) as typeof fetch;
  try {
    const status = await checkDwgTileServerStatus();
    assert.equal(status.available, false);
    assert.equal(status.engine, 'none');

    const prep = await requestServerDwgTileManifest(new Uint8Array([1, 2, 3]));
    assert.equal(prep.ok, false);
  } finally {
    globalThis.fetch = origFetch;
  }

  const root = process.cwd();
  const serverSrc = fs.readFileSync(path.join(root, 'server.ts'), 'utf8');
  assert.ok(serverSrc.includes('/api/dwg-tiles/status'));
  assert.ok(serverSrc.includes('/api/dwg-tiles/preprocess'));
  assert.ok(serverSrc.includes('CACHE_ID_RE'));
  assert.ok(fs.existsSync(path.join(root, 'src', 'viewer', 'renderer', 'webglLineRenderer.ts')));
});
