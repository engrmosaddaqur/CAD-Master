import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOcsBasis,
  decodeDwgTransparency,
  evaluateCadFieldExpression,
  extractAcisWireframeEntities,
  hasMTextRichMarkup,
  matchPaperSizeFromMm,
  parseComplexLinetypeElements,
  parseCtbPlotStyleText,
  parseMTextRichLines,
  registerCustomFontAlias,
  resolveCadFontFamily,
  resolvePlotStylePen,
  resolveSpatialFilterPolygon,
  transformOcsPointToWcs,
} from '../src/engine/dwgNativeSupport';
import {
  importFromDwg,
  importFromDwgAsync,
  isUsableWasmProbeResponse,
  mapDwgDatabaseToDocument,
} from '../src/engine/dwg';
import { generateVectorPdf } from '../src/engine/pdfPrint';
import { createBlankMetricDocument } from '../src/engine/templates';
import type { DwgDatabase } from '@mlightcad/libredwg-web';

test('SHX / BigFont font resolver maps AutoCAD SHX and Bengali BigFont names accurately', () => {
  const simplex = resolveCadFontFamily('simplex.shx');
  assert.equal(simplex.isShx, true);
  assert.match(simplex.fontFamily, /JetBrains Mono/i);

  const romans = resolveCadFontFamily('C:\\Fonts\\ROMANS.SHX', 'vrinda.ttf');
  assert.equal(romans.isShx, true);
  assert.match(romans.fontFamily, /Noto Sans Bengali/i);
  assert.equal(romans.bigFontName, 'vrinda.ttf');

  const arial = resolveCadFontFamily('arial.ttf');
  assert.equal(arial.isShx, false);
  assert.match(arial.fontFamily, /Arial/i);
});

test('decodeDwgTransparency decodes DXF group 440 packed alpha, raw bytes, BYLAYER, and BYBLOCK', () => {
  assert.equal(decodeDwgTransparency(0x02000000 | 255, 3), 0); // 100% opaque
  assert.equal(decodeDwgTransparency(0x02000000 | 127, 3), 50); // ~50% transparent
  assert.equal(decodeDwgTransparency(0x02000000 | 0, 3), 90); // clamped max 90%
  assert.equal(decodeDwgTransparency(40, 3), 40); // percent
  assert.equal(decodeDwgTransparency(0x02000000 | 100, 0), 0); // BYLAYER
  assert.equal(decodeDwgTransparency(0x02000000 | 100, 1), 0); // BYBLOCK
});

test('parseMTextRichLines preserves bold, italic, color, height, underline, and stacked fractions', () => {
  const raw = '{\\fArial|b1|i1;\\C1;BOLT }\\L1\\H0.7x;\\S1/4;\\l"\\P\\OEND\\o %%d';
  assert.equal(hasMTextRichMarkup(raw), true);
  const lines = parseMTextRichLines(raw);
  assert.equal(lines.length, 2);

  assert.equal(lines[0][0].text, 'BOLT ');
  assert.equal(lines[0][0].style.bold, true);
  assert.equal(lines[0][0].style.italic, true);
  assert.equal(lines[0][0].style.color, '#ff0000');

  const fracTok = lines[0].find((t) => t.fraction);
  assert.ok(fracTok?.fraction);
  assert.equal(fracTok.fraction.num, '1');
  assert.equal(fracTok.fraction.den, '4');
  assert.equal(fracTok.fraction.kind, 'horizontal');

  assert.equal(lines[1][0].text, 'END');
  assert.equal(lines[1][0].style.overline, true);
  assert.match(lines[1][1].text, /°/);
});

test('parseComplexLinetypeElements extracts embedded text and shape glyphs', () => {
  const els = parseComplexLinetypeElements([
    { elementLength: 12.7, elementTypeFlag: 0 },
    { elementLength: -5.08, elementTypeFlag: 2, text: 'GAS', scale: 2.5, rotation: 0 },
    { elementLength: -5.08, elementTypeFlag: 4, shapeNumber: 133, scale: 1.5 },
  ]);
  assert.equal(els.length, 3);
  assert.equal(els[1].text, 'GAS');
  assert.equal(els[1].scale, 2.5);
  assert.equal(els[2].shapeGlyph, '○');
});

