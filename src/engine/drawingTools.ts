import {
  bulgeArcPoints,
  createId,
  degToRad,
  dist,
  getTableGridAndTextGeometry,
  pointInPolygon,
  tessellatePolylinePoints,
  tessellatePolylineSegments,
} from './math';
import type {
  ArcEntity,
  BlockDefinition,
  CadEntity,
  CircleEntity,
  DrawingDocument,
  EntityGroup,
  ExternalReference,
  HatchEntity,
  LineEntity,
  LinetypeDefinition,
  Point2D,
  PolylineEntity,
  TableEntity,
} from './types';

export {
  bulgeArcPoints,
  getTableGridAndTextGeometry,
  tessellatePolylinePoints,
  tessellatePolylineSegments,
};

function clipLineWithPolygon(
  origin: Point2D,
  dir: Point2D,
  boundary: Point2D[],
  holes?: Point2D[][]
): Array<[Point2D, Point2D]> {
  const collectIntersections = (poly: Point2D[]): number[] => {
    const ts: number[] = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const vx = b.x - a.x;
      const vy = b.y - a.y;
      const denom = dir.x * vy - dir.y * vx;
      if (Math.abs(denom) < 1e-10) continue;
      const dx = a.x - origin.x;
      const dy = a.y - origin.y;
      const t = (dx * vy - dy * vx) / denom;
      const u = (dx * dir.y - dy * dir.x) / denom;
      if (u >= -1e-7 && u < 1 - 1e-7) {
        ts.push(t);
      }
    }
    ts.sort((x, y) => x - y);
    return ts;
  };

  const ts = collectIntersections(boundary);
  const segs: Array<[Point2D, Point2D]> = [];
  for (let i = 0; i + 1 < ts.length; i += 2) {
    const t0 = ts[i];
    const t1 = ts[i + 1];
    if (t1 - t0 < 1e-6) continue;
    const p0 = { x: origin.x + dir.x * t0, y: origin.y + dir.y * t0 };
    const p1 = { x: origin.x + dir.x * t1, y: origin.y + dir.y * t1 };
    const mid = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
    if (!pointInPolygon(mid, boundary)) continue;
    if (holes && holes.some((h) => h.length >= 3 && pointInPolygon(mid, h))) continue;
    segs.push([p0, p1]);
  }
  return segs;
}

/**
 * Generates clipped world-space hatch fill segments for vector PDF/SVG plotting.
 */
