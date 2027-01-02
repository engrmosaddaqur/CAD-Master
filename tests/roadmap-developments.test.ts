import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DeltaUndoStack, describeEntityDelta } from '../src/engine/deltaHistory';
import {
  buildUnifiedHistoryTimeline,
  jumpSnapshotHistory,
} from '../src/engine/historyTimeline';
import {
  computeEntityLodDecision,
  runSpatialCullBenchmark,
  shouldCullByScreenSize,
} from '../src/engine/rendererPerf';
import { pickPresenceColor } from '../src/engine/collabService';
import { createBlankDwgDocument } from '../src/engine/templates';
import type { CadEntity, DrawingDocument } from '../src/engine/types';

function makeLine(id: string, x1: number, y1: number, x2: number, y2: number): CadEntity {
  return {
    id,
    type: 'line',
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    p1: { x: x1, y: y1 },
    p2: { x: x2, y: y2 },
  };
}

function makeDoc(count: number, startIdx = 0): DrawingDocument {
  const base = createBlankDwgDocument();
  const entities: CadEntity[] = [];
  for (let i = 0; i < count; i++) {
    const idx = startIdx + i;
    entities.push(makeLine(`l_${idx}`, idx, 0, idx + 10, 5));
  }
  return { ...base, entities };
}

test('DeltaUndoStack auto-labels edits, reports timeline, and jumps multiple steps accurately', () => {
  const stack = new DeltaUndoStack(50);
  const d0 = makeDoc(2000);
  const d1 = { ...d0, entities: [...d0.entities, makeLine('extra_1', 0, 0, 5, 5), makeLine('extra_2', 1, 1, 6, 6)] };
  const d2 = { ...d1, entities: d1.entities.slice(0, -1) }; // -1 removed

  assert.equal(stack.record(d0, d1), true);
  assert.equal(stack.record(d1, d2, 'Trim trailing edge'), true);

  const tl = stack.getTimeline(d2.entities.length);
  assert.equal(tl.undo.length, 2);
  assert.equal(tl.undo[0].label, 'Trim trailing edge');
  assert.equal(tl.undo[0].entityCount, 2002);
  assert.equal(tl.undo[1].label, '+2 added');
  assert.equal(tl.undo[1].entityCount, 2000);

  const back = stack.jump(d2, 'undo', 2);
  assert.ok(back);
  assert.equal(back.jumpedSteps, 2);
  assert.equal(back.doc.entities.length, 2000);

  const tlAfterUndo = stack.getTimeline(back.doc.entities.length);
  assert.equal(tlAfterUndo.redo.length, 2);
  assert.equal(tlAfterUndo.redo[0].label, '+2 added');
  assert.equal(tlAfterUndo.redo[1].label, 'Trim trailing edge');

  const fwd = stack.jump(back.doc, 'redo', 2);
  assert.ok(fwd);
  assert.equal(fwd.doc.entities.length, 2001);
  assert.equal(describeEntityDelta(3, 1, 2), '+3 added, -1 removed, 2 edited');
});

test('jumpSnapshotHistory preserves exact LIFO ordering across multi-step jumps', () => {
  const s0 = makeDoc(1);
  const s1 = makeDoc(2);
  const s2 = makeDoc(3);
  const s3 = makeDoc(4);

  const back = jumpSnapshotHistory(s3, [s0, s1, s2], [], 'undo', 2);
  assert.ok(back);
  assert.equal(back.targetDoc.entities.length, 2);
  assert.deepEqual(back.nextUndo.map((d) => d.entities.length), [1]);
  // Top of redoStack (last element) must be s2 (len 3), underneath s3 (len 4)
  assert.deepEqual(back.nextRedo.map((d) => d.entities.length), [4, 3]);

  const fwd = jumpSnapshotHistory(back.targetDoc, back.nextUndo, back.nextRedo, 'redo', 2);
  assert.ok(fwd);
  assert.equal(fwd.targetDoc.entities.length, 4);
  assert.deepEqual(fwd.nextUndo.map((d) => d.entities.length), [1, 2, 3]);
  assert.equal(fwd.nextRedo.length, 0);
});

test('buildUnifiedHistoryTimeline switches to delta mode on >=2000 entity drawings', () => {
  const delta = new DeltaUndoStack(50);
  const d0 = makeDoc(2005);
  const d1 = { ...d0, entities: [...d0.entities, makeLine('n1', 0, 0, 10, 10)] };
  delta.record(d0, d1, 'Add boundary line');

  const tl = buildUnifiedHistoryTimeline(d1.entities.length, [], [], delta);
  assert.equal(tl.mode, 'delta');
  assert.equal(tl.undoCount, 1);
  assert.equal(tl.undo[0].label, 'Add boundary line');

  const snapTl = buildUnifiedHistoryTimeline(10, [makeDoc(8), makeDoc(9)], [], null);
  assert.equal(snapTl.mode, 'snapshot');
  assert.equal(snapTl.undoCount, 2);
});

