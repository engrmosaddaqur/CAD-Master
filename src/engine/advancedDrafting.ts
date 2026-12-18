import {
  add,
  breakEntityAtPoint,
  createId,
  degToRad,
  dist,
  explodeEntity,
  extractClosedEntityPolygon,
  getEntityBBox,
  getEntitySegments,
  getSplinePoints,
  normalize,
  polarPoint,
  radToDeg,
  rotateEntity,
  scaleEntity,
  scaleVec,
  sub,
  translateEntity,
} from './math';
import { tessellatePolylinePoints } from './drawingTools';
import { generateMultiLayoutVectorPdf, generateVectorPdf } from './pdfPrint';
import type {
  ArcEntity,
  BlockDefinition,
  BlockRefEntity,
  CadEntity,
  CircleEntity,
  DimensionEntity,
  DrawingDocument,
  LineEntity,
  LinetypeName,
  PageSetup,
  PaperViewport,
  Point2D,
  PointEntity,
  PolylineEntity,
  SplineEntity,
  TextEntity,
} from './types';

export interface EntityBaseStyle {
  layerId: string;
  color: string;
  linetype: LinetypeName | 'BYLAYER' | 'BYBLOCK';
  lineweight: number;
  transparency: number;
}

// 1. DONUT (closed ring polyline)
export function buildDonutEntity(
  center: Point2D,
  insideDiameter: number,
  outsideDiameter: number,
  style: EntityBaseStyle
): PolylineEntity {
  const id = Math.max(0, insideDiameter);
  const od = Math.max(id + 1, outsideDiameter);
  const midR = (id + od) / 4;
  const width = Math.max(1, (od - id) / 2);
  return {
    id: createId('donut'),
    type: 'polyline',
    ...style,
    points: [
      { x: center.x - midR, y: center.y },
      { x: center.x + midR, y: center.y },
    ],
    bulges: [1, 1],
    widths: [
      { start: width, end: width },
      { start: width, end: width },
    ],
    closed: true,
    filled: insideDiameter <= 0.01,
  };
}

// 2. SOLID (2D filled bowtie-safe quadrilateral/triangle)
export function build2DSolidEntity(
  corners: Point2D[],
  style: EntityBaseStyle
): PolylineEntity {
  let ordered = corners;
  if (corners.length >= 4) {
    // AutoCAD SOLID enters corners 1, 2, 3, 4 (3 & 4 swapped if bowtie)
    const [p1, p2, p3, p4] = corners;
    ordered = [p1, p2, p4, p3];
  }
  return {
    id: createId('solid'),
    type: 'polyline',
    ...style,
    points: ordered,
    closed: true,
    filled: true,
  };
}

// Helper to sample points evenly along any open or closed curve
function getCurveSamplePolyline(ent: CadEntity): { pts: Point2D[]; closed: boolean } {
  if (ent.type === 'line') return { pts: [ent.p1, ent.p2], closed: false };
  if (ent.type === 'polyline') {
    const pts = ent.bulges?.some((b) => Math.abs(b) > 1e-5)
      ? tessellatePolylinePoints(ent.points, ent.bulges, ent.closed, 16)
      : ent.points;
    return { pts, closed: ent.closed };
  }
  if (ent.type === 'spline') return { pts: getSplinePoints(ent, 16), closed: ent.closed };
  if (ent.type === 'circle') {
    const pts: Point2D[] = [];
    for (let i = 0; i < 64; i++) {
      pts.push(polarPoint(ent.center, ent.radius, (i * Math.PI * 2) / 64));
    }
    return { pts, closed: true };
  }
  if (ent.type === 'arc') {
    let sweep = ent.endAngle - ent.startAngle;
    if (sweep <= 0) sweep += Math.PI * 2;
    const steps = 48;
    const pts: Point2D[] = [];
    for (let i = 0; i <= steps; i++) {
      pts.push(polarPoint(ent.center, ent.radius, ent.startAngle + (sweep * i) / steps));
    }
    return { pts, closed: false };
  }
  const poly = extractClosedEntityPolygon(ent);
  if (poly && poly.length >= 3) return { pts: poly, closed: true };
  const segs = getEntitySegments(ent);
  if (segs.length > 0) {
    return { pts: [segs[0][0], ...segs.map((s) => s[1])], closed: false };
  }
  return { pts: [], closed: false };
}

