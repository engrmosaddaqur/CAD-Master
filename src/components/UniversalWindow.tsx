import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ChevronDown,
  GripHorizontal,
  Maximize2,
  Minimize2,
  Minus,
  Pin,
  PinOff,
  X,
} from 'lucide-react';

export interface WindowRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const MAX_WIDTH_MAP: Array<[string, number]> = [
  ['max-w-7xl', 1240],
  ['max-w-6xl', 1120],
  ['max-w-5xl', 1020],
  ['max-w-4xl', 896],
  ['max-w-3xl', 768],
  ['max-w-2xl', 672],
  ['max-w-xl', 576],
  ['max-w-lg', 512],
  ['max-w-md', 448],
  ['max-w-sm', 384],
  ['max-w-xs', 320],
];

export function resolveInitialWindowWidth(widthClass?: string, fallback = 560): number {
  if (!widthClass) return fallback;
  const pxMatch = widthClass.match(/max-w-\[(\d+)px\]|w-\[(\d+)px\]/);
  if (pxMatch) {
    const parsed = Number(pxMatch[1] || pxMatch[2]);
    if (Number.isFinite(parsed) && parsed >= 240) return parsed;
  }
  const vwMatch = widthClass.match(/max-w-\[(\d+)vw\]/);
  if (vwMatch && typeof window !== 'undefined') {
    const pct = Number(vwMatch[1]);
    if (Number.isFinite(pct) && pct > 10) return Math.round((window.innerWidth * pct) / 100);
  }
  for (const [token, px] of MAX_WIDTH_MAP) {
    if (widthClass.includes(token)) return px;
  }
  return fallback;
}

export function clampWindowRect(
  rect: WindowRect,
  viewport: { width: number; height: number },
  minWidth = 280,
  minHeight = 140
): WindowRect {
  const maxW = Math.max(240, viewport.width - 16);
  const maxH = Math.max(120, viewport.height - 16);
  const width = Math.max(Math.min(minWidth, maxW), Math.min(rect.width, maxW));
  const height = Math.max(Math.min(minHeight, maxH), Math.min(rect.height, maxH));
  const minVisibleX = Math.min(96, width * 0.4);
  const x = Math.max(minVisibleX - width, Math.min(rect.x, viewport.width - minVisibleX));
  const y = Math.max(4, Math.min(rect.y, Math.max(4, viewport.height - 40)));
  return { x, y, width, height };
}

// Track stacked UniversalWindow ids so Escape closes only the topmost window.
const openWindowStack: string[] = [];

export interface UniversalWindowProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  headerExtra?: React.ReactNode;
  footer?: React.ReactNode;
  width?: string;
  initialWidth?: number;
  initialHeight?: number | 'auto';
  minWidth?: number;
  minHeight?: number;
  zIndexClass?: string;
  resizable?: boolean;
  maximizable?: boolean;
  collapsible?: boolean;
  pinnable?: boolean;
  defaultFloating?: boolean;
  closeOnBackdrop?: boolean;
  bodyClassName?: string;
  onKeyDown?: (e: React.KeyboardEvent<HTMLDivElement>) => void;
  onClose: () => void;
  children: React.ReactNode;
}

