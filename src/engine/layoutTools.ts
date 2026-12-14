import { createId, getDocumentBBox } from './math';
import { computeRatioDenominator, formatViewportScaleLabel } from './multiViewport';
import { PAPER_DIMENSIONS_MM } from './pdfPrint';
import type {
  CadEntity,
  DrawingDocument,
  LayoutTab,
  PaperViewport,
  Point2D,
  PolylineEntity,
  TableEntity,
  TextEntity,
} from './types';

export type NorthArrowStyleId = 'classic' | 'architectural' | 'compass';
export type ScaleBarStyleId = 'metric_alt' | 'metric_stepped' | 'dual';
export type LegendModeId = 'layers' | 'blocks';
export type CreatedViewKind = 'base' | 'projected' | 'section' | 'detail';

export function buildNorthArrowEntities(
  originPaperMm: Point2D,
  style: NorthArrowStyleId,
  layerId: string
): CadEntity[] {
  const cx = originPaperMm.x;
  const cy = originPaperMm.y;
  const r = 9;
  const entities: CadEntity[] = [];

  if (style === 'classic') {
    // Left hollow arrow wing, right solid filled wing, circle ring & 'N'
    entities.push({
      id: createId('pl'),
      type: 'polyline',
      layerId,
      color: '#0f172a',
      linetype: 'Continuous',
      lineweight: 0.25,
      transparency: 0,
      points: [
        { x: cx, y: cy + r },
        { x: cx - r * 0.48, y: cy - r * 0.65 },
        { x: cx, y: cy - r * 0.35 },
      ],
      closed: true,
    } as PolylineEntity);
    entities.push({
      id: createId('pl'),
      type: 'polyline',
      layerId,
      color: '#0f172a',
      linetype: 'Continuous',
      lineweight: 0.25,
      transparency: 0,
      points: [
        { x: cx, y: cy + r },
        { x: cx, y: cy - r * 0.35 },
        { x: cx + r * 0.48, y: cy - r * 0.65 },
      ],
      closed: true,
      filled: true,
    } as PolylineEntity);
  } else if (style === 'architectural') {
    entities.push({
      id: createId('cir'),
      type: 'circle',
      layerId,
      color: '#0f172a',
      linetype: 'Continuous',
      lineweight: 0.25,
      transparency: 0,
      center: { x: cx, y: cy },
      radius: r * 0.85,
    });
    entities.push({
      id: createId('pl'),
      type: 'polyline',
      layerId,
      color: '#0f172a',
      linetype: 'Continuous',
      lineweight: 0.25,
      transparency: 0,
      points: [
        { x: cx, y: cy + r * 1.15 },
        { x: cx + r * 0.35, y: cy },
        { x: cx - r * 0.35, y: cy },
      ],
      closed: true,
      filled: true,
    } as PolylineEntity);
    entities.push({
      id: createId('ln'),
      type: 'line',
      layerId,
      color: '#0f172a',
      linetype: 'Continuous',
      lineweight: 0.18,
      transparency: 0,
      p1: { x: cx - r, y: cy },
      p2: { x: cx + r, y: cy },
    });
  } else {
    // Compass rose
    entities.push({
      id: createId('cir'),
      type: 'circle',
      layerId,
      color: '#0f172a',
      linetype: 'Continuous',
      lineweight: 0.25,
      transparency: 0,
      center: { x: cx, y: cy },
      radius: r * 0.72,
    });
    entities.push({
      id: createId('pl'),
      type: 'polyline',
      layerId,
      color: '#0f172a',
      linetype: 'Continuous',
      lineweight: 0.25,
      transparency: 0,
      points: [
        { x: cx, y: cy + r * 1.1 },
        { x: cx + r * 0.28, y: cy },
        { x: cx, y: cy - r * 0.9 },
        { x: cx - r * 0.28, y: cy },
      ],
      closed: true,
    } as PolylineEntity);
    entities.push({
      id: createId('pl'),
      type: 'polyline',
      layerId,
      color: '#0f172a',
      linetype: 'Continuous',
      lineweight: 0.25,
      transparency: 0,
      points: [
        { x: cx, y: cy + r * 1.1 },
        { x: cx + r * 0.28, y: cy },
        { x: cx, y: cy },
      ],
      closed: true,
      filled: true,
    } as PolylineEntity);
  }

  entities.push({
    id: createId('txt'),
    type: 'text',
    layerId,
    color: '#0f172a',
    linetype: 'Continuous',
    lineweight: 0.25,
    transparency: 0,
    position: { x: cx - 1.6, y: cy + r + 2.2 },
    text: 'N',
    height: 4.2,
    rotation: 0,
  } as TextEntity);

  return entities;
}

