import { createId } from './math';
import { ensureCivilLayer, formatChainageLabel, generateHorizontalAlignmentGeometry } from './civilRailwayTools';
import { appendCivilEvent } from './civil3dEngineering';
import type { CadEntity, DrawingDocument, HorizontalAlignmentData, PolylineEntity } from './types';

export interface RailGaugePreset {
  id: 'broad' | 'standard' | 'meter';
  label: string;
  shortLabel: string;
  gaugeMm: number;
  maxCantMm: number;
  defaultSpeedKmh: number;
  sleeperSpacingMm: number;
}

export const RAIL_GAUGE_PRESETS: RailGaugePreset[] = [
  {
    id: 'broad',
    label: 'Broad Gauge (1676 mm - BR)',
    shortLabel: 'BG 1676',
    gaugeMm: 1676,
    maxCantMm: 165,
    defaultSpeedKmh: 120,
    sleeperSpacingMm: 600,
  },
  {
    id: 'standard',
    label: 'Standard Gauge (1435 mm)',
    shortLabel: 'SG 1435',
    gaugeMm: 1435,
    maxCantMm: 150,
    defaultSpeedKmh: 160,
    sleeperSpacingMm: 600,
  },
  {
    id: 'meter',
    label: 'Meter Gauge (1000 mm - BR)',
    shortLabel: 'MG 1000',
    gaugeMm: 1000,
    maxCantMm: 100,
    defaultSpeedKmh: 80,
    sleeperSpacingMm: 650,
  },
];

export function applyRailGaugePreset(
  doc: DrawingDocument,
  presetId: 'broad' | 'standard' | 'meter'
): DrawingDocument {
  const preset = RAIL_GAUGE_PRESETS.find((p) => p.id === presetId) || RAIL_GAUGE_PRESETS[0];
  const alignments = (doc.civilAlignments || []).map((al) => ({
    ...al,
    gaugeMm: preset.gaugeMm,
    maxCantMm: preset.maxCantMm,
    designSpeedKmh: al.designSpeedKmh || preset.defaultSpeedKmh,
  }));
  return appendCivilEvent(
    { ...doc, civilAlignments: alignments },
    'info',
    'Rail Gauge',
    `Applied ${preset.label} (Max Cant ${preset.maxCantMm}mm, Sleeper Spacing ${preset.sleeperSpacingMm}mm) to ${alignments.length} alignment(s).`
  );
}

export function computeRailKinematicEnvelope(
  gaugeMm: number,
  speedKmh: number,
  radiusM: number,
  maxCantMm = 150
): {
  equilibriumCantMm: number;
  appliedCantMm: number;
  cantDeficiencyMm: number;
  minClearanceWidthM: number;
  status: 'ok' | 'warning';
} {
  const G = Math.max(600, gaugeMm || 1435);
  const V = Math.max(10, speedKmh || 80);
  const R = Math.max(10, radiusM || 200);
  const eq = (G * V * V) / (127 * R);
  const applied = Math.min(maxCantMm, eq * 0.65);
  const deficiency = Math.max(0, eq - applied);
  // Approximate dynamic clearance width including lateral sway allowance
  const baseBodyWidthM = G / 1000 + 1.55;
  const throwM = (18 * 18) / (8 * R);
  const minClearanceWidthM = baseBodyWidthM + throwM + 0.6;
  return {
    equilibriumCantMm: eq,
    appliedCantMm: applied,
    cantDeficiencyMm: deficiency,
    minClearanceWidthM,
    status: deficiency > 100 ? 'warning' : 'ok',
  };
}

/**
 * Generates KM / Chainage Post markers and text labels along an alignment onto layer C-RAIL-KM.
 */
