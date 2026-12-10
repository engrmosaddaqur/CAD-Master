import test from 'node:test';
import assert from 'node:assert/strict';
import type { DwgDatabase } from '@mlightcad/libredwg-web';
import { mapDwgDatabaseToDocument } from '../src/engine/dwg';
import {
  getCachedBlockDefBBox,
  getCachedEntityBBox,
  getDocumentBBox,
  getEntityBBox,
} from '../src/engine/math';
import { renderCadViewport } from '../src/engine/renderer';
import { SpatialEntityIndex } from '../src/engine/spatialIndex';
import {
  isLargeDrawingDocument,
  listRecentFiles,
  loadRecentFile,
  saveAutoRecoverySnapshot,
  saveRecentFile,
  saveWorkspaceState,
} from '../src/engine/storage';
import { createBlankMetricDocument } from '../src/engine/templates';
import type { BlockDefinition, CadEntity, DrawingDocument } from '../src/engine/types';

test('SpatialEntityIndex sub-grid stays accurate and fast on 12,000 UTM entities with (0,0) outlier and 1e20 sentinel', () => {
  const entities: CadEntity[] = [];
  // (0,0) outlier far from UTM survey zone
  entities.push({
    id: 'origin_outlier',
    type: 'line',
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    p1: { x: 0, y: 0 },
    p2: { x: 10, y: 10 },
  });
  // AutoCAD unassigned 1e20 sentinel entity
  entities.push({
    id: 'sentinel_1e20',
    type: 'line',
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    p1: { x: 1e20, y: 1e20 },
    p2: { x: 1e20 + 10, y: 1e20 + 10 },
  });

  // 12,000 UTM entities tightly clustered around (321453, 2504430)
  for (let i = 0; i < 12000; i++) {
    const col = i % 120;
    const row = Math.floor(i / 120);
    const x = 321453 + col * 5;
    const y = 2504430 + row * 5;
    entities.push({
      id: `utm_${i}`,
      type: 'line',
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      p1: { x, y },
      p2: { x: x + 3, y: y + 3 },
    });
  }

  const index = new SpatialEntityIndex(entities, {}, getCachedEntityBBox);
  assert.ok(index.globalBBox);
  // 1e20 sentinel must be excluded from globalBBox
  assert.ok(index.globalBBox.maxX < 1e9);

  // Querying a tiny 10x10 window inside UTM cluster must return only nearby entities, NOT all 12,000
  const hits = index.queryBBox(321600, 2504550, 321610, 2504560, false);
  assert.ok(hits.length > 0 && hits.length < 40, `Expected < 40 local hits, got ${hits.length}`);

  // Verify exact expected entity (col=30 -> 321603, row=24 -> 2504550) is included
  const targetIdx = 2 + 24 * 120 + 30;
  assert.ok(hits.includes(targetIdx));
});

test('BlockRef getEntityBBox uses cached BlockDefinition bounds and getDocumentBBox ignores 1e20 sentinels', () => {
  const blkEntities: CadEntity[] = [];
  for (let i = 0; i < 40; i++) {
    blkEntities.push({
      id: `b_${i}`,
      type: 'line',
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      p1: { x: i, y: 0 },
      p2: { x: i + 1, y: 10 },
    });
  }
  const blocks: Record<string, BlockDefinition> = {
    SITE_SYMBOL: {
      name: 'SITE_SYMBOL',
      basePoint: { x: 0, y: 0 },
      entities: blkEntities,
    },
  };

  const defBox = getCachedBlockDefBBox(blocks.SITE_SYMBOL, blocks);
  assert.ok(defBox);
  assert.equal(defBox.minX, 0);
  assert.equal(defBox.maxX, 40);
  assert.equal(defBox.minY, 0);
  assert.equal(defBox.maxY, 10);

  // Rotated 90deg CCW and scaled 2x at (100, 200) -> x in [80, 100], y in [200, 280]
  const insertEnt: CadEntity = {
    id: 'ins_1',
    type: 'blockref',
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    blockName: 'SITE_SYMBOL',
    position: { x: 100, y: 200 },
    scaleX: 2,
    scaleY: 2,
    rotation: 90,
  };
  const b = getEntityBBox(insertEnt, blocks);
  assert.ok(Math.abs(b.minX - 80) < 1e-6);
  assert.ok(Math.abs(b.maxX - 100) < 1e-6);
  assert.ok(Math.abs(b.minY - 200) < 1e-6);
  assert.ok(Math.abs(b.maxY - 280) < 1e-6);

  const docBox = getDocumentBBox(
    [
      insertEnt,
      {
        id: 'bad_sentinel',
        type: 'point',
        layerId: '0',
        color: 'BYLAYER',
        linetype: 'BYLAYER',
        lineweight: -1,
        transparency: 0,
        position: { x: 1e20, y: -1e20 },
      },
    ],
    blocks
  );
  assert.ok(docBox);
  assert.ok(Math.abs(docBox.maxX - 100) < 1e-6);
});

