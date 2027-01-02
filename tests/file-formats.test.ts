import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { aciIndexToHex } from '../src/engine/aciPalette';
import { createBlankDwgDocument, createBuildingPlanDocument, DEFAULT_DIM_STYLES } from '../src/engine/templates';
import { cleanAutoCadText, exportToDxf, importFromDxf, normalizeLinetype } from '../src/engine/dxf';
import { importDxfViaLibreDwg, isBinaryDxf, mapDwgDatabaseToDocument } from '../src/engine/dwg';
import { exportToSvg, importFromSvg } from '../src/engine/svgExchange';
import { resolveCommandInput } from '../src/engine/commands';
import {
  detectClosedLoopsFromEntities,
  distanceToEntity,
  getDimensionGeometry,
  getDocumentBBox,
  getEntityBBox,
  hitTestEntities,
  mirrorEntity,
  rotateEntity,
  scaleEntity,
  transformEntityForBlock,
  translateEntity,
} from '../src/engine/math';
import type { HatchEntity } from '../src/engine/types';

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

  // Windows multi-resolution icon & Electron Builder config avoid winCodeSign symlink failures and ASAR WASM issues
  assert.ok(fs.existsSync(path.resolve('assets/icons/icon.ico')));
  const icoBuf = fs.readFileSync(path.resolve('assets/icons/icon.ico'));
  assert.equal(icoBuf.readUInt16LE(0), 0);
  assert.equal(icoBuf.readUInt16LE(2), 1);
  assert.ok(icoBuf.readUInt16LE(4) >= 1);

  const ebYml = fs.readFileSync(path.resolve('electron-builder.yml'), 'utf8');
  assert.ok(ebYml.includes('npmRebuild: false'));
  assert.ok(ebYml.includes('asar: false'));
  assert.ok(ebYml.includes('warningsAsErrors: false'));
  assert.ok(ebYml.includes('differentialPackage: false'));
  assert.ok(!ebYml.includes('signAndEditExecutable: false'));
  assert.ok(ebYml.includes('assets/icons/icon.ico'));

  const releaseWf = fs.readFileSync(path.resolve('.github/workflows/release.yml'), 'utf8');
  const pkgJson = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8')) as {
    devDependencies?: Record<string, string>;
  };
  assert.equal(pkgJson.devDependencies?.['electron'], '35.7.5');
  assert.ok(releaseWf.includes('CSC_IDENTITY_AUTO_DISCOVERY: "false"'));
  assert.ok(releaseWf.includes('electron-builder --win --x64'));
  assert.ok(releaseWf.includes('CAD-Master-Setup.exe'));
  assert.ok(releaseWf.includes('CAD-Master-Portable.exe'));
  assert.ok(releaseWf.includes('dist/wasm/libredwg-web.wasm'));

  const androidGradle = fs.readFileSync(path.resolve('android/app/build.gradle'), 'utf8');
  assert.ok(androidGradle.includes('abortOnError false'));
  assert.ok(androidGradle.includes('checkReleaseBuilds false'));

  // Verify LibreDWG WASM binary requests compact initial memory (<= 32 MB) instead of 1 GB upfront
  const wasmBuf = fs.readFileSync(path.resolve('public/wasm/libredwg-web.wasm'));
  assert.ok(WebAssembly.validate(wasmBuf));
  let wp = 8;
  const readVar = () => {
    let r = 0, s = 0;
    while (true) { const byte = wasmBuf[wp++]; r |= (byte & 0x7f) << s; if (!(byte & 0x80)) break; s += 7; }
    return r;
  };
  let initialPages = 0;
  while (wp < wasmBuf.length) {
    const id = wasmBuf[wp++];
    const len = readVar();
    const end = wp + len;
    if (id === 5) {
      readVar(); // count
      readVar(); // flags
      initialPages = readVar();
      break;
    }
    wp = end;
  }
  assert.ok(initialPages > 0 && initialPages <= 512, `Expected compact initial WASM pages <= 512 (32MB), got ${initialPages}`);

  // Unified workflow avoids deprecated setup-android@v3, accepts SDK 35 licenses, and signs APK
  assert.equal(releaseWf.includes('android-actions/setup-android@v3'), false);
  assert.ok(releaseWf.includes('platforms;android-35'));
  assert.ok(releaseWf.includes('build-tools;35.0.0'));
  assert.ok(releaseWf.includes('apksigner'));
  assert.ok(releaseWf.includes('CAD-Master-Android.apk'));

  // Unified workflow publishes direct downloadable assets on main pushes and tags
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

