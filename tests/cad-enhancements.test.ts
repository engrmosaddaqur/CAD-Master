import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import {
  layoutShxGlyphRuns,
  parseShxFont,
  registerShxFont,
} from '../src/engine/shxFont';
import { parseBinaryPlotStyleBuffer } from '../src/engine/dwgNativeSupport';
import { generateVectorPdf } from '../src/engine/pdfPrint';
import { importFromSvg } from '../src/engine/svgExchange';
import {
  makeFavoriteId,
  toggleOpenDialogFavorite,
  type OpenDialogFavorite,
} from '../src/engine/openFileBrowser';
import {
  detectRevisionConflict,
  enqueueSyncJob,
  flushSyncQueue,
  listPendingSyncJobs,
  removeSyncJob,
} from '../src/engine/syncQueue';
import { createBlankMetricDocument } from '../src/engine/templates';

function buildMinimalUnifont(): ArrayBuffer {
  const header = 'AutoCAD-86 unifont 1.0\r\n';
  const headerBytes = Array.from(header, (ch) => ch.charCodeAt(0));
  headerBytes.push(0x1a);
  const info = [0x54, 0x00, 6, 2, 0]; // "T\0", above=6, below=2, modes=0

  const glyphA = [0x01, 0x64, 0x40, 0x6c, 0x02, 0x08, 2, 0, 0x00];
  const glyphB = [0x01, 0x64, 0x40, 0x3c, 0x48, 0x40, 0x3c, 0x48, 0x02, 0x08, 6, 0, 0x00];
  const records = [
    { code: 65, bytes: glyphA },
    { code: 66, bytes: glyphB },
  ];

  const body: number[] = [];
  for (const r of records) {
    body.push(r.code & 0xff, (r.code >> 8) & 0xff, r.bytes.length & 0xff, (r.bytes.length >> 8) & 0xff);
    body.push(...r.bytes);
  }

  const buf = new ArrayBuffer(headerBytes.length + 6 + info.length + body.length);
  const u8 = new Uint8Array(buf);
  const view = new DataView(buf);
  let p = 0;
  u8.set(headerBytes, p);
  p += headerBytes.length;
  view.setUint32(p, records.length, true);
  p += 4;
  view.setUint16(p, info.length, true);
  p += 2;
  u8.set(info, p);
  p += info.length;
  u8.set(body, p);
  return buf;
}

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

test('layoutShxGlyphRuns mixes SHX vector runs with fallback characters', () => {
  const font = parseShxFont(buildMinimalUnifont(), 'MIXEDTEST.SHX');
  registerShxFont(font);

  const res = layoutShxGlyphRuns(font, 'A°B', 10, 1, 0);
  assert.equal(res.shxGlyphCount, 2);
  assert.equal(res.missingCount, 1);
  assert.equal(res.runs.length, 3);
  assert.equal(res.runs[0].kind, 'shx');
  assert.equal(res.runs[1].kind, 'fallback');
  if (res.runs[1].kind === 'fallback') {
    assert.equal(res.runs[1].text, '°');
  }
  assert.equal(res.runs[2].kind, 'shx');
  assert.ok(res.width > 10);
});

test('generateVectorPdf emits mixed SHX strokes + fallback glyph and honors justify/mirror', () => {
  const font = parseShxFont(buildMinimalUnifont(), 'PDFMIX.SHX');
  registerShxFont(font);

  const doc = createBlankMetricDocument();
  doc.textStyles = [
    {
      id: 'st_mix',
      name: 'MIX_SHX',
      fontFamily: 'CAD_SHX_PDFMIX',
      fontName: 'PDFMIX.SHX',
      isShx: true,
      height: 10,
      widthFactor: 1,
      obliqueAngle: 0,
      backwards: false,
      upsideDown: false,
    },
  ];
  doc.entities = [
    {
      id: 't_mixed',
      type: 'text',
      layerId: '0',
      color: '#000000',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      position: { x: 20, y: 20 },
      height: 10,
      text: 'A°B',
      rotation: 0,
      align: 'left',
      styleId: 'st_mix',
    },
    {
      id: 't_mc',
      type: 'text',
      layerId: '0',
      color: '#000000',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      position: { x: 50, y: 20 },
      height: 10,
      text: 'CENTERED',
      rotation: 0,
      align: 'left',
      justify: 'MC',
      styleId: 'txt_standard',
    },
    {
      id: 't_br_mirror',
      type: 'text',
      layerId: '0',
      color: '#000000',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      position: { x: 80, y: 40 },
      height: 10,
      text: 'MIRROR',
      rotation: 0,
      align: 'left',
      justify: 'BR',
      backwards: true,
      styleId: 'txt_standard',
    },
  ];

  const pdfBytes = generateVectorPdf(doc, {
    paperSize: 'A3',
    orientation: 'landscape',
    plotArea: 'extents',
    scaleMode: 'fit',
    customScale: 1,
    colorMode: 'color',
    useLineweights: true,
    centerPlot: true,
  });
  const pdfText = new TextDecoder('latin1').decode(pdfBytes);

  // Mixed line produces SHX vector strokes AND fallback text run
  assert.ok(pdfText.includes('1 J 1 j'), 'mixed SHX line emits vector stroke block');
  assert.ok(pdfText.includes('Tj ET'), 'missing symbol falls back to PDF text operator');
  assert.ok(!pdfText.includes('(A°B) Tj'), 'covered SHX glyphs must not be drawn as plain full-line Tj');

  // Backwards flag emits negative X scale in PDF text matrix
  assert.ok(pdfText.includes('-1.0000 0.0000'), 'backwards text emits negative X scale matrix');

  // Extract Tm X coordinates for MC vs left-aligned baseline check
  const mcMatch = pdfText.match(/1\.0000 0\.0000 -?0\.0000 1\.0000 ([\d.-]+) ([\d.-]+) Tm \(CENTERED\) Tj/);
  assert.ok(mcMatch, 'centered text emits standard Tm');
  const mirrorMatch = pdfText.match(/-1\.0000 0\.0000 -?0\.0000 1\.0000 ([\d.-]+) ([\d.-]+) Tm \(MIRROR\) Tj/);
  assert.ok(mirrorMatch, 'backwards BR text emits mirrored Tm');
});

