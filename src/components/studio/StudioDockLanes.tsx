import React, { useEffect, useRef, useState } from 'react';
import {
  CmDockBottomIcon,
  CmDockLeftIcon,
  CmDockRightIcon,
  CmDockTopIcon,
  CmFloatWindowIcon,
  CmGripLineIcon,
  CmPinIcon,
} from './StudioIcons';
import {
  STUDIO_DOCK_CATALOG,
  STUDIO_DOCK_META_MAP,
  STUDIO_RAIL_LIMITS,
  getAutoHideItemsInDockZone,
  getFloatingSlots,
  getPanelStripLinkedSide,
  getPanelStripState,
  getPinnedItemsInDockZone,
  getPinnedSlotsInDockZone,
  type StudioDockItemId,
  type StudioDockItemMeta,
  type StudioDockLayoutState,
  type StudioDockZone,
  type StudioPanelStripDockZone,
} from '../../engine/studioDocking';
import { StudioDockSurface, type ActiveDockDragState } from './StudioDockSurface';
import {
  StudioToolbarButtons,
  isStudioToolbarId,
  type StudioToolbarActions,
} from './StudioDockToolbars';
import {
  StudioPanelContent,
  type StudioPanelContextProps,
  type StudioPanelItemId,
} from './StudioDockPanels';
import { RIGHT_STRIP_PANEL_ORDER, StudioRightPanelStrip } from './StudioRightPanelStrip';

export interface ActivePanelStripDragState {
  targetDock: StudioDockZone;
  pointerX: number;
  pointerY: number;
  isFromDocked: boolean;
}

export interface ActiveAutoHideState {
  id: StudioDockItemId;
  pinnedOpen: boolean; // true when opened by click (stays until blur/outside/Esc); false when hover-peek
}

export interface StudioDockHandlers {
  onStartDrag: (
    itemId: StudioDockItemId,
    e: React.PointerEvent,
    options?: { dragMode?: 'item' | 'tab' | 'group'; groupItemIds?: StudioDockItemId[] }
  ) => void;
  onDockChange: (itemId: StudioDockItemId, dock: StudioDockZone, groupItemIds?: StudioDockItemId[]) => void;
  onToggleCollapse: (itemId: StudioDockItemId, groupItemIds?: StudioDockItemId[]) => void;
  onToggleFloat?: (itemId: StudioDockItemId, groupItemIds?: StudioDockItemId[]) => void;
  onToggleAutoHide?: (itemId: StudioDockItemId) => void;
  onSelectTab?: (groupId: string, tabId: StudioDockItemId) => void;
  onDetachTab?: (tabId: StudioDockItemId) => void;
  onGroupWith?: (draggedId: StudioDockItemId, targetId: StudioDockItemId) => void;
  onClose: (itemId: StudioDockItemId, groupItemIds?: StudioDockItemId[]) => void;
  onFocus: (itemId: StudioDockItemId, groupItemIds?: StudioDockItemId[]) => void;
  onResizeFloating: (
    itemId: StudioDockItemId,
    width: number,
    height: number,
    floatX?: number,
    floatY?: number,
    groupItemIds?: StudioDockItemId[]
  ) => void;
  onResizeRail: (rail: 'left' | 'right' | 'top' | 'bottom', e: React.PointerEvent) => void;
  onResetRail?: (rail: 'left' | 'right' | 'top' | 'bottom') => void;
  onNudgeRail?: (rail: 'left' | 'right' | 'top' | 'bottom', deltaPx: number) => void;
  onResizePair?: (
    firstId: StudioDockItemId,
    secondId: StudioDockItemId,
    orientation: 'vertical' | 'horizontal',
    e: React.PointerEvent
  ) => void;
  onResetPair?: (firstId: StudioDockItemId, secondId: StudioDockItemId) => void;
  onNudgePair?: (firstId: StudioDockItemId, secondId: StudioDockItemId, deltaRatio: number) => void;
  onOpenDimensions?: () => void;
  onAutoHideHoverEnter?: (id: StudioDockItemId) => void;
  onAutoHideHoverLeave?: (id: StudioDockItemId) => void;
  onAutoHideClick?: (id: StudioDockItemId) => void;
  onAutoHideDismiss?: () => void;
  onRightStripClick?: (id: StudioDockItemId) => void;
  onRightStripCollapseToggle?: () => void;
  onToggleAutoHideAllRight?: () => void;
  onStartPanelStripDrag?: (e: React.PointerEvent) => void;
  onPanelStripDockChange?: (dock: StudioPanelStripDockZone) => void;
  onPanelStripToggleFloat?: () => void;
  onPanelStripToggleOrientation?: () => void;
  onPanelStripReorderPanel?: (draggedId: StudioDockItemId, targetIndex: number) => void;
  onPanelStripAddPanel?: (panelId: StudioDockItemId) => void;
  onPanelStripRemovePanel?: (panelId: StudioDockItemId) => void;
  onPanelStripResetPanels?: () => void;
}

function getGroupTargetCandidates(layout: StudioDockLayoutState): StudioDockItemMeta[] {
  return STUDIO_DOCK_CATALOG.filter(
    (meta) => meta.kind !== 'toolbar' && layout.items[meta.id]?.visible && !layout.items[meta.id]?.autoHide
  );
}

interface LaneSharedProps {
  layout: StudioDockLayoutState;
  toolbarActions: StudioToolbarActions;
  panelCtx: StudioPanelContextProps;
  handlers: StudioDockHandlers;
  activeDrag?: ActiveDockDragState | null;
  activePanelStripDrag?: ActivePanelStripDragState | null;
  activeAutoHide?: ActiveAutoHideState | null;
  selectedRightPanelId?: StudioDockItemId | null;
  rightAutoHideMode?: boolean;
  panelsOnly?: boolean;
}

function computeStripSelection(
  layout: StudioDockLayoutState,
  selectedRightPanelId?: StudioDockItemId | null,
  rightAutoHideMode?: boolean,
  activeAutoHide?: ActiveAutoHideState | null
): { effectiveSelectedId: StudioDockItemId | null; isAutoHideCondition: boolean } {
  const strip = getPanelStripState(layout);
  const linkedSide = getPanelStripLinkedSide(strip);
  const sideSlots = getPinnedSlotsInDockZone(layout, linkedSide, ['panel', 'palette']).slice(0, 1);
  const sideAutoHideIds = getAutoHideItemsInDockZone(layout, linkedSide);
  const effectiveSelectedId =
    selectedRightPanelId !== undefined
      ? selectedRightPanelId
      : activeAutoHide?.id && sideAutoHideIds.includes(activeAutoHide.id)
        ? activeAutoHide.id
        : sideSlots.length > 0
          ? sideSlots[0].activeId
          : RIGHT_STRIP_PANEL_ORDER.find((id) => {
              const st = layout.items[id];
              return st && st.visible && st.dock === linkedSide && !st.autoHide;
            }) ?? null;
  const isAutoHideCondition = Boolean(
    effectiveSelectedId &&
      (rightAutoHideMode ?? sideSlots.length === 0) &&
      sideSlots.length === 0
  );
  return { effectiveSelectedId, isAutoHideCondition };
}

function renderPanelStripElement(
  layout: StudioDockLayoutState,
  handlers: StudioDockHandlers,
  activeAutoHide: ActiveAutoHideState | null | undefined,
  activePanelStripDrag: ActivePanelStripDragState | null | undefined,
  selectedRightPanelId?: StudioDockItemId | null,
  rightAutoHideMode?: boolean
) {
  const { effectiveSelectedId, isAutoHideCondition } = computeStripSelection(
    layout,
    selectedRightPanelId,
    rightAutoHideMode,
    activeAutoHide
  );
  return (
    <StudioRightPanelStrip
      layout={layout}
      activeAutoHideId={activeAutoHide?.id}
      selectedPanelId={effectiveSelectedId}
      highlightedId={effectiveSelectedId}
      autoHideEnabled={isAutoHideCondition}
      isBeingDragged={Boolean(activePanelStripDrag)}
      onIconClick={(id) => handlers.onRightStripClick?.(id)}
      onIconHoverEnter={(id) => handlers.onAutoHideHoverEnter?.(id)}
      onIconHoverLeave={(id) => handlers.onAutoHideHoverLeave?.(id)}
      onStripHoverEnter={() => {
        if (isAutoHideCondition && effectiveSelectedId) {
          handlers.onAutoHideHoverEnter?.(effectiveSelectedId);
        }
      }}
      onStripHoverLeave={() => {
        if (isAutoHideCondition && effectiveSelectedId) {
          handlers.onAutoHideHoverLeave?.(effectiveSelectedId);
        }
      }}
      onCollapseToggle={handlers.onRightStripCollapseToggle}
      onToggleAutoHideMode={handlers.onToggleAutoHideAllRight}
      onStartStripDrag={handlers.onStartPanelStripDrag}
      onStripDockChange={handlers.onPanelStripDockChange}
      onStripToggleFloat={handlers.onPanelStripToggleFloat}
      onStripToggleOrientation={handlers.onPanelStripToggleOrientation}
      onStripReorderPanel={handlers.onPanelStripReorderPanel}
      onStripAddPanel={handlers.onPanelStripAddPanel}
      onStripRemovePanel={handlers.onPanelStripRemovePanel}
      onStripResetPanels={handlers.onPanelStripResetPanels}
    />
  );
}

function renderDockItemBody(
  id: StudioDockItemId,
  orientation: 'horizontal' | 'vertical' | 'grid',
  toolbarActions: StudioToolbarActions,
  panelCtx: StudioPanelContextProps
): React.ReactNode {
  if (isStudioToolbarId(id)) {
    return (
      <StudioToolbarButtons
        toolbarId={id}
        orientation={orientation}
        actions={toolbarActions}
      />
    );
  }
  return <StudioPanelContent panelId={id as StudioPanelItemId} ctx={panelCtx} />;
}

