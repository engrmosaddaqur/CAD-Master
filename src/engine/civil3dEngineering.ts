import { createId } from './math';
import { ensureCivilLayer, generateHorizontalAlignmentGeometry } from './civilRailwayTools';
import { sampleTerrainElevationAt } from './civil3dWorld';
import type {
  CivilAssembly,
  CivilCatchment,
  CivilDesignProfile,
  CivilEventLogEntry,
  CivilFeatureLine,
  CivilIntersection,
  CivilParcel,
  CivilPipeNetwork,
  CivilPipeSegment,
  CivilPipeStructure,
  CivilPond,
  CivilSampleLineGroup,
  CivilViewFrame,
  CogoPointEntry,
  DrawingDocument,
  HorizontalAlignmentData,
  Point2D,
  Solid3DEntity,
} from './types';

// ============================================================================
// 0. EVENT LOG (PANORAMA)
// ============================================================================

export function appendCivilEvent(
  doc: DrawingDocument,
  level: 'info' | 'warning' | 'error',
  category: string,
  message: string
): DrawingDocument {
  const entry: CivilEventLogEntry = {
    id: createId('cevt'),
    timestamp: new Date().toISOString().slice(11, 19),
    level,
    category,
    message,
  };
  const next = [entry, ...(doc.civilEventLog || [])].slice(0, 120);
  return { ...doc, civilEventLog: next };
}

// ============================================================================
// 1. REAL CIVIL OBJECTS: FEATURE LINES, PARCELS, CATCHMENTS, PONDS, INTERSECTIONS
// ============================================================================

export function createSampleFeatureLine(doc: DrawingDocument, name?: string): DrawingDocument {
  const list = doc.civilFeatureLines || [];
  const idx = list.length + 1;
  const pts = doc.cogoPoints || [];
  const baseZ = pts.length ? sampleTerrainElevationAt(pts, 0, 0) : 100;
  const fl: CivilFeatureLine = {
    id: createId('fl'),
    name: name || `FL-Grading-${idx}`,
    site: 'Site 1',
    style: idx % 2 === 0 ? 'ditch' : 'breakline',
    isBreakline: true,
    daylightSlopeRatio: 2.0,
    vertices: [
      { x: -35, y: -15 + idx * 6, z: Number((baseZ + 1.2).toFixed(2)) },
      { x: -8, y: -4 + idx * 5, z: Number((baseZ + 0.6).toFixed(2)) },
      { x: 18, y: 2 + idx * 4, z: Number((baseZ + 0.1).toFixed(2)) },
      { x: 42, y: 12 + idx * 3, z: Number((baseZ - 0.5).toFixed(2)) },
    ],
  };
  return appendCivilEvent(
    { ...doc, civilFeatureLines: [...list, fl] },
    'info',
    'Feature Line',
    `Created "${fl.name}" (${fl.vertices.length} vertices, breakline=${fl.isBreakline ? 'Yes' : 'No'}).`
  );
}

export function computeFeatureLineStats(fl: CivilFeatureLine): {
  length2d: number;
  length3d: number;
  minElev: number;
  maxElev: number;
  avgGradePct: number;
} {
  let len2d = 0;
  let len3d = 0;
  let minE = Infinity;
  let maxE = -Infinity;
  for (let i = 0; i < fl.vertices.length; i++) {
    const v = fl.vertices[i];
    if (v.z < minE) minE = v.z;
    if (v.z > maxE) maxE = v.z;
    if (i > 0) {
      const p = fl.vertices[i - 1];
      const d2 = Math.hypot(v.x - p.x, v.y - p.y);
      const dz = v.z - p.z;
      len2d += d2;
      len3d += Math.hypot(d2, dz);
    }
  }
  const first = fl.vertices[0];
  const last = fl.vertices[fl.vertices.length - 1];
  const avgGradePct = len2d > 1e-6 && first && last ? ((last.z - first.z) / len2d) * 100 : 0;
  return {
    length2d: len2d,
    length3d: len3d,
    minElev: Number.isFinite(minE) ? minE : 0,
    maxElev: Number.isFinite(maxE) ? maxE : 0,
    avgGradePct,
  };
}

export interface ParcelEdgeMetric {
  index: number;
  length: number;
  bearingDeg: number;
  bearingLabel: string;
}

export interface ParcelMetrics {
  areaSqUnits: number;
  perimeter: number;
  centroid: Point2D;
  edges: ParcelEdgeMetric[];
}

function formatBearing(dx: number, dy: number): { deg: number; label: string } {
  const rad = Math.atan2(dx, dy); // North=0, clockwise
  const az = ((rad * 180) / Math.PI + 360) % 360;
  let quad = '';
  let angle = 0;
  if (az <= 90) {
    quad = `N ${az.toFixed(1)}° E`;
    angle = az;
  } else if (az <= 180) {
    angle = 180 - az;
    quad = `S ${angle.toFixed(1)}° E`;
  } else if (az <= 270) {
    angle = az - 180;
    quad = `S ${angle.toFixed(1)}° W`;
  } else {
    angle = 360 - az;
    quad = `N ${angle.toFixed(1)}° W`;
  }
  return { deg: az, label: quad };
}

export function computeParcelMetrics(vertices: Point2D[]): ParcelMetrics {
  if (vertices.length < 3) {
    return { areaSqUnits: 0, perimeter: 0, centroid: { x: 0, y: 0 }, edges: [] };
  }
  let signedArea = 0;
  let cx = 0;
  let cy = 0;
  let perimeter = 0;
  const edges: ParcelEdgeMetric[] = [];
  for (let i = 0; i < vertices.length; i++) {
    const a = vertices[i];
    const b = vertices[(i + 1) % vertices.length];
    const cross = a.x * b.y - b.x * a.y;
    signedArea += cross;
    cx += (a.x + b.x) * cross;
    cy += (a.y + b.y) * cross;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    perimeter += len;
    const brg = formatBearing(dx, dy);
    edges.push({ index: i + 1, length: len, bearingDeg: brg.deg, bearingLabel: brg.label });
  }
  const area = Math.abs(signedArea) * 0.5;
  const denom = 3 * signedArea;
  return {
    areaSqUnits: area,
    perimeter,
    centroid:
      Math.abs(denom) > 1e-6
        ? { x: cx / denom, y: cy / denom }
        : {
            x: vertices.reduce((s, p) => s + p.x, 0) / vertices.length,
            y: vertices.reduce((s, p) => s + p.y, 0) / vertices.length,
          },
    edges,
  };
}

export function createSampleParcel(doc: DrawingDocument, name?: string): DrawingDocument {
  const list = doc.civilParcels || [];
  const idx = list.length + 1;
  const ox = -30 + ((idx - 1) % 3) * 34;
  const oy = -26 + Math.floor((idx - 1) / 3) * 26;
  const parcel: CivilParcel = {
    id: createId('parcel'),
    name: name || `Lot ${idx}`,
    site: 'Site 1',
    lotNumber: `LOT-${String(idx).padStart(2, '0')}`,
    setbackFront: 6,
    setbackSide: 3,
    color: idx % 2 === 0 ? '#22d3ee' : '#a78bfa',
    vertices: [
      { x: ox, y: oy },
      { x: ox + 28, y: oy },
      { x: ox + 30, y: oy + 20 },
      { x: ox, y: oy + 18 },
    ],
  };
  const m = computeParcelMetrics(parcel.vertices);
  return appendCivilEvent(
    { ...doc, civilParcels: [...list, parcel] },
    'info',
    'Parcel',
    `Created "${parcel.name}" (Area ${m.areaSqUnits.toFixed(1)} sq.u, Perimeter ${m.perimeter.toFixed(1)}).`
  );
}

