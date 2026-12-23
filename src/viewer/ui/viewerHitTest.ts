/**
 * CAD Master — Step 2 Pure 2D Hit-Testing & Selected Entity Summary.
 * Lives in the UI layer so the Phase 1 parser and renderer stay strictly untouched.
 */
import type { ViewerEntity, ViewerLayer, ViewerPoint } from '../types';

function distPtToSegment(p: ViewerPoint, a: ViewerPoint, b: ViewerPoint): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-12) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function normalizeAngle(rad: number): number {
  const twoPi = Math.PI * 2;
  let a = rad % twoPi;
  if (a < 0) a += twoPi;
  return a;
}

function isAngleOnArc(angle: number, start: number, end: number, ccw: boolean): boolean {
  const a = normalizeAngle(angle);
  const s = normalizeAngle(start);
  const e = normalizeAngle(end);
  if (ccw) {
    const span = normalizeAngle(e - s);
    const rel = normalizeAngle(a - s);
    return rel <= span + 1e-4;
  }
  const span = normalizeAngle(s - e);
  const rel = normalizeAngle(s - a);
  return rel <= span + 1e-4;
}

function entityDistanceToPoint(ent: ViewerEntity, pt: ViewerPoint): number {
  switch (ent.type) {
    case 'line':
      return distPtToSegment(pt, ent.p1, ent.p2);
    case 'polyline': {
      let best = Infinity;
      const n = ent.points.length;
      for (let i = 0; i < n - 1; i++) {
        best = Math.min(best, distPtToSegment(pt, ent.points[i], ent.points[i + 1]));
      }
      if (ent.closed && n >= 3) {
        best = Math.min(best, distPtToSegment(pt, ent.points[n - 1], ent.points[0]));
      }
      return best;
    }
    case 'circle': {
      const dCenter = Math.hypot(pt.x - ent.center.x, pt.y - ent.center.y);
      return Math.abs(dCenter - ent.radius);
    }
    case 'arc': {
      const dx = pt.x - ent.center.x;
      const dy = pt.y - ent.center.y;
      const dCenter = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      if (isAngleOnArc(ang, ent.startAngle, ent.endAngle, ent.ccw)) {
        return Math.abs(dCenter - ent.radius);
      }
      const pStart = {
        x: ent.center.x + Math.cos(ent.startAngle) * ent.radius,
        y: ent.center.y + Math.sin(ent.startAngle) * ent.radius,
      };
      const pEnd = {
        x: ent.center.x + Math.cos(ent.endAngle) * ent.radius,
        y: ent.center.y + Math.sin(ent.endAngle) * ent.radius,
      };
      return Math.min(
        Math.hypot(pt.x - pStart.x, pt.y - pStart.y),
        Math.hypot(pt.x - pEnd.x, pt.y - pEnd.y)
      );
    }
    case 'ellipse': {
      const dx = pt.x - ent.center.x;
      const dy = pt.y - ent.center.y;
      const c = Math.cos(-ent.rotation);
      const s = Math.sin(-ent.rotation);
      const lx = dx * c - dy * s;
      const ly = dx * s + dy * c;
      const rx = Math.max(1e-6, ent.rx);
      const ry = Math.max(1e-6, ent.ry);
      const norm = Math.hypot(lx / rx, ly / ry);
      if (norm < 1e-6) return Math.min(rx, ry);
      const px = lx / norm;
      const py = ly / norm;
      return Math.hypot(lx - px, ly - py);
    }
    case 'point':
      return Math.hypot(pt.x - ent.position.x, pt.y - ent.position.y);
    case 'text': {
      const widthEst = Math.max(ent.height, ent.content.length * ent.height * 0.58);
      const dx = pt.x - ent.position.x;
      const dy = pt.y - ent.position.y;
      const c = Math.cos(-ent.rotation);
      const s = Math.sin(-ent.rotation);
      const lx = dx * c - dy * s;
      const ly = dx * s + dy * c;
      const cx = Math.max(0, Math.min(widthEst, lx));
      const cy = Math.max(-ent.height * 0.2, Math.min(ent.height * 1.1, ly));
      return Math.hypot(lx - cx, ly - cy);
    }
  }
}

/**
 * Picks the closest visible entity to a world coordinate within worldTolerance.
 */
export function pickViewerEntity(
  worldPt: ViewerPoint,
  entities: readonly ViewerEntity[],
  visibleLayerIds: ReadonlySet<string>,
  worldTolerance: number
): ViewerEntity | null {
  let bestEnt: ViewerEntity | null = null;
  let bestDist = worldTolerance;
  for (let i = entities.length - 1; i >= 0; i--) {
    const ent = entities[i];
    if (!visibleLayerIds.has(ent.layerId)) continue;
    const d = entityDistanceToPoint(ent, worldPt);
    if (d <= bestDist) {
      bestDist = d;
      bestEnt = ent;
    }
  }
  return bestEnt;
}

export interface PropertyRow {
  label: string;
  value: string;
  mono?: boolean;
}

function fmt(n: number): string {
  if (!Number.isFinite(n)) return '0.00';
  return n.toFixed(2);
}

/**
 * Builds clean inspector key/value rows for the Properties panel.
 */
