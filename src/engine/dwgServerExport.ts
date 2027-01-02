export interface DwgServerExportStatus {
  available: boolean;
  engine: 'dwgwrite' | 'oda' | 'none';
  message: string;
}

export interface DwgServerExportResult {
  ok: boolean;
  status: number;
  blob?: Blob;
  filename?: string;
  engine?: string;
  fallbackUsed: boolean;
  error?: string;
}

/**
 * Queries the backend `/api/export-dwg/status` endpoint to verify whether a
 * real native DWG writer binary (LibreDWG `dwgwrite` or ODA File Converter)
 * is installed on the host.
 */
export async function checkDwgServerExportStatus(): Promise<DwgServerExportStatus> {
  try {
    const res = await fetch('/api/export-dwg/status', { method: 'GET' });
    if (!res.ok) {
      return {
        available: false,
        engine: 'none',
        message: 'Server-side DWG export endpoint is unavailable.',
      };
    }
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('application/json')) {
      return {
        available: false,
        engine: 'none',
        message: 'Backend API server is not active; use DXF export as fallback.',
      };
    }
    const data = (await res.json()) as Partial<DwgServerExportStatus>;
    return {
      available: Boolean(data.available),
      engine: data.engine === 'dwgwrite' || data.engine === 'oda' ? data.engine : 'none',
      message: data.message || 'Checked server DWG export availability.',
    };
  } catch {
    return {
      available: false,
      engine: 'none',
      message: 'Backend server not reachable; use DXF export as fallback.',
    };
  }
}

/**
 * Sends DXF text to `/api/export-dwg` for genuine server-side binary DWG conversion.
 * Never fabricates fake binary DWG payloads — returns `{ ok: false, fallbackUsed: true }`
 * when no native converter binary is available.
 */
export async function exportDxfViaServerToDwg(
  dxfText: string,
  baseFilename: string,
  acadVersion = 'AC1032'
): Promise<DwgServerExportResult> {
  const safeBase = baseFilename.replace(/\.(dwg|dxf|cmd|cadmaster)$/i, '') || 'drawing';
  try {
    const res = await fetch('/api/export-dwg', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dxfText, filename: `${safeBase}.dwg`, acadVersion }),
    });
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (!res.ok) {
      let msg = `DWG conversion unavailable (HTTP ${res.status}).`;
      if (contentType.includes('application/json')) {
        try {
          const body = (await res.json()) as { error?: string };
          if (body.error) msg = body.error;
        } catch {
          // ignore JSON parse error
        }
      }
      return {
        ok: false,
        status: res.status,
        fallbackUsed: true,
        error: msg,
      };
    }
    if (
      contentType.includes('text/html') ||
      contentType.includes('application/json') ||
      contentType.includes('text/plain')
    ) {
      return {
        ok: false,
        status: res.status,
        fallbackUsed: true,
        error:
          'Backend DWG conversion service returned an unexpected non-binary response. Export as DXF instead.',
      };
    }
    const blob = await res.blob();
    return {
      ok: true,
      status: res.status,
      blob,
      filename: `${safeBase}.dwg`,
      engine: res.headers.get('X-Dwg-Engine') || undefined,
      fallbackUsed: false,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      fallbackUsed: true,
      error: err instanceof Error ? err.message : 'Network error calling /api/export-dwg.',
    };
  }
}
