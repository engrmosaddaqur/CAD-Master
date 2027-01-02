import React, { useEffect, useRef, useState } from 'react';
import {
  CmCheckIcon,
  CmFitViewIcon,
  CmGridIcon,
  CmLayoutResetIcon,
  CmOrthoIcon,
  CmPanelsIcon,
  CmPolarIcon,
  CmSnapIcon,
} from './StudioIcons';
import { StudioTooltip } from './StudioTooltip';
import type { DrawingDocument, UnitName } from '../../engine/types';
import {
  SELECTION_TYPE_FILTER_OPTIONS,
  type SelectionTypeFilter,
} from '../../engine/selectionSystem';
import type {
  StudioDockItemId,
  StudioDockLayoutState,
  StudioLayoutPresetId,
} from '../../engine/studioDocking';
import { STUDIO_DOCK_CATALOG } from '../../engine/studioDocking';
import type { UnifiedHistoryTimeline } from '../../engine/historyTimeline';

interface StudioStatusBarProps {
  doc: DrawingDocument;
  isModelSpace: boolean;
  activeLayoutName: string;
  selectedCount: number;
  activePrompt: string | null;
  activeCommandId: string | null;
  isMovingVertex: boolean;
  coordRef: React.RefObject<HTMLDivElement | null>;
  dockLayout: StudioDockLayoutState;
  selectionTypeFilter?: SelectionTypeFilter;
  onChangeSelectionTypeFilter?: (filter: SelectionTypeFilter) => void;
  onIsolateSelectedLayers?: () => void;
  onRestoreIsolatedLayers?: () => void;
  onSelectAllVisible?: () => void;
  onInvertSelection?: () => void;
  onChangeUnits?: (units: UnitName, scaleGeometry: boolean) => void;
  onToggleSetting: (key: 'grid' | 'ortho' | 'osnap' | 'polar' | 'selectionCycling' | 'dragMoveSelected' | 'hoverTooltipEnabled') => void;
  onSelectActiveLayer: (layerId: string) => void;
  onToggleSpace: () => void;
  onZoomExtents: () => void;
  onCancelCommand: () => void;
  onToggleDockItem: (id: StudioDockItemId) => void;
  onApplyPreset: (preset: StudioLayoutPresetId) => void;
  onResetLayout: () => void;
  onOpenLayouts?: () => void;
  undoHistoryCounts?: number[];
  redoHistoryCounts?: number[];
  historyTimeline?: UnifiedHistoryTimeline;
  onJumpHistory?: (direction: 'undo' | 'redo', steps: number) => void;
}

