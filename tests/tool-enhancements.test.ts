import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applySelectionMode,
  arcAnglesFrom3Points,
  breakEntityAtPoint,
  chamferLines,
  computeDimensionMeasurement,
  degToRad,
  dist,
  entityInsidePolygon,
  entityIntersectsBox,
  entityIntersectsFence,
  entityIntersectsPolygon,
  explodeEntity,
  extendArcToBoundary,
  extendLineToBoundary,
  filletLines,
  filterEntitiesForQuickSelect,
  findSmallestEnclosingBoundary,
  getDimensionGeometry,
  getEntityGrips,
  hitTestAllEntities,
  hitTestEntities,
  joinEntitiesWithReport,
  lengthenEntityByDelta,
  mirrorEntity,
  offsetEntity,
  selectEntitiesInBox,
  selectEntitiesInPolygon,
  stretchEntity,
  trimArcAtPick,
  trimCircleAtPick,
  trimLineAtPick,
  trimPolylineAtPick,
  trimXLineOrRayAtPick,
  updateEntityGrip,
} from '../src/engine/math';
import {
  getCommandCursorSpec,
  getCommandStepPrompt,
  parseCoordinateInput,
  resolveCommandInput,
} from '../src/engine/commands';
import { resolveSnapPoint } from '../src/engine/snapping';
import { DEFAULT_SETTINGS } from '../src/engine/templates';
import type {
  ArcEntity,
  BlockDefinition,
  BlockRefEntity,
  CircleEntity,
  DimensionEntity,
  EllipseEntity,
  HatchEntity,
  LineEntity,
  PointEntity,
  PolygonEntity,
  PolylineEntity,
  RayEntity,
  RectEntity,
  TextEntity,
  XLineEntity,
} from '../src/engine/types';

const base = {
  layerId: '0',
  color: 'BYLAYER',
  linetype: 'Continuous' as const,
  lineweight: 0.25,
  transparency: 0,
};

test('TRIM supports circle, arc, xline, ray, and cutting edges inside blocks', () => {
  const circle: CircleEntity = { ...base, id: 'c1', type: 'circle', center: { x: 0, y: 0 }, radius: 100 };
  const horiz: LineEntity = { ...base, id: 'h1', type: 'line', p1: { x: -200, y: 0 }, p2: { x: 200, y: 0 } };
  const trimmedCircle = trimCircleAtPick(circle, { x: 0, y: 100 }, [horiz]);
  assert.ok(trimmedCircle && trimmedCircle.length === 1);
  assert.equal(trimmedCircle[0].type, 'arc');
  // Bottom semicircle survives (angle at (0,-100) is -PI/2)
  assert.ok(Math.abs(trimmedCircle[0].startAngle - Math.PI) < 1e-4);

  const arc: ArcEntity = {
    ...base,
    id: 'a1',
    type: 'arc',
    center: { x: 0, y: 0 },
    radius: 100,
    startAngle: 0,
    endAngle: Math.PI,
  };
  const vert: LineEntity = { ...base, id: 'v1', type: 'line', p1: { x: 0, y: 0 }, p2: { x: 0, y: 200 } };
  const trimmedArc = trimArcAtPick(arc, { x: 70, y: 70 }, [vert]);
  assert.ok(trimmedArc && trimmedArc.length === 1);
  assert.ok(Math.abs(trimmedArc[0].startAngle - Math.PI / 2) < 1e-4);
  assert.ok(Math.abs(trimmedArc[0].endAngle - Math.PI) < 1e-4);

  const xline: XLineEntity = { ...base, id: 'xl1', type: 'xline', origin: { x: 0, y: 50 }, direction: { x: 1, y: 0 } };
  const cutterBlock: BlockDefinition = {
    name: 'WALL_BLK',
    basePoint: { x: 0, y: 0 },
    entities: [{ ...base, id: 'bline', type: 'line', p1: { x: 0, y: 0 }, p2: { x: 0, y: 200 } }],
  };
  const blkRef: BlockRefEntity = {
    ...base,
    id: 'ref1',
    type: 'blockref',
    blockName: 'WALL_BLK',
    position: { x: 300, y: 0 },
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
  };
  const trimmedXl = trimXLineOrRayAtPick(xline, { x: 100, y: 50 }, [blkRef], { WALL_BLK: cutterBlock });
  assert.ok(trimmedXl && trimmedXl.length === 1);
  assert.equal(trimmedXl[0].type, 'ray');

  const ray: RayEntity = { ...base, id: 'r1', type: 'ray', origin: { x: 0, y: 50 }, direction: { x: 1, y: 0 } };
  const trimmedRay = trimXLineOrRayAtPick(ray, { x: 400, y: 50 }, [blkRef], { WALL_BLK: cutterBlock });
  assert.ok(trimmedRay && trimmedRay.length === 1);
  assert.equal(trimmedRay[0].type, 'line');
  assert.ok(Math.abs((trimmedRay[0] as LineEntity).p2.x - 300) < 1e-4);

  // Trim regular line against block cutter
  const target: LineEntity = { ...base, id: 't1', type: 'line', p1: { x: 0, y: 50 }, p2: { x: 500, y: 50 } };
  const trimmedByBlock = trimLineAtPick(target, { x: 420, y: 50 }, [blkRef], { WALL_BLK: cutterBlock });
  assert.ok(trimmedByBlock && trimmedByBlock.length === 1);
  assert.ok(Math.abs(trimmedByBlock[0].p2.x - 300) < 1e-4);
});

