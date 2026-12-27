import React, { useEffect, useRef } from 'react';
import {
  CmCheckIcon,
  CmDockBottomIcon,
  CmDockLeftIcon,
  CmDockRightIcon,
  CmDockTopIcon,
  CmFloatWindowIcon,
  CmLockIcon,
  CmUnlockIcon,
} from './StudioIcons';
import {
  STUDIO_DOCK_CATALOG,
  STUDIO_DOCK_META_MAP,
  type StudioDockItemId,
  type StudioDockLayoutState,
  type StudioDockZone,
} from '../../engine/studioDocking';
import type { CadCommandId } from '../../engine/commands';
import type { StudioDrawOrderKey, StudioToolbarPresetId } from './StudioDockToolbars';

export interface ToolbarContextMenuState {
  x: number;
  y: number;
  toolbarId: StudioDockItemId;
}

export const StudioToolbarContextMenu: React.FC<{
  state: ToolbarContextMenuState | null;
  layout: StudioDockLayoutState;
  onClose: () => void;
  onToggleToolbar: (id: StudioDockItemId) => void;
  onApplyPreset: (preset: StudioToolbarPresetId) => void;
  onDockChange: (id: StudioDockItemId, dock: StudioDockZone) => void;
  onToggleCollapse: (id: StudioDockItemId) => void;
  onToggleLock: () => void;
}> = ({
  state,
  layout,
  onClose,
  onToggleToolbar,
  onApplyPreset,
  onDockChange,
  onToggleCollapse,
  onToggleLock,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!state) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [state, onClose]);

  if (!state) return null;

  const meta = STUDIO_DOCK_META_MAP[state.toolbarId];
  const itemState = layout.items[state.toolbarId];
  const toolbars = STUDIO_DOCK_CATALOG.filter((m) => m.kind === 'toolbar');
  const maxX = typeof window !== 'undefined' ? window.innerWidth - 260 : 800;
  const maxY = typeof window !== 'undefined' ? window.innerHeight - 460 : 400;
  const left = Math.max(8, Math.min(state.x, maxX));
  const top = Math.max(8, Math.min(state.y, maxY));

  const dockOptions: Array<{
    zone: StudioDockZone;
    label: string;
    icon: React.FC<{ size?: number; className?: string }>;
  }> = [
    { zone: 'top', label: 'Top', icon: CmDockTopIcon },
    { zone: 'bottom', label: 'Bottom', icon: CmDockBottomIcon },
    { zone: 'left', label: 'Left', icon: CmDockLeftIcon },
    { zone: 'right', label: 'Right', icon: CmDockRightIcon },
    { zone: 'float', label: 'Float', icon: CmFloatWindowIcon },
  ];

  return (
    <div
      ref={ref}
      role="menu"
      aria-label="Universal Toolbar Menu"
      style={{ left, top }}
      onContextMenu={(e) => e.preventDefault()}
      className="fixed z-[165] w-60 max-h-[82vh] overflow-y-auto cad-scroll rounded-lg border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] shadow-2xl py-1 text-[11px] text-[var(--cm-text)] cad-anim-menu"
    >
      <div className="px-2.5 py-1 border-b border-[var(--cm-border)] flex items-center justify-between gap-2">
        <span className="font-semibold truncate">{meta.title}</span>
        <span className="text-[9.5px] font-mono-cad uppercase text-[var(--cm-text-subtle)] shrink-0">
          {itemState.dock}
        </span>
      </div>

      {/* Quick dock actions for the right-clicked toolbar */}
      <div className="px-2 py-1.5 border-b border-[var(--cm-border)] space-y-1">
        <div className="text-[9.5px] font-semibold uppercase tracking-wider text-[var(--cm-text-subtle)] px-0.5">
          Dock Position
        </div>
        <div className="grid grid-cols-5 gap-0.5">
          {dockOptions.map((opt) => {
            const Icon = opt.icon;
            const active = itemState.dock === opt.zone;
            return (
              <button
                key={opt.zone}
                type="button"
                title={`Dock ${opt.label}`}
                onClick={() => {
                  onDockChange(state.toolbarId, opt.zone);
                  onClose();
                }}
                className={`h-7 rounded flex items-center justify-center transition ${
                  active
                    ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-cyan)]'
                    : 'text-[var(--cm-text-muted)] hover:bg-[var(--cm-surface-hover)] hover:text-[var(--cm-text)]'
                }`}
              >
                <Icon size={12} />
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-1 pt-0.5">
          <button
            type="button"
            onClick={() => {
              onToggleCollapse(state.toolbarId);
              onClose();
            }}
            className="flex-1 px-2 py-1 rounded text-[10.5px] border border-[var(--cm-border)] hover:bg-[var(--cm-surface-hover)]"
          >
            {itemState.collapsed ? 'Expand' : 'Collapse'}
          </button>
          <button
            type="button"
            onClick={() => {
              onToggleToolbar(state.toolbarId);
              onClose();
            }}
            className="flex-1 px-2 py-1 rounded text-[10.5px] border border-[var(--cm-border)] text-rose-400 hover:bg-rose-500/10"
          >
            Hide Toolbar
          </button>
        </div>
      </div>

      {/* Quick Presets */}
      <div className="px-2 py-1 border-b border-[var(--cm-border)]">
        <div className="text-[9.5px] font-semibold uppercase tracking-wider text-[var(--cm-text-subtle)] px-0.5 mb-1">
          Toolbar Presets
        </div>
        <div className="grid grid-cols-2 gap-1">
          {(
            [
              { id: 'core', label: 'Core Set' },
              { id: 'all', label: 'Show All (20)' },
              { id: 'dynamic_only', label: 'Dynamic Only' },
              { id: 'minimal', label: 'Minimal' },
            ] as Array<{ id: StudioToolbarPresetId; label: string }>
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                onApplyPreset(p.id);
                onClose();
              }}
              className="px-2 py-1 rounded text-[10px] border border-[var(--cm-border)] hover:bg-[var(--cm-surface-hover)] text-left truncate"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* All 20 Universal Toolbars */}
      <div className="py-1">
        <div className="px-2.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-[var(--cm-text-subtle)]">
          Universal Toolbars ({toolbars.length})
        </div>
        {toolbars.map((tb) => {
          const checked = layout.items[tb.id]?.visible;
          return (
            <button
              key={tb.id}
              type="button"
              role="menuitemcheckbox"
              aria-checked={checked}
              onClick={() => onToggleToolbar(tb.id)}
              className="w-full px-2.5 py-1 flex items-center justify-between gap-2 text-left hover:bg-[var(--cm-surface-hover)] transition-colors"
            >
              <span className="flex items-center gap-2 min-w-0">
                <span className="w-3.5 h-3.5 flex items-center justify-center shrink-0 text-[var(--cm-cyan)]">
                  {checked ? <CmCheckIcon size={11} /> : null}
                </span>
                <span className="truncate">{tb.title}</span>
              </span>
              <span className="text-[9px] font-mono-cad uppercase text-[var(--cm-text-subtle)] shrink-0">
                {layout.items[tb.id].dock}
              </span>
            </button>
          );
        })}
      </div>

      <div className="border-t border-[var(--cm-border)] pt-1 mt-0.5">
        <button
          type="button"
          onClick={() => {
            onToggleLock();
            onClose();
          }}
          className="w-full px-2.5 py-1.5 flex items-center gap-2 text-left hover:bg-[var(--cm-surface-hover)]"
        >
          {layout.locked ? <CmUnlockIcon size={12} /> : <CmLockIcon size={12} />}
          <span>{layout.locked ? 'Unlock Toolbars & Panels' : 'Lock Toolbars & Panels'}</span>
        </button>
      </div>
    </div>
  );
};

export interface StudioContextMenuActionProps {
  visible: boolean;
  activeCommandId: CadCommandId | null;
  lastCommandId: CadCommandId;
  recentCommands: CadCommandId[];
  selectedCount: number;
  canUndo: boolean;
  canRedo: boolean;
  canCloseChain?: boolean;
  gridOn: boolean;
  orthoOn: boolean;
  polarOn: boolean;
  osnapOn: boolean;
  onClose: () => void;
  onRunCommand: (cmd: CadCommandId) => void;
  onFinishCommand: () => void;
  onCloseChain: () => void;
  onCancelCommand: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleSetting: (key: 'grid' | 'ortho' | 'polar' | 'osnap') => void;
  onApplyDrawOrder: (mode: StudioDrawOrderKey) => void;
  onOpenOptions: () => void;
  onOpenProperties: () => void;
}

/**
 * Compact universal quick-actions block embedded inside the canvas right-click menu.
 * Covers Recent Commands, OSNAP overrides, Quick Draw, Draw Order, Clipboard, and Drafting toggles.
 */
export const StudioUniversalContextExtras: React.FC<StudioContextMenuActionProps> = ({
  visible,
  activeCommandId,
  lastCommandId,
  recentCommands,
  selectedCount,
  canUndo,
  canRedo,
  canCloseChain,
  gridOn,
  orthoOn,
  polarOn,
  osnapOn,
  onClose,
  onRunCommand,
  onFinishCommand,
  onCloseChain,
  onCancelCommand,
  onUndo,
  onRedo,
  onToggleSetting,
  onApplyDrawOrder,
  onOpenOptions,
  onOpenProperties,
}) => {
  if (!visible) return null;

  const recentUnique = recentCommands.filter((c) => c !== lastCommandId).slice(0, 5);

  const chipBtn =
    'px-1.5 py-0.5 rounded border border-[#23416b] bg-[#0e2036] hover:bg-[#132844] text-[10px] text-[#e2e8f0] transition-colors truncate';

  return (
    <div className="border-t border-[#1b3456] mt-1 pt-1 space-y-1">
      {/* Active Command Controls */}
      {activeCommandId && (
        <div className="px-2 pb-1 space-y-1 border-b border-[#1b3456]">
          <div className="text-[9.5px] font-semibold uppercase tracking-wider text-[#38bdf8]">
            Active: {activeCommandId}
          </div>
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => {
                onClose();
                onFinishCommand();
              }}
              className={`${chipBtn} border-[#38bdf8]/50 text-[#38bdf8]`}
            >
              Enter / Finish
            </button>
            {canCloseChain && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onCloseChain();
                }}
                className={chipBtn}
              >
                Close (C)
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                onCancelCommand();
              }}
              className={`${chipBtn} text-rose-300 border-rose-500/40`}
            >
              Cancel (Esc)
            </button>
          </div>
        </div>
      )}

      {/* Undo / Redo & Clipboard */}
      <div className="px-2 flex items-center gap-1">
        <button
          type="button"
          disabled={!canUndo}
          onClick={() => {
            onClose();
            onUndo();
          }}
          className={`${chipBtn} flex-1 disabled:opacity-35`}
        >
          Undo
        </button>
        <button
          type="button"
          disabled={!canRedo}
          onClick={() => {
            onClose();
            onRedo();
          }}
          className={`${chipBtn} flex-1 disabled:opacity-35`}
        >
          Redo
        </button>
        <button
          type="button"
          onClick={() => {
            onClose();
            onRunCommand('PASTECLIP');
          }}
          className={`${chipBtn} flex-1`}
        >
          Paste
        </button>
      </div>

      {selectedCount > 0 && (
        <div className="px-2 flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              onClose();
              onRunCommand('CUTCLIP');
            }}
            className={`${chipBtn} flex-1`}
          >
            Cut
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onRunCommand('COPYCLIP');
            }}
            className={`${chipBtn} flex-1`}
          >
            Copy
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onRunCommand('SCALE');
            }}
            className={`${chipBtn} flex-1`}
          >
            Scale
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onRunCommand('MIRROR');
            }}
            className={`${chipBtn} flex-1`}
          >
            Mirror
          </button>
        </div>
      )}

      {/* Quick Draw Order (when objects selected) */}
      {selectedCount > 0 && (
        <div className="px-2 space-y-0.5">
          <div className="text-[9.5px] font-semibold uppercase tracking-wider text-[#94a3b8]">
            Draw Order
          </div>
          <div className="grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={() => {
                onClose();
                onApplyDrawOrder('front');
              }}
              className={chipBtn}
            >
              Bring to Front
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onApplyDrawOrder('back');
              }}
              className={chipBtn}
            >
              Send to Back
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onApplyDrawOrder('text_front');
              }}
              className={chipBtn}
            >
              Text to Front
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onApplyDrawOrder('hatch_back');
              }}
              className={chipBtn}
            >
              Hatch to Back
            </button>
          </div>
        </div>
      )}

      {/* Recent Commands */}
      {recentUnique.length > 0 && (
        <div className="px-2 space-y-0.5">
          <div className="text-[9.5px] font-semibold uppercase tracking-wider text-[#94a3b8]">
            Recent Commands
          </div>
          <div className="flex flex-wrap gap-1">
            {recentUnique.map((cmd) => (
              <button
                key={cmd}
                type="button"
                onClick={() => {
                  onClose();
                  onRunCommand(cmd);
                }}
                className={chipBtn}
              >
                {cmd}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Quick Zoom / Pan */}
      <div className="px-2 space-y-0.5">
        <div className="text-[9.5px] font-semibold uppercase tracking-wider text-[#94a3b8]">
          Pan & Zoom
        </div>
        <div className="grid grid-cols-4 gap-1">
          <button type="button" onClick={() => { onClose(); onRunCommand('PAN'); }} className={chipBtn}>Pan</button>
          <button type="button" onClick={() => { onClose(); onRunCommand('ZOOM_EXTENTS'); }} className={chipBtn}>Ext</button>
          <button type="button" onClick={() => { onClose(); onRunCommand('ZOOM_WINDOW'); }} className={chipBtn}>Win</button>
          <button type="button" onClick={() => { onClose(); onRunCommand('VIEW_PREV'); }} className={chipBtn}>Prev</button>
        </div>
      </div>

      {/* Quick Draw (when idle) */}
      {!activeCommandId && (
        <div className="px-2 space-y-0.5">
          <div className="text-[9.5px] font-semibold uppercase tracking-wider text-[#94a3b8]">
            Quick Draw
          </div>
          <div className="grid grid-cols-3 gap-1">
            <button type="button" onClick={() => { onClose(); onRunCommand('LINE'); }} className={chipBtn}>Line</button>
            <button type="button" onClick={() => { onClose(); onRunCommand('PLINE'); }} className={chipBtn}>PLine</button>
            <button type="button" onClick={() => { onClose(); onRunCommand('CIRCLE'); }} className={chipBtn}>Circle</button>
            <button type="button" onClick={() => { onClose(); onRunCommand('RECTANG'); }} className={chipBtn}>Rect</button>
            <button type="button" onClick={() => { onClose(); onRunCommand('TEXT'); }} className={chipBtn}>Text</button>
            <button type="button" onClick={() => { onClose(); onRunCommand('HATCH'); }} className={chipBtn}>Hatch</button>
          </div>
        </div>
      )}

      {/* Drafting Toggles */}
      <div className="px-2 space-y-0.5">
        <div className="text-[9.5px] font-semibold uppercase tracking-wider text-[#94a3b8]">
          Drafting Aids
        </div>
        <div className="grid grid-cols-4 gap-1">
          {(
            [
              { key: 'grid', label: 'Grid', on: gridOn },
              { key: 'ortho', label: 'Ortho', on: orthoOn },
              { key: 'polar', label: 'Polar', on: polarOn },
              { key: 'osnap', label: 'Snap', on: osnapOn },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => onToggleSetting(t.key)}
              className={`px-1 py-0.5 rounded border text-[9.5px] transition-colors ${
                t.on
                  ? 'border-[#38bdf8]/60 bg-[#0ea5e9]/20 text-[#7dd3fc]'
                  : 'border-[#23416b] bg-[#0e2036] text-[#94a3b8]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Properties & Options */}
      <div className="px-2 pb-1 flex items-center gap-1 pt-0.5">
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenProperties();
          }}
          className={`${chipBtn} flex-1`}
        >
          Properties
        </button>
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenOptions();
          }}
          className={`${chipBtn} flex-1`}
        >
          Options…
        </button>
      </div>
    </div>
  );
};
