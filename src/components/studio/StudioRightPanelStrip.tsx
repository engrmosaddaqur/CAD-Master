import React from 'react';
import {
  CmBlocksIcon,
  CmFolderIcon,
  CmLayersIcon,
  CmPanelsIcon,
  CmPlatformIcon,
  CmPropsIcon,
  CmTerminalIcon,
} from './StudioIcons';
import {
  STUDIO_DOCK_META_MAP,
  type StudioDockItemId,
  type StudioDockLayoutState,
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
  onIconClick: (id: StudioDockItemId) => void;
  onIconHoverEnter: (id: StudioDockItemId) => void;
  onIconHoverLeave: (id: StudioDockItemId) => void;
  onStripHoverEnter?: () => void;
  onStripHoverLeave?: () => void;
  onCollapseToggle?: () => void;
  onToggleAutoHideMode?: () => void;
}

/**
 * Single-column 40px right-side vertical icon strip supporting 3 exact conditions:
 * 1. No panel selected: bare icon strip (no highlight, no top chevron, no vertical tab).
 * 2. Panel selected & expanded: highlighted icon + top « chevron + docked panel.
 * 3. Panel selected & Auto-Hide ON: highlighted icon + top « chevron + slim vertical tab (hover peeks drawer).
 */
export const StudioRightPanelStrip: React.FC<StudioRightPanelStripProps> = ({
  layout,
  activeAutoHideId,
  highlightedId,
  selectedPanelId,
  autoHideEnabled,
  onIconClick,
  onIconHoverEnter,
  onIconHoverLeave,
  onStripHoverEnter,
  onStripHoverLeave,
  onCollapseToggle,
}) => {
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

  return (
    <nav
      data-panel-icon-strip="right"
      data-right-panel-mode={panelMode}
      aria-label="Panels Icon Strip"
      onMouseEnter={() => {
        if (isAutoHideOn && effectiveSelectedId) {
          onStripHoverEnter?.();
        }
      }}
      onMouseLeave={() => {
        if (isAutoHideOn && effectiveSelectedId) {
          onStripHoverLeave?.();
        }
      }}
      className="w-10 shrink-0 h-full flex flex-col items-center py-1.5 gap-1 border-l border-[var(--cm-border)] bg-[var(--cm-surface-solid)] select-none z-30"
    >
      <div className="flex flex-col items-center gap-1 flex-1 min-h-0 overflow-y-auto no-scrollbar w-full px-1">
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
          // Condition 1: zero highlighted icons
          // Condition 2: pinned expanded icon highlighted
          // Condition 3: selected auto-hide icon (or hovered preview) highlighted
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
                  className="w-5 h-px bg-[var(--cm-border)] shrink-0"
                />
              )}
              <button
                type="button"
                data-panel-strip-icon={id}
                data-autohide-tab={id}
                onMouseEnter={() => {
                  if (isAutoHideOn && id === effectiveSelectedId) onIconHoverEnter(id);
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



