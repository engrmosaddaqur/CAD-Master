import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Home, RotateCcw, RotateCw } from 'lucide-react';
import type {
  Cad3DViewPreset,
  Cad3DVisualStyle,
  VisualStyleId,
  WorkspaceModuleMode,
} from '../engine/types';

export const STYLE_2D_OPTIONS: Array<{ id: VisualStyleId; label: string }> = [
  { id: '2d_wireframe', label: '2D Wireframe' },
  { id: 'shaded_fills', label: 'Shaded' },
  { id: 'technical_blueprint', label: 'Blueprint' },
  { id: 'monochrome_cad', label: 'Monochrome' },
  { id: 'xray', label: 'X-Ray (2D)' },
  { id: 'high_contrast', label: 'High Contrast' },
];

export const STYLE_3D_OPTIONS: Array<{ id: Cad3DVisualStyle; label: string }> = [
  { id: 'realistic', label: 'Realistic' },
  { id: 'conceptual', label: 'Conceptual' },
  { id: 'shaded_edges', label: 'Shaded with Edges' },
  { id: 'wireframe_3d', label: 'Wireframe (3D)' },
  { id: 'hidden_3d', label: 'Hidden' },
  { id: 'xray_3d', label: 'X-Ray' },
];

export const VIEW_PRESET_OPTIONS: Array<{ id: Cad3DViewPreset; label: string; group: 'ortho' | 'iso' }> = [
  { id: 'top', label: 'Top', group: 'ortho' },
  { id: 'bottom', label: 'Bottom', group: 'ortho' },
  { id: 'left', label: 'Left', group: 'ortho' },
  { id: 'right', label: 'Right', group: 'ortho' },
  { id: 'front', label: 'Front', group: 'ortho' },
  { id: 'back', label: 'Back', group: 'ortho' },
  { id: 'sw_iso', label: 'SW Isometric', group: 'iso' },
  { id: 'se_iso', label: 'SE Isometric', group: 'iso' },
  { id: 'ne_iso', label: 'NE Isometric', group: 'iso' },
  { id: 'nw_iso', label: 'NW Isometric', group: 'iso' },
];

type ActiveHudMenu = 'config' | 'view' | 'style' | 'wcs' | null;

interface PortalPos {
  left: number;
  top: number;
  alignRight?: boolean;
}

function useHudPortalMenu() {
  const [openMenu, setOpenMenu] = useState<ActiveHudMenu>(null);
  const [portalPos, setPortalPos] = useState<PortalPos>({ left: 0, top: 0 });
  const menuRef = useRef<HTMLDivElement | null>(null);
  const triggerWrapRef = useRef<HTMLDivElement | null>(null);

  const toggleMenu = useCallback(
    (menu: Exclude<ActiveHudMenu, null>, buttonEl: HTMLElement, alignRight = false) => {
      if (openMenu === menu) {
        setOpenMenu(null);
        return;
      }
      const rect = buttonEl.getBoundingClientRect();
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
      const estimatedW = 216;
      const left = alignRight
        ? Math.max(8, Math.min(vw - estimatedW - 8, rect.right - estimatedW))
        : Math.max(8, Math.min(vw - estimatedW - 8, rect.left));
      const top = Math.min(vh - 280, rect.bottom + 3);
      setPortalPos({ left, top, alignRight });
      setOpenMenu(menu);
    },
    [openMenu]
  );

  useEffect(() => {
    if (!openMenu) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        !menuRef.current?.contains(target) &&
        !triggerWrapRef.current?.contains(target)
      ) {
        setOpenMenu(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKey);
    };
  }, [openMenu]);

  return { openMenu, setOpenMenu, portalPos, menuRef, triggerWrapRef, toggleMenu };
}

