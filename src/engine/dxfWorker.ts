import { importFromDxf, type DxfConversionReport } from './dxf';

interface DxfWorkerRequest {
  id: number;
  dxfText: string;
  filename: string;
}

interface DxfWorkerResponse {
  id: number;
  ok: boolean;
  result?: DxfConversionReport;
  error?: string;
}

// Guard so importing helper functions inside Node tests never crashes on `self`
if (typeof self !== 'undefined' && typeof (self as unknown as Worker).postMessage === 'function') {
  self.onmessage = (ev: MessageEvent<DxfWorkerRequest>) => {
    const { id, dxfText, filename } = ev.data;
    try {
      const result = importFromDxf(dxfText, filename);
      const reply: DxfWorkerResponse = { id, ok: true, result };
      (self as unknown as Worker).postMessage(reply);
    } catch (err) {
      const reply: DxfWorkerResponse = {
        id,
        ok: false,
        error: err instanceof Error ? err.message : 'DXF worker parsing failed.',
      };
      (self as unknown as Worker).postMessage(reply);
    }
  };
}
