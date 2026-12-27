import React, { useEffect, useRef, useState } from 'react';
import {
  CmAttributeIcon,
  CmBlocksIcon,
  CmCivil3DEngineeringIcon,
  CmCloseIcon,
  CmDimStyleIcon,
  CmDockLeftIcon,
  CmDockRightIcon,
  CmDrawingSettingsIcon,
  CmDynamicBlockIcon,
  CmFloatWindowIcon,
  CmFolderIcon,
  CmGripLineIcon,
  CmGroupsIcon,
  CmHatchIcon,
  CmLayersIcon,
  CmMoreDotsIcon,
  CmPanelsIcon,
  CmPlatformIcon,
  CmPlotIcon,
  CmPointStyleIcon,
  CmPropsIcon,
  CmTerminalIcon,
  CmTextStyleIcon,
  CmXrefsIcon,
} from './StudioIcons';
import {
  ALL_STRIP_PANEL_IDS,
  DEFAULT_PANEL_STRIP_ORDER,
  OPTIONAL_PANEL_STRIP_IDS,
  STUDIO_DOCK_META_MAP,
  getPanelStripLinkedSide,
  getPanelStripOrientation,
  getPanelStripState,
  type StudioDockItemId,
  type StudioDockLayoutState,
  type StudioPanelStripDockSide,
  type StudioPanelStripDockZone,
} from '../../engine/studioDocking';

export const RIGHT_STRIP_PANEL_ORDER: StudioDockItemId[] = ALL_STRIP_PANEL_IDS;

const PANEL_ICON_MAP: Record<StudioDockItemId, React.FC<{ size?: number; className?: string }>> = {
  tb_standard: CmPanelsIcon,
  tb_draw: CmPanelsIcon,
  tb_modify: CmPanelsIcon,
  tb_dimension: CmPanelsIcon,
  tb_annotate: CmPanelsIcon,
  tb_layers: CmPanelsIcon,
  tb_blocks: CmPanelsIcon,
  tb_view: CmPanelsIcon,
  tb_zoom: CmPanelsIcon,
  tb_ucs: CmPanelsIcon,
  tb_visual: CmPanelsIcon,
  tb_draworder: CmPanelsIcon,
  tb_styles: CmPanelsIcon,
  tb_layout: CmPanelsIcon,
  tb_constraints: CmPanelsIcon,
  tb_selection: CmPanelsIcon,
  tb_inquiry: CmPanelsIcon,
  tb_solid3d: CmPanelsIcon,
  tb_engineering: CmPanelsIcon,
  tb_dynamic: CmPanelsIcon,
  panel_properties: CmPropsIcon,
  panel_layers: CmLayersIcon,
  panel_blocks: CmBlocksIcon,
  panel_groups: CmGroupsIcon,
  panel_xrefs: CmXrefsIcon,
  panel_textstyle: CmTextStyleIcon,
  panel_dimstyle: CmDimStyleIcon,
  panel_pointstyle: CmPointStyleIcon,
  panel_hatch: CmHatchIcon,
  panel_drawing_settings: CmDrawingSettingsIcon,
  panel_print_manager: CmPlotIcon,
  panel_civil_3d: CmCivil3DEngineeringIcon,
  panel_attributes: CmAttributeIcon,
  panel_dynamic_blocks: CmDynamicBlockIcon,
  panel_actions: CmPanelsIcon,
  panel_drawings: CmFolderIcon,
  panel_platform: CmPlatformIcon,
  panel_command: CmTerminalIcon,
};

const CmTinyPlusIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 12,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    aria-hidden="true"
    className={`shrink-0 ${className}`}
  >
    <path d="M8 3.2v9.6M3.2 8h9.6" />
  </svg>
);

export interface StudioRightPanelStripProps {
  layout: StudioDockLayoutState;
  activeAutoHideId?: StudioDockItemId | null;
  highlightedId?: StudioDockItemId | null;
  selectedPanelId?: StudioDockItemId | null;
  autoHideEnabled?: boolean;
  isBeingDragged?: boolean;
  onIconClick: (id: StudioDockItemId) => void;
  onIconHoverEnter: (id: StudioDockItemId) => void;
  onIconHoverLeave: (id: StudioDockItemId) => void;
  onStripHoverEnter?: () => void;
  onStripHoverLeave?: () => void;
  onCollapseToggle?: () => void;
  onToggleAutoHideMode?: () => void;
  onStartStripDrag?: (e: React.PointerEvent) => void;
  onStripDockChange?: (dock: StudioPanelStripDockZone) => void;
  onStripToggleFloat?: () => void;
  onStripToggleOrientation?: () => void;
  onStripReorderPanel?: (draggedId: StudioDockItemId, targetIndex: number) => void;
  onStripAddPanel?: (panelId: StudioDockItemId) => void;
  onStripRemovePanel?: (panelId: StudioDockItemId) => void;
  onStripResetPanels?: () => void;
}