export function generateHatchWorldSegments(
  hatch: HatchEntity,
  maxSegments = 1600
): Array<[Point2D, Point2D]> {
  if (hatch.boundary.length < 3 || hatch.pattern === 'SOLID') return [];

  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const p of hatch.boundary) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  if (!isFinite(minX)) return [];
  const span = Math.max(1e-3, Math.hypot(maxX - minX, maxY - minY));
  const rawStep = Math.max(span / 120, (hatch.scale || 100) * 0.65);

  const originOffset = hatch.origin || { x: 0, y: 0 };
  const hatchStyle = hatch.hatchStyle ?? 0; // 0 = Normal, 1 = Outer, 2 = Ignore
  const effectiveHoles = hatchStyle === 2 ? undefined : hatch.holes;

  const out: Array<[Point2D, Point2D]> = [];
  const emitFamily = (angRad: number, spacing: number, dashOn = 0, dashOff = 0) => {
    const ux = Math.cos(angRad);
    const uy = Math.sin(angRad);
    const nx = -uy;
    const ny = ux;
    const originShiftN = originOffset.x * nx + originOffset.y * ny;
    const corners: Point2D[] = [
      { x: minX, y: minY },
      { x: maxX, y: minY },
      { x: maxX, y: maxY },
      { x: minX, y: maxY },
    ];
    let minN = Infinity,
      maxN = -Infinity;
    for (const c of corners) {
      const n = c.x * nx + c.y * ny;
      if (n < minN) minN = n;
      if (n > maxN) maxN = n;
    }
    const effSpacing = Math.max(span / 140, spacing);
    const startIdx = Math.floor((minN - originShiftN) / effSpacing) - 1;
    const endIdx = Math.ceil((maxN - originShiftN) / effSpacing) + 1;
    for (let k = startIdx; k <= endIdx && out.length < maxSegments; k++) {
      const d = originShiftN + k * effSpacing;
      const origin = { x: nx * d, y: ny * d };
      const clipped = clipLineWithPolygon(origin, { x: ux, y: uy }, hatch.boundary, effectiveHoles);
      for (const [a, b] of clipped) {
        if (dashOn > 1e-5 && dashOff > 1e-5) {
          const segLen = dist(a, b);
          const period = dashOn + dashOff;
          for (let s = 0; s < segLen && out.length < maxSegments; s += period) {
            const sEnd = Math.min(segLen, s + dashOn);
            const t0 = s / segLen;
            const t1 = sEnd / segLen;
            out.push([
              { x: a.x + (b.x - a.x) * t0, y: a.y + (b.y - a.y) * t0 },
              { x: a.x + (b.x - a.x) * t1, y: a.y + (b.y - a.y) * t1 },
            ]);
          }
        } else {
          out.push([a, b]);
        }
        if (out.length >= maxSegments) break;
      }
    }
  };

  if (hatch.definitionLines && hatch.definitionLines.length > 0) {
    for (const dl of hatch.definitionLines) {
      const spacing = Math.max(1e-3, Math.hypot(dl.offset.x, dl.offset.y) || rawStep);
      const posDashes = (dl.dashLengths || []).filter((v) => v > 0);
      const negDashes = (dl.dashLengths || []).filter((v) => v < 0);
      const dashOn = posDashes.length > 0 && negDashes.length > 0 ? posDashes[0] : 0;
      const dashOff = posDashes.length > 0 && negDashes.length > 0 ? Math.abs(negDashes[0]) : 0;
      emitFamily(dl.angle, spacing, dashOn, dashOff);
    }
    return out;
  }

  const baseRad = degToRad(hatch.angle || 0);
  switch (hatch.pattern) {
    case 'ANSI31':
      emitFamily(baseRad + Math.PI / 4, rawStep);
      break;
    case 'ANSI32':
      emitFamily(baseRad + Math.PI / 4, rawStep);
      emitFamily(baseRad + Math.PI / 4 + 0.0001, rawStep * 0.25);
      break;
    case 'GRID':
      emitFamily(baseRad, rawStep);
      emitFamily(baseRad + Math.PI / 2, rawStep);
      break;
    case 'CROSS':
      emitFamily(baseRad + Math.PI / 4, rawStep);
      emitFamily(baseRad - Math.PI / 4, rawStep);
      break;
    case 'BRICK':
      emitFamily(baseRad, rawStep * 0.6);
      emitFamily(baseRad + Math.PI / 2, rawStep * 1.2, rawStep * 0.6, rawStep * 0.6);
      break;
    case 'DOTS':
      emitFamily(baseRad, rawStep * 0.7, rawStep * 0.12, rawStep * 0.58);
      break;
  }
  return out;
}

/**
 * Builds an AutoCAD-style scalloped Revision Cloud between two diagonal corners.
 */
export function buildRevisionCloudEntity(
  p1: Point2D,
  p2: Point2D,
  layerId: string,
  arcChordInput?: number
): PolylineEntity {
  const minX = Math.min(p1.x, p2.x);
  const maxX = Math.max(p1.x, p2.x);
  const minY = Math.min(p1.y, p2.y);
  const maxY = Math.max(p1.y, p2.y);
  const w = Math.max(10, maxX - minX);
  const h = Math.max(10, maxY - minY);
  const perimeter = 2 * (w + h);
  const targetArc = arcChordInput && arcChordInput > 1 ? arcChordInput : Math.max(12, Math.min(w, h) / 4, perimeter / 24);

  const pts: Point2D[] = [];
  const bulges: number[] = [];

  const pushEdge = (a: Point2D, b: Point2D) => {
    const edgeLen = dist(a, b);
    const count = Math.max(2, Math.round(edgeLen / targetArc));
    for (let i = 0; i < count; i++) {
      const t = i / count;
      pts.push({
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
      });
      // Negative bulge creates outward-puffing cloud scallops along CW boundary (or inward along CCW;
      // below edge sequence goes CCW: bottom-left -> bottom-right -> top-right -> top-left, so bulge < 0 puffs outward!)
      bulges.push(-0.48);
    }
  };

  pushEdge({ x: minX, y: minY }, { x: maxX, y: minY });
  pushEdge({ x: maxX, y: minY }, { x: maxX, y: maxY });
  pushEdge({ x: maxX, y: maxY }, { x: minX, y: maxY });
  pushEdge({ x: minX, y: maxY }, { x: minX, y: minY });

  return {
    id: createId('revcloud'),
    type: 'polyline',
    layerId,
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    points: pts,
    bulges,
    closed: true,
    isRevCloud: true,
  };
}

