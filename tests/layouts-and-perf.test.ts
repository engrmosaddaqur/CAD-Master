import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import type { DwgDatabase } from '@mlightcad/libredwg-web';
import { mapDwgDatabaseToDocument } from '../src/engine/dwg';
import {
  findViewportAtPaperWorldPoint,
  getPaperSheetFitCamera,
  getPaperSheetSizeMm,
  getPaperViewportGrips,
  getViewportModelCamera,
  getViewportWorldBounds,
  hitTestPaperViewportBorder,
  resolveColor,
  resolvePaperBackgroundColor,
  resolvePaperSheetColor,
  resolveViewportBackgroundColor,
  resolveViewportDoc,
  updatePaperViewportGrip,
} from '../src/engine/renderer';
import {
  createViewportScaleOption,
  getDocumentViewportScales,
  parseViewportScaleInput,
} from '../src/engine/multiViewport';
import {
  boxMatchesBounds,
  entityInsideBox,
  entityIntersectsBox,
  getCachedEntityBBox,
  getEntitySegments,
  screenToWorld,
  syncAssociativeDimensions,
  worldToScreen,
} from '../src/engine/math';
import { generateVectorPdf } from '../src/engine/pdfPrint';
import { createBuildingPlanDocument } from '../src/engine/templates';
import type { CadEntity, LayoutTab, PaperViewport } from '../src/engine/types';

test('DWG import maps Paper Space VIEWPORTs and paper entities without skipping VIEWPORT', () => {
  const fakeDb = {
    header: { INSUNITS: 4, LTSCALE: 1 },
    tables: {
      LAYER: { entries: [{ name: '0', colorIndex: 7, lineType: 'Continuous' }] },
      BLOCK_RECORD: { entries: [] },
      LTYPE: { entries: [] },
      DIMSTYLE: { entries: [] },
      STYLE: { entries: [] },
    },
    entities: [
      {
        type: 'LINE',
        layer: '0',
        isInPaperSpace: false,
        startPoint: { x: 0, y: 0 },
        endPoint: { x: 2000, y: 0 },
      },
      {
        type: 'LINE',
        layer: '0',
        isInPaperSpace: false,
        startPoint: { x: 2000, y: 0 },
        endPoint: { x: 2000, y: 1500 },
      },
      // Paper Space outer viewport (ID 1) must be skipped just like AutoCAD
      {
        type: 'VIEWPORT',
        layer: '0',
        isInPaperSpace: true,
        viewportId: 1,
        viewportCenter: { x: 210, y: 148.5 },
        width: 420,
        height: 297,
        status: 1,
      },
      // Real Paper Space MVIEW viewport (ID 2)
      {
        type: 'VIEWPORT',
        layer: '0',
        isInPaperSpace: true,
        viewportId: 2,
        viewportCenter: { x: 200, y: 150 },
        width: 300,
        height: 200,
        status: 1,
        displayCenter: { x: 1000, y: 750 },
        viewHeight: 2000,
      },
      // Paper Space border annotation line
      {
        type: 'LINE',
        layer: '0',
        isInPaperSpace: true,
        startPoint: { x: 10, y: 10 },
        endPoint: { x: 400, y: 10 },
      },
    ],
    objects: {},
  } as unknown as DwgDatabase;

  const report = mapDwgDatabaseToDocument(fakeDb, 'Layouts_Check.dwg');
  assert.ok(report.document);
  assert.equal(report.skippedTypes['VIEWPORT'], undefined);

  const paperLay = report.document.layouts.find((l) => !l.isModel);
  assert.ok(paperLay, 'Expected a Paper Space layout to be populated');
  assert.equal(paperLay.viewports.length, 1);
  assert.equal(paperLay.paperEntities?.length, 1);
  assert.ok(Math.abs(paperLay.viewports[0].modelCenter.x - 1000) < 1e-6);
  assert.ok(Math.abs(paperLay.viewports[0].modelCenter.y - 750) < 1e-6);
  assert.ok(paperLay.viewports[0].modelScale > 0);
});

