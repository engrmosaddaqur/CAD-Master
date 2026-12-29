import {
  arcSweep,
  computeDimensionMeasurement,
  degToRad,
  dist,
  formatDimensionText,
  getCachedEntityBBox,
  getDimensionGeometry,
  getDocumentBBox,
  getEntityBBox,
  getEntityGrips,
  getLinetypeDashPattern,
  getMLineEdges,
  getPolygonVertices,
  getRectVertices,
  getSplinePoints,
  pointInPolygon,
  polarPoint,
  radToDeg,
  resolveEffectiveDimStyle,
  resolveEntityAnnoScaleFactor,
  screenToWorld,
  shouldDisplayAnnotativeEntity,
  transformEntityForBlock,
  worldToScreen,
} from './math';
import {
  compileHatchDefinitionLines,
  getHatchPatternMeta,
  resolveGradientStops,
} from './hatchPatterns';
import { getCachedSpatialIndex } from './spatialIndex';
import { buildTagShapePolygon, computeLeaderLayout } from './leaderGeometry';
import { buildArrowheadPrimitives } from './arrowheads';
import { getTableGridAndTextGeometry, tessellatePolylinePoints } from './drawingTools';
import { getShxFont, layoutShxGlyphRuns } from './shxFont';
import { getVisibleBlockEntitiesForRef } from './advancedDrafting';
import { PAPER_DIMENSIONS_MM } from './pdfPrint';
import { formatViewportScaleLabel } from './multiViewport';
import type { CadCursorMode } from './commands';
import { formatAngleValue, formatLinearValue } from './units';
import { parseMTextRichLines } from './dwgNativeSupport';
import type {
  BBox,
  CadEntity,
  ComplexLinetypeElement,
  DimensionArrowStyle,
  DimensionEntity,
  DimensionStyle,
  DraftingSettings,
  DrawingDocument,
  Layer,
  LayoutTab,
  LinetypeName,
  PaperViewport,
  Point2D,
  SnapResult,
  TextStyle,
  ViewportCamera,
  VisualStyleId,
} from './types';

export interface RenderTransientState {
  selectedIds: Set<string>;
  hoveredId: string | null;
  highlightIds?: Set<string>;
  hiddenEntityIds?: ReadonlySet<string>;
  subtractMode?: boolean;
  cursorWorld: Point2D | null;
  cursorScreen: Point2D | null;
  snapResult: SnapResult | null;
  selectionBox: { startScreen: Point2D; currentScreen: Point2D; subtract?: boolean } | null;
  selectionLasso?: { pointsScreen: Point2D[]; isCrossing: boolean; subtract?: boolean } | null;
  selectionPolygon?: { pointsWorld: Point2D[]; cursorWorld: Point2D; isCrossing: boolean; subtract?: boolean } | null;
  overlapCount?: number;
  previewEntities: CadEntity[];
  activePrompt?: string;
  basePoint?: Point2D | null;
  hotGrip?: { entityId: string; gripIndex: number } | null;
  activeGripOrigin?: Point2D | null;
  activeGripTarget?: Point2D | null;
  showCrosshair: boolean;
  touchAnchorScreen?: Point2D | null;
  touchCrosshairMode?: boolean;
  searchHighlightWorld?: Point2D | null;
  searchPingActive?: boolean;
  cursorMode?: CadCursorMode;
  activeCommandId?: string | null;
  cursorBadge?: string | null;
  activeViewportId?: string | null;
  selectedViewportId?: string | null;
  hotViewportGrip?: { viewportId: string; gripIndex: number } | null;
  isPanning?: boolean;
  hoveredLeaderArm?: {
    entityId: string;
    armIndex: number; // -1 = whole leader, 0 = primary, 1..N = branches
    progress: number; // 0..1 eased hover transition
    mode?: 'hover' | 'select' | 'add' | 'remove' | 'edit';
  } | null;
  editingLeaderId?: string | null;
  animTimeMs?: number;
  reducedMotion?: boolean;
}

export function getPaperSheetSizeMm(layout: Pick<LayoutTab, 'paperSize' | 'orientation'>): {
  width: number;
  height: number;
} {
  const base = PAPER_DIMENSIONS_MM[layout.paperSize] || PAPER_DIMENSIONS_MM.A3;
  return layout.orientation === 'landscape'
    ? { width: base.height, height: base.width }
    : { width: base.width, height: base.height };
}

export function getPaperSheetFitCamera(
  layout: Pick<LayoutTab, 'paperSize' | 'orientation'>,
  viewW: number,
  viewH: number,
  paddingPx = 28
): ViewportCamera {
  const { width: sheetW, height: sheetH } = getPaperSheetSizeMm(layout);
  const availW = Math.max(40, viewW - paddingPx * 2);
  const availH = Math.max(40, viewH - paddingPx * 2);
  const zoom = Math.max(0.05, Math.min(availW / sheetW, availH / sheetH));
  return {
    zoom,
    panX: (viewW - sheetW * zoom) / 2,
    panY: (viewH + sheetH * zoom) / 2,
  };
}

export function getViewportWorldBounds(vp: PaperViewport, sheetH: number): BBox {
  return {
    minX: vp.x,
    maxX: vp.x + vp.width,
    minY: sheetH - (vp.y + vp.height),
    maxY: sheetH - vp.y,
  };
}

export function getViewportScreenRect(
  vp: PaperViewport,
  sheetH: number,
  paperCamera: ViewportCamera
): { x: number; y: number; width: number; height: number } {
  return {
    x: paperCamera.panX + vp.x * paperCamera.zoom,
    y: paperCamera.panY - (sheetH - vp.y) * paperCamera.zoom,
    width: vp.width * paperCamera.zoom,
    height: vp.height * paperCamera.zoom,
  };
}

export function getViewportModelCamera(
  vp: PaperViewport,
  sheetH: number,
  paperCamera: ViewportCamera
): ViewportCamera {
  const rect = getViewportScreenRect(vp, sheetH, paperCamera);
  const zoom = Math.max(1e-10, vp.modelScale * paperCamera.zoom);
  return {
    zoom,
    panX: rect.x + rect.width / 2 - vp.modelCenter.x * zoom,
    panY: rect.y + rect.height / 2 + vp.modelCenter.y * zoom,
  };
}

export function getPaperViewportGrips(vp: PaperViewport, sheetH: number): Point2D[] {
  const b = getViewportWorldBounds(vp, sheetH);
  return [
    { x: b.minX, y: b.maxY }, // 0: Top-Left
    { x: b.maxX, y: b.maxY }, // 1: Top-Right
    { x: b.maxX, y: b.minY }, // 2: Bottom-Right
    { x: b.minX, y: b.minY }, // 3: Bottom-Left
    { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 }, // 4: Center move
  ];
}

function pointInPolygon2D(pt: Point2D, poly: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi === 0 ? 1e-12 : yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distPointToSegment2D(pt: Point2D, a: Point2D, b: Point2D): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-12) return Math.hypot(pt.x - a.x, pt.y - a.y);
  const t = Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / lenSq));
  return Math.hypot(pt.x - (a.x + t * dx), pt.y - (a.y + t * dy));
}

export function updatePaperViewportGrip(
  vp: PaperViewport,
  gripIndex: number,
  worldPt: Point2D,
  sheetH: number
): PaperViewport {
  const minSize = 10;
  if (gripIndex === 4) {
    const nextX = worldPt.x - vp.width / 2;
    const nextY = sheetH - (worldPt.y + vp.height / 2);
    const dx = nextX - vp.x;
    const dy = -(nextY - vp.y);
    return {
      ...vp,
      x: nextX,
      y: nextY,
      clipPolygon:
        vp.clipPolygon && vp.clipPolygon.length >= 3
          ? vp.clipPolygon.map((p) => ({ x: p.x + dx, y: p.y + dy }))
          : vp.clipPolygon,
    };
  }
  const b = getViewportWorldBounds(vp, sheetH);
  let minX = b.minX;
  let maxX = b.maxX;
  let minY = b.minY;
  let maxY = b.maxY;
  if (gripIndex === 0) {
    minX = Math.min(worldPt.x, maxX - minSize);
    maxY = Math.max(worldPt.y, minY + minSize);
  } else if (gripIndex === 1) {
    maxX = Math.max(worldPt.x, minX + minSize);
    maxY = Math.max(worldPt.y, minY + minSize);
  } else if (gripIndex === 2) {
    maxX = Math.max(worldPt.x, minX + minSize);
    minY = Math.min(worldPt.y, maxY - minSize);
  } else if (gripIndex === 3) {
    minX = Math.min(worldPt.x, maxX - minSize);
    minY = Math.min(worldPt.y, maxY - minSize);
  }
  const nextWidth = Math.max(minSize, maxX - minX);
  const nextHeight = Math.max(minSize, maxY - minY);
  const oldW = Math.max(1e-6, b.maxX - b.minX);
  const oldH = Math.max(1e-6, b.maxY - b.minY);
  const nextClipPolygon =
    vp.clipPolygon && vp.clipPolygon.length >= 3
      ? vp.clipPolygon.map((p) => ({
          x: minX + ((p.x - b.minX) / oldW) * nextWidth,
          y: minY + ((p.y - b.minY) / oldH) * nextHeight,
        }))
      : vp.clipPolygon;
  return {
    ...vp,
    x: minX,
    y: sheetH - maxY,
    width: nextWidth,
    height: nextHeight,
    clipPolygon: nextClipPolygon,
  };
}

export function findViewportAtPaperWorldPoint(
  worldPt: Point2D,
  layout: LayoutTab,
  sheetH: number
): PaperViewport | null {
  for (let i = layout.viewports.length - 1; i >= 0; i--) {
    const vp = layout.viewports[i];
    if (vp.clipPolygon && vp.clipPolygon.length >= 3) {
      if (pointInPolygon2D(worldPt, vp.clipPolygon)) {
        return vp;
      }
      continue;
    }
    const b = getViewportWorldBounds(vp, sheetH);
    if (worldPt.x >= b.minX && worldPt.x <= b.maxX && worldPt.y >= b.minY && worldPt.y <= b.maxY) {
      return vp;
    }
  }
  return null;
}

export function hitTestPaperViewportBorder(
  worldPt: Point2D,
  layout: LayoutTab,
  sheetH: number,
  toleranceWorld: number
): PaperViewport | null {
  for (let i = layout.viewports.length - 1; i >= 0; i--) {
    const vp = layout.viewports[i];
    if (vp.clipPolygon && vp.clipPolygon.length >= 3) {
      const poly = vp.clipPolygon;
      for (let pi = 0; pi < poly.length; pi++) {
        const a = poly[pi];
        const bPt = poly[(pi + 1) % poly.length];
        if (distPointToSegment2D(worldPt, a, bPt) <= toleranceWorld) {
          return vp;
        }
      }
      continue;
    }
    const b = getViewportWorldBounds(vp, sheetH);
    const inXSpan = worldPt.x >= b.minX - toleranceWorld && worldPt.x <= b.maxX + toleranceWorld;
    const inYSpan = worldPt.y >= b.minY - toleranceWorld && worldPt.y <= b.maxY + toleranceWorld;
    const nearLeftRight = inYSpan && (Math.abs(worldPt.x - b.minX) <= toleranceWorld || Math.abs(worldPt.x - b.maxX) <= toleranceWorld);
    const nearTopBot = inXSpan && (Math.abs(worldPt.y - b.minY) <= toleranceWorld || Math.abs(worldPt.y - b.maxY) <= toleranceWorld);
    if (nearLeftRight || nearTopBot) {
      return vp;
    }
  }
  return null;
}

interface StaticRenderCacheEntry {
  offscreen: HTMLCanvasElement;
  key: string;
  docRef: DrawingDocument;
  camera: ViewportCamera;
  isModel: boolean;
  isFastLod: boolean;
}

const STATIC_SCENE_CACHE = new WeakMap<HTMLCanvasElement, StaticRenderCacheEntry>();
const ENTITY_ID_MAP_CACHE = new WeakMap<CadEntity[], Map<string, CadEntity>>();

function getEntityByIdMap(entities: CadEntity[]): Map<string, CadEntity> {
  let map = ENTITY_ID_MAP_CACHE.get(entities);
  if (!map || map.size !== entities.length) {
    map = new Map<string, CadEntity>();
    for (let i = 0; i < entities.length; i++) {
      map.set(entities[i].id, entities[i]);
    }
    ENTITY_ID_MAP_CACHE.set(entities, map);
  }
  return map;
}

