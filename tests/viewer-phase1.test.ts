import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  createSampleViewerDocument,
  mapDrawingDocumentToViewer,
} from '../src/viewer/parser/viewerMapper';
import {
  computeAreaMeasurement,
  computeDistanceMeasurement,
  findViewerSnap,
} from '../src/viewer/renderer/viewerSnapAndMeasure';
import { computeZoomExtentsCamera } from '../src/viewer/renderer/viewerRenderer';
import { createBlankMetricDocument } from '../src/engine/templates';

test('Phase 1 viewer mapper preserves read-only metadata, layers, and expands block geometry', () => {
  const doc = createBlankMetricDocument();
  const base = { color: 'BYLAYER', linetype: 'BYLAYER', lineweight: -1, transparency: 0 } as const;
  doc.blocks['FLAG'] = {
    name: 'FLAG',
    basePoint: { x: 0, y: 0 },
    entities: [
      { ...base, id: 'b1', type: 'line', layerId: '0', p1: { x: 0, y: 0 }, p2: { x: 10, y: 0 } },
    ],
  };
  doc.entities.push(
    { ...base, id: 'e1', type: 'line', layerId: '0', p1: { x: 0, y: 0 }, p2: { x: 20, y: 0 } },
    { ...base, id: 'e2', type: 'circle', layerId: '0', center: { x: 50, y: 50 }, radius: 12 },
    {
      ...base,
      id: 'e3',
      type: 'blockref',
      layerId: '0',
      blockName: 'FLAG',
      position: { x: 100, y: 20 },
      scaleX: 2,
      scaleY: 2,
      rotation: 0,
    }
  );

  const vdoc = mapDrawingDocumentToViewer(doc, {
    filename: 'TestPlan.dwg',
    format: 'dwg',
    dwgVersion: 'AC1032',
    byteSize: 4096,
    sha256: 'abc123',
    parsedVia: 'worker',
    parseDurationMs: 12,
  });

  assert.equal(vdoc.readOnly, true);
  assert.equal(vdoc.format, 'dwg');
  assert.equal(vdoc.entities.length, 3);
  assert.ok(vdoc.bbox);
  assert.equal(vdoc.bbox!.minX, 0);
  assert.equal(vdoc.bbox!.maxX, 120); // 100 + 10 * 2
});

test('Phase 1 Endpoint, Midpoint, and Center snaps work accurately and respect layer visibility', () => {
  const sample = createSampleViewerDocument();
  const allLayers = new Set(sample.layers.map((l) => l.id));

  // Endpoint near (0,0) on outer wall
  const endSnap = findViewerSnap(
    { x: 0.4, y: 0.3 },
    sample.entities,
    allLayers,
    { endpoint: true, midpoint: false, center: false },
    3
  );
  assert.ok(endSnap);
  assert.equal(endSnap!.kind, 'endpoint');
  assert.equal(endSnap!.point.x, 0);
  assert.equal(endSnap!.point.y, 0);

  // Midpoint near (80,0) on bottom wall (0,0)->(160,0)
  const midSnap = findViewerSnap(
    { x: 80.5, y: 0.2 },
    sample.entities,
    allLayers,
    { endpoint: false, midpoint: true, center: false },
    3
  );
  assert.ok(midSnap);
  assert.equal(midSnap!.kind, 'midpoint');
  assert.equal(midSnap!.point.x, 80);
  assert.equal(midSnap!.point.y, 0);

  // Center of circular atrium skylight at (120,40)
  const centerSnap = findViewerSnap(
    { x: 120.5, y: 39.6 },
    sample.entities,
    allLayers,
    { endpoint: false, midpoint: false, center: true },
    3
  );
  assert.ok(centerSnap);
  assert.equal(centerSnap!.kind, 'center');
  assert.equal(centerSnap!.point.x, 120);
  assert.equal(centerSnap!.point.y, 40);

  // Hidden 'structure' layer suppresses circle center snap
  const noStruct = new Set(allLayers);
  noStruct.delete('structure');
  const hiddenSnap = findViewerSnap(
    { x: 120.5, y: 39.6 },
    sample.entities,
    noStruct,
    { endpoint: false, midpoint: false, center: true },
    3
  );
  assert.equal(hiddenSnap, null);
});

test('Phase 1 Distance & Area measurements and Zoom Extents compute accurately', () => {
  const d = computeDistanceMeasurement([
    { x: 0, y: 0 },
    { x: 3, y: 4 },
  ]);
  assert.ok(Math.abs(d.totalLength - 5) < 1e-9);
  assert.equal(d.dx, 3);
  assert.equal(d.dy, 4);

  const a = computeAreaMeasurement([
    { x: 0, y: 0 },
    { x: 20, y: 0 },
    { x: 20, y: 10 },
    { x: 0, y: 10 },
  ]);
  assert.ok(Math.abs(a.area - 200) < 1e-9);
  assert.ok(Math.abs(a.perimeter - 60) < 1e-9);

  const cam = computeZoomExtentsCamera({ minX: 0, minY: 0, maxX: 100, maxY: 50 }, 1000, 500, 0.8);
  assert.equal(cam.centerX, 50);
  assert.equal(cam.centerY, 25);
  assert.ok(Math.abs(cam.zoom - 8) < 1e-6);
});

test('Phase 1 viewer components use 100% original CAD Master SVG icons (zero lucide-react)', () => {
  const dir = path.resolve(process.cwd(), 'src/viewer/ui');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.tsx'));
  assert.ok(files.length >= 2);
  for (const file of files) {
    const src = fs.readFileSync(path.join(dir, file), 'utf8');
    assert.equal(src.includes('lucide-react'), false, `${file} must not import lucide-react`);
  }
});