test('Paper Space sheet dimensions, fit camera (+Y up), viewport camera, and 5-grip edits work accurately', () => {
  const layout: LayoutTab = {
    id: 'layout1',
    name: 'Layout1',
    isModel: false,
    paperSize: 'A3',
    orientation: 'landscape',
    showTitleBlock: false,
    titleBlock: {
      projectTitle: 'Proj',
      drawingTitle: 'Sheet',
      drawingNo: 'A-101',
      revision: 'A',
      scaleLabel: '1:50',
      drawnBy: 'Tester',
      checkedBy: '',
      date: '2026-01-01',
    },
    paperEntities: [],
    viewports: [
      {
        id: 'vp1',
        name: 'Viewport 1',
        x: 30,
        y: 25,
        width: 360,
        height: 220,
        modelCenter: { x: 5000, y: 3000 },
        modelScale: 0.02,
        locked: false,
        showBorder: true,
      },
    ],
  };

  const sizeA3 = getPaperSheetSizeMm(layout);
  assert.deepEqual(sizeA3, { width: 420, height: 297 });

  const paperCam = getPaperSheetFitCamera(layout, 1000, 700);
  const bottomOriginScr = worldToScreen({ x: 0, y: 0 }, paperCam);
  const topCornerScr = worldToScreen({ x: 420, y: 297 }, paperCam);
  assert.ok(topCornerScr.y < bottomOriginScr.y, 'Paper Space Y axis points upward like Model Space');
  assert.ok(bottomOriginScr.x > 0 && topCornerScr.x < 1000);

  const vp = layout.viewports[0];
  const vpModelCam = getViewportModelCamera(vp, sizeA3.height, paperCam);
  const modelCenterScr = worldToScreen(vp.modelCenter, vpModelCam);
  const vpPaperCenterScr = worldToScreen(
    { x: vp.x + vp.width / 2, y: sizeA3.height - (vp.y + vp.height / 2) },
    paperCam
  );
  assert.ok(Math.hypot(modelCenterScr.x - vpPaperCenterScr.x, modelCenterScr.y - vpPaperCenterScr.y) < 1e-4);

  const grips = getPaperViewportGrips(vp, sizeA3.height);
  assert.equal(grips.length, 5);

  const movedVp: PaperViewport = updatePaperViewportGrip(vp, 4, { x: 250, y: 160 }, sizeA3.height);
  assert.equal(movedVp.width, vp.width);
  assert.equal(movedVp.height, vp.height);
  assert.ok(Math.abs(movedVp.x + movedVp.width / 2 - 250) < 1e-6);

  const resizedVp = updatePaperViewportGrip(vp, 1, { x: 350, y: 260 }, sizeA3.height);
  assert.ok(Math.abs(resizedVp.x - vp.x) < 1e-6);
  assert.ok(resizedVp.width < vp.width);

  const inside = findViewportAtPaperWorldPoint({ x: 200, y: 150 }, layout, sizeA3.height);
  assert.equal(inside?.id, 'vp1');
  const outside = findViewportAtPaperWorldPoint({ x: 5, y: 5 }, layout, sizeA3.height);
  assert.equal(outside, null);

  const onBorder = hitTestPaperViewportBorder({ x: vp.x, y: 150 }, layout, sizeA3.height, 2);
  assert.equal(onBorder?.id, 'vp1');

  const roundTrip = screenToWorld(bottomOriginScr, paperCam);
  assert.ok(Math.hypot(roundTrip.x, roundTrip.y) < 1e-6);
});

test('Vector PDF export renders active Paper Space layout with clipped viewport and paper entities', () => {
  const doc = createBuildingPlanDocument();
  const lay = doc.layouts.find((l) => !l.isModel);
  assert.ok(lay);
  doc.activeLayoutId = lay.id;
  lay.paperEntities = [
    {
      id: 'ps_note',
      type: 'text',
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      position: { x: 25, y: 270 },
      height: 5,
      text: 'PAPER SPACE SHEET NOTE',
      rotation: 0,
      align: 'left',
      styleId: 'txt_standard',
    },
  ];

  const pdfBytes = generateVectorPdf(doc, {
    paperSize: lay.paperSize,
    orientation: lay.orientation,
    plotArea: 'extents',
    scaleMode: 'fit',
    customScale: 1,
    colorMode: 'color',
    useLineweights: true,
  });
  const pdfText = new TextDecoder().decode(pdfBytes);
  assert.ok(pdfText.startsWith('%PDF-1.4\n'));
  assert.ok(pdfText.includes('re W n'));
  assert.ok(pdfText.includes('PAPER SPACE SHEET NOTE'));
  assert.ok(pdfText.trimEnd().endsWith('%%EOF'));
});

