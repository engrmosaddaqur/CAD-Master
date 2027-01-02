import { computeSimpleEntityBBox } from './geometryBounds';
import { SpatialEntityIndex, type SpatialBBox } from './spatialIndex';
import type { CadEntity, LineEntity } from './types';

export interface RendererLodDecision {
  cullSubPixelPx: number;
  skipHatchPattern: boolean;
  skipDenseText: boolean;
  simplifyArcs: boolean;
}

/**
 * Computes consistent viewport LOD culling decisions for large CAD drawings
 * so pan/zoom stay responsive without dropping selected or hovered objects.
 */
export function computeEntityLodDecision(
  fastLod: boolean,
  candidateCount: number,
  isInteractive: boolean
): RendererLodDecision {
  if (isInteractive) {
    return {
      cullSubPixelPx: 0,
      skipHatchPattern: false,
      skipDenseText: false,
      simplifyArcs: false,
    };
  }
  const heavyScene = candidateCount > 12000;
  return {
    cullSubPixelPx: heavyScene ? 1.1 : fastLod ? 0.65 : 0.25,
    skipHatchPattern: fastLod || heavyScene,
    skipDenseText: heavyScene,
    simplifyArcs: fastLod || heavyScene,
  };
}

/**
 * Returns true when an entity's screen-space footprint is too small to contribute
 * meaningfully to the current frame.
 */
export function shouldCullByScreenSize(
  bbox: SpatialBBox,
  zoom: number,
  minPx: number,
  entType: CadEntity['type']
): boolean {
  if (minPx <= 0 || entType === 'point' || entType === 'xline' || entType === 'ray') {
    return false;
  }
  const wPx = (bbox.maxX - bbox.minX) * zoom;
  const hPx = (bbox.maxY - bbox.minY) * zoom;
  return wPx < minPx && hPx < minPx;
}

export interface SpatialCullBenchmarkResult {
  entityCount: number;
  buildMs: number;
  queryMs: number;
  matchedCount: number;
  culledPercent: number;
}

/**
 * Deterministic synthetic benchmark for 50k-entity spatial indexing and frustum culling.
 */
export function runSpatialCullBenchmark(entityCount = 50000): SpatialCullBenchmarkResult {
  const cols = Math.max(1, Math.ceil(Math.sqrt(entityCount)));
  const entities: CadEntity[] = new Array(entityCount);
  for (let i = 0; i < entityCount; i++) {
    const x = (i % cols) * 10;
    const y = Math.floor(i / cols) * 10;
    const line: LineEntity = {
      id: `bench-${i}`,
      type: 'line',
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      p1: { x, y },
      p2: { x: x + 8, y: y + 6 },
    };
    entities[i] = line;
  }

  const resolveLineBBox = (ent: CadEntity): SpatialBBox =>
    computeSimpleEntityBBox(ent) ?? { minX: 0, minY: 0, maxX: 0, maxY: 0 };

  const t0 = performance.now();
  const index = new SpatialEntityIndex(entities, undefined, resolveLineBBox);
  const t1 = performance.now();

  const span = cols * 10 * 0.12;
  const matched = index.queryBBox(0, 0, span, span, true);
  const t2 = performance.now();

  return {
    entityCount,
    buildMs: Number((t1 - t0).toFixed(2)),
    queryMs: Number((t2 - t1).toFixed(2)),
    matchedCount: matched.length,
    culledPercent: Number((((entityCount - matched.length) / Math.max(1, entityCount)) * 100).toFixed(1)),
  };
}
