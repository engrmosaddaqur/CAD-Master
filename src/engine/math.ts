import type {
  AngularUnitFormat,
  ArcEntity,
  AttDefEntity,
  BlockDefinition,
  BlockRefEntity,
  BBox,
  CadEntity,
  CircleEntity,
  DimensionArrowStyle,
  DimensionCenterMarkMode,
  DimensionEntity,
  DimensionFitMode,
  DimensionStyle,
  DimensionToleranceMode,
  DraftingSettings,
  DrawingDocument,
  EllipseEntity,
  HatchEntity,
  HatchPatternName,
  Layer,
  LeaderEntity,
  LineEntity,
  LinearUnitFormat,
  MLineEntity,
  Point2D,
  PolygonEntity,
  PolylineEntity,
  RayEntity,
  RectEntity,
  SplineEntity,
  TableEntity,
  UnitName,
  ViewportCamera,
  XLineEntity,
} from './types';
import { computeLeaderLayout } from './leaderGeometry';
import { formatAngleValue, formatLinearValue } from './units';
import { getCachedSpatialIndex } from './spatialIndex';

export const EPSILON = 1e-7;

let _idCounter = 0;
const _sessionTag = Math.random().toString(36).slice(2, 6);

export function createId(prefix = 'ent'): string {
  _idCounter = (_idCounter + 1) | 0;
  return `${prefix}_${_idCounter.toString(36)}_${_sessionTag}`;
}

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

export function normalizeAngle(rad: number): number {
  let a = rad % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  return a;
}

export function dist(a: Point2D, b: Point2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function distSq(a: Point2D, b: Point2D): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return dx * dx + dy * dy;
}

export function add(a: Point2D, b: Point2D): Point2D {
  return { x: a.x + b.x, y: a.y + b.y };
}

export function sub(a: Point2D, b: Point2D): Point2D {
  return { x: a.x - b.x, y: a.y - b.y };
}

export function scaleVec(v: Point2D, s: number): Point2D {
  return { x: v.x * s, y: v.y * s };
}

export function dot(a: Point2D, b: Point2D): number {
  return a.x * b.x + a.y * b.y;
}

export function cross(a: Point2D, b: Point2D): number {
  return a.x * b.y - a.y * b.x;
}

export function normalize(v: Point2D): Point2D {
  const len = Math.hypot(v.x, v.y);
  if (len < EPSILON) return { x: 1, y: 0 };
  return { x: v.x / len, y: v.y / len };
}

export function perp(v: Point2D): Point2D {
  return { x: -v.y, y: v.x };
}

export function midpoint(a: Point2D, b: Point2D): Point2D {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export function polarPoint(origin: Point2D, distance: number, angleRad: number): Point2D {
  return {
    x: origin.x + distance * Math.cos(angleRad),
    y: origin.y + distance * Math.sin(angleRad),
  };
}

export function rotatePoint(p: Point2D, origin: Point2D, angleRad: number): Point2D {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const dx = p.x - origin.x;
  const dy = p.y - origin.y;
  return {
    x: origin.x + dx * cos - dy * sin,
    y: origin.y + dx * sin + dy * cos,
  };
}

export function scalePoint(p: Point2D, origin: Point2D, factor: number): Point2D {
  return {
    x: origin.x + (p.x - origin.x) * factor,
    y: origin.y + (p.y - origin.y) * factor,
  };
}

export function mirrorPoint(p: Point2D, m1: Point2D, m2: Point2D): Point2D {
  const dx = m2.x - m1.x;
  const dy = m2.y - m1.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < EPSILON) return { ...p };
  const t = ((p.x - m1.x) * dx + (p.y - m1.y) * dy) / lenSq;
  const proj = { x: m1.x + t * dx, y: m1.y + t * dy };
  return { x: 2 * proj.x - p.x, y: 2 * proj.y - p.y };
}

// World <-> Screen (CAD Y-up world mapped to Canvas Y-down screen)
export function worldToScreen(p: Point2D, cam: ViewportCamera): Point2D {
  return {
    x: cam.panX + p.x * cam.zoom,
    y: cam.panY - p.y * cam.zoom,
  };
}

export function screenToWorld(s: Point2D, cam: ViewportCamera): Point2D {
  return {
    x: (s.x - cam.panX) / cam.zoom,
    y: (cam.panY - s.y) / cam.zoom,
  };
}

export function worldToUcs(p: Point2D, origin: Point2D, angleDeg: number): Point2D {
  if (angleDeg === 0 && origin.x === 0 && origin.y === 0) return p;
  return rotatePoint(sub(p, origin), { x: 0, y: 0 }, -degToRad(angleDeg));
}

export function ucsToWorld(p: Point2D, origin: Point2D, angleDeg: number): Point2D {
  if (angleDeg === 0 && origin.x === 0 && origin.y === 0) return p;
  return add(rotatePoint(p, { x: 0, y: 0 }, degToRad(angleDeg)), origin);
}

export function closestPointOnSegment(p: Point2D, a: Point2D, b: Point2D): { point: Point2D; t: number; distance: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < EPSILON) {
    return { point: { ...a }, t: 0, distance: dist(p, a) };
  }
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  const pt = { x: a.x + t * dx, y: a.y + t * dy };
  return { point: pt, t, distance: dist(p, pt) };
}

export function closestPointOnInfiniteLine(p: Point2D, a: Point2D, dir: Point2D): { point: Point2D; t: number } {
  const n = normalize(dir);
  const t = (p.x - a.x) * n.x + (p.y - a.y) * n.y;
  return {
    point: { x: a.x + t * n.x, y: a.y + t * n.y },
    t,
  };
}

export function lineLineIntersection(
  a1: Point2D,
  a2: Point2D,
  b1: Point2D,
  b2: Point2D
): { point: Point2D; tA: number; tB: number } | null {
  const dax = a2.x - a1.x;
  const day = a2.y - a1.y;
  const dbx = b2.x - b1.x;
  const dby = b2.y - b1.y;
  const denom = dax * dby - day * dbx;
  if (Math.abs(denom) < EPSILON) return null;
  const dx = b1.x - a1.x;
  const dy = b1.y - a1.y;
  const tA = (dx * dby - dy * dbx) / denom;
  const tB = (dx * day - dy * dax) / denom;
  return {
    point: { x: a1.x + tA * dax, y: a1.y + tA * day },
    tA,
    tB,
  };
}

export function segmentIntersection(a1: Point2D, a2: Point2D, b1: Point2D, b2: Point2D): Point2D | null {
  const res = lineLineIntersection(a1, a2, b1, b2);
  if (!res) return null;
  if (res.tA >= -1e-6 && res.tA <= 1 + 1e-6 && res.tB >= -1e-6 && res.tB <= 1 + 1e-6) {
    return res.point;
  }
  return null;
}

export function lineCircleIntersections(
  a: Point2D,
  b: Point2D,
  center: Point2D,
  radius: number,
  segmentsOnly = true
): Point2D[] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const fx = a.x - center.x;
  const fy = a.y - center.y;
  const A = dx * dx + dy * dy;
  if (A < EPSILON) return [];
  const B = 2 * (fx * dx + fy * dy);
  const C = fx * fx + fy * fy - radius * radius;
  const disc = B * B - 4 * A * C;
  if (disc < -1e-6) return [];
  const sqrtDisc = Math.sqrt(Math.max(0, disc));
  const t1 = (-B - sqrtDisc) / (2 * A);
  const t2 = (-B + sqrtDisc) / (2 * A);
  const pts: Point2D[] = [];
  for (const t of Math.abs(t1 - t2) < 1e-6 ? [t1] : [t1, t2]) {
    if (!segmentsOnly || (t >= -1e-6 && t <= 1 + 1e-6)) {
      pts.push({ x: a.x + t * dx, y: a.y + t * dy });
    }
  }
  return pts;
}

export function circleCircleIntersections(
  c1: Point2D,
  r1: number,
  c2: Point2D,
  r2: number
): Point2D[] {
  const d = dist(c1, c2);
  if (d < EPSILON || d > r1 + r2 + 1e-6 || d < Math.abs(r1 - r2) - 1e-6) return [];
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
  const hSq = Math.max(0, r1 * r1 - a * a);
  const h = Math.sqrt(hSq);
  const xm = c1.x + (a * (c2.x - c1.x)) / d;
  const ym = c1.y + (a * (c2.y - c1.y)) / d;
  if (h < 1e-6) return [{ x: xm, y: ym }];
  const rx = (-(c2.y - c1.y) * h) / d;
  const ry = ((c2.x - c1.x) * h) / d;
  return [
    { x: xm + rx, y: ym + ry },
    { x: xm - rx, y: ym - ry },
  ];
}

export function isAngleInArc(angle: number, startAngle: number, endAngle: number): boolean {
  const a = normalizeAngle(angle);
  const s = normalizeAngle(startAngle);
  const e = normalizeAngle(endAngle);
  if (s <= e) {
    return a >= s - 1e-6 && a <= e + 1e-6;
  }
  return a >= s - 1e-6 || a <= e + 1e-6;
}

export function arcSweep(startAngle: number, endAngle: number): number {
  let sweep = normalizeAngle(endAngle) - normalizeAngle(startAngle);
  if (sweep <= 0) sweep += Math.PI * 2;
  return sweep;
}

export function tangentPointsToCircle(ext: Point2D, center: Point2D, radius: number): Point2D[] {
  const d = dist(ext, center);
  if (d < radius - 1e-6) return [];
  if (Math.abs(d - radius) < 1e-6) return [ext];
  const baseAngle = Math.atan2(ext.y - center.y, ext.x - center.x);
  const alpha = Math.acos(Math.min(1, radius / d));
  return [
    polarPoint(center, radius, baseAngle + alpha),
    polarPoint(center, radius, baseAngle - alpha),
  ];
}

