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
import type { DrawingDocument } from '../../engine/types';
import type {
  StudioDockItemId,
  StudioDockLayoutState,
  StudioLayoutPresetId,
} from '../../engine/studioDocking';
import { STUDIO_DOCK_CATALOG } from '../../engine/studioDocking';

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
  onToggleSetting: (key: 'grid' | 'ortho' | 'osnap' | 'polar') => void;
  onSelectActiveLayer: (layerId: string) => void;
  onToggleSpace: () => void;
  onZoomExtents: () => void;
  onCancelCommand: () => void;
  onToggleDockItem: (id: StudioDockItemId) => void;
  onApplyPreset: (preset: StudioLayoutPresetId) => void;
  onResetLayout: () => void;
  onOpenLayouts?: () => void;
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
  onToggleSetting,
  onSelectActiveLayer,
  onToggleSpace,
  onZoomExtents,
  onCancelCommand,
  onToggleDockItem,
  onApplyPreset,
  onResetLayout,
  onOpenLayouts,
}) => {
  const [panelsOpen, setPanelsOpen] = useState(false);
  const [viewportMetrics, setViewportMetrics] = useState<{ w: number; h: number; dpr: number }>({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
    dpr: typeof window !== 'undefined' ? Number((window.devicePixelRatio || 1).toFixed(1)) : 1,
  });
  const popRef = useRef<HTMLDivElement | null>(null);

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
    if (!panelsOpen) return;
    const onDown = (e: MouseEvent) => {
      if (popRef.current && !popRef.current.contains(e.target as Node)) {
        setPanelsOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [panelsOpen]);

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
          {doc.entities.length} objs · {units}
        </span>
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

        {/* Quick Panels & Layout Popover */}
        <div ref={popRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setPanelsOpen((v) => !v)}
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
