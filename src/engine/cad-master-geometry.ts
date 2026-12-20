/**
 * CAD Master — Pure TypeScript Unified Railway & Highway Geometry Core
 * Zero DOM / React / Android / Windows API dependencies.
 * Suitable for Desktop, Android/Tablet, LandXML/CSV engines, and CI unit tests.
 */

export type CorridorMode = 'railway' | 'highway';
export type LengthUnit = 'm' | 'mm';
export type AngleUnit = 'deg' | 'rad' | 'gon';

export interface GeoPoint2D {
  x: number; // Easting (m)
  y: number; // Northing (m)
}

export interface GeoPoint3D extends GeoPoint2D {
  z: number; // Elevation (m)
}

export interface StationEquation {
  rawStation: number;
  displayStation: number;
  backEquation?: boolean;
}

export interface RailwayStandards {
  gaugeMm: number; // e.g., 1676 (Broad), 1435 (Standard), 1000 (Meter)
  designSpeedKmh: number;
  maxCantMm: number; // Applied cant (Ca) limit
  maxCantDeficiencyMm: number; // Cd limit
  maxCantExcessMm?: number;
  maxGradientPercent: number;
  minVerticalCurveRadiusM?: number;
  cantGradientFactor?: number; // e.g. 0.72 mm/m => 1/0.72 m per mm
}

export interface HighwayStandards {
  designSpeedKmh: number;
  maxSuperelevationPct: number; // e (e.g., 6, 8, 10)
  maxSideFrictionF: number; // f
  runoffLengthMethod: 'table' | 'formula';
  maxGradePercent: number;
  laneWidthM?: number;
  relativeSlopeRatio?: number; // e.g., 1 / 200 = 0.005
}

export interface TransitionSpiral {
  entryLengthM: number;
  exitLengthM: number;
  spiralType: 'clothoid';
}

export interface HorizontalPI {
  id: string;
  station: number; // Chainage in meters
  point: GeoPoint2D;
  radiusM: number; // 0 = tangent / no curve
  direction?: 'LEFT' | 'RIGHT';
  spiral?: TransitionSpiral;
  // Computed outputs (cached for viewport & reports)
  deflectionAngleDeg?: number;
  tangentLengthM?: number;
  curveLengthM?: number;
  externalDistanceM?: number;
  midOrdinateM?: number;
  spiralParameterA?: number;
  spiralShiftP?: number;
  pcStation?: number;
  ptStation?: number;
  tsStation?: number;
  stStation?: number;
}

export interface HorizontalAlignment {
  id: string;
  name: string;
  mode: CorridorMode;
  crsCode?: string; // e.g., "EPSG:32646"
  startStation: number;
  startPoint: GeoPoint2D;
  initialAzimuthDeg: number;
  pis: HorizontalPI[];
  equations?: StationEquation[];
}

export interface VerticalPVI {
  id: string;
  station: number;
  elevationM: number;
  curveType: 'NONE' | 'PARABOLIC_SYMMETRIC' | 'CIRCULAR';
  curveLengthM: number; // L for parabolic; 0 for PVI break
  // Computed outputs
  gradeInPct?: number;
  gradeOutPct?: number;
  algebraicDiffPct?: number; // A = |g2 - g1|
  kValueMPerPct?: number; // K = L / A
  bvcStation?: number;
  evcStation?: number;
  highOrLowStation?: number;
  highOrLowElevationM?: number;
}

export interface VerticalProfile {
  id: string;
  alignmentId: string;
  name: string;
  kind: 'EXISTING_GROUND' | 'DESIGN_PROFILE' | 'SUPERIMPOSED';
  pvis: VerticalPVI[];
}

export interface CantOrSuperelevationRecord {
  id: string;
  alignmentId: string;
  mode: CorridorMode;
  startStation: number;
  endStation: number;
  // Highway fields
  superelevationPct?: number; // e
  sideFrictionUsed?: number; // f
  runoffStartStation?: number;
  runoffEndStation?: number;
  runoutStartStation?: number;
  runoutEndStation?: number;
  // Railway fields
  appliedCantMm?: number; // Ca
  equilibriumCantMm?: number; // Ce
  cantDeficiencyMm?: number; // Cd = Ce - Ca
  cantExcessMm?: number; // Cx = Ca - Ce
  rampStartStation?: number;
  rampEndStation?: number;
  requiredRampLengthM?: number;
  compliant?: boolean;
  notes?: string;
}

