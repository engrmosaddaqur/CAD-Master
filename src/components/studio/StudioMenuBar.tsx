import React, { useEffect, useRef, useState } from 'react';
import {
  CmdFileIcon,
  DwgFileIcon,
  DwtFileIcon,
  DxfFileIcon,
  LandXmlFileIcon,
  PdfFileIcon,
  SvgFileIcon,
} from './StudioFileIcons';
import {
  CmCheckIcon,
  CmCloudIcon,
  CmFitViewIcon,
  CmLayoutResetIcon,
  CmLockIcon,
  CmNewFileIcon,
  CmOpenFileIcon,
  CmPlotIcon,
  CmPrefsIcon,
  CmRedoIcon,
  CmSaveIcon,
  CmUndoIcon,
  CmUnitsIcon,
  CmUnlockIcon,
} from './StudioIcons';
import type { CadCommandId } from '../../engine/commands';
import type {
  StudioDockItemId,
  StudioDockLayoutState,
  StudioLayoutPresetId,
} from '../../engine/studioDocking';
import { STUDIO_DOCK_CATALOG } from '../../engine/studioDocking';
import type { RailToolModalId } from '../RailToolsModal';
import type { PlatformHubTab } from './StudioPlatformHub';

interface MenuEntry {
  id: string;
  label?: string;
  shortcut?: string;
  icon?: React.ReactNode;
  checked?: boolean;
  disabled?: boolean;
  separator?: boolean;
  section?: string;
  onClick?: () => void;
}

interface StudioMenuBarProps {
  canUndo: boolean;
  canRedo: boolean;
  dockLayout: StudioDockLayoutState;
  onToggleDockItem: (id: StudioDockItemId) => void;
  onApplyPreset: (preset: StudioLayoutPresetId) => void;
  onToggleLockLayout: () => void;
  onResetLayout: () => void;
  onExecuteCommand: (cmd: CadCommandId) => void;
  onUndo: () => void;
  onRedo: () => void;
  onNewFile: () => void;
  onOpenFile: () => void;
  onSaveFile: () => void;
  onSaveCmdFile: () => void;
  onSaveAsFile: () => void;
  onExportDxf: () => void;
  onExportSvg: () => void;
  onExportPdf: () => void;
  onOpenPlot: () => void;
  onOpenSettings: () => void;
  onOpenUnits: () => void;
  onOpenTemplates: () => void;
  onOpenCloudSync: () => void;
  onOpenPalette: () => void;
  onOpenCivilStudio: (tab: 'objects' | 'surfaces' | 'pipes' | 'profiles' | 'assemblies' | 'data' | 'panorama') => void;
  onOpenPlanProfileSplit: () => void;
  onOpenRailTool: (tab: RailToolModalId) => void;
  onOpenMultiViewport: () => void;
  onOpenPlatformHub: (tab: PlatformHubTab) => void;
  onOpenPhase1Viewer?: () => void;
  onSwitchClassicShell: () => void;
}

