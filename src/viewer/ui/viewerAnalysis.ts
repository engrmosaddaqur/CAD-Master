/**
 * CAD Master Viewer — Pure Analysis Utilities:
 * Find Text search, Redline Markup types, Drawing Compare diffing, and 3D Orbit projection.
 */
import type { ViewerDocument, ViewerEntity, ViewerPoint } from '../types';

export type ViewerMarkupKind = 'note' | 'line' | 'cloud';

export interface ViewerMarkup {
  id: string;
  kind: ViewerMarkupKind;
  p1: ViewerPoint;
  p2?: ViewerPoint;
  text?: string;
  color: string;
  createdAt: number;
}

export interface ViewerTextMatch {
  entityId: string;
  content: string;
  position: ViewerPoint;
  layerId: string;
  layerName: string;
}

/**
 * Case-insensitive search across all text entities in the drawing.
 */
export function searchViewerTextEntities(
  doc: ViewerDocument,
  query: string,
  layerVisibility?: Record<string, boolean>
): ViewerTextMatch[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const layerMap = new Map(doc.layers.map((l) => [l.id, l]));
  const matches: ViewerTextMatch[] = [];

  for (const ent of doc.entities) {
    if (ent.type !== 'text') continue;
    if (layerVisibility && layerVisibility[ent.layerId] === false) continue;
    if (!ent.content || !ent.content.toLowerCase().includes(q)) continue;
    matches.push({
      entityId: ent.id,
      content: ent.content,
      position: ent.position,
      layerId: ent.layerId,
      layerName: layerMap.get(ent.layerId)?.name || '0',
    });
  }
  return matches;
}

export interface ViewerCompareSegment {
  p1: ViewerPoint;
  p2: ViewerPoint;
}

export interface ViewerCompareResult {
  compareFilename: string;
  added: ViewerCompareSegment[];
  removed: ViewerCompareSegment[];
  unchangedCount: number;
  tolerance: number;
}

function entityToSegments(ent: ViewerEntity): ViewerCompareSegment[] {
  if (ent.type === 'line') {
    return [{ p1: ent.p1, p2: ent.p2 }];
  }
  if (ent.type === 'polyline' && ent.points.length >= 2) {
    const out: ViewerCompareSegment[] = [];
    for (let i = 0; i < ent.points.length - 1; i++) {
      out.push({ p1: ent.points[i], p2: ent.points[i + 1] });
    }
    if (ent.closed && ent.points.length > 2) {
      out.push({ p1: ent.points[ent.points.length - 1], p2: ent.points[0] });
    }
    return out;
  }
  if (ent.type === 'circle') {
    const n = 16;
    const out: ViewerCompareSegment[] = [];
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2;
      const a1 = ((i + 1) / n) * Math.PI * 2;
      out.push({
        p1: { x: ent.center.x + Math.cos(a0) * ent.radius, y: ent.center.y + Math.sin(a0) * ent.radius },
        p2: { x: ent.center.x + Math.cos(a1) * ent.radius, y: ent.center.y + Math.sin(a1) * ent.radius },
      });
    }
    return out;
  }
  if (ent.type === 'arc') {
    const n = 12;
    const twoPi = Math.PI * 2;
    const span = ent.ccw
      ? ((ent.endAngle - ent.startAngle) % twoPi + twoPi) % twoPi
      : -(((ent.startAngle - ent.endAngle) % twoPi + twoPi) % twoPi);
    const out: ViewerCompareSegment[] = [];
    for (let i = 0; i < n; i++) {
      const a0 = ent.startAngle + (span * i) / n;
      const a1 = ent.startAngle + (span * (i + 1)) / n;
      out.push({
        p1: { x: ent.center.x + Math.cos(a0) * ent.radius, y: ent.center.y + Math.sin(a0) * ent.radius },
        p2: { x: ent.center.x + Math.cos(a1) * ent.radius, y: ent.center.y + Math.sin(a1) * ent.radius },
      });
    }
    return out;
  }
  return [];
}

function segmentSignature(seg: ViewerCompareSegment, tol: number): string {
  const q = (n: number) => Math.round(n / tol);
  const a = `${q(seg.p1.x)},${q(seg.p1.y)}`;
  const b = `${q(seg.p2.x)},${q(seg.p2.y)}`;
  return a <= b ? `${a}|${b}` : `${b}|${a}`;
}

/**
 * Compares two ViewerDocuments using quantized undirected segment signatures.
 * Segments unique to compareDoc are "added" (green); unique to baseDoc are "removed" (red).
 */
export function compareViewerDocuments(
  baseDoc: ViewerDocument,
  compareDoc: ViewerDocument,
  tolerance = 0.05
): ViewerCompareResult {
  const tol = Math.max(1e-4, tolerance);
  const baseCounts = new Map<string, number>();
  const baseSegs: Array<{ key: string; seg: ViewerCompareSegment }> = [];

  for (const e of baseDoc.entities) {
    for (const seg of entityToSegments(e)) {
      const key = segmentSignature(seg, tol);
      baseCounts.set(key, (baseCounts.get(key) ?? 0) + 1);
      baseSegs.push({ key, seg });
    }
  }

  const added: ViewerCompareSegment[] = [];
  const compareRemaining = new Map(baseCounts);
  let unchangedCount = 0;

  for (const e of compareDoc.entities) {
    for (const seg of entityToSegments(e)) {
      const key = segmentSignature(seg, tol);
      const cnt = compareRemaining.get(key) ?? 0;
      if (cnt > 0) {
        compareRemaining.set(key, cnt - 1);
        unchangedCount++;
      } else {
        added.push(seg);
      }
    }
  }

  const removed: ViewerCompareSegment[] = [];
  const baseCheck = new Map<string, number>();
  for (const e of compareDoc.entities) {
    for (const seg of entityToSegments(e)) {
      const key = segmentSignature(seg, tol);
      baseCheck.set(key, (baseCheck.get(key) ?? 0) + 1);
    }
  }
  for (const item of baseSegs) {
    const cnt = baseCheck.get(item.key) ?? 0;
    if (cnt > 0) {
      baseCheck.set(item.key, cnt - 1);
    } else {
      removed.push(item.seg);
    }
  }

  return {
    compareFilename: compareDoc.filename,
    added,
    removed,
    unchangedCount,
    tolerance: tol,
  };
}

export interface Projected3DPoint {
  x: number;
  y: number;
  depth: number;
}

/**
 * Simple right-handed 3D orbit projection (yaw around Z, pitch tilting X).
 */
export function project3DPoint(
  x: number,
  y: number,
  z: number,
  yawRad: number,
  pitchRad: number
): Projected3DPoint {
  const cosY = Math.cos(yawRad);
  const sinY = Math.sin(yawRad);
  const rx = x * cosY - y * sinY;
  const ry = x * sinY + y * cosY;

  const cosP = Math.cos(pitchRad);
  const sinP = Math.sin(pitchRad);
  const sy = ry * cosP - z * sinP;
  const depth = ry * sinP + z * cosP;

  return { x: rx, y: sy, depth };
}
