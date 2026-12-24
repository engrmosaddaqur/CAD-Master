import React, { useEffect, useRef, useState } from 'react';
import type { ViewerPanelDock, ViewerPanelState } from './viewerLayout';
import {
  ViewerCloseIcon,
  ViewerDockLeftIcon,
  ViewerDockRightIcon,
  ViewerFloatIcon,
  ViewerMoreDotsIcon,
  ViewerPinIcon,
  ViewerPinOffIcon,
} from './ViewerIcons';

interface ViewerDockPanelProps {
  panel: ViewerPanelState;
  icon: React.ReactNode;
  badgeText?: string;
  onDockChange: (dock: ViewerPanelDock) => void;
  onToggleAutoHide?: () => void;
  onClose: () => void;
  onMoveFloat: (x: number, y: number) => void;
  onFocus: () => void;
  children: React.ReactNode;
}

/**
 * Reusable dockable / floatable / auto-hide panel frame matching the sleek
 * right-side vertical icon strip header chrome ([Title] [Pin] [⋯] [×]).
 */
export const ViewerDockPanel: React.FC<ViewerDockPanelProps> = ({
  panel,
  icon,
  badgeText,
  onDockChange,
  onToggleAutoHide,
  onClose,
  onMoveFloat,
  onFocus,
  children,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const isFloat = panel.dock === 'float';
  const isPinned = !panel.autoHide;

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

  const handleHeaderPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isFloat) return;
    if ((e.target as HTMLElement).closest('button')) return;
    onFocus();
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: panel.floatX,
      originY: panel.floatY,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleHeaderPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const maxW = typeof window !== 'undefined' ? window.innerWidth - 120 : 1200;
    const maxH = typeof window !== 'undefined' ? window.innerHeight - 100 : 800;
    const nextX = Math.max(8, Math.min(maxW, dragRef.current.originX + dx));
    const nextY = Math.max(40, Math.min(maxH, dragRef.current.originY + dy));
    onMoveFloat(nextX, nextY);
  };

  const handleHeaderPointerUp = () => {
    dragRef.current = null;
  };

  return (
    <section
      aria-label={`${panel.title} panel`}
      onMouseDown={onFocus}
      style={
        isFloat
          ? {
              left: `${panel.floatX}px`,
              top: `${panel.floatY}px`,
              width: `${panel.floatWidth}px`,
              height: `${panel.floatHeight}px`,
              zIndex: panel.zIndex,
            }
          : undefined
      }
      className={
        isFloat
          ? 'fixed flex flex-col bg-[#0f1622] border border-slate-700 rounded-lg shadow-2xl overflow-hidden'
          : 'flex flex-col flex-1 min-h-0 bg-[#0f1622] border-b border-slate-800 last:border-b-0 overflow-hidden'
      }
    >
      <div
        onPointerDown={handleHeaderPointerDown}
        onPointerMove={handleHeaderPointerMove}
        onPointerUp={handleHeaderPointerUp}
        onPointerCancel={handleHeaderPointerUp}
        className={`h-9 px-2.5 flex items-center justify-between gap-2 bg-[#131c2b] border-b border-slate-800 shrink-0 ${
          isFloat ? 'cursor-move' : ''
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-[#0f1622] border border-slate-700/70 text-[12px] font-semibold text-slate-100 truncate">
            <span className="text-sky-400 shrink-0">{icon}</span>
            <span className="truncate">{panel.title}</span>
            {badgeText && (
              <span className="text-[10.5px] font-mono tabular-nums text-slate-400 shrink-0">
                {badgeText}
              </span>
            )}
          </span>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          {!isFloat && onToggleAutoHide && (
            <button
              type="button"
              title={
                isPinned
                  ? 'Auto-Hide: OFF — Click to turn on Auto-Hide'
                  : 'Auto-Hide: ON — Click to pin panel open'
              }
              aria-label={isPinned ? `Auto-Hide OFF — Enable for ${panel.title}` : `Auto-Hide ON — Pin ${panel.title} open`}
              aria-pressed={isPinned}
              onClick={onToggleAutoHide}
              className={`w-6 h-6 rounded flex items-center justify-center transition-colors ${
                isPinned
                  ? 'text-sky-400 hover:bg-sky-500/15'
                  : 'text-slate-400 hover:text-sky-300 hover:bg-slate-800'
              }`}
            >
              {isPinned ? <ViewerPinIcon size={13} /> : <ViewerPinOffIcon size={13} />}
            </button>
          )}

          <div ref={menuRef} className="relative">
            <button
              type="button"
              title={`More options for ${panel.title}`}
              aria-label={`More options for ${panel.title}`}
              onClick={() => setMenuOpen((v) => !v)}
              className="w-6 h-6 rounded flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <ViewerMoreDotsIcon size={14} />
            </button>
            {menuOpen && (
              <div className="cad-anim-menu absolute right-0 top-full mt-1 w-40 rounded-lg bg-[#131c2b] border border-slate-700 shadow-2xl p-1 z-50 text-[11.5px]">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onDockChange('left');
                  }}
                  className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-left transition-colors ${
                    panel.dock === 'left'
                      ? 'bg-sky-500/20 text-sky-300 font-medium'
                      : 'text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <ViewerDockLeftIcon size={12} />
                  <span>Dock Left</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onDockChange('right');
                  }}
                  className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-left transition-colors ${
                    panel.dock === 'right'
                      ? 'bg-sky-500/20 text-sky-300 font-medium'
                      : 'text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <ViewerDockRightIcon size={12} />
                  <span>Dock Right</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onDockChange('float');
                  }}
                  className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-left transition-colors ${
                    isFloat
                      ? 'bg-sky-500/20 text-sky-300 font-medium'
                      : 'text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <ViewerFloatIcon size={12} />
                  <span>Float Panel</span>
                </button>
                {!isFloat && onToggleAutoHide && (
                  <>
                    <div className="my-1 border-t border-slate-800" />
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onToggleAutoHide();
                      }}
                      className="w-full flex items-center gap-2 px-2 py-1.5 rounded text-left text-slate-200 hover:bg-slate-800 transition-colors"
                    >
                      {isPinned ? <ViewerPinIcon size={12} /> : <ViewerPinOffIcon size={12} />}
                      <span>{isPinned ? 'Auto-Hide: OFF (Enable)' : 'Auto-Hide: ON (Pin Open)'}</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            title={`Close ${panel.title}`}
            aria-label={`Close ${panel.title}`}
            onClick={onClose}
            className="w-6 h-6 rounded flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <ViewerCloseIcon size={13} />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">{children}</div>
    </section>
  );
};

