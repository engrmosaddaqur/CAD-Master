import {
  exportToDxf,
  importFromDxf,
  parseNativeDocument,
  serializeNativeDocument,
} from './dxf';
import {
  getRegisteredCustomFontFiles,
  getRegisteredCustomFonts,
  loadGlobalPlotStyleLibrary,
  registerUploadedCadFont,
  saveGlobalPlotStylePreset,
} from './dwgNativeSupport';
import { generateMultiLayoutVectorPdf } from './pdfPrint';
import type { DrawingDocument, PlotStylePenMap } from './types';

export interface ZipEntry {
  name: string;
  data: Uint8Array | string;
}

const UTF8 = new TextEncoder();

// Precomputed standard IEEE 802.3 CRC-32 lookup table
const CRC32_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC32_TABLE[i] = c >>> 0;
}

export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC32_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function writeU16(view: DataView, offset: number, value: number): void {
  view.setUint16(offset, value & 0xffff, true);
}

function writeU32(view: DataView, offset: number, value: number): void {
  view.setUint32(offset, value >>> 0, true);
}

/**
 * Zero-dependency PKZIP archive writer (STORE method 0).
 * Works identically in browsers, Electron, and Node.js.
 */
export function buildZipArchive(entries: ZipEntry[]): Uint8Array {
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let localOffset = 0;

  for (const entry of entries) {
    const cleanName = entry.name.replace(/^\/+/, '').replace(/\\/g, '/');
    const nameBytes = UTF8.encode(cleanName);
    const dataBytes = typeof entry.data === 'string' ? UTF8.encode(entry.data) : entry.data;
    const sum = crc32(dataBytes);

    // Local file header (30 bytes + name)
    const lfh = new Uint8Array(30 + nameBytes.length);
    const lfhView = new DataView(lfh.buffer);
    writeU32(lfhView, 0, 0x04034b50); // signature
    writeU16(lfhView, 4, 20); // version needed
    writeU16(lfhView, 6, 0x0800); // UTF-8 filename flag
    writeU16(lfhView, 8, 0); // compression: STORE
    writeU16(lfhView, 10, 0); // mod time
    writeU16(lfhView, 12, 0x5421); // mod date
    writeU32(lfhView, 14, sum);
    writeU32(lfhView, 18, dataBytes.length);
    writeU32(lfhView, 22, dataBytes.length);
    writeU16(lfhView, 26, nameBytes.length);
    writeU16(lfhView, 28, 0); // extra length
    lfh.set(nameBytes, 30);

    localParts.push(lfh, dataBytes);

    // Central directory header (46 bytes + name)
    const cdh = new Uint8Array(46 + nameBytes.length);
    const cdhView = new DataView(cdh.buffer);
    writeU32(cdhView, 0, 0x02014b50); // signature
    writeU16(cdhView, 4, 20); // version made by
    writeU16(cdhView, 6, 20); // version needed
    writeU16(cdhView, 8, 0x0800); // UTF-8 flag
    writeU16(cdhView, 10, 0); // compression: STORE
    writeU16(cdhView, 12, 0); // mod time
    writeU16(cdhView, 14, 0x5421); // mod date
    writeU32(cdhView, 16, sum);
    writeU32(cdhView, 20, dataBytes.length);
    writeU32(cdhView, 24, dataBytes.length);
    writeU16(cdhView, 28, nameBytes.length);
    writeU16(cdhView, 30, 0); // extra
    writeU16(cdhView, 32, 0); // comment
    writeU16(cdhView, 34, 0); // disk start
    writeU16(cdhView, 36, 0); // internal attrs
    writeU32(cdhView, 38, 0); // external attrs
    writeU32(cdhView, 42, localOffset);
    cdh.set(nameBytes, 46);

    centralParts.push(cdh);
    localOffset += lfh.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((acc, p) => acc + p.length, 0);
  const eocd = new Uint8Array(22);
  const eocdView = new DataView(eocd.buffer);
  writeU32(eocdView, 0, 0x06054b50);
  writeU16(eocdView, 4, 0);
  writeU16(eocdView, 6, 0);
  writeU16(eocdView, 8, entries.length);
  writeU16(eocdView, 10, entries.length);
  writeU32(eocdView, 12, centralSize);
  writeU32(eocdView, 16, localOffset);
  writeU16(eocdView, 20, 0);

  const totalSize = localOffset + centralSize + eocd.length;
  const out = new Uint8Array(totalSize);
  let pos = 0;
  for (const part of localParts) {
    out.set(part, pos);
    pos += part.length;
  }
  for (const part of centralParts) {
    out.set(part, pos);
    pos += part.length;
  }
  out.set(eocd, pos);
  return out;
}

export interface ETransmitOptions {
  includeDxf?: boolean;
  includePlotStyles?: boolean;
  includePdf?: boolean;
  includeFonts?: boolean;
}

export interface ETransmitPackageResult {
  filename: string;
  zipBytes: Uint8Array;
  fileCount: number;
  manifest: {
    drawing: string;
    exportedAt: string;
    units: string;
    entityCount: number;
    layerCount: number;
    layouts: Array<{ name: string; isModel: boolean; paperSize: string; drawingNo?: string }>;
    referencedFonts: string[];
    customFontAliases: Record<string, string>;
    bundledFonts: string[];
    bundledPdf: string | null;
    plotStylesIncluded: string[];
    externalReferences: Array<{ type: string; name: string; path?: string }>;
  };
}

/**
 * Bundles the drawing (.cadmaster + .dxf), bookmarked multi-sheet PDF book,
 * uploaded font files (SHX/TTF/OTF/WOFF), plot style presets, font alias map,
 * external reference manifest, and README into a single downloadable ZIP.
 */
export function buildETransmitPackage(
  doc: DrawingDocument,
  options?: ETransmitOptions
): ETransmitPackageResult {
  const includeDxf = options?.includeDxf ?? true;
  const includePlotStyles = options?.includePlotStyles ?? true;
  const includePdf = options?.includePdf ?? true;
  const includeFonts = options?.includeFonts ?? true;
  const rawName = (doc.metadata.filename || 'CAD_Drawing').trim();
  const baseName = rawName.replace(/\.(dwg|dxf|cadmaster|json)$/i, '').replace(/[^a-zA-Z0-9_\-. ]+/g, '_').trim() || 'CAD_Drawing';
  const entries: ZipEntry[] = [];

  // 1. Native .cadmaster drawing
  entries.push({
    name: `${baseName}.cadmaster`,
    data: serializeNativeDocument(doc),
  });

  // 2. Universal ASCII DXF export
  const dxfReport = includeDxf ? exportToDxf(doc, { acadVer: 'AC1027' }) : null;
  if (dxfReport?.dxfText) {
    entries.push({
      name: `${baseName}.dxf`,
      data: dxfReport.dxfText,
    });
  }

  // 3. Bookmarked multi-sheet vector PDF book
  let bundledPdf: string | null = null;
  if (includePdf && doc.layouts.length > 0) {
    try {
      const refLayout = doc.layouts.find((l) => !l.isModel) || doc.layouts[0];
      const rawPlotStyle = (doc.settings.activePlotStyle || 'acad').toLowerCase();
      const plotStyleTable =
        rawPlotStyle.includes('mono')
          ? 'monochrome'
          : rawPlotStyle.includes('gray')
            ? 'grayscale'
            : rawPlotStyle.includes('50')
              ? 'screening50'
              : rawPlotStyle === 'none'
                ? 'none'
                : 'acad';
      const pdfBytes = generateMultiLayoutVectorPdf(doc, {
        paperSize: refLayout.paperSize || 'A3',
        orientation: refLayout.orientation || 'landscape',
        plotArea: 'extents',
        scaleMode: 'fit',
        customScale: 1,
        colorMode: 'color',
        useLineweights: true,
        centerPlot: true,
        plotStyleTable,
      });
      if (pdfBytes && pdfBytes.byteLength > 0) {
        bundledPdf = `pdf/${baseName}_book.pdf`;
        entries.push({
          name: bundledPdf,
          data: pdfBytes,
        });
      }
    } catch {
      bundledPdf = null;
    }
  }

  // 4. Uploaded custom font binaries (.shx / .ttf / .otf / .woff / .woff2)
  const bundledFonts: string[] = [];
  if (includeFonts) {
    for (const fontFile of getRegisteredCustomFontFiles()) {
      const safeFontName = fontFile.fileName.replace(/[^a-zA-Z0-9_\-.]+/g, '_');
      if (!safeFontName || fontFile.bytes.byteLength === 0) continue;
      const entryPath = `fonts/${safeFontName}`;
      entries.push({
        name: entryPath,
        data: fontFile.bytes,
      });
      bundledFonts.push(entryPath);
    }
  }

  // 5. Plot style presets (document custom + global library)
  const plotStylesIncluded: string[] = [];
  if (includePlotStyles) {
    const mergedStyles: Record<string, Record<string, unknown>> = {};
    const globalLib = loadGlobalPlotStyleLibrary();
    for (const [k, v] of Object.entries(globalLib)) {
      mergedStyles[k] = v as unknown as Record<string, unknown>;
    }
    if (doc.customPlotStyles) {
      for (const [k, v] of Object.entries(doc.customPlotStyles)) {
        mergedStyles[k] = v as unknown as Record<string, unknown>;
      }
    }
    for (const [styleName, penTable] of Object.entries(mergedStyles)) {
      const safeStyle = styleName.replace(/[^a-zA-Z0-9_\-.]+/g, '_');
      entries.push({
        name: `plot-styles/${safeStyle}.json`,
        data: JSON.stringify({ name: styleName, pens: penTable }, null, 2),
      });
      plotStylesIncluded.push(styleName);
    }
  }

  // 6. Collect fonts & external references (XREFs, images, PDF/DWF/DGN underlays)
  const referencedFonts = Array.from(
    new Set(
      (doc.textStyles || [])
        .map((st) => st.fontName || st.fontFamily)
        .filter((f): f is string => Boolean(f && f.trim()))
    )
  ).sort();

  const externalReferences: Array<{ type: string; name: string; path?: string }> = [];
  for (const ref of doc.xrefs || []) {
    externalReferences.push({
      type: ref.refKind || ref.type || 'dwg',
      name: ref.name || ref.id,
      path: ref.fileName,
    });
  }

  const customFontAliases: Record<string, string> = {};
  for (const entry of getRegisteredCustomFonts()) {
    customFontAliases[entry.stem] = entry.family;
  }
  const manifest = {
    drawing: `${baseName}.cadmaster`,
    exportedAt: new Date().toISOString(),
    units: doc.settings?.units || 'mm',
    entityCount: doc.entities.length,
    layerCount: doc.layers.length,
    layouts: doc.layouts.map((l) => ({
      name: l.name,
      isModel: Boolean(l.isModel),
      paperSize: l.paperSize,
      drawingNo: l.titleBlock?.drawingNo,
    })),
    referencedFonts,
    customFontAliases,
    bundledFonts,
    bundledPdf,
    plotStylesIncluded,
    externalReferences,
  };

  entries.push({
    name: 'manifest.json',
    data: JSON.stringify(manifest, null, 2),
  });

  const readmeLines = [
    `CAD MASTER E-Transmit Package`,
    `=============================`,
    `Drawing: ${baseName}`,
    `Exported: ${manifest.exportedAt}`,
    `Units: ${manifest.units}`,
    `Entities: ${manifest.entityCount} | Layers: ${manifest.layerCount} | Layouts: ${manifest.layouts.length}`,
    ``,
    `Included Files:`,
    `  - ${baseName}.cadmaster (full native drawing)`,
    ...(dxfReport?.dxfText ? [`  - ${baseName}.dxf (AutoCAD AC1027 DXF)`] : []),
    ...(bundledPdf ? [`  - ${bundledPdf} (bookmarked multi-sheet vector PDF)`] : []),
    ...bundledFonts.map((f) => `  - ${f} (uploaded font binary)`),
    `  - manifest.json (fonts, aliases, plot styles, external references)`,
    ...plotStylesIncluded.map((s) => `  - plot-styles/${s.replace(/[^a-zA-Z0-9_\-.]+/g, '_')}.json`),
    ``,
    `Referenced Fonts (${referencedFonts.length}): ${referencedFonts.join(', ') || 'None'}`,
    `Bundled Font Files (${bundledFonts.length}): ${bundledFonts.join(', ') || 'None'}`,
    `External References (${externalReferences.length}): ${externalReferences.map((r) => `${r.name} (${r.type})`).join(', ') || 'None'}`,
  ];
  entries.push({
    name: 'README.txt',
    data: readmeLines.join('\n'),
  });

  return {
    filename: `${baseName}_etransmit.zip`,
    zipBytes: buildZipArchive(entries),
    fileCount: entries.length,
    manifest,
  };
}

const UTF8_DECODER = new TextDecoder('utf-8');

/**
 * Zero-dependency PKZIP reader supporting STORE (method 0) archives
 * produced by buildZipArchive / buildETransmitPackage.
 */
export function extractZipArchive(zipBytes: Uint8Array): Map<string, Uint8Array> {
  const result = new Map<string, Uint8Array>();
  const view = new DataView(zipBytes.buffer, zipBytes.byteOffset, zipBytes.byteLength);
  let offset = 0;

  while (offset + 30 <= zipBytes.byteLength) {
    const sig = view.getUint32(offset, true);
    if (sig !== 0x04034b50) break; // Reached central directory or end
    const compression = view.getUint16(offset + 8, true);
    const compressedSize = view.getUint32(offset + 18, true);
    const nameLen = view.getUint16(offset + 26, true);
    const extraLen = view.getUint16(offset + 28, true);
    const nameStart = offset + 30;
    const dataStart = nameStart + nameLen + extraLen;
    if (dataStart + compressedSize > zipBytes.byteLength) {
      throw new Error('Corrupt ZIP archive entry bounds.');
    }
    const name = UTF8_DECODER.decode(zipBytes.subarray(nameStart, nameStart + nameLen));
    if (compression === 0) {
      result.set(name.replace(/\\/g, '/'), zipBytes.slice(dataStart, dataStart + compressedSize));
    }
    offset = dataStart + compressedSize;
  }

  if (result.size === 0) {
    throw new Error('No supported uncompressed entries found in ZIP archive.');
  }
  return result;
}

export interface ImportedETransmitResult {
  doc: DrawingDocument;
  restoredFonts: string[];
  restoredPlotStyles: string[];
  manifest: Record<string, unknown> | null;
}

/**
 * Restores a drawing, bundled custom font binaries (fonts/*), and plot style
 * presets (plot-styles/*.json) from an E-Transmit ZIP archive.
 */
export async function importETransmitPackage(
  zipBytes: Uint8Array
): Promise<ImportedETransmitResult> {
  const files = extractZipArchive(zipBytes);
  let manifest: Record<string, unknown> | null = null;
  const manifestBytes = files.get('manifest.json');
  if (manifestBytes) {
    try {
      manifest = JSON.parse(UTF8_DECODER.decode(manifestBytes)) as Record<string, unknown>;
    } catch {
      manifest = null;
    }
  }

  // Locate primary drawing (.cadmaster preferred, else .dxf)
  let doc: DrawingDocument | null = null;
  for (const [name, data] of files.entries()) {
    if (/\.cadmaster$/i.test(name)) {
      doc = parseNativeDocument(UTF8_DECODER.decode(data));
      break;
    }
  }
  if (!doc) {
    for (const [name, data] of files.entries()) {
      if (/\.dxf$/i.test(name)) {
        const rep = importFromDxf(UTF8_DECODER.decode(data), name);
        doc = rep.document ?? null;
        break;
      }
    }
  }
  if (!doc) {
    throw new Error('ZIP package does not contain a .cadmaster or .dxf drawing.');
  }

  // Restore bundled custom fonts
  const restoredFonts: string[] = [];
  for (const [name, data] of files.entries()) {
    if (!name.startsWith('fonts/')) continue;
    const fontFile = name.slice('fonts/'.length).trim();
    if (!fontFile) continue;
    const copy = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
    await registerUploadedCadFont(fontFile, copy);
    restoredFonts.push(fontFile);
  }

  // Restore bundled plot style presets into document & global library
  const restoredPlotStyles: string[] = [];
  const nextStyles: Record<string, PlotStylePenMap> = { ...(doc.customPlotStyles || {}) };
  for (const [name, data] of files.entries()) {
    if (!name.startsWith('plot-styles/') || !name.toLowerCase().endsWith('.json')) continue;
    try {
      const parsed = JSON.parse(UTF8_DECODER.decode(data)) as { name?: string; pens?: PlotStylePenMap };
      const styleName = (parsed.name || name.slice('plot-styles/'.length, -5)).trim();
      if (styleName && parsed.pens && typeof parsed.pens === 'object') {
        nextStyles[styleName] = parsed.pens;
        saveGlobalPlotStylePreset(styleName, parsed.pens);
        restoredPlotStyles.push(styleName);
      }
    } catch {
      // Skip malformed preset JSON
    }
  }

  if (restoredPlotStyles.length > 0) {
    doc = { ...doc, customPlotStyles: nextStyles };
  }

  return { doc, restoredFonts, restoredPlotStyles, manifest };
}

async function pipeStreamBytes(
  input: Uint8Array,
  stream: TransformStream<Uint8Array, Uint8Array>
): Promise<Uint8Array> {
  const writer = stream.writable.getWriter();
  const reader = stream.readable.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  const readAll = (async () => {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        total += value.byteLength;
      }
    }
  })();

  await writer.write(new Uint8Array(input));
  await writer.close();
  await readAll;

  const out = new Uint8Array(total);
  let offset = 0;
  for (const ch of chunks) {
    out.set(ch, offset);
    offset += ch.byteLength;
  }
  return out;
}

