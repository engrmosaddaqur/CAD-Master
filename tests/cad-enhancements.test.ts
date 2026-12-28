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


