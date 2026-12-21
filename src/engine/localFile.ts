export type EditableDiskFormat = 'dwg' | 'cmd' | 'dxf' | 'cadmaster' | 'dwt' | 'dws' | 'json';
export type ExportDiskFormat = EditableDiskFormat | 'svg' | 'png' | 'pdf' | 'stl' | 'obj';

export interface FileSavePayload {
  text?: string;
  bytes?: Uint8Array;
  mimeType: string;
}

export interface FilePickerHandle {
  name: string;
  createWritable: () => Promise<{
    write: (data: Blob | Uint8Array | string) => Promise<void>;
    close: () => Promise<void>;
  }>;
  queryPermission?: (descriptor?: { mode?: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
  requestPermission?: (descriptor?: { mode?: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
  getFile?: () => Promise<File>;
}

export interface ElectronFileBridge {
  windowControl?: (action: string) => void;
  platform?: string;
  openFileDialog?: () => Promise<{
    canceled: boolean;
    filePath?: string;
    fileName?: string;
    bytes?: Uint8Array;
  }>;
  saveFileDialog?: (opts: {
    defaultPath?: string;
    filters?: Array<{ name: string; extensions: string[] }>;
  }) => Promise<{
    canceled: boolean;
    filePath?: string;
    fileName?: string;
  }>;
  writeFile?: (payload: {
    filePath: string;
    data: string | Uint8Array;
  }) => Promise<{ ok: boolean; error?: string }>;
}

export interface CapacitorFilesystemPlugin {
  writeFile: (opts: {
    path: string;
    data: string;
    directory?: string;
    encoding?: string;
    recursive?: boolean;
  }) => Promise<{ uri: string }>;
  getUri?: (opts: { path: string; directory?: string }) => Promise<{ uri: string }>;
}

export interface CapacitorSharePlugin {
  share: (opts: {
    title?: string;
    text?: string;
    url?: string;
    files?: string[];
    dialogTitle?: string;
  }) => Promise<unknown>;
}

export type FileSaveTarget =
  | {
      kind: 'electron';
      filePath: string;
      fileName: string;
      format: EditableDiskFormat;
    }
  | {
      kind: 'handle';
      handle: FilePickerHandle;
      fileName: string;
      format: EditableDiskFormat;
    }
  | {
      kind: 'capacitor';
      path: string;
      directory: string;
      fileName: string;
      format: EditableDiskFormat;
    };

export type OpenLocalFileResult =
  | { status: 'opened'; file: File; target: FileSaveTarget | null }
  | { status: 'canceled' }
  | { status: 'fallback_input' };

export type SaveLocalFileResult =
  | { status: 'saved'; fileName: string; target: FileSaveTarget | null; uri?: string }
  | { status: 'downloaded'; fileName: string; blockedReason: 'iframe' | 'unsupported' }
  | { status: 'canceled' }
  | { status: 'error'; error: string };

interface PickerWindow {
  electronAPI?: ElectronFileBridge;
  Capacitor?: {
    isNativePlatform?: () => boolean;
    getPlatform?: () => string;
    Plugins?: {
      Filesystem?: CapacitorFilesystemPlugin;
      Share?: CapacitorSharePlugin;
    };
  };
  showOpenFilePicker?: (opts?: unknown) => Promise<FilePickerHandle[]>;
  showSaveFilePicker?: (opts?: unknown) => Promise<FilePickerHandle>;
  indexedDB?: IDBFactory;
  top?: unknown;
  self?: unknown;
}

function getHostWindow(): PickerWindow | null {
  if (typeof window === 'undefined') return null;
  return window as unknown as PickerWindow;
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, Math.min(i + chunk, bytes.length)));
  }
  return btoa(binary);
}

export function getCapacitorBridge(): {
  platform: string;
  filesystem: CapacitorFilesystemPlugin | null;
  share: CapacitorSharePlugin | null;
} | null {
  const win = getHostWindow();
  const cap = win?.Capacitor;
  if (!cap) return null;
  const platform = typeof cap.getPlatform === 'function' ? cap.getPlatform() : 'web';
  const isNative =
    typeof cap.isNativePlatform === 'function'
      ? cap.isNativePlatform()
      : platform === 'android' || platform === 'ios';
  if (!isNative) return null;
  const filesystem = cap.Plugins?.Filesystem || null;
  const share = cap.Plugins?.Share || null;
  if (!filesystem && !share) return null;
  return { platform, filesystem, share };
}

export function getElectronFileBridge(): ElectronFileBridge | null {
  const win = getHostWindow();
  if (!win?.electronAPI) return null;
  if (
    typeof win.electronAPI.openFileDialog === 'function' &&
    typeof win.electronAPI.saveFileDialog === 'function' &&
    typeof win.electronAPI.writeFile === 'function'
  ) {
    return win.electronAPI;
  }
  return null;
}

export function isCrossOriginIframe(): boolean {
  const win = getHostWindow();
  if (!win) return false;
  try {
    if (win.self === win.top) return false;
    void (win.top as Window).location.href;
    return false;
  } catch {
    return true;
  }
}

export function canUseNativeFilePicker(mode: 'open' | 'save'): boolean {
  if (getElectronFileBridge()) return true;
  const win = getHostWindow();
  if (!win) return false;
  if (mode === 'open') {
    return typeof win.showOpenFilePicker === 'function' && !isCrossOriginIframe();
  }
  // Always attempt native showSaveFilePicker when API exists unless cross-origin frame blocks it;
  // callers still catch SecurityError cleanly and fall back.
  return typeof win.showSaveFilePicker === 'function' && !isCrossOriginIframe();
}

export function canAttemptNativeSaveDialog(): boolean {
  if (getElectronFileBridge()) return true;
  const win = getHostWindow();
  return Boolean(win && typeof win.showSaveFilePicker === 'function');
}

export function isFileSystemAccessSupported(): boolean {
  const win = getHostWindow();
  return Boolean(win && typeof win.showSaveFilePicker === 'function');
}

export function inferEditableDiskFormat(filename: string): EditableDiskFormat | null {
  const lower = filename.trim().toLowerCase();
  if (lower.endsWith('.dwg')) return 'dwg';
  if (lower.endsWith('.cmd')) return 'cmd';
  if (lower.endsWith('.dxf')) return 'dxf';
  if (lower.endsWith('.dwt')) return 'dwt';
  if (lower.endsWith('.dws')) return 'dws';
  if (lower.endsWith('.cadmaster')) return 'cadmaster';
  if (lower.endsWith('.json')) return 'json';
  return null;
}

export function inferExportDiskFormat(filename: string): ExportDiskFormat | null {
  const editable = inferEditableDiskFormat(filename);
  if (editable) return editable;
  const lower = filename.trim().toLowerCase();
  if (lower.endsWith('.pdf')) return 'pdf';
  if (lower.endsWith('.svg')) return 'svg';
  if (lower.endsWith('.png')) return 'png';
  return null;
}

export function normalizeSaveFilename(baseName: string, format: ExportDiskFormat): string {
  const clean = baseName
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\.(dwg|cmd|dxf|dwt|dws|cadmaster|json|svg|png|pdf|stl|obj)$/i, '')
    .trim();
  const stem = clean || 'Drawing1';
  return `${stem}.${format}`;
}