export interface CorridorProjectModel {
  schemaVersion: '1.0';
  mode: CorridorMode;
  units: { length: LengthUnit; angle: AngleUnit };
  standards: {
    railway?: RailwayStandards;
    highway?: HighwayStandards;
  };
  alignments: HorizontalAlignment[];
  profiles: VerticalProfile[];
  cantAndSuperelevation: CantOrSuperelevationRecord[];
}

export interface CorridorValidationIssue {
  id: string;
  code:
    | 'CURVE_OVERLAP'
    | 'PVI_SPACING_OVERLAP'
    | 'CANT_DEFICIENCY_EXCEEDED'
    | 'CANT_MAX_EXCEEDED'
    | 'CANT_EXCESS_EXCEEDED'
    | 'SUPERELEVATION_EXCEEDED'
    | 'GRADE_EXCEEDED'
    | 'SHORT_SPIRAL';
  severity: 'warning' | 'info'; // Warning vs Hard Block (never blocks drafting)
  category: string;
  message: string;
  station?: number;
}

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
// Physically exact metric gravity conversion factor: g * (3.6)^2 = 9.80665 * 12.96 = 127.094
const METRIC_CENTRIFUGAL_FACTOR = 127;

/**
 * Formats a raw station considering optional station equations.
 */
export function resolveDisplayStation(rawStation: number, equations?: StationEquation[]): number {
  if (!equations || equations.length === 0) return rawStation;
  const sorted = [...equations].sort((a, b) => a.rawStation - b.rawStation);
  let display = rawStation;
  for (const eq of sorted) {
    if (rawStation >= eq.rawStation) {
      display = eq.displayStation + (rawStation - eq.rawStation);
    }
  }
  return display;
}

/**
 * Computes deflection angles, tangent lengths (with clothoid spiral shift adjustment),
 * curve lengths, external distances, mid-ordinates, PC/PT/TS/ST stations, and overlap warnings.
 */