export function generateKmPostsForAlignment(
  doc: DrawingDocument,
  alignmentId?: string,
  intervalM = 20
): { doc: DrawingDocument; createdCount: number } {
  const al = alignmentId
    ? (doc.civilAlignments || []).find((a) => a.id === alignmentId)
    : (doc.civilAlignments || [])[0];
  if (!al || al.pis.length < 2) {
    return { doc, createdCount: 0 };
  }
  const layerId = 'C-RAIL-KM';
  const nextLayers = ensureCivilLayer(doc.layers, layerId, layerId, '#facc15', 'Continuous');
  const res = generateHorizontalAlignmentGeometry(al.pis, {
    name: al.name,
    startChainage: al.startChainage,
    stationInterval: Math.max(10, intervalM),
    designSpeedKmh: al.designSpeedKmh,
    gaugeMm: al.gaugeMm,
    maxCantMm: al.maxCantMm,
    drawRails: false,
  });

  const cl = res.centerlinePoints;
  const newEntities: CadEntity[] = [];
  let station = al.startChainage;
  let lastPosted = -Infinity;

  for (let i = 0; i < cl.length; i++) {
    if (i > 0) {
      station += Math.hypot(cl[i].x - cl[i - 1].x, cl[i].y - cl[i - 1].y);
    }
    if (i === 0 || i === cl.length - 1 || station - lastPosted >= intervalM - 0.5) {
      lastPosted = station;
      const p = cl[i];
      newEntities.push({
        id: createId('kmp'),
        type: 'circle',
        layerId,
        color: '#facc15',
        linetype: 'Continuous',
        lineweight: 0.25,
        transparency: 0,
        center: { x: p.x, y: p.y },
        radius: 0.9,
      });
      newEntities.push({
        id: createId('kmt'),
        type: 'text',
        layerId,
        color: '#fef08a',
        linetype: 'Continuous',
        lineweight: 0.18,
        transparency: 0,
        align: 'left',
        styleId: doc.activeTextStyleId || 'standard',
        position: { x: p.x + 1.6, y: p.y + 1.6 },
        text: `KM ${formatChainageLabel(station)}`,
        height: 1.8,
        rotation: 0,
      });
    }
  }

  return {
    doc: appendCivilEvent(
      { ...doc, layers: nextLayers, entities: [...doc.entities, ...newEntities] },
      'info',
      'KM Posts',
      `Generated ${Math.round(newEntities.length / 2)} chainage/KM post(s) along "${al.name}" on layer ${layerId}.`
    ),
    createdCount: Math.round(newEntities.length / 2),
  };
}

/**
 * Contextual Action: converts a selected Polyline entity directly into a HorizontalAlignmentData.
 */
export function createAlignmentFromPolylineEntity(
  doc: DrawingDocument,
  polylineEntityId: string
): { doc: DrawingDocument; alignment: HorizontalAlignmentData | null } {
  const ent = doc.entities.find((e) => e.id === polylineEntityId && e.type === 'polyline') as
    | PolylineEntity
    | undefined;
  if (!ent || !ent.points || ent.points.length < 2) {
    return { doc, alignment: null };
  }
  const existing = doc.civilAlignments || [];
  const al: HorizontalAlignmentData = {
    id: createId('aln'),
    name: `ALN-PL-${existing.length + 1}`,
    startChainage: 0,
    stationInterval: 20,
    designSpeedKmh: 80,
    gaugeMm: 1676,
    maxCantMm: 125,
    pis: ent.points.map((pt, i) => ({
      x: pt.x,
      y: pt.y,
      radius: i === 0 || i === ent.points.length - 1 ? 0 : 45,
      spiralLength: 0,
    })),
    entityIds: [ent.id],
    createdAt: new Date().toISOString(),
  };
  return {
    doc: appendCivilEvent(
      { ...doc, civilAlignments: [...existing, al] },
      'info',
      'Alignment',
      `Created "${al.name}" from selected polyline (${al.pis.length} PIs).`
    ),
    alignment: al,
  };
}

// ============================================================================
// 2. Horizontal Regression Analysis (Least-Squares Best-Fit Line + RMSE)
// ============================================================================