const DockSplitter: React.FC<{
  direction: 'col' | 'row';
  title: string;
  onPointerDown: (e: React.PointerEvent) => void;
  onDoubleClick?: () => void;
  onKeyNudge?: (deltaPx: number) => void;
  value?: number;
  min?: number;
  max?: number;
  className?: string;
}> = ({
  direction,
  title,
  onPointerDown,
  onDoubleClick,
  onKeyNudge,
  value,
  min,
  max,
  className = '',
}) => {
  const isCol = direction === 'col';
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 25 : 10;
    if (isCol) {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        onKeyNudge?.(step);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onKeyNudge?.(-step);
      }
    } else {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        onKeyNudge?.(step);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        onKeyNudge?.(-step);
      }
    }
    if (e.key === 'Home' || e.key === 'Enter') {
      e.preventDefault();
      onDoubleClick?.();
    }
  };

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation={isCol ? 'vertical' : 'horizontal'}
      aria-label={title}
      aria-valuenow={value !== undefined ? Math.round(value) : undefined}
      aria-valuemin={min}
      aria-valuemax={max}
      onPointerDown={onPointerDown}
      onDoubleClick={onDoubleClick}
      onKeyDown={handleKeyDown}
      title={title}
      className={`group relative shrink-0 z-30 flex items-center justify-center touch-none select-none focus:outline-none ${
        isCol ? 'w-[6px] -mx-[2.5px] cursor-col-resize' : 'h-[6px] -my-[2.5px] cursor-row-resize'
      } ${className}`}
    >
      <div
        className={`rounded-full transition-colors ${
          isCol ? 'w-[2px] h-full' : 'h-[2px] w-full'
        } bg-transparent group-hover:bg-[var(--cm-accent)] group-focus-visible:bg-[var(--cm-cyan)] group-active:bg-[var(--cm-cyan)]`}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute flex items-center justify-center gap-[2px] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 group-active:opacity-100 transition-opacity ${
          isCol ? 'flex-col py-1 px-[1px]' : 'flex-row px-1 py-[1px]'
        }`}
      >
        <span
          className={`rounded-full bg-[var(--cm-cyan)] ${
            isCol ? 'w-[2.5px] h-5' : 'h-[2.5px] w-5'
          }`}
        />
      </div>
    </div>
  );
};

const DropSlotIndicator: React.FC<{ orientation: 'row' | 'col'; toolbar?: boolean }> = ({
  orientation,
  toolbar = false,
}) => (
  <div
    aria-hidden="true"
    data-dock-drop-line={orientation}
    className={`pointer-events-none shrink-0 z-50 rounded-full bg-[var(--cm-cyan)] shadow-[0_0_10px_var(--cm-cyan),0_0_20px_color-mix(in_srgb,var(--cm-cyan)_65%,transparent)] animate-pulse ${
      orientation === 'row'
        ? toolbar
          ? 'h-[3px] w-7 my-0.5 self-center'
          : 'h-[3px] w-full my-0.5'
        : toolbar
          ? 'w-[3px] h-7 mx-0.5 self-center'
          : 'w-[3px] h-full mx-0.5'
    }`}
  />
);

function getToolbarInsertMatch(
  activeDrag: ActiveDockDragState | null | undefined,
  zone: StudioDockZone,
  siblingsWithoutDraggedCount: number
): number | null {
  if (
    !activeDrag ||
    !isStudioToolbarId(activeDrag.itemId) ||
    activeDrag.targetTabDrop ||
    activeDrag.targetDock !== zone ||
    activeDrag.insertIndex === undefined
  ) {
    return null;
  }
  return Math.max(0, Math.min(siblingsWithoutDraggedCount, activeDrag.insertIndex));
}

const AutoHideEdgeStrip: React.FC<{
  side: Exclude<StudioDockZone, 'float'>;
  ids: StudioDockItemId[];
  activeId?: StudioDockItemId | null;
  onHoverEnter?: (id: StudioDockItemId) => void;
  onHoverLeave?: (id: StudioDockItemId) => void;
  onClick?: (id: StudioDockItemId) => void;
}> = ({ side, ids, activeId, onHoverEnter, onHoverLeave, onClick }) => {
  if (ids.length === 0) return null;
  const isVertical = side === 'left' || side === 'right';
  const borderCls =
    side === 'left'
      ? 'border-r'
      : side === 'right'
        ? 'border-l'
        : side === 'top'
          ? 'border-b'
          : 'border-t';

  return (
    <div
      data-autohide-strip={side}
      aria-label={`${side} auto-hide panel tabs`}
      className={`shrink-0 flex ${
        isVertical
          ? 'flex-col w-7 h-full py-1.5 gap-1 items-center overflow-y-auto no-scrollbar'
          : 'flex-row h-7 w-full px-2 gap-1 items-center overflow-x-auto no-scrollbar'
      } ${borderCls} border-[var(--cm-border)] bg-[var(--cm-surface-muted)] z-30 select-none`}
    >
      {ids.map((id) => {
        const meta = STUDIO_DOCK_META_MAP[id];
        const isOpen = activeId === id;
        return (
          <button
            key={`ah_${id}`}
            type="button"
            data-autohide-tab={id}
            onMouseEnter={() => onHoverEnter?.(id)}
            onMouseLeave={() => onHoverLeave?.(id)}
            onClick={() => onClick?.(id)}
            title={`${meta.title} (hover or click to slide out)`}
            aria-expanded={isOpen}
            className={`group rounded-md border flex items-center justify-center gap-1 transition-colors text-[10.5px] font-medium whitespace-nowrap ${
              isVertical ? 'w-5 py-2.5 px-0.5' : 'h-5 px-2.5'
            } ${
              isOpen
                ? 'bg-[var(--cm-accent)] text-[var(--cm-accent-fg)] border-[var(--cm-cyan)] shadow-sm'
                : 'bg-[var(--cm-surface-solid)] text-[var(--cm-text-muted)] border-[var(--cm-border)] hover:text-[var(--cm-text)] hover:border-[var(--cm-accent)] hover:bg-[var(--cm-surface-hover)]'
            }`}
          >
            <CmPinIcon
              size={10}
              className={`shrink-0 -rotate-45 ${
                isOpen ? 'text-[var(--cm-accent-fg)]' : 'text-[var(--cm-cyan)]/80'
              }`}
            />
            <span
              style={
                isVertical
                  ? {
                      writingMode: 'vertical-rl',
                      transform: side === 'left' ? 'rotate(180deg)' : undefined,
                    }
                  : undefined
              }
              className="leading-none tracking-wide"
            >
              {meta.shortTitle}
            </span>
          </button>
        );
      })}
    </div>
  );
};

function getSiblingInsertMatch(
  activeDrag: ActiveDockDragState | null | undefined,
  zone: StudioDockZone,
  siblingsWithoutDraggedCount: number
): number | null {
  if (
    !activeDrag ||
    activeDrag.targetTabDrop ||
    activeDrag.targetDock !== zone ||
    activeDrag.insertIndex === undefined
  ) {
    return null;
  }
  return Math.max(0, Math.min(siblingsWithoutDraggedCount, activeDrag.insertIndex));
}

/* ── Top Horizontal Dock Lane (Standard Tools Bar + docked top toolbars/panels + top auto-hide tabs) ── */
export const StudioTopDockLane: React.FC<LaneSharedProps> = ({
  layout,
  toolbarActions,
  panelCtx,
  handlers,
  activeDrag,
  activeAutoHide,
}) => {
  const topSlots = getPinnedSlotsInDockZone(layout, 'top');
  const topAutoHideIds = getAutoHideItemsInDockZone(layout, 'top');
  if (topSlots.length === 0 && topAutoHideIds.length === 0) return null;

  const groupCandidates = getGroupTargetCandidates(layout);
  const hasExpandedTopPanel = topSlots.some(
    (s) => !isStudioToolbarId(s.activeId) && !layout.items[s.activeId].collapsed
  );
  const isDraggingToolbar = Boolean(activeDrag && isStudioToolbarId(activeDrag.itemId));
  const siblingsExclDrag = activeDrag
    ? topSlots.filter((s) => {
        if (activeDrag.dragMode !== 'tab' && s.itemIds.includes(activeDrag.itemId)) return false;
        if (isDraggingToolbar) return isStudioToolbarId(s.activeId);
        return !isStudioToolbarId(s.activeId);
      })
    : isDraggingToolbar
      ? topSlots.filter((s) => isStudioToolbarId(s.activeId))
      : topSlots;
  const insertAt = getSiblingInsertMatch(activeDrag, 'top', siblingsExclDrag.length);

  return (
    <div
      aria-label="Top Toolbar Dock"
      data-dock-lane="top"
      className="relative z-30 shrink-0 flex flex-col"
    >
      {topSlots.length > 0 && (
        <div
          style={hasExpandedTopPanel ? { height: layout.topRailHeight } : undefined}
          className={`flex flex-wrap items-stretch gap-1.5 px-2 py-1 bg-[var(--cm-surface-muted)] border-b border-[var(--cm-border)] ${
            hasExpandedTopPanel ? 'overflow-hidden' : 'items-center'
          }`}
        >
          {topSlots.map((slot, idx) => {
            const id = slot.activeId;
            const meta = STUDIO_DOCK_META_MAP[id];
            const state = layout.items[id];
            const isTb = isStudioToolbarId(id);
            const nextSlot = topSlots[idx + 1];
            const canResizeRight =
              !layout.locked &&
              !isTb &&
              Boolean(nextSlot) &&
              !isStudioToolbarId(nextSlot.activeId) &&
              !state.collapsed &&
              !layout.items[nextSlot.activeId].collapsed;
            const pairPct = nextSlot
              ? ((slot.sizeWeight ?? 1) / ((slot.sizeWeight ?? 1) + (nextSlot.sizeWeight ?? 1))) * 100
              : 50;
            const sibIdx = siblingsExclDrag.findIndex((s) => s.key === slot.key);
            const showBefore = insertAt !== null && sibIdx === insertAt;
            return (
              <React.Fragment key={slot.key}>
                {showBefore && <DropSlotIndicator orientation="col" toolbar={isTb} />}
                <StudioDockSurface
                  meta={meta}
                  state={state}
                  locked={layout.locked}
                  isToolbarHorizontal={isTb}
                  isBeingDragged={Boolean(activeDrag && slot.itemIds.includes(activeDrag.itemId))}
                  tabGroupId={slot.groupId}
                  tabGroupItems={slot.isGroup ? slot.itemIds.map((tid) => STUDIO_DOCK_META_MAP[tid]) : undefined}
                  activeDrag={activeDrag}
                  groupTargetCandidates={groupCandidates}
                  onStartDrag={handlers.onStartDrag}
                  onDockChange={handlers.onDockChange}
                  onToggleCollapse={handlers.onToggleCollapse}
                  onToggleFloat={handlers.onToggleFloat}
                  onToggleAutoHide={handlers.onToggleAutoHide}
                  onSelectTab={handlers.onSelectTab}
                  onDetachTab={handlers.onDetachTab}
                  onGroupWith={handlers.onGroupWith}
                  onClose={handlers.onClose}
                  onFocus={handlers.onFocus}
                  onOpenDimensions={handlers.onOpenDimensions}
                  style={
                    isTb
                      ? undefined
                      : { flex: state.collapsed ? '0 0 auto' : `${slot.sizeWeight ?? 1} 1 0%` }
                  }
                  className={
                    isTb
                      ? ''
                      : 'min-w-[200px] h-full rounded-lg border border-[var(--cm-border)]'
                  }
                >
                  {renderDockItemBody(id, 'horizontal', toolbarActions, panelCtx)}
                </StudioDockSurface>
                {canResizeRight && nextSlot && (
                  <DockSplitter
                    direction="col"
                    title="Drag to resize top panels (arrow keys nudge, double-click to balance)"
                    value={pairPct}
                    min={10}
                    max={90}
                    onPointerDown={(e) => handlers.onResizePair?.(id, nextSlot.activeId, 'horizontal', e)}
                    onDoubleClick={() => handlers.onResetPair?.(id, nextSlot.activeId)}
                    onKeyNudge={(delta) => handlers.onNudgePair?.(id, nextSlot.activeId, delta / 200)}
                  />
                )}
              </React.Fragment>
            );
          })}
          {insertAt !== null && insertAt >= siblingsExclDrag.length && (
            <DropSlotIndicator orientation="col" toolbar={isDraggingToolbar} />
          )}
        </div>
      )}

      {hasExpandedTopPanel && !layout.locked && (
        <DockSplitter
          direction="row"
          title="Drag to resize top dock height (arrow keys nudge, double-click to reset)"
          value={layout.topRailHeight}
          min={STUDIO_RAIL_LIMITS.top.min}
          max={STUDIO_RAIL_LIMITS.top.max}
          onPointerDown={(e) => handlers.onResizeRail('top', e)}
          onDoubleClick={() => handlers.onResetRail?.('top')}
          onKeyNudge={(delta) => handlers.onNudgeRail?.('top', delta)}
        />
      )}

      <AutoHideEdgeStrip
        side="top"
        ids={topAutoHideIds}
        activeId={activeAutoHide?.id}
        onHoverEnter={handlers.onAutoHideHoverEnter}
        onHoverLeave={handlers.onAutoHideHoverLeave}
        onClick={handlers.onAutoHideClick}
      />
    </div>
  );
};

/* ── Left Edge Dock Lane (Vertical Toolbars + Left Stacked Panels + Left Auto-Hide Tab Strip) ── */
export const StudioLeftDockLane: React.FC<LaneSharedProps> = ({
  layout,
  toolbarActions,
  panelCtx,
  handlers,
  activeDrag,
  activePanelStripDrag,
  activeAutoHide,
  selectedRightPanelId,
  rightAutoHideMode,
  panelsOnly = false,
}) => {
  const leftToolbars = panelsOnly ? [] : getPinnedItemsInDockZone(layout, 'left', 'toolbar');
  const stripState = getPanelStripState(layout);
  const isStripLeft = stripState.dock === 'left';
  const isLinkedLeft = getPanelStripLinkedSide(stripState) === 'left';
  const leftSlots = getPinnedSlotsInDockZone(layout, 'left', ['panel', 'palette']);
  const leftAutoHideIds = getAutoHideItemsInDockZone(layout, 'left');

  const activeLeftLinkedSlot = isLinkedLeft ? leftSlots[0] ?? null : null;
  const effectiveLeftSelectedId = selectedRightPanelId !== undefined ? selectedRightPanelId : activeAutoHide?.id ?? activeLeftLinkedSlot?.activeId ?? null;
  const isLeftAutoHideCondition = Boolean(
    isLinkedLeft &&
      effectiveLeftSelectedId &&
      (rightAutoHideMode ?? leftSlots.length === 0) &&
      leftSlots.length === 0
  );

  const [displayedLeftSlot, setDisplayedLeftSlot] = useState<(typeof leftSlots)[number] | null>(activeLeftLinkedSlot);
  const [isLeftExpanded, setIsLeftExpanded] = useState<boolean>(Boolean(activeLeftLinkedSlot));
  const leftCollapseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isLinkedLeft) {
      setDisplayedLeftSlot(null);
      setIsLeftExpanded(false);
      return undefined;
    }
    if (leftCollapseTimerRef.current !== null) {
      window.clearTimeout(leftCollapseTimerRef.current);
      leftCollapseTimerRef.current = null;
    }
    if (activeLeftLinkedSlot) {
      const wasHidden = !displayedLeftSlot;
      setDisplayedLeftSlot(activeLeftLinkedSlot);
      if (wasHidden) {
        setIsLeftExpanded(false);
        let raf2: number | null = null;
        const raf1 = window.requestAnimationFrame(() => {
          raf2 = window.requestAnimationFrame(() => setIsLeftExpanded(true));
        });
        return () => {
          window.cancelAnimationFrame(raf1);
          if (raf2 !== null) window.cancelAnimationFrame(raf2);
        };
      }
      setIsLeftExpanded(true);
      return undefined;
    }
    if (isLeftAutoHideCondition && activeAutoHide) {
      setIsLeftExpanded(false);
      setDisplayedLeftSlot(null);
      return undefined;
    }
    if (displayedLeftSlot) {
      setIsLeftExpanded(false);
      leftCollapseTimerRef.current = window.setTimeout(() => {
        leftCollapseTimerRef.current = null;
        setDisplayedLeftSlot(null);
      }, 320);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLinkedLeft, activeLeftLinkedSlot?.key, activeLeftLinkedSlot?.activeId, isLeftAutoHideCondition, activeAutoHide?.id]);

  useEffect(() => {
    return () => {
      if (leftCollapseTimerRef.current !== null) {
        window.clearTimeout(leftCollapseTimerRef.current);
      }
    };
  }, []);

  if (
    leftToolbars.length === 0 &&
    leftSlots.length === 0 &&
    leftAutoHideIds.length === 0 &&
    !isStripLeft &&
    !displayedLeftSlot &&
    !(isLeftAutoHideCondition && effectiveLeftSelectedId)
  ) {
    return null;
  }

  const groupCandidates = getGroupTargetCandidates(layout);
  const siblingsExclDrag = activeDrag
    ? leftSlots.filter((s) => !(activeDrag.dragMode !== 'tab' && s.itemIds.includes(activeDrag.itemId)))
    : leftSlots;
  const insertAt = getSiblingInsertMatch(activeDrag, 'left', siblingsExclDrag.length);
  const tbExclDrag = activeDrag && isStudioToolbarId(activeDrag.itemId)
    ? leftToolbars.filter((tid) => tid !== activeDrag.itemId)
    : leftToolbars;
  const tbInsertAt = getToolbarInsertMatch(activeDrag, 'left', tbExclDrag.length);
  const renderLeftLinkedSlot = activeLeftLinkedSlot ?? displayedLeftSlot;
  const showLeftSingleActiveTab = Boolean(
    isLeftAutoHideCondition && effectiveLeftSelectedId && !activeLeftLinkedSlot && !renderLeftLinkedSlot
  );

  return (
    <div
      data-dock-lane="left"
      className="relative hidden sm:flex shrink-0 h-full z-20"
    >
      {isStripLeft &&
        renderPanelStripElement(
          layout,
          handlers,
          activeAutoHide,
          activePanelStripDrag,
          selectedRightPanelId,
          rightAutoHideMode
        )}
      {leftToolbars.map((id) => {
        const tbIdx = tbExclDrag.indexOf(id);
        const showBefore = tbInsertAt !== null && tbIdx === tbInsertAt;
        return (
          <React.Fragment key={id}>
            {showBefore && <DropSlotIndicator orientation="row" toolbar />}
            <StudioDockSurface
              meta={STUDIO_DOCK_META_MAP[id]}
              state={layout.items[id]}
              locked={layout.locked}
              isToolbarVertical
              isBeingDragged={activeDrag?.itemId === id}
              onStartDrag={handlers.onStartDrag}
              onDockChange={handlers.onDockChange}
              onToggleCollapse={handlers.onToggleCollapse}
              onToggleFloat={handlers.onToggleFloat}
              onClose={handlers.onClose}
              onFocus={handlers.onFocus}
            >
              {renderDockItemBody(id, 'vertical', toolbarActions, panelCtx)}
            </StudioDockSurface>
          </React.Fragment>
        );
      })}
      {tbInsertAt !== null && tbInsertAt >= tbExclDrag.length && (
        <DropSlotIndicator orientation="row" toolbar />
      )}

      {isLinkedLeft && (
        <div className="relative w-0 h-full shrink-0">
          {renderLeftLinkedSlot && (
            <div
              style={{ left: 0, width: layout.leftRailWidth }}
              className={`cad-panel-rail-animate absolute top-0 bottom-0 overflow-hidden z-30 ${
                isLeftExpanded ? 'pointer-events-auto' : 'pointer-events-none'
              }`}
            >
              <aside
                aria-label="Left Panel Dock"
                style={{
                  width: layout.leftRailWidth,
                  transform: isLeftExpanded ? 'translate3d(0, 0, 0)' : 'translate3d(-100%, 0, 0)',
                }}
                className="cad-panel-rail-inner relative h-full flex flex-col overflow-hidden border-r border-[var(--cm-border)] bg-[var(--cm-surface-solid)] shadow-[var(--cm-shadow)]"
              >
                {isLeftExpanded && !layout.locked && (
                  <div className="absolute right-0 top-0 bottom-0 z-40 flex items-stretch">
                    <DockSplitter
                      direction="col"
                      title="Drag to resize left dock width (arrow keys nudge, double-click to reset)"
                      value={layout.leftRailWidth}
                      min={STUDIO_RAIL_LIMITS.left.min}
                      max={STUDIO_RAIL_LIMITS.left.max}
                      onPointerDown={(e) => handlers.onResizeRail('left', e)}
                      onDoubleClick={() => handlers.onResetRail?.('left')}
                      onKeyNudge={(delta) => handlers.onNudgeRail?.('left', delta)}
                    />
                  </div>
                )}
                {(() => {
                  const slot = renderLeftLinkedSlot;
                  const id = slot.activeId;
                  const st = layout.items[id];
                  if (!st) return null;
                  return (
                    <StudioDockSurface
                      key={slot.key}
                      meta={STUDIO_DOCK_META_MAP[id]}
                      state={st}
                      locked={layout.locked}
                      isBeingDragged={Boolean(activeDrag && slot.itemIds.includes(activeDrag.itemId))}
                      tabGroupId={slot.groupId}
                      tabGroupItems={slot.isGroup ? slot.itemIds.map((tid) => STUDIO_DOCK_META_MAP[tid]) : undefined}
                      activeDrag={activeDrag}
                      groupTargetCandidates={groupCandidates}
                      onStartDrag={handlers.onStartDrag}
                      onDockChange={handlers.onDockChange}
                      onToggleCollapse={handlers.onToggleCollapse}
                      onToggleFloat={handlers.onToggleFloat}
                      onToggleAutoHide={handlers.onToggleAutoHide}
                      onSelectTab={handlers.onSelectTab}
                      onDetachTab={handlers.onDetachTab}
                      onGroupWith={handlers.onGroupWith}
                      onClose={handlers.onClose}
                      onFocus={handlers.onFocus}
                      onOpenDimensions={handlers.onOpenDimensions}
                      style={{ flex: st.collapsed ? '0 0 auto' : '1 1 0%' }}
                      className={`cad-collapse-flex ${st.collapsed ? 'shrink-0' : 'min-h-[84px]'}`}
                    >
                      {renderDockItemBody(id, 'vertical', toolbarActions, panelCtx)}
                    </StudioDockSurface>
                  );
                })()}
              </aside>
            </div>
          )}

          {showLeftSingleActiveTab && effectiveLeftSelectedId && (() => {
            const tabId = effectiveLeftSelectedId;
            const tabMeta = STUDIO_DOCK_META_MAP[tabId];
            if (!tabMeta) return null;
            const isTabActive = activeAutoHide?.id === tabId;
            return (
              <button
                type="button"
                data-single-active-tab="left"
                data-autohide-tab={tabId}
                onMouseEnter={() => handlers.onAutoHideHoverEnter?.(tabId)}
                onMouseLeave={() => handlers.onAutoHideHoverLeave?.(tabId)}
                onClick={() => handlers.onRightStripClick?.(tabId)}
                title={`${tabMeta.title} — hover to preview or click to expand`}
                className={`cad-tab-reveal absolute top-0 bottom-0 left-0 w-6 flex flex-col items-center pt-3 border-r border-[var(--cm-border)] select-none cursor-pointer z-30 transition-colors duration-200 ${
                  isTabActive
                    ? 'bg-[var(--cm-surface-hover)] text-[var(--cm-cyan)]'
                    : 'bg-[var(--cm-surface-solid)] text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
                }`}
              >
                <span
                  style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
                  className="text-[11px] font-medium tracking-[0.04em] leading-none whitespace-nowrap"
                >
                  {tabMeta.shortTitle}
                </span>
              </button>
            );
          })()}
        </div>
      )}

      {!isLinkedLeft && leftSlots.length > 0 && (
        <>
          <aside
            aria-label="Left Panel Dock"
            style={{ width: layout.leftRailWidth }}
            className="h-full shrink-0 flex flex-col overflow-hidden border-r border-[var(--cm-border)] bg-[var(--cm-surface-solid)]"
          >
            {leftSlots.map((slot, idx) => {
              const id = slot.activeId;
              const st = layout.items[id];
              const nextSlot = leftSlots[idx + 1];
              const canResizeBelow =
                !layout.locked &&
                Boolean(nextSlot) &&
                !st.collapsed &&
                !layout.items[nextSlot.activeId].collapsed;
              const sibIdx = siblingsExclDrag.findIndex((s) => s.key === slot.key);
              const showBefore = insertAt !== null && sibIdx === insertAt;
              return (
                <React.Fragment key={slot.key}>
                  {showBefore && <DropSlotIndicator orientation="row" />}
                  <StudioDockSurface
                    meta={STUDIO_DOCK_META_MAP[id]}
                    state={st}
                    locked={layout.locked}
                    isBeingDragged={Boolean(activeDrag && slot.itemIds.includes(activeDrag.itemId))}
                    tabGroupId={slot.groupId}
                    tabGroupItems={slot.isGroup ? slot.itemIds.map((tid) => STUDIO_DOCK_META_MAP[tid]) : undefined}
                    activeDrag={activeDrag}
                    groupTargetCandidates={groupCandidates}
                    onStartDrag={handlers.onStartDrag}
                    onDockChange={handlers.onDockChange}
                    onToggleCollapse={handlers.onToggleCollapse}
                    onToggleFloat={handlers.onToggleFloat}
                    onToggleAutoHide={handlers.onToggleAutoHide}
                    onSelectTab={handlers.onSelectTab}
                    onDetachTab={handlers.onDetachTab}
                    onGroupWith={handlers.onGroupWith}
                    onClose={handlers.onClose}
                    onFocus={handlers.onFocus}
                    onOpenDimensions={handlers.onOpenDimensions}
                    style={{
                      flex: st.collapsed ? '0 0 auto' : `${slot.sizeWeight ?? 1} 1 0%`,
                    }}
                    className={`cad-collapse-flex ${st.collapsed ? 'shrink-0' : 'min-h-[84px]'}`}
                  >
                    {renderDockItemBody(id, 'vertical', toolbarActions, panelCtx)}
                  </StudioDockSurface>
                  {canResizeBelow && nextSlot && (
                    <DockSplitter
                      direction="row"
                      title="Drag to resize panels (arrow keys nudge, double-click to balance)"
                      value={((slot.sizeWeight ?? 1) / ((slot.sizeWeight ?? 1) + (nextSlot.sizeWeight ?? 1))) * 100}
                      min={10}
                      max={90}
                      onPointerDown={(e) => handlers.onResizePair?.(id, nextSlot.activeId, 'vertical', e)}
                      onDoubleClick={() => handlers.onResetPair?.(id, nextSlot.activeId)}
                      onKeyNudge={(delta) => handlers.onNudgePair?.(id, nextSlot.activeId, delta / 200)}
                    />
                  )}
                </React.Fragment>
              );
            })}
            {insertAt !== null && insertAt >= siblingsExclDrag.length && (
              <DropSlotIndicator orientation="row" />
            )}
          </aside>

          {!layout.locked && (
            <DockSplitter
              direction="col"
              title="Drag to resize left dock width (arrow keys nudge, double-click to reset)"
              value={layout.leftRailWidth}
              min={STUDIO_RAIL_LIMITS.left.min}
              max={STUDIO_RAIL_LIMITS.left.max}
              onPointerDown={(e) => handlers.onResizeRail('left', e)}
              onDoubleClick={() => handlers.onResetRail?.('left')}
              onKeyNudge={(delta) => handlers.onNudgeRail?.('left', delta)}
            />
          )}
        </>
      )}

      <AutoHideEdgeStrip
        side="left"
        ids={leftAutoHideIds}
        activeId={activeAutoHide?.id}
        onHoverEnter={handlers.onAutoHideHoverEnter}
        onHoverLeave={handlers.onAutoHideHoverLeave}
        onClick={handlers.onAutoHideClick}
      />
    </div>
  );
};

/* ── Right Edge Dock Lane (Right Auto-Hide Tab Strip + Stacked Panels + Vertical Toolbars) ── */
export const StudioRightDockLane: React.FC<LaneSharedProps> = ({
  layout,
  toolbarActions,
  panelCtx,
  handlers,
  activeDrag,
  activePanelStripDrag,
  activeAutoHide,
  selectedRightPanelId,
  rightAutoHideMode,
  panelsOnly = false,
}) => {
  const isStripRight = getPanelStripState(layout).dock === 'right';
  const rightSlots = getPinnedSlotsInDockZone(layout, 'right', ['panel', 'palette']).slice(0, 1);
  const rightToolbars = panelsOnly ? [] : getPinnedItemsInDockZone(layout, 'right', 'toolbar');
  const rightAutoHideIds = getAutoHideItemsInDockZone(layout, 'right');

  const lastRightIdRef = useRef<StudioDockItemId | null>(selectedRightPanelId ?? null);
  if (selectedRightPanelId !== undefined) {
    lastRightIdRef.current = selectedRightPanelId;
  } else if (activeAutoHide?.id && rightAutoHideIds.includes(activeAutoHide.id)) {
    lastRightIdRef.current = activeAutoHide.id;
  } else if (rightSlots.length > 0) {
    lastRightIdRef.current = rightSlots[0].activeId;
  }
  const effectiveSelectedId = selectedRightPanelId !== undefined ? selectedRightPanelId : lastRightIdRef.current;
  const isAutoHideCondition = Boolean(
    effectiveSelectedId &&
      (rightAutoHideMode ?? rightSlots.length === 0) &&
      rightSlots.length === 0
  );

  const groupCandidates = getGroupTargetCandidates(layout);
  const siblingsExclDrag = activeDrag
    ? rightSlots.filter((s) => !(activeDrag.dragMode !== 'tab' && s.itemIds.includes(activeDrag.itemId)))
    : rightSlots;
  const insertAt = getSiblingInsertMatch(activeDrag, 'right', siblingsExclDrag.length);

  const activeSlot = rightSlots[0] ?? null;
  const [displayedSlot, setDisplayedSlot] = useState<(typeof rightSlots)[number] | null>(activeSlot);
  const [isRightExpanded, setIsRightExpanded] = useState<boolean>(Boolean(activeSlot));
  const collapseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (collapseTimerRef.current !== null) {
      window.clearTimeout(collapseTimerRef.current);
      collapseTimerRef.current = null;
    }

    if (activeSlot) {
      const wasHidden = !displayedSlot;
      setDisplayedSlot(activeSlot);
      if (wasHidden) {
        setIsRightExpanded(false);
        let raf2: number | null = null;
        const raf1 = window.requestAnimationFrame(() => {
          raf2 = window.requestAnimationFrame(() => setIsRightExpanded(true));
        });
        return () => {
          window.cancelAnimationFrame(raf1);
          if (raf2 !== null) window.cancelAnimationFrame(raf2);
        };
      }
      setIsRightExpanded(true);
      return undefined;
    }

    if (isAutoHideCondition && activeAutoHide) {
      setIsRightExpanded(false);
      setDisplayedSlot(null);
      return undefined;
    }

    if (displayedSlot) {
      setIsRightExpanded(false);
      collapseTimerRef.current = window.setTimeout(() => {
        collapseTimerRef.current = null;
        setDisplayedSlot(null);
      }, 320);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSlot?.key, activeSlot?.activeId, isAutoHideCondition, activeAutoHide?.id]);

  useEffect(() => {
    return () => {
      if (collapseTimerRef.current !== null) {
        window.clearTimeout(collapseTimerRef.current);
      }
    };
  }, []);

  const renderSlot = activeSlot ?? displayedSlot;
  const showSingleActiveTab = Boolean(isAutoHideCondition && effectiveSelectedId && !activeSlot && !renderSlot);

  return (
    <div
      data-dock-lane="right"
      className="relative hidden sm:flex shrink-0 h-full z-20"
    >
      {/* Zero-width overlay anchor so expanding/collapsing never resizes or shifts Model Space */}
      <div className="relative w-0 h-full shrink-0">
        {renderSlot && (
          <div
            style={{
              right: 0,
              width: layout.rightRailWidth,
            }}
            className={`cad-panel-rail-animate absolute top-0 bottom-0 overflow-hidden z-30 ${
              isRightExpanded ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
          >
            <aside
              aria-label="Right Panel Dock"
              style={{
                width: layout.rightRailWidth,
                transform: isRightExpanded ? 'translate3d(0, 0, 0)' : 'translate3d(100%, 0, 0)',
              }}
              className="cad-panel-rail-inner relative h-full flex flex-col overflow-hidden border-l border-[var(--cm-border)] bg-[var(--cm-surface-solid)] shadow-[var(--cm-shadow)]"
            >
              {isRightExpanded && !layout.locked && (
                <div className="absolute left-0 top-0 bottom-0 z-40 flex items-stretch">
                  <DockSplitter
                    direction="col"
                    title="Drag to resize right dock width (arrow keys nudge, double-click to reset)"
                    value={layout.rightRailWidth}
                    min={STUDIO_RAIL_LIMITS.right.min}
                    max={STUDIO_RAIL_LIMITS.right.max}
                    onPointerDown={(e) => handlers.onResizeRail('right', e)}
                    onDoubleClick={() => handlers.onResetRail?.('right')}
                    onKeyNudge={(delta) => handlers.onNudgeRail?.('right', -delta)}
                  />
                </div>
              )}
              {(() => {
                const slot = renderSlot;
                const id = slot.activeId;
                const st = layout.items[id];
                if (!st) return null;
                const sibIdx = siblingsExclDrag.findIndex((s) => s.key === slot.key);
                const showBefore = insertAt !== null && sibIdx === insertAt;
                return (
                  <React.Fragment key={slot.key}>
                    {showBefore && <DropSlotIndicator orientation="row" />}
                    <StudioDockSurface
                      meta={STUDIO_DOCK_META_MAP[id]}
                      state={st}
                      locked={layout.locked}
                      isBeingDragged={Boolean(activeDrag && slot.itemIds.includes(activeDrag.itemId))}
                      tabGroupId={slot.groupId}
                      tabGroupItems={slot.isGroup ? slot.itemIds.map((tid) => STUDIO_DOCK_META_MAP[tid]) : undefined}
                      activeDrag={activeDrag}
                      groupTargetCandidates={groupCandidates}
                      onStartDrag={handlers.onStartDrag}
                      onDockChange={handlers.onDockChange}
                      onToggleCollapse={handlers.onToggleCollapse}
                      onToggleFloat={handlers.onToggleFloat}
                      onToggleAutoHide={handlers.onToggleAutoHide}
                      onSelectTab={handlers.onSelectTab}
                      onDetachTab={handlers.onDetachTab}
                      onGroupWith={handlers.onGroupWith}
                      onClose={handlers.onClose}
                      onFocus={handlers.onFocus}
                      onOpenDimensions={handlers.onOpenDimensions}
                      style={{
                        flex: st.collapsed ? '0 0 auto' : `${slot.sizeWeight ?? 1} 1 0%`,
                      }}
                      className={`cad-collapse-flex ${st.collapsed ? 'shrink-0' : 'min-h-[84px]'}`}
                    >
                      {renderDockItemBody(id, 'vertical', toolbarActions, panelCtx)}
                    </StudioDockSurface>
                  </React.Fragment>
                );
              })()}
              {insertAt !== null && insertAt >= siblingsExclDrag.length && (
                <DropSlotIndicator orientation="row" />
              )}
            </aside>
          </div>
        )}

        {/* Condition 3 ONLY: single active vertical title tab kept mounted even while auto-hide drawer is open (prevents hover jitter) */}
        {showSingleActiveTab && effectiveSelectedId && (() => {
          const tabId = effectiveSelectedId;
          const tabMeta = STUDIO_DOCK_META_MAP[tabId];
          if (!tabMeta) return null;
          const isTabActive = activeAutoHide?.id === tabId;
          return (
            <button
              type="button"
              data-single-active-tab="right"
              data-autohide-tab={tabId}
              onMouseEnter={() => handlers.onAutoHideHoverEnter?.(tabId)}
              onMouseLeave={() => handlers.onAutoHideHoverLeave?.(tabId)}
              onClick={() => handlers.onRightStripClick?.(tabId)}
              title={`${tabMeta.title} — hover to preview or click to expand`}
              className={`cad-tab-reveal absolute top-0 bottom-0 right-0 w-6 flex flex-col items-center pt-3 border-l border-[var(--cm-border)] select-none cursor-pointer z-30 transition-colors duration-200 ${
                isTabActive
                  ? 'bg-[var(--cm-surface-hover)] text-[var(--cm-cyan)]'
                  : 'bg-[var(--cm-surface-solid)] text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
              }`}
            >
              <span
                style={{ writingMode: 'vertical-rl' }}
                className="text-[11px] font-medium tracking-[0.04em] leading-none whitespace-nowrap"
              >
                {tabMeta.shortTitle}
              </span>
            </button>
          );
        })()}
      </div>

      {(() => {
        const rightTbExcl =
          activeDrag && isStudioToolbarId(activeDrag.itemId)
            ? rightToolbars.filter((tid) => tid !== activeDrag.itemId)
            : rightToolbars;
        const rightTbInsertAt = getToolbarInsertMatch(activeDrag, 'right', rightTbExcl.length);
        return (
          <>
            {rightToolbars.map((id) => {
              const tbIdx = rightTbExcl.indexOf(id);
              const showBefore = rightTbInsertAt !== null && tbIdx === rightTbInsertAt;
              return (
                <React.Fragment key={id}>
                  {showBefore && <DropSlotIndicator orientation="row" toolbar />}
                  <StudioDockSurface
                    meta={STUDIO_DOCK_META_MAP[id]}
                    state={layout.items[id]}
                    locked={layout.locked}
                    isToolbarVertical
                    isBeingDragged={activeDrag?.itemId === id}
                    onStartDrag={handlers.onStartDrag}
                    onDockChange={handlers.onDockChange}
                    onToggleCollapse={handlers.onToggleCollapse}
                    onToggleFloat={handlers.onToggleFloat}
                    onClose={handlers.onClose}
                    onFocus={handlers.onFocus}
                    className="border-r-0 border-l border-[var(--cm-border)]"
                  >
                    {renderDockItemBody(id, 'vertical', toolbarActions, panelCtx)}
                  </StudioDockSurface>
                </React.Fragment>
              );
            })}
            {rightTbInsertAt !== null && rightTbInsertAt >= rightTbExcl.length && (
              <DropSlotIndicator orientation="row" toolbar />
            )}
          </>
        );
      })()}

      {isStripRight && (
        <StudioRightPanelStrip
          layout={layout}
          activeAutoHideId={activeAutoHide?.id}
          selectedPanelId={effectiveSelectedId}
          highlightedId={effectiveSelectedId}
          autoHideEnabled={isAutoHideCondition}
          isBeingDragged={Boolean(activePanelStripDrag)}
          onIconClick={(id) => {
            handlers.onRightStripClick?.(id);
          }}
          onIconHoverEnter={(id) => {
            handlers.onAutoHideHoverEnter?.(id);
          }}
          onIconHoverLeave={(id) => handlers.onAutoHideHoverLeave?.(id)}
          onStripHoverEnter={() => {
            if (isAutoHideCondition && effectiveSelectedId) {
              handlers.onAutoHideHoverEnter?.(effectiveSelectedId);
            }
          }}
          onStripHoverLeave={() => {
            if (isAutoHideCondition && effectiveSelectedId) {
              handlers.onAutoHideHoverLeave?.(effectiveSelectedId);
            }
          }}
          onCollapseToggle={handlers.onRightStripCollapseToggle}
          onToggleAutoHideMode={handlers.onToggleAutoHideAllRight}
          onStartStripDrag={handlers.onStartPanelStripDrag}
          onStripDockChange={handlers.onPanelStripDockChange}
          onStripToggleFloat={handlers.onPanelStripToggleFloat}
          onStripToggleOrientation={handlers.onPanelStripToggleOrientation}
          onStripReorderPanel={handlers.onPanelStripReorderPanel}
          onStripAddPanel={handlers.onPanelStripAddPanel}
          onStripRemovePanel={handlers.onPanelStripRemovePanel}
          onStripResetPanels={handlers.onPanelStripResetPanels}
        />
      )}
    </div>
  );
};