test('rendererPerf LOD culling heuristics and 50k spatial benchmark stay fast', () => {
  const interactive = computeEntityLodDecision(true, 50000, true);
  assert.equal(interactive.cullSubPixelPx, 0);
  assert.equal(interactive.skipHatchPattern, false);

  const heavy = computeEntityLodDecision(true, 20000, false);
  assert.equal(heavy.skipDenseText, true);
  assert.equal(heavy.skipHatchPattern, true);
  assert.equal(
    shouldCullByScreenSize({ minX: 0, minY: 0, maxX: 0.2, maxY: 0.2 }, 1, heavy.cullSubPixelPx, 'line'),
    true
  );
  assert.equal(
    shouldCullByScreenSize({ minX: 0, minY: 0, maxX: 0.2, maxY: 0.2 }, 1, heavy.cullSubPixelPx, 'point'),
    false
  );

  const bench = runSpatialCullBenchmark(50000);
  assert.equal(bench.entityCount, 50000);
  assert.ok(bench.culledPercent > 90, `Expected >90% culled, got ${bench.culledPercent}%`);
  assert.ok(bench.queryMs < 150, `Expected fast spatial query (<150ms), got ${bench.queryMs}ms`);
});

test('collaboration presence color helper is deterministic and packaging assets exist', () => {
  assert.equal(pickPresenceColor('user_alpha'), pickPresenceColor('user_alpha'));
  assert.match(pickPresenceColor('user_alpha'), /^#[0-9a-f]{6}$/i);

  const root = process.cwd();
  assert.ok(fs.existsSync(path.join(root, 'server.ts')));
  assert.ok(fs.existsSync(path.join(root, 'playwright.config.ts')));
  assert.ok(fs.existsSync(path.join(root, 'e2e', 'cadmaster.spec.ts')));

  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')) as {
    scripts?: Record<string, string>;
  };
  assert.ok(pkg.scripts?.['check:release']);
  assert.ok(pkg.scripts?.['test:e2e']);
  assert.ok(pkg.scripts?.['start']);

  const electronMain = fs.readFileSync(path.join(root, 'electron', 'main.cjs'), 'utf8');
  assert.ok(electronMain.includes('second-instance'));
  assert.ok(electronMain.includes('open-file'));
  assert.ok(electronMain.includes('app:consume-pending-open-file'));

  const rules = fs.readFileSync(path.join(root, 'firestore.rules'), 'utf8');
  assert.ok(rules.includes('match /presence/{userId}'));
  assert.ok(rules.includes('match /locks/{lockId}'));
  assert.ok(rules.includes('match /comments/{commentId}'));
});