test('matchPaperSizeFromMm detects canonical sheet sizes and rotated orientations', () => {
  assert.deepEqual(matchPaperSizeFromMm(210, 297, 0), { paperSize: 'A4', orientation: 'portrait' });
  assert.deepEqual(matchPaperSizeFromMm(210, 297, 1), { paperSize: 'A4', orientation: 'landscape' });
  assert.deepEqual(matchPaperSizeFromMm(841, 594, 0), { paperSize: 'A1', orientation: 'landscape' });
  assert.deepEqual(matchPaperSizeFromMm(420, 297, 0), { paperSize: 'A3', orientation: 'landscape' });
});

test('parseCtbPlotStyleText parses JSON and CSV pen overrides', () => {
  const json = parseCtbPlotStyleText(
    JSON.stringify({ name: 'office.ctb', pens: { '1': { color: '#000000', lineweight: 0.35, screening: 80 } } })
  );
  assert.equal(json.name, 'office.ctb');
  const pen = resolvePlotStylePen(json.pens, 1, '#ff0000');
  assert.equal(pen?.color, '#000000');
  assert.equal(pen?.lineweight, 0.35);

  const csv = parseCtbPlotStyleText('7,#111111,0.50,100\n2,#444444,0.18,60', 'site.ctb');
  assert.equal(csv.pens['2']?.lineweight, 0.18);
});

test('Arbitrary Axis Algorithm transforms tilted 3D OCS points cleanly', () => {
  const identity = buildOcsBasis({ x: 0, y: 0, z: 1 });
  assert.equal(identity.isIdentity, true);
  assert.deepEqual(transformOcsPointToWcs({ x: 10, y: 20 }, identity), { x: 10, y: 20 });

  const inv = buildOcsBasis({ x: 0, y: 0, z: -1 });
  assert.equal(inv.isInvertedZ, true);
  assert.deepEqual(transformOcsPointToWcs({ x: 10, y: 20 }, inv), { x: -10, y: 20 });

  const tilted = buildOcsBasis({ x: 1, y: 0, z: 0 });
  assert.equal(tilted.isIdentity, false);
  const pt = transformOcsPointToWcs({ x: 10, y: 5, z: 0 }, tilted);
  assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.y));
});

test('extractAcisWireframeEntities and resolveSpatialFilterPolygon decode real bounds', () => {
  const sat = 'point $-1 $-1 0 0 0 #\npoint $-1 $-1 100 50 0 #';
  const acis = extractAcisWireframeEntities(sat, {
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
  });
  assert.equal(acis.length, 1);
  assert.equal(acis[0].type, 'polyline');

  const clip = resolveSpatialFilterPolygon({
    clipBoundaryVisible: true,
    vertices: [{ x: 0, y: 0 }, { x: 20, y: 10 }],
    origin: { x: 5, y: 5 },
  });
  assert.equal(clip?.length, 4);
  assert.deepEqual(clip?.[0], { x: 5, y: 5 });
  assert.deepEqual(clip?.[2], { x: 25, y: 15 });
});

