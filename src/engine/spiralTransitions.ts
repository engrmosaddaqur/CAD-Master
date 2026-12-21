import type { Point2D, PolylineEntity } from './types';

export interface ClothoidSpiralParams {
  radiusM: number;
  spiralLengthM: number;
  designSpeedKmh: number;
  appliedCantMm: number;
  turnDirection: 'left' | 'right';
  samples?: number;
}

export interface ClothoidSpiralResult {
  points: Point2D[];
  spiralAngleRad: number;
  spiralAngleDeg: number;
  shiftM: number;
  throwM: number;
  maxCurvature: number;
  cantRampMmPerM: number;
  cantRateMmPerSec: number;
  safeCantRamp: boolean;
}

/**
 * Computes exact Euler / Clothoid spiral coordinates using Fresnel power-series expansion.
 */
export function computeClothoidPoint(s: number, radiusM: number, spiralLengthM: number): Point2D {
  const RL = radiusM * spiralLengthM;
  const s2 = s * s;
  const tau = s2 / (2 * RL);
  const t2 = tau * tau;

  const x = s * (1 - t2 / 10 + (t2 * t2) / 216 - (t2 * t2 * t2) / 9360);
  const y = s * (tau / 3 - (tau * t2) / 42 + (tau * t2 * t2) / 1320 - (tau * t2 * t2 * t2) / 75600);
  return { x, y };
}

/**
 * Generates a Clothoid spiral transition curve and checks highway/railway cant ramp limits.
 */
export function generateClothoidSpiral(params: ClothoidSpiralParams): ClothoidSpiralResult {
  const R = Math.max(10, Math.abs(params.radiusM));
  const L = Math.max(5, Math.abs(params.spiralLengthM));
  const n = Math.max(16, Math.min(240, params.samples ?? 48));
  const dir = params.turnDirection === 'right' ? -1 : 1;

  const points: Point2D[] = [];
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * L;
    const p = computeClothoidPoint(s, R, L);
    points.push({ x: p.x, y: p.y * dir });
  }

  const end = computeClothoidPoint(L, R, L);
  const theta = L / (2 * R);
  const shiftM = (L * L) / (24 * R);
  const throwM = end.x - R * Math.sin(theta);

  const speedMs = Math.max(1, params.designSpeedKmh / 3.6);
  const cantRampMmPerM = params.appliedCantMm / L;
  const cantRateMmPerSec = cantRampMmPerM * speedMs;
  const safeCantRamp = cantRampMmPerM <= 1.5 && cantRateMmPerSec <= 55;

  return {
    points,
    spiralAngleRad: theta,
    spiralAngleDeg: (theta * 180) / Math.PI,
    shiftM,
    throwM,
    maxCurvature: 1 / R,
    cantRampMmPerM,
    cantRateMmPerSec,
    safeCantRamp,
  };
}

/**
 * Generates a complete Tangent-Spiral-Curve-Spiral-Tangent (TS-SC-CS-ST) alignment polyline.
 */
export function buildTsScCsStEntity(
  params: ClothoidSpiralParams & {
    tangentLeadM?: number;
    arcLengthM?: number;
    origin?: Point2D;
    layerId?: string;
    id?: string;
  }
): { entity: PolylineEntity; summary: ClothoidSpiralResult } {
  const R = Math.max(10, Math.abs(params.radiusM));
  const L = Math.max(5, Math.abs(params.spiralLengthM));
  const lead = Math.max(0, params.tangentLeadM ?? 40);
  const arcLen = Math.max(10, params.arcLengthM ?? 60);
  const ox = params.origin?.x ?? 0;
  const oy = params.origin?.y ?? 0;
  const dir = params.turnDirection === 'right' ? -1 : 1;

  const summary = generateClothoidSpiral(params);
  const pts: Point2D[] = [];

  if (lead > 0) pts.push({ x: ox, y: oy });
  const tsX = ox + lead;
  const tsY = oy;

  for (const sp of summary.points) {
    pts.push({ x: tsX + sp.x, y: tsY + sp.y });
  }

  // Circular arc from SC
  const sc = pts[pts.length - 1];
  const thetaS = summary.spiralAngleRad * dir;
  const centerX = sc.x - R * Math.sin(thetaS) * dir;
  const centerY = sc.y + R * Math.cos(thetaS) * dir;
  const deltaC = (arcLen / R) * dir;
  const arcSteps = 24;
  for (let i = 1; i <= arcSteps; i++) {
    const a = thetaS + (i / arcSteps) * deltaC;
    pts.push({
      x: centerX + R * Math.sin(a) * dir,
      y: centerY - R * Math.cos(a) * dir,
    });
  }

  // Exit spiral CS -> ST rotated to exit tangent heading
  const exitHeading = thetaS + deltaC;
  const cosH = Math.cos(exitHeading);
  const sinH = Math.sin(exitHeading);
  const cs = pts[pts.length - 1];
  const endLocal = computeClothoidPoint(L, R, L);
  const mirrored = [...summary.points].reverse();
  for (let i = 1; i < mirrored.length; i++) {
    const dx = endLocal.x - mirrored[i].x;
    const dy = (endLocal.y * dir - mirrored[i].y);
    pts.push({
      x: cs.x + dx * cosH - dy * sinH,
      y: cs.y + dx * sinH + dy * cosH,
    });
  }

  const entity: PolylineEntity = {
    id: params.id || `spiral_${Date.now().toString(36)}`,
    type: 'polyline',
    layerId: params.layerId || '0',
    color: '#14b8a6',
    linetype: 'Continuous',
    lineweight: 0.35,
    transparency: 0,
    points: pts,
    closed: false,
  };

  return { entity, summary };
}