export function sampleCurveAtDistances(
  ent: CadEntity,
  distances: number[]
): Array<{ point: Point2D; tangentAngleDeg: number }> {
  const { pts, closed } = getCurveSamplePolyline(ent);
  if (pts.length < 2) return [];
  const loopPts = closed ? [...pts, pts[0]] : pts;
  const cum: number[] = [0];
  for (let i = 0; i < loopPts.length - 1; i++) {
    cum.push(cum[cum.length - 1] + dist(loopPts[i], loopPts[i + 1]));
  }
  const totalLen = cum[cum.length - 1];
  if (totalLen < 1e-6) return [];

  const samples: Array<{ point: Point2D; tangentAngleDeg: number }> = [];
  for (const rawD of distances) {
    const d = Math.max(0, Math.min(totalLen, rawD));
    let segIdx = 0;
    while (segIdx < loopPts.length - 2 && cum[segIdx + 1] < d) segIdx++;
    const segStart = cum[segIdx];
    const segLen = Math.max(1e-9, cum[segIdx + 1] - segStart);
    const t = Math.max(0, Math.min(1, (d - segStart) / segLen));
    const a = loopPts[segIdx];
    const b = loopPts[segIdx + 1];
    samples.push({
      point: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t },
      tangentAngleDeg: radToDeg(Math.atan2(b.y - a.y, b.x - a.x)),
    });
  }
  return samples;
}

export function getCurveTotalLength(ent: CadEntity): number {
  const { pts, closed } = getCurveSamplePolyline(ent);
  if (pts.length < 2) return 0;
  const loopPts = closed ? [...pts, pts[0]] : pts;
  let len = 0;
  for (let i = 0; i < loopPts.length - 1; i++) len += dist(loopPts[i], loopPts[i + 1]);
  return len;
}

// 3. DIVIDE & MEASURE
export function divideEntityBySegments(
  ent: CadEntity,
  segmentsCount: number,
  style: EntityBaseStyle
): PointEntity[] {
  const count = Math.max(2, Math.min(500, Math.round(segmentsCount)));
  const total = getCurveTotalLength(ent);
  if (total <= 1e-6) return [];
  const step = total / count;
  const distances: number[] = [];
  for (let i = 1; i < count; i++) distances.push(i * step);
  return sampleCurveAtDistances(ent, distances).map((s) => ({
    id: createId('pt'),
    type: 'point',
    ...style,
    position: s.point,
  }));
}

export function measureEntityBySpacing(
  ent: CadEntity,
  spacing: number,
  style: EntityBaseStyle
): PointEntity[] {
  const total = getCurveTotalLength(ent);
  const step = Math.max(0.01, spacing);
  if (total < step) return [];
  const distances: number[] = [];
  for (let d = step; d < total - 1e-6 && distances.length < 500; d += step) {
    distances.push(d);
  }
  return sampleCurveAtDistances(ent, distances).map((s) => ({
    id: createId('pt'),
    type: 'point',
    ...style,
    position: s.point,
  }));
}

// 4. PEDIT (Polyline Edit: Open/Close, Constant Width, Spline Smooth, Decurve, Reverse)
export type PeditOperation =
  | { kind: 'toggle_close' }
  | { kind: 'set_width'; width: number }
  | { kind: 'taper_width'; startWidth: number; endWidth: number }
  | { kind: 'spline_smooth' }
  | { kind: 'decurve' }
  | { kind: 'reverse' };

export function applyPeditToEntity(
  ent: CadEntity,
  op: PeditOperation
): CadEntity | null {
  let poly: PolylineEntity | null = null;
  if (ent.type === 'polyline') {
    poly = { ...ent, points: [...ent.points] };
  } else if (ent.type === 'line') {
    poly = {
      id: ent.id,
      type: 'polyline',
      layerId: ent.layerId,
      color: ent.color,
      linetype: ent.linetype,
      lineweight: ent.lineweight,
      transparency: ent.transparency,
      points: [ent.p1, ent.p2],
      closed: false,
    };
  } else if (ent.type === 'rect' || ent.type === 'polygon') {
    const pts = extractClosedEntityPolygon(ent);
    if (pts) {
      poly = {
        id: ent.id,
        type: 'polyline',
        layerId: ent.layerId,
        color: ent.color,
        linetype: ent.linetype,
        lineweight: ent.lineweight,
        transparency: ent.transparency,
        points: pts,
        closed: true,
      };
    }
  }
  if (!poly) return null;

  switch (op.kind) {
    case 'toggle_close':
      return { ...poly, closed: !poly.closed };
    case 'set_width': {
      const w = Math.max(0, op.width);
      return {
        ...poly,
        widths: poly.points.map(() => ({ start: w, end: w })),
      };
    }
    case 'taper_width':
      return {
        ...poly,
        widths: poly.points.map(() => ({
          start: Math.max(0, op.startWidth),
          end: Math.max(0, op.endWidth),
        })),
      };
    case 'spline_smooth': {
      const smoothed = getSplinePoints(
        { ...poly, type: 'spline', controlPoints: poly.points },
        4
      );
      return { ...poly, points: smoothed, bulges: undefined };
    }
    case 'decurve':
      return { ...poly, bulges: undefined };
    case 'reverse':
      return {
        ...poly,
        points: [...poly.points].reverse(),
        bulges: poly.bulges ? [...poly.bulges].reverse().map((b) => -b) : undefined,
        widths: poly.widths
          ? [...poly.widths].reverse().map((w) => ({ start: w.end, end: w.start }))
          : undefined,
      };
  }
}