test('mapDwgDatabaseToDocument preserves transparency, SHX styles, complex linetypes, gradient hatches, native tables, images, and xrefs', () => {
  const mockDb = {
    header: { INSUNITS: 4, ACADVER: 'AC1032' },
    tables: {
      APPID: { entries: [] },
      DIMSTYLE: { entries: [] },
      VPORT: { entries: [] },
      LTYPE: {
        entries: [
          {
            name: 'GAS_LINE',
            standardFlag: 0,
            description: 'Gas line',
            numberOfLineTypes: 3,
            totalPatternLength: 20,
            pattern: [
              { elementLength: 10, elementTypeFlag: 0 },
              { elementLength: -5, elementTypeFlag: 2, text: 'GAS', scale: 2 },
              { elementLength: -5, elementTypeFlag: 0 },
            ],
          },
        ],
      },
      LAYER: {
        entries: [
          {
            name: 'A-GLASS',
            handle: 'L1',
            standardFlag: 0,
            colorIndex: 4,
            color: 0xffffff,
            transparency: 0x02000000 | 127,
            lineType: 'GAS_LINE',
            frozen: false,
            off: false,
            frozenInNew: false,
            locked: false,
            plotFlag: 1,
            lineweight: 25,
          },
        ],
      },
      STYLE: {
        entries: [
          {
            name: 'ROMANS_TITLE',
            standardFlag: 0,
            fixedTextHeight: 0,
            widthFactor: 0.85,
            obliqueAngle: 0.1,
            textGenerationFlag: 0,
            lastHeight: 250,
            font: 'romans.shx',
            bigFont: '',
          },
        ],
      },
      BLOCK_RECORD: {
        entries: [
          {
            name: 'SITE_XREF',
            flags: 4,
            basePoint: { x: 0, y: 0, z: 0 },
            layout: '',
            insertionUnits: 4,
            explodability: 1,
            scalability: 1,
            entities: [],
          },
        ],
      },
    },
    objects: {
      IMAGEDEF: [
        { handle: 'IMGDEF1', fileName: 'C:\\Plans\\site.png', size: { x: 1000, y: 500 }, sizeOfOnePixel: { x: 1, y: 1 }, isLoaded: 1, resolutionUnits: 0 },
      ],
      ASSOCNETWORK: [],
      ASSOCACTION: [],
      ASSOCDEPENDENCY: [],
      ASSOCARRAYACTIONBODY: [],
      ASSOCVERTEXACTIONPARAM: [],
      ASSOCEDGEACTIONPARAM: [],
      DICTIONARY: [],
      GROUP: [],
      LAYER_FILTER: [],
      LAYER_INDEX: [],
      LAYOUT: [],
      MLEADERSTYLE: [],
      SPATIAL_FILTER: [],
      XRECORD: [],
    },
    classes: [],
    entities: [
      {
        type: 'MTEXT',
        handle: 'E1',
        ownerBlockRecordSoftId: '',
        layer: 'A-GLASS',
        transparencyType: 3,
        transparency: 0x02000000 | 127,
        insertionPoint: { x: 0, y: 0, z: 0 },
        textHeight: 200,
        rectWidth: 1000,
        text: '{\\C1;NOTE }\\S1/2;',
        styleName: 'ROMANS_TITLE',
        attachmentPoint: 1,
        rotation: 0,
        direction: { x: 1, y: 0, z: 0 },
      },
      {
        type: 'HATCH',
        handle: 'E2',
        ownerBlockRecordSoftId: '',
        layer: 'A-GLASS',
        transparencyType: 0,
        patternName: 'SOLID',
        solidFill: 1,
        gradientFlag: 1,
        gradientName: 'SPHERICAL',
        gradientColorFlag: 0,
        gradientRotation: 0,
        gradientColors: [
          { reservedData: 0, rgb: 0x1e40af },
          { reservedData: 0, rgb: 0x38bdf8 },
        ],
        hatchStyle: 0,
        boundaryPaths: [
          {
            boundaryPathTypeFlag: 2,
            hasBulge: false,
            isClosed: true,
            numberOfVertices: 4,
            vertices: [
              { x: 0, y: 0, bulge: 0 },
              { x: 100, y: 0, bulge: 0 },
              { x: 100, y: 100, bulge: 0 },
              { x: 0, y: 100, bulge: 0 },
            ],
          },
        ],
      },
      {
        type: 'ACAD_TABLE',
        handle: 'E3',
        ownerBlockRecordSoftId: '',
        layer: '0',
        transparencyType: 0,
        startPoint: { x: 200, y: 200, z: 0 },
        directionVector: { x: 1, y: 0, z: 0 },
        rowCount: 2,
        columnCount: 2,
        rowHeightArr: [100, 80],
        columnWidthArr: [300, 200],
        cells: [
          { text: 'ITEM', attachmentPoint: 5, textHeight: 30 },
          { text: 'QTY', attachmentPoint: 5, textHeight: 30 },
          { text: 'DOOR', attachmentPoint: 4, textHeight: 25 },
          { text: '4', attachmentPoint: 6, textHeight: 25 },
        ],
      },
      {
        type: 'IMAGE',
        handle: 'E4',
        ownerBlockRecordSoftId: '',
        layer: '0',
        transparencyType: 0,
        position: { x: 0, y: 0, z: 0 },
        uPixel: { x: 1, y: 0, z: 0 },
        vPixel: { x: 0, y: 1, z: 0 },
        imageSize: { x: 1000, y: 500 },
        imageDefHandle: 'IMGDEF1',
        fade: 15,
      },
    ],
  } as unknown as DwgDatabase;

  const report = mapDwgDatabaseToDocument(mockDb, 'native-test.dwg', 'R2018');
  const doc = report.document;
  assert.ok(doc);

  assert.equal(doc.complexLinetypes?.GAS_LINE?.[1]?.text, 'GAS');
  const glassLayer = doc.layers.find((l) => l.name === 'A-GLASS');
  assert.equal(glassLayer?.transparency, 50);

  const romanStyle = doc.textStyles.find((ts) => ts.name === 'ROMANS_TITLE');
  assert.ok(romanStyle);
  assert.equal(romanStyle.isShx, true);

  const mtxt = doc.entities.find((e) => e.type === 'mtext');
  assert.ok(mtxt && mtxt.type === 'mtext');
  assert.equal(mtxt.transparency, 50);
  assert.equal(mtxt.richTextRaw, '{\\C1;NOTE }\\S1/2;');
  assert.equal(mtxt.styleId, romanStyle.id);

  const hatch = doc.entities.find((e) => e.type === 'hatch');
  assert.ok(hatch && hatch.type === 'hatch');
  assert.equal(hatch.pattern, 'GRADIENT');
  assert.equal(hatch.gradientType, 'spherical');
  assert.equal(hatch.gradientColor1, '#1e40af');
  assert.equal(hatch.gradientColor2, '#38bdf8');

  const tbl = doc.entities.find((e) => e.type === 'table');
  assert.ok(tbl && tbl.type === 'table');
  assert.equal(tbl.rows, 2);
  assert.equal(tbl.cols, 2);
  assert.equal(tbl.cells[0][0], 'ITEM');
  assert.equal(tbl.cellAlignments?.['0:0'], 'center');
  assert.equal(tbl.cellAlignments?.['1:1'], 'right');

  assert.ok(doc.xrefs?.some((x) => x.refKind === 'image' && x.name === 'site.png'));
  assert.ok(doc.xrefs?.some((x) => x.refKind === 'dwg' && x.name === 'SITE_XREF'));
});