export function lineEllipseIntersections(
  a: Point2D,
  b: Point2D,
  ellipse: EllipseEntity,
  segmentsOnly = true
): Point2D[] {
  const rx = Math.max(1e-6, ellipse.rx);
  const ry = Math.max(1e-6, ellipse.ry);
  const la = rotatePoint(sub(a, ellipse.center), { x: 0, y: 0 }, -ellipse.rotation);
  const lb = rotatePoint(sub(b, ellipse.center), { x: 0, y: 0 }, -ellipse.rotation);
  const dx = lb.x - la.x;
  const dy = lb.y - la.y;
  const A = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry);
  if (A < EPSILON) return [];
  const B = (2 * la.x * dx) / (rx * rx) + (2 * la.y * dy) / (ry * ry);
  const C = (la.x * la.x) / (rx * rx) + (la.y * la.y) / (ry * ry) - 1;
  const disc = B * B - 4 * A * C;
  if (disc < -1e-6) return [];
  const sqrtDisc = Math.sqrt(Math.max(0, disc));
  const t1 = (-B - sqrtDisc) / (2 * A);
  const t2 = (-B + sqrtDisc) / (2 * A);
  const pts: Point2D[] = [];
  for (const t of Math.abs(t1 - t2) < 1e-6 ? [t1] : [t1, t2]) {
    if (!segmentsOnly || (t >= -1e-6 && t <= 1 + 1e-6)) {
      pts.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  return pts;
}

export function getEllipsePoints(ellipse: EllipseEntity, steps = 48): Point2D[] {
  const pts: Point2D[] = [];
  const sA = ellipse.startAngle ?? 0;
  const eA = ellipse.endAngle ?? Math.PI * 2;
  const sweep = Math.abs(eA - sA) < 1e-5 ? Math.PI * 2 : eA - sA;
  for (let i = 0; i < steps; i++) {
    const a = sA + (i / steps) * sweep;
    pts.push(
      add(
        ellipse.center,
        rotatePoint(
          { x: ellipse.rx * Math.cos(a), y: ellipse.ry * Math.sin(a) },
          { x: 0, y: 0 },
          ellipse.rotation
        )
      )
    );
  }
  return pts;
}

export function circleFrom3Points(
  p1: Point2D,
  p2: Point2D,
  p3: Point2D
): { center: Point2D; radius: number } | null {
  const d = 2 * (p1.x * (p2.y - p3.y) + p2.x * (p3.y - p1.y) + p3.x * (p1.y - p2.y));
  if (Math.abs(d) < 1e-6) return null;
  const p1Sq = p1.x * p1.x + p1.y * p1.y;
  const p2Sq = p2.x * p2.x + p2.y * p2.y;
  const p3Sq = p3.x * p3.x + p3.y * p3.y;
  const ux = (p1Sq * (p2.y - p3.y) + p2Sq * (p3.y - p1.y) + p3Sq * (p1.y - p2.y)) / d;
  const uy = (p1Sq * (p3.x - p2.x) + p2Sq * (p1.x - p3.x) + p3Sq * (p2.x - p1.x)) / d;
  const center = { x: ux, y: uy };
  const radius = dist(center, p1);
  if (radius < 1e-4 || !Number.isFinite(radius)) return null;
  return { center, radius };
}

export function arcAnglesFrom3Points(
  p1: Point2D,
  p2: Point2D,
  p3: Point2D
): { center: Point2D; radius: number; startAngle: number; endAngle: number } | null {
  const c = circleFrom3Points(p1, p2, p3);
  if (!c) return null;
  const a1 = normalizeAngle(Math.atan2(p1.y - c.center.y, p1.x - c.center.x));
  const a2 = normalizeAngle(Math.atan2(p2.y - c.center.y, p2.x - c.center.x));
  const a3 = normalizeAngle(Math.atan2(p3.y - c.center.y, p3.x - c.center.x));
  // Renderers draw arcs CCW from startAngle -> endAngle.
  // Pick orientation (a1->a3 vs a3->a1) that passes through middle point p2!
  if (isAngleInArc(a2, a1, a3)) {
    return { center: c.center, radius: c.radius, startAngle: a1, endAngle: a3 };
  }
  return { center: c.center, radius: c.radius, startAngle: a3, endAngle: a1 };
}

export function pointInPolygon(p: Point2D, poly: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect = yi > p.y !== yj > p.y && p.x < ((xj - xi) * (p.y - yi)) / (yj - yi + EPSILON) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function getRectVertices(rect: RectEntity): Point2D[] {
  const minX = Math.min(rect.p1.x, rect.p2.x);
  const maxX = Math.max(rect.p1.x, rect.p2.x);
  const minY = Math.min(rect.p1.y, rect.p2.y);
  const maxY = Math.max(rect.p1.y, rect.p2.y);
  const pts: Point2D[] = [
    { x: minX, y: minY },
    { x: maxX, y: minY },
    { x: maxX, y: maxY },
    { x: minX, y: maxY },
  ];
  if (rect.rotation) {
    const c = midpoint(rect.p1, rect.p2);
    return pts.map((pt) => rotatePoint(pt, c, rect.rotation!));
  }
  return pts;
}

export function getPolygonVertices(poly: PolygonEntity): Point2D[] {
  const sides = Math.max(3, Math.round(poly.sides));
  const r = poly.inscribed ? poly.radius : poly.radius / Math.cos(Math.PI / sides);
  const pts: Point2D[] = [];
  for (let i = 0; i < sides; i++) {
    const a = poly.rotation + (i * Math.PI * 2) / sides;
    pts.push(polarPoint(poly.center, r, a));
  }
  return pts;
}

export function getSplinePoints(spline: SplineEntity, samplesPerSeg = 14): Point2D[] {
  const ctrl = spline.controlPoints;
  if (ctrl.length < 2) return ctrl;
  if (ctrl.length === 2) return ctrl;
  const result: Point2D[] = [];
  const n = ctrl.length;
  const pts = spline.closed ? [ctrl[n - 1], ...ctrl, ctrl[0], ctrl[1]] : [ctrl[0], ...ctrl, ctrl[n - 1]];
  const segCount = spline.closed ? n : n - 1;
  for (let i = 0; i < segCount; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const p2 = pts[i + 2];
    const p3 = pts[i + 3];
    for (let s = 0; s < samplesPerSeg; s++) {
      const t = s / samplesPerSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      result.push({
        x:
          0.5 *
          (2 * p1.x +
            (-p0.x + p2.x) * t +
            (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
            (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y:
          0.5 *
          (2 * p1.y +
            (-p0.y + p2.y) * t +
            (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
            (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
      });
    }
  }
  if (!spline.closed) result.push(ctrl[n - 1]);
  else if (result.length > 0) result.push(result[0]);
  return result;
}

export function getMLineEdges(mline: MLineEntity): [Point2D[], Point2D[]] {
  const pts = mline.points;
  if (pts.length < 2) return [pts, pts];
  const half = mline.offset / 2;
  const left: Point2D[] = [];
  const right: Point2D[] = [];
  const count = pts.length;

  for (let i = 0; i < count; i++) {
    let dir1: Point2D | null = null;
    let dir2: Point2D | null = null;
    if (i > 0) dir1 = normalize(sub(pts[i], pts[i - 1]));
    else if (mline.closed) dir1 = normalize(sub(pts[0], pts[count - 1]));

    if (i < count - 1) dir2 = normalize(sub(pts[i + 1], pts[i]));
    else if (mline.closed) dir2 = normalize(sub(pts[0], pts[count - 1]));

    if (dir1 && dir2) {
      const n1 = perp(dir1);
      const n2 = perp(dir2);
      const l1a = add(pts[i], scaleVec(n1, half));
      const l1b = add(l1a, dir1);
      const l2a = add(pts[i], scaleVec(n2, half));
      const l2b = add(l2a, dir2);
      const miterL = lineLineIntersection(l1a, l1b, l2a, l2b);
      left.push(miterL && dist(miterL.point, pts[i]) < half * 4 ? miterL.point : add(pts[i], scaleVec(n1, half)));

      const r1a = add(pts[i], scaleVec(n1, -half));
      const r1b = add(r1a, dir1);
      const r2a = add(pts[i], scaleVec(n2, -half));
      const r2b = add(r2a, dir2);
      const miterR = lineLineIntersection(r1a, r1b, r2a, r2b);
      right.push(miterR && dist(miterR.point, pts[i]) < half * 4 ? miterR.point : add(pts[i], scaleVec(n1, -half)));
    } else {
      const d = dir2 || dir1 || { x: 1, y: 0 };
      const n = perp(d);
      left.push(add(pts[i], scaleVec(n, half)));
      right.push(add(pts[i], scaleVec(n, -half)));
    }
  }
  return [left, right];
}

const ENTITY_SEGMENTS_CACHE = new WeakMap<CadEntity, Array<[Point2D, Point2D]>>();

export function getEntitySegments(
  entity: CadEntity,
  blocks?: Record<string, BlockDefinition>,
  depth = 0
): Array<[Point2D, Point2D]> {
  if (!blocks && depth === 0) {
    const cached = ENTITY_SEGMENTS_CACHE.get(entity);
    if (cached) return cached;
  }
  const segs = computeEntitySegmentsUncached(entity, blocks, depth);
  if (!blocks && depth === 0) {
    ENTITY_SEGMENTS_CACHE.set(entity, segs);
  }
  return segs;
}

export function bulgeArcPoints(a: Point2D, b: Point2D, bulge: number, stepsPerQuarter = 6): Point2D[] {
  if (!bulge || Math.abs(bulge) < 1e-6) return [a, b];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const chord = Math.hypot(dx, dy);
  if (chord < 1e-7) return [a];

  const theta = 4 * Math.atan(bulge);
  const sinHalf = Math.sin(theta / 2);
  if (Math.abs(sinHalf) < 1e-7) return [a, b];

  const radius = Math.abs(chord / (2 * sinHalf));
  const sagitta = (chord / 2) * Math.abs(bulge);
  const apothem = radius - sagitta;
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const ux = dx / chord;
  const uy = dy / chord;
  const sign = bulge >= 0 ? 1 : -1;
  const dirFactor = Math.abs(theta) > Math.PI ? -sign : sign;
  const nx = -uy * dirFactor;
  const ny = ux * dirFactor;
  const cx = mx + nx * apothem;
  const cy = my + ny * apothem;

  const startAng = Math.atan2(a.y - cy, a.x - cx);
  const steps = Math.max(4, Math.ceil((Math.abs(theta) / (Math.PI / 2)) * stepsPerQuarter));
  const out: Point2D[] = [a];
  for (let i = 1; i < steps; i++) {
    const ang = startAng + (theta * i) / steps;
    out.push({
      x: cx + radius * Math.cos(ang),
      y: cy + radius * Math.sin(ang),
    });
  }
  out.push(b);
  return out;
}

export function tessellatePolylinePoints(
  points: Point2D[],
  bulges: number[] | undefined,
  closed: boolean,
  stepsPerQuarter = 6
): Point2D[] {
  if (points.length < 2) return points;
  if (!bulges || bulges.length === 0 || !bulges.some((b) => Math.abs(b) > 1e-6)) {
    return points;
  }
  const out: Point2D[] = [];
  const segCount = closed ? points.length : points.length - 1;
  for (let i = 0; i < segCount; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const bulge = bulges[i] || 0;
    const arcPts = bulgeArcPoints(a, b, bulge, stepsPerQuarter);
    for (let k = 0; k < arcPts.length - 1; k++) {
      out.push(arcPts[k]);
    }
  }
  if (!closed) {
    out.push(points[points.length - 1]);
  }
  return out;
}

export function tessellatePolylineSegments(
  points: Point2D[],
  bulges: number[] | undefined,
  closed: boolean,
  stepsPerQuarter = 6
): Array<[Point2D, Point2D]> {
  const pts = tessellatePolylinePoints(points, bulges, closed, stepsPerQuarter);
  if (pts.length < 2) return [];
  const segs: Array<[Point2D, Point2D]> = [];
  for (let i = 0; i < pts.length - 1; i++) {
    segs.push([pts[i], pts[i + 1]]);
  }
  if (closed && pts.length > 2) {
    segs.push([pts[pts.length - 1], pts[0]]);
  }
  return segs;
}

export function getTableGridAndTextGeometry(table: TableEntity): {
  lines: Array<[Point2D, Point2D]>;
  cellTexts: Array<{
    text: string;
    center: Point2D;
    height: number;
    isHeader: boolean;
    isTitle: boolean;
    row: number;
    col: number;
    align: 'left' | 'center' | 'right';
    colWidth: number;
    textColor?: string;
  }>;
  cellPolys: Array<{ row: number; col: number; corners: Point2D[]; fill?: string; textColor?: string }>;
  corners: Point2D[];
} {
  const cols = Math.max(1, table.cols);
  const rows = Math.max(1, table.rows);
  const colWidths = Array.from({ length: cols }, (_, c) => Math.max(1, table.colWidths[c] || 300));
  const rowHeights = Array.from({ length: rows }, (_, r) => Math.max(1, table.rowHeights[r] || 100));
  const colOffsets: number[] = [0];
  for (let c = 0; c < cols; c++) colOffsets.push(colOffsets[c] + colWidths[c]);
  const rowOffsets: number[] = [0];
  for (let r = 0; r < rows; r++) rowOffsets.push(rowOffsets[r] + rowHeights[r]);
  const totalW = colOffsets[cols];
  const totalH = rowOffsets[rows];
  const rotRad = degToRad(table.rotation || 0);
  const toWorld = (lx: number, ly: number): Point2D =>
    rotatePoint({ x: table.position.x + lx, y: table.position.y + ly }, table.position, rotRad);

  const merges = (table.mergedRanges || []).filter(
    (m) => m.r1 >= 0 && m.c1 >= 0 && m.r2 < rows && m.c2 < cols && (m.r2 > m.r1 || m.c2 > m.c1)
  );
  const findMerge = (r: number, c: number) =>
    merges.find((m) => r >= m.r1 && r <= m.r2 && c >= m.c1 && c <= m.c2) || null;

  const lines: Array<[Point2D, Point2D]> = [];
  // Horizontal lines coalesced across contiguous visible cells
  for (let r = 0; r <= rows; r++) {
    const y = rowOffsets[r];
    let segStartCol: number | null = null;
    for (let c = 0; c <= cols; c++) {
      let drawSeg = false;
      if (c < cols) {
        if (r === 0 || r === rows) {
          drawSeg = true;
        } else {
          const mAbove = findMerge(r - 1, c);
          const mBelow = findMerge(r, c);
          drawSeg = !(mAbove && mBelow && mAbove === mBelow);
        }
      }
      if (drawSeg) {
        if (segStartCol === null) segStartCol = c;
      } else if (segStartCol !== null) {
        lines.push([toWorld(colOffsets[segStartCol], -y), toWorld(colOffsets[c], -y)]);
        segStartCol = null;
      }
    }
  }
  // Vertical lines coalesced across contiguous visible cells
  for (let c = 0; c <= cols; c++) {
    const x = colOffsets[c];
    let segStartRow: number | null = null;
    for (let r = 0; r <= rows; r++) {
      let drawSeg = false;
      if (r < rows) {
        if (c === 0 || c === cols) {
          drawSeg = true;
        } else {
          const mLeft = findMerge(r, c - 1);
          const mRight = findMerge(r, c);
          drawSeg = !(mLeft && mRight && mLeft === mRight);
        }
      }
      if (drawSeg) {
        if (segStartRow === null) segStartRow = r;
      } else if (segStartRow !== null) {
        lines.push([toWorld(x, -rowOffsets[segStartRow]), toWorld(x, -rowOffsets[r])]);
        segStartRow = null;
      }
    }
  }

  const headerRowIdx = table.titleRow ? (table.headerRow ? 1 : -1) : table.headerRow ? 0 : -1;
  const cellTexts: Array<{
    text: string;
    center: Point2D;
    height: number;
    isHeader: boolean;
    isTitle: boolean;
    row: number;
    col: number;
    align: 'left' | 'center' | 'right';
    colWidth: number;
    textColor?: string;
  }> = [];
  const cellPolys: Array<{ row: number; col: number; corners: Point2D[]; fill?: string; textColor?: string }> = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const m = findMerge(r, c);
      if (m && (r !== m.r1 || c !== m.c1)) continue;
      const rEnd = m ? m.r2 : r;
      const cEnd = m ? m.c2 : c;
      const x0 = colOffsets[c];
      const x1 = colOffsets[cEnd + 1];
      const y0 = rowOffsets[r];
      const y1 = rowOffsets[rEnd + 1];
      const cellW = x1 - x0;
      const cellH = y1 - y0;
      const key = `${r},${c}`;
      const isTitle = Boolean(table.titleRow && r === 0);
      const isHeader = r === headerRowIdx;
      const fill = table.cellFills?.[key] || (isTitle || isHeader ? table.headerFillColor : undefined);
      const textColor = table.cellTextColors?.[key];
      if (fill || textColor || isTitle || isHeader) {
        cellPolys.push({
          row: r,
          col: c,
          corners: [toWorld(x0, -y0), toWorld(x1, -y0), toWorld(x1, -y1), toWorld(x0, -y1)],
          fill,
          textColor,
        });
      }
      const txt = table.cells?.[r]?.[c] ?? '';
      if (txt) {
        const align = table.cellAlignments?.[key] || 'center';
        const tx =
          align === 'left'
            ? x0 + Math.min(cellW * 0.15, table.textHeight * 0.6)
            : align === 'right'
              ? x1 - Math.min(cellW * 0.15, table.textHeight * 0.6)
              : x0 + cellW / 2;
        cellTexts.push({
          text: txt,
          center: toWorld(tx, -(y0 + cellH / 2)),
          height: isTitle ? table.textHeight * 1.15 : table.textHeight,
          isHeader,
          isTitle,
          row: r,
          col: c,
          align,
          colWidth: cellW,
          textColor,
        });
      }
    }
  }

  return {
    lines,
    cellTexts,
    cellPolys,
    corners: [toWorld(0, 0), toWorld(totalW, 0), toWorld(totalW, -totalH), toWorld(0, -totalH)],
  };
}

function computeEntitySegmentsUncached(
  entity: CadEntity,
  blocks?: Record<string, BlockDefinition>,
  depth = 0
): Array<[Point2D, Point2D]> {
  switch (entity.type) {
    case 'line':
      return [[entity.p1, entity.p2]];
    case 'polyline': {
      return tessellatePolylineSegments(entity.points, entity.bulges, entity.closed, 6);
    }
    case 'mline': {
      const [l, r] = getMLineEdges(entity);
      const segs: Array<[Point2D, Point2D]> = [];
      for (let i = 0; i < l.length - 1; i++) segs.push([l[i], l[i + 1]]);
      for (let i = 0; i < r.length - 1; i++) segs.push([r[i], r[i + 1]]);
      if (entity.closed && l.length > 2) {
        segs.push([l[l.length - 1], l[0]]);
        segs.push([r[r.length - 1], r[0]]);
      }
      return segs;
    }
    case 'rect': {
      const v = getRectVertices(entity);
      return [
        [v[0], v[1]],
        [v[1], v[2]],
        [v[2], v[3]],
        [v[3], v[0]],
      ];
    }
    case 'polygon': {
      const v = getPolygonVertices(entity);
      const segs: Array<[Point2D, Point2D]> = [];
      for (let i = 0; i < v.length; i++) {
        segs.push([v[i], v[(i + 1) % v.length]]);
      }
      return segs;
    }
    case 'spline': {
      const pts = getSplinePoints(entity, 12);
      const segs: Array<[Point2D, Point2D]> = [];
      for (let i = 0; i < pts.length - 1; i++) segs.push([pts[i], pts[i + 1]]);
      return segs;
    }
    case 'hatch': {
      const segs: Array<[Point2D, Point2D]> = [];
      for (let i = 0; i < entity.boundary.length; i++) {
        segs.push([entity.boundary[i], entity.boundary[(i + 1) % entity.boundary.length]]);
      }
      return segs;
    }
    case 'leader': {
      const layout = computeLeaderLayout(entity);
      const segs: Array<[Point2D, Point2D]> = [];
      for (const arm of layout.arms) {
        for (let i = 0; i < arm.strokePts.length - 1; i++) {
          segs.push([arm.strokePts[i], arm.strokePts[i + 1]]);
        }
      }
      if (layout.underlineSeg) {
        segs.push(layout.underlineSeg);
      }
      return segs;
    }
    case 'table':
      return getTableGridAndTextGeometry(entity).lines;
    case 'blockref': {
      if (!blocks || depth >= 6) return [];
      const def = blocks[entity.blockName];
      if (!def) return [];
      const segs: Array<[Point2D, Point2D]> = [];
      for (const child of def.entities) {
        const transformed = transformEntityForBlock(child, entity, def.basePoint);
        segs.push(...getEntitySegments(transformed, blocks, depth + 1));
      }
      return segs;
    }
    default:
      return [];
  }
}

export function flattenBlockPrimitives(
  entity: CadEntity,
  blocks?: Record<string, BlockDefinition>,
  depth = 0
): CadEntity[] {
  if (entity.type !== 'blockref' || !blocks || depth >= 6) return [entity];
  const def = blocks[entity.blockName];
  if (!def) return [];
  const out: CadEntity[] = [];
  for (const child of def.entities) {
    const tr = transformEntityForBlock(child, entity, def.basePoint);
    if (tr.type === 'blockref') {
      out.push(...flattenBlockPrimitives(tr, blocks, depth + 1));
    } else {
      out.push(tr);
    }
  }
  return out;
}

export function transformEntityForBlock(
  child: CadEntity,
  parent: BlockRefEntity,
  basePoint: Point2D
): CadEntity {
  const sx = parent.scaleX || 1;
  const sy = parent.scaleY || 1;
  const rotDeg = parent.rotation || 0;
  const rotRad = degToRad(rotDeg);
  const cos = Math.cos(rotRad);
  const sin = Math.sin(rotRad);
  const mapPt = (p: Point2D): Point2D => {
    const lx = (p.x - basePoint.x) * sx;
    const ly = (p.y - basePoint.y) * sy;
    return {
      x: parent.position.x + lx * cos - ly * sin,
      y: parent.position.y + lx * sin + ly * cos,
    };
  };
  const transformAngle = (ang: number): number => {
    const vx = sx * Math.cos(ang);
    const vy = sy * Math.sin(ang);
    const rx = vx * cos - vy * sin;
    const ry = vx * sin + vy * cos;
    return Math.atan2(ry, rx);
  };

  const inheritedColor =
    child.color === 'BYBLOCK'
      ? parent.color
      : child.color && child.color !== 'BYLAYER'
        ? child.color
        : child.layerId === '0' && parent.color && parent.color !== 'BYLAYER' && parent.color !== 'BYBLOCK'
          ? parent.color
          : 'BYLAYER';
  const inheritedLayer = child.layerId === '0' && parent.layerId ? parent.layerId : child.layerId;
  const inheritedLinetype =
    child.linetype === 'BYBLOCK'
      ? parent.linetype
      : child.linetype && child.linetype !== 'BYLAYER'
        ? child.linetype
        : child.layerId === '0' && parent.linetype && parent.linetype !== 'BYLAYER' && parent.linetype !== 'BYBLOCK'
          ? parent.linetype
          : 'BYLAYER';
  const inheritedLineweight =
    child.lineweight === -2
      ? parent.lineweight
      : child.lineweight > 0
        ? child.lineweight
        : child.layerId === '0' && parent.lineweight > 0
          ? parent.lineweight
          : child.lineweight;
  const inheritedRawLinetype =
    child.linetype === 'BYBLOCK'
      ? parent.rawLinetype
      : child.linetype && child.linetype !== 'BYLAYER'
        ? child.rawLinetype
        : child.layerId === '0' && parent.linetype && parent.linetype !== 'BYLAYER' && parent.linetype !== 'BYBLOCK'
          ? parent.rawLinetype
          : undefined;
  const inheritedLinetypeScale = child.linetypeScale ?? parent.linetypeScale;
  const inheritedTransparency = child.transparency > 0 ? child.transparency : parent.transparency;
  const shared = {
    color: inheritedColor,
    layerId: inheritedLayer,
    linetype: inheritedLinetype,
    ...(inheritedRawLinetype ? { rawLinetype: inheritedRawLinetype } : {}),
    ...(inheritedLinetypeScale ? { linetypeScale: inheritedLinetypeScale } : {}),
    lineweight: inheritedLineweight,
    transparency: inheritedTransparency,
  };

  switch (child.type) {
    case 'line':
      return { ...child, ...shared, p1: mapPt(child.p1), p2: mapPt(child.p2) };
    case 'polyline':
      return { ...child, ...shared, points: child.points.map(mapPt) };
    case 'mline':
      return {
        ...child,
        ...shared,
        points: child.points.map(mapPt),
        offset: child.offset * ((Math.abs(sx) + Math.abs(sy)) / 2),
      };
    case 'rect':
      return {
        id: child.id,
        ...shared,
        type: 'polyline',
        points: getRectVertices(child).map(mapPt),
        closed: true,
      };
    case 'polygon':
      return {
        id: child.id,
        ...shared,
        type: 'polyline',
        points: getPolygonVertices(child).map(mapPt),
        closed: true,
      };
    case 'circle':
      if (Math.abs(Math.abs(sx) - Math.abs(sy)) > 1e-4) {
        return {
          id: child.id,
          ...shared,
          type: 'ellipse',
          center: mapPt(child.center),
          rx: Math.max(0.01, child.radius * Math.abs(sx)),
          ry: Math.max(0.01, child.radius * Math.abs(sy)),
          rotation: rotRad,
        };
      }
      return {
        ...child,
        ...shared,
        center: mapPt(child.center),
        radius: Math.max(0.01, child.radius * Math.abs(sx)),
      };
    case 'arc': {
      const a1 = transformAngle(child.startAngle);
      const a2 = transformAngle(child.endAngle);
      const mirrored = sx * sy < 0;
      return {
        ...child,
        ...shared,
        center: mapPt(child.center),
        radius: Math.max(0.01, child.radius * ((Math.abs(sx) + Math.abs(sy)) / 2)),
        startAngle: mirrored ? a2 : a1,
        endAngle: mirrored ? a1 : a2,
      };
    }
    case 'ellipse':
      return {
        ...child,
        ...shared,
        center: mapPt(child.center),
        rx: Math.max(0.01, child.rx * Math.abs(sx)),
        ry: Math.max(0.01, child.ry * Math.abs(sy)),
        rotation: child.rotation + rotRad,
      };
    case 'spline':
      return { ...child, ...shared, controlPoints: child.controlPoints.map(mapPt) };
    case 'point':
      return { ...child, ...shared, position: mapPt(child.position) };
    case 'hatch': {
      const mapVec = (v: Point2D): Point2D => {
        const vx = v.x * sx;
        const vy = v.y * sy;
        return { x: vx * cos - vy * sin, y: vx * sin + vy * cos };
      };
      return {
        ...child,
        ...shared,
        boundary: child.boundary.map(mapPt),
        ...(child.holes ? { holes: child.holes.map((h) => h.map(mapPt)) } : {}),
        ...(child.definitionLines
          ? {
              definitionLines: child.definitionLines.map((dl) => {
                const dv = mapVec({ x: Math.cos(dl.angle), y: Math.sin(dl.angle) });
                const dirScale = Math.hypot(dv.x, dv.y) || 1;
                return {
                  angle: Math.atan2(dv.y, dv.x),
                  base: mapPt(dl.base),
                  offset: mapVec(dl.offset),
                  dashLengths: dl.dashLengths.map((d) => d * dirScale),
                };
              }),
            }
          : {}),
        scale: Math.max(0.05, child.scale * ((Math.abs(sx) + Math.abs(sy)) / 2)),
        angle: child.angle + rotDeg,
      };
    }
    case 'text':
      return {
        ...child,
        ...shared,
        position: mapPt(child.position),
        height: Math.max(0.01, child.height * Math.abs(sy)),
        rotation: child.rotation + rotDeg,
      };
    case 'mtext':
      return {
        ...child,
        ...shared,
        position: mapPt(child.position),
        height: Math.max(0.01, child.height * Math.abs(sy)),
        width: child.width > 0 ? Math.max(0.01, child.width * Math.abs(sx)) : 0,
        rotation: child.rotation + rotDeg,
      };
    case 'attdef':
      return {
        ...child,
        ...shared,
        position: mapPt(child.position),
        height: Math.max(0.01, child.height * Math.abs(sy)),
        rotation: child.rotation + rotDeg,
      };
    case 'leader':
      return {
        ...child,
        ...shared,
        points: child.points.map(mapPt),
        ...(child.branches ? { branches: child.branches.map((br) => br.map(mapPt)) } : {}),
        textHeight: Math.max(0.01, child.textHeight * Math.abs(sy)),
      };
    case 'table':
      return {
        ...child,
        ...shared,
        position: mapPt(child.position),
        colWidths: child.colWidths.map((w) => w * Math.abs(sx)),
        rowHeights: child.rowHeights.map((h) => h * Math.abs(sy)),
        textHeight: Math.max(0.01, child.textHeight * Math.abs(sy)),
        rotation: (child.rotation || 0) + rotDeg,
      };
    case 'dimension':
      return {
        ...child,
        ...shared,
        p1: mapPt(child.p1),
        p2: mapPt(child.p2),
        p3: child.p3 ? mapPt(child.p3) : undefined,
        textPos: mapPt(child.textPos),
      };
    case 'blockref':
      return {
        ...child,
        ...shared,
        position: mapPt(child.position),
        scaleX: child.scaleX * sx,
        scaleY: child.scaleY * sy,
        rotation: child.rotation + rotDeg,
      };
    case 'xline':
    case 'ray': {
      const origin = mapPt(child.origin);
      const tip = mapPt(add(child.origin, child.direction));
      const d = sub(tip, origin);
      const len = Math.hypot(d.x, d.y) || 1;
      return {
        ...child,
        ...shared,
        origin,
        direction: { x: d.x / len, y: d.y / len },
      };
    }
  }
}

export function getEntityBBox(entity: CadEntity, blocks?: Record<string, BlockDefinition>, depth = 0): BBox {
  const expandPoints = (pts: Point2D[]): BBox => {
    if (pts.length === 0) return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    return { minX, minY, maxX, maxY };
  };

  switch (entity.type) {
    case 'line':
      return expandPoints([entity.p1, entity.p2]);
    case 'polyline':
      return expandPoints(entity.points);
    case 'mline': {
      const [l, r] = getMLineEdges(entity);
      return expandPoints([...l, ...r]);
    }
    case 'xline':
    case 'ray':
      return {
        minX: entity.origin.x - 100,
        minY: entity.origin.y - 100,
        maxX: entity.origin.x + 100,
        maxY: entity.origin.y + 100,
      };
    case 'circle':
      return {
        minX: entity.center.x - entity.radius,
        minY: entity.center.y - entity.radius,
        maxX: entity.center.x + entity.radius,
        maxY: entity.center.y + entity.radius,
      };
    case 'arc': {
      const pts: Point2D[] = [
        polarPoint(entity.center, entity.radius, entity.startAngle),
        polarPoint(entity.center, entity.radius, entity.endAngle),
      ];
      for (const a of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]) {
        if (isAngleInArc(a, entity.startAngle, entity.endAngle)) {
          pts.push(polarPoint(entity.center, entity.radius, a));
        }
      }
      return expandPoints(pts);
    }
    case 'ellipse': {
      const r = Math.max(entity.rx, entity.ry);
      return {
        minX: entity.center.x - r,
        minY: entity.center.y - r,
        maxX: entity.center.x + r,
        maxY: entity.center.y + r,
      };
    }
    case 'rect':
      return expandPoints(getRectVertices(entity));
    case 'polygon':
      return expandPoints(getPolygonVertices(entity));
    case 'spline':
      return expandPoints(getSplinePoints(entity, 10));
    case 'point':
      return { minX: entity.position.x, minY: entity.position.y, maxX: entity.position.x, maxY: entity.position.y };
    case 'hatch':
      return expandPoints(
        entity.holes && entity.holes.length > 0
          ? [...entity.boundary, ...entity.holes.flat()]
          : entity.boundary
      );
    case 'text': {
      const w = Math.max(entity.text.length, 1) * entity.height * 0.65;
      const rad = degToRad(entity.rotation || 0);
      const x0 = entity.align === 'center' ? -w / 2 : entity.align === 'right' ? -w : 0;
      const x1 = entity.align === 'left' ? w : entity.align === 'center' ? w / 2 : 0;
      const corners = [
        rotatePoint({ x: x0, y: 0 }, { x: 0, y: 0 }, rad),
        rotatePoint({ x: x1, y: 0 }, { x: 0, y: 0 }, rad),
        rotatePoint({ x: x1, y: entity.height * 1.2 }, { x: 0, y: 0 }, rad),
        rotatePoint({ x: x0, y: entity.height * 1.2 }, { x: 0, y: 0 }, rad),
      ].map((c) => add(entity.position, c));
      return expandPoints(corners);
    }
    case 'mtext': {
      const lines = entity.text.split('\n');
      const maxChars = Math.max(1, ...lines.map((l) => l.length));
      const estW = entity.width > 0 ? entity.width : maxChars * entity.height * 0.65;
      const estH = Math.max(entity.height * 1.3, lines.length * entity.height * 1.28);
      const rad = degToRad(entity.rotation || 0);
      const x0 = entity.align === 'center' ? -estW / 2 : entity.align === 'right' ? -estW : 0;
      const x1 = entity.align === 'left' ? estW : entity.align === 'center' ? estW / 2 : 0;
      const corners = [
        rotatePoint({ x: x0, y: -estH }, { x: 0, y: 0 }, rad),
        rotatePoint({ x: x1, y: -estH }, { x: 0, y: 0 }, rad),
        rotatePoint({ x: x1, y: entity.height * 0.2 }, { x: 0, y: 0 }, rad),
        rotatePoint({ x: x0, y: entity.height * 0.2 }, { x: 0, y: 0 }, rad),
      ].map((c) => add(entity.position, c));
      return expandPoints(corners);
    }
    case 'attdef': {
      const label = entity.tag || entity.defaultValue || 'TAG';
      const w = Math.max(label.length, 2) * entity.height * 0.7;
      const rad = degToRad(entity.rotation || 0);
      const corners = [
        rotatePoint({ x: 0, y: 0 }, { x: 0, y: 0 }, rad),
        rotatePoint({ x: w, y: 0 }, { x: 0, y: 0 }, rad),
        rotatePoint({ x: w, y: entity.height * 1.25 }, { x: 0, y: 0 }, rad),
        rotatePoint({ x: 0, y: entity.height * 1.25 }, { x: 0, y: 0 }, rad),
      ].map((c) => add(entity.position, c));
      return expandPoints(corners);
    }
    case 'blockref': {
      const def = blocks?.[entity.blockName];
      if (!def || def.entities.length === 0 || depth >= 8) {
        return {
          minX: entity.position.x,
          minY: entity.position.y,
          maxX: entity.position.x,
          maxY: entity.position.y,
        };
      }
      const defBox =
        depth === 0
          ? getCachedBlockDefBBox(def, blocks)
          : computeBlockDefBBox(def, blocks, depth);
      if (!defBox) {
        return {
          minX: entity.position.x,
          minY: entity.position.y,
          maxX: entity.position.x,
          maxY: entity.position.y,
        };
      }
      const sx = entity.scaleX || 1;
      const sy = entity.scaleY || 1;
      const rad = degToRad(entity.rotation || 0);
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const bx = def.basePoint?.x || 0;
      const by = def.basePoint?.y || 0;
      const lx0 = (defBox.minX - bx) * sx;
      const lx1 = (defBox.maxX - bx) * sx;
      const ly0 = (defBox.minY - by) * sy;
      const ly1 = (defBox.maxY - by) * sy;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const lx of [lx0, lx1]) {
        for (const ly of [ly0, ly1]) {
          const wx = entity.position.x + lx * cos - ly * sin;
          const wy = entity.position.y + lx * sin + ly * cos;
          if (wx < minX) minX = wx;
          if (wy < minY) minY = wy;
          if (wx > maxX) maxX = wx;
          if (wy > maxY) maxY = wy;
        }
      }
      return { minX, minY, maxX, maxY };
    }
    case 'dimension':
      return expandPoints([entity.p1, entity.p2, entity.textPos, ...(entity.p3 ? [entity.p3] : [])]);
    case 'leader':
      return computeLeaderLayout(entity, blocks ? { mleaderStyles: [], textStyles: [], blocks, settings: {} as DrawingDocument['settings'] } : undefined).bbox;
    case 'table':
      return expandPoints(getTableGridAndTextGeometry(entity).corners);
  }
}

const EMPTY_BLOCKS_REF: Record<string, BlockDefinition> = {};
const bboxCache = new WeakMap<object, WeakMap<CadEntity, BBox>>();
const blockDefBBoxCache = new WeakMap<object, WeakMap<BlockDefinition, BBox | null>>();

function computeBlockDefBBox(
  def: BlockDefinition,
  blocks?: Record<string, BlockDefinition>,
  depth = 0
): BBox | null {
  if (!def || def.entities.length === 0 || depth >= 8) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let hasChild = false;
  for (const child of def.entities) {
    if (child.type === 'xline' || child.type === 'ray') continue;
    if (child.type === 'point' && child.isDefpoint) continue;
    const b = getEntityBBox(child, blocks, depth + 1);
    if (!Number.isFinite(b.minX) || !Number.isFinite(b.maxX) || Math.abs(b.minX) > 1e12 || Math.abs(b.maxX) > 1e12) {
      continue;
    }
    if (b.minX < minX) minX = b.minX;
    if (b.minY < minY) minY = b.minY;
    if (b.maxX > maxX) maxX = b.maxX;
    if (b.maxY > maxY) maxY = b.maxY;
    hasChild = true;
  }
  if (!hasChild || !Number.isFinite(minX)) return null;
  return { minX, minY, maxX, maxY };
}

export function getCachedBlockDefBBox(
  def: BlockDefinition,
  blocks?: Record<string, BlockDefinition>
): BBox | null {
  const blkKey = blocks || EMPTY_BLOCKS_REF;
  let inner = blockDefBBoxCache.get(blkKey);
  if (!inner) {
    inner = new WeakMap<BlockDefinition, BBox | null>();
    blockDefBBoxCache.set(blkKey, inner);
  }
  if (inner.has(def)) {
    return inner.get(def) ?? null;
  }
  const computed = computeBlockDefBBox(def, blocks, 0);
  inner.set(def, computed);
  return computed;
}

export function getCachedEntityBBox(entity: CadEntity, blocks?: Record<string, BlockDefinition>): BBox {
  const blkKey = blocks || EMPTY_BLOCKS_REF;
  let inner = bboxCache.get(blkKey);
  if (!inner) {
    inner = new WeakMap<CadEntity, BBox>();
    bboxCache.set(blkKey, inner);
  }
  const hit = inner.get(entity);
  if (hit) return hit;
  const computed = getEntityBBox(entity, blocks);
  inner.set(entity, computed);
  return computed;
}

export function getDocumentBBox(entities: CadEntity[], blocks?: Record<string, BlockDefinition>): BBox | null {
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  let found = false;
  for (const ent of entities) {
    if (ent.type === 'xline' || ent.type === 'ray') continue;
    if (ent.type === 'point' && ent.isDefpoint) continue;
    if (ent.type === 'blockref') {
      const def = blocks?.[ent.blockName];
      if (!def || def.entities.length === 0) continue;
    }
    const b = getCachedEntityBBox(ent, blocks);
    if (
      !Number.isFinite(b.minX) ||
      !Number.isFinite(b.minY) ||
      !Number.isFinite(b.maxX) ||
      !Number.isFinite(b.maxY) ||
      Math.abs(b.minX) > 1e12 ||
      Math.abs(b.minY) > 1e12 ||
      Math.abs(b.maxX) > 1e12 ||
      Math.abs(b.maxY) > 1e12
    ) {
      continue;
    }
    if (b.minX < minX) minX = b.minX;
    if (b.minY < minY) minY = b.minY;
    if (b.maxX > maxX) maxX = b.maxX;
    if (b.maxY > maxY) maxY = b.maxY;
    found = true;
  }
  if (!found || !isFinite(minX)) return null;
  return { minX, minY, maxX, maxY };
}

export function distanceToEntity(p: Point2D, entity: CadEntity, blocks?: Record<string, BlockDefinition>, depth = 0): number {
  const segs = getEntitySegments(entity);
  if (segs.length > 0) {
    let minD = Infinity;
    for (const [a, b] of segs) {
      minD = Math.min(minD, closestPointOnSegment(p, a, b).distance);
    }
    if (entity.type === 'leader') {
      const layout = computeLeaderLayout(entity);
      if (layout.frameBox) {
        const cx = Math.max(layout.frameBox.minX, Math.min(p.x, layout.frameBox.maxX));
        const cy = Math.max(layout.frameBox.minY, Math.min(p.y, layout.frameBox.maxY));
        minD = Math.min(minD, dist(p, { x: cx, y: cy }));
      }
    }
    if (
      (entity.type === 'hatch' && pointInPolygon(p, entity.boundary)) ||
      (entity.type === 'polyline' && (entity.wipeout || entity.filled) && entity.points.length >= 3 && pointInPolygon(p, entity.points))
    ) {
      return 0;
    }
    return minD;
  }

  switch (entity.type) {
    case 'xline': {
      const cp = closestPointOnInfiniteLine(p, entity.origin, entity.direction);
      return dist(p, cp.point);
    }
    case 'ray': {
      const cp = closestPointOnInfiniteLine(p, entity.origin, entity.direction);
      if (cp.t < 0) return dist(p, entity.origin);
      return dist(p, cp.point);
    }
    case 'circle':
      return Math.abs(dist(p, entity.center) - entity.radius);
    case 'arc': {
      const ang = Math.atan2(p.y - entity.center.y, p.x - entity.center.x);
      if (isAngleInArc(ang, entity.startAngle, entity.endAngle)) {
        return Math.abs(dist(p, entity.center) - entity.radius);
      }
      const pStart = polarPoint(entity.center, entity.radius, entity.startAngle);
      const pEnd = polarPoint(entity.center, entity.radius, entity.endAngle);
      return Math.min(dist(p, pStart), dist(p, pEnd));
    }
    case 'ellipse': {
      const local = rotatePoint(sub(p, entity.center), { x: 0, y: 0 }, -entity.rotation);
      let minD = Infinity;
      const steps = 48;
      for (let i = 0; i < steps; i++) {
        const t1 = (i * Math.PI * 2) / steps;
        const t2 = ((i + 1) * Math.PI * 2) / steps;
        const a = { x: entity.rx * Math.cos(t1), y: entity.ry * Math.sin(t1) };
        const b = { x: entity.rx * Math.cos(t2), y: entity.ry * Math.sin(t2) };
        minD = Math.min(minD, closestPointOnSegment(local, a, b).distance);
      }
      return minD;
    }
    case 'point':
      return dist(p, entity.position);
    case 'text':
    case 'mtext': {
      const local = rotatePoint(sub(p, entity.position), { x: 0, y: 0 }, -degToRad(entity.rotation));
      const lines = entity.text.split('\n');
      const maxLen = Math.max(1, ...lines.map((l) => l.length));
      const w = entity.type === 'mtext' ? Math.max(entity.width, maxLen * entity.height * 0.65) : maxLen * entity.height * 0.65;
      const lineStep = entity.height * 1.32;
      const minX = entity.align === 'center' ? -w / 2 : entity.align === 'right' ? -w : 0;
      const maxX = entity.align === 'center' ? w / 2 : entity.align === 'right' ? 0 : w;
      const minY = -Math.max(0, lines.length - 1) * lineStep - entity.height * 0.25;
      const maxY = entity.height * 1.05;
      const cx = Math.max(minX, Math.min(local.x, maxX));
      const cy = Math.max(minY, Math.min(local.y, maxY));
      return dist(local, { x: cx, y: cy });
    }
    case 'attdef': {
      const local = rotatePoint(sub(p, entity.position), { x: 0, y: 0 }, -degToRad(entity.rotation));
      const label = entity.tag || entity.defaultValue || 'TAG';
      const w = Math.max(2, label.length) * entity.height * 0.7;
      const cx = Math.max(0, Math.min(local.x, w));
      const cy = Math.max(-entity.height * 0.2, Math.min(local.y, entity.height * 1.15));
      return dist(local, { x: cx, y: cy });
    }
    case 'blockref': {
      const def = blocks?.[entity.blockName];
      if (!def || def.entities.length === 0 || depth >= 8) return dist(p, entity.position);
      let minD = Infinity;
      for (const child of def.entities) {
        const transformed = transformEntityForBlock(child, entity, def.basePoint);
        minD = Math.min(minD, distanceToEntity(p, transformed, blocks, depth + 1));
      }
      return minD;
    }
    case 'dimension': {
      const geom = getDimensionGeometry(entity);
      let minD = dist(p, geom.textCenter);
      for (const [a, b] of geom.segments) {
        minD = Math.min(minD, closestPointOnSegment(p, a, b).distance);
      }
      return minD;
    }
    case 'leader': {
      const layout = computeLeaderLayout(entity, blocks ? { blocks, mleaderStyles: [], textStyles: [], settings: {} as never } : undefined);
      if (layout.frameBox) {
        const cx = Math.max(layout.frameBox.minX, Math.min(p.x, layout.frameBox.maxX));
        const cy = Math.max(layout.frameBox.minY, Math.min(p.y, layout.frameBox.maxY));
        return dist(p, { x: cx, y: cy });
      }
      return entity.points.length > 0 ? dist(p, entity.points[0]) : Infinity;
    }
    default:
      return Infinity;
  }
}

function measureEntityHit(
  p: Point2D,
  ent: CadEntity,
  toleranceWorld: number,
  blocks?: Record<string, BlockDefinition>
): { d: number; isFillInterior: boolean } {
  if (ent.type === 'hatch') {
    const segs = getEntitySegments(ent);
    let minD = Infinity;
    for (const [a, b] of segs) {
      minD = Math.min(minD, closestPointOnSegment(p, a, b).distance);
    }
    if (minD <= toleranceWorld) {
      return { d: minD, isFillInterior: false };
    }
    if (pointInPolygon(p, ent.boundary)) {
      return { d: 0, isFillInterior: true };
    }
    return { d: minD, isFillInterior: false };
  }
  if (ent.type === 'polyline' && (ent.wipeout || ent.filled) && ent.points.length >= 3) {
    const segs = getEntitySegments(ent);
    let minD = Infinity;
    for (const [a, b] of segs) {
      minD = Math.min(minD, closestPointOnSegment(p, a, b).distance);
    }
    if (minD <= toleranceWorld) {
      return { d: minD, isFillInterior: false };
    }
    if (pointInPolygon(p, ent.points)) {
      return { d: 0, isFillInterior: true };
    }
    return { d: minD, isFillInterior: false };
  }
  return { d: distanceToEntity(p, ent, blocks), isFillInterior: false };
}

export function hitTestEntities(
  p: Point2D,
  entities: CadEntity[],
  toleranceWorld: number,
  blocks?: Record<string, BlockDefinition>
): CadEntity | null {
  let bestDirect: CadEntity | null = null;
  let bestDirectDist = toleranceWorld;
  let bestFill: CadEntity | null = null;

  if (entities.length >= 64) {
    const idx = getCachedSpatialIndex(entities, blocks, getCachedEntityBBox);
    const candidates = idx.queryPoint(p, toleranceWorld, true);
    for (let k = candidates.length - 1; k >= 0; k--) {
      const ent = entities[candidates[k]];
      if (ent.type === 'point' && ent.isDefpoint) continue;
      const { d, isFillInterior } = measureEntityHit(p, ent, toleranceWorld, blocks);
      if (isFillInterior) {
        if (!bestFill) bestFill = ent;
      } else if (d <= bestDirectDist) {
        bestDirectDist = d;
        bestDirect = ent;
      }
    }
    return bestDirect ?? bestFill;
  }

  for (let i = entities.length - 1; i >= 0; i--) {
    const ent = entities[i];
    if (ent.type === 'point' && ent.isDefpoint) continue;
    if (ent.type !== 'xline' && ent.type !== 'ray') {
      const b = getCachedEntityBBox(ent, blocks);
      if (
        b.maxX < p.x - toleranceWorld ||
        b.minX > p.x + toleranceWorld ||
        b.maxY < p.y - toleranceWorld ||
        b.minY > p.y + toleranceWorld
      ) {
        continue;
      }
    }
    const { d, isFillInterior } = measureEntityHit(p, ent, toleranceWorld, blocks);
    if (isFillInterior) {
      if (!bestFill) bestFill = ent;
    } else if (d <= bestDirectDist) {
      bestDirectDist = d;
      bestDirect = ent;
    }
  }
  return bestDirect ?? bestFill;
}

export function hitTestAllEntities(
  p: Point2D,
  entities: CadEntity[],
  toleranceWorld: number,
  blocks?: Record<string, BlockDefinition>
): CadEntity[] {
  const hits: Array<{ ent: CadEntity; d: number; order: number; isFillInterior: boolean }> = [];

  if (entities.length >= 64) {
    const idx = getCachedSpatialIndex(entities, blocks, getCachedEntityBBox);
    const candidates = idx.queryPoint(p, toleranceWorld, true);
    for (let k = 0; k < candidates.length; k++) {
      const order = candidates[k];
      const ent = entities[order];
      if (ent.type === 'point' && ent.isDefpoint) continue;
      const { d, isFillInterior } = measureEntityHit(p, ent, toleranceWorld, blocks);
      if (d <= toleranceWorld) {
        hits.push({ ent, d, order, isFillInterior });
      }
    }
    hits.sort((a, b) => {
      if (a.isFillInterior !== b.isFillInterior) return a.isFillInterior ? 1 : -1;
      return Math.abs(a.d - b.d) > 1e-6 ? a.d - b.d : b.order - a.order;
    });
    return hits.map((h) => h.ent);
  }

  for (let i = entities.length - 1; i >= 0; i--) {
    const ent = entities[i];
    if (ent.type === 'point' && ent.isDefpoint) continue;
    if (ent.type !== 'xline' && ent.type !== 'ray') {
      const b = getCachedEntityBBox(ent, blocks);
      if (
        b.maxX < p.x - toleranceWorld ||
        b.minX > p.x + toleranceWorld ||
        b.maxY < p.y - toleranceWorld ||
        b.minY > p.y + toleranceWorld
      ) {
        continue;
      }
    }
    const { d, isFillInterior } = measureEntityHit(p, ent, toleranceWorld, blocks);
    if (d <= toleranceWorld) {
      hits.push({ ent, d, order: i, isFillInterior });
    }
  }
  hits.sort((a, b) => {
    if (a.isFillInterior !== b.isFillInterior) return a.isFillInterior ? 1 : -1;
    return Math.abs(a.d - b.d) > 1e-6 ? a.d - b.d : b.order - a.order;
  });
  return hits.map((h) => h.ent);
}

export function selectEntitiesInBox(
  entities: CadEntity[],
  box: BBox,
  isCrossing: boolean,
  blocks?: Record<string, BlockDefinition>
): CadEntity[] {
  if (entities.length >= 64) {
    const idx = getCachedSpatialIndex(entities, blocks, getCachedEntityBBox);
    const candidates = idx.queryBBox(box.minX, box.minY, box.maxX, box.maxY, isCrossing);
    const matched: CadEntity[] = [];
    for (let k = 0; k < candidates.length; k++) {
      const ent = entities[candidates[k]];
      if (ent.type === 'point' && ent.isDefpoint) continue;
      if (isCrossing ? entityIntersectsBox(ent, box, blocks) : entityInsideBox(ent, box, blocks)) {
        matched.push(ent);
      }
    }
    return matched;
  }
  return entities.filter(
    (ent) =>
      !(ent.type === 'point' && ent.isDefpoint) &&
      (isCrossing ? entityIntersectsBox(ent, box, blocks) : entityInsideBox(ent, box, blocks))
  );
}

export function boxMatchesBounds(target: BBox, box: BBox, isCrossing: boolean): boolean {
  if (!isCrossing) {
    return (
      target.minX >= box.minX &&
      target.maxX <= box.maxX &&
      target.minY >= box.minY &&
      target.maxY <= box.maxY
    );
  }
  return !(
    target.maxX < box.minX ||
    target.minX > box.maxX ||
    target.maxY < box.minY ||
    target.minY > box.maxY
  );
}

export function entityInsideBox(entity: CadEntity, box: BBox, blocks?: Record<string, BlockDefinition>): boolean {
  if (entity.type === 'xline' || entity.type === 'ray') return false;
  const b = getEntityBBox(entity, blocks);
  return b.minX >= box.minX && b.maxX <= box.maxX && b.minY >= box.minY && b.maxY <= box.maxY;
}

export function entityIntersectsBox(entity: CadEntity, box: BBox, blocks?: Record<string, BlockDefinition>, depth = 0): boolean {
  if (entityInsideBox(entity, box, blocks)) return true;
  const b = getEntityBBox(entity, blocks, depth);
  if (b.maxX < box.minX || b.minX > box.maxX || b.maxY < box.minY || b.minY > box.maxY) {
    return false;
  }
  if (entity.type === 'blockref') {
    const def = blocks?.[entity.blockName];
    if (!def || depth >= 8) return false;
    return def.entities.some((child) =>
      entityIntersectsBox(transformEntityForBlock(child, entity, def.basePoint), box, blocks, depth + 1)
    );
  }
  const boxEdges: Array<[Point2D, Point2D]> = [
    [{ x: box.minX, y: box.minY }, { x: box.maxX, y: box.minY }],
    [{ x: box.maxX, y: box.minY }, { x: box.maxX, y: box.maxY }],
    [{ x: box.maxX, y: box.maxY }, { x: box.minX, y: box.maxY }],
    [{ x: box.minX, y: box.maxY }, { x: box.minX, y: box.minY }],
  ];
  const segs = getEntitySegments(entity);
  if (segs.length > 0) {
    for (const [a, c] of segs) {
      if (
        (a.x >= box.minX && a.x <= box.maxX && a.y >= box.minY && a.y <= box.maxY) ||
        (c.x >= box.minX && c.x <= box.maxX && c.y >= box.minY && c.y <= box.maxY)
      ) {
        return true;
      }
      for (const [ba, bb] of boxEdges) {
        if (segmentIntersection(a, c, ba, bb)) return true;
      }
    }
    return false;
  }
  if (entity.type === 'circle') {
    const cx = Math.max(box.minX, Math.min(entity.center.x, box.maxX));
    const cy = Math.max(box.minY, Math.min(entity.center.y, box.maxY));
    const d = dist(entity.center, { x: cx, y: cy });
    const corners = [
      { x: box.minX, y: box.minY },
      { x: box.maxX, y: box.minY },
      { x: box.maxX, y: box.maxY },
      { x: box.minX, y: box.maxY },
    ];
    const allInside = corners.every((c) => dist(c, entity.center) < entity.radius);
    return d <= entity.radius && !allInside;
  }
  if (entity.type === 'arc') {
    const sweep = arcSweep(entity.startAngle, entity.endAngle);
    const steps = 24;
    let prevPt = polarPoint(entity.center, entity.radius, entity.startAngle);
    for (let i = 1; i <= steps; i++) {
      const pt = polarPoint(entity.center, entity.radius, entity.startAngle + (sweep * i) / steps);
      if (
        (pt.x >= box.minX && pt.x <= box.maxX && pt.y >= box.minY && pt.y <= box.maxY) ||
        (prevPt.x >= box.minX && prevPt.x <= box.maxX && prevPt.y >= box.minY && prevPt.y <= box.maxY)
      ) {
        return true;
      }
      for (const [ba, bb] of boxEdges) {
        if (segmentIntersection(prevPt, pt, ba, bb)) return true;
      }
      prevPt = pt;
    }
    return false;
  }
  if (entity.type === 'ellipse') {
    const pts = getEllipsePoints(entity, 32);
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const c = pts[(i + 1) % pts.length];
      if (a.x >= box.minX && a.x <= box.maxX && a.y >= box.minY && a.y <= box.maxY) return true;
      for (const [ba, bb] of boxEdges) {
        if (segmentIntersection(a, c, ba, bb)) return true;
      }
    }
    return false;
  }
  if (entity.type === 'hatch') {
    for (let i = 0; i < entity.boundary.length; i++) {
      const a = entity.boundary[i];
      const c = entity.boundary[(i + 1) % entity.boundary.length];
      if (a.x >= box.minX && a.x <= box.maxX && a.y >= box.minY && a.y <= box.maxY) return true;
      for (const [ba, bb] of boxEdges) {
        if (segmentIntersection(a, c, ba, bb)) return true;
      }
    }
    const center = { x: (box.minX + box.maxX) / 2, y: (box.minY + box.maxY) / 2 };
    return pointInPolygon(center, entity.boundary);
  }
  if (entity.type === 'dimension') {
    const geom = getDimensionGeometry(entity);
    for (const [a, c] of geom.segments) {
      if (
        (a.x >= box.minX && a.x <= box.maxX && a.y >= box.minY && a.y <= box.maxY) ||
        (c.x >= box.minX && c.x <= box.maxX && c.y >= box.minY && c.y <= box.maxY)
      ) {
        return true;
      }
      for (const [ba, bb] of boxEdges) {
        if (segmentIntersection(a, c, ba, bb)) return true;
      }
    }
    return (
      geom.textCenter.x >= box.minX &&
      geom.textCenter.x <= box.maxX &&
      geom.textCenter.y >= box.minY &&
      geom.textCenter.y <= box.maxY
    );
  }
  if (entity.type === 'xline' || entity.type === 'ray') {
    const pStart =
      entity.type === 'xline'
        ? sub(entity.origin, scaleVec(entity.direction, 1e6))
        : entity.origin;
    const pEnd = add(entity.origin, scaleVec(entity.direction, 1e6));
    if (
      entity.type === 'ray' &&
      entity.origin.x >= box.minX &&
      entity.origin.x <= box.maxX &&
      entity.origin.y >= box.minY &&
      entity.origin.y <= box.maxY
    ) {
      return true;
    }
    return boxEdges.some(([ba, bb]) => Boolean(segmentIntersection(pStart, pEnd, ba, bb)));
  }
  return true;
}

export function entityIntersectsFence(
  entity: CadEntity,
  fencePoints: Point2D[],
  blocks?: Record<string, BlockDefinition>,
  depth = 0
): boolean {
  if (fencePoints.length < 2) return false;
  if (entity.type === 'point' && entity.isDefpoint) return false;

  const fenceEdges: Array<[Point2D, Point2D]> = [];
  let fMinX = Infinity;
  let fMinY = Infinity;
  let fMaxX = -Infinity;
  let fMaxY = -Infinity;
  for (let i = 0; i < fencePoints.length; i++) {
    const pt = fencePoints[i];
    if (pt.x < fMinX) fMinX = pt.x;
    if (pt.y < fMinY) fMinY = pt.y;
    if (pt.x > fMaxX) fMaxX = pt.x;
    if (pt.y > fMaxY) fMaxY = pt.y;
    if (i > 0) fenceEdges.push([fencePoints[i - 1], pt]);
  }

  if (entity.type !== 'xline' && entity.type !== 'ray') {
    const b = getCachedEntityBBox(entity, blocks);
    if (b.maxX < fMinX || b.minX > fMaxX || b.maxY < fMinY || b.minY > fMaxY) {
      return false;
    }
  }

  if (entity.type === 'blockref') {
    const def = blocks?.[entity.blockName];
    if (!def || depth >= 8) return false;
    return def.entities.some((child) =>
      entityIntersectsFence(transformEntityForBlock(child, entity, def.basePoint), fencePoints, blocks, depth + 1)
    );
  }

  const segs = getEntitySegments(entity);
  if (segs.length > 0) {
    for (const [a, c] of segs) {
      for (const [fa, fb] of fenceEdges) {
        if (segmentIntersection(a, c, fa, fb)) return true;
      }
    }
    return false;
  }

  if (entity.type === 'circle') {
    for (const [fa, fb] of fenceEdges) {
      const d = closestPointOnSegment(entity.center, fa, fb).distance;
      const da = dist(entity.center, fa);
      const db = dist(entity.center, fb);
      if (d <= entity.radius && !(da < entity.radius && db < entity.radius)) return true;
    }
    return false;
  }

  if (entity.type === 'arc') {
    const sweep = arcSweep(entity.startAngle, entity.endAngle);
    const steps = 28;
    let prevPt = polarPoint(entity.center, entity.radius, entity.startAngle);
    for (let i = 1; i <= steps; i++) {
      const pt = polarPoint(entity.center, entity.radius, entity.startAngle + (sweep * i) / steps);
      for (const [fa, fb] of fenceEdges) {
        if (segmentIntersection(prevPt, pt, fa, fb)) return true;
      }
      prevPt = pt;
    }
    return false;
  }

  if (entity.type === 'ellipse') {
    const pts = getEllipsePoints(entity, 36);
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const c = pts[(i + 1) % pts.length];
      for (const [fa, fb] of fenceEdges) {
        if (segmentIntersection(a, c, fa, fb)) return true;
      }
    }
    return false;
  }

  if (entity.type === 'hatch') {
    for (let i = 0; i < entity.boundary.length; i++) {
      const a = entity.boundary[i];
      const c = entity.boundary[(i + 1) % entity.boundary.length];
      for (const [fa, fb] of fenceEdges) {
        if (segmentIntersection(a, c, fa, fb)) return true;
      }
    }
    return fencePoints.some((pt) => pointInPolygon(pt, entity.boundary));
  }

  if (entity.type === 'dimension') {
    const geom = getDimensionGeometry(entity);
    for (const [a, c] of geom.segments) {
      for (const [fa, fb] of fenceEdges) {
        if (segmentIntersection(a, c, fa, fb)) return true;
      }
    }
    return false;
  }

  if (entity.type === 'xline' || entity.type === 'ray') {
    const pStart =
      entity.type === 'xline'
        ? sub(entity.origin, scaleVec(entity.direction, 1e6))
        : entity.origin;
    const pEnd = add(entity.origin, scaleVec(entity.direction, 1e6));
    return fenceEdges.some(([fa, fb]) => Boolean(segmentIntersection(pStart, pEnd, fa, fb)));
  }

  const b = getCachedEntityBBox(entity, blocks);
  const boxEdges: Array<[Point2D, Point2D]> = [
    [{ x: b.minX, y: b.minY }, { x: b.maxX, y: b.minY }],
    [{ x: b.maxX, y: b.minY }, { x: b.maxX, y: b.maxY }],
    [{ x: b.maxX, y: b.maxY }, { x: b.minX, y: b.maxY }],
    [{ x: b.minX, y: b.maxY }, { x: b.minX, y: b.minY }],
  ];
  for (const [fa, fb] of fenceEdges) {
    if (
      (fa.x >= b.minX && fa.x <= b.maxX && fa.y >= b.minY && fa.y <= b.maxY) ||
      (fb.x >= b.minX && fb.x <= b.maxX && fb.y >= b.minY && fb.y <= b.maxY)
    ) {
      return true;
    }
    for (const [ba, bb] of boxEdges) {
      if (segmentIntersection(fa, fb, ba, bb)) return true;
    }
  }
  return false;
}

function getEntityPolygonSamplePoints(
  entity: CadEntity,
  blocks?: Record<string, BlockDefinition>,
  depth = 0
): Point2D[] {
  if (entity.type === 'point') return [entity.position];
  if (entity.type === 'circle') {
    const pts: Point2D[] = [];
    for (let i = 0; i < 16; i++) {
      pts.push(polarPoint(entity.center, entity.radius, (i * Math.PI * 2) / 16));
    }
    return pts;
  }
  if (entity.type === 'arc') {
    const sweep = arcSweep(entity.startAngle, entity.endAngle);
    const pts: Point2D[] = [];
    for (let i = 0; i <= 16; i++) {
      pts.push(polarPoint(entity.center, entity.radius, entity.startAngle + (sweep * i) / 16));
    }
    return pts;
  }
  if (entity.type === 'ellipse') {
    return getEllipsePoints(entity, 24);
  }
  if (entity.type === 'blockref') {
    const def = blocks?.[entity.blockName];
    if (!def || def.entities.length === 0 || depth >= 8) return [entity.position];
    const pts: Point2D[] = [];
    for (const child of def.entities) {
      const tr = transformEntityForBlock(child, entity, def.basePoint);
      pts.push(...getEntityPolygonSamplePoints(tr, blocks, depth + 1));
    }
    return pts;
  }
  if (entity.type === 'dimension') {
    const geom = getDimensionGeometry(entity);
    const pts: Point2D[] = [geom.textCenter];
    for (const [a, b] of geom.segments) {
      pts.push(a, b);
    }
    return pts;
  }
  const segs = getEntitySegments(entity);
  if (segs.length > 0) {
    const pts: Point2D[] = [];
    for (const [a, b] of segs) {
      pts.push(a, midpoint(a, b), b);
    }
    return pts;
  }
  const b = getCachedEntityBBox(entity, blocks);
  return [
    { x: b.minX, y: b.minY },
    { x: b.maxX, y: b.minY },
    { x: b.maxX, y: b.maxY },
    { x: b.minX, y: b.maxY },
  ];
}

export function entityInsidePolygon(
  entity: CadEntity,
  polygon: Point2D[],
  blocks?: Record<string, BlockDefinition>,
  depth = 0
): boolean {
  if (polygon.length < 3) return false;
  if (entity.type === 'xline' || entity.type === 'ray') return false;
  if (entity.type === 'point' && entity.isDefpoint) return false;

  const samples = getEntityPolygonSamplePoints(entity, blocks, depth);
  if (samples.length === 0) return false;
  for (const pt of samples) {
    if (!pointInPolygon(pt, polygon)) return false;
  }

  // Ensure no boundary segment crosses out of a concave polygon
  const closedLoop = [...polygon, polygon[0]];
  if (entityIntersectsFence(entity, closedLoop, blocks, depth)) {
    // Only reject edge-based entities if an interior vertex/edge crosses the boundary
    const segs = getEntitySegments(entity);
    if (segs.length > 0) {
      for (const [a, b] of segs) {
        for (let i = 0; i < polygon.length; i++) {
          const pa = polygon[i];
          const pb = polygon[(i + 1) % polygon.length];
          if (segmentIntersection(a, b, pa, pb)) return false;
        }
      }
    } else if (entity.type === 'circle' || entity.type === 'arc' || entity.type === 'ellipse') {
      return false;
    }
  }
  return true;
}

export function entityIntersectsPolygon(
  entity: CadEntity,
  polygon: Point2D[],
  blocks?: Record<string, BlockDefinition>,
  depth = 0
): boolean {
  if (polygon.length < 3) return false;
  if (entity.type === 'point' && entity.isDefpoint) return false;

  const samples = getEntityPolygonSamplePoints(entity, blocks, depth);
  for (const pt of samples) {
    if (pointInPolygon(pt, polygon)) return true;
  }

  const closedLoop = [...polygon, polygon[0]];
  return entityIntersectsFence(entity, closedLoop, blocks, depth);
}

export function selectEntitiesInPolygon(
  entities: CadEntity[],
  polygon: Point2D[],
  isCrossing: boolean,
  blocks?: Record<string, BlockDefinition>
): CadEntity[] {
  if (polygon.length < 3) return [];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const pt of polygon) {
    if (pt.x < minX) minX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y > maxY) maxY = pt.y;
  }

  if (entities.length >= 64) {
    const idx = getCachedSpatialIndex(entities, blocks, getCachedEntityBBox);
    const candidates = idx.queryBBox(minX, minY, maxX, maxY, true);
    const matched: CadEntity[] = [];
    for (let k = 0; k < candidates.length; k++) {
      const ent = entities[candidates[k]];
      if (ent.type === 'point' && ent.isDefpoint) continue;
      if (isCrossing ? entityIntersectsPolygon(ent, polygon, blocks) : entityInsidePolygon(ent, polygon, blocks)) {
        matched.push(ent);
      }
    }
    return matched;
  }

  return entities.filter(
    (ent) =>
      !(ent.type === 'point' && ent.isDefpoint) &&
      (isCrossing ? entityIntersectsPolygon(ent, polygon, blocks) : entityInsidePolygon(ent, polygon, blocks))
  );
}