// 5. SPLINEDIT (Fit/CV toggle, Close, Refine midpoint, Reverse)
export type SplineditOperation =
  | { kind: 'toggle_close' }
  | { kind: 'toggle_fit_cv' }
  | { kind: 'refine' }
  | { kind: 'reverse' };

export function applySplineditToEntity(
  ent: SplineEntity,
  op: SplineditOperation
): SplineEntity {
  switch (op.kind) {
    case 'toggle_close':
      return { ...ent, closed: !ent.closed };
    case 'toggle_fit_cv':
      return {
        ...ent,
        fitPoints: ent.fitPoints || [...ent.controlPoints],
        useFitPoints: !ent.useFitPoints,
      };
    case 'refine': {
      const refined: Point2D[] = [];
      for (let i = 0; i < ent.controlPoints.length; i++) {
        refined.push(ent.controlPoints[i]);
        if (i < ent.controlPoints.length - 1) {
          const a = ent.controlPoints[i];
          const b = ent.controlPoints[i + 1];
          refined.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
        }
      }
      return { ...ent, controlPoints: refined };
    }
    case 'reverse':
      return {
        ...ent,
        controlPoints: [...ent.controlPoints].reverse(),
        fitPoints: ent.fitPoints ? [...ent.fitPoints].reverse() : undefined,
      };
  }
}

// 6. PATH ARRAY (ARRAYPATH) & POLAR ARRAY
export function buildPathArrayEntities(
  sources: CadEntity[],
  pathEnt: CadEntity,
  count: number,
  alignItems = true
): CadEntity[] {
  if (!sources.length) return [];
  const totalLen = getCurveTotalLength(pathEnt);
  if (totalLen < 1e-6) return [];
  const n = Math.max(2, Math.min(200, Math.round(count)));
  const distances: number[] = [];
  for (let i = 0; i < n; i++) {
    distances.push((totalLen * i) / Math.max(1, n - 1));
  }
  const samples = sampleCurveAtDistances(pathEnt, distances);
  if (!samples.length) return [];

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of sources) {
    const bb = getEntityBBox(s);
    minX = Math.min(minX, bb.minX);
    minY = Math.min(minY, bb.minY);
    maxX = Math.max(maxX, bb.maxX);
    maxY = Math.max(maxY, bb.maxY);
  }
  const srcCenter = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
  const baseAngle = samples[0].tangentAngleDeg;

  const clones: CadEntity[] = [];
  for (let i = 1; i < samples.length; i++) {
    const smp = samples[i];
    const delta = sub(smp.point, srcCenter);
    for (const src of sources) {
      let cloned: CadEntity = { ...translateEntity(src, delta), id: createId('pa') };
      if (alignItems) {
        cloned = rotateEntity(cloned, smp.point, smp.tangentAngleDeg - baseAngle);
      }
      clones.push(cloned);
    }
  }
  return clones;
}

export function buildPolarArrayEntities(
  sources: CadEntity[],
  center: Point2D,
  count: number,
  fillAngleDeg = 360,
  rotateItems = true
): CadEntity[] {
  const n = Math.max(2, Math.min(200, Math.round(count)));
  const stepDeg =
    Math.abs(fillAngleDeg - 360) < 0.01
      ? 360 / n
      : fillAngleDeg / Math.max(1, n - 1);
  const out: CadEntity[] = [];
  for (let i = 1; i < n; i++) {
    const ang = stepDeg * i;
    for (const src of sources) {
      if (rotateItems) {
        out.push({ ...rotateEntity(src, center, ang), id: createId('pol') });
      } else {
        const bb = getEntityBBox(src);
        const c = { x: (bb.minX + bb.maxX) / 2, y: (bb.minY + bb.maxY) / 2 };
        const rad = degToRad(ang);
        const rc = {
          x: center.x + (c.x - center.x) * Math.cos(rad) - (c.y - center.y) * Math.sin(rad),
          y: center.y + (c.x - center.x) * Math.sin(rad) + (c.y - center.y) * Math.cos(rad),
        };
        out.push({ ...translateEntity(src, sub(rc, c)), id: createId('pol') });
      }
    }
  }
  return out;
}

