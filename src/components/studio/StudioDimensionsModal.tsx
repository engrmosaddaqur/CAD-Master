import React, { useEffect } from 'react';
import { CmCloseIcon, CmLayoutResetIcon, CmPanelsIcon } from './StudioIcons';
import {
  STUDIO_DOCK_CATALOG,
  STUDIO_RAIL_LIMITS,
  createDefaultDockLayout,
  type StudioDockItemId,
  type StudioDockLayoutState,
  type StudioDockZone,
} from '../../engine/studioDocking';

interface StudioDimensionsModalProps {
  open: boolean;
  layout: StudioDockLayoutState;
  onClose: () => void;
  onSetRailSize: (rail: Exclude<StudioDockZone, 'float'>, px: number) => void;
  onSetItemDimensions: (
    id: StudioDockItemId,
    patch: { width?: number; height?: number; floatX?: number; floatY?: number; sizeWeight?: number }
  ) => void;
  onResetAllDimensions: () => void;
}

const RAIL_ORDER: Array<Exclude<StudioDockZone, 'float'>> = ['left', 'right', 'top', 'bottom'];

export const StudioDimensionsModal: React.FC<StudioDimensionsModalProps> = ({
  open,
  layout,
  onClose,
  onSetRailSize,
  onSetItemDimensions,
  onResetAllDimensions,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const defaultLayout = createDefaultDockLayout('default');
  const getRailValue = (rail: Exclude<StudioDockZone, 'float'>) =>
    rail === 'left'
      ? layout.leftRailWidth
      : rail === 'right'
        ? layout.rightRailWidth
        : rail === 'top'
          ? layout.topRailHeight
          : layout.bottomRailHeight;

  const getRailDefault = (rail: Exclude<StudioDockZone, 'float'>) =>
    rail === 'left'
      ? defaultLayout.leftRailWidth
      : rail === 'right'
        ? defaultLayout.rightRailWidth
        : rail === 'top'
          ? defaultLayout.topRailHeight
          : defaultLayout.bottomRailHeight;

  const visiblePanels = STUDIO_DOCK_CATALOG.filter(
    (m) => layout.items[m.id]?.visible
  );

  return (
    <div
      className="fixed inset-0 z-[220] flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px] cad-anim-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Panel Dimensions and Split Ratios"
        className="w-full max-w-lg max-h-[82vh] flex flex-col rounded-xl cm-surface-solid text-[var(--cm-text)] overflow-hidden cad-anim-window"
      >
        {/* Header */}
        <div className="h-10 px-3.5 flex items-center justify-between gap-2 border-b border-[var(--cm-border)] bg-[var(--cm-surface-muted)]/80 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <CmPanelsIcon size={15} className="text-[var(--cm-cyan)] shrink-0" />
            <h2 className="text-[12.5px] font-semibold tracking-tight truncate">
              Panel Dimensions &amp; Split Panes
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel dimensions dialog"
            className="w-6 h-6 flex items-center justify-center rounded text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]"
          >
            <CmCloseIcon size={12} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto cad-scroll p-3.5 space-y-4 text-[11.5px]">
          {/* Outer Dock Rail Dimensions */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-semibold text-[var(--cm-cyan)]">
                Dock Rail Dimensions
              </h3>
              <span className="text-[10px] text-[var(--cm-text-subtle)]">
                Drag splitters or type exact px
              </span>
            </div>

            <div className="space-y-2 rounded-lg border border-[var(--cm-border)] bg-[var(--cm-surface-muted)]/40 p-2.5">
              {RAIL_ORDER.map((rail) => {
                const { min, max, label } = STUDIO_RAIL_LIMITS[rail];
                const val = getRailValue(rail);
                const defVal = getRailDefault(rail);
                return (
                  <div
                    key={rail}
                    className="grid grid-cols-[128px_1fr_68px_46px] items-center gap-2"
                  >
                    <label
                      htmlFor={`rail-dim-${rail}`}
                      className="text-[11px] font-medium text-[var(--cm-text-muted)] truncate"
                    >
                      {label}
                    </label>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      step={2}
                      value={val}
                      onChange={(e) => onSetRailSize(rail, Number(e.target.value))}
                      className="w-full accent-[var(--cm-accent)] h-1.5 cursor-pointer"
                    />
                    <div className="flex items-center rounded border border-[var(--cm-border)] bg-[var(--cm-surface-solid)] px-1.5 h-6">
                      <input
                        id={`rail-dim-${rail}`}
                        type="number"
                        min={min}
                        max={max}
                        value={val}
                        onChange={(e) => onSetRailSize(rail, Number(e.target.value))}
                        className="w-full bg-transparent text-[11px] font-mono-cad tabular-nums text-right text-[var(--cm-text)] focus:outline-none"
                      />
                      <span className="text-[9.5px] text-[var(--cm-text-subtle)] ml-0.5">px</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSetRailSize(rail, defVal)}
                      title={`Reset ${label} to ${defVal}px`}
                      className="h-6 rounded border border-[var(--cm-border)] text-[10px] text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors"
                    >
                      Reset
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Visible Panels & Floating Windows */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-semibold text-[var(--cm-cyan)]">
                Visible Panels &amp; Split Ratios
              </h3>
              <span className="font-mono-cad text-[10px] tabular-nums text-[var(--cm-text-subtle)]">
                {visiblePanels.length} open
              </span>
            </div>

            <div className="space-y-1.5">
              {visiblePanels.map((meta) => {
                const st = layout.items[meta.id];
                const isFloat = st.dock === 'float';
                const weight = st.sizeWeight ?? 1;
                return (
                  <div
                    key={meta.id}
                    className="rounded-lg border border-[var(--cm-border)] bg-[var(--cm-surface-muted)]/35 p-2 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[var(--cm-text)] truncate">
                        {meta.title}
                      </span>
                      <span className="font-mono-cad text-[9.5px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-[var(--cm-accent-soft)] text-[var(--cm-cyan)] shrink-0">
                        {st.dock}
                      </span>
                    </div>

                    {isFloat ? (
                      <div className="grid grid-cols-4 gap-1.5">
                        <label className="flex flex-col gap-0.5">
                          <span className="text-[9.5px] text-[var(--cm-text-subtle)]">W (px)</span>
                          <input
                            type="number"
                            min={meta.minWidth}
                            max={960}
                            value={st.width}
                            onChange={(e) =>
                              onSetItemDimensions(meta.id, { width: Number(e.target.value) })
                            }
                            className="h-6 px-1.5 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-solid)] font-mono-cad text-[11px] tabular-nums text-[var(--cm-text)] focus:outline-none focus:border-[var(--cm-accent)]"
                          />
                        </label>
                        <label className="flex flex-col gap-0.5">
                          <span className="text-[9.5px] text-[var(--cm-text-subtle)]">H (px)</span>
                          <input
                            type="number"
                            min={meta.minHeight}
                            max={860}
                            value={st.height}
                            disabled={meta.kind === 'toolbar'}
                            onChange={(e) =>
                              onSetItemDimensions(meta.id, { height: Number(e.target.value) })
                            }
                            className="h-6 px-1.5 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-solid)] font-mono-cad text-[11px] tabular-nums text-[var(--cm-text)] focus:outline-none focus:border-[var(--cm-accent)] disabled:opacity-45"
                          />
                        </label>
                        <label className="flex flex-col gap-0.5">
                          <span className="text-[9.5px] text-[var(--cm-text-subtle)]">X (px)</span>
                          <input
                            type="number"
                            min={8}
                            value={st.floatX}
                            onChange={(e) =>
                              onSetItemDimensions(meta.id, { floatX: Number(e.target.value) })
                            }
                            className="h-6 px-1.5 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-solid)] font-mono-cad text-[11px] tabular-nums text-[var(--cm-text)] focus:outline-none focus:border-[var(--cm-accent)]"
                          />
                        </label>
                        <label className="flex flex-col gap-0.5">
                          <span className="text-[9.5px] text-[var(--cm-text-subtle)]">Y (px)</span>
                          <input
                            type="number"
                            min={8}
                            value={st.floatY}
                            onChange={(e) =>
                              onSetItemDimensions(meta.id, { floatY: Number(e.target.value) })
                            }
                            className="h-6 px-1.5 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-solid)] font-mono-cad text-[11px] tabular-nums text-[var(--cm-text)] focus:outline-none focus:border-[var(--cm-accent)]"
                          />
                        </label>
                      </div>
                    ) : meta.kind !== 'toolbar' ? (
                      <div className="grid grid-cols-[90px_1fr_54px] items-center gap-2">
                        <span className="text-[10.5px] text-[var(--cm-text-muted)]">Split Weight</span>
                        <input
                          type="range"
                          min={0.25}
                          max={4.5}
                          step={0.05}
                          value={weight}
                          onChange={(e) =>
                            onSetItemDimensions(meta.id, { sizeWeight: Number(e.target.value) })
                          }
                          className="w-full accent-[var(--cm-accent)] h-1.5 cursor-pointer"
                        />
                        <input
                          type="number"
                          min={0.25}
                          max={4.5}
                          step={0.1}
                          value={Number(weight.toFixed(2))}
                          onChange={(e) =>
                            onSetItemDimensions(meta.id, { sizeWeight: Number(e.target.value) })
                          }
                          className="h-6 px-1.5 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-solid)] font-mono-cad text-[11px] tabular-nums text-right text-[var(--cm-text)] focus:outline-none focus:border-[var(--cm-accent)]"
                        />
                      </div>
                    ) : (
                      <div className="text-[10px] text-[var(--cm-text-subtle)]">
                        Auto-sized docked toolbar ({st.dock} lane)
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="px-3.5 py-2.5 border-t border-[var(--cm-border)] bg-[var(--cm-surface-muted)]/60 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={onResetAllDimensions}
            className="h-7 px-2.5 rounded-md border border-[var(--cm-border)] bg-[var(--cm-surface-solid)] hover:bg-[var(--cm-surface-hover)] text-[11px] font-medium text-[var(--cm-text)] flex items-center gap-1.5 transition-colors"
          >
            <CmLayoutResetIcon size={12} />
            <span>Reset Dimensions</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-7 px-3.5 rounded-md bg-[var(--cm-accent)] hover:bg-[var(--cm-accent-hover)] text-[var(--cm-accent-fg)] text-[11px] font-semibold transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
