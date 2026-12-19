import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createBlankDwgDocument } from '../src/engine/templates';
import { COMMAND_REGISTRY, resolveCommandInput } from '../src/engine/commands';
import {
  changeTextCaseInDocument,
  collectDocumentHyperlinks,
  convertTextsToMText,
  encloseTextEntities,
  exportAttributesToTsv,
  exportDimStylesJson,
  exportDrawingPropsJson,
  fastSelectConnected,
  fitTextEntitiesWidth,
  getSelectionBySeed,
  importAttributesFromTsv,
  justifyTextEntities,
  listBlockOrXrefProperties,
  maskTextEntities,
  mergePaperLayoutsIntoActive,
  orientTextEntities,
  replaceBlockInDocument,
  replaceDocumentHyperlinks,
  resetDimTextOverrides,
  synchronizeLayoutViewports,
  transformTextCase,
  unmaskTextEntities,
} from '../src/engine/expressTools';
import type {
  BlockRefEntity,
  DimensionEntity,
  DrawingDocument,
  LineEntity,
  MTextEntity,
  TextEntity,
  TitleBlockInfo,
} from '../src/engine/types';

const SAMPLE_TB: TitleBlockInfo = {
  projectTitle: 'Express Test',
  drawingTitle: 'Sheet',
  drawingNo: 'A-101',
  revision: '0',
  scaleLabel: '1:100',
  drawnBy: 'Tester',
  checkedBy: 'Checker',
  date: '2026-12-18',
};

function makeBaseDoc(): DrawingDocument {
  const doc = createBlankDwgDocument('express_test.dwg');
  const layer0 = doc.layers[0].id;
  const layer2 = doc.layers[1]?.id || layer0;
  const styleId = doc.activeTextStyleId || 'Standard';

  const t1: TextEntity = {
    id: 'txt_1',
    type: 'text',
    layerId: layer0,
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    position: { x: 0, y: 100 },
    text: 'hello world. test',
    height: 10,
    rotation: 180,
    align: 'left',
    styleId,
  };
  const t2: TextEntity = {
    id: 'txt_2',
    type: 'text',
    layerId: layer0,
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    position: { x: 0, y: 50 },
    text: 'second line',
    height: 10,
    rotation: 0,
    align: 'left',
    styleId,
    hyperlink: 'https://example.com/sheet-1',
  };
  const l1: LineEntity = {
    id: 'ln_1',
    type: 'line',
    layerId: layer0,
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    p1: { x: 0, y: 0 },
    p2: { x: 100, y: 0 },
  };
  const l2: LineEntity = {
    id: 'ln_2',
    type: 'line',
    layerId: layer2,
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    p1: { x: 100, y: 0 },
    p2: { x: 100, y: 50 },
  };
  const l3: LineEntity = {
    id: 'ln_far',
    type: 'line',
    layerId: layer0,
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    p1: { x: 500, y: 500 },
    p2: { x: 600, y: 500 },
  };
  const dim: DimensionEntity = {
    id: 'dim_1',
    type: 'dimension',
    subtype: 'linear',
    layerId: layer0,
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    p1: { x: 0, y: 0 },
    p2: { x: 100, y: 0 },
    textPos: { x: 50, y: -20 },
    styleId: doc.activeDimStyleId || 'Standard',
    overrideText: 'OVERRIDE TEXT',
  };
  const blkRef: BlockRefEntity = {
    id: 'blk_ref_1',
    type: 'blockref',
    layerId: layer0,
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    blockName: 'BLK_A',
    position: { x: 20, y: 20 },
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    attributes: { TAG: 'A-101' },
  };

  return {
    ...doc,
    blocks: {
      ...doc.blocks,
      BLK_A: {
        name: 'BLK_A',
        basePoint: { x: 0, y: 0 },
        entities: [l1],
        attributes: [{ tag: 'TAG', prompt: 'Tag', defaultValue: 'X', position: { x: 0, y: 0 }, height: 5 }],
      },
      BLK_B: {
        name: 'BLK_B',
        basePoint: { x: 0, y: 0 },
        entities: [l2],
      },
    },
    entities: [t1, t2, l1, l2, l3, dim, blkRef],
  };
}

test('transformTextCase supports all 5 Express text case modes', () => {
  assert.equal(transformTextCase('hello world. test', 'upper'), 'HELLO WORLD. TEST');
  assert.equal(transformTextCase('HELLO World', 'lower'), 'hello world');
  assert.equal(transformTextCase('hELLO wORLD. tEST', 'sentence'), 'Hello world. Test');
  assert.equal(transformTextCase('ground floor plan', 'title'), 'Ground Floor Plan');
  assert.equal(transformTextCase('AbC', 'toggle'), 'aBc');
});

