import type {
  ArcEntity,
  BlockDefinition,
  BlockRefEntity,
  BBox,
  CadEntity,
  CircleEntity,
  DimensionEntity,
  DimensionStyle,
  EllipseEntity,
  LineEntity,
  MLineEntity,
  Point2D,
  PolygonEntity,
  PolylineEntity,
  RectEntity,
  SplineEntity,
  ViewportCamera,
} from './types';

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

export function getEntitySegments(entity: CadEntity): Array<[Point2D, Point2D]> {
  switch (entity.type) {
    case 'line':
      return [[entity.p1, entity.p2]];
    case 'polyline': {
      const segs: Array<[Point2D, Point2D]> = [];
      for (let i = 0; i < entity.points.length - 1; i++) {
        segs.push([entity.points[i], entity.points[i + 1]]);
      }
      if (entity.closed && entity.points.length > 2) {
        segs.push([entity.points[entity.points.length - 1], entity.points[0]]);
      }
      return segs;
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
      const segs: Array<[Point2D, Point2D]> = [];
      for (let i = 0; i < entity.points.length - 1; i++) {
        segs.push([entity.points[i], entity.points[i + 1]]);
      }
      return segs;
    }
    default:
      return [];
  }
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
  const shared = {
    color: inheritedColor,
    layerId: inheritedLayer,
    linetype: inheritedLinetype,
    lineweight: inheritedLineweight,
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
        transparency: child.transparency,
        ...shared,
        type: 'polyline',
        points: getRectVertices(child).map(mapPt),
        closed: true,
      };
    case 'polygon':
      return {
        id: child.id,
        transparency: child.transparency,
        ...shared,
        type: 'polyline',
        points: getPolygonVertices(child).map(mapPt),
        closed: true,
      };
    case 'circle':
      if (Math.abs(Math.abs(sx) - Math.abs(sy)) > 1e-4) {
        return {
          id: child.id,
          transparency: child.transparency,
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
    case 'hatch':
      return {
        ...child,
        ...shared,
        boundary: child.boundary.map(mapPt),
        ...(child.holes ? { holes: child.holes.map((h) => h.map(mapPt)) } : {}),
        scale: Math.max(0.05, child.scale * ((Math.abs(sx) + Math.abs(sy)) / 2)),
        angle: child.angle + rotDeg,
      };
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
    case 'leader':
      return {
        ...child,
        ...shared,
        points: child.points.map(mapPt),
        textHeight: Math.max(0.01, child.textHeight * Math.abs(sy)),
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
      return expandPoints(entity.boundary);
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
      let minX = Infinity,
        minY = Infinity,
        maxX = -Infinity,
        maxY = -Infinity;
      let hasChild = false;
      for (const child of def.entities) {
        if (child.type === 'xline' || child.type === 'ray') continue;
        const transformed = transformEntityForBlock(child, entity, def.basePoint);
        const b = getEntityBBox(transformed, blocks, depth + 1);
        minX = Math.min(minX, b.minX);
        minY = Math.min(minY, b.minY);
        maxX = Math.max(maxX, b.maxX);
        maxY = Math.max(maxY, b.maxY);
        hasChild = true;
      }
      if (!hasChild || !isFinite(minX)) {
        return {
          minX: entity.position.x,
          minY: entity.position.y,
          maxX: entity.position.x,
          maxY: entity.position.y,
        };
      }
      return { minX, minY, maxX, maxY };
    }
    case 'dimension':
      return expandPoints([entity.p1, entity.p2, entity.textPos, ...(entity.p3 ? [entity.p3] : [])]);
    case 'leader':
      return expandPoints(entity.points);
  }
}

const EMPTY_BLOCKS_REF: Record<string, BlockDefinition> = {};
const bboxCache = new WeakMap<object, WeakMap<CadEntity, BBox>>();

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
    minX = Math.min(minX, b.minX);
    minY = Math.min(minY, b.minY);
    maxX = Math.max(maxX, b.maxX);
    maxY = Math.max(maxY, b.maxY);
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
    if (entity.type === 'leader' && entity.text && entity.points.length > 0) {
      const last = entity.points[entity.points.length - 1];
      const w = Math.max(1, entity.text.length) * entity.textHeight * 0.65;
      const h = entity.textHeight * 0.8;
      const cx = Math.max(last.x, Math.min(p.x, last.x + w));
      const cy = Math.max(last.y - h, Math.min(p.y, last.y + h));
      minD = Math.min(minD, dist(p, { x: cx, y: cy }));
    }
    if (entity.type === 'hatch' && pointInPolygon(p, entity.boundary)) {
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
    default:
      return Infinity;
  }
}