/**
 * Builds AutoCAD-style Center Mark cross + centerlines for a Circle or Arc.
 */
export function buildCenterMarkEntities(
  ent: CircleEntity | ArcEntity,
  layerId: string
): LineEntity[] {
  const r = Math.max(1, ent.radius);
  const ext = r * 1.18;
  const common = {
    layerId,
    color: 'BYLAYER',
    linetype: 'Center' as const,
    lineweight: -1,
    transparency: 0,
  };
  return [
    {
      ...common,
      id: createId('cm_h'),
      type: 'line',
      p1: { x: ent.center.x - ext, y: ent.center.y },
      p2: { x: ent.center.x + ext, y: ent.center.y },
    },
    {
      ...common,
      id: createId('cm_v'),
      type: 'line',
      p1: { x: ent.center.x, y: ent.center.y - ext },
      p2: { x: ent.center.x, y: ent.center.y + ext },
    },
  ];
}

/**
 * Builds a Centerline extending slightly beyond the midpoint corridor of two lines.
 */
export function buildCenterLineEntity(
  line1: { p1: Point2D; p2: Point2D },
  line2: { p1: Point2D; p2: Point2D },
  layerId: string
): LineEntity {
  // Orient line2 along line1 direction so midpoints align properly
  const d1 = { x: line1.p2.x - line1.p1.x, y: line1.p2.y - line1.p1.y };
  const d2 = { x: line2.p2.x - line2.p1.x, y: line2.p2.y - line2.p1.y };
  const flip = d1.x * d2.x + d1.y * d2.y < 0;
  const b1 = flip ? line2.p2 : line2.p1;
  const b2 = flip ? line2.p1 : line2.p2;

  const start = { x: (line1.p1.x + b1.x) / 2, y: (line1.p1.y + b1.y) / 2 };
  const end = { x: (line1.p2.x + b2.x) / 2, y: (line1.p2.y + b2.y) / 2 };
  const len = dist(start, end);
  let p1 = start;
  let p2 = end;
  if (len > 1e-5) {
    const ext = Math.max(len * 0.08, 12);
    const ux = (end.x - start.x) / len;
    const uy = (end.y - start.y) / len;
    p1 = { x: start.x - ux * ext, y: start.y - uy * ext };
    p2 = { x: end.x + ux * ext, y: end.y + uy * ext };
  }
  return {
    id: createId('cl'),
    type: 'line',
    layerId,
    color: 'BYLAYER',
    linetype: 'Center',
    lineweight: -1,
    transparency: 0,
    p1,
    p2,
  };
}

export function buildTableEntity(
  position: Point2D,
  rows: number,
  cols: number,
  colWidth: number,
  rowHeight: number,
  textHeight: number,
  layerId: string
): TableEntity {
  const safeRows = Math.max(1, Math.min(40, Math.round(rows)));
  const safeCols = Math.max(1, Math.min(20, Math.round(cols)));
  const cells: string[][] = [];
  for (let r = 0; r < safeRows; r++) {
    const row: string[] = [];
    for (let c = 0; c < safeCols; c++) {
      if (r === 0) row.push(c === 0 ? 'ITEM' : `COL ${c + 1}`);
      else row.push('');
    }
    cells.push(row);
  }
  return {
    id: createId('table'),
    type: 'table',
    layerId,
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    position,
    rows: safeRows,
    cols: safeCols,
    rowHeights: Array.from({ length: safeRows }, () => Math.max(10, rowHeight)),
    colWidths: Array.from({ length: safeCols }, () => Math.max(20, colWidth)),
    cells,
    textHeight: Math.max(2, textHeight),
    rotation: 0,
    headerRow: true,
  };
}

