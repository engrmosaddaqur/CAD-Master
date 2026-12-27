import type { DrawingDocument, ViewportCamera } from './types';

const RECOVERY_KEY = 'cadmaster_autosave_recovery_v1';
const RECENT_INDEX_KEY = 'cadmaster_recent_files_index_v1';
const RECENT_DOC_PREFIX = 'cadmaster_recent_doc_';
const WORKSPACE_STATE_KEY = 'cadmaster_workspace_state_v1';
const MAX_RECENT = 10;
const MAX_LOCALSTORAGE_CHARS = 2_200_000;

const DEFAULT_A3_MARGINS = { left: 20, top: 10, right: 10, bottom: 10 } as const;
const DEFAULT_A3_VP_RECT = { x: 20, y: 10, width: 390, height: 277 } as const;

export function migrateLegacyDefaultLayouts(doc: DrawingDocument): DrawingDocument {
  if (!doc || !Array.isArray(doc.layouts)) return doc;
  let changed = false;
  const nextLayouts = doc.layouts.map((lay) => {
    if (lay.isModel) return lay;
    const isDefaultLay =
      lay.id === 'layout1' ||
      lay.id === 'layout2' ||
      lay.name.toLowerCase() === 'layout1' ||
      lay.name.toLowerCase() === 'layout2';
    if (!isDefaultLay) return lay;
    if (lay.pageSetup?.margins) return lay;

    const isLegacyPaper =
      lay.paperSize !== 'A3' ||
      lay.orientation !== 'landscape' ||
      lay.showTitleBlock !== false ||
      !lay.pageSetup?.margins;
    if (!isLegacyPaper) return lay;

    changed = true;
    const nextViewports =
      lay.viewports && lay.viewports.length === 1
        ? [
            {
              ...lay.viewports[0],
              x: DEFAULT_A3_VP_RECT.x,
              y: DEFAULT_A3_VP_RECT.y,
              width: DEFAULT_A3_VP_RECT.width,
              height: DEFAULT_A3_VP_RECT.height,
              showBorder: true,
            },
          ]
        : lay.viewports && lay.viewports.length === 0
          ? [
              {
                id: lay.id === 'layout2' ? 'vp_detail_1' : 'vp_main_1',
                x: DEFAULT_A3_VP_RECT.x,
                y: DEFAULT_A3_VP_RECT.y,
                width: DEFAULT_A3_VP_RECT.width,
                height: DEFAULT_A3_VP_RECT.height,
                modelCenter: { x: 6000, y: 4000 },
                modelScale: 0.02,
                showBorder: true,
              },
            ]
          : lay.viewports;

    return {
      ...lay,
      paperSize: 'A3' as const,
      orientation: 'landscape' as const,
      showTitleBlock: false,
      pageSetup: {
        paperSize: 'A3' as const,
        orientation: 'landscape' as const,
        plotArea: lay.pageSetup?.plotArea || ('layout' as const),
        scaleMode: lay.pageSetup?.scaleMode || ('fit' as const),
        customScale: lay.pageSetup?.customScale || 1,
        colorMode: lay.pageSetup?.colorMode || ('color' as const),
        useLineweights: lay.pageSetup?.useLineweights !== false,
        ...lay.pageSetup,
        margins: { ...DEFAULT_A3_MARGINS },
      },
      titleBlock: {
        ...lay.titleBlock,
        scaleLabel:
          lay.titleBlock?.scaleLabel === '1:25 @ A4' ? '1:50 @ A3' : lay.titleBlock?.scaleLabel || '1:50 @ A3',
      },
      viewports: nextViewports,
    };
  });
  return changed ? { ...doc, layouts: nextLayouts } : doc;
}

export function getDocumentComplexityScore(doc: DrawingDocument): number {
  let score = doc.entities.length;
  const blockKeys = Object.keys(doc.blocks || {});
  score += blockKeys.length * 4;
  const sampleLimit = Math.min(doc.entities.length, 2000);
  for (let i = 0; i < sampleLimit; i++) {
    const e = doc.entities[i];
    if (e.type === 'polyline') {
      score += Math.max(0, Math.floor(e.points.length / 8));
    } else if (e.type === 'hatch') {
      score += Math.max(0, Math.floor(e.boundary.length / 8));
    }
  }
  return score;
}

