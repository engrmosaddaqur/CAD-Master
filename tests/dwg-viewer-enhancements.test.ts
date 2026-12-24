import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createBlankMetricDocument } from '../src/engine/templates';
import { mapDrawingDocumentToViewer } from '../src/viewer/parser/viewerMapper';

const BASE = { color: 'BYLAYER', linetype: 'BYLAYER', lineweight: -1, transparency: 0 } as const;
const META = {
  filename: 'Enhanced.dwg',
  format: 'dwg' as const,
  dwgVersion: 'AC1032',
  byteSize: 2048,
  sha256: 'deadbeef',
  parsedVia: 'worker' as const,
  parseDurationMs: 8,
};

test('DWG viewer maps hatch boundaries, holes, and solid fill metadata', () => {
  const doc = createBlankMetricDocument();
  doc.entities.push({
    ...BASE,
    id: 'h1',
    type: 'hatch',
    layerId: '0',
    color: '#2dd4bf',
    pattern: 'SOLID',
    scale: 1,
    angle: 0,
    boundary: [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 50 },
      { x: 0, y: 50 },
    ],
    holes: [
      [
        { x: 20, y: 10 },
        { x: 40, y: 10 },
        { x: 40, y: 30 },
        { x: 20, y: 30 },
      ],
    ],
  });

  const vdoc = mapDrawingDocumentToViewer(doc, META);
  assert.equal(vdoc.entities.length, 1);
  const ent = vdoc.entities[0];
  assert.equal(ent.type, 'polyline');
  if (ent.type === 'polyline') {
    assert.equal(ent.closed, true);
    assert.equal(ent.fillColor, '#2dd4bf');
    assert.ok((ent.fillAlpha ?? 0) > 0.2);
    assert.equal(ent.holes?.length, 1);
    assert.equal(ent.holes?.[0].length, 4);
  }
});

test('DWG viewer maps dimension, leader, and mline entities accurately', () => {
  const doc = createBlankMetricDocument();
  doc.entities.push(
    {
      ...BASE,
      id: 'd1',
      type: 'dimension',
      subtype: 'linear',
      layerId: '0',
      p1: { x: 0, y: 0 },
      p2: { x: 40, y: 0 },
      textPos: { x: 20, y: 10 },
      styleId: 'Standard',
      linearAxis: 'horizontal',
    },
    {
      ...BASE,
      id: 'd2',
      type: 'dimension',
      subtype: 'linear',
      layerId: '0',
      p1: { x: 0, y: 0 },
      p2: { x: 25, y: 0 },
      textPos: { x: 12.5, y: 15 },
      styleId: 'Standard',
      overrideText: 'TYP 25',
    },
    {
      ...BASE,
      id: 'ldr1',
      type: 'leader',
      layerId: '0',
      points: [
        { x: 10, y: 10 },
        { x: 30, y: 25 },
        { x: 45, y: 25 },
      ],
      branches: [
        [
          { x: 15, y: 5 },
          { x: 30, y: 25 },
        ],
      ],
      text: 'CALLOUT A',
      textHeight: 3,
      isMulti: true,
    },
    {
      ...BASE,
      id: 'ml1',
      type: 'mline',
      layerId: '0',
      points: [
        { x: 0, y: 0 },
        { x: 50, y: 0 },
      ],
      offset: 4,
      closed: false,
    }
  );

  const vdoc = mapDrawingDocumentToViewer(doc, META);
  const dimText = vdoc.entities.find((e) => e.id === 'd1_txt');
  assert.ok(dimText && dimText.type === 'text');
  assert.equal(dimText.content, '40.00');

  const overrideTxt = vdoc.entities.find((e) => e.id === 'd2_txt');
  assert.ok(overrideTxt && overrideTxt.type === 'text');
  assert.equal(overrideTxt.content, 'TYP 25');

  const leaderTxt = vdoc.entities.find((e) => e.id === 'ldr1_txt');
  assert.ok(leaderTxt && leaderTxt.type === 'text');
  assert.equal(leaderTxt.content, 'CALLOUT A');
  assert.ok(vdoc.entities.some((e) => e.id === 'ldr1_arr'));
  assert.ok(vdoc.entities.some((e) => e.id === 'ldr1_b0'));

  assert.ok(vdoc.entities.some((e) => e.id === 'ml1'));
  assert.ok(vdoc.entities.some((e) => e.id === 'ml1_l'));
  assert.ok(vdoc.entities.some((e) => e.id === 'ml1_r'));
});

