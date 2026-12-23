import type { DrawingDocument } from './types';

export interface RecoverySnapshotEntry {
  id: string;
  filename: string;
  savedAt: string;
  entityCount: number;
  layerCount: number;
  reason: 'autosave' | 'manual' | 'crash_guard';
  doc: DrawingDocument;
}

export interface RecoverySettings {
  enabled: boolean;
  intervalMinutes: number;
  maxSnapshots: number;
}

export const RECOVERY_SNAPSHOTS_KEY = 'cadmaster_recovery_snapshots_v1';
export const RECOVERY_SETTINGS_KEY = 'cadmaster_recovery_settings_v1';

export const DEFAULT_RECOVERY_SETTINGS: RecoverySettings = {
  enabled: true,
  intervalMinutes: 5,
  maxSnapshots: 10,
};

export function clampRecoverySettings(raw: Partial<RecoverySettings>): RecoverySettings {
  const intervalMinutes =
    typeof raw.intervalMinutes === 'number' && Number.isFinite(raw.intervalMinutes)
      ? Math.max(1, Math.min(60, Math.round(raw.intervalMinutes)))
      : DEFAULT_RECOVERY_SETTINGS.intervalMinutes;
  const maxSnapshots =
    typeof raw.maxSnapshots === 'number' && Number.isFinite(raw.maxSnapshots)
      ? Math.max(2, Math.min(25, Math.round(raw.maxSnapshots)))
      : DEFAULT_RECOVERY_SETTINGS.maxSnapshots;
  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : DEFAULT_RECOVERY_SETTINGS.enabled,
    intervalMinutes,
    maxSnapshots,
  };
}

export function loadRecoverySettings(): RecoverySettings {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return DEFAULT_RECOVERY_SETTINGS;
    const raw = window.localStorage.getItem(RECOVERY_SETTINGS_KEY);
    if (!raw) return DEFAULT_RECOVERY_SETTINGS;
    return clampRecoverySettings(JSON.parse(raw) as Partial<RecoverySettings>);
  } catch {
    return DEFAULT_RECOVERY_SETTINGS;
  }
}

export function saveRecoverySettings(settings: RecoverySettings): RecoverySettings {
  const clamped = clampRecoverySettings(settings);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(RECOVERY_SETTINGS_KEY, JSON.stringify(clamped));
    }
  } catch {
    // ignore storage errors
  }
  return clamped;
}

export function loadRecoverySnapshots(): RecoverySnapshotEntry[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(RECOVERY_SNAPSHOTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is RecoverySnapshotEntry =>
        Boolean(
          item &&
            typeof item === 'object' &&
            typeof item.id === 'string' &&
            typeof item.filename === 'string' &&
            typeof item.savedAt === 'string' &&
            item.doc &&
            typeof item.doc === 'object' &&
            Array.isArray(item.doc.entities)
        )
    );
  } catch {
    return [];
  }
}

export function addRecoverySnapshotToList(
  list: RecoverySnapshotEntry[],
  doc: DrawingDocument,
  reason: RecoverySnapshotEntry['reason'] = 'autosave',
  maxSnapshots = DEFAULT_RECOVERY_SETTINGS.maxSnapshots
): RecoverySnapshotEntry[] {
  const entry: RecoverySnapshotEntry = {
    id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    filename: doc.metadata?.filename || 'Drawing1.dwg',
    savedAt: new Date().toISOString(),
    entityCount: doc.entities.length,
    layerCount: doc.layers.length,
    reason,
    doc,
  };
  const limit = Math.max(2, Math.min(25, Math.round(maxSnapshots)));
  return [entry, ...list].slice(0, limit);
}

export function saveRecoverySnapshot(
  doc: DrawingDocument,
  reason: RecoverySnapshotEntry['reason'] = 'autosave'
): RecoverySnapshotEntry[] {
  const settings = loadRecoverySettings();
  const next = addRecoverySnapshotToList(
    loadRecoverySnapshots(),
    doc,
    reason,
    settings.maxSnapshots
  );
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(RECOVERY_SNAPSHOTS_KEY, JSON.stringify(next));
    }
  } catch {
    // Try keeping only the latest 2 snapshots if storage quota is tight
    try {
      const compact = next.slice(0, 2);
      window.localStorage.setItem(RECOVERY_SNAPSHOTS_KEY, JSON.stringify(compact));
      return compact;
    } catch {
      return next;
    }
  }
  return next;
}

export function deleteRecoverySnapshot(id: string): RecoverySnapshotEntry[] {
  const next = loadRecoverySnapshots().filter((item) => item.id !== id);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(RECOVERY_SNAPSHOTS_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore
  }
  return next;
}

export function clearAllRecoverySnapshots(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(RECOVERY_SNAPSHOTS_KEY);
    }
  } catch {
    // ignore
  }
}
