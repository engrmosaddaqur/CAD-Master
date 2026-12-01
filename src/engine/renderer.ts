import {
  arcSweep,
  computeDimensionMeasurement,
  degToRad,
  dist,
  formatDimensionText,
  getDimensionGeometry,
  getEntityGrips,
  getMLineEdges,
  getPolygonVertices,
  getRectVertices,
  getSplinePoints,
  polarPoint,
  radToDeg,
  screenToWorld,
  worldToScreen,
} from './math';
import { PAPER_DIMENSIONS_MM } from './pdfPrint';
import type {
  CadEntity,
  DimensionEntity,
  DimensionStyle,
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
}

function getLineDash(lt: LinetypeName): number[] {
  switch (lt) {
    case 'Dashed':
      return [10, 6];
    case 'Hidden':
      return [5, 4];
    case 'Center':
      return [16, 4, 4, 4];
    case 'DashDot':
      return [12, 4, 2, 4];
    case 'Phantom':
      return [18, 4, 3, 4, 3, 4];
    default:
      return [];
  }
}

function resolveColor(ent: CadEntity, layer: Layer | undefined, isSelected: boolean, selColor: string): string {
  if (isSelected) return selColor;
  if (ent.color && ent.color !== 'BYLAYER') return ent.color;
  return layer?.color || '#ffffff';
}