export function hitTestEntities(
  p: Point2D,
  entities: CadEntity[],
  toleranceWorld: number,
  blocks?: Record<string, BlockDefinition>
): CadEntity | null {
  let best: CadEntity | null = null;
  let bestDist = toleranceWorld;
  for (let i = entities.length - 1; i >= 0; i--) {
    const ent = entities[i];
    if (ent.type === 'point' && ent.isDefpoint) continue;
    if (ent.type !== 'xline' && ent.type !== 'ray') {
      const b = getCachedEntityBBox(ent, blocks);
      if (
        b.maxX < p.x - bestDist ||
        b.minX > p.x + bestDist ||
        b.maxY < p.y - bestDist ||
        b.minY > p.y + bestDist
      ) {
        continue;
      }
    }
    const d = distanceToEntity(p, ent, blocks);
    if (d <= bestDist) {
      bestDist = d;
      best = ent;
    }
  }
  return best;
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
  return true;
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
      return [entity.p1, { x: entity.p2.x, y: entity.p1.y }, entity.p2, { x: entity.p1.x, y: entity.p2.y }];
    case 'polygon':
      return [entity.center, ...getPolygonVertices(entity)];
    case 'spline':
      return [...entity.controlPoints];
    case 'point':
    case 'text':
    case 'mtext':
    case 'blockref':
      return [entity.position];
    case 'hatch':
      return [...entity.boundary];
    case 'dimension':
      return [entity.p1, entity.p2, entity.textPos, ...(entity.p3 ? [entity.p3] : [])];
    case 'leader':
      return [...entity.points];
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
      if (gripIndex === 0) return { ...entity, p1: newPos };
      if (gripIndex === 2) return { ...entity, p2: newPos };
      if (gripIndex === 1) return { ...entity, p2: { ...entity.p2, x: newPos.x }, p1: { ...entity.p1, y: newPos.y } };
      return { ...entity, p1: { ...entity.p1, x: newPos.x }, p2: { ...entity.p2, y: newPos.y } };
    }
    case 'spline': {
      return { ...entity, controlPoints: entity.controlPoints.map((p, i) => (i === gripIndex ? newPos : p)) };
    }
    case 'point':
    case 'text':
    case 'mtext':
    case 'blockref':
      return { ...entity, position: newPos };
    case 'dimension': {
      if (gripIndex === 0) return { ...entity, p1: newPos };
      if (gripIndex === 1) return { ...entity, p2: newPos };
      if (gripIndex === 2) return { ...entity, textPos: newPos };
      if (gripIndex === 3 && entity.p3) return { ...entity, p3: newPos };
      return entity;
    }
    case 'leader':
      return { ...entity, points: entity.points.map((p, i) => (i === gripIndex ? newPos : p)) };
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
    case 'leader':
      return { ...entity, points: entity.points.map(mv) };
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
    case 'blockref':
      return { ...entity, position: mv(entity.position) };
    case 'hatch':
      return { ...entity, boundary: entity.boundary.map(mv) };
    case 'dimension':
      return {
        ...entity,
        p1: mv(entity.p1),
        p2: mv(entity.p2),
        textPos: mv(entity.textPos),
        p3: entity.p3 ? mv(entity.p3) : undefined,
      };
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
    case 'leader':
      return { ...entity, points: entity.points.map(rot) };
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
    case 'blockref':
      return { ...entity, position: rot(entity.position), rotation: entity.rotation + angleDeg };
    case 'hatch':
      return { ...entity, boundary: entity.boundary.map(rot) };
    case 'dimension':
      return {
        ...entity,
        p1: rot(entity.p1),
        p2: rot(entity.p2),
        textPos: rot(entity.textPos),
        p3: entity.p3 ? rot(entity.p3) : undefined,
      };
  }
}

