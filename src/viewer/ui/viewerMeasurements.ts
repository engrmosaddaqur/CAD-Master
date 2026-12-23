/**
 * CAD Master — Step 3 Measurement Tools, Intersection Snap, Units, Calibration & CSV Export.
 * Pure, strictly read-only helpers: never mutate the drawing document or original file.
 */
import { findViewerSnap } from '../renderer/viewerSnapAndMeasure';
import type { ViewerEntity, ViewerPoint } from '../types';

export type ViewerUnit = 'mm' | 'm' | 'in' | 'ft';

export type ExtendedSnapKind = 'endpoint' | 'midpoint' | 'center' | 'intersection';

export interface ExtendedSnapConfig {
  enabled: boolean;
  endpoint: boolean;
  midpoint: boolean;
  center: boolean;
  intersection: boolean;
}

export interface ExtendedSnapResult {
  point: ViewerPoint;
  kind: ExtendedSnapKind;
  entityId: string;
  distance: number;
}

export const DEFAULT_EXTENDED_SNAP: ExtendedSnapConfig = {
  enabled: true,
  endpoint: true,
  midpoint: true,
  center: true,
  intersection: true,
};

export type ViewerMeasureKind =
  | 'distance'
  | 'polyline_distance'
  | 'area'
  | 'angle'
  | 'radius';

export interface ViewerMeasureItem {
  id: string;
  kind: ViewerMeasureKind;
  points: ViewerPoint[];
  /** Raw length in drawing units (distance, total polyline length, perimeter, or radius) */
  rawLength: number;
  /** Individual segment raw lengths */
  rawSegments: number[];
  /** Raw area in drawing units^2 (for area & circle) */
  rawArea: number;
  /** Raw perimeter in drawing units (for area & circle) */
  rawPerimeter: number;
  /** Raw delta X/Y for 2-point distance */
  dx: number;
  dy: number;
  /** Angle in degrees (slope for distance, interior angle for angle tool) */
  angleDeg: number;
  /** Extra fields for radius/diameter */
  radius?: number;
  diameter?: number;
  center?: ViewerPoint;
  sourceEntityId?: string;
  sourceType?: 'circle' | 'arc';
  /** Start/end ray angles (radians) for drawing the angle arc */
  rayAngle1?: number;
  rayAngle2?: number;
}

export interface MeasureUnitSettings {
  /** Unit detected from the opened DWG/DXF file */
  fileUnit: ViewerUnit;
  /** Unit selected by the user for display */
  displayUnit: ViewerUnit;
  /** Number of decimal places (0..4) */
  decimals: number;
  /**
   * Optional calibration scale factor (display units per 1 raw drawing unit).
   * When null, standard unit conversion between fileUnit and displayUnit is used.
   */
  calibratedScale: number | null;
}

const UNIT_TO_METERS: Record<ViewerUnit, number> = {
  mm: 0.001,
  m: 1,
  in: 0.0254,
  ft: 0.3048,
};

export const VIEWER_UNIT_LABELS: Record<ViewerUnit, string> = {
  mm: 'mm',
  m: 'm',
  in: 'in',
  ft: 'ft',
};

export function normalizeDrawingUnit(raw: string | undefined): ViewerUnit {
  if (!raw) return 'm';
  const s = raw.trim().toLowerCase();
  if (s === 'mm' || s.startsWith('millimet')) return 'mm';
  if (s === 'm' || s === 'meter' || s === 'meters' || s === 'metre' || s === 'metres') return 'm';
  if (s === 'in' || s === 'inch' || s === 'inches' || s === '"') return 'in';
  if (s === 'ft' || s === 'foot' || s === 'feet' || s === "'") return 'ft';
  if (s === 'cm' || s.startsWith('centimet')) return 'm';
  return 'm';
}

export function getEffectiveLengthScale(settings: MeasureUnitSettings): number {
  if (settings.calibratedScale !== null && Number.isFinite(settings.calibratedScale) && settings.calibratedScale > 0) {
    return settings.calibratedScale;
  }
  return UNIT_TO_METERS[settings.fileUnit] / UNIT_TO_METERS[settings.displayUnit];
}

export function convertRawLength(raw: number, settings: MeasureUnitSettings): number {
  return raw * getEffectiveLengthScale(settings);
}

export function convertRawArea(rawArea: number, settings: MeasureUnitSettings): number {
  const s = getEffectiveLengthScale(settings);
  return rawArea * s * s;
}

