import type { BlockDefinition, CadEntity, Point2D } from './types';

export interface SpatialBBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export type EntityBBoxResolver = (
  entity: CadEntity,
  blocks?: Record<string, BlockDefinition>
) => SpatialBBox;

/**
 * Adaptive 2D uniform-grid spatial index for accelerating point hit-testing,
 * OSNAP proximity searches, and window/crossing selection on large CAD drawings.
 */
export class SpatialEntityIndex {
  readonly count: number;
  private readonly cellSizeX: number;
  private readonly cellSizeY: number;
  private readonly originX: number;
  private readonly originY: number;
  private readonly maxCellX: number;
  private readonly maxCellY: number;
  private readonly buckets: Map<number, number[]> = new Map();
  private readonly bboxes: Array<SpatialBBox | null>;
  private readonly infiniteIndices: number[] = [];
  private readonly oversizeIndices: number[] = [];
  private readonly stampBuffer: Uint32Array;
  private stampCounter = 0;

  constructor(
    readonly entities: CadEntity[],
    readonly blocks: Record<string, BlockDefinition> | undefined,
    resolveBBox: EntityBBoxResolver
  ) {
    this.count = entities.length;
    this.bboxes = new Array(entities.length).fill(null);
    this.stampBuffer = new Uint32Array(Math.max(1, entities.length));

    let gMinX = Infinity;
    let gMinY = Infinity;
    let gMaxX = -Infinity;
    let gMaxY = -Infinity;
    let finiteCount = 0;

    for (let i = 0; i < entities.length; i++) {
      const ent = entities[i];
      if (ent.type === 'point' && ent.isDefpoint) continue;
      if (ent.type === 'xline' || ent.type === 'ray') {
        this.infiniteIndices.push(i);
        continue;
      }
      const b = resolveBBox(ent, blocks);
      if (
        !isFinite(b.minX) ||
        !isFinite(b.minY) ||
        !isFinite(b.maxX) ||
        !isFinite(b.maxY)
      ) {
        continue;
      }
      this.bboxes[i] = b;
      if (b.minX < gMinX) gMinX = b.minX;
      if (b.minY < gMinY) gMinY = b.minY;
      if (b.maxX > gMaxX) gMaxX = b.maxX;
      if (b.maxY > gMaxY) gMaxY = b.maxY;
      finiteCount++;
    }

    if (finiteCount === 0 || !isFinite(gMinX)) {
      this.originX = 0;
      this.originY = 0;
      this.cellSizeX = 1000;
      this.cellSizeY = 1000;
      this.maxCellX = 0;
      this.maxCellY = 0;
      return;
    }

    const spanX = Math.max(1e-3, gMaxX - gMinX);
    const spanY = Math.max(1e-3, gMaxY - gMinY);
    const dim = Math.max(8, Math.min(96, Math.ceil(Math.sqrt(finiteCount) * 1.4)));

    this.originX = gMinX;
    this.originY = gMinY;
    this.cellSizeX = spanX / dim;
    this.cellSizeY = spanY / dim;
    this.maxCellX = dim - 1;
    this.maxCellY = dim - 1;

    const maxSpanCells = 18;
    for (let i = 0; i < entities.length; i++) {
      const b = this.bboxes[i];
      if (!b) continue;
      const cx0 = this.clampX(Math.floor((b.minX - this.originX) / this.cellSizeX));
      const cx1 = this.clampX(Math.floor((b.maxX - this.originX) / this.cellSizeX));
      const cy0 = this.clampY(Math.floor((b.minY - this.originY) / this.cellSizeY));
      const cy1 = this.clampY(Math.floor((b.maxY - this.originY) / this.cellSizeY));

      if ((cx1 - cx0 + 1) * (cy1 - cy0 + 1) > maxSpanCells * maxSpanCells) {
        this.oversizeIndices.push(i);
        continue;
      }

      for (let cy = cy0; cy <= cy1; cy++) {
        const rowBase = cy * 128;
        for (let cx = cx0; cx <= cx1; cx++) {
          const key = rowBase + cx;
          let bucket = this.buckets.get(key);
          if (!bucket) {
            bucket = [];
            this.buckets.set(key, bucket);
          }
          bucket.push(i);
        }
      }
    }
  }

