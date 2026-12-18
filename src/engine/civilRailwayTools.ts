import {
  add,
  createId,
  dist,
  normalize,
  perp,
  scaleVec,
  sub,
} from './math';
import type {
  AlignmentPiNode,
  CadEntity,
  CogoPointEntry,
  HorizontalAlignmentData,
  Layer,
  Point2D,
  PointEntity,
  PolylineEntity,
  TableEntity,
  TextEntity,
} from './types';

export interface CivilEntityStyleProps {
  layerId: string;
  color: string;
  linetype: 'BYLAYER' | 'Continuous' | 'Dashed' | 'Center' | 'Hidden' | 'Phantom' | 'DashDot';
  lineweight: number;
  transparency?: number;
}

export function ensureCivilLayer(
  layers: Layer[],
  id: string,
  name: string,
  color: string,
  linetype: Layer['linetype'] = 'Continuous'
): Layer[] {
  if (layers.some((l) => l.id === id || l.name.toUpperCase() === name.toUpperCase())) {
    return layers;
  }
  return [
    ...layers,
    {
      id,
      name,
      color,
      linetype,
      lineweight: 0.25,
      transparency: 0,
      visible: true,
      frozen: false,
      locked: false,
      plot: true,
    },
  ];
}

export function parseCogoPointsCsv(
  csvText: string,
  format: 'PNEZD' | 'PENZD' = 'PNEZD'
): CogoPointEntry[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));
  const results: CogoPointEntry[] = [];
  for (let i = 0; i < lines.length; i++) {
    const parts = lines[i].split(/[,\t;]+/).map((p) => p.trim());
    if (parts.length < 3) continue;
    const ptNum = Number(parts[0]);
    if (i === 0 && !Number.isFinite(ptNum)) continue; // skip header row
    const a = Number(parts[1]);
    const b = Number(parts[2]);
    const z = Number(parts[3] ?? 0);
    if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
    const northing = format === 'PNEZD' ? a : b;
    const easting = format === 'PNEZD' ? b : a;
    results.push({
      id: createId('cogo'),
      pointNumber: Number.isFinite(ptNum) ? ptNum : results.length + 1,
      easting,
      northing,
      elevation: Number.isFinite(z) ? z : 0,
      code: parts[4] || 'SURVEY',
    });
  }
  return results;
}

export function buildCogoPointEntities(
  points: CogoPointEntry[],
  textHeight = 1.5,
  scaleFactor = 1
): { layer: Layer; entities: CadEntity[] } {
  const layerId = 'C-SURVEY-PTS';
  const layer: Layer = {
    id: layerId,
    name: 'C-SURVEY-PTS',
    color: '#22c55e',
    linetype: 'Continuous',
    lineweight: 0.25,
    transparency: 0,
    visible: true,
    frozen: false,
    locked: false,
    plot: true,
  };
  const entities: CadEntity[] = [];
  for (const pt of points) {
    const pos = { x: pt.easting * scaleFactor, y: pt.northing * scaleFactor };
    const pEnt: PointEntity = {
      id: createId('pt'),
      type: 'point',
      layerId,
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      position: pos,
    };
    const labelEnt: TextEntity = {
      id: createId('txt'),
      type: 'text',
      layerId,
      color: '#a7f3d0',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      position: { x: pos.x + textHeight * 0.8, y: pos.y + textHeight * 0.5 },
      text: `${pt.pointNumber} (${pt.elevation.toFixed(2)}) ${pt.code}`.trim(),
      height: textHeight,
      rotation: 0,
      align: 'left',
      styleId: 'txt_standard',
    };
    entities.push(pEnt, labelEnt);
  }
  return { layer, entities };
}

export function formatChainageLabel(stationUnits: number): string {
  const sign = stationUnits < 0 ? '-' : '';
  const abs = Math.abs(stationUnits);
  const km = Math.floor(abs / 1000);
  const m = abs - km * 1000;
  return `${sign}${km}+${m.toFixed(0).padStart(3, '0')}`;
}