async function deflateRawIfSupported(bytes: Uint8Array): Promise<{ data: Uint8Array; method: 0 | 8 }> {
  if (bytes.byteLength < 64 || typeof CompressionStream === 'undefined') {
    return { data: bytes, method: 0 };
  }
  try {
    const compressed = await pipeStreamBytes(
      bytes,
      new CompressionStream('deflate-raw') as unknown as TransformStream<Uint8Array, Uint8Array>
    );
    if (compressed.byteLength > 0 && compressed.byteLength < bytes.byteLength) {
      return { data: compressed, method: 8 };
    }
  } catch {
    // Fall back to STORE (method 0)
  }
  return { data: bytes, method: 0 };
}

async function inflateRawBytes(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('This runtime does not support DEFLATE decompression (DecompressionStream).');
  }
  return pipeStreamBytes(
    bytes,
    new DecompressionStream('deflate-raw') as unknown as TransformStream<Uint8Array, Uint8Array>
  );
}

/**
 * Builds a PKZIP archive using DEFLATE (method 8) via native CompressionStream
 * when supported and smaller than raw bytes, falling back to STORE (method 0).
 */
export async function buildZipArchiveCompressed(entries: ZipEntry[]): Promise<Uint8Array> {
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let localOffset = 0;

  for (const entry of entries) {
    const cleanName = entry.name.replace(/^\/+/, '').replace(/\\/g, '/');
    const nameBytes = UTF8.encode(cleanName);
    const rawBytes = typeof entry.data === 'string' ? UTF8.encode(entry.data) : entry.data;
    const sum = crc32(rawBytes);
    const { data: storedBytes, method } = await deflateRawIfSupported(rawBytes);

    const lfh = new Uint8Array(30 + nameBytes.length);
    const lfhView = new DataView(lfh.buffer);
    writeU32(lfhView, 0, 0x04034b50);
    writeU16(lfhView, 4, 20);
    writeU16(lfhView, 6, 0x0800);
    writeU16(lfhView, 8, method);
    writeU16(lfhView, 10, 0);
    writeU16(lfhView, 12, 0x5421);
    writeU32(lfhView, 14, sum);
    writeU32(lfhView, 18, storedBytes.byteLength);
    writeU32(lfhView, 22, rawBytes.byteLength);
    writeU16(lfhView, 26, nameBytes.length);
    writeU16(lfhView, 28, 0);
    lfh.set(nameBytes, 30);

    localParts.push(lfh, storedBytes);

    const cdh = new Uint8Array(46 + nameBytes.length);
    const cdhView = new DataView(cdh.buffer);
    writeU32(cdhView, 0, 0x02014b50);
    writeU16(cdhView, 4, 20);
    writeU16(cdhView, 6, 20);
    writeU16(cdhView, 8, 0x0800);
    writeU16(cdhView, 10, method);
    writeU16(cdhView, 12, 0);
    writeU16(cdhView, 14, 0x5421);
    writeU32(cdhView, 16, sum);
    writeU32(cdhView, 20, storedBytes.byteLength);
    writeU32(cdhView, 24, rawBytes.byteLength);
    writeU16(cdhView, 28, nameBytes.length);
    writeU16(cdhView, 30, 0);
    writeU16(cdhView, 32, 0);
    writeU16(cdhView, 34, 0);
    writeU16(cdhView, 36, 0);
    writeU32(cdhView, 38, 0);
    writeU32(cdhView, 42, localOffset);
    cdh.set(nameBytes, 46);

    centralParts.push(cdh);
    localOffset += lfh.length + storedBytes.byteLength;
  }

  const centralSize = centralParts.reduce((acc, p) => acc + p.length, 0);
  const eocd = new Uint8Array(22);
  const eocdView = new DataView(eocd.buffer);
  writeU32(eocdView, 0, 0x06054b50);
  writeU16(eocdView, 4, 0);
  writeU16(eocdView, 6, 0);
  writeU16(eocdView, 8, entries.length);
  writeU16(eocdView, 10, entries.length);
  writeU32(eocdView, 12, centralSize);
  writeU32(eocdView, 16, localOffset);
  writeU16(eocdView, 20, 0);

  const totalSize = localOffset + centralSize + eocd.length;
  const out = new Uint8Array(totalSize);
  let pos = 0;
  for (const part of localParts) {
    out.set(part, pos);
    pos += part.length;
  }
  for (const part of centralParts) {
    out.set(part, pos);
    pos += part.length;
  }
  out.set(eocd, pos);
  return out;
}

