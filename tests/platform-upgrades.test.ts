import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {
  buildBatchSheetManifest,
  generateBatchPlotBookHtml,
} from '../src/engine/batchPlotBook';
import {
  CMD_BINARY_MAGIC,
  CMD_FORMAT_VERSION,
  generateCmdPreviewSvg,
  isCmdBinaryBuffer,
  parseCmdAnyAsync,
  serializeCmdBinaryV2,
  serializeCmdDocument,
} from '../src/engine/cmdFormat';
import {
  runSpatialStatsScan,
  runSyntheticBenchmark,
} from '../src/engine/computeWorker';
import {
  CRS_PRESETS,
  crsToWgs84,
  exportEntitiesToGeoJson,
  importGeoJsonToEntities,
  wgs84ToCrs,
} from '../src/engine/crsProjection';
import {
  applyDocumentDelta,
  computeDocumentDelta,
  DeltaUndoStack,
} from '../src/engine/deltaHistory';
import {
  buildDiffOverlayEntities,
  compareDrawings,
} from '../src/engine/drawingDiff';
import {
  idbDeleteDocument,
  idbDeleteRevision,
  idbGetStorageUsage,
  idbListDocuments,
  idbListRevisions,
  idbLoadDocument,
  idbSaveDocument,
  idbSaveRevision,
} from '../src/engine/indexedDbStorage';
import {
  exportDocumentToLandXml,
  importLandXml,
} from '../src/engine/landXmlExchange';
import {
  DEFAULT_MACROS,
  DEFAULT_SHORTCUTS,
  loadCommandMacros,
  loadCustomShortcuts,
} from '../src/engine/macroShortcuts';
import {
  buildTsScCsStEntity,
  computeClothoidPoint,
  generateClothoidSpiral,
} from '../src/engine/spiralTransitions';
import { createBuildingPlanDocument } from '../src/engine/templates';
import type { LineEntity, RectEntity } from '../src/engine/types';

test('IndexedDB storage fallback saves, lists, versions, reports usage, and deletes cleanly', async () => {
  const doc = createBuildingPlanDocument();
  const key = 'test_platform_doc_1';
  const saved = await idbSaveDocument(key, doc, '<svg />');
  assert.equal(saved.ok, true);
  assert.ok(saved.byteEstimate > 0);
  assert.equal(saved.backend, 'memory-fallback');

  const loaded = await idbLoadDocument(key);
  assert.ok(loaded);
  assert.equal(loaded.entityCount, doc.entities.length);
  assert.equal(loaded.thumbnailSvg, '<svg />');

  const list = await idbListDocuments();
  assert.ok(list.some((item) => item.key === key));

  const rev = await idbSaveRevision(key, 'Rev A Baseline', doc);
  assert.equal(rev.label, 'Rev A Baseline');
  const revs = await idbListRevisions(key);
  assert.ok(revs.some((r) => r.id === rev.id));

  const usage = await idbGetStorageUsage();
  assert.ok(usage.documentCount >= 1);
  assert.ok(usage.revisionCount >= 1);
  assert.ok(usage.estimatedBytes > 0);

  await idbDeleteRevision(rev.id);
  await idbDeleteDocument(key);
  assert.equal(await idbLoadDocument(key), null);
});