test('EXTEND handles large coordinates (>1e5), arcs, and block/xline boundaries', () => {
  const shortLine: LineEntity = { ...base, id: 's1', type: 'line', p1: { x: 0, y: 0 }, p2: { x: 100, y: 0 } };
  const farWall: LineEntity = {
    ...base,
    id: 'fw',
    type: 'line',
    p1: { x: 250000, y: -500 },
    p2: { x: 250000, y: 500 },
  };
  const extFar = extendLineToBoundary(shortLine, { x: 95, y: 0 }, [farWall]);
  assert.ok(extFar);
  assert.ok(Math.abs(extFar.p2.x - 250000) < 1e-4);

  const arc: ArcEntity = {
    ...base,
    id: 'a_ext',
    type: 'arc',
    center: { x: 0, y: 0 },
    radius: 100,
    startAngle: 0,
    endAngle: Math.PI / 4,
  };
  const topBoundary: LineEntity = { ...base, id: 'tb', type: 'line', p1: { x: 0, y: 0 }, p2: { x: 0, y: 200 } };
  const extArc = extendArcToBoundary(arc, polarPointAt(100, Math.PI / 4), [topBoundary]);
  assert.ok(extArc);
  assert.ok(Math.abs(extArc.endAngle - Math.PI / 2) < 1e-4);
});

function polarPointAt(r: number, ang: number) {
  return { x: r * Math.cos(ang), y: r * Math.sin(ang) };
}

test('FILLET keeps clicked branches on crossing lines & supports parallel U-fillet; CHAMFER handles asymmetric distances', () => {
  const horiz: LineEntity = { ...base, id: 'cx1', type: 'line', p1: { x: -100, y: 0 }, p2: { x: 100, y: 0 } };
  const vert: LineEntity = { ...base, id: 'cx2', type: 'line', p1: { x: 0, y: -100 }, p2: { x: 0, y: 100 } };

  // Click upper-right quadrant -> keep +X and +Y branches
  const f1 = filletLines(horiz, vert, 20, { x: 60, y: 2 }, { x: 2, y: 60 });
  assert.ok(f1?.arc);
  assert.ok(f1.line1.p1.x > 0 && f1.line2.p1.y > 0);
  assert.ok(f1.arc.center.x > 0 && f1.arc.center.y > 0);

  // Parallel lines U-fillet
  const pA: LineEntity = { ...base, id: 'pa', type: 'line', p1: { x: 0, y: 0 }, p2: { x: 100, y: 0 } };
  const pB: LineEntity = { ...base, id: 'pb', type: 'line', p1: { x: 0, y: 60 }, p2: { x: 100, y: 60 } };
  const uFillet = filletLines(pA, pB, 10, { x: 90, y: 0 }, { x: 90, y: 60 });
  assert.ok(uFillet?.arc);
  assert.ok(Math.abs(uFillet.arc.radius - 30) < 1e-4);

  // Asymmetric chamfer D1=30, D2=15 on right-bottom quadrant
  const ch = chamferLines(horiz, vert, 30, 15, { x: 80, y: 0 }, { x: 0, y: -80 });
  assert.ok(ch?.chamferLine);
  assert.ok(Math.abs(ch.chamferLine.p1.x - 30) < 1e-4);
  assert.ok(Math.abs(ch.chamferLine.p2.y - -15) < 1e-4);
});

test('OFFSET, STRETCH, and MIRROR handle rotated Rect, closed/open Polylines, Ellipse, XLine, and BlockRef', () => {
  const rotRect: RectEntity = {
    ...base,
    id: 'rr',
    type: 'rect',
    p1: { x: 0, y: 0 },
    p2: { x: 200, y: 100 },
    rotation: Math.PI / 4,
  };
  const rectOut = offsetEntity(rotRect, 20, { x: 400, y: 400 }) as RectEntity;
  assert.ok(rectOut && rectOut.type === 'rect');
  assert.equal(rectOut.rotation, rotRect.rotation);
  assert.ok(dist(rectOut.p1, rectOut.p2) > dist(rotRect.p1, rotRect.p2));

  const rectCornerStretch = stretchEntity(rotRect, { minX: -50, minY: -50, maxX: 60, maxY: 60 }, { x: 25, y: 0 });
  assert.equal(rectCornerStretch.type, 'polyline');
  assert.equal((rectCornerStretch as PolylineEntity).closed, true);

  const pline: PolylineEntity = {
    ...base,
    id: 'pl1',
    type: 'polyline',
    points: [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
    ],
    closed: false,
  };
  const offPl = offsetEntity(pline, 10, { x: 50, y: -30 }) as PolylineEntity;
  assert.ok(offPl && offPl.type === 'polyline');
  assert.ok(Math.abs(offPl.points[1].x - 110) < 1e-4 && Math.abs(offPl.points[1].y - -10) < 1e-4);

  const ellipse: EllipseEntity = {
    ...base,
    id: 'el1',
    type: 'ellipse',
    center: { x: 0, y: 0 },
    rx: 100,
    ry: 50,
    rotation: 0,
  };
  const offEll = offsetEntity(ellipse, 15, { x: 200, y: 0 }) as EllipseEntity;
  assert.equal(offEll.rx, 115);
  assert.equal(offEll.ry, 65);

  const blkRef: BlockRefEntity = {
    ...base,
    id: 'br1',
    type: 'blockref',
    blockName: 'DOOR',
    position: { x: 100, y: 0 },
    scaleX: 1,
    scaleY: 1,
    rotation: 30,
  };
  const mirroredBlk = mirrorEntity(blkRef, { x: 0, y: 0 }, { x: 0, y: 100 });
  assert.ok(Math.abs(mirroredBlk.position.x - -100) < 1e-4);
  assert.equal(mirroredBlk.scaleY, -1);
});