export interface QuickSelectCriteria {
  entityType: 'ALL' | CadEntity['type'];
  layerId: 'ALL' | string;
  color: 'ALL' | string;
  linetype?: 'ALL' | string;
  excludeLocked?: boolean;
  lockedLayerIds?: ReadonlySet<string>;
}

export function filterEntitiesForQuickSelect(
  entities: CadEntity[],
  criteria: QuickSelectCriteria
): CadEntity[] {
  return entities.filter((ent) => {
    if (ent.type === 'point' && ent.isDefpoint) return false;
    if (criteria.excludeLocked && criteria.lockedLayerIds?.has(ent.layerId)) return false;
    if (criteria.entityType !== 'ALL' && ent.type !== criteria.entityType) return false;
    if (criteria.layerId !== 'ALL' && ent.layerId !== criteria.layerId) return false;
    if (criteria.color !== 'ALL' && ent.color.toUpperCase() !== criteria.color.toUpperCase()) return false;
    if (criteria.linetype && criteria.linetype !== 'ALL' && ent.linetype.toUpperCase() !== criteria.linetype.toUpperCase()) {
      return false;
    }
    return true;
  });
}

export function applySelectionMode(
  currentIds: ReadonlySet<string>,
  matchedIds: readonly string[],
  mode: 'replace' | 'add' | 'remove'
): Set<string> {
  if (mode === 'replace') return new Set(matchedIds);
  const next = new Set(currentIds);
  if (mode === 'add') {
    for (const id of matchedIds) next.add(id);
  } else {
    for (const id of matchedIds) next.delete(id);
  }
  return next;
}

