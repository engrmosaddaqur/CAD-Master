import {
  Dwg_File_Type,
  LibreDwg,
  type DwgDatabase,
  type DwgEntity,
  type LibreDwgEx,
} from '@mlightcad/libredwg-web';
import {
  aciToHex,
  cleanAutoCadText,
  classifyHatchPattern,
  importFromDxf,
  insunitsToUnitName,
  normalizeLinetype,
  tessellateBulgePolyline,
  type DxfConversionReport,
} from './dxf';
import { createId, getDocumentBBox, radToDeg, scaleEntity, translateEntity } from './math';
import { mapDxfDimblkToArrowStyle } from './arrowheads';
import { PAPER_DIMENSIONS_MM } from './pdfPrint';
import { createBlankMetricDocument } from './templates';
import { aunitsToFormat, lunitsToFormat } from './units';
import {
  buildOcsBasis,
  decodeDwgTransparency,
  evaluateCadFieldExpression,
  extractAcisWireframeEntities,
  hasMTextRichMarkup,
  matchPaperSizeFromMm,
  parseComplexLinetypeElements,
  resolveCadFontFamily,
  resolveSpatialFilterPolygon,
  transformOcsPointToWcs,
} from './dwgNativeSupport';
import type {
  BlockDefinition,
  CadEntity,
  ComplexLinetypeElement,
  DimensionArrowStyle,
  DimensionStyle,
  DrawingDocument,
  ExternalReference,
  HatchDefinitionLine,
  HatchEntity,
  HatchGradientType,
  Layer,
  LayoutTab,
  LinetypeName,
  PaperViewport,
  Point2D,
  TableEntity,
  TableMergedRange,
  TextStyle,
} from './types';

let libreDwgPromise: Promise<LibreDwgEx> | null = null;

export interface DwgImportProgress {
  stage: 'wasm' | 'reading' | 'converting' | 'mapping' | 'fallback';
  label: string;
  detail?: string;
  percent?: number;
  entityCount?: number;
}

function getCandidateWasmDirs(): string[] {
  const loc = typeof globalThis !== 'undefined' ? (globalThis as { location?: Location }).location : undefined;
  if (!loc) {
    return ['./public/wasm', './node_modules/@mlightcad/libredwg-web/wasm'];
  }
  const candidates: string[] = [];
  if (loc.origin && loc.origin !== 'null' && loc.protocol !== 'file:') {
    try {
      candidates.push(new URL('/wasm', loc.origin).href.replace(/\/$/, ''));
    } catch {
      // Ignore malformed origin URL
    }
  }
  try {
    const resolved = new URL('wasm', loc.href).href.replace(/\/$/, '');
    candidates.push(resolved);
  } catch {
    // Ignore malformed base URL
  }
  try {
    const parentResolved = new URL('../wasm', loc.href).href.replace(/\/$/, '');
    candidates.push(parentResolved);
  } catch {
    // Ignore malformed parent URL
  }
  if (loc.protocol === 'file:') {
    candidates.push('./wasm', '../wasm', 'wasm');
  } else {
    candidates.push('/wasm', './wasm');
  }
  return Array.from(new Set(candidates));
}

export function isUsableWasmProbeResponse(probe: Response | null): boolean {
  if (!probe) return true;
  if (probe.status === 405) return true;
  if (!probe.ok) return false;
  const contentType = probe.headers?.get?.('content-type') || '';
  if (/text\/html|application\/json|text\/plain/i.test(contentType)) return false;
  return true;
}

export async function getLibreDwg(): Promise<LibreDwgEx> {
  if (!libreDwgPromise) {
    libreDwgPromise = (async () => {
      const dirs = getCandidateWasmDirs();
      const loc = typeof globalThis !== 'undefined' ? (globalThis as { location?: Location }).location : undefined;
      const validDirs: string[] = [];
      let lastErr: unknown = null;
      for (const dir of dirs) {
        try {
          if (loc && loc.protocol !== 'file:') {
            const probe = await fetch(`${dir}/libredwg-web.wasm`, { method: 'HEAD' }).catch(() => null);
            if (!isUsableWasmProbeResponse(probe)) continue;
          }
          validDirs.push(dir);
          return await LibreDwg.create(dir);
        } catch (err) {
          lastErr = err;
        }
      }
      // Final fallback: let LibreDwg resolve its bundled WASM asset directly (avoids bad/HTML /wasm dirs)
      try {
        return await LibreDwg.create();
      } catch (err) {
        lastErr = lastErr || err;
      }
      if (validDirs.length > 0) {
        try {
          return await LibreDwg.create(validDirs[0]);
        } catch (err) {
          lastErr = lastErr || err;
        }
      }
      const finalErr = lastErr || new Error('Unable to locate libredwg-web.wasm asset.');
      if (finalErr instanceof Error && /out of memory|wasm memory/i.test(finalErr.message)) {
        throw new Error(
          'Browser memory limit reached while initializing DWG engine. Close unused tabs or convert the .DWG to .DXF.'
        );
      }
      throw finalErr;
    })().catch((err) => {
      libreDwgPromise = null;
      throw err;
    });
  }
  return libreDwgPromise;
}

export function isBinaryDxf(bytes: Uint8Array | ArrayBuffer): boolean {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (view.length < 18) return false;
  const sig = 'AutoCAD Binary DXF';
  for (let i = 0; i < sig.length; i++) {
    if (view[i] !== sig.charCodeAt(i)) return false;
  }
  return true;
}

function rgb24ToHex(rgb?: number): string | null {
  if (typeof rgb !== 'number' || !Number.isFinite(rgb) || rgb < 0) return null;
  const val = Math.trunc(rgb) & 0xffffff;
  return `#${val.toString(16).padStart(6, '0')}`;
}

/**
 * AutoCAD treats ACI 7 and pure #000000 as contrasting foreground color
 * (black on paper, white on dark model-space viewport). Flip near-black
 * colors to #ffffff so DWG lines never become invisible on #000000 canvas.
 */
export function ensureDarkCanvasContrast(hex: string): string {
  if (!hex || hex === 'BYLAYER') return hex || 'BYLAYER';
  const clean = hex.trim().toLowerCase();
  const m = clean.match(/^#([0-9a-f]{6})$/);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  if (luma < 14) return '#ffffff';
  return `#${m[1]}`;
}

function resolveDwgColor(ent: { color?: number; colorIndex?: number }): string {
  const idx = typeof ent.colorIndex === 'number' && Number.isFinite(ent.colorIndex)
    ? Math.trunc(ent.colorIndex)
    : undefined;

  if (idx === 0) return 'BYBLOCK';
  if (idx === 256) {
    // Only honor explicit true-color when RGB differs from LibreDWG default black/white
    if (typeof ent.color === 'number' && Number.isFinite(ent.color) && ent.color > 0 && ent.color !== 0xffffff) {
      const hex = rgb24ToHex(ent.color);
      if (hex) return ensureDarkCanvasContrast(hex);
    }
    return 'BYLAYER';
  }

  // Explicit true-color (non-zero when ACI is absent or non-BYLAYER)
  if (typeof ent.color === 'number' && Number.isFinite(ent.color) && ent.color > 0 && ent.color !== 0xffffff) {
    const hex = rgb24ToHex(ent.color);
    if (hex) return ensureDarkCanvasContrast(hex);
  }

  if (idx !== undefined) {
    return ensureDarkCanvasContrast(aciToHex(Math.abs(idx)));
  }

  if (ent.color === 0) return 'BYLAYER';
  return 'BYLAYER';
}

function mapDwgLineweight(rawLw: unknown): number {
  const lw = Number(rawLw);
  if (!Number.isFinite(lw)) return -1;
  if (lw === -1) return -1; // BYLAYER
  if (lw === -2) return -2; // BYBLOCK
  if (lw === -3 || lw === 0) return 0.25; // DEFAULT
  // LibreDWG/DXF lineweights are often stored in hundredths of mm (e.g. 25 = 0.25mm)
  return lw > 3 ? Math.max(0.05, lw / 100) : Math.max(0.05, lw);
}

function resolveLayerColor(layer: { color?: number; colorIndex?: number }): string {
  const idx =
    typeof layer.colorIndex === 'number' && Number.isFinite(layer.colorIndex)
      ? Math.abs(Math.trunc(layer.colorIndex))
      : undefined;

  // Note: LibreDWG initializes layer.color to 0xffffff (16777215) by default even when an ACI colorIndex is set
  const hasExplicitTrueColor =
    typeof layer.color === 'number' &&
    Number.isFinite(layer.color) &&
    layer.color !== 16777215 &&
    layer.color !== 0;

  if (hasExplicitTrueColor) {
    const hex = rgb24ToHex(layer.color);
    if (hex) return ensureDarkCanvasContrast(hex);
  }
  if (idx !== undefined && idx >= 1 && idx <= 255) {
    return ensureDarkCanvasContrast(aciToHex(idx));
  }
  const fallbackHex = rgb24ToHex(layer.color);
  return ensureDarkCanvasContrast(fallbackHex || '#ffffff');
}

function toArrayBuffer(input: ArrayBuffer | Uint8Array): ArrayBuffer {
  if (input instanceof ArrayBuffer) return input;
  if (
    input.buffer instanceof ArrayBuffer &&
    input.byteOffset === 0 &&
    input.byteLength === input.buffer.byteLength
  ) {
    return input.buffer;
  }
  const copy = new Uint8Array(input.byteLength);
  copy.set(input);
  return copy.buffer;
}

function isNonZeroPt(pt: { x?: number; y?: number } | null | undefined): boolean {
  if (!pt) return false;
  return (Number(pt.x) || 0) !== 0 || (Number(pt.y) || 0) !== 0;
}

function isInvertedZExtrusion(extrusion?: { x?: number; y?: number; z?: number } | null): boolean {
  if (!extrusion) return false;
  const ex = Number(extrusion.x) || 0;
  const ey = Number(extrusion.y) || 0;
  const ez = Number(extrusion.z);
  return Number.isFinite(ez) && ez < -0.5 && Math.hypot(ex, ey) < 0.05;
}

function evaluateDwgBSpline(
  controlPoints: Point2D[],
  degree: number,
  knots: number[],
  weights?: number[],
  samplesPerSpan = 10
): Point2D[] | null {
  const n = controlPoints.length;
  if (n < 2 || !Number.isInteger(degree) || degree < 1 || degree > n - 1) return null;
  if (!Array.isArray(knots) || knots.length !== n + degree + 1) return null;
  const domainMin = Number(knots[degree]);
  const domainMax = Number(knots[knots.length - 1 - degree]);
  if (!Number.isFinite(domainMin) || !Number.isFinite(domainMax) || domainMax <= domainMin) {
    return null;
  }

  const wSafe =
    Array.isArray(weights) && weights.length === n
      ? weights.map((w) => (Number.isFinite(Number(w)) && Number(w) > 0 ? Number(w) : 1))
      : new Array<number>(n).fill(1);

  const spans: number[] = [domainMin];
  for (let k = degree + 1; k < knots.length - degree; k++) {
    const kv = Number(knots[k]);
    if (kv > spans[spans.length - 1] + 1e-9 && kv <= domainMax) {
      spans.push(kv);
    }
  }
  if (spans[spans.length - 1] < domainMax - 1e-9) spans.push(domainMax);
  if (spans.length < 2) return null;

  const spanCount = spans.length - 1;
  const effSamples = spanCount > 240 ? 1 : Math.max(3, Math.min(samplesPerSpan, Math.ceil(140 / spanCount)));
  const out: Point2D[] = [];

  for (let sIdx = 0; sIdx < spanCount; sIdx++) {
    const u0 = spans[sIdx];
    const u1 = spans[sIdx + 1];
    const endStep = sIdx === spanCount - 1 ? effSamples : effSamples - 1;
    for (let step = 0; step <= endStep; step++) {
      const u = Math.min(domainMax, Math.max(domainMin, u0 + ((u1 - u0) * step) / effSamples));
      let span = degree;
      for (; span < knots.length - 1 - degree; span++) {
        if (u >= knots[span] && u <= knots[span + 1]) break;
      }
      const vx = new Array<number>(n);
      const vy = new Array<number>(n);
      const vw = new Array<number>(n);
      for (let i = 0; i < n; i++) {
        const wi = wSafe[i];
        vx[i] = controlPoints[i].x * wi;
        vy[i] = controlPoints[i].y * wi;
        vw[i] = wi;
      }
      for (let l = 1; l <= degree; l++) {
        for (let i = span; i >= span - degree + l; i--) {
          const denom = knots[i + degree + 1 - l] - knots[i];
          const alpha = denom === 0 ? 0 : (u - knots[i]) / denom;
          vx[i] = (1 - alpha) * vx[i - 1] + alpha * vx[i];
          vy[i] = (1 - alpha) * vy[i - 1] + alpha * vy[i];
          vw[i] = (1 - alpha) * vw[i - 1] + alpha * vw[i];
        }
      }
      const w = vw[span] || 1;
      out.push({ x: vx[span] / w, y: vy[span] / w });
    }
  }
  return out.length >= 2 ? out : null;
}

interface DwgMappingContext {
  defaultTextHeight: number;
  styleHeights: Map<string, number>;
  styleWidthFactors: Map<string, number>;
  styleIdsByName: Map<string, string>;
  populatedBlockNames: Set<string>;
  linetypePatterns: Record<string, number[]>;
  dimStylesByName: Map<string, DimensionStyle>;
  defaultDimStyleId: string;
  imageDefsByHandle: Map<string, { fileName: string; width: number; height: number }>;
  xrefsCollected: ExternalReference[];
  spatialFilterByOwner: Map<string, Point2D[]>;
  mleaderStylesByHandle: Map<string, { arrowSize?: number; doglegLength?: number; leaderLineType?: number; textHeight?: number }>;
  filename?: string;
  units?: string;
  insideBlockDefinition?: boolean;
  insideDimensionBlock?: boolean;
}

function mapDwgArrowStyle(dimblk?: string, dimtsz?: number): DimensionArrowStyle {
  return mapDxfDimblkToArrowStyle(dimblk, dimtsz);
}

function getUnitFallbackTextHeight(units: string): number {
  switch (units) {
    case 'm':
      return 0.25;
    case 'ft':
      return 0.75;
    case 'in':
      return 8;
    case 'cm':
      return 15;
    default:
      return 120;
  }
}

function dedupeClosePoints(pts: Point2D[], eps = 1e-6): Point2D[] {
  if (pts.length === 0) return pts;
  const out: Point2D[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const prev = out[out.length - 1];
    if (Math.hypot(pts[i].x - prev.x, pts[i].y - prev.y) > eps) {
      out.push(pts[i]);
    }
  }
  if (out.length > 2) {
    const first = out[0];
    const last = out[out.length - 1];
    if (Math.hypot(last.x - first.x, last.y - first.y) <= eps) {
      out.pop();
    }
  }
  return out;
}

function chainHatchEdgeSegments(segs: Point2D[][]): Point2D[] {
  const valid = segs.filter((s) => s.length >= 2);
  if (valid.length === 0) return [];
  if (valid.length === 1) return dedupeClosePoints(valid[0]);

  const used = new Array<boolean>(valid.length).fill(false);
  const chain: Point2D[] = [...valid[0]];
  used[0] = true;

  for (let step = 1; step < valid.length; step++) {
    const tail = chain[chain.length - 1];
    let bestIdx = -1;
    let bestRev = false;
    let bestDist = Infinity;
    for (let i = 0; i < valid.length; i++) {
      if (used[i]) continue;
      const seg = valid[i];
      const dStart = Math.hypot(seg[0].x - tail.x, seg[0].y - tail.y);
      if (dStart < bestDist) {
        bestDist = dStart;
        bestIdx = i;
        bestRev = false;
      }
      const dEnd = Math.hypot(seg[seg.length - 1].x - tail.x, seg[seg.length - 1].y - tail.y);
      if (dEnd < bestDist) {
        bestDist = dEnd;
        bestIdx = i;
        bestRev = true;
      }
    }
    if (bestIdx === -1) break;
    used[bestIdx] = true;
    const chosen = bestRev ? [...valid[bestIdx]].reverse() : valid[bestIdx];
    const startIdx = bestDist < 1e-3 ? 1 : 0;
    for (let k = startIdx; k < chosen.length; k++) {
      chain.push(chosen[k]);
    }
  }
  return dedupeClosePoints(chain);
}

function polygonSignedArea(poly: Point2D[]): number {
  let area = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    area += a.x * b.y - b.x * a.y;
  }
  return area * 0.5;
}