// 7. BLEND CURVES (smooth G1 spline bridging nearest endpoints of 2 open curves)
function getOpenCurveEnds(ent: CadEntity): Array<{ pt: Point2D; outwardDir: Point2D }> {
  if (ent.type === 'line') {
    const d = normalize(sub(ent.p2, ent.p1));
    return [
      { pt: ent.p1, outwardDir: scaleVec(d, -1) },
      { pt: ent.p2, outwardDir: d },
    ];
  }
  if (ent.type === 'polyline' && !ent.closed && ent.points.length >= 2) {
    const n = ent.points.length;
    return [
      { pt: ent.points[0], outwardDir: normalize(sub(ent.points[0], ent.points[1])) },
      { pt: ent.points[n - 1], outwardDir: normalize(sub(ent.points[n - 1], ent.points[n - 2])) },
    ];
  }
  if (ent.type === 'spline' && !ent.closed && ent.controlPoints.length >= 2) {
    const pts = ent.controlPoints;
    const n = pts.length;
    return [
      { pt: pts[0], outwardDir: normalize(sub(pts[0], pts[1])) },
      { pt: pts[n - 1], outwardDir: normalize(sub(pts[n - 1], pts[n - 2])) },
    ];
  }
  if (ent.type === 'arc') {
    const p1 = polarPoint(ent.center, ent.radius, ent.startAngle);
    const p2 = polarPoint(ent.center, ent.radius, ent.endAngle);
    return [
      { pt: p1, outwardDir: { x: Math.sin(ent.startAngle), y: -Math.cos(ent.startAngle) } },
      { pt: p2, outwardDir: { x: -Math.sin(ent.endAngle), y: Math.cos(ent.endAngle) } },
    ];
  }
  return [];
}

export function buildBlendCurveBetweenEntities(
  e1: CadEntity,
  e2: CadEntity,
  style: EntityBaseStyle
): SplineEntity | null {
  const ends1 = getOpenCurveEnds(e1);
  const ends2 = getOpenCurveEnds(e2);
  if (!ends1.length || !ends2.length) return null;

  let bestA = ends1[0];
  let bestB = ends2[0];
  let bestD = Infinity;
  for (const a of ends1) {
    for (const b of ends2) {
      const d = dist(a.pt, b.pt);
      if (d < bestD) {
        bestD = d;
        bestA = a;
        bestB = b;
      }
    }
  }
  const handle = Math.max(10, bestD * 0.35);
  return {
    id: createId('blend'),
    type: 'spline',
    ...style,
    controlPoints: [
      bestA.pt,
      add(bestA.pt, scaleVec(bestA.outwardDir, handle)),
      add(bestB.pt, scaleVec(bestB.outwardDir, handle)),
      bestB.pt,
    ],
    closed: false,
  };
}