export function getEntityGrips(entity: CadEntity): Point2D[] {
  switch (entity.type) {
    case 'line':
      return [entity.p1, midpoint(entity.p1, entity.p2), entity.p2];
    case 'polyline':
    case 'mline':
      return [...entity.points];
    case 'xline':
    case 'ray':
      return [entity.origin, add(entity.origin, scaleVec(entity.direction, 50))];
    case 'circle':
      return [
        entity.center,
        { x: entity.center.x + entity.radius, y: entity.center.y },
        { x: entity.center.x - entity.radius, y: entity.center.y },
        { x: entity.center.x, y: entity.center.y + entity.radius },
        { x: entity.center.x, y: entity.center.y - entity.radius },
      ];
    case 'arc': {
      const midA = normalizeAngle(entity.startAngle + arcSweep(entity.startAngle, entity.endAngle) / 2);
      return [
        entity.center,
        polarPoint(entity.center, entity.radius, entity.startAngle),
        polarPoint(entity.center, entity.radius, midA),
        polarPoint(entity.center, entity.radius, entity.endAngle),
      ];
    }
    case 'ellipse':
      return [
        entity.center,
        add(entity.center, rotatePoint({ x: entity.rx, y: 0 }, { x: 0, y: 0 }, entity.rotation)),
        add(entity.center, rotatePoint({ x: 0, y: entity.ry }, { x: 0, y: 0 }, entity.rotation)),
      ];
    case 'rect':
      return getRectVertices(entity);
    case 'polygon':
      return [entity.center, ...getPolygonVertices(entity)];
    case 'spline':
      return [...entity.controlPoints];
    case 'point':
    case 'text':
    case 'mtext':
    case 'attdef':
    case 'blockref':
      return [entity.position];
    case 'hatch':
      return [...entity.boundary];
    case 'dimension':
      return [entity.p1, entity.p2, entity.textPos, ...(entity.p3 ? [entity.p3] : [])];
    case 'leader':
      return [...entity.points, ...(entity.branches ? entity.branches.flat() : [])];
    case 'table':
      return getTableGridAndTextGeometry(entity).corners;
  }
}

export function updateEntityGrip(entity: CadEntity, gripIndex: number, newPos: Point2D): CadEntity {
  switch (entity.type) {
    case 'line': {
      if (gripIndex === 0) return { ...entity, p1: newPos };
      if (gripIndex === 2) return { ...entity, p2: newPos };
      const mid = midpoint(entity.p1, entity.p2);
      const delta = sub(newPos, mid);
      return { ...entity, p1: add(entity.p1, delta), p2: add(entity.p2, delta) };
    }
    case 'polyline':
    case 'mline': {
      const pts = entity.points.map((pt, i) => (i === gripIndex ? newPos : pt));
      return { ...entity, points: pts };
    }
    case 'circle': {
      if (gripIndex === 0) return { ...entity, center: newPos };
      return { ...entity, radius: Math.max(0.1, dist(entity.center, newPos)) };
    }
    case 'arc': {
      if (gripIndex === 0) return { ...entity, center: newPos };
      if (gripIndex === 1) {
        return {
          ...entity,
          startAngle: Math.atan2(newPos.y - entity.center.y, newPos.x - entity.center.x),
        };
      }
      if (gripIndex === 3) {
        return {
          ...entity,
          endAngle: Math.atan2(newPos.y - entity.center.y, newPos.x - entity.center.x),
        };
      }
      return { ...entity, radius: Math.max(0.1, dist(entity.center, newPos)) };
    }
    case 'rect': {
      const rot = entity.rotation ?? 0;
      if (Math.abs(rot) > 1e-6) {
        const verts = getRectVertices(entity);
        const oppIdx = (gripIndex + 2) % 4;
        const oppWorld = verts[oppIdx];
        const centerWorld = midpoint(newPos, oppWorld);
        const halfLocal = rotatePoint(sub(newPos, centerWorld), { x: 0, y: 0 }, -rot);
        const hw = Math.max(0.05, Math.abs(halfLocal.x));
        const hh = Math.max(0.05, Math.abs(halfLocal.y));
        return {
          ...entity,
          p1: { x: centerWorld.x - hw, y: centerWorld.y - hh },
          p2: { x: centerWorld.x + hw, y: centerWorld.y + hh },
        };
      }
      const minX = Math.min(entity.p1.x, entity.p2.x);
      const maxX = Math.max(entity.p1.x, entity.p2.x);
      const minY = Math.min(entity.p1.y, entity.p2.y);
      const maxY = Math.max(entity.p1.y, entity.p2.y);
      if (gripIndex === 0) return { ...entity, p1: newPos, p2: { x: maxX, y: maxY } };
      if (gripIndex === 2) return { ...entity, p1: { x: minX, y: minY }, p2: newPos };
      if (gripIndex === 1) return { ...entity, p1: { x: minX, y: newPos.y }, p2: { x: newPos.x, y: maxY } };
      return { ...entity, p1: { x: newPos.x, y: minY }, p2: { x: maxX, y: newPos.y } };
    }
    case 'xline':
    case 'ray': {
      if (gripIndex === 0) return { ...entity, origin: newPos };
      const d = dist(entity.origin, newPos);
      if (d < 1e-4) return entity;
      return { ...entity, direction: normalize(sub(newPos, entity.origin)) };
    }
    case 'ellipse': {
      if (gripIndex === 0) return { ...entity, center: newPos };
      if (gripIndex === 1) {
        const d = Math.max(0.1, dist(entity.center, newPos));
        const rot = Math.atan2(newPos.y - entity.center.y, newPos.x - entity.center.x);
        return { ...entity, rx: d, rotation: rot };
      }
      return { ...entity, ry: Math.max(0.1, dist(entity.center, newPos)) };
    }
    case 'polygon': {
      if (gripIndex === 0) return { ...entity, center: newPos };
      const r = Math.max(0.1, dist(entity.center, newPos));
      const ang = Math.atan2(newPos.y - entity.center.y, newPos.x - entity.center.x);
      const step = (Math.PI * 2) / Math.max(3, entity.sides);
      const baseOffset = entity.inscribed ? 0 : step / 2;
      const vertIdx = gripIndex - 1;
      return { ...entity, radius: r, rotation: ang - vertIdx * step - baseOffset };
    }
    case 'hatch':
      return { ...entity, boundary: entity.boundary.map((p, i) => (i === gripIndex ? newPos : p)) };
    case 'spline': {
      return { ...entity, controlPoints: entity.controlPoints.map((p, i) => (i === gripIndex ? newPos : p)) };
    }
    case 'point':
    case 'text':
    case 'mtext':
    case 'attdef':
    case 'blockref':
      return { ...entity, position: newPos };
    case 'dimension': {
      if (gripIndex === 0) return { ...entity, p1: newPos };
      if (gripIndex === 1) return { ...entity, p2: newPos };
      if (gripIndex === 2) return { ...entity, textPos: newPos };
      if (gripIndex === 3 && entity.p3) return { ...entity, p3: newPos };
      return entity;
    }
    case 'leader': {
      if (gripIndex < entity.points.length) {
        const oldPt = entity.points[gripIndex];
        const delta = sub(newPos, oldPt);
        const isLandingOrElbow = gripIndex >= Math.max(1, entity.points.length - 2);
        const nextPoints = entity.points.map((p, i) => (i === gripIndex ? newPos : p));
        const nextBranches =
          isLandingOrElbow && entity.branches
            ? entity.branches.map((br) =>
                br.map((bp, bi) =>
                  bi > 0 && dist(bp, oldPt) <= 1e-2 ? add(bp, delta) : bp
                )
              )
            : entity.branches;
        return {
          ...entity,
          points: nextPoints,
          ...(nextBranches ? { branches: nextBranches } : {}),
        };
      }
      let offset = entity.points.length;
      if (entity.branches) {
        const nextBranches = entity.branches.map((br) => {
          if (gripIndex >= offset && gripIndex < offset + br.length) {
            const localIdx = gripIndex - offset;
            offset += br.length;
            return br.map((p, i) => (i === localIdx ? newPos : p));
          }
          offset += br.length;
          return br;
        });
        return { ...entity, branches: nextBranches };
      }
      return entity;
    }
    case 'table':
      return gripIndex === 0 ? { ...entity, position: newPos } : entity;
    default:
      return entity;
  }
}

export function translateEntity<T extends CadEntity>(entity: T, delta: Point2D): T {
  const mv = (p: Point2D) => add(p, delta);
  switch (entity.type) {
    case 'line':
      return { ...entity, p1: mv(entity.p1), p2: mv(entity.p2) };
    case 'polyline':
    case 'mline':
      return { ...entity, points: entity.points.map(mv) };
    case 'leader':
      return {
        ...entity,
        points: entity.points.map(mv),
        ...(entity.branches ? { branches: entity.branches.map((br) => br.map(mv)) } : {}),
      };
    case 'xline':
    case 'ray':
      return { ...entity, origin: mv(entity.origin) };
    case 'circle':
    case 'arc':
    case 'ellipse':
    case 'polygon':
      return { ...entity, center: mv(entity.center) };
    case 'rect':
      return { ...entity, p1: mv(entity.p1), p2: mv(entity.p2) };
    case 'spline':
      return { ...entity, controlPoints: entity.controlPoints.map(mv) };
    case 'point':
    case 'text':
    case 'mtext':
    case 'attdef':
    case 'blockref':
      return { ...entity, position: mv(entity.position) };
    case 'hatch':
      return {
        ...entity,
        boundary: entity.boundary.map(mv),
        ...(entity.origin ? { origin: mv(entity.origin) } : {}),
        ...(entity.holes ? { holes: entity.holes.map((h) => h.map(mv)) } : {}),
        ...(entity.definitionLines
          ? {
              definitionLines: entity.definitionLines.map((dl) => ({
                ...dl,
                base: mv(dl.base),
              })),
            }
          : {}),
      };
    case 'dimension':
      return {
        ...entity,
        p1: mv(entity.p1),
        p2: mv(entity.p2),
        textPos: mv(entity.textPos),
        p3: entity.p3 ? mv(entity.p3) : undefined,
      };
    case 'table':
      return { ...entity, position: mv(entity.position) };
  }
}

export function rotateEntity<T extends CadEntity>(entity: T, base: Point2D, angleRad: number): T {
  const rot = (p: Point2D) => rotatePoint(p, base, angleRad);
  const angleDeg = radToDeg(angleRad);
  switch (entity.type) {
    case 'line':
      return { ...entity, p1: rot(entity.p1), p2: rot(entity.p2) };
    case 'polyline':
    case 'mline':
      return { ...entity, points: entity.points.map(rot) };
    case 'leader':
      return {
        ...entity,
        points: entity.points.map(rot),
        ...(entity.branches ? { branches: entity.branches.map((br) => br.map(rot)) } : {}),
      };
    case 'xline':
    case 'ray':
      return {
        ...entity,
        origin: rot(entity.origin),
        direction: rotatePoint(entity.direction, { x: 0, y: 0 }, angleRad),
      };
    case 'circle':
      return { ...entity, center: rot(entity.center) };
    case 'arc':
      return {
        ...entity,
        center: rot(entity.center),
        startAngle: normalizeAngle(entity.startAngle + angleRad),
        endAngle: normalizeAngle(entity.endAngle + angleRad),
      };
    case 'ellipse':
      return { ...entity, center: rot(entity.center), rotation: entity.rotation + angleRad };
    case 'rect': {
      const c = midpoint(entity.p1, entity.p2);
      const nc = rot(c);
      const diff = sub(nc, c);
      return {
        ...entity,
        p1: add(entity.p1, diff),
        p2: add(entity.p2, diff),
        rotation: (entity.rotation ?? 0) + angleRad,
      };
    }
    case 'polygon':
      return { ...entity, center: rot(entity.center), rotation: entity.rotation + angleRad };
    case 'spline':
      return { ...entity, controlPoints: entity.controlPoints.map(rot) };
    case 'point':
      return { ...entity, position: rot(entity.position) };
    case 'text':
    case 'mtext':
    case 'attdef':
    case 'blockref':
      return { ...entity, position: rot(entity.position), rotation: entity.rotation + angleDeg };
    case 'hatch':
      return {
        ...entity,
        boundary: entity.boundary.map(rot),
        ...(entity.origin ? { origin: rot(entity.origin) } : {}),
        ...(entity.holes ? { holes: entity.holes.map((h) => h.map(rot)) } : {}),
        angle: entity.angle + angleDeg,
        ...(entity.definitionLines
          ? {
              definitionLines: entity.definitionLines.map((dl) => ({
                ...dl,
                angle: dl.angle + angleRad,
                base: rot(dl.base),
                offset: rotatePoint(dl.offset, { x: 0, y: 0 }, angleRad),
              })),
            }
          : {}),
      };
    case 'dimension':
      return {
        ...entity,
        p1: rot(entity.p1),
        p2: rot(entity.p2),
        textPos: rot(entity.textPos),
        p3: entity.p3 ? rot(entity.p3) : undefined,
      };
    case 'table':
      return { ...entity, position: rot(entity.position), rotation: (entity.rotation || 0) + angleDeg };
  }
}

export function scaleEntity<T extends CadEntity>(entity: T, base: Point2D, factor: number): T {
  const f = Math.max(1e-12, factor);
  const sc = (p: Point2D) => scalePoint(p, base, f);
  switch (entity.type) {
    case 'line':
      return { ...entity, p1: sc(entity.p1), p2: sc(entity.p2) };
    case 'polyline':
      return { ...entity, points: entity.points.map(sc) };
    case 'leader':
      return {
        ...entity,
        points: entity.points.map(sc),
        ...(entity.branches ? { branches: entity.branches.map((br) => br.map(sc)) } : {}),
        textHeight: entity.textHeight * f,
      };
    case 'mline':
      return { ...entity, points: entity.points.map(sc), offset: entity.offset * f };
    case 'xline':
    case 'ray':
      return { ...entity, origin: sc(entity.origin) };
    case 'circle':
    case 'arc':
    case 'polygon':
      return { ...entity, center: sc(entity.center), radius: entity.radius * f };
    case 'ellipse':
      return { ...entity, center: sc(entity.center), rx: entity.rx * f, ry: entity.ry * f };
    case 'rect':
      return { ...entity, p1: sc(entity.p1), p2: sc(entity.p2) };
    case 'spline':
      return { ...entity, controlPoints: entity.controlPoints.map(sc) };
    case 'point':
      return { ...entity, position: sc(entity.position) };
    case 'text':
    case 'attdef':
      return { ...entity, position: sc(entity.position), height: entity.height * f };
    case 'mtext':
      return { ...entity, position: sc(entity.position), height: entity.height * f, width: entity.width * f };
    case 'blockref':
      return { ...entity, position: sc(entity.position), scaleX: entity.scaleX * f, scaleY: entity.scaleY * f };
    case 'hatch':
      return {
        ...entity,
        boundary: entity.boundary.map(sc),
        ...(entity.origin ? { origin: sc(entity.origin) } : {}),
        holes: entity.holes ? entity.holes.map((h) => h.map(sc)) : undefined,
        scale: entity.scale * f,
        ...(entity.definitionLines
          ? {
              definitionLines: entity.definitionLines.map((dl) => ({
                ...dl,
                base: sc(dl.base),
                offset: { x: dl.offset.x * f, y: dl.offset.y * f },
                dashLengths: dl.dashLengths.map((d) => d * f),
              })),
            }
          : {}),
      };
    case 'dimension':
      return {
        ...entity,
        p1: sc(entity.p1),
        p2: sc(entity.p2),
        textPos: sc(entity.textPos),
        p3: entity.p3 ? sc(entity.p3) : undefined,
      };
    case 'table':
      return {
        ...entity,
        position: sc(entity.position),
        colWidths: entity.colWidths.map((w) => w * f),
        rowHeights: entity.rowHeights.map((h) => h * f),
        textHeight: entity.textHeight * f,
      };
  }
}

export function mirrorEntity<T extends CadEntity>(entity: T, m1: Point2D, m2: Point2D): T {
  const mr = (p: Point2D) => mirrorPoint(p, m1, m2);
  const lineAngle = Math.atan2(m2.y - m1.y, m2.x - m1.x);
  switch (entity.type) {
    case 'line':
      return { ...entity, p1: mr(entity.p1), p2: mr(entity.p2) };
    case 'polyline':
    case 'mline':
      return { ...entity, points: entity.points.map(mr) };
    case 'leader':
      return {
        ...entity,
        points: entity.points.map(mr),
        ...(entity.branches ? { branches: entity.branches.map((br) => br.map(mr)) } : {}),
      };
    case 'xline':
    case 'ray': {
      const tip = add(entity.origin, entity.direction);
      const newOrigin = mr(entity.origin);
      const newTip = mr(tip);
      return { ...entity, origin: newOrigin, direction: normalize(sub(newTip, newOrigin)) };
    }
    case 'circle':
      return { ...entity, center: mr(entity.center) };
    case 'arc': {
      const sPt = mr(polarPoint(entity.center, entity.radius, entity.startAngle));
      const ePt = mr(polarPoint(entity.center, entity.radius, entity.endAngle));
      const nc = mr(entity.center);
      // Mirroring reverses orientation so swap start and end to preserve swept arc
      return {
        ...entity,
        center: nc,
        startAngle: Math.atan2(ePt.y - nc.y, ePt.x - nc.x),
        endAngle: Math.atan2(sPt.y - nc.y, sPt.x - nc.x),
      };
    }
    case 'ellipse':
      return { ...entity, center: mr(entity.center), rotation: 2 * lineAngle - entity.rotation };
    case 'rect': {
      const w = Math.abs(entity.p2.x - entity.p1.x);
      const h = Math.abs(entity.p2.y - entity.p1.y);
      const nc = mr(midpoint(entity.p1, entity.p2));
      return {
        ...entity,
        p1: { x: nc.x - w / 2, y: nc.y - h / 2 },
        p2: { x: nc.x + w / 2, y: nc.y + h / 2 },
        rotation: entity.rotation ? 2 * lineAngle - entity.rotation : 0,
      };
    }
    case 'polygon':
      return { ...entity, center: mr(entity.center), rotation: 2 * lineAngle - entity.rotation };
    case 'spline':
      return { ...entity, controlPoints: entity.controlPoints.map(mr) };
    case 'point':
    case 'text':
    case 'mtext':
    case 'attdef':
      return { ...entity, position: mr(entity.position) };
    case 'blockref':
      return {
        ...entity,
        position: mr(entity.position),
        scaleY: -entity.scaleY,
        rotation: 2 * radToDeg(lineAngle) - entity.rotation,
      };
    case 'hatch': {
      const mAxis = { x: m2.x - m1.x, y: m2.y - m1.y };
      return {
        ...entity,
        boundary: entity.boundary.map(mr),
        ...(entity.holes ? { holes: entity.holes.map((h) => h.map(mr)) } : {}),
        ...(entity.definitionLines
          ? {
              definitionLines: entity.definitionLines.map((dl) => ({
                ...dl,
                angle: 2 * lineAngle - dl.angle,
                base: mr(dl.base),
                offset: mirrorPoint(dl.offset, { x: 0, y: 0 }, mAxis),
              })),
            }
          : {}),
      };
    }
    case 'dimension':
      return {
        ...entity,
        p1: mr(entity.p1),
        p2: mr(entity.p2),
        textPos: mr(entity.textPos),
        p3: entity.p3 ? mr(entity.p3) : undefined,
      };
    case 'table':
      return { ...entity, position: mr(entity.position) };
  }
}

export function stretchEntity(entity: CadEntity, box: BBox, delta: Point2D): CadEntity {
  const inBox = (p: Point2D) =>
    p.x >= box.minX && p.x <= box.maxX && p.y >= box.minY && p.y <= box.maxY;
  const st = (p: Point2D) => (inBox(p) ? add(p, delta) : p);
  switch (entity.type) {
    case 'line':
      return { ...entity, p1: st(entity.p1), p2: st(entity.p2) };
    case 'polyline':
    case 'mline':
      return { ...entity, points: entity.points.map(st) };
    case 'leader':
      return {
        ...entity,
        points: entity.points.map(st),
        ...(entity.branches ? { branches: entity.branches.map((br) => br.map(st)) } : {}),
      };
    case 'rect': {
      const verts = getRectVertices(entity);
      const insideFlags = verts.map(inBox);
      if (insideFlags.every(Boolean)) {
        return translateEntity(entity, delta);
      }
      if (!insideFlags.some(Boolean)) {
        return entity;
      }
      // If unrotated & cleanly stretches one full side (2 corners) or corner, keep as rect when orthogonal
      if (!entity.rotation || Math.abs(entity.rotation) < 1e-6) {
        const minX = Math.min(entity.p1.x, entity.p2.x);
        const maxX = Math.max(entity.p1.x, entity.p2.x);
        const minY = Math.min(entity.p1.y, entity.p2.y);
        const maxY = Math.max(entity.p1.y, entity.p2.y);
        // verts = [minX/minY, maxX/minY, maxX/maxY, minX/maxY]
        const [bl, br, tr, tl] = insideFlags;
        if ((bl && tl && !br && !tr) || (br && tr && !bl && !tl) || (bl && br && !tl && !tr) || (tl && tr && !bl && !br)) {
          return {
            ...entity,
            p1: { x: bl || tl ? minX + delta.x : minX, y: bl || br ? minY + delta.y : minY },
            p2: { x: br || tr ? maxX + delta.x : maxX, y: tl || tr ? maxY + delta.y : maxY },
          };
        }
      }
      // Single-corner or rotated partial stretch: convert cleanly to closed polyline
      return {
        id: entity.id,
        type: 'polyline',
        layerId: entity.layerId,
        color: entity.color,
        linetype: entity.linetype,
        lineweight: entity.lineweight,
        transparency: entity.transparency,
        points: verts.map(st),
        closed: true,
      };
    }
    case 'spline':
      return { ...entity, controlPoints: entity.controlPoints.map(st) };
    case 'hatch':
      return {
        ...entity,
        boundary: entity.boundary.map(st),
        ...(entity.holes ? { holes: entity.holes.map((h) => h.map(st)) } : {}),
      };
    case 'dimension':
      return {
        ...entity,
        p1: st(entity.p1),
        p2: st(entity.p2),
        textPos: st(entity.textPos),
        p3: entity.p3 ? st(entity.p3) : undefined,
      };
    case 'arc': {
      const pStart = polarPoint(entity.center, entity.radius, entity.startAngle);
      const pEnd = polarPoint(entity.center, entity.radius, entity.endAngle);
      const cIn = inBox(entity.center);
      const sIn = inBox(pStart);
      const eIn = inBox(pEnd);
      if (cIn && sIn && eIn) return translateEntity(entity, delta);
      if (cIn && !sIn && !eIn) return translateEntity(entity, delta);
      let startAngle = entity.startAngle;
      let endAngle = entity.endAngle;
      if (sIn) {
        const ns = add(pStart, delta);
        startAngle = Math.atan2(ns.y - entity.center.y, ns.x - entity.center.x);
      }
      if (eIn) {
        const ne = add(pEnd, delta);
        endAngle = Math.atan2(ne.y - entity.center.y, ne.x - entity.center.x);
      }
      return { ...entity, startAngle, endAngle };
    }
    case 'circle':
    case 'ellipse':
      return inBox(entity.center) ? translateEntity(entity, delta) : entity;
    case 'polygon': {
      const verts = getPolygonVertices(entity);
      const insideFlags = verts.map(inBox);
      if (insideFlags.every(Boolean)) {
        return translateEntity(entity, delta);
      }
      if (!insideFlags.some(Boolean)) {
        return entity;
      }
      return {
        id: entity.id,
        type: 'polyline',
        layerId: entity.layerId,
        color: entity.color,
        linetype: entity.linetype,
        lineweight: entity.lineweight,
        transparency: entity.transparency,
        points: verts.map(st),
        closed: true,
      };
    }
    case 'point':
    case 'text':
    case 'mtext':
    case 'attdef':
    case 'blockref':
      return inBox(entity.position) ? translateEntity(entity, delta) : entity;
    case 'ray':
    case 'xline':
      return inBox(entity.origin) ? translateEntity(entity, delta) : entity;
    case 'table':
      return inBox(entity.position) ? translateEntity(entity, delta) : entity;
  }
}

export function offsetPolylinePoints(
  points: Point2D[],
  closed: boolean,
  distance: number,
  sidePoint: Point2D
): Point2D[] | null {
  if (points.length < 2 || distance <= 0) return null;
  // Deduplicate adjacent nearly-coincident points
  const clean: Point2D[] = [points[0]];
  for (let i = 1; i < points.length; i++) {
    if (dist(points[i], clean[clean.length - 1]) > 1e-4) {
      clean.push(points[i]);
    }
  }
  if (closed && clean.length > 2 && dist(clean[clean.length - 1], clean[0]) <= 1e-4) {
    clean.pop();
  }
  if (clean.length < 2) return null;

  // Determine signed offset direction relative to sidePoint
  let side = 1;
  if (closed && clean.length >= 3) {
    // Check signed polygon winding area (CCW > 0 => inward normal is left perp; CW < 0 => outward is left perp)
    let signedArea = 0;
    for (let i = 0; i < clean.length; i++) {
      const a = clean[i];
      const b = clean[(i + 1) % clean.length];
      signedArea += a.x * b.y - b.x * a.y;
    }
    const inside = pointInPolygon(sidePoint, clean);
    const ccw = signedArea >= 0;
    // Left normal points INWARD when CCW, OUTWARD when CW
    side = inside ? (ccw ? 1 : -1) : ccw ? -1 : 1;
  } else {
    // Open polyline: find nearest segment to sidePoint so pick determines consistent offset side
    let bestD = Infinity;
    let bestSide = 1;
    for (let i = 0; i < clean.length - 1; i++) {
      const cp = closestPointOnSegment(sidePoint, clean[i], clean[i + 1]);
      if (cp.distance < bestD) {
        bestD = cp.distance;
        const n = perp(normalize(sub(clean[i + 1], clean[i])));
        bestSide = dot(sub(sidePoint, clean[i]), n) >= 0 ? 1 : -1;
      }
    }
    side = bestSide;
  }

  const segCount = closed ? clean.length : clean.length - 1;
  const offsetLines: Array<{ a: Point2D; b: Point2D; dir: Point2D; n: Point2D }> = [];
  for (let i = 0; i < segCount; i++) {
    const pA = clean[i];
    const pB = clean[(i + 1) % clean.length];
    const dir = normalize(sub(pB, pA));
    const n = perp(dir);
    const shift = scaleVec(n, distance * side);
    offsetLines.push({ a: add(pA, shift), b: add(pB, shift), dir, n });
  }

  const out: Point2D[] = [];
  if (closed) {
    for (let i = 0; i < segCount; i++) {
      const prev = offsetLines[(i - 1 + segCount) % segCount];
      const curr = offsetLines[i];
      const inter = lineLineIntersection(prev.a, prev.b, curr.a, curr.b);
      if (inter && dist(inter.point, clean[i]) < distance * 6) {
        out.push(inter.point);
      } else {
        out.push(prev.b, curr.a);
      }
    }
  } else {
    out.push(offsetLines[0].a);
    for (let i = 0; i < offsetLines.length - 1; i++) {
      const prev = offsetLines[i];
      const curr = offsetLines[i + 1];
      const inter = lineLineIntersection(prev.a, prev.b, curr.a, curr.b);
      if (inter && dist(inter.point, clean[i + 1]) < distance * 6) {
        out.push(inter.point);
      } else {
        out.push(prev.b, curr.a);
      }
    }
    out.push(offsetLines[offsetLines.length - 1].b);
  }
  const deduped: Point2D[] = [];
  for (const pt of out) {
    if (deduped.length === 0 || dist(pt, deduped[deduped.length - 1]) > 1e-4) {
      deduped.push(pt);
    }
  }
  if (closed && deduped.length > 2 && dist(deduped[deduped.length - 1], deduped[0]) <= 1e-4) {
    deduped.pop();
  }
  return deduped.length >= 2 ? deduped : out;
}