function pointInPolygon(pt: Point2D, poly: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x,
      yi = poly[i].y;
    const xj = poly[j].x,
      yj = poly[j].y;
    const intersect = yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi || 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function getPolygonInteriorProbe(poly: Point2D[]): Point2D {
  let sx = 0,
    sy = 0;
  for (const p of poly) {
    sx += p.x;
    sy += p.y;
  }
  const centroid = { x: sx / poly.length, y: sy / poly.length };
  if (pointInPolygon(centroid, poly)) return centroid;
  return poly[0];
}

function organizeHatchLoops(
  rawLoops: Array<{ pts: Point2D[]; typeFlag: number }>,
  hatchStyle: number
): Array<{ boundary: Point2D[]; holes: Point2D[][] }> {
  interface LoopInfo {
    pts: Point2D[];
    typeFlag: number;
    area: number;
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
    cx: number;
    cy: number;
    probe: Point2D;
    parentIdx: number;
    depth: number;
  }

  const unique: LoopInfo[] = [];
  for (const item of rawLoops) {
    if (item.pts.length < 3) continue;
    const area = Math.abs(polygonSignedArea(item.pts));
    if (area < 1e-9) continue;
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity,
      sx = 0,
      sy = 0;
    for (const p of item.pts) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
      sx += p.x;
      sy += p.y;
    }
    const cx = sx / item.pts.length;
    const cy = sy / item.pts.length;
    const tol = Math.max(1e-4, Math.hypot(maxX - minX, maxY - minY) * 1e-4);
    const isDup = unique.some(
      (u) =>
        Math.abs(u.area - area) <= Math.max(1e-5, area * 1e-3) &&
        Math.abs(u.cx - cx) <= tol &&
        Math.abs(u.cy - cy) <= tol &&
        Math.abs(u.minX - minX) <= tol &&
        Math.abs(u.maxX - maxX) <= tol
    );
    if (isDup) continue;
    unique.push({
      pts: item.pts,
      typeFlag: item.typeFlag,
      area,
      minX,
      minY,
      maxX,
      maxY,
      cx,
      cy,
      probe: getPolygonInteriorProbe(item.pts),
      parentIdx: -1,
      depth: 0,
    });
  }

  if (unique.length === 0) return [];
  if (unique.length === 1) return [{ boundary: unique[0].pts, holes: [] }];

  // Sort largest area first so strict containment forms a forest of outer boundaries -> inner holes
  unique.sort((a, b) => b.area - a.area);

  for (let i = 0; i < unique.length; i++) {
    const child = unique[i];
    // Find smallest enclosing parent loop
    for (let j = i - 1; j >= 0; j--) {
      const cand = unique[j];
      if (
        child.minX >= cand.minX - 1e-3 &&
        child.maxX <= cand.maxX + 1e-3 &&
        child.minY >= cand.minY - 1e-3 &&
        child.maxY <= cand.maxY + 1e-3 &&
        (pointInPolygon(child.probe, cand.pts) || pointInPolygon(child.pts[0], cand.pts))
      ) {
        child.parentIdx = j;
        child.depth = cand.depth + 1;
        break;
      }
    }
  }

  // hatchStyle: 0 = Normal (even-odd islands), 1 = Outer (fill depth 0 with depth 1 holes only), 2 = Ignore (fill depth 0 only)
  const groups = new Map<number, { boundary: Point2D[]; holes: Point2D[][] }>();
  for (let i = 0; i < unique.length; i++) {
    const l = unique[i];
    if (hatchStyle === 2) {
      if (l.depth === 0) groups.set(i, { boundary: l.pts, holes: [] });
      continue;
    }
    if (hatchStyle === 1 && l.depth > 1) {
      continue;
    }
    if (l.depth % 2 === 0) {
      groups.set(i, { boundary: l.pts, holes: [] });
    } else if (l.parentIdx >= 0) {
      const parentGroup = groups.get(l.parentIdx);
      if (parentGroup) parentGroup.holes.push(l.pts);
    }
  }

  if (groups.size === 0) {
    return [{ boundary: unique[0].pts, holes: unique.slice(1).map((u) => u.pts) }];
  }
  return Array.from(groups.values());
}

