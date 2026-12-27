import React, { useEffect, useRef, useState } from 'react';
import {
  CmChevronDownIcon,
  CmCloseIcon,
  CmDockBottomIcon,
  CmDockLeftIcon,
  CmDockRightIcon,
  CmDockTopIcon,
  CmFloatWindowIcon,
  CmGripLineIcon,
  CmMoreDotsIcon,
  CmPanelsIcon,
  CmPinIcon,
  CmPinOffIcon,
} from './StudioIcons';
import type {
  StudioDockItemId,
  StudioDockItemMeta,
  StudioDockItemState,
  StudioDockZone,
} from '../../engine/studioDocking';

export interface ActiveDockDragState {
  itemId: StudioDockItemId;
  title: string;
  targetDock: StudioDockZone;
  pointerX: number;
  pointerY: number;
  insertIndex?: number;
  isFromDocked?: boolean;
  dragMode?: 'item' | 'tab' | 'group';
  groupItemIds?: StudioDockItemId[];
  targetTabDrop?: {
    targetItemId: StudioDockItemId;
    groupId?: string;
    insertTabIndex: number;
    isReorder: boolean;
  } | null;
}

export interface StudioDockSurfaceProps {
  meta: StudioDockItemMeta;
  state: StudioDockItemState;
  locked: boolean;
  isToolbarHorizontal?: boolean;
  isToolbarVertical?: boolean;
  isBeingDragged?: boolean;
  isAutoHideDrawer?: boolean;
  tabGroupId?: string;
  tabGroupItems?: StudioDockItemMeta[];
  activeDrag?: ActiveDockDragState | null;
  groupTargetCandidates?: StudioDockItemMeta[];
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
  onFocus?: (itemId: StudioDockItemId, groupItemIds?: StudioDockItemId[]) => void;
  onOpenDimensions?: () => void;
  onResizeFloating?: (
    itemId: StudioDockItemId,
    width: number,
    height: number,
    floatX?: number,
    floatY?: number,
    groupItemIds?: StudioDockItemId[]
  ) => void;
  style?: React.CSSProperties;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}

const DOCK_OPTIONS: Array<{
  zone: StudioDockZone;
  label: string;
  icon: React.FC<{ size?: number; className?: string }>;
}> = [
  { zone: 'left', label: 'Dock Left', icon: CmDockLeftIcon },
  { zone: 'right', label: 'Dock Right', icon: CmDockRightIcon },
  { zone: 'top', label: 'Dock Top', icon: CmDockTopIcon },
  { zone: 'bottom', label: 'Dock Bottom', icon: CmDockBottomIcon },
  { zone: 'float', label: 'Float Window', icon: CmFloatWindowIcon },
];

