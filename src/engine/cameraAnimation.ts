import type { Cad3DViewPreset, NamedView, Point2D, ViewportCamera } from './types';

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export function clamp01(t: number): number {
  if (!Number.isFinite(t)) return 0;
  return t <= 0 ? 0 : t >= 1 ? 1 : t;
}

export function easeOutCubic(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function computeCameraWorldCenter(
  cam: ViewportCamera,
  viewWidth = 1024,
  viewHeight = 680
): Point2D {
  const z = Math.max(1e-9, cam.zoom);
  return {
    x: (viewWidth / 2 - cam.panX) / z,
    y: (cam.panY - viewHeight / 2) / z,
  };
}

export function buildCameraFromWorldCenter(
  center: Point2D,
  zoom: number,
  viewWidth = 1024,
  viewHeight = 680
): ViewportCamera {
  const z = Math.max(1e-9, zoom);
  return {
    zoom: z,
    panX: viewWidth / 2 - center.x * z,
    panY: viewHeight / 2 + center.y * z,
  };
}

/**
 * Interpolates 2D CAD camera in log-zoom + linear world-center space so simultaneous
 * pan & zoom keeps the target point moving along a straight line instead of curving.
 */
export function interpolateCamera2D(
  from: ViewportCamera,
  to: ViewportCamera,
  rawT: number,
  viewWidth = 1024,
  viewHeight = 680,
  easing: (t: number) => number = easeOutCubic
): ViewportCamera {
  const u = clamp01(rawT);
  if (u <= 0) return { ...from };
  if (u >= 1) return { ...to };

  const p = easing(u);
  const z1 = Math.max(1e-9, from.zoom);
  const z2 = Math.max(1e-9, to.zoom);
  const zoom = z1 * Math.pow(z2 / z1, p);

  const c1 = computeCameraWorldCenter(from, viewWidth, viewHeight);
  const c2 = computeCameraWorldCenter(to, viewWidth, viewHeight);
  const cx = c1.x + (c2.x - c1.x) * p;
  const cy = c1.y + (c2.y - c1.y) * p;

  return buildCameraFromWorldCenter({ x: cx, y: cy }, zoom, viewWidth, viewHeight);
}

export function shouldSkipCameraAnimation(
  from: ViewportCamera,
  to: ViewportCamera,
  reducedMotion: boolean
): boolean {
  if (reducedMotion) return true;
  if (!Number.isFinite(from.zoom) || !Number.isFinite(to.zoom) || from.zoom <= 0 || to.zoom <= 0) {
    return true;
  }
  const zoomRatio = Math.abs(to.zoom - from.zoom) / Math.max(1e-9, from.zoom);
  const panDelta = Math.hypot(to.panX - from.panX, to.panY - from.panY);
  return zoomRatio < 0.002 && panDelta < 0.75;
}

export function interpolateAngleDeg(
  fromDeg: number,
  toDeg: number,
  rawT: number,
  easing: (t: number) => number = easeOutCubic
): number {
  const p = easing(clamp01(rawT));
  const delta = (((toDeg - fromDeg) % 360) + 540) % 360 - 180;
  return (((fromDeg + delta * p) % 360) + 360) % 360;
}

/**
 * Interpolates a 3D camera offset vector along a spherical arc (slerp + radius lerp)
 * so opposing views (e.g. Front -> Back or +90deg azimuth) orbit cleanly around the model
 * rather than cutting through the origin.
 */
export function interpolateSphericalOffset3D(
  fromOffset: Vec3Like,
  toOffset: Vec3Like,
  rawT: number,
  easing: (t: number) => number = easeOutCubic
): Vec3Like {
  const u = clamp01(rawT);
  if (u <= 0) return { ...fromOffset };
  if (u >= 1) return { ...toOffset };

  const p = easing(u);
  const lenA = Math.hypot(fromOffset.x, fromOffset.y, fromOffset.z);
  const lenB = Math.hypot(toOffset.x, toOffset.y, toOffset.z);
  if (lenA < 1e-6 || lenB < 1e-6) {
    return {
      x: fromOffset.x + (toOffset.x - fromOffset.x) * p,
      y: fromOffset.y + (toOffset.y - fromOffset.y) * p,
      z: fromOffset.z + (toOffset.z - fromOffset.z) * p,
    };
  }

  const ax = fromOffset.x / lenA;
  const ay = fromOffset.y / lenA;
  const az = fromOffset.z / lenA;
  const bx = toOffset.x / lenB;
  const by = toOffset.y / lenB;
  const bz = toOffset.z / lenB;

  const dot = Math.max(-1, Math.min(1, ax * bx + ay * by + az * bz));
  const radius = lenA + (lenB - lenA) * p;

  // Near-antipodal (e.g. Front -> Back = 180deg): swing sideways in XZ/YZ around world-up
  if (dot < -0.9995) {
    let perpX = -az;
    let perpY = 0;
    let perpZ = ax;
    const pLen = Math.hypot(perpX, perpY, perpZ);
    if (pLen < 1e-4) {
      perpX = 1;
      perpY = 0;
      perpZ = 0;
    } else {
      perpX /= pLen;
      perpZ /= pLen;
    }
    const theta = Math.PI * p;
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    return {
      x: (ax * c + perpX * s) * radius,
      y: (ay * c + perpY * s) * radius,
      z: (az * c + perpZ * s) * radius,
    };
  }

  // Near-collinear: simple normalized lerp
  if (dot > 0.9995) {
    const lx = ax + (bx - ax) * p;
    const ly = ay + (by - ay) * p;
    const lz = az + (bz - az) * p;
    const lLen = Math.max(1e-9, Math.hypot(lx, ly, lz));
    return {
      x: (lx / lLen) * radius,
      y: (ly / lLen) * radius,
      z: (lz / lLen) * radius,
    };
  }

  const omega = Math.acos(dot);
  const sinOmega = Math.sin(omega);
  const wA = Math.sin((1 - p) * omega) / sinOmega;
  const wB = Math.sin(p * omega) / sinOmega;
  return {
    x: (ax * wA + bx * wB) * radius,
    y: (ay * wA + by * wB) * radius,
    z: (az * wA + bz * wB) * radius,
  };
}

export const ANIPATH_3D_TOUR: Cad3DViewPreset[] = ['sw_iso', 'se_iso', 'ne_iso', 'nw_iso'];

export interface AnipathSampleResult {
  camera: ViewportCamera;
  segmentIndex: number;
  segmentProgress: number;
  completed: boolean;
}

export function sampleAnipathNamedViews(
  views: NamedView[],
  elapsedMs: number,
  segmentDurationMs: number,
  viewWidth: number,
  viewHeight: number,
  loop = false
): AnipathSampleResult | null {
  if (views.length === 0) return null;
  if (views.length === 1) {
    return {
      camera: buildCameraFromWorldCenter(views[0].center, views[0].zoom, viewWidth, viewHeight),
      segmentIndex: 0,
      segmentProgress: 1,
      completed: true,
    };
  }

  const segMs = Math.max(150, segmentDurationMs);
  const segmentCount = loop ? views.length : views.length - 1;
  const totalMs = segmentCount * segMs;
  const clampedElapsed = loop ? ((elapsedMs % totalMs) + totalMs) % totalMs : Math.min(elapsedMs, totalMs);
  const completed = !loop && elapsedMs >= totalMs;

  if (completed) {
    const last = views[views.length - 1];
    return {
      camera: buildCameraFromWorldCenter(last.center, last.zoom, viewWidth, viewHeight),
      segmentIndex: segmentCount - 1,
      segmentProgress: 1,
      completed: true,
    };
  }

  const rawIdx = Math.min(segmentCount - 1, Math.floor(clampedElapsed / segMs));
  const segT = (clampedElapsed - rawIdx * segMs) / segMs;
  const fromView = views[rawIdx];
  const toView = views[(rawIdx + 1) % views.length];

  const fromCam = buildCameraFromWorldCenter(fromView.center, fromView.zoom, viewWidth, viewHeight);
  const toCam = buildCameraFromWorldCenter(toView.center, toView.zoom, viewWidth, viewHeight);

  return {
    camera: interpolateCamera2D(fromCam, toCam, segT, viewWidth, viewHeight, easeInOutCubic),
    segmentIndex: rawIdx,
    segmentProgress: segT,
    completed: false,
  };
}