  private clampX(cx: number): number {
    return cx < 0 ? 0 : cx > this.maxCellX ? this.maxCellX : cx;
  }

  private clampY(cy: number): number {
    return cy < 0 ? 0 : cy > this.maxCellY ? this.maxCellY : cy;
  }

  private nextStamp(): number {
    this.stampCounter++;
    if (this.stampCounter >= 0xfffffffe) {
      this.stampBuffer.fill(0);
      this.stampCounter = 1;
    }
    return this.stampCounter;
  }

  getBBox(index: number): SpatialBBox | null {
    return this.bboxes[index] || null;
  }

  /**
   * Returns entity indices (in ascending document order) whose grid buckets
   * or infinite/oversize lists overlap the query bounds.
   */
  queryBBox(minX: number, minY: number, maxX: number, maxY: number, includeInfinite = true): number[] {
    const out: number[] = [];
    const stamp = this.nextStamp();

    if (includeInfinite) {
      for (let k = 0; k < this.infiniteIndices.length; k++) {
        const idx = this.infiniteIndices[k];
        this.stampBuffer[idx] = stamp;
        out.push(idx);
      }
    }

    for (let k = 0; k < this.oversizeIndices.length; k++) {
      const idx = this.oversizeIndices[k];
      const b = this.bboxes[idx];
      if (b && b.maxX >= minX && b.minX <= maxX && b.maxY >= minY && b.minY <= maxY) {
        this.stampBuffer[idx] = stamp;
        out.push(idx);
      }
    }

    const cx0 = this.clampX(Math.floor((minX - this.originX) / this.cellSizeX));
    const cx1 = this.clampX(Math.floor((maxX - this.originX) / this.cellSizeX));
    const cy0 = this.clampY(Math.floor((minY - this.originY) / this.cellSizeY));
    const cy1 = this.clampY(Math.floor((maxY - this.originY) / this.cellSizeY));

    for (let cy = cy0; cy <= cy1; cy++) {
      const rowBase = cy * 128;
      for (let cx = cx0; cx <= cx1; cx++) {
        const bucket = this.buckets.get(rowBase + cx);
        if (!bucket) continue;
        for (let j = 0; j < bucket.length; j++) {
          const idx = bucket[j];
          if (this.stampBuffer[idx] !== stamp) {
            const b = this.bboxes[idx];
            if (b && b.maxX >= minX && b.minX <= maxX && b.maxY >= minY && b.minY <= maxY) {
              this.stampBuffer[idx] = stamp;
              out.push(idx);
            }
          }
        }
      }
    }

    return out;
  }

  queryPoint(p: Point2D, tolerance: number, includeInfinite = true): number[] {
    return this.queryBBox(
      p.x - tolerance,
      p.y - tolerance,
      p.x + tolerance,
      p.y + tolerance,
      includeInfinite
    );
  }
}

const EMPTY_BLOCKS_SENTINEL: Record<string, BlockDefinition> = {};
const spatialIndexCache = new WeakMap<object, WeakMap<CadEntity[], SpatialEntityIndex>>();

export function getCachedSpatialIndex(
  entities: CadEntity[],
  blocks: Record<string, BlockDefinition> | undefined,
  resolveBBox: EntityBBoxResolver
): SpatialEntityIndex {
  const blkKey = blocks || EMPTY_BLOCKS_SENTINEL;
  let byEntities = spatialIndexCache.get(blkKey);
  if (!byEntities) {
    byEntities = new WeakMap<CadEntity[], SpatialEntityIndex>();
    spatialIndexCache.set(blkKey, byEntities);
  }
  const existing = byEntities.get(entities);
  if (existing && existing.count === entities.length) {
    return existing;
  }
  const built = new SpatialEntityIndex(entities, blocks, resolveBBox);
  byEntities.set(entities, built);
  return built;
}