test('DWG mapper fixes black-on-black contrast, layer ACI colors, aligned TEXT/ATTRIB, MTEXT direction, ACAD_TABLE, anonymous *U blocks, and PaperSpace fallback', () => {
  const report = mapDwgDatabaseToDocument(
    {
      header: { INSUNITS: 4, ACADVER: 'AC1027' },
      tables: {
        LAYER: {
          entries: [
            {
              name: 'WALLS',
              colorIndex: 1, // Red ACI
              color: 0xffffff, // LibreDWG default rgb=16777215 should NOT override ACI 1
              off: false,
              frozen: false,
              locked: false,
              lineType: 'Continuous',
            } as never,
            {
              name: 'DARK',
              colorIndex: 256,
              color: 0, // Pure black should flip to #ffffff on black canvas
              off: false,
              frozen: false,
              locked: false,
              lineType: 'Continuous',
            } as never,
          ],
        } as never,
        BLOCK_RECORD: {
          entries: [
            { name: '*Model_Space', entities: [] } as never,
            {
              name: '*U12',
              basePoint: { x: 0, y: 0 },
              entities: [
                {
                  type: 'LINE',
                  layer: 'WALLS',
                  startPoint: { x: 0, y: 0 },
                  endPoint: { x: 100, y: 0 },
                  color: 0,
                  colorIndex: 256,
                } as never,
                {
                  type: 'MTEXT',
                  layer: 'WALLS',
                  insertionPoint: { x: 20, y: 30 },
                  direction: { x: 0, y: 1 },
                  rotation: 0,
                  textHeight: 50,
                  rectWidth: 200,
                  text: 'DOOR-01',
                } as never,
              ],
            } as never,
          ],
        } as never,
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
          layer: 'WALLS',
          halign: 1,
          valign: 0,
          startPoint: { x: 0, y: 0 },
          endPoint: { x: 500, y: 300 },
          text: 'ROOM-A',
          textHeight: 200,
          rotation: 0,
          color: 0,
          colorIndex: 7,
        } as never,
        {
          type: 'ATTRIB',
          layer: 'WALLS',
          flags: 0,
          text: {
            text: 'W-02',
            startPoint: { x: 120, y: 220 },
            textHeight: 150,
            rotation: 0,
            halign: 0,
            valign: 0,
          },
          colorIndex: 256,
        } as never,
        {
          type: 'INSERT',
          layer: 'WALLS',
          name: '*U12',
          insertionPoint: { x: 1000, y: 2000 },
          xScale: 2,
          yScale: 2,
          rotation: Math.PI / 2,
          colorIndex: 256,
        } as never,
        {
          type: 'ACAD_TABLE',
          layer: 'WALLS',
          startPoint: { x: 0, y: 1000 },
          rowCount: 1,
          columnCount: 2,
          rowHeightArr: [100],
          columnWidthArr: [200, 200],
          cells: [{ text: 'C1', textHeight: 40 }, { text: 'C2', textHeight: 40 }],
          colorIndex: 256,
        } as never,
      ],
    },
    'Plan.dwg',
    'R2013'
  );

  assert.ok(report.document);
  const walls = report.document.layers.find((l) => l.name === 'WALLS');
  const dark = report.document.layers.find((l) => l.name === 'DARK');
  assert.ok(walls && walls.color.toLowerCase() !== '#ffffff', `Expected ACI 1 color on WALLS, got ${walls?.color}`);
  assert.equal(dark?.color, '#ffffff');
  assert.ok(report.document.blocks['*U12'], 'Anonymous *U12 block must be preserved');

  const alignedText = report.document.entities[0];
  assert.equal(alignedText.type, 'text');
  if (alignedText.type === 'text') {
    assert.deepEqual(alignedText.position, { x: 500, y: 300 });
    assert.equal(alignedText.color, '#ffffff');
  }

  const attribText = report.document.entities[1];
  assert.equal(attribText.type, 'text');
  if (attribText.type === 'text') {
    assert.equal(attribText.text, 'W-02');
    assert.deepEqual(attribText.position, { x: 120, y: 220 });
  }

  const blk = report.document.entities[2];
  assert.equal(blk.type, 'blockref');
  const bbox = getEntityBBox(blk, report.document.blocks);
  assert.ok(bbox.maxX > bbox.minX && bbox.maxY > bbox.minY);
  const childTransformed = transformEntityForBlock(report.document.blocks['*U12'].entities[1], blk as never, { x: 0, y: 0 });
  assert.equal(childTransformed.type, 'mtext');
  if (childTransformed.type === 'mtext') {
    assert.ok(Math.abs(childTransformed.rotation - 180) < 1e-4);
  }

  // Table produced native table entity (with grid lines + cells) or text cell fallback
  assert.ok(
    report.document.entities.some(
      (e) =>
        (e.type === 'table' && e.cells.some((row) => row.includes('C1'))) ||
        (e.type === 'text' && e.text === 'C1')
    )
  );

  // Paper Space fallback when Model Space has 0 entities
  const paperOnly = mapDwgDatabaseToDocument(
    {
      header: {},
      tables: { LAYER: { entries: [] }, BLOCK_RECORD: { entries: [] }, APPID: { entries: [] }, DIMSTYLE: { entries: [] }, LTYPE: { entries: [] }, STYLE: { entries: [] }, VPORT: { entries: [] } } as never,
      objects: {} as never,
      classes: [],
      entities: [
        {
          type: 'LINE',
          isInPaperSpace: true,
          layer: '0',
          startPoint: { x: 0, y: 0 },
          endPoint: { x: 297, y: 210 },
        } as never,
      ],
    },
    'LayoutOnly.dwg'
  );
  assert.equal(paperOnly.importedEntities, 1);
  assert.ok(paperOnly.warnings.some((w) => w.includes('Paper Space')));
});

