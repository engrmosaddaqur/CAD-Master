import type { CadEntity, DrawingDocument } from './types';

export const CMD_FORMAT_MAGIC = 'CADMASTER-CMD' as const;
export const CMD_BINARY_MAGIC = 'CMDZ' as const;
export const CMD_FORMAT_VERSION = 2 as const;
export const CMD_FILE_EXTENSION = '.cmd' as const;
export const DEFAULT_DRAWING_EXTENSION = '.dwg' as const;
export const CMD_MIME_TYPE = 'application/vnd.cadmaster.cmd+json' as const;
export const CMD_BINARY_MIME_TYPE = 'application/vnd.cadmaster.cmdz' as const;

export interface CmdFormatStats {
  entityCount: number;
  layerCount: number;
  layoutCount: number;
  blockCount: number;
  hasCivilData: boolean;
  hasRailData: boolean;
}

export interface CmdFileEnvelope {
  magic: typeof CMD_FORMAT_MAGIC;
  format: 'cmd';
  version: 1 | typeof CMD_FORMAT_VERSION;
  generator: string;
  savedAt: string;
  filename: string;
  units: string;
  checksum: string;
  compressed?: boolean;
  thumbnailSvg?: string;
  stats: CmdFormatStats;
  document: DrawingDocument;
}

export interface CmdBinaryExportResult {
  bytes: Uint8Array;
  rawBytes: number;
  compressedBytes: number;
  ratio: number;
  compressed: boolean;
  thumbnailSvg: string;
  mimeType: string;
}

/**
 * Deterministic 32-bit FNV-1a checksum used to verify integrity of .cmd payloads.
 */
export function computeCmdChecksum(payload: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function buildCmdStats(doc: DrawingDocument): CmdFormatStats {
  const civilCfg = doc.settings?.civil3dWorld;
  const hasCivilData = Boolean(
    (doc.civilAlignments && doc.civilAlignments.length > 0) ||
    (doc.civilProfiles && doc.civilProfiles.length > 0) ||
    (doc.cogoPoints && doc.cogoPoints.length > 0) ||
    (doc.civilFeatureLines && doc.civilFeatureLines.length > 0) ||
    (doc.civilPipeNetworks && doc.civilPipeNetworks.length > 0) ||
    (doc.civilAssemblies && doc.civilAssemblies.length > 0) ||
    civilCfg?.showTerrainSurface
  );
  const hasRailData = Boolean(
    doc.civilAlignments?.some((a) => a.gaugeMm > 0 || a.maxCantMm > 0) ||
    doc.civilAssemblies?.some((a) => a.mode === 'railway')
  );
  return {
    entityCount: Array.isArray(doc.entities) ? doc.entities.length : 0,
    layerCount: Array.isArray(doc.layers) ? doc.layers.length : 0,
    layoutCount: Array.isArray(doc.layouts) ? doc.layouts.length : 0,
    blockCount: doc.blocks && typeof doc.blocks === 'object' ? Object.keys(doc.blocks).length : 0,
    hasCivilData,
    hasRailData,
  };
}

/**
 * Generates a lightweight vector thumbnail preview SVG for .cmd files and storage cards.
 */
export function generateCmdPreviewSvg(doc: DrawingDocument, width = 180, height = 112): string {
  const sample = doc.entities.slice(0, 600);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const pushPt = (x: number, y: number) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };

  for (const e of sample) {
    if (e.type === 'line') {
      pushPt(e.p1.x, e.p1.y);
      pushPt(e.p2.x, e.p2.y);
    } else if (e.type === 'circle') {
      pushPt(e.center.x - e.radius, e.center.y - e.radius);
      pushPt(e.center.x + e.radius, e.center.y + e.radius);
    } else if (e.type === 'polyline') {
      for (const p of e.points) pushPt(p.x, p.y);
    } else if (e.type === 'rect') {
      pushPt(e.p1.x, e.p1.y);
      pushPt(e.p2.x, e.p2.y);
    }
  }

  if (!Number.isFinite(minX) || maxX <= minX || maxY <= minY) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" fill="none"><rect width="${width}" height="${height}" rx="8" fill="#0d1117"/><path d="M24 ${height - 24}L${width - 24} 24" stroke="#14b8a6" stroke-width="1.5" stroke-opacity="0.45" stroke-dasharray="4 4"/></svg>`;
  }

  const pad = 10;
  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const scale = Math.min((width - pad * 2) / spanX, (height - pad * 2) / spanY);
  const offX = (width - spanX * scale) / 2;
  const offY = (height - spanY * scale) / 2;
  const tx = (x: number) => (offX + (x - minX) * scale).toFixed(1);
  const ty = (y: number) => (height - (offY + (y - minY) * scale)).toFixed(1);

  const prims: string[] = [];
  for (const e of sample as CadEntity[]) {
    const stroke = e.color && e.color !== 'BYLAYER' && e.color !== '#ffffff' ? e.color : '#14b8a6';
    if (e.type === 'line') {
      prims.push(`<line x1="${tx(e.p1.x)}" y1="${ty(e.p1.y)}" x2="${tx(e.p2.x)}" y2="${ty(e.p2.y)}" stroke="${stroke}" stroke-width="1"/>`);
    } else if (e.type === 'circle') {
      const r = Math.max(0.8, e.radius * scale).toFixed(1);
      prims.push(`<circle cx="${tx(e.center.x)}" cy="${ty(e.center.y)}" r="${r}" stroke="${stroke}" stroke-width="1"/>`);
    } else if (e.type === 'polyline' && e.points.length >= 2) {
      const pts = e.points.map((p) => `${tx(p.x)},${ty(p.y)}`).join(' ');
      prims.push(`<${e.closed ? 'polygon' : 'polyline'} points="${pts}" stroke="${stroke}" stroke-width="1"/>`);
    } else if (e.type === 'rect') {
      const x0 = Math.min(e.p1.x, e.p2.x);
      const y1 = Math.max(e.p1.y, e.p2.y);
      const rw = Math.max(0.8, Math.abs(e.p2.x - e.p1.x) * scale).toFixed(1);
      const rh = Math.max(0.8, Math.abs(e.p2.y - e.p1.y) * scale).toFixed(1);
      prims.push(`<rect x="${tx(x0)}" y="${ty(y1)}" width="${rw}" height="${rh}" stroke="${stroke}" stroke-width="1"/>`);
    }
    if (prims.length >= 260) break;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" fill="none"><rect width="${width}" height="${height}" rx="8" fill="#0d1117"/>${prims.join('')}</svg>`;
}