export interface InCanvasViewportControlsProps {
  mode: '2d' | '3d';
  moduleMode: WorkspaceModuleMode;
  viewLabel: string;
  visualStyleLabel: string;
  visualStyle2d: VisualStyleId;
  visualStyle3d?: Cad3DVisualStyle;
  projection3d?: 'perspective' | 'orthographic';
  visibleCube: boolean;
  visibleNavBar: boolean;
  isSplitPane?: boolean;
  onChangeModuleMode?: (mode: WorkspaceModuleMode) => void;
  onSelectViewPreset: (preset: Cad3DViewPreset) => void;
  onSelectVisualStyle2d?: (style: VisualStyleId) => void;
  onSelectVisualStyle3d?: (style: Cad3DVisualStyle) => void;
  onProjection3dChange?: (proj: 'perspective' | 'orthographic') => void;
  onToggleViewCube?: () => void;
  onToggleNavBar?: () => void;
  onOpenMultiViewport?: () => void;
  onOpenNamedViews?: () => void;
  onOpenVisualStyles?: () => void;
  onZoomExtents?: () => void;
}

export const InCanvasViewportControls: React.FC<InCanvasViewportControlsProps> = ({
  mode,
  moduleMode,
  viewLabel,
  visualStyleLabel,
  visualStyle2d,
  visualStyle3d = 'realistic',
  projection3d = 'perspective',
  visibleCube,
  visibleNavBar,
  isSplitPane,
  onChangeModuleMode,
  onSelectViewPreset,
  onSelectVisualStyle2d,
  onSelectVisualStyle3d,
  onProjection3dChange,
  onToggleViewCube,
  onToggleNavBar,
  onOpenMultiViewport,
  onOpenNamedViews,
  onOpenVisualStyles,
  onZoomExtents,
}) => {
  const { openMenu, setOpenMenu, portalPos, menuRef, triggerWrapRef, toggleMenu } = useHudPortalMenu();

  const stop = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  return (
    <div
      ref={triggerWrapRef}
      onMouseDown={stop}
      onPointerDown={stop}
      className="pointer-events-auto absolute top-1.5 left-2 z-20 flex items-center select-none font-sans text-[11px] leading-none"
      aria-label="In-Canvas Viewport Controls"
    >
      <div className="inline-flex items-center rounded-[2px] bg-[#141820]/85 border border-[#2c3442]/80 px-0.5 py-0.5 shadow-sm">
        <button
          type="button"
          onClick={(e) => toggleMenu('config', e.currentTarget)}
          title="Viewport Configuration Controls"
          className={`px-1 py-0.5 rounded-[2px] transition-colors whitespace-nowrap ${
            openMenu === 'config'
              ? 'bg-[#2a3342] text-white'
              : 'text-[#cbd5e1] hover:text-white hover:bg-[#232b38]'
          }`}
        >
          [-]
        </button>
        <button
          type="button"
          onClick={(e) => toggleMenu('view', e.currentTarget)}
          title="Viewport View Controls (Top, Isometric, Ortho)"
          className={`px-1 py-0.5 rounded-[2px] transition-colors whitespace-nowrap ${
            openMenu === 'view'
              ? 'bg-[#2a3342] text-white'
              : 'text-[#cbd5e1] hover:text-white hover:bg-[#232b38]'
          }`}
        >
          [{viewLabel}]
        </button>
        <button
          type="button"
          onClick={(e) => toggleMenu('style', e.currentTarget)}
          title="Visual Style Controls"
          className={`px-1 py-0.5 rounded-[2px] transition-colors whitespace-nowrap ${
            openMenu === 'style'
              ? 'bg-[#2a3342] text-white'
              : 'text-[#cbd5e1] hover:text-white hover:bg-[#232b38]'
          }`}
        >
          [{visualStyleLabel}]
        </button>
      </div>

      {openMenu &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            onMouseDown={stop}
            onPointerDown={stop}
            style={{ left: portalPos.left, top: portalPos.top }}
            className="fixed z-[9999] min-w-[210px] max-h-[70vh] overflow-y-auto cad-scroll rounded-[3px] border border-[#3a4354] bg-[#1e242f] py-1 shadow-2xl text-[11.5px] text-[#e2e8f0] cad-anim-menu"
          >
            {openMenu === 'config' && (
              <>
                <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#94a3b8]">
                  Viewport Configuration
                </div>
                {onChangeModuleMode && (
                  <>
                    <HudMenuItem
                      label="Single Viewport (2D Drafting)"
                      checked={moduleMode === '2d'}
                      onClick={() => {
                        setOpenMenu(null);
                        onChangeModuleMode('2d');
                      }}
                    />
                    <HudMenuItem
                      label="Two Vertical (2D | 3D Split)"
                      checked={moduleMode === 'split'}
                      onClick={() => {
                        setOpenMenu(null);
                        onChangeModuleMode('split');
                      }}
                    />
                    <HudMenuItem
                      label="Full 3D Modeling Viewport"
                      checked={moduleMode === '3d'}
                      onClick={() => {
                        setOpenMenu(null);
                        onChangeModuleMode('3d');
                      }}
                    />
                  </>
                )}
                {isSplitPane && onChangeModuleMode && (
                  <HudMenuItem
                    label="Maximize Current 3D Pane"
                    onClick={() => {
                      setOpenMenu(null);
                      onChangeModuleMode('3d');
                    }}
                  />
                )}
                <div className="my-1 border-t border-[#2f3746]" />
                {onZoomExtents && (
                  <HudMenuItem
                    label="Zoom Extents"
                    onClick={() => {
                      setOpenMenu(null);
                      onZoomExtents();
                    }}
                  />
                )}
                {onToggleViewCube && (
                  <HudMenuItem
                    label="ViewCube"
                    checked={visibleCube}
                    onClick={() => {
                      setOpenMenu(null);
                      onToggleViewCube();
                    }}
                  />
                )}
                {onToggleNavBar && (
                  <HudMenuItem
                    label="Navigation Bar"
                    checked={visibleNavBar}
                    onClick={() => {
                      setOpenMenu(null);
                      onToggleNavBar();
                    }}
                  />
                )}
                {onOpenMultiViewport && (
                  <>
                    <div className="my-1 border-t border-[#2f3746]" />
                    <HudMenuItem
                      label="Multi-Viewport Builder (VPORTS)..."
                      onClick={() => {
                        setOpenMenu(null);
                        onOpenMultiViewport();
                      }}
                    />
                  </>
                )}
              </>
            )}

            {openMenu === 'view' && (
              <>
                <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#94a3b8]">
                  Standard &amp; Isometric Views
                </div>
                {VIEW_PRESET_OPTIONS.filter((v) => v.group === 'ortho').map((v) => (
                  <HudMenuItem
                    key={v.id}
                    label={v.label}
                    checked={viewLabel === v.label}
                    onClick={() => {
                      setOpenMenu(null);
                      onSelectViewPreset(v.id);
                    }}
                  />
                ))}
                <div className="my-1 border-t border-[#2f3746]" />
                {VIEW_PRESET_OPTIONS.filter((v) => v.group === 'iso').map((v) => (
                  <HudMenuItem
                    key={v.id}
                    label={v.label}
                    checked={viewLabel === v.label}
                    onClick={() => {
                      setOpenMenu(null);
                      onSelectViewPreset(v.id);
                    }}
                  />
                ))}
                {onProjection3dChange && (
                  <>
                    <div className="my-1 border-t border-[#2f3746]" />
                    <HudMenuItem
                      label="Parallel (Orthographic)"
                      checked={projection3d === 'orthographic'}
                      onClick={() => {
                        setOpenMenu(null);
                        onProjection3dChange('orthographic');
                      }}
                    />
                    <HudMenuItem
                      label="Perspective"
                      checked={projection3d === 'perspective'}
                      onClick={() => {
                        setOpenMenu(null);
                        onProjection3dChange('perspective');
                      }}
                    />
                  </>
                )}
                {onOpenNamedViews && (
                  <>
                    <div className="my-1 border-t border-[#2f3746]" />
                    <HudMenuItem
                      label="Named Views Manager (VIEW)..."
                      onClick={() => {
                        setOpenMenu(null);
                        onOpenNamedViews();
                      }}
                    />
                  </>
                )}
              </>
            )}

            {openMenu === 'style' && (
              <>
                {onSelectVisualStyle2d && (
                  <>
                    <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#94a3b8]">
                      2D Visual Styles
                    </div>
                    {STYLE_2D_OPTIONS.map((st) => (
                      <HudMenuItem
                        key={st.id}
                        label={st.label}
                        checked={mode === '2d' && visualStyle2d === st.id}
                        onClick={() => {
                          setOpenMenu(null);
                          onSelectVisualStyle2d(st.id);
                        }}
                      />
                    ))}
                  </>
                )}
                {onSelectVisualStyle3d && (
                  <>
                    <div className="my-1 border-t border-[#2f3746]" />
                    <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#94a3b8]">
                      3D Visual Styles
                    </div>
                    {STYLE_3D_OPTIONS.map((st) => (
                      <HudMenuItem
                        key={st.id}
                        label={st.label}
                        checked={mode === '3d' && visualStyle3d === st.id}
                        onClick={() => {
                          setOpenMenu(null);
                          onSelectVisualStyle3d(st.id);
                        }}
                      />
                    ))}
                  </>
                )}
                {onOpenVisualStyles && (
                  <>
                    <div className="my-1 border-t border-[#2f3746]" />
                    <HudMenuItem
                      label="Visual Styles Manager..."
                      onClick={() => {
                        setOpenMenu(null);
                        onOpenVisualStyles();
                      }}
                    />
                  </>
                )}
              </>
            )}
          </div>,
          document.body
        )}
    </div>
  );
};

