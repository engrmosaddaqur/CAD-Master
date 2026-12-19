import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8');

test('Civil3DToolspace matches Autodesk Civil 3D 2027 Prospector, vertical tabs, and edge strips', () => {
  const src = read('src/components/Civil3DToolspace.tsx');
  const requiredNodes = [
    'TOOLSPACE',
    'Active Drawing View',
    'Master View',
    'Points',
    'Point Groups',
    'Surfaces',
    'Alignments',
    'Feature Lines',
    'Sites',
    'Catchments',
    'Channels',
    'Stormwater Controls',
    'Pipe Networks',
    'Pressure Networks',
    'Bridges',
    'Turnouts and Cross...',
    'Corridors',
    'Assemblies',
    'Subassemblies',
    'Intersections',
    'Survey',
    'View Frame Groups',
    'Data Shortcuts []',
    'Ponds',
    'Prospector',
    'Settings',
    'Toolbox',
    'Tool Palettes',
    'Civil Metric Subassemblies',
    'Layer Properties Manager',
    'Properties',
    'QuickCalc',
    'External References',
  ];
  for (const label of requiredNodes) {
    assert.ok(src.includes(label), `Civil3DToolspace should include "${label}"`);
  }
});

test('CadRibbon defines Civil 3D 2027 tab bar and Home ribbon panels', () => {
  const src = read('src/components/CadRibbon.tsx');
  const tabStart = src.indexOf('const CIVIL3D_RIBBON_TABS');
  assert.ok(tabStart > 0, 'CadRibbon should define CIVIL3D_RIBBON_TABS');
  const tabSlice = src.slice(tabStart, tabStart + 600);

  const expectedTabs = [
    "'Home'",
    "'Insert'",
    "'Annotate'",
    "'Modify'",
    "'Analyze'",
    "'View'",
    "'Manage'",
    "'Output'",
    "'Survey'",
    "'Rail'",
    "'Transparent'",
    "'InfraWorks'",
    "'Collaborate'",
    "'Help'",
    "'Add-ins'",
    "'Express Tools'",
    "'Featured Apps'",
  ];
  let prev = -1;
  for (const tab of expectedTabs) {
    const idx = tabSlice.indexOf(tab);
    assert.ok(idx > prev, `Expected ${tab} in CIVIL3D_RIBBON_TABS in screenshot order`);
    prev = idx;
  }

  for (const panelTitle of [
    "title: 'Palettes'",
    "title: 'Explore'",
    "title: 'Create Ground Data'",
    "title: 'Create Design'",
    "title: 'Profile & Section Views'",
    "title: 'Draw'",
    "title: 'Modify'",
    "title: 'Layers'",
    "title: 'Clipboard'",
  ]) {
    assert.ok(src.includes(panelTitle), `Expected Civil 3D Home panel ${panelTitle}`);
  }
});

test('TopChrome civilMenus matches Civil 3D 2027 order with Express left of Help', () => {
  const src = read('src/components/TopChrome.tsx');
  const start = src.indexOf('const civilMenus:');
  assert.ok(start > 0, 'TopChrome should define civilMenus');
  const slice = src.slice(start, src.indexOf('const activeMenus ='));

  const expected = [
    'File:',
    'Edit:',
    'View:',
    'Insert:',
    'General:',
    'Survey:',
    "'Lines/Curves':",
    'Parcels:',
    'Grading:',
    'Alignments:',
    'Profiles:',
    'Corridors:',
    'Sections:',
    'Pipes:',
    'Annotation:',
    'Inquiry:',
    'Window:',
    'Express:',
    'Help:',
  ];
  let prev = -1;
  for (const key of expected) {
    const idx = slice.indexOf(key);
    assert.ok(idx > prev, `Expected ${key} in civilMenus in screenshot order`);
    prev = idx;
  }
});

test('App.tsx mounts left-docked Civil3DToolspace and right-edge strip in 3D World workspace', () => {
  const src = read('src/App.tsx');
  assert.ok(src.includes('<Civil3DToolspace'), 'App.tsx must mount Civil3DToolspace');
  assert.ok(src.includes('<Civil3DRightEdgeStrip'), 'App.tsx must mount Civil3DRightEdgeStrip');
  const tsIdx = src.indexOf('<Civil3DToolspace');
  const vpIdx = src.indexOf('<Viewport3D');
  const rsIdx = src.indexOf('<Civil3DRightEdgeStrip');
  assert.ok(tsIdx > 0 && vpIdx > tsIdx && rsIdx > vpIdx, 'Toolspace left, Viewport3D center, QuickCalc strip right');
  assert.ok(src.includes("visualStyle: '2d_wireframe'") && src.includes("visualStyle3d: 'wireframe_3d'"));
  assert.ok(src.includes("projection3d: 'orthographic'"));
  assert.ok(src.includes("viewRotationDeg: 0"));
  assert.ok(src.includes("setModuleMode(isWorld3d ? '2d' : profile.moduleMode)"));
  assert.ok(src.includes("bootIsWorld3d ? '2d' : bootWorkspaceProfile.moduleMode"));
  assert.ok(src.includes("preset: 'top'"));
  assert.ok(src.includes("changeModuleMode('3d');"));

  const vpSrc = read('src/components/Viewport3D.tsx');
  assert.ok(vpSrc.includes("isWorld3dWorkspace ? 'Top' : 'SW Isometric'"));
  assert.ok(vpSrc.includes("isWorld3dMountRef.current ? 'top' : 'sw_iso'"));
  assert.ok(vpSrc.includes("? '2D Wireframe'"));
  assert.ok(vpSrc.includes("scene.background = new THREE.Color('#212830')"));
  assert.ok(
    !vpSrc.includes("if (prevCivilCountRef.current === 0 && totalCivilCount > 0 && hasCivilData)"),
    'Viewport3D must not hijack Top View back to sw_iso when civil data loads'
  );
});