function mapSingleDwgEntity(
  ent: DwgEntity,
  ensureLayer: (name: string) => Layer,
  skippedTypes: Record<string, number>,
  ctx: DwgMappingContext
): CadEntity[] {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const e = ent as any;
  if (e.isVisible === false) return [];

  const layer = ensureLayer(ent.layer || '0');
  const color = resolveDwgColor(ent);
  const ltClean = ent.lineType ? String(ent.lineType).trim() : '';
  const ltUpper = ltClean.toUpperCase();
  const ltPattern = ltUpper ? ctx.linetypePatterns[ltUpper] : undefined;
  const linetype: LinetypeName | 'BYLAYER' | 'BYBLOCK' =
    ltUpper === 'BYBLOCK'
      ? 'BYBLOCK'
      : ltClean && ltUpper !== 'BYLAYER'
        ? normalizeLinetype(ltClean, ltPattern)
        : 'BYLAYER';
  const rawLtScale = Number(e.lineTypeScale ?? e.linetypeScale);
  const ocs = buildOcsBasis(e.extrusionDirection);
  const flipOcsX = ocs.isInvertedZ;
  const toWcs = (pt: { x?: number; y?: number; z?: number }) => transformOcsPointToWcs(pt, ocs, Number(e.elevation) || 0);
  const transparency = decodeDwgTransparency(e.transparency, e.transparencyType);

  const base = {
    layerId: layer.id,
    color,
    linetype,
    ...(ltClean && ltUpper !== 'BYLAYER' && ltUpper !== 'BYBLOCK' ? { rawLinetype: ltClean } : {}),
    ...(Number.isFinite(rawLtScale) && rawLtScale > 0 && rawLtScale !== 1 ? { linetypeScale: rawLtScale } : {}),
    lineweight: mapDwgLineweight(e.lineweight ?? e.lineWeight),
    transparency,
  };

  switch (ent.type) {
    case 'LINE': {
      if (!e.startPoint || !e.endPoint) return [];
      return [
        {
          ...base,
          id: createId('line'),
          type: 'line',
          p1: { x: Number(e.startPoint.x) || 0, y: Number(e.startPoint.y) || 0 },
          p2: { x: Number(e.endPoint.x) || 0, y: Number(e.endPoint.y) || 0 },
        },
      ];
    }

    case 'CIRCLE': {
      if (!e.center) return [];
      const wc = toWcs(e.center);
      return [
        {
          ...base,
          id: createId('circle'),
          type: 'circle',
          center: wc,
          radius: Math.max(0.01, Number(e.radius) || 10),
        },
      ];
    }

    case 'ARC': {
      if (!e.center) return [];
      const sa = Number(e.startAngle) || 0;
      const ea = Number(e.endAngle) || Math.PI / 2;
      const wc = toWcs(e.center);
      const axisAngle = !ocs.isIdentity && !ocs.isInvertedZ ? Math.atan2(ocs.ax[1], ocs.ax[0]) : 0;
      return [
        {
          ...base,
          id: createId('arc'),
          type: 'arc',
          center: wc,
          radius: Math.max(0.01, Number(e.radius) || 10),
          startAngle: flipOcsX ? Math.PI - ea : sa + axisAngle,
          endAngle: flipOcsX ? Math.PI - sa : ea + axisAngle,
        },
      ];
    }

    case 'ELLIPSE': {
      if (!e.center || !e.majorAxisEndPoint) return [];
      const mx = (Number(e.majorAxisEndPoint.x) || 10) * (flipOcsX ? -1 : 1);
      const my = Number(e.majorAxisEndPoint.y) || 0;
      const rx = Math.max(0.01, Math.hypot(mx, my));
      const ratio = Math.max(0.01, Number(e.axisRatio) || 0.5);
      const sa = Number(e.startAngle);
      const ea = Number(e.endAngle);
      const hasArcRange =
        Number.isFinite(sa) &&
        Number.isFinite(ea) &&
        Math.abs(Math.abs(ea - sa) - Math.PI * 2) > 1e-3 &&
        Math.abs(ea - sa) > 1e-4;
      return [
        {
          ...base,
          id: createId('ellipse'),
          type: 'ellipse',
          center: { x: (Number(e.center.x) || 0) * (flipOcsX ? -1 : 1), y: Number(e.center.y) || 0 },
          rx,
          ry: Math.max(0.01, rx * ratio),
          rotation: Math.atan2(my, mx),
          ...(hasArcRange ? { startAngle: sa, endAngle: ea } : {}),
        },
      ];
    }

    case 'LWPOLYLINE': {
      const verts: Array<{ x: number; y: number; bulge?: number }> = Array.isArray(e.vertices)
        ? e.vertices.map((v: { x?: number; y?: number; bulge?: number }) => ({
            x: Number(v.x) || 0,
            y: Number(v.y) || 0,
            bulge: Number(v.bulge) || 0,
          }))
        : [];
      const flag = Number(e.flag || 0);
      // Binary DWG sets bit 0x200 (512) for closed LWPOLYLINE, whereas DXF uses bit 1
      const closed = Boolean(e.closed) || (flag & 1) !== 0 || (flag & 0x200) !== 0;
      let pts = tessellateBulgePolyline(verts, closed);
      if (pts.length < 2) return [];
      if (!ocs.isIdentity) pts = pts.map((pt) => toWcs(pt));
      return [
        {
          ...base,
          id: createId('pline'),
          type: 'polyline',
          points: pts,
          closed,
        },
      ];
    }

    case 'POLYLINE2D':
    case 'POLYLINE3D': {
      const flag = Number(e.flag || 0);
      const rawVerts: Array<{
        x?: number;
        y?: number;
        bulge?: number;
        flag?: number;
        polyfaceIndex0?: number;
        polyfaceIndex1?: number;
        polyfaceIndex2?: number;
        polyfaceIndex3?: number;
      }> = Array.isArray(e.vertices) ? e.vertices : [];

      // Handle Polyface Mesh (flag bit 64): vertices flagged 64|128 define 3D vertex coords,
      // while records flagged 128 without 64 store 1-based vertex indices per face.
      if ((flag & 64) === 64) {
        const meshCoords: Point2D[] = [];
        const faceRecords: Array<{
          polyfaceIndex0?: number;
          polyfaceIndex1?: number;
          polyfaceIndex2?: number;
          polyfaceIndex3?: number;
        }> = [];
        for (const v of rawVerts) {
          const vf = Number(v.flag || 0);
          if ((vf & 128) !== 0 && (vf & 64) === 0) {
            faceRecords.push(v);
          } else {
            meshCoords.push({
              x: (Number(v.x) || 0) * (flipOcsX && ent.type === 'POLYLINE2D' ? -1 : 1),
              y: Number(v.y) || 0,
            });
          }
        }
        if (faceRecords.length > 0 && meshCoords.length >= 2) {
          const out: CadEntity[] = [];
          const seenEdges = new Set<string>();
          const maxEdges = 15000;
          for (const rec of faceRecords) {
            if (out.length >= maxEdges) break;
            const idxs = [rec.polyfaceIndex0, rec.polyfaceIndex1, rec.polyfaceIndex2, rec.polyfaceIndex3]
              .map((n) => Math.abs(Math.trunc(Number(n) || 0)))
              .filter((n) => n >= 1 && n <= meshCoords.length);
            for (let k = 0; k < idxs.length; k++) {
              const aIdx = idxs[k] - 1;
              const bIdx = idxs[(k + 1) % idxs.length] - 1;
              if (aIdx === bIdx) continue;
              const lo = Math.min(aIdx, bIdx);
              const hi = Math.max(aIdx, bIdx);
              const edgeKey = `${lo}:${hi}`;
              if (seenEdges.has(edgeKey)) continue;
              seenEdges.add(edgeKey);
              out.push({
                ...base,
                id: createId('pfedge'),
                type: 'line',
                p1: meshCoords[aIdx],
                p2: meshCoords[bIdx],
              });
            }
          }
          if (out.length > 0) return out;
        }
      }

      const filteredVerts =
        (flag & 64) === 64
          ? rawVerts.filter((v) => ((Number(v.flag || 0) & 128) === 0 || (Number(v.flag || 0) & 64) !== 0))
          : rawVerts;
      const verts: Array<{ x: number; y: number; bulge?: number }> = filteredVerts.map((v) => ({
        x: Number(v.x) || 0,
        y: Number(v.y) || 0,
        bulge: Number(v.bulge) || 0,
      }));
      const closed = Boolean(e.closed) || (flag & 1) !== 0;
      let pts = tessellateBulgePolyline(verts, closed);
      if (pts.length < 2) return [];
      if (flipOcsX && ent.type === 'POLYLINE2D') pts = pts.map((pt) => ({ x: -pt.x, y: pt.y }));
      return [
        {
          ...base,
          id: createId('pline'),
          type: 'polyline',
          points: pts,
          closed,
        },
      ];
    }

    case 'POINT': {
      const p = e.position || e.center || { x: 0, y: 0 };
      const isDefpoint = Boolean(ctx.insideDimensionBlock) || layer.name.toUpperCase() === 'DEFPOINTS';
      return [
        {
          ...base,
          id: createId('pt'),
          type: 'point',
          position: { x: Number(p.x) || 0, y: Number(p.y) || 0 },
          ...(isDefpoint ? { isDefpoint: true } : {}),
        },
      ];
    }

    case 'TEXT':
    case 'ATTRIB':
    case 'ATTDEF': {
      const attrFlags = Number(e.flags || 0);
      // Skip invisible block attributes (bit 1) and non-constant ATTDEF placeholders inside block definitions
      if ((ent.type === 'ATTRIB' || ent.type === 'ATTDEF') && (attrFlags & 1) === 1) {
        return [];
      }
      if (ent.type === 'ATTDEF' && ctx.insideBlockDefinition && (attrFlags & 2) === 0) {
        return [];
      }
      // LibreDWG nests convertTextBase under e.text for ATTRIB/ATTDEF
      const tObj = e.text && typeof e.text === 'object' ? e.text : e;
      const rawText =
        typeof e.text === 'string'
          ? e.text
          : typeof tObj.text === 'string' && tObj.text.trim() !== ''
            ? tObj.text
            : e.defaultValue ?? e.tag ?? '';
      const txt = evaluateCadFieldExpression(cleanAutoCadText(String(rawText)), {
        filename: ctx.filename,
        units: ctx.units,
      });
      if (!txt) return [];

      const halign = Number(tObj.halign ?? e.halign ?? 0) || 0;
      const valign = Number(tObj.valign ?? e.valign ?? 0) || 0;
      const sp = tObj.startPoint || e.startPoint;
      const ep = tObj.endPoint || e.endPoint || e.alignmentPoint;
      const isAlignedOrFit = (halign === 3 || halign === 5) && sp && ep && isNonZeroPt(ep);
      const useEndPoint = !isAlignedOrFit && (halign !== 0 || valign !== 0) && isNonZeroPt(ep);
      const p = isAlignedOrFit
        ? { x: ((Number(sp.x) || 0) + (Number(ep.x) || 0)) / 2, y: ((Number(sp.y) || 0) + (Number(ep.y) || 0)) / 2 }
        : (useEndPoint ? ep : sp) || ep || e.position || { x: 0, y: 0 };
      const rawH = Number(tObj.textHeight ?? e.textHeight);
      const styleKey = String(tObj.styleName ?? e.styleName ?? '').toUpperCase();
      const textHeight =
        Number.isFinite(rawH) && rawH > 0
          ? rawH
          : ctx.styleHeights.get(styleKey) || ctx.defaultTextHeight;
      const rotationRad = Number(tObj.rotation ?? e.rotation) || 0;
      const rawWf = Number(tObj.xScale ?? e.xScale ?? tObj.widthFactor);
      const styleWf = ctx.styleWidthFactors.get(styleKey);
      const wf =
        Number.isFinite(rawWf) && rawWf > 0.1 && Math.abs(rawWf - 1) > 0.02
          ? rawWf
          : styleWf && Math.abs(styleWf - 1) > 0.02
            ? styleWf
            : undefined;
      const verticalAlign: 'top' | 'middle' | 'bottom' =
        valign === 3 ? 'top' : valign === 2 || (halign === 4 && valign === 0) ? 'middle' : 'bottom';
      const mappedStyleId = ctx.styleIdsByName.get(styleKey) || 'txt_standard';
      return [
        {
          ...base,
          id: createId('txt'),
          type: 'text',
          position: toWcs(p),
          height: Math.max(0.01, textHeight),
          text: txt,
          rotation: radToDeg(flipOcsX ? Math.PI - rotationRad : rotationRad),
          align:
            halign === 1 || halign === 4 || isAlignedOrFit
              ? 'center'
              : halign === 2
                ? 'right'
                : 'left',
          verticalAlign,
          ...(wf ? { widthFactor: wf } : {}),
          ...(Number.isFinite(Number(tObj.obliqueAngle ?? e.obliqueAngle)) && Math.abs(Number(tObj.obliqueAngle ?? e.obliqueAngle)) > 0.004
            ? { obliqueAngle: radToDeg(Number(tObj.obliqueAngle ?? e.obliqueAngle)) }
            : {}),
          styleId: mappedStyleId,
        },
      ];
    }

    case 'MTEXT': {
      const p = e.insertionPoint || { x: 0, y: 0 };
      const txt = evaluateCadFieldExpression(cleanAutoCadText(String(e.text ?? '')), {
        filename: ctx.filename,
        units: ctx.units,
      });
      if (!txt) return [];
      const dx = Number(e.direction?.x);
      const dy = Number(e.direction?.y);
      const hasDir = e.direction && (Number.isFinite(dx) || Number.isFinite(dy));
      const rot =
        typeof e.rotation === 'number' && Number.isFinite(e.rotation) && e.rotation !== 0
          ? radToDeg(e.rotation)
          : hasDir
            ? radToDeg(Math.atan2(Number.isFinite(dy) ? dy : 0, Number.isFinite(dx) ? dx : 0))
            : 0;
      const att = Number(e.attachmentPoint || 1);
      const align =
        att === 2 || att === 5 || att === 8
          ? 'center'
          : att === 3 || att === 6 || att === 9
            ? 'right'
            : 'left';
      const verticalAlign: 'top' | 'middle' | 'bottom' =
        att >= 7 && att <= 9 ? 'bottom' : att >= 4 && att <= 6 ? 'middle' : 'top';
      const rawH = Number(e.textHeight);
      const styleKey = String(e.styleName ?? '').toUpperCase();
      const textHeight =
        Number.isFinite(rawH) && rawH > 0
          ? rawH
          : ctx.styleHeights.get(styleKey) || ctx.defaultTextHeight;
      const styleWf = ctx.styleWidthFactors.get(styleKey);
      const rectW = Number(e.rectWidth);
      const bgFill = Number(e.backgroundFill);
      const backgroundMask = bgFill === 1 || bgFill === 2 || bgFill === 3;
      const bgColorHex =
        bgFill === 1 && typeof e.backgroundFillColor === 'number'
          ? rgb24ToHex(e.backgroundFillColor)
          : null;
      const rawMText = String(e.text ?? '');
      const hasMarkup = hasMTextRichMarkup(rawMText);
      const mappedMStyleId = ctx.styleIdsByName.get(styleKey) || 'txt_standard';
      const lsRaw = Number(e.lineSpacing);
      return [
        {
          ...base,
          id: createId('mtxt'),
          type: 'mtext',
          position: toWcs(p),
          height: Math.max(0.01, textHeight),
          width: Number.isFinite(rectW) && rectW > 0 ? rectW : 0,
          text: txt,
          ...(hasMarkup ? { richTextRaw: rawMText } : {}),
          ...(Number.isFinite(lsRaw) && lsRaw > 0.25 && lsRaw <= 4 ? { lineSpacingFactor: lsRaw } : {}),
          rotation: flipOcsX ? 180 - rot : rot,
          align,
          verticalAlign,
          ...(styleWf && Math.abs(styleWf - 1) > 0.02 ? { widthFactor: styleWf } : {}),
          ...(backgroundMask ? { backgroundMask: true } : {}),
          ...(bgColorHex ? { backgroundFillColor: bgColorHex } : {}),
          styleId: mappedMStyleId,
        },
      ];
    }

    case 'SPLINE': {
      const rawPts =
        Array.isArray(e.controlPoints) && e.controlPoints.length >= 2
          ? e.controlPoints
          : Array.isArray(e.fitPoints)
            ? e.fitPoints
            : [];
      const pts: Point2D[] = rawPts.map((p: { x?: number; y?: number }) => ({
        x: (Number(p.x) || 0) * (flipOcsX ? -1 : 1),
        y: Number(p.y) || 0,
      }));
      if (pts.length < 2) return [];
      const closed = (Number(e.flag || 0) & 1) === 1;
      const nurbsPts =
        Array.isArray(e.controlPoints) && e.controlPoints.length >= 2 && Array.isArray(e.knots)
          ? evaluateDwgBSpline(pts, Number(e.degree) || 3, e.knots.map(Number), e.weights)
          : null;
      if (nurbsPts) {
        return [
          {
            ...base,
            id: createId('spl'),
            type: 'polyline',
            points: nurbsPts,
            closed,
          },
        ];
      }
      return [
        {
          ...base,
          id: createId('spl'),
          type: 'spline',
          controlPoints: pts,
          closed,
        },
      ];
    }

    case 'INSERT': {
      const cols = Math.max(1, Number(e.columnCount) || 1);
      const rows = Math.max(1, Number(e.rowCount) || 1);
      const colSpace = Number(e.columnSpacing) || 0;
      const rowSpace = Number(e.rowSpacing) || 0;
      const basePos = e.insertionPoint || { x: 0, y: 0 };
      const rotRad = Number(e.rotation) || 0;
      const rotDeg = radToDeg(rotRad);
      const out: CadEntity[] = [];
      const clipPoly =
        ctx.spatialFilterByOwner.get(String(e.ownerDictionaryHardId || '')) ||
        ctx.spatialFilterByOwner.get(String(e.ownerDictionarySoftId || '')) ||
        ctx.spatialFilterByOwner.get(String(e.handle || ''));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const lx = c * colSpace;
          const ly = r * rowSpace;
          const gx = (Number(basePos.x) || 0) + lx * Math.cos(rotRad) - ly * Math.sin(rotRad);
          const gy = (Number(basePos.y) || 0) + lx * Math.sin(rotRad) + ly * Math.cos(rotRad);
          out.push({
            ...base,
            id: createId('blk'),
            type: 'blockref',
            blockName: String(e.name || 'BLOCK'),
            position: { x: gx, y: gy },
            scaleX: Number(e.xScale) || 1,
            scaleY: Number(e.yScale) || 1,
            rotation: rotDeg,
            ...(clipPoly ? { clipPolygon: clipPoly } : {}),
          });
        }
      }
      if (Array.isArray(e.attribs)) {
        for (const attr of e.attribs) {
          if (attr) {
            out.push(...mapSingleDwgEntity(attr, ensureLayer, skippedTypes, ctx));
          }
        }
      }
      return out;
    }

    case 'DIMENSION': {
      // AutoCAD pre-computes an anonymous *D... block per dimension with exact unit formatting,
      // architectural ticks/arrows, text scale, and placement. Always prefer it when populated.
      if (e.name && ctx.populatedBlockNames.has(String(e.name))) {
        return [
          {
            ...base,
            id: createId('dimblk'),
            type: 'blockref',
            blockName: String(e.name),
            position: { x: 0, y: 0 },
            scaleX: 1,
            scaleY: 1,
            rotation: 0,
          },
        ];
      }

      const rawFlag = Number(e.dimensionType || 0);
      const dimType = rawFlag & 7;
      const subtype =
        dimType === 1
          ? 'aligned'
          : dimType === 2 || dimType === 5
            ? 'angular'
            : dimType === 3
              ? 'diameter'
              : dimType === 4
                ? 'radius'
                : dimType === 6
                  ? 'ordinate'
                  : 'linear';
      const p1Raw = e.subDefinitionPoint1 || e.centerPoint || e.definitionPoint;
      const p2Raw = e.subDefinitionPoint2 || e.definitionPoint || p1Raw;
      const safeP1 = p1Raw || { x: 0, y: 0 };
      const safeP2 = p2Raw || safeP1;
      const textRaw = e.textPoint || e.definitionPoint || {
        x: ((Number(safeP1.x) || 0) + (Number(safeP2.x) || 0)) / 2,
        y: ((Number(safeP1.y) || 0) + (Number(safeP2.y) || 0)) / 2,
      };
      const p3Raw = e.centerPoint || e.arcPoint;
      const rotAng = Number(e.rotationAngle);
      const linearAxis =
        subtype === 'linear' && Number.isFinite(rotAng)
          ? Math.abs(Math.sin(rotAng)) > 0.7
            ? 'vertical'
            : 'horizontal'
          : undefined;
      const matchedStyle = ctx.dimStylesByName.get(String(e.styleName || '').toUpperCase());
      return [
        {
          ...base,
          id: createId('dim'),
          type: 'dimension',
          subtype,
          linearAxis,
          p1: { x: (Number(safeP1.x) || 0) * (flipOcsX ? -1 : 1), y: Number(safeP1.y) || 0 },
          p2: { x: (Number(safeP2.x) || 0) * (flipOcsX ? -1 : 1), y: Number(safeP2.y) || 0 },
          p3:
            subtype === 'angular' && p3Raw
              ? { x: (Number(p3Raw.x) || 0) * (flipOcsX ? -1 : 1), y: Number(p3Raw.y) || 0 }
              : undefined,
          ordinateAxis: dimType === 6 ? ((rawFlag & 64) === 64 ? 'X' : 'Y') : undefined,
          textPos: { x: (Number(textRaw.x) || 0) * (flipOcsX ? -1 : 1), y: Number(textRaw.y) || 0 },
          overrideText:
            e.text === ' '
              ? ' '
              : typeof e.text === 'string' && e.text !== '<>' && e.text.trim() !== ''
                ? cleanAutoCadText(e.text)
                : undefined,
          styleId: matchedStyle?.id || ctx.defaultDimStyleId,
        },
      ];
    }

    case 'HATCH': {
      const paths = Array.isArray(e.boundaryPaths) ? e.boundaryPaths : [];
      const rawLoops: Array<{ pts: Point2D[]; typeFlag: number }> = [];
      for (const path of paths) {
        let pts: Point2D[] = [];
        const hasPolyVertices = Array.isArray(path.vertices) && (
          path.vertices.length >= 3 ||
          (path.vertices.length >= 2 && path.vertices.some((v: { bulge?: number }) => Math.abs(Number(v.bulge) || 0) > 1e-4))
        );
        if (hasPolyVertices) {
          pts = dedupeClosePoints(
            tessellateBulgePolyline(
              path.vertices.map((v: { x?: number; y?: number; bulge?: number }) => ({
                x: Number(v.x) || 0,
                y: Number(v.y) || 0,
                bulge: Number(v.bulge) || 0,
              })),
              true
            )
          );
        } else if (Array.isArray(path.edges) && path.edges.length > 0) {
          const edgeSegs: Point2D[][] = [];
          for (const edge of path.edges) {
            if (edge.start && edge.end && !edge.center) {
              edgeSegs.push([
                { x: Number(edge.start.x) || 0, y: Number(edge.start.y) || 0 },
                { x: Number(edge.end.x) || 0, y: Number(edge.end.y) || 0 },
              ]);
            } else if (edge.start && !edge.center) {
              edgeSegs.push([{ x: Number(edge.start.x) || 0, y: Number(edge.start.y) || 0 }]);
            } else if (edge.center && typeof edge.radius === 'number') {
              const sa = Number(edge.startAngle) || 0;
              let ea = Number(edge.endAngle) || Math.PI * 2;
              const isCcw = edge.isCCW ?? edge.isCounterClockwise;
              if (isCcw === false && ea > sa) {
                ea -= Math.PI * 2;
              } else if (isCcw !== false && ea < sa) {
                ea += Math.PI * 2;
              }
              const steps = 16;
              const seg: Point2D[] = [];
              for (let i = 0; i <= steps; i++) {
                const a = sa + ((ea - sa) * i) / steps;
                seg.push({
                  x: (Number(edge.center.x) || 0) + edge.radius * Math.cos(a),
                  y: (Number(edge.center.y) || 0) + edge.radius * Math.sin(a),
                });
              }
              edgeSegs.push(seg);
            } else if (edge.center && (edge.end || edge.majorAxisEndPoint)) {
              const maj = edge.end || edge.majorAxisEndPoint;
              const mx = Number(maj.x) || 1;
              const my = Number(maj.y) || 0;
              const rx = Math.hypot(mx, my);
              const ratio = Number(edge.lengthOfMinorAxis ?? edge.minorToMajorRatio) || 0.5;
              const ry = rx * ratio;
              const rot = Math.atan2(my, mx);
              const sa = Number(edge.startAngle) || 0;
              let ea = Number(edge.endAngle) || Math.PI * 2;
              const isCcw = edge.isCCW ?? edge.isCounterClockwise;
              if (isCcw === false && ea > sa) ea -= Math.PI * 2;
              else if (isCcw !== false && ea < sa) ea += Math.PI * 2;
              const steps = 16;
              const seg: Point2D[] = [];
              for (let i = 0; i <= steps; i++) {
                const t = sa + ((ea - sa) * i) / steps;
                const lx = rx * Math.cos(t);
                const ly = ry * Math.sin(t);
                seg.push({
                  x: (Number(edge.center.x) || 0) + lx * Math.cos(rot) - ly * Math.sin(rot),
                  y: (Number(edge.center.y) || 0) + lx * Math.sin(rot) + ly * Math.cos(rot),
                });
              }
              edgeSegs.push(seg);
            } else if (Array.isArray(edge.controlPoints) && edge.controlPoints.length >= 2) {
              const cp: Point2D[] = edge.controlPoints.map((c: { x?: number; y?: number }) => ({
                x: Number(c.x) || 0,
                y: Number(c.y) || 0,
              }));
              const weights = edge.controlPoints.map((c: { weight?: number }) =>
                Number.isFinite(Number(c.weight)) ? Number(c.weight) : 1
              );
              const nurbs = Array.isArray(edge.knots)
                ? evaluateDwgBSpline(cp, Number(edge.degree) || 3, edge.knots.map(Number), weights, 8)
                : null;
              if (nurbs) {
                edgeSegs.push(nurbs);
              } else if (Array.isArray(edge.fitDatum) && edge.fitDatum.length >= 2) {
                edgeSegs.push(
                  edge.fitDatum.map((c: { x?: number; y?: number }) => ({
                    x: Number(c.x) || 0,
                    y: Number(c.y) || 0,
                  }))
                );
              } else {
                edgeSegs.push(cp);
              }
            } else if (Array.isArray(edge.fitDatum) && edge.fitDatum.length >= 2) {
              edgeSegs.push(
                edge.fitDatum.map((c: { x?: number; y?: number }) => ({
                  x: Number(c.x) || 0,
                  y: Number(c.y) || 0,
                }))
              );
            }
          }
          pts = chainHatchEdgeSegments(edgeSegs);
        }
        if (pts.length >= 3) {
          rawLoops.push({
            pts: flipOcsX ? pts.map((pt) => ({ x: -pt.x, y: pt.y })) : pts,
            typeFlag: Number(path.boundaryPathTypeFlag || 0),
          });
        }
      }
      if (rawLoops.length === 0) return [];

      const hatchStyle = Number.isFinite(Number(e.hatchStyle)) ? Number(e.hatchStyle) : 0;
      const groups = organizeHatchLoops(rawLoops, hatchStyle);
      if (groups.length === 0) return [];

      const rawPatName = String(e.patternName || '').trim();
      const pattern = classifyHatchPattern(rawPatName, Number(e.solidFill));

      const defLines: HatchDefinitionLine[] = Array.isArray(e.definitionLines)
        ? e.definitionLines
            .filter((dl: unknown) => Boolean(dl && typeof dl === 'object'))
            .map((dl: { angle?: number; base?: { x?: number; y?: number }; offset?: { x?: number; y?: number }; dashLengths?: number[] }) => {
              const rawAng = Number(dl.angle) || 0;
              return {
                angle: flipOcsX ? Math.PI - rawAng : rawAng,
                base: {
                  x: (Number(dl.base?.x) || 0) * (flipOcsX ? -1 : 1),
                  y: Number(dl.base?.y) || 0,
                },
                offset: {
                  x: (Number(dl.offset?.x) || 0) * (flipOcsX ? -1 : 1),
                  y: Number(dl.offset?.y) || 0,
                },
                dashLengths: Array.isArray(dl.dashLengths)
                  ? dl.dashLengths.map((d) => Number(d)).filter((d) => Number.isFinite(d))
                  : [],
              };
            })
        : [];

      const patAngleRad = Number(e.patternAngle);
      const resolvedAngle =
        defLines.length > 0 && Number.isFinite(defLines[0].angle)
          ? radToDeg(defLines[0].angle)
          : Number.isFinite(patAngleRad) && Math.abs(patAngleRad) > 1e-6
            ? radToDeg(flipOcsX ? Math.PI - patAngleRad : patAngleRad)
            : pattern === 'ANSI31' || pattern === 'ANSI32'
              ? 45
              : 0;
      const rawScale = Number(e.patternScale);
      const resolvedScale = Number.isFinite(rawScale) && rawScale > 0 ? Math.max(0.05, rawScale) : 100;

      // Support native AutoCAD Gradient Hatch fills (gradientFlag === 1)
      const isGradient = Number(e.gradientFlag) === 1;
      const rawGradName = String(e.gradientName || '').trim().toUpperCase();
      const gradType: HatchGradientType =
        rawGradName.includes('SPHER')
          ? 'spherical'
          : rawGradName.includes('CYLINDER')
            ? 'cylindrical'
            : rawGradName.includes('HEMI')
              ? 'hemispherical'
              : rawGradName.includes('CURVED')
                ? 'curved'
                : 'linear';
      const gradColorsArr = Array.isArray(e.gradientColors) ? e.gradientColors : [];
      const resolveGradColor = (gc: { rgb?: number; colorIndex?: number } | undefined, fallback: string): string => {
        if (!gc) return fallback;
        if (typeof gc.rgb === 'number' && Number.isFinite(gc.rgb) && gc.rgb > 0) {
          return rgb24ToHex(gc.rgb) || fallback;
        }
        if (typeof gc.colorIndex === 'number' && gc.colorIndex > 0 && gc.colorIndex < 256) {
          return aciToHex(gc.colorIndex);
        }
        return fallback;
      };
      const gColor1 = isGradient ? resolveGradColor(gradColorsArr[0], '#2563eb') : undefined;
      const gColor2 = isGradient ? resolveGradColor(gradColorsArr[1], '#0ea5e9') : undefined;
      const gradAngleDeg = Number.isFinite(Number(e.gradientRotation))
        ? radToDeg(Number(e.gradientRotation))
        : resolvedAngle;

      return groups.map<HatchEntity>((grp) => ({
        ...base,
        id: createId('hatch'),
        type: 'hatch',
        boundary: grp.boundary,
        ...(grp.holes.length > 0 ? { holes: grp.holes } : {}),
        pattern: isGradient ? 'GRADIENT' : pattern,
        ...(rawPatName ? { patternNameRaw: rawPatName } : {}),
        scale: resolvedScale,
        angle: resolvedAngle,
        ...(defLines.length > 0 ? { definitionLines: defLines } : {}),
        ...(Number.isFinite(Number(e.hatchStyle)) ? { hatchStyle: Number(e.hatchStyle) } : {}),
        ...(isGradient
          ? {
              gradientType: gradType,
              gradientColor1: gColor1,
              gradientColor2: gColor2,
              gradientAngle: gradAngleDeg,
              gradientCentered: true,
              gradientOneColor: Number(e.gradientColorFlag) === 1,
              ...(Number.isFinite(Number(e.colorTint)) ? { gradientTint: Math.round(Number(e.colorTint) * 100) } : {}),
            }
          : {}),
      }));
    }

    case 'XLINE':
    case 'RAY': {
      const origin = e.firstPoint || e.basePoint || e.startPoint || { x: 0, y: 0 };
      const dir = e.unitDirection || e.unitDirectionVector || e.direction || { x: 1, y: 0 };
      const vx = Number.isFinite(Number(dir.x)) ? Number(dir.x) : 0;
      const vy = Number.isFinite(Number(dir.y)) ? Number(dir.y) : 0;
      const len = Math.hypot(vx, vy) || 1;
      return [
        {
          ...base,
          id: createId(ent.type === 'XLINE' ? 'xline' : 'ray'),
          type: ent.type === 'XLINE' ? 'xline' : 'ray',
          origin: { x: Number(origin.x) || 0, y: Number(origin.y) || 0 },
          direction: len > 1e-9 ? { x: vx / len, y: vy / len } : { x: 1, y: 0 },
        },
      ];
    }

    case 'LEADER': {
      const verts: Point2D[] = Array.isArray(e.vertices)
        ? e.vertices.map((v: { x?: number; y?: number }) => ({
            x: (Number(v.x) || 0) * (flipOcsX ? -1 : 1),
            y: Number(v.y) || 0,
          }))
        : [];
      if (verts.length < 2) return [];
      const leaderDimStyle = ctx.dimStylesByName.get(String(e.styleName || '').toUpperCase());
      return [
        {
          ...base,
          id: createId('lead'),
          type: 'leader',
          points: verts,
          text: '',
          textHeight: Math.max(0.01, Number(e.textHeight) || leaderDimStyle?.textHeight || ctx.defaultTextHeight),
          isMulti: false,
          hasArrowhead: e.isArrowheadEnabled !== false,
          ...(leaderDimStyle?.arrowSize ? { arrowSize: leaderDimStyle.arrowSize } : {}),
        },
      ];
    }

    case 'MULTILEADER': {
      const out: CadEntity[] = [];
      const rawContentText = e.textContent ?? e.content?.mtext?.text ?? '';
      const txt = rawContentText ? cleanAutoCadText(String(rawContentText)) : '';
      const rawTh = Number(e.textHeight ?? e.content?.mtext?.textHeight);
      const th = Math.max(0.01, Number.isFinite(rawTh) && rawTh > 0 ? rawTh : ctx.defaultTextHeight);
      const leaderLineObjs: Array<{ points?: Array<{ x?: number; y?: number }>; vertices?: Array<{ x?: number; y?: number }> }> = [];
      if (Array.isArray(e.leaderSections)) {
        for (const sec of e.leaderSections) {
          if (Array.isArray(sec?.leaderLines)) {
            leaderLineObjs.push(...sec.leaderLines);
          }
        }
      }
      if (Array.isArray(e.leaderLines)) {
        leaderLineObjs.push(...e.leaderLines);
      }
      const mlStyle = ctx.mleaderStylesByHandle.get(String(e.styleId || e.mleaderStyle || ''));
      const rawArrowSz = Number(e.arrowSize ?? mlStyle?.arrowSize);
      const rawDogleg = Number(e.doglegLength ?? e.leaderSections?.[0]?.doglegLength ?? mlStyle?.doglegLength);
      const hasDogleg = Boolean(e.enableDogleg ?? (Number.isFinite(rawDogleg) && rawDogleg > 0));
      const isSplineLeader = Number(e.leaderLineType ?? mlStyle?.leaderLineType) === 2;
      const branches: Point2D[][] = [];
      for (const ln of leaderLineObjs) {
        const rawPts = Array.isArray(ln?.points) ? ln.points : Array.isArray(ln?.vertices) ? ln.vertices : [];
        const pts: Point2D[] = rawPts.map((p: { x?: number; y?: number }) => ({
          x: Number(p.x) || 0,
          y: Number(p.y) || 0,
        }));
        if (pts.length >= 2) branches.push(pts);
      }
      if (branches.length > 0) {
        out.push({
          ...base,
          id: createId('mlead'),
          type: 'leader',
          points: branches[0],
          ...(branches.length > 1 ? { branches: branches.slice(1) } : {}),
          text: txt,
          textHeight: th,
          isMulti: true,
          leaderType: isSplineLeader ? 'spline' : 'straight',
          hasArrowhead: e.enableLanding !== false,
          ...(Number.isFinite(rawArrowSz) && rawArrowSz > 0 ? { arrowSize: rawArrowSz } : {}),
          ...(hasDogleg ? { hasDogleg: true, doglegLength: Math.max(0.01, rawDogleg || th) } : {}),
          ...(Number.isFinite(Number(e.textWidth)) && Number(e.textWidth) > 0 ? { textWidth: Number(e.textWidth) } : {}),
          ...(Number.isFinite(Number(e.textRotation)) ? { textRotation: radToDeg(Number(e.textRotation)) } : {}),
          ...(e.hasBlock ? { contentType: 'block' as const } : {}),
        });
      }
      const anchor = e.textAnchor || e.content?.mtext?.location;
      if (out.length === 0 && txt && anchor) {
        out.push({
          ...base,
          id: createId('mlead_txt'),
          type: 'mtext',
          position: { x: Number(anchor.x) || 0, y: Number(anchor.y) || 0 },
          height: th,
          width: Number(e.textWidth) > 0 ? Number(e.textWidth) : 0,
          text: txt,
          rotation: radToDeg(Number(e.textRotation) || 0),
          align: 'left',
          styleId: 'txt_standard',
        });
      }
      return out;
    }

    case 'MLINE': {
      const verts: Point2D[] = Array.isArray(e.vertices)
        ? e.vertices
            .map((v: { vertex?: { x?: number; y?: number } }) => v.vertex)
            .filter(Boolean)
            .map((p: { x?: number; y?: number }) => ({ x: Number(p.x) || 0, y: Number(p.y) || 0 }))
        : [];
      if (verts.length < 2) return [];
      return [
        {
          ...base,
          id: createId('mline'),
          type: 'mline',
          points: verts,
          offset: Math.max(10, Math.abs(Number(e.scale) || 200)),
          closed: (Number(e.flags || 0) & 2) === 2,
        },
      ];
    }

    case 'SOLID':
    case 'TRACE':
    case '3DFACE': {
      const c1 = e.corner1;
      const c2 = e.corner2;
      const c3 = e.corner3;
      const c4 = e.corner4;
      if (!c1 || !c2 || !c3) return [];
      const fx = (v: { x?: number; y?: number }): Point2D => ({
        x: (Number(v.x) || 0) * (flipOcsX ? -1 : 1),
        y: Number(v.y) || 0,
      });
      const p1 = fx(c1);
      const p2 = fx(c2);
      const p3 = fx(c3);
      const has4 = Boolean(c4 && ((Number(c4.x) || 0) * (flipOcsX ? -1 : 1) !== p3.x || (Number(c4.y) || 0) !== p3.y));
      const p4 = c4 ? fx(c4) : p3;
      const pts =
        (ent.type === 'SOLID' || ent.type === 'TRACE') && has4
          ? [p1, p2, p4, p3]
          : has4
            ? [p1, p2, p3, p4]
            : [p1, p2, p3];
      return [
        {
          ...base,
          id: createId('solid'),
          type: 'polyline',
          points: pts,
          closed: true,
          filled: ent.type === 'SOLID' || ent.type === 'TRACE',
        },
      ];
    }

    case 'ACAD_TABLE':
    case 'TABLE': {
      const origin = e.startPoint || { x: 0, y: 0 };
      const ox = Number(origin.x) || 0;
      const oy = Number(origin.y) || 0;
      const rows = Math.max(1, Number(e.rowCount) || 0);
      const cols = Math.max(1, Number(e.columnCount) || 0);
      const rowHeights: number[] = Array.isArray(e.rowHeightArr) && e.rowHeightArr.length > 0
        ? e.rowHeightArr.map((h: number) => Math.max(1, Number(h) || 100))
        : Array.from({ length: rows }, () => 100);
      const colWidths: number[] = Array.isArray(e.columnWidthArr) && e.columnWidthArr.length > 0
        ? e.columnWidthArr.map((w: number) => Math.max(1, Number(w) || 300))
        : Array.from({ length: cols }, () => 300);

      const dir = e.directionVector || { x: 1, y: 0 };
      const tdx = Number.isFinite(Number(dir.x)) ? Number(dir.x) : 1;
      const tdy = Number.isFinite(Number(dir.y)) ? Number(dir.y) : 0;
      const ang = tdx === 0 && tdy === 0 ? 0 : Math.atan2(tdy, tdx);
      const cellGrid: string[][] = [];
      const cellAlignments: Record<string, 'left' | 'center' | 'right'> = {};
      const mergedRanges: TableMergedRange[] = [];
      let avgTextH = ctx.defaultTextHeight;
      let textHSamples = 0;

      if (Array.isArray(e.cells) && e.cells.length > 0) {
        let cellIdx = 0;
        for (let r = 0; r < rows; r++) {
          const rowArr: string[] = [];
          for (let c = 0; c < cols; c++) {
            const cell = e.cells[cellIdx++];
            const textStr = cell?.text ? cleanAutoCadText(String(cell.text)) : '';
            rowArr.push(textStr);
            const att = Number(cell?.attachmentPoint || 1);
            if (att === 2 || att === 5 || att === 8) cellAlignments[`${r}:${c}`] = 'center';
            else if (att === 3 || att === 6 || att === 9) cellAlignments[`${r}:${c}`] = 'right';
            const th = Number(cell?.textHeight);
            if (Number.isFinite(th) && th > 0) {
              avgTextH = textHSamples === 0 ? th : (avgTextH * textHSamples + th) / (textHSamples + 1);
              textHSamples++;
            }
          }
          cellGrid.push(rowArr);
        }
      } else {
        for (let r = 0; r < rows; r++) cellGrid.push(Array.from({ length: cols }, () => ''));
      }

      const tblEnt: TableEntity = {
        ...base,
        id: createId('tbl'),
        type: 'table',
        position: { x: ox, y: oy },
        rows,
        cols,
        rowHeights: rowHeights.slice(0, rows),
        colWidths: colWidths.slice(0, cols),
        cells: cellGrid,
        textHeight: Math.max(0.05, avgTextH),
        rotation: radToDeg(ang),
        headerRow: rows >= 2,
        ...(Object.keys(cellAlignments).length > 0 ? { cellAlignments } : {}),
        ...(mergedRanges.length > 0 ? { mergedRanges } : {}),
      };
      return [tblEnt];
    }

    case 'WIPEOUT': {
      const pos = e.position;
      const u = e.uPixel;
      const v = e.vPixel;
      const sz = e.imageSize;
      if (!pos || !u || !v) return [];
      const w = Number(sz?.x) > 0 ? Number(sz.x) : 1;
      const h = Number(sz?.y) > 0 ? Number(sz.y) : 1;
      const clipPts = Array.isArray(e.clippingBoundaryPath) ? e.clippingBoundaryPath : [];
      let pts: Point2D[] = [];
      if (clipPts.length >= 3) {
        const normalized = clipPts.every(
          (cp: { x?: number; y?: number }) => Math.abs(Number(cp.x) || 0) <= 0.65 && Math.abs(Number(cp.y) || 0) <= 0.65
        );
        pts = clipPts.map((cp: { x?: number; y?: number }) => {
          const cx = Number(cp.x) || 0;
          const cy = Number(cp.y) || 0;
          const fx = normalized ? (cx + 0.5) * w : cx;
          const fy = normalized ? (0.5 - cy) * h : h - cy;
          return {
            x: (Number(pos.x) || 0) + fx * (Number(u.x) || 0) + fy * (Number(v.x) || 0),
            y: (Number(pos.y) || 0) + fx * (Number(u.y) || 0) + fy * (Number(v.y) || 0),
          };
        });
      } else {
        const p1 = { x: Number(pos.x) || 0, y: Number(pos.y) || 0 };
        const p2 = { x: p1.x + (Number(u.x) || 0) * w, y: p1.y + (Number(u.y) || 0) * w };
        const p3 = { x: p2.x + (Number(v.x) || 0) * h, y: p2.y + (Number(v.y) || 0) * h };
        const p4 = { x: p1.x + (Number(v.x) || 0) * h, y: p1.y + (Number(v.y) || 0) * h };
        pts = [p1, p2, p3, p4];
      }
      if (pts.length < 3) return [];
      return [
        {
          ...base,
          id: createId('wipeout'),
          type: 'polyline',
          points: pts,
          closed: true,
          filled: true,
          wipeout: true,
        },
      ];
    }

    case 'IMAGE': {
      const pos = e.position;
      const u = e.uPixel;
      const v = e.vPixel;
      const sz = e.imageSize;
      if (!pos || !u || !v || !sz) return [];
      const w = Number(sz.x) || 0;
      const h = Number(sz.y) || 0;
      if (w <= 0 || h <= 0) return [];
      const p1 = { x: Number(pos.x) || 0, y: Number(pos.y) || 0 };
      const p2 = { x: p1.x + (Number(u.x) || 0) * w, y: p1.y + (Number(u.y) || 0) * w };
      const p3 = { x: p2.x + (Number(v.x) || 0) * h, y: p2.y + (Number(v.y) || 0) * h };
      const p4 = { x: p1.x + (Number(v.x) || 0) * h, y: p1.y + (Number(v.y) || 0) * h };
      const imgDef = ctx.imageDefsByHandle.get(String(e.imageDefHandle || ''));
      const ux = Number(u.x) || 0;
      const uy = Number(u.y) || 0;
      const worldW = Math.hypot(ux, uy) * w;
      const worldH = Math.hypot(Number(v.x) || 0, Number(v.y) || 0) * h;
      const imgRotDeg = radToDeg(Math.atan2(uy, ux));
      if (imgDef) {
        const refName = imgDef.fileName.replace(/\\/g, '/').split('/').pop() || imgDef.fileName;
        const clipPts = Array.isArray(e.clippingBoundaryPath) && e.clippingBoundaryPath.length >= 3
          ? e.clippingBoundaryPath.map((cp: { x?: number; y?: number }) => ({
              x: p1.x + (Number(cp.x) || 0) * ux + (h - (Number(cp.y) || 0)) * (Number(v.x) || 0),
              y: p1.y + (Number(cp.x) || 0) * uy + (h - (Number(cp.y) || 0)) * (Number(v.y) || 0),
            }))
          : undefined;
        ctx.xrefsCollected.push({
          id: createId('imgref'),
          name: refName,
          fileName: imgDef.fileName,
          type: 'attach',
          refKind: 'image',
          status: 'not_found',
          position: p1,
          scaleX: Math.max(0.01, worldW / Math.max(1, imgDef.width || w)),
          scaleY: Math.max(0.01, worldH / Math.max(1, imgDef.height || h)),
          rotation: imgRotDeg,
          fade: Math.max(0, Math.min(90, Number(e.fade) || 0)),
          imageWidth: imgDef.width || w,
          imageHeight: imgDef.height || h,
          ...(clipPts ? { clipEnabled: true, clipPolygon: clipPts } : {}),
          entities: [],
          attachedAt: new Date().toISOString(),
        });
      }
      return [
        {
          ...base,
          id: createId('frame'),
          type: 'polyline',
          points: [p1, p2, p3, p4],
          closed: true,
        },
        ...(imgDef
          ? [
              {
                ...base,
                id: createId('imglbl'),
                type: 'text' as const,
                position: { x: (p1.x + p3.x) / 2, y: (p1.y + p3.y) / 2 },
                text: `[IMAGE: ${imgDef.fileName.replace(/\\/g, '/').split('/').pop()}]`,
                height: Math.max(0.2, Math.min(worldH * 0.08, ctx.defaultTextHeight * 1.2)),
                rotation: imgRotDeg,
                align: 'center' as const,
                verticalAlign: 'middle' as const,
                styleId: 'txt_standard',
              },
            ]
          : []),
      ];
    }

    case 'ARCALIGNEDTEXT': {
      const txt = cleanAutoCadText(String(e.text ?? ''));
      if (!txt || !e.center) return [];
      const cx = (Number(e.center.x) || 0) * (flipOcsX ? -1 : 1);
      const cy = Number(e.center.y) || 0;
      const r = Math.max(0.01, (Number(e.radius) || 10) + (Number(e.offsetFromArc) || 0));
      const sa = Number(e.startAngle) || 0;
      let ea = Number(e.endAngle) || sa + Math.PI / 2;
      if (ea < sa) ea += Math.PI * 2;
      const midAng = (sa + ea) / 2;
      const pos = { x: cx + r * Math.cos(midAng), y: cy + r * Math.sin(midAng) };
      const tangentDeg = radToDeg(midAng + Math.PI / 2);
      const th = Math.max(0.01, Number(e.textSize) || ctx.defaultTextHeight);
      return [
        {
          ...base,
          id: createId('arctxt'),
          type: 'text',
          position: pos,
          height: th,
          text: txt,
          rotation: e.textPosition === 2 ? tangentDeg : tangentDeg + 180,
          align: 'center',
          verticalAlign: 'middle',
          styleId: 'txt_standard',
        },
      ];
    }

    case 'TOLERANCE': {
      const p = e.insertionPoint;
      const rawTxt = String(e.text ?? '');
      const cleanTxt = cleanAutoCadText(rawTxt.replace(/%%v/gi, ' | ').replace(/\\P/gi, ' ')).trim();
      if (!p || !cleanTxt) return [];
      const dir = e.xAxisDirection || { x: 1, y: 0 };
      const ang = Math.atan2(Number(dir.y) || 0, Number(dir.x) || 1);
      return [
        {
          ...base,
          id: createId('tol'),
          type: 'text',
          position: { x: Number(p.x) || 0, y: Number(p.y) || 0 },
          height: ctx.defaultTextHeight,
          text: `[${cleanTxt}]`,
          rotation: radToDeg(ang),
          align: 'left',
          verticalAlign: 'middle',
          styleId: 'txt_standard',
        },
      ];
    }

    case 'MESH': {
      const verts = e.vertices as Float64Array | number[] | undefined;
      const faces = e.faces as Uint32Array | number[] | undefined;
      if (!verts || !faces || verts.length < 6 || faces.length < 4) return [];
      const vertCount = Math.floor(verts.length / 3);
      const out: CadEntity[] = [];
      const seenEdges = new Set<string>();
      const maxEdges = 15000;
      let i = 0;
      while (i < faces.length && out.length < maxEdges) {
        const cnt = Math.trunc(Number(faces[i]) || 0);
        i++;
        if (cnt < 2 || cnt > 64 || i + cnt > faces.length) break;
        for (let k = 0; k < cnt; k++) {
          const aIdx = Math.trunc(Number(faces[i + k]));
          const bIdx = Math.trunc(Number(faces[i + ((k + 1) % cnt)]));
          if (aIdx < 0 || aIdx >= vertCount || bIdx < 0 || bIdx >= vertCount || aIdx === bIdx) continue;
          const lo = Math.min(aIdx, bIdx);
          const hi = Math.max(aIdx, bIdx);
          const edgeKey = `${lo}:${hi}`;
          if (seenEdges.has(edgeKey)) continue;
          seenEdges.add(edgeKey);
          out.push({
            ...base,
            id: createId('mesh'),
            type: 'line',
            p1: { x: Number(verts[aIdx * 3]) || 0, y: Number(verts[aIdx * 3 + 1]) || 0 },
            p2: { x: Number(verts[bIdx * 3]) || 0, y: Number(verts[bIdx * 3 + 1]) || 0 },
          });
        }
        i += cnt;
      }
      return out;
    }

    case '3DSOLID':
    case 'REGION':
    case 'BODY':
    case 'SURFACE': {
      const wireframe = extractAcisWireframeEntities(typeof e.data === 'string' ? e.data : undefined, base);
      if (wireframe.length > 0) return wireframe;
      skippedTypes[ent.type] = (skippedTypes[ent.type] || 0) + 1;
      return [];
    }

    case 'SHAPE': {
      const p = e.insertionPoint;
      if (!p) return [];
      const sz = Math.max(0.1, Number(e.size) || ctx.defaultTextHeight);
      return [
        {
          ...base,
          id: createId('shape'),
          type: 'text',
          position: toWcs(p),
          text: `#${e.shapeNumber ?? 0}`,
          height: sz,
          rotation: radToDeg(Number(e.rotation) || 0),
          align: 'center',
          verticalAlign: 'middle',
          styleId: ctx.styleIdsByName.get(String(e.styleName || '').toUpperCase()) || 'txt_standard',
        },
      ];
    }

    case 'OLE2FRAME':
    case 'OLEFRAME': {
      const p1 = e.upperLeftCorner;
      const p2 = e.lowerRightCorner;
      if (!p1 || !p2) {
        skippedTypes[ent.type] = (skippedTypes[ent.type] || 0) + 1;
        return [];
      }
      const x1 = Number(p1.x) || 0;
      const y1 = Number(p1.y) || 0;
      const x2 = Number(p2.x) || 0;
      const y2 = Number(p2.y) || 0;
      return [
        {
          ...base,
          id: createId('ole'),
          type: 'polyline',
          points: [
            { x: x1, y: y1 },
            { x: x2, y: y1 },
            { x: x2, y: y2 },
            { x: x1, y: y2 },
          ],
          closed: true,
        },
        {
          ...base,
          id: createId('olelbl'),
          type: 'text',
          position: { x: (x1 + x2) / 2, y: (y1 + y2) / 2 },
          text: '[OLE OBJECT]',
          height: Math.max(0.2, Math.min(Math.abs(y2 - y1) * 0.12, ctx.defaultTextHeight)),
          rotation: 0,
          align: 'center',
          verticalAlign: 'middle',
          styleId: 'txt_standard',
        },
      ];
    }

    case 'PDFUNDERLAY':
    case 'DWFUNDERLAY':
    case 'DGNUNDERLAY':
    case 'UNDERLAY': {
      const uKind: 'pdf' | 'dwf' | 'dgn' =
        ent.type === 'DWFUNDERLAY' ? 'dwf' : ent.type === 'DGNUNDERLAY' ? 'dgn' : 'pdf';
      const pos = e.insertionPoint || e.position || { x: 0, y: 0 };
      const p1 = toWcs({ x: Number(pos.x) || 0, y: Number(pos.y) || 0 });
      const sx = Math.max(0.01, Math.abs(Number(e.scaleX ?? e.scale?.x) || 1));
      const sy = Math.max(0.01, Math.abs(Number(e.scaleY ?? e.scale?.y) || sx));
      const rotRad = Number(e.rotation) || 0;
      const rotDeg = radToDeg(rotRad);
      const uW = (Number(e.width) || 210) * sx;
      const uH = (Number(e.height) || 297) * sy;
      const cosR = Math.cos(rotRad);
      const sinR = Math.sin(rotRad);
      const p2 = { x: p1.x + uW * cosR, y: p1.y + uW * sinR };
      const p3 = { x: p2.x - uH * sinR, y: p2.y + uH * cosR };
      const p4 = { x: p1.x - uH * sinR, y: p1.y + uH * cosR };
      const rawFile = String(e.fileName || e.name || `${uKind.toUpperCase()}_Underlay.${uKind}`);
      const shortName = rawFile.replace(/\\/g, '/').split('/').pop() || rawFile;
      const clipPts = Array.isArray(e.clipBoundary) && e.clipBoundary.length >= 3
        ? e.clipBoundary.map((cp: { x?: number; y?: number }) => ({
            x: p1.x + (Number(cp.x) || 0) * sx * cosR - (Number(cp.y) || 0) * sy * sinR,
            y: p1.y + (Number(cp.x) || 0) * sx * sinR + (Number(cp.y) || 0) * sy * cosR,
          }))
        : undefined;
      ctx.xrefsCollected.push({
        id: createId('ulref'),
        name: shortName,
        fileName: rawFile,
        type: 'attach',
        refKind: uKind,
        status: 'not_found',
        position: p1,
        scaleX: sx,
        scaleY: sy,
        rotation: rotDeg,
        fade: Math.max(0, Math.min(90, Number(e.fade) || 25)),
        imageWidth: Number(e.width) || 210,
        imageHeight: Number(e.height) || 297,
        ...(clipPts ? { clipEnabled: true, clipPolygon: clipPts } : {}),
        entities: [],
        attachedAt: new Date().toISOString(),
      });
      return [
        {
          ...base,
          id: createId('ulframe'),
          type: 'polyline',
          linetype: 'Dashed',
          points: [p1, p2, p3, p4],
          closed: true,
        },
        {
          ...base,
          id: createId('ullbl'),
          type: 'text',
          position: { x: (p1.x + p3.x) / 2, y: (p1.y + p3.y) / 2 },
          text: `[${uKind.toUpperCase()}: ${shortName}]`,
          height: Math.max(0.2, Math.min(uH * 0.06, ctx.defaultTextHeight * 1.1)),
          rotation: rotDeg,
          align: 'center',
          verticalAlign: 'middle',
          styleId: 'txt_standard',
        },
      ];
    }

    case 'ACAD_PROXY_ENTITY': {
      const dxfName = e.originalDxfName ? String(e.originalDxfName) : '';
      const key = `ACAD_PROXY_ENTITY${dxfName ? `:${dxfName}` : ''}`;
      skippedTypes[key] = (skippedTypes[key] || 0) + 1;
      const extMin = e.extents?.min || e.minPoint || e.corner1;
      const extMax = e.extents?.max || e.maxPoint || e.corner2;
      const ins = e.insertionPoint || e.position;
      if (extMin && extMax) {
        const x1 = Number(extMin.x) || 0;
        const y1 = Number(extMin.y) || 0;
        const x2 = Number(extMax.x) || 0;
        const y2 = Number(extMax.y) || 0;
        if (Math.abs(x2 - x1) > 1e-4 && Math.abs(y2 - y1) > 1e-4) {
          return [
            {
              ...base,
              id: createId('proxybox'),
              type: 'polyline',
              linetype: 'Dashed',
              points: [
                { x: x1, y: y1 },
                { x: x2, y: y1 },
                { x: x2, y: y2 },
                { x: x1, y: y2 },
              ],
              closed: true,
            },
            {
              ...base,
              id: createId('proxylbl'),
              type: 'text',
              position: { x: (x1 + x2) / 2, y: (y1 + y2) / 2 },
              text: `[PROXY: ${dxfName || 'CUSTOM'}]`,
              height: Math.max(0.2, Math.min(Math.abs(y2 - y1) * 0.14, ctx.defaultTextHeight)),
              rotation: 0,
              align: 'center',
              verticalAlign: 'middle',
              styleId: 'txt_standard',
            },
          ];
        }
      } else if (ins && isNonZeroPt(ins)) {
        const pt = toWcs(ins);
        return [
          {
            ...base,
            id: createId('proxylbl'),
            type: 'text',
            position: pt,
            text: `[PROXY: ${dxfName || 'CUSTOM'}]`,
            height: ctx.defaultTextHeight,
            rotation: 0,
            align: 'center',
            verticalAlign: 'middle',
            styleId: 'txt_standard',
          },
        ];
      }
      return [];
    }

    case 'VIEWPORT':
      // Viewports are mapped onto LayoutTab.viewports in mapDwgDatabaseToDocument
      return [];

    default:
      skippedTypes[ent.type] = (skippedTypes[ent.type] || 0) + 1;
      return [];
  }
}