export const StudioDockSurface: React.FC<StudioDockSurfaceProps> = ({
  meta,
  state,
  locked,
  isToolbarHorizontal = false,
  isToolbarVertical = false,
  isBeingDragged = false,
  isAutoHideDrawer = false,
  tabGroupId,
  tabGroupItems,
  activeDrag,
  groupTargetCandidates,
  onStartDrag,
  onDockChange,
  onToggleCollapse,
  onToggleFloat,
  onToggleAutoHide,
  onSelectTab,
  onDetachTab,
  onGroupWith,
  onClose,
  onFocus,
  onOpenDimensions,
  onResizeFloating,
  style: externalStyle,
  className = '',
  bodyClassName = '',
  children,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const isFloating = state.dock === 'float';
  const isTabGroup = Boolean(tabGroupId && tabGroupItems && tabGroupItems.length > 1);
  const groupIds = isTabGroup && tabGroupItems ? tabGroupItems.map((m) => m.id) : undefined;
  const isTabDropTarget =
    meta.kind !== 'toolbar' &&
    Boolean(
      activeDrag?.targetTabDrop &&
        (activeDrag.targetTabDrop.targetItemId === meta.id ||
          (tabGroupId && activeDrag.targetTabDrop.groupId === tabGroupId))
    );
  const tabInsertIndex = isTabDropTarget ? activeDrag?.targetTabDrop?.insertTabIndex : undefined;

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [menuOpen]);

  const dockMenu = (alignRight = true) => (
    <div ref={menuRef} className="relative shrink-0">
      <button
        type="button"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          setMenuOpen((v) => !v);
        }}
        title={isTabGroup ? `Dock or manage tab group` : `Dock or float ${meta.title}`}
        aria-label={`Dock options for ${meta.title}`}
        className="w-6 h-6 flex items-center justify-center rounded text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors"
      >
        <CmMoreDotsIcon size={14} />
      </button>
      {menuOpen && (
        <div
          className={`cad-anim-menu absolute ${alignRight ? 'right-0' : 'left-0'} top-full mt-1 w-44 rounded-lg border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] shadow-lg p-1 z-[120]`}
        >
          {DOCK_OPTIONS.filter((o) => meta.allowedDocks.includes(o.zone)).map((opt) => {
            const Icon = opt.icon;
            const active = state.dock === opt.zone;
            return (
              <button
                key={opt.zone}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen(false);
                  onDockChange(meta.id, opt.zone, groupIds);
                }}
                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-[11px] transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-accent)] font-semibold'
                    : 'text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
                }`}
              >
                <Icon size={12} />
                <span>{isTabGroup && opt.zone === 'float' ? 'Float Group' : opt.label}</span>
              </button>
            );
          })}
          {isTabGroup && onDetachTab && (
            <>
              <div className="h-px bg-[var(--cm-border)] my-1" />
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen(false);
                  onDetachTab(meta.id);
                }}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-[11px] text-[var(--cm-cyan)] hover:bg-[var(--cm-surface-hover)] transition-colors whitespace-nowrap"
              >
                <CmFloatWindowIcon size={12} />
                <span>Detach &ldquo;{meta.shortTitle}&rdquo;</span>
              </button>
            </>
          )}
          {meta.kind !== 'toolbar' && onGroupWith && groupTargetCandidates && groupTargetCandidates.length > 0 && (
            <>
              <div className="h-px bg-[var(--cm-border)] my-1" />
              <div className="px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-[var(--cm-text-subtle)]">
                Tab Into Panel
              </div>
              <div className="max-h-32 overflow-y-auto cad-scroll">
                {groupTargetCandidates
                  .filter((cand) => cand.id !== meta.id && !groupIds?.includes(cand.id))
                  .map((cand) => (
                    <button
                      key={cand.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuOpen(false);
                        onGroupWith(meta.id, cand.id);
                      }}
                      className="w-full flex items-center gap-2 px-2 py-1 rounded-md text-[11px] text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors whitespace-nowrap truncate"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--cm-cyan)]/70 shrink-0" />
                      <span className="truncate">{cand.shortTitle}</span>
                    </button>
                  ))}
              </div>
            </>
          )}
          {!isFloating && meta.kind !== 'toolbar' && onToggleAutoHide && (
            <>
              <div className="h-px bg-[var(--cm-border)] my-1" />
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen(false);
                  onToggleAutoHide(meta.id);
                }}
                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-[11px] transition-colors whitespace-nowrap ${
                  state.autoHide
                    ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-accent)] font-semibold'
                    : 'text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
                }`}
              >
                {state.autoHide ? <CmPinOffIcon size={12} /> : <CmPinIcon size={12} />}
                <span>{state.autoHide ? 'Auto-Hide: ON (Pin Open)' : 'Auto-Hide: OFF (Enable)'}</span>
              </button>
            </>
          )}
          {meta.kind !== 'toolbar' && onOpenDimensions && (
            <>
              <div className="h-px bg-[var(--cm-border)] my-1" />
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen(false);
                  onOpenDimensions();
                }}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-[11px] text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors whitespace-nowrap"
              >
                <CmPanelsIcon size={12} />
                <span>Panel Dimensions…</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );

  /* ── Compact horizontal toolbar strip (docked top / bottom) ── */
  if (isToolbarHorizontal) {
    return (
      <div
        role="toolbar"
        aria-label={meta.title}
        data-dock-item-id={meta.id}
        data-dock-zone={state.dock}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          window.dispatchEvent(
            new CustomEvent('cm-toolbar-context-menu', {
              detail: { x: e.clientX, y: e.clientY, toolbarId: meta.id },
            })
          );
        }}
        className={`flex items-center gap-1 px-1.5 h-9 rounded-lg border border-[var(--cm-border)] bg-[var(--cm-surface-solid)] shrink-0 transition-opacity ${
          isBeingDragged ? 'opacity-40 ring-1 ring-[var(--cm-accent)]' : ''
        } ${className}`}
      >
        <div
          onPointerDown={(e) => {
            if (!locked) onStartDrag(meta.id, e, { dragMode: 'item' });
          }}
          onDoubleClick={() => {
            if (!locked) onToggleFloat?.(meta.id);
          }}
          title={locked ? `${meta.title} (Layout locked)` : `Drag ${meta.title} to dock anywhere or double-click to float`}
          className={`group/grip flex items-center gap-1 pr-1.5 border-r border-[var(--cm-border)] h-6 select-none ${
            locked ? 'cursor-default opacity-60' : 'cursor-grab active:cursor-grabbing'
          }`}
        >
          <CmGripLineIcon size={16} orientation="vertical" className="text-[var(--cm-text-subtle)] group-hover/grip:text-[var(--cm-text)] transition-colors" />
          <span className="text-[10.5px] font-semibold tracking-tight text-[var(--cm-text-muted)] whitespace-nowrap hidden xl:inline">
            {meta.shortTitle}
          </span>
        </div>

        {!state.collapsed && (
          <div className={`flex items-center gap-0.5 ${bodyClassName}`}>{children}</div>
        )}

        <div className="flex items-center gap-0.5 pl-1 border-l border-[var(--cm-border)] ml-0.5">
          <button
            type="button"
            onClick={() => onToggleCollapse(meta.id)}
            aria-expanded={!state.collapsed}
            title={state.collapsed ? `Expand ${meta.title}` : `Collapse ${meta.title}`}
            className="w-5 h-5 flex items-center justify-center rounded text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]"
          >
            <span className="cad-chevron-rot inline-flex" data-open={!state.collapsed ? 'true' : 'false'}>
              <CmChevronDownIcon size={11} />
            </span>
          </button>
          <button
            type="button"
            onClick={() => onClose(meta.id)}
            title={`Hide ${meta.title}`}
            className="w-5 h-5 flex items-center justify-center rounded text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]"
          >
            <CmCloseIcon size={11} />
          </button>
        </div>
      </div>
    );
  }

  /* ── Compact vertical toolbar rail (docked left / right) ── */
  if (isToolbarVertical) {
    return (
      <div
        role="toolbar"
        aria-label={meta.title}
        data-dock-item-id={meta.id}
        data-dock-zone={state.dock}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          window.dispatchEvent(
            new CustomEvent('cm-toolbar-context-menu', {
              detail: { x: e.clientX, y: e.clientY, toolbarId: meta.id },
            })
          );
        }}
        className={`flex flex-col items-center gap-1 py-1.5 px-1 border-r border-[var(--cm-border)] bg-[var(--cm-surface-solid)] h-full overflow-y-auto no-scrollbar shrink-0 transition-opacity ${
          isBeingDragged ? 'opacity-40 ring-1 ring-[var(--cm-accent)]' : ''
        } ${className}`}
      >
        <div
          onPointerDown={(e) => {
            if (!locked) onStartDrag(meta.id, e, { dragMode: 'item' });
          }}
          onDoubleClick={() => {
            if (!locked) onToggleFloat?.(meta.id);
          }}
          title={locked ? `${meta.title} (Layout locked)` : `Drag ${meta.title} to dock anywhere or double-click to float`}
          className={`group/grip w-7 h-5 flex items-center justify-center rounded select-none ${
            locked
              ? 'cursor-default opacity-50'
              : 'cursor-grab active:cursor-grabbing hover:bg-[var(--cm-surface-hover)]'
          }`}
        >
          <CmGripLineIcon size={16} orientation="horizontal" className="text-[var(--cm-text-subtle)] group-hover/grip:text-[var(--cm-text)] transition-colors" />
        </div>
        <div className="w-5 h-px bg-[var(--cm-border)]" />

        {!state.collapsed && (
          <div className={`flex flex-col items-center gap-0.5 flex-1 min-h-0 overflow-y-auto no-scrollbar ${bodyClassName}`}>
            {children}
          </div>
        )}

        <div className="w-5 h-px bg-[var(--cm-border)] mt-auto" />
        <div className="flex flex-col items-center gap-0.5">
          <button
            type="button"
            onClick={() => onClose(meta.id)}
            title={`Hide ${meta.title}`}
            className="w-5 h-5 flex items-center justify-center rounded text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]"
          >
            <CmCloseIcon size={11} />
          </button>
        </div>
      </div>
    );
  }

  /* ── Full Panel / Palette, Tabbed Panel Group, or Floating Window ── */
  const handleResizePointerDown = (
    dir: 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw',
    e: React.PointerEvent
  ) => {
    if (!isFloating || !onResizeFloating || locked) return;
    e.preventDefault();
    e.stopPropagation();
    onFocus?.(meta.id, groupIds);
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture?.(e.pointerId);
    const startX = e.clientX;
    const startY = e.clientY;
    const startW = state.width;
    const startH = state.height;
    const startFX = state.floatX;
    const startFY = state.floatY;
    const prevSelect = document.body.style.userSelect;
    document.body.style.userSelect = 'none';

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      let nextW = startW;
      let nextH = startH;
      let nextFX = startFX;
      let nextFY = startFY;

      if (dir.includes('e')) {
        nextW = Math.max(meta.minWidth, Math.min(960, Math.round(startW + dx)));
      }
      if (dir.includes('w')) {
        const maxLeftGrow = Math.max(0, startFX - 8);
        const rawW = Math.min(startW + maxLeftGrow, startW - dx);
        nextW = Math.max(meta.minWidth, Math.min(960, Math.round(rawW)));
        nextFX = Math.max(8, Math.round(startFX + (startW - nextW)));
      }
      if (dir.includes('s')) {
        nextH = Math.max(meta.minHeight, Math.min(860, Math.round(startH + dy)));
      }
      if (dir.includes('n')) {
        const maxTopGrow = Math.max(0, startFY - 8);
        const rawH = Math.min(startH + maxTopGrow, startH - dy);
        nextH = Math.max(meta.minHeight, Math.min(860, Math.round(rawH)));
        nextFY = Math.max(8, Math.round(startFY + (startH - nextH)));
      }
      onResizeFloating(meta.id, nextW, nextH, nextFX, nextFY, groupIds);
    };
    const onUp = () => {
      document.body.style.userSelect = prevSelect;
      el.releasePointerCapture?.(e.pointerId);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const isFloatingToolbar = isFloating && meta.kind === 'toolbar';
  const floatingStyle: React.CSSProperties | undefined = isFloating
    ? {
        ...(isFloatingToolbar ? { position: 'fixed' as const } : {}),
        left: state.floatX,
        top: state.floatY,
        width: state.width,
        maxWidth: isFloatingToolbar ? 'calc(100vw - 12px)' : 'calc(100% - 16px)',
        height: state.collapsed
          ? 'auto'
          : meta.kind === 'toolbar'
            ? 'auto'
            : state.height,
        maxHeight: isFloatingToolbar ? 'calc(100vh - 12px)' : 'calc(100% - 16px)',
        zIndex: isFloatingToolbar ? Math.max(130, state.zIndex) : state.zIndex,
        ...externalStyle,
      }
    : externalStyle;

  const isWholeGroupDragged =
    isBeingDragged && activeDrag?.dragMode !== 'tab';

  return (
    <section
      aria-label={isTabGroup ? `${meta.title} (tabbed group)` : meta.title}
      data-dock-item-id={meta.id}
      data-dock-zone={state.dock}
      data-tab-group-id={tabGroupId || ''}
      style={floatingStyle}
      onMouseDown={() => onFocus?.(meta.id, groupIds)}
      onContextMenu={
        meta.kind === 'toolbar'
          ? (e) => {
              e.preventDefault();
              e.stopPropagation();
              window.dispatchEvent(
                new CustomEvent('cm-toolbar-context-menu', {
                  detail: { x: e.clientX, y: e.clientY, toolbarId: meta.id },
                })
              );
            }
          : undefined
      }
      className={`flex flex-col overflow-hidden bg-[var(--cm-surface-solid)] text-[var(--cm-text)] transition-opacity ${
        isFloating
          ? `${isFloatingToolbar ? 'fixed' : 'absolute'} rounded-xl border border-[var(--cm-border-strong)] shadow-[var(--cm-shadow)]`
          : 'border-b border-[var(--cm-border)] last:border-b-0'
      } ${isWholeGroupDragged && !isFloating ? 'opacity-40 ring-1 ring-[var(--cm-accent)]' : ''} ${
        isTabDropTarget ? 'ring-2 ring-inset ring-[var(--cm-cyan)]' : ''
      } ${className}`}
    >
      {/* Header bar / Draggable Tab Strip (also acts as tab-drop target for grouping!) */}
      <div
        data-tab-drop-target={meta.kind !== 'toolbar' ? meta.id : undefined}
        data-tab-group-id={tabGroupId || ''}
        onPointerDown={(e) => {
          onFocus?.(meta.id, groupIds);
          if (locked) return;
          const target = e.target as HTMLElement;
          if (target.closest('button') || target.closest('[data-panel-tab-id]')) return;
          onStartDrag(
            meta.id,
            e,
            isTabGroup ? { dragMode: 'group', groupItemIds: groupIds } : { dragMode: 'item' }
          );
        }}
        onDoubleClick={(e) => {
          if (locked) return;
          const target = e.target as HTMLElement;
          if (target.closest('button') || target.closest('[data-panel-tab-id]')) return;
          onToggleFloat?.(meta.id, groupIds);
        }}
        title={
          locked
            ? meta.title
            : isTabGroup
              ? 'Drag tabs to reorder or detach · Drag empty bar to move entire group'
              : isFloating
                ? 'Drag to dock or drop onto another panel header to tab · Double-click to re-dock'
                : 'Drag to dock, reorder, or drop onto another panel header to tab · Double-click to float'
        }
        className={`h-9 flex items-center justify-between gap-1 border-b border-[var(--cm-border)] select-none shrink-0 ${
          isTabGroup ? 'pl-1.5 pr-1.5 bg-[var(--cm-surface-muted)]' : 'px-2.5 bg-[var(--cm-surface-muted)]'
        } ${
          isTabDropTarget
            ? 'bg-[var(--cm-surface-hover)]'
            : ''
        } ${locked ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'}`}
      >
        {isTabGroup && tabGroupItems ? (
          <div className="flex items-stretch min-w-0 flex-1 h-full overflow-x-auto no-scrollbar gap-0.5 pt-1">
            <div
              onPointerDown={(e) => {
                if (locked) return;
                e.stopPropagation();
                onFocus?.(meta.id, groupIds);
                onStartDrag(meta.id, e, { dragMode: 'group', groupItemIds: groupIds });
              }}
              title="Drag entire tab group"
              className={`px-1 flex items-center justify-center shrink-0 self-center rounded ${
                locked ? 'opacity-40' : 'hover:bg-[var(--cm-surface-hover)] cursor-grab active:cursor-grabbing'
              }`}
            >
              <CmGripLineIcon size={14} orientation="vertical" className="text-[var(--cm-text-subtle)]" />
            </div>
            {tabGroupItems.map((tab, idx) => {
              const isActive = tab.id === meta.id;
              const isThisTabDragging =
                activeDrag?.dragMode === 'tab' && activeDrag.itemId === tab.id;
              const showInsertBefore =
                tabInsertIndex !== undefined && tabInsertIndex === idx;
              return (
                <React.Fragment key={tab.id}>
                  {showInsertBefore && (
                    <span
                      aria-hidden="true"
                      className="w-[2.5px] my-0.5 rounded-full bg-[var(--cm-cyan)] shadow-[0_0_6px_var(--cm-cyan)] shrink-0"
                    />
                  )}
                  <div
                    role="tab"
                    tabIndex={0}
                    aria-selected={isActive}
                    data-panel-tab-id={tab.id}
                    data-panel-tab-group={tabGroupId || ''}
                    onPointerDown={(e) => {
                      const target = e.target as HTMLElement;
                      if (target.closest('[data-tab-close]')) return;
                      e.stopPropagation();
                      onFocus?.(tab.id, groupIds);
                      if (tabGroupId) onSelectTab?.(tabGroupId, tab.id);
                      if (!locked) {
                        onStartDrag(tab.id, e, {
                          dragMode: 'tab',
                          groupItemIds: groupIds,
                        });
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (tabGroupId) onSelectTab?.(tabGroupId, tab.id);
                      }
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      if (!locked) onDetachTab?.(tab.id);
                    }}
                    title={`${tab.title} — drag to reorder, drop on another panel, drag out to float, or double-click to detach`}
                    className={`group/tab relative flex items-center gap-1 px-2 h-full rounded-t-md text-[11px] whitespace-nowrap shrink-0 transition-all cursor-grab active:cursor-grabbing ${
                      isActive
                        ? 'bg-[var(--cm-surface-solid)] text-[var(--cm-text)] font-semibold border border-b-0 border-[var(--cm-border)] shadow-[inset_0_2px_0_var(--cm-cyan)]'
                        : 'text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] border border-transparent'
                    } ${isThisTabDragging ? 'opacity-40' : ''}`}
                  >
                    <span className="truncate max-w-[100px]">{tab.shortTitle}</span>
                    <button
                      type="button"
                      data-tab-close="1"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        onClose(tab.id);
                      }}
                      title={`Close ${tab.title}`}
                      aria-label={`Close ${tab.title} tab`}
                      className={`w-3.5 h-3.5 rounded flex items-center justify-center transition-opacity text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] ${
                        isActive ? 'opacity-70 hover:opacity-100' : 'opacity-0 group-hover/tab:opacity-80'
                      }`}
                    >
                      <CmCloseIcon size={9} />
                    </button>
                  </div>
                </React.Fragment>
              );
            })}
            {tabInsertIndex !== undefined && tabInsertIndex >= tabGroupItems.length && (
              <span
                aria-hidden="true"
                className="w-[2.5px] my-0.5 rounded-full bg-[var(--cm-cyan)] shadow-[0_0_6px_var(--cm-cyan)] shrink-0"
              />
            )}
          </div>
        ) : (
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded bg-[var(--cm-surface-solid)] border border-[var(--cm-border)] text-[12px] font-semibold tracking-tight text-[var(--cm-text)] truncate">
              {meta.shortTitle}
            </span>
            {isTabDropTarget && (
              <span className="ml-auto px-1.5 py-0.5 rounded text-[9.5px] font-semibold bg-[var(--cm-cyan)]/20 text-[var(--cm-cyan)] whitespace-nowrap">
                + Tab
              </span>
            )}
          </div>
        )}

        <div className="flex items-center gap-0.5 shrink-0">
          {isFloating && onToggleFloat && (
            <button
              type="button"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onToggleFloat(meta.id, groupIds);
              }}
              title={`Re-dock ${isTabGroup ? 'tab group' : meta.title} to ${(state.lastDock || 'right').toUpperCase()}`}
              aria-label={`Re-dock ${meta.title}`}
              className="w-5 h-5 flex items-center justify-center rounded text-[var(--cm-cyan)] hover:bg-[var(--cm-accent-soft)] transition-colors"
            >
              {state.lastDock === 'left' ? (
                <CmDockLeftIcon size={12} />
              ) : state.lastDock === 'top' ? (
                <CmDockTopIcon size={12} />
              ) : state.lastDock === 'bottom' ? (
                <CmDockBottomIcon size={12} />
              ) : (
                <CmDockRightIcon size={12} />
              )}
            </button>
          )}
          {!isFloating && meta.kind !== 'toolbar' && onToggleAutoHide && (
            <button
              type="button"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onToggleAutoHide(meta.id);
              }}
              title={
                state.autoHide
                  ? 'Auto-Hide: ON — Click to pin panel open'
                  : 'Auto-Hide: OFF — Click to turn on Auto-Hide'
              }
              aria-label={state.autoHide ? `Auto-Hide ON — Pin ${meta.title}` : `Auto-Hide OFF — Hide ${meta.title}`}
              aria-pressed={!state.autoHide}
              className={`w-6 h-6 flex items-center justify-center rounded transition-colors ${
                !state.autoHide
                  ? 'text-[var(--cm-cyan)] hover:bg-[var(--cm-accent-soft)]'
                  : 'text-[var(--cm-text-subtle)] hover:text-[var(--cm-cyan)] hover:bg-[var(--cm-surface-hover)]'
              }`}
            >
              {state.autoHide ? <CmPinOffIcon size={13} /> : <CmPinIcon size={13} />}
            </button>
          )}
          {meta.kind !== 'toolbar' && dockMenu(true)}
          {!isAutoHideDrawer && state.dock !== 'right' && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleCollapse(meta.id, groupIds);
              }}
              aria-expanded={!state.collapsed}
              title={state.collapsed ? `Expand ${meta.title}` : `Collapse ${meta.title}`}
              className="w-6 h-6 flex items-center justify-center rounded text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]"
            >
              <span className="cad-chevron-rot inline-flex" data-open={!state.collapsed ? 'true' : 'false'}>
                <CmChevronDownIcon size={12} />
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose(meta.id, groupIds);
            }}
            title={isTabGroup ? 'Collapse tab group' : `Close ${meta.title}`}
            aria-label={isTabGroup ? 'Close tab group' : `Close ${meta.title}`}
            className="w-6 h-6 flex items-center justify-center rounded text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]"
          >
            <CmCloseIcon size={13} />
          </button>
        </div>
      </div>

      {/* Body with smooth expand / collapse transition */}
      <div
        data-open={!state.collapsed ? 'true' : 'false'}
        aria-hidden={state.collapsed}
        className={`cad-collapse-grid ${
          state.collapsed ? 'pointer-events-none' : 'min-h-0 flex-1'
        }`}
      >
        <div
          className={`cad-collapse-inner flex flex-col ${
            state.collapsed ? '' : 'min-h-0 flex-1'
          }`}
        >
          <div className={`min-h-0 flex-1 overflow-auto cad-scroll ${bodyClassName}`}>
            {children}
          </div>
        </div>
      </div>

      {/* Drag-to-resize edges & corners for floating windows and toolbars */}
      {isFloating && !locked && (
        <>
          <div
            onPointerDown={(e) => handleResizePointerDown('e', e)}
            title="Drag to resize width"
            className="absolute top-2 bottom-2 right-0 w-1.5 cursor-ew-resize hover:bg-[var(--cm-accent)]/45 transition-colors touch-none z-20"
          />
          <div
            onPointerDown={(e) => handleResizePointerDown('w', e)}
            title="Drag to resize width"
            className="absolute top-2 bottom-2 left-0 w-1.5 cursor-ew-resize hover:bg-[var(--cm-accent)]/45 transition-colors touch-none z-20"
          />
          {!state.collapsed && meta.kind !== 'toolbar' && (
            <>
              <div
                onPointerDown={(e) => handleResizePointerDown('n', e)}
                title="Drag to resize height"
                className="absolute left-2 right-2 top-0 h-1.5 cursor-ns-resize hover:bg-[var(--cm-accent)]/45 transition-colors touch-none z-20"
              />
              <div
                onPointerDown={(e) => handleResizePointerDown('s', e)}
                title="Drag to resize height"
                className="absolute left-2 right-2 bottom-0 h-1.5 cursor-ns-resize hover:bg-[var(--cm-accent)]/45 transition-colors touch-none z-20"
              />
              <div
                onPointerDown={(e) => handleResizePointerDown('nw', e)}
                title="Drag to resize corner"
                className="absolute left-0 top-0 w-3 h-3 cursor-nwse-resize touch-none z-30"
              />
              <div
                onPointerDown={(e) => handleResizePointerDown('ne', e)}
                title="Drag to resize corner"
                className="absolute right-0 top-0 w-3 h-3 cursor-nesw-resize touch-none z-30"
              />
              <div
                onPointerDown={(e) => handleResizePointerDown('sw', e)}
                title="Drag to resize corner"
                className="absolute left-0 bottom-0 w-3 h-3 cursor-nesw-resize touch-none z-30"
              />
              <div
                onPointerDown={(e) => handleResizePointerDown('se', e)}
                title="Drag to resize window"
                className="absolute right-0 bottom-0 w-4 h-4 cursor-nwse-resize flex items-end justify-end p-0.5 touch-none z-30"
              >
                <svg width="8" height="8" viewBox="0 0 8 8" className="text-[var(--cm-text-subtle)]">
                  <path d="M7 2L2 7M7 5L5 7" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                </svg>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
};
