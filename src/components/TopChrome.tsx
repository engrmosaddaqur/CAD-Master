import React, { useEffect, useRef, useState } from 'react';
import {
  FilePlus,
  FolderOpen,
  Save,
  SaveAll,
  Printer,
  Undo2,
  Redo2,
  Hand,
  ZoomIn,
  ZoomOut,
  Maximize2,
  ScanSearch,
  Settings,
  Monitor,
  Tablet,
  Smartphone,
  Minus,
  Square,
  X,
  Menu,
  HelpCircle,
  CheckSquare,
  Ruler,
  Eye,
  Edit3,
  Search,
  LocateFixed,
  Palette,
} from 'lucide-react';
import { CadBrandLogo } from './CadIcons';
import type { CadCommandId } from '../engine/commands';
import type { DrawingDocument } from '../engine/types';

export type WorkspacePlatformMode = 'auto' | 'desktop' | 'tablet' | 'phone';

export interface MenuItemDef {
  label: string;
  shortcut?: string;
  divider?: boolean;
  action: () => void;
}

interface TopChromeProps {
  doc: DrawingDocument;
  isDirty: boolean;
  canUndo: boolean;
  canRedo: boolean;
  activeCommand: CadCommandId | null;
  multiSelectMode: boolean;
  selectedCount: number;
  onToggleMultiSelect: () => void;
  platformMode: WorkspacePlatformMode;
  resolvedPlatform: 'desktop' | 'tablet' | 'phone';
  onChangePlatformMode: (mode: WorkspacePlatformMode) => void;
  onExecuteCommand: (cmd: CadCommandId) => void;
  onFileAction: (action: 'new' | 'templates' | 'open' | 'save' | 'saveas' | 'export_dxf' | 'export_svg' | 'export_png' | 'dwg_info' | 'print') => void;
  onEditAction: (action: 'undo' | 'redo' | 'copy_clip' | 'paste_clip' | 'select_all' | 'deselect') => void;
  onSetActiveLayer: (layerId: string) => void;
  onOpenModal: (modal: 'dimstyle' | 'print' | 'settings' | 'templates' | 'dwg_notice' | 'tool_guide' | 'about') => void;
  onTogglePanelTab: (tab: 'layers' | 'properties' | 'blocks' | 'design' | 'explorer') => void;
  onCreateBlock: () => void;
  showRightPanels: boolean;
  onToggleRightPanels: () => void;
  workspaceMode: 'edit' | 'fastview';
  onToggleWorkspaceMode: () => void;
  onOpenFind: () => void;
  onCycleBgColor: () => void;
}

