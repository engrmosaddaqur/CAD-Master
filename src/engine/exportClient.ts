import { exportToDxf, type DxfConversionReport, type DxfExportOptions } from './dxf';
import { exportToSvg } from './svgExchange';
import { generateVectorPdf } from './pdfPrint';
import { generatePublishPackagePdf } from './advancedDrafting';
import type { DrawingDocument, PageSetup } from './types';
import type { PublishPackagePdfOptions } from './exportWorker';

let exportWorkerInstance: Worker | null = null;
let exportJobSeq = 1;
const pendingExportJobs = new Map<
  number,
  { resolve: (value: unknown) => void; reject: (err: Error) => void }
>();

const EXPORT_WORKER_ENTITY_THRESHOLD = 1500;

function getExportWorker(): Worker | null {
  if (typeof Worker === 'undefined' || typeof window === 'undefined') return null;
  if (exportWorkerInstance) return exportWorkerInstance;
  try {
    const w = new Worker(new URL('./exportWorker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (
      ev: MessageEvent<{ id: number; ok: boolean; result?: unknown; error?: string }>
    ) => {
      const job = pendingExportJobs.get(ev.data.id);
      if (!job) return;
      pendingExportJobs.delete(ev.data.id);
      if (ev.data.ok && ev.data.result !== undefined) job.resolve(ev.data.result);
      else job.reject(new Error(ev.data.error || 'Export worker failed.'));
    };
    w.onerror = () => {
      for (const job of pendingExportJobs.values()) {
        job.reject(new Error('Export worker encountered a fatal error.'));
      }
      pendingExportJobs.clear();
      exportWorkerInstance = null;
    };
    exportWorkerInstance = w;
    return w;
  } catch {
    return null;
  }
}

/**
 * Serializes a DrawingDocument to DXF in a Web Worker for large drawings
 * (>= 1,500 entities), falling back gracefully to synchronous export in smaller
 * drawings or non-worker environments.
 */
export async function exportDxfAsync(
  doc: DrawingDocument,
  options?: DxfExportOptions
): Promise<{ report: DxfConversionReport; ranInWorker: boolean }> {
  if (doc.entities.length < EXPORT_WORKER_ENTITY_THRESHOLD) {
    return { report: exportToDxf(doc, options), ranInWorker: false };
  }
  const w = getExportWorker();
  if (!w) {
    return { report: exportToDxf(doc, options), ranInWorker: false };
  }
  const id = exportJobSeq++;
  return new Promise((resolve) => {
    pendingExportJobs.set(id, {
      resolve: (report) => resolve({ report: report as DxfConversionReport, ranInWorker: true }),
      reject: () => resolve({ report: exportToDxf(doc, options), ranInWorker: false }),
    });
    w.postMessage({ id, kind: 'dxf', doc, options });
  });
}

/**
 * Serializes a DrawingDocument to SVG in a Web Worker for large drawings
 * (>= 1,500 entities), falling back gracefully to synchronous export when needed.
 */
export async function exportSvgAsync(
  doc: DrawingDocument,
  options: { background?: 'dark' | 'light' } = {}
): Promise<{ result: { svgText: string; exportedEntities: number }; ranInWorker: boolean }> {
  if (doc.entities.length < EXPORT_WORKER_ENTITY_THRESHOLD) {
    return { result: exportToSvg(doc, options), ranInWorker: false };
  }
  const w = getExportWorker();
  if (!w) {
    return { result: exportToSvg(doc, options), ranInWorker: false };
  }
  const id = exportJobSeq++;
  return new Promise((resolve) => {
    pendingExportJobs.set(id, {
      resolve: (res) =>
        resolve({
          result: res as { svgText: string; exportedEntities: number },
          ranInWorker: true,
        }),
      reject: () => resolve({ result: exportToSvg(doc, options), ranInWorker: false }),
    });
    w.postMessage({ id, kind: 'svg', doc, options });
  });
}

/**
 * Compiles a single-sheet vector PDF in a Web Worker for large drawings
 * (>= 1,500 entities), transferring the resulting ArrayBuffer back without copy.
 */
export async function exportPdfAsync(
  doc: DrawingDocument,
  options: PageSetup
): Promise<{ bytes: Uint8Array; ranInWorker: boolean }> {
  if (doc.entities.length < EXPORT_WORKER_ENTITY_THRESHOLD) {
    return { bytes: generateVectorPdf(doc, options), ranInWorker: false };
  }
  const w = getExportWorker();
  if (!w) {
    return { bytes: generateVectorPdf(doc, options), ranInWorker: false };
  }
  const id = exportJobSeq++;
  return new Promise((resolve) => {
    pendingExportJobs.set(id, {
      resolve: (bytes) => resolve({ bytes: bytes as Uint8Array, ranInWorker: true }),
      reject: () => resolve({ bytes: generateVectorPdf(doc, options), ranInWorker: false }),
    });
    w.postMessage({ id, kind: 'pdf_single', doc, options });
  });
}

/**
 * Compiles a multi-sheet batch publish PDF package in a Web Worker for large
 * drawings (>= 1,500 entities), with graceful synchronous fallback.
 */
export async function exportPublishPackagePdfAsync(
  doc: DrawingDocument,
  options: PublishPackagePdfOptions
): Promise<{ bytes: Uint8Array; ranInWorker: boolean }> {
  if (doc.entities.length < EXPORT_WORKER_ENTITY_THRESHOLD && options.layoutIds.length < 4) {
    return { bytes: generatePublishPackagePdf(doc, options), ranInWorker: false };
  }
  const w = getExportWorker();
  if (!w) {
    return { bytes: generatePublishPackagePdf(doc, options), ranInWorker: false };
  }
  const id = exportJobSeq++;
  return new Promise((resolve) => {
    pendingExportJobs.set(id, {
      resolve: (bytes) => resolve({ bytes: bytes as Uint8Array, ranInWorker: true }),
      reject: () => resolve({ bytes: generatePublishPackagePdf(doc, options), ranInWorker: false }),
    });
    w.postMessage({ id, kind: 'pdf_package', doc, options });
  });
}

export function isExportWorkerSupported(): boolean {
  return typeof Worker !== 'undefined' && typeof window !== 'undefined';
}
