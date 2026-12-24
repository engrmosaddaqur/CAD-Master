import React from 'react';
import {
  CmBlocksIcon,
  CmChevronsLeftIcon,
  CmChevronsRightIcon,
  CmFolderIcon,
  CmLayersIcon,
  CmPanelsIcon,
  CmPinIcon,
  CmPinOffIcon,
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
  tb_annotate: CmPanelsIcon,
  tb_engineering: CmPanelsIcon,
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
  autoHideEnabled?: boolean;
  onIconClick: (id: StudioDockItemId) => void;
  onIconHoverEnter: (id: StudioDockItemId) => void;
  onIconHoverLeave: (id: StudioDockItemId) => void;
  onToggleAutoHideMode?: () => void;
}

/**
 * Single-column 40px right-side vertical icon strip matching the video workflow:
 * top «/» collapse-expand button, crisp icon separators, single active panel expansion,
 * and Auto-Hide ON/OFF pin control.
 */
export const StudioRightPanelStrip: React.FC<StudioRightPanelStripProps> = ({
  layout,
  activeAutoHideId,
  highlightedId,
  autoHideEnabled,
  onIconClick,
  onIconHoverEnter,
  onIconHoverLeave,
  onToggleAutoHideMode,
}) => {
  const hasAnyPinnedRight = RIGHT_STRIP_PANEL_ORDER.some((id) => {
    const st = layout.items[id];
    return st && st.visible && st.dock === 'right' && !st.autoHide;
  });
  const isAutoHideOn = autoHideEnabled ?? !hasAnyPinnedRight;
  const activePanelId: StudioDockItemId =
    activeAutoHideId && RIGHT_STRIP_PANEL_ORDER.includes(activeAutoHideId)
      ? activeAutoHideId
      : highlightedId && RIGHT_STRIP_PANEL_ORDER.includes(highlightedId)
        ? highlightedId
        : 'panel_layers';

  return (
    <nav
      data-panel-icon-strip="right"
      aria-label="Panels Icon Strip"
      className="w-10 shrink-0 h-full flex flex-col items-center py-1.5 gap-1 border-l border-[var(--cm-border)] bg-[var(--cm-surface-solid)] select-none z-30"
    >
      <button
        type="button"
        data-panel-strip-collapse-btn="true"
        onClick={() => onIconClick(activePanelId)}
        title={isAutoHideOn ? 'Expand Panel' : 'Collapse Panel'}
        aria-label={isAutoHideOn ? 'Expand Panel' : 'Collapse Panel'}
        className="w-8 h-7 rounded-md flex items-center justify-center text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors shrink-0"
      >
        {isAutoHideOn ? (
          <CmChevronsLeftIcon size={15} />
        ) : (
          <CmChevronsRightIcon size={15} />
        )}
      </button>
      <div aria-hidden="true" className="w-5 h-px bg-[var(--cm-border)] shrink-0" />

      <div className="flex flex-col items-center gap-1 flex-1 min-h-0 overflow-y-auto no-scrollbar w-full px-1">
        {RIGHT_STRIP_PANEL_ORDER.map((id, idx) => {
          const st = layout.items[id];
          const meta = STUDIO_DOCK_META_MAP[id];
          const Icon = PANEL_ICON_MAP[id];
          const isSlideOutOpen = isAutoHideOn && activeAutoHideId === id;
          const isPinnedActive = Boolean(
            !isAutoHideOn &&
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
            isSlideOutOpen ||
            isPinnedActive ||
            Boolean(isAutoHideOn && !activeAutoHideId && highlightedId === id);

          const stateHint = isPinnedActive
            ? 'Expanded — click to collapse'
            : isSlideOutOpen
              ? 'Auto-Hide preview — click to pin open'
              : isAutoHideOn
                ? 'Collapsed — hover to peek or click to expand'
                : isPinnedInBackground
                  ? `Open (${st.dock}) — click to move to right`
                  : 'Collapsed — click to expand';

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
                  if (isAutoHideOn) onIconHoverEnter(id);
                }}
                onMouseLeave={() => {
                  if (isAutoHideOn) onIconHoverLeave(id);
                }}
                onClick={() => onIconClick(id)}
                title={`${meta.shortTitle} — ${stateHint}`}
                aria-label={meta.title}
                aria-pressed={isHighlighted}
                className={`group relative w-8 h-8 rounded-md flex items-center justify-center transition-all duration-150 shrink-0 ${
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

      {onToggleAutoHideMode && (
        <>
          <div className="w-5 h-px bg-[var(--cm-border)] my-0.5 shrink-0" />
          <button
            type="button"
            data-panel-autohide-toggle="right"
            onClick={onToggleAutoHideMode}
            title={
              isAutoHideOn
                ? 'Auto-Hide: ON (click to pin panel open)'
                : 'Auto-Hide: OFF (click to enable Auto-Hide)'
            }
            aria-label={isAutoHideOn ? 'Turn Auto-Hide off' : 'Turn Auto-Hide on'}
            aria-pressed={isAutoHideOn}
            className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors shrink-0 ${
              isAutoHideOn
                ? 'text-[var(--cm-text-subtle)] hover:text-[var(--cm-cyan)] hover:bg-[var(--cm-surface-hover)]'
                : 'text-[var(--cm-cyan)] bg-[var(--cm-accent-soft)] hover:brightness-110'
            }`}
          >
            {isAutoHideOn ? <CmPinOffIcon size={14} /> : <CmPinIcon size={14} />}
          </button>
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



