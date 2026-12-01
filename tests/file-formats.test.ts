import test from 'node:test';
import assert from 'node:assert/strict';
import { createBuildingPlanDocument } from '../src/engine/templates';
import { cleanAutoCadText, exportToDxf, importFromDxf } from '../src/engine/dxf';
import { importDxfViaLibreDwg, isBinaryDxf, mapDwgDatabaseToDocument } from '../src/engine/dwg';
import { exportToSvg, importFromSvg } from '../src/engine/svgExchange';
import { resolveCommandInput } from '../src/engine/commands';

test('DXF enhancements handle $INSUNITS, LWPOLYLINE bulge curves, SOLID, MLINE, and MTEXT formatting', () => {
  assert.equal(cleanAutoCadText('{\\fArial|b1;Room 1\\P120%%d %%c900 %%p5}'), 'Room 1\n120° Ø900 ±5');

  const dxf = [
    '0', 'SECTION',
    '2', 'HEADER',
    '9', '$INSUNITS',
    '70', '6',
    '0', 'ENDSEC',
    '0', 'SECTION',
    '2', 'ENTITIES',
    '0', 'LWPOLYLINE',
    '8', 'WALL',
    '90', '2',
    '70', '0',
    '10', '0', '20', '0', '42', '1',
    '10', '100', '20', '0', '42', '0',
    '0', 'SOLID',
    '8', 'FILL',
    '10', '0', '20', '0',
    '11', '50', '21', '0',
    '12', '0', '22', '50',
    '13', '50', '23', '50',
    '0', 'MLINE',
    '8', 'WALL',
    '40', '250',
    '71', '0',
    '11', '0', '21', '100',
    '11', '300', '21', '100',
    '0', 'MTEXT',
    '8', 'TEXT',
    '10', '10', '20', '20',
    '40', '150', '41', '800',
    '1', '{\\fSimplex;Note A\\PLine B}',
    '0', 'ENDSEC',
    '0', 'EOF',
  ].join('\n');

  const res = importFromDxf(dxf, 'Site.dxf');
  assert.ok(res.document);
  assert.equal(res.document.settings.units, 'm');
  assert.equal(res.document.entities.length, 4);

  const bulged = res.document.entities[0];
  assert.equal(bulged.type, 'polyline');
  if (bulged.type === 'polyline') {
    assert.ok(bulged.points.length > 4, 'Bulge=1 semicircular arc should tessellate into smooth polyline vertices');
  }

  const mline = res.document.entities[2];
  assert.equal(mline.type, 'mline');

  const mtxt = res.document.entities[3];
  assert.equal(mtxt.type, 'mtext');
  if (mtxt.type === 'mtext') {
    assert.equal(mtxt.text, 'Note A\nLine B');
  }
});

test('SVG vector export and import round-trips geometry, paths, and layers cleanly', () => {
  const doc = createBuildingPlanDocument();
  const { svgText, exportedEntities } = exportToSvg(doc, { background: 'dark' });
  assert.ok(svgText.includes('<svg'));
  assert.ok(svgText.includes('data-layer="A-WALL"'));
  assert.ok(exportedEntities >= 20);

  const customSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
    <g id="layer-STEEL" data-layer="STEEL">
      <line x1="0" y1="0" x2="200" y2="0" stroke="#38bdf8" />
      <rect x="20" y="30" width="80" height="40" stroke="#ef4444" />
      <circle cx="150" cy="150" r="25" stroke="#22c55e" />
      <path d="M 10 200 L 100 200 C 120 200 130 230 150 230 Z" stroke="#facc15" />
      <text x="50" y="90" font-size="18">BEAM-B1</text>
    </g>
  </svg>`;

  const imported = importFromSvg(customSvg, 'Detail.svg');
  assert.ok(imported.document);
  assert.ok(imported.document.layers.some((l) => l.name === 'STEEL'));
  assert.equal(imported.document.entities.length, 5);
  assert.equal(imported.document.entities[4].type, 'text');
});

test('LibreDWG WebAssembly parses DXF stream and maps DWG database entities accurately', async () => {
  const doc = createBuildingPlanDocument();
  const dxfReport = exportToDxf(doc);
  assert.ok(dxfReport.dxfText);

  const imported = await importDxfViaLibreDwg(dxfReport.dxfText, 'Building_Plan.dwg');
  assert.ok(imported.document);
  assert.ok(imported.importedEntities >= 20);
  assert.ok(imported.document.layers.some((l) => l.name === 'A-WALL'));

  // Verify unit mapping, radian->degree conversion on TEXT/INSERT, and binary DXF detection
  const binSig = new TextEncoder().encode('AutoCAD Binary DXF\r\n\x1a\0');
  assert.equal(isBinaryDxf(binSig), true);
  assert.equal(isBinaryDxf(new TextEncoder().encode('0\nSECTION\n')), false);

  const mapped = mapDwgDatabaseToDocument(
    {
      header: { INSUNITS: 6, ACADVER: 'AC1032' },
      tables: {
        LAYER: {
          entries: [
            {
              name: 'GRID',
              standardFlag: 0,
              colorIndex: 4,
              color: 0x22d3ee,
              transparency: 0,
              lineType: 'CENTER',
              frozen: false,
              off: false,
              frozenInNew: false,
              locked: false,
              plotFlag: 1,
              lineweight: 25,
            } as never,
          ],
        } as never,
        BLOCK_RECORD: { entries: [] } as never,
        APPID: { entries: [] } as never,
        DIMSTYLE: { entries: [] } as never,
        LTYPE: { entries: [] } as never,
        STYLE: { entries: [] } as never,
        VPORT: { entries: [] } as never,
      },
      objects: {} as never,
      classes: [],
      entities: [
        {
          type: 'TEXT',
          layer: 'GRID',
          startPoint: { x: 10, y: 20 },
          text: 'AXIS-A',
          textHeight: 200,
          rotation: Math.PI / 2,
          colorIndex: 256,
          transparencyType: 0,
          handle: '1',
          ownerBlockRecordSoftId: '0',
        } as never,
      ],
    },
    'Bridge.dwg',
    'R2018'
  );
  assert.ok(mapped.document);
  assert.equal(mapped.document.settings.units, 'm');
  assert.equal(mapped.document.entities.length, 1);
  const txt = mapped.document.entities[0];
  assert.equal(txt.type, 'text');
  if (txt.type === 'text') {
    assert.ok(Math.abs(txt.rotation - 90) < 1e-4);
  }

  // Command aliases resolve properly
  assert.equal(resolveCommandInput('DXFOUT')?.id, 'DXFOUT');
  assert.equal(resolveCommandInput('SVGOUT')?.id, 'SVGOUT');
  assert.equal(resolveCommandInput('PNGOUT')?.id, 'PNGOUT');
  assert.equal(resolveCommandInput('DWG')?.id, 'DWG');
});