export function computeThroughOffsetDistance(entity: CadEntity, throughPt: Point2D): number | null {
  switch (entity.type) {
    case 'line': {
      const len = dist(entity.p1, entity.p2);
      if (len < 1e-5) return null;
      const d = dist(throughPt, closestPointOnInfiniteLine(throughPt, entity.p1, normalize(sub(entity.p2, entity.p1))).point);
      return d > 1e-3 ? d : null;
    }
    case 'xline':
    case 'ray': {
      const d = dist(throughPt, closestPointOnInfiniteLine(throughPt, entity.origin, entity.direction).point);
      return d > 1e-3 ? d : null;
    }
    case 'circle':
    case 'arc': {
      const d = Math.abs(dist(throughPt, entity.center) - entity.radius);
      return d > 1e-3 ? d : null;
    }
    case 'ellipse': {
      const pts = getEllipsePoints(entity, 72);
      let best = Infinity;
      for (let i = 0; i < pts.length; i++) {
        const d = closestPointOnSegment(throughPt, pts[i], pts[(i + 1) % pts.length]).distance;
        if (d < best) best = d;
      }
      return best > 1e-3 && Number.isFinite(best) ? best : null;
    }
    case 'rect': {
      const center = midpoint(entity.p1, entity.p2);
      const rot = entity.rotation ?? 0;
      const localSide = rot
        ? add(center, rotatePoint(sub(throughPt, center), { x: 0, y: 0 }, -rot))
        : throughPt;
      const minX = Math.min(entity.p1.x, entity.p2.x);
      const maxX = Math.max(entity.p1.x, entity.p2.x);
      const minY = Math.min(entity.p1.y, entity.p2.y);
      const maxY = Math.max(entity.p1.y, entity.p2.y);
      const dx = Math.min(Math.abs(localSide.x - minX), Math.abs(maxX - localSide.x));
      const dy = Math.min(Math.abs(localSide.y - minY), Math.abs(maxY - localSide.y));
      const inside = localSide.x > minX && localSide.x < maxX && localSide.y > minY && localSide.y < maxY;
      if (inside) {
        const d = Math.min(dx, dy);
        return d > 1e-3 ? d : null;
      }
      let best = Infinity;
      for (const [a, b] of getEntitySegments(entity)) {
        const d = closestPointOnSegment(throughPt, a, b).distance;
        if (d < best) best = d;
      }
      return best > 1e-3 && Number.isFinite(best) ? best : null;
    }
    case 'polygon': {
      const apothem = entity.inscribed
        ? entity.radius * Math.cos(Math.PI / Math.max(3, Math.round(entity.sides)))
        : entity.radius;
      void apothem;
      const d = Math.abs(dist(throughPt, entity.center) - entity.radius);
      return d > 1e-3 ? d : null;
    }
    case 'polyline':
    case 'mline':
    case 'spline': {
      const segs = getEntitySegments(entity);
      let best = Infinity;
      for (const [a, b] of segs) {
        const d = closestPointOnSegment(throughPt, a, b).distance;
        if (d < best) best = d;
      }
      return best > 1e-3 && Number.isFinite(best) ? best : null;
    }
    default:
      return null;
  }
}

export function offsetEntity(entity: CadEntity, distance: number, sidePoint: Point2D): CadEntity | null {
  if (distance <= 0) return null;
  switch (entity.type) {
    case 'line': {
      const dir = normalize(sub(entity.p2, entity.p1));
      const n = perp(dir);
      const side = dot(sub(sidePoint, entity.p1), n) >= 0 ? 1 : -1;
      const delta = scaleVec(n, distance * side);
      return { ...entity, id: createId('line'), p1: add(entity.p1, delta), p2: add(entity.p2, delta) };
    }
    case 'xline':
    case 'ray': {
      const n = perp(entity.direction);
      const side = dot(sub(sidePoint, entity.origin), n) >= 0 ? 1 : -1;
      const delta = scaleVec(n, distance * side);
      return { ...entity, id: createId(entity.type), origin: add(entity.origin, delta) };
    }
    case 'circle': {
      const outside = dist(sidePoint, entity.center) >= entity.radius;
      const newR = outside ? entity.radius + distance : entity.radius - distance;
      if (newR <= 0.05) return null;
      return { ...entity, id: createId('circle'), radius: newR };
    }
    case 'arc': {
      const outside = dist(sidePoint, entity.center) >= entity.radius;
      const newR = outside ? entity.radius + distance : entity.radius - distance;
      if (newR <= 0.05) return null;
      return { ...entity, id: createId('arc'), radius: newR };
    }
    case 'ellipse': {
      const local = rotatePoint(sub(sidePoint, entity.center), { x: 0, y: 0 }, -entity.rotation);
      const normDist = (local.x / Math.max(1e-6, entity.rx)) ** 2 + (local.y / Math.max(1e-6, entity.ry)) ** 2;
      const outside = normDist >= 1;
      const d = outside ? distance : -distance;
      const rx = entity.rx + d;
      const ry = entity.ry + d;
      if (rx <= 0.05 || ry <= 0.05) return null;
      return { ...entity, id: createId('ellipse'), rx, ry };
    }
    case 'rect': {
      const center = midpoint(entity.p1, entity.p2);
      const rot = entity.rotation ?? 0;
      const localSide = rot
        ? add(center, rotatePoint(sub(sidePoint, center), { x: 0, y: 0 }, -rot))
        : sidePoint;
      const minX = Math.min(entity.p1.x, entity.p2.x);
      const maxX = Math.max(entity.p1.x, entity.p2.x);
      const minY = Math.min(entity.p1.y, entity.p2.y);
      const maxY = Math.max(entity.p1.y, entity.p2.y);
      const inside = localSide.x > minX && localSide.x < maxX && localSide.y > minY && localSide.y < maxY;
      const d = inside ? -distance : distance;
      if (maxX - minX + 2 * d <= 0.1 || maxY - minY + 2 * d <= 0.1) return null;
      return {
        ...entity,
        id: createId('rect'),
        p1: { x: minX - d, y: minY - d },
        p2: { x: maxX + d, y: maxY + d },
      };
    }
    case 'polyline': {
      const newPts = offsetPolylinePoints(entity.points, entity.closed, distance, sidePoint);
      if (!newPts) return null;
      return {
        ...entity,
        id: createId('pline'),
        points: newPts,
      };
    }
    case 'mline': {
      const newPts = offsetPolylinePoints(entity.points, entity.closed, distance, sidePoint);
      if (!newPts) return null;
      return { ...entity, id: createId('mline'), points: newPts };
    }
    case 'spline': {
      const sampled = getSplinePoints(entity, 10);
      const newPts = offsetPolylinePoints(sampled, entity.closed, distance, sidePoint);
      if (!newPts) return null;
      return {
        id: createId('pline'),
        type: 'polyline',
        layerId: entity.layerId,
        color: entity.color,
        linetype: entity.linetype,
        lineweight: entity.lineweight,
        transparency: entity.transparency,
        points: newPts,
        closed: entity.closed,
      };
    }
    case 'polygon': {
      const outside = dist(sidePoint, entity.center) >= entity.radius;
      const newR = outside ? entity.radius + distance : entity.radius - distance;
      if (newR <= 0.1) return null;
      return { ...entity, id: createId('poly'), radius: newR };
    }
    default:
      return null;
  }
}

function chooseKeptEnd(l: LineEntity, corner: Point2D, pick?: Point2D): Point2D {
  const d1 = dist(l.p1, corner);
  const d2 = dist(l.p2, corner);
  if (pick) {
    const v1 = sub(l.p1, corner);
    const v2 = sub(l.p2, corner);
    const vp = sub(pick, corner);
    const s1 = d1 > EPSILON ? dot(vp, normalize(v1)) : -Infinity;
    const s2 = d2 > EPSILON ? dot(vp, normalize(v2)) : -Infinity;
    // If corner lies cleanly between p1 and p2 (opposite directions), keep the side the user clicked
    if (dot(v1, v2) < 0) {
      return s1 >= s2 ? l.p1 : l.p2;
    }
  }
  return d1 >= d2 ? l.p1 : l.p2;
}

export function filletLines(
  l1: LineEntity,
  l2: LineEntity,
  radius: number,
  pick1?: Point2D,
  pick2?: Point2D
): { line1: LineEntity; line2: LineEntity; arc?: ArcEntity } | null {
  const inter = lineLineIntersection(l1.p1, l1.p2, l2.p1, l2.p2);
  if (!inter) {
    // Handle parallel non-collinear lines with a 180-degree semicircular U-fillet!
    const d1 = normalize(sub(l1.p2, l1.p1));
    const cp = closestPointOnInfiniteLine(l2.p1, l1.p1, d1);
    const gap = dist(l2.p1, cp.point);
    if (gap < 1e-4) return null;
    const end1 = pick1 && dist(pick1, l1.p1) > dist(pick1, l1.p2) ? l1.p1 : l1.p2;
    const farEnd1 = end1 === l1.p1 ? l1.p2 : l1.p1;
    const projEnd2 = closestPointOnInfiniteLine(farEnd1, l2.p1, d1);
    const tip2 = dist(l2.p1, projEnd2.point) <= dist(l2.p2, projEnd2.point) ? l2.p1 : l2.p2;
    const other2 = tip2 === l2.p1 ? l2.p2 : l2.p1;
    const projTip1 = closestPointOnInfiniteLine(tip2, l1.p1, d1).point;
    const arcCenter = midpoint(farEnd1, tip2);
    const halfGap = dist(farEnd1, tip2) / 2;
    const r = halfGap;
    if (r < 1e-4) return null;
    let a1 = Math.atan2(farEnd1.y - arcCenter.y, farEnd1.x - arcCenter.x);
    let a2 = Math.atan2(tip2.y - arcCenter.y, tip2.x - arcCenter.x);
    const midA = normalizeAngle(a1 + arcSweep(a1, a2) / 2);
    const midArcPt = polarPoint(arcCenter, r, midA);
    // Ensure arc bulges AWAY from the kept bodies (same side as farEnd1 - end1)
    if (dot(sub(midArcPt, arcCenter), sub(farEnd1, end1)) < 0) {
      [a1, a2] = [a2, a1];
    }
    void projTip1;
    return {
      line1: { ...l1, p1: end1, p2: farEnd1 },
      line2: { ...l2, p1: other2, p2: tip2 },
      arc: {
        id: createId('arc'),
        type: 'arc',
        layerId: l1.layerId,
        color: l1.color,
        linetype: l1.linetype,
        lineweight: l1.lineweight,
        transparency: l1.transparency,
        center: arcCenter,
        radius: r,
        startAngle: a1,
        endAngle: a2,
      },
    };
  }
  const corner = inter.point;
  const end1 = chooseKeptEnd(l1, corner, pick1);
  const end2 = chooseKeptEnd(l2, corner, pick2);

  if (radius <= EPSILON) {
    return {
      line1: { ...l1, p1: end1, p2: corner },
      line2: { ...l2, p1: end2, p2: corner },
    };
  }

  const u1 = normalize(sub(end1, corner));
  const u2 = normalize(sub(end2, corner));
  const cosTheta = Math.max(-0.9999, Math.min(0.9999, dot(u1, u2)));
  const theta = Math.acos(cosTheta);
  if (theta < 1e-4 || Math.abs(theta - Math.PI) < 1e-4) return null;

  const tangentDist = radius / Math.tan(theta / 2);
  if (tangentDist > dist(end1, corner) + 1e-3 || tangentDist > dist(end2, corner) + 1e-3) {
    return null;
  }
  const tPt1 = add(corner, scaleVec(u1, tangentDist));
  const tPt2 = add(corner, scaleVec(u2, tangentDist));

  const bisector = normalize(add(u1, u2));
  const centerDist = radius / Math.sin(theta / 2);
  const arcCenter = add(corner, scaleVec(bisector, centerDist));

  let a1 = Math.atan2(tPt1.y - arcCenter.y, tPt1.x - arcCenter.x);
  let a2 = Math.atan2(tPt2.y - arcCenter.y, tPt2.x - arcCenter.x);
  if (arcSweep(a1, a2) > Math.PI) {
    [a1, a2] = [a2, a1];
  }

  return {
    line1: { ...l1, p1: end1, p2: tPt1 },
    line2: { ...l2, p1: end2, p2: tPt2 },
    arc: {
      id: createId('arc'),
      type: 'arc',
      layerId: l1.layerId,
      color: l1.color,
      linetype: l1.linetype,
      lineweight: l1.lineweight,
      transparency: l1.transparency,
      center: arcCenter,
      radius,
      startAngle: a1,
      endAngle: a2,
    },
  };
}

export function chamferLines(
  l1: LineEntity,
  l2: LineEntity,
  dist1: number,
  dist2: number,
  pick1?: Point2D,
  pick2?: Point2D
): { line1: LineEntity; line2: LineEntity; chamferLine?: LineEntity } | null {
  const inter = lineLineIntersection(l1.p1, l1.p2, l2.p1, l2.p2);
  if (!inter) return null;
  const corner = inter.point;
  const end1 = chooseKeptEnd(l1, corner, pick1);
  const end2 = chooseKeptEnd(l2, corner, pick2);
  const u1 = normalize(sub(end1, corner));
  const u2 = normalize(sub(end2, corner));
  if (Math.abs(cross(u1, u2)) < 1e-4) return null;
  if (dist1 > dist(end1, corner) + 1e-3 || dist2 > dist(end2, corner) + 1e-3) return null;
  const c1 = add(corner, scaleVec(u1, Math.max(0, dist1)));
  const c2 = add(corner, scaleVec(u2, Math.max(0, dist2)));

  return {
    line1: { ...l1, p1: end1, p2: c1 },
    line2: { ...l2, p1: end2, p2: c2 },
    chamferLine:
      dist1 > EPSILON || dist2 > EPSILON
        ? {
            id: createId('line'),
            type: 'line',
            layerId: l1.layerId,
            color: l1.color,
            linetype: l1.linetype,
            lineweight: l1.lineweight,
            transparency: l1.transparency,
            p1: c1,
            p2: c2,
          }
        : undefined,
  };
}

function collectCuttingPrimitives(
  others: CadEntity[],
  blocks?: Record<string, BlockDefinition>
): CadEntity[] {
  const prims: CadEntity[] = [];
  for (const o of others) {
    if (o.type === 'blockref') {
      prims.push(...flattenBlockPrimitives(o, blocks));
    } else {
      prims.push(o);
    }
  }
  return prims;
}

export function getAllIntersectionPointsWithEntity(
  target: LineEntity,
  others: CadEntity[],
  blocks?: Record<string, BlockDefinition>
): number[] {
  const tVals: number[] = [0, 1];
  const prims = collectCuttingPrimitives(others, blocks);
  for (const other of prims) {
    if (other.id === target.id) continue;
    for (const [a, b] of getEntitySegments(other)) {
      const res = lineLineIntersection(target.p1, target.p2, a, b);
      if (res && res.tA > 1e-5 && res.tA < 1 - 1e-5 && res.tB >= -1e-5 && res.tB <= 1 + 1e-5) {
        tVals.push(res.tA);
      }
    }
    if (other.type === 'xline' || other.type === 'ray') {
      const b2 = add(other.origin, other.direction);
      const res = lineLineIntersection(target.p1, target.p2, other.origin, b2);
      if (
        res &&
        res.tA > 1e-5 &&
        res.tA < 1 - 1e-5 &&
        (other.type === 'xline' || res.tB >= -1e-5)
      ) {
        tVals.push(res.tA);
      }
    }
    if (other.type === 'circle' || other.type === 'arc') {
      const pts = lineCircleIntersections(target.p1, target.p2, other.center, other.radius, true);
      for (const pt of pts) {
        if (
          other.type === 'arc' &&
          !isAngleInArc(Math.atan2(pt.y - other.center.y, pt.x - other.center.x), other.startAngle, other.endAngle)
        ) {
          continue;
        }
        const cp = closestPointOnSegment(pt, target.p1, target.p2);
        if (cp.t > 1e-5 && cp.t < 1 - 1e-5) tVals.push(cp.t);
      }
    }
    if (other.type === 'ellipse') {
      const pts = lineEllipseIntersections(target.p1, target.p2, other, true);
      for (const pt of pts) {
        const cp = closestPointOnSegment(pt, target.p1, target.p2);
        if (cp.t > 1e-5 && cp.t < 1 - 1e-5) tVals.push(cp.t);
      }
    }
  }
  return Array.from(new Set(tVals.map((v) => Math.round(v * 1e6) / 1e6))).sort((a, b) => a - b);
}

export function trimLineAtPick(
  target: LineEntity,
  pick: Point2D,
  allEntities: CadEntity[],
  blocks?: Record<string, BlockDefinition>
): LineEntity[] | null {
  const ts = getAllIntersectionPointsWithEntity(target, allEntities, blocks);
  if (ts.length <= 2) return null;
  const pickT = closestPointOnSegment(pick, target.p1, target.p2).t;
  let segIdx = -1;
  for (let i = 0; i < ts.length - 1; i++) {
    if (pickT >= ts[i] - 1e-5 && pickT <= ts[i + 1] + 1e-5) {
      segIdx = i;
      break;
    }
  }
  if (segIdx === -1) return null;

  const lerpPt = (t: number): Point2D => ({
    x: target.p1.x + (target.p2.x - target.p1.x) * t,
    y: target.p1.y + (target.p2.y - target.p1.y) * t,
  });

  const kept: LineEntity[] = [];
  if (segIdx === 0) {
    kept.push({ ...target, p1: lerpPt(ts[1]), p2: target.p2 });
  } else if (segIdx === ts.length - 2) {
    kept.push({ ...target, p1: target.p1, p2: lerpPt(ts[ts.length - 2]) });
  } else {
    kept.push({ ...target, p1: target.p1, p2: lerpPt(ts[segIdx]) });
    kept.push({ ...target, id: createId('line'), p1: lerpPt(ts[segIdx + 1]), p2: target.p2 });
  }
  return kept;
}

export function trimPolylineAtPick(
  target: PolylineEntity,
  pick: Point2D,
  allEntities: CadEntity[],
  blocks?: Record<string, BlockDefinition>
): PolylineEntity[] | null {
  const n = target.points.length;
  if (n < 2) return null;
  const segCount = target.closed ? n : n - 1;
  let bestIdx = -1;
  let bestD = Infinity;
  for (let i = 0; i < segCount; i++) {
    const a = target.points[i];
    const b = target.points[(i + 1) % n];
    const d = closestPointOnSegment(pick, a, b).distance;
    if (d < bestD) {
      bestD = d;
      bestIdx = i;
    }
  }
  if (bestIdx === -1) return null;

  const a = target.points[bestIdx];
  const b = target.points[(bestIdx + 1) % n];
  const baseProps = {
    layerId: target.layerId,
    color: target.color,
    linetype: target.linetype,
    lineweight: target.lineweight,
    transparency: target.transparency,
  };
  const segLine: LineEntity = { ...baseProps, id: '__poly_trim_seg__', type: 'line', p1: a, p2: b };
  const siblingLines: LineEntity[] = [];
  for (let i = 0; i < segCount; i++) {
    if (i === bestIdx) continue;
    siblingLines.push({
      ...baseProps,
      id: `__poly_sib_${i}`,
      type: 'line',
      p1: target.points[i],
      p2: target.points[(i + 1) % n],
    });
  }
  const others = [...allEntities.filter((e) => e.id !== target.id), ...siblingLines];
  const ts = getAllIntersectionPointsWithEntity(segLine, others, blocks);
  const bulgeAt = (idx: number): number => target.bulges?.[idx] ?? 0;
  const hasBulges = Boolean(target.bulges && target.bulges.some((b) => Math.abs(b) > 1e-6));

  if (ts.length <= 2) {
    // Allow removing an entire middle/closing edge of a polyline if it has >=2 segments and user is trimming between two vertices
    if (segCount < 2) return null;
    if (target.closed) {
      const opened: Point2D[] = [];
      const openedBulges: number[] = [];
      for (let k = 1; k <= n; k++) {
        const idx = (bestIdx + k) % n;
        opened.push(target.points[idx]);
        if (hasBulges && k < n) openedBulges.push(bulgeAt(idx));
      }
      return [
        {
          ...target,
          points: opened,
          closed: false,
          ...(hasBulges ? { bulges: openedBulges } : {}),
        },
      ];
    }
    const out: PolylineEntity[] = [];
    if (bestIdx > 0) {
      out.push({
        ...target,
        points: target.points.slice(0, bestIdx + 1),
        closed: false,
        ...(hasBulges ? { bulges: target.bulges!.slice(0, bestIdx) } : {}),
      });
    }
    if (bestIdx < n - 2) {
      out.push({
        ...target,
        id: out.length === 0 ? target.id : createId('pline'),
        points: target.points.slice(bestIdx + 1),
        closed: false,
        ...(hasBulges ? { bulges: target.bulges!.slice(bestIdx + 1) } : {}),
      });
    }
    return out;
  }

  const trimmedSegs = trimLineAtPick(segLine, pick, others, blocks);
  if (!trimmedSegs || trimmedSegs.length === 0) return null;

  const eps = 1e-3;
  const keepStartStub = trimmedSegs.find((s) => dist(s.p1, a) <= eps);
  const keepEndStub = trimmedSegs.find((s) => dist(s.p2, b) <= eps);

  if (target.closed) {
    // Closed polyline becomes an open chain preserving all untouched vertices in order
    const chain: Point2D[] = [];
    const chainBulges: number[] = [];
    if (keepEndStub) {
      chain.push(keepEndStub.p1);
      if (hasBulges) chainBulges.push(0);
    }
    for (let k = 1; k <= n; k++) {
      const idx = (bestIdx + k) % n;
      chain.push(target.points[idx]);
      if (hasBulges && k < n) chainBulges.push(bulgeAt(idx));
    }
    if (keepStartStub) {
      chain.push(keepStartStub.p2);
      if (hasBulges) chainBulges.push(0);
    }
    return [
      {
        ...target,
        points: chain,
        closed: false,
        ...(hasBulges ? { bulges: chainBulges.slice(0, Math.max(0, chain.length - 1)) } : {}),
      },
    ];
  }

  // Open polyline: preserve prefix [0..bestIdx] (+ start stub if attached) and suffix [bestIdx+1..n-1] (+ end stub if attached)
  const out: PolylineEntity[] = [];
  if (bestIdx > 0 || keepStartStub) {
    const leftPts = target.points.slice(0, bestIdx + 1);
    const leftBulges = hasBulges ? target.bulges!.slice(0, bestIdx) : [];
    if (keepStartStub) {
      leftPts.push(keepStartStub.p2);
      if (hasBulges) leftBulges.push(0);
    }
    if (leftPts.length >= 2) {
      out.push({
        ...target,
        points: leftPts,
        closed: false,
        ...(hasBulges ? { bulges: leftBulges } : {}),
      });
    }
  }
  if (bestIdx < n - 2 || keepEndStub) {
    const rightPts: Point2D[] = [];
    const rightBulges: number[] = [];
    if (keepEndStub) {
      rightPts.push(keepEndStub.p1);
      if (hasBulges) rightBulges.push(0);
    }
    rightPts.push(...target.points.slice(bestIdx + 1));
    if (hasBulges) rightBulges.push(...target.bulges!.slice(bestIdx + 1));
    if (rightPts.length >= 2) {
      out.push({
        ...target,
        id: out.length === 0 ? target.id : createId('pline'),
        points: rightPts,
        closed: false,
        ...(hasBulges ? { bulges: rightBulges } : {}),
      });
    }
  }
  return out;
}

function getCircleOrArcIntersectionAngles(
  center: Point2D,
  radius: number,
  targetId: string,
  others: CadEntity[],
  blocks?: Record<string, BlockDefinition>
): number[] {
  const angles: number[] = [];
  const prims = collectCuttingPrimitives(others, blocks);
  for (const other of prims) {
    if (other.id === targetId) continue;
    for (const [a, b] of getEntitySegments(other)) {
      for (const pt of lineCircleIntersections(a, b, center, radius, true)) {
        angles.push(normalizeAngle(Math.atan2(pt.y - center.y, pt.x - center.x)));
      }
    }
    if (other.type === 'xline' || other.type === 'ray') {
      const b2 = add(other.origin, other.direction);
      for (const pt of lineCircleIntersections(other.origin, b2, center, radius, false)) {
        if (other.type === 'ray') {
          const cp = closestPointOnInfiniteLine(pt, other.origin, other.direction);
          if (cp.t < -1e-5) continue;
        }
        angles.push(normalizeAngle(Math.atan2(pt.y - center.y, pt.x - center.x)));
      }
    }
    if (other.type === 'circle' || other.type === 'arc') {
      for (const pt of circleCircleIntersections(center, radius, other.center, other.radius)) {
        const angOther = Math.atan2(pt.y - other.center.y, pt.x - other.center.x);
        if (other.type === 'arc' && !isAngleInArc(angOther, other.startAngle, other.endAngle)) continue;
        angles.push(normalizeAngle(Math.atan2(pt.y - center.y, pt.x - center.x)));
      }
    }
  }
  return angles;
}

