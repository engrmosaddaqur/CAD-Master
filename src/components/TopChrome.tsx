import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Monitor,
  Tablet,
  Smartphone,
  Minus,
  Square,
  X,
  Menu,
  ChevronRight,
  ChevronDown,
  Settings,
  Check,
  Search,
} from 'lucide-react';
import { CadBrandLogo, CadToolIcon } from './CadIcons';
import { CadRibbon, type CommandLaunchOptions, type LayoutRibbonAction, type RibbonTabId } from './CadRibbon';
import { DropdownDivider, DropdownItem, DropdownSection, PortalDropdown } from './UniversalWindow';
import type { WorkspaceProfile } from '../engine/workspaceManager';
import { getCommandSuggestions, type CadCommandId } from '../engine/commands';
import {
  ALL_TOOLBAR_IDS,
  TOOLBAR_DISPLAY_LABELS,
  type ToolbarId,
} from '../engine/toolbarConfig';
import type { RecentFileEntry } from '../engine/storage';
import { isLightHexColor } from '../engine/renderer';
import type {
  Cad3DViewPreset,
  Cad3DVisualStyle,
  CadEditAction,
  DrawingDocument,
  LinetypeName,
  VisualStyleId,
  WorkspaceModuleMode,
} from '../engine/types';
import type { RightPanelTab } from './RightPanels';
import type { ActiveCadSystemModal } from './CadSystemModals';
import type { DrawOrderMode } from '../engine/toolsFeatures';

export type WorkspacePlatformMode = 'auto' | 'desktop' | 'tablet' | 'phone';
export type WorkspacePreset = 'drafting' | 'classic' | 'modeling3d' | 'world3d';

export interface MenuItemDef {
  label: string;
  shortcut?: string;
  divider?: boolean;
  disabled?: boolean;
  checked?: boolean;
  isCadIcon?: boolean;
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
  onExecuteCommand: (cmd: CadCommandId, opts?: CommandLaunchOptions) => void;
  onFileAction: (
    action:
      | 'new'
      | 'new_dwg'
      | 'templates'
      | 'open'
      | 'close_tab'
      | 'save'
      | 'saveas'
      | 'saveas_modal'
      | 'insert_file'
      | 'export_dwg_2018'
      | 'export_dwg_2007'
      | 'export_dxf'
      | 'export_dxf_2018'
      | 'export_dxf_2007'
      | 'export_dxf_r12'
      | 'export_dwt'
      | 'export_dws'
      | 'export_cadmaster'
      | 'export_json'
      | 'export_pdf'
      | 'export_svg'
      | 'export_png'
      | 'export_stl'
      | 'export_obj'
      | 'export_layout_model'
      | 'share_transmit'
      | 'recover_autosave'
      | 'drawing_props'
      | 'dwg_info'
      | 'print'
      | 'exit'
  ) => void;
  recentFiles?: RecentFileEntry[];
  onOpenRecentFile?: (filename: string) => void;
  clipboardCount?: number;
  hasCopiedLink?: boolean;
  onEditAction: (action: CadEditAction) => void;
  onSetActiveLayer: (layerId: string) => void;
  onToggleActiveLayerProp?: (prop: 'visible' | 'frozen' | 'locked') => void;
  onOpenModal: (modal: 'dimstyle' | 'units' | 'print' | 'pagesetup' | 'settings' | 'templates' | 'dwg_notice' | 'tool_guide' | 'about' | 'toolbar_customize') => void;
  onTogglePanelTab: (tab: RightPanelTab) => void;
  onCreateBlock: () => void;
  showRightPanels: boolean;
  activeRightTab?: RightPanelTab;
  onToggleRightPanels: () => void;
  workspaceMode: 'edit' | 'fastview';
  onToggleWorkspaceMode: () => void;
  onSetWorkspaceMode?: (mode: 'edit' | 'fastview') => void;
  workspacePreset?: WorkspacePreset;
  onChangeWorkspacePreset?: (preset: WorkspacePreset) => void;
  civilToolspaceOpen?: boolean;
  onToggleCivilToolspace?: () => void;
  showCivilEdgeStrips?: boolean;
  onToggleCivilEdgeStrips?: () => void;
  onOpenCivilStudio?: (tab: 'objects' | 'surfaces' | 'pipes' | 'profiles' | 'assemblies' | 'data' | 'panorama') => void;
  onOpenPlanProfileSplit?: () => void;
  onUpdateDocument?: (updater: (prev: DrawingDocument) => DrawingDocument, pushHistory?: boolean) => void;
  selectedPolylineId?: string | null;
  workspaceProfiles?: WorkspaceProfile[];
  activeWorkspaceId?: string;
  onSelectWorkspaceProfile?: (profileId: string) => void;
  onOpenWorkspaceSaveAs?: () => void;
  onOpenWorkspaceSettings?: () => void;
  ribbonTab?: RibbonTabId;
  onChangeRibbonTab?: (tab: RibbonTabId) => void;
  ribbonCollapsed?: boolean;
  onToggleRibbonCollapsed?: () => void;
  showFileTabs?: boolean;
  onToggleFileTabs?: () => void;
  showLayoutTabs?: boolean;
  onToggleLayoutTabs?: () => void;
  showCommandLine?: boolean;
  onToggleCommandLine?: () => void;
  showStatusBar?: boolean;
  onToggleStatusBar?: () => void;
  showRibbon?: boolean;
  lockUi?: boolean;
  onToggleLockUi?: () => void;
  onOpenUiManager?: () => void;
  cleanScreen?: boolean;
  onToggleCleanScreen?: () => void;
  onOpenFind: () => void;
  onCycleBgColor: () => void;
  isModelSpace?: boolean;
  onToggleModelPaper?: () => void;
  onCustomizeToolbar?: (tab: ToolbarId) => void;
  toolbarVisibility?: Partial<Record<ToolbarId, boolean>>;
  toolbarCollapsed?: Partial<Record<ToolbarId, boolean>>;
  onToggleToolbarVisibility?: (tab: ToolbarId) => void;
  onToggleToolbarCollapsed?: (tab: ToolbarId) => void;
  onExpandAllToolbars?: () => void;
  onCollapseAllToolbars?: () => void;
  onShowAllToolbars?: () => void;
  onResetToolbars?: () => void;
  panelDockSide?: 'left' | 'right' | 'floating';
  panelCollapsed?: boolean;
  onSetPanelDock?: (dock: 'left' | 'right' | 'floating') => void;
  onTogglePanelCollapsed?: () => void;
  onOpenMultiViewport?: () => void;
  onSwitchLayout?: (layoutId: string) => void;
  onOpenSystemModal?: (modal: Exclude<ActiveCadSystemModal, null>) => void;
  onSelectMLeaderStyle?: (styleId: string) => void;
  onToggleShowMarkups?: () => void;
  onToggleLayerPropById?: (layerId: string, prop: 'visible' | 'frozen' | 'locked') => void;
  onUpdateActiveLayer?: (patch: { color?: string; linetype?: LinetypeName; lineweight?: number }) => void;
  onQuickInsertBlock?: (blockName: string) => void;
  onSelectTextStyle?: (styleId: string) => void;
  onSelectDimStyle?: (styleId: string) => void;
  onSetAnnoScale?: (name: string, ratio: number) => void;
  onSetVisualStyle?: (style: VisualStyleId) => void;
  onSetVisualStyle3d?: (style: Cad3DVisualStyle) => void;
  onSetProjection3d?: (projection: 'perspective' | 'orthographic') => void;
  onSetAnnoAllVisible?: (allScales: boolean) => void;
  onToggleViewCube?: () => void;
  onToggleNavBar?: () => void;
  onSetUcsIcon?: (mode: 'toggle' | 'origin' | 'wcs') => void;
  onPanStep?: (dxFactor: number, dyFactor: number) => void;
  onZoomToSelected?: () => void;
  onApplyViewportPresetCount?: (count: 1 | 2 | 3 | 4) => void;
  moduleMode?: WorkspaceModuleMode;
  onChangeModuleMode?: (mode: WorkspaceModuleMode) => void;
  onRequestView3dPreset?: (preset: Cad3DViewPreset) => void;
  onLayoutAction?: (action: LayoutRibbonAction) => void;
  onDrawOrder?: (mode: DrawOrderMode) => void;
  onUcsPreset?: (mode: 'world' | 'origin' | 'rot_pos90' | 'rot_neg90' | 'rot_pos15') => void;
  actionRecording?: boolean;
  onToggleActionRecording?: () => void;
  onStopActionRecording?: () => void;
  onToggleImageTransparency?: () => void;
}

