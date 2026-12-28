import type { DrawingDocument } from './types';
import { exportToSvg } from './svgExchange';
import { isCrossOriginIframe, type FilePickerHandle } from './localFile';

export type OpenFileFilterId =
  | 'all_cad'
  | 'dwg'
  | 'cmd'
  | 'dxf'
  | 'templates'
  | 'json'
  | 'vector_pdf'
  | 'images'
  | 'all';

export type OpenLocationId =
  | 'open_tabs'
  | 'recent'
  | 'indexeddb'
  | 'templates'
  | 'local_root';

export type OpenSortField = 'name' | 'modifiedAt' | 'type' | 'sizeBytes';
export type OpenSortDir = 'asc' | 'desc';

export interface OpenFileFilterDef {
  id: OpenFileFilterId;
  label: string;
  extensions: string[]; // empty array = match all
  acceptAttr: string;
}

export const OPEN_FILE_FILTERS: OpenFileFilterDef[] = [
  {
    id: 'all_cad',
    label: 'All Supported CAD (*.dwg; *.cmd; *.dxf; *.dwt; *.svg; *.pdf)',
    extensions: ['dwg', 'cmd', 'cadmaster', 'dxf', 'dwt', 'dws', 'json', 'svg', 'pdf'],
    acceptAttr: '.dwg,.cmd,.cadmaster,.dxf,.dwt,.dws,.json,.svg,.pdf',
  },
  {
    id: 'dwg',
    label: 'AutoCAD Drawing (*.dwg)',
    extensions: ['dwg'],
    acceptAttr: '.dwg',
  },
  {
    id: 'cmd',
    label: 'CAD MASTER Native (*.cmd; *.cadmaster)',
    extensions: ['cmd', 'cadmaster'],
    acceptAttr: '.cmd,.cadmaster',
  },
  {
    id: 'dxf',
    label: 'Vector Exchange DXF (*.dxf)',
    extensions: ['dxf'],
    acceptAttr: '.dxf',
  },
  {
    id: 'templates',
    label: 'Templates & Standards (*.dwt; *.dws)',
    extensions: ['dwt', 'dws'],
    acceptAttr: '.dwt,.dws',
  },
  {
    id: 'json',
    label: 'CAD JSON Drawing (*.json)',
    extensions: ['json'],
    acceptAttr: '.json',
  },
  {
    id: 'vector_pdf',
    label: 'SVG & PDF Sheets (*.svg; *.pdf)',
    extensions: ['svg', 'pdf'],
    acceptAttr: '.svg,.pdf',
  },
  {
    id: 'images',
    label: 'Images (*.png; *.jpg; *.jpeg; *.webp; *.gif)',
    extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'],
    acceptAttr: '.png,.jpg,.jpeg,.webp,.gif',
  },
  {
    id: 'all',
    label: 'All Files (*.*)',
    extensions: [],
    acceptAttr: '*/*',
  },
];

export interface BrowserDirectoryHandle {
  kind: 'directory';
  name: string;
  values: () => AsyncIterable<BrowserFsHandle>;
}

export interface BrowserFileSystemFileHandle extends FilePickerHandle {
  kind: 'file';
  name: string;
  getFile: () => Promise<File>;
}

export type BrowserFsHandle = BrowserDirectoryHandle | BrowserFileSystemFileHandle;

export interface OpenBrowserEntry {
  id: string;
  kind: 'folder' | 'file';
  name: string;
  path: string;
  source: 'open_tabs' | 'recent' | 'indexeddb' | 'templates' | 'local_folder' | 'local_files';
  extension: string;
  sizeBytes?: number;
  modifiedAt?: string;
  entityCount?: number;
  templateKey?: 'dwg' | 'building' | 'blank' | 'fps_in' | 'fps_ft' | 'flange' | 'railway';
  tabId?: string;
  idbKey?: string;
  recentFilename?: string;
  file?: File;
  fileHandle?: BrowserFileSystemFileHandle;
  dirHandle?: BrowserDirectoryHandle;
  virtualFolderKey?: string;
  thumbnailSvg?: string;
  description?: string;
  isDirty?: boolean;
  childCount?: number;
}

export interface VirtualFolderNode {
  name: string;
  path: string;
  folders: Map<string, VirtualFolderNode>;
  files: OpenBrowserEntry[];
}

export interface OpenDialogNavNode {
  location: OpenLocationId;
  subPath: string[]; // empty for root of location
  label: string;
}