export function triggerBrowserDownload(blob: Blob, filename: string): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  if (a.style) a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    try {
      a.remove();
    } catch {
      // ignore if removed
    }
    URL.revokeObjectURL(url);
  }, 5000);
}

function payloadToBlob(payload: FileSavePayload): Blob {
  if (payload.bytes) {
    const copy = new Uint8Array(payload.bytes.byteLength);
    copy.set(payload.bytes);
    return new Blob([copy.buffer], { type: payload.mimeType });
  }
  return new Blob([payload.text ?? ''], { type: payload.mimeType });
}

function payloadToWriteData(payload: FileSavePayload): string | Uint8Array {
  if (payload.bytes) return payload.bytes;
  return payload.text ?? '';
}

function isEditableDiskFormat(fmt: ExportDiskFormat): fmt is EditableDiskFormat {
  return fmt === 'dwg' || fmt === 'cmd' || fmt === 'dxf' || fmt === 'cadmaster' || fmt === 'dwt' || fmt === 'dws' || fmt === 'json';
}

function getFormatFilters(format: ExportDiskFormat): {
  electronFilters: Array<{ name: string; extensions: string[] }>;
  webTypes: Array<{ description: string; accept: Record<string, string[]> }>;
} {
  switch (format) {
    case 'dwg':
      return {
        electronFilters: [{ name: 'CAD Drawing (*.dwg)', extensions: ['dwg'] }],
        webTypes: [{ description: 'CAD Drawing (*.dwg)', accept: { 'application/octet-stream': ['.dwg'] } }],
      };
    case 'cmd':
      return {
        electronFilters: [{ name: 'CAD MASTER Native Drawing (*.cmd)', extensions: ['cmd'] }],
        webTypes: [{ description: 'CAD MASTER Native Drawing (*.cmd)', accept: { 'application/vnd.cadmaster.cmd+json': ['.cmd'], 'application/json': ['.cmd'] } }],
      };
    case 'dxf':
      return {
        electronFilters: [{ name: 'Vector Exchange DXF (*.dxf)', extensions: ['dxf'] }],
        webTypes: [{ description: 'Vector Exchange DXF (*.dxf)', accept: { 'text/plain': ['.dxf'] } }],
      };
    case 'dwt':
      return {
        electronFilters: [{ name: 'Drawing Template (*.dwt)', extensions: ['dwt'] }],
        webTypes: [{ description: 'Drawing Template (*.dwt)', accept: { 'text/plain': ['.dwt'] } }],
      };
    case 'dws':
      return {
        electronFilters: [{ name: 'Drawing Standards (*.dws)', extensions: ['dws'] }],
        webTypes: [{ description: 'Drawing Standards (*.dws)', accept: { 'text/plain': ['.dws'] } }],
      };
    case 'cadmaster':
      return {
        electronFilters: [{ name: 'CAD MASTER Legacy Project (*.cadmaster)', extensions: ['cadmaster'] }],
        webTypes: [{ description: 'CAD MASTER Legacy Project (*.cadmaster)', accept: { 'application/json': ['.cadmaster'] } }],
      };
    case 'json':
      return {
        electronFilters: [{ name: 'CAD JSON Drawing (*.json)', extensions: ['json'] }],
        webTypes: [{ description: 'CAD JSON Drawing (*.json)', accept: { 'application/json': ['.json'] } }],
      };
    case 'svg':
      return {
        electronFilters: [{ name: 'Scalable Vector Graphics (*.svg)', extensions: ['svg'] }],
        webTypes: [{ description: 'Scalable Vector Graphics (*.svg)', accept: { 'image/svg+xml': ['.svg'] } }],
      };
    case 'png':
      return {
        electronFilters: [{ name: 'PNG Image (*.png)', extensions: ['png'] }],
        webTypes: [{ description: 'High-Res PNG Image (*.png)', accept: { 'image/png': ['.png'] } }],
      };
    case 'pdf':
      return {
        electronFilters: [{ name: 'Vector PDF (*.pdf)', extensions: ['pdf'] }],
        webTypes: [{ description: 'Vector Plot PDF (*.pdf)', accept: { 'application/pdf': ['.pdf'] } }],
      };
    case 'stl':
      return {
        electronFilters: [{ name: '3D STL Mesh (*.stl)', extensions: ['stl'] }],
        webTypes: [{ description: 'ASCII STL 3D Mesh (*.stl)', accept: { 'model/stl': ['.stl'] } }],
      };
    case 'obj':
      return {
        electronFilters: [{ name: 'Wavefront 3D OBJ (*.obj)', extensions: ['obj'] }],
        webTypes: [{ description: 'Wavefront 3D OBJ (*.obj)', accept: { 'text/plain': ['.obj'] } }],
      };
  }
}

