import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { importFromDxf } from '../src/engine/dxf';
import { applyWorkspaceBgToDoc, applyWorkspaceBgToTabs } from '../src/engine/tabSyncHelpers';
import { createSampleViewerDocument } from '../src/viewer/parser/viewerMapper';
import {
  ViewerParseAbortError,
  cancelActiveParse,
  isParseAbortError,
  parseDrawingBytes,
} from '../src/viewer/parser/viewerParserClient';
import {
  compareViewerDocuments,
  project3DPoint,
  searchViewerTextEntities,
  type ViewerMarkup,
} from '../src/viewer/ui/viewerAnalysis';
import {
  exportViewerBatchPdfBytes,
  exportViewerDocToDxf,
  exportViewerDocToPdfBytes,
  exportViewerDocToSvg,
} from '../src/viewer/ui/viewerExport';
import type { ViewerDocument } from '../src/viewer/types';

function read(rel: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
}

test('Acknowledgements live in Program and About menus, NOT in Help menu (Studio & Viewer)', () => {
  const studioMenu = read('src/components/studio/StudioMenuBar.tsx');
  assert.match(studioMenu, /id:\s*'program'/);
  assert.match(studioMenu, /label:\s*'Program'/);
  assert.match(studioMenu, /id:\s*'prog-acks'/);
  const studioHelpIdx = studioMenu.indexOf("id: 'help'");
  assert.ok(studioHelpIdx > 0, 'Studio Help menu exists');
  const studioHelpBlock = studioMenu.slice(studioHelpIdx, studioHelpIdx + 1200);
  assert.doesNotMatch(studioHelpBlock, /Open Source Acknowledgements/);
  assert.doesNotMatch(studioHelpBlock, /h-acks/);

  const cadModals = read('src/components/CadModals.tsx');
  const aboutIdx = cadModals.indexOf('export const AboutModal');
  const aboutBlock = cadModals.slice(aboutIdx, aboutIdx + 2400);
  assert.match(aboutBlock, /onOpenAcknowledgements/);
  assert.match(aboutBlock, /Open Source Acknowledgements/);

  const viewerMenu = read('src/viewer/ui/ViewerMenuBar.tsx');
  assert.match(viewerMenu, /id:\s*'program'/);
  assert.match(viewerMenu, /label:\s*'Program'/);
  assert.match(viewerMenu, /id:\s*'prog-acks'/);
  const viewerHelpIdx = viewerMenu.indexOf("id: 'help'");
  assert.ok(viewerHelpIdx > 0, 'Viewer Help menu exists');
  const viewerHelpBlock = viewerMenu.slice(viewerHelpIdx, viewerHelpIdx + 500);
  assert.doesNotMatch(viewerHelpBlock, /Open Source Acknowledgements/);
  assert.doesNotMatch(viewerHelpBlock, /h-acks/);

  const viewerModals = read('src/viewer/ui/ViewerFeatureModals.tsx');
  assert.match(viewerModals, /ViewerAboutModal/);
  assert.match(viewerModals, /Open Source Acknowledgements/);
});