export function trimCircleAtPick(
  target: CircleEntity,
  pick: Point2D,
  allEntities: CadEntity[],
  blocks?: Record<string, BlockDefinition>
): ArcEntity[] | null {
  const rawAngles = getCircleOrArcIntersectionAngles(target.center, target.radius, target.id, allEntities, blocks);
  const uniq = Array.from(new Set(rawAngles.map((a) => Math.round(a * 1e5) / 1e5))).sort((a, b) => a - b);
  if (uniq.length < 2) return null;
  const pickAng = normalizeAngle(Math.atan2(pick.y - target.center.y, pick.x - target.center.x));
  // Find interval [uniq[i], uniq[(i+1)%n]] containing pickAng
  let removeIdx = -1;
  for (let i = 0; i < uniq.length; i++) {
    const s = uniq[i];
    const e = uniq[(i + 1) % uniq.length];
    if (isAngleInArc(pickAng, s, e)) {
      removeIdx = i;
      break;
    }
  }
  if (removeIdx === -1) return null;
  // Remaining arc spans from uniq[(removeIdx + 1) % n] CCW to uniq[removeIdx]
  const startAngle = uniq[(removeIdx + 1) % uniq.length];
  const endAngle = uniq[removeIdx];
  return [
    {
      id: createId('arc'),
      type: 'arc',
      layerId: target.layerId,
      color: target.color,
      linetype: target.linetype,
      lineweight: target.lineweight,
      transparency: target.transparency,
      center: target.center,
      radius: target.radius,
      startAngle,
      endAngle,
    },
  ];
}

export function trimArcAtPick(
  target: ArcEntity,
  pick: Point2D,
  allEntities: CadEntity[],
  blocks?: Record<string, BlockDefinition>
): ArcEntity[] | null {
  const sweep = arcSweep(target.startAngle, target.endAngle);
  const sNorm = normalizeAngle(target.startAngle);
  const toOffset = (ang: number): number => normalizeAngle(ang - sNorm);

  const offsets: number[] = [0, sweep];
  const rawAngles = getCircleOrArcIntersectionAngles(target.center, target.radius, target.id, allEntities, blocks);
  for (const ang of rawAngles) {
    const off = toOffset(ang);
    if (off > 1e-4 && off < sweep - 1e-4) {
      offsets.push(off);
    }
  }
  const uniq = Array.from(new Set(offsets.map((v) => Math.round(v * 1e5) / 1e5))).sort((a, b) => a - b);
  if (uniq.length <= 2) return null;

  const pickOff = Math.min(sweep, Math.max(0, toOffset(Math.atan2(pick.y - target.center.y, pick.x - target.center.x))));
  let segIdx = -1;
  for (let i = 0; i < uniq.length - 1; i++) {
    if (pickOff >= uniq[i] - 1e-4 && pickOff <= uniq[i + 1] + 1e-4) {
      segIdx = i;
      break;
    }
  }
  if (segIdx === -1) return null;

  const kept: ArcEntity[] = [];
  if (segIdx === 0) {
    kept.push({ ...target, startAngle: normalizeAngle(sNorm + uniq[1]) });
  } else if (segIdx === uniq.length - 2) {
    kept.push({ ...target, endAngle: normalizeAngle(sNorm + uniq[uniq.length - 2]) });
  } else {
    kept.push({ ...target, endAngle: normalizeAngle(sNorm + uniq[segIdx]) });
    kept.push({ ...target, id: createId('arc'), startAngle: normalizeAngle(sNorm + uniq[segIdx + 1]) });
  }
  return kept;
}

export function trimXLineOrRayAtPick(
  target: XLineEntity | RayEntity,
  pick: Point2D,
  allEntities: CadEntity[],
  blocks?: Record<string, BlockDefinition>
): CadEntity[] | null {
  const dir = normalize(target.direction);
  const p2 = add(target.origin, dir);
  const ts: number[] = [];
  const prims = collectCuttingPrimitives(allEntities, blocks);
  for (const other of prims) {
    if (other.id === target.id) continue;
    for (const [a, b] of getEntitySegments(other)) {
      const res = lineLineIntersection(target.origin, p2, a, b);
      if (res && res.tB >= -1e-5 && res.tB <= 1 + 1e-5) {
        if (target.type === 'xline' || res.tA > 1e-4) ts.push(res.tA);
      }
    }
    if (other.type === 'circle' || other.type === 'arc') {
      for (const pt of lineCircleIntersections(target.origin, p2, other.center, other.radius, false)) {
        if (
          other.type === 'arc' &&
          !isAngleInArc(Math.atan2(pt.y - other.center.y, pt.x - other.center.x), other.startAngle, other.endAngle)
        ) {
          continue;
        }
        const cp = closestPointOnInfiniteLine(pt, target.origin, dir);
        if (target.type === 'xline' || cp.t > 1e-4) ts.push(cp.t);
      }
    }
  }
  const uniq = Array.from(new Set(ts.map((t) => Math.round(t * 1e5) / 1e5))).sort((a, b) => a - b);
  if (uniq.length === 0) return null;

  const pickT = closestPointOnInfiniteLine(pick, target.origin, dir).t;
  const ptAt = (t: number) => add(target.origin, scaleVec(dir, t));
  const base = {
    layerId: target.layerId,
    color: target.color,
    linetype: target.linetype,
    lineweight: target.lineweight,
    transparency: target.transparency,
  };

  if (target.type === 'ray') {
    const boundaries = [0, ...uniq];
    if (pickT >= boundaries[boundaries.length - 1]) {
      // Trim infinite tail -> finite line from origin to last intersection
      return [{ ...base, id: target.id, type: 'line', p1: target.origin, p2: ptAt(boundaries[boundaries.length - 1]) }];
    }
    for (let i = 0; i < boundaries.length - 1; i++) {
      if (pickT >= boundaries[i] - 1e-4 && pickT <= boundaries[i + 1] + 1e-4) {
        const out: CadEntity[] = [];
        if (i > 0) {
          out.push({ ...base, id: target.id, type: 'line', p1: target.origin, p2: ptAt(boundaries[i]) });
        }
        out.push({ ...base, id: createId('ray'), type: 'ray', origin: ptAt(boundaries[i + 1]), direction: dir });
        return out;
      }
    }
    return null;
  }

  // XLine
  if (pickT <= uniq[0]) {
    return [{ ...base, id: target.id, type: 'ray', origin: ptAt(uniq[0]), direction: dir }];
  }
  if (pickT >= uniq[uniq.length - 1]) {
    return [{ ...base, id: target.id, type: 'ray', origin: ptAt(uniq[uniq.length - 1]), direction: scaleVec(dir, -1) }];
  }
  for (let i = 0; i < uniq.length - 1; i++) {
    if (pickT >= uniq[i] - 1e-4 && pickT <= uniq[i + 1] + 1e-4) {
      return [
        { ...base, id: target.id, type: 'ray', origin: ptAt(uniq[i]), direction: scaleVec(dir, -1) },
        { ...base, id: createId('ray'), type: 'ray', origin: ptAt(uniq[i + 1]), direction: dir },
      ];
    }
  }
  return null;
}

export function extendLineToBoundary(
  target: LineEntity,
  pick: Point2D,
  allEntities: CadEntity[],
  blocks?: Record<string, BlockDefinition>
): LineEntity | null {
  const d1 = dist(pick, target.p1);
  const d2 = dist(pick, target.p2);
  const extendEnd = d2 < d1 ? 'p2' : 'p1';
  const anchor = extendEnd === 'p2' ? target.p1 : target.p2;
  const moving = extendEnd === 'p2' ? target.p2 : target.p1;
  const dir = normalize(sub(moving, anchor));
  const rayTip = add(moving, dir);

  let bestDist = Infinity;
  let bestPt: Point2D | null = null;
  const prims = collectCuttingPrimitives(allEntities, blocks);

  for (const other of prims) {
    if (other.id === target.id) continue;
    for (const [a, b] of getEntitySegments(other)) {
      const res = lineLineIntersection(moving, rayTip, a, b);
      if (res && res.tA > 1e-4 && res.tB >= -1e-5 && res.tB <= 1 + 1e-5) {
        const d = dist(moving, res.point);
        if (d > 1e-4 && d < bestDist) {
          bestDist = d;
          bestPt = res.point;
        }
      }
    }
    if (other.type === 'xline' || other.type === 'ray') {
      const b2 = add(other.origin, other.direction);
      const res = lineLineIntersection(moving, rayTip, other.origin, b2);
      if (res && res.tA > 1e-4 && (other.type === 'xline' || res.tB >= -1e-5)) {
        const d = dist(moving, res.point);
        if (d > 1e-4 && d < bestDist) {
          bestDist = d;
          bestPt = res.point;
        }
      }
    }
    if (other.type === 'circle' || other.type === 'arc') {
      const pts = lineCircleIntersections(moving, rayTip, other.center, other.radius, false);
      for (const pt of pts) {
        if (dot(sub(pt, moving), dir) <= 1e-4) continue;
        if (
          other.type === 'arc' &&
          !isAngleInArc(Math.atan2(pt.y - other.center.y, pt.x - other.center.x), other.startAngle, other.endAngle)
        ) {
          continue;
        }
        const d = dist(moving, pt);
        if (d > 1e-4 && d < bestDist) {
          bestDist = d;
          bestPt = pt;
        }
      }
    }
    if (other.type === 'ellipse') {
      const pts = lineEllipseIntersections(moving, rayTip, other, false);
      for (const pt of pts) {
        if (dot(sub(pt, moving), dir) <= 1e-4) continue;
        const d = dist(moving, pt);
        if (d > 1e-4 && d < bestDist) {
          bestDist = d;
          bestPt = pt;
        }
      }
    }
  }

  if (!bestPt) return null;
  return extendEnd === 'p2' ? { ...target, p2: bestPt } : { ...target, p1: bestPt };
}

export function extendArcToBoundary(
  target: ArcEntity,
  pick: Point2D,
  allEntities: CadEntity[],
  blocks?: Record<string, BlockDefinition>
): ArcEntity | null {
  const pStart = polarPoint(target.center, target.radius, target.startAngle);
  const pEnd = polarPoint(target.center, target.radius, target.endAngle);
  const extendEnd = dist(pick, pEnd) <= dist(pick, pStart);
  const sweep = arcSweep(target.startAngle, target.endAngle);

  const candidates = getCircleOrArcIntersectionAngles(target.center, target.radius, target.id, allEntities, blocks);
  let bestDelta = Infinity;
  let bestAngle: number | null = null;

  for (const ang of candidates) {
    if (extendEnd) {
      const delta = normalizeAngle(ang - target.endAngle);
      if (delta > 1e-4 && delta < Math.PI * 2 - sweep - 1e-4 && delta < bestDelta) {
        bestDelta = delta;
        bestAngle = ang;
      }
    } else {
      const delta = normalizeAngle(target.startAngle - ang);
      if (delta > 1e-4 && delta < Math.PI * 2 - sweep - 1e-4 && delta < bestDelta) {
        bestDelta = delta;
        bestAngle = ang;
      }
    }
  }

  if (bestAngle === null) return null;
  return extendEnd
    ? { ...target, endAngle: bestAngle }
    : { ...target, startAngle: bestAngle };
}

export function breakEntityAtPoint(
  entity: CadEntity,
  pick: Point2D,
  blocks?: Record<string, BlockDefinition>
): CadEntity[] | null {
  switch (entity.type) {
    case 'line': {
      const cp = closestPointOnSegment(pick, entity.p1, entity.p2);
      if (cp.t <= 0.01 || cp.t >= 0.99) return null;
      return [
        { ...entity, p2: cp.point },
        { ...entity, id: createId('line'), p1: cp.point },
      ];
    }
    case 'arc': {
      const sweep = arcSweep(entity.startAngle, entity.endAngle);
      const sNorm = normalizeAngle(entity.startAngle);
      const pickAng = normalizeAngle(Math.atan2(pick.y - entity.center.y, pick.x - entity.center.x));
      const off = normalizeAngle(pickAng - sNorm);
      if (off <= sweep * 0.02 || off >= sweep * 0.98) return null;
      const splitAng = normalizeAngle(sNorm + off);
      return [
        { ...entity, endAngle: splitAng },
        { ...entity, id: createId('arc'), startAngle: splitAng },
      ];
    }
    case 'circle': {
      // Split circle into 2 semicircle arcs starting at pick point so user can delete/trim/edit either half
      const pickAng = normalizeAngle(Math.atan2(pick.y - entity.center.y, pick.x - entity.center.x));
      const oppAng = normalizeAngle(pickAng + Math.PI);
      const base = {
        type: 'arc' as const,
        layerId: entity.layerId,
        color: entity.color,
        linetype: entity.linetype,
        lineweight: entity.lineweight,
        transparency: entity.transparency,
        center: entity.center,
        radius: entity.radius,
      };
      return [
        { ...base, id: createId('arc'), startAngle: pickAng, endAngle: oppAng },
        { ...base, id: createId('arc'), startAngle: oppAng, endAngle: pickAng },
      ];
    }
    case 'polyline': {
      if (entity.points.length < 2) return null;
      const segs = getEntitySegments(entity);
      let bestIdx = -1;
      let bestCp = { point: pick, t: 0, distance: Infinity };
      for (let i = 0; i < segs.length; i++) {
        const cp = closestPointOnSegment(pick, segs[i][0], segs[i][1]);
        if (cp.distance < bestCp.distance) {
          bestCp = cp;
          bestIdx = i;
        }
      }
      if (bestIdx === -1 || bestCp.t <= 0.01 || bestCp.t >= 0.99) return null;
      const splitPt = bestCp.point;
      if (entity.closed) {
        // Breaking a closed polyline once opens it into a single continuous open polyline starting/ending at splitPt!
        const pts: Point2D[] = [splitPt];
        for (let k = 1; k <= entity.points.length; k++) {
          pts.push(entity.points[(bestIdx + k) % entity.points.length]);
        }
        pts.push(splitPt);
        return [{ ...entity, points: pts, closed: false }];
      }
      const pts1 = [...entity.points.slice(0, bestIdx + 1), splitPt];
      const pts2 = [splitPt, ...entity.points.slice(bestIdx + 1)];
      return [
        { ...entity, points: pts1, closed: false },
        { ...entity, id: createId('pline'), points: pts2, closed: false },
      ];
    }
    case 'rect':
    case 'polygon':
    case 'mline': {
      const parts = explodeEntity(entity, blocks).filter((e): e is LineEntity => e.type === 'line');
      let bestSeg: LineEntity | null = null;
      let bestD = Infinity;
      for (const seg of parts) {
        const d = closestPointOnSegment(pick, seg.p1, seg.p2).distance;
        if (d < bestD) {
          bestD = d;
          bestSeg = seg;
        }
      }
      if (!bestSeg) return null;
      const cp = closestPointOnSegment(pick, bestSeg.p1, bestSeg.p2);
      if (cp.t <= 0.01 || cp.t >= 0.99) return null;
      return [
        ...parts.filter((s) => s.id !== bestSeg!.id),
        { ...bestSeg, p2: cp.point },
        { ...bestSeg, id: createId('line'), p1: cp.point },
      ];
    }
    default:
      return null;
  }
}

export function breakEntityBetweenPoints(
  entity: CadEntity,
  p1: Point2D,
  p2: Point2D,
  blocks?: Record<string, BlockDefinition>
): CadEntity[] | null {
  if (dist(p1, p2) < 1e-3) {
    return breakEntityAtPoint(entity, p1, blocks);
  }
  switch (entity.type) {
    case 'line': {
      const cp1 = closestPointOnSegment(p1, entity.p1, entity.p2);
      const cp2 = closestPointOnSegment(p2, entity.p1, entity.p2);
      const lo = Math.min(cp1.t, cp2.t);
      const hi = Math.max(cp1.t, cp2.t);
      if (hi - lo < 1e-4) return breakEntityAtPoint(entity, p1, blocks);
      const lerpPt = (t: number): Point2D => ({
        x: entity.p1.x + (entity.p2.x - entity.p1.x) * t,
        y: entity.p1.y + (entity.p2.y - entity.p1.y) * t,
      });
      const out: LineEntity[] = [];
      if (lo > 0.01) out.push({ ...entity, p2: lerpPt(lo) });
      if (hi < 0.99) out.push({ ...entity, id: out.length === 0 ? entity.id : createId('line'), p1: lerpPt(hi) });
      return out;
    }
    case 'arc': {
      const sweep = arcSweep(entity.startAngle, entity.endAngle);
      const sNorm = normalizeAngle(entity.startAngle);
      const off1 = normalizeAngle(Math.atan2(p1.y - entity.center.y, p1.x - entity.center.x) - sNorm);
      const off2 = normalizeAngle(Math.atan2(p2.y - entity.center.y, p2.x - entity.center.x) - sNorm);
      const c1 = Math.min(sweep, Math.max(0, off1));
      const c2 = Math.min(sweep, Math.max(0, off2));
      const lo = Math.min(c1, c2);
      const hi = Math.max(c1, c2);
      if (hi - lo < 1e-3) return breakEntityAtPoint(entity, p1, blocks);
      const out: ArcEntity[] = [];
      if (lo > sweep * 0.01) out.push({ ...entity, endAngle: normalizeAngle(sNorm + lo) });
      if (hi < sweep * 0.99) {
        out.push({
          ...entity,
          id: out.length === 0 ? entity.id : createId('arc'),
          startAngle: normalizeAngle(sNorm + hi),
        });
      }
      return out;
    }
    case 'circle': {
      const a1 = normalizeAngle(Math.atan2(p1.y - entity.center.y, p1.x - entity.center.x));
      const a2 = normalizeAngle(Math.atan2(p2.y - entity.center.y, p2.x - entity.center.x));
      if (Math.abs(a1 - a2) < 1e-3) return breakEntityAtPoint(entity, p1, blocks);
      // Remove the shorter arc between a1 and a2
      const ccwSweep = arcSweep(a1, a2);
      const [remStart, remEnd] = ccwSweep <= Math.PI ? [a2, a1] : [a1, a2];
      return [
        {
          id: createId('arc'),
          type: 'arc',
          layerId: entity.layerId,
          color: entity.color,
          linetype: entity.linetype,
          lineweight: entity.lineweight,
          transparency: entity.transparency,
          center: entity.center,
          radius: entity.radius,
          startAngle: remStart,
          endAngle: remEnd,
        },
      ];
    }
    case 'polyline': {
      if (entity.points.length < 2) return null;
      const segs = getEntitySegments(entity);
      const findPos = (pt: Point2D) => {
        let bestIdx = 0;
        let bestCp = { point: pt, t: 0, distance: Infinity };
        for (let i = 0; i < segs.length; i++) {
          const cp = closestPointOnSegment(pt, segs[i][0], segs[i][1]);
          if (cp.distance < bestCp.distance) {
            bestCp = cp;
            bestIdx = i;
          }
        }
        return { segIdx: bestIdx, t: bestCp.t, point: bestCp.point };
      };
      const posA = findPos(p1);
      const posB = findPos(p2);
      const uA = posA.segIdx + posA.t;
      const uB = posB.segIdx + posB.t;
      if (Math.abs(uA - uB) < 1e-3) return breakEntityAtPoint(entity, p1, blocks);
      const first = uA <= uB ? posA : posB;
      const second = uA <= uB ? posB : posA;
      if (entity.closed) {
        // Keep the longer chain outside the cut gap
        const n = entity.points.length;
        const pts: Point2D[] = [second.point];
        let idx = (second.segIdx + 1) % n;
        const endTarget = (first.segIdx + 1) % n;
        let safety = 0;
        while (idx !== endTarget && safety <= n) {
          pts.push(entity.points[idx]);
          idx = (idx + 1) % n;
          safety++;
        }
        pts.push(first.point);
        return pts.length >= 2 ? [{ ...entity, points: pts, closed: false }] : [];
      }
      const out: PolylineEntity[] = [];
      const leftPts = [...entity.points.slice(0, first.segIdx + 1)];
      if (dist(leftPts[leftPts.length - 1], first.point) > 1e-4) leftPts.push(first.point);
      if (leftPts.length >= 2) out.push({ ...entity, points: leftPts, closed: false });
      const rightPts: Point2D[] = [];
      if (dist(second.point, entity.points[second.segIdx + 1] ?? second.point) > 1e-4) rightPts.push(second.point);
      rightPts.push(...entity.points.slice(second.segIdx + 1));
      if (rightPts.length >= 2) {
        out.push({
          ...entity,
          id: out.length === 0 ? entity.id : createId('pline'),
          points: rightPts,
          closed: false,
        });
      }
      return out;
    }
    case 'rect':
    case 'polygon':
    case 'mline': {
      const parts = explodeEntity(entity, blocks).filter((e): e is LineEntity => e.type === 'line');
      if (parts.length === 0) return null;
      let bestSeg: LineEntity | null = null;
      let bestD = Infinity;
      const mid = midpoint(p1, p2);
      for (const seg of parts) {
        const d = closestPointOnSegment(mid, seg.p1, seg.p2).distance;
        if (d < bestD) {
          bestD = d;
          bestSeg = seg;
        }
      }
      if (!bestSeg) return null;
      const brokenSeg = breakEntityBetweenPoints(bestSeg, p1, p2, blocks);
      if (!brokenSeg) return null;
      return [...parts.filter((s) => s.id !== bestSeg!.id), ...brokenSeg];
    }
    default:
      return null;
  }
}

export function getEntityLength(entity: CadEntity): number | null {
  if (entity.type === 'line') {
    return dist(entity.p1, entity.p2);
  }
  if (entity.type === 'arc') {
    return entity.radius * arcSweep(entity.startAngle, entity.endAngle);
  }
  if (entity.type === 'polyline') {
    let total = 0;
    for (const [a, b] of getEntitySegments(entity)) total += dist(a, b);
    return total;
  }
  return null;
}

export function lengthenEntityByDelta(entity: CadEntity, pick: Point2D, delta: number): CadEntity | null {
  if (entity.type === 'line') {
    const len = dist(entity.p1, entity.p2);
    if (len + delta <= 0.05) return null;
    const moveP2 = dist(pick, entity.p2) <= dist(pick, entity.p1);
    const dir = normalize(sub(entity.p2, entity.p1));
    return moveP2
      ? { ...entity, p2: add(entity.p2, scaleVec(dir, delta)) }
      : { ...entity, p1: sub(entity.p1, scaleVec(dir, delta)) };
  }
  if (entity.type === 'arc') {
    const sweep = arcSweep(entity.startAngle, entity.endAngle);
    const dAng = delta / Math.max(1e-3, entity.radius);
    if (sweep + dAng <= 1e-3 || sweep + dAng >= Math.PI * 2 - 1e-3) return null;
    const pStart = polarPoint(entity.center, entity.radius, entity.startAngle);
    const pEnd = polarPoint(entity.center, entity.radius, entity.endAngle);
    const moveEnd = dist(pick, pEnd) <= dist(pick, pStart);
    return moveEnd
      ? { ...entity, endAngle: normalizeAngle(entity.endAngle + dAng) }
      : { ...entity, startAngle: normalizeAngle(entity.startAngle - dAng) };
  }
  if (entity.type === 'polyline' && !entity.closed && entity.points.length >= 2) {
    const lastIdx = entity.points.length - 1;
    const dStart = dist(pick, entity.points[0]);
    const dEnd = dist(pick, entity.points[lastIdx]);
    if (dEnd <= dStart) {
      const a = entity.points[lastIdx - 1];
      const b = entity.points[lastIdx];
      if (dist(a, b) + delta <= 0.05) return null;
      const dir = normalize(sub(b, a));
      const nextPts = [...entity.points];
      nextPts[lastIdx] = add(b, scaleVec(dir, delta));
      return { ...entity, points: nextPts };
    }
    const a = entity.points[0];
    const b = entity.points[1];
    if (dist(a, b) + delta <= 0.05) return null;
    const dir = normalize(sub(b, a));
    const nextPts = [...entity.points];
    nextPts[0] = sub(a, scaleVec(dir, delta));
    return { ...entity, points: nextPts };
  }
  return null;
}

export function lengthenEntityAdvanced(
  entity: CadEntity,
  pick: Point2D,
  mode: 'delta' | 'total' | 'percent',
  value: number
): CadEntity | null {
  if (mode === 'delta') {
    return lengthenEntityByDelta(entity, pick, value);
  }
  const curLen = getEntityLength(entity);
  if (curLen === null || curLen <= 1e-5) return null;
  if (mode === 'total') {
    if (value <= 0.05) return null;
    return lengthenEntityByDelta(entity, pick, value - curLen);
  }
  if (value <= 0.1) return null;
  return lengthenEntityByDelta(entity, pick, curLen * (value / 100 - 1));
}

export function getPickableEdgeEndpoints(
  entity: CadEntity,
  pick: Point2D,
  blocks?: Record<string, BlockDefinition>
): { p1: Point2D; p2: Point2D } | null {
  if (entity.type === 'line') {
    return { p1: entity.p1, p2: entity.p2 };
  }
  if (entity.type === 'arc') {
    return {
      p1: polarPoint(entity.center, entity.radius, entity.startAngle),
      p2: polarPoint(entity.center, entity.radius, entity.endAngle),
    };
  }
  if (entity.type === 'circle') {
    return {
      p1: { x: entity.center.x - entity.radius, y: entity.center.y },
      p2: { x: entity.center.x + entity.radius, y: entity.center.y },
    };
  }
  const segs =
    entity.type === 'blockref'
      ? flattenBlockPrimitives(entity, blocks).flatMap((ch) => getEntitySegments(ch))
      : getEntitySegments(entity);
  let best: [Point2D, Point2D] | null = null;
  let bestD = Infinity;
  for (const seg of segs) {
    const d = closestPointOnSegment(pick, seg[0], seg[1]).distance;
    if (d < bestD) {
      bestD = d;
      best = seg;
    }
  }
  return best ? { p1: best[0], p2: best[1] } : null;
}

