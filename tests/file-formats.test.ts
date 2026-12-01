import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createBuildingPlanDocument, DEFAULT_DIM_STYLES } from '../src/engine/templates';
import { cleanAutoCadText, exportToDxf, importFromDxf } from '../src/engine/dxf';
import { importDxfViaLibreDwg, isBinaryDxf, mapDwgDatabaseToDocument } from '../src/engine/dwg';
import { exportToSvg, importFromSvg } from '../src/engine/svgExchange';
import { resolveCommandInput } from '../src/engine/commands';
import { detectClosedLoopsFromEntities, distanceToEntity, getDimensionGeometry } from '../src/engine/math';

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
  assert.equal(resolveCommandInput('TEXTEDIT')?.id, 'TEXTEDIT');
  assert.equal(resolveCommandInput('ED')?.id, 'TEXTEDIT');
  assert.equal(resolveCommandInput('DDEDIT')?.id, 'TEXTEDIT');
  assert.equal(resolveCommandInput('TEDIT')?.id, 'TEXTEDIT');
});

test('Dimension text placement defaults to centered and getDimensionGeometry centers text between both side lines', () => {
  assert.ok(DEFAULT_DIM_STYLES.length >= 2);
  for (const style of DEFAULT_DIM_STYLES) {
    assert.equal(style.textPlacement, 'centered');
  }

  // Even if textPos was offset horizontally toward p2 during pick, textCenter sits strictly halfway between d1 and d2
  const horizGeom = getDimensionGeometry({
    id: 'dim-h',
    type: 'dimension',
    subtype: 'linear',
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    p1: { x: 0, y: 0 },
    p2: { x: 1000, y: 0 },
    textPos: { x: 820, y: 400 },
    styleId: 'ISO-25',
  });
  assert.equal(horizGeom.linearAxis, 'horizontal');
  assert.deepEqual(horizGeom.d1, { x: 0, y: 400 });
  assert.deepEqual(horizGeom.d2, { x: 1000, y: 400 });
  assert.deepEqual(horizGeom.textCenter, { x: 500, y: 400 });
  assert.equal(horizGeom.segments.length, 3);

  // Rotated text hit-testing covers the rotated glyph box cleanly
  const rotDist = distanceToEntity(
    { x: 100, y: 250 },
    {
      id: 'txt-rot',
      type: 'text',
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      position: { x: 100, y: 100 },
      text: 'NORTH ELEVATION',
      height: 50,
      rotation: 90,
      align: 'left',
      styleId: 'Standard',
    }
  );
  assert.ok(rotDist < 5, `Expected rotated text hit distance near 0, got ${rotDist}`);
});

test('Packaging & GitHub CI artifacts are properly configured for Electron, Android Capacitor, and npm ci', () => {
  const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8'));
  assert.equal(pkg.main, 'electron/main.cjs');
  assert.ok(fs.existsSync(path.resolve('package-lock.json')));
  assert.ok(fs.existsSync(path.resolve('.npmrc')));
  assert.ok(fs.existsSync(path.resolve('assets/icons/icon.png')));

  // Android Capacitor 7 requires JSON config when TypeScript 7 is installed (avoids ts.ModuleKind.CommonJS TypeError)
  assert.ok(fs.existsSync(path.resolve('capacitor.config.json')));
  assert.equal(fs.existsSync(path.resolve('capacitor.config.ts')), false);
  const capCfg = JSON.parse(fs.readFileSync(path.resolve('capacitor.config.json'), 'utf8'));
  assert.equal(capCfg.webDir, 'dist');

  // Windows Electron Builder config excludes dev node_modules native rebuilds
  const ebYml = fs.readFileSync(path.resolve('electron-builder.yml'), 'utf8');
  assert.ok(ebYml.includes('npmRebuild: false'));
  assert.ok(ebYml.includes('assets/icons/icon.png'));

  // Android GitHub workflow avoids deprecated setup-android@v3, accepts SDK 35 licenses, and signs APK
  const androidWf = fs.readFileSync(path.resolve('.github/workflows/android-build.yml'), 'utf8');
  assert.equal(androidWf.includes('android-actions/setup-android@v3'), false);
  assert.ok(androidWf.includes('platforms;android-35'));
  assert.ok(androidWf.includes('build-tools;35.0.0'));
  assert.ok(androidWf.includes('apksigner'));
  assert.ok(androidWf.includes('CAD-Master-Android.apk'));

  // Release workflow publishes direct downloadable assets on main pushes and tags
  const releaseWf = fs.readFileSync(path.resolve('.github/workflows/release.yml'), 'utf8');
  assert.ok(releaseWf.includes('softprops/action-gh-release@v2'));
  assert.ok(releaseWf.includes('branches: [main, master]'));
});

test('Closed-loop detector computes rectangle width, height, and area from 4 separate lines', () => {
  const mkLine = (id: string, x1: number, y1: number, x2: number, y2: number) => ({
    id,
    type: 'line' as const,
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'BYLAYER' as const,
    lineweight: -1,
    transparency: 0,
    p1: { x: x1, y: y1 },
    p2: { x: x2, y: y2 },
  });
  const loops = detectClosedLoopsFromEntities([
    mkLine('l1', 0, 0, 4000, 0),
    mkLine('l2', 4000, 0, 4000, 3000),
    mkLine('l3', 4000, 3000, 0, 3000),
    mkLine('l4', 0, 3000, 0, 0),
  ]);
  assert.equal(loops.length, 1);
  assert.equal(loops[0].isRectangle, true);
  assert.equal(loops[0].area, 12000000);
  assert.equal(loops[0].perimeter, 14000);
});