export function formatLengthValue(raw: number, settings: MeasureUnitSettings): string {
  const d = Math.max(0, Math.min(4, Math.round(settings.decimals)));
  return `${convertRawLength(raw, settings).toFixed(d)} ${settings.displayUnit}`;
}

export function formatAreaValue(rawArea: number, settings: MeasureUnitSettings): string {
  const d = Math.max(0, Math.min(4, Math.round(settings.decimals)));
  return `${convertRawArea(rawArea, settings).toFixed(d)} ${settings.displayUnit}²`;
}

export function formatAngleDeg(deg: number, decimals = 2): string {
  const d = Math.max(0, Math.min(2, Math.round(decimals)));
  return `${deg.toFixed(d)}°`;
}

export function computeCalibrationScale(
  p1: ViewerPoint,
  p2: ViewerPoint,
  realLengthInDisplayUnit: number
): number | null {
  const rawDist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
  if (!Number.isFinite(rawDist) || rawDist < 1e-8) return null;
  if (!Number.isFinite(realLengthInDisplayUnit) || realLengthInDisplayUnit <= 0) return null;
  return realLengthInDisplayUnit / rawDist;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function createDistanceMeasurement(
  p1: ViewerPoint,
  p2: ViewerPoint,
  id = makeId('dist')
): ViewerMeasureItem {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy);
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  return {
    id,
    kind: 'distance',
    points: [{ ...p1 }, { ...p2 }],
    rawLength: len,
    rawSegments: [len],
    rawArea: 0,
    rawPerimeter: len,
    dx,
    dy,
    angleDeg,
  };
}

export function createPolylineDistanceMeasurement(
  points: readonly ViewerPoint[],
  id = makeId('pldist')
): ViewerMeasureItem {
  const rawSegments: number[] = [];
  let total = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const seg = Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
    rawSegments.push(seg);
    total += seg;
  }
  const first = points[0] || { x: 0, y: 0 };
  const last = points[points.length - 1] || first;
  return {
    id,
    kind: 'polyline_distance',
    points: points.map((p) => ({ ...p })),
    rawLength: total,
    rawSegments,
    rawArea: 0,
    rawPerimeter: total,
    dx: last.x - first.x,
    dy: last.y - first.y,
    angleDeg: 0,
  };
}

export function createAreaMeasurement(
  points: readonly ViewerPoint[],
  id = makeId('area')
): ViewerMeasureItem {
  const rawSegments: number[] = [];
  let perimeter = 0;
  let signedArea2 = 0;
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const a = points[i];
    const b = points[(i + 1) % n];
    if (n >= 2) {
      const seg = Math.hypot(b.x - a.x, b.y - a.y);
      rawSegments.push(seg);
      perimeter += seg;
    }
    signedArea2 += a.x * b.y - b.x * a.y;
  }
  const area = n >= 3 ? Math.abs(signedArea2) * 0.5 : 0;
  return {
    id,
    kind: 'area',
    points: points.map((p) => ({ ...p })),
    rawLength: perimeter,
    rawSegments,
    rawArea: area,
    rawPerimeter: perimeter,
    dx: 0,
    dy: 0,
    angleDeg: 0,
  };
}

/**
 * Angle measured at `vertex` between rays vertex->p1 and vertex->p2 (0..180 deg).
 */
export function createAngleMeasurement(
  p1: ViewerPoint,
  vertex: ViewerPoint,
  p2: ViewerPoint,
  id = makeId('ang')
): ViewerMeasureItem {
  const v1x = p1.x - vertex.x;
  const v1y = p1.y - vertex.y;
  const v2x = p2.x - vertex.x;
  const v2y = p2.y - vertex.y;
  const m1 = Math.hypot(v1x, v1y);
  const m2 = Math.hypot(v2x, v2y);
  let deg = 0;
  if (m1 > 1e-8 && m2 > 1e-8) {
    const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (m1 * m2)));
    deg = (Math.acos(cos) * 180) / Math.PI;
  }
  return {
    id,
    kind: 'angle',
    points: [{ ...p1 }, { ...vertex }, { ...p2 }],
    rawLength: 0,
    rawSegments: [m1, m2],
    rawArea: 0,
    rawPerimeter: 0,
    dx: 0,
    dy: 0,
    angleDeg: deg,
    rayAngle1: Math.atan2(v1y, v1x),
    rayAngle2: Math.atan2(v2y, v2x),
  };
}