export function getEntityPropertyRows(
  ent: ViewerEntity,
  layer: ViewerLayer | undefined,
  units: string
): { general: PropertyRow[]; geometry: PropertyRow[] } {
  const unitSuffix = units ? ` ${units}` : '';
  const general: PropertyRow[] = [
    { label: 'Object Type', value: ent.type.charAt(0).toUpperCase() + ent.type.slice(1) },
    { label: 'Handle / ID', value: ent.id, mono: true },
    { label: 'Layer', value: layer ? layer.name : ent.layerId },
    { label: 'Color', value: ent.color || layer?.color || 'ByLayer', mono: true },
    {
      label: 'Line Style',
      value: 'dashed' in ent && ent.dashed ? 'Dashed' : 'Continuous',
    },
  ];

  const geometry: PropertyRow[] = [];

  if (ent.type === 'line') {
    const dx = ent.p2.x - ent.p1.x;
    const dy = ent.p2.y - ent.p1.y;
    const len = Math.hypot(dx, dy);
    const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
    geometry.push(
      { label: 'Start X / Y', value: `${fmt(ent.p1.x)}, ${fmt(ent.p1.y)}`, mono: true },
      { label: 'End X / Y', value: `${fmt(ent.p2.x)}, ${fmt(ent.p2.y)}`, mono: true },
      { label: 'Length', value: `${fmt(len)}${unitSuffix}`, mono: true },
      { label: 'Delta X / Y', value: `${fmt(dx)}, ${fmt(dy)}`, mono: true },
      { label: 'Angle', value: `${deg.toFixed(1)}°`, mono: true }
    );
  } else if (ent.type === 'polyline') {
    let totalLen = 0;
    let signedArea = 0;
    const n = ent.points.length;
    for (let i = 0; i < n - 1; i++) {
      const a = ent.points[i];
      const b = ent.points[i + 1];
      totalLen += Math.hypot(b.x - a.x, b.y - a.y);
      signedArea += a.x * b.y - b.x * a.y;
    }
    if (ent.closed && n >= 3) {
      const a = ent.points[n - 1];
      const b = ent.points[0];
      totalLen += Math.hypot(b.x - a.x, b.y - a.y);
      signedArea += a.x * b.y - b.x * a.y;
    }
    geometry.push(
      { label: 'Vertices', value: String(n), mono: true },
      { label: 'Closed', value: ent.closed ? 'Yes' : 'No' },
      { label: 'Length', value: `${fmt(totalLen)}${unitSuffix}`, mono: true }
    );
    if (ent.closed && n >= 3) {
      geometry.push({
        label: 'Area',
        value: `${fmt(Math.abs(signedArea) * 0.5)}${units ? ` ${units}²` : ''}`,
        mono: true,
      });
    }
  } else if (ent.type === 'circle') {
    geometry.push(
      { label: 'Center X / Y', value: `${fmt(ent.center.x)}, ${fmt(ent.center.y)}`, mono: true },
      { label: 'Radius', value: `${fmt(ent.radius)}${unitSuffix}`, mono: true },
      { label: 'Diameter', value: `${fmt(ent.radius * 2)}${unitSuffix}`, mono: true },
      { label: 'Circumference', value: `${fmt(2 * Math.PI * ent.radius)}${unitSuffix}`, mono: true },
      {
        label: 'Area',
        value: `${fmt(Math.PI * ent.radius * ent.radius)}${units ? ` ${units}²` : ''}`,
        mono: true,
      }
    );
  } else if (ent.type === 'arc') {
    const startDeg = (ent.startAngle * 180) / Math.PI;
    const endDeg = (ent.endAngle * 180) / Math.PI;
    const spanRad = ent.ccw
      ? normalizeAngle(ent.endAngle - ent.startAngle)
      : normalizeAngle(ent.startAngle - ent.endAngle);
    geometry.push(
      { label: 'Center X / Y', value: `${fmt(ent.center.x)}, ${fmt(ent.center.y)}`, mono: true },
      { label: 'Radius', value: `${fmt(ent.radius)}${unitSuffix}`, mono: true },
      { label: 'Start Angle', value: `${startDeg.toFixed(1)}°`, mono: true },
      { label: 'End Angle', value: `${endDeg.toFixed(1)}°`, mono: true },
      { label: 'Arc Length', value: `${fmt(ent.radius * spanRad)}${unitSuffix}`, mono: true }
    );
  } else if (ent.type === 'ellipse') {
    geometry.push(
      { label: 'Center X / Y', value: `${fmt(ent.center.x)}, ${fmt(ent.center.y)}`, mono: true },
      { label: 'Major / Minor R', value: `${fmt(ent.rx)} / ${fmt(ent.ry)}${unitSuffix}`, mono: true },
      { label: 'Rotation', value: `${((ent.rotation * 180) / Math.PI).toFixed(1)}°`, mono: true },
      {
        label: 'Area',
        value: `${fmt(Math.PI * ent.rx * ent.ry)}${units ? ` ${units}²` : ''}`,
        mono: true,
      }
    );
  } else if (ent.type === 'text') {
    geometry.push(
      { label: 'Contents', value: ent.content },
      { label: 'Position X / Y', value: `${fmt(ent.position.x)}, ${fmt(ent.position.y)}`, mono: true },
      { label: 'Height', value: `${fmt(ent.height)}${unitSuffix}`, mono: true },
      { label: 'Rotation', value: `${((ent.rotation * 180) / Math.PI).toFixed(1)}°`, mono: true }
    );
  } else if (ent.type === 'point') {
    geometry.push({
      label: 'Position X / Y',
      value: `${fmt(ent.position.x)}, ${fmt(ent.position.y)}`,
      mono: true,
    });
  }

  return { general, geometry };
}