test('Zero coming-soon stubs remain in ViewerMenuBar, ViewerRibbon, or CadMasterViewer', () => {
  const viewerMenu = read('src/viewer/ui/ViewerMenuBar.tsx');
  const viewerRibbon = read('src/viewer/ui/ViewerRibbon.tsx');
  const viewerMain = read('src/viewer/ui/CadMasterViewer.tsx');

  assert.doesNotMatch(viewerMenu, /soon\s*:\s*true/);
  assert.doesNotMatch(viewerMenu, /onComingSoon/);
  assert.doesNotMatch(viewerMenu, /Coming soon/);

  assert.doesNotMatch(viewerRibbon, /\bsoon\b/);
  assert.doesNotMatch(viewerRibbon, /onComingSoon/);
  assert.doesNotMatch(viewerRibbon, /Coming soon/);

  assert.doesNotMatch(viewerMain, /comingSoon\(/);
  assert.doesNotMatch(viewerMain, /Layout 1 \(Soon\)/);
  assert.doesNotMatch(viewerMain, /Layout 2 \(Soon\)/);
});

test('No lucide-react imports or forbidden browser popups in new/updated Studio & Viewer UI files', () => {
  const files = [
    'src/components/studio/StudioMenuBar.tsx',
    'src/viewer/ui/ViewerMenuBar.tsx',
    'src/viewer/ui/ViewerRibbon.tsx',
    'src/viewer/ui/ViewerFeatureModals.tsx',
    'src/viewer/ui/CadMasterViewer.tsx',
    'src/viewer/ui/CadMasterTouchViewer.tsx',
    'src/viewer/ui/viewerExport.ts',
    'src/viewer/ui/viewerAnalysis.ts',
  ];
  for (const file of files) {
    const src = read(file);
    assert.doesNotMatch(src, /lucide-react/, `${file} must not import lucide-react`);
    assert.doesNotMatch(src, /\bwindow\.open\s*\(/, `${file} must not call window.open`);
    assert.doesNotMatch(src, /\bwindow\.alert\s*\(/, `${file} must not call window.alert`);
    assert.doesNotMatch(src, /\bwindow\.confirm\s*\(/, `${file} must not call window.confirm`);
  }
});

test('viewerExport generates valid DXF (round-trip), SVG, single PDF, and 2-sheet Batch Plot PDF', () => {
  const doc = createSampleViewerDocument();
  const markups: ViewerMarkup[] = [
    { id: 'm1', kind: 'note', p1: { x: 10, y: 10 }, text: 'Check Beam', color: '#f43f5e', createdAt: 1 },
    { id: 'm2', kind: 'line', p1: { x: 0, y: 0 }, p2: { x: 20, y: 15 }, color: '#f43f5e', createdAt: 2 },
  ];

  const dxf = exportViewerDocToDxf(doc, { markups, showMarkups: true });
  assert.match(dxf, /SECTION\n2\nENTITIES/);
  assert.match(dxf, /REDLINE/);
  assert.match(dxf, /Check Beam/);
  assert.match(dxf, /EOF\n$/);

  // Round-trip DXF check using Studio's DXF importer
  const roundTrip = importFromDxf(dxf, 'roundtrip.dxf');
  assert.ok(roundTrip.document, 'Exported DXF should re-import cleanly');
  assert.ok(roundTrip.document!.entities.length > 0, 'Round-tripped DXF should retain entities');

  const svg = exportViewerDocToSvg(doc, { markups, showMarkups: true });
  assert.match(svg, /^<\?xml/);
  assert.match(svg, /<svg /);
  assert.match(svg, /Check Beam/);

  const pdfBytes = exportViewerDocToPdfBytes(doc, { markups, showMarkups: true });
  const pdfText = new TextDecoder('latin1').decode(pdfBytes);
  assert.match(pdfText, /^%PDF-1\.4/);
  assert.match(pdfText, /\/Count 1/);
  assert.match(pdfText, /%%EOF\n$/);

  const batchBytes = exportViewerBatchPdfBytes(doc, { markups, showMarkups: true }, ['Distance 12.50 m']);
  const batchText = new TextDecoder('latin1').decode(batchBytes);
  assert.match(batchText, /^%PDF-1\.4/);
  assert.match(batchText, /\/Count 2/);
  assert.match(batchText, /Layer & Review Schedule/);
  assert.match(batchText, /%%EOF\n$/);
});

test('viewerAnalysis text search, drawing compare diff, and 3D orbit projection', () => {
  const baseDoc: ViewerDocument = {
    id: 'base',
    filename: 'base.dxf',
    format: 'dxf',
    byteSize: 100,
    sha256: 'abc',
    readOnly: true,
    units: 'm',
    layers: [
      { id: 'l1', name: 'WALLS', color: '#ffffff', visible: true, entityCount: 2 },
      { id: 'l2', name: 'HIDDEN', color: '#888888', visible: false, entityCount: 1 },
    ],
    entities: [
      { id: 'e1', type: 'line', layerId: 'l1', p1: { x: 0, y: 0 }, p2: { x: 10, y: 0 } },
      { id: 'e2', type: 'line', layerId: 'l1', p1: { x: 0, y: 0 }, p2: { x: 0, y: 5 } },
      { id: 't1', type: 'text', layerId: 'l1', position: { x: 2, y: 2 }, height: 1, rotation: 0, content: 'Main Lobby' },
      { id: 't2', type: 'text', layerId: 'l2', position: { x: 3, y: 3 }, height: 1, rotation: 0, content: 'Secret Lobby' },
    ],
    bbox: { minX: 0, minY: 0, maxX: 10, maxY: 5 },
    warnings: [],
    parsedVia: 'sample',
    parseDurationMs: 1,
  };

  const matches = searchViewerTextEntities(baseDoc, 'lobby', { l1: true, l2: false });
  assert.equal(matches.length, 1);
  assert.equal(matches[0].content, 'Main Lobby');

  const compareDoc: ViewerDocument = {
    ...baseDoc,
    id: 'cmp',
    filename: 'rev2.dxf',
    entities: [
      { id: 'e1', type: 'line', layerId: 'l1', p1: { x: 0, y: 0 }, p2: { x: 10, y: 0 } },
      { id: 'e3', type: 'line', layerId: 'l1', p1: { x: 10, y: 0 }, p2: { x: 10, y: 5 } },
    ],
  };

  const diff = compareViewerDocuments(baseDoc, compareDoc, 0.05);
  assert.equal(diff.unchangedCount, 1);
  assert.equal(diff.added.length, 1);
  assert.equal(diff.removed.length, 1);

  const pTop = project3DPoint(5, 0, 10, 0, Math.PI / 2);
  assert.ok(Math.abs(pTop.x - 5) < 1e-6);
  assert.ok(Math.abs(pTop.y - -10) < 1e-6);
});

test('Touch Viewer supports customBgColor, color picker presets, and parse cancel button', () => {
  const touch = read('src/viewer/ui/CadMasterTouchViewer.tsx');
  assert.match(touch, /customBgColor/);
  assert.match(touch, /onChangeCustomBgColor/);
  assert.match(touch, /data-model-bg-picker="touch-viewer"/);
  assert.match(touch, /onCancelParse/);
  assert.match(touch, /MODEL_WORKSPACE_BG_PRESETS/);
});

test('tabSyncHelpers keeps doc and tabs synchronized without unnecessary cloning', () => {
  const doc = { settings: { backgroundColor: '#02060c', crosshairColor: '#ffffff', grid: true } };
  const sameDoc = applyWorkspaceBgToDoc(doc, '#02060c', '#ffffff');
  assert.equal(sameDoc, doc, 'Unchanged doc should retain reference');

  const lightDoc = applyWorkspaceBgToDoc(doc, '#f8fafc', '#0f172a');
  assert.equal(lightDoc.settings.backgroundColor, '#f8fafc');
  assert.equal(lightDoc.settings.crosshairColor, '#0f172a');
  assert.equal(lightDoc.settings.grid, true);

  const tabs = [
    { id: 't1', doc },
    { id: 't2', doc: { settings: { backgroundColor: '#f8fafc', crosshairColor: '#0f172a', grid: false } } },
  ];
  const updated = applyWorkspaceBgToTabs(tabs, '#f8fafc', '#0f172a');
  assert.equal(updated[0].doc.settings.backgroundColor, '#f8fafc');
  assert.equal(updated[0].doc.settings.crosshairColor, '#0f172a');
  assert.equal(updated[1], tabs[1], 'Already-synced tab should retain reference');
});

test('viewerParserClient honors AbortSignal and exposes cancelActiveParse', async () => {
  assert.equal(typeof cancelActiveParse, 'function');
  const ctrl = new AbortController();
  ctrl.abort();

  await assert.rejects(
    () => parseDrawingBytes(new ArrayBuffer(16), 'test.dxf', undefined, ctrl.signal),
    (err: unknown) => isParseAbortError(err) && err instanceof ViewerParseAbortError
  );
  assert.doesNotThrow(() => cancelActiveParse('test cleanup'));
});
