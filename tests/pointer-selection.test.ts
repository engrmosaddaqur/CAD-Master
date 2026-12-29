import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMFORTABLE_PICK_PADDING_PX,
  applyPickToSelection,
  computeEffectivePickTolerancePx,
  resolveClickSelectionCandidate,
  resolveEmptyReleaseAction,
} from '../src/engine/selectionSystem';
import { hitTestAllEntities } from '../src/engine/math';
import type { CadEntity } from '../src/engine/types';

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

test('computeEffectivePickTolerancePx adds forgiving click cushion and clamps range', () => {
  assert.equal(computeEffectivePickTolerancePx(undefined, false), 12);
  assert.equal(computeEffectivePickTolerancePx(undefined, true), 12 + COMFORTABLE_PICK_PADDING_PX);
  assert.equal(computeEffectivePickTolerancePx(6, false), 10);
  assert.equal(computeEffectivePickTolerancePx(6, true), 10 + COMFORTABLE_PICK_PADDING_PX);
  assert.equal(computeEffectivePickTolerancePx(40, false), 28);
});

test('resolveClickSelectionCandidate selects immediately on first click and cycles smoothly on repeat click', () => {
  const l1 = makeLine('l1', 0, 0, 100, 0);
  const l2 = makeLine('l2', 0, 0, 0, 100);
  const hits = hitTestAllEntities({ x: 2, y: 2 }, [l1, l2], 15);
  assert.equal(hits.length, 2);

  // First click selects top/closest hit immediately without blocking popup
  const click1 = resolveClickSelectionCandidate({
    hits,
    screenX: 200,
    screenY: 200,
    nowMs: 1000,
    selectionCyclingEnabled: true,
    explicitPopupRequested: false,
    lastClick: null,
  });
  assert.equal(click1.kind, 'pick');
  if (click1.kind === 'pick') {
    assert.equal(click1.cycled, false);
    assert.equal(click1.entity.id, hits[0].id);
  }

  // Repeat click at same spot within 1.8s cycles to the second overlapping entity
  const click2 = resolveClickSelectionCandidate({
    hits,
    screenX: 202,
    screenY: 201,
    nowMs: 1450,
    selectionCyclingEnabled: true,
    explicitPopupRequested: false,
    lastClick: click1.nextLastClick,
  });
  assert.equal(click2.kind, 'pick');
  if (click2.kind === 'pick') {
    assert.equal(click2.cycled, true);
    assert.equal(click2.entity.id, hits[1].id);
  }

  // Explicit Ctrl+Shift+Click opens the Selection Cycling popup menu
  const popup = resolveClickSelectionCandidate({
    hits,
    screenX: 202,
    screenY: 201,
    nowMs: 1600,
    selectionCyclingEnabled: true,
    explicitPopupRequested: true,
    lastClick: click2.nextLastClick,
  });
  assert.equal(popup.kind, 'cycle_menu');

  // Clicking later (> 1.8s) or further away resets to primary hit
  const later = resolveClickSelectionCandidate({
    hits,
    screenX: 202,
    screenY: 201,
    nowMs: 5000,
    selectionCyclingEnabled: true,
    explicitPopupRequested: false,
    lastClick: click2.nextLastClick,
  });
  assert.equal(later.kind, 'pick');
  if (later.kind === 'pick') {
    assert.equal(later.cycled, false);
    assert.equal(later.entity.id, hits[0].id);
  }
});

test('resolveEmptyReleaseAction makes drag selection snappy and click-on-empty deselect cleanly', () => {
  // PICKDRAG=2 (default hybrid)
  assert.equal(
    resolveEmptyReleaseAction({
      pickDrag: 2,
      isDragging: true,
      movedPx: 8,
      hasSelection: true,
      inCmdSelect: false,
      hasModifier: false,
    }),
    'box'
  );
  assert.equal(
    resolveEmptyReleaseAction({
      pickDrag: 2,
      isDragging: true,
      movedPx: 2,
      hasSelection: true,
      inCmdSelect: false,
      hasModifier: false,
    }),
    'clear'
  );
  assert.equal(
    resolveEmptyReleaseAction({
      pickDrag: 2,
      isDragging: true,
      movedPx: 2,
      hasSelection: false,
      inCmdSelect: false,
      hasModifier: false,
    }),
    'keep_two_click'
  );

  // PICKDRAG=1 (press-and-drag)
  assert.equal(
    resolveEmptyReleaseAction({
      pickDrag: 1,
      isDragging: true,
      movedPx: 6,
      hasSelection: false,
      inCmdSelect: false,
      hasModifier: false,
    }),
    'box'
  );
  assert.equal(
    resolveEmptyReleaseAction({
      pickDrag: 1,
      isDragging: true,
      movedPx: 2,
      hasSelection: false,
      inCmdSelect: false,
      hasModifier: false,
    }),
    'clear'
  );

  // PICKDRAG=0 (classic 2-click)
  assert.equal(
    resolveEmptyReleaseAction({
      pickDrag: 0,
      isDragging: true,
      movedPx: 40,
      hasSelection: true,
      inCmdSelect: false,
      hasModifier: false,
    }),
    'keep_two_click'
  );
});

