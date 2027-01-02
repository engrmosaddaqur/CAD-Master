import type { CadEntity } from './types';
import type { SpatialBBox } from './spatialIndex';

/**
 * Computes a tight axis-aligned bounding box for common 2D CAD entity types.
 * Returns null for entities whose bounds require block resolution or are infinite.
 */
export function computeSimpleEntityBBox(ent: CadEntity): SpatialBBox | null {
  switch (ent.type) {
    case 'line':
      return {
        minX: Math.min(ent.p1.x, ent.p2.x),
        minY: Math.min(ent.p1.y, ent.p2.y),
        maxX: Math.max(ent.p1.x, ent.p2.x),
        maxY: Math.max(ent.p1.y, ent.p2.y),
      };
    case 'circle':
      return {
        minX: ent.center.x - ent.radius,
        minY: ent.center.y - ent.radius,
        maxX: ent.center.x + ent.radius,
        maxY: ent.center.y + ent.radius,
      };
    case 'arc':
      return {
        minX: ent.center.x - ent.radius,
        minY: ent.center.y - ent.radius,
        maxX: ent.center.x + ent.radius,
        maxY: ent.center.y + ent.radius,
      };
    case 'point':
      return {
        minX: ent.position.x,
        minY: ent.position.y,
        maxX: ent.position.x,
        maxY: ent.position.y,
      };
    case 'polyline': {
      if (ent.points.length === 0) return null;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (let i = 0; i < ent.points.length; i++) {
        const p = ent.points[i];
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      }
      return { minX, minY, maxX, maxY };
    }
    default:
      return null;
  }
}

export function unionBBoxes(a: SpatialBBox | null, b: SpatialBBox | null): SpatialBBox | null {
  if (!a) return b;
  if (!b) return a;
  return {
    minX: Math.min(a.minX, b.minX),
    minY: Math.min(a.minY, b.minY),
    maxX: Math.max(a.maxX, b.maxX),
    maxY: Math.max(a.maxY, b.maxY),
  };
}