test('BREAK, JOIN, EXPLODE, BOUNDARY/HATCH, 3-Pt ARC, and Dimensions work across edge cases', () => {
  // Break circle & closed polyline without exploding untouched corners
  const circle: CircleEntity = { ...base, id: 'bc', type: 'circle', center: { x: 0, y: 0 }, radius: 50 };
  const brokenCircle = breakEntityAtPoint(circle, { x: 50, y: 0 });
  assert.ok(brokenCircle && brokenCircle.length === 2);
  assert.equal(brokenCircle[0].type, 'arc');

  const closedPoly: PolylineEntity = {
    ...base,
    id: 'bp',
    type: 'polyline',
    points: [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
    ],
    closed: true,
  };
  const brokenPoly = breakEntityAtPoint(closedPoly, { x: 50, y: 0 });
  assert.ok(brokenPoly && brokenPoly.length === 1);
  assert.equal((brokenPoly[0] as PolylineEntity).closed, false);
  assert.equal((brokenPoly[0] as PolylineEntity).points.length, 6);

  // Lengthen open polyline safely
  const openPoly: PolylineEntity = {
    ...base,
    id: 'op',
    type: 'polyline',
    points: [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
    ],
    closed: false,
  };
  const lenPl = lengthenEntityByDelta(openPoly, { x: 100, y: 98 }, 50) as PolylineEntity;
  assert.ok(Math.abs(lenPl.points[2].y - 150) < 1e-4);
  assert.equal(lengthenEntityByDelta(openPoly, { x: 100, y: 98 }, -500), null);

  // Join preserves disconnected line & merges contiguous arcs into circle
  const l1: LineEntity = { ...base, id: 'jl1', type: 'line', p1: { x: 0, y: 0 }, p2: { x: 50, y: 0 } };
  const l2: LineEntity = { ...base, id: 'jl2', type: 'line', p1: { x: 50, y: 0 }, p2: { x: 100, y: 0 } };
  const orphan: LineEntity = { ...base, id: 'jorphan', type: 'line', p1: { x: 500, y: 500 }, p2: { x: 600, y: 500 } };
  const arcA: ArcEntity = { ...base, id: 'ja1', type: 'arc', center: { x: 0, y: 200 }, radius: 50, startAngle: 0, endAngle: Math.PI };
  const arcB: ArcEntity = { ...base, id: 'ja2', type: 'arc', center: { x: 0, y: 200 }, radius: 50, startAngle: Math.PI, endAngle: Math.PI * 2 };
  const joinRep = joinEntitiesWithReport([l1, l2, orphan, arcA, arcB]);
  assert.equal(joinRep.consumedIds.includes('jorphan'), false);
  assert.equal(joinRep.created.some((e) => e.type === 'line'), true); // collinear l1+l2 merged cleanly
  assert.equal(joinRep.created.some((e) => e.type === 'circle'), true);

  // Explode non-uniform block with BYBLOCK inheritance & Hatch
  const blkDef: BlockDefinition = {
    name: 'SYM',
    basePoint: { x: 0, y: 0 },
    entities: [
      { ...base, layerId: '0', color: 'BYBLOCK', id: 'bl', type: 'line', p1: { x: 0, y: 0 }, p2: { x: 10, y: 0 } },
    ],
  };
  const blkRef: BlockRefEntity = {
    ...base,
    layerId: 'WALL',
    color: '#ff0000',
    id: 'bref',
    type: 'blockref',
    blockName: 'SYM',
    position: { x: 100, y: 50 },
    scaleX: 2,
    scaleY: 3,
    rotation: 90,
  };
  const expBlk = explodeEntity(blkRef, { SYM: blkDef });
  assert.equal(expBlk.length, 1);
  assert.equal(expBlk[0].color, '#ff0000');
  assert.equal(expBlk[0].layerId, 'WALL');
  assert.ok(Math.abs((expBlk[0] as LineEntity).p2.y - 70) < 1e-4);

  const hatch: HatchEntity = {
    ...base,
    id: 'h1',
    type: 'hatch',
    boundary: [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
    ],
    pattern: 'ANSI31',
    scale: 100,
    angle: 45,
  };
  assert.equal(explodeEntity(hatch)[0].type, 'polyline');

  // Nested room boundary detection picks smallest inner loop
  const outerRect: RectEntity = { ...base, id: 'outer', type: 'rect', p1: { x: 0, y: 0 }, p2: { x: 1000, y: 1000 } };
  const innerRect: RectEntity = { ...base, id: 'inner', type: 'rect', p1: { x: 200, y: 200 }, p2: { x: 400, y: 400 } };
  const picked = findSmallestEnclosingBoundary({ x: 300, y: 300 }, [outerRect, innerRect]);
  assert.equal(picked?.sourceEntity?.id, 'inner');

  // 3-Point Arc through exact endpoints & midpoint
  const arc3 = arcAnglesFrom3Points({ x: 0, y: 0 }, { x: 50, y: 50 }, { x: 100, y: 0 });
  assert.ok(arc3);
  assert.ok(Math.abs(arc3.center.x - 50) < 1e-4 && Math.abs(arc3.center.y - 0) < 1e-4);
  assert.ok(Math.abs(arc3.radius - 50) < 1e-4);

  // ArcLength extension segments & vertical linear dim consistency
  const dimV: DimensionEntity = {
    ...base,
    id: 'dv',
    type: 'dimension',
    subtype: 'linear',
    p1: { x: 0, y: 0 },
    p2: { x: 0, y: 250 },
    textPos: { x: 20, y: 125 },
    styleId: 'STANDARD',
  };
  assert.ok(Math.abs(computeDimensionMeasurement(dimV) - 250) < 1e-4);
  const dimArc: DimensionEntity = {
    ...base,
    id: 'da',
    type: 'dimension',
    subtype: 'arcLength',
    p1: { x: 100, y: 0 },
    p2: { x: 0, y: 100 },
    p3: { x: 0, y: 0 },
    textPos: { x: 140, y: 140 },
    styleId: 'STANDARD',
  };
  assert.equal(getDimensionGeometry(dimArc).segments.length, 2);
});