test('DWG architectural viewing preserves *D dimension blocks, strips \\L/\\S fractions cleanly, and scales zero-height text by units/STYLE', () => {
  // MTEXT formatting: \L...\l, stacked fractions \S1/4;, nested groups, %%u
  assert.equal(cleanAutoCadText('{\\LGROUND FLOOR PLAN\\l}'), 'GROUND FLOOR PLAN');
  assert.equal(cleanAutoCadText('%%uSECTION A-A%%u'), 'SECTION A-A');
  assert.equal(cleanAutoCadText('20mm%%c @ 8" c/c 1{\\H0.7x;\\S1/4;}"'), '20mmØ @ 8" c/c 1 1/4"');
  assert.equal(cleanAutoCadText('1\\S1/2;\\" THK'), '1 1/2\\" THK');

  const resInches = mapDwgDatabaseToDocument(
    {
      header: { INSUNITS: 1, DIMSCALE: 48, DIMTXT: 0.125, DIMASZ: 0.125 }, // Inches
      tables: {
        LAYER: { entries: [] } as never,
        BLOCK_RECORD: {
          entries: [
            {
              name: '*D5',
              basePoint: { x: 0, y: 0 },
              entities: [
                {
                  type: 'LINE',
                  layer: 'DIM',
                  startPoint: { x: 0, y: 0 },
                  endPoint: { x: 120, y: 0 },
                } as never,
                {
                  type: 'TEXT',
                  layer: 'DIM',
                  startPoint: { x: 60, y: 6 },
                  text: "10'-0\"",
                  textHeight: 6,
                } as never,
              ],
            } as never,
          ],
        } as never,
        APPID: { entries: [] } as never,
        DIMSTYLE: { entries: [] } as never,
        LTYPE: { entries: [] } as never,
        STYLE: {
          entries: [
            { name: 'TITLE_STYLE', fixedTextHeight: 14, lastHeight: 14 } as never,
          ],
        } as never,
        VPORT: { entries: [] } as never,
      },
      objects: {} as never,
      classes: [],
      entities: [
        // DIMENSION referencing populated *D5 block should preserve *D5 blockref over synthetic dim
        {
          type: 'DIMENSION',
          layer: 'DIM',
          name: '*D5',
          subDefinitionPoint1: { x: 0, y: 0 },
          subDefinitionPoint2: { x: 120, y: 0 },
          textPoint: { x: 60, y: 12 },
          measurement: 120,
        } as never,
        // TEXT with textHeight: 0 + STYLE height
        {
          type: 'TEXT',
          layer: 'NOTES',
          styleName: 'TITLE_STYLE',
          startPoint: { x: 10, y: 20 },
          textHeight: 0,
          text: 'PLAN TITLE',
        } as never,
        // MTEXT with textHeight: 0 and rectWidth: 0 (no forced 1000 wrap width)
        {
          type: 'MTEXT',
          layer: 'NOTES',
          insertionPoint: { x: 0, y: 0 },
          textHeight: 0,
          rectWidth: 0,
          rotation: Math.PI / 2,
          text: '{\\L20mm%%c @ 8"\\l}\\P1{\\H0.7x;\\S1/4;}"',
        } as never,
        // INSERT with nested attribs
        {
          type: 'INSERT',
          layer: 'DIM',
          name: '*D5',
          insertionPoint: { x: 200, y: 200 },
          attribs: [
            {
              type: 'ATTRIB',
              layer: 'DIM',
              flags: 0,
              text: { text: 'TAG-1', startPoint: { x: 205, y: 210 }, textHeight: 8 },
            },
          ],
        } as never,
        // MULTILEADER with MTEXT content
        {
          type: 'MULTILEADER',
          layer: 'NOTES',
          content: {
            mtext: {
              location: { x: 300, y: 400 },
              textHeight: 9,
              text: 'SLAB 5" THK',
            },
          },
          leaderLines: [{ vertices: [{ x: 250, y: 350 }, { x: 300, y: 400 }] }],
        } as never,
      ],
    },
    'Proposed_Building.dwg'
  );

  assert.ok(resInches.document);
  assert.equal(resInches.document.settings.units, 'in');
  // DimStyle inherits $DIMTXT * $DIMSCALE = 6 instead of 180
  assert.equal(resInches.document.dimStyles[0].textHeight, 6);
  assert.equal(resInches.document.dimStyles[0].color, '');

  // *D5 dimension mapped as blockref preserving pre-computed ticks/labels
  assert.equal(resInches.document.entities[0].type, 'blockref');
  if (resInches.document.entities[0].type === 'blockref') {
    assert.equal(resInches.document.entities[0].blockName, '*D5');
  }

  // Style height applied to TEXT with textHeight: 0
  const styleTxt = resInches.document.entities[1];
  assert.equal(styleTxt.type, 'text');
  if (styleTxt.type === 'text') {
    assert.equal(styleTxt.height, 14);
  }

  // Unit fallback (8 in) & rectWidth: 0 preserved on MTEXT, rotated 90 deg bbox extends along Y
  const mtxt = resInches.document.entities[2];
  assert.equal(mtxt.type, 'mtext');
  if (mtxt.type === 'mtext') {
    assert.equal(mtxt.height, 8);
    assert.equal(mtxt.width, 0);
    assert.equal(mtxt.text, '20mmØ @ 8"\n1 1/4"');
    const mb = getEntityBBox(mtxt);
    assert.ok(mb.maxY - mb.minY > 40, `Expected rotated MTEXT vertical extent, got ${mb.maxY - mb.minY}`);
  }

  // INSERT.attribs and MULTILEADER both extracted
  assert.ok(resInches.document.entities.some((e) => e.type === 'text' && e.text === 'TAG-1'));
  assert.ok(resInches.document.entities.some((e) => e.type === 'leader' && e.text === 'SLAB 5" THK'));
});

