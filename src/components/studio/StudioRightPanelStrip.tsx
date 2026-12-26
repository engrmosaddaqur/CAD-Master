import React, { useEffect, useRef, useState } from 'react';
import {
  CmBlocksIcon,
  CmDockBottomIcon,
  CmDockLeftIcon,
  CmDockRightIcon,
  CmDockTopIcon,
  CmFloatWindowIcon,
  CmFolderIcon,
  CmGripLineIcon,
  CmLayersIcon,
  CmMoreDotsIcon,
  CmPanelsIcon,
  CmPlatformIcon,
  CmPropsIcon,
  CmTerminalIcon,
} from './StudioIcons';
import {
  STUDIO_DOCK_META_MAP,
  getPanelStripOrientation,
  getPanelStripState,
  type StudioDockItemId,
  type StudioDockLayoutState,
  type StudioDockZone,
} from '../../engine/studioDocking';

export const RIGHT_STRIP_PANEL_ORDER: StudioDockItemId[] = [
  'panel_layers',
  'panel_properties',
  'panel_blocks',
  'panel_actions',
  'panel_drawings',
  'panel_platform',
  'panel_command',
];

const PANEL_ICON_MAP: Record<StudioDockItemId, React.FC<{ size?: number; className?: string }>> = {
  tb_standard: CmPanelsIcon,
  tb_draw: CmPanelsIcon,
  tb_modify: CmPanelsIcon,
  tb_dimension: CmPanelsIcon,
  tb_annotate: CmPanelsIcon,
  tb_layers: CmPanelsIcon,
  tb_blocks: CmPanelsIcon,
  tb_view: CmPanelsIcon,
  tb_inquiry: CmPanelsIcon,
  tb_solid3d: CmPanelsIcon,
  tb_engineering: CmPanelsIcon,
  tb_dynamic: CmPanelsIcon,
  panel_layers: CmLayersIcon,
  panel_properties: CmPropsIcon,
  panel_blocks: CmBlocksIcon,
  panel_actions: CmPanelsIcon,
  panel_drawings: CmFolderIcon,
  panel_platform: CmPlatformIcon,
  panel_command: CmTerminalIcon,
};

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
  onStripDockChange?: (dock: StudioDockZone) => void;
  onStripToggleFloat?: () => void;
  onStripToggleOrientation?: () => void;
}

