import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { createBlankDwgDocument } from '../src/engine/templates';
import {
  addDimensionalConstraintToDoc,
  addGeometricConstraintToDoc,
  applyParametersAndConstraintsToDoc,
  autoConstrainEntitiesInDoc,
  evaluateParameterExpression,
  upsertDrawingParameter,
} from '../src/engine/parametricEngine';
import {
  buildCogoPointEntities,
  generateHorizontalAlignmentGeometry,
  generateProfileAndEarthwork,
  parseCogoPointsCsv,
} from '../src/engine/civilRailwayTools';
import {
  buildCivilCorridorGroup,
  buildCivilTerrainGroup,
  buildCogoStakesGroup,
  buildSampleCivil3dWorldDocument,
  computeCivilTerrainStats,
  resolveCivil3DSettings,
  sampleTerrainElevationAt,
} from '../src/engine/civil3dWorld';
import { resolveCommandInput } from '../src/engine/commands';
import {
  applyPeditToEntity,
  applySplineditToEntity,
  autoNumberSelectedTexts,
  build2DSolidEntity,
  buildArcAlignedTextEntities,
  buildBlendCurveBetweenEntities,
  buildBreaklinePolyline,
  buildDonutEntity,
  buildPathArrayEntities,
  buildPolarArrayEntities,
  burstBlockReferenceEntities,
  changeSpaceEntities,
  divideEntityBySegments,
  explodeTextEntityToPolylines,
  flattenDocumentEntities,
  generatePublishPackagePdf,
  getVisibleBlockEntitiesForRef,
  measureEntityBySpacing,
} from '../src/engine/advancedDrafting';
import {
  fromFirestoreSafeValue,
  normalizeSharedEmails,
  sanitizeProjectId,
  toFirestoreSafeValue,
} from '../src/engine/firebaseClient';
import type {
  ArcEntity,
  BlockDefinition,
  BlockRefEntity,
  LineEntity,
  PolylineEntity,
  SplineEntity,
  TextEntity,
} from '../src/engine/types';

const baseStyle = {
  layerId: '0',
  color: 'BYLAYER',
  linetype: 'BYLAYER' as const,
  lineweight: -1,
  transparency: 0,
};

test('Parametric expression evaluator and geometric/dimensional constraints', () => {
  const expr = evaluateParameterExpression('2 * width + sqrt(16)', { width: 150 });
  assert.equal(expr.ok, true);
  if (expr.ok) {
    assert.equal(expr.value, 304);
  }

  let doc = createBlankDwgDocument('ParamTest.dwg');
  const l1: LineEntity = {
    ...baseStyle,
    id: 'l1',
    type: 'line',
    p1: { x: 0, y: 0 },
    p2: { x: 100, y: 2 },
  };
  const l2: LineEntity = {
    ...baseStyle,
    id: 'l2',
    type: 'line',
    p1: { x: 0, y: 50 },
    p2: { x: 80, y: 120 },
  };
  doc = { ...doc, entities: [l1, l2] };

  const pRes = upsertDrawingParameter(doc, 'span', '250 + 50');
  assert.equal(pRes.ok, true);
  doc = pRes.doc;

  const dcRes = addDimensionalConstraintToDoc(doc, 'dclinear', 'l1', 'span');
  assert.equal(dcRes.ok, true);
  assert.equal(dcRes.value, 300);
  doc = dcRes.doc;

  const updatedL1 = doc.entities.find((e) => e.id === 'l1') as LineEntity;
  const lenL1 = Math.hypot(updatedL1.p2.x - updatedL1.p1.x, updatedL1.p2.y - updatedL1.p1.y);
  assert.ok(Math.abs(lenL1 - 300) < 0.1);

  const gcRes = addGeometricConstraintToDoc(doc, 'horizontal', ['l1']);
  assert.equal(gcRes.ok, true);
  doc = gcRes.doc;
  const horizL1 = doc.entities.find((e) => e.id === 'l1') as LineEntity;
  assert.equal(horizL1.p1.y, horizL1.p2.y);

  const autoRes = autoConstrainEntitiesInDoc(doc, ['l1']);
  assert.equal(autoRes.ok, true);
  assert.ok(autoRes.addedCount >= 1);

  const solved = applyParametersAndConstraintsToDoc(doc);
  assert.equal(solved.drawingParameters?.[0]?.value, 300);
});