// Computes standard Euler clothoid spiral transition coordinates via numerical Simpson/trapezoid integration
function integrateClothoidPoint(s: number, radius: number, spiralLen: number): Point2D {
  if (spiralLen <= 1e-6 || radius <= 1e-6 || s <= 1e-9) {
    return { x: s, y: 0 };
  }
  const steps = 24;
  const ds = s / steps;
  let x = 0;
  let y = 0;
  const denom = 2 * radius * spiralLen;
  for (let i = 0; i < steps; i++) {
    const sMid = (i + 0.5) * ds;
    const theta = (sMid * sMid) / denom;
    x += Math.cos(theta) * ds;
    y += Math.sin(theta) * ds;
  }
  return { x, y };
}

export interface GeneratedAlignmentResult {
  alignment: HorizontalAlignmentData;
  centerlinePoints: Point2D[];
  totalLength: number;
  requiredCantMm: number;
  entities: CadEntity[];
  stationRows: Array<{ chainage: number; label: string; x: number; y: number; tangentDeg: number }>;
}

export function generateHorizontalAlignmentGeometry(
  pis: AlignmentPiNode[],
  options: {
    name?: string;
    startChainage?: number;
    stationInterval?: number;
    designSpeedKmh?: number;
    gaugeMm?: number;
    maxCantMm?: number;
    drawRails?: boolean;
    styleId?: string;
  } = {}
): GeneratedAlignmentResult {
  const name = options.name?.trim() || 'TRACK-CL-01';
  const startChainage = options.startChainage ?? 0;
  const stationInterval = Math.max(5, options.stationInterval ?? 50);
  const designSpeedKmh = Math.max(20, options.designSpeedKmh ?? 120);
  const gaugeMm = Math.max(600, options.gaugeMm ?? 1676);
  const maxCantMm = Math.max(0, options.maxCantMm ?? 165);

  const centerlinePoints: Point2D[] = [];
  const stationMarkers: Array<{ point: Point2D; normal: Point2D; text: string }> = [];

  if (pis.length < 2) {
    const fallback: HorizontalAlignmentData = {
      id: createId('align'),
      name,
      startChainage,
      stationInterval,
      designSpeedKmh,
      gaugeMm,
      maxCantMm,
      pis,
      createdAt: new Date().toISOString(),
    };
    return {
      alignment: fallback,
      centerlinePoints: pis.map((p) => ({ x: p.x, y: p.y })),
      totalLength: 0,
      requiredCantMm: 0,
      entities: [],
      stationRows: [],
    };
  }

  // Build smoothed centerline with clothoid spiral entry/exit + circular arc at interior PIs
  centerlinePoints.push({ x: pis[0].x, y: pis[0].y });
  let minRadius = Infinity;

  for (let i = 1; i < pis.length - 1; i++) {
    const prev = { x: pis[i - 1].x, y: pis[i - 1].y };
    const pi = pis[i];
    const next = { x: pis[i + 1].x, y: pis[i + 1].y };
    const r = Math.max(0, pi.radius);
    if (r > 0 && r < minRadius) minRadius = r;
    const ls = Math.max(0, pi.spiralLength);

    const vIn = sub(pi, prev);
    const vOut = sub(next, pi);
    const lenIn = Math.hypot(vIn.x, vIn.y);
    const lenOut = Math.hypot(vOut.x, vOut.y);
    if (lenIn < 1e-4 || lenOut < 1e-4 || r <= 1e-4) {
      centerlinePoints.push({ x: pi.x, y: pi.y });
      continue;
    }

    const uIn = normalize(vIn);
    const uOut = normalize(vOut);
    const dotVal = Math.max(-0.9999, Math.min(0.9999, uIn.x * uOut.x + uIn.y * uOut.y));
    const delta = Math.acos(dotVal);
    if (delta < 1e-4) {
      centerlinePoints.push({ x: pi.x, y: pi.y });
      continue;
    }
    const cross = uIn.x * uOut.y - uIn.y * uOut.x;
    const turnSign = cross >= 0 ? 1 : -1;

    const thetaS = ls > 0 ? Math.min(delta * 0.45, ls / (2 * r)) : 0;
    const effLs = thetaS > 0 ? 2 * r * thetaS : 0;
    const spiralEnd = integrateClothoidPoint(effLs, r, effLs);
    const shiftP = effLs > 0 ? spiralEnd.y - r * (1 - Math.cos(thetaS)) : 0;
    const spiralK = effLs > 0 ? spiralEnd.x - r * Math.sin(thetaS) : 0;
    const maxTangent = Math.min(lenIn, lenOut) * 0.45;
    const tangentDist = Math.min(
      maxTangent,
      (r + shiftP) * Math.tan(delta / 2) + spiralK
    );

    const ts = sub(pi, scaleVec(uIn, tangentDist));
    const st = add(pi, scaleVec(uOut, tangentDist));
    const nIn = { x: -uIn.y * turnSign, y: uIn.x * turnSign };
    const nOut = { x: -uOut.y * turnSign, y: uOut.x * turnSign };

    centerlinePoints.push(ts);
    stationMarkers.push({ point: ts, normal: nIn, text: effLs > 0 ? 'TS' : 'PC' });

    // Entry clothoid spiral TS -> SC
    if (effLs > 1e-3) {
      const spSteps = 10;
      for (let sIdx = 1; sIdx <= spSteps; sIdx++) {
        const s = (effLs * sIdx) / spSteps;
        const local = integrateClothoidPoint(s, r, effLs);
        centerlinePoints.push(add(add(ts, scaleVec(uIn, local.x)), scaleVec(nIn, local.y)));
      }
      stationMarkers.push({
        point: centerlinePoints[centerlinePoints.length - 1],
        normal: nIn,
        text: 'SC',
      });
    }

    // Circular arc portion SC -> CS
    const arcCenter = add(ts, add(scaleVec(uIn, spiralK), scaleVec(nIn, r + shiftP)));
    const arcSweep = Math.max(0, delta - 2 * thetaS);
    if (arcSweep > 1e-3) {
      const scPt = centerlinePoints[centerlinePoints.length - 1];
      const baseAngle = Math.atan2(scPt.y - arcCenter.y, scPt.x - arcCenter.x);
      const arcSteps = Math.max(8, Math.ceil((arcSweep * 180) / Math.PI / 5));
      for (let aIdx = 1; aIdx <= arcSteps; aIdx++) {
        const ang = baseAngle + turnSign * ((arcSweep * aIdx) / arcSteps);
        centerlinePoints.push({
          x: arcCenter.x + r * Math.cos(ang),
          y: arcCenter.y + r * Math.sin(ang),
        });
      }
    }

    // Exit clothoid spiral CS -> ST (reverse integration from ST inward)
    if (effLs > 1e-3) {
      const exitPts: Point2D[] = [];
      const uBack = scaleVec(uOut, -1);
      const spSteps = 10;
      for (let sIdx = spSteps - 1; sIdx >= 1; sIdx--) {
        const s = (effLs * sIdx) / spSteps;
        const local = integrateClothoidPoint(s, r, effLs);
        exitPts.push(add(add(st, scaleVec(uBack, local.x)), scaleVec(nOut, local.y)));
      }
      stationMarkers.push({
        point: centerlinePoints[centerlinePoints.length - 1],
        normal: nOut,
        text: 'CS',
      });
      centerlinePoints.push(...exitPts);
    }

    centerlinePoints.push(st);
    stationMarkers.push({ point: st, normal: nOut, text: effLs > 0 ? 'ST' : 'PT' });
  }

  const lastPi = pis[pis.length - 1];
  centerlinePoints.push({ x: lastPi.x, y: lastPi.y });

  // Compute cumulative arc length + uniform chainage ticks
  let totalLength = 0;
  const stationRows: GeneratedAlignmentResult['stationRows'] = [];
  let nextStation = startChainage;

  const pushStation = (pt: Point2D, dir: Point2D, ch: number) => {
    const nrm = perp(normalize(dir));
    stationMarkers.push({
      point: pt,
      normal: nrm,
      text: `CH ${formatChainageLabel(ch)}`,
    });
    stationRows.push({
      chainage: ch,
      label: formatChainageLabel(ch),
      x: pt.x,
      y: pt.y,
      tangentDeg: (Math.atan2(dir.y, dir.x) * 180) / Math.PI,
    });
  };

  if (centerlinePoints.length >= 2) {
    pushStation(centerlinePoints[0], sub(centerlinePoints[1], centerlinePoints[0]), startChainage);
    nextStation = startChainage + stationInterval;
  }

  for (let i = 0; i < centerlinePoints.length - 1; i++) {
    const a = centerlinePoints[i];
    const b = centerlinePoints[i + 1];
    const segLen = dist(a, b);
    if (segLen < 1e-6) continue;
    const prevChain = startChainage + totalLength;
    const nextChain = prevChain + segLen;
    const dir = sub(b, a);
    while (nextStation <= nextChain + 1e-6) {
      const t = (nextStation - prevChain) / segLen;
      const pt = { x: a.x + dir.x * t, y: a.y + dir.y * t };
      pushStation(pt, dir, nextStation);
      nextStation += stationInterval;
    }
    totalLength += segLen;
  }

  // Theoretical superelevation cant formula: e = (G * v^2) / (g * R) in mm
  const speedMs = designSpeedKmh / 3.6;
  const rawCant =
    Number.isFinite(minRadius) && minRadius > 0
      ? (gaugeMm * speedMs * speedMs) / (9.81 * minRadius)
      : 0;
  const requiredCantMm = Math.min(maxCantMm, Number(rawCant.toFixed(1)));

  const entities: CadEntity[] = [];
  const clId = createId('cl');
  const clPoly: PolylineEntity = {
    id: clId,
    type: 'polyline',
    layerId: 'C-ALIGN-CL',
    color: '#ef4444',
    linetype: 'Center',
    lineweight: 0.35,
    transparency: 0,
    points: centerlinePoints,
    closed: false,
  };
  entities.push(clPoly);

  // Parallel track rails or carriageway edges
  if (options.drawRails !== false) {
    const halfGauge = (gaugeMm / 1000) * 0.5;
    for (const side of [-1, 1]) {
      const offsetPts: Point2D[] = [];
      for (let i = 0; i < centerlinePoints.length; i++) {
        const pPrev = centerlinePoints[Math.max(0, i - 1)];
        const pNext = centerlinePoints[Math.min(centerlinePoints.length - 1, i + 1)];
        const dir = normalize(sub(pNext, pPrev));
        const n = perp(dir);
        offsetPts.push(add(centerlinePoints[i], scaleVec(n, side * halfGauge)));
      }
      entities.push({
        id: createId('rail'),
        type: 'polyline',
        layerId: 'C-TRACK-RAIL',
        color: '#38bdf8',
        linetype: 'Continuous',
        lineweight: 0.25,
        transparency: 0,
        points: offsetPts,
        closed: false,
      });
    }
  }

  // Station ticks + chainage labels
  const tickHalf = Math.max(0.6, stationInterval * 0.04);
  const txtHeight = Math.max(0.8, stationInterval * 0.045);
  for (const mk of stationMarkers) {
    entities.push({
      id: createId('tick'),
      type: 'line',
      layerId: 'C-ALIGN-STA',
      color: '#f59e0b',
      linetype: 'Continuous',
      lineweight: 0.18,
      transparency: 0,
      p1: sub(mk.point, scaleVec(mk.normal, tickHalf)),
      p2: add(mk.point, scaleVec(mk.normal, tickHalf)),
    });
    entities.push({
      id: createId('sta'),
      type: 'text',
      layerId: 'C-ALIGN-STA',
      color: '#fde68a',
      linetype: 'Continuous',
      lineweight: -1,
      transparency: 0,
      position: add(mk.point, scaleVec(mk.normal, tickHalf * 1.4)),
      text: mk.text,
      height: txtHeight,
      rotation: (Math.atan2(mk.normal.y, mk.normal.x) * 180) / Math.PI,
      align: 'left',
      styleId: options.styleId || 'txt_standard',
    });
  }

  const alignment: HorizontalAlignmentData = {
    id: createId('align'),
    name,
    startChainage,
    stationInterval,
    designSpeedKmh,
    gaugeMm,
    maxCantMm,
    pis,
    entityIds: entities.map((e) => e.id),
    createdAt: new Date().toISOString(),
  };

  return {
    alignment,
    centerlinePoints,
    totalLength: Number(totalLength.toFixed(3)),
    requiredCantMm,
    entities,
    stationRows,
  };
}