// 8. CHSPACE (Model Space <-> Paper Space Viewport coordinate transform)
export function changeSpaceEntities(
  doc: DrawingDocument,
  targetIds: Set<string>
): { ok: boolean; doc: DrawingDocument; movedCount: number; message: string } {
  const activeLayout = doc.layouts.find((l) => l.id === doc.activeLayoutId);
  if (!activeLayout) return { ok: false, doc, movedCount: 0, message: 'No active layout found.' };

  if (activeLayout.isModel) {
    const paperLayout = doc.layouts.find((l) => !l.isModel && l.viewports.length > 0);
    if (!paperLayout) {
      return { ok: false, doc, movedCount: 0, message: 'Create a Paper Space viewport first before moving Model objects.' };
    }
    const vp = paperLayout.viewports[0];
    const moving = doc.entities.filter((e) => targetIds.has(e.id));
    if (!moving.length) return { ok: false, doc, movedCount: 0, message: 'Select objects first for CHSPACE.' };

    const paperCenter = { x: vp.x + vp.width / 2, y: vp.y + vp.height / 2 };
    const converted = moving.map((e) => {
      const shifted = translateEntity(e, scaleVec(vp.modelCenter, -1));
      const scaled = scaleEntity(shifted, { x: 0, y: 0 }, vp.modelScale);
      return translateEntity(scaled, paperCenter);
    });

    return {
      ok: true,
      movedCount: converted.length,
      message: `Moved ${converted.length} object(s) from Model Space to ${paperLayout.name}.`,
      doc: {
        ...doc,
        entities: doc.entities.filter((e) => !targetIds.has(e.id)),
        layouts: doc.layouts.map((l) =>
          l.id === paperLayout.id
            ? { ...l, paperEntities: [...(l.paperEntities || []), ...converted] }
            : l
        ),
      },
    };
  }

  const vp: PaperViewport | undefined = activeLayout.viewports[0];
  if (!vp || vp.modelScale <= 0) {
    return { ok: false, doc, movedCount: 0, message: 'Active Paper Space needs a viewport for CHSPACE.' };
  }
  const paperEnts = activeLayout.paperEntities || [];
  const moving = paperEnts.filter((e) => targetIds.has(e.id));
  if (!moving.length) return { ok: false, doc, movedCount: 0, message: 'Select Paper Space objects first for CHSPACE.' };

  const paperCenter = { x: vp.x + vp.width / 2, y: vp.y + vp.height / 2 };
  const invScale = 1 / vp.modelScale;
  const converted = moving.map((e) => {
    const shifted = translateEntity(e, scaleVec(paperCenter, -1));
    const scaled = scaleEntity(shifted, { x: 0, y: 0 }, invScale);
    return translateEntity(scaled, vp.modelCenter);
  });

  return {
    ok: true,
    movedCount: converted.length,
    message: `Moved ${converted.length} object(s) from ${activeLayout.name} into Model Space.`,
    doc: {
      ...doc,
      entities: [...doc.entities, ...converted],
      layouts: doc.layouts.map((l) =>
        l.id === activeLayout.id
          ? { ...l, paperEntities: paperEnts.filter((e) => !targetIds.has(e.id)) }
          : l
      ),
    },
  };
}

// 9. REVERSE & SETBYLAYER
export function reverseEntityVertices(ent: CadEntity): CadEntity {
  if (ent.type === 'line') return { ...ent, p1: ent.p2, p2: ent.p1 };
  if (ent.type === 'polyline') {
    return applyPeditToEntity(ent, { kind: 'reverse' }) || ent;
  }
  if (ent.type === 'spline') {
    return applySplineditToEntity(ent, { kind: 'reverse' });
  }
  return ent;
}

export function setEntityByLayerProps(ent: CadEntity): CadEntity {
  return {
    ...ent,
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
  };
}

// 10. GD&T TOLERANCE & JOGGED RADIUS & DIMINSPECT & DIMBREAK & DIMSPACE
export function buildGdtToleranceEntity(
  position: Point2D,
  rows: NonNullable<DimensionEntity['gdtFrames']>,
  style: EntityBaseStyle,
  styleId: string
): DimensionEntity {
  const first = rows[0];
  const label = first
    ? `[${first.characteristic}] ${first.diameterSymbol ? 'Ø' : ''}${first.toleranceValue}${first.materialCondition || ''} | ${[first.datum1, first.datum2, first.datum3].filter(Boolean).join(' | ')}`
    : 'GD&T';
  return {
    id: createId('gdt'),
    type: 'dimension',
    subtype: 'linear',
    ...style,
    styleId,
    p1: position,
    p2: { x: position.x + 60, y: position.y },
    textPos: position,
    overrideText: label,
    gdtFrames: rows,
  };
}

export function buildJoggedRadiusDimension(
  circleOrArc: CircleEntity | ArcEntity,
  jogCenter: Point2D,
  textPos: Point2D,
  style: EntityBaseStyle,
  styleId: string
): DimensionEntity {
  const angle = Math.atan2(textPos.y - circleOrArc.center.y, textPos.x - circleOrArc.center.x);
  const rimPt = polarPoint(circleOrArc.center, circleOrArc.radius, angle);
  return {
    id: createId('dimj'),
    type: 'dimension',
    subtype: 'radius',
    ...style,
    styleId,
    p1: circleOrArc.center,
    p2: rimPt,
    textPos,
    isJogged: true,
    jogCenter,
    jogPoint: { x: (jogCenter.x + rimPt.x) / 2, y: (jogCenter.y + rimPt.y) / 2 },
  };
}

export function applyDimSpaceToEntities(
  dims: DimensionEntity[],
  spacing: number
): DimensionEntity[] {
  if (dims.length < 2) return dims;
  const sorted = [...dims].sort((a, b) => a.textPos.y - b.textPos.y);
  const baseY = sorted[0].textPos.y;
  const idToUpdated = new Map<string, DimensionEntity>();
  sorted.forEach((d, idx) => {
    idToUpdated.set(d.id, {
      ...d,
      textPos: { ...d.textPos, y: baseY + idx * spacing },
    });
  });
  return dims.map((d) => idToUpdated.get(d.id) || d);
}

