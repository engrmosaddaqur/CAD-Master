import React, { useEffect, useMemo, useState } from 'react';
import {
  CmCloseIcon,
  CmCommandKeyIcon,
  CmLayoutResetIcon,
  CmSearchIcon,
} from './StudioIcons';
import {
  SHORTCUT_CATEGORY_LABELS,
  detectShortcutConflicts,
  loadCustomShortcuts,
  normalizeShortcutCombo,
  resetShortcutsToDefault,
  saveCustomShortcuts,
  type CustomShortcutEntry,
  type ShortcutCategory,
} from '../../engine/macroShortcuts';

interface StudioShortcutsModalProps {
  open: boolean;
  onClose: () => void;
  onShortcutsChanged?: (entries: CustomShortcutEntry[]) => void;
}

const CATEGORY_ORDER: ShortcutCategory[] = [
  'panels',
  'draw',
  'modify',
  'annotate',
  'measure',
  'view',
  '3d',
  'aids',
  'file',
];

export const StudioShortcutsModal: React.FC<StudioShortcutsModalProps> = ({
  open,
  onClose,
  onShortcutsChanged,
}) => {
  const [entries, setEntries] = useState<CustomShortcutEntry[]>(() => loadCustomShortcuts());
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<'all' | ShortcutCategory>('all');
  const [recordingId, setRecordingId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setRecordingId(null);
      return;
    }
    setEntries(loadCustomShortcuts());
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (recordingId) {
        e.preventDefault();
        e.stopPropagation();
        if (e.key === 'Escape') {
          setRecordingId(null);
          return;
        }
        if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) {
          return;
        }
        const parts: string[] = [];
        if (e.ctrlKey) parts.push('Ctrl');
        if (e.altKey) parts.push('Alt');
        if (e.shiftKey) parts.push('Shift');
        if (e.metaKey) parts.push('Cmd');
        const keyLabel = e.key === ' ' ? 'SPACE' : e.key.toUpperCase();
        parts.push(keyLabel);
        const combo = normalizeShortcutCombo(parts.join('+'));
        setEntries((prev) => {
          const next = prev.map((item) =>
            item.actionId === recordingId ? { ...item, shortcut: combo } : item
          );
          saveCustomShortcuts(next);
          onShortcutsChanged?.(next);
          return next;
        });
        setRecordingId(null);
        return;
      }
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, recordingId, onClose, onShortcutsChanged]);

  const conflicts = useMemo(() => detectShortcutConflicts(entries), [entries]);
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: entries.length };
    for (const e of entries) {
      const cat = e.category ?? 'file';
      counts[cat] = (counts[cat] ?? 0) + 1;
    }
    return counts;
  }, [entries]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      if (activeCategory !== 'all' && (e.category ?? 'file') !== activeCategory) {
        return false;
      }
      if (!q) return true;
      return (
        e.label.toLowerCase().includes(q) ||
        e.command.toLowerCase().includes(q) ||
        e.shortcut.toLowerCase().includes(q) ||
        (e.category && SHORTCUT_CATEGORY_LABELS[e.category].toLowerCase().includes(q))
      );
    });
  }, [entries, query, activeCategory]);

  if (!open) return null;

  const updateShortcut = (actionId: string, rawValue: string) => {
    const next = entries.map((item) =>
      item.actionId === actionId ? { ...item, shortcut: rawValue } : item
    );
    setEntries(next);
    saveCustomShortcuts(next);
    onShortcutsChanged?.(next);
  };

  const handleResetAll = () => {
    const fresh = resetShortcutsToDefault();
    setEntries(fresh);
    setRecordingId(null);
    onShortcutsChanged?.(fresh);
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
        aria-label="Keyboard Shortcut Manager"
        className="w-full max-w-2xl max-h-[84vh] flex flex-col rounded-xl border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] text-[var(--cm-text)] shadow-[var(--cm-shadow)] overflow-hidden cad-anim-window"
      >
        <div className="h-11 px-4 flex items-center justify-between gap-2 border-b border-[var(--cm-border)] bg-[var(--cm-surface-muted)]/70 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <CmCommandKeyIcon size={15} className="text-[var(--cm-cyan)] shrink-0" />
            <h2 className="text-[13px] font-semibold tracking-tight truncate">
              Keyboard Shortcuts & AutoCAD Aliases
            </h2>
            <span className="text-[11px] font-mono-cad text-[var(--cm-text-subtle)] shrink-0">
              {entries.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Keyboard Shortcut Manager"
            className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]"
          >
            <CmCloseIcon size={14} />
          </button>
        </div>

        <div className="px-3.5 pt-3 pb-2.5 border-b border-[var(--cm-border)] flex flex-col gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <CmSearchIcon
                size={13}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--cm-text-subtle)] pointer-events-none"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search tool, panel, command, or alias (e.g. LA, TR, Ctrl+1)..."
                className="w-full h-8 pl-8 pr-2.5 rounded-md border border-[var(--cm-border-strong)] bg-[var(--cm-surface-muted)] text-[12px] focus:outline-none focus:border-[var(--cm-accent)]"
              />
            </div>
            {conflicts.size > 0 && (
              <span className="text-[11px] font-medium text-[#d97706] whitespace-nowrap shrink-0">
                {conflicts.size} conflict{conflicts.size === 1 ? '' : 's'}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setActiveCategory('all')}
              className={`h-6 px-2.5 rounded text-[11px] font-medium whitespace-nowrap transition-colors ${
                activeCategory === 'all'
                  ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-cyan)]'
                  : 'text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
              }`}
            >
              All ({categoryCounts.all ?? 0})
            </button>
            {CATEGORY_ORDER.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`h-6 px-2.5 rounded text-[11px] font-medium whitespace-nowrap transition-colors ${
                  activeCategory === cat
                    ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-cyan)]'
                    : 'text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
                }`}
              >
                {SHORTCUT_CATEGORY_LABELS[cat]} ({categoryCounts[cat] ?? 0})
              </button>
            ))}
          </div>
          <p className="text-[10.5px] text-[var(--cm-text-subtle)] leading-snug">
            Hotkeys (<span className="font-mono-cad">Ctrl+1..7</span>, <span className="font-mono-cad">F1–F12</span>) fire immediately. AutoCAD aliases (<span className="font-mono-cad">L</span>, <span className="font-mono-cad">PL</span>, <span className="font-mono-cad">TR</span>, <span className="font-mono-cad">LA</span>) run from the canvas or Command Line with <span className="font-mono-cad">Space/Enter</span>.
          </p>
        </div>

        <div className="flex-1 overflow-y-auto cad-scroll min-h-0">
          {filtered.length === 0 ? (
            <p className="p-6 text-center text-[12px] text-[var(--cm-text-subtle)]">
              No shortcuts match &ldquo;{query}&rdquo;.
            </p>
          ) : (
            <table className="w-full border-collapse text-[12px]">
              <thead className="sticky top-0 bg-[var(--cm-surface-muted)] border-b border-[var(--cm-border)] text-left text-[11px] text-[var(--cm-text-subtle)] z-10">
                <tr>
                  <th className="py-2 px-3.5 font-medium">Action</th>
                  <th className="py-2 px-2 font-medium">Command</th>
                  <th className="py-2 px-2 font-medium">Type</th>
                  <th className="py-2 px-3.5 font-medium text-right">Shortcut / Alias</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--cm-border)]">
                {filtered.map((entry) => {
                  const rowConflicts = conflicts.get(entry.actionId);
                  const isRecording = recordingId === entry.actionId;
                  const isAlias = entry.kind === 'alias' || !entry.shortcut.includes('+');
                  return (
                    <tr
                      key={entry.actionId}
                      className="hover:bg-[var(--cm-surface-hover)]/50 transition-colors"
                    >
                      <td className="py-1.5 px-3.5">
                        <div className="font-medium text-[var(--cm-text)]">{entry.label}</div>
                        {rowConflicts && (
                          <div className="text-[10.5px] text-[#d97706]">
                            Conflicts with: {rowConflicts.join(', ')}
                          </div>
                        )}
                      </td>
                      <td className="py-1.5 px-2 font-mono-cad text-[11px] text-[var(--cm-text-subtle)]">
                        {entry.command}
                      </td>
                      <td className="py-1.5 px-2">
                        <span className="text-[10.5px] font-medium text-[var(--cm-text-muted)]">
                          {isAlias && entry.kind === 'alias' ? 'Alias' : 'Hotkey'}
                        </span>
                      </td>
                      <td className="py-1.5 px-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <input
                            type="text"
                            value={entry.shortcut}
                            aria-label={`Shortcut for ${entry.label}`}
                            onChange={(e) => updateShortcut(entry.actionId, e.target.value)}
                            className={`w-24 h-7 px-2 rounded border font-mono-cad text-[11px] text-center focus:outline-none ${
                              rowConflicts
                                ? 'border-[#d97706] bg-[#d97706]/10'
                                : 'border-[var(--cm-border-strong)] bg-[var(--cm-surface-muted)] focus:border-[var(--cm-accent)]'
                            }`}
                          />
                          <button
                            type="button"
                            onClick={() => setRecordingId(isRecording ? null : entry.actionId)}
                            className={`h-7 px-2 rounded border text-[11px] whitespace-nowrap transition-colors ${
                              isRecording
                                ? 'border-[var(--cm-accent)] bg-[var(--cm-accent)] text-[var(--cm-accent-fg)] font-medium'
                                : 'border-[var(--cm-border)] text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
                            }`}
                          >
                            {isRecording ? 'Press key...' : 'Record'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-[var(--cm-border)] bg-[var(--cm-surface-muted)]/60 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={handleResetAll}
            className="h-8 px-3 rounded-md border border-[var(--cm-border)] text-[11.5px] font-medium text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] flex items-center gap-1.5 whitespace-nowrap"
          >
            <CmLayoutResetIcon size={13} />
            <span>Reset Defaults</span>
          </button>
          <span className="hidden sm:inline text-[11px] text-[var(--cm-text-subtle)]">
            Changes save automatically
          </span>
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-4 rounded-md bg-[var(--cm-surface-solid)] border border-[var(--cm-border-strong)] text-[11.5px] font-medium hover:bg-[var(--cm-surface-hover)] whitespace-nowrap"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