test('OSNAP snaps to block children, extension lines without lastPoint, and rejects off-arc intersections', () => {
  const blk: BlockDefinition = {
    name: 'DOOR',
    basePoint: { x: 0, y: 0 },
    entities: [{ ...base, id: 'dline', type: 'line', p1: { x: 0, y: 0 }, p2: { x: 900, y: 0 } }],
  };
  const blkRef: BlockRefEntity = {
    ...base,
    id: 'bref_snap',
    type: 'blockref',
    blockName: 'DOOR',
    position: { x: 1000, y: 500 },
    scaleX: 1,
    scaleY: 1,
    rotation: 90,
  };
  const settings = { ...DEFAULT_SETTINGS, osnap: true };
  // End of rotated door leaf should be at (1000, 1400)
  const snapBlk = resolveSnapPoint({ x: 1005, y: 1396 }, [blkRef], settings, 25, null, [], { DOOR: blk });
  assert.ok(snapBlk);
  assert.equal(snapBlk.mode, 'endpoint');
  assert.ok(Math.abs(snapBlk.point.x - 1000) < 1e-3 && Math.abs(snapBlk.point.y - 1400) < 1e-3);

  // Extension snap works even when no lastPoint has been picked yet
  const seg: LineEntity = { ...base, id: 'ext_s', type: 'line', p1: { x: 0, y: 0 }, p2: { x: 100, y: 0 } };
  const extOnlyModes = {
    endpoint: false,
    midpoint: false,
    center: false,
    node: false,
    quadrant: false,
    intersection: false,
    perpendicular: false,
    tangent: false,
    nearest: false,
    extension: true,
    parallel: false,
  };
  const extSnap = resolveSnapPoint(
    { x: 145, y: 3 },
    [seg],
    { ...DEFAULT_SETTINGS, osnap: true, osnapModes: extOnlyModes },
    15,
    null
  );
  assert.equal(extSnap?.mode, 'extension');
  assert.ok(Math.abs(extSnap!.point.y - 0) < 1e-4 && Math.abs(extSnap!.point.x - 145) < 1e-4);

  // Ray intersecting full circle twice, but top-only arc only once -> must NOT snap to missing bottom intersection
  const topArc: ArcEntity = {
    ...base,
    id: 'top_arc',
    type: 'arc',
    center: { x: 0, y: 0 },
    radius: 100,
    startAngle: 0,
    endAngle: Math.PI,
  };
  const vLine: LineEntity = { ...base, id: 'vl', type: 'line', p1: { x: 0, y: -150 }, p2: { x: 0, y: 150 } };
  const ghostBottomSnap = resolveSnapPoint(
    { x: 2, y: -100 },
    [topArc, vLine],
    { ...DEFAULT_SETTINGS, osnap: true, osnapModes: { ...extOnlyModes, extension: false, intersection: true } },
    20
  );
  assert.equal(ghostBottomSnap, null);
  void degToRad;
});

test('trimPolylineAtPick keeps connected polylines intact for closed and open chains', () => {
  // Open polyline trimmed at end branch remains 1 polyline
  const openPoly: PolylineEntity = {
    ...base,
    id: 'tp_open',
    type: 'polyline',
    points: [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
    ],
    closed: false,
  };
  const cutter: LineEntity = {
    ...base,
    id: 'tp_cut',
    type: 'line',
    p1: { x: 50, y: -50 },
    p2: { x: 50, y: 50 },
  };
  const trimmedOpen = trimPolylineAtPick(openPoly, { x: 20, y: 0 }, [cutter]);
  assert.ok(trimmedOpen && trimmedOpen.length === 1);
  assert.equal(trimmedOpen[0].type, 'polyline');
  assert.equal(trimmedOpen[0].closed, false);
  assert.equal(trimmedOpen[0].points.length, 3);
  assert.ok(Math.abs(trimmedOpen[0].points[0].x - 50) < 1e-4);

  // Closed polyline trimmed between two cutters opens cleanly into 1 open polyline
  const closedPoly: PolylineEntity = {
    ...base,
    id: 'tp_closed',
    type: 'polyline',
    points: [
      { x: 0, y: 0 },
      { x: 200, y: 0 },
      { x: 200, y: 200 },
      { x: 0, y: 200 },
    ],
    closed: true,
  };
  const c1: LineEntity = { ...base, id: 'c_left', type: 'line', p1: { x: 60, y: -20 }, p2: { x: 60, y: 50 } };
  const c2: LineEntity = { ...base, id: 'c_right', type: 'line', p1: { x: 140, y: -20 }, p2: { x: 140, y: 50 } };
  const trimmedClosed = trimPolylineAtPick(closedPoly, { x: 100, y: 0 }, [c1, c2]);
  assert.ok(trimmedClosed && trimmedClosed.length === 1);
  assert.equal(trimmedClosed[0].closed, false);
  assert.ok(Math.abs(trimmedClosed[0].points[0].x - 140) < 1e-4);
  assert.ok(Math.abs(trimmedClosed[0].points[trimmedClosed[0].points.length - 1].x - 60) < 1e-4);
});