export async function openLocalFileWithPicker(): Promise<OpenLocalFileResult> {
  const bridge = getElectronFileBridge();
  if (bridge?.openFileDialog) {
    const res = await bridge.openFileDialog();
    if (res.canceled || !res.fileName || !res.bytes) {
      return { status: 'canceled' };
    }
    const copy = new Uint8Array(res.bytes.byteLength);
    copy.set(res.bytes);
    const file = new File([copy.buffer], res.fileName);
    const fmt = inferEditableDiskFormat(res.fileName);
    const target: FileSaveTarget | null =
      fmt && res.filePath
        ? {
            kind: 'electron',
            filePath: res.filePath,
            fileName: res.fileName,
            format: fmt,
          }
        : null;
    return { status: 'opened', file, target };
  }

  const win = getHostWindow();
  if (win && typeof win.showOpenFilePicker === 'function') {
    try {
      const handles = await win.showOpenFilePicker({
        multiple: false,
        types: [
          {
            description: 'CAD MASTER Drawings (.dwg, .cmd, .dxf, .dwt, .dws, .cadmaster, .json, .svg, .pdf)',
            accept: {
              'application/octet-stream': ['.dwg'],
              'text/plain': ['.dxf', '.dwt', '.dws'],
              'application/json': ['.cmd', '.cadmaster', '.json'],
              'image/svg+xml': ['.svg'],
              'application/pdf': ['.pdf'],
            },
          },
        ],
      });
      const handle = handles?.[0];
      if (!handle || typeof handle.getFile !== 'function') {
        return { status: 'canceled' };
      }
      const file = await handle.getFile();
      const fmt = inferEditableDiskFormat(file.name);
      const target: FileSaveTarget | null = fmt
        ? {
            kind: 'handle',
            handle,
            fileName: file.name,
            format: fmt,
          }
        : null;
      return { status: 'opened', file, target };
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return { status: 'canceled' };
      }
      // SecurityError inside cross-origin iframe or unsupported filter -> fall back to <input type="file">
      return { status: 'fallback_input' };
    }
  }

  return { status: 'fallback_input' };
}

