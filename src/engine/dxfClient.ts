import { importFromDxf, type DxfConversionReport } from './dxf';

let dxfWorkerInstance: Worker | null = null;
let dxfJobSeq = 1;
const pendingDxfJobs = new Map<
  number,
  { resolve: (value: DxfConversionReport) => void; reject: (err: Error) => void }
>();

const WORKER_THRESHOLD_BYTES = 180_000;

function getDxfWorker(): Worker | null {
  if (typeof Worker === 'undefined' || typeof window === 'undefined') return null;
  if (dxfWorkerInstance) return dxfWorkerInstance;
  try {
    const w = new Worker(new URL('./dxfWorker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (
      ev: MessageEvent<{ id: number; ok: boolean; result?: DxfConversionReport; error?: string }>
    ) => {
      const job = pendingDxfJobs.get(ev.data.id);
      if (!job) return;
      pendingDxfJobs.delete(ev.data.id);
      if (ev.data.ok && ev.data.result) job.resolve(ev.data.result);
      else job.reject(new Error(ev.data.error || 'DXF worker failed.'));
    };
    w.onerror = () => {
      for (const job of pendingDxfJobs.values()) {
        job.reject(new Error('DXF worker encountered a fatal error.'));
      }
      pendingDxfJobs.clear();
      dxfWorkerInstance = null;
    };
    dxfWorkerInstance = w;
    return w;
  } catch {
    return null;
  }
}

/**
 * Parses DXF text in a dedicated Web Worker for larger drawings so the UI stays
 * responsive, falling back gracefully to synchronous parsing when needed.
 */
export async function parseDxfAsync(
  dxfText: string,
  filename = 'Imported.dxf'
): Promise<{ report: DxfConversionReport; ranInWorker: boolean }> {
  if (dxfText.length < WORKER_THRESHOLD_BYTES) {
    return { report: importFromDxf(dxfText, filename), ranInWorker: false };
  }
  const w = getDxfWorker();
  if (!w) {
    return { report: importFromDxf(dxfText, filename), ranInWorker: false };
  }
  const id = dxfJobSeq++;
  return new Promise((resolve) => {
    pendingDxfJobs.set(id, {
      resolve: (report) => resolve({ report, ranInWorker: true }),
      reject: () => resolve({ report: importFromDxf(dxfText, filename), ranInWorker: false }),
    });
    w.postMessage({ id, dxfText, filename });
  });
}

export function isDxfWorkerSupported(): boolean {
  return typeof Worker !== 'undefined' && typeof window !== 'undefined';
}