/**
 * Ensures a filename carries the .cmd extension (stripping prior CAD extensions).
 */
export function ensureCmdFilename(filename: string): string {
  const clean = filename
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\.(cmd|cmdz|dwg|dxf|dwt|dws|cadmaster|json|svg|png|pdf|stl|obj)$/i, '')
    .trim();
  return `${clean || 'Drawing1'}${CMD_FILE_EXTENSION}`;
}

/**
 * Ensures a filename carries the default .dwg extension (stripping prior CAD extensions).
 */
export function ensureDefaultDwgFilename(filename: string): string {
  const clean = filename
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\.(cmd|cmdz|dwg|dxf|dwt|dws|cadmaster|json|svg|png|pdf|stl|obj)$/i, '')
    .trim();
  return `${clean || 'Drawing1'}${DEFAULT_DRAWING_EXTENSION}`;
}

/**
 * Serializes a DrawingDocument into CAD MASTER's native .cmd JSON format (v2) with checksum & preview thumbnail.
 */
export function serializeCmdDocument(
  doc: DrawingDocument,
  options?: { includeThumbnail?: boolean; compact?: boolean }
): string {
  const now = new Date().toISOString();
  const cmdName = ensureCmdFilename(doc.metadata?.filename || 'Drawing1');
  const nextDoc: DrawingDocument = {
    ...doc,
    metadata: {
      ...doc.metadata,
      filename: cmdName,
      modifiedAt: now,
    },
  };
  const bodyJson = JSON.stringify(nextDoc);
  const envelope: CmdFileEnvelope = {
    magic: CMD_FORMAT_MAGIC,
    format: 'cmd',
    version: CMD_FORMAT_VERSION,
    generator: 'CAD MASTER Studio',
    savedAt: now,
    filename: cmdName,
    units: String(nextDoc.settings?.units || 'mm'),
    checksum: computeCmdChecksum(bodyJson),
    compressed: false,
    thumbnailSvg: options?.includeThumbnail === false ? undefined : generateCmdPreviewSvg(nextDoc),
    stats: buildCmdStats(nextDoc),
    document: nextDoc,
  };
  return options?.compact ? JSON.stringify(envelope) : JSON.stringify(envelope, null, 2);
}

/**
 * Compresses a .cmd v2 envelope into a compact CMDZ gzip binary container (70-85% smaller on real drawings).
 */
