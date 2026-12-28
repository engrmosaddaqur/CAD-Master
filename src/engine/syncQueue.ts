export interface SyncJobRecord {
  id: string;
  docKey: string;
  filename: string;
  baseRevision: number;
  localRevision: number;
  queuedAt: string;
  attempts: number;
  lastError?: string;
}

export interface ConflictReport {
  docKey: string;
  filename: string;
  baseRevision: number;
  localRevision: number;
  remoteRevision: number;
  hasConflict: boolean;
}

const SYNC_QUEUE_KEY = 'cadmaster.offlineSyncQueue.v1';

function readQueue(storage?: Storage): SyncJobRecord[] {
  try {
    const s = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    if (!s) return [];
    const raw = s.getItem(SYNC_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SyncJobRecord[]) : [];
  } catch {
    return [];
  }
}

function writeQueue(items: SyncJobRecord[], storage?: Storage): void {
  try {
    const s = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    if (!s) return;
    s.setItem(SYNC_QUEUE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function listPendingSyncJobs(storage?: Storage): SyncJobRecord[] {
  return readQueue(storage);
}

/**
 * Enqueues or coalesces an offline drawing sync job keyed by `docKey`.
 */
export function enqueueSyncJob(
  job: Pick<SyncJobRecord, 'docKey' | 'filename' | 'baseRevision' | 'localRevision'>,
  storage?: Storage
): SyncJobRecord[] {
  const existing = readQueue(storage);
  const idx = existing.findIndex((item) => item.docKey === job.docKey);
  const now = new Date().toISOString();
  let next: SyncJobRecord[];
  if (idx >= 0) {
    next = existing.map((item, i) =>
      i === idx
        ? {
            ...item,
            filename: job.filename,
            localRevision: Math.max(item.localRevision, job.localRevision),
            queuedAt: now,
          }
        : item
    );
  } else {
    next = [
      ...existing,
      {
        id: `sync_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        docKey: job.docKey,
        filename: job.filename,
        baseRevision: job.baseRevision,
        localRevision: job.localRevision,
        queuedAt: now,
        attempts: 0,
      },
    ];
  }
  writeQueue(next, storage);
  return next;
}

export function removeSyncJob(docKey: string, storage?: Storage): SyncJobRecord[] {
  const next = readQueue(storage).filter((item) => item.docKey !== docKey);
  writeQueue(next, storage);
  return next;
}

/**
 * Detects a multi-tab / multi-device edit conflict when remote storage moved
 * ahead of the revision this session originally loaded.
 */
export function detectRevisionConflict(
  job: Pick<SyncJobRecord, 'docKey' | 'filename' | 'baseRevision' | 'localRevision'>,
  remoteRevision: number
): ConflictReport {
  return {
    docKey: job.docKey,
    filename: job.filename,
    baseRevision: job.baseRevision,
    localRevision: job.localRevision,
    remoteRevision,
    hasConflict: remoteRevision > job.baseRevision,
  };
}

/**
 * Attempts to flush all queued jobs using a caller-supplied async uploader.
 * Conflicts are skipped and surfaced so the user can pick keep-local vs keep-remote.
 */
export async function flushSyncQueue(
  upload: (job: SyncJobRecord) => Promise<{ ok: boolean; remoteRevision?: number; error?: string }>,
  getRemoteRevision?: (docKey: string) => Promise<number>,
  storage?: Storage
): Promise<{
  synced: string[];
  conflicts: ConflictReport[];
  failed: Array<{ docKey: string; error: string }>;
}> {
  const queue = readQueue(storage);
  const synced: string[] = [];
  const conflicts: ConflictReport[] = [];
  const failed: Array<{ docKey: string; error: string }> = [];
  const remaining: SyncJobRecord[] = [];

  for (const job of queue) {
    try {
      if (getRemoteRevision) {
        const remoteRev = await getRemoteRevision(job.docKey);
        const report = detectRevisionConflict(job, remoteRev);
        if (report.hasConflict) {
          conflicts.push(report);
          remaining.push(job);
          continue;
        }
      }
      const res = await upload(job);
      if (res.ok) {
        synced.push(job.docKey);
      } else {
        failed.push({ docKey: job.docKey, error: res.error || 'Upload failed' });
        remaining.push({ ...job, attempts: job.attempts + 1, lastError: res.error });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error';
      failed.push({ docKey: job.docKey, error: msg });
      remaining.push({ ...job, attempts: job.attempts + 1, lastError: msg });
    }
  }

  writeQueue(remaining, storage);
  return { synced, conflicts, failed };
}