export function buildScaleBarEntities(
  originPaperMm: Point2D,
  activeVpScale: number,
  style: ScaleBarStyleId,
  unitName: string,
  layerId: string
): CadEntity[] {
  const ox = originPaperMm.x;
  const oy = originPaperMm.y;
  const totalPaperW = 60; // 60 mm graphic scale bar in paper space
  const barH = 3.2;
  const safeScale = Math.max(1e-5, activeVpScale);
  const modelSpan = totalPaperW / safeScale;
  const stepCount = 4;
  const stepPaper = totalPaperW / stepCount;
  const stepModel = modelSpan / stepCount;

  const formatDist = (v: number): string => {
    if (v >= 1000) return `${Number((v / 1000).toFixed(2))}k`;
    if (v >= 10) return `${Math.round(v)}`;
    return `${Number(v.toFixed(1))}`;
  };

  const entities: CadEntity[] = [];
  const scaleTag = formatViewportScaleLabel(safeScale);

  // Title caption above bar
  entities.push({
    id: createId('txt'),
    type: 'text',
    layerId,
    color: '#0f172a',
    linetype: 'Continuous',
    lineweight: 0.2,
    transparency: 0,
    position: { x: ox, y: oy + barH + 5.5 },
    text: `GRAPHIC SCALE ${scaleTag} (${unitName})`,
    height: 2.6,
    rotation: 0,
  } as TextEntity);

  for (let i = 0; i < stepCount; i++) {
    const sx = ox + i * stepPaper;
    const filled = style === 'metric_alt' ? i % 2 === 0 : style === 'metric_stepped' ? i === 0 || i === 2 : i % 2 === 1;
    entities.push({
      id: createId('pl'),
      type: 'polyline',
      layerId,
      color: '#0f172a',
      linetype: 'Continuous',
      lineweight: 0.25,
      transparency: 0,
      points: [
        { x: sx, y: oy },
        { x: sx + stepPaper, y: oy },
        { x: sx + stepPaper, y: oy + (style === 'metric_stepped' && i % 2 === 1 ? barH * 0.65 : barH) },
        { x: sx, y: oy + (style === 'metric_stepped' && i % 2 === 1 ? barH * 0.65 : barH) },
      ],
      closed: true,
      filled,
    } as PolylineEntity);
  }

  for (let i = 0; i <= stepCount; i++) {
    const sx = ox + i * stepPaper;
    const labelVal = `${formatDist(i * stepModel)}${i === stepCount ? ` ${unitName}` : ''}`;
    entities.push({
      id: createId('txt'),
      type: 'text',
      layerId,
      color: '#0f172a',
      linetype: 'Continuous',
      lineweight: 0.2,
      transparency: 0,
      position: { x: sx - 1.5, y: oy - 3.6 },
      text: labelVal,
      height: 2.3,
      rotation: 0,
    } as TextEntity);
  }

  if (style === 'dual') {
    entities.push({
      id: createId('txt'),
      type: 'text',
      layerId,
      color: '#475569',
      linetype: 'Continuous',
      lineweight: 0.18,
      transparency: 0,
      position: { x: ox, y: oy - 7.0 },
      text: `PAPER LENGTH: ${totalPaperW} mm`,
      height: 2.0,
      rotation: 0,
    } as TextEntity);
  }

  return entities;
}

