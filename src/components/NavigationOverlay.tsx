import React from 'react';
import {
  Bookmark,
  Box,
  ChevronLeft,
  ChevronRight,
  Hand,
  Maximize2,
  Search,
} from 'lucide-react';
import type { CadCommandId } from '../engine/commands';
import type {
  Cad3DViewPreset,
  Cad3DVisualStyle,
  VisualStyleId,
  WorkspaceModuleMode,
} from '../engine/types';
import {
  AutoCadViewCube,
  InCanvasViewportControls,
  STYLE_2D_OPTIONS,
} from './ViewportHudControls';

interface NavigationOverlayProps {
  visibleCube: boolean;
  visibleNavBar: boolean;
  findBarOpen?: boolean;
  viewRotationDeg: number;
  ucsAngle?: number;
  visualStyle: VisualStyleId;
  visualStyle3d?: Cad3DVisualStyle;
  moduleMode?: WorkspaceModuleMode;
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
  onChangeModuleMode?: (mode: WorkspaceModuleMode) => void;
  onSelectVisualStyle2d?: (style: VisualStyleId) => void;
  onSelectVisualStyle3d?: (style: Cad3DVisualStyle) => void;
  onRequestView3dPreset?: (preset: Cad3DViewPreset) => void;
  onSetWcsWorld?: () => void;
  onRotateUcs?: (deltaDeg: number) => void;
  onToggleViewCube?: () => void;
  onToggleNavBar?: () => void;
  onOpenMultiViewport?: () => void;
}

export const NavigationOverlay: React.FC<NavigationOverlayProps> = ({
  visibleCube,
  visibleNavBar,
  findBarOpen,
  viewRotationDeg,
  ucsAngle = 0,
  visualStyle,
  visualStyle3d = 'realistic',
  moduleMode = '2d',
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
  onChangeModuleMode,
  onSelectVisualStyle2d,
  onSelectVisualStyle3d,
  onRequestView3dPreset,
  onSetWcsWorld,
  onRotateUcs,
  onToggleViewCube,
  onToggleNavBar,
  onOpenMultiViewport,
}) => {
  const topOffsetClass = findBarOpen ? 'top-14' : 'top-2.5';
  const styleLabel =
    STYLE_2D_OPTIONS.find((s) => s.id === visualStyle)?.label || '2D Wireframe';
  const normalizedRot = (((Math.round(viewRotationDeg) % 360) + 360) % 360);
  const viewLabel = normalizedRot === 0 ? 'Top' : `Top ${normalizedRot}°`;

  const handleSelectViewPreset = (preset: Cad3DViewPreset) => {
    if (preset === 'top') {
      onResetRotation();
      onZoomExtents();
      return;
    }
    if (onChangeModuleMode && moduleMode === '2d') {
      onChangeModuleMode('3d');
    }
    onRequestView3dPreset?.(preset);
  };

  const handleCardinal = (dir: 'N' | 'E' | 'S' | 'W') => {
    if (dir === 'N') onPanCardinal(0, 1);
    if (dir === 'S') onPanCardinal(0, -1);
    if (dir === 'E') onPanCardinal(1, 0);
    if (dir === 'W') onPanCardinal(-1, 0);
  };

  return (
    <>
      {/* Top-Left In-Canvas AutoCAD Viewport Controls: [-][Top][2D Wireframe] */}
      <InCanvasViewportControls
        mode="2d"
        moduleMode={moduleMode}
        viewLabel={viewLabel}
        visualStyleLabel={styleLabel}
        visualStyle2d={visualStyle}
        visualStyle3d={visualStyle3d}
        visibleCube={visibleCube}
        visibleNavBar={visibleNavBar}
        onChangeModuleMode={onChangeModuleMode}
        onSelectViewPreset={handleSelectViewPreset}
        onSelectVisualStyle2d={onSelectVisualStyle2d}
        onSelectVisualStyle3d={(style3d) => {
          onSelectVisualStyle3d?.(style3d);
          if (onChangeModuleMode && moduleMode === '2d') {
            onChangeModuleMode('3d');
          }
        }}
        onToggleViewCube={onToggleViewCube}
        onToggleNavBar={onToggleNavBar}
        onOpenMultiViewport={onOpenMultiViewport}
        onOpenNamedViews={onOpenNamedViews}
        onOpenVisualStyles={onOpenVisualStyles}
        onZoomExtents={onZoomExtents}
      />

      {/* Top-Right AutoCAD ViewCube + Compass Ring + WCS Selector & Navigation Bar */}
      {(visibleCube || visibleNavBar) && (
        <div
          className={`pointer-events-none absolute right-2.5 ${topOffsetClass} z-20 flex flex-col items-center gap-2 select-none`}
        >
          {visibleCube && (
            <AutoCadViewCube
              activeFaceLabel="TOP"
              compassRotationDeg={viewRotationDeg}
              ucsAngle={ucsAngle}
              onHome={() => {
                onResetRotation();
                onZoomExtents();
              }}
              onRotateView={onRotateView}
              onSelectViewPreset={handleSelectViewPreset}
              onCardinalAction={handleCardinal}
              onSetWcsWorld={() => {
                if (onSetWcsWorld) onSetWcsWorld();
                else onResetRotation();
              }}
              onRotateUcs={onRotateUcs}
              onOpenNamedViews={onOpenNamedViews}
            />
          )}

          {/* Floating Vertical Navigation Bar */}
          {visibleNavBar && (
            <div
              onMouseDown={(e) => e.stopPropagation()}
              className="pointer-events-auto flex flex-col gap-0.5 rounded-[3px] border border-[#2f3644]/95 bg-[#1a1f28]/92 p-1 shadow-lg"
            >
              <button
                type="button"
                onClick={() => onRunCommand('PAN')}
                title="Pan (P)"
                className={`p-1.5 rounded-[2px] transition-colors ${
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
                className="p-1.5 rounded-[2px] text-[#cbd5e1] hover:bg-[#232b38] hover:text-white transition-colors"
              >
                <Maximize2 size={13} />
              </button>
              <button
                type="button"
                onClick={() => onRunCommand('ZOOM_WINDOW')}
                title="Zoom Window (ZW)"
                className={`p-1.5 rounded-[2px] transition-colors ${
                  activeCommand === 'ZOOM_WINDOW'
                    ? 'bg-[#38bdf8] text-[#0f172a]'
                    : 'text-[#cbd5e1] hover:bg-[#232b38] hover:text-white'
                }`}
              >
                <Search size={13} />
              </button>
              <button
                type="button"
                onClick={() => onRunCommand('3DORBIT')}
                title="3D Orbit (Switch to 3D Modeling Viewport)"
                className="p-1.5 rounded-[2px] text-[#cbd5e1] hover:bg-[#232b38] hover:text-[#38bdf8] transition-colors"
              >
                <Box size={13} />
              </button>
              <div className="h-px bg-[#2c3442] my-0.5" />
              <button
                type="button"
                disabled={!canViewPrev}
                onClick={() => onRunCommand('VIEW_PREV')}
                title="Zoom / View Previous"
                className={`p-1.5 rounded-[2px] transition-colors ${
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
                className={`p-1.5 rounded-[2px] transition-colors ${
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
                className="p-1.5 rounded-[2px] text-[#cbd5e1] hover:bg-[#232b38] hover:text-white transition-colors"
              >
                <Bookmark size={13} />
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
};