/**
 * Floating & 4-side dockable panels icon strip with a toolbar-style 1-row solid line grip.
 * Supports 3 exact panel selection conditions:
 * 1. No panel selected: bare icon strip (no highlight, no vertical tab).
 * 2. Panel selected & expanded: highlighted icon + overlay panel.
 * 3. Panel selected & Auto-Hide ON: highlighted icon + slim vertical tab (hover peeks drawer).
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
}) => {
  const strip = getPanelStripState(layout);
  const orientation = getPanelStripOrientation(strip);
  const isHorizontal = orientation === 'horizontal';
  const isFloating = strip.dock === 'float';
  const locked = layout.locked;

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const hasAnyPinnedRight = RIGHT_STRIP_PANEL_ORDER.some((id) => {
    const st = layout.items[id];
    return st && st.visible && st.dock === 'right' && !st.autoHide;
  });

  // Determine the 3-state condition explicitly
  const effectiveSelectedId: StudioDockItemId | null =
    selectedPanelId !== undefined
      ? selectedPanelId
      : hasAnyPinnedRight
        ? RIGHT_STRIP_PANEL_ORDER.find((id) => {
            const st = layout.items[id];
            return st && st.visible && st.dock === 'right' && !st.autoHide;
          }) ?? null
        : highlightedId && RIGHT_STRIP_PANEL_ORDER.includes(highlightedId)
          ? highlightedId
          : null;

  const isNoneSelected = !effectiveSelectedId && !activeAutoHideId;
  const isAutoHideOn = !isNoneSelected && (autoHideEnabled ?? !hasAnyPinnedRight);
  const panelMode: 'none' | 'expanded' | 'autohide' = isNoneSelected
    ? 'none'
    : isAutoHideOn
      ? 'autohide'
      : 'expanded';

  const dockEdgeCls =
    strip.dock === 'right'
      ? 'w-10 h-full flex-col py-1 border-l border-[var(--cm-border)]'
      : strip.dock === 'left'
        ? 'w-10 h-full flex-col py-1 border-r border-[var(--cm-border)]'
        : strip.dock === 'top'
          ? 'h-10 w-full flex-row px-1.5 border-b border-[var(--cm-border)]'
          : strip.dock === 'bottom'
            ? 'h-10 w-full flex-row px-1.5 border-t border-[var(--cm-border)]'
            : isHorizontal
              ? 'h-10 flex-row px-1.5 rounded-xl border border-[var(--cm-border-strong)] shadow-[var(--cm-shadow)]'
              : 'w-10 flex-col py-1 rounded-xl border border-[var(--cm-border-strong)] shadow-[var(--cm-shadow)]';

  const menuAlignCls = (() => {
    if (strip.dock === 'right') return 'right-full mr-1.5 bottom-0';
    if (strip.dock === 'left') return 'left-full ml-1.5 bottom-0';
    if (strip.dock === 'top') return 'top-full mt-1.5 right-0';
    if (strip.dock === 'bottom') return 'bottom-full mb-1.5 right-0';
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
    const openLeft = strip.floatX > vw - 210;
    const openUp = strip.floatY > vh - 240;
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

  const dockOptions: Array<{ zone: StudioDockZone; label: string; icon: React.ReactNode }> = [
    { zone: 'left', label: 'Dock Left', icon: <CmDockLeftIcon size={13} /> },
    { zone: 'right', label: 'Dock Right', icon: <CmDockRightIcon size={13} /> },
    { zone: 'top', label: 'Dock Top', icon: <CmDockTopIcon size={13} /> },
    { zone: 'bottom', label: 'Dock Bottom', icon: <CmDockBottomIcon size={13} /> },
    { zone: 'float', label: 'Float (Full Screen)', icon: <CmFloatWindowIcon size={13} /> },
  ];

  return (
    <nav
      data-panel-icon-strip={strip.dock}
      data-panel-strip-orientation={orientation}
      data-right-panel-mode={panelMode}
      aria-label="Panels Icon Strip"
      style={floatingStyle}
      onMouseEnter={() => {
        if (strip.dock === 'right' && isAutoHideOn && effectiveSelectedId) {
          onStripHoverEnter?.();
        }
      }}
      onMouseLeave={() => {
        if (strip.dock === 'right' && isAutoHideOn && effectiveSelectedId) {
          onStripHoverLeave?.();
        }
      }}
      className={`${
        isFloating ? 'fixed' : 'relative shrink-0 z-30'
      } flex items-center gap-1 bg-[var(--cm-surface-solid)]/96 backdrop-blur-sm select-none transition-opacity ${dockEdgeCls} ${
        isBeingDragged ? 'opacity-70 ring-1 ring-[var(--cm-cyan)]' : ''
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
          setMenuOpen((v) => !v);
        }}
        title={
          locked
            ? 'Panels Strip (Layout locked)'
            : isFloating
              ? 'Drag to move anywhere or dock on any side · Double-click to rotate · Right-click for dock menu'
              : 'Drag Panels Strip to float full-screen or dock any side · Double-click to float · Right-click for dock menu'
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
          className="text-[var(--cm-text-subtle)] group-hover/grip:text-[var(--cm-cyan)] transition-colors"
        />
      </div>

      <div
        aria-hidden="true"
        className={isHorizontal ? 'w-px h-5 bg-[var(--cm-border)] shrink-0' : 'w-5 h-px bg-[var(--cm-border)] shrink-0'}
      />

      {/* Panel icons */}
      <div
        className={`flex items-center gap-1 min-w-0 min-h-0 no-scrollbar ${
          isHorizontal
            ? 'flex-row overflow-x-auto h-full py-1'
            : 'flex-col flex-1 overflow-y-auto w-full px-1'
        }`}
      >
        {RIGHT_STRIP_PANEL_ORDER.map((id, idx) => {
          const st = layout.items[id];
          const meta = STUDIO_DOCK_META_MAP[id];
          const Icon = PANEL_ICON_MAP[id];
          const isSlideOutOpen = isAutoHideOn && activeAutoHideId === id;
          const isPinnedActive = Boolean(
            panelMode === 'expanded' &&
              st &&
              st.visible &&
              !st.autoHide &&
              st.dock === 'right' &&
              (!st.tabGroupId || st.isActiveTab !== false)
          );
          const isPinnedInBackground = Boolean(
            st && st.visible && !st.autoHide && st.dock !== 'right'
          );
          const isHighlighted =
            panelMode !== 'none' &&
            (isSlideOutOpen ||
              isPinnedActive ||
              Boolean(isAutoHideOn && !activeAutoHideId && effectiveSelectedId === id));

          const stateHint = isPinnedActive
            ? 'Expanded — click to close'
            : isSlideOutOpen
              ? 'Auto-Hide preview — click to pin open'
              : isAutoHideOn && effectiveSelectedId === id
                ? 'Auto-Hide tab — hover to peek or click to expand'
                : isAutoHideOn
                  ? 'Hover to peek or click to expand'
                  : isPinnedInBackground
                    ? `Open (${st.dock}) — click to move to right`
                    : 'Click to open panel';

          return (
            <React.Fragment key={id}>
              {idx > 0 && (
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
                onMouseEnter={() => {
                  if (strip.dock === 'right' && isAutoHideOn && id === effectiveSelectedId) {
                    onIconHoverEnter(id);
                  }
                }}
                onClick={() => onIconClick(id)}
                title={`${meta.shortTitle} — ${stateHint}`}
                aria-label={meta.title}
                aria-pressed={isHighlighted}
                className={`group relative w-8 h-8 rounded-md flex items-center justify-center transition-all duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] shrink-0 ${
                  isHighlighted
                    ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-cyan)] shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--cm-cyan)_35%,transparent)]'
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
      </div>

      {/* Compact dock position & orientation menu */}
      {(onStripDockChange || onStripToggleOrientation || onStripToggleFloat) && (
        <>
          <div
            aria-hidden="true"
            className={isHorizontal ? 'w-px h-5 bg-[var(--cm-border)] shrink-0' : 'w-5 h-px bg-[var(--cm-border)] shrink-0'}
          />
          <div ref={menuRef} className="relative shrink-0 flex items-center justify-center">
            <button
              type="button"
              data-panel-strip-menu-btn="true"
              onClick={() => setMenuOpen((v) => !v)}
              title="Panels Strip dock & float options"
              aria-label="Panels Strip dock options"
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
                aria-label="Panels Strip dock options"
                className={`absolute ${menuAlignCls} z-[220] w-44 py-1 rounded-lg border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] shadow-[var(--cm-shadow)] text-[11.5px]`}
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
                  <>
                    <div className="my-1 h-px bg-[var(--cm-border)]" />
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
                      <span>
                        Switch to {isHorizontal ? 'Vertical' : 'Horizontal'}
                      </span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </>
      )}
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



