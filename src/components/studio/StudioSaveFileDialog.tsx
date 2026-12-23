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
  CmPlusIcon,
  CmPreviewIcon,
  CmRefreshIcon,
  CmSaveIcon,
  CmSearchIcon,
} from './StudioIcons';
import { resolveFileIcon } from './StudioFileIcons';
import {
  SAVE_FILE_FORMAT_OPTIONS,
  applyFormatExtension,
  buildPreviewSvgForDoc,
  canUseBrowserDirectoryPicker,
  formatBytes,
  formatShortDate,
  getFileExtension,
  getFileTypeLabel,
  getSaveFormatOption,
  inferInitialSaveFormat,
  pickWritableLocalDirectoryHandle,
  sanitizeSaveStem,
  type BrowserWritableDirectoryHandle,
  type OpenBrowserEntry,
  type OpenSortDir,
  type OpenSortField,
  type SaveDialogDiskExt,
  type SaveDialogFormatId,
} from '../../engine/openFileBrowser';
import type { RecentFileEntry } from '../../engine/storage';
import { idbListDocuments } from '../../engine/indexedDbStorage';
import type { DrawingDocument } from '../../engine/types';

export type SaveLocationId = 'indexeddb' | 'recent' | 'local_folder';

export interface SaveDialogNavNode {
  location: SaveLocationId;
  subPath: string[];
  label: string;
}

export interface SaveDialogResultRequest {
  destination: SaveLocationId;
  filename: string;
  stem: string;
  formatId: SaveDialogFormatId;
  ext: SaveDialogDiskExt;
  dirHandle?: BrowserWritableDirectoryHandle;
  thumbnailSvg?: string | null;
}

interface StudioSaveFileDialogProps {
  open: boolean;
  mode: 'save' | 'save_as';
  doc: DrawingDocument;
  recentFiles: RecentFileEntry[];
  lastSaveFormat?: string;
  linkedFileLabel?: string | null;
  onClose: () => void;
  onConfirmSave: (req: SaveDialogResultRequest) => Promise<{ ok: boolean; error?: string }>;
  onSaveViaNativeOs: (formatId: SaveDialogFormatId, stem: string) => void;
}

const LOCATION_LABELS: Record<SaveLocationId, string> = {
  indexeddb: 'Saved Workspace',
  recent: 'Recent Files',
  local_folder: 'Local Computer',
};