test('Engine segment/bbox WeakMap caches and syncAssociativeDimensions no-op path stay fast on large drawings', () => {
  const entities: CadEntity[] = [];
  for (let i = 0; i < 1500; i++) {
    entities.push({
      id: `l_${i}`,
      type: 'line',
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      p1: { x: i * 10, y: 0 },
      p2: { x: i * 10 + 8, y: 100 },
    });
  }

  // Exact array identity preserved when there are no associative dimensions
  const synced = syncAssociativeDimensions(entities);
  assert.strictEqual(synced, entities);

  const sample = entities[42];
  const segs1 = getEntitySegments(sample);
  const segs2 = getEntitySegments(sample);
  assert.strictEqual(segs1, segs2);

  const box1 = getCachedEntityBBox(sample);
  const box2 = getCachedEntityBBox(sample);
  assert.strictEqual(box1, box2);

  const t0 = performance.now();
  for (const ent of entities) {
    getCachedEntityBBox(ent);
    getEntitySegments(ent);
  }
  const elapsedMs = performance.now() - t0;
  assert.ok(elapsedMs < 500, `Expected cached lookup over 1500 entities under 500ms, took ${elapsedMs.toFixed(1)}ms`);
});

test('AutoCAD Window (Left->Right) vs Crossing (Right->Left) selection works for Model entities and Paper Space viewports', () => {
  const insideLine: CadEntity = {
    id: 'l_inside',
    type: 'line',
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    p1: { x: 20, y: 20 },
    p2: { x: 80, y: 80 },
  };
  const crossingLine: CadEntity = {
    id: 'l_cross',
    type: 'line',
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    p1: { x: 50, y: 50 },
    p2: { x: 180, y: 50 },
  };
  const outsideLine: CadEntity = {
    id: 'l_out',
    type: 'line',
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    p1: { x: 150, y: 150 },
    p2: { x: 220, y: 220 },
  };

  const selBox = { minX: 0, minY: 0, maxX: 100, maxY: 100 };

  // Window (Left -> Right): only completely enclosed entity matches
  assert.equal(entityInsideBox(insideLine, selBox), true);
  assert.equal(entityInsideBox(crossingLine, selBox), false);
  assert.equal(entityInsideBox(outsideLine, selBox), false);

  // Crossing (Right -> Left): enclosed and intersecting entities match
  assert.equal(entityIntersectsBox(insideLine, selBox), true);
  assert.equal(entityIntersectsBox(crossingLine, selBox), true);
  assert.equal(entityIntersectsBox(outsideLine, selBox), false);

  // Paper Space Viewport Window vs Crossing matching (+Y up sheet coordinates)
  const vp: PaperViewport = {
    id: 'vp_test',
    name: 'VP1',
    x: 50,
    y: 50,
    width: 200,
    height: 150,
    modelCenter: { x: 0, y: 0 },
    modelScale: 1,
    locked: false,
    showBorder: true,
  };
  const sheetH = 297;
  // vp world bounds: x in [50, 250], y in [297 - 200, 297 - 50] = [97, 247]
  const vpBounds = getViewportWorldBounds(vp, sheetH);
  assert.deepEqual(vpBounds, { minX: 50, minY: 97, maxX: 250, maxY: 247 });

  const partialBox = { minX: 10, minY: 80, maxX: 120, maxY: 160 };
  const enclosingBox = { minX: 40, minY: 90, maxX: 260, maxY: 260 };

  // Window (isCrossing=false) ignores partially overlapped viewport, selects fully enclosed viewport
  assert.equal(boxMatchesBounds(vpBounds, partialBox, false), false);
  assert.equal(boxMatchesBounds(vpBounds, enclosingBox, false), true);

  // Crossing (isCrossing=true) selects both partial and enclosed viewports
  assert.equal(boxMatchesBounds(vpBounds, partialBox, true), true);
  assert.equal(boxMatchesBounds(vpBounds, enclosingBox, true), true);
});