export function computeAlignment(alignment: HorizontalAlignment): {
  alignment: HorizontalAlignment;
  totalLengthM: number;
  issues: CorridorValidationIssue[];
} {
  const issues: CorridorValidationIssue[] = [];
  const rawPis = alignment.pis;
  if (rawPis.length === 0) {
    return { alignment: { ...alignment, pis: [] }, totalLengthM: 0, issues };
  }

  const pts: GeoPoint2D[] = [alignment.startPoint, ...rawPis.map((p) => p.point)];
  const bearingsDeg: number[] = [];
  const segLengths: number[] = [];

  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i].x - pts[i - 1].x;
    const dy = pts[i].y - pts[i - 1].y;
    segLengths.push(Math.hypot(dx, dy));
    bearingsDeg.push(((Math.atan2(dx, dy) * RAD2DEG) + 360) % 360);
  }

  let runStation = alignment.startStation;
  const computedPis: HorizontalPI[] = rawPis.map((pi, idx) => {
    const lenIn = segLengths[idx] || 0;
    runStation += lenIn;
    const baseStation = Number.isFinite(pi.station) && pi.station > 0 ? pi.station : runStation;

    const azIn = bearingsDeg[idx] ?? alignment.initialAzimuthDeg;
    const azOut = bearingsDeg[idx + 1];
    if (azOut === undefined || pi.radiusM <= 0) {
      return {
        ...pi,
        station: baseStation,
        deflectionAngleDeg: 0,
        tangentLengthM: 0,
        curveLengthM: 0,
        externalDistanceM: 0,
        midOrdinateM: 0,
        pcStation: baseStation,
        ptStation: baseStation,
        tsStation: baseStation,
        stStation: baseStation,
      };
    }

    let deltaDeg = azOut - azIn;
    if (deltaDeg > 180) deltaDeg -= 360;
    if (deltaDeg < -180) deltaDeg += 360;
    const direction: 'LEFT' | 'RIGHT' = deltaDeg >= 0 ? 'RIGHT' : 'LEFT';
    const absDeltaDeg = Math.abs(deltaDeg);
    const absDeltaRad = absDeltaDeg * DEG2RAD;
    const R = Math.max(0.5, pi.radiusM);

    const lsIn = Math.max(0, pi.spiral?.entryLengthM || 0);
    const lsOut = Math.max(0, pi.spiral?.exitLengthM || 0);
    const lsAvg = (lsIn + lsOut) * 0.5;

    // Clothoid spiral parameter A = sqrt(Ls * R) & shift p ≈ Ls^2 / (24 * R)
    const spiralParameterA = lsAvg > 0 ? Math.sqrt(lsAvg * R) : 0;
    const spiralShiftP = lsAvg > 0 ? (lsAvg * lsAvg) / (24 * R) : 0;
    const spiralThrowK = lsAvg > 0 ? lsAvg * 0.5 - Math.pow(lsAvg, 3) / (240 * R * R) : 0;

    const tangentLengthM = (R + spiralShiftP) * Math.tan(absDeltaRad * 0.5) + spiralThrowK;
    const curveLengthM = R * absDeltaRad;
    const externalDistanceM = (R + spiralShiftP) * (1 / Math.max(0.01, Math.cos(absDeltaRad * 0.5)) - 1) + spiralShiftP;
    const midOrdinateM = R * (1 - Math.cos(absDeltaRad * 0.5));

    const pcStation = baseStation - tangentLengthM + (lsIn > 0 ? lsIn * 0.5 : 0);
    const ptStation = pcStation + curveLengthM;
    const tsStation = baseStation - tangentLengthM;
    const stStation = ptStation + lsOut;

    return {
      ...pi,
      station: baseStation,
      direction: pi.direction || direction,
      deflectionAngleDeg: absDeltaDeg,
      tangentLengthM,
      curveLengthM,
      externalDistanceM,
      midOrdinateM,
      spiralParameterA: spiralParameterA || undefined,
      spiralShiftP: spiralShiftP || undefined,
      pcStation,
      ptStation,
      tsStation,
      stStation,
    };
  });

  // Validation Rule 1: Overlap Check between consecutive horizontal curves (incl. spirals)
  for (let i = 0; i < computedPis.length - 1; i++) {
    const a = computedPis[i];
    const b = computedPis[i + 1];
    if (a.radiusM <= 0 || b.radiusM <= 0) continue;
    const exitEnd = (a.ptStation ?? a.station) + (a.spiral?.exitLengthM ?? 0);
    const entryStart = (b.pcStation ?? b.station) - (b.spiral?.entryLengthM ?? 0);
    if (exitEnd > entryStart) {
      issues.push({
        id: `ovlp_${a.id}_${b.id}`,
        code: 'CURVE_OVERLAP',
        severity: 'warning',
        category: 'Alignment Overlap',
        station: entryStart,
        message: `Horizontal curve ${a.id} exit (Sta ${exitEnd.toFixed(1)}) overlaps curve ${b.id} entry (Sta ${entryStart.toFixed(1)}).`,
      });
    }
  }

  const totalLengthM = segLengths.reduce((s, v) => s + v, 0);
  return {
    alignment: { ...alignment, pis: computedPis },
    totalLengthM,
    issues,
  };
}

/**
 * Computes PVI grades (g1, g2), algebraic difference A, K-value, BVC/EVC,
 * crest/sag high or low point, and PVI spacing overlap warnings.
 */