test('parseBinaryPlotStyleBuffer parses zlib-compressed PIAFILEVERSION CTB and JSON fallback', async () => {
  const ctbPayload = `description="Test CTB"
aci_table_available=TRUE
plot_style{
  0{
    name="Color_1"
    custom_color=16711680
    lineweight=9
    screening=85
  }
  1{
    name="Color_2"
    color_policy=1
    lineweight=14
    screening=100
  }
}`;
  const compressed = zlib.deflateSync(Buffer.from(ctbPayload, 'utf8'));
  const header = Buffer.alloc(60, 0x20);
  Buffer.from('PIAFILEVERSION_2.0,CTBVER1,compress\r\n').copy(header, 0);
  const full = Buffer.concat([header, compressed]);
  const arrBuf = full.buffer.slice(full.byteOffset, full.byteOffset + full.byteLength);

  const parsed = await parseBinaryPlotStyleBuffer(arrBuf, 'acad_test.ctb');
  assert.equal(parsed.binary, true);
  assert.equal(parsed.pens['1']?.color, '#ff0000');
  assert.equal(parsed.pens['1']?.lineweight, 0.25); // index 9 -> lwTable[8] = 0.25
  assert.equal(parsed.pens['1']?.screening, 85);
  assert.equal(parsed.pens['2']?.color, '#000000');
  assert.equal(parsed.pens['2']?.lineweight, 0.5); // index 14 -> lwTable[13] = 0.5

  const jsonBuf = Buffer.from(
    JSON.stringify({ name: 'plain.ctb', pens: { '7': { color: '#000000', lineweight: 0.35 } } }),
    'utf8'
  );
  const jsonParsed = await parseBinaryPlotStyleBuffer(
    jsonBuf.buffer.slice(jsonBuf.byteOffset, jsonBuf.byteOffset + jsonBuf.byteLength),
    'plain.ctb'
  );
  assert.equal(jsonParsed.binary, false);
  assert.equal(jsonParsed.pens['7']?.lineweight, 0.35);
});