export function mapDwgDatabaseToDocument(
  db: DwgDatabase,
  filename = 'Imported.dwg',
  dwgVersion?: string
): DxfConversionReport & { dwgVersion?: string } {
  const doc = createBlankMetricDocument(filename || 'Imported.dwg');
  doc.entities = [];
  doc.blocks = {};
  // AutoCAD defaults LWDISPLAY = 0 (OFF) so walls and hatches draw crisp 1px instead of thick tubes
  doc.settings.lineweightDisplay = false;

  const hdr = db.header as Record<string, unknown> | undefined;
  const units = insunitsToUnitName(db.header?.INSUNITS);
  if (units) {
    doc.settings.units = units;
    doc.settings.measurementSystem = units === 'in' || units === 'ft' || units === 'yd' || units === 'mi' ? 'imperial' : 'metric';
  }
  if (typeof hdr?.LUNITS === 'number') {
    const fmt = lunitsToFormat(hdr.LUNITS);
    if (fmt) doc.settings.linearUnitFormat = fmt;
  }
  if (typeof hdr?.LUPREC === 'number' && hdr.LUPREC >= 0 && hdr.LUPREC <= 8) {
    doc.settings.precision = hdr.LUPREC;
  }
  if (typeof hdr?.AUNITS === 'number') {
    const afmt = aunitsToFormat(hdr.AUNITS);
    if (afmt) doc.settings.angularUnitFormat = afmt;
  }
  if (typeof hdr?.AUPREC === 'number' && hdr.AUPREC >= 0 && hdr.AUPREC <= 8) {
    doc.settings.angularPrecision = hdr.AUPREC;
  }
  if (typeof hdr?.MEASUREMENT === 'number') {
    doc.settings.measurementSystem = hdr.MEASUREMENT === 0 ? 'imperial' : 'metric';
  }
  if (db.header?.ACADVER || dwgVersion) {
    doc.metadata.description = `Imported from ${filename} (${dwgVersion || db.header?.ACADVER || 'DWG'})`;
  }

  const layersMap = new Map<string, Layer>();
  for (const l of doc.layers) layersMap.set(l.name.toUpperCase(), l);

  const ensureLayer = (name: string): Layer => {
    const cleanName = name || '0';
    const key = cleanName.toUpperCase();
    const existing = layersMap.get(key);
    if (existing) return existing;
    const created: Layer = {
      id: cleanName,
      name: cleanName,
      color: '#ffffff',
      linetype: 'Continuous',
      lineweight: 0.25,
      transparency: 0,
      visible: true,
      frozen: false,
      locked: false,
    };
    layersMap.set(key, created);
    doc.layers.push(created);
    return created;
  };

  // Extract LTYPE dash + complex text/shape definitions before mapping layers & entities
  const linetypePatterns: Record<string, number[]> = {};
  const complexLinetypes: Record<string, ComplexLinetypeElement[]> = {};
  for (const ltEntry of db.tables?.LTYPE?.entries || []) {
    if (!ltEntry?.name) continue;
    const rawPattern = Array.isArray(ltEntry.pattern) ? ltEntry.pattern : [];
    const key = ltEntry.name.trim().toUpperCase();
    const lens = rawPattern
      .map((el) => Number(el?.elementLength))
      .filter((val) => Number.isFinite(val));
    if (lens.length > 0) {
      linetypePatterns[key] = lens;
    }
    const hasComplex = rawPattern.some((el) => ((Number(el?.elementTypeFlag) || 0) & 6) !== 0);
    if (hasComplex) {
      const complex = parseComplexLinetypeElements(rawPattern);
      if (complex.length > 0) complexLinetypes[key] = complex;
    }
  }
  if (Object.keys(linetypePatterns).length > 0) {
    doc.linetypes = linetypePatterns;
  }
  if (Object.keys(complexLinetypes).length > 0) {
    doc.complexLinetypes = complexLinetypes;
  }

  let importedLayers = 0;
  const layerIdByHandle = new Map<string, string>();
  for (const l of db.tables?.LAYER?.entries || []) {
    if (!l?.name) continue;
    const target = ensureLayer(l.name);
    if (l.handle) layerIdByHandle.set(String(l.handle), target.id);
    const stdFlag = Number((l as { standardFlag?: number }).standardFlag || 0);
    target.color = resolveLayerColor(l);
    target.visible = !l.off && (l.colorIndex ?? 7) >= 0;
    target.frozen = Boolean(l.frozen) || (stdFlag & 1) !== 0;
    target.locked = Boolean(l.locked) || (stdFlag & 4) !== 0;
    target.transparency = decodeDwgTransparency((l as { transparency?: number }).transparency, 3);
    const cleanLayerLt = l.lineType ? String(l.lineType).trim() : 'Continuous';
    target.rawLinetype = cleanLayerLt;
    target.linetype = normalizeLinetype(cleanLayerLt, linetypePatterns[cleanLayerLt.toUpperCase()]);
    const mappedLw = mapDwgLineweight((l as { lineweight?: number; lineWeight?: number }).lineweight ?? (l as { lineWeight?: number }).lineWeight);
    target.lineweight = mappedLw > 0 ? mappedLw : 0.25;
    if (typeof (l as { plotFlag?: number }).plotFlag === 'number') {
      target.plot = (l as { plotFlag?: number }).plotFlag !== 0;
    }
    importedLayers++;
  }

  const skippedTypes: Record<string, number> = {};
  let importedBlocks = 0;

  // Extract header LTSCALE, PDMODE & STYLE text / dimension scale settings
  const hdrLtScale = Number((db.header as { LTSCALE?: number } | undefined)?.LTSCALE);
  if (Number.isFinite(hdrLtScale) && hdrLtScale > 0) {
    doc.settings.ltscale = hdrLtScale;
  }
  const hdrPdMode = Number((db.header as { PDMODE?: number } | undefined)?.PDMODE);
  if (Number.isFinite(hdrPdMode)) {
    doc.settings.pdmode = hdrPdMode;
  }

  const styleHeights = new Map<string, number>();
  const styleWidthFactors = new Map<string, number>();
  const styleIdsByName = new Map<string, string>();
  for (const st of db.tables?.STYLE?.entries || []) {
    if (!st?.name) continue;
    const key = st.name.toUpperCase();
    const fh = Number((st as { fixedTextHeight?: number }).fixedTextHeight);
    const lh = Number((st as { lastHeight?: number }).lastHeight);
    const wf = Number((st as { widthFactor?: number }).widthFactor);
    const obliqueRad = Number((st as { obliqueAngle?: number }).obliqueAngle) || 0;
    const genFlag = Number((st as { textGenerationFlag?: number }).textGenerationFlag) || 0;
    const stdFlag = Number((st as { standardFlag?: number }).standardFlag) || 0;
    const resolvedFont = resolveCadFontFamily(
      (st as { font?: string }).font,
      (st as { bigFont?: string }).bigFont,
      (st as { extendedFont?: string }).extendedFont
    );
    if (Number.isFinite(fh) && fh > 0) {
      styleHeights.set(key, fh);
    } else if (Number.isFinite(lh) && lh > 0) {
      styleHeights.set(key, lh);
    }
    if (Number.isFinite(wf) && wf > 0.1 && wf <= 10) {
      styleWidthFactors.set(key, wf);
    }
    const styleId = key === 'STANDARD' ? 'txt_standard' : `txt_${st.name.replace(/[^a-z0-9_]/gi, '_')}`;
    const tsObj: TextStyle = {
      id: styleId,
      name: st.name,
      fontFamily: resolvedFont.fontFamily,
      height: Number.isFinite(fh) && fh > 0 ? fh : 0,
      widthFactor:
        Number.isFinite(wf) && wf > 0.1 && wf <= 10
          ? wf
          : resolvedFont.defaultWidthFactor ?? 1,
      obliqueAngle: radToDeg(obliqueRad),
      backwards: (genFlag & 2) !== 0,
      upsideDown: (genFlag & 4) !== 0,
      vertical: (stdFlag & 4) !== 0,
      fontName: resolvedFont.baseFontName,
      ...(resolvedFont.bigFontName ? { bigFontName: resolvedFont.bigFontName } : {}),
      isShx: resolvedFont.isShx,
    };
    const existingIdx = doc.textStyles.findIndex((t) => t.id === styleId);
    if (existingIdx >= 0) doc.textStyles[existingIdx] = tsObj;
    else doc.textStyles.push(tsObj);
    styleIdsByName.set(key, styleId);
  }

  const hdrTextSize = Number((db.header as { TEXTSIZE?: number } | undefined)?.TEXTSIZE);
  const unitFallback = getUnitFallbackTextHeight(doc.settings.units);
  const defaultTextHeight =
    Number.isFinite(hdrTextSize) && hdrTextSize > 0 ? hdrTextSize : unitFallback;

  const dimEntries = db.tables?.DIMSTYLE?.entries || [];
  const activeDimName = String((db.header as { DIMSTYLE?: string } | undefined)?.DIMSTYLE || '').toUpperCase();
  const matchedDimStyle =
    dimEntries.find((d) => String(d?.name || '').toUpperCase() === activeDimName) ||
    dimEntries.find((d) => Number(d?.DIMTXT) > 0) ||
    dimEntries[0];

  const buildDimStyleFromEntry = (
    entry: Partial<(typeof dimEntries)[number]> | undefined,
    id: string,
    name: string,
    useHeaderOverrides = false
  ): DimensionStyle => {
    const hScale = useHeaderOverrides ? Number((db.header as { DIMSCALE?: number } | undefined)?.DIMSCALE) : NaN;
    const eScale = Number(entry?.DIMSCALE);
    const dScale =
      Number.isFinite(hScale) && hScale > 0
        ? hScale
        : Number.isFinite(eScale) && eScale > 0
          ? eScale
          : 1;
    const hTxt = useHeaderOverrides ? Number((db.header as { DIMTXT?: number } | undefined)?.DIMTXT) : NaN;
    const eTxt = Number(entry?.DIMTXT);
    const rawTxt =
      Number.isFinite(hTxt) && hTxt > 0
        ? hTxt
        : Number.isFinite(eTxt) && eTxt > 0
          ? eTxt
          : NaN;
    const hAsz = useHeaderOverrides ? Number((db.header as { DIMASZ?: number } | undefined)?.DIMASZ) : NaN;
    const eAsz = Number(entry?.DIMASZ);
    const rawAsz =
      Number.isFinite(hAsz) && hAsz > 0
        ? hAsz
        : Number.isFinite(eAsz) && eAsz > 0
          ? eAsz
          : NaN;
    const dimTxt = Number.isFinite(rawTxt) ? rawTxt * dScale : defaultTextHeight;
    const dimAsz = Number.isFinite(rawAsz) ? rawAsz * dScale : dimTxt * 0.7;
    const eExo = Number(entry?.DIMEXO);
    const eExe = Number(entry?.DIMEXE);
    const eGap = Number(entry?.DIMGAP);
    const eLfac = Number(entry?.DIMLFAC);
    const eDec = Number(entry?.DIMDEC);
    const eLunit = Number(entry?.DIMLUNIT);
    const mappedFmt = Number.isFinite(eLunit) ? lunitsToFormat(eLunit) : null;
    return {
      id,
      name,
      textHeight: Math.max(0.01, dimTxt),
      arrowSize: Math.max(0.01, dimAsz),
      arrowStyle: mapDwgArrowStyle(entry?.DIMBLK, Number(entry?.DIMTSZ)),
      extLineOffset: Number.isFinite(eExo) && eExo >= 0 ? eExo * dScale : Math.max(0.01, dimTxt * 0.35),
      extLineExtend: Number.isFinite(eExe) && eExe >= 0 ? eExe * dScale : Math.max(0.01, dimTxt * 0.55),
      dimLineGap: Number.isFinite(eGap) && eGap >= 0 ? eGap * dScale : Math.max(0.01, dimTxt * 0.35),
      precision: Number.isFinite(eDec) && eDec >= 0 && eDec <= 8 ? eDec : doc.settings.precision,
      decimalSeparator: entry?.DIMDSEP === ',' ? ',' : '.',
      unitFormat: mappedFmt || doc.settings.linearUnitFormat || 'Decimal',
      unitSuffix: '',
      scaleFactor: Number.isFinite(eLfac) && eLfac > 0 ? eLfac : 1,
      color: '',
      textPlacement: Number(entry?.DIMTAD) >= 1 ? 'above' : 'centered',
      textRotation: entry?.DIMTIH === 0 ? 'aligned' : 'horizontal',
    };
  };

  if (doc.dimStyles[0]) {
    const primary = buildDimStyleFromEntry(matchedDimStyle, doc.dimStyles[0].id, doc.dimStyles[0].name, true);
    Object.assign(doc.dimStyles[0], primary);
  }

  const dimStylesByName = new Map<string, DimensionStyle>();
  for (const dEntry of dimEntries) {
    if (!dEntry?.name) continue;
    const key = dEntry.name.toUpperCase();
    const isMatched = matchedDimStyle && String(matchedDimStyle.name || '').toUpperCase() === key;
    if (isMatched && doc.dimStyles[0]) {
      dimStylesByName.set(key, doc.dimStyles[0]);
      continue;
    }
    const styleObj = buildDimStyleFromEntry(dEntry, `dim_${dEntry.name.replace(/[^a-z0-9_]/gi, '_')}`, dEntry.name, false);
    dimStylesByName.set(key, styleObj);
    doc.dimStyles.push(styleObj);
  }

  const isSpaceBlockName = (name: string) =>
    /^\*(model_space|paper_space\d*)$/i.test(name.trim());

  const imageDefsByHandle = new Map<string, { fileName: string; width: number; height: number }>();
  for (const imgDef of (db.objects as { IMAGEDEF?: Array<{ handle?: string; fileName?: string; size?: { x?: number; y?: number } }> } | undefined)?.IMAGEDEF || []) {
    if (imgDef?.handle && imgDef.fileName) {
      imageDefsByHandle.set(String(imgDef.handle), {
        fileName: String(imgDef.fileName),
        width: Number(imgDef.size?.x) || 100,
        height: Number(imgDef.size?.y) || 100,
      });
    }
  }

  const spatialFilterByOwner = new Map<string, Point2D[]>();
  for (const sf of (db.objects as { SPATIAL_FILTER?: Array<{ ownerDictionaryHardId?: string; ownerDictionarySoftId?: string; ownerObjectId?: string; clipBoundaryVisible?: boolean; vertices?: Array<{ x?: number; y?: number }>; origin?: { x?: number; y?: number }; matrix?: number[] }> } | undefined)?.SPATIAL_FILTER || []) {
    const poly = resolveSpatialFilterPolygon(sf);
    if (!poly) continue;
    const owner = String(sf.ownerObjectId || sf.ownerDictionaryHardId || sf.ownerDictionarySoftId || '');
    if (owner) spatialFilterByOwner.set(owner, poly);
  }

  const mleaderStylesByHandle = new Map<string, { arrowSize?: number; doglegLength?: number; leaderLineType?: number; textHeight?: number }>();
  for (const mls of (db.objects as { MLEADERSTYLE?: Array<{ handle?: string; arrowHeadSize?: number; doglegLength?: number; leaderType?: number; defaultMText?: { textHeight?: number } }> } | undefined)?.MLEADERSTYLE || []) {
    if (mls?.handle) {
      mleaderStylesByHandle.set(String(mls.handle), {
        arrowSize: Number(mls.arrowHeadSize),
        doglegLength: Number(mls.doglegLength),
        leaderLineType: Number(mls.leaderType),
        textHeight: Number(mls.defaultMText?.textHeight),
      });
    }
  }

  const xrefsCollected: ExternalReference[] = [];
  const blockEntries = db.tables?.BLOCK_RECORD?.entries || [];
  const populatedBlockNames = new Set<string>();
  const ctx: DwgMappingContext = {
    defaultTextHeight,
    styleHeights,
    styleWidthFactors,
    styleIdsByName,
    populatedBlockNames,
    linetypePatterns,
    dimStylesByName,
    defaultDimStyleId: doc.dimStyles[0]?.id || 'dim_iso25',
    imageDefsByHandle,
    xrefsCollected,
    spatialFilterByOwner,
    mleaderStylesByHandle,
    filename,
    units: doc.settings.units,
  };

  // Preserve named blocks AND anonymous blocks (*U..., *D..., *X..., *T...) except space blocks
  for (const blkRec of blockEntries) {
    if (!blkRec?.name || isSpaceBlockName(blkRec.name)) continue;
    const isDimBlock = /^\*D\d+/i.test(blkRec.name);
    const blockCtx: DwgMappingContext = {
      ...ctx,
      insideBlockDefinition: true,
      ...(isDimBlock ? { insideDimensionBlock: true } : {}),
    };
    const childEnts: CadEntity[] = [];
    for (const child of blkRec.entities || []) {
      const mapped = mapSingleDwgEntity(child, ensureLayer, skippedTypes, blockCtx);
      for (let k = 0; k < mapped.length; k++) childEnts.push(mapped[k]);
    }
    const def: BlockDefinition = {
      name: blkRec.name,
      basePoint: {
        x: Number(blkRec.basePoint?.x) || 0,
        y: Number(blkRec.basePoint?.y) || 0,
      },
      entities: childEnts,
      description: blkRec.description,
    };
    doc.blocks[blkRec.name] = def;
    if (childEnts.length > 0) populatedBlockNames.add(blkRec.name);
    // Register XREF block definitions (flags bit 4 = xref, bit 8 = overlay)
    const blkFlags = Number(blkRec.flags || 0);
    if ((blkFlags & 4) !== 0 || (blkFlags & 8) !== 0) {
      xrefsCollected.push({
        id: createId('xref'),
        name: blkRec.name,
        fileName: `${blkRec.name}.dwg`,
        type: (blkFlags & 8) !== 0 ? 'overlay' : 'attach',
        refKind: 'dwg',
        status: childEnts.length > 0 ? 'loaded' : 'not_found',
        position: { x: 0, y: 0 },
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
        fade: 0,
        entities: [],
        attachedAt: new Date().toISOString(),
      });
    }
    importedBlocks++;
  }

  const allDbEntities = db.entities || [];
  const modelEntities = allDbEntities.filter((ent) => !ent.isInPaperSpace);
  const paperEntities = allDbEntities.filter((ent) => Boolean(ent.isInPaperSpace));

  if (modelEntities.length > 0) {
    for (const ent of modelEntities) {
      const mapped = mapSingleDwgEntity(ent, ensureLayer, skippedTypes, ctx);
      for (let k = 0; k < mapped.length; k++) doc.entities.push(mapped[k]);
    }
  } else if (paperEntities.length > 0) {
    // Fallback: if Model Space is empty and the DWG stores its drawing in Paper Space (non-viewport entities), display it cleanly in Model
    for (const ent of paperEntities) {
      const mapped = mapSingleDwgEntity(ent, ensureLayer, skippedTypes, ctx);
      for (let k = 0; k < mapped.length; k++) doc.entities.push(mapped[k]);
    }
  }

  // Last-resort check: if *MODEL_SPACE block record holds entities not echoed in db.entities
  if (doc.entities.length === 0) {
    for (const blkRec of blockEntries) {
      if (blkRec?.name && /^\*model_space$/i.test(blkRec.name.trim())) {
        for (const ent of blkRec.entities || []) {
          const mapped = mapSingleDwgEntity(ent, ensureLayer, skippedTypes, ctx);
          for (let k = 0; k < mapped.length; k++) doc.entities.push(mapped[k]);
        }
      }
    }
  }

  // Extract Paper Space entities & VIEWPORT cutouts into LayoutTabs (supporting multi-layout DWG files)
  const modelBBox = getDocumentBBox(doc.entities, doc.blocks);
  const modelCenterFallback: Point2D = modelBBox
    ? { x: (modelBBox.minX + modelBBox.maxX) / 2, y: (modelBBox.minY + modelBBox.maxY) / 2 }
    : { x: 0, y: 0 };
  const modelHeightFallback = modelBBox ? Math.max(10, modelBBox.maxY - modelBBox.minY) : 1000;

  interface RawDwgViewport {
    viewportId?: number;
    viewportCenter?: { x?: number; y?: number };
    width?: number;
    height?: number;
    status?: number;
    statusBitFlags?: number;
    displayCenter?: { x?: number; y?: number };
    targetPoint?: { x?: number; y?: number };
    viewHeight?: number;
    viewTwistAngle?: number;
    frozenLayerIds?: string[];
    clippingBoundaryId?: string;
  }

  const mapRawViewportList = (
    rawVps: RawDwgViewport[],
    psEnts: CadEntity[],
    paperSize: LayoutTab['paperSize'],
    orientation: LayoutTab['orientation'],
    ownerRawForClips?: DwgEntity[]
  ): { mappedEntities: CadEntity[]; mappedViewports: PaperViewport[] } => {
    const validVps = rawVps.filter((vp) => {
      const idNum = Number(vp.viewportId);
      const w = Number(vp.width) || 0;
      const h = Number(vp.height) || 0;
      const flags = Number(vp.statusBitFlags || 0);
      const isOff = (flags & 0x20000) !== 0 || (typeof vp.status === 'number' && vp.status <= 0);
      return idNum !== 1 && w > 1e-4 && h > 1e-4 && !isOff;
    });

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    const psBBox = psEnts.length > 0 ? getDocumentBBox(psEnts, doc.blocks) : null;
    if (psBBox) {
      minX = Math.min(minX, psBBox.minX);
      minY = Math.min(minY, psBBox.minY);
      maxX = Math.max(maxX, psBBox.maxX);
      maxY = Math.max(maxY, psBBox.maxY);
    }
    for (const vp of validVps) {
      const cx = Number(vp.viewportCenter?.x) || 0;
      const cy = Number(vp.viewportCenter?.y) || 0;
      const hw = (Number(vp.width) || 0) / 2;
      const hh = (Number(vp.height) || 0) / 2;
      minX = Math.min(minX, cx - hw);
      minY = Math.min(minY, cy - hh);
      maxX = Math.max(maxX, cx + hw);
      maxY = Math.max(maxY, cy + hh);
    }

    if (!Number.isFinite(minX) || !Number.isFinite(maxX)) {
      return { mappedEntities: psEnts, mappedViewports: [] };
    }

    const rawW = Math.max(1e-3, maxX - minX);
    const rawH = Math.max(1e-3, maxY - minY);
    const baseDims = PAPER_DIMENSIONS_MM[paperSize];
    const sheetW = orientation === 'landscape' ? baseDims.height : baseDims.width;
    const sheetH = orientation === 'landscape' ? baseDims.width : baseDims.height;
    const margin = 10;
    const availW = sheetW - margin * 2;
    const availH = sheetH - margin * 2;
    const fitScale = Math.min(availW / rawW, availH / rawH);
    const offsetX = (sheetW - rawW * fitScale) / 2 - minX * fitScale;
    const offsetY = (sheetH - rawH * fitScale) / 2 - minY * fitScale;

    const mappedEntities = psEnts.map((pe) => {
      const scaled = scaleEntity(pe, { x: 0, y: 0 }, fitScale);
      return translateEntity(scaled, { x: offsetX, y: offsetY });
    });

    const mappedViewports: PaperViewport[] = validVps.map((vp, idx) => {
      const cx = Number(vp.viewportCenter?.x) || 0;
      const cy = Number(vp.viewportCenter?.y) || 0;
      const w = (Number(vp.width) || 100) * fitScale;
      const h = (Number(vp.height) || 80) * fitScale;
      const mappedCx = cx * fitScale + offsetX;
      const mappedCy = cy * fitScale + offsetY;
      // Top-down Y from sheet top edge
      const topDownY = sheetH - (mappedCy + h / 2);

      const dc = vp.displayCenter;
      const tp = vp.targetPoint;
      const hasDc = isNonZeroPt(dc);
      const hasTp = isNonZeroPt(tp);
      const centerX =
        hasDc && hasTp
          ? (Number(tp?.x) || 0) + (Number(dc?.x) || 0)
          : hasDc
            ? Number(dc?.x) || 0
            : hasTp
              ? Number(tp?.x) || 0
              : modelCenterFallback.x;
      const centerY =
        hasDc && hasTp
          ? (Number(tp?.y) || 0) + (Number(dc?.y) || 0)
          : hasDc
            ? Number(dc?.y) || 0
            : hasTp
              ? Number(tp?.y) || 0
              : modelCenterFallback.y;

      const viewH = Number(vp.viewHeight);
      const modelScale =
        Number.isFinite(viewH) && viewH > 1e-6
          ? h / viewH
          : h / modelHeightFallback;

      const flags = Number(vp.statusBitFlags || 0);
      const hiddenLayerIds = Array.isArray(vp.frozenLayerIds) && vp.frozenLayerIds.length > 0
        ? vp.frozenLayerIds
            .map((h) => layerIdByHandle.get(String(h)))
            .filter((id): id is string => Boolean(id))
        : undefined;

      // Resolve non-rectangular viewport clip boundary entity when present
      let clipPolygon: Point2D[] | undefined;
      if ((flags & 0x10000) !== 0 && vp.clippingBoundaryId && ownerRawForClips) {
        const clipSrc = ownerRawForClips.find((ce) => String(ce.handle || '') === String(vp.clippingBoundaryId));
        if (clipSrc) {
          const clipMapped = mapSingleDwgEntity(clipSrc, ensureLayer, skippedTypes, ctx);
          const clipPolyEnt = clipMapped.find((m) => m.type === 'polyline' && m.points.length >= 3);
          if (clipPolyEnt && clipPolyEnt.type === 'polyline') {
            clipPolygon = clipPolyEnt.points.map((pt) => ({
              x: pt.x * fitScale + offsetX,
              y: sheetH - (pt.y * fitScale + offsetY),
            }));
          }
        }
      }

      return {
        id: createId(`vp_${idx + 1}`),
        name: `Viewport ${idx + 1}`,
        x: mappedCx - w / 2,
        y: topDownY,
        width: Math.max(10, w),
        height: Math.max(10, h),
        modelCenter: { x: centerX, y: centerY },
        modelScale: Math.max(1e-6, modelScale),
        locked: (flags & 0x4000) !== 0,
        showBorder: true,
        twistAngle: radToDeg(Number(vp.viewTwistAngle) || 0),
        ...(hiddenLayerIds && hiddenLayerIds.length > 0 ? { hiddenLayerIds } : {}),
        ...(clipPolygon && clipPolygon.length >= 3 ? { clipPolygon } : {}),
      };
    });

    return { mappedEntities, mappedViewports };
  };

  // Group paper space raw entities & viewports by ownerBlockRecordSoftId if db.objects.LAYOUT defines Paper layouts
  const dbLayouts = Array.isArray((db.objects as { LAYOUT?: unknown[] } | undefined)?.LAYOUT)
    ? ((db.objects as { LAYOUT: Array<{ layoutName?: string; tabOrder?: number; paperSpaceTableId?: string }> }).LAYOUT)
    : [];
  const paperSpaceBlockRecs = blockEntries.filter(
    (b) => b?.name && /^\*paper_space\d*$/i.test(b.name.trim())
  );

  // Collect all Paper Space DwgEntity items (either db.entities marked isInPaperSpace, or *PAPER_SPACE* block records)
  const fallbackPaperRaw: DwgEntity[] = [...paperEntities];
  if (fallbackPaperRaw.length === 0 && paperSpaceBlockRecs.length > 0) {
    for (const blk of paperSpaceBlockRecs) {
      for (const child of blk.entities || []) {
        fallbackPaperRaw.push(child);
      }
    }
  }

  const paperLayoutDefs = dbLayouts
    .filter((l) => l?.layoutName && !/^model$/i.test(l.layoutName.trim()))
    .sort((a, b) => (Number(a.tabOrder) || 0) - (Number(b.tabOrder) || 0));

  const builtPaperLayouts: LayoutTab[] = [];
  if (paperLayoutDefs.length > 0 && fallbackPaperRaw.length > 0) {
    const rawByOwner = new Map<string, DwgEntity[]>();
    for (const raw of fallbackPaperRaw) {
      const ownerId = String((raw as { ownerBlockRecordSoftId?: string }).ownerBlockRecordSoftId || '');
      if (!ownerId) continue;
      const list = rawByOwner.get(ownerId) || [];
      list.push(raw);
      rawByOwner.set(ownerId, list);
    }

    if (rawByOwner.size > 0) {
      for (let i = 0; i < paperLayoutDefs.length; i++) {
        const lDef = paperLayoutDefs[i];
        const ownerId = String(lDef.paperSpaceTableId || '');
        const matchingBlk = paperSpaceBlockRecs.find((b) => String(b.handle || '') === ownerId);
        const ownerRaw =
          (ownerId ? rawByOwner.get(ownerId) : undefined) ||
          matchingBlk?.entities ||
          (i === 0 && paperLayoutDefs.length === 1 ? fallbackPaperRaw : []);
        if (!ownerRaw || ownerRaw.length === 0) continue;

        const psEnts: CadEntity[] = [];
        const rawVps: RawDwgViewport[] = [];
        for (const raw of ownerRaw) {
          if (raw.type === 'VIEWPORT') {
            rawVps.push(raw as unknown as RawDwgViewport);
          } else {
            const mapped = mapSingleDwgEntity(raw, ensureLayer, skippedTypes, ctx);
            for (let k = 0; k < mapped.length; k++) psEnts.push(mapped[k]);
          }
        }
        // Detect original layout paper size & orientation from DWG plot settings / limits when present
        const lAny = lDef as unknown as {
          minLimit?: { x?: number; y?: number };
          maxLimit?: { x?: number; y?: number };
          paperWidth?: number;
          paperHeight?: number;
          plotRotation?: number;
          marginLeft?: number;
          marginTop?: number;
          marginRight?: number;
          marginBottom?: number;
          currentStyleSheet?: string;
        };
        const rawPaperW = Number(lAny.paperWidth) || ((Number(lAny.maxLimit?.x) || 0) - (Number(lAny.minLimit?.x) || 0));
        const rawPaperH = Number(lAny.paperHeight) || ((Number(lAny.maxLimit?.y) || 0) - (Number(lAny.minLimit?.y) || 0));
        const matchedSheet =
          rawPaperW >= 150 && rawPaperH >= 150 && rawPaperW <= 2000 && rawPaperH <= 2000
            ? matchPaperSizeFromMm(rawPaperW, rawPaperH, lAny.plotRotation)
            : { paperSize: 'A3' as LayoutTab['paperSize'], orientation: 'landscape' as LayoutTab['orientation'] };
        const paperSize = matchedSheet.paperSize;
        const orientation = matchedSheet.orientation;
        const margins =
          Number.isFinite(Number(lAny.marginLeft)) && Number(lAny.marginLeft) >= 0
            ? {
                left: Number(lAny.marginLeft),
                top: Number(lAny.marginTop ?? 10),
                right: Number(lAny.marginRight ?? 10),
                bottom: Number(lAny.marginBottom ?? 10),
              }
            : { left: 20, top: 10, right: 10, bottom: 10 };
        const { mappedEntities, mappedViewports } = mapRawViewportList(rawVps, psEnts, paperSize, orientation, ownerRaw);
        if (mappedEntities.length === 0 && mappedViewports.length === 0) continue;
        builtPaperLayouts.push({
          id: `dwg_layout_${i + 1}`,
          name: lDef.layoutName!.trim(),
          isModel: false,
          paperSize,
          orientation,
          showTitleBlock: false,
          pageSetup: {
            paperSize,
            orientation,
            plotArea: 'layout',
            scaleMode: 'fit',
            customScale: 1,
            colorMode: 'color',
            useLineweights: true,
            margins,
            ...(lAny.currentStyleSheet ? { plotStyleFile: String(lAny.currentStyleSheet) } : {}),
          },
          titleBlock: {
            ...(doc.layouts[1]?.titleBlock || doc.layouts[0].titleBlock),
            drawingTitle: lDef.layoutName!.trim(),
          },
          viewports:
            mappedViewports.length > 0
              ? mappedViewports
              : [
                  {
                    id: createId('vp'),
                    name: 'Viewport 1',
                    x: 20,
                    y: 10,
                    width: 390,
                    height: 277,
                    modelCenter: modelCenterFallback,
                    modelScale: Math.min((390 * 0.85) / Math.max(10, (modelBBox?.maxX || 1000) - (modelBBox?.minX || 0)), (277 * 0.85) / modelHeightFallback),
                    showBorder: true,
                  },
                ],
          paperEntities: mappedEntities,
        });
      }
    }
  }

  if (builtPaperLayouts.length > 0) {
    doc.layouts = [doc.layouts[0], ...builtPaperLayouts];
  } else if (modelEntities.length > 0 && fallbackPaperRaw.length > 0 && doc.layouts[1]) {
    const psEnts: CadEntity[] = [];
    const rawVps: RawDwgViewport[] = [];
    for (const raw of fallbackPaperRaw) {
      if (raw.type === 'VIEWPORT') {
        rawVps.push(raw as unknown as RawDwgViewport);
      } else {
        const mapped = mapSingleDwgEntity(raw, ensureLayer, skippedTypes, ctx);
        for (let k = 0; k < mapped.length; k++) psEnts.push(mapped[k]);
      }
    }
    const layout1 = doc.layouts[1];
    const { mappedEntities, mappedViewports } = mapRawViewportList(
      rawVps,
      psEnts,
      layout1.paperSize,
      layout1.orientation
    );
    layout1.paperEntities = mappedEntities;
    if (mappedEntities.length > 0) {
      layout1.showTitleBlock = false;
    }
    if (mappedViewports.length > 0) {
      layout1.viewports = mappedViewports;
    }
  } else if (doc.entities.length > 0) {
    // Auto-center default Layout1 / Layout2 viewports onto imported Model Space extents
    const mw = modelBBox ? Math.max(10, modelBBox.maxX - modelBBox.minX) : 1000;
    const mh = modelBBox ? Math.max(10, modelBBox.maxY - modelBBox.minY) : 1000;
    for (const lay of doc.layouts) {
      if (lay.isModel) continue;
      for (const vp of lay.viewports) {
        vp.modelCenter = { ...modelCenterFallback };
        vp.modelScale = Math.min((vp.width * 0.85) / mw, (vp.height * 0.85) / mh);
      }
    }
  }

  if (xrefsCollected.length > 0) {
    doc.xrefs = [...(doc.xrefs || []), ...xrefsCollected];
  }

  // Match grid spacing to imported drawing units/extents cleanly
  if (doc.settings.units === 'in') doc.settings.gridSpacing = 60;
  else if (doc.settings.units === 'ft') doc.settings.gridSpacing = 5;
  else if (doc.settings.units === 'm') doc.settings.gridSpacing = 1;
  else if (doc.settings.units === 'cm') doc.settings.gridSpacing = 50;

  const warnings: string[] = [];
  if (modelEntities.length === 0 && paperEntities.length > 0 && doc.entities.length > 0) {
    warnings.push('Model Space was empty; loaded drawing geometry from Paper Space layout.');
  }
  if (Object.keys(skippedTypes).length > 0) {
    warnings.push(
      `Skipped unsupported CAD entities: ${Object.entries(skippedTypes)
        .map(([k, v]) => `${k} (${v})`)
        .join(', ')}.`
    );
  }

  return {
    document: doc,
    importedEntities: doc.entities.length,
    importedLayers,
    importedBlocks,
    warnings,
    skippedTypes,
    dwgVersion: dwgVersion ? String(dwgVersion) : db.header?.ACADVER,
  };
}