// 11. EXPRESS TOOLS: BURST, BREAKLINE, ARCTEXT, TXTEXP, FLATTEN, TCOUNT
export function burstBlockReferenceEntities(
  blockRef: BlockRefEntity,
  blocks: Record<string, BlockDefinition>
): CadEntity[] {
  const def = blocks[blockRef.blockName];
  if (!def) return explodeEntity(blockRef, blocks);

  const nonAttExploded = explodeEntity(blockRef, blocks).filter((e) => e.type !== 'attdef');
  const attrTexts: TextEntity[] = [];

  for (const att of def.attributes || []) {
    if (att.invisible) continue;
    const val = blockRef.attributes?.[att.tag] ?? att.defaultValue ?? att.tag;
    if (!val) continue;
    const localPos = att.position || { x: 0, y: 0 };
    const rad = degToRad(blockRef.rotation);
    const sx = localPos.x * blockRef.scaleX;
    const sy = localPos.y * blockRef.scaleY;
    const worldPos = {
      x: blockRef.position.x + sx * Math.cos(rad) - sy * Math.sin(rad),
      y: blockRef.position.y + sx * Math.sin(rad) + sy * Math.cos(rad),
    };
    attrTexts.push({
      id: createId('burst_txt'),
      type: 'text',
      layerId: blockRef.layerId,
      color: blockRef.color,
      linetype: blockRef.linetype,
      lineweight: blockRef.lineweight,
      transparency: blockRef.transparency,
      position: worldPos,
      text: val,
      height: Math.max(1, (att.height || 150) * Math.abs(blockRef.scaleY)),
      rotation: blockRef.rotation + (att.rotation || 0),
      align: att.align || 'left',
      styleId: att.styleId || 'txt_standard',
    });
  }

  return [...nonAttExploded, ...attrTexts];
}

export function buildBreaklinePolyline(
  p1: Point2D,
  p2: Point2D,
  symbolSize: number,
  style: EntityBaseStyle
): PolylineEntity {
  const dir = normalize(sub(p2, p1));
  const nrm = { x: -dir.y, y: dir.x };
  const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
  const len = dist(p1, p2);
  const ext = Math.max(0, symbolSize * 0.6);
  const zigHalfW = Math.min(len * 0.25, symbolSize * 0.55);
  const zigH = symbolSize * 1.1;

  const start = sub(p1, scaleVec(dir, ext));
  const end = add(p2, scaleVec(dir, ext));
  const z1 = sub(mid, scaleVec(dir, zigHalfW));
  const z2 = add(mid, scaleVec(nrm, zigH));
  const z3 = sub(mid, scaleVec(nrm, zigH));
  const z4 = add(mid, scaleVec(dir, zigHalfW));

  return {
    id: createId('brk'),
    type: 'polyline',
    ...style,
    points: [start, z1, z2, z3, z4, end],
    closed: false,
  };
}

export function buildArcAlignedTextEntities(
  arc: ArcEntity,
  text: string,
  height: number,
  offsetFromArc: number,
  style: EntityBaseStyle,
  styleId: string
): TextEntity[] {
  const clean = text.trim();
  if (!clean) return [];
  let sweep = arc.endAngle - arc.startAngle;
  if (sweep <= 0) sweep += Math.PI * 2;
  const radius = Math.max(1, arc.radius + offsetFromArc);
  const charCount = clean.length;
  const midAng = arc.startAngle + sweep / 2;
  const charStepAng = Math.min(sweep / Math.max(1, charCount), (height * 0.85) / radius);
  const startCharAng = midAng + ((charCount - 1) / 2) * charStepAng;

  return clean.split('').map((ch, idx) => {
    const ang = startCharAng - idx * charStepAng;
    const pos = polarPoint(arc.center, radius, ang);
    const rotDeg = (radToDeg(ang) - 90 + 360) % 360;
    return {
      id: createId('atxt'),
      type: 'text',
      ...style,
      position: pos,
      text: ch,
      height,
      rotation: rotDeg,
      align: 'center',
      styleId,
    };
  });
}