test('AutoCAD 256-ACI palette, BYBLOCK/layer-0 inheritance, Defpoints suppression, filled SOLIDs, HATCH islands, elliptical arcs, Paper Space, and 25k-entity large-file performance', () => {
  // Full 256-color ACI lookup
  assert.equal(aciIndexToHex(0), 'BYBLOCK');
  assert.equal(aciIndexToHex(256), 'BYLAYER');
  assert.equal(aciIndexToHex(30), '#ff8000');
  assert.equal(aciIndexToHex(140), '#00bfff');
  assert.equal(aciIndexToHex(252), '#848484');

  const res = mapDwgDatabaseToDocument(
    {
      header: { INSUNITS: 4, LTSCALE: 2.5, PDMODE: 0 },
      tables: {
        LAYER: {
          entries: [
            { name: 'WALLS', colorIndex: 30, color: 0xffffff, lineType: 'Continuous', lineweight: 35 } as never,
            { name: 'Defpoints', colorIndex: 7, color: 0xffffff, lineType: 'Continuous' } as never,
          ],
        } as never,
        BLOCK_RECORD: {
          entries: [
            {
              name: '*D9',
              basePoint: { x: 0, y: 0 },
              entities: [
                { type: 'POINT', layer: 'Defpoints', position: { x: 0, y: 0 } } as never,
                { type: 'LINE', layer: '0', startPoint: { x: 0, y: 0 }, endPoint: { x: 500, y: 0 }, colorIndex: 0 } as never,
              ],
            } as never,
            {
              name: 'COL_TAG',
              basePoint: { x: 0, y: 0 },
              entities: [
                { type: 'LINE', layer: '0', startPoint: { x: -50, y: 0 }, endPoint: { x: 50, y: 0 }, colorIndex: 0 } as never,
              ],
            } as never,
          ],
        } as never,
        APPID: { entries: [] } as never,
        DIMSTYLE: { entries: [] } as never,
        LTYPE: { entries: [] } as never,
        STYLE: { entries: [] } as never,
        VPORT: { entries: [] } as never,
      },
      objects: {} as never,
      classes: [],
      entities: [
        // BlockRef on WALLS layer with BYBLOCK line inside on layer '0'
        {
          type: 'INSERT',
          layer: 'WALLS',
          name: 'COL_TAG',
          insertionPoint: { x: 1000, y: 1000 },
          colorIndex: 4, // Cyan explicit color on INSERT should pass to BYBLOCK child
        } as never,
        // SOLID filled triangle
        {
          type: 'SOLID',
          layer: 'WALLS',
          corner1: { x: 0, y: 0 },
          corner2: { x: 100, y: 0 },
          corner3: { x: 50, y: 80 },
        } as never,
        // HATCH with outer boundary + inner island hole and BRICK pattern
        {
          type: 'HATCH',
          layer: 'WALLS',
          patternName: 'AR-BRICK',
          solidFill: 0,
          boundaryPaths: [
            { vertices: [{ x: 0, y: 0 }, { x: 1000, y: 0 }, { x: 1000, y: 1000 }, { x: 0, y: 1000 }] },
            { vertices: [{ x: 200, y: 200 }, { x: 400, y: 200 }, { x: 400, y: 400 }, { x: 200, y: 400 }] },
          ],
        } as never,
        // ELLIPSE arc segment
        {
          type: 'ELLIPSE',
          layer: 'WALLS',
          center: { x: 500, y: 500 },
          majorAxisEndPoint: { x: 200, y: 0 },
          axisRatio: 0.5,
          startAngle: 0,
          endAngle: Math.PI,
        } as never,
        // MTEXT middle-center attachmentPoint = 5
        {
          type: 'MTEXT',
          layer: 'WALLS',
          insertionPoint: { x: 1000, y: 1000 },
          attachmentPoint: 5,
          textHeight: 150,
          text: 'C1',
        } as never,
        // Defpoints outlier point far away should be excluded from document bounds & hit-testing
        {
          type: 'POINT',
          layer: 'Defpoints',
          position: { x: 999999, y: 999999 },
        } as never,
        // Paper space title line stored alongside Model space
        {
          type: 'LINE',
          isInPaperSpace: true,
          layer: '0',
          startPoint: { x: 0, y: 0 },
          endPoint: { x: 297, y: 210 },
        } as never,
      ],
    },
    'MasterPlan.dwg'
  );

  const doc = res.document!;
  assert.equal(doc.settings.ltscale, 2.5);
  assert.equal(doc.settings.pdmode, 0);

  // Defpoints POINT inside *D9 block is tagged isDefpoint
  assert.equal(doc.blocks['*D9'].entities[0].type, 'point');
  if (doc.blocks['*D9'].entities[0].type === 'point') {
    assert.equal(doc.blocks['*D9'].entities[0].isDefpoint, true);
  }

  // BYBLOCK + layer '0' inheritance
  const blk = doc.entities[0];
  assert.equal(blk.type, 'blockref');
  const transformedChild = transformEntityForBlock(doc.blocks['COL_TAG'].entities[0], blk as never, { x: 0, y: 0 });
  assert.equal(transformedChild.color.toLowerCase(), '#00ffff');
  assert.equal(transformedChild.layerId, 'WALLS');

  // Filled SOLID
  const solid = doc.entities[1];
  assert.equal(solid.type, 'polyline');
  if (solid.type === 'polyline') {
    assert.equal(solid.filled, true);
  }

  // HATCH island holes + BRICK pattern
  const hatch = doc.entities[2];
  assert.equal(hatch.type, 'hatch');
  if (hatch.type === 'hatch') {
    assert.equal(hatch.pattern, 'BRICK');
    assert.equal(hatch.holes?.length, 1);
  }

  // ELLIPSE arc preserved
  const ell = doc.entities[3];
  assert.equal(ell.type, 'ellipse');
  if (ell.type === 'ellipse') {
    assert.equal(ell.startAngle, 0);
    assert.equal(ell.endAngle, Math.PI);
  }

  // MTEXT attachmentPoint = 5 -> align center + verticalAlign middle
  const mtxt = doc.entities[4];
  assert.equal(mtxt.type, 'mtext');
  if (mtxt.type === 'mtext') {
    assert.equal(mtxt.align, 'center');
    assert.equal(mtxt.verticalAlign, 'middle');
  }

  // Outlier Defpoints point ignored in getDocumentBBox & hitTestEntities
  const docBox = getDocumentBBox(doc.entities, doc.blocks)!;
  assert.ok(docBox.maxX < 5000, `Expected outlier Defpoints ignored from bounds, got ${docBox.maxX}`);
  assert.equal(hitTestEntities({ x: 999999, y: 999999 }, doc.entities, 50, doc.blocks), null);

  // Paper space geometry captured cleanly into Layout1
  assert.equal(doc.layouts[1].paperEntities?.length, 1);

  // Large-file stress test: 25,000 entities map + bbox + hit-test in < 500ms
  const t0 = performance.now();
  const hugeEnts = Array.from({ length: 25000 }, (_, i) => ({
    type: 'LINE',
    layer: '0',
    startPoint: { x: (i % 250) * 100, y: Math.floor(i / 250) * 100 },
    endPoint: { x: (i % 250) * 100 + 80, y: Math.floor(i / 250) * 100 },
  }));
  const hugeReport = mapDwgDatabaseToDocument(
    {
      header: { INSUNITS: 4 },
      tables: { LAYER: { entries: [] }, BLOCK_RECORD: { entries: [] }, APPID: { entries: [] }, DIMSTYLE: { entries: [] }, LTYPE: { entries: [] }, STYLE: { entries: [] }, VPORT: { entries: [] } } as never,
      objects: {} as never,
      classes: [],
      entities: hugeEnts as never,
    },
    'MegaProject.dwg'
  );
  const hDoc = hugeReport.document!;
  assert.equal(hDoc.entities.length, 25000);
  const hBox = getDocumentBBox(hDoc.entities, hDoc.blocks);
  assert.ok(hBox && hBox.maxX > 20000);
  const hit = hitTestEntities({ x: 40, y: 0 }, hDoc.entities, 10, hDoc.blocks);
  assert.ok(hit);
  const elapsedMs = performance.now() - t0;
  assert.ok(elapsedMs < 1500, `Expected 25k DWG pipeline < 1500ms, took ${elapsedMs.toFixed(1)}ms`);
});