export const StudioStatusBar: React.FC<StudioStatusBarProps> = ({
  doc,
  isModelSpace,
  activeLayoutName,
  selectedCount,
  activePrompt,
  activeCommandId,
  isMovingVertex,
  coordRef,
  dockLayout,
  selectionTypeFilter = 'all',
  onChangeSelectionTypeFilter,
  onIsolateSelectedLayers,
  onRestoreIsolatedLayers,
  onSelectAllVisible,
  onInvertSelection,
  onChangeUnits,
  onToggleSetting,
  onSelectActiveLayer,
  onToggleSpace,
  onZoomExtents,
  onCancelCommand,
  onToggleDockItem,
  onApplyPreset,
  onResetLayout,
  onOpenLayouts,
  undoHistoryCounts = [],
  redoHistoryCounts = [],
  historyTimeline,
  onJumpHistory,
}) => {
  const [panelsOpen, setPanelsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [pendingUnit, setPendingUnit] = useState<UnitName | null>(null);
  const [viewportMetrics, setViewportMetrics] = useState<{ w: number; h: number; dpr: number }>({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
    dpr: typeof window !== 'undefined' ? Number((window.devicePixelRatio || 1).toFixed(1)) : 1,
  });
  const popRef = useRef<HTMLDivElement | null>(null);
  const historyRef = useRef<HTMLDivElement | null>(null);
  const moreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => {
      setViewportMetrics({
        w: window.innerWidth,
        h: window.innerHeight,
        dpr: Number((window.devicePixelRatio || 1).toFixed(1)),
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!panelsOpen && !historyOpen && !moreOpen) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (panelsOpen && popRef.current && !popRef.current.contains(target)) {
        setPanelsOpen(false);
      }
      if (historyOpen && historyRef.current && !historyRef.current.contains(target)) {
        setHistoryOpen(false);
      }
      if (moreOpen && moreRef.current && !moreRef.current.contains(target)) {
        setMoreOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [panelsOpen, historyOpen, moreOpen]);

  const activeLayer =
    doc.layers.find((l) => l.id === doc.activeLayerId) || doc.layers[0];
  const units = doc.settings?.units || 'm';

  const statusText = isMovingVertex
    ? 'Moving vertex grip — click to place, Esc to cancel'
    : activeCommandId
      ? activePrompt || `Running ${activeCommandId}`
      : selectedCount > 0
        ? `${selectedCount} selected — click blue grip to move vertex`
        : 'Ready';

  const ToggleBtn = ({
    active,
    icon,
    label,
    onClick,
  }: {
    active: boolean;
    icon: React.ReactNode;
    label: string;
    onClick: () => void;
  }) => (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      title={`Toggle ${label}`}
      className={`h-5 px-2 rounded-sm flex items-center gap-1 text-[10.5px] font-semibold tracking-wide transition-colors whitespace-nowrap shrink-0 border ${
        active
          ? 'bg-[var(--cm-accent-soft)] border-[var(--cm-accent)]/70 text-[var(--cm-cyan)]'
          : 'bg-transparent border-transparent text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
      }`}
    >
      {icon}
      <span className="hidden lg:inline">{label}</span>
    </button>
  );

  return (
    <footer
      aria-label="Status Bar"
      className="relative z-40 h-7 px-2 flex items-center justify-between gap-2 bg-[var(--cm-surface-solid)] border-t border-[var(--cm-border)] text-[11px] text-[var(--cm-text-muted)] shrink-0 select-none"
    >
      {/* Left: Live Coordinates Readout */}
      <div className="flex items-center gap-2 min-w-0 shrink-0">
        <div
          ref={coordRef}
          className="font-mono-cad text-[11px] tabular-nums text-[var(--cm-text)] px-2 h-5 flex items-center rounded-sm bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] min-w-[134px] whitespace-nowrap"
        >
          0.00, 0.00
        </div>

        <span className="hidden xl:inline font-mono-cad text-[10.5px] text-[var(--cm-text-subtle)] tabular-nums whitespace-nowrap">
          {doc.entities.length} objs
        </span>
        {onChangeUnits ? (
          <div className="relative hidden sm:block">
            <select
              aria-label="Drawing Units"
              value={pendingUnit ?? units}
              onChange={(e) => {
                const next = e.target.value as UnitName;
                if (next === units) {
                  setPendingUnit(null);
                  return;
                }
                setPendingUnit(next);
              }}
              title="Switch drawing units (label only or rescale geometry)"
              className="h-5 bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] rounded-sm px-1 text-[10px] font-mono-cad text-[var(--cm-text)] focus:outline-none focus:border-[var(--cm-accent)] cursor-pointer"
            >
              {(['mm', 'cm', 'm', 'in', 'ft'] as UnitName[]).map((u) => (
                <option key={u} value={u} className="bg-[var(--cm-surface-solid)] text-[var(--cm-text)]">
                  {u}
                </option>
              ))}
            </select>
            {pendingUnit && (
              <div className="absolute left-0 bottom-7 z-50 w-56 p-2 rounded-lg cm-surface-solid border border-[var(--cm-border-strong)] shadow-xl space-y-1.5">
                <div className="text-[10.5px] font-semibold text-[var(--cm-text)]">
                  Units: <span className="font-mono-cad">{units} → {pendingUnit}</span>
                </div>
                <div className="text-[9.5px] text-[var(--cm-text-subtle)] leading-snug">
                  Rescale existing geometry to keep real-world size, or update label only.
                </div>
                <div className="flex items-center gap-1 pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      onChangeUnits(pendingUnit, true);
                      setPendingUnit(null);
                    }}
                    className="flex-1 h-6 px-1.5 rounded bg-[var(--cm-accent)] text-[var(--cm-accent-fg)] text-[10px] font-semibold"
                  >
                    Scale Geometry
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeUnits(pendingUnit, false);
                      setPendingUnit(null);
                    }}
                    className="flex-1 h-6 px-1.5 rounded border border-[var(--cm-border-strong)] text-[var(--cm-text)] text-[10px] font-medium hover:bg-[var(--cm-surface-hover)]"
                  >
                    Label Only
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingUnit(null)}
                    aria-label="Cancel unit change"
                    className="h-6 px-1.5 rounded border border-[var(--cm-border)] text-[var(--cm-text-subtle)] text-[10px] hover:text-[var(--cm-text)]"
                  >
                    ×
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <span className="hidden xl:inline font-mono-cad text-[10.5px] text-[var(--cm-text-subtle)] whitespace-nowrap">
            · {units}
          </span>
        )}
      </div>

      {/* Center: Drafting Aid Toggles & Space Switch */}
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
        <ToggleBtn
          active={Boolean(doc.settings.grid)}
          icon={<CmGridIcon size={12} />}
          label="GRID"
          onClick={() => onToggleSetting('grid')}
        />
        <ToggleBtn
          active={Boolean(doc.settings.ortho)}
          icon={<CmOrthoIcon size={12} />}
          label="ORTHO"
          onClick={() => onToggleSetting('ortho')}
        />
        <ToggleBtn
          active={Boolean(doc.settings.osnap)}
          icon={<CmSnapIcon size={12} />}
          label="OSNAP"
          onClick={() => onToggleSetting('osnap')}
        />
        <ToggleBtn
          active={Boolean(doc.settings.polar)}
          icon={<CmPolarIcon size={12} />}
          label="POLAR"
          onClick={() => onToggleSetting('polar')}
        />
        <span aria-hidden="true" className="hidden md:block h-3.5 w-px bg-[var(--cm-border)] mx-0.5" />
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onToggleSetting('selectionCycling')}
          title="Toggle Selection Cycling for overlapping objects (Tab / repeat click)"
          className={`hidden md:flex h-5 px-1.5 rounded-sm items-center text-[10px] font-semibold tracking-wide transition-colors whitespace-nowrap shrink-0 border ${
            doc.settings.selectionCycling !== false
              ? 'bg-[var(--cm-accent-soft)] border-[var(--cm-accent)]/70 text-[var(--cm-cyan)]'
              : 'bg-transparent border-transparent text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
          }`}
        >
          CYCLE
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onToggleSetting('dragMoveSelected')}
          title="Toggle click-and-drag body move for already-selected unlocked objects"
          className={`hidden md:flex h-5 px-1.5 rounded-sm items-center text-[10px] font-semibold tracking-wide transition-colors whitespace-nowrap shrink-0 border ${
            doc.settings.dragMoveSelected
              ? 'bg-[var(--cm-accent-soft)] border-[var(--cm-accent)]/70 text-[var(--cm-cyan)]'
              : 'bg-transparent border-transparent text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
          }`}
        >
          DRAG
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onToggleSetting('hoverTooltipEnabled')}
          title="Toggle hover quick-info tooltip (type, layer, color, metric, lock state)"
          className={`hidden md:flex h-5 px-1.5 rounded-sm items-center text-[10px] font-semibold tracking-wide transition-colors whitespace-nowrap shrink-0 border ${
            doc.settings.hoverTooltipEnabled !== false
              ? 'bg-[var(--cm-accent-soft)] border-[var(--cm-accent)]/70 text-[var(--cm-cyan)]'
              : 'bg-transparent border-transparent text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
          }`}
        >
          INFO
        </button>
        {onChangeSelectionTypeFilter && (
          <div className="hidden xl:flex items-center gap-0.5 shrink-0">
            <select
              aria-label="Selection Object Filter"
              value={selectionTypeFilter}
              onChange={(e) => onChangeSelectionTypeFilter(e.target.value as SelectionTypeFilter)}
              title="Filter left-click, box, and polygon selection by object type"
              className={`h-5 rounded-sm px-1 text-[10px] font-medium border focus:outline-none cursor-pointer ${
                selectionTypeFilter !== 'all'
                  ? 'bg-[var(--cm-accent-soft)] border-[var(--cm-accent)]/70 text-[var(--cm-cyan)]'
                  : 'bg-[var(--cm-surface-muted)] border-[var(--cm-border)] text-[var(--cm-text)]'
              }`}
            >
              {SELECTION_TYPE_FILTER_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id} className="bg-[var(--cm-surface-solid)] text-[var(--cm-text)]">
                  {opt.label}
                </option>
              ))}
            </select>
            {selectionTypeFilter !== 'all' && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onChangeSelectionTypeFilter('all')}
                title="Reset selection filter to All Objects"
                aria-label="Reset selection filter"
                className="h-5 px-1 rounded-sm border border-[var(--cm-accent)]/60 bg-[var(--cm-accent-soft)] text-[var(--cm-cyan)] text-[10px] leading-none hover:opacity-80"
              >
                ×
              </button>
            )}
          </div>
        )}
        {onSelectAllVisible && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onSelectAllVisible}
            title="Select all visible objects matching the active filter"
            className="hidden 2xl:flex h-5 px-1.5 rounded-sm items-center text-[10px] font-medium border border-[var(--cm-border)] text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] whitespace-nowrap shrink-0"
          >
            ALL
          </button>
        )}
        {onInvertSelection && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onInvertSelection}
            title="Invert selection among visible objects matching the active filter"
            className="hidden 2xl:flex h-5 px-1.5 rounded-sm items-center text-[10px] font-medium border border-[var(--cm-border)] text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] whitespace-nowrap shrink-0"
          >
            INV
          </button>
        )}
        {selectedCount > 0 && onIsolateSelectedLayers && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onIsolateSelectedLayers}
            title="Isolate layers of selected objects (LAYISO)"
            className="hidden lg:flex h-5 px-1.5 rounded-sm items-center text-[10px] font-semibold border border-[var(--cm-border)] text-[var(--cm-cyan)] hover:bg-[var(--cm-accent-soft)] whitespace-nowrap shrink-0"
          >
            ISO
          </button>
        )}
        {onRestoreIsolatedLayers && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onRestoreIsolatedLayers}
            title="Restore all layers (LAYUNISO)"
            className="hidden xl:flex h-5 px-1.5 rounded-sm items-center text-[10px] font-medium border border-[var(--cm-border)] text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] whitespace-nowrap shrink-0"
          >
            UNISO
          </button>
        )}

        <span aria-hidden="true" className="hidden sm:block h-3.5 w-px bg-[var(--cm-border)] mx-0.5" />

        <button
          type="button"
          onClick={onToggleSpace}
          title="Switch between Model and Sheet space"
          className="h-5 px-2.5 rounded-sm bg-[var(--cm-accent)] hover:bg-[var(--cm-accent-hover)] text-[var(--cm-accent-fg)] text-[10.5px] font-semibold tracking-wide transition-colors whitespace-nowrap shrink-0"
        >
          {isModelSpace ? 'MODEL' : (activeLayoutName || 'SHEET').toUpperCase()}
        </button>

        <div className="hidden md:flex items-center gap-1 pl-1">
          <span
            className="w-2 h-2 rounded-full border border-black/25 shrink-0"
            style={{ backgroundColor: activeLayer?.color || '#1a7bf5' }}
          />
          <select
            aria-label="Active Layer"
            value={doc.activeLayerId}
            onChange={(e) => onSelectActiveLayer(e.target.value)}
            className="h-5 bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] rounded-sm px-1 text-[10.5px] text-[var(--cm-text)] focus:outline-none focus:border-[var(--cm-accent)] max-w-[116px] truncate cursor-pointer"
          >
            {doc.layers.map((layer) => (
              <option key={layer.id} value={layer.id} className="bg-[var(--cm-surface-solid)] text-[var(--cm-text)]">
                {layer.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Right: Fit, Panels Popover & Real Command Status */}
      <div className="flex items-center gap-1.5 shrink-0 max-w-[260px]">
        {(activeCommandId || isMovingVertex) && (
          <button
            type="button"
            onClick={onCancelCommand}
            className="h-5 px-1.5 rounded-sm bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] text-[10px] text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] shrink-0"
          >
            Esc
          </button>
        )}

        <StudioTooltip label="Zoom Extents" shortcut="ZE" placement="top">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onZoomExtents}
            aria-label="Zoom extents"
            className="w-5 h-5 rounded-sm flex items-center justify-center text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors shrink-0"
          >
            <CmFitViewIcon size={12} />
          </button>
        </StudioTooltip>

        {onOpenLayouts && (
          <StudioTooltip label="Manage Displays & Layouts" placement="top">
            <button
              type="button"
              onClick={onOpenLayouts}
              aria-label="Open Workspace Layouts and Display Recovery"
              className="hidden 2xl:inline-flex items-center h-5 px-1.5 rounded-sm font-mono-cad text-[10px] tabular-nums text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors whitespace-nowrap shrink-0"
            >
              {viewportMetrics.w}×{viewportMetrics.h} · {viewportMetrics.dpr}x
            </button>
          </StudioTooltip>
        )}

        {/* Responsive Overflow Menu: keeps filter, ALL/INV, ISO/UNISO & units accessible below 2xl */}
        {(onChangeSelectionTypeFilter || onSelectAllVisible || onInvertSelection || onIsolateSelectedLayers || onRestoreIsolatedLayers || onChangeUnits) && (
          <div ref={moreRef} className="relative 2xl:hidden shrink-0">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setMoreOpen((v) => !v);
                setPanelsOpen(false);
                setHistoryOpen(false);
              }}
              title="Selection filter, layer isolation, and drawing units"
              aria-label="More status bar controls"
              className={`h-5 px-1.5 rounded-sm flex items-center gap-1 text-[10px] font-semibold border transition-colors whitespace-nowrap ${
                moreOpen || selectionTypeFilter !== 'all'
                  ? 'bg-[var(--cm-accent-soft)] border-[var(--cm-accent)]/70 text-[var(--cm-cyan)]'
                  : 'border-[var(--cm-border)] text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
              }`}
            >
              <span>More</span>
            </button>

            {moreOpen && (
              <div className="cad-anim-menu-up absolute right-0 bottom-full mb-1.5 w-60 rounded-xl border border-[var(--cm-border-strong)] cm-surface-solid shadow-[var(--cm-shadow)] p-2.5 z-[145] space-y-2 text-[11px]">
                {onChangeSelectionTypeFilter && (
                  <div className="space-y-1">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--cm-text-subtle)]">
                      Selection Filter
                    </div>
                    <div className="flex items-center gap-1">
                      <select
                        aria-label="Selection Object Filter (Overflow)"
                        value={selectionTypeFilter}
                        onChange={(e) => onChangeSelectionTypeFilter(e.target.value as SelectionTypeFilter)}
                        className="flex-1 h-6 rounded-md px-1.5 text-[10.5px] border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] text-[var(--cm-text)] focus:outline-none focus:border-[var(--cm-accent)]"
                      >
                        {SELECTION_TYPE_FILTER_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id} className="bg-[var(--cm-surface-solid)] text-[var(--cm-text)]">
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      {selectionTypeFilter !== 'all' && (
                        <button
                          type="button"
                          onClick={() => onChangeSelectionTypeFilter('all')}
                          className="h-6 px-2 rounded-md border border-[var(--cm-accent)]/60 bg-[var(--cm-accent-soft)] text-[var(--cm-cyan)] text-[10px] font-semibold"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {(onSelectAllVisible || onInvertSelection) && (
                  <div className="space-y-1">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--cm-text-subtle)]">
                      Selection
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {onSelectAllVisible && (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectAllVisible();
                            setMoreOpen(false);
                          }}
                          className="h-6 rounded-md border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] text-[var(--cm-text)] text-[10.5px] font-medium hover:bg-[var(--cm-surface-hover)]"
                        >
                          Select All (ALL)
                        </button>
                      )}
                      {onInvertSelection && (
                        <button
                          type="button"
                          onClick={() => {
                            onInvertSelection();
                            setMoreOpen(false);
                          }}
                          className="h-6 rounded-md border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] text-[var(--cm-text)] text-[10.5px] font-medium hover:bg-[var(--cm-surface-hover)]"
                        >
                          Invert (INV)
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {(onIsolateSelectedLayers || onRestoreIsolatedLayers) && (
                  <div className="space-y-1">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--cm-text-subtle)]">
                      Layers
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {onIsolateSelectedLayers && (
                        <button
                          type="button"
                          disabled={selectedCount === 0}
                          onClick={() => {
                            onIsolateSelectedLayers();
                            setMoreOpen(false);
                          }}
                          className="h-6 rounded-md border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] text-[var(--cm-cyan)] text-[10.5px] font-medium hover:bg-[var(--cm-accent-soft)] disabled:opacity-40"
                        >
                          Isolate (ISO)
                        </button>
                      )}
                      {onRestoreIsolatedLayers && (
                        <button
                          type="button"
                          onClick={() => {
                            onRestoreIsolatedLayers();
                            setMoreOpen(false);
                          }}
                          className="h-6 rounded-md border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] text-[var(--cm-text)] text-[10.5px] font-medium hover:bg-[var(--cm-surface-hover)]"
                        >
                          Restore (UNISO)
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {onChangeUnits && (
                  <div className="space-y-1 pt-1 border-t border-[var(--cm-border)]">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--cm-text-subtle)]">
                      Units ({units})
                    </div>
                    <div className="grid grid-cols-5 gap-1">
                      {(['mm', 'cm', 'm', 'in', 'ft'] as UnitName[]).map((u) => (
                        <button
                          key={u}
                          type="button"
                          onClick={() => {
                            if (u === units) {
                              setPendingUnit(null);
                              return;
                            }
                            setPendingUnit(u);
                            setMoreOpen(false);
                          }}
                          className={`h-6 rounded-md font-mono-cad text-[10px] border transition-colors ${
                            u === units
                              ? 'border-[var(--cm-accent)] bg-[var(--cm-accent-soft)] text-[var(--cm-cyan)] font-semibold'
                              : 'border-[var(--cm-border)] bg-[var(--cm-surface-muted)] text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
                          }`}
                        >
                          {u}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Undo / Redo History Timeline Popover */}
        {onJumpHistory && (
          <div ref={historyRef} className="relative shrink-0">
            {(() => {
              const undoTotal = historyTimeline ? historyTimeline.undoCount : undoHistoryCounts.length;
              const redoTotal = historyTimeline ? historyTimeline.redoCount : redoHistoryCounts.length;
              return (
                <>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setHistoryOpen((v) => !v);
                      setPanelsOpen(false);
                      setMoreOpen(false);
                    }}
                    title={
                      historyTimeline?.mode === 'delta'
                        ? 'Undo / Redo history timeline (Delta Mode)'
                        : 'Undo / Redo history timeline'
                    }
                    aria-label="Open undo redo history timeline"
                    className={`h-5 px-1.5 rounded-sm flex items-center gap-1 text-[10.5px] font-medium transition-colors whitespace-nowrap ${
                      historyOpen
                        ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-cyan)]'
                        : 'text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
                    }`}
                  >
                    <span>History</span>
                    {(undoTotal > 0 || redoTotal > 0) && (
                      <span className="font-mono-cad text-[9.5px] text-[var(--cm-text-subtle)] tabular-nums">
                        {undoTotal}
                      </span>
                    )}
                  </button>

                  {historyOpen && (() => {
                    const currCount = historyTimeline ? historyTimeline.currentEntityCount : doc.entities.length;
                    const redoEntries = historyTimeline
                      ? [...historyTimeline.redo].reverse()
                      : redoHistoryCounts.slice(-12).reverse().map((cnt, idx, arr) => ({
                          steps: idx + 1,
                          label: `Redo +${idx + 1}`,
                          entityCount: cnt,
                          delta: cnt - (idx === 0 ? currCount : arr[idx - 1]),
                          source: 'snapshot' as const,
                        }));
                    const undoEntries = historyTimeline
                      ? historyTimeline.undo
                      : undoHistoryCounts.slice(-12).reverse().map((cnt, idx, arr) => ({
                          steps: idx + 1,
                          label: `Undo -${idx + 1}`,
                          entityCount: cnt,
                          delta: (idx === 0 ? currCount : arr[idx - 1]) - cnt,
                          source: 'snapshot' as const,
                        }));
                    return (
                      <div className="cad-anim-menu-up absolute right-0 bottom-full mb-1.5 w-72 max-h-[60vh] overflow-y-auto cad-scroll rounded-xl border border-[var(--cm-border-strong)] cm-surface-solid shadow-[var(--cm-shadow)] p-2 z-[145] text-[11px] space-y-1">
                        <div className="flex items-center justify-between px-1.5 pb-1 border-b border-[var(--cm-border)]">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--cm-text-subtle)] flex items-center gap-1.5">
                            History Timeline
                            {historyTimeline?.mode === 'delta' && (
                              <span className="font-mono-cad text-[9px] text-[var(--cm-cyan)]">DELTA</span>
                            )}
                          </span>
                          <span className="font-mono-cad text-[9.5px] text-[var(--cm-text-subtle)] tabular-nums">
                            -{undoTotal} / +{redoTotal}
                          </span>
                        </div>

                        {undoTotal === 0 && redoTotal === 0 ? (
                          <div className="px-2 py-4 text-center text-[10.5px] text-[var(--cm-text-subtle)]">
                            No undo/redo states yet.
                          </div>
                        ) : (
                          <>
                            {redoEntries.map((entry) => (
                              <button
                                key={`redo-${entry.steps}`}
                                type="button"
                                onClick={() => {
                                  onJumpHistory('redo', entry.steps);
                                  setHistoryOpen(false);
                                }}
                                className="w-full flex items-center justify-between gap-2 px-2 py-1 rounded-md text-[var(--cm-text-subtle)] hover:bg-[var(--cm-surface-hover)] hover:text-[var(--cm-text)]"
                              >
                                <span className="truncate">{entry.label}</span>
                                <span className="font-mono-cad text-[10px] tabular-nums shrink-0">
                                  {entry.entityCount} obj
                                </span>
                              </button>
                            ))}

                            <div className="flex items-center justify-between gap-2 px-2 py-1 rounded-md bg-[var(--cm-accent-soft)] border border-[var(--cm-accent)]/50 text-[var(--cm-cyan)] font-semibold">
                              <span>Current State</span>
                              <span className="font-mono-cad text-[10px] tabular-nums">{currCount} obj</span>
                            </div>

                            {undoEntries.map((entry) => (
                              <button
                                key={`undo-${entry.steps}`}
                                type="button"
                                onClick={() => {
                                  onJumpHistory('undo', entry.steps);
                                  setHistoryOpen(false);
                                }}
                                className="w-full flex items-center justify-between gap-2 px-2 py-1 rounded-md text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]"
                              >
                                <span className="truncate">{entry.label}</span>
                                <span className="font-mono-cad text-[10px] text-[var(--cm-text-muted)] tabular-nums shrink-0">
                                  {entry.entityCount} obj
                                </span>
                              </button>
                            ))}
                          </>
                        )}
                      </div>
                    );
                  })()}
                </>
              );
            })()}
          </div>
        )}

        {/* Quick Panels & Layout Popover */}
        <div ref={popRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => {
              setPanelsOpen((v) => !v);
              setHistoryOpen(false);
              setMoreOpen(false);
            }}
            title="Show/hide individual toolbars & panels"
            className={`h-5 px-1.5 rounded-sm flex items-center gap-1 text-[10.5px] font-medium transition-colors whitespace-nowrap ${
              panelsOpen
                ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-cyan)]'
                : 'text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
            }`}
          >
            <CmPanelsIcon size={12} />
            <span className="hidden md:inline">Panels</span>
          </button>

          {panelsOpen && (
            <div className="cad-anim-menu-up absolute right-0 bottom-full mb-1.5 w-64 max-h-[65vh] overflow-y-auto cad-scroll rounded-xl border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] shadow-[var(--cm-shadow)] p-2 z-[140] text-[11.5px]">
              <div className="px-1.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--cm-text-subtle)]">
                Toolbars
              </div>
              {STUDIO_DOCK_CATALOG.filter((m) => m.kind === 'toolbar').map((m) => {
                const st = dockLayout.items[m.id];
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onToggleDockItem(m.id)}
                    className="w-full flex items-center justify-between gap-2 px-2 py-1 rounded-md text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span className="w-3.5 flex items-center justify-center shrink-0">
                        {st.visible && <CmCheckIcon size={12} className="text-[var(--cm-accent)]" />}
                      </span>
                      <span className="truncate">{m.title}</span>
                    </span>
                    <span className="font-mono-cad text-[9.5px] text-[var(--cm-text-subtle)] uppercase">
                      {st.dock}
                    </span>
                  </button>
                );
              })}

              <div className="h-px bg-[var(--cm-border)] my-1.5" />
              <div className="px-1.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--cm-text-subtle)]">
                Panels & Palettes
              </div>
              {STUDIO_DOCK_CATALOG.filter((m) => m.kind !== 'toolbar').map((m) => {
                const st = dockLayout.items[m.id];
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onToggleDockItem(m.id)}
                    className="w-full flex items-center justify-between gap-2 px-2 py-1 rounded-md text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span className="w-3.5 flex items-center justify-center shrink-0">
                        {st.visible && <CmCheckIcon size={12} className="text-[var(--cm-accent)]" />}
                      </span>
                      <span className="truncate">{m.title}</span>
                    </span>
                    <span className="font-mono-cad text-[9.5px] text-[var(--cm-text-subtle)] uppercase">
                      {st.dock}
                    </span>
                  </button>
                );
              })}

              <div className="h-px bg-[var(--cm-border)] my-1.5" />
              <div className="grid grid-cols-2 gap-1">
                {(
                  [
                    ['default', 'Balanced'],
                    ['minimal', 'Focus'],
                    ['engineering', 'Civil/Rail'],
                    ['floating', 'Floating'],
                  ] as Array<[StudioLayoutPresetId, string]>
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onApplyPreset(id)}
                    className={`h-6 rounded-md text-[10.5px] font-medium border transition-colors ${
                      dockLayout.activePreset === id
                        ? 'border-[var(--cm-accent)] bg-[var(--cm-accent-soft)] text-[var(--cm-accent)]'
                        : 'border-[var(--cm-border)] bg-[var(--cm-surface-muted)] text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  onResetLayout();
                  setPanelsOpen(false);
                }}
                className="mt-1.5 w-full h-6 rounded-md border border-[var(--cm-border)] text-[10.5px] text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] flex items-center justify-center gap-1"
              >
                <CmLayoutResetIcon size={11} />
                <span>Reset Layout</span>
              </button>
            </div>
          )}
        </div>

        <span aria-hidden="true" className="hidden lg:block h-3.5 w-px bg-[var(--cm-border)]" />
        <span
          title={statusText}
          className="hidden lg:inline truncate text-[10.5px] font-medium text-[var(--cm-text-muted)] max-w-[140px]"
        >
          {statusText}
        </span>
      </div>
    </footer>
  );
};
