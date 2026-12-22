/**
 * CAD Master Phase 1 — Dedicated Web Worker for DWG & DXF Parsing.
 * Runs @mlightcad/libredwg-web off the main UI thread so large drawings never freeze the viewport.
 * Original file bytes are never modified.
 */
import {
  importDxfViaLibreDwg,
  importFromDwg,
  type DwgImportProgress,
} from '../../engine/dwg';
import { importFromDxf } from '../../engine/dxf';
import { mapDrawingDocumentToViewer } from './viewerMapper';
import type { ViewerDocument, ViewerParseProgress } from '../types';

export interface ViewerParserWorkerRequest {
  id: number;
  filename: string;
  format: 'dwg' | 'dxf';
  buffer: ArrayBuffer;
}

export type ViewerParserWorkerResponse =
  | { type: 'ready' }
  | { type: 'progress'; id: number; progress: ViewerParseProgress }
  | { type: 'result'; id: number; document: ViewerDocument }
  | { type: 'error'; id: number; message: string };

const workerScope = self as unknown as {
  onmessage: ((ev: MessageEvent<ViewerParserWorkerRequest>) => void) | null;
  postMessage: (msg: ViewerParserWorkerResponse) => void;
};

async function computeSha256Hex(buffer: ArrayBuffer): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const digest = await crypto.subtle.digest('SHA-256', buffer);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback if subtle crypto is unavailable in context
  }
  return 'unavailable';
}

function mapProgress(p: DwgImportProgress): ViewerParseProgress {
  const stage: ViewerParseProgress['stage'] =
    p.stage === 'wasm'
      ? 'wasm'
      : p.stage === 'reading'
        ? 'reading'
        : p.stage === 'converting'
          ? 'converting'
          : 'mapping';
  return {
    stage,
    label: p.label,
    percent: Math.max(5, Math.min(98, p.percent ?? 40)),
  };
}

workerScope.onmessage = async (ev: MessageEvent<ViewerParserWorkerRequest>) => {
  const { id, filename, format, buffer } = ev.data;
  const startedAt = performance.now();

  try {
    workerScope.postMessage({
      type: 'progress',
      id,
      progress: { stage: 'reading', label: `Reading "${filename}" (read-only copy)...`, percent: 8 },
    });

    const sha256 = await computeSha256Hex(buffer);
    const onDwgProgress = (p: DwgImportProgress) => {
      workerScope.postMessage({ type: 'progress', id, progress: mapProgress(p) });
    };

    let report;
    if (format === 'dwg') {
      report = await importFromDwg(buffer, filename, onDwgProgress);
    } else {
      const head = new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(buffer, 0, Math.min(24, buffer.byteLength)));
      const isBinaryDxf = head.startsWith('AutoCAD Binary DXF');
      if (isBinaryDxf) {
        report = await importDxfViaLibreDwg(buffer, filename, onDwgProgress);
      } else {
        const text = new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(buffer));
        workerScope.postMessage({
          type: 'progress',
          id,
          progress: { stage: 'converting', label: `Parsing ASCII DXF "${filename}"...`, percent: 45 },
        });
        report = importFromDxf(text, filename);
      }
    }

    if (!report.document) {
      throw new Error(report.warnings?.[0] || `Could not parse "${filename}" as a valid ${format.toUpperCase()} drawing.`);
    }

    const viewerDoc = mapDrawingDocumentToViewer(report.document, {
      filename,
      format,
      dwgVersion: 'dwgVersion' in report ? (report as { dwgVersion?: string }).dwgVersion : undefined,
      byteSize: buffer.byteLength,
      sha256,
      warnings: report.warnings,
      parsedVia: 'worker',
      parseDurationMs: Math.round(performance.now() - startedAt),
    });

    workerScope.postMessage({
      type: 'progress',
      id,
      progress: { stage: 'done', label: `Loaded ${viewerDoc.entities.length.toLocaleString()} entities`, percent: 100 },
    });
    workerScope.postMessage({ type: 'result', id, document: viewerDoc });
  } catch (err) {
    workerScope.postMessage({
      type: 'error',
      id,
      message: err instanceof Error ? err.message : String(err),
    });
  }
};

workerScope.postMessage({ type: 'ready' });