export const UniversalWindow: React.FC<UniversalWindowProps> = ({
  title,
  subtitle,
  icon,
  headerExtra,
  footer,
  width,
  initialWidth,
  initialHeight = 'auto',
  minWidth = 300,
  minHeight = 140,
  zIndexClass = 'z-[110]',
  resizable = true,
  maximizable = true,
  collapsible = true,
  pinnable = true,
  defaultFloating = false,
  closeOnBackdrop = true,
  bodyClassName = 'p-3.5 text-xs',
  onKeyDown,
  onClose,
  children,
}) => {
  const winId = useId();
  const frameRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const getViewport = () =>
    typeof window !== 'undefined'
      ? { width: window.innerWidth, height: window.innerHeight }
      : { width: 1280, height: 800 };

  const targetW = initialWidth ?? resolveInitialWindowWidth(width, 560);
  const [size, setSize] = useState<{ width: number; height: number | null }>(() => {
    const vp = getViewport();
    const w = Math.min(targetW, Math.max(260, vp.width - 24));
    const h =
      typeof initialHeight === 'number'
        ? Math.min(initialHeight, Math.max(160, vp.height - 28))
        : null;
    return { width: w, height: h };
  });
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [maximized, setMaximized] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [floating, setFloating] = useState(defaultFloating);
  const [zBoost, setZBoost] = useState(0);

  const dragRef = useRef<{
    mode: 'move' | 'se' | 'e' | 's';
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    originW: number;
    originH: number;
  } | null>(null);

  const bringToFront = useCallback(() => {
    const idx = openWindowStack.indexOf(winId);
    if (idx !== -1) openWindowStack.splice(idx, 1);
    openWindowStack.push(winId);
    setZBoost(openWindowStack.length);
  }, [winId]);

  useEffect(() => {
    openWindowStack.push(winId);
    setZBoost(openWindowStack.length);
    return () => {
      const idx = openWindowStack.indexOf(winId);
      if (idx !== -1) openWindowStack.splice(idx, 1);
    };
  }, [winId]);

  // Center on initial layout using actual rendered height.
  useLayoutEffect(() => {
    if (pos !== null) return;
    const vp = getViewport();
    const el = frameRef.current;
    const measuredW = el ? el.offsetWidth : size.width;
    const measuredH = el ? el.offsetHeight : Math.min(540, vp.height * 0.78);
    const x = Math.max(8, Math.round((vp.width - measuredW) / 2));
    const y = Math.max(12, Math.round((vp.height - measuredH) / 2));
    setPos({ x, y });
  }, [pos, size.width]);

  // Re-clamp on viewport resize.
  useEffect(() => {
    const handleResize = () => {
      const vp = getViewport();
      setPos((prev) => {
        if (!prev) return prev;
        const el = frameRef.current;
        const h = size.height ?? el?.offsetHeight ?? 320;
        const clamped = clampWindowRect({ x: prev.x, y: prev.y, width: size.width, height: h }, vp, minWidth, minHeight);
        if (clamped.width !== size.width || (size.height !== null && clamped.height !== size.height)) {
          setSize({ width: clamped.width, height: size.height !== null ? clamped.height : null });
        }
        return { x: clamped.x, y: clamped.y };
      });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [minHeight, minWidth, size.height, size.width]);

  // Close topmost UniversalWindow on Escape.
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (openWindowStack[openWindowStack.length - 1] !== winId) return;
      e.preventDefault();
      e.stopPropagation();
      onCloseRef.current();
    };
    window.addEventListener('keydown', handleEsc, true);
    return () => window.removeEventListener('keydown', handleEsc, true);
  }, [winId]);

  const startPointerOp = (
    mode: 'move' | 'se' | 'e' | 's',
    e: React.PointerEvent<HTMLElement>
  ) => {
    if (e.button !== 0 || maximized) return;
    const target = e.target as HTMLElement;
    if (mode === 'move' && target.closest('button, input, select, textarea, a, [data-no-drag="true"]')) {
      return;
    }
    const el = frameRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    e.preventDefault();
    bringToFront();
    dragRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      originX: pos?.x ?? rect.left,
      originY: pos?.y ?? rect.top,
      originW: rect.width,
      originH: rect.height,
    };

    const handleMove = (ev: PointerEvent) => {
      const op = dragRef.current;
      if (!op) return;
      const vp = getViewport();
      const dx = ev.clientX - op.startX;
      const dy = ev.clientY - op.startY;
      if (op.mode === 'move') {
        const clamped = clampWindowRect(
          { x: op.originX + dx, y: op.originY + dy, width: op.originW, height: op.originH },
          vp,
          minWidth,
          minHeight
        );
        setPos({ x: clamped.x, y: clamped.y });
      } else {
        const maxW = Math.max(minWidth, vp.width - op.originX - 8);
        const maxH = Math.max(minHeight, vp.height - op.originY - 8);
        const nextW =
          op.mode === 'se' || op.mode === 'e'
            ? Math.max(minWidth, Math.min(maxW, op.originW + dx))
            : op.originW;
        const nextH =
          op.mode === 'se' || op.mode === 's'
            ? Math.max(minHeight, Math.min(maxH, op.originH + dy))
            : op.originH;
        setSize({
          width: Math.round(nextW),
          height: op.mode === 'e' && size.height === null ? null : Math.round(nextH),
        });
      }
    };

    const handleUp = () => {
      dragRef.current = null;
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
  };

  const vp = getViewport();
  const frameStyle: React.CSSProperties = maximized
    ? {
        position: 'fixed',
        left: 8,
        top: 8,
        width: Math.max(300, vp.width - 16),
        height: collapsed ? 'auto' : Math.max(180, vp.height - 16),
        zIndex: 110 + zBoost,
      }
    : pos
      ? {
          position: 'fixed',
          left: pos.x,
          top: pos.y,
          width: size.width,
          height: collapsed ? 'auto' : size.height !== null ? size.height : undefined,
          maxHeight: collapsed ? undefined : '90vh',
          zIndex: 110 + zBoost,
        }
      : {
          position: 'fixed',
          left: '50%',
          top: '50%',
          transform: 'translate(-50%, -50%)',
          width: size.width,
          maxHeight: '90vh',
          visibility: 'hidden',
          zIndex: 110 + zBoost,
        };

  const content = (
    <>
      {!floating && (
        <div
          className={`fixed inset-0 ${zIndexClass} bg-black/58 backdrop-blur-[1px] cad-anim-backdrop`}
          style={{ zIndex: 109 + zBoost }}
          onMouseDown={(e) => {
            if (closeOnBackdrop && e.target === e.currentTarget) onClose();
          }}
        />
      )}
      <div
        ref={frameRef}
        role="dialog"
        aria-modal={!floating}
        aria-label={title}
        style={frameStyle}
        onMouseDown={(e) => {
          e.stopPropagation();
          bringToFront();
        }}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          onKeyDown?.(e);
        }}
        className={`flex flex-col rounded-md border bg-[#181c23] text-[#e2e8f0] shadow-[0_22px_58px_rgba(0,0,0,0.68)] overflow-hidden select-none ${
          pos !== null || maximized ? 'cad-anim-window ' : ''
        }${floating ? 'border-[#38bdf8]/75 ring-1 ring-[#38bdf8]/25' : 'border-[#3b4456]'}`}
      >
        {/* Universal Draggable Title Bar */}
        <div
          onPointerDown={(e) => startPointerOp('move', e)}
          onDoubleClick={() => {
            if (maximizable) setMaximized((v) => !v);
          }}
          title="Drag to move · Double-click to maximize/restore"
          className={`flex items-center justify-between gap-2 px-3 py-2 bg-[#12161c] border-b border-[#2b3342] shrink-0 ${
            maximized ? 'cursor-default' : 'cursor-move'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <GripHorizontal size={13} className="text-[#475569] shrink-0" />
            {icon && <span className="shrink-0 flex items-center">{icon}</span>}
            <div className="min-w-0">
              <h3 className="text-xs font-semibold tracking-wide text-white truncate leading-tight">
                {title}
              </h3>
              {subtitle && !collapsed && (
                <p className="text-[10.5px] text-[#94a3b8] truncate leading-tight mt-0.5">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0" data-no-drag="true">
            {headerExtra && <div className="mr-1 flex items-center">{headerExtra}</div>}
            {pinnable && (
              <button
                type="button"
                onClick={() => setFloating((v) => !v)}
                aria-label={floating ? 'Lock modal backdrop' : 'Float window over canvas'}
                aria-pressed={floating}
                title={
                  floating
                    ? 'Floating (canvas interactive behind window) — click for modal mode'
                    : 'Float window so you can inspect or pan the drawing behind it'
                }
                className={`p-1 rounded transition-colors ${
                  floating
                    ? 'bg-[#38bdf8]/20 text-[#38bdf8]'
                    : 'text-[#94a3b8] hover:text-white hover:bg-[#252d3b]'
                }`}
              >
                {floating ? <Pin size={12} /> : <PinOff size={12} />}
              </button>
            )}
            {collapsible && (
              <button
                type="button"
                onClick={() => setCollapsed((v) => !v)}
                aria-label={collapsed ? 'Expand window' : 'Roll up window'}
                title={collapsed ? 'Expand window body' : 'Roll up to title bar'}
                className="p-1 rounded text-[#94a3b8] hover:text-white hover:bg-[#252d3b] transition-colors"
              >
                {collapsed ? <ChevronDown size={13} /> : <Minus size={13} />}
              </button>
            )}
            {maximizable && (
              <button
                type="button"
                onClick={() => {
                  setCollapsed(false);
                  setMaximized((v) => !v);
                }}
                aria-label={maximized ? 'Restore window size' : 'Maximize window'}
                title={maximized ? 'Restore window' : 'Maximize window'}
                className="p-1 rounded text-[#94a3b8] hover:text-white hover:bg-[#252d3b] transition-colors"
              >
                {maximized ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={`Close ${title}`}
              title="Close (Esc)"
              className="p-1 rounded text-[#94a3b8] hover:text-white hover:bg-[#dc2626] transition-colors"
            >
              <X size={13} />
            </button>
          </div>
        </div>

        {/* Scrollable Content Body */}
        {!collapsed && (
          <div className={`flex-1 min-h-0 overflow-y-auto cad-scroll select-text ${bodyClassName}`}>
            {children}
          </div>
        )}

        {/* Optional Fixed Footer */}
        {!collapsed && footer && (
          <div className="px-3.5 py-2 bg-[#12161c] border-t border-[#2b3342] shrink-0">
            {footer}
          </div>
        )}

        {/* Resize Handles */}
        {resizable && !maximized && !collapsed && (
          <>
            <div
              onPointerDown={(e) => startPointerOp('e', e)}
              aria-hidden="true"
              className="absolute top-8 bottom-3 right-0 w-1.5 cursor-ew-resize hover:bg-[#38bdf8]/35 transition-colors"
            />
            <div
              onPointerDown={(e) => startPointerOp('s', e)}
              aria-hidden="true"
              className="absolute left-3 right-3 bottom-0 h-1.5 cursor-ns-resize hover:bg-[#38bdf8]/35 transition-colors"
            />
            <div
              onPointerDown={(e) => startPointerOp('se', e)}
              aria-hidden="true"
              title="Drag to resize"
              className="absolute right-0 bottom-0 w-3.5 h-3.5 cursor-nwse-resize flex items-end justify-end p-[2px] group"
            >
              <svg width="9" height="9" viewBox="0 0 9 9" className="text-[#4b566b] group-hover:text-[#38bdf8]">
                <line x1="2" y1="8" x2="8" y2="2" stroke="currentColor" strokeWidth="1.2" />
                <line x1="5" y1="8" x2="8" y2="5" stroke="currentColor" strokeWidth="1.2" />
              </svg>
            </div>
          </>
        )}
      </div>
    </>
  );

  if (typeof document !== 'undefined') {
    return createPortal(content, document.body);
  }
  return content;
};

export interface PortalDropdownProps {
  open: boolean;
  anchorEl: HTMLElement | null;
  onClose: () => void;
  placement?: 'bottom-start' | 'bottom-end' | 'top-start' | 'top-end';
  minWidth?: number;
  maxHeight?: number;
  className?: string;
  children: React.ReactNode;
}

export const PortalDropdown: React.FC<PortalDropdownProps> = ({
  open,
  anchorEl,
  onClose,
  placement = 'bottom-start',
  minWidth = 176,
  maxHeight = 360,
  className = '',
  children,
}) => {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [coords, setCoords] = useState<{ left: number; top: number; ready: boolean }>({
    left: 0,
    top: 0,
    ready: false,
  });

  const reposition = useCallback(() => {
    if (!anchorEl) return;
    const rect = anchorEl.getBoundingClientRect();
    const menuEl = menuRef.current;
    const mw = menuEl ? Math.max(menuEl.offsetWidth, minWidth) : minWidth;
    const mh = menuEl ? menuEl.offsetHeight : 200;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = 6;

    const wantTop = placement.startsWith('top');
    const wantEnd = placement.endsWith('end');

    let left = wantEnd ? rect.right - mw : rect.left;
    if (left + mw > vw - pad) left = vw - mw - pad;
    if (left < pad) left = pad;

    let top = wantTop ? rect.top - mh - 3 : rect.bottom + 3;
    if (!wantTop && top + mh > vh - pad && rect.top - mh - 3 >= pad) {
      top = rect.top - mh - 3;
    } else if (wantTop && top < pad && rect.bottom + mh + 3 <= vh - pad) {
      top = rect.bottom + 3;
    }
    top = Math.max(pad, Math.min(top, Math.max(pad, vh - mh - pad)));

    setCoords({ left: Math.round(left), top: Math.round(top), ready: true });
  }, [anchorEl, minWidth, placement]);

  useLayoutEffect(() => {
    if (!open) {
      setCoords((prev) => (prev.ready ? { ...prev, ready: false } : prev));
      return;
    }
    reposition();
    const raf = requestAnimationFrame(reposition);
    return () => cancelAnimationFrame(raf);
  }, [open, reposition]);

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (menuRef.current?.contains(target)) return;
      if (anchorEl?.contains(target)) return;
      onClose();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    const onResize = () => onClose();
    window.addEventListener('mousedown', onMouseDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('mousedown', onMouseDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('resize', onResize);
    };
  }, [open, anchorEl, onClose]);

  if (!open || !anchorEl) return null;

  const node = (
    <div
      ref={menuRef}
      role="menu"
      data-portal-dropdown="true"
      onMouseDown={(e) => e.stopPropagation()}
      style={{
        position: 'fixed',
        left: coords.left,
        top: coords.top,
        minWidth,
        maxHeight,
        visibility: coords.ready ? 'visible' : 'hidden',
      }}
      className={`z-[180] bg-[#1a1f28] border border-[#3e485b] rounded-md shadow-[0_14px_38px_rgba(0,0,0,0.62)] py-1 overflow-y-auto cad-scroll text-[#e2e8f0] text-[11px] select-none ${
        coords.ready ? (placement.startsWith('top') ? 'cad-anim-menu-up' : 'cad-anim-menu') : ''
      } ${className}`}
    >
      {children}
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(node, document.body);
  }
  return node;
};

export const DropdownItem: React.FC<{
  label: string;
  hint?: string;
  icon?: React.ReactNode;
  swatch?: string;
  checked?: boolean;
  active?: boolean;
  disabled?: boolean;
  danger?: boolean;
  onClick: () => void;
}> = ({ label, hint, icon, swatch, checked, active, disabled, danger, onClick }) => (
  <button
    type="button"
    role="menuitem"
    disabled={disabled}
    onMouseDown={(e) => e.preventDefault()}
    onClick={(e) => {
      e.stopPropagation();
      onClick();
    }}
    className={`w-full px-2.5 py-1 flex items-center justify-between gap-3 text-left transition-colors disabled:opacity-40 disabled:pointer-events-none ${
      active
        ? 'bg-[#38bdf8]/20 text-white font-medium'
        : danger
          ? 'text-[#fca5a5] hover:bg-[#dc2626]/25 hover:text-white'
          : 'text-[#dce3ed] hover:bg-[#2a3342] hover:text-white'
    }`}
  >
    <span className="flex items-center gap-2 min-w-0">
      {checked !== undefined ? (
        <span className="w-3.5 h-3.5 flex items-center justify-center shrink-0">
          {checked && <Check size={12} className="text-[#38bdf8] stroke-[2.5]" />}
        </span>
      ) : null}
      {swatch && (
        <span
          className="w-2.5 h-2.5 rounded-[2px] border border-white/25 shrink-0"
          style={{ backgroundColor: swatch }}
        />
      )}
      {icon && <span className="w-3.5 h-3.5 flex items-center justify-center shrink-0">{icon}</span>}
      <span className="truncate">{label}</span>
    </span>
    {hint && (
      <span className="text-[9.5px] font-mono-cad text-[#7e8ca0] shrink-0">{hint}</span>
    )}
  </button>
);

export const DropdownSection: React.FC<{ label: string }> = ({ label }) => (
  <div className="px-2.5 pt-1.5 pb-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-[#64748b]">
    {label}
  </div>
);

export const DropdownDivider: React.FC = () => (
  <div className="my-1 border-t border-[#2c3444]" />
);
