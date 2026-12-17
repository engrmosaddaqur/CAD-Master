import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ANIPATH_3D_TOUR,
  buildCameraFromWorldCenter,
  computeCameraWorldCenter,
  easeInOutCubic,
  easeOutCubic,
  interpolateAngleDeg,
  interpolateCamera2D,
  interpolateSphericalOffset3D,
  sampleAnipathNamedViews,
  shouldSkipCameraAnimation,
} from '../src/engine/cameraAnimation';
import type { NamedView, ViewportCamera } from '../src/engine/types';

function readSrc(rel: string): string {
  return fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
}

test('interpolateCamera2D preserves endpoints, uses log-zoom spacing, and pans along straight world center', () => {
  const from = buildCameraFromWorldCenter({ x: 0, y: 0 }, 0.25, 1000, 600);
  const to = buildCameraFromWorldCenter({ x: 400, y: -200 }, 4.0, 1000, 600);

  const at0 = interpolateCamera2D(from, to, 0, 1000, 600);
  assert.ok(Math.abs(at0.zoom - from.zoom) < 1e-9);
  assert.ok(Math.abs(at0.panX - from.panX) < 1e-9);
  assert.ok(Math.abs(at0.panY - from.panY) < 1e-9);

  const at1 = interpolateCamera2D(from, to, 1, 1000, 600);
  assert.ok(Math.abs(at1.zoom - to.zoom) < 1e-9);
  assert.ok(Math.abs(at1.panX - to.panX) < 1e-9);
  assert.ok(Math.abs(at1.panY - to.panY) < 1e-9);

  const linearAtHalf = interpolateCamera2D(from, to, 0.5, 1000, 600, (t) => t);
  assert.ok(Math.abs(linearAtHalf.zoom - 1.0) < 1e-9, `expected geometric mean zoom 1.0, got ${linearAtHalf.zoom}`);
  const midCenter = computeCameraWorldCenter(linearAtHalf, 1000, 600);
  assert.ok(Math.abs(midCenter.x - 200) < 1e-6);
  assert.ok(Math.abs(midCenter.y - -100) < 1e-6);

  const easedQuarter = interpolateCamera2D(from, to, 0.25, 1000, 600);
  assert.ok(easeOutCubic(0.25) > 0.25);
  assert.ok(easedQuarter.zoom > 0.25 && easedQuarter.zoom < 4.0);
});

test('shouldSkipCameraAnimation honors reducedMotion and skips micro-deltas', () => {
  const a: ViewportCamera = { zoom: 1, panX: 500, panY: 300 };
  const micro: ViewportCamera = { zoom: 1.0005, panX: 500.2, panY: 300.1 };
  const far: ViewportCamera = { zoom: 2, panX: 120, panY: 90 };

  assert.equal(shouldSkipCameraAnimation(a, far, true), true);
  assert.equal(shouldSkipCameraAnimation(a, micro, false), true);
  assert.equal(shouldSkipCameraAnimation(a, far, false), false);
});

test('interpolateAngleDeg takes shortest 360-degree arc across 0/360 boundary', () => {
  const mid = interpolateAngleDeg(350, 10, 0.5, (t) => t);
  assert.ok(Math.abs(mid - 0) < 1e-6 || Math.abs(mid - 360) < 1e-6, `expected ~0 deg, got ${mid}`);

  const backMid = interpolateAngleDeg(10, 350, 0.5, (t) => t);
  assert.ok(Math.abs(backMid - 0) < 1e-6 || Math.abs(backMid - 360) < 1e-6);
});

