/**
 * CAD Master Phase 1 — Pure 2D High-DPI Canvas Renderer.
 * Decoupled completely from React and the LibreDWG parser.
 */
import type {
  ViewerBBox,
  ViewerCamera,
  ViewerDocument,
  ViewerMeasurement,
  ViewerPoint,
  ViewerSnapResult,
} from '../types';
import {
  computeAreaMeasurement,
  computeDistanceMeasurement,
  formatArea,
  formatLength,
} from './viewerSnapAndMeasure';
import { isLightWorkspaceColor, isValidHexColor } from '../../engine/uiTheme';

export interface ViewerRenderState {
  doc: ViewerDocument;
  camera: ViewerCamera;
  visibleLayerIds: ReadonlySet<string>;
  snapResult: ViewerSnapResult | null;
  activeMeasureKind: 'distance' | 'area' | null;
  activeMeasurePoints: readonly ViewerPoint[];
  cursorWorld: ViewerPoint | null;
  measurements: readonly ViewerMeasurement[];
  backdrop?: 'dark' | 'light';
  customBgColor?: string | null;
}

export function worldToScreen(
  pt: ViewerPoint,
  camera: ViewerCamera,
  viewportW: number,
  viewportH: number
): ViewerPoint {
  return {
    x: viewportW * 0.5 + (pt.x - camera.centerX) * camera.zoom,
    y: viewportH * 0.5 - (pt.y - camera.centerY) * camera.zoom,
  };
}

export function screenToWorld(
  sx: number,
  sy: number,
  camera: ViewerCamera,
  viewportW: number,
  viewportH: number
): ViewerPoint {
  return {
    x: camera.centerX + (sx - viewportW * 0.5) / camera.zoom,
    y: camera.centerY - (sy - viewportH * 0.5) / camera.zoom,
  };
}

export function computeZoomExtentsCamera(
  bbox: ViewerBBox | null,
  viewportW: number,
  viewportH: number,
  paddingFactor = 0.86
): ViewerCamera {
  if (!bbox || viewportW <= 0 || viewportH <= 0) {
    return { centerX: 0, centerY: 0, zoom: 1 };
  }
  const worldW = Math.max(1e-3, bbox.maxX - bbox.minX);
  const worldH = Math.max(1e-3, bbox.maxY - bbox.minY);
  const zoomX = (viewportW * paddingFactor) / worldW;
  const zoomY = (viewportH * paddingFactor) / worldH;
  const zoom = Math.max(1e-5, Math.min(1e5, Math.min(zoomX, zoomY)));
  return {
    centerX: (bbox.minX + bbox.maxX) * 0.5,
    centerY: (bbox.minY + bbox.maxY) * 0.5,
    zoom,
  };
}

function resolveStrokeColor(
  rawColor: string | undefined,
  layerColor: string,
  backdrop: 'dark' | 'light'
): string {
  const col = (rawColor || layerColor || (backdrop === 'light' ? '#0f172a' : '#cbd5e1')).trim();
  const low = col.toLowerCase();
  if (backdrop === 'light') {
    // Invert white / near-white CAD ACI-7 strokes so blueprints stay crisp on white paper
    if (
      low === '#ffffff' ||
      low === '#fff' ||
      low === 'white' ||
      low === '#f8fafc' ||
      low === '#e2e8f0'
    ) {
      return '#0f172a';
    }
    if (low === '#cbd5e1') return '#334155';
    return col;
  }
  // Ensure pure black AutoCAD strokes remain crisp on the modern dark viewer canvas
  if (low === '#000000' || low === '#000' || low === 'black') {
    return '#e2e8f0';
  }
  return col;
}