export interface ProfileStationInput {
  chainage: number;
  existingElev: number;
  designElev: number;
  roadbedWidth?: number;
  sideSlopeRatio?: number;
}

export interface EarthworkVolumeResult {
  totalCutVolume: number;
  totalFillVolume: number;
  netVolume: number;
  rows: Array<{
    chainage: number;
    label: string;
    existingElev: number;
    designElev: number;
    cutDepth: number;
    fillDepth: number;
    cutArea: number;
    fillArea: number;
    cutVolume: number;
    fillVolume: number;
  }>;
  entities: CadEntity[];
}

export function generateProfileAndEarthwork(
  stations: ProfileStationInput[],
  origin: Point2D,
  options: {
    horizontalScale?: number;
    verticalExaggeration?: number;
    styleId?: string;
  } = {}
): EarthworkVolumeResult {
  const sorted = [...stations].sort((a, b) => a.chainage - b.chainage);
  const hScale = options.horizontalScale ?? 1;
  const vExag = options.verticalExaggeration ?? 5;
  const entities: CadEntity[] = [];

  if (sorted.length < 2) {
    return { totalCutVolume: 0, totalFillVolume: 0, netVolume: 0, rows: [], entities };
  }

  const minCh = sorted[0].chainage;
  const maxCh = sorted[sorted.length - 1].chainage;
  const allElevs = sorted.flatMap((s) => [s.existingElev, s.designElev]);
  const datum = Math.floor(Math.min(...allElevs) - 2);
  const maxElev = Math.ceil(Math.max(...allElevs) + 3);

  const profW = Math.max(40, (maxCh - minCh) * hScale);
  const profH = Math.max(20, (maxElev - datum) * vExag);

  // Outer profile grid box
  entities.push({
    id: createId('pbox'),
    type: 'rect',
    layerId: 'C-PROFILE',
    color: '#94a3b8',
    linetype: 'Continuous',
    lineweight: 0.25,
    transparency: 0,
    p1: { x: origin.x, y: origin.y },
    p2: { x: origin.x + profW, y: origin.y + profH },
  });

  // Datum & horizontal elevation lines
  const elevStep = Math.max(1, Math.round((maxElev - datum) / 5));
  for (let el = datum; el <= maxElev; el += elevStep) {
    const y = origin.y + (el - datum) * vExag;
    entities.push({
      id: createId('pgrid'),
      type: 'line',
      layerId: 'C-PROFILE',
      color: '#475569',
      linetype: 'Dashed',
      lineweight: 0.13,
      transparency: 0,
      p1: { x: origin.x, y },
      p2: { x: origin.x + profW, y },
    });
    entities.push({
      id: createId('pelv'),
      type: 'text',
      layerId: 'C-PROFILE',
      color: '#cbd5e1',
      linetype: 'Continuous',
      lineweight: -1,
      transparency: 0,
      position: { x: origin.x - 14, y },
      text: `${el.toFixed(1)}m`,
      height: 1.6,
      rotation: 0,
      align: 'left',
      styleId: options.styleId || 'txt_standard',
    });
  }

  const egPts: Point2D[] = [];
  const fgPts: Point2D[] = [];
  const rows: EarthworkVolumeResult['rows'] = [];
  let totalCutVolume = 0;
  let totalFillVolume = 0;

  for (let i = 0; i < sorted.length; i++) {
    const s = sorted[i];
    const x = origin.x + (s.chainage - minCh) * hScale;
    egPts.push({ x, y: origin.y + (s.existingElev - datum) * vExag });
    fgPts.push({ x, y: origin.y + (s.designElev - datum) * vExag });

    const diff = s.existingElev - s.designElev;
    const cutDepth = diff > 0 ? diff : 0;
    const fillDepth = diff < 0 ? -diff : 0;
    const bw = s.roadbedWidth ?? 8;
    const slope = s.sideSlopeRatio ?? 1.5;
    // Trapezoidal cross-section area A = h * (b + z*h)
    const cutArea = cutDepth > 0 ? cutDepth * (bw + slope * cutDepth) : 0;
    const fillArea = fillDepth > 0 ? fillDepth * (bw + slope * fillDepth) : 0;

    let cutVol = 0;
    let fillVol = 0;
    if (i > 0) {
      const prevRow = rows[i - 1];
      const deltaCh = Math.max(0, s.chainage - prevRow.chainage);
      cutVol = ((prevRow.cutArea + cutArea) / 2) * deltaCh;
      fillVol = ((prevRow.fillArea + fillArea) / 2) * deltaCh;
      totalCutVolume += cutVol;
      totalFillVolume += fillVol;
    }

    rows.push({
      chainage: s.chainage,
      label: formatChainageLabel(s.chainage),
      existingElev: s.existingElev,
      designElev: s.designElev,
      cutDepth: Number(cutDepth.toFixed(2)),
      fillDepth: Number(fillDepth.toFixed(2)),
      cutArea: Number(cutArea.toFixed(2)),
      fillArea: Number(fillArea.toFixed(2)),
      cutVolume: Number(cutVol.toFixed(1)),
      fillVolume: Number(fillVol.toFixed(1)),
    });

    entities.push({
      id: createId('psta'),
      type: 'text',
      layerId: 'C-PROFILE',
      color: '#cbd5e1',
      linetype: 'Continuous',
      lineweight: -1,
      transparency: 0,
      position: { x, y: origin.y - 3.5 },
      text: formatChainageLabel(s.chainage),
      height: 1.5,
      rotation: 0,
      align: 'center',
      styleId: options.styleId || 'txt_standard',
    });
  }

  // Existing ground polyline (dashed brown/amber) & Design grade line (cyan)
  entities.push({
    id: createId('peg'),
    type: 'polyline',
    layerId: 'C-PROFILE',
    color: '#d97706',
    linetype: 'Dashed',
    lineweight: 0.25,
    transparency: 0,
    points: egPts,
    closed: false,
  });
  entities.push({
    id: createId('pfg'),
    type: 'polyline',
    layerId: 'C-PROFILE',
    color: '#38bdf8',
    linetype: 'Continuous',
    lineweight: 0.35,
    transparency: 0,
    points: fgPts,
    closed: false,
  });

  // Earthwork Cut / Fill Schedule Table directly beneath profile
  const tableHeader = ['CHAINAGE', 'EXIST EL', 'DESIGN EL', 'CUT AREA', 'FILL AREA', 'CUT VOL', 'FILL VOL'];
  const tableRows = rows.map((r) => [
    r.label,
    r.existingElev.toFixed(2),
    r.designElev.toFixed(2),
    r.cutArea.toFixed(2),
    r.fillArea.toFixed(2),
    r.cutVolume.toFixed(1),
    r.fillVolume.toFixed(1),
  ]);
  tableRows.push([
    'TOTAL',
    '-',
    '-',
    '-',
    '-',
    totalCutVolume.toFixed(1),
    totalFillVolume.toFixed(1),
  ]);
  const allRows = [tableHeader, ...tableRows];
  const table: TableEntity = {
    id: createId('ewtbl'),
    type: 'table',
    layerId: 'C-EARTHWORK',
    color: '#e2e8f0',
    linetype: 'Continuous',
    lineweight: 0.18,
    transparency: 0,
    position: { x: origin.x, y: origin.y - 10 },
    rows: allRows.length,
    cols: tableHeader.length,
    rowHeights: allRows.map((_, idx) => (idx === 0 ? 5.5 : 4.2)),
    colWidths: [18, 16, 16, 16, 16, 18, 18],
    cells: allRows,
    textHeight: 1.5,
    headerRow: true,
    headerFillColor: '#1e293b',
  };
  entities.push(table);

  return {
    totalCutVolume: Number(totalCutVolume.toFixed(2)),
    totalFillVolume: Number(totalFillVolume.toFixed(2)),
    netVolume: Number((totalCutVolume - totalFillVolume).toFixed(2)),
    rows,
    entities,
  };
}
