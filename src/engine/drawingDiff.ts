import { getEntityBBox } from './math';
import type { CadEntity, DrawingDocument, Point2D, PolylineEntity } from './types';

export interface DiffSectionSummary {
  added: string[];
  removed: string[];
  modified: string[];
}

export interface DrawingDiffReport {
  added: CadEntity[];
  removed: CadEntity[];
  modified: Array<{ id: string; before: CadEntity; after: CadEntity }>;
  unchangedCount: number;
  layerChanges: DiffSectionSummary;
  blockChanges: DiffSectionSummary;
  summary: string;
}

/**
 * Produces a canonical string with sorted object keys and numbers rounded to
 * the specified decimal tolerance so float drift or key order never trigger false diffs.
 */
function canonicalizeValue(value: unknown, tolerance = 1e-6): string {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return String(value);
    const rounded = Math.round(value / tolerance) * tolerance;
    return Object.is(rounded, -0) ? '0' : Number(rounded.toPrecision(12)).toString();
  }
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => canonicalizeValue(v, tolerance)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalizeValue(obj[k], tolerance)}`).join(',')}}`;
}

export function areValuesEquivalent(a: unknown, b: unknown, tolerance = 1e-6): boolean {
  return canonicalizeValue(a, tolerance) === canonicalizeValue(b, tolerance);
}

/**
 * Compares two DrawingDocument revisions using float-tolerant canonical matching
 * and classifies added, removed, and modified entities, layers, and blocks.
 */
export function compareDrawings(
  baseDoc: DrawingDocument,
  currentDoc: DrawingDocument,
  tolerance = 1e-6
): DrawingDiffReport {
  const baseMap = new Map<string, CadEntity>();
  for (const e of baseDoc.entities) baseMap.set(e.id, e);

  const curMap = new Map<string, CadEntity>();
  for (const e of currentDoc.entities) curMap.set(e.id, e);

  const added: CadEntity[] = [];
  const removed: CadEntity[] = [];
  const modified: Array<{ id: string; before: CadEntity; after: CadEntity }> = [];
  let unchangedCount = 0;

  for (const [id, curEnt] of curMap) {
    const baseEnt = baseMap.get(id);
    if (!baseEnt) {
      added.push(curEnt);
    } else if (!areValuesEquivalent(baseEnt, curEnt, tolerance)) {
      modified.push({ id, before: baseEnt, after: curEnt });
    } else {
      unchangedCount++;
    }
  }

  for (const [id, baseEnt] of baseMap) {
    if (!curMap.has(id)) {
      removed.push(baseEnt);
    }
  }

  const diffMap = <T,>(a: Map<string, T>, b: Map<string, T>): DiffSectionSummary => {
    const res: DiffSectionSummary = { added: [], removed: [], modified: [] };
    for (const [k, bv] of b) {
      const av = a.get(k);
      if (av === undefined) res.added.push(k);
      else if (!areValuesEquivalent(av, bv, tolerance)) res.modified.push(k);
    }
    for (const k of a.keys()) {
      if (!b.has(k)) res.removed.push(k);
    }
    return res;
  };

  const baseLayers = new Map(baseDoc.layers.map((l) => [l.name || l.id, l]));
  const curLayers = new Map(currentDoc.layers.map((l) => [l.name || l.id, l]));
  const layerChanges = diffMap(baseLayers, curLayers);

  const baseBlocks = new Map(Object.entries(baseDoc.blocks || {}));
  const curBlocks = new Map(Object.entries(currentDoc.blocks || {}));
  const blockChanges = diffMap(baseBlocks, curBlocks);

  const layerTotal = layerChanges.added.length + layerChanges.removed.length + layerChanges.modified.length;
  const blockTotal = blockChanges.added.length + blockChanges.removed.length + blockChanges.modified.length;
  const extras: string[] = [];
  if (layerTotal > 0) extras.push(`${layerTotal} layer change${layerTotal === 1 ? '' : 's'}`);
  if (blockTotal > 0) extras.push(`${blockTotal} block change${blockTotal === 1 ? '' : 's'}`);

  return {
    added,
    removed,
    modified,
    unchangedCount,
    layerChanges,
    blockChanges,
    summary: `+${added.length} added · -${removed.length} removed · ~${modified.length} modified · ${unchangedCount} unchanged${extras.length ? ` · ${extras.join(' · ')}` : ''}`,
  };
}

/**
 * Generates temporary color-coded overlay entities (green added, red removed, amber modified)
 * placed on a dedicated comparison layer.
 */