test('DWG viewer clips xline/ray construction lines and excludes them from bbox', () => {
  const doc = createBlankMetricDocument();
  doc.entities.push(
    { ...BASE, id: 'seg', type: 'line', layerId: '0', p1: { x: 0, y: 0 }, p2: { x: 10, y: 10 } },
    { ...BASE, id: 'xl', type: 'xline', layerId: '0', origin: { x: 5, y: 5 }, direction: { x: 1, y: 0 } },
    { ...BASE, id: 'ry', type: 'ray', layerId: '0', origin: { x: 5, y: 5 }, direction: { x: 0, y: 1 } }
  );

  const vdoc = mapDrawingDocumentToViewer(doc, META);
  assert.ok(vdoc.bbox);
  assert.equal(vdoc.bbox!.minX, 0);
  assert.equal(vdoc.bbox!.maxX, 10);
  assert.equal(vdoc.bbox!.minY, 0);
  assert.equal(vdoc.bbox!.maxY, 10);

  const xl = vdoc.entities.find((e) => e.id === 'xl');
  assert.ok(xl && xl.type === 'line' && xl.dashed && xl.excludeFromBBox);
  const ry = vdoc.entities.find((e) => e.id === 'ry');
  assert.ok(ry && ry.type === 'line' && ry.dashed && ry.excludeFromBBox);
});

test('DWG viewer smooths splines and inherits parent blockref color for BYBLOCK children', () => {
  const doc = createBlankMetricDocument();
  doc.blocks['VALVE'] = {
    name: 'VALVE',
    basePoint: { x: 0, y: 0 },
    entities: [
      { ...BASE, color: 'BYBLOCK', id: 'c1', type: 'line', layerId: '0', p1: { x: 0, y: 0 }, p2: { x: 5, y: 0 } },
      { ...BASE, color: '#ef4444', id: 'c2', type: 'line', layerId: '0', p1: { x: 5, y: 0 }, p2: { x: 10, y: 0 } },
    ],
  };
  doc.entities.push(
    {
      ...BASE,
      id: 'sp1',
      type: 'spline',
      layerId: '0',
      controlPoints: [
        { x: 0, y: 0 },
        { x: 10, y: 20 },
        { x: 30, y: -10 },
        { x: 40, y: 5 },
      ],
      closed: false,
    },
    {
      ...BASE,
      color: '#38bdf8',
      id: 'blk1',
      type: 'blockref',
      layerId: '0',
      blockName: 'VALVE',
      position: { x: 0, y: 0 },
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
    }
  );

  const vdoc = mapDrawingDocumentToViewer(doc, META);
  const sp = vdoc.entities.find((e) => e.id === 'sp1');
  assert.ok(sp && sp.type === 'polyline');
  assert.ok(sp.points.length > 4, 'Spline should be smoothly interpolated beyond raw control points');

  const c1 = vdoc.entities.find((e) => e.id === 'blk1_0_c1');
  const c2 = vdoc.entities.find((e) => e.id === 'blk1_1_c2');
  assert.equal(c1?.color, '#38bdf8');
  assert.equal(c2?.color, '#ef4444');
});

test('Open-source DWG acknowledgements exist in notices, README, and modals without lucide-react', () => {
  const notices = fs.readFileSync('THIRD_PARTY_NOTICES.md', 'utf8');
  assert.match(notices, /GNU LibreDWG/);
  assert.match(notices, /@mlightcad\/libredwg-web/);
  assert.match(notices, /@mlightcad\/cad-viewer/);
  assert.match(notices, /GPL-3\.0/);

  const readme = fs.readFileSync('README.md', 'utf8');
  assert.match(readme, /THIRD_PARTY_NOTICES\.md/);
  assert.match(readme, /LibreDWG/);

  const modalSrc = fs.readFileSync('src/components/studio/OpenSourceAcknowledgementsModal.tsx', 'utf8');
  assert.doesNotMatch(modalSrc, /lucide-react/);
  assert.match(modalSrc, /GNU LibreDWG/);
});
