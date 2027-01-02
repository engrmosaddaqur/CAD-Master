import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { SpatialEntityIndex } from '../src/engine/spatialIndex';
import {
  entityInsideBox,
  entityIntersectsBox,
  getEntityBBox,
  hitTestAllEntities,
  hitTestEntities,
  selectEntitiesInBox,
} from '../src/engine/math';
import { resolveSnapPoint } from '../src/engine/snapping';
import {
  applyMatchPropertiesToEntity,
  buildCenterLineEntity,
  buildCenterMarkEntities,
  buildRevisionCloudEntity,
  buildTableEntity,
  generateHatchWorldSegments,
  getTableGridAndTextGeometry,
  runOverkillCleanup,
  tessellatePolylinePoints,
  tessellatePolylineSegments,
} from '../src/engine/drawingTools';
import { generateVectorPdf } from '../src/engine/pdfPrint';
import { exportToSvg, importFromPdf } from '../src/engine/svgExchange';
import { exportToDxf, importFromDxf } from '../src/engine/dxf';
import { resolveCommandInput } from '../src/engine/commands';
import { overwriteLocalFileTarget, saveLocalFileWithPicker } from '../src/engine/localFile';
import { createBlankMetricDocument, DEFAULT_SETTINGS } from '../src/engine/templates';
import type { CadEntity, HatchEntity, LineEntity, PageSetup } from '../src/engine/types';

test('SpatialEntityIndex matches brute-force hit testing, box selection, and OSNAP over 300+ entities', () => {
  const entities: CadEntity[] = [];
  for (let i = 0; i < 320; i++) {
    const col = i % 20;
    const row = Math.floor(i / 20);
    const x = col * 100;
    const y = row * 100;
    entities.push({
      id: `l_${i}`,
      type: 'line',
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      p1: { x, y },
      p2: { x: x + 60, y: y + 40 },
    });
  }

  const index = new SpatialEntityIndex(entities, {}, getEntityBBox);
  const queryPt = { x: 530, y: 420 };
  const direct = hitTestEntities(queryPt, entities, 18, {});
  assert.ok(direct);
  assert.equal(direct.id, 'l_85');

  const multi = hitTestAllEntities({ x: 530, y: 420 }, entities, 20, {});
  assert.ok(multi.some((e) => e.id === 'l_85'));

  const candidates = index.queryPoint(queryPt, 20);
  assert.ok(candidates.some((idx) => entities[idx].id === 'l_85'));

  const box = { minX: 180, minY: 180, maxX: 420, maxY: 420 };
  const windowMatched = selectEntitiesInBox(entities, box, false, {});
  const windowExpected = entities.filter((e) => entityInsideBox(e, box, {}));
  assert.deepEqual(
    windowMatched.map((e) => e.id).sort(),
    windowExpected.map((e) => e.id).sort()
  );

  const crossMatched = selectEntitiesInBox(entities, box, true, {});
  const crossExpected = entities.filter((e) => entityIntersectsBox(e, box, {}));
  assert.deepEqual(
    crossMatched.map((e) => e.id).sort(),
    crossExpected.map((e) => e.id).sort()
  );

  const snap = resolveSnapPoint(
    { x: 501, y: 401 },
    entities,
    {
      ...DEFAULT_SETTINGS,
      osnap: true,
      osnapModes: {
        ...DEFAULT_SETTINGS.osnapModes,
        endpoint: true,
        midpoint: true,
        center: true,
      },
      ortho: false,
      polar: false,
      polarAngle: 45,
      otrack: false,
      gridSpacing: 500,
    },
    18,
    null,
    [],
    {}
  );
  assert.ok(snap);
  assert.equal(Math.round(snap.point.x), 500);
  assert.equal(Math.round(snap.point.y), 400);
});

