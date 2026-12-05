import {
  arcSweep,
  computeDimensionMeasurement,
  degToRad,
  dist,
  formatDimensionText,
  getCachedEntityBBox,
  getDimensionGeometry,
  getDocumentBBox,
  getEntityGrips,
  getMLineEdges,
  getPolygonVertices,
  getRectVertices,
  getSplinePoints,
  polarPoint,
  radToDeg,
  resolveEffectiveDimStyle,
  screenToWorld,
  transformEntityForBlock,
  worldToScreen,
} from './math';
import { PAPER_DIMENSIONS_MM } from './pdfPrint';
import type { CadCursorMode } from './commands';
import { formatAngleValue, formatLinearValue } from './units';
import type {
  BBox,
  CadEntity,
  DimensionArrowStyle,
  DimensionEntity,
  DimensionStyle,
  DraftingSettings,
  DrawingDocument,
  Layer,
  LinetypeName,
  Point2D,
  SnapResult,
  ViewportCamera,
} from './types';

export interface RenderTransientState {
  selectedIds: Set<string>;
  hoveredId: string | null;
  highlightIds?: Set<string>;
  cursorWorld: Point2D | null;
  cursorScreen: Point2D | null;
  snapResult: SnapResult | null;
  selectionBox: { startScreen: Point2D; currentScreen: Point2D } | null;
  previewEntities: CadEntity[];
  activePrompt?: string;
  basePoint?: Point2D | null;
  hotGrip?: { entityId: string; gripIndex: number } | null;
  showCrosshair: boolean;
  touchAnchorScreen?: Point2D | null;
  touchCrosshairMode?: boolean;
  searchHighlightWorld?: Point2D | null;
  cursorMode?: CadCursorMode;
  activeCommandId?: string | null;
  cursorBadge?: string | null;
}

function isLightHexColor(hex?: string): boolean {
  if (!hex || !hex.startsWith('#') || hex.length < 7) return false;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62;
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

  return getLineDash(lt, totalScale * Math.max(0.75, Math.min(1.5, camera.zoom > 0.2 ? 1 : 0.85)));
}

function resolveColor(
  ent: CadEntity,
  layer: Layer | undefined,
  isSelected: boolean,
  selColor: string,
  lightBg = false
): string {
  if (isSelected) return selColor;
  const raw =
    ent.color && ent.color !== 'BYLAYER' && ent.color !== 'BYBLOCK'
      ? ent.color
      : layer?.color || '#ffffff';
  const low = raw.toLowerCase();
  if (lightBg) {
    if (low === '#ffffff' || low === '#fff' || low === '#f8fafc' || low === '#e2e8f0') return '#111827';
    if (low === '#ffff00') return '#b45309';
    if (low === '#00ffff' || low === '#22d3ee') return '#0369a1';
    if (low === '#00ff00') return '#15803d';
    return raw;
  }
  if (low === '#000000') return '#ffffff';
  return raw;
}

