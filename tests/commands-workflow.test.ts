import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMMAND_REGISTRY,
  getCommandCursorSpec,
  getCommandStepPrompt,
  resolveCommandInput,
} from '../src/engine/commands';
import { DRAW_TOOLS, MODIFY_TOOLS, DIMENSION_TOOLS } from '../src/components/VerticalToolbars';
import {
  breakEntityBetweenPoints,
  chamferLines,
  circleFrom3Points,
  closestPointOnSegment,
  computeThroughOffsetDistance,
  explodeEntity,
  extendLineToBoundary,
  filletLines,
  getEntityLength,
  getPickableEdgeEndpoints,
  joinEntities,
  lengthenEntityAdvanced,
  offsetEntity,
  offsetPolylinePoints,
  stretchEntity,
  trimLineAtPick,
  trimPolylineAtPick,
} from '../src/engine/math';
import { createBuildingPlanDocument } from '../src/engine/templates';
import type { ArcEntity, CircleEntity, LineEntity, MLineEntity, PolygonEntity, PolylineEntity, RectEntity } from '../src/engine/types';

const base = {
  layerId: '0',
  color: 'BYLAYER',
  linetype: 'Continuous' as const,
  lineweight: 0.25,
  transparency: 0,
};

test('All 48 Draw/Modify/Dimension toolbar tools resolve cleanly via command registry and aliases', () => {
  assert.equal(DRAW_TOOLS.length, 18);
  assert.equal(MODIFY_TOOLS.length, 18);
  assert.equal(DIMENSION_TOOLS.length, 12);

  for (const tool of [...DRAW_TOOLS, ...MODIFY_TOOLS, ...DIMENSION_TOOLS]) {
    const byId = resolveCommandInput(tool.id);
    assert.ok(byId, `Expected command ${tool.id} to resolve by ID`);
    assert.equal(byId.id, tool.id);

    const byAlias = resolveCommandInput(tool.alias);
    assert.ok(byAlias, `Expected alias ${tool.alias} for ${tool.id} to resolve`);
    assert.equal(byAlias.id, tool.id);
  }

  for (const def of COMMAND_REGISTRY) {
    assert.equal(resolveCommandInput(def.id)?.id, def.id);
    for (const alias of def.aliases) {
      assert.equal(resolveCommandInput(alias)?.id, def.id);
    }
  }

  assert.equal(resolveCommandInput('lin')?.id, 'LINE');
  assert.equal(resolveCommandInput('rect')?.id, 'RECTANG');
  assert.equal(resolveCommandInput('unknown_cmd'), null);
});

test('Exploding compound Rect/MLine enables Trim, Fillet, Chamfer, Extend, and Join', () => {
  const rect: RectEntity = {
    ...base,
    id: 'rect1',
    type: 'rect',
    p1: { x: 0, y: 0 },
    p2: { x: 1000, y: 800 },
  };
  const cutter: LineEntity = {
    ...base,
    id: 'cut1',
    type: 'line',
    p1: { x: 500, y: -200 },
    p2: { x: 500, y: 1000 },
  };

  const parts = explodeEntity(rect).filter((e): e is LineEntity => e.type === 'line');
  assert.equal(parts.length, 4);

  // Pick bottom edge around (750, 0) and trim against cutter at x=500
  let bottomEdge = parts[0];
  let bestDist = Infinity;
  for (const seg of parts) {
    const d = closestPointOnSegment({ x: 750, y: 0 }, seg.p1, seg.p2).distance;
    if (d < bestDist) {
      bestDist = d;
      bottomEdge = seg;
    }
  }

  const trimmed = trimLineAtPick(bottomEdge, { x: 750, y: 0 }, [cutter, ...parts.filter((p) => p.id !== bottomEdge.id)]);
  assert.ok(trimmed && trimmed.length === 1);
  assert.ok(Math.abs(trimmed[0].p2.x - 500) < 1e-6 || Math.abs(trimmed[0].p1.x - 500) < 1e-6);

  // Extend trimmed segment back to right edge (x=1000)
  const rightEdge = parts[1];
  const extended = extendLineToBoundary(trimmed[0], { x: 450, y: 0 }, [rightEdge]);
  assert.ok(extended);
  assert.ok(Math.abs(extended.p2.x - 1000) < 1e-6 || Math.abs(extended.p1.x - 1000) < 1e-6);

  // Re-join exploded rect lines into closed polyline
  const joined = joinEntities(parts);
  assert.ok(joined);
  assert.equal(joined.closed, true);
  assert.equal(joined.points.length, 4);

  // Fillet and chamfer two perpendicular edges
  const lA: LineEntity = { ...base, id: 'la', type: 'line', p1: { x: 0, y: 0 }, p2: { x: 500, y: 0 } };
  const lB: LineEntity = { ...base, id: 'lb', type: 'line', p1: { x: 500, y: 0 }, p2: { x: 500, y: 500 } };
  const filleted = filletLines(lA, lB, 50);
  assert.ok(filleted?.arc);
  assert.equal(filleted.arc.radius, 50);

  const chamfered = chamferLines(lA, lB, 40, 40);
  assert.ok(chamfered?.chamferLine);
});