export function applyMatchPropertiesToEntity(source: CadEntity, target: CadEntity): CadEntity {
  const patched: CadEntity = {
    ...target,
    layerId: source.layerId,
    color: source.color,
    linetype: source.linetype,
    rawLinetype: source.rawLinetype,
    linetypeScale: source.linetypeScale,
    lineweight: source.lineweight,
    transparency: source.transparency,
  };
  if (
    (source.type === 'text' || source.type === 'mtext') &&
    (patched.type === 'text' || patched.type === 'mtext')
  ) {
    return {
      ...patched,
      height: source.height,
      styleId: source.styleId,
    };
  }
  if (source.type === 'dimension' && patched.type === 'dimension') {
    return {
      ...patched,
      styleId: source.styleId,
    };
  }
  return patched;
}

function entityCanonicalSignature(ent: CadEntity, tol: number): string | null {
  const q = (n: number) => Math.round(n / Math.max(1e-6, tol));
  const pt = (p: Point2D) => `${q(p.x)},${q(p.y)}`;
  switch (ent.type) {
    case 'line': {
      const a = pt(ent.p1);
      const b = pt(ent.p2);
      return a <= b ? `LINE:${ent.layerId}:${a}:${b}` : `LINE:${ent.layerId}:${b}:${a}`;
    }
    case 'circle':
      return `CIRCLE:${ent.layerId}:${pt(ent.center)}:${q(ent.radius)}`;
    case 'arc':
      return `ARC:${ent.layerId}:${pt(ent.center)}:${q(ent.radius)}:${Math.round(ent.startAngle * 1e4)}:${Math.round(ent.endAngle * 1e4)}`;
    case 'point':
      return `POINT:${ent.layerId}:${pt(ent.position)}`;
    case 'polyline': {
      if (ent.points.length < 2) return null;
      const fwd = ent.points.map(pt).join('|');
      const rev = [...ent.points].reverse().map(pt).join('|');
      const geom = fwd <= rev ? fwd : rev;
      return `PL:${ent.layerId}:${ent.closed ? 1 : 0}:${geom}`;
    }
    default:
      return null;
  }
}

/**
 * OVERKILL: removes exact/overlapping duplicate geometry in active space.
 */
export function runOverkillCleanup(
  entities: CadEntity[],
  tolerance = 0.05,
  lockedLayerIds?: ReadonlySet<string>
): { cleaned: CadEntity[]; removedCount: number } {
  const seen = new Set<string>();
  const cleaned: CadEntity[] = [];
  let removedCount = 0;

  for (const ent of entities) {
    if (lockedLayerIds && lockedLayerIds.has(ent.layerId)) {
      cleaned.push(ent);
      continue;
    }
    const sig = entityCanonicalSignature(ent, tolerance);
    if (sig) {
      if (seen.has(sig)) {
        removedCount++;
        continue;
      }
      seen.add(sig);
    }
    cleaned.push(ent);
  }
  return { cleaned, removedCount };
}

/**
 * PURGE: removes unused non-0 layers (except active layer) and unreferenced block definitions.
 */
export function purgeUnusedDocumentItems(doc: DrawingDocument): {
  nextDoc: DrawingDocument;
  purgedLayers: number;
  purgedBlocks: number;
} {
  const usedLayerIds = new Set<string>(['0', doc.activeLayerId]);
  const visitedLayerBlocks = new Set<string>();
  const collectLayers = (list?: CadEntity[]) => {
    if (!list) return;
    for (const ent of list) {
      usedLayerIds.add(ent.layerId);
      if (ent.type === 'blockref' && !visitedLayerBlocks.has(ent.blockName)) {
        visitedLayerBlocks.add(ent.blockName);
        const blk = doc.blocks[ent.blockName];
        if (blk) collectLayers(blk.entities);
      }
    }
  };
  collectLayers(doc.entities);
  for (const lay of doc.layouts || []) {
    collectLayers(lay.paperEntities);
  }

  const usedBlockNames = new Set<string>();
  const collectBlocks = (list?: CadEntity[]) => {
    if (!list) return;
    for (const ent of list) {
      if (ent.type === 'blockref' && !usedBlockNames.has(ent.blockName)) {
        usedBlockNames.add(ent.blockName);
        const blk = doc.blocks[ent.blockName];
        if (blk) collectBlocks(blk.entities);
      }
    }
  };
  collectBlocks(doc.entities);
  for (const lay of doc.layouts || []) {
    collectBlocks(lay.paperEntities);
  }

  const nextLayers = doc.layers.filter((l) => l.id === '0' || l.name === '0' || usedLayerIds.has(l.id));
  const purgedLayers = Math.max(0, doc.layers.length - nextLayers.length);

  const nextBlocks: typeof doc.blocks = {};
  let purgedBlocks = 0;
  for (const [name, blk] of Object.entries(doc.blocks)) {
    if (usedBlockNames.has(name) || blk.isUniversalPreset) {
      nextBlocks[name] = blk;
    } else {
      purgedBlocks++;
    }
  }

  return {
    nextDoc: {
      ...doc,
      layers: nextLayers,
      blocks: nextBlocks,
    },
    purgedLayers,
    purgedBlocks,
  };
}

