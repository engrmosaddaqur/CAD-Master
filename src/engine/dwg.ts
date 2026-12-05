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
  importFromDxf,
  insunitsToUnitName,
  normalizeLinetype,
  tessellateBulgePolyline,
  type DxfConversionReport,
} from './dxf';
import { createId, radToDeg } from './math';
import { createBlankMetricDocument } from './templates';
import { aunitsToFormat, lunitsToFormat } from './units';
import type {
  BlockDefinition,
  CadEntity,
  DrawingDocument,
  Layer,
  LinetypeName,
  Point2D,
} from './types';

let libreDwgPromise: Promise<LibreDwgEx> | null = null;

function getCandidateWasmDirs(): string[] {
  if (typeof window === 'undefined') {
    return ['./public/wasm', './node_modules/@mlightcad/libredwg-web/wasm'];
  }
  const candidates: string[] = [];
  try {
    const resolved = new URL('wasm', window.location.href).href.replace(/\/$/, '');
    candidates.push(resolved);
  } catch {
    // Ignore malformed base URL
  }
  if (window.location.protocol === 'file:') {
    candidates.push('./wasm', 'wasm');
  } else {
    candidates.push('/wasm', './wasm');
  }
  return Array.from(new Set(candidates));
}

export async function getLibreDwg(): Promise<LibreDwgEx> {
  if (!libreDwgPromise) {
    libreDwgPromise = (async () => {
      const dirs = getCandidateWasmDirs();
      let lastErr: unknown = null;
      for (const dir of dirs) {
        try {
          if (typeof window !== 'undefined' && window.location.protocol !== 'file:') {
            const probe = await fetch(`${dir}/libredwg-web.wasm`, { method: 'HEAD' }).catch(() => null);
            if (probe && !probe.ok) continue;
          }
          return await LibreDwg.create(dir);
        } catch (err) {
          lastErr = err;
        }
      }
      // Final fallback letting LibreDwg attempt its default path
      try {
        return await LibreDwg.create(dirs[0]);
      } catch (err) {
        const finalErr = lastErr || err;
        if (finalErr instanceof Error && /out of memory|wasm memory/i.test(finalErr.message)) {
          throw new Error(
            'Browser memory limit reached while initializing DWG engine. Close unused tabs or convert the .DWG to .DXF.'
          );
        }
        throw finalErr;
      }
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
  const effSamples = Math.max(3, Math.min(samplesPerSpan, Math.ceil(140 / spanCount)));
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
  populatedBlockNames: Set<string>;
  insideBlockDefinition?: boolean;
  insideDimensionBlock?: boolean;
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
  const ltUpper = ent.lineType ? ent.lineType.toUpperCase() : '';
  const linetype: LinetypeName | 'BYLAYER' | 'BYBLOCK' =
    ltUpper === 'BYBLOCK'
      ? 'BYBLOCK'
      : ent.lineType && ltUpper !== 'BYLAYER'
        ? normalizeLinetype(ent.lineType)
        : 'BYLAYER';
  const rawLtScale = Number(e.lineTypeScale ?? e.linetypeScale);
  const flipOcsX = isInvertedZExtrusion(e.extrusionDirection);

  const base = {
    layerId: layer.id,
    color,
    linetype,
    ...(Number.isFinite(rawLtScale) && rawLtScale > 0 && rawLtScale !== 1 ? { linetypeScale: rawLtScale } : {}),
    lineweight: mapDwgLineweight(e.lineweight ?? e.lineWeight),
    transparency: 0,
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
      const cx = (Number(e.center.x) || 0) * (flipOcsX ? -1 : 1);
      return [
        {
          ...base,
          id: createId('circle'),
          type: 'circle',
          center: { x: cx, y: Number(e.center.y) || 0 },
          radius: Math.max(0.01, Number(e.radius) || 10),
        },
      ];
    }

    case 'ARC': {
      if (!e.center) return [];
      const sa = Number(e.startAngle) || 0;
      const ea = Number(e.endAngle) || Math.PI / 2;
      const cx = (Number(e.center.x) || 0) * (flipOcsX ? -1 : 1);
      return [
        {
          ...base,
          id: createId('arc'),
          type: 'arc',
          center: { x: cx, y: Number(e.center.y) || 0 },
          radius: Math.max(0.01, Number(e.radius) || 10),
          startAngle: flipOcsX ? Math.PI - ea : sa,
          endAngle: flipOcsX ? Math.PI - sa : ea,
        },
      ];
    }

    case 'ELLIPSE': {
      if (!e.center || !e.majorAxisEndPoint) return [];
      const mx = Number(e.majorAxisEndPoint.x) || 10;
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
          center: { x: Number(e.center.x) || 0, y: Number(e.center.y) || 0 },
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
      if (flipOcsX) pts = pts.map((pt) => ({ x: -pt.x, y: pt.y }));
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
      const rawVerts: Array<{ x?: number; y?: number; bulge?: number; flag?: number }> = Array.isArray(e.vertices)
        ? e.vertices
        : [];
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
      const txt = cleanAutoCadText(String(rawText));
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
      return [
        {
          ...base,
          id: createId('txt'),
          type: 'text',
          position: { x: (Number(p.x) || 0) * (flipOcsX ? -1 : 1), y: Number(p.y) || 0 },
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
          styleId: 'txt_standard',
        },
      ];
    }

    case 'MTEXT': {
      const p = e.insertionPoint || { x: 0, y: 0 };
      const txt = cleanAutoCadText(String(e.text ?? ''));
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
      return [
        {
          ...base,
          id: createId('mtxt'),
          type: 'mtext',
          position: { x: Number(p.x) || 0, y: Number(p.y) || 0 },
          height: Math.max(0.01, textHeight),
          width: Number.isFinite(rectW) && rectW > 0 ? rectW : 0,
          text: txt,
          rotation: rot,
          align,
          verticalAlign,
          ...(styleWf && Math.abs(styleWf - 1) > 0.02 ? { widthFactor: styleWf } : {}),
          ...(backgroundMask ? { backgroundMask: true } : {}),
          ...(bgColorHex ? { backgroundFillColor: bgColorHex } : {}),
          styleId: 'txt_standard',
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
        x: Number(p.x) || 0,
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
      return [
        {
          ...base,
          id: createId('dim'),
          type: 'dimension',
          subtype,
          linearAxis,
          p1: { x: Number(safeP1.x) || 0, y: Number(safeP1.y) || 0 },
          p2: { x: Number(safeP2.x) || 0, y: Number(safeP2.y) || 0 },
          p3:
            subtype === 'angular' && p3Raw
              ? { x: Number(p3Raw.x) || 0, y: Number(p3Raw.y) || 0 }
              : undefined,
          ordinateAxis: dimType === 6 ? ((rawFlag & 64) === 64 ? 'X' : 'Y') : undefined,
          textPos: { x: Number(textRaw.x) || 0, y: Number(textRaw.y) || 0 },
          overrideText:
            e.text === ' '
              ? ' '
              : typeof e.text === 'string' && e.text !== '<>' && e.text.trim() !== ''
                ? cleanAutoCadText(e.text)
                : undefined,
          styleId: 'dim_iso25',
        },
      ];
    }

    case 'HATCH': {
      const paths = Array.isArray(e.boundaryPaths) ? e.boundaryPaths : [];
      const loops: Point2D[][] = [];
      for (const path of paths) {
        let pts: Point2D[] = [];
        if (Array.isArray(path.vertices) && path.vertices.length >= 3) {
          pts = tessellateBulgePolyline(
            path.vertices.map((v: { x?: number; y?: number; bulge?: number }) => ({
              x: Number(v.x) || 0,
              y: Number(v.y) || 0,
              bulge: Number(v.bulge) || 0,
            })),
            true
          );
        } else if (Array.isArray(path.edges) && path.edges.length > 0) {
          for (const edge of path.edges) {
            if (edge.start && edge.end) {
              if (pts.length === 0) {
                pts.push({ x: Number(edge.start.x) || 0, y: Number(edge.start.y) || 0 });
              }
              pts.push({ x: Number(edge.end.x) || 0, y: Number(edge.end.y) || 0 });
            } else if (edge.start) {
              pts.push({ x: Number(edge.start.x) || 0, y: Number(edge.start.y) || 0 });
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
              for (let i = 0; i <= steps; i++) {
                const a = sa + ((ea - sa) * i) / steps;
                pts.push({
                  x: (Number(edge.center.x) || 0) + edge.radius * Math.cos(a),
                  y: (Number(edge.center.y) || 0) + edge.radius * Math.sin(a),
                });
              }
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
              for (let i = 0; i <= steps; i++) {
                const t = sa + ((ea - sa) * i) / steps;
                const lx = rx * Math.cos(t);
                const ly = ry * Math.sin(t);
                pts.push({
                  x: (Number(edge.center.x) || 0) + lx * Math.cos(rot) - ly * Math.sin(rot),
                  y: (Number(edge.center.y) || 0) + lx * Math.sin(rot) + ly * Math.cos(rot),
                });
              }
            } else if (Array.isArray(edge.controlPoints) && edge.controlPoints.length >= 2) {
              for (const cp of edge.controlPoints) {
                pts.push({ x: Number(cp.x) || 0, y: Number(cp.y) || 0 });
              }
            }
          }
        }
        if (pts.length >= 3) loops.push(pts);
      }
      if (loops.length === 0) return [];
      const patName = String(e.patternName || '').toUpperCase();
      const pattern =
        e.solidFill === 1 || patName === 'SOLID'
          ? ('SOLID' as const)
          : patName.includes('BRICK') || patName.includes('B816') || patName.includes('STD')
            ? ('BRICK' as const)
            : patName.includes('DOT') || patName.includes('CONC') || patName.includes('SAND')
              ? ('DOTS' as const)
              : patName.includes('NET') || patName.includes('GRID') || patName.includes('SQU')
                ? ('GRID' as const)
                : patName.includes('CROSS') || patName.includes('37')
                  ? ('CROSS' as const)
                  : patName.includes('32')
                    ? ('ANSI32' as const)
                    : ('ANSI31' as const);
      const defLineAngle =
        Array.isArray(e.definitionLines) && e.definitionLines[0] && Number.isFinite(Number(e.definitionLines[0].angle))
          ? radToDeg(Number(e.definitionLines[0].angle))
          : 45;
      return [
        {
          ...base,
          id: createId('hatch'),
          type: 'hatch',
          boundary: loops[0],
          ...(loops.length > 1 ? { holes: loops.slice(1) } : {}),
          pattern,
          scale: Math.max(0.05, Number(e.patternScale) || 100),
          angle: Number.isFinite(Number(e.patternAngle)) ? Number(e.patternAngle) : defLineAngle,
        },
      ];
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
            x: Number(v.x) || 0,
            y: Number(v.y) || 0,
          }))
        : [];
      if (verts.length < 2) return [];
      return [
        {
          ...base,
          id: createId('lead'),
          type: 'leader',
          points: verts,
          text: '',
          textHeight: Math.max(0.01, Number(e.textHeight) || ctx.defaultTextHeight),
          isMulti: false,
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
      for (const ln of leaderLineObjs) {
        const rawPts = Array.isArray(ln?.points) ? ln.points : Array.isArray(ln?.vertices) ? ln.vertices : [];
        const pts: Point2D[] = rawPts.map((p: { x?: number; y?: number }) => ({
          x: Number(p.x) || 0,
          y: Number(p.y) || 0,
        }));
        if (pts.length >= 2) {
          out.push({
            ...base,
            id: createId('mlead'),
            type: 'leader',
            points: pts,
            text: out.length === 0 ? txt : '',
            textHeight: th,
            isMulti: true,
          });
        }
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
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      const toWorld = (lx: number, ly: number): Point2D => ({
        x: ox + lx * cos - ly * sin,
        y: oy + lx * sin + ly * cos,
      });

      const out: CadEntity[] = [];
      const totalW = colWidths.slice(0, cols).reduce((s, w) => s + w, 0);
      const totalH = rowHeights.slice(0, rows).reduce((s, h) => s + h, 0);

      let yAcc = 0;
      for (let r = 0; r <= rows; r++) {
        out.push({
          ...base,
          id: createId('tbl_h'),
          type: 'line',
          p1: toWorld(0, -yAcc),
          p2: toWorld(totalW, -yAcc),
        });
        if (r < rows) yAcc += rowHeights[r] ?? 100;
      }

      let xAcc = 0;
      for (let c = 0; c <= cols; c++) {
        out.push({
          ...base,
          id: createId('tbl_v'),
          type: 'line',
          p1: toWorld(xAcc, 0),
          p2: toWorld(xAcc, -totalH),
        });
        if (c < cols) xAcc += colWidths[c] ?? 300;
      }

      if (Array.isArray(e.cells)) {
        let cellIdx = 0;
        let cy = 0;
        for (let r = 0; r < rows; r++) {
          const rh = rowHeights[r] ?? 100;
          let cx = 0;
          for (let c = 0; c < cols; c++) {
            const cw = colWidths[c] ?? 300;
            const cell = e.cells[cellIdx++];
            const textStr = cell?.text ? cleanAutoCadText(String(cell.text)) : '';
            if (textStr) {
              const th = Math.max(1, Number(cell.textHeight) || rh * 0.45);
              out.push({
                ...base,
                id: createId('tbl_t'),
                type: 'text',
                position: toWorld(cx + cw * 0.1, -(cy + rh * 0.65)),
                height: th,
                text: textStr,
                rotation: radToDeg(ang),
                align: 'left',
                styleId: 'txt_standard',
              });
            }
            cx += cw;
          }
          cy += rh;
        }
      }
      return out;
    }

    case 'IMAGE':
    case 'WIPEOUT': {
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
      return [
        {
          ...base,
          id: createId('frame'),
          type: 'polyline',
          points: [p1, p2, p3, p4],
          closed: true,
        },
      ];
    }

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

  let importedLayers = 0;
  for (const l of db.tables?.LAYER?.entries || []) {
    if (!l?.name) continue;
    const target = ensureLayer(l.name);
    const stdFlag = Number((l as { standardFlag?: number }).standardFlag || 0);
    target.color = resolveLayerColor(l);
    target.visible = !l.off && (l.colorIndex ?? 7) >= 0;
    target.frozen = Boolean(l.frozen) || (stdFlag & 1) !== 0;
    target.locked = Boolean(l.locked) || (stdFlag & 4) !== 0;
    target.linetype = normalizeLinetype(l.lineType);
    const mappedLw = mapDwgLineweight((l as { lineweight?: number; lineWeight?: number }).lineweight ?? (l as { lineWeight?: number }).lineWeight);
    target.lineweight = mappedLw > 0 ? mappedLw : 0.25;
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
  for (const st of db.tables?.STYLE?.entries || []) {
    if (!st?.name) continue;
    const key = st.name.toUpperCase();
    const fh = Number((st as { fixedTextHeight?: number }).fixedTextHeight);
    const lh = Number((st as { lastHeight?: number }).lastHeight);
    const wf = Number((st as { widthFactor?: number }).widthFactor);
    if (Number.isFinite(fh) && fh > 0) {
      styleHeights.set(key, fh);
    } else if (Number.isFinite(lh) && lh > 0) {
      styleHeights.set(key, lh);
    }
    if (Number.isFinite(wf) && wf > 0.1 && wf <= 10) {
      styleWidthFactors.set(key, wf);
    }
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

  const hdrDimScaleRaw = Number((db.header as { DIMSCALE?: number } | undefined)?.DIMSCALE);
  const tblDimScaleRaw = Number(matchedDimStyle?.DIMSCALE);
  const dimScale =
    Number.isFinite(hdrDimScaleRaw) && hdrDimScaleRaw > 0
      ? hdrDimScaleRaw
      : Number.isFinite(tblDimScaleRaw) && tblDimScaleRaw > 0
        ? tblDimScaleRaw
        : 1;
  const hdrDimTxt = Number((db.header as { DIMTXT?: number } | undefined)?.DIMTXT);
  const tblDimTxt = Number(matchedDimStyle?.DIMTXT);
  const rawDimTxt =
    Number.isFinite(hdrDimTxt) && hdrDimTxt > 0
      ? hdrDimTxt
      : Number.isFinite(tblDimTxt) && tblDimTxt > 0
        ? tblDimTxt
        : NaN;
  const hdrDimAsz = Number((db.header as { DIMASZ?: number } | undefined)?.DIMASZ);
  const tblDimAsz = Number(matchedDimStyle?.DIMASZ);
  const rawDimAsz =
    Number.isFinite(hdrDimAsz) && hdrDimAsz > 0
      ? hdrDimAsz
      : Number.isFinite(tblDimAsz) && tblDimAsz > 0
        ? tblDimAsz
        : NaN;
  if (doc.dimStyles[0]) {
    const dimTxt = Number.isFinite(rawDimTxt) ? rawDimTxt * dimScale : defaultTextHeight;
    const dimAsz = Number.isFinite(rawDimAsz) ? rawDimAsz * dimScale : dimTxt * 0.7;
    doc.dimStyles[0].textHeight = Math.max(0.01, dimTxt);
    doc.dimStyles[0].arrowSize = Math.max(0.01, dimAsz);
    doc.dimStyles[0].extLineOffset = Math.max(0.01, dimTxt * 0.35);
    doc.dimStyles[0].extLineExtend = Math.max(0.01, dimTxt * 0.55);
    doc.dimStyles[0].dimLineGap = Math.max(0.01, dimTxt * 0.35);
    doc.dimStyles[0].color = '';
  }

  const isSpaceBlockName = (name: string) =>
    /^\*(model_space|paper_space\d*)$/i.test(name.trim());

  const blockEntries = db.tables?.BLOCK_RECORD?.entries || [];
  const populatedBlockNames = new Set<string>();
  const ctx: DwgMappingContext = {
    defaultTextHeight,
    styleHeights,
    styleWidthFactors,
    populatedBlockNames,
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
    if (paperEntities.length > 0 && doc.layouts[1]) {
      const psEnts: CadEntity[] = [];
      for (const ent of paperEntities) {
        const mapped = mapSingleDwgEntity(ent, ensureLayer, skippedTypes, ctx);
        for (let k = 0; k < mapped.length; k++) psEnts.push(mapped[k]);
      }
      doc.layouts[1].paperEntities = psEnts;
    }
  } else if (paperEntities.length > 0) {
    // Fallback: if Model Space is empty and the DWG stores its drawing in Paper Space, display it cleanly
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

export async function importFromDwg(
  bytes: ArrayBuffer | Uint8Array,
  filename = 'Imported.dwg'
): Promise<DxfConversionReport & { dwgVersion?: string }> {
  const libredwg = await getLibreDwg();
  const buf = toArrayBuffer(bytes);
  const dwgPtr = libredwg.dwg_read_data(buf, Dwg_File_Type.DWG);

  if (dwgPtr) {
    try {
      const version = libredwg.dwg_get_version_type(dwgPtr);
      const { database, stats } = libredwg.convertEx(dwgPtr);
      const report = mapDwgDatabaseToDocument(database, filename, String(version));
      if (stats.unknownEntityCount > 0) {
        report.warnings.push(`${stats.unknownEntityCount} unknown DWG entity object(s) omitted.`);
      }
      if (report.importedEntities > 0) {
        return report;
      }
      // If direct convertEx yielded 0 entities, attempt DWG->DXF recovery before returning empty
      try {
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
        // Return original report cleanly
      }
      return report;
    } finally {
      libredwg.dwg_free(dwgPtr);
    }
  }

  // Fallback: attempt direct DWG->DXF translation if dwg_read_data pointer returned null
  try {
    const dxfBytes = libredwg.dwg_write_dxf(buf);
    if (dxfBytes && dxfBytes.length > 0) {
      const dxfText = new TextDecoder('utf-8').decode(dxfBytes);
      const dxfReport = importFromDxf(dxfText, filename);
      if (dxfReport.importedEntities > 0) {
        return {
          ...dxfReport,
          dwgVersion: 'DWG',
          warnings: [...dxfReport.warnings, 'Recovered DWG via DXF fallback.'],
        };
      }
    }
  } catch {
    // Fall through to explicit error
  }

  throw new Error(
    'Unable to parse binary .DWG file (corrupted or unsupported DWG revision).'
  );
}

export async function importDxfViaLibreDwg(
  content: string | ArrayBuffer | Uint8Array,
  filename = 'Imported.dxf'
): Promise<DxfConversionReport & { dwgVersion?: string }> {
  const libredwg = await getLibreDwg();
  const payload = typeof content === 'string' ? content : toArrayBuffer(content);
  const dwgPtr = libredwg.dwg_read_data(payload, Dwg_File_Type.DXF);
  if (!dwgPtr) {
    throw new Error('LibreDWG could not parse this DXF file.');
  }
  try {
    const version = libredwg.dwg_get_version_type(dwgPtr);
    const { database } = libredwg.convertEx(dwgPtr);
    return mapDwgDatabaseToDocument(database, filename, String(version));
  } finally {
    libredwg.dwg_free(dwgPtr);
  }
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