test('DWG mapper extracts MESH, ARCALIGNEDTEXT, TOLERANCE, Polyface mesh, and descriptive proxy names', () => {
  const fakeDb = {
    header: { INSUNITS: 6, LTSCALE: 1 },
    tables: {
      LAYER: { entries: [{ name: '0', colorIndex: 7, lineType: 'Continuous' }] },
      BLOCK_RECORD: { entries: [] },
      LTYPE: { entries: [] },
      DIMSTYLE: { entries: [] },
      STYLE: { entries: [] },
    },
    entities: [
      {
        type: 'ARCALIGNEDTEXT',
        layer: '0',
        text: 'CURVE R=500',
        center: { x: 100, y: 200 },
        radius: 50,
        startAngle: 0,
        endAngle: Math.PI / 2,
        textSize: 3.5,
      },
      {
        type: 'TOLERANCE',
        layer: '0',
        insertionPoint: { x: 10, y: 20 },
        text: '{\\Fgdt;j}%%v0.05%%vA',
      },
      {
        type: 'MESH',
        layer: '0',
        vertices: new Float64Array([0, 0, 0, 10, 0, 0, 10, 10, 0, 0, 10, 0]),
        faces: new Uint32Array([4, 0, 1, 2, 3]),
      },
      {
        type: 'POLYLINE2D',
        layer: '0',
        flag: 64,
        vertices: [
          { x: 20, y: 0, flag: 192 },
          { x: 30, y: 0, flag: 192 },
          { x: 30, y: 10, flag: 192 },
          { x: 0, y: 0, flag: 128, polyfaceIndex0: 1, polyfaceIndex1: 2, polyfaceIndex2: 3 },
        ],
      },
      {
        type: 'ACAD_PROXY_ENTITY',
        layer: '0',
        originalDxfName: 'AECC_ALIGNMENT',
      },
    ],
    objects: {},
  } as unknown as DwgDatabase;

  const report = mapDwgDatabaseToDocument(fakeDb, 'Civil_Large.dwg');
  assert.ok(report.document);
  // ARCALIGNEDTEXT (1) + TOLERANCE (1) + MESH (4 edges) + Polyface (1 triangle = 3 edges) = 9
  assert.equal(report.importedEntities, 9);
  assert.equal(report.skippedTypes['ACAD_PROXY_ENTITY:AECC_ALIGNMENT'], 1);
  assert.ok(report.warnings.some((w) => w.includes('ACAD_PROXY_ENTITY:AECC_ALIGNMENT')));
});

