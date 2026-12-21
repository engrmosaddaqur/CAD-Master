import type { CadEntity } from './types';
import {
  runSpatialStatsScan,
  runSyntheticBenchmark,
  type SpatialStatsResult,
} from './computeWorker';

let computeWorkerInstance: Worker | null = null;
let jobSeq = 1;
const pendingJobs = new Map<
  number,
  { resolve: (value: unknown) => void; reject: (err: Error) => void }
>();

function getWorker(): Worker | null {
  if (typeof Worker === 'undefined' || typeof window === 'undefined') return null;
  if (computeWorkerInstance) return computeWorkerInstance;
  try {
    const w = new Worker(new URL('./computeWorker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (ev: MessageEvent<{ id: number; ok: boolean; result?: unknown; error?: string }>) => {
      const job = pendingJobs.get(ev.data.id);
      if (!job) return;
      pendingJobs.delete(ev.data.id);
      if (ev.data.ok) job.resolve(ev.data.result);
      else job.reject(new Error(ev.data.error || 'Worker task failed'));
    };
    w.onerror = () => {
      for (const job of pendingJobs.values()) {
        job.reject(new Error('Compute worker encountered an error.'));
      }
      pendingJobs.clear();
      computeWorkerInstance = null;
    };
    computeWorkerInstance = w;
    return w;
  } catch {
    return null;
  }
}

export async function analyzeDrawingInWorker(entities: CadEntity[]): Promise<SpatialStatsResult & { ranInWorker: boolean }> {
  const w = getWorker();
  if (!w) {
    return { ...runSpatialStatsScan(entities), ranInWorker: false };
  }
  const id = jobSeq++;
  return new Promise((resolve) => {
    pendingJobs.set(id, {
      resolve: (res) => resolve({ ...(res as SpatialStatsResult), ranInWorker: true }),
      reject: () => resolve({ ...runSpatialStatsScan(entities), ranInWorker: false }),
    });
    w.postMessage({ id, task: 'spatial_stats', payload: entities });
  });
}

export async function runScaleBenchmarkInWorker(segmentCount = 50000): Promise<{
  segments: number;
  buildMs: number;
  cullMs: number;
  visibleCount: number;
  ranInWorker: boolean;
}> {
  const w = getWorker();
  if (!w) {
    return { ...runSyntheticBenchmark(segmentCount), ranInWorker: false };
  }
  const id = jobSeq++;
  return new Promise((resolve) => {
    pendingJobs.set(id, {
      resolve: (res) =>
        resolve({
          ...(res as ReturnType<typeof runSyntheticBenchmark>),
          ranInWorker: true,
        }),
      reject: () => resolve({ ...runSyntheticBenchmark(segmentCount), ranInWorker: false }),
    });
    w.postMessage({ id, task: 'benchmark', payload: segmentCount });
  });
}

export function isComputeWorkerSupported(): boolean {
  return typeof Worker !== 'undefined' && typeof window !== 'undefined';
}
