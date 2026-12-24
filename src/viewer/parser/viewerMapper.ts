import type { DrawingDocument } from '../../engine/types';
import type {
  ViewerBBox,
  ViewerDocument,
  ViewerEntity,
  ViewerLayer,
  ViewerPoint,
} from '../types';

function expandBBox(bbox: ViewerBBox | null, x: number, y: number): ViewerBBox {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return bbox || { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  if (!bbox) return { minX: x, minY: y, maxX: x, maxY: y };
  return {
    minX: Math.min(bbox.minX, x),
    minY: Math.min(bbox.minY, y),
    maxX: Math.max(bbox.maxX, x),
    maxY: Math.max(bbox.maxY, y),
  };
}

export function computeViewerBBox(entities: readonly ViewerEntity[]): ViewerBBox | null {
  let bbox: ViewerBBox | null = null;
  for (let i = 0; i < entities.length; i++) {
    const ent = entities[i];
    if ('excludeFromBBox' in ent && ent.excludeFromBBox) continue;
    if (ent.type === 'line') {
      bbox = expandBBox(bbox, ent.p1.x, ent.p1.y);
      bbox = expandBBox(bbox, ent.p2.x, ent.p2.y);
    } else if (ent.type === 'polyline') {
      for (const p of ent.points) {
        bbox = expandBBox(bbox, p.x, p.y);
      }
      if (ent.holes) {
        for (const hole of ent.holes) {
          for (const p of hole) bbox = expandBBox(bbox, p.x, p.y);
        }
      }
    } else if (ent.type === 'circle' || ent.type === 'arc') {
      bbox = expandBBox(bbox, ent.center.x - ent.radius, ent.center.y - ent.radius);
      bbox = expandBBox(bbox, ent.center.x + ent.radius, ent.center.y + ent.radius);
    } else if (ent.type === 'ellipse') {
      const m = Math.max(ent.rx, ent.ry);
      bbox = expandBBox(bbox, ent.center.x - m, ent.center.y - m);
      bbox = expandBBox(bbox, ent.center.x + m, ent.center.y + m);
    } else if (ent.type === 'point' || ent.type === 'text') {
      bbox = expandBBox(bbox, ent.position.x, ent.position.y);
    }
  }
  return bbox;
}

function isDashed(linetype?: string): boolean {
  if (!linetype) return false;
  const lt = linetype.toUpperCase();
  return lt.includes('DASH') || lt.includes('HIDDEN') || lt.includes('CENTER') || lt.includes('DOT');
}

function resolveEffectiveColor(childColor: string | undefined, parentColor?: string): string | undefined {
  const c = childColor?.trim();
  if (!c || c.toLowerCase() === 'byblock') {
    return parentColor;
  }
  return c;
}

function sampleSplinePoints(src: readonly ViewerPoint[], closed: boolean): ViewerPoint[] {
  const n = src.length;
  if (n < 3) return src.map((p) => ({ x: p.x, y: p.y }));
  const segCount = closed ? n : n - 1;
  const stepsPerSeg = Math.max(2, Math.min(8, Math.floor(480 / Math.max(1, segCount))));
  const out: ViewerPoint[] = [];

  const getPt = (idx: number): ViewerPoint => {
    if (closed) return src[((idx % n) + n) % n];
    return src[Math.max(0, Math.min(n - 1, idx))];
  };

  for (let i = 0; i < segCount; i++) {
    const p0 = getPt(i - 1);
    const p1 = getPt(i);
    const p2 = getPt(i + 1);
    const p3 = getPt(i + 2);
    for (let s = 0; s < stepsPerSeg; s++) {
      const t = s / stepsPerSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push({
        x:
          0.5 *
          (2 * p1.x +
            (-p0.x + p2.x) * t +
            (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
            (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y:
          0.5 *
          (2 * p1.y +
            (-p0.y + p2.y) * t +
            (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
            (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
      });
    }
  }
  if (!closed) {
    out.push({ x: src[n - 1].x, y: src[n - 1].y });
  }
  return out;
}

function offsetPolyline(pts: readonly ViewerPoint[], halfOffset: number): ViewerPoint[] {
  const n = pts.length;
  if (n < 2) return [];
  const out: ViewerPoint[] = [];
  for (let i = 0; i < n; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const curr = pts[i];
    const next = pts[Math.min(n - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-9) {
      out.push({ x: curr.x, y: curr.y });
    } else {
      out.push({
        x: curr.x + (-dy / len) * halfOffset,
        y: curr.y + (dx / len) * halfOffset,
      });
    }
  }
  return out;
}

function transformPt(
  p: ViewerPoint,
  insertPos: ViewerPoint,
  base: ViewerPoint,
  scaleX: number,
  scaleY: number,
  rotationRad: number
): ViewerPoint {
  const lx = (p.x - base.x) * scaleX;
  const ly = (p.y - base.y) * scaleY;
  const c = Math.cos(rotationRad);
  const s = Math.sin(rotationRad);
  return {
    x: insertPos.x + lx * c - ly * s,
    y: insertPos.y + lx * s + ly * c,
  };
}

/**
 * Pure mapper converting a LibreDWG/DXF DrawingDocument into the immutable Phase 1 ViewerDocument.
 * Expands block references so users can snap to and measure geometry inside blocks cleanly.
 */
export function mapDrawingDocumentToViewer(
  doc: DrawingDocument,
  meta: {
    filename: string;
    format: 'dwg' | 'dxf';
    dwgVersion?: string;
    byteSize: number;
    sha256: string;
    warnings?: string[];
    parsedVia: 'worker' | 'main';
    parseDurationMs: number;
  }
): ViewerDocument {
  const outEntities: ViewerEntity[] = [];
  const layerEntityCounts = new Map<string, number>();
  const layerColorLookup = new Map<string, string>();
  for (const l of doc.layers) {
    layerColorLookup.set(l.id, l.color || '#cbd5e1');
  }

  const bump = (layerId: string) => {
    layerEntityCounts.set(layerId, (layerEntityCounts.get(layerId) || 0) + 1);
  };

  const deferredRays: Array<{
    uid: string;
    kind: 'xline' | 'ray';
    layerId: string;
    color?: string;
    origin: ViewerPoint;
    dir: ViewerPoint;
  }> = [];

  const pushMapped = (
    ent: DrawingDocument['entities'][number],
    idPrefix: string,
    overrideLayer?: string,
    tx?: (p: ViewerPoint) => ViewerPoint,
    scaleFactor = 1,
    rotAdd = 0,
    depth = 0,
    parentColor?: string
  ) => {
    if (depth > 4) return;
    const layerId = overrideLayer || ent.layerId;
    const dashed = isDashed(ent.linetype);
    const mapPt = (p: ViewerPoint) => (tx ? tx(p) : { x: p.x, y: p.y });
    const uid = idPrefix ? `${idPrefix}_${ent.id}` : ent.id;
    const color = resolveEffectiveColor(ent.color, parentColor);

    switch (ent.type) {
      case 'line': {
        outEntities.push({
          id: uid,
          type: 'line',
          layerId,
          color,
          p1: mapPt(ent.p1),
          p2: mapPt(ent.p2),
          dashed,
        });
        bump(layerId);
        break;
      }
      case 'xline':
      case 'ray': {
        const d = ent.direction || { x: 1, y: 0 };
        const len = Math.hypot(d.x, d.y);
        if (len > 1e-9) {
          const origin = mapPt(ent.origin);
          const pAlong = mapPt({ x: ent.origin.x + d.x / len, y: ent.origin.y + d.y / len });
          const dx = pAlong.x - origin.x;
          const dy = pAlong.y - origin.y;
          const tLen = Math.hypot(dx, dy);
          if (tLen > 1e-9) {
            deferredRays.push({
              uid,
              kind: ent.type,
              layerId,
              color,
              origin,
              dir: { x: dx / tLen, y: dy / tLen },
            });
          }
        }
        break;
      }
      case 'mline': {
        if (ent.points.length >= 2) {
          const pts = ent.points.map(mapPt);
          outEntities.push({
            id: uid,
            type: 'polyline',
            layerId,
            color,
            points: pts,
            closed: Boolean(ent.closed),
            dashed: true,
          });
          bump(layerId);
          const half = Math.abs((ent.offset || 0) * scaleFactor) * 0.5;
          if (half > 1e-6) {
            const left = offsetPolyline(pts, half);
            const right = offsetPolyline(pts, -half);
            if (left.length >= 2) {
              outEntities.push({
                id: `${uid}_l`,
                type: 'polyline',
                layerId,
                color,
                points: left,
                closed: Boolean(ent.closed),
                dashed,
              });
              bump(layerId);
            }
            if (right.length >= 2) {
              outEntities.push({
                id: `${uid}_r`,
                type: 'polyline',
                layerId,
                color,
                points: right,
                closed: Boolean(ent.closed),
                dashed,
              });
              bump(layerId);
            }
          }
        }
        break;
      }
      case 'polyline': {
        if (ent.points.length >= 2) {
          outEntities.push({
            id: uid,
            type: 'polyline',
            layerId,
            color,
            points: ent.points.map(mapPt),
            closed: Boolean(ent.closed),
            dashed,
          });
          bump(layerId);
        }
        break;
      }
      case 'rect': {
        const p1 = ent.p1;
        const p2 = ent.p2;
        const rawCorners: ViewerPoint[] = [
          { x: p1.x, y: p1.y },
          { x: p2.x, y: p1.y },
          { x: p2.x, y: p2.y },
          { x: p1.x, y: p2.y },
        ];
        const rot = ent.rotation || 0;
        const cx = (p1.x + p2.x) * 0.5;
        const cy = (p1.y + p2.y) * 0.5;
        const c = Math.cos(rot);
        const s = Math.sin(rot);
        const rotated =
          Math.abs(rot) > 1e-6
            ? rawCorners.map((pt) => {
                const dx = pt.x - cx;
                const dy = pt.y - cy;
                return { x: cx + dx * c - dy * s, y: cy + dx * s + dy * c };
              })
            : rawCorners;
        outEntities.push({
          id: uid,
          type: 'polyline',
          layerId,
          color,
          points: rotated.map(mapPt),
          closed: true,
          dashed,
        });
        bump(layerId);
        break;
      }
      case 'circle': {
        const r = Math.abs(ent.radius * scaleFactor);
        if (r > 0 && Number.isFinite(r)) {
          outEntities.push({
            id: uid,
            type: 'circle',
            layerId,
            color,
            center: mapPt(ent.center),
            radius: r,
            dashed,
          });
          bump(layerId);
        }
        break;
      }
      case 'arc': {
        const r = Math.abs(ent.radius * scaleFactor);
        if (r > 0 && Number.isFinite(r)) {
          outEntities.push({
            id: uid,
            type: 'arc',
            layerId,
            color,
            center: mapPt(ent.center),
            radius: r,
            startAngle: ent.startAngle + rotAdd,
            endAngle: ent.endAngle + rotAdd,
            ccw: true,
            dashed,
          });
          bump(layerId);
        }
        break;
      }
      case 'ellipse': {
        outEntities.push({
          id: uid,
          type: 'ellipse',
          layerId,
          color,
          center: mapPt(ent.center),
          rx: Math.abs(ent.rx * scaleFactor),
          ry: Math.abs(ent.ry * scaleFactor),
          rotation: (ent.rotation || 0) + rotAdd,
        });
        bump(layerId);
        break;
      }
      case 'polygon': {
        const sides = Math.max(3, Math.floor(ent.sides || 3));
        const pts: ViewerPoint[] = [];
        for (let i = 0; i < sides; i++) {
          const a = (ent.rotation || 0) + (i * Math.PI * 2) / sides;
          pts.push({
            x: ent.center.x + Math.cos(a) * ent.radius,
            y: ent.center.y + Math.sin(a) * ent.radius,
          });
        }
        outEntities.push({
          id: uid,
          type: 'polyline',
          layerId,
          color,
          points: pts.map(mapPt),
          closed: true,
          dashed,
        });
        bump(layerId);
        break;
      }
      case 'spline': {
        const srcPts =
          ent.useFitPoints && ent.fitPoints && ent.fitPoints.length >= 2
            ? ent.fitPoints
            : ent.controlPoints;
        if (srcPts && srcPts.length >= 2) {
          const sampled = sampleSplinePoints(srcPts, Boolean(ent.closed));
          outEntities.push({
            id: uid,
            type: 'polyline',
            layerId,
            color,
            points: sampled.map(mapPt),
            closed: Boolean(ent.closed),
            dashed,
          });
          bump(layerId);
        }
        break;
      }
      case 'hatch': {
        if (ent.boundary && ent.boundary.length >= 3) {
          const isSolid = ent.pattern === 'SOLID';
          const effectiveFill =
            ent.gradientColor1 || ent.backgroundColor || color || layerColorLookup.get(layerId) || '#38bdf8';
          const holes =
            ent.holes && ent.holes.length > 0
              ? ent.holes
                  .filter((h) => h && h.length >= 3)
                  .map((h) => h.map(mapPt))
              : undefined;
          outEntities.push({
            id: uid,
            type: 'polyline',
            layerId,
            color,
            points: ent.boundary.map(mapPt),
            closed: true,
            dashed: !isSolid && dashed,
            fillColor: effectiveFill,
            fillAlpha: isSolid ? 0.28 : 0.1,
            holes,
          });
          bump(layerId);
        }
        break;
      }
      case 'dimension': {
        const p1 = mapPt(ent.p1);
        const p2 = mapPt(ent.p2);
        const tp = mapPt(ent.textPos || { x: (ent.p1.x + ent.p2.x) * 0.5, y: (ent.p1.y + ent.p2.y) * 0.5 });
        const dimLineCol = ent.dimLineColor || color;
        const extLineCol = ent.extLineColor || dimLineCol;
        const axis = ent.linearAxis || 'auto';

        let d1: ViewerPoint = p1;
        let d2: ViewerPoint = p2;
        if (axis === 'horizontal') {
          d1 = { x: p1.x, y: tp.y };
          d2 = { x: p2.x, y: tp.y };
        } else if (axis === 'vertical') {
          d1 = { x: tp.x, y: p1.y };
          d2 = { x: tp.x, y: p2.y };
        } else {
          const dx = p2.x - p1.x;
          const dy = p2.y - p1.y;
          const len = Math.hypot(dx, dy);
          if (len > 1e-6) {
            const nx = -dy / len;
            const ny = dx / len;
            const offset = (tp.x - p1.x) * nx + (tp.y - p1.y) * ny;
            d1 = { x: p1.x + nx * offset, y: p1.y + ny * offset };
            d2 = { x: p2.x + nx * offset, y: p2.y + ny * offset };
          }
        }

        if (!ent.suppressExtLine1) {
          outEntities.push({ id: `${uid}_e1`, type: 'line', layerId, color: extLineCol, p1, p2: d1 });
          bump(layerId);
        }
        if (!ent.suppressExtLine2) {
          outEntities.push({ id: `${uid}_e2`, type: 'line', layerId, color: extLineCol, p1: p2, p2: d2 });
          bump(layerId);
        }
        outEntities.push({ id: `${uid}_dl`, type: 'line', layerId, color: dimLineCol, p1: d1, p2: d2 });
        bump(layerId);

        const measured = Math.hypot(
          axis === 'vertical' ? 0 : d2.x - d1.x,
          axis === 'horizontal' ? 0 : d2.y - d1.y
        );
        const prec = ent.precision ?? 2;
        const scaled = measured * (ent.scaleFactor ?? 1);
        const rawLabel =
          ent.overrideText && ent.overrideText.trim() && ent.overrideText.trim() !== '<>'
            ? ent.overrideText.trim()
            : `${ent.textPrefix || ''}${scaled.toFixed(prec)}${ent.textSuffix || ''}`;
        const labelHeight = Math.max(0.05, (ent.textHeight || 2.5) * scaleFactor);
        outEntities.push({
          id: `${uid}_txt`,
          type: 'text',
          layerId,
          color: ent.textColor || dimLineCol,
          position: tp,
          height: labelHeight,
          rotation: 0,
          content: rawLabel,
        });
        bump(layerId);
        break;
      }
      case 'leader': {
        if (ent.points && ent.points.length >= 2) {
          const pts = ent.points.map(mapPt);
          outEntities.push({
            id: uid,
            type: 'polyline',
            layerId,
            color,
            points: pts,
            closed: false,
            dashed,
          });
          bump(layerId);

          // Arrowhead ticks at tip
          const tip = pts[0];
          const next = pts[1];
          const dx = next.x - tip.x;
          const dy = next.y - tip.y;
          const dLen = Math.hypot(dx, dy);
          if (dLen > 1e-6 && ent.hasArrowhead !== false) {
            const arrLen = Math.max(0.1, (ent.arrowSize || (ent.textHeight || 2.5) * 0.85) * scaleFactor);
            const ux = dx / dLen;
            const uy = dy / dLen;
            const px = -uy;
            const py = ux;
            outEntities.push({
              id: `${uid}_arr`,
              type: 'polyline',
              layerId,
              color,
              points: [
                { x: tip.x + ux * arrLen + px * arrLen * 0.35, y: tip.y + uy * arrLen + py * arrLen * 0.35 },
                tip,
                { x: tip.x + ux * arrLen - px * arrLen * 0.35, y: tip.y + uy * arrLen - py * arrLen * 0.35 },
              ],
              closed: false,
            });
            bump(layerId);
          }

          if (ent.branches && ent.branches.length > 0) {
            ent.branches.forEach((br, bi) => {
              if (br && br.length >= 2) {
                outEntities.push({
                  id: `${uid}_b${bi}`,
                  type: 'polyline',
                  layerId,
                  color,
                  points: br.map(mapPt),
                  closed: false,
                  dashed,
                });
                bump(layerId);
              }
            });
          }

          if (ent.text && ent.text.trim()) {
            const anchor = pts[pts.length - 1];
            outEntities.push({
              id: `${uid}_txt`,
              type: 'text',
              layerId,
              color,
              position: anchor,
              height: Math.max(0.05, (ent.textHeight || 2.5) * scaleFactor),
              rotation: 0,
              content: ent.text,
            });
            bump(layerId);
          }
        }
        break;
      }
      case 'text':
      case 'mtext': {
        if (ent.text) {
          outEntities.push({
            id: uid,
            type: 'text',
            layerId,
            color,
            position: mapPt(ent.position),
            height: Math.max(0.01, (ent.height || 2.5) * scaleFactor),
            rotation: ((ent.rotation || 0) * Math.PI) / 180 + rotAdd,
            content: ent.text,
          });
          bump(layerId);
        }
        break;
      }
      case 'point': {
        outEntities.push({
          id: uid,
          type: 'point',
          layerId,
          color,
          position: mapPt(ent.position),
        });
        bump(layerId);
        break;
      }
      case 'blockref': {
        const blk = doc.blocks?.[ent.blockName];
        if (!blk || !blk.entities?.length) break;
        const sx = ent.scaleX ?? 1;
        const sy = ent.scaleY ?? 1;
        const rotRad = ((ent.rotation ?? 0) * Math.PI) / 180;
        const base = blk.basePoint || { x: 0, y: 0 };
        const nestedTx = (pt: ViewerPoint) =>
          mapPt(transformPt(pt, ent.position, base, sx, sy, rotRad));
        const nestedScale = scaleFactor * Math.max(Math.abs(sx), Math.abs(sy));
        for (let i = 0; i < blk.entities.length; i++) {
          const child = blk.entities[i];
          const childLayer = child.layerId === '0' ? layerId : child.layerId;
          pushMapped(
            child,
            `${uid}_${i}`,
            childLayer,
            nestedTx,
            nestedScale,
            rotAdd + rotRad,
            depth + 1,
            color
          );
        }
        break;
      }
      default:
        break;
    }
  };

  for (let i = 0; i < doc.entities.length; i++) {
    pushMapped(doc.entities[i], '');
  }

  // Convert deferred infinite XLINE / RAY entities into finite construction lines
  // sized relative to the drawing extents so they render cleanly without blowing up Zoom Extents.
  if (deferredRays.length > 0) {
    const finiteBBox = computeViewerBBox(outEntities);
    const span = finiteBBox
      ? Math.max(100, Math.hypot(finiteBBox.maxX - finiteBBox.minX, finiteBBox.maxY - finiteBBox.minY) * 2.5)
      : 2000;
    for (const r of deferredRays) {
      const p1 =
        r.kind === 'xline'
          ? { x: r.origin.x - r.dir.x * span, y: r.origin.y - r.dir.y * span }
          : { x: r.origin.x, y: r.origin.y };
      const p2 = { x: r.origin.x + r.dir.x * span, y: r.origin.y + r.dir.y * span };
      outEntities.push({
        id: r.uid,
        type: 'line',
        layerId: r.layerId,
        color: r.color,
        p1,
        p2,
        dashed: true,
        excludeFromBBox: true,
      });
      bump(r.layerId);
    }
  }

  const layers: ViewerLayer[] = doc.layers.map((l) => ({
    id: l.id,
    name: l.name,
    color: l.color || '#cbd5e1',
    visible: l.visible !== false && !l.frozen,
    entityCount: layerEntityCounts.get(l.id) || 0,
  }));

  return {
    id: `vdoc_${Date.now().toString(36)}`,
    filename: meta.filename,
    format: meta.format,
    dwgVersion: meta.dwgVersion,
    byteSize: meta.byteSize,
    sha256: meta.sha256,
    readOnly: true,
    units: doc.settings?.units || 'mm',
    layers,
    entities: outEntities,
    bbox: computeViewerBBox(outEntities),
    warnings: meta.warnings || [],
    parsedVia: meta.parsedVia,
    parseDurationMs: meta.parseDurationMs,
  };
}

/**
 * Generates an original architectural + mechanical demo blueprint so Phase 1 pan, zoom,
 * layer on/off, Endpoint/Midpoint/Center snaps, and Distance/Area measurements can be
 * tested immediately before selecting a local .dwg/.dxf file.
 */
export function createSampleViewerDocument(): ViewerDocument {
  const entities: ViewerEntity[] = [
    // Layer: axes
    { id: 'ax_1', type: 'line', layerId: 'axes', p1: { x: -20, y: 0 }, p2: { x: 180, y: 0 }, dashed: true },
    { id: 'ax_2', type: 'line', layerId: 'axes', p1: { x: -20, y: 80 }, p2: { x: 180, y: 80 }, dashed: true },
    { id: 'ax_3', type: 'line', layerId: 'axes', p1: { x: 0, y: -20 }, p2: { x: 0, y: 120 }, dashed: true },
    { id: 'ax_4', type: 'line', layerId: 'axes', p1: { x: 80, y: -20 }, p2: { x: 80, y: 120 }, dashed: true },
    { id: 'ax_5', type: 'line', layerId: 'axes', p1: { x: 160, y: -20 }, p2: { x: 160, y: 120 }, dashed: true },

    // Layer: walls (outer shell 160m x 80m scaled demo plan)
    {
      id: 'w_outer',
      type: 'polyline',
      layerId: 'walls',
      closed: true,
      points: [
        { x: 0, y: 0 },
        { x: 160, y: 0 },
        { x: 160, y: 80 },
        { x: 0, y: 80 },
      ],
    },
    { id: 'w_div1', type: 'line', layerId: 'walls', p1: { x: 80, y: 0 }, p2: { x: 80, y: 36 } },
    { id: 'w_div2', type: 'line', layerId: 'walls', p1: { x: 80, y: 50 }, p2: { x: 80, y: 80 } },
    { id: 'w_h1', type: 'line', layerId: 'walls', p1: { x: 0, y: 42 }, p2: { x: 34, y: 42 } },
    { id: 'w_h2', type: 'line', layerId: 'walls', p1: { x: 48, y: 42 }, p2: { x: 80, y: 42 } },

    // Layer: doors (great for Endpoint / Midpoint / Center snaps)
    { id: 'd_1', type: 'arc', layerId: 'doors', center: { x: 80, y: 36 }, radius: 14, startAngle: 0, endAngle: Math.PI / 2, ccw: true },
    { id: 'd_1l', type: 'line', layerId: 'doors', p1: { x: 80, y: 36 }, p2: { x: 94, y: 36 } },
    { id: 'd_2', type: 'arc', layerId: 'doors', center: { x: 34, y: 42 }, radius: 14, startAngle: 0, endAngle: Math.PI / 2, ccw: true },
    { id: 'd_2l', type: 'line', layerId: 'doors', p1: { x: 34, y: 42 }, p2: { x: 34, y: 56 } },

    // Layer: structure (columns & circular atrium skylight)
    { id: 'c_1', type: 'circle', layerId: 'structure', center: { x: 120, y: 40 }, radius: 22 },
    { id: 'c_2', type: 'circle', layerId: 'structure', center: { x: 120, y: 40 }, radius: 14, dashed: true },
    { id: 'c_3', type: 'circle', layerId: 'structure', center: { x: 120, y: 40 }, radius: 4.5 },
    {
      id: 'col_1',
      type: 'polyline',
      layerId: 'structure',
      closed: true,
      points: [{ x: -2, y: -2 }, { x: 2, y: -2 }, { x: 2, y: 2 }, { x: -2, y: 2 }],
    },
    {
      id: 'col_2',
      type: 'polyline',
      layerId: 'structure',
      closed: true,
      points: [{ x: 78, y: -2 }, { x: 82, y: -2 }, { x: 82, y: 2 }, { x: 78, y: 2 }],
    },
    {
      id: 'col_3',
      type: 'polyline',
      layerId: 'structure',
      closed: true,
      points: [{ x: 158, y: -2 }, { x: 162, y: -2 }, { x: 162, y: 2 }, { x: 158, y: 2 }],
    },
    {
      id: 'col_4',
      type: 'polyline',
      layerId: 'structure',
      closed: true,
      points: [{ x: 158, y: 78 }, { x: 162, y: 78 }, { x: 162, y: 82 }, { x: 158, y: 82 }],
    },
    {
      id: 'col_5',
      type: 'polyline',
      layerId: 'structure',
      closed: true,
      points: [{ x: 78, y: 78 }, { x: 82, y: 78 }, { x: 82, y: 82 }, { x: 78, y: 82 }],
    },
    {
      id: 'col_6',
      type: 'polyline',
      layerId: 'structure',
      closed: true,
      points: [{ x: -2, y: 78 }, { x: 2, y: 78 }, { x: 2, y: 82 }, { x: -2, y: 82 }],
    },

    // Layer: annotations
    { id: 't_1', type: 'text', layerId: 'annotations', position: { x: 24, y: 61 }, height: 3.4, rotation: 0, content: 'DESIGN STUDIO' },
    { id: 't_2', type: 'text', layerId: 'annotations', position: { x: 24, y: 20 }, height: 3.4, rotation: 0, content: 'DRAFTING BAY' },
    { id: 't_3', type: 'text', layerId: 'annotations', position: { x: 105, y: 70 }, height: 3.4, rotation: 0, content: 'ATRIUM HALL' },
    { id: 't_4', type: 'text', layerId: 'annotations', position: { x: 104, y: 9 }, height: 2.6, rotation: 0, content: 'R22.0 / R14.0 SKYLIGHT' },
  ];

  const layerDefs: Array<{ id: string; name: string; color: string }> = [
    { id: 'walls', name: 'A-WALL', color: '#e2e8f0' },
    { id: 'doors', name: 'A-DOOR', color: '#38bdf8' },
    { id: 'structure', name: 'S-STRUCT', color: '#2dd4bf' },
    { id: 'axes', name: 'G-AXES', color: '#64748b' },
    { id: 'annotations', name: 'A-TEXT', color: '#fbbf24' },
  ];

  const layers: ViewerLayer[] = layerDefs.map((l) => ({
    id: l.id,
    name: l.name,
    color: l.color,
    visible: true,
    entityCount: entities.filter((e) => e.layerId === l.id).length,
  }));

  return {
    id: 'sample_phase1_plan',
    filename: 'CAD-Master-Sample-Plan.dxf',
    format: 'sample',
    dwgVersion: 'Demo Blueprint',
    byteSize: 0,
    sha256: 'sample-read-only',
    readOnly: true,
    units: 'm',
    layers,
    entities,
    bbox: computeViewerBBox(entities),
    warnings: [],
    parsedVia: 'sample',
    parseDurationMs: 1,
  };
}