test('Storage quota guard keeps existing recent files safe when a large DWG document is active', () => {
  const store = new Map<string, string>();
  const mockLocalStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(k: string) {
      return store.has(k) ? store.get(k)! : null;
    },
    key(i: number) {
      return Array.from(store.keys())[i] ?? null;
    },
    removeItem(k: string) {
      store.delete(k);
    },
    setItem(k: string, v: string) {
      store.set(k, String(v));
    },
  };

  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window: unknown }).window = { localStorage: mockLocalStorage };

  try {
    const smallDoc = createBlankMetricDocument('Small_Saved.dxf');
    smallDoc.entities.push({
      id: 's1',
      type: 'line',
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      p1: { x: 0, y: 0 },
      p2: { x: 100, y: 100 },
    });
    const smallRes = saveRecentFile(smallDoc);
    assert.equal(smallRes.ok, true);
    assert.equal(listRecentFiles().length, 1);

    const largeDoc: DrawingDocument = createBlankMetricDocument('Massive_Highway.dwg');
    for (let i = 0; i < 6500; i++) {
      largeDoc.entities.push({
        id: `big_${i}`,
        type: 'line',
        layerId: '0',
        color: 'BYLAYER',
        linetype: 'BYLAYER',
        lineweight: -1,
        transparency: 0,
        p1: { x: i, y: 0 },
        p2: { x: i + 1, y: 5 },
      });
    }
    assert.equal(isLargeDrawingDocument(largeDoc), true);

    const largeRecent = saveRecentFile(largeDoc);
    assert.equal(largeRecent.ok, false);
    assert.equal(saveAutoRecoverySnapshot(largeDoc), false);
    const wsRes = saveWorkspaceState({
      activeTabId: 't_big',
      tabs: [{ id: 't_big', doc: largeDoc, isDirty: false, camera: { panX: 0, panY: 0, zoom: 1 } }],
      savedAt: new Date().toISOString(),
    });
    assert.equal(wsRes.ok, false);

    // Crucial: Small_Saved.dxf must remain untouched & loadable!
    assert.equal(listRecentFiles().length, 1);
    const reloaded = loadRecentFile('Small_Saved.dxf');
    assert.ok(reloaded);
    assert.equal(reloaded.entities.length, 1);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  }
});

test('Renderer performs spatial frustum culling and handles 1e-7 zoom safely on 15,000-entity drawing', () => {
  const doc = createBlankMetricDocument('Large_Survey.dwg');
  for (let i = 0; i < 15000; i++) {
    const col = i % 150;
    const row = Math.floor(i / 150);
    doc.entities.push({
      id: `l_${i}`,
      type: 'line',
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      p1: { x: col * 1000, y: row * 1000 },
      p2: { x: col * 1000 + 800, y: row * 1000 + 800 },
    });
  }

  let strokeCount = 0;
  const mockCtx = {
    canvas: null,
    save() {},
    restore() {},
    scale() {},
    setTransform() {},
    fillRect() {},
    strokeRect() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    closePath() {},
    arc() {},
    ellipse() {},
    rect() {},
    roundRect() {},
    stroke() {
      strokeCount++;
    },
    fill() {},
    clip() {},
    translate() {},
    rotate() {},
    setLineDash() {},
    fillText() {},
    measureText() {
      return { width: 20 };
    },
    drawImage() {},
    fillStyle: '#000000',
    strokeStyle: '#ffffff',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    miterLimit: 3,
    globalAlpha: 1,
    font: '12px sans-serif',
    textAlign: 'left',
    textBaseline: 'top',
    shadowColor: 'transparent',
    shadowBlur: 0,
  } as unknown as CanvasRenderingContext2D;

  // Zoomed in closely around (0,0)-(3000,3000) -> only ~16 entities visible out of 15,000
  doc.settings.grid = false;
  renderCadViewport(
    mockCtx,
    800,
    600,
    1,
    doc,
    { zoom: 0.25, panX: 0, panY: 600 },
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
  assert.ok(strokeCount > 0 && strokeCount < 100, `Expected culled draw (< 100 strokes), got ${strokeCount}`);

  // Also ensure tiny 1e-7 zoom with grid enabled finishes cleanly with bounded grid lines
  strokeCount = 0;
  doc.settings.grid = true;
  renderCadViewport(
    mockCtx,
    1200,
    800,
    1,
    doc,
    { zoom: 1e-7, panX: 600, panY: 400 },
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
  assert.ok(strokeCount < 1000);
});