export function createRadiusMeasurement(
  ent: Extract<ViewerEntity, { type: 'circle' | 'arc' }>,
  pickPt?: ViewerPoint,
  id = makeId('rad')
): ViewerMeasureItem {
  let rimPt: ViewerPoint;
  if (pickPt) {
    const ang = Math.atan2(pickPt.y - ent.center.y, pickPt.x - ent.center.x);
    rimPt = {
      x: ent.center.x + Math.cos(ang) * ent.radius,
      y: ent.center.y + Math.sin(ang) * ent.radius,
    };
  } else {
    const ang = ent.type === 'arc' ? (ent.startAngle + ent.endAngle) * 0.5 : Math.PI * 0.25;
    rimPt = {
      x: ent.center.x + Math.cos(ang) * ent.radius,
      y: ent.center.y + Math.sin(ang) * ent.radius,
    };
  }
  const area = ent.type === 'circle' ? Math.PI * ent.radius * ent.radius : 0;
  const twoPi = Math.PI * 2;
  const span =
    ent.type === 'circle'
      ? twoPi
      : ent.ccw
        ? ((ent.endAngle - ent.startAngle) % twoPi + twoPi) % twoPi
        : ((ent.startAngle - ent.endAngle) % twoPi + twoPi) % twoPi;
  return {
    id,
    kind: 'radius',
    points: [{ ...ent.center }, rimPt],
    rawLength: ent.radius,
    rawSegments: [ent.radius],
    rawArea: area,
    rawPerimeter: ent.radius * span,
    dx: rimPt.x - ent.center.x,
    dy: rimPt.y - ent.center.y,
    angleDeg: (Math.atan2(rimPt.y - ent.center.y, rimPt.x - ent.center.x) * 180) / Math.PI,
    radius: ent.radius,
    diameter: ent.radius * 2,
    center: { ...ent.center },
    sourceEntityId: ent.id,
    sourceType: ent.type,
  };
}

// ---------- Intersection Snap Math ----------

interface Seg {
  a: ViewerPoint;
  b: ViewerPoint;
  entityId: string;
}

interface Circ {
  center: ViewerPoint;
  radius: number;
  entityId: string;
  startAngle?: number;
  endAngle?: number;
  ccw?: boolean;
}

function normAngle(rad: number): number {
  const twoPi = Math.PI * 2;
  let a = rad % twoPi;
  if (a < 0) a += twoPi;
  return a;
}

function pointOnCircleOrArc(c: Circ, p: ViewerPoint): boolean {
  if (c.startAngle === undefined || c.endAngle === undefined) return true;
  const a = normAngle(Math.atan2(p.y - c.center.y, p.x - c.center.x));
  const s = normAngle(c.startAngle);
  const e = normAngle(c.endAngle);
  if (c.ccw !== false) {
    return normAngle(a - s) <= normAngle(e - s) + 1e-4;
  }
  return normAngle(s - a) <= normAngle(s - e) + 1e-4;
}

function intersectSegSeg(s1: Seg, s2: Seg): ViewerPoint | null {
  const rX = s1.b.x - s1.a.x;
  const rY = s1.b.y - s1.a.y;
  const sX = s2.b.x - s2.a.x;
  const sY = s2.b.y - s2.a.y;
  const denom = rX * sY - rY * sX;
  if (Math.abs(denom) < 1e-10) return null;
  const qpx = s2.a.x - s1.a.x;
  const qpy = s2.a.y - s1.a.y;
  const t = (qpx * sY - qpy * sX) / denom;
  const u = (qpx * rY - qpy * rX) / denom;
  if (t >= -1e-6 && t <= 1 + 1e-6 && u >= -1e-6 && u <= 1 + 1e-6) {
    return { x: s1.a.x + t * rX, y: s1.a.y + t * rY };
  }
  return null;
}

function intersectSegCirc(s: Seg, c: Circ): ViewerPoint[] {
  const dx = s.b.x - s.a.x;
  const dy = s.b.y - s.a.y;
  const fx = s.a.x - c.center.x;
  const fy = s.a.y - c.center.y;
  const a = dx * dx + dy * dy;
  if (a < 1e-12) return [];
  const b = 2 * (fx * dx + fy * dy);
  const cc = fx * fx + fy * fy - c.radius * c.radius;
  const disc = b * b - 4 * a * cc;
  if (disc < -1e-9) return [];
  const sq = Math.sqrt(Math.max(0, disc));
  const out: ViewerPoint[] = [];
  for (const t of [(-b - sq) / (2 * a), (-b + sq) / (2 * a)]) {
    if (t >= -1e-6 && t <= 1 + 1e-6) {
      const pt = { x: s.a.x + t * dx, y: s.a.y + t * dy };
      if (pointOnCircleOrArc(c, pt)) out.push(pt);
    }
  }
  return out;
}

