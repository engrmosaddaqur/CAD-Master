import React, { useEffect, useState } from 'react';
import {
  CmClockIcon,
  CmCloseIcon,
  CmPlusIcon,
  CmRefreshIcon,
  CmTrashIcon,
} from './StudioIcons';
import {
  clearAllRecoverySnapshots,
  deleteRecoverySnapshot,
  loadRecoverySettings,
  loadRecoverySnapshots,
  saveRecoverySettings,
  saveRecoverySnapshot,
  type RecoverySettings,
  type RecoverySnapshotEntry,
} from '../../engine/recoveryManager';
import type { DrawingDocument } from '../../engine/types';

interface StudioRecoveryModalProps {
  open: boolean;
  currentDoc: DrawingDocument;
  onClose: () => void;
  onRestoreSnapshot: (doc: DrawingDocument, label: string) => void;
}

const REASON_LABELS: Record<RecoverySnapshotEntry['reason'], string> = {
  autosave: 'Autosave',
  manual: 'Manual Snapshot',
  crash_guard: 'Recovery Guard',
};

export const StudioRecoveryModal: React.FC<StudioRecoveryModalProps> = ({
  open,
  currentDoc,
  onClose,
  onRestoreSnapshot,
}) => {
  const [snapshots, setSnapshots] = useState<RecoverySnapshotEntry[]>([]);
  const [settings, setSettings] = useState<RecoverySettings>(() => loadRecoverySettings());
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (!open) {
      setConfirmClear(false);
      return;
    }
    setSnapshots(loadRecoverySnapshots());
    setSettings(loadRecoverySettings());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmClear) setConfirmClear(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, confirmClear, onClose]);

  if (!open) return null;

  const updateSettings = (patch: Partial<RecoverySettings>) => {
    const saved = saveRecoverySettings({ ...settings, ...patch });
    setSettings(saved);
  };

  return (
    <div
      className="fixed inset-0 z-[225] flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px] cad-anim-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Autosave and Recovery Manager"
        className="w-full max-w-2xl max-h-[84vh] flex flex-col rounded-xl border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] text-[var(--cm-text)] shadow-[var(--cm-shadow)] overflow-hidden cad-anim-window"
      >
        <div className="h-11 px-4 flex items-center justify-between gap-2 border-b border-[var(--cm-border)] bg-[var(--cm-surface-muted)]/70 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <CmClockIcon size={15} className="text-[var(--cm-cyan)] shrink-0" />
            <h2 className="text-[13px] font-semibold tracking-tight truncate">
              Autosave &amp; Recovery Manager
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Recovery Manager"
            className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]"
          >
            <CmCloseIcon size={14} />
          </button>
        </div>

        <div className="p-4 border-b border-[var(--cm-border)] flex flex-wrap items-center justify-between gap-3 shrink-0 bg-[var(--cm-surface-muted)]/35">
          <label className="flex items-center gap-2 text-[12px] cursor-pointer">
            <input
              type="checkbox"
              checked={settings.enabled}
              onChange={(e) => updateSettings({ enabled: e.target.checked })}
              className="accent-[var(--cm-accent)]"
            />
            <span>Enable automatic recovery snapshots</span>
          </label>
          <div className="flex items-center gap-2 text-[12px]">
            <span className="text-[var(--cm-text-subtle)]">Every</span>
            <select
              value={settings.intervalMinutes}
              onChange={(e) => updateSettings({ intervalMinutes: Number(e.target.value) })}
              className="h-7 px-2 rounded border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] text-[12px] tabular-nums"
            >
              <option value={1}>1 min</option>
              <option value={2}>2 min</option>
              <option value={5}>5 min</option>
              <option value={10}>10 min</option>
              <option value={15}>15 min</option>
              <option value={30}>30 min</option>
            </select>
            <button
              type="button"
              onClick={() => {
                const updated = saveRecoverySnapshot(currentDoc, 'manual');
                setSnapshots(updated);
              }}
              className="h-7 px-2.5 rounded border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] hover:border-[var(--cm-accent)] text-[11.5px] font-medium flex items-center gap-1 whitespace-nowrap"
            >
              <CmPlusIcon size={12} />
              <span>Snapshot Now</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto cad-scroll p-4 min-h-0">
          {snapshots.length === 0 ? (
            <div className="py-10 text-center space-y-2 border border-dashed border-[var(--cm-border)] rounded-lg">
              <p className="text-[12.5px] text-[var(--cm-text-muted)]">No recovery snapshots stored yet.</p>
              <p className="text-[11.5px] text-[var(--cm-text-subtle)]">
                Snapshots are saved automatically as you edit, or click Snapshot Now above.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--cm-border)] border border-[var(--cm-border)] rounded-lg overflow-hidden">
              {snapshots.map((snap) => {
                const entityDiff = snap.entityCount - currentDoc.entities.length;
                const diffLabel =
                  entityDiff === 0
                    ? 'Same entity count'
                    : `${entityDiff > 0 ? '+' : ''}${entityDiff} vs open`;
                const ts = new Date(snap.savedAt).toLocaleString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                });
                return (
                  <div
                    key={snap.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-[var(--cm-surface-solid)] hover:bg-[var(--cm-surface-hover)]/50 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[12.5px] font-medium truncate">{snap.filename}</div>
                      <div className="text-[11px] text-[var(--cm-text-subtle)] tabular-nums mt-0.5">
                        {REASON_LABELS[snap.reason]} · {ts} · {snap.entityCount} entities · {snap.layerCount} layers · {diffLabel}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onRestoreSnapshot(snap.doc, `${snap.filename} (${ts})`);
                          onClose();
                        }}
                        className="h-7 px-3 rounded-md bg-[var(--cm-accent)] text-[var(--cm-accent-fg)] text-[11.5px] font-medium flex items-center gap-1 hover:opacity-95 whitespace-nowrap"
                      >
                        <CmRefreshIcon size={12} />
                        <span>Restore</span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete snapshot ${snap.filename}`}
                        onClick={() => setSnapshots(deleteRecoverySnapshot(snap.id))}
                        className="w-7 h-7 rounded flex items-center justify-center text-[var(--cm-text-muted)] hover:text-[#dc2626] hover:bg-[var(--cm-surface-hover)]"
                      >
                        <CmTrashIcon size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-[var(--cm-border)] bg-[var(--cm-surface-muted)]/60 flex items-center justify-between gap-2 shrink-0">
          {snapshots.length > 0 ? (
            confirmClear ? (
              <div className="flex items-center gap-2">
                <span className="text-[11.5px] text-[#dc2626] font-medium">Clear all snapshots?</span>
                <button
                  type="button"
                  onClick={() => {
                    clearAllRecoverySnapshots();
                    setSnapshots([]);
                    setConfirmClear(false);
                  }}
                  className="h-7 px-2.5 rounded bg-[#dc2626] text-white text-[11px] font-medium"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="h-7 px-2.5 rounded border border-[var(--cm-border)] text-[11px]"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="h-8 px-3 rounded-md border border-[var(--cm-border)] text-[11.5px] text-[var(--cm-text-muted)] hover:text-[#dc2626] transition-colors whitespace-nowrap"
              >
                Clear All
              </button>
            )
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-4 rounded-md border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] text-[11.5px] font-medium hover:bg-[var(--cm-surface-hover)] whitespace-nowrap"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