export function computeCatchmentRunoffLps(c: CivilCatchment): number {
  // Rational Method: Q = C * I * A / 360 (m^3/s), multiply by 1000 => L/s where A is hectares
  const areaHa = Math.max(0, c.areaSqUnits) / 10000;
  return (c.runoffCoeff * c.rainfallIntensityMmHr * areaHa * 1000) / 360;
}

export function createSampleCatchment(doc: DrawingDocument): DrawingDocument {
  const list = doc.civilCatchments || [];
  const idx = list.length + 1;
  const c: CivilCatchment = {
    id: createId('catch'),
    name: `Basin C-${idx}`,
    areaSqUnits: 4200 + idx * 850,
    runoffCoeff: 0.62,
    timeOfConcentrationMin: 12,
    rainfallIntensityMmHr: 68,
    outletPoint: { x: 18 + idx * 5, y: -12 },
  };
  return appendCivilEvent(
    { ...doc, civilCatchments: [...list, c] },
    'info',
    'Catchment',
    `Created "${c.name}" (Peak Runoff ${computeCatchmentRunoffLps(c).toFixed(1)} L/s).`
  );
}

export function computePondStorageCurve(pond: CivilPond): Array<{
  elevation: number;
  areaSqUnits: number;
  incrementalVol: number;
  cumulativeVol: number;
}> {
  const sorted = [...pond.stages].sort((a, b) => a.elevation - b.elevation);
  let cum = 0;
  return sorted.map((s, i) => {
    let inc = 0;
    if (i > 0) {
      const p = sorted[i - 1];
      const dh = Math.max(0, s.elevation - p.elevation);
      inc = ((p.areaSqUnits + s.areaSqUnits) * 0.5) * dh;
      cum += inc;
    }
    return { elevation: s.elevation, areaSqUnits: s.areaSqUnits, incrementalVol: inc, cumulativeVol: cum };
  });
}

export function createSamplePond(doc: DrawingDocument): DrawingDocument {
  const list = doc.civilPonds || [];
  const idx = list.length + 1;
  const p: CivilPond = {
    id: createId('pond'),
    name: `Detention Pond P-${idx}`,
    bottomElevation: 96,
    topElevation: 100,
    sideSlopeRatio: 3,
    stages: [
      { elevation: 96, areaSqUnits: 180 },
      { elevation: 97, areaSqUnits: 310 },
      { elevation: 98, areaSqUnits: 470 },
      { elevation: 99, areaSqUnits: 660 },
      { elevation: 100, areaSqUnits: 890 },
    ],
  };
  const curve = computePondStorageCurve(p);
  const totalVol = curve[curve.length - 1]?.cumulativeVol ?? 0;
  return appendCivilEvent(
    { ...doc, civilPonds: [...list, p] },
    'info',
    'Stormwater Pond',
    `Created "${p.name}" (Total Storage ${totalVol.toFixed(0)} cu. units).`
  );
}

export function createSampleIntersection(doc: DrawingDocument): DrawingDocument {
  const list = doc.civilIntersections || [];
  const idx = list.length + 1;
  const inter: CivilIntersection = {
    id: createId('intx'),
    name: `Intersection INT-${idx}`,
    center: { x: (idx - 1) * 35, y: 0 },
    mainRoadWidthM: 12,
    sideRoadWidthM: 9,
    curbReturnRadiusM: 10.5,
    angleDeg: 90,
  };
  return appendCivilEvent(
    { ...doc, civilIntersections: [...list, inter] },
    'info',
    'Intersection',
    `Created "${inter.name}" (Curb Return R=${inter.curbReturnRadiusM}m).`
  );
}

// ============================================================================
// 2. TRUE DELAUNAY TIN, ELEVATION BANDS, SLOPE, WATERSHED & EG/FG VOLUME
// ============================================================================

export interface DelaunayTinMesh {
  vertices: Array<{ x: number; y: number; z: number }>;
  triangles: Array<[number, number, number]>;
  edges: Array<[number, number]>;
  breaklineCount: number;
}

/**
 * Bowyer-Watson 2D Delaunay triangulation over COGO points (+ optional feature-line breaklines).
 */
export function buildDelaunayTin(
  points: CogoPointEntry[],
  breaklines: CivilFeatureLine[] = []
): DelaunayTinMesh {
  const verts: Array<{ x: number; y: number; z: number }> = points.map((p) => ({
    x: p.easting,
    y: p.northing,
    z: p.elevation,
  }));
  let breaklineCount = 0;
  for (const bl of breaklines) {
    if (!bl.isBreakline) continue;
    breaklineCount += 1;
    for (const v of bl.vertices) {
      if (!verts.some((e) => Math.hypot(e.x - v.x, e.y - v.y) < 0.05)) {
        verts.push({ x: v.x, y: v.y, z: v.z });
      }
    }
  }
  if (verts.length < 3) {
    return { vertices: verts, triangles: [], edges: [], breaklineCount };
  }

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const v of verts) {
    if (v.x < minX) minX = v.x;
    if (v.x > maxX) maxX = v.x;
    if (v.y < minY) minY = v.y;
    if (v.y > maxY) maxY = v.y;
  }
  const dx = Math.max(10, maxX - minX);
  const dy = Math.max(10, maxY - minY);
  const dmax = Math.max(dx, dy);
  const midx = (minX + maxX) * 0.5;
  const midy = (minY + maxY) * 0.5;

  const work = [
    ...verts,
    { x: midx - 20 * dmax, y: midy - dmax, z: 0 },
    { x: midx, y: midy + 20 * dmax, z: 0 },
    { x: midx + 20 * dmax, y: midy - dmax, z: 0 },
  ];
  const n = verts.length;

  const inCircumcircle = (p: { x: number; y: number }, tri: [number, number, number]): boolean => {
    const a = work[tri[0]];
    const b = work[tri[1]];
    const c = work[tri[2]];
    const ax = a.x - p.x, ay = a.y - p.y;
    const bx = b.x - p.x, by = b.y - p.y;
    const cx = c.x - p.x, cy = c.y - p.y;
    const orient = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    const det =
      (ax * ax + ay * ay) * (bx * cy - cx * by) -
      (bx * bx + by * by) * (ax * cy - cx * ay) +
      (cx * cx + cy * cy) * (ax * by - bx * ay);
    return orient >= 0 ? det > 1e-9 : det < -1e-9;
  };

  let tris: Array<[number, number, number]> = [[n, n + 1, n + 2]];

  for (let i = 0; i < n; i++) {
    const p = work[i];
    const bad: Array<[number, number, number]> = [];
    for (const t of tris) {
      if (inCircumcircle(p, t)) bad.push(t);
    }
    const edgeCount = new Map<string, [number, number, number]>();
    for (const t of bad) {
      const es: Array<[number, number]> = [
        [t[0], t[1]],
        [t[1], t[2]],
        [t[2], t[0]],
      ];
      for (const [u, v] of es) {
        const key = u < v ? `${u}:${v}` : `${v}:${u}`;
        const prev = edgeCount.get(key);
        if (prev) prev[2] += 1;
        else edgeCount.set(key, [u, v, 1]);
      }
    }
    tris = tris.filter((t) => !bad.includes(t));
    for (const [, [u, v, cnt]] of edgeCount) {
      if (cnt === 1) tris.push([u, v, i]);
    }
  }

  const finalTris = tris.filter((t) => t[0] < n && t[1] < n && t[2] < n);
  const edgeSet = new Set<string>();
  const edges: Array<[number, number]> = [];
  for (const t of finalTris) {
    const es: Array<[number, number]> = [
      [t[0], t[1]],
      [t[1], t[2]],
      [t[2], t[0]],
    ];
    for (const [u, v] of es) {
      const k = u < v ? `${u}:${v}` : `${v}:${u}`;
      if (!edgeSet.has(k)) {
        edgeSet.add(k);
        edges.push([u, v]);
      }
    }
  }
  return { vertices: verts, triangles: finalTris, edges, breaklineCount };
}