test('evaluateCadFieldExpression and custom font alias registration resolve cleanly', () => {
  const txt = evaluateCadFieldExpression(
    'File: %<\\AcVar Filename>% | Date: %<\\AcVar Date>% | Sum: %<\\AcExpr 2*(10+5)>% | Sheet: %<\\AcSm Sheet.Number>%',
    { filename: 'FloorPlan.dwg', date: new Date('2026-12-28T00:00:00Z') }
  );
  assert.equal(txt, 'File: FloorPlan.dwg | Date: 2026-12-28 | Sum: 30 | Sheet: 1');

  registerCustomFontAlias('MySiteTitle.shx', '"CustomGeoFont", monospace');
  const resolved = resolveCadFontFamily('MySiteTitle.shx');
  assert.equal(resolved.fontFamily, '"CustomGeoFont", monospace');
  assert.equal(resolved.isShx, true);
});

test('mapDwgDatabaseToDocument handles PDF/DWF/DGN underlays, bounded ACAD_PROXY_ENTITY, and FIELD text', () => {
  const mockDb = {
    header: { INSUNITS: 4 },
    tables: { LAYER: { entries: [{ name: '0', colorIndex: 7, lineType: 'Continuous' }] } },
    objects: {},
    entities: [
      {
        type: 'PDFUNDERLAY',
        handle: 'U1',
        ownerBlockRecordSoftId: '',
        layer: '0',
        insertionPoint: { x: 0, y: 0, z: 0 },
        width: 420,
        height: 297,
        fileName: 'C:\\Plans\\Survey.pdf',
      },
      {
        type: 'DWFUNDERLAY',
        handle: 'U2',
        ownerBlockRecordSoftId: '',
        layer: '0',
        insertionPoint: { x: 500, y: 0, z: 0 },
        width: 210,
        height: 297,
        fileName: 'Markup.dwf',
      },
      {
        type: 'ACAD_PROXY_ENTITY',
        handle: 'P1',
        ownerBlockRecordSoftId: '',
        layer: '0',
        originalDxfName: 'AECC_TIN_SURFACE',
        extents: { min: { x: 0, y: 0 }, max: { x: 200, y: 100 } },
      },
      {
        type: 'TEXT',
        handle: 'T1',
        ownerBlockRecordSoftId: '',
        layer: '0',
        text: 'DWG=%<\\AcVar Filename>%',
        startPoint: { x: 10, y: 10, z: 0 },
        textHeight: 5,
      },
    ],
  } as unknown as DwgDatabase;

  const report = mapDwgDatabaseToDocument(mockDb, 'UnderlayTest.dwg', 'R2018');
  const doc = report.document;
  assert.ok(doc);
  assert.ok(doc.xrefs?.some((x) => x.refKind === 'pdf' && x.name === 'Survey.pdf'));
  assert.ok(doc.xrefs?.some((x) => x.refKind === 'dwf' && x.name === 'Markup.dwf'));
  assert.ok(doc.entities.some((e) => e.type === 'text' && e.text === '[PROXY: AECC_TIN_SURFACE]'));
  assert.ok(doc.entities.some((e) => e.type === 'text' && e.text === 'DWG=UnderlayTest.dwg'));
});