function readDwgHeaderTag(buf: ArrayBuffer): string | null {
  if (buf.byteLength < 6) return null;
  const view = new Uint8Array(buf, 0, 6);
  let tag = '';
  for (let i = 0; i < 6; i++) {
    const ch = view[i];
    if (ch < 32 || ch > 126) return null;
    tag += String.fromCharCode(ch);
  }
  return /^AC\d{4}$/.test(tag) ? tag : null;
}

function formatDwgVersion(
  detected: unknown,
  headerTag: string | null
): { label: string; isInvalid: boolean } {
  if (typeof detected === 'string') {
    const trimmed = detected.trim();
    if (trimmed) {
      return {
        label: trimmed,
        isInvalid: /^invalid$/i.test(trimmed),
      };
    }
  } else if (detected && typeof detected === 'object') {
    const obj = detected as {
      type?: unknown;
      hdr?: unknown;
      description?: unknown;
      version?: unknown;
    };
    const typeStr = typeof obj.type === 'string' ? obj.type.trim() : '';
    const hdrStr = typeof obj.hdr === 'string' ? obj.hdr.trim() : '';
    const descStr = typeof obj.description === 'string' ? obj.description.trim() : '';
    const isInvalid =
      typeStr.toLowerCase() === 'invalid' ||
      hdrStr.toUpperCase() === 'INVALI' ||
      descStr.toLowerCase() === 'no dwg';
    const label = isInvalid
      ? headerTag || 'DWG'
      : descStr || (typeStr && hdrStr ? `${typeStr} (${hdrStr})` : typeStr || hdrStr || headerTag || 'DWG');
    return { label, isInvalid };
  }
  return { label: headerTag || 'DWG', isInvalid: false };
}