export interface ElevationBandSummary {
  index: number;
  minElev: number;
  maxElev: number;
  color: string;
  areaPct: number;
}

const BAND_COLORS = ['#1d4ed8', '#0284c7', '#10b981', '#84cc16', '#f59e0b', '#ef4444'];

export function computeElevationBands(points: CogoPointEntry[], bandCount = 5): ElevationBandSummary[] {
  if (points.length < 3) return [];
  let minZ = Infinity, maxZ = -Infinity;
  for (const p of points) {
    if (p.elevation < minZ) minZ = p.elevation;
    if (p.elevation > maxZ) maxZ = p.elevation;
  }
  const span = Math.max(0.5, maxZ - minZ);
  const k = Math.max(2, Math.min(6, Math.round(bandCount)));
  const counts = new Array<number>(k).fill(0);
  for (const p of points) {
    const b = Math.min(k - 1, Math.floor(((p.elevation - minZ) / span) * k));
    counts[b] += 1;
  }
  return counts.map((cnt, idx) => ({
    index: idx + 1,
    minElev: minZ + (span * idx) / k,
    maxElev: minZ + (span * (idx + 1)) / k,
    color: BAND_COLORS[idx % BAND_COLORS.length],
    areaPct: (cnt / points.length) * 100,
  }));
}

export function computeSlopeAnalysisSummary(
  points: CogoPointEntry[],
  gridDiv = 16
): { minSlopePct: number; maxSlopePct: number; meanSlopePct: number; steepCellsPct: number } | null {
  if (points.length < 3) return null;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of points) {
    if (p.easting < minX) minX = p.easting;
    if (p.easting > maxX) maxX = p.easting;
    if (p.northing < minY) minY = p.northing;
    if (p.northing > maxY) maxY = p.northing;
  }
  const dx = Math.max(1, (maxX - minX) / gridDiv);
  const dy = Math.max(1, (maxY - minY) / gridDiv);
  let minS = Infinity, maxS = 0, sumS = 0, steep = 0, total = 0;
  for (let r = 0; r < gridDiv; r++) {
    const y = minY + (r + 0.5) * dy;
    for (let c = 0; c < gridDiv; c++) {
      const x = minX + (c + 0.5) * dx;
      const gx = (sampleTerrainElevationAt(points, x + dx * 0.5, y) - sampleTerrainElevationAt(points, x - dx * 0.5, y)) / dx;
      const gy = (sampleTerrainElevationAt(points, x, y + dy * 0.5) - sampleTerrainElevationAt(points, x, y - dy * 0.5)) / dy;
      const slopePct = Math.hypot(gx, gy) * 100;
      if (slopePct < minS) minS = slopePct;
      if (slopePct > maxS) maxS = slopePct;
      sumS += slopePct;
      if (slopePct > 10) steep += 1;
      total += 1;
    }
  }
  return {
    minSlopePct: Number.isFinite(minS) ? minS : 0,
    maxSlopePct: maxS,
    meanSlopePct: total > 0 ? sumS / total : 0,
    steepCellsPct: total > 0 ? (steep / total) * 100 : 0,
  };
}

export function computeWatershedFlowPaths(
  points: CogoPointEntry[],
  seedCount = 6,
  maxSteps = 14
): Array<Point2D[]> {
  if (points.length < 3) return [];
  const sorted = [...points].sort((a, b) => b.elevation - a.elevation).slice(0, seedCount);
  const step = 3.5;
  return sorted.map((seed) => {
    const path: Point2D[] = [{ x: seed.easting, y: seed.northing }];
    let cx = seed.easting;
    let cy = seed.northing;
    let curZ = sampleTerrainElevationAt(points, cx, cy);
    for (let s = 0; s < maxSteps; s++) {
      const eps = 1.5;
      const gx = (sampleTerrainElevationAt(points, cx + eps, cy) - sampleTerrainElevationAt(points, cx - eps, cy)) / (2 * eps);
      const gy = (sampleTerrainElevationAt(points, cx, cy + eps) - sampleTerrainElevationAt(points, cx, cy - eps)) / (2 * eps);
      const mag = Math.hypot(gx, gy);
      if (mag < 1e-4) break;
      const nx = cx - (gx / mag) * step;
      const ny = cy - (gy / mag) * step;
      const nz = sampleTerrainElevationAt(points, nx, ny);
      if (nz >= curZ) break;
      cx = nx;
      cy = ny;
      curZ = nz;
      path.push({ x: cx, y: cy });
    }
    return path;
  });
}

export function computeSurfaceComparisonVolume(
  egPoints: CogoPointEntry[],
  proposedOffset = 0,
  datumElev = 100,
  gridDiv = 22
): { cutVolume: number; fillVolume: number; netVolume: number; area: number } | null {
  if (egPoints.length < 3) return null;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of egPoints) {
    if (p.easting < minX) minX = p.easting;
    if (p.easting > maxX) maxX = p.easting;
    if (p.northing < minY) minY = p.northing;
    if (p.northing > maxY) maxY = p.northing;
  }
  const dx = (maxX - minX) / gridDiv;
  const dy = (maxY - minY) / gridDiv;
  const cellArea = Math.max(0.01, dx * dy);
  let cut = 0;
  let fill = 0;
  for (let r = 0; r < gridDiv; r++) {
    const y = minY + (r + 0.5) * dy;
    for (let c = 0; c < gridDiv; c++) {
      const x = minX + (c + 0.5) * dx;
      const eg = sampleTerrainElevationAt(egPoints, x, y);
      const fg = datumElev + proposedOffset;
      const diff = eg - fg;
      if (diff > 0) cut += diff * cellArea;
      else fill += -diff * cellArea;
    }
  }
  return { cutVolume: cut, fillVolume: fill, netVolume: cut - fill, area: (maxX - minX) * (maxY - minY) };
}

// ============================================================================
// 3. CONNECTED PIPE & PRESSURE NETWORKS WITH MANNING HYDRAULICS
// ============================================================================

export interface PipeHydraulicCheck {
  pipeId: string;
  pipeName: string;
  length: number;
  slopePct: number;
  velocityMs: number;
  fullFlowLps: number;
  minCoverM: number;
  warnings: string[];
}

