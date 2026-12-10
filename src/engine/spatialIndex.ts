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

const MAX_COORD_SENTINEL = 1e12;
const TOP_ROW_STRIDE = 256;

interface SubGrid {
  originX: number;
  originY: number;
  cellSizeX: number;
  cellSizeY: number;
  maxCellX: number;
  maxCellY: number;
  stride: number;
  buckets: Map<number, number[]>;
  oversize: number[];
}

function isReasonableBBox(b: SpatialBBox): boolean {
  return (
    Number.isFinite(b.minX) &&
    Number.isFinite(b.minY) &&
    Number.isFinite(b.maxX) &&
    Number.isFinite(b.maxY) &&
    Math.abs(b.minX) <= MAX_COORD_SENTINEL &&
    Math.abs(b.minY) <= MAX_COORD_SENTINEL &&
    Math.abs(b.maxX) <= MAX_COORD_SENTINEL &&
    Math.abs(b.maxY) <= MAX_COORD_SENTINEL
  );
}

/**
 * Adaptive 2-tier hierarchical uniform-grid spatial index for accelerating point hit-testing,
 * OSNAP proximity searches, viewport frustum culling, and box selection on massive CAD drawings
 * (including survey/UTM coordinates with origin outliers).
 */
export class SpatialEntityIndex {
  readonly count: number;
  readonly globalBBox: SpatialBBox | null;
  private readonly cellSizeX: number;
  private readonly cellSizeY: number;
  private readonly originX: number;
  private readonly originY: number;
  private readonly maxCellX: number;
  private readonly maxCellY: number;
  private readonly buckets: Map<number, number[]> = new Map();
  private readonly subGrids: Map<number, SubGrid> = new Map();
  private readonly minXs: Float64Array;
  private readonly minYs: Float64Array;
  private readonly maxXs: Float64Array;
  private readonly maxYs: Float64Array;
  private readonly validFlags: Uint8Array;
  private readonly infiniteIndices: number[] = [];
  private readonly oversizeIndices: number[] = [];
  private readonly stampBuffer: Uint32Array;
  private stampCounter = 0;