test('Civil & Railway engineering: COGO import, spiral/cant alignment & profile earthwork', () => {
  const csv = [
    '1, 1000.0, 2000.0, 105.5, BM',
    '2, 1100.0, 2150.0, 106.8, CL',
    '3, 1200.0, 2320.0, 104.2, CL',
  ].join('\n');
  const pts = parseCogoPointsCsv(csv, 'PNEZD');
  assert.equal(pts.length, 3);
  assert.equal(pts[0].northing, 1000);
  assert.equal(pts[0].easting, 2000);

  const cogoEnts = buildCogoPointEntities(pts, 2, 1);
  assert.equal(cogoEnts.entities.length, 6);

  const alignRes = generateHorizontalAlignmentGeometry(
    [
      { x: 0, y: 0, radius: 0, spiralLength: 0 },
      { x: 500, y: 0, radius: 300, spiralLength: 40 },
      { x: 900, y: 350, radius: 0, spiralLength: 0 },
    ],
    { name: 'MAINLINE', designSpeedKmh: 160, gaugeMm: 1676, drawRails: true, stationInterval: 100 }
  );
  assert.ok(alignRes.totalLength > 800);
  assert.ok(alignRes.requiredCantMm > 0);
  assert.ok(alignRes.entities.length > 3);
  assert.ok(alignRes.stationRows.length >= 2);

  const profRes = generateProfileAndEarthwork(
    [
      { chainage: 0, existingElev: 102, designElev: 100, roadbedWidth: 8, sideSlopeRatio: 1.5 },
      { chainage: 100, existingElev: 98, designElev: 100, roadbedWidth: 8, sideSlopeRatio: 1.5 },
      { chainage: 200, existingElev: 101, designElev: 100, roadbedWidth: 8, sideSlopeRatio: 1.5 },
    ],
    { x: 0, y: 0 }
  );
  assert.ok(profRes.totalCutVolume > 0);
  assert.ok(profRes.totalFillVolume > 0);
  assert.equal(profRes.rows.length, 3);
  assert.ok(profRes.entities.length > 5);
});

test('Advanced Draw, Modify, Express Tools, Dynamic Blocks & Batch Publish PDF', () => {
  const donut = buildDonutEntity({ x: 10, y: 20 }, 10, 30, baseStyle);
  assert.equal(donut.type, 'polyline');
  assert.equal(donut.closed, true);
  assert.ok((donut.widths?.[0]?.start ?? 0) > 0);

  const solid = build2DSolidEntity(
    [
      { x: 0, y: 0 },
      { x: 50, y: 0 },
      { x: 50, y: 25 },
      { x: 0, y: 25 },
    ],
    baseStyle
  );
  assert.equal(solid.type, 'polyline');
  assert.equal(solid.closed, true);
  assert.equal(solid.filled, true);

  const line: LineEntity = {
    ...baseStyle,
    id: 'ln1',
    type: 'line',
    p1: { x: 0, y: 0 },
    p2: { x: 100, y: 0 },
  };
  assert.equal(divideEntityBySegments(line, 4, baseStyle).length, 3);
  assert.equal(measureEntityBySpacing(line, 25, baseStyle).length, 3);

  const pedited = applyPeditToEntity(line, { kind: 'set_width', width: 4 }) as PolylineEntity;
  assert.equal(pedited.type, 'polyline');
  assert.equal(pedited.widths?.[0]?.start, 4);

  const spline: SplineEntity = {
    ...baseStyle,
    id: 'sp1',
    type: 'spline',
    controlPoints: [
      { x: 0, y: 0 },
      { x: 50, y: 50 },
      { x: 100, y: 0 },
    ],
    closed: false,
  };
  const spRefined = applySplineditToEntity(spline, { kind: 'refine' });
  assert.equal(spRefined.controlPoints.length, 5);
  const spFit = applySplineditToEntity(spRefined, { kind: 'toggle_fit_cv' });
  assert.equal(spFit.useFitPoints, true);

  const pathClones = buildPathArrayEntities([line], spline, 5, true);
  assert.equal(pathClones.length, 4);

  const polarClones = buildPolarArrayEntities([line], { x: 0, y: 0 }, 6, 360, true);
  assert.equal(polarClones.length, 5);

  const line2: LineEntity = { ...baseStyle, id: 'ln2', type: 'line', p1: { x: 150, y: 20 }, p2: { x: 250, y: 20 } };
  const blend = buildBlendCurveBetweenEntities(line, line2, baseStyle);
  assert.ok(blend && blend.type === 'spline');

  const doc = createBlankDwgDocument('PublishTest.dwg');
  const chRes = changeSpaceEntities(doc, new Set([line.id]));
  assert.equal(chRes.movedCount, 0); // line was not added to doc.entities

  const brk = buildBreaklinePolyline({ x: 0, y: 0 }, { x: 100, y: 0 }, 6, baseStyle);
  assert.equal(brk.points.length, 6);

  const arc: ArcEntity = {
    ...baseStyle,
    id: 'arc1',
    type: 'arc',
    center: { x: 0, y: 0 },
    radius: 100,
    startAngle: 0,
    endAngle: Math.PI,
  };
  const arcTxt = buildArcAlignedTextEntities(arc, 'RAIL', 10, 5, baseStyle, 'txt_standard');
  assert.equal(arcTxt.length, 4);

  const txtEnt: TextEntity = {
    ...baseStyle,
    id: 'tx1',
    type: 'text',
    position: { x: 0, y: 0 },
    text: 'AB',
    height: 10,
    rotation: 0,
    align: 'left',
    styleId: 'txt_standard',
  };
  assert.ok(explodeTextEntityToPolylines(txtEnt).length >= 2);

  const numbered = autoNumberSelectedTexts([txtEnt], new Set(['tx1']), {
    start: 10,
    increment: 5,
    placement: 'prefix',
    separator: '-',
    sortBy: 'x',
  });
  assert.equal(numbered.updatedCount, 1);
  assert.equal((numbered.entities[0] as TextEntity).text, '10-AB');

  const elevatedDoc = {
    ...doc,
    entities: [{ ...line, elevation: 150 }],
  };
  const flatRes = flattenDocumentEntities(elevatedDoc);
  assert.equal(flatRes.flattenedCount, 1);
  assert.equal(flatRes.doc.entities[0].elevation, 0);

  const blockDef: BlockDefinition = {
    name: 'DOOR_VIS',
    basePoint: { x: 0, y: 0 },
    visibilityStates: ['OPEN', 'CLOSED'],
    entities: [
      { ...line, layerId: 'VIS_OPEN' },
      { ...line2, layerId: 'VIS_CLOSED' },
    ],
    attributes: [
      {
        tag: 'MARK',
        prompt: 'Door Mark',
        defaultValue: 'D-01',
        position: { x: 10, y: 10 },
        height: 12,
        rotation: 0,
      },
    ],
  };
  const blockRef: BlockRefEntity = {
    ...baseStyle,
    id: 'bref1',
    type: 'blockref',
    blockName: 'DOOR_VIS',
    position: { x: 100, y: 200 },
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    visibilityState: 'CLOSED',
    attributes: { MARK: 'D-99' },
  };
  const visEnts = getVisibleBlockEntitiesForRef(blockDef, blockRef);
  assert.equal(visEnts.length, 1);
  assert.equal(visEnts[0].id, 'ln2');

  const bursted = burstBlockReferenceEntities(blockRef, { DOOR_VIS: blockDef });
  assert.ok(bursted.some((e) => e.type === 'text' && e.text === 'D-99'));

  const pdfBytes = generatePublishPackagePdf(doc, {
    layoutIds: doc.layouts.map((l) => l.id),
    colorMode: 'color',
    includePlotStamp: true,
  });
  const pdfHeader = new TextDecoder().decode(pdfBytes.slice(0, 8));
  assert.ok(pdfHeader.startsWith('%PDF-'));
});