export function explodeEntity(entity: CadEntity, blocks?: Record<string, BlockDefinition>): CadEntity[] {
  const baseProps = {
    layerId: entity.layerId,
    color: entity.color,
    linetype: entity.linetype,
    lineweight: entity.lineweight,
    transparency: entity.transparency,
  };
  switch (entity.type) {
    case 'polyline':
    case 'rect':
    case 'polygon':
    case 'mline': {
      return getEntitySegments(entity).map(([p1, p2]) => ({
        ...baseProps,
        id: createId('line'),
        type: 'line' as const,
        p1,
        p2,
      }));
    }
    case 'hatch': {
      if (entity.boundary.length < 3) return [entity];
      return [
        {
          ...baseProps,
          id: createId('pline'),
          type: 'polyline',
          points: [...entity.boundary],
          closed: true,
        },
      ];
    }
    case 'dimension': {
      const geom = getDimensionGeometry(entity);
      const out: CadEntity[] = geom.segments.map(([p1, p2]) => ({
        ...baseProps,
        id: createId('line'),
        type: 'line' as const,
        p1,
        p2,
      }));
      const txtVal =
        entity.overrideText && entity.overrideText.trim() !== ''
          ? entity.overrideText
          : computeDimensionMeasurement(entity).toFixed(2);
      out.push({
        ...baseProps,
        id: createId('txt'),
        type: 'text',
        position: geom.textCenter,
        text: txtVal,
        height: 180,
        rotation: 0,
        align: 'center',
        styleId: 'STANDARD',
      });
      return out;
    }
    case 'attdef': {
      return [
        {
          ...baseProps,
          id: createId('txt'),
          type: 'text',
          position: entity.position,
          text: entity.defaultValue || entity.tag,
          height: entity.height,
          rotation: entity.rotation,
          align: entity.align,
          styleId: entity.styleId,
        },
      ];
    }
    case 'table': {
      const geo = getTableGridAndTextGeometry(entity);
      const out: CadEntity[] = geo.lines.map(([p1, p2]) => ({
        ...baseProps,
        id: createId('line'),
        type: 'line' as const,
        p1,
        p2,
      }));
      for (const c of geo.cellTexts) {
        out.push({
          ...baseProps,
          id: createId('txt'),
          type: 'text',
          position: c.center,
          text: c.text,
          height: c.height,
          rotation: entity.rotation || 0,
          align: c.align,
          styleId: 'txt_standard',
        });
      }
      return out;
    }
    case 'leader': {
      const out: CadEntity[] = getEntitySegments(entity).map(([p1, p2]) => ({
        ...baseProps,
        id: createId('line'),
        type: 'line' as const,
        p1,
        p2,
      }));
      if (entity.text && entity.points.length > 0) {
        out.push({
          ...baseProps,
          id: createId('txt'),
          type: 'text',
          position: entity.points[entity.points.length - 1],
          text: entity.text,
          height: entity.textHeight,
          rotation: 0,
          align: 'left',
          styleId: 'txt_standard',
        });
      }
      return out;
    }
    case 'blockref': {
      const def = blocks?.[entity.blockName];
      if (!def) return [];
      const out: CadEntity[] = def.entities.map((child) => ({
        ...transformEntityForBlock(child, entity, def.basePoint),
        id: createId(child.type),
      }));
      if (def.attributes && def.attributes.length > 0) {
        const rad = degToRad(entity.rotation || 0);
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        for (const attr of def.attributes) {
          const val = entity.attributes?.[attr.tag] ?? attr.defaultValue;
          if (!val) continue;
          const pos = attr.position || { x: 0, y: 0 };
          const lx = (pos.x - (def.basePoint?.x || 0)) * (entity.scaleX || 1);
          const ly = (pos.y - (def.basePoint?.y || 0)) * (entity.scaleY || 1);
          out.push({
            ...baseProps,
            id: createId('txt'),
            type: 'text',
            position: { x: entity.position.x + lx * cos - ly * sin, y: entity.position.y + lx * sin + ly * cos },
            text: val,
            height: (attr.height || 180) * Math.abs(entity.scaleY || 1),
            rotation: (attr.rotation || 0) + (entity.rotation || 0),
            align: attr.align || 'left',
            styleId: attr.styleId || 'txt_standard',
          });
        }
      }
      return out;
    }
    default:
      return [entity];
  }
}

function areCollinearSegments(a1: Point2D, a2: Point2D, b1: Point2D, b2: Point2D): boolean {
  const da = normalize(sub(a2, a1));
  const db = normalize(sub(b2, b1));
  if (Math.abs(cross(da, db)) > 1e-3) return false;
  const distToLine = Math.abs(cross(sub(b2, a1), da));
  return distToLine < 1e-2;
}

function simplifyCollinearPolylinePoints(pts: Point2D[], closed: boolean): Point2D[] {
  if (pts.length <= 2) return pts;
  const out: Point2D[] = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    if (!closed && (i === 0 || i === n - 1)) {
      out.push(pts[i]);
      continue;
    }
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];
    const d1 = normalize(sub(curr, prev));
    const d2 = normalize(sub(next, curr));
    // Drop redundant middle collinear point moving in the same forward direction
    if (Math.abs(cross(d1, d2)) < 1e-3 && dot(d1, d2) > 0.999) {
      continue;
    }
    out.push(curr);
  }
  return out.length >= 2 ? out : pts;
}

export function joinEntitiesWithReport(
  entities: CadEntity[],
  tolerance = 0.25
): { created: CadEntity[]; consumedIds: string[] } {
  const created: CadEntity[] = [];
  const consumedIds: string[] = [];

  // 1. Merge contiguous arcs of matching center & radius
  const arcs = entities.filter((e): e is ArcEntity => e.type === 'arc');
  const usedArcs = new Set<string>();
  for (let i = 0; i < arcs.length; i++) {
    const seed = arcs[i];
    if (usedArcs.has(seed.id)) continue;
    let curStart = seed.startAngle;
    let curEnd = seed.endAngle;
    const groupIds = [seed.id];
    let merged = true;
    while (merged) {
      merged = false;
      for (let j = 0; j < arcs.length; j++) {
        const cand = arcs[j];
        if (usedArcs.has(cand.id) || groupIds.includes(cand.id)) continue;
        if (dist(seed.center, cand.center) > tolerance || Math.abs(seed.radius - cand.radius) > tolerance) continue;
        const pS = polarPoint(seed.center, seed.radius, curStart);
        const pE = polarPoint(seed.center, seed.radius, curEnd);
        const cS = polarPoint(cand.center, cand.radius, cand.startAngle);
        const cE = polarPoint(cand.center, cand.radius, cand.endAngle);
        if (dist(pE, cS) <= tolerance) {
          curEnd = cand.endAngle;
          groupIds.push(cand.id);
          merged = true;
        } else if (dist(cE, pS) <= tolerance) {
          curStart = cand.startAngle;
          groupIds.push(cand.id);
          merged = true;
        }
      }
    }
    if (groupIds.length >= 2) {
      groupIds.forEach((id) => {
        usedArcs.add(id);
        consumedIds.push(id);
      });
      const closesCircle =
        dist(polarPoint(seed.center, seed.radius, curStart), polarPoint(seed.center, seed.radius, curEnd)) <= tolerance;
      if (closesCircle) {
        created.push({
          id: createId('circle'),
          type: 'circle',
          layerId: seed.layerId,
          color: seed.color,
          linetype: seed.linetype,
          lineweight: seed.lineweight,
          transparency: seed.transparency,
          center: seed.center,
          radius: seed.radius,
        });
      } else {
        created.push({
          ...seed,
          id: createId('arc'),
          startAngle: curStart,
          endAngle: curEnd,
        });
      }
    }
  }

  // 2. Join chains of lines & open polylines
  const chainsSrc = entities.filter(
    (e): e is LineEntity | PolylineEntity => e.type === 'line' || (e.type === 'polyline' && !e.closed)
  );
  const usedIdx = new Set<number>();
  const chains = chainsSrc.map((e) => (e.type === 'line' ? [e.p1, e.p2] : [...e.points]));

  for (let startIdx = 0; startIdx < chainsSrc.length; startIdx++) {
    if (usedIdx.has(startIdx)) continue;
    const result = [...chains[startIdx]];
    const groupIndices = [startIdx];
    usedIdx.add(startIdx);
    let changed = true;
    while (changed) {
      changed = false;
      for (let i = 0; i < chains.length; i++) {
        if (usedIdx.has(i)) continue;
        const c = chains[i];
        const head = result[0];
        const tail = result[result.length - 1];
        if (dist(tail, c[0]) <= tolerance) {
          result.push(...c.slice(1));
          usedIdx.add(i);
          groupIndices.push(i);
          changed = true;
        } else if (dist(tail, c[c.length - 1]) <= tolerance) {
          result.push(...[...c].reverse().slice(1));
          usedIdx.add(i);
          groupIndices.push(i);
          changed = true;
        } else if (dist(head, c[c.length - 1]) <= tolerance) {
          result.unshift(...c.slice(0, -1));
          usedIdx.add(i);
          groupIndices.push(i);
          changed = true;
        } else if (dist(head, c[0]) <= tolerance) {
          result.unshift(...[...c].reverse().slice(0, -1));
          usedIdx.add(i);
          groupIndices.push(i);
          changed = true;
        }
      }
    }

    if (groupIndices.length >= 2) {
      const seed = chainsSrc[startIdx];
      groupIndices.forEach((idx) => consumedIds.push(chainsSrc[idx].id));
      const closed = dist(result[0], result[result.length - 1]) <= tolerance;
      if (closed) result.pop();
      const simplified = simplifyCollinearPolylinePoints(result, closed);
      // If collinear lines collapsed to 2 endpoints, emit a clean LineEntity
      if (!closed && simplified.length === 2 && areCollinearSegments(result[0], result[1], simplified[0], simplified[1])) {
        created.push({
          id: createId('line'),
          type: 'line',
          layerId: seed.layerId,
          color: seed.color,
          linetype: seed.linetype,
          lineweight: seed.lineweight,
          transparency: seed.transparency,
          p1: simplified[0],
          p2: simplified[1],
        });
      } else {
        created.push({
          id: createId('pline'),
          type: 'polyline',
          layerId: seed.layerId,
          color: seed.color,
          linetype: seed.linetype,
          lineweight: seed.lineweight,
          transparency: seed.transparency,
          points: simplified,
          closed,
        });
      }
    }
  }

  return { created, consumedIds };
}

export function joinEntities(entities: CadEntity[]): PolylineEntity | null {
  const { created } = joinEntitiesWithReport(entities, 0.25);
  const pl = created.find((e): e is PolylineEntity => e.type === 'polyline');
  if (pl) return pl;
  const ln = created.find((e): e is LineEntity => e.type === 'line');
  if (ln) {
    return {
      id: createId('pline'),
      type: 'polyline',
      layerId: ln.layerId,
      color: ln.color,
      linetype: ln.linetype,
      lineweight: ln.lineweight,
      transparency: ln.transparency,
      points: [ln.p1, ln.p2],
      closed: false,
    };
  }
  return null;
}

export function extractClosedEntityPolygon(e: CadEntity): Point2D[] | null {
  if (e.type === 'rect') {
    return getRectVertices(e);
  }
  if (e.type === 'polygon') {
    return getPolygonVertices(e);
  }
  if ((e.type === 'polyline' || e.type === 'mline') && e.closed && e.points.length >= 3) {
    return [...e.points];
  }
  if (e.type === 'circle') {
    const verts: Point2D[] = [];
    for (let i = 0; i < 48; i++) {
      verts.push(polarPoint(e.center, e.radius, (i * Math.PI * 2) / 48));
    }
    return verts;
  }
  if (e.type === 'ellipse') {
    return getEllipsePoints(e, 48);
  }
  return null;
}

export function findSmallestEnclosingBoundary(
  pt: Point2D,
  visibleEntities: CadEntity[],
  gapTolerance = 0.5
): { boundary: Point2D[]; sourceEntity?: CadEntity } | null {
  let bestArea = Infinity;
  let bestBoundary: Point2D[] | null = null;
  let bestEnt: CadEntity | undefined;

  const consider = (boundary: Point2D[], area: number, source?: CadEntity) => {
    if (boundary.length >= 3 && area > 1e-4 && area < bestArea) {
      bestArea = area;
      bestBoundary = boundary;
      bestEnt = source;
    }
  };

  for (const e of visibleEntities) {
    if (e.type === 'rect') {
      const verts = getRectVertices(e);
      if (pointInPolygon(pt, verts)) {
        consider(verts, polygonShoelaceArea(verts), e);
      }
    } else if (e.type === 'polygon') {
      const verts = getPolygonVertices(e);
      if (pointInPolygon(pt, verts)) {
        consider(verts, polygonShoelaceArea(verts), e);
      }
    } else if ((e.type === 'polyline' || e.type === 'mline') && e.closed && e.points.length >= 3) {
      if (pointInPolygon(pt, e.points)) {
        consider([...e.points], polygonShoelaceArea(e.points), e);
      }
    } else if (e.type === 'circle') {
      if (dist(pt, e.center) <= e.radius) {
        const verts: Point2D[] = [];
        for (let i = 0; i < 48; i++) {
          verts.push(polarPoint(e.center, e.radius, (i * Math.PI * 2) / 48));
        }
        consider(verts, Math.PI * e.radius * e.radius, e);
      }
    } else if (e.type === 'ellipse') {
      const local = rotatePoint(sub(pt, e.center), { x: 0, y: 0 }, -e.rotation);
      if ((local.x / Math.max(1e-6, e.rx)) ** 2 + (local.y / Math.max(1e-6, e.ry)) ** 2 <= 1) {
        consider(getEllipsePoints(e, 48), Math.PI * e.rx * e.ry, e);
      }
    }
  }

  // Also check closed loops formed by disconnected lines / open polylines (4-line rooms, etc.)
  const loops = detectClosedLoopsFromEntities(visibleEntities, Math.max(0.1, gapTolerance));
  for (const lp of loops) {
    if (pointInPolygon(pt, lp.vertices)) {
      consider(lp.vertices, lp.area);
    }
  }

  return bestBoundary ? { boundary: bestBoundary, sourceEntity: bestEnt } : null;
}

/**
 * Finds the smallest closed boundary enclosing `pt` PLUS all enclosed inner closed islands
 * (circles, rectangles, polygons, closed polylines, or closed line loops) that do not contain `pt`.
 * Enables full AutoCAD Island Detection (Normal / Outer / Ignore).
 */
export function findEnclosingBoundaryWithIslands(
  pt: Point2D,
  visibleEntities: CadEntity[],
  gapTolerance = 0.5
): { boundary: Point2D[]; holes: Point2D[][]; sourceEntity?: CadEntity } | null {
  const outer = findSmallestEnclosingBoundary(pt, visibleEntities, gapTolerance);
  if (!outer) return null;

  const outerArea = polygonShoelaceArea(outer.boundary);
  const candidates: Array<{ verts: Point2D[]; area: number }> = [];

  for (const e of visibleEntities) {
    if (e.id === outer.sourceEntity?.id) continue;
    const verts = extractClosedEntityPolygon(e);
    if (!verts || verts.length < 3) continue;
    const area = polygonShoelaceArea(verts);
    if (area <= 1e-4 || area >= outerArea * 0.995) continue;
    candidates.push({ verts, area });
  }

  const loops = detectClosedLoopsFromEntities(visibleEntities, Math.max(0.1, gapTolerance));
  for (const lp of loops) {
    if (lp.area > 1e-4 && lp.area < outerArea * 0.995) {
      candidates.push({ verts: lp.vertices, area: lp.area });
    }
  }

  const holes: Point2D[][] = [];
  for (const cand of candidates) {
    // Island must lie strictly inside outer boundary AND not enclose the pick point
    if (pointInPolygon(pt, cand.verts)) continue;
    const insideAll = cand.verts.every((v) => pointInPolygon(v, outer.boundary));
    if (!insideAll) continue;
    // Deduplicate identical islands by centroid + area proximity
    const dup = holes.some(
      (existing) =>
        Math.abs(polygonShoelaceArea(existing) - cand.area) < Math.max(1e-2, cand.area * 1e-3) &&
        dist(existing[0], cand.verts[0]) < 1.0
    );
    if (!dup) holes.push(cand.verts);
  }

  return {
    boundary: outer.boundary,
    holes,
    sourceEntity: outer.sourceEntity,
  };
}

export function createDefaultHatch(
  boundary: Point2D[],
  base: Pick<LineEntity, 'layerId' | 'color' | 'linetype' | 'lineweight' | 'transparency'>,
  pattern: HatchPatternName = 'ANSI31',
  scale = 200,
  angle = 0,
  extra?: Partial<HatchEntity>
): CadEntity {
  return {
    ...base,
    id: createId('hatch'),
    type: 'hatch',
    boundary,
    pattern,
    scale,
    angle,
    ...extra,
  };
}

export function computeDimensionMeasurement(dim: DimensionEntity): number {
  switch (dim.subtype) {
    case 'aligned':
      return dist(dim.p1, dim.p2);
    case 'linear': {
      const dx = Math.abs(dim.p2.x - dim.p1.x);
      const dy = Math.abs(dim.p2.y - dim.p1.y);
      if (dim.linearAxis === 'horizontal') return dx;
      if (dim.linearAxis === 'vertical') return dy;
      const mx = (dim.p1.x + dim.p2.x) / 2;
      const my = (dim.p1.y + dim.p2.y) / 2;
      const offX = Math.abs(dim.textPos.x - mx);
      const offY = Math.abs(dim.textPos.y - my);
      const isHoriz = offY >= offX && dx >= 1e-4 ? true : dy < 1e-4;
      return isHoriz ? dx : dy;
    }
    case 'radius':
      return dist(dim.p1, dim.p2);
    case 'diameter':
      return dist(dim.p1, dim.p2) * 2;
    case 'angular': {
      const v = dim.p3 ?? { x: 0, y: 0 };
      const a1 = Math.atan2(dim.p1.y - v.y, dim.p1.x - v.x);
      const a2 = Math.atan2(dim.p2.y - v.y, dim.p2.x - v.x);
      let diff = Math.abs(radToDeg(a2 - a1));
      if (diff > 180) diff = 360 - diff;
      return diff;
    }
    case 'arcLength': {
      const c = dim.p3 ?? { x: 0, y: 0 };
      const r = dist(c, dim.p1);
      const a1 = Math.atan2(dim.p1.y - c.y, dim.p1.x - c.x);
      const a2 = Math.atan2(dim.p2.y - c.y, dim.p2.x - c.x);
      return r * arcSweep(a1, a2);
    }
    case 'ordinate':
      return dim.ordinateAxis === 'Y' ? dim.p1.y : dim.p1.x;
  }
}

export interface DimensionGeometry {
  segments: Array<[Point2D, Point2D]>;
  d1?: Point2D;
  d2?: Point2D;
  textCenter: Point2D;
  linearAxis?: 'horizontal' | 'vertical';
}

export function getDimensionGeometry(dim: DimensionEntity): DimensionGeometry {
  if (dim.subtype === 'linear' || dim.subtype === 'aligned') {
    let d1: Point2D;
    let d2: Point2D;
    let linearAxis: 'horizontal' | 'vertical' | undefined;
    if (dim.subtype === 'linear') {
      const dx = Math.abs(dim.p2.x - dim.p1.x);
      const dy = Math.abs(dim.p2.y - dim.p1.y);
      const isHoriz =
        dim.linearAxis === 'horizontal'
          ? true
          : dim.linearAxis === 'vertical'
            ? false
            : Math.abs(dim.textPos.y - (dim.p1.y + dim.p2.y) / 2) >=
                Math.abs(dim.textPos.x - (dim.p1.x + dim.p2.x) / 2) && dx >= 1e-4
              ? true
              : dy < 1e-4;
      linearAxis = isHoriz ? 'horizontal' : 'vertical';
      if (isHoriz) {
        d1 = { x: dim.p1.x, y: dim.textPos.y };
        d2 = { x: dim.p2.x, y: dim.textPos.y };
      } else {
        d1 = { x: dim.textPos.x, y: dim.p1.y };
        d2 = { x: dim.textPos.x, y: dim.p2.y };
      }
    } else {
      const len = Math.max(1e-5, dist(dim.p1, dim.p2));
      const ux = (dim.p2.x - dim.p1.x) / len;
      const uy = (dim.p2.y - dim.p1.y) / len;
      const nx = -uy;
      const ny = ux;
      const off = (dim.textPos.x - dim.p1.x) * nx + (dim.textPos.y - dim.p1.y) * ny;
      d1 = { x: dim.p1.x + nx * off, y: dim.p1.y + ny * off };
      d2 = { x: dim.p2.x + nx * off, y: dim.p2.y + ny * off };
    }
    const mid = midpoint(d1, d2);
    return {
      d1,
      d2,
      textCenter: mid,
      linearAxis,
      segments: [
        [dim.p1, d1],
        [dim.p2, d2],
        [d1, d2],
      ],
    };
  }

  if (dim.subtype === 'radius' || dim.subtype === 'diameter') {
    const segs: Array<[Point2D, Point2D]> = [];
    if (dim.subtype === 'diameter') {
      const opp = { x: 2 * dim.p1.x - dim.p2.x, y: 2 * dim.p1.y - dim.p2.y };
      segs.push([opp, dim.p2]);
    } else {
      segs.push([dim.p1, dim.p2]);
    }
    segs.push([dim.p2, dim.textPos]);
    return { segments: segs, textCenter: dim.textPos };
  }

  if (dim.subtype === 'angular' || dim.subtype === 'arcLength') {
    const vertex = dim.p3 ?? { x: 0, y: 0 };
    const r = Math.max(1e-3, dist(vertex, dim.textPos));
    const a1 = Math.atan2(dim.p1.y - vertex.y, dim.p1.x - vertex.x);
    const a2 = Math.atan2(dim.p2.y - vertex.y, dim.p2.x - vertex.x);
    if (dim.subtype === 'arcLength') {
      const sw = arcSweep(a1, a2);
      const midA = a1 + sw / 2;
      const ext1 = polarPoint(vertex, r, a1);
      const ext2 = polarPoint(vertex, r, a2);
      return {
        segments: [
          [dim.p1, ext1],
          [dim.p2, ext2],
        ],
        textCenter: polarPoint(vertex, r, midA),
      };
    }
    let sw = a2 - a1;
    while (sw <= -Math.PI) sw += Math.PI * 2;
    while (sw > Math.PI) sw -= Math.PI * 2;
    const midA = a1 + sw / 2;
    return {
      segments: [
        [vertex, dim.p1],
        [vertex, dim.p2],
      ],
      textCenter: polarPoint(vertex, r, midA),
    };
  }

  return {
    segments: [[dim.p1, dim.textPos]],
    textCenter: dim.textPos,
  };
}

export interface ResolvedDimensionStyle {
  textHeight: number;
  textStyleId?: string;
  arrowSize: number;
  arrowStyle: DimensionArrowStyle;
  arrowStyle2: DimensionArrowStyle;
  leaderArrowStyle: DimensionArrowStyle;
  extLineOffset: number;
  extLineExtend: number;
  dimLineExtendBeyondTicks: number;
  dimLineGap: number;
  baselineSpacing: number;
  fixedExtLineLength: boolean;
  fixedExtLineLen: number;
  centerMarkMode: DimensionCenterMarkMode;
  centerMarkSize: number;
  precision: number;
  decimalSeparator: '.' | ',';
  unitFormat: LinearUnitFormat;
  unitSuffix: string;
  scaleFactor: number;
  overallScale: number;
  zeroSuppressionLeading: boolean;
  zeroSuppressionTrailing: boolean;
  angularFormat?: AngularUnitFormat;
  angularPrecision: number;
  color: string;
  dimLineColor: string;
  extLineColor: string;
  textColor: string;
  textPlacement: 'above' | 'centered' | 'below';
  textRotation: 'aligned' | 'horizontal' | 'custom';
  textRotationDeg: number;
  textOffset: number;
  textBackgroundMask: boolean;
  textBackgroundColor?: string;
  fitMode: DimensionFitMode;
  suppressDimLine1: boolean;
  suppressDimLine2: boolean;
  suppressExtLine1: boolean;
  suppressExtLine2: boolean;
  flipArrows: boolean;
  alternateUnits: boolean;
  alternateMultiplier?: number;
  alternateSuffix?: string;
  alternatePrecision?: number;
  alternateFormat?: LinearUnitFormat;
  alternatePlacement: 'after' | 'below';
  toleranceMode: DimensionToleranceMode;
  toleranceUpper: number;
  toleranceLower: number;
  tolerancePrecision: number;
  toleranceHeightScale: number;
  toleranceVerticalPos: 'top' | 'middle' | 'bottom';
  textPrefix: string;
  textSuffix: string;
}

const FALLBACK_DIM_STYLE: DimensionStyle = {
  id: 'fallback',
  name: 'Standard',
  textHeight: 16,
  arrowSize: 10,
  extLineOffset: 4,
  extLineExtend: 6,
  dimLineGap: 4,
  precision: 2,
  decimalSeparator: '.',
  unitFormat: 'Decimal',
  unitSuffix: '',
  scaleFactor: 1,
  color: '#22d3ee',
  textPlacement: 'centered',
};

function applyDecimalZeroSuppression(
  valStr: string,
  sep: '.' | ',',
  suppressLeading: boolean,
  suppressTrailing: boolean
): string {
  if (!suppressLeading && !suppressTrailing) return valStr;
  const escSep = sep === ',' ? ',' : '\\.';
  return valStr.replace(new RegExp(`(-?)(\\d*)(?:${escSep}(\\d+))?`), (_m, sign, intPart, fracPart) => {
    let iPart = intPart ?? '';
    let fPart = fracPart ?? '';
    if (suppressLeading && iPart === '0' && fPart.length > 0) {
      iPart = '';
    }
    if (suppressTrailing && fPart.length > 0) {
      fPart = fPart.replace(/0+$/, '');
    }
    if (fPart.length > 0) {
      return `${sign}${iPart}${sep}${fPart}`;
    }
    return `${sign}${iPart || '0'}`;
  });
}