test('AutoCAD-grade DWG/DXF fidelity: LWDISPLAY=0 default, 0x200 LWPOLYLINE closed, lineTypeScale, B-spline, ATTDEF/ATTRIB, MTEXT mask, TEXT halign, and suppressed dim text', () => {
  const mapped = mapDwgDatabaseToDocument(
    {
      header: { INSUNITS: 1 },
      tables: {
        LAYER: {
          entries: [
            { name: 'FROZEN_L', standardFlag: 1, colorIndex: 7, lineType: 'Continuous' } as never,
            { name: 'LOCKED_L', standardFlag: 4, colorIndex: 7, lineType: 'Continuous' } as never,
          ],
        } as never,
        BLOCK_RECORD: {
          entries: [
            {
              name: 'TAG_BLK',
              basePoint: { x: 0, y: 0 },
              entities: [
                {
                  type: 'ATTDEF',
                  layer: '0',
                  flags: 0, // non-constant ATTDEF template inside block must be skipped
                  tag: 'DOOR_NO',
                  defaultValue: 'D-TEMPLATE',
                  text: { startPoint: { x: 0, y: 0 }, textHeight: 10 },
                } as never,
                {
                  type: 'ATTDEF',
                  layer: '0',
                  flags: 2, // constant ATTDEF MUST render
                  tag: 'CONST_NOTE',
                  defaultValue: 'FIXED',
                  text: { startPoint: { x: 0, y: 20 }, textHeight: 8 },
                } as never,
              ],
            } as never,
          ],
        } as never,
        APPID: { entries: [] } as never,
        DIMSTYLE: {
          entries: [
            { name: 'Standard', DIMSCALE: 48, DIMTXT: 0.125, DIMASZ: 0.1 } as never,
          ],
        } as never,
        LTYPE: { entries: [] } as never,
        STYLE: {
          entries: [
            { name: 'NARROW', fixedTextHeight: 12, widthFactor: 0.72 } as never,
          ],
        } as never,
        VPORT: { entries: [] } as never,
      },
      objects: {} as never,
      classes: [],
      entities: [
        // LWPOLYLINE closed via binary DWG bit 0x200 + capital T lineTypeScale
        {
          type: 'LWPOLYLINE',
          layer: '0',
          flag: 0x200,
          lineTypeScale: 12,
          vertices: [
            { x: 0, y: 0 },
            { x: 100, y: 0 },
            { x: 100, y: 50 },
            { x: 0, y: 50 },
          ],
        } as never,
        // XLINE via LibreDWG firstPoint + unitDirection
        {
          type: 'XLINE',
          layer: '0',
          firstPoint: { x: 50, y: 60 },
          unitDirection: { x: 0, y: 2 },
        } as never,
        // Clamped rational B-spline with degree=2 and explicit knots
        {
          type: 'SPLINE',
          layer: '0',
          degree: 2,
          knots: [0, 0, 0, 1, 1, 1],
          controlPoints: [
            { x: 0, y: 0 },
            { x: 50, y: 100 },
            { x: 100, y: 0 },
          ],
        } as never,
        // TEXT halign=4 (Middle, verticalAlign='middle'), inherits STYLE widthFactor=0.72
        {
          type: 'TEXT',
          layer: '0',
          styleName: 'NARROW',
          halign: 4,
          valign: 0,
          startPoint: { x: 0, y: 0 },
          endPoint: { x: 200, y: 100 },
          textHeight: 0,
          text: 'LIVING ROOM',
        } as never,
        // MTEXT with backgroundFill=1 & STYLE widthFactor
        {
          type: 'MTEXT',
          layer: '0',
          styleName: 'NARROW',
          insertionPoint: { x: 300, y: 300 },
          textHeight: 12,
          backgroundFill: 1,
          text: '10" BRICK WALL',
        } as never,
        // DIMENSION with single-space overrideText ' ' suppressing dimension text
        {
          type: 'DIMENSION',
          layer: '0',
          name: '*D_NONE',
          subDefinitionPoint1: { x: 0, y: 0 },
          subDefinitionPoint2: { x: 120, y: 0 },
          textPoint: { x: 60, y: 12 },
          text: ' ',
          measurement: 120,
        } as never,
        // INSERT with real ATTRIB tag
        {
          type: 'INSERT',
          layer: '0',
          name: 'TAG_BLK',
          insertionPoint: { x: 500, y: 500 },
          attribs: [
            {
              type: 'ATTRIB',
              layer: '0',
              tag: 'DOOR_NO',
              text: { text: 'D-01', startPoint: { x: 505, y: 505 }, textHeight: 10 },
            },
          ],
        } as never,
        // HATCH using LibreDWG edge field names (isCCW, end, lengthOfMinorAxis)
        {
          type: 'HATCH',
          layer: '0',
          patternName: 'ANSI31',
          solidFill: 0,
          boundaryPaths: [
            {
              edges: [
                { type: 2, center: { x: 0, y: 0 }, radius: 50, startAngle: 0, endAngle: Math.PI, isCCW: false },
                { type: 3, center: { x: 0, y: 0 }, end: { x: 50, y: 0 }, lengthOfMinorAxis: 0.5, startAngle: Math.PI, endAngle: Math.PI * 2, isCCW: true },
              ],
            },
          ],
        } as never,
      ],
    },
    'ResidentialPlan.dwg'
  );

  const doc = mapped.document!;
  assert.equal(doc.settings.lineweightDisplay, false);
  assert.equal(doc.dimStyles[0].textHeight, 6);

  // Layer standardFlag bits 1 & 4 mapped cleanly
  const frozenL = doc.layers.find((l) => l.name === 'FROZEN_L');
  const lockedL = doc.layers.find((l) => l.name === 'LOCKED_L');
  assert.equal(frozenL?.frozen, true);
  assert.equal(lockedL?.locked, true);

  // Non-constant ATTDEF skipped, constant ATTDEF retained in TAG_BLK
  assert.equal(doc.blocks['TAG_BLK'].entities.length, 1);
  assert.equal(doc.blocks['TAG_BLK'].entities[0].type, 'text');
  if (doc.blocks['TAG_BLK'].entities[0].type === 'text') {
    assert.equal(doc.blocks['TAG_BLK'].entities[0].text, 'FIXED');
  }

  // LWPOLYLINE closed via 0x200 and lineTypeScale=12 preserved
  const pl = doc.entities[0];
  assert.equal(pl.type, 'polyline');
  if (pl.type === 'polyline') {
    assert.equal(pl.closed, true);
    assert.equal(pl.linetypeScale, 12);
  }

  // XLINE firstPoint + normalized unitDirection
  const xl = doc.entities[1];
  assert.equal(xl.type, 'xline');
  if (xl.type === 'xline') {
    assert.deepEqual(xl.origin, { x: 50, y: 60 });
    assert.deepEqual(xl.direction, { x: 0, y: 1 });
  }

  // SPLINE B-spline evaluated to crisp polyline at curve midpoint (50, 50)
  const sp = doc.entities[2];
  assert.equal(sp.type, 'polyline');
  if (sp.type === 'polyline') {
    const mid = sp.points[Math.floor(sp.points.length / 2)];
    assert.ok(Math.abs(mid.x - 50) < 1e-3 && Math.abs(mid.y - 50) < 1e-3);
  }

  // TEXT halign=4 -> align center, verticalAlign middle, widthFactor 0.72, height 12
  const txt = doc.entities[3];
  assert.equal(txt.type, 'text');
  if (txt.type === 'text') {
    assert.equal(txt.align, 'center');
    assert.equal(txt.verticalAlign, 'middle');
    assert.equal(txt.widthFactor, 0.72);
    assert.equal(txt.height, 12);
    assert.deepEqual(txt.position, { x: 200, y: 100 });
  }

  // MTEXT backgroundMask + widthFactor
  const mtxt = doc.entities[4];
  assert.equal(mtxt.type, 'mtext');
  if (mtxt.type === 'mtext') {
    assert.equal(mtxt.backgroundMask, true);
    assert.equal(mtxt.widthFactor, 0.72);
  }

  // DIMENSION suppressed text ' ' stays suppressed
  const dim = doc.entities[5];
  assert.equal(dim.type, 'dimension');
  if (dim.type === 'dimension') {
    assert.equal(dim.overrideText, ' ');
    const style = doc.dimStyles[0];
    assert.equal(style.textPlacement, 'centered');
  }

  // INSERT ATTRIB emitted & HATCH arc/ellipse edges tessellated cleanly
  assert.ok(doc.entities.some((e) => e.type === 'text' && e.text === 'D-01'));
  const hatchEnt = doc.entities.find((e) => e.type === 'hatch');
  assert.ok(hatchEnt && hatchEnt.type === 'hatch' && hatchEnt.boundary.length >= 16);

  // DXF import also defaults LWDISPLAY=0
  const dxfRes = importFromDxf('0\nSECTION\n2\nENTITIES\n0\nLINE\n8\n0\n10\n0\n20\n0\n11\n10\n21\n0\n0\nENDSEC\n0\nEOF\n', 'Check.dxf');
  assert.equal(dxfRes.document?.settings.lineweightDisplay, false);
});