test('Firestore nested-array round-trip encoder and collaborator sanitizers', () => {
  const sample = {
    id: 'doc_1',
    optionalUndef: undefined,
    badNumber: Number.NaN,
    entities: [
      {
        id: 'h1',
        type: 'hatch',
        boundary: [
          { x: 0, y: 0 },
          { x: 10, y: 0 },
          { x: 10, y: 10 },
        ],
        holes: [
          [
            { x: 2, y: 2 },
            { x: 4, y: 2 },
            { x: 4, y: 4 },
          ],
        ],
      },
      {
        id: 't1',
        type: 'table',
        cells: [
          ['Station', 'Cut', 'Fill'],
          ['0+000', '12.5', '0.0'],
        ],
      },
      {
        id: 'ld1',
        type: 'leader',
        branches: [
          [
            { x: 0, y: 0 },
            { x: 5, y: 5 },
          ],
        ],
      },
    ],
  };

  const encoded = toFirestoreSafeValue(sample) as Record<string, unknown>;
  assert.equal('optionalUndef' in encoded, false);
  assert.equal(encoded.badNumber, 0);

  // Ensure no direct nested arrays (Array containing Array) exist anywhere in encoded structure
  const assertNoNestedArray = (node: unknown) => {
    if (Array.isArray(node)) {
      for (const el of node) {
        assert.equal(Array.isArray(el), false, 'Firestore rejects nested arrays');
        assertNoNestedArray(el);
      }
    } else if (node && typeof node === 'object') {
      for (const v of Object.values(node as Record<string, unknown>)) {
        assertNoNestedArray(v);
      }
    }
  };
  assertNoNestedArray(encoded);

  const decoded = fromFirestoreSafeValue<typeof sample>(encoded);
  assert.equal(decoded.entities.length, 3);
  assert.deepEqual((decoded.entities[0] as { holes: unknown }).holes, (sample.entities[0] as { holes: unknown }).holes);
  assert.deepEqual((decoded.entities[1] as { cells: unknown }).cells, (sample.entities[1] as { cells: unknown }).cells);
  assert.deepEqual((decoded.entities[2] as { branches: unknown }).branches, (sample.entities[2] as { branches: unknown }).branches);

  const emails = normalizeSharedEmails(
    [' Info.Mosaddaqur@gmail.com ', 'owner@example.com', 'colleague@rail.org', 'info.mosaddaqur@gmail.com'],
    'OWNER@example.com'
  );
  assert.deepEqual(emails, ['info.mosaddaqur@gmail.com', 'colleague@rail.org']);

  const pid = sanitizeProjectId('Bridge Station (Rev 2).dwg');
  assert.match(pid, /^[a-zA-Z0-9_-]+$/);
});