test('generateVectorPdf emits Helvetica Bold/Oblique fonts, ACI CTB overrides, complex linetypes, rich MTEXT, and block XCLIP', () => {
  const doc = createBlankMetricDocument('PdfFidelity.dwg');
  doc.complexLinetypes = {
    GAS_LINE: [
      { length: 12 },
      { length: -4, text: 'GAS', scale: 1, rotation: 0, offsetX: 0, offsetY: 0, absoluteRotation: false },
    ],
  };
  doc.customPlotStyles = {
    'custom.ctb': {
      '1': { color: '#0000ff', lineweight: 0.5 },
    },
  };
  doc.blocks['CLIPBLK'] = {
    name: 'CLIPBLK',
    basePoint: { x: 0, y: 0 },
    entities: [
      {
        id: 'bl1',
        type: 'line',
        layerId: '0',
        color: 'BYLAYER',
        linetype: 'BYLAYER',
        lineweight: -1,
        transparency: 0,
        p1: { x: 0, y: 0 },
        p2: { x: 100, y: 100 },
      },
    ],
  };
  doc.entities = [
    {
      id: 'ln1',
      type: 'line',
      layerId: '0',
      color: '#ff0000', // ACI 1 -> overridden to blue (#0000ff)
      linetype: 'Dashed',
      rawLinetype: 'GAS_LINE',
      lineweight: -1,
      transparency: 0,
      p1: { x: 0, y: 0 },
      p2: { x: 200, y: 0 },
    },
    {
      id: 'mt1',
      type: 'mtext',
      layerId: '0',
      color: '#000000',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      position: { x: 10, y: 40 },
      height: 10,
      width: 120,
      text: 'BOLD 1/2',
      richTextRaw: '{\\fArial|b1|i1;BOLD }\\S1/2;',
      rotation: 0,
      align: 'left',
      verticalAlign: 'top',
      styleId: 'txt_standard',
    },
    {
      id: 'br1',
      type: 'blockref',
      layerId: '0',
      color: '#000000',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      blockName: 'CLIPBLK',
      position: { x: 10, y: 10 },
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      clipPolygon: [
        { x: 10, y: 10 },
        { x: 60, y: 10 },
        { x: 60, y: 60 },
        { x: 10, y: 60 },
      ],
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
    plotWithStyles: true,
    plotStyleFile: 'custom.ctb',
    centerPlot: true,
  });
  const pdfText = new TextDecoder().decode(pdfBytes);
  assert.ok(pdfText.includes('/BaseFont /Helvetica-Bold'), 'declares /F2 Helvetica-Bold');
  assert.ok(pdfText.includes('/BaseFont /Helvetica-Oblique'), 'declares /F3 Helvetica-Oblique');
  assert.ok(pdfText.includes('/BaseFont /Helvetica-BoldOblique'), 'declares /F4 Helvetica-BoldOblique');
  assert.ok(pdfText.includes('0.000 0.000 1.000 RG'), 'applies ACI 1 CTB blue pen override');
  assert.ok(pdfText.includes('(GAS) Tj'), 'renders complex linetype GAS text glyph in PDF');
  assert.ok(pdfText.includes('/F4'), 'renders bold+italic MTEXT run with /F4');
  assert.ok(pdfText.includes('(1) Tj') && pdfText.includes('(2) Tj'), 'renders stacked fraction numerator and denominator');
  assert.ok(pdfText.includes('W n'), 'emits PDF clip path for block XCLIP');
});