/**
 * Async PKZIP extractor supporting both STORE (method 0) and DEFLATE (method 8) entries.
 */
export async function extractZipArchiveAsync(zipBytes: Uint8Array): Promise<Map<string, Uint8Array>> {
  const result = new Map<string, Uint8Array>();
  const view = new DataView(zipBytes.buffer, zipBytes.byteOffset, zipBytes.byteLength);
  let offset = 0;

  while (offset + 30 <= zipBytes.byteLength) {
    const sig = view.getUint32(offset, true);
    if (sig !== 0x04034b50) break;
    const compression = view.getUint16(offset + 8, true);
    const compressedSize = view.getUint32(offset + 18, true);
    const nameLen = view.getUint16(offset + 26, true);
    const extraLen = view.getUint16(offset + 28, true);
    const nameStart = offset + 30;
    const dataStart = nameStart + nameLen + extraLen;
    if (dataStart + compressedSize > zipBytes.byteLength) {
      throw new Error('Corrupt ZIP archive entry bounds.');
    }
    const name = UTF8_DECODER.decode(zipBytes.subarray(nameStart, nameStart + nameLen)).replace(/\\/g, '/');
    const slice = zipBytes.slice(dataStart, dataStart + compressedSize);
    if (compression === 0) {
      result.set(name, slice);
    } else if (compression === 8) {
      result.set(name, await inflateRawBytes(slice));
    }
    offset = dataStart + compressedSize;
  }

  if (result.size === 0) {
    throw new Error('No supported entries found in ZIP archive.');
  }
  return result;
}