export async function saveLocalFileWithPicker(
  suggestedName: string,
  format: ExportDiskFormat,
  buildPayload: () => Promise<FileSavePayload> | FileSavePayload
): Promise<SaveLocalFileResult> {
  const { electronFilters, webTypes } = getFormatFilters(format);
  const bridge = getElectronFileBridge();

  if (bridge?.saveFileDialog && bridge?.writeFile) {
    const pick = await bridge.saveFileDialog({
      defaultPath: suggestedName,
      filters: electronFilters,
    });
    if (pick.canceled || !pick.filePath) {
      return { status: 'canceled' };
    }
    const payload = await buildPayload();
    const writeRes = await bridge.writeFile({
      filePath: pick.filePath,
      data: payloadToWriteData(payload),
    });
    if (!writeRes.ok) {
      return { status: 'error', error: writeRes.error || 'Failed to write file to disk.' };
    }
    const finalName = pick.fileName || suggestedName;
    const editableFmt: EditableDiskFormat | null =
      isEditableDiskFormat(format) ? inferEditableDiskFormat(finalName) || format : null;
    const target: FileSaveTarget | null = editableFmt
      ? {
          kind: 'electron',
          filePath: pick.filePath,
          fileName: finalName,
          format: editableFmt,
        }
      : null;
    return { status: 'saved', fileName: finalName, target };
  }

  const win = getHostWindow();
  if (win && typeof win.showSaveFilePicker === 'function') {
    let handle: FilePickerHandle;
    try {
      handle = await win.showSaveFilePicker({
        suggestedName,
        types: webTypes,
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return { status: 'canceled' };
      }
      if (err instanceof TypeError) {
        try {
          handle = await win.showSaveFilePicker({
            suggestedName,
          });
        } catch (retryErr) {
          if (retryErr instanceof Error && retryErr.name === 'AbortError') {
            return { status: 'canceled' };
          }
          const payload = await buildPayload();
          triggerBrowserDownload(payloadToBlob(payload), suggestedName);
          const isIframe =
            retryErr instanceof Error &&
            (retryErr.name === 'SecurityError' || /cross.?origin|sub.?frame|user activation/i.test(retryErr.message));
          return {
            status: 'downloaded',
            fileName: suggestedName,
            blockedReason: isIframe ? 'iframe' : 'unsupported',
          };
        }
      } else {
        // Cross-origin iframe (SecurityError) or browser restriction -> fall back to download
        const payload = await buildPayload();
        triggerBrowserDownload(payloadToBlob(payload), suggestedName);
        const isIframe =
          err instanceof Error &&
          (err.name === 'SecurityError' || /cross.?origin|sub.?frame|user activation/i.test(err.message));
        return {
          status: 'downloaded',
          fileName: suggestedName,
          blockedReason: isIframe ? 'iframe' : 'unsupported',
        };
      }
    }

    try {
      const payload = await buildPayload();
      const writable = await handle.createWritable();
      await writable.write(payload.bytes ? new Uint8Array(payload.bytes) : (payload.text ?? ''));
      await writable.close();
      const finalName = handle.name || suggestedName;
      const editableFmt: EditableDiskFormat | null =
        isEditableDiskFormat(format) ? inferEditableDiskFormat(finalName) || format : null;
      const target: FileSaveTarget | null = editableFmt
        ? {
            kind: 'handle',
            handle,
            fileName: finalName,
            format: editableFmt,
          }
        : null;
      return { status: 'saved', fileName: finalName, target };
    } catch (err) {
      return {
        status: 'error',
        error: err instanceof Error ? err.message : 'Unable to write to the selected file.',
      };
    }
  }

  const capBridge = getCapacitorBridge();
  if (capBridge?.filesystem) {
    try {
      const payload = await buildPayload();
      const targetDir = 'DOCUMENTS';
      const relPath = `CAD MASTER/${suggestedName}`;
      const writeRes = await capBridge.filesystem.writeFile({
        path: relPath,
        data: payload.bytes ? uint8ToBase64(payload.bytes) : (payload.text ?? ''),
        directory: targetDir,
        encoding: payload.bytes ? undefined : 'utf8',
        recursive: true,
      });
      const editableFmt: EditableDiskFormat | null =
        isEditableDiskFormat(format) ? inferEditableDiskFormat(suggestedName) || format : null;
      const target: FileSaveTarget | null = editableFmt
        ? {
            kind: 'capacitor',
            path: relPath,
            directory: targetDir,
            fileName: suggestedName,
            format: editableFmt,
          }
        : null;
      return { status: 'saved', fileName: suggestedName, target, uri: writeRes?.uri };
    } catch (err) {
      return {
        status: 'error',
        error: err instanceof Error ? err.message : 'Unable to write file to device Documents folder.',
      };
    }
  }

  const payload = await buildPayload();
  triggerBrowserDownload(payloadToBlob(payload), suggestedName);
  return {
    status: 'downloaded',
    fileName: suggestedName,
    blockedReason: 'unsupported',
  };
}

/**
 * Opens the native OS Save As dialog directly with ALL AutoCAD & export formats selectable
 * in the OS "Save as type" dropdown (in Electron or standalone Chrome/Edge).
 */
export async function saveLocalFileWithNativeMultiDialog(
  suggestedName: string,
  defaultFormat: ExportDiskFormat,
  buildPayloadForFormat: (chosenExt: ExportDiskFormat, finalName: string) => Promise<FileSavePayload> | FileSavePayload
): Promise<SaveLocalFileResult> {
  const orderedFormats: ExportDiskFormat[] = [
    defaultFormat,
    ...(['dwg', 'cmd', 'dxf', 'dwt', 'dws', 'cadmaster', 'json', 'pdf', 'svg', 'png'] as ExportDiskFormat[]).filter(
      (f) => f !== defaultFormat
    ),
  ];
  const electronFilters = orderedFormats.flatMap((f) => getFormatFilters(f).electronFilters);
  const webTypes = orderedFormats.flatMap((f) => getFormatFilters(f).webTypes);

  const bridge = getElectronFileBridge();
  if (bridge?.saveFileDialog && bridge?.writeFile) {
    const pick = await bridge.saveFileDialog({
      defaultPath: suggestedName,
      filters: electronFilters,
    });
    if (pick.canceled || !pick.filePath) {
      return { status: 'canceled' };
    }
    const finalName = pick.fileName || suggestedName;
    const chosenFmt = inferExportDiskFormat(finalName) || defaultFormat;
    const payload = await buildPayloadForFormat(chosenFmt, finalName);
    const writeRes = await bridge.writeFile({
      filePath: pick.filePath,
      data: payloadToWriteData(payload),
    });
    if (!writeRes.ok) {
      return { status: 'error', error: writeRes.error || 'Failed to write file to disk.' };
    }
    const editableFmt: EditableDiskFormat | null = isEditableDiskFormat(chosenFmt) ? chosenFmt : null;
    const target: FileSaveTarget | null = editableFmt
      ? {
          kind: 'electron',
          filePath: pick.filePath,
          fileName: finalName,
          format: editableFmt,
        }
      : null;
    return { status: 'saved', fileName: finalName, target };
  }

  const win = getHostWindow();
  if (win && typeof win.showSaveFilePicker === 'function') {
    let handle: FilePickerHandle;
    try {
      handle = await win.showSaveFilePicker({
        suggestedName,
        types: webTypes,
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return { status: 'canceled' };
      }
      if (err instanceof TypeError) {
        // Retry once with single default filter in case browser rejected multi-type MIME entry
        try {
          handle = await win.showSaveFilePicker({
            suggestedName,
            types: getFormatFilters(defaultFormat).webTypes,
          });
        } catch (retryErr) {
          if (retryErr instanceof Error && retryErr.name === 'AbortError') {
            return { status: 'canceled' };
          }
          if (retryErr instanceof TypeError) {
            try {
              handle = await win.showSaveFilePicker({
                suggestedName,
              });
            } catch (plainErr) {
              if (plainErr instanceof Error && plainErr.name === 'AbortError') {
                return { status: 'canceled' };
              }
              const isIframe =
                plainErr instanceof Error &&
                (plainErr.name === 'SecurityError' || /cross.?origin|sub.?frame|user activation/i.test(plainErr.message));
              return {
                status: 'error',
                error: isIframe
                  ? 'Browser OS Save Dialog is blocked inside an embedded preview frame.'
                  : plainErr instanceof Error
                    ? plainErr.message
                    : 'Native Save dialog unavailable.',
              };
            }
          } else {
            const isIframe =
              retryErr instanceof Error &&
              (retryErr.name === 'SecurityError' || /cross.?origin|sub.?frame|user activation/i.test(retryErr.message));
            return {
              status: 'error',
              error: isIframe
                ? 'Browser OS Save Dialog is blocked inside an embedded preview frame.'
                : retryErr instanceof Error
                  ? retryErr.message
                  : 'Native Save dialog unavailable.',
            };
          }
        }
      } else {
        const isIframe =
          err instanceof Error &&
          (err.name === 'SecurityError' || /cross.?origin|sub.?frame|user activation/i.test(err.message));
        return {
          status: 'error',
          error: isIframe
            ? 'Browser OS Save Dialog is blocked inside an embedded preview frame.'
            : err instanceof Error
              ? err.message
              : 'Native Save dialog unavailable.',
        };
      }
    }

    try {
      const finalName = handle.name || suggestedName;
      const chosenFmt = inferExportDiskFormat(finalName) || defaultFormat;
      const payload = await buildPayloadForFormat(chosenFmt, finalName);
      const writable = await handle.createWritable();
      await writable.write(payload.bytes ? new Uint8Array(payload.bytes) : (payload.text ?? ''));
      await writable.close();
      const editableFmt: EditableDiskFormat | null = isEditableDiskFormat(chosenFmt) ? chosenFmt : null;
      const target: FileSaveTarget | null = editableFmt
        ? {
            kind: 'handle',
            handle,
            fileName: finalName,
            format: editableFmt,
          }
        : null;
      return { status: 'saved', fileName: finalName, target };
    } catch (err) {
      return {
        status: 'error',
        error: err instanceof Error ? err.message : 'Unable to write to the selected file.',
      };
    }
  }

  return { status: 'error', error: 'Native OS Save File Picker is unavailable in this browser.' };
}

export async function shareLocalFile(
  suggestedName: string,
  payload: FileSavePayload
): Promise<{ shared: boolean; uri?: string; error?: string }> {
  const capBridge = getCapacitorBridge();
  if (capBridge?.filesystem && capBridge?.share) {
    try {
      const relPath = `CAD MASTER/${suggestedName}`;
      const writeRes = await capBridge.filesystem.writeFile({
        path: relPath,
        data: payload.bytes ? uint8ToBase64(payload.bytes) : (payload.text ?? ''),
        directory: 'CACHE',
        encoding: payload.bytes ? undefined : 'utf8',
        recursive: true,
      });
      await capBridge.share.share({
        title: suggestedName,
        url: writeRes.uri,
        dialogTitle: `Share ${suggestedName}`,
      });
      return { shared: true, uri: writeRes.uri };
    } catch (err) {
      return {
        shared: false,
        error: err instanceof Error ? err.message : 'Native share cancelled or failed.',
      };
    }
  }
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof File !== 'undefined') {
    try {
      const file = new File([payloadToBlob(payload)], suggestedName, { type: payload.mimeType });
      await navigator.share({ title: suggestedName, files: [file] });
      return { shared: true };
    } catch (err) {
      return {
        shared: false,
        error: err instanceof Error ? err.message : 'Share cancelled.',
      };
    }
  }
  return { shared: false, error: 'Share sheet unavailable on this platform.' };
}

export async function overwriteLocalFileTarget(
  target: FileSaveTarget,
  payload: FileSavePayload
): Promise<{ ok: true; fileName: string } | { ok: false; error: string }> {
  if (target.kind === 'capacitor') {
    const capBridge = getCapacitorBridge();
    if (!capBridge?.filesystem) {
      return { ok: false, error: 'Android Capacitor filesystem plugin is unavailable.' };
    }
    try {
      await capBridge.filesystem.writeFile({
        path: target.path,
        data: payload.bytes ? uint8ToBase64(payload.bytes) : (payload.text ?? ''),
        directory: target.directory,
        encoding: payload.bytes ? undefined : 'utf8',
        recursive: true,
      });
      return { ok: true, fileName: target.fileName };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to overwrite file in Documents/CAD MASTER.',
      };
    }
  }

  if (target.kind === 'electron') {
    const bridge = getElectronFileBridge();
    if (!bridge?.writeFile) {
      return { ok: false, error: 'Desktop file writer is unavailable.' };
    }
    const res = await bridge.writeFile({
      filePath: target.filePath,
      data: payloadToWriteData(payload),
    });
    if (!res.ok) {
      return { ok: false, error: res.error || 'Failed to overwrite file on disk.' };
    }
    return { ok: true, fileName: target.fileName };
  }

  try {
    if (typeof target.handle.queryPermission === 'function') {
      const currentPerm = await target.handle.queryPermission({ mode: 'readwrite' });
      if (currentPerm !== 'granted') {
        if (typeof target.handle.requestPermission === 'function') {
          const requested = await target.handle.requestPermission({ mode: 'readwrite' });
          if (requested !== 'granted') {
            return { ok: false, error: 'Write permission to the file was declined.' };
          }
        } else {
          return { ok: false, error: 'Write permission to the file is required.' };
        }
      }
    }
    const writable = await target.handle.createWritable();
    await writable.write(payload.bytes ? new Uint8Array(payload.bytes) : (payload.text ?? ''));
    await writable.close();
    return { ok: true, fileName: target.fileName };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to overwrite the existing file.',
    };
  }
}

