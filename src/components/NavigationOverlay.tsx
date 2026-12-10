import React from 'react';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Compass,
  Hand,
  Home,
  Maximize2,
  RotateCcw,
  RotateCw,
  Search,
} from 'lucide-react';
import type { CadCommandId } from '../engine/commands';
import type { VisualStyleId } from '../engine/types';

interface NavigationOverlayProps {
  visibleCube: boolean;
  visibleNavBar: boolean;
  findBarOpen?: boolean;
  viewRotationDeg: number;
  visualStyle: VisualStyleId;
  activeCommand: CadCommandId | null;
  canViewPrev: boolean;
  canViewNext: boolean;
  onPanCardinal: (dxFactor: number, dyFactor: number) => void;
  onZoomExtents: () => void;
  onRotateView: (deltaDeg: number) => void;
  onResetRotation: () => void;
  onRunCommand: (cmd: CadCommandId) => void;
  onOpenVisualStyles: () => void;
  onOpenNamedViews: () => void;
}

const STYLE_LABELS: Record<VisualStyleId, string> = {
  '2d_wireframe': '2D Wireframe',
  shaded_fills: 'Shaded Fills',
  technical_blueprint: 'Blueprint',
  monochrome_cad: 'Monochrome',
  xray: 'X-Ray',
  high_contrast: 'High Contrast',
};