test('Text Express utilities mutate text entities accurately', () => {
  const doc = makeBaseDoc();

  const cased = changeTextCaseInDocument(doc, new Set(['txt_1']), 'upper');
  assert.equal(cased.changedCount, 1);
  assert.equal((cased.doc.entities.find((e) => e.id === 'txt_1') as TextEntity).text, 'HELLO WORLD. TEST');

  const just = justifyTextEntities(doc, new Set(['txt_1', 'txt_2']), 'center');
  assert.equal(just.changedCount, 2);
  assert.equal((just.doc.entities.find((e) => e.id === 'txt_1') as TextEntity).align, 'center');

  const oriented = orientTextEntities(doc, new Set(['txt_1']), { mode: 'readable' });
  assert.equal(oriented.changedCount, 1);
  assert.equal((oriented.doc.entities.find((e) => e.id === 'txt_1') as TextEntity).rotation, 0);

  const fitted = fitTextEntitiesWidth(doc, new Set(['txt_1']), 18);
  assert.equal(fitted.changedCount, 1);
  assert.equal((fitted.doc.entities.find((e) => e.id === 'txt_1') as TextEntity).height, 18);

  const merged = convertTextsToMText(doc, new Set(['txt_1', 'txt_2']));
  assert.equal(merged.mergedCount, 2);
  assert.ok(merged.newId);
  const mtext = merged.doc.entities.find((e) => e.id === merged.newId) as MTextEntity;
  assert.equal(mtext.type, 'mtext');
  assert.equal(mtext.text, 'hello world. test\nsecond line');

  const masked = maskTextEntities(doc, new Set(['txt_1']));
  assert.equal(masked.maskedCount, 1);
  const unmasked = unmaskTextEntities(masked.doc, new Set(['txt_1']));
  assert.equal(unmasked.removedCount, 1);

  for (const shape of ['rectangle', 'circle', 'slot'] as const) {
    const enclosed = encloseTextEntities(doc, new Set(['txt_1']), shape);
    assert.equal(enclosed.createdCount, 1);
  }
});

test('Block Express utilities export/import attributes, replace blocks, and list properties', () => {
  const doc = makeBaseDoc();

  const exported = exportAttributesToTsv(doc, new Set());
  assert.equal(exported.rowCount, 1);
  assert.ok(exported.tsv.includes('HANDLE\tBLOCKNAME\tTAG'));
  assert.ok(exported.tsv.includes('blk_ref_1\tBLK_A\tA-101'));

  const updatedTsv = exported.tsv.replace('A-101', 'B-202');
  const imported = importAttributesFromTsv(doc, updatedTsv);
  assert.equal(imported.updatedCount, 1);
  assert.equal(
    (imported.doc.entities.find((e) => e.id === 'blk_ref_1') as BlockRefEntity).attributes?.TAG,
    'B-202'
  );

  const listed = listBlockOrXrefProperties(doc, new Set());
  assert.equal(listed.length, 1);
  assert.equal(listed[0].blockName, 'BLK_A');
  assert.equal(listed[0].nestedCount, 1);

  const replaced = replaceBlockInDocument(doc, 'BLK_A', 'BLK_B');
  assert.equal(replaced.replacedCount, 1);
  assert.equal((replaced.doc.entities.find((e) => e.id === 'blk_ref_1') as BlockRefEntity).blockName, 'BLK_B');
});