test('updateEntityGrip, stretchEntity, entityIntersectsBox, and ORTHO parseCoordinateInput handle all entity types', () => {
  // Grips for Ellipse, Polygon, XLine, Ray, Hatch
  const ell: EllipseEntity = { ...base, id: 'eg', type: 'ellipse', center: { x: 0, y: 0 }, rx: 100, ry: 50, rotation: 0 };
  const ellMoved = updateEntityGrip(ell, 1, { x: 160, y: 0 }) as EllipseEntity;
  assert.ok(Math.abs(ellMoved.rx - 160) < 1e-4);

  const poly: PolygonEntity = { ...base, id: 'pg', type: 'polygon', center: { x: 0, y: 0 }, radius: 50, sides: 6, rotation: 0, inscribed: true };
  const polyDragged = updateEntityGrip(poly, 1, { x: 0, y: 120 }) as PolygonEntity;
  assert.ok(Math.abs(polyDragged.radius - 120) < 1e-4);

  const ray: RayEntity = { ...base, id: 'rg', type: 'ray', origin: { x: 0, y: 0 }, direction: { x: 1, y: 0 } };
  assert.equal(getEntityGrips(ray).length, 2);
  const rayAimed = updateEntityGrip(ray, 1, { x: 0, y: 200 }) as RayEntity;
  assert.ok(Math.abs(rayAimed.direction.y - 1) < 1e-4);

  const hatchHole: HatchEntity = {
    ...base,
    id: 'hh',
    type: 'hatch',
    boundary: [{ x: 0, y: 0 }, { x: 500, y: 0 }, { x: 500, y: 500 }, { x: 0, y: 500 }],
    holes: [[{ x: 100, y: 100 }, { x: 200, y: 100 }, { x: 200, y: 200 }]],
    pattern: 'ANSI31',
    scale: 100,
    angle: 45,
  };
  const hatchStretched = stretchEntity(hatchHole, { minX: 150, minY: 150, maxX: 600, maxY: 600 }, { x: 50, y: 50 }) as HatchEntity;
  assert.equal(hatchStretched.boundary[2].x, 550);
  assert.equal(hatchStretched.holes![0][2].x, 250);

  // Arc accurate box crossing (hollow interior chord should NOT falsely intersect)
  const arc: ArcEntity = { ...base, id: 'ab', type: 'arc', center: { x: 0, y: 0 }, radius: 100, startAngle: 0, endAngle: Math.PI };
  assert.equal(entityIntersectsBox(arc, { minX: -20, minY: 20, maxX: 20, maxY: 60 }), false);
  assert.equal(entityIntersectsBox(arc, { minX: -20, minY: 90, maxX: 20, maxY: 110 }), true);

  // Direct distance entry with ORTHO-aligned cursor target
  const nextPt = parseCoordinateInput('250', { x: 100, y: 100 }, { x: 100, y: 420 });
  assert.ok(nextPt);
  assert.ok(Math.abs(nextPt.x - 100) < 1e-4 && Math.abs(nextPt.y - 350) < 1e-4);
});

test('getCommandCursorSpec returns AutoCAD-style cursor modes and badges per command and step', () => {
  // Idle -> default crosshair + pickbox
  assert.deepEqual(getCommandCursorSpec(null), { mode: 'default', badge: null });

  // Draw / measure commands -> precision crosshair + badge
  assert.deepEqual(getCommandCursorSpec('LINE', 0, 0), { mode: 'crosshair', badge: 'LINE' });
  assert.deepEqual(getCommandCursorSpec('CIRCLE', 0, 1), { mode: 'crosshair', badge: 'CIRCLE' });
  assert.deepEqual(getCommandCursorSpec('DIST', 0, 0), { mode: 'crosshair', badge: 'DIST' });

  // Selection-phase modify commands shift from pickbox (step 0) -> crosshair (step 1)
  assert.deepEqual(getCommandCursorSpec('MOVE', 0, 0), { mode: 'pickbox', badge: 'MOVE' });
  assert.deepEqual(getCommandCursorSpec('MOVE', 1, 0), { mode: 'crosshair', badge: 'MOVE' });
  assert.deepEqual(getCommandCursorSpec('OFFSET', 0, 0), { mode: 'pickbox', badge: 'OFFSET' });
  assert.deepEqual(getCommandCursorSpec('OFFSET', 1, 0), { mode: 'crosshair', badge: 'OFFSET' });

  // Direct pick modify & radial dim commands
  assert.deepEqual(getCommandCursorSpec('ERASE', 0, 0), { mode: 'pickbox', badge: 'ERASE' });
  assert.deepEqual(getCommandCursorSpec('TRIM', 0, 0), { mode: 'pickbox', badge: 'TRIM' });
  assert.deepEqual(getCommandCursorSpec('DIMRADIUS', 0, 0), { mode: 'pickbox', badge: 'DRA' });
  assert.deepEqual(getCommandCursorSpec('DIMRADIUS', 0, 2), { mode: 'crosshair', badge: 'DRA' });

  // Specialized cursors
  assert.deepEqual(getCommandCursorSpec('TEXT', 0, 0), { mode: 'text', badge: 'TEXT' });
  assert.deepEqual(getCommandCursorSpec('TEXTEDIT', 0, 0), { mode: 'text', badge: 'EDIT' });
  assert.deepEqual(getCommandCursorSpec('ZOOM_WINDOW', 0, 0), { mode: 'zoom', badge: 'ZOOM' });
  assert.deepEqual(getCommandCursorSpec('PAN', 0, 0), { mode: 'pan', badge: 'PAN' });
});

