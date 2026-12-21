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
    "'View'",
    "'Manage'",
    "'Output'",
    "'Survey'",
    "'Rail'",
    "'InfraWorks'",
    "'Help'",
    "'Express Tools'",
  ];
  let prev = -1;
  for (const tab of expectedTabs) {
    const idx = tabSlice.indexOf(tab);
    assert.ok(idx > prev, `Expected ${tab} in CIVIL3D_RIBBON_TABS in screenshot order`);
    prev = idx;
  }
  const removedTabs = ["'Analyze'", "'Transparent'", "'Collaborate'", "'Add-ins'", "'Featured Apps'"];
  const civilTabsBlock = src.slice(tabStart, src.indexOf('];', tabStart));
  for (const removed of removedTabs) {
    assert.ok(!civilTabsBlock.includes(removed), `Expected ${removed} to be removed from CIVIL3D_RIBBON_TABS`);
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

test('All 7 Civil 3D engineering modules (Objects, Delaunay TIN, Pipe Hydraulics, Profiles/Sections, Assemblies, LandXML/GeoJSON, Inquiry/Panorama) work end-to-end', async () => {
  const { createBlankDwgDocument } = await import('../src/engine/templates');
  const { buildSampleCivil3dWorldDocument } = await import('../src/engine/civil3dWorld');
  const {
    buildDelaunayTin,
    computeCatchmentRunoffLps,
    computeCurveDataTable,
    computeElevationBands,
    computeParcelMetrics,
    computePondStorageCurve,
    computeSlopeAnalysisSummary,
    computeStationOffsetAtPoint,
    computeSurfaceComparisonVolume,
    computeWatershedFlowPaths,
    createDefaultDesignProfile,
    createDefaultPipeNetwork,
    createSampleCatchment,
    createSampleFeatureLine,
    createSampleIntersection,
    createSampleParcel,
    createSamplePond,
    DEFAULT_HIGHWAY_ASSEMBLY,
    DEFAULT_RAILWAY_ASSEMBLY,
    computeAssemblyTotalWidth,
    evaluateVerticalProfileAtStation,
    exportCivilGeoJson,
    exportLandXml,
    generateSampleLineCrossSections,
    generateViewFramesForAlignment,
    importCivilGeoJson,
    importLandXml,
    syncPipeNetworkToSolids,
    validatePipeNetworkHydraulics,
  } = await import('../src/engine/civil3dEngineering');

  let doc = buildSampleCivil3dWorldDocument(createBlankDwgDocument());
  const basePts = (doc.cogoPoints || []).length;
  const baseAlns = (doc.civilAlignments || []).length;
  assert.ok(basePts >= 10 && baseAlns >= 1);

  // #1 Real Civil Objects
  doc = createSampleFeatureLine(doc, 'FL-Ridge');
  doc = createSampleParcel(doc, 'Lot Alpha');
  doc = createSampleCatchment(doc);
  doc = createSamplePond(doc);
  doc = createSampleIntersection(doc);
  assert.equal(doc.civilFeatureLines?.length, 1);
  assert.equal(doc.civilParcels?.length, 1);
  assert.equal(doc.civilCatchments?.length, 1);
  assert.equal(doc.civilPonds?.length, 1);
  assert.equal(doc.civilIntersections?.length, 1);

  const parMetrics = computeParcelMetrics(doc.civilParcels![0].vertices);
  assert.ok(parMetrics.areaSqUnits > 100 && parMetrics.edges.length === 4);
  assert.ok(computeCatchmentRunoffLps(doc.civilCatchments![0]) > 0);
  const pondCurve = computePondStorageCurve(doc.civilPonds![0]);
  assert.ok(pondCurve[pondCurve.length - 1].cumulativeVol > 0);

  // #2 Delaunay TIN, Elevation Bands, Slope, Watershed & EG/FG Comparison
  const tin = buildDelaunayTin(doc.cogoPoints || [], doc.civilFeatureLines || []);
  assert.ok(tin.triangles.length > 0 && tin.breaklineCount === 1);
  assert.equal(computeElevationBands(doc.cogoPoints || [], 5).length, 5);
  const slope = computeSlopeAnalysisSummary(doc.cogoPoints || [], 12);
  assert.ok(slope && slope.maxSlopePct >= slope.meanSlopePct);
  assert.ok(computeWatershedFlowPaths(doc.cogoPoints || [], 4, 8).length > 0);
  const comp = computeSurfaceComparisonVolume(doc.cogoPoints || [], 0.5, 102, 12);
  assert.ok(comp && Math.abs(comp.netVolume - (comp.cutVolume - comp.fillVolume)) < 1e-6);

  // #3 Connected Pipe & Pressure Networks + Manning Hydraulics + 3D Solid Sync
  doc = createDefaultPipeNetwork(doc, 'gravity');
  doc = createDefaultPipeNetwork(doc, 'pressure');
  assert.equal(doc.civilPipeNetworks?.length, 2);
  const checks = validatePipeNetworkHydraulics(doc.civilPipeNetworks![0]);
  assert.equal(checks.length, 2);
  assert.ok(checks[0].length > 1 && Number.isFinite(checks[0].velocityMs));
  const solidsBefore = (doc.solids3d || []).length;
  doc = syncPipeNetworkToSolids(doc, doc.civilPipeNetworks![0].id);
  assert.ok((doc.solids3d || []).length > solidsBefore);

  // #4 Profiles, Parabolic Vertical Curves, Curve Data, Superelevation/Cant & Cross-Sections
  const al = doc.civilAlignments![0];
  const prof = createDefaultDesignProfile(doc, al.id);
  assert.ok(prof && prof.pvis.length === 3);
  const midElev = evaluateVerticalProfileAtStation(prof, prof.pvis[1].station);
  assert.ok(Number.isFinite(midElev));
  const curveRows = computeCurveDataTable(al);
  assert.ok(Array.isArray(curveRows));
  const sections = generateSampleLineCrossSections(doc, al.id, 20, 12);
  assert.ok(sections.length >= 2);
  assert.ok(Number.isFinite(sections[sections.length - 1].cumCutVol));

  // #5 Assemblies
  assert.ok(computeAssemblyTotalWidth(DEFAULT_HIGHWAY_ASSEMBLY) > 10);
  assert.ok(computeAssemblyTotalWidth(DEFAULT_RAILWAY_ASSEMBLY) > 5);

  // #6 LandXML 1.2 & GeoJSON round-trips + View Frames
  const xml = exportLandXml(doc);
  assert.ok(xml.includes('<LandXML') && xml.includes('<CgPoints') && xml.includes('<Surfaces>') && xml.includes('<Alignments'));
  const xmlRes = importLandXml(xml, createBlankDwgDocument());
  assert.equal(xmlRes.importedPoints, basePts);
  assert.ok(xmlRes.importedAlignments >= 1);

  const geoJson = exportCivilGeoJson(doc);
  const gjRes = importCivilGeoJson(geoJson, createBlankDwgDocument());
  assert.ok(gjRes.importedCount >= basePts + 1);

  doc = generateViewFramesForAlignment(doc, al.id, 50, 1000);
  assert.ok((doc.civilViewFrames?.length || 0) >= 1);

  // #7 Station/Offset Inquiry & Panorama Event Log
  const so = computeStationOffsetAtPoint(al, al.pis[0].x + 5, al.pis[0].y + 5);
  assert.ok(so && Number.isFinite(so.station) && Number.isFinite(so.offset));
  assert.ok((doc.civilEventLog?.length || 0) >= 5, 'Civil operations should populate Panorama event log');

  // Verify TopChrome state-aware disabling & Panorama + Studio wiring
  const topSrc = read('src/components/TopChrome.tsx');
  assert.ok(topSrc.includes('disabled: !hasAlignments'), 'TopChrome civilMenus must disable alignment-dependent commands when no alignment exists');
  assert.ok(topSrc.includes('Panorama (Event Viewer)...'), 'TopChrome must expose Panorama Event Viewer');
  assert.ok(topSrc.includes('LandXML'), 'TopChrome must expose LandXML');
  const appSrc = read('src/App.tsx');
  assert.ok(appSrc.includes('<Civil3DStudioModal'), 'App.tsx must mount Civil3DStudioModal');
});

test('Unified Ribbon Schema v1.0, responsive <900px rule, and Rail Design tools work end-to-end', async () => {
  const {
    RIBBON_SCHEMA_V1,
    partitionPanelsForViewport,
    resolveCanonicalRibbonCommand,
  } = await import('../src/engine/ribbonSchema');
  const {
    RAIL_GAUGE_PRESETS,
    applyRailGaugePreset,
    computeRailKinematicEnvelope,
    createAlignmentFromPolylineEntity,
    generateKmPostsForAlignment,
  } = await import('../src/engine/railDesignTools');
  const { createBlankDwgDocument } = await import('../src/engine/templates');
  const { buildSampleCivil3dWorldDocument } = await import('../src/engine/civil3dWorld');

  // Schema integrity
  assert.equal(RIBBON_SCHEMA_V1.schemaVersion, '1.0');
  assert.ok(RIBBON_SCHEMA_V1.workspaces.drafting_annotation.tabs.length >= 6);
  assert.ok(RIBBON_SCHEMA_V1.workspaces.civil3d_rail_highway.tabs.some((t) => t.id === 'tab_rail'));
  assert.equal(resolveCanonicalRibbonCommand('LINE_CREATE')?.command, 'LINE');
  assert.equal(resolveCanonicalRibbonCommand('ALIGN_FROM_LAYOUT')?.command, 'CIVILALIGNMENT');
  assert.equal(resolveCanonicalRibbonCommand('RAIL_CANT_DEFICIENCY')?.studioTab, 'data');

  // Responsive <900px rule collapses Labels/Tables into overflow while keeping core tools visible
  const alignTab = RIBBON_SCHEMA_V1.workspaces.civil3d_rail_highway.tabs.find((t) => t.id === 'tab_alignment')!;
  const desktopPart = partitionPanelsForViewport(alignTab.panels, 1280);
  const mobilePart = partitionPanelsForViewport(alignTab.panels, 720);
  assert.equal(desktopPart.overflowPanels.length, 0);
  assert.ok(mobilePart.overflowPanels.length >= 1 && mobilePart.primaryPanels.length >= 2);

  // Rail presets & kinematic envelope
  assert.equal(RAIL_GAUGE_PRESETS.length, 3);
  let doc = buildSampleCivil3dWorldDocument(createBlankDwgDocument());
  doc = applyRailGaugePreset(doc, 'broad');
  assert.equal(doc.civilAlignments![0].gaugeMm, 1676);
  const env = computeRailKinematicEnvelope(1676, 120, 400, 165);
  assert.ok(env.equilibriumCantMm > 0 && env.minClearanceWidthM > 3);

  // KM Post generation onto C-RAIL-KM layer
  const entsBefore = doc.entities.length;
  const kmRes = generateKmPostsForAlignment(doc, undefined, 20);
  assert.ok(kmRes.createdCount >= 2);
  assert.ok(kmRes.doc.entities.length > entsBefore);
  assert.ok(kmRes.doc.layers.some((l) => l.id === 'C-RAIL-KM'));

  // Contextual Polyline -> Alignment
  const plineDoc = {
    ...kmRes.doc,
    entities: [
      ...kmRes.doc.entities,
      {
        id: 'pl-ctx-1',
        type: 'polyline' as const,
        layerId: '0',
        color: 'BYLAYER',
        linetype: 'Continuous' as const,
        lineweight: 0.25,
        transparency: 0,
        closed: false,
        points: [
          { x: 0, y: 0 },
          { x: 40, y: 10 },
          { x: 80, y: -15 },
        ],
      },
    ],
  };
  const conv = createAlignmentFromPolylineEntity(plineDoc, 'pl-ctx-1');
  assert.ok(conv.alignment && conv.alignment.pis.length === 3);
  assert.equal(conv.doc.civilAlignments!.length, kmRes.doc.civilAlignments!.length + 1);

  // Verify dedicated CadRibbon Civil 3D tabs exist
  const ribSrc = read('src/components/CadRibbon.tsx');
  for (const label of ["'Alignment'", "'Rail Lines'", "'Platform Edge'", "'Cant'", "'Turnout'", "'Content'", "'Surfaces & Earthwork'", "'Ground Data'", "'Civil Objects'"]) {
    assert.ok(ribSrc.includes(label), `CadRibbon should include dedicated panel ${label}`);
  }
});