test('isUsableWasmProbeResponse rejects SPA HTML fallbacks and non-OK statuses', () => {
  const makeResp = (status: number, contentType: string) =>
    new Response(null, { status, headers: { 'content-type': contentType } });

  assert.equal(isUsableWasmProbeResponse(makeResp(200, 'application/wasm')), true);
  assert.equal(isUsableWasmProbeResponse(makeResp(200, 'application/octet-stream')), true);
  assert.equal(isUsableWasmProbeResponse(makeResp(405, 'text/plain')), true);
  assert.equal(isUsableWasmProbeResponse(null), true);

  assert.equal(isUsableWasmProbeResponse(makeResp(200, 'text/html; charset=utf-8')), false);
  assert.equal(isUsableWasmProbeResponse(makeResp(200, 'application/json')), false);
  assert.equal(isUsableWasmProbeResponse(makeResp(404, 'text/html')), false);
  assert.equal(isUsableWasmProbeResponse(makeResp(500, 'application/wasm')), false);
});

test('importFromDwg reports clear errors for empty and corrupt DWG buffers with header tag', async () => {
  await assert.rejects(
    () => importFromDwg(new ArrayBuffer(0), 'empty.dwg'),
    /empty \(0 bytes\)/i
  );

  const fakeAc1032 = new TextEncoder().encode('AC1032\0\0\0\0corrupt-payload-bytes');
  await assert.rejects(
    () => importFromDwg(fakeAc1032, 'broken.dwg'),
    /AC1032/
  );
});

test('importFromDwgAsync preserves caller ArrayBuffer without neutering it on worker failure', async () => {
  const originalWorker = (globalThis as { Worker?: typeof Worker }).Worker;
  class FailingWorker {
    onmessage: ((ev: MessageEvent<any>) => void) | null = null;
    onerror: ((ev: ErrorEvent) => void) | null = null;
    constructor() {
      setTimeout(() => this.onmessage?.({ data: { type: 'ready' } } as MessageEvent), 5);
    }
    postMessage(msg: { id: number; buffer: ArrayBuffer }, transfer?: Transferable[]) {
      // Simulate browser transferring ownership to worker
      assert.ok(transfer && transfer.length === 1);
      setTimeout(() => {
        this.onmessage?.({
          data: { type: 'error', id: msg.id, message: 'DWG worker crashed while loading wasm' },
        } as MessageEvent);
      }, 5);
    }
    terminate() {}
  }

  (globalThis as { Worker?: unknown }).Worker = FailingWorker;
  try {
    const callerBuf = new TextEncoder().encode('AC1027\0\0\0\0not-a-real-dwg').buffer;
    assert.ok(callerBuf.byteLength > 0);
    await assert.rejects(() => importFromDwgAsync(callerBuf, 'sample.dwg'), /AC1027/);
    assert.ok(callerBuf.byteLength > 0, 'caller ArrayBuffer must remain intact (not detached)');
  } finally {
    (globalThis as { Worker?: unknown }).Worker = originalWorker;
  }
});