function resolveLineWidth(ent: CadEntity, layer: Layer | undefined, showLwt: boolean, isSelected: boolean): number {
  if (!showLwt) return isSelected ? 1.85 : 0.95;
  const lw = ent.lineweight > 0 ? ent.lineweight : layer?.lineweight ?? 0.25;
  return Math.max(0.75, Math.min(2.6, 0.7 + lw * 1.15 + (isSelected ? 0.65 : 0)));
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

  const bgColor = isModel ? doc.settings.backgroundColor || '#000000' : '#2b303a';
  const lightBg = isModel && isLightHexColor(bgColor);

  // Background fill
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, width, height);

  if (isModel) {
    if (doc.settings.grid) {
      drawGrid(ctx, width, height, doc.settings.gridSpacing, camera, lightBg);
    }
    drawUcsIcon(ctx, width, height, camera, lightBg);
    drawDocumentEntities(ctx, width, height, doc, camera, transient);
  } else {
    drawPaperSpaceLayout(ctx, width, height, doc, activeLayout, camera, transient);
  }

  // Rubber-band / command preview entities
  if (transient.previewEntities.length > 0) {
    ctx.save();
    const layerMap = new Map(doc.layers.map((l) => [l.id, l]));
    const dimMap = new Map(doc.dimStyles.map((s) => [s.id, s]));
    for (const ent of transient.previewEntities) {
      drawEntity(ctx, ent, doc, layerMap, dimMap, camera, false, false, width, height);
    }
    ctx.restore();
  }

  // Tracking guides (Ortho / Polar / OTRACK)
  if (transient.snapResult?.trackingFrom && transient.snapResult.trackingFrom.length > 0 && transient.cursorWorld) {
    ctx.save();
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    const snapScr = worldToScreen(transient.snapResult.point, camera);
    for (const ref of transient.snapResult.trackingFrom) {
      const refScr = worldToScreen(ref, camera);
      ctx.beginPath();
      ctx.moveTo(refScr.x, refScr.y);
      ctx.lineTo(snapScr.x, snapScr.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Rubber-band vector from basePoint to current snap/cursor
  if (transient.basePoint && transient.cursorWorld) {
    const p1 = worldToScreen(transient.basePoint, camera);
    const targetWorld = transient.snapResult ? transient.snapResult.point : transient.cursorWorld;
    const p2 = worldToScreen(targetWorld, camera);
    ctx.save();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
    ctx.restore();
  }

  // Selection Window / Crossing Box
  if (transient.selectionBox) {
    const { startScreen, currentScreen } = transient.selectionBox;
    const x = Math.min(startScreen.x, currentScreen.x);
    const y = Math.min(startScreen.y, currentScreen.y);
    const w = Math.abs(currentScreen.x - startScreen.x);
    const h = Math.abs(currentScreen.y - startScreen.y);
    const isCrossing = currentScreen.x < startScreen.x;
    ctx.save();
    ctx.fillStyle = isCrossing ? 'rgba(34, 197, 94, 0.14)' : 'rgba(56, 189, 248, 0.14)';
    ctx.strokeStyle = isCrossing ? '#22c55e' : '#38bdf8';
    ctx.lineWidth = 1.25;
    if (isCrossing) ctx.setLineDash([6, 4]);
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);
    ctx.restore();
  }

  // Object Grips for selected entities (when not actively box-selecting)
  if (transient.selectedIds.size > 0 && transient.selectedIds.size <= 35 && isModel) {
    for (const ent of doc.entities) {
      if (!transient.selectedIds.has(ent.id)) continue;
      const grips = getEntityGrips(ent);
      grips.forEach((g, idx) => {
        const gs = worldToScreen(g, camera);
        const isHot =
          transient.hotGrip?.entityId === ent.id && transient.hotGrip?.gripIndex === idx;
        ctx.save();
        ctx.fillStyle = isHot ? '#ef4444' : '#38bdf8';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.fillRect(gs.x - 4, gs.y - 4, 8, 8);
        ctx.strokeRect(gs.x - 4, gs.y - 4, 8, 8);
        ctx.restore();
      });
    }
  }

  // OSNAP marker glyph
  if (transient.snapResult && transient.snapResult.mode !== 'grid') {
    drawSnapGlyph(ctx, transient.snapResult, camera, width, height);
  }

  // Touch Finger Contact Ring & 1-inch Precision Offset Tether
  if (transient.touchCrosshairMode && transient.touchAnchorScreen && transient.cursorScreen) {
    const anchor = transient.touchAnchorScreen;
    const tip = transient.cursorScreen;
    ctx.save();
    // Subtle fingertip halo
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

    // Dashed tether line connecting fingertip to lifted precision crosshair (>= 1 inch away)
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.78)';
    ctx.lineWidth = 1.25;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(anchor.x, anchor.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();

    // Precision target reticle around lifted pick point
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, 14, 0, Math.PI * 2);
    ctx.strokeStyle = transient.hoveredId ? '#22c55e' : '#38bdf8';
    ctx.lineWidth = 1.75;
    ctx.stroke();
    ctx.restore();
  }

  // Find-Text Target Highlight Ring (DWG FastView Search)
  if (transient.searchHighlightWorld && isModel) {
    const hs = worldToScreen(transient.searchHighlightWorld, camera);
    ctx.save();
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
      transient.cursorBadge || null,
      Boolean(transient.hoveredId),
      lightBg
    );
    if (doc.settings.dynInput && transient.cursorWorld) {
      drawDynamicHud(
        ctx,
        transient.cursorScreen,
        transient.snapResult ? transient.snapResult.point : transient.cursorWorld,
        transient.basePoint,
        doc.settings,
        width,
        height,
        transient.snapResult?.label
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
  let step = baseSpacing > 0 ? baseSpacing : 500;
  // Adapt grid spacing smoothly across extreme zooms
  while (step * camera.zoom < 14) step *= 5;
  while (step * camera.zoom > 140) step /= 5;

  const topLeft = screenToWorld({ x: 0, y: 0 }, camera);
  const bottomRight = screenToWorld({ x: width, y: height }, camera);

  const startX = Math.floor(topLeft.x / step) * step;
  const endX = Math.ceil(bottomRight.x / step) * step;
  const startY = Math.floor(bottomRight.y / step) * step;
  const endY = Math.ceil(topLeft.y / step) * step;

  const majorCol = lightBg ? 'rgba(15, 23, 42, 0.14)' : 'rgba(148, 163, 184, 0.16)';
  const minorCol = lightBg ? 'rgba(15, 23, 42, 0.06)' : 'rgba(148, 163, 184, 0.07)';

  ctx.save();
  for (let x = startX; x <= endX; x += step) {
    const sx = Math.round(camera.panX + x * camera.zoom) + 0.5;
    const isMajor = Math.abs(Math.round(x / (step * 5)) * (step * 5) - x) < 1e-4;
    ctx.strokeStyle = Math.abs(x) < 1e-4 ? 'rgba(22, 163, 74, 0.45)' : isMajor ? majorCol : minorCol;
    ctx.lineWidth = Math.abs(x) < 1e-4 ? 1.2 : 1;
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, height);
    ctx.stroke();
  }
  for (let y = startY; y <= endY; y += step) {
    const sy = Math.round(camera.panY - y * camera.zoom) + 0.5;
    const isMajor = Math.abs(Math.round(y / (step * 5)) * (step * 5) - y) < 1e-4;
    ctx.strokeStyle = Math.abs(y) < 1e-4 ? 'rgba(220, 38, 38, 0.45)' : isMajor ? majorCol : minorCol;
    ctx.lineWidth = Math.abs(y) < 1e-4 ? 1.2 : 1;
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
  lightBg = false
) {
  const originScreen = worldToScreen({ x: 0, y: 0 }, camera);
  const inBounds =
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
  transient: RenderTransientState
) {
  const layerMap = new Map(doc.layers.map((l) => [l.id, l]));
  const dimMap = new Map(doc.dimStyles.map((s) => [s.id, s]));
  const padWorld = 24 / Math.max(1e-6, camera.zoom);
  const wTopLeft = screenToWorld({ x: 0, y: 0 }, camera);
  const wBotRight = screenToWorld({ x: width, y: height }, camera);
  const viewBBox: BBox = {
    minX: Math.min(wTopLeft.x, wBotRight.x) - padWorld,
    minY: Math.min(wTopLeft.y, wBotRight.y) - padWorld,
    maxX: Math.max(wTopLeft.x, wBotRight.x) + padWorld,
    maxY: Math.max(wTopLeft.y, wBotRight.y) + padWorld,
  };
  const allowSelectionGlow = transient.selectedIds.size <= 150;

  ctx.save();
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';
  ctx.miterLimit = 3;

  for (const ent of doc.entities) {
    const layer = layerMap.get(ent.layerId);
    if (layer && (!layer.visible || layer.frozen)) continue;
    const isSelected = transient.selectedIds.has(ent.id);
    const isHovered = transient.hoveredId === ent.id || Boolean(transient.highlightIds?.has(ent.id));

    if (ent.type === 'point' && ent.isDefpoint && !isSelected && !isHovered) {
      continue;
    }

    if (ent.type !== 'xline' && ent.type !== 'ray') {
      const eb = getCachedEntityBBox(ent, doc.blocks);
      if (
        eb.maxX < viewBBox.minX ||
        eb.minX > viewBBox.maxX ||
        eb.maxY < viewBBox.minY ||
        eb.minY > viewBBox.maxY
      ) {
        continue;
      }
      if (!isSelected && !isHovered && ent.type !== 'point') {
        const wPx = (eb.maxX - eb.minX) * camera.zoom;
        const hPx = (eb.maxY - eb.minY) * camera.zoom;
        if (wPx < 0.25 && hPx < 0.25) {
          continue;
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
      allowSelectionGlow
    );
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
  allowSelectionGlow = true
) {
  if (ent.type === 'point' && ent.isDefpoint && !isSelected && !isHovered) {
    return;
  }

  const layer = layerMap.get(ent.layerId);
  const lightBg = isLightHexColor(doc.settings.backgroundColor);
  const color = resolveColor(ent, layer, isSelected, doc.settings.selectionColor, lightBg);
  const lineWidth = resolveLineWidth(ent, layer, doc.settings.lineweightDisplay, isSelected || isHovered);
  const rawLt =
    ent.linetype === 'BYLAYER' || ent.linetype === 'BYBLOCK'
      ? layer?.linetype || 'Continuous'
      : ent.linetype;
  const lt: LinetypeName = rawLt === 'Continuous' || rawLt === 'Dashed' || rawLt === 'Hidden' || rawLt === 'Center' || rawLt === 'DashDot' || rawLt === 'Phantom' ? rawLt : 'Continuous';
  const trans = ent.transparency > 0 ? ent.transparency : layer?.transparency ?? 0;

  ctx.save();
  ctx.globalAlpha = Math.max(0.1, 1 - trans / 100);
  if (isHovered && !isSelected) {
    if (allowSelectionGlow) {
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 7;
    }
    ctx.strokeStyle = '#7dd3fc';
    ctx.fillStyle = '#7dd3fc';
    ctx.lineWidth = lineWidth + 1.5;
  } else {
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = lineWidth;
  }
  if (isSelected) {
    if (allowSelectionGlow) {
      ctx.shadowColor = doc.settings.selectionColor || '#38bdf8';
      ctx.shadowBlur = 4;
    }
    ctx.setLineDash([6, 4]);
  } else {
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
      break;
    }
    case 'polyline': {
      if (ent.points.length < 2) break;
      ctx.beginPath();
      const first = worldToScreen(ent.points[0], camera);
      ctx.moveTo(first.x, first.y);
      for (let i = 1; i < ent.points.length; i++) {
        const pt = worldToScreen(ent.points[i], camera);
        ctx.lineTo(pt.x, pt.y);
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
      if (ent.filled && ent.closed) {
        ctx.fill();
      }
      ctx.stroke();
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
      ctx.stroke();
      break;
    }
    case 'spline': {
      const pts = getSplinePoints(ent, 14);
      if (pts.length < 2) break;
      ctx.beginPath();
      const s0 = worldToScreen(pts[0], camera);
      ctx.moveTo(s0.x, s0.y);
      for (let i = 1; i < pts.length; i++) {
        const s = worldToScreen(pts[i], camera);
        ctx.lineTo(s.x, s.y);
      }
      ctx.stroke();
      break;
    }
    case 'point': {
      const s = worldToScreen(ent.position, camera);
      const pdMode = doc.settings.pdmode ?? 0;
      if (!isSelected && !isHovered && pdMode === 0) {
        ctx.fillRect(s.x - 1, s.y - 1, 2, 2);
      } else {
        ctx.beginPath();
        ctx.moveTo(s.x - 4, s.y);
        ctx.lineTo(s.x + 4, s.y);
        ctx.moveTo(s.x, s.y - 4);
        ctx.lineTo(s.x, s.y + 4);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(s.x, s.y, 2.2, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case 'hatch': {
      if (ent.boundary.length < 3) break;
      const screenPts = ent.boundary.map((p) => worldToScreen(p, camera));
      const holeScreenLoops = (ent.holes || [])
        .filter((h) => h.length >= 3)
        .map((h) => h.map((p) => worldToScreen(p, camera)));

      let minX = Infinity,
        minY = Infinity,
        maxX = -Infinity,
        maxY = -Infinity;
      for (const sp of screenPts) {
        if (sp.x < minX) minX = sp.x;
        if (sp.y < minY) minY = sp.y;
        if (sp.x > maxX) maxX = sp.x;
        if (sp.y > maxY) maxY = sp.y;
      }
      for (const hs of holeScreenLoops) {
        for (const sp of hs) {
          if (sp.x < minX) minX = sp.x;
          if (sp.y < minY) minY = sp.y;
          if (sp.x > maxX) maxX = sp.x;
          if (sp.y > maxY) maxY = sp.y;
        }
      }
      const boxW = maxX - minX;
      const boxH = maxY - minY;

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

      if (ent.pattern === 'SOLID') {
        ctx.globalAlpha = Math.min(ctx.globalAlpha, 0.35);
        ctx.fill('evenodd');
        if (isSelected || isHovered) ctx.stroke();
        ctx.restore();
        break;
      }

      if (boxW < 1.5 && boxH < 1.5) {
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

      const diag = Math.hypot(boxW, boxH);
      let renderedFromDefLines = false;

      if (ent.definitionLines && ent.definitionLines.length > 0) {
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
        const MAX_LINES = 1400;
        const MAX_DOTS = 2600;
        let usableDefLine = false;

        for (const dl of ent.definitionLines) {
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
            Math.floor((hasDots ? 180 : MAX_LINES) / Math.max(1, ent.definitionLines.length))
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
                            ent.definitionLines.length)
                      )
                    )
                  : 90;
              const cStep = Math.max(1, Math.ceil(cSpan / Math.min(90, maxCyclesForDots)));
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
        const rawStep = Math.max(4.5, Math.min(28, (ent.scale || 100) * camera.zoom * 0.55));
        const stepPx = Math.max(rawStep, diag / 95);
        const cx = (minX + maxX) / 2;
        const cy = (minY + maxY) / 2;
        const rawPatUpper = (ent.patternNameRaw || '').toUpperCase();

        if (ent.pattern === 'DOTS') {
          // Compute dot step independently of boxW/40 so thin horizontal slabs receive dense stippling
          const areaSafeStep = Math.sqrt((Math.max(12, boxW) * Math.max(12, boxH)) / 2400);
          const dotStep = Math.max(4.5, Math.min(14, rawStep), areaSafeStep);
          const isConcrete = rawPatUpper.includes('CONC');
          const ixStart = Math.floor(minX / dotStep);
          const ixEnd = Math.ceil(maxX / dotStep);
          const iyStart = Math.floor(minY / dotStep);
          const iyEnd = Math.ceil(maxY / dotStep);

          ctx.beginPath();
          for (let ix = ixStart; ix <= ixEnd; ix++) {
            for (let iy = iyStart; iy <= iyEnd; iy++) {
              const h1 = (((ix * 73856093) ^ (iy * 19349663)) >>> 0) % 256 / 256 - 0.5;
              const h2 = (((ix * 83492791) ^ (iy * 2971215073)) >>> 0) % 256 / 256 - 0.5;
              const px = (ix + 0.5 + h1 * 0.72) * dotStep;
              const py = (iy + 0.5 + h2 * 0.72) * dotStep;
              if (isConcrete && ((ix + iy * 3) & 7) === 0) {
                const sz = Math.max(1.8, dotStep * 0.34);
                ctx.moveTo(px, py - sz * 0.6);
                ctx.lineTo(px + sz * 0.6, py + sz * 0.45);
                ctx.lineTo(px - sz * 0.55, py + sz * 0.45);
                ctx.closePath();
              } else {
                ctx.rect(px - 0.65, py - 0.65, 1.3, 1.3);
              }
            }
          }
          if (isConcrete) {
            ctx.fill();
            ctx.stroke();
          } else {
            ctx.fill();
          }
        } else if (ent.pattern === 'BRICK') {
          ctx.translate(cx, cy);
          ctx.rotate(-degToRad(ent.angle || 0));
          ctx.beginPath();
          let row = 0;
          for (let y = -diag; y <= diag; y += stepPx * 0.7) {
            ctx.moveTo(-diag, y);
            ctx.lineTo(diag, y);
            const xShift = row % 2 === 0 ? 0 : stepPx * 0.6;
            for (let x = -diag + xShift; x <= diag; x += stepPx * 1.2) {
              ctx.moveTo(x, y);
              ctx.lineTo(x, y + stepPx * 0.7);
            }
            row++;
          }
          ctx.stroke();
        } else {
          ctx.translate(cx, cy);
          ctx.rotate(-degToRad(ent.angle ?? 45));
          ctx.beginPath();
          for (let d = -diag; d <= diag; d += stepPx) {
            ctx.moveTo(-diag, d);
            ctx.lineTo(diag, d);
            if (ent.pattern === 'ANSI32') {
              ctx.moveTo(-diag, d + stepPx * 0.25);
              ctx.lineTo(diag, d + stepPx * 0.25);
            }
            if (ent.pattern === 'GRID' || ent.pattern === 'CROSS') {
              ctx.moveTo(d, -diag);
              ctx.lineTo(d, diag);
            }
          }
          ctx.stroke();
        }
      }
      ctx.restore();
      break;
    }
    case 'text':
    case 'mtext': {
      const s = worldToScreen(ent.position, camera);
      const px = ent.height * camera.zoom;
      if (px < 0.9) break;
      const rawParagraphs = ent.text.split('\n');
      const style = doc.textStyles.find((ts) => ts.id === ent.styleId) || doc.textStyles[0];
      const baseFont =
        !style || style.id === 'txt_standard'
          ? '"Plus Jakarta Sans", "Segoe UI", Arial, sans-serif'
          : style.fontFamily || 'sans-serif';

      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(-degToRad(ent.rotation));

      const rawWf = ent.widthFactor ?? style?.widthFactor ?? 1;
      const wf = Math.max(0.25, Math.min(4, rawWf));
      if (Math.abs(wf - 1) > 0.02) ctx.scale(wf, 1);

      const fontWeight = px < 10 ? 500 : 400;
      ctx.font = `${fontWeight} ${px}px ${baseFont}`;
      ctx.textAlign = ent.align || 'left';
      const vAlign = ent.verticalAlign || (ent.type === 'mtext' ? 'top' : 'bottom');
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

      const lineStep = px * 1.25;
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
        const alignMode = ent.align || 'left';
        const boxX = alignMode === 'center' ? -maxW / 2 - padX : alignMode === 'right' ? -maxW - padX : -padX;
        const firstY = getYOff(0);
        const lastY = getYOff(totalLines - 1);
        const topOffset =
          vAlign === 'top' ? firstY - padY : vAlign === 'middle' ? firstY - px * 0.55 - padY : firstY - px - padY;
        const bottomOffset =
          vAlign === 'top' ? lastY + px * 1.05 + padY : vAlign === 'middle' ? lastY + px * 0.55 + padY : lastY + padY;
        const textFill = ctx.fillStyle;
        ctx.fillStyle = ent.backgroundFillColor || doc.settings.backgroundColor || '#000000';
        ctx.fillRect(boxX, topOffset, maxW + padX * 2, Math.max(px, bottomOffset - topOffset));
        ctx.fillStyle = textFill;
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
      for (const child of def.entities) {
        const childLayer = layerMap.get(child.layerId);
        if (childLayer && (!childLayer.visible || childLayer.frozen) && child.layerId !== '0') {
          continue;
        }
        const transformed = transformEntityForBlock(child, ent, def.basePoint);
        if (viewBBox && transformed.type !== 'xline' && transformed.type !== 'ray') {
          const cb = getCachedEntityBBox(transformed, doc.blocks);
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
          allowSelectionGlow
        );
      }
      break;
    }
    case 'dimension': {
      const style = dimMap.get(ent.styleId) || doc.dimStyles[0];
      drawDimensionEntity(ctx, ent, style, color, isSelected, camera, doc.settings.backgroundColor, doc.settings);
      break;
    }
    case 'leader': {
      if (ent.points.length < 2) break;
      const scrPts = ent.points.map((p) => worldToScreen(p, camera));
      ctx.beginPath();
      ctx.moveTo(scrPts[0].x, scrPts[0].y);
      for (let i = 1; i < scrPts.length; i++) ctx.lineTo(scrPts[i].x, scrPts[i].y);
      ctx.stroke();
      const rawArrowPx = (ent.arrowSize ? ent.arrowSize : ent.textHeight * 0.75) * camera.zoom;
      const arrowPx = Math.max(1.5, Math.min(12, rawArrowPx));
      if (ent.hasArrowhead !== false && arrowPx >= 1.8) {
        drawArrowhead(ctx, scrPts[1], scrPts[0], arrowPx, color);
      }
      if (ent.text) {
        const last = scrPts[scrPts.length - 1];
        const rawPx = ent.textHeight * camera.zoom;
        if (rawPx >= 1.5) {
          const px = Math.min(64, rawPx);
          const fontWeight = px < 10 ? 500 : 400;
          ctx.font = `${fontWeight} ${px}px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(ent.text, last.x + Math.max(2, px * 0.3), last.y);
        }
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
  arrowStyle: DimensionArrowStyle = 'closed'
) {
  if (arrowStyle === 'none' || sizePx <= 0.4) return;
  const angle = Math.atan2(tipScr.y - fromScr.y, tipScr.x - fromScr.x);
  const spread = 0.28;
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.setLineDash([]);
  if (arrowStyle === 'tick') {
    const tickR = sizePx * 0.55;
    const tickAng = angle + Math.PI / 4;
    ctx.lineWidth = Math.max(1.5, Math.min(3.5, sizePx * 0.16));
    ctx.beginPath();
    ctx.moveTo(tipScr.x - tickR * Math.cos(tickAng), tipScr.y - tickR * Math.sin(tickAng));
    ctx.lineTo(tipScr.x + tickR * Math.cos(tickAng), tipScr.y + tickR * Math.sin(tickAng));
    ctx.stroke();
  } else if (arrowStyle === 'dot') {
    const r = Math.max(1.8, sizePx * 0.26);
    ctx.beginPath();
    ctx.arc(tipScr.x, tipScr.y, r, 0, Math.PI * 2);
    ctx.fill();
  } else if (arrowStyle === 'open') {
    ctx.lineWidth = Math.max(1.2, sizePx * 0.12);
    ctx.beginPath();
    ctx.moveTo(tipScr.x - sizePx * Math.cos(angle - spread), tipScr.y - sizePx * Math.sin(angle - spread));
    ctx.lineTo(tipScr.x, tipScr.y);
    ctx.lineTo(tipScr.x - sizePx * Math.cos(angle + spread), tipScr.y - sizePx * Math.sin(angle + spread));
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(tipScr.x, tipScr.y);
    ctx.lineTo(tipScr.x - sizePx * Math.cos(angle - spread), tipScr.y - sizePx * Math.sin(angle - spread));
    ctx.lineTo(tipScr.x - sizePx * Math.cos(angle + spread), tipScr.y - sizePx * Math.sin(angle + spread));
    ctx.closePath();
    ctx.fill();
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
  const baseDimColor = isSelected ? color : eff.color || color;
  const dimLineColor = isSelected ? color : eff.dimLineColor || baseDimColor;
  const extLineColor = isSelected ? color : eff.extLineColor || baseDimColor;
  const textColor = isSelected ? color : eff.textColor || baseDimColor;

  const label = formatDimensionText(dim, style, settings?.units, settings);
  const rawArrowPx = eff.arrowSize * camera.zoom;
  const rawTextPx = eff.textHeight * camera.zoom;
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

    const extOffsetPx = Math.max(0, eff.extLineOffset * camera.zoom);
    const extExtendPx = Math.max(0, eff.extLineExtend * camera.zoom);

    // Side extension lines (honoring extLineOffset, extLineExtend & suppressExtLine1/2)
    ctx.strokeStyle = extLineColor;
    const drawExtLine = (pScr: Point2D, dScr: Point2D) => {
      const dx = dScr.x - pScr.x;
      const dy = dScr.y - pScr.y;
      const len = Math.hypot(dx, dy);
      if (len < 1e-3) return;
      const ux = dx / len;
      const uy = dy / len;
      const startOff = Math.min(len * 0.6, extOffsetPx);
      const endExt = Math.min(48, extExtendPx);
      ctx.beginPath();
      ctx.moveTo(pScr.x + ux * startOff, pScr.y + uy * startOff);
      ctx.lineTo(dScr.x + ux * endExt, dScr.y + uy * endExt);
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
    const gapPad = Math.max(2, Math.min(18, eff.dimLineGap * camera.zoom * 0.6));
    const gapHalf = drawText && isCentered ? Math.min(lineLen * 0.44, tw / 2 + gapPad) : 0;

    // Dimension line between both side lines (honoring suppressDimLine1/2 & centered gap)
    ctx.strokeStyle = dimLineColor;
    if (lineLen > 1e-3) {
      const ux = (sD2.x - sD1.x) / lineLen;
      const uy = (sD2.y - sD1.y) / lineLen;
      const splitGap = drawText && isCentered && lineLen > gapHalf * 2 + 4;
      const inner1 = splitGap ? { x: mid.x - ux * gapHalf, y: mid.y - uy * gapHalf } : mid;
      const inner2 = splitGap ? { x: mid.x + ux * gapHalf, y: mid.y + uy * gapHalf } : mid;

      ctx.beginPath();
      if (!eff.suppressDimLine1) {
        ctx.moveTo(sD1.x, sD1.y);
        ctx.lineTo(inner1.x, inner1.y);
      }
      if (!eff.suppressDimLine2) {
        ctx.moveTo(inner2.x, inner2.y);
        ctx.lineTo(sD2.x, sD2.y);
      }
      ctx.stroke();

      if ((hasExplicitArrow ? rawArrowPx >= 0.8 : rawArrowPx >= 1.2) && eff.arrowStyle !== 'none') {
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
          if (!eff.suppressDimLine1) drawArrowhead(ctx, out1, sD1, arrowPx, dimLineColor, eff.arrowStyle);
          if (!eff.suppressDimLine2) drawArrowhead(ctx, out2, sD2, arrowPx, dimLineColor, eff.arrowStyle);
        } else {
          if (!eff.suppressDimLine1) drawArrowhead(ctx, sD2, sD1, arrowPx, dimLineColor, eff.arrowStyle);
          if (!eff.suppressDimLine2) drawArrowhead(ctx, sD1, sD2, arrowPx, dimLineColor, eff.arrowStyle);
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
          ? -textPx * 0.58 - Math.min(8, eff.dimLineGap * camera.zoom * 0.25)
          : eff.textPlacement === 'below'
            ? textPx * 0.58 + Math.min(8, eff.dimLineGap * camera.zoom * 0.25)
            : 0;
      const yOff = basePlacementOff - eff.textOffset * camera.zoom;
      if (eff.textBackgroundMask || !isCentered || lineLen <= gapHalf * 2 + 4) {
        ctx.fillStyle = bgColor || '#000000';
        ctx.fillRect(-tw / 2 - 3, yOff - textPx * 0.55, tw + 6, textPx * 1.1);
      }
      ctx.fillStyle = textColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 0, yOff);
      ctx.restore();
    }
  } else if (dim.subtype === 'radius' || dim.subtype === 'diameter') {
    const sC = worldToScreen(dim.p1, camera);
    const sEdge = worldToScreen(dim.p2, camera);
    const sText = worldToScreen(dim.textPos, camera);
    const spanPx = Math.hypot(sEdge.x - sC.x, sEdge.y - sC.y) * (dim.subtype === 'diameter' ? 2 : 1);
    const textPx = computeTextPx(spanPx);
    const arrowPx = computeArrowPx(spanPx);
    ctx.strokeStyle = dimLineColor;
    ctx.beginPath();
    if (dim.subtype === 'diameter') {
      const opp = worldToScreen({ x: 2 * dim.p1.x - dim.p2.x, y: 2 * dim.p1.y - dim.p2.y }, camera);
      ctx.moveTo(opp.x, opp.y);
      if (rawArrowPx >= 1.2) drawArrowhead(ctx, sC, opp, arrowPx, dimLineColor, eff.arrowStyle);
    } else {
      ctx.moveTo(sC.x, sC.y);
    }
    ctx.lineTo(sEdge.x, sEdge.y);
    ctx.lineTo(sText.x, sText.y);
    ctx.stroke();
    if (rawArrowPx >= 1.2) drawArrowhead(ctx, sC, sEdge, arrowPx, dimLineColor, eff.arrowStyle);
    if (drawText) {
      ctx.font = `400 ${textPx}px "Plus Jakarta Sans", "Segoe UI", "JetBrains Mono", sans-serif`;
      const tw = ctx.measureText(label).width;
      const xDir = sText.x >= sEdge.x ? 1 : -1;
      const tx = sText.x + (xDir > 0 ? 4 : -4);
      if (eff.textBackgroundMask) {
        ctx.fillStyle = bgColor || '#000000';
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
    const textPx = computeTextPx(r * camera.zoom * 1.5);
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
    ctx.arc(sV.x, sV.y, r * camera.zoom, -a1, -a2, arcSweep(a1, a2) < Math.PI);
    ctx.stroke();
    if (drawText) {
      ctx.font = `400 ${textPx}px "Plus Jakarta Sans", "Segoe UI", "JetBrains Mono", sans-serif`;
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = bgColor || '#000000';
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
    const textPx = computeTextPx(r * camera.zoom * 1.5);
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
    ctx.arc(sC.x, sC.y, r * camera.zoom, -a1, -a2, true);
    ctx.stroke();
    if (drawText) {
      ctx.font = `400 ${textPx}px "Plus Jakarta Sans", "Segoe UI", "JetBrains Mono", sans-serif`;
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = bgColor || '#000000';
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
  const base = PAPER_DIMENSIONS_MM[layout.paperSize];
  const sheetW = layout.orientation === 'landscape' ? base.height : base.width;
  const sheetH = layout.orientation === 'landscape' ? base.width : base.height;

  // Map sheet mm (0..sheetW, 0..sheetH) into viewport via camera pan & zoom
  const baseFit = Math.min((width - 60) / sheetW, (height - 60) / sheetH);
  const scale = baseFit * Math.max(0.25, Math.min(6, camera.zoom * 14));
  const panOffsetX = (camera.panX - width / 2) * 0.15;
  const panOffsetY = (camera.panY - height / 2) * 0.15;
  const originX = (width - sheetW * scale) / 2 + panOffsetX;
  const originY = (height - sheetH * scale) / 2 + panOffsetY;

  ctx.save();
  // Sheet drop shadow & crisp white engineering paper
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(originX + 6, originY + 6, sheetW * scale, sheetH * scale);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(originX, originY, sheetW * scale, sheetH * scale);

  // Outer sheet margin border
  const margin = 10 * scale;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(originX + margin, originY + margin, sheetW * scale - 2 * margin, sheetH * scale - 2 * margin);

  // Imported DWG Paper Space geometry (title blocks, frames, notes)
  if (layout.paperEntities && layout.paperEntities.length > 0) {
    const psBBox = getDocumentBBox(layout.paperEntities, doc.blocks);
    if (psBBox) {
      const pw = Math.max(0.01, psBBox.maxX - psBBox.minX);
      const ph = Math.max(0.01, psBBox.maxY - psBBox.minY);
      const innerW = sheetW * scale - 2 * margin;
      const innerH = sheetH * scale - 2 * margin;
      const psZoom = Math.min((innerW * 0.94) / pw, (innerH * 0.94) / ph);
      const psCx = (psBBox.minX + psBBox.maxX) / 2;
      const psCy = (psBBox.minY + psBBox.maxY) / 2;
      const psCam: ViewportCamera = {
        zoom: psZoom,
        panX: originX + (sheetW * scale) / 2 - psCx * psZoom,
        panY: originY + (sheetH * scale) / 2 + psCy * psZoom,
      };
      const darkPaperLayers = doc.layers.map((l) =>
        l.color.toLowerCase() === '#ffffff' ? { ...l, color: '#0f172a' } : l
      );
      const darkPaperEnts = layout.paperEntities.map((pe) =>
        pe.color.toLowerCase() === '#ffffff' ? { ...pe, color: '#0f172a' } : pe
      );
      const paperDoc: DrawingDocument = {
        ...doc,
        layers: darkPaperLayers,
        entities: darkPaperEnts,
        settings: { ...doc.settings, backgroundColor: '#ffffff' },
      };
      ctx.save();
      ctx.beginPath();
      ctx.rect(originX + margin, originY + margin, innerW, innerH);
      ctx.clip();
      drawDocumentEntities(ctx, width, height, paperDoc, psCam, {
        ...transient,
        selectedIds: new Set(),
        hoveredId: null,
      });
      ctx.restore();
      ctx.restore();
      return;
    }
  }

  // Embedded Model Space Viewports
  for (const vp of layout.viewports) {
    const vx = originX + vp.x * scale;
    const vy = originY + vp.y * scale;
    const vw = vp.width * scale;
    const vh = vp.height * scale;

    ctx.save();
    ctx.beginPath();
    ctx.rect(vx, vy, vw, vh);
    ctx.clip();
    ctx.fillStyle = '#0a0d12';
    ctx.fillRect(vx, vy, vw, vh);

    const vpCam: ViewportCamera = {
      panX: vx + vw / 2 - vp.modelCenter.x * vp.modelScale * scale,
      panY: vy + vh / 2 + vp.modelCenter.y * vp.modelScale * scale,
      zoom: vp.modelScale * scale,
    };
    drawDocumentEntities(ctx, width, height, doc, vpCam, {
      ...transient,
      selectedIds: new Set(),
      hoveredId: null,
    });
    ctx.restore();

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.strokeRect(vx, vy, vw, vh);
  }

  // Engineering Title Block (bottom right)
  const tbW = Math.min(180 * scale, sheetW * scale - 2 * margin);
  const tbH = 26 * scale;
  const tbX = originX + sheetW * scale - margin - tbW;
  const tbY = originY + sheetH * scale - margin - tbH;
  ctx.strokeStyle = '#0f172a';
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(tbX, tbY, tbW, tbH);
  ctx.strokeRect(tbX, tbY, tbW, tbH);

  ctx.fillStyle = '#0f172a';
  ctx.font = `700 ${Math.max(8, 3.6 * scale)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(layout.titleBlock.projectTitle, tbX + 4 * scale, tbY + 6.5 * scale);
  ctx.font = `600 ${Math.max(7, 3 * scale)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(layout.titleBlock.drawingTitle, tbX + 4 * scale, tbY + 13 * scale);
  ctx.font = `400 ${Math.max(6, 2.5 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillText(
    `DWG: ${layout.titleBlock.drawingNo}  |  REV: ${layout.titleBlock.revision}  |  SCALE: ${layout.titleBlock.scaleLabel}  |  ${layout.paperSize}`,
    tbX + 4 * scale,
    tbY + 20 * scale
  );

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
  badge: string | null = null,
  hovered = false,
  lightBg = false
) {
  const half = sizePct >= 95 ? Math.max(width, height) : Math.max(20, sizePct * 1.4);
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
    const r = 6.5;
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
    const gap = 4.5;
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
    ctx.lineWidth = hovered ? 1.6 : 1.1;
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

  // Contextual AutoCAD Tool Icon Badge beside cursor whenever a command is active
  if (activeCommandId && badge) {
    drawCursorCommandBadge(ctx, cursor, width, height, activeCommandId, badge, lightBg);
  }

  ctx.restore();
}

function drawCursorCommandBadge(
  ctx: CanvasRenderingContext2D,
  cursor: Point2D,
  viewW: number,
  viewH: number,
  cmdId: string,
  _label: string,
  lightBg: boolean
) {
  ctx.save();
  const iconBox = 14;
  const pad = 3;
  const boxW = iconBox + pad * 2;
  const boxH = iconBox + pad * 2;

  // Top-left quadrant avoids OSNAP tooltips (top-right) and Dynamic Input HUD (bottom-right)
  let bx = cursor.x - boxW - 10;
  let by = cursor.y - boxH - 10;
  if (bx < 6) bx = Math.min(viewW - boxW - 6, cursor.x + 12);
  if (by < 6) by = Math.min(viewH - boxH - 6, cursor.y + 14);

  const isDanger = cmdId === 'ERASE';
  const accent = isDanger ? '#ef4444' : cmdId === 'ZOOM_WINDOW' ? '#facc15' : '#38bdf8';
  ctx.fillStyle = lightBg ? 'rgba(248, 250, 252, 0.94)' : 'rgba(15, 20, 28, 0.9)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.roundRect(bx, by, boxW, boxH, 3);
  ctx.fill();
  ctx.stroke();

  // Crisp vector glyph centered inside compact icon-only badge (no command name text)
  const ix = bx + pad;
  const iy = by + pad;
  const cx = ix + iconBox / 2;
  const cy = iy + iconBox / 2;
  ctx.strokeStyle = accent;
  ctx.fillStyle = accent;
  ctx.lineWidth = 1.35;
  ctx.beginPath();

  switch (cmdId) {
    case 'LINE':
    case 'XLINE':
    case 'RAY':
      ctx.moveTo(ix + 2, iy + 11);
      ctx.lineTo(ix + 12, iy + 3);
      ctx.stroke();
      ctx.fillRect(ix + 1, iy + 10, 2.5, 2.5);
      ctx.fillRect(ix + 10.5, iy + 1.5, 2.5, 2.5);
      break;
    case 'PLINE':
    case 'SPLINE':
    case 'MLINE':
      ctx.moveTo(ix + 1.5, iy + 11);
      ctx.lineTo(ix + 5.5, iy + 3);
      ctx.lineTo(ix + 9.5, iy + 10);
      ctx.lineTo(ix + 12.5, iy + 4);
      ctx.stroke();
      break;
    case 'CIRCLE':
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillRect(cx - 1, cy - 1, 2, 2);
      break;
    case 'ARC':
      ctx.arc(cx, cy + 2, 5.5, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      break;
    case 'ELLIPSE':
      ctx.ellipse(cx, cy, 5.5, 3.3, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'RECTANG':
    case 'BOUNDARY':
      ctx.strokeRect(ix + 2, iy + 3, 10, 8);
      break;
    case 'POLYGON':
      for (let k = 0; k <= 6; k++) {
        const a = (k * Math.PI) / 3;
        const px = cx + Math.cos(a) * 5.2;
        const py = cy + Math.sin(a) * 5.2;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      break;
    case 'HATCH':
      ctx.strokeRect(ix + 2, iy + 2.5, 10, 9);
      ctx.moveTo(ix + 2, iy + 7);
      ctx.lineTo(ix + 6.5, iy + 2.5);
      ctx.moveTo(ix + 2, iy + 11.5);
      ctx.lineTo(ix + 11, iy + 2.5);
      ctx.moveTo(ix + 6.5, iy + 11.5);
      ctx.lineTo(ix + 12, iy + 6);
      ctx.stroke();
      break;
    case 'ERASE':
      ctx.moveTo(ix + 3, iy + 3);
      ctx.lineTo(ix + 11, iy + 11);
      ctx.moveTo(ix + 11, iy + 3);
      ctx.lineTo(ix + 3, iy + 11);
      ctx.stroke();
      break;
    case 'TRIM':
      ctx.moveTo(ix + 2, iy + 11);
      ctx.lineTo(ix + 12, iy + 3);
      ctx.moveTo(ix + 4, iy + 3);
      ctx.lineTo(ix + 10, iy + 11);
      ctx.stroke();
      break;
    case 'EXTEND':
      ctx.moveTo(ix + 11.5, iy + 2.5);
      ctx.lineTo(ix + 11.5, iy + 11.5);
      ctx.moveTo(ix + 2, iy + 7);
      ctx.lineTo(ix + 10, iy + 7);
      ctx.lineTo(ix + 7.5, iy + 4.5);
      ctx.moveTo(ix + 10, iy + 7);
      ctx.lineTo(ix + 7.5, iy + 9.5);
      ctx.stroke();
      break;
    case 'FILLET':
      ctx.moveTo(ix + 2.5, iy + 11.5);
      ctx.lineTo(ix + 2.5, iy + 7);
      ctx.arcTo(ix + 2.5, iy + 2.5, ix + 7, iy + 2.5, 4.5);
      ctx.lineTo(ix + 11.5, iy + 2.5);
      ctx.stroke();
      break;
    case 'CHAMFER':
      ctx.moveTo(ix + 2.5, iy + 11.5);
      ctx.lineTo(ix + 2.5, iy + 6.5);
      ctx.lineTo(ix + 6.5, iy + 2.5);
      ctx.lineTo(ix + 11.5, iy + 2.5);
      ctx.stroke();
      break;
    case 'BREAK':
      ctx.moveTo(ix + 1.5, iy + 7);
      ctx.lineTo(ix + 5, iy + 7);
      ctx.moveTo(ix + 9, iy + 7);
      ctx.lineTo(ix + 12.5, iy + 7);
      ctx.stroke();
      break;
    case 'OFFSET':
      ctx.moveTo(ix + 2, iy + 10);
      ctx.lineTo(ix + 10, iy + 2);
      ctx.moveTo(ix + 4.5, iy + 12);
      ctx.lineTo(ix + 12.5, iy + 4);
      ctx.stroke();
      break;
    case 'MOVE':
      ctx.moveTo(cx - 5, cy);
      ctx.lineTo(cx + 5, cy);
      ctx.moveTo(cx, cy - 5);
      ctx.lineTo(cx, cy + 5);
      ctx.stroke();
      break;
    case 'COPY':
      ctx.strokeRect(ix + 2, iy + 5, 6.5, 6.5);
      ctx.strokeRect(ix + 5.5, iy + 2.5, 6.5, 6.5);
      break;
    case 'ROTATE':
      ctx.arc(cx, cy, 4.5, 0.3, Math.PI * 1.75);
      ctx.stroke();
      break;
    case 'SCALE':
      ctx.strokeRect(ix + 2, iy + 6, 5.5, 5.5);
      ctx.strokeRect(ix + 2, iy + 2.5, 10, 9);
      break;
    case 'MIRROR':
      ctx.moveTo(cx, iy + 2);
      ctx.lineTo(cx, iy + 12);
      ctx.stroke();
      ctx.strokeRect(ix + 2, iy + 4.5, 3, 5);
      ctx.strokeRect(ix + 9, iy + 4.5, 3, 5);
      break;
    case 'ZOOM_WINDOW':
      ctx.arc(cx - 1.5, cy - 1.5, 4, 0, Math.PI * 2);
      ctx.moveTo(cx + 1.5, cy + 1.5);
      ctx.lineTo(ix + 12, iy + 12);
      ctx.stroke();
      break;
    case 'TEXT':
    case 'MTEXT':
    case 'TEXTEDIT':
      ctx.moveTo(ix + 3, iy + 3);
      ctx.lineTo(ix + 11, iy + 3);
      ctx.moveTo(cx, iy + 3);
      ctx.lineTo(cx, iy + 11.5);
      ctx.stroke();
      break;
    case 'DIST':
    case 'LENGTHEN':
      ctx.moveTo(ix + 2, cy);
      ctx.lineTo(ix + 12, cy);
      ctx.moveTo(ix + 2, cy - 3);
      ctx.lineTo(ix + 2, cy + 3);
      ctx.moveTo(ix + 12, cy - 3);
      ctx.lineTo(ix + 12, cy + 3);
      ctx.stroke();
      break;
    case 'AREA':
      ctx.moveTo(ix + 2, iy + 11);
      ctx.lineTo(ix + 7, iy + 2.5);
      ctx.lineTo(ix + 12, iy + 11);
      ctx.closePath();
      ctx.fillStyle = isDanger ? 'rgba(239,68,68,0.28)' : 'rgba(56,189,248,0.28)';
      ctx.fill();
      ctx.stroke();
      break;
    case 'ID':
      ctx.arc(cx, cy, 4.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 6, cy);
      ctx.lineTo(cx + 6, cy);
      ctx.moveTo(cx, cy - 6);
      ctx.lineTo(cx, cy + 6);
      ctx.stroke();
      break;
    case 'POINT':
      ctx.moveTo(cx - 4.5, cy - 4.5);
      ctx.lineTo(cx + 4.5, cy + 4.5);
      ctx.moveTo(cx + 4.5, cy - 4.5);
      ctx.lineTo(cx - 4.5, cy + 4.5);
      ctx.stroke();
      ctx.fillRect(cx - 1.5, cy - 1.5, 3, 3);
      break;
    case 'BLOCK':
    case 'INSERT':
      ctx.strokeRect(ix + 2.5, iy + 2.5, 9, 9);
      ctx.fillRect(cx - 1.5, cy - 1.5, 3, 3);
      break;
    case 'ARRAY':
      ctx.fillRect(ix + 2, iy + 2.5, 4, 4);
      ctx.fillRect(ix + 8, iy + 2.5, 4, 4);
      ctx.fillRect(ix + 2, iy + 8, 4, 4);
      ctx.fillRect(ix + 8, iy + 8, 4, 4);
      break;
    case 'STRETCH':
      ctx.strokeRect(ix + 2, iy + 3.5, 6, 7);
      ctx.moveTo(ix + 8, cy);
      ctx.lineTo(ix + 12.5, cy);
      ctx.lineTo(ix + 10.5, cy - 2.2);
      ctx.moveTo(ix + 12.5, cy);
      ctx.lineTo(ix + 10.5, cy + 2.2);
      ctx.stroke();
      break;
    case 'JOIN':
      ctx.moveTo(ix + 1.5, cy);
      ctx.lineTo(ix + 5.5, cy);
      ctx.moveTo(ix + 8.5, cy);
      ctx.lineTo(ix + 12.5, cy);
      ctx.stroke();
      ctx.fillRect(cx - 1.5, cy - 1.5, 3, 3);
      break;
    case 'EXPLODE':
      ctx.moveTo(ix + 2, iy + 2);
      ctx.lineTo(ix + 5, iy + 5);
      ctx.moveTo(ix + 12, iy + 2);
      ctx.lineTo(ix + 9, iy + 5);
      ctx.moveTo(ix + 2, iy + 12);
      ctx.lineTo(ix + 5, iy + 9);
      ctx.moveTo(ix + 12, iy + 12);
      ctx.lineTo(ix + 9, iy + 9);
      ctx.stroke();
      break;
    case 'ALIGN':
      ctx.moveTo(ix + 2, iy + 11);
      ctx.lineTo(ix + 11.5, iy + 3);
      ctx.moveTo(ix + 4.5, iy + 11.5);
      ctx.lineTo(ix + 12, iy + 6);
      ctx.stroke();
      break;
    case 'SELECTSIMILAR':
      ctx.strokeRect(ix + 2, iy + 5, 6, 6);
      ctx.strokeRect(ix + 6, iy + 2.5, 6, 6);
      break;
    case 'PAN':
      ctx.moveTo(cx - 5, cy);
      ctx.lineTo(cx + 5, cy);
      ctx.moveTo(cx, cy - 5);
      ctx.lineTo(cx, cy + 5);
      ctx.stroke();
      break;
    case 'DIMLINEAR':
    case 'DIMALIGNED':
    case 'DIMCONTINUE':
    case 'DIMBASELINE':
    case 'DIMORDINATE':
      ctx.moveTo(ix + 2, iy + 11);
      ctx.lineTo(ix + 2, iy + 3);
      ctx.moveTo(ix + 12, iy + 11);
      ctx.lineTo(ix + 12, iy + 3);
      ctx.moveTo(ix + 2, iy + 5.5);
      ctx.lineTo(ix + 12, iy + 5.5);
      ctx.stroke();
      break;
    case 'DIMANGULAR':
      ctx.moveTo(ix + 2, iy + 11);
      ctx.lineTo(ix + 12, iy + 11);
      ctx.moveTo(ix + 2, iy + 11);
      ctx.lineTo(ix + 10, iy + 3);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ix + 2, iy + 11, 6, -Math.PI / 4, 0);
      ctx.stroke();
      break;
    case 'DIMRADIUS':
    case 'DIMDIAMETER':
    case 'DIMARC':
      ctx.arc(cx, cy, 4.8, 0, Math.PI * 2);
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + 3.8, cy - 3);
      ctx.stroke();
      break;
    case 'LEADER':
    case 'MLEADER':
      ctx.moveTo(ix + 2, iy + 11);
      ctx.lineTo(ix + 7, iy + 4.5);
      ctx.lineTo(ix + 12.5, iy + 4.5);
      ctx.stroke();
      break;
    default:
      ctx.moveTo(cx - 4.5, cy);
      ctx.lineTo(cx + 4.5, cy);
      ctx.moveTo(cx, cy - 4.5);
      ctx.lineTo(cx, cy + 4.5);
      ctx.stroke();
      ctx.strokeRect(cx - 2.5, cy - 2.5, 5, 5);
      break;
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
  snapLabel?: string
) {
  const fmtOpts = { ...settings, includeUnitSuffix: false };
  const fx = formatLinearValue(worldPt.x, fmtOpts);
  const fy = formatLinearValue(worldPt.y, fmtOpts);
  let text = `${fx}, ${fy}`;
  if (basePoint) {
    const d = dist(basePoint, worldPt);
    const a = ((Math.atan2(worldPt.y - basePoint.y, worldPt.x - basePoint.x) * 180) / Math.PI + 360) % 360;
    const lenStr = formatLinearValue(d, { ...settings, includeUnitSuffix: settings.units !== 'unitless' });
    const angStr = formatAngleValue(a, settings);
    text = `L:${lenStr}  ∠${angStr}`;
  } else if (snapLabel && snapLabel !== 'Grid Snap') {
    text = `${snapLabel}  (${fx}, ${fy})`;
  }

  ctx.save();
  ctx.font = '500 10.5px "JetBrains Mono", monospace';
  const tw = ctx.measureText(text).width;
  const boxW = tw + 12;
  const boxH = 18;
  const bx = Math.max(4, Math.min(viewW - boxW - 4, cursorScreen.x + 14));
  const by = Math.max(4, Math.min(viewH - boxH - 4, cursorScreen.y + 14));
  ctx.fillStyle = 'rgba(20, 24, 32, 0.9)';
  ctx.fillRect(bx, by, boxW, boxH);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1;
  ctx.strokeRect(bx, by, boxW, boxH);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(text, bx + 6, by + 12.5);
  ctx.restore();
}
