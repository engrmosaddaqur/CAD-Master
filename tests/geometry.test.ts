import test from 'node:test';
import assert from 'node:assert/strict';
import {
  chamferLines,
  circleCircleIntersections,
  detectClosedLoopsFromEntities,
  explodeEntity,
  extendLineToBoundary,
  filletLines,
  getEntityGeometricSummary,
  getSelectionGeometricSummary,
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
import { COMMAND_REGISTRY, getCommandDefinition, resolveCommandInput } from '../src/engine/commands';
import type { CadEntity, CircleEntity, DimensionEntity, LineEntity, RectEntity } from '../src/engine/types';

const baseProps = {
  layerId: '0',
  color: 'BYLAYER',
  linetype: 'Continuous' as const,
  lineweight: 0.25,
  transparency: 0,
};

test('segmentIntersection computes exact crossing point and rejects parallel segments', () => {
  const cross = segmentIntersection({ x: 0, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }, { x: 100, y: 0 });
  assert.ok(cross);
  assert.ok(Math.abs(cross.x - 50) < 1e-6);
  assert.ok(Math.abs(cross.y - 50) < 1e-6);

  const parallel = segmentIntersection({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 20 }, { x: 100, y: 20 });
  assert.equal(parallel, null);
});

test('lineCircleIntersections and circleCircleIntersections return exact analytical points', () => {
  const lineHits = lineCircleIntersections({ x: -200, y: 0 }, { x: 200, y: 0 }, { x: 0, y: 0 }, 100);
  assert.equal(lineHits.length, 2);
  assert.ok(lineHits.some((p) => Math.abs(p.x - 100) < 1e-6 && Math.abs(p.y) < 1e-6));
  assert.ok(lineHits.some((p) => Math.abs(p.x + 100) < 1e-6 && Math.abs(p.y) < 1e-6));

  const circleHits = circleCircleIntersections({ x: 0, y: 0 }, 50, { x: 60, y: 0 }, 50);
  assert.equal(circleHits.length, 2);
  assert.ok(Math.abs(circleHits[0].x - 30) < 1e-6);
  assert.ok(Math.abs(Math.abs(circleHits[0].y) - 40) < 1e-6);
});

test('tangentPointsToCircle computes exact external tangent points', () => {
  const tangents = tangentPointsToCircle({ x: 200, y: 0 }, { x: 0, y: 0 }, 100);
  assert.equal(tangents.length, 2);
  for (const pt of tangents) {
    assert.ok(Math.abs(Math.hypot(pt.x, pt.y) - 100) < 1e-6);
    assert.ok(Math.abs(pt.x - 50) < 1e-6);
  }
});

test('transformations: translate, rotate, scale, mirror, stretch', () => {
  const line: LineEntity = { ...baseProps, id: 't1', type: 'line', p1: { x: 0, y: 0 }, p2: { x: 100, y: 0 } };
  const moved = translateEntity(line, { x: 20, y: 30 });
  assert.deepEqual(moved.p1, { x: 20, y: 30 });
  assert.deepEqual(moved.p2, { x: 120, y: 30 });

  const rotated = rotateEntity(line, { x: 0, y: 0 }, Math.PI / 2);
  assert.ok(Math.abs(rotated.p2.x) < 1e-6);
  assert.ok(Math.abs(rotated.p2.y - 100) < 1e-6);

  const scaled = scaleEntity(line, { x: 0, y: 0 }, 2.5);
  assert.deepEqual(scaled.p2, { x: 250, y: 0 });

  const mirrored = mirrorEntity(
    { ...baseProps, id: 't2', type: 'line', p1: { x: 10, y: 20 }, p2: { x: 50, y: 80 } },
    { x: 0, y: 0 },
    { x: 100, y: 0 }
  );
  assert.ok(Math.abs(mirrored.p1.y + 20) < 1e-6);
  assert.ok(Math.abs(mirrored.p2.y + 80) < 1e-6);

  const stretched = stretchEntity(line, { minX: 50, minY: -50, maxX: 150, maxY: 50 }, { x: 40, y: 10 });
  assert.equal(stretched.type, 'line');
  if (stretched.type === 'line') {
    assert.deepEqual(stretched.p1, { x: 0, y: 0 });
    assert.deepEqual(stretched.p2, { x: 140, y: 10 });
  }
});

test('offset, trim, extend, fillet, chamfer, join, explode', () => {
  const l1: LineEntity = { ...baseProps, id: 'l1', type: 'line', p1: { x: 0, y: 0 }, p2: { x: 200, y: 0 } };
  const off = offsetEntity(l1, 50, { x: 100, y: 100 });
  assert.ok(off && off.type === 'line');
  assert.ok(Math.abs(off.p1.y - 50) < 1e-6);

  const cutter: LineEntity = { ...baseProps, id: 'cut', type: 'line', p1: { x: 100, y: -50 }, p2: { x: 100, y: 50 } };
  const trimmed = trimLineAtPick(l1, { x: 150, y: 0 }, [cutter]);
  assert.ok(trimmed && trimmed.length === 1);
  assert.ok(Math.abs(trimmed[0].p2.x - 100) < 1e-6);

  const extended = extendLineToBoundary(trimmed[0], { x: 90, y: 0 }, [
    { ...baseProps, id: 'bound', type: 'line', p1: { x: 300, y: -50 }, p2: { x: 300, y: 50 } },
  ]);
  assert.ok(extended);
  assert.ok(Math.abs(extended.p2.x - 300) < 1e-6);

  const a: LineEntity = { ...baseProps, id: 'a', type: 'line', p1: { x: 0, y: 0 }, p2: { x: 100, y: 0 } };
  const b: LineEntity = { ...baseProps, id: 'b', type: 'line', p1: { x: 100, y: 0 }, p2: { x: 100, y: 100 } };
  const fil = filletLines(a, b, 20);
  assert.ok(fil?.arc && fil.arc.radius === 20);

  const ch = chamferLines(a, b, 15, 15);
  assert.ok(ch?.chamferLine);

  const joined = joinEntities([a, b]);
  assert.ok(joined && joined.points.length === 3);

  const rect: RectEntity = { ...baseProps, id: 'r1', type: 'rect', p1: { x: 0, y: 0 }, p2: { x: 100, y: 50 } };
  assert.equal(explodeEntity(rect).length, 4);
});

test('associative dimensions update automatically when referenced circle changes', () => {
  const circle: CircleEntity = {
    ...baseProps,
    id: 'c1',
    type: 'circle',
    center: { x: 0, y: 0 },
    radius: 250,
  };
  const dim: DimensionEntity = {
    ...baseProps,
    id: 'd1',
    type: 'dimension',
    subtype: 'radius',
    p1: { x: 0, y: 0 },
    p2: { x: 100, y: 0 },
    textPos: { x: 300, y: 50 },
    styleId: 'ISO-25',
    associativeRefs: [
      { entityId: 'c1', anchorRole: 'p1', gripIndex: 0 },
      { entityId: 'c1', anchorRole: 'p2', gripIndex: 1 },
    ],
  };

  const synced = syncAssociativeDimensions([circle, dim]);
  const updatedDim = synced[1] as DimensionEntity;
  assert.deepEqual(updatedDim.p1, { x: 0, y: 0 });
  assert.deepEqual(updatedDim.p2, { x: 250, y: 0 });
});

test('Four separate Line entities forming a closed rectangle compute enclosed area, perimeter, and WxH', () => {
  const lines: LineEntity[] = [
    { ...baseProps, id: 'l1', type: 'line', p1: { x: 0, y: 0 }, p2: { x: 4000, y: 0 } },
    { ...baseProps, id: 'l2', type: 'line', p1: { x: 4000, y: 0 }, p2: { x: 4000, y: 3000 } },
    { ...baseProps, id: 'l3', type: 'line', p1: { x: 4000, y: 3000 }, p2: { x: 0, y: 3000 } },
    { ...baseProps, id: 'l4', type: 'line', p1: { x: 0, y: 3000 }, p2: { x: 0, y: 0 } },
  ];

  const loops = detectClosedLoopsFromEntities(lines);
  assert.equal(loops.length, 1);
  assert.equal(loops[0].isRectangle, true);
  assert.ok(Math.abs(loops[0].area - 12_000_000) < 1e-3);
  assert.ok(Math.abs(loops[0].perimeter - 14_000) < 1e-3);
  assert.equal(loops[0].rectWidth, 4000);
  assert.equal(loops[0].rectHeight, 3000);

  const summary = getSelectionGeometricSummary(lines);
  assert.equal(summary.count, 4);
  assert.equal(summary.typeCounts.line, 4);
  assert.ok(Math.abs(summary.totalLength - 14_000) < 1e-3);
  assert.equal(summary.directArea, 0);
  assert.ok(Math.abs(summary.closedLoopArea - 12_000_000) < 1e-3);
  assert.ok(Math.abs(summary.totalEffectiveArea - 12_000_000) < 1e-3);
  assert.equal(summary.bboxWidth, 4000);
  assert.equal(summary.bboxHeight, 3000);
});

test('getEntityGeometricSummary returns accurate geometry properties for all 18 entity types', () => {
  const entities: CadEntity[] = [
    { ...baseProps, id: 'e-line', type: 'line', p1: { x: 0, y: 0 }, p2: { x: 300, y: 400 } },
    {
      ...baseProps,
      id: 'e-pline',
      type: 'polyline',
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 50 },
        { x: 0, y: 50 },
      ],
      closed: true,
    },
    {
      ...baseProps,
      id: 'e-mline',
      type: 'mline',
      points: [
        { x: 0, y: 0 },
        { x: 500, y: 0 },
      ],
      offset: 200,
      closed: false,
    },
    { ...baseProps, id: 'e-xline', type: 'xline', origin: { x: 10, y: 20 }, direction: { x: 1, y: 0 } },
    { ...baseProps, id: 'e-ray', type: 'ray', origin: { x: 10, y: 20 }, direction: { x: 0, y: 1 } },
    { ...baseProps, id: 'e-circle', type: 'circle', center: { x: 50, y: 50 }, radius: 100 },
    {
      ...baseProps,
      id: 'e-arc',
      type: 'arc',
      center: { x: 0, y: 0 },
      radius: 100,
      startAngle: 0,
      endAngle: Math.PI / 2,
    },
    { ...baseProps, id: 'e-ellipse', type: 'ellipse', center: { x: 0, y: 0 }, rx: 100, ry: 50, rotation: 0 },
    { ...baseProps, id: 'e-rect', type: 'rect', p1: { x: 0, y: 0 }, p2: { x: 200, y: 100 } },
    {
      ...baseProps,
      id: 'e-poly',
      type: 'polygon',
      center: { x: 0, y: 0 },
      radius: 100,
      sides: 6,
      rotation: 0,
      inscribed: true,
    },
    {
      ...baseProps,
      id: 'e-spline',
      type: 'spline',
      controlPoints: [
        { x: 0, y: 0 },
        { x: 100, y: 100 },
        { x: 200, y: 0 },
      ],
      closed: false,
    },
    { ...baseProps, id: 'e-point', type: 'point', position: { x: 25, y: 35 } },
    {
      ...baseProps,
      id: 'e-hatch',
      type: 'hatch',
      boundary: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 100 },
        { x: 0, y: 100 },
      ],
      pattern: 'ANSI31',
      scale: 1,
      angle: 45,
    },
    {
      ...baseProps,
      id: 'e-text',
      type: 'text',
      position: { x: 10, y: 20 },
      text: 'ROOM',
      height: 200,
      rotation: 0,
      align: 'left',
      styleId: 'Standard',
    },
    {
      ...baseProps,
      id: 'e-mtext',
      type: 'mtext',
      position: { x: 10, y: 20 },
      text: 'NOTE',
      height: 150,
      width: 600,
      rotation: 15,
      align: 'left',
      styleId: 'Standard',
    },
    {
      ...baseProps,
      id: 'e-block',
      type: 'blockref',
      blockName: 'DOOR_900',
      position: { x: 100, y: 200 },
      scaleX: 1,
      scaleY: 1,
      rotation: 90,
    },
    {
      ...baseProps,
      id: 'e-dim',
      type: 'dimension',
      subtype: 'linear',
      p1: { x: 0, y: 0 },
      p2: { x: 1500, y: 0 },
      textPos: { x: 750, y: 300 },
      styleId: 'ISO-25',
    },
    {
      ...baseProps,
      id: 'e-leader',
      type: 'leader',
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 100 },
        { x: 250, y: 100 },
      ],
      text: 'WALL',
      textHeight: 150,
      isMulti: false,
    },
  ];

  assert.equal(entities.length, 18);

  for (const ent of entities) {
    const summary = getEntityGeometricSummary(ent);
    assert.ok(Number.isFinite(summary.width ?? 0));
    assert.ok(Number.isFinite(summary.height ?? 0));
  }

  const lineSummary = getEntityGeometricSummary(entities[0]);
  assert.ok(Math.abs((lineSummary.length ?? 0) - 500) < 1e-4);
  assert.ok(Math.abs((lineSummary.deltaX ?? 0) - 300) < 1e-4);
  assert.ok(Math.abs((lineSummary.deltaY ?? 0) - 400) < 1e-4);

  const circleSummary = getEntityGeometricSummary(entities[5]);
  assert.ok(Math.abs((circleSummary.area ?? 0) - Math.PI * 100 * 100) < 1e-2);

  const rectSummary = getEntityGeometricSummary(entities[8]);
  assert.ok(Math.abs((rectSummary.area ?? 0) - 20_000) < 1e-3);
  assert.ok(Math.abs((rectSummary.length ?? 0) - 600) < 1e-3);
});

test('Every command includes usage steps and multi-select / measure commands resolve properly', () => {
  for (const def of COMMAND_REGISTRY) {
    assert.ok(def.steps.length >= 1, `Command ${def.id} must have at least one usage step`);
    assert.equal(getCommandDefinition(def.id)?.id, def.id);
  }

  assert.equal(resolveCommandInput('SELECTSIMILAR')?.id, 'SELECTSIMILAR');
  assert.equal(resolveCommandInput('SS')?.id, 'SELECTSIMILAR');
  assert.equal(resolveCommandInput('DIST')?.id, 'DIST');
  assert.equal(resolveCommandInput('DI')?.id, 'DIST');
  assert.equal(resolveCommandInput('AREA')?.id, 'AREA');
  assert.equal(resolveCommandInput('AA')?.id, 'AREA');
});