const HudMenuItem: React.FC<{
  label: string;
  checked?: boolean;
  onClick: () => void;
}> = ({ label, checked, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="w-full flex items-center justify-between gap-3 px-2.5 py-1 text-left hover:bg-[#2b5280] hover:text-white transition-colors"
  >
    <span className="truncate">{label}</span>
    <span className="w-3.5 shrink-0 flex items-center justify-center text-[#38bdf8]">
      {checked && <Check size={12} />}
    </span>
  </button>
);

export interface AutoCadViewCubeProps {
  activeFaceLabel?: string;
  compassRotationDeg: number;
  ucsAngle?: number;
  projection3d?: 'perspective' | 'orthographic';
  onProjection3dChange?: (proj: 'perspective' | 'orthographic') => void;
  onHome: () => void;
  onRotateView: (deltaDeg: number) => void;
  onSelectViewPreset: (preset: Cad3DViewPreset) => void;
  onCardinalAction: (dir: 'N' | 'E' | 'S' | 'W') => void;
  onSetWcsWorld: () => void;
  onRotateUcs?: (deltaDeg: number) => void;
  onOpenNamedViews: () => void;
}

export const AutoCadViewCube: React.FC<AutoCadViewCubeProps> = ({
  activeFaceLabel = 'TOP',
  compassRotationDeg,
  ucsAngle = 0,
  projection3d,
  onProjection3dChange,
  onHome,
  onRotateView,
  onSelectViewPreset,
  onCardinalAction,
  onSetWcsWorld,
  onRotateUcs,
  onOpenNamedViews,
}) => {
  const { openMenu, setOpenMenu, portalPos, menuRef, triggerWrapRef, toggleMenu } = useHudPortalMenu();
  const [hoveredPart, setHoveredPart] = useState<string | null>(null);

  const stop = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  const normalizedUcs = (((Math.round(ucsAngle) % 360) + 360) % 360);
  const wcsLabel = normalizedUcs === 0 ? 'WCS' : `UCS ${normalizedUcs}°`;

  const faceTitle = activeFaceLabel.length > 5 ? activeFaceLabel.slice(0, 3).toUpperCase() : activeFaceLabel.toUpperCase();

  return (
    <div
      ref={triggerWrapRef}
      onMouseDown={stop}
      onPointerDown={stop}
      className="pointer-events-auto flex flex-col items-center select-none group"
    >
      {/* Top Action Row: Home + CCW/CW Roll Arrows */}
      <div className="flex items-center justify-between w-[96px] px-0.5 mb-[-6px] z-10">
        <button
          type="button"
          onClick={onHome}
          title="Home View (Zoom Extents / Isometric Home)"
          className="w-5 h-5 rounded-sm flex items-center justify-center text-[#94a3b8] hover:text-white hover:bg-[#2a3342]/90 transition-colors"
        >
          <Home size={11} />
        </button>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => onRotateView(-90)}
            title="Rotate View 90° Counter-Clockwise"
            className="w-4 h-4 rounded-sm flex items-center justify-center text-[#94a3b8] hover:text-white hover:bg-[#2a3342]/90 transition-colors"
          >
            <RotateCcw size={10} />
          </button>
          <button
            type="button"
            onClick={() => onRotateView(90)}
            title="Rotate View 90° Clockwise"
            className="w-4 h-4 rounded-sm flex items-center justify-center text-[#94a3b8] hover:text-white hover:bg-[#2a3342]/90 transition-colors"
          >
            <RotateCw size={10} />
          </button>
        </div>
      </div>

      {/* Compass Ring + Beveled ViewCube */}
      <div className="relative w-[96px] h-[96px] flex items-center justify-center">
        {/* Rotating Circular Compass Ring (N / E / S / W) matching AutoCAD */}
        <div
          className="absolute inset-0 transition-transform duration-150"
          style={{ transform: `rotate(${compassRotationDeg}deg)` }}
        >
          <svg viewBox="0 0 96 96" className="w-full h-full overflow-visible">
            {/* Outer dark slate ring */}
            <circle
              cx="48"
              cy="48"
              r="39"
              fill="none"
              stroke="rgba(75, 85, 99, 0.58)"
              strokeWidth="12"
            />
            <circle
              cx="48"
              cy="48"
              r="45"
              fill="none"
              stroke="rgba(148, 163, 184, 0.35)"
              strokeWidth="0.8"
            />
            <circle
              cx="48"
              cy="48"
              r="33"
              fill="none"
              stroke="rgba(148, 163, 184, 0.3)"
              strokeWidth="0.8"
            />
            {/* Tick marks every 30° */}
            {Array.from({ length: 12 }, (_, idx) => {
              const deg = idx * 30;
              if (deg % 90 === 0) return null;
              const rad = (deg * Math.PI) / 180;
              const x1 = 48 + Math.sin(rad) * 34;
              const y1 = 48 - Math.cos(rad) * 34;
              const x2 = 48 + Math.sin(rad) * 44;
              const y2 = 48 - Math.cos(rad) * 44;
              return (
                <line
                  key={deg}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="rgba(148, 163, 184, 0.28)"
                  strokeWidth="0.9"
                />
              );
            })}
          </svg>

          {/* Cardinal Buttons on the Ring */}
          {(
            [
              { dir: 'N', pos: 'top-[1px] left-1/2 -translate-x-1/2', title: 'North (Back / Pan N)' },
              { dir: 'S', pos: 'bottom-[1px] left-1/2 -translate-x-1/2', title: 'South (Front / Pan S)' },
              { dir: 'E', pos: 'right-[2px] top-1/2 -translate-y-1/2', title: 'East (Right / Pan E)' },
              { dir: 'W', pos: 'left-[2px] top-1/2 -translate-y-1/2', title: 'West (Left / Pan W)' },
            ] as const
          ).map((c) => (
            <button
              key={c.dir}
              type="button"
              onClick={() => onCardinalAction(c.dir)}
              title={c.title}
              style={{ transform: `rotate(${-compassRotationDeg}deg)` }}
              className={`absolute ${c.pos} w-4 h-4 flex items-center justify-center text-[10px] font-bold tracking-tight transition-colors rounded-full ${
                c.dir === 'N'
                  ? 'text-[#f8fafc] hover:text-[#38bdf8]'
                  : 'text-[#e2e8f0] hover:text-[#38bdf8]'
              }`}
            >
              {c.dir}
            </button>
          ))}
        </div>

        {/* Center AutoCAD ViewCube (54x54 beveled interactive cube with corners + edges + TOP face) */}
        <svg viewBox="0 0 54 54" className="relative z-10 w-[54px] h-[54px] drop-shadow-md">
          {/* Outer frame */}
          <rect
            x="2"
            y="2"
            width="50"
            height="50"
            rx="3"
            fill="#475161"
            stroke="#94a3b8"
            strokeWidth="0.8"
          />

          {/* 4 Corner Isometric Hotspots */}
          <polygon
            points="2,2 13,2 2,13"
            fill={hoveredPart === 'nw_iso' ? '#38bdf8' : '#64748b'}
            className="cursor-pointer transition-colors"
            onMouseEnter={() => setHoveredPart('nw_iso')}
            onMouseLeave={() => setHoveredPart(null)}
            onClick={() => onSelectViewPreset('nw_iso')}
          >
            <title>NW Isometric View</title>
          </polygon>
          <polygon
            points="52,2 41,2 52,13"
            fill={hoveredPart === 'ne_iso' ? '#38bdf8' : '#64748b'}
            className="cursor-pointer transition-colors"
            onMouseEnter={() => setHoveredPart('ne_iso')}
            onMouseLeave={() => setHoveredPart(null)}
            onClick={() => onSelectViewPreset('ne_iso')}
          >
            <title>NE Isometric View</title>
          </polygon>
          <polygon
            points="2,52 13,52 2,41"
            fill={hoveredPart === 'sw_iso' ? '#38bdf8' : '#64748b'}
            className="cursor-pointer transition-colors"
            onMouseEnter={() => setHoveredPart('sw_iso')}
            onMouseLeave={() => setHoveredPart(null)}
            onClick={() => onSelectViewPreset('sw_iso')}
          >
            <title>SW Isometric View</title>
          </polygon>
          <polygon
            points="52,52 41,52 52,41"
            fill={hoveredPart === 'se_iso' ? '#38bdf8' : '#64748b'}
            className="cursor-pointer transition-colors"
            onMouseEnter={() => setHoveredPart('se_iso')}
            onMouseLeave={() => setHoveredPart(null)}
            onClick={() => onSelectViewPreset('se_iso')}
          >
            <title>SE Isometric View</title>
          </polygon>

          {/* 4 Edge Orthographic View Hotspots */}
          <polygon
            points="13,2 41,2 41,11 13,11"
            fill={hoveredPart === 'back' ? '#38bdf8' : '#3b4454'}
            stroke="#64748b"
            strokeWidth="0.5"
            className="cursor-pointer transition-colors"
            onMouseEnter={() => setHoveredPart('back')}
            onMouseLeave={() => setHoveredPart(null)}
            onClick={() => onSelectViewPreset('back')}
          >
            <title>Back Elevation</title>
          </polygon>
          <polygon
            points="13,43 41,43 41,52 13,52"
            fill={hoveredPart === 'front' ? '#38bdf8' : '#3b4454'}
            stroke="#64748b"
            strokeWidth="0.5"
            className="cursor-pointer transition-colors"
            onMouseEnter={() => setHoveredPart('front')}
            onMouseLeave={() => setHoveredPart(null)}
            onClick={() => onSelectViewPreset('front')}
          >
            <title>Front Elevation</title>
          </polygon>
          <polygon
            points="2,13 11,13 11,41 2,41"
            fill={hoveredPart === 'left' ? '#38bdf8' : '#3b4454'}
            stroke="#64748b"
            strokeWidth="0.5"
            className="cursor-pointer transition-colors"
            onMouseEnter={() => setHoveredPart('left')}
            onMouseLeave={() => setHoveredPart(null)}
            onClick={() => onSelectViewPreset('left')}
          >
            <title>Left Elevation</title>
          </polygon>
          <polygon
            points="43,13 52,13 52,41 43,41"
            fill={hoveredPart === 'right' ? '#38bdf8' : '#3b4454'}
            stroke="#64748b"
            strokeWidth="0.5"
            className="cursor-pointer transition-colors"
            onMouseEnter={() => setHoveredPart('right')}
            onMouseLeave={() => setHoveredPart(null)}
            onClick={() => onSelectViewPreset('right')}
          >
            <title>Right Elevation</title>
          </polygon>

          {/* Center Primary Face (TOP) */}
          <rect
            x="11"
            y="11"
            width="32"
            height="32"
            rx="1.5"
            fill={hoveredPart === 'top' ? '#0ea5e9' : '#6b7585'}
            stroke="#cbd5e1"
            strokeWidth="0.9"
            className="cursor-pointer transition-colors"
            onMouseEnter={() => setHoveredPart('top')}
            onMouseLeave={() => setHoveredPart(null)}
            onClick={() => onSelectViewPreset('top')}
          >
            <title>Top Plan View (WCS)</title>
          </rect>
          <text
            x="27"
            y="30"
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="700"
            letterSpacing="0.6"
            fill="#f8fafc"
            className="pointer-events-none select-none"
          >
            {faceTitle}
          </text>
        </svg>
      </div>

      {/* Bottom WCS Coordinate Dropdown Pill (matching AutoCAD's WCS v under Compass Ring) */}
      <button
        type="button"
        onClick={(e) => toggleMenu('wcs', e.currentTarget, true)}
        title="Coordinate System (WCS / UCS)"
        className="mt-0.5 inline-flex items-center gap-1 px-2 py-[2px] rounded-[3px] border border-[#525c6e] bg-[#2a313c]/95 hover:bg-[#384252] text-[9.5px] font-medium text-[#e2e8f0] shadow transition-colors"
      >
        <span>{wcsLabel}</span>
        <ChevronDown size={9} className={`text-[#94a3b8] transition-transform duration-150 ${openMenu === 'wcs' ? 'rotate-180' : ''}`} />
      </button>

      {openMenu === 'wcs' &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            onMouseDown={stop}
            onPointerDown={stop}
            style={{ left: portalPos.left, top: portalPos.top }}
            className="fixed z-[9999] min-w-[190px] rounded-[3px] border border-[#3a4354] bg-[#1e242f] py-1 shadow-2xl text-[11.5px] text-[#e2e8f0] cad-anim-menu-up"
          >
            <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#94a3b8]">
              Coordinate System
            </div>
            <HudMenuItem
              label="WCS (World)"
              checked={normalizedUcs === 0}
              onClick={() => {
                setOpenMenu(null);
                onSetWcsWorld();
              }}
            />
            {onRotateUcs && (
              <>
                <HudMenuItem
                  label="Rotate UCS +90°"
                  onClick={() => {
                    setOpenMenu(null);
                    onRotateUcs(90);
                  }}
                />
                <HudMenuItem
                  label="Rotate UCS -90°"
                  onClick={() => {
                    setOpenMenu(null);
                    onRotateUcs(-90);
                  }}
                />
              </>
            )}
            {onProjection3dChange && projection3d && (
              <>
                <div className="my-1 border-t border-[#2f3746]" />
                <HudMenuItem
                  label="Parallel (Orthographic)"
                  checked={projection3d === 'orthographic'}
                  onClick={() => {
                    setOpenMenu(null);
                    onProjection3dChange('orthographic');
                  }}
                />
                <HudMenuItem
                  label="Perspective"
                  checked={projection3d === 'perspective'}
                  onClick={() => {
                    setOpenMenu(null);
                    onProjection3dChange('perspective');
                  }}
                />
              </>
            )}
            <div className="my-1 border-t border-[#2f3746]" />
            <HudMenuItem
              label="Named Views (VIEW)..."
              onClick={() => {
                setOpenMenu(null);
                onOpenNamedViews();
              }}
            />
          </div>,
          document.body
        )}
    </div>
  );
};
