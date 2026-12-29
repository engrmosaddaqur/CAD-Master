import {
  formatDimensionText,
  getDimensionGeometry,
  getDocumentBBox,
  getEntitySegments,
  getSplinePoints,
  polarPoint,
  radToDeg,
  resolveEffectiveDimStyle,
} from './math';
import {
  generateHatchWorldSegments,
  getTableGridAndTextGeometry,
  tessellatePolylinePoints,
} from './drawingTools';
import { resolveGradientStops } from './hatchPatterns';
import { buildTagShapePolygon, computeLeaderLayout } from './leaderGeometry';
import { buildArrowheadPrimitives } from './arrowheads';
import { hexToNearestAci } from './aciPalette';
import { loadGlobalPlotStyleLibrary, parseMTextRichLines, resolvePlotStylePen } from './dwgNativeSupport';
import { getShxFont, layoutShxGlyphRuns } from './shxFont';
import type {
  CadEntity,
  ComplexLinetypeElement,
  DimensionArrowStyle,
  DimensionStyle,
  DrawingDocument,
  Layer,
  PageSetup,
  PaperSizeName,
  PlotStylePenMap,
  Point2D,
} from './types';

export const PAPER_DIMENSIONS_MM: Record<PaperSizeName, { width: number; height: number }> = {
  A4: { width: 210, height: 297 },
  A3: { width: 297, height: 420 },
  A2: { width: 420, height: 594 },
  A1: { width: 594, height: 841 },
  A0: { width: 841, height: 1189 },
  Letter: { width: 215.9, height: 279.4 },
  Tabloid: { width: 279.4, height: 431.8 },
  ArchC: { width: 457.2, height: 609.6 },
  ArchD: { width: 609.6, height: 914.4 },
  ArchE: { width: 914.4, height: 1219.2 },
};

export const PAPER_SIZE_OPTIONS: Array<{
  id: PaperSizeName;
  label: string;
  widthMm: number;
  heightMm: number;
}> = [
  { id: 'A4', label: 'ISO A4 (210.00 × 297.00 MM)', widthMm: 210, heightMm: 297 },
  { id: 'A3', label: 'ISO A3 (297.00 × 420.00 MM)', widthMm: 297, heightMm: 420 },
  { id: 'A2', label: 'ISO A2 (420.00 × 594.00 MM)', widthMm: 420, heightMm: 594 },
  { id: 'A1', label: 'ISO A1 (594.00 × 841.00 MM)', widthMm: 594, heightMm: 841 },
  { id: 'A0', label: 'ISO A0 (841.00 × 1189.00 MM)', widthMm: 841, heightMm: 1189 },
  { id: 'Letter', label: 'ANSI A Letter (215.90 × 279.40 MM)', widthMm: 215.9, heightMm: 279.4 },
  { id: 'Tabloid', label: 'ANSI B Tabloid (279.40 × 431.80 MM)', widthMm: 279.4, heightMm: 431.8 },
  { id: 'ArchC', label: 'ARCH C (457.20 × 609.60 MM)', widthMm: 457.2, heightMm: 609.6 },
  { id: 'ArchD', label: 'ARCH D (609.60 × 914.40 MM)', widthMm: 609.6, heightMm: 914.4 },
  { id: 'ArchE', label: 'ARCH E (914.40 × 1219.20 MM)', widthMm: 914.4, heightMm: 1219.2 },
];

export interface PlotterConfigInfo {
  id: NonNullable<PageSetup['plotterId']>;
  name: string;
  plotter: string;
  where: string;
  description: string;
  supportsPlotToFile: boolean;
}

export const PLOTTER_CONFIGS: PlotterConfigInfo[] = [
  {
    id: 'pdf_vector',
    name: 'CAD MASTER Vector PDF (.pdf)',
    plotter: 'Vector PDF 1.4 Engine - Built-in',
    where: 'Local File / PDF Document',
    description: 'High-precision vector PDF plotter with layers, lineweights, transparency, and hatches.',
    supportsPlotToFile: true,
  },
  {
    id: 'browser_print',
    name: 'System Printer (Universal Print)',
    plotter: 'OS Print Spooler / Physical Printer',
    where: 'System Print Dialog',
    description: 'Sends high-DPI rendered engineering sheets directly to your local or network printer.',
    supportsPlotToFile: false,
  },
  {
    id: 'png_raster',
    name: 'High-Res PNG Plotter (.png)',
    plotter: '300 DPI Raster Image Plotter',
    where: 'Local File / Image Output',
    description: 'Produces crisp anti-aliased raster sheets calibrated to paper size and plot style.',
    supportsPlotToFile: true,
  },
  {
    id: 'svg_vector',
    name: 'Vector SVG Plotter (.svg)',
    plotter: 'Scalable Vector Graphics 1.1',
    where: 'Local File / SVG Document',
    description: 'Exports crisp infinitely scalable vector drawings with preserved layer colors.',
    supportsPlotToFile: true,
  },
  {
    id: 'none',
    name: 'None',
    plotter: 'None',
    where: 'Not applicable',
    description: 'The layout will not be plotted unless a plotter configuration name is selected.',
    supportsPlotToFile: false,
  },
];

export const PLOT_STYLE_TABLE_OPTIONS: Array<{
  id: NonNullable<PageSetup['plotStyleTable']>;
  label: string;
}> = [
  { id: 'none', label: 'None' },
  { id: 'acad', label: 'acad.ctb (Color Plot)' },
  { id: 'monochrome', label: 'monochrome.ctb (Black & White)' },
  { id: 'grayscale', label: 'grayscale.ctb (Grayscale)' },
  { id: 'screening50', label: 'Screening 50%.ctb' },
];

export const PLOT_SCALE_PRESETS: Array<{ label: string; mmPerUnit: number }> = [
  { label: '1:1', mmPerUnit: 1 },
  { label: '1:2', mmPerUnit: 0.5 },
  { label: '1:5', mmPerUnit: 0.2 },
  { label: '1:10', mmPerUnit: 0.1 },
  { label: '1:20', mmPerUnit: 0.05 },
  { label: '1:25', mmPerUnit: 0.04 },
  { label: '1:50', mmPerUnit: 0.02 },
  { label: '1:100', mmPerUnit: 0.01 },
  { label: '1:200', mmPerUnit: 0.005 },
  { label: '1:500', mmPerUnit: 0.002 },
  { label: '1:1000', mmPerUnit: 0.001 },
  { label: '2:1', mmPerUnit: 2 },
];

const MM_TO_PT = 72 / 25.4;

function hexToRgbNorm(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return [0, 0, 0];
  const r = parseInt(m[1].slice(0, 2), 16) / 255;
  const g = parseInt(m[1].slice(2, 4), 16) / 255;
  const b = parseInt(m[1].slice(4, 6), 16) / 255;
  return [r, g, b];
}

function escapePdfText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function resolvePlotStyleColor(
  rawRgb: [number, number, number],
  setup: PageSetup,
  hexColor?: string,
  customPens?: PlotStylePenMap
): [number, number, number] {
  if (setup.plotWithStyles !== false && customPens && hexColor) {
    const aci = hexToNearestAci(hexColor);
    const pen = resolvePlotStylePen(customPens, aci, hexColor);
    if (pen) {
      let out = pen.color ? hexToRgbNorm(pen.color) : rawRgb;
      if (typeof pen.screening === 'number' && pen.screening >= 0 && pen.screening < 100) {
        const s = pen.screening / 100;
        out = [1 - (1 - out[0]) * s, 1 - (1 - out[1]) * s, 1 - (1 - out[2]) * s];
      }
      return out;
    }
  }
  const effectiveTable =
    setup.plotWithStyles === false
      ? 'none'
      : setup.plotStyleTable || (setup.colorMode === 'monochrome' ? 'monochrome' : 'acad');
  if (effectiveTable === 'monochrome' || (setup.colorMode === 'monochrome' && !setup.plotStyleTable)) {
    return [0, 0, 0];
  }
  if (effectiveTable === 'grayscale') {
    const lum = Math.min(0.62, 0.299 * rawRgb[0] + 0.587 * rawRgb[1] + 0.114 * rawRgb[2]);
    return [lum, lum, lum];
  }
  if (effectiveTable === 'screening50') {
    return [0.5 + rawRgb[0] * 0.45, 0.5 + rawRgb[1] * 0.45, 0.5 + rawRgb[2] * 0.45];
  }
  return rawRgb;
}

function resolveEntityColor(
  ent: CadEntity,
  layerMap: Map<string, Layer>,
  setup: PageSetup,
  customPens?: PlotStylePenMap
): [number, number, number] {
  const hex = ent.color === 'BYLAYER' ? layerMap.get(ent.layerId)?.color || '#000000' : ent.color;
  // White entities in dark Model Space plot as dark ink on white PDF paper
  const base: [number, number, number] =
    hex.toLowerCase() === '#ffffff' || hex.toLowerCase() === '#f8fafc'
      ? [0.05, 0.05, 0.05]
      : (() => {
          const [r, g, b] = hexToRgbNorm(hex);
          return [r * 0.85, g * 0.85, b * 0.85];
        })();
  return resolvePlotStyleColor(base, setup, hex, customPens);
}

function resolveEntityAlpha(
  ent: CadEntity,
  layerMap: Map<string, Layer>,
  plotTransparency = true
): number {
  if (!plotTransparency) return 1;
  const layerTrans = layerMap.get(ent.layerId)?.transparency ?? 0;
  const effectiveTrans = ent.transparency > 0 ? ent.transparency : layerTrans;
  const clamped = Math.max(0, Math.min(90, effectiveTrans));
  return Math.max(0.1, Number((1 - clamped / 100).toFixed(2)));
}