test('AutoCAD tools: Revision Cloud, Center Mark, Centerline, Table, MatchProp, Overkill & DXF roundtrip', () => {
  const doc = createBlankMetricDocument('ToolsCheck.cadmaster');
  doc.entities = [];

  const cloud = buildRevisionCloudEntity({ x: 0, y: 0 }, { x: 400, y: 300 }, '0', 60);
  assert.equal(cloud.isRevCloud, true);
  assert.equal(cloud.closed, true);
  assert.ok((cloud.bulges?.length || 0) === cloud.points.length);
  const tessPts = tessellatePolylinePoints(cloud.points, cloud.bulges, cloud.closed, 6);
  const tessSegs = tessellatePolylineSegments(cloud.points, cloud.bulges, cloud.closed, 6);
  assert.ok(tessPts.length > cloud.points.length);
  assert.equal(tessSegs.length, tessPts.length);

  const circleMarks = buildCenterMarkEntities(
    {
      id: 'c1',
      type: 'circle',
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      center: { x: 200, y: 200 },
      radius: 100,
    },
    '0'
  );
  assert.equal(circleMarks.length, 2);
  assert.equal(circleMarks[0].linetype, 'Center');
  assert.ok(circleMarks[0].p1.x < 100 && circleMarks[0].p2.x > 300);

  const lineA: LineEntity = {
    id: 'la',
    type: 'line',
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    p1: { x: 0, y: 0 },
    p2: { x: 500, y: 0 },
  };
  const lineB: LineEntity = {
    ...lineA,
    id: 'lb',
    p1: { x: 500, y: 100 }, // reversed orientation handled seamlessly
    p2: { x: 0, y: 100 },
  };
  const cl = buildCenterLineEntity(lineA, lineB, '0');
  assert.equal(cl.linetype, 'Center');
  assert.ok(Math.abs(cl.p1.y - 50) < 1e-6 && Math.abs(cl.p2.y - 50) < 1e-6);

  const tbl = buildTableEntity({ x: 1000, y: 1000 }, 3, 2, 300, 120, 40, '0');
  const tblGeom = getTableGridAndTextGeometry(tbl);
  assert.equal(tblGeom.lines.length, 4 + 3); // 3+1 horizontal + 2+1 vertical
  assert.ok(tblGeom.cellTexts.some((c) => c.text === 'ITEM'));

  const srcEnt: LineEntity = {
    ...lineA,
    id: 'src',
    layerId: 'A-WALL',
    color: '#ef4444',
    linetype: 'Dashed',
    lineweight: 0.5,
    transparency: 35,
  };
  const matched = applyMatchPropertiesToEntity(srcEnt, lineB);
  assert.equal(matched.color, '#ef4444');
  assert.equal(matched.linetype, 'Dashed');
  assert.equal(matched.transparency, 35);

  const dupLine: LineEntity = { ...lineA, id: 'dup_line', p1: { ...lineA.p2 }, p2: { ...lineA.p1 } };
  const lockedDup: LineEntity = { ...lineA, id: 'locked_dup', layerId: 'LOCKED' };
  const lockedDup2: LineEntity = { ...lineA, id: 'locked_dup2', layerId: 'LOCKED' };
  const cleanup = runOverkillCleanup([lineA, dupLine, lockedDup, lockedDup2], 0.05, new Set(['LOCKED']));
  assert.equal(cleanup.removedCount, 1);
  assert.equal(cleanup.cleaned.length, 3);

  doc.entities.push(cloud, tbl, lineA);
  const dxfReport = exportToDxf(doc);
  assert.ok(dxfReport.dxfText?.includes('42\n'));
  const reimported = importFromDxf(dxfReport.dxfText || '');
  assert.ok(reimported.document && reimported.importedEntities >= 3);

  const svg = exportToSvg(doc, { background: 'light' });
  assert.ok(svg.svgText.includes('<svg'));
  assert.ok(svg.svgText.includes('ITEM'));
});