/**
 * Full-screen floating & left/right dockable panels icon strip with:
 * - Toolbar-style single-row solid line grip
 * - Linked expand/collapse side matching the strip dock side (left or right)
 * - Drag-and-drop panel icon reordering with glowing solid line insertion bar
 * - Add / remove panels menu + right-click icon context menu
 * - 3 exact panel selection conditions:
 *   1. No panel selected: bare icon strip (no highlight, no vertical tab).
 *   2. Panel selected & expanded: highlighted icon + overlay panel.
 *   3. Panel selected & Auto-Hide ON: highlighted icon + slim vertical tab (hover peeks drawer).
 */
export const StudioRightPanelStrip: React.FC<StudioRightPanelStripProps> = ({
  layout,
  activeAutoHideId,
  highlightedId,
  selectedPanelId,
  autoHideEnabled,
  isBeingDragged = false,
  onIconClick,
  onIconHoverEnter,
  onIconHoverLeave,
  onStripHoverEnter,
  onStripHoverLeave,
  onStartStripDrag,
  onStripDockChange,
  onStripToggleFloat,
  onStripToggleOrientation,
  onStripReorderPanel,
  onStripAddPanel,
  onStripRemovePanel,
  onStripResetPanels,
}) => {
  const strip = getPanelStripState(layout);
  const linkedSide: StudioPanelStripDockSide = getPanelStripLinkedSide(strip);
  const orientation = getPanelStripOrientation(strip);
  const isHorizontal = orientation === 'horizontal';
  const isFloating = strip.dock === 'float';
  const locked = layout.locked;
  const visiblePanelOrder = strip.panelOrder;
  const removedPanels = ALL_STRIP_PANEL_IDS.filter(
    (id) => !visiblePanelOrder.includes(id)
  );

  const [menuOpen, setMenuOpen] = useState(false);
  const [iconCtxMenu, setIconCtxMenu] = useState<{
    id: StudioDockItemId;
    x: number;
    y: number;
  } | null>(null);
  const [iconDrag, setIconDrag] = useState<{
    id: StudioDockItemId;
    insertIndex: number;
  } | null>(null);
  const suppressClickIdRef = useRef<StudioDockItemId | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const iconCtxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen && !iconCtxMenu) return;
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (menuOpen && menuRef.current && !menuRef.current.contains(target)) {
        setMenuOpen(false);
      }
      if (iconCtxMenu && iconCtxRef.current && !iconCtxRef.current.contains(target)) {
        setIconCtxMenu(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setIconCtxMenu(null);
      }
    };
    window.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [menuOpen, iconCtxMenu]);

  const hasAnyPinnedOnSide = RIGHT_STRIP_PANEL_ORDER.some((id) => {
    const st = layout.items[id];
    return st && st.visible && st.dock === linkedSide && !st.autoHide;
  });

  // Determine the 3-state condition explicitly
  const effectiveSelectedId: StudioDockItemId | null =
    selectedPanelId !== undefined
      ? selectedPanelId
      : hasAnyPinnedOnSide
        ? RIGHT_STRIP_PANEL_ORDER.find((id) => {
            const st = layout.items[id];
            return st && st.visible && st.dock === linkedSide && !st.autoHide;
          }) ?? null
        : highlightedId && RIGHT_STRIP_PANEL_ORDER.includes(highlightedId)
          ? highlightedId
          : null;

  const isNoneSelected = !effectiveSelectedId && !activeAutoHideId;
  const isAutoHideOn = !isNoneSelected && (autoHideEnabled ?? !hasAnyPinnedOnSide);
  const panelMode: 'none' | 'expanded' | 'autohide' = isNoneSelected
    ? 'none'
    : isAutoHideOn
      ? 'autohide'
      : 'expanded';

  const startIconReorderDrag = (id: StudioDockItemId, e: React.PointerEvent) => {
    if (e.button !== 0 || locked || !onStripReorderPanel || visiblePanelOrder.length < 2) return;
    const startX = e.clientX;
    const startY = e.clientY;
    let moved = false;
    let cancelled = false;
    let lastInsertIdx = visiblePanelOrder.indexOf(id);

    const calcInsertIndex = (clientX: number, clientY: number): number => {
      const container = listRef.current;
      if (!container) return 0;
      const btns = Array.from(
        container.querySelectorAll<HTMLElement>('[data-panel-strip-icon]')
      ).filter((el) => el.getAttribute('data-panel-strip-icon') !== id);
      if (btns.length === 0) return 0;
      for (let i = 0; i < btns.length; i++) {
        const r = btns[i].getBoundingClientRect();
        const mid = isHorizontal ? r.left + r.width / 2 : r.top + r.height / 2;
        const pos = isHorizontal ? clientX : clientY;
        if (pos < mid) return i;
      }
      return btns.length;
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('keydown', onKey);
      document.body.style.cursor = '';
      setIconDrag(null);
    };

    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        cancelled = true;
        cleanup();
      }
    };

    const onMove = (ev: PointerEvent) => {
      if (cancelled) return;
      if (!moved && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 5) return;
      if (!moved) {
        moved = true;
        document.body.style.cursor = 'grabbing';
        setMenuOpen(false);
        setIconCtxMenu(null);
      }
      const idx = calcInsertIndex(ev.clientX, ev.clientY);
      lastInsertIdx = idx;
      setIconDrag({ id, insertIndex: idx });
    };

    const onUp = () => {
      const didMove = moved;
      const wasCancelled = cancelled;
      cleanup();
      if (didMove && !wasCancelled) {
        suppressClickIdRef.current = id;
        onStripReorderPanel(id, lastInsertIdx);
        window.setTimeout(() => {
          if (suppressClickIdRef.current === id) suppressClickIdRef.current = null;
        }, 60);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('keydown', onKey);
  };

  const dockEdgeCls =
    strip.dock === 'right'
      ? 'w-10 h-full flex-col py-1 border-l border-[var(--cm-border)]'
      : strip.dock === 'left'
        ? 'w-10 h-full flex-col py-1 border-r border-[var(--cm-border)]'
        : isHorizontal
          ? 'h-10 flex-row px-1.5 rounded-xl border border-[var(--cm-border-strong)] shadow-[var(--cm-shadow)]'
          : 'w-10 flex-col py-1 rounded-xl border border-[var(--cm-border-strong)] shadow-[var(--cm-shadow)]';

  const menuAlignCls = (() => {
    if (strip.dock === 'right') return 'right-full mr-1.5 bottom-0';
    if (strip.dock === 'left') return 'left-full ml-1.5 bottom-0';
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
    const openLeft = strip.floatX > vw - 220;
    const openUp = strip.floatY > vh - 320;
    if (isHorizontal) {
      return `${openUp ? 'bottom-full mb-1.5' : 'top-full mt-1.5'} ${openLeft ? 'right-0' : 'left-0'}`;
    }
    return `${openLeft ? 'right-full mr-1.5' : 'left-full ml-1.5'} ${openUp ? 'bottom-0' : 'top-0'}`;
  })();

  const floatingStyle: React.CSSProperties | undefined = isFloating
    ? {
        position: 'fixed',
        left: strip.floatX,
        top: strip.floatY,
        zIndex: 140,
      }
    : undefined;

  const dockOptions: Array<{ zone: StudioPanelStripDockZone; label: string; icon: React.ReactNode }> = [
    { zone: 'left', label: 'Dock Left', icon: <CmDockLeftIcon size={13} /> },
    { zone: 'right', label: 'Dock Right', icon: <CmDockRightIcon size={13} /> },
    { zone: 'float', label: 'Float (Full Screen)', icon: <CmFloatWindowIcon size={13} /> },
  ];

  // For glowing solid drop line during icon drag reorder
  const nonDraggedOrder = iconDrag
    ? visiblePanelOrder.filter((pid) => pid !== iconDrag.id)
    : visiblePanelOrder;

  const glowingDropBar = (
    <div
      aria-hidden="true"
      data-panel-strip-drop-line="true"
      className={`pointer-events-none shrink-0 rounded-full bg-[var(--cm-cyan)] shadow-[0_0_8px_var(--cm-cyan),0_0_16px_color-mix(in_srgb,var(--cm-cyan)_70%,transparent)] animate-pulse ${
        isHorizontal ? 'w-[3px] h-6 mx-0.5' : 'h-[3px] w-6 my-0.5'
      }`}
    />
  );

  return (
    <nav
      data-panel-icon-strip={strip.dock}
      data-panel-strip-linked-side={linkedSide}
      data-panel-strip-orientation={orientation}
      data-right-panel-mode={panelMode}
      aria-label="Panels Icon Strip"
      style={floatingStyle}
      onMouseEnter={() => {
        if (!isFloating && isAutoHideOn && effectiveSelectedId) {
          onStripHoverEnter?.();
        }
      }}
      onMouseLeave={() => {
        if (!isFloating && isAutoHideOn && effectiveSelectedId) {
          onStripHoverLeave?.();
        }
      }}
      className={`${
        isFloating ? 'fixed' : 'relative shrink-0 z-30'
      } flex items-center gap-1 bg-[var(--cm-surface-solid)] select-none transition-opacity ${dockEdgeCls} ${
        isBeingDragged ? 'opacity-80 ring-1 ring-[var(--cm-cyan)] shadow-[0_0_14px_color-mix(in_srgb,var(--cm-cyan)_40%,transparent)]' : ''
      }`}
    >
      {/* Toolbar-style single-row solid line grip */}
      <div
        role="button"
        tabIndex={locked ? -1 : 0}
        data-panel-strip-grip="true"
        aria-label="Panels strip grip"
        onPointerDown={(e) => {
          if (e.button !== 0 || locked) return;
          setMenuOpen(false);
          setIconCtxMenu(null);
          onStartStripDrag?.(e);
        }}
        onDoubleClick={() => {
          if (locked) return;
          setMenuOpen(false);
          if (isFloating) {
            onStripToggleOrientation?.();
          } else {
            onStripToggleFloat?.();
          }
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIconCtxMenu(null);
          setMenuOpen((v) => !v);
        }}
        title={
          locked
            ? 'Panels Strip (Layout locked)'
            : isFloating
              ? 'Drag anywhere over screen or dock Left/Right · Double-click to rotate · Right-click for menu'
              : 'Drag to float full-screen or dock Left/Right · Double-click to float · Right-click for menu'
        }
        className={`group/grip flex items-center justify-center rounded shrink-0 touch-none ${
          isHorizontal ? 'w-5 h-7' : 'w-7 h-5'
        } ${
          locked
            ? 'cursor-default opacity-50'
            : 'cursor-grab active:cursor-grabbing hover:bg-[var(--cm-surface-hover)]'
        }`}
      >
        <CmGripLineIcon
          size={16}
          orientation={isHorizontal ? 'vertical' : 'horizontal'}
          className="text-[var(--cm-text-subtle)] group-hover/grip:text-[var(--cm-cyan)] group-hover/grip:drop-shadow-[0_0_6px_var(--cm-cyan)] transition-all"
        />
      </div>

      <div
        aria-hidden="true"
        className={isHorizontal ? 'w-px h-5 bg-[var(--cm-border)] shrink-0' : 'w-5 h-px bg-[var(--cm-border)] shrink-0'}
      />

      {/* Reorderable Panel icons */}
      <div
        ref={listRef}
        className={`flex items-center gap-1 min-w-0 min-h-0 no-scrollbar ${
          isHorizontal
            ? 'flex-row overflow-x-auto h-full py-1'
            : 'flex-col flex-1 overflow-y-auto w-full px-1'
        }`}
      >
        {visiblePanelOrder.map((id, idx) => {
          const st = layout.items[id];
          const meta = STUDIO_DOCK_META_MAP[id];
          const Icon = PANEL_ICON_MAP[id];
          const isSlideOutOpen = isAutoHideOn && activeAutoHideId === id;
          const isPinnedActive = Boolean(
            panelMode === 'expanded' &&
              st &&
              st.visible &&
              !st.autoHide &&
              st.dock === linkedSide &&
              (!st.tabGroupId || st.isActiveTab !== false)
          );
          const isPinnedInBackground = Boolean(
            st && st.visible && !st.autoHide && st.dock !== linkedSide
          );
          const isHighlighted =
            panelMode !== 'none' &&
            (isSlideOutOpen ||
              isPinnedActive ||
              Boolean(isAutoHideOn && !activeAutoHideId && effectiveSelectedId === id));

          const isBeingReordered = iconDrag?.id === id;
          const nonDraggedIdx = iconDrag ? nonDraggedOrder.indexOf(id) : -1;
          const showDropBefore = Boolean(
            iconDrag && !isBeingReordered && nonDraggedIdx === iconDrag.insertIndex
          );

          const stateHint = isPinnedActive
            ? 'Expanded — click to close'
            : isSlideOutOpen
              ? 'Auto-Hide preview — click to pin open'
              : isAutoHideOn && effectiveSelectedId === id
                ? 'Auto-Hide tab — hover to peek or click to expand'
                : isAutoHideOn
                  ? 'Hover to peek or click to expand'
                  : isPinnedInBackground
                    ? `Open (${st.dock}) — click to move to ${linkedSide}`
                    : 'Click to open · Drag to reorder · Right-click to remove';

          return (
            <React.Fragment key={id}>
              {showDropBefore && glowingDropBar}
              {idx > 0 && !showDropBefore && (
                <div
                  aria-hidden="true"
                  data-panel-strip-separator={idx}
                  className={
                    isHorizontal
                      ? 'h-5 w-px bg-[var(--cm-border)] shrink-0'
                      : 'w-5 h-px bg-[var(--cm-border)] shrink-0'
                  }
                />
              )}
              <button
                type="button"
                data-panel-strip-icon={id}
                data-autohide-tab={id}
                onPointerDown={(e) => startIconReorderDrag(id, e)}
                onMouseEnter={() => {
                  if (!isFloating && isAutoHideOn && id === effectiveSelectedId) {
                    onIconHoverEnter(id);
                  }
                }}
                onClick={() => {
                  if (suppressClickIdRef.current === id) {
                    suppressClickIdRef.current = null;
                    return;
                  }
                  onIconClick(id);
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setMenuOpen(false);
                  setIconCtxMenu({
                    id,
                    x: Math.min(e.clientX, window.innerWidth - 196),
                    y: Math.min(e.clientY, window.innerHeight - 240),
                  });
                }}
                title={`${meta.shortTitle} — ${stateHint}`}
                aria-label={meta.title}
                aria-pressed={isHighlighted}
                className={`group relative w-8 h-8 rounded-md flex items-center justify-center transition-all duration-150 ease-[cubic-bezier(0.32,0.72,0,1)] shrink-0 ${
                  isBeingReordered
                    ? 'opacity-35 scale-95 ring-1 ring-[var(--cm-cyan)]'
                    : isHighlighted
                      ? 'bg-[var(--cm-surface-hover)] text-[var(--cm-cyan)] shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--cm-cyan)_35%,transparent)]'
                      : 'text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
                }`}
              >
                <Icon size={16} />
                {isPinnedInBackground && (
                  <span
                    aria-hidden="true"
                    className="absolute right-1 top-1 w-1.5 h-1.5 rounded-full bg-[var(--cm-cyan)]/75"
                  />
                )}
              </button>
            </React.Fragment>
          );
        })}

        {iconDrag && iconDrag.insertIndex >= nonDraggedOrder.length && glowingDropBar}

        {visiblePanelOrder.length === 0 && (
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            title="Add panels to strip"
            className="w-8 h-8 rounded-md flex items-center justify-center text-[var(--cm-text-subtle)] hover:text-[var(--cm-cyan)] hover:bg-[var(--cm-surface-hover)] shrink-0"
          >
            <CmTinyPlusIcon size={13} />
          </button>
        )}
      </div>

      {/* Compact add / dock position / manage panels controls */}
      <div
        aria-hidden="true"
        className={isHorizontal ? 'w-px h-5 bg-[var(--cm-border)] shrink-0' : 'w-5 h-px bg-[var(--cm-border)] shrink-0'}
      />
      <div ref={menuRef} className={`relative shrink-0 flex items-center justify-center gap-0.5 ${isHorizontal ? 'flex-row' : 'flex-col'}`}>
        {removedPanels.length > 0 && onStripAddPanel && (
          <button
            type="button"
            data-panel-strip-add-btn="true"
            onClick={() => setMenuOpen(true)}
            title={`Add removed panels (${removedPanels.length})`}
            aria-label="Add panel to strip"
            className={`rounded flex items-center justify-center text-[var(--cm-cyan)] hover:bg-[var(--cm-accent-soft)] transition-colors ${
              isHorizontal ? 'w-6 h-7' : 'w-7 h-5'
            }`}
          >
            <CmTinyPlusIcon size={12} />
          </button>
        )}

        <button
          type="button"
          data-panel-strip-menu-btn="true"
          onClick={() => {
            setIconCtxMenu(null);
            setMenuOpen((v) => !v);
          }}
          title="Panels Strip position & manage panels"
          aria-label="Panels Strip options"
          aria-expanded={menuOpen}
          className={`rounded flex items-center justify-center text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors ${
            isHorizontal ? 'w-6 h-7' : 'w-7 h-5'
          } ${menuOpen ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-cyan)]' : ''}`}
        >
          <CmMoreDotsIcon size={13} />
        </button>

        {menuOpen && (
          <div
            role="menu"
            aria-label="Panels Strip options"
            className={`absolute ${menuAlignCls} z-[240] w-52 py-1.5 rounded-lg border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] shadow-[var(--cm-shadow)] text-[11.5px]`}
          >
            <div className="px-2.5 py-1 text-[9.5px] font-semibold uppercase tracking-wider text-[var(--cm-text-subtle)]">
              Panels Strip Position
            </div>
            {dockOptions.map((opt) => {
              const active = strip.dock === opt.zone;
              return (
                <button
                  key={opt.zone}
                  type="button"
                  role="menuitem"
                  disabled={locked}
                  onClick={() => {
                    setMenuOpen(false);
                    onStripDockChange?.(opt.zone);
                  }}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 text-left transition-colors ${
                    active
                      ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-cyan)] font-medium'
                      : 'text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
                  } ${locked ? 'opacity-45 cursor-not-allowed' : ''}`}
                >
                  {opt.icon}
                  <span className="flex-1">{opt.label}</span>
                  {active && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--cm-cyan)] shrink-0" />
                  )}
                </button>
              );
            })}
            {isFloating && onStripToggleOrientation && (
              <button
                type="button"
                role="menuitem"
                disabled={locked}
                onClick={() => {
                  setMenuOpen(false);
                  onStripToggleOrientation();
                }}
                className={`w-full flex items-center gap-2 px-2.5 py-1.5 text-left text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors ${
                  locked ? 'opacity-45 cursor-not-allowed' : ''
                }`}
              >
                <CmPanelsIcon size={13} />
                <span>Switch to {isHorizontal ? 'Vertical' : 'Horizontal'}</span>
              </button>
            )}

            <div className="my-1.5 h-px bg-[var(--cm-border)]" />
            <div className="px-2.5 py-1 flex items-center justify-between">
              <span className="text-[9.5px] font-semibold uppercase tracking-wider text-[var(--cm-text-subtle)]">
                Panels in Strip
              </span>
              {onStripResetPanels && (
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => onStripResetPanels()}
                  className="text-[10px] text-[var(--cm-cyan)] hover:underline disabled:opacity-45"
                >
                  Reset
                </button>
              )}
            </div>
            <div className="max-h-72 overflow-y-auto no-scrollbar">
              <div className="px-2.5 pt-1 pb-0.5 text-[9px] font-semibold uppercase tracking-wider text-[var(--cm-text-subtle)]">
                Default Panels
              </div>
              {DEFAULT_PANEL_STRIP_ORDER.map((pid) => {
                const inStrip = visiblePanelOrder.includes(pid);
                const meta = STUDIO_DOCK_META_MAP[pid];
                const Icon = PANEL_ICON_MAP[pid];
                return (
                  <button
                    key={pid}
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={inStrip}
                    disabled={locked}
                    data-panel-strip-manage={pid}
                    onClick={() => {
                      if (inStrip) {
                        onStripRemovePanel?.(pid);
                      } else {
                        onStripAddPanel?.(pid);
                      }
                    }}
                    className={`w-full flex items-center gap-2 px-2.5 py-1.5 text-left transition-colors ${
                      inStrip
                        ? 'text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
                        : 'text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
                    } ${locked ? 'opacity-45 cursor-not-allowed' : ''}`}
                  >
                    <Icon size={13} className={inStrip ? 'text-[var(--cm-cyan)]' : 'opacity-60'} />
                    <span className="flex-1 truncate">{meta.shortTitle}</span>
                    <span className="text-[10px] font-medium text-[var(--cm-cyan)]">
                      {inStrip ? 'Remove' : '+ Add'}
                    </span>
                  </button>
                );
              })}
              <div className="my-1 h-px bg-[var(--cm-border)]" />
              <div className="px-2.5 pt-0.5 pb-0.5 text-[9px] font-semibold uppercase tracking-wider text-[var(--cm-cyan)]">
                Optional Engineering & Tools
              </div>
              {OPTIONAL_PANEL_STRIP_IDS.map((pid) => {
                const inStrip = visiblePanelOrder.includes(pid);
                const meta = STUDIO_DOCK_META_MAP[pid];
                const Icon = PANEL_ICON_MAP[pid];
                return (
                  <button
                    key={pid}
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={inStrip}
                    disabled={locked}
                    data-panel-strip-manage={pid}
                    onClick={() => {
                      if (inStrip) {
                        onStripRemovePanel?.(pid);
                      } else {
                        onStripAddPanel?.(pid);
                      }
                    }}
                    className={`w-full flex items-center gap-2 px-2.5 py-1.5 text-left transition-colors ${
                      inStrip
                        ? 'text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
                        : 'text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
                    } ${locked ? 'opacity-45 cursor-not-allowed' : ''}`}
                  >
                    <Icon size={13} className={inStrip ? 'text-[var(--cm-cyan)]' : 'opacity-60'} />
                    <span className="flex-1 truncate">{meta.shortTitle}</span>
                    <span className="text-[10px] font-medium text-[var(--cm-cyan)]">
                      {inStrip ? 'Remove' : '+ Add'}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="px-2.5 pt-1 text-[9.5px] text-[var(--cm-text-subtle)]">
              Drag icons to reorder · Linked to {linkedSide.toUpperCase()}
            </div>
          </div>
        )}
      </div>

      {/* Right-click context menu for an individual panel icon */}
      {iconCtxMenu && (() => {
        const idx = visiblePanelOrder.indexOf(iconCtxMenu.id);
        const meta = STUDIO_DOCK_META_MAP[iconCtxMenu.id];
        return (
          <div
            ref={iconCtxRef}
            role="menu"
            style={{ position: 'fixed', left: iconCtxMenu.x, top: iconCtxMenu.y, zIndex: 260 }}
            className="w-48 py-1 rounded-lg border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] shadow-[var(--cm-shadow)] text-[11.5px]"
          >
            <div className="px-2.5 py-1 text-[9.5px] font-semibold uppercase tracking-wider text-[var(--cm-text-subtle)] truncate">
              {meta.shortTitle}
            </div>
            {onStripReorderPanel && idx > 0 && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onStripReorderPanel(iconCtxMenu.id, idx - 1);
                  setIconCtxMenu(null);
                }}
                className="w-full px-2.5 py-1.5 text-left text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]"
              >
                Move {isHorizontal ? 'Left' : 'Up'}
              </button>
            )}
            {onStripReorderPanel && idx >= 0 && idx < visiblePanelOrder.length - 1 && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onStripReorderPanel(iconCtxMenu.id, idx + 1);
                  setIconCtxMenu(null);
                }}
                className="w-full px-2.5 py-1.5 text-left text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]"
              >
                Move {isHorizontal ? 'Right' : 'Down'}
              </button>
            )}
            {onStripRemovePanel && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onStripRemovePanel(iconCtxMenu.id);
                  setIconCtxMenu(null);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 text-left text-rose-400 hover:bg-rose-500/15"
              >
                <CmCloseIcon size={11} />
                <span>Remove from Strip</span>
              </button>
            )}
            {removedPanels.length > 0 && onStripAddPanel && (
              <>
                <div className="my-1 h-px bg-[var(--cm-border)]" />
                <div className="px-2.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-[var(--cm-text-subtle)]">
                  Add Panel
                </div>
                {removedPanels.map((pid) => (
                  <button
                    key={pid}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onStripAddPanel(pid);
                      setIconCtxMenu(null);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 text-left text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]"
                  >
                    <CmTinyPlusIcon size={11} className="text-[var(--cm-cyan)]" />
                    <span>{STUDIO_DOCK_META_MAP[pid].shortTitle}</span>
                  </button>
                ))}
              </>
            )}
          </div>
        );
      })()}
    </nav>
  );
};

/**
 * Expands strictly one panel on the right dock lane and collapses all other
 * right-docked panels into auto-hide so two panels never expand at the same time.
 */
export function activateSingleRightPanel(
  base: StudioDockLayoutState,
  targetId: StudioDockItemId
): StudioDockLayoutState {
  const nextItems = { ...base.items };

  for (const id of RIGHT_STRIP_PANEL_ORDER) {
    if (id === targetId) continue;
    const st = nextItems[id];
    if (st && st.visible && st.dock === 'right' && !st.autoHide) {
      nextItems[id] = {
        ...st,
        autoHide: true,
        collapsed: false,
        tabGroupId: undefined,
        tabOrder: undefined,
        isActiveTab: undefined,
      };
    }
  }

  nextItems[targetId] = {
    ...nextItems[targetId],
    visible: true,
    dock: 'right',
    lastDock: 'right',
    autoHide: false,
    collapsed: false,
    tabGroupId: undefined,
    tabOrder: undefined,
    isActiveTab: undefined,
  };

  return {
    ...base,
    rightRailWidth: Math.max(base.rightRailWidth, 276),
    items: nextItems,
  };
}

/**
 * Switches all right-docked panels between Auto-Hide ON (0 pinned, hover shows 1)
 * and Auto-Hide OFF (strictly 1 panel pinned open).
 */
export function setAllRightPanelsAutoHide(
  base: StudioDockLayoutState,
  autoHide: boolean,
  activeId: StudioDockItemId = 'panel_layers'
): StudioDockLayoutState {
  if (!autoHide) {
    return activateSingleRightPanel(base, activeId);
  }
  const nextItems = { ...base.items };
  for (const id of RIGHT_STRIP_PANEL_ORDER) {
    const st = nextItems[id];
    if (st && st.visible && st.dock === 'right') {
      nextItems[id] = {
        ...st,
        autoHide: true,
        collapsed: false,
        tabGroupId: undefined,
        tabOrder: undefined,
        isActiveTab: undefined,
      };
    }
  }
  return { ...base, items: nextItems };
}

/**
 * Guarantees at least one panel remains expanded on the right dock lane
 * and prevents multiple right panels from staying expanded simultaneously.
 */
export function ensureOneRightPanelExpanded(
  base: StudioDockLayoutState,
  fallbackId: StudioDockItemId = 'panel_layers',
  excludeId?: StudioDockItemId
): StudioDockLayoutState {
  const pinnedRightIds = RIGHT_STRIP_PANEL_ORDER.filter((id) => {
    const st = base.items[id];
    return st && st.visible && st.dock === 'right' && !st.autoHide;
  });

  if (pinnedRightIds.length === 1) return base;
  if (pinnedRightIds.length > 1) {
    const keepId = pinnedRightIds.find((id) => id !== excludeId) ?? pinnedRightIds[0];
    return activateSingleRightPanel(base, keepId);
  }

  const autoHideCandidate = RIGHT_STRIP_PANEL_ORDER.find((id) => {
    if (id === excludeId) return false;
    const st = base.items[id];
    return st && st.visible && st.dock === 'right' && st.autoHide;
  });

  const promoteId =
    autoHideCandidate ??
    (excludeId !== fallbackId
      ? fallbackId
      : RIGHT_STRIP_PANEL_ORDER.find((id) => id !== excludeId) ?? fallbackId);

  return activateSingleRightPanel(base, promoteId);
}

/**
 * Configures all side panels onto the right-side vertical icon strip matching the
 * modern collapsible palette workflow: Layers pinned open, others ready as auto-hide icons.
 */
export function applyRightStripLayout(base: StudioDockLayoutState): StudioDockLayoutState {
  const nextItems = { ...base.items };
  const autoHideIds: StudioDockItemId[] = [
    'panel_properties',
    'panel_blocks',
    'panel_groups',
    'panel_xrefs',
    'panel_textstyle',
    'panel_dimstyle',
    'panel_pointstyle',
    'panel_hatch',
    'panel_drawing_settings',
    'panel_print_manager',
    'panel_civil_3d',
    'panel_attributes',
    'panel_dynamic_blocks',
    'panel_actions',
    'panel_drawings',
    'panel_platform',
  ];

  nextItems.panel_layers = {
    ...nextItems.panel_layers,
    visible: true,
    dock: 'right',
    lastDock: 'right',
    autoHide: false,
    collapsed: false,
    order: 0,
    tabGroupId: undefined,
    tabOrder: undefined,
    isActiveTab: undefined,
  };

  autoHideIds.forEach((id, idx) => {
    nextItems[id] = {
      ...nextItems[id],
      visible: true,
      dock: 'right',
      lastDock: 'right',
      autoHide: true,
      collapsed: false,
      order: idx + 1,
      tabGroupId: undefined,
      tabOrder: undefined,
      isActiveTab: undefined,
    };
  });

  // Keep Command Console docked at bottom while also accessible from the right strip
  return {
    ...base,
    rightRailWidth: Math.max(base.rightRailWidth, 276),
    items: nextItems,
  };
}

/**
 * Expands strictly one strip panel on the linked dock side ('left' or 'right')
 * and auto-hides other strip panels on that side.
 */
export function activateSingleSidePanel(
  base: StudioDockLayoutState,
  targetId: StudioDockItemId,
  side: StudioPanelStripDockSide
): StudioDockLayoutState {
  const nextItems = { ...base.items };
  for (const id of RIGHT_STRIP_PANEL_ORDER) {
    if (id === targetId) continue;
    const st = nextItems[id];
    if (st && st.visible && (st.dock === 'left' || st.dock === 'right') && !st.autoHide) {
      nextItems[id] = {
        ...st,
        dock: side,
        lastDock: side,
        autoHide: true,
        collapsed: false,
        tabGroupId: undefined,
        tabOrder: undefined,
        isActiveTab: undefined,
      };
    }
  }
  nextItems[targetId] = {
    ...nextItems[targetId],
    visible: true,
    dock: side,
    lastDock: side,
    autoHide: false,
    collapsed: false,
    tabGroupId: undefined,
    tabOrder: undefined,
    isActiveTab: undefined,
  };
  return {
    ...base,
    ...(side === 'right'
      ? { rightRailWidth: Math.max(base.rightRailWidth, 276) }
      : { leftRailWidth: Math.max(base.leftRailWidth, 276) }),
    items: nextItems,
  };
}

/**
 * Switches all strip panels on the linked side between Auto-Hide ON and OFF.
 */
export function setAllSidePanelsAutoHide(
  base: StudioDockLayoutState,
  autoHide: boolean,
  side: StudioPanelStripDockSide,
  activeId: StudioDockItemId = 'panel_layers'
): StudioDockLayoutState {
  if (!autoHide) {
    return activateSingleSidePanel(base, activeId, side);
  }
  const nextItems = { ...base.items };
  for (const id of RIGHT_STRIP_PANEL_ORDER) {
    const st = nextItems[id];
    if (st && st.visible && (st.dock === 'left' || st.dock === 'right')) {
      nextItems[id] = {
        ...st,
        dock: side,
        lastDock: side,
        autoHide: true,
        collapsed: false,
        tabGroupId: undefined,
        tabOrder: undefined,
        isActiveTab: undefined,
      };
    }
  }
  return { ...base, items: nextItems };
}

/**
 * Migrates any side-docked or auto-hidden strip panels to follow the Panels Strip
 * whenever it docks to the opposite side ('left' ↔ 'right').
 */
export function migrateStripPanelsToSide(
  base: StudioDockLayoutState,
  side: StudioPanelStripDockSide
): StudioDockLayoutState {
  const nextItems = { ...base.items };
  let changed = false;
  for (const id of RIGHT_STRIP_PANEL_ORDER) {
    const st = nextItems[id];
    if (!st) continue;
    if ((st.dock === 'left' || st.dock === 'right') && st.dock !== side) {
      nextItems[id] = { ...st, dock: side, lastDock: side };
      changed = true;
    } else if (st.autoHide && st.lastDock !== side && st.dock !== 'float') {
      nextItems[id] = { ...st, dock: side, lastDock: side };
      changed = true;
    }
  }
  return changed ? { ...base, items: nextItems } : base;
}



