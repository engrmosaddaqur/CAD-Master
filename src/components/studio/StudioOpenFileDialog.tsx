import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CmArrowLeftIcon,
  CmArrowRightIcon,
  CmArrowUpIcon,
  CmCloseIcon,
  CmClockIcon,
  CmDatabaseIcon,
  CmFolderIcon,
  CmGridViewIcon,
  CmHardDriveIcon,
  CmListViewIcon,
  CmOpenFileIcon,
  CmPreviewIcon,
  CmRefreshIcon,
  CmSearchIcon,
  CmSheetIcon,
  CmTrashIcon,
} from './StudioIcons';
import { resolveFileIcon } from './StudioFileIcons';
import {
  OPEN_FILE_FILTERS,
  STUDIO_OPEN_TEMPLATE_CATALOG,
  buildPreviewSvgForDoc,
  buildTreeFromLocalFiles,
  canUseBrowserDirectoryPicker,
  detectDwgHeaderVersion,
  filterAndSortEntries,
  formatBytes,
  formatShortDate,
  getFileExtension,
  getFileTypeLabel,
  getVirtualNodeEntries,
  isImageExtension,
  isPdfExtension,
  isSvgExtension,
  isTextPreviewExtension,
  loadOpenDialogPreferences,
  makeFavoriteId,
  pickLocalDirectoryHandle,
  resolveFilenameInput,
  saveOpenDialogPreferences,
  toggleOpenDialogFavorite,
  type BrowserDirectoryHandle,
  type BrowserFileSystemFileHandle,
  type OpenBrowserEntry,
  type OpenDialogFavorite,
  type OpenDialogNavNode,
  type OpenFileFilterId,
  type OpenLocationId,
  type OpenSortDir,
  type OpenSortField,
  type VirtualFolderNode,
} from '../../engine/openFileBrowser';
import { loadRecentFile, type RecentFileEntry } from '../../engine/storage';
import { idbListDocuments, idbLoadDocument } from '../../engine/indexedDbStorage';
import {
  createBlankImperialDocument,
  createBlankMetricDocument,
  createBuildingPlanDocument,
  createMechanicalFlangeDocument,
  createRailwayLayoutDocument,
} from '../../engine/templates';
import { importFromDxf } from '../../engine/dxf';
import { importFromDwgAsync } from '../../engine/dwg';
import { registerUploadedCadFont } from '../../engine/dwgNativeSupport';
import type { FileSaveTarget } from '../../engine/localFile';
import { inferEditableDiskFormat } from '../../engine/localFile';
import type { DrawingDocument } from '../../engine/types';

export interface OpenDialogTabSummary {
  id: string;
  filename: string;
  entityCount: number;
  isDirty: boolean;
  doc?: DrawingDocument;
}

interface StudioOpenFileDialogProps {
  open: boolean;
  openTabs: OpenDialogTabSummary[];
  recentFiles: RecentFileEntry[];
  onClose: () => void;
  onOpenFileObject: (file: File, target?: FileSaveTarget | null) => void | Promise<void>;
  onOpenDocument: (doc: DrawingDocument) => void;
  onSwitchTab: (tabId: string) => void;
  onLoadTemplate: (key: 'dwg' | 'building' | 'blank' | 'fps_in' | 'fps_ft' | 'flange' | 'railway') => void;
  onDeleteRecent?: (filename: string) => void;
  onBrowseNativeOs: () => void;
}

interface PreviewState {
  loading: boolean;
  kind: 'svg_url' | 'image_url' | 'pdf_url' | 'text' | 'dwg_info' | 'folder' | 'empty' | 'error';
  url?: string;
  textSnippet?: string;
  dwgVersion?: string | null;
  imageDims?: string;
  subtitle?: string;
  details: Array<{ label: string; value: string }>;
  errorMsg?: string;
}

const LOCATION_LABELS: Record<OpenLocationId, string> = {
  open_tabs: 'Open Drawings',
  recent: 'Recent Files',
  indexeddb: 'Saved Workspace',
  templates: 'Drawing Templates',
  local_root: 'Local Computer',
};

function buildTemplateDoc(
  key: 'dwg' | 'building' | 'blank' | 'fps_in' | 'fps_ft' | 'flange' | 'railway'
): DrawingDocument {
  if (key === 'building') return createBuildingPlanDocument();
  if (key === 'flange') return createMechanicalFlangeDocument();
  if (key === 'railway') return createRailwayLayoutDocument();
  if (key === 'fps_in') return createBlankImperialDocument('Drawing_FPS_Arch.cadmaster', 'in');
  if (key === 'fps_ft') return createBlankImperialDocument('Drawing_FPS_Civil.cadmaster', 'ft');
  return createBlankMetricDocument(key === 'dwg' ? 'Drawing1.dwg' : 'Metric_A3_Blank.dwg');
}

function isEditableCadJson(parsed: unknown): parsed is DrawingDocument {
  return Boolean(
    parsed &&
      typeof parsed === 'object' &&
      Array.isArray((parsed as DrawingDocument).entities) &&
      (parsed as DrawingDocument).metadata
  );
}