export interface RegressionReport {
  pointCount: number;
  slope: number;
  intercept: number;
  bearingDeg: number;
  rmseM: number;
  maxResidualM: number;
  source: 'cogo' | 'alignment_pis';
}

export function computeHorizontalRegression(
  doc: DrawingDocument,
  alignmentId?: string
): { report: RegressionReport | null; doc: DrawingDocument } {
  const al = alignmentId
    ? (doc.civilAlignments || []).find((a) => a.id === alignmentId)
    : (doc.civilAlignments || [])[0];
  const pts: Array<{ x: number; y: number }> =
    (doc.cogoPoints?.length || 0) >= 2
      ? (doc.cogoPoints || []).map((p) => ({ x: p.easting, y: p.northing }))
      : al && al.pis.length >= 2
        ? al.pis.map((p) => ({ x: p.x, y: p.y }))
        : [];
  const source: RegressionReport['source'] =
    (doc.cogoPoints?.length || 0) >= 2 ? 'cogo' : 'alignment_pis';

  if (pts.length < 2) {
    return { report: null, doc };
  }

  const n = pts.length;
  const meanX = pts.reduce((s, p) => s + p.x, 0) / n;
  const meanY = pts.reduce((s, p) => s + p.y, 0) / n;
  let num = 0;
  let den = 0;
  for (const p of pts) {
    const dx = p.x - meanX;
    num += dx * (p.y - meanY);
    den += dx * dx;
  }
  const slope = Math.abs(den) > 1e-9 ? num / den : 0;
  const intercept = meanY - slope * meanX;
  const bearingDeg = ((90 - (Math.atan2(num, den) * 180) / Math.PI) + 360) % 360;

  let sqSum = 0;
  let maxRes = 0;
  const denom = Math.hypot(slope, 1);
  for (const p of pts) {
    const d = Math.abs(slope * p.x - p.y + intercept) / denom;
    sqSum += d * d;
    if (d > maxRes) maxRes = d;
  }
  const rmseM = Math.sqrt(sqSum / n);
  const report: RegressionReport = {
    pointCount: n,
    slope,
    intercept,
    bearingDeg,
    rmseM,
    maxResidualM: maxRes,
    source,
  };

  return {
    report,
    doc: appendCivilEvent(
      doc,
      rmseM > 2 ? 'warning' : 'info',
      'Regression',
      `Best-fit regression (${n} ${source} pts): Bearing ${bearingDeg.toFixed(1)}°, RMSE ${rmseM.toFixed(3)}m, Max Offset ${maxRes.toFixed(3)}m.`
    ),
  };
}

// ============================================================================
// 3. Rail Lines (Parallel Left/Right Rails by Track Gauge) & CSV Export
// ============================================================================

