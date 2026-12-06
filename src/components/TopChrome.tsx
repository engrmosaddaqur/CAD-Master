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
  ChevronRight,
  Copy,
  Scissors,
  ClipboardPaste,
  Layers,
  Box,
  Sliders,
  Info,
  Download,
  RefreshCw,
  Grid,
  Compass,
  PenTool,
  Wrench,
  FileText,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { CadBrandLogo, CadToolIcon } from './CadIcons';
import type { CadCommandId } from '../engine/commands';
import type { DrawingDocument } from '../engine/types';

export type WorkspacePlatformMode = 'auto' | 'desktop' | 'tablet' | 'phone';

export interface MenuItemDef {
  label: string;
  shortcut?: string;
  divider?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  action?: () => void;
  submenu?: MenuItemDef[];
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
  onFileAction: (
    action:
      | 'new'
      | 'new_dwg'
      | 'templates'
      | 'open'
      | 'close_tab'
      | 'save'
      | 'saveas'
      | 'export_dxf'
      | 'export_svg'
      | 'export_png'
      | 'dwg_info'
      | 'print'
  ) => void;
  onEditAction: (action: 'undo' | 'redo' | 'cut_clip' | 'copy_clip' | 'paste_clip' | 'select_all' | 'deselect') => void;
  onSetActiveLayer: (layerId: string) => void;
  onOpenModal: (modal: 'dimstyle' | 'units' | 'print' | 'settings' | 'templates' | 'dwg_notice' | 'tool_guide' | 'about' | 'toolbar_customize') => void;
  onTogglePanelTab: (tab: 'layers' | 'properties' | 'blocks' | 'design' | 'explorer') => void;
  onCreateBlock: () => void;
  showRightPanels: boolean;
  onToggleRightPanels: () => void;
  workspaceMode: 'edit' | 'fastview';
  onToggleWorkspaceMode: () => void;
  onOpenFind: () => void;
  onCycleBgColor: () => void;
  isModelSpace?: boolean;
  onToggleModelPaper?: () => void;
  onCustomizeToolbar?: (tab: 'draw' | 'modify' | 'dimension') => void;
  toolbarVisibility?: { draw: boolean; modify: boolean; dimension: boolean };
  onToggleToolbarVisibility?: (tab: 'draw' | 'modify' | 'dimension') => void;
  onShowAllToolbars?: () => void;
  onResetToolbars?: () => void;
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
  isModelSpace = true,
  onToggleModelPaper,
  onCustomizeToolbar,
  toolbarVisibility,
  onToggleToolbarVisibility,
  onShowAllToolbars,
  onResetToolbars,
}) => {
  const [openMenu, setOpenMenu] = useState<{ name: string; left: number; top: number } | null>(null);
  const [openSubIdx, setOpenSubIdx] = useState<number | null>(null);
  const [phoneMenuOpen, setPhoneMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
        setOpenSubIdx(null);
        setPhoneMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setOpenSubIdx(null);
        setPhoneMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const openMenuAtButton = (menuName: string, btn: HTMLButtonElement) => {
    const rect = btn.getBoundingClientRect();
    const maxLeft = typeof window !== 'undefined' ? window.innerWidth - 248 : rect.left;
    setOpenMenu({
      name: menuName,
      left: Math.max(4, Math.min(rect.left, maxLeft)),
      top: rect.bottom + 1,
    });
    setOpenSubIdx(null);
  };

  const menus: Record<string, MenuItemDef[]> = {
    File: [
      { label: 'New Drawing', shortcut: 'Ctrl+N', icon: <FilePlus size={13} />, action: () => onFileAction('new_dwg') },
      { label: 'New Blank Metric', icon: <FileText size={13} />, action: () => onFileAction('new') },
      { label: 'New from Template...', icon: <Grid size={13} />, action: () => onFileAction('templates') },
      { label: 'Open...', shortcut: 'Ctrl+O', icon: <FolderOpen size={13} />, action: () => onFileAction('open') },
      { label: 'Close Drawing', shortcut: 'Ctrl+W', icon: <X size={13} />, action: () => onFileAction('close_tab') },
      { label: 'Save', shortcut: 'Ctrl+S', divider: true, icon: <Save size={13} />, action: () => onFileAction('save') },
      { label: 'Save As...', shortcut: 'Ctrl+Shift+S', icon: <SaveAll size={13} />, action: () => onFileAction('saveas') },
      {
        label: 'Export',
        icon: <Download size={13} />,
        submenu: [
          { label: 'AutoCAD .DXF...', action: () => onFileAction('export_dxf') },
          { label: 'Vector .SVG...', action: () => onFileAction('export_svg') },
          { label: 'High-Res .PNG...', action: () => onFileAction('export_png') },
        ],
      },
      { label: 'DWG Converter & Formats...', icon: <RefreshCw size={13} />, action: () => onFileAction('dwg_info') },
      { label: 'Plot / Vector PDF...', shortcut: 'Ctrl+P', divider: true, icon: <Printer size={13} />, action: () => onFileAction('print') },
    ],
    Edit: [
      { label: 'Undo', shortcut: 'Ctrl+Z', disabled: !canUndo, icon: <Undo2 size={13} />, action: () => onEditAction('undo') },
      { label: 'Redo', shortcut: 'Ctrl+Y', disabled: !canRedo, icon: <Redo2 size={13} />, action: () => onEditAction('redo') },
      { label: 'Cut', shortcut: 'Ctrl+X', divider: true, disabled: selectedCount === 0, icon: <Scissors size={13} />, action: () => onEditAction('cut_clip') },
      { label: 'Copy', shortcut: 'Ctrl+C', disabled: selectedCount === 0, icon: <Copy size={13} />, action: () => onEditAction('copy_clip') },
      { label: 'Paste', shortcut: 'Ctrl+V', icon: <ClipboardPaste size={13} />, action: () => onEditAction('paste_clip') },
      { label: 'Select All', shortcut: 'Ctrl+A', divider: true, icon: <CheckSquare size={13} />, action: () => onEditAction('select_all') },
      { label: 'Select Similar', shortcut: 'SS', icon: <ScanSearch size={13} />, action: () => onExecuteCommand('SELECTSIMILAR') },
      { label: 'Select Previous', shortcut: 'PREV', icon: <Undo2 size={13} />, action: () => onExecuteCommand('SELECTPREV') },
      { label: 'Invert Selection', shortcut: 'INVERT', icon: <RefreshCw size={13} />, action: () => onExecuteCommand('INVERTSELECT') },
      { label: 'Fence Select', shortcut: 'FS', icon: <Compass size={13} />, action: () => onExecuteCommand('FENCE') },
      { label: 'Quick Select...', shortcut: 'QS', icon: <Sliders size={13} />, action: () => onExecuteCommand('QSELECT') },
      { label: 'Deselect All', shortcut: 'Esc', action: () => onEditAction('deselect') },
      {
        label: multiSelectMode ? 'Auto Multi-Select: ON' : 'Auto Multi-Select: OFF',
        divider: true,
        icon: <CheckSquare size={13} />,
        action: onToggleMultiSelect,
      },
      { label: 'Find Text...', shortcut: 'Ctrl+F', icon: <Search size={13} />, action: onOpenFind },
    ],
    View: [
      { label: 'Regen / Fit Extents', shortcut: 'ZE', icon: <RefreshCw size={13} />, action: () => onExecuteCommand('ZOOM_EXTENTS') },
      {
        label: 'Zoom',
        divider: true,
        icon: <ZoomIn size={13} />,
        submenu: [
          { label: 'Zoom Extents', shortcut: 'ZE', icon: <Maximize2 size={13} />, action: () => onExecuteCommand('ZOOM_EXTENTS') },
          { label: 'Zoom Window', shortcut: 'ZW', icon: <ScanSearch size={13} />, action: () => onExecuteCommand('ZOOM_WINDOW') },
          { label: 'Zoom In', icon: <ZoomIn size={13} />, action: () => onExecuteCommand('ZOOM_IN') },
          { label: 'Zoom Out', icon: <ZoomOut size={13} />, action: () => onExecuteCommand('ZOOM_OUT') },
        ],
      },
      { label: 'Pan Realtime', shortcut: 'P', icon: <Hand size={13} />, action: () => onExecuteCommand('PAN') },
      {
        label: isModelSpace ? 'Switch to Paper Space (Layout)' : 'Switch to Model Space',
        divider: true,
        icon: <Monitor size={13} />,
        action: () => onToggleModelPaper?.(),
      },
      {
        label: workspaceMode === 'fastview' ? 'Clean Screen: FastView ON' : 'DWG FastView Mode',
        icon: <Eye size={13} />,
        action: onToggleWorkspaceMode,
      },
      { label: 'Cycle Background Theme', icon: <Palette size={13} />, action: onCycleBgColor },
      { label: 'Find Text in Drawing...', shortcut: 'Ctrl+F', divider: true, icon: <Search size={13} />, action: onOpenFind },
      { label: 'Customize Toolbars (Draw / Modify / Dim)...', icon: <Wrench size={13} />, action: () => onOpenModal('toolbar_customize') },
      { label: showRightPanels ? 'Hide Docking Palettes' : 'Show Docking Palettes', icon: <Sliders size={13} />, action: onToggleRightPanels },
    ],
    Insert: [
      { label: 'Block...', shortcut: 'I', icon: <Box size={13} />, action: () => onTogglePanelTab('blocks') },
      { label: 'Create Block...', shortcut: 'B', icon: <CadToolIcon command="BLOCK" size={13} />, action: onCreateBlock },
      { label: 'Import .DWG / .DXF / .SVG...', divider: true, icon: <FolderOpen size={13} />, action: () => onFileAction('open') },
    ],
    Format: [
      { label: 'Layer...', shortcut: 'LA', icon: <Layers size={13} />, action: () => onTogglePanelTab('layers') },
      { label: 'Dimension Style...', shortcut: 'D', icon: <Ruler size={13} />, action: () => onOpenModal('dimstyle') },
      { label: 'Drawing Units...', shortcut: 'UN', divider: true, icon: <Compass size={13} />, action: () => onOpenModal('units') },
      { label: 'Design & Grid Setup...', icon: <Grid size={13} />, action: () => onTogglePanelTab('design') },
      { label: 'Drafting & Snap Settings...', icon: <Settings size={13} />, action: () => onOpenModal('settings') },
    ],
    Tools: [
      {
        label: 'Palettes',
        icon: <Sliders size={13} />,
        submenu: [
          { label: 'Properties', shortcut: 'PR', icon: <Sliders size={13} />, action: () => onTogglePanelTab('properties') },
          { label: 'Layer Properties Manager', shortcut: 'LA', icon: <Layers size={13} />, action: () => onTogglePanelTab('layers') },
          { label: 'Blocks Palette', shortcut: 'I', icon: <Box size={13} />, action: () => onTogglePanelTab('blocks') },
          { label: 'Design & Units', icon: <Compass size={13} />, action: () => onTogglePanelTab('design') },
          { label: 'Drawing Explorer', icon: <Search size={13} />, action: () => onTogglePanelTab('explorer') },
        ],
      },
      {
        label: 'Inquiry',
        divider: true,
        icon: <Ruler size={13} />,
        submenu: [
          { label: 'Distance', shortcut: 'DI', icon: <Ruler size={13} />, action: () => onExecuteCommand('DIST') },
          { label: 'Area', shortcut: 'AA', icon: <CadToolIcon command="BOUNDARY" size={13} />, action: () => onExecuteCommand('AREA') },
          { label: 'ID Point', shortcut: 'ID', icon: <LocateFixed size={13} />, action: () => onExecuteCommand('ID') },
        ],
      },
      { label: 'Find & Replace Text...', shortcut: 'Ctrl+F', divider: true, icon: <Search size={13} />, action: onOpenFind },
      { label: 'Customize Toolbars (Draw / Modify / Dim)...', icon: <Wrench size={13} />, action: () => onOpenModal('toolbar_customize') },
      { label: 'Drafting Settings (OSNAP / Grid)...', icon: <Settings size={13} />, action: () => onOpenModal('settings') },
    ],
    Draw: [
      { label: 'Line', shortcut: 'L', icon: <CadToolIcon command="LINE" size={13} />, action: () => onExecuteCommand('LINE') },
      { label: 'Ray', icon: <CadToolIcon command="RAY" size={13} />, action: () => onExecuteCommand('RAY') },
      { label: 'Construction Line', shortcut: 'XL', icon: <CadToolIcon command="XLINE" size={13} />, action: () => onExecuteCommand('XLINE') },
      { label: 'Multiline', shortcut: 'ML', icon: <CadToolIcon command="MLINE" size={13} />, action: () => onExecuteCommand('MLINE') },
      { label: 'Polyline', shortcut: 'PL', icon: <CadToolIcon command="PLINE" size={13} />, action: () => onExecuteCommand('PLINE') },
      { label: 'Polygon', shortcut: 'POL', divider: true, icon: <CadToolIcon command="POLYGON" size={13} />, action: () => onExecuteCommand('POLYGON') },
      { label: 'Rectangle', shortcut: 'REC', icon: <CadToolIcon command="RECTANG" size={13} />, action: () => onExecuteCommand('RECTANG') },
      { label: 'Arc', shortcut: 'A', icon: <CadToolIcon command="ARC" size={13} />, action: () => onExecuteCommand('ARC') },
      { label: 'Circle', shortcut: 'C', icon: <CadToolIcon command="CIRCLE" size={13} />, action: () => onExecuteCommand('CIRCLE') },
      { label: 'Spline', shortcut: 'SPL', icon: <CadToolIcon command="SPLINE" size={13} />, action: () => onExecuteCommand('SPLINE') },
      { label: 'Ellipse', shortcut: 'EL', icon: <CadToolIcon command="ELLIPSE" size={13} />, action: () => onExecuteCommand('ELLIPSE') },
      {
        label: 'Block',
        divider: true,
        icon: <Box size={13} />,
        submenu: [
          { label: 'Make Block...', shortcut: 'B', icon: <CadToolIcon command="BLOCK" size={13} />, action: onCreateBlock },
          { label: 'Insert Block...', shortcut: 'I', icon: <Box size={13} />, action: () => onTogglePanelTab('blocks') },
        ],
      },
      { label: 'Point', shortcut: 'PO', icon: <CadToolIcon command="POINT" size={13} />, action: () => onExecuteCommand('POINT') },
      { label: 'Hatch...', shortcut: 'H', icon: <CadToolIcon command="HATCH" size={13} />, action: () => onExecuteCommand('HATCH') },
      { label: 'Boundary...', shortcut: 'BO', icon: <CadToolIcon command="BOUNDARY" size={13} />, action: () => onExecuteCommand('BOUNDARY') },
      { label: 'Single Line Text', shortcut: 'T', divider: true, icon: <CadToolIcon command="TEXT" size={13} />, action: () => onExecuteCommand('TEXT') },
      { label: 'Multiline Text', shortcut: 'MT', icon: <CadToolIcon command="MTEXT" size={13} />, action: () => onExecuteCommand('MTEXT') },
    ],
    Dimension: [
      { label: 'Linear', shortcut: 'DLI', icon: <CadToolIcon command="DIMLINEAR" size={13} />, action: () => onExecuteCommand('DIMLINEAR') },
      { label: 'Aligned', shortcut: 'DAL', icon: <CadToolIcon command="DIMALIGNED" size={13} />, action: () => onExecuteCommand('DIMALIGNED') },
      { label: 'Arc Length', shortcut: 'DAR', icon: <CadToolIcon command="DIMARC" size={13} />, action: () => onExecuteCommand('DIMARC') },
      { label: 'Ordinate', shortcut: 'DOR', icon: <CadToolIcon command="DIMORDINATE" size={13} />, action: () => onExecuteCommand('DIMORDINATE') },
      { label: 'Radius', shortcut: 'DRA', divider: true, icon: <CadToolIcon command="DIMRADIUS" size={13} />, action: () => onExecuteCommand('DIMRADIUS') },
      { label: 'Diameter', shortcut: 'DDI', icon: <CadToolIcon command="DIMDIAMETER" size={13} />, action: () => onExecuteCommand('DIMDIAMETER') },
      { label: 'Angular', shortcut: 'DAN', icon: <CadToolIcon command="DIMANGULAR" size={13} />, action: () => onExecuteCommand('DIMANGULAR') },
      { label: 'Baseline', shortcut: 'DBA', divider: true, icon: <CadToolIcon command="DIMBASELINE" size={13} />, action: () => onExecuteCommand('DIMBASELINE') },
      { label: 'Continue', shortcut: 'DCO', icon: <CadToolIcon command="DIMCONTINUE" size={13} />, action: () => onExecuteCommand('DIMCONTINUE') },
      { label: 'Leader', shortcut: 'LE', divider: true, icon: <CadToolIcon command="LEADER" size={13} />, action: () => onExecuteCommand('LEADER') },
      { label: 'Multileader', shortcut: 'MLE', icon: <CadToolIcon command="MLEADER" size={13} />, action: () => onExecuteCommand('MLEADER') },
      { label: 'Dimension Style...', shortcut: 'D', divider: true, icon: <Ruler size={13} />, action: () => onOpenModal('dimstyle') },
    ],
    Modify: [
      { label: 'Properties', shortcut: 'PR', icon: <Sliders size={13} />, action: () => onTogglePanelTab('properties') },
      { label: 'Erase', shortcut: 'E', divider: true, icon: <CadToolIcon command="ERASE" size={13} />, action: () => onExecuteCommand('ERASE') },
      { label: 'Copy', shortcut: 'CO', icon: <CadToolIcon command="COPY" size={13} />, action: () => onExecuteCommand('COPY') },
      { label: 'Mirror', shortcut: 'MI', icon: <CadToolIcon command="MIRROR" size={13} />, action: () => onExecuteCommand('MIRROR') },
      { label: 'Offset', shortcut: 'O', icon: <CadToolIcon command="OFFSET" size={13} />, action: () => onExecuteCommand('OFFSET') },
      { label: 'Array...', shortcut: 'AR', icon: <CadToolIcon command="ARRAY" size={13} />, action: () => onExecuteCommand('ARRAY') },
      { label: 'Move', shortcut: 'M', divider: true, icon: <CadToolIcon command="MOVE" size={13} />, action: () => onExecuteCommand('MOVE') },
      { label: 'Rotate', shortcut: 'RO', icon: <CadToolIcon command="ROTATE" size={13} />, action: () => onExecuteCommand('ROTATE') },
      { label: 'Scale', shortcut: 'SC', icon: <CadToolIcon command="SCALE" size={13} />, action: () => onExecuteCommand('SCALE') },
      { label: 'Stretch', shortcut: 'S', icon: <CadToolIcon command="STRETCH" size={13} />, action: () => onExecuteCommand('STRETCH') },
      { label: 'Lengthen', shortcut: 'LEN', icon: <CadToolIcon command="LENGTHEN" size={13} />, action: () => onExecuteCommand('LENGTHEN') },
      { label: 'Trim', shortcut: 'TR', divider: true, icon: <CadToolIcon command="TRIM" size={13} />, action: () => onExecuteCommand('TRIM') },
      { label: 'Extend', shortcut: 'EX', icon: <CadToolIcon command="EXTEND" size={13} />, action: () => onExecuteCommand('EXTEND') },
      { label: 'Break', shortcut: 'BR', icon: <CadToolIcon command="BREAK" size={13} />, action: () => onExecuteCommand('BREAK') },
      { label: 'Join', shortcut: 'J', icon: <CadToolIcon command="JOIN" size={13} />, action: () => onExecuteCommand('JOIN') },
      { label: 'Chamfer', shortcut: 'CHA', icon: <CadToolIcon command="CHAMFER" size={13} />, action: () => onExecuteCommand('CHAMFER') },
      { label: 'Fillet', shortcut: 'F', icon: <CadToolIcon command="FILLET" size={13} />, action: () => onExecuteCommand('FILLET') },
      { label: 'Align', shortcut: 'AL', icon: <CadToolIcon command="ALIGN" size={13} />, action: () => onExecuteCommand('ALIGN') },
      { label: 'Edit Text / Dimension...', shortcut: 'ED', divider: true, icon: <Edit3 size={13} />, action: () => onExecuteCommand('TEXTEDIT') },
      { label: 'Explode', shortcut: 'X', icon: <CadToolIcon command="EXPLODE" size={13} />, action: () => onExecuteCommand('EXPLODE') },
    ],
    Express: [
      {
        label: 'Customize Toolbars (All)...',
        icon: <SlidersHorizontal size={13} />,
        action: () => (onCustomizeToolbar ? onCustomizeToolbar('draw') : onOpenModal('toolbar_customize')),
      },
      {
        label: 'Customize Draw Toolbar...',
        icon: <CadToolIcon command="LINE" size={13} />,
        action: () => (onCustomizeToolbar ? onCustomizeToolbar('draw') : onOpenModal('toolbar_customize')),
      },
      {
        label: 'Customize Modify Toolbar...',
        icon: <CadToolIcon command="MOVE" size={13} />,
        action: () => (onCustomizeToolbar ? onCustomizeToolbar('modify') : onOpenModal('toolbar_customize')),
      },
      {
        label: 'Customize Dimension Toolbar...',
        icon: <CadToolIcon command="DIMLINEAR" size={13} />,
        action: () => (onCustomizeToolbar ? onCustomizeToolbar('dimension') : onOpenModal('toolbar_customize')),
      },
      {
        label: 'Toolbars (Show / Hide / Reset)',
        divider: true,
        icon: <Wrench size={13} />,
        submenu: [
          {
            label: `Draw Toolbar: ${toolbarVisibility?.draw === false ? 'OFF' : 'ON'}`,
            icon: <CadToolIcon command="LINE" size={13} />,
            action: () => onToggleToolbarVisibility?.('draw'),
          },
          {
            label: `Modify Toolbar: ${toolbarVisibility?.modify === false ? 'OFF' : 'ON'}`,
            icon: <CadToolIcon command="MOVE" size={13} />,
            action: () => onToggleToolbarVisibility?.('modify'),
          },
          {
            label: `Dimension Toolbar: ${toolbarVisibility?.dimension === false ? 'OFF' : 'ON'}`,
            icon: <CadToolIcon command="DIMLINEAR" size={13} />,
            action: () => onToggleToolbarVisibility?.('dimension'),
          },
          {
            label: 'Show All Toolbars',
            divider: true,
            icon: <Eye size={13} />,
            action: () => onShowAllToolbars?.(),
          },
          {
            label: 'Reset Vertical 1-Line Default',
            icon: <RefreshCw size={13} />,
            action: () => onResetToolbars?.(),
          },
        ],
      },
      {
        label: 'Selection Tools',
        divider: true,
        icon: <Sparkles size={13} />,
        submenu: [
          { label: 'Select All', shortcut: 'Ctrl+A', icon: <CheckSquare size={13} />, action: () => onExecuteCommand('SELECTALL') },
          { label: 'Select Similar Objects', shortcut: 'SS', icon: <ScanSearch size={13} />, action: () => onExecuteCommand('SELECTSIMILAR') },
          { label: 'Select Previous', shortcut: 'PREV', icon: <Undo2 size={13} />, action: () => onExecuteCommand('SELECTPREV') },
          { label: 'Invert Selection', shortcut: 'INVERT', icon: <RefreshCw size={13} />, action: () => onExecuteCommand('INVERTSELECT') },
          { label: 'Fence Select', shortcut: 'FS', icon: <Compass size={13} />, action: () => onExecuteCommand('FENCE') },
          { label: 'Quick Select...', shortcut: 'QS', divider: true, icon: <Sliders size={13} />, action: () => onExecuteCommand('QSELECT') },
          { label: 'Layer Properties Manager', shortcut: 'LA', icon: <Layers size={13} />, action: () => onTogglePanelTab('layers') },
        ],
      },
      {
        label: 'Text & Annotation',
        icon: <Edit3 size={13} />,
        submenu: [
          { label: 'Find & Replace Text...', shortcut: 'Ctrl+F', icon: <Search size={13} />, action: onOpenFind },
          { label: 'Single Line Text', shortcut: 'T', icon: <CadToolIcon command="TEXT" size={13} />, action: () => onExecuteCommand('TEXT') },
          { label: 'Multiline Text', shortcut: 'MT', icon: <CadToolIcon command="MTEXT" size={13} />, action: () => onExecuteCommand('MTEXT') },
        ],
      },
      {
        label: 'Blocks & Layout Utilities',
        icon: <Box size={13} />,
        submenu: [
          { label: 'Create Block...', shortcut: 'B', icon: <CadToolIcon command="BLOCK" size={13} />, action: onCreateBlock },
          { label: 'Insert Block...', shortcut: 'I', icon: <Box size={13} />, action: () => onTogglePanelTab('blocks') },
          { label: 'Explode Selected', shortcut: 'X', icon: <CadToolIcon command="EXPLODE" size={13} />, action: () => onExecuteCommand('EXPLODE') },
          { label: 'Join Segments', shortcut: 'J', icon: <CadToolIcon command="JOIN" size={13} />, action: () => onExecuteCommand('JOIN') },
          { label: 'Drawing Units & Converter...', shortcut: 'UN', icon: <Compass size={13} />, action: () => onOpenModal('units') },
        ],
      },
    ],
    Window: [
      { label: 'Close Active Drawing', shortcut: 'Ctrl+W', icon: <X size={13} />, action: () => onFileAction('close_tab') },
      { label: 'Desktop Classic Workspace', divider: true, icon: <Monitor size={13} />, action: () => onChangePlatformMode('desktop') },
      { label: 'Android Tablet Workspace', icon: <Tablet size={13} />, action: () => onChangePlatformMode('tablet') },
      { label: 'Android Phone Workspace', icon: <Smartphone size={13} />, action: () => onChangePlatformMode('phone') },
      { label: 'Auto-Detect Device', divider: true, icon: <Wrench size={13} />, action: () => onChangePlatformMode('auto') },
    ],
    Help: [
      { label: 'CAD Tool & Command Guide...', shortcut: 'F1', icon: <HelpCircle size={13} />, action: () => onOpenModal('tool_guide') },
      { label: 'Engineering Templates', divider: true, icon: <PenTool size={13} />, action: () => onOpenModal('templates') },
      { label: 'DWG / DXF Compatibility', icon: <Info size={13} />, action: () => onOpenModal('dwg_notice') },
      { label: 'About CAD MASTER', icon: <Info size={13} />, action: () => onOpenModal('about') },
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

  const closeAllMenus = () => {
    setOpenMenu(null);
    setOpenSubIdx(null);
    setPhoneMenuOpen(false);
  };

  const renderMenuDropdown = () => {
    if (!openMenu || !menus[openMenu.name]) return null;
    const items = menus[openMenu.name];
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
    const dropdownWidth = 244;
    const clampedLeft = Math.max(4, Math.min(openMenu.left, vw - dropdownWidth - 4));
    const activeSubItem = openSubIdx !== null ? items[openSubIdx] : null;
    const flipSubLeft = clampedLeft + dropdownWidth + 196 > vw;

    return (
      <div
        style={{ left: clampedLeft, top: Math.min(openMenu.top, vh - 180), width: dropdownWidth }}
        className="fixed z-50 bg-[#232833] border border-[#465063] rounded-xs shadow-2xl py-1 max-h-[78vh] overflow-y-auto cad-scroll"
      >
        {items.map((item, idx) => {
          const hasSub = Boolean(item.submenu && item.submenu.length > 0);
          const isSubOpen = openSubIdx === idx && hasSub;
          return (
            <React.Fragment key={`${item.label}_${idx}`}>
              {item.divider && <div className="my-1 mx-2 border-t border-[#363f50]" />}
              <button
                type="button"
                disabled={item.disabled}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => {
                  setOpenSubIdx(hasSub ? idx : null);
                }}
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (hasSub) {
                    setOpenSubIdx((prev) => (prev === idx ? null : idx));
                    return;
                  }
                  closeAllMenus();
                  item.action?.();
                }}
                className={`w-full px-2 py-1 text-left text-[11.5px] flex items-center gap-2 transition-colors ${
                  isSubOpen
                    ? 'bg-[#324056] text-white'
                    : 'text-[#e2e8f0] hover:bg-[#324056] hover:text-white'
                } disabled:opacity-40 disabled:pointer-events-none`}
              >
                <span className="w-4 h-4 flex items-center justify-center text-[#94a3b8] shrink-0">
                  {item.icon}
                </span>
                <span className="flex-1 truncate">{item.label}</span>
                {hasSub ? (
                  <ChevronRight size={12} className="text-[#94a3b8] shrink-0" />
                ) : item.shortcut ? (
                  <span className="text-[10px] font-mono-cad text-[#7c899e] shrink-0">
                    {item.shortcut}
                  </span>
                ) : null}
              </button>

              {/* Inline expanded submenu on touch/narrow viewports, or flyout on desktop */}
              {isSubOpen && activeSubItem?.submenu && (
                isPhone ? (
                  <div className="bg-[#1b2029] border-y border-[#343d4d] py-0.5 pl-6 pr-1">
                    {activeSubItem.submenu.map((sub, sIdx) => (
                      <button
                        key={`${sub.label}_${sIdx}`}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          closeAllMenus();
                          sub.action?.();
                        }}
                        className="w-full px-2 py-1.5 text-left text-[11px] text-[#cbd5e1] hover:bg-[#324056] hover:text-white flex items-center justify-between gap-2"
                      >
                        <span className="flex items-center gap-2 truncate">
                          <span className="w-3.5 h-3.5 flex items-center justify-center text-[#94a3b8] shrink-0">
                            {sub.icon}
                          </span>
                          <span className="truncate">{sub.label}</span>
                        </span>
                        {sub.shortcut && (
                          <span className="text-[10px] font-mono-cad text-[#7c899e] shrink-0">
                            {sub.shortcut}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div
                    style={{
                      left: flipSubLeft ? Math.max(4, clampedLeft - 196) : clampedLeft + dropdownWidth - 2,
                      top: Math.min(openMenu.top + Math.min(idx * 24, 240), vh - 180),
                      width: 196,
                    }}
                    className="fixed z-50 bg-[#232833] border border-[#465063] rounded-xs shadow-2xl py-1"
                  >
                    {activeSubItem.submenu.map((sub, sIdx) => (
                      <button
                        key={`${sub.label}_${sIdx}`}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          closeAllMenus();
                          sub.action?.();
                        }}
                        className="w-full px-2.5 py-1 text-left text-[11.5px] text-[#e2e8f0] hover:bg-[#324056] hover:text-white flex items-center gap-2"
                      >
                        <span className="w-4 h-4 flex items-center justify-center text-[#94a3b8] shrink-0">
                          {sub.icon}
                        </span>
                        <span className="flex-1 truncate">{sub.label}</span>
                        {sub.shortcut && (
                          <span className="text-[10px] font-mono-cad text-[#7c899e] shrink-0">
                            {sub.shortcut}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )
              )}
            </React.Fragment>
          );
        })}
      </div>
    );
  };

  const renderMenuBarStrip = (compactPhone = false) => (
    <nav
      aria-label="AutoCAD Classic Menu Bar"
      className={`flex items-center gap-0.5 px-1.5 bg-[#20242d] border-b border-[#323947] overflow-x-auto cad-scroll shrink-0 ${
        compactPhone ? 'h-7 text-[11.5px]' : 'h-6 text-[11.5px]'
      }`}
    >
      {Object.keys(menus).map((menuName) => {
        const isOpen = openMenu?.name === menuName;
        return (
          <button
            key={menuName}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              setPhoneMenuOpen(false);
              if (isOpen) {
                setOpenMenu(null);
                setOpenSubIdx(null);
              } else {
                openMenuAtButton(menuName, e.currentTarget);
              }
            }}
            onMouseEnter={(e) => {
              if (openMenu && openMenu.name !== menuName) {
                openMenuAtButton(menuName, e.currentTarget);
              }
            }}
            className={`px-2 py-0.5 rounded-xs border transition-colors whitespace-nowrap shrink-0 ${
              isOpen
                ? 'bg-[#324056] border-[#4e607c] text-white'
                : 'border-transparent text-[#d5dae3] hover:bg-[#2d3442] hover:border-[#424c60] hover:text-white'
            }`}
          >
            {menuName}
          </button>
        );
      })}
    </nav>
  );

  if (isPhone) {
    return (
      <div className="bg-[#1b1f27] border-b border-[#343b48] select-none shrink-0 relative" ref={menuRef}>
        <header className="flex items-center justify-between gap-2 px-2.5 h-10 bg-[#171a21] border-b border-[#2c323e]">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setOpenMenu(null);
                setPhoneMenuOpen((v) => !v);
              }}
              title="Quick Actions & Workspace"
              className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded bg-[#242934] text-[#e2e8f0]"
            >
              <Menu size={16} />
            </button>
            <CadBrandLogo size={18} />
            <div className="min-w-0">
              <div className="text-[11.5px] font-bold text-white truncate leading-tight">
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
              className={`min-h-[30px] px-2 flex items-center gap-1 rounded text-[11px] font-semibold border ${
                workspaceMode === 'fastview'
                  ? 'bg-[#22c55e]/20 border-[#22c55e] text-[#4ade80]'
                  : 'bg-[#242934] border-[#384152] text-[#38bdf8]'
              }`}
            >
              {workspaceMode === 'fastview' ? <Eye size={12} /> : <Edit3 size={12} />}
              <span>{workspaceMode === 'fastview' ? 'View' : 'Edit'}</span>
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onEditAction('undo')}
              disabled={!canUndo}
              title="Undo"
              className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded bg-[#242934] disabled:opacity-35 text-[#e2e8f0]"
            >
              <Undo2 size={14} />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onEditAction('redo')}
              disabled={!canRedo}
              title="Redo"
              className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded bg-[#242934] disabled:opacity-35 text-[#e2e8f0]"
            >
              <Redo2 size={14} />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onFileAction('save')}
              title="Save"
              className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded bg-[#242934] text-[#38bdf8]"
            >
              <Save size={14} />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onChangePlatformMode(platformMode === 'desktop' ? 'auto' : 'desktop')}
              title="Switch to Desktop Classic Workspace"
              className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded bg-[#242934] text-[#cbd5e1]"
            >
              <Monitor size={14} />
            </button>
          </div>
        </header>

        {/* AutoCAD Classic Menu Bar (File, Edit, View, Insert, Format, Tools, Draw, Dimension, Modify, Window, Help) */}
        {renderMenuBarStrip(true)}
        {renderMenuDropdown()}

        {phoneMenuOpen && (
          <div className="fixed left-2 top-11 z-50 w-64 max-h-[78vh] overflow-y-auto cad-scroll bg-[#1e232d] border border-[#3c4556] rounded shadow-2xl py-1 text-xs">
            {[
              { label: 'New Drawing', action: () => onFileAction('new_dwg') },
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
              { label: 'Customize Toolbars (Express)...', action: () => onOpenModal('toolbar_customize') },
              { label: 'Toolbar & Command Guide...', action: () => onOpenModal('tool_guide') },
              { label: multiSelectMode ? 'Multi-Select: ON (Tap to Disable)' : 'Multi-Select: OFF (Tap to Enable)', action: onToggleMultiSelect },
              { label: 'Select Similar Objects', action: () => onExecuteCommand('SELECTSIMILAR') },
              { label: 'Measure Distance (DI)', action: () => onExecuteCommand('DIST') },
              { label: 'Measure Area (AA)', action: () => onExecuteCommand('AREA') },
              { label: 'Drawing Units & Converter (UN)...', action: () => onOpenModal('units') },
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
      </div>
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

      {/* B. AutoCAD Classic Menu Bar */}
      {renderMenuBarStrip(false)}
      {renderMenuDropdown()}

      {/* C. Standard Toolbar */}
      <div className="flex items-center gap-1 px-2 py-1 bg-[#222731] overflow-x-auto cad-scroll">
        <StdBtn icon={<FilePlus size={14} />} title="New Drawing (Ctrl+N)" onClick={() => onFileAction('new_dwg')} />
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
          title="Auto Multi-Select Mode (ON: Click or box multiple objects to add/remove automatically)"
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