function intersectCircCirc(c1: Circ, c2: Circ): ViewerPoint[] {
  const dx = c2.center.x - c1.center.x;
  const dy = c2.center.y - c1.center.y;
  const d = Math.hypot(dx, dy);
  if (d < 1e-9 || d > c1.radius + c2.radius + 1e-6 || d < Math.abs(c1.radius - c2.radius) - 1e-6) {
    return [];
  }
  const a = (c1.radius * c1.radius - c2.radius * c2.radius + d * d) / (2 * d);
  const hSq = Math.max(0, c1.radius * c1.radius - a * a);
  const h = Math.sqrt(hSq);
  const xm = c1.center.x + (a * dx) / d;
  const ym = c1.center.y + (a * dy) / d;
  const rx = (-dy * h) / d;
  const ry = (dx * h) / d;
  const cand: ViewerPoint[] = h < 1e-7 ? [{ x: xm, y: ym }] : [{ x: xm + rx, y: ym + ry }, { x: xm - rx, y: ym - ry }];
  return cand.filter((p) => pointOnCircleOrArc(c1, p) && pointOnCircleOrArc(c2, p));
}

function segNearPoint(s: Seg, p: ViewerPoint, tol: number): boolean {
  const minX = Math.min(s.a.x, s.b.x) - tol;
  const maxX = Math.max(s.a.x, s.b.x) + tol;
  const minY = Math.min(s.a.y, s.b.y) - tol;
  const maxY = Math.max(s.a.y, s.b.y) + tol;
  return p.x >= minX && p.x <= maxX && p.y >= minY && p.y <= maxY;
}

function circNearPoint(c: Circ, p: ViewerPoint, tol: number): boolean {
  const d = Math.hypot(p.x - c.center.x, p.y - c.center.y);
  return Math.abs(d - c.radius) <= tol * 1.5;
}

/**
 * Extended OSNAP supporting Endpoint, Midpoint, Center, and Intersection.
 * Respects master snap toggle and visible layers. Read-only.
 */
export function findViewerSnapExtended(
  worldPt: ViewerPoint,
  entities: readonly ViewerEntity[],
  visibleLayerIds: ReadonlySet<string>,
  snapConfig: ExtendedSnapConfig,
  pickTolWorld: number
): ExtendedSnapResult | null {
  if (!snapConfig.enabled) return null;

  let best: ExtendedSnapResult | null = null;
  const baseSnap = findViewerSnap(
    worldPt,
    entities,
    visibleLayerIds,
    {
      endpoint: snapConfig.endpoint,
      midpoint: snapConfig.midpoint,
      center: snapConfig.center,
    },
    pickTolWorld
  );
  if (baseSnap) {
    best = baseSnap;
  }

  if (snapConfig.intersection) {
    const segs: Seg[] = [];
    const circs: Circ[] = [];
    const filterTol = pickTolWorld * 2.5;

    for (let i = 0; i < entities.length; i++) {
      const ent = entities[i];
      if (!visibleLayerIds.has(ent.layerId)) continue;
      if (ent.type === 'line') {
        const s = { a: ent.p1, b: ent.p2, entityId: ent.id };
        if (segNearPoint(s, worldPt, filterTol)) segs.push(s);
      } else if (ent.type === 'polyline') {
        const n = ent.points.length;
        const count = ent.closed && n >= 3 ? n : n - 1;
        for (let j = 0; j < count; j++) {
          const s = { a: ent.points[j], b: ent.points[(j + 1) % n], entityId: ent.id };
          if (segNearPoint(s, worldPt, filterTol)) segs.push(s);
        }
      } else if (ent.type === 'circle') {
        const c = { center: ent.center, radius: ent.radius, entityId: ent.id };
        if (circNearPoint(c, worldPt, filterTol)) circs.push(c);
      } else if (ent.type === 'arc') {
        const c = {
          center: ent.center,
          radius: ent.radius,
          entityId: ent.id,
          startAngle: ent.startAngle,
          endAngle: ent.endAngle,
          ccw: ent.ccw,
        };
        if (circNearPoint(c, worldPt, filterTol)) circs.push(c);
      }
    }

    const tryInt = (pt: ViewerPoint, entityId: string) => {
      const d = Math.hypot(worldPt.x - pt.x, worldPt.y - pt.y);
      if (d > pickTolWorld) return;
      if (!best || d < best.distance - 1e-6) {
        best = { point: pt, kind: 'intersection', entityId, distance: d };
      }
    };

    // Cap pairwise checks for guaranteed snappy cursor response on massive drawings
    const maxSegs = Math.min(segs.length, 60);
    const maxCircs = Math.min(circs.length, 30);

    for (let i = 0; i < maxSegs; i++) {
      for (let j = i + 1; j < maxSegs; j++) {
        if (segs[i].entityId === segs[j].entityId) continue;
        const pt = intersectSegSeg(segs[i], segs[j]);
        if (pt) tryInt(pt, segs[i].entityId);
      }
      for (let k = 0; k < maxCircs; k++) {
        for (const pt of intersectSegCirc(segs[i], circs[k])) {
          tryInt(pt, segs[i].entityId);
        }
      }
    }
    for (let i = 0; i < maxCircs; i++) {
      for (let j = i + 1; j < maxCircs; j++) {
        for (const pt of intersectCircCirc(circs[i], circs[j])) {
          tryInt(pt, circs[i].entityId);
        }
      }
    }
  }

  return best;
}