/* ── Bottom Dock Lane (Bottom Auto-Hide Tab Strip + Toolbars + Panels) ── */
export const StudioBottomDockLane: React.FC<LaneSharedProps> = ({
  layout,
  toolbarActions,
  panelCtx,
  handlers,
  activeDrag,
  activeAutoHide,
}) => {
  const bottomToolbars = getPinnedItemsInDockZone(layout, 'bottom', 'toolbar');
  const bottomSlots = getPinnedSlotsInDockZone(layout, 'bottom', ['panel', 'palette']);
  const bottomAutoHideIds = getAutoHideItemsInDockZone(layout, 'bottom');

  if (bottomToolbars.length === 0 && bottomSlots.length === 0 && bottomAutoHideIds.length === 0) {
    return null;
  }

  const groupCandidates = getGroupTargetCandidates(layout);
  const hasExpandedPanel = bottomSlots.some((s) => !layout.items[s.activeId].collapsed);
  const siblingsExclDrag = activeDrag
    ? bottomSlots.filter((s) => !(activeDrag.dragMode !== 'tab' && s.itemIds.includes(activeDrag.itemId)))
    : bottomSlots;
  const insertAt = getSiblingInsertMatch(activeDrag, 'bottom', siblingsExclDrag.length);
  const bottomTbExcl =
    activeDrag && isStudioToolbarId(activeDrag.itemId)
      ? bottomToolbars.filter((tid) => tid !== activeDrag.itemId)
      : bottomToolbars;
  const bottomTbInsertAt = getToolbarInsertMatch(activeDrag, 'bottom', bottomTbExcl.length);

  return (
    <div
      aria-label="Bottom Dock"
      data-dock-lane="bottom"
      className="relative z-20 shrink-0 flex flex-col border-t border-[var(--cm-border)] bg-[var(--cm-surface-solid)]"
    >
      <AutoHideEdgeStrip
        side="bottom"
        ids={bottomAutoHideIds}
        activeId={activeAutoHide?.id}
        onHoverEnter={handlers.onAutoHideHoverEnter}
        onHoverLeave={handlers.onAutoHideHoverLeave}
        onClick={handlers.onAutoHideClick}
      />

      {hasExpandedPanel && !layout.locked && (
        <DockSplitter
          direction="row"
          title="Drag to resize bottom dock height (arrow keys nudge, double-click to reset)"
          value={layout.bottomRailHeight}
          min={STUDIO_RAIL_LIMITS.bottom.min}
          max={STUDIO_RAIL_LIMITS.bottom.max}
          onPointerDown={(e) => handlers.onResizeRail('bottom', e)}
          onDoubleClick={() => handlers.onResetRail?.('bottom')}
          onKeyNudge={(delta) => handlers.onNudgeRail?.('bottom', -delta)}
        />
      )}

      {bottomToolbars.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 px-2 py-1 bg-[var(--cm-surface-muted)] border-b border-[var(--cm-border)]">
          {bottomToolbars.map((id) => {
            const tbIdx = bottomTbExcl.indexOf(id);
            const showBefore = bottomTbInsertAt !== null && tbIdx === bottomTbInsertAt;
            return (
              <React.Fragment key={id}>
                {showBefore && <DropSlotIndicator orientation="col" toolbar />}
                <StudioDockSurface
                  meta={STUDIO_DOCK_META_MAP[id]}
                  state={layout.items[id]}
                  locked={layout.locked}
                  isToolbarHorizontal
                  isBeingDragged={activeDrag?.itemId === id}
                  onStartDrag={handlers.onStartDrag}
                  onDockChange={handlers.onDockChange}
                  onToggleCollapse={handlers.onToggleCollapse}
                  onToggleFloat={handlers.onToggleFloat}
                  onClose={handlers.onClose}
                  onFocus={handlers.onFocus}
                >
                  {renderDockItemBody(id, 'horizontal', toolbarActions, panelCtx)}
                </StudioDockSurface>
              </React.Fragment>
            );
          })}
          {bottomTbInsertAt !== null && bottomTbInsertAt >= bottomTbExcl.length && (
            <DropSlotIndicator orientation="col" toolbar />
          )}
        </div>
      )}

      {bottomSlots.length > 0 && (
        <div
          style={{ height: hasExpandedPanel ? layout.bottomRailHeight : 'auto' }}
          className="flex items-stretch overflow-hidden"
        >
          {bottomSlots.map((slot, idx) => {
            const id = slot.activeId;
            const st = layout.items[id];
            const nextSlot = bottomSlots[idx + 1];
            const canResizeRight = !layout.locked && Boolean(nextSlot);
            const sibIdx = siblingsExclDrag.findIndex((s) => s.key === slot.key);
            const showBefore = insertAt !== null && sibIdx === insertAt;
            return (
              <React.Fragment key={slot.key}>
                {showBefore && <DropSlotIndicator orientation="col" />}
                <StudioDockSurface
                  meta={STUDIO_DOCK_META_MAP[id]}
                  state={st}
                  locked={layout.locked}
                  isBeingDragged={Boolean(activeDrag && slot.itemIds.includes(activeDrag.itemId))}
                  tabGroupId={slot.groupId}
                  tabGroupItems={slot.isGroup ? slot.itemIds.map((tid) => STUDIO_DOCK_META_MAP[tid]) : undefined}
                  activeDrag={activeDrag}
                  groupTargetCandidates={groupCandidates}
                  onStartDrag={handlers.onStartDrag}
                  onDockChange={handlers.onDockChange}
                  onToggleCollapse={handlers.onToggleCollapse}
                  onToggleFloat={handlers.onToggleFloat}
                  onToggleAutoHide={handlers.onToggleAutoHide}
                  onSelectTab={handlers.onSelectTab}
                  onDetachTab={handlers.onDetachTab}
                  onGroupWith={handlers.onGroupWith}
                  onClose={handlers.onClose}
                  onFocus={handlers.onFocus}
                  onOpenDimensions={handlers.onOpenDimensions}
                  style={{ flex: `${slot.sizeWeight ?? 1} 1 0%` }}
                  className="min-w-[160px] border-b-0 border-r border-[var(--cm-border)] last:border-r-0"
                >
                  {renderDockItemBody(id, 'horizontal', toolbarActions, panelCtx)}
                </StudioDockSurface>
                {canResizeRight && nextSlot && (
                  <DockSplitter
                    direction="col"
                    title="Drag to resize bottom panels (arrow keys nudge, double-click to balance)"
                    value={((slot.sizeWeight ?? 1) / ((slot.sizeWeight ?? 1) + (nextSlot.sizeWeight ?? 1))) * 100}
                    min={10}
                    max={90}
                    onPointerDown={(e) => handlers.onResizePair?.(id, nextSlot.activeId, 'horizontal', e)}
                    onDoubleClick={() => handlers.onResetPair?.(id, nextSlot.activeId)}
                    onKeyNudge={(delta) => handlers.onNudgePair?.(id, nextSlot.activeId, delta / 200)}
                  />
                )}
              </React.Fragment>
            );
          })}
          {insertAt !== null && insertAt >= siblingsExclDrag.length && (
            <DropSlotIndicator orientation="col" />
          )}
        </div>
      )}
    </div>
  );
};