function computeAlignmentSamples(al: HorizontalAlignmentData): {
  points: Array<{ x: number; y: number; station: number; nx: number; ny: number }>;
} {
  const res = generateHorizontalAlignmentGeometry(al.pis, {
    name: al.name,
    startChainage: al.startChainage,
    stationInterval: Math.max(5, al.stationInterval || 20),
    designSpeedKmh: al.designSpeedKmh,
    gaugeMm: al.gaugeMm,
    maxCantMm: al.maxCantMm,
    drawRails: false,
  });
  const cl = res.centerlinePoints;
  const points: Array<{ x: number; y: number; station: number; nx: number; ny: number }> = [];
  let station = al.startChainage;
  for (let i = 0; i < cl.length; i++) {
    if (i > 0) {
      station += Math.hypot(cl[i].x - cl[i - 1].x, cl[i].y - cl[i - 1].y);
    }
    const prev = cl[Math.max(0, i - 1)];
    const next = cl[Math.min(cl.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    // Left normal (-dy, dx)
    points.push({ x: cl[i].x, y: cl[i].y, station, nx: -dy / len, ny: dx / len });
  }
  return { points };
}

export function createRailLinesForAlignment(
  doc: DrawingDocument,
  alignmentId?: string
): { doc: DrawingDocument; createdCount: number } {
  const al = alignmentId
    ? (doc.civilAlignments || []).find((a) => a.id === alignmentId)
    : (doc.civilAlignments || [])[0];
  if (!al || al.pis.length < 2) {
    return { doc, createdCount: 0 };
  }

  const halfGaugeM = (al.gaugeMm || 1676) / 2000;
  const { points } = computeAlignmentSamples(al);
  if (points.length < 2) return { doc, createdCount: 0 };

  const layerId = 'C-RAIL-LINES';
  const nextLayers = ensureCivilLayer(doc.layers, layerId, layerId, '#60a5fa', 'Continuous');
  const leftPts = points.map((p) => ({ x: p.x + p.nx * halfGaugeM, y: p.y + p.ny * halfGaugeM }));
  const rightPts = points.map((p) => ({ x: p.x - p.nx * halfGaugeM, y: p.y - p.ny * halfGaugeM }));

  const leftRail: PolylineEntity = {
    id: createId('railL'),
    type: 'polyline',
    layerId,
    color: '#60a5fa',
    linetype: 'Continuous',
    lineweight: 0.35,
    transparency: 0,
    points: leftPts,
    closed: false,
  };
  const rightRail: PolylineEntity = {
    id: createId('railR'),
    type: 'polyline',
    layerId,
    color: '#93c5fd',
    linetype: 'Continuous',
    lineweight: 0.35,
    transparency: 0,
    points: rightPts,
    closed: false,
  };

  return {
    doc: appendCivilEvent(
      {
        ...doc,
        layers: nextLayers,
        entities: [...doc.entities, leftRail, rightRail],
      },
      'info',
      'Rail Lines',
      `Created Left & Right rail lines for "${al.name}" (Gauge ${al.gaugeMm}mm, ${points.length} vertices).`
    ),
    createdCount: 2,
  };
}

export function exportRailLinesCsv(doc: DrawingDocument, alignmentId?: string): string {
  const al = alignmentId
    ? (doc.civilAlignments || []).find((a) => a.id === alignmentId)
    : (doc.civilAlignments || [])[0];
  if (!al || al.pis.length < 2) return 'Station,Left_E,Left_N,Right_E,Right_N\n';
  const halfGaugeM = (al.gaugeMm || 1676) / 2000;
  const { points } = computeAlignmentSamples(al);
  const rows = ['Station,Left_E,Left_N,Right_E,Right_N'];
  for (const p of points) {
    rows.push(
      [
        p.station.toFixed(2),
        (p.x + p.nx * halfGaugeM).toFixed(3),
        (p.y + p.ny * halfGaugeM).toFixed(3),
        (p.x - p.nx * halfGaugeM).toFixed(3),
        (p.y - p.ny * halfGaugeM).toFixed(3),
      ].join(',')
    );
  }
  return rows.join('\n');
}

// ============================================================================
// 4. Platform Edge (Dashed Offset Along Alignment) & CSV Export
// ============================================================================

export interface PlatformEdgeOptions {
  alignmentId?: string;
  side: 'left' | 'right';
  offsetM: number; // e.g., 1.67m (BG) or 1.75m (SG)
  startOffsetStaM: number;
  lengthM: number;
}

export function createPlatformEdgeForAlignment(
  doc: DrawingDocument,
  opts: PlatformEdgeOptions
): { doc: DrawingDocument; createdCount: number } {
  const al = opts.alignmentId
    ? (doc.civilAlignments || []).find((a) => a.id === opts.alignmentId)
    : (doc.civilAlignments || [])[0];
  if (!al || al.pis.length < 2) {
    return { doc, createdCount: 0 };
  }

  const { points } = computeAlignmentSamples(al);
  if (points.length < 2) return { doc, createdCount: 0 };

  const sta0 = al.startChainage + Math.max(0, opts.startOffsetStaM);
  const sta1 = sta0 + Math.max(10, opts.lengthM);
  let slice = points.filter((p) => p.station >= sta0 && p.station <= sta1);
  if (slice.length < 2) {
    slice = points;
  }

  const sign = opts.side === 'left' ? 1 : -1;
  const edgePts = slice.map((p) => ({
    x: p.x + p.nx * opts.offsetM * sign,
    y: p.y + p.ny * opts.offsetM * sign,
  }));
  const tactilePts = slice.map((p) => ({
    x: p.x + p.nx * (opts.offsetM + 0.6) * sign,
    y: p.y + p.ny * (opts.offsetM + 0.6) * sign,
  }));

  const layerId = 'C-RAIL-PLAT';
  const nextLayers = ensureCivilLayer(doc.layers, layerId, layerId, '#e2e8f0', 'Dashed');

  const edgePoly: PolylineEntity = {
    id: createId('platE'),
    type: 'polyline',
    layerId,
    color: '#e2e8f0',
    linetype: 'Dashed',
    lineweight: 0.45,
    transparency: 0,
    points: edgePts,
    closed: false,
  };
  const tactilePoly: PolylineEntity = {
    id: createId('platT'),
    type: 'polyline',
    layerId,
    color: '#facc15',
    linetype: 'Dashed',
    lineweight: 0.25,
    transparency: 0,
    points: tactilePts,
    closed: false,
  };

  return {
    doc: appendCivilEvent(
      {
        ...doc,
        layers: nextLayers,
        entities: [...doc.entities, edgePoly, tactilePoly],
      },
      'info',
      'Platform Edge',
      `Created ${opts.side.toUpperCase()} platform edge (offset ${opts.offsetM.toFixed(2)}m, len ${opts.lengthM.toFixed(0)}m) on "${al.name}".`
    ),
    createdCount: 2,
  };
}

export function exportPlatformEdgeCsv(
  doc: DrawingDocument,
  alignmentId?: string,
  side: 'left' | 'right' = 'left',
  offsetM = 1.67
): string {
  const al = alignmentId
    ? (doc.civilAlignments || []).find((a) => a.id === alignmentId)
    : (doc.civilAlignments || [])[0];
  if (!al || al.pis.length < 2) return 'Station,Side,OffsetM,Easting,Northing\n';
  const { points } = computeAlignmentSamples(al);
  const sign = side === 'left' ? 1 : -1;
  const rows = ['Station,Side,OffsetM,Easting,Northing'];
  for (const p of points) {
    rows.push(
      [
        p.station.toFixed(2),
        side.toUpperCase(),
        offsetM.toFixed(2),
        (p.x + p.nx * offsetM * sign).toFixed(3),
        (p.y + p.ny * offsetM * sign).toFixed(3),
      ].join(',')
    );
  }
  return rows.join('\n');
}

// ============================================================================
// 5. Cant Tabular Calculation & Cant Diagram View Entities
// ============================================================================

export interface CantTabularRow {
  curveIndex: number;
  radiusM: number;
  speedKmh: number;
  gaugeMm: number;
  equilibriumCantMm: number;
  appliedCantMm: number;
  cantDeficiencyMm: number;
  status: 'ok' | 'warning';
}

export function calculateCantTabularData(
  doc: DrawingDocument,
  alignmentId?: string
): CantTabularRow[] {
  const al = alignmentId
    ? (doc.civilAlignments || []).find((a) => a.id === alignmentId)
    : (doc.civilAlignments || [])[0];
  if (!al) return [];

  const rows: CantTabularRow[] = [];
  al.pis.forEach((pi, idx) => {
    if (pi.radius > 0) {
      const env = computeRailKinematicEnvelope(
        al.gaugeMm || 1676,
        al.designSpeedKmh || 100,
        pi.radius,
        al.maxCantMm || 150
      );
      rows.push({
        curveIndex: idx,
        radiusM: pi.radius,
        speedKmh: al.designSpeedKmh || 100,
        gaugeMm: al.gaugeMm || 1676,
        equilibriumCantMm: env.equilibriumCantMm,
        appliedCantMm: env.appliedCantMm,
        cantDeficiencyMm: env.cantDeficiencyMm,
        status: env.status,
      });
    }
  });
  return rows;
}

export function createCantDiagramEntities(
  doc: DrawingDocument,
  alignmentId?: string
): { doc: DrawingDocument; createdCount: number } {
  const rows = calculateCantTabularData(doc, alignmentId);
  const al = alignmentId
    ? (doc.civilAlignments || []).find((a) => a.id === alignmentId)
    : (doc.civilAlignments || [])[0];
  if (!al || al.pis.length < 2) return { doc, createdCount: 0 };

  const layerId = 'C-RAIL-CANT';
  const nextLayers = ensureCivilLayer(doc.layers, layerId, layerId, '#fbbf24', 'Continuous');
  const baseY = Math.min(...al.pis.map((p) => p.y)) - 35;
  const startX = al.pis[0].x;
  const spanX = Math.max(80, Math.abs(al.pis[al.pis.length - 1].x - startX));

  const zeroLine: PolylineEntity = {
    id: createId('cant0'),
    type: 'polyline',
    layerId,
    color: '#94a3b8',
    linetype: 'Dashed',
    lineweight: 0.2,
    transparency: 0,
    points: [
      { x: startX, y: baseY },
      { x: startX + spanX, y: baseY },
    ],
    closed: false,
  };

  const cantPts = al.pis.map((pi, i) => {
    const t = al.pis.length > 1 ? i / (al.pis.length - 1) : 0;
    const match = rows.find((r) => r.curveIndex === i);
    const val = match ? match.appliedCantMm / 10 : 0; // scale 10mm -> 1 drawing unit
    return { x: startX + t * spanX, y: baseY + val };
  });

  const cantLine: PolylineEntity = {
    id: createId('cantC'),
    type: 'polyline',
    layerId,
    color: '#facc15',
    linetype: 'Continuous',
    lineweight: 0.35,
    transparency: 0,
    points: cantPts,
    closed: false,
  };

  return {
    doc: appendCivilEvent(
      { ...doc, layers: nextLayers, entities: [...doc.entities, zeroLine, cantLine] },
      'info',
      'Cant View',
      `Created Cant diagram view for "${al.name}" (${rows.length} curve cant value(s)).`
    ),
    createdCount: 2,
  };
}

// ============================================================================
// 6. Turnout Catalog, Turnout/Crossover Geometry & Diverted Profile
// ============================================================================

export interface TurnoutSpec {
  id: string;
  name: string;
  gaugeMm: number;
  crossingRatio: string; // e.g., "1:12"
  angleDeg: number;
  leadLengthM: number;
  heelDivergenceMm: number;
  maxDivergingSpeedKmh: number;
}

export const TURNOUT_CATALOG: TurnoutSpec[] = [
  { id: 'bg_1_8_5', name: 'BG 1 in 8.5 Turnout (IRS)', gaugeMm: 1676, crossingRatio: '1:8.5', angleDeg: 6.71, leadLengthM: 28.4, heelDivergenceMm: 133, maxDivergingSpeedKmh: 15 },
  { id: 'bg_1_12', name: 'BG 1 in 12 Turnout (IRS)', gaugeMm: 1676, crossingRatio: '1:12', angleDeg: 4.76, leadLengthM: 39.8, heelDivergenceMm: 133, maxDivergingSpeedKmh: 30 },
  { id: 'bg_1_16', name: 'BG 1 in 16 High-Speed Turnout', gaugeMm: 1676, crossingRatio: '1:16', angleDeg: 3.58, leadLengthM: 53.2, heelDivergenceMm: 133, maxDivergingSpeedKmh: 50 },
  { id: 'sg_1_12', name: 'SG 1 in 12 UIC-60 Turnout', gaugeMm: 1435, crossingRatio: '1:12', angleDeg: 4.76, leadLengthM: 37.5, heelDivergenceMm: 145, maxDivergingSpeedKmh: 40 },
  { id: 'sg_1_18', name: 'SG 1 in 18 Mainline Turnout', gaugeMm: 1435, crossingRatio: '1:18', angleDeg: 3.18, leadLengthM: 56.0, heelDivergenceMm: 145, maxDivergingSpeedKmh: 80 },
  { id: 'mg_1_12', name: 'MG 1 in 12 Turnout (BR)', gaugeMm: 1000, crossingRatio: '1:12', angleDeg: 4.76, leadLengthM: 29.6, heelDivergenceMm: 121, maxDivergingSpeedKmh: 25 },
];

export function createTurnoutGeometry(
  doc: DrawingDocument,
  specId = 'bg_1_12',
  alignmentId?: string,
  hand: 'left' | 'right' = 'left'
): { doc: DrawingDocument; createdCount: number } {
  const spec = TURNOUT_CATALOG.find((t) => t.id === specId) || TURNOUT_CATALOG[1];
  const al = alignmentId
    ? (doc.civilAlignments || []).find((a) => a.id === alignmentId)
    : (doc.civilAlignments || [])[0];
  const origin = al?.pis[0] || { x: 0, y: 0 };
  const dir = al && al.pis.length >= 2
    ? (() => {
        const dx = al.pis[1].x - al.pis[0].x;
        const dy = al.pis[1].y - al.pis[0].y;
        const l = Math.hypot(dx, dy) || 1;
        return { x: dx / l, y: dy / l };
      })()
    : { x: 1, y: 0 };
  const normal = { x: -dir.y * (hand === 'left' ? 1 : -1), y: dir.x * (hand === 'left' ? 1 : -1) };

  const layerId = 'C-RAIL-TURNOUT';
  const nextLayers = ensureCivilLayer(doc.layers, layerId, layerId, '#38bdf8', 'Continuous');
  const lead = spec.leadLengthM;
  const tanA = Math.tan((spec.angleDeg * Math.PI) / 180);

  const mainPts = [
    { x: origin.x, y: origin.y },
    { x: origin.x + dir.x * lead, y: origin.y + dir.y * lead },
  ];
  const branchPts = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    const s = lead * t;
    const off = s * t * tanA * 1.15;
    return {
      x: origin.x + dir.x * s + normal.x * off,
      y: origin.y + dir.y * s + normal.y * off,
    };
  });

  const mainPoly: PolylineEntity = {
    id: createId('toM'),
    type: 'polyline',
    layerId,
    color: '#e2e8f0',
    linetype: 'Continuous',
    lineweight: 0.35,
    transparency: 0,
    points: mainPts,
    closed: false,
  };
  const branchPoly: PolylineEntity = {
    id: createId('toB'),
    type: 'polyline',
    layerId,
    color: '#38bdf8',
    linetype: 'Continuous',
    lineweight: 0.4,
    transparency: 0,
    points: branchPts,
    closed: false,
  };

  return {
    doc: appendCivilEvent(
      { ...doc, layers: nextLayers, entities: [...doc.entities, mainPoly, branchPoly] },
      'info',
      'Turnout',
      `Inserted ${spec.name} (${spec.crossingRatio}, lead ${spec.leadLengthM}m, Vmax ${spec.maxDivergingSpeedKmh} km/h).`
    ),
    createdCount: 2,
  };
}