export function isLightHexColor(hex?: string): boolean {
  if (!hex || !hex.startsWith('#')) return false;
  let normalized = hex.slice(1);
  if (normalized.length === 3) {
    normalized = normalized
      .split('')
      .map((ch) => ch + ch)
      .join('');
  }
  if (normalized.length < 6) return false;
  const r = parseInt(normalized.slice(0, 2), 16);
  const g = parseInt(normalized.slice(2, 4), 16);
  const b = parseInt(normalized.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62;
}

export function resolveEntityTransparency(
  ent: Pick<CadEntity, 'transparency'>,
  layer?: Layer,
  fallbackTransparency = 0
): number {
  const raw =
    ent.transparency > 0
      ? ent.transparency
      : layer && layer.transparency > 0
        ? layer.transparency
        : fallbackTransparency;
  return Math.max(0, Math.min(90, raw || 0));
}

export function resolveEntityAlpha(
  ent: Pick<CadEntity, 'transparency'>,
  layer?: Layer,
  fallbackTransparency = 0
): number {
  const trans = resolveEntityTransparency(ent, layer, fallbackTransparency);
  return Math.max(0.1, 1 - trans / 100);
}

function getLineDash(lt: LinetypeName, scale = 1): number[] {
  const s = Math.max(0.45, Math.min(3.5, scale));
  switch (lt) {
    case 'Dashed':
      return [8 * s, 4 * s];
    case 'Hidden':
      return [4.5 * s, 3 * s];
    case 'Center':
      return [14 * s, 3.5 * s, 3.5 * s, 3.5 * s];
    case 'DashDot':
      return [11 * s, 3 * s, 1.8 * s, 3 * s];
    case 'Phantom':
      return [16 * s, 3.5 * s, 2.5 * s, 3.5 * s, 2.5 * s, 3.5 * s];
    default:
      return [];
  }
}

function resolveScreenLineDash(
  ent: CadEntity,
  lt: LinetypeName,
  doc: DrawingDocument,
  layer: Layer | undefined,
  camera: ViewportCamera
): number[] {
  const rawLtName =
    ent.linetype === 'BYLAYER' || ent.linetype === 'BYBLOCK'
      ? layer?.rawLinetype || ''
      : ent.rawLinetype || '';
  if (lt === 'Continuous' && !rawLtName) return [];

  const totalScale = (doc.settings.ltscale || 1) * (ent.linetypeScale || 1);
  const pattern = rawLtName ? doc.linetypes?.[rawLtName.toUpperCase()] : undefined;

  if (pattern && pattern.length > 0 && pattern.some((v) => v < -1e-4)) {
    const absPx = pattern.map((v) => Math.abs(v) * totalScale * camera.zoom);
    const maxNonZero = Math.max(...absPx, 0);
    if (maxNonZero > 0) {
      const norm = maxNonZero < 4 ? 7 / maxNonZero : maxNonZero > 26 ? 18 / maxNonZero : 1;
      const out: number[] = [];
      for (const el of pattern) {
        if (!Number.isFinite(el)) continue;
        const isGap = el < -1e-4;
        const px =
          Math.abs(el) <= 1e-4
            ? 1.5
            : Math.max(isGap ? 2.0 : 1.5, Math.min(isGap ? 16 : 22, Math.abs(el) * totalScale * camera.zoom * norm));
        if (out.length === 0 && isGap) continue;
        // Merge consecutive dashes or consecutive gaps cleanly
        const lastWasGap = out.length % 2 === 0 && out.length > 0;
        if ((isGap && !lastWasGap) || (!isGap && lastWasGap)) {
          out.push(px);
        } else if (out.length === 0) {
          out.push(px);
        } else {
          out[out.length - 1] += px;
        }
      }
      if (out.length % 2 === 1) out.push(3.5);
      if (out.length >= 2) return out;
    }
  }

  // Custom LTYPE Manager definitions
  const customPattern = getLinetypeDashPattern(doc, ent, layer);
  if (customPattern.length >= 2) {
    const scaleFactor = Math.max(0.45, Math.min(3.5, totalScale));
    return customPattern.map((v) => Math.max(1.2, Math.min(28, v * scaleFactor)));
  }

  return getLineDash(lt, totalScale * Math.max(0.75, Math.min(1.5, camera.zoom > 0.2 ? 1 : 0.85)));
}

function drawComplexLinetypeOverlay(
  ctx: CanvasRenderingContext2D,
  screenPts: Point2D[],
  closed: boolean,
  elements: ComplexLinetypeElement[],
  totalScale: number,
  zoom: number,
  color: string
): void {
  const glyphs = elements.filter((el) => el.text || el.shapeGlyph);
  if (glyphs.length === 0 || screenPts.length < 2) return;

  const periodWorld = elements.reduce((sum, el) => sum + Math.max(0.01, Math.abs(el.length)), 0);
  const periodPx = periodWorld * Math.max(0.1, totalScale) * zoom;
  if (periodPx < 16) return;

  const stepPx = Math.max(24, Math.min(220, periodPx));
  const segCount = closed ? screenPts.length : screenPts.length - 1;
  ctx.save();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  let distAcc = stepPx * 0.5;
  let glyphIdx = 0;
  let drawn = 0;
  const maxGlyphs = 180;

  for (let i = 0; i < segCount && drawn < maxGlyphs; i++) {
    const a = screenPts[i];
    const b = screenPts[(i + 1) % screenPts.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const segLen = Math.hypot(dx, dy);
    if (segLen < stepPx * 0.35) continue;
    const angle = Math.atan2(dy, dx);
    let pos = distAcc;
    while (pos < segLen && drawn < maxGlyphs) {
      const g = glyphs[glyphIdx % glyphs.length];
      glyphIdx++;
      const t = pos / segLen;
      const px = a.x + dx * t;
      const py = a.y + dy * t;
      const label = g.text || g.shapeGlyph || '';
      const fontPx = Math.max(7, Math.min(16, (g.scale || 1) * Math.max(8, Math.min(12, stepPx * 0.16))));
      const rot = g.absoluteRotation
        ? -(g.rotation || 0)
        : Math.abs(angle) > Math.PI / 2
          ? angle + Math.PI
          : angle;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.font = `600 ${fontPx}px "JetBrains Mono", monospace`;
      ctx.fillText(label, 0, 0);
      ctx.restore();
      drawn++;
      pos += stepPx;
    }
    distAcc = Math.max(stepPx * 0.25, pos - segLen);
  }
  ctx.restore();
}

export function resolveVisualStyleBg(doc: DrawingDocument, styleOverride?: VisualStyleId): string {
  const vs = styleOverride || doc.settings.visualStyle || '2d_wireframe';
  if (doc.activeLayoutId !== 'model' && isLightHexColor(doc.settings.backgroundColor || '')) {
    return doc.settings.backgroundColor || '#ffffff';
  }
  if (vs === 'technical_blueprint') return '#0b2545';
  if (vs === 'high_contrast') return '#000000';
  return doc.settings.backgroundColor || '#000000';
}

export function resolvePaperBackgroundColor(doc: DrawingDocument): string {
  return doc.settings.paperBackgroundColor || '#2b303a';
}

export function resolvePaperSheetColor(doc: DrawingDocument): string {
  return doc.settings.paperSheetColor || '#ffffff';
}

export function resolveViewportBackgroundColor(_doc: DrawingDocument, _vp: PaperViewport): string {
  return '#ffffff';
}

export function resolveViewportDoc(doc: DrawingDocument, vp: PaperViewport): DrawingDocument {
  const effectiveStyle = vp.visualStyle || doc.settings.visualStyle || '2d_wireframe';
  const effectiveBg = resolveViewportBackgroundColor(doc, vp);
  const effectiveAnnoRatio =
    vp.annoScaleRatio && vp.annoScaleRatio > 0
      ? vp.annoScaleRatio
      : vp.modelScale > 0
        ? Math.max(0.1, Math.round((1 / vp.modelScale) * 100) / 100)
        : doc.settings.annoScaleRatio || 1;
  const effectiveAnnoLabel = formatViewportScaleLabel(1 / effectiveAnnoRatio);
  return {
    ...doc,
    settings: {
      ...doc.settings,
      visualStyle: effectiveStyle,
      backgroundColor: effectiveBg,
      annoScaleRatio: effectiveAnnoRatio,
      annoScale: effectiveAnnoLabel,
    },
  };
}

function applyVisualStyleColor(hex: string, visualStyle: VisualStyleId | undefined, lightBg: boolean): string {
  if (!visualStyle || visualStyle === '2d_wireframe' || visualStyle === 'shaded_fills' || visualStyle === 'xray') {
    return hex;
  }
  if (visualStyle === 'technical_blueprint') {
    const low = hex.toLowerCase();
    if (lightBg) {
      if (low === '#ffffff' || low === '#000000' || low === '#111827') return '#0c4a6e';
      return hex;
    }
    if (low === '#ffffff' || low === '#000000' || low === '#111827') return '#e0f2fe';
    return hex;
  }
  if (visualStyle === 'monochrome_cad') {
    if (!hex.startsWith('#') || hex.length < 7) return lightBg ? '#0f172a' : '#e2e8f0';
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    let lum = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    if (lightBg) lum = Math.min(110, Math.round(lum * 0.45));
    else lum = Math.max(165, lum);
    const hx = lum.toString(16).padStart(2, '0');
    return `#${hx}${hx}${hx}`;
  }
  if (visualStyle === 'high_contrast') {
    const low = hex.toLowerCase();
    if (!lightBg && (low === '#94a3b8' || low === '#64748b' || low === '#475569')) return '#ffffff';
    return hex;
  }
  return hex;
}

export function resolveColor(
  ent: CadEntity,
  layer: Layer | undefined,
  isSelected: boolean,
  selColor: string,
  lightBg = false,
  visualStyle?: VisualStyleId
): string {
  if (isSelected) return selColor;
  const raw =
    ent.color && ent.color !== 'BYLAYER' && ent.color !== 'BYBLOCK'
      ? ent.color
      : layer?.color || '#ffffff';
  const low = raw.toLowerCase();
  let resolved = raw;
  if (lightBg) {
    // Only remap AutoCAD Color 7 (default pure white) to crisp dark ink on white viewport/paper;
    // every object keeps its own explicit or ByLayer color!
    if (low === '#ffffff' || low === '#fff') resolved = '#111827';
  } else if (low === '#000000' || low === '#000') {
    resolved = '#ffffff';
  }
  return applyVisualStyleColor(resolved, visualStyle, lightBg);
}

function resolveLineWidth(
  ent: CadEntity,
  layer: Layer | undefined,
  showLwt: boolean,
  isSelected: boolean,
  visualStyle?: VisualStyleId
): number {
  const boost = visualStyle === 'high_contrast' ? 0.4 : 0;
  if (!showLwt) return (isSelected ? 1.85 : 0.95) + boost;
  const lw = ent.lineweight > 0 ? ent.lineweight : layer?.lineweight ?? 0.25;
  return Math.max(0.75, Math.min(2.6, 0.7 + lw * 1.15 + (isSelected ? 0.65 : 0))) + boost;
}

function makePaperContrastDoc(
  doc: DrawingDocument,
  paperEntities: CadEntity[],
  sheetBg = resolvePaperSheetColor(doc)
): DrawingDocument {
  const sheetIsLight = isLightHexColor(sheetBg);
  const remapHex = (hex: string): string => {
    const low = (hex || '').toLowerCase();
    if (sheetIsLight) {
      return low === '#ffffff' || low === '#fff' ? '#0f172a' : hex;
    }
    return low === '#0f172a' || low === '#000000' || low === '#000' || low === '#111827'
      ? '#f8fafc'
      : hex;
  };
  const contrastLayers = doc.layers.map((l) => ({ ...l, color: remapHex(l.color) }));
  const contrastEnts = paperEntities.map((pe) => ({ ...pe, color: remapHex(pe.color) }));
  return {
    ...doc,
    layers: contrastLayers,
    entities: contrastEnts,
    settings: { ...doc.settings, backgroundColor: sheetBg },
  };
}

interface LeaderAnimContext {
  hoveredLeaderArm?: RenderTransientState['hoveredLeaderArm'];
  editingLeaderId?: string | null;
  animTimeMs: number;
  reducedMotion: boolean;
}

function drawHighlightedOverlayEntities(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  doc: DrawingDocument,
  camera: ViewportCamera,
  transient: RenderTransientState,
  hiddenLayerIds?: ReadonlySet<string>
) {
  const showPreview = doc.settings.selectionPreview !== false;
  const hoveredId = showPreview ? transient.hoveredId : null;
  const hlIds = transient.highlightIds;
  const hoveredArmEntityId =
    transient.hoveredLeaderArm && transient.hoveredLeaderArm.progress > 0.01
      ? transient.hoveredLeaderArm.entityId
      : null;
  const editingLeaderId = transient.editingLeaderId || null;
  if (!hoveredId && !hoveredArmEntityId && !editingLeaderId && (!hlIds || hlIds.size === 0)) return;
  const layerMap = new Map(doc.layers.map((l) => [l.id, l]));
  const dimMap = new Map(doc.dimStyles.map((s) => [s.id, s]));
  const textStyleMap = new Map(doc.textStyles.map((ts) => [ts.id, ts]));
  const allowGlow = !transient.isPanning && doc.entities.length <= 2000;
  const leaderAnimCtx: LeaderAnimContext = {
    hoveredLeaderArm: transient.hoveredLeaderArm,
    editingLeaderId,
    animTimeMs: transient.animTimeMs || 0,
    reducedMotion: Boolean(transient.reducedMotion),
  };

  const drawOverlayCandidate = (ent: CadEntity) => {
    if (transient.hiddenEntityIds?.has(ent.id)) return;
    if (hiddenLayerIds?.has(ent.layerId)) return;
    const layer = layerMap.get(ent.layerId);
    if (layer && (!layer.visible || layer.frozen)) return;
    const isSelected = transient.selectedIds.has(ent.id);
    const isDirectHover = hoveredId === ent.id || Boolean(hlIds?.has(ent.id));
    const isSubtractHighlight = Boolean(transient.subtractMode && isDirectHover);
    drawEntity(
      ctx,
      ent,
      doc,
      layerMap,
      dimMap,
      camera,
      isSelected,
      isDirectHover,
      width,
      height,
      0,
      undefined,
      allowGlow,
      0,
      false,
      textStyleMap,
      ent.type === 'leader' ? leaderAnimCtx : undefined,
      isSubtractHighlight
    );
  };

  const targetCount =
    (hoveredId ? 1 : 0) +
    (hoveredArmEntityId ? 1 : 0) +
    (editingLeaderId ? 1 : 0) +
    (hlIds?.size ?? 0);
  if (doc.entities.length > 300 && targetCount <= 800) {
    const byId = getEntityByIdMap(doc.entities);
    const drawn = new Set<string>();
    const candidateIds = [hoveredId, hoveredArmEntityId, editingLeaderId];
    for (const cid of candidateIds) {
      if (!cid || drawn.has(cid)) continue;
      const ent = byId.get(cid);
      if (ent) {
        drawn.add(ent.id);
        drawOverlayCandidate(ent);
      }
    }
    if (hlIds) {
      for (const id of hlIds) {
        if (drawn.has(id)) continue;
        const ent = byId.get(id);
        if (ent) {
          drawn.add(id);
          drawOverlayCandidate(ent);
        }
      }
    }
    return;
  }

  for (const ent of doc.entities) {
    const isHovered =
      hoveredId === ent.id ||
      hoveredArmEntityId === ent.id ||
      editingLeaderId === ent.id ||
      Boolean(hlIds?.has(ent.id));
    if (!isHovered) continue;
    drawOverlayCandidate(ent);
  }
}

export function renderCadViewport(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  dpr: number,
  doc: DrawingDocument,
  camera: ViewportCamera,
  transient: RenderTransientState
) {
  ctx.save();
  ctx.scale(dpr, dpr);

  const activeLayout = doc.layouts.find((l) => l.id === doc.activeLayoutId) || doc.layouts[0];
  const isModel = !activeLayout || activeLayout.isModel;
  const activeVp =
    !isModel && transient.activeViewportId
      ? activeLayout.viewports.find((vp) => vp.id === transient.activeViewportId) || null
      : null;

  const bgColor = isModel ? resolveVisualStyleBg(doc) : resolvePaperBackgroundColor(doc);
  const sheetBg = resolvePaperSheetColor(doc);
  const lightBg = isModel ? isLightHexColor(bgColor) : isLightHexColor(sheetBg);

  // Offscreen static scene cache (invalidates only on doc/camera/selection/settings change, never on cursor/hover/snap/preview)
  const canUseOffscreen =
    typeof document !== 'undefined' &&
    Boolean(ctx.canvas) &&
    width > 0 &&
    height > 0;
  const canUseCache = canUseOffscreen && !transient.isPanning;

  const selectedKey =
    transient.selectedIds.size === 0
      ? ''
      : transient.selectedIds.size <= 120
        ? Array.from(transient.selectedIds).join(',')
        : `N:${transient.selectedIds.size}`;
  const layerSig = doc.layers
    .map((l) => `${l.id}:${l.color}:${l.transparency}:${l.visible ? 1 : 0}:${l.frozen ? 1 : 0}`)
    .join(',');
  const layoutSig =
    !isModel && activeLayout
      ? [
          activeLayout.paperSize,
          activeLayout.orientation,
          activeLayout.showTitleBlock !== false ? 1 : 0,
          activeLayout.titleBlock?.projectTitle || '',
          activeLayout.titleBlock?.drawingTitle || '',
          activeLayout.titleBlock?.drawingNo || '',
          activeLayout.titleBlock?.revision || '',
          activeLayout.titleBlock?.scaleLabel || '',
          sheetBg,
          activeLayout.viewports
            .map(
              (v) =>
                `${v.id}:${v.name || ''}:${v.x.toFixed(2)},${v.y.toFixed(2)},${v.width.toFixed(2)},${v.height.toFixed(2)}:${v.modelCenter.x.toFixed(3)},${v.modelCenter.y.toFixed(3)}:${v.modelScale.toPrecision(10)}:${v.annoScaleRatio ?? ''}:${v.visualStyle || ''}:${v.backgroundColor || ''}:${v.showBorder !== false ? 1 : 0}:${v.showGrid ?? ''}:${v.on !== false ? 1 : 0}:${v.twistAngle ?? 0}:${v.mapMode || ''}:${v.showCoordGrid ? 1 : 0}:${v.locked ? 1 : 0}:${(v.hiddenLayerIds || []).join(',')}:${(v.clipPolygon || []).map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(',')}`
            )
            .join(';'),
          activeLayout.paperEntities?.length ?? 0,
        ].join('~')
      : '';
  const staticKey = canUseOffscreen
    ? [
        width,
        height,
        dpr,
        doc.activeLayoutId,
        activeVp?.id || '',
        transient.selectedViewportId || '',
        bgColor,
        layerSig,
        doc.settings.grid ? 1 : 0,
        doc.settings.gridSpacing,
        doc.settings.lineweightDisplay ? 1 : 0,
        doc.settings.ltscale ?? 1,
        doc.settings.pdmode ?? 0,
        doc.settings.pdsize ?? 6,
        doc.settings.limitsVisible ? 1 : 0,
        doc.settings.limitsMin?.x ?? 0,
        doc.settings.limitsMin?.y ?? 0,
        doc.settings.limitsMax?.x ?? 42000,
        doc.settings.limitsMax?.y ?? 29700,
        doc.settings.units,
        doc.settings.precision,
        doc.settings.linearUnitFormat || '',
        doc.settings.selectionColor,
        doc.settings.visualStyle || '2d_wireframe',
        doc.settings.visualStyleFillOpacity ?? 0.14,
        doc.settings.annoScale || '1:1',
        doc.settings.annoScaleRatio ?? 1,
        doc.settings.annoAllVisible !== false ? 1 : 0,
        doc.settings.showMarkups !== false ? 1 : 0,
        doc.settings.ucsIconVisible !== false ? 1 : 0,
        doc.settings.ucsIconAtOrigin !== false ? 1 : 0,
        doc.xrefs?.length ?? 0,
        (doc.xrefs || []).map((x) => `${x.id}:${x.status}:${x.fade}:${x.position.x},${x.position.y}:${x.scaleX},${x.scaleY}:${x.rotation}:${x.clipEnabled ? 1 : 0}`).join(','),
        doc.linetypeDefs?.length ?? 0,
        camera.zoom.toPrecision(12),
        camera.panX.toFixed(2),
        camera.panY.toFixed(2),
        doc.entities.length,
        layoutSig,
        selectedKey,
        transient.hiddenEntityIds ? `H:${transient.hiddenEntityIds.size}:${Array.from(transient.hiddenEntityIds).slice(0, 12).join(',')}` : '',
      ].join('|')
    : '';

  const renderStaticInto = (
    targetCtx: CanvasRenderingContext2D,
    staticTransient: RenderTransientState,
    forceFastLod = false
  ) => {
    targetCtx.fillStyle = bgColor;
    targetCtx.fillRect(0, 0, width, height);
    if (isModel) {
      if (doc.settings.grid) {
        drawGrid(targetCtx, width, height, doc.settings.gridSpacing, camera, lightBg);
      }
      if (doc.settings.limitsVisible && doc.settings.limitsMin && doc.settings.limitsMax) {
        const p1 = worldToScreen(doc.settings.limitsMin, camera);
        const p2 = worldToScreen(doc.settings.limitsMax, camera);
        const rx = Math.min(p1.x, p2.x);
        const ry = Math.min(p1.y, p2.y);
        const rw = Math.abs(p2.x - p1.x);
        const rh = Math.abs(p2.y - p1.y);
        if (rw > 4 && rh > 4) {
          targetCtx.save();
          targetCtx.strokeStyle = lightBg ? 'rgba(2,132,199,0.45)' : 'rgba(56,189,248,0.42)';
          targetCtx.lineWidth = 1;
          targetCtx.setLineDash([6, 4]);
          targetCtx.strokeRect(rx, ry, rw, rh);
          targetCtx.restore();
        }
      }
      if (doc.settings.ucsIconVisible !== false) {
        drawUcsIcon(targetCtx, width, height, camera, lightBg, doc.settings.ucsIconAtOrigin !== false);
      }
      drawDocumentEntities(targetCtx, width, height, doc, camera, staticTransient, undefined, undefined, forceFastLod);
    } else {
      drawPaperSpaceLayout(targetCtx, width, height, doc, activeLayout, camera, staticTransient);
    }
  };

  if (canUseOffscreen && transient.isPanning && isModel && doc.entities.length > 2500 && ctx.canvas) {
    const pw = Math.max(1, Math.round(width * dpr));
    const ph = Math.max(1, Math.round(height * dpr));
    let entry = STATIC_SCENE_CACHE.get(ctx.canvas);
    const sameZoom =
      entry &&
      entry.docRef === doc &&
      entry.isModel &&
      entry.offscreen.width === pw &&
      entry.offscreen.height === ph &&
      Math.abs(camera.zoom - entry.camera.zoom) <= Math.max(1e-18, entry.camera.zoom * 1e-9);

    if (entry && sameZoom) {
      const dx = camera.panX - entry.camera.panX;
      const dy = camera.panY - entry.camera.panY;
      if (Math.abs(dx) <= width * 0.42 && Math.abs(dy) <= height * 0.42) {
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(entry.offscreen, dx, dy, width, height);

        const safeZoom = Math.max(1e-10, camera.zoom);
        const padW = 16 / safeZoom;
        const drawStrip = (sx: number, sy: number, sw: number, sh: number) => {
          if (sw <= 0 || sh <= 0) return;
          ctx.save();
          ctx.beginPath();
          ctx.rect(sx, sy, sw, sh);
          ctx.clip();
          ctx.fillStyle = bgColor;
          ctx.fillRect(sx, sy, sw, sh);
          if (doc.settings.grid) {
            drawGrid(ctx, width, height, doc.settings.gridSpacing, camera, lightBg);
          }
          const tl = screenToWorld({ x: sx, y: sy }, camera);
          const br = screenToWorld({ x: sx + sw, y: sy + sh }, camera);
          const stripBox: BBox = {
            minX: Math.min(tl.x, br.x) - padW,
            minY: Math.min(tl.y, br.y) - padW,
            maxX: Math.max(tl.x, br.x) + padW,
            maxY: Math.max(tl.y, br.y) + padW,
          };
          drawDocumentEntities(ctx, width, height, doc, camera, transient, undefined, stripBox, true);
          ctx.restore();
        };

        if (dx > 0.5) drawStrip(0, 0, Math.ceil(dx) + 2, height);
        else if (dx < -0.5) drawStrip(Math.floor(width + dx) - 2, 0, Math.ceil(-dx) + 2, height);
        if (dy > 0.5) drawStrip(0, 0, width, Math.ceil(dy) + 2);
        else if (dy < -0.5) drawStrip(0, Math.floor(height + dy) - 2, width, Math.ceil(-dy) + 2);
      } else {
        const offscreen = entry.offscreen;
        const offCtx = offscreen.getContext('2d');
        if (offCtx) {
          offCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
          renderStaticInto(offCtx, { ...transient, hoveredId: null, highlightIds: undefined }, true);
          entry = {
            offscreen,
            key: staticKey,
            docRef: doc,
            camera: { ...camera },
            isModel: true,
            isFastLod: true,
          };
          STATIC_SCENE_CACHE.set(ctx.canvas, entry);
          ctx.drawImage(entry.offscreen, 0, 0, width, height);
        } else {
          renderStaticInto(ctx, transient, true);
        }
      }
    } else {
      const offscreen = entry?.offscreen || document.createElement('canvas');
      offscreen.width = pw;
      offscreen.height = ph;
      const offCtx = offscreen.getContext('2d');
      if (offCtx) {
        offCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderStaticInto(
          offCtx,
          { ...transient, hoveredId: null, highlightIds: undefined, hoveredLeaderArm: null, editingLeaderId: null },
          true
        );
        entry = {
          offscreen,
          key: staticKey,
          docRef: doc,
          camera: { ...camera },
          isModel: true,
          isFastLod: true,
        };
        STATIC_SCENE_CACHE.set(ctx.canvas, entry);
        ctx.drawImage(entry.offscreen, 0, 0, width, height);
      } else {
        renderStaticInto(ctx, transient, true);
      }
    }
  } else if (canUseCache && ctx.canvas) {
    let entry = STATIC_SCENE_CACHE.get(ctx.canvas);
    const pw = Math.max(1, Math.round(width * dpr));
    const ph = Math.max(1, Math.round(height * dpr));
    if (
      !entry ||
      entry.isFastLod ||
      entry.key !== staticKey ||
      entry.docRef !== doc ||
      entry.offscreen.width !== pw ||
      entry.offscreen.height !== ph
    ) {
      const offscreen = entry?.offscreen || document.createElement('canvas');
      offscreen.width = pw;
      offscreen.height = ph;
      const offCtx = offscreen.getContext('2d');
      if (offCtx) {
        offCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderStaticInto(offCtx, {
          ...transient,
          hoveredId: null,
          highlightIds: undefined,
          hoveredLeaderArm: null,
          editingLeaderId: null,
        });
        entry = {
          offscreen,
          key: staticKey,
          docRef: doc,
          camera: { ...camera },
          isModel,
          isFastLod: false,
        };
        STATIC_SCENE_CACHE.set(ctx.canvas, entry);
      } else {
        renderStaticInto(ctx, transient);
        entry = undefined;
      }
    }
    if (entry) {
      ctx.drawImage(entry.offscreen, 0, 0, width, height);
      // Draw only hovered/highlighted entity on top of static bitmap
      if (isModel) {
        drawHighlightedOverlayEntities(ctx, width, height, doc, camera, transient);
      } else if (activeVp && activeVp.on !== false) {
        const { height: sheetH } = getPaperSheetSizeMm(activeLayout);
        const vpRect = getViewportScreenRect(activeVp, sheetH, camera);
        const vpCam = getViewportModelCamera(activeVp, sheetH, camera);
        const vpDoc = resolveViewportDoc(doc, activeVp);
        ctx.save();
        ctx.beginPath();
        if (activeVp.clipPolygon && activeVp.clipPolygon.length >= 3) {
          const clipPts = activeVp.clipPolygon.map((pt) => worldToScreen(pt, camera));
          ctx.moveTo(clipPts[0].x, clipPts[0].y);
          for (let ci = 1; ci < clipPts.length; ci++) {
            ctx.lineTo(clipPts[ci].x, clipPts[ci].y);
          }
          ctx.closePath();
        } else {
          ctx.rect(vpRect.x, vpRect.y, vpRect.width, vpRect.height);
        }
        ctx.clip();
        drawHighlightedOverlayEntities(
          ctx,
          width,
          height,
          vpDoc,
          vpCam,
          transient,
          activeVp.hiddenLayerIds?.length ? new Set(activeVp.hiddenLayerIds) : undefined
        );
        ctx.restore();
      } else if (activeLayout.paperEntities && activeLayout.paperEntities.length > 0) {
        const paperDoc = makePaperContrastDoc(doc, activeLayout.paperEntities, sheetBg);
        drawHighlightedOverlayEntities(ctx, width, height, paperDoc, camera, transient);
      }
    }
  } else {
    renderStaticInto(ctx, transient);
  }

  // Active space camera & entity list for transient drafting overlays (Model, MSPACE viewport, or PSPACE sheet)
  let overlayCamera = camera;
  let overlayEntities: CadEntity[] = doc.entities;
  let overlayLightBg = lightBg;
  let clipRect: { x: number; y: number; width: number; height: number } | null = null;
  let clipPolygonScreen: Point2D[] | null = null;
  if (!isModel) {
    const { height: sheetH } = getPaperSheetSizeMm(activeLayout);
    if (activeVp) {
      overlayCamera = getViewportModelCamera(activeVp, sheetH, camera);
      clipRect = getViewportScreenRect(activeVp, sheetH, camera);
      clipPolygonScreen =
        activeVp.clipPolygon && activeVp.clipPolygon.length >= 3
          ? activeVp.clipPolygon.map((pt) => worldToScreen(pt, camera))
          : null;
      overlayLightBg = isLightHexColor(resolveViewportBackgroundColor(doc, activeVp));
    } else {
      overlayEntities = activeLayout.paperEntities || [];
      overlayLightBg = isLightHexColor(sheetBg);
    }
  }

  ctx.save();
  if (clipPolygonScreen) {
    ctx.beginPath();
    ctx.moveTo(clipPolygonScreen[0].x, clipPolygonScreen[0].y);
    for (let ci = 1; ci < clipPolygonScreen.length; ci++) {
      ctx.lineTo(clipPolygonScreen[ci].x, clipPolygonScreen[ci].y);
    }
    ctx.closePath();
    ctx.clip();
  } else if (clipRect) {
    ctx.beginPath();
    ctx.rect(clipRect.x, clipRect.y, clipRect.width, clipRect.height);
    ctx.clip();
  }

  // Rubber-band / command preview entities
  if (transient.previewEntities.length > 0) {
    ctx.save();
    const previewDoc = activeVp
      ? resolveViewportDoc(doc, activeVp)
      : { ...doc, settings: { ...doc.settings, backgroundColor: sheetBg } };
    const layerMap = new Map(doc.layers.map((l) => [l.id, l]));
    const dimMap = new Map(doc.dimStyles.map((s) => [s.id, s]));
    const textStyleMap = new Map(doc.textStyles.map((ts) => [ts.id, ts]));
    for (const ent of transient.previewEntities) {
      drawEntity(
        ctx,
        ent,
        previewDoc,
        layerMap,
        dimMap,
        overlayCamera,
        false,
        false,
        width,
        height,
        0,
        undefined,
        true,
        0,
        false,
        textStyleMap
      );
    }
    ctx.restore();
  }

  // Tracking guides (Ortho / Polar / OTRACK)
  if (transient.snapResult?.trackingFrom && transient.snapResult.trackingFrom.length > 0 && transient.cursorWorld) {
    ctx.save();
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    const snapScr = worldToScreen(transient.snapResult.point, overlayCamera);
    for (const ref of transient.snapResult.trackingFrom) {
      const refScr = worldToScreen(ref, overlayCamera);
      ctx.beginPath();
      ctx.moveTo(refScr.x, refScr.y);
      ctx.lineTo(snapScr.x, snapScr.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Rubber-band vector from basePoint to current snap/cursor
  if (transient.basePoint && transient.cursorWorld) {
    const p1 = worldToScreen(transient.basePoint, overlayCamera);
    const targetWorld = transient.snapResult ? transient.snapResult.point : transient.cursorWorld;
    const p2 = worldToScreen(targetWorld, overlayCamera);
    ctx.save();
    ctx.strokeStyle = overlayLightBg ? '#475569' : '#94a3b8';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
    ctx.restore();
  }

  // Object Grips for selected entities in active space (Model, MSPACE, or PSPACE paperEntities)
  if (doc.settings.showGrips !== false && transient.selectedIds.size > 0 && transient.selectedIds.size <= 35) {
    const gripSize = Math.max(4, Math.min(16, doc.settings.gripSize ?? 8));
    const gripHalf = gripSize / 2;
    if (transient.activeGripOrigin && transient.activeGripTarget) {
      const oScr = worldToScreen(transient.activeGripOrigin, overlayCamera);
      const tScr = worldToScreen(transient.activeGripTarget, overlayCamera);
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(oScr.x, oScr.y);
      ctx.lineTo(tScr.x, tScr.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.85)';
      ctx.fillStyle = 'rgba(239, 68, 68, 0.18)';
      ctx.lineWidth = 1.25;
      ctx.fillRect(oScr.x - gripHalf, oScr.y - gripHalf, gripSize, gripSize);
      ctx.strokeRect(oScr.x - gripHalf, oScr.y - gripHalf, gripSize, gripSize);
      ctx.restore();
    }
    for (const ent of overlayEntities) {
      if (!transient.selectedIds.has(ent.id)) continue;
      const grips = getEntityGrips(ent);
      grips.forEach((g, idx) => {
        const gs = worldToScreen(g, overlayCamera);
        const isHot =
          transient.hotGrip?.entityId === ent.id && transient.hotGrip?.gripIndex === idx;
        ctx.save();
        if (isHot && transient.activeGripOrigin) {
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(gs.x, gs.y, gripHalf + 5, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = isHot ? '#ef4444' : '#2563eb';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = isHot ? 1.5 : 1;
        ctx.fillRect(gs.x - gripHalf, gs.y - gripHalf, gripSize, gripSize);
        ctx.strokeRect(gs.x - gripHalf, gs.y - gripHalf, gripSize, gripSize);
        ctx.restore();
      });
    }
  }

  // OSNAP marker glyph
  if (transient.snapResult && transient.snapResult.mode !== 'grid') {
    drawSnapGlyph(ctx, transient.snapResult, overlayCamera, width, height);
  }

  ctx.restore(); // end clipRect

  // Selected PaperViewport 5-grip frame handles in PSPACE
  if (!isModel && !activeVp && transient.selectedViewportId) {
    const selVp = activeLayout.viewports.find((vp) => vp.id === transient.selectedViewportId);
    if (selVp) {
      const { height: sheetH } = getPaperSheetSizeMm(activeLayout);
      const vpGrips = getPaperViewportGrips(selVp, sheetH);
      vpGrips.forEach((g, idx) => {
        const gs = worldToScreen(g, camera);
        const isHot =
          transient.hotViewportGrip?.viewportId === selVp.id && transient.hotViewportGrip?.gripIndex === idx;
        ctx.save();
        ctx.fillStyle = isHot ? '#ef4444' : idx === 4 ? '#f59e0b' : '#38bdf8';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.25;
        ctx.fillRect(gs.x - 4.5, gs.y - 4.5, 9, 9);
        ctx.strokeRect(gs.x - 4.5, gs.y - 4.5, 9, 9);
        ctx.restore();
      });
    }
  }

  // Selection Window / Crossing Box (screen space: Left->Right = Window, Right->Left = Crossing)
  if (transient.selectionBox) {
    const { startScreen, currentScreen, subtract } = transient.selectionBox;
    const x = Math.min(startScreen.x, currentScreen.x);
    const y = Math.min(startScreen.y, currentScreen.y);
    const w = Math.abs(currentScreen.x - startScreen.x);
    const h = Math.abs(currentScreen.y - startScreen.y);
    const isCrossing = currentScreen.x < startScreen.x;
    ctx.save();
    ctx.fillStyle = subtract
      ? 'rgba(249, 115, 22, 0.14)'
      : isCrossing
        ? 'rgba(34, 197, 94, 0.14)'
        : 'rgba(56, 189, 248, 0.14)';
    ctx.strokeStyle = subtract ? '#f97316' : isCrossing ? '#22c55e' : '#38bdf8';
    ctx.lineWidth = 1.25;
    if (isCrossing) ctx.setLineDash([6, 4]);
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);
    ctx.restore();
  }

  // Freehand Lasso Selection Polygon
  if (transient.selectionLasso && transient.selectionLasso.pointsScreen.length >= 2) {
    const { pointsScreen, isCrossing, subtract } = transient.selectionLasso;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pointsScreen[0].x, pointsScreen[0].y);
    for (let i = 1; i < pointsScreen.length; i++) {
      ctx.lineTo(pointsScreen[i].x, pointsScreen[i].y);
    }
    if (pointsScreen.length >= 3) {
      ctx.closePath();
      ctx.fillStyle = subtract
        ? 'rgba(249, 115, 22, 0.15)'
        : isCrossing
          ? 'rgba(34, 197, 94, 0.15)'
          : 'rgba(56, 189, 248, 0.15)';
      ctx.fill();
    }
    ctx.strokeStyle = subtract ? '#f97316' : isCrossing ? '#22c55e' : '#38bdf8';
    ctx.lineWidth = 1.35;
    if (isCrossing) ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.restore();
  }

  // Window Polygon (WPOLYGON) / Crossing Polygon (CPOLYGON) Shading
  if (transient.selectionPolygon && transient.selectionPolygon.pointsWorld.length >= 1) {
    const { pointsWorld, cursorWorld, isCrossing, subtract } = transient.selectionPolygon;
    const allPts = [...pointsWorld, cursorWorld].map((p) => worldToScreen(p, overlayCamera));
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(allPts[0].x, allPts[0].y);
    for (let i = 1; i < allPts.length; i++) {
      ctx.lineTo(allPts[i].x, allPts[i].y);
    }
    if (allPts.length >= 3) {
      ctx.closePath();
      ctx.fillStyle = subtract
        ? 'rgba(249, 115, 22, 0.14)'
        : isCrossing
          ? 'rgba(34, 197, 94, 0.14)'
          : 'rgba(56, 189, 248, 0.14)';
      ctx.fill();
    }
    ctx.strokeStyle = subtract ? '#f97316' : isCrossing ? '#22c55e' : '#38bdf8';
    ctx.lineWidth = 1.3;
    if (isCrossing) ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.restore();
  }

  // Touch Finger Contact Ring & 1-inch Precision Offset Tether
  if (transient.touchCrosshairMode && transient.touchAnchorScreen && transient.cursorScreen) {
    const anchor = transient.touchAnchorScreen;
    const tip = transient.cursorScreen;
    ctx.save();
    ctx.beginPath();
    ctx.arc(anchor.x, anchor.y, 18, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(anchor.x, anchor.y, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#38bdf8';
    ctx.fill();

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.78)';
    ctx.lineWidth = 1.25;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(anchor.x, anchor.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, 14, 0, Math.PI * 2);
    ctx.strokeStyle = transient.hoveredId ? '#22c55e' : '#38bdf8';
    ctx.lineWidth = 1.75;
    ctx.stroke();
    ctx.restore();
  }

  // Find-Text Target Highlight Ring
  if (transient.searchHighlightWorld && (isModel || activeVp)) {
    const hs = worldToScreen(transient.searchHighlightWorld, overlayCamera);
    ctx.save();
    if (transient.searchPingActive && !transient.reducedMotion && transient.animTimeMs !== undefined) {
      const pingT = (transient.animTimeMs % 900) / 900;
      const easePing = 1 - Math.pow(1 - pingT, 3);
      const pingRadius = 26 + easePing * 30;
      ctx.beginPath();
      ctx.arc(hs.x, hs.y, pingRadius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(245, 158, 11, ${(1 - pingT) * 0.65})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(hs.x, hs.y, 26, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
    ctx.fill();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.restore();
  }

  // Crosshair & Dynamic Input HUD
  if (transient.showCrosshair && transient.cursorScreen) {
    const chColor =
      transient.hoveredId
        ? '#38bdf8'
        : lightBg && (doc.settings.crosshairColor || '#ffffff').toLowerCase() === '#ffffff'
          ? '#0f172a'
          : doc.settings.crosshairColor;
    drawCrosshair(
      ctx,
      transient.cursorScreen,
      width,
      height,
      chColor,
      doc.settings.crosshairSize,
      transient.cursorMode || 'default',
      transient.activeCommandId || null,
      Boolean(transient.hoveredId),
      lightBg,
      doc.settings.pickboxSize ?? 10
    );

    // AutoCAD Selection Cycling Double-Square Overlap Indicator
    if (
      (transient.overlapCount ?? 0) > 1 &&
      doc.settings.selectionCycling !== false &&
      !transient.selectionBox &&
      !transient.selectionLasso
    ) {
      const bx = transient.cursorScreen.x + 12;
      const by = transient.cursorScreen.y - 20;
      ctx.save();
      ctx.strokeStyle = '#e2e8f0';
      ctx.fillStyle = 'rgba(22, 26, 33, 0.85)';
      ctx.lineWidth = 1.1;
      ctx.fillRect(bx, by, 9, 9);
      ctx.strokeRect(bx, by, 9, 9);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.strokeStyle = '#38bdf8';
      ctx.fillRect(bx + 4, by - 4, 9, 9);
      ctx.strokeRect(bx + 4, by - 4, 9, 9);
      ctx.restore();
    }

    if ((doc.settings.dynInput || transient.activePrompt) && transient.cursorWorld) {
      drawDynamicHud(
        ctx,
        transient.cursorScreen,
        transient.snapResult ? transient.snapResult.point : transient.cursorWorld,
        transient.basePoint,
        doc.settings,
        width,
        height,
        transient.snapResult?.label,
        transient.activePrompt,
        doc.settings.dynInput,
        lightBg
      );
    }
  }

  ctx.restore();
}

function drawGrid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  baseSpacing: number,
  camera: ViewportCamera,
  lightBg = false
) {
  if (!Number.isFinite(camera.zoom) || camera.zoom <= 0 || !Number.isFinite(camera.panX) || !Number.isFinite(camera.panY)) {
    return;
  }
  let step = baseSpacing > 0 && Number.isFinite(baseSpacing) ? baseSpacing : 500;
  // Adapt grid spacing smoothly across extreme zooms (bounded to avoid infinite loops)
  for (let i = 0; i < 64 && step * camera.zoom < 14; i++) step *= 5;
  for (let i = 0; i < 64 && step * camera.zoom > 140; i++) step /= 5;
  if (!Number.isFinite(step) || step <= 0) return;

  const topLeft = screenToWorld({ x: 0, y: 0 }, camera);
  const bottomRight = screenToWorld({ x: width, y: height }, camera);

  const startX = Math.floor(topLeft.x / step) * step;
  const endX = Math.ceil(bottomRight.x / step) * step;
  const startY = Math.floor(bottomRight.y / step) * step;
  const endY = Math.ceil(topLeft.y / step) * step;
  if (!Number.isFinite(startX) || !Number.isFinite(endX) || !Number.isFinite(startY) || !Number.isFinite(endY)) {
    return;
  }

  const majorCol = lightBg ? 'rgba(15, 23, 42, 0.14)' : 'rgba(148, 163, 184, 0.16)';
  const minorCol = lightBg ? 'rgba(15, 23, 42, 0.06)' : 'rgba(148, 163, 184, 0.07)';

  ctx.save();
  let countX = 0;
  for (let x = startX; x <= endX && countX < 250; x += step, countX++) {
    const sx = Math.round(camera.panX + x * camera.zoom) + 0.5;
    const isMajor = Math.abs(Math.round(x / (step * 5)) * (step * 5) - x) < step * 1e-4;
    ctx.strokeStyle = Math.abs(x) < step * 1e-4 ? 'rgba(22, 163, 74, 0.45)' : isMajor ? majorCol : minorCol;
    ctx.lineWidth = Math.abs(x) < step * 1e-4 ? 1.2 : 1;
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, height);
    ctx.stroke();
  }
  let countY = 0;
  for (let y = startY; y <= endY && countY < 250; y += step, countY++) {
    const sy = Math.round(camera.panY - y * camera.zoom) + 0.5;
    const isMajor = Math.abs(Math.round(y / (step * 5)) * (step * 5) - y) < step * 1e-4;
    ctx.strokeStyle = Math.abs(y) < step * 1e-4 ? 'rgba(220, 38, 38, 0.45)' : isMajor ? majorCol : minorCol;
    ctx.lineWidth = Math.abs(y) < step * 1e-4 ? 1.2 : 1;
    ctx.beginPath();
    ctx.moveTo(0, sy);
    ctx.lineTo(width, sy);
    ctx.stroke();
  }
  ctx.restore();
}

function drawUcsIcon(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  camera: ViewportCamera,
  lightBg = false,
  atOrigin = true
) {
  const originScreen = worldToScreen({ x: 0, y: 0 }, camera);
  const inBounds =
    atOrigin &&
    originScreen.x > 40 &&
    originScreen.x < width - 40 &&
    originScreen.y > 40 &&
    originScreen.y < height - 40;
  const cx = inBounds ? originScreen.x : 44;
  const cy = inBounds ? originScreen.y : height - 44;
  const len = 36;

  ctx.save();
  ctx.lineWidth = 1.6;
  // X-axis (red)
  ctx.strokeStyle = '#ef4444';
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + len, cy);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + len + 5, cy);
  ctx.lineTo(cx + len - 3, cy - 3.5);
  ctx.lineTo(cx + len - 3, cy + 3.5);
  ctx.closePath();
  ctx.fill();
  ctx.font = '600 10px "JetBrains Mono", monospace';
  ctx.fillText('X', cx + len + 8, cy + 3);

  // Y-axis (green)
  ctx.strokeStyle = '#22c55e';
  ctx.fillStyle = '#22c55e';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx, cy - len);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy - len - 5);
  ctx.lineTo(cx - 3.5, cy - len + 3);
  ctx.lineTo(cx + 3.5, cy - len + 3);
  ctx.closePath();
  ctx.fill();
  ctx.fillText('Y', cx - 3, cy - len - 9);

  // Origin square
  ctx.strokeStyle = lightBg ? '#1e293b' : '#e2e8f0';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(cx - 4, cy - 4, 8, 8);
  ctx.restore();
}

function drawDocumentEntities(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  doc: DrawingDocument,
  camera: ViewportCamera,
  transient: RenderTransientState,
  hiddenLayerIds?: ReadonlySet<string>,
  overrideViewBBox?: BBox,
  forceFastLod = false
) {
  const layerMap = new Map(doc.layers.map((l) => [l.id, l]));
  const dimMap = new Map(doc.dimStyles.map((s) => [s.id, s]));
  const textStyleMap = new Map(doc.textStyles.map((ts) => [ts.id, ts]));

  let viewBBox: BBox;
  if (overrideViewBBox) {
    viewBBox = overrideViewBBox;
  } else {
    const padWorld = 24 / Math.max(1e-10, camera.zoom);
    const wTopLeft = screenToWorld({ x: 0, y: 0 }, camera);
    const wBotRight = screenToWorld({ x: width, y: height }, camera);
    viewBBox = {
      minX: Math.min(wTopLeft.x, wBotRight.x) - padWorld,
      minY: Math.min(wTopLeft.y, wBotRight.y) - padWorld,
      maxX: Math.max(wTopLeft.x, wBotRight.x) + padWorld,
      maxY: Math.max(wTopLeft.y, wBotRight.y) + padWorld,
    };
  }

  const allowSelectionGlow =
    transient.selectedIds.size <= 100 && !transient.isPanning && doc.entities.length <= 2000;

  // Spatial frustum culling for drawings > 400 entities
  let candidateIndices: number[] | null = null;
  if (doc.entities.length > 400) {
    const index = getCachedSpatialIndex(doc.entities, doc.blocks, getCachedEntityBBox);
    candidateIndices = index.queryBBox(viewBBox.minX, viewBBox.minY, viewBBox.maxX, viewBBox.maxY, true);
    if (candidateIndices.length > 1 && candidateIndices.length <= 25000) {
      candidateIndices.sort((a, b) => a - b);
    }
  }

  const candidateCount = candidateIndices ? candidateIndices.length : doc.entities.length;
  const fastLod = Boolean(
    forceFastLod || (transient.isPanning && doc.entities.length > 2500) || candidateCount > 6000
  );

  ctx.save();
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';
  ctx.miterLimit = 3;

  const drawCandidate = (ent: CadEntity) => {
    if (transient.hiddenEntityIds?.has(ent.id)) return;
    if (hiddenLayerIds?.has(ent.layerId)) return;
    if (ent.isMarkup && doc.settings.showMarkups === false) return;
    if (!shouldDisplayAnnotativeEntity(ent, doc)) return;
    const layer = layerMap.get(ent.layerId);
    if (layer && (!layer.visible || layer.frozen)) return;
    const isSelected = transient.selectedIds.has(ent.id);
    const isHovered = transient.hoveredId === ent.id || Boolean(transient.highlightIds?.has(ent.id));

    if (ent.type === 'point' && ent.isDefpoint && !isSelected && !isHovered) {
      return;
    }

    if (ent.type !== 'xline' && ent.type !== 'ray') {
      const eb = getCachedEntityBBox(ent, doc.blocks);
      if (
        eb.maxX < viewBBox.minX ||
        eb.minX > viewBBox.maxX ||
        eb.maxY < viewBBox.minY ||
        eb.minY > viewBBox.maxY
      ) {
        return;
      }
      if (!isSelected && !isHovered && ent.type !== 'point') {
        const wPx = (eb.maxX - eb.minX) * camera.zoom;
        const hPx = (eb.maxY - eb.minY) * camera.zoom;
        const cullPx = fastLod ? 0.65 : 0.25;
        if (wPx < cullPx && hPx < cullPx) {
          return;
        }
      }
    }

    drawEntity(
      ctx,
      ent,
      doc,
      layerMap,
      dimMap,
      camera,
      isSelected,
      isHovered,
      width,
      height,
      0,
      viewBBox,
      allowSelectionGlow,
      0,
      fastLod,
      textStyleMap
    );
  };

  // Render attached External References (XREFs) and Raster Image / Underlay References underneath model geometry
  if (doc.xrefs && doc.xrefs.length > 0 && overrideViewBBox === undefined) {
    const imgCache = ((globalThis as unknown as { __cadXrefImageCache?: Map<string, HTMLImageElement> }).__cadXrefImageCache ||=
      new Map<string, HTMLImageElement>());

    for (const xref of doc.xrefs) {
      if (xref.status !== 'loaded') continue;
      if (xref.entities.length === 0 && !xref.imageDataUrl) continue;
      ctx.save();
      if (xref.clipEnabled && xref.clipPolygon && xref.clipPolygon.length >= 3) {
        const cp0 = worldToScreen(xref.clipPolygon[0], camera);
        ctx.beginPath();
        ctx.moveTo(cp0.x, cp0.y);
        for (let ci = 1; ci < xref.clipPolygon.length; ci++) {
          const cpi = worldToScreen(xref.clipPolygon[ci], camera);
          ctx.lineTo(cpi.x, cpi.y);
        }
        ctx.closePath();
        ctx.clip();
      } else if (xref.clipEnabled && xref.clipMin && xref.clipMax) {
        const c1 = worldToScreen(xref.clipMin, camera);
        const c2 = worldToScreen(xref.clipMax, camera);
        ctx.beginPath();
        ctx.rect(
          Math.min(c1.x, c2.x),
          Math.min(c1.y, c2.y),
          Math.abs(c2.x - c1.x),
          Math.abs(c2.y - c1.y)
        );
        ctx.clip();
      }
      const fadeAlpha = Math.max(0.08, Math.min(1, 1 - (xref.fade || 0) / 100));
      const xrefTrans = Math.round((1 - fadeAlpha) * 100);

      if (xref.imageDataUrl && typeof Image !== 'undefined') {
        let img = imgCache.get(xref.imageDataUrl);
        if (!img) {
          img = new Image();
          img.src = xref.imageDataUrl;
          imgCache.set(xref.imageDataUrl, img);
        }
        const imgW = (xref.imageWidth || 1000) * (xref.scaleX || 1);
        const imgH = (xref.imageHeight || 750) * (xref.scaleY || 1);
        const originScr = worldToScreen(xref.position, camera);
        const drawW = imgW * camera.zoom;
        const drawH = imgH * camera.zoom;
        ctx.save();
        ctx.translate(originScr.x, originScr.y);
        if (xref.rotation) ctx.rotate((-xref.rotation * Math.PI) / 180);
        ctx.globalAlpha = fadeAlpha;
        if (doc.settings.imageQuality === 'draft') {
          ctx.imageSmoothingEnabled = false;
        }
        if (img.complete && img.naturalWidth > 0) {
          if (doc.settings.imageTransparency) {
            ctx.globalAlpha = fadeAlpha * 0.72;
          }
          ctx.drawImage(img, 0, -drawH, drawW, drawH);
        }
        const frameMode = doc.settings.imageFrameMode ?? 1;
        if (frameMode !== 0) {
          ctx.globalAlpha = fadeAlpha;
          ctx.strokeStyle = frameMode === 2 ? '#7dd3fc' : '#38bdf8';
          ctx.lineWidth = 1;
          ctx.strokeRect(0, -drawH, drawW, drawH);
        }
        ctx.restore();
      }

      if (xref.entities.length > 0) {
        const pseudoRef = {
          id: xref.id,
          type: 'blockref' as const,
          layerId: '0',
          color: 'BYLAYER',
          linetype: 'BYLAYER' as const,
          lineweight: -1,
          transparency: xrefTrans,
          blockName: xref.name,
          position: xref.position,
          scaleX: xref.scaleX || 1,
          scaleY: xref.scaleY || 1,
          rotation: xref.rotation || 0,
        };
        const xrefLayerMap = new Map<string, Layer>(layerMap);
        for (const xl of xref.layers || []) {
          if (!xrefLayerMap.has(xl.id)) xrefLayerMap.set(xl.id, xl);
        }
        for (let xi = 0; xi < xref.entities.length && xi < 4000; xi++) {
          const xent = transformEntityForBlock(xref.entities[xi], pseudoRef, { x: 0, y: 0 });
          drawEntity(
            ctx,
            xent,
            doc,
            xrefLayerMap,
            dimMap,
            camera,
            false,
            false,
            width,
            height,
            1,
            viewBBox,
            false,
            xrefTrans,
            fastLod,
            textStyleMap
          );
        }
      }
      ctx.restore();
    }
  }

  if (candidateIndices) {
    for (let k = 0; k < candidateIndices.length; k++) {
      drawCandidate(doc.entities[candidateIndices[k]]);
    }
  } else {
    for (let i = 0; i < doc.entities.length; i++) {
      drawCandidate(doc.entities[i]);
    }
  }

  // Render geometric constraint indicator badges on constrained entities
  const gcs = doc.geometricConstraints || [];
  if (gcs.length > 0 && !fastLod) {
    const entMap = new Map<string, CadEntity>();
    for (const e of doc.entities) entMap.set(e.id, e);
    const glyphMap: Record<string, string> = {
      coincident: '●',
      parallel: '//',
      perpendicular: '⊥',
      tangent: 'T',
      concentric: '◎',
      symmetric: '◫',
      equal: '=',
      fix: '⚓',
      horizontal: 'H',
      vertical: 'V',
    };
    ctx.save();
    ctx.font = 'bold 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const gc of gcs) {
      if (!gc.active || gc.entityIds.length === 0) continue;
      const first = entMap.get(gc.entityIds[0]);
      if (!first) continue;
      const bb = getCachedEntityBBox(first, doc.blocks);
      const anchor = worldToScreen(
        { x: (bb.minX + bb.maxX) / 2, y: bb.maxY },
        camera
      );
      if (anchor.x < -40 || anchor.x > width + 40 || anchor.y < -40 || anchor.y > height + 40) {
        continue;
      }
      const bx = anchor.x;
      const by = anchor.y - 12;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1;
      ctx.fillRect(bx - 9, by - 8, 18, 16);
      ctx.strokeRect(bx - 9, by - 8, 18, 16);
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(glyphMap[gc.type] || 'C', bx, by);
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawEntity(
  ctx: CanvasRenderingContext2D,
  ent: CadEntity,
  doc: DrawingDocument,
  layerMap: Map<string, Layer>,
  dimMap: Map<string, DimensionStyle>,
  camera: ViewportCamera,
  isSelected: boolean,
  isHovered: boolean,
  viewW: number,
  viewH: number,
  depth = 0,
  viewBBox?: BBox,
  allowSelectionGlow = true,
  fallbackTransparency = 0,
  fastLod = false,
  textStyleMap?: Map<string, TextStyle>,
  leaderAnimCtx?: LeaderAnimContext,
  isSubtractHighlight = false
) {
  if (ent.type === 'point' && ent.isDefpoint && !isSelected && !isHovered) {
    return;
  }

  const layer = layerMap.get(ent.layerId);
  const visualStyle = doc.settings.visualStyle || '2d_wireframe';
  const lightBg = isLightHexColor(resolveVisualStyleBg(doc));
  const color = resolveColor(ent, layer, isSelected, doc.settings.selectionColor, lightBg, visualStyle);
  const lineWidth = resolveLineWidth(ent, layer, doc.settings.lineweightDisplay, isSelected, visualStyle);
  const rawLt =
    ent.linetype === 'BYLAYER' || ent.linetype === 'BYBLOCK'
      ? layer?.linetype || 'Continuous'
      : ent.linetype;
  const lt: LinetypeName =
    rawLt === 'Continuous' ||
    rawLt === 'Dashed' ||
    rawLt === 'Hidden' ||
    rawLt === 'Center' ||
    rawLt === 'DashDot' ||
    rawLt === 'Phantom'
      ? rawLt
      : 'Continuous';
  const trans = resolveEntityTransparency(ent, layer, fallbackTransparency);

  ctx.save();
  const baseAlpha = resolveEntityAlpha(ent, layer, fallbackTransparency);
  ctx.globalAlpha = visualStyle === 'xray' ? Math.min(baseAlpha, 0.48) : baseAlpha;
  if (isSubtractHighlight && isHovered) {
    if (allowSelectionGlow) {
      ctx.shadowColor = '#f97316';
      ctx.shadowBlur = 8;
    }
    ctx.strokeStyle = '#fb923c';
    ctx.fillStyle = '#fb923c';
    ctx.lineWidth = lineWidth + 1.6;
  } else if (isHovered && !isSelected) {
    if (allowSelectionGlow) {
      ctx.shadowColor = lightBg ? 'rgba(15, 23, 42, 0.42)' : 'rgba(255, 255, 255, 0.72)';
      ctx.shadowBlur = 10;
    }
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = lineWidth + 0.4;
  } else {
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = lineWidth;
  }
  if (isSelected) {
    if (allowSelectionGlow && !isSubtractHighlight) {
      ctx.shadowColor = doc.settings.selectionColor || '#38bdf8';
      ctx.shadowBlur = 4;
    }
    ctx.setLineDash([6, 4]);
  } else if (!fastLod) {
    ctx.setLineDash(resolveScreenLineDash(ent, lt, doc, layer, camera));
  }

  switch (ent.type) {
    case 'line': {
      const a = worldToScreen(ent.p1, camera);
      const b = worldToScreen(ent.p2, camera);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      if (!fastLod && doc.complexLinetypes) {
        const rawLt = (ent.linetype === 'BYLAYER' || ent.linetype === 'BYBLOCK' ? layer?.rawLinetype : ent.rawLinetype) || '';
        const cDef = rawLt ? doc.complexLinetypes[rawLt.toUpperCase()] : undefined;
        if (cDef && cDef.length > 0) {
          drawComplexLinetypeOverlay(
            ctx,
            [a, b],
            false,
            cDef,
            (doc.settings.ltscale || 1) * (ent.linetypeScale || 1),
            camera.zoom,
            String(ctx.strokeStyle)
          );
        }
      }
      break;
    }
    case 'polyline': {
      if (ent.points.length < 2) break;
      const zoom = camera.zoom;
      const panX = camera.panX;
      const panY = camera.panY;
      const hasWidths = Boolean(ent.widths && ent.widths.some((w) => w.start > 0 || w.end > 0));
      let drawPts = ent.points;
      if (ent.bulges && ent.bulges.some((b) => Math.abs(b) > 1e-6)) {
        const eb = depth === 0 ? getCachedEntityBBox(ent, doc.blocks) : getEntityBBox(ent, doc.blocks);
        const spanPx = Math.max((eb.maxX - eb.minX) * zoom, (eb.maxY - eb.minY) * zoom);
        if (spanPx >= 4) {
          drawPts = tessellatePolylinePoints(ent.points, ent.bulges, ent.closed, fastLod ? 3 : 8);
        }
      }
      if (drawPts.length < 2) break;
      ctx.beginPath();
      let lastSx = panX + drawPts[0].x * zoom;
      let lastSy = panY - drawPts[0].y * zoom;
      ctx.moveTo(lastSx, lastSy);
      const nPts = drawPts.length;
      const decimatePx = nPts > (fastLod ? 12 : 40) ? (fastLod ? 1.35 : 0.75) : 0;
      for (let i = 1; i < nPts; i++) {
        const sx = panX + drawPts[i].x * zoom;
        const sy = panY - drawPts[i].y * zoom;
        if (decimatePx > 0 && i < nPts - 1) {
          if (Math.abs(sx - lastSx) + Math.abs(sy - lastSy) < decimatePx) {
            continue;
          }
        }
        ctx.lineTo(sx, sy);
        lastSx = sx;
        lastSy = sy;
      }
      if (ent.closed) ctx.closePath();
      if (ent.wipeout && ent.closed) {
        const maskBg = doc.settings.backgroundColor || '#000000';
        const prevFill = ctx.fillStyle;
        ctx.fillStyle = maskBg;
        ctx.fill();
        ctx.fillStyle = prevFill;
        if (isSelected || isHovered) ctx.stroke();
        break;
      }
      if (hasWidths && doc.settings.applySolidFill !== false) {
        const segCount = ent.closed ? ent.points.length : ent.points.length - 1;
        const hasBulges = Boolean(ent.bulges && ent.bulges.some((b) => Math.abs(b) > 1e-6));
        if (hasBulges) {
          // Uniform or average world width stroke on arc-tessellated path (e.g., DONUT)
          const avgW = ent.widths!.reduce((acc, w) => acc + (w.start + w.end) * 0.5, 0) / Math.max(1, ent.widths!.length);
          ctx.save();
          ctx.lineWidth = Math.max(lineWidth, avgW * zoom);
          ctx.lineCap = 'butt';
          ctx.lineJoin = 'round';
          ctx.stroke();
          ctx.restore();
        } else {
          // Exact tapered quad segments per vertex span
          for (let i = 0; i < segCount; i++) {
            const pA = worldToScreen(ent.points[i], camera);
            const pB = worldToScreen(ent.points[(i + 1) % ent.points.length], camera);
            const wSpec = ent.widths![i] ?? ent.widths![ent.widths!.length - 1] ?? { start: 0, end: 0 };
            const r1 = (wSpec.start * zoom) / 2;
            const r2 = (wSpec.end * zoom) / 2;
            if (r1 <= 0.6 && r2 <= 0.6) continue;
            const dx = pB.x - pA.x;
            const dy = pB.y - pA.y;
            const len = Math.hypot(dx, dy);
            if (len < 1e-3) continue;
            const nx = -dy / len;
            const ny = dx / len;
            ctx.beginPath();
            ctx.moveTo(pA.x + nx * r1, pA.y + ny * r1);
            ctx.lineTo(pB.x + nx * r2, pB.y + ny * r2);
            ctx.lineTo(pB.x - nx * r2, pB.y - ny * r2);
            ctx.lineTo(pA.x - nx * r1, pA.y - ny * r1);
            ctx.closePath();
            ctx.fill();
          }
          if (isSelected || isHovered) ctx.stroke();
          break;
        }
      }
      if (ent.filled && ent.closed && doc.settings.applySolidFill !== false) {
        ctx.fill();
      } else if (ent.closed && (visualStyle === 'shaded_fills' || visualStyle === 'xray')) {
        ctx.save();
        ctx.globalAlpha *= doc.settings.visualStyleFillOpacity ?? 0.14;
        ctx.fill();
        ctx.restore();
      }
      ctx.stroke();
      if (!fastLod && doc.complexLinetypes && drawPts.length >= 2) {
        const rawLt = (ent.linetype === 'BYLAYER' || ent.linetype === 'BYBLOCK' ? layer?.rawLinetype : ent.rawLinetype) || '';
        const cDef = rawLt ? doc.complexLinetypes[rawLt.toUpperCase()] : undefined;
        if (cDef && cDef.length > 0) {
          const scrPts = drawPts.map((pt) => ({
            x: panX + pt.x * zoom,
            y: panY - pt.y * zoom,
          }));
          drawComplexLinetypeOverlay(
            ctx,
            scrPts,
            ent.closed,
            cDef,
            (doc.settings.ltscale || 1) * (ent.linetypeScale || 1),
            zoom,
            String(ctx.strokeStyle)
          );
        }
      }
      break;
    }
    case 'table': {
      const geo = getTableGridAndTextGeometry(ent);
      for (const cp of geo.cellPolys) {
        if (cp.fill && cp.corners.length >= 3) {
          ctx.save();
          ctx.globalAlpha *= 0.28;
          ctx.fillStyle = applyVisualStyleColor(cp.fill, visualStyle, lightBg);
          ctx.beginPath();
          const p0 = worldToScreen(cp.corners[0], camera);
          ctx.moveTo(p0.x, p0.y);
          for (let i = 1; i < cp.corners.length; i++) {
            const pi = worldToScreen(cp.corners[i], camera);
            ctx.lineTo(pi.x, pi.y);
          }
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }
      ctx.save();
      if (ent.borderColor && !isSelected && !isHovered) {
        ctx.strokeStyle = applyVisualStyleColor(ent.borderColor, visualStyle, lightBg);
      }
      ctx.beginPath();
      for (const [a, b] of geo.lines) {
        const sa = worldToScreen(a, camera);
        const sb = worldToScreen(b, camera);
        ctx.moveTo(sa.x, sa.y);
        ctx.lineTo(sb.x, sb.y);
      }
      ctx.stroke();
      ctx.restore();

      const px = ent.textHeight * camera.zoom;
      if (px >= 2.2) {
        const rotRad = -degToRad(ent.rotation || 0);
        for (const cell of geo.cellTexts) {
          const sc = worldToScreen(cell.center, camera);
          ctx.save();
          ctx.translate(sc.x, sc.y);
          if (Math.abs(rotRad) > 1e-6) ctx.rotate(rotRad);
          const cellFontPx = Math.max(3, (cell.height || ent.textHeight) * camera.zoom);
          ctx.font = `${cell.isHeader || cell.isTitle ? '700' : '400'} ${cellFontPx}px "Plus Jakarta Sans", sans-serif`;
          if (cell.textColor && !isSelected && !isHovered) {
            ctx.fillStyle = applyVisualStyleColor(cell.textColor, visualStyle, lightBg);
          }
          const cellAlign = cell.align || 'center';
          ctx.textAlign = cellAlign;
          ctx.textBaseline = 'middle';
          const halfW = ((cell.colWidth || 200) * camera.zoom) / 2 - 4;
          const dxAlign = cellAlign === 'left' ? -Math.max(0, halfW) : cellAlign === 'right' ? Math.max(0, halfW) : 0;
          ctx.fillText(cell.text, dxAlign, 0);
          ctx.restore();
        }
      }
      break;
    }
    case 'mline': {
      const [left, right] = getMLineEdges(ent);
      const drawChain = (pts: Point2D[]) => {
        if (pts.length < 2) return;
        ctx.beginPath();
        const s0 = worldToScreen(pts[0], camera);
        ctx.moveTo(s0.x, s0.y);
        for (let i = 1; i < pts.length; i++) {
          const s = worldToScreen(pts[i], camera);
          ctx.lineTo(s.x, s.y);
        }
        if (ent.closed) ctx.closePath();
        ctx.stroke();
      };
      drawChain(left);
      drawChain(right);
      if (!ent.closed && left.length >= 2) {
        const capA1 = worldToScreen(left[0], camera);
        const capA2 = worldToScreen(right[0], camera);
        const capB1 = worldToScreen(left[left.length - 1], camera);
        const capB2 = worldToScreen(right[right.length - 1], camera);
        ctx.beginPath();
        ctx.moveTo(capA1.x, capA1.y);
        ctx.lineTo(capA2.x, capA2.y);
        ctx.moveTo(capB1.x, capB1.y);
        ctx.lineTo(capB2.x, capB2.y);
        ctx.stroke();
      }
      break;
    }
    case 'xline':
    case 'ray': {
      const span = Math.max(viewW, viewH) / camera.zoom + 10000;
      const start =
        ent.type === 'xline'
          ? { x: ent.origin.x - ent.direction.x * span, y: ent.origin.y - ent.direction.y * span }
          : ent.origin;
      const end = { x: ent.origin.x + ent.direction.x * span, y: ent.origin.y + ent.direction.y * span };
      const s1 = worldToScreen(start, camera);
      const s2 = worldToScreen(end, camera);
      ctx.beginPath();
      ctx.moveTo(s1.x, s1.y);
      ctx.lineTo(s2.x, s2.y);
      ctx.stroke();
      break;
    }
    case 'circle': {
      const c = worldToScreen(ent.center, camera);
      const r = ent.radius * camera.zoom;
      if (r < 0.3) break;
      ctx.beginPath();
      ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
      if (visualStyle === 'shaded_fills' || visualStyle === 'xray') {
        ctx.save();
        ctx.globalAlpha *= doc.settings.visualStyleFillOpacity ?? 0.14;
        ctx.fill();
        ctx.restore();
      }
      ctx.stroke();
      break;
    }
    case 'arc': {
      const c = worldToScreen(ent.center, camera);
      const r = ent.radius * camera.zoom;
      if (r < 0.3) break;
      // Canvas Y is inverted so negate angles and draw anticlockwise=true
      ctx.beginPath();
      ctx.arc(c.x, c.y, r, -ent.startAngle, -ent.endAngle, true);
      ctx.stroke();
      break;
    }
    case 'ellipse': {
      const c = worldToScreen(ent.center, camera);
      const rxPx = ent.rx * camera.zoom;
      const ryPx = ent.ry * camera.zoom;
      if (rxPx < 0.25 && ryPx < 0.25) break;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(-ent.rotation);
      ctx.beginPath();
      if (ent.startAngle !== undefined && ent.endAngle !== undefined) {
        ctx.ellipse(0, 0, Math.max(0.4, rxPx), Math.max(0.4, ryPx), 0, -ent.startAngle, -ent.endAngle, true);
      } else {
        ctx.ellipse(0, 0, Math.max(0.4, rxPx), Math.max(0.4, ryPx), 0, 0, Math.PI * 2);
      }
      if ((visualStyle === 'shaded_fills' || visualStyle === 'xray') && ent.startAngle === undefined) {
        ctx.save();
        ctx.globalAlpha *= doc.settings.visualStyleFillOpacity ?? 0.14;
        ctx.fill();
        ctx.restore();
      }
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'rect':
    case 'polygon': {
      const verts = ent.type === 'rect' ? getRectVertices(ent) : getPolygonVertices(ent);
      if (verts.length < 3) break;
      ctx.beginPath();
      const s0 = worldToScreen(verts[0], camera);
      ctx.moveTo(s0.x, s0.y);
      for (let i = 1; i < verts.length; i++) {
        const s = worldToScreen(verts[i], camera);
        ctx.lineTo(s.x, s.y);
      }
      ctx.closePath();
      if (visualStyle === 'shaded_fills' || visualStyle === 'xray') {
        ctx.save();
        ctx.globalAlpha *= doc.settings.visualStyleFillOpacity ?? 0.14;
        ctx.fill();
        ctx.restore();
      }
      ctx.stroke();
      break;
    }
    case 'spline': {
      const pts = getSplinePoints(ent, fastLod ? 5 : 14);
      if (pts.length < 2) break;
      const zoom = camera.zoom;
      const panX = camera.panX;
      const panY = camera.panY;
      ctx.beginPath();
      let lastSx = panX + pts[0].x * zoom;
      let lastSy = panY - pts[0].y * zoom;
      ctx.moveTo(lastSx, lastSy);
      const decimatePx = pts.length > 20 ? (fastLod ? 1.35 : 0.75) : 0;
      for (let i = 1; i < pts.length; i++) {
        const sx = panX + pts[i].x * zoom;
        const sy = panY - pts[i].y * zoom;
        if (decimatePx > 0 && i < pts.length - 1) {
          if (Math.abs(sx - lastSx) + Math.abs(sy - lastSy) < decimatePx) continue;
        }
        ctx.lineTo(sx, sy);
        lastSx = sx;
        lastSy = sy;
      }
      ctx.stroke();
      break;
    }
    case 'point': {
      const s = worldToScreen(ent.position, camera);
      const pdMode = doc.settings.pdmode ?? 0;
      const rawSize = doc.settings.pdsize ?? 6;
      const r = Math.max(2.5, Math.min(28, rawSize < 0 ? Math.abs(rawSize) : rawSize > 0 ? Math.max(4, rawSize) : 5));
      const baseShape = pdMode & 7;
      const hasCircle = (pdMode & 32) !== 0;
      const hasSquare = (pdMode & 64) !== 0;

      if (!isSelected && !isHovered && pdMode === 0) {
        ctx.fillRect(s.x - 1, s.y - 1, 2, 2);
        break;
      }
      if (!isSelected && !isHovered && pdMode === 1) {
        break;
      }
      ctx.beginPath();
      if (baseShape === 0) {
        ctx.fillRect(s.x - 1, s.y - 1, 2, 2);
      } else if (baseShape === 2) {
        ctx.moveTo(s.x - r, s.y);
        ctx.lineTo(s.x + r, s.y);
        ctx.moveTo(s.x, s.y - r);
        ctx.lineTo(s.x, s.y + r);
      } else if (baseShape === 3) {
        const d = r * 0.72;
        ctx.moveTo(s.x - d, s.y - d);
        ctx.lineTo(s.x + d, s.y + d);
        ctx.moveTo(s.x - d, s.y + d);
        ctx.lineTo(s.x + d, s.y - d);
      } else if (baseShape === 4) {
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x, s.y - r);
      }
      ctx.stroke();

      if (hasCircle || isSelected || isHovered) {
        ctx.beginPath();
        ctx.arc(s.x, s.y, r * 0.62, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (hasSquare) {
        const sq = r * 0.78;
        ctx.strokeRect(s.x - sq, s.y - sq, sq * 2, sq * 2);
      }
      break;
    }
    case 'hatch': {
      if (ent.boundary.length < 3) break;
      const zoom = camera.zoom;
      const panX = camera.panX;
      const panY = camera.panY;
      let minX = Infinity,
        minY = Infinity,
        maxX = -Infinity,
        maxY = -Infinity;
      const screenPts: Point2D[] = new Array(ent.boundary.length);
      for (let i = 0; i < ent.boundary.length; i++) {
        const sx = panX + ent.boundary[i].x * zoom;
        const sy = panY - ent.boundary[i].y * zoom;
        screenPts[i] = { x: sx, y: sy };
        if (sx < minX) minX = sx;
        if (sy < minY) minY = sy;
        if (sx > maxX) maxX = sx;
        if (sy > maxY) maxY = sy;
      }
      const boxW = maxX - minX;
      const boxH = maxY - minY;

      if (
        ent.pattern !== 'SOLID' &&
        ent.pattern !== 'GRADIENT' &&
        ((boxW < 5 && boxH < 5) || (fastLod && boxW < 14 && boxH < 14)) &&
        !isSelected &&
        !isHovered
      ) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(screenPts[0].x, screenPts[0].y);
        for (let i = 1; i < screenPts.length; i++) ctx.lineTo(screenPts[i].x, screenPts[i].y);
        ctx.closePath();
        ctx.globalAlpha = Math.max(0.05, Math.min(ctx.globalAlpha * 0.32, 0.35));
        ctx.fill();
        ctx.restore();
        break;
      }

      const hatchStyle = ent.hatchStyle ?? 0; // 0 = Normal, 1 = Outer, 2 = Ignore
      const rawHoles = hatchStyle === 2 ? [] : (ent.holes || []).filter((h) => h.length >= 3);
      const filteredHoles =
        hatchStyle === 1 && rawHoles.length > 1
          ? rawHoles.filter(
              (h, idx) =>
                !rawHoles.some((other, oIdx) => oIdx !== idx && pointInPolygon(h[0], other))
            )
          : rawHoles;

      const holeScreenLoops = filteredHoles.map((h) =>
        h.map((p) => ({ x: panX + p.x * zoom, y: panY - p.y * zoom }))
      );

      for (const hs of holeScreenLoops) {
        for (const sp of hs) {
          if (sp.x < minX) minX = sp.x;
          if (sp.y < minY) minY = sp.y;
          if (sp.x > maxX) maxX = sp.x;
          if (sp.y > maxY) maxY = sp.y;
        }
      }
      const fullBoxW = maxX - minX;
      const fullBoxH = maxY - minY;

      ctx.save();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(screenPts[0].x, screenPts[0].y);
      for (let i = 1; i < screenPts.length; i++) ctx.lineTo(screenPts[i].x, screenPts[i].y);
      ctx.closePath();
      for (const hs of holeScreenLoops) {
        ctx.moveTo(hs[0].x, hs[0].y);
        for (let i = 1; i < hs.length; i++) ctx.lineTo(hs[i].x, hs[i].y);
        ctx.closePath();
      }

      if (ent.backgroundColor && doc.settings.applySolidFill !== false) {
        ctx.save();
        ctx.fillStyle = applyVisualStyleColor(ent.backgroundColor, visualStyle, lightBg);
        ctx.globalAlpha = Math.max(0.05, ctx.globalAlpha * 0.34);
        ctx.fill('evenodd');
        ctx.restore();
      }

      if (ent.pattern === 'GRADIENT') {
        const { c1, c2 } = resolveGradientStops(ent, color);
        const col1 = applyVisualStyleColor(c1, visualStyle, lightBg);
        const col2 = applyVisualStyleColor(c2, visualStyle, lightBg);
        const cx = (minX + maxX) * 0.5;
        const cy = (minY + maxY) * 0.5;
        const gType = ent.gradientType || 'linear';
        const gAngle = degToRad(ent.gradientAngle ?? ent.angle ?? 0);
        const centered = ent.gradientCentered !== false;
        const radius = Math.max(4, Math.hypot(fullBoxW, fullBoxH) * 0.5);

        ctx.save();
        let fillGrad: CanvasGradient;
        if (gType === 'spherical' || gType === 'hemispherical' || gType === 'curved') {
          const focusOffX = centered ? 0 : Math.cos(-gAngle) * radius * 0.35;
          const focusOffY = centered ? 0 : Math.sin(-gAngle) * radius * 0.35;
          fillGrad = ctx.createRadialGradient(
            cx + focusOffX,
            cy + focusOffY,
            gType === 'hemispherical' ? radius * 0.08 : 0,
            cx,
            cy,
            gType === 'curved' ? radius * 1.15 : radius * 0.88
          );
          fillGrad.addColorStop(0, col2);
          fillGrad.addColorStop(1, col1);
        } else {
          const dx = Math.cos(-gAngle) * radius;
          const dy = Math.sin(-gAngle) * radius;
          fillGrad = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
          if (gType === 'cylindrical') {
            fillGrad.addColorStop(0, col1);
            fillGrad.addColorStop(0.5, col2);
            fillGrad.addColorStop(1, col1);
          } else if (gType === 'invcylindrical') {
            fillGrad.addColorStop(0, col2);
            fillGrad.addColorStop(0.5, col1);
            fillGrad.addColorStop(1, col2);
          } else if (centered) {
            fillGrad.addColorStop(0, col1);
            fillGrad.addColorStop(1, col2);
          } else {
            fillGrad.addColorStop(0, col1);
            fillGrad.addColorStop(0.75, col2);
            fillGrad.addColorStop(1, col1);
          }
        }
        ctx.fillStyle = fillGrad;
        ctx.globalAlpha = Math.max(0.08, Math.min(0.92, ctx.globalAlpha * 0.85));
        ctx.fill('evenodd');
        ctx.restore();
        if (isSelected || isHovered) ctx.stroke();
        ctx.restore();
        break;
      }

      if (ent.pattern === 'SOLID') {
        if (doc.settings.applySolidFill !== false) {
          ctx.globalAlpha = Math.max(0.035, ctx.globalAlpha * 0.42);
          ctx.fill('evenodd');
          if (isSelected || isHovered) ctx.stroke();
        } else {
          ctx.stroke();
        }
        ctx.restore();
        break;
      }

      if (fullBoxW < 1.5 && fullBoxH < 1.5) {
        ctx.globalAlpha = Math.min(ctx.globalAlpha, 0.45);
        ctx.stroke();
        ctx.restore();
        break;
      }

      if (isSelected || isHovered) {
        ctx.stroke();
      }
      ctx.clip('evenodd');
      ctx.lineWidth = Math.max(0.65, Math.min(1.0, lineWidth * 0.78));

      const diag = Math.hypot(fullBoxW, fullBoxH);
      let renderedFromDefLines = false;
      const effectiveDefLines =
        ent.definitionLines && ent.definitionLines.length > 0
          ? ent.definitionLines
          : compileHatchDefinitionLines(ent);

      if (effectiveDefLines.length > 0) {
        let wMinX = Infinity,
          wMinY = Infinity,
          wMaxX = -Infinity,
          wMaxY = -Infinity;
        for (const p of ent.boundary) {
          if (p.x < wMinX) wMinX = p.x;
          if (p.y < wMinY) wMinY = p.y;
          if (p.x > wMaxX) wMaxX = p.x;
          if (p.y > wMaxY) wMaxY = p.y;
        }
        const worldCorners = [
          { x: wMinX, y: wMinY },
          { x: wMaxX, y: wMinY },
          { x: wMaxX, y: wMaxY },
          { x: wMinX, y: wMaxY },
        ];

        const lineBatches: Array<[number, number, number, number]> = [];
        const dotBatches: Array<[number, number]> = [];
        const MAX_LINES = 1800;
        const MAX_DOTS = 2600;
        let usableDefLine = false;

        for (const dl of effectiveDefLines) {
          const ux = Math.cos(dl.angle);
          const uy = Math.sin(dl.angle);
          const nx = -uy;
          const ny = ux;
          let dPerp = dl.offset.x * nx + dl.offset.y * ny;
          if (Math.abs(dPerp) < 1e-6) {
            const offMag = Math.hypot(dl.offset.x, dl.offset.y);
            if (offMag < 1e-6) continue;
            dPerp = offMag;
          }
          usableDefLine = true;

          const baseN = dl.base.x * nx + dl.base.y * ny;
          let minN = Infinity,
            maxN = -Infinity,
            minU = Infinity,
            maxU = -Infinity;
          for (const c of worldCorners) {
            const cn = c.x * nx + c.y * ny;
            const cu = c.x * ux + c.y * uy;
            if (cn < minN) minN = cn;
            if (cn > maxN) maxN = cn;
            if (cu < minU) minU = cu;
            if (cu > maxU) maxU = cu;
          }

          const kA = Math.floor((minN - baseN) / dPerp) - 1;
          const kB = Math.ceil((maxN - baseN) / dPerp) + 1;
          const kMin = Math.min(kA, kB);
          const kMax = Math.max(kA, kB);
          const perpPx = Math.abs(dPerp) * camera.zoom;
          const rawRows = kMax - kMin + 1;
          const dashes = dl.dashLengths || [];
          const hasDots = dashes.some((d) => Math.abs(d) <= 1e-5);
          const dotCountInCycle = dashes.filter((d) => Math.abs(d) <= 1e-5).length;
          const period = dashes.reduce((acc, d) => acc + Math.abs(d), 0);
          const periodPx = period * camera.zoom;
          const maxRowsAllowed = Math.max(
            1,
            Math.floor((hasDots ? 180 : MAX_LINES) / Math.max(1, effectiveDefLines.length))
          );
          const kStep = Math.max(
            1,
            perpPx > 1e-4 ? Math.ceil((hasDots ? 4.2 : 3.0) / perpPx) : 1,
            Math.ceil(rawRows / maxRowsAllowed)
          );

          for (let k = kMin; k <= kMax; k += kStep) {
            const rx = dl.base.x + k * dl.offset.x;
            const ry = dl.base.y + k * dl.offset.y;
            const rowU = rx * ux + ry * uy;

            if (dashes.length === 0 || (period <= 1e-6 && !hasDots) || (!hasDots && periodPx < 2.4)) {
              if (lineBatches.length < MAX_LINES) {
                const t0 = minU - rowU - 1e-3;
                const t1 = maxU - rowU + 1e-3;
                const s1 = worldToScreen({ x: rx + ux * t0, y: ry + uy * t0 }, camera);
                const s2 = worldToScreen({ x: rx + ux * t1, y: ry + uy * t1 }, camera);
                lineBatches.push([s1.x, s1.y, s2.x, s2.y]);
              }
            } else {
              const effPeriod = Math.max(1e-5, period);
              const cStart = Math.floor((minU - rowU) / effPeriod) - 1;
              const cEnd = Math.ceil((maxU - rowU) / effPeriod) + 1;
              const cSpan = cEnd - cStart + 1;
              const maxCyclesForDots =
                hasDots && dotCountInCycle > 0
                  ? Math.max(
                      12,
                      Math.floor(
                        MAX_DOTS /
                          (Math.max(1, Math.ceil(rawRows / kStep)) *
                            dotCountInCycle *
                            effectiveDefLines.length)
                      )
                    )
                  : 120;
              const cStep = Math.max(1, Math.ceil(cSpan / Math.min(120, maxCyclesForDots)));
              for (let c = cStart; c <= cEnd; c += cStep) {
                let t = c * effPeriod;
                for (let di = 0; di < dashes.length; di++) {
                  const dv = dashes[di];
                  if (Math.abs(dv) <= 1e-5) {
                    if (dotBatches.length < MAX_DOTS) {
                      const sp = worldToScreen({ x: rx + ux * t, y: ry + uy * t }, camera);
                      dotBatches.push([sp.x, sp.y]);
                    }
                  } else if (dv > 0) {
                    if (lineBatches.length < MAX_LINES) {
                      const s1 = worldToScreen({ x: rx + ux * t, y: ry + uy * t }, camera);
                      const s2 = worldToScreen(
                        { x: rx + ux * (t + dv), y: ry + uy * (t + dv) },
                        camera
                      );
                      lineBatches.push([s1.x, s1.y, s2.x, s2.y]);
                    }
                    t += dv;
                  } else {
                    t += Math.abs(dv);
                  }
                }
              }
            }
          }
        }

        if (usableDefLine && (lineBatches.length > 0 || dotBatches.length > 0)) {
          renderedFromDefLines = true;
          if (lineBatches.length > 0) {
            ctx.beginPath();
            for (const [x1, y1, x2, y2] of lineBatches) {
              ctx.moveTo(x1, y1);
              ctx.lineTo(x2, y2);
            }
            ctx.stroke();
          }
          if (dotBatches.length > 0) {
            ctx.beginPath();
            for (const [dx, dy] of dotBatches) {
              ctx.rect(dx - 0.65, dy - 0.65, 1.3, 1.3);
            }
            ctx.fill();
          }
        }
      }

      if (!renderedFromDefLines) {
        const meta = getHatchPatternMeta(ent.pattern);
        const proc = meta.proceduralKind;
        const rawStep = Math.max(5.0, Math.min(34, (ent.scale || 100) * camera.zoom * 0.62));
        const stepPx = Math.max(rawStep, diag / 90);
        const rawPatUpper = (ent.patternNameRaw || '').toUpperCase();
        const areaSafeStep = Math.sqrt((Math.max(12, boxW) * Math.max(12, boxH)) / 2000);
        const cellStep = Math.max(5.5, Math.min(24, rawStep), areaSafeStep);
        const ixStart = Math.floor(minX / cellStep) - 1;
        const ixEnd = Math.ceil(maxX / cellStep) + 1;
        const iyStart = Math.floor(minY / cellStep) - 1;
        const iyEnd = Math.ceil(maxY / cellStep) + 1;

        if (proc === 'gravel') {
          ctx.beginPath();
          for (let ix = ixStart; ix <= ixEnd; ix++) {
            for (let iy = iyStart; iy <= iyEnd; iy++) {
              const h1 = ((((ix * 73856093) ^ (iy * 19349663)) >>> 0) % 256) / 256 - 0.5;
              const h2 = ((((ix * 83492791) ^ (iy * 2971215073)) >>> 0) % 256) / 256 - 0.5;
              const px = (ix + 0.5 + h1 * 0.55) * cellStep;
              const py = (iy + 0.5 + h2 * 0.55) * cellStep;
              const rx = Math.max(2.2, cellStep * (0.28 + Math.abs(h1) * 0.14));
              const ry = rx * 0.65;
              const rot = ((ix * 41 + iy * 83) % 360) * (Math.PI / 180) - degToRad(ent.angle || 0);
              for (let k = 0; k < 5; k++) {
                const a = rot + (k * Math.PI * 2) / 5;
                const vx = px + Math.cos(a) * rx;
                const vy = py + Math.sin(a) * ry;
                if (k === 0) ctx.moveTo(vx, vy);
                else ctx.lineTo(vx, vy);
              }
              ctx.closePath();
            }
          }
          ctx.stroke();
        } else if (proc === 'grass' || proc === 'swamp') {
          const rotRad = -degToRad(ent.angle || 0);
          const cosR = Math.cos(rotRad);
          const sinR = Math.sin(rotRad);
          ctx.beginPath();
          for (let ix = ixStart; ix <= ixEnd; ix++) {
            for (let iy = iyStart; iy <= iyEnd; iy++) {
              const h1 = ((((ix * 73856093) ^ (iy * 19349663)) >>> 0) % 256) / 256 - 0.5;
              const h2 = ((((ix * 83492791) ^ (iy * 2971215073)) >>> 0) % 256) / 256 - 0.5;
              const px = (ix + 0.5 + h1 * 0.55) * cellStep;
              const py = (iy + 0.5 + h2 * 0.55) * cellStep;
              const sz = Math.max(2.4, cellStep * 0.36);
              const tPt = (dx: number, dy: number) => ({
                x: px + dx * cosR - dy * sinR,
                y: py + dx * sinR + dy * cosR,
              });
              if (proc === 'swamp') {
                const l = tPt(-sz * 0.75, 0);
                const r = tPt(sz * 0.75, 0);
                ctx.moveTo(l.x, l.y);
                ctx.lineTo(r.x, r.y);
              }
              const b0 = tPt(0, 0);
              const b1 = tPt(-sz * 0.45, -sz * 0.85);
              const b2 = tPt(0, -sz * 1.1);
              const b3 = tPt(sz * 0.45, -sz * 0.85);
              ctx.moveTo(b0.x, b0.y);
              ctx.lineTo(b1.x, b1.y);
              ctx.moveTo(b0.x, b0.y);
              ctx.lineTo(b2.x, b2.y);
              ctx.moveTo(b0.x, b0.y);
              ctx.lineTo(b3.x, b3.y);
            }
          }
          ctx.stroke();
        } else if (proc === 'insul') {
          const cx = (minX + maxX) / 2;
          const cy = (minY + maxY) / 2;
          ctx.translate(cx, cy);
          ctx.rotate(-degToRad(ent.angle || 0));
          const pitch = Math.max(8, stepPx * 1.6);
          ctx.beginPath();
          for (let y = -diag; y <= diag; y += pitch) {
            let x = -diag;
            ctx.moveTo(x, y);
            let up = true;
            while (x < diag) {
              const nx = x + pitch * 0.42;
              const ny = y + (up ? -pitch * 0.36 : pitch * 0.36);
              ctx.quadraticCurveTo(x + pitch * 0.21, y + (up ? -pitch * 0.48 : pitch * 0.48), nx, ny);
              x = nx;
              up = !up;
            }
          }
          ctx.stroke();
        } else if (proc === 'concrete' || proc === 'sacncr' || proc === 'sand' || proc === 'dots' || proc === 'plast' || ent.pattern === 'DOTS') {
          const isConcrete = proc === 'concrete' || proc === 'sacncr' || rawPatUpper.includes('CONC');
          const dotStep = Math.max(4.5, Math.min(16, rawStep), areaSafeStep);
          const dxStart = Math.floor(minX / dotStep);
          const dxEnd = Math.ceil(maxX / dotStep);
          const dyStart = Math.floor(minY / dotStep);
          const dyEnd = Math.ceil(maxY / dotStep);

          ctx.beginPath();
          for (let ix = dxStart; ix <= dxEnd; ix++) {
            for (let iy = dyStart; iy <= dyEnd; iy++) {
              const isRegularDots = proc === 'dots' && !isConcrete;
              const h1 = isRegularDots ? 0 : ((((ix * 73856093) ^ (iy * 19349663)) >>> 0) % 256) / 256 - 0.5;
              const h2 = isRegularDots ? 0 : ((((ix * 83492791) ^ (iy * 2971215073)) >>> 0) % 256) / 256 - 0.5;
              const px = (ix + 0.5 + h1 * 0.72) * dotStep;
              const py = (iy + 0.5 + h2 * 0.72) * dotStep;
              if (isConcrete && ((ix + iy * 3) & 7) === 0) {
                const sz = Math.max(2.0, dotStep * 0.36);
                const rot = ((ix * 37 + iy * 71) % 360) * (Math.PI / 180);
                ctx.moveTo(px + Math.cos(rot) * sz, py + Math.sin(rot) * sz);
                ctx.lineTo(px + Math.cos(rot + 2.15) * sz * 0.9, py + Math.sin(rot + 2.15) * sz * 0.9);
                ctx.lineTo(px + Math.cos(rot + 4.3) * sz * 0.85, py + Math.sin(rot + 4.3) * sz * 0.85);
                ctx.closePath();
              } else {
                ctx.rect(px - 0.7, py - 0.7, 1.4, 1.4);
              }
            }
          }
          if (isConcrete) {
            ctx.fill();
            ctx.stroke();
          } else {
            ctx.fill();
          }
        } else {
          // Fallback lines
          const cx = (minX + maxX) / 2;
          const cy = (minY + maxY) / 2;
          ctx.translate(cx, cy);
          ctx.rotate(-degToRad((ent.angle ?? 0) + 45));
          ctx.beginPath();
          for (let d = -diag; d <= diag; d += stepPx) {
            ctx.moveTo(-diag, d);
            ctx.lineTo(diag, d);
          }
          ctx.stroke();
        }
      }
      ctx.restore();
      break;
    }
    case 'attdef': {
      if (ent.invisible && !isSelected && !isHovered) break;
      const annoMul = resolveEntityAnnoScaleFactor(ent, doc);
      const px = ent.height * annoMul * camera.zoom;
      if (px < 1.2) break;
      const s = worldToScreen(ent.position, camera);
      const style = textStyleMap?.get(ent.styleId) || doc.textStyles.find((ts) => ts.id === ent.styleId) || doc.textStyles[0];
      const baseFont = style?.fontFamily || '"JetBrains Mono", monospace';
      const label = ent.defaultValue ? `[${ent.tag}: ${ent.defaultValue}]` : `[${ent.tag}]`;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(-degToRad(ent.rotation || 0));
      ctx.font = `600 ${px}px ${baseFont}`;
      ctx.textAlign = ent.align || 'left';
      ctx.textBaseline = 'alphabetic';
      const tw = ctx.measureText(label).width;
      ctx.save();
      ctx.globalAlpha *= 0.45;
      ctx.setLineDash([3, 3]);
      ctx.strokeRect(-2, -px * 0.95, tw + 4, px * 1.2);
      ctx.restore();
      ctx.fillText(label, 0, 0);
      ctx.restore();
      break;
    }
    case 'text':
    case 'mtext': {
      const annoMul = resolveEntityAnnoScaleFactor(ent, doc);
      const px = ent.height * annoMul * camera.zoom;
      if (px < (fastLod && !isSelected && !isHovered ? 2.2 : 1.0)) break;
      const s = worldToScreen(ent.position, camera);
      const rawParagraphs = ent.text.split('\n');
      const style = textStyleMap?.get(ent.styleId) || doc.textStyles.find((ts) => ts.id === ent.styleId) || doc.textStyles[0];
      const baseFont =
        !style || (style.id === 'txt_standard' && !style.fontName)
          ? '"Plus Jakarta Sans", "Segoe UI", Arial, sans-serif'
          : style.fontFamily || 'sans-serif';

      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(-degToRad(ent.rotation));

      const rawWf = ent.widthFactor ?? style?.widthFactor ?? 1;
      const wf = Math.max(0.25, Math.min(4, rawWf));
      const scaleXSign = style?.backwards ? -1 : 1;
      const scaleYSign = style?.upsideDown ? -1 : 1;
      if (Math.abs(wf - 1) > 0.02 || scaleXSign < 0 || scaleYSign < 0) {
        ctx.scale(wf * scaleXSign, scaleYSign);
      }
      const oblique = ent.obliqueAngle ?? style?.obliqueAngle ?? 0;
      if (Math.abs(oblique) > 0.25) {
        ctx.transform(1, 0, -Math.tan(degToRad(Math.max(-75, Math.min(75, oblique)))), 1, 0, 0);
      }

      const fontWeight = px < 10 ? 500 : 400;
      ctx.font = `${fontWeight} ${px}px ${baseFont}`;

      let hAlign: CanvasTextAlign = ent.align || 'left';
      let vAlign: 'top' | 'middle' | 'bottom' = ent.verticalAlign || (ent.type === 'mtext' ? 'top' : 'bottom');
      if (ent.justify) {
        if (ent.justify.endsWith('L')) hAlign = 'left';
        else if (ent.justify.endsWith('C')) hAlign = 'center';
        else if (ent.justify.endsWith('R')) hAlign = 'right';
        if (ent.justify.startsWith('T')) vAlign = 'top';
        else if (ent.justify.startsWith('M')) vAlign = 'middle';
        else if (ent.justify.startsWith('B')) vAlign = 'bottom';
      }

      ctx.textAlign = hAlign;
      ctx.textBaseline =
        vAlign === 'top'
          ? 'top'
          : vAlign === 'middle'
            ? 'middle'
            : ent.type === 'mtext'
              ? 'bottom'
              : 'alphabetic';

      const wrappedLines: string[] = [];
      const wrapWidthPx = ent.type === 'mtext' && ent.width > 0 ? (ent.width * camera.zoom) / wf : 0;
      if (wrapWidthPx > px * 1.5) {
        for (const para of rawParagraphs) {
          const words = para.split(/\s+/);
          let current = '';
          for (const word of words) {
            const candidate = current ? `${current} ${word}` : word;
            if (current && ctx.measureText(candidate).width > wrapWidthPx) {
              wrappedLines.push(current);
              current = word;
            } else {
              current = candidate;
            }
          }
          wrappedLines.push(current);
        }
      } else {
        wrappedLines.push(...rawParagraphs);
      }

      const lsFactor = ent.type === 'mtext' && ent.lineSpacingFactor ? Math.max(0.8, Math.min(3, ent.lineSpacingFactor)) : 1;
      const lineStep = px * 1.25 * lsFactor;
      const totalLines = wrappedLines.length;
      const getYOff = (idx: number) =>
        vAlign === 'middle'
          ? (idx - (totalLines - 1) / 2) * lineStep
          : vAlign === 'bottom'
            ? -(totalLines - 1 - idx) * lineStep
            : idx * lineStep;

      if (ent.type === 'mtext' && ent.backgroundMask && totalLines > 0) {
        let maxW = 0;
        for (const line of wrappedLines) {
          const w = ctx.measureText(line).width;
          if (w > maxW) maxW = w;
        }
        const padX = Math.max(2, px * 0.2);
        const padY = Math.max(1.5, px * 0.15);
        const boxX = hAlign === 'center' ? -maxW / 2 - padX : hAlign === 'right' ? -maxW - padX : -padX;
        const firstY = getYOff(0);
        const lastY = getYOff(totalLines - 1);
        const topOffset =
          vAlign === 'top' ? firstY - padY : vAlign === 'middle' ? firstY - px * 0.55 - padY : firstY - px - padY;
        const bottomOffset =
          vAlign === 'top' ? lastY + px * 1.05 + padY : vAlign === 'middle' ? lastY + px * 0.55 + padY : lastY + padY;
        const textFill = ctx.fillStyle;
        ctx.fillStyle = ent.backgroundFillColor || resolveVisualStyleBg(doc);
        ctx.fillRect(boxX, topOffset, maxW + padX * 2, Math.max(px, bottomOffset - topOffset));
        ctx.fillStyle = textFill;
      }

      if (ent.type === 'mtext' && ent.richTextRaw) {
        const richLines = parseMTextRichLines(ent.richTextRaw);
        const totalRich = richLines.length;
        const baseFill = ctx.fillStyle;
        const getRichY = (idx: number) =>
          vAlign === 'middle'
            ? (idx - (totalRich - 1) / 2) * lineStep
            : vAlign === 'bottom'
              ? -(totalRich - 1 - idx) * lineStep
              : idx * lineStep;

        richLines.forEach((tokens, li) => {
          const yBase = getRichY(li);
          const widths = tokens.map((tok) => {
            const fPx = Math.max(1, px * tok.style.heightScale);
            const fFam = tok.style.fontFamily || baseFont;
            const fw = tok.style.bold ? 700 : fontWeight;
            const fi = tok.style.italic ? 'italic ' : '';
            ctx.font = `${fi}${fw} ${fPx}px ${fFam}`;
            if (tok.fraction) {
              ctx.font = `${fi}${fw} ${Math.max(1, fPx * 0.65)}px ${fFam}`;
              return Math.max(ctx.measureText(tok.fraction.num).width, ctx.measureText(tok.fraction.den).width) + fPx * 0.25;
            }
            return ctx.measureText(tok.text).width;
          });
          const lineW = widths.reduce((a, b) => a + b, 0);
          let curX = hAlign === 'center' ? -lineW / 2 : hAlign === 'right' ? -lineW : 0;

          if (ent.backgroundMask && lineW > 0) {
            ctx.fillStyle = ent.backgroundFillColor || resolveVisualStyleBg(doc);
            ctx.fillRect(curX - px * 0.15, yBase - px * 0.1, lineW + px * 0.3, px * 1.15);
            ctx.fillStyle = baseFill;
          }

          tokens.forEach((tok, ti) => {
            const w = widths[ti];
            const fPx = Math.max(1, px * tok.style.heightScale);
            const fFam = tok.style.fontFamily || baseFont;
            const fw = tok.style.bold ? 700 : fontWeight;
            const fi = tok.style.italic ? 'italic ' : '';
            ctx.fillStyle = tok.style.color || baseFill;
            ctx.textAlign = 'left';

            if (tok.fraction) {
              const fracPx = Math.max(1, fPx * 0.65);
              ctx.font = `${fi}${fw} ${fracPx}px ${fFam}`;
              const cx = curX + w / 2;
              const yMid = vAlign === 'top' ? yBase + fPx * 0.5 : vAlign === 'bottom' ? yBase - fPx * 0.5 : yBase;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'bottom';
              ctx.fillText(tok.fraction.num, cx, yMid - 0.5);
              ctx.textBaseline = 'top';
              ctx.fillText(tok.fraction.den, cx, yMid + 0.5);
              if (tok.fraction.kind !== 'tolerance') {
                ctx.beginPath();
                ctx.strokeStyle = String(ctx.fillStyle);
                ctx.lineWidth = Math.max(0.6, fPx * 0.05);
                ctx.moveTo(curX + 1, yMid);
                ctx.lineTo(curX + w - 1, yMid);
                ctx.stroke();
              }
              ctx.textBaseline = vAlign === 'top' ? 'top' : vAlign === 'middle' ? 'middle' : 'bottom';
            } else {
              ctx.font = `${fi}${fw} ${fPx}px ${fFam}`;
              ctx.fillText(tok.text, curX, yBase);
              if (tok.style.underline || tok.style.overline || tok.style.strikethrough) {
                ctx.beginPath();
                ctx.strokeStyle = String(ctx.fillStyle);
                ctx.lineWidth = Math.max(0.6, fPx * 0.06);
                if (tok.style.underline) {
                  const uy = vAlign === 'top' ? yBase + fPx * 1.02 : vAlign === 'middle' ? yBase + fPx * 0.52 : yBase + 1;
                  ctx.moveTo(curX, uy);
                  ctx.lineTo(curX + w, uy);
                }
                if (tok.style.overline) {
                  const oy = vAlign === 'top' ? yBase - 1 : vAlign === 'middle' ? yBase - fPx * 0.52 : yBase - fPx * 1.02;
                  ctx.moveTo(curX, oy);
                  ctx.lineTo(curX + w, oy);
                }
                if (tok.style.strikethrough) {
                  const sy = vAlign === 'top' ? yBase + fPx * 0.5 : vAlign === 'middle' ? yBase : yBase - fPx * 0.5;
                  ctx.moveTo(curX, sy);
                  ctx.lineTo(curX + w, sy);
                }
                ctx.stroke();
              }
            }
            curX += w;
          });
        });
        ctx.restore();
        break;
      }

      const shxFont = getShxFont(style?.fontName) || getShxFont(style?.fontFamily);
      if (shxFont && shxFont.glyphs.size > 0) {
        const prevStroke = ctx.strokeStyle;
        const prevLineWidth = ctx.lineWidth;
        const prevCap = ctx.lineCap;
        const prevJoin = ctx.lineJoin;
        const prevDash = ctx.getLineDash();
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = Math.max(0.8, Math.min(2.2, px * 0.06));
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.setLineDash([]);

        const complexScriptRe = /[\u0980-\u09FF\u0600-\u06FF\u0900-\u097F\u0E00-\u0E7F]/;

        wrappedLines.forEach((line, idx) => {
          const yOff = getYOff(idx);
          if (!line) return;
          // Preserve complex-script shaping (e.g. Bengali/Arabic) via font fallback.
          if (complexScriptRe.test(line)) {
            ctx.fillText(line, 0, yOff);
            return;
          }
          // widthFactor and oblique are already applied on the canvas transform.
          const layout = layoutShxGlyphRuns(shxFont, line, px, 1, 0);
          if (layout.shxGlyphCount > 0) {
            const startX =
              hAlign === 'center' ? -layout.width / 2 : hAlign === 'right' ? -layout.width : 0;
            const baselineY =
              vAlign === 'top' ? yOff + px : vAlign === 'middle' ? yOff + px * 0.5 : yOff;
            const prevAlign = ctx.textAlign;
            const prevBaseline = ctx.textBaseline;
            ctx.beginPath();
            for (const run of layout.runs) {
              if (run.kind === 'shx') {
                for (const poly of run.polylines) {
                  if (poly.length < 2) continue;
                  ctx.moveTo(startX + poly[0].x, baselineY - poly[0].y);
                  for (let k = 1; k < poly.length; k++) {
                    ctx.lineTo(startX + poly[k].x, baselineY - poly[k].y);
                  }
                }
              }
            }
            ctx.stroke();
            if (layout.missingCount > 0) {
              ctx.textAlign = 'left';
              ctx.textBaseline = 'alphabetic';
              for (const run of layout.runs) {
                if (run.kind === 'fallback' && run.text.trim().length > 0) {
                  ctx.fillText(run.text, startX + run.startX, baselineY);
                }
              }
              ctx.textAlign = prevAlign;
              ctx.textBaseline = prevBaseline;
            }
          } else {
            ctx.fillText(line, 0, yOff);
          }
        });

        ctx.strokeStyle = prevStroke;
        ctx.lineWidth = prevLineWidth;
        ctx.lineCap = prevCap;
        ctx.lineJoin = prevJoin;
        ctx.setLineDash(prevDash);
        ctx.restore();
        break;
      }

      wrappedLines.forEach((line, idx) => {
        ctx.fillText(line, 0, getYOff(idx));
      });
      ctx.restore();
      break;
    }
    case 'blockref': {
      const def = doc.blocks[ent.blockName];
      if (!def) {
        if (isSelected) {
          const s = worldToScreen(ent.position, camera);
          ctx.strokeRect(s.x - 4, s.y - 4, 8, 8);
        }
        break;
      }
      if (depth >= 8) break;
      const blkBox = depth === 0 ? getCachedEntityBBox(ent, doc.blocks) : undefined;
      if (blkBox && !isSelected && !isHovered) {
        const bwPx = (blkBox.maxX - blkBox.minX) * camera.zoom;
        const bhPx = (blkBox.maxY - blkBox.minY) * camera.zoom;
        if (bwPx < 1.2 && bhPx < 1.2) {
          const s = worldToScreen(ent.position, camera);
          ctx.fillRect(s.x - 0.75, s.y - 0.75, 1.5, 1.5);
          break;
        }
        if (
          def.entities.length > 12 &&
          ((bwPx < 7 && bhPx < 7) || (fastLod && bwPx < 14 && bhPx < 14))
        ) {
          const sx0 = camera.panX + blkBox.minX * camera.zoom;
          const sx1 = camera.panX + blkBox.maxX * camera.zoom;
          const sy0 = camera.panY - blkBox.maxY * camera.zoom;
          const sy1 = camera.panY - blkBox.minY * camera.zoom;
          ctx.lineWidth = Math.max(0.7, lineWidth * 0.85);
          ctx.strokeRect(sx0, sy0, Math.max(1.5, sx1 - sx0), Math.max(1.5, sy1 - sy0));
          break;
        }
      }
      const visibleChildren = getVisibleBlockEntitiesForRef(def, ent);
      const effBlockRef: typeof ent =
        ent.flipX || ent.flipY || ent.stretchX !== undefined || ent.stretchY !== undefined
          ? {
              ...ent,
              scaleX: (ent.scaleX || 1) * (ent.flipX ? -1 : 1) * (ent.stretchX ?? 1),
              scaleY: (ent.scaleY || 1) * (ent.flipY ? -1 : 1) * (ent.stretchY ?? 1),
            }
          : ent;
      const shouldCullChildren = Boolean(viewBBox) && visibleChildren.length > 12;
      const hasXClip = Boolean(ent.clipPolygon && ent.clipPolygon.length >= 3);
      if (hasXClip) {
        ctx.save();
        ctx.beginPath();
        const cp0 = worldToScreen(ent.clipPolygon![0], camera);
        ctx.moveTo(cp0.x, cp0.y);
        for (let ci = 1; ci < ent.clipPolygon!.length; ci++) {
          const cpi = worldToScreen(ent.clipPolygon![ci], camera);
          ctx.lineTo(cpi.x, cpi.y);
        }
        ctx.closePath();
        ctx.clip();
      }
      for (let ci = 0; ci < visibleChildren.length; ci++) {
        const child = visibleChildren[ci];
        if (child.type === 'attdef') continue;
        const childLayer = layerMap.get(child.layerId);
        if (childLayer && (!childLayer.visible || childLayer.frozen) && child.layerId !== '0') {
          continue;
        }
        const transformed = transformEntityForBlock(child, effBlockRef, def.basePoint);
        if (shouldCullChildren && viewBBox && transformed.type !== 'xline' && transformed.type !== 'ray') {
          const cb = getEntityBBox(transformed, doc.blocks, depth + 1);
          if (
            cb.maxX < viewBBox.minX ||
            cb.minX > viewBBox.maxX ||
            cb.maxY < viewBBox.minY ||
            cb.minY > viewBBox.maxY
          ) {
            continue;
          }
        }
        drawEntity(
          ctx,
          transformed,
          doc,
          layerMap,
          dimMap,
          camera,
          isSelected,
          isHovered,
          viewW,
          viewH,
          depth + 1,
          viewBBox,
          allowSelectionGlow,
          trans,
          fastLod,
          textStyleMap
        );
      }
      if (hasXClip) {
        ctx.restore();
      }

      // Render block attributes (if block defines attributes or instance overrides exist)
      if (!fastLod) {
        const rad = degToRad(ent.rotation || 0);
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const defs = def.attributes || [];
        const renderedTags = new Set<string>();

        const drawAttrLabel = (
          tag: string,
          val: string,
          localPos: Point2D,
          height: number,
          rotDeg: number,
          align: 'left' | 'center' | 'right',
          invisible?: boolean
        ) => {
          const meta = ent.attributeMeta?.[tag];
          if (invisible || meta?.visible === false) return;
          if (!val) return;
          const lx = (localPos.x - def.basePoint.x) * ent.scaleX + (meta?.offset?.x ?? 0);
          const ly = (localPos.y - def.basePoint.y) * ent.scaleY + (meta?.offset?.y ?? 0);
          const wx = ent.position.x + lx * cos - ly * sin;
          const wy = ent.position.y + lx * sin + ly * cos;
          const scr = worldToScreen({ x: wx, y: wy }, camera);
          const px = Math.max(1.2, height * Math.abs(ent.scaleY || 1) * camera.zoom);
          if (px < 1.8) return;
          ctx.save();
          ctx.translate(scr.x, scr.y);
          ctx.rotate(-degToRad((ent.rotation || 0) + rotDeg));
          ctx.font = `500 ${Math.min(72, px)}px "Plus Jakarta Sans", "Segoe UI", sans-serif`;
          ctx.textAlign = align || 'left';
          ctx.textBaseline = 'alphabetic';
          ctx.fillText(val, 0, 0);
          ctx.restore();
        };

        for (const defAttr of defs) {
          renderedTags.add(defAttr.tag);
          const val = ent.attributes?.[defAttr.tag] ?? defAttr.defaultValue ?? '';
          drawAttrLabel(
            defAttr.tag,
            val,
            defAttr.position || { x: 0, y: 0 },
            defAttr.height || 150,
            defAttr.rotation || 0,
            defAttr.align || 'left',
            defAttr.invisible
          );
        }
        if (ent.attributes) {
          let extraIdx = 0;
          for (const [tag, val] of Object.entries(ent.attributes)) {
            if (renderedTags.has(tag)) continue;
            drawAttrLabel(
              tag,
              val,
              { x: def.basePoint.x, y: def.basePoint.y - extraIdx * 220 },
              140,
              0,
              'left',
              false
            );
            extraIdx++;
          }
        }
      }
      break;
    }
    case 'dimension': {
      const style = dimMap.get(ent.styleId) || doc.dimStyles[0];
      const annoMul = resolveEntityAnnoScaleFactor(ent, doc);
      const scaledStyle = annoMul === 1 ? style : { ...style, textHeight: style.textHeight * annoMul, arrowSize: style.arrowSize * annoMul };
      drawDimensionEntity(ctx, ent, scaledStyle, color, isSelected, camera, resolveVisualStyleBg(doc), doc.settings);
      break;
    }
    case 'leader': {
      const annoMul = resolveEntityAnnoScaleFactor(ent, doc);
      const rawTextPx = Math.max(0.5, ent.textHeight * annoMul * camera.zoom);
      const clampedPx = Math.min(72, rawTextPx);
      const fontScaleToWorld = camera.zoom > 1e-9 ? rawTextPx / (clampedPx * camera.zoom) : 1;
      const isBold = Boolean(ent.fontBold);
      const isItalic = Boolean(ent.fontItalic);
      const measureWidthWorld = (line: string, fontHeightWorld: number, fontFamily: string): number => {
        const px = Math.max(1, Math.min(72, fontHeightWorld * camera.zoom));
        ctx.font = `${isItalic ? 'italic ' : ''}${isBold ? 700 : 400} ${px}px ${fontFamily}`;
        return ctx.measureText(line).width * (camera.zoom > 1e-9 ? (fontHeightWorld * camera.zoom) / (px * camera.zoom) : fontScaleToWorld);
      };
      const layout = computeLeaderLayout(ent, doc, annoMul, measureWidthWorld);
      const strokeClr =
        layout.leaderColor && !isSelected && !isHovered
          ? applyVisualStyleColor(layout.leaderColor, visualStyle, lightBg)
          : color;
      const textClr =
        layout.textColor && !isSelected && !isHovered
          ? applyVisualStyleColor(layout.textColor, visualStyle, lightBg)
          : color;
      const maskClr = layout.backgroundMaskColor || resolveVisualStyleBg(doc);

      const traceWorldRoundedRect = (
        x: number,
        y: number,
        w: number,
        h: number,
        r: number
      ) => {
        const rr = Math.max(0, Math.min(r, w / 2, h / 2));
        ctx.beginPath();
        ctx.moveTo(x + rr, y);
        ctx.lineTo(x + w - rr, y);
        if (rr > 0) ctx.arcTo(x + w, y, x + w, y + rr, rr);
        ctx.lineTo(x + w, y + h - rr);
        if (rr > 0) ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
        ctx.lineTo(x + rr, y + h);
        if (rr > 0) ctx.arcTo(x, y + h, x, y + h - rr, rr);
        ctx.lineTo(x, y + rr);
        if (rr > 0) ctx.arcTo(x, y, x + rr, y, rr);
        ctx.closePath();
      };

      // Smooth branch hover / edit / selection highlight evaluation
      const hoverArmRec =
        leaderAnimCtx?.hoveredLeaderArm?.entityId === ent.id ? leaderAnimCtx.hoveredLeaderArm : null;
      const isEditingThis = leaderAnimCtx?.editingLeaderId === ent.id;
      const rawHoverP = hoverArmRec ? Math.max(0, Math.min(1, hoverArmRec.progress)) : isHovered ? 1 : 0;
      const easeHoverT = 1 - Math.pow(1 - rawHoverP, 3);
      const reducedMotion = Boolean(leaderAnimCtx?.reducedMotion);
      const animTimeMs = leaderAnimCtx?.animTimeMs || 0;
      const pulse = reducedMotion ? 0.78 : 0.62 + 0.38 * (0.5 + 0.5 * Math.sin(animTimeMs * 0.0055));
      const hoverMode = hoverArmRec?.mode || (isEditingThis ? 'edit' : isSelected ? 'select' : 'hover');
      const targetArmIdx = hoverArmRec ? hoverArmRec.armIndex : isHovered ? -1 : -2;
      const accentHex =
        hoverMode === 'remove'
          ? '#fb7185'
          : hoverMode === 'add'
            ? '#4ade80'
            : '#38bdf8';
      const accentBrightHex =
        hoverMode === 'remove'
          ? '#fda4af'
          : hoverMode === 'add'
            ? '#86efac'
            : '#bae6fd';

      ctx.strokeStyle = strokeClr;
      ctx.fillStyle = strokeClr;
      const arrowPx = Math.max(1.8, Math.min(18, layout.arrowSize * camera.zoom));
      layout.arms.forEach((arm, armIdx) => {
        if (arm.strokePts.length < 2) return;
        const scrPts = arm.strokePts.map((p) => worldToScreen(p, camera));
        const isTargetArm = isEditingThis || targetArmIdx === -1 || targetArmIdx === armIdx;
        const isSiblingHighlight = !isTargetArm && (easeHoverT > 0.02 || isSelected) && layout.arms.length > 1;
        const armStrength = isEditingThis
          ? Math.max(easeHoverT, 0.78 * pulse)
          : isTargetArm
            ? easeHoverT
            : isSiblingHighlight
              ? Math.max(easeHoverT * 0.34, isSelected ? 0.25 : 0)
              : 0;

        // 1. Animated luminous outer halo pass for hovered / active / selected branch arms
        if (armStrength > 0.02) {
          ctx.save();
          ctx.setLineDash([]);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.strokeStyle = accentHex;
          ctx.globalAlpha = (isTargetArm ? 0.34 : 0.16) * armStrength;
          ctx.lineWidth = lineWidth + (isTargetArm ? 4.5 * armStrength : 2.2 * armStrength);
          if (allowSelectionGlow && isTargetArm) {
            ctx.shadowColor = accentHex;
            ctx.shadowBlur = 10 * armStrength;
          }
          ctx.beginPath();
          ctx.moveTo(scrPts[0].x, scrPts[0].y);
          for (let i = 1; i < scrPts.length; i++) ctx.lineTo(scrPts[i].x, scrPts[i].y);
          ctx.stroke();
          ctx.restore();
        }

        // 2. Base arm stroke
        ctx.save();
        if (isTargetArm && easeHoverT > 0.25 && !isSelected) {
          ctx.strokeStyle = accentBrightHex;
          ctx.lineWidth = lineWidth + 1.1 * easeHoverT;
        } else {
          ctx.strokeStyle = strokeClr;
        }
        ctx.beginPath();
        ctx.moveTo(scrPts[0].x, scrPts[0].y);
        for (let i = 1; i < scrPts.length; i++) ctx.lineTo(scrPts[i].x, scrPts[i].y);
        ctx.stroke();
        ctx.restore();

        // 3. Smooth flowing dash highlight along the active hovered / edited / remove-target branch
        if (isTargetArm && armStrength > 0.18 && (hoverMode === 'remove' || hoverMode === 'add' || isEditingThis || layout.arms.length > 1 || easeHoverT > 0.2)) {
          ctx.save();
          ctx.strokeStyle = accentBrightHex;
          ctx.globalAlpha = 0.78 * armStrength;
          ctx.lineWidth = Math.max(1.2, lineWidth * 0.9);
          ctx.setLineDash([7, 7]);
          ctx.lineDashOffset = reducedMotion ? 0 : -(animTimeMs * 0.026);
          ctx.beginPath();
          ctx.moveTo(scrPts[0].x, scrPts[0].y);
          for (let i = 1; i < scrPts.length; i++) ctx.lineTo(scrPts[i].x, scrPts[i].y);
          ctx.stroke();
          ctx.restore();
        }

        if (layout.hasArrowhead && arrowPx >= 1.8) {
          const fromScr = worldToScreen(arm.arrowFrom, camera);
          const tipScr = worldToScreen(arm.arrowTip, camera);
          const arrClr = isTargetArm && armStrength > 0.35 ? accentBrightHex : strokeClr;
          drawArrowhead(ctx, fromScr, tipScr, arrowPx, arrClr, layout.arrowStyle, maskClr);

          // Arrowhead focus halo ring when arm is hovered/active
          if (isTargetArm && armStrength > 0.08) {
            ctx.save();
            ctx.setLineDash([]);
            ctx.strokeStyle = accentHex;
            ctx.globalAlpha = 0.65 * armStrength;
            ctx.lineWidth = 1.4;
            const ringR = Math.max(4, arrowPx * (0.55 + 0.35 * armStrength));
            ctx.beginPath();
            ctx.arc(tipScr.x, tipScr.y, ringR, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }

        // Branch badge indicator (#1, #2...) on multileader branches during hover/edit/remove
        if (
          isTargetArm &&
          armStrength > 0.25 &&
          scrPts.length >= 2 &&
          (layout.arms.length > 1 || isEditingThis || hoverMode === 'remove')
        ) {
          const midPt = scrPts[Math.floor(scrPts.length / 2)] || scrPts[0];
          const prevPt = scrPts[0];
          const bx = (prevPt.x + midPt.x) * 0.5;
          const by = (prevPt.y + midPt.y) * 0.5;
          ctx.save();
          ctx.setLineDash([]);
          ctx.globalAlpha = Math.min(0.95, armStrength);
          ctx.fillStyle = '#0c121a';
          ctx.strokeStyle = accentHex;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(bx, by, 7.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = accentBrightHex;
          ctx.font = '700 9px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${armIdx + 1}`, bx, by + 0.5);
          ctx.restore();
        }
      });

      // Selected or edited multileader junction node indicator at elbow/landing
      if ((isSelected && ent.isMulti && layout.arms.length > 1) || isEditingThis || (easeHoverT > 0.2 && layout.arms.length > 1)) {
        const elbowScr = worldToScreen(layout.elbowPoint, camera);
        const jAlpha = isEditingThis ? 0.85 : Math.max(isSelected ? 0.55 : 0, easeHoverT * 0.85);
        if (jAlpha > 0.05) {
          ctx.save();
          ctx.setLineDash([]);
          ctx.globalAlpha = jAlpha;
          ctx.fillStyle = '#0b1118';
          ctx.strokeStyle = accentHex;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(elbowScr.x, elbowScr.y, 3.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      if (layout.underlineSeg) {
        const ua = worldToScreen(layout.underlineSeg[0], camera);
        const ub = worldToScreen(layout.underlineSeg[1], camera);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(ua.x, ua.y);
        ctx.lineTo(ub.x, ub.y);
        ctx.stroke();
        ctx.restore();
      }

      if (layout.contentType === 'block' && layout.tagCenter) {
        if (layout.tagBlockDef && depth < 4) {
          const defBBox = getDocumentBBox(layout.tagBlockDef.entities, doc.blocks);
          const defSpan = defBBox ? Math.max(1e-3, defBBox.maxX - defBBox.minX, defBBox.maxY - defBBox.minY) : 1;
          const blkScale = (layout.tagRx * 2) / defSpan;
          const cxDef = defBBox ? (defBBox.minX + defBBox.maxX) / 2 : 0;
          const cyDef = defBBox ? (defBBox.minY + defBBox.maxY) / 2 : 0;
          const pseudoRef = {
            id: `${ent.id}_tagblk`,
            type: 'blockref' as const,
            layerId: ent.layerId,
            color: strokeClr,
            linetype: 'Continuous' as const,
            lineweight: ent.lineweight,
            transparency: ent.transparency,
            blockName: layout.tagBlockDef.name,
            position: layout.tagCenter,
            scaleX: blkScale,
            scaleY: blkScale,
            rotation: 0,
          };
          for (const child of layout.tagBlockDef.entities) {
            const tr = transformEntityForBlock(child, pseudoRef, { x: cxDef, y: cyDef });
            drawEntity(ctx, tr, doc, layerMap, dimMap, camera, isSelected, isHovered, viewW, viewH, depth + 1, viewBBox, false, fallbackTransparency, fastLod, textStyleMap);
          }
        } else {
          const polyWorld = buildTagShapePolygon(layout.tagShape, layout.tagCenter, layout.tagRx, layout.tagRy);
          if (polyWorld.length >= 3) {
            ctx.save();
            ctx.setLineDash(isSelected ? [6, 4] : []);
            ctx.beginPath();
            const p0 = worldToScreen(polyWorld[0], camera);
            ctx.moveTo(p0.x, p0.y);
            for (let i = 1; i < polyWorld.length; i++) {
              const pi = worldToScreen(polyWorld[i], camera);
              ctx.lineTo(pi.x, pi.y);
            }
            ctx.closePath();
            if (layout.backgroundMask) {
              ctx.fillStyle = maskClr;
              ctx.fill();
            }
            ctx.strokeStyle = strokeClr;
            ctx.stroke();
            ctx.restore();
          }
          if (layout.lines.length > 0 && rawTextPx >= 2) {
            const cScr = worldToScreen(layout.tagCenter, camera);
            const tagFontPx = Math.max(5, Math.min(48, rawTextPx * 0.86));
            ctx.save();
            ctx.font = `${layout.fontItalic ? 'italic ' : ''}600 ${tagFontPx}px ${layout.fontFamily}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = textClr;
            ctx.fillText(layout.lines[0], cScr.x, cScr.y);
            ctx.restore();
          }
        }
      } else if (layout.contentType === 'mtext' && layout.lines.length > 0 && rawTextPx >= 1.4) {
        const pivotScr = worldToScreen(layout.landingPoint, camera);
        const hasRot = Math.abs(layout.textRotation) > 1e-4;
        ctx.save();
        if (hasRot) {
          ctx.translate(pivotScr.x, pivotScr.y);
          ctx.rotate(-(layout.textRotation * Math.PI) / 180);
          ctx.translate(-pivotScr.x, -pivotScr.y);
        }
        if (layout.frameBox && (layout.backgroundMask || layout.frameStyle !== 'none')) {
          const tl = worldToScreen({ x: layout.frameBox.minX, y: layout.frameBox.maxY }, camera);
          const br = worldToScreen({ x: layout.frameBox.maxX, y: layout.frameBox.minY }, camera);
          const fw = Math.max(2, br.x - tl.x);
          const fh = Math.max(2, br.y - tl.y);
          const radius =
            layout.frameStyle === 'capsule'
              ? fh / 2
              : layout.frameStyle === 'rounded'
                ? Math.min(10, Math.max(3, fh * 0.24))
                : 0;
          ctx.save();
          ctx.setLineDash(isSelected ? [6, 4] : []);
          traceWorldRoundedRect(tl.x, tl.y, fw, fh, radius);
          if (layout.backgroundMask) {
            ctx.fillStyle = maskClr;
            ctx.fill();
          }
          if (layout.frameStyle !== 'none') {
            ctx.strokeStyle = strokeClr;
            ctx.stroke();
          }
          ctx.restore();
        }
        const fontWeight = layout.fontBold ? 700 : clampedPx < 10 ? 500 : 400;
        ctx.save();
        ctx.font = `${layout.fontItalic ? 'italic ' : ''}${fontWeight} ${clampedPx}px ${layout.fontFamily}`;
        ctx.fillStyle = textClr;
        ctx.textAlign = layout.textAlign;
        ctx.textBaseline = 'middle';
        for (let li = 0; li < layout.lines.length; li++) {
          const lineStr = layout.lines[li];
          const scr = worldToScreen({ x: layout.textAnchorX, y: layout.lineYs[li] }, camera);
          ctx.fillText(lineStr, scr.x, scr.y);
          if ((layout.fontUnderline || layout.fontStrikethrough) && lineStr.trim().length > 0) {
            const measuredW = ctx.measureText(lineStr).width;
            const startX =
              layout.textAlign === 'right'
                ? scr.x - measuredW
                : layout.textAlign === 'center'
                  ? scr.x - measuredW / 2
                  : scr.x;
            ctx.save();
            ctx.strokeStyle = textClr;
            ctx.lineWidth = Math.max(1, clampedPx * 0.07);
            ctx.setLineDash([]);
            if (layout.fontUnderline) {
              const uy = scr.y + clampedPx * 0.44;
              ctx.beginPath();
              ctx.moveTo(startX, uy);
              ctx.lineTo(startX + measuredW, uy);
              ctx.stroke();
            }
            if (layout.fontStrikethrough) {
              ctx.beginPath();
              ctx.moveTo(startX, scr.y);
              ctx.lineTo(startX + measuredW, scr.y);
              ctx.stroke();
            }
            ctx.restore();
          }
        }
        ctx.restore();
        ctx.restore();
      }
      break;
    }
  }

  ctx.restore();
}

function drawArrowhead(
  ctx: CanvasRenderingContext2D,
  fromScr: Point2D,
  tipScr: Point2D,
  sizePx: number,
  color: string,
  arrowStyle: DimensionArrowStyle = 'closed',
  maskBgColor = '#0b0e14'
) {
  if (arrowStyle === 'none' || sizePx <= 0.4) return;
  const prims = buildArrowheadPrimitives(fromScr, tipScr, sizePx, arrowStyle);
  if (prims.length === 0) return;

  ctx.save();
  ctx.setLineDash([]);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const baseLw = Math.max(1.0, Math.min(3.2, sizePx * 0.11));

  for (const p of prims) {
    if (p.kind === 'polygon' && p.points.length >= 2) {
      ctx.beginPath();
      ctx.moveTo(p.points[0].x, p.points[0].y);
      for (let i = 1; i < p.points.length; i++) ctx.lineTo(p.points[i].x, p.points[i].y);
      ctx.closePath();
      if (p.fill !== 'none') {
        ctx.fillStyle = p.fill === 'background' ? maskBgColor : color;
        ctx.fill();
      }
      if (p.stroke) {
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(1.0, baseLw * (p.strokeWidthMul ?? 1));
        ctx.stroke();
      }
    } else if (p.kind === 'polyline' && p.points.length >= 2) {
      ctx.beginPath();
      ctx.moveTo(p.points[0].x, p.points[0].y);
      for (let i = 1; i < p.points.length; i++) ctx.lineTo(p.points[i].x, p.points[i].y);
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1.1, baseLw * (p.strokeWidthMul ?? 1));
      ctx.stroke();
    } else if (p.kind === 'circle') {
      ctx.beginPath();
      ctx.arc(p.center.x, p.center.y, Math.max(1.2, p.radius), 0, Math.PI * 2);
      if (p.fill !== 'none') {
        ctx.fillStyle = p.fill === 'background' ? maskBgColor : color;
        ctx.fill();
      }
      if (p.stroke) {
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(1.0, baseLw * (p.strokeWidthMul ?? 1));
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawDimensionEntity(
  ctx: CanvasRenderingContext2D,
  dim: DimensionEntity,
  style: DimensionStyle,
  color: string,
  isSelected: boolean,
  camera: ViewportCamera,
  bgColor: string,
  settings?: DraftingSettings
) {
  const eff = resolveEffectiveDimStyle(dim, style);
  const overallScale = eff.overallScale || 1;
  const baseDimColor = isSelected ? color : eff.color || color;
  const dimLineColor = isSelected ? color : eff.dimLineColor || baseDimColor;
  const extLineColor = isSelected ? color : eff.extLineColor || baseDimColor;
  const textColor = isSelected ? color : eff.textColor || baseDimColor;
  const maskFill = eff.textBackgroundColor || bgColor || '#000000';

  const label = formatDimensionText(dim, style, settings?.units, settings);
  const rawArrowPx = eff.arrowSize * overallScale * camera.zoom;
  const rawTextPx = eff.textHeight * overallScale * camera.zoom;
  const hasExplicitText = dim.textHeight !== undefined;
  const hasExplicitArrow = dim.arrowSize !== undefined;
  const drawText = hasExplicitText ? rawTextPx >= 1.5 : rawTextPx >= 2.5;
  const computeTextPx = (spanPx?: number) => {
    if (hasExplicitText) {
      return Math.max(4, Math.min(96, rawTextPx));
    }
    const base = Math.min(26, rawTextPx);
    if (spanPx && spanPx > 0 && rawTextPx > Math.max(20, spanPx * 0.25)) {
      return Math.max(10.5, Math.min(18, spanPx * 0.14));
    }
    return base;
  };
  const computeArrowPx = (spanPx?: number) => {
    if (hasExplicitArrow) {
      return Math.max(2, Math.min(48, rawArrowPx));
    }
    const base = Math.max(1.5, Math.min(14, rawArrowPx));
    if (spanPx && spanPx > 0 && base > spanPx * 0.18) {
      return Math.max(4, Math.min(11, spanPx * 0.085));
    }
    return base;
  };

  ctx.save();
  ctx.strokeStyle = dimLineColor;
  ctx.fillStyle = textColor;
  ctx.lineWidth = isSelected ? 1.8 : 1;
  ctx.setLineDash(isSelected ? [5, 3] : []);

  if (dim.subtype === 'linear' || dim.subtype === 'aligned') {
    const geom = getDimensionGeometry(dim);
    const d1 = geom.d1 ?? dim.p1;
    const d2 = geom.d2 ?? dim.p2;

    const sP1 = worldToScreen(dim.p1, camera);
    const sP2 = worldToScreen(dim.p2, camera);
    const sD1 = worldToScreen(d1, camera);
    const sD2 = worldToScreen(d2, camera);

    const extOffsetPx = Math.max(0, eff.extLineOffset * overallScale * camera.zoom);
    const extExtendPx = Math.max(0, eff.extLineExtend * overallScale * camera.zoom);
    const fixedExtPx = eff.fixedExtLineLength
      ? Math.max(4, eff.fixedExtLineLen * overallScale * camera.zoom)
      : null;

    // Side extension lines (honoring extLineOffset, extLineExtend, fixedExtLineLength, obliqueAngleDeg & suppressExtLine1/2)
    ctx.strokeStyle = extLineColor;
    const obliqueRad = dim.obliqueAngleDeg ? degToRad(dim.obliqueAngleDeg) : 0;
    const drawExtLine = (pScr: Point2D, dScr: Point2D) => {
      const dx = dScr.x - pScr.x;
      const dy = dScr.y - pScr.y;
      const len = Math.hypot(dx, dy);
      if (len < 1e-3) return;
      const cosO = obliqueRad !== 0 ? Math.cos(obliqueRad) : 1;
      const sinO = obliqueRad !== 0 ? Math.sin(obliqueRad) : 0;
      const rx = dx * cosO - dy * sinO;
      const ry = dx * sinO + dy * cosO;
      const ux = rx / len;
      const uy = ry / len;
      const adjD = obliqueRad !== 0 ? { x: pScr.x + rx, y: pScr.y + ry } : dScr;
      const endExt = Math.min(48, extExtendPx);
      const startOff =
        fixedExtPx !== null
          ? Math.max(0, len - fixedExtPx)
          : Math.min(len * 0.6, extOffsetPx);
      ctx.beginPath();
      ctx.moveTo(pScr.x + ux * startOff, pScr.y + uy * startOff);
      ctx.lineTo(adjD.x + ux * endExt, adjD.y + uy * endExt);
      ctx.stroke();
    };
    if (!eff.suppressExtLine1) drawExtLine(sP1, sD1);
    if (!eff.suppressExtLine2) drawExtLine(sP2, sD2);

    const mid = { x: (sD1.x + sD2.x) / 2, y: (sD1.y + sD2.y) / 2 };
    const lineLen = Math.hypot(sD2.x - sD1.x, sD2.y - sD1.y);
    const textPx = computeTextPx(lineLen);
    const arrowPx = computeArrowPx(lineLen);
    ctx.font = `400 ${textPx}px "Plus Jakarta Sans", "Segoe UI", "JetBrains Mono", sans-serif`;
    const tw = drawText ? ctx.measureText(label).width : 0;
    const isCentered = eff.textPlacement === 'centered';
    const gapPad = Math.max(2, Math.min(18, eff.dimLineGap * overallScale * camera.zoom * 0.6));
    const gapHalf = drawText && isCentered ? Math.min(lineLen * 0.44, tw / 2 + gapPad) : 0;
    const tickExtendPx = Math.max(0, Math.min(28, eff.dimLineExtendBeyondTicks * overallScale * camera.zoom));

    // Dimension line between both side lines (honoring suppressDimLine1/2, centered gap & dimLineExtendBeyondTicks)
    ctx.strokeStyle = dimLineColor;
    if (lineLen > 1e-3) {
      const ux = (sD2.x - sD1.x) / lineLen;
      const uy = (sD2.y - sD1.y) / lineLen;
      const extD1 = tickExtendPx > 0 ? { x: sD1.x - ux * tickExtendPx, y: sD1.y - uy * tickExtendPx } : sD1;
      const extD2 = tickExtendPx > 0 ? { x: sD2.x + ux * tickExtendPx, y: sD2.y + uy * tickExtendPx } : sD2;
      const splitGap = drawText && isCentered && lineLen > gapHalf * 2 + 4;
      const inner1 = splitGap ? { x: mid.x - ux * gapHalf, y: mid.y - uy * gapHalf } : mid;
      const inner2 = splitGap ? { x: mid.x + ux * gapHalf, y: mid.y + uy * gapHalf } : mid;

      ctx.beginPath();
      if (!eff.suppressDimLine1) {
        ctx.moveTo(extD1.x, extD1.y);
        ctx.lineTo(inner1.x, inner1.y);
      }
      if (!eff.suppressDimLine2) {
        ctx.moveTo(inner2.x, inner2.y);
        ctx.lineTo(extD2.x, extD2.y);
      }
      ctx.stroke();

      const arr1 = eff.arrowStyle;
      const arr2 = eff.arrowStyle2 ?? eff.arrowStyle;
      const hasArrowPixels = hasExplicitArrow ? rawArrowPx >= 0.8 : rawArrowPx >= 1.2;
      if (hasArrowPixels && (arr1 !== 'none' || arr2 !== 'none')) {
        if (eff.flipArrows) {
          const tailLen = Math.max(arrowPx * 1.4, 8);
          const out1 = { x: sD1.x - ux * tailLen, y: sD1.y - uy * tailLen };
          const out2 = { x: sD2.x + ux * tailLen, y: sD2.y + uy * tailLen };
          ctx.beginPath();
          if (!eff.suppressDimLine1) {
            ctx.moveTo(out1.x, out1.y);
            ctx.lineTo(sD1.x, sD1.y);
          }
          if (!eff.suppressDimLine2) {
            ctx.moveTo(sD2.x, sD2.y);
            ctx.lineTo(out2.x, out2.y);
          }
          ctx.stroke();
          if (!eff.suppressDimLine1 && arr1 !== 'none') {
            drawArrowhead(ctx, out1, sD1, arrowPx, dimLineColor, arr1, maskFill);
          }
          if (!eff.suppressDimLine2 && arr2 !== 'none') {
            drawArrowhead(ctx, out2, sD2, arrowPx, dimLineColor, arr2, maskFill);
          }
        } else {
          if (!eff.suppressDimLine1 && arr1 !== 'none') {
            drawArrowhead(ctx, sD2, sD1, arrowPx, dimLineColor, arr1, maskFill);
          }
          if (!eff.suppressDimLine2 && arr2 !== 'none') {
            drawArrowhead(ctx, sD1, sD2, arrowPx, dimLineColor, arr2, maskFill);
          }
        }
      }
    }

    if (drawText) {
      let lineAng = Math.atan2(sD2.y - sD1.y, sD2.x - sD1.x);
      if (lineAng > Math.PI / 2 || lineAng < -Math.PI / 2) lineAng += Math.PI;
      const textAng =
        eff.textRotation === 'horizontal'
          ? 0
          : eff.textRotation === 'custom'
            ? -degToRad(eff.textRotationDeg)
            : lineAng;
      ctx.save();
      ctx.translate(mid.x, mid.y);
      ctx.rotate(textAng);
      ctx.font = `400 ${textPx}px "Plus Jakarta Sans", "Segoe UI", "JetBrains Mono", sans-serif`;
      const basePlacementOff =
        eff.textPlacement === 'above'
          ? -textPx * 0.58 - Math.min(8, eff.dimLineGap * overallScale * camera.zoom * 0.25)
          : eff.textPlacement === 'below'
            ? textPx * 0.58 + Math.min(8, eff.dimLineGap * overallScale * camera.zoom * 0.25)
            : 0;
      const yOff = basePlacementOff - eff.textOffset * overallScale * camera.zoom;
      if (eff.textBackgroundMask || !isCentered || lineLen <= gapHalf * 2 + 4 || dim.dimBreakActive) {
        ctx.fillStyle = maskFill;
        ctx.fillRect(-tw / 2 - 3, yOff - textPx * 0.55, tw + 6, textPx * 1.1);
      }
      if (dim.inspectionRate || dim.inspectionLabel) {
        const inspText = [dim.inspectionLabel, label, dim.inspectionRate].filter(Boolean).join(' · ');
        const iw = ctx.measureText(inspText).width + 16;
        const ih = textPx * 1.45;
        ctx.fillStyle = maskFill;
        ctx.beginPath();
        ctx.roundRect(-iw / 2, yOff - ih / 2, iw, ih, ih / 2);
        ctx.fill();
        ctx.strokeStyle = dimLineColor;
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.fillStyle = textColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(inspText, 0, yOff);
      } else {
        ctx.fillStyle = textColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, 0, yOff);
      }
      ctx.restore();
    }
  } else if (dim.subtype === 'radius' || dim.subtype === 'diameter') {
    const sC = worldToScreen(dim.p1, camera);
    const sEdge = worldToScreen(dim.p2, camera);
    const sText = worldToScreen(dim.textPos, camera);
    const spanPx = Math.hypot(sEdge.x - sC.x, sEdge.y - sC.y) * (dim.subtype === 'diameter' ? 2 : 1);
    const textPx = computeTextPx(spanPx);
    const arrowPx = computeArrowPx(spanPx);
    const radArrow = eff.leaderArrowStyle || eff.arrowStyle;

    // Optional center mark at arc/circle center for radial/diameter dimensions
    if (eff.centerMarkMode !== 'none' && dim.subtype === 'radius') {
      const cmPx = Math.max(2, Math.min(18, eff.centerMarkSize * overallScale * camera.zoom * 0.5));
      ctx.save();
      ctx.strokeStyle = extLineColor;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(sC.x - cmPx, sC.y);
      ctx.lineTo(sC.x + cmPx, sC.y);
      ctx.moveTo(sC.x, sC.y - cmPx);
      ctx.lineTo(sC.x, sC.y + cmPx);
      ctx.stroke();
      ctx.restore();
    }

    ctx.strokeStyle = dimLineColor;
    ctx.beginPath();
    if (dim.subtype === 'diameter') {
      const opp = worldToScreen({ x: 2 * dim.p1.x - dim.p2.x, y: 2 * dim.p1.y - dim.p2.y }, camera);
      ctx.moveTo(opp.x, opp.y);
      ctx.lineTo(sEdge.x, sEdge.y);
      ctx.lineTo(sText.x, sText.y);
      ctx.stroke();
      if (rawArrowPx >= 1.2) drawArrowhead(ctx, sC, opp, arrowPx, dimLineColor, radArrow, maskFill);
    } else if (dim.isJogged) {
      const sJogOrigin = dim.jogCenter ? worldToScreen(dim.jogCenter, camera) : sC;
      const midX = (sJogOrigin.x + sEdge.x) * 0.5;
      const midY = (sJogOrigin.y + sEdge.y) * 0.5;
      const vx = sEdge.x - sJogOrigin.x;
      const vy = sEdge.y - sJogOrigin.y;
      const len = Math.max(1, Math.hypot(vx, vy));
      const nx = (-vy / len) * Math.min(14, len * 0.2);
      const ny = (vx / len) * Math.min(14, len * 0.2);
      ctx.moveTo(sJogOrigin.x, sJogOrigin.y);
      ctx.lineTo(midX + nx, midY + ny);
      ctx.lineTo(midX - nx, midY - ny);
      ctx.lineTo(sEdge.x, sEdge.y);
      ctx.lineTo(sText.x, sText.y);
      ctx.stroke();
    } else {
      ctx.moveTo(sC.x, sC.y);
      ctx.lineTo(sEdge.x, sEdge.y);
      ctx.lineTo(sText.x, sText.y);
      ctx.stroke();
    }
    if (rawArrowPx >= 1.2) drawArrowhead(ctx, sC, sEdge, arrowPx, dimLineColor, radArrow, maskFill);
    if (drawText) {
      ctx.font = `400 ${textPx}px "Plus Jakarta Sans", "Segoe UI", "JetBrains Mono", sans-serif`;
      const tw = ctx.measureText(label).width;
      const xDir = sText.x >= sEdge.x ? 1 : -1;
      const tx = sText.x + (xDir > 0 ? 4 : -4);
      if (eff.textBackgroundMask) {
        ctx.fillStyle = maskFill;
        ctx.fillRect(xDir > 0 ? tx - 2 : tx - tw - 2, sText.y - textPx * 0.55, tw + 4, textPx * 1.1);
      }
      ctx.fillStyle = textColor;
      ctx.textAlign = xDir > 0 ? 'left' : 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, tx, sText.y);
    }
  } else if (dim.subtype === 'angular') {
    const geom = getDimensionGeometry(dim);
    const vertex = dim.p3 ?? { x: 0, y: 0 };
    const r = dist(vertex, dim.textPos);
    const a1 = Math.atan2(dim.p1.y - vertex.y, dim.p1.x - vertex.x);
    const a2 = Math.atan2(dim.p2.y - vertex.y, dim.p2.x - vertex.x);
    const sV = worldToScreen(vertex, camera);
    const sP1 = worldToScreen(dim.p1, camera);
    const sP2 = worldToScreen(dim.p2, camera);
    const sT = worldToScreen(geom.textCenter, camera);
    const rPx = r * camera.zoom;
    const textPx = computeTextPx(rPx * 1.5);
    const arrowPx = computeArrowPx(rPx * 1.5);
    ctx.strokeStyle = extLineColor;
    ctx.beginPath();
    if (!eff.suppressExtLine1) {
      ctx.moveTo(sV.x, sV.y);
      ctx.lineTo(sP1.x, sP1.y);
    }
    if (!eff.suppressExtLine2) {
      ctx.moveTo(sV.x, sV.y);
      ctx.lineTo(sP2.x, sP2.y);
    }
    ctx.stroke();
    ctx.strokeStyle = dimLineColor;
    ctx.beginPath();
    const ccw = arcSweep(a1, a2) < Math.PI;
    ctx.arc(sV.x, sV.y, rPx, -a1, -a2, ccw);
    ctx.stroke();

    // Tangent arrowheads at angular arc endpoints
    if ((hasExplicitArrow ? rawArrowPx >= 0.8 : rawArrowPx >= 1.2) && rPx > 4) {
      const tip1 = worldToScreen(polarPoint(vertex, r, a1), camera);
      const tip2 = worldToScreen(polarPoint(vertex, r, a2), camera);
      const sw = ccw ? 1 : -1;
      const from1 = worldToScreen(polarPoint(vertex, r, a1 + sw * 0.12), camera);
      const from2 = worldToScreen(polarPoint(vertex, r, a2 - sw * 0.12), camera);
      if (!eff.suppressDimLine1 && eff.arrowStyle !== 'none') {
        drawArrowhead(ctx, from1, tip1, arrowPx, dimLineColor, eff.arrowStyle, maskFill);
      }
      if (!eff.suppressDimLine2 && eff.arrowStyle2 !== 'none') {
        drawArrowhead(ctx, from2, tip2, arrowPx, dimLineColor, eff.arrowStyle2, maskFill);
      }
    }

    if (drawText) {
      ctx.font = `400 ${textPx}px "Plus Jakarta Sans", "Segoe UI", "JetBrains Mono", sans-serif`;
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = maskFill;
      ctx.fillRect(sT.x - tw / 2 - 3, sT.y - textPx * 0.55, tw + 6, textPx * 1.1);
      ctx.fillStyle = textColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, sT.x, sT.y);
    }
  } else if (dim.subtype === 'arcLength') {
    const geom = getDimensionGeometry(dim);
    const c = dim.p3 ?? { x: 0, y: 0 };
    const r = dist(c, dim.textPos);
    const a1 = Math.atan2(dim.p1.y - c.y, dim.p1.x - c.x);
    const a2 = Math.atan2(dim.p2.y - c.y, dim.p2.x - c.x);
    const sC = worldToScreen(c, camera);
    const sT = worldToScreen(geom.textCenter, camera);
    const rPx = r * camera.zoom;
    const textPx = computeTextPx(rPx * 1.5);
    const arrowPx = computeArrowPx(rPx * 1.5);
    ctx.strokeStyle = extLineColor;
    ctx.beginPath();
    for (const [sa, sb] of geom.segments) {
      const pA = worldToScreen(sa, camera);
      const pB = worldToScreen(sb, camera);
      ctx.moveTo(pA.x, pA.y);
      ctx.lineTo(pB.x, pB.y);
    }
    ctx.stroke();
    ctx.strokeStyle = dimLineColor;
    ctx.beginPath();
    ctx.arc(sC.x, sC.y, rPx, -a1, -a2, true);
    ctx.stroke();

    if ((hasExplicitArrow ? rawArrowPx >= 0.8 : rawArrowPx >= 1.2) && rPx > 4) {
      const tip1 = worldToScreen(polarPoint(c, r, a1), camera);
      const tip2 = worldToScreen(polarPoint(c, r, a2), camera);
      const from1 = worldToScreen(polarPoint(c, r, a1 + 0.12), camera);
      const from2 = worldToScreen(polarPoint(c, r, a2 - 0.12), camera);
      if (!eff.suppressDimLine1 && eff.arrowStyle !== 'none') {
        drawArrowhead(ctx, from1, tip1, arrowPx, dimLineColor, eff.arrowStyle, maskFill);
      }
      if (!eff.suppressDimLine2 && eff.arrowStyle2 !== 'none') {
        drawArrowhead(ctx, from2, tip2, arrowPx, dimLineColor, eff.arrowStyle2, maskFill);
      }
    }

    if (drawText) {
      ctx.font = `400 ${textPx}px "Plus Jakarta Sans", "Segoe UI", "JetBrains Mono", sans-serif`;
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = maskFill;
      ctx.fillRect(sT.x - tw / 2 - 3, sT.y - textPx * 0.55, tw + 6, textPx * 1.1);
      ctx.fillStyle = textColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, sT.x, sT.y);
    }
  } else if (dim.subtype === 'ordinate') {
    const sP1 = worldToScreen(dim.p1, camera);
    const sT = worldToScreen(dim.textPos, camera);
    const textPx = computeTextPx(Math.hypot(sT.x - sP1.x, sT.y - sP1.y));
    ctx.strokeStyle = dimLineColor;
    ctx.beginPath();
    ctx.moveTo(sP1.x, sP1.y);
    ctx.lineTo(sT.x, sT.y);
    ctx.stroke();
    if (drawText) {
      ctx.font = `400 ${textPx}px "Plus Jakarta Sans", "Segoe UI", "JetBrains Mono", sans-serif`;
      ctx.fillStyle = textColor;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, sT.x + 4, sT.y);
    }
  }

  if (dim.gdtFrames && dim.gdtFrames.length > 0) {
    const anchor = worldToScreen(dim.textPos, camera);
    const cellH = Math.max(18, Math.min(34, rawTextPx * 1.65));
    const fontPx = Math.max(10, Math.min(18, cellH * 0.56));
    ctx.save();
    ctx.font = `600 ${fontPx}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    dim.gdtFrames.forEach((row, rIdx) => {
      const cells = [
        row.characteristic || '⌖',
        `${row.diameterSymbol ? '⌀' : ''}${row.toleranceValue || '0.05'}${row.materialCondition ? ` Ⓜ`.replace('M', row.materialCondition) : ''}`,
        ...(row.datum1 ? [row.datum1] : []),
        ...(row.datum2 ? [row.datum2] : []),
        ...(row.datum3 ? [row.datum3] : []),
      ];
      const widths = cells.map((c) => Math.max(cellH, ctx.measureText(c).width + 12));
      const totalW = widths.reduce((a, b) => a + b, 0);
      const y = anchor.y + rIdx * cellH;
      ctx.fillStyle = maskFill;
      ctx.fillRect(anchor.x, y, totalW, cellH);
      ctx.strokeStyle = dimLineColor;
      ctx.lineWidth = isSelected ? 1.8 : 1.1;
      ctx.strokeRect(anchor.x, y, totalW, cellH);
      let curX = anchor.x;
      for (let ci = 0; ci < cells.length; ci++) {
        const w = widths[ci];
        if (ci > 0) {
          ctx.beginPath();
          ctx.moveTo(curX, y);
          ctx.lineTo(curX, y + cellH);
          ctx.stroke();
        }
        ctx.fillStyle = textColor;
        ctx.fillText(cells[ci], curX + w / 2, y + cellH / 2);
        curX += w;
      }
    });
    ctx.restore();
  }

  void computeDimensionMeasurement;
  void radToDeg;
  ctx.restore();
}

function drawPaperSpaceLayout(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  doc: DrawingDocument,
  layout: DrawingDocument['layouts'][number],
  camera: ViewportCamera,
  transient: RenderTransientState
) {
  const { width: sheetW, height: sheetH } = getPaperSheetSizeMm(layout);
  const scale = camera.zoom; // pixels per paper mm
  const sheetTopLeft = worldToScreen({ x: 0, y: sheetH }, camera);
  const originX = sheetTopLeft.x;
  const originY = sheetTopLeft.y;
  const sheetWpx = sheetW * scale;
  const sheetHpx = sheetH * scale;

  const sheetBg = resolvePaperSheetColor(doc);
  const sheetIsLight = isLightHexColor(sheetBg);

  ctx.save();
  // Sheet drop shadow & configurable engineering paper fill
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(originX + 6, originY + 6, sheetWpx, sheetHpx);
  ctx.fillStyle = sheetBg;
  ctx.fillRect(originX, originY, sheetWpx, sheetHpx);

  // Subtle 10mm Paper Space grid inside sheet when GRID is active
  if (doc.settings.grid && scale >= 0.45) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(originX, originY, sheetWpx, sheetHpx);
    ctx.clip();
    const gridMm = scale * 10 < 12 ? 50 : 10;
    ctx.strokeStyle = sheetIsLight ? 'rgba(15, 23, 42, 0.06)' : 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    for (let xMm = gridMm; xMm < sheetW; xMm += gridMm) {
      const sx = Math.round(originX + xMm * scale) + 0.5;
      ctx.beginPath();
      ctx.moveTo(sx, originY);
      ctx.lineTo(sx, originY + sheetHpx);
      ctx.stroke();
    }
    for (let yMm = gridMm; yMm < sheetH; yMm += gridMm) {
      const sy = Math.round(originY + yMm * scale) + 0.5;
      ctx.beginPath();
      ctx.moveTo(originX, sy);
      ctx.lineTo(originX + sheetWpx, sy);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Printable sheet margin border (left 20mm, top/right/bottom 10mm by default)
  const margins = layout.pageSetup?.margins ?? { left: 20, top: 10, right: 10, bottom: 10 };
  const marginLeftPx = margins.left * scale;
  const marginTopPx = margins.top * scale;
  const marginRightPx = margins.right * scale;
  const marginBottomPx = margins.bottom * scale;
  ctx.save();
  ctx.strokeStyle = sheetIsLight ? '#94a3b8' : '#475569';
  ctx.lineWidth = 1;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(
    originX + marginLeftPx,
    originY + marginTopPx,
    Math.max(4, sheetWpx - marginLeftPx - marginRightPx),
    Math.max(4, sheetHpx - marginTopPx - marginBottomPx)
  );
  ctx.restore();

  // Sheet outer crisp border
  ctx.strokeStyle = sheetIsLight ? '#0f172a' : '#64748b';
  ctx.lineWidth = 1.25;
  ctx.strokeRect(originX, originY, sheetWpx, sheetHpx);

  // Embedded Model Space Viewports (rendered inside clipped Model Space cutouts)
  const activeVpId = transient.activeViewportId || null;
  const selectedVpId = transient.selectedViewportId || null;
  for (const vp of layout.viewports) {
    const rect = getViewportScreenRect(vp, sheetH, camera);
    const isActiveVp = activeVpId === vp.id;
    const isSelectedVp = !isActiveVp && selectedVpId === vp.id;
    const clipPtsScreen =
      vp.clipPolygon && vp.clipPolygon.length >= 3
        ? vp.clipPolygon.map((pt) => worldToScreen(pt, camera))
        : null;

    const traceVpBoundary = () => {
      ctx.beginPath();
      if (clipPtsScreen) {
        ctx.moveTo(clipPtsScreen[0].x, clipPtsScreen[0].y);
        for (let ci = 1; ci < clipPtsScreen.length; ci++) {
          ctx.lineTo(clipPtsScreen[ci].x, clipPtsScreen[ci].y);
        }
        ctx.closePath();
      } else {
        ctx.rect(rect.x, rect.y, rect.width, rect.height);
      }
    };

    const vpBg = resolveViewportBackgroundColor(doc, vp);
    const vpIsLight = isLightHexColor(vpBg);

    ctx.save();
    traceVpBoundary();
    ctx.clip();
    ctx.fillStyle = vpBg;
    ctx.fillRect(rect.x, rect.y, rect.width, rect.height);

    // Offline-safe procedural Map Viewport underlay when Display Maps is active
    if (vp.on !== false && vp.mapMode && vp.mapMode !== 'off') {
      ctx.save();
      const mapStep = Math.max(22, Math.min(54, Math.min(rect.width, rect.height) / 5));
      ctx.strokeStyle =
        vp.mapMode === 'aerial'
          ? 'rgba(74, 222, 128, 0.14)'
          : vp.mapMode === 'roads'
            ? 'rgba(250, 204, 21, 0.16)'
            : 'rgba(56, 189, 248, 0.16)';
      ctx.lineWidth = 0.8;
      for (let gx = rect.x + mapStep; gx < rect.x + rect.width; gx += mapStep) {
        ctx.beginPath();
        ctx.moveTo(gx, rect.y);
        ctx.lineTo(gx, rect.y + rect.height);
        ctx.stroke();
      }
      for (let gy = rect.y + mapStep; gy < rect.y + rect.height; gy += mapStep) {
        ctx.beginPath();
        ctx.moveTo(rect.x, gy);
        ctx.lineTo(rect.x + rect.width, gy);
        ctx.stroke();
      }
      if (rect.width >= 96 && rect.height >= 40) {
        ctx.font = '600 8.5px "JetBrains Mono", monospace';
        ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
        ctx.fillText(`MAP: ${vp.mapMode.toUpperCase()}`, rect.x + 6, rect.y + 13);
      }
      ctx.restore();
    }

    const vpCam = getViewportModelCamera(vp, sheetH, camera);
    const vpShowGrid = vp.showGrid !== undefined ? vp.showGrid : doc.settings.grid;
    if (vp.on !== false && vpShowGrid) {
      drawGrid(ctx, width, height, doc.settings.gridSpacing, vpCam, vpIsLight);
    }

    if (vp.on !== false) {
      const vpDoc = resolveViewportDoc(doc, vp);
      drawDocumentEntities(
        ctx,
        width,
        height,
        vpDoc,
        vpCam,
        {
          ...transient,
          selectedIds: isActiveVp ? transient.selectedIds : new Set(),
          hoveredId: isActiveVp ? transient.hoveredId : null,
          highlightIds: isActiveVp ? transient.highlightIds : undefined,
        },
        vp.hiddenLayerIds?.length ? new Set(vp.hiddenLayerIds) : undefined
      );

      // Subtle Model Space UCS indicator inside active MSPACE viewport
      if (isActiveVp && rect.width >= 90 && rect.height >= 70) {
        const ucsCx = rect.x + 18;
        const ucsCy = rect.y + rect.height - 26;
        const arm = 18;
        ctx.save();
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = '#ef4444';
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(ucsCx, ucsCy);
        ctx.lineTo(ucsCx + arm, ucsCy);
        ctx.stroke();
        ctx.font = '600 8.5px "JetBrains Mono", monospace';
        ctx.fillText('X', ucsCx + arm + 3, ucsCy + 3);
        ctx.strokeStyle = '#22c55e';
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.moveTo(ucsCx, ucsCy);
        ctx.lineTo(ucsCx, ucsCy - arm);
        ctx.stroke();
        ctx.fillText('Y', ucsCx - 2.5, ucsCy - arm - 3);
        ctx.strokeStyle = vpIsLight ? '#1e293b' : '#e2e8f0';
        ctx.strokeRect(ucsCx - 3, ucsCy - 3, 6, 6);
        ctx.restore();
      }
    } else if (rect.width >= 72 && rect.height >= 36) {
      ctx.save();
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.fillStyle = vpIsLight ? '#64748b' : '#94a3b8';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('VIEWPORT OFF', rect.x + rect.width / 2, rect.y + rect.height / 2);
      ctx.restore();
    }

    // Optional CRS Coordinate Reference Grid inside viewport
    if (vp.on !== false && vp.showCoordGrid && rect.width >= 60 && rect.height >= 45) {
      ctx.save();
      const gridStepPx = Math.max(36, Math.min(72, Math.min(rect.width, rect.height) / 4));
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.3)';
      ctx.lineWidth = 0.8;
      ctx.setLineDash([3, 3]);
      for (let gx = rect.x + gridStepPx; gx < rect.x + rect.width - 10; gx += gridStepPx) {
        ctx.beginPath();
        ctx.moveTo(gx, rect.y);
        ctx.lineTo(gx, rect.y + rect.height);
        ctx.stroke();
        const wx = Math.round((gx - vpCam.panX) / Math.max(1e-9, vpCam.zoom));
        ctx.font = '500 8px "JetBrains Mono", monospace';
        ctx.fillStyle = 'rgba(125, 211, 252, 0.8)';
        ctx.fillText(`E${wx}`, gx + 2, rect.y + 10);
      }
      for (let gy = rect.y + gridStepPx; gy < rect.y + rect.height - 10; gy += gridStepPx) {
        ctx.beginPath();
        ctx.moveTo(rect.x, gy);
        ctx.lineTo(rect.x + rect.width, gy);
        ctx.stroke();
        const wy = Math.round((vpCam.panY - gy) / Math.max(1e-9, vpCam.zoom));
        ctx.font = '500 8px "JetBrains Mono", monospace';
        ctx.fillStyle = 'rgba(125, 211, 252, 0.8)';
        ctx.fillText(`N${wy}`, rect.x + 3, gy - 2);
      }
      ctx.restore();
    }

    ctx.restore();

    const scaleTag = formatViewportScaleLabel(vp.modelScale);
    const vpNameTag = vp.name || 'VP';

    if (isActiveVp) {
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.4;
      traceVpBoundary();
      ctx.stroke();
      const badgeText = `${vpNameTag} · ${scaleTag} · ${vp.locked ? 'LOCKED' : 'MODEL ACTIVE'}`;
      ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
      const tw = ctx.measureText(badgeText).width;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.fillRect(rect.x + 6, rect.y + 6, tw + 12, 18);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1;
      ctx.strokeRect(rect.x + 6, rect.y + 6, tw + 12, 18);
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(badgeText, rect.x + 12, rect.y + 18);
      ctx.restore();
    } else if (isSelectedVp) {
      ctx.save();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 3]);
      traceVpBoundary();
      ctx.stroke();
      ctx.restore();
    } else if (vp.showBorder !== false) {
      ctx.strokeStyle = sheetIsLight ? '#0284c7' : '#38bdf8';
      ctx.lineWidth = 1.25;
      traceVpBoundary();
      ctx.stroke();
    } else {
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
      ctx.lineWidth = 0.8;
      ctx.setLineDash([4, 4]);
      traceVpBoundary();
      ctx.stroke();
      ctx.restore();
    }

    // Subtle non-intrusive per-viewport scale readout on multi/inactive viewports when large enough
    if (!isActiveVp && rect.width >= 96 && rect.height >= 48) {
      ctx.save();
      const label = `${vpNameTag} · ${scaleTag}${vp.locked ? ' [LOCK]' : ''}${vp.clipPolygon ? ' [CLIP]' : ''}${vp.on === false ? ' [OFF]' : ''}`;
      ctx.font = '500 9.5px "JetBrains Mono", monospace';
      const tw = ctx.measureText(label).width;
      if (tw + 14 < rect.width) {
        const bx = rect.x + 5;
        const by = rect.y + rect.height - 20;
        ctx.fillStyle = isSelectedVp ? 'rgba(245, 158, 11, 0.22)' : 'rgba(15, 23, 42, 0.78)';
        ctx.fillRect(bx, by, tw + 10, 15);
        ctx.strokeStyle = isSelectedVp ? '#f59e0b' : 'rgba(100, 116, 139, 0.55)';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(bx, by, tw + 10, 15);
        ctx.fillStyle = isSelectedVp ? '#fde68a' : '#cbd5e1';
        ctx.fillText(label, bx + 5, by + 11);
      }
      ctx.restore();
    }
  }

  // Paper Space geometry (title blocks, frames, sheet notes & dims drawn in paper mm ON TOP of viewports)
  if (layout.paperEntities && layout.paperEntities.length > 0) {
    const paperDoc = makePaperContrastDoc(doc, layout.paperEntities, sheetBg);
    ctx.save();
    ctx.beginPath();
    ctx.rect(originX, originY, sheetWpx, sheetHpx);
    ctx.clip();
    drawDocumentEntities(ctx, width, height, paperDoc, camera, {
      ...transient,
      selectedIds: activeVpId ? new Set() : transient.selectedIds,
      hoveredId: activeVpId ? null : transient.hoveredId,
      highlightIds: activeVpId ? undefined : transient.highlightIds,
    });
    ctx.restore();
  }

  // Engineering Title Block (bottom right) when enabled
  if (layout.showTitleBlock !== false) {
    const tbW = Math.min(180 * scale, Math.max(40, sheetWpx - marginLeftPx - marginRightPx));
    const tbH = 26 * scale;
    const tbX = originX + sheetWpx - marginRightPx - tbW;
    const tbY = originY + sheetHpx - marginBottomPx - tbH;
    ctx.strokeStyle = sheetIsLight ? '#0f172a' : '#64748b';
    ctx.fillStyle = sheetIsLight ? '#f8fafc' : '#111827';
    ctx.lineWidth = 1;
    ctx.fillRect(tbX, tbY, tbW, tbH);
    ctx.strokeRect(tbX, tbY, tbW, tbH);

    if (scale >= 0.35) {
      ctx.fillStyle = sheetIsLight ? '#0f172a' : '#e2e8f0';
      ctx.font = `700 ${Math.max(7, 3.6 * scale)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(layout.titleBlock.projectTitle, tbX + 4 * scale, tbY + 6.5 * scale);
      ctx.font = `600 ${Math.max(6.5, 3 * scale)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(layout.titleBlock.drawingTitle, tbX + 4 * scale, tbY + 13 * scale);
      ctx.font = `400 ${Math.max(5.5, 2.5 * scale)}px "JetBrains Mono", monospace`;
      ctx.fillText(
        `DWG: ${layout.titleBlock.drawingNo}  |  REV: ${layout.titleBlock.revision}  |  SCALE: ${layout.titleBlock.scaleLabel}  |  ${layout.paperSize}`,
        tbX + 4 * scale,
        tbY + 20 * scale
      );
    }
  }

  // Classic AutoCAD Paper Space Blue Right-Triangle UCS Icon at bottom-left
  if (!activeVpId) {
    const ucsX = 28;
    const ucsY = height - 24;
    const triSize = 44;
    ctx.save();
    ctx.strokeStyle = '#3b82f6';
    ctx.fillStyle = '#3b82f6';
    ctx.lineWidth = 1.4;
    // Outer triangle
    ctx.beginPath();
    ctx.moveTo(ucsX, ucsY);
    ctx.lineTo(ucsX + triSize, ucsY);
    ctx.lineTo(ucsX, ucsY - triSize);
    ctx.closePath();
    ctx.stroke();
    // Inner triangle cutout
    ctx.beginPath();
    ctx.moveTo(ucsX + 10, ucsY - 6);
    ctx.lineTo(ucsX + 26, ucsY - 6);
    ctx.lineTo(ucsX + 10, ucsY - 22);
    ctx.closePath();
    ctx.stroke();
    // Origin corner square
    ctx.strokeRect(ucsX, ucsY - 5, 5, 5);
    ctx.font = '600 9px "JetBrains Mono", monospace';
    ctx.fillText('Y', ucsX + 2, ucsY - triSize - 4);
    ctx.fillText('X', ucsX + triSize + 4, ucsY + 2);
    ctx.restore();
  }

  ctx.restore();
}

function drawSnapGlyph(
  ctx: CanvasRenderingContext2D,
  snap: SnapResult,
  camera: ViewportCamera,
  viewW: number,
  viewH: number
) {
  const s = worldToScreen(snap.point, camera);
  const r = 6;
  ctx.save();
  ctx.strokeStyle = snap.mode === 'otrack' || snap.mode === 'polar' || snap.mode === 'ortho' ? '#22c55e' : '#f59e0b';
  ctx.lineWidth = 1.8;

  switch (snap.mode) {
    case 'endpoint':
      ctx.strokeRect(s.x - r, s.y - r, r * 2, r * 2);
      break;
    case 'midpoint':
      ctx.beginPath();
      ctx.moveTo(s.x, s.y - r);
      ctx.lineTo(s.x + r, s.y + r);
      ctx.lineTo(s.x - r, s.y + r);
      ctx.closePath();
      ctx.stroke();
      break;
    case 'center':
    case 'tangent':
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
      ctx.stroke();
      if (snap.mode === 'tangent') {
        ctx.beginPath();
        ctx.moveTo(s.x - r, s.y - r);
        ctx.lineTo(s.x + r, s.y - r);
        ctx.stroke();
      }
      break;
    case 'intersection':
      ctx.beginPath();
      ctx.moveTo(s.x - r, s.y - r);
      ctx.lineTo(s.x + r, s.y + r);
      ctx.moveTo(s.x + r, s.y - r);
      ctx.lineTo(s.x - r, s.y + r);
      ctx.stroke();
      break;
    case 'quadrant':
      ctx.beginPath();
      ctx.moveTo(s.x, s.y - r);
      ctx.lineTo(s.x + r, s.y);
      ctx.lineTo(s.x, s.y + r);
      ctx.lineTo(s.x - r, s.y);
      ctx.closePath();
      ctx.stroke();
      break;
    case 'perpendicular':
      ctx.beginPath();
      ctx.moveTo(s.x - r, s.y + r);
      ctx.lineTo(s.x - r, s.y - r);
      ctx.moveTo(s.x - r, s.y + r);
      ctx.lineTo(s.x + r, s.y + r);
      ctx.strokeRect(s.x - r, s.y, r, r);
      ctx.stroke();
      break;
    default:
      ctx.beginPath();
      ctx.arc(s.x, s.y, r - 1, 0, Math.PI * 2);
      ctx.stroke();
      break;
  }

  // Crisp Snap Tooltip Label (clamped inside canvas viewport)
  ctx.font = '500 10px "Plus Jakarta Sans", sans-serif';
  const tw = ctx.measureText(snap.label).width;
  const boxW = tw + 10;
  const boxH = 16;
  const lx = Math.max(4, Math.min(viewW - boxW - 4, s.x + 10));
  const ly = Math.max(4, Math.min(viewH - boxH - 4, s.y - 22));
  ctx.fillStyle = 'rgba(24, 28, 36, 0.92)';
  ctx.fillRect(lx, ly, boxW, boxH);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1;
  ctx.strokeRect(lx, ly, boxW, boxH);
  ctx.fillStyle = '#fde68a';
  ctx.fillText(snap.label, lx + 5, ly + 11.5);
  ctx.restore();
}

function drawCrosshair(
  ctx: CanvasRenderingContext2D,
  cursor: Point2D,
  width: number,
  height: number,
  color: string,
  sizePct: number,
  cursorMode: CadCursorMode = 'default',
  activeCommandId: string | null = null,
  hovered = false,
  lightBg = false,
  pickboxSize = 10
) {
  const half = sizePct >= 95 ? Math.max(width, height) : Math.max(20, sizePct * 1.4);
  const pickHalf = Math.max(2.5, Math.min(14, pickboxSize / 2));
  ctx.save();

  const isErase = activeCommandId === 'ERASE';
  const strokeCol = isErase
    ? '#ef4444'
    : hovered
      ? '#22c55e'
      : activeCommandId && cursorMode === 'pickbox'
        ? (lightBg ? '#0369a1' : '#38bdf8')
        : color || '#ffffff';

  if (cursorMode === 'pickbox' || (cursorMode === 'text' && activeCommandId === 'TEXTEDIT')) {
    // AutoCAD Selection / Modify Pickbox Aperture ONLY (no full crosshair lines)
    const r = pickHalf + 1.5;
    if (hovered) {
      ctx.fillStyle = isErase ? 'rgba(239, 68, 68, 0.16)' : 'rgba(34, 197, 94, 0.16)';
      ctx.fillRect(cursor.x - r, cursor.y - r, r * 2, r * 2);
    }
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = hovered || isErase ? 1.8 : 1.35;
    ctx.strokeRect(cursor.x - r, cursor.y - r, r * 2, r * 2);

    // Subtle corner brackets + center target dot
    ctx.fillStyle = strokeCol;
    ctx.fillRect(cursor.x - 1, cursor.y - 1, 2, 2);

    if (activeCommandId === 'TEXTEDIT') {
      // Tiny I-beam inside pickbox for TEXTEDIT
      ctx.beginPath();
      ctx.moveTo(cursor.x + r + 3, cursor.y - 5);
      ctx.lineTo(cursor.x + r + 7, cursor.y - 5);
      ctx.moveTo(cursor.x + r + 5, cursor.y - 5);
      ctx.lineTo(cursor.x + r + 5, cursor.y + 5);
      ctx.moveTo(cursor.x + r + 3, cursor.y + 5);
      ctx.lineTo(cursor.x + r + 7, cursor.y + 5);
      ctx.stroke();
    }
  } else if (cursorMode === 'pan') {
    // Clean 4-way pan arrows (for touch crosshair / fallback)
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 1.4;
    const arm = 10;
    ctx.beginPath();
    ctx.moveTo(cursor.x - arm, cursor.y);
    ctx.lineTo(cursor.x + arm, cursor.y);
    ctx.moveTo(cursor.x, cursor.y - arm);
    ctx.lineTo(cursor.x, cursor.y + arm);
    ctx.stroke();
  } else if (cursorMode === 'default') {
    // AutoCAD Idle Cursor: Crosshair + Center Pickbox Aperture
    const gap = pickHalf;
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cursor.x - half, cursor.y);
    ctx.lineTo(cursor.x - gap, cursor.y);
    ctx.moveTo(cursor.x + gap, cursor.y);
    ctx.lineTo(cursor.x + half, cursor.y);
    ctx.moveTo(cursor.x, cursor.y - half);
    ctx.lineTo(cursor.x, cursor.y - gap);
    ctx.moveTo(cursor.x, cursor.y + gap);
    ctx.lineTo(cursor.x, cursor.y + half);
    ctx.stroke();
    if (hovered) {
      ctx.fillStyle = isErase ? 'rgba(239, 68, 68, 0.16)' : 'rgba(34, 197, 94, 0.18)';
      ctx.fillRect(cursor.x - gap, cursor.y - gap, gap * 2, gap * 2);
    }
    ctx.lineWidth = hovered ? 1.65 : 1.1;
    ctx.strokeRect(cursor.x - gap, cursor.y - gap, gap * 2, gap * 2);
  } else {
    // AutoCAD Point-Entry / Draw / Dimension / Zoom / Text Crosshair (NO pickbox square)
    const gap = 2.5;
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cursor.x - half, cursor.y);
    ctx.lineTo(cursor.x - gap, cursor.y);
    ctx.moveTo(cursor.x + gap, cursor.y);
    ctx.lineTo(cursor.x + half, cursor.y);
    ctx.moveTo(cursor.x, cursor.y - half);
    ctx.lineTo(cursor.x, cursor.y - gap);
    ctx.moveTo(cursor.x, cursor.y + gap);
    ctx.lineTo(cursor.x, cursor.y + half);
    ctx.stroke();

    // Precision center point dot
    ctx.fillStyle = strokeCol;
    ctx.fillRect(cursor.x - 1, cursor.y - 1, 2, 2);

    if (cursorMode === 'zoom') {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([2, 2]);
      ctx.strokeRect(cursor.x + 5, cursor.y + 5, 9, 7);
      ctx.setLineDash([]);
    } else if (cursorMode === 'text') {
      ctx.strokeStyle = lightBg ? '#0369a1' : '#38bdf8';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cursor.x + 5, cursor.y - 6);
      ctx.lineTo(cursor.x + 9, cursor.y - 6);
      ctx.moveTo(cursor.x + 7, cursor.y - 6);
      ctx.lineTo(cursor.x + 7, cursor.y + 4);
      ctx.moveTo(cursor.x + 5, cursor.y + 4);
      ctx.lineTo(cursor.x + 9, cursor.y + 4);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawDynamicHud(
  ctx: CanvasRenderingContext2D,
  cursorScreen: Point2D,
  worldPt: Point2D,
  basePoint: Point2D | null | undefined,
  settings: DraftingSettings,
  viewW: number,
  viewH: number,
  snapLabel?: string,
  instruction?: string,
  showCoords = true,
  lightBg = false
) {
  const fmtOpts = { ...settings, includeUnitSuffix: false };
  const fx = formatLinearValue(worldPt.x, fmtOpts);
  const fy = formatLinearValue(worldPt.y, fmtOpts);
  let coordText = '';
  if (showCoords) {
    coordText = `${fx}, ${fy}`;
    if (basePoint) {
      const d = dist(basePoint, worldPt);
      const a = ((Math.atan2(worldPt.y - basePoint.y, worldPt.x - basePoint.x) * 180) / Math.PI + 360) % 360;
      const lenStr = formatLinearValue(d, { ...settings, includeUnitSuffix: settings.units !== 'unitless' });
      const angStr = formatAngleValue(a, settings);
      coordText = `L:${lenStr}  ∠${angStr}`;
    } else if (snapLabel && snapLabel !== 'Grid Snap') {
      coordText = `${snapLabel}  (${fx}, ${fy})`;
    }
  }

  const trimmedInstr = instruction ? instruction.trim() : '';
  if (!trimmedInstr && !coordText) return;

  ctx.save();
  const instrFont = '500 11px "Inter", "Segoe UI", system-ui, sans-serif';
  const coordFont = '500 10.5px "JetBrains Mono", monospace';
  const maxBoxW = Math.max(180, viewW - 16);

  let instrLine = trimmedInstr;
  let instrW = 0;
  if (instrLine) {
    ctx.font = instrFont;
    instrW = ctx.measureText(instrLine).width;
    if (instrW + 14 > maxBoxW) {
      while (instrLine.length > 8 && ctx.measureText(`${instrLine}…`).width + 14 > maxBoxW) {
        instrLine = instrLine.slice(0, -1);
      }
      instrLine = `${instrLine}…`;
      instrW = ctx.measureText(instrLine).width;
    }
  }

  let coordW = 0;
  if (coordText) {
    ctx.font = coordFont;
    coordW = ctx.measureText(coordText).width;
  }

  const boxW = Math.min(maxBoxW, Math.max(instrW, coordW) + 14);
  const hasTwoLines = Boolean(instrLine && coordText);
  const boxH = hasTwoLines ? 34 : 19;

  const bx = Math.max(4, Math.min(viewW - boxW - 4, cursorScreen.x + 14));
  let by = cursorScreen.y + 14;
  if (by + boxH > viewH - 4) {
    by = Math.max(4, cursorScreen.y - boxH - 12);
  }

  ctx.fillStyle = lightBg ? 'rgba(255, 255, 255, 0.95)' : 'rgba(17, 22, 31, 0.93)';
  ctx.strokeStyle = instrLine
    ? (lightBg ? 'rgba(2, 132, 199, 0.7)' : 'rgba(56, 189, 248, 0.55)')
    : (lightBg ? '#cbd5e1' : '#334155');
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(bx, by, boxW, boxH, 3);
  ctx.fill();
  ctx.stroke();

  if (instrLine) {
    ctx.font = instrFont;
    ctx.fillStyle = lightBg ? '#0369a1' : '#7dd3fc';
    ctx.fillText(instrLine, bx + 7, by + 13);
  }
  if (coordText) {
    ctx.font = coordFont;
    ctx.fillStyle = lightBg ? '#1e293b' : '#e2e8f0';
    ctx.fillText(coordText, bx + 7, hasTwoLines ? by + 28 : by + 13);
  }
  ctx.restore();
}

const CONSTRAINT_GLYPH_MAP: Record<string, { label: string; color: string }> = {
  horizontal: { label: 'H', color: '#38bdf8' },
  vertical: { label: 'V', color: '#38bdf8' },
  parallel: { label: '//', color: '#a78bfa' },
  perpendicular: { label: '⊥', color: '#a78bfa' },
  equal: { label: '=', color: '#34d399' },
  concentric: { label: '◎', color: '#f59e0b' },
  coincident: { label: '•', color: '#fb7185' },
  tangent: { label: 'T', color: '#22d3ee' },
  fix: { label: 'FIX', color: '#f97316' },
  symmetric: { label: '⇄', color: '#e879f9' },
};

/**
 * Renders subtle AutoCAD-style constraint indicator badges near constrained entities.
 */
export function drawGeometricConstraintGlyphs(
  ctx: CanvasRenderingContext2D,
  doc: DrawingDocument,
  camera: ViewportCamera,
  viewW: number,
  viewH: number,
  lightBg = false
): void {
  const constraints = doc.geometricConstraints;
  if (!constraints || constraints.length === 0) return;

  const entityMap = new Map<string, CadEntity>();
  for (const e of doc.entities) entityMap.set(e.id, e);

  ctx.save();
  ctx.font = '700 9.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Track screen offsets per entity so multiple badges on the same object stack cleanly
  const countByEnt = new Map<string, number>();

  for (const c of constraints) {
    if (!c.active) continue;
    const spec = CONSTRAINT_GLYPH_MAP[c.type] || { label: c.type.slice(0, 2).toUpperCase(), color: '#94a3b8' };
    for (const id of c.entityIds) {
      const ent = entityMap.get(id);
      if (!ent) continue;
      let anchor: Point2D | null = null;
      if (ent.type === 'line') {
        anchor = { x: (ent.p1.x + ent.p2.x) * 0.5, y: (ent.p1.y + ent.p2.y) * 0.5 };
      } else if (ent.type === 'circle' || ent.type === 'arc' || ent.type === 'ellipse' || ent.type === 'polygon') {
        anchor = { x: ent.center.x, y: ent.center.y + (ent.type === 'ellipse' ? ent.ry : ent.radius) };
      } else if (ent.type === 'rect') {
        anchor = { x: (ent.p1.x + ent.p2.x) * 0.5, y: Math.max(ent.p1.y, ent.p2.y) };
      } else if (ent.type === 'polyline' && ent.points.length > 0) {
        anchor = ent.points[Math.floor(ent.points.length / 2)];
      }
      if (!anchor) continue;
      const scr = worldToScreen(anchor, camera);
      if (scr.x < -30 || scr.x > viewW + 30 || scr.y < -30 || scr.y > viewH + 30) continue;
      const slot = countByEnt.get(id) ?? 0;
      countByEnt.set(id, slot + 1);
      const bx = scr.x + slot * 20;
      const by = scr.y - 14;
      const bw = spec.label.length > 1 ? 22 : 16;
      const bh = 14;

      ctx.fillStyle = lightBg ? 'rgba(255, 255, 255, 0.92)' : 'rgba(15, 23, 42, 0.9)';
      ctx.strokeStyle = spec.color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx - bw / 2, by - bh / 2, bw, bh, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = spec.color;
      ctx.fillText(spec.label, bx, by + 0.5);
    }
  }
  ctx.restore();
}