test('importFromSvg supports smooth cubic (S), smooth quadratic (T), and elliptical arc (A) path commands', () => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
    <path d="M 10 50 C 20 10 40 10 50 50 S 80 90 90 50" fill="none" stroke="#ff0000" />
    <path d="M 10 120 Q 30 90 50 120 T 90 120" fill="none" stroke="#00ff00" />
    <path d="M 110 100 A 30 15 0 0 1 170 100" fill="none" stroke="#0000ff" />
  </svg>`;

  const report = importFromSvg(svg, 'curves.svg');
  assert.ok(report.document, 'importFromSvg returns a DrawingDocument');
  const polylines = report.document.entities.filter((e) => e.type === 'polyline');
  assert.equal(polylines.length, 3, 'all 3 SVG paths import as polylines');
  for (const pl of polylines) {
    if (pl.type === 'polyline') {
      assert.ok(pl.points.length >= 8, 'curved commands tessellate into multi-vertex polylines');
    }
  }

  // Verify the elliptical arc spans from ~110 to ~170 horizontally
  const arc = polylines[2];
  if (arc.type === 'polyline') {
    const xs = arc.points.map((p) => p.x);
    assert.ok(Math.min(...xs) <= 111 && Math.max(...xs) >= 169);
  }
});

test('openFileBrowser favorites toggle and create deterministic IDs', () => {
  const id = makeFavoriteId('local_root', ['Projects', '2026']);
  assert.equal(id, 'local_root::Projects/2026');

  let favs: OpenDialogFavorite[] = [];
  favs = toggleOpenDialogFavorite(favs, 'local_root', ['Projects', '2026'], '2026');
  assert.equal(favs.length, 1);
  assert.equal(favs[0].id, id);

  favs = toggleOpenDialogFavorite(favs, 'templates', [], 'Templates');
  assert.equal(favs.length, 2);
  assert.equal(favs[0].label, 'Templates');

  // Toggle off removes existing entry
  favs = toggleOpenDialogFavorite(favs, 'local_root', ['Projects', '2026'], '2026');
  assert.equal(favs.length, 1);
  assert.equal(favs[0].location, 'templates');
});

test('syncQueue coalesces offline jobs, detects revision conflicts, and flushes clean jobs', async () => {
  const storage = createMemoryStorage();

  enqueueSyncJob({ docKey: 'doc_a', filename: 'PlanA.dwg', baseRevision: 3, localRevision: 4 }, storage);
  enqueueSyncJob({ docKey: 'doc_a', filename: 'PlanA.dwg', baseRevision: 3, localRevision: 6 }, storage);
  enqueueSyncJob({ docKey: 'doc_b', filename: 'PlanB.dwg', baseRevision: 2, localRevision: 3 }, storage);

  const pending = listPendingSyncJobs(storage);
  assert.equal(pending.length, 2, 'duplicate docKey jobs coalesce');
  assert.equal(pending.find((j) => j.docKey === 'doc_a')?.localRevision, 6);

  assert.equal(detectRevisionConflict(pending[0], 3).hasConflict, false);
  assert.equal(detectRevisionConflict(pending[0], 5).hasConflict, true);

  const uploaded: string[] = [];
  const res = await flushSyncQueue(
    async (job) => {
      uploaded.push(job.docKey);
      return { ok: true, remoteRevision: job.localRevision };
    },
    async (docKey) => (docKey === 'doc_b' ? 5 : 3), // doc_b moved ahead on remote
    storage
  );

  assert.deepEqual(res.synced, ['doc_a']);
  assert.deepEqual(uploaded, ['doc_a']);
  assert.equal(res.conflicts.length, 1);
  assert.equal(res.conflicts[0].docKey, 'doc_b');
  assert.equal(res.failed.length, 0);

  const after = listPendingSyncJobs(storage);
  assert.equal(after.length, 1);
  assert.equal(after[0].docKey, 'doc_b');

  removeSyncJob('doc_b', storage);
  assert.equal(listPendingSyncJobs(storage).length, 0);
});

test('DeltaUndoStack records compact patches and undoes/redoes entity edits accurately', async () => {
  const { DeltaUndoStack } = await import('../src/engine/deltaHistory');
  const stack = new DeltaUndoStack(50);
  const base = createBlankMetricDocument();
  const line1 = {
    id: 'l_1',
    type: 'line' as const,
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'BYLAYER' as const,
    lineweight: -1,
    transparency: 0,
    p1: { x: 0, y: 0 },
    p2: { x: 100, y: 0 },
  };
  const step1 = { ...base, entities: [line1] };
  assert.equal(stack.record(base, step1, 'add line'), true);

  const step2 = { ...step1, entities: [{ ...line1, p2: { x: 250, y: 0 } }] };
  assert.equal(stack.record(step1, step2, 'stretch line'), true);
  assert.equal(stack.getStats().undoDepth, 2);

  const undone1 = stack.undo(step2);
  assert.ok(undone1);
  assert.equal((undone1.entities[0] as typeof line1).p2.x, 100);

  const undone2 = stack.undo(undone1);
  assert.ok(undone2);
  assert.equal(undone2.entities.length, 0);

  const redone = stack.redo(undone2);
  assert.ok(redone);
  assert.equal(redone.entities.length, 1);
  assert.equal((redone.entities[0] as typeof line1).p2.x, 100);
});

test('drawGeometricConstraintGlyphs renders badges for active constraints', async () => {
  const { drawGeometricConstraintGlyphs } = await import('../src/engine/renderer');
  const doc = createBlankMetricDocument();
  doc.entities = [
    {
      id: 'ln_h',
      type: 'line',
      layerId: '0',
      color: '#ffffff',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      p1: { x: 10, y: 10 },
      p2: { x: 80, y: 10 },
    },
  ];
  doc.geometricConstraints = [
    { id: 'gc_1', type: 'horizontal', entityIds: ['ln_h'], active: true },
    { id: 'gc_2', type: 'fix', entityIds: ['ln_h'], active: true },
  ];

  const drawnTexts: string[] = [];
  const mockCtx = {
    save() {},
    restore() {},
    beginPath() {},
    roundRect() {},
    fill() {},
    stroke() {},
    fillText(txt: string) {
      drawnTexts.push(txt);
    },
    font: '',
    textAlign: '',
    textBaseline: '',
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
  } as unknown as CanvasRenderingContext2D;

  drawGeometricConstraintGlyphs(
    mockCtx,
    doc,
    { panX: 0, panY: 200, zoom: 1 },
    800,
    600,
    false
  );
  assert.deepEqual(drawnTexts, ['H', 'FIX']);
});

test('Global plot style library and custom font alias register/remove work cleanly', async () => {
  const {
    deleteGlobalPlotStylePreset,
    loadGlobalPlotStyleLibrary,
    registerCustomFontAlias,
    removeCustomFontAlias,
    resolveCadFontFamily,
    saveGlobalPlotStylePreset,
  } = await import('../src/engine/dwgNativeSupport');

  const storage = createMemoryStorage();
  saveGlobalPlotStylePreset('Office_Monochrome.ctb', { '1': { color: '#000000', lineweight: 0.35, screening: 100 } }, storage);
  const loaded = loadGlobalPlotStyleLibrary(storage);
  assert.equal(loaded['Office_Monochrome.ctb']?.['1']?.lineweight, 0.35);

  deleteGlobalPlotStylePreset('Office_Monochrome.ctb', storage);
  assert.equal(loadGlobalPlotStyleLibrary(storage)['Office_Monochrome.ctb'], undefined);

  registerCustomFontAlias('MyLegacy.shx', 'JetBrains Mono');
  assert.equal(resolveCadFontFamily('MyLegacy.shx').fontFamily, 'JetBrains Mono');
  removeCustomFontAlias('MyLegacy.shx');
  assert.notEqual(resolveCadFontFamily('MyLegacy.shx').fontFamily, 'JetBrains Mono');
});

test('triangulateSimplePolygon triangulates convex and concave polygons accurately', async () => {
  const { triangulateSimplePolygon } = await import('../src/engine/webgl2Renderer');

  const quad = [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 10 },
    { x: 0, y: 10 },
  ];
  assert.equal(triangulateSimplePolygon(quad).length, 6); // 2 triangles

  const lShape = [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 4 },
    { x: 4, y: 4 },
    { x: 4, y: 10 },
    { x: 0, y: 10 },
  ];
  const tris = triangulateSimplePolygon(lShape);
  assert.equal(tris.length, 12); // (6 - 2) * 3 = 12 indices -> 4 triangles
});

test('chunkDrawingEntities and reassembleDrawingChunks round-trip large entity lists in order', async () => {
  const { chunkDrawingEntities, reassembleDrawingChunks } = await import('../src/engine/firebaseClient');

  assert.deepEqual(chunkDrawingEntities([]), []);

  const entities = Array.from({ length: 8 }, (_, idx) => ({
    id: `ln_${idx}`,
    type: 'line' as const,
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'BYLAYER' as const,
    lineweight: -1,
    transparency: 0,
    p1: { x: idx * 10, y: 0 },
    p2: { x: idx * 10 + 50, y: 25 },
  }));

  const chunks = chunkDrawingEntities(entities, 250);
  assert.ok(chunks.length >= 3, 'small maxBytesPerChunk splits entities into multiple chunks');
  chunks.forEach((ch, idx) => {
    assert.equal(ch.index, idx);
    assert.equal(ch.totalChunks, chunks.length);
    assert.ok(ch.entitiesJson.length > 2);
  });

  // Reassemble from intentionally shuffled chunk order
  const shuffled = [...chunks].reverse();
  const rebuilt = reassembleDrawingChunks(shuffled);
  assert.deepEqual(rebuilt, entities);
});

test('chunkFirestoreSafeEntities produces native Firestore-safe entity maps within limits', async () => {
  const { chunkFirestoreSafeEntities, fromFirestoreSafeValue } = await import('../src/engine/firebaseClient');
  const entities = Array.from({ length: 6 }, (_, idx) => ({
    id: `h_${idx}`,
    type: 'hatch' as const,
    layerId: '0',
    color: '#ff0000',
    linetype: 'BYLAYER' as const,
    lineweight: -1,
    transparency: 0,
    pattern: 'SOLID' as const,
    scale: 1,
    angle: 0,
    boundary: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }],
    holes: [[{ x: 2, y: 2 }, { x: 8, y: 2 }, { x: 8, y: 8 }, { x: 2, y: 8 }]],
  }));

  const chunks = chunkFirestoreSafeEntities(entities, 500_000, 2);
  assert.equal(chunks.length, 3);
  assert.equal(chunks[0].entities.length, 2);
  const restored = fromFirestoreSafeValue(chunks[0].entities[0]) as typeof entities[number];
  assert.deepEqual(restored.holes, entities[0].holes);
});

test('triangulatePolygonWithHoles excludes inner cutout area accurately', async () => {
  const { triangulatePolygonWithHoles } = await import('../src/engine/webgl2Renderer');
  const outer = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 100 },
    { x: 0, y: 100 },
  ];
  const hole = [
    { x: 30, y: 30 },
    { x: 70, y: 30 },
    { x: 70, y: 70 },
    { x: 30, y: 70 },
  ];

  const { vertices, indices } = triangulatePolygonWithHoles(outer, [hole]);
  assert.ok(indices.length >= 6 && indices.length % 3 === 0);

  let totalArea = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const a = vertices[indices[i]];
    const b = vertices[indices[i + 1]];
    const c = vertices[indices[i + 2]];
    totalArea += Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) * 0.5;
  }
  // 100*100 - 40*40 = 8400
  assert.ok(Math.abs(totalArea - 8400) < 1e-3, `Expected area 8400, got ${totalArea}`);
});

test('generateMultiLayoutVectorPdf emits clickable PDF /Outlines bookmarks for each sheet', async () => {
  const { generateMultiLayoutVectorPdf } = await import('../src/engine/pdfPrint');
  const doc = createBlankMetricDocument();
  doc.layouts.push(
    {
      id: 'lay_a',
      name: 'Floor Plan',
      isModel: false,
      paperSize: 'A3',
      orientation: 'landscape',
      viewports: [],
      titleBlock: {
        projectTitle: 'Tower',
        drawingTitle: 'Floor',
        drawingNo: 'A-101',
        scaleLabel: '1:100',
        revision: 'A',
        date: '2026-12-29',
        drawnBy: 'CAD',
        checkedBy: '',
      },
    },
    {
      id: 'lay_b',
      name: 'Roof Plan',
      isModel: false,
      paperSize: 'A3',
      orientation: 'landscape',
      viewports: [],
      titleBlock: {
        projectTitle: 'Tower',
        drawingTitle: 'Roof',
        drawingNo: 'A-102',
        scaleLabel: '1:100',
        revision: 'A',
        date: '2026-12-29',
        drawnBy: 'CAD',
        checkedBy: '',
      },
    }
  );

  const bytes = generateMultiLayoutVectorPdf(doc, {
    paperSize: 'A3',
    orientation: 'landscape',
    plotArea: 'extents',
    scaleMode: 'fit',
    customScale: 1,
    colorMode: 'color',
    useLineweights: true,
    centerPlot: true,
  });
  const pdf = new TextDecoder('latin1').decode(bytes);
  assert.ok(pdf.includes('/Type /Outlines'), 'emits PDF outlines root dictionary');
  assert.ok(pdf.includes('/PageMode /UseOutlines'), 'opens PDF bookmark sidebar');
  assert.ok(pdf.includes('(A-101 - Floor Plan)'), 'emits first sheet bookmark title');
  assert.ok(pdf.includes('(A-102 - Roof Plan)'), 'emits second sheet bookmark title');
  assert.ok(pdf.includes('/Dest ['), 'links outline items to page destinations');
});

test('buildSheetIndexTableEntity builds a native table summarizing all paper layouts', async () => {
  const { buildSheetIndexTableEntity } = await import('../src/engine/sheetSet');
  const doc = createBlankMetricDocument();
  doc.layouts.push({
    id: 'sheet_1',
    name: 'Site Plan',
    isModel: false,
    paperSize: 'A1',
    orientation: 'landscape',
    viewports: [],
    titleBlock: {
      projectTitle: 'Demo',
      drawingTitle: 'Site',
      drawingNo: 'A-101',
      scaleLabel: '1:200',
      revision: '1',
      date: '2026-12-29',
      drawnBy: 'CAD',
      checkedBy: '',
    },
  });

  const paperCount = doc.layouts.filter((l) => !l.isModel).length;
  const tbl = buildSheetIndexTableEntity(doc, { position: { x: 10, y: 20 } });
  assert.equal(tbl.type, 'table');
  assert.equal(tbl.rows, 2 + paperCount); // title + header + all paper layouts
  assert.equal(tbl.cols, 5);
  assert.equal(tbl.cells[0][0], 'SHEET INDEX');
  assert.deepEqual(tbl.cells[tbl.cells.length - 1], ['A-101', 'Site Plan', 'A1 L', '1:200', '1']);
});

test('buildETransmitPackage produces a valid PKZIP archive with manifest, cadmaster, and dxf', async () => {
  const { buildETransmitPackage, crc32 } = await import('../src/engine/etransmit');
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);

  const doc = createBlankMetricDocument();
  doc.metadata.filename = 'Villa_Plan.dwg';
  doc.entities.push({
    id: 'ln_et',
    type: 'line',
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    p1: { x: 0, y: 0 },
    p2: { x: 500, y: 0 },
  });

  const pkg = buildETransmitPackage(doc);
  assert.equal(pkg.filename, 'Villa_Plan_etransmit.zip');
  assert.ok(pkg.fileCount >= 4);
  const view = new DataView(pkg.zipBytes.buffer, pkg.zipBytes.byteOffset, pkg.zipBytes.byteLength);
  assert.equal(view.getUint32(0, true), 0x04034b50, 'starts with PKZIP local header signature');
  const text = new TextDecoder('latin1').decode(pkg.zipBytes);
  assert.ok(text.includes('Villa_Plan.cadmaster'));
  assert.ok(text.includes('Villa_Plan.dxf'));
  assert.ok(text.includes('manifest.json'));
  assert.ok(text.includes('README.txt'));
  assert.equal(pkg.manifest.entityCount, 1);
  assert.equal(pkg.manifest.bundledPdf, 'pdf/Villa_Plan_book.pdf');
  assert.ok(text.includes('pdf/Villa_Plan_book.pdf'));
});

test('refreshSheetTitleBlockLabels and syncSheetIndexTables update title blocks and existing index tables in place', async () => {
  const {
    buildSheetIndexTableEntity,
    refreshSheetTitleBlockLabels,
    syncSheetIndexTables,
  } = await import('../src/engine/sheetSet');

  const doc = createBlankMetricDocument();
  doc.layouts.push(
    {
      id: 'sh_extra',
      name: 'Elevations',
      isModel: false,
      paperSize: 'A2',
      orientation: 'landscape',
      viewports: [],
      titleBlock: {
        projectTitle: 'Tower',
        drawingTitle: 'Elevations',
        drawingNo: 'OLD-1',
        scaleLabel: '1:50',
        revision: 'B',
        date: '2026-12-29',
        drawnBy: 'CAD',
        checkedBy: '',
      },
    },
    {
      id: 'sh_auto',
      name: 'Details',
      isModel: false,
      paperSize: 'A3',
      orientation: 'landscape',
      viewports: [],
      titleBlock: {
        projectTitle: 'Tower',
        drawingTitle: 'Details',
        drawingNo: 'OLD-2',
        scaleLabel: 'Sheet 9 of 9',
        revision: '0',
        date: '2026-12-29',
        drawnBy: 'CAD',
        checkedBy: '',
      },
    }
  );

  const idxTable = buildSheetIndexTableEntity(doc, { position: { x: 25, y: 35 }, scale: 0.8 });
  doc.entities.push(idxTable);

  // Re-label with auto-numbering; explicit scales stay preserved while "Sheet 9 of 9" refreshes cleanly
  const relabeled = refreshSheetTitleBlockLabels(doc.layouts, { updateDrawingNo: true });
  const paperLayouts = relabeled.filter((l) => !l.isModel);
  assert.equal(paperLayouts[0].titleBlock.drawingNo, 'A-101');
  assert.equal(paperLayouts[0].titleBlock.scaleLabel, '1:50 @ A3');
  const elev = paperLayouts.find((l) => l.id === 'sh_extra')!;
  assert.equal(elev.titleBlock.drawingNo, `A-${100 + paperLayouts.length - 1}`);
  assert.equal(elev.titleBlock.scaleLabel, '1:50');
  const autoSheet = paperLayouts.find((l) => l.id === 'sh_auto')!;
  assert.equal(autoSheet.titleBlock.drawingNo, `A-${100 + paperLayouts.length}`);
  assert.equal(autoSheet.titleBlock.scaleLabel, `Sheet ${paperLayouts.length} of ${paperLayouts.length}`);

  // Sync updates the existing table in place while preserving id and position
  const synced = syncSheetIndexTables({ ...doc, layouts: relabeled });
  assert.equal(synced.updatedTables, 1);
  const updatedTable = synced.doc.entities[0];
  assert.equal(updatedTable.id, idxTable.id);
  if (updatedTable.type === 'table') {
    assert.deepEqual(updatedTable.position, { x: 25, y: 35 });
    assert.equal(updatedTable.cells[updatedTable.cells.length - 2][0], `A-${100 + paperLayouts.length - 1}`);
    assert.equal(updatedTable.cells[updatedTable.cells.length - 2][1], 'Elevations');
    assert.equal(updatedTable.cells[updatedTable.cells.length - 1][1], 'Details');
  }
});

test('buildETransmitPackage bundles uploaded font binary bytes inside fonts/', async () => {
  const { registerUploadedCadFont, removeCustomFontAlias } = await import('../src/engine/dwgNativeSupport');
  const { buildETransmitPackage } = await import('../src/engine/etransmit');

  const sampleShx = buildMinimalUnifont();
  await registerUploadedCadFont('BUNDLE_TEST.SHX', sampleShx);
  try {
    const doc = createBlankMetricDocument();
    doc.metadata.filename = 'FontPack.dwg';
    const pkg = buildETransmitPackage(doc, { includePdf: true, includeFonts: true });
    assert.ok(pkg.manifest.bundledFonts.includes('fonts/BUNDLE_TEST.SHX'));
    const zipText = new TextDecoder('latin1').decode(pkg.zipBytes);
    assert.ok(zipText.includes('fonts/BUNDLE_TEST.SHX'));
    assert.ok(zipText.includes('pdf/FontPack_book.pdf'));
  } finally {
    removeCustomFontAlias('BUNDLE_TEST.SHX');
  }
});

test('importETransmitPackage restores drawing, custom fonts, plot styles, and honors selective export toggles', async () => {
  const { registerUploadedCadFont, removeCustomFontAlias, getRegisteredCustomFontFiles, deleteGlobalPlotStylePreset } =
    await import('../src/engine/dwgNativeSupport');
  const { buildETransmitPackage, extractZipArchive, importETransmitPackage } =
    await import('../src/engine/etransmit');

  const doc = createBlankMetricDocument();
  doc.metadata.filename = 'RoundTrip.dwg';
  doc.customPlotStyles = {
    'RoundTripStyle.ctb': { '1': { color: '#000000', lineweight: 0.4, screening: 100 } },
  };
  doc.entities.push({
    id: 'ln_rt',
    type: 'line',
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    p1: { x: 0, y: 0 },
    p2: { x: 120, y: 0 },
  });

  // Selective export excluding DXF, PDF, and plot styles
  const minimal = buildETransmitPackage(doc, {
    includeDxf: false,
    includePdf: false,
    includeFonts: false,
    includePlotStyles: false,
  });
  const minimalEntries = extractZipArchive(minimal.zipBytes);
  assert.equal(minimalEntries.has('RoundTrip.dxf'), false);
  assert.equal(minimalEntries.has('pdf/RoundTrip_book.pdf'), false);
  assert.equal(minimal.manifest.plotStylesIncluded.length, 0);

  // Full export + round-trip import
  await registerUploadedCadFont('RT_FONT.SHX', buildMinimalUnifont());
  try {
    const full = buildETransmitPackage(doc, {
      includeDxf: true,
      includePdf: true,
      includeFonts: true,
      includePlotStyles: true,
    });
    // Wipe in-memory font before importing to verify restoration
    removeCustomFontAlias('RT_FONT.SHX');
    assert.equal(getRegisteredCustomFontFiles().some((f) => f.fileName === 'RT_FONT.SHX'), false);

    const imported = await importETransmitPackage(full.zipBytes);
    assert.equal(imported.doc.entities.length, 1);
    assert.equal(imported.doc.entities[0].id, 'ln_rt');
    assert.ok(imported.restoredFonts.includes('RT_FONT.SHX'));
    assert.ok(imported.restoredPlotStyles.includes('RoundTripStyle.ctb'));
    assert.equal(imported.doc.customPlotStyles?.['RoundTripStyle.ctb']?.['1']?.lineweight, 0.4);
    assert.ok(getRegisteredCustomFontFiles().some((f) => f.fileName === 'RT_FONT.SHX'));
  } finally {
    removeCustomFontAlias('RT_FONT.SHX');
    deleteGlobalPlotStylePreset('RoundTripStyle.ctb');
  }
});

test('evaluatePaperSheetFields replaces sheet tokens inside paper-space text entities', async () => {
  const { evaluatePaperSheetFields } = await import('../src/engine/sheetSet');
  const doc = createBlankMetricDocument();
  doc.metadata.title = 'Airport Hub';
  doc.layouts.push({
    id: 'sh_fld',
    name: 'Concourse',
    isModel: false,
    paperSize: 'A1',
    orientation: 'landscape',
    viewports: [],
    titleBlock: {
      projectTitle: 'Airport Hub',
      drawingTitle: 'Concourse',
      drawingNo: 'A-205',
      scaleLabel: '1:100',
      revision: 'C',
      date: '2026-12-29',
      drawnBy: 'CAD',
      checkedBy: '',
    },
    paperEntities: [
      {
        id: 'ptxt_1',
        type: 'text',
        layerId: '0',
        color: '#000000',
        linetype: 'BYLAYER',
        lineweight: -1,
        transparency: 0,
        position: { x: 10, y: 10 },
        height: 4,
        text: '%SheetNo% | %SheetName% (%SheetScale%) Rev %SheetRev% — %SheetIndex%/%SheetCount% · %ProjectTitle%',
        rotation: 0,
        align: 'left',
        styleId: 'txt_standard',
      },
    ],
  });

  const paperCount = doc.layouts.filter((l) => !l.isModel).length;
  const res = evaluatePaperSheetFields(doc);
  assert.equal(res.updatedTexts, 1);
  const target = res.doc.layouts.find((l) => l.id === 'sh_fld')!;
  const txt = target.paperEntities![0];
  assert.equal(txt.type, 'text');
  if (txt.type === 'text') {
    assert.equal(
      txt.text,
      `A-205 | Concourse (1:100) Rev C — ${paperCount}/${paperCount} · Airport Hub`
    );
  }
});

test('compareDrawings ignores float drift, summarizes layer/block changes, emits scalloped clouds and CSV/JSON reports', async () => {
  const {
    compareDrawings,
    buildDiffRevisionClouds,
    formatDiffReportCsv,
    formatDiffReportJson,
  } = await import('../src/engine/drawingDiff');

  const base = createBlankMetricDocument();
  base.entities.push({
    id: 'ln_same',
    type: 'line',
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    p1: { x: 0, y: 0 },
    p2: { x: 100, y: 0 },
  });
  base.entities.push({
    id: 'ln_rem',
    type: 'line',
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    p1: { x: 0, y: 20 },
    p2: { x: 40, y: 20 },
  });
  base.entities.push({
    id: 'ln_mod',
    type: 'line',
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    p1: { x: 10, y: 10 },
    p2: { x: 50, y: 10 },
  });

  const cur = structuredClone(base);
  // 1e-8 noise + reordered keys on ln_same should remain unchanged
  const same = cur.entities.find((e) => e.id === 'ln_same')!;
  if (same.type === 'line') {
    cur.entities[cur.entities.indexOf(same)] = {
      p2: { y: 1e-8, x: 100.00000001 },
      p1: { y: 0, x: 0 },
      transparency: 0,
      lineweight: -1,
      linetype: 'BYLAYER',
      color: 'BYLAYER',
      layerId: '0',
      type: 'line',
      id: 'ln_same',
    };
  }
  cur.entities = cur.entities.filter((e) => e.id !== 'ln_rem');
  const mod = cur.entities.find((e) => e.id === 'ln_mod')!;
  if (mod.type === 'line') mod.p2 = { x: 80, y: 10 };
  cur.entities.push({
    id: 'ln_add',
    type: 'line',
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    p1: { x: 0, y: 50 },
    p2: { x: 60, y: 50 },
  });
  cur.layers.push({
    id: 'lay_new',
    name: 'MEP',
    color: '#0ea5e9',
    linetype: 'Continuous',
    lineweight: 0.25,
    transparency: 0,
    visible: true,
    frozen: false,
    locked: false,
    plot: true,
  });
  cur.blocks = {
    ...(cur.blocks || {}),
    VALVE: { name: 'VALVE', basePoint: { x: 0, y: 0 }, entities: [] },
  };

  const report = compareDrawings(base, cur);
  assert.equal(report.unchangedCount, 1);
  assert.equal(report.added.length, 1);
  assert.equal(report.removed.length, 1);
  assert.equal(report.modified.length, 1);
  assert.deepEqual(report.layerChanges.added, ['MEP']);
  assert.deepEqual(report.blockChanges.added, ['VALVE']);

  const clouds = buildDiffRevisionClouds(report, 'DIFF-CLOUDS', 10);
  assert.equal(clouds.length, 3);
  assert.ok(clouds.every((c) => c.closed && c.bulges && c.bulges.every((b) => b < 0)));

  const csv = formatDiffReportCsv(report);
  assert.ok(csv.includes('Category,Status,ID,Type,Layer'));
  assert.ok(csv.includes('Entity,Added,"ln_add",line,"0"'));
  assert.ok(csv.includes('Layer,Added,"MEP",layer,'));
  assert.ok(csv.includes('Block,Added,"VALVE",block,'));

  const parsedJson = JSON.parse(formatDiffReportJson(report));
  assert.equal(parsedJson.counts.added, 1);
  assert.equal(parsedJson.counts.unchanged, 1);
  assert.deepEqual(parsedJson.layerChanges.added, ['MEP']);
  assert.deepEqual(parsedJson.blockChanges.added, ['VALVE']);
});

test('buildETransmitPackageCompressed shrinks payload via DEFLATE and round-trips via importETransmitPackageAuto', async () => {
  const {
    buildETransmitPackage,
    buildETransmitPackageCompressed,
    importETransmitPackageAuto,
  } = await import('../src/engine/etransmit');
  const {
    registerUploadedCadFont,
    removeCustomFontAlias,
    getRegisteredCustomFontFiles,
    deleteGlobalPlotStylePreset,
  } = await import('../src/engine/dwgNativeSupport');

  const doc = createBlankMetricDocument();
  doc.metadata.title = 'CompressedPkg';
  doc.customPlotStyles = {
    DeflateStyle: { '1': { color: '#112233', lineweight: 0.35, screening: 100 } },
  };
  for (let i = 0; i < 40; i++) {
    doc.entities.push({
      id: `ln_cmp_${i}`,
      type: 'line',
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      p1: { x: i * 10, y: 0 },
      p2: { x: i * 10 + 100, y: 50 },
    });
  }

  await registerUploadedCadFont('CMP_FONT.SHX', buildMinimalUnifont());
  try {
    const raw = buildETransmitPackage(doc, {
      includeDxf: true,
      includePdf: true,
      includeFonts: true,
      includePlotStyles: true,
    });
    const deflated = await buildETransmitPackageCompressed(doc, {
      includeDxf: true,
      includePdf: true,
      includeFonts: true,
      includePlotStyles: true,
    });
    assert.ok(deflated.zipBytes.byteLength <= raw.zipBytes.byteLength);
    if (typeof CompressionStream !== 'undefined') {
      assert.equal(deflated.compressed, true);
      assert.ok(deflated.zipBytes.byteLength < raw.zipBytes.byteLength);
    }

    removeCustomFontAlias('CMP_FONT.SHX');
    const restored = await importETransmitPackageAuto(deflated.zipBytes);
    assert.equal(restored.doc.entities.length, 40);
    assert.ok(restored.restoredFonts.includes('CMP_FONT.SHX'));
    assert.ok(restored.restoredPlotStyles.includes('DeflateStyle'));
    assert.ok(getRegisteredCustomFontFiles().some((f) => f.fileName === 'CMP_FONT.SHX'));
  } finally {
    removeCustomFontAlias('CMP_FONT.SHX');
    deleteGlobalPlotStylePreset('DeflateStyle');
  }
});

test('previewETransmitPackage respects selective options and estimates compressed zip size below raw total', async () => {
  const { previewETransmitPackage } = await import('../src/engine/etransmit');
  const doc = createBlankMetricDocument();
  doc.metadata.filename = 'BridgePlan.dwg';
  doc.customPlotStyles = {
    BridgeCTB: { '1': { color: '#000000', lineweight: 0.25, screening: 100 } },
  };
  for (let i = 0; i < 12; i++) {
    doc.entities.push({
      id: `p_${i}`,
      type: 'line',
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      p1: { x: 0, y: i * 5 },
      p2: { x: 100, y: i * 5 },
    });
  }

  const full = previewETransmitPackage(doc, {
    includeDxf: true,
    includePdf: true,
    includeFonts: false,
    includePlotStyles: true,
  });
  assert.equal(full.filename, 'BridgePlan_etransmit.zip');
  assert.ok(full.items.some((it) => it.kind === 'cadmaster'));
  assert.ok(full.items.some((it) => it.kind === 'dxf'));
  assert.ok(full.items.some((it) => it.kind === 'pdf'));
  assert.ok(full.items.some((it) => it.kind === 'plot_style'));
  assert.ok(full.items.some((it) => it.kind === 'manifest'));
  assert.ok(full.estimatedZipBytes < full.totalRawBytes);

  const minimal = previewETransmitPackage(doc, {
    includeDxf: false,
    includePdf: false,
    includeFonts: false,
    includePlotStyles: false,
  });
  assert.deepEqual(
    minimal.items.map((it) => it.kind),
    ['cadmaster', 'manifest']
  );
});



