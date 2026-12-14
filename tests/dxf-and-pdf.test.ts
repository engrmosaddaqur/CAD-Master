import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createBuildingPlanDocument,
  createUniversalPresetBlocks,
  installUniversalPresetBlocks,
} from '../src/engine/templates';
import { exportToDxf, importFromDxf, parseNativeDocument, serializeNativeDocument } from '../src/engine/dxf';
import { auditDocumentEntities, purgeUnusedDocumentItems } from '../src/engine/drawingTools';
import { generateMultiLayoutVectorPdf, generateVectorPdf } from '../src/engine/pdfPrint';

test('Native .cadmaster serialization and deserialization preserves full document integrity', () => {
  const doc = createBuildingPlanDocument();
  const json = serializeNativeDocument(doc);
  const parsed = parseNativeDocument(json);
  assert.equal(parsed.entities.length, doc.entities.length);
  assert.equal(parsed.layers.length, doc.layers.length);
  assert.equal(parsed.metadata.filename, 'Building_Plan.cadmaster');
  assert.ok(Object.keys(parsed.blocks).includes('DOOR_900'));
});

test('ASCII DXF export and re-import preserves layers, blocks, and geometry counts', () => {
  const doc = createBuildingPlanDocument();
  const exported = exportToDxf(doc);
  assert.ok(exported.dxfText);
  assert.ok(exported.dxfText.includes('AC1015'));
  assert.ok(exported.dxfText.includes('$EXTMIN'));
  assert.ok(exported.dxfText.includes('$EXTMAX'));
  assert.ok(exported.dxfText.includes('A-WALL'));
  assert.ok(exported.dxfText.includes('DOOR_900'));

  const reimported = importFromDxf(exported.dxfText, 'Building_Plan.dxf');
  assert.ok(reimported.document);
  assert.ok(reimported.importedEntities >= 25);
  assert.ok(reimported.document.layers.some((l) => l.name === 'A-WALL'));
  assert.ok(Object.keys(reimported.document.blocks).includes('DOOR_900'));
});

test('Multi-version DXF export supports AC1032 (2018), AC1009 (R12 POLYLINE/VERTEX), and DWS standardsOnly', () => {
  const doc = createBuildingPlanDocument();

  const dxf2018 = exportToDxf(doc, { acadVer: 'AC1032' });
  assert.ok(dxf2018.dxfText?.includes('$ACADVER\n1\nAC1032'));
  assert.ok(dxf2018.dxfText?.includes('LWPOLYLINE'));

  const dxfR12 = exportToDxf(doc, { acadVer: 'AC1009' });
  assert.ok(dxfR12.dxfText?.includes('$ACADVER\n1\nAC1009'));
  assert.ok(dxfR12.dxfText?.includes('\n0\nPOLYLINE\n'));
  assert.ok(dxfR12.dxfText?.includes('\n0\nVERTEX\n'));
  assert.ok(dxfR12.dxfText?.includes('\n0\nSEQEND\n'));
  assert.equal(dxfR12.dxfText?.includes('\n0\nLWPOLYLINE\n'), false);

  const reimportedR12 = importFromDxf(dxfR12.dxfText!, 'Legacy_R12.dxf');
  assert.ok(reimportedR12.document);
  assert.ok(reimportedR12.importedEntities >= 20);

  const dws = exportToDxf(doc, { acadVer: 'AC1032', standardsOnly: true });
  assert.equal(dws.importedEntities, 0);
  assert.ok(dws.importedLayers >= doc.layers.length);
  assert.ok(dws.dxfText?.includes('A-WALL'));
  assert.equal(dws.dxfText?.includes('\n0\nLINE\n') && !dws.dxfText?.includes('BLOCK'), false);
});

test('DXF export includes polygon and hatch entities cleanly', () => {
  const doc = createBuildingPlanDocument();
  doc.entities.push(
    {
      id: 'poly_test',
      type: 'polygon',
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      center: { x: 1000, y: 1000 },
      radius: 400,
      sides: 6,
      rotation: 0,
      inscribed: true,
    },
    {
      id: 'hatch_test',
      type: 'hatch',
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      boundary: [
        { x: 0, y: 0 },
        { x: 500, y: 0 },
        { x: 500, y: 500 },
        { x: 0, y: 500 },
      ],
      pattern: 'BRICK',
      scale: 150,
      angle: 0,
    }
  );
  const exported = exportToDxf(doc);
  assert.ok(exported.dxfText);
  assert.ok(exported.dxfText.includes('LWPOLYLINE'));
  assert.ok(exported.dxfText.includes('HATCH'));
  const reimported = importFromDxf(exported.dxfText, 'Shapes.dxf');
  assert.ok(reimported.document);
  assert.ok(reimported.document.entities.some((e) => e.type === 'hatch'));
});

test('Vector PDF 1.4 generator produces valid PDF structure with xref and vector paths', () => {
  const doc = createBuildingPlanDocument();
  const pdfBytes = generateVectorPdf(doc, {
    paperSize: 'A3',
    orientation: 'landscape',
    plotArea: 'extents',
    scaleMode: 'fit',
    customScale: 0.02,
    colorMode: 'color',
    useLineweights: true,
  });
  const text = new TextDecoder().decode(pdfBytes);
  assert.ok(text.startsWith('%PDF-1.4\n'));
  assert.ok(text.includes('/Type /Page'));
  assert.ok(text.includes('xref'));
  assert.ok(text.trimEnd().endsWith('%%EOF'));
  assert.ok(pdfBytes.length > 2000);
});