/* ── Slide-Out Overlay Drawer for Active Auto-Hide Panel ── */
const AutoHideSlideDrawer: React.FC<{
  layout: StudioDockLayoutState;
  toolbarActions: StudioToolbarActions;
  panelCtx: StudioPanelContextProps;
  handlers: StudioDockHandlers;
  activeAutoHide: ActiveAutoHideState;
  isExiting?: boolean;
  panelsOnly?: boolean;
}> = ({ layout, toolbarActions, panelCtx, handlers, activeAutoHide, isExiting = false, panelsOnly = false }) => {
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const state = layout.items[activeAutoHide.id];
  const meta = STUDIO_DOCK_META_MAP[activeAutoHide.id];

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (drawerRef.current?.contains(target)) return;
      if (target.closest(`[data-autohide-tab="${activeAutoHide.id}"]`)) return;
      handlers.onAutoHideDismiss?.();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handlers.onAutoHideDismiss?.();
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeAutoHide.id, handlers]);

  if (!state || !state.visible || !state.autoHide || state.dock === 'float') return null;

  const side = state.dock;
  const hasPinnedLeft =
    getPinnedItemsInDockZone(layout, 'left', ['panel', 'palette']).length > 0 ||
    getPinnedItemsInDockZone(layout, 'left', 'toolbar').length > 0;
  const hasPinnedRight =
    getPinnedItemsInDockZone(layout, 'right', ['panel', 'palette']).length > 0 ||
    getPinnedItemsInDockZone(layout, 'right', 'toolbar').length > 0;

  // Never show a second overlay panel on the right when a right panel is already expanded
  if (side === 'right' && getPinnedItemsInDockZone(layout, 'right', ['panel', 'palette']).length > 0) {
    return null;
  }

  const leftToolbarCount =
    side === 'left' && !panelsOnly ? getPinnedItemsInDockZone(layout, 'left', 'toolbar').length : 0;
  const isStripLeft = getPanelStripState(layout).dock === 'left';
  let leftOffset =
    side === 'left'
      ? (isStripLeft ? 40 : 0) + leftToolbarCount * 44 + 24
      : 0;
  // Right overlay sits deterministically flush left of the 40px strip + 24px vertical active tab (64px)
  // so hovering/expanding never triggers getBoundingClientRect() jitter.
  const rightToolbarCount =
    side === 'right' && !panelsOnly ? getPinnedItemsInDockZone(layout, 'right', 'toolbar').length : 0;
  const isStripRight = getPanelStripState(layout).dock === 'right';
  const rightOffset =
    side === 'right'
      ? isStripRight
        ? 40 + rightToolbarCount * 44 + 24
        : rightToolbarCount * 44 + 24
      : 0;

  if (typeof document !== 'undefined' && side === 'left' && !isStripLeft) {
    const laneEl = document.querySelector(`[data-dock-lane="left"]`) as HTMLElement | null;
    const parentEl = laneEl?.parentElement;
    if (parentEl && laneEl) {
      const parentRect = parentEl.getBoundingClientRect();
      const laneRect = laneEl.getBoundingClientRect();
      leftOffset = Math.max(0, Math.round(laneRect.right - parentRect.left));
    }
  }

  const drawerStyle: React.CSSProperties =
    side === 'left'
      ? { top: 0, bottom: 0, left: leftOffset, width: Math.min(layout.leftRailWidth, 440) }
      : side === 'right'
        ? { top: 0, bottom: 0, right: rightOffset, width: Math.min(layout.rightRailWidth, 440) }
        : side === 'top'
          ? { left: 0, right: 0, top: 0, height: Math.min(layout.topRailHeight + 44, 300) }
          : { left: 0, right: 0, bottom: 0, height: Math.min(layout.bottomRailHeight + 36, 300) };

  const borderCls =
    side === 'left'
      ? 'border-r'
      : side === 'right'
        ? 'border-l'
        : side === 'top'
          ? 'border-b'
          : 'border-t';

  const handleDrawerResize = (e: React.PointerEvent) => {
    handlers.onResizeRail(side, e);
  };

  const slideClass =
    side === 'right'
      ? isExiting
        ? 'cad-drawer-slide-out-right'
        : 'cad-drawer-slide-right'
      : side === 'left'
        ? isExiting
          ? 'cad-drawer-slide-out-left'
          : 'cad-drawer-slide-left'
        : side === 'top'
          ? isExiting
            ? 'cad-drawer-slide-out-top'
            : 'cad-drawer-slide-top'
          : isExiting
            ? 'cad-drawer-slide-out-bottom'
            : 'cad-drawer-slide-bottom';

  return (
    <div
      style={drawerStyle}
      className={`absolute z-[95] overflow-hidden ${isExiting ? 'pointer-events-none' : ''}`}
    >
      <div
        ref={drawerRef}
        data-autohide-drawer={activeAutoHide.id}
        onMouseEnter={() => handlers.onAutoHideHoverEnter?.(activeAutoHide.id)}
        onMouseLeave={() => handlers.onAutoHideHoverLeave?.(activeAutoHide.id)}
        onBlur={(e) => {
          const next = e.relatedTarget as HTMLElement | null;
          if (!next) return;
          if (drawerRef.current?.contains(next)) return;
          if (next.closest(`[data-autohide-tab="${activeAutoHide.id}"]`)) return;
          handlers.onAutoHideDismiss?.();
        }}
        className={`${slideClass} relative w-full h-full flex flex-col ${borderCls} border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] shadow-[var(--cm-shadow)] overflow-hidden`}
      >
        <StudioDockSurface
          meta={meta}
          state={{ ...state, collapsed: false }}
          locked={layout.locked}
          isAutoHideDrawer
          onStartDrag={handlers.onStartDrag}
          onDockChange={handlers.onDockChange}
          onToggleCollapse={handlers.onToggleCollapse}
          onToggleFloat={handlers.onToggleFloat}
          onToggleAutoHide={handlers.onToggleAutoHide}
          onClose={handlers.onClose}
          onFocus={handlers.onFocus}
          onOpenDimensions={handlers.onOpenDimensions}
          className="flex-1 min-h-0 h-full border-0"
        >
          {renderDockItemBody(
            activeAutoHide.id,
            side === 'top' || side === 'bottom' ? 'horizontal' : 'vertical',
            toolbarActions,
            panelCtx
          )}
        </StudioDockSurface>

        {!layout.locked && (
          <div
            onPointerDown={handleDrawerResize}
            title="Drag to resize slide-out panel"
            className={`absolute z-40 transition-colors hover:bg-[var(--cm-accent)]/60 touch-none ${
              side === 'left'
                ? 'right-0 top-0 bottom-0 w-1.5 cursor-col-resize'
                : side === 'right'
                  ? 'left-0 top-0 bottom-0 w-1.5 cursor-col-resize'
                  : side === 'top'
                    ? 'bottom-0 left-0 right-0 h-1.5 cursor-row-resize'
                    : 'top-0 left-0 right-0 h-1.5 cursor-row-resize'
            }`}
          />
        )}
      </div>
    </div>
  );
};

