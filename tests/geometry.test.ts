import test from 'node:test';
import assert from 'node:assert/strict';
import {
  chamferLines,
  circleCircleIntersections,
  computeDimensionMeasurement,
  explodeEntity,
  extendLineToBoundary,
  filletLines,
  joinEntities,
  lineCircleIntersections,
  mirrorEntity,
  offsetEntity,
  rotateEntity,
  scaleEntity,
  segmentIntersection,
  stretchEntity,
  syncAssociativeDimensions,
  tangentPointsToCircle,
  translateEntity,
  trimLineAtPick,
} from '../src/engine/math';
import type { CircleEntity, DimensionEntity, LineEntity, RectEntity } from '../src/engine/types';

const base = {
  layerId: '0',
  color: 'BYLAYER',
  linetype: 'Continuous' as const,
  lineweight: 0.25,
  transparency: 0,
};

test('segmentIntersection computes exact crossing point and rejects parallel segments', () => {
  const inter = segmentIntersection({ x: 0, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }, { x: 100, y: 0 });
  assert.ok(inter);
  assert.ok(Math.abs(inter.x - 50) < 1e-6);
  assert.ok(Math.abs(inter.y - 50) < 1e-6);

  const parallel = segmentIntersection({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 10 }, { x: 100, y: 10 });
  assert.equal(parallel, null);
});

test('lineCircleIntersections and circleCircleIntersections return exact analytical points', () => {
  const pts = lineCircleIntersections({ x: -20, y: 0 }, { x: 20, y: 0 }, { x: 0, y: 0 }, 10, true);
  assert.equal(pts.length, 2);
  assert.ok(Math.abs(Math.abs(pts[0].x) - 10) < 1e-6);

  const cc = circleCircleIntersections({ x: 0, y: 0 }, 10, { x: 12, y: 0 }, 10);
  assert.equal(cc.length, 2);
  assert.ok(Math.abs(cc[0].x - 6) < 1e-6);
  assert.ok(Math.abs(Math.abs(cc[0].y) - 8) < 1e-6);
});

test('tangentPointsToCircle computes exact external tangent points', () => {
  const tPts = tangentPointsToCircle({ x: 20, y: 0 }, { x: 0, y: 0 }, 10);
  assert.equal(tPts.length, 2);
  for (const tp of tPts) {
    // Dot product of radius vector and tangent vector must be zero
    const rx = tp.x;
    const ry = tp.y;
    const tx = 20 - tp.x;
    const ty = 0 - tp.y;
    assert.ok(Math.abs(rx * tx + ry * ty) < 1e-5);
  }
});

test('transformations: translate, rotate, scale, mirror, stretch', () => {
  const line: LineEntity = { ...base, id: 'l1', type: 'line', p1: { x: 0, y: 0 }, p2: { x: 100, y: 0 } };
  const moved = translateEntity(line, { x: 50, y: 25 });
  assert.deepEqual(moved.p2, { x: 150, y: 25 });

  const rotated = rotateEntity(line, { x: 0, y: 0 }, Math.PI / 2);
  assert.ok(Math.abs(rotated.p2.x) < 1e-6);
  assert.ok(Math.abs(rotated.p2.y - 100) < 1e-6);

  const scaled = scaleEntity(line, { x: 0, y: 0 }, 2.5);
  assert.equal(scaled.p2.x, 250);

  const mirrored = mirrorEntity(
    { ...base, id: 'l2', type: 'line', p1: { x: 10, y: 20 }, p2: { x: 30, y: 40 } },
    { x: 0, y: 0 },
    { x: 0, y: 100 }
  );
  assert.ok(Math.abs(mirrored.p1.x + 10) < 1e-6);
  assert.ok(Math.abs(mirrored.p2.x + 30) < 1e-6);

  const stretched = stretchEntity(line, { minX: 80, minY: -10, maxX: 120, maxY: 10 }, { x: 50, y: 0 });
  assert.deepEqual(stretched.p1, { x: 0, y: 0 });
  assert.deepEqual(stretched.p2, { x: 150, y: 0 });
});

test('offset, trim, extend, fillet, chamfer, join, explode', () => {
  const horiz: LineEntity = { ...base, id: 'h', type: 'line', p1: { x: 0, y: 0 }, p2: { x: 100, y: 0 } };
  const off = offsetEntity(horiz, 25, { x: 50, y: 50 }) as LineEntity;
  assert.ok(off);
  assert.ok(Math.abs(off.p1.y - 25) < 1e-6);

  const cutter: LineEntity = { ...base, id: 'c', type: 'line', p1: { x: 40, y: -50 }, p2: { x: 40, y: 50 } };
  const trimmed = trimLineAtPick(horiz, { x: 80, y: 0 }, [horiz, cutter]);
  assert.ok(trimmed && trimmed.length === 1);
  assert.ok(Math.abs(trimmed[0].p2.x - 40) < 1e-6);

  const shortLine: LineEntity = { ...base, id: 's', type: 'line', p1: { x: 0, y: 0 }, p2: { x: 20, y: 0 } };
  const extended = extendLineToBoundary(shortLine, { x: 19, y: 0 }, [shortLine, cutter]);
  assert.ok(extended);
  assert.ok(Math.abs(extended.p2.x - 40) < 1e-6);

  const vLine: LineEntity = { ...base, id: 'v', type: 'line', p1: { x: 0, y: 0 }, p2: { x: 0, y: 100 } };
  const fil = filletLines(horiz, vLine, 20);
  assert.ok(fil && fil.arc);
  assert.ok(Math.abs(fil.arc.radius - 20) < 1e-6);

  const ch = chamferLines(horiz, vLine, 15, 15);
  assert.ok(ch && ch.chamferLine);
  assert.ok(Math.abs(ch.chamferLine.p1.x - 15) < 1e-6);
  assert.ok(Math.abs(ch.chamferLine.p2.y - 15) < 1e-6);

  const rect: RectEntity = { ...base, id: 'r', type: 'rect', p1: { x: 0, y: 0 }, p2: { x: 50, y: 30 } };
  const exploded = explodeEntity(rect);
  assert.equal(exploded.length, 4);
  const joined = joinEntities(exploded);
  assert.ok(joined && joined.closed && joined.points.length === 4);
});

test('associative dimensions update automatically when referenced circle changes', () => {
  const circle: CircleEntity = { ...base, id: 'c1', type: 'circle', center: { x: 100, y: 100 }, radius: 50 };
  const dim: DimensionEntity = {
    ...base,
    id: 'd1',
    type: 'dimension',
    subtype: 'radius',
    p1: { x: 100, y: 100 },
    p2: { x: 150, y: 100 },
    textPos: { x: 170, y: 120 },
    styleId: 'dim_iso25',
    associativeRefs: [
      { entityId: 'c1', anchorRole: 'p1', gripIndex: 0 },
      { entityId: 'c1', anchorRole: 'p2', gripIndex: 1 },
    ],
  };
  assert.equal(computeDimensionMeasurement(dim), 50);

  const scaledCircle: CircleEntity = { ...circle, radius: 125 };
  const synced = syncAssociativeDimensions([scaledCircle, dim]);
  const updatedDim = synced[1] as DimensionEntity;
  assert.equal(computeDimensionMeasurement(updatedDim), 125);
});
