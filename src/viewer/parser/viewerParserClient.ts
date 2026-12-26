/**
 * CAD Master Phase 1 — Main-thread client for the DWG/DXF Web Worker parser.
 * Guarantees original file bytes are copied read-only and never modified.
 */
import { importDxfViaLibreDwg, importFromDwg } from '../../engine/dwg';
import { importFromDxf } from '../../engine/dxf';
import { mapDrawingDocumentToViewer } from './viewerMapper';
import type { ViewerDocument, ViewerParseProgress } from '../types';
import type {
  ViewerParserWorkerRequest,
  ViewerParserWorkerResponse,
} from './viewerParserWorker';

let cachedWorker: Worker | null = null;
let readyPromise: Promise<Worker> | null = null;
let nextReqId = 1;

const pendingJobs = new Map<
  number,
  {
    resolve: (doc: ViewerDocument) => void;
    reject: (err: Error) => void;
    onProgress?: (p: ViewerParseProgress) => void;
  }
>();

function detectFormat(filename: string): 'dwg' | 'dxf' {
  const lower = filename.trim().toLowerCase();
  return lower.endsWith('.dxf') ? 'dxf' : 'dwg';
}

function failAllPending(reason: string): void {
  for (const job of pendingJobs.values()) {
    job.reject(new Error(reason));
  }
  pendingJobs.clear();
}

function acquireParserWorker(): Promise<Worker> {
  if (typeof Worker === 'undefined') {
    return Promise.reject(new Error('Web Workers are unavailable in this runtime.'));
  }
  if (readyPromise) return readyPromise;

  readyPromise = new Promise<Worker>((resolve, reject) => {
    try {
      const worker = new Worker(new URL('./viewerParserWorker.ts', import.meta.url), {
        type: 'module',
      });
      let settled = false;
      const timer = globalThis.setTimeout(() => {
        if (!settled) {
          settled = true;
          worker.terminate();
          cachedWorker = null;
          readyPromise = null;
          reject(new Error('Parser worker startup timed out.'));
        }
      }, 5000);

      worker.onmessage = (ev: MessageEvent<ViewerParserWorkerResponse>) => {
        const msg = ev.data;
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'ready') {
          if (!settled) {
            settled = true;
            globalThis.clearTimeout(timer);
            cachedWorker = worker;
            resolve(worker);
          }
          return;
        }
        const job = pendingJobs.get(msg.id);
        if (!job) return;
        if (msg.type === 'progress') {
          job.onProgress?.(msg.progress);
        } else if (msg.type === 'result') {
          pendingJobs.delete(msg.id);
          job.resolve(msg.document);
        } else if (msg.type === 'error') {
          pendingJobs.delete(msg.id);
          job.reject(new Error(msg.message));
        }
      };

      worker.onerror = (err) => {
        if (!settled) {
          settled = true;
          globalThis.clearTimeout(timer);
          cachedWorker = null;
          readyPromise = null;
          reject(new Error(err.message || 'Parser worker failed to start.'));
          return;
        }
        cachedWorker = null;
        readyPromise = null;
        failAllPending(err.message || 'Parser worker crashed.');
      };
    } catch (err) {
      cachedWorker = null;
      readyPromise = null;
      reject(err instanceof Error ? err : new Error(String(err)));
    }
  });

  return readyPromise;
}

async function computeSha256Hex(buffer: ArrayBuffer): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const digest = await crypto.subtle.digest('SHA-256', buffer);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // ignore
  }
  return 'unavailable';
}

async function parseOnMainThread(
  buffer: ArrayBuffer,
  filename: string,
  format: 'dwg' | 'dxf',
  onProgress?: (p: ViewerParseProgress) => void
): Promise<ViewerDocument> {
  const startedAt = performance.now();
  const sha256 = await computeSha256Hex(buffer);
  onProgress?.({ stage: 'wasm', label: `Parsing "${filename}" on fallback thread...`, percent: 30 });

  let report;
  if (format === 'dwg') {
    report = await importFromDwg(buffer, filename);
  } else {
    const head = new TextDecoder('utf-8', { fatal: false }).decode(
      new Uint8Array(buffer, 0, Math.min(24, buffer.byteLength))
    );
    if (head.startsWith('AutoCAD Binary DXF')) {
      report = await importDxfViaLibreDwg(buffer, filename);
    } else {
      const text = new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(buffer));
      report = importFromDxf(text, filename);
    }
  }

  if (!report.document) {
    throw new Error(report.warnings?.[0] || `Could not parse "${filename}" as a valid ${format.toUpperCase()} drawing.`);
  }

  onProgress?.({ stage: 'done', label: 'Complete', percent: 100 });
  return mapDrawingDocumentToViewer(report.document, {
    filename,
    format,
    dwgVersion: 'dwgVersion' in report ? (report as { dwgVersion?: string }).dwgVersion : undefined,
    byteSize: buffer.byteLength,
    sha256,
    warnings: report.warnings,
    parsedVia: 'main',
    parseDurationMs: Math.round(performance.now() - startedAt),
  });
}