export function computeProfile(
  profile: VerticalProfile,
  maxGradePct?: number
): { profile: VerticalProfile; issues: CorridorValidationIssue[] } {
  const issues: CorridorValidationIssue[] = [];
  const sorted = [...profile.pvis].sort((a, b) => a.station - b.station);
  const out: VerticalPVI[] = sorted.map((pvi, i) => {
    const prev = i > 0 ? sorted[i - 1] : null;
    const next = i < sorted.length - 1 ? sorted[i + 1] : null;
    const gradeInPct =
      prev && Math.abs(pvi.station - prev.station) > 1e-6
        ? ((pvi.elevationM - prev.elevationM) / (pvi.station - prev.station)) * 100
        : 0;
    const gradeOutPct =
      next && Math.abs(next.station - pvi.station) > 1e-6
        ? ((next.elevationM - pvi.elevationM) / (next.station - pvi.station)) * 100
        : gradeInPct;
    const algebraicDiffPct = Math.abs(gradeOutPct - gradeInPct);
    const L = pvi.curveType === 'NONE' ? 0 : Math.max(0, pvi.curveLengthM || 0);
    const kValueMPerPct = L > 0 && algebraicDiffPct > 1e-6 ? L / algebraicDiffPct : undefined;
    const bvcStation = L > 0 ? pvi.station - L * 0.5 : pvi.station;
    const evcStation = L > 0 ? pvi.station + L * 0.5 : pvi.station;

    let highOrLowStation: number | undefined;
    let highOrLowElevationM: number | undefined;
    if (L > 0 && algebraicDiffPct > 1e-6) {
      const g1 = gradeInPct / 100;
      const g2 = gradeOutPct / 100;
      const xExt = (-g1 * L) / (g2 - g1);
      if (xExt > 0 && xExt < L) {
        const bvcElev = pvi.elevationM - g1 * (L * 0.5);
        highOrLowStation = bvcStation + xExt;
        highOrLowElevationM = bvcElev + g1 * xExt + ((g2 - g1) / (2 * L)) * xExt * xExt;
      }
    }

    if (maxGradePct !== undefined && Math.abs(gradeOutPct) > maxGradePct + 1e-4) {
      issues.push({
        id: `grd_${pvi.id}`,
        code: 'GRADE_EXCEEDED',
        severity: 'warning',
        category: 'Vertical Grade',
        station: pvi.station,
        message: `Grade ${gradeOutPct.toFixed(2)}% after PVI ${pvi.id} exceeds limit (${maxGradePct.toFixed(2)}%).`,
      });
    }

    return {
      ...pvi,
      gradeInPct,
      gradeOutPct,
      algebraicDiffPct,
      kValueMPerPct,
      bvcStation,
      evcStation,
      highOrLowStation,
      highOrLowElevationM,
    };
  });

  // Validation Rule 2: PVI Spacing Check (BVC / EVC overlap)
  for (let i = 0; i < out.length - 1; i++) {
    const a = out[i];
    const b = out[i + 1];
    const aEnd = a.evcStation ?? a.station;
    const bStart = b.bvcStation ?? b.station;
    if (aEnd > bStart + 1e-6) {
      issues.push({
        id: `pvi_ovlp_${a.id}_${b.id}`,
        code: 'PVI_SPACING_OVERLAP',
        severity: 'warning',
        category: 'PVI Spacing',
        station: bStart,
        message: `Vertical curve EVC of ${a.id} (Sta ${aEnd.toFixed(1)}) overlaps BVC of ${b.id} (Sta ${bStart.toFixed(1)}).`,
      });
    }
  }

  return { profile: { ...profile, pvis: out }, issues };
}

/**
 * Pure elevation evaluation at any station using tangent interpolation or symmetric parabolic curve.
 */