export interface TemplateCatalogEntry {
  key: 'dwg' | 'building' | 'blank' | 'fps_in' | 'fps_ft' | 'flange' | 'railway';
  filename: string;
  title: string;
  description: string;
  units: string;
}

export const STUDIO_OPEN_TEMPLATE_CATALOG: TemplateCatalogEntry[] = [
  {
    key: 'building',
    filename: 'Building_Plan.dwg',
    title: 'Architectural Floor Plan',
    description: 'Ground floor structural & architectural plan with walls, doors, windows, blocks, and dimensions (mm).',
    units: 'mm (Metric)',
  },
  {
    key: 'flange',
    filename: 'Mechanical_Flange.dwg',
    title: 'Mechanical Flange Detail',
    description: 'Precision machined flange with bolt circle PCD, centerlines, and diameter dimensions (mm).',
    units: 'mm (Metric)',
  },
  {
    key: 'railway',
    filename: 'Railway_Turnout_BG.dwg',
    title: 'Railway Track Turnout (BG)',
    description: '1676mm broad gauge main line with 1-in-12 turnout curve geometry and centerline (m).',
    units: 'm (Metric)',
  },
  {
    key: 'dwg',
    filename: 'Drawing1.dwg',
    title: 'Blank AutoCAD .DWG Model Space',
    description: 'Clean empty model space configured with default layers, linetypes, and universal blocks (mm).',
    units: 'mm (Metric)',
  },
  {
    key: 'blank',
    filename: 'Metric_A3_Blank.dwg',
    title: 'Blank Metric A3',
    description: 'Empty metric drafting sheet with A3 paper layouts and ISO-25 dimension style.',
    units: 'mm (Metric)',
  },
  {
    key: 'fps_in',
    filename: 'Drawing_FPS_Arch.cadmaster',
    title: 'Imperial Architectural (Inches)',
    description: 'Blank FPS drawing configured for inches / feet-inches architectural notation.',
    units: 'in (Imperial)',
  },
  {
    key: 'fps_ft',
    filename: 'Drawing_FPS_Civil.cadmaster',
    title: 'Imperial Civil (Feet)',
    description: 'Blank FPS engineering drawing configured for decimal feet civil workflows.',
    units: 'ft (Imperial)',
  },
];

export function canUseBrowserDirectoryPicker(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as unknown as { showDirectoryPicker?: unknown };
  return typeof win.showDirectoryPicker === 'function' && !isCrossOriginIframe();
}

export async function pickLocalDirectoryHandle(): Promise<
  | { status: 'picked'; handle: BrowserDirectoryHandle }
  | { status: 'canceled' }
  | { status: 'unsupported' }
> {
  if (!canUseBrowserDirectoryPicker()) return { status: 'unsupported' };
  const win = window as unknown as {
    showDirectoryPicker: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<BrowserDirectoryHandle>;
  };
  try {
    const handle = await win.showDirectoryPicker({ mode: 'read' });
    return { status: 'picked', handle };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return { status: 'canceled' };
    }
    return { status: 'unsupported' };
  }
}

export function getFileExtension(filename: string): string {
  const clean = filename.trim();
  const idx = clean.lastIndexOf('.');
  if (idx <= 0 || idx === clean.length - 1) return '';
  return clean.slice(idx + 1).toLowerCase();
}

export function getFileTypeLabel(entry: OpenBrowserEntry): string {
  if (entry.kind === 'folder') return 'File folder';
  switch (entry.extension) {
    case 'dwg':
      return 'CAD Drawing (.dwg)';
    case 'cmd':
      return 'CAD MASTER Native (.cmd)';
    case 'cadmaster':
      return 'CAD MASTER Project';
    case 'dxf':
      return 'DXF Exchange File';
    case 'dwt':
      return 'Drawing Template';
    case 'dws':
      return 'Drawing Standards';
    case 'json':
      return 'CAD JSON File';
    case 'svg':
      return 'SVG Vector Image';
    case 'pdf':
      return 'PDF Document';
    case 'png':
    case 'jpg':
    case 'jpeg':
    case 'webp':
    case 'gif':
      return `${entry.extension.toUpperCase()} Image`;
    case 'xml':
      return 'LandXML / XML';
    case 'csv':
      return 'CSV Table';
    default:
      return entry.extension ? `${entry.extension.toUpperCase()} File` : 'File';
  }
}