function drawAdaptiveGrid(
  ctx: CanvasRenderingContext2D,
  camera: ViewerCamera,
  w: number,
  h: number,
  backdrop: 'dark' | 'light'
): void {
  const targetPx = 64;
  const rawStep = targetPx / Math.max(1e-6, camera.zoom);
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / mag;
  const step = norm < 2 ? mag : norm < 5 ? mag * 2 : mag * 5;

  const topLeft = screenToWorld(0, 0, camera, w, h);
  const botRight = screenToWorld(w, h, camera, w, h);
  const startX = Math.floor(topLeft.x / step) * step;
  const endX = Math.ceil(botRight.x / step) * step;
  const startY = Math.floor(botRight.y / step) * step;
  const endY = Math.ceil(topLeft.y / step) * step;

  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle =
    backdrop === 'light' ? 'rgba(15, 23, 42, 0.08)' : 'rgba(148, 163, 184, 0.08)';
  ctx.beginPath();

  const maxLines = 140;
  let count = 0;
  for (let x = startX; x <= endX && count < maxLines; x += step, count++) {
    const sx = Math.round(worldToScreen({ x, y: 0 }, camera, w, h).x) + 0.5;
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, h);
  }
  count = 0;
  for (let y = startY; y <= endY && count < maxLines; y += step, count++) {
    const sy = Math.round(worldToScreen({ x: 0, y }, camera, w, h).y) + 0.5;
    ctx.moveTo(0, sy);
    ctx.lineTo(w, sy);
  }
  ctx.stroke();

  // Origin axes (subtle CAD Master teal/indigo hairlines)
  const origin = worldToScreen({ x: 0, y: 0 }, camera, w, h);
  if (origin.y >= 0 && origin.y <= h) {
    ctx.strokeStyle =
      backdrop === 'light' ? 'rgba(13, 148, 136, 0.35)' : 'rgba(45, 212, 191, 0.25)';
    ctx.beginPath();
    ctx.moveTo(0, Math.round(origin.y) + 0.5);
    ctx.lineTo(w, Math.round(origin.y) + 0.5);
    ctx.stroke();
  }
  if (origin.x >= 0 && origin.x <= w) {
    ctx.strokeStyle =
      backdrop === 'light' ? 'rgba(2, 132, 199, 0.35)' : 'rgba(56, 189, 248, 0.25)';
    ctx.beginPath();
    ctx.moveTo(Math.round(origin.x) + 0.5, 0);
    ctx.lineTo(Math.round(origin.x) + 0.5, h);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  accent: string,
  backdrop: 'dark' | 'light' = 'dark'
): void {
  ctx.save();
  ctx.font = '600 11px "JetBrains Mono", ui-monospace, monospace';
  const metrics = ctx.measureText(text);
  const padX = 7;
  const boxW = metrics.width + padX * 2;
  const boxH = 20;
  const bx = x - boxW * 0.5;
  const by = y - boxH * 0.5;

  ctx.fillStyle = backdrop === 'light' ? 'rgba(255, 255, 255, 0.94)' : 'rgba(11, 17, 26, 0.92)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(bx, by, boxW, boxH, 5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = backdrop === 'light' ? '#0f172a' : '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5);
  ctx.restore();
}

function drawMeasurement(
  ctx: CanvasRenderingContext2D,
  m: ViewerMeasurement,
  camera: ViewerCamera,
  w: number,
  h: number,
  units: string,
  preview = false,
  backdrop: 'dark' | 'light' = 'dark'
): void {
  if (m.points.length < 2) return;
  const screenPts = m.points.map((p) => worldToScreen(p, camera, w, h));
  const accent = m.kind === 'area' ? (backdrop === 'light' ? '#0d9488' : '#2dd4bf') : (backdrop === 'light' ? '#0284c7' : '#38bdf8');

  ctx.save();
  if (m.kind === 'area' && screenPts.length >= 3) {
    ctx.fillStyle = preview ? 'rgba(45, 212, 191, 0.12)' : 'rgba(45, 212, 191, 0.18)';
    ctx.beginPath();
    ctx.moveTo(screenPts[0].x, screenPts[0].y);
    for (let i = 1; i < screenPts.length; i++) ctx.lineTo(screenPts[i].x, screenPts[i].y);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = accent;
  ctx.lineWidth = preview ? 1.5 : 2;
  if (preview) ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(screenPts[0].x, screenPts[0].y);
  for (let i = 1; i < screenPts.length; i++) ctx.lineTo(screenPts[i].x, screenPts[i].y);
  if (m.kind === 'area' && screenPts.length >= 3) ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);

  // Vertices
  for (const sp of screenPts) {
    ctx.fillStyle = backdrop === 'light' ? '#f8fafc' : '#0b111a';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Label badge
  if (m.kind === 'distance') {
    const mid = screenPts[screenPts.length - 1];
    const prev = screenPts[screenPts.length - 2];
    drawBadge(ctx, (mid.x + prev.x) * 0.5, (mid.y + prev.y) * 0.5 - 16, formatLength(m.totalLength, units), accent, backdrop);
  } else if (screenPts.length >= 3) {
    const cx = screenPts.reduce((s, p) => s + p.x, 0) / screenPts.length;
    const cy = screenPts.reduce((s, p) => s + p.y, 0) / screenPts.length;
    drawBadge(ctx, cx, cy, formatArea(m.area, units), accent, backdrop);
  }
  ctx.restore();
}

function drawSnapMarker(
  ctx: CanvasRenderingContext2D,
  snap: ViewerSnapResult,
  camera: ViewerCamera,
  w: number,
  h: number,
  backdrop: 'dark' | 'light' = 'dark'
): void {
  const sp = worldToScreen(snap.point, camera, w, h);
  ctx.save();
  ctx.lineWidth = 2;

  if (snap.kind === 'endpoint') {
    ctx.strokeStyle = '#10b981';
    ctx.strokeRect(sp.x - 6, sp.y - 6, 12, 12);
    drawBadge(ctx, sp.x, sp.y - 20, 'Endpoint', '#10b981', backdrop);
  } else if (snap.kind === 'midpoint') {
    ctx.strokeStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(sp.x, sp.y - 7);
    ctx.lineTo(sp.x + 7, sp.y + 6);
    ctx.lineTo(sp.x - 7, sp.y + 6);
    ctx.closePath();
    ctx.stroke();
    drawBadge(ctx, sp.x, sp.y - 20, 'Midpoint', '#f59e0b', backdrop);
  } else {
    ctx.strokeStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 6.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 1.8, 0, Math.PI * 2);
    ctx.fill();
    drawBadge(ctx, sp.x, sp.y - 20, 'Center', '#38bdf8', backdrop);
  }
  ctx.restore();
}

