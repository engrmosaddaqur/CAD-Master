import test from 'node:test';
import assert from 'node:assert/strict';
import { createBlankMetricDocument } from '../src/engine/templates';
import { exportToDxf, importFromDxf } from '../src/engine/dxf';
import {
  addBranchToLeader,
  getLinetypeDashPattern,
  removeBranchFromLeader,
  resolveEntityAnnoScaleFactor,
  shouldDisplayAnnotativeEntity,
} from '../src/engine/math';
import {
  bindXrefAsBlock,
  buildTableEntity,
  createGroupFromIds,
  exportTableToCsv,
  generateHatchWorldSegments,
  getTableGridAndTextGeometry,
  parseTableCsv,
  STANDARD_LINETYPE_CATALOG,
} from '../src/engine/drawingTools';
import type { HatchEntity, LeaderEntity } from '../src/engine/types';

test('DXF round-trip preserves block ATTDEF/ATTRIB metadata, text STYLE, and LTYPE definitions', () => {
  const doc = createBlankMetricDocument('AttrStyleTest.cadmaster');
  doc.textStyles.push({
    id: 'txt_arch',
    name: 'ARCH_STYLE',
    fontFamily: 'Consolas',
    height: 220,
    widthFactor: 0.85,
    obliqueAngle: 12,
    backwards: true,
    upsideDown: false,
    vertical: false,
  });
  doc.linetypes = {
    ...(doc.linetypes || {}),
    CUSTOM_ZIG: [10, -4, 2, -4],
  };

  doc.blocks.DOOR_TAG = {
    name: 'DOOR_TAG',
    basePoint: { x: 0, y: 0 },
    entities: [
      {
        id: 'c1',
        type: 'circle',
        layerId: '0',
        color: 'BYBLOCK',
        linetype: 'BYLAYER',
        lineweight: -1,
        transparency: 0,
        center: { x: 0, y: 0 },
        radius: 150,
      },
    ],
    attributes: [
      {
        tag: 'DOOR_NO',
        prompt: 'Door Number',
        defaultValue: 'D-101',
        position: { x: 0, y: 0 },
        height: 120,
        rotation: 0,
        align: 'center',
      },
      {
        tag: 'FIRE_RATING',
        prompt: 'Fire Rating',
        defaultValue: '60MIN',
        position: { x: 0, y: -180 },
        height: 90,
        rotation: 0,
        align: 'center',
        invisible: true,
      },
    ],
  };

  doc.entities.push({
    id: 'bref_1',
    type: 'blockref',
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    blockName: 'DOOR_TAG',
    position: { x: 1000, y: 2000 },
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    attributes: {
      DOOR_NO: 'D-204',
      FIRE_RATING: '90MIN',
    },
    attributeMeta: {
      DOOR_NO: { visible: true },
      FIRE_RATING: { visible: false },
    },
  });

  const exported = exportToDxf(doc, { acadVer: 'AC1027' });
  assert.ok(exported.dxfText);
  assert.match(exported.dxfText, /ARCH_STYLE/);
  assert.match(exported.dxfText, /ATTDEF/);
  assert.match(exported.dxfText, /ATTRIB/);

  const imported = importFromDxf(exported.dxfText, 'RoundTrip.dxf');
  assert.ok(imported.document);
  const reDoc = imported.document;

  const reStyle = reDoc.textStyles.find((s) => s.name === 'ARCH_STYLE');
  assert.ok(reStyle);
  assert.equal(reStyle.fontFamily, 'Consolas');
  assert.equal(reStyle.widthFactor, 0.85);
  assert.equal(reStyle.obliqueAngle, 12);
  assert.equal(reStyle.backwards, true);

  assert.ok(reDoc.linetypes?.CUSTOM_ZIG);
  assert.deepEqual(reDoc.linetypes.CUSTOM_ZIG, [10, -4, 2, -4]);

  const reBlock = reDoc.blocks.DOOR_TAG;
  assert.ok(reBlock);
  assert.equal(reBlock.attributes?.length, 2);
  assert.equal(reBlock.attributes?.[0].tag, 'DOOR_NO');
  assert.equal(reBlock.attributes?.[1].invisible, true);

  const reRef = reDoc.entities.find((e) => e.type === 'blockref');
  assert.ok(reRef && reRef.type === 'blockref');
  assert.equal(reRef.attributes?.DOOR_NO, 'D-204');
  assert.equal(reRef.attributes?.FIRE_RATING, '90MIN');
  assert.equal(reRef.attributeMeta?.FIRE_RATING?.visible, false);
});