/**
 * Builds a DEFLATE-compressed E-Transmit package (typically 70–85% smaller than STORE).
 */
export async function buildETransmitPackageCompressed(
  doc: DrawingDocument,
  options?: ETransmitOptions
): Promise<ETransmitPackageResult & { compressed: boolean }> {
  const uncompressed = buildETransmitPackage(doc, options);
  const files = extractZipArchive(uncompressed.zipBytes);
  const entries: ZipEntry[] = Array.from(files.entries()).map(([name, data]) => ({ name, data }));
  const deflatedZip = await buildZipArchiveCompressed(entries);
  const useDeflated = deflatedZip.byteLength > 0 && deflatedZip.byteLength < uncompressed.zipBytes.byteLength;
  return {
    ...uncompressed,
    zipBytes: useDeflated ? deflatedZip : uncompressed.zipBytes,
    compressed: useDeflated,
  };
}

/**
 * Restores a drawing, bundled fonts, and plot style presets from either a STORE
 * or DEFLATE-compressed E-Transmit ZIP archive.
 */
export async function importETransmitPackageAuto(
  zipBytes: Uint8Array
): Promise<ImportedETransmitResult> {
  const files = await extractZipArchiveAsync(zipBytes);
  let manifest: Record<string, unknown> | null = null;
  const manifestBytes = files.get('manifest.json');
  if (manifestBytes) {
    try {
      manifest = JSON.parse(UTF8_DECODER.decode(manifestBytes)) as Record<string, unknown>;
    } catch {
      manifest = null;
    }
  }

  let doc: DrawingDocument | null = null;
  for (const [name, data] of files.entries()) {
    if (/\.cadmaster$/i.test(name)) {
      doc = parseNativeDocument(UTF8_DECODER.decode(data));
      break;
    }
  }
  if (!doc) {
    for (const [name, data] of files.entries()) {
      if (/\.dxf$/i.test(name)) {
        const rep = importFromDxf(UTF8_DECODER.decode(data), name);
        doc = rep.document ?? null;
        break;
      }
    }
  }
  if (!doc) {
    throw new Error('ZIP package does not contain a .cadmaster or .dxf drawing.');
  }

  const restoredFonts: string[] = [];
  for (const [name, data] of files.entries()) {
    if (!name.startsWith('fonts/')) continue;
    const fontFile = name.slice('fonts/'.length).trim();
    if (!fontFile) continue;
    const copy = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
    await registerUploadedCadFont(fontFile, copy);
    restoredFonts.push(fontFile);
  }

  const restoredPlotStyles: string[] = [];
  const nextStyles: Record<string, PlotStylePenMap> = { ...(doc.customPlotStyles || {}) };
  for (const [name, data] of files.entries()) {
    if (!name.startsWith('plot-styles/') || !name.toLowerCase().endsWith('.json')) continue;
    try {
      const parsed = JSON.parse(UTF8_DECODER.decode(data)) as { name?: string; pens?: PlotStylePenMap };
      const styleName = (parsed.name || name.slice('plot-styles/'.length, -5)).trim();
      if (styleName && parsed.pens && typeof parsed.pens === 'object') {
        nextStyles[styleName] = parsed.pens;
        saveGlobalPlotStylePreset(styleName, parsed.pens);
        restoredPlotStyles.push(styleName);
      }
    } catch {
      // Skip malformed preset JSON
    }
  }
  if (restoredPlotStyles.length > 0) {
    doc = { ...doc, customPlotStyles: nextStyles };
  }

  return { doc, restoredFonts, restoredPlotStyles, manifest };
}

