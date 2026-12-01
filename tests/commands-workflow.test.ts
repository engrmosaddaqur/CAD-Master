import test from 'node:test';
import assert from 'node:assert/strict';
import { COMMAND_REGISTRY, resolveCommandInput } from '../src/engine/commands';
import { DRAW_TOOLS, MODIFY_TOOLS, DIMENSION_TOOLS } from '../src/components/VerticalToolbars';
import {
  chamferLines,
  closestPointOnSegment,
  explodeEntity,
  extendLineToBoundary,
  filletLines,
  joinEntities,
  offsetEntity,
  trimLineAtPick,
} from '../src/engine/math';
import { createBuildingPlanDocument } from '../src/engine/templates';
import type { LineEntity, MLineEntity, PolygonEntity, RectEntity } from '../src/engine/types';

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
