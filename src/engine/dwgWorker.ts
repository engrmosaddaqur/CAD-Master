import {
  importDxfViaLibreDwg,
  importFromDwg,
  type DwgImportProgress,
} from './dwg';

export interface DwgWorkerRequest {
  id: number;
  mode: 'dwg' | 'binary-dxf';
  buffer: ArrayBuffer;
  filename: string;
}

export type DwgWorkerResponse =
  | { type: 'ready' }
  | { type: 'progress'; id: number; progress: DwgImportProgress }
  | {
      type: 'result';
      id: number;
      report: Awaited<ReturnType<typeof importFromDwg>>;
    }
  | { type: 'error'; id: number; message: string };

const workerScope = self as unknown as {
  onmessage: ((ev: MessageEvent<DwgWorkerRequest>) => void) | null;
  postMessage: (msg: DwgWorkerResponse) => void;
};

workerScope.onmessage = async (ev: MessageEvent<DwgWorkerRequest>) => {
  const { id, mode, buffer, filename } = ev.data;
  try {
    const onProgress = (progress: DwgImportProgress) => {
      workerScope.postMessage({ type: 'progress', id, progress });
    };
    const report =
      mode === 'binary-dxf'
        ? await importDxfViaLibreDwg(buffer, filename, onProgress)
        : await importFromDwg(buffer, filename, onProgress);
    workerScope.postMessage({ type: 'result', id, report });
  } catch (err) {
    workerScope.postMessage({
      type: 'error',
      id,
      message: err instanceof Error ? err.message : String(err),
    });
  }
};

workerScope.postMessage({ type: 'ready' });
