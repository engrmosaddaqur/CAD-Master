import {
  add,
  circleCircleIntersections,
  closestPointOnInfiniteLine,
  closestPointOnSegment,
  degToRad,
  dist,
  flattenBlockPrimitives,
  getCachedEntityBBox,
  getEllipsePoints,
  getEntitySegments,
  isAngleInArc,
  lineCircleIntersections,
  lineEllipseIntersections,
  lineLineIntersection,
  midpoint,
  normalize,
  polarPoint,
  scaleVec,
  segmentIntersection,
  sub,
  tangentPointsToCircle,
} from './math';
import { getCachedSpatialIndex } from './spatialIndex';
import type { BlockDefinition, CadEntity, DraftingSettings, OSnapMode, Point2D, SnapResult } from './types';

interface SnapCandidate {
  point: Point2D;
  mode: OSnapMode;
  label: string;
  entityId: string;
  priority: number;
  distance: number;
}

export function resolveSnapPoint(
  cursorWorld: Point2D,
  entities: CadEntity[],
  settings: DraftingSettings,
  apertureWorld: number,
  lastPoint?: Point2D | null,
  trackingPoints: Point2D[] = [],
  blocks?: Record<string, BlockDefinition>
): SnapResult | null {
  const candidates: SnapCandidate[] = [];

  if (settings.osnap) {
    const modes = settings.osnapModes;
    const margin = modes.extension ? apertureWorld * 4.5 : apertureWorld * 1.5;

    // Filter nearby entities via SpatialEntityIndex (when large) or cached bounding box
    const nearby: Array<{ entity: CadEntity; ownerId: string }> = [];
    const pushEntity = (ent: CadEntity) => {
      if (ent.type === 'blockref') {
        nearby.push({ entity: ent, ownerId: ent.id });
        for (const prim of flattenBlockPrimitives(ent, blocks)) {
          nearby.push({ entity: prim, ownerId: ent.id });
        }
      } else {
        nearby.push({ entity: ent, ownerId: ent.id });
      }
    };

    if (entities.length >= 64) {
      const idx = getCachedSpatialIndex(entities, blocks, getCachedEntityBBox);
      const candidatesIdx = idx.queryPoint(cursorWorld, margin, true);
      for (let k = 0; k < candidatesIdx.length; k++) {
        const ent = entities[candidatesIdx[k]];
        if (ent.type === 'point' && ent.isDefpoint) continue;
        pushEntity(ent);
      }
    } else {
      for (const ent of entities) {
        if (ent.type === 'point' && ent.isDefpoint) continue;
        if (ent.type === 'xline' || ent.type === 'ray') {
          nearby.push({ entity: ent, ownerId: ent.id });
          continue;
        }
        const b = getCachedEntityBBox(ent, blocks);
        if (
          cursorWorld.x >= b.minX - margin &&
          cursorWorld.x <= b.maxX + margin &&
          cursorWorld.y >= b.minY - margin &&
          cursorWorld.y <= b.maxY + margin
        ) {
          pushEntity(ent);
        }
      }
    }

    const pushCand = (point: Point2D, mode: OSnapMode, label: string, entityId: string, priority: number) => {
      const d = dist(cursorWorld, point);
      if (d <= apertureWorld) {
        candidates.push({ point, mode, label, entityId, priority, distance: d });
      }
    };

    for (const { entity: ent, ownerId } of nearby) {
      if (ent.type === 'blockref') {
        if (modes.node) {
          pushCand(ent.position, 'node', 'Insertion', ent.id, 2);
        }
        continue;
      }

      const segs = getEntitySegments(ent);

      // Endpoint, Midpoint, Perpendicular, Extension
      for (const [a, b] of segs) {
        if (modes.endpoint) {
          pushCand(a, 'endpoint', 'Endpoint', ownerId, 1);
          pushCand(b, 'endpoint', 'Endpoint', ownerId, 1);
        }
        if (modes.midpoint) {
          pushCand(midpoint(a, b), 'midpoint', 'Midpoint', ownerId, 2);
        }
        if (modes.perpendicular && lastPoint) {
          const segLen = dist(a, b);
          if (segLen > 1e-6) {
            const dir = normalize(sub(b, a));
            const cp = closestPointOnInfiniteLine(lastPoint, a, dir);
            if (cp.t >= -0.05 && cp.t <= segLen + 0.05) {
              pushCand(cp.point, 'perpendicular', 'Perpendicular', ownerId, 4);
            }
          }
        }
        if (modes.extension) {
          const segLen = dist(a, b);
          if (segLen > 1e-6) {
            const dir = normalize(sub(b, a));
            const cp = closestPointOnInfiniteLine(cursorWorld, a, dir);
            const perpD = dist(cursorWorld, cp.point);
            if (perpD <= apertureWorld * 0.45) {
              if (cp.t > segLen && cp.t - segLen <= apertureWorld * 4) {
                pushCand(cp.point, 'extension', 'Extension', ownerId, 7);
              } else if (cp.t < 0 && -cp.t <= apertureWorld * 4) {
                pushCand(cp.point, 'extension', 'Extension', ownerId, 7);
              }
            }
          }
        }
      }

      if (ent.type === 'xline' || ent.type === 'ray') {
        if (modes.endpoint && ent.type === 'ray') {
          pushCand(ent.origin, 'endpoint', 'Endpoint', ownerId, 1);
        }
        if (modes.perpendicular && lastPoint) {
          const cp = closestPointOnInfiniteLine(lastPoint, ent.origin, ent.direction);
          if (ent.type === 'xline' || cp.t >= 0) {
            pushCand(cp.point, 'perpendicular', 'Perpendicular', ownerId, 4);
          }
        }
        if (modes.nearest) {
          const cp = closestPointOnInfiniteLine(cursorWorld, ent.origin, ent.direction);
          if (ent.type === 'xline' || cp.t >= 0) {
            pushCand(cp.point, 'nearest', 'Nearest', ownerId, 9);
          }
        }
      }

      if (ent.type === 'circle' || ent.type === 'arc') {
        if (modes.center) {
          pushCand(ent.center, 'center', 'Center', ownerId, 2);
        }
        if (modes.quadrant) {
          const quads = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
          for (const q of quads) {
            if (ent.type === 'circle' || isAngleInArc(q, ent.startAngle, ent.endAngle)) {
              pushCand(polarPoint(ent.center, ent.radius, q), 'quadrant', 'Quadrant', ownerId, 3);
            }
          }
        }
        if (ent.type === 'arc' && modes.endpoint) {
          pushCand(polarPoint(ent.center, ent.radius, ent.startAngle), 'endpoint', 'Endpoint', ownerId, 1);
          pushCand(polarPoint(ent.center, ent.radius, ent.endAngle), 'endpoint', 'Endpoint', ownerId, 1);
        }
        if (ent.type === 'arc' && modes.midpoint) {
          let sweep = ent.endAngle - ent.startAngle;
          if (sweep <= 0) sweep += Math.PI * 2;
          pushCand(polarPoint(ent.center, ent.radius, ent.startAngle + sweep / 2), 'midpoint', 'Midpoint', ownerId, 2);
        }
        if (modes.tangent && lastPoint) {
          const tPts = tangentPointsToCircle(lastPoint, ent.center, ent.radius);
          for (const tp of tPts) {
            if (
              ent.type === 'circle' ||
              isAngleInArc(Math.atan2(tp.y - ent.center.y, tp.x - ent.center.x), ent.startAngle, ent.endAngle)
            ) {
              pushCand(tp, 'tangent', 'Tangent', ownerId, 4);
            }
          }
        }
        if (modes.perpendicular && lastPoint) {
          const dir = normalize(sub(lastPoint, ent.center));
          const p1 = add(ent.center, scaleVec(dir, ent.radius));
          const p2 = add(ent.center, scaleVec(dir, -ent.radius));
          if (ent.type === 'circle' || isAngleInArc(Math.atan2(p1.y - ent.center.y, p1.x - ent.center.x), ent.startAngle, ent.endAngle)) {
            pushCand(p1, 'perpendicular', 'Perpendicular', ownerId, 5);
          }
          if (ent.type === 'circle' || isAngleInArc(Math.atan2(p2.y - ent.center.y, p2.x - ent.center.x), ent.startAngle, ent.endAngle)) {
            pushCand(p2, 'perpendicular', 'Perpendicular', ownerId, 5);
          }
        }
        if (modes.nearest) {
          const ang = Math.atan2(cursorWorld.y - ent.center.y, cursorWorld.x - ent.center.x);
          if (ent.type === 'circle' || isAngleInArc(ang, ent.startAngle, ent.endAngle)) {
            pushCand(polarPoint(ent.center, ent.radius, ang), 'nearest', 'Nearest', ownerId, 9);
          }
        }
      }

      if (ent.type === 'ellipse') {
        if (modes.center) pushCand(ent.center, 'center', 'Center', ownerId, 2);
        if (modes.quadrant) {
          const cos = Math.cos(ent.rotation);
          const sin = Math.sin(ent.rotation);
          const pts = [
            { x: ent.center.x + ent.rx * cos, y: ent.center.y + ent.rx * sin },
            { x: ent.center.x - ent.rx * cos, y: ent.center.y - ent.rx * sin },
            { x: ent.center.x - ent.ry * sin, y: ent.center.y + ent.ry * cos },
            { x: ent.center.x + ent.ry * sin, y: ent.center.y - ent.ry * cos },
          ];
          for (const qp of pts) pushCand(qp, 'quadrant', 'Quadrant', ownerId, 3);
        }
        if (modes.nearest) {
          const ePts = getEllipsePoints(ent, 48);
          for (let i = 0; i < ePts.length; i++) {
            const cp = closestPointOnSegment(cursorWorld, ePts[i], ePts[(i + 1) % ePts.length]);
            pushCand(cp.point, 'nearest', 'Nearest', ownerId, 9);
          }
        }
      }

      if (ent.type === 'polygon' && modes.center) {
        pushCand(ent.center, 'center', 'Center', ownerId, 2);
      }

      if (ent.type === 'point' && modes.node) {
        pushCand(ent.position, 'node', 'Node', ownerId, 1);
      }

      if (modes.nearest) {
        for (const [a, b] of segs) {
          const cp = closestPointOnSegment(cursorWorld, a, b);
          pushCand(cp.point, 'nearest', 'Nearest', ownerId, 9);
        }
      }
    }

    // Intersection OSNAP between pairs of nearby primitives (including block primitives & xlines/rays)
    const interItems = nearby.filter((it) => it.entity.type !== 'blockref');
    if (modes.intersection && interItems.length >= 2) {
      const cap = Math.min(interItems.length, 40);
      const validOnArc = (pt: Point2D, ent: CadEntity): boolean =>
        ent.type !== 'arc' ||
        isAngleInArc(Math.atan2(pt.y - ent.center.y, pt.x - ent.center.x), ent.startAngle, ent.endAngle);

      for (let i = 0; i < cap; i++) {
        for (let j = i + 1; j < cap; j++) {
          const e1 = interItems[i].entity;
          const e2 = interItems[j].entity;
          const owner = interItems[i].ownerId;
          const s1 = getEntitySegments(e1);
          const s2 = getEntitySegments(e2);

          for (const [a1, a2] of s1) {
            for (const [b1, b2] of s2) {
              const inter = segmentIntersection(a1, a2, b1, b2);
              if (inter) pushCand(inter, 'intersection', 'Intersection', owner, 1);
            }
            if (e2.type === 'xline' || e2.type === 'ray') {
              const res = lineLineIntersection(a1, a2, e2.origin, add(e2.origin, e2.direction));
              if (res && res.tA >= -1e-6 && res.tA <= 1 + 1e-6 && (e2.type === 'xline' || res.tB >= -1e-6)) {
                pushCand(res.point, 'intersection', 'Intersection', owner, 1);
              }
            }
            if (e2.type === 'circle' || e2.type === 'arc') {
              for (const pt of lineCircleIntersections(a1, a2, e2.center, e2.radius, true)) {
                if (validOnArc(pt, e2)) pushCand(pt, 'intersection', 'Intersection', owner, 1);
              }
            }
            if (e2.type === 'ellipse') {
              for (const pt of lineEllipseIntersections(a1, a2, e2, true)) {
                pushCand(pt, 'intersection', 'Intersection', owner, 1);
              }
            }
          }

          if ((e1.type === 'circle' || e1.type === 'arc') && s2.length > 0) {
            for (const [b1, b2] of s2) {
              for (const pt of lineCircleIntersections(b1, b2, e1.center, e1.radius, true)) {
                if (validOnArc(pt, e1)) pushCand(pt, 'intersection', 'Intersection', owner, 1);
              }
            }
          }

          if (e1.type === 'ellipse' && s2.length > 0) {
            for (const [b1, b2] of s2) {
              for (const pt of lineEllipseIntersections(b1, b2, e1, true)) {
                pushCand(pt, 'intersection', 'Intersection', owner, 1);
              }
            }
          }

          if ((e1.type === 'xline' || e1.type === 'ray') && s2.length > 0) {
            for (const [b1, b2] of s2) {
              const res = lineLineIntersection(e1.origin, add(e1.origin, e1.direction), b1, b2);
              if (res && res.tB >= -1e-6 && res.tB <= 1 + 1e-6 && (e1.type === 'xline' || res.tA >= -1e-6)) {
                pushCand(res.point, 'intersection', 'Intersection', owner, 1);
              }
            }
          }

          if ((e1.type === 'xline' || e1.type === 'ray') && (e2.type === 'xline' || e2.type === 'ray')) {
            const res = lineLineIntersection(
              e1.origin,
              add(e1.origin, e1.direction),
              e2.origin,
              add(e2.origin, e2.direction)
            );
            if (
              res &&
              (e1.type === 'xline' || res.tA >= -1e-6) &&
              (e2.type === 'xline' || res.tB >= -1e-6)
            ) {
              pushCand(res.point, 'intersection', 'Intersection', owner, 1);
            }
          }

          if ((e1.type === 'circle' || e1.type === 'arc') && (e2.type === 'circle' || e2.type === 'arc')) {
            for (const pt of circleCircleIntersections(e1.center, e1.radius, e2.center, e2.radius)) {
              if (validOnArc(pt, e1) && validOnArc(pt, e2)) {
                pushCand(pt, 'intersection', 'Intersection', owner, 1);
              }
            }
          }
        }
      }
    }
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => a.priority - b.priority || a.distance - b.distance);
    const best = candidates[0];
    return {
      point: best.point,
      mode: best.mode,
      label: best.label,
      entityId: best.entityId,
    };
  }

  // Object Tracking (OTRACK) alignment to H/V from tracked reference points
  if (settings.otrack && trackingPoints.length > 0) {
    let alignX: { val: number; ref: Point2D; d: number } | null = null;
    let alignY: { val: number; ref: Point2D; d: number } | null = null;
    const tol = apertureWorld * 0.7;
    for (const tp of trackingPoints) {
      const dx = Math.abs(cursorWorld.x - tp.x);
      const dy = Math.abs(cursorWorld.y - tp.y);
      if (dx < tol && (!alignX || dx < alignX.d)) alignX = { val: tp.x, ref: tp, d: dx };
      if (dy < tol && (!alignY || dy < alignY.d)) alignY = { val: tp.y, ref: tp, d: dy };
    }
    if (alignX || alignY) {
      const pt = {
        x: alignX ? alignX.val : cursorWorld.x,
        y: alignY ? alignY.val : cursorWorld.y,
      };
      const refs = [alignX?.ref, alignY?.ref].filter((r): r is Point2D => Boolean(r));
      return {
        point: pt,
        mode: 'otrack',
        label: alignX && alignY ? 'OTrack Intersection' : 'Object Tracking',
        trackingFrom: refs,
      };
    }
  }

  // Ortho Mode (constrain to 0/90/180/270 from lastPoint)
  if (settings.ortho && lastPoint) {
    const dx = cursorWorld.x - lastPoint.x;
    const dy = cursorWorld.y - lastPoint.y;
    const pt =
      Math.abs(dx) >= Math.abs(dy)
        ? { x: cursorWorld.x, y: lastPoint.y }
        : { x: lastPoint.x, y: cursorWorld.y };
    const finalPt = settings.snap ? snapToGrid(pt, settings.snapSpacing) : pt;
    return {
      point: finalPt,
      mode: 'ortho',
      label: `Ortho (${Math.abs(dx) >= Math.abs(dy) ? '0°' : '90°'})`,
      trackingFrom: [lastPoint],
    };
  }

  // Polar Tracking (constrain to multiples of polarAngle when within tolerance)
  if (settings.polar && lastPoint) {
    const dx = cursorWorld.x - lastPoint.x;
    const dy = cursorWorld.y - lastPoint.y;
    const r = Math.hypot(dx, dy);
    if (r > 1e-4) {
      const rawDeg = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
      const step = settings.polarAngle || 45;
      const nearest = Math.round(rawDeg / step) * step;
      const diff = Math.abs(rawDeg - nearest);
      if (diff <= 5 || Math.abs(diff - 360) <= 5) {
        const rad = degToRad(nearest);
        const pt = polarPoint(lastPoint, r, rad);
        return {
          point: pt,
          mode: 'polar',
          label: `Polar ${nearest % 360}°`,
          trackingFrom: [lastPoint],
        };
      }
    }
  }

  // Grid Snap
  if (settings.snap) {
    return {
      point: snapToGrid(cursorWorld, settings.snapSpacing),
      mode: 'grid',
      label: 'Grid Snap',
    };
  }

  return null;
}

export function snapToGrid(p: Point2D, spacing: number): Point2D {
  const s = spacing > 0 ? spacing : 10;
  return {
    x: Math.round(p.x / s) * s,
    y: Math.round(p.y / s) * s,
  };
}