test('AutoCAD Layout background resolvers, independent viewport overrides, Nxp scale parsing, and polygonal clips work correctly', () => {
  const doc = createBuildingPlanDocument();
  doc.settings.backgroundColor = '#0b1018';
  doc.settings.paperBackgroundColor = '#1e2430';
  doc.settings.paperSheetColor = '#f8fafc';

  assert.equal(resolvePaperBackgroundColor(doc), '#1e2430');
  assert.equal(resolvePaperSheetColor(doc), '#f8fafc');

  const vpA: PaperViewport = {
    id: 'vp_a',
    name: 'Plan 1:100',
    x: 20,
    y: 20,
    width: 160,
    height: 120,
    modelCenter: { x: 1000, y: 1000 },
    modelScale: 0.01,
    annoScaleRatio: 100,
    visualStyle: 'technical_blueprint',
    backgroundColor: '#0c2340',
    locked: false,
    showBorder: true,
    on: true,
  };
  const vpB: PaperViewport = {
    id: 'vp_b',
    name: 'Detail 1:20',
    x: 210,
    y: 20,
    width: 160,
    height: 120,
    modelCenter: { x: 2500, y: 1200 },
    modelScale: 0.05,
    locked: true,
    showBorder: true,
    on: false,
  };

  // Viewport background is always white (#ffffff) regardless of Model Space background or legacy vp override
  assert.equal(resolveViewportBackgroundColor(doc, vpA), '#ffffff');
  const vpDocA = resolveViewportDoc(doc, vpA);
  assert.equal(vpDocA.settings.annoScaleRatio, 100);
  assert.equal(vpDocA.settings.annoScale, '1:100');
  assert.equal(vpDocA.settings.visualStyle, 'technical_blueprint');
  assert.equal(vpDocA.settings.backgroundColor, '#ffffff');

  // vpB also uses always-white viewport background and derives annoScaleRatio from modelScale (1 / 0.05 = 20)
  const vpDocB = resolveViewportDoc(doc, vpB);
  assert.equal(resolveViewportBackgroundColor(doc, vpB), '#ffffff');
  assert.equal(vpDocB.settings.annoScaleRatio, 20);
  assert.equal(vpDocB.settings.annoScale, '1:20');
  assert.equal(vpDocB.settings.backgroundColor, '#ffffff');

  // Objects on white viewport keep their exact own colors (only default white Color 7 flips to dark ink)
  const makeLine = (id: string, color: string): CadEntity => ({
    id,
    type: 'line',
    layerId: '0',
    color,
    linetype: 'Continuous',
    lineweight: 0.25,
    transparency: 0,
    p1: { x: 0, y: 0 },
    p2: { x: 10, y: 0 },
  });
  const layer0 = doc.layers[0];
  assert.equal(resolveColor(makeLine('l_yellow', '#ffff00'), layer0, false, '#38bdf8', true, '2d_wireframe'), '#ffff00');
  assert.equal(resolveColor(makeLine('l_cyan', '#00ffff'), layer0, false, '#38bdf8', true, '2d_wireframe'), '#00ffff');
  assert.equal(resolveColor(makeLine('l_green', '#00ff00'), layer0, false, '#38bdf8', true, '2d_wireframe'), '#00ff00');
  assert.equal(resolveColor(makeLine('l_red', '#ef4444'), layer0, false, '#38bdf8', true, '2d_wireframe'), '#ef4444');
  assert.equal(resolveColor(makeLine('l_white7', '#ffffff'), layer0, false, '#38bdf8', true, '2d_wireframe'), '#111827');

  // parseViewportScaleInput supports AutoCAD XP notation, ratios, fractions, and plain denominators
  assert.ok(Math.abs((parseViewportScaleInput('1/50xp') ?? 0) - 0.02) < 1e-9);
  assert.ok(Math.abs((parseViewportScaleInput('0.02xp') ?? 0) - 0.02) < 1e-9);
  assert.ok(Math.abs((parseViewportScaleInput('1:100') ?? 0) - 0.01) < 1e-9);
  assert.ok(Math.abs((parseViewportScaleInput('2:1') ?? 0) - 2) < 1e-9);
  assert.ok(Math.abs((parseViewportScaleInput('50') ?? 0) - 0.02) < 1e-9);

  // Polygonal clipPolygon hit-testing and grip transformations
  const sheetH = 297;
  // Triangle inside [100..200] x [100..200] in Paper Space (+Y up)
  const polyVp: PaperViewport = {
    id: 'vp_poly',
    name: 'Clipped',
    x: 100,
    y: 97,
    width: 100,
    height: 100,
    modelCenter: { x: 0, y: 0 },
    modelScale: 0.02,
    locked: false,
    showBorder: true,
    clipPolygon: [
      { x: 100, y: 100 },
      { x: 200, y: 100 },
      { x: 150, y: 200 },
    ],
  };
  const polyLayout: LayoutTab = {
    id: 'lay_poly',
    name: 'Poly',
    isModel: false,
    paperSize: 'A3',
    orientation: 'landscape',
    titleBlock: {
      projectTitle: 'P',
      drawingTitle: 'D',
      drawingNo: '1',
      revision: 'A',
      scaleLabel: '1:50',
      drawnBy: 'T',
      checkedBy: '',
      date: '2026-01-01',
    },
    viewports: [polyVp],
  };
  // Point inside bounding box (110, 190) but OUTSIDE the triangle must not hit!
  assert.equal(findViewportAtPaperWorldPoint({ x: 110, y: 190 }, polyLayout, sheetH), null);
  // Point inside triangle (150, 120) must hit!
  assert.equal(findViewportAtPaperWorldPoint({ x: 150, y: 120 }, polyLayout, sheetH)?.id, 'vp_poly');
  // Point near slanted polygon edge (125, 150) must hit border!
  assert.equal(hitTestPaperViewportBorder({ x: 125, y: 150 }, polyLayout, sheetH, 2)?.id, 'vp_poly');

  // Center grip drag translates clipPolygon points identically
  const translatedPolyVp = updatePaperViewportGrip(polyVp, 4, { x: 180, y: 170 }, sheetH);
  assert.ok(translatedPolyVp.clipPolygon && translatedPolyVp.clipPolygon.length === 3);
  assert.ok(Math.abs(translatedPolyVp.clipPolygon[0].x - 130) < 1e-6);
  assert.ok(Math.abs(translatedPolyVp.clipPolygon[0].y - 120) < 1e-6);

  // Corner grip drag scales clipPolygon vertices smoothly
  const resizedPolyVp = updatePaperViewportGrip(polyVp, 1, { x: 150, y: 200 }, sheetH);
  assert.ok(resizedPolyVp.clipPolygon && Math.abs(resizedPolyVp.clipPolygon[1].x - 150) < 1e-6);

  // Vector PDF skips emitting model lines inside vp.on === false viewports
  const lay = doc.layouts.find((l) => !l.isModel);
  assert.ok(lay);
  doc.activeLayoutId = lay.id;
  lay.viewports = [
    {
      ...vpB,
      on: false,
      showBorder: true,
    },
  ];
  const pdfOffBytes = generateVectorPdf(doc, {
    paperSize: lay.paperSize,
    orientation: lay.orientation,
    plotArea: 'extents',
    scaleMode: 'fit',
    customScale: 1,
    colorMode: 'color',
    useLineweights: true,
  });
  const pdfOffText = new TextDecoder().decode(pdfOffBytes);
  // No viewport clipping operator 're W n' emitted when the only viewport has on === false
  assert.equal(pdfOffText.includes('re W n'), false);
});