test('Hatch customization supports origin offset, hatchStyle island handling, and backgroundColor', () => {
  const outer = [
    { x: 0, y: 0 },
    { x: 1000, y: 0 },
    { x: 1000, y: 1000 },
    { x: 0, y: 1000 },
  ];
  const island = [
    { x: 300, y: 300 },
    { x: 700, y: 300 },
    { x: 700, y: 700 },
    { x: 300, y: 700 },
  ];

  const normalHatch: HatchEntity = {
    id: 'h1',
    type: 'hatch',
    layerId: '0',
    color: '#ffffff',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    boundary: outer,
    holes: [island],
    pattern: 'GRID',
    scale: 100,
    angle: 0,
    origin: { x: 25, y: 25 },
    hatchStyle: 0,
    backgroundColor: '#1e293b',
  };

  const ignoreIslandHatch: HatchEntity = {
    ...normalHatch,
    id: 'h2',
    hatchStyle: 2,
  };

  const shiftedOriginHatch: HatchEntity = {
    ...normalHatch,
    id: 'h3',
    origin: { x: 60, y: 60 },
  };

  const segsNormal = generateHatchWorldSegments(normalHatch);
  const segsIgnore = generateHatchWorldSegments(ignoreIslandHatch);
  const segsShifted = generateHatchWorldSegments(shiftedOriginHatch);

  assert.ok(segsNormal.length > 0);
  assert.ok(segsIgnore.length > 0);
  // Ignoring islands yields continuous lines across the hole instead of splitting segments around it
  const crossesCenter = (segs: typeof segsNormal) =>
    segs.some(
      ([a, b]) =>
        a.x < 300 && b.x > 700 && Math.abs(a.y - 500) < 120 && Math.abs(b.y - 500) < 120
    );
  assert.equal(crossesCenter(segsNormal), false);
  assert.equal(crossesCenter(segsIgnore), true);
  assert.notDeepEqual(segsNormal[0], segsShifted[0]);
  assert.equal(normalHatch.backgroundColor, '#1e293b');
});

test('Leader branch helpers add and remove multileader arms cleanly', () => {
  const baseLeader: LeaderEntity = {
    id: 'ld_1',
    type: 'leader',
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    points: [
      { x: 0, y: 0 },
      { x: 200, y: 200 },
      { x: 400, y: 200 },
    ],
    text: 'NOTE A',
    textHeight: 50,
    isMulti: false,
  };

  const withOneBranch = addBranchToLeader(baseLeader, { x: -100, y: 50 });
  assert.equal(withOneBranch.isMulti, true);
  assert.equal(withOneBranch.branches?.length, 1);
  assert.deepEqual(withOneBranch.branches?.[0], [
    { x: -100, y: 50 },
    { x: 200, y: 200 },
  ]);

  const withTwoBranches = addBranchToLeader(withOneBranch, { x: 50, y: -100 }, { x: 150, y: 120 });
  assert.equal(withTwoBranches.branches?.length, 2);
  assert.deepEqual(withTwoBranches.branches?.[1], [
    { x: 50, y: -100 },
    { x: 150, y: 120 },
    { x: 400, y: 200 },
  ]);

  const removedFirst = removeBranchFromLeader(withTwoBranches, 0);
  assert.equal(removedFirst.branches?.length, 1);
  assert.deepEqual(removedFirst.branches?.[0]?.[0], { x: 50, y: -100 });

  const removedLast = removeBranchFromLeader(removedFirst);
  assert.equal(removedLast.branches, undefined);
});