  constructor(
    readonly entities: CadEntity[],
    readonly blocks: Record<string, BlockDefinition> | undefined,
    resolveBBox: EntityBBoxResolver
  ) {
    const n = entities.length;
    this.count = n;
    this.minXs = new Float64Array(n);
    this.minYs = new Float64Array(n);
    this.maxXs = new Float64Array(n);
    this.maxYs = new Float64Array(n);
    this.validFlags = new Uint8Array(n);
    this.stampBuffer = new Uint32Array(Math.max(1, n));

    let gMinX = Infinity;
    let gMinY = Infinity;
    let gMaxX = -Infinity;
    let gMaxY = -Infinity;
    let finiteCount = 0;

    for (let i = 0; i < n; i++) {
      const ent = entities[i];
      if (ent.type === 'point' && ent.isDefpoint) continue;
      if (ent.type === 'xline' || ent.type === 'ray') {
        this.infiniteIndices.push(i);
        continue;
      }
      const b = resolveBBox(ent, blocks);
      if (!isReasonableBBox(b)) {
        continue;
      }
      this.validFlags[i] = 1;
      this.minXs[i] = b.minX;
      this.minYs[i] = b.minY;
      this.maxXs[i] = b.maxX;
      this.maxYs[i] = b.maxY;
      if (b.minX < gMinX) gMinX = b.minX;
      if (b.minY < gMinY) gMinY = b.minY;
      if (b.maxX > gMaxX) gMaxX = b.maxX;
      if (b.maxY > gMaxY) gMaxY = b.maxY;
      finiteCount++;
    }

    if (finiteCount === 0 || !Number.isFinite(gMinX)) {
      this.globalBBox = null;
      this.originX = 0;
      this.originY = 0;
      this.cellSizeX = 1000;
      this.cellSizeY = 1000;
      this.maxCellX = 0;
      this.maxCellY = 0;
      return;
    }

    this.globalBBox = { minX: gMinX, minY: gMinY, maxX: gMaxX, maxY: gMaxY };
    const spanX = Math.max(1e-3, gMaxX - gMinX);
    const spanY = Math.max(1e-3, gMaxY - gMinY);
    const dim = Math.max(8, Math.min(160, Math.ceil(Math.sqrt(finiteCount) * 1.5)));

    this.originX = gMinX;
    this.originY = gMinY;
    this.cellSizeX = spanX / dim;
    this.cellSizeY = spanY / dim;
    this.maxCellX = dim - 1;
    this.maxCellY = dim - 1;

    const maxSpanCells = 20;
    for (let i = 0; i < n; i++) {
      if (!this.validFlags[i]) continue;
      const bMinX = this.minXs[i];
      const bMinY = this.minYs[i];
      const bMaxX = this.maxXs[i];
      const bMaxY = this.maxYs[i];

      const cx0 = this.clampX(Math.floor((bMinX - this.originX) / this.cellSizeX));
      const cx1 = this.clampX(Math.floor((bMaxX - this.originX) / this.cellSizeX));
      const cy0 = this.clampY(Math.floor((bMinY - this.originY) / this.cellSizeY));
      const cy1 = this.clampY(Math.floor((bMaxY - this.originY) / this.cellSizeY));

      if ((cx1 - cx0 + 1) * (cy1 - cy0 + 1) > maxSpanCells * maxSpanCells) {
        this.oversizeIndices.push(i);
        continue;
      }

      for (let cy = cy0; cy <= cy1; cy++) {
        const rowBase = cy * TOP_ROW_STRIDE;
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

    // Subdivide ultra-dense buckets (common in survey/UTM drawings with distant origin outliers)
    for (const [key, bucket] of this.buckets) {
      if (bucket.length <= 72) continue;
      let sMinX = Infinity;
      let sMinY = Infinity;
      let sMaxX = -Infinity;
      let sMaxY = -Infinity;
      for (let j = 0; j < bucket.length; j++) {
        const idx = bucket[j];
        if (this.minXs[idx] < sMinX) sMinX = this.minXs[idx];
        if (this.minYs[idx] < sMinY) sMinY = this.minYs[idx];
        if (this.maxXs[idx] > sMaxX) sMaxX = this.maxXs[idx];
        if (this.maxYs[idx] > sMaxY) sMaxY = this.maxYs[idx];
      }
      const localSpanX = sMaxX - sMinX;
      const localSpanY = sMaxY - sMinY;
      if (localSpanX <= 1e-4 && localSpanY <= 1e-4) continue;

      const subDim = Math.max(6, Math.min(48, Math.ceil(Math.sqrt(bucket.length) * 1.4)));
      const subCellX = Math.max(1e-4, localSpanX / subDim);
      const subCellY = Math.max(1e-4, localSpanY / subDim);
      const stride = 64;
      const subBuckets = new Map<number, number[]>();
      const oversize: number[] = [];

      for (let j = 0; j < bucket.length; j++) {
        const idx = bucket[j];
        const sx0 = Math.max(0, Math.min(subDim - 1, Math.floor((this.minXs[idx] - sMinX) / subCellX)));
        const sx1 = Math.max(0, Math.min(subDim - 1, Math.floor((this.maxXs[idx] - sMinX) / subCellX)));
        const sy0 = Math.max(0, Math.min(subDim - 1, Math.floor((this.minYs[idx] - sMinY) / subCellY)));
        const sy1 = Math.max(0, Math.min(subDim - 1, Math.floor((this.maxYs[idx] - sMinY) / subCellY)));
        if ((sx1 - sx0 + 1) * (sy1 - sy0 + 1) > 12 * 12) {
          oversize.push(idx);
          continue;
        }
        for (let sy = sy0; sy <= sy1; sy++) {
          const rBase = sy * stride;
          for (let sx = sx0; sx <= sx1; sx++) {
            const sk = rBase + sx;
            let sb = subBuckets.get(sk);
            if (!sb) {
              sb = [];
              subBuckets.set(sk, sb);
            }
            sb.push(idx);
          }
        }
      }

      this.subGrids.set(key, {
        originX: sMinX,
        originY: sMinY,
        cellSizeX: subCellX,
        cellSizeY: subCellY,
        maxCellX: subDim - 1,
        maxCellY: subDim - 1,
        stride,
        buckets: subBuckets,
        oversize,
      });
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
    if (index < 0 || index >= this.count || !this.validFlags[index]) return null;
    return {
      minX: this.minXs[index],
      minY: this.minYs[index],
      maxX: this.maxXs[index],
      maxY: this.maxYs[index],
    };
  }

  /**
   * Returns entity indices whose grid buckets (or sub-grid / infinite / oversize lists)
   * overlap the query bounds.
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
      if (
        this.maxXs[idx] >= minX &&
        this.minXs[idx] <= maxX &&
        this.maxYs[idx] >= minY &&
        this.minYs[idx] <= maxY
      ) {
        this.stampBuffer[idx] = stamp;
        out.push(idx);
      }
    }

    if (!this.globalBBox) return out;
    if (
      maxX < this.globalBBox.minX ||
      minX > this.globalBBox.maxX ||
      maxY < this.globalBBox.minY ||
      minY > this.globalBBox.maxY
    ) {
      return out;
    }

    const cx0 = this.clampX(Math.floor((minX - this.originX) / this.cellSizeX));
    const cx1 = this.clampX(Math.floor((maxX - this.originX) / this.cellSizeX));
    const cy0 = this.clampY(Math.floor((minY - this.originY) / this.cellSizeY));
    const cy1 = this.clampY(Math.floor((maxY - this.originY) / this.cellSizeY));

    const minXs = this.minXs;
    const minYs = this.minYs;
    const maxXs = this.maxXs;
    const maxYs = this.maxYs;
    const stamps = this.stampBuffer;

    for (let cy = cy0; cy <= cy1; cy++) {
      const rowBase = cy * TOP_ROW_STRIDE;
      for (let cx = cx0; cx <= cx1; cx++) {
        const key = rowBase + cx;
        const sub = this.subGrids.get(key);
        if (sub) {
          for (let j = 0; j < sub.oversize.length; j++) {
            const idx = sub.oversize[j];
            if (stamps[idx] !== stamp) {
              if (maxXs[idx] >= minX && minXs[idx] <= maxX && maxYs[idx] >= minY && minYs[idx] <= maxY) {
                stamps[idx] = stamp;
                out.push(idx);
              }
            }
          }
          const sx0 = Math.max(0, Math.min(sub.maxCellX, Math.floor((minX - sub.originX) / sub.cellSizeX)));
          const sx1 = Math.max(0, Math.min(sub.maxCellX, Math.floor((maxX - sub.originX) / sub.cellSizeX)));
          const sy0 = Math.max(0, Math.min(sub.maxCellY, Math.floor((minY - sub.originY) / sub.cellSizeY)));
          const sy1 = Math.max(0, Math.min(sub.maxCellY, Math.floor((maxY - sub.originY) / sub.cellSizeY)));
          for (let sy = sy0; sy <= sy1; sy++) {
            const sBase = sy * sub.stride;
            for (let sx = sx0; sx <= sx1; sx++) {
              const sb = sub.buckets.get(sBase + sx);
              if (!sb) continue;
              for (let j = 0; j < sb.length; j++) {
                const idx = sb[j];
                if (stamps[idx] !== stamp) {
                  if (maxXs[idx] >= minX && minXs[idx] <= maxX && maxYs[idx] >= minY && minYs[idx] <= maxY) {
                    stamps[idx] = stamp;
                    out.push(idx);
                  }
                }
              }
            }
          }
          continue;
        }

        const bucket = this.buckets.get(key);
        if (!bucket) continue;
        for (let j = 0; j < bucket.length; j++) {
          const idx = bucket[j];
          if (stamps[idx] !== stamp) {
            if (maxXs[idx] >= minX && minXs[idx] <= maxX && maxYs[idx] >= minY && minYs[idx] <= maxY) {
              stamps[idx] = stamp;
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
