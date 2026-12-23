import React from 'react';
import {
  STUDIO_DOCK_META_MAP,
  getItemsInDockZone,
  type StudioDockItemId,
  type StudioDockLayoutState,
  type StudioDockZone,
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

export interface StudioDockHandlers {
  onStartDrag: (itemId: StudioDockItemId, e: React.PointerEvent) => void;
  onDockChange: (itemId: StudioDockItemId, dock: StudioDockZone) => void;
  onToggleCollapse: (itemId: StudioDockItemId) => void;
  onClose: (itemId: StudioDockItemId) => void;
  onFocus: (itemId: StudioDockItemId) => void;
  onResizeFloating: (
    itemId: StudioDockItemId,
    width: number,
    height: number,
    floatX?: number,
    floatY?: number
  ) => void;
  onResizeRail: (rail: 'left' | 'right' | 'top' | 'bottom', e: React.PointerEvent) => void;
  onResetRail?: (rail: 'left' | 'right' | 'top' | 'bottom') => void;
  onResizePair?: (
    firstId: StudioDockItemId,
    secondId: StudioDockItemId,
    orientation: 'vertical' | 'horizontal',
    e: React.PointerEvent
  ) => void;
  onResetPair?: (firstId: StudioDockItemId, secondId: StudioDockItemId) => void;
}

interface LaneSharedProps {
  layout: StudioDockLayoutState;
  toolbarActions: StudioToolbarActions;
  panelCtx: StudioPanelContextProps;
  handlers: StudioDockHandlers;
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
  className?: string;
}> = ({ direction, title, onPointerDown, onDoubleClick, className = '' }) => {
  const isCol = direction === 'col';
  return (
    <div
      role="separator"
      aria-orientation={isCol ? 'vertical' : 'horizontal'}
      onPointerDown={onPointerDown}
      onDoubleClick={onDoubleClick}
      title={title}
      className={`group relative shrink-0 z-30 flex items-center justify-center touch-none select-none ${
        isCol ? 'w-[5px] -mx-[2px] cursor-col-resize' : 'h-[5px] -my-[2px] cursor-row-resize'
      } ${className}`}
    >
      <div
        className={`rounded-full transition-colors ${
          isCol ? 'w-[2px] h-full' : 'h-[2px] w-full'
        } bg-transparent group-hover:bg-[var(--cm-accent)] group-active:bg-[var(--cm-cyan)]`}
      />
    </div>
  );
};

/* ── Top Horizontal Dock Lane (Standard Tools Bar + docked top toolbars/panels) ── */
export const StudioTopDockLane: React.FC<LaneSharedProps> = ({
  layout,
  toolbarActions,
  panelCtx,
  handlers,
}) => {
  const topIds = getItemsInDockZone(layout, 'top');
  if (topIds.length === 0) return null;
  const hasExpandedTopPanel = topIds.some(
    (id) => !isStudioToolbarId(id) && !layout.items[id].collapsed
  );

  return (
    <div aria-label="Top Toolbar Dock" className="relative z-30 shrink-0 flex flex-col">
      <div
        style={hasExpandedTopPanel ? { height: layout.topRailHeight } : undefined}
        className={`flex flex-wrap items-stretch gap-1.5 px-2 py-1 bg-[var(--cm-surface-muted)]/60 border-b border-[var(--cm-border)] ${
          hasExpandedTopPanel ? 'overflow-hidden' : 'items-center'
        }`}
      >
        {topIds.map((id) => {
          const meta = STUDIO_DOCK_META_MAP[id];
          const state = layout.items[id];
          const isTb = isStudioToolbarId(id);
          return (
            <StudioDockSurface
              key={id}
              meta={meta}
              state={state}
              locked={layout.locked}
              isToolbarHorizontal={isTb}
              onStartDrag={handlers.onStartDrag}
              onDockChange={handlers.onDockChange}
              onToggleCollapse={handlers.onToggleCollapse}
              onClose={handlers.onClose}
              onFocus={handlers.onFocus}
              className={
                isTb
                  ? ''
                  : 'flex-1 min-w-[260px] h-full rounded-lg border border-[var(--cm-border)]'
              }
            >
              {renderDockItemBody(id, 'horizontal', toolbarActions, panelCtx)}
            </StudioDockSurface>
          );
        })}
      </div>

      {hasExpandedTopPanel && !layout.locked && (
        <DockSplitter
          direction="row"
          title="Drag to resize top dock height (double-click to reset)"
          onPointerDown={(e) => handlers.onResizeRail('top', e)}
          onDoubleClick={() => handlers.onResetRail?.('top')}
        />
      )}
    </div>
  );
};

/* ── Left Edge Dock Lane (Vertical Toolbars + Left Stacked Panels) ── */
export const StudioLeftDockLane: React.FC<LaneSharedProps> = ({
  layout,
  toolbarActions,
  panelCtx,
  handlers,
}) => {
  const leftToolbars = getItemsInDockZone(layout, 'left', 'toolbar');
  const leftPanels = getItemsInDockZone(layout, 'left', ['panel', 'palette']);

  if (leftToolbars.length === 0 && leftPanels.length === 0) return null;

  return (
    <div className="hidden sm:flex shrink-0 h-full overflow-hidden z-20">
      {leftToolbars.map((id) => (
        <StudioDockSurface
          key={id}
          meta={STUDIO_DOCK_META_MAP[id]}
          state={layout.items[id]}
          locked={layout.locked}
          isToolbarVertical
          onStartDrag={handlers.onStartDrag}
          onDockChange={handlers.onDockChange}
          onToggleCollapse={handlers.onToggleCollapse}
          onClose={handlers.onClose}
          onFocus={handlers.onFocus}
        >
          {renderDockItemBody(id, 'vertical', toolbarActions, panelCtx)}
        </StudioDockSurface>
      ))}

      {leftPanels.length > 0 && (
        <>
          <aside
            aria-label="Left Panel Dock"
            style={{ width: layout.leftRailWidth }}
            className="h-full shrink-0 flex flex-col overflow-hidden border-r border-[var(--cm-border)] bg-[var(--cm-surface-solid)]"
          >
            {leftPanels.map((id, idx) => {
              const st = layout.items[id];
              const nextId = leftPanels[idx + 1];
              const canResizeBelow =
                !layout.locked &&
                Boolean(nextId) &&
                !st.collapsed &&
                !layout.items[nextId].collapsed;
              return (
                <React.Fragment key={id}>
                  <StudioDockSurface
                    meta={STUDIO_DOCK_META_MAP[id]}
                    state={st}
                    locked={layout.locked}
                    onStartDrag={handlers.onStartDrag}
                    onDockChange={handlers.onDockChange}
                    onToggleCollapse={handlers.onToggleCollapse}
                    onClose={handlers.onClose}
                    onFocus={handlers.onFocus}
                    style={
                      st.collapsed
                        ? undefined
                        : { flex: `${st.sizeWeight ?? 1} 1 0%` }
                    }
                    className={st.collapsed ? 'shrink-0' : 'min-h-[84px]'}
                  >
                    {renderDockItemBody(id, 'vertical', toolbarActions, panelCtx)}
                  </StudioDockSurface>
                  {canResizeBelow && nextId && (
                    <DockSplitter
                      direction="row"
                      title="Drag to resize panels (double-click to balance)"
                      onPointerDown={(e) => handlers.onResizePair?.(id, nextId, 'vertical', e)}
                      onDoubleClick={() => handlers.onResetPair?.(id, nextId)}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </aside>

          {!layout.locked && (
            <DockSplitter
              direction="col"
              title="Drag to resize left dock width (double-click to reset)"
              onPointerDown={(e) => handlers.onResizeRail('left', e)}
              onDoubleClick={() => handlers.onResetRail?.('left')}
            />
          )}
        </>
      )}
    </div>
  );
};

/* ── Right Edge Dock Lane (Right Stacked Panels + Vertical Toolbars) ── */
export const StudioRightDockLane: React.FC<LaneSharedProps> = ({
  layout,
  toolbarActions,
  panelCtx,
  handlers,
}) => {
  const rightPanels = getItemsInDockZone(layout, 'right', ['panel', 'palette']);
  const rightToolbars = getItemsInDockZone(layout, 'right', 'toolbar');

  if (rightPanels.length === 0 && rightToolbars.length === 0) return null;

  return (
    <div className="hidden sm:flex shrink-0 h-full overflow-hidden z-20">
      {rightPanels.length > 0 && (
        <>
          {!layout.locked && (
            <DockSplitter
              direction="col"
              title="Drag to resize right dock width (double-click to reset)"
              onPointerDown={(e) => handlers.onResizeRail('right', e)}
              onDoubleClick={() => handlers.onResetRail?.('right')}
            />
          )}

          <aside
            aria-label="Right Panel Dock"
            style={{ width: layout.rightRailWidth }}
            className="h-full shrink-0 flex flex-col overflow-hidden border-l border-[var(--cm-border)] bg-[var(--cm-surface-solid)]"
          >
            {rightPanels.map((id, idx) => {
              const st = layout.items[id];
              const nextId = rightPanels[idx + 1];
              const canResizeBelow =
                !layout.locked &&
                Boolean(nextId) &&
                !st.collapsed &&
                !layout.items[nextId].collapsed;
              return (
                <React.Fragment key={id}>
                  <StudioDockSurface
                    meta={STUDIO_DOCK_META_MAP[id]}
                    state={st}
                    locked={layout.locked}
                    onStartDrag={handlers.onStartDrag}
                    onDockChange={handlers.onDockChange}
                    onToggleCollapse={handlers.onToggleCollapse}
                    onClose={handlers.onClose}
                    onFocus={handlers.onFocus}
                    style={
                      st.collapsed
                        ? undefined
                        : { flex: `${st.sizeWeight ?? 1} 1 0%` }
                    }
                    className={st.collapsed ? 'shrink-0' : 'min-h-[84px]'}
                  >
                    {renderDockItemBody(id, 'vertical', toolbarActions, panelCtx)}
                  </StudioDockSurface>
                  {canResizeBelow && nextId && (
                    <DockSplitter
                      direction="row"
                      title="Drag to resize panels (double-click to balance)"
                      onPointerDown={(e) => handlers.onResizePair?.(id, nextId, 'vertical', e)}
                      onDoubleClick={() => handlers.onResetPair?.(id, nextId)}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </aside>
        </>
      )}

      {rightToolbars.map((id) => (
        <StudioDockSurface
          key={id}
          meta={STUDIO_DOCK_META_MAP[id]}
          state={layout.items[id]}
          locked={layout.locked}
          isToolbarVertical
          onStartDrag={handlers.onStartDrag}
          onDockChange={handlers.onDockChange}
          onToggleCollapse={handlers.onToggleCollapse}
          onClose={handlers.onClose}
          onFocus={handlers.onFocus}
          className="border-r-0 border-l border-[var(--cm-border)]"
        >
          {renderDockItemBody(id, 'vertical', toolbarActions, panelCtx)}
        </StudioDockSurface>
      ))}
    </div>
  );
};

/* ── Bottom Dock Lane (Command Console, bottom-docked toolbars & panels) ── */
export const StudioBottomDockLane: React.FC<LaneSharedProps> = ({
  layout,
  toolbarActions,
  panelCtx,
  handlers,
}) => {
  const bottomToolbars = getItemsInDockZone(layout, 'bottom', 'toolbar');
  const bottomPanels = getItemsInDockZone(layout, 'bottom', ['panel', 'palette']);

  if (bottomToolbars.length === 0 && bottomPanels.length === 0) return null;

  const hasExpandedPanel = bottomPanels.some((id) => !layout.items[id].collapsed);

  return (
    <div
      aria-label="Bottom Dock"
      className="relative z-20 shrink-0 flex flex-col border-t border-[var(--cm-border)] bg-[var(--cm-surface-solid)]"
    >
      {hasExpandedPanel && !layout.locked && (
        <DockSplitter
          direction="row"
          title="Drag to resize bottom dock height (double-click to reset)"
          onPointerDown={(e) => handlers.onResizeRail('bottom', e)}
          onDoubleClick={() => handlers.onResetRail?.('bottom')}
        />
      )}

      {bottomToolbars.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 px-2 py-1 bg-[var(--cm-surface-muted)]/50 border-b border-[var(--cm-border)]">
          {bottomToolbars.map((id) => (
            <StudioDockSurface
              key={id}
              meta={STUDIO_DOCK_META_MAP[id]}
              state={layout.items[id]}
              locked={layout.locked}
              isToolbarHorizontal
              onStartDrag={handlers.onStartDrag}
              onDockChange={handlers.onDockChange}
              onToggleCollapse={handlers.onToggleCollapse}
              onClose={handlers.onClose}
              onFocus={handlers.onFocus}
            >
              {renderDockItemBody(id, 'horizontal', toolbarActions, panelCtx)}
            </StudioDockSurface>
          ))}
        </div>
      )}

      {bottomPanels.length > 0 && (
        <div
          style={{ height: hasExpandedPanel ? layout.bottomRailHeight : 'auto' }}
          className="flex items-stretch overflow-hidden"
        >
          {bottomPanels.map((id, idx) => {
            const st = layout.items[id];
            const nextId = bottomPanels[idx + 1];
            const canResizeRight = !layout.locked && Boolean(nextId);
            return (
              <React.Fragment key={id}>
                <StudioDockSurface
                  meta={STUDIO_DOCK_META_MAP[id]}
                  state={st}
                  locked={layout.locked}
                  onStartDrag={handlers.onStartDrag}
                  onDockChange={handlers.onDockChange}
                  onToggleCollapse={handlers.onToggleCollapse}
                  onClose={handlers.onClose}
                  onFocus={handlers.onFocus}
                  style={{ flex: `${st.sizeWeight ?? 1} 1 0%` }}
                  className="min-w-[160px] border-b-0 border-r border-[var(--cm-border)] last:border-r-0"
                >
                  {renderDockItemBody(id, 'horizontal', toolbarActions, panelCtx)}
                </StudioDockSurface>
                {canResizeRight && nextId && (
                  <DockSplitter
                    direction="col"
                    title="Drag to resize bottom panels (double-click to balance)"
                    onPointerDown={(e) => handlers.onResizePair?.(id, nextId, 'horizontal', e)}
                    onDoubleClick={() => handlers.onResetPair?.(id, nextId)}
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* ── Floating Windows & Active Edge Drop Indicator Layer ── */
export const StudioFloatingLayer: React.FC<
  LaneSharedProps & { activeDrag: ActiveDockDragState | null }
> = ({ layout, toolbarActions, panelCtx, handlers, activeDrag }) => {
  const floatIds = getItemsInDockZone(layout, 'float');

  const dropZoneClass = (zone: StudioDockZone): string => {
    const isHit = activeDrag?.targetDock === zone;
    const base =
      'absolute pointer-events-none rounded-lg border-2 border-dashed transition-all z-[110] ';
    if (zone === 'left') {
      return (
        base +
        'left-1.5 top-1.5 bottom-1.5 w-14 ' +
        (isHit
          ? 'border-[var(--cm-accent)] bg-[var(--cm-accent)]/20'
          : 'border-[var(--cm-border-strong)] bg-[var(--cm-surface-muted)]/30')
      );
    }
    if (zone === 'right') {
      return (
        base +
        'right-1.5 top-1.5 bottom-1.5 w-14 ' +
        (isHit
          ? 'border-[var(--cm-accent)] bg-[var(--cm-accent)]/20'
          : 'border-[var(--cm-border-strong)] bg-[var(--cm-surface-muted)]/30')
      );
    }
    if (zone === 'top') {
      return (
        base +
        'left-16 right-16 top-1.5 h-10 ' +
        (isHit
          ? 'border-[var(--cm-accent)] bg-[var(--cm-accent)]/20'
          : 'border-[var(--cm-border-strong)] bg-[var(--cm-surface-muted)]/30')
      );
    }
    return (
      base +
      'left-16 right-16 bottom-1.5 h-12 ' +
      (isHit
        ? 'border-[var(--cm-accent)] bg-[var(--cm-accent)]/20'
        : 'border-[var(--cm-border-strong)] bg-[var(--cm-surface-muted)]/30')
    );
  };

  const dragMeta = activeDrag ? STUDIO_DOCK_META_MAP[activeDrag.itemId] : null;

  return (
    <>
      {floatIds.map((id) => {
        const meta = STUDIO_DOCK_META_MAP[id];
        const state = layout.items[id];
        const isTb = isStudioToolbarId(id);
        return (
          <StudioDockSurface
            key={`float_${id}`}
            meta={meta}
            state={state}
            locked={layout.locked}
            onStartDrag={handlers.onStartDrag}
            onDockChange={handlers.onDockChange}
            onToggleCollapse={handlers.onToggleCollapse}
            onClose={handlers.onClose}
            onFocus={handlers.onFocus}
            onResizeFloating={handlers.onResizeFloating}
          >
            {renderDockItemBody(id, isTb ? 'grid' : 'vertical', toolbarActions, panelCtx)}
          </StudioDockSurface>
        );
      })}

      {/* Dock Drop Guides when dragging a toolbar/panel/palette */}
      {activeDrag && dragMeta && (
        <div className="pointer-events-none absolute inset-0 z-[110]">
          {dragMeta.allowedDocks.includes('left') && <div className={dropZoneClass('left')} />}
          {dragMeta.allowedDocks.includes('right') && <div className={dropZoneClass('right')} />}
          {dragMeta.allowedDocks.includes('top') && <div className={dropZoneClass('top')} />}
          {dragMeta.allowedDocks.includes('bottom') && <div className={dropZoneClass('bottom')} />}
          <div className="absolute left-1/2 top-4 -translate-x-1/2 px-3 py-1 rounded-full bg-[var(--cm-surface-solid)] border border-[var(--cm-border-strong)] shadow-md text-[11px] font-medium text-[var(--cm-text)] whitespace-nowrap">
            {activeDrag.title} —{' '}
            <span className="text-[var(--cm-accent)] font-semibold">
              {activeDrag.targetDock === 'float'
                ? 'Release to float'
                : `Release to dock ${activeDrag.targetDock.toUpperCase()}`}
            </span>
          </div>
        </div>
      )}
    </>
  );
};