export interface ETransmitPreviewItem {
  name: string;
  kind: 'cadmaster' | 'dxf' | 'pdf' | 'font' | 'plot_style' | 'manifest';
  rawBytes: number;
}

export interface ETransmitPreviewSummary {
  filename: string;
  items: ETransmitPreviewItem[];
  totalRawBytes: number;
  estimatedZipBytes: number;
}

/**
 * Lightweight manifest & size preview for the E-Transmit UI without running
 * full PDF generation or compression synchronously on every checkbox toggle.
 */
export function previewETransmitPackage(
  doc: DrawingDocument,
  options?: ETransmitOptions
): ETransmitPreviewSummary {
  const rawName = (doc.metadata.filename || doc.metadata.title || 'CAD_Drawing').trim();
  const baseName =
    rawName.replace(/\.(dwg|dxf|cadmaster|json)$/i, '').replace(/[^a-zA-Z0-9_\-. ]+/g, '_').trim() ||
    'CAD_Drawing';
  const includeDxf = options?.includeDxf !== false;
  const includePdf = options?.includePdf !== false;
  const includeFonts = options?.includeFonts !== false;
  const includePlotStyles = options?.includePlotStyles !== false;

  const items: ETransmitPreviewItem[] = [];
  const approxEntityBytes = Math.max(800, doc.entities.length * 260 + doc.layers.length * 140 + 600);
  items.push({ name: `${baseName}.cadmaster`, kind: 'cadmaster', rawBytes: approxEntityBytes });

  if (includeDxf) {
    items.push({ name: `${baseName}.dxf`, kind: 'dxf', rawBytes: Math.round(approxEntityBytes * 0.9) });
  }
  if (includePdf && doc.layouts.length > 0) {
    const sheets = Math.max(1, doc.layouts.filter((l) => !l.isModel).length || 1);
    items.push({
      name: `pdf/${baseName}_book.pdf`,
      kind: 'pdf',
      rawBytes: Math.round(14000 + sheets * 9000 + doc.entities.length * 85),
    });
  }
  if (includeFonts) {
    for (const fontFile of getRegisteredCustomFontFiles()) {
      const safeFontName = fontFile.fileName.replace(/[^a-zA-Z0-9_\-.]+/g, '_');
      if (!safeFontName || fontFile.bytes.byteLength === 0) continue;
      items.push({ name: `fonts/${safeFontName}`, kind: 'font', rawBytes: fontFile.bytes.byteLength });
    }
  }
  if (includePlotStyles) {
    const styleNames = new Set<string>([
      ...Object.keys(loadGlobalPlotStyleLibrary()),
      ...Object.keys(doc.customPlotStyles || {}),
    ]);
    for (const name of styleNames) {
      const safe = name.replace(/[^a-zA-Z0-9_\-.]+/g, '_');
      items.push({ name: `plot-styles/${safe}.json`, kind: 'plot_style', rawBytes: 640 });
    }
  }
  items.push({ name: 'manifest.json', kind: 'manifest', rawBytes: 420 });

  const totalRawBytes = items.reduce((sum, it) => sum + it.rawBytes, 0);
  // Text/DXF/JSON/PDF typically deflate to ~25–35% of raw size; fonts average ~55%
  const estimatedZipBytes = Math.round(
    items.reduce(
      (sum, it) => sum + it.rawBytes * (it.kind === 'font' ? 0.55 : it.kind === 'pdf' ? 0.45 : 0.25),
      0
    )
  );

  return {
    filename: `${baseName}_etransmit.zip`,
    items,
    totalRawBytes,
    estimatedZipBytes,
  };
}


