import React, { useEffect, useRef, useState } from 'react';
import type { ViewerPanelId } from './viewerLayout';

interface MenuItem {
  id: string;
  label?: string;
  shortcut?: string;
  checked?: boolean;
  disabled?: boolean;
  separator?: boolean;
  onClick?: () => void;
}

interface ViewerMenuBarProps {
  panelsOpen: Record<ViewerPanelId, boolean>;
  ribbonCollapsed: boolean;
  canUndo?: boolean;
  canRedo?: boolean;
  markupActive?: boolean;
  compareActive?: boolean;
  onOpenFile: () => void;
  onResetSample: () => void;
  onSaveCopy: () => void;
  onExportPdf: () => void;
  onExportDxf: () => void;
  onPrint: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onOpenFindText: () => void;
  onOpenOrbit3D: () => void;
  onToggleMarkup: () => void;
  onCompareDrawings: () => void;
  onSetMode: (
    mode: 'select' | 'pan' | 'measure_distance' | 'measure_polyline' | 'measure_area' | 'measure_angle' | 'measure_radius' | 'calibrate'
  ) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomExtents: () => void;
  onToggleRibbon: () => void;
  onTogglePanel: (id: ViewerPanelId) => void;
  onResetLayout: () => void;
  onShowShortcuts: () => void;
  onShowGuide: () => void;
  onShowAbout: () => void;
  backdrop?: 'dark' | 'light';
  onToggleBackdrop?: () => void;
  onShowAcknowledgements?: () => void;
  onSwitchToTouch?: () => void;
  onExitToStudio?: () => void;
}

