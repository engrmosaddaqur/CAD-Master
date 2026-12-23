import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  TOUCH_MIN_TARGET_PX,
  computeMagnifierPosition,
  computePinchCamera,
  detectTouchViewerLayout,
} from '../src/viewer/ui/touchGeometry';

test('detectTouchViewerLayout selects touch UI on phones/tablets and preserves desktop UI', () => {
  assert.equal(detectTouchViewerLayout({ width: 390, coarsePointer: true }), true);
  assert.equal(detectTouchViewerLayout({ width: 768, coarsePointer: true }), true);
  assert.equal(detectTouchViewerLayout({ width: 1180, coarsePointer: true }), true); // landscape tablet
  assert.equal(detectTouchViewerLayout({ width: 1440, coarsePointer: false }), false);
  assert.equal(detectTouchViewerLayout({ width: 1280, coarsePointer: false }), false);
  // Explicit query param override
  assert.equal(detectTouchViewerLayout({ width: 1440, coarsePointer: false, search: '?ui=touch' }), true);
  assert.equal(detectTouchViewerLayout({ width: 390, coarsePointer: true, search: '?ui=desktop' }), false);
  assert.ok(TOUCH_MIN_TARGET_PX >= 48);
});

test('computePinchCamera zooms smoothly while anchoring midpoint world coordinates', () => {
  const startCamera = { centerX: 50, centerY: 40, zoom: 2 };
  const next = computePinchCamera({
    startCamera,
    startP1: { x: 150, y: 300 },
    startP2: { x: 250, y: 300 },
    currP1: { x: 100, y: 300 },
    currP2: { x: 300, y: 300 },
    viewportW: 400,
    viewportH: 600,
  });
  // Doubled finger distance doubles zoom and keeps midpoint (200,300) anchored at world (50,40)
  assert.ok(Math.abs(next.zoom - 4) < 1e-6);
  assert.ok(Math.abs(next.centerX - 50) < 1e-6);
  assert.ok(Math.abs(next.centerY - 40) < 1e-6);
});

test('computeMagnifierPosition places loupe above finger and flips below near top edge', () => {
  const center = computeMagnifierPosition({
    fingerX: 200,
    fingerY: 420,
    viewportW: 400,
    viewportH: 800,
    loupeSize: 136,
    offsetY: 112,
  });
  assert.ok(center.top < 420 - 136); // strictly above finger

  const nearTop = computeMagnifierPosition({
    fingerX: 20,
    fingerY: 70,
    viewportW: 400,
    viewportH: 800,
    loupeSize: 136,
    offsetY: 112,
  });
  assert.ok(nearTop.left >= 12); // clamped horizontally
  assert.ok(nearTop.top > 70); // flipped below finger so it stays visible
});

test('all Step 4 touch UI modules use original CAD Master SVG icons (zero lucide-react)', () => {
  const uiDir = path.resolve(process.cwd(), 'src/viewer/ui');
  for (const file of [
    'CadMasterTouchViewer.tsx',
    'ViewerBottomSheet.tsx',
    'ViewerTouchMagnifier.tsx',
    'touchGeometry.ts',
  ]) {
    const src = fs.readFileSync(path.join(uiDir, file), 'utf8');
    assert.equal(src.includes('lucide-react'), false, `Unexpected lucide-react import in ${file}`);
  }
});