export function validatePipeNetworkHydraulics(network: CivilPipeNetwork): PipeHydraulicCheck[] {
  const byId = new Map<string, CivilPipeStructure>(network.structures.map((s) => [s.id, s]));
  return network.pipes.map((p) => {
    const a = byId.get(p.startStructureId);
    const b = byId.get(p.endStructureId);
    const len = a && b ? Math.hypot(b.x - a.x, b.y - a.y) : 1;
    const drop = p.startInvert - p.endInvert;
    const slopeRatio = len > 0.01 ? drop / len : 0;
    const slopePct = slopeRatio * 100;
    const d = Math.max(0.1, p.diameterM);
    const n = Math.max(0.008, p.roughnessN || 0.013);
    const area = (Math.PI * d * d) / 4;
    const rHyd = d / 4;
    const absSlope = Math.abs(slopeRatio);
    const velocityMs = absSlope > 1e-6 ? (1 / n) * Math.pow(rHyd, 2 / 3) * Math.sqrt(absSlope) : 0;
    const fullFlowLps = velocityMs * area * 1000;
    const coverA = a ? a.rimElevation - (p.startInvert + d) : 0;
    const coverB = b ? b.rimElevation - (p.endInvert + d) : 0;
    const minCoverM = Math.min(coverA, coverB);

    const warnings: string[] = [];
    if (network.networkType === 'gravity') {
      if (slopePct < 0) warnings.push('Reverse slope');
      else if (slopePct < 0.3) warnings.push('Flat slope (<0.3%)');
      if (velocityMs > 0 && velocityMs < 0.6) warnings.push('Low velocity (<0.6 m/s)');
      if (velocityMs > 4.5) warnings.push('High velocity (>4.5 m/s)');
    }
    if (minCoverM < 0.9) warnings.push(`Shallow cover (${minCoverM.toFixed(2)}m)`);
    return {
      pipeId: p.id,
      pipeName: p.name,
      length: len,
      slopePct,
      velocityMs,
      fullFlowLps,
      minCoverM,
      warnings,
    };
  });
}

export function createDefaultPipeNetwork(
  doc: DrawingDocument,
  networkType: 'gravity' | 'pressure' = 'gravity'
): DrawingDocument {
  const list = doc.civilPipeNetworks || [];
  const idx = list.length + 1;
  const pts = doc.cogoPoints || [];
  const zAt = (x: number, y: number) => (pts.length ? sampleTerrainElevationAt(pts, x, y) : 102);

  const s1: CivilPipeStructure = {
    id: createId('str'),
    name: `${networkType === 'gravity' ? 'MH' : 'V'}-${idx}01`,
    type: networkType === 'gravity' ? 'catch_basin' : 'junction',
    x: -36,
    y: -16 + idx * 8,
    rimElevation: Number(zAt(-36, -16 + idx * 8).toFixed(2)),
    sumpElevation: Number((zAt(-36, -16 + idx * 8) - 2.6).toFixed(2)),
    diameterM: 1.2,
  };
  const s2: CivilPipeStructure = {
    id: createId('str'),
    name: `${networkType === 'gravity' ? 'MH' : 'V'}-${idx}02`,
    type: 'manhole',
    x: 0,
    y: -10 + idx * 8,
    rimElevation: Number(zAt(0, -10 + idx * 8).toFixed(2)),
    sumpElevation: Number((zAt(0, -10 + idx * 8) - 2.9).toFixed(2)),
    diameterM: 1.2,
  };
  const s3: CivilPipeStructure = {
    id: createId('str'),
    name: `${networkType === 'gravity' ? 'MH' : 'V'}-${idx}03`,
    type: networkType === 'gravity' ? 'headwall' : 'junction',
    x: 34,
    y: -4 + idx * 8,
    rimElevation: Number(zAt(34, -4 + idx * 8).toFixed(2)),
    sumpElevation: Number((zAt(34, -4 + idx * 8) - 3.3).toFixed(2)),
    diameterM: 1.5,
  };
  const pipes: CivilPipeSegment[] = [
    {
      id: createId('pip'),
      name: `P-${idx}01`,
      startStructureId: s1.id,
      endStructureId: s2.id,
      startInvert: Number((s1.rimElevation - 2.0).toFixed(2)),
      endInvert: Number((s2.rimElevation - 2.4).toFixed(2)),
      diameterM: networkType === 'gravity' ? 0.6 : 0.3,
      roughnessN: networkType === 'gravity' ? 0.013 : 0.011,
      material: networkType === 'gravity' ? 'concrete' : 'hdpe',
    },
    {
      id: createId('pip'),
      name: `P-${idx}02`,
      startStructureId: s2.id,
      endStructureId: s3.id,
      startInvert: Number((s2.rimElevation - 2.5).toFixed(2)),
      endInvert: Number((s3.rimElevation - 2.9).toFixed(2)),
      diameterM: networkType === 'gravity' ? 0.75 : 0.3,
      roughnessN: networkType === 'gravity' ? 0.013 : 0.011,
      material: networkType === 'gravity' ? 'concrete' : 'hdpe',
    },
  ];
  const network: CivilPipeNetwork = {
    id: createId('pnet'),
    name: networkType === 'gravity' ? `Storm Network ${idx}` : `Water Main ${idx}`,
    networkType,
    structures: [s1, s2, s3],
    pipes,
  };
  return appendCivilEvent(
    { ...doc, civilPipeNetworks: [...list, network] },
    'info',
    'Pipe Network',
    `Created "${network.name}" with ${network.structures.length} structures and ${network.pipes.length} pipes.`
  );
}