test('Vector PDF plotter renders SOLID/ANSI31 hatches, ExtGState transparency, Wipeout, Table & Layout VP layer filtering', () => {
  const doc = createBlankMetricDocument('PlotCheck.cadmaster');
  doc.layers.push(
    {
      id: 'L_TRANS',
      name: 'Translucent',
      color: '#38bdf8',
      linetype: 'Continuous',
      lineweight: 0.3,
      transparency: 50,
      visible: true,
      frozen: false,
      locked: false,
    },
    {
      id: 'L_HIDE',
      name: 'HiddenInVp',
      color: '#ef4444',
      linetype: 'Dashed',
      lineweight: 0.3,
      transparency: 0,
      visible: true,
      frozen: false,
      locked: false,
    }
  );

  const solidHatch: HatchEntity = {
    id: 'h_solid',
    type: 'hatch',
    layerId: 'L_TRANS',
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    boundary: [
      { x: 0, y: 0 },
      { x: 400, y: 0 },
      { x: 400, y: 400 },
      { x: 0, y: 400 },
    ],
    pattern: 'SOLID',
    scale: 100,
    angle: 0,
  };
  const ansiHatch: HatchEntity = {
    ...solidHatch,
    id: 'h_ansi',
    layerId: '0',
    pattern: 'ANSI31',
    scale: 80,
    angle: 45,
  };
  assert.ok(generateHatchWorldSegments(ansiHatch).length > 2);

  doc.entities = [
    solidHatch,
    ansiHatch,
    {
      id: 'wipe1',
      type: 'polyline',
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      points: [
        { x: 500, y: 0 },
        { x: 700, y: 0 },
        { x: 700, y: 200 },
        { x: 500, y: 200 },
      ],
      closed: true,
      wipeout: true,
    },
    buildTableEntity({ x: 800, y: 400 }, 2, 2, 200, 100, 30, '0'),
    {
      id: 'hidden_line',
      type: 'line',
      layerId: 'L_HIDE',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      p1: { x: 0, y: 600 },
      p2: { x: 1234, y: 600 },
    },
  ];

  // Switch active layout to Paper Space Layout1 and hide L_HIDE inside viewport
  const layout1 = doc.layouts.find((l) => !l.isModel);
  assert.ok(layout1 && layout1.viewports.length > 0);
  doc.activeLayoutId = layout1.id;
  layout1.viewports[0].hiddenLayerIds = ['L_HIDE'];
  layout1.paperEntities = [
    {
      id: 'paper_note',
      type: 'text',
      layerId: '0',
      color: '#0f172a',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      position: { x: 40, y: 40 },
      height: 12,
      text: 'SHEET-NOTE-ONLY',
      rotation: 0,
      align: 'left',
      styleId: 'txt_standard',
    },
  ];

  const setup: PageSetup = {
    paperSize: 'A3',
    orientation: 'landscape',
    plotArea: 'extents',
    scaleMode: 'fit',
    customScale: 1,
    colorMode: 'color',
    useLineweights: true,
  };
  const pdfBytes = generateVectorPdf(doc, setup);
  const pdfText = Buffer.from(pdfBytes).toString('latin1');
  assert.ok(pdfText.includes('/ExtGState <<'));
  assert.ok(pdfText.includes('/GS050'));
  assert.ok(pdfText.includes('f*')); // SOLID hatch even-odd fill
  assert.ok(pdfText.includes('SHEET-NOTE-ONLY'));
  assert.ok(pdfText.includes('ITEM'));
  // Ensure hiddenLayerIds entity dashed segment did NOT emit inside Paper Viewport:
  assert.equal(pdfText.includes('[5 3] 0 d\n'), false);
});

test('PDF vector import decodes ASCIIHex, ASCII85, RunLength filters, dash linetypes, pageNumber & scale', async () => {
  // 1) ASCIIHexDecode stream
  const hexStreamContent = '0 0 m 100 0 l 100 50 l 0 50 l h S\n';
  const hexEncoded = Buffer.from(hexStreamContent, 'latin1').toString('hex') + '>';
  const hexPdf = `%PDF-1.4\n1 0 obj << /Length ${hexEncoded.length} /Filter /ASCIIHexDecode >>\nstream\n${hexEncoded}\nendstream\nendobj\n`;
  const repHex = await importFromPdf(hexPdf, 'hex.pdf', { scale: 2 });
  assert.equal(repHex.importedEntities, 1);
  const hexEnt = repHex.document?.entities[0];
  assert.ok(hexEnt && hexEnt.type === 'polyline');
  assert.equal(hexEnt.points[1].x, 200);

  // 2) ASCII85Decode stream with dash pattern & page selection
  const encodeAscii85 = (bytes: Buffer): string => {
    let out = '';
    for (let i = 0; i < bytes.length; i += 4) {
      const rem = Math.min(4, bytes.length - i);
      const b0 = bytes[i] || 0;
      const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
      const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
      const b3 = i + 3 < bytes.length ? bytes[i + 3] : 0;
      const val = ((b0 << 24) >>> 0) + (b1 << 16) + (b2 << 8) + b3;
      if (rem === 4 && val === 0) {
        out += 'z';
        continue;
      }
      const digits: number[] = [];
      let tmp = val;
      for (let d = 4; d >= 0; d--) {
        digits[d] = tmp % 85;
        tmp = Math.floor(tmp / 85);
      }
      for (let d = 0; d < rem + 1; d++) {
        out += String.fromCharCode(digits[d] + 33);
      }
    }
    return out + '~>';
  };

  const page1Ops = '[5 3] 0 d\n10 10 m 50 10 l S\n';
  const page2Ops = '2.5 w\n20 20 m 80 20 l S\n';
  const a85p1 = encodeAscii85(Buffer.from(page1Ops, 'latin1'));
  // Literal RunLengthDecode for page 2 (run length = page2Ops.length - 1, literal bytes)
  const rlBytes = Buffer.concat([
    Buffer.from([page2Ops.length - 1]),
    Buffer.from(page2Ops, 'latin1'),
    Buffer.from([128]),
  ]);
  const a85p2 = encodeAscii85(rlBytes);

  const multiPdf =
    `%PDF-1.4\n` +
    `1 0 obj << /Length ${a85p1.length} /Filter /ASCII85Decode >>\nstream\n${a85p1}\nendstream\nendobj\n` +
    `2 0 obj << /Length ${a85p2.length} /Filter [/ASCII85Decode /RunLengthDecode] >>\nstream\n${a85p2}\nendstream\nendobj\n`;

  const repP1 = await importFromPdf(multiPdf, 'multi.pdf', { pageNumber: 1 });
  assert.equal(repP1.importedEntities, 1);
  assert.equal(repP1.document?.entities[0].linetype, 'Dashed');

  const repP2 = await importFromPdf(multiPdf, 'multi.pdf', { pageNumber: 2, scale: 3 });
  assert.equal(repP2.importedEntities, 1);
  const p2Ent = repP2.document?.entities[0];
  assert.ok(p2Ent && p2Ent.type === 'line');
  assert.equal(p2Ent.p1.x, 60);
  assert.equal(p2Ent.p2.x, 240);
});

