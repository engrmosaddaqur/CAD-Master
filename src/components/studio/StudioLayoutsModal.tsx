import React, { useEffect, useState } from 'react';
import {
  CmCheckIcon,
  CmCloseIcon,
  CmDisplayIcon,
  CmLayoutResetIcon,
  CmPanelsIcon,
  CmPlusIcon,
  CmSaveIcon,
  CmTrashIcon,
} from './StudioIcons';
import { StudioConfirmDialog } from './StudioConfirmDialog';
import {
  type CustomDockLayoutEntry,
  type StudioDockLayoutState,
  type StudioLayoutPresetId,
} from '../../engine/studioDocking';
import {
  captureCurrentWindowBounds,
  detectAvailableDisplays,
  getBasicDisplayList,
  loadPersistedWindowBounds,
  savePersistedWindowBounds,
  type DisplayInfo,
  type PersistedWindowBounds,
} from '../../engine/windowState';

interface StudioLayoutsModalProps {
  open: boolean;
  currentLayout: StudioDockLayoutState;
  savedLayouts: CustomDockLayoutEntry[];
  onClose: () => void;
  onSaveLayout: (name: string, existingId?: string) => void;
  onApplyLayout: (layout: StudioDockLayoutState, name: string) => void;
  onApplyPreset: (preset: StudioLayoutPresetId) => void;
  onRenameLayout: (id: string, newName: string) => void;
  onDeleteLayout: (id: string) => void;
  onResetDefault: () => void;
  onFitFloatingToScreen?: () => void;
  onArrangeFloatingWindows?: () => void;
}

const PRESETS: Array<{ id: StudioLayoutPresetId; label: string; desc: string }> = [
  { id: 'default', label: 'Studio Balanced', desc: 'Standard left and right docked engineering rails' },
  { id: 'minimal', label: 'Focus Canvas', desc: 'Maximized viewport with minimal chrome' },
  { id: 'engineering', label: 'Engineering Suite', desc: 'Expanded properties, layers, and command history' },
  { id: 'floating', label: 'Floating Palettes', desc: 'Undocked movable tool windows over full canvas' },
];