export function evalProfileAtStation(profile: VerticalProfile, station: number): number {
  const pvis = [...profile.pvis].sort((a, b) => a.station - b.station);
  if (pvis.length === 0) return 0;
  if (pvis.length === 1 || station <= pvis[0].station) return pvis[0].elevationM;
  if (station >= pvis[pvis.length - 1].station) return pvis[pvis.length - 1].elevationM;

  for (let i = 1; i < pvis.length - 1; i++) {
    const pvi = pvis[i];
    const L = pvi.curveType === 'NONE' ? 0 : Math.max(0, pvi.curveLengthM || 0);
    if (L <= 0) continue;
    const bvc = pvi.station - L * 0.5;
    const evc = pvi.station + L * 0.5;
    if (station >= bvc && station <= evc) {
      const prev = pvis[i - 1];
      const next = pvis[i + 1];
      const g1 = (pvi.elevationM - prev.elevationM) / Math.max(1e-6, pvi.station - prev.station);
      const g2 = (next.elevationM - pvi.elevationM) / Math.max(1e-6, next.station - pvi.station);
      const bvcElev = pvi.elevationM - g1 * (L * 0.5);
      const x = station - bvc;
      return bvcElev + g1 * x + ((g2 - g1) / (2 * L)) * x * x;
    }
  }

  for (let i = 0; i < pvis.length - 1; i++) {
    const a = pvis[i];
    const b = pvis[i + 1];
    if (station >= a.station && station <= b.station) {
      const t = (station - a.station) / Math.max(1e-6, b.station - a.station);
      return a.elevationM + (b.elevationM - a.elevationM) * t;
    }
  }
  return pvis[0].elevationM;
}

/**
 * Computes Railway Cant (Ca, Ce, Cd, Cx, ramp length) OR Highway Superelevation (e, f, runoff/runout)
 * for every curved PI along an alignment.
 */
export function computeCantOrSuperelevation(
  alignment: HorizontalAlignment,
  standards: { railway?: RailwayStandards; highway?: HighwayStandards }
): CantOrSuperelevationRecord[] {
  const { alignment: computed } = computeAlignment(alignment);
  const records: CantOrSuperelevationRecord[] = [];

  for (const pi of computed.pis) {
    if (pi.radiusM <= 0) continue;
    const R = pi.radiusM;
    const startSta = pi.tsStation ?? pi.pcStation ?? pi.station;
    const endSta = pi.stStation ?? pi.ptStation ?? pi.station;

    if (alignment.mode === 'railway' && standards.railway) {
      const std = standards.railway;
      const V = std.designSpeedKmh;
      const G = std.gaugeMm;
      const eqCantMm = (G * V * V) / (METRIC_CENTRIFUGAL_FACTOR * R);
      const appliedCantMm = Math.min(std.maxCantMm, Math.round(eqCantMm * 0.65));
      const cantDeficiencyMm = Math.max(0, eqCantMm - appliedCantMm);
      const cantExcessMm = Math.max(0, appliedCantMm - eqCantMm);
      const gradFactor = std.cantGradientFactor ?? 0.72;
      const requiredRampLengthM = Math.max(appliedCantMm * gradFactor, 0.027 * appliedCantMm * V * 0.1);
      const entryLs = pi.spiral?.entryLengthM ?? 0;
      const compliant =
        appliedCantMm <= std.maxCantMm &&
        cantDeficiencyMm <= std.maxCantDeficiencyMm &&
        (std.maxCantExcessMm === undefined || cantExcessMm <= std.maxCantExcessMm);

      records.push({
        id: `cant_${pi.id}`,
        alignmentId: alignment.id,
        mode: 'railway',
        startStation: startSta,
        endStation: endSta,
        appliedCantMm,
        equilibriumCantMm: eqCantMm,
        cantDeficiencyMm,
        cantExcessMm,
        rampStartStation: startSta,
        rampEndStation: startSta + (entryLs > 0 ? entryLs : requiredRampLengthM),
        requiredRampLengthM,
        compliant,
        notes: entryLs > 0 && entryLs < requiredRampLengthM
          ? `Entry spiral (${entryLs}m) shorter than recommended ramp (${requiredRampLengthM.toFixed(1)}m)`
          : undefined,
      });
    } else if (alignment.mode === 'highway' && standards.highway) {
      const std = standards.highway;
      const V = std.designSpeedKmh;
      const ePlusF = (V * V) / (METRIC_CENTRIFUGAL_FACTOR * R);
      const ePlusFPct = ePlusF * 100;
      const maxF = std.maxSideFrictionF * 100;
      const requiredEPct = Math.max(2, ePlusFPct - maxF);
      const appliedEPct = Math.min(std.maxSuperelevationPct, requiredEPct);
      const fUsed = Math.max(0, ePlusF - appliedEPct / 100);
      const laneW = std.laneWidthM ?? 3.5;
      const relSlope = std.relativeSlopeRatio ?? 0.005;
      const runoffLen = (laneW * (appliedEPct / 100)) / Math.max(0.001, relSlope);
      const runoutLen = runoffLen * (2 / Math.max(2, appliedEPct));
      const compliant =
        requiredEPct <= std.maxSuperelevationPct && fUsed <= std.maxSideFrictionF + 1e-4;

      records.push({
        id: `sup_${pi.id}`,
        alignmentId: alignment.id,
        mode: 'highway',
        startStation: startSta,
        endStation: endSta,
        superelevationPct: appliedEPct,
        sideFrictionUsed: fUsed,
        runoffStartStation: startSta - runoffLen * 0.67,
        runoffEndStation: startSta + runoffLen * 0.33,
        runoutStartStation: startSta - runoffLen * 0.67 - runoutLen,
        runoutEndStation: startSta - runoffLen * 0.67,
        compliant,
      });
    }
  }
  return records;
}