test('comfortable left-click flow supports cumulative pick and Shift-click deselect', () => {
  const step1 = applyPickToSelection({
    currentSelectedIds: new Set(),
    pickedId: 'l1',
    pickStyleGroup: true,
    pickAdd: 2,
    shiftKey: false,
    inCmdSelect: false,
  });
  assert.deepEqual(Array.from(step1.nextSelectedIds), ['l1']);

  const step2 = applyPickToSelection({
    currentSelectedIds: step1.nextSelectedIds,
    pickedId: 'l2',
    pickStyleGroup: true,
    pickAdd: 2,
    shiftKey: false,
    inCmdSelect: false,
  });
  assert.deepEqual(Array.from(step2.nextSelectedIds).sort(), ['l1', 'l2']);

  const step3 = applyPickToSelection({
    currentSelectedIds: step2.nextSelectedIds,
    pickedId: 'l1',
    pickStyleGroup: true,
    pickAdd: 2,
    shiftKey: true,
    inCmdSelect: false,
  });
  assert.deepEqual(Array.from(step3.nextSelectedIds), ['l2']);
});

test('formatEntityHoverSummary produces concise type, layer, color, and metric tooltips', async () => {
  const { formatEntityHoverSummary } = await import('../src/engine/selectionSystem');

  const lineSummary = formatEntityHoverSummary(makeLine('lh', 0, 0, 30, 40), 'Walls', 'mm');
  assert.equal(lineSummary.title, 'LINE');
  assert.equal(lineSummary.layer, 'Walls');
  assert.equal(lineSummary.color, 'BYLAYER');
  assert.equal(lineSummary.metric, 'L 50.00 mm');

  const circleSummary = formatEntityHoverSummary(
    {
      id: 'c1',
      type: 'circle',
      layerId: '0',
      color: '#ff0000',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      center: { x: 0, y: 0 },
      radius: 12.5,
    },
    'Fixtures',
    'mm'
  );
  assert.equal(circleSummary.title, 'CIRCLE');
  assert.equal(circleSummary.color, '#FF0000');
  assert.equal(circleSummary.metric, 'R 12.50 mm');

  const rectSummary = formatEntityHoverSummary(
    {
      id: 'r1',
      type: 'rect',
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      p1: { x: 0, y: 0 },
      p2: { x: 20, y: 10 },
    },
    'Rooms',
    'm'
  );
  assert.equal(rectSummary.metric, 'Area 200.00 m²');
  assert.equal(rectSummary.locked, false);

  const lockedBlock = formatEntityHoverSummary(
    {
      id: 'b1',
      type: 'blockref',
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      blockName: 'DOOR_90',
      position: { x: 0, y: 0 },
      scaleX: 2,
      scaleY: 2,
      rotation: 0,
      attributes: { TAG: 'D1', WIDTH: '900' },
    },
    'Doors',
    'mm',
    undefined,
    true
  );
  assert.equal(lockedBlock.locked, true);
  assert.equal(lockedBlock.metric, '2 attrs · ×2');

  const dimSummary = formatEntityHoverSummary(
    {
      id: 'd1',
      type: 'dimension',
      subtype: 'linear',
      linearAxis: 'horizontal',
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      p1: { x: 0, y: 0 },
      p2: { x: 120, y: 30 },
      textPos: { x: 60, y: 50 },
      styleId: 'default',
    },
    'Dims',
    'mm'
  );
  assert.equal(dimSummary.metric, '120.00 mm');

  const hatchSummary = formatEntityHoverSummary(
    {
      id: 'h1',
      type: 'hatch',
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      pattern: 'ANSI31',
      scale: 1.5,
      angle: 0,
      boundary: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }],
    },
    'Hatch',
    'm'
  );
  assert.equal(hatchSummary.metric, 'Area 100.00 m² · ×1.500');
});

test('filterSelectableEntities filters interactive selection candidates by category', async () => {
  const { filterSelectableEntities } = await import('../src/engine/selectionSystem');

  const sample: CadEntity[] = [
    makeLine('ln1', 0, 0, 10, 0),
    {
      id: 'arc1',
      type: 'arc',
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      center: { x: 0, y: 0 },
      radius: 5,
      startAngle: 0,
      endAngle: Math.PI / 2,
    },
    {
      id: 'txt1',
      type: 'text',
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      position: { x: 0, y: 0 },
      height: 3,
      text: 'Note',
      rotation: 0,
      align: 'left',
      styleId: 'txt_standard',
    },
    {
      id: 'dim1',
      type: 'dimension',
      subtype: 'linear',
      linearAxis: 'horizontal',
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      p1: { x: 0, y: 0 },
      p2: { x: 20, y: 0 },
      textPos: { x: 10, y: 5 },
      styleId: 'default',
    },
    {
      id: 'blk1',
      type: 'blockref',
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      blockName: 'CHAIR',
      position: { x: 0, y: 0 },
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
    },
    {
      id: 'ht1',
      type: 'hatch',
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      pattern: 'SOLID',
      scale: 1,
      angle: 0,
      boundary: [{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 5, y: 5 }],
    },
  ];

  assert.equal(filterSelectableEntities(sample, 'all').length, 6);
  assert.deepEqual(filterSelectableEntities(sample, 'lines').map((e) => e.id), ['ln1', 'arc1']);
  assert.deepEqual(filterSelectableEntities(sample, 'text').map((e) => e.id), ['txt1']);
  assert.deepEqual(filterSelectableEntities(sample, 'dimensions').map((e) => e.id), ['dim1']);
  assert.deepEqual(filterSelectableEntities(sample, 'blocks').map((e) => e.id), ['blk1']);
  assert.deepEqual(filterSelectableEntities(sample, 'hatches').map((e) => e.id), ['ht1']);
});