test('Table CSV import/export and grid geometry handle quoted cells and sizing', () => {
  const table = buildTableEntity({ x: 100, y: 500 }, 3, 2, 400, 120, 40, '0');
  table.cells = [
    ['PART, NO', 'DESCRIPTION'],
    ['A-1', 'Steel "I" Beam'],
    ['B-2', 'Bolt M12'],
  ];

  const csv = exportTableToCsv(table);
  assert.match(csv, /"PART, NO"/);
  assert.match(csv, /"Steel ""I"" Beam"/);

  const parsed = parseTableCsv(csv);
  assert.equal(parsed.length, 3);
  assert.deepEqual(parsed[0], ['PART, NO', 'DESCRIPTION']);
  assert.deepEqual(parsed[1], ['A-1', 'Steel "I" Beam']);
  assert.deepEqual(parsed[2], ['B-2', 'Bolt M12']);

  const geom = getTableGridAndTextGeometry(table);
  assert.equal(geom.cellTexts.length, 6);
  // Horizontal + vertical grid lines: (rows+1) + (cols+1) = 4 + 3 = 7
  assert.equal(geom.lines.length, 7);
  assert.equal(geom.corners.length, 4);
});

test('Group creation and XREF bind workflow integrate cleanly with document state', () => {
  const doc = createBlankMetricDocument('GroupXref.cadmaster');
  const grp = createGroupFromIds('WALL_SET', ['e1', 'e2', 'e1'], doc.groups || [], 'Core walls');
  assert.equal(grp.name, 'WALL_SET');
  assert.deepEqual(grp.entityIds, ['e1', 'e2']);
  assert.equal(grp.selectable, true);
  assert.equal(grp.unnamed, false);

  const anon = createGroupFromIds('', ['e3'], [grp]);
  assert.equal(anon.name, '*A2');
  assert.equal(anon.unnamed, true);

  doc.xrefs = [
    {
      id: 'xref_1',
      name: 'Site-Survey 01',
      fileName: 'Site-Survey.dxf',
      type: 'attach',
      status: 'loaded',
      position: { x: 5000, y: 2500 },
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      fade: 40,
      attachedAt: new Date().toISOString(),
      entities: [
        {
          id: 'xl_1',
          type: 'line',
          layerId: '0',
          color: '#00ff00',
          linetype: 'BYLAYER',
          lineweight: -1,
          transparency: 0,
          p1: { x: 0, y: 0 },
          p2: { x: 1000, y: 0 },
        },
      ],
    },
  ];

  const boundDoc = bindXrefAsBlock(doc, 'xref_1');
  assert.equal(boundDoc.xrefs?.length, 0);
  assert.ok(boundDoc.blocks['SITE-SURVEY_01']);
  const inserted = boundDoc.entities.find((e) => e.type === 'blockref' && e.blockName === 'SITE-SURVEY_01');
  assert.ok(inserted && inserted.type === 'blockref');
  assert.deepEqual(inserted.position, { x: 5000, y: 2500 });
});

test('Annotation scaling and linetype dash patterns evaluate accurately', () => {
  const doc = createBlankMetricDocument('AnnoLt.cadmaster');
  doc.settings.annoScale = '1:50';
  doc.settings.annoScaleRatio = 50;
  doc.settings.annoAllVisible = false;
  doc.linetypeDefs = STANDARD_LINETYPE_CATALOG;

  const annoText = {
    id: 't1',
    type: 'text' as const,
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'DashDot' as const,
    rawLinetype: 'ACAD_ISO04W100',
    lineweight: -1,
    transparency: 0,
    position: { x: 0, y: 0 },
    height: 2.5,
    text: 'ANNO',
    rotation: 0,
    align: 'left' as const,
    styleId: 'txt_standard',
    annotative: true,
    annoScales: ['1:50', '1:100'],
  };

  assert.equal(resolveEntityAnnoScaleFactor(annoText, doc), 5);
  assert.equal(shouldDisplayAnnotativeEntity(annoText, doc), true);

  doc.settings.annoScale = '1:20';
  doc.settings.annoScaleRatio = 20;
  assert.equal(shouldDisplayAnnotativeEntity(annoText, doc), false);

  doc.settings.annoAllVisible = true;
  assert.equal(shouldDisplayAnnotativeEntity(annoText, doc), true);

  const dash = getLinetypeDashPattern(doc, annoText);
  assert.deepEqual(dash, [24, 3, 1, 3]);
});