export function matchesOpenFileFilter(
  entry: OpenBrowserEntry,
  filterId: OpenFileFilterId
): boolean {
  if (entry.kind === 'folder') return true;
  const def = OPEN_FILE_FILTERS.find((f) => f.id === filterId);
  if (!def || def.extensions.length === 0) return true;
  return def.extensions.includes(entry.extension.toLowerCase());
}

export function filterAndSortEntries(
  entries: OpenBrowserEntry[],
  options: {
    filterId: OpenFileFilterId;
    searchQuery?: string;
    sortBy?: OpenSortField;
    sortDir?: OpenSortDir;
  }
): OpenBrowserEntry[] {
  const q = (options.searchQuery || '').trim().toLowerCase();
  const sortBy = options.sortBy || 'name';
  const dir = options.sortDir === 'desc' ? -1 : 1;

  const filtered = entries.filter((entry) => {
    if (!matchesOpenFileFilter(entry, options.filterId)) return false;
    if (!q) return true;
    return (
      entry.name.toLowerCase().includes(q) ||
      (entry.description || '').toLowerCase().includes(q) ||
      entry.extension.toLowerCase().includes(q)
    );
  });

  return filtered.sort((a, b) => {
    if (a.kind !== b.kind) {
      return a.kind === 'folder' ? -1 : 1;
    }
    if (sortBy === 'type') {
      const ta = getFileTypeLabel(a).toLowerCase();
      const tb = getFileTypeLabel(b).toLowerCase();
      if (ta !== tb) return ta.localeCompare(tb) * dir;
    } else if (sortBy === 'modifiedAt') {
      const ma = a.modifiedAt ? Date.parse(a.modifiedAt) || 0 : 0;
      const mb = b.modifiedAt ? Date.parse(b.modifiedAt) || 0 : 0;
      if (ma !== mb) return (ma - mb) * dir;
    } else if (sortBy === 'sizeBytes') {
      const sa = a.sizeBytes ?? a.entityCount ?? -1;
      const sb = b.sizeBytes ?? b.entityCount ?? -1;
      if (sa !== sb) return (sa - sb) * dir;
    }
    return a.name.toLowerCase().localeCompare(b.name.toLowerCase()) * dir;
  });
}

export function resolveFilenameInput(
  rawInput: string,
  visibleEntries: OpenBrowserEntry[],
  filterId: OpenFileFilterId
): OpenBrowserEntry | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();

  // 1. Exact case-insensitive match
  const exact = visibleEntries.find((e) => e.name.toLowerCase() === lower);
  if (exact) return exact;

  // 2. Match adding active filter's extensions if user omitted extension
  const def = OPEN_FILE_FILTERS.find((f) => f.id === filterId);
  if (def && def.extensions.length > 0 && !trimmed.includes('.')) {
    for (const ext of def.extensions) {
      const candidate = `${lower}.${ext}`;
      const match = visibleEntries.find((e) => e.name.toLowerCase() === candidate);
      if (match) return match;
    }
  }

  // 3. Unique prefix match on files first, then folders
  const prefixFiles = visibleEntries.filter(
    (e) => e.kind === 'file' && e.name.toLowerCase().startsWith(lower)
  );
  if (prefixFiles.length === 1) return prefixFiles[0];
  const exactStem = visibleEntries.find((e) => {
    const ext = getFileExtension(e.name);
    const stem = ext ? e.name.slice(0, -(ext.length + 1)) : e.name;
    return stem.toLowerCase() === lower;
  });
  return exactStem || null;
}

export function buildTreeFromLocalFiles(files: File[], rootLabel = 'Local Folder'): VirtualFolderNode {
  const root: VirtualFolderNode = {
    name: rootLabel,
    path: rootLabel,
    folders: new Map(),
    files: [],
  };

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || '';
    const segments = rel
      .split('/')
      .map((s) => s.trim())
      .filter(Boolean);

    // If webkitRelativePath includes the picked folder name as segments[0], keep it as root label
    let folderParts: string[] = [];
    if (segments.length > 1) {
      if (i === 0 && rootLabel === 'Local Folder') {
        root.name = segments[0];
        root.path = segments[0];
      }
      folderParts = segments.slice(1, -1);
    }

    let cursor = root;
    let currentPath = root.name;
    for (const part of folderParts) {
      currentPath = `${currentPath}/${part}`;
      let next = cursor.folders.get(part);
      if (!next) {
        next = {
          name: part,
          path: currentPath,
          folders: new Map(),
          files: [],
        };
        cursor.folders.set(part, next);
      }
      cursor = next;
    }

    const ext = getFileExtension(file.name);
    const entryPath = `${cursor.path}/${file.name}`;
    cursor.files.push({
      id: `vfile_${i}_${entryPath}`,
      kind: 'file',
      name: file.name,
      path: entryPath,
      source: rel ? 'local_folder' : 'local_files',
      extension: ext,
      sizeBytes: file.size,
      modifiedAt: file.lastModified ? new Date(file.lastModified).toISOString() : undefined,
      file,
    });
  }

  return root;
}