test('.cmd v2 supports embedded SVG preview and CMDZ compressed binary round-trip', async () => {
  const doc = createBuildingPlanDocument();
  const rectEntity: RectEntity = {
    id: 'test_rect_v2',
    type: 'rect',
    layerId: doc.activeLayerId,
    color: '#0d9488',
    linetype: 'Continuous',
    lineweight: 0.25,
    transparency: 0,
    p1: { x: 0, y: 0 },
    p2: { x: 1200, y: 800 },
  };
  const enriched = { ...doc, entities: [...doc.entities, rectEntity] };

  const svg = generateCmdPreviewSvg(enriched, 200, 120);
  assert.ok(svg.startsWith('<svg'));
  assert.ok(svg.includes('<rect'));

  const jsonRaw = serializeCmdDocument(enriched, { includeThumbnail: true });
  const parsedJson = await parseCmdAnyAsync(jsonRaw);
  assert.equal(parsedJson.envelope.version, CMD_FORMAT_VERSION);
  assert.equal(parsedJson.checksumValid, true);
  assert.ok(parsedJson.envelope.thumbnailSvg?.startsWith('<svg'));
  assert.equal(parsedJson.wasCompressed, false);

  const bin = await serializeCmdBinaryV2(enriched, { includeThumbnail: true });
  assert.ok(bin.bytes.byteLength > 10);
  if (bin.compressed) {
    assert.equal(isCmdBinaryBuffer(bin.bytes), true);
    const header = new TextDecoder().decode(bin.bytes.slice(0, 4));
    assert.equal(header, CMD_BINARY_MAGIC);
    assert.ok(bin.compressedBytes < bin.rawBytes);
  }
  const parsedBin = await parseCmdAnyAsync(bin.bytes, 'Binary_RoundTrip.cmd');
  assert.equal(parsedBin.checksumValid, true);
  assert.equal(parsedBin.document.metadata.filename, 'Binary_RoundTrip.cmd');
  assert.equal(parsedBin.document.entities.length, enriched.entities.length);
});

test('DeltaUndoStack tracks added, removed, and modified entities without full snapshot duplication', () => {
  const base = createBuildingPlanDocument();
  const extraLine: LineEntity = {
    id: 'delta_added_1',
    type: 'line',
    layerId: base.activeLayerId,
    color: '#10b981',
    linetype: 'Continuous',
    lineweight: 0.25,
    transparency: 0,
    p1: { x: 10, y: 20 },
    p2: { x: 200, y: 200 },
  };
  const step1 = { ...base, entities: [...base.entities, extraLine] };
  const step2 = {
    ...step1,
    entities: step1.entities.map((e) =>
      e.id === 'delta_added_1' ? { ...e, color: '#ef4444' } : e
    ),
  };

  const directDelta = computeDocumentDelta(base, step1, 'add');
  assert.ok(directDelta);
  assert.equal(directDelta.added.length, 1);
  assert.equal(applyDocumentDelta(step1, directDelta, 'undo').entities.length, base.entities.length);

  const stack = new DeltaUndoStack(50);
  assert.equal(stack.record(base, base), false);
  assert.equal(stack.record(base, step1, 'add line'), true);
  assert.equal(stack.record(step1, step2, 'recolor line'), true);
  assert.equal(stack.getStats().undoDepth, 2);

  const undone1 = stack.undo(step2);
  assert.ok(undone1);
  assert.equal(undone1.entities.find((e) => e.id === 'delta_added_1')?.color, '#10b981');

  const undone2 = stack.undo(undone1);
  assert.ok(undone2);
  assert.equal(undone2.entities.length, base.entities.length);

  const redone1 = stack.redo(undone2);
  assert.ok(redone1);
  assert.equal(redone1.entities.length, base.entities.length + 1);
});

test('Background compute scan and 50k benchmark produce valid spatial statistics', () => {
  const doc = createBuildingPlanDocument();
  const dupLine: LineEntity = {
    id: 'dup_line_a',
    type: 'line',
    layerId: doc.activeLayerId,
    color: 'BYLAYER',
    linetype: 'Continuous',
    lineweight: 0.25,
    transparency: 0,
    p1: { x: 0, y: 0 },
    p2: { x: 100, y: 100 },
  };
  const rect: RectEntity = {
    id: 'stats_rect_1',
    type: 'rect',
    layerId: doc.activeLayerId,
    color: 'BYLAYER',
    linetype: 'Continuous',
    lineweight: 0.25,
    transparency: 0,
    p1: { x: -50, y: -25 },
    p2: { x: 300, y: 400 },
  };
  const stats = runSpatialStatsScan([
    ...doc.entities,
    dupLine,
    { ...dupLine, id: 'dup_line_b', p1: { x: 100, y: 100 }, p2: { x: 0, y: 0 } },
    rect,
  ]);
  assert.equal(stats.entityCount, doc.entities.length + 3);
  assert.ok(stats.segmentCount >= 6);
  assert.ok(stats.bbox && stats.bbox.minX <= -50 && stats.bbox.maxY >= 400);
  assert.ok(stats.duplicateLineCount >= 1);

  const bench = runSyntheticBenchmark(50000);
  assert.equal(bench.segments, 50000);
  assert.ok(bench.visibleCount > 0);
  assert.ok(bench.buildMs >= 0 && bench.cullMs >= 0);
});

