import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createBlankDwgDocument } from '../src/engine/templates';
import { transformEntityForBlock } from '../src/engine/math';
import { renderCadViewport, resolveEntityAlpha, resolveEntityTransparency } from '../src/engine/renderer';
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

test('renderCadViewport applies Layer.color and Layer.transparency opacity when drawing layer entities', () => {
  const doc = createBlankDwgDocument('RenderLayerTest');
  doc.layers[0] = {
    ...doc.layers[0],
    color: '#a855f7',
    transparency: 60, // 40% opacity -> globalAlpha 0.4
  };
  doc.entities.push({
    id: 'ln_layer',
    type: 'line',
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    p1: { x: 10, y: 10 },
    p2: { x: 100, y: 100 },
  });

  const strokes: Array<{ strokeStyle: string | CanvasGradient | CanvasPattern; globalAlpha: number }> = [];
  const stateStack: Array<{ strokeStyle: string | CanvasGradient | CanvasPattern; globalAlpha: number }> = [];
  const fakeCtx: Record<string, unknown> = {
    strokeStyle: '#ffffff',
    fillStyle: '#ffffff',
    lineWidth: 1,
    globalAlpha: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    miterLimit: 3,
    font: '12px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    shadowColor: 'transparent',
    shadowBlur: 0,
    save: () => {
      stateStack.push({
        strokeStyle: fakeCtx.strokeStyle as string,
        globalAlpha: fakeCtx.globalAlpha as number,
      });
    },
    restore: () => {
      const prev = stateStack.pop();
      if (prev) {
        fakeCtx.strokeStyle = prev.strokeStyle;
        fakeCtx.globalAlpha = prev.globalAlpha;
      }
    },
    scale: () => {},
    translate: () => {},
    rotate: () => {},
    beginPath: () => {},
    closePath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    rect: () => {},
    arc: () => {},
    ellipse: () => {},
    roundRect: () => {},
    clip: () => {},
    fill: () => {},
    fillRect: () => {},
    strokeRect: () => {},
    fillText: () => {},
    measureText: (t: string) => ({ width: t.length * 6 }),
    setLineDash: () => {},
    setTransform: () => {},
    drawImage: () => {},
    stroke: () => {
      strokes.push({
        strokeStyle: fakeCtx.strokeStyle as string,
        globalAlpha: fakeCtx.globalAlpha as number,
      });
    },
  };

  renderCadViewport(
    fakeCtx as unknown as CanvasRenderingContext2D,
    800,
    600,
    1,
    doc,
    { panX: 200, panY: 300, zoom: 1 },
    {
      selectedIds: new Set(),
      hoveredId: null,
      cursorWorld: null,
      cursorScreen: null,
      snapResult: null,
      selectionBox: null,
      previewEntities: [],
      showCrosshair: false,
    }
  );

  const layerEntityStroke = strokes.find(
    (s) => typeof s.strokeStyle === 'string' && s.strokeStyle.toLowerCase() === '#a855f7'
  );
  assert.ok(layerEntityStroke, 'Expected entity to be stroked with Layer.color #a855f7');
  assert.ok(Math.abs(layerEntityStroke.globalAlpha - 0.4) < 1e-6);

  const panelsSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/RightPanels.tsx'), 'utf8');
  assert.match(panelsSrc, /aria-label="Active Layer Color Picker"/);
  assert.match(panelsSrc, /aria-label="Active Layer Opacity Slider"/);
});

test('GitHub Actions release.yml builds Android APK (capacitor) and Windows EXE (electron-builder) on main push', () => {
  const workflowDir = path.resolve(process.cwd(), '.github/workflows');
  const yml = fs.readFileSync(path.join(workflowDir, 'release.yml'), 'utf8');
  const androidYml = fs.readFileSync(path.join(workflowDir, 'android-build.yml'), 'utf8');
  const windowsYml = fs.readFileSync(path.join(workflowDir, 'windows-build.yml'), 'utf8');
  const combined = `${yml}\n${androidYml}\n${windowsYml}`;
  assert.match(yml, /branches:\s*\[.*main/);
  assert.match(yml, /android-build\.yml/);
  assert.match(yml, /windows-build\.yml/);
  assert.match(combined, /@capacitor\/android/);
  assert.match(combined, /npx cap sync android/);
  assert.match(combined, /assembleRelease/);
  assert.match(combined, /electron-builder/);
  assert.match(combined, /CAD-Master-Android\.apk/);
  assert.match(combined, /CAD-Master-Setup\.exe/);
  assert.match(combined, /CAD-Master-Portable\.exe/);
  assert.match(combined, /actions\/upload-artifact@v4/);
  assert.match(yml, /softprops\/action-gh-release@v2/);
});