/**
 * Validation Rule 3: Validates a Cant / Superelevation record without blocking drafting.
 */
export function validateCant(
  record: CantOrSuperelevationRecord,
  standards: { railway?: RailwayStandards; highway?: HighwayStandards }
): CorridorValidationIssue[] {
  const issues: CorridorValidationIssue[] = [];
  if (record.mode === 'railway' && standards.railway) {
    const std = standards.railway;
    if ((record.appliedCantMm ?? 0) > std.maxCantMm) {
      issues.push({
        id: `${record.id}_ca`,
        code: 'CANT_MAX_EXCEEDED',
        severity: 'warning',
        category: 'Railway Cant',
        station: record.startStation,
        message: `Applied cant (${record.appliedCantMm?.toFixed(0)}mm) exceeds limit (${std.maxCantMm}mm).`,
      });
    }
    if ((record.cantDeficiencyMm ?? 0) > std.maxCantDeficiencyMm) {
      issues.push({
        id: `${record.id}_cd`,
        code: 'CANT_DEFICIENCY_EXCEEDED',
        severity: 'warning',
        category: 'Cant Deficiency',
        station: record.startStation,
        message: `Cant deficiency (${record.cantDeficiencyMm?.toFixed(0)}mm) exceeds limit (${std.maxCantDeficiencyMm}mm).`,
      });
    }
    if (std.maxCantExcessMm !== undefined && (record.cantExcessMm ?? 0) > std.maxCantExcessMm) {
      issues.push({
        id: `${record.id}_cx`,
        code: 'CANT_EXCESS_EXCEEDED',
        severity: 'warning',
        category: 'Cant Excess',
        station: record.startStation,
        message: `Cant excess (${record.cantExcessMm?.toFixed(0)}mm) exceeds limit (${std.maxCantExcessMm}mm).`,
      });
    }
  }
  if (record.mode === 'highway' && standards.highway) {
    const std = standards.highway;
    if ((record.superelevationPct ?? 0) > std.maxSuperelevationPct + 1e-4) {
      issues.push({
        id: `${record.id}_e`,
        code: 'SUPERELEVATION_EXCEEDED',
        severity: 'warning',
        category: 'Superelevation',
        station: record.startStation,
        message: `Superelevation (${record.superelevationPct?.toFixed(1)}%) exceeds e_max (${std.maxSuperelevationPct}%).`,
      });
    }
  }
  return issues;
}

/**
 * Validates an entire CorridorProjectModel and returns all non-blocking Panorama warnings.
 */
export function validateCorridorProjectModel(model: CorridorProjectModel): CorridorValidationIssue[] {
  const issues: CorridorValidationIssue[] = [];
  for (const al of model.alignments) {
    issues.push(...computeAlignment(al).issues);
  }
  const maxGrade =
    model.mode === 'railway'
      ? model.standards.railway?.maxGradientPercent
      : model.standards.highway?.maxGradePercent;
  for (const pr of model.profiles) {
    issues.push(...computeProfile(pr, maxGrade).issues);
  }
  for (const rec of model.cantAndSuperelevation) {
    issues.push(...validateCant(rec, model.standards));
  }
  return issues;
}