function buildPdfPageContent(
  doc: DrawingDocument,
  activeLayout: DrawingDocument['layouts'][number] | undefined,
  setup: PageSetup,
  usedAlphaStates: Map<string, number>
): { contentStream: string; pageWpt: number; pageHpt: number } {
  const basePaper = PAPER_DIMENSIONS_MM[setup.paperSize] || PAPER_DIMENSIONS_MM.A3;
  const pageWmm = setup.orientation === 'landscape' ? basePaper.height : basePaper.width;
  const pageHmm = setup.orientation === 'landscape' ? basePaper.width : basePaper.height;
  const pageWpt = pageWmm * MM_TO_PT;
  const pageHpt = pageHmm * MM_TO_PT;

  const offsetXmm = setup.centerPlot ? 0 : (setup.offsetX ?? 0);
  const offsetYmm = setup.centerPlot ? 0 : (setup.offsetY ?? 0);
  const offsetXpt = offsetXmm * MM_TO_PT;
  const offsetYpt = offsetYmm * MM_TO_PT;

  const margins = setup.margins ?? activeLayout?.pageSetup?.margins ?? { left: 20, top: 10, right: 10, bottom: 10 };
  const marginLeftMm = margins.left;
  const marginRightMm = margins.right;
  const marginTopMm = margins.top;
  const marginBottomMm = margins.bottom;
  const titleBlockH = 22;
  const drawLeftPt = marginLeftMm * MM_TO_PT;
  const drawBottomPt = (marginBottomMm + titleBlockH + 4) * MM_TO_PT;
  const drawRightPt = (pageWmm - marginRightMm) * MM_TO_PT;
  const drawTopPt = (pageHmm - marginTopMm) * MM_TO_PT;
  const availW = drawRightPt - drawLeftPt;
  const availH = drawTopPt - drawBottomPt;

  const layerMap = new Map<string, Layer>();
  for (const l of doc.layers) layerMap.set(l.id, l);
  const dimStyleMap = new Map<string, DimensionStyle>();
  for (const s of doc.dimStyles) dimStyleMap.set(s.id, s);
  const plotStyleKey = setup.plotStyleFile || activeLayout?.pageSetup?.plotStyleFile;
  const globalPlotLib =
    setup.plotWithStyles !== false && plotStyleKey ? loadGlobalPlotStyleLibrary() : undefined;
  const customPens =
    setup.plotWithStyles !== false && plotStyleKey
      ? doc.customPlotStyles?.[plotStyleKey] ||
        doc.customPlotStyles?.[plotStyleKey.toLowerCase()] ||
        globalPlotLib?.[plotStyleKey] ||
        Object.entries(globalPlotLib || {}).find(
          ([k]) => k.toLowerCase() === plotStyleKey.toLowerCase()
        )?.[1]
      : undefined;

  const visibleEntities = doc.entities.filter((e) => {
    if (e.isMarkup && doc.settings.showMarkups === false) return false;
    const l = layerMap.get(e.layerId);
    return !l || (l.visible && !l.frozen && l.plot !== false);
  });

  const ops: string[] = [];

  if (setup.plotUpsideDown) {
    ops.push(`q -1 0 0 -1 ${pageWpt.toFixed(2)} ${pageHpt.toFixed(2)} cm`);
  }

  const ensureAlphaState = (alpha: number): string => {
    const pct = Math.max(10, Math.min(100, Math.round(alpha * 100)));
    const key = `GS${String(pct).padStart(3, '0')}`;
    if (!usedAlphaStates.has(key)) {
      usedAlphaStates.set(key, pct / 100);
    }
    return key;
  };
  ensureAlphaState(1);

  const lwScaleFactor =
    setup.scaleLineweights && setup.scaleMode === 'custom' && setup.customScale > 0
      ? Math.max(0.35, Math.min(2.5, setup.customScale / 0.02))
      : 1;
  const plotTrans = setup.plotTransparency !== false;
  const isMono =
    setup.colorMode === 'monochrome' ||
    (setup.plotWithStyles !== false && setup.plotStyleTable === 'monochrome');

  const emitPdfEntities = (
    entities: CadEntity[],
    toPdf: (p: Point2D) => [number, number],
    scalePtPerUnit: number
  ) => {
    const drawSegment = (a: Point2D, b: Point2D) => {
      const [x1, y1] = toPdf(a);
      const [x2, y2] = toPdf(b);
      ops.push(`${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
    };

    const tracePolygonPath = (pts: Point2D[]) => {
      if (pts.length < 3) return;
      const [x0, y0] = toPdf(pts[0]);
      ops.push(`${x0.toFixed(2)} ${y0.toFixed(2)} m`);
      for (let i = 1; i < pts.length; i++) {
        const [xi, yi] = toPdf(pts[i]);
        ops.push(`${xi.toFixed(2)} ${yi.toFixed(2)} l`);
      }
      ops.push('h');
    };

    const emitComplexLinetypePdf = (
      pts: Point2D[],
      elements: ComplexLinetypeElement[] | undefined,
      closed: boolean
    ) => {
      if (!elements || elements.length === 0 || pts.length < 2) return;
      const glyphs = elements.filter((el) => Boolean(el.text || el.shapeGlyph));
      if (glyphs.length === 0) return;
      const loopPts = closed ? [...pts, pts[0]] : pts;
      const cyclePt = Math.max(18, glyphs.length * 24);
      let accPt = 0;
      let nextGlyphPt = cyclePt * 0.5;
      let glyphIdx = 0;
      for (let i = 0; i < loopPts.length - 1; i++) {
        const [x1, y1] = toPdf(loopPts[i]);
        const [x2, y2] = toPdf(loopPts[i + 1]);
        const segLen = Math.hypot(x2 - x1, y2 - y1);
        if (segLen < 1) continue;
        const ux = (x2 - x1) / segLen;
        const uy = (y2 - y1) / segLen;
        let angle = Math.atan2(uy, ux);
        if (angle > Math.PI / 2 || angle < -Math.PI / 2) angle += Math.PI;
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        while (accPt + segLen >= nextGlyphPt) {
          const t = (nextGlyphPt - accPt) / segLen;
          const gx = x1 + (x2 - x1) * t;
          const gy = y1 + (y2 - y1) * t;
          const el = glyphs[glyphIdx % glyphs.length];
          const label = el.text || el.shapeGlyph || '';
          if (label) {
            const fPt = Math.max(4.5, Math.min(10, (el.scale || 1) * 5.5));
            const approxW = label.length * fPt * 0.55;
            ops.push(
              `q 1 1 1 rg ${(gx - approxW * 0.55 * c).toFixed(2)} ${(gy - approxW * 0.55 * s).toFixed(2)} m ${(gx + approxW * 0.55 * c).toFixed(2)} ${(gy + approxW * 0.55 * s).toFixed(2)} l ${fPt.toFixed(1)} w 1 1 1 RG S Q`
            );
            ops.push(
              `BT /F1 ${fPt.toFixed(2)} Tf ${c.toFixed(4)} ${s.toFixed(4)} ${(-s).toFixed(4)} ${c.toFixed(4)} ${(gx - approxW * 0.5 * c + fPt * 0.34 * s).toFixed(2)} ${(gy - approxW * 0.5 * s - fPt * 0.34 * c).toFixed(2)} Tm (${escapePdfText(label)}) Tj ET`
            );
          }
          glyphIdx++;
          nextGlyphPt += cyclePt;
        }
        accPt += segLen;
      }
    };

    const renderEntity = (ent: CadEntity) => {
      const entityHex = ent.color === 'BYLAYER' ? layerMap.get(ent.layerId)?.color || '#000000' : ent.color;
      const entityAci = hexToNearestAci(entityHex);
      const penRule = customPens ? resolvePlotStylePen(customPens, entityAci, entityHex) : null;
      const [r, g, b] = resolveEntityColor(ent, layerMap, setup, customPens);
      const baseAlpha = resolveEntityAlpha(ent, layerMap, plotTrans);
      const alpha =
        plotTrans && typeof penRule?.transparency === 'number'
          ? Math.max(0.1, Number((1 - Math.max(0, Math.min(90, penRule.transparency)) / 100).toFixed(2)))
          : baseAlpha;
      const gsKey = ensureAlphaState(alpha);
      const lwMm =
        typeof penRule?.lineweight === 'number' && penRule.lineweight > 0
          ? penRule.lineweight
          : ent.lineweight > 0
            ? ent.lineweight
            : layerMap.get(ent.layerId)?.lineweight ?? 0.25;
      const lwPt = setup.useLineweights ? Math.max(0.35, lwMm * lwScaleFactor * MM_TO_PT * 0.9) : 0.6;
      ops.push(`/${gsKey} gs ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg ${lwPt.toFixed(2)} w`);

      const lt = ent.linetype === 'BYLAYER' ? layerMap.get(ent.layerId)?.linetype || 'Continuous' : ent.linetype;
      if (lt === 'Dashed' || lt === 'Hidden') ops.push('[5 3] 0 d');
      else if (lt === 'Center' || lt === 'DashDot') ops.push('[8 2 2 2] 0 d');
      else if (lt === 'Phantom') ops.push('[10 2 2 2 2 2] 0 d');
      else ops.push('[] 0 d');

      if (ent.type === 'polyline') {
        const pts = ent.bulges?.some((bv) => Math.abs(bv) > 1e-6)
          ? tessellatePolylinePoints(ent.points, ent.bulges, ent.closed, 8)
          : ent.points;
        if (pts.length >= 2) {
          if (ent.closed && ent.wipeout && pts.length >= 3) {
            ops.push('q 1.000 1.000 1.000 rg /GS100 gs');
            tracePolygonPath(pts);
            ops.push('f Q');
            ops.push(`/${gsKey} gs ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG`);
          } else if (ent.closed && ent.filled && pts.length >= 3) {
            tracePolygonPath(pts);
            ops.push('B');
            return;
          }
          const [x0, y0] = toPdf(pts[0]);
          ops.push(`${x0.toFixed(2)} ${y0.toFixed(2)} m`);
          for (let i = 1; i < pts.length; i++) {
            const [xi, yi] = toPdf(pts[i]);
            ops.push(`${xi.toFixed(2)} ${yi.toFixed(2)} l`);
          }
          ops.push(ent.closed ? 'h S' : 'S');
          if (doc.complexLinetypes) {
            const rawLt = (ent.rawLinetype || (ent.linetype === 'BYLAYER' || ent.linetype === 'BYBLOCK' ? layerMap.get(ent.layerId)?.rawLinetype : undefined) || lt || '').toUpperCase();
            if (rawLt && doc.complexLinetypes[rawLt]) {
              emitComplexLinetypePdf(pts, doc.complexLinetypes[rawLt], Boolean(ent.closed));
            }
          }
        }
        return;
      }

      if (ent.type === 'table') {
        const geom = getTableGridAndTextGeometry(ent);
        for (const cp of geom.cellPolys) {
          if (cp.fill && cp.corners.length >= 3) {
            const [fr, fg, fb] = isMono ? [0.9, 0.9, 0.9] : hexToRgbNorm(cp.fill);
            ops.push(`q ${fr.toFixed(3)} ${fg.toFixed(3)} ${fb.toFixed(3)} rg /GS030 gs`);
            tracePolygonPath(cp.corners);
            ops.push('f Q');
          }
        }
        ops.push(`/${gsKey} gs ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg`);
        for (const [a, bPt] of geom.lines) drawSegment(a, bPt);
        const rad = ((ent.rotation || 0) * Math.PI) / 180;
        const cRot = Math.cos(rad);
        const sRot = Math.sin(rad);
        for (const cell of geom.cellTexts) {
          const fontPt = Math.max(5, Math.min(20, cell.height * scalePtPerUnit));
          const [cx, cy] = toPdf(cell.center);
          const approxW = cell.text.length * fontPt * 0.56;
          const ox = -approxW / 2;
          const oy = -fontPt * 0.34;
          const tx = cx + ox * cRot - oy * sRot;
          const ty = cy + ox * sRot + oy * cRot;
          ops.push(
            `BT /F1 ${fontPt.toFixed(2)} Tf ${cRot.toFixed(4)} ${sRot.toFixed(4)} ${(-sRot).toFixed(4)} ${cRot.toFixed(4)} ${tx.toFixed(2)} ${ty.toFixed(2)} Tm (${escapePdfText(cell.text)}) Tj ET`
          );
        }
        return;
      }

      if (ent.type === 'leader') {
        const layout = computeLeaderLayout(ent, doc);
        const [lr, lg, lb] = isMono
          ? [0, 0, 0]
          : layout.leaderColor
            ? resolvePlotStyleColor(hexToRgbNorm(layout.leaderColor), setup, layout.leaderColor, customPens)
            : [r, g, b];
        const [tr, tg, tb] = isMono
          ? [0, 0, 0]
          : layout.textColor
            ? resolvePlotStyleColor(hexToRgbNorm(layout.textColor), setup, layout.textColor, customPens)
            : [r, g, b];
        const pushPdfArrowhead = (
          fromWorld: Point2D,
          tipWorld: Point2D,
          sizePt: number,
          aStyle: DimensionArrowStyle,
          fgRgb: [number, number, number],
          bgRgb: [number, number, number] = [1, 1, 1]
        ) => {
          if (aStyle === 'none' || sizePt <= 0.2) return;
          const [fx, fy] = toPdf(fromWorld);
          const [tx, ty] = toPdf(tipWorld);
          const prims = buildArrowheadPrimitives({ x: fx, y: fy }, { x: tx, y: ty }, sizePt, aStyle);
          const [fr, fg, fb] = fgRgb;
          const [br, bgc, bb] = bgRgb;
          for (const pr of prims) {
            if (pr.kind === 'polygon' && pr.points.length >= 2) {
              const pathOps = pr.points
                .map((p, idx) => `${p.x.toFixed(2)} ${p.y.toFixed(2)} ${idx === 0 ? 'm' : 'l'}`)
                .join(' ') + ' h';
              if (pr.fill !== 'none') {
                const [rf, gf, bf] = pr.fill === 'background' ? [br, bgc, bb] : [fr, fg, fb];
                ops.push(`q ${rf.toFixed(3)} ${gf.toFixed(3)} ${bf.toFixed(3)} rg ${pathOps} f Q`);
              }
              if (pr.stroke) {
                ops.push(`${fr.toFixed(3)} ${fg.toFixed(3)} ${fb.toFixed(3)} RG ${pathOps} S`);
              }
            } else if (pr.kind === 'polyline' && pr.points.length >= 2) {
              const pathOps = pr.points
                .map((p, idx) => `${p.x.toFixed(2)} ${p.y.toFixed(2)} ${idx === 0 ? 'm' : 'l'}`)
                .join(' ');
              ops.push(`${fr.toFixed(3)} ${fg.toFixed(3)} ${fb.toFixed(3)} RG ${pathOps} S`);
            } else if (pr.kind === 'circle') {
              const rad = Math.max(0.8, pr.radius);
              const k = 0.5522847498 * rad;
              const cx = pr.center.x;
              const cy = pr.center.y;
              const cPath = [
                `${(cx + rad).toFixed(2)} ${cy.toFixed(2)} m`,
                `${(cx + rad).toFixed(2)} ${(cy + k).toFixed(2)} ${(cx + k).toFixed(2)} ${(cy + rad).toFixed(2)} ${cx.toFixed(2)} ${(cy + rad).toFixed(2)} c`,
                `${(cx - k).toFixed(2)} ${(cy + rad).toFixed(2)} ${(cx - rad).toFixed(2)} ${(cy + k).toFixed(2)} ${(cx - rad).toFixed(2)} ${cy.toFixed(2)} c`,
                `${(cx - rad).toFixed(2)} ${(cy - k).toFixed(2)} ${(cx - k).toFixed(2)} ${(cy - rad).toFixed(2)} ${cx.toFixed(2)} ${(cy - rad).toFixed(2)} c`,
                `${(cx + k).toFixed(2)} ${(cy - rad).toFixed(2)} ${(cx + rad).toFixed(2)} ${(cy - k).toFixed(2)} ${(cx + rad).toFixed(2)} ${cy.toFixed(2)} c`,
              ].join(' ');
              if (pr.fill !== 'none') {
                const [rf, gf, bf] = pr.fill === 'background' ? [br, bgc, bb] : [fr, fg, fb];
                ops.push(`q ${rf.toFixed(3)} ${gf.toFixed(3)} ${bf.toFixed(3)} rg ${cPath} f Q`);
              }
              if (pr.stroke) {
                ops.push(`${fr.toFixed(3)} ${fg.toFixed(3)} ${fb.toFixed(3)} RG ${cPath} S`);
              }
            }
          }
        };

        ops.push(`q /${gsKey} gs ${lr.toFixed(3)} ${lg.toFixed(3)} ${lb.toFixed(3)} RG ${lr.toFixed(3)} ${lg.toFixed(3)} ${lb.toFixed(3)} rg`);
        for (const arm of layout.arms) {
          for (let i = 0; i < arm.strokePts.length - 1; i++) {
            drawSegment(arm.strokePts[i], arm.strokePts[i + 1]);
          }
          if (layout.hasArrowhead && layout.arrowStyle !== 'none') {
            const sz = Math.max(2, Math.min(14, layout.arrowSize * scalePtPerUnit));
            pushPdfArrowhead(arm.arrowFrom, arm.arrowTip, sz, layout.arrowStyle, [lr, lg, lb]);
          }
        }
        if (layout.underlineSeg) {
          drawSegment(layout.underlineSeg[0], layout.underlineSeg[1]);
        }
        const [mr, mg, mb] = layout.backgroundMaskColor ? hexToRgbNorm(layout.backgroundMaskColor) : [1, 1, 1];
        if (layout.contentType === 'block' && layout.tagCenter) {
          const poly = buildTagShapePolygon(layout.tagShape, layout.tagCenter, layout.tagRx, layout.tagRy);
          if (layout.backgroundMask) {
            ops.push(`q ${mr.toFixed(3)} ${mg.toFixed(3)} ${mb.toFixed(3)} rg`);
            tracePolygonPath(poly);
            ops.push('f Q');
          }
          tracePolygonPath(poly);
          ops.push('S');
          if (layout.lines[0]) {
            const [cx, cy] = toPdf(layout.tagCenter);
            const fontPt = Math.max(5, Math.min(20, layout.effectiveTextHeight * 0.86 * scalePtPerUnit));
            const approxW = layout.lines[0].length * fontPt * 0.56;
            ops.push(`${tr.toFixed(3)} ${tg.toFixed(3)} ${tb.toFixed(3)} rg BT /F1 ${fontPt.toFixed(2)} Tf ${(cx - approxW / 2).toFixed(2)} ${(cy - fontPt * 0.34).toFixed(2)} Td (${escapePdfText(layout.lines[0])}) Tj ET`);
          }
        } else if (layout.contentType === 'mtext' && layout.lines.length > 0) {
          const rotRad = (layout.textRotation * Math.PI) / 180;
          const rotP = (p: Point2D): Point2D => {
            if (Math.abs(rotRad) <= 1e-4) return p;
            const cos = Math.cos(rotRad);
            const sin = Math.sin(rotRad);
            const dx = p.x - layout.landingPoint.x;
            const dy = p.y - layout.landingPoint.y;
            return { x: layout.landingPoint.x + dx * cos - dy * sin, y: layout.landingPoint.y + dx * sin + dy * cos };
          };
          if (layout.frameBox && (layout.backgroundMask || layout.frameStyle !== 'none')) {
            const boxPoly: Point2D[] = [
              rotP({ x: layout.frameBox.minX, y: layout.frameBox.minY }),
              rotP({ x: layout.frameBox.maxX, y: layout.frameBox.minY }),
              rotP({ x: layout.frameBox.maxX, y: layout.frameBox.maxY }),
              rotP({ x: layout.frameBox.minX, y: layout.frameBox.maxY }),
            ];
            if (layout.backgroundMask) {
              ops.push(`q ${mr.toFixed(3)} ${mg.toFixed(3)} ${mb.toFixed(3)} rg`);
              tracePolygonPath(boxPoly);
              ops.push('f Q');
            }
            if (layout.frameStyle !== 'none') {
              tracePolygonPath(boxPoly);
              ops.push('S');
            }
          }
          const fontPt = Math.max(5, Math.min(22, layout.effectiveTextHeight * scalePtPerUnit));
          const cosR = Math.cos(rotRad);
          const sinR = Math.sin(rotRad);
          ops.push(`${tr.toFixed(3)} ${tg.toFixed(3)} ${tb.toFixed(3)} rg`);
          for (let li = 0; li < layout.lines.length; li++) {
            const txt = layout.lines[li];
            const anchorWorld = rotP({ x: layout.textAnchorX, y: layout.lineYs[li] });
            const [ax, ay] = toPdf(anchorWorld);
            const approxW = txt.length * fontPt * (layout.fontBold ? 0.6 : 0.56);
            const dx = layout.textAlign === 'right' ? -approxW : layout.textAlign === 'center' ? -approxW / 2 : 0;
            if (Math.abs(rotRad) <= 1e-4) {
              ops.push(`BT /F1 ${fontPt.toFixed(2)} Tf ${(ax + dx).toFixed(2)} ${(ay - fontPt * 0.34).toFixed(2)} Td (${escapePdfText(txt)}) Tj ET`);
            } else {
              ops.push(
                `BT /F1 ${fontPt.toFixed(2)} Tf ${cosR.toFixed(4)} ${sinR.toFixed(4)} ${(-sinR).toFixed(4)} ${cosR.toFixed(4)} ${(ax + dx * cosR).toFixed(2)} ${(ay + dx * sinR - fontPt * 0.34).toFixed(2)} Tm (${escapePdfText(txt)}) Tj ET`
              );
            }
            const lineWorldW = layout.lineWidths[li] ?? txt.length * layout.effectiveTextHeight * 0.58;
            const startX =
              layout.textAlign === 'right'
                ? layout.textAnchorX - lineWorldW
                : layout.textAlign === 'center'
                  ? layout.textAnchorX - lineWorldW / 2
                  : layout.textAnchorX;
            if (layout.fontUnderline) {
              const uy = layout.lineYs[li] - layout.effectiveTextHeight * 0.52;
              ops.push(`q ${tr.toFixed(3)} ${tg.toFixed(3)} ${tb.toFixed(3)} RG`);
              drawSegment(rotP({ x: startX, y: uy }), rotP({ x: startX + lineWorldW, y: uy }));
              ops.push('Q');
            }
            if (layout.fontStrikethrough) {
              const sy = layout.lineYs[li];
              ops.push(`q ${tr.toFixed(3)} ${tg.toFixed(3)} ${tb.toFixed(3)} RG`);
              drawSegment(rotP({ x: startX, y: sy }), rotP({ x: startX + lineWorldW, y: sy }));
              ops.push('Q');
            }
          }
        }
        ops.push('Q');
        return;
      }

      const segs = getEntitySegments(ent);
      if (segs.length > 0 && ent.type !== 'hatch') {
        for (const [p1, p2] of segs) drawSegment(p1, p2);
        if (ent.type === 'line' && doc.complexLinetypes) {
          const rawLt = (ent.rawLinetype || (ent.linetype === 'BYLAYER' || ent.linetype === 'BYBLOCK' ? layerMap.get(ent.layerId)?.rawLinetype : undefined) || lt || '').toUpperCase();
          if (rawLt && doc.complexLinetypes[rawLt]) {
            emitComplexLinetypePdf([ent.p1, ent.p2], doc.complexLinetypes[rawLt], false);
          }
        }
        return;
      }

      switch (ent.type) {
        case 'circle': {
          const steps = 48;
          for (let i = 0; i < steps; i++) {
            const a1 = (i * Math.PI * 2) / steps;
            const a2 = ((i + 1) * Math.PI * 2) / steps;
            drawSegment(polarPoint(ent.center, ent.radius, a1), polarPoint(ent.center, ent.radius, a2));
          }
          break;
        }
        case 'arc': {
          let sweep = ent.endAngle - ent.startAngle;
          if (sweep <= 0) sweep += Math.PI * 2;
          const steps = Math.max(12, Math.ceil((sweep / (Math.PI * 2)) * 48));
          for (let i = 0; i < steps; i++) {
            const a1 = ent.startAngle + (i * sweep) / steps;
            const a2 = ent.startAngle + ((i + 1) * sweep) / steps;
            drawSegment(polarPoint(ent.center, ent.radius, a1), polarPoint(ent.center, ent.radius, a2));
          }
          break;
        }
        case 'ellipse': {
          const steps = 48;
          const cos = Math.cos(ent.rotation);
          const sin = Math.sin(ent.rotation);
          for (let i = 0; i < steps; i++) {
            const t1 = (i * Math.PI * 2) / steps;
            const t2 = ((i + 1) * Math.PI * 2) / steps;
            const p1 = {
              x: ent.center.x + ent.rx * Math.cos(t1) * cos - ent.ry * Math.sin(t1) * sin,
              y: ent.center.y + ent.rx * Math.cos(t1) * sin + ent.ry * Math.sin(t1) * cos,
            };
            const p2 = {
              x: ent.center.x + ent.rx * Math.cos(t2) * cos - ent.ry * Math.sin(t2) * sin,
              y: ent.center.y + ent.rx * Math.cos(t2) * sin + ent.ry * Math.sin(t2) * cos,
            };
            drawSegment(p1, p2);
          }
          break;
        }
        case 'spline': {
          const pts = getSplinePoints(ent, 12);
          for (let i = 0; i < pts.length - 1; i++) drawSegment(pts[i], pts[i + 1]);
          break;
        }
        case 'attdef': {
          if (ent.invisible) break;
          const [tx, ty] = toPdf(ent.position);
          const fontPt = Math.max(5, Math.min(24, ent.height * scalePtPerUnit));
          ops.push(`BT /F1 ${fontPt.toFixed(2)} Tf ${tx.toFixed(2)} ${ty.toFixed(2)} Td (${escapePdfText(ent.defaultValue || ent.tag)}) Tj ET`);
          break;
        }
        case 'text':
        case 'mtext': {
          const [tx, ty] = toPdf(ent.position);
          const fontPt = Math.max(5, Math.min(28, ent.height * scalePtPerUnit));
          const rad = (ent.rotation * Math.PI) / 180;
          const c = Math.cos(rad);
          const s = Math.sin(rad);
          const lineStepPt = fontPt * ((ent.type === 'mtext' && ent.lineSpacingFactor ? ent.lineSpacingFactor : 1.35) * 1.15);

          if (ent.type === 'mtext' && ent.richTextRaw) {
            const richLines = parseMTextRichLines(ent.richTextRaw);
            richLines.forEach((rLine, li) => {
              let cursorPt = 0;
              const yOff = -li * lineStepPt;
              for (const tok of rLine) {
                const st = tok.style;
                const runFontPt = Math.max(4, Math.min(34, fontPt * (st.heightScale || 1)));
                const fontKey =
                  st.bold && st.italic ? '/F4' : st.bold ? '/F2' : st.italic ? '/F3' : '/F1';
                const [rr, rg, rb] =
                  st.color && !isMono
                    ? resolvePlotStyleColor(hexToRgbNorm(st.color), setup, st.color, customPens)
                    : [r, g, b];
                if (tok.fraction) {
                  const fPt = Math.max(3.5, runFontPt * 0.62);
                  const wNum = tok.fraction.num.length * fPt * 0.56;
                  const wDen = tok.fraction.den.length * fPt * 0.56;
                  const fracW = Math.max(wNum, wDen) + 2;
                  const fx = tx + cursorPt * c - yOff * s;
                  const fy = ty + cursorPt * s + yOff * c;
                  ops.push(`q ${rr.toFixed(3)} ${rg.toFixed(3)} ${rb.toFixed(3)} rg ${rr.toFixed(3)} ${rg.toFixed(3)} ${rb.toFixed(3)} RG`);
                  ops.push(
                    `BT ${fontKey} ${fPt.toFixed(2)} Tf ${c.toFixed(4)} ${s.toFixed(4)} ${(-s).toFixed(4)} ${c.toFixed(4)} ${(fx - (fPt * 0.55) * s).toFixed(2)} ${(fy + (fPt * 0.55) * c).toFixed(2)} Tm (${escapePdfText(tok.fraction.num)}) Tj ET`
                  );
                  ops.push(
                    `BT ${fontKey} ${fPt.toFixed(2)} Tf ${c.toFixed(4)} ${s.toFixed(4)} ${(-s).toFixed(4)} ${c.toFixed(4)} ${(fx + (fPt * 0.55) * s).toFixed(2)} ${(fy - (fPt * 0.55) * c).toFixed(2)} Tm (${escapePdfText(tok.fraction.den)}) Tj ET`
                  );
                  ops.push(
                    `0.5 w ${fx.toFixed(2)} ${fy.toFixed(2)} m ${(fx + fracW * c).toFixed(2)} ${(fy + fracW * s).toFixed(2)} l S Q`
                  );
                  cursorPt += fracW + 1.5;
                } else if (tok.text) {
                  const rx = tx + cursorPt * c - yOff * s;
                  const ry = ty + cursorPt * s + yOff * c;
                  const advPt = tok.text.length * runFontPt * 0.56;
                  ops.push(`q ${rr.toFixed(3)} ${rg.toFixed(3)} ${rb.toFixed(3)} rg ${rr.toFixed(3)} ${rg.toFixed(3)} ${rb.toFixed(3)} RG`);
                  ops.push(
                    `BT ${fontKey} ${runFontPt.toFixed(2)} Tf ${c.toFixed(4)} ${s.toFixed(4)} ${(-s).toFixed(4)} ${c.toFixed(4)} ${rx.toFixed(2)} ${ry.toFixed(2)} Tm (${escapePdfText(tok.text)}) Tj ET`
                  );
                  if (st.underline) {
                    const dy = -runFontPt * 0.16;
                    ops.push(`0.45 w ${(rx - dy * s).toFixed(2)} ${(ry + dy * c).toFixed(2)} m ${(rx + advPt * c - dy * s).toFixed(2)} ${(ry + advPt * s + dy * c).toFixed(2)} l S`);
                  }
                  if (st.overline) {
                    const dy = runFontPt * 0.85;
                    ops.push(`0.45 w ${(rx - dy * s).toFixed(2)} ${(ry + dy * c).toFixed(2)} m ${(rx + advPt * c - dy * s).toFixed(2)} ${(ry + advPt * s + dy * c).toFixed(2)} l S`);
                  }
                  if (st.strikethrough) {
                    const dy = runFontPt * 0.34;
                    ops.push(`0.45 w ${(rx - dy * s).toFixed(2)} ${(ry + dy * c).toFixed(2)} m ${(rx + advPt * c - dy * s).toFixed(2)} ${(ry + advPt * s + dy * c).toFixed(2)} l S`);
                  }
                  ops.push('Q');
                  cursorPt += advPt;
                }
              }
            });
          } else {
            const textStyle =
              doc.textStyles.find((ts) => ts.id === ent.styleId) || doc.textStyles[0];
            const shxFont = getShxFont(textStyle?.fontName) || getShxFont(textStyle?.fontFamily);
            const wf = Math.max(0.25, Math.min(4, ent.widthFactor ?? textStyle?.widthFactor ?? 1));
            const oblique = ent.obliqueAngle ?? textStyle?.obliqueAngle ?? 0;
            const sx = (ent.type === 'text' && ent.backwards) || textStyle?.backwards ? -1 : 1;
            const sy = textStyle?.upsideDown ? -1 : 1;

            let hAlign: 'left' | 'center' | 'right' = ent.align || 'left';
            let vAlign: 'top' | 'middle' | 'bottom' =
              ent.verticalAlign || (ent.type === 'mtext' ? 'top' : 'bottom');
            if (ent.justify) {
              if (ent.justify.endsWith('L')) hAlign = 'left';
              else if (ent.justify.endsWith('C')) hAlign = 'center';
              else if (ent.justify.endsWith('R')) hAlign = 'right';
              if (ent.justify.startsWith('T')) vAlign = 'top';
              else if (ent.justify.startsWith('M')) vAlign = 'middle';
              else if (ent.justify.startsWith('B')) vAlign = 'bottom';
            }

            const lines = ent.text.split('\n');
            const totalLines = lines.length;
            lines.forEach((line, li) => {
              if (!line) return;
              const yOff =
                vAlign === 'top'
                  ? -(li + 1) * fontPt - li * (lineStepPt - fontPt)
                  : vAlign === 'middle'
                    ? ((totalLines - 1) / 2 - li) * lineStepPt - fontPt * 0.35
                    : (totalLines - 1 - li) * lineStepPt;

              if (shxFont && shxFont.glyphs.size > 0) {
                const layout = layoutShxGlyphRuns(shxFont, line, fontPt, wf, oblique);
                if (layout.shxGlyphCount > 0) {
                  const xShift =
                    hAlign === 'center' ? -layout.width / 2 : hAlign === 'right' ? -layout.width : 0;
                  const lx = tx + xShift * sx * c - yOff * sy * s;
                  const ly = ty + xShift * sx * s + yOff * sy * c;
                  const strokeW = Math.max(0.25, Math.min(1.8, fontPt * 0.055));
                  ops.push(`q ${strokeW.toFixed(2)} w 1 J 1 j`);
                  for (const run of layout.runs) {
                    if (run.kind === 'shx') {
                      for (const poly of run.polylines) {
                        if (poly.length < 2) continue;
                        const path = poly
                          .map((pt, idx) => {
                            const rx = pt.x * sx;
                            const ry = pt.y * sy;
                            const gx = lx + rx * c - ry * s;
                            const gy = ly + rx * s + ry * c;
                            return `${gx.toFixed(2)} ${gy.toFixed(2)} ${idx === 0 ? 'm' : 'l'}`;
                          })
                          .join(' ');
                        ops.push(`${path} S`);
                      }
                    } else if (run.text.trim().length > 0) {
                      const fx = lx + run.startX * sx * c;
                      const fy = ly + run.startX * sx * s;
                      ops.push(
                        `BT /F1 ${fontPt.toFixed(2)} Tf ${(c * sx).toFixed(4)} ${(s * sx).toFixed(4)} ${(-s * sy).toFixed(4)} ${(c * sy).toFixed(4)} ${fx.toFixed(2)} ${fy.toFixed(2)} Tm (${escapePdfText(run.text)}) Tj ET`
                      );
                    }
                  }
                  ops.push('Q');
                  return;
                }
              }
              const estW = line.length * fontPt * 0.56 * wf;
              const xShift = hAlign === 'center' ? -estW / 2 : hAlign === 'right' ? -estW : 0;
              const lx = tx + xShift * sx * c - yOff * sy * s;
              const ly = ty + xShift * sx * s + yOff * sy * c;
              ops.push(
                `BT /F1 ${fontPt.toFixed(2)} Tf ${(c * sx).toFixed(4)} ${(s * sx).toFixed(4)} ${(-s * sy).toFixed(4)} ${(c * sy).toFixed(4)} ${lx.toFixed(2)} ${ly.toFixed(2)} Tm (${escapePdfText(line)}) Tj ET`
              );
            });
          }
          break;
        }
        case 'dimension': {
          const style = dimStyleMap.get(ent.styleId) || doc.dimStyles[0];
          const eff = resolveEffectiveDimStyle(ent, style);
          const overallScale = eff.overallScale || 1;
          const label = formatDimensionText(ent, style, doc.settings.units, doc.settings);
          const geom = getDimensionGeometry(ent);
          const fontPt = Math.max(6, Math.min(14, eff.textHeight * overallScale * scalePtPerUnit));
          const arrowPt = Math.max(2.5, Math.min(14, eff.arrowSize * overallScale * scalePtPerUnit));
          const drawDimArrowPdf = (fromW: Point2D, tipW: Point2D, aStyle: DimensionArrowStyle) => {
            if (aStyle === 'none') return;
            const [fx, fy] = toPdf(fromW);
            const [tx, ty] = toPdf(tipW);
            const prims = buildArrowheadPrimitives({ x: fx, y: fy }, { x: tx, y: ty }, arrowPt, aStyle);
            for (const pr of prims) {
              if (pr.kind === 'polygon' && pr.points.length >= 2) {
                const pathOps = pr.points
                  .map((p, idx) => `${p.x.toFixed(2)} ${p.y.toFixed(2)} ${idx === 0 ? 'm' : 'l'}`)
                  .join(' ') + ' h';
                if (pr.fill !== 'none') {
                  if (pr.fill === 'background') ops.push(`q 1.000 1.000 1.000 rg ${pathOps} f Q`);
                  else ops.push(`q ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg ${pathOps} f Q`);
                }
                if (pr.stroke) ops.push(`${pathOps} S`);
              } else if (pr.kind === 'polyline' && pr.points.length >= 2) {
                const pathOps = pr.points
                  .map((p, idx) => `${p.x.toFixed(2)} ${p.y.toFixed(2)} ${idx === 0 ? 'm' : 'l'}`)
                  .join(' ');
                ops.push(`${pathOps} S`);
              } else if (pr.kind === 'circle') {
                const rad = Math.max(0.8, pr.radius);
                const k = 0.5522847498 * rad;
                const cx = pr.center.x;
                const cy = pr.center.y;
                const cPath = [
                  `${(cx + rad).toFixed(2)} ${cy.toFixed(2)} m`,
                  `${(cx + rad).toFixed(2)} ${(cy + k).toFixed(2)} ${(cx + k).toFixed(2)} ${(cy + rad).toFixed(2)} ${cx.toFixed(2)} ${(cy + rad).toFixed(2)} c`,
                  `${(cx - k).toFixed(2)} ${(cy + rad).toFixed(2)} ${(cx - rad).toFixed(2)} ${(cy + k).toFixed(2)} ${(cx - rad).toFixed(2)} ${cy.toFixed(2)} c`,
                  `${(cx - rad).toFixed(2)} ${(cy - k).toFixed(2)} ${(cx - k).toFixed(2)} ${(cy - rad).toFixed(2)} ${cx.toFixed(2)} ${(cy - rad).toFixed(2)} c`,
                  `${(cx + k).toFixed(2)} ${(cy - rad).toFixed(2)} ${(cx + rad).toFixed(2)} ${(cy - k).toFixed(2)} ${(cx + rad).toFixed(2)} ${cy.toFixed(2)} c`,
                ].join(' ');
                if (pr.fill !== 'none') {
                  if (pr.fill === 'background') ops.push(`q 1.000 1.000 1.000 rg ${cPath} f Q`);
                  else ops.push(`q ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg ${cPath} f Q`);
                }
                if (pr.stroke) ops.push(`${cPath} S`);
              }
            }
          };

          if ((ent.subtype === 'linear' || ent.subtype === 'aligned') && geom.d1 && geom.d2) {
            if (!eff.suppressExtLine1) drawSegment(ent.p1, geom.d1);
            if (!eff.suppressExtLine2) drawSegment(ent.p2, geom.d2);
            const [x1, y1] = toPdf(geom.d1);
            const [x2, y2] = toPdf(geom.d2);
            const [mx, my] = toPdf(geom.textCenter);
            const lineLenPt = Math.hypot(x2 - x1, y2 - y1);
            const approxTextW = Math.max(12, label.length * fontPt * 0.62);
            const isCentered = eff.textPlacement === 'centered';
            const gapHalf = isCentered ? Math.min(lineLenPt * 0.42, approxTextW / 2 + 4) : 0;
            if (gapHalf > 0 && lineLenPt > gapHalf * 2 + 4) {
              const ux = (x2 - x1) / lineLenPt;
              const uy = (y2 - y1) / lineLenPt;
              if (!eff.suppressDimLine1) {
                ops.push(`${x1.toFixed(2)} ${y1.toFixed(2)} m ${(mx - ux * gapHalf).toFixed(2)} ${(my - uy * gapHalf).toFixed(2)} l S`);
              }
              if (!eff.suppressDimLine2) {
                ops.push(`${(mx + ux * gapHalf).toFixed(2)} ${(my + uy * gapHalf).toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
              }
            } else {
              if (!eff.suppressDimLine1) ops.push(`${x1.toFixed(2)} ${y1.toFixed(2)} m ${mx.toFixed(2)} ${my.toFixed(2)} l S`);
              if (!eff.suppressDimLine2) ops.push(`${mx.toFixed(2)} ${my.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
            }
            if (!eff.suppressDimLine1) drawDimArrowPdf(geom.d2, geom.d1, eff.arrowStyle);
            if (!eff.suppressDimLine2) drawDimArrowPdf(geom.d1, geom.d2, eff.arrowStyle2 ?? eff.arrowStyle);
            let ang = eff.textRotation === 'horizontal' ? 0 : Math.atan2(y2 - y1, x2 - x1);
            if (eff.textRotation !== 'horizontal' && (ang > Math.PI / 2 || ang < -Math.PI / 2)) ang += Math.PI;
            const c = Math.cos(ang);
            const s = Math.sin(ang);
            const yOff =
              eff.textPlacement === 'above'
                ? fontPt * 0.45
                : eff.textPlacement === 'below'
                  ? -fontPt * 0.95
                  : -fontPt * 0.34;
            const ox = -approxTextW / 2;
            const tx = mx + ox * c - yOff * s;
            const ty = my + ox * s + yOff * c;
            ops.push(
              `BT /F1 ${fontPt.toFixed(2)} Tf ${c.toFixed(4)} ${s.toFixed(4)} ${(-s).toFixed(4)} ${c.toFixed(4)} ${tx.toFixed(2)} ${ty.toFixed(2)} Tm (${escapePdfText(label)}) Tj ET`
            );
          } else {
            for (const [a, b] of geom.segments) drawSegment(a, b);
            if (ent.subtype === 'radius' || ent.subtype === 'diameter') {
              const radArrow = eff.leaderArrowStyle || eff.arrowStyle;
              drawDimArrowPdf(ent.p1, ent.p2, radArrow);
              if (ent.subtype === 'diameter') {
                drawDimArrowPdf(ent.p1, { x: 2 * ent.p1.x - ent.p2.x, y: 2 * ent.p1.y - ent.p2.y }, radArrow);
              }
            }
            const [tx, ty] = toPdf(geom.textCenter);
            const approxTextW = Math.max(12, label.length * fontPt * 0.6);
            ops.push(`BT /F1 ${fontPt.toFixed(2)} Tf ${(tx - approxTextW / 2).toFixed(2)} ${(ty - fontPt * 0.34).toFixed(2)} Td (${escapePdfText(label)}) Tj ET`);
          }
          break;
        }
        case 'hatch': {
          if (ent.boundary.length >= 3) {
            const hatchStyle = ent.hatchStyle ?? 0;
            const holes = hatchStyle === 2 ? [] : (ent.holes || []);
            if (ent.backgroundColor && setup.colorMode !== 'monochrome') {
              const [br, bgc, bb] = hexToRgbNorm(ent.backgroundColor);
              const bgGs = ensureAlphaState(0.35);
              ops.push(`q ${br.toFixed(3)} ${bgc.toFixed(3)} ${bb.toFixed(3)} rg /${bgGs} gs`);
              tracePolygonPath(ent.boundary);
              for (const hole of holes) tracePolygonPath(hole);
              ops.push('f* Q');
              ops.push(`/${gsKey} gs ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg`);
            }
            if (ent.pattern === 'GRADIENT') {
              const resolvedHex = `#${[r, g, b]
                .map((c) => Math.max(0, Math.min(255, Math.round(c * 255))).toString(16).padStart(2, '0'))
                .join('')}`;
              const { c1, c2 } = resolveGradientStops(ent, resolvedHex);
              const [r1, g1, b1] = hexToRgbNorm(c1);
              const [r2, g2, b2] = hexToRgbNorm(c2);
              const mr = setup.colorMode === 'monochrome' ? 0.5 : (r1 + r2) * 0.5;
              const mg = setup.colorMode === 'monochrome' ? 0.5 : (g1 + g2) * 0.5;
              const mb = setup.colorMode === 'monochrome' ? 0.5 : (b1 + b2) * 0.5;
              const fillGs = ensureAlphaState(Math.min(alpha, 0.72));
              ops.push(`q ${mr.toFixed(3)} ${mg.toFixed(3)} ${mb.toFixed(3)} rg /${fillGs} gs`);
              tracePolygonPath(ent.boundary);
              for (const hole of holes) tracePolygonPath(hole);
              ops.push('f* Q');
              ops.push(`/${gsKey} gs ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg`);
            } else if (ent.pattern === 'SOLID') {
              const fillGs = ensureAlphaState(Math.min(alpha, 0.42));
              ops.push(`q /${fillGs} gs`);
              tracePolygonPath(ent.boundary);
              for (const hole of holes) tracePolygonPath(hole);
              ops.push('f* Q');
            } else {
              const hatchSegs = generateHatchWorldSegments(ent, 2200);
              ops.push('q');
              tracePolygonPath(ent.boundary);
              for (const hole of holes) tracePolygonPath(hole);
              ops.push('W* n');
              for (const [a, bPt] of hatchSegs) drawSegment(a, bPt);
              ops.push('Q');
              for (let i = 0; i < ent.boundary.length; i++) {
                drawSegment(ent.boundary[i], ent.boundary[(i + 1) % ent.boundary.length]);
              }
            }
          }
          break;
        }
        case 'blockref': {
          const def = doc.blocks[ent.blockName];
          if (!def) break;
          const rad = (ent.rotation * Math.PI) / 180;
          const cos = Math.cos(rad);
          const sin = Math.sin(rad);
          const transform = (p: Point2D): Point2D => {
            const lx = (p.x - def.basePoint.x) * ent.scaleX;
            const ly = (p.y - def.basePoint.y) * ent.scaleY;
            return {
              x: ent.position.x + lx * cos - ly * sin,
              y: ent.position.y + lx * sin + ly * cos,
            };
          };
          const hasXClip = Boolean(ent.clipPolygon && ent.clipPolygon.length >= 3);
          if (hasXClip) {
            ops.push('q');
            tracePolygonPath(ent.clipPolygon!);
            ops.push('W n');
          }
          for (const child of def.entities) {
            for (const [a, b] of getEntitySegments(child)) {
              drawSegment(transform(a), transform(b));
            }
            if (child.type === 'circle') {
              const c = transform(child.center);
              const rScaled = child.radius * Math.abs(ent.scaleX);
              const steps = 24;
              for (let i = 0; i < steps; i++) {
                drawSegment(
                  polarPoint(c, rScaled, (i * Math.PI * 2) / steps),
                  polarPoint(c, rScaled, ((i + 1) * Math.PI * 2) / steps)
                );
              }
            }
            if (child.type === 'arc') {
              const c = transform(child.center);
              const rScaled = child.radius * Math.abs(ent.scaleX);
              const sA = child.startAngle + rad;
              const eA = child.endAngle + rad;
              let sw = eA - sA;
              if (sw <= 0) sw += Math.PI * 2;
              const steps = 16;
              for (let i = 0; i < steps; i++) {
                drawSegment(polarPoint(c, rScaled, sA + (i * sw) / steps), polarPoint(c, rScaled, sA + ((i + 1) * sw) / steps));
              }
            }
          }
          if (def.attributes && def.attributes.length > 0) {
            for (const defAttr of def.attributes) {
              const meta = ent.attributeMeta?.[defAttr.tag];
              if (defAttr.invisible || meta?.visible === false) continue;
              const val = ent.attributes?.[defAttr.tag] ?? defAttr.defaultValue ?? '';
              if (!val) continue;
              const pos = transform({
                x: (defAttr.position?.x ?? 0) + (meta?.offset?.x ?? 0),
                y: (defAttr.position?.y ?? 0) + (meta?.offset?.y ?? 0),
              });
              const [ax, ay] = toPdf(pos);
              const fontPt = Math.max(5, Math.min(20, (defAttr.height || 150) * Math.abs(ent.scaleY || 1) * scalePtPerUnit));
              ops.push(`BT /F1 ${fontPt.toFixed(2)} Tf ${ax.toFixed(2)} ${ay.toFixed(2)} Td (${escapePdfText(val)}) Tj ET`);
            }
          }
          if (hasXClip) {
            ops.push('Q');
          }
          break;
        }
        case 'point': {
          const [px, py] = toPdf(ent.position);
          ops.push(`${(px - 2).toFixed(2)} ${py.toFixed(2)} m ${(px + 2).toFixed(2)} ${py.toFixed(2)} l S`);
          ops.push(`${px.toFixed(2)} ${(py - 2).toFixed(2)} m ${px.toFixed(2)} ${(py + 2).toFixed(2)} l S`);
          break;
        }
        default:
          void radToDeg;
          break;
      }
    };

    for (const ent of entities) {
      renderEntity(ent);
    }
  };

  const drawPaperOverlayEntities = () => {
    if (!activeLayout || setup.hidePaperspaceObjects) return;
    const layBase = PAPER_DIMENSIONS_MM[activeLayout.paperSize] || basePaper;
    const sheetWmm = activeLayout.orientation === 'landscape' ? layBase.height : layBase.width;
    const sheetHmm = activeLayout.orientation === 'landscape' ? layBase.width : layBase.height;
    const sheetFit = Math.min(pageWmm / sheetWmm, pageHmm / sheetHmm);
    const sheetOffX = (pageWmm - sheetWmm * sheetFit) / 2 + offsetXmm;
    const sheetOffY = (pageHmm - sheetHmm * sheetFit) / 2 + offsetYmm;
    const mmScalePt = sheetFit * MM_TO_PT;
    const sheetToPdf = (p: Point2D): [number, number] => [
      (sheetOffX + p.x * sheetFit) * MM_TO_PT,
      (sheetOffY + p.y * sheetFit) * MM_TO_PT,
    ];
    const visiblePaperEnts = (activeLayout.paperEntities || []).filter((e) => {
      const l = layerMap.get(e.layerId);
      return !l || (l.visible && !l.frozen && l.plot !== false);
    });
    if (visiblePaperEnts.length > 0) {
      emitPdfEntities(visiblePaperEnts, sheetToPdf, mmScalePt);
    }
  };

  if (activeLayout && !activeLayout.isModel && setup.plotArea !== 'window') {
    const layBase = PAPER_DIMENSIONS_MM[activeLayout.paperSize] || basePaper;
    const sheetWmm = activeLayout.orientation === 'landscape' ? layBase.height : layBase.width;
    const sheetHmm = activeLayout.orientation === 'landscape' ? layBase.width : layBase.height;
    const sheetFit = Math.min(pageWmm / sheetWmm, pageHmm / sheetHmm);
    const sheetOffX = (pageWmm - sheetWmm * sheetFit) / 2 + offsetXmm;
    const sheetOffY = (pageHmm - sheetHmm * sheetFit) / 2 + offsetYmm;
    const mmScalePt = sheetFit * MM_TO_PT;

    // Printable sheet frame
    ops.push('0.2 0.2 0.2 RG 0.75 w');
    ops.push(
      `${((sheetOffX + 10 * sheetFit) * MM_TO_PT).toFixed(2)} ${((sheetOffY + 10 * sheetFit) * MM_TO_PT).toFixed(2)} ${((sheetWmm - 20) * mmScalePt).toFixed(2)} ${((sheetHmm - 20) * mmScalePt).toFixed(2)} re S`
    );

    if (setup.plotPaperspaceLast === false) {
      drawPaperOverlayEntities();
    }

    // Clipped Model Space viewports
    for (const vp of activeLayout.viewports) {
      const vxPt = (sheetOffX + vp.x * sheetFit) * MM_TO_PT;
      const vyPt = (sheetOffY + (sheetHmm - (vp.y + vp.height)) * sheetFit) * MM_TO_PT;
      const vwPt = vp.width * mmScalePt;
      const vhPt = vp.height * mmScalePt;
      const vpCxPt = vxPt + vwPt / 2;
      const vpCyPt = vyPt + vhPt / 2;
      const vpScalePt = Math.max(1e-6, vp.modelScale * mmScalePt);
      const hiddenSet = vp.hiddenLayerIds && vp.hiddenLayerIds.length > 0 ? new Set(vp.hiddenLayerIds) : null;
      const vpEntities = hiddenSet ? visibleEntities.filter((e) => !hiddenSet.has(e.layerId)) : visibleEntities;

      const clipPolyPt: [number, number][] | null =
        vp.clipPolygon && vp.clipPolygon.length >= 3
          ? vp.clipPolygon.map((pt) => [
              (sheetOffX + pt.x * sheetFit) * MM_TO_PT,
              (sheetOffY + pt.y * sheetFit) * MM_TO_PT,
            ])
          : null;

      if (vp.on !== false) {
        ops.push('q');
        if (clipPolyPt) {
          ops.push(`${clipPolyPt[0][0].toFixed(2)} ${clipPolyPt[0][1].toFixed(2)} m`);
          for (let ci = 1; ci < clipPolyPt.length; ci++) {
            ops.push(`${clipPolyPt[ci][0].toFixed(2)} ${clipPolyPt[ci][1].toFixed(2)} l`);
          }
          ops.push('h W n');
        } else {
          ops.push(`${vxPt.toFixed(2)} ${vyPt.toFixed(2)} ${vwPt.toFixed(2)} ${vhPt.toFixed(2)} re W n`);
        }
        emitPdfEntities(
          vpEntities,
          (p) => [
            vpCxPt + (p.x - vp.modelCenter.x) * vpScalePt,
            vpCyPt + (p.y - vp.modelCenter.y) * vpScalePt,
          ],
          vpScalePt
        );
        ops.push('Q');
      }

      if (vp.showBorder !== false) {
        ops.push('0.25 0.3 0.38 RG 0.65 w [] 0 d /GS100 gs');
        if (clipPolyPt) {
          ops.push(`${clipPolyPt[0][0].toFixed(2)} ${clipPolyPt[0][1].toFixed(2)} m`);
          for (let ci = 1; ci < clipPolyPt.length; ci++) {
            ops.push(`${clipPolyPt[ci][0].toFixed(2)} ${clipPolyPt[ci][1].toFixed(2)} l`);
          }
          ops.push('h S');
        } else {
          ops.push(`${vxPt.toFixed(2)} ${vyPt.toFixed(2)} ${vwPt.toFixed(2)} ${vhPt.toFixed(2)} re S`);
        }
      }
    }

    // Paper Space annotations & frames (default: plotted last on top)
    if (setup.plotPaperspaceLast !== false) {
      drawPaperOverlayEntities();
    }

    // Title block (unless disabled)
    if (activeLayout.showTitleBlock !== false) {
      const tbWpt = Math.min(180 * mmScalePt, Math.max(80, (sheetWmm - 20) * mmScalePt));
      const tbHpt = 26 * mmScalePt;
      const tbXpt = (sheetOffX + (sheetWmm - 10) * sheetFit) * MM_TO_PT - tbWpt;
      const tbYpt = (sheetOffY + 10 * sheetFit) * MM_TO_PT;
      ops.push('0.15 0.15 0.15 RG 0.7 w [] 0 d /GS100 gs');
      ops.push(`${tbXpt.toFixed(2)} ${tbYpt.toFixed(2)} ${tbWpt.toFixed(2)} ${tbHpt.toFixed(2)} re S`);
      const tb = activeLayout.titleBlock;
      ops.push('0.1 0.1 0.1 rg');
      ops.push(
        `BT /F1 9 Tf ${(tbXpt + 8).toFixed(2)} ${(tbYpt + tbHpt - 15).toFixed(2)} Td (${escapePdfText(tb?.projectTitle || 'CAD MASTER')}) Tj ET`
      );
      ops.push(
        `BT /F1 7.5 Tf ${(tbXpt + 8).toFixed(2)} ${(tbYpt + 10).toFixed(2)} Td (${escapePdfText(`${activeLayout.name} | DWG: ${tb?.drawingNo || ''} | REV: ${tb?.revision || ''} | ${tb?.scaleLabel || ''}`)}) Tj ET`
      );
    }
  } else {
    const bbox =
      setup.plotArea === 'window' && setup.windowMin && setup.windowMax
        ? {
            minX: Math.min(setup.windowMin.x, setup.windowMax.x),
            minY: Math.min(setup.windowMin.y, setup.windowMax.y),
            maxX: Math.max(setup.windowMin.x, setup.windowMax.x),
            maxY: Math.max(setup.windowMin.y, setup.windowMax.y),
          }
        : getDocumentBBox(visibleEntities, doc.blocks) || { minX: 0, minY: 0, maxX: 1000, maxY: 1000 };

    const worldW = Math.max(1, bbox.maxX - bbox.minX);
    const worldH = Math.max(1, bbox.maxY - bbox.minY);

    const scalePtPerUnit =
      setup.scaleMode === 'fit'
        ? Math.min(availW / worldW, availH / worldH) * 0.94
        : Math.max(1e-6, setup.customScale) * MM_TO_PT;

    const cxWorld = (bbox.minX + bbox.maxX) / 2;
    const cyWorld = (bbox.minY + bbox.maxY) / 2;
    const cxPt = (drawLeftPt + drawRightPt) / 2 + offsetXpt;
    const cyPt = (drawBottomPt + drawTopPt) / 2 + offsetYpt;

    const toPdf = (p: Point2D): [number, number] => [
      cxPt + (p.x - cxWorld) * scalePtPerUnit,
      cyPt + (p.y - cyWorld) * scalePtPerUnit,
    ];

    // Border & Title Block
    ops.push('0.15 0.15 0.15 RG 0.8 w');
    ops.push(
      `${(marginLeftMm * MM_TO_PT + offsetXpt).toFixed(2)} ${(marginBottomMm * MM_TO_PT + offsetYpt).toFixed(2)} ${((pageWmm - marginLeftMm - marginRightMm) * MM_TO_PT).toFixed(2)} ${((pageHmm - marginTopMm - marginBottomMm) * MM_TO_PT).toFixed(2)} re S`
    );
    const tbY = marginBottomMm * MM_TO_PT + offsetYpt;
    const tbH = titleBlockH * MM_TO_PT;
    ops.push(
      `${(marginLeftMm * MM_TO_PT + offsetXpt).toFixed(2)} ${tbY.toFixed(2)} ${((pageWmm - marginLeftMm - marginRightMm) * MM_TO_PT).toFixed(2)} ${tbH.toFixed(2)} re S`
    );

    const tb = activeLayout?.titleBlock;
    ops.push('0.1 0.1 0.1 rg');
    ops.push(
      `BT /F1 10 Tf ${((marginLeftMm + 5) * MM_TO_PT + offsetXpt).toFixed(2)} ${(tbY + tbH - 16).toFixed(2)} Td (${escapePdfText(tb?.projectTitle || 'CAD MASTER')}) Tj ET`
    );
    ops.push(
      `BT /F1 8 Tf ${((marginLeftMm + 5) * MM_TO_PT + offsetXpt).toFixed(2)} ${(tbY + 12).toFixed(2)} Td (${escapePdfText(`DWG: ${doc.metadata.filename} | ${tb?.drawingTitle || ''} | Units: ${doc.settings.units} | Paper: ${setup.paperSize} ${setup.orientation.toUpperCase()}`)}) Tj ET`
    );

    // Clip drawing area
    ops.push('q');
    ops.push(
      `${(drawLeftPt + offsetXpt).toFixed(2)} ${(drawBottomPt + offsetYpt).toFixed(2)} ${availW.toFixed(2)} ${availH.toFixed(2)} re W n`
    );

    emitPdfEntities(visibleEntities, toPdf, scalePtPerUnit);
    ops.push('Q');
  }

  // Optional CAD Plot Stamp (bottom-left outside/margin line)
  if (setup.plotStampOn) {
    const stampScale = setup.scaleMode === 'fit' ? 'Fit' : `1:${Math.round(1 / Math.max(1e-6, setup.customScale))}`;
    const stampDate = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const stampTxt = `PLOT STAMP: ${doc.metadata.filename || 'Drawing.dwg'} | Layout: ${activeLayout?.name || 'Model'} | Paper: ${setup.paperSize} | Scale: ${stampScale} | ${stampDate}`;
    ops.push('/GS100 gs 0.35 0.35 0.35 rg');
    ops.push(`BT /F1 6.5 Tf ${(10 * MM_TO_PT).toFixed(2)} ${(5 * MM_TO_PT).toFixed(2)} Td (${escapePdfText(stampTxt)}) Tj ET`);
  }

  if (setup.plotUpsideDown) {
    ops.push('Q');
  }

  return {
    contentStream: ops.join('\n'),
    pageWpt,
    pageHpt,
  };
}

export function generateMultiLayoutVectorPdf(
  doc: DrawingDocument,
  setup: PageSetup,
  layoutIds?: string[]
): Uint8Array {
  const targetLayouts =
    layoutIds && layoutIds.length > 0
      ? doc.layouts.filter((l) => layoutIds.includes(l.id))
      : doc.layouts.filter((l) => !l.isModel);
  const layoutsToPlot =
    targetLayouts.length > 0
      ? targetLayouts
      : [doc.layouts.find((l) => l.id === doc.activeLayoutId) || doc.layouts[0]];

  const usedAlphaStates = new Map<string, number>();
  usedAlphaStates.set('GS100', 1);

  const builtPages = layoutsToPlot.map((lay) => {
    const effectiveSetup: PageSetup = lay?.pageSetup
      ? { ...setup, paperSize: lay.pageSetup.paperSize || lay.paperSize, orientation: lay.pageSetup.orientation || lay.orientation }
      : lay && !lay.isModel
        ? { ...setup, paperSize: lay.paperSize, orientation: lay.orientation }
        : setup;
    return buildPdfPageContent(doc, lay, effectiveSetup, usedAlphaStates);
  });

  const extGStateEntries = Array.from(usedAlphaStates.entries())
    .map(([key, alpha]) => `/${key} << /Type /ExtGState /ca ${alpha.toFixed(2)} /CA ${alpha.toFixed(2)} >>`)
    .join(' ');

  const encoder = new TextEncoder();
  const fontObjId = 3;
  const firstPageObjId = 7;
  const pageObjIds: number[] = [];
  const pageObjects: string[] = [];

  builtPages.forEach((pg, idx) => {
    const pageId = firstPageObjId + idx * 2;
    const contentId = pageId + 1;
    pageObjIds.push(pageId);
    const streamBytes = encoder.encode(pg.contentStream);
    pageObjects.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pg.pageWpt.toFixed(2)} ${pg.pageHpt.toFixed(2)}] /Resources << /Font << /F1 ${fontObjId} 0 R /F2 ${fontObjId + 1} 0 R /F3 ${fontObjId + 2} 0 R /F4 ${fontObjId + 3} 0 R >> /ExtGState << ${extGStateEntries} >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );
    pageObjects.push(
      `${contentId} 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n${pg.contentStream}\nendstream\nendobj\n`
    );
  });

  const outlineRootId = firstPageObjId + builtPages.length * 2;
  const firstOutlineItemId = outlineRootId + 1;
  const outlineObjects: string[] = [];
  if (builtPages.length > 0) {
    const lastOutlineItemId = firstOutlineItemId + builtPages.length - 1;
    outlineObjects.push(
      `${outlineRootId} 0 obj\n<< /Type /Outlines /First ${firstOutlineItemId} 0 R /Last ${lastOutlineItemId} 0 R /Count ${builtPages.length} >>\nendobj\n`
    );
    layoutsToPlot.forEach((lay, idx) => {
      const itemId = firstOutlineItemId + idx;
      const pageId = pageObjIds[idx];
      const dwgNo = lay?.titleBlock?.drawingNo?.trim();
      const rawTitle = dwgNo ? `${dwgNo} - ${lay?.name || `Sheet ${idx + 1}`}` : (lay?.name || `Sheet ${idx + 1}`);
      const prevRef = idx > 0 ? ` /Prev ${itemId - 1} 0 R` : '';
      const nextRef = idx < builtPages.length - 1 ? ` /Next ${itemId + 1} 0 R` : '';
      outlineObjects.push(
        `${itemId} 0 obj\n<< /Title (${escapePdfText(rawTitle)}) /Parent ${outlineRootId} 0 R${prevRef}${nextRef} /Dest [${pageId} 0 R /Fit] >>\nendobj\n`
      );
    });
  }

  const catalogOutlines = builtPages.length > 0 ? ` /Outlines ${outlineRootId} 0 R /PageMode /UseOutlines` : '';
  const objects: string[] = [
    `1 0 obj\n<< /Type /Catalog /Pages 2 0 R${catalogOutlines} >>\nendobj\n`,
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageObjIds.length} >>\nendobj\n`,
    '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique >>\nendobj\n',
    '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-BoldOblique >>\nendobj\n',
    ...pageObjects,
    ...outlineObjects,
  ];

  let body = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(encoder.encode(body).length);
    body += obj;
  }
  const xrefOffset = encoder.encode(body).length;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  xref += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return encoder.encode(body + xref);
}

export function generateVectorPdf(doc: DrawingDocument, setup: PageSetup): Uint8Array {
  if (setup.batchAllLayouts) {
    return generateMultiLayoutVectorPdf(doc, setup);
  }
  const activeLayout = doc.layouts.find((l) => l.id === doc.activeLayoutId) || doc.layouts[0];
  const usedAlphaStates = new Map<string, number>();
  usedAlphaStates.set('GS100', 1);
  const { contentStream, pageWpt, pageHpt } = buildPdfPageContent(doc, activeLayout, setup, usedAlphaStates);

  const extGStateEntries = Array.from(usedAlphaStates.entries())
    .map(([key, alpha]) => `/${key} << /Type /ExtGState /ca ${alpha.toFixed(2)} /CA ${alpha.toFixed(2)} >>`)
    .join(' ');

  const encoder = new TextEncoder();
  const streamBytes = encoder.encode(contentStream);

  // Assemble PDF 1.4 objects cleanly with accurate byte offsets
  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWpt.toFixed(2)} ${pageHpt.toFixed(2)}] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R /F4 7 0 R >> /ExtGState << ${extGStateEntries} >> >> /Contents 8 0 R >>\nendobj\n`,
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique >>\nendobj\n',
    '7 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-BoldOblique >>\nendobj\n',
    `8 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n${contentStream}\nendstream\nendobj\n`,
  ];

  let body = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(encoder.encode(body).length);
    body += obj;
  }
  const xrefOffset = encoder.encode(body).length;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  xref += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return encoder.encode(body + xref);
}
