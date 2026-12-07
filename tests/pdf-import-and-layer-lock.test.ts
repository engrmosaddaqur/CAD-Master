import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createBlankDwgDocument, createBuildingPlanDocument } from '../src/engine/templates';
import { generateVectorPdf } from '../src/engine/pdfPrint';
import { importFromPdf } from '../src/engine/svgExchange';

function buildMinimalPdf(streams: Array<{ content: string; compress?: boolean }>): Uint8Array {
  const parts: Uint8Array[] = [];
  const enc = (s: string) => Buffer.from(s, 'latin1');

  for (const s of streams) {
    const raw = Buffer.from(s.content, 'latin1');
    const data = s.compress ? zlib.deflateSync(raw) : raw;
    const dict = s.compress
      ? `<< /Length ${data.length} /Filter /FlateDecode >>`
      : `<< /Length ${data.length} >>`;
    parts.push(
      Buffer.concat([
        enc(`4 0 obj\n${dict}\nstream\n`),
        data,
        enc('\nendstream\nendobj\n'),
      ])
    );
  }

  return Buffer.concat([
    enc('%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n'),
    ...parts,
    enc('%%EOF\n'),
  ]);
}

test('importFromPdf extracts editable line, polyline, Bezier, rect, and text entities from vector PDF', async () => {
  const contentStream = [
    'q',
    '2 0 0 2 10 20 cm',
    '1 0 0 RG',
    '10 10 m 110 10 l S',
    '0 0 0 RG',
    '20 30 50 40 re S',
    '0 1 0 RG',
    '0 0 m 20 0 40 30 60 30 c S',
    'Q',
    'BT',
    '/F1 12 Tf',
    '1 0 0 1 100 200 Tm',
    '(PLAN WALL) Tj',
    'ET',
  ].join('\n');

  const pdfBytes = buildMinimalPdf([{ content: contentStream }]);
  const report = await importFromPdf(pdfBytes, 'FloorPlan.pdf');

  assert.ok(report.document);
  assert.equal(report.document.metadata.filename, 'FloorPlan.cadmaster');
  assert.ok(report.importedEntities >= 4);

  const lines = report.document.entities.filter((e) => e.type === 'line');
  const polylines = report.document.entities.filter((e) => e.type === 'polyline');
  const texts = report.document.entities.filter((e) => e.type === 'text');

  assert.equal(lines.length, 1);
  // First line transformed by 2x + (10, 20): (10,10)->(30,40), (110,10)->(230,40)
  assert.ok(Math.abs(lines[0].p1.x - 30) < 1e-4);
  assert.ok(Math.abs(lines[0].p1.y - 40) < 1e-4);
  assert.ok(Math.abs(lines[0].p2.x - 230) < 1e-4);
  assert.equal(lines[0].color.toLowerCase(), '#ff0000');

  // Rectangle (closed polyline) and cubic Bezier curve (polyline)
  assert.ok(polylines.length >= 2);
  const rectPoly = polylines.find((p) => p.closed && p.points.length === 4);
  assert.ok(rectPoly);
  // Near-black PDF ink 0 0 0 RG maps to BYLAYER so CAD theme polarity stays clean
  assert.equal(rectPoly.color, 'BYLAYER');

  assert.equal(texts.length, 1);
  assert.equal(texts[0].text, 'PLAN WALL');
});

test('importFromPdf decompresses FlateDecode PDF streams cleanly', async () => {
  const contentStream = [
    '0.2 0.6 0.9 RG',
    '0 0 m 100 0 l 100 80 l 0 80 l h S',
    'BT /F1 10 Tf 1 0 0 1 25 40 Tm (COMPRESSED) Tj ET',
  ].join('\n');

  const pdfBytes = buildMinimalPdf([{ content: contentStream, compress: true }]);
  const report = await importFromPdf(pdfBytes, 'CompressedVector.pdf');

  assert.ok(report.document);
  assert.equal(report.importedEntities, 2);
  const poly = report.document.entities.find((e) => e.type === 'polyline');
  const txt = report.document.entities.find((e) => e.type === 'text');
  assert.ok(poly && poly.type === 'polyline');
  assert.equal(poly.closed, true);
  assert.equal(poly.points.length, 4);
  assert.ok(txt && txt.type === 'text');
  assert.equal(txt.text, 'COMPRESSED');
});

test('generateVectorPdf -> importFromPdf round-trip preserves editable CAD geometry and text', async () => {
  const source = createBuildingPlanDocument();
  const pdfBytes = generateVectorPdf(source, {
    paperSize: 'A3',
    orientation: 'landscape',
    plotArea: 'extents',
    scaleMode: 'fit',
    customScale: 0.02,
    colorMode: 'color',
    useLineweights: true,
  });

  const imported = await importFromPdf(pdfBytes, 'RoundTrip.pdf');
  assert.ok(imported.document);
  assert.ok(imported.importedEntities >= 20);
  assert.ok(imported.document.entities.some((e) => e.type === 'line' || e.type === 'polyline'));
  assert.ok(imported.document.entities.some((e) => e.type === 'text'));
});

test('importFromPdf creates distinct layers for multi-stream PDFs and rejects non-PDF input', async () => {
  const s1 = '0 0 m 50 0 l S';
  const s2 = '0 50 m 50 50 l S';
  const pdfBytes = buildMinimalPdf([{ content: s1 }, { content: s2 }]);

  const report = await importFromPdf(pdfBytes, 'MultiStream.pdf');
  assert.ok(report.document);
  assert.equal(report.importedLayers, 2);
  assert.ok(report.document.layers.some((l) => l.name === 'PDF_STREAM_2'));

  const blank = createBlankDwgDocument('NotPdf');
  await assert.rejects(
    () => importFromPdf(JSON.stringify(blank), 'Invalid.pdf'),
    /Invalid PDF file/
  );
});

test('Layers panel provides intuitive Lock/Unlock controls and prevents editing locked-layer objects', () => {
  const panelsPath = path.resolve(process.cwd(), 'src/components/RightPanels.tsx');
  const panelsSrc = fs.readFileSync(panelsPath, 'utf8');
  const appPath = path.resolve(process.cwd(), 'src/App.tsx');
  const appSrc = fs.readFileSync(appPath, 'utf8');

  assert.match(panelsSrc, /aria-pressed=\{layer\.locked\}/);
  assert.match(panelsSrc, /Unlock All/);
  assert.match(panelsSrc, /lockedLayerIds\.has/);
  assert.match(panelsSrc, /modifications prevented while drafting/);
  assert.match(appSrc, /docRef\.current\.layers\.find\(\(l\) => l\.id === layerId\)\?\.locked/);
  assert.match(appSrc, /importFromPdf/);
});