export class ViewerParseAbortError extends Error {
  constructor(message = 'Drawing parsing cancelled.') {
    super(message);
    this.name = 'AbortError';
  }
}

export function isParseAbortError(err: unknown): boolean {
  return err instanceof Error && (err.name === 'AbortError' || err instanceof ViewerParseAbortError);
}

/**
 * Cancels any currently running worker parse job and resets the worker cleanly.
 */
export function cancelActiveParse(reason = 'Drawing parsing cancelled.'): void {
  const err = new ViewerParseAbortError(reason);
  for (const job of pendingJobs.values()) {
    job.reject(err);
  }
  pendingJobs.clear();
  if (cachedWorker) {
    try {
      cachedWorker.terminate();
    } catch {
      // ignore
    }
  }
  cachedWorker = null;
  readyPromise = null;
}

/**
 * Parses a DWG or DXF file into an immutable read-only ViewerDocument using a Web Worker.
 * Clones the ArrayBuffer before transfer so the caller's bytes are never altered.
 */
export async function parseDrawingBytes(
  sourceBuffer: ArrayBuffer,
  filename: string,
  onProgress?: (p: ViewerParseProgress) => void,
  signal?: AbortSignal
): Promise<ViewerDocument> {
  if (signal?.aborted) {
    throw new ViewerParseAbortError();
  }
  const format = detectFormat(filename);
  const copy = sourceBuffer.slice(0);

  let abortListener: (() => void) | null = null;

  try {
    const worker = await acquireParserWorker();
    if (signal?.aborted) {
      throw new ViewerParseAbortError();
    }
    const id = nextReqId++;
    return await new Promise<ViewerDocument>((resolve, reject) => {
      const cleanup = () => {
        if (signal && abortListener) {
          signal.removeEventListener('abort', abortListener);
          abortListener = null;
        }
      };
      pendingJobs.set(id, {
        resolve: (doc) => {
          cleanup();
          resolve(doc);
        },
        reject: (err) => {
          cleanup();
          reject(err);
        },
        onProgress,
      });
      if (signal) {
        abortListener = () => {
          if (pendingJobs.has(id)) {
            pendingJobs.delete(id);
            cancelActiveParse();
            reject(new ViewerParseAbortError());
          }
        };
        signal.addEventListener('abort', abortListener, { once: true });
      }
      const msg: ViewerParserWorkerRequest = { id, filename, format, buffer: copy };
      // Transfer our private copy so zero memory duplication occurs
      worker.postMessage(msg, [copy]);
    });
  } catch (err) {
    if (isParseAbortError(err) || signal?.aborted) {
      throw new ViewerParseAbortError();
    }
    const doc = await parseOnMainThread(sourceBuffer.slice(0), filename, format, onProgress);
    if (signal?.aborted) {
      throw new ViewerParseAbortError();
    }
    return doc;
  }
}

export async function parseDrawingFile(
  file: File,
  onProgress?: (p: ViewerParseProgress) => void,
  signal?: AbortSignal
): Promise<ViewerDocument> {
  if (signal?.aborted) {
    throw new ViewerParseAbortError();
  }
  onProgress?.({ stage: 'reading', label: `Opening "${file.name}"...`, percent: 5 });
  const raw = await file.arrayBuffer();
  if (signal?.aborted) {
    throw new ViewerParseAbortError();
  }
  return parseDrawingBytes(raw, file.name, onProgress, signal);
}

export function disposeParserWorker(): void {
  if (cachedWorker) {
    try {
      cachedWorker.terminate();
    } catch {
      // ignore
    }
  }
  cachedWorker = null;
  readyPromise = null;
  failAllPending('Parser worker disposed.');
}
