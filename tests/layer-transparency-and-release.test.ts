import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createBlankDwgDocument } from '../src/engine/templates';
import { transformEntityForBlock } from '../src/engine/math';
import { resolveEntityAlpha, resolveEntityTransparency } from '../src/engine/renderer';
import { exportToSvg } from '../src/engine/svgExchange';
import type { BlockRefEntity, Layer, LineEntity } from '../src/engine/types';

test('resolveEntityTransparency applies layer transparency globally and clamps to 0..90', () => {
  const layer: Layer = {
    id: 'WALLS',
    name: 'WALLS',
    color: '#ffffff',
    linetype: 'Continuous',
    lineweight: 0.25,
    transparency: 60,
    visible: true,
    frozen: false,
    locked: false,
  };

  assert.equal(resolveEntityTransparency({ transparency: 0 }, layer), 60);
  assert.ok(Math.abs(resolveEntityAlpha({ transparency: 0 }, layer) - 0.4) < 1e-6);

  // Explicit entity override wins over layer transparency
  assert.equal(resolveEntityTransparency({ transparency: 80 }, layer), 80);
  assert.ok(Math.abs(resolveEntityAlpha({ transparency: 80 }, layer) - 0.2) < 1e-6);

  // Clamping above 90%
  assert.equal(resolveEntityTransparency({ transparency: 140 }, layer), 90);
  assert.ok(Math.abs(resolveEntityAlpha({ transparency: 140 }, layer) - 0.1) < 1e-6);

  // Fallback transparency from enclosing transparent blockref
  assert.equal(resolveEntityTransparency({ transparency: 0 }, undefined, 50), 50);
});

test('transformEntityForBlock propagates parent blockref transparency to ByLayer/0 children', () => {
  const childLine: LineEntity = {
    id: 'c1',
    type: 'line',
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    p1: { x: 0, y: 0 },
    p2: { x: 100, y: 0 },
  };
  const blockRef: BlockRefEntity = {
    id: 'b1',
    type: 'blockref',
    layerId: 'A-FURN',
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 55,
    blockName: 'DESK',
    position: { x: 10, y: 20 },
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
  };

  const transformed = transformEntityForBlock(childLine, blockRef, { x: 0, y: 0 });
  assert.equal(transformed.layerId, 'A-FURN');
  assert.equal(transformed.transparency, 55);
});

test('exportToSvg respects global layer transparency on entities', () => {
  const doc = createBlankDwgDocument('TestTrans');
  doc.layers[0] = { ...doc.layers[0], transparency: 60 };
  doc.entities.push({
    id: 'ln1',
    type: 'line',
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    p1: { x: 0, y: 0 },
    p2: { x: 500, y: 0 },
  });

  const res = exportToSvg(doc);
  assert.match(res.svgText, /opacity="0\.40"/);
});

test('GitHub Actions release.yml builds Android APK (capacitor) and Windows EXE (electron-builder) on main push', () => {
  const workflowPath = path.resolve(process.cwd(), '.github/workflows/release.yml');
  const yml = fs.readFileSync(workflowPath, 'utf8');
  assert.match(yml, /branches:\s*\[.*main/);
  assert.match(yml, /@capacitor\/android/);
  assert.match(yml, /npx cap sync android/);
  assert.match(yml, /assembleRelease/);
  assert.match(yml, /electron-builder/);
  assert.match(yml, /CAD-Master-Android\.apk/);
  assert.match(yml, /CAD-Master-Setup\.exe/);
  assert.match(yml, /CAD-Master-Portable\.exe/);
  assert.match(yml, /actions\/upload-artifact@v4/);
  assert.match(yml, /softprops\/action-gh-release@v2/);
});
