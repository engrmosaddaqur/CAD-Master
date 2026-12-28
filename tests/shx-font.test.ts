import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getRegisteredShxFonts,
  getShxFont,
  layoutShxText,
  parseShxFont,
  registerShxFont,
} from '../src/engine/shxFont';
import { registerUploadedCadFont } from '../src/engine/dwgNativeSupport';
import { generateVectorPdf } from '../src/engine/pdfPrint';
import { createBlankMetricDocument } from '../src/engine/templates';

function buildUnifontBuffer(): ArrayBuffer {
  const header = 'AutoCAD-86 unifont 1.0\r\n';
  const headerBytes = Array.from(header, (ch) => ch.charCodeAt(0));
  headerBytes.push(0x1a);

  // Descriptor block: description + NUL + above=6, below=2, modes=0
  const infoDesc = Array.from('TEST', (ch) => ch.charCodeAt(0));
  const info = [...infoDesc, 0x00, 6, 2, 0];

  // Shape 1: subshape horizontal bar from (0,0) -> (4,0)
  const subBar = [0x01, 0x40, 0x00]; // pen down, len 4 dir 0 (+X), end
  // Shape 65 ('A'): draw vertical up 6, right 4, down 6, pen up, push/pop, call subshape 1, bulge arc
  const glyphA = [
    0x01, // pen down
    0x05, // push (0,0)
    0x64, // len 6, dir 4 (+Y)
    0x40, // len 4, dir 0 (+X)
    0x6c, // len 6, dir 12 (-Y)
    0x06, // pop (0,0)
    0x02, // pen up
    0x08, 0, 3, // move (0,3)
    0x07, 0x01, 0x00, // call subshape 1 (2-byte LE in unifont)
    0x02, // pen up
    0x08, 0, -3, // move back to baseline y=0
    0x01, // pen down
    0x0c, 2, 0, 64, // bulge arc dx=2, dy=0, bulge=64
    0x00, // end
  ];
  // Shape 66 ('B'): vertical + simple box using octant vectors
  const glyphB = [
    0x01,
    0x64, // up 6
    0x40, // right 4
    0x3c, // down 3
    0x48, // left 4
    0x40, // right 4
    0x3c, // down 3
    0x48, // left 4
    0x02,
    0x08, 6, 0, // advance to x=6
    0x00,
  ];

  const records: Array<{ code: number; bytes: number[] }> = [
    { code: 1, bytes: subBar },
    { code: 65, bytes: glyphA },
    { code: 66, bytes: glyphB },
  ];

  const bodyBytes: number[] = [];
  for (const r of records) {
    bodyBytes.push(r.code & 0xff, (r.code >> 8) & 0xff);
    bodyBytes.push(r.bytes.length & 0xff, (r.bytes.length >> 8) & 0xff);
    bodyBytes.push(...r.bytes);
  }

  const totalLen = headerBytes.length + 4 + 2 + info.length + bodyBytes.length;
  const buf = new ArrayBuffer(totalLen);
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
  u8.set(bodyBytes, p);
  return buf;
}

function buildShapesBuffer(): ArrayBuffer {
  const header = 'AutoCAD-86 shapes 1.0\r\n';
  const headerBytes = Array.from(header, (ch) => ch.charCodeAt(0));
  headerBytes.push(0x1a);

  const meta = [8, 2, 0, 0]; // above=8, below=2, modes=0, end
  // Shape 72 ('H'): opcode 0x09 polyline sequence
  const glyphH = [
    0x01,
    0x09,
    0, 8,
    0, -4,
    5, 0,
    0, 4,
    0, -8,
    0, 0,
    0x02,
    0x08, 2, 0,
    0x00,
  ];

  const entries = [
    { code: 0, bytes: meta },
    { code: 72, bytes: glyphH },
  ];

  const totalLen =
    headerBytes.length + 6 + entries.length * 4 + entries.reduce((a, e) => a + e.bytes.length, 0);
  const buf = new ArrayBuffer(totalLen);
  const u8 = new Uint8Array(buf);
  const view = new DataView(buf);
  let p = 0;
  u8.set(headerBytes, p);
  p += headerBytes.length;
  view.setUint16(p, 0, true);
  p += 2;
  view.setUint16(p, 72, true);
  p += 2;
  view.setUint16(p, entries.length, true);
  p += 2;
  for (const e of entries) {
    view.setUint16(p, e.code, true);
    view.setUint16(p + 2, e.bytes.length, true);
    p += 4;
  }
  for (const e of entries) {
    u8.set(e.bytes, p);
    p += e.bytes.length;
  }
  return buf;
}