export function buildLegendTableEntity(
  originPaperMm: Point2D,
  mode: LegendModeId,
  doc: DrawingDocument,
  layerId: string
): TableEntity {
  const grid: string[][] = [];
  let rows = 2;
  const cols = 3;

  if (mode === 'layers') {
    const activeLayers = doc.layers.filter((l) => l.visible).slice(0, 8);
    rows = Math.max(2, activeLayers.length + 1);
    grid.push(['LAYER', 'LINETYPE', 'LWT (mm)']);
    if (activeLayers.length === 0) {
      grid.push(['0', 'Continuous', '0.25']);
    } else {
      activeLayers.forEach((l) => {
        grid.push([l.name, l.linetype, l.lineweight.toFixed(2)]);
      });
    }
  } else {
    const blockNames = Object.keys(doc.blocks || {}).sort().slice(0, 8);
    rows = Math.max(2, blockNames.length + 1);
    grid.push(['SYMBOL / BLOCK', 'COUNT', 'CATEGORY']);
    if (blockNames.length === 0) {
      grid.push(['(No blocks)', '0', '—']);
    } else {
      blockNames.forEach((bn) => {
        const count = doc.entities.filter((e) => e.type === 'blockref' && e.blockName === bn).length;
        const cat = doc.blocks[bn]?.category || 'General';
        grid.push([bn, String(count), cat]);
      });
    }
  }

  return {
    id: createId('tbl'),
    type: 'table',
    layerId,
    color: '#0f172a',
    linetype: 'Continuous',
    lineweight: 0.25,
    transparency: 0,
    position: { x: originPaperMm.x, y: originPaperMm.y },
    rows,
    cols,
    colWidths: [42, 28, 28],
    rowHeights: Array.from({ length: rows }, () => 7),
    textHeight: 2.5,
    headerRow: true,
    cells: grid,
  };
}