export async function importFromDwg(
  bytes: ArrayBuffer | Uint8Array,
  filename = 'Imported.dwg',
  onProgress?: (progress: DwgImportProgress) => void
): Promise<DxfConversionReport & { dwgVersion?: string }> {
  if (!bytes || bytes.byteLength === 0) {
    throw new Error(`The selected .DWG file "${filename}" is empty (0 bytes).`);
  }
  const sizeMb = (bytes.byteLength / (1024 * 1024)).toFixed(1);
  onProgress?.({
    stage: 'wasm',
    label: `Initializing DWG engine for "${filename}"...`,
    detail: `${sizeMb} MB binary DWG`,
    percent: 10,
  });
  const libredwg = await getLibreDwg();
  const buf = toArrayBuffer(bytes);
  const headerTag = readDwgHeaderTag(buf);
  onProgress?.({
    stage: 'reading',
    label: `Decoding DWG binary structure (${sizeMb} MB)...`,
    detail: headerTag ? `${filename} · ${headerTag}` : filename,
    percent: 32,
  });

  let dwgPtr = 0;
  let readErr: unknown = null;
  try {
    dwgPtr = libredwg.dwg_read_data(buf, Dwg_File_Type.DWG) || 0;
  } catch (err) {
    if (err instanceof Error && /out of memory|wasm memory/i.test(err.message)) {
      throw new Error(
        'Browser memory limit reached while decoding this .DWG file. Close unused tabs or convert it to .DXF.'
      );
    }
    readErr = err;
    dwgPtr = 0;
  }

  let versionInvalid = false;

  if (dwgPtr) {
    try {
      let version = headerTag || 'DWG';
      try {
        const parsedVer = formatDwgVersion(libredwg.dwg_get_version_type(dwgPtr), headerTag);
        version = parsedVer.label;
        versionInvalid = parsedVer.isInvalid;
      } catch {
        // Keep headerTag fallback
      }
      onProgress?.({
        stage: 'converting',
        label: `Extracting ${version} entities & blocks...`,
        detail: `${sizeMb} MB · Model & Paper Space`,
        percent: 58,
      });
      const { database, stats } = libredwg.convertEx(dwgPtr);
      const rawCount = database?.entities?.length ?? 0;
      onProgress?.({
        stage: 'mapping',
        label: `Building CAD scene geometry...`,
        detail: `${rawCount} raw entity records`,
        percent: 82,
        entityCount: rawCount,
      });
      const report = mapDwgDatabaseToDocument(database, filename, version);
      if (stats && stats.unknownEntityCount > 0) {
        report.warnings.push(`${stats.unknownEntityCount} unknown DWG entity object(s) omitted.`);
      }
      onProgress?.({
        stage: 'mapping',
        label: `Loaded ${report.importedEntities.toLocaleString()} entities`,
        detail: `${report.importedLayers} layers · ${report.importedBlocks} blocks`,
        percent: 98,
        entityCount: report.importedEntities,
      });
      if (report.importedEntities > 0) {
        return report;
      }
      // If direct convertEx yielded 0 entities, attempt DWG->DXF recovery before returning empty
      try {
        onProgress?.({
          stage: 'fallback',
          label: `Running DXF recovery pass on "${filename}"...`,
          percent: 88,
        });
        const dxfBytes = libredwg.dwg_write_dxf(buf);
        if (dxfBytes && dxfBytes.length > 0) {
          const dxfText = new TextDecoder('utf-8').decode(dxfBytes);
          const dxfReport = importFromDxf(dxfText, filename);
          if (dxfReport.importedEntities > 0) {
            return {
              ...dxfReport,
              dwgVersion: report.dwgVersion,
              warnings: [
                ...dxfReport.warnings,
                'Parsed DWG via DXF conversion fallback.',
              ],
            };
          }
        }
      } catch {
        // Fall through to check versionInvalid or return original report
      }
      if (!versionInvalid || report.importedLayers > 0) {
        return report;
      }
    } catch (err) {
      readErr = err;
    } finally {
      try {
        libredwg.dwg_free(dwgPtr);
      } catch {
        // Ignore cleanup failure after partial WASM fault
      }
    }
  }

  // Fallback: attempt direct DWG->DXF translation if dwg_read_data/convertEx failed or returned null
  try {
    onProgress?.({
      stage: 'fallback',
      label: `Recovering "${filename}" via DWG-to-DXF translator...`,
      percent: 65,
    });
    const dxfBytes = libredwg.dwg_write_dxf(buf);
    if (dxfBytes && dxfBytes.length > 0) {
      const dxfText = new TextDecoder('utf-8').decode(dxfBytes);
      const dxfReport = importFromDxf(dxfText, filename);
      if (dxfReport.importedEntities > 0) {
        return {
          ...dxfReport,
          dwgVersion: headerTag || 'DWG',
          warnings: [...dxfReport.warnings, 'Recovered DWG via DXF fallback.'],
        };
      }
    }
  } catch (fallbackErr) {
    if (!readErr) readErr = fallbackErr;
  }

  const verNote = headerTag ? ` (detected header ${headerTag})` : '';
  const detail = readErr instanceof Error && readErr.message ? `: ${readErr.message}` : '';
  throw new Error(
    `Unable to parse binary .DWG file${verNote}. The file may be corrupted or use an unsupported DWG revision${detail}`
  );
}