test('CRS projections round-trip accurately and GeoJSON preserves geometries', () => {
  const zoneCoords: Record<string, { lat: number; lon: number }> = {
    'EPSG:32646': { lat: 23.8103, lon: 90.4125 }, // Dhaka
    'EPSG:32645': { lat: 24.3745, lon: 88.6042 }, // Rajshahi
    'EPSG:3106': { lat: 23.8103, lon: 90.4125 },  // BTM / Dhaka
    'EPSG:3857': { lat: 23.8103, lon: 90.4125 },  // Web Mercator
    'EPSG:32632': { lat: 47.3769, lon: 8.5417 },  // Zurich (UTM 32N)
    'EPSG:32618': { lat: 40.7128, lon: -74.006 }, // New York (UTM 18N)
  };

  for (const preset of CRS_PRESETS) {
    if (preset.id === 'LOCAL') continue;
    const pt = zoneCoords[preset.id];
    const en = wgs84ToCrs(pt.lat, pt.lon, preset.id);
    const back = crsToWgs84(en.easting, en.northing, preset.id);
    assert.ok(Math.abs(back.lat - pt.lat) < 1e-4, `${preset.id} lat round-trip error`);
    assert.ok(Math.abs(back.lon - pt.lon) < 1e-4, `${preset.id} lon round-trip error`);
  }

  const doc = createBuildingPlanDocument();
  const geo = exportEntitiesToGeoJson(doc, 'EPSG:32646');
  const parsedGeo = JSON.parse(geo);
  assert.equal(parsedGeo.type, 'FeatureCollection');
  assert.ok(parsedGeo.features.length > 0);

  const imported = importGeoJsonToEntities(geo, 'GIS-IMPORT', 'EPSG:32646');
  assert.equal(imported.length, parsedGeo.features.length);
  assert.ok(imported.every((e) => e.layerId === 'GIS-IMPORT'));
});

test('Clothoid spiral transitions compute accurate Fresnel points and TS-SC-CS-ST polylines', () => {
  const p0 = computeClothoidPoint(0, 300, 60);
  assert.equal(p0.x, 0);
  assert.equal(p0.y, 0);

  const spiral = generateClothoidSpiral({
    radiusM: 400,
    spiralLengthM: 80,
    designSpeedKmh: 90,
    appliedCantMm: 90,
    turnDirection: 'left',
  });
  assert.equal(spiral.points.length, 49);
  assert.ok(spiral.shiftM > 0);
  assert.equal(spiral.safeCantRamp, true);

  const built = buildTsScCsStEntity({
    radiusM: 300,
    spiralLengthM: 60,
    designSpeedKmh: 80,
    appliedCantMm: 100,
    turnDirection: 'right',
    tangentLeadM: 40,
    arcLengthM: 50,
  });
  assert.equal(built.entity.type, 'polyline');
  assert.ok(built.entity.points.length > 80);
  assert.equal(built.entity.closed, false);
});