test('PURGE removes unused layers/blocks and AUDIT cleans degenerate geometry and orphan layers', () => {
  const doc = createBuildingPlanDocument();
  doc.layers.push({
    id: 'UNUSED_LAYER',
    name: 'UNUSED_LAYER',
    color: '#999999',
    linetype: 'Continuous',
    lineweight: 0.25,
    transparency: 0,
    visible: true,
    frozen: false,
    locked: false,
  });
  doc.blocks['UNUSED_BLK'] = {
    name: 'UNUSED_BLK',
    basePoint: { x: 0, y: 0 },
    entities: [],
  };

  const purgeRes = purgeUnusedDocumentItems(doc);
  assert.equal(purgeRes.purgedLayers, 1);
  assert.equal(purgeRes.purgedBlocks, 1);
  assert.equal(purgeRes.nextDoc.layers.some((l) => l.id === 'UNUSED_LAYER'), false);
  assert.equal(Boolean(purgeRes.nextDoc.blocks['UNUSED_BLK']), false);
  assert.ok(purgeRes.nextDoc.layers.some((l) => l.id === '0'));
  assert.ok(purgeRes.nextDoc.blocks['DOOR_900']);

  // Inject zero-length line, NaN circle, and orphan layer reference for AUDIT
  purgeRes.nextDoc.entities.push(
    {
      id: 'bad_zero_line',
      type: 'line',
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      p1: { x: 10, y: 10 },
      p2: { x: 10, y: 10 },
    },
    {
      id: 'orphan_line',
      type: 'line',
      layerId: 'MISSING_LAYER',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      p1: { x: 0, y: 0 },
      p2: { x: 100, y: 0 },
    }
  );

  const auditRes = auditDocumentEntities(purgeRes.nextDoc);
  assert.equal(auditRes.removedCount, 1);
  assert.equal(auditRes.fixedCount, 1);
  assert.equal(auditRes.nextDoc.entities.some((e) => e.id === 'bad_zero_line'), false);
  const repaired = auditRes.nextDoc.entities.find((e) => e.id === 'orphan_line');
  assert.ok(repaired && repaired.layerId === '0');
});

test('Universal preset blocks are pre-installed across categories and can be restored cleanly', () => {
  const presets = createUniversalPresetBlocks();
  const names = Object.keys(presets);
  assert.ok(names.length >= 20, 'Expected comprehensive universal preset block library');

  const categories = new Set(Object.values(presets).map((b) => b.category));
  for (const required of ['Architectural', 'Structural', 'Annotation', 'Electrical', 'Mechanical', 'Civil'] as const) {
    assert.ok(categories.has(required), `Expected category ${required} in universal preset blocks`);
  }

  const doc = createBuildingPlanDocument();
  assert.ok(doc.blocks['DOOR_900']?.isUniversalPreset);
  assert.ok(doc.blocks['DETAIL_CALLOUT']?.isUniversalPreset);
  assert.ok(doc.blocks['VALVE_GATE']?.isUniversalPreset);

  delete doc.blocks['WC_TOILET'];
  delete doc.blocks['BENCHMARK_BM'];
  doc.blocks['DOOR_900'] = { ...doc.blocks['DOOR_900'], isUniversalPreset: false, category: undefined };

  const installRes = installUniversalPresetBlocks(doc, false);
  assert.equal(installRes.addedCount, 2);
  assert.equal(installRes.updatedCount, 1);
  assert.ok(installRes.nextDoc.blocks['WC_TOILET']);
  assert.ok(installRes.nextDoc.blocks['BENCHMARK_BM']);
  assert.equal(installRes.nextDoc.blocks['DOOR_900'].isUniversalPreset, true);
  assert.equal(installRes.nextDoc.blocks['DOOR_900'].category, 'Architectural');
});

test('Universal PDF engine supports expanded paper sizes, plot styles, plot stamp, and batch multi-layout PDF', () => {
  const doc = createBuildingPlanDocument();
  const basePaper = doc.layouts.find((l) => !l.isModel)!;
  doc.layouts.push({
    ...basePaper,
    id: 'layout2_test',
    name: 'Layout2',
    paperSize: 'ArchD',
    orientation: 'landscape',
    viewports: basePaper.viewports.map((v) => ({
      ...v,
      id: 'vp_clipped',
      clipPolygon: [
        { x: v.x, y: 297 - v.y },
        { x: v.x + v.width, y: 297 - v.y },
        { x: v.x + v.width, y: 297 - (v.y + v.height) },
        { x: v.x, y: 297 - (v.y + v.height) },
      ],
    })),
  });

  const singleLetter = generateVectorPdf(doc, {
    paperSize: 'Letter',
    orientation: 'portrait',
    plotArea: 'extents',
    scaleMode: 'fit',
    customScale: 0.02,
    colorMode: 'color',
    useLineweights: true,
    plotStyleTable: 'grayscale',
    plotStampOn: true,
    plotUpsideDown: true,
    offsetX: 5,
    offsetY: 5,
    centerPlot: false,
  });
  const singleText = new TextDecoder().decode(singleLetter);
  assert.ok(singleText.includes('/MediaBox [0 0 612'));
  assert.ok(singleText.includes('Letter'));

  const batchPdf = generateMultiLayoutVectorPdf(doc, {
    paperSize: 'A3',
    orientation: 'landscape',
    plotArea: 'layout',
    scaleMode: 'fit',
    customScale: 1,
    colorMode: 'color',
    useLineweights: true,
    batchAllLayouts: true,
    plotStampOn: true,
  });
  const paperCount = doc.layouts.filter((l) => !l.isModel).length;
  const batchText = new TextDecoder().decode(batchPdf);
  assert.ok(batchText.startsWith('%PDF-1.4\n'));
  assert.ok(batchText.includes(`/Count ${paperCount}`));
  assert.ok(batchText.trimEnd().endsWith('%%EOF'));
});