function buildBigFontBuffer(): ArrayBuffer {
  const header = 'AutoCAD-86 bigfont 1.0\r\n';
  const headerBytes = Array.from(header, (ch) => ch.charCodeAt(0));
  headerBytes.push(0x1a);

  const meta = [10, 2, 0, 0];
  // Shape 79 ('O'): octant arc 0x0A full circle
  const glyphO = [0x01, 0x0a, 4, 0x00, 0x02, 0x08, 10, 0, 0x00];

  const dataStart = headerBytes.length + 6 + 2 * 8;
  const metaOff = dataStart;
  const oOff = metaOff + meta.length;
  const totalLen = oOff + glyphO.length;
  const buf = new ArrayBuffer(totalLen);
  const u8 = new Uint8Array(buf);
  const view = new DataView(buf);
  let p = 0;
  u8.set(headerBytes, p);
  p += headerBytes.length;
  view.setUint16(p, 1, true);
  p += 2;
  view.setUint16(p, 2, true);
  p += 2;
  view.setUint16(p, 0, true);
  p += 2;
  // Directory entry 0 (meta)
  view.setUint16(p, 0, true);
  view.setUint16(p + 2, meta.length, true);
  view.setUint32(p + 4, metaOff, true);
  p += 8;
  // Directory entry 1 ('O')
  view.setUint16(p, 79, true);
  view.setUint16(p + 2, glyphO.length, true);
  view.setUint32(p + 4, oOff, true);
  p += 8;

  u8.set(meta, metaOff);
  u8.set(glyphO, oOff);
  return buf;
}

test('parseShxFont parses unifont 1.0 with subshapes, push/pop, octant vectors, and bulge arcs', () => {
  const font = parseShxFont(buildUnifontBuffer(), 'UnitTestUni.SHX');
  assert.equal(font.format, 'unifont');
  assert.equal(font.above, 6);
  assert.equal(font.below, 2);
  assert.equal(font.glyphs.has(65), true);
  assert.equal(font.glyphs.has(66), true);

  const glyphA = font.glyphs.get(65)!;
  assert.ok(glyphA.polylines.length >= 3, 'A has main strokes, subshape bar, and bulge arc');
  assert.ok(glyphA.advanceX > 0.5);

  const layout = layoutShxText(font, 'AB', 10, 1.2, 15);
  assert.equal(layout.missingCount, 0);
  assert.ok(layout.polylines.length >= 4);
  assert.ok(layout.width > 12);

  // Missing Unicode / Bengali glyph increments missingCount cleanly
  const mixed = layoutShxText(font, 'Aক', 10, 1, 0);
  assert.equal(mixed.missingCount, 1);
});

test('parseShxFont parses classic shapes 1.0 polyline opcode 0x09 and bigfont 1.0 octant arc 0x0A', () => {
  const shapesFont = parseShxFont(buildShapesBuffer(), 'TestShapes.shx');
  assert.equal(shapesFont.format, 'shapes');
  assert.equal(shapesFont.above, 8);
  const gH = shapesFont.glyphs.get(72);
  assert.ok(gH);
  assert.ok(gH.polylines.length >= 1);
  assert.ok(gH.polylines[0].length >= 5);

  const bigFont = parseShxFont(buildBigFontBuffer(), 'TestBig.shx');
  assert.equal(bigFont.format, 'bigfont');
  assert.equal(bigFont.above, 10);
  const gO = bigFont.glyphs.get(79);
  assert.ok(gO);
  assert.ok(gO.polylines[0].length >= 8, 'octant arc tessellated into smooth polyline');
});

test('registerShxFont and registerUploadedCadFont resolve stems and emit vector strokes in PDF', async () => {
  const buf = buildUnifontBuffer();
  const res = await registerUploadedCadFont('C:\\Fonts\\MYVECTOR.SHX', buf);
  assert.equal(res.isShx, true);
  assert.equal(res.format, 'unifont');
  assert.ok((res.glyphCount ?? 0) >= 3);

  const found = getShxFont('myvector.shx');
  assert.ok(found);
  assert.ok(getRegisteredShxFonts().length >= 1);

  // Re-register explicitly to verify standalone API
  registerShxFont(found);

  const doc = createBlankMetricDocument();
  doc.textStyles = [
    {
      id: 'txt_shx_test',
      name: 'SHX_TEST',
      fontFamily: res.fontFamily,
      fontName: 'MYVECTOR.SHX',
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
      id: 't_shx',
      type: 'text',
      layerId: '0',
      color: '#000000',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      position: { x: 10, y: 20 },
      height: 10,
      text: 'AB',
      rotation: 0,
      align: 'left',
      styleId: 'txt_shx_test',
    },
    {
      id: 't_fallback',
      type: 'text',
      layerId: '0',
      color: '#000000',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      position: { x: 10, y: 5 },
      height: 10,
      text: 'XYZ',
      rotation: 0,
      align: 'left',
      styleId: 'txt_shx_test',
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
  const pdfText = new TextDecoder().decode(pdfBytes);

  // 'AB' is completely covered by SHX font -> rendered as vector strokes, NOT as "(AB) Tj"
  assert.ok(!pdfText.includes('(AB) Tj'), 'SHX-covered text must emit vector strokes instead of Tj');
  assert.ok(pdfText.includes('1 J 1 j'), 'SHX stroke block sets round cap/join');
  // 'XYZ' has missing glyphs -> gracefully falls back to PDF text Tj
  assert.ok(pdfText.includes('(XYZ) Tj'), 'missing glyphs fall back to standard PDF text');
});