export function syncPipeNetworkToSolids(doc: DrawingDocument, networkId: string): DrawingDocument {
  const net = (doc.civilPipeNetworks || []).find((n) => n.id === networkId);
  if (!net) return doc;
  const byId = new Map<string, CivilPipeStructure>(net.structures.map((s) => [s.id, s]));
  const color = net.networkType === 'gravity' ? '#38bdf8' : '#2563eb';
  const layerId = net.networkType === 'gravity' ? 'C-STRM-PIPE' : 'C-WATR-PIPE';
  const nextLayers = ensureCivilLayer(doc.layers, layerId, layerId, color, 'Continuous');
  const existing = (doc.solids3d || []).filter((s) => !s.name.startsWith(`[${net.name}]`));
  const added: Solid3DEntity[] = [];

  for (const s of net.structures) {
    const height = Math.max(1.2, s.rimElevation - s.sumpElevation);
    added.push({
      id: createId('mh3d'),
      name: `[${net.name}] ${s.name}`,
      primitiveType: 'box',
      layerId,
      color: '#94a3b8',
      materialPreset: 'architectural_concrete',
      transparency: 0,
      position: { x: s.x, y: s.y, z: 0 },
      rotation: { x: 0, y: 0, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
      params: { width: s.diameterM * 1.1, depth: s.diameterM * 1.1, height },
      visible: true,
    });
  }
  for (const p of net.pipes) {
    const a = byId.get(p.startStructureId);
    const b = byId.get(p.endStructureId);
    if (!a || !b) continue;
    const len = Math.max(0.5, Math.hypot(b.x - a.x, b.y - a.y));
    const angDeg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    added.push({
      id: createId('pip3d'),
      name: `[${net.name}] ${p.name}`,
      primitiveType: 'cylinder',
      layerId,
      color,
      materialPreset: 'architectural_concrete',
      transparency: 0,
      position: { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5, z: 0 },
      rotation: { x: 0, y: 90, z: angDeg },
      scale: { x: 1, y: 1, z: 1 },
      params: { radius: Math.max(0.25, p.diameterM * 0.5), height: len, sides: 16 },
      visible: true,
    });
  }
  return appendCivilEvent(
    { ...doc, layers: nextLayers, solids3d: [...existing, ...added] },
    'info',
    'Pipe Network 3D',
    `Synced ${added.length} 3D solid(s) from "${net.name}" onto layer ${layerId}.`
  );
}

// ============================================================================
// 4. INTERACTIVE PROFILES, PVI VERTICAL CURVES, SUPERELEVATION/CANT & CROSS-SECTIONS
// ============================================================================

export function sampleExistingGroundProfile(
  points: CogoPointEntry[],
  alignment: HorizontalAlignmentData,
  interval = 10
): Array<{ station: number; x: number; y: number; egElev: number }> {
  if (!alignment.pis || alignment.pis.length < 2) return [];
  const res = generateHorizontalAlignmentGeometry(alignment.pis, {
    name: alignment.name,
    startChainage: alignment.startChainage,
    stationInterval: Math.max(2, interval),
    designSpeedKmh: alignment.designSpeedKmh,
    gaugeMm: alignment.gaugeMm,
    maxCantMm: alignment.maxCantMm,
    drawRails: false,
  });
  const cl = res.centerlinePoints;
  const out: Array<{ station: number; x: number; y: number; egElev: number }> = [];
  let station = alignment.startChainage;
  for (let i = 0; i < cl.length; i++) {
    if (i > 0) {
      station += Math.hypot(cl[i].x - cl[i - 1].x, cl[i].y - cl[i - 1].y);
    }
    const egElev = points.length ? sampleTerrainElevationAt(points, cl[i].x, cl[i].y) : 100;
    out.push({ station, x: cl[i].x, y: cl[i].y, egElev });
  }
  return out;
}

export function createDefaultDesignProfile(
  doc: DrawingDocument,
  alignmentId: string
): CivilDesignProfile | null {
  const al = (doc.civilAlignments || []).find((a) => a.id === alignmentId);
  if (!al) return null;
  const eg = sampleExistingGroundProfile(doc.cogoPoints || [], al, 10);
  if (eg.length < 2) return null;
  const start = eg[0];
  const mid = eg[Math.floor(eg.length / 2)];
  const end = eg[eg.length - 1];
  return {
    id: createId('prof'),
    name: `FG-${al.name}`,
    alignmentId: al.id,
    isRailway: al.gaugeMm > 0,
    pvis: [
      { id: createId('pvi'), station: Number(start.station.toFixed(1)), elevation: Number(start.egElev.toFixed(2)), curveLength: 0 },
      { id: createId('pvi'), station: Number(mid.station.toFixed(1)), elevation: Number((mid.egElev + 1.2).toFixed(2)), curveLength: 35 },
      { id: createId('pvi'), station: Number(end.station.toFixed(1)), elevation: Number(end.egElev.toFixed(2)), curveLength: 0 },
    ],
  };
}

export function evaluateVerticalProfileAtStation(profile: CivilDesignProfile, station: number): number {
  const pvis = [...profile.pvis].sort((a, b) => a.station - b.station);
  if (!pvis.length) return 100;
  if (pvis.length === 1 || station <= pvis[0].station) return pvis[0].elevation;
  if (station >= pvis[pvis.length - 1].station) return pvis[pvis.length - 1].elevation;

  // Check parabolic vertical curves at interior PVIs
  for (let i = 1; i < pvis.length - 1; i++) {
    const pvi = pvis[i];
    const L = Math.max(0, pvi.curveLength);
    if (L < 0.5) continue;
    const pvc = pvi.station - L * 0.5;
    const pvt = pvi.station + L * 0.5;
    if (station >= pvc && station <= pvt) {
      const prev = pvis[i - 1];
      const next = pvis[i + 1];
      const g1 = (pvi.elevation - prev.elevation) / Math.max(1e-6, pvi.station - prev.station);
      const g2 = (next.elevation - pvi.elevation) / Math.max(1e-6, next.station - pvi.station);
      const pvcElev = pvi.elevation - g1 * (L * 0.5);
      const x = station - pvc;
      return pvcElev + g1 * x + ((g2 - g1) / (2 * L)) * x * x;
    }
  }
  // Linear tangent interpolation
  for (let i = 0; i < pvis.length - 1; i++) {
    const a = pvis[i];
    const b = pvis[i + 1];
    if (station >= a.station && station <= b.station) {
      const t = (station - a.station) / Math.max(1e-6, b.station - a.station);
      return a.elevation + (b.elevation - a.elevation) * t;
    }
  }
  return pvis[0].elevation;
}

export interface CurveDataRow {
  piIndex: number;
  radius: number;
  spiralLength: number;
  deltaDeg: number;
  tangentLen: number;
  curveLen: number;
  externalDist: number;
  highwaySuperelevPct: number;
  railAppliedCantMm: number;
  railCantDeficiencyMm: number;
}

export function computeCurveDataTable(alignment: HorizontalAlignmentData): CurveDataRow[] {
  const pis = alignment.pis || [];
  if (pis.length < 3) return [];
  const V = Math.max(20, alignment.designSpeedKmh || 80);
  const gaugeMm = alignment.gaugeMm || 1435;
  const maxCant = alignment.maxCantMm || 125;
  const rows: CurveDataRow[] = [];

  for (let i = 1; i < pis.length - 1; i++) {
    const prev = pis[i - 1];
    const cur = pis[i];
    const next = pis[i + 1];
    const v1x = cur.x - prev.x, v1y = cur.y - prev.y;
    const v2x = next.x - cur.x, v2y = next.y - cur.y;
    const l1 = Math.hypot(v1x, v1y);
    const l2 = Math.hypot(v2x, v2y);
    if (l1 < 1e-4 || l2 < 1e-4) continue;
    const dot = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (l1 * l2)));
    const deltaRad = Math.acos(dot);
    const deltaDeg = (deltaRad * 180) / Math.PI;
    const R = Math.max(5, cur.radius || 50);
    const T = R * Math.tan(deltaRad * 0.5);
    const L = R * deltaRad;
    const E = R * (1 / Math.max(0.01, Math.cos(deltaRad * 0.5)) - 1);
    // Highway superelevation e (%) ~ V^2 / (127 * R) capped at 8%
    const ePct = Math.min(8, Math.max(2, (V * V) / (127 * R)));
    // Railway equilibrium cant Ce = G * V^2 / (127 * R)
    const ceMm = (gaugeMm * V * V) / (127 * R);
    const appliedCant = Math.min(maxCant, ceMm * 0.65);
    const cantDef = Math.max(0, ceMm - appliedCant);
    rows.push({
      piIndex: i,
      radius: R,
      spiralLength: cur.spiralLength || 0,
      deltaDeg,
      tangentLen: T,
      curveLen: L,
      externalDist: E,
      highwaySuperelevPct: ePct,
      railAppliedCantMm: appliedCant,
      railCantDeficiencyMm: cantDef,
    });
  }
  return rows;
}

export interface CrossSectionSample {
  station: number;
  egElev: number;
  fgElev: number;
  cutArea: number;
  fillArea: number;
  cumCutVol: number;
  cumFillVol: number;
  profile: Array<{ offset: number; eg: number; fg: number }>;
}