// Simple 5x7 geometric vector stroke glyph table for TXTEXP
const VECTOR_GLYPH_STROKES: Record<string, Array<[number, number][]>> = {
  A: [[[0, 0], [0.5, 1], [1, 0]], [[0.2, 0.35], [0.8, 0.35]]],
  B: [[[0, 0], [0, 1], [0.75, 1], [0.9, 0.8], [0.75, 0.5], [0, 0.5]], [[0.75, 0.5], [0.95, 0.25], [0.75, 0], [0, 0]]],
  C: [[[0.9, 0.85], [0.5, 1], [0.1, 0.8], [0.1, 0.2], [0.5, 0], [0.9, 0.15]]],
  D: [[[0, 0], [0, 1], [0.6, 1], [0.95, 0.7], [0.95, 0.3], [0.6, 0], [0, 0]]],
  E: [[[0.9, 1], [0, 1], [0, 0], [0.9, 0]], [[0, 0.5], [0.7, 0.5]]],
  F: [[[0.9, 1], [0, 1], [0, 0]], [[0, 0.5], [0.7, 0.5]]],
  H: [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, 0.5], [1, 0.5]]],
  I: [[[0.2, 1], [0.8, 1]], [[0.5, 0], [0.5, 1]], [[0.2, 0], [0.8, 0]]],
  L: [[[0, 1], [0, 0], [0.9, 0]]],
  M: [[[0, 0], [0, 1], [0.5, 0.45], [1, 1], [1, 0]]],
  N: [[[0, 0], [0, 1], [0.9, 0], [0.9, 1]]],
  O: [[[0.5, 0], [0.9, 0.2], [0.9, 0.8], [0.5, 1], [0.1, 0.8], [0.1, 0.2], [0.5, 0]]],
  P: [[[0, 0], [0, 1], [0.8, 1], [0.95, 0.75], [0.8, 0.5], [0, 0.5]]],
  R: [[[0, 0], [0, 1], [0.8, 1], [0.95, 0.75], [0.8, 0.5], [0, 0.5]], [[0.45, 0.5], [0.95, 0]]],
  S: [[[0.9, 0.85], [0.5, 1], [0.1, 0.8], [0.15, 0.55], [0.85, 0.45], [0.9, 0.2], [0.5, 0], [0.1, 0.15]]],
  T: [[[0, 1], [1, 1]], [[0.5, 1], [0.5, 0]]],
  U: [[[0, 1], [0, 0.2], [0.5, 0], [1, 0.2], [1, 1]]],
  V: [[[0, 1], [0.5, 0], [1, 1]]],
  X: [[[0, 0], [1, 1]], [[0, 1], [1, 0]]],
  Z: [[[0, 1], [1, 1], [0, 0], [1, 0]]],
  '0': [[[0.5, 0], [0.9, 0.2], [0.9, 0.8], [0.5, 1], [0.1, 0.8], [0.1, 0.2], [0.5, 0]]],
  '1': [[[0.2, 0.8], [0.5, 1], [0.5, 0]], [[0.2, 0], [0.8, 0]]],
};

export function explodeTextEntityToPolylines(ent: TextEntity): PolylineEntity[] {
  const txt = ent.text.toUpperCase();
  const h = Math.max(1, ent.height);
  const cw = h * 0.68;
  const adv = h * 0.88;
  const rad = degToRad(ent.rotation);
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const out: PolylineEntity[] = [];

  for (let idx = 0; idx < txt.length; idx++) {
    const ch = txt[idx];
    if (ch === ' ') continue;
    const strokes = VECTOR_GLYPH_STROKES[ch] || [
      [[0.15, 0], [0.85, 0], [0.85, 1], [0.15, 1], [0.15, 0]],
    ];
    const xBase = idx * adv;
    for (const stroke of strokes) {
      const pts = stroke.map(([lx, ly]) => {
        const rx = xBase + lx * cw;
        const ry = ly * h;
        return {
          x: ent.position.x + rx * cos - ry * sin,
          y: ent.position.y + rx * sin + ry * cos,
        };
      });
      out.push({
        id: createId('txp'),
        type: 'polyline',
        layerId: ent.layerId,
        color: ent.color,
        linetype: ent.linetype,
        lineweight: ent.lineweight,
        transparency: ent.transparency,
        points: pts,
        closed: false,
      });
    }
  }
  return out;
}

export function flattenDocumentEntities(doc: DrawingDocument): {
  doc: DrawingDocument;
  flattenedCount: number;
} {
  let flattenedCount = 0;
  const nextEnts = doc.entities.map((e) => {
    let changed = false;
    let next: CadEntity = e;
    if (e.elevation && e.elevation !== 0) {
      next = { ...next, elevation: 0 };
      changed = true;
    }
    if (next.type === 'polyline' && (next.is3d || next.elevations?.some((z) => z !== 0))) {
      next = {
        ...next,
        is3d: false,
        elevations: next.points.map(() => 0),
      };
      changed = true;
    }
    if (changed) flattenedCount++;
    return next;
  });
  return {
    doc: { ...doc, entities: nextEnts },
    flattenedCount,
  };
}