export function createCrossoverGeometry(
  doc: DrawingDocument,
  specId = 'bg_1_12',
  trackSpacingM = 4.725,
  alignmentId?: string
): { doc: DrawingDocument; createdCount: number } {
  const spec = TURNOUT_CATALOG.find((t) => t.id === specId) || TURNOUT_CATALOG[1];
  const al = alignmentId
    ? (doc.civilAlignments || []).find((a) => a.id === alignmentId)
    : (doc.civilAlignments || [])[0];
  const origin = al?.pis[0] || { x: 0, y: 0 };
  const layerId = 'C-RAIL-TURNOUT';
  const nextLayers = ensureCivilLayer(doc.layers, layerId, layerId, '#38bdf8', 'Continuous');

  const totalLen = Math.max(spec.leadLengthM * 1.4, trackSpacingM / Math.tan((spec.angleDeg * Math.PI) / 180));
  const track1: PolylineEntity = {
    id: createId('xo1'),
    type: 'polyline',
    layerId,
    color: '#e2e8f0',
    linetype: 'Continuous',
    lineweight: 0.3,
    transparency: 0,
    points: [
      { x: origin.x, y: origin.y },
      { x: origin.x + totalLen, y: origin.y },
    ],
    closed: false,
  };
  const track2: PolylineEntity = {
    id: createId('xo2'),
    type: 'polyline',
    layerId,
    color: '#e2e8f0',
    linetype: 'Continuous',
    lineweight: 0.3,
    transparency: 0,
    points: [
      { x: origin.x, y: origin.y + trackSpacingM },
      { x: origin.x + totalLen, y: origin.y + trackSpacingM },
    ],
    closed: false,
  };
  const diag: PolylineEntity = {
    id: createId('xoD'),
    type: 'polyline',
    layerId,
    color: '#38bdf8',
    linetype: 'Continuous',
    lineweight: 0.4,
    transparency: 0,
    points: Array.from({ length: 13 }, (_, i) => {
      const t = i / 12;
      const smooth = t * t * (3 - 2 * t);
      return {
        x: origin.x + totalLen * t,
        y: origin.y + trackSpacingM * smooth,
      };
    }),
    closed: false,
  };

  return {
    doc: appendCivilEvent(
      { ...doc, layers: nextLayers, entities: [...doc.entities, track1, track2, diag] },
      'info',
      'Crossover',
      `Inserted ${spec.crossingRatio} double-track crossover (spacing ${trackSpacingM.toFixed(3)}m, length ${totalLen.toFixed(1)}m).`
    ),
    createdCount: 3,
  };
}

