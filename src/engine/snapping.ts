import {
  add,
  circleCircleIntersections,
  closestPointOnInfiniteLine,
  closestPointOnSegment,
  degToRad,
  dist,
  getCachedEntityBBox,
  getEntitySegments,
  isAngleInArc,
  lineCircleIntersections,
  midpoint,
  normalize,
  polarPoint,
  scaleVec,
  segmentIntersection,
  sub,
  tangentPointsToCircle,
} from './math';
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
    const margin = apertureWorld * 1.5;

    // Filter nearby entities via cached bounding box for massive-drawing performance
    const nearby: CadEntity[] = [];
    for (const ent of entities) {
      if (ent.type === 'point' && ent.isDefpoint) continue;
      if (ent.type === 'xline' || ent.type === 'ray') {
        nearby.push(ent);
        continue;
      }
      const b = getCachedEntityBBox(ent, blocks);
      if (
        cursorWorld.x >= b.minX - margin &&
        cursorWorld.x <= b.maxX + margin &&
        cursorWorld.y >= b.minY - margin &&
        cursorWorld.y <= b.maxY + margin
      ) {
        nearby.push(ent);
      }
    }

    const pushCand = (point: Point2D, mode: OSnapMode, label: string, entityId: string, priority: number) => {
      const d = dist(cursorWorld, point);
      if (d <= apertureWorld) {
        candidates.push({ point, mode, label, entityId, priority, distance: d });
      }
    };

    for (const ent of nearby) {
      const segs = getEntitySegments(ent);

      // Endpoint & Midpoint
      for (const [a, b] of segs) {
        if (modes.endpoint) {
          pushCand(a, 'endpoint', 'Endpoint', ent.id, 1);
          pushCand(b, 'endpoint', 'Endpoint', ent.id, 1);
        }
        if (modes.midpoint) {
          pushCand(midpoint(a, b), 'midpoint', 'Midpoint', ent.id, 2);
        }
        if (modes.perpendicular && lastPoint) {
          const dir = sub(b, a);
          const cp = closestPointOnInfiniteLine(lastPoint, a, dir);
          const segLen = dist(a, b);
          if (segLen > 1e-6 && cp.t >= -0.05 && cp.t <= segLen + 0.05) {
            pushCand(cp.point, 'perpendicular', 'Perpendicular', ent.id, 4);
          }
        }
        if (modes.extension && lastPoint === undefined) {
          // Extension check when hovering near ray beyond endpoint
          const dir = normalize(sub(b, a));
          const ext1 = add(b, scaleVec(dir, dist(b, cursorWorld)));
          if (dist(ext1, cursorWorld) < apertureWorld * 0.5 && dist(b, cursorWorld) < apertureWorld * 3) {
            pushCand(ext1, 'extension', 'Extension', ent.id, 7);
          }
        }
      }

      if (ent.type === 'circle' || ent.type === 'arc') {
        if (modes.center) {
          pushCand(ent.center, 'center', 'Center', ent.id, 2);
        }
        if (modes.quadrant) {
          const quads = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
          for (const q of quads) {
            if (ent.type === 'circle' || isAngleInArc(q, ent.startAngle, ent.endAngle)) {
              pushCand(polarPoint(ent.center, ent.radius, q), 'quadrant', 'Quadrant', ent.id, 3);
            }
          }
        }
        if (ent.type === 'arc' && modes.endpoint) {
          pushCand(polarPoint(ent.center, ent.radius, ent.startAngle), 'endpoint', 'Endpoint', ent.id, 1);
          pushCand(polarPoint(ent.center, ent.radius, ent.endAngle), 'endpoint', 'Endpoint', ent.id, 1);
        }
        if (ent.type === 'arc' && modes.midpoint) {
          let sweep = ent.endAngle - ent.startAngle;
          if (sweep <= 0) sweep += Math.PI * 2;
          pushCand(polarPoint(ent.center, ent.radius, ent.startAngle + sweep / 2), 'midpoint', 'Midpoint', ent.id, 2);
        }
        if (modes.tangent && lastPoint) {
          const tPts = tangentPointsToCircle(lastPoint, ent.center, ent.radius);
          for (const tp of tPts) {
            if (
              ent.type === 'circle' ||
              isAngleInArc(Math.atan2(tp.y - ent.center.y, tp.x - ent.center.x), ent.startAngle, ent.endAngle)
            ) {
              pushCand(tp, 'tangent', 'Tangent', ent.id, 4);
            }
          }
        }
        if (modes.perpendicular && lastPoint) {
          const dir = normalize(sub(lastPoint, ent.center));
          const p1 = add(ent.center, scaleVec(dir, ent.radius));
          const p2 = add(ent.center, scaleVec(dir, -ent.radius));
          pushCand(p1, 'perpendicular', 'Perpendicular', ent.id, 5);
          pushCand(p2, 'perpendicular', 'Perpendicular', ent.id, 5);
        }
      }

      if (ent.type === 'ellipse') {
        if (modes.center) pushCand(ent.center, 'center', 'Center', ent.id, 2);
        if (modes.quadrant) {
          const cos = Math.cos(ent.rotation);
          const sin = Math.sin(ent.rotation);
          const pts = [
            { x: ent.center.x + ent.rx * cos, y: ent.center.y + ent.rx * sin },
            { x: ent.center.x - ent.rx * cos, y: ent.center.y - ent.rx * sin },
            { x: ent.center.x - ent.ry * sin, y: ent.center.y + ent.ry * cos },
            { x: ent.center.x + ent.ry * sin, y: ent.center.y - ent.ry * cos },
          ];
          for (const qp of pts) pushCand(qp, 'quadrant', 'Quadrant', ent.id, 3);
        }
      }

      if (ent.type === 'polygon' && modes.center) {
        pushCand(ent.center, 'center', 'Center', ent.id, 2);
      }

      if (ent.type === 'point' && modes.node) {
        pushCand(ent.position, 'node', 'Node', ent.id, 1);
      }

      if (ent.type === 'blockref' && modes.node) {
        pushCand(ent.position, 'node', 'Insertion', ent.id, 2);
      }

      if (modes.nearest) {
        for (const [a, b] of segs) {
          const cp = closestPointOnSegment(cursorWorld, a, b);
          pushCand(cp.point, 'nearest', 'Nearest', ent.id, 9);
        }
        if (ent.type === 'circle') {
          const ang = Math.atan2(cursorWorld.y - ent.center.y, cursorWorld.x - ent.center.x);
          pushCand(polarPoint(ent.center, ent.radius, ang), 'nearest', 'Nearest', ent.id, 9);
        }
      }
    }

    // Intersection OSNAP between pairs of nearby entities
    if (modes.intersection && nearby.length >= 2) {
      const cap = Math.min(nearby.length, 30);
      for (let i = 0; i < cap; i++) {
        for (let j = i + 1; j < cap; j++) {
          const e1 = nearby[i];
          const e2 = nearby[j];
          const s1 = getEntitySegments(e1);
          const s2 = getEntitySegments(e2);
          for (const [a1, a2] of s1) {
            for (const [b1, b2] of s2) {
              const inter = segmentIntersection(a1, a2, b1, b2);
              if (inter) pushCand(inter, 'intersection', 'Intersection', e1.id, 1);
            }
            if (e2.type === 'circle' || e2.type === 'arc') {
              for (const pt of lineCircleIntersections(a1, a2, e2.center, e2.radius, true)) {
                pushCand(pt, 'intersection', 'Intersection', e1.id, 1);
              }
            }
          }
          if ((e1.type === 'circle' || e1.type === 'arc') && s2.length > 0) {
            for (const [b1, b2] of s2) {
              for (const pt of lineCircleIntersections(b1, b2, e1.center, e1.radius, true)) {
                pushCand(pt, 'intersection', 'Intersection', e1.id, 1);
              }
            }
          }
          if ((e1.type === 'circle' || e1.type === 'arc') && (e2.type === 'circle' || e2.type === 'arc')) {
            for (const pt of circleCircleIntersections(e1.center, e1.radius, e2.center, e2.radius)) {
              pushCand(pt, 'intersection', 'Intersection', e1.id, 1);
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