export function buildDiffOverlayEntities(report: DrawingDiffReport, layerId = 'DIFF-COMPARE'): CadEntity[] {
  const out: CadEntity[] = [];
  for (const e of report.added) {
    out.push({ ...e, id: `diff_add_${e.id}`, layerId, color: '#10b981', lineweight: 0.45 });
  }
  for (const e of report.removed) {
    out.push({ ...e, id: `diff_rem_${e.id}`, layerId, color: '#ef4444', lineweight: 0.45 });
  }
  for (const m of report.modified) {
    out.push({ ...m.after, id: `diff_mod_${m.id}`, layerId, color: '#f59e0b', lineweight: 0.45 });
  }
  return out;
}

function makeScallopedCloud(
  id: string,
  layerId: string,
  color: string,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  padding: number
): PolylineEntity {
  const x1 = minX - padding;
  const y1 = minY - padding;
  const x2 = maxX + padding;
  const y2 = maxY + padding;
  const w = Math.max(padding * 2, x2 - x1);
  const h = Math.max(padding * 2, y2 - y1);
  const perimeter = 2 * (w + h);
  const arcSpan = Math.max(padding * 1.4, perimeter / 24);

  const corners: Point2D[] = [
    { x: x1, y: y1 },
    { x: x2, y: y1 },
    { x: x2, y: y2 },
    { x: x1, y: y2 },
  ];
  const points: Point2D[] = [];
  const bulges: number[] = [];
  for (let i = 0; i < 4; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % 4];
    const edgeLen = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.max(1, Math.round(edgeLen / arcSpan));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      points.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      bulges.push(-0.42);
    }
  }

  return {
    id,
    type: 'polyline',
    layerId,
    color,
    linetype: 'Continuous',
    lineweight: 0.35,
    transparency: 0,
    points,
    bulges,
    closed: true,
  };
}

/**
 * Generates scalloped revision cloud polylines encircling every added, removed,
 * or modified entity bounding box in the diff report.
 */
export function buildDiffRevisionClouds(
  report: DrawingDiffReport,
  layerId = 'DIFF-CLOUDS',
  padding = 12
): PolylineEntity[] {
  const clouds: PolylineEntity[] = [];
  const pushCloud = (ent: CadEntity, prefix: string, color: string) => {
    const bb = getEntityBBox(ent);
    if (!bb) return;
    clouds.push(
      makeScallopedCloud(`${prefix}_${ent.id}`, layerId, color, bb.minX, bb.minY, bb.maxX, bb.maxY, padding)
    );
  };
  for (const e of report.added) pushCloud(e, 'revcloud_add', '#10b981');
  for (const e of report.removed) pushCloud(e, 'revcloud_rem', '#ef4444');
  for (const m of report.modified) pushCloud(m.after, 'revcloud_mod', '#f59e0b');
  return clouds;
}

export function formatDiffReportCsv(report: DrawingDiffReport): string {
  const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const rows: string[] = ['Category,Status,ID,Type,Layer'];
  for (const e of report.added) {
    rows.push(['Entity', 'Added', escape(e.id), e.type, escape(e.layerId)].join(','));
  }
  for (const e of report.removed) {
    rows.push(['Entity', 'Removed', escape(e.id), e.type, escape(e.layerId)].join(','));
  }
  for (const m of report.modified) {
    rows.push(['Entity', 'Modified', escape(m.id), m.after.type, escape(m.after.layerId)].join(','));
  }
  for (const name of report.layerChanges.added) rows.push(['Layer', 'Added', escape(name), 'layer', ''].join(','));
  for (const name of report.layerChanges.removed) rows.push(['Layer', 'Removed', escape(name), 'layer', ''].join(','));
  for (const name of report.layerChanges.modified) rows.push(['Layer', 'Modified', escape(name), 'layer', ''].join(','));
  for (const name of report.blockChanges.added) rows.push(['Block', 'Added', escape(name), 'block', ''].join(','));
  for (const name of report.blockChanges.removed) rows.push(['Block', 'Removed', escape(name), 'block', ''].join(','));
  for (const name of report.blockChanges.modified) rows.push(['Block', 'Modified', escape(name), 'block', ''].join(','));
  return rows.join('\n');
}

export function formatDiffReportJson(report: DrawingDiffReport): string {
  return JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      summary: report.summary,
      counts: {
        added: report.added.length,
        removed: report.removed.length,
        modified: report.modified.length,
        unchanged: report.unchangedCount,
      },
      addedIds: report.added.map((e) => ({ id: e.id, type: e.type, layerId: e.layerId })),
      removedIds: report.removed.map((e) => ({ id: e.id, type: e.type, layerId: e.layerId })),
      modifiedIds: report.modified.map((m) => ({ id: m.id, type: m.after.type, layerId: m.after.layerId })),
      layerChanges: report.layerChanges,
      blockChanges: report.blockChanges,
    },
    null,
    2
  );
}

