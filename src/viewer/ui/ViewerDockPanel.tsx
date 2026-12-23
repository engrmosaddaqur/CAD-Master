import React, { useRef } from 'react';
import type { ViewerPanelDock, ViewerPanelState } from './viewerLayout';
import {
  ViewerCloseIcon,
  ViewerDockLeftIcon,
  ViewerDockRightIcon,
  ViewerFloatIcon,
} from './ViewerIcons';

interface ViewerDockPanelProps {
  panel: ViewerPanelState;
  icon: React.ReactNode;
  badgeText?: string;
  onDockChange: (dock: ViewerPanelDock) => void;
  onClose: () => void;
  onMoveFloat: (x: number, y: number) => void;
  onFocus: () => void;
  children: React.ReactNode;
}

/**
 * Reusable dockable / floatable / closable panel frame for the CAD Master Windows UI.
 */
export const ViewerDockPanel: React.FC<ViewerDockPanelProps> = ({
  panel,
  icon,
  badgeText,
  onDockChange,
  onClose,
  onMoveFloat,
  onFocus,
  children,
}) => {
  const dragRef = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const isFloat = panel.dock === 'float';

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

  const headerBtnCls = (active: boolean) =>
    `w-5 h-5 rounded flex items-center justify-center transition-colors ${
      active
        ? 'bg-teal-500/20 text-teal-300'
        : 'text-slate-500 hover:text-slate-200 hover:bg-slate-800'
    }`;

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
        className={`h-8 px-2.5 flex items-center justify-between gap-2 bg-[#131c2b] border-b border-slate-800 shrink-0 ${
          isFloat ? 'cursor-move' : ''
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-teal-300">{icon}</span>
          <h2 className="text-[12px] font-semibold text-slate-100 truncate">
            {panel.title}
          </h2>
          {badgeText && (
            <span className="text-[10.5px] font-mono tabular-nums text-slate-500 shrink-0">
              {badgeText}
            </span>
          )}
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            title="Dock left"
            aria-label={`Dock ${panel.title} left`}
            onClick={() => onDockChange('left')}
            className={headerBtnCls(panel.dock === 'left')}
          >
            <ViewerDockLeftIcon size={12} />
          </button>
          <button
            type="button"
            title="Dock right"
            aria-label={`Dock ${panel.title} right`}
            onClick={() => onDockChange('right')}
            className={headerBtnCls(panel.dock === 'right')}
          >
            <ViewerDockRightIcon size={12} />
          </button>
          <button
            type="button"
            title={isFloat ? 'Floating (drag header to move)' : 'Float panel'}
            aria-label={`Float ${panel.title}`}
            onClick={() => onDockChange('float')}
            className={headerBtnCls(isFloat)}
          >
            <ViewerFloatIcon size={12} />
          </button>
          <button
            type="button"
            title={`Close ${panel.title}`}
            aria-label={`Close ${panel.title}`}
            onClick={onClose}
            className="w-5 h-5 rounded flex items-center justify-center text-slate-500 hover:text-rose-300 hover:bg-rose-500/15 transition-colors ml-0.5"
          >
            <ViewerCloseIcon size={12} />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">{children}</div>
    </section>
  );
};