export const NavigationOverlay: React.FC<NavigationOverlayProps> = ({
  visibleCube,
  visibleNavBar,
  findBarOpen,
  viewRotationDeg,
  visualStyle,
  activeCommand,
  canViewPrev,
  canViewNext,
  onPanCardinal,
  onZoomExtents,
  onRotateView,
  onResetRotation,
  onRunCommand,
  onOpenVisualStyles,
  onOpenNamedViews,
}) => {
  if (!visibleCube && !visibleNavBar) return null;
  const topOffsetClass = findBarOpen ? 'top-14' : 'top-2.5';

  return (
    <div
      className={`pointer-events-none absolute right-2.5 ${topOffsetClass} z-20 flex flex-col items-end gap-2 select-none`}
    >
      {/* Top-left subtle viewport info strip rendered near ViewCube */}
      {visibleCube && (
        <div className="pointer-events-auto flex flex-col items-center gap-1 rounded-md border border-[#2f3644]/90 bg-[#12161e]/88 backdrop-blur-sm p-1.5 shadow-lg">
          <div className="flex items-center justify-between w-full gap-1 px-0.5">
            <button
              type="button"
              onClick={onZoomExtents}
              title="Home / Zoom Extents"
              className="p-0.5 rounded text-[#94a3b8] hover:text-white hover:bg-[#232b38]"
            >
              <Home size={11} />
            </button>
            <button
              type="button"
              onClick={() => onRotateView(-90)}
              title="Rotate View 90° CCW"
              className="p-0.5 rounded text-[#94a3b8] hover:text-white hover:bg-[#232b38]"
            >
              <RotateCcw size={11} />
            </button>
            <button
              type="button"
              onClick={() => onRotateView(90)}
              title="Rotate View 90° CW"
              className="p-0.5 rounded text-[#94a3b8] hover:text-white hover:bg-[#232b38]"
            >
              <RotateCw size={11} />
            </button>
          </div>

          <div className="relative w-[76px] h-[76px] flex items-center justify-center">
            {/* Compass Ring */}
            <div
              className="absolute inset-1 rounded-full border border-[#3a4354]/80"
              style={{ transform: `rotate(${viewRotationDeg}deg)` }}
            >
              <button
                type="button"
                onClick={() => onPanCardinal(0, 1)}
                title="Pan North"
                className="absolute -top-2 left-1/2 -translate-x-1/2 px-1 text-[9px] font-bold text-[#f87171] hover:text-white bg-[#12161e] rounded"
              >
                N
              </button>
              <button
                type="button"
                onClick={() => onPanCardinal(0, -1)}
                title="Pan South"
                className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-1 text-[9px] font-semibold text-[#94a3b8] hover:text-white bg-[#12161e] rounded"
              >
                S
              </button>
              <button
                type="button"
                onClick={() => onPanCardinal(1, 0)}
                title="Pan East"
                className="absolute right-[-6px] top-1/2 -translate-y-1/2 px-1 text-[9px] font-semibold text-[#94a3b8] hover:text-white bg-[#12161e] rounded"
              >
                E
              </button>
              <button
                type="button"
                onClick={() => onPanCardinal(-1, 0)}
                title="Pan West"
                className="absolute left-[-6px] top-1/2 -translate-y-1/2 px-1 text-[9px] font-semibold text-[#94a3b8] hover:text-white bg-[#12161e] rounded"
              >
                W
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                onResetRotation();
                onZoomExtents();
              }}
              title="Reset Top View (WCS) & Zoom Extents"
              className="w-8 h-8 rounded border border-[#475569] bg-gradient-to-b from-[#2a3342] to-[#1a202b] hover:from-[#38bdf8]/30 hover:to-[#1e293b] hover:border-[#38bdf8] text-[10px] font-bold tracking-wider text-[#e2e8f0] flex items-center justify-center shadow"
            >
              TOP
            </button>
          </div>

          <div className="flex items-center gap-1 w-full justify-between text-[9.5px] font-mono-cad">
            <button
              type="button"
              onClick={onOpenNamedViews}
              title="Named Views (VIEW)"
              className="px-1.5 py-0.5 rounded bg-[#1a202b] hover:bg-[#263040] border border-[#323b4a] text-[#cbd5e1] flex items-center gap-1"
            >
              <Compass size={9} className="text-[#38bdf8]" />
              WCS{viewRotationDeg !== 0 ? ` ${viewRotationDeg}°` : ''}
            </button>
            <button
              type="button"
              onClick={onOpenVisualStyles}
              title="Visual Styles (VISUALSTYLES)"
              className="px-1.5 py-0.5 rounded bg-[#1a202b] hover:bg-[#263040] border border-[#323b4a] text-[#7dd3fc] truncate max-w-[74px]"
            >
              {STYLE_LABELS[visualStyle] || '2D Wireframe'}
            </button>
          </div>
        </div>
      )}

      {/* Floating Vertical Navigation Bar */}
      {visibleNavBar && (
        <div className="pointer-events-auto flex flex-col gap-0.5 rounded-md border border-[#2f3644]/90 bg-[#12161e]/88 backdrop-blur-sm p-1 shadow-lg">
          <button
            type="button"
            onClick={() => onRunCommand('PAN')}
            title="Pan (P)"
            className={`p-1.5 rounded transition-colors ${
              activeCommand === 'PAN'
                ? 'bg-[#38bdf8] text-[#0f172a]'
                : 'text-[#cbd5e1] hover:bg-[#232b38] hover:text-white'
            }`}
          >
            <Hand size={13} />
          </button>
          <button
            type="button"
            onClick={() => onRunCommand('ZOOM_EXTENTS')}
            title="Zoom Extents (ZE)"
            className="p-1.5 rounded text-[#cbd5e1] hover:bg-[#232b38] hover:text-white transition-colors"
          >
            <Maximize2 size={13} />
          </button>
          <button
            type="button"
            onClick={() => onRunCommand('ZOOM_WINDOW')}
            title="Zoom Window (ZW)"
            className={`p-1.5 rounded transition-colors ${
              activeCommand === 'ZOOM_WINDOW'
                ? 'bg-[#38bdf8] text-[#0f172a]'
                : 'text-[#cbd5e1] hover:bg-[#232b38] hover:text-white'
            }`}
          >
            <Search size={13} />
          </button>
          <div className="h-px bg-[#2c3442] my-0.5" />
          <button
            type="button"
            disabled={!canViewPrev}
            onClick={() => onRunCommand('VIEW_PREV')}
            title="Zoom / View Previous"
            className={`p-1.5 rounded transition-colors ${
              canViewPrev
                ? 'text-[#cbd5e1] hover:bg-[#232b38] hover:text-white'
                : 'text-[#475569] cursor-not-allowed'
            }`}
          >
            <ChevronLeft size={13} />
          </button>
          <button
            type="button"
            disabled={!canViewNext}
            onClick={() => onRunCommand('VIEW_NEXT')}
            title="Zoom / View Next"
            className={`p-1.5 rounded transition-colors ${
              canViewNext
                ? 'text-[#cbd5e1] hover:bg-[#232b38] hover:text-white'
                : 'text-[#475569] cursor-not-allowed'
            }`}
          >
            <ChevronRight size={13} />
          </button>
          <div className="h-px bg-[#2c3442] my-0.5" />
          <button
            type="button"
            onClick={onOpenNamedViews}
            title="Named Views Manager (VIEW)"
            className="p-1.5 rounded text-[#cbd5e1] hover:bg-[#232b38] hover:text-white transition-colors"
          >
            <Bookmark size={13} />
          </button>
        </div>
      )}
    </div>
  );
};
