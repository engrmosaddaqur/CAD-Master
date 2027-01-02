export interface DwgTileServerStatus {
  available: boolean;
  engine: 'dwgwrite' | 'oda' | 'none';
  maxUploadBytes: number;
  cachedDrawings: number;
  message: string;
}

export interface DwgTileManifest {
  cacheId: string;
  byteSize: number;
  engine: string;
  createdAtIso: string;
  tileGrid: { cols: number; rows: number };
  tiles: string[];
}

export async function checkDwgTileServerStatus(): Promise<DwgTileServerStatus> {
  try {
    const res = await fetch('/api/dwg-tiles/status', { method: 'GET' });
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (!res.ok || !ct.includes('application/json')) {
      return {
        available: false,
        engine: 'none',
        maxUploadBytes: 64 * 1024 * 1024,
        cachedDrawings: 0,
        message: 'Server tile cache unavailable; using local browser worker.',
      };
    }
    const data = (await res.json()) as Partial<DwgTileServerStatus>;
    return {
      available: Boolean(data.available),
      engine: data.engine === 'dwgwrite' || data.engine === 'oda' ? data.engine : 'none',
      maxUploadBytes: typeof data.maxUploadBytes === 'number' ? data.maxUploadBytes : 64 * 1024 * 1024,
      cachedDrawings: typeof data.cachedDrawings === 'number' ? data.cachedDrawings : 0,
      message: data.message || 'Checked tile server availability.',
    };
  } catch {
    return {
      available: false,
      engine: 'none',
      maxUploadBytes: 64 * 1024 * 1024,
      cachedDrawings: 0,
      message: 'Tile server unreachable; using local browser worker.',
    };
  }
}

export async function requestServerDwgTileManifest(
  bytes: ArrayBuffer | Uint8Array
): Promise<{ ok: true; manifest: DwgTileManifest } | { ok: false; status: number; error: string }> {
  try {
    const payload = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    const body = new Uint8Array(payload.byteLength);
    body.set(payload);
    const res = await fetch('/api/dwg-tiles/preprocess', {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body,
    });
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('application/json')) {
      return { ok: false, status: res.status, error: 'Tile server returned non-JSON response.' };
    }
    const data = (await res.json()) as DwgTileManifest & { error?: string };
    if (!res.ok) {
      return { ok: false, status: res.status, error: data.error || `HTTP ${res.status}` };
    }
    return { ok: true, manifest: data };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: err instanceof Error ? err.message : 'Network error calling tile server.',
    };
  }
}