test('CI/CD GitHub Actions APK/AAB/EXE workflows and Firebase rules exist', () => {
  const root = process.cwd();
  const requiredFiles = [
    '.github/workflows/ci-tests.yml',
    '.github/workflows/android-build.yml',
    '.github/workflows/windows-build.yml',
    '.github/workflows/release.yml',
    'electron-builder.yml',
    'firestore.rules',
    'firebase-blueprint.json',
  ];
  for (const rel of requiredFiles) {
    assert.equal(fs.existsSync(path.join(root, rel)), true, `Missing ${rel}`);
  }

  const androidYml = fs.readFileSync(path.join(root, '.github/workflows/android-build.yml'), 'utf8');
  assert.match(androidYml, /assembleRelease|bundleRelease/);

  const winYml = fs.readFileSync(path.join(root, '.github/workflows/windows-build.yml'), 'utf8');
  assert.match(winYml, /electron-builder --win/);

  const relYml = fs.readFileSync(path.join(root, '.github/workflows/release.yml'), 'utf8');
  assert.match(relYml, /\.github\/workflows\/android-build\.yml/);
  assert.match(relYml, /\.github\/workflows\/windows-build\.yml/);
  const combined = `${relYml}\n${androidYml}\n${winYml}`;
  assert.match(combined, /CAD-Master-Setup\.exe/);
  assert.match(combined, /assembleDebug|assembleRelease/);
});

test('3D World (Civil 3D) TIN Terrain, Railway Corridor, COGO Stakes & Commands', () => {
  assert.equal(resolveCommandInput('3DWORLD')?.id, 'WORKSPACE_WORLD3D');
  assert.equal(resolveCommandInput('CIVIL3D')?.id, 'WORKSPACE_WORLD3D');
  assert.equal(resolveCommandInput('TINSURFACE')?.id, 'TIN_SURFACE');
  assert.equal(resolveCommandInput('CORRIDOR')?.id, 'CORRIDOR_3D');
  assert.equal(resolveCommandInput('CIVIL3DDEMO')?.id, 'SAMPLE_WORLD3D');

  const blank = createBlankDwgDocument('Civil3D_Corridor_Test.dwg');
  const worldDoc = buildSampleCivil3dWorldDocument(blank);

  assert.equal(worldDoc.cogoPoints?.length, 81);
  assert.equal(worldDoc.civilAlignments?.length, 1);
  assert.ok((worldDoc.solids3d?.length ?? 0) >= 3);

  const settings = resolveCivil3DSettings(worldDoc);
  const stats = computeCivilTerrainStats(worldDoc.cogoPoints || []);
  assert.ok(stats);
  assert.equal(stats.pointCount, 81);
  assert.ok(stats.maxElev > stats.minElev);

  const sampled = sampleTerrainElevationAt(worldDoc.cogoPoints || [], 0, 0);
  assert.ok(Number.isFinite(sampled) && sampled >= stats.minElev - 1 && sampled <= stats.maxElev + 1);

  const terrain = buildCivilTerrainGroup(worldDoc.cogoPoints || [], settings);
  assert.ok(terrain);
  assert.equal(terrain.group.name, 'Civil3D_TIN_Surface');
  assert.ok(terrain.group.children.length >= 2);

  const stakes = buildCogoStakesGroup(worldDoc.cogoPoints || [], terrain.baseElev, settings.verticalExaggeration);
  assert.ok(stakes);
  assert.equal(stakes.children.length, 2);

  const corridor = buildCivilCorridorGroup(
    worldDoc.civilAlignments || [],
    worldDoc.cogoPoints || [],
    terrain.baseElev,
    settings
  );
  assert.ok(corridor);
  assert.equal(corridor.name, 'Civil3D_Corridors');
  assert.ok(corridor.children.length >= 3); // ballast embankment + instanced sleepers + rails
});