/* ── Floating Windows & Tab Groups, Auto-Hide Slide-Out Drawer, 4-Way Docking Compass, Preview & Ghost Card ── */
export const StudioFloatingLayer: React.FC<
  LaneSharedProps & { activeDrag: ActiveDockDragState | null }
> = ({
  layout,
  toolbarActions,
  panelCtx,
  handlers,
  activeDrag,
  activePanelStripDrag,
  activeAutoHide,
  selectedRightPanelId,
  rightAutoHideMode,
  panelsOnly = false,
}) => {
  const floatSlots = panelsOnly
    ? getFloatingSlots(layout).filter((slot) => !isStudioToolbarId(slot.activeId))
    : getFloatingSlots(layout);
  const groupCandidates = getGroupTargetCandidates(layout);
  const dragMeta = activeDrag ? STUDIO_DOCK_META_MAP[activeDrag.itemId] : null;
  const isStripFloating = getPanelStripState(layout).dock === 'float';

  const isTarget = (zone: StudioDockZone) =>
    !activeDrag?.targetTabDrop && activeDrag?.targetDock === zone;

  const compassBtnClass = (zone: StudioDockZone) =>
    `w-9 h-9 rounded-md flex items-center justify-center border transition-all ${
      isTarget(zone)
        ? 'bg-[var(--cm-accent)] border-[var(--cm-cyan)] text-[var(--cm-accent-fg)] scale-110 shadow-[0_0_16px_rgba(56,189,248,0.55)]'
        : 'bg-[var(--cm-surface-solid)] border-[var(--cm-border-strong)] text-[var(--cm-text-muted)] shadow-md'
    }`;

  const edgeTabClass = (zone: StudioDockZone, posClass: string) =>
    `absolute ${posClass} w-8 h-8 rounded-md flex items-center justify-center border transition-all ${
      isTarget(zone)
        ? 'bg-[var(--cm-accent)] border-[var(--cm-cyan)] text-[var(--cm-accent-fg)] scale-110 shadow-[0_0_14px_rgba(56,189,248,0.55)]'
        : 'bg-[var(--cm-surface-solid)] border-[var(--cm-border-strong)] text-[var(--cm-text-subtle)]'
    }`;

  const previewStyle = (): React.CSSProperties | null => {
    if (!activeDrag || !dragMeta || activeDrag.targetTabDrop) return null;
    const isTb = dragMeta.kind === 'toolbar';
    if (activeDrag.targetDock === 'left') {
      return { left: 4, top: 4, bottom: 4, width: isTb ? 44 : Math.min(layout.leftRailWidth, 320) };
    }
    if (activeDrag.targetDock === 'right') {
      return { right: 4, top: 4, bottom: 4, width: isTb ? 44 : Math.min(layout.rightRailWidth, 320) };
    }
    if (activeDrag.targetDock === 'top') {
      return { left: 4, right: 4, top: 4, height: isTb ? 44 : Math.min(layout.topRailHeight, 180) };
    }
    if (activeDrag.targetDock === 'bottom') {
      return { left: 4, right: 4, bottom: 4, height: isTb ? 44 : Math.min(layout.bottomRailHeight, 180) };
    }
    return null;
  };

  const livePreview = previewStyle();
  const dragBannerLabel = (() => {
    if (!activeDrag) return '';
    if (activeDrag.targetTabDrop) {
      if (activeDrag.targetTabDrop.isReorder) return 'Reorder tab in group';
      const targetMeta = STUDIO_DOCK_META_MAP[activeDrag.targetTabDrop.targetItemId];
      return `Group as tab in ${targetMeta.shortTitle}`;
    }
    if (activeDrag.targetDock === 'float') {
      if (activeDrag.dragMode === 'tab') return 'Detach as floating window (Esc cancels)';
      if (activeDrag.dragMode === 'group') return 'Float tab group (Esc cancels)';
      return 'Float window (Esc cancels)';
    }
    return `Dock ${activeDrag.targetDock.toUpperCase()}`;
  })();

  const showGhostCard = Boolean(
    activeDrag && (activeDrag.isFromDocked || activeDrag.dragMode === 'tab')
  );

  const [renderedAutoHide, setRenderedAutoHide] = useState<ActiveAutoHideState | null>(activeAutoHide ?? null);
  const [autoHideExiting, setAutoHideExiting] = useState(false);
  const autoHideExitTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (autoHideExitTimerRef.current !== null) {
      window.clearTimeout(autoHideExitTimerRef.current);
      autoHideExitTimerRef.current = null;
    }
    if (activeAutoHide && !activeDrag) {
      setRenderedAutoHide(activeAutoHide);
      setAutoHideExiting(false);
      return;
    }
    if (renderedAutoHide) {
      const st = layout.items[renderedAutoHide.id];
      const side = st?.dock;
      if (side && side !== 'float' && st.autoHide && !activeDrag) {
        setAutoHideExiting(true);
        autoHideExitTimerRef.current = window.setTimeout(() => {
          autoHideExitTimerRef.current = null;
          setRenderedAutoHide(null);
          setAutoHideExiting(false);
        }, 280);
      } else {
        setRenderedAutoHide(null);
        setAutoHideExiting(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeAutoHide?.id, activeAutoHide?.pinnedOpen, Boolean(activeDrag)]);

  useEffect(() => {
    return () => {
      if (autoHideExitTimerRef.current !== null) {
        window.clearTimeout(autoHideExitTimerRef.current);
      }
    };
  }, []);

  return (
    <>
      {/* Active slide-out drawer for auto-hidden panels with smooth exit glide */}
      {renderedAutoHide && !activeDrag && (
        <AutoHideSlideDrawer
          key={renderedAutoHide.id}
          layout={layout}
          toolbarActions={toolbarActions}
          panelCtx={panelCtx}
          handlers={handlers}
          activeAutoHide={renderedAutoHide}
          isExiting={autoHideExiting}
          panelsOnly={panelsOnly}
        />
      )}

      {floatSlots.map((slot) => {
        const id = slot.activeId;
        const meta = STUDIO_DOCK_META_MAP[id];
        const state = layout.items[id];
        const isTb = isStudioToolbarId(id);
        return (
          <StudioDockSurface
            key={`float_${slot.key}`}
            meta={meta}
            state={state}
            locked={layout.locked}
            isBeingDragged={Boolean(activeDrag && slot.itemIds.includes(activeDrag.itemId))}
            tabGroupId={slot.groupId}
            tabGroupItems={slot.isGroup ? slot.itemIds.map((tid) => STUDIO_DOCK_META_MAP[tid]) : undefined}
            activeDrag={activeDrag}
            groupTargetCandidates={groupCandidates}
            onStartDrag={handlers.onStartDrag}
            onDockChange={handlers.onDockChange}
            onToggleCollapse={handlers.onToggleCollapse}
            onToggleFloat={handlers.onToggleFloat}
            onSelectTab={handlers.onSelectTab}
            onDetachTab={handlers.onDetachTab}
            onGroupWith={handlers.onGroupWith}
            onClose={handlers.onClose}
            onFocus={handlers.onFocus}
            onOpenDimensions={handlers.onOpenDimensions}
            onResizeFloating={handlers.onResizeFloating}
          >
            {renderDockItemBody(id, isTb ? 'grid' : 'vertical', toolbarActions, panelCtx)}
          </StudioDockSurface>
        );
      })}

      {/* 4-Side Drag-and-Drop Docking Overlay (full-screen when dragging toolbars) */}
      {activeDrag && dragMeta && !(panelsOnly && dragMeta.kind === 'toolbar') && (
        <div
          className={`pointer-events-none ${
            dragMeta.kind === 'toolbar' ? 'fixed inset-0 z-[185]' : 'absolute inset-0 z-[115]'
          }`}
        >
          {livePreview && (
            <div
              style={livePreview}
              className="absolute rounded-lg border-2 border-[var(--cm-cyan)] bg-[var(--cm-accent)]/20 shadow-[inset_0_0_24px_rgba(56,189,248,0.22)] transition-all duration-100"
            />
          )}

          {dragMeta.allowedDocks.includes('top') && (
            <div className={edgeTabClass('top', 'top-2 left-1/2 -translate-x-1/2')}>
              <CmDockTopIcon size={15} />
            </div>
          )}
          {dragMeta.allowedDocks.includes('bottom') && (
            <div className={edgeTabClass('bottom', 'bottom-2 left-1/2 -translate-x-1/2')}>
              <CmDockBottomIcon size={15} />
            </div>
          )}
          {dragMeta.allowedDocks.includes('left') && (
            <div className={edgeTabClass('left', 'left-2 top-1/2 -translate-y-1/2')}>
              <CmDockLeftIcon size={15} />
            </div>
          )}
          {dragMeta.allowedDocks.includes('right') && (
            <div className={edgeTabClass('right', 'right-2 top-1/2 -translate-y-1/2')}>
              <CmDockRightIcon size={15} />
            </div>
          )}

          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[140px] h-[140px]">
            <div className="absolute inset-0 flex items-center justify-center">
              <div className={compassBtnClass('float')}>
                <CmFloatWindowIcon size={15} />
              </div>
            </div>
            {dragMeta.allowedDocks.includes('top') && (
              <div
                style={{ transform: 'translate(-50%, calc(-50% - 46px))' }}
                className="absolute left-1/2 top-1/2"
              >
                <div className={compassBtnClass('top')}>
                  <CmDockTopIcon size={15} />
                </div>
              </div>
            )}
            {dragMeta.allowedDocks.includes('bottom') && (
              <div
                style={{ transform: 'translate(-50%, calc(-50% + 46px))' }}
                className="absolute left-1/2 top-1/2"
              >
                <div className={compassBtnClass('bottom')}>
                  <CmDockBottomIcon size={15} />
                </div>
              </div>
            )}
            {dragMeta.allowedDocks.includes('left') && (
              <div
                style={{ transform: 'translate(calc(-50% - 46px), -50%)' }}
                className="absolute left-1/2 top-1/2"
              >
                <div className={compassBtnClass('left')}>
                  <CmDockLeftIcon size={15} />
                </div>
              </div>
            )}
            {dragMeta.allowedDocks.includes('right') && (
              <div
                style={{ transform: 'translate(calc(-50% + 46px), -50%)' }}
                className="absolute left-1/2 top-1/2"
              >
                <div className={compassBtnClass('right')}>
                  <CmDockRightIcon size={15} />
                </div>
              </div>
            )}
          </div>

          <div className="absolute left-1/2 top-14 -translate-x-1/2 px-3 py-1 rounded-md bg-[var(--cm-surface-solid)] border border-[var(--cm-border-strong)] shadow-lg text-[11px] font-medium text-[var(--cm-text)] whitespace-nowrap">
            {activeDrag.title} —{' '}
            <span className="text-[var(--cm-cyan)] font-semibold">
              {dragBannerLabel}
            </span>
          </div>
        </div>
      )}

      {/* Cursor-following drag ghost card when pulling a docked panel or detaching a tab */}
      {showGhostCard && activeDrag && (
        <div
          style={{
            left: activeDrag.pointerX + 12,
            top: activeDrag.pointerY + 12,
          }}
          className="pointer-events-none fixed z-[200] h-8 px-2.5 rounded-md border border-[var(--cm-cyan)] bg-[var(--cm-surface-solid)] shadow-xl flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--cm-text)] whitespace-nowrap"
        >
          <CmGripLineIcon size={14} orientation="vertical" className="text-[var(--cm-cyan)]" />
          <span>{activeDrag.title}</span>
          {activeDrag.dragMode === 'group' && activeDrag.groupItemIds && (
            <span className="px-1.5 py-0.5 rounded text-[9.5px] bg-[var(--cm-accent-soft)] text-[var(--cm-cyan)]">
              {activeDrag.groupItemIds.length} tabs
            </span>
          )}
        </div>
      )}
      {/* Floating Panels Strip (fixed full-screen positioning) */}
      {isStripFloating &&
        renderPanelStripElement(
          layout,
          handlers,
          activeAutoHide,
          activePanelStripDrag,
          selectedRightPanelId,
          rightAutoHideMode
        )}

      {/* Full-Screen Drag & Drop Docking Overlay for Panels Strip (LEFT / RIGHT docking only) */}
      {activePanelStripDrag && (
        <div className="pointer-events-none fixed inset-0 z-[190]">
          {activePanelStripDrag.targetDock === 'left' && (
            <div className="fixed left-1 top-1 bottom-1 w-10 rounded-lg border-2 border-[var(--cm-cyan)] bg-[var(--cm-accent)]/22 shadow-[0_0_16px_rgba(56,189,248,0.35),inset_0_0_20px_rgba(56,189,248,0.28)]" />
          )}
          {activePanelStripDrag.targetDock === 'right' && (
            <div className="fixed right-1 top-1 bottom-1 w-10 rounded-lg border-2 border-[var(--cm-cyan)] bg-[var(--cm-accent)]/22 shadow-[0_0_16px_rgba(56,189,248,0.35),inset_0_0_20px_rgba(56,189,248,0.28)]" />
          )}

          {/* Outer screen edge snap indicators (LEFT & RIGHT only) */}
          {(['left', 'right'] as const).map((zone) => {
            const active = activePanelStripDrag.targetDock === zone;
            const posCls =
              zone === 'left'
                ? 'left-2 top-1/2 -translate-y-1/2'
                : 'right-2 top-1/2 -translate-y-1/2';
            return (
              <div
                key={zone}
                className={`fixed ${posCls} w-8 h-8 rounded-md flex items-center justify-center border transition-all ${
                  active
                    ? 'bg-[var(--cm-accent)] border-[var(--cm-cyan)] text-[var(--cm-accent-fg)] scale-110 shadow-[0_0_14px_rgba(56,189,248,0.55)]'
                    : 'bg-[var(--cm-surface-solid)] border-[var(--cm-border-strong)] text-[var(--cm-text-subtle)]'
                }`}
              >
                {zone === 'left' ? <CmDockLeftIcon size={15} /> : <CmDockRightIcon size={15} />}
              </div>
            );
          })}

          {/* Center left/right/float docking compass */}
          <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[140px] h-[140px]">
            {(
              [
                { zone: 'float', tx: 'translate(-50%, -50%)', icon: <CmFloatWindowIcon size={15} /> },
                { zone: 'left', tx: 'translate(calc(-50% - 46px), -50%)', icon: <CmDockLeftIcon size={15} /> },
                { zone: 'right', tx: 'translate(calc(-50% + 46px), -50%)', icon: <CmDockRightIcon size={15} /> },
              ] as const
            ).map((entry) => {
              const active = activePanelStripDrag.targetDock === entry.zone;
              return (
                <div
                  key={entry.zone}
                  style={{ transform: entry.tx }}
                  className="absolute left-1/2 top-1/2"
                >
                  <div
                    className={`w-9 h-9 rounded-md flex items-center justify-center border transition-all ${
                      active
                        ? 'bg-[var(--cm-accent)] border-[var(--cm-cyan)] text-[var(--cm-accent-fg)] scale-110 shadow-[0_0_16px_rgba(56,189,248,0.55)]'
                        : 'bg-[var(--cm-surface-solid)] border-[var(--cm-border-strong)] text-[var(--cm-text-muted)] shadow-md'
                    }`}
                  >
                    {entry.icon}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="fixed left-1/2 top-14 -translate-x-1/2 px-3 py-1 rounded-md bg-[var(--cm-surface-solid)] border border-[var(--cm-border-strong)] shadow-lg text-[11px] font-medium text-[var(--cm-text)] whitespace-nowrap">
            Panels Strip —{' '}
            <span className="text-[var(--cm-cyan)] font-semibold">
              {activePanelStripDrag.targetDock === 'float'
                ? 'Float full-screen (Esc cancels)'
                : `Dock ${activePanelStripDrag.targetDock.toUpperCase()} (panels linked)`}
            </span>
          </div>

          {activePanelStripDrag.isFromDocked && (
            <div
              style={{
                left: activePanelStripDrag.pointerX + 12,
                top: activePanelStripDrag.pointerY + 12,
              }}
              className="pointer-events-none fixed z-[200] h-8 px-2.5 rounded-md border border-[var(--cm-cyan)] bg-[var(--cm-surface-solid)] shadow-xl flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--cm-text)] whitespace-nowrap"
            >
              <CmGripLineIcon size={14} orientation="vertical" className="text-[var(--cm-cyan)]" />
              <span>Panels Strip</span>
            </div>
          )}
        </div>
      )}
    </>
  );
};