/**
 * AUDIT: validates entities for NaN/degenerate geometry and orphaned layer references, repairing cleanly.
 */
export function auditDocumentEntities(doc: DrawingDocument): {
  nextDoc: DrawingDocument;
  fixedCount: number;
  removedCount: number;
} {
  const layerIds = new Set(doc.layers.map((l) => l.id));
  const fallbackLayer = doc.layers.find((l) => l.id === '0' || l.name === '0')?.id || doc.layers[0]?.id || '0';
  let fixedCount = 0;
  let removedCount = 0;

  const isFinitePt = (p?: Point2D) => Boolean(p && Number.isFinite(p.x) && Number.isFinite(p.y));

  const validateList = (list: CadEntity[]): CadEntity[] => {
    const out: CadEntity[] = [];
    for (const ent of list) {
      let degenerate = false;
      if (ent.type === 'line') {
        if (!isFinitePt(ent.p1) || !isFinitePt(ent.p2) || dist(ent.p1, ent.p2) < 1e-6) degenerate = true;
      } else if (ent.type === 'circle' || ent.type === 'arc') {
        if (!isFinitePt(ent.center) || !Number.isFinite(ent.radius) || ent.radius <= 1e-6) degenerate = true;
      } else if (ent.type === 'polyline' || ent.type === 'mline' || ent.type === 'leader') {
        if (!ent.points || ent.points.length < 2 || ent.points.some((p) => !isFinitePt(p))) degenerate = true;
      } else if (ent.type === 'rect') {
        if (!isFinitePt(ent.p1) || !isFinitePt(ent.p2) || (Math.abs(ent.p1.x - ent.p2.x) < 1e-6 && Math.abs(ent.p1.y - ent.p2.y) < 1e-6)) {
          degenerate = true;
        }
      }
      if (degenerate) {
        removedCount++;
        continue;
      }
      if (!layerIds.has(ent.layerId)) {
        fixedCount++;
        out.push({ ...ent, layerId: fallbackLayer });
      } else {
        out.push(ent);
      }
    }
    return out;
  };

  const nextEntities = validateList(doc.entities);
  const nextLayouts = (doc.layouts || []).map((lay) => ({
    ...lay,
    paperEntities: lay.paperEntities ? validateList(lay.paperEntities) : lay.paperEntities,
  }));

  return {
    nextDoc: {
      ...doc,
      entities: nextEntities,
      layouts: nextLayouts,
    },
    fixedCount,
    removedCount,
  };
}