test('Capacitor Android native save & overwrite bridge + clean command aliases & CI workflows', async () => {
  assert.equal(resolveCommandInput('TB')?.id, 'TABLE');
  assert.equal(resolveCommandInput('RC')?.id, 'REVCLOUD');
  assert.equal(resolveCommandInput('WO')?.id, 'WIPEOUT');
  assert.equal(resolveCommandInput('CM')?.id, 'CENTERMARK');
  assert.equal(resolveCommandInput('CL')?.id, 'CENTERLINE');
  assert.equal(resolveCommandInput('MA')?.id, 'MATCHPROP');
  assert.equal(resolveCommandInput('OVERKILL')?.id, 'OVERKILL');
  assert.equal(resolveCommandInput('SCALEREF')?.id, 'CALIBRATE');

  // Verify Capacitor native Android filesystem save + same-file overwrite
  const writes: Array<{ path: string; directory?: string; data: string }> = [];
  const origWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    Capacitor: {
      isNativePlatform: () => true,
      getPlatform: () => 'android',
      Plugins: {
        Filesystem: {
          writeFile: async (opts: { path: string; directory?: string; data: string }) => {
            writes.push(opts);
            return { uri: `file:///Documents/${opts.path}` };
          },
          getUri: async (opts: { path: string }) => ({ uri: `file:///Documents/${opts.path}` }),
        },
        Share: { share: async () => ({}) },
      },
    },
  };

  try {
    const saveRes = await saveLocalFileWithPicker('Plan.dxf', 'dxf', () => ({
      text: '0\nSECTION\n0\nEOF\n',
      mimeType: 'application/dxf',
    }));
    assert.equal(saveRes.status, 'saved');
    if (saveRes.status === 'saved') {
      assert.equal(saveRes.target?.kind, 'capacitor');
      assert.equal(writes[0].path, 'CAD MASTER/Plan.dxf');
      assert.equal(writes[0].directory, 'DOCUMENTS');
      if (saveRes.target) {
        const owRes = await overwriteLocalFileTarget(saveRes.target, {
          text: '0\nSECTION\n2\nHEADER\n0\nEOF\n',
          mimeType: 'application/dxf',
        });
        assert.equal(owRes.ok, true);
        assert.equal(writes.length, 2);
        assert.equal(writes[1].path, 'CAD MASTER/Plan.dxf');
      }
    }
  } finally {
    if (origWindow === undefined) delete (globalThis as { window?: unknown }).window;
    else (globalThis as { window?: unknown }).window = origWindow;
  }

  // Unified workflow handles PR verification, E2E, Android, and Windows without duplicate workflows
  const workflowFiles = fs
    .readdirSync(path.resolve('.github/workflows'))
    .filter((file) => /\.ya?ml$/i.test(file));
  assert.deepEqual(workflowFiles, ['release.yml']);

  const releaseWf = fs.readFileSync(path.resolve('.github/workflows/release.yml'), 'utf8');
  assert.ok(releaseWf.includes('pull_request:'));
  assert.ok(releaseWf.includes('push:'));
  assert.ok(releaseWf.includes('workflow_dispatch:'));
  assert.ok(releaseWf.includes('\n  e2e:\n'));
  assert.ok(releaseWf.includes('\n  build-android:\n'));
  assert.ok(releaseWf.includes('\n  build-windows:\n'));
  assert.ok(releaseWf.includes('npx cap sync android'));
});