test('LandXML 1.2 exports and imports COGO points, alignments, and profiles', () => {
  const base = createBuildingPlanDocument();
  const doc = {
    ...base,
    cogoPoints: [
      { id: 'pt1', pointNumber: 101, easting: 500100.25, northing: 2630200.75, elevation: 12.45, code: 'BM' },
      { id: 'pt2', pointNumber: 102, easting: 500150.0, northing: 2630225.5, elevation: 13.1, code: 'CL' },
    ],
    civilAlignments: [
      {
        id: 'aln1',
        name: 'Main Line 1',
        startChainage: 0,
        stationInterval: 20,
        designSpeedKmh: 100,
        gaugeMm: 1676,
        maxCantMm: 150,
        pis: [
          { x: 0, y: 0, radius: 0, spiralLength: 0 },
          { x: 200, y: 0, radius: 300, spiralLength: 60 },
          { x: 350, y: 120, radius: 0, spiralLength: 0 },
        ],
      },
    ],
    civilProfiles: [
      {
        id: 'prof1',
        name: 'FG-1',
        alignmentId: 'aln1',
        pvis: [
          { id: 'pv1', station: 0, elevation: 10, curveLength: 0 },
          { id: 'pv2', station: 200, elevation: 12.5, curveLength: 40 },
        ],
      },
    ],
  };

  const xml = exportDocumentToLandXml(doc);
  assert.ok(xml.includes('<LandXML'));
  assert.ok(xml.includes('name="101"'));
  assert.ok(xml.includes('<PVI>200.000 12.5000</PVI>'));

  const imported = importLandXml(xml);
  assert.equal(imported.cogoPoints.length, 2);
  assert.equal(imported.cogoPoints[0].pointNumber, 101);
  assert.ok(Math.abs(imported.cogoPoints[0].easting - 500100.25) < 1e-3);
  assert.ok(Math.abs(imported.cogoPoints[0].northing - 2630200.75) < 1e-3);
  assert.equal(imported.alignments.length, 1);
  assert.equal(imported.alignments[0].pis.length, 3);
});

test('Batch Plot Book builds sheet manifest and printable HTML book', () => {
  const doc = createBuildingPlanDocument();
  const manifest = buildBatchSheetManifest(doc, { revision: 'B', projectTitle: 'Station Wing' });
  assert.ok(manifest.length >= 1);
  assert.equal(manifest[0].revision, 'B');
  assert.ok(manifest[0].sheetNumber.startsWith('01 / '));

  const html = generateBatchPlotBookHtml(doc, { revision: 'B', projectTitle: 'Station Wing' });
  assert.ok(html.includes('<!DOCTYPE html>'));
  assert.ok(html.includes('Station Wing'));
  assert.ok(html.includes('<svg'));
});

test('Drawing Diff classifies added/removed/modified entities and builds DIFF-COMPARE overlay', () => {
  const base = createBuildingPlanDocument();
  const kept = base.entities[0];
  const removed = base.entities[1];
  const modifiedAfter = { ...kept, color: '#f97316' };
  const added: LineEntity = {
    id: 'diff_new_entity',
    type: 'line',
    layerId: base.activeLayerId,
    color: '#10b981',
    linetype: 'Continuous',
    lineweight: 0.25,
    transparency: 0,
    p1: { x: 0, y: 0 },
    p2: { x: 50, y: 50 },
  };
  const current = {
    ...base,
    entities: [modifiedAfter, ...base.entities.slice(2), added],
  };

  const report = compareDrawings(base, current);
  assert.equal(report.added.length, 1);
  assert.equal(report.removed.length, 1);
  assert.equal(report.removed[0].id, removed.id);
  assert.equal(report.modified.length, 1);

  const overlay = buildDiffOverlayEntities(report, 'DIFF-COMPARE');
  assert.equal(overlay.length, 3);
  assert.ok(overlay.every((e) => e.layerId === 'DIFF-COMPARE'));
});

test('Shortcut & macro presets load safely without browser window and StudioPlatformHub uses own icons', () => {
  assert.ok(DEFAULT_SHORTCUTS.length >= 8);
  assert.ok(DEFAULT_MACROS.length >= 2);
  assert.deepEqual(loadCustomShortcuts(), DEFAULT_SHORTCUTS);
  assert.deepEqual(loadCommandMacros(), DEFAULT_MACROS);

  const hubSrc = fs.readFileSync('src/components/studio/StudioPlatformHub.tsx', 'utf8');
  assert.equal(hubSrc.includes('lucide-react'), false);
});