export const STANDARD_LINETYPE_CATALOG: LinetypeDefinition[] = [
  { name: 'Continuous', baseType: 'Continuous', description: 'Solid continuous line', dashes: [], isIso: false },
  { name: 'Dashed', baseType: 'Dashed', description: 'ACAD Dashed __ __ __', dashes: [12, 6], isIso: false },
  { name: 'Dashed2', baseType: 'Dashed', description: 'ACAD Dashed 0.5x _ _ _', dashes: [6, 3], isIso: false },
  { name: 'Hidden', baseType: 'Hidden', description: 'ACAD Hidden - - - -', dashes: [6, 4], isIso: false },
  { name: 'Hidden2', baseType: 'Hidden', description: 'ACAD Hidden 0.5x - - -', dashes: [3, 2], isIso: false },
  { name: 'Center', baseType: 'Center', description: 'ACAD Center ____ _ ____', dashes: [18, 4, 4, 4], isIso: false },
  { name: 'Center2', baseType: 'Center', description: 'ACAD Center 0.5x ___ _ ___', dashes: [9, 2, 2, 2], isIso: false },
  { name: 'DashDot', baseType: 'DashDot', description: 'ACAD DashDot ____ . ____', dashes: [12, 4, 1.5, 4], isIso: false },
  { name: 'Phantom', baseType: 'Phantom', description: 'ACAD Phantom ____ _ _ ____', dashes: [18, 4, 3, 4, 3, 4], isIso: false },
  { name: 'Phantom2', baseType: 'Phantom', description: 'ACAD Phantom 0.5x ___ _ _', dashes: [9, 2, 1.5, 2, 1.5, 2], isIso: false },
  { name: 'ACAD_ISO02W100', baseType: 'Dashed', description: 'ISO dash __ __ __', dashes: [12, 3], isIso: true },
  { name: 'ACAD_ISO04W100', baseType: 'DashDot', description: 'ISO long-dash dot', dashes: [24, 3, 1, 3], isIso: true },
  { name: 'ACAD_ISO05W100', baseType: 'Phantom', description: 'ISO long-dash double-dot', dashes: [24, 3, 1, 3, 1, 3], isIso: true },
  { name: 'Divide', baseType: 'Phantom', description: 'Divide ____ . . ____', dashes: [14, 4, 1.5, 4, 1.5, 4], isIso: false },
  { name: 'Border', baseType: 'Center', description: 'Border ____ ____ .', dashes: [14, 3, 14, 3, 1.5, 3], isIso: false },
  { name: 'Tracks', baseType: 'Hidden', description: 'Railway sleepers/tracks', dashes: [4, 4], isIso: false },
  { name: 'ZigZag', baseType: 'DashDot', description: 'Electrical/zig-zag', dashes: [8, 2, 3, 2], isIso: false },
];

export function exportTableToCsv(table: TableEntity): string {
  return table.cells
    .map((row) =>
      row
        .map((cell) => {
          const s = String(cell ?? '');
          return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(',')
    )
    .join('\n');
}

export function parseTableCsv(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    if (inQuotes) {
      if (ch === '"' && csvText[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(current);
      current = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && csvText[i + 1] === '\n') i++;
      currentRow.push(current);
      if (currentRow.length > 0) rows.push(currentRow);
      currentRow = [];
      current = '';
    } else {
      current += ch;
    }
  }
  currentRow.push(current);
  if (currentRow.some((c) => c !== '') || rows.length === 0) rows.push(currentRow);
  const maxCols = Math.max(1, ...rows.map((r) => r.length));
  return rows.map((r) => Array.from({ length: maxCols }, (_, idx) => r[idx] ?? ''));
}

export function createGroupFromIds(
  name: string,
  entityIds: string[],
  existingGroups: EntityGroup[] = [],
  description?: string
): EntityGroup {
  const cleanName = name.trim() || `*A${existingGroups.length + 1}`;
  return {
    id: createId('grp'),
    name: cleanName,
    entityIds: Array.from(new Set(entityIds)),
    selectable: true,
    description,
    unnamed: cleanName.startsWith('*'),
  };
}

export function bindXrefAsBlock(
  doc: DrawingDocument,
  xrefId: string
): DrawingDocument {
  const xref = (doc.xrefs || []).find((x) => x.id === xrefId);
  if (!xref) return doc;
  const blockName = xref.name.replace(/[^A-Za-z0-9_-]/g, '_').toUpperCase() || `XREF_${xref.id}`;
  const blkDef: BlockDefinition = {
    name: blockName,
    basePoint: { x: 0, y: 0 },
    description: `Bound from external reference ${xref.fileName}`,
    entities: xref.entities,
  };
  const blkRef: CadEntity = {
    id: createId('blkref'),
    type: 'blockref',
    layerId: doc.activeLayerId || '0',
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    blockName,
    position: { ...xref.position },
    scaleX: xref.scaleX,
    scaleY: xref.scaleY,
    rotation: xref.rotation,
  };
  return {
    ...doc,
    blocks: {
      ...doc.blocks,
      ...(xref.blocks || {}),
      [blockName]: blkDef,
    },
    entities: [...doc.entities, blkRef],
    xrefs: (doc.xrefs || []).filter((x) => x.id !== xrefId),
  };
}