export const TopChrome: React.FC<TopChromeProps> = ({
  doc,
  isDirty,
  canUndo,
  canRedo,
  activeCommand,
  multiSelectMode,
  selectedCount,
  onToggleMultiSelect,
  platformMode,
  resolvedPlatform,
  onChangePlatformMode,
  onExecuteCommand,
  onFileAction,
  onEditAction,
  onSetActiveLayer,
  onOpenModal,
  onTogglePanelTab,
  onCreateBlock,
  showRightPanels,
  onToggleRightPanels,
  workspaceMode,
  onToggleWorkspaceMode,
  onOpenFind,
  onCycleBgColor,
}) => {
  const [openMenu, setOpenMenu] = useState<{ name: string; left: number; top: number } | null>(null);
  const [phoneMenuOpen, setPhoneMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
        setPhoneMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, []);

  const openMenuAtButton = (menuName: string, btn: HTMLButtonElement) => {
    const rect = btn.getBoundingClientRect();
    const maxLeft = typeof window !== 'undefined' ? window.innerWidth - 248 : rect.left;
    setOpenMenu({
      name: menuName,
      left: Math.max(4, Math.min(rect.left, maxLeft)),
      top: rect.bottom + 2,
    });
  };

  const menus: Record<string, MenuItemDef[]> = {
    File: [
      { label: 'New .DWG Drawing (Model Space)', shortcut: 'Ctrl+N', action: () => onFileAction('new') },
      { label: 'New from Template...', action: () => onFileAction('templates') },
      { label: 'Open (.dwg, .dxf, .svg, .cadmaster)...', shortcut: 'Ctrl+O', action: () => onFileAction('open') },
      { label: 'Save Drawing', shortcut: 'Ctrl+S', divider: true, action: () => onFileAction('save') },
      { label: 'Save As (.DXF, .CADMASTER, .SVG, .PDF)...', action: () => onFileAction('saveas') },
      { label: 'Export AutoCAD .DXF...', action: () => onFileAction('export_dxf') },
      { label: 'Export Vector .SVG...', action: () => onFileAction('export_svg') },
      { label: 'Export High-Res .PNG...', action: () => onFileAction('export_png') },
      { label: 'DWG Converter & Format Center...', action: () => onFileAction('dwg_info') },
      { label: 'Plot / Export Vector PDF...', shortcut: 'Ctrl+P', divider: true, action: () => onFileAction('print') },
    ],
    Edit: [
      { label: 'Undo', shortcut: 'Ctrl+Z', action: () => onEditAction('undo') },
      { label: 'Redo', shortcut: 'Ctrl+Y', action: () => onEditAction('redo') },
      { label: 'Copy Selection', shortcut: 'Ctrl+C', divider: true, action: () => onEditAction('copy_clip') },
      { label: 'Paste', shortcut: 'Ctrl+V', action: () => onEditAction('paste_clip') },
      { label: multiSelectMode ? 'Disable Multi-Select Mode' : 'Enable Multi-Select Mode', divider: true, action: onToggleMultiSelect },
      { label: 'Select Similar Objects', shortcut: 'SS', action: () => onExecuteCommand('SELECTSIMILAR') },
      { label: 'Select All', shortcut: 'Ctrl+A', action: () => onEditAction('select_all') },
      { label: 'Deselect All', shortcut: 'Esc', action: () => onEditAction('deselect') },
    ],
    View: [
      { label: 'Pan Realtime', shortcut: 'P', action: () => onExecuteCommand('PAN') },
      { label: 'Zoom In', action: () => onExecuteCommand('ZOOM_IN') },
      { label: 'Zoom Out', action: () => onExecuteCommand('ZOOM_OUT') },
      { label: 'Zoom Extents', shortcut: 'ZE', action: () => onExecuteCommand('ZOOM_EXTENTS') },
      { label: 'Zoom Window', shortcut: 'ZW', action: () => onExecuteCommand('ZOOM_WINDOW') },
      {
        label: workspaceMode === 'fastview' ? 'Switch to CAD Edit Mode' : 'Switch to DWG FastView Mode',
        divider: true,
        action: onToggleWorkspaceMode,
      },
      { label: 'Cycle Background (Black / Slate / White)', action: onCycleBgColor },
      { label: 'Find Text in Drawing...', shortcut: 'Ctrl+F', action: onOpenFind },
      { label: 'Toggle Docking Panels', divider: true, action: onToggleRightPanels },
    ],
    Insert: [
      { label: 'Insert Block...', shortcut: 'I', action: () => onTogglePanelTab('blocks') },
      { label: 'Create Block from Selection', shortcut: 'B', action: onCreateBlock },
      { label: 'Import .DWG / .DXF / .SVG File...', action: () => onFileAction('open') },
    ],
    Format: [
      { label: 'Layer Properties Manager...', shortcut: 'LA', action: () => onTogglePanelTab('layers') },
      { label: 'Dimension Style Manager...', shortcut: 'D', action: () => onOpenModal('dimstyle') },
      { label: 'Drawing Units & Grid...', action: () => onTogglePanelTab('design') },
    ],
    Tools: [
      { label: 'Object Properties', shortcut: 'PR', action: () => onTogglePanelTab('properties') },
      { label: 'Drawing Explorer', action: () => onTogglePanelTab('explorer') },
      { label: 'Find Text...', shortcut: 'Ctrl+F', divider: true, action: onOpenFind },
      { label: 'Identify Coordinates (ID)', shortcut: 'ID', action: () => onExecuteCommand('ID') },
      { label: 'Measure Distance & Angle', shortcut: 'DI', action: () => onExecuteCommand('DIST') },
      { label: 'Measure Area & Perimeter', shortcut: 'AA', action: () => onExecuteCommand('AREA') },
      { label: 'Drafting & OSNAP Settings...', divider: true, action: () => onOpenModal('settings') },
    ],
    Draw: [
      { label: 'Line', shortcut: 'L', action: () => onExecuteCommand('LINE') },
      { label: 'Polyline', shortcut: 'PL', action: () => onExecuteCommand('PLINE') },
      { label: 'Multiline (Wall/Track)', shortcut: 'ML', action: () => onExecuteCommand('MLINE') },
      { label: 'Construction Line', shortcut: 'XL', action: () => onExecuteCommand('XLINE') },
      { label: 'Ray', action: () => onExecuteCommand('RAY') },
      { label: 'Circle', shortcut: 'C', divider: true, action: () => onExecuteCommand('CIRCLE') },
      { label: 'Arc', shortcut: 'A', action: () => onExecuteCommand('ARC') },
      { label: 'Ellipse', shortcut: 'EL', action: () => onExecuteCommand('ELLIPSE') },
      { label: 'Rectangle', shortcut: 'REC', action: () => onExecuteCommand('RECTANG') },
      { label: 'Polygon', shortcut: 'POL', action: () => onExecuteCommand('POLYGON') },
      { label: 'Spline', shortcut: 'SPL', action: () => onExecuteCommand('SPLINE') },
      { label: 'Hatch', shortcut: 'H', divider: true, action: () => onExecuteCommand('HATCH') },
      { label: 'Text', shortcut: 'T', action: () => onExecuteCommand('TEXT') },
    ],
    Modify: [
      { label: 'Move', shortcut: 'M', action: () => onExecuteCommand('MOVE') },
      { label: 'Copy', shortcut: 'CO', action: () => onExecuteCommand('COPY') },
      { label: 'Rotate', shortcut: 'RO', action: () => onExecuteCommand('ROTATE') },
      { label: 'Scale', shortcut: 'SC', action: () => onExecuteCommand('SCALE') },
      { label: 'Mirror', shortcut: 'MI', action: () => onExecuteCommand('MIRROR') },
      { label: 'Offset', shortcut: 'O', divider: true, action: () => onExecuteCommand('OFFSET') },
      { label: 'Trim', shortcut: 'TR', action: () => onExecuteCommand('TRIM') },
      { label: 'Extend', shortcut: 'EX', action: () => onExecuteCommand('EXTEND') },
      { label: 'Fillet', shortcut: 'F', action: () => onExecuteCommand('FILLET') },
      { label: 'Chamfer', shortcut: 'CHA', action: () => onExecuteCommand('CHAMFER') },
      { label: 'Explode', shortcut: 'X', divider: true, action: () => onExecuteCommand('EXPLODE') },
      { label: 'Edit Text / Dimension...', shortcut: 'ED', divider: true, action: () => onExecuteCommand('TEXTEDIT') },
      { label: 'Erase', shortcut: 'E', action: () => onExecuteCommand('ERASE') },
    ],
    Dimension: [
      { label: 'Linear', shortcut: 'DLI', action: () => onExecuteCommand('DIMLINEAR') },
      { label: 'Aligned', shortcut: 'DAL', action: () => onExecuteCommand('DIMALIGNED') },
      { label: 'Angular', shortcut: 'DAN', action: () => onExecuteCommand('DIMANGULAR') },
      { label: 'Radius', shortcut: 'DRA', action: () => onExecuteCommand('DIMRADIUS') },
      { label: 'Diameter', shortcut: 'DDI', action: () => onExecuteCommand('DIMDIAMETER') },
      { label: 'Arc Length', shortcut: 'DAR', action: () => onExecuteCommand('DIMARC') },
      { label: 'Continue', shortcut: 'DCO', action: () => onExecuteCommand('DIMCONTINUE') },
      { label: 'Baseline', shortcut: 'DBA', action: () => onExecuteCommand('DIMBASELINE') },
      { label: 'Ordinate', shortcut: 'DOR', action: () => onExecuteCommand('DIMORDINATE') },
      { label: 'Leader', shortcut: 'LE', divider: true, action: () => onExecuteCommand('LEADER') },
      { label: 'Dimension Style Manager...', shortcut: 'D', action: () => onOpenModal('dimstyle') },
    ],
    Express: [
      { label: 'Select All on Active Layer', action: () => onTogglePanelTab('explorer') },
      { label: 'Auto-Join Selected Lines', shortcut: 'J', action: () => onExecuteCommand('JOIN') },
      { label: 'Rectangular / Polar Array', shortcut: 'AR', action: () => onExecuteCommand('ARRAY') },
    ],
    Window: [
      { label: 'Desktop Classic Workspace', action: () => onChangePlatformMode('desktop') },
      { label: 'Android Tablet Workspace', action: () => onChangePlatformMode('tablet') },
      { label: 'Android Phone Workspace', action: () => onChangePlatformMode('phone') },
      { label: 'Auto-Detect Device', divider: true, action: () => onChangePlatformMode('auto') },
    ],
    Help: [
      { label: 'Toolbar & Command Usage Guide...', shortcut: 'F1', action: () => onOpenModal('tool_guide') },
      { label: 'Engineering Templates', divider: true, action: () => onOpenModal('templates') },
      { label: 'DWG / DXF Compatibility', action: () => onOpenModal('dwg_notice') },
      { label: 'About CAD MASTER', action: () => onOpenModal('about') },
    ],
  };

  const activeLayer = doc.layers.find((l) => l.id === doc.activeLayerId) || doc.layers[0];
  const isPhone = resolvedPlatform === 'phone';

  const handleWindowControl = (action: 'minimize' | 'maximize' | 'close') => {
    const api = (window as unknown as { electronAPI?: { windowControl?: (a: string) => void } }).electronAPI;
    if (api?.windowControl) {
      api.windowControl(action);
      return;
    }
    if (action === 'maximize') {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    }
  };

  if (isPhone) {
    return (
      <header className="flex items-center justify-between gap-2 px-2.5 h-11 bg-[#1b1f27] border-b border-[#343b48] shrink-0 relative" ref={menuRef}>
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setPhoneMenuOpen((v) => !v)}
            title="File, View & Workspace Menu"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded bg-[#242934] text-[#e2e8f0]"
          >
            <Menu size={17} />
          </button>
          <CadBrandLogo size={20} />
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate leading-tight">
              CAD MASTER
            </div>
            <div className="text-[10px] text-[#94a3b8] truncate leading-tight">
              {doc.metadata.filename}
              {isDirty ? '*' : ''}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onToggleWorkspaceMode}
            title={workspaceMode === 'fastview' ? 'Switch to CAD Edit Mode' : 'Switch to DWG FastView Mode'}
            className={`min-h-[34px] px-2 flex items-center gap-1 rounded text-[11px] font-semibold border ${
              workspaceMode === 'fastview'
                ? 'bg-[#22c55e]/20 border-[#22c55e] text-[#4ade80]'
                : 'bg-[#242934] border-[#384152] text-[#38bdf8]'
            }`}
          >
            {workspaceMode === 'fastview' ? <Eye size={13} /> : <Edit3 size={13} />}
            <span>{workspaceMode === 'fastview' ? 'View' : 'Edit'}</span>
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onEditAction('undo')}
            disabled={!canUndo}
            title="Undo"
            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded bg-[#242934] disabled:opacity-35 text-[#e2e8f0]"
          >
            <Undo2 size={15} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onEditAction('redo')}
            disabled={!canRedo}
            title="Redo"
            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded bg-[#242934] disabled:opacity-35 text-[#e2e8f0]"
          >
            <Redo2 size={15} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onFileAction('save')}
            title="Save"
            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded bg-[#242934] text-[#38bdf8]"
          >
            <Save size={15} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onChangePlatformMode(platformMode === 'desktop' ? 'auto' : 'desktop')}
            title="Switch to Desktop Classic Workspace"
            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded bg-[#242934] text-[#cbd5e1]"
          >
            <Monitor size={15} />
          </button>
        </div>

        {phoneMenuOpen && (
          <div className="fixed left-2 top-12 z-50 w-64 max-h-[78vh] overflow-y-auto cad-scroll bg-[#1e232d] border border-[#3c4556] rounded shadow-2xl py-1 text-xs">
            {[
              { label: 'New .DWG Drawing (Model Space)', action: () => onFileAction('new') },
              { label: 'New from Template...', action: () => onFileAction('templates') },
              { label: 'Open (.dwg / .dxf / .svg)...', action: () => onFileAction('open') },
              { label: 'Save As (Choose Format)...', action: () => onFileAction('saveas') },
              { label: 'Export AutoCAD .DXF...', action: () => onFileAction('export_dxf') },
              { label: 'Export Vector .SVG...', action: () => onFileAction('export_svg') },
              { label: 'Export High-Res .PNG...', action: () => onFileAction('export_png') },
              { label: 'DWG Converter & Formats...', action: () => onFileAction('dwg_info') },
              { label: 'Plot / Vector PDF...', action: () => onFileAction('print') },
              {
                label: workspaceMode === 'fastview' ? 'Switch to CAD Edit Mode' : 'Switch to DWG FastView Mode',
                action: onToggleWorkspaceMode,
              },
              { label: 'Find Text in Drawing (FIND)', action: onOpenFind },
              { label: 'Identify Point Coordinates (ID)', action: () => onExecuteCommand('ID') },
              { label: 'Cycle Background (Black / Slate / White)', action: onCycleBgColor },
              { label: 'Toolbar & Command Guide...', action: () => onOpenModal('tool_guide') },
              { label: multiSelectMode ? 'Multi-Select: ON (Tap to Disable)' : 'Multi-Select: OFF (Tap to Enable)', action: onToggleMultiSelect },
              { label: 'Select Similar Objects', action: () => onExecuteCommand('SELECTSIMILAR') },
              { label: 'Measure Distance (DI)', action: () => onExecuteCommand('DIST') },
              { label: 'Measure Area (AA)', action: () => onExecuteCommand('AREA') },
              { label: 'Dimension Style Manager...', action: () => onOpenModal('dimstyle') },
              { label: 'Drafting & OSNAP Settings...', action: () => onOpenModal('settings') },
              { label: 'Switch to Desktop Workspace', action: () => onChangePlatformMode('desktop') },
            ].map((item, idx) => (
              <button
                key={idx}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setPhoneMenuOpen(false);
                  item.action();
                }}
                className="w-full px-3 py-2 text-left text-[#e2e8f0] hover:bg-[#2f3848] hover:text-[#38bdf8]"
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </header>
    );
  }

  return (
    <div className="bg-[#21252e] border-b border-[#343b48] select-none shrink-0" ref={menuRef}>
      {/* A. Top Title Bar */}
      <div className="flex items-center justify-between px-2.5 h-7 bg-[#171a21] border-b border-[#2c323e] text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <CadBrandLogo size={17} />
          <span className="font-bold tracking-tight text-white whitespace-nowrap">CAD MASTER</span>
          <span className="text-[#475569]">|</span>
          <span className="text-[#cbd5e1] truncate font-medium">
            {doc.metadata.filename}
            {isDirty ? ' *' : ''}
          </span>
        </div>

        {/* Platform Preview Switcher + Desktop Window Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden sm:flex items-center bg-[#1e232c] border border-[#323947] rounded p-0.5 gap-0.5">
            {(
              [
                { mode: 'desktop' as const, icon: <Monitor size={11} />, label: 'Desktop' },
                { mode: 'tablet' as const, icon: <Tablet size={11} />, label: 'Tablet' },
                { mode: 'phone' as const, icon: <Smartphone size={11} />, label: 'Phone' },
              ]
            ).map((item) => {
              const active =
                platformMode === item.mode || (platformMode === 'auto' && resolvedPlatform === item.mode);
              return (
                <button
                  key={item.mode}
                  onClick={() => onChangePlatformMode(item.mode)}
                  title={`${item.label} Interface Mode`}
                  className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] transition-colors ${
                    active ? 'bg-[#38bdf8]/20 text-[#38bdf8]' : 'text-[#94a3b8] hover:text-white'
                  }`}
                >
                  {item.icon}
                  <span className="hidden lg:inline">{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-0.5">
            <button
              onClick={() => handleWindowControl('minimize')}
              title="Minimize"
              className="w-6 h-5 flex items-center justify-center rounded hover:bg-[#2c3340] text-[#94a3b8]"
            >
              <Minus size={12} />
            </button>
            <button
              onClick={() => handleWindowControl('maximize')}
              title="Maximize / Fullscreen"
              className="w-6 h-5 flex items-center justify-center rounded hover:bg-[#2c3340] text-[#94a3b8]"
            >
              <Square size={10} />
            </button>
            <button
              onClick={() => handleWindowControl('close')}
              title="Close Window"
              className="w-6 h-5 flex items-center justify-center rounded hover:bg-[#dc2626] text-[#94a3b8] hover:text-white"
            >
              <X size={12} />
            </button>
          </div>
        </div>
      </div>

      {/* B. Classic Menu Bar */}
      <nav className="flex items-center gap-0.5 px-2 h-6 bg-[#1e222b] border-b border-[#2e3542] text-[11.5px] overflow-x-auto cad-scroll">
        {Object.keys(menus).map((menuName) => (
          <div key={menuName} className="relative">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                if (openMenu?.name === menuName) {
                  setOpenMenu(null);
                } else {
                  openMenuAtButton(menuName, e.currentTarget);
                }
              }}
              onMouseEnter={(e) => {
                if (openMenu) openMenuAtButton(menuName, e.currentTarget);
              }}
              className={`px-2 py-0.5 rounded-sm transition-colors whitespace-nowrap ${
                openMenu?.name === menuName
                  ? 'bg-[#38bdf8]/20 text-[#38bdf8]'
                  : 'text-[#d1d6e0] hover:bg-[#2c3340] hover:text-white'
              }`}
            >
              {menuName}
            </button>
          </div>
        ))}
      </nav>

      {openMenu && menus[openMenu.name] && (
        <div
          style={{ left: openMenu.left, top: openMenu.top }}
          className="fixed z-50 w-60 bg-[#1e232d] border border-[#3c4556] rounded shadow-2xl py-1"
        >
          {menus[openMenu.name].map((item, idx) => (
            <React.Fragment key={idx}>
              {item.divider && <div className="my-1 border-t border-[#2f3644]" />}
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setOpenMenu(null);
                  item.action();
                }}
                className="w-full px-3 py-1.5 text-left text-[11.5px] text-[#e2e8f0] hover:bg-[#2f3848] hover:text-[#38bdf8] flex items-center justify-between"
              >
                <span>{item.label}</span>
                {item.shortcut && (
                  <span className="text-[10px] font-mono-cad text-[#64748b]">
                    {item.shortcut}
                  </span>
                )}
              </button>
            </React.Fragment>
          ))}
        </div>
      )}

      {/* C. Standard Toolbar */}
      <div className="flex items-center gap-1 px-2 py-1 bg-[#222731] overflow-x-auto cad-scroll">
        <StdBtn icon={<FilePlus size={14} />} title="New .DWG Drawing (Ctrl+N)" onClick={() => onFileAction('new')} />
        <StdBtn icon={<FolderOpen size={14} />} title="Open (.dwg, .dxf, .svg, .cadmaster)" onClick={() => onFileAction('open')} />
        <StdBtn icon={<Save size={14} />} title="Save Drawing (Ctrl+S)" onClick={() => onFileAction('save')} />
        <StdBtn icon={<SaveAll size={14} />} title="Save As (.DXF, .CADMASTER, .SVG, .PDF, .PNG)" onClick={() => onFileAction('saveas')} />
        <StdBtn icon={<Printer size={14} />} title="Plot / Vector PDF Export" onClick={() => onFileAction('print')} />

        <div className="w-px h-4 bg-[#363e4d] mx-1 shrink-0" />

        <StdBtn
          icon={<Undo2 size={14} />}
          title="Undo (Ctrl+Z)"
          disabled={!canUndo}
          onClick={() => onEditAction('undo')}
        />
        <StdBtn
          icon={<Redo2 size={14} />}
          title="Redo (Ctrl+Y)"
          disabled={!canRedo}
          onClick={() => onEditAction('redo')}
        />

        <div className="w-px h-4 bg-[#363e4d] mx-1 shrink-0" />

        <StdBtn
          icon={<Hand size={14} />}
          title="Pan (P)"
          active={activeCommand === 'PAN'}
          onClick={() => onExecuteCommand('PAN')}
        />
        <StdBtn icon={<ZoomIn size={14} />} title="Zoom In" onClick={() => onExecuteCommand('ZOOM_IN')} />
        <StdBtn icon={<ZoomOut size={14} />} title="Zoom Out" onClick={() => onExecuteCommand('ZOOM_OUT')} />
        <StdBtn icon={<Maximize2 size={14} />} title="Zoom Extents (ZE)" onClick={() => onExecuteCommand('ZOOM_EXTENTS')} />
        <StdBtn
          icon={<ScanSearch size={14} />}
          title="Zoom Window (ZW)"
          active={activeCommand === 'ZOOM_WINDOW'}
          onClick={() => onExecuteCommand('ZOOM_WINDOW')}
        />

        <div className="w-px h-4 bg-[#363e4d] mx-1 shrink-0" />

        {/* Multi-Select Mode & Measure Quick Tools */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMultiSelect();
          }}
          title="Multi-Select Mode (Click multiple objects to add/remove without holding Shift)"
          className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border transition-colors whitespace-nowrap shrink-0 ${
            multiSelectMode
              ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8] font-semibold'
              : 'bg-[#181b22] border-[#343b48] text-[#cbd5e1] hover:text-white'
          }`}
        >
          <CheckSquare size={12} />
          <span>Multi{selectedCount > 0 ? ` (${selectedCount})` : ''}</span>
        </button>

        <StdBtn
          icon={<Ruler size={14} />}
          title="Measure Distance & Angle (DI)"
          active={activeCommand === 'DIST'}
          onClick={() => onExecuteCommand('DIST')}
        />
        <StdBtn
          icon={<LocateFixed size={14} />}
          title="Identify Point Coordinates (ID)"
          active={activeCommand === 'ID'}
          onClick={() => onExecuteCommand('ID')}
        />
        <StdBtn
          icon={<Search size={14} />}
          title="Find Text in Drawing (Ctrl+F)"
          onClick={onOpenFind}
        />
        <StdBtn
          icon={<Palette size={14} />}
          title="Cycle Background Theme (Black / Slate / White Paper)"
          onClick={onCycleBgColor}
        />

        <div className="w-px h-4 bg-[#363e4d] mx-1 shrink-0" />

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleWorkspaceMode();
          }}
          title="Switch between DWG FastView (maximize canvas & inspect) and CAD Edit (full drafting)"
          className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border transition-colors whitespace-nowrap shrink-0 ${
            workspaceMode === 'fastview'
              ? 'bg-[#22c55e]/20 border-[#22c55e] text-[#4ade80] font-semibold'
              : 'bg-[#38bdf8]/15 border-[#38bdf8]/50 text-[#38bdf8] font-medium'
          }`}
        >
          {workspaceMode === 'fastview' ? <Eye size={12} /> : <Edit3 size={12} />}
          <span>{workspaceMode === 'fastview' ? 'FastView' : 'CAD Edit'}</span>
        </button>

        <div className="w-px h-4 bg-[#363e4d] mx-1 shrink-0" />

        {/* Quick Layer Selector */}
        <div className="flex items-center gap-1.5 bg-[#161a21] border border-[#343b48] rounded px-2 py-0.5 shrink-0">
          <span
            className="w-2.5 h-2.5 rounded-xs shrink-0"
            style={{ backgroundColor: activeLayer?.color || '#ffffff' }}
          />
          <select
            value={doc.activeLayerId}
            onChange={(e) => onSetActiveLayer(e.target.value)}
            title="Current Layer"
            className="bg-transparent text-[11px] text-[#e2e8f0] focus:outline-none max-w-[130px]"
          >
            {doc.layers.map((l) => (
              <option key={l.id} value={l.id} className="bg-[#1b1f27] text-white">
                {l.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex-1" />

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenModal('tool_guide');
          }}
          title="Toolbar & Command Usage Guide (F1)"
          className="flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border bg-[#181b22] border-[#343b48] text-[#fde68a] hover:border-[#f59e0b] whitespace-nowrap shrink-0"
        >
          <HelpCircle size={12} />
          <span>Guide</span>
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleRightPanels();
          }}
          className={`px-2 py-0.5 rounded text-[11px] border transition-colors whitespace-nowrap shrink-0 ${
            showRightPanels
              ? 'bg-[#38bdf8]/15 border-[#38bdf8]/50 text-[#38bdf8]'
              : 'bg-[#181b22] border-[#343b48] text-[#94a3b8]'
          }`}
        >
          Panels
        </button>
        <StdBtn
          icon={<Settings size={14} />}
          title="Workspace & Drafting Settings"
          onClick={() => onOpenModal('settings')}
        />
      </div>
    </div>
  );
};

const StdBtn: React.FC<{
  icon: React.ReactNode;
  title: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
}> = ({ icon, title, onClick, active, disabled }) => (
  <button
    type="button"
    onMouseDown={(e) => e.preventDefault()}
    onClick={(e) => {
      e.currentTarget.blur();
      onClick();
    }}
    disabled={disabled}
    title={title}
    className={`w-6 h-6 flex items-center justify-center rounded-sm border transition-colors shrink-0 ${
      active
        ? 'bg-[#38bdf8]/25 border-[#38bdf8] text-[#38bdf8]'
        : 'border-transparent hover:bg-[#313846] hover:border-[#434d60] text-[#cbd5e1]'
    } disabled:opacity-35 disabled:pointer-events-none`}
  >
    {icon}
  </button>
);
