import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { COMMAND_REGISTRY } from '../src/engine/commands';
import { UNIVERSAL_CAD_ICON_IDS } from '../src/components/CadIcons';
import { createBlankDwgDocument } from '../src/engine/templates';
import {
  applyDrawOrder,
  applySpellingReplacement,
  auditDrawingSpelling,
  buildExtractionTableEntity,
  computeEntityListReport,
  computeMassProperties,
  evaluateMiniAutoLisp,
  evaluateSafeMathExpression,
  extractDrawingData,
  extractionRowsToCsv,
  fixCadStandardIssue,
  parseCsvToDataLinkTable,
  runCadStandardsCheck,
  syncDataLinksInDocument,
  translateDocumentLayers,
  updateDocumentFields,
} from '../src/engine/toolsFeatures';
import type { CadEntity, DrawingDocument } from '../src/engine/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function readRel(rel: string): string {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

describe('Tools Menu Screenshot Parity & Registry Audits', () => {
  const TOOLS_COMMAND_IDS = [
    'SPELL',
    'DRAWORDER',
    'UPDATEFIELD',
    'REFEDIT',
    'DATAEXTRACTION',
    'DATALINK',
    'DATALINKUPDATE',
    'ACTRECORD',
    'ACTSTOP',
    'ACTPLAY',
    'APPLOAD',
    'SCRIPT',
    'VBARUN',
    'VBAIDE',
    'VLISP',
    'IMAGEADJUST',
    'IMAGEQUALITY',
    'IMAGEFRAME',
    'UCS',
    'UCSMAN',
    'GEOGRAPHICLOCATION',
    'STANDARDS',
    'CHECKSTANDARDS',
    'LAYTRANS',
    'LAYOUTWIZARD',
    'DSETTINGS',
    'TABLET',
    'LIST',
    'MASSPROP',
    'TIME',
    'STATUS',
    'SETVAR',
    'MEASURERADIUS',
    'MEASUREANGLE',
    'QUICKCALC',
    'ALIASEDIT',
  ] as const;

  it('registers all 36 Tools commands in COMMAND_REGISTRY and UNIVERSAL_CAD_ICON_IDS with zero alias collisions', () => {
    const regIds = new Set(COMMAND_REGISTRY.map((c) => c.id));
    const iconIds = new Set<string>(UNIVERSAL_CAD_ICON_IDS);

    for (const id of TOOLS_COMMAND_IDS) {
      assert.ok(regIds.has(id), `Expected ${id} in COMMAND_REGISTRY`);
      assert.ok(iconIds.has(id), `Expected ${id} in UNIVERSAL_CAD_ICON_IDS`);
    }

    const aliasOwner = new Map<string, string>();
    for (const cmd of COMMAND_REGISTRY) {
      const seenSelf = new Set<string>();
      for (const raw of cmd.aliases) {
        const up = raw.toUpperCase();
        assert.ok(!seenSelf.has(up), `Self-duplicate alias "${up}" on ${cmd.id}`);
        seenSelf.add(up);
        const existing = aliasOwner.get(up);
        assert.ok(!existing, `Alias "${up}" collides between ${existing} and ${cmd.id}`);
        aliasOwner.set(up, cmd.id);
      }
    }
  });

  it('contains all 32 AutoCAD Classic Tools top-level entries in screenshot order inside TopChrome.tsx', () => {
    const topChrome = readRel('src/components/TopChrome.tsx');
    const startIdx = topChrome.indexOf('Tools: [');
    const endIdx = topChrome.indexOf('Draw: [', startIdx);
    assert.ok(startIdx > 0 && endIdx > startIdx, 'Expected Tools: [...] block in TopChrome.tsx');
    const toolsSection = topChrome.slice(startIdx, endIdx);

    const expectedLabels = [
      "label: 'Workspaces'",
      "label: 'Palettes'",
      "label: 'Toolbars'",
      "label: 'Command Line'",
      "label: 'Clean Screen'",
      "label: 'Spelling'",
      "label: 'Quick Select...'",
      "label: 'Draw Order'",
      "label: 'Isolate'",
      "label: 'Inquiry'",
      "label: 'Update Fields'",
      "label: 'Block Editor'",
      "label: 'Xref and Block In-place Editing'",
      "label: 'Data Extraction...'",
      "label: 'Data Links'",
      "label: 'Action Recorder'",
      "label: 'Load Application...'",
      "label: 'Run Script...'",
      "label: 'Macro'",
      "label: 'AutoLISP'",
      "label: 'Display Image'",
      "label: 'New UCS'",
      "label: 'Named UCS...'",
      "label: 'Geographic Location...'",
      "label: 'CAD Standards'",
      "label: 'Wizards'",
      "label: 'Drafting Settings...'",
      "label: 'Group'",
      "label: 'Ungroup'",
      "label: 'Tablet'",
      "label: 'Customize'",
      "label: 'Options...'",
    ];

    let cursor = -1;
    for (const marker of expectedLabels) {
      const idx = toolsSection.indexOf(marker, cursor + 1);
      assert.ok(idx > cursor, `Missing or out-of-order Tools menu item: ${marker}`);
      cursor = idx;
    }

    assert.ok(toolsSection.includes("label: 'QuickCalc'"), 'Palettes should include QuickCalc');
    assert.ok(toolsSection.includes("label: 'Bring to Front'"), 'Draw Order should include Bring to Front');
    assert.ok(toolsSection.includes("label: 'Region/Mass Properties'"), 'Inquiry should include Region/Mass Properties');
    assert.ok(toolsSection.includes("label: 'Layer Translator...'"), 'CAD Standards should include Layer Translator');
    assert.ok(toolsSection.includes("label: 'Edit Program Parameters (acad.pgp)...'"), 'Customize should include Edit Program Parameters (acad.pgp)...');
  });

  it('uses UniversalWindow exclusively in ToolsModals.tsx with zero raw fixed inset-0 overlays', () => {
    const src = readRel('src/components/ToolsModals.tsx');
    assert.ok(!src.includes('fixed inset-0'), 'ToolsModals.tsx must not render raw fixed inset-0 backdrops');
    assert.ok(src.includes('<UniversalWindow'), 'ToolsModals.tsx must wrap dialogs in UniversalWindow');
  });
});