export function isLargeDrawingDocument(doc: DrawingDocument): boolean {
  return doc.entities.length > 5000 || getDocumentComplexityScore(doc) > 8500;
}

export interface RecentFileEntry {
  filename: string;
  templateName?: string;
  modifiedAt: string;
  entityCount: number;
}

export interface PersistedTabState {
  id: string;
  doc: DrawingDocument;
  isDirty: boolean;
  camera: ViewportCamera;
  diskFilePath?: string;
  diskFileFormat?: 'dwg' | 'cmd' | 'dxf' | 'cadmaster' | 'dwt' | 'dws' | 'json';
  hasSavedOnce?: boolean;
  lastSaveFormat?: string;
}

export interface PersistedWorkspaceState {
  activeTabId: string;
  tabs: PersistedTabState[];
  savedAt: string;
}

export interface StorageSaveResult {
  ok: boolean;
  error?: string;
}

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const testKey = '__cadmaster_storage_probe__';
      window.localStorage.setItem(testKey, '1');
      window.localStorage.removeItem(testKey);
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function compactSerialize(value: unknown): string {
  return JSON.stringify(value);
}

function safeSetItemWithEviction(
  storage: Storage,
  key: string,
  payload: string,
  protectedFilename?: string
): StorageSaveResult {
  if (payload.length > MAX_LOCALSTORAGE_CHARS) {
    return {
      ok: false,
      error: 'Drawing exceeds browser storage quota; save directly to disk (.dwg/.dxf) instead.',
    };
  }
  try {
    storage.setItem(key, payload);
    return { ok: true };
  } catch (err) {
    // Evict oldest recent files one by one if storage quota is full
    try {
      const entries = listRecentFiles();
      for (let i = entries.length - 1; i >= 0; i--) {
        const entry = entries[i];
        if (protectedFilename && entry.filename === protectedFilename) continue;
        storage.removeItem(`${RECENT_DOC_PREFIX}${entry.filename}`);
        const remaining = listRecentFiles().filter((r) => r.filename !== entry.filename);
        storage.setItem(RECENT_INDEX_KEY, compactSerialize(remaining));
        try {
          storage.setItem(key, payload);
          return { ok: true };
        } catch {
          // continue evicting older entries
        }
      }
      // Last resort: drop recovery key if we are not writing recovery itself
      if (key !== RECOVERY_KEY) {
        storage.removeItem(RECOVERY_KEY);
        storage.setItem(key, payload);
        return { ok: true };
      }
    } catch (innerErr) {
      return {
        ok: false,
        error: innerErr instanceof Error ? innerErr.message : 'Browser localStorage quota exceeded.',
      };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to save to browser localStorage.',
    };
  }
}

export function saveAutoRecoverySnapshot(doc: DrawingDocument): boolean {
  if (isLargeDrawingDocument(doc)) return false;
  const storage = getStorage();
  if (!storage) return false;
  const payload = compactSerialize(doc);
  return safeSetItemWithEviction(storage, RECOVERY_KEY, payload, doc.metadata.filename).ok;
}

export function loadAutoRecoverySnapshot(): DrawingDocument | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(RECOVERY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DrawingDocument;
    if (!parsed || !Array.isArray(parsed.entities)) return null;
    return migrateLegacyDefaultLayouts(parsed);
  } catch {
    return null;
  }
}

export function clearAutoRecoverySnapshot(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(RECOVERY_KEY);
  } catch {
    // ignore
  }
}