test('interpolateSphericalOffset3D preserves orbit radius and sweeps smoothly around 180-deg flips', () => {
  const front = { x: 0, y: 0, z: 100 };
  const back = { x: 0, y: 0, z: -100 };

  const midFlip = interpolateSphericalOffset3D(front, back, 0.5, (t) => t);
  const midRadius = Math.hypot(midFlip.x, midFlip.y, midFlip.z);
  assert.ok(Math.abs(midRadius - 100) < 1e-4, `expected radius ~100 during 180-deg flip, got ${midRadius}`);
  assert.ok(Math.abs(midFlip.x) > 90, '180-deg Front->Back orbit should swing horizontally instead of cutting through origin');

  const swIso = { x: -70, y: 55, z: 70 };
  const seIso = { x: 70, y: 55, z: 70 };
  const midIso = interpolateSphericalOffset3D(swIso, seIso, 0.5, easeInOutCubic);
  const expectedR = Math.hypot(swIso.x, swIso.y, swIso.z);
  const actualR = Math.hypot(midIso.x, midIso.y, midIso.z);
  assert.ok(Math.abs(actualR - expectedR) < 1e-4);
  assert.ok(midIso.y > 55, 'great-circle arc elevates subtly without dipping toward center');
});

test('sampleAnipathNamedViews interpolates keyframes, stops on completion, and wraps in loop mode', () => {
  const views: NamedView[] = [
    { id: 'v1', name: 'Overview', center: { x: 0, y: 0 }, zoom: 0.5 },
    { id: 'v2', name: 'Detail', center: { x: 500, y: 200 }, zoom: 2.0 },
    { id: 'v3', name: 'Elevation', center: { x: 1000, y: 0 }, zoom: 1.0 },
  ];

  assert.equal(ANIPATH_3D_TOUR.length, 4);

  const midFirstSeg = sampleAnipathNamedViews(views, 500, 1000, 1000, 600, false);
  assert.ok(midFirstSeg);
  assert.equal(midFirstSeg.segmentIndex, 0);
  assert.equal(midFirstSeg.completed, false);
  assert.ok(midFirstSeg.camera.zoom > 0.5 && midFirstSeg.camera.zoom < 2.0);

  const doneNonLoop = sampleAnipathNamedViews(views, 2500, 1000, 1000, 600, false);
  assert.ok(doneNonLoop);
  assert.equal(doneNonLoop.completed, true);
  assert.ok(Math.abs(doneNonLoop.camera.zoom - 1.0) < 1e-6);

  const loopWrap = sampleAnipathNamedViews(views, 2500, 1000, 1000, 600, true);
  assert.ok(loopWrap);
  assert.equal(loopWrap.completed, false);
  assert.equal(loopWrap.segmentIndex, 2);
});

test('CSS animation utilities and UI/viewport animation wiring respect reduced-motion and accessibility', () => {
  const css = readSrc('src/index.css');
  assert.ok(css.includes('cad-anim-window'));
  assert.ok(css.includes('cad-anim-menu'));
  assert.ok(css.includes('cad-anim-panel'));
  assert.ok(css.includes('cad-anim-toast'));
  assert.ok(css.includes('cad-anim-sheet-up'));
  assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'));

  const universalWindow = readSrc('src/components/UniversalWindow.tsx');
  assert.ok(universalWindow.includes('cad-anim-backdrop'));
  assert.ok(universalWindow.includes('cad-anim-window'));
  assert.ok(universalWindow.includes('cad-anim-menu-up'));

  const topChrome = readSrc('src/components/TopChrome.tsx');
  assert.ok(topChrome.includes('cad-anim-menu'));

  const ribbon = readSrc('src/components/CadRibbon.tsx');
  assert.ok(ribbon.includes('cad-anim-panel'));
  assert.ok(ribbon.includes('cad-anim-menu'));

  const viewport3d = readSrc('src/components/Viewport3D.tsx');
  assert.ok(viewport3d.includes('interpolateSphericalOffset3D'));
  assert.ok(viewport3d.includes('continuousOrbit'));
  assert.ok(viewport3d.includes('reducedMotionRef'));

  const renderer = readSrc('src/engine/renderer.ts');
  assert.ok(renderer.includes('searchPingActive'));

  const app = readSrc('src/App.tsx');
  assert.ok(app.includes('animateCameraTo'));
  assert.ok(app.includes('cancelCameraAnimation'));
  assert.ok(app.includes('stopAnipath'));
  assert.ok(app.includes('searchPingUntilRef'));
});