export async function importDxfViaLibreDwg(
  content: string | ArrayBuffer | Uint8Array,
  filename = 'Imported.dxf',
  onProgress?: (progress: DwgImportProgress) => void
): Promise<DxfConversionReport & { dwgVersion?: string }> {
  onProgress?.({
    stage: 'wasm',
    label: `Initializing CAD parser for "${filename}"...`,
    percent: 15,
  });
  const libredwg = await getLibreDwg();
  const payload = typeof content === 'string' ? content : toArrayBuffer(content);
  onProgress?.({
    stage: 'reading',
    label: `Decoding DXF structure...`,
    percent: 45,
  });
  const dwgPtr = libredwg.dwg_read_data(payload, Dwg_File_Type.DXF);
  if (!dwgPtr) {
    throw new Error('LibreDWG could not parse this DXF file.');
  }
  try {
    const version = formatDwgVersion(libredwg.dwg_get_version_type(dwgPtr), null).label;
    onProgress?.({
      stage: 'converting',
      label: `Converting DXF entities & blocks...`,
      percent: 70,
    });
    const { database } = libredwg.convertEx(dwgPtr);
    onProgress?.({
      stage: 'mapping',
      label: `Building CAD scene geometry...`,
      percent: 90,
      entityCount: database.entities?.length ?? 0,
    });
    return mapDwgDatabaseToDocument(database, filename, version);
  } finally {
    libredwg.dwg_free(dwgPtr);
  }
}

