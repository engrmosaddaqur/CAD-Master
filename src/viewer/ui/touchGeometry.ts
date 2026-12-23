/**
 * CAD Master — Step 4 Pure Touch Gesture, Magnifier & Layout Detection Helpers.
 */
import type { ViewerCamera, ViewerPoint } from '../types';

export const TOUCH_MIN_TARGET_PX = 48;
export const LONG_PRESS_MS = 480;
export const LONG_PRESS_MOVE_TOL_PX = 12;
export const DOUBLE_TAP_MS = 300;
export const DOUBLE_TAP_DIST_PX = 28;
export const SHEET_DISMISS_DRAG_PX = 72;

export function detectTouchViewerLayout(params: {
  width: number;
  coarsePointer: boolean;
  search?: string;
}): boolean {
  if (params.search) {
    try {
      const ui = new URLSearchParams(params.search).get('ui');
      if (ui === 'touch' || ui === 'mobile' || ui === 'android') return true;
      if (ui === 'desktop' || ui === 'win' || ui === 'windows') return false;
    } catch {
      // ignore malformed query strings
    }
  }
  if (params.width < 1024) return true;
  if (params.coarsePointer && params.width <= 1280) return true;
  return false;
}

/**
 * Computes a new camera from a two-finger pinch + pan gesture anchored at the pinch midpoint.
 */
export function computePinchCamera(params: {
  startCamera: ViewerCamera;
  startP1: ViewerPoint;
  startP2: ViewerPoint;
  currP1: ViewerPoint;
  currP2: ViewerPoint;
  viewportW: number;
  viewportH: number;
}): ViewerCamera {
  const { startCamera, startP1, startP2, currP1, currP2, viewportW, viewportH } = params;
  const startDist = Math.max(8, Math.hypot(startP2.x - startP1.x, startP2.y - startP1.y));
  const currDist = Math.max(8, Math.hypot(currP2.x - currP1.x, currP2.y - currP1.y));
  const ratio = currDist / startDist;
  const nextZoom = Math.max(1e-5, Math.min(1e5, startCamera.zoom * ratio));

  const startMidX = (startP1.x + startP2.x) * 0.5;
  const startMidY = (startP1.y + startP2.y) * 0.5;
  const currMidX = (currP1.x + currP2.x) * 0.5;
  const currMidY = (currP1.y + currP2.y) * 0.5;

  // World point under initial midpoint stays anchored under current midpoint
  const worldMidX = startCamera.centerX + (startMidX - viewportW * 0.5) / startCamera.zoom;
  const worldMidY = startCamera.centerY - (startMidY - viewportH * 0.5) / startCamera.zoom;

  return {
    zoom: nextZoom,
    centerX: worldMidX - (currMidX - viewportW * 0.5) / nextZoom,
    centerY: worldMidY + (currMidY - viewportH * 0.5) / nextZoom,
  };
}

/**
 * Computes viewport coordinates for the circular finger magnifier loupe.
 * Places it centered above the finger; flips below only when near the top edge.
 */
export function computeMagnifierPosition(params: {
  fingerX: number;
  fingerY: number;
  viewportW: number;
  viewportH: number;
  loupeSize?: number;
  offsetY?: number;
}): { left: number; top: number } {
  const size = params.loupeSize ?? 136;
  const offset = params.offsetY ?? 108;
  const half = size * 0.5;
  const pad = 12;

  const left = Math.max(pad, Math.min(params.viewportW - size - pad, params.fingerX - half));
  let top = params.fingerY - offset - half;
  if (top < pad + 44) {
    // Near top bar: shift below finger so magnifier stays fully readable
    top = Math.min(params.viewportH - size - pad - 68, params.fingerY + 42);
  }
  top = Math.max(pad, top);

  return { left, top };
}
