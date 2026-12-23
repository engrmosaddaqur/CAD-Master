import React, { useEffect, useRef, useState } from 'react';
import {
  CmChevronDownIcon,
  CmChevronUpIcon,
  CmCloseIcon,
  CmDockBottomIcon,
  CmDockLeftIcon,
  CmDockRightIcon,
  CmDockTopIcon,
  CmFloatWindowIcon,
  CmGripDotsIcon,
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
}

interface StudioDockSurfaceProps {
  meta: StudioDockItemMeta;
  state: StudioDockItemState;
  locked: boolean;
  isToolbarHorizontal?: boolean;
  isToolbarVertical?: boolean;
  onStartDrag: (itemId: StudioDockItemId, e: React.PointerEvent) => void;
  onDockChange: (itemId: StudioDockItemId, dock: StudioDockZone) => void;
  onToggleCollapse: (itemId: StudioDockItemId) => void;
  onClose: (itemId: StudioDockItemId) => void;
  onFocus?: (itemId: StudioDockItemId) => void;
  onResizeFloating?: (
    itemId: StudioDockItemId,
    width: number,
    height: number,
    floatX?: number,
    floatY?: number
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
  onStartDrag,
  onDockChange,
  onToggleCollapse,
  onClose,
  onFocus,
  onResizeFloating,
  style: externalStyle,
  className = '',
  bodyClassName = '',
  children,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const isFloating = state.dock === 'float';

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
        title={`Dock or float ${meta.title}`}
        aria-label={`Dock options for ${meta.title}`}
        className="w-5 h-5 flex items-center justify-center rounded text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors"
      >
        <CmFloatWindowIcon size={12} />
      </button>
      {menuOpen && (
        <div
          className={`cad-anim-menu absolute ${alignRight ? 'right-0' : 'left-0'} top-full mt-1 w-36 rounded-lg border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] shadow-lg p-1 z-[120]`}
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
                  onDockChange(meta.id, opt.zone);
                }}
                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-[11px] transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-accent)] font-semibold'
                    : 'text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
                }`}
              >
                <Icon size={12} />
                <span>{opt.label}</span>
              </button>
            );
          })}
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
        className={`flex items-center gap-1 px-1.5 h-9 rounded-lg border border-[var(--cm-border)] bg-[var(--cm-surface-solid)] shrink-0 ${className}`}
      >
        <div
          onPointerDown={(e) => {
            if (!locked) onStartDrag(meta.id, e);
          }}
          title={locked ? `${meta.title} (Layout locked)` : `Drag ${meta.title} to dock or float`}
          className={`flex items-center gap-1 pr-1.5 border-r border-[var(--cm-border)] h-6 select-none ${
            locked ? 'cursor-default opacity-60' : 'cursor-grab active:cursor-grabbing'
          }`}
        >
          <CmGripDotsIcon size={12} className="text-[var(--cm-text-subtle)]" />
          <span className="text-[10.5px] font-semibold tracking-tight text-[var(--cm-text-muted)] whitespace-nowrap hidden xl:inline">
            {meta.shortTitle}
          </span>
        </div>

        {!state.collapsed && (
          <div className={`flex items-center gap-0.5 ${bodyClassName}`}>{children}</div>
        )}

        <div className="flex items-center gap-0.5 pl-1 border-l border-[var(--cm-border)] ml-0.5">
          {dockMenu(true)}
          <button
            type="button"
            onClick={() => onToggleCollapse(meta.id)}
            title={state.collapsed ? `Expand ${meta.title}` : `Collapse ${meta.title}`}
            className="w-5 h-5 flex items-center justify-center rounded text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]"
          >
            {state.collapsed ? <CmChevronDownIcon size={11} /> : <CmChevronUpIcon size={11} />}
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
        className={`flex flex-col items-center gap-1 py-1.5 px-1 border-r border-[var(--cm-border)] bg-[var(--cm-surface-solid)] h-full overflow-y-auto no-scrollbar shrink-0 ${className}`}
      >
        <div
          onPointerDown={(e) => {
            if (!locked) onStartDrag(meta.id, e);
          }}
          title={locked ? `${meta.title} (Layout locked)` : `Drag ${meta.title} to dock or float`}
          className={`w-7 h-5 flex items-center justify-center rounded select-none ${
            locked
              ? 'cursor-default opacity-50'
              : 'cursor-grab active:cursor-grabbing hover:bg-[var(--cm-surface-hover)]'
          }`}
        >
          <CmGripDotsIcon size={12} className="text-[var(--cm-text-subtle)] rotate-90" />
        </div>
        <div className="w-5 h-px bg-[var(--cm-border)]" />

        {!state.collapsed && (
          <div className={`flex flex-col items-center gap-0.5 flex-1 min-h-0 overflow-y-auto no-scrollbar ${bodyClassName}`}>
            {children}
          </div>
        )}

        <div className="w-5 h-px bg-[var(--cm-border)] mt-auto" />
        <div className="flex flex-col items-center gap-0.5">
          {dockMenu(state.dock === 'right')}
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

  /* ── Full Panel / Palette or Floating Window ── */
  const handleResizePointerDown = (
    dir: 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw',
    e: React.PointerEvent
  ) => {
    if (!isFloating || !onResizeFloating || locked) return;
    e.preventDefault();
    e.stopPropagation();
    onFocus?.(meta.id);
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
        const rawW = startW - dx;
        nextW = Math.max(meta.minWidth, Math.min(960, Math.round(rawW)));
        nextFX = Math.round(startFX + (startW - nextW));
      }
      if (dir.includes('s')) {
        nextH = Math.max(meta.minHeight, Math.min(860, Math.round(startH + dy)));
      }
      if (dir.includes('n')) {
        const rawH = startH - dy;
        nextH = Math.max(meta.minHeight, Math.min(860, Math.round(rawH)));
        nextFY = Math.round(startFY + (startH - nextH));
      }
      onResizeFloating(meta.id, nextW, nextH, nextFX, nextFY);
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

  const floatingStyle: React.CSSProperties | undefined = isFloating
    ? {
        left: state.floatX,
        top: state.floatY,
        width: state.width,
        maxWidth: 'calc(100% - 16px)',
        height: state.collapsed
          ? 'auto'
          : meta.kind === 'toolbar'
            ? 'auto'
            : state.height,
        maxHeight: 'calc(100% - 16px)',
        zIndex: state.zIndex,
        ...externalStyle,
      }
    : externalStyle;

  return (
    <section
      aria-label={meta.title}
      style={floatingStyle}
      onMouseDown={() => onFocus?.(meta.id)}
      className={`flex flex-col overflow-hidden bg-[var(--cm-surface-solid)] text-[var(--cm-text)] ${
        isFloating
          ? 'absolute rounded-xl border border-[var(--cm-border-strong)] shadow-[var(--cm-shadow)]'
          : 'border-b border-[var(--cm-border)] last:border-b-0'
      } ${className}`}
    >
      {/* Header bar with drag handle */}
      <div
        onPointerDown={(e) => {
          if (locked) return;
          const target = e.target as HTMLElement;
          if (target.closest('button')) return;
          onStartDrag(meta.id, e);
        }}
        className={`h-8 px-2 flex items-center justify-between gap-1.5 border-b border-[var(--cm-border)] bg-[var(--cm-surface-muted)]/75 select-none shrink-0 ${
          locked ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <CmGripDotsIcon size={12} className="text-[var(--cm-text-subtle)] shrink-0" />
          <span className="text-[11.5px] font-semibold tracking-tight text-[var(--cm-text)] truncate">
            {meta.title}
          </span>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          {dockMenu(true)}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse(meta.id);
            }}
            title={state.collapsed ? `Expand ${meta.title}` : `Collapse ${meta.title}`}
            className="w-5 h-5 flex items-center justify-center rounded text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]"
          >
            {state.collapsed ? <CmChevronDownIcon size={12} /> : <CmChevronUpIcon size={12} />}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose(meta.id);
            }}
            title={`Hide ${meta.title}`}
            aria-label={`Hide ${meta.title}`}
            className="w-5 h-5 flex items-center justify-center rounded text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]"
          >
            <CmCloseIcon size={11} />
          </button>
        </div>
      </div>

      {/* Body */}
      {!state.collapsed && (
        <div className={`min-h-0 flex-1 overflow-auto cad-scroll ${bodyClassName}`}>
          {children}
        </div>
      )}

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