test('Polygon offset and MLine explode + Building Plan dimension baseline availability', () => {
  const poly: PolygonEntity = {
    ...base,
    id: 'pol1',
    type: 'polygon',
    center: { x: 0, y: 0 },
    radius: 200,
    sides: 6,
    rotation: 0,
    inscribed: true,
  };
  const outward = offsetEntity(poly, 50, { x: 400, y: 0 });
  assert.ok(outward && outward.type === 'polygon');
  assert.equal(outward.radius, 250);

  const mline: MLineEntity = {
    ...base,
    id: 'ml1',
    type: 'mline',
    points: [
      { x: 0, y: 0 },
      { x: 1000, y: 0 },
      { x: 1000, y: 1000 },
    ],
    offset: 200,
    closed: false,
  };
  const mParts = explodeEntity(mline);
  assert.equal(mParts.length, 4);

  const buildingDoc = createBuildingPlanDocument();
  const hasLinearDim = buildingDoc.entities.some(
    (e) => e.type === 'dimension' && (e.subtype === 'linear' || e.subtype === 'aligned')
  );
  assert.equal(hasLinearDim, true);
});

test('Refined Break (2-point gap), Lengthen (Delta/Total/Percent), and Through Offset', () => {
  // 2-Point Break on Line
  const line: LineEntity = { ...base, id: 'l1', type: 'line', p1: { x: 0, y: 0 }, p2: { x: 1000, y: 0 } };
  const gapLine = breakEntityBetweenPoints(line, { x: 300, y: 0 }, { x: 700, y: 0 });
  assert.ok(gapLine && gapLine.length === 2);
  assert.equal((gapLine[0] as LineEntity).p2.x, 300);
  assert.equal((gapLine[1] as LineEntity).p1.x, 700);

  // 2-Point Break on Circle converts to remaining longer arc
  const circle: CircleEntity = { ...base, id: 'c1', type: 'circle', center: { x: 0, y: 0 }, radius: 100 };
  const gapCircle = breakEntityBetweenPoints(circle, { x: 100, y: 0 }, { x: 0, y: 100 });
  assert.ok(gapCircle && gapCircle.length === 1 && gapCircle[0].type === 'arc');

  // 2-Point Break on Arc splits into two arcs
  const arc: ArcEntity = {
    ...base,
    id: 'a1',
    type: 'arc',
    center: { x: 0, y: 0 },
    radius: 100,
    startAngle: 0,
    endAngle: Math.PI,
  };
  const gapArc = breakEntityBetweenPoints(
    arc,
    { x: Math.cos(Math.PI / 4) * 100, y: Math.sin(Math.PI / 4) * 100 },
    { x: Math.cos((3 * Math.PI) / 4) * 100, y: Math.sin((3 * Math.PI) / 4) * 100 }
  );
  assert.ok(gapArc && gapArc.length === 2);

  // 2-Point Break on Open & Closed Polyline
  const openPoly: PolylineEntity = {
    ...base,
    id: 'op1',
    type: 'polyline',
    points: [
      { x: 0, y: 0 },
      { x: 500, y: 0 },
      { x: 500, y: 500 },
    ],
    closed: false,
  };
  const brokenPoly = breakEntityBetweenPoints(openPoly, { x: 200, y: 0 }, { x: 500, y: 200 });
  assert.ok(brokenPoly && brokenPoly.length === 2);

  const closedPoly: PolylineEntity = {
    ...base,
    id: 'cp1',
    type: 'polyline',
    points: [
      { x: 0, y: 0 },
      { x: 1000, y: 0 },
      { x: 1000, y: 1000 },
      { x: 0, y: 1000 },
    ],
    closed: true,
  };
  const openedPoly = breakEntityBetweenPoints(closedPoly, { x: 300, y: 0 }, { x: 700, y: 0 });
  assert.ok(openedPoly && openedPoly.length === 1 && openedPoly[0].type === 'polyline');
  assert.equal((openedPoly[0] as PolylineEntity).closed, false);

  // Lengthen Delta / Total / Percent
  const lTotal = lengthenEntityAdvanced(line, { x: 950, y: 0 }, 'total', 1500) as LineEntity | null;
  assert.ok(lTotal);
  assert.ok(Math.abs((getEntityLength(lTotal) ?? 0) - 1500) < 1e-4);

  const lPct = lengthenEntityAdvanced(line, { x: 950, y: 0 }, 'percent', 50) as LineEntity | null;
  assert.ok(lPct);
  assert.ok(Math.abs((getEntityLength(lPct) ?? 0) - 500) < 1e-4);

  const arcLen = getEntityLength(arc)!;
  const arcPct = lengthenEntityAdvanced(arc, { x: -100, y: 0 }, 'percent', 150) as ArcEntity | null;
  assert.ok(arcPct);
  assert.ok(Math.abs((getEntityLength(arcPct) ?? 0) - arcLen * 1.5) < 1e-3);

  // Through offset distance + polyline offset deduplication
  const throughDist = computeThroughOffsetDistance(line, { x: 400, y: 275 });
  assert.ok(throughDist !== null && Math.abs(throughDist - 275) < 1e-4);
  const circleThrough = computeThroughOffsetDistance(circle, { x: 250, y: 0 });
  assert.ok(circleThrough !== null && Math.abs(circleThrough - 150) < 1e-4);

  const dedupOffset = offsetPolylinePoints(
    [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
    ],
    false,
    20,
    { x: 50, y: 50 }
  );
  assert.ok(dedupOffset && dedupOffset.length === 3);
});