test('getCommandStepPrompt provides concise cursor HUD instructions for each CAD tool and two-click selection', () => {
  // Idle without box selecting -> empty HUD instruction
  const idle = getCommandStepPrompt(null, false);
  assert.equal(idle.prompt, '');
  assert.equal(idle.hudInstruction, '');

  // Two-click box selecting -> concise opposite-corner instruction without Window/Crossing text
  const box = getCommandStepPrompt(null, true);
  assert.equal(box.hudInstruction, 'Select opposite corner');

  // Draw, Modify, Dimension, and Inquiry tools all include clear tool label + step instruction
  const base = {
    step: 0,
    pointsCount: 0,
    selectedCount: 0,
    targetCount: 0,
    numericParam: 200,
    numericParam2: 200,
    textParam: '',
  };

  const lineStart = getCommandStepPrompt({ ...base, id: 'LINE' });
  assert.match(lineStart.hudInstruction, /^Line: Specify first point/i);
  const lineNext = getCommandStepPrompt({ ...base, id: 'LINE', pointsCount: 2 });
  assert.match(lineNext.hudInstruction, /^Line: Specify next point/i);

  const moveSel = getCommandStepPrompt({ ...base, id: 'MOVE', selectedCount: 3 });
  assert.match(moveSel.hudInstruction, /^Move: Select objects \(3 selected\)/i);
  const moveBase = getCommandStepPrompt({ ...base, id: 'MOVE', step: 1 });
  assert.match(moveBase.hudInstruction, /^Move: Specify base point/i);

  const dim1 = getCommandStepPrompt({ ...base, id: 'DIMLINEAR', pointsCount: 1 });
  assert.match(dim1.hudInstruction, /second extension line/i);

  const trim = getCommandStepPrompt({ ...base, id: 'TRIM' });
  assert.match(trim.hudInstruction, /^Trim: Click/i);

  const erase = getCommandStepPrompt({ ...base, id: 'ERASE' });
  assert.match(erase.hudInstruction, /^Erase: Click objects/i);
});