const HANDLE_DB_NAME = 'cadmaster_file_handles_v1';
const HANDLE_STORE_NAME = 'tab_handles';

function openHandleDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    const win = getHostWindow();
    if (!win?.indexedDB) {
      resolve(null);
      return;
    }
    try {
      const req = win.indexedDB.open(HANDLE_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(HANDLE_STORE_NAME)) {
          db.createObjectStore(HANDLE_STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveTabFileHandle(
  tabId: string,
  handle: FilePickerHandle,
  format: EditableDiskFormat
): Promise<void> {
  const db = await openHandleDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(HANDLE_STORE_NAME, 'readwrite');
      tx.objectStore(HANDLE_STORE_NAME).put({ handle, format, fileName: handle.name }, tabId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
  db.close();
}

export async function loadTabFileHandle(tabId: string): Promise<FileSaveTarget | null> {
  const db = await openHandleDb();
  if (!db) return null;
  const entry = await new Promise<{ handle: FilePickerHandle; format: EditableDiskFormat; fileName?: string } | null>(
    (resolve) => {
      try {
        const tx = db.transaction(HANDLE_STORE_NAME, 'readonly');
        const req = tx.objectStore(HANDLE_STORE_NAME).get(tabId);
        req.onsuccess = () => resolve((req.result as { handle: FilePickerHandle; format: EditableDiskFormat; fileName?: string }) || null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    }
  );
  db.close();
  if (!entry?.handle) return null;
  return {
    kind: 'handle',
    handle: entry.handle,
    fileName: entry.fileName || entry.handle.name,
    format: entry.format,
  };
}

export async function deleteTabFileHandle(tabId: string): Promise<void> {
  const db = await openHandleDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(HANDLE_STORE_NAME, 'readwrite');
      tx.objectStore(HANDLE_STORE_NAME).delete(tabId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
  db.close();
}