export function generateSampleLineCrossSections(
  doc: DrawingDocument,
  alignmentId: string,
  interval = 20,
  halfWidth = 12
): CrossSectionSample[] {
  const al = (doc.civilAlignments || []).find((a) => a.id === alignmentId);
  if (!al) return [];
  const egLine = sampleExistingGroundProfile(doc.cogoPoints || [], al, Math.max(5, interval));
  if (!egLine.length) return [];
  const prof =
    (doc.civilProfiles || []).find((p) => p.alignmentId === al.id) ||
    createDefaultDesignProfile(doc, al.id);
  const roadHalfW = (doc.settings.civil3dWorld?.corridorWidth ?? 6.5) * 0.5;
  const cutSlope = doc.settings.civil3dWorld?.cutSlopeRatio ?? 1.5;
  const fillSlope = doc.settings.civil3dWorld?.fillSlopeRatio ?? 1.5;

  const out: CrossSectionSample[] = [];
  let cumCut = 0;
  let cumFill = 0;
  for (let i = 0; i < egLine.length; i++) {
    const pt = egLine[i];
    const prev = i > 0 ? egLine[i - 1] : null;
    const next = i < egLine.length - 1 ? egLine[i + 1] : null;
    const tx = next && prev ? next.x - prev.x : next ? next.x - pt.x : prev ? pt.x - prev.x : 1;
    const ty = next && prev ? next.y - prev.y : next ? next.y - pt.y : prev ? pt.y - prev.y : 0;
    const mag = Math.max(1e-6, Math.hypot(tx, ty));
    const nx = -ty / mag;
    const ny = tx / mag;
    const fgElev = prof ? evaluateVerticalProfileAtStation(prof, pt.station) : pt.egElev;

    const offsets = [-halfWidth, -halfWidth * 0.6, -roadHalfW, 0, roadHalfW, halfWidth * 0.6, halfWidth];
    let cutArea = 0;
    let fillArea = 0;
    const profPts = offsets.map((off) => {
      const eg = (doc.cogoPoints || []).length
        ? sampleTerrainElevationAt(doc.cogoPoints!, pt.x + nx * off, pt.y + ny * off)
        : 100;
      const distOut = Math.max(0, Math.abs(off) - roadHalfW);
      const isFill = fgElev >= eg;
      const fg =
        distOut === 0
          ? fgElev - Math.abs(off) * 0.02
          : isFill
          ? fgElev - distOut / Math.max(0.5, fillSlope)
          : fgElev + distOut / Math.max(0.5, cutSlope);
      return { offset: off, eg, fg: Math.abs(fg - eg) < 0.05 ? eg : fg };
    });

    for (let k = 1; k < profPts.length; k++) {
      const a = profPts[k - 1];
      const b = profPts[k];
      const w = b.offset - a.offset;
      const dAvg = ((a.eg - a.fg) + (b.eg - b.fg)) * 0.5;
      if (dAvg > 0) cutArea += dAvg * w;
      else fillArea += -dAvg * w;
    }
    if (i > 0) {
      const ds = pt.station - egLine[i - 1].station;
      cumCut += ((out[i - 1].cutArea + cutArea) * 0.5) * ds;
      cumFill += ((out[i - 1].fillArea + fillArea) * 0.5) * ds;
    }
    out.push({
      station: pt.station,
      egElev: pt.egElev,
      fgElev,
      cutArea,
      fillArea,
      cumCutVol: cumCut,
      cumFillVol: cumFill,
      profile: profPts,
    });
  }
  return out;
}

// ============================================================================
// 5. CORRIDOR ASSEMBLIES & SUBASSEMBLIES
// ============================================================================

export const DEFAULT_HIGHWAY_ASSEMBLY: CivilAssembly = {
  id: 'asm-hwy-default',
  name: 'Typical 2-Lane Highway',
  mode: 'highway',
  components: [
    { id: 'c1', name: 'Left Lane', type: 'lane', side: 'left', widthM: 3.5, depthM: 0.25, crossSlopePct: -2 },
    { id: 'c2', name: 'Right Lane', type: 'lane', side: 'right', widthM: 3.5, depthM: 0.25, crossSlopePct: -2 },
    { id: 'c3', name: 'Left Shoulder', type: 'shoulder', side: 'left', widthM: 1.5, depthM: 0.2, crossSlopePct: -4 },
    { id: 'c4', name: 'Right Shoulder', type: 'shoulder', side: 'right', widthM: 1.5, depthM: 0.2, crossSlopePct: -4 },
    { id: 'c5', name: 'Left Curb', type: 'curb', side: 'left', widthM: 0.3, depthM: 0.15, crossSlopePct: 0 },
    { id: 'c6', name: 'Right Curb', type: 'curb', side: 'right', widthM: 0.3, depthM: 0.15, crossSlopePct: 0 },
    { id: 'c7', name: 'Left Ditch/Daylight', type: 'daylight', side: 'left', widthM: 3.0, depthM: 0.8, crossSlopePct: 0, slopeRatio: 1.5 },
    { id: 'c8', name: 'Right Ditch/Daylight', type: 'daylight', side: 'right', widthM: 3.0, depthM: 0.8, crossSlopePct: 0, slopeRatio: 1.5 },
  ],
};

export const DEFAULT_RAILWAY_ASSEMBLY: CivilAssembly = {
  id: 'asm-rail-default',
  name: 'BR Broad Gauge Track (1676mm)',
  mode: 'railway',
  components: [
    { id: 'r1', name: 'Ballast Crown', type: 'ballast', side: 'center', widthM: 3.8, depthM: 0.35, crossSlopePct: 0 },
    { id: 'r2', name: 'PSC Sleepers', type: 'sleeper', side: 'center', widthM: 2.75, depthM: 0.22, crossSlopePct: 0 },
    { id: 'r3', name: 'Left Shoulder', type: 'shoulder', side: 'left', widthM: 1.2, depthM: 0.35, crossSlopePct: -3 },
    { id: 'r4', name: 'Right Shoulder', type: 'shoulder', side: 'right', widthM: 1.2, depthM: 0.35, crossSlopePct: -3 },
    { id: 'r5', name: 'Left Sub-Ballast Slope', type: 'daylight', side: 'left', widthM: 3.2, depthM: 1.2, crossSlopePct: 0, slopeRatio: 1.5 },
    { id: 'r6', name: 'Right Sub-Ballast Slope', type: 'daylight', side: 'right', widthM: 3.2, depthM: 1.2, crossSlopePct: 0, slopeRatio: 1.5 },
  ],
};

export function getEffectiveAssemblies(doc: DrawingDocument): CivilAssembly[] {
  const existing = doc.civilAssemblies || [];
  return existing.length > 0 ? existing : [DEFAULT_HIGHWAY_ASSEMBLY, DEFAULT_RAILWAY_ASSEMBLY];
}

export function computeAssemblyTotalWidth(asm: CivilAssembly): number {
  let left = 0;
  let right = 0;
  let center = 0;
  for (const c of asm.components) {
    if (c.side === 'left') left += c.widthM;
    else if (c.side === 'right') right += c.widthM;
    else center = Math.max(center, c.widthM);
  }
  return Math.max(center, left + right);
}

// ============================================================================
// 6. LANDXML 1.2, GEOJSON & VIEW FRAME SHEET SERIES
// ============================================================================

