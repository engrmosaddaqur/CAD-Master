import test from 'node:test';
import assert from 'node:assert/strict';
import { createBuildingPlanDocument } from '../src/engine/templates';
import { exportToDxf, importFromDxf, parseNativeDocument, serializeNativeDocument } from '../src/engine/dxf';
import { generateVectorPdf } from '../src/engine/pdfPrint';

test('Native .cadmaster serialization and deserialization preserves full document integrity', () => {
  const doc = createBuildingPlanDocument();
  const json = serializeNativeDocument(doc);
  const parsed = parseNativeDocument(json);
  assert.equal(parsed.entities.length, doc.entities.length);
  assert.equal(parsed.layers.length, doc.layers.length);
  assert.equal(parsed.metadata.filename, 'Building_Plan.cadmaster');
  assert.ok(Object.keys(parsed.blocks).includes('DOOR_900'));
});

test('ASCII DXF export and re-import preserves layers, blocks, and geometry counts', () => {
  const doc = createBuildingPlanDocument();
  const exported = exportToDxf(doc);
  assert.ok(exported.dxfText);
  assert.ok(exported.dxfText.includes('AC1015'));
  assert.ok(exported.dxfText.includes('$EXTMIN'));
  assert.ok(exported.dxfText.includes('$EXTMAX'));
  assert.ok(exported.dxfText.includes('A-WALL'));
  assert.ok(exported.dxfText.includes('DOOR_900'));

  const reimported = importFromDxf(exported.dxfText, 'Building_Plan.dxf');
  assert.ok(reimported.document);
  assert.ok(reimported.importedEntities >= 25);
  assert.ok(reimported.document.layers.some((l) => l.name === 'A-WALL'));
  assert.ok(Object.keys(reimported.document.blocks).includes('DOOR_900'));
});

test('DXF export includes polygon and hatch entities cleanly', () => {
  const doc = createBuildingPlanDocument();
  doc.entities.push(
    {
      id: 'poly_test',
      type: 'polygon',
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      center: { x: 1000, y: 1000 },
      radius: 400,
      sides: 6,
      rotation: 0,
      inscribed: true,
    },
    {
      id: 'hatch_test',
      type: 'hatch',
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      boundary: [
        { x: 0, y: 0 },
        { x: 500, y: 0 },
        { x: 500, y: 500 },
        { x: 0, y: 500 },
      ],
      pattern: 'BRICK',
      scale: 150,
      angle: 0,
    }
  );
  const exported = exportToDxf(doc);
  assert.ok(exported.dxfText);
  assert.ok(exported.dxfText.includes('LWPOLYLINE'));
  assert.ok(exported.dxfText.includes('HATCH'));
  const reimported = importFromDxf(exported.dxfText, 'Shapes.dxf');
  assert.ok(reimported.document);
  assert.ok(reimported.document.entities.some((e) => e.type === 'hatch'));
});

test('Vector PDF 1.4 generator produces valid PDF structure with xref and vector paths', () => {
  const doc = createBuildingPlanDocument();
  const pdfBytes = generateVectorPdf(doc, {
    paperSize: 'A3',
    orientation: 'landscape',
    plotArea: 'extents',
    scaleMode: 'fit',
    customScale: 0.02,
    colorMode: 'color',
    useLineweights: true,
  });
  const text = new TextDecoder().decode(pdfBytes);
  assert.ok(text.startsWith('%PDF-1.4\n'));
  assert.ok(text.includes('/Type /Page'));
  assert.ok(text.includes('xref'));
  assert.ok(text.trimEnd().endsWith('%%EOF'));
  assert.ok(pdfBytes.length > 2000);
});