test('Civil 3D world engineering helpers calculate real volumes, groups, lengths, CSV, pipes, and reports', async () => {
  const { createBlankDwgDocument } = await import('../src/engine/templates');
  const {
    buildSampleCivil3dWorldDocument,
    computeCutFillVolumeReport,
    computePointGroupSummaries,
    computeAlignmentTotalLength,
    exportCogoPointsToCsv,
    appendSingleCogoPoint,
    removeCivilAlignment,
    createQuickPipeRunSolid,
    buildCivil3dReportText,
  } = await import('../src/engine/civil3dWorld');

  const baseDoc = createBlankDwgDocument();
  const sampleDoc = buildSampleCivil3dWorldDocument(baseDoc);
  const cogo = sampleDoc.cogoPoints || [];
  assert.ok(cogo.length >= 10, 'Sample Civil 3D doc should include COGO survey points');

  // Earthwork cut/fill report
  const vol = computeCutFillVolumeReport(cogo, 102.5, 16);
  assert.ok(vol, 'Cut/fill volume report should be computed for sample terrain');
  assert.ok(vol.planArea > 0);
  assert.ok(Math.abs(vol.netVolume - (vol.cutVolume - vol.fillVolume)) < 1e-6);
  assert.ok(Number.isFinite(vol.balancedDatumElev));
  assert.equal(computeCutFillVolumeReport(cogo.slice(0, 2), 100), null);

  // Point groups
  const groups = computePointGroupSummaries(cogo);
  assert.ok(groups.length >= 1);
  assert.equal(groups.reduce((sum, g) => sum + g.count, 0), cogo.length);

  // Alignment total length
  const alns = sampleDoc.civilAlignments || [];
  assert.ok(alns.length >= 1);
  const len = computeAlignmentTotalLength(alns[0]);
  assert.ok(len > 10, `Expected positive alignment length, got ${len}`);

  // CSV export
  const csv = exportCogoPointsToCsv(cogo.slice(0, 2));
  const csvLines = csv.trim().split('\n');
  assert.equal(csvLines[0], 'PointNumber,Easting,Northing,Elevation,Code');
  assert.equal(csvLines.length, 3);

  // Append single COGO point
  const withPt = appendSingleCogoPoint(sampleDoc, {
    easting: 12.5,
    northing: -4.25,
    elevation: 105.75,
    code: 'bm',
  });
  assert.equal((withPt.cogoPoints || []).length, cogo.length + 1);
  const added = withPt.cogoPoints![withPt.cogoPoints!.length - 1];
  assert.equal(added.code, 'BM');
  assert.equal(added.elevation, 105.75);

  // Create quick pipe run solid
  const prevSolids = (withPt.solids3d || []).length;
  const withPipe = createQuickPipeRunSolid(withPt, { name: 'Storm Pipe TEST', radius: 1.1, length: 30 });
  assert.equal((withPipe.solids3d || []).length, prevSolids + 1);
  const addedPipe = withPipe.solids3d![withPipe.solids3d!.length - 1];
  assert.equal(addedPipe.primitiveType, 'cylinder');
  assert.equal(addedPipe.layerId, 'C-STRM-PIPE');
  assert.equal(addedPipe.name, 'Storm Pipe TEST');

  // Remove alignment
  const withoutAln = removeCivilAlignment(withPipe, alns[0].id);
  assert.equal((withoutAln.civilAlignments || []).length, alns.length - 1);

  // Engineering report text
  const report = buildCivil3dReportText(withPipe);
  assert.ok(report.includes('CIVIL 3D / 3D WORLD ENGINEERING REPORT'));
  assert.ok(report.includes('Cut / Fill Earthwork Balance'));
  assert.ok(report.includes('Point Groups'));
  assert.ok(report.includes('Alignments'));

  // Toolspace UI wiring check
  const tsSrc = read('src/components/Civil3DToolspace.tsx');
  for (const label of ['Add Pt', 'Export CSV', 'Earthwork Report', '+ Add Pipe Run', 'Contour Interval']) {
    assert.ok(tsSrc.includes(label), `Civil3DToolspace should wire "${label}"`);
  }
});