test('Enhanced selection tools support Fence crossing, overlapping hit cycling, Quick Select criteria, and aliases', () => {
  // 1. entityIntersectsFence across lines, circles, rects, polylines, and misses
  const wallLine: LineEntity = { ...base, id: 'fl1', type: 'line', p1: { x: 0, y: 0 }, p2: { x: 0, y: 200 } };
  const colCircle: CircleEntity = { ...base, id: 'fc1', type: 'circle', center: { x: 150, y: 100 }, radius: 40 };
  const roomRect: RectEntity = { ...base, id: 'fr1', type: 'rect', p1: { x: 250, y: 50 }, p2: { x: 350, y: 150 } };
  const farPoly: PolylineEntity = {
    ...base,
    id: 'fp1',
    type: 'polyline',
    points: [
      { x: 500, y: 500 },
      { x: 600, y: 500 },
      { x: 600, y: 600 },
    ],
    closed: false,
  };
  const fencePts = [
    { x: -50, y: 100 },
    { x: 150, y: 100 },
    { x: 300, y: 100 },
  ];
  assert.equal(entityIntersectsFence(wallLine, fencePts), true);
  assert.equal(entityIntersectsFence(colCircle, fencePts), true);
  assert.equal(entityIntersectsFence(roomRect, fencePts), true);
  assert.equal(entityIntersectsFence(farPoly, fencePts), false);

  // 2. hitTestAllEntities orders closest / newest overlapping entities for Tab selection cycling
  const overlapA: LineEntity = { ...base, id: 'oa', type: 'line', p1: { x: 0, y: 0 }, p2: { x: 100, y: 0 } };
  const overlapB: LineEntity = { ...base, id: 'ob', type: 'line', p1: { x: 50, y: -50 }, p2: { x: 50, y: 50 } };
  const overlapC: CircleEntity = { ...base, id: 'oc', type: 'circle', center: { x: 50, y: 0 }, radius: 4 };
  const hits = hitTestAllEntities({ x: 50, y: 0 }, [overlapA, overlapB, overlapC], 10);
  assert.deepEqual(
    hits.map((e) => e.id),
    ['ob', 'oa', 'oc']
  );

  // 3. Quick Select filtering by type, layer, color + replace/add/remove set application
  const e1: LineEntity = { ...base, id: 'qs1', layerId: 'WALL', color: '#ff0000', type: 'line', p1: { x: 0, y: 0 }, p2: { x: 10, y: 0 } };
  const e2: LineEntity = { ...base, id: 'qs2', layerId: 'DOOR', color: '#00ff00', type: 'line', p1: { x: 0, y: 10 }, p2: { x: 10, y: 10 } };
  const e3: CircleEntity = { ...base, id: 'qs3', layerId: 'WALL', color: '#ff0000', type: 'circle', center: { x: 20, y: 20 }, radius: 5 };
  const wallLines = filterEntitiesForQuickSelect([e1, e2, e3], { entityType: 'line', layerId: 'WALL', color: '#FF0000' });
  assert.deepEqual(
    wallLines.map((e) => e.id),
    ['qs1']
  );
  const allWallRed = filterEntitiesForQuickSelect([e1, e2, e3], { entityType: 'ALL', layerId: 'WALL', color: '#ff0000' });
  assert.deepEqual(
    allWallRed.map((e) => e.id),
    ['qs1', 'qs3']
  );

  const initialSel = new Set(['qs2']);
  const addedSel = applySelectionMode(initialSel, ['qs1', 'qs3'], 'add');
  assert.deepEqual([...addedSel].sort(), ['qs1', 'qs2', 'qs3']);
  const removedSel = applySelectionMode(addedSel, ['qs2', 'qs3'], 'remove');
  assert.deepEqual([...removedSel], ['qs1']);
  const replacedSel = applySelectionMode(removedSel, ['qs3'], 'replace');
  assert.deepEqual([...replacedSel], ['qs3']);

  // 4. Command aliases and HUD step prompt for new selection commands
  assert.equal(resolveCommandInput('FS')?.id, 'FENCE');
  assert.equal(resolveCommandInput('QS')?.id, 'QSELECT');
  assert.equal(resolveCommandInput('PREV')?.id, 'SELECTPREV');
  assert.equal(resolveCommandInput('INVERT')?.id, 'INVERTSELECT');
  assert.equal(resolveCommandInput('ALL')?.id, 'SELECTALL');

  const fencePrompt0 = getCommandStepPrompt({
    id: 'FENCE',
    step: 0,
    pointsCount: 0,
    selectedCount: 0,
    targetCount: 0,
    numericParam: 0,
    numericParam2: 0,
    textParam: '',
  });
  assert.match(fencePrompt0.hudInstruction, /^Fence Select: Specify first fence point/i);
  const fencePrompt2 = getCommandStepPrompt({
    id: 'FENCE',
    step: 0,
    pointsCount: 2,
    selectedCount: 0,
    targetCount: 0,
    numericParam: 0,
    numericParam2: 0,
    textParam: '',
  });
  assert.match(fencePrompt2.hudInstruction, /^Fence Select: Specify next fence point/i);
});