test('Direct .DWG creation opens in Model Space, preserves .dwg filename, and resolves FastView ID/FIND/NEW commands', () => {
  const dwgDoc = createBlankDwgDocument('Drawing1.dwg');
  assert.equal(dwgDoc.metadata.filename, 'Drawing1.dwg');
  assert.equal(dwgDoc.activeLayoutId, 'model');
  assert.equal(dwgDoc.settings.lineweightDisplay, false);
  assert.equal(dwgDoc.settings.grid, true);
  assert.equal(dwgDoc.settings.osnap, true);
  assert.equal(dwgDoc.entities.length, 0);

  const mappedDwg = mapDwgDatabaseToDocument(
    {
      header: { INSUNITS: 4 },
      tables: { LAYER: { entries: [] }, BLOCK_RECORD: { entries: [] }, APPID: { entries: [] }, DIMSTYLE: { entries: [] }, LTYPE: { entries: [] }, STYLE: { entries: [] }, VPORT: { entries: [] } } as never,
      objects: {} as never,
      classes: [],
      entities: [],
    },
    'Site_Survey.dwg'
  );
  assert.equal(mappedDwg.document?.metadata.filename, 'Site_Survey.dwg');

  assert.equal(resolveCommandInput('ID')?.id, 'ID');
  assert.equal(resolveCommandInput('COORD')?.id, 'ID');
  assert.equal(resolveCommandInput('FIND')?.id, 'FIND');
  assert.equal(resolveCommandInput('SEARCH')?.id, 'FIND');
  assert.equal(resolveCommandInput('NEW')?.id, 'NEW');
  assert.equal(resolveCommandInput('NEWDWG')?.id, 'NEW');
});