function resolveLineWidth(ent: CadEntity, layer: Layer | undefined, showLwt: boolean, isSelected: boolean): number {
  const base = isSelected ? 2 : 1.15;
  if (!showLwt) return base;
  const lw = ent.lineweight > 0 ? ent.lineweight : layer?.lineweight ?? 0.25;
  return Math.max(1, lw * 3.8 + (isSelected ? 0.8 : 0));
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

  // Background fill
  ctx.fillStyle = isModel ? doc.settings.backgroundColor || '#000000' : '#2b303a';
  ctx.fillRect(0, 0, width, height);

  if (isModel) {
    if (doc.settings.grid) {
      drawGrid(ctx, width, height, doc.settings.gridSpacing, camera);
    }
    drawUcsIcon(ctx, width, height, camera);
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
    drawSnapGlyph(ctx, transient.snapResult, camera);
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

  // Crosshair & Dynamic Input HUD
  if (transient.showCrosshair && transient.cursorScreen) {
    drawCrosshair(
      ctx,
      transient.cursorScreen,
      width,
      height,
      transient.hoveredId ? '#38bdf8' : doc.settings.crosshairColor,
      doc.settings.crosshairSize
    );
    if (doc.settings.dynInput && transient.cursorWorld) {
      drawDynamicHud(
        ctx,
        transient.cursorScreen,
        transient.snapResult ? transient.snapResult.point : transient.cursorWorld,
        transient.basePoint,
        doc.settings.precision,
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
  camera: ViewportCamera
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

  ctx.save();
  for (let x = startX; x <= endX; x += step) {
    const sx = Math.round(camera.panX + x * camera.zoom) + 0.5;
    const isMajor = Math.abs(Math.round(x / (step * 5)) * (step * 5) - x) < 1e-4;
    ctx.strokeStyle = Math.abs(x) < 1e-4 ? 'rgba(34, 197, 94, 0.35)' : isMajor ? 'rgba(148, 163, 184, 0.16)' : 'rgba(148, 163, 184, 0.07)';
    ctx.lineWidth = Math.abs(x) < 1e-4 ? 1.2 : 1;
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, height);
    ctx.stroke();
  }
  for (let y = startY; y <= endY; y += step) {
    const sy = Math.round(camera.panY - y * camera.zoom) + 0.5;
    const isMajor = Math.abs(Math.round(y / (step * 5)) * (step * 5) - y) < 1e-4;
    ctx.strokeStyle = Math.abs(y) < 1e-4 ? 'rgba(239, 68, 68, 0.35)' : isMajor ? 'rgba(148, 163, 184, 0.16)' : 'rgba(148, 163, 184, 0.07)';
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
  camera: ViewportCamera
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
  ctx.strokeStyle = '#e2e8f0';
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

  for (const ent of doc.entities) {
    const layer = layerMap.get(ent.layerId);
    if (layer && (!layer.visible || layer.frozen)) continue;
    const isSelected = transient.selectedIds.has(ent.id);
    const isHovered = transient.hoveredId === ent.id;
    drawEntity(ctx, ent, doc, layerMap, dimMap, camera, isSelected, isHovered, width, height);
  }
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
  viewH: number
) {
  const layer = layerMap.get(ent.layerId);
  const color = resolveColor(ent, layer, isSelected, doc.settings.selectionColor);
  const lineWidth = resolveLineWidth(ent, layer, doc.settings.lineweightDisplay, isSelected || isHovered);
  const lt = ent.linetype === 'BYLAYER' ? layer?.linetype || 'Continuous' : ent.linetype;
  const trans = ent.transparency > 0 ? ent.transparency : layer?.transparency ?? 0;

  ctx.save();
  ctx.globalAlpha = Math.max(0.1, 1 - trans / 100);
  if (isHovered && !isSelected) {
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 9;
    ctx.strokeStyle = '#7dd3fc';
    ctx.fillStyle = '#7dd3fc';
    ctx.lineWidth = lineWidth + 1.6;
  } else {
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = lineWidth;
  }
  if (isSelected) {
    ctx.shadowColor = doc.settings.selectionColor || '#38bdf8';
    ctx.shadowBlur = 5;
    ctx.setLineDash([6, 4]);
  } else {
    ctx.setLineDash(getLineDash(lt));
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
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(-ent.rotation);
      ctx.beginPath();
      ctx.ellipse(0, 0, Math.max(0.5, ent.rx * camera.zoom), Math.max(0.5, ent.ry * camera.zoom), 0, 0, Math.PI * 2);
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
      ctx.beginPath();
      ctx.moveTo(s.x - 5, s.y);
      ctx.lineTo(s.x + 5, s.y);
      ctx.moveTo(s.x, s.y - 5);
      ctx.lineTo(s.x, s.y + 5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(s.x, s.y, 2.5, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'hatch': {
      if (ent.boundary.length < 3) break;
      const screenPts = ent.boundary.map((p) => worldToScreen(p, camera));
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(screenPts[0].x, screenPts[0].y);
      for (let i = 1; i < screenPts.length; i++) ctx.lineTo(screenPts[i].x, screenPts[i].y);
      ctx.closePath();
      if (ent.pattern === 'SOLID') {
        ctx.globalAlpha = Math.min(ctx.globalAlpha, 0.35);
        ctx.fill();
      } else {
        ctx.stroke();
        ctx.clip();
        let minX = Infinity,
          minY = Infinity,
          maxX = -Infinity,
          maxY = -Infinity;
        for (const sp of screenPts) {
          minX = Math.min(minX, sp.x);
          minY = Math.min(minY, sp.y);
          maxX = Math.max(maxX, sp.x);
          maxY = Math.max(maxY, sp.y);
        }
        const stepPx = Math.max(6, Math.min(36, (ent.scale || 150) * camera.zoom * 0.6));
        const cx = (minX + maxX) / 2;
        const cy = (minY + maxY) / 2;
        const diag = Math.hypot(maxX - minX, maxY - minY);
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        if (ent.pattern === 'DOTS') {
          for (let x = minX; x <= maxX; x += stepPx) {
            for (let y = minY; y <= maxY; y += stepPx) {
              ctx.rect(x, y, 1.6, 1.6);
            }
          }
          ctx.fill();
        } else if (ent.pattern === 'BRICK') {
          ctx.translate(cx, cy);
          ctx.rotate(-degToRad(ent.angle || 0));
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
          ctx.rotate(-degToRad(ent.angle || 45));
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
      if (px < 2.5) break;
      const style = doc.textStyles.find((ts) => ts.id === ent.styleId) || doc.textStyles[0];
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(-degToRad(ent.rotation));
      ctx.font = `500 ${px}px ${style?.fontFamily || 'sans-serif'}`;
      ctx.textAlign = ent.align || 'left';
      ctx.textBaseline = 'alphabetic';
      const lines = ent.text.split('\n');
      lines.forEach((line, idx) => {
        ctx.fillText(line, 0, idx * px * 1.32);
      });
      ctx.restore();
      break;
    }
    case 'blockref': {
      const def = doc.blocks[ent.blockName];
      if (!def) {
        const s = worldToScreen(ent.position, camera);
        ctx.strokeRect(s.x - 6, s.y - 6, 12, 12);
        break;
      }
      const rad = degToRad(ent.rotation);
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const mapPt = (p: Point2D): Point2D => {
        const lx = (p.x - def.basePoint.x) * ent.scaleX;
        const ly = (p.y - def.basePoint.y) * ent.scaleY;
        return {
          x: ent.position.x + lx * cos - ly * sin,
          y: ent.position.y + lx * sin + ly * cos,
        };
      };
      for (const child of def.entities) {
        const childColor = isSelected
          ? doc.settings.selectionColor
          : child.color !== 'BYLAYER'
            ? child.color
            : ent.color !== 'BYLAYER'
              ? ent.color
              : layer?.color || '#ffffff';
        ctx.strokeStyle = childColor;
        ctx.fillStyle = childColor;
        if (child.type === 'line') {
          const a = worldToScreen(mapPt(child.p1), camera);
          const b = worldToScreen(mapPt(child.p2), camera);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        } else if (child.type === 'rect' || child.type === 'polyline') {
          const pts = child.type === 'rect' ? getRectVertices(child) : child.points;
          if (pts.length >= 2) {
            ctx.beginPath();
            const s0 = worldToScreen(mapPt(pts[0]), camera);
            ctx.moveTo(s0.x, s0.y);
            for (let i = 1; i < pts.length; i++) {
              const sp = worldToScreen(mapPt(pts[i]), camera);
              ctx.lineTo(sp.x, sp.y);
            }
            if (child.type === 'rect' || child.closed) ctx.closePath();
            ctx.stroke();
          }
        } else if (child.type === 'circle') {
          const c = worldToScreen(mapPt(child.center), camera);
          ctx.beginPath();
          ctx.arc(c.x, c.y, child.radius * Math.abs(ent.scaleX) * camera.zoom, 0, Math.PI * 2);
          ctx.stroke();
        } else if (child.type === 'arc') {
          const c = worldToScreen(mapPt(child.center), camera);
          ctx.beginPath();
          ctx.arc(
            c.x,
            c.y,
            child.radius * Math.abs(ent.scaleX) * camera.zoom,
            -(child.startAngle + rad),
            -(child.endAngle + rad),
            true
          );
          ctx.stroke();
        }
      }
      break;
    }
    case 'dimension': {
      const style = dimMap.get(ent.styleId) || doc.dimStyles[0];
      drawDimensionEntity(ctx, ent, style, color, isSelected, camera, doc.settings.backgroundColor);
      break;
    }
    case 'leader': {
      if (ent.points.length < 2) break;
      const scrPts = ent.points.map((p) => worldToScreen(p, camera));
      ctx.beginPath();
      ctx.moveTo(scrPts[0].x, scrPts[0].y);
      for (let i = 1; i < scrPts.length; i++) ctx.lineTo(scrPts[i].x, scrPts[i].y);
      ctx.stroke();
      drawArrowhead(ctx, scrPts[1], scrPts[0], 8, color);
      if (ent.text) {
        const last = scrPts[scrPts.length - 1];
        const px = Math.max(9, ent.textHeight * camera.zoom);
        ctx.font = `500 ${px}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(ent.text, last.x + 6, last.y);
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
  color: string
) {
  const angle = Math.atan2(tipScr.y - fromScr.y, tipScr.x - fromScr.x);
  const spread = 0.28;
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(tipScr.x, tipScr.y);
  ctx.lineTo(tipScr.x - sizePx * Math.cos(angle - spread), tipScr.y - sizePx * Math.sin(angle - spread));
  ctx.lineTo(tipScr.x - sizePx * Math.cos(angle + spread), tipScr.y - sizePx * Math.sin(angle + spread));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawDimensionEntity(
  ctx: CanvasRenderingContext2D,
  dim: DimensionEntity,
  style: DimensionStyle,
  color: string,
  isSelected: boolean,
  camera: ViewportCamera,
  bgColor: string
) {
  const dimColor = isSelected ? color : style.color || color;
  const label = formatDimensionText(dim, style);
  const arrowPx = Math.max(5, Math.min(14, style.arrowSize * camera.zoom));
  const textPx = Math.max(9, Math.min(26, style.textHeight * camera.zoom));

  ctx.save();
  ctx.strokeStyle = dimColor;
  ctx.fillStyle = dimColor;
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

    // Side extension lines
    ctx.beginPath();
    ctx.moveTo(sP1.x, sP1.y);
    ctx.lineTo(sD1.x, sD1.y);
    ctx.moveTo(sP2.x, sP2.y);
    ctx.lineTo(sD2.x, sD2.y);
    ctx.stroke();

    const mid = { x: (sD1.x + sD2.x) / 2, y: (sD1.y + sD2.y) / 2 };
    const lineLen = Math.hypot(sD2.x - sD1.x, sD2.y - sD1.y);
    ctx.font = `500 ${textPx}px "JetBrains Mono", monospace`;
    const tw = ctx.measureText(label).width;
    const isCentered = style.textPlacement !== 'above';
    const gapHalf = isCentered ? Math.min(lineLen * 0.42, tw / 2 + 5) : 0;

    // Dimension line between both side lines (split cleanly around centered text)
    ctx.beginPath();
    if (isCentered && lineLen > gapHalf * 2 + 4 && lineLen > 1e-3) {
      const ux = (sD2.x - sD1.x) / lineLen;
      const uy = (sD2.y - sD1.y) / lineLen;
      ctx.moveTo(sD1.x, sD1.y);
      ctx.lineTo(mid.x - ux * gapHalf, mid.y - uy * gapHalf);
      ctx.moveTo(mid.x + ux * gapHalf, mid.y + uy * gapHalf);
      ctx.lineTo(sD2.x, sD2.y);
    } else {
      ctx.moveTo(sD1.x, sD1.y);
      ctx.lineTo(sD2.x, sD2.y);
    }
    ctx.stroke();

    drawArrowhead(ctx, sD2, sD1, arrowPx, dimColor);
    drawArrowhead(ctx, sD1, sD2, arrowPx, dimColor);

    let ang = Math.atan2(sD2.y - sD1.y, sD2.x - sD1.x);
    if (ang > Math.PI / 2 || ang < -Math.PI / 2) ang += Math.PI;
    ctx.save();
    ctx.translate(mid.x, mid.y);
    ctx.rotate(ang);
    ctx.font = `500 ${textPx}px "JetBrains Mono", monospace`;
    const yOff = isCentered ? 0 : -textPx * 0.52;
    if (!isCentered || lineLen <= gapHalf * 2 + 4) {
      ctx.fillStyle = bgColor || '#000000';
      ctx.fillRect(-tw / 2 - 3, yOff - textPx * 0.55, tw + 6, textPx * 1.1);
    }
    ctx.fillStyle = dimColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, yOff);
    ctx.restore();
  } else if (dim.subtype === 'radius' || dim.subtype === 'diameter') {
    const sC = worldToScreen(dim.p1, camera);
    const sEdge = worldToScreen(dim.p2, camera);
    const sText = worldToScreen(dim.textPos, camera);
    ctx.beginPath();
    if (dim.subtype === 'diameter') {
      const opp = worldToScreen({ x: 2 * dim.p1.x - dim.p2.x, y: 2 * dim.p1.y - dim.p2.y }, camera);
      ctx.moveTo(opp.x, opp.y);
      drawArrowhead(ctx, sC, opp, arrowPx, dimColor);
    } else {
      ctx.moveTo(sC.x, sC.y);
    }
    ctx.lineTo(sEdge.x, sEdge.y);
    ctx.lineTo(sText.x, sText.y);
    ctx.stroke();
    drawArrowhead(ctx, sC, sEdge, arrowPx, dimColor);
    ctx.font = `500 ${textPx}px "JetBrains Mono", monospace`;
    ctx.textAlign = sText.x >= sEdge.x ? 'left' : 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, sText.x + (sText.x >= sEdge.x ? 4 : -4), sText.y);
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
    ctx.beginPath();
    ctx.moveTo(sV.x, sV.y);
    ctx.lineTo(sP1.x, sP1.y);
    ctx.moveTo(sV.x, sV.y);
    ctx.lineTo(sP2.x, sP2.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sV.x, sV.y, r * camera.zoom, -a1, -a2, arcSweep(a1, a2) < Math.PI);
    ctx.stroke();
    ctx.font = `500 ${textPx}px "JetBrains Mono", monospace`;
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = bgColor || '#000000';
    ctx.fillRect(sT.x - tw / 2 - 3, sT.y - textPx * 0.55, tw + 6, textPx * 1.1);
    ctx.fillStyle = dimColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, sT.x, sT.y);
  } else if (dim.subtype === 'arcLength') {
    const c = dim.p3 ?? { x: 0, y: 0 };
    const r = dist(c, dim.textPos);
    const a1 = Math.atan2(dim.p1.y - c.y, dim.p1.x - c.x);
    const a2 = Math.atan2(dim.p2.y - c.y, dim.p2.x - c.x);
    const sC = worldToScreen(c, camera);
    const sT = worldToScreen(dim.textPos, camera);
    ctx.beginPath();
    ctx.arc(sC.x, sC.y, r * camera.zoom, -a1, -a2, true);
    ctx.stroke();
    ctx.font = `500 ${textPx}px "JetBrains Mono", monospace`;
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = bgColor || '#000000';
    ctx.fillRect(sT.x - tw / 2 - 3, sT.y - textPx * 0.55, tw + 6, textPx * 1.1);
    ctx.fillStyle = dimColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, sT.x, sT.y);
  } else if (dim.subtype === 'ordinate') {
    const sP1 = worldToScreen(dim.p1, camera);
    const sT = worldToScreen(dim.textPos, camera);
    ctx.beginPath();
    ctx.moveTo(sP1.x, sP1.y);
    ctx.lineTo(sT.x, sT.y);
    ctx.stroke();
    ctx.font = `500 ${textPx}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, sT.x + 4, sT.y);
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

function drawSnapGlyph(ctx: CanvasRenderingContext2D, snap: SnapResult, camera: ViewportCamera) {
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

  // Crisp Snap Tooltip Label
  ctx.font = '500 10px "Plus Jakarta Sans", sans-serif';
  const tw = ctx.measureText(snap.label).width;
  ctx.fillStyle = 'rgba(24, 28, 36, 0.92)';
  ctx.fillRect(s.x + 10, s.y - 22, tw + 10, 16);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1;
  ctx.strokeRect(s.x + 10, s.y - 22, tw + 10, 16);
  ctx.fillStyle = '#fde68a';
  ctx.fillText(snap.label, s.x + 15, s.y - 10);
  ctx.restore();
}

function drawCrosshair(
  ctx: CanvasRenderingContext2D,
  cursor: Point2D,
  width: number,
  height: number,
  color: string,
  sizePct: number
) {
  const half = sizePct >= 95 ? Math.max(width, height) : Math.max(20, sizePct * 1.4);
  ctx.save();
  ctx.strokeStyle = color || '#ffffff';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cursor.x - half, cursor.y);
  ctx.lineTo(cursor.x - 5, cursor.y);
  ctx.moveTo(cursor.x + 5, cursor.y);
  ctx.lineTo(cursor.x + half, cursor.y);
  ctx.moveTo(cursor.x, cursor.y - half);
  ctx.lineTo(cursor.x, cursor.y - 5);
  ctx.moveTo(cursor.x, cursor.y + 5);
  ctx.lineTo(cursor.x, cursor.y + half);
  ctx.stroke();
  // Pickbox aperture at center
  ctx.strokeRect(cursor.x - 4, cursor.y - 4, 8, 8);
  ctx.restore();
}

function drawDynamicHud(
  ctx: CanvasRenderingContext2D,
  cursorScreen: Point2D,
  worldPt: Point2D,
  basePoint: Point2D | null | undefined,
  precision: number,
  snapLabel?: string
) {
  const p = Math.min(4, Math.max(0, precision));
  let text = `${worldPt.x.toFixed(p)}, ${worldPt.y.toFixed(p)}`;
  if (basePoint) {
    const d = dist(basePoint, worldPt);
    const a = ((Math.atan2(worldPt.y - basePoint.y, worldPt.x - basePoint.x) * 180) / Math.PI + 360) % 360;
    text = `L:${d.toFixed(p)}  ∠${a.toFixed(1)}°`;
  } else if (snapLabel && snapLabel !== 'Grid Snap') {
    text = `${snapLabel}  (${worldPt.x.toFixed(p)}, ${worldPt.y.toFixed(p)})`;
  }

  ctx.save();
  ctx.font = '500 10.5px "JetBrains Mono", monospace';
  const tw = ctx.measureText(text).width;
  const bx = cursorScreen.x + 14;
  const by = cursorScreen.y + 14;
  ctx.fillStyle = 'rgba(20, 24, 32, 0.9)';
  ctx.fillRect(bx, by, tw + 12, 18);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1;
  ctx.strokeRect(bx, by, tw + 12, 18);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(text, bx + 6, by + 12.5);
  ctx.restore();
}