test('Selection, Dimension, Layout, File, and Web Express utilities work end-to-end', () => {
  const doc = makeBaseDoc();

  const seedSel = getSelectionBySeed(doc, new Set(['ln_1']));
  assert.equal(seedSel.has('ln_1'), true);
  assert.equal(seedSel.has('ln_far'), true);
  assert.equal(seedSel.has('ln_2'), false);

  const fastSel = fastSelectConnected(doc, new Set(['ln_1']), 2);
  assert.equal(fastSel.has('ln_1'), true);
  assert.equal(fastSel.has('ln_2'), true);
  assert.equal(fastSel.has('ln_far'), false);

  const resetDims = resetDimTextOverrides(doc, new Set(['dim_1']));
  assert.equal(resetDims.resetCount, 1);
  assert.equal((resetDims.doc.entities.find((e) => e.id === 'dim_1') as DimensionEntity).overrideText, undefined);

  const dimJson = JSON.parse(exportDimStylesJson(doc));
  assert.equal(dimJson.format, 'cadmaster_dimstyles_v1');

  const propsJson = JSON.parse(exportDrawingPropsJson(doc));
  assert.equal(propsJson.format, 'cadmaster_props_v1');
  assert.equal(propsJson.entityCount, doc.entities.length);

  const urls = collectDocumentHyperlinks(doc);
  assert.equal(urls.length, 1);
  assert.equal(urls[0].hyperlink, 'https://example.com/sheet-1');

  const repUrls = replaceDocumentHyperlinks(doc, 'example.com', 'cadmaster.app');
  assert.equal(repUrls.replacedCount, 1);
  assert.equal(
    (repUrls.doc.entities.find((e) => e.id === 'txt_2') as TextEntity).hyperlink,
    'https://cadmaster.app/sheet-1'
  );

  // Paper layout viewport sync and merge
  const layoutDoc: DrawingDocument = {
    ...doc,
    activeLayoutId: 'lay_1',
    layouts: [
      { id: 'model', name: 'Model', isModel: true, paperSize: 'A3', orientation: 'landscape', titleBlock: SAMPLE_TB, viewports: [] },
      {
        id: 'lay_1',
        name: 'Layout1',
        isModel: false,
        paperSize: 'A3',
        orientation: 'landscape',
        titleBlock: SAMPLE_TB,
        viewports: [
          { id: 'vp1', name: 'VP1', x: 10, y: 10, width: 100, height: 100, modelCenter: { x: 0, y: 0 }, modelScale: 0.01, locked: false },
          { id: 'vp2', name: 'VP2', x: 120, y: 10, width: 100, height: 100, modelCenter: { x: 0, y: 0 }, modelScale: 0.02, locked: false },
        ],
      },
      {
        id: 'lay_2',
        name: 'Layout2',
        isModel: false,
        paperSize: 'A3',
        orientation: 'landscape',
        titleBlock: SAMPLE_TB,
        viewports: [
          { id: 'vp3', name: 'VP3', x: 20, y: 20, width: 80, height: 80, modelCenter: { x: 0, y: 0 }, modelScale: 0.05, locked: false },
        ],
      },
    ],
  };

  const synced = synchronizeLayoutViewports(layoutDoc);
  assert.equal(synced.syncedCount, 1);
  const vp2After = synced.doc.layouts.find((l) => l.id === 'lay_1')!.viewports[1];
  assert.equal(vp2After.modelScale, 0.01);

  const mergedLayouts = mergePaperLayoutsIntoActive(layoutDoc);
  assert.equal(mergedLayouts.mergedLayouts, 1);
  assert.equal(mergedLayouts.copiedViewports, 1);
  assert.equal(mergedLayouts.doc.layouts.length, 2);
});

test('All Express commands resolve unambiguously in COMMAND_REGISTRY', () => {
  const expressCommands = [
    'XLIST', 'ATTOUT', 'ATTIN', 'BLOCKREPLACE',
    'TCASE', 'TJUST', 'TORIENT', 'TXT2MTXT', 'TEXTMASK', 'TEXTUNMASK', 'TCIRCLE',
    'VPSYNC', 'VPSCALE', 'LAYOUTMERGE',
    'DIMREASSOC', 'DIMEX',
    'GETSEL', 'FASTSEL',
    'PROPULATE', 'SHOWURLS', 'ABOUTEXPRESS', 'ALIASEDIT',
  ];
  for (const cmd of expressCommands) {
    const entry = COMMAND_REGISTRY.find((c) => c.id === cmd);
    assert.ok(entry, `Missing COMMAND_REGISTRY entry for ${cmd}`);
    const resolved = resolveCommandInput(cmd);
    assert.equal(resolved?.id, cmd, `Expected ${cmd} to resolve to itself, got ${resolved?.id}`);
  }
});

test('TopChrome Express menu matches screenshot structure and ExpressModals uses UniversalWindow', () => {
  const topChromeSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/TopChrome.tsx'), 'utf8');
  const expressStart = topChromeSrc.indexOf('Express: [');
  const helpStart = topChromeSrc.indexOf('Help: [');
  assert.ok(expressStart > 0, 'TopChrome should define Express menu');
  assert.ok(helpStart > expressStart, 'Express menu should be positioned to the left of Help');
  const expressSlice = topChromeSrc.slice(expressStart, helpStart);

  const expectedLabels = [
    "label: 'Blocks'",
    "label: 'Text'",
    "label: 'Layout tools'",
    "label: 'Dimension'",
    "label: 'Selection tools'",
    "label: 'Modify'",
    "label: 'Draw'",
    "label: 'File tools'",
    "label: 'Web tools'",
    "label: 'Tools'",
    "label: 'About Express Tools'",
  ];
  let prevIdx = -1;
  for (const label of expectedLabels) {
    const idx = expressSlice.indexOf(label);
    assert.ok(idx > prevIdx, `Expected ${label} in Express menu in screenshot order`);
    prevIdx = idx;
  }

  const modalSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/ExpressModals.tsx'), 'utf8');
  assert.ok(modalSrc.includes('UniversalWindow'), 'ExpressModals must wrap dialogs in UniversalWindow');
  assert.ok(!modalSrc.includes('fixed inset-0'), 'ExpressModals must not use raw fixed inset-0 overlays');
  assert.ok(!modalSrc.includes('window.alert'), 'ExpressModals must not call window.alert');
  assert.ok(!modalSrc.includes('window.open'), 'ExpressModals must not call window.open');
});