export function scaleEntity<T extends CadEntity>(entity: T, base: Point2D, factor: number): T {
  const f = Math.max(0.0001, factor);
  const sc = (p: Point2D) => scalePoint(p, base, f);
  switch (entity.type) {
    case 'line':
      return { ...entity, p1: sc(entity.p1), p2: sc(entity.p2) };
    case 'polyline':
    case 'leader':
      return { ...entity, points: entity.points.map(sc) };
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
      return { ...entity, position: sc(entity.position), height: entity.height * f };
    case 'mtext':
      return { ...entity, position: sc(entity.position), height: entity.height * f, width: entity.width * f };
    case 'blockref':
      return { ...entity, position: sc(entity.position), scaleX: entity.scaleX * f, scaleY: entity.scaleY * f };
    case 'hatch':
      return { ...entity, boundary: entity.boundary.map(sc), scale: entity.scale * f };
    case 'dimension':
      return {
        ...entity,
        p1: sc(entity.p1),
        p2: sc(entity.p2),
        textPos: sc(entity.textPos),
        p3: entity.p3 ? sc(entity.p3) : undefined,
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
    case 'leader':
      return { ...entity, points: entity.points.map(mr) };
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
    case 'rect':
      return { ...entity, p1: mr(entity.p1), p2: mr(entity.p2) };
    case 'polygon':
      return { ...entity, center: mr(entity.center), rotation: 2 * lineAngle - entity.rotation };
    case 'spline':
      return { ...entity, controlPoints: entity.controlPoints.map(mr) };
    case 'point':
    case 'text':
    case 'mtext':
    case 'blockref':
      return { ...entity, position: mr(entity.position) };
    case 'hatch':
      return { ...entity, boundary: entity.boundary.map(mr) };
    case 'dimension':
      return {
        ...entity,
        p1: mr(entity.p1),
        p2: mr(entity.p2),
        textPos: mr(entity.textPos),
        p3: entity.p3 ? mr(entity.p3) : undefined,
      };
  }
}

export function stretchEntity<T extends CadEntity>(entity: T, box: BBox, delta: Point2D): T {
  const inBox = (p: Point2D) =>
    p.x >= box.minX && p.x <= box.maxX && p.y >= box.minY && p.y <= box.maxY;
  const st = (p: Point2D) => (inBox(p) ? add(p, delta) : p);
  switch (entity.type) {
    case 'line':
      return { ...entity, p1: st(entity.p1), p2: st(entity.p2) };
    case 'polyline':
    case 'mline':
    case 'leader':
      return { ...entity, points: entity.points.map(st) };
    case 'rect':
      return { ...entity, p1: st(entity.p1), p2: st(entity.p2) };
    case 'spline':
      return { ...entity, controlPoints: entity.controlPoints.map(st) };
    case 'hatch':
      return { ...entity, boundary: entity.boundary.map(st) };
    case 'dimension':
      return {
        ...entity,
        p1: st(entity.p1),
        p2: st(entity.p2),
        textPos: st(entity.textPos),
        p3: entity.p3 ? st(entity.p3) : undefined,
      };
    default: {
      const b = getEntityBBox(entity);
      const center = { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 };
      return inBox(center) ? translateEntity(entity, delta) : entity;
    }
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
    case 'rect': {
      const minX = Math.min(entity.p1.x, entity.p2.x);
      const maxX = Math.max(entity.p1.x, entity.p2.x);
      const minY = Math.min(entity.p1.y, entity.p2.y);
      const maxY = Math.max(entity.p1.y, entity.p2.y);
      const inside = sidePoint.x > minX && sidePoint.x < maxX && sidePoint.y > minY && sidePoint.y < maxY;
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
      if (entity.points.length < 2) return null;
      const firstDir = normalize(sub(entity.points[1], entity.points[0]));
      const firstN = perp(firstDir);
      const side = dot(sub(sidePoint, entity.points[0]), firstN) >= 0 ? 1 : -1;
      const mline: MLineEntity = {
        ...entity,
        type: 'mline',
        offset: distance * 2,
      };
      const [left, right] = getMLineEdges(mline);
      return {
        ...entity,
        id: createId('pline'),
        points: side > 0 ? left : right,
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

export function filletLines(
  l1: LineEntity,
  l2: LineEntity,
  radius: number
): { line1: LineEntity; line2: LineEntity; arc?: ArcEntity } | null {
  const inter = lineLineIntersection(l1.p1, l1.p2, l2.p1, l2.p2);
  if (!inter) return null;
  const corner = inter.point;

  // Choose the kept ends furthest from corner
  const end1 = dist(l1.p1, corner) > dist(l1.p2, corner) ? l1.p1 : l1.p2;
  const end2 = dist(l2.p1, corner) > dist(l2.p2, corner) ? l2.p1 : l2.p2;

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
  dist2: number
): { line1: LineEntity; line2: LineEntity; chamferLine?: LineEntity } | null {
  const inter = lineLineIntersection(l1.p1, l1.p2, l2.p1, l2.p2);
  if (!inter) return null;
  const corner = inter.point;
  const end1 = dist(l1.p1, corner) > dist(l1.p2, corner) ? l1.p1 : l1.p2;
  const end2 = dist(l2.p1, corner) > dist(l2.p2, corner) ? l2.p1 : l2.p2;
  const u1 = normalize(sub(end1, corner));
  const u2 = normalize(sub(end2, corner));
  const c1 = add(corner, scaleVec(u1, dist1));
  const c2 = add(corner, scaleVec(u2, dist2));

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

export function getAllIntersectionPointsWithEntity(target: LineEntity, others: CadEntity[]): number[] {
  const tVals: number[] = [0, 1];
  for (const other of others) {
    if (other.id === target.id) continue;
    for (const [a, b] of getEntitySegments(other)) {
      const res = lineLineIntersection(target.p1, target.p2, a, b);
      if (res && res.tA > 1e-5 && res.tA < 1 - 1e-5 && res.tB >= -1e-5 && res.tB <= 1 + 1e-5) {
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
  }
  return Array.from(new Set(tVals.map((v) => Math.round(v * 1e6) / 1e6))).sort((a, b) => a - b);
}

export function trimLineAtPick(target: LineEntity, pick: Point2D, allEntities: CadEntity[]): LineEntity[] | null {
  const ts = getAllIntersectionPointsWithEntity(target, allEntities);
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

export function extendLineToBoundary(target: LineEntity, pick: Point2D, allEntities: CadEntity[]): LineEntity | null {
  const d1 = dist(pick, target.p1);
  const d2 = dist(pick, target.p2);
  const extendEnd = d2 < d1 ? 'p2' : 'p1';
  const anchor = extendEnd === 'p2' ? target.p1 : target.p2;
  const moving = extendEnd === 'p2' ? target.p2 : target.p1;
  const dir = normalize(sub(moving, anchor));
  const farPt = add(moving, scaleVec(dir, 1e5));

  let bestDist = Infinity;
  let bestPt: Point2D | null = null;

  for (const other of allEntities) {
    if (other.id === target.id) continue;
    for (const [a, b] of getEntitySegments(other)) {
      const inter = segmentIntersection(moving, farPt, a, b);
      if (inter) {
        const d = dist(moving, inter);
        if (d > 1e-4 && d < bestDist) {
          bestDist = d;
          bestPt = inter;
        }
      }
    }
    if (other.type === 'circle' || other.type === 'arc') {
      const pts = lineCircleIntersections(moving, farPt, other.center, other.radius, true);
      for (const pt of pts) {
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
  }

  if (!bestPt) return null;
  return extendEnd === 'p2' ? { ...target, p2: bestPt } : { ...target, p1: bestPt };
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
    case 'blockref': {
      const def = blocks?.[entity.blockName];
      if (!def) return [];
      return def.entities.map((child) => {
        const shifted = translateEntity(child, scaleVec(def.basePoint, -1));
        const scaled = scaleEntity(shifted, { x: 0, y: 0 }, entity.scaleX);
        const rotated = rotateEntity(scaled, { x: 0, y: 0 }, degToRad(entity.rotation));
        const placed = translateEntity(rotated, entity.position);
        return {
          ...placed,
          id: createId(placed.type),
          layerId: child.layerId === '0' ? entity.layerId : child.layerId,
          color: child.color === 'BYLAYER' ? entity.color : child.color,
        };
      });
    }
    default:
      return [entity];
  }
}

export function joinEntities(entities: CadEntity[]): PolylineEntity | null {
  const lines = entities.filter((e): e is LineEntity | PolylineEntity => e.type === 'line' || e.type === 'polyline');
  if (lines.length < 2) return null;
  const chains: Point2D[][] = lines.map((e) => (e.type === 'line' ? [e.p1, e.p2] : [...e.points]));
  const result = [...chains[0]];
  const used = new Set<number>([0]);
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < chains.length; i++) {
      if (used.has(i)) continue;
      const c = chains[i];
      const head = result[0];
      const tail = result[result.length - 1];
      if (dist(tail, c[0]) < 1e-3) {
        result.push(...c.slice(1));
        used.add(i);
        changed = true;
      } else if (dist(tail, c[c.length - 1]) < 1e-3) {
        result.push(...[...c].reverse().slice(1));
        used.add(i);
        changed = true;
      } else if (dist(head, c[c.length - 1]) < 1e-3) {
        result.unshift(...c.slice(0, -1));
        used.add(i);
        changed = true;
      } else if (dist(head, c[0]) < 1e-3) {
        result.unshift(...[...c].reverse().slice(0, -1));
        used.add(i);
        changed = true;
      }
    }
  }
  const closed = dist(result[0], result[result.length - 1]) < 1e-3;
  if (closed) result.pop();
  return {
    id: createId('pline'),
    type: 'polyline',
    layerId: lines[0].layerId,
    color: lines[0].color,
    linetype: lines[0].linetype,
    lineweight: lines[0].lineweight,
    transparency: lines[0].transparency,
    points: result,
    closed,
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
      return offY >= offX ? dx : dy;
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
    let sw = a2 - a1;
    while (sw <= -Math.PI) sw += Math.PI * 2;
    while (sw > Math.PI) sw -= Math.PI * 2;
    const midA = a1 + sw / 2;
    const textCenter = dim.subtype === 'angular' ? polarPoint(vertex, r, midA) : dim.textPos;
    return {
      segments:
        dim.subtype === 'angular'
          ? [
              [vertex, dim.p1],
              [vertex, dim.p2],
            ]
          : [],
      textCenter,
    };
  }

  return {
    segments: [[dim.p1, dim.textPos]],
    textCenter: dim.textPos,
  };
}

export function formatDimensionText(dim: DimensionEntity, style: DimensionStyle): string {
  if (dim.overrideText === ' ') {
    return '';
  }
  if (dim.overrideText !== undefined && dim.overrideText.trim() !== '') {
    return dim.overrideText;
  }
  const raw = computeDimensionMeasurement(dim) * (dim.subtype === 'angular' ? 1 : style.scaleFactor);
  let numStr = raw.toFixed(style.precision);
  if (style.decimalSeparator === ',') {
    numStr = numStr.replace('.', ',');
  }
  if (dim.subtype === 'radius') return `R${numStr}${style.unitSuffix}`;
  if (dim.subtype === 'diameter') return `Ø${numStr}${style.unitSuffix}`;
  if (dim.subtype === 'angular') return `${numStr}°`;
  if (dim.subtype === 'arcLength') return `⌒${numStr}${style.unitSuffix}`;
  return `${numStr}${style.unitSuffix}`;
}

export function syncAssociativeDimensions(entities: CadEntity[]): CadEntity[] {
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
      return {
        length: len,
        width: bboxW,
        height: bboxH,
        startPoint: entity.points[0],
        endPoint: entity.points[entity.points.length - 1],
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

