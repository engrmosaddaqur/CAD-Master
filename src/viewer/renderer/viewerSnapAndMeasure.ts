import type {
  ViewerEntity,
  ViewerMeasurement,
  ViewerPoint,
  ViewerSnapConfig,
  ViewerSnapKind,
  ViewerSnapResult,
} from '../types';

export const DEFAULT_VIEWER_SNAP: ViewerSnapConfig = {
  endpoint: true,
  midpoint: true,
  center: true,
};

function dist(a: ViewerPoint, b: ViewerPoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function midpoint(a: ViewerPoint, b: ViewerPoint): ViewerPoint {
  return { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5 };
}

function arcPoint(center: ViewerPoint, radius: number, angle: number): ViewerPoint {
  return {
    x: center.x + Math.cos(angle) * radius,
    y: center.y + Math.sin(angle) * radius,
  };
}

function arcMidpoint(
  center: ViewerPoint,
  radius: number,
  startAngle: number,
  endAngle: number,
  ccw: boolean
): ViewerPoint {
  let sweep = endAngle - startAngle;
  if (ccw) {
    while (sweep < 0) sweep += Math.PI * 2;
    while (sweep > Math.PI * 2) sweep -= Math.PI * 2;
    return arcPoint(center, radius, startAngle + sweep * 0.5);
  } else {
    while (sweep > 0) sweep -= Math.PI * 2;
    while (sweep < -Math.PI * 2) sweep += Math.PI * 2;
    return arcPoint(center, radius, startAngle + sweep * 0.5);
  }
}

/**
 * Finds the nearest Endpoint, Midpoint, or Center snap candidate among visible layers.
 * Strictly read-only — never mutates geometry or document state.
 */
export function findViewerSnap(
  worldPt: ViewerPoint,
  entities: readonly ViewerEntity[],
  visibleLayerIds: ReadonlySet<string>,
  snapConfig: ViewerSnapConfig,
  pickTolWorld: number
): ViewerSnapResult | null {
  if (!snapConfig.endpoint && !snapConfig.midpoint && !snapConfig.center) {
    return null;
  }

  let best: ViewerSnapResult | null = null;

  const tryCandidate = (pt: ViewerPoint, kind: ViewerSnapKind, entityId: string) => {
    const d = dist(worldPt, pt);
    if (d > pickTolWorld) return;
    if (!best || d < best.distance - 1e-6) {
      best = { point: pt, kind, entityId, distance: d };
    }
  };

  for (let i = 0; i < entities.length; i++) {
    const ent = entities[i];
    if (!visibleLayerIds.has(ent.layerId)) continue;

    if (ent.type === 'line') {
      if (snapConfig.endpoint) {
        tryCandidate(ent.p1, 'endpoint', ent.id);
        tryCandidate(ent.p2, 'endpoint', ent.id);
      }
      if (snapConfig.midpoint) {
        tryCandidate(midpoint(ent.p1, ent.p2), 'midpoint', ent.id);
      }
    } else if (ent.type === 'polyline') {
      const pts = ent.points;
      const len = pts.length;
      if (len === 0) continue;
      if (snapConfig.endpoint) {
        for (let j = 0; j < len; j++) {
          tryCandidate(pts[j], 'endpoint', ent.id);
        }
      }
      if (snapConfig.midpoint && len >= 2) {
        const segCount = ent.closed ? len : len - 1;
        for (let j = 0; j < segCount; j++) {
          tryCandidate(midpoint(pts[j], pts[(j + 1) % len]), 'midpoint', ent.id);
        }
      }
    } else if (ent.type === 'circle') {
      if (snapConfig.center) {
        tryCandidate(ent.center, 'center', ent.id);
      }
    } else if (ent.type === 'arc') {
      if (snapConfig.center) {
        tryCandidate(ent.center, 'center', ent.id);
      }
      if (snapConfig.endpoint) {
        tryCandidate(arcPoint(ent.center, ent.radius, ent.startAngle), 'endpoint', ent.id);
        tryCandidate(arcPoint(ent.center, ent.radius, ent.endAngle), 'endpoint', ent.id);
      }
      if (snapConfig.midpoint) {
        tryCandidate(
          arcMidpoint(ent.center, ent.radius, ent.startAngle, ent.endAngle, ent.ccw),
          'midpoint',
          ent.id
        );
      }
    } else if (ent.type === 'ellipse') {
      if (snapConfig.center) {
        tryCandidate(ent.center, 'center', ent.id);
      }
    } else if (ent.type === 'point') {
      if (snapConfig.endpoint) {
        tryCandidate(ent.position, 'endpoint', ent.id);
      }
    }
  }

  return best;
}

/**
 * Computes distance measurement from 2 or more ordered world points.
 */
export function computeDistanceMeasurement(
  points: readonly ViewerPoint[],
  id = `m_${Date.now().toString(36)}`
): ViewerMeasurement {
  const segmentLengths: number[] = [];
  let totalLength = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const seg = dist(points[i], points[i + 1]);
    segmentLengths.push(seg);
    totalLength += seg;
  }
  const first = points[0] || { x: 0, y: 0 };
  const last = points[points.length - 1] || first;
  const dx = last.x - first.x;
  const dy = last.y - first.y;
  const angleDeg = points.length >= 2 ? (Math.atan2(dy, dx) * 180) / Math.PI : 0;

  return {
    id,
    kind: 'distance',
    points: points.map((p) => ({ x: p.x, y: p.y })),
    totalLength,
    segmentLengths,
    dx,
    dy,
    angleDeg,
    area: 0,
    perimeter: totalLength,
  };
}

/**
 * Computes polygon area (Shoelace formula) and closed perimeter from 3+ world points.
 */
export function computeAreaMeasurement(
  points: readonly ViewerPoint[],
  id = `m_${Date.now().toString(36)}`
): ViewerMeasurement {
  const segmentLengths: number[] = [];
  let perimeter = 0;
  let signedArea2 = 0;
  const n = points.length;

  for (let i = 0; i < n; i++) {
    const a = points[i];
    const b = points[(i + 1) % n];
    if (n >= 2) {
      const seg = dist(a, b);
      segmentLengths.push(seg);
      perimeter += seg;
    }
    signedArea2 += a.x * b.y - b.x * a.y;
  }

  const area = n >= 3 ? Math.abs(signedArea2) * 0.5 : 0;
  return {
    id,
    kind: 'area',
    points: points.map((p) => ({ x: p.x, y: p.y })),
    totalLength: perimeter,
    segmentLengths,
    dx: 0,
    dy: 0,
    angleDeg: 0,
    area,
    perimeter,
  };
}

export function formatLength(value: number, units = 'units'): string {
  const abs = Math.abs(value);
  const digits = abs >= 1000 ? 2 : abs >= 10 ? 3 : 4;
  return `${value.toFixed(digits)} ${units}`;
}

export function formatArea(value: number, units = 'units'): string {
  const abs = Math.abs(value);
  const digits = abs >= 1000 ? 2 : abs >= 10 ? 3 : 4;
  return `${value.toFixed(digits)} ${units}²`;
}
