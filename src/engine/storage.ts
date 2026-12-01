import { serializeNativeDocument } from './dxf';
import type { DrawingDocument } from './types';

const RECOVERY_KEY = 'cadmaster_autosave_recovery_v1';
const RECENT_INDEX_KEY = 'cadmaster_recent_files_index_v1';
const RECENT_DOC_PREFIX = 'cadmaster_recent_doc_';
const MAX_RECENT = 8;

export interface RecentFileEntry {
  filename: string;
  templateName?: string;
  modifiedAt: string;
  entityCount: number;
}

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function saveAutoRecoverySnapshot(doc: DrawingDocument): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    const payload = serializeNativeDocument(doc);
    storage.setItem(RECOVERY_KEY, payload);
    return true;
  } catch {
    return false;
  }
}

export function loadAutoRecoverySnapshot(): DrawingDocument | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(RECOVERY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DrawingDocument;
    if (!parsed || !Array.isArray(parsed.entities)) return null;
    return parsed;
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

export function saveRecentFile(doc: DrawingDocument): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    const json = serializeNativeDocument(doc);
    storage.setItem(`${RECENT_DOC_PREFIX}${doc.metadata.filename}`, json);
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
    storage.setItem(RECENT_INDEX_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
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
    return JSON.parse(raw) as DrawingDocument;
  } catch {
    return null;
  }
}