export function resolveEffectiveDimStyle(
  dim: DimensionEntity,
  baseStyle?: DimensionStyle
): ResolvedDimensionStyle {
  const s = baseStyle || FALLBACK_DIM_STYLE;
  const baseColor = dim.color && dim.color !== 'BYLAYER' && dim.color !== 'BYBLOCK' ? dim.color : s.color || '#22d3ee';
  const primaryArrow = dim.arrowStyle ?? s.arrowStyle ?? 'closed';
  const precision = dim.precision ?? s.precision;
  return {
    textHeight: dim.textHeight ?? s.textHeight,
    textStyleId: dim.textStyleId ?? s.textStyleId,
    arrowSize: dim.arrowSize ?? s.arrowSize,
    arrowStyle: primaryArrow,
    arrowStyle2: dim.arrowStyle2 ?? s.arrowStyle2 ?? primaryArrow,
    leaderArrowStyle: dim.leaderArrowStyle ?? s.leaderArrowStyle ?? primaryArrow,
    extLineOffset: dim.extLineOffset ?? s.extLineOffset,
    extLineExtend: dim.extLineExtend ?? s.extLineExtend,
    dimLineExtendBeyondTicks: dim.dimLineExtendBeyondTicks ?? s.dimLineExtendBeyondTicks ?? 0,
    dimLineGap: dim.dimLineGap ?? s.dimLineGap,
    baselineSpacing: dim.baselineSpacing ?? s.baselineSpacing ?? Math.max(s.textHeight * 2.5, 1),
    fixedExtLineLength: dim.fixedExtLineLength ?? Boolean(s.fixedExtLineLength),
    fixedExtLineLen: dim.fixedExtLineLen ?? s.fixedExtLineLen ?? Math.max(s.extLineExtend * 4, s.textHeight * 3),
    centerMarkMode: dim.centerMarkMode ?? s.centerMarkMode ?? 'mark',
    centerMarkSize: dim.centerMarkSize ?? s.centerMarkSize ?? Math.max(s.arrowSize * 0.75, 1),
    precision,
    decimalSeparator: dim.decimalSeparator ?? s.decimalSeparator,
    unitFormat: dim.unitFormat ?? s.unitFormat,
    unitSuffix: s.unitSuffix,
    scaleFactor: dim.scaleFactor ?? s.scaleFactor,
    overallScale: Math.max(0.01, dim.overallScale ?? s.overallScale ?? 1),
    zeroSuppressionLeading: dim.zeroSuppressionLeading ?? Boolean(s.zeroSuppressionLeading),
    zeroSuppressionTrailing: dim.zeroSuppressionTrailing ?? Boolean(s.zeroSuppressionTrailing),
    angularFormat: dim.angularFormat ?? s.angularFormat,
    angularPrecision: dim.angularPrecision ?? s.angularPrecision ?? precision,
    color: baseColor,
    dimLineColor: dim.dimLineColor || s.dimLineColor || baseColor,
    extLineColor: dim.extLineColor || s.extLineColor || baseColor,
    textColor: dim.textColor || s.textColor || baseColor,
    textPlacement: dim.textPlacement ?? s.textPlacement ?? 'centered',
    textRotation: dim.textRotation ?? s.textRotation ?? 'aligned',
    textRotationDeg: dim.textRotationDeg ?? s.textRotationDeg ?? 0,
    textOffset: dim.textOffset ?? s.textOffset ?? 0,
    textBackgroundMask: dim.textBackgroundMask ?? Boolean(s.textBackgroundMask),
    textBackgroundColor: dim.textBackgroundColor ?? s.textBackgroundColor,
    fitMode: dim.fitMode ?? s.fitMode ?? 'best',
    suppressDimLine1: dim.suppressDimLine1 ?? Boolean(s.suppressDimLine1),
    suppressDimLine2: dim.suppressDimLine2 ?? Boolean(s.suppressDimLine2),
    suppressExtLine1: dim.suppressExtLine1 ?? Boolean(s.suppressExtLine1),
    suppressExtLine2: dim.suppressExtLine2 ?? Boolean(s.suppressExtLine2),
    flipArrows: dim.flipArrows ?? Boolean(s.flipArrows),
    alternateUnits: dim.alternateUnits ?? Boolean(s.alternateUnits),
    alternateMultiplier: dim.alternateMultiplier ?? s.alternateMultiplier,
    alternateSuffix: dim.alternateSuffix ?? s.alternateSuffix,
    alternatePrecision: dim.alternatePrecision ?? s.alternatePrecision,
    alternateFormat: dim.alternateFormat ?? s.alternateFormat,
    alternatePlacement: dim.alternatePlacement ?? s.alternatePlacement ?? 'after',
    toleranceMode: dim.toleranceMode ?? s.toleranceMode ?? 'none',
    toleranceUpper: dim.toleranceUpper ?? s.toleranceUpper ?? 0.5,
    toleranceLower: dim.toleranceLower ?? s.toleranceLower ?? 0.5,
    tolerancePrecision: dim.tolerancePrecision ?? s.tolerancePrecision ?? precision,
    toleranceHeightScale: dim.toleranceHeightScale ?? s.toleranceHeightScale ?? 0.75,
    toleranceVerticalPos: dim.toleranceVerticalPos ?? s.toleranceVerticalPos ?? 'middle',
    textPrefix: dim.textPrefix ?? s.textPrefix ?? '',
    textSuffix: dim.textSuffix ?? s.textSuffix ?? '',
  };
}

export function formatDimensionText(
  dim: DimensionEntity,
  style: DimensionStyle,
  docUnits: UnitName = 'mm',
  settings?: Partial<DraftingSettings>
): string {
  if (dim.overrideText === ' ') {
    return '';
  }
  const eff = resolveEffectiveDimStyle(dim, style);
  const rawMeas = computeDimensionMeasurement(dim);

  let measuredStr: string;
  if (dim.subtype === 'angular') {
    const angFmt = eff.angularFormat || settings?.angularUnitFormat || 'DecimalDegrees';
    const angPrec = eff.angularPrecision ?? eff.precision;
    if (angFmt !== 'DecimalDegrees') {
      measuredStr = formatAngleValue(rawMeas, {
        angularUnitFormat: angFmt,
        angularPrecision: angPrec,
      });
    } else {
      let angStr = rawMeas.toFixed(angPrec);
      if (eff.decimalSeparator === ',') angStr = angStr.replace('.', ',');
      angStr = applyDecimalZeroSuppression(
        angStr,
        eff.decimalSeparator,
        eff.zeroSuppressionLeading,
        eff.zeroSuppressionTrailing
      );
      measuredStr = `${angStr}°`;
    }
  } else {
    const raw = rawMeas * eff.scaleFactor;
    const effectiveUnits: UnitName = docUnits;
    const fmtOpts = {
      units: effectiveUnits,
      linearUnitFormat: eff.unitFormat,
      precision: eff.precision,
      fractionPrecision: settings?.fractionPrecision ?? 16,
      decimalSeparator: eff.decimalSeparator,
      includeUnitSuffix: false,
    };
    const formatNum = (val: number) => {
      const formatted = formatLinearValue(val, fmtOpts);
      if (eff.unitFormat === 'Decimal') {
        return applyDecimalZeroSuppression(
          formatted,
          eff.decimalSeparator,
          eff.zeroSuppressionLeading,
          eff.zeroSuppressionTrailing
        );
      }
      return formatted;
    };
    const numStr = formatNum(raw);
    const suffix =
      (eff.unitFormat === 'Architectural' || eff.unitFormat === 'Engineering') &&
      eff.unitSuffix.trim() === ''
        ? ''
        : eff.unitSuffix;

    let primary = `${numStr}${suffix}`;
    const tolPrec = eff.tolerancePrecision ?? eff.precision;
    const formatTol = (v: number) => {
      let s = Math.abs(v).toFixed(tolPrec);
      if (eff.decimalSeparator === ',') s = s.replace('.', ',');
      return applyDecimalZeroSuppression(
        s,
        eff.decimalSeparator,
        eff.zeroSuppressionLeading,
        eff.zeroSuppressionTrailing
      );
    };

    if (eff.toleranceMode === 'limits') {
      const hiStr = formatNum(raw + eff.toleranceUpper);
      const loStr = formatNum(raw - eff.toleranceLower);
      primary = `${loStr}${suffix}–${hiStr}${suffix}`;
    } else if (eff.toleranceMode === 'symmetrical') {
      primary = `${primary} ±${formatTol(eff.toleranceUpper)}`;
    } else if (eff.toleranceMode === 'deviation') {
      primary = `${primary} +${formatTol(eff.toleranceUpper)}/-${formatTol(eff.toleranceLower)}`;
    }

    if (dim.subtype === 'radius') primary = `R${primary}`;
    else if (dim.subtype === 'diameter') primary = `Ø${primary}`;
    else if (dim.subtype === 'arcLength') primary = `⌒${primary}`;

    if (eff.alternateUnits) {
      const altMult = eff.alternateMultiplier ?? (docUnits === 'in' || docUnits === 'ft' ? 25.4 : 0.0393700787);
      const altPrec = eff.alternatePrecision ?? 2;
      const altSuffix = eff.alternateSuffix ?? (docUnits === 'in' || docUnits === 'ft' ? ' mm' : '"');
      let altStr = (raw * altMult).toFixed(altPrec);
      if (eff.decimalSeparator === ',') altStr = altStr.replace('.', ',');
      altStr = applyDecimalZeroSuppression(
        altStr,
        eff.decimalSeparator,
        eff.zeroSuppressionLeading,
        eff.zeroSuppressionTrailing
      );
      primary = `${primary} [${altStr}${altSuffix}]`;
    }
    measuredStr = primary;
  }

  if (dim.overrideText !== undefined && dim.overrideText.trim() !== '') {
    const body = dim.overrideText.includes('<>')
      ? dim.overrideText.replace(/<>/g, measuredStr)
      : dim.overrideText;
    return `${eff.textPrefix}${body}${eff.textSuffix}`;
  }

  return `${eff.textPrefix}${measuredStr}${eff.textSuffix}`;
}

export function syncAssociativeDimensions(entities: CadEntity[]): CadEntity[] {
  let hasAssoc = false;
  for (let i = 0; i < entities.length; i++) {
    const e = entities[i];
    if (e.type === 'dimension' && e.associativeRefs && e.associativeRefs.length > 0) {
      hasAssoc = true;
      break;
    }
  }
  if (!hasAssoc) return entities;

  const byId = new Map<string, CadEntity>();
  for (const e of entities) byId.set(e.id, e);

  return entities.map((e) => {
    if (e.type !== 'dimension' || !e.associativeRefs || e.associativeRefs.length === 0) return e;
    let updated = { ...e };
    for (const ref of e.associativeRefs) {
      const target = byId.get(ref.entityId);
      if (!target) continue;
      const grips = getEntityGrips(target);
      const pt = grips[ref.gripIndex];
      if (!pt) continue;
      if (ref.anchorRole === 'p1') updated.p1 = pt;
      if (ref.anchorRole === 'p2') updated.p2 = pt;
      if (ref.anchorRole === 'p3') updated.p3 = pt;
    }
    return updated;
  });
}

export function polygonShoelaceArea(pts: Point2D[]): number {
  if (pts.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const p1 = pts[i];
    const p2 = pts[(i + 1) % pts.length];
    sum += p1.x * p2.y - p2.x * p1.y;
  }
  return Math.abs(sum) / 2;
}

export interface EntityGeometricSummary {
  length?: number;
  area?: number;
  angleDeg?: number;
  width?: number;
  height?: number;
  deltaX?: number;
  deltaY?: number;
  startPoint?: Point2D;
  endPoint?: Point2D;
  centerPoint?: Point2D;
}

export function getEntityGeometricSummary(
  entity: CadEntity,
  blocks?: Record<string, BlockDefinition>
): EntityGeometricSummary {
  const b = getEntityBBox(entity, blocks);
  const bboxW = entity.type === 'xline' || entity.type === 'ray' ? undefined : Math.abs(b.maxX - b.minX);
  const bboxH = entity.type === 'xline' || entity.type === 'ray' ? undefined : Math.abs(b.maxY - b.minY);

  switch (entity.type) {
    case 'line': {
      const dx = entity.p2.x - entity.p1.x;
      const dy = entity.p2.y - entity.p1.y;
      return {
        length: Math.hypot(dx, dy),
        angleDeg: normalizeAngle(Math.atan2(dy, dx)) * (180 / Math.PI),
        deltaX: dx,
        deltaY: dy,
        width: bboxW,
        height: bboxH,
        startPoint: entity.p1,
        endPoint: entity.p2,
        centerPoint: midpoint(entity.p1, entity.p2),
      };
    }
    case 'polyline': {
      const segs = getEntitySegments(entity);
      const length = segs.reduce((acc, [a, c]) => acc + dist(a, c), 0);
      const area = entity.closed && entity.points.length >= 3 ? polygonShoelaceArea(entity.points) : undefined;
      return {
        length,
        area,
        width: bboxW,
        height: bboxH,
        startPoint: entity.points[0],
        endPoint: entity.points[entity.points.length - 1],
        centerPoint: { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 },
      };
    }
    case 'mline': {
      const len = entity.points.reduce(
        (acc, pt, idx) => (idx > 0 ? acc + dist(entity.points[idx - 1], pt) : acc),
        0
      );
      const area = entity.closed && entity.points.length >= 3 ? polygonShoelaceArea(entity.points) : undefined;
      return {
        length: len,
        area,
        width: bboxW,
        height: bboxH,
        startPoint: entity.points[0],
        endPoint: entity.points[entity.points.length - 1],
      };
    }
    case 'xline':
    case 'ray': {
      return {
        angleDeg: radToDeg(normalizeAngle(Math.atan2(entity.direction.y, entity.direction.x))),
        startPoint: entity.origin,
      };
    }
    case 'circle':
      return {
        length: 2 * Math.PI * entity.radius,
        area: Math.PI * entity.radius * entity.radius,
        width: entity.radius * 2,
        height: entity.radius * 2,
        centerPoint: entity.center,
      };
    case 'arc': {
      const sweep = arcSweep(entity.startAngle, entity.endAngle);
      const pStart = polarPoint(entity.center, entity.radius, entity.startAngle);
      const pEnd = polarPoint(entity.center, entity.radius, entity.endAngle);
      return {
        length: entity.radius * sweep,
        area: 0.5 * entity.radius * entity.radius * sweep,
        angleDeg: radToDeg(sweep),
        width: bboxW,
        height: bboxH,
        startPoint: pStart,
        endPoint: pEnd,
        centerPoint: entity.center,
      };
    }
    case 'ellipse': {
      const a = Math.max(entity.rx, entity.ry);
      const c = Math.min(entity.rx, entity.ry);
      const h = ((a - c) * (a - c)) / Math.max(1e-9, (a + c) * (a + c));
      const approxCirc = Math.PI * (a + c) * (1 + (3 * h) / (10 + Math.sqrt(Math.max(0, 4 - 3 * h))));
      return {
        length: approxCirc,
        area: Math.PI * entity.rx * entity.ry,
        angleDeg: radToDeg(normalizeAngle(entity.rotation)),
        width: bboxW,
        height: bboxH,
        centerPoint: entity.center,
      };
    }
    case 'rect': {
      const w = Math.abs(entity.p2.x - entity.p1.x);
      const h = Math.abs(entity.p2.y - entity.p1.y);
      return {
        length: 2 * (w + h),
        area: w * h,
        angleDeg: entity.rotation ? radToDeg(normalizeAngle(entity.rotation)) : 0,
        width: w,
        height: h,
        startPoint: entity.p1,
        endPoint: entity.p2,
        centerPoint: midpoint(entity.p1, entity.p2),
      };
    }
    case 'polygon': {
      const verts = getPolygonVertices(entity);
      let len = 0;
      for (let i = 0; i < verts.length; i++) {
        len += dist(verts[i], verts[(i + 1) % verts.length]);
      }
      return {
        length: len,
        area: polygonShoelaceArea(verts),
        angleDeg: radToDeg(normalizeAngle(entity.rotation)),
        width: bboxW,
        height: bboxH,
        centerPoint: entity.center,
      };
    }
    case 'spline': {
      const pts = getSplinePoints(entity, 12);
      let len = 0;
      for (let i = 0; i < pts.length - 1; i++) len += dist(pts[i], pts[i + 1]);
      return {
        length: len,
        area: entity.closed && pts.length >= 3 ? polygonShoelaceArea(pts) : undefined,
        width: bboxW,
        height: bboxH,
        startPoint: entity.controlPoints[0],
        endPoint: entity.controlPoints[entity.controlPoints.length - 1],
      };
    }
    case 'hatch': {
      let len = 0;
      for (let i = 0; i < entity.boundary.length; i++) {
        len += dist(entity.boundary[i], entity.boundary[(i + 1) % entity.boundary.length]);
      }
      return {
        length: len,
        area: polygonShoelaceArea(entity.boundary),
        angleDeg: entity.angle,
        width: bboxW,
        height: bboxH,
        centerPoint: { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 },
      };
    }
    case 'point':
      return {
        centerPoint: entity.position,
        width: 0,
        height: 0,
      };
    case 'text':
    case 'mtext':
    case 'attdef':
      return {
        angleDeg: entity.rotation,
        width: bboxW,
        height: bboxH,
        startPoint: entity.position,
      };
    case 'blockref':
      return {
        angleDeg: entity.rotation,
        width: bboxW,
        height: bboxH,
        centerPoint: entity.position,
      };
    case 'leader': {
      let len = 0;
      for (let i = 0; i < entity.points.length - 1; i++) {
        len += dist(entity.points[i], entity.points[i + 1]);
      }
      if (entity.branches) {
        for (const br of entity.branches) {
          for (let i = 0; i < br.length - 1; i++) {
            len += dist(br[i], br[i + 1]);
          }
        }
      }
      return {
        length: len,
        width: bboxW,
        height: bboxH,
        startPoint: entity.points[0],
        endPoint: entity.points[entity.points.length - 1],
      };
    }
    case 'table': {
      const w = bboxW ?? Math.abs(b.maxX - b.minX);
      const h = bboxH ?? Math.abs(b.maxY - b.minY);
      return {
        width: w,
        height: h,
        area: w * h,
        startPoint: entity.position,
      };
    }
    case 'dimension': {
      const geom = getDimensionGeometry(entity);
      const dx = entity.p2.x - entity.p1.x;
      const dy = entity.p2.y - entity.p1.y;
      return {
        length: computeDimensionMeasurement(entity),
        angleDeg:
          entity.subtype === 'linear' || entity.subtype === 'aligned'
            ? radToDeg(normalizeAngle(Math.atan2(dy, dx)))
            : undefined,
        deltaX: dx,
        deltaY: dy,
        width: bboxW,
        height: bboxH,
        startPoint: entity.p1,
        endPoint: entity.p2,
        centerPoint: geom.textCenter,
      };
    }
  }
}

export interface DetectedClosedLoop {
  vertices: Point2D[];
  area: number;
  perimeter: number;
  isRectangle: boolean;
  rectWidth?: number;
  rectHeight?: number;
}

export function detectClosedLoopsFromEntities(
  entities: CadEntity[],
  tolerance = 0.5
): DetectedClosedLoop[] {
  const segs: Array<[Point2D, Point2D]> = [];
  for (const ent of entities) {
    if (ent.type === 'line') {
      if (dist(ent.p1, ent.p2) > 1e-4) segs.push([ent.p1, ent.p2]);
    } else if (ent.type === 'polyline' && !ent.closed) {
      for (let i = 0; i < ent.points.length - 1; i++) {
        if (dist(ent.points[i], ent.points[i + 1]) > 1e-4) {
          segs.push([ent.points[i], ent.points[i + 1]]);
        }
      }
    }
  }
  if (segs.length < 3) return [];

  // Cluster endpoints within tolerance into canonical nodes
  const nodes: Point2D[] = [];
  const getNode = (pt: Point2D): number => {
    for (let i = 0; i < nodes.length; i++) {
      if (dist(nodes[i], pt) <= tolerance) return i;
    }
    nodes.push(pt);
    return nodes.length - 1;
  };

  interface Edge {
    u: number;
    v: number;
    used: boolean;
  }
  const edges: Edge[] = [];
  const adj = new Map<number, number[]>();
  const addAdj = (node: number, edgeIdx: number) => {
    const arr = adj.get(node);
    if (arr) arr.push(edgeIdx);
    else adj.set(node, [edgeIdx]);
  };

  for (const [a, b] of segs) {
    const u = getNode(a);
    const v = getNode(b);
    if (u === v) continue;
    const ei = edges.length;
    edges.push({ u, v, used: false });
    addAdj(u, ei);
    addAdj(v, ei);
  }

  const loops: DetectedClosedLoop[] = [];
  for (let startEdge = 0; startEdge < edges.length; startEdge++) {
    if (edges[startEdge].used) continue;
    // Follow simple degree-2 chains cleanly (or greedily trace cycle back to startNode)
    const startNode = edges[startEdge].u;
    let currNode = edges[startEdge].v;
    edges[startEdge].used = true;
    const cycleNodes: number[] = [startNode, currNode];
    const visitedNodes = new Set<number>([startNode, currNode]);
    let closed = false;

    while (cycleNodes.length <= edges.length + 1) {
      if (currNode === startNode && cycleNodes.length >= 4) {
        closed = true;
        break;
      }
      const inc = (adj.get(currNode) || []).filter((ei) => !edges[ei].used);
      if (inc.length === 0) break;
      // Prefer closing back to startNode when >= 3 segments traversed
      let chosen = -1;
      for (const ei of inc) {
        const other = edges[ei].u === currNode ? edges[ei].v : edges[ei].u;
        if (other === startNode && cycleNodes.length >= 3) {
          chosen = ei;
          break;
        }
      }
      if (chosen === -1) {
        for (const ei of inc) {
          const other = edges[ei].u === currNode ? edges[ei].v : edges[ei].u;
          if (!visitedNodes.has(other)) {
            chosen = ei;
            break;
          }
        }
      }
      if (chosen === -1) break;
      edges[chosen].used = true;
      const nextNode = edges[chosen].u === currNode ? edges[chosen].v : edges[chosen].u;
      if (nextNode === startNode) {
        closed = true;
        break;
      }
      cycleNodes.push(nextNode);
      visitedNodes.add(nextNode);
      currNode = nextNode;
    }

    if (closed && cycleNodes.length >= 3) {
      const verts = cycleNodes.map((ni) => nodes[ni]);
      const area = polygonShoelaceArea(verts);
      if (area > 1e-4) {
        let perimeter = 0;
        for (let i = 0; i < verts.length; i++) {
          perimeter += dist(verts[i], verts[(i + 1) % verts.length]);
        }
        let isRectangle = false;
        let rectWidth: number | undefined;
        let rectHeight: number | undefined;
        if (verts.length === 4) {
          const d01 = dist(verts[0], verts[1]);
          const d12 = dist(verts[1], verts[2]);
          const d23 = dist(verts[2], verts[3]);
          const d30 = dist(verts[3], verts[0]);
          const diag1 = dist(verts[0], verts[2]);
          const diag2 = dist(verts[1], verts[3]);
          const tolLen = Math.max(tolerance * 2, Math.max(d01, d12) * 1e-3);
          if (
            Math.abs(d01 - d23) <= tolLen &&
            Math.abs(d12 - d30) <= tolLen &&
            Math.abs(diag1 - diag2) <= tolLen
          ) {
            isRectangle = true;
            rectWidth = d01;
            rectHeight = d12;
          }
        }
        loops.push({ vertices: verts, area, perimeter, isRectangle, rectWidth, rectHeight });
      }
    }
  }

  return loops;
}

export interface SelectionGeometricSummary {
  count: number;
  typeCounts: Record<string, number>;
  totalLength: number;
  directArea: number;
  closedLoops: DetectedClosedLoop[];
  closedLoopArea: number;
  totalEffectiveArea: number;
  bbox: BBox | null;
  bboxWidth: number;
  bboxHeight: number;
}

export function getSelectionGeometricSummary(
  entities: CadEntity[],
  blocks?: Record<string, BlockDefinition>
): SelectionGeometricSummary {
  const typeCounts: Record<string, number> = {};
  let totalLength = 0;
  let directArea = 0;
  for (const ent of entities) {
    typeCounts[ent.type] = (typeCounts[ent.type] || 0) + 1;
    const s = getEntityGeometricSummary(ent, blocks);
    if (s.length !== undefined) totalLength += s.length;
    if (s.area !== undefined) directArea += s.area;
  }
  const closedLoops = detectClosedLoopsFromEntities(entities);
  const closedLoopArea = closedLoops.reduce((acc, lp) => acc + lp.area, 0);
  const bbox = getDocumentBBox(entities, blocks);
  return {
    count: entities.length,
    typeCounts,
    totalLength,
    directArea,
    closedLoops,
    closedLoopArea,
    totalEffectiveArea: directArea + closedLoopArea,
    bbox,
    bboxWidth: bbox ? Math.max(0, bbox.maxX - bbox.minX) : 0,
    bboxHeight: bbox ? Math.max(0, bbox.maxY - bbox.minY) : 0,
  };
}

/**
 * Adds a new arrow branch arm connecting a picked tip point to the leader's landing elbow.
 */
export function addBranchToLeader(leader: LeaderEntity, newTip: Point2D, elbowPt?: Point2D): LeaderEntity {
  const anchor =
    leader.points.length >= 2
      ? leader.points[leader.points.length - 2]
      : leader.points[0] || newTip;
  const landing = leader.points[leader.points.length - 1] || anchor;
  const branch = elbowPt ? [newTip, elbowPt, landing] : [newTip, anchor];
  return {
    ...leader,
    isMulti: true,
    branches: [...(leader.branches || []), branch],
  };
}

/**
 * Removes an extra leader branch arm (or the last branch if branchIndex is omitted).
 */
export function removeBranchFromLeader(leader: LeaderEntity, branchIndex?: number): LeaderEntity {
  const existing = leader.branches || [];
  if (existing.length === 0) return leader;
  const idx =
    branchIndex !== undefined && branchIndex >= 0 && branchIndex < existing.length
      ? branchIndex
      : existing.length - 1;
  const nextBranches = existing.filter((_, i) => i !== idx);
  return {
    ...leader,
    branches: nextBranches.length > 0 ? nextBranches : undefined,
  };
}

/**
 * Computes effective annotation visual multiplier based on entity annotative flags and active CANNOSCALE.
 */
export function resolveEntityAnnoScaleFactor(
  ent: CadEntity,
  doc: DrawingDocument,
  viewportAnnoRatio?: number
): number {
  if (!ent.annotative) return 1;
  const activeRatio = Math.max(0.01, viewportAnnoRatio || doc.settings.annoScaleRatio || 1);
  if (activeRatio === 1) return 1;
  // Paper size * activeRatio produces consistent world size in Model Space
  return Math.max(0.05, Math.min(500, activeRatio / 10));
}

export function shouldDisplayAnnotativeEntity(
  ent: CadEntity,
  doc: DrawingDocument
): boolean {
  if (!ent.annotative) return true;
  if (doc.settings.annoAllVisible !== false) return true;
  const activeName = doc.settings.annoScale || '1:1';
  if (!ent.annoScales || ent.annoScales.length === 0) return true;
  return ent.annoScales.includes(activeName);
}

export function getLinetypeDashPattern(
  doc: DrawingDocument,
  ent: CadEntity,
  layer?: Layer
): number[] {
  const rawName =
    ent.linetype === 'BYLAYER' || ent.linetype === 'BYBLOCK'
      ? layer?.rawLinetype || layer?.linetype || 'Continuous'
      : ent.rawLinetype || ent.linetype;
  const def = (doc.linetypeDefs || []).find((d) => d.name.toUpperCase() === rawName.toUpperCase());
  if (def && def.dashes.length > 0) return def.dashes;
  const fallback = doc.linetypes?.[rawName.toUpperCase()];
  if (fallback && fallback.length > 0) return fallback.map((v) => Math.max(1, Math.abs(v)));
  switch (rawName) {
    case 'Dashed':
      return [12, 6];
    case 'Hidden':
      return [6, 4];
    case 'Center':
      return [18, 4, 4, 4];
    case 'DashDot':
      return [12, 4, 1.5, 4];
    case 'Phantom':
      return [18, 4, 3, 4, 3, 4];
    default:
      return [];
  }
}