export function exportLandXml(doc: DrawingDocument): string {
  const pts = doc.cogoPoints || [];
  const tin = buildDelaunayTin(pts, doc.civilFeatureLines || []);
  const alns = doc.civilAlignments || [];
  const nets = doc.civilPipeNetworks || [];
  const crs = doc.settings.civil3dWorld?.coordinateSystem || 'EPSG:4326';

  const xml: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<LandXML xmlns="http://www.landxml.org/schema/LandXML-1.2" version="1.2">',
    `  <Project name="${escapeXml(doc.metadata.filename || 'Drawing1.dwg')}" desc="CRS:${escapeXml(crs)}"/>`,
    '  <Units><Metric linearUnit="meter" areaUnit="squareMeter" volumeUnit="cubicMeter"/></Units>',
  ];

  if (pts.length > 0) {
    xml.push('  <CgPoints name="SurveyPoints">');
    for (const p of pts) {
      xml.push(
        `    <CgPoint name="${p.pointNumber}" code="${escapeXml(p.code)}">${p.northing.toFixed(3)} ${p.easting.toFixed(3)} ${p.elevation.toFixed(3)}</CgPoint>`
      );
    }
    xml.push('  </CgPoints>');
  }

  if (tin.vertices.length >= 3 && tin.triangles.length > 0) {
    xml.push('  <Surfaces><Surface name="EG-TIN"><Definition surfType="TIN">');
    xml.push('    <Pnts>');
    tin.vertices.forEach((v, idx) => {
      xml.push(`      <P id="${idx + 1}">${v.y.toFixed(3)} ${v.x.toFixed(3)} ${v.z.toFixed(3)}</P>`);
    });
    xml.push('    </Pnts><Faces>');
    for (const [a, b, c] of tin.triangles) {
      xml.push(`      <F>${a + 1} ${b + 1} ${c + 1}</F>`);
    }
    xml.push('    </Faces></Definition></Surface></Surfaces>');
  }

  if (alns.length > 0) {
    xml.push('  <Alignments name="Alignments">');
    for (const al of alns) {
      xml.push(`    <Alignment name="${escapeXml(al.name)}" staStart="${al.startChainage}">`);
      xml.push('      <CoordGeom>');
      for (let i = 1; i < al.pis.length; i++) {
        const a = al.pis[i - 1];
        const b = al.pis[i];
        xml.push(
          `        <Line><Start>${a.y.toFixed(3)} ${a.x.toFixed(3)}</Start><End>${b.y.toFixed(3)} ${b.x.toFixed(3)}</End></Line>`
        );
      }
      xml.push('      </CoordGeom></Alignment>');
    }
    xml.push('  </Alignments>');
  }

  if (nets.length > 0) {
    xml.push('  <PipeNetworks name="Networks">');
    for (const n of nets) {
      xml.push(`    <PipeNetwork name="${escapeXml(n.name)}" pipeNetType="${n.networkType === 'gravity' ? 'storm' : 'water'}">`);
      xml.push('      <Structs>');
      for (const s of n.structures) {
        xml.push(
          `        <Struct name="${escapeXml(s.name)}" elevRim="${s.rimElevation.toFixed(2)}" elevSump="${s.sumpElevation.toFixed(2)}"><Center>${s.y.toFixed(3)} ${s.x.toFixed(3)}</Center></Struct>`
        );
      }
      xml.push('      </Structs><Pipes>');
      for (const p of n.pipes) {
        const a = n.structures.find((s) => s.id === p.startStructureId);
        const b = n.structures.find((s) => s.id === p.endStructureId);
        xml.push(
          `        <Pipe name="${escapeXml(p.name)}" refStart="${escapeXml(a?.name || '')}" refEnd="${escapeXml(b?.name || '')}" diameter="${p.diameterM.toFixed(3)}" />`
        );
      }
      xml.push('      </Pipes></PipeNetwork>');
    }
    xml.push('  </PipeNetworks>');
  }

  xml.push('</LandXML>');
  return xml.join('\n');
}

function escapeXml(s: string): string {
  return String(s).replace(/[&<>"']/g, (ch) =>
    ch === '&' ? '&amp;' : ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '"' ? '&quot;' : '&apos;'
  );
}

export function importLandXml(xmlText: string, doc: DrawingDocument): { doc: DrawingDocument; importedPoints: number; importedAlignments: number } {
  const newPts: CogoPointEntry[] = [];
  const cgRegex = /<CgPoint[^>]*name="([^"]*)"(?:\s+code="([^"]*)")?[^>]*>([^<]+)<\/CgPoint>/gi;
  let m: RegExpExecArray | null;
  let nextNum = (doc.cogoPoints || []).reduce((mx, p) => Math.max(mx, p.pointNumber), 0) + 1;
  while ((m = cgRegex.exec(xmlText)) !== null) {
    const parts = m[3].trim().split(/\s+/).map(Number);
    if (parts.length >= 3 && parts.every(Number.isFinite)) {
      newPts.push({
        id: createId('cogo'),
        pointNumber: Number.isFinite(Number(m[1])) ? Number(m[1]) : nextNum++,
        northing: parts[0],
        easting: parts[1],
        elevation: parts[2],
        code: (m[2] || 'XML').toUpperCase(),
      });
    }
  }

  const newAlns: HorizontalAlignmentData[] = [];
  const alRegex = /<Alignment[^>]*name="([^"]*)"(?:\s+staStart="([^"]*)")?[^>]*>([\s\S]*?)<\/Alignment>/gi;
  while ((m = alRegex.exec(xmlText)) !== null) {
    const lineRegex = /<Line>\s*<Start>([^<]+)<\/Start>\s*<End>([^<]+)<\/End>\s*<\/Line>/gi;
    const pis: HorizontalAlignmentData['pis'] = [];
    let lm: RegExpExecArray | null;
    while ((lm = lineRegex.exec(m[3])) !== null) {
      const s = lm[1].trim().split(/\s+/).map(Number);
      const e = lm[2].trim().split(/\s+/).map(Number);
      if (s.length >= 2 && e.length >= 2) {
        if (pis.length === 0) pis.push({ x: s[1], y: s[0], radius: 40, spiralLength: 0 });
        pis.push({ x: e[1], y: e[0], radius: 40, spiralLength: 0 });
      }
    }
    if (pis.length >= 2) {
      newAlns.push({
        id: createId('aln'),
        name: m[1] || `XML-ALN-${newAlns.length + 1}`,
        startChainage: Number(m[2]) || 0,
        stationInterval: 20,
        designSpeedKmh: 80,
        gaugeMm: 0,
        maxCantMm: 0,
        pis,
      });
    }
  }

  const nextDoc = appendCivilEvent(
    {
      ...doc,
      cogoPoints: [...(doc.cogoPoints || []), ...newPts],
      civilAlignments: [...(doc.civilAlignments || []), ...newAlns],
    },
    'info',
    'LandXML Import',
    `Imported ${newPts.length} COGO point(s) and ${newAlns.length} alignment(s) from LandXML.`
  );
  return { doc: nextDoc, importedPoints: newPts.length, importedAlignments: newAlns.length };
}

export function exportCivilGeoJson(doc: DrawingDocument): string {
  const features: Array<Record<string, unknown>> = [];
  for (const p of doc.cogoPoints || []) {
    features.push({
      type: 'Feature',
      properties: { kind: 'cogo_point', pointNumber: p.pointNumber, code: p.code, elevation: p.elevation },
      geometry: { type: 'Point', coordinates: [p.easting, p.northing, p.elevation] },
    });
  }
  for (const al of doc.civilAlignments || []) {
    features.push({
      type: 'Feature',
      properties: { kind: 'alignment', name: al.name, designSpeedKmh: al.designSpeedKmh },
      geometry: { type: 'LineString', coordinates: al.pis.map((pi) => [pi.x, pi.y]) },
    });
  }
  for (const par of doc.civilParcels || []) {
    const ring = [...par.vertices, par.vertices[0]].map((v) => [v.x, v.y]);
    features.push({
      type: 'Feature',
      properties: { kind: 'parcel', name: par.name, area: computeParcelMetrics(par.vertices).areaSqUnits },
      geometry: { type: 'Polygon', coordinates: [ring] },
    });
  }
  for (const fl of doc.civilFeatureLines || []) {
    features.push({
      type: 'Feature',
      properties: { kind: 'feature_line', name: fl.name, style: fl.style },
      geometry: { type: 'LineString', coordinates: fl.vertices.map((v) => [v.x, v.y, v.z]) },
    });
  }
  return JSON.stringify(
    {
      type: 'FeatureCollection',
      crs: { type: 'name', properties: { name: doc.settings.civil3dWorld?.coordinateSystem || 'EPSG:4326' } },
      features,
    },
    null,
    2
  );
}