export const StudioMenuBar: React.FC<StudioMenuBarProps> = ({
  canUndo,
  canRedo,
  dockLayout,
  onToggleDockItem,
  onApplyPreset,
  onToggleLockLayout,
  onResetLayout,
  onExecuteCommand,
  onUndo,
  onRedo,
  onNewFile,
  onOpenFile,
  onSaveFile,
  onSaveCmdFile,
  onSaveAsFile,
  onExportDxf,
  onExportSvg,
  onExportPdf,
  onOpenPlot,
  onOpenSettings,
  onOpenUnits,
  onOpenTemplates,
  onOpenCloudSync,
  onOpenPalette,
  onOpenCivilStudio,
  onOpenPlanProfileSplit,
  onOpenRailTool,
  onOpenMultiViewport,
  onOpenPlatformHub,
  onOpenPhase1Viewer,
  onSwitchClassicShell,
}) => {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocDown = (e: MouseEvent) => {
      if (openMenu && barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    window.addEventListener('mousedown', onDocDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDocDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [openMenu]);

  const toolbarItems = STUDIO_DOCK_CATALOG.filter((m) => m.kind === 'toolbar');
  const panelItems = STUDIO_DOCK_CATALOG.filter((m) => m.kind !== 'toolbar');

  const menus: Array<{ id: string; label: string; items: MenuEntry[] }> = [
    {
      id: 'file',
      label: 'File',
      items: [
        { id: 'f-new', label: 'New Drawing (.dwg)', shortcut: 'Ctrl+N', icon: <CmNewFileIcon size={14} />, onClick: onNewFile },
        { id: 'f-tpl', label: 'Templates...', icon: <DwtFileIcon size={15} />, onClick: onOpenTemplates },
        { id: 'f-open', label: 'Open / Import...', shortcut: 'Ctrl+O', icon: <CmOpenFileIcon size={14} />, onClick: onOpenFile },
        { id: 'sep-f1', separator: true },
        { id: 'f-save', label: 'Save (.dwg Default)', shortcut: 'Ctrl+S', icon: <DwgFileIcon size={15} />, onClick: onSaveFile },
        { id: 'f-cmd', label: 'Save as CAD MASTER (.cmd)', icon: <CmdFileIcon size={15} />, onClick: onSaveCmdFile },
        { id: 'f-saveas', label: 'Save As...', icon: <CmSaveIcon size={14} />, onClick: onSaveAsFile },
        { id: 'sep-f2', separator: true },
        { id: 'f-dxf', label: 'Export DXF', icon: <DxfFileIcon size={15} />, onClick: onExportDxf },
        { id: 'f-svg', label: 'Export SVG', icon: <SvgFileIcon size={15} />, onClick: onExportSvg },
        { id: 'f-pdf', label: 'Export PDF', icon: <PdfFileIcon size={15} />, onClick: onExportPdf },
        { id: 'f-xml', label: 'LandXML / DXF Exchange', icon: <LandXmlFileIcon size={15} />, onClick: () => onOpenCivilStudio('data') },
        { id: 'f-plot', label: 'Plot & Batch Book...', shortcut: 'Ctrl+P', icon: <CmPlotIcon size={14} />, onClick: onOpenPlot },
        { id: 'sep-f3', separator: true },
        { id: 'f-units', label: 'Drawing Units', icon: <CmUnitsIcon size={14} />, onClick: onOpenUnits },
        { id: 'f-cloud', label: 'Cloud Sync', icon: <CmCloudIcon size={14} />, onClick: onOpenCloudSync },
        { id: 'f-prefs', label: 'Studio Preferences', icon: <CmPrefsIcon size={14} />, onClick: onOpenSettings },
      ],
    },
    {
      id: 'edit',
      label: 'Edit',
      items: [
        { id: 'e-undo', label: 'Undo', shortcut: 'Ctrl+Z', disabled: !canUndo, icon: <CmUndoIcon size={14} />, onClick: onUndo },
        { id: 'e-redo', label: 'Redo', shortcut: 'Ctrl+Y', disabled: !canRedo, icon: <CmRedoIcon size={14} />, onClick: onRedo },
        { id: 'sep-e1', separator: true },
        { id: 'e-qsel', label: 'Quick Select', onClick: () => onExecuteCommand('QSELECT') },
        { id: 'e-sim', label: 'Select Similar', onClick: () => onExecuteCommand('SELECTSIMILAR') },
        { id: 'e-filter', label: 'Selection Filter', onClick: () => onExecuteCommand('FILTER') },
        { id: 'sep-e2', separator: true },
        { id: 'e-overkill', label: 'Clean Duplicate Geometry', onClick: () => onExecuteCommand('OVERKILL') },
        { id: 'e-flatten', label: 'Flatten Z Elevation', onClick: () => onExecuteCommand('FLATTEN') },
        { id: 'e-diff', label: 'Drawing Diff & Revisions', onClick: () => onOpenPlatformHub('diff') },
      ],
    },
    {
      id: 'view',
      label: 'View',
      items: [
        { id: 'v-ext', label: 'Zoom Extents', shortcut: 'ZE', icon: <CmFitViewIcon size={14} />, onClick: () => onExecuteCommand('ZOOM_EXTENTS') },
        { id: 'v-win', label: 'Zoom Window', shortcut: 'ZW', onClick: () => onExecuteCommand('ZOOM_WINDOW') },
        { id: 'v-pan', label: 'Pan View', shortcut: 'P', onClick: () => onExecuteCommand('PAN') },
        { id: 'sep-v1', separator: true },
        { id: 'v-vp', label: 'Multi-Viewport Layout', onClick: onOpenMultiViewport },
        { id: 'v-split', label: 'Plan & Profile Split View', onClick: onOpenPlanProfileSplit },
        { id: 'sep-v2', separator: true },
        { id: 'v-perf', label: 'Performance & WebGL2 Hub', onClick: () => onOpenPlatformHub('performance') },
        { id: 'v-store', label: 'IndexedDB & .cmd v2 Storage', onClick: () => onOpenPlatformHub('storage') },
        ...(onOpenPhase1Viewer
          ? [
              { id: 'sep-v3', separator: true },
              { id: 'v-phase1', label: 'CAD Master 2D Viewer (Read-Only)', onClick: onOpenPhase1Viewer },
            ]
          : []),
      ],
    },
    {
      id: 'draw',
      label: 'Draw',
      items: [
        { id: 'd-line', label: 'Line', shortcut: 'L', onClick: () => onExecuteCommand('LINE') },
        { id: 'd-pline', label: 'Polyline', shortcut: 'PL', onClick: () => onExecuteCommand('PLINE') },
        { id: 'd-rect', label: 'Rectangle', shortcut: 'REC', onClick: () => onExecuteCommand('RECTANG') },
        { id: 'd-circle', label: 'Circle', shortcut: 'C', onClick: () => onExecuteCommand('CIRCLE') },
        { id: 'd-arc', label: 'Arc', shortcut: 'A', onClick: () => onExecuteCommand('ARC') },
        { id: 'd-poly', label: 'Polygon', shortcut: 'POL', onClick: () => onExecuteCommand('POLYGON') },
        { id: 'd-ell', label: 'Ellipse', shortcut: 'EL', onClick: () => onExecuteCommand('ELLIPSE') },
        { id: 'd-spl', label: 'Spline Curve', shortcut: 'SPL', onClick: () => onExecuteCommand('SPLINE') },
        { id: 'sep-d1', separator: true },
        { id: 'd-pt', label: 'Point', shortcut: 'PO', onClick: () => onExecuteCommand('POINT') },
        { id: 'd-ray', label: 'Ray', onClick: () => onExecuteCommand('RAY') },
        { id: 'd-xline', label: 'Construction Line', shortcut: 'XL', onClick: () => onExecuteCommand('XLINE') },
        { id: 'sep-d2', separator: true },
        { id: 'd-hatch', label: 'Hatch Fill', shortcut: 'H', onClick: () => onExecuteCommand('HATCH') },
        { id: 'd-rev', label: 'Revision Cloud', onClick: () => onExecuteCommand('REVCLOUD') },
      ],
    },
    {
      id: 'modify',
      label: 'Modify',
      items: [
        { id: 'm-move', label: 'Move', shortcut: 'M', onClick: () => onExecuteCommand('MOVE') },
        { id: 'm-copy', label: 'Copy', shortcut: 'CO', onClick: () => onExecuteCommand('COPY') },
        { id: 'm-rot', label: 'Rotate', shortcut: 'RO', onClick: () => onExecuteCommand('ROTATE') },
        { id: 'm-sc', label: 'Scale', shortcut: 'SC', onClick: () => onExecuteCommand('SCALE') },
        { id: 'm-mi', label: 'Mirror', shortcut: 'MI', onClick: () => onExecuteCommand('MIRROR') },
        { id: 'm-str', label: 'Stretch', shortcut: 'S', onClick: () => onExecuteCommand('STRETCH') },
        { id: 'm-off', label: 'Offset', shortcut: 'O', onClick: () => onExecuteCommand('OFFSET') },
        { id: 'sep-m1', separator: true },
        { id: 'm-tr', label: 'Trim', shortcut: 'TR', onClick: () => onExecuteCommand('TRIM') },
        { id: 'm-ex', label: 'Extend', shortcut: 'EX', onClick: () => onExecuteCommand('EXTEND') },
        { id: 'm-fil', label: 'Fillet', shortcut: 'F', onClick: () => onExecuteCommand('FILLET') },
        { id: 'm-cha', label: 'Chamfer', shortcut: 'CHA', onClick: () => onExecuteCommand('CHAMFER') },
        { id: 'm-join', label: 'Join', shortcut: 'J', onClick: () => onExecuteCommand('JOIN') },
        { id: 'm-exp', label: 'Explode', shortcut: 'X', onClick: () => onExecuteCommand('EXPLODE') },
        { id: 'sep-m2', separator: true },
        { id: 'm-erase', label: 'Erase', shortcut: 'E', onClick: () => onExecuteCommand('ERASE') },
      ],
    },
    {
      id: 'annotate',
      label: 'Annotate',
      items: [
        { id: 'a-mt', label: 'Multiline Text', shortcut: 'MT', onClick: () => onExecuteCommand('MTEXT') },
        { id: 'a-dt', label: 'Single Line Text', shortcut: 'DT', onClick: () => onExecuteCommand('TEXT') },
        { id: 'sep-a1', separator: true },
        { id: 'a-dli', label: 'Linear Dimension', shortcut: 'DLI', onClick: () => onExecuteCommand('DIMLINEAR') },
        { id: 'a-dal', label: 'Aligned Dimension', shortcut: 'DAL', onClick: () => onExecuteCommand('DIMALIGNED') },
        { id: 'a-dra', label: 'Radius Dimension', shortcut: 'DRA', onClick: () => onExecuteCommand('DIMRADIUS') },
        { id: 'a-dan', label: 'Angular Dimension', shortcut: 'DAN', onClick: () => onExecuteCommand('DIMANGULAR') },
        { id: 'sep-a2', separator: true },
        { id: 'a-mld', label: 'Multileader Callout', shortcut: 'MLD', onClick: () => onExecuteCommand('MLEADER') },
        { id: 'a-tbl', label: 'Insert Table', shortcut: 'TB', onClick: () => onExecuteCommand('TABLE') },
        { id: 'a-dist', label: 'Measure Distance', shortcut: 'DI', onClick: () => onExecuteCommand('DIST') },
        { id: 'a-area', label: 'Measure Area', shortcut: 'AA', onClick: () => onExecuteCommand('AREA') },
      ],
    },
    {
      id: 'engineering',
      label: 'Engineering',
      items: [
        { id: 'sec-civ', section: 'Civil & Corridor' },
        { id: 'eng-aln', label: 'Horizontal Alignment', shortcut: 'ALN', onClick: () => onExecuteCommand('CIVILALIGNMENT') },
        { id: 'eng-prof', label: 'Vertical Profile', shortcut: 'PROF', onClick: () => onExecuteCommand('CIVILPROFILE') },
        { id: 'eng-tin', label: 'TIN Surface & Contours', onClick: () => onExecuteCommand('TIN_SURFACE') },
        { id: 'eng-surf', label: 'Surfaces & Volumes', onClick: () => onOpenCivilStudio('surfaces') },
        { id: 'eng-pipe', label: 'Pipe Networks', onClick: () => onOpenCivilStudio('pipes') },
        { id: 'sec-rail', section: 'Railway Engineering' },
        { id: 'eng-cant', label: 'Cant Editor & Diagram', onClick: () => onOpenRailTool('cant_editor') },
        { id: 'eng-turn', label: 'Turnout & Crossover Catalog', onClick: () => onOpenRailTool('turnout_catalog') },
        { id: 'eng-reg', label: 'Horizontal Regression', onClick: () => onOpenRailTool('regression') },
        { id: 'eng-spir', label: 'Clothoid Spiral Designer', onClick: () => onOpenPlatformHub('spiral') },
        { id: 'sec-3d', section: '3D & GIS' },
        { id: 'eng-box', label: '3D Box Solid', onClick: () => onExecuteCommand('BOX') },
        { id: 'eng-site', label: 'Generate Sample 3D Site', onClick: () => onExecuteCommand('SAMPLE_WORLD3D') },
        { id: 'eng-crs', label: 'CRS / UTM / BTM & GeoJSON', onClick: () => onOpenPlatformHub('crs') },
      ],
    },
    {
      id: 'window',
      label: 'Window',
      items: [
        { id: 'sec-tb', section: 'Individual Toolbars' },
        ...toolbarItems.map((tb) => ({
          id: `win-${tb.id}`,
          label: tb.title,
          shortcut: dockLayout.items[tb.id].dock.toUpperCase(),
          checked: dockLayout.items[tb.id].visible,
          onClick: () => onToggleDockItem(tb.id),
        })),
        { id: 'sec-pan', section: 'Panels & Palettes' },
        ...panelItems.map((p) => ({
          id: `win-${p.id}`,
          label: p.title,
          shortcut: dockLayout.items[p.id].dock.toUpperCase(),
          checked: dockLayout.items[p.id].visible,
          onClick: () => onToggleDockItem(p.id),
        })),
        { id: 'sec-lay', section: 'Workspace Layout' },
        {
          id: 'pre-def',
          label: 'Preset: Studio Balanced',
          checked: dockLayout.activePreset === 'default',
          onClick: () => onApplyPreset('default'),
        },
        {
          id: 'pre-min',
          label: 'Preset: Focus Canvas',
          checked: dockLayout.activePreset === 'minimal',
          onClick: () => onApplyPreset('minimal'),
        },
        {
          id: 'pre-eng',
          label: 'Preset: Engineering Suite',
          checked: dockLayout.activePreset === 'engineering',
          onClick: () => onApplyPreset('engineering'),
        },
        {
          id: 'pre-flt',
          label: 'Preset: Floating Palettes',
          checked: dockLayout.activePreset === 'floating',
          onClick: () => onApplyPreset('floating'),
        },
        { id: 'sep-w1', separator: true },
        {
          id: 'win-lock',
          label: dockLayout.locked ? 'Unlock Docking Layout' : 'Lock Docking Layout',
          icon: dockLayout.locked ? <CmUnlockIcon size={13} /> : <CmLockIcon size={13} />,
          onClick: onToggleLockLayout,
        },
        {
          id: 'win-reset',
          label: 'Reset Layout to Default',
          icon: <CmLayoutResetIcon size={13} />,
          onClick: onResetLayout,
        },
      ],
    },
    {
      id: 'help',
      label: 'Help',
      items: [
        { id: 'h-pal', label: 'Search Commands...', shortcut: 'Ctrl+K', onClick: onOpenPalette },
        { id: 'h-mac', label: 'Shortcuts & Macros', onClick: () => onOpenPlatformHub('macros') },
        { id: 'h-hub', label: 'Platform Hub', onClick: () => onOpenPlatformHub('performance') },
        { id: 'sep-h1', separator: true },
        { id: 'h-cls', label: 'Switch to Classic Shell', onClick: onSwitchClassicShell },
      ],
    },
  ];

  return (
    <div
      ref={barRef}
      role="menubar"
      aria-label="Application Menu Bar"
      className="relative z-40 h-7 px-2 flex items-center justify-between bg-[var(--cm-surface-solid)] border-b border-[var(--cm-border)] text-[var(--cm-text)] shrink-0 select-none"
    >
      <div className="flex items-center gap-0.5 overflow-x-auto no-scrollbar">
        {menus.map((menu) => {
          const isOpen = openMenu === menu.id;
          return (
            <div key={menu.id} className="relative shrink-0">
              <button
                type="button"
                role="menuitem"
                aria-expanded={isOpen}
                onMouseEnter={() => {
                  if (openMenu && openMenu !== menu.id) setOpenMenu(menu.id);
                }}
                onClick={() => setOpenMenu((prev) => (prev === menu.id ? null : menu.id))}
                className={`h-6 px-2 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap ${
                  isOpen
                    ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-accent)]'
                    : 'text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
                }`}
              >
                {menu.label}
              </button>

              {isOpen && (
                <div className="cad-anim-menu fixed sm:absolute left-2 sm:left-0 top-auto mt-1 w-64 max-h-[75vh] overflow-y-auto cad-scroll rounded-xl border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] shadow-[var(--cm-shadow)] p-1.5 z-[140]">
                  {menu.items.map((item) => {
                    if (item.separator) {
                      return <div key={item.id} className="h-px bg-[var(--cm-border)] my-1" />;
                    }
                    if (item.section) {
                      return (
                        <div
                          key={item.id}
                          className="px-2 pt-1.5 pb-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--cm-text-subtle)]"
                        >
                          {item.section}
                        </div>
                      );
                    }
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={item.disabled}
                        onClick={() => {
                          if (item.disabled) return;
                          setOpenMenu(null);
                          item.onClick?.();
                        }}
                        className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md text-[11.5px] text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] disabled:opacity-40 transition-colors whitespace-nowrap"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span className="w-4 flex items-center justify-center shrink-0 text-[var(--cm-text-muted)]">
                            {item.checked !== undefined ? (
                              item.checked ? (
                                <CmCheckIcon size={12} className="text-[var(--cm-accent)]" />
                              ) : null
                            ) : (
                              item.icon || null
                            )}
                          </span>
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.shortcut && (
                          <span className="font-mono-cad text-[9.5px] text-[var(--cm-text-subtle)] shrink-0">
                            {item.shortcut}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Right quiet layout lock / reset quick controls */}
      <div className="hidden md:flex items-center gap-1 shrink-0 pl-2">
        <button
          type="button"
          onClick={onToggleLockLayout}
          title={dockLayout.locked ? 'Unlock dock layout' : 'Lock dock layout'}
          className={`h-5 px-1.5 rounded text-[10.5px] flex items-center gap-1 transition-colors ${
            dockLayout.locked
              ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-accent)] font-medium'
              : 'text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
          }`}
        >
          {dockLayout.locked ? <CmLockIcon size={11} /> : <CmUnlockIcon size={11} />}
          <span>{dockLayout.locked ? 'Locked' : 'Docking'}</span>
        </button>
        <button
          type="button"
          onClick={onResetLayout}
          title="Reset toolbars and panels to default layout"
          className="h-5 px-1.5 rounded text-[10.5px] text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] flex items-center gap-1 transition-colors"
        >
          <CmLayoutResetIcon size={11} />
          <span>Reset</span>
        </button>
      </div>
    </div>
  );
};