// ---------- CSV Export ----------

function csvEscape(v: string | number): string {
  const s = String(v);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildMeasurementsCsv(
  items: readonly ViewerMeasureItem[],
  settings: MeasureUnitSettings
): string {
  const d = Math.max(0, Math.min(4, Math.round(settings.decimals)));
  const scale = getEffectiveLengthScale(settings);
  const header = [
    'ID',
    'Type',
    'Primary Value',
    'Unit',
    'Area',
    'Perimeter / Length',
    'Diameter',
    'Angle (deg)',
    'Delta X',
    'Delta Y',
    'Calibrated',
    'Notes',
  ];
  const rows: string[] = [header.map(csvEscape).join(',')];

  for (const m of items) {
    const primaryVal =
      m.kind === 'area'
        ? (m.rawArea * scale * scale).toFixed(d)
        : m.kind === 'angle'
          ? m.angleDeg.toFixed(Math.min(2, d))
          : (m.rawLength * scale).toFixed(d);
    const primaryUnit =
      m.kind === 'area' ? `${settings.displayUnit}^2` : m.kind === 'angle' ? 'deg' : settings.displayUnit;
    const areaVal = m.rawArea > 0 ? (m.rawArea * scale * scale).toFixed(d) : '';
    const perimVal = m.rawPerimeter > 0 ? (m.rawPerimeter * scale).toFixed(d) : '';
    const diaVal = m.diameter !== undefined ? (m.diameter * scale).toFixed(d) : '';
    const angVal = m.kind === 'angle' || m.kind === 'distance' ? m.angleDeg.toFixed(2) : '';
    const dxVal = m.kind === 'distance' ? (m.dx * scale).toFixed(d) : '';
    const dyVal = m.kind === 'distance' ? (m.dy * scale).toFixed(d) : '';
    const cal = settings.calibratedScale !== null ? 'Yes' : 'No';
    const note =
      m.kind === 'polyline_distance'
        ? `${m.rawSegments.length} segments`
        : m.kind === 'area'
          ? `${m.points.length} vertices`
          : m.kind === 'radius'
            ? `${m.sourceType || 'arc'} ${m.sourceEntityId || ''}`.trim()
            : '';

    rows.push(
      [
        m.id,
        m.kind,
        primaryVal,
        primaryUnit,
        areaVal,
        perimVal,
        diaVal,
        angVal,
        dxVal,
        dyVal,
        cal,
        note,
      ]
        .map(csvEscape)
        .join(',')
    );
  }
  return rows.join('\n');
}

export function downloadMeasurementsCsv(
  items: readonly ViewerMeasureItem[],
  settings: MeasureUnitSettings,
  drawingFilename: string
): void {
  const csv = buildMeasurementsCsv(items, settings);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const base = drawingFilename.replace(/\.[^.]+$/, '') || 'cad-master';
  const a = document.createElement('a');
  a.href = url;
  a.download = `${base}-measurements.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
