import { exportToDxf, type DxfConversionReport, type DxfExportOptions } from './dxf';
import { exportToSvg } from './svgExchange';
import { generateVectorPdf } from './pdfPrint';
import { generatePublishPackagePdf } from './advancedDrafting';
import type { DrawingDocument, PageSetup } from './types';

export interface PublishPackagePdfOptions {
  layoutIds: string[];
  colorMode?: 'color' | 'monochrome';
  includePlotStamp?: boolean;
  paperSizeOverride?: PageSetup['paperSize'];
}

type ExportWorkerRequest =
  | { id: number; kind: 'dxf'; doc: DrawingDocument; options?: DxfExportOptions }
  | { id: number; kind: 'svg'; doc: DrawingDocument; options?: { background?: 'dark' | 'light' } }
  | { id: number; kind: 'pdf_single'; doc: DrawingDocument; options: PageSetup }
  | { id: number; kind: 'pdf_package'; doc: DrawingDocument; options: PublishPackagePdfOptions };

type ExportWorkerResponse =
  | { id: number; ok: true; kind: 'dxf'; result: DxfConversionReport }
  | { id: number; ok: true; kind: 'svg'; result: { svgText: string; exportedEntities: number } }
  | { id: number; ok: true; kind: 'pdf_single' | 'pdf_package'; result: Uint8Array }
  | { id: number; ok: false; error: string };

// Guard so importing inside Node tests never crashes on `self`
if (typeof self !== 'undefined' && typeof (self as unknown as Worker).postMessage === 'function') {
  self.onmessage = (ev: MessageEvent<ExportWorkerRequest>) => {
    const req = ev.data;
    const workerSelf = self as unknown as Worker;
    try {
      if (req.kind === 'dxf') {
        const result = exportToDxf(req.doc, req.options);
        const reply: ExportWorkerResponse = { id: req.id, ok: true, kind: 'dxf', result };
        workerSelf.postMessage(reply);
      } else if (req.kind === 'svg') {
        const result = exportToSvg(req.doc, req.options);
        const reply: ExportWorkerResponse = { id: req.id, ok: true, kind: 'svg', result };
        workerSelf.postMessage(reply);
      } else if (req.kind === 'pdf_single') {
        const result = generateVectorPdf(req.doc, req.options);
        const reply: ExportWorkerResponse = { id: req.id, ok: true, kind: 'pdf_single', result };
        workerSelf.postMessage(reply, [result.buffer]);
      } else {
        const result = generatePublishPackagePdf(req.doc, req.options);
        const reply: ExportWorkerResponse = { id: req.id, ok: true, kind: 'pdf_package', result };
        workerSelf.postMessage(reply, [result.buffer]);
      }
    } catch (err) {
      const reply: ExportWorkerResponse = {
        id: req.id,
        ok: false,
        error: err instanceof Error ? err.message : 'Export worker failed.',
      };
      workerSelf.postMessage(reply);
    }
  };
}