export function importCivilGeoJson(jsonText: string, doc: DrawingDocument): { doc: DrawingDocument; importedCount: number } {
  const parsed = JSON.parse(jsonText) as { features?: Array<{ properties?: Record<string, unknown>; geometry?: { type?: string; coordinates?: unknown } }> };
  const feats = Array.isArray(parsed?.features) ? parsed.features : [];
  const nextPts = [...(doc.cogoPoints || [])];
  const nextParcels = [...(doc.civilParcels || [])];
  const nextAlns = [...(doc.civilAlignments || [])];
  let count = 0;
  let nextNum = nextPts.reduce((mx, p) => Math.max(mx, p.pointNumber), 0) + 1;

  for (const f of feats) {
    const g = f.geometry;
    const prop = f.properties || {};
    if (!g || !g.type) continue;
    if (g.type === 'Point' && Array.isArray(g.coordinates)) {
      const c = g.coordinates.map(Number);
      if (c.length >= 2 && Number.isFinite(c[0]) && Number.isFinite(c[1])) {
        nextPts.push({
          id: createId('cogo'),
          pointNumber: nextNum++,
          easting: c[0],
          northing: c[1],
          elevation: Number.isFinite(c[2]) ? c[2] : 100,
          code: String(prop.code || 'GEOJSON').toUpperCase(),
        });
        count++;
      }
    } else if (g.type === 'LineString' && Array.isArray(g.coordinates) && g.coordinates.length >= 2) {
      const pis = (g.coordinates as number[][]).map((c) => ({
        x: Number(c[0]) || 0,
        y: Number(c[1]) || 0,
        radius: 40,
        spiralLength: 0,
      }));
      nextAlns.push({
        id: createId('aln'),
        name: String(prop.name || `GeoJSON-ALN-${nextAlns.length + 1}`),
        startChainage: 0,
        stationInterval: 20,
        designSpeedKmh: Number(prop.designSpeedKmh) || 80,
        gaugeMm: 0,
        maxCantMm: 0,
        pis,
      });
      count++;
    } else if (g.type === 'Polygon' && Array.isArray(g.coordinates) && Array.isArray(g.coordinates[0])) {
      const ring = (g.coordinates[0] as number[][]).slice(0, -1).map((c) => ({ x: Number(c[0]) || 0, y: Number(c[1]) || 0 }));
      if (ring.length >= 3) {
        nextParcels.push({
          id: createId('parcel'),
          name: String(prop.name || `GeoJSON-Lot-${nextParcels.length + 1}`),
          vertices: ring,
          color: '#22d3ee',
        });
        count++;
      }
    }
  }
  return {
    doc: appendCivilEvent(
      { ...doc, cogoPoints: nextPts, civilAlignments: nextAlns, civilParcels: nextParcels },
      'info',
      'GeoJSON Import',
      `Imported ${count} feature(s) from GeoJSON.`
    ),
    importedCount: count,
  };
}

export function generateViewFramesForAlignment(
  doc: DrawingDocument,
  alignmentId: string,
  sheetLength = 60,
  scale = 1000
): DrawingDocument {
  const al = (doc.civilAlignments || []).find((a) => a.id === alignmentId);
  if (!al) return doc;
  const eg = sampleExistingGroundProfile(doc.cogoPoints || [], al, 5);
  if (eg.length < 2) return doc;
  const startSta = eg[0].station;
  const endSta = eg[eg.length - 1].station;
  const frames: CivilViewFrame[] = [];
  let sheetNo = 1;
  for (let s = startSta; s < endSta; s += Math.max(20, sheetLength)) {
    const e = Math.min(endSta, s + Math.max(20, sheetLength));
    const midSta = (s + e) * 0.5;
    const midPt = eg.reduce((best, cur) =>
      Math.abs(cur.station - midSta) < Math.abs(best.station - midSta) ? cur : best
    );
    frames.push({
      id: createId('vf'),
      name: `Sheet ${sheetNo} (${s.toFixed(0)}–${e.toFixed(0)})`,
      alignmentId: al.id,
      sheetNumber: sheetNo,
      startStation: s,
      endStation: e,
      center: { x: midPt.x, y: midPt.y },
      angleDeg: 0,
      scale,
    });
    sheetNo++;
  }
  const existing = (doc.civilViewFrames || []).filter((f) => f.alignmentId !== al.id);
  return appendCivilEvent(
    { ...doc, civilViewFrames: [...existing, ...frames] },
    'info',
    'View Frame Group',
    `Generated ${frames.length} Plan & Profile sheet frame(s) for "${al.name}" at 1:${scale}.`
  );
}

// ============================================================================
// 7. INQUIRY: STATION / OFFSET AT POINT
// ============================================================================

export function computeStationOffsetAtPoint(
  alignment: HorizontalAlignmentData,
  x: number,
  y: number
): { station: number; offset: number; nearestPoint: Point2D; bearingDeg: number } | null {
  if (!alignment.pis || alignment.pis.length < 2) return null;
  let bestDist = Infinity;
  let bestStation = alignment.startChainage;
  let bestOffset = 0;
  let bestPt: Point2D = { x: alignment.pis[0].x, y: alignment.pis[0].y };
  let bestBearing = 0;
  let runSta = alignment.startChainage;

  for (let i = 1; i < alignment.pis.length; i++) {
    const a = alignment.pis[i - 1];
    const b = alignment.pis[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) continue;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (len * len)));
    const px = a.x + t * dx;
    const py = a.y + t * dy;
    const dist = Math.hypot(x - px, y - py);
    if (dist < bestDist) {
      bestDist = dist;
      bestStation = runSta + t * len;
      // Right-hand positive offset convention: cross((b-a), (p-a)) < 0 => Right (+)
      const cross = dx * (y - a.y) - dy * (x - a.x);
      bestOffset = cross <= 0 ? dist : -dist;
      bestPt = { x: px, y: py };
      bestBearing = ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
    }
    runSta += len;
  }
  return { station: bestStation, offset: bestOffset, nearestPoint: bestPt, bearingDeg: bestBearing };
}

export function createSampleLineGroupEntry(doc: DrawingDocument, alignmentId: string, interval = 20, halfWidth = 12): DrawingDocument {
  const al = (doc.civilAlignments || []).find((a) => a.id === alignmentId);
  if (!al) return doc;
  const existing = (doc.civilSampleLineGroups || []).filter((g) => g.alignmentId !== alignmentId);
  const group: CivilSampleLineGroup = {
    id: createId('slg'),
    name: `SLG-${al.name}`,
    alignmentId,
    interval,
    halfWidth,
  };
  return appendCivilEvent(
    { ...doc, civilSampleLineGroups: [...existing, group] },
    'info',
    'Sample Lines',
    `Updated sample lines for "${al.name}" (interval=${interval}m, swath=±${halfWidth}m).`
  );
}