const renderMenuIcon = (item: MenuItemDef, isLightMenu: boolean) => {
  if (item.checked) {
    return (
      <Check
        size={12}
        className={isLightMenu ? 'text-[#0369a1] stroke-[2.8]' : 'text-[#38bdf8] stroke-[2.6]'}
      />
    );
  }
  if (!item.icon) return null;
  if (item.isCadIcon) {
    return (
      <span
        className={`w-4 h-4 rounded-xs flex items-center justify-center shrink-0 border ${
          isLightMenu
            ? 'bg-[#1e2633] border-[#334155]'
            : 'bg-[#11151d] border-[#334155]/70'
        }`}
      >
        {item.icon}
      </span>
    );
  }
  return item.icon;
};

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
  recentFiles = [],
  onOpenRecentFile,
  clipboardCount = 0,
  hasCopiedLink = false,
  onEditAction,
  onSetActiveLayer,
  onToggleActiveLayerProp,
  onOpenModal,
  onTogglePanelTab,
  onCreateBlock,
  showRightPanels,
  activeRightTab = 'layers',
  onToggleRightPanels,
  workspaceMode,
  onToggleWorkspaceMode,
  onSetWorkspaceMode,
  workspacePreset = 'drafting',
  onChangeWorkspacePreset,
  workspaceProfiles,
  activeWorkspaceId,
  onSelectWorkspaceProfile,
  onOpenWorkspaceSaveAs,
  onOpenWorkspaceSettings,
  ribbonTab = 'Home',
  onChangeRibbonTab,
  ribbonCollapsed = false,
  onToggleRibbonCollapsed,
  civilToolspaceOpen,
  onToggleCivilToolspace,
  showCivilEdgeStrips,
  onToggleCivilEdgeStrips,
  onOpenCivilStudio,
  onOpenPlanProfileSplit,
  onUpdateDocument,
  selectedPolylineId,
  showFileTabs = true,
  onToggleFileTabs,
  showLayoutTabs = true,
  onToggleLayoutTabs,
  showCommandLine = true,
  onToggleCommandLine,
  showStatusBar = true,
  onToggleStatusBar,
  showRibbon = true,
  lockUi = false,
  onToggleLockUi,
  onOpenUiManager,
  cleanScreen = false,
  onToggleCleanScreen,
  onOpenFind,
  onCycleBgColor,
  isModelSpace = true,
  onToggleModelPaper,
  onCustomizeToolbar,
  toolbarVisibility,
  toolbarCollapsed,
  onToggleToolbarVisibility,
  onToggleToolbarCollapsed,
  onExpandAllToolbars,
  onCollapseAllToolbars,
  onShowAllToolbars,
  onResetToolbars,
  panelDockSide = 'right',
  panelCollapsed = false,
  onSetPanelDock,
  onTogglePanelCollapsed,
  onOpenMultiViewport,
  onSwitchLayout,
  onOpenSystemModal,
  onSelectMLeaderStyle,
  onToggleShowMarkups,
  onToggleLayerPropById,
  onUpdateActiveLayer,
  onQuickInsertBlock,
  onSelectTextStyle,
  onSelectDimStyle,
  onSetAnnoScale,
  onSetVisualStyle,
  onSetVisualStyle3d,
  onSetProjection3d,
  onSetAnnoAllVisible,
  onToggleViewCube,
  onToggleNavBar,
  onSetUcsIcon,
  onPanStep,
  onZoomToSelected,
  onApplyViewportPresetCount,
  moduleMode = '2d',
  onChangeModuleMode,
  onRequestView3dPreset,
  onLayoutAction,
  onDrawOrder,
  onUcsPreset,
  actionRecording = false,
  onToggleActionRecording,
  onStopActionRecording,
  onToggleImageTransparency,
}) => {
  const [openMenu, setOpenMenu] = useState<{ name: string; left: number; top: number } | null>(null);
  const [openSubIdx, setOpenSubIdx] = useState<number | null>(null);
  const [openSub2Idx, setOpenSub2Idx] = useState<number | null>(null);
  const [phoneMenuOpen, setPhoneMenuOpen] = useState(false);
  const [toolSearch, setToolSearch] = useState('');
  const [toolSearchFocused, setToolSearchFocused] = useState(false);
  const [toolSearchIdx, setToolSearchIdx] = useState(0);
  const [wsDropdownOpen, setWsDropdownOpen] = useState(false);
  const wsBtnRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const searchWrapRef = useRef<HTMLDivElement | null>(null);
  const isLightMenu = isLightHexColor(doc.settings.backgroundColor || '');

  const searchResults = useMemo(() => {
    const q = toolSearch.trim();
    if (!q) return [];
    return getCommandSuggestions(q).slice(0, 8);
  }, [toolSearch]);

  useEffect(() => {
    setToolSearchIdx(0);
  }, [toolSearch]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
        setOpenSubIdx(null);
        setOpenSub2Idx(null);
        setPhoneMenuOpen(false);
      }
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setToolSearchFocused(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setOpenSubIdx(null);
        setOpenSub2Idx(null);
        setPhoneMenuOpen(false);
        setToolSearchFocused(false);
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
    const maxLeft = typeof window !== 'undefined' ? window.innerWidth - 252 : rect.left;
    setOpenMenu({
      name: menuName,
      left: Math.max(4, Math.min(rect.left, maxLeft)),
      top: rect.bottom + 1,
    });
    setOpenSubIdx(null);
    setOpenSub2Idx(null);
  };

  const recentMenuItems: MenuItemDef[] = recentFiles.slice(0, 9).map((rf, idx) => ({
    label: `${idx + 1}  ${rf.filename}`,
    shortcut: `${rf.entityCount} obj`,
    divider: idx === 0,
    isCadIcon: true,
    icon: <CadToolIcon command="OPEN" size={12} />,
    action: () => onOpenRecentFile?.(rf.filename),
  }));

  const menus: Record<string, MenuItemDef[]> = {
    File: [
      { label: 'New...', shortcut: 'Ctrl+N', isCadIcon: true, icon: <CadToolIcon command="NEW" size={12} />, action: () => onFileAction('new_dwg') },
      { label: 'New from Template...', isCadIcon: true, icon: <CadToolIcon command="UI_TEMPLATES" size={12} />, action: () => onFileAction('templates') },
      { label: 'New Blank Metric', isCadIcon: true, icon: <CadToolIcon command="NEW" size={12} />, action: () => onFileAction('new') },
      { label: 'Open...', shortcut: 'Ctrl+O', isCadIcon: true, icon: <CadToolIcon command="OPEN" size={12} />, action: () => onFileAction('open') },
      { label: 'Close', shortcut: 'Ctrl+W', icon: <X size={13} />, action: () => onFileAction('close_tab') },
      { label: 'Import...', divider: true, isCadIcon: true, icon: <CadToolIcon command="UI_IMPORT" size={12} />, action: () => onFileAction('open') },
      { label: 'Attach / Insert File as Block...', isCadIcon: true, icon: <CadToolIcon command="ATTACH" size={12} />, action: () => onFileAction('insert_file') },
      { label: 'Save', shortcut: 'Ctrl+S', divider: true, isCadIcon: true, icon: <CadToolIcon command="SAVE" size={12} />, action: () => onFileAction('save') },
      { label: 'Save As...', shortcut: 'Ctrl+Shift+S', isCadIcon: true, icon: <CadToolIcon command="SAVEAS" size={12} />, action: () => onFileAction('saveas') },
      { label: 'Save As (CAD Format Options)...', isCadIcon: true, icon: <CadToolIcon command="SAVEAS" size={12} />, action: () => onFileAction('saveas_modal') },
      {
        label: 'Export',
        divider: true,
        isCadIcon: true,
        icon: <CadToolIcon command="UI_EXPORT" size={12} />,
        submenu: [
          { label: 'AutoCAD 2018 Drawing (.dwg)', action: () => onFileAction('export_dwg_2018') },
          { label: 'AutoCAD 2007 Drawing (.dwg)', action: () => onFileAction('export_dwg_2007') },
          { label: 'AutoCAD 2018 DXF (.dxf)', divider: true, action: () => onFileAction('export_dxf_2018') },
          { label: 'AutoCAD 2007 DXF (.dxf)', action: () => onFileAction('export_dxf_2007') },
          { label: 'AutoCAD R12 DXF (.dxf)', action: () => onFileAction('export_dxf_r12') },
          { label: 'Drawing Template (.dwt)', divider: true, action: () => onFileAction('export_dwt') },
          { label: 'Drawing Standards (.dws)', action: () => onFileAction('export_dws') },
          { label: 'CAD MASTER Native (.cadmaster)', divider: true, action: () => onFileAction('export_cadmaster') },
          { label: 'CAD JSON Archive (.json)', action: () => onFileAction('export_json') },
          { label: 'Vector PDF (.pdf)', divider: true, action: () => onFileAction('export_pdf') },
          { label: 'Vector SVG (.svg)', action: () => onFileAction('export_svg') },
          { label: 'High-Res PNG (.png)', action: () => onFileAction('export_png') },
          { label: '3D Print Mesh (.stl)', divider: true, action: () => onFileAction('export_stl') },
          { label: 'Wavefront 3D (.obj)', action: () => onFileAction('export_obj') },
        ],
      },
      { label: 'Export Layout to Model...', isCadIcon: true, icon: <CadToolIcon command="UI_MODEL_PAPER" size={12} />, action: () => onFileAction('export_layout_model') },
      { label: 'DWG Converter & Formats...', isCadIcon: true, icon: <CadToolIcon command="UI_DWG_INFO" size={12} />, action: () => onFileAction('dwg_info') },
      { label: 'eTransmit / Share...', divider: true, isCadIcon: true, icon: <CadToolIcon command="UI_EXPORT" size={12} />, action: () => onFileAction('share_transmit') },
      { label: 'Page Setup Manager...', divider: true, isCadIcon: true, icon: <CadToolIcon command="PAGESETUP" size={12} />, action: () => onOpenModal('pagesetup') },
      { label: 'Plot Preview', isCadIcon: true, icon: <CadToolIcon command="ZOOM_EXTENTS" size={12} />, action: () => onFileAction('print') },
      { label: 'Plot...', shortcut: 'Ctrl+P', isCadIcon: true, icon: <CadToolIcon command="PRINT" size={12} />, action: () => onFileAction('print') },
      { label: 'Publish (Quick Vector PDF)...', isCadIcon: true, icon: <CadToolIcon command="UI_EXPORT" size={12} />, action: () => onFileAction('export_pdf') },
      { label: 'Batch Publish PDF Package...', shortcut: 'PUBLISH', isCadIcon: true, icon: <CadToolIcon command="PUBLISH" size={12} />, action: () => onExecuteCommand('PUBLISH') },
      { label: 'Cloud Sync & Team Share...', shortcut: 'CLOUDSYNC', isCadIcon: true, icon: <CadToolIcon command="CLOUDSYNC" size={12} />, action: () => onExecuteCommand('CLOUDSYNC') },
      {
        label: 'Drawing Utilities',
        divider: true,
        isCadIcon: true,
        icon: <CadToolIcon command="AUDIT" size={12} />,
        submenu: [
          { label: 'Purge Unused Layers & Blocks', shortcut: 'PURGE', isCadIcon: true, icon: <CadToolIcon command="PURGE" size={12} />, action: () => onExecuteCommand('PURGE') },
          { label: 'Audit & Fix Geometry', shortcut: 'AUDIT', isCadIcon: true, icon: <CadToolIcon command="AUDIT" size={12} />, action: () => onExecuteCommand('AUDIT') },
          { label: 'Overkill (Duplicates)', shortcut: 'OVERKILL', isCadIcon: true, icon: <CadToolIcon command="OVERKILL" size={12} />, action: () => onExecuteCommand('OVERKILL') },
          { label: 'Drawing Units...', shortcut: 'UN', divider: true, isCadIcon: true, icon: <CadToolIcon command="UNITS" size={12} />, action: () => onOpenModal('units') },
          { label: 'Recover Autosave Snapshot', divider: true, isCadIcon: true, icon: <CadToolIcon command="OPEN" size={12} />, action: () => onFileAction('recover_autosave') },
        ],
      },
      { label: 'Drawing Properties...', shortcut: 'PROPS', isCadIcon: true, icon: <CadToolIcon command="PROPERTIES" size={12} />, action: () => onFileAction('drawing_props') },
      ...recentMenuItems,
      { label: 'Exit / Close Tab', shortcut: 'Ctrl+Q', divider: true, icon: <X size={13} />, action: () => onFileAction('exit') },
    ],
    Edit: [
      { label: 'Undo', shortcut: 'Ctrl+Z', disabled: !canUndo, isCadIcon: true, icon: <CadToolIcon command="UNDO" size={12} />, action: () => onEditAction('undo') },
      { label: 'Redo', shortcut: 'Ctrl+Y', disabled: !canRedo, isCadIcon: true, icon: <CadToolIcon command="REDO" size={12} />, action: () => onEditAction('redo') },
      { label: 'Cut', shortcut: 'Ctrl+X', divider: true, disabled: selectedCount === 0, isCadIcon: true, icon: <CadToolIcon command="CUTCLIP" size={12} />, action: () => onEditAction('cut_clip') },
      { label: 'Cut with Base Point', shortcut: 'Ctrl+Shift+X', disabled: selectedCount === 0, isCadIcon: true, icon: <CadToolIcon command="CUTBASE" size={12} />, action: () => onEditAction('cut_base') },
      { label: 'Copy', shortcut: 'Ctrl+C', disabled: selectedCount === 0, isCadIcon: true, icon: <CadToolIcon command="COPYCLIP" size={12} />, action: () => onEditAction('copy_clip') },
      { label: 'Copy with Base Point', shortcut: 'Ctrl+Shift+C', disabled: selectedCount === 0, isCadIcon: true, icon: <CadToolIcon command="COPYBASE" size={12} />, action: () => onEditAction('copy_base') },
      { label: 'Copy Link', isCadIcon: true, icon: <CadToolIcon command="COPYLINK" size={12} />, action: () => onEditAction('copy_link') },
      { label: 'Paste', shortcut: 'Ctrl+V', disabled: clipboardCount === 0, isCadIcon: true, icon: <CadToolIcon command="PASTECLIP" size={12} />, action: () => onEditAction('paste_clip') },
      { label: 'Paste as Block', shortcut: 'Ctrl+Shift+V', disabled: clipboardCount === 0, isCadIcon: true, icon: <CadToolIcon command="PASTEBLOCK" size={12} />, action: () => onEditAction('paste_block') },
      { label: 'Paste as Hyperlink', isCadIcon: true, icon: <CadToolIcon command="PASTEASHYPERLINK" size={12} />, action: () => onEditAction('paste_hyperlink') },
      { label: 'Paste to Original Coordinates', disabled: clipboardCount === 0, isCadIcon: true, icon: <CadToolIcon command="PASTEORIG" size={12} />, action: () => onEditAction('paste_orig') },
      { label: 'Paste Special...', isCadIcon: true, icon: <CadToolIcon command="PASTESPEC" size={12} />, action: () => onEditAction('paste_special') },
      { label: 'Delete', shortcut: 'Del', divider: true, disabled: selectedCount === 0, isCadIcon: true, icon: <CadToolIcon command="ERASE" size={12} />, action: () => onExecuteCommand('ERASE') },
      { label: 'Select All', shortcut: 'Ctrl+A', isCadIcon: true, icon: <CadToolIcon command="SELECTALL" size={12} />, action: () => onEditAction('select_all') },
      { label: 'Deselect All', shortcut: 'Esc', disabled: selectedCount === 0, isCadIcon: true, icon: <CadToolIcon command="DESELECT" size={12} />, action: () => onExecuteCommand('DESELECT') },
      { label: 'Quick Select...', shortcut: 'QS', isCadIcon: true, icon: <CadToolIcon command="QSELECT" size={12} />, action: () => onExecuteCommand('QSELECT') },
      { label: 'Object Selection Filter...', shortcut: 'FI', isCadIcon: true, icon: <CadToolIcon command="FILTER" size={12} />, action: () => onExecuteCommand('FILTER') },
      { label: 'OLE Links...', divider: true, isCadIcon: true, icon: <CadToolIcon command="OLELINKS" size={12} />, action: () => onEditAction('ole_links') },
      { label: 'Find...', shortcut: 'Ctrl+F', divider: true, isCadIcon: true, icon: <CadToolIcon command="FIND" size={12} />, action: onOpenFind },
    ],
    View: [
      { label: 'Redraw', isCadIcon: true, icon: <CadToolIcon command="REDRAW" size={12} />, action: () => onExecuteCommand('REDRAW') },
      { label: 'Regen', isCadIcon: true, icon: <CadToolIcon command="REGEN" size={12} />, action: () => onExecuteCommand('REGEN') },
      { label: 'Regen All', isCadIcon: true, icon: <CadToolIcon command="REGENALL" size={12} />, action: () => onExecuteCommand('REGENALL') },
      {
        label: 'Zoom',
        divider: true,
        isCadIcon: true,
        icon: <CadToolIcon command="ZOOM_IN" size={12} />,
        submenu: [
          { label: 'Realtime', isCadIcon: true, icon: <CadToolIcon command="ZOOM_IN" size={12} />, action: () => onExecuteCommand('ZOOM_IN') },
          { label: 'Previous', isCadIcon: true, icon: <CadToolIcon command="VIEW_PREV" size={12} />, action: () => onExecuteCommand('VIEW_PREV') },
          { label: 'Window', shortcut: 'ZW', isCadIcon: true, icon: <CadToolIcon command="ZOOM_WINDOW" size={12} />, action: () => onExecuteCommand('ZOOM_WINDOW') },
          { label: 'Dynamic', isCadIcon: true, icon: <CadToolIcon command="ZOOM_WINDOW" size={12} />, action: () => onExecuteCommand('ZOOM_WINDOW') },
          { label: 'Scale', isCadIcon: true, icon: <CadToolIcon command="CANNOSCALE" size={12} />, action: () => (onOpenSystemModal ? onOpenSystemModal('cannoscale') : onExecuteCommand('CANNOSCALE')) },
          { label: 'Center', isCadIcon: true, icon: <CadToolIcon command="ZOOM_EXTENTS" size={12} />, action: () => (onZoomToSelected ? onZoomToSelected() : onExecuteCommand('ZOOM_EXTENTS')) },
          { label: 'Object', isCadIcon: true, icon: <CadToolIcon command="ZOOM_EXTENTS" size={12} />, action: () => (onZoomToSelected ? onZoomToSelected() : onExecuteCommand('ZOOM_EXTENTS')) },
          { label: 'In', shortcut: 'ZI', divider: true, isCadIcon: true, icon: <CadToolIcon command="ZOOM_IN" size={12} />, action: () => onExecuteCommand('ZOOM_IN') },
          { label: 'Out', shortcut: 'ZO', isCadIcon: true, icon: <CadToolIcon command="ZOOM_OUT" size={12} />, action: () => onExecuteCommand('ZOOM_OUT') },
          { label: 'All', divider: true, isCadIcon: true, icon: <CadToolIcon command="ZOOM_EXTENTS" size={12} />, action: () => onExecuteCommand('ZOOM_EXTENTS') },
          { label: 'Extents', shortcut: 'ZE', isCadIcon: true, icon: <CadToolIcon command="ZOOM_EXTENTS" size={12} />, action: () => onExecuteCommand('ZOOM_EXTENTS') },
        ],
      },
      {
        label: 'Pan',
        isCadIcon: true,
        icon: <CadToolIcon command="PAN" size={12} />,
        submenu: [
          { label: 'Realtime', shortcut: 'P', isCadIcon: true, icon: <CadToolIcon command="PAN" size={12} />, action: () => onExecuteCommand('PAN') },
          { label: 'Point', isCadIcon: true, icon: <CadToolIcon command="PAN" size={12} />, action: () => onExecuteCommand('PAN') },
          { label: 'Left', divider: true, isCadIcon: true, icon: <CadToolIcon command="PAN" size={12} />, action: () => (onPanStep ? onPanStep(1, 0) : onExecuteCommand('PAN')) },
          { label: 'Right', isCadIcon: true, icon: <CadToolIcon command="PAN" size={12} />, action: () => (onPanStep ? onPanStep(-1, 0) : onExecuteCommand('PAN')) },
          { label: 'Up', isCadIcon: true, icon: <CadToolIcon command="PAN" size={12} />, action: () => (onPanStep ? onPanStep(0, 1) : onExecuteCommand('PAN')) },
          { label: 'Down', isCadIcon: true, icon: <CadToolIcon command="PAN" size={12} />, action: () => (onPanStep ? onPanStep(0, -1) : onExecuteCommand('PAN')) },
        ],
      },
      {
        label: 'SteeringWheels',
        checked: doc.settings.navBarVisible !== false && doc.settings.viewCubeVisible !== false,
        isCadIcon: true,
        icon: <CadToolIcon command="STEERINGWHEELS" size={12} />,
        action: () => onExecuteCommand('STEERINGWHEELS'),
      },
      {
        label: 'ShowMotion',
        isCadIcon: true,
        icon: <CadToolIcon command="SHOWMOTION" size={12} />,
        action: () => onExecuteCommand('SHOWMOTION'),
      },
      {
        label: 'Orbit',
        isCadIcon: true,
        icon: <CadToolIcon command="3DORBIT" size={12} />,
        submenu: [
          { label: 'Constrained Orbit', shortcut: '3DO', isCadIcon: true, icon: <CadToolIcon command="3DORBIT" size={12} />, action: () => onExecuteCommand('3DORBIT') },
          { label: 'Free Orbit', isCadIcon: true, icon: <CadToolIcon command="3DORBIT" size={12} />, action: () => onExecuteCommand('3DORBIT') },
          { label: 'Continuous Orbit', isCadIcon: true, icon: <CadToolIcon command="ANIPATH" size={12} />, action: () => onExecuteCommand('ANIPATH') },
          { label: '2D Drafting Plan', divider: true, checked: moduleMode === '2d', isCadIcon: true, icon: <CadToolIcon command="UI_MODE_2D" size={12} />, action: () => onChangeModuleMode?.('2d') },
          { label: 'Split 2D Plan + 3D Orbit', checked: moduleMode === 'split', isCadIcon: true, icon: <CadToolIcon command="UI_MODE_SPLIT" size={12} />, action: () => onChangeModuleMode?.('split') },
          { label: 'Full 3D Modeling Viewport', checked: moduleMode === '3d', isCadIcon: true, icon: <CadToolIcon command="UI_MODE_3D" size={12} />, action: () => onChangeModuleMode?.('3d') },
          { label: 'Section Plane (Live Slice)', divider: true, shortcut: 'SEC', isCadIcon: true, icon: <CadToolIcon command="SECTIONPLANE" size={12} />, action: () => onExecuteCommand('SECTIONPLANE') },
        ],
      },
      {
        label: 'Camera',
        isCadIcon: true,
        icon: <CadToolIcon command="CAMERA" size={12} />,
        submenu: [
          { label: 'Set Camera', isCadIcon: true, icon: <CadToolIcon command="CAMERA" size={12} />, action: () => onExecuteCommand('CAMERA') },
          { label: 'Create Camera', shortcut: 'CAM', isCadIcon: true, icon: <CadToolIcon command="CAMERA" size={12} />, action: () => onExecuteCommand('CAMERA') },
          { label: 'Parallel (Orthographic)', divider: true, checked: (doc.settings.projection3d || 'perspective') === 'orthographic', action: () => onSetProjection3d?.('orthographic') },
          { label: 'Perspective', checked: (doc.settings.projection3d || 'perspective') === 'perspective', action: () => onSetProjection3d?.('perspective') },
        ],
      },
      {
        label: 'Walk and Fly',
        isCadIcon: true,
        icon: <CadToolIcon command="WALK" size={12} />,
        submenu: [
          { label: 'Walk', shortcut: '3DWALK', isCadIcon: true, icon: <CadToolIcon command="WALK" size={12} />, action: () => onExecuteCommand('WALK') },
          { label: 'Fly', shortcut: '3DFLY', isCadIcon: true, icon: <CadToolIcon command="FLY" size={12} />, action: () => onExecuteCommand('FLY') },
          { label: 'Walk and Fly Settings...', divider: true, isCadIcon: true, icon: <CadToolIcon command="OPTIONS" size={12} />, action: () => onOpenModal('settings') },
        ],
      },
      {
        label: 'Clean Screen',
        shortcut: 'Ctrl+0',
        divider: true,
        checked: cleanScreen,
        isCadIcon: true,
        icon: <CadToolIcon command="CLEANSCREEN" size={12} />,
        action: () => (onToggleCleanScreen ? onToggleCleanScreen() : onExecuteCommand('CLEANSCREEN')),
      },
      {
        label: 'Viewports',
        divider: true,
        isCadIcon: true,
        icon: <CadToolIcon command="VPORTS" size={12} />,
        submenu: [
          { label: 'Named Viewports...', isCadIcon: true, icon: <CadToolIcon command="VPORTS" size={12} />, action: () => (onOpenMultiViewport ? onOpenMultiViewport() : onExecuteCommand('VPORTS')) },
          { label: 'Multi-Viewport Builder...', shortcut: 'VPORTS', isCadIcon: true, icon: <CadToolIcon command="VPORTS" size={12} />, action: () => (onOpenMultiViewport ? onOpenMultiViewport() : onExecuteCommand('VPORTS')) },
          { label: '1 Viewport', divider: true, isCadIcon: true, icon: <CadToolIcon command="MVIEW" size={12} />, action: () => (onApplyViewportPresetCount ? onApplyViewportPresetCount(1) : onExecuteCommand('MVIEW')) },
          { label: '2 Viewports', isCadIcon: true, icon: <CadToolIcon command="VPORTS" size={12} />, action: () => (onApplyViewportPresetCount ? onApplyViewportPresetCount(2) : onExecuteCommand('VPORTS')) },
          { label: '3 Viewports', isCadIcon: true, icon: <CadToolIcon command="VPORTS" size={12} />, action: () => (onApplyViewportPresetCount ? onApplyViewportPresetCount(3) : onExecuteCommand('VPORTS')) },
          { label: '4 Viewports', isCadIcon: true, icon: <CadToolIcon command="VPORTS" size={12} />, action: () => (onApplyViewportPresetCount ? onApplyViewportPresetCount(4) : onExecuteCommand('VPORTS')) },
          { label: 'Polygonal Viewport', divider: true, shortcut: 'MV', isCadIcon: true, icon: <CadToolIcon command="MVIEW" size={12} />, action: () => onExecuteCommand('MVIEW') },
          { label: 'Object', isCadIcon: true, icon: <CadToolIcon command="MVIEW" size={12} />, action: () => onExecuteCommand('MVIEW') },
          { label: 'Clip', shortcut: 'VPCLIP', isCadIcon: true, icon: <CadToolIcon command="VPCLIP" size={12} />, action: () => (onLayoutAction ? onLayoutAction({ type: 'clip_viewport', shape: 'octagonal' }) : onExecuteCommand('VPCLIP')) },
          { label: 'Join', isCadIcon: true, icon: <CadToolIcon command="VPORTS" size={12} />, action: () => onExecuteCommand('VPORTS') },
          { label: 'Enter Model Space (VP)', divider: true, shortcut: 'MS', isCadIcon: true, icon: <CadToolIcon command="MSPACE" size={12} />, action: () => onExecuteCommand('MSPACE') },
          { label: 'Exit to Paper Space', shortcut: 'PS', isCadIcon: true, icon: <CadToolIcon command="PSPACE" size={12} />, action: () => onExecuteCommand('PSPACE') },
          { label: isModelSpace ? 'Switch to Layout (Paper Space)' : 'Switch to Model Space', isCadIcon: true, icon: <CadToolIcon command="UI_MODEL_PAPER" size={12} />, action: () => onToggleModelPaper?.() },
        ],
      },
      {
        label: 'Named Views...',
        shortcut: 'V',
        isCadIcon: true,
        icon: <CadToolIcon command="VIEW" size={12} />,
        action: () => (onOpenSystemModal ? onOpenSystemModal('view') : onExecuteCommand('VIEW')),
      },
      {
        label: '3D Views',
        isCadIcon: true,
        icon: <CadToolIcon command="VPOINT3D" size={12} />,
        submenu: [
          { label: 'Viewpoint Presets...', isCadIcon: true, icon: <CadToolIcon command="VPOINT3D" size={12} />, action: () => (onOpenSystemModal ? onOpenSystemModal('view') : onExecuteCommand('VPOINT3D')) },
          { label: 'Viewpoint...', isCadIcon: true, icon: <CadToolIcon command="VPOINT3D" size={12} />, action: () => onExecuteCommand('VPOINT3D') },
          {
            label: 'Plan View',
            divider: true,
            isCadIcon: true,
            icon: <CadToolIcon command="UI_MODE_2D" size={12} />,
            submenu: [
              { label: 'Current UCS', isCadIcon: true, icon: <CadToolIcon command="UI_MODE_2D" size={12} />, action: () => onChangeModuleMode?.('2d') },
              { label: 'World UCS', isCadIcon: true, icon: <CadToolIcon command="UCSICON" size={12} />, action: () => onSetUcsIcon?.('wcs') },
              { label: 'Top Plan', isCadIcon: true, icon: <CadToolIcon command="VPOINT3D" size={12} />, action: () => onRequestView3dPreset?.('top') },
            ],
          },
          { label: 'Top', divider: true, isCadIcon: true, icon: <CadToolIcon command="VPOINT3D" size={12} />, action: () => onRequestView3dPreset?.('top') },
          { label: 'Bottom', isCadIcon: true, icon: <CadToolIcon command="VPOINT3D" size={12} />, action: () => onRequestView3dPreset?.('bottom') },
          { label: 'Left', isCadIcon: true, icon: <CadToolIcon command="VPOINT3D" size={12} />, action: () => onRequestView3dPreset?.('left') },
          { label: 'Right', isCadIcon: true, icon: <CadToolIcon command="VPOINT3D" size={12} />, action: () => onRequestView3dPreset?.('right') },
          { label: 'Front', isCadIcon: true, icon: <CadToolIcon command="VPOINT3D" size={12} />, action: () => onRequestView3dPreset?.('front') },
          { label: 'Back', isCadIcon: true, icon: <CadToolIcon command="VPOINT3D" size={12} />, action: () => onRequestView3dPreset?.('back') },
          { label: 'SW Isometric', divider: true, isCadIcon: true, icon: <CadToolIcon command="VPOINT3D" size={12} />, action: () => (onRequestView3dPreset ? onRequestView3dPreset('sw_iso') : onExecuteCommand('VPOINT3D')) },
          { label: 'SE Isometric', isCadIcon: true, icon: <CadToolIcon command="VPOINT3D" size={12} />, action: () => onRequestView3dPreset?.('se_iso') },
          { label: 'NE Isometric', isCadIcon: true, icon: <CadToolIcon command="VPOINT3D" size={12} />, action: () => onRequestView3dPreset?.('ne_iso') },
          { label: 'NW Isometric', isCadIcon: true, icon: <CadToolIcon command="VPOINT3D" size={12} />, action: () => onRequestView3dPreset?.('nw_iso') },
        ],
      },
      {
        label: 'Create Camera',
        isCadIcon: true,
        icon: <CadToolIcon command="CAMERA" size={12} />,
        action: () => onExecuteCommand('CAMERA'),
      },
      {
        label: 'Show Annotative Objects',
        divider: true,
        isCadIcon: true,
        icon: <CadToolIcon command="CANNOSCALE" size={12} />,
        submenu: [
          { label: 'Current Scale Only', checked: !doc.settings.annoAllVisible, action: () => onSetAnnoAllVisible?.(false) },
          { label: 'All Scales', checked: Boolean(doc.settings.annoAllVisible), action: () => onSetAnnoAllVisible?.(true) },
          { label: 'Annotation Scale...', divider: true, shortcut: 'CANNOSCALE', isCadIcon: true, icon: <CadToolIcon command="CANNOSCALE" size={12} />, action: () => (onOpenSystemModal ? onOpenSystemModal('cannoscale') : onExecuteCommand('CANNOSCALE')) },
        ],
      },
      {
        label: 'Hide',
        divider: true,
        isCadIcon: true,
        icon: <CadToolIcon command="HIDE" size={12} />,
        action: () => onExecuteCommand('HIDE'),
      },
      {
        label: 'Visual Styles',
        isCadIcon: true,
        icon: <CadToolIcon command="VISUALSTYLES" size={12} />,
        submenu: [
          {
            label: '2D Wireframe',
            checked: (doc.settings.visualStyle || '2d_wireframe') === '2d_wireframe' && moduleMode === '2d',
            isCadIcon: true,
            icon: <CadToolIcon command="VISUALSTYLES" size={12} />,
            action: () => {
              onChangeModuleMode?.('2d');
              onSetVisualStyle?.('2d_wireframe');
            },
          },
          { label: 'Conceptual', checked: (doc.settings.visualStyle3d || 'realistic') === 'conceptual' && moduleMode !== '2d', isCadIcon: true, icon: <CadToolIcon command="VISUALSTYLES" size={12} />, action: () => onSetVisualStyle3d?.('conceptual') },
          { label: 'Hidden', checked: (doc.settings.visualStyle3d || 'realistic') === 'hidden_3d' && moduleMode !== '2d', isCadIcon: true, icon: <CadToolIcon command="HIDE" size={12} />, action: () => onSetVisualStyle3d?.('hidden_3d') },
          { label: 'Realistic', checked: (doc.settings.visualStyle3d || 'realistic') === 'realistic' && moduleMode !== '2d', isCadIcon: true, icon: <CadToolIcon command="RENDER" size={12} />, action: () => onSetVisualStyle3d?.('realistic') },
          { label: 'Shaded', checked: doc.settings.visualStyle === 'shaded_fills' && moduleMode === '2d', isCadIcon: true, icon: <CadToolIcon command="VISUALSTYLES" size={12} />, action: () => { onChangeModuleMode?.('2d'); onSetVisualStyle?.('shaded_fills'); } },
          { label: 'Shaded with Edges', checked: (doc.settings.visualStyle3d || 'realistic') === 'shaded_edges' && moduleMode !== '2d', isCadIcon: true, icon: <CadToolIcon command="VISUALSTYLES" size={12} />, action: () => onSetVisualStyle3d?.('shaded_edges') },
          { label: 'Technical Blueprint', checked: doc.settings.visualStyle === 'technical_blueprint', isCadIcon: true, icon: <CadToolIcon command="VISUALSTYLES" size={12} />, action: () => onSetVisualStyle?.('technical_blueprint') },
          { label: 'Monochrome CAD', checked: doc.settings.visualStyle === 'monochrome_cad', isCadIcon: true, icon: <CadToolIcon command="VISUALSTYLES" size={12} />, action: () => onSetVisualStyle?.('monochrome_cad') },
          { label: 'Wireframe (3D)', checked: (doc.settings.visualStyle3d || 'realistic') === 'wireframe_3d' && moduleMode !== '2d', isCadIcon: true, icon: <CadToolIcon command="VISUALSTYLES" size={12} />, action: () => onSetVisualStyle3d?.('wireframe_3d') },
          { label: 'X-Ray', checked: (doc.settings.visualStyle3d || 'realistic') === 'xray_3d' && moduleMode !== '2d', isCadIcon: true, icon: <CadToolIcon command="VISUALSTYLES" size={12} />, action: () => onSetVisualStyle3d?.('xray_3d') },
          { label: 'High Contrast', checked: doc.settings.visualStyle === 'high_contrast', isCadIcon: true, icon: <CadToolIcon command="VISUALSTYLES" size={12} />, action: () => onSetVisualStyle?.('high_contrast') },
          { label: 'Visual Styles Manager...', divider: true, shortcut: 'VS', isCadIcon: true, icon: <CadToolIcon command="VISUALSTYLES" size={12} />, action: () => (onOpenSystemModal ? onOpenSystemModal('visualstyles') : onExecuteCommand('VISUALSTYLES')) },
        ],
      },
      {
        label: 'Render',
        isCadIcon: true,
        icon: <CadToolIcon command="RENDER" size={12} />,
        submenu: [
          { label: 'Render', shortcut: 'RR', isCadIcon: true, icon: <CadToolIcon command="RENDER" size={12} />, action: () => onExecuteCommand('RENDER') },
          { label: 'Render to PNG Image...', isCadIcon: true, icon: <CadToolIcon command="UI_EXPORT" size={12} />, action: () => onFileAction('export_png') },
          { label: 'Render to Vector PDF...', isCadIcon: true, icon: <CadToolIcon command="UI_EXPORT" size={12} />, action: () => onFileAction('export_pdf') },
          { label: 'Plot / Render Setup...', divider: true, isCadIcon: true, icon: <CadToolIcon command="PRINT" size={12} />, action: () => onFileAction('print') },
          { label: 'Show Review Markups', checked: doc.settings.showMarkups !== false, isCadIcon: true, icon: <CadToolIcon command="MARKUP_TOGGLE" size={12} />, action: () => onToggleShowMarkups?.() },
        ],
      },
      {
        label: 'Motion Path Animations...',
        isCadIcon: true,
        icon: <CadToolIcon command="ANIPATH" size={12} />,
        action: () => onExecuteCommand('ANIPATH'),
      },
      {
        label: 'Display',
        divider: true,
        isCadIcon: true,
        icon: <CadToolIcon command="UCSICON" size={12} />,
        submenu: [
          {
            label: 'UCS Icon',
            isCadIcon: true,
            icon: <CadToolIcon command="UCSICON" size={12} />,
            submenu: [
              { label: 'On', checked: doc.settings.ucsIconVisible !== false, action: () => (onSetUcsIcon ? onSetUcsIcon('toggle') : onExecuteCommand('UCSICON')) },
              { label: 'Origin', checked: doc.settings.ucsIconAtOrigin !== false, action: () => onSetUcsIcon?.('origin') },
              { label: 'Reset to World (WCS)', divider: true, action: () => onSetUcsIcon?.('wcs') },
            ],
          },
          { label: 'ViewCube', checked: doc.settings.viewCubeVisible !== false, action: () => onToggleViewCube?.() },
          { label: 'Navigation Bar', checked: doc.settings.navBarVisible !== false, action: () => onToggleNavBar?.() },
          { label: 'Command Line', divider: true, shortcut: 'Ctrl+9', checked: showCommandLine, isCadIcon: true, icon: <CadToolIcon command="UI_CMD_LINE" size={12} />, action: () => onToggleCommandLine?.() },
          { label: 'Status Bar', checked: showStatusBar, action: () => onToggleStatusBar?.() },
          { label: 'File Tabs', checked: showFileTabs, isCadIcon: true, icon: <CadToolIcon command="UI_FILE_TABS" size={12} />, action: () => onToggleFileTabs?.() },
          { label: 'Layout Tabs', checked: showLayoutTabs, isCadIcon: true, icon: <CadToolIcon command="UI_LAYOUT_TABS" size={12} />, action: () => onToggleLayoutTabs?.() },
          {
            label: 'Ribbon (Drafting & Annotation)',
            checked: showRibbon && workspacePreset === 'drafting' && workspaceMode !== 'fastview',
            isCadIcon: true,
            icon: <CadToolIcon command="LAYER" size={12} />,
            action: () => {
              onSetWorkspaceMode?.('edit');
              onChangeWorkspacePreset?.(workspacePreset === 'drafting' ? 'classic' : 'drafting');
            },
          },
          { label: 'Docking Palettes', checked: showRightPanels, isCadIcon: true, icon: <CadToolIcon command="PROPERTIES" size={12} />, action: onToggleRightPanels },
          { label: 'Lock UI Layout', divider: true, checked: lockUi, action: () => (onToggleLockUi ? onToggleLockUi() : onExecuteCommand('LOCKUI')) },
          { label: 'UI Architecture & Panels...', action: () => (onOpenUiManager ? onOpenUiManager() : onExecuteCommand('UIMANAGER')) },
          { label: 'DWG FastView Mode', checked: workspaceMode === 'fastview', isCadIcon: true, icon: <CadToolIcon command="ZOOM_WINDOW" size={12} />, action: onToggleWorkspaceMode },
          { label: 'Cycle Background Theme', divider: true, isCadIcon: true, icon: <CadToolIcon command="UI_BG_THEME" size={12} />, action: onCycleBgColor },
          { label: 'Find Text in Drawing...', shortcut: 'Ctrl+F', isCadIcon: true, icon: <CadToolIcon command="FIND" size={12} />, action: onOpenFind },
        ],
      },
      {
        label: 'Toolbars...',
        isCadIcon: true,
        icon: <CadToolIcon command="UI_TOOLBARS" size={12} />,
        action: () => onOpenModal('toolbar_customize'),
      },
    ],
    Insert: [
      { label: 'DWG Reference...', isCadIcon: true, icon: <CadToolIcon command="DWGATTACH" size={12} />, action: () => onExecuteCommand('DWGATTACH') },
      { label: 'DWF Underlay...', isCadIcon: true, icon: <CadToolIcon command="DWFATTACH" size={12} />, action: () => onExecuteCommand('DWFATTACH') },
      { label: 'DGN Underlay...', isCadIcon: true, icon: <CadToolIcon command="DGNATTACH" size={12} />, action: () => onExecuteCommand('DGNATTACH') },
      { label: 'PDF Underlay...', isCadIcon: true, icon: <CadToolIcon command="PDFATTACH" size={12} />, action: () => onExecuteCommand('PDFATTACH') },
      { label: 'Raster Image Reference...', isCadIcon: true, icon: <CadToolIcon command="IMAGEATTACH" size={12} />, action: () => onExecuteCommand('IMAGEATTACH') },
      { label: 'Field...', isCadIcon: true, icon: <CadToolIcon command="FIELD" size={12} />, action: () => onExecuteCommand('FIELD') },
      {
        label: 'Layout',
        divider: true,
        isCadIcon: true,
        icon: <CadToolIcon command="NEWLAYOUT" size={12} />,
        submenu: [
          { label: 'New Layout', isCadIcon: true, icon: <CadToolIcon command="NEWLAYOUT" size={12} />, action: () => (onLayoutAction ? onLayoutAction({ type: 'new_layout' }) : onExecuteCommand('NEWLAYOUT')) },
          { label: 'Layout from Template...', isCadIcon: true, icon: <CadToolIcon command="NEW" size={12} />, action: () => onOpenModal('templates') },
          { label: 'Create Block...', isCadIcon: true, icon: <CadToolIcon command="BLOCK" size={12} />, action: onCreateBlock },
          { label: 'Page Setup Manager...', divider: true, isCadIcon: true, icon: <CadToolIcon command="PAGESETUP" size={12} />, action: () => onOpenModal('pagesetup') },
          { label: 'Layout Viewport (Rectangular)', divider: true, shortcut: 'MV', isCadIcon: true, icon: <CadToolIcon command="MVIEW" size={12} />, action: () => onExecuteCommand('MVIEW') },
          {
            label: 'Multi-Viewport Builder...',
            shortcut: 'VPORTS',
            isCadIcon: true,
            icon: <CadToolIcon command="VPORTS" size={12} />,
            action: () => (onOpenMultiViewport ? onOpenMultiViewport() : onExecuteCommand('VPORTS')),
          },
          {
            label: isModelSpace ? 'Switch to Layout (Paper Space)' : 'Switch to Model Space',
            divider: true,
            checked: !isModelSpace,
            isCadIcon: true,
            icon: <CadToolIcon command="UI_LAYOUT_TABS" size={12} />,
            action: () => onToggleModelPaper?.(),
          },
        ],
      },
      { label: '3D Studio...', divider: true, isCadIcon: true, icon: <CadToolIcon command="3DSIN" size={12} />, action: () => onExecuteCommand('3DSIN') },
      { label: 'ACIS File...', isCadIcon: true, icon: <CadToolIcon command="ACISIN" size={12} />, action: () => onExecuteCommand('ACISIN') },
      { label: 'Drawing Exchange Binary...', isCadIcon: true, icon: <CadToolIcon command="DXBIN" size={12} />, action: () => onExecuteCommand('DXBIN') },
      { label: 'Windows Metafile...', isCadIcon: true, icon: <CadToolIcon command="WMFIN" size={12} />, action: () => onExecuteCommand('WMFIN') },
      { label: 'OLE Object...', isCadIcon: true, icon: <CadToolIcon command="INSERTOBJ" size={12} />, action: () => onExecuteCommand('INSERTOBJ') },
      { label: 'Blocks Palette...', divider: true, isCadIcon: true, icon: <CadToolIcon command="INSERT" size={12} />, action: () => onTogglePanelTab('blocks') },
      { label: 'External References...', isCadIcon: true, icon: <CadToolIcon command="XREF" size={12} />, action: () => (onOpenSystemModal ? onOpenSystemModal('xref') : onExecuteCommand('XREF')) },
      { label: 'Hyperlink...', divider: true, shortcut: 'Ctrl+K', isCadIcon: true, icon: <CadToolIcon command="HYPERLINK" size={12} />, action: () => onExecuteCommand('HYPERLINK') },
    ],
    Format: [
      { label: 'Layer...', shortcut: 'LA', isCadIcon: true, icon: <CadToolIcon command="LAYER" size={12} />, action: () => onTogglePanelTab('layers') },
      { label: 'Layer States Manager...', shortcut: 'LAS', isCadIcon: true, icon: <CadToolIcon command="LAYERSTATE" size={12} />, action: () => (onOpenSystemModal ? onOpenSystemModal('layerstate') : onExecuteCommand('LAYERSTATE')) },
      {
        label: 'Layer Tools',
        isCadIcon: true,
        icon: <CadToolIcon command="LAYISO" size={12} />,
        submenu: [
          { label: 'Layer Previous', shortcut: 'LAYERP', isCadIcon: true, icon: <CadToolIcon command="LAYERP" size={12} />, action: () => onExecuteCommand('LAYERP') },
          { label: "Make Object's Layer Current", shortcut: 'LAYMCUR', isCadIcon: true, icon: <CadToolIcon command="LAYMCUR" size={12} />, action: () => onExecuteCommand('LAYMCUR') },
          { label: 'Change to Current Layer', shortcut: 'LAYCUR', isCadIcon: true, icon: <CadToolIcon command="LAYCUR" size={12} />, action: () => onExecuteCommand('LAYCUR') },
          { label: 'Isolate', divider: true, shortcut: 'LAYISO', isCadIcon: true, icon: <CadToolIcon command="LAYISO" size={12} />, action: () => onExecuteCommand('LAYISO') },
          { label: 'Unisolate', shortcut: 'LAYUNISO', isCadIcon: true, icon: <CadToolIcon command="LAYUNISO" size={12} />, action: () => onExecuteCommand('LAYUNISO') },
          { label: 'Freeze', shortcut: 'LAYFRZ', isCadIcon: true, icon: <CadToolIcon command="LAYFRZ" size={12} />, action: () => onExecuteCommand('LAYFRZ') },
          { label: 'Off', shortcut: 'LAYOFF', isCadIcon: true, icon: <CadToolIcon command="LAYOFF" size={12} />, action: () => onExecuteCommand('LAYOFF') },
          { label: 'Lock', shortcut: 'LAYLCK', isCadIcon: true, icon: <CadToolIcon command="LAYLCK" size={12} />, action: () => onExecuteCommand('LAYLCK') },
          { label: 'Unlock', shortcut: 'LAYULK', isCadIcon: true, icon: <CadToolIcon command="LAYULK" size={12} />, action: () => onExecuteCommand('LAYULK') },
          { label: 'Turn All Layers On', divider: true, shortcut: 'LAYON', isCadIcon: true, icon: <CadToolIcon command="LAYON" size={12} />, action: () => onExecuteCommand('LAYON') },
          { label: 'Thaw All Layers', shortcut: 'LAYTHW', isCadIcon: true, icon: <CadToolIcon command="LAYTHW" size={12} />, action: () => onExecuteCommand('LAYTHW') },
        ],
      },
      { label: 'Color...', shortcut: 'COL', isCadIcon: true, icon: <CadToolIcon command="COLOR" size={12} />, action: () => (onOpenSystemModal ? onOpenSystemModal('color') : onExecuteCommand('COLOR')) },
      { label: 'Linetype...', shortcut: 'LT', isCadIcon: true, icon: <CadToolIcon command="LTYPE" size={12} />, action: () => (onOpenSystemModal ? onOpenSystemModal('ltype') : onExecuteCommand('LTYPE')) },
      { label: 'Lineweight...', shortcut: 'LW', isCadIcon: true, icon: <CadToolIcon command="LWEIGHT" size={12} />, action: () => (onOpenSystemModal ? onOpenSystemModal('lweight') : onExecuteCommand('LWEIGHT')) },
      { label: 'Transparency', isCadIcon: true, icon: <CadToolIcon command="CETRANSPARENCY" size={12} />, action: () => (onOpenSystemModal ? onOpenSystemModal('transparency') : onExecuteCommand('CETRANSPARENCY')) },
      { label: 'Scale List...', isCadIcon: true, icon: <CadToolIcon command="SCALELISTEDIT" size={12} />, action: () => (onOpenSystemModal ? onOpenSystemModal('scalelist') : onExecuteCommand('SCALELISTEDIT')) },
      { label: 'Text Style...', divider: true, shortcut: 'ST', isCadIcon: true, icon: <CadToolIcon command="STYLE" size={12} />, action: () => (onOpenSystemModal ? onOpenSystemModal('style') : onExecuteCommand('STYLE')) },
      { label: 'Dimension Style...', shortcut: 'D', isCadIcon: true, icon: <CadToolIcon command="DIMSTYLE" size={12} />, action: () => onOpenModal('dimstyle') },
      { label: 'Table Style...', shortcut: 'TS', isCadIcon: true, icon: <CadToolIcon command="TABLESTYLE" size={12} />, action: () => (onOpenSystemModal ? onOpenSystemModal('tablestyle') : onExecuteCommand('TABLESTYLE')) },
      { label: 'Multileader Style', shortcut: 'MLS', isCadIcon: true, icon: <CadToolIcon command="MLEADERSTYLE" size={12} />, action: () => (onOpenSystemModal ? onOpenSystemModal('mleaderstyle') : onExecuteCommand('MLEADERSTYLE')) },
      { label: 'Plot Style...', isCadIcon: true, icon: <CadToolIcon command="PLOTSTYLE" size={12} />, action: () => (onOpenSystemModal ? onOpenSystemModal('plotstyle') : onExecuteCommand('PLOTSTYLE')) },
      { label: 'Point Style...', isCadIcon: true, icon: <CadToolIcon command="DDPTYPE" size={12} />, action: () => (onOpenSystemModal ? onOpenSystemModal('ddptype') : onExecuteCommand('DDPTYPE')) },
      { label: 'Multiline Style...', isCadIcon: true, icon: <CadToolIcon command="MLSTYLE" size={12} />, action: () => (onOpenSystemModal ? onOpenSystemModal('mlstyle') : onExecuteCommand('MLSTYLE')) },
      { label: 'Units...', divider: true, shortcut: 'UN', isCadIcon: true, icon: <CadToolIcon command="UNITS" size={12} />, action: () => onOpenModal('units') },
      { label: 'Thickness', isCadIcon: true, icon: <CadToolIcon command="THICKNESS" size={12} />, action: () => (onOpenSystemModal ? onOpenSystemModal('thickness') : onExecuteCommand('THICKNESS')) },
      { label: 'Drawing Limits', isCadIcon: true, icon: <CadToolIcon command="LIMITS" size={12} />, action: () => (onOpenSystemModal ? onOpenSystemModal('limits') : onExecuteCommand('LIMITS')) },
      { label: 'Rename...', divider: true, shortcut: 'REN', isCadIcon: true, icon: <CadToolIcon command="RENAME" size={12} />, action: () => (onOpenSystemModal ? onOpenSystemModal('rename') : onExecuteCommand('RENAME')) },
    ],
    Tools: [
      {
        label: 'Workspaces',
        isCadIcon: true,
        icon: <CadToolIcon command="WSSETTINGS" size={12} />,
        submenu: [
          ...(workspaceProfiles && workspaceProfiles.length > 0
            ? workspaceProfiles.map((wp) => ({
                label: wp.name,
                shortcut: wp.builtIn
                  ? wp.basePreset === 'world3d'
                    ? 'Civil 3D'
                    : wp.basePreset === 'modeling3d'
                      ? '3D'
                      : wp.basePreset === 'classic'
                        ? 'Classic'
                        : 'Ribbon'
                  : 'Custom',
                checked: workspaceMode === 'edit' && (activeWorkspaceId || workspacePreset) === wp.id,
                action: () => {
                  onSetWorkspaceMode?.('edit');
                  if (onSelectWorkspaceProfile) {
                    onSelectWorkspaceProfile(wp.id);
                  } else {
                    onChangeWorkspacePreset?.(wp.basePreset);
                  }
                },
              }))
            : [
                {
                  label: 'Drafting & Annotation',
                  checked: workspacePreset === 'drafting' && workspaceMode === 'edit',
                  action: () => {
                    onSetWorkspaceMode?.('edit');
                    onChangeWorkspacePreset?.('drafting');
                  },
                },
                {
                  label: 'CAD Classic',
                  checked: workspacePreset === 'classic' && workspaceMode === 'edit',
                  action: () => {
                    onSetWorkspaceMode?.('edit');
                    onChangeWorkspacePreset?.('classic');
                  },
                },
                {
                  label: '3D Modeling',
                  checked: workspacePreset === 'modeling3d' && workspaceMode === 'edit',
                  action: () => {
                    onSetWorkspaceMode?.('edit');
                    onChangeWorkspacePreset?.('modeling3d');
                  },
                },
                {
                  label: '3D World',
                  shortcut: 'Civil 3D',
                  checked: workspacePreset === 'world3d' && workspaceMode === 'edit',
                  action: () => {
                    onSetWorkspaceMode?.('edit');
                    onChangeWorkspacePreset?.('world3d');
                  },
                },
              ]),
          {
            label: 'Save Current As...',
            shortcut: 'WSSAVE',
            divider: true,
            isCadIcon: true,
            icon: <CadToolIcon command="WSSAVE" size={12} />,
            action: () =>
              onOpenWorkspaceSaveAs ? onOpenWorkspaceSaveAs() : onExecuteCommand('WSSAVE'),
          },
          {
            label: 'Workspace Settings...',
            shortcut: 'WSSETTINGS',
            isCadIcon: true,
            icon: <CadToolIcon command="WSSETTINGS" size={12} />,
            action: () =>
              onOpenWorkspaceSettings ? onOpenWorkspaceSettings() : onExecuteCommand('WSSETTINGS'),
          },
          {
            label: 'Customize...',
            shortcut: 'CUI',
            isCadIcon: true,
            icon: <CadToolIcon command="CUI" size={12} />,
            action: () =>
              onCustomizeToolbar ? onCustomizeToolbar('draw') : onOpenModal('toolbar_customize'),
          },
          {
            label: 'DWG FastView (Inspect)',
            divider: true,
            checked: workspaceMode === 'fastview',
            action: () => onSetWorkspaceMode?.('fastview'),
          },
        ],
      },
      {
        label: 'Palettes',
        isCadIcon: true,
        icon: <CadToolIcon command="PROPERTIES" size={12} />,
        submenu: [
          { label: 'Ribbon', checked: workspacePreset === 'drafting' && !ribbonCollapsed, action: () => onToggleRibbonCollapsed?.() },
          { label: 'Properties', shortcut: 'PR', isCadIcon: true, icon: <CadToolIcon command="PROPERTIES" size={12} />, action: () => onTogglePanelTab('properties') },
          { label: 'Layer Properties Manager', shortcut: 'LA', isCadIcon: true, icon: <CadToolIcon command="LAYER" size={12} />, action: () => onTogglePanelTab('layers') },
          { label: 'Layer States Manager...', shortcut: 'LAS', isCadIcon: true, icon: <CadToolIcon command="LAYERSTATE" size={12} />, action: () => onOpenSystemModal ? onOpenSystemModal('layerstate') : onExecuteCommand('LAYERSTATE') },
          { label: 'Blocks Palette', shortcut: 'I', isCadIcon: true, icon: <CadToolIcon command="BLOCK" size={12} />, action: () => onTogglePanelTab('blocks') },
          { label: 'Groups Palette', shortcut: 'G', isCadIcon: true, icon: <CadToolIcon command="GROUP" size={12} />, action: () => onTogglePanelTab('groups') },
          { label: 'External References', shortcut: 'XR', isCadIcon: true, icon: <CadToolIcon command="XREF" size={12} />, action: () => onTogglePanelTab('xrefs') },
          { label: 'QuickCalc', shortcut: 'QC', isCadIcon: true, icon: <CadToolIcon command="QUICKCALC" size={12} />, action: () => onExecuteCommand('QUICKCALC') },
          { label: 'Design & Units', isCadIcon: true, icon: <CadToolIcon command="UI_DESIGN" size={12} />, action: () => onTogglePanelTab('design') },
          { label: 'Drawing Explorer', isCadIcon: true, icon: <CadToolIcon command="UI_EXPLORER" size={12} />, action: () => onTogglePanelTab('explorer') },
          { label: 'Markups & Review', isCadIcon: true, icon: <CadToolIcon command="MARKUP_TOGGLE" size={12} />, action: () => onTogglePanelTab('markups') },
          { label: 'Command Line', divider: true, shortcut: 'Ctrl+9', checked: showCommandLine, isCadIcon: true, icon: <CadToolIcon command="UI_CMD_LINE" size={12} />, action: () => onToggleCommandLine?.() },
        ],
      },
      {
        label: 'Toolbars',
        isCadIcon: true,
        icon: <CadToolIcon command="UI_TOOLBARS" size={12} />,
        submenu: [
          ...ALL_TOOLBAR_IDS.map((tbId) => ({
            label: TOOLBAR_DISPLAY_LABELS[tbId],
            checked: toolbarVisibility ? toolbarVisibility[tbId] !== false : true,
            action: () => onToggleToolbarVisibility?.(tbId),
          })),
          { label: 'Show All Toolbars', divider: true, action: () => onShowAllToolbars?.() },
          { label: 'Expand All Toolbars', action: () => onExpandAllToolbars?.() },
          { label: 'Collapse All Toolbars', action: () => onCollapseAllToolbars?.() },
          { label: 'Reset Toolbars', action: () => onResetToolbars?.() },
          { label: 'Customize Toolbars...', divider: true, isCadIcon: true, icon: <CadToolIcon command="CUI" size={12} />, action: () => onOpenModal('toolbar_customize') },
        ],
      },
      {
        label: 'Command Line',
        shortcut: 'Ctrl+9',
        checked: showCommandLine,
        isCadIcon: true,
        icon: <CadToolIcon command="UI_CMD_LINE" size={12} />,
        action: () => onToggleCommandLine?.(),
      },
      {
        label: 'UI Architecture & Panels...',
        action: () => (onOpenUiManager ? onOpenUiManager() : onExecuteCommand('UIMANAGER')),
      },
      {
        label: 'Lock UI Layout',
        checked: lockUi,
        action: () => (onToggleLockUi ? onToggleLockUi() : onExecuteCommand('LOCKUI')),
      },
      {
        label: 'Clean Screen',
        shortcut: 'Ctrl+0',
        checked: cleanScreen,
        isCadIcon: true,
        icon: <CadToolIcon command="CLEANSCREEN" size={12} />,
        action: () => onToggleCleanScreen?.(),
      },
      {
        label: 'Spelling',
        divider: true,
        shortcut: 'SP',
        isCadIcon: true,
        icon: <CadToolIcon command="SPELL" size={12} />,
        action: () => onExecuteCommand('SPELL'),
      },
      {
        label: 'Quick Select...',
        shortcut: 'QS',
        isCadIcon: true,
        icon: <CadToolIcon command="QSELECT" size={12} />,
        action: () => onExecuteCommand('QSELECT'),
      },
      {
        label: 'Draw Order',
        isCadIcon: true,
        icon: <CadToolIcon command="DRAWORDER" size={12} />,
        submenu: [
          { label: 'Bring to Front', shortcut: 'DR', isCadIcon: true, icon: <CadToolIcon command="DRAWORDER" size={12} />, action: () => onDrawOrder ? onDrawOrder('front') : onExecuteCommand('DRAWORDER') },
          { label: 'Send to Back', isCadIcon: true, icon: <CadToolIcon command="DRAWORDER" size={12} />, action: () => onDrawOrder ? onDrawOrder('back') : onExecuteCommand('DRAWORDER') },
          { label: 'Bring Above Objects', divider: true, action: () => onDrawOrder?.('above') },
          { label: 'Send Under Objects', action: () => onDrawOrder?.('below') },
          { label: 'Bring Text to Front', divider: true, action: () => onDrawOrder?.('text_front') },
          { label: 'Send Hatch to Back', action: () => onDrawOrder?.('hatch_back') },
        ],
      },
      {
        label: 'Isolate',
        isCadIcon: true,
        icon: <CadToolIcon command="ISOLATEOBJECTS" size={12} />,
        submenu: [
          { label: 'Isolate Objects', isCadIcon: true, icon: <CadToolIcon command="ISOLATEOBJECTS" size={12} />, action: () => onExecuteCommand('ISOLATEOBJECTS') },
          { label: 'Hide Objects', isCadIcon: true, icon: <CadToolIcon command="HIDEOBJECTS" size={12} />, action: () => onExecuteCommand('HIDEOBJECTS') },
          { label: 'End Object Isolation', divider: true, isCadIcon: true, icon: <CadToolIcon command="UNISOLATEOBJECTS" size={12} />, action: () => onExecuteCommand('UNISOLATEOBJECTS') },
        ],
      },
      {
        label: 'Inquiry',
        isCadIcon: true,
        icon: <CadToolIcon command="DIST" size={12} />,
        submenu: [
          { label: 'Distance', shortcut: 'DI', isCadIcon: true, icon: <CadToolIcon command="DIST" size={12} />, action: () => onExecuteCommand('DIST') },
          { label: 'Radius', isCadIcon: true, icon: <CadToolIcon command="MEASURERADIUS" size={12} />, action: () => onExecuteCommand('MEASURERADIUS') },
          { label: 'Angle', isCadIcon: true, icon: <CadToolIcon command="MEASUREANGLE" size={12} />, action: () => onExecuteCommand('MEASUREANGLE') },
          { label: 'Area', shortcut: 'AA', isCadIcon: true, icon: <CadToolIcon command="AREA" size={12} />, action: () => onExecuteCommand('AREA') },
          { label: 'Region/Mass Properties', shortcut: 'MASSPROP', isCadIcon: true, icon: <CadToolIcon command="MASSPROP" size={12} />, action: () => onExecuteCommand('MASSPROP') },
          { label: 'List', divider: true, shortcut: 'LI', isCadIcon: true, icon: <CadToolIcon command="LIST" size={12} />, action: () => onExecuteCommand('LIST') },
          { label: 'ID Point', shortcut: 'ID', isCadIcon: true, icon: <CadToolIcon command="ID" size={12} />, action: () => onExecuteCommand('ID') },
          { label: 'Time', isCadIcon: true, icon: <CadToolIcon command="TIME" size={12} />, action: () => onExecuteCommand('TIME') },
          { label: 'Status', isCadIcon: true, icon: <CadToolIcon command="STATUS" size={12} />, action: () => onExecuteCommand('STATUS') },
          { label: 'Set Variable', divider: true, shortcut: 'SET', isCadIcon: true, icon: <CadToolIcon command="SETVAR" size={12} />, action: () => onExecuteCommand('SETVAR') },
          { label: 'Calibrate Reference', shortcut: 'CAL', isCadIcon: true, icon: <CadToolIcon command="CALIBRATE" size={12} />, action: () => onExecuteCommand('CALIBRATE') },
        ],
      },
      {
        label: 'Update Fields',
        isCadIcon: true,
        icon: <CadToolIcon command="UPDATEFIELD" size={12} />,
        action: () => onExecuteCommand('UPDATEFIELD'),
      },
      {
        label: 'Block Editor',
        divider: true,
        shortcut: 'BE',
        isCadIcon: true,
        icon: <CadToolIcon command="BEDIT" size={12} />,
        action: () => onExecuteCommand('BEDIT'),
      },
      {
        label: 'Xref and Block In-place Editing',
        isCadIcon: true,
        icon: <CadToolIcon command="REFEDIT" size={12} />,
        submenu: [
          { label: 'Edit Reference In-Place', shortcut: 'REFEDIT', isCadIcon: true, icon: <CadToolIcon command="REFEDIT" size={12} />, action: () => onExecuteCommand('REFEDIT') },
          { label: 'External References...', shortcut: 'XR', isCadIcon: true, icon: <CadToolIcon command="XREF" size={12} />, action: () => onExecuteCommand('XREF') },
          { label: 'Open in Block Editor', shortcut: 'BE', isCadIcon: true, icon: <CadToolIcon command="BEDIT" size={12} />, action: () => onExecuteCommand('BEDIT') },
        ],
      },
      {
        label: 'Data Extraction...',
        shortcut: 'DX',
        isCadIcon: true,
        icon: <CadToolIcon command="DATAEXTRACTION" size={12} />,
        action: () => onExecuteCommand('DATAEXTRACTION'),
      },
      {
        label: 'Data Links',
        isCadIcon: true,
        icon: <CadToolIcon command="DATALINK" size={12} />,
        submenu: [
          { label: 'Data Link Manager...', shortcut: 'DL', isCadIcon: true, icon: <CadToolIcon command="DATALINK" size={12} />, action: () => onExecuteCommand('DATALINK') },
          { label: 'Update Data Links', isCadIcon: true, icon: <CadToolIcon command="DATALINKUPDATE" size={12} />, action: () => onExecuteCommand('DATALINKUPDATE') },
        ],
      },
      {
        label: 'Action Recorder',
        divider: true,
        isCadIcon: true,
        icon: <CadToolIcon command={actionRecording ? 'ACTSTOP' : 'ACTRECORD'} size={12} />,
        submenu: [
          { label: actionRecording ? 'Recording (Active)' : 'Record', checked: actionRecording, isCadIcon: true, icon: <CadToolIcon command="ACTRECORD" size={12} />, action: () => (onToggleActionRecording ? onToggleActionRecording() : onExecuteCommand('ACTRECORD')) },
          { label: 'Stop', isCadIcon: true, icon: <CadToolIcon command="ACTSTOP" size={12} />, action: () => (onStopActionRecording ? onStopActionRecording() : onExecuteCommand('ACTSTOP')) },
          { label: 'Play / Macro Manager...', divider: true, isCadIcon: true, icon: <CadToolIcon command="ACTPLAY" size={12} />, action: () => onExecuteCommand('ACTPLAY') },
        ],
      },
      {
        label: 'Load Application...',
        shortcut: 'AP',
        isCadIcon: true,
        icon: <CadToolIcon command="APPLOAD" size={12} />,
        action: () => onExecuteCommand('APPLOAD'),
      },
      {
        label: 'Run Script...',
        shortcut: 'SCR',
        isCadIcon: true,
        icon: <CadToolIcon command="SCRIPT" size={12} />,
        action: () => onExecuteCommand('SCRIPT'),
      },
      {
        label: 'Macro',
        isCadIcon: true,
        icon: <CadToolIcon command="VBARUN" size={12} />,
        submenu: [
          { label: 'Macros...', isCadIcon: true, icon: <CadToolIcon command="VBARUN" size={12} />, action: () => onExecuteCommand('VBARUN') },
          { label: 'Visual Basic Editor', isCadIcon: true, icon: <CadToolIcon command="VBAIDE" size={12} />, action: () => onExecuteCommand('VBAIDE') },
        ],
      },
      {
        label: 'AutoLISP',
        isCadIcon: true,
        icon: <CadToolIcon command="VLISP" size={12} />,
        submenu: [
          { label: 'Visual LISP Editor', isCadIcon: true, icon: <CadToolIcon command="VLISP" size={12} />, action: () => onExecuteCommand('VLISP') },
          { label: 'Load Application...', shortcut: 'AP', isCadIcon: true, icon: <CadToolIcon command="APPLOAD" size={12} />, action: () => onExecuteCommand('APPLOAD') },
        ],
      },
      {
        label: 'Display Image',
        divider: true,
        isCadIcon: true,
        icon: <CadToolIcon command="IMAGEADJUST" size={12} />,
        submenu: [
          { label: 'Adjust...', isCadIcon: true, icon: <CadToolIcon command="IMAGEADJUST" size={12} />, action: () => onExecuteCommand('IMAGEADJUST') },
          {
            label: `Quality (${doc.settings.imageQuality === 'draft' ? 'Draft' : 'High'})`,
            isCadIcon: true,
            icon: <CadToolIcon command="IMAGEQUALITY" size={12} />,
            action: () => onExecuteCommand('IMAGEQUALITY'),
          },
          {
            label: 'Transparency',
            checked: Boolean(doc.settings.imageTransparency),
            action: () => onToggleImageTransparency?.(),
          },
          {
            label: `Frame (${doc.settings.imageFrameMode ?? 1})`,
            isCadIcon: true,
            icon: <CadToolIcon command="IMAGEFRAME" size={12} />,
            action: () => onExecuteCommand('IMAGEFRAME'),
          },
        ],
      },
      {
        label: 'New UCS',
        divider: true,
        isCadIcon: true,
        icon: <CadToolIcon command="UCS" size={12} />,
        submenu: [
          { label: 'World', checked: (doc.activeUcsName || 'WCS') === 'WCS', isCadIcon: true, icon: <CadToolIcon command="UCS" size={12} />, action: () => onUcsPreset ? onUcsPreset('world') : onSetUcsIcon?.('wcs') },
          { label: 'Origin (Pick on Canvas)', isCadIcon: true, icon: <CadToolIcon command="UCS" size={12} />, action: () => onExecuteCommand('UCS') },
          { label: 'Reset Origin (0,0)', action: () => onUcsPreset?.('origin') },
          { label: 'Z (+90°)', divider: true, action: () => onUcsPreset?.('rot_pos90') },
          { label: 'Z (-90°)', action: () => onUcsPreset?.('rot_neg90') },
          { label: 'Rotate Z (+15°)', action: () => onUcsPreset?.('rot_pos15') },
          { label: 'Display UCS Icon', divider: true, checked: doc.settings.ucsIconVisible !== false, action: () => onSetUcsIcon?.('toggle') },
          { label: 'UCS Icon at Origin', checked: doc.settings.ucsIconAtOrigin !== false, action: () => onSetUcsIcon?.('origin') },
        ],
      },
      {
        label: 'Named UCS...',
        shortcut: 'UC',
        isCadIcon: true,
        icon: <CadToolIcon command="UCSMAN" size={12} />,
        action: () => onExecuteCommand('UCSMAN'),
      },
      {
        label: 'Geographic Location...',
        divider: true,
        isCadIcon: true,
        icon: <CadToolIcon command="GEOGRAPHICLOCATION" size={12} />,
        action: () => onExecuteCommand('GEOGRAPHICLOCATION'),
      },
      {
        label: 'CAD Standards',
        divider: true,
        isCadIcon: true,
        icon: <CadToolIcon command="STANDARDS" size={12} />,
        submenu: [
          { label: 'Configure...', isCadIcon: true, icon: <CadToolIcon command="STANDARDS" size={12} />, action: () => onExecuteCommand('STANDARDS') },
          { label: 'Check...', isCadIcon: true, icon: <CadToolIcon command="CHECKSTANDARDS" size={12} />, action: () => onExecuteCommand('CHECKSTANDARDS') },
          { label: 'Layer Translator...', divider: true, isCadIcon: true, icon: <CadToolIcon command="LAYTRANS" size={12} />, action: () => onExecuteCommand('LAYTRANS') },
        ],
      },
      {
        label: 'Wizards',
        isCadIcon: true,
        icon: <CadToolIcon command="LAYOUTWIZARD" size={12} />,
        submenu: [
          { label: 'Create Layout...', isCadIcon: true, icon: <CadToolIcon command="LAYOUTWIZARD" size={12} />, action: () => onExecuteCommand('LAYOUTWIZARD') },
          { label: 'Page Setup Wizard...', isCadIcon: true, icon: <CadToolIcon command="PAGESETUP" size={12} />, action: () => onOpenModal('pagesetup') },
          { label: 'Drawing Units Setup...', isCadIcon: true, icon: <CadToolIcon command="UNITS" size={12} />, action: () => onOpenModal('units') },
        ],
      },
      {
        label: 'Drafting Settings...',
        shortcut: 'DS',
        isCadIcon: true,
        icon: <CadToolIcon command="DSETTINGS" size={12} />,
        action: () => onExecuteCommand('DSETTINGS'),
      },
      {
        label: 'Group',
        shortcut: 'G',
        isCadIcon: true,
        icon: <CadToolIcon command="GROUP" size={12} />,
        action: () => onExecuteCommand('GROUP'),
      },
      {
        label: 'Ungroup',
        shortcut: 'UG',
        isCadIcon: true,
        icon: <CadToolIcon command="UNGROUP" size={12} />,
        action: () => onExecuteCommand('UNGROUP'),
      },
      {
        label: 'Tablet',
        isCadIcon: true,
        icon: <CadToolIcon command="TABLET" size={12} />,
        submenu: [
          { label: `Tablet Mode (${doc.settings.tabletMode ? 'On' : 'Off'})`, checked: Boolean(doc.settings.tabletMode), isCadIcon: true, icon: <CadToolIcon command="TABLET" size={12} />, action: () => onExecuteCommand('TABLET') },
          { label: 'Calibrate...', shortcut: 'CAL', isCadIcon: true, icon: <CadToolIcon command="CALIBRATE" size={12} />, action: () => onExecuteCommand('CALIBRATE') },
        ],
      },
      {
        label: 'Customize',
        isCadIcon: true,
        icon: <CadToolIcon command="CUI" size={12} />,
        submenu: [
          { label: 'Interface...', shortcut: 'CUI', isCadIcon: true, icon: <CadToolIcon command="CUI" size={12} />, action: () => onCustomizeToolbar ? onCustomizeToolbar('draw') : onOpenModal('toolbar_customize') },
          { label: 'Toolbars...', isCadIcon: true, icon: <CadToolIcon command="UI_TOOLBARS" size={12} />, action: () => onOpenModal('toolbar_customize') },
          { label: 'Workspaces...', isCadIcon: true, icon: <CadToolIcon command="WSSETTINGS" size={12} />, action: () => onOpenWorkspaceSettings ? onOpenWorkspaceSettings() : onExecuteCommand('WSSETTINGS') },
          { label: 'Edit Program Parameters (acad.pgp)...', divider: true, shortcut: 'PGP', isCadIcon: true, icon: <CadToolIcon command="ALIASEDIT" size={12} />, action: () => onExecuteCommand('ALIASEDIT') },
        ],
      },
      { label: 'Options...', shortcut: 'OP', divider: true, isCadIcon: true, icon: <CadToolIcon command="OPTIONS" size={12} />, action: () => onOpenModal('settings') },
    ],
    Draw: [
      { label: 'Line', shortcut: 'L', isCadIcon: true, icon: <CadToolIcon command="LINE" size={13} />, action: () => onExecuteCommand('LINE') },
      { label: 'Ray', isCadIcon: true, icon: <CadToolIcon command="RAY" size={13} />, action: () => onExecuteCommand('RAY') },
      { label: 'Construction Line', shortcut: 'XL', isCadIcon: true, icon: <CadToolIcon command="XLINE" size={13} />, action: () => onExecuteCommand('XLINE') },
      { label: 'Multiline', shortcut: 'ML', isCadIcon: true, icon: <CadToolIcon command="MLINE" size={13} />, action: () => onExecuteCommand('MLINE') },
      { label: 'Polyline', shortcut: 'PL', isCadIcon: true, icon: <CadToolIcon command="PLINE" size={13} />, action: () => onExecuteCommand('PLINE') },
      { label: '3D Polyline', shortcut: '3DPOLY', isCadIcon: true, icon: <CadToolIcon command="3DPOLY" size={13} />, action: () => onExecuteCommand('3DPOLY') },
      { label: 'Polygon', shortcut: 'POL', divider: true, isCadIcon: true, icon: <CadToolIcon command="POLYGON" size={13} />, action: () => onExecuteCommand('POLYGON') },
      { label: 'Rectangle', shortcut: 'REC', isCadIcon: true, icon: <CadToolIcon command="RECTANG" size={13} />, action: () => onExecuteCommand('RECTANG') },
      { label: 'Arc', shortcut: 'A', isCadIcon: true, icon: <CadToolIcon command="ARC" size={13} />, action: () => onExecuteCommand('ARC') },
      { label: 'Circle', shortcut: 'C', isCadIcon: true, icon: <CadToolIcon command="CIRCLE" size={13} />, action: () => onExecuteCommand('CIRCLE') },
      { label: 'Donut', shortcut: 'DO', isCadIcon: true, icon: <CadToolIcon command="DONUT" size={13} />, action: () => onExecuteCommand('DONUT') },
      { label: 'Spline', shortcut: 'SPL', isCadIcon: true, icon: <CadToolIcon command="SPLINE" size={13} />, action: () => onExecuteCommand('SPLINE') },
      { label: 'Ellipse', shortcut: 'EL', isCadIcon: true, icon: <CadToolIcon command="ELLIPSE" size={13} />, action: () => onExecuteCommand('ELLIPSE') },
      {
        label: 'Block',
        divider: true,
        isCadIcon: true,
        icon: <CadToolIcon command="BLOCK" size={13} />,
        submenu: [
          { label: 'Make Block...', shortcut: 'B', isCadIcon: true, icon: <CadToolIcon command="BLOCK" size={13} />, action: onCreateBlock },
          { label: 'Insert Block...', shortcut: 'I', isCadIcon: true, icon: <CadToolIcon command="INSERT" size={13} />, action: () => onTogglePanelTab('blocks') },
          { label: 'Define Attribute...', shortcut: 'ATT', isCadIcon: true, icon: <CadToolIcon command="ATTDEF" size={13} />, action: () => onExecuteCommand('ATTDEF') },
        ],
      },
      {
        label: 'Point',
        isCadIcon: true,
        icon: <CadToolIcon command="POINT" size={13} />,
        submenu: [
          { label: 'Single / Multiple Point', shortcut: 'PO', isCadIcon: true, icon: <CadToolIcon command="POINT" size={13} />, action: () => onExecuteCommand('POINT') },
          { label: 'Divide', shortcut: 'DIV', divider: true, isCadIcon: true, icon: <CadToolIcon command="DIVIDE" size={13} />, action: () => onExecuteCommand('DIVIDE') },
          { label: 'Measure', shortcut: 'ME', isCadIcon: true, icon: <CadToolIcon command="MEASURE" size={13} />, action: () => onExecuteCommand('MEASURE') },
        ],
      },
      { label: 'Hatch...', shortcut: 'H', isCadIcon: true, icon: <CadToolIcon command="HATCH" size={13} />, action: () => onExecuteCommand('HATCH') },
      { label: 'Gradient...', shortcut: 'GD', isCadIcon: true, icon: <CadToolIcon command="GRADIENT" size={13} />, action: () => onOpenSystemModal ? onOpenSystemModal('gradient') : onExecuteCommand('GRADIENT') },
      { label: 'Hatch & Gradient Settings...', shortcut: 'BH', isCadIcon: true, icon: <CadToolIcon command="BHATCH" size={13} />, action: () => onOpenSystemModal ? onOpenSystemModal('bhatch') : onExecuteCommand('BHATCH') },
      { label: 'Boundary...', shortcut: 'BO', isCadIcon: true, icon: <CadToolIcon command="BOUNDARY" size={13} />, action: () => onExecuteCommand('BOUNDARY') },
      { label: 'Region', shortcut: 'REG', isCadIcon: true, icon: <CadToolIcon command="REGION" size={13} />, action: () => onExecuteCommand('REGION') },
      { label: '2D Solid Fill', shortcut: 'SO', isCadIcon: true, icon: <CadToolIcon command="SOLID" size={13} />, action: () => onExecuteCommand('SOLID') },
      { label: 'Table...', shortcut: 'TB', isCadIcon: true, icon: <CadToolIcon command="TABLE" size={13} />, action: () => onExecuteCommand('TABLE') },
      {
        label: 'Text',
        divider: true,
        isCadIcon: true,
        icon: <CadToolIcon command="MTEXT" size={13} />,
        submenu: [
          { label: 'Multiline Text...', shortcut: 'MT', isCadIcon: true, icon: <CadToolIcon command="MTEXT" size={13} />, action: () => onExecuteCommand('MTEXT') },
          { label: 'Single Line Text...', shortcut: 'T', isCadIcon: true, icon: <CadToolIcon command="TEXT" size={13} />, action: () => onExecuteCommand('TEXT') },
          { label: 'Arc-Aligned Text...', shortcut: 'ARCTEXT', isCadIcon: true, icon: <CadToolIcon command="ARCTEXT" size={13} />, action: () => onExecuteCommand('ARCTEXT') },
          { label: 'Text Style...', shortcut: 'ST', divider: true, isCadIcon: true, icon: <CadToolIcon command="STYLE" size={13} />, action: () => onOpenSystemModal ? onOpenSystemModal('style') : onExecuteCommand('STYLE') },
        ],
      },
      {
        label: 'Markup & Revision',
        isCadIcon: true,
        icon: <CadToolIcon command="REVCLOUD" size={13} />,
        submenu: [
          { label: 'Revision Cloud', shortcut: 'REVCLOUD', isCadIcon: true, icon: <CadToolIcon command="REVCLOUD" size={13} />, action: () => onExecuteCommand('REVCLOUD') },
          { label: 'Breakline Symbol', shortcut: 'BREAKLINE', isCadIcon: true, icon: <CadToolIcon command="BREAKLINE" size={13} />, action: () => onExecuteCommand('BREAKLINE') },
          { label: 'Markup Callout', divider: true, isCadIcon: true, icon: <CadToolIcon command="MARKUP_CALLOUT" size={13} />, action: () => onExecuteCommand('MARKUP_CALLOUT') },
          { label: 'Markup Highlight', isCadIcon: true, icon: <CadToolIcon command="MARKUP_HIGHLIGHT" size={13} />, action: () => onExecuteCommand('MARKUP_HIGHLIGHT') },
          { label: 'Markup Stamp', isCadIcon: true, icon: <CadToolIcon command="MARKUP_STAMP" size={13} />, action: () => onExecuteCommand('MARKUP_STAMP') },
          { label: 'Markup Freehand', isCadIcon: true, icon: <CadToolIcon command="MARKUP_FREEHAND" size={13} />, action: () => onExecuteCommand('MARKUP_FREEHAND') },
        ],
      },
      {
        label: 'Civil & Railway Engineering',
        divider: true,
        isCadIcon: true,
        icon: <CadToolIcon command="CIVILALIGNMENT" size={13} />,
        submenu: [
          { label: 'Survey / COGO Points CSV Import...', shortcut: 'COGO', isCadIcon: true, icon: <CadToolIcon command="COGOIMPORT" size={13} />, action: () => onExecuteCommand('COGOIMPORT') },
          { label: 'Railway Horizontal Alignment & Spirals...', shortcut: 'ALIGN', isCadIcon: true, icon: <CadToolIcon command="CIVILALIGNMENT" size={13} />, action: () => onExecuteCommand('CIVILALIGNMENT') },
          { label: 'Longitudinal Profile & Cut/Fill...', shortcut: 'PROFILE', isCadIcon: true, icon: <CadToolIcon command="CIVILPROFILE" size={13} />, action: () => onExecuteCommand('CIVILPROFILE') },
        ],
      },
      {
        label: '3D Modeling (Solids & 2D→3D)',
        divider: true,
        isCadIcon: true,
        icon: <CadToolIcon command="BOX" size={13} />,
        submenu: [
          { label: '3D Box', shortcut: 'BOX', isCadIcon: true, icon: <CadToolIcon command="BOX" size={13} />, action: () => onExecuteCommand('BOX') },
          { label: '3D Cylinder', shortcut: 'CYL', isCadIcon: true, icon: <CadToolIcon command="CYLINDER" size={13} />, action: () => onExecuteCommand('CYLINDER') },
          { label: '3D Cone', shortcut: 'CONE', isCadIcon: true, icon: <CadToolIcon command="CONE" size={13} />, action: () => onExecuteCommand('CONE') },
          { label: '3D Sphere', shortcut: 'SPH', isCadIcon: true, icon: <CadToolIcon command="SPHERE" size={13} />, action: () => onExecuteCommand('SPHERE') },
          { label: '3D Pyramid', shortcut: 'PYR', isCadIcon: true, icon: <CadToolIcon command="PYRAMID" size={13} />, action: () => onExecuteCommand('PYRAMID') },
          { label: '3D Wedge', shortcut: 'WE', isCadIcon: true, icon: <CadToolIcon command="WEDGE" size={13} />, action: () => onExecuteCommand('WEDGE') },
          { label: '3D Torus', shortcut: 'TOR', isCadIcon: true, icon: <CadToolIcon command="TORUS" size={13} />, action: () => onExecuteCommand('TORUS') },
          { label: '3D Helix Coil', shortcut: 'HEL', isCadIcon: true, icon: <CadToolIcon command="HELIX" size={13} />, action: () => onExecuteCommand('HELIX') },
          { label: 'Extrude Selected 2D→3D', divider: true, shortcut: 'EXT', isCadIcon: true, icon: <CadToolIcon command="EXTRUDE" size={13} />, action: () => onExecuteCommand('EXTRUDE') },
          { label: 'Presspull', shortcut: 'PP', isCadIcon: true, icon: <CadToolIcon command="PRESSPULL" size={13} />, action: () => onExecuteCommand('PRESSPULL') },
          { label: 'Revolve 2D→3D', shortcut: 'REV', isCadIcon: true, icon: <CadToolIcon command="REVOLVE" size={13} />, action: () => onExecuteCommand('REVOLVE') },
          { label: 'Sweep Along Path', shortcut: 'SW', isCadIcon: true, icon: <CadToolIcon command="SWEEP" size={13} />, action: () => onExecuteCommand('SWEEP') },
          { label: 'Loft Profiles', shortcut: 'LOFT', isCadIcon: true, icon: <CadToolIcon command="LOFT" size={13} />, action: () => onExecuteCommand('LOFT') },
          { label: 'Auto Build 3D From 2D Plan', divider: true, shortcut: '3DPLAN', isCadIcon: true, icon: <CadToolIcon command="3DPLAN" size={13} />, action: () => onExecuteCommand('3DPLAN') },
        ],
      },
    ],
    Dimension: [
      { label: 'Linear', shortcut: 'DLI', isCadIcon: true, icon: <CadToolIcon command="DIMLINEAR" size={13} />, action: () => onExecuteCommand('DIMLINEAR') },
      { label: 'Aligned', shortcut: 'DAL', isCadIcon: true, icon: <CadToolIcon command="DIMALIGNED" size={13} />, action: () => onExecuteCommand('DIMALIGNED') },
      { label: 'Arc Length', shortcut: 'DAR', isCadIcon: true, icon: <CadToolIcon command="DIMARC" size={13} />, action: () => onExecuteCommand('DIMARC') },
      { label: 'Ordinate', shortcut: 'DOR', isCadIcon: true, icon: <CadToolIcon command="DIMORDINATE" size={13} />, action: () => onExecuteCommand('DIMORDINATE') },
      { label: 'Radius', shortcut: 'DRA', divider: true, isCadIcon: true, icon: <CadToolIcon command="DIMRADIUS" size={13} />, action: () => onExecuteCommand('DIMRADIUS') },
      { label: 'Jogged', shortcut: 'DJO', isCadIcon: true, icon: <CadToolIcon command="DIMJOGGED" size={13} />, action: () => onExecuteCommand('DIMJOGGED') },
      { label: 'Diameter', shortcut: 'DDI', isCadIcon: true, icon: <CadToolIcon command="DIMDIAMETER" size={13} />, action: () => onExecuteCommand('DIMDIAMETER') },
      { label: 'Angular', shortcut: 'DAN', isCadIcon: true, icon: <CadToolIcon command="DIMANGULAR" size={13} />, action: () => onExecuteCommand('DIMANGULAR') },
      { label: 'Baseline', shortcut: 'DBA', divider: true, isCadIcon: true, icon: <CadToolIcon command="DIMBASELINE" size={13} />, action: () => onExecuteCommand('DIMBASELINE') },
      { label: 'Continue', shortcut: 'DCO', isCadIcon: true, icon: <CadToolIcon command="DIMCONTINUE" size={13} />, action: () => onExecuteCommand('DIMCONTINUE') },
      { label: 'Dimension Space', shortcut: 'DIMSPACE', isCadIcon: true, icon: <CadToolIcon command="DIMSPACE" size={13} />, action: () => onExecuteCommand('DIMSPACE') },
      { label: 'Dimension Break', shortcut: 'DIMBREAK', isCadIcon: true, icon: <CadToolIcon command="DIMBREAK" size={13} />, action: () => onExecuteCommand('DIMBREAK') },
      { label: 'Oblique Extension', shortcut: 'DIMEDIT', isCadIcon: true, icon: <CadToolIcon command="DIMEDIT_OBLIQUE" size={13} />, action: () => onExecuteCommand('DIMEDIT_OBLIQUE') },
      { label: 'Inspection Dimension', shortcut: 'DIMINSPECT', isCadIcon: true, icon: <CadToolIcon command="DIMINSPECT" size={13} />, action: () => onExecuteCommand('DIMINSPECT') },
      { label: 'Tolerance (GD&T)...', shortcut: 'TOL', isCadIcon: true, icon: <CadToolIcon command="TOLERANCE" size={13} />, action: () => onExecuteCommand('TOLERANCE') },
      { label: 'Leader', shortcut: 'LE', divider: true, isCadIcon: true, icon: <CadToolIcon command="LEADER" size={13} />, action: () => onExecuteCommand('LEADER') },
      { label: 'Multileader', shortcut: 'MLE', isCadIcon: true, icon: <CadToolIcon command="MLEADER" size={13} />, action: () => onExecuteCommand('MLEADER') },
      { label: 'Add Leader Branch', shortcut: 'MLEADEREDIT', isCadIcon: true, icon: <CadToolIcon command="ADD_LEADER" size={13} />, action: () => onExecuteCommand('ADD_LEADER') },
      { label: 'Remove Leader Branch', isCadIcon: true, icon: <CadToolIcon command="REMOVE_LEADER" size={13} />, action: () => onExecuteCommand('REMOVE_LEADER') },
      { label: 'Align Multileaders', shortcut: 'MLA', isCadIcon: true, icon: <CadToolIcon command="MLEADER_ALIGN" size={13} />, action: () => onExecuteCommand('MLEADER_ALIGN') },
      { label: 'Collect Multileaders', shortcut: 'MLC', isCadIcon: true, icon: <CadToolIcon command="MLEADER_COLLECT" size={13} />, action: () => onExecuteCommand('MLEADER_COLLECT') },
      { label: 'Multileader Style...', shortcut: 'MLS', isCadIcon: true, icon: <CadToolIcon command="MLEADERSTYLE" size={13} />, action: () => onOpenSystemModal ? onOpenSystemModal('mleaderstyle') : onExecuteCommand('MLEADERSTYLE') },
      { label: 'Dimension Style...', shortcut: 'D', divider: true, isCadIcon: true, icon: <CadToolIcon command="DIMSTYLE" size={13} />, action: () => onOpenModal('dimstyle') },
    ],
    Modify: [
      { label: 'Properties', shortcut: 'PR', isCadIcon: true, icon: <CadToolIcon command="PROPERTIES" size={13} />, action: () => onTogglePanelTab('properties') },
      { label: 'Group...', shortcut: 'G', isCadIcon: true, icon: <CadToolIcon command="GROUP" size={13} />, action: () => onOpenSystemModal ? onOpenSystemModal('group') : onExecuteCommand('GROUP') },
      { label: 'Ungroup', shortcut: 'UNG', isCadIcon: true, icon: <CadToolIcon command="UNGROUP" size={13} />, action: () => onExecuteCommand('UNGROUP') },
      { label: 'Erase', shortcut: 'E', divider: true, isCadIcon: true, icon: <CadToolIcon command="ERASE" size={13} />, action: () => onExecuteCommand('ERASE') },
      { label: 'Copy', shortcut: 'CO', isCadIcon: true, icon: <CadToolIcon command="COPY" size={13} />, action: () => onExecuteCommand('COPY') },
      { label: 'Mirror', shortcut: 'MI', isCadIcon: true, icon: <CadToolIcon command="MIRROR" size={13} />, action: () => onExecuteCommand('MIRROR') },
      { label: 'Offset', shortcut: 'O', isCadIcon: true, icon: <CadToolIcon command="OFFSET" size={13} />, action: () => onExecuteCommand('OFFSET') },
      {
        label: 'Array',
        isCadIcon: true,
        icon: <CadToolIcon command="ARRAY" size={13} />,
        submenu: [
          { label: 'Rectangular Array...', shortcut: 'AR', isCadIcon: true, icon: <CadToolIcon command="ARRAY" size={13} />, action: () => onExecuteCommand('ARRAY') },
          { label: 'Path Array', shortcut: 'ARRAYPATH', isCadIcon: true, icon: <CadToolIcon command="ARRAYPATH" size={13} />, action: () => onExecuteCommand('ARRAYPATH') },
          { label: 'Polar Array...', shortcut: 'ARRAYPOLAR', isCadIcon: true, icon: <CadToolIcon command="ARRAYPOLAR" size={13} />, action: () => onExecuteCommand('ARRAYPOLAR') },
        ],
      },
      { label: 'Move', shortcut: 'M', divider: true, isCadIcon: true, icon: <CadToolIcon command="MOVE" size={13} />, action: () => onExecuteCommand('MOVE') },
      { label: 'Rotate', shortcut: 'RO', isCadIcon: true, icon: <CadToolIcon command="ROTATE" size={13} />, action: () => onExecuteCommand('ROTATE') },
      { label: 'Scale', shortcut: 'SC', isCadIcon: true, icon: <CadToolIcon command="SCALE" size={13} />, action: () => onExecuteCommand('SCALE') },
      { label: 'Stretch', shortcut: 'S', isCadIcon: true, icon: <CadToolIcon command="STRETCH" size={13} />, action: () => onExecuteCommand('STRETCH') },
      { label: 'Lengthen', shortcut: 'LEN', isCadIcon: true, icon: <CadToolIcon command="LENGTHEN" size={13} />, action: () => onExecuteCommand('LENGTHEN') },
      { label: 'Trim', shortcut: 'TR', divider: true, isCadIcon: true, icon: <CadToolIcon command="TRIM" size={13} />, action: () => onExecuteCommand('TRIM') },
      { label: 'Extend', shortcut: 'EX', isCadIcon: true, icon: <CadToolIcon command="EXTEND" size={13} />, action: () => onExecuteCommand('EXTEND') },
      { label: 'Break', shortcut: 'BR', isCadIcon: true, icon: <CadToolIcon command="BREAK" size={13} />, action: () => onExecuteCommand('BREAK') },
      { label: 'Break at Point', shortcut: 'BRPT', isCadIcon: true, icon: <CadToolIcon command="BREAKATPOINT" size={13} />, action: () => onExecuteCommand('BREAKATPOINT') },
      { label: 'Join', shortcut: 'J', isCadIcon: true, icon: <CadToolIcon command="JOIN" size={13} />, action: () => onExecuteCommand('JOIN') },
      { label: 'Reverse', shortcut: 'REV', isCadIcon: true, icon: <CadToolIcon command="REVERSE" size={13} />, action: () => onExecuteCommand('REVERSE') },
      { label: 'Chamfer', shortcut: 'CHA', isCadIcon: true, icon: <CadToolIcon command="CHAMFER" size={13} />, action: () => onExecuteCommand('CHAMFER') },
      { label: 'Fillet', shortcut: 'F', isCadIcon: true, icon: <CadToolIcon command="FILLET" size={13} />, action: () => onExecuteCommand('FILLET') },
      { label: 'Blend Curves', shortcut: 'BLE', isCadIcon: true, icon: <CadToolIcon command="BLEND" size={13} />, action: () => onExecuteCommand('BLEND') },
      { label: 'Align', shortcut: 'AL', isCadIcon: true, icon: <CadToolIcon command="ALIGN" size={13} />, action: () => onExecuteCommand('ALIGN') },
      { label: 'Change Space', shortcut: 'CHSPACE', divider: true, isCadIcon: true, icon: <CadToolIcon command="CHSPACE" size={13} />, action: () => onExecuteCommand('CHSPACE') },
      { label: 'Set to ByLayer', shortcut: 'SETBYLAYER', isCadIcon: true, icon: <CadToolIcon command="SETBYLAYER" size={13} />, action: () => onExecuteCommand('SETBYLAYER') },
      { label: 'Flatten to Z=0', shortcut: 'FLATTEN', isCadIcon: true, icon: <CadToolIcon command="FLATTEN" size={13} />, action: () => onExecuteCommand('FLATTEN') },
      {
        label: 'Object Editors',
        divider: true,
        isCadIcon: true,
        icon: <CadToolIcon command="TEXTEDIT" size={13} />,
        submenu: [
          { label: 'Edit Polyline...', shortcut: 'PE', isCadIcon: true, icon: <CadToolIcon command="PEDIT" size={13} />, action: () => onExecuteCommand('PEDIT') },
          { label: 'Edit Spline...', shortcut: 'SPE', isCadIcon: true, icon: <CadToolIcon command="SPLINEDIT" size={13} />, action: () => onExecuteCommand('SPLINEDIT') },
          { label: 'Edit Text / Dimension...', shortcut: 'ED', divider: true, isCadIcon: true, icon: <CadToolIcon command="TEXTEDIT" size={13} />, action: () => onExecuteCommand('TEXTEDIT') },
          { label: 'Edit Hatch...', shortcut: 'HE', isCadIcon: true, icon: <CadToolIcon command="HATCHEDIT" size={13} />, action: () => onOpenSystemModal ? onOpenSystemModal('hatchedit') : onExecuteCommand('HATCHEDIT') },
          { label: 'Edit Table...', shortcut: 'TE', isCadIcon: true, icon: <CadToolIcon command="TABLEEDIT" size={13} />, action: () => onOpenSystemModal ? onOpenSystemModal('tableedit') : onExecuteCommand('TABLEEDIT') },
          { label: 'Edit Block Attributes...', shortcut: 'ATE', isCadIcon: true, icon: <CadToolIcon command="EATTEDIT" size={13} />, action: () => onOpenSystemModal ? onOpenSystemModal('eattedit') : onExecuteCommand('EATTEDIT') },
          { label: 'Add Leader Branch', isCadIcon: true, icon: <CadToolIcon command="ADD_LEADER" size={13} />, action: () => onExecuteCommand('ADD_LEADER') },
          { label: 'Remove Leader Branch', isCadIcon: true, icon: <CadToolIcon command="REMOVE_LEADER" size={13} />, action: () => onExecuteCommand('REMOVE_LEADER') },
          { label: 'Align Multileaders', shortcut: 'MLA', isCadIcon: true, icon: <CadToolIcon command="MLEADER_ALIGN" size={13} />, action: () => onExecuteCommand('MLEADER_ALIGN') },
          { label: 'Collect Multileaders', shortcut: 'MLC', isCadIcon: true, icon: <CadToolIcon command="MLEADER_COLLECT" size={13} />, action: () => onExecuteCommand('MLEADER_COLLECT') },
        ],
      },
      {
        label: '3D Operations (Boolean & Gizmos)',
        divider: true,
        isCadIcon: true,
        icon: <CadToolIcon command="UNION" size={13} />,
        submenu: [
          { label: '3D Union', shortcut: 'UNI', isCadIcon: true, icon: <CadToolIcon command="UNION" size={13} />, action: () => onExecuteCommand('UNION') },
          { label: '3D Subtract', shortcut: 'SU', isCadIcon: true, icon: <CadToolIcon command="SUBTRACT" size={13} />, action: () => onExecuteCommand('SUBTRACT') },
          { label: '3D Intersect', shortcut: 'IN', isCadIcon: true, icon: <CadToolIcon command="INTERSECT" size={13} />, action: () => onExecuteCommand('INTERSECT') },
          { label: 'Hollow Shell Toggle', divider: true, shortcut: 'SHELL', isCadIcon: true, icon: <CadToolIcon command="SHELL" size={13} />, action: () => onExecuteCommand('SHELL') },
          { label: '3D Move Gizmo', shortcut: '3MV', isCadIcon: true, icon: <CadToolIcon command="3DMOVE" size={13} />, action: () => onExecuteCommand('3DMOVE') },
          { label: '3D Rotate Gizmo', shortcut: '3RO', isCadIcon: true, icon: <CadToolIcon command="3DROTATE" size={13} />, action: () => onExecuteCommand('3DROTATE') },
          { label: '3D Scale Gizmo', shortcut: '3SC', isCadIcon: true, icon: <CadToolIcon command="3DSCALE" size={13} />, action: () => onExecuteCommand('3DSCALE') },
          { label: '3D Rectangular Array', divider: true, shortcut: '3A', isCadIcon: true, icon: <CadToolIcon command="3DARRAY" size={13} />, action: () => onExecuteCommand('3DARRAY') },
          { label: '3D Mirror Across YZ', shortcut: '3MI', isCadIcon: true, icon: <CadToolIcon command="3DMIRROR" size={13} />, action: () => onExecuteCommand('3DMIRROR') },
        ],
      },
      { label: 'Match Properties', shortcut: 'MA', divider: true, isCadIcon: true, icon: <CadToolIcon command="MATCHPROP" size={13} />, action: () => onExecuteCommand('MATCHPROP') },
      { label: 'Explode', shortcut: 'X', isCadIcon: true, icon: <CadToolIcon command="EXPLODE" size={13} />, action: () => onExecuteCommand('EXPLODE') },
    ],
    Parametric: [
      { label: 'Parameters Manager...', shortcut: 'PARAMS', isCadIcon: true, icon: <CadToolIcon command="PARAMETERS" size={13} />, action: () => onExecuteCommand('PARAMETERS') },
      { label: 'Auto Constrain', shortcut: 'AUTOCON', divider: true, isCadIcon: true, icon: <CadToolIcon command="GCAUTOCONSTRAIN" size={13} />, action: () => onExecuteCommand('GCAUTOCONSTRAIN') },
      {
        label: 'Geometric Constraints',
        isCadIcon: true,
        icon: <CadToolIcon command="GCPARALLEL" size={13} />,
        submenu: [
          { label: 'Coincident', isCadIcon: true, icon: <CadToolIcon command="GCCOINCIDENT" size={13} />, action: () => onExecuteCommand('GCCOINCIDENT') },
          { label: 'Parallel', isCadIcon: true, icon: <CadToolIcon command="GCPARALLEL" size={13} />, action: () => onExecuteCommand('GCPARALLEL') },
          { label: 'Perpendicular', isCadIcon: true, icon: <CadToolIcon command="GCPERPENDICULAR" size={13} />, action: () => onExecuteCommand('GCPERPENDICULAR') },
          { label: 'Tangent', isCadIcon: true, icon: <CadToolIcon command="GCTANGENT" size={13} />, action: () => onExecuteCommand('GCTANGENT') },
          { label: 'Concentric', isCadIcon: true, icon: <CadToolIcon command="GCCONCENTRIC" size={13} />, action: () => onExecuteCommand('GCCONCENTRIC') },
          { label: 'Symmetric', isCadIcon: true, icon: <CadToolIcon command="GCSYMMETRIC" size={13} />, action: () => onExecuteCommand('GCSYMMETRIC') },
          { label: 'Equal', isCadIcon: true, icon: <CadToolIcon command="GCEQUAL" size={13} />, action: () => onExecuteCommand('GCEQUAL') },
          { label: 'Fix (Anchor)', divider: true, isCadIcon: true, icon: <CadToolIcon command="GCFIX" size={13} />, action: () => onExecuteCommand('GCFIX') },
          { label: 'Horizontal', isCadIcon: true, icon: <CadToolIcon command="GCHORIZONTAL" size={13} />, action: () => onExecuteCommand('GCHORIZONTAL') },
          { label: 'Vertical', isCadIcon: true, icon: <CadToolIcon command="GCVERTICAL" size={13} />, action: () => onExecuteCommand('GCVERTICAL') },
        ],
      },
      {
        label: 'Dimensional Constraints',
        isCadIcon: true,
        icon: <CadToolIcon command="DCLINEAR" size={13} />,
        submenu: [
          { label: 'Linear Constraint', shortcut: 'DCLIN', isCadIcon: true, icon: <CadToolIcon command="DCLINEAR" size={13} />, action: () => onExecuteCommand('DCLINEAR') },
          { label: 'Aligned Constraint', shortcut: 'DCALN', isCadIcon: true, icon: <CadToolIcon command="DCALIGNED" size={13} />, action: () => onExecuteCommand('DCALIGNED') },
          { label: 'Radius Constraint', shortcut: 'DCRAD', isCadIcon: true, icon: <CadToolIcon command="DCRADIUS" size={13} />, action: () => onExecuteCommand('DCRADIUS') },
          { label: 'Angular Constraint', shortcut: 'DCANG', isCadIcon: true, icon: <CadToolIcon command="DCANGULAR" size={13} />, action: () => onExecuteCommand('DCANGULAR') },
        ],
      },
      { label: 'Delete Constraints', shortcut: 'DELCON', divider: true, isCadIcon: true, icon: <CadToolIcon command="DELCON" size={13} />, action: () => onExecuteCommand('DELCON') },
    ],
    Window: [
      {
        label: 'Switch Layout',
        isCadIcon: true,
        icon: <CadToolIcon command="UI_LAYOUT_TABS" size={12} />,
        submenu: doc.layouts.map((lay) => ({
          label: `${lay.name}${lay.isModel ? ' (Model)' : ` (${lay.viewports.length} VP)`}`,
          checked: doc.activeLayoutId === lay.id,
          action: () => {
            if (onSwitchLayout) onSwitchLayout(lay.id);
            else onToggleModelPaper?.();
          },
        })),
      },
      {
        label: 'Multi-Viewport Builder...',
        shortcut: 'VPORTS',
        isCadIcon: true,
        icon: <CadToolIcon command="VPORTS" size={12} />,
        action: () => (onOpenMultiViewport ? onOpenMultiViewport() : onExecuteCommand('VPORTS')),
      },
      {
        label: 'Toolbars Layout',
        divider: true,
        isCadIcon: true,
        icon: <CadToolIcon command="UI_TOOLBARS" size={12} />,
        submenu: [
          { label: 'Expand All Toolbars', action: () => onExpandAllToolbars?.() },
          { label: 'Collapse All Toolbars', action: () => onCollapseAllToolbars?.() },
          { label: 'Show All Toolbars', divider: true, action: () => onShowAllToolbars?.() },
          { label: 'Reset Default Toolbars', action: () => onResetToolbars?.() },
          { label: 'Customize Toolbars...', divider: true, action: () => onOpenModal('toolbar_customize') },
        ],
      },
      {
        label: 'Palette Docking',
        isCadIcon: true,
        icon: <CadToolIcon command="PROPERTIES" size={12} />,
        submenu: [
          { label: panelCollapsed ? 'Expand Palette Panel' : 'Collapse Palette to Icon Rail', action: () => onTogglePanelCollapsed?.() },
          { label: 'Dock Palette Left', divider: true, checked: panelDockSide === 'left', action: () => onSetPanelDock?.('left') },
          { label: 'Dock Palette Right', checked: panelDockSide === 'right', action: () => onSetPanelDock?.('right') },
          { label: 'Float Palette Window', checked: panelDockSide === 'floating', action: () => onSetPanelDock?.('floating') },
        ],
      },
      { label: 'Close', shortcut: 'Ctrl+W', divider: true, icon: <X size={13} />, action: () => onFileAction('close_tab') },
      { label: 'Desktop Interface', divider: true, checked: resolvedPlatform === 'desktop', icon: <Monitor size={13} />, action: () => onChangePlatformMode('desktop') },
      { label: 'Tablet Interface', checked: resolvedPlatform === 'tablet', icon: <Tablet size={13} />, action: () => onChangePlatformMode('tablet') },
      { label: 'Phone Interface', checked: resolvedPlatform === 'phone', icon: <Smartphone size={13} />, action: () => onChangePlatformMode('phone') },
      { label: 'Auto-Detect Device', divider: true, checked: platformMode === 'auto', action: () => onChangePlatformMode('auto') },
    ],
    Express: [
      {
        label: 'Blocks',
        isCadIcon: true,
        icon: <CadToolIcon command="BLOCK" size={12} />,
        submenu: [
          { label: 'List Xref/Block Properties', shortcut: 'XLIST', action: () => onExecuteCommand('XLIST') },
          { label: 'Copy Nested Objects', shortcut: 'COPY', action: () => onExecuteCommand('COPY') },
          { label: 'Trim to Nested Objects', shortcut: 'TRIM', action: () => onExecuteCommand('TRIM') },
          { label: 'Extend to Nested Objects', shortcut: 'EXTEND', action: () => onExecuteCommand('EXTEND') },
          { label: 'Explode Attributes to Text', shortcut: 'BURST', isCadIcon: true, icon: <CadToolIcon command="BURST" size={12} />, action: () => onExecuteCommand('BURST') },
          { label: 'Export Attribute Information...', divider: true, shortcut: 'ATTOUT', action: () => onExecuteCommand('ATTOUT') },
          { label: 'Import Attribute Information...', shortcut: 'ATTIN', action: () => onExecuteCommand('ATTIN') },
          { label: 'Replace Block with Another Block...', divider: true, shortcut: 'BLKREP', action: () => onExecuteCommand('BLOCKREPLACE') },
          { label: 'Convert Shape to Block...', shortcut: 'B', action: onCreateBlock },
          { label: 'Convert Block to Xref...', shortcut: 'XR', isCadIcon: true, icon: <CadToolIcon command="XREF" size={12} />, action: () => (onOpenSystemModal ? onOpenSystemModal('xref') : onExecuteCommand('XREF')) },
        ],
      },
      {
        label: 'Text',
        isCadIcon: true,
        icon: <CadToolIcon command="TEXT" size={12} />,
        submenu: [
          { label: 'Arc-Aligned Text...', shortcut: 'ARCTEXT', isCadIcon: true, icon: <CadToolIcon command="ARCTEXT" size={12} />, action: () => onExecuteCommand('ARCTEXT') },
          { label: 'Remote Text', shortcut: 'MT', isCadIcon: true, icon: <CadToolIcon command="MTEXT" size={12} />, action: () => onExecuteCommand('MTEXT') },
          { label: 'Text Fit', shortcut: 'FIND', action: onOpenFind },
          { label: 'Text Mask', shortcut: 'TEXTMASK', action: () => onExecuteCommand('TEXTMASK') },
          { label: 'Unmask Text', shortcut: 'TEXTUNMASK', action: () => onExecuteCommand('TEXTUNMASK') },
          { label: 'Enclose Text with Object...', divider: true, shortcut: 'TCIRCLE', action: () => onExecuteCommand('TCIRCLE') },
          { label: 'Automatic Text Numbering...', shortcut: 'TCOUNT', isCadIcon: true, icon: <CadToolIcon command="TCOUNT" size={12} />, action: () => onExecuteCommand('TCOUNT') },
          { label: 'Change Text Case...', shortcut: 'TCASE', action: () => onExecuteCommand('TCASE') },
          { label: 'Justify Text', shortcut: 'TJUST', action: () => onExecuteCommand('TJUST') },
          { label: 'Rotate Text Upright', shortcut: 'TORIENT', action: () => onExecuteCommand('TORIENT') },
          { label: 'Convert Text to Mtext', divider: true, shortcut: 'TXT2MTXT', action: () => onExecuteCommand('TXT2MTXT') },
          { label: 'Explode Text', shortcut: 'TXTEXP', isCadIcon: true, icon: <CadToolIcon command="TXTEXP" size={12} />, action: () => onExecuteCommand('TXTEXP') },
        ],
      },
      {
        label: 'Layout tools',
        isCadIcon: true,
        icon: <CadToolIcon command="VPORTS" size={12} />,
        submenu: [
          { label: 'Align Space', shortcut: 'MVIEW', action: () => onExecuteCommand('MVIEW') },
          { label: 'Synchronize Viewports', shortcut: 'VPSYNC', action: () => onExecuteCommand('VPSYNC') },
          { label: 'Change Space', shortcut: 'CHSPACE', action: () => onExecuteCommand('CHSPACE') },
          { label: 'List Viewport Scale', divider: true, shortcut: 'VPSCALE', action: () => onExecuteCommand('VPSCALE') },
          { label: 'Merge Layout', shortcut: 'LAYOUTMERGE', action: () => onExecuteCommand('LAYOUTMERGE') },
          {
            label: 'Multi-Viewport Builder...',
            shortcut: 'VPORTS',
            isCadIcon: true,
            icon: <CadToolIcon command="VPORTS" size={12} />,
            action: () => (onOpenMultiViewport ? onOpenMultiViewport() : onExecuteCommand('VPORTS')),
          },
        ],
      },
      {
        label: 'Dimension',
        isCadIcon: true,
        icon: <CadToolIcon command="DIMLINEAR" size={12} />,
        submenu: [
          { label: 'Reset Dim Text Value', shortcut: 'DIMREASSOC', action: () => onExecuteCommand('DIMREASSOC') },
          { label: 'Linear Dimension', shortcut: 'DLI', action: () => onExecuteCommand('DIMLINEAR') },
          { label: 'Dimension Style Export...', divider: true, shortcut: 'DIMEX', action: () => onExecuteCommand('DIMEX') },
          { label: 'Dimension Style Manager...', shortcut: 'D', isCadIcon: true, icon: <CadToolIcon command="DIMSTYLE" size={12} />, action: () => onExecuteCommand('DIMSTYLE') },
        ],
      },
      {
        label: 'Selection tools',
        isCadIcon: true,
        icon: <CadToolIcon command="QSELECT" size={12} />,
        submenu: [
          { label: 'Get Selection Set', shortcut: 'GETSEL', action: () => onExecuteCommand('GETSEL') },
          { label: 'Fast Select Connected', shortcut: 'FASTSEL', action: () => onExecuteCommand('FASTSEL') },
          { label: 'Select Similar Objects', divider: true, shortcut: 'SS', isCadIcon: true, icon: <CadToolIcon command="SELECTSIMILAR" size={12} />, action: () => onExecuteCommand('SELECTSIMILAR') },
          { label: 'Quick Select...', shortcut: 'QS', isCadIcon: true, icon: <CadToolIcon command="QSELECT" size={12} />, action: () => onExecuteCommand('QSELECT') },
          { label: 'Object Selection Filter...', shortcut: 'FI', isCadIcon: true, icon: <CadToolIcon command="FILTER" size={12} />, action: () => onExecuteCommand('FILTER') },
          { label: 'Select All', shortcut: 'Ctrl+A', isCadIcon: true, icon: <CadToolIcon command="SELECTALL" size={12} />, action: () => onExecuteCommand('SELECTALL') },
          { label: 'Deselect All', shortcut: 'SELECTNONE', isCadIcon: true, icon: <CadToolIcon command="DESELECT" size={12} />, action: () => onExecuteCommand('DESELECT') },
          { label: 'Invert Selection', shortcut: 'INVERT', isCadIcon: true, icon: <CadToolIcon command="INVERTSELECT" size={12} />, action: () => onExecuteCommand('INVERTSELECT') },
          { label: 'Isolate Selected Objects', divider: true, shortcut: 'ISOLATE', isCadIcon: true, icon: <CadToolIcon command="ISOLATEOBJECTS" size={12} />, action: () => onExecuteCommand('ISOLATEOBJECTS') },
          { label: 'Hide Selected Objects', shortcut: 'HIDEOBJ', isCadIcon: true, icon: <CadToolIcon command="HIDEOBJECTS" size={12} />, action: () => onExecuteCommand('HIDEOBJECTS') },
          { label: 'End Object Isolation', shortcut: 'UNISOLATE', isCadIcon: true, icon: <CadToolIcon command="UNISOLATEOBJECTS" size={12} />, action: () => onExecuteCommand('UNISOLATEOBJECTS') },
        ],
      },
      {
        label: 'Modify',
        isCadIcon: true,
        icon: <CadToolIcon command="MOVE" size={12} />,
        submenu: [
          { label: 'Move/Copy/Rotate', shortcut: 'M', action: () => onExecuteCommand('MOVE') },
          { label: 'Multiple Entity Stretch', shortcut: 'S', action: () => onExecuteCommand('STRETCH') },
          { label: 'Extended Offset', shortcut: 'O', action: () => onExecuteCommand('OFFSET') },
          { label: 'Delete Duplicate Objects', divider: true, shortcut: 'OVERKILL', isCadIcon: true, icon: <CadToolIcon command="OVERKILL" size={12} />, action: () => onExecuteCommand('OVERKILL') },
          { label: 'Flatten Objects', shortcut: 'FLATTEN', isCadIcon: true, icon: <CadToolIcon command="FLATTEN" size={12} />, action: () => onExecuteCommand('FLATTEN') },
          { label: 'Reverse Polyline', shortcut: 'REVERSE', action: () => onExecuteCommand('REVERSE') },
          { label: 'Set to ByLayer', shortcut: 'SETBYLAYER', action: () => onExecuteCommand('SETBYLAYER') },
          { label: 'Explode Selected', divider: true, shortcut: 'X', isCadIcon: true, icon: <CadToolIcon command="EXPLODE" size={12} />, action: () => onExecuteCommand('EXPLODE') },
          { label: 'Join Segments', shortcut: 'J', isCadIcon: true, icon: <CadToolIcon command="JOIN" size={12} />, action: () => onExecuteCommand('JOIN') },
        ],
      },
      {
        label: 'Draw',
        isCadIcon: true,
        icon: <CadToolIcon command="BREAKLINE" size={12} />,
        submenu: [
          { label: 'Break-line Symbol', shortcut: 'BREAKLINE', isCadIcon: true, icon: <CadToolIcon command="BREAKLINE" size={12} />, action: () => onExecuteCommand('BREAKLINE') },
          { label: 'Super Hatch', shortcut: 'H', isCadIcon: true, icon: <CadToolIcon command="HATCH" size={12} />, action: () => onExecuteCommand('HATCH') },
          { label: 'Revision Cloud', divider: true, shortcut: 'REVCLOUD', isCadIcon: true, icon: <CadToolIcon command="REVCLOUD" size={12} />, action: () => onExecuteCommand('REVCLOUD') },
          { label: 'Wipeout', shortcut: 'WIPEOUT', isCadIcon: true, icon: <CadToolIcon command="WIPEOUT" size={12} />, action: () => onExecuteCommand('WIPEOUT') },
          { label: 'Donut', shortcut: 'DONUT', isCadIcon: true, icon: <CadToolIcon command="DONUT" size={12} />, action: () => onExecuteCommand('DONUT') },
          { label: 'Spline', shortcut: 'SPL', isCadIcon: true, icon: <CadToolIcon command="SPLINE" size={12} />, action: () => onExecuteCommand('SPLINE') },
        ],
      },
      {
        label: 'File tools',
        isCadIcon: true,
        icon: <CadToolIcon command="UI_OPEN" size={12} />,
        submenu: [
          { label: 'Export Drawing Properties...', shortcut: 'PROPULATE', action: () => onExecuteCommand('PROPULATE') },
          { label: 'Drawing Units & Converter...', shortcut: 'UN', isCadIcon: true, icon: <CadToolIcon command="UNITS" size={12} />, action: () => onOpenModal('units') },
          { label: 'Audit Drawing', divider: true, shortcut: 'AUDIT', action: () => onExecuteCommand('AUDIT') },
          { label: 'Redefine Xref Path...', shortcut: 'XR', isCadIcon: true, icon: <CadToolIcon command="XREF" size={12} />, action: () => (onOpenSystemModal ? onOpenSystemModal('xref') : onExecuteCommand('XREF')) },
          { label: 'Save Drawing', divider: true, shortcut: 'Ctrl+S', isCadIcon: true, icon: <CadToolIcon command="UI_SAVE" size={12} />, action: () => onFileAction('save') },
          { label: 'New Drawing', shortcut: 'Ctrl+N', isCadIcon: true, icon: <CadToolIcon command="UI_NEW" size={12} />, action: () => onFileAction('new') },
        ],
      },
      {
        label: 'Web tools',
        isCadIcon: true,
        icon: <CadToolIcon command="COPYLINK" size={12} />,
        submenu: [
          { label: 'Show URLs...', shortcut: 'SHOWURLS', action: () => onExecuteCommand('SHOWURLS') },
          { label: 'Find and Replace URLs...', shortcut: 'REPURLS', action: () => onExecuteCommand('SHOWURLS') },
          { label: 'Insert Hyperlink...', divider: true, shortcut: 'HYPERLINK', action: () => onExecuteCommand('HYPERLINK') },
          { label: 'Copy Link', shortcut: 'COPYLINK', action: () => onExecuteCommand('COPYLINK') },
        ],
      },
      {
        label: 'Tools',
        isCadIcon: true,
        icon: <CadToolIcon command="CUI" size={12} />,
        submenu: [
          { label: 'System Variable Editor...', shortcut: 'SETVAR', action: () => (onOpenSystemModal ? onOpenSystemModal('setvar') : onExecuteCommand('SETVAR')) },
          { label: 'Command Alias Editor...', shortcut: 'ALIASEDIT', action: () => onExecuteCommand('ALIASEDIT') },
          { label: 'Customize Toolbars...', divider: true, shortcut: 'CUI', isCadIcon: true, icon: <CadToolIcon command="CUI" size={12} />, action: () => (onCustomizeToolbar ? onCustomizeToolbar('draw') : onOpenModal('toolbar_customize')) },
          { label: 'UI Architecture & Panels...', shortcut: 'UIMANAGER', action: () => (onOpenUiManager ? onOpenUiManager() : onExecuteCommand('UIMANAGER')) },
          { label: 'Lock UI Layout', shortcut: 'LOCKUI', checked: lockUi, action: () => (onToggleLockUi ? onToggleLockUi() : onExecuteCommand('LOCKUI')) },
          { label: 'Load Application...', divider: true, shortcut: 'APPLOAD', action: () => onExecuteCommand('APPLOAD') },
          { label: 'Run Script...', shortcut: 'SCRIPT', action: () => onExecuteCommand('SCRIPT') },
          { label: 'Clean Screen', shortcut: 'Ctrl+0', checked: cleanScreen, isCadIcon: true, icon: <CadToolIcon command="CLEANSCREEN" size={12} />, action: () => onToggleCleanScreen?.() },
          {
            label: 'Toolbars',
            divider: true,
            isCadIcon: true,
            icon: <CadToolIcon command="UI_TOOLBARS" size={12} />,
            submenu: [
              ...ALL_TOOLBAR_IDS.map((tbId) => ({
                label: `${TOOLBAR_DISPLAY_LABELS[tbId]}${toolbarCollapsed?.[tbId] ? ' (Collapsed)' : ''}`,
                checked: toolbarVisibility?.[tbId] !== false,
                action: () => onToggleToolbarVisibility?.(tbId),
              })),
              { label: 'Expand All Toolbars', divider: true, action: () => onExpandAllToolbars?.() },
              { label: 'Collapse All Toolbars', action: () => onCollapseAllToolbars?.() },
              { label: 'Show All Toolbars', action: () => onShowAllToolbars?.() },
              { label: 'Reset Toolbars', action: () => onResetToolbars?.() },
            ],
          },
        ],
      },
      {
        label: 'About Express Tools',
        divider: true,
        isCadIcon: true,
        icon: <CadToolIcon command="UI_HELP" size={12} />,
        action: () => onExecuteCommand('ABOUTEXPRESS'),
      },
    ],
    Help: [
      { label: 'CAD Tool & Command Guide...', shortcut: 'F1', isCadIcon: true, icon: <CadToolIcon command="UI_GUIDE" size={12} />, action: () => onOpenModal('tool_guide') },
      { label: 'Engineering Templates', divider: true, isCadIcon: true, icon: <CadToolIcon command="UI_TEMPLATES" size={12} />, action: () => onOpenModal('templates') },
      { label: 'DWG / DXF Compatibility', isCadIcon: true, icon: <CadToolIcon command="UI_DWG_INFO" size={12} />, action: () => onOpenModal('dwg_notice') },
      { label: 'About CAD MASTER', isCadIcon: true, icon: <CadToolIcon command="UI_HELP" size={12} />, action: () => onOpenModal('about') },
    ],
  };

  const isWorld3dMenu = activeWorkspaceId === 'world3d' || workspacePreset === 'world3d';
  const hasAlignments = (doc.civilAlignments?.length || 0) > 0;
  const civilMenus: Record<string, MenuItemDef[]> = {
    File: menus.File,
    Edit: menus.Edit,
    View: menus.View,
    Insert: menus.Insert,
    General: [
      { label: 'Toolspace (Prospector / Settings)', checked: civilToolspaceOpen !== false, isCadIcon: true, icon: <CadToolIcon command="PROPERTIES" size={12} />, action: () => (onToggleCivilToolspace ? onToggleCivilToolspace() : onTogglePanelTab('civil3d')) },
      { label: 'Panorama (Event Viewer)...', isCadIcon: true, icon: <CadToolIcon command="LIST" size={12} />, action: () => onOpenCivilStudio?.('panorama') },
      { label: 'Side Edge Tabs (QuickCalc / Xref / Palettes)', checked: Boolean(showCivilEdgeStrips), isCadIcon: true, icon: <CadToolIcon command="UI_TOOLBARS" size={12} />, action: () => onToggleCivilEdgeStrips?.() },
      { label: 'Project Explorer', isCadIcon: true, icon: <CadToolIcon command="UI_EXPLORER" size={12} />, action: () => onTogglePanelTab('explorer') },
      { label: 'Properties', shortcut: 'PR', isCadIcon: true, icon: <CadToolIcon command="PROPERTIES" size={12} />, action: () => onTogglePanelTab('properties') },
      { label: 'Layer Properties Manager', divider: true, shortcut: 'LA', isCadIcon: true, icon: <CadToolIcon command="LAYER" size={12} />, action: () => onTogglePanelTab('layers') },
      { label: 'Top View (2D Wireframe)', divider: true, checked: moduleMode === '2d', isCadIcon: true, icon: <CadToolIcon command="UI_MODE_2D" size={12} />, action: () => { onChangeModuleMode?.('2d'); onSetVisualStyle?.('2d_wireframe'); } },
      { label: '3D Orbit View (SW Isometric)', checked: moduleMode !== '2d', isCadIcon: true, icon: <CadToolIcon command="3DORBIT" size={12} />, action: () => { onChangeModuleMode?.('3d'); onRequestView3dPreset?.('sw_iso'); } },
      { label: 'Drawing Units & Ambient Settings...', divider: true, shortcut: 'UN', isCadIcon: true, icon: <CadToolIcon command="UNITS" size={12} />, action: () => onOpenModal('units') },
      { label: 'Coordinate System / CRS & LandXML...', isCadIcon: true, icon: <CadToolIcon command="GEOGRAPHICLOCATION" size={12} />, action: () => onOpenCivilStudio?.('data') },
      { label: 'Geographic Location...', isCadIcon: true, icon: <CadToolIcon command="GEOGRAPHICLOCATION" size={12} />, action: () => onExecuteCommand('GEOGRAPHICLOCATION') },
    ],
    Survey: [
      { label: 'Import Survey Points (CSV)...', shortcut: 'COGOIMPORT', isCadIcon: true, icon: <CadToolIcon command="COGOIMPORT" size={12} />, action: () => onExecuteCommand('COGOIMPORT') },
      { label: 'Import / Export LandXML & GeoJSON...', isCadIcon: true, icon: <CadToolIcon command="COGOIMPORT" size={12} />, action: () => onOpenCivilStudio?.('data') },
      { label: 'Load Sample 3D Terrain & Corridor', shortcut: 'SAMPLE_WORLD3D', isCadIcon: true, icon: <CadToolIcon command="SAMPLE_WORLD3D" size={12} />, action: () => onExecuteCommand('SAMPLE_WORLD3D') },
      { label: 'Toggle TIN Surface', divider: true, shortcut: 'TIN_SURFACE', isCadIcon: true, icon: <CadToolIcon command="TIN_SURFACE" size={12} />, action: () => onExecuteCommand('TIN_SURFACE') },
      { label: 'Open Survey & Point Groups in Toolspace', isCadIcon: true, icon: <CadToolIcon command="PROPERTIES" size={12} />, action: () => (onToggleCivilToolspace ? onToggleCivilToolspace() : onTogglePanelTab('civil3d')) },
    ],
    'Lines/Curves': [
      { label: 'Line', shortcut: 'L', isCadIcon: true, icon: <CadToolIcon command="LINE" size={12} />, action: () => onExecuteCommand('LINE') },
      { label: 'Polyline', shortcut: 'PL', isCadIcon: true, icon: <CadToolIcon command="PLINE" size={12} />, action: () => onExecuteCommand('PLINE') },
      { label: 'Arc', shortcut: 'A', isCadIcon: true, icon: <CadToolIcon command="ARC" size={12} />, action: () => onExecuteCommand('ARC') },
      { label: 'Circle', shortcut: 'C', isCadIcon: true, icon: <CadToolIcon command="CIRCLE" size={12} />, action: () => onExecuteCommand('CIRCLE') },
      { label: 'Spline', shortcut: 'SPL', isCadIcon: true, icon: <CadToolIcon command="SPLINE" size={12} />, action: () => onExecuteCommand('SPLINE') },
      { label: 'Feature Lines & Breaklines Studio...', divider: true, isCadIcon: true, icon: <CadToolIcon command="SPLINE" size={12} />, action: () => onOpenCivilStudio?.('objects') },
    ],
    Parcels: [
      { label: 'Parcels, Catchments & Ponds Studio...', isCadIcon: true, icon: <CadToolIcon command="PLINE" size={12} />, action: () => onOpenCivilStudio?.('objects') },
      { label: 'Create Parcel Boundary', shortcut: 'PL', isCadIcon: true, icon: <CadToolIcon command="PLINE" size={12} />, action: () => onExecuteCommand('PLINE') },
      { label: 'Hatch Parcel Area', shortcut: 'H', isCadIcon: true, icon: <CadToolIcon command="HATCH" size={12} />, action: () => onExecuteCommand('HATCH') },
      { label: 'Measure Area', shortcut: 'AREA', isCadIcon: true, icon: <CadToolIcon command="AREA" size={12} />, action: () => onExecuteCommand('AREA') },
    ],
    Grading: [
      { label: 'Delaunay TIN, Bands, Slope & Watershed...', isCadIcon: true, icon: <CadToolIcon command="TIN_SURFACE" size={12} />, action: () => onOpenCivilStudio?.('surfaces') },
      { label: 'Feature Lines & Daylight Grading...', isCadIcon: true, icon: <CadToolIcon command="SPLINE" size={12} />, action: () => onOpenCivilStudio?.('objects') },
      { label: 'Create / Toggle TIN Surface', divider: true, shortcut: 'TIN_SURFACE', isCadIcon: true, icon: <CadToolIcon command="TIN_SURFACE" size={12} />, action: () => onExecuteCommand('TIN_SURFACE') },
      { label: 'Load Sample Terrain Surface', shortcut: 'SAMPLE_WORLD3D', isCadIcon: true, icon: <CadToolIcon command="SAMPLE_WORLD3D" size={12} />, action: () => onExecuteCommand('SAMPLE_WORLD3D') },
      { label: 'Flatten Objects to Z=0', divider: true, shortcut: 'FLATTEN', isCadIcon: true, icon: <CadToolIcon command="FLATTEN" size={12} />, action: () => onExecuteCommand('FLATTEN') },
      { label: 'Export 3D Terrain Mesh (.OBJ)', isCadIcon: true, icon: <CadToolIcon command="OBJOUT" size={12} />, action: () => onFileAction('export_obj') },
      { label: 'Export 3D Terrain (.STL)', isCadIcon: true, icon: <CadToolIcon command="STLOUT" size={12} />, action: () => onFileAction('export_stl') },
    ],
    Alignments: [
      { label: 'Create Alignment by Layout...', shortcut: 'CIVILALIGNMENT', isCadIcon: true, icon: <CadToolIcon command="CIVILALIGNMENT" size={12} />, action: () => onExecuteCommand('CIVILALIGNMENT') },
      { label: 'Edit Alignment & Curve Data (R, L, T, E)...', disabled: !hasAlignments, isCadIcon: true, icon: <CadToolIcon command="LIST" size={12} />, action: () => onOpenCivilStudio?.('data') },
      { label: 'Superelevation & Rail Cant Table...', disabled: !hasAlignments, isCadIcon: true, icon: <CadToolIcon command="CIVILALIGNMENT" size={12} />, action: () => onOpenCivilStudio?.('data') },
      { label: 'Plan & Profile Sheet Generator...', divider: true, disabled: !hasAlignments, isCadIcon: true, icon: <CadToolIcon command="NEWLAYOUT" size={12} />, action: () => onOpenCivilStudio?.('data') },
      { label: 'Show Alignment in Toolspace', isCadIcon: true, icon: <CadToolIcon command="PROPERTIES" size={12} />, action: () => (onToggleCivilToolspace ? onToggleCivilToolspace() : onTogglePanelTab('civil3d')) },
    ],
    Profiles: [
      { label: 'Create Profile & Earthwork...', shortcut: 'CIVILPROFILE', isCadIcon: true, icon: <CadToolIcon command="CIVILPROFILE" size={12} />, action: () => onExecuteCommand('CIVILPROFILE') },
      { label: 'Plan-Profile Split Viewport...', isCadIcon: true, icon: <CadToolIcon command="VIEW" size={12} />, action: () => onOpenPlanProfileSplit?.() },
      { label: 'Interactive Profile View (EG/FG & PVIs)...', disabled: !hasAlignments, isCadIcon: true, icon: <CadToolIcon command="CIVILPROFILE" size={12} />, action: () => onOpenCivilStudio?.('profiles') },
      { label: 'Section Plane Analysis', divider: true, shortcut: 'SECTIONPLANE', isCadIcon: true, icon: <CadToolIcon command="SECTIONPLANE" size={12} />, action: () => onExecuteCommand('SECTIONPLANE') },
    ],
    Corridors: [
      { label: 'Assembly & Subassembly Builder...', isCadIcon: true, icon: <CadToolIcon command="CORRIDOR_3D" size={12} />, action: () => onOpenCivilStudio?.('assemblies') },
      { label: 'Road Intersections & Curb Returns...', isCadIcon: true, icon: <CadToolIcon command="INTERSECT" size={12} />, action: () => onOpenCivilStudio?.('objects') },
      { label: 'Toggle 3D Corridor Mesh', divider: true, shortcut: 'CORRIDOR_3D', isCadIcon: true, icon: <CadToolIcon command="CORRIDOR_3D" size={12} />, action: () => onExecuteCommand('CORRIDOR_3D') },
      { label: 'Create Pier / Structure Box', shortcut: 'BOX', isCadIcon: true, icon: <CadToolIcon command="BOX" size={12} />, action: () => onExecuteCommand('BOX') },
      { label: 'Extrude Assembly Profile', shortcut: 'EXTRUDE', isCadIcon: true, icon: <CadToolIcon command="EXTRUDE" size={12} />, action: () => onExecuteCommand('EXTRUDE') },
      { label: 'Open 3D Corridor Orbit', divider: true, isCadIcon: true, icon: <CadToolIcon command="3DORBIT" size={12} />, action: () => { onChangeModuleMode?.('3d'); onRequestView3dPreset?.('sw_iso'); } },
    ],
    Sections: [
      { label: 'Sample Lines & Cross-Section Views...', disabled: !hasAlignments, isCadIcon: true, icon: <CadToolIcon command="SECTIONPLANE" size={12} />, action: () => onOpenCivilStudio?.('profiles') },
      { label: 'Section Plane', shortcut: 'SECTIONPLANE', isCadIcon: true, icon: <CadToolIcon command="SECTIONPLANE" size={12} />, action: () => onExecuteCommand('SECTIONPLANE') },
      { label: 'Draw Sample Line', shortcut: 'L', isCadIcon: true, icon: <CadToolIcon command="LINE" size={12} />, action: () => onExecuteCommand('LINE') },
    ],
    Pipes: [
      { label: 'Connected Pipe & Pressure Networks Studio...', isCadIcon: true, icon: <CadToolIcon command="CYLINDER" size={12} />, action: () => onOpenCivilStudio?.('pipes') },
      { label: 'Insert Pipe Cylinder', divider: true, shortcut: 'CYLINDER', isCadIcon: true, icon: <CadToolIcon command="CYLINDER" size={12} />, action: () => onExecuteCommand('CYLINDER') },
      { label: 'Insert Underground Chamber', shortcut: 'REC', isCadIcon: true, icon: <CadToolIcon command="RECTANG" size={12} />, action: () => onExecuteCommand('RECTANG') },
    ],
    Annotation: [
      { label: 'Linear Dimension', shortcut: 'DLI', isCadIcon: true, icon: <CadToolIcon command="DIMLINEAR" size={12} />, action: () => onExecuteCommand('DIMLINEAR') },
      { label: 'Aligned Dimension', shortcut: 'DAL', isCadIcon: true, icon: <CadToolIcon command="DIMALIGNED" size={12} />, action: () => onExecuteCommand('DIMALIGNED') },
      { label: 'Multiline Text', shortcut: 'MT', isCadIcon: true, icon: <CadToolIcon command="MTEXT" size={12} />, action: () => onExecuteCommand('MTEXT') },
      { label: 'Single Line Text', shortcut: 'T', isCadIcon: true, icon: <CadToolIcon command="TEXT" size={12} />, action: () => onExecuteCommand('TEXT') },
      { label: 'Leader', shortcut: 'LE', isCadIcon: true, icon: <CadToolIcon command="LEADER" size={12} />, action: () => onExecuteCommand('LEADER') },
    ],
    Inquiry: [
      { label: 'Station / Offset & Terrain Elevation...', isCadIcon: true, icon: <CadToolIcon command="DIST" size={12} />, action: () => onOpenCivilStudio?.('data') },
      { label: 'Curve Data & Superelevation Table...', disabled: !hasAlignments, isCadIcon: true, icon: <CadToolIcon command="LIST" size={12} />, action: () => onOpenCivilStudio?.('data') },
      { label: 'Distance', divider: true, shortcut: 'DIST', isCadIcon: true, icon: <CadToolIcon command="DIST" size={12} />, action: () => onExecuteCommand('DIST') },
      { label: 'Area', shortcut: 'AREA', isCadIcon: true, icon: <CadToolIcon command="AREA" size={12} />, action: () => onExecuteCommand('AREA') },
      { label: 'List Object Info', shortcut: 'LIST', isCadIcon: true, icon: <CadToolIcon command="LIST" size={12} />, action: () => onExecuteCommand('LIST') },
      { label: 'List Xref/Block Properties', shortcut: 'XLIST', isCadIcon: true, icon: <CadToolIcon command="XLIST" size={12} />, action: () => onExecuteCommand('XLIST') },
    ],
    Window: menus.Window,
    Express: menus.Express,
    Help: menus.Help,
  };
  const activeMenus = isWorld3dMenu ? civilMenus : menus;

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
    setOpenSub2Idx(null);
    setPhoneMenuOpen(false);
  };

  // Light classic AutoCAD 2018 dropdown menus (#f4f5f7 surface, #d6e7fb hover)
  const renderMenuDropdown = () => {
    if (!openMenu || !activeMenus[openMenu.name]) return null;
    const items = activeMenus[openMenu.name];
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
    const dropdownWidth = openMenu.name === 'File' ? 276 : 252;
    const clampedLeft = Math.max(4, Math.min(openMenu.left, vw - dropdownWidth - 4));
    const activeSubItem = openSubIdx !== null ? items[openSubIdx] : null;
    const subWidth = 224;
    const flipSubLeft = clampedLeft + dropdownWidth + subWidth > vw;
    const subLeft = flipSubLeft ? Math.max(4, clampedLeft - subWidth) : clampedLeft + dropdownWidth - 2;
    const subTop = Math.min(openMenu.top + Math.min((openSubIdx ?? 0) * 24, 340), vh - 320);
    const activeSub2Item =
      openSub2Idx !== null && activeSubItem?.submenu ? activeSubItem.submenu[openSub2Idx] : null;
    const flipSub2Left = subLeft + subWidth + 200 > vw;
    const sub2Left = flipSub2Left ? Math.max(4, subLeft - 200) : subLeft + subWidth - 2;

    const menuSurfaceCls = isLightMenu
      ? 'bg-[#ffffff] border-[#cbd5e1] shadow-[0_12px_30px_rgba(15,23,42,0.22)] text-[#0f172a]'
      : 'bg-[#1a1f28] border-[#3e485b] shadow-[0_14px_38px_rgba(0,0,0,0.62)] text-[#e2e8f0]';
    const dividerCls = isLightMenu ? 'border-[#e2e8f0]' : 'border-[#2d3544]';
    const itemActiveCls = isLightMenu
      ? 'bg-[#bfdbfe] text-[#0f172a]'
      : 'bg-[#38bdf8]/20 text-white';
    const itemIdleCls = isLightMenu
      ? 'text-[#0f172a] hover:bg-[#dbeafe] hover:text-[#0f172a]'
      : 'text-[#e2e8f0] hover:bg-[#2a3342] hover:text-white';
    const iconCls = isLightMenu ? 'text-[#0f172a]' : 'text-[#f1f5f9]';
    const chevronCls = isLightMenu ? 'text-[#334155]' : 'text-[#cbd5e1]';
    const shortcutCls = isLightMenu ? 'text-[#475569]' : 'text-[#94a3b8]';
    const phoneSub1Cls = isLightMenu
      ? 'bg-[#f1f5f9] border-y border-[#cbd5e1]'
      : 'bg-[#161b23] border-y border-[#2d3544]';
    const phoneSub2Cls = isLightMenu
      ? 'bg-[#e2e8f0] border-y border-[#cbd5e1]'
      : 'bg-[#12161d] border-y border-[#2a3240]';

    return (
      <div
        style={{ left: clampedLeft, top: Math.min(openMenu.top, vh - 180), width: dropdownWidth }}
        className={`fixed z-50 border rounded-xs py-1 max-h-[84vh] overflow-y-auto cad-scroll cad-anim-menu ${menuSurfaceCls}`}
      >
        {items.map((item, idx) => {
          const hasSub = Boolean(item.submenu && item.submenu.length > 0);
          const isSubOpen = openSubIdx === idx && hasSub;
          return (
            <React.Fragment key={`${item.label}_${idx}`}>
              {item.divider && <div className={`my-1 mx-2 border-t ${dividerCls}`} />}
              <button
                type="button"
                disabled={item.disabled}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => {
                  setOpenSubIdx(hasSub ? idx : null);
                  setOpenSub2Idx(null);
                }}
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (hasSub) {
                    setOpenSubIdx((prev) => (prev === idx ? null : idx));
                    setOpenSub2Idx(null);
                    return;
                  }
                  closeAllMenus();
                  item.action?.();
                }}
                className={`w-full px-2.5 py-[4px] text-left text-[11.5px] flex items-center gap-2 transition-colors ${
                  isSubOpen ? itemActiveCls : itemIdleCls
                } disabled:opacity-40 disabled:pointer-events-none`}
              >
                <span className={`w-4 h-4 flex items-center justify-center shrink-0 ${iconCls}`}>
                  {renderMenuIcon(item, isLightMenu)}
                </span>
                <span className="flex-1 truncate">{item.label}</span>
                {hasSub ? (
                  <ChevronRight size={12} className={`${chevronCls} shrink-0`} />
                ) : item.shortcut ? (
                  <span className={`text-[10px] font-mono-cad shrink-0 ${shortcutCls}`}>
                    {item.shortcut}
                  </span>
                ) : null}
              </button>

              {isSubOpen && activeSubItem?.submenu && (
                isPhone ? (
                  <div className={`${phoneSub1Cls} py-0.5 pl-6 pr-1`}>
                    {activeSubItem.submenu.map((sub, sIdx) => {
                      const hasSub2 = Boolean(sub.submenu && sub.submenu.length > 0);
                      const isSub2Open = openSub2Idx === sIdx && hasSub2;
                      return (
                        <React.Fragment key={`${sub.label}_${sIdx}`}>
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              if (hasSub2) {
                                setOpenSub2Idx((prev) => (prev === sIdx ? null : sIdx));
                                return;
                              }
                              closeAllMenus();
                              sub.action?.();
                            }}
                            className={`w-full px-2 py-1.5 text-left text-[11px] flex items-center justify-between gap-2 ${itemIdleCls}`}
                          >
                            <span className="flex items-center gap-2 truncate">
                              <span className={`w-4 h-4 flex items-center justify-center shrink-0 ${iconCls}`}>
                                {renderMenuIcon(sub, isLightMenu)}
                              </span>
                              <span className="truncate">{sub.label}</span>
                            </span>
                            {hasSub2 ? (
                              <ChevronRight size={11} className={`${chevronCls} shrink-0`} />
                            ) : sub.shortcut ? (
                              <span className={`text-[10px] font-mono-cad shrink-0 ${shortcutCls}`}>
                                {sub.shortcut}
                              </span>
                            ) : null}
                          </button>
                          {isSub2Open && sub.submenu && (
                            <div className={`${phoneSub2Cls} py-0.5 pl-5 pr-1`}>
                              {sub.submenu.map((sub2, s2Idx) => (
                                <button
                                  key={`${sub2.label}_${s2Idx}`}
                                  type="button"
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={() => {
                                    closeAllMenus();
                                    sub2.action?.();
                                  }}
                                  className={`w-full px-2 py-1.5 text-left text-[11px] flex items-center justify-between gap-2 ${itemIdleCls}`}
                                >
                                  <span className="flex items-center gap-2 truncate">
                                    <span className={`w-4 h-4 flex items-center justify-center shrink-0 ${iconCls}`}>
                                      {renderMenuIcon(sub2, isLightMenu)}
                                    </span>
                                    <span className="truncate">{sub2.label}</span>
                                  </span>
                                  {sub2.shortcut && (
                                    <span className={`text-[10px] font-mono-cad shrink-0 ${shortcutCls}`}>
                                      {sub2.shortcut}
                                    </span>
                                  )}
                                </button>
                              ))}
                            </div>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                ) : (
                  <>
                    <div
                      style={{
                        left: subLeft,
                        top: subTop,
                        width: subWidth,
                      }}
                      className={`fixed z-50 border rounded-xs py-1 max-h-[80vh] overflow-y-auto cad-scroll cad-anim-menu ${menuSurfaceCls}`}
                    >
                      {activeSubItem.submenu.map((sub, sIdx) => {
                        const hasSub2 = Boolean(sub.submenu && sub.submenu.length > 0);
                        const isSub2Open = openSub2Idx === sIdx && hasSub2;
                        return (
                          <React.Fragment key={`${sub.label}_${sIdx}`}>
                            {sub.divider && <div className={`my-1 mx-2 border-t ${dividerCls}`} />}
                            <button
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onMouseEnter={() => {
                                setOpenSub2Idx(hasSub2 ? sIdx : null);
                              }}
                              onClick={(e) => {
                                e.currentTarget.blur();
                                if (hasSub2) {
                                  setOpenSub2Idx((prev) => (prev === sIdx ? null : sIdx));
                                  return;
                                }
                                closeAllMenus();
                                sub.action?.();
                              }}
                              className={`w-full px-2.5 py-[4px] text-left text-[11.5px] flex items-center gap-2 transition-colors ${
                                isSub2Open ? itemActiveCls : itemIdleCls
                              }`}
                            >
                              <span className={`w-4 h-4 flex items-center justify-center shrink-0 ${iconCls}`}>
                                {renderMenuIcon(sub, isLightMenu)}
                              </span>
                              <span className="flex-1 truncate">{sub.label}</span>
                              {hasSub2 ? (
                                <ChevronRight size={12} className={`${chevronCls} shrink-0`} />
                              ) : sub.shortcut ? (
                                <span className={`text-[10px] font-mono-cad shrink-0 ${shortcutCls}`}>
                                  {sub.shortcut}
                                </span>
                              ) : null}
                            </button>
                          </React.Fragment>
                        );
                      })}
                    </div>
                    {activeSub2Item?.submenu && (
                      <div
                        style={{
                          left: sub2Left,
                          top: Math.min(subTop + Math.min((openSub2Idx ?? 0) * 24, 240), vh - 200),
                          width: 200,
                        }}
                        className={`fixed z-50 border rounded-xs py-1 max-h-[75vh] overflow-y-auto cad-scroll cad-anim-menu ${menuSurfaceCls}`}
                      >
                        {activeSub2Item.submenu.map((sub2, s2Idx) => (
                          <React.Fragment key={`${sub2.label}_${s2Idx}`}>
                            {sub2.divider && <div className={`my-1 mx-2 border-t ${dividerCls}`} />}
                            <button
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={(e) => {
                                e.currentTarget.blur();
                                closeAllMenus();
                                sub2.action?.();
                              }}
                              className={`w-full px-2.5 py-[4px] text-left text-[11.5px] flex items-center gap-2 ${itemIdleCls}`}
                            >
                              <span className={`w-4 h-4 flex items-center justify-center shrink-0 ${iconCls}`}>
                                {renderMenuIcon(sub2, isLightMenu)}
                              </span>
                              <span className="flex-1 truncate">{sub2.label}</span>
                              {sub2.shortcut && (
                                <span className={`text-[10px] font-mono-cad shrink-0 ${shortcutCls}`}>
                                  {sub2.shortcut}
                                </span>
                              )}
                            </button>
                          </React.Fragment>
                        ))}
                      </div>
                    )}
                  </>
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
      className={`flex flex-nowrap items-center justify-between gap-x-2 px-1.5 border-b shrink-0 overflow-x-auto no-scrollbar ${
        isLightMenu
          ? 'bg-[#eef2f6] border-[#cbd5e1]'
          : 'bg-[#20242c] border-[#303643]'
      } ${compactPhone ? 'h-[28px] text-[11.5px]' : 'h-[23px] text-[11.5px]'}`}
    >
      <div className="flex flex-nowrap items-center gap-0.5 min-w-0">
        {Object.keys(activeMenus).map((menuName) => {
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
                  setOpenSub2Idx(null);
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
                isLightMenu
                  ? isOpen
                    ? 'bg-[#bfdbfe] border-[#60a5fa] text-[#0f172a]'
                    : 'border-transparent text-[#0f172a] hover:bg-[#dbeafe] hover:border-[#93c5fd] hover:text-[#0f172a]'
                  : isOpen
                    ? 'bg-[#364153] border-[#52627c] text-white'
                    : 'border-transparent text-[#e2e8f0] hover:bg-[#2d3340] hover:border-[#424b5e] hover:text-white'
              }`}
            >
              {menuName}
            </button>
          );
        })}
      </div>

      {!compactPhone && cleanScreen && onToggleCleanScreen && (
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={onToggleCleanScreen}
          className={`px-2 py-0.5 rounded-xs text-[10.5px] border whitespace-nowrap shrink-0 ${
            isLightMenu
              ? 'bg-[#dbeafe] border-[#60a5fa] text-[#0369a1] hover:text-[#0f172a]'
              : 'bg-[#38bdf8]/20 border-[#38bdf8]/50 text-[#7dd3fc] hover:text-white'
          }`}
        >
          Exit Clean Screen (Ctrl+0)
        </button>
      )}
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
              <CadToolIcon command={workspaceMode === 'fastview' ? 'ZOOM_WINDOW' : 'TEXTEDIT'} size={13} />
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
              <CadToolIcon command="UNDO" size={14} />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onEditAction('redo')}
              disabled={!canRedo}
              title="Redo"
              className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded bg-[#242934] disabled:opacity-35 text-[#e2e8f0]"
            >
              <CadToolIcon command="REDO" size={14} />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onFileAction('save')}
              title="Save"
              className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded bg-[#242934] text-[#38bdf8]"
            >
              <CadToolIcon command="SAVE" size={14} />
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

        {renderMenuBarStrip(true)}
        {renderMenuDropdown()}

        {phoneMenuOpen && (
          <div className="fixed left-2 top-11 z-50 w-64 max-h-[78vh] overflow-y-auto cad-scroll bg-[#1e232d] border border-[#3c4556] rounded shadow-2xl py-1 text-xs cad-anim-menu">
            {[
              { label: 'New Drawing', action: () => onFileAction('new_dwg') },
              { label: 'New from Template...', action: () => onFileAction('templates') },
              { label: 'Open (.dwg / .dxf / .dwt / .svg / .pdf)...', action: () => onFileAction('open') },
              { label: 'Save', action: () => onFileAction('save') },
              { label: 'Save As (Choose Format)...', action: () => onFileAction('saveas') },
              { label: 'Export AutoCAD 2018 .DXF...', action: () => onFileAction('export_dxf_2018') },
              { label: 'Export Vector .PDF...', action: () => onFileAction('export_pdf') },
              { label: 'Export Vector .SVG...', action: () => onFileAction('export_svg') },
              { label: 'Export High-Res .PNG...', action: () => onFileAction('export_png') },
              { label: 'Drawing Properties...', action: () => onFileAction('drawing_props') },
              { label: 'DWG Converter & Formats...', action: () => onFileAction('dwg_info') },
              { label: 'Plot / Page Setup...', action: () => onFileAction('print') },
              {
                label: workspaceMode === 'fastview' ? 'Switch to CAD Edit Mode' : 'Switch to DWG FastView Mode',
                action: onToggleWorkspaceMode,
              },
              { label: 'Find Text in Drawing (FIND)', action: onOpenFind },
              { label: 'Identify Point Coordinates (ID)', action: () => onExecuteCommand('ID') },
              { label: 'Cycle Background Theme', action: onCycleBgColor },
              { label: 'Customize Toolbars (Express)...', action: () => onOpenModal('toolbar_customize') },
              { label: 'Toolbar & Command Guide...', action: () => onOpenModal('tool_guide') },
              { label: multiSelectMode ? 'Auto Multi-Select: ON' : 'Auto Multi-Select: OFF', action: onToggleMultiSelect },
              { label: 'Select Similar Objects', action: () => onExecuteCommand('SELECTSIMILAR') },
              { label: 'Measure Distance (DI)', action: () => onExecuteCommand('DIST') },
              { label: 'Measure Area (AA)', action: () => onExecuteCommand('AREA') },
              { label: 'Drawing Units & Converter (UN)...', action: () => onOpenModal('units') },
              { label: 'Dimension Style Manager...', action: () => onOpenModal('dimstyle') },
              { label: 'Options / Drafting Settings...', action: () => onOpenModal('settings') },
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

  const resolvedActiveWsId = activeWorkspaceId || workspacePreset;
  const fallbackWsList: Array<{ id: string; name: string; basePreset: WorkspacePreset; builtIn: boolean }> = [
    { id: 'drafting', name: 'Drafting & Annotation', basePreset: 'drafting', builtIn: true },
    { id: 'classic', name: 'CAD Classic', basePreset: 'classic', builtIn: true },
    { id: 'modeling3d', name: '3D Modeling', basePreset: 'modeling3d', builtIn: true },
    { id: 'world3d', name: '3D World', basePreset: 'world3d', builtIn: true },
  ];
  const wsList = workspaceProfiles && workspaceProfiles.length > 0 ? workspaceProfiles : fallbackWsList;
  const activeWsLabel =
    workspaceMode === 'fastview'
      ? 'DWG FastView'
      : wsList.find((w) => w.id === resolvedActiveWsId)?.name || 'Drafting & Annotation';

  const runToolSearch = (cmdId: CadCommandId) => {
    setToolSearch('');
    setToolSearchFocused(false);
    onExecuteCommand(cmdId);
  };

  return (
    <div className="bg-[#20242c] border-b border-[#1c2026] select-none shrink-0" ref={menuRef}>
      {/* A. AutoCAD 2018 Title Bar + Quick Access Toolbar (QAT) + Workspace Switcher + Command Search */}
      <div className="flex items-center justify-between gap-2 px-2 h-8 bg-[#181b22] border-b border-[#2a303b] text-xs">
        {/* Left: Emblem + QAT Icons + Workspace Switcher */}
        <div className="flex items-center gap-1.5 min-w-0 shrink-0">
          <button
            type="button"
            title="CAD MASTER Application Menu"
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => openMenuAtButton('File', e.currentTarget)}
            className="w-6 h-6 rounded-[4px] border border-[#38bdf8]/45 overflow-hidden flex items-center justify-center shadow-inner cursor-pointer shrink-0 hover:border-[#38bdf8] transition-colors bg-[#091833]"
          >
            <CadBrandLogo size={22} />
          </button>

          <div className="hidden md:flex items-center gap-0.5 pl-1 border-l border-[#2e3542]">
            <QatBtn icon={<CadToolIcon command="NEW" size={14} />} title="New Drawing (Ctrl+N)" onClick={() => onFileAction('new_dwg')} />
            <QatBtn icon={<CadToolIcon command="OPEN" size={14} />} title="Open (Ctrl+O)" onClick={() => onFileAction('open')} />
            <QatBtn icon={<CadToolIcon command="SAVE" size={14} />} title="Save (Ctrl+S)" onClick={() => onFileAction('save')} />
            <QatBtn icon={<CadToolIcon command="SAVEAS" size={14} />} title="Save As (Ctrl+Shift+S)" onClick={() => onFileAction('saveas')} />
            <QatBtn icon={<CadToolIcon command="PRINT" size={14} />} title="Plot / Vector PDF (Ctrl+P)" onClick={() => onFileAction('print')} />
            <div className="w-px h-3.5 bg-[#323947] mx-0.5" />
            <QatBtn icon={<CadToolIcon command="UNDO" size={14} />} title="Undo (Ctrl+Z)" disabled={!canUndo} onClick={() => onEditAction('undo')} />
            <QatBtn icon={<CadToolIcon command="REDO" size={14} />} title="Redo (Ctrl+Y)" disabled={!canRedo} onClick={() => onEditAction('redo')} />
          </div>

          <button
            ref={wsBtnRef}
            type="button"
            data-workspace-switcher="qat"
            aria-haspopup="menu"
            aria-expanded={wsDropdownOpen}
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.currentTarget.blur();
              setOpenMenu(null);
              setWsDropdownOpen((v) => !v);
            }}
            title="Workspace Switching (Drafting & Annotation, CAD Classic, 3D Modeling, 3D World, or Custom)"
            className={`h-5.5 px-2 rounded-xs border text-[11px] flex items-center gap-1.5 max-w-[195px] transition-colors ${
              wsDropdownOpen
                ? 'bg-[#2e3747] border-[#38bdf8] text-white'
                : 'bg-[#242a35] border-[#394252] text-[#e2e8f0] hover:border-[#4c586d] hover:text-white'
            }`}
          >
            <Settings size={11} className="text-[#94a3b8] shrink-0" />
            <span className="truncate">{activeWsLabel}</span>
            <ChevronDown size={11} className={`text-[#94a3b8] shrink-0 transition-transform duration-150 ${wsDropdownOpen ? 'rotate-180' : ''}`} />
          </button>

          <PortalDropdown
            open={wsDropdownOpen}
            anchorEl={wsBtnRef.current}
            placement="bottom-start"
            minWidth={236}
            maxHeight={420}
            onClose={() => setWsDropdownOpen(false)}
          >
            <DropdownSection label="Workspaces" />
            {wsList.map((ws) => {
              const isActive = workspaceMode === 'edit' && resolvedActiveWsId === ws.id;
              const hint = ws.builtIn
                ? ws.basePreset === 'world3d'
                  ? 'Civil 3D'
                  : ws.basePreset === 'modeling3d'
                    ? '3D'
                    : ws.basePreset === 'classic'
                      ? 'Classic'
                      : 'Ribbon'
                : 'Custom';
              return (
                <DropdownItem
                  key={ws.id}
                  label={ws.name}
                  hint={hint}
                  checked={isActive}
                  onClick={() => {
                    onSetWorkspaceMode?.('edit');
                    if (onSelectWorkspaceProfile) {
                      onSelectWorkspaceProfile(ws.id);
                    } else {
                      onChangeWorkspacePreset?.(ws.basePreset);
                    }
                    setWsDropdownOpen(false);
                  }}
                />
              );
            })}
            <DropdownDivider />
            <DropdownItem
              icon={<CadToolIcon command="WSSAVE" size={12} />}
              label="Save Current As..."
              onClick={() => {
                setWsDropdownOpen(false);
                if (onOpenWorkspaceSaveAs) onOpenWorkspaceSaveAs();
                else onExecuteCommand('WSSAVE');
              }}
            />
            <DropdownItem
              icon={<CadToolIcon command="WSSETTINGS" size={12} />}
              label="Workspace Settings..."
              onClick={() => {
                setWsDropdownOpen(false);
                if (onOpenWorkspaceSettings) onOpenWorkspaceSettings();
                else onExecuteCommand('WSSETTINGS');
              }}
            />
            <DropdownItem
              icon={<CadToolIcon command="CUI" size={12} />}
              label="Customize..."
              onClick={() => {
                setWsDropdownOpen(false);
                if (onCustomizeToolbar) onCustomizeToolbar('draw');
                else onOpenModal('toolbar_customize');
              }}
            />
            <DropdownDivider />
            <DropdownItem
              label="DWG FastView (Inspect)"
              checked={workspaceMode === 'fastview'}
              onClick={() => {
                onSetWorkspaceMode?.('fastview');
                setWsDropdownOpen(false);
              }}
            />
          </PortalDropdown>
        </div>

        {/* Center: Active Drawing Filename */}
        <div className="flex items-center justify-center gap-1.5 min-w-0 flex-1 px-2">
          <CadBrandLogo size={15} />
          <span className="font-semibold tracking-tight text-[#cbd5e1] hidden xl:inline whitespace-nowrap">
            CAD MASTER
          </span>
          <span className="text-[#475569] hidden xl:inline">—</span>
          <span className="text-[#f1f5f9] truncate font-medium text-[11.5px]">
            {doc.metadata.filename}
            {isDirty ? ' *' : ''}
          </span>
        </div>

        {/* Right: Command / Tool Search + Device Mode + Options + Guide + Window Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* AutoCAD 2018-style InfoCenter / Command Search */}
          <div ref={searchWrapRef} className="relative hidden lg:block">
            <div className="flex items-center bg-[#252b35] border border-[#3a4252] focus-within:border-[#38bdf8] rounded-xs px-1.5 h-5.5 w-44 xl:w-52">
              <Search size={11} className="text-[#94a3b8] mr-1.5 shrink-0" />
              <input
                type="text"
                value={toolSearch}
                onFocus={() => setToolSearchFocused(true)}
                onChange={(e) => {
                  setToolSearch(e.target.value);
                  setToolSearchFocused(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown' && searchResults.length > 0) {
                    e.preventDefault();
                    setToolSearchIdx((i) => (i + 1) % searchResults.length);
                  } else if (e.key === 'ArrowUp' && searchResults.length > 0) {
                    e.preventDefault();
                    setToolSearchIdx((i) => (i - 1 + searchResults.length) % searchResults.length);
                  } else if (e.key === 'Enter' && searchResults.length > 0) {
                    e.preventDefault();
                    const picked = searchResults[Math.min(toolSearchIdx, searchResults.length - 1)];
                    if (picked) runToolSearch(picked.id);
                  } else if (e.key === 'Escape') {
                    setToolSearch('');
                    setToolSearchFocused(false);
                    (e.currentTarget as HTMLInputElement).blur();
                  }
                }}
                placeholder="Type a command or tool..."
                className="w-full bg-transparent text-[11px] text-white placeholder-[#7d889c] focus:outline-none"
              />
            </div>

            {toolSearchFocused && searchResults.length > 0 && (
              <div
                className={`absolute right-0 top-full mt-1 z-50 w-64 border rounded-xs py-1 cad-anim-menu ${
                  isLightMenu
                    ? 'bg-[#ffffff] border-[#cbd5e1] shadow-[0_12px_30px_rgba(15,23,42,0.22)] text-[#0f172a]'
                    : 'bg-[#1a1f28] border-[#3e485b] shadow-[0_14px_38px_rgba(0,0,0,0.62)] text-[#e2e8f0]'
                }`}
              >
                {searchResults.map((cmd, idx) => (
                  <button
                    key={cmd.id}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => runToolSearch(cmd.id)}
                    className={`w-full px-2.5 py-1 text-left text-[11px] flex items-center justify-between gap-2 ${
                      isLightMenu
                        ? idx === toolSearchIdx
                          ? 'bg-[#bfdbfe] text-[#0f172a]'
                          : 'hover:bg-[#dbeafe]'
                        : idx === toolSearchIdx
                          ? 'bg-[#38bdf8]/20 text-white'
                          : 'hover:bg-[#2a3342]'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span className={`font-semibold ${isLightMenu ? 'text-[#0369a1]' : 'text-[#38bdf8]'}`}>
                        {cmd.id}
                      </span>
                      <span className={`truncate ${isLightMenu ? 'text-[#1e293b]' : 'text-[#e2e8f0]'}`}>
                        {cmd.label}
                      </span>
                    </span>
                    <span className={`text-[10px] font-mono-cad shrink-0 ${isLightMenu ? 'text-[#475569]' : 'text-[#94a3b8]'}`}>
                      {cmd.aliases[0]}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="hidden sm:flex items-center bg-[#20252f] border border-[#323947] rounded-xs p-0.5 gap-0.5">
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
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onChangePlatformMode(item.mode)}
                  title={`${item.label} Interface Mode`}
                  className={`flex items-center gap-1 px-1.5 py-0.5 rounded-xs text-[10px] transition-colors ${
                    active ? 'bg-[#38bdf8]/20 text-[#38bdf8]' : 'text-[#94a3b8] hover:text-white'
                  }`}
                >
                  {item.icon}
                  <span className="hidden xl:inline">{item.label}</span>
                </button>
              );
            })}
          </div>

          <QatBtn
            icon={<CadToolIcon command="LAYER" size={14} />}
            title="Layer Properties Manager (LA)"
            onClick={() => onTogglePanelTab('layers')}
          />
          <QatBtn
            icon={<CadToolIcon command="PROPERTIES" size={14} />}
            title="Properties Palette (PR / Ctrl+1)"
            onClick={() => onTogglePanelTab('properties')}
          />
          <QatBtn
            icon={<CadToolIcon command="OPTIONS" size={14} />}
            title="Options (OP)"
            onClick={() => onOpenModal('settings')}
          />
          <QatBtn
            icon={<CadToolIcon command="UI_GUIDE" size={14} />}
            title="CAD Tool & Command Guide (F1)"
            onClick={() => onOpenModal('tool_guide')}
          />

          <div className="flex items-center gap-0.5 pl-0.5 border-l border-[#2c3340]">
            <button
              type="button"
              onClick={() => handleWindowControl('minimize')}
              title="Minimize"
              className="w-6 h-5 flex items-center justify-center rounded-xs hover:bg-[#2c3340] text-[#94a3b8]"
            >
              <Minus size={12} />
            </button>
            <button
              type="button"
              onClick={() => handleWindowControl('maximize')}
              title="Maximize / Fullscreen"
              className="w-6 h-5 flex items-center justify-center rounded-xs hover:bg-[#2c3340] text-[#94a3b8]"
            >
              <Square size={10} />
            </button>
            <button
              type="button"
              onClick={() => handleWindowControl('close')}
              title="Close Window"
              className="w-6 h-5 flex items-center justify-center rounded-xs hover:bg-[#dc2626] text-[#94a3b8] hover:text-white"
            >
              <X size={12} />
            </button>
          </div>
        </div>
      </div>

      {/* B. AutoCAD Classic Menu Bar (Light Dropdown Menus) */}
      {renderMenuBarStrip(false)}
      {renderMenuDropdown()}

      {/* C. AutoCAD 2018 Ribbon (Drafting & Annotation / 3D Modeling) OR Classic Standard Toolbar */}
      {!cleanScreen && showRibbon && workspacePreset !== 'classic' && workspaceMode !== 'fastview' ? (
        <CadRibbon
          doc={doc}
          activeTab={ribbonTab}
          collapsed={ribbonCollapsed}
          onChangeTab={(tab) => onChangeRibbonTab?.(tab)}
          onToggleCollapsed={() => onToggleRibbonCollapsed?.()}
          activeCommand={activeCommand}
          selectedCount={selectedCount}
          clipboardCount={clipboardCount}
          hasCopiedLink={hasCopiedLink}
          showRightPanels={showRightPanels}
          activeRightTab={activeRightTab}
          showFileTabs={showFileTabs}
          showLayoutTabs={showLayoutTabs}
          isModelSpace={isModelSpace}
          onExecuteCommand={onExecuteCommand}
          onFileAction={(a) => onFileAction(a)}
          onEditAction={(a) => onEditAction(a)}
          onSetActiveLayer={onSetActiveLayer}
          onToggleActiveLayerProp={(prop) => onToggleActiveLayerProp?.(prop)}
          onTogglePanelTab={onTogglePanelTab}
          onOpenModal={(m) => onOpenModal(m)}
          onOpenFind={onOpenFind}
          onCycleBgColor={onCycleBgColor}
          onToggleFileTabs={() => onToggleFileTabs?.()}
          onToggleLayoutTabs={() => onToggleLayoutTabs?.()}
          onToggleModelPaper={() => onToggleModelPaper?.()}
          onOpenSystemModal={onOpenSystemModal}
          onSelectMLeaderStyle={onSelectMLeaderStyle}
          onToggleShowMarkups={onToggleShowMarkups}
          onToggleLayerPropById={onToggleLayerPropById}
          onUpdateActiveLayer={onUpdateActiveLayer}
          isWorld3dWorkspace={activeWorkspaceId === 'world3d' || workspacePreset === 'world3d'}
          civilToolspaceOpen={civilToolspaceOpen}
          onToggleCivilToolspace={onToggleCivilToolspace}
          onQuickInsertBlock={onQuickInsertBlock}
          onSelectTextStyle={onSelectTextStyle}
          onSelectDimStyle={onSelectDimStyle}
          onSetAnnoScale={onSetAnnoScale}
          onSetVisualStyle={onSetVisualStyle}
          onOpenMultiViewport={onOpenMultiViewport}
          moduleMode={moduleMode}
          onChangeModuleMode={onChangeModuleMode}
          onRequestView3dPreset={onRequestView3dPreset}
          onLayoutAction={onLayoutAction}
          onOpenCivilStudio={onOpenCivilStudio}
          onUpdateDocument={onUpdateDocument}
          selectedPolylineId={selectedPolylineId}
        />
      ) : !cleanScreen ? (
        <div className="flex flex-wrap items-center gap-1 px-2 py-1 bg-[#262b34] border-b border-[#1c2026]">
          <StdBtn icon={<CadToolIcon command="NEW" size={15} />} title="New Drawing (Ctrl+N)" onClick={() => onFileAction('new_dwg')} />
          <StdBtn icon={<CadToolIcon command="OPEN" size={15} />} title="Open (.dwg, .dxf, .svg, .pdf)" onClick={() => onFileAction('open')} />
          <StdBtn icon={<CadToolIcon command="SAVE" size={15} />} title="Save Drawing (Ctrl+S)" onClick={() => onFileAction('save')} />
          <StdBtn icon={<CadToolIcon command="SAVEAS" size={15} />} title="Save As..." onClick={() => onFileAction('saveas')} />
          <StdBtn icon={<CadToolIcon command="PRINT" size={15} />} title="Plot / Vector PDF (Ctrl+P)" onClick={() => onFileAction('print')} />

          <div className="w-px h-4 bg-[#394150] mx-1 shrink-0" />

          <StdBtn icon={<CadToolIcon command="UNDO" size={15} />} title="Undo (Ctrl+Z)" disabled={!canUndo} onClick={() => onEditAction('undo')} />
          <StdBtn icon={<CadToolIcon command="REDO" size={15} />} title="Redo (Ctrl+Y)" disabled={!canRedo} onClick={() => onEditAction('redo')} />

          <div className="w-px h-4 bg-[#394150] mx-1 shrink-0" />

          <StdBtn icon={<CadToolIcon command="PAN" size={15} />} title="Pan (P)" active={activeCommand === 'PAN'} onClick={() => onExecuteCommand('PAN')} />
          <StdBtn icon={<CadToolIcon command="ZOOM_IN" size={15} />} title="Zoom In" onClick={() => onExecuteCommand('ZOOM_IN')} />
          <StdBtn icon={<CadToolIcon command="ZOOM_OUT" size={15} />} title="Zoom Out" onClick={() => onExecuteCommand('ZOOM_OUT')} />
          <StdBtn icon={<CadToolIcon command="ZOOM_EXTENTS" size={15} />} title="Zoom Extents (ZE)" onClick={() => onExecuteCommand('ZOOM_EXTENTS')} />
          <StdBtn icon={<CadToolIcon command="ZOOM_WINDOW" size={15} />} title="Zoom Window (ZW)" active={activeCommand === 'ZOOM_WINDOW'} onClick={() => onExecuteCommand('ZOOM_WINDOW')} />
          <StdBtn icon={<CadToolIcon command="VPORTS" size={15} />} title="Multi-Viewport Builder (VPORTS)" onClick={() => (onOpenMultiViewport ? onOpenMultiViewport() : onExecuteCommand('VPORTS'))} />

          <div className="w-px h-4 bg-[#394150] mx-1 shrink-0" />

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMultiSelect();
            }}
            title="Auto Multi-Select Mode"
            className={`flex items-center gap-1 px-2 py-0.5 rounded-xs text-[11px] border transition-colors whitespace-nowrap shrink-0 ${
              multiSelectMode
                ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8] font-semibold'
                : 'bg-[#1a1f28] border-[#343b48] text-[#cbd5e1] hover:text-white'
            }`}
          >
            <CadToolIcon command="SELECTALL" size={13} />
            <span>Multi{selectedCount > 0 ? ` (${selectedCount})` : ''}</span>
          </button>

          <StdBtn icon={<CadToolIcon command="DIST" size={15} />} title="Measure Distance (DI)" active={activeCommand === 'DIST'} onClick={() => onExecuteCommand('DIST')} />
          <StdBtn icon={<CadToolIcon command="ID" size={15} />} title="ID Point (ID)" active={activeCommand === 'ID'} onClick={() => onExecuteCommand('ID')} />
          <StdBtn icon={<CadToolIcon command="FIND" size={15} />} title="Find Text (Ctrl+F)" onClick={onOpenFind} />
          <StdBtn icon={<CadToolIcon command="UI_BG_THEME" size={15} />} title="Cycle Background Theme" onClick={onCycleBgColor} />

          <div className="w-px h-4 bg-[#394150] mx-1 shrink-0" />

          <div className="flex items-center gap-1.5 bg-[#181c24] border border-[#363e4d] rounded-xs px-2 py-0.5 shrink-0">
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
            onClick={onToggleRightPanels}
            className={`px-2 py-0.5 rounded-xs text-[11px] border transition-colors whitespace-nowrap shrink-0 ${
              showRightPanels
                ? 'bg-[#38bdf8]/15 border-[#38bdf8]/50 text-[#38bdf8]'
                : 'bg-[#1a1f28] border-[#343b48] text-[#94a3b8]'
            }`}
          >
            Palettes
          </button>
        </div>
      ) : null}
    </div>
  );
};

const QatBtn: React.FC<{
  icon: React.ReactNode;
  title: string;
  onClick: () => void;
  disabled?: boolean;
}> = ({ icon, title, onClick, disabled }) => (
  <button
    type="button"
    onMouseDown={(e) => e.preventDefault()}
    onClick={(e) => {
      e.currentTarget.blur();
      onClick();
    }}
    disabled={disabled}
    title={title}
    className="w-6 h-5.5 flex items-center justify-center rounded-xs border border-transparent hover:bg-[#2a313e] hover:border-[#3c4556] text-[#cbd5e1] hover:text-white disabled:opacity-35 disabled:pointer-events-none shrink-0"
  >
    {icon}
  </button>
);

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
    className={`w-6 h-6 flex items-center justify-center rounded-xs border transition-colors shrink-0 ${
      active
        ? 'bg-[#38bdf8]/25 border-[#38bdf8] text-[#38bdf8]'
        : 'border-transparent hover:bg-[#343c4b] hover:border-[#495469] text-[#cbd5e1]'
    } disabled:opacity-35 disabled:pointer-events-none`}
  >
    {icon}
  </button>
);