/**
 * Renders the full Phase 1 read-only scene onto a Canvas 2D element.
 */
export function renderViewerScene(
  canvas: HTMLCanvasElement,
  state: ViewerRenderState
): void {
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(1, Math.floor(rect.width));
  const h = Math.max(1, Math.floor(rect.height));
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const rawBackdrop: 'dark' | 'light' = state.backdrop || 'dark';
  const effectiveBg = isValidHexColor(state.customBgColor)
    ? state.customBgColor.trim()
    : rawBackdrop === 'light'
      ? '#f8fafc'
      : '#0b0f17';
  const backdrop: 'dark' | 'light' = isLightWorkspaceColor(effectiveBg) ? 'light' : 'dark';

  if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = effectiveBg;
  ctx.fillRect(0, 0, w, h);

  drawAdaptiveGrid(ctx, state.camera, w, h, backdrop);

  const layerColorMap = new Map<string, string>();
  for (const l of state.doc.layers) {
    layerColorMap.set(l.id, l.color);
  }

  // Draw entities
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const cam = state.camera;

  for (let i = 0; i < state.doc.entities.length; i++) {
    const ent = state.doc.entities[i];
    if (!state.visibleLayerIds.has(ent.layerId)) continue;

    const stroke = resolveStrokeColor(
      ent.color,
      layerColorMap.get(ent.layerId) || (backdrop === 'light' ? '#0f172a' : '#cbd5e1'),
      backdrop
    );
    ctx.strokeStyle = stroke;
    ctx.fillStyle = stroke;
    ctx.lineWidth = 1.25;
    if ('dashed' in ent && ent.dashed) ctx.setLineDash([7, 5]);
    else ctx.setLineDash([]);

    if (ent.type === 'line') {
      const a = worldToScreen(ent.p1, cam, w, h);
      const b = worldToScreen(ent.p2, cam, w, h);
      if (Math.max(a.x, b.x) < -20 || Math.min(a.x, b.x) > w + 20) continue;
      if (Math.max(a.y, b.y) < -20 || Math.min(a.y, b.y) > h + 20) continue;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    } else if (ent.type === 'polyline') {
      if (ent.points.length < 2) continue;
      // Fast viewport bounding-box culling for polylines & hatches
      let minSx = Infinity;
      let maxSx = -Infinity;
      let minSy = Infinity;
      let maxSy = -Infinity;
      for (let j = 0; j < ent.points.length; j++) {
        const sx = w * 0.5 + (ent.points[j].x - cam.centerX) * cam.zoom;
        const sy = h * 0.5 - (ent.points[j].y - cam.centerY) * cam.zoom;
        if (sx < minSx) minSx = sx;
        if (sx > maxSx) maxSx = sx;
        if (sy < minSy) minSy = sy;
        if (sy > maxSy) maxSy = sy;
      }
      if (maxSx < -20 || minSx > w + 20 || maxSy < -20 || minSy > h + 20) continue;

      ctx.beginPath();
      const first = worldToScreen(ent.points[0], cam, w, h);
      ctx.moveTo(first.x, first.y);
      for (let j = 1; j < ent.points.length; j++) {
        const sp = worldToScreen(ent.points[j], cam, w, h);
        ctx.lineTo(sp.x, sp.y);
      }
      if (ent.closed) ctx.closePath();

      if (ent.holes && ent.holes.length > 0) {
        for (const hole of ent.holes) {
          if (hole.length < 3) continue;
          const hFirst = worldToScreen(hole[0], cam, w, h);
          ctx.moveTo(hFirst.x, hFirst.y);
          for (let j = 1; j < hole.length; j++) {
            const hsp = worldToScreen(hole[j], cam, w, h);
            ctx.lineTo(hsp.x, hsp.y);
          }
          ctx.closePath();
        }
      }

      if (ent.fillColor && ent.closed) {
        ctx.save();
        ctx.globalAlpha = Math.max(0.04, Math.min(0.85, ent.fillAlpha ?? 0.16));
        ctx.fillStyle = resolveStrokeColor(
          ent.fillColor,
          layerColorMap.get(ent.layerId) || stroke,
          backdrop
        );
        ctx.fill(ent.holes && ent.holes.length > 0 ? 'evenodd' : 'nonzero');
        ctx.restore();
      }
      ctx.stroke();
    } else if (ent.type === 'circle') {
      const c = worldToScreen(ent.center, cam, w, h);
      const r = ent.radius * cam.zoom;
      if (c.x + r < -20 || c.x - r > w + 20 || c.y + r < -20 || c.y - r > h + 20) continue;
      if (r < 0.4) continue;
      ctx.beginPath();
      ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
      ctx.stroke();
    } else if (ent.type === 'arc') {
      const c = worldToScreen(ent.center, cam, w, h);
      const r = ent.radius * cam.zoom;
      if (c.x + r < -20 || c.x - r > w + 20 || c.y + r < -20 || c.y - r > h + 20) continue;
      if (r < 0.4) continue;
      // Canvas Y is inverted relative to world Y, so flip angles & anticlockwise flag
      ctx.beginPath();
      ctx.arc(c.x, c.y, r, -ent.startAngle, -ent.endAngle, ent.ccw);
      ctx.stroke();
    } else if (ent.type === 'ellipse') {
      const c = worldToScreen(ent.center, cam, w, h);
      const rx = ent.rx * cam.zoom;
      const ry = ent.ry * cam.zoom;
      if (rx < 0.4 && ry < 0.4) continue;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, Math.max(0.4, rx), Math.max(0.4, ry), -ent.rotation, 0, Math.PI * 2);
      ctx.stroke();
    } else if (ent.type === 'text') {
      const pxHeight = ent.height * cam.zoom;
      if (pxHeight < 4.5) continue;
      const sp = worldToScreen(ent.position, cam, w, h);
      if (sp.x < -160 || sp.x > w + 160 || sp.y < -80 || sp.y > h + 80) continue;
      const fontSize = Math.min(72, Math.max(8, pxHeight));
      const lines = ent.content.split(/\r?\n/);
      ctx.save();
      ctx.setLineDash([]);
      ctx.translate(sp.x, sp.y);
      ctx.rotate(-ent.rotation);
      ctx.font = `500 ${fontSize}px "Plus Jakarta Sans", ui-sans-serif, sans-serif`;
      ctx.textBaseline = 'bottom';
      const lineStep = fontSize * 1.25;
      for (let li = 0; li < lines.length; li++) {
        ctx.fillText(lines[li], 0, li * lineStep);
      }
      ctx.restore();
    } else if (ent.type === 'point') {
      const sp = worldToScreen(ent.position, cam, w, h);
      if (sp.x < -10 || sp.x > w + 10 || sp.y < -10 || sp.y > h + 10) continue;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.setLineDash([]);

  // Saved measurements
  for (const m of state.measurements) {
    drawMeasurement(ctx, m, cam, w, h, state.doc.units, false, backdrop);
  }

  // Active rubber-band measurement preview
  if (state.activeMeasureKind && state.activeMeasurePoints.length > 0) {
    const previewPt = state.snapResult?.point || state.cursorWorld;
    const pts = previewPt
      ? [...state.activeMeasurePoints, previewPt]
      : [...state.activeMeasurePoints];
    const m =
      state.activeMeasureKind === 'distance'
        ? computeDistanceMeasurement(pts, 'preview')
        : computeAreaMeasurement(pts, 'preview');
    drawMeasurement(ctx, m, cam, w, h, state.doc.units, true, backdrop);
  }

  // Live OSNAP marker
  if (state.snapResult) {
    drawSnapMarker(ctx, state.snapResult, cam, w, h, backdrop);
  }
}