export function saveRecentFile(doc: DrawingDocument): StorageSaveResult {
  if (isLargeDrawingDocument(doc)) {
    return {
      ok: false,
      error: 'Large drawing (>5000 objects) is kept in active memory; save to disk (.dwg/.dxf) instead.',
    };
  }
  const storage = getStorage();
  if (!storage) {
    return { ok: false, error: 'Browser localStorage is unavailable or blocked.' };
  }
  const payload = compactSerialize(doc);
  const docRes = safeSetItemWithEviction(
    storage,
    `${RECENT_DOC_PREFIX}${doc.metadata.filename}`,
    payload,
    doc.metadata.filename
  );
  if (!docRes.ok) return docRes;

  try {
    const existing = listRecentFiles().filter((r) => r.filename !== doc.metadata.filename);
    const next: RecentFileEntry[] = [
      {
        filename: doc.metadata.filename,
        templateName: doc.metadata.templateName,
        modifiedAt: new Date().toISOString(),
        entityCount: doc.entities.length,
      },
      ...existing,
    ].slice(0, MAX_RECENT);

    // Prune documents removed beyond MAX_RECENT
    const keptNames = new Set(next.map((e) => e.filename));
    for (const old of existing) {
      if (!keptNames.has(old.filename)) {
        storage.removeItem(`${RECENT_DOC_PREFIX}${old.filename}`);
      }
    }

    storage.setItem(RECENT_INDEX_KEY, compactSerialize(next));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to update recent files index in localStorage.',
    };
  }
}

export function listRecentFiles(): RecentFileEntry[] {
  const storage = getStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(RECENT_INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RecentFileEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function loadRecentFile(filename: string): DrawingDocument | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(`${RECENT_DOC_PREFIX}${filename}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DrawingDocument;
    if (!parsed || !Array.isArray(parsed.entities)) return null;
    return migrateLegacyDefaultLayouts(parsed);
  } catch {
    return null;
  }
}

export function deleteRecentFile(filename: string): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(`${RECENT_DOC_PREFIX}${filename}`);
    const next = listRecentFiles().filter((r) => r.filename !== filename);
    storage.setItem(RECENT_INDEX_KEY, compactSerialize(next));
  } catch {
    // ignore
  }
}

export function saveWorkspaceState(state: PersistedWorkspaceState): StorageSaveResult {
  const storage = getStorage();
  if (!storage) {
    return { ok: false, error: 'Browser localStorage is unavailable or blocked.' };
  }
  const persistableTabs = state.tabs.filter((t) => t && t.doc && !isLargeDrawingDocument(t.doc));
  if (persistableTabs.length === 0) {
    return {
      ok: false,
      error: 'Large drawing session exceeds browser storage limit; save changes directly to disk.',
    };
  }
  const filteredState: PersistedWorkspaceState = {
    activeTabId: persistableTabs.some((t) => t.id === state.activeTabId)
      ? state.activeTabId
      : persistableTabs[0].id,
    tabs: persistableTabs,
    savedAt: state.savedAt,
  };
  const fullPayload = compactSerialize(filteredState);
  const fullRes = safeSetItemWithEviction(storage, WORKSPACE_STATE_KEY, fullPayload);
  if (fullRes.ok) return fullRes;

  // Fallback: persist active tab only if combined tabs exceed browser quota
  const activeTab =
    persistableTabs.find((t) => t.id === filteredState.activeTabId) || persistableTabs[0];
  if (activeTab) {
    return safeSetItemWithEviction(
      storage,
      WORKSPACE_STATE_KEY,
      compactSerialize({
        activeTabId: activeTab.id,
        tabs: [activeTab],
        savedAt: state.savedAt,
      })
    );
  }
  return fullRes;
}

export function loadWorkspaceState(): PersistedWorkspaceState | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(WORKSPACE_STATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedWorkspaceState;
    if (!parsed || !Array.isArray(parsed.tabs) || parsed.tabs.length === 0) return null;
    const validTabs = parsed.tabs
      .filter((t) => t && t.doc && Array.isArray(t.doc.entities))
      .map((t) => ({ ...t, doc: migrateLegacyDefaultLayouts(t.doc) }));
    if (validTabs.length === 0) return null;
    return {
      activeTabId: validTabs.some((t) => t.id === parsed.activeTabId) ? parsed.activeTabId : validTabs[0].id,
      tabs: validTabs,
      savedAt: parsed.savedAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}