export const ViewerMenuBar: React.FC<ViewerMenuBarProps> = ({
  panelsOpen,
  ribbonCollapsed,
  canUndo = false,
  canRedo = false,
  markupActive = false,
  compareActive = false,
  onOpenFile,
  onResetSample,
  onSaveCopy,
  onExportPdf,
  onExportDxf,
  onPrint,
  onUndo,
  onRedo,
  onOpenFindText,
  onOpenOrbit3D,
  onToggleMarkup,
  onCompareDrawings,
  onSetMode,
  onZoomIn,
  onZoomOut,
  onZoomExtents,
  onToggleRibbon,
  onTogglePanel,
  onResetLayout,
  onShowShortcuts,
  onShowGuide,
  onShowAbout,
  backdrop = 'dark',
  onToggleBackdrop,
  onShowAcknowledgements,
  onSwitchToTouch,
  onExitToStudio,
}) => {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (openMenu && barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [openMenu]);

  const menus: Array<{ id: string; label: string; items: MenuItem[] }> = [
    {
      id: 'file',
      label: 'File',
      items: [
        { id: 'f-open', label: 'Open DWG / DXF...', shortcut: 'Ctrl+O', onClick: onOpenFile },
        { id: 'f-sample', label: 'Load Demo Blueprint', onClick: onResetSample },
        { id: 'f-sep1', separator: true },
        { id: 'f-save', label: 'Save Copy (JSON + DXF)', onClick: onSaveCopy },
        { id: 'f-dxf', label: 'Export DXF', onClick: onExportDxf },
        { id: 'f-pdf', label: 'Export to PDF', onClick: onExportPdf },
        { id: 'f-print', label: 'Print / Plot Sheet', shortcut: 'Ctrl+P', onClick: onPrint },
        ...(onExitToStudio
          ? [
              { id: 'f-sep2', separator: true },
              { id: 'f-exit', label: 'Open Full CAD Master Studio', onClick: onExitToStudio },
            ]
          : []),
      ],
    },
    {
      id: 'edit',
      label: 'Edit',
      items: [
        { id: 'e-sel', label: 'Select Object', shortcut: 'S', onClick: () => onSetMode('select') },
        { id: 'e-sep1', separator: true },
        { id: 'e-undo', label: 'Undo', shortcut: 'Ctrl+Z', disabled: !canUndo, onClick: onUndo },
        { id: 'e-redo', label: 'Redo', shortcut: 'Ctrl+Y', disabled: !canRedo, onClick: onRedo },
        { id: 'e-sep2', separator: true },
        { id: 'e-find', label: 'Find Text in Drawing', shortcut: 'Ctrl+F', onClick: onOpenFindText },
      ],
    },
    {
      id: 'view',
      label: 'View',
      items: [
        { id: 'v-pan', label: 'Pan', shortcut: 'P', onClick: () => onSetMode('pan') },
        { id: 'v-in', label: 'Zoom In', shortcut: '+', onClick: onZoomIn },
        { id: 'v-out', label: 'Zoom Out', shortcut: '-', onClick: onZoomOut },
        { id: 'v-ext', label: 'Zoom Extents', shortcut: 'Z', onClick: onZoomExtents },
        { id: 'v-sep1', separator: true },
        { id: 'v-ribbon', label: ribbonCollapsed ? 'Show Ribbon' : 'Collapse Ribbon', onClick: onToggleRibbon },
        ...(onToggleBackdrop
          ? [
              {
                id: 'v-backdrop',
                label: 'Light Paper Canvas',
                checked: backdrop === 'light',
                onClick: onToggleBackdrop,
              },
            ]
          : []),
        ...(onSwitchToTouch
          ? [{ id: 'v-touch', label: 'Android Touch UI', onClick: onSwitchToTouch }]
          : []),
        { id: 'v-3d', label: '3D Orbit View', onClick: onOpenOrbit3D },
      ],
    },
    {
      id: 'tools',
      label: 'Tools',
      items: [
        { id: 't-dist', label: 'Measure Distance', shortcut: 'D', onClick: () => onSetMode('measure_distance') },
        { id: 't-pldist', label: 'Continuous Distance (Polyline)', onClick: () => onSetMode('measure_polyline') },
        { id: 't-area', label: 'Measure Area & Perimeter', shortcut: 'A', onClick: () => onSetMode('measure_area') },
        { id: 't-angle', label: 'Measure Angle', onClick: () => onSetMode('measure_angle') },
        { id: 't-radius', label: 'Measure Radius / Diameter', onClick: () => onSetMode('measure_radius') },
        { id: 't-sep0', separator: true },
        { id: 't-cal', label: 'Calibrate Drawing Scale', onClick: () => onSetMode('calibrate') },
        { id: 't-sep1', separator: true },
        { id: 't-markup', label: 'Redline & Markup', checked: markupActive, onClick: onToggleMarkup },
        { id: 't-cmp', label: compareActive ? 'Close Drawing Compare' : 'Compare Drawings…', checked: compareActive, onClick: onCompareDrawings },
      ],
    },
    {
      id: 'panels',
      label: 'Panels',
      items: [
        { id: 'p-layers', label: 'Layers', checked: panelsOpen.layers, onClick: () => onTogglePanel('layers') },
        { id: 'p-props', label: 'Properties', checked: panelsOpen.properties, onClick: () => onTogglePanel('properties') },
        { id: 'p-meas', label: 'Measurements', checked: panelsOpen.measurements, onClick: () => onTogglePanel('measurements') },
        { id: 'p-sep1', separator: true },
        { id: 'p-reset', label: 'Reset Panel Layout', onClick: onResetLayout },
      ],
    },
    {
      id: 'program',
      label: 'Program',
      items: [
        { id: 'prog-about', label: 'About CAD Master Viewer', onClick: onShowAbout },
        ...(onShowAcknowledgements
          ? [
              {
                id: 'prog-acks',
                label: 'Open Source Acknowledgements…',
                onClick: onShowAcknowledgements,
              },
            ]
          : []),
        ...(onExitToStudio
          ? [
              { id: 'prog-sep1', separator: true },
              { id: 'prog-studio', label: 'Open Full CAD Master Studio', onClick: onExitToStudio },
            ]
          : []),
      ],
    },
    {
      id: 'help',
      label: 'Help',
      items: [
        { id: 'h-keys', label: 'Keyboard & Command Reference', onClick: onShowShortcuts },
        { id: 'h-docs', label: 'Viewer Guide', onClick: onShowGuide },
      ],
    },
  ];

  return (
    <nav
      ref={barRef}
      aria-label="Application menu bar"
      className="h-7 px-2 flex items-center gap-0.5 bg-[#0f1622] border-b border-slate-800/90 text-[12px] shrink-0 relative z-40"
    >
      {menus.map((menu) => {
        const isOpen = openMenu === menu.id;
        return (
          <div key={menu.id} className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(isOpen ? null : menu.id)}
              onMouseEnter={() => {
                if (openMenu && openMenu !== menu.id) setOpenMenu(menu.id);
              }}
              className={`h-6 px-2.5 rounded text-[11.5px] font-medium whitespace-nowrap transition-colors ${
                isOpen
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
              }`}
            >
              {menu.label}
            </button>

            {isOpen && (
              <div
                role="menu"
                className="absolute left-0 top-full mt-0.5 w-60 rounded-lg bg-[#131c2b] border border-slate-700 shadow-2xl py-1 z-50"
              >
                {menu.items.map((item) =>
                  item.separator ? (
                    <div key={item.id} className="my-1 border-t border-slate-800" />
                  ) : (
                    <button
                      key={item.id}
                      type="button"
                      role="menuitem"
                      disabled={item.disabled}
                      onClick={() => {
                        if (item.disabled) return;
                        setOpenMenu(null);
                        item.onClick?.();
                      }}
                      className={`w-full px-3 py-1.5 flex items-center justify-between gap-3 text-left text-[11.5px] transition-colors ${
                        item.disabled
                          ? 'text-slate-600 cursor-not-allowed'
                          : 'text-slate-200 hover:bg-teal-500/15 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0 truncate">
                        <span className="w-3 text-teal-300 font-bold shrink-0">
                          {item.checked ? '✓' : ''}
                        </span>
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.shortcut ? (
                        <span className="font-mono text-[10px] text-slate-500 shrink-0">
                          {item.shortcut}
                        </span>
                      ) : null}
                    </button>
                  )
                )}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
};