test('Priority hit-testing, polygon/lasso selection, xline/ray crossing, defpoint exclusion, and QSelect filters', () => {
  // 1. Foreground edge/line always beats hatch/wipeout interior fill, while empty interior still hits hatch/wipeout
  const bgHatch: HatchEntity = {
    ...base,
    id: 'bg_hatch',
    type: 'hatch',
    boundary: [
      { x: 0, y: 0 },
      { x: 200, y: 0 },
      { x: 200, y: 200 },
      { x: 0, y: 200 },
    ],
    pattern: 'SOLID',
    scale: 100,
    angle: 0,
  };
  const wipeoutPoly: PolylineEntity = {
    ...base,
    id: 'bg_wipeout',
    type: 'polyline',
    points: [
      { x: 300, y: 0 },
      { x: 500, y: 0 },
      { x: 500, y: 200 },
      { x: 300, y: 200 },
    ],
    closed: true,
    wipeout: true,
  };
  const fgLine: LineEntity = {
    ...base,
    id: 'fg_line',
    type: 'line',
    p1: { x: 20, y: 100 },
    p2: { x: 180, y: 100 },
  };
  const hitsOnFg = hitTestAllEntities({ x: 100, y: 100 }, [bgHatch, fgLine], 8);
  assert.equal(hitsOnFg[0]?.id, 'fg_line');
  assert.equal(hitsOnFg[1]?.id, 'bg_hatch');
  assert.equal(hitTestEntities({ x: 100, y: 100 }, [bgHatch, fgLine], 8)?.id, 'fg_line');
  // Empty interior away from edge still picks hatch or wipeout
  assert.equal(hitTestEntities({ x: 100, y: 40 }, [bgHatch, fgLine], 8)?.id, 'bg_hatch');
  assert.equal(hitTestEntities({ x: 400, y: 100 }, [wipeoutPoly], 8)?.id, 'bg_wipeout');

  // 2. XLine & Ray accurate crossing box + Defpoint exclusion in small sets (<64)
  const xl: XLineEntity = { ...base, id: 'xl_sel', type: 'xline', origin: { x: 0, y: 0 }, direction: { x: 1, y: 0 } };
  const ry: RayEntity = { ...base, id: 'ry_sel', type: 'ray', origin: { x: 100, y: 50 }, direction: { x: 1, y: 0 } };
  assert.equal(entityIntersectsBox(xl, { minX: 10, minY: 20, maxX: 50, maxY: 60 }), false);
  assert.equal(entityIntersectsBox(xl, { minX: -50, minY: -10, maxX: 50, maxY: 10 }), true);
  assert.equal(entityIntersectsBox(ry, { minX: -50, minY: 40, maxX: 50, maxY: 60 }), false);
  assert.equal(entityIntersectsBox(ry, { minX: 150, minY: 40, maxX: 250, maxY: 60 }), true);

  const defPt: PointEntity = { ...base, id: 'dp1', type: 'point', position: { x: 25, y: 25 }, isDefpoint: true };
  const realPt: PointEntity = { ...base, id: 'rp1', type: 'point', position: { x: 25, y: 25 } };
  const boxMatched = selectEntitiesInBox([defPt, realPt], { minX: 0, minY: 0, maxX: 50, maxY: 50 }, false);
  assert.deepEqual(
    boxMatched.map((e) => e.id),
    ['rp1']
  );

  // 3. Concave polygon Window vs Crossing selection (WPOLYGON / CPOLYGON / LASSO)
  const concaveL = [
    { x: 0, y: 0 },
    { x: 200, y: 0 },
    { x: 200, y: 100 },
    { x: 100, y: 100 },
    { x: 100, y: 200 },
    { x: 0, y: 200 },
  ];
  const insideArm: LineEntity = { ...base, id: 'pa_in', type: 'line', p1: { x: 20, y: 20 }, p2: { x: 80, y: 180 } };
  const inNotchBox: RectEntity = { ...base, id: 'pa_notch', type: 'rect', p1: { x: 130, y: 130 }, p2: { x: 180, y: 180 } };
  const crossingNotch: LineEntity = { ...base, id: 'pa_cross', type: 'line', p1: { x: 50, y: 50 }, p2: { x: 180, y: 180 } };
  const noteInside: TextEntity = { ...base, id: 'pa_txt', type: 'text', position: { x: 30, y: 30 }, text: 'OK', height: 10, rotation: 0, align: 'left', styleId: 'STANDARD' };

  assert.equal(entityInsidePolygon(insideArm, concaveL), true);
  assert.equal(entityInsidePolygon(inNotchBox, concaveL), false);
  assert.equal(entityInsidePolygon(crossingNotch, concaveL), false);
  assert.equal(entityIntersectsPolygon(crossingNotch, concaveL), true);
  assert.equal(entityIntersectsPolygon(inNotchBox, concaveL), false);

  const wPolySel = selectEntitiesInPolygon([insideArm, inNotchBox, crossingNotch, noteInside], concaveL, false);
  assert.deepEqual(
    wPolySel.map((e) => e.id),
    ['pa_in', 'pa_txt']
  );
  const cPolySel = selectEntitiesInPolygon([insideArm, inNotchBox, crossingNotch, noteInside], concaveL, true);
  assert.deepEqual(
    cPolySel.map((e) => e.id),
    ['pa_in', 'pa_cross', 'pa_txt']
  );

  // Also test spatial-index >= 64 path in selectEntitiesInPolygon
  const manyLines: LineEntity[] = Array.from({ length: 70 }, (_, idx) => ({
    ...base,
    id: `ml_${idx}`,
    type: 'line',
    p1: { x: 10 + idx * 0.5, y: 20 },
    p2: { x: 10 + idx * 0.5, y: 40 },
  }));
  const largePolySel = selectEntitiesInPolygon(manyLines, concaveL, false);
  assert.equal(largePolySel.length, 70);

  // 4. New selection command aliases & inline prompt options (ALL, P, L)
  assert.equal(resolveCommandInput('WP')?.id, 'WPOLYGON');
  assert.equal(resolveCommandInput('CPOLY')?.id, 'CPOLYGON');
  assert.equal(resolveCommandInput('LSEL')?.id, 'LASSO');
  assert.equal(resolveCommandInput('SELECTIONCYCLING')?.id, 'SCYCLE');

  const moveSel = getCommandStepPrompt({
    id: 'MOVE',
    step: 0,
    pointsCount: 0,
    selectedCount: 0,
    targetCount: 0,
    numericParam: 0,
    numericParam2: 0,
    textParam: '',
  });
  assert.ok(moveSel.options?.some((o) => o.value === 'ALL'));
  assert.ok(moveSel.options?.some((o) => o.value === 'P'));
  assert.ok(moveSel.options?.some((o) => o.value === 'L'));

  // 5. Extended Quick Select filtering by linetype and locked layers
  const qsLocked: LineEntity = { ...base, id: 'qsl', layerId: 'LOCKED_L', linetype: 'Dashed', type: 'line', p1: { x: 0, y: 0 }, p2: { x: 10, y: 0 } };
  const qsOpen: LineEntity = { ...base, id: 'qso', layerId: 'WALL', linetype: 'Dashed', type: 'line', p1: { x: 0, y: 5 }, p2: { x: 10, y: 5 } };
  const qsOtherLt: LineEntity = { ...base, id: 'qsc', layerId: 'WALL', linetype: 'Continuous', type: 'line', p1: { x: 0, y: 10 }, p2: { x: 10, y: 10 } };
  const qsFiltered = filterEntitiesForQuickSelect([qsLocked, qsOpen, qsOtherLt], {
    entityType: 'ALL',
    layerId: 'ALL',
    color: 'ALL',
    linetype: 'Dashed',
    excludeLocked: true,
    lockedLayerIds: new Set(['LOCKED_L']),
  });
  assert.deepEqual(
    qsFiltered.map((e) => e.id),
    ['qso']
  );
});




