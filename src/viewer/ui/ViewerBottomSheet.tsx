import React, { useRef, useState } from 'react';
import { SHEET_DISMISS_DRAG_PX } from './touchGeometry';
import { ViewerCloseIcon } from './ViewerIcons';

interface ViewerBottomSheetProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * Swipe-up / drag-down-to-dismiss bottom sheet for the CAD Master Android/tablet UI.
 * Respects portrait, landscape, safe areas, and >= 48dp touch targets.
 */
export const ViewerBottomSheet: React.FC<ViewerBottomSheetProps> = ({
  open,
  title,
  subtitle,
  onClose,
  children,
}) => {
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const dragStartYRef = useRef<number | null>(null);

  if (!open) return null;

  const handleDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    dragStartYRef.current = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const dy = Math.max(0, e.clientY - dragStartYRef.current);
    setDragOffsetY(dy);
  };

  const handleDragEnd = () => {
    if (dragStartYRef.current === null) return;
    const shouldClose = dragOffsetY >= SHEET_DISMISS_DRAG_PX;
    dragStartYRef.current = null;
    setDragOffsetY(0);
    if (shouldClose) onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end">
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close panel"
        onClick={onClose}
        className="absolute inset-0 bg-black/50 backdrop-blur-[1px] cursor-default"
      />

      {/* Sheet */}
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={{
          transform: dragOffsetY > 0 ? `translateY(${dragOffsetY}px)` : undefined,
          transition: dragStartYRef.current !== null ? 'none' : 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
        className="relative w-full max-w-2xl mx-auto max-h-[76dvh] flex flex-col bg-[#0f1622] border-t border-x border-slate-700/80 rounded-t-3xl shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
      >
        {/* Drag handle & header */}
        <div
          onPointerDown={handleDragStart}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
          className="shrink-0 touch-none select-none bg-[#131c2b] border-b border-slate-800 cursor-grab active:cursor-grabbing"
        >
          <div className="pt-2.5 pb-1 flex justify-center">
            <span className="w-11 h-1.5 rounded-full bg-slate-600" aria-hidden="true" />
          </div>
          <div className="px-4 pb-2 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold text-white truncate">{title}</h2>
              {subtitle && (
                <div className="text-[11.5px] text-slate-400 truncate">{subtitle}</div>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={`Close ${title}`}
              className="min-w-[48px] min-h-[48px] -mr-2 rounded-full flex items-center justify-center text-slate-300 hover:text-white active:bg-slate-800 transition-colors"
            >
              <ViewerCloseIcon size={20} />
            </button>
          </div>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 min-h-0 flex flex-col overflow-y-auto overscroll-contain">
          {children}
        </div>
      </section>
    </div>
  );
};