export const StudioOpenFileDialog: React.FC<StudioOpenFileDialogProps> = ({
  open,
  openTabs,
  recentFiles,
  onClose,
  onOpenFileObject,
  onOpenDocument,
  onSwitchTab,
  onLoadTemplate,
  onDeleteRecent,
  onBrowseNativeOs,
}) => {
  const initialPrefs = useMemo(() => loadOpenDialogPreferences(), []);
  const [navHistory, setNavHistory] = useState<OpenDialogNavNode[]>([
    {
      location: initialPrefs.lastLocation === 'local_root' ? 'recent' : initialPrefs.lastLocation,
      subPath: [],
      label:
        LOCATION_LABELS[
          initialPrefs.lastLocation === 'local_root' ? 'recent' : initialPrefs.lastLocation
        ],
    },
  ]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const currentNav = navHistory[historyIndex] || {
    location: 'recent' as OpenLocationId,
    subPath: [],
    label: 'Recent Files',
  };

  const [filterId, setFilterId] = useState<OpenFileFilterId>(initialPrefs.filterId);
  const [searchQuery, setSearchQuery] = useState('');
  const [filenameInput, setFilenameInput] = useState('');
  const [viewMode, setViewMode] = useState<'details' | 'grid'>(initialPrefs.viewMode);
  const [sortBy, setSortBy] = useState<OpenSortField>('name');
  const [sortDir, setSortDir] = useState<OpenSortDir>('asc');
  const [showPreview, setShowPreview] = useState(initialPrefs.showPreview);
  const [previewWidth, setPreviewWidth] = useState(292);
  const [previewLightBg, setPreviewLightBg] = useState(initialPrefs.previewLightBg);
  const [favorites, setFavorites] = useState<OpenDialogFavorite[]>(initialPrefs.favorites);
  const [pathInputMode, setPathInputMode] = useState(false);
  const [pathInputValue, setPathInputValue] = useState('');

  useEffect(() => {
    saveOpenDialogPreferences({
      filterId,
      viewMode,
      showPreview,
      previewLightBg,
      lastLocation: currentNav.location,
      favorites,
    });
  }, [filterId, viewMode, showPreview, previewLightBg, currentNav.location, favorites]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  // Saved IndexedDB workspace documents
  const [idbEntries, setIdbEntries] = useState<OpenBrowserEntry[]>([]);
  const [refreshTick, setRefreshTick] = useState(0);

  // Local OS directory handle stack (when browser supports showDirectoryPicker)
  const [localDirRoot, setLocalDirRoot] = useState<BrowserDirectoryHandle | null>(null);
  const localDirCacheRef = useRef<Map<string, BrowserDirectoryHandle>>(new Map());
  const [localDirEntries, setLocalDirEntries] = useState<OpenBrowserEntry[]>([]);
  const [localDirLoading, setLocalDirLoading] = useState(false);

  // Fallback virtual folder tree built from <input webkitdirectory> or multi-file drop
  const [virtualRoot, setVirtualRoot] = useState<VirtualFolderNode | null>(null);

  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const multiFileInputRef = useRef<HTMLInputElement | null>(null);
  const filenameInputRef = useRef<HTMLInputElement | null>(null);
  const pathInputRef = useRef<HTMLInputElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const dwgPreviewCacheRef = useRef<
    Map<
      string,
      { svg: string; entities: number; layers: number; blocks: number; layouts: number; version?: string }
    >
  >(new Map());

  const [preview, setPreview] = useState<PreviewState>({
    loading: false,
    kind: 'empty',
    details: [],
  });

  // Revoke previous preview Object URL safely
  const setPreviewUrl = useCallback((nextUrl: string | undefined) => {
    if (previewUrlRef.current && previewUrlRef.current !== nextUrl) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    previewUrlRef.current = nextUrl || null;
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
    };
  }, []);

  // Load IndexedDB documents when dialog opens or refreshes
  useEffect(() => {
    if (!open) return;
    let alive = true;
    void idbListDocuments().then((docs) => {
      if (!alive) return;
      setIdbEntries(
        docs.map((d) => ({
          id: `idb_${d.key}`,
          kind: 'file',
          name: d.filename,
          path: `Saved Workspace/${d.filename}`,
          source: 'indexeddb',
          extension: getFileExtension(d.filename),
          sizeBytes: d.byteEstimate,
          modifiedAt: d.updatedAt,
          entityCount: d.entityCount,
          idbKey: d.key,
          thumbnailSvg: d.thumbnailSvg,
        }))
      );
    });
    return () => {
      alive = false;
    };
  }, [open, refreshTick]);

  // Reset initial location sensibly on open (pick Recent if non-empty, else Open Drawings)
  useEffect(() => {
    if (!open) return;
    setSearchQuery('');
    setFilenameInput('');
    setSelectedId(null);
    setBusyMessage(null);
    const initialLoc: OpenLocationId =
      recentFiles.length > 0 ? 'recent' : openTabs.length > 0 ? 'open_tabs' : 'templates';
    setNavHistory([{ location: initialLoc, subPath: [], label: LOCATION_LABELS[initialLoc] }]);
    setHistoryIndex(0);
    window.setTimeout(() => filenameInputRef.current?.focus(), 60);
    // Intentionally only run when dialog transitions to open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Read live OS directory contents when navigating inside a BrowserDirectoryHandle
  useEffect(() => {
    if (!open || currentNav.location !== 'local_root' || !localDirRoot) return;
    let cancelled = false;
    const readDir = async () => {
      setLocalDirLoading(true);
      try {
        const keyPath = currentNav.subPath.join('/');
        let dirHandle = localDirRoot;
        if (keyPath) {
          const cached = localDirCacheRef.current.get(keyPath);
          if (cached) dirHandle = cached;
        }
        const collected: OpenBrowserEntry[] = [];
        for await (const handle of dirHandle.values()) {
          const entryPath = [dirHandle.name, ...currentNav.subPath, handle.name]
            .filter(Boolean)
            .join('/');
          if (handle.kind === 'directory') {
            const subKey = [...currentNav.subPath, handle.name].join('/');
            localDirCacheRef.current.set(subKey, handle);
            collected.push({
              id: `fsdir_${subKey}`,
              kind: 'folder',
              name: handle.name,
              path: entryPath,
              source: 'local_folder',
              extension: '',
              dirHandle: handle,
            });
          } else {
            let sizeBytes: number | undefined;
            let modifiedAt: string | undefined;
            try {
              const f = await handle.getFile();
              sizeBytes = f.size;
              modifiedAt = f.lastModified ? new Date(f.lastModified).toISOString() : undefined;
            } catch {
              // Permission or transient read failure; still show filename
            }
            collected.push({
              id: `fsfile_${entryPath}`,
              kind: 'file',
              name: handle.name,
              path: entryPath,
              source: 'local_folder',
              extension: getFileExtension(handle.name),
              sizeBytes,
              modifiedAt,
              fileHandle: handle,
            });
          }
        }
        if (!cancelled) {
          setLocalDirEntries(collected);
        }
      } catch {
        if (!cancelled) {
          setLocalDirEntries([]);
        }
      } finally {
        if (!cancelled) setLocalDirLoading(false);
      }
    };
    void readDir();
    return () => {
      cancelled = true;
    };
  }, [open, currentNav, localDirRoot, refreshTick]);

  // Build entries for current location
  const rawEntries = useMemo<OpenBrowserEntry[]>(() => {
    if (currentNav.location === 'open_tabs') {
      return openTabs.map((t) => ({
        id: `tab_${t.id}`,
        kind: 'file',
        name: t.filename,
        path: `Open Drawings/${t.filename}`,
        source: 'open_tabs',
        extension: getFileExtension(t.filename),
        entityCount: t.entityCount,
        tabId: t.id,
        isDirty: t.isDirty,
        description: t.isDirty ? 'Unsaved changes in session' : 'Active workspace drawing',
      }));
    }
    if (currentNav.location === 'recent') {
      return recentFiles.map((r) => ({
        id: `rec_${r.filename}`,
        kind: 'file',
        name: r.filename,
        path: `Recent Files/${r.filename}`,
        source: 'recent',
        extension: getFileExtension(r.filename),
        modifiedAt: r.modifiedAt,
        entityCount: r.entityCount,
        recentFilename: r.filename,
        description: r.templateName || 'Recent drawing',
      }));
    }
    if (currentNav.location === 'indexeddb') {
      return idbEntries;
    }
    if (currentNav.location === 'templates') {
      return STUDIO_OPEN_TEMPLATE_CATALOG.map((tpl) => ({
        id: `tpl_${tpl.key}`,
        kind: 'file',
        name: tpl.filename,
        path: `Drawing Templates/${tpl.filename}`,
        source: 'templates',
        extension: getFileExtension(tpl.filename),
        templateKey: tpl.key,
        description: `${tpl.title} — ${tpl.units}`,
      }));
    }
    if (currentNav.location === 'local_root') {
      if (localDirRoot) return localDirEntries;
      if (virtualRoot) return getVirtualNodeEntries(virtualRoot, currentNav.subPath).entries;
      return [];
    }
    return [];
  }, [currentNav, openTabs, recentFiles, idbEntries, localDirRoot, localDirEntries, virtualRoot]);

  const visibleEntries = useMemo(
    () => filterAndSortEntries(rawEntries, { filterId, searchQuery, sortBy, sortDir }),
    [rawEntries, filterId, searchQuery, sortBy, sortDir]
  );

  const selectedEntry = useMemo(
    () => visibleEntries.find((e) => e.id === selectedId) || null,
    [visibleEntries, selectedId]
  );

  // Navigation helpers
  const navigateTo = useCallback(
    (node: OpenDialogNavNode) => {
      setNavHistory((prev) => {
        const truncated = prev.slice(0, historyIndex + 1);
        const last = truncated[truncated.length - 1];
        if (
          last &&
          last.location === node.location &&
          last.subPath.join('/') === node.subPath.join('/')
        ) {
          return prev;
        }
        return [...truncated, node];
      });
      setHistoryIndex((idx) => idx + 1);
      setSelectedId(null);
      setFilenameInput('');
    },
    [historyIndex]
  );

  const canGoBack = historyIndex > 0;
  const canGoForward = historyIndex < navHistory.length - 1;
  const canGoUp = currentNav.location === 'local_root' && currentNav.subPath.length > 0;

  const goBack = () => {
    if (!canGoBack) return;
    setHistoryIndex((i) => i - 1);
    setSelectedId(null);
    setFilenameInput('');
  };

  const goForward = () => {
    if (!canGoForward) return;
    setHistoryIndex((i) => i + 1);
    setSelectedId(null);
    setFilenameInput('');
  };

  const goUp = () => {
    if (!canGoUp) return;
    const nextSub = currentNav.subPath.slice(0, -1);
    navigateTo({
      location: 'local_root',
      subPath: nextSub,
      label:
        nextSub[nextSub.length - 1] ||
        localDirRoot?.name ||
        virtualRoot?.name ||
        'Local Computer',
    });
  };

  const handleSortToggle = (field: OpenSortField) => {
    if (sortBy === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir(field === 'modifiedAt' ? 'desc' : 'asc');
    }
  };

  // Pick a real local computer folder
  const handlePickLocalFolder = async () => {
    if (canUseBrowserDirectoryPicker()) {
      const res = await pickLocalDirectoryHandle();
      if (res.status === 'picked') {
        localDirCacheRef.current.clear();
        setVirtualRoot(null);
        setLocalDirRoot(res.handle);
        navigateTo({
          location: 'local_root',
          subPath: [],
          label: res.handle.name,
        });
        return;
      }
      if (res.status === 'canceled') return;
    }
    // Fallback for iframes / Firefox / Safari: native folder picker input
    folderInputRef.current?.click();
  };

  const handleFolderInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files || []);
    e.target.value = '';
    if (fileList.length === 0) return;
    const tree = buildTreeFromLocalFiles(fileList);
    setLocalDirRoot(null);
    setVirtualRoot(tree);
    navigateTo({
      location: 'local_root',
      subPath: [],
      label: tree.name,
    });
  };

  const handleMultiFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files || []);
    e.target.value = '';
    if (fileList.length === 0) return;
    const tree = buildTreeFromLocalFiles(fileList, 'Selected Files');
    setLocalDirRoot(null);
    setVirtualRoot(tree);
    navigateTo({
      location: 'local_root',
      subPath: [],
      label: 'Selected Files',
    });
  };

  // Load preview whenever selected entry changes
  useEffect(() => {
    if (!open || !showPreview) return;
    if (!selectedEntry) {
      setPreviewUrl(undefined);
      setPreview({
        loading: false,
        kind: 'empty',
        details: [
          { label: 'Location', value: LOCATION_LABELS[currentNav.location] },
          { label: 'Visible Items', value: `${visibleEntries.length}` },
        ],
      });
      return;
    }

    let cancelled = false;

    const loadPreview = async () => {
      const baseDetails: Array<{ label: string; value: string }> = [
        { label: 'Type', value: getFileTypeLabel(selectedEntry) },
        { label: 'Path', value: selectedEntry.path },
      ];
      if (selectedEntry.modifiedAt) {
        baseDetails.push({ label: 'Modified', value: formatShortDate(selectedEntry.modifiedAt) });
      }
      if (selectedEntry.sizeBytes !== undefined) {
        baseDetails.push({ label: 'Size', value: formatBytes(selectedEntry.sizeBytes) });
      }
      if (selectedEntry.entityCount !== undefined) {
        baseDetails.push({ label: 'Entities', value: `${selectedEntry.entityCount.toLocaleString()}` });
      }

      if (selectedEntry.kind === 'folder') {
        setPreviewUrl(undefined);
        let folderItemCount = selectedEntry.childCount;
        let cadCount = 0;
        if (selectedEntry.dirHandle) {
          try {
            let total = 0;
            for await (const child of selectedEntry.dirHandle.values()) {
              total += 1;
              if (child.kind === 'file') {
                const ext = getFileExtension(child.name);
                if (['dwg', 'cmd', 'dxf', 'dwt', 'dws', 'cadmaster', 'json', 'svg', 'pdf'].includes(ext)) {
                  cadCount += 1;
                }
              }
              if (total >= 250) break;
            }
            folderItemCount = total;
          } catch {
            // keep undefined
          }
        }
        if (cancelled) return;
        setPreview({
          loading: false,
          kind: 'folder',
          subtitle: selectedEntry.name,
          details: [
            ...baseDetails,
            {
              label: 'Items',
              value: folderItemCount !== undefined ? `${folderItemCount}${folderItemCount >= 250 ? '+' : ''}` : 'Open folder to inspect',
            },
            ...(cadCount > 0 ? [{ label: 'CAD Files', value: `${cadCount}` }] : []),
          ],
        });
        return;
      }

      setPreview({ loading: true, kind: 'empty', details: baseDetails });

      try {
        // 1. Open Tabs
        if (selectedEntry.source === 'open_tabs' && selectedEntry.tabId) {
          const tab = openTabs.find((t) => t.id === selectedEntry.tabId);
          const svg = tab?.doc ? buildPreviewSvgForDoc(tab.doc) : null;
          if (cancelled) return;
          if (svg) {
            const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
            setPreviewUrl(url);
            setPreview({
              loading: false,
              kind: 'svg_url',
              url,
              subtitle: tab?.isDirty ? 'Unsaved session changes' : 'Currently open in editor',
              details: [
                ...baseDetails,
                ...(tab?.doc ? [{ label: 'Layers', value: `${tab.doc.layers.length}` }] : []),
                ...(tab?.doc ? [{ label: 'Units', value: tab.doc.settings.units }] : []),
              ],
            });
          } else {
            setPreviewUrl(undefined);
            setPreview({
              loading: false,
              kind: 'empty',
              subtitle: tab?.entityCount === 0 ? 'Empty drawing canvas' : 'Open drawing tab',
              details: baseDetails,
            });
          }
          return;
        }

        // 2. Recent File
        if (selectedEntry.source === 'recent' && selectedEntry.recentFilename) {
          const doc = loadRecentFile(selectedEntry.recentFilename);
          const svg = doc ? buildPreviewSvgForDoc(doc) : null;
          if (cancelled) return;
          const extra = doc
            ? [
                { label: 'Layers', value: `${doc.layers.length}` },
                { label: 'Units', value: doc.settings.units },
                ...(doc.metadata.description ? [{ label: 'Notes', value: doc.metadata.description }] : []),
              ]
            : [];
          if (svg) {
            const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
            setPreviewUrl(url);
            setPreview({
              loading: false,
              kind: 'svg_url',
              url,
              subtitle: doc?.metadata.templateName || 'Recent drawing preview',
              details: [...baseDetails, ...extra],
            });
          } else {
            setPreviewUrl(undefined);
            setPreview({
              loading: false,
              kind: 'empty',
              subtitle: doc ? 'No geometry to preview' : 'Cached metadata only',
              details: [...baseDetails, ...extra],
            });
          }
          return;
        }

        // 3. IndexedDB Saved Workspace Document
        if (selectedEntry.source === 'indexeddb' && selectedEntry.idbKey) {
          const rec = await idbLoadDocument(selectedEntry.idbKey);
          if (cancelled) return;
          const svg = rec?.thumbnailSvg || (rec?.doc ? buildPreviewSvgForDoc(rec.doc) : null);
          const extra = rec?.doc
            ? [
                { label: 'Layers', value: `${rec.doc.layers.length}` },
                { label: 'Units', value: rec.doc.settings.units },
              ]
            : [];
          if (svg) {
            const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
            setPreviewUrl(url);
            setPreview({
              loading: false,
              kind: 'svg_url',
              url,
              subtitle: 'Saved workspace snapshot',
              details: [...baseDetails, ...extra],
            });
          } else {
            setPreviewUrl(undefined);
            setPreview({
              loading: false,
              kind: 'empty',
              subtitle: 'No geometry preview available',
              details: [...baseDetails, ...extra],
            });
          }
          return;
        }

        // 4. Built-in Template
        if (selectedEntry.source === 'templates' && selectedEntry.templateKey) {
          const tplMeta = STUDIO_OPEN_TEMPLATE_CATALOG.find((t) => t.key === selectedEntry.templateKey);
          const doc = buildTemplateDoc(selectedEntry.templateKey);
          const svg = buildPreviewSvgForDoc(doc);
          if (cancelled) return;
          const extra = [
            { label: 'Units', value: tplMeta?.units || doc.settings.units },
            { label: 'Entities', value: `${doc.entities.length}` },
            { label: 'Layers', value: `${doc.layers.length}` },
            ...(tplMeta?.description ? [{ label: 'Summary', value: tplMeta.description }] : []),
          ];
          if (svg) {
            const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
            setPreviewUrl(url);
            setPreview({
              loading: false,
              kind: 'svg_url',
              url,
              subtitle: tplMeta?.title,
              details: [...baseDetails, ...extra],
            });
          } else {
            setPreviewUrl(undefined);
            setPreview({
              loading: false,
              kind: 'empty',
              subtitle: tplMeta ? `${tplMeta.title} (blank starter)` : 'Blank template',
              details: [...baseDetails, ...extra],
            });
          }
          return;
        }

        // 5. Real Local File (via File object or BrowserFileSystemFileHandle)
        let file = selectedEntry.file;
        if (!file && selectedEntry.fileHandle) {
          file = await selectedEntry.fileHandle.getFile();
        }
        if (!file || cancelled) return;

        const ext = selectedEntry.extension.toLowerCase();

        // Image preview
        if (isImageExtension(ext)) {
          const url = URL.createObjectURL(file);
          setPreviewUrl(url);
          if (cancelled) return;
          setPreview({
            loading: false,
            kind: 'image_url',
            url,
            subtitle: 'Image preview',
            details: baseDetails,
          });
          return;
        }

        // SVG preview (sandboxed safely inside <img>)
        if (isSvgExtension(ext)) {
          const url = URL.createObjectURL(file);
          setPreviewUrl(url);
          if (cancelled) return;
          setPreview({
            loading: false,
            kind: 'image_url',
            url,
            subtitle: 'SVG vector preview',
            details: baseDetails,
          });
          return;
        }

        // PDF preview
        if (isPdfExtension(ext)) {
          const url = URL.createObjectURL(file);
          setPreviewUrl(url);
          if (cancelled) return;
          setPreview({
            loading: false,
            kind: 'pdf_url',
            url,
            subtitle: 'PDF sheet preview',
            details: baseDetails,
          });
          return;
        }

        // Binary AutoCAD .DWG inspection + live vector SVG preview (for files <= 8 MB)
        if (ext === 'dwg') {
          const headBuf = await file.slice(0, 64).arrayBuffer();
          const dwgVersion = detectDwgHeaderVersion(new Uint8Array(headBuf));
          if (cancelled) return;
          const cacheKey = `${file.name}|${file.size}|${file.lastModified}`;
          const cached = dwgPreviewCacheRef.current.get(cacheKey);
          if (cached) {
            const url = URL.createObjectURL(new Blob([cached.svg], { type: 'image/svg+xml' }));
            setPreviewUrl(url);
            setPreview({
              loading: false,
              kind: 'svg_url',
              url,
              dwgVersion: cached.version || dwgVersion,
              subtitle: cached.version || dwgVersion || 'AutoCAD .DWG preview',
              details: [
                ...baseDetails,
                ...(cached.version || dwgVersion
                  ? [{ label: 'Format', value: cached.version || dwgVersion || 'DWG' }]
                  : []),
                { label: 'Entities', value: `${cached.entities.toLocaleString()}` },
                { label: 'Layers', value: `${cached.layers}` },
                { label: 'Blocks', value: `${cached.blocks}` },
                { label: 'Layouts', value: `${cached.layouts}` },
              ],
            });
            return;
          }

          setPreviewUrl(undefined);
          setPreview({
            loading: false,
            kind: 'dwg_info',
            dwgVersion,
            subtitle:
              file.size <= 8 * 1024 * 1024
                ? `${dwgVersion || 'Binary CAD drawing'} · rendering preview…`
                : dwgVersion || 'Binary CAD drawing',
            details: [
              ...baseDetails,
              ...(dwgVersion ? [{ label: 'Format', value: dwgVersion }] : []),
            ],
          });

          if (file.size <= 8 * 1024 * 1024) {
            try {
              const fullBuf = await file.arrayBuffer();
              if (cancelled) return;
              const report = await importFromDwgAsync(fullBuf, file.name);
              if (cancelled) return;
              const dwgDoc = report.document;
              const svg = dwgDoc ? buildPreviewSvgForDoc(dwgDoc) : null;
              if (dwgDoc && svg) {
                dwgPreviewCacheRef.current.set(cacheKey, {
                  svg,
                  entities: dwgDoc.entities.length,
                  layers: dwgDoc.layers.length,
                  blocks: Object.keys(dwgDoc.blocks || {}).length,
                  layouts: dwgDoc.layouts.length,
                  version: report.dwgVersion || dwgVersion || undefined,
                });
                const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
                setPreviewUrl(url);
                setPreview({
                  loading: false,
                  kind: 'svg_url',
                  url,
                  dwgVersion: report.dwgVersion || dwgVersion,
                  subtitle: `${report.dwgVersion || dwgVersion || 'DWG'} (${dwgDoc.entities.length} objects)`,
                  details: [
                    ...baseDetails,
                    ...(report.dwgVersion || dwgVersion
                      ? [{ label: 'Format', value: report.dwgVersion || dwgVersion || 'DWG' }]
                      : []),
                    { label: 'Entities', value: `${dwgDoc.entities.length.toLocaleString()}` },
                    { label: 'Layers', value: `${dwgDoc.layers.length}` },
                    { label: 'Blocks', value: `${Object.keys(dwgDoc.blocks || {}).length}` },
                    { label: 'Layouts', value: `${dwgDoc.layouts.length}` },
                  ],
                });
                return;
              }
            } catch {
              // Keep graceful dwg_info fallback if worker decode fails.
            }
          }
          if (!cancelled) {
            setPreview((prev) =>
              prev.kind === 'dwg_info'
                ? { ...prev, subtitle: dwgVersion || 'Binary CAD drawing' }
                : prev
            );
          }
          return;
        }

        // CAD JSON / CMD / CADMASTER live vector preview
        if ((ext === 'cmd' || ext === 'cadmaster' || ext === 'json') && file.size <= 5 * 1024 * 1024) {
          const text = await file.text();
          if (cancelled) return;
          try {
            const parsed = JSON.parse(text) as unknown;
            if (isEditableCadJson(parsed)) {
              const svg = buildPreviewSvgForDoc(parsed);
              if (svg) {
                const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
                setPreviewUrl(url);
                setPreview({
                  loading: false,
                  kind: 'svg_url',
                  url,
                  subtitle: parsed.metadata?.templateName || 'CAD vector preview',
                  details: [
                    ...baseDetails,
                    { label: 'Entities', value: `${parsed.entities.length.toLocaleString()}` },
                    { label: 'Layers', value: `${parsed.layers?.length ?? 0}` },
                    { label: 'Units', value: parsed.settings?.units || 'mm' },
                  ],
                });
                return;
              }
            }
          } catch {
            // Fall through to text excerpt
          }
          setPreviewUrl(undefined);
          setPreview({
            loading: false,
            kind: 'text',
            textSnippet: text.slice(0, 1600),
            subtitle: 'Structured text preview',
            details: baseDetails,
          });
          return;
        }

        // DXF live vector preview (for reasonably sized files)
        if ((ext === 'dxf' || ext === 'dwt' || ext === 'dws') && file.size <= 2.5 * 1024 * 1024) {
          const text = await file.text();
          if (cancelled) return;
          try {
            const report = importFromDxf(text, file.name);
            const doc = report.document;
            const svg = doc ? buildPreviewSvgForDoc(doc) : null;
            if (doc && svg) {
              const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
              setPreviewUrl(url);
              setPreview({
                loading: false,
                kind: 'svg_url',
                url,
                subtitle: `DXF preview (${doc.entities.length} objects)`,
                details: [
                  ...baseDetails,
                  { label: 'Entities', value: `${doc.entities.length.toLocaleString()}` },
                  { label: 'Layers', value: `${doc.layers.length}` },
                ],
              });
              return;
            }
          } catch {
            // Fall through to text preview
          }
          setPreviewUrl(undefined);
          setPreview({
            loading: false,
            kind: 'text',
            textSnippet: text.slice(0, 1600),
            subtitle: 'DXF text header preview',
            details: baseDetails,
          });
          return;
        }

        // Generic text preview
        if (isTextPreviewExtension(ext)) {
          const slice = await file.slice(0, 1800).text();
          if (cancelled) return;
          setPreviewUrl(undefined);
          setPreview({
            loading: false,
            kind: 'text',
            textSnippet: slice,
            subtitle: 'Text preview',
            details: baseDetails,
          });
          return;
        }

        setPreviewUrl(undefined);
        setPreview({
          loading: false,
          kind: 'empty',
          subtitle: 'Preview not available for this file type',
          details: baseDetails,
        });
      } catch (err) {
        if (cancelled) return;
        setPreviewUrl(undefined);
        setPreview({
          loading: false,
          kind: 'error',
          errorMsg: err instanceof Error ? err.message : 'Unable to preview file.',
          details: baseDetails,
        });
      }
    };

    void loadPreview();
    return () => {
      cancelled = true;
    };
  }, [open, showPreview, selectedEntry, currentNav.location, visibleEntries.length, openTabs, setPreviewUrl]);

  // Open an entry (folder navigates, file loads into CAD MASTER)
  const activateEntry = useCallback(
    async (entry: OpenBrowserEntry) => {
      if (entry.kind === 'folder') {
        if (entry.dirHandle) {
          const nextSub = [...currentNav.subPath, entry.name];
          localDirCacheRef.current.set(nextSub.join('/'), entry.dirHandle);
          navigateTo({ location: 'local_root', subPath: nextSub, label: entry.name });
        } else if (entry.virtualFolderKey) {
          navigateTo({
            location: 'local_root',
            subPath: [...currentNav.subPath, entry.virtualFolderKey],
            label: entry.name,
          });
        }
        return;
      }

      setBusyMessage(`Opening ${entry.name}…`);
      try {
        if (entry.source === 'open_tabs' && entry.tabId) {
          onSwitchTab(entry.tabId);
          onClose();
          return;
        }
        if (entry.source === 'recent' && entry.recentFilename) {
          const loaded = loadRecentFile(entry.recentFilename);
          if (loaded) {
            onOpenDocument(loaded);
            onClose();
            return;
          }
        }
        if (entry.source === 'indexeddb' && entry.idbKey) {
          const rec = await idbLoadDocument(entry.idbKey);
          if (rec?.doc) {
            onOpenDocument(rec.doc);
            onClose();
            return;
          }
        }
        if (entry.source === 'templates' && entry.templateKey) {
          onLoadTemplate(entry.templateKey);
          onClose();
          return;
        }
        if (entry.file) {
          await onOpenFileObject(entry.file, null);
          onClose();
          return;
        }
        if (entry.fileHandle) {
          // Best-effort auto-load companion .shx / .ttf / .otf fonts from the active folder & Fonts/ subfolder
          const activeDir =
            currentNav.location === 'local_root'
              ? currentNav.subPath.length > 0
                ? localDirCacheRef.current.get(currentNav.subPath.join('/')) || localDirRoot
                : localDirRoot
              : null;
          if (activeDir) {
            void (async () => {
              const registerFromDir = async (dir: BrowserDirectoryHandle, allowSub = true) => {
                for await (const item of dir.values()) {
                  if (item.kind === 'file') {
                    const ext = getFileExtension(item.name);
                    if (ext === 'shx' || ext === 'ttf' || ext === 'otf' || ext === 'woff' || ext === 'woff2') {
                      try {
                        const f = await item.getFile();
                        if (f.size <= 12 * 1024 * 1024) {
                          await registerUploadedCadFont(f.name, await f.arrayBuffer());
                        }
                      } catch {
                        // Skip unreadable font files
                      }
                    }
                  } else if (allowSub && item.kind === 'directory' && /^fonts?$/i.test(item.name)) {
                    await registerFromDir(item, false);
                  }
                }
              };
              try {
                await registerFromDir(activeDir);
              } catch {
                // Ignore folder permission errors
              }
            })();
          }
          const file = await entry.fileHandle.getFile();
          const fmt = inferEditableDiskFormat(file.name);
          const target: FileSaveTarget | null = fmt
            ? {
                kind: 'handle',
                handle: entry.fileHandle,
                fileName: file.name,
                format: fmt,
              }
            : null;
          await onOpenFileObject(file, target);
          onClose();
        }
      } finally {
        setBusyMessage(null);
      }
    },
    [currentNav.location, currentNav.subPath, localDirRoot, navigateTo, onClose, onLoadTemplate, onOpenDocument, onOpenFileObject, onSwitchTab]
  );

  const handleConfirmOpen = () => {
    const resolved = resolveFilenameInput(filenameInput, visibleEntries, filterId);
    const target = selectedEntry || resolved;
    if (target) {
      void activateEntry(target);
      return;
    }
    // If no entry matches in current list, allow user to jump right into native OS picker
    onClose();
    onBrowseNativeOs();
  };

  // Drag-and-drop files directly into dialog
  const handleDropFiles = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    const dropped = Array.from(e.dataTransfer.files || []);
    if (dropped.length === 0) return;
    if (dropped.length === 1) {
      void onOpenFileObject(dropped[0], null);
      onClose();
      return;
    }
    const tree = buildTreeFromLocalFiles(dropped, 'Dropped Files');
    setLocalDirRoot(null);
    setVirtualRoot(tree);
    navigateTo({ location: 'local_root', subPath: [], label: 'Dropped Files' });
  };

  // Resizable splitter for the preview pane
  const handlePreviewSplitDown = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = previewWidth;
    const prevSelect = document.body.style.userSelect;
    document.body.style.userSelect = 'none';
    const onMove = (ev: PointerEvent) => {
      const next = Math.max(210, Math.min(460, startW - (ev.clientX - startX)));
      setPreviewWidth(next);
    };
    const onUp = () => {
      document.body.style.userSelect = prevSelect;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (pathInputMode) {
          setPathInputMode(false);
          return;
        }
        onClose();
        return;
      }
      if ((e.altKey && e.key.toLowerCase() === 'd') || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l')) {
        e.preventDefault();
        const currentLabel =
          currentNav.location === 'local_root'
            ? [localDirRoot?.name || virtualRoot?.name || 'Local Computer', ...currentNav.subPath].join('/')
            : LOCATION_LABELS[currentNav.location];
        setPathInputValue(currentLabel);
        setPathInputMode(true);
        requestAnimationFrame(() => pathInputRef.current?.select());
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if (e.key === 'Backspace' && !inInput && canGoUp) {
        e.preventDefault();
        goUp();
        return;
      }
      const arrowHit =
        e.key === 'ArrowDown' ||
        e.key === 'ArrowUp' ||
        (viewMode === 'grid' && !inInput && (e.key === 'ArrowRight' || e.key === 'ArrowLeft'));
      if (arrowHit && visibleEntries.length > 0 && tag !== 'SELECT' && !pathInputMode) {
        e.preventDefault();
        const idx = visibleEntries.findIndex((x) => x.id === selectedId);
        const forward = e.key === 'ArrowDown' || e.key === 'ArrowRight';
        const nextIdx = forward
          ? idx < 0
            ? 0
            : Math.min(visibleEntries.length - 1, idx + 1)
          : idx <= 0
            ? 0
            : idx - 1;
        const entry = visibleEntries[nextIdx];
        if (entry) {
          setSelectedId(entry.id);
          setFilenameInput(entry.name);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!open) return null;

  const breadcrumbs: Array<{ label: string; subPath: string[] }> = (() => {
    const base: Array<{ label: string; subPath: string[] }> = [
      {
        label:
          currentNav.location === 'local_root'
            ? localDirRoot?.name || virtualRoot?.name || 'Local Computer'
            : LOCATION_LABELS[currentNav.location],
        subPath: [],
      },
    ];
    if (currentNav.location === 'local_root') {
      currentNav.subPath.forEach((seg, idx) => {
        base.push({
          label: seg,
          subPath: currentNav.subPath.slice(0, idx + 1),
        });
      });
    }
    return base;
  })();

  const sidebarItems: Array<{
    id: OpenLocationId;
    label: string;
    count?: number;
    icon: React.ReactNode;
  }> = [
    {
      id: 'open_tabs',
      label: 'Open Drawings',
      count: openTabs.length,
      icon: <CmSheetIcon size={14} />,
    },
    {
      id: 'recent',
      label: 'Recent Files',
      count: recentFiles.length,
      icon: <CmClockIcon size={14} />,
    },
    {
      id: 'indexeddb',
      label: 'Saved Workspace',
      count: idbEntries.length,
      icon: <CmDatabaseIcon size={14} />,
    },
    {
      id: 'templates',
      label: 'Templates',
      count: STUDIO_OPEN_TEMPLATE_CATALOG.length,
      icon: <CmFolderIcon size={14} />,
    },
    {
      id: 'local_root',
      label: localDirRoot?.name || virtualRoot?.name || 'Local Computer',
      icon: <CmHardDriveIcon size={14} />,
    },
  ];

  const activeFilterObj = OPEN_FILE_FILTERS.find((f) => f.id === filterId) || OPEN_FILE_FILTERS[0];
  const sortChevron = (field: OpenSortField) =>
    sortBy === field ? (sortDir === 'asc' ? ' ▲' : ' ▼') : '';

  const isLocalEmpty =
    currentNav.location === 'local_root' && !localDirRoot && !virtualRoot && visibleEntries.length === 0;

  return (
    <div
      className="fixed inset-0 z-[230] flex items-center justify-center p-3 sm:p-5 bg-black/55 backdrop-blur-[2px] cad-anim-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragOver(false);
      }}
      onDrop={handleDropFiles}
    >
      {/* Hidden native folder / multi-file inputs */}
      <input
        ref={folderInputRef}
        type="file"
        multiple
        webkitdirectory=""
        onChange={handleFolderInputChange}
        className="hidden"
      />
      <input
        ref={multiFileInputRef}
        type="file"
        multiple
        accept={activeFilterObj.acceptAttr}
        onChange={handleMultiFileInputChange}
        className="hidden"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Open Drawing File Dialog"
        className={`relative w-full max-w-[1040px] h-[min(680px,88vh)] flex flex-col rounded-xl cm-surface-solid border ${
          isDragOver ? 'border-[var(--cm-cyan)] ring-2 ring-[var(--cm-cyan)]/50' : 'border-[var(--cm-border-strong)]'
        } text-[var(--cm-text)] shadow-[var(--cm-shadow)] overflow-hidden cad-anim-window`}
      >
        {/* Title Bar */}
        <div className="h-9 px-3 flex items-center justify-between gap-2 border-b border-[var(--cm-border)] bg-[var(--cm-surface-muted)] shrink-0 select-none">
          <div className="flex items-center gap-2 min-w-0">
            <CmOpenFileIcon size={15} className="text-[var(--cm-cyan)] shrink-0" />
            <h2 className="text-[12.5px] font-semibold tracking-tight truncate">Open</h2>
            <span className="text-[11px] text-[var(--cm-text-subtle)] truncate hidden sm:inline">
              — {LOCATION_LABELS[currentNav.location]}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {busyMessage && (
              <span className="text-[10.5px] text-[var(--cm-cyan)] font-medium animate-pulse">
                {busyMessage}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Open dialog"
              className="w-6 h-6 flex items-center justify-center rounded text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors"
            >
              <CmCloseIcon size={12} />
            </button>
          </div>
        </div>

        {/* Navigation / Address / Search Toolbar */}
        <div className="px-2.5 py-2 flex items-center gap-1.5 border-b border-[var(--cm-border)] bg-[var(--cm-surface-solid)] shrink-0">
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              disabled={!canGoBack}
              onClick={goBack}
              title="Back"
              aria-label="Navigate back"
              className="w-7 h-7 flex items-center justify-center rounded-md text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] disabled:opacity-35 disabled:hover:bg-transparent transition-colors"
            >
              <CmArrowLeftIcon size={14} />
            </button>
            <button
              type="button"
              disabled={!canGoForward}
              onClick={goForward}
              title="Forward"
              aria-label="Navigate forward"
              className="w-7 h-7 flex items-center justify-center rounded-md text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] disabled:opacity-35 disabled:hover:bg-transparent transition-colors"
            >
              <CmArrowRightIcon size={14} />
            </button>
            <button
              type="button"
              disabled={!canGoUp}
              onClick={goUp}
              title="Up one folder (Backspace)"
              aria-label="Navigate up"
              className="w-7 h-7 flex items-center justify-center rounded-md text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] disabled:opacity-35 disabled:hover:bg-transparent transition-colors"
            >
              <CmArrowUpIcon size={14} />
            </button>
            <button
              type="button"
              onClick={() => setRefreshTick((n) => n + 1)}
              title="Refresh"
              aria-label="Refresh directory"
              className="w-7 h-7 flex items-center justify-center rounded-md text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors"
            >
              <CmRefreshIcon size={13} />
            </button>
          </div>

          {/* Clickable Breadcrumb / Editable Address Bar (Alt+D) */}
          {pathInputMode ? (
            <form
              className="flex-1 min-w-0"
              onSubmit={(e) => {
                e.preventDefault();
                const raw = pathInputValue.trim();
                const low = raw.toLowerCase();
                if (/^(open|tabs|open drawings)/.test(low)) {
                  navigateTo({ location: 'open_tabs', subPath: [], label: LOCATION_LABELS.open_tabs });
                } else if (/^recent/.test(low)) {
                  navigateTo({ location: 'recent', subPath: [], label: LOCATION_LABELS.recent });
                } else if (/^(saved|workspace|indexeddb)/.test(low)) {
                  navigateTo({ location: 'indexeddb', subPath: [], label: LOCATION_LABELS.indexeddb });
                } else if (/^template/.test(low)) {
                  navigateTo({ location: 'templates', subPath: [], label: LOCATION_LABELS.templates });
                } else if (raw) {
                  const parts = raw
                    .replace(/\\/g, '/')
                    .split('/')
                    .map((s) => s.trim())
                    .filter(Boolean);
                  const rootName = (localDirRoot?.name || virtualRoot?.name || '').toLowerCase();
                  const subParts =
                    parts.length > 0 && rootName && parts[0].toLowerCase() === rootName
                      ? parts.slice(1)
                      : parts;
                  navigateTo({
                    location: 'local_root',
                    subPath: subParts,
                    label: subParts[subParts.length - 1] || localDirRoot?.name || virtualRoot?.name || 'Local Computer',
                  });
                }
                setPathInputMode(false);
              }}
            >
              <input
                ref={pathInputRef}
                type="text"
                value={pathInputValue}
                onChange={(e) => setPathInputValue(e.target.value)}
                onBlur={() => setPathInputMode(false)}
                placeholder="Type folder path or Recent / Templates / Open Drawings…"
                aria-label="Edit directory path"
                className="w-full h-7 px-2 rounded-md border border-[var(--cm-accent)] bg-[var(--cm-surface-solid)] text-[11.5px] font-mono-cad text-[var(--cm-text)] focus:outline-none"
              />
            </form>
          ) : (
            <div
              aria-label="Current directory path"
              title="Click empty area or press Alt+D to type a path"
              onClick={(e) => {
                if (e.target === e.currentTarget) {
                  setPathInputValue(breadcrumbs.map((b) => b.label).join('/'));
                  setPathInputMode(true);
                  requestAnimationFrame(() => pathInputRef.current?.select());
                }
              }}
              className="flex-1 min-w-0 h-7 px-2 rounded-md border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] flex items-center gap-1 overflow-x-auto no-scrollbar text-[11.5px] cursor-text"
            >
              <CmFolderIcon size={12} className="text-[var(--cm-cyan)] shrink-0 pointer-events-none" />
              <span className="text-[var(--cm-text-subtle)] shrink-0 pointer-events-none">CAD MASTER</span>
              {breadcrumbs.map((crumb, idx) => (
                <React.Fragment key={`${crumb.label}_${idx}`}>
                  <span className="text-[var(--cm-text-subtle)] shrink-0 pointer-events-none">›</span>
                  <button
                    type="button"
                    onClick={() =>
                      navigateTo({
                        location: currentNav.location,
                        subPath: crumb.subPath,
                        label: crumb.label,
                      })
                    }
                    className={`px-1 rounded whitespace-nowrap transition-colors ${
                      idx === breadcrumbs.length - 1
                        ? 'text-[var(--cm-text)] font-semibold'
                        : 'text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
                    }`}
                  >
                    {crumb.label}
                  </button>
                </React.Fragment>
              ))}
            </div>
          )}

          {/* Search box */}
          <div className="relative w-44 sm:w-52 shrink-0 hidden md:flex items-center">
            <CmSearchIcon
              size={12}
              className="absolute left-2 text-[var(--cm-text-subtle)] pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${LOCATION_LABELS[currentNav.location]}`}
              aria-label="Search current directory"
              className="w-full h-7 pl-7 pr-6 rounded-md border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] text-[11.5px] text-[var(--cm-text)] placeholder:text-[var(--cm-text-subtle)] focus:outline-none focus:border-[var(--cm-accent)]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-1.5 text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)]"
              >
                <CmCloseIcon size={10} />
              </button>
            )}
          </div>

          {/* View Mode & Preview toggles */}
          <div className="flex items-center gap-0.5 pl-1 border-l border-[var(--cm-border)] shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('details')}
              title="Details view"
              aria-pressed={viewMode === 'details'}
              className={`w-7 h-7 flex items-center justify-center rounded-md transition-colors ${
                viewMode === 'details'
                  ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-cyan)]'
                  : 'text-[var(--cm-text-muted)] hover:bg-[var(--cm-surface-hover)]'
              }`}
            >
              <CmListViewIcon size={14} />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              title="Icons view"
              aria-pressed={viewMode === 'grid'}
              className={`w-7 h-7 flex items-center justify-center rounded-md transition-colors ${
                viewMode === 'grid'
                  ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-cyan)]'
                  : 'text-[var(--cm-text-muted)] hover:bg-[var(--cm-surface-hover)]'
              }`}
            >
              <CmGridViewIcon size={13} />
            </button>
            <button
              type="button"
              onClick={() => setShowPreview((v) => !v)}
              title={showPreview ? 'Hide preview pane' : 'Show preview pane'}
              aria-pressed={showPreview}
              className={`w-7 h-7 hidden sm:flex items-center justify-center rounded-md transition-colors ${
                showPreview
                  ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-cyan)]'
                  : 'text-[var(--cm-text-muted)] hover:bg-[var(--cm-surface-hover)]'
              }`}
            >
              <CmPreviewIcon size={14} />
            </button>
            <button
              type="button"
              onClick={() => {
                const label =
                  currentNav.location === 'local_root'
                    ? currentNav.subPath[currentNav.subPath.length - 1] ||
                      localDirRoot?.name ||
                      virtualRoot?.name ||
                      'Local Folder'
                    : LOCATION_LABELS[currentNav.location];
                setFavorites((prev) =>
                  toggleOpenDialogFavorite(prev, currentNav.location, currentNav.subPath, label)
                );
              }}
              title={
                favorites.some((f) => f.id === makeFavoriteId(currentNav.location, currentNav.subPath))
                  ? 'Remove from Favorites'
                  : 'Pin current location to Favorites'
              }
              className={`w-7 h-7 flex items-center justify-center rounded-md text-[13px] transition-colors ${
                favorites.some((f) => f.id === makeFavoriteId(currentNav.location, currentNav.subPath))
                  ? 'bg-[var(--cm-accent-soft)] text-amber-400'
                  : 'text-[var(--cm-text-muted)] hover:bg-[var(--cm-surface-hover)]'
              }`}
            >
              {favorites.some((f) => f.id === makeFavoriteId(currentNav.location, currentNav.subPath))
                ? '★'
                : '☆'}
            </button>
          </div>
        </div>

        {/* Main 3-Pane Body */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* Left Quick-Access Places Sidebar */}
          <aside
            aria-label="File Locations"
            className="w-44 sm:w-48 shrink-0 border-r border-[var(--cm-border)] bg-[var(--cm-surface-muted)] p-2 flex flex-col gap-1 overflow-y-auto cad-scroll"
          >
            <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--cm-text-subtle)]">
              Places
            </div>
            {sidebarItems.map((item) => {
              const active = currentNav.location === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    navigateTo({
                      location: item.id,
                      subPath: [],
                      label: item.label,
                    })
                  }
                  className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md text-[11.5px] transition-colors ${
                    active
                      ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-text)] font-semibold border border-[var(--cm-accent)]/40'
                      : 'text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span className={active ? 'text-[var(--cm-cyan)]' : 'text-[var(--cm-text-subtle)]'}>
                      {item.icon}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.count !== undefined && (
                    <span className="font-mono-cad text-[10px] tabular-nums text-[var(--cm-text-subtle)] shrink-0">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}

            {favorites.length > 0 && (
              <>
                <div className="h-px bg-[var(--cm-border)] my-1.5" />
                <div className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--cm-text-subtle)]">
                  Favorites
                </div>
                {favorites.map((fav) => (
                  <div
                    key={fav.id}
                    className="group flex items-center gap-1 px-1.5 py-1 rounded-md hover:bg-[var(--cm-surface-hover)]"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        navigateTo({
                          location: fav.location,
                          subPath: fav.subPath,
                          label: fav.label,
                        })
                      }
                      className="flex-1 min-w-0 flex items-center gap-1.5 text-left text-[11px] text-[var(--cm-text-muted)] group-hover:text-[var(--cm-text)]"
                    >
                      <span className="text-amber-400 text-[10px] shrink-0">★</span>
                      <span className="truncate">{fav.label}</span>
                    </button>
                    <button
                      type="button"
                      title="Unpin favorite"
                      onClick={() => setFavorites((prev) => prev.filter((x) => x.id !== fav.id))}
                      className="opacity-0 group-hover:opacity-100 text-[10px] text-[var(--cm-text-subtle)] hover:text-[var(--cm-danger)] px-1"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </>
            )}

            <div className="h-px bg-[var(--cm-border)] my-1.5" />
            <div className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--cm-text-subtle)]">
              Computer
            </div>
            <button
              type="button"
              onClick={() => void handlePickLocalFolder()}
              className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-[11px] text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors"
            >
              <CmFolderIcon size={13} className="text-[var(--cm-cyan)] shrink-0" />
              <span className="truncate">Open Folder…</span>
            </button>
            <button
              type="button"
              onClick={() => multiFileInputRef.current?.click()}
              className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-[11px] text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors"
            >
              <CmOpenFileIcon size={13} className="text-[var(--cm-cyan)] shrink-0" />
              <span className="truncate">Select Files…</span>
            </button>
            <div className="mt-auto pt-2 px-2 text-[10px] leading-snug text-[var(--cm-text-subtle)]">
              Tip: Drop any CAD file or folder directly onto this window.
            </div>
          </aside>

          {/* Center File Browser List / Grid */}
          <div className="flex-1 min-w-0 flex flex-col overflow-hidden bg-[var(--cm-surface-solid)]">
            {localDirLoading ? (
              <div className="flex-1 flex items-center justify-center text-[12px] text-[var(--cm-text-muted)]">
                Reading folder contents…
              </div>
            ) : isLocalEmpty ? (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-3">
                <CmHardDriveIcon size={36} className="text-[var(--cm-cyan)]/75" />
                <div className="space-y-1 max-w-sm">
                  <div className="text-[13px] font-semibold text-[var(--cm-text)]">
                    Browse Local Computer Folder
                  </div>
                  <p className="text-[11.5px] text-[var(--cm-text-muted)]">
                    Select a folder on your computer to navigate subdirectories, filter CAD formats, and preview drawings before opening.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handlePickLocalFolder()}
                    className="h-8 px-3.5 rounded-md bg-[var(--cm-accent)] hover:bg-[var(--cm-accent-hover)] text-[var(--cm-accent-fg)] text-[11.5px] font-semibold transition-colors flex items-center gap-1.5"
                  >
                    <CmFolderIcon size={13} />
                    <span>Open Folder…</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onBrowseNativeOs();
                    }}
                    className="h-8 px-3.5 rounded-md border border-[var(--cm-border-strong)] bg-[var(--cm-surface-muted)] hover:bg-[var(--cm-surface-hover)] text-[11.5px] font-medium text-[var(--cm-text)] transition-colors"
                  >
                    Browse OS Picker…
                  </button>
                </div>
              </div>
            ) : visibleEntries.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-2">
                <CmFolderIcon size={28} className="text-[var(--cm-text-subtle)]" />
                <div className="text-[12px] font-medium text-[var(--cm-text-muted)]">
                  No matching items in {LOCATION_LABELS[currentNav.location]}
                </div>
                <p className="text-[11px] text-[var(--cm-text-subtle)]">
                  Try changing the &ldquo;Files of type&rdquo; filter to All Files (*.*) or clearing your search.
                </p>
              </div>
            ) : viewMode === 'details' ? (
              <div className="flex-1 overflow-auto cad-scroll">
                <table className="w-full text-left border-collapse text-[11.5px]">
                  <thead className="sticky top-0 z-10 bg-[var(--cm-surface-muted)] border-b border-[var(--cm-border)] select-none">
                    <tr className="text-[10.5px] font-semibold text-[var(--cm-text-muted)]">
                      <th className="py-1.5 px-2.5">
                        <button
                          type="button"
                          onClick={() => handleSortToggle('name')}
                          className="hover:text-[var(--cm-text)]"
                        >
                          Name{sortChevron('name')}
                        </button>
                      </th>
                      <th className="py-1.5 px-2 hidden lg:table-cell w-40">
                        <button
                          type="button"
                          onClick={() => handleSortToggle('modifiedAt')}
                          className="hover:text-[var(--cm-text)]"
                        >
                          Date modified{sortChevron('modifiedAt')}
                        </button>
                      </th>
                      <th className="py-1.5 px-2 hidden sm:table-cell w-36">
                        <button
                          type="button"
                          onClick={() => handleSortToggle('type')}
                          className="hover:text-[var(--cm-text)]"
                        >
                          Type{sortChevron('type')}
                        </button>
                      </th>
                      <th className="py-1.5 px-2.5 text-right w-24">
                        <button
                          type="button"
                          onClick={() => handleSortToggle('sizeBytes')}
                          className="hover:text-[var(--cm-text)]"
                        >
                          Size{sortChevron('sizeBytes')}
                        </button>
                      </th>
                      <th className="w-7" />
                    </tr>
                  </thead>
                  <tbody>
                    {visibleEntries.map((entry) => {
                      const isSel = entry.id === selectedId;
                      return (
                        <tr
                          key={entry.id}
                          onClick={() => {
                            setSelectedId(entry.id);
                            setFilenameInput(entry.name);
                          }}
                          onDoubleClick={() => void activateEntry(entry)}
                          aria-selected={isSel}
                          className={`group cursor-pointer select-none border-b border-[var(--cm-border)]/40 transition-colors ${
                            isSel
                              ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-text)]'
                              : 'hover:bg-[var(--cm-surface-hover)]/80 text-[var(--cm-text)]'
                          }`}
                        >
                          <td className="py-1.5 px-2.5">
                            <div className="flex items-center gap-2 min-w-0">
                              {entry.kind === 'folder' ? (
                                <CmFolderIcon size={16} className="text-amber-400 shrink-0" />
                              ) : (
                                resolveFileIcon(entry.name, 16)
                              )}
                              <span className="truncate font-medium">
                                {entry.name}
                                {entry.isDirty ? ' *' : ''}
                              </span>
                            </div>
                          </td>
                          <td className="py-1.5 px-2 hidden lg:table-cell text-[10.5px] text-[var(--cm-text-subtle)] whitespace-nowrap font-mono-cad tabular-nums">
                            {formatShortDate(entry.modifiedAt)}
                          </td>
                          <td className="py-1.5 px-2 hidden sm:table-cell text-[10.5px] text-[var(--cm-text-muted)] truncate">
                            {getFileTypeLabel(entry)}
                          </td>
                          <td className="py-1.5 px-2.5 text-right text-[10.5px] text-[var(--cm-text-subtle)] font-mono-cad tabular-nums whitespace-nowrap">
                            {entry.kind === 'folder'
                              ? '—'
                              : entry.sizeBytes !== undefined
                                ? formatBytes(entry.sizeBytes)
                                : entry.entityCount !== undefined
                                  ? `${entry.entityCount} obj`
                                  : '—'}
                          </td>
                          <td className="py-1 px-1 text-center">
                            {entry.source === 'recent' && entry.recentFilename && onDeleteRecent && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDeleteRecent(entry.recentFilename!);
                                }}
                                title="Remove from Recent Files"
                                aria-label={`Remove ${entry.name} from recent files`}
                                className="w-5 h-5 inline-flex items-center justify-center rounded opacity-0 group-hover:opacity-100 text-[var(--cm-text-subtle)] hover:text-rose-400 hover:bg-rose-500/15 transition-all"
                              >
                                <CmTrashIcon size={11} />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="flex-1 overflow-auto cad-scroll p-2.5">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                  {visibleEntries.map((entry) => {
                    const isSel = entry.id === selectedId;
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(entry.id);
                          setFilenameInput(entry.name);
                        }}
                        onDoubleClick={() => void activateEntry(entry)}
                        className={`p-2.5 rounded-lg border flex flex-col items-center text-center gap-1.5 transition-colors ${
                          isSel
                            ? 'bg-[var(--cm-accent-soft)] border-[var(--cm-cyan)]'
                            : 'bg-[var(--cm-surface-muted)]/35 border-[var(--cm-border)] hover:bg-[var(--cm-surface-hover)] hover:border-[var(--cm-border-strong)]'
                        }`}
                      >
                        <div className="h-10 flex items-center justify-center">
                          {entry.kind === 'folder' ? (
                            <CmFolderIcon size={30} className="text-amber-400" />
                          ) : (
                            resolveFileIcon(entry.name, 30)
                          )}
                        </div>
                        <span className="text-[11px] font-medium text-[var(--cm-text)] truncate w-full">
                          {entry.name}
                          {entry.isDirty ? ' *' : ''}
                        </span>
                        <span className="text-[9.5px] text-[var(--cm-text-subtle)] truncate w-full font-mono-cad">
                          {entry.kind === 'folder'
                            ? 'Folder'
                            : entry.sizeBytes !== undefined
                              ? formatBytes(entry.sizeBytes)
                              : entry.entityCount !== undefined
                                ? `${entry.entityCount} obj`
                                : entry.extension.toUpperCase() || 'FILE'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Draggable Splitter + Right Preview Pane */}
          {showPreview && (
            <>
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize preview pane"
                onPointerDown={handlePreviewSplitDown}
                className="hidden sm:flex w-[5px] -mx-[2px] shrink-0 cursor-col-resize items-center justify-center group z-20 touch-none"
              >
                <div className="w-[2px] h-full bg-transparent group-hover:bg-[var(--cm-accent)] transition-colors" />
              </div>
              <aside
                aria-label="File Preview"
                style={{ width: previewWidth }}
                className="hidden sm:flex shrink-0 flex-col border-l border-[var(--cm-border)] bg-[var(--cm-surface-muted)] overflow-hidden"
              >
                <div className="h-7 px-3 flex items-center justify-between gap-2 border-b border-[var(--cm-border)] shrink-0">
                  <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--cm-text-subtle)]">
                    Preview
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPreviewLightBg((v) => !v)}
                      title="Toggle preview background"
                      className="h-4 px-1.5 rounded text-[9.5px] font-medium border border-[var(--cm-border)] bg-[var(--cm-surface-solid)] text-[var(--cm-text-muted)] hover:text-[var(--cm-text)]"
                    >
                      {previewLightBg ? 'Light' : 'Dark'}
                    </button>
                    {selectedEntry && (
                      <span className="font-mono-cad text-[10px] uppercase text-[var(--cm-cyan)]">
                        {selectedEntry.kind === 'folder' ? 'DIR' : selectedEntry.extension || 'FILE'}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto cad-scroll p-3 space-y-3">
                  {/* Visual Preview Stage */}
                  <div
                    className={`aspect-[4/3] w-full rounded-lg border border-[var(--cm-border)] overflow-hidden flex items-center justify-center relative transition-colors ${
                      previewLightBg ? 'bg-slate-100' : 'bg-[#071120]'
                    }`}
                  >
                    {preview.loading ? (
                      <span className="text-[11px] text-[var(--cm-text-subtle)] animate-pulse">
                        Generating preview…
                      </span>
                    ) : preview.kind === 'svg_url' && preview.url ? (
                      <img
                        src={preview.url}
                        alt={selectedEntry?.name || 'Drawing preview'}
                        className="w-full h-full object-contain p-1.5"
                      />
                    ) : preview.kind === 'image_url' && preview.url ? (
                      <img
                        src={preview.url}
                        alt={selectedEntry?.name || 'Image preview'}
                        onLoad={(e) => {
                          const img = e.currentTarget;
                          if (img.naturalWidth && img.naturalHeight) {
                            setPreview((prev) => ({
                              ...prev,
                              imageDims: `${img.naturalWidth} × ${img.naturalHeight} px`,
                            }));
                          }
                        }}
                        className="w-full h-full object-contain p-1.5"
                      />
                    ) : preview.kind === 'pdf_url' && preview.url ? (
                      <iframe
                        src={preview.url}
                        title={`PDF preview: ${selectedEntry?.name || 'sheet'}`}
                        className="w-full h-full bg-white"
                      />
                    ) : preview.kind === 'text' && preview.textSnippet !== undefined ? (
                      <pre className="w-full h-full p-2 text-[9.5px] leading-snug font-mono-cad text-slate-300 overflow-auto whitespace-pre-wrap break-words">
                        {preview.textSnippet}
                      </pre>
                    ) : preview.kind === 'dwg_info' && selectedEntry ? (
                      <div className="flex flex-col items-center gap-2 p-3 text-center">
                        {resolveFileIcon(selectedEntry.name, 46)}
                        <div className="text-[11px] font-semibold text-slate-200">
                          {preview.dwgVersion || 'Binary AutoCAD .DWG'}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Full geometry renders after opening
                        </div>
                      </div>
                    ) : preview.kind === 'folder' && selectedEntry ? (
                      <div className="flex flex-col items-center gap-2 text-center">
                        <CmFolderIcon size={44} className="text-amber-400" />
                        <span className="text-[11px] text-slate-300 font-medium truncate max-w-[180px]">
                          {selectedEntry.name}
                        </span>
                      </div>
                    ) : preview.kind === 'error' ? (
                      <span className="text-[11px] text-rose-400 px-3 text-center">
                        {preview.errorMsg}
                      </span>
                    ) : (
                      <div className="flex flex-col items-center gap-1.5 text-center px-3">
                        {selectedEntry ? (
                          resolveFileIcon(selectedEntry.name, 36)
                        ) : (
                          <CmPreviewIcon size={28} className="text-slate-600" />
                        )}
                        <span className="text-[10.5px] text-slate-400">
                          {preview.subtitle || 'Select a file to preview'}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Title & Subtitle */}
                  {selectedEntry && (
                    <div className="space-y-0.5">
                      <div className="text-[12px] font-semibold text-[var(--cm-text)] break-words">
                        {selectedEntry.name}
                      </div>
                      {(preview.subtitle || preview.imageDims) && (
                        <div className="text-[10.5px] text-[var(--cm-cyan)]">
                          {[preview.subtitle, preview.imageDims].filter(Boolean).join(' · ')}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Metadata Table */}
                  {preview.details.length > 0 && (
                    <dl className="space-y-1.5 pt-2 border-t border-[var(--cm-border)] text-[10.5px]">
                      {preview.details.map((row) => (
                        <div key={row.label} className="grid grid-cols-[68px_1fr] gap-2">
                          <dt className="text-[var(--cm-text-subtle)]">{row.label}</dt>
                          <dd className="text-[var(--cm-text)] break-words font-mono-cad">
                            {row.value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>
              </aside>
            </>
          )}
        </div>

        {/* Bottom Native Action Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleConfirmOpen();
          }}
          className="px-3 py-2.5 border-t border-[var(--cm-border)] bg-[var(--cm-surface-muted)] flex flex-col gap-2 shrink-0"
        >
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_240px] gap-2">
            <label className="flex items-center gap-2 min-w-0">
              <span className="text-[11px] font-medium text-[var(--cm-text-muted)] w-16 shrink-0">
                File name:
              </span>
              <input
                ref={filenameInputRef}
                type="text"
                value={filenameInput}
                onChange={(e) => {
                  const v = e.target.value;
                  setFilenameInput(v);
                  const matched = resolveFilenameInput(v, visibleEntries, filterId);
                  if (matched) setSelectedId(matched.id);
                }}
                placeholder="Type or select a filename…"
                className="flex-1 min-w-0 h-7 px-2 rounded-md border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] text-[11.5px] font-mono-cad text-[var(--cm-text)] placeholder:text-[var(--cm-text-subtle)] focus:outline-none focus:border-[var(--cm-accent)]"
              />
            </label>

            <label className="flex items-center gap-2 min-w-0">
              <span className="text-[11px] font-medium text-[var(--cm-text-muted)] shrink-0 sm:hidden">
                Type:
              </span>
              <select
                aria-label="Files of type"
                value={filterId}
                onChange={(e) => setFilterId(e.target.value as OpenFileFilterId)}
                className="w-full h-7 px-2 rounded-md border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] text-[11px] text-[var(--cm-text)] focus:outline-none focus:border-[var(--cm-accent)]"
              >
                {OPEN_FILE_FILTERS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handlePickLocalFolder()}
                className="h-7 px-2.5 rounded-md border border-[var(--cm-border)] bg-[var(--cm-surface-solid)] hover:bg-[var(--cm-surface-hover)] text-[11px] text-[var(--cm-text)] flex items-center gap-1.5 transition-colors"
              >
                <CmFolderIcon size={12} className="text-[var(--cm-cyan)]" />
                <span>Open Folder…</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onBrowseNativeOs();
                }}
                className="h-7 px-2.5 rounded-md border border-[var(--cm-border)] bg-[var(--cm-surface-solid)] hover:bg-[var(--cm-surface-hover)] text-[11px] text-[var(--cm-text)] transition-colors"
              >
                Browse OS…
              </button>
              <span className="hidden md:inline text-[10.5px] font-mono-cad text-[var(--cm-text-subtle)] pl-1.5">
                {visibleEntries.length} item{visibleEntries.length === 1 ? '' : 's'}
                {selectedEntry?.sizeBytes !== undefined ? ` · ${formatBytes(selectedEntry.sizeBytes)}` : ''}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-7 px-3.5 rounded-md border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] hover:bg-[var(--cm-surface-hover)] text-[11.5px] font-medium text-[var(--cm-text)] transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-7 px-4 rounded-md bg-[var(--cm-accent)] hover:bg-[var(--cm-accent-hover)] text-[var(--cm-accent-fg)] text-[11.5px] font-semibold transition-colors"
              >
                {selectedEntry?.kind === 'folder' ? 'Open Folder' : 'Open'}
              </button>
            </div>
          </div>
        </form>

        {/* Drag-over Drop Overlay */}
        {isDragOver && (
          <div className="pointer-events-none absolute inset-0 z-50 bg-[var(--cm-accent)]/15 backdrop-blur-[1px] border-2 border-dashed border-[var(--cm-cyan)] flex flex-col items-center justify-center gap-2">
            <CmOpenFileIcon size={34} className="text-[var(--cm-cyan)]" />
            <span className="text-[13px] font-semibold text-[var(--cm-text)]">
              Drop file to open, or multiple files to browse
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