test('Custom viewport scale helpers, inspector scale configuration dialog, and smooth layout slide animations are wired', () => {
  const defaultScales = getDocumentViewportScales(undefined);
  assert.ok(defaultScales.some((s) => s.label === '1:50' && Math.abs(s.modelScale - 0.02) < 1e-6));

  const customOpt = createViewportScaleOption('1:75 Site', 1, 75);
  assert.ok(customOpt);
  assert.equal(customOpt.label, '1:75 Site');
  assert.equal(customOpt.isCustom, true);
  assert.ok(Math.abs(customOpt.modelScale - 1 / 75) < 1e-9);
  assert.equal(createViewportScaleOption('bad', 0, 50), null);

  const customList = getDocumentViewportScales([...defaultScales, customOpt]);
  assert.ok(customList.some((s) => s.label === '1:75 Site' && s.isCustom));

  const scaleModalSrc = fs.readFileSync(path.resolve('src/components/ViewportScaleModal.tsx'), 'utf8');
  assert.ok(scaleModalSrc.includes('ViewportScaleDropdown'));
  assert.ok(scaleModalSrc.includes('ViewportScaleConfigModal'));
  assert.ok(scaleModalSrc.includes('<UniversalWindow'));

  const rightPanelsSrc = fs.readFileSync(path.resolve('src/components/RightPanels.tsx'), 'utf8');
  assert.ok(rightPanelsSrc.includes('<ViewportScaleDropdown'));
  assert.ok(rightPanelsSrc.includes('<ViewportScaleConfigModal'));
  assert.ok(rightPanelsSrc.includes('#FFFFFF · Always White'));

  const cssSrc = fs.readFileSync(path.resolve('src/index.css'), 'utf8');
  assert.ok(cssSrc.includes('cad-layout-slide-in-right'));
  assert.ok(cssSrc.includes('cad-layout-slide-out-left'));

  const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
  assert.ok(appSrc.includes('slideGhostCanvasRef'));
  assert.ok(appSrc.includes('layoutTabIndicator'));
});