export async function serializeCmdBinaryV2(
  doc: DrawingDocument,
  options?: { includeThumbnail?: boolean }
): Promise<CmdBinaryExportResult> {
  const thumbnailSvg = options?.includeThumbnail === false ? '' : generateCmdPreviewSvg(doc);
  const jsonText = serializeCmdDocument(doc, {
    includeThumbnail: options?.includeThumbnail !== false,
    compact: true,
  });
  const enc = new TextEncoder();
  const rawBuf = enc.encode(jsonText);

  if (typeof CompressionStream !== 'undefined') {
    const cs = new CompressionStream('gzip');
    const compressedPromise = new Response(cs.readable).arrayBuffer();
    const writer = cs.writable.getWriter();
    await writer.write(rawBuf);
    await writer.close();
    const compressedBuf = new Uint8Array(await compressedPromise);

    // Header: "CMDZ" (4 bytes) + version uint8 (1) + flags uint8 (1) + raw length uint32 LE (4)
    const out = new Uint8Array(10 + compressedBuf.byteLength);
    out[0] = 0x43; // C
    out[1] = 0x4d; // M
    out[2] = 0x44; // D
    out[3] = 0x5a; // Z
    out[4] = CMD_FORMAT_VERSION;
    out[5] = 0x01; // gzip
    const view = new DataView(out.buffer);
    view.setUint32(6, rawBuf.byteLength, true);
    out.set(compressedBuf, 10);

    return {
      bytes: out,
      rawBytes: rawBuf.byteLength,
      compressedBytes: out.byteLength,
      ratio: rawBuf.byteLength > 0 ? out.byteLength / rawBuf.byteLength : 1,
      compressed: true,
      thumbnailSvg,
      mimeType: CMD_BINARY_MIME_TYPE,
    };
  }

  return {
    bytes: rawBuf,
    rawBytes: rawBuf.byteLength,
    compressedBytes: rawBuf.byteLength,
    ratio: 1,
    compressed: false,
    thumbnailSvg,
    mimeType: CMD_MIME_TYPE,
  };
}

export function isCmdBinaryBuffer(buf: ArrayBuffer | Uint8Array): boolean {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  return u8.byteLength >= 10 && u8[0] === 0x43 && u8[1] === 0x4d && u8[2] === 0x44 && u8[3] === 0x5a;
}

/**
 * Checks quickly whether raw text looks like a CAD MASTER .cmd envelope.
 */
export function isCmdFormatPayload(rawText: string): boolean {
  const head = rawText.trimStart().slice(0, 280);
  return head.startsWith('{') && head.includes(`"${CMD_FORMAT_MAGIC}"`);
}

export interface CmdParseResult {
  document: DrawingDocument;
  envelope: CmdFileEnvelope;
  checksumValid: boolean;
  wasCompressed?: boolean;
}

/**
 * Parses and validates a CAD MASTER .cmd (v1 or v2 JSON) file payload.
 */
export function parseCmdDocument(rawText: string, overrideFilename?: string): CmdParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Invalid .cmd file: could not decode CAD MASTER document data.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid .cmd file: empty or corrupted structure.');
  }

  const obj = parsed as Partial<CmdFileEnvelope>;
  if (obj.magic !== CMD_FORMAT_MAGIC || obj.format !== 'cmd') {
    throw new Error('Invalid .cmd file: missing CAD MASTER signature header.');
  }
  if (!obj.document || typeof obj.document !== 'object') {
    throw new Error('Invalid .cmd file: missing drawing payload.');
  }

  const doc = obj.document as DrawingDocument;
  if (!Array.isArray(doc.entities) || !Array.isArray(doc.layers)) {
    throw new Error('Invalid .cmd file: missing entities or layers collection.');
  }

  const recomputed = computeCmdChecksum(JSON.stringify(doc));
  const checksumValid = typeof obj.checksum === 'string' && obj.checksum === recomputed;

  const restoredDoc: DrawingDocument = {
    ...doc,
    metadata: {
      ...doc.metadata,
      filename: overrideFilename || doc.metadata?.filename || obj.filename || 'Drawing1.cmd',
    },
  };

  return {
    document: restoredDoc,
    envelope: obj as CmdFileEnvelope,
    checksumValid,
    wasCompressed: false,
  };
}

/**
 * Parses either a compressed CMDZ v2 binary container OR an uncompressed .cmd v1/v2 JSON file.
 */
export async function parseCmdAnyAsync(
  input: ArrayBuffer | Uint8Array | string,
  overrideFilename?: string
): Promise<CmdParseResult> {
  if (typeof input === 'string') {
    return parseCmdDocument(input, overrideFilename);
  }
  const u8 = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (isCmdBinaryBuffer(u8)) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('This browser cannot decompress CMDZ gzip .cmd v2 containers.');
    }
    const payloadSlice = u8.slice(10);
    const ds = new DecompressionStream('gzip');
    const textPromise = new Response(ds.readable).arrayBuffer();
    const writer = ds.writable.getWriter();
    await writer.write(payloadSlice);
    await writer.close();
    const jsonText = new TextDecoder().decode(await textPromise);
    const result = parseCmdDocument(jsonText, overrideFilename);
    return { ...result, wasCompressed: true };
  }
  return parseCmdDocument(new TextDecoder().decode(u8), overrideFilename);
}