export function buildCreatedLayoutViewport(
  kind: CreatedViewKind,
  layout: Pick<LayoutTab, 'paperSize' | 'orientation' | 'viewports'>,
  doc: DrawingDocument
): PaperViewport {
  const baseDims = PAPER_DIMENSIONS_MM[layout.paperSize] || PAPER_DIMENSIONS_MM.A3;
  const sheetW = layout.orientation === 'landscape' ? baseDims.height : baseDims.width;
  const sheetH = layout.orientation === 'landscape' ? baseDims.width : baseDims.height;

  const bbox = getDocumentBBox(doc.entities, doc.blocks);
  const center: Point2D = bbox
    ? { x: (bbox.minX + bbox.maxX) / 2, y: (bbox.minY + bbox.maxY) / 2 }
    : { x: 0, y: 0 };
  const modelW = bbox ? Math.max(10, bbox.maxX - bbox.minX) : 1000;
  const modelH = bbox ? Math.max(10, bbox.maxY - bbox.minY) : 1000;

  const margin = 18;
  const primary = layout.viewports[0];

  if (kind === 'base') {
    const w = Math.min(sheetW * 0.48, Math.max(90, sheetW - margin * 2));
    const h = Math.min(sheetH * 0.56, Math.max(70, sheetH - margin * 2 - 24));
    const scale = Math.max(1e-5, Math.min((w * 0.84) / modelW, (h * 0.84) / modelH));
    return {
      id: createId('vp'),
      name: `Base View ${layout.viewports.length + 1}`,
      x: margin,
      y: margin,
      width: Math.round(w),
      height: Math.round(h),
      modelCenter: center,
      modelScale: scale,
      annoScaleRatio: computeRatioDenominator(scale),
      locked: false,
      showBorder: true,
      viewType: 'base',
    };
  }

  if (kind === 'projected') {
    const w = primary ? Math.min(primary.width, Math.max(60, sheetW - primary.x - primary.width - margin - 8)) : Math.round((sheetW - margin * 3) * 0.44);
    const h = primary ? primary.height : Math.round((sheetH - margin * 2) * 0.5);
    const px = primary && primary.x + primary.width + 8 + w <= sheetW - margin ? primary.x + primary.width + 8 : sheetW - margin - Math.max(70, w);
    const py = primary ? primary.y : margin;
    const scale = primary ? primary.modelScale : Math.max(1e-5, Math.min((w * 0.84) / modelW, (h * 0.84) / modelH));
    return {
      id: createId('vp'),
      name: `Projected ${layout.viewports.length + 1}`,
      x: Math.round(px),
      y: Math.round(py),
      width: Math.max(70, Math.round(w)),
      height: Math.max(60, Math.round(h)),
      modelCenter: center,
      modelScale: scale,
      annoScaleRatio: computeRatioDenominator(scale),
      locked: false,
      showBorder: true,
      viewType: 'projected',
    };
  }

  if (kind === 'section') {
    const w = Math.round((sheetW - margin * 3) * 0.44);
    const h = Math.round((sheetH - margin * 2 - 24) * 0.42);
    const x = Math.round(sheetW - margin - w);
    const y = Math.round(sheetH - margin - h - 26);
    const scale = primary ? primary.modelScale * 1.25 : 0.025;
    return {
      id: createId('vp'),
      name: `Section A-A`,
      x,
      y: Math.max(margin, y),
      width: Math.max(70, w),
      height: Math.max(55, h),
      modelCenter: center,
      modelScale: scale,
      annoScaleRatio: computeRatioDenominator(scale),
      locked: false,
      showBorder: true,
      viewType: 'section',
    };
  }

  // Detail (enlarged 2x)
  const w = Math.round(Math.min(110, (sheetW - margin * 2) * 0.34));
  const h = Math.round(Math.min(90, (sheetH - margin * 2) * 0.34));
  const scale = primary ? primary.modelScale * 2 : 0.04;
  return {
    id: createId('vp'),
    name: `Detail B (2x)`,
    x: Math.round(sheetW - margin - w),
    y: margin,
    width: Math.max(60, w),
    height: Math.max(55, h),
    modelCenter: center,
    modelScale: scale,
    annoScaleRatio: computeRatioDenominator(scale),
    locked: false,
    showBorder: true,
    viewType: 'detail',
  };
}

export function buildViewportClipPolygon(
  vp: Pick<PaperViewport, 'x' | 'y' | 'width' | 'height'>,
  sheetH: number,
  shape: 'octagonal' | 'chamfer' | 'clear'
): Point2D[] | undefined {
  if (shape === 'clear') return undefined;
  const x1 = vp.x;
  const x2 = vp.x + vp.width;
  const yTop = sheetH - vp.y;
  const yBot = sheetH - (vp.y + vp.height);
  const cx = (x1 + x2) / 2;
  const cy = (yBot + yTop) / 2;

  if (shape === 'chamfer') {
    const ch = Math.min(vp.width, vp.height) * 0.16;
    return [
      { x: x1 + ch, y: yTop },
      { x: x2 - ch, y: yTop },
      { x: x2, y: yTop - ch },
      { x: x2, y: yBot + ch },
      { x: x2 - ch, y: yBot },
      { x: x1 + ch, y: yBot },
      { x: x1, y: yBot + ch },
      { x: x1, y: yTop - ch },
    ];
  }

  // Octagonal circular/oval-like clip boundary
  const rx = vp.width * 0.49;
  const ry = vp.height * 0.49;
  const pts: Point2D[] = [];
  const segs = 24;
  for (let i = 0; i < segs; i++) {
    const a = (i * Math.PI * 2) / segs;
    pts.push({
      x: cx + rx * Math.cos(a),
      y: cy + ry * Math.sin(a),
    });
  }
  return pts;
}