test('Polyline bulge preservation on Trim, Polygon partial Stretch, Edge Dim Pick, Circle 3P, and Command Prompts', () => {
  // Trim Polyline preserving bulges on unaffected segments
  const plBulge: PolylineEntity = {
    ...base,
    id: 'plb',
    type: 'polyline',
    points: [
      { x: 0, y: 0 },
      { x: 500, y: 0 },
      { x: 1000, y: 0 },
    ],
    bulges: [0.5, 0],
    closed: false,
  };
  const cutter: LineEntity = {
    ...base,
    id: 'cut_plb',
    type: 'line',
    p1: { x: 750, y: -200 },
    p2: { x: 750, y: 200 },
  };
  const trimmedPl = trimPolylineAtPick(plBulge, { x: 900, y: 0 }, [cutter]);
  assert.ok(trimmedPl && trimmedPl.length === 1);
  assert.equal(trimmedPl[0].bulges?.[0], 0.5);

  // Stretch Polygon partially crossed converts to stretched closed polyline
  const hex: PolygonEntity = {
    ...base,
    id: 'hex1',
    type: 'polygon',
    center: { x: 0, y: 0 },
    radius: 100,
    sides: 4,
    rotation: 0,
    inscribed: true,
  };
  const stretchedPoly = stretchEntity(hex, { minX: 50, minY: -50, maxX: 150, maxY: 50 }, { x: 100, y: 0 });
  assert.equal(stretchedPoly.type, 'polyline');
  if (stretchedPoly.type === 'polyline') {
    assert.equal(stretchedPoly.closed, true);
    assert.ok(Math.abs(stretchedPoly.points[0].x - 200) < 1e-4);
    assert.ok(Math.abs(stretchedPoly.points[2].x - -100) < 1e-4);
  }

  // Circle from 3 points
  const c3 = circleFrom3Points({ x: 100, y: 0 }, { x: 0, y: 100 }, { x: -100, y: 0 });
  assert.ok(c3);
  assert.ok(Math.abs(c3.center.x) < 1e-4 && Math.abs(c3.center.y) < 1e-4);
  assert.ok(Math.abs(c3.radius - 100) < 1e-4);

  // Pickable Edge Endpoints for 1-click Dim
  const edge = getPickableEdgeEndpoints(
    { ...base, id: 'r_dim', type: 'rect', p1: { x: 0, y: 0 }, p2: { x: 800, y: 400 } },
    { x: 400, y: 10 }
  );
  assert.ok(edge);
  assert.equal(edge.p1.y, 0);
  assert.equal(edge.p2.y, 0);

  // Cursor spec + Command Prompt options check
  assert.equal(getCommandCursorSpec('DIMLINEAR', 0, 0, true).mode, 'pickbox');
  assert.equal(getCommandCursorSpec('DIMLINEAR', 0, 0, false).mode, 'crosshair');

  const circlePrompt = getCommandStepPrompt({
    id: 'CIRCLE',
    step: 0,
    pointsCount: 0,
    selectedCount: 0,
    targetCount: 0,
    numericParam: 0,
    numericParam2: 0,
    textParam: '3P',
  });
  assert.ok(circlePrompt.options?.some((o) => o.value === '2P'));
  assert.ok(circlePrompt.options?.some((o) => o.value === '3P'));

  const filletPrompt = getCommandStepPrompt({
    id: 'FILLET',
    step: 0,
    pointsCount: 0,
    selectedCount: 0,
    targetCount: 0,
    numericParam: 50,
    numericParam2: 50,
    textParam: '',
    multiple: true,
  });
  assert.ok(filletPrompt.options?.some((o) => o.value === 'M' && o.label.includes('ON')));
});

