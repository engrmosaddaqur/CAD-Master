import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createBlankDwgDocument } from '../src/engine/templates';
import {
  TURNOUT_CATALOG,
  calculateCantTabularData,
  computeHorizontalRegression,
  createCantDiagramEntities,
  createCrossoverGeometry,
  createDivertedProfile,
  createPlatformEdgeForAlignment,
  createRailLinesForAlignment,
  createTurnoutGeometry,
  exportPlatformEdgeCsv,
  exportRailLinesCsv,
} from '../src/engine/railDesignTools';

test('CadRibbon implements all 6 Rail panels matching Civil 3D 2027 Rail Ribbon layout', () => {
  const ribbonSrc = fs.readFileSync('src/components/CadRibbon.tsx', 'utf8');
  for (const title of ['Alignment', 'Rail Lines', 'Platform Edge', 'Cant', 'Turnout', 'Content']) {
    assert.ok(ribbonSrc.includes(`title: '${title}'`), `Missing Rail panel "${title}"`);
  }
  for (const label of [
    'Creation Tools',
    'From Objects',
    'Horizontal\\nRegression Analysis',
    'View Tabular\\nEditor',
    'Create Cant\\nView',
    'Create\\nTurnout',
    'Create\\nCrossover',
    'Create Diverted\\nProfile',
    'Draw Turnouts\\nIn Profile View',
    'Turnout\\nCatalog',
    'Subassemblies',
  ]) {
    assert.ok(ribbonSrc.includes(label), `Missing Rail button label "${label}"`);
  }

  const modalSrc = fs.readFileSync('src/components/RailToolsModal.tsx', 'utf8');
  assert.ok(modalSrc.includes('UniversalWindow'));
  assert.ok(!modalSrc.includes('fixed inset-0'));
});

test('Rail Ribbon engineering tools compute regression, rail lines, platform edge, cant, turnouts, and diverted profile', () => {
  let doc = createBlankDwgDocument('Rail Ribbon Test');
  doc = {
    ...doc,
    civilAlignments: [
      {
        id: 'aln_1',
        name: 'Mainline Track 1',
        startChainage: 0,
        stationInterval: 20,
        designSpeedKmh: 120,
        gaugeMm: 1676,
        maxCantMm: 165,
        pis: [
          { x: 0, y: 0, radius: 0, spiralLength: 0 },
          { x: 100, y: 0, radius: 400, spiralLength: 40 },
          { x: 200, y: 60, radius: 0, spiralLength: 0 },
        ],
      },
    ],
  };

  // Regression
  const reg = computeHorizontalRegression(doc, 'aln_1');
  assert.ok(reg.report);
  assert.equal(reg.report.pointCount, 3);
  doc = reg.doc;

  // Rail Lines
  const rails = createRailLinesForAlignment(doc, 'aln_1');
  assert.equal(rails.createdCount, 2);
  doc = rails.doc;
  assert.ok(exportRailLinesCsv(doc, 'aln_1').startsWith('Station,Left_E,Left_N,Right_E,Right_N'));

  // Platform Edge
  const plat = createPlatformEdgeForAlignment(doc, {
    alignmentId: 'aln_1',
    side: 'left',
    offsetM: 1.67,
    startOffsetStaM: 0,
    lengthM: 120,
  });
  assert.equal(plat.createdCount, 2);
  doc = plat.doc;
  assert.ok(exportPlatformEdgeCsv(doc, 'aln_1', 'left', 1.67).includes('LEFT,1.67'));

  // Cant Tabular + Diagram
  const cantRows = calculateCantTabularData(doc, 'aln_1');
  assert.equal(cantRows.length, 1);
  assert.ok(cantRows[0].equilibriumCantMm > 0);
  assert.ok(cantRows[0].appliedCantMm > 0);
  const cantDiag = createCantDiagramEntities(doc, 'aln_1');
  assert.equal(cantDiag.createdCount, 2);
  doc = cantDiag.doc;

  // Turnout Catalog + Turnout + Crossover + Diverted Profile
  assert.ok(TURNOUT_CATALOG.length >= 6);
  const to = createTurnoutGeometry(doc, 'bg_1_12', 'aln_1', 'left');
  assert.equal(to.createdCount, 2);
  doc = to.doc;

  const xo = createCrossoverGeometry(doc, 'bg_1_12', 4.725, 'aln_1');
  assert.equal(xo.createdCount, 3);
  doc = xo.doc;

  const dp = createDivertedProfile(doc, 'aln_1');
  assert.equal(dp.created, true);
  assert.equal(dp.doc.civilProfiles?.length, 1);
});