export const StudioSaveFileDialog: React.FC<StudioSaveFileDialogProps> = ({
  open,
  mode,
  doc,
  recentFiles,
  lastSaveFormat,
  linkedFileLabel,
  onClose,
  onConfirmSave,
  onSaveViaNativeOs,
}) => {
  const [formatId, setFormatId] = useState<SaveDialogFormatId>(() =>
    inferInitialSaveFormat(doc.metadata.filename, lastSaveFormat)
  );
  const [filenameInput, setFilenameInput] = useState<string>(() =>
    applyFormatExtension(
      doc.metadata.filename || 'Drawing1.dwg',
      getSaveFormatOption(inferInitialSaveFormat(doc.metadata.filename, lastSaveFormat)).ext
    )
  );

  const [navHistory, setNavHistory] = useState<SaveDialogNavNode[]>([
    { location: 'indexeddb', subPath: [], label: 'Saved Workspace' },
  ]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const currentNav = navHistory[historyIndex] || {
    location: 'indexeddb' as SaveLocationId,
    subPath: [],
    label: 'Saved Workspace',
  };

  const [searchQuery, setSearchQuery] = useState('');
  const [showAllFiles, setShowAllFiles] = useState(false);
  const [viewMode, setViewMode] = useState<'details' | 'grid'>('details');
  const [sortBy, setSortBy] = useState<OpenSortField>('name');
  const [sortDir, setSortDir] = useState<OpenSortDir>('asc');
  const [showPreview, setShowPreview] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmOverwriteName, setConfirmOverwriteName] = useState<string | null>(null);

  // New folder inline prompt (works inside writable OS directory handles)
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('New Folder');

  // Saved Workspace (IndexedDB)
  const [idbEntries, setIdbEntries] = useState<OpenBrowserEntry[]>([]);

  // Writable Local Folder handle
  const [localDirRoot, setLocalDirRoot] = useState<BrowserWritableDirectoryHandle | null>(null);
  const localDirCacheRef = useRef<Map<string, BrowserWritableDirectoryHandle>>(new Map());
  const [localDirEntries, setLocalDirEntries] = useState<OpenBrowserEntry[]>([]);
  const [localDirLoading, setLocalDirLoading] = useState(false);

  // Preview SVG object URL for current drawing
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const cachedSvgRef = useRef<string | null>(null);
  const filenameInputRef = useRef<HTMLInputElement | null>(null);

  const activeFormat = getSaveFormatOption(formatId);
  const supportsDirectoryPicker = canUseBrowserDirectoryPicker();

  // Initialize dialog fields when opened
  useEffect(() => {
    if (!open) return;
    const initFmt = inferInitialSaveFormat(doc.metadata.filename, lastSaveFormat);
    const fmtObj = getSaveFormatOption(initFmt);
    setFormatId(initFmt);
    setFilenameInput(applyFormatExtension(doc.metadata.filename || 'Drawing1.dwg', fmtObj.ext));
    setSearchQuery('');
    setSelectedId(null);
    setErrorMsg(null);
    setConfirmOverwriteName(null);
    setCreatingFolder(false);
    setSaving(false);

    // Build live vector preview once on open
    const svg = buildPreviewSvgForDoc(doc);
    cachedSvgRef.current = svg;
    if (svg) {
      const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
      setPreviewUrl(url);
    } else {
      setPreviewUrl(null);
    }

    window.setTimeout(() => {
      filenameInputRef.current?.focus();
      filenameInputRef.current?.select();
    }, 60);

    return () => {
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
    };
    // Intentionally reset only when dialog transitions to open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Refresh IndexedDB list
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
        }))
      );
    });
    return () => {
      alive = false;
    };
  }, [open, refreshTick]);

  // Read live OS writable folder contents
  const getCurrentWritableDir = useCallback((): BrowserWritableDirectoryHandle | null => {
    if (!localDirRoot) return null;
    if (currentNav.subPath.length === 0) return localDirRoot;
    return localDirCacheRef.current.get(currentNav.subPath.join('/')) || localDirRoot;
  }, [localDirRoot, currentNav.subPath]);

  useEffect(() => {
    if (!open || currentNav.location !== 'local_folder' || !localDirRoot) return;
    let cancelled = false;
    const readDir = async () => {
      setLocalDirLoading(true);
      try {
        const dir = getCurrentWritableDir();
        if (!dir) return;
        const collected: OpenBrowserEntry[] = [];
        for await (const handle of dir.values()) {
          const subKey = [...currentNav.subPath, handle.name].join('/');
          if (handle.kind === 'directory') {
            localDirCacheRef.current.set(subKey, handle as BrowserWritableDirectoryHandle);
            collected.push({
              id: `wdir_${subKey}`,
              kind: 'folder',
              name: handle.name,
              path: [localDirRoot.name, ...currentNav.subPath, handle.name].join('/'),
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
              // ignore transient read issue
            }
            collected.push({
              id: `wfile_${subKey}`,
              kind: 'file',
              name: handle.name,
              path: [localDirRoot.name, ...currentNav.subPath, handle.name].join('/'),
              source: 'local_folder',
              extension: getFileExtension(handle.name),
              sizeBytes,
              modifiedAt,
            });
          }
        }
        if (!cancelled) setLocalDirEntries(collected);
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to read folder contents.');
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
  }, [open, currentNav, localDirRoot, refreshTick, getCurrentWritableDir]);

  // Raw entries for current location
  const rawEntries = useMemo<OpenBrowserEntry[]>(() => {
    if (currentNav.location === 'indexeddb') return idbEntries;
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
      }));
    }
    if (currentNav.location === 'local_folder') {
      return localDirRoot ? localDirEntries : [];
    }
    return [];
  }, [currentNav.location, idbEntries, recentFiles, localDirRoot, localDirEntries]);

  const visibleEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const dir = sortDir === 'desc' ? -1 : 1;
    return rawEntries
      .filter((entry) => {
        if (entry.kind === 'folder') return true;
        if (!showAllFiles && entry.extension.toLowerCase() !== activeFormat.ext) return false;
        if (q && !entry.name.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.kind !== b.kind) return a.kind === 'folder' ? -1 : 1;
        if (sortBy === 'type') {
          const cmp = getFileTypeLabel(a).localeCompare(getFileTypeLabel(b));
          if (cmp !== 0) return cmp * dir;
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
  }, [rawEntries, showAllFiles, activeFormat.ext, searchQuery, sortBy, sortDir]);

  // Navigation helpers
  const navigateTo = useCallback(
    (node: SaveDialogNavNode) => {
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
      setHistoryIndex((i) => i + 1);
      setSelectedId(null);
      setConfirmOverwriteName(null);
      setCreatingFolder(false);
      setErrorMsg(null);
    },
    [historyIndex]
  );

  const canGoBack = historyIndex > 0;
  const canGoForward = historyIndex < navHistory.length - 1;
  const canGoUp = currentNav.location === 'local_folder' && currentNav.subPath.length > 0;

  const goBack = () => {
    if (!canGoBack) return;
    setHistoryIndex((i) => i - 1);
    setSelectedId(null);
    setConfirmOverwriteName(null);
  };
  const goForward = () => {
    if (!canGoForward) return;
    setHistoryIndex((i) => i + 1);
    setSelectedId(null);
    setConfirmOverwriteName(null);
  };
  const goUp = () => {
    if (!canGoUp) return;
    const nextSub = currentNav.subPath.slice(0, -1);
    navigateTo({
      location: 'local_folder',
      subPath: nextSub,
      label: nextSub[nextSub.length - 1] || localDirRoot?.name || 'Local Computer',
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

  // Pick a writable local computer folder
  const handlePickLocalFolder = async () => {
    setErrorMsg(null);
    const res = await pickWritableLocalDirectoryHandle();
    if (res.status === 'picked') {
      localDirCacheRef.current.clear();
      setLocalDirRoot(res.handle);
      navigateTo({ location: 'local_folder', subPath: [], label: res.handle.name });
      return;
    }
    if (res.status === 'unsupported') {
      setErrorMsg(
        'Direct folder writing is unavailable in this browser frame. Use "Browse OS…" to save to your computer or save to Saved Workspace.'
      );
    }
  };

  // Create a real subfolder inside the browsed writable directory
  const handleCreateFolder = async () => {
    const clean = newFolderName.trim().replace(/[\\/:*?"<>|]+/g, '_');
    const dir = getCurrentWritableDir();
    if (!clean || !dir) {
      setCreatingFolder(false);
      return;
    }
    try {
      const created = await dir.getDirectoryHandle(clean, { create: true });
      const subKey = [...currentNav.subPath, clean].join('/');
      localDirCacheRef.current.set(subKey, created);
      setCreatingFolder(false);
      setNewFolderName('New Folder');
      setRefreshTick((n) => n + 1);
      navigateTo({ location: 'local_folder', subPath: [...currentNav.subPath, clean], label: clean });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to create folder.');
    }
  };

  // Handle format dropdown change -> update extension seamlessly while keeping stem
  const handleFormatChange = (nextFmtId: SaveDialogFormatId) => {
    setFormatId(nextFmtId);
    const fmt = getSaveFormatOption(nextFmtId);
    setFilenameInput((prev) => applyFormatExtension(prev || doc.metadata.filename || 'Drawing1', fmt.ext));
    setConfirmOverwriteName(null);
    setErrorMsg(null);
  };

  // Perform final save
  const executeSave = useCallback(
    async (finalName: string) => {
      const stem = sanitizeSaveStem(finalName);
      const dirHandle = currentNav.location === 'local_folder' ? getCurrentWritableDir() || undefined : undefined;
      if (currentNav.location === 'local_folder' && !dirHandle) {
        setErrorMsg('Choose a local folder first, or click "Browse OS…" to save to disk.');
        return;
      }
      setSaving(true);
      setErrorMsg(null);
      try {
        const result = await onConfirmSave({
          destination: currentNav.location,
          filename: finalName,
          stem,
          formatId,
          ext: activeFormat.ext,
          dirHandle,
          thumbnailSvg: cachedSvgRef.current,
        });
        if (result.ok) {
          setConfirmOverwriteName(null);
          onClose();
        } else {
          setErrorMsg(result.error || 'Save failed.');
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Save failed.');
      } finally {
        setSaving(false);
      }
    },
    [activeFormat.ext, currentNav.location, formatId, getCurrentWritableDir, onClose, onConfirmSave]
  );

  const handleSubmitSave = (bypassOverwriteCheck = false) => {
    const finalName = applyFormatExtension(filenameInput || doc.metadata.filename || 'Drawing1', activeFormat.ext);
    setFilenameInput(finalName);

    if (currentNav.location === 'local_folder' && !localDirRoot) {
      // No folder selected yet -> jump cleanly to native OS save picker
      onClose();
      onSaveViaNativeOs(formatId, sanitizeSaveStem(finalName));
      return;
    }

    const exists = rawEntries.some(
      (e) => e.kind === 'file' && e.name.toLowerCase() === finalName.toLowerCase()
    );
    if (exists && !bypassOverwriteCheck) {
      setConfirmOverwriteName(finalName);
      return;
    }
    void executeSave(finalName);
  };

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (confirmOverwriteName) {
          setConfirmOverwriteName(null);
        } else if (creatingFolder) {
          setCreatingFolder(false);
        } else {
          onClose();
        }
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (e.key === 'Backspace' && !inInput && canGoUp) {
        e.preventDefault();
        goUp();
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
          currentNav.location === 'local_folder'
            ? localDirRoot?.name || 'Local Computer'
            : LOCATION_LABELS[currentNav.location],
        subPath: [],
      },
    ];
    if (currentNav.location === 'local_folder') {
      currentNav.subPath.forEach((seg, idx) => {
        base.push({ label: seg, subPath: currentNav.subPath.slice(0, idx + 1) });
      });
    }
    return base;
  })();

  const sidebarItems: Array<{
    id: SaveLocationId;
    label: string;
    count?: number;
    icon: React.ReactNode;
  }> = [
    {
      id: 'indexeddb',
      label: 'Saved Workspace',
      count: idbEntries.length,
      icon: <CmDatabaseIcon size={14} />,
    },
    {
      id: 'recent',
      label: 'Recent Files',
      count: recentFiles.length,
      icon: <CmClockIcon size={14} />,
    },
    {
      id: 'local_folder',
      label: localDirRoot?.name || 'Local Computer',
      icon: <CmHardDriveIcon size={14} />,
    },
  ];

  const sortChevron = (field: OpenSortField) =>
    sortBy === field ? (sortDir === 'asc' ? ' ▲' : ' ▼') : '';

  const isLocalEmpty = currentNav.location === 'local_folder' && !localDirRoot;

  return (
    <div
      className="fixed inset-0 z-[230] flex items-center justify-center p-3 sm:p-5 bg-black/55 backdrop-blur-[2px] cad-anim-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={mode === 'save' ? 'Save Drawing File Dialog' : 'Save Drawing As File Dialog'}
        className="relative w-full max-w-[1000px] h-[min(650px,88vh)] flex flex-col rounded-xl cm-surface-solid border border-[var(--cm-border-strong)] text-[var(--cm-text)] shadow-[var(--cm-shadow)] overflow-hidden cad-anim-window"
      >
        {/* Title Bar */}
        <div className="h-9 px-3 flex items-center justify-between gap-2 border-b border-[var(--cm-border)] bg-[var(--cm-surface-muted)]/85 shrink-0 select-none">
          <div className="flex items-center gap-2 min-w-0">
            <CmSaveIcon size={15} className="text-[var(--cm-cyan)] shrink-0" />
            <h2 className="text-[12.5px] font-semibold tracking-tight truncate">
              {mode === 'save' ? 'Save' : 'Save As'}
            </h2>
            <span className="text-[11px] text-[var(--cm-text-subtle)] truncate hidden sm:inline">
              — {LOCATION_LABELS[currentNav.location]}
              {linkedFileLabel ? ` · Linked: ${linkedFileLabel}` : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Save dialog"
            className="w-6 h-6 flex items-center justify-center rounded text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors"
          >
            <CmCloseIcon size={12} />
          </button>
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
              className="w-7 h-7 flex items-center justify-center rounded-md text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] disabled:opacity-35 transition-colors"
            >
              <CmArrowLeftIcon size={14} />
            </button>
            <button
              type="button"
              disabled={!canGoForward}
              onClick={goForward}
              title="Forward"
              aria-label="Navigate forward"
              className="w-7 h-7 flex items-center justify-center rounded-md text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] disabled:opacity-35 transition-colors"
            >
              <CmArrowRightIcon size={14} />
            </button>
            <button
              type="button"
              disabled={!canGoUp}
              onClick={goUp}
              title="Up one folder (Backspace)"
              aria-label="Navigate up"
              className="w-7 h-7 flex items-center justify-center rounded-md text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] disabled:opacity-35 transition-colors"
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

          {/* Breadcrumb Address Bar */}
          <div
            aria-label="Save directory path"
            className="flex-1 min-w-0 h-7 px-2 rounded-md border border-[var(--cm-border)] bg-[var(--cm-surface-muted)]/60 flex items-center gap-1 overflow-x-auto no-scrollbar text-[11.5px]"
          >
            <CmFolderIcon size={12} className="text-[var(--cm-cyan)] shrink-0" />
            <span className="text-[var(--cm-text-subtle)] shrink-0">Save in</span>
            {breadcrumbs.map((crumb, idx) => (
              <React.Fragment key={`${crumb.label}_${idx}`}>
                <span className="text-[var(--cm-text-subtle)] shrink-0">›</span>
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

          {currentNav.location === 'local_folder' && localDirRoot && (
            <button
              type="button"
              onClick={() => {
                setNewFolderName('New Folder');
                setCreatingFolder(true);
              }}
              title="Create new folder"
              className="h-7 px-2 rounded-md border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] hover:bg-[var(--cm-surface-hover)] text-[11px] font-medium text-[var(--cm-text)] flex items-center gap-1 shrink-0 transition-colors"
            >
              <CmPlusIcon size={11} />
              <span className="hidden sm:inline">New folder</span>
            </button>
          )}

          {/* Search */}
          <div className="relative w-36 sm:w-44 shrink-0 hidden md:flex items-center">
            <CmSearchIcon
              size={12}
              className="absolute left-2 text-[var(--cm-text-subtle)] pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter files…"
              aria-label="Filter files"
              className="w-full h-7 pl-7 pr-6 rounded-md border border-[var(--cm-border)] bg-[var(--cm-surface-muted)]/60 text-[11.5px] text-[var(--cm-text)] placeholder:text-[var(--cm-text-subtle)] focus:outline-none focus:border-[var(--cm-accent)]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear filter"
                className="absolute right-1.5 text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)]"
              >
                <CmCloseIcon size={10} />
              </button>
            )}
          </div>

          {/* View Mode & Preview Toggles */}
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
          </div>
        </div>

        {/* Inline New Folder Bar */}
        {creatingFolder && (
          <div className="px-3 py-1.5 flex items-center gap-2 border-b border-[var(--cm-border)] bg-[var(--cm-accent-soft)]/35 shrink-0">
            <CmFolderIcon size={14} className="text-amber-400 shrink-0" />
            <input
              type="text"
              autoFocus
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleCreateFolder();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  setCreatingFolder(false);
                }
              }}
              aria-label="New folder name"
              className="flex-1 max-w-xs h-6 px-2 rounded border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] text-[11.5px] text-[var(--cm-text)] focus:outline-none focus:border-[var(--cm-accent)]"
            />
            <button
              type="button"
              onClick={() => void handleCreateFolder()}
              className="h-6 px-2.5 rounded bg-[var(--cm-accent)] text-[var(--cm-accent-fg)] text-[11px] font-semibold"
            >
              Create
            </button>
            <button
              type="button"
              onClick={() => setCreatingFolder(false)}
              className="h-6 px-2 rounded border border-[var(--cm-border)] text-[11px] text-[var(--cm-text-muted)] hover:bg-[var(--cm-surface-hover)]"
            >
              Cancel
            </button>
          </div>
        )}

        {/* Main 3-Pane Body */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* Left Quick-Access Sidebar */}
          <aside
            aria-label="Save Locations"
            className="w-44 sm:w-48 shrink-0 border-r border-[var(--cm-border)] bg-[var(--cm-surface-muted)]/40 p-2 flex flex-col gap-1 overflow-y-auto cad-scroll"
          >
            <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--cm-text-subtle)]">
              Save In
            </div>
            {sidebarItems.map((item) => {
              const active = currentNav.location === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    navigateTo({ location: item.id, subPath: [], label: item.label })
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

            <div className="h-px bg-[var(--cm-border)] my-1.5" />
            <button
              type="button"
              onClick={() => void handlePickLocalFolder()}
              className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-[11px] text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors"
            >
              <CmFolderIcon size={13} className="text-[var(--cm-cyan)] shrink-0" />
              <span className="truncate">Choose Folder…</span>
            </button>

            <label className="mt-2 px-2 flex items-center gap-1.5 text-[10.5px] text-[var(--cm-text-muted)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showAllFiles}
                onChange={(e) => setShowAllFiles(e.target.checked)}
                className="accent-[var(--cm-accent)]"
              />
              <span>Show all files</span>
            </label>
          </aside>

          {/* Center File Browser */}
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
                    Save to Local Computer
                  </div>
                  <p className="text-[11.5px] text-[var(--cm-text-muted)]">
                    {supportsDirectoryPicker
                      ? 'Pick a folder on your computer to browse subdirectories, create folders, and save directly to disk.'
                      : 'Direct folder browsing is restricted inside this embedded preview. Use Browse OS… to save/download directly to your computer.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {supportsDirectoryPicker && (
                    <button
                      type="button"
                      onClick={() => void handlePickLocalFolder()}
                      className="h-8 px-3.5 rounded-md bg-[var(--cm-accent)] hover:bg-[var(--cm-accent-hover)] text-[var(--cm-accent-fg)] text-[11.5px] font-semibold flex items-center gap-1.5 transition-colors"
                    >
                      <CmFolderIcon size={13} />
                      <span>Choose Folder…</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const stem = sanitizeSaveStem(filenameInput || doc.metadata.filename);
                      onClose();
                      onSaveViaNativeOs(formatId, stem);
                    }}
                    className="h-8 px-3.5 rounded-md border border-[var(--cm-border-strong)] bg-[var(--cm-surface-muted)] hover:bg-[var(--cm-surface-hover)] text-[11.5px] font-medium text-[var(--cm-text)] transition-colors"
                  >
                    Browse OS / Download…
                  </button>
                </div>
              </div>
            ) : visibleEntries.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-1.5">
                <CmFolderIcon size={28} className="text-[var(--cm-text-subtle)]" />
                <div className="text-[12px] font-medium text-[var(--cm-text-muted)]">
                  No existing .{activeFormat.ext.toUpperCase()} files in {LOCATION_LABELS[currentNav.location]}
                </div>
                <p className="text-[11px] text-[var(--cm-text-subtle)]">
                  Enter a filename below and click Save to create a new file here.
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
                            setConfirmOverwriteName(null);
                            if (entry.kind === 'file') {
                              setFilenameInput(entry.name);
                            }
                          }}
                          onDoubleClick={() => {
                            if (entry.kind === 'folder') {
                              navigateTo({
                                location: 'local_folder',
                                subPath: [...currentNav.subPath, entry.name],
                                label: entry.name,
                              });
                            } else {
                              setFilenameInput(entry.name);
                              setConfirmOverwriteName(entry.name);
                            }
                          }}
                          aria-selected={isSel}
                          className={`cursor-pointer select-none border-b border-[var(--cm-border)]/40 transition-colors ${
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
                              <span className="truncate font-medium">{entry.name}</span>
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
                          setConfirmOverwriteName(null);
                          if (entry.kind === 'file') setFilenameInput(entry.name);
                        }}
                        onDoubleClick={() => {
                          if (entry.kind === 'folder') {
                            navigateTo({
                              location: 'local_folder',
                              subPath: [...currentNav.subPath, entry.name],
                              label: entry.name,
                            });
                          } else {
                            setFilenameInput(entry.name);
                            setConfirmOverwriteName(entry.name);
                          }
                        }}
                        className={`p-2.5 rounded-lg border flex flex-col items-center text-center gap-1.5 transition-colors ${
                          isSel
                            ? 'bg-[var(--cm-accent-soft)] border-[var(--cm-cyan)]'
                            : 'bg-[var(--cm-surface-muted)]/35 border-[var(--cm-border)] hover:bg-[var(--cm-surface-hover)]'
                        }`}
                      >
                        <div className="h-9 flex items-center justify-center">
                          {entry.kind === 'folder' ? (
                            <CmFolderIcon size={28} className="text-amber-400" />
                          ) : (
                            resolveFileIcon(entry.name, 28)
                          )}
                        </div>
                        <span className="text-[11px] font-medium truncate w-full">{entry.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right Preview & Output Summary Pane */}
          {showPreview && (
            <aside
              aria-label="Drawing Save Preview"
              className="hidden sm:flex w-64 shrink-0 flex-col border-l border-[var(--cm-border)] bg-[var(--cm-surface-muted)]/35 overflow-hidden"
            >
              <div className="h-7 px-3 flex items-center justify-between border-b border-[var(--cm-border)] shrink-0">
                <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--cm-text-subtle)]">
                  Output Preview
                </span>
                <span className="font-mono-cad text-[10px] uppercase text-[var(--cm-cyan)]">
                  .{activeFormat.ext}
                </span>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto cad-scroll p-3 space-y-3">
                <div className="aspect-[4/3] w-full rounded-lg border border-[var(--cm-border)] bg-[#0b111a] overflow-hidden flex items-center justify-center">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt={doc.metadata.filename}
                      className="w-full h-full object-contain p-1.5"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 px-3 text-center">
                      {resolveFileIcon(filenameInput || doc.metadata.filename, 36)}
                      <span className="text-[10px] text-slate-400">
                        {doc.entities.length === 0 ? 'Empty drawing canvas' : 'Preview unavailable'}
                      </span>
                    </div>
                  )}
                </div>

                <div className="space-y-0.5">
                  <div className="text-[11.5px] font-semibold text-[var(--cm-text)] break-words">
                    {applyFormatExtension(filenameInput || doc.metadata.filename, activeFormat.ext)}
                  </div>
                  <div className="text-[10.5px] text-[var(--cm-text-muted)] leading-snug">
                    {activeFormat.description}
                  </div>
                </div>

                <dl className="space-y-1.5 pt-2 border-t border-[var(--cm-border)] text-[10.5px]">
                  <div className="grid grid-cols-[64px_1fr] gap-2">
                    <dt className="text-[var(--cm-text-subtle)]">Target</dt>
                    <dd className="text-[var(--cm-text)] font-mono-cad break-words">
                      {currentNav.location === 'local_folder'
                        ? [localDirRoot?.name || 'Not selected', ...currentNav.subPath].join('/')
                        : LOCATION_LABELS[currentNav.location]}
                    </dd>
                  </div>
                  <div className="grid grid-cols-[64px_1fr] gap-2">
                    <dt className="text-[var(--cm-text-subtle)]">Entities</dt>
                    <dd className="text-[var(--cm-text)] font-mono-cad tabular-nums">
                      {doc.entities.length.toLocaleString()}
                    </dd>
                  </div>
                  <div className="grid grid-cols-[64px_1fr] gap-2">
                    <dt className="text-[var(--cm-text-subtle)]">Layers</dt>
                    <dd className="text-[var(--cm-text)] font-mono-cad tabular-nums">
                      {doc.layers.length}
                    </dd>
                  </div>
                  <div className="grid grid-cols-[64px_1fr] gap-2">
                    <dt className="text-[var(--cm-text-subtle)]">Units</dt>
                    <dd className="text-[var(--cm-text)] font-mono-cad">{doc.settings.units}</dd>
                  </div>
                </dl>
              </div>
            </aside>
          )}
        </div>

        {/* Inline Error or Overwrite Confirmation Banners */}
        {errorMsg && (
          <div className="px-3 py-1.5 border-t border-rose-500/40 bg-rose-500/12 text-[11px] text-rose-300 flex items-center justify-between gap-2 shrink-0">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-rose-200 hover:text-white"
            >
              <CmCloseIcon size={11} />
            </button>
          </div>
        )}

        {confirmOverwriteName && (
          <div
            role="alertdialog"
            aria-label="Confirm file replacement"
            className="px-3 py-2 border-t border-amber-500/45 bg-amber-500/12 flex flex-wrap items-center justify-between gap-2 shrink-0"
          >
            <span className="text-[11.5px] text-amber-200">
              <strong>&ldquo;{confirmOverwriteName}&rdquo;</strong> already exists. Replace existing file?
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setConfirmOverwriteName(null)}
                className="h-6 px-2.5 rounded border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] text-[11px] text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]"
              >
                No
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSubmitSave(true)}
                className="h-6 px-3 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-semibold"
              >
                Replace
              </button>
            </div>
          </div>
        )}

        {/* Bottom Native Action Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmitSave(false);
          }}
          className="px-3 py-2.5 border-t border-[var(--cm-border)] bg-[var(--cm-surface-muted)]/75 flex flex-col gap-2 shrink-0"
        >
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_290px] gap-2">
            <label className="flex items-center gap-2 min-w-0">
              <span className="text-[11px] font-medium text-[var(--cm-text-muted)] w-20 shrink-0">
                File name:
              </span>
              <input
                ref={filenameInputRef}
                type="text"
                value={filenameInput}
                onChange={(e) => {
                  setFilenameInput(e.target.value);
                  setConfirmOverwriteName(null);
                  setErrorMsg(null);
                }}
                placeholder="Enter filename…"
                className="flex-1 min-w-0 h-7 px-2 rounded-md border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] text-[11.5px] font-mono-cad text-[var(--cm-text)] placeholder:text-[var(--cm-text-subtle)] focus:outline-none focus:border-[var(--cm-accent)]"
              />
            </label>

            <label className="flex items-center gap-2 min-w-0">
              <span className="text-[11px] font-medium text-[var(--cm-text-muted)] shrink-0">
                Type:
              </span>
              <select
                aria-label="Save as type"
                value={formatId}
                onChange={(e) => handleFormatChange(e.target.value as SaveDialogFormatId)}
                className="flex-1 min-w-0 h-7 px-2 rounded-md border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] text-[11px] text-[var(--cm-text)] focus:outline-none focus:border-[var(--cm-accent)]"
              >
                {SAVE_FILE_FORMAT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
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
                <span>Choose Folder…</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const stem = sanitizeSaveStem(filenameInput || doc.metadata.filename);
                  onClose();
                  onSaveViaNativeOs(formatId, stem);
                }}
                className="h-7 px-2.5 rounded-md border border-[var(--cm-border)] bg-[var(--cm-surface-solid)] hover:bg-[var(--cm-surface-hover)] text-[11px] text-[var(--cm-text)] transition-colors"
              >
                Browse OS…
              </button>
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
                disabled={saving}
                className="h-7 px-4 rounded-md bg-[var(--cm-accent)] hover:bg-[var(--cm-accent-hover)] text-[var(--cm-accent-fg)] text-[11.5px] font-semibold transition-colors disabled:opacity-50"
              >
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