export const StudioLayoutsModal: React.FC<StudioLayoutsModalProps> = ({
  open,
  currentLayout,
  savedLayouts,
  onClose,
  onSaveLayout,
  onApplyLayout,
  onApplyPreset,
  onRenameLayout,
  onDeleteLayout,
  onResetDefault,
  onFitFloatingToScreen,
  onArrangeFloatingWindows,
}) => {
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [displays, setDisplays] = useState<DisplayInfo[]>(() => getBasicDisplayList());
  const [displaySource, setDisplaySource] = useState<'basic' | 'screen-details'>('basic');
  const [detectingDisplays, setDetectingDisplays] = useState(false);
  const [savedBounds, setSavedBounds] = useState<PersistedWindowBounds | null>(null);
  const [boundsFeedback, setBoundsFeedback] = useState<string | null>(null);
  const [viewportInfo, setViewportInfo] = useState<{ w: number; h: number; dpr: number }>({
    w: 1440,
    h: 900,
    dpr: 1,
  });

  useEffect(() => {
    if (!open) return;
    setViewportInfo({
      w: typeof window !== 'undefined' ? window.innerWidth : 1440,
      h: typeof window !== 'undefined' ? window.innerHeight : 900,
      dpr: typeof window !== 'undefined' ? Number(window.devicePixelRatio.toFixed(2)) : 1,
    });
    setDisplays(getBasicDisplayList());
    setSavedBounds(loadPersistedWindowBounds());
    setBoundsFeedback(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmResetOpen) {
          setConfirmResetOpen(false);
        } else if (editingId) {
          setEditingId(null);
        } else if (confirmDeleteId) {
          setConfirmDeleteId(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, editingId, confirmDeleteId, confirmResetOpen, onClose]);

  const handleDetectDisplays = async () => {
    setDetectingDisplays(true);
    try {
      const res = await detectAvailableDisplays();
      setDisplays(res.displays);
      setDisplaySource(res.source);
      setBoundsFeedback(
        res.source === 'screen-details'
          ? `Detected ${res.displays.length} display${res.displays.length === 1 ? '' : 's'}.`
          : 'Showing active display (multi-screen API unavailable or not granted).'
      );
    } finally {
      setDetectingDisplays(false);
    }
  };

  const handleSaveWindowBounds = () => {
    const snap = captureCurrentWindowBounds();
    const ok = savePersistedWindowBounds(snap);
    if (ok) {
      setSavedBounds(snap);
      setBoundsFeedback(`Saved window bounds (${snap.width}×${snap.height} at ${snap.devicePixelRatio}x DPI).`);
    }
  };

  if (!open) return null;

  const visibleCount = Object.values(currentLayout.items).filter((i) => i.visible).length;
  const floatingCount = Object.values(currentLayout.items).filter((i) => i.visible && i.dock === 'float').length;
  const autoHideCount = Object.values(currentLayout.items).filter((i) => i.visible && i.autoHide).length;

  const handleSaveNew = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onSaveLayout(trimmed);
    setNewName('');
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
        aria-label="Workspace Layouts Manager"
        className="w-full max-w-xl max-h-[84vh] flex flex-col rounded-xl border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] text-[var(--cm-text)] shadow-[var(--cm-shadow)] overflow-hidden cad-anim-window"
      >
        <div className="h-11 px-4 flex items-center justify-between gap-2 border-b border-[var(--cm-border)] bg-[var(--cm-surface-muted)]/70 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <CmPanelsIcon size={15} className="text-[var(--cm-cyan)] shrink-0" />
            <h2 className="text-[13px] font-semibold tracking-tight truncate">
              Workspace Layouts
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Workspace Layouts"
            className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors"
          >
            <CmCloseIcon size={14} />
          </button>
        </div>

        <div className="p-4 space-y-5 overflow-y-auto cad-scroll flex-1 min-h-0">
          {/* Save Current Layout Form */}
          <section className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-[12px] font-semibold text-[var(--cm-text)]">
                Save Current Arrangement
              </h3>
              <span className="text-[11px] text-[var(--cm-text-subtle)] tabular-nums">
                {visibleCount} visible · {floatingCount} floating · {autoHideCount} auto-hide
              </span>
            </div>
            <form onSubmit={handleSaveNew} className="flex items-center gap-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Layout name (e.g. Dual Monitor Civil)"
                maxLength={64}
                className="flex-1 h-8 px-2.5 rounded-md border border-[var(--cm-border-strong)] bg-[var(--cm-surface-muted)] text-[12px] text-[var(--cm-text)] placeholder:text-[var(--cm-text-subtle)] focus:outline-none focus:border-[var(--cm-accent)]"
              />
              <button
                type="submit"
                disabled={!newName.trim()}
                className="h-8 px-3 rounded-md bg-[var(--cm-accent)] text-[var(--cm-accent-fg)] text-[12px] font-medium flex items-center gap-1.5 disabled:opacity-40 hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
              >
                <CmPlusIcon size={13} />
                <span>Save Layout</span>
              </button>
            </form>
            <p className="text-[11px] text-[var(--cm-text-subtle)] tabular-nums">
              Captures dock zones, split rail widths, floating bounds, tab groups, and panel collapse states. Viewport: {viewportInfo.w}×{viewportInfo.h} ({viewportInfo.dpr}x DPI).
            </p>
          </section>

          <hr className="border-[var(--cm-border)]" />

          {/* Custom Saved Layouts */}
          <section className="space-y-2">
            <h3 className="text-[12px] font-semibold text-[var(--cm-text)]">
              Saved Custom Layouts
            </h3>
            {savedLayouts.length === 0 ? (
              <p className="py-4 text-center text-[12px] text-[var(--cm-text-subtle)] border border-dashed border-[var(--cm-border)] rounded-lg">
                No custom layouts saved yet. Enter a name above to snapshot your current workspace.
              </p>
            ) : (
              <div className="divide-y divide-[var(--cm-border)] border border-[var(--cm-border)] rounded-lg overflow-hidden">
                {savedLayouts.map((entry) => {
                  const isEditing = editingId === entry.id;
                  const isConfirmingDelete = confirmDeleteId === entry.id;
                  const updatedLabel = new Date(entry.updatedAt).toLocaleString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <div
                      key={entry.id}
                      className="px-3 py-2 flex items-center justify-between gap-2 bg-[var(--cm-surface-solid)] hover:bg-[var(--cm-surface-hover)]/60 transition-colors"
                    >
                      {isEditing ? (
                        <form
                          className="flex-1 flex items-center gap-1.5 min-w-0"
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (editingName.trim()) onRenameLayout(entry.id, editingName.trim());
                            setEditingId(null);
                          }}
                        >
                          <input
                            type="text"
                            autoFocus
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            maxLength={64}
                            className="flex-1 h-7 px-2 rounded border border-[var(--cm-accent)] bg-[var(--cm-surface-muted)] text-[12px] focus:outline-none"
                          />
                          <button
                            type="submit"
                            className="h-7 px-2 rounded bg-[var(--cm-accent)] text-[var(--cm-accent-fg)] text-[11px] font-medium"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="h-7 px-2 rounded border border-[var(--cm-border)] text-[11px]"
                          >
                            Cancel
                          </button>
                        </form>
                      ) : (
                        <>
                          <div className="min-w-0 flex-1">
                            <div className="text-[12px] font-medium truncate">{entry.name}</div>
                            <div className="text-[11px] text-[var(--cm-text-subtle)] tabular-nums">
                              Updated {updatedLabel} · Left {Math.round(entry.layout.leftRailWidth)}px · Right {Math.round(entry.layout.rightRailWidth)}px
                            </div>
                          </div>

                          {isConfirmingDelete ? (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteLayout(entry.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="h-7 px-2 rounded bg-[#dc2626] text-white text-[11px] font-medium whitespace-nowrap"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="h-7 px-2 rounded border border-[var(--cm-border)] text-[11px] whitespace-nowrap"
                              >
                                Keep
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  onApplyLayout(entry.layout, entry.name);
                                  onClose();
                                }}
                                className="h-7 px-2.5 rounded border border-[var(--cm-border-strong)] bg-[var(--cm-surface-muted)] hover:border-[var(--cm-accent)] hover:text-[var(--cm-accent)] text-[11px] font-medium transition-colors whitespace-nowrap"
                              >
                                Apply
                              </button>
                              <button
                                type="button"
                                title="Overwrite with current workspace"
                                aria-label={`Overwrite ${entry.name}`}
                                onClick={() => onSaveLayout(entry.name, entry.id)}
                                className="w-7 h-7 rounded flex items-center justify-center text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]"
                              >
                                <CmSaveIcon size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingId(entry.id);
                                  setEditingName(entry.name);
                                }}
                                className="h-7 px-2 rounded text-[11px] text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]"
                              >
                                Rename
                              </button>
                              <button
                                type="button"
                                title="Delete layout"
                                aria-label={`Delete ${entry.name}`}
                                onClick={() => setConfirmDeleteId(entry.id)}
                                className="w-7 h-7 rounded flex items-center justify-center text-[var(--cm-text-muted)] hover:text-[#dc2626] hover:bg-[var(--cm-surface-hover)]"
                              >
                                <CmTrashIcon size={13} />
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <hr className="border-[var(--cm-border)]" />

          {/* Built-in Presets */}
          <section className="space-y-2">
            <h3 className="text-[12px] font-semibold text-[var(--cm-text)]">
              Built-in Presets
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PRESETS.map((preset) => {
                const isActive = currentLayout.activePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onApplyPreset(preset.id)}
                    className={`p-2.5 text-left rounded-lg border transition-colors ${
                      isActive
                        ? 'border-[var(--cm-accent)] bg-[var(--cm-accent-soft)]'
                        : 'border-[var(--cm-border)] hover:border-[var(--cm-border-strong)] hover:bg-[var(--cm-surface-hover)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-semibold">{preset.label}</span>
                      {isActive && <CmCheckIcon size={13} className="text-[var(--cm-accent)] shrink-0" />}
                    </div>
                    <p className="text-[11px] text-[var(--cm-text-subtle)] mt-0.5 leading-snug">
                      {preset.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          <hr className="border-[var(--cm-border)]" />

          {/* Multi-Monitor & Window Recovery */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <CmDisplayIcon size={14} className="text-[var(--cm-cyan)]" />
                <h3 className="text-[12px] font-semibold text-[var(--cm-text)]">
                  Displays &amp; Window Recovery
                </h3>
              </div>
              <button
                type="button"
                disabled={detectingDisplays}
                onClick={() => void handleDetectDisplays()}
                className="h-7 px-2.5 rounded-md border border-[var(--cm-border-strong)] bg-[var(--cm-surface-muted)] hover:border-[var(--cm-accent)] hover:text-[var(--cm-accent)] text-[11px] font-medium transition-colors disabled:opacity-50"
              >
                {detectingDisplays ? 'Detecting…' : 'Detect Displays'}
              </button>
            </div>

            <div className="divide-y divide-[var(--cm-border)] border border-[var(--cm-border)] rounded-lg overflow-hidden">
              {displays.map((d) => (
                <div
                  key={d.id}
                  className="px-3 py-2 flex items-center justify-between gap-2 text-[11.5px] bg-[var(--cm-surface-solid)]"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-[var(--cm-text)] truncate">{d.label}</div>
                    <div className="text-[10.5px] text-[var(--cm-text-subtle)] tabular-nums">
                      {d.width}×{d.height} · Available {d.availWidth}×{d.availHeight} · {d.devicePixelRatio}x DPI
                    </div>
                  </div>
                  <span className="text-[10px] font-mono-cad uppercase px-1.5 py-0.5 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] text-[var(--cm-text-subtle)] shrink-0">
                    {d.isCurrent ? 'Active' : d.isPrimary ? 'Primary' : 'Extended'}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onFitFloatingToScreen && (
                <button
                  type="button"
                  onClick={() => {
                    onFitFloatingToScreen();
                    setBoundsFeedback('Fitted floating windows within the active screen bounds.');
                  }}
                  className="h-7 px-2.5 rounded-md border border-[var(--cm-border-strong)] bg-[var(--cm-surface-muted)] hover:border-[var(--cm-accent)] hover:text-[var(--cm-accent)] text-[11px] font-medium transition-colors"
                >
                  Fit Floating to Screen
                </button>
              )}
              {onArrangeFloatingWindows && (
                <button
                  type="button"
                  onClick={() => {
                    onArrangeFloatingWindows();
                    setBoundsFeedback('Arranged visible floating windows cleanly on screen.');
                  }}
                  className="h-7 px-2.5 rounded-md border border-[var(--cm-border-strong)] bg-[var(--cm-surface-muted)] hover:border-[var(--cm-accent)] hover:text-[var(--cm-accent)] text-[11px] font-medium transition-colors"
                >
                  Arrange Floating Windows
                </button>
              )}
              <button
                type="button"
                onClick={handleSaveWindowBounds}
                className="h-7 px-2.5 rounded-md border border-[var(--cm-border-strong)] bg-[var(--cm-surface-muted)] hover:border-[var(--cm-accent)] hover:text-[var(--cm-accent)] text-[11px] font-medium transition-colors"
              >
                Save Window Bounds
              </button>
            </div>

            <p className="text-[11px] text-[var(--cm-text-subtle)] tabular-nums">
              {boundsFeedback ||
                (savedBounds
                  ? `Remembered bounds: ${savedBounds.width}×${savedBounds.height} (${savedBounds.devicePixelRatio}x DPI) · Source: ${displaySource === 'screen-details' ? 'Multi-Display API' : 'Active Screen'}`
                  : 'Window dimensions and floating panel positions are automatically remembered and clamped on resize.')}
            </p>
          </section>
        </div>

        <div className="px-4 py-2.5 border-t border-[var(--cm-border)] bg-[var(--cm-surface-muted)]/60 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="h-8 px-3 rounded-md border border-[var(--cm-border)] text-[11.5px] font-medium text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <CmLayoutResetIcon size={13} />
            <span>Reset to Default</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-4 rounded-md bg-[var(--cm-surface-solid)] border border-[var(--cm-border-strong)] text-[11.5px] font-medium hover:bg-[var(--cm-surface-hover)] transition-colors whitespace-nowrap"
          >
            Close
          </button>
        </div>
      </div>

      <StudioConfirmDialog
        open={confirmResetOpen}
        variant="warning"
        title="Reset Workspace Layout"
        message="Restore all toolbars, panels, split rail sizes, and floating windows to the default studio arrangement? Your saved custom layouts will not be deleted."
        confirmLabel="Reset Layout"
        cancelLabel="Keep Current"
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={() => {
          setConfirmResetOpen(false);
          onResetDefault();
        }}
      />
    </div>
  );
};