export function getVirtualNodeEntries(
  root: VirtualFolderNode,
  subPath: string[]
): { node: VirtualFolderNode; entries: OpenBrowserEntry[] } {
  let cursor = root;
  for (const seg of subPath) {
    const child = cursor.folders.get(seg);
    if (!child) break;
    cursor = child;
  }
  const folderEntries: OpenBrowserEntry[] = Array.from(cursor.folders.values()).map((folder) => {
    const count = folder.folders.size + folder.files.length;
    return {
      id: `vdir_${folder.path}`,
      kind: 'folder',
      name: folder.name,
      path: folder.path,
      source: 'local_folder',
      extension: '',
      virtualFolderKey: folder.name,
      childCount: count,
      description: `${count} item${count === 1 ? '' : 's'}`,
    };
  });
  return {
    node: cursor,
    entries: [...folderEntries, ...cursor.files],
  };
}

export function formatBytes(bytes?: number): string {
  if (bytes === undefined || !Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatShortDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function isImageExtension(ext: string): boolean {
  return ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext.toLowerCase());
}

export function isTextPreviewExtension(ext: string): boolean {
  return ['json', 'xml', 'csv', 'txt', 'md', 'dxf', 'cmd', 'cadmaster'].includes(ext.toLowerCase());
}

export function isPdfExtension(ext: string): boolean {
  return ext.toLowerCase() === 'pdf';
}

export function isSvgExtension(ext: string): boolean {
  return ext.toLowerCase() === 'svg';
}

/**
 * Inspect the first 6 bytes of a binary AutoCAD .DWG file to identify its format version.
 */
export function detectDwgHeaderVersion(bytes: Uint8Array): string | null {
  if (!bytes || bytes.length < 6) return null;
  let sig = '';
  for (let i = 0; i < 6; i++) {
    sig += String.fromCharCode(bytes[i]);
  }
  const map: Record<string, string> = {
    AC1032: 'AutoCAD 2018 / 2021 / 2024',
    AC1027: 'AutoCAD 2013',
    AC1024: 'AutoCAD 2010',
    AC1021: 'AutoCAD 2007',
    AC1018: 'AutoCAD 2004',
    AC1015: 'AutoCAD 2000',
    AC1014: 'AutoCAD R14',
    AC1012: 'AutoCAD R13',
  };
  return map[sig] || (sig.startsWith('AC10') ? `DWG (${sig})` : null);
}

/**
 * Safely render a CAD MASTER DrawingDocument into a dark-theme SVG thumbnail string.
 */
export function buildPreviewSvgForDoc(doc: DrawingDocument): string | null {
  try {
    if (!doc || !Array.isArray(doc.entities)) return null;
    if (doc.entities.length === 0) return null;
    if (doc.entities.length > 6000) return null;
    const { svgText } = exportToSvg(doc, { background: 'dark' });
    return svgText || null;
  } catch {
    return null;
  }
}

/* ── Save / Save As Dialog Helpers ── */

export type SaveDialogFormatId =
  | 'dwg_2018'
  | 'dwg_2013'
  | 'dwg_2010'
  | 'dwg_2007'
  | 'dwg_2004'
  | 'dwg_2000'
  | 'cmd'
  | 'dxf_2018'
  | 'dxf_2013'
  | 'dxf_2010'
  | 'dxf_2007'
  | 'dxf_r12'
  | 'dwt'
  | 'dws'
  | 'cadmaster'
  | 'json'
  | 'pdf'
  | 'svg'
  | 'png';

export type SaveDialogDiskExt =
  | 'dwg'
  | 'cmd'
  | 'dxf'
  | 'dwt'
  | 'dws'
  | 'cadmaster'
  | 'json'
  | 'pdf'
  | 'svg'
  | 'png';

export interface SaveFormatOption {
  id: SaveDialogFormatId;
  ext: SaveDialogDiskExt;
  label: string;
  description: string;
  isEditable: boolean;
}

export const SAVE_FILE_FORMAT_OPTIONS: SaveFormatOption[] = [
  { id: 'dwg_2018', ext: 'dwg', label: 'AutoCAD 2018/2021/2024 Drawing (*.dwg)', description: 'Standard binary DWG compatible with modern CAD apps.', isEditable: true },
  { id: 'dwg_2013', ext: 'dwg', label: 'AutoCAD 2013 Drawing (*.dwg)', description: 'DWG AC1027 format for older releases.', isEditable: true },
  { id: 'dwg_2010', ext: 'dwg', label: 'AutoCAD 2010 Drawing (*.dwg)', description: 'DWG AC1024 format for legacy compatibility.', isEditable: true },
  { id: 'dwg_2007', ext: 'dwg', label: 'AutoCAD 2007 Drawing (*.dwg)', description: 'DWG AC1021 format.', isEditable: true },
  { id: 'dwg_2004', ext: 'dwg', label: 'AutoCAD 2004 Drawing (*.dwg)', description: 'DWG AC1018 format.', isEditable: true },
  { id: 'dwg_2000', ext: 'dwg', label: 'AutoCAD 2000 Drawing (*.dwg)', description: 'DWG AC1015 format.', isEditable: true },
  { id: 'cmd', ext: 'cmd', label: 'CAD MASTER Native Drawing (*.cmd)', description: 'Full-fidelity lossless CAD MASTER native format.', isEditable: true },
  { id: 'dxf_2018', ext: 'dxf', label: 'AutoCAD 2018 DXF (*.dxf)', description: 'Text vector exchange format (AC1032).', isEditable: true },
  { id: 'dxf_2013', ext: 'dxf', label: 'AutoCAD 2013 DXF (*.dxf)', description: 'Text vector exchange format (AC1027).', isEditable: true },
  { id: 'dxf_2010', ext: 'dxf', label: 'AutoCAD 2010 DXF (*.dxf)', description: 'Text vector exchange format (AC1024).', isEditable: true },
  { id: 'dxf_2007', ext: 'dxf', label: 'AutoCAD 2007 DXF (*.dxf)', description: 'Text vector exchange format (AC1021).', isEditable: true },
  { id: 'dxf_r12', ext: 'dxf', label: 'AutoCAD R12 DXF (*.dxf)', description: 'Universal legacy DXF for CNC & plotters.', isEditable: true },
  { id: 'dwt', ext: 'dwt', label: 'AutoCAD Drawing Template (*.dwt)', description: 'Reusable starter template with layers & styles.', isEditable: true },
  { id: 'dws', ext: 'dws', label: 'AutoCAD Drawing Standards (*.dws)', description: 'Layer, text, and dimension standards file.', isEditable: true },
  { id: 'cadmaster', ext: 'cadmaster', label: 'CAD MASTER Legacy Project (*.cadmaster)', description: 'Legacy JSON CAD project archive.', isEditable: true },
  { id: 'json', ext: 'json', label: 'CAD JSON Drawing (*.json)', description: 'Human-readable JSON drawing export.', isEditable: true },
  { id: 'pdf', ext: 'pdf', label: 'Vector Plot PDF (*.pdf)', description: 'Printable engineering vector sheet.', isEditable: false },
  { id: 'svg', ext: 'svg', label: 'Scalable Vector Graphics (*.svg)', description: 'Crisp resolution-independent vector graphic.', isEditable: false },
  { id: 'png', ext: 'png', label: 'PNG Raster Image (*.png)', description: 'High-resolution raster preview image.', isEditable: false },
];

const KNOWN_SAVE_EXT_REGEX = /\.(dwg|cmd|dxf|dwt|dws|cadmaster|json|pdf|svg|png)$/i;

export function getSaveFormatOption(id: SaveDialogFormatId): SaveFormatOption {
  return SAVE_FILE_FORMAT_OPTIONS.find((o) => o.id === id) || SAVE_FILE_FORMAT_OPTIONS[0];
}

export function inferInitialSaveFormat(filename: string, lastSaveFormat?: string): SaveDialogFormatId {
  if (lastSaveFormat && SAVE_FILE_FORMAT_OPTIONS.some((o) => o.id === lastSaveFormat)) {
    return lastSaveFormat as SaveDialogFormatId;
  }
  const ext = getFileExtension(filename);
  const byExt = SAVE_FILE_FORMAT_OPTIONS.find((o) => o.ext === ext);
  return byExt ? byExt.id : 'dwg_2018';
}

export function sanitizeSaveStem(rawName: string): string {
  const cleaned = rawName
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(KNOWN_SAVE_EXT_REGEX, '')
    .trim();
  return cleaned || 'Drawing1';
}

export function applyFormatExtension(rawName: string, ext: SaveDialogDiskExt): string {
  return `${sanitizeSaveStem(rawName)}.${ext}`;
}

export interface BrowserWritableDirectoryHandle extends BrowserDirectoryHandle {
  getFileHandle: (
    name: string,
    options?: { create?: boolean }
  ) => Promise<BrowserFileSystemFileHandle>;
  getDirectoryHandle: (
    name: string,
    options?: { create?: boolean }
  ) => Promise<BrowserWritableDirectoryHandle>;
}

export async function pickWritableLocalDirectoryHandle(): Promise<
  | { status: 'picked'; handle: BrowserWritableDirectoryHandle }
  | { status: 'canceled' }
  | { status: 'unsupported' }
> {
  if (!canUseBrowserDirectoryPicker()) return { status: 'unsupported' };
  const win = window as unknown as {
    showDirectoryPicker: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<BrowserWritableDirectoryHandle>;
  };
  try {
    const handle = await win.showDirectoryPicker({ mode: 'readwrite' });
    return { status: 'picked', handle };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return { status: 'canceled' };
    }
    return { status: 'unsupported' };
  }
}