test('new modular bounds, DXF async worker fallback, presence helpers, and release hardening', async () => {
  const { computeSimpleEntityBBox, unionBBoxes } = await import('../src/engine/geometryBounds');
  const { parseDxfAsync } = await import('../src/engine/dxfClient');
  const { formatPresenceAge, isCollaboratorActive } = await import('../src/engine/collabService');
  const { CloudRevisionConflictError } = await import('../src/engine/firebaseClient');

  const b1 = computeSimpleEntityBBox(makeLine('a', -5, 2, 10, 8));
  assert.deepEqual(b1, { minX: -5, minY: 2, maxX: 10, maxY: 8 });
  assert.deepEqual(unionBBoxes(b1, { minX: 0, minY: -3, maxX: 20, maxY: 4 }), {
    minX: -5,
    minY: -3,
    maxX: 20,
    maxY: 8,
  });

  const parsed = await parseDxfAsync('', 'empty.dxf');
  assert.equal(parsed.ranInWorker, false);
  assert.ok(parsed.report);

  const now = Date.parse('2026-12-30T04:00:00Z');
  assert.equal(isCollaboratorActive({ updatedAtIso: '2026-12-30T03:59:30Z' }, now), true);
  assert.equal(isCollaboratorActive({ updatedAtIso: '2026-12-30T03:50:00Z' }, now), false);
  assert.equal(formatPresenceAge('2026-12-30T03:59:55Z', now), 'now');
  assert.equal(formatPresenceAge('2026-12-30T03:57:00Z', now), '3m ago');

  const err = new CloudRevisionConflictError(2, 5);
  assert.equal(err.expectedRevision, 2);
  assert.equal(err.remoteRevision, 5);

  const root = process.cwd();
  const serverSrc = fs.readFileSync(path.join(root, 'server.ts'), 'utf8');
  assert.ok(serverSrc.includes('X-Content-Type-Options'));
  assert.ok(serverSrc.includes('MAX_CONCURRENT_DWG_EXPORTS'));

  const ciSrc = fs.readFileSync(path.join(root, '.github', 'workflows', 'ci-tests.yml'), 'utf8');
  assert.ok(ciSrc.includes('npx eslint firestore.rules'));

  const builderSrc = fs.readFileSync(path.join(root, 'electron-builder.yml'), 'utf8');
  assert.ok(builderSrc.includes('AppImage'));
  assert.ok(builderSrc.includes('dmg'));

  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')) as {
    scripts?: Record<string, string>;
  };
  assert.equal(pkg.scripts?.['dev'], 'tsx server.ts');
  assert.ok(serverSrc.includes("app.use('/api'"));

  const { checkDwgServerExportStatus, exportDxfViaServerToDwg } = await import(
    '../src/engine/dwgServerExport'
  );
  const origFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response('<!doctype html><html></html>', {
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    })) as typeof fetch;
  try {
    const status = await checkDwgServerExportStatus();
    assert.equal(status.available, false);
    assert.equal(status.engine, 'none');

    const exp = await exportDxfViaServerToDwg('0\nSECTION\n', 'test');
    assert.equal(exp.ok, false);
    assert.equal(exp.fallbackUsed, true);
  } finally {
    globalThis.fetch = origFetch;
  }

  const { exportDxfAsync, exportSvgAsync } = await import('../src/engine/exportClient');
  const smallDoc = makeDoc(5);
  const dxfOut = await exportDxfAsync(smallDoc);
  assert.equal(dxfOut.ranInWorker, false);
  assert.ok(dxfOut.report.dxfText?.includes('SECTION'));

  const svgOut = await exportSvgAsync(smallDoc, { background: 'dark' });
  assert.equal(svgOut.ranInWorker, false);
  assert.ok(svgOut.result.svgText.includes('<svg'));

  const ribbonSrc = fs.readFileSync(path.join(root, 'src', 'components', 'CadRibbon.tsx'), 'utf8');
  assert.ok(ribbonSrc.includes("import type { RailToolModalId } from './RailToolsModal'"));
  assert.ok(ribbonSrc.includes('lazy('));

  const publishSrc = fs.readFileSync(path.join(root, 'src', 'components', 'PublishModal.tsx'), 'utf8');
  assert.ok(publishSrc.includes('useCloudSaveConflict'));

  const collabOverlaySrc = fs.readFileSync(
    path.join(root, 'src', 'components', 'studio', 'StudioCollabCanvasOverlay.tsx'),
    'utf8'
  );
  assert.ok(collabOverlaySrc.includes('Drawing checked out by'));
  assert.ok(collabOverlaySrc.includes('onSelectComment'));

  const collabPanelSrc = fs.readFileSync(
    path.join(root, 'src', 'components', 'studio', 'StudioCollabPanel.tsx'),
    'utf8'
  );
  assert.ok(collabPanelSrc.includes('surfaceSubError'));

  const e2eSrc = fs.readFileSync(path.join(root, 'e2e', 'cadmaster.spec.ts'), 'utf8');
  assert.ok(e2eSrc.includes("page.on('pageerror'"));
  assert.ok(e2eSrc.includes("page.on('console'"));

  const { exportPdfAsync, exportPublishPackagePdfAsync } = await import(
    '../src/engine/exportClient'
  );
  const singlePdf = await exportPdfAsync(smallDoc, {
    paperSize: 'A3',
    orientation: 'landscape',
    plotArea: 'extents',
    scaleMode: 'fit',
    customScale: 1,
    colorMode: 'color',
    useLineweights: true,
  });
  assert.equal(singlePdf.ranInWorker, false);
  assert.ok(singlePdf.bytes.byteLength > 100);

  const pkgPdf = await exportPublishPackagePdfAsync(smallDoc, {
    layoutIds: smallDoc.layouts.map((l) => l.id),
    colorMode: 'color',
    includePlotStamp: true,
  });
  assert.equal(pkgPdf.ranInWorker, false);
  assert.ok(pkgPdf.bytes.byteLength > 100);

  assert.ok(collabPanelSrc.includes('role="dialog"'));
  assert.ok(collabPanelSrc.includes('commentFilter'));
  assert.ok(collabPanelSrc.includes('commentSearch'));
  assert.ok(collabPanelSrc.includes("e.key === 'Escape'"));
  assert.ok(collabOverlaySrc.includes('aria-label={`Jump to review comment'));

  assert.ok(fs.existsSync(path.join(root, 'src', 'components', 'studio', 'studioTypes.ts')));
  assert.equal(fs.existsSync(path.join(root, 'src', 'components', 'studio', 'StudioHeader.tsx')), false);
  assert.ok(fs.existsSync(path.join(root, 'Dockerfile')));
  assert.ok(fs.existsSync(path.join(root, '.dockerignore')));
});