describe('Tools Engine Utilities (toolsFeatures.ts)', () => {
  it('reorders entities cleanly with applyDrawOrder', () => {
    const base = {
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER' as const,
      lineweight: -1,
      transparency: 0,
    };
    const entities: CadEntity[] = [
      { ...base, id: 'l1', type: 'line', p1: { x: 0, y: 0 }, p2: { x: 100, y: 0 } },
      { ...base, id: 'h1', type: 'hatch', boundary: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }], pattern: 'ANSI31', scale: 1, angle: 0 },
      { ...base, id: 't1', type: 'text', position: { x: 10, y: 10 }, text: 'NOTE', height: 20, rotation: 0, align: 'left', styleId: 'txt_standard' },
      { ...base, id: 'c1', type: 'circle', center: { x: 50, y: 50 }, radius: 25 },
    ];

    assert.deepEqual(
      applyDrawOrder(entities, new Set(['l1']), 'front').map((e) => e.id),
      ['h1', 't1', 'c1', 'l1']
    );
    assert.deepEqual(
      applyDrawOrder(entities, new Set(['c1']), 'back').map((e) => e.id),
      ['c1', 'l1', 'h1', 't1']
    );
    assert.deepEqual(
      applyDrawOrder(entities, new Set(['l1']), 'above').map((e) => e.id),
      ['h1', 'l1', 't1', 'c1']
    );
    assert.deepEqual(
      applyDrawOrder(entities, new Set(), 'text_front').map((e) => e.id),
      ['l1', 'h1', 'c1', 't1']
    );
    assert.deepEqual(
      applyDrawOrder(entities, new Set(), 'hatch_back').map((e) => e.id),
      ['h1', 'l1', 't1', 'c1']
    );
  });

  it('audits drawing spelling and applies case-preserving replacements', () => {
    const base = {
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER' as const,
      lineweight: -1,
      transparency: 0,
    };
    const ents: CadEntity[] = [
      { ...base, id: 'txt1', type: 'text', position: { x: 0, y: 0 }, text: 'Strucutral Beam', height: 20, rotation: 0, align: 'left', styleId: 'txt_standard' },
      { ...base, id: 'tbl1', type: 'table', position: { x: 0, y: 0 }, rows: 1, cols: 1, rowHeights: [100], colWidths: [200], cells: [['Eleavtion']], textHeight: 20 },
    ];
    const issues = auditDrawingSpelling(ents);
    assert.ok(issues.some((i) => i.entityId === 'txt1' && i.word === 'Strucutral'));
    assert.ok(issues.some((i) => i.entityId === 'tbl1' && i.word === 'Eleavtion'));

    const txtIssue = issues.find((i) => i.entityId === 'txt1')!;
    const updated = applySpellingReplacement(ents, txtIssue, 'structural');
    assert.equal((updated[0] as Extract<CadEntity, { type: 'text' }>).text, 'Structural Beam');
  });

  it('evaluates dynamic fields in updateDocumentFields and reports entity & mass properties', () => {
    const doc = createBlankDwgDocument('Station_Bridge_01.dwg');
    const base = {
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER' as const,
      lineweight: -1,
      transparency: 0,
    };
    doc.entities = [
      {
        ...base,
        id: 't_fld',
        type: 'text',
        position: { x: 0, y: 0 },
        text: 'File: %<\\AcVar DrawingName>%',
        height: 200,
        rotation: 0,
        align: 'left',
        styleId: 'txt_standard',
      },
      {
        ...base,
        id: 'rect_p',
        type: 'polyline',
        points: [
          { x: 0, y: 0 },
          { x: 100, y: 0 },
          { x: 100, y: 50 },
          { x: 0, y: 50 },
        ],
        closed: true,
      },
    ];

    const updated = updateDocumentFields(doc);
    assert.equal(updated.updatedCount, 1);
    assert.ok((updated.doc.entities[0] as Extract<CadEntity, { type: 'text' }>).text.includes('Station_Bridge_01.dwg'));

    const listReport = computeEntityListReport([doc.entities[1]], doc);
    assert.equal(listReport.length, 1);
    assert.equal(listReport[0].type, 'polyline');

    const mass = computeMassProperties([doc.entities[1]]);
    assert.equal(mass.regionCount, 1);
    assert.ok(Math.abs(mass.area - 5000) < 1e-6);
    assert.ok(Math.abs(mass.centroid.x - 50) < 1e-6);
    assert.ok(Math.abs(mass.centroid.y - 25) < 1e-6);
  });

  it('extracts drawing BOM rows, parses CSV, and synchronizes Data Links', () => {
    const doc = createBlankDwgDocument('BOM_Test.dwg');
    const base = {
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER' as const,
      lineweight: -1,
      transparency: 0,
    };
    const csvParsed = parseCsvToDataLinkTable('Item,Qty\nBolt M12,24\nPlate,6');
    assert.deepEqual(csvParsed.headers, ['Item', 'Qty']);
    assert.equal(csvParsed.rows.length, 2);

    const tableEnt = {
      ...base,
      id: 'tbl_link',
      type: 'table' as const,
      position: { x: 0, y: 0 },
      rows: 1,
      cols: 1,
      rowHeights: [120],
      colWidths: [280],
      cells: [['Old']],
      textHeight: 80,
    };
    doc.entities = [tableEnt];
    doc.dataLinks = [
      {
        id: 'dl1',
        name: 'Steel_Schedule',
        sourceName: 'schedule.csv',
        headers: csvParsed.headers,
        rows: csvParsed.rows,
        tableEntityId: 'tbl_link',
        updatedAt: new Date().toISOString(),
      },
    ];

    const synced = syncDataLinksInDocument(doc);
    assert.equal(synced.syncedCount, 1);
    const updatedTbl = synced.doc.entities[0] as Extract<CadEntity, { type: 'table' }>;
    assert.equal(updatedTbl.rows, 3);
    assert.deepEqual(updatedTbl.cells[1], ['Bolt M12', '24']);

    const extracted = extractDrawingData(synced.doc, 'all', new Set());
    assert.equal(extracted.length, 1);
    assert.ok(extractionRowsToCsv(extracted).includes('TABLE'));
    const bomTbl = buildExtractionTableEntity(extracted, { x: 0, y: 0 }, '0');
    assert.equal(bomTbl.type, 'table');
    assert.equal(bomTbl.rows, 2);
  });

  it('audits CAD standards, fixes issues, and translates layers', () => {
    const doc = createBlankDwgDocument('Standards_Test.dwg');
    const customLayerId = 'lay_custom';
    doc.layers.push({
      id: customLayerId,
      name: 'TEMP_WALL',
      color: '#ff0000',
      linetype: 'Continuous',
      lineweight: 0.25,
      transparency: 0,
      visible: true,
      frozen: false,
      locked: false,
    });
    doc.entities = [
      {
        id: 'l_override',
        type: 'line',
        layerId: customLayerId,
        color: '#22c55e',
        linetype: 'Dashed',
        lineweight: -1,
        transparency: 0,
        p1: { x: 0, y: 0 },
        p2: { x: 500, y: 0 },
      },
      {
        id: 'l_zero',
        type: 'line',
        layerId: '0',
        color: 'BYLAYER',
        linetype: 'BYLAYER',
        lineweight: -1,
        transparency: 0,
        p1: { x: 10, y: 10 },
        p2: { x: 10, y: 10 },
      },
    ];
    doc.settings.standardsConfig = {
      requiredLayers: ['0', 'S-GRID-STD'],
      enforceByLayer: true,
      checkZeroLength: true,
      checkUnusedStyles: false,
    };

    const issues = runCadStandardsCheck(doc);
    assert.ok(issues.some((i) => i.category === 'layer' && i.layerName === 'S-GRID-STD'));
    assert.ok(issues.some((i) => i.category === 'property' && i.entityId === 'l_override'));
    assert.ok(issues.some((i) => i.category === 'geometry' && i.entityId === 'l_zero'));

    let fixedDoc: DrawingDocument = doc;
    for (const iss of issues) {
      fixedDoc = fixCadStandardIssue(fixedDoc, iss);
    }
    assert.ok(fixedDoc.layers.some((l) => l.name === 'S-GRID-STD'));
    assert.equal(fixedDoc.entities.length, 1);
    assert.equal(fixedDoc.entities[0].color, 'BYLAYER');

    const wallTarget = fixedDoc.layers.find((l) => l.name === 'S-GRID-STD')!;
    const translated = translateDocumentLayers(fixedDoc, { [customLayerId]: wallTarget.id }, true);
    assert.equal(translated.movedCount, 1);
    assert.equal(translated.doc.entities[0].layerId, wallTarget.id);
    assert.ok(!translated.doc.layers.some((l) => l.id === customLayerId));
  });

  it('evaluates QuickCalc math safely and runs Mini-AutoLISP expressions cleanly', () => {
    const math1 = evaluateSafeMathExpression('(120 + 80) * sqrt(16) / 2');
    assert.equal(math1.ok, true);
    assert.equal(math1.value, 400);

    const math2 = evaluateSafeMathExpression('sin(30) + 2^3');
    assert.equal(math2.ok, true);
    assert.ok(Math.abs((math2.value || 0) - 8.5) < 1e-6);

    const math3 = evaluateSafeMathExpression('sinr(pi / 6) + 2^3');
    assert.equal(math3.ok, true);
    assert.ok(Math.abs((math3.value || 0) - 8.5) < 1e-6);

    const unsafe = evaluateSafeMathExpression('window.location');
    assert.equal(unsafe.ok, false);

    const lisp = evaluateMiniAutoLisp('(setq r 50)\n(setq d (* r 2))\n(command "CIRCLE" "0,0" d)\n(princ d)');
    assert.ok(lisp.queuedScriptLines.includes('CIRCLE'));
    assert.ok(lisp.queuedScriptLines.includes('0,0'));
    assert.ok(lisp.queuedScriptLines.includes('100'));
    assert.equal(lisp.returnValue, '100');
  });
});