/* ── Persistent Open File Dialog Preferences & Favorites ── */

export interface OpenDialogFavorite {
  id: string;
  label: string;
  location: OpenLocationId;
  subPath: string[];
}

export interface OpenDialogPreferences {
  filterId: OpenFileFilterId;
  viewMode: 'details' | 'grid';
  showPreview: boolean;
  previewLightBg: boolean;
  lastLocation: OpenLocationId;
  favorites: OpenDialogFavorite[];
}

const OPEN_DIALOG_PREFS_KEY = 'cadmaster.openDialogPrefs.v1';

const DEFAULT_OPEN_DIALOG_PREFS: OpenDialogPreferences = {
  filterId: 'all_cad',
  viewMode: 'details',
  showPreview: true,
  previewLightBg: false,
  lastLocation: 'recent',
  favorites: [],
};

export function loadOpenDialogPreferences(): OpenDialogPreferences {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_OPEN_DIALOG_PREFS, favorites: [] };
    const raw = localStorage.getItem(OPEN_DIALOG_PREFS_KEY);
    if (!raw) return { ...DEFAULT_OPEN_DIALOG_PREFS, favorites: [] };
    const parsed = JSON.parse(raw) as Partial<OpenDialogPreferences>;
    return {
      filterId: OPEN_FILE_FILTERS.some((f) => f.id === parsed.filterId)
        ? (parsed.filterId as OpenFileFilterId)
        : DEFAULT_OPEN_DIALOG_PREFS.filterId,
      viewMode: parsed.viewMode === 'grid' ? 'grid' : 'details',
      showPreview: typeof parsed.showPreview === 'boolean' ? parsed.showPreview : true,
      previewLightBg: Boolean(parsed.previewLightBg),
      lastLocation:
        parsed.lastLocation === 'open_tabs' ||
        parsed.lastLocation === 'recent' ||
        parsed.lastLocation === 'indexeddb' ||
        parsed.lastLocation === 'templates' ||
        parsed.lastLocation === 'local_root'
          ? parsed.lastLocation
          : 'recent',
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites.slice(0, 12) : [],
    };
  } catch {
    return { ...DEFAULT_OPEN_DIALOG_PREFS, favorites: [] };
  }
}

export function saveOpenDialogPreferences(prefs: OpenDialogPreferences): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(OPEN_DIALOG_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function makeFavoriteId(location: OpenLocationId, subPath: string[]): string {
  return `${location}::${subPath.join('/')}`;
}

export function toggleOpenDialogFavorite(
  favorites: OpenDialogFavorite[],
  location: OpenLocationId,
  subPath: string[],
  label: string
): OpenDialogFavorite[] {
  const id = makeFavoriteId(location, subPath);
  if (favorites.some((f) => f.id === id)) {
    return favorites.filter((f) => f.id !== id);
  }
  return [{ id, label, location, subPath: [...subPath] }, ...favorites].slice(0, 12);
}


