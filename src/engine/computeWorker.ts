import type { CadEntity } from './types';

export interface SpatialStatsResult {
  entityCount: number;
  segmentCount: number;
  bbox: { minX: number; minY: number; maxX: number; maxY: number } | null;
  typeCounts: Record<string, number>;
  duplicateLineCount: number;
  durationMs: number;
}

export function runSpatialStatsScan(entities: CadEntity[]): SpatialStatsResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let segmentCount = 0;
  const typeCounts: Record<string, number> = {};
  const lineKeys = new Set<string>();
  let duplicateLineCount = 0;

  const push = (x: number, y: number) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };

  for (const e of entities) {
    typeCounts[e.type] = (typeCounts[e.type] || 0) + 1;
    if (e.type === 'line') {
      push(e.p1.x, e.p1.y);
      push(e.p2.x, e.p2.y);
      segmentCount += 1;
      const a = `${e.p1.x.toFixed(2)},${e.p1.y.toFixed(2)}`;
      const b = `${e.p2.x.toFixed(2)},${e.p2.y.toFixed(2)}`;
      const key = a < b ? `${a}|${b}` : `${b}|${a}`;
      if (lineKeys.has(key)) duplicateLineCount++;
      else lineKeys.add(key);
    } else if (e.type === 'polyline') {
      for (const p of e.points) push(p.x, p.y);
      segmentCount += Math.max(0, e.points.length - (e.closed ? 0 : 1));
    } else if (e.type === 'circle') {
      push(e.center.x - e.radius, e.center.y - e.radius);
      push(e.center.x + e.radius, e.center.y + e.radius);
      segmentCount += 24;
    } else if (e.type === 'rect') {
      push(e.p1.x, e.p1.y);
      push(e.p2.x, e.p2.y);
      segmentCount += 4;
    } else if (e.type === 'arc') {
      push(e.center.x - e.radius, e.center.y - e.radius);
      push(e.center.x + e.radius, e.center.y + e.radius);
      segmentCount += 16;
    }
  }

  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    entityCount: entities.length,
    segmentCount,
    bbox: Number.isFinite(minX) ? { minX, minY, maxX, maxY } : null,
    typeCounts,
    duplicateLineCount,
    durationMs: Math.max(0, t1 - t0),
  };
}

export function runSyntheticBenchmark(segmentCount = 50000): {
  segments: number;
  buildMs: number;
  cullMs: number;
  visibleCount: number;
} {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const data = new Float32Array(segmentCount * 4);
  for (let i = 0; i < segmentCount; i++) {
    const x = (i % 250) * 10;
    const y = Math.floor(i / 250) * 10;
    const idx = i * 4;
    data[idx] = x;
    data[idx + 1] = y;
    data[idx + 2] = x + 8;
    data[idx + 3] = y + ((i & 7) - 3);
  }
  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();

  let visible = 0;
  for (let i = 0; i < segmentCount; i++) {
    const idx = i * 4;
    const x1 = data[idx];
    const y1 = data[idx + 1];
    if (x1 >= 200 && x1 <= 1800 && y1 >= 200 && y1 <= 1200) {
      visible++;
    }
  }
  const t2 = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    segments: segmentCount,
    buildMs: t1 - t0,
    cullMs: t2 - t1,
    visibleCount: visible,
  };
}

interface MinimalWorkerScope {
  postMessage: (message: unknown) => void;
  onmessage: ((ev: MessageEvent<{ id: number; task: string; payload?: unknown }>) => void) | null;
}

const workerScope = (typeof self !== 'undefined' ? (self as unknown as MinimalWorkerScope) : null);

if (workerScope && typeof workerScope.postMessage === 'function' && typeof window === 'undefined') {
  workerScope.onmessage = (ev: MessageEvent<{ id: number; task: string; payload?: unknown }>) => {
    const { id, task, payload } = ev.data || {};
    try {
      if (task === 'spatial_stats') {
        const res = runSpatialStatsScan((payload as CadEntity[]) || []);
        workerScope.postMessage({ id, ok: true, result: res });
      } else if (task === 'benchmark') {
        const count = typeof payload === 'number' ? payload : 50000;
        const res = runSyntheticBenchmark(count);
        workerScope.postMessage({ id, ok: true, result: res });
      } else {
        workerScope.postMessage({ id, ok: false, error: `Unknown worker task: ${task}` });
      }
    } catch (err) {
      workerScope.postMessage({
        id,
        ok: false,
        error: err instanceof Error ? err.message : 'Worker computation failed',
      });
    }
  };
}