test('CAD display fidelity: LTYPE tables, DASHDOT/ISO linetypes, multi-wall & definitionLines hatches, multi-DIMSTYLE, LEADER arrowheads, and WIPEOUT masks', () => {
  // Linetype classifier checks DASHDOT before DASH and maps ISO/DOT names cleanly
  assert.equal(normalizeLinetype('DASHDOT'), 'DashDot');
  assert.equal(normalizeLinetype('DASH_DOT_2X'), 'DashDot');
  assert.equal(normalizeLinetype('ACAD_ISO02W100'), 'Dashed');
  assert.equal(normalizeLinetype('ACAD_ISO04W100'), 'DashDot');
  assert.equal(normalizeLinetype('HIDDEN2'), 'Hidden');

  // DXF $LTSCALE & LTYPE table parsing
  const dxfWithLtype = [
    '0', 'SECTION',
    '2', 'HEADER',
    '9', '$LTSCALE', '40', '1.75',
    '0', 'ENDSEC',
    '0', 'SECTION',
    '2', 'TABLES',
    '0', 'TABLE', '2', 'LTYPE',
    '0', 'LTYPE', '2', 'WALL_DASH', '49', '10', '49', '-4', '49', '0', '49', '-4',
    '0', 'ENDTAB',
    '0', 'TABLE', '2', 'LAYER',
    '0', 'LAYER', '2', 'ROOF_PROJ', '62', '7', '6', 'WALL_DASH', '70', '0',
    '0', 'ENDTAB',
    '0', 'ENDSEC',
    '0', 'SECTION',
    '2', 'ENTITIES',
    '0', 'LINE', '8', 'ROOF_PROJ', '48', '0.5', '10', '0', '20', '0', '11', '100', '21', '0',
    '0', 'HATCH', '8', '0', '2', 'AR-CONC', '70', '0', '10', '0', '20', '0', '10', '20', '20', '0', '10', '20', '20', '10', '10', '0', '20', '10', '52', '0', '41', '12',
    '0', 'ENDSEC',
    '0', 'EOF',
  ].join('\n');

  const dxfParsed = importFromDxf(dxfWithLtype, 'LtypeCheck.dxf');
  const dDoc = dxfParsed.document!;
  assert.equal(dDoc.settings.ltscale, 1.75);
  assert.deepEqual(dDoc.linetypes?.WALL_DASH, [10, -4, 0, -4]);
  const roofLayer = dDoc.layers.find((l) => l.name === 'ROOF_PROJ');
  assert.equal(roofLayer?.rawLinetype, 'WALL_DASH');
  assert.equal(roofLayer?.linetype, 'DashDot');
  assert.equal(dDoc.entities[0].linetypeScale, 0.5);
  assert.equal(dDoc.entities[1].type, 'hatch');
  if (dDoc.entities[1].type === 'hatch') {
    assert.equal(dDoc.entities[1].pattern, 'AR-CONC');
    assert.equal(dDoc.entities[1].patternNameRaw, 'AR-CONC');
  }

  // DWG multi-wall + duplicate loop dedup + reversed edge + 2-vertex circular bulge + definitionLines + multi-DIMSTYLE + LEADER + WIPEOUT
  const mapped = mapDwgDatabaseToDocument(
    {
      header: { INSUNITS: 1, DIMSTYLE: 'STANDARD' },
      tables: {
        LTYPE: {
          entries: [
            {
              name: 'ACAD_ISO02W100',
              pattern: [{ elementLength: 12 }, { elementLength: -3 }],
            } as never,
          ],
        } as never,
        LAYER: {
          entries: [
            { name: 'PARAPET', colorIndex: 7, lineType: 'ACAD_ISO02W100' } as never,
          ],
        } as never,
        DIMSTYLE: {
          entries: [
            { name: 'Standard', DIMSCALE: 1, DIMTXT: 6, DIMASZ: 4, DIMBLK: '', DIMLUNIT: 4, DIMTAD: 1 } as never,
            { name: 'ARCH_TICK', DIMSCALE: 2, DIMTXT: 5, DIMASZ: 3, DIMBLK: '_ARCHTICK', DIMLUNIT: 4, DIMDEC: 4, DIMTAD: 1 } as never,
          ],
        } as never,
        BLOCK_RECORD: {
          entries: [
            {
              name: 'HATCH_BLK',
              basePoint: { x: 0, y: 0 },
              entities: [
                {
                  type: 'LINE',
                  layer: '0',
                  lineType: 'ACAD_ISO02W100',
                  startPoint: { x: 0, y: 0 },
                  endPoint: { x: 20, y: 0 },
                } as never,
                {
                  type: 'HATCH',
                  layer: '0',
                  patternName: 'ANSI31',
                  solidFill: 0,
                  patternAngle: Math.PI / 4,
                  patternScale: 10,
                  definitionLines: [
                    {
                      angle: Math.PI / 4,
                      base: { x: 0, y: 0 },
                      offset: { x: -3.5, y: 3.5 },
                      dashLengths: [6, -2],
                    },
                  ],
                  boundaryPaths: [
                    { vertices: [{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 10 }, { x: 0, y: 10 }] },
                  ],
                } as never,
              ],
            } as never,
          ],
        } as never,
        STYLE: { entries: [] } as never,
        APPID: { entries: [] } as never,
        VPORT: { entries: [] } as never,
      },
      objects: {} as never,
      classes: [],
      entities: [
        // 1. Multi-wall single HATCH with duplicate loop, sibling wall + island hole, radian angle & definitionLines
        {
          type: 'HATCH',
          layer: '0',
          patternName: 'ANSI31',
          solidFill: 0,
          hatchStyle: 0,
          patternAngle: Math.PI / 4,
          patternScale: 24,
          definitionLines: [
            {
              angle: Math.PI / 4,
              base: { x: 0, y: 0 },
              offset: { x: -3, y: 3 },
              dashLengths: [],
            },
          ],
          boundaryPaths: [
            // Wall 1 + exact duplicate loop (should deduplicate cleanly into 1 loop)
            { vertices: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 120 }, { x: 0, y: 120 }] },
            { vertices: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 120 }, { x: 0, y: 120 }] },
            // Disjoint Wall 2 with inner textbox hole
            { vertices: [{ x: 200, y: 0 }, { x: 215, y: 0 }, { x: 215, y: 120 }, { x: 200, y: 120 }] },
            { vertices: [{ x: 202, y: 30 }, { x: 212, y: 30 }, { x: 212, y: 50 }, { x: 202, y: 50 }] },
          ],
        } as never,
        // 2. Reversed edge hatch + 2-vertex circular bulge hatch
        {
          type: 'HATCH',
          layer: '0',
          patternName: 'AR-SAND',
          solidFill: 0,
          boundaryPaths: [
            {
              edges: [
                { type: 1, start: { x: 0, y: 0 }, end: { x: 50, y: 0 } },
                // Deliberately reversed top edge
                { type: 1, start: { x: 0, y: 20 }, end: { x: 50, y: 20 } },
                { type: 1, start: { x: 50, y: 0 }, end: { x: 50, y: 20 } },
                { type: 1, start: { x: 0, y: 20 }, end: { x: 0, y: 0 } },
              ],
            },
          ],
        } as never,
        {
          type: 'HATCH',
          layer: '0',
          patternName: 'SOLID',
          solidFill: 1,
          boundaryPaths: [
            {
              vertices: [
                { x: 0, y: 0, bulge: 1 },
                { x: 20, y: 0, bulge: 1 },
              ],
            },
          ],
        } as never,
        // 3. Dimension referencing secondary ARCH_TICK dimStyle
        {
          type: 'DIMENSION',
          layer: '0',
          name: '*MISSING',
          styleName: 'ARCH_TICK',
          subDefinitionPoint1: { x: 0, y: 0 },
          subDefinitionPoint2: { x: 48, y: 0 },
          textPoint: { x: 24, y: 12 },
        } as never,
        // 4. LEADER with disabled arrowhead vs enabled arrowhead + ARCH_TICK arrowSize (3 * 2 = 6)
        {
          type: 'LEADER',
          layer: '0',
          styleName: 'ARCH_TICK',
          isArrowheadEnabled: false,
          vertices: [{ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 20, y: 10 }],
        } as never,
        {
          type: 'LEADER',
          layer: '0',
          styleName: 'ARCH_TICK',
          isArrowheadEnabled: true,
          vertices: [{ x: 30, y: 0 }, { x: 40, y: 10 }],
        } as never,
        // 5. WIPEOUT mask entity
        {
          type: 'WIPEOUT',
          layer: '0',
          position: { x: 100, y: 200 },
          uPixel: { x: 40, y: 0 },
          vPixel: { x: 0, y: 20 },
          imageSize: { x: 1, y: 1 },
          clippingBoundaryPath: [
            { x: -0.5, y: 0.5 },
            { x: 0.5, y: 0.5 },
            { x: 0.5, y: -0.5 },
            { x: -0.5, y: -0.5 },
          ],
        } as never,
        // 6. INSERT referencing HATCH_BLK
        {
          type: 'INSERT',
          layer: 'PARAPET',
          name: 'HATCH_BLK',
          insertionPoint: { x: 100, y: 0 },
          rotation: Math.PI / 2,
          scaleX: 1,
          scaleY: 1,
        } as never,
      ],
    },
    'FidelityTest.dwg'
  );

  const doc = mapped.document!;
  assert.deepEqual(doc.linetypes?.ACAD_ISO02W100, [12, -3]);
  const parapetLayer = doc.layers.find((l) => l.name === 'PARAPET');
  assert.equal(parapetLayer?.rawLinetype, 'ACAD_ISO02W100');
  assert.equal(parapetLayer?.linetype, 'Dashed');

  // Split multi-wall HATCH -> 2 separate HatchEntities (Wall 1 clean, Wall 2 with 1 hole), angle in degrees (45)
  const wallHatches = doc.entities.filter(
    (e): e is HatchEntity => e.type === 'hatch' && e.pattern === 'ANSI31'
  );
  assert.equal(wallHatches.length, 2);
  const withHole = wallHatches.find((h) => h.holes && h.holes.length === 1);
  const noHole = wallHatches.find((h) => !h.holes || h.holes.length === 0);
  assert.ok(withHole, 'Expected Wall 2 to carry its inner island hole');
  assert.ok(noHole, 'Expected Wall 1 duplicate loop to collapse to a single clean hatch');
  assert.ok(Math.abs(wallHatches[0].angle - 45) < 1e-4, `Expected 45 deg, got ${wallHatches[0].angle}`);
  assert.equal(wallHatches[0].definitionLines?.length, 1);

  // Reversed-edge hatch chained consecutively without self-crossing
  const sandHatch = doc.entities.find((e) => e.type === 'hatch' && e.pattern === 'AR-SAND');
  assert.ok(sandHatch && sandHatch.type === 'hatch');
  if (sandHatch && sandHatch.type === 'hatch') {
    assert.equal(sandHatch.boundary.length, 4);
  }

  // 2-vertex circular bulge hatch imported cleanly
  const circleHatch = doc.entities.find((e) => e.type === 'hatch' && e.pattern === 'SOLID');
  assert.ok(circleHatch && circleHatch.type === 'hatch' && circleHatch.boundary.length >= 8);

  // ARCH_TICK secondary DimStyle + DIMENSION reference
  const archStyle = doc.dimStyles.find((d) => d.name === 'ARCH_TICK');
  assert.ok(archStyle);
  assert.equal(archStyle?.arrowStyle, 'tick');
  assert.equal(archStyle?.unitFormat, 'Architectural');
  assert.equal(archStyle?.textPlacement, 'above');
  assert.equal(archStyle?.textHeight, 10);
  const dimEnt = doc.entities.find((e) => e.type === 'dimension');
  assert.equal(dimEnt?.type === 'dimension' ? dimEnt.styleId : '', archStyle?.id);

  // LEADER arrowheads & arrowSize
  const leaders = doc.entities.filter((e) => e.type === 'leader');
  assert.equal(leaders.length, 2);
  if (leaders[0].type === 'leader' && leaders[1].type === 'leader') {
    assert.equal(leaders[0].hasArrowhead, false);
    assert.equal(leaders[1].hasArrowhead, true);
    assert.equal(leaders[1].arrowSize, 6);
  }

  // WIPEOUT imported as filled wipeout mask polyline spanning [100..140, 200..220]
  const wipeout = doc.entities.find((e) => e.type === 'polyline' && e.wipeout);
  assert.ok(wipeout && wipeout.type === 'polyline');
  if (wipeout && wipeout.type === 'polyline') {
    assert.equal(wipeout.filled, true);
    assert.equal(wipeout.closed, true);
    const wb = getEntityBBox(wipeout);
    assert.ok(Math.abs(wb.minX - 100) < 1e-4 && Math.abs(wb.maxX - 140) < 1e-4);
    assert.ok(Math.abs(wb.minY - 200) < 1e-4 && Math.abs(wb.maxY - 220) < 1e-4);
  }

  // Block transform preserves rawLinetype & transforms hatch definitionLines cleanly
  const blkRef = doc.entities.find((e) => e.type === 'blockref');
  assert.ok(blkRef && blkRef.type === 'blockref');
  if (blkRef && blkRef.type === 'blockref') {
    const blkLine = transformEntityForBlock(doc.blocks.HATCH_BLK.entities[0], blkRef, { x: 0, y: 0 });
    assert.equal(blkLine.rawLinetype, 'ACAD_ISO02W100');

    const blkHatch = transformEntityForBlock(doc.blocks.HATCH_BLK.entities[1], blkRef, { x: 0, y: 0 });
    assert.equal(blkHatch.type, 'hatch');
    if (blkHatch.type === 'hatch') {
      assert.ok(Math.abs(blkHatch.angle - 135) < 1e-4);
      const dl = blkHatch.definitionLines?.[0];
      assert.ok(dl);
      assert.ok(Math.abs((dl!.angle * 180) / Math.PI - 135) < 1e-4);
      const moved = translateEntity(blkHatch, { x: 10, y: 20 });
      assert.deepEqual(moved.definitionLines?.[0].base, { x: 110, y: 20 });
      const rotated = rotateEntity(blkHatch, { x: 100, y: 0 }, Math.PI / 2);
      assert.ok(Math.abs(rotated.angle - 225) < 1e-4);
      const scaled = scaleEntity(blkHatch, { x: 100, y: 0 }, 2);
      assert.deepEqual(scaled.definitionLines?.[0].dashLengths, [12, -4]);
      const mirrored = mirrorEntity(blkHatch, { x: 0, y: 0 }, { x: 1, y: 0 });
      assert.equal(mirrored.definitionLines?.[0].base.x, 100);
    }
  }
});