interface PendingWorkerJob {
  resolve: (report: DxfConversionReport & { dwgVersion?: string }) => void;
  reject: (err: Error) => void;
  onProgress?: (progress: DwgImportProgress) => void;
  idleTimer?: ReturnType<typeof globalThis.setTimeout>;
}

const WORKER_BOOT_TIMEOUT_MS = 12_000;
const WORKER_JOB_IDLE_TIMEOUT_MS = 60_000;

let cachedWorker: Worker | null = null;
let cachedWorkerReadyPromise: Promise<Worker> | null = null;
let workerJobSeq = 1;
const pendingWorkerJobs = new Map<number, PendingWorkerJob>();

function clearJobTimer(job: PendingWorkerJob): void {
  if (job.idleTimer !== undefined) {
    globalThis.clearTimeout(job.idleTimer);
    job.idleTimer = undefined;
  }
}

function resetDwgWorker(reason?: string): void {
  if (cachedWorker) {
    try {
      cachedWorker.terminate();
    } catch {
      // ignore
    }
    cachedWorker = null;
  }
  cachedWorkerReadyPromise = null;
  for (const job of pendingWorkerJobs.values()) {
    clearJobTimer(job);
    job.reject(new Error(reason || 'DWG background worker terminated unexpectedly.'));
  }
  pendingWorkerJobs.clear();
}

function acquireDwgWorker(): Promise<Worker> {
  if (typeof Worker === 'undefined') {
    return Promise.reject(new Error('Web Workers are unavailable in this environment.'));
  }
  if (cachedWorkerReadyPromise) return cachedWorkerReadyPromise;

  cachedWorkerReadyPromise = new Promise<Worker>((resolve, reject) => {
    try {
      const worker = new Worker(new URL('./dwgWorker.ts', import.meta.url), { type: 'module' });
      let readySettled = false;
      const bootTimer = globalThis.setTimeout(() => {
        if (!readySettled) {
          readySettled = true;
          try {
            worker.terminate();
          } catch {
            // ignore
          }
          cachedWorker = null;
          cachedWorkerReadyPromise = null;
          reject(new Error('DWG worker initialization timed out.'));
        }
      }, WORKER_BOOT_TIMEOUT_MS);

      worker.onmessage = (ev: MessageEvent<any>) => {
        const msg = ev.data;
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'ready') {
          if (!readySettled) {
            readySettled = true;
            globalThis.clearTimeout(bootTimer);
            cachedWorker = worker;
            resolve(worker);
          }
          return;
        }
        const job = pendingWorkerJobs.get(msg.id);
        if (!job) return;
        if (msg.type === 'progress') {
          clearJobTimer(job);
          job.idleTimer = globalThis.setTimeout(() => {
            resetDwgWorker('DWG background worker timed out while parsing.');
          }, WORKER_JOB_IDLE_TIMEOUT_MS);
          job.onProgress?.(msg.progress);
        } else if (msg.type === 'result') {
          clearJobTimer(job);
          pendingWorkerJobs.delete(msg.id);
          job.resolve(msg.report);
        } else if (msg.type === 'error') {
          clearJobTimer(job);
          pendingWorkerJobs.delete(msg.id);
          job.reject(new Error(msg.message || 'Failed to parse DWG file.'));
        }
      };

      worker.onerror = (ev) => {
        if (!readySettled) {
          readySettled = true;
          globalThis.clearTimeout(bootTimer);
          try {
            worker.terminate();
          } catch {
            // ignore
          }
          cachedWorker = null;
          cachedWorkerReadyPromise = null;
          reject(new Error(ev.message || 'Failed to start DWG worker.'));
        } else {
          resetDwgWorker(ev.message || 'DWG worker crashed (possibly out of memory on very large file).');
        }
      };
    } catch (err) {
      cachedWorkerReadyPromise = null;
      reject(err instanceof Error ? err : new Error('Failed to create DWG worker.'));
    }
  });

  return cachedWorkerReadyPromise;
}

function shouldFallbackToMainThread(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  if (/file.*is empty \(0 bytes\)/i.test(msg)) return false;
  if (/unable to parse binary \.dwg file/i.test(msg)) return false;
  if (/libredwg could not parse this dxf file/i.test(msg)) return false;
  return /worker|wasm|magic|expected|mime|text\/html|404|fetch|instantiate|network|crashed|terminated|timed out|failed to send|failed to locate/i.test(
    msg
  );
}

function runOnMainThread(
  mode: 'dwg' | 'binary-dxf',
  buf: ArrayBuffer,
  filename: string,
  onProgress?: (progress: DwgImportProgress) => void
): Promise<DxfConversionReport & { dwgVersion?: string }> {
  return mode === 'binary-dxf'
    ? importDxfViaLibreDwg(buf, filename, onProgress)
    : importFromDwg(buf, filename, onProgress);
}

async function runInDwgWorker(
  mode: 'dwg' | 'binary-dxf',
  bytes: ArrayBuffer | Uint8Array,
  filename: string,
  onProgress?: (progress: DwgImportProgress) => void
): Promise<DxfConversionReport & { dwgVersion?: string }> {
  const buf = toArrayBuffer(bytes);
  let worker: Worker;
  try {
    worker = await acquireDwgWorker();
  } catch {
    // Seamless main-thread fallback if Workers cannot initialize (e.g. Node tests or restricted CSP)
    return runOnMainThread(mode, buf, filename, onProgress);
  }

  // Always copy before transferring so the caller's ArrayBuffer is never detached/neutered
  // and remains intact for seamless main-thread fallback if the worker fails.
  const transferBuf = buf.slice(0);

  const isLargeDwg = buf.byteLength >= 10 * 1024 * 1024;
  try {
    return await new Promise<DxfConversionReport & { dwgVersion?: string }>((resolve, reject) => {
      const id = workerJobSeq++;
      const job: PendingWorkerJob = { resolve, reject, onProgress };
      job.idleTimer = globalThis.setTimeout(() => {
        if (pendingWorkerJobs.has(id)) {
          resetDwgWorker('DWG background worker timed out while parsing.');
        }
      }, WORKER_JOB_IDLE_TIMEOUT_MS);
      pendingWorkerJobs.set(id, job);
      try {
        worker.postMessage({ id, mode, buffer: transferBuf, filename }, [transferBuf]);
      } catch (err) {
        clearJobTimer(job);
        pendingWorkerJobs.delete(id);
        reject(err instanceof Error ? err : new Error('Failed to send DWG bytes to worker.'));
      }
    });
  } catch (err) {
    if (shouldFallbackToMainThread(err)) {
      return runOnMainThread(mode, buf, filename, onProgress);
    }
    throw err;
  } finally {
    // Reclaim WebAssembly linear memory immediately after large DWG decodes
    if (isLargeDwg && pendingWorkerJobs.size === 0) {
      releaseDwgWorkerMemory();
    }
  }
}

/**
 * Terminates the cached LibreDWG Web Worker so WebAssembly linear memory
 * (often 250 MB–1 GB+ after decoding a 30 MB DWG) is returned to the OS.
 */
export function releaseDwgWorkerMemory(): void {
  if (pendingWorkerJobs.size > 0) return;
  if (cachedWorker) {
    try {
      cachedWorker.terminate();
    } catch {
      // ignore
    }
    cachedWorker = null;
  }
  cachedWorkerReadyPromise = null;
}

/**
 * Cancels all in-flight DWG worker jobs and terminates the worker immediately.
 */
export function cancelActiveDwgImports(): void {
  resetDwgWorker('DWG import canceled by user.');
}

export async function importFromDwgAsync(
  bytes: ArrayBuffer | Uint8Array,
  filename = 'Imported.dwg',
  onProgress?: (progress: DwgImportProgress) => void
): Promise<DxfConversionReport & { dwgVersion?: string }> {
  return runInDwgWorker('dwg', bytes, filename, onProgress);
}

export async function importDxfViaLibreDwgAsync(
  content: string | ArrayBuffer | Uint8Array,
  filename = 'Imported.dxf',
  onProgress?: (progress: DwgImportProgress) => void
): Promise<DxfConversionReport & { dwgVersion?: string }> {
  if (typeof content === 'string') {
    const encoded = new TextEncoder().encode(content);
    return runInDwgWorker('binary-dxf', encoded, filename, onProgress);
  }
  return runInDwgWorker('binary-dxf', content, filename, onProgress);
}

export async function convertDwgToDxf(
  bytes: ArrayBuffer | Uint8Array
): Promise<Uint8Array> {
  const libredwg = await getLibreDwg();
  const buf = toArrayBuffer(bytes);
  const dxfBytes = libredwg.dwg_write_dxf(buf);
  if (!dxfBytes || dxfBytes.length === 0) {
    throw new Error('Failed to convert .DWG file to .DXF format.');
  }
  return dxfBytes;
}