export function autoNumberSelectedTexts(
  entities: CadEntity[],
  targetIds: Set<string>,
  options: {
    start?: number;
    increment?: number;
    sortBy?: 'x' | 'y' | 'selection';
    placement?: 'prefix' | 'suffix' | 'overwrite';
    separator?: string;
  } = {}
): { entities: CadEntity[]; updatedCount: number } {
  const start = options.start ?? 1;
  const inc = options.increment ?? 1;
  const sortBy = options.sortBy || 'y';
  const placement = options.placement || 'prefix';
  const sep = options.separator ?? '. ';

  const targets = entities.filter(
    (e): e is TextEntity => targetIds.has(e.id) && e.type === 'text'
  );
  if (!targets.length) return { entities, updatedCount: 0 };

  const ordered = [...targets];
  if (sortBy === 'x') ordered.sort((a, b) => a.position.x - b.position.x);
  else if (sortBy === 'y') ordered.sort((a, b) => b.position.y - a.position.y);

  const map = new Map<string, string>();
  ordered.forEach((t, idx) => {
    const numStr = String(start + idx * inc);
    const nextText =
      placement === 'overwrite'
        ? numStr
        : placement === 'suffix'
          ? `${t.text}${sep}${numStr}`
          : `${numStr}${sep}${t.text}`;
    map.set(t.id, nextText);
  });

  return {
    updatedCount: map.size,
    entities: entities.map((e) =>
      e.type === 'text' && map.has(e.id) ? { ...e, text: map.get(e.id)! } : e
    ),
  };
}

// 12. Dynamic Block Actions helper
export function getVisibleBlockEntitiesForRef(
  def: BlockDefinition,
  ref: BlockRefEntity
): CadEntity[] {
  let ents = def.entities;
  if (def.visibilityStates && def.visibilityStates.length > 0 && ref.visibilityState) {
    // Filter entities tagged on a specific visibility layer or layer pattern VIS_<state> if present
    const tagged = ents.filter((e) => e.layerId.startsWith('VIS_'));
    if (tagged.length > 0) {
      const targetLayer = `VIS_${ref.visibilityState}`;
      ents = ents.filter((e) => !e.layerId.startsWith('VIS_') || e.layerId === targetLayer);
    }
  }
  const sx = (ref.flipX ? -1 : 1) * (ref.stretchX && ref.stretchX > 0 ? ref.stretchX : 1);
  const sy = (ref.flipY ? -1 : 1) * (ref.stretchY && ref.stretchY > 0 ? ref.stretchY : 1);
  if (sx === 1 && sy === 1) return ents;
  return ents.map((e) => {
    const s = scaleEntity(e, def.basePoint, (Math.abs(sx) + Math.abs(sy)) / 2);
    if (ref.flipX || ref.flipY) {
      return rotateEntity(s, def.basePoint, ref.flipX ? 180 : 0);
    }
    return s;
  });
}

// 13. Batch Publish PDF helper (PUBLISH)
export function generatePublishPackagePdf(
  doc: DrawingDocument,
  options: {
    layoutIds: string[];
    colorMode?: 'color' | 'monochrome';
    includePlotStamp?: boolean;
    paperSizeOverride?: PageSetup['paperSize'];
  }
): Uint8Array {
  const baseSetup: PageSetup = doc.layouts.find((l) => l.pageSetup)?.pageSetup || {
    paperSize: options.paperSizeOverride || 'A3',
    orientation: 'landscape',
    plotArea: 'layout',
    scaleMode: 'fit',
    customScale: 1,
    colorMode: options.colorMode || 'color',
    useLineweights: true,
    plotStampOn: options.includePlotStamp ?? true,
  };
  const effectiveSetup: PageSetup = {
    ...baseSetup,
    colorMode: options.colorMode || baseSetup.colorMode,
    plotStampOn: options.includePlotStamp ?? baseSetup.plotStampOn,
    paperSize: options.paperSizeOverride || baseSetup.paperSize,
    batchAllLayouts: true,
  };
  const ids = options.layoutIds.length > 0 ? options.layoutIds : doc.layouts.map((l) => l.id);
  if (ids.length === 1) {
    const targetDoc = { ...doc, activeLayoutId: ids[0] };
    return generateVectorPdf(targetDoc, { ...effectiveSetup, batchAllLayouts: false });
  }
  return generateMultiLayoutVectorPdf(doc, effectiveSetup, ids);
}

export function breakAtSinglePoint(ent: CadEntity, pt: Point2D): CadEntity[] | null {
  return breakEntityAtPoint(ent, pt);
}