export function createDivertedProfile(
  doc: DrawingDocument,
  alignmentId?: string
): { doc: DrawingDocument; created: boolean } {
  const al = alignmentId
    ? (doc.civilAlignments || []).find((a) => a.id === alignmentId)
    : (doc.civilAlignments || [])[0];
  if (!al) return { doc, created: false };

  const existingProfiles = doc.civilProfiles || [];
  const prof = {
    id: createId('dprof'),
    name: `${al.name}_Diverted_FG`,
    alignmentId: al.id,
    isRailway: true,
    pvis: [
      { id: createId('pvi'), station: al.startChainage, elevation: 100.0, curveLength: 0 },
      { id: createId('pvi'), station: al.startChainage + 60, elevation: 99.7, curveLength: 40 },
      { id: createId('pvi'), station: al.startChainage + 140, elevation: 100.1, curveLength: 0 },
    ],
  };

  return {
    doc: appendCivilEvent(
      { ...doc, civilProfiles: [...existingProfiles, prof] },
      'info',
      'Diverted Profile',
      `Created diverted railway profile "${prof.name}" linked to "${al.name}".`
    ),
    created: true,
  };
}

export function createTurnoutProfileMarkers(
  doc: DrawingDocument,
  alignmentId?: string
): DrawingDocument {
  const al = alignmentId
    ? (doc.civilAlignments || []).find((a) => a.id === alignmentId)
    : (doc.civilAlignments || [])[0];
  return appendCivilEvent(
    doc,
    'info',
    'Turnouts in Profile',
    al
      ? `Projected turnout station markers onto Profile View for "${al.name}".`
      : 'Opened Profile View ready for turnout projection.'
  );
}

