import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Snowflake,
  Lock,
  Unlock,
} from 'lucide-react';
import { CadToolIcon } from './CadIcons';
import {
  DropdownDivider,
  DropdownItem,
  DropdownSection,
  PortalDropdown,
} from './UniversalWindow';
import type { CadCommandId } from '../engine/commands';
import {
  computeCollapsedRibbonPanelIds,
  computeRibbonOverflowLayout,
} from '../engine/toolbarConfig';
import { DEFAULT_ANNO_SCALES } from '../engine/templates';
import type {
  Cad3DViewPreset,
  CadEditAction,
  DrawingDocument,
  LinetypeName,
  VisualStyleId,
  WorkspaceModuleMode,
} from '../engine/types';
import type { RightPanelTab } from './RightPanels';
import type { ActiveCadSystemModal } from './CadSystemModals';

export type RibbonTabId =
  | 'Home'
  | 'Insert'
  | 'Annotate'
  | 'Modify'
  | 'Analyze'
  | 'Parametric'
  | 'View'
  | 'Manage'
  | 'Output'
  | 'Survey'
  | 'Rail'
  | 'Transparent'
  | 'InfraWorks'
  | '3D Modeling'
  | 'Civil 3D'
  | 'Express Tools'
  | 'Collaborate'
  | 'Help'
  | 'Add-ins'
  | 'Featured Apps'
  | 'Layout'
  | 'Layout Tools';

export type LayoutRibbonAction =
  | { type: 'new_layout' }
  | { type: 'page_setup' }
  | { type: 'insert_view' }
  | { type: 'clip_viewport'; shape?: 'octagonal' | 'chamfer' | 'clear' }
  | { type: 'lock_viewport'; mode: 'toggle' | 'lock_all' | 'unlock_all' }
  | { type: 'create_view'; kind: 'base' | 'projected' | 'section' | 'detail' }
  | { type: 'edit_view' }
  | { type: 'toggle_auto_update' }
  | { type: 'update_views' }
  | { type: 'set_map_mode'; mode: 'off' | 'aerial' | 'roads' | 'hybrid' | 'survey_grid' }
  | { type: 'toggle_coord_grid' }
  | { type: 'insert_legend'; mode: 'layers' | 'blocks' }
  | { type: 'insert_north_arrow'; style: 'classic' | 'architectural' | 'compass' }
  | { type: 'insert_scale_bar'; style: 'metric_alt' | 'metric_stepped' | 'dual' }
  | { type: 'set_layout_standard'; standard: string };

export interface CommandLaunchOptions {
  textParam?: string;
  numericParam?: number;
  fromDialog?: boolean;
}

interface CadRibbonProps {
  doc: DrawingDocument;
  activeTab: RibbonTabId;
  collapsed: boolean;
  onChangeTab: (tab: RibbonTabId) => void;
  onToggleCollapsed: () => void;
  activeCommand: CadCommandId | null;
  selectedCount: number;
  clipboardCount?: number;
  hasCopiedLink?: boolean;
  showRightPanels: boolean;
  activeRightTab: RightPanelTab;
  showFileTabs: boolean;
  showLayoutTabs: boolean;
  isModelSpace: boolean;
  onExecuteCommand: (cmd: CadCommandId, opts?: CommandLaunchOptions) => void;
  onFileAction: (
    action: 'new_dwg' | 'open' | 'save' | 'saveas' | 'dwg_info' | 'print'
  ) => void;
  onEditAction: (action: CadEditAction) => void;
  onSetActiveLayer: (layerId: string) => void;
  onToggleActiveLayerProp: (prop: 'visible' | 'frozen' | 'locked') => void;
  onToggleLayerPropById?: (layerId: string, prop: 'visible' | 'frozen' | 'locked') => void;
  onUpdateActiveLayer?: (patch: { color?: string; linetype?: LinetypeName; lineweight?: number }) => void;
  onQuickInsertBlock?: (blockName: string) => void;
  onSelectTextStyle?: (styleId: string) => void;
  onSelectDimStyle?: (styleId: string) => void;
  onSetAnnoScale?: (name: string, ratio: number) => void;
  onSetVisualStyle?: (style: VisualStyleId) => void;
  onTogglePanelTab: (tab: RightPanelTab) => void;
  onOpenModal: (
    modal: 'dimstyle' | 'units' | 'print' | 'pagesetup' | 'settings' | 'templates' | 'dwg_notice' | 'tool_guide' | 'toolbar_customize'
  ) => void;
  onOpenFind: () => void;
  onCycleBgColor: () => void;
  onToggleFileTabs: () => void;
  onToggleLayoutTabs: () => void;
  onToggleModelPaper: () => void;
  onOpenSystemModal?: (modal: Exclude<ActiveCadSystemModal, null>) => void;
  onSelectMLeaderStyle?: (styleId: string) => void;
  onToggleShowMarkups?: () => void;
  onOpenMultiViewport?: () => void;
  moduleMode?: WorkspaceModuleMode;
  isWorld3dWorkspace?: boolean;
  civilToolspaceOpen?: boolean;
  onToggleCivilToolspace?: () => void;
  onChangeModuleMode?: (mode: WorkspaceModuleMode) => void;
  onRequestView3dPreset?: (preset: Cad3DViewPreset) => void;
  onLayoutAction?: (action: LayoutRibbonAction) => void;
}

interface RibbonPanelDef {
  id: string;
  title: string;
  expandedWidth: number;
  collapsedWidth: number;
  collapsedIcon: React.ReactNode;
  renderContent: () => React.ReactNode;
}

const BASE_RIBBON_TABS: RibbonTabId[] = [
  'Home',
  'Insert',
  'Annotate',
  'Parametric',
  'View',
  'Manage',
  'Output',
  '3D Modeling',
  'Civil 3D',
  'Express Tools',
  'Collaborate',
];

const CIVIL3D_RIBBON_TABS: RibbonTabId[] = [
  'Home',
  'Insert',
  'Annotate',
  'Modify',
  'Analyze',
  'View',
  'Manage',
  'Output',
  'Survey',
  'Rail',
  'Transparent',
  'InfraWorks',
  'Collaborate',
  'Help',
  'Add-ins',
  'Express Tools',
  'Featured Apps',
];

const CONTEXTUAL_LAYOUT_TABS: RibbonTabId[] = ['Layout', 'Layout Tools'];

const QUICK_COLORS: Array<{ name: string; hex: string }> = [
  { name: 'White', hex: '#f8fafc' },
  { name: 'Red', hex: '#ef4444' },
  { name: 'Yellow', hex: '#eab308' },
  { name: 'Green', hex: '#22c55e' },
  { name: 'Cyan', hex: '#38bdf8' },
  { name: 'Blue', hex: '#3b82f6' },
  { name: 'Magenta', hex: '#e879f9' },
  { name: 'Orange', hex: '#f97316' },
  { name: 'Gray', hex: '#94a3b8' },
];

const STANDARD_LINETYPES: LinetypeName[] = [
  'Continuous',
  'Dashed',
  'Center',
  'Hidden',
  'Phantom',
  'DashDot',
];

const STANDARD_LINEWEIGHTS = [0.05, 0.09, 0.13, 0.18, 0.25, 0.3, 0.35, 0.5, 0.7, 1.0];

const VISUAL_STYLES: Array<{ id: VisualStyleId; label: string }> = [
  { id: '2d_wireframe', label: '2D Wireframe' },
  { id: 'shaded_fills', label: 'Shaded Fills' },
  { id: 'technical_blueprint', label: 'Technical Blueprint' },
  { id: 'monochrome_cad', label: 'Monochrome CAD' },
  { id: 'xray', label: 'X-Ray Translucent' },
  { id: 'high_contrast', label: 'High Contrast' },
];

export const CadRibbon: React.FC<CadRibbonProps> = ({
  doc,
  activeTab,
  collapsed,
  onChangeTab,
  onToggleCollapsed,
  activeCommand,
  selectedCount,
  clipboardCount = 0,
  hasCopiedLink = false,
  showRightPanels,
  activeRightTab,
  showFileTabs,
  showLayoutTabs,
  isModelSpace,
  onExecuteCommand,
  onFileAction,
  onEditAction,
  onSetActiveLayer,
  onToggleActiveLayerProp,
  onToggleLayerPropById,
  onUpdateActiveLayer,
  onQuickInsertBlock,
  onSelectTextStyle,
  onSelectDimStyle,
  onSetAnnoScale,
  onSetVisualStyle,
  onTogglePanelTab,
  onOpenModal,
  onOpenFind,
  onCycleBgColor,
  onToggleFileTabs,
  onToggleLayoutTabs,
  onToggleModelPaper,
  onOpenSystemModal,
  onSelectMLeaderStyle,
  onToggleShowMarkups,
  onOpenMultiViewport,
  moduleMode = '2d',
  isWorld3dWorkspace = false,
  civilToolspaceOpen = true,
  onToggleCivilToolspace,
  onChangeModuleMode,
  onRequestView3dPreset,
  onLayoutAction,
}) => {
  const activeLayer = doc.layers.find((l) => l.id === doc.activeLayerId) || doc.layers[0];
  const activeLayout = doc.layouts.find((l) => l.id === doc.activeLayoutId) || doc.layouts[0];
  const primaryVp = activeLayout && !activeLayout.isModel ? activeLayout.viewports[0] || null : null;
  const activeDimStyle = doc.dimStyles.find((d) => d.id === doc.activeDimStyleId) || doc.dimStyles[0];
  const activeTextStyle = doc.textStyles.find((t) => t.id === doc.activeTextStyleId) || doc.textStyles[0];
  const activeMLeaderStyle =
    doc.mleaderStyles?.find((s) => s.id === doc.activeMLeaderStyleId) || doc.mleaderStyles?.[0];
  const visibleRibbonTabs = useMemo(() => {
    if (isWorld3dWorkspace) {
      return isModelSpace ? CIVIL3D_RIBBON_TABS : [...CIVIL3D_RIBBON_TABS, ...CONTEXTUAL_LAYOUT_TABS];
    }
    return isModelSpace ? BASE_RIBBON_TABS : [...BASE_RIBBON_TABS, ...CONTEXTUAL_LAYOUT_TABS];
  }, [isModelSpace, isWorld3dWorkspace]);
  const blockNames = useMemo(() => Object.keys(doc.blocks || {}).sort(), [doc.blocks]);
  const annoScales = useMemo(
    () => (doc.annoScaleList && doc.annoScaleList.length > 0 ? doc.annoScaleList : DEFAULT_ANNO_SCALES),
    [doc.annoScaleList]
  );

  const panelRowRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [rowWidth, setRowWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );
  const [openPopover, setOpenPopover] = useState<{
    id: string;
    left: number;
    top: number;
  } | null>(null);

  const [openMenu, setOpenMenu] = useState<{
    id: string;
    anchor: HTMLElement;
    render: (close: () => void) => React.ReactNode;
    minWidth?: number;
  } | null>(null);

  const closeAllMenus = useCallback(() => {
    setOpenMenu(null);
    setOpenPopover(null);
  }, []);

  const toggleMenu = useCallback(
    (
      id: string,
      anchor: HTMLElement,
      render: (close: () => void) => React.ReactNode,
      minWidth = 188
    ) => {
      setOpenMenu((prev) => (prev?.id === id ? null : { id, anchor, render, minWidth }));
    },
    []
  );

  const runCmd = useCallback(
    (cmd: CadCommandId, opts?: CommandLaunchOptions) => {
      onExecuteCommand(cmd, opts);
      closeAllMenus();
    },
    [onExecuteCommand, closeAllMenus]
  );

  const openSys = useCallback(
    (modal: Exclude<ActiveCadSystemModal, null>, fallbackCmd: CadCommandId) => {
      if (onOpenSystemModal) onOpenSystemModal(modal);
      else onExecuteCommand(fallbackCmd);
      closeAllMenus();
    },
    [onOpenSystemModal, onExecuteCommand, closeAllMenus]
  );

  useEffect(() => {
    const el = panelRowRef.current;
    if (!el) return;
    const updateWidth = () => {
      const w = el.clientWidth;
      if (w > 0) setRowWidth(w);
    };
    updateWidth();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => updateWidth());
      ro.observe(el);
    }
    window.addEventListener('resize', updateWidth);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', updateWidth);
    };
  }, [collapsed, activeTab]);

  useEffect(() => {
    setOpenPopover(null);
    setOpenMenu(null);
  }, [activeTab, collapsed]);

  useEffect(() => {
    if (!openPopover) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest?.('[data-portal-dropdown="true"]')) return;
      if (popoverRef.current?.contains(target)) return;
      if (panelRowRef.current?.contains(target)) return;
      setOpenPopover(null);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenPopover(null);
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openPopover]);

  const renderInsertBlockMenu = useCallback(
    () => (
      <>
        <DropdownSection label="Drawing Blocks" />
        {blockNames.length === 0 ? (
          <div className="px-2.5 py-1.5 text-[10px] text-[#64748b] italic">
            No blocks saved in this drawing yet
          </div>
        ) : (
          blockNames.slice(0, 14).map((name) => (
            <DropdownItem
              key={name}
              icon={<CadToolIcon command="BLOCK" size={12} />}
              label={name}
              hint="Insert"
              onClick={() => {
                if (onQuickInsertBlock) onQuickInsertBlock(name);
                else onExecuteCommand('INSERT', { textParam: name });
                closeAllMenus();
              }}
            />
          ))
        )}
        <DropdownDivider />
        <DropdownItem
          icon={<CadToolIcon command="INSERT" size={12} />}
          label="Insert Block..."
          hint="I"
          onClick={() => runCmd('INSERT')}
        />
        <DropdownItem
          icon={<CadToolIcon command="BLOCK" size={12} />}
          label="Create Block"
          hint="B"
          onClick={() => runCmd('BLOCK')}
        />
        <DropdownItem
          icon={<CadToolIcon command="BEDIT" size={12} />}
          label="Block Editor"
          hint="BEDIT"
          onClick={() => openSys('bedit', 'BEDIT')}
        />
        <DropdownItem
          icon={<CadToolIcon command="WBLOCK" size={12} />}
          label="Write Block (WBLOCK)"
          hint="W"
          onClick={() => openSys('wblock', 'WBLOCK')}
        />
        <DropdownItem
          icon={<CadToolIcon command="EATTEDIT" size={12} />}
          label="Edit Attributes"
          hint="EATTEDIT"
          onClick={() => openSys('eattedit', 'EATTEDIT')}
        />
      </>
    ),
    [blockNames, closeAllMenus, onExecuteCommand, onQuickInsertBlock, openSys, runCmd]
  );

  const renderAnnoScaleMenu = useCallback(
    () => (
      <>
        <DropdownSection label="Annotation Scale" />
        {annoScales.map((sc) => (
          <DropdownItem
            key={`${sc.name}-${sc.ratio}`}
            label={sc.name}
            hint={`×${sc.ratio}`}
            checked={(doc.settings.annoScale || '1:1') === sc.name}
            onClick={() => {
              if (onSetAnnoScale) {
                onSetAnnoScale(sc.name, sc.ratio);
                closeAllMenus();
              } else {
                openSys('cannoscale', 'CANNOSCALE');
              }
            }}
          />
        ))}
        <DropdownDivider />
        <DropdownItem
          icon={<CadToolIcon command="CANNOSCALE" size={12} />}
          label="Custom Scale List..."
          hint="CANNOSCALE"
          onClick={() => openSys('cannoscale', 'CANNOSCALE')}
        />
      </>
    ),
    [annoScales, closeAllMenus, doc.settings.annoScale, onSetAnnoScale, openSys]
  );

  const renderVisualStyleMenu = useCallback(
    () => (
      <>
        <DropdownSection label="Viewport Visual Style" />
        {VISUAL_STYLES.map((vs) => (
          <DropdownItem
            key={vs.id}
            label={vs.label}
            checked={(doc.settings.visualStyle || '2d_wireframe') === vs.id}
            onClick={() => {
              if (onSetVisualStyle) {
                onSetVisualStyle(vs.id);
                closeAllMenus();
              } else {
                openSys('visualstyles', 'VISUALSTYLES');
              }
            }}
          />
        ))}
        <DropdownDivider />
        <DropdownItem
          icon={<CadToolIcon command="VISUALSTYLES" size={12} />}
          label="Visual Styles Manager..."
          hint="VS"
          onClick={() => openSys('visualstyles', 'VISUALSTYLES')}
        />
      </>
    ),
    [closeAllMenus, doc.settings.visualStyle, onSetVisualStyle, openSys]
  );

  const panels: RibbonPanelDef[] = useMemo(() => {
    if (activeTab === 'Home' && isWorld3dWorkspace) {
      const civilCfg = doc.settings.civil3dWorld;
      const terrainActive = civilCfg?.showTerrainSurface !== false;
      const corridorActive = civilCfg?.showCorridor3d !== false;
      const TinyIconBtn = ({
        icon,
        title,
        active = false,
        onClick,
      }: {
        icon: React.ReactNode;
        title: string;
        active?: boolean;
        onClick: () => void;
      }) => (
        <button
          type="button"
          title={title}
          onMouseDown={(e) => e.preventDefault()}
          onClick={onClick}
          className={`w-[20px] h-[20px] flex items-center justify-center rounded-xs border transition-colors ${
            active
              ? 'bg-[#38bdf8]/25 border-[#38bdf8] text-white'
              : 'border-transparent hover:bg-[#424b59] hover:border-[#5b6678] text-[#dce3ed]'
          }`}
        >
          {icon}
        </button>
      );
      return [
        {
          id: 'c3d-home-palettes',
          title: 'Palettes',
          expandedWidth: 68,
          collapsedWidth: 56,
          collapsedIcon: <CadToolIcon command="UI_DESIGN_CENTER" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch h-full">
              <LargeBtn
                icon={<CadToolIcon command="UI_DESIGN_CENTER" size={24} />}
                label="Toolspace"
                active={civilToolspaceOpen}
                onClick={() => (onToggleCivilToolspace ? onToggleCivilToolspace() : onTogglePanelTab('civil3d'))}
              />
            </div>
          ),
        },
        {
          id: 'c3d-home-explore',
          title: 'Explore',
          expandedWidth: 74,
          collapsedWidth: 56,
          collapsedIcon: <CadToolIcon command="SAMPLE_WORLD3D" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch h-full">
              <LargeBtn
                icon={<CadToolIcon command="SAMPLE_WORLD3D" size={24} />}
                label="Explorer"
                onClick={() => onTogglePanelTab('explorer')}
              />
            </div>
          ),
        },
        {
          id: 'c3d-home-ground',
          title: 'Create Ground Data',
          expandedWidth: 108,
          collapsedWidth: 58,
          collapsedIcon: <CadToolIcon command="TIN_SURFACE" size={22} />,
          renderContent: () => (
            <div className="flex flex-col justify-between py-0.5 h-full">
              <MiniBtn icon={<CadToolIcon command="COGOIMPORT" size={12} />} label="Points" active={activeCommand === 'COGOIMPORT'} onClick={() => runCmd('COGOIMPORT')} />
              <MiniBtn icon={<CadToolIcon command="TIN_SURFACE" size={12} />} label="Surfaces" active={terrainActive} onClick={() => runCmd('TIN_SURFACE')} />
              <MiniBtn icon={<CadToolIcon command="GEOGRAPHICLOCATION" size={12} />} label="Traverse" onClick={() => runCmd('GEOGRAPHICLOCATION')} />
            </div>
          ),
        },
        {
          id: 'c3d-home-design',
          title: 'Create Design',
          expandedWidth: 360,
          collapsedWidth: 68,
          collapsedIcon: <CadToolIcon command="CIVILALIGNMENT" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-2 h-full py-0.5">
              <div className="flex flex-col justify-between">
                <MiniBtn icon={<CadToolIcon command="PLINE" size={12} />} label="Parcel" onClick={() => runCmd('PLINE')} />
                <MiniBtn icon={<CadToolIcon command="SPLINE" size={12} />} label="Feature Line" onClick={() => runCmd('SPLINE')} />
                <MiniBtn icon={<CadToolIcon command="SAMPLE_WORLD3D" size={12} />} label="Grading" onClick={() => runCmd('SAMPLE_WORLD3D')} />
              </div>
              <div className="flex flex-col justify-between">
                <MiniBtn icon={<CadToolIcon command="CIVILALIGNMENT" size={12} />} label="Alignment" active={activeCommand === 'CIVILALIGNMENT'} onClick={() => runCmd('CIVILALIGNMENT')} />
                <MiniBtn icon={<CadToolIcon command="CIVILPROFILE" size={12} />} label="Profile" active={activeCommand === 'CIVILPROFILE'} onClick={() => runCmd('CIVILPROFILE')} />
                <MiniBtn icon={<CadToolIcon command="CORRIDOR_3D" size={12} />} label="Corridor" active={corridorActive} onClick={() => runCmd('CORRIDOR_3D')} />
              </div>
              <div className="flex flex-col justify-between">
                <MiniBtn icon={<CadToolIcon command="INTERSECT" size={12} />} label="Intersections" onClick={() => runCmd('INTERSECT')} />
                <MiniBtn icon={<CadToolIcon command="BOX" size={12} />} label="Assembly" onClick={() => runCmd('BOX')} />
                <MiniBtn icon={<CadToolIcon command="CYLINDER" size={12} />} label="Pipe Network" onClick={() => runCmd('CYLINDER')} />
              </div>
              <div className="flex flex-col justify-between">
                <MiniBtn icon={<CadToolIcon command="CIRCLE" size={12} />} label="Pond" onClick={() => runCmd('CIRCLE')} />
                <MiniBtn icon={<CadToolIcon command="RECTANG" size={12} />} label="Underground" onClick={() => runCmd('RECTANG')} />
                <MiniBtn icon={<CadToolIcon command="EXTRUDE" size={12} />} label="Channel" onClick={() => runCmd('EXTRUDE')} />
              </div>
            </div>
          ),
        },
        {
          id: 'c3d-home-views',
          title: 'Profile & Section Views',
          expandedWidth: 118,
          collapsedWidth: 60,
          collapsedIcon: <CadToolIcon command="CIVILPROFILE" size={22} />,
          renderContent: () => (
            <div className="flex flex-col justify-between py-0.5 h-full">
              <MiniBtn icon={<CadToolIcon command="CIVILPROFILE" size={12} />} label="Profile View" onClick={() => runCmd('CIVILPROFILE')} />
              <MiniBtn icon={<CadToolIcon command="LINE" size={12} />} label="Sample Lines" onClick={() => runCmd('LINE')} />
              <MiniBtn icon={<CadToolIcon command="SECTIONPLANE" size={12} />} label="Section Views" active={Boolean(doc.settings.sectionPlane3d?.enabled)} onClick={() => runCmd('SECTIONPLANE')} />
            </div>
          ),
        },
        {
          id: 'c3d-home-draw',
          title: 'Draw',
          expandedWidth: 110,
          collapsedWidth: 52,
          collapsedIcon: <CadToolIcon command="LINE" size={22} />,
          renderContent: () => (
            <div className="grid grid-cols-3 gap-0.5 content-center h-full">
              <TinyIconBtn icon={<CadToolIcon command="LINE" size={13} />} title="Line" active={activeCommand === 'LINE'} onClick={() => runCmd('LINE')} />
              <TinyIconBtn icon={<CadToolIcon command="PLINE" size={13} />} title="Polyline" active={activeCommand === 'PLINE'} onClick={() => runCmd('PLINE')} />
              <TinyIconBtn icon={<CadToolIcon command="CIRCLE" size={13} />} title="Circle" active={activeCommand === 'CIRCLE'} onClick={() => runCmd('CIRCLE')} />
              <TinyIconBtn icon={<CadToolIcon command="ARC" size={13} />} title="Arc" active={activeCommand === 'ARC'} onClick={() => runCmd('ARC')} />
              <TinyIconBtn icon={<CadToolIcon command="RECTANG" size={13} />} title="Rectangle" active={activeCommand === 'RECTANG'} onClick={() => runCmd('RECTANG')} />
              <TinyIconBtn icon={<CadToolIcon command="SPLINE" size={13} />} title="Spline" active={activeCommand === 'SPLINE'} onClick={() => runCmd('SPLINE')} />
              <TinyIconBtn icon={<CadToolIcon command="HATCH" size={13} />} title="Hatch" active={activeCommand === 'HATCH'} onClick={() => runCmd('HATCH')} />
              <TinyIconBtn icon={<CadToolIcon command="POINT" size={13} />} title="Point" active={activeCommand === 'POINT'} onClick={() => runCmd('POINT')} />
              <TinyIconBtn icon={<CadToolIcon command="TEXT" size={13} />} title="Text" active={activeCommand === 'TEXT'} onClick={() => runCmd('TEXT')} />
            </div>
          ),
        },
        {
          id: 'c3d-home-modify',
          title: 'Modify',
          expandedWidth: 190,
          collapsedWidth: 54,
          collapsedIcon: <CadToolIcon command="MOVE" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-1 h-full py-0.5">
              <div className="flex flex-col justify-between">
                <MiniBtn icon={<CadToolIcon command="MOVE" size={12} />} label="Move" active={activeCommand === 'MOVE'} onClick={() => runCmd('MOVE')} />
                <MiniBtn icon={<CadToolIcon command="COPY" size={12} />} label="Copy" active={activeCommand === 'COPY'} onClick={() => runCmd('COPY')} />
                <MiniBtn icon={<CadToolIcon command="STRETCH" size={12} />} label="Stretch" active={activeCommand === 'STRETCH'} onClick={() => runCmd('STRETCH')} />
              </div>
              <div className="flex flex-col justify-between">
                <MiniBtn icon={<CadToolIcon command="ROTATE" size={12} />} label="Rotate" active={activeCommand === 'ROTATE'} onClick={() => runCmd('ROTATE')} />
                <MiniBtn icon={<CadToolIcon command="MIRROR" size={12} />} label="Mirror" active={activeCommand === 'MIRROR'} onClick={() => runCmd('MIRROR')} />
                <MiniBtn icon={<CadToolIcon command="SCALE" size={12} />} label="Scale" active={activeCommand === 'SCALE'} onClick={() => runCmd('SCALE')} />
              </div>
              <div className="flex flex-col justify-between">
                <MiniBtn icon={<CadToolIcon command="TRIM" size={12} />} label="Trim" active={activeCommand === 'TRIM'} onClick={() => runCmd('TRIM')} />
                <MiniBtn icon={<CadToolIcon command="FILLET" size={12} />} label="Fillet" active={activeCommand === 'FILLET'} onClick={() => runCmd('FILLET')} />
                <MiniBtn icon={<CadToolIcon command="ARRAY" size={12} />} label="Array" active={activeCommand === 'ARRAY'} onClick={() => runCmd('ARRAY')} />
              </div>
            </div>
          ),
        },
        {
          id: 'c3d-home-layers',
          title: 'Layers',
          expandedWidth: 162,
          collapsedWidth: 56,
          collapsedIcon: <CadToolIcon command="LAYER" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-1 h-full">
              <LargeBtn
                icon={<CadToolIcon command="LAYER" size={22} />}
                label="Layers"
                active={showRightPanels && activeRightTab === 'layers'}
                onClick={() => onTogglePanelTab('layers')}
              />
              <div className="flex flex-col justify-between py-0.5 min-w-0">
                <select
                  value={doc.activeLayerId}
                  onChange={(e) => onSetActiveLayer(e.target.value)}
                  className="h-[19px] max-w-[92px] px-1 rounded-xs bg-[#222731] border border-[#4a5364] text-[10px] text-white"
                >
                  {doc.layers.map((l) => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
                <MiniBtn icon={<CadToolIcon command="LAYMCUR" size={12} />} label="Make Cur" onClick={() => runCmd('LAYMCUR')} />
                <MiniBtn icon={<CadToolIcon command="MATCHPROP" size={12} />} label="Match" onClick={() => runCmd('MATCHPROP')} />
              </div>
            </div>
          ),
        },
        {
          id: 'c3d-home-clipboard',
          title: 'Clipboard',
          expandedWidth: 82,
          collapsedWidth: 52,
          collapsedIcon: <CadToolIcon command="PASTECLIP" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<CadToolIcon command="PASTECLIP" size={22} />} label="Paste" onClick={() => onEditAction('paste_clip')} />
              <div className="flex flex-col justify-between py-0.5">
                <TinyIconBtn icon={<CadToolIcon command="CUTCLIP" size={12} />} title="Cut" onClick={() => onEditAction('cut_clip')} />
                <TinyIconBtn icon={<CadToolIcon command="COPYCLIP" size={12} />} title="Copy" onClick={() => onEditAction('copy_clip')} />
                <TinyIconBtn icon={<CadToolIcon command="MATCHPROP" size={12} />} title="Match Properties" onClick={() => runCmd('MATCHPROP')} />
              </div>
            </div>
          ),
        },
      ];
    }

    if (activeTab === 'Home') {
      return [
        {
          id: 'home-draw',
          title: 'Draw',
          expandedWidth: 282,
          collapsedWidth: 54,
          collapsedIcon: <CadToolIcon command="LINE" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <SplitLargeBtn
                icon={<CadToolIcon command="LINE" size={22} />}
                label="Line"
                active={activeCommand === 'LINE'}
                menuOpen={openMenu?.id === 'home-line'}
                onClick={() => runCmd('LINE')}
                onToggleMenu={(el) =>
                  toggleMenu('home-line', el, () => (
                    <>
                      <DropdownSection label="Lines & Curves" />
                      <DropdownItem icon={<CadToolIcon command="LINE" size={12} />} label="Line" hint="L" active={activeCommand === 'LINE'} onClick={() => runCmd('LINE')} />
                      <DropdownItem icon={<CadToolIcon command="PLINE" size={12} />} label="Polyline" hint="PL" active={activeCommand === 'PLINE'} onClick={() => runCmd('PLINE')} />
                      <DropdownItem icon={<CadToolIcon command="MLINE" size={12} />} label="Multiline (Wall)" hint="ML" active={activeCommand === 'MLINE'} onClick={() => runCmd('MLINE')} />
                      <DropdownItem icon={<CadToolIcon command="SPLINE" size={12} />} label="Smooth Spline" hint="SPL" active={activeCommand === 'SPLINE'} onClick={() => runCmd('SPLINE')} />
                      <DropdownDivider />
                      <DropdownItem icon={<CadToolIcon command="XLINE" size={12} />} label="Construction Line" hint="XL" active={activeCommand === 'XLINE'} onClick={() => runCmd('XLINE')} />
                      <DropdownItem icon={<CadToolIcon command="RAY" size={12} />} label="Ray" hint="RAY" active={activeCommand === 'RAY'} onClick={() => runCmd('RAY')} />
                      <DropdownItem icon={<CadToolIcon command="POINT" size={12} />} label="Point / Node" hint="PO" active={activeCommand === 'POINT'} onClick={() => runCmd('POINT')} />
                    </>
                  ))
                }
              />
              <LargeBtn
                icon={<CadToolIcon command="PLINE" size={22} />}
                label="Polyline"
                active={activeCommand === 'PLINE'}
                onClick={() => runCmd('PLINE')}
              />
              <SplitLargeBtn
                icon={<CadToolIcon command="CIRCLE" size={22} />}
                label="Circle"
                active={activeCommand === 'CIRCLE'}
                menuOpen={openMenu?.id === 'home-circle'}
                onClick={() => runCmd('CIRCLE', { textParam: 'R' })}
                onToggleMenu={(el) =>
                  toggleMenu('home-circle', el, () => (
                    <>
                      <DropdownSection label="Circle Creation" />
                      <DropdownItem icon={<CadToolIcon command="CIRCLE" size={12} />} label="Center, Radius" hint="R" onClick={() => runCmd('CIRCLE', { textParam: 'R' })} />
                      <DropdownItem icon={<CadToolIcon command="CIRCLE" size={12} />} label="Center, Diameter" hint="D" onClick={() => runCmd('CIRCLE', { textParam: 'D' })} />
                      <DropdownItem icon={<CadToolIcon command="CIRCLE" size={12} />} label="2-Point Circle" hint="2P" onClick={() => runCmd('CIRCLE', { textParam: '2P' })} />
                      <DropdownItem icon={<CadToolIcon command="CIRCLE" size={12} />} label="3-Point Circle" hint="3P" onClick={() => runCmd('CIRCLE', { textParam: '3P' })} />
                    </>
                  ))
                }
              />
              <SplitLargeBtn
                icon={<CadToolIcon command="ARC" size={22} />}
                label="Arc"
                active={activeCommand === 'ARC'}
                menuOpen={openMenu?.id === 'home-arc'}
                onClick={() => runCmd('ARC', { textParam: 'CSE' })}
                onToggleMenu={(el) =>
                  toggleMenu('home-arc', el, () => (
                    <>
                      <DropdownSection label="Arc Creation" />
                      <DropdownItem icon={<CadToolIcon command="ARC" size={12} />} label="Center, Start, End" hint="CSE" onClick={() => runCmd('ARC', { textParam: 'CSE' })} />
                      <DropdownItem icon={<CadToolIcon command="ARC" size={12} />} label="3-Point Arc" hint="3P" onClick={() => runCmd('ARC', { textParam: '3P' })} />
                    </>
                  ))
                }
              />
              <div className="grid grid-cols-2 grid-rows-3 gap-x-0.5 gap-y-0.5 pl-0.5 justify-center">
                <SplitMiniBtn
                  icon={<CadToolIcon command="RECTANG" size={12} />}
                  label="Rect"
                  active={activeCommand === 'RECTANG' || activeCommand === 'POLYGON'}
                  menuOpen={openMenu?.id === 'home-rect'}
                  onClick={() => runCmd('RECTANG')}
                  onToggleMenu={(el) =>
                    toggleMenu('home-rect', el, () => (
                      <>
                        <DropdownItem icon={<CadToolIcon command="RECTANG" size={12} />} label="Rectangle" hint="REC" onClick={() => runCmd('RECTANG')} />
                        <DropdownItem icon={<CadToolIcon command="POLYGON" size={12} />} label="Polygon (Inscribed)" hint="POL · I" onClick={() => runCmd('POLYGON', { textParam: 'I' })} />
                        <DropdownItem icon={<CadToolIcon command="POLYGON" size={12} />} label="Polygon (Circumscribed)" hint="POL · C" onClick={() => runCmd('POLYGON', { textParam: 'C' })} />
                        <DropdownItem icon={<CadToolIcon command="REVCLOUD" size={12} />} label="Revision Cloud" hint="REVC" onClick={() => runCmd('REVCLOUD')} />
                      </>
                    ))
                  }
                />
                <MiniBtn
                  icon={<CadToolIcon command="ELLIPSE" size={12} />}
                  label="Ellipse"
                  active={activeCommand === 'ELLIPSE'}
                  onClick={() => runCmd('ELLIPSE')}
                />
                <MiniBtn
                  icon={<CadToolIcon command="POLYGON" size={12} />}
                  label="Polygon"
                  active={activeCommand === 'POLYGON'}
                  onClick={() => runCmd('POLYGON')}
                />
                <MiniBtn
                  icon={<CadToolIcon command="SPLINE" size={12} />}
                  label="Spline"
                  active={activeCommand === 'SPLINE'}
                  onClick={() => runCmd('SPLINE')}
                />
                <SplitMiniBtn
                  icon={<CadToolIcon command="HATCH" size={12} />}
                  label="Hatch"
                  active={activeCommand === 'HATCH' || activeCommand === 'BHATCH' || activeCommand === 'GRADIENT' || activeCommand === 'BOUNDARY' || activeCommand === 'WIPEOUT'}
                  menuOpen={openMenu?.id === 'home-hatch'}
                  onClick={() => runCmd('HATCH')}
                  onToggleMenu={(el) =>
                    toggleMenu('home-hatch', el, () => (
                      <>
                        <DropdownItem icon={<CadToolIcon command="HATCH" size={12} />} label="Hatch Fill" hint="H" onClick={() => runCmd('HATCH')} />
                        <DropdownItem icon={<CadToolIcon command="GRADIENT" size={12} />} label="Gradient Fill" hint="GD" onClick={() => runCmd('GRADIENT')} />
                        <DropdownItem icon={<CadToolIcon command="BHATCH" size={12} />} label="Hatch & Gradient..." hint="BH" onClick={() => openSys('bhatch', 'BHATCH')} />
                        <DropdownItem icon={<CadToolIcon command="HATCHEDIT" size={12} />} label="Edit Hatch..." hint="HE" onClick={() => openSys('hatchedit', 'HATCHEDIT')} />
                        <DropdownDivider />
                        <DropdownItem icon={<CadToolIcon command="BOUNDARY" size={12} />} label="Boundary Polyline" hint="BO" onClick={() => runCmd('BOUNDARY')} />
                        <DropdownItem icon={<CadToolIcon command="WIPEOUT" size={12} />} label="Wipeout Mask" hint="WI" onClick={() => runCmd('WIPEOUT')} />
                      </>
                    ))
                  }
                />
                <MiniBtn
                  icon={<CadToolIcon command="MLINE" size={12} />}
                  label="MLine"
                  active={activeCommand === 'MLINE'}
                  onClick={() => runCmd('MLINE')}
                />
              </div>
            </div>
          ),
        },
        {
          id: 'home-modify',
          title: 'Modify',
          expandedWidth: 244,
          collapsedWidth: 58,
          collapsedIcon: <CadToolIcon command="MOVE" size={22} />,
          renderContent: () => (
            <div className="grid grid-cols-4 grid-rows-3 gap-x-0.5 gap-y-0.5 h-full items-center">
              <MiniBtn icon={<CadToolIcon command="MOVE" size={12} />} label="Move" active={activeCommand === 'MOVE'} onClick={() => runCmd('MOVE')} />
              <MiniBtn icon={<CadToolIcon command="ROTATE" size={12} />} label="Rotate" active={activeCommand === 'ROTATE'} onClick={() => runCmd('ROTATE')} />
              <SplitMiniBtn
                icon={<CadToolIcon command="TRIM" size={12} />}
                label="Trim"
                active={activeCommand === 'TRIM' || activeCommand === 'BREAK'}
                menuOpen={openMenu?.id === 'home-trim'}
                onClick={() => runCmd('TRIM')}
                onToggleMenu={(el) =>
                  toggleMenu('home-trim', el, () => (
                    <>
                      <DropdownItem icon={<CadToolIcon command="TRIM" size={12} />} label="Trim" hint="TR" onClick={() => runCmd('TRIM')} />
                      <DropdownItem icon={<CadToolIcon command="EXTEND" size={12} />} label="Extend" hint="EX" onClick={() => runCmd('EXTEND')} />
                      <DropdownDivider />
                      <DropdownItem icon={<CadToolIcon command="BREAK" size={12} />} label="Break" hint="BR" onClick={() => runCmd('BREAK')} />
                      <DropdownItem icon={<CadToolIcon command="JOIN" size={12} />} label="Join" hint="J" onClick={() => runCmd('JOIN')} />
                      <DropdownItem icon={<CadToolIcon command="LENGTHEN" size={12} />} label="Lengthen" hint="LEN" onClick={() => runCmd('LENGTHEN')} />
                    </>
                  ))
                }
              />
              <MiniBtn icon={<CadToolIcon command="ERASE" size={12} />} label="Erase" active={activeCommand === 'ERASE'} onClick={() => runCmd('ERASE')} />

              <MiniBtn icon={<CadToolIcon command="COPY" size={12} />} label="Copy" active={activeCommand === 'COPY'} onClick={() => runCmd('COPY')} />
              <MiniBtn icon={<CadToolIcon command="MIRROR" size={12} />} label="Mirror" active={activeCommand === 'MIRROR'} onClick={() => runCmd('MIRROR')} />
              <MiniBtn icon={<CadToolIcon command="EXTEND" size={12} />} label="Extend" active={activeCommand === 'EXTEND'} onClick={() => runCmd('EXTEND')} />
              <MiniBtn icon={<CadToolIcon command="EXPLODE" size={12} />} label="Explode" active={activeCommand === 'EXPLODE'} onClick={() => runCmd('EXPLODE')} />

              <MiniBtn icon={<CadToolIcon command="STRETCH" size={12} />} label="Stretch" active={activeCommand === 'STRETCH'} onClick={() => runCmd('STRETCH')} />
              <MiniBtn icon={<CadToolIcon command="SCALE" size={12} />} label="Scale" active={activeCommand === 'SCALE'} onClick={() => runCmd('SCALE')} />
              <SplitMiniBtn
                icon={<CadToolIcon command="FILLET" size={12} />}
                label="Fillet"
                active={activeCommand === 'FILLET' || activeCommand === 'CHAMFER'}
                menuOpen={openMenu?.id === 'home-fillet'}
                onClick={() => runCmd('FILLET')}
                onToggleMenu={(el) =>
                  toggleMenu('home-fillet', el, () => (
                    <>
                      <DropdownItem icon={<CadToolIcon command="FILLET" size={12} />} label="Fillet (Rounded Corner)" hint="F" onClick={() => runCmd('FILLET')} />
                      <DropdownItem icon={<CadToolIcon command="CHAMFER" size={12} />} label="Chamfer (Bevel Corner)" hint="CHA" onClick={() => runCmd('CHAMFER')} />
                    </>
                  ))
                }
              />
              <SplitMiniBtn
                icon={<CadToolIcon command="OFFSET" size={12} />}
                label="Offset"
                active={activeCommand === 'OFFSET' || activeCommand === 'ARRAY' || activeCommand === 'ALIGN'}
                menuOpen={openMenu?.id === 'home-offset'}
                onClick={() => runCmd('OFFSET')}
                onToggleMenu={(el) =>
                  toggleMenu('home-offset', el, () => (
                    <>
                      <DropdownItem icon={<CadToolIcon command="OFFSET" size={12} />} label="Offset" hint="O" onClick={() => runCmd('OFFSET')} />
                      <DropdownItem icon={<CadToolIcon command="ARRAY" size={12} />} label="Rectangular Array" hint="AR" onClick={() => runCmd('ARRAY')} />
                      <DropdownDivider />
                      <DropdownItem icon={<CadToolIcon command="ALIGN" size={12} />} label="Align (No Scale)" hint="AL" onClick={() => runCmd('ALIGN', { textParam: 'NOSCALE' })} />
                      <DropdownItem icon={<CadToolIcon command="ALIGN" size={12} />} label="Align & Scale" hint="AL · S" onClick={() => runCmd('ALIGN', { textParam: 'SCALE' })} />
                      <DropdownItem icon={<CadToolIcon command="OVERKILL" size={12} />} label="Delete Duplicates" hint="OV" onClick={() => runCmd('OVERKILL')} />
                    </>
                  ))
                }
              />
            </div>
          ),
        },
        {
          id: 'home-layers',
          title: 'Layers',
          expandedWidth: 210,
          collapsedWidth: 58,
          collapsedIcon: <CadToolIcon command="LAYER" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-1 h-full">
              <LargeBtn
                icon={<CadToolIcon command="LAYER" size={22} />}
                label="Layer Props"
                active={showRightPanels && activeRightTab === 'layers'}
                onClick={() => onTogglePanelTab('layers')}
              />
              <div className="flex flex-col justify-center gap-1 w-[134px]">
                <button
                  type="button"
                  data-keep-popover="true"
                  aria-label="Current Active Layer"
                  aria-expanded={openMenu?.id === 'home-layer-picker'}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    const el = e.currentTarget;
                    toggleMenu(
                      'home-layer-picker',
                      el,
                      (close) => (
                        <>
                          <DropdownSection label={`Layers (${doc.layers.length})`} />
                          {doc.layers.map((layer) => {
                            const isCurrent = layer.id === doc.activeLayerId;
                            return (
                              <div
                                key={layer.id}
                                className={`flex items-center gap-1 px-2 py-1 text-[11px] transition-colors ${
                                  isCurrent ? 'bg-[#38bdf8]/18 text-white font-medium' : 'text-[#dce3ed] hover:bg-[#2a3342]'
                                }`}
                              >
                                <button
                                  type="button"
                                  title={layer.visible ? 'Turn layer off' : 'Turn layer on'}
                                  onClick={(ev) => {
                                    ev.stopPropagation();
                                    if (onToggleLayerPropById) onToggleLayerPropById(layer.id, 'visible');
                                    else if (isCurrent) onToggleActiveLayerProp('visible');
                                  }}
                                  className={`p-0.5 rounded-xs hover:bg-white/10 ${
                                    layer.visible ? 'text-[#fde68a]' : 'text-[#475569]'
                                  }`}
                                >
                                  {layer.visible ? <Eye size={11} /> : <EyeOff size={11} />}
                                </button>
                                <button
                                  type="button"
                                  title={layer.frozen ? 'Thaw layer' : 'Freeze layer'}
                                  onClick={(ev) => {
                                    ev.stopPropagation();
                                    if (onToggleLayerPropById) onToggleLayerPropById(layer.id, 'frozen');
                                    else if (isCurrent) onToggleActiveLayerProp('frozen');
                                  }}
                                  className={`p-0.5 rounded-xs hover:bg-white/10 ${
                                    layer.frozen ? 'text-[#38bdf8]' : 'text-[#64748b]'
                                  }`}
                                >
                                  <Snowflake size={11} />
                                </button>
                                <button
                                  type="button"
                                  title={layer.locked ? 'Unlock layer' : 'Lock layer'}
                                  onClick={(ev) => {
                                    ev.stopPropagation();
                                    if (onToggleLayerPropById) onToggleLayerPropById(layer.id, 'locked');
                                    else if (isCurrent) onToggleActiveLayerProp('locked');
                                  }}
                                  className={`p-0.5 rounded-xs hover:bg-white/10 ${
                                    layer.locked ? 'text-[#f59e0b]' : 'text-[#64748b]'
                                  }`}
                                >
                                  {layer.locked ? <Lock size={11} /> : <Unlock size={11} />}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSetActiveLayer(layer.id);
                                    close();
                                  }}
                                  className="flex-1 min-w-0 flex items-center gap-1.5 text-left pl-0.5"
                                >
                                  <span
                                    className="w-2.5 h-2.5 rounded-[2px] border border-white/25 shrink-0"
                                    style={{ backgroundColor: layer.color || '#ffffff' }}
                                  />
                                  <span className="truncate">{layer.name}</span>
                                </button>
                              </div>
                            );
                          })}
                          <DropdownDivider />
                          <DropdownItem
                            icon={<CadToolIcon command="LAYER" size={12} />}
                            label="Layer Properties Manager"
                            hint="LA"
                            onClick={() => {
                              onTogglePanelTab('layers');
                              close();
                            }}
                          />
                          <DropdownItem
                            icon={<CadToolIcon command="LAYERSTATE" size={12} />}
                            label="Layer States Manager..."
                            hint="LAS"
                            onClick={() => openSys('layerstate', 'LAYERSTATE')}
                          />
                        </>
                      ),
                      232
                    );
                  }}
                  title="Select Current Layer (with inline On / Freeze / Lock toggles)"
                  className="flex items-center justify-between gap-1.5 bg-[#242932] hover:bg-[#2c3340] border border-[#4a5364] rounded-xs px-1.5 py-0.5 text-[11px] text-white"
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-xs border border-white/25 shrink-0"
                      style={{ backgroundColor: activeLayer?.color || '#ffffff' }}
                    />
                    <span className="truncate">{activeLayer?.name || '0'}</span>
                  </span>
                  <ChevronDown size={11} className="text-[#94a3b8] shrink-0" />
                </button>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    data-keep-popover="true"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onToggleActiveLayerProp('visible')}
                    title={activeLayer?.visible ? 'Turn Current Layer OFF' : 'Turn Current Layer ON'}
                    className={`flex-1 flex items-center justify-center gap-0.5 py-0.5 rounded-xs border text-[10px] ${
                      activeLayer?.visible
                        ? 'bg-[#2a313c] border-[#454f60] text-[#fde68a]'
                        : 'bg-[#20242c] border-[#363e4c] text-[#64748b]'
                    }`}
                  >
                    {activeLayer?.visible ? <Eye size={10} /> : <EyeOff size={10} />}
                    <span>On</span>
                  </button>
                  <button
                    type="button"
                    data-keep-popover="true"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onToggleActiveLayerProp('frozen')}
                    title={activeLayer?.frozen ? 'Thaw Current Layer' : 'Freeze Current Layer'}
                    className={`flex-1 flex items-center justify-center gap-0.5 py-0.5 rounded-xs border text-[10px] ${
                      activeLayer?.frozen
                        ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#7dd3fc]'
                        : 'bg-[#2a313c] border-[#454f60] text-[#cbd5e1]'
                    }`}
                  >
                    <Snowflake size={10} />
                    <span>Frz</span>
                  </button>
                  <button
                    type="button"
                    data-keep-popover="true"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onToggleActiveLayerProp('locked')}
                    title={activeLayer?.locked ? 'Unlock Current Layer' : 'Lock Current Layer'}
                    className={`flex-1 flex items-center justify-center gap-0.5 py-0.5 rounded-xs border text-[10px] ${
                      activeLayer?.locked
                        ? 'bg-[#f59e0b]/20 border-[#f59e0b] text-[#fde68a]'
                        : 'bg-[#2a313c] border-[#454f60] text-[#cbd5e1]'
                    }`}
                  >
                    {activeLayer?.locked ? <Lock size={10} /> : <Unlock size={10} />}
                    <span>Lock</span>
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => openSys('layerstate', 'LAYERSTATE')}
                    title="Layer State Manager (LAYERSTATE)"
                    className="px-1.5 py-0.5 rounded-xs border bg-[#2a313c] hover:bg-[#38bdf8] hover:text-[#0f172a] border-[#454f60] text-[#cbd5e1] text-[10px]"
                  >
                    States
                  </button>
                </div>
              </div>
            </div>
          ),
        },
        {
          id: 'home-annotation',
          title: 'Annotation',
          expandedWidth: 184,
          collapsedWidth: 66,
          collapsedIcon: <CadToolIcon command="DIMLINEAR" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <SplitLargeBtn
                icon={<CadToolIcon command="TEXT" size={22} />}
                label="Text"
                active={activeCommand === 'TEXT' || activeCommand === 'MTEXT' || activeCommand === 'TEXTEDIT'}
                menuOpen={openMenu?.id === 'home-text'}
                onClick={() => runCmd('MTEXT')}
                onToggleMenu={(el) =>
                  toggleMenu('home-text', el, () => (
                    <>
                      <DropdownSection label="Text Tools" />
                      <DropdownItem icon={<CadToolIcon command="MTEXT" size={12} />} label="Multiline Text" hint="MT" onClick={() => runCmd('MTEXT')} />
                      <DropdownItem icon={<CadToolIcon command="TEXT" size={12} />} label="Single-Line Text" hint="DT" onClick={() => runCmd('TEXT')} />
                      <DropdownItem icon={<CadToolIcon command="TEXTEDIT" size={12} />} label="Spot Edit Text" hint="ED" onClick={() => runCmd('TEXTEDIT')} />
                      <DropdownItem icon={<CadToolIcon command="ATTDEF" size={12} />} label="Attribute Definition" hint="ATT" onClick={() => runCmd('ATTDEF')} />
                      <DropdownDivider />
                      <DropdownItem icon={<CadToolIcon command="FIND" size={12} />} label="Find & Replace" hint="Ctrl+F" onClick={() => { onOpenFind(); closeAllMenus(); }} />
                      <DropdownItem icon={<CadToolIcon command="STYLE" size={12} />} label="Text Style Manager..." hint="ST" onClick={() => openSys('style', 'STYLE')} />
                    </>
                  ))
                }
              />
              <SplitLargeBtn
                icon={<CadToolIcon command="DIMLINEAR" size={22} />}
                label="Dimension"
                active={activeCommand?.startsWith('DIM') ?? false}
                menuOpen={openMenu?.id === 'home-dim'}
                onClick={() => runCmd('DIMLINEAR')}
                onToggleMenu={(el) =>
                  toggleMenu('home-dim', el, () => (
                    <>
                      <DropdownSection label="Dimension Tools" />
                      <DropdownItem icon={<CadToolIcon command="DIMLINEAR" size={12} />} label="Linear" hint="DLI" onClick={() => runCmd('DIMLINEAR')} />
                      <DropdownItem icon={<CadToolIcon command="DIMALIGNED" size={12} />} label="Aligned" hint="DAL" onClick={() => runCmd('DIMALIGNED')} />
                      <DropdownItem icon={<CadToolIcon command="DIMANGULAR" size={12} />} label="Angular" hint="DAN" onClick={() => runCmd('DIMANGULAR')} />
                      <DropdownItem icon={<CadToolIcon command="DIMARC" size={12} />} label="Arc Length" hint="DAR" onClick={() => runCmd('DIMARC')} />
                      <DropdownItem icon={<CadToolIcon command="DIMRADIUS" size={12} />} label="Radius" hint="DRA" onClick={() => runCmd('DIMRADIUS')} />
                      <DropdownItem icon={<CadToolIcon command="DIMDIAMETER" size={12} />} label="Diameter" hint="DDI" onClick={() => runCmd('DIMDIAMETER')} />
                      <DropdownItem icon={<CadToolIcon command="DIMORDINATE" size={12} />} label="Ordinate" hint="DOR" onClick={() => runCmd('DIMORDINATE')} />
                      <DropdownDivider />
                      <DropdownItem icon={<CadToolIcon command="DIMCONTINUE" size={12} />} label="Continue" hint="DCO" onClick={() => runCmd('DIMCONTINUE')} />
                      <DropdownItem icon={<CadToolIcon command="DIMBASELINE" size={12} />} label="Baseline" hint="DBA" onClick={() => runCmd('DIMBASELINE')} />
                      <DropdownDivider />
                      <DropdownItem icon={<CadToolIcon command="DIMSTYLE" size={12} />} label="Dimension Style Manager..." hint="D" onClick={() => { onOpenModal('dimstyle'); closeAllMenus(); }} />
                    </>
                  ))
                }
              />
              <div className="flex flex-col justify-between py-0.5 pl-0.5">
                <SplitMiniBtn
                  icon={<CadToolIcon command="MLEADER" size={12} />}
                  label="MLeader"
                  active={activeCommand === 'MLEADER' || activeCommand === 'ADD_LEADER' || activeCommand === 'REMOVE_LEADER'}
                  menuOpen={openMenu?.id === 'home-leader'}
                  onClick={() => runCmd('MLEADER')}
                  onToggleMenu={(el) =>
                    toggleMenu('home-leader', el, () => (
                      <>
                        <DropdownSection label="Leaders & Callouts" />
                        <DropdownItem icon={<CadToolIcon command="MLEADER" size={12} />} label="Multileader" hint="MLD" onClick={() => runCmd('MLEADER')} />
                        <DropdownItem icon={<CadToolIcon command="LEADER" size={12} />} label="Single Leader" hint="LE" onClick={() => runCmd('LEADER')} />
                        <DropdownDivider />
                        <DropdownItem icon={<CadToolIcon command="ADD_LEADER" size={12} />} label="Add Leader Branch" hint="MLDA" onClick={() => runCmd('ADD_LEADER')} />
                        <DropdownItem icon={<CadToolIcon command="REMOVE_LEADER" size={12} />} label="Remove Leader Branch" hint="MLDR" onClick={() => runCmd('REMOVE_LEADER')} />
                        <DropdownItem icon={<CadToolIcon command="MLEADER_ALIGN" size={12} />} label="Align Leaders" hint="MLA" onClick={() => runCmd('MLEADER_ALIGN')} />
                        <DropdownItem icon={<CadToolIcon command="MLEADER_COLLECT" size={12} />} label="Collect Leaders" hint="MLC" onClick={() => runCmd('MLEADER_COLLECT')} />
                        <DropdownDivider />
                        <DropdownItem icon={<CadToolIcon command="MLEADERSTYLE" size={12} />} label="Multileader Styles..." hint="MLS" onClick={() => openSys('mleaderstyle', 'MLEADERSTYLE')} />
                      </>
                    ))
                  }
                />
                <MiniBtn
                  icon={<CadToolIcon command="LEADER" size={12} />}
                  label="Leader"
                  active={activeCommand === 'LEADER'}
                  onClick={() => runCmd('LEADER')}
                />
                <SplitMiniBtn
                  icon={<CadToolIcon command="TABLE" size={12} />}
                  label="Table"
                  active={activeCommand === 'TABLE'}
                  menuOpen={openMenu?.id === 'home-table'}
                  onClick={() => runCmd('TABLE')}
                  onToggleMenu={(el) =>
                    toggleMenu('home-table', el, () => (
                      <>
                        <DropdownItem icon={<CadToolIcon command="TABLE" size={12} />} label="Insert Table" hint="TB" onClick={() => runCmd('TABLE')} />
                        <DropdownItem icon={<CadToolIcon command="TABLEEDIT" size={12} />} label="Edit Selected Table..." hint="TEDIT" onClick={() => openSys('tableedit', 'TABLEEDIT')} />
                      </>
                    ))
                  }
                />
              </div>
            </div>
          ),
        },
        {
          id: 'home-block',
          title: 'Block',
          expandedWidth: 126,
          collapsedWidth: 54,
          collapsedIcon: <CadToolIcon command="INSERT" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <SplitLargeBtn
                icon={<CadToolIcon command="INSERT" size={22} />}
                label="Insert"
                active={activeCommand === 'INSERT'}
                menuOpen={openMenu?.id === 'home-insert-blk'}
                onClick={() => runCmd('INSERT')}
                onToggleMenu={(el) => toggleMenu('home-insert-blk', el, renderInsertBlockMenu, 210)}
              />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn
                  icon={<CadToolIcon command="BLOCK" size={12} />}
                  label="Create"
                  active={activeCommand === 'BLOCK'}
                  onClick={() => runCmd('BLOCK')}
                />
                <MiniBtn
                  icon={<CadToolIcon command="BEDIT" size={12} />}
                  label="Palette"
                  active={showRightPanels && activeRightTab === 'blocks'}
                  onClick={() => onTogglePanelTab('blocks')}
                />
                <MiniBtn
                  icon={<CadToolIcon command="TEXTEDIT" size={12} />}
                  label="Edit Txt"
                  active={activeCommand === 'TEXTEDIT'}
                  onClick={() => runCmd('TEXTEDIT')}
                />
              </div>
            </div>
          ),
        },
        {
          id: 'home-properties',
          title: 'Properties',
          expandedWidth: 184,
          collapsedWidth: 64,
          collapsedIcon: <CadToolIcon command="PROPERTIES" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-1 h-full">
              <LargeBtn
                icon={<CadToolIcon command="MATCHPROP" size={22} />}
                label="Match Prop"
                active={activeCommand === 'MATCHPROP'}
                onClick={() => runCmd('MATCHPROP')}
              />
              <div className="flex flex-col justify-between py-0.5 w-[114px]">
                <button
                  type="button"
                  data-keep-popover="true"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) =>
                    toggleMenu(
                      'home-color-ltype',
                      e.currentTarget,
                      (close) => (
                        <>
                          <DropdownSection label="Current Layer Color" />
                          <div className="grid grid-cols-9 gap-1 px-2.5 py-1">
                            {QUICK_COLORS.map((c) => (
                              <button
                                key={c.hex}
                                type="button"
                                title={c.name}
                                onClick={() => {
                                  onUpdateActiveLayer?.({ color: c.hex });
                                  close();
                                }}
                                style={{ backgroundColor: c.hex }}
                                className={`w-4 h-4 rounded-[2px] border ${
                                  activeLayer?.color?.toLowerCase() === c.hex.toLowerCase()
                                    ? 'border-white scale-110 ring-1 ring-[#38bdf8]'
                                    : 'border-white/25 hover:scale-110'
                                } transition-transform`}
                              />
                            ))}
                          </div>
                          <DropdownDivider />
                          <DropdownSection label="Current Layer Linetype" />
                          {STANDARD_LINETYPES.map((lt) => (
                            <DropdownItem
                              key={lt}
                              label={lt}
                              checked={(activeLayer?.linetype || 'Continuous') === lt}
                              onClick={() => {
                                if (onUpdateActiveLayer) {
                                  onUpdateActiveLayer({ linetype: lt });
                                  close();
                                } else {
                                  openSys('ltype', 'LTYPE');
                                }
                              }}
                            />
                          ))}
                          <DropdownDivider />
                          <DropdownItem
                            icon={<CadToolIcon command="LTYPE" size={12} />}
                            label="Linetype Manager..."
                            hint="LT"
                            onClick={() => openSys('ltype', 'LTYPE')}
                          />
                        </>
                      ),
                      208
                    )
                  }
                  title="Active Layer Color & Linetype"
                  className="flex items-center justify-between gap-1 px-1.5 py-0.5 rounded-xs bg-[#242932] hover:bg-[#2f3644] border border-[#444d5d] text-[10px] text-[#e2e8f0]"
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-xs border border-white/25 shrink-0"
                      style={{ backgroundColor: activeLayer?.color || '#ffffff' }}
                    />
                    <span className="truncate">
                      {activeLayer?.linetype || 'Continuous'}
                    </span>
                  </span>
                  <ChevronDown size={10} className="text-[#94a3b8] shrink-0" />
                </button>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    data-keep-popover="true"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={(e) =>
                      toggleMenu(
                        'home-lweight',
                        e.currentTarget,
                        (close) => (
                          <>
                            <DropdownSection label="Layer Lineweight" />
                            {STANDARD_LINEWEIGHTS.map((lw) => (
                              <DropdownItem
                                key={lw}
                                label={`${lw.toFixed(2)} mm`}
                                checked={Math.abs((activeLayer?.lineweight ?? 0.25) - lw) < 0.005}
                                onClick={() => {
                                  if (onUpdateActiveLayer) {
                                    onUpdateActiveLayer({ lineweight: lw });
                                    close();
                                  } else {
                                    openSys('lweight', 'LWEIGHT');
                                  }
                                }}
                              />
                            ))}
                            <DropdownDivider />
                            <DropdownItem
                              icon={<CadToolIcon command="LWEIGHT" size={12} />}
                              label="Lineweight Settings..."
                              hint="LW"
                              onClick={() => openSys('lweight', 'LWEIGHT')}
                            />
                          </>
                        ),
                        178
                      )
                    }
                    title="Active Layer Lineweight"
                    className="flex-1 flex items-center justify-between gap-0.5 px-1 h-[18px] rounded-xs border border-transparent hover:bg-[#424b59] hover:border-[#5b6678] text-[10px] text-[#dce3ed]"
                  >
                    <span className="truncate font-mono-cad">
                      {(activeLayer?.lineweight ?? 0.25).toFixed(2)}mm
                    </span>
                    <ChevronDown size={9} className="text-[#94a3b8] shrink-0" />
                  </button>
                  <MiniBtn
                    icon={<CadToolIcon command="PROPERTIES" size={12} />}
                    label="Props"
                    active={showRightPanels && activeRightTab === 'properties'}
                    onClick={() => onTogglePanelTab('properties')}
                  />
                </div>
                <button
                  type="button"
                  data-keep-popover="true"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => toggleMenu('home-anno', e.currentTarget, renderAnnoScaleMenu, 172)}
                  title="Active Annotation Scale"
                  className="flex items-center justify-between gap-1 px-1 h-[18px] rounded-xs border border-transparent hover:bg-[#424b59] hover:border-[#5b6678] text-[10px] text-[#dce3ed]"
                >
                  <span className="flex items-center gap-1 truncate">
                    <CadToolIcon command="CANNOSCALE" size={11} />
                    <span className="truncate">Anno {doc.settings.annoScale || '1:1'}</span>
                  </span>
                  <ChevronDown size={9} className="text-[#94a3b8] shrink-0" />
                </button>
              </div>
            </div>
          ),
        },
        {
          id: 'home-groups',
          title: 'Groups',
          expandedWidth: 138,
          collapsedWidth: 56,
          collapsedIcon: <CadToolIcon command="GROUP" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn
                icon={<CadToolIcon command="GROUP" size={22} />}
                label="Group"
                onClick={() => openSys('group', 'GROUP')}
              />
              <div className="flex flex-col justify-between py-0.5">
                <SplitMiniBtn
                  icon={<CadToolIcon command="QSELECT" size={12} />}
                  label="Select"
                  active={activeCommand === 'SELECT' || activeCommand === 'WPOLYGON' || activeCommand === 'CPOLYGON' || activeCommand === 'FENCE'}
                  menuOpen={openMenu?.id === 'home-select-menu'}
                  onClick={() => runCmd('QSELECT')}
                  onToggleMenu={(el) =>
                    toggleMenu(
                      'home-select-menu',
                      el,
                      () => (
                        <>
                          <DropdownSection label="Universal Selection" />
                          <DropdownItem icon={<CadToolIcon command="QSELECT" size={12} />} label="Quick Select..." hint="QS" onClick={() => runCmd('QSELECT')} />
                          <DropdownItem icon={<CadToolIcon command="FILTER" size={12} />} label="Selection Filter..." hint="FI" onClick={() => runCmd('FILTER')} />
                          <DropdownItem icon={<CadToolIcon command="SELECTSIMILAR" size={12} />} label="Select Similar" hint="SS" onClick={() => runCmd('SELECTSIMILAR')} />
                          <DropdownDivider />
                          <DropdownItem icon={<CadToolIcon command="QSELECT" size={12} />} label="Select Objects (W/C/F/WP/CP)" hint="SEL" onClick={() => runCmd('SELECT')} />
                          <DropdownItem icon={<CadToolIcon command="WPOLYGON" size={12} />} label="Window Polygon" hint="WP" onClick={() => runCmd('WPOLYGON')} />
                          <DropdownItem icon={<CadToolIcon command="CPOLYGON" size={12} />} label="Crossing Polygon" hint="CPOLY" onClick={() => runCmd('CPOLYGON')} />
                          <DropdownItem icon={<CadToolIcon command="DESELECT" size={12} />} label="Deselect All" hint="Esc" onClick={() => runCmd('DESELECT')} />
                          <DropdownDivider />
                          <DropdownItem icon={<CadToolIcon command="ISOLATEOBJECTS" size={12} />} label="Isolate Objects" hint="ISOLATE" onClick={() => runCmd('ISOLATEOBJECTS')} />
                          <DropdownItem icon={<CadToolIcon command="HIDEOBJECTS" size={12} />} label="Hide Objects" hint="HIDEOBJ" onClick={() => runCmd('HIDEOBJECTS')} />
                          <DropdownItem icon={<CadToolIcon command="UNISOLATEOBJECTS" size={12} />} label="End Isolation" hint="UNISOLATE" onClick={() => runCmd('UNISOLATEOBJECTS')} />
                        </>
                      ),
                      230
                    )
                  }
                />
                <MiniBtn
                  icon={<CadToolIcon command="UNGROUP" size={12} />}
                  label="Ungroup"
                  onClick={() => runCmd('UNGROUP')}
                />
                <MiniBtn
                  icon={<CadToolIcon command="JOIN" size={12} />}
                  label="Join"
                  active={activeCommand === 'JOIN'}
                  onClick={() => runCmd('JOIN')}
                />
              </div>
            </div>
          ),
        },
        {
          id: 'home-utilities',
          title: 'Utilities',
          expandedWidth: 132,
          collapsedWidth: 58,
          collapsedIcon: <CadToolIcon command="DIST" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <SplitLargeBtn
                icon={<CadToolIcon command="DIST" size={22} />}
                label="Measure"
                active={activeCommand === 'DIST' || activeCommand === 'AREA' || activeCommand === 'ID'}
                menuOpen={openMenu?.id === 'home-measure'}
                onClick={() => runCmd('DIST')}
                onToggleMenu={(el) =>
                  toggleMenu('home-measure', el, () => (
                    <>
                      <DropdownSection label="Inquiry & Measurement" />
                      <DropdownItem icon={<CadToolIcon command="DIST" size={12} />} label="Distance & Angle" hint="DI" onClick={() => runCmd('DIST')} />
                      <DropdownItem icon={<CadToolIcon command="AREA" size={12} />} label="Area & Perimeter" hint="AA" onClick={() => runCmd('AREA')} />
                      <DropdownItem icon={<CadToolIcon command="ID" size={12} />} label="ID Coordinates" hint="ID" onClick={() => runCmd('ID')} />
                      <DropdownDivider />
                      <DropdownItem icon={<CadToolIcon command="CALIBRATE" size={12} />} label="Calibrate Scale" hint="CAL" onClick={() => runCmd('CALIBRATE')} />
                    </>
                  ))
                }
              />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn
                  icon={<CadToolIcon command="CALIBRATE" size={12} />}
                  label="Calibrate"
                  active={activeCommand === 'CALIBRATE'}
                  onClick={() => runCmd('CALIBRATE')}
                />
                <MiniBtn
                  icon={<CadToolIcon command="AREA" size={12} />}
                  label="Area"
                  active={activeCommand === 'AREA'}
                  onClick={() => runCmd('AREA')}
                />
                <MiniBtn
                  icon={<CadToolIcon command="ID" size={12} />}
                  label="ID Point"
                  active={activeCommand === 'ID'}
                  onClick={() => runCmd('ID')}
                />
              </div>
            </div>
          ),
        },
        {
          id: 'home-clipboard',
          title: 'Clipboard',
          expandedWidth: 132,
          collapsedWidth: 62,
          collapsedIcon: <CadToolIcon command="PASTECLIP" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <SplitLargeBtn
                icon={<CadToolIcon command="PASTECLIP" size={22} />}
                label="Paste"
                active={activeCommand === 'PASTECLIP' || activeCommand === 'PASTEBLOCK'}
                menuOpen={openMenu?.id === 'home-paste'}
                onClick={() => onEditAction('paste_clip')}
                onToggleMenu={(el) =>
                  toggleMenu(
                    'home-paste',
                    el,
                    (close) => (
                      <>
                        <DropdownSection label="Clipboard Paste" />
                        <DropdownItem
                          icon={<CadToolIcon command="PASTECLIP" size={13} />}
                          label="Paste"
                          hint="Ctrl+V"
                          disabled={clipboardCount === 0}
                          onClick={() => {
                            onEditAction('paste_clip');
                            close();
                          }}
                        />
                        <DropdownItem
                          icon={<CadToolIcon command="PASTEBLOCK" size={13} />}
                          label="Paste as Block"
                          hint="Ctrl+Shift+V"
                          disabled={clipboardCount === 0}
                          onClick={() => {
                            onEditAction('paste_block');
                            close();
                          }}
                        />
                        <DropdownItem
                          icon={<CadToolIcon command="PASTEASHYPERLINK" size={13} />}
                          label="Paste as Hyperlink"
                          onClick={() => {
                            onEditAction('paste_hyperlink');
                            close();
                          }}
                        />
                        <DropdownItem
                          icon={<CadToolIcon command="PASTEORIG" size={13} />}
                          label="Paste to Original Coords"
                          disabled={clipboardCount === 0}
                          onClick={() => {
                            onEditAction('paste_orig');
                            close();
                          }}
                        />
                        <DropdownItem
                          icon={<CadToolIcon command="PASTESPEC" size={13} />}
                          label="Paste Special..."
                          onClick={() => {
                            onEditAction('paste_special');
                            close();
                          }}
                        />
                        <DropdownDivider />
                        <DropdownItem
                          icon={<CadToolIcon command="OLELINKS" size={13} />}
                          label="OLE Links..."
                          onClick={() => {
                            onEditAction('ole_links');
                            close();
                          }}
                        />
                      </>
                    ),
                    220
                  )
                }
              />
              <div className="flex flex-col justify-between py-0.5 flex-1 min-w-0">
                <SplitMiniBtn
                  icon={<CadToolIcon command="CUTCLIP" size={12} />}
                  label="Cut"
                  active={activeCommand === 'CUTBASE'}
                  menuOpen={openMenu?.id === 'home-cut'}
                  onClick={() => onEditAction('cut_clip')}
                  onToggleMenu={(el) =>
                    toggleMenu(
                      'home-cut',
                      el,
                      (close) => (
                        <>
                          <DropdownItem
                            icon={<CadToolIcon command="CUTCLIP" size={13} />}
                            label="Cut"
                            hint="Ctrl+X"
                            disabled={selectedCount === 0}
                            onClick={() => {
                              onEditAction('cut_clip');
                              close();
                            }}
                          />
                          <DropdownItem
                            icon={<CadToolIcon command="CUTBASE" size={13} />}
                            label="Cut with Base Point"
                            hint="Ctrl+Shift+X"
                            disabled={selectedCount === 0}
                            onClick={() => {
                              onEditAction('cut_base');
                              close();
                            }}
                          />
                        </>
                      ),
                      215
                    )
                  }
                />
                <SplitMiniBtn
                  icon={<CadToolIcon command="COPYCLIP" size={12} />}
                  label="Copy"
                  active={activeCommand === 'COPYBASE'}
                  menuOpen={openMenu?.id === 'home-copy'}
                  onClick={() => onEditAction('copy_clip')}
                  onToggleMenu={(el) =>
                    toggleMenu(
                      'home-copy',
                      el,
                      (close) => (
                        <>
                          <DropdownItem
                            icon={<CadToolIcon command="COPYCLIP" size={13} />}
                            label="Copy"
                            hint="Ctrl+C"
                            disabled={selectedCount === 0}
                            onClick={() => {
                              onEditAction('copy_clip');
                              close();
                            }}
                          />
                          <DropdownItem
                            icon={<CadToolIcon command="COPYBASE" size={13} />}
                            label="Copy with Base Point"
                            hint="Ctrl+Shift+C"
                            disabled={selectedCount === 0}
                            onClick={() => {
                              onEditAction('copy_base');
                              close();
                            }}
                          />
                          <DropdownItem
                            icon={<CadToolIcon command="COPYLINK" size={13} />}
                            label={hasCopiedLink ? 'Copy Link (Refresh)' : 'Copy Link'}
                            onClick={() => {
                              onEditAction('copy_link');
                              close();
                            }}
                          />
                        </>
                      ),
                      220
                    )
                  }
                />
                <MiniBtn
                  icon={<CadToolIcon command="SELECTALL" size={12} />}
                  label="Sel All"
                  onClick={() => onEditAction('select_all')}
                />
              </div>
            </div>
          ),
        },
      ];
    }

    if (activeTab === 'Insert') {
      return [
        {
          id: 'insert-block',
          title: 'Block & Attributes',
          expandedWidth: 276,
          collapsedWidth: 62,
          collapsedIcon: <CadToolIcon command="INSERT" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <SplitLargeBtn
                icon={<CadToolIcon command="INSERT" size={22} />}
                label="Insert"
                active={activeCommand === 'INSERT'}
                menuOpen={openMenu?.id === 'ins-blk'}
                onClick={() => runCmd('INSERT')}
                onToggleMenu={(el) => toggleMenu('ins-blk', el, renderInsertBlockMenu, 210)}
              />
              <LargeBtn icon={<CadToolIcon command="BLOCK" size={22} />} label="Blocks" active={showRightPanels && activeRightTab === 'blocks'} onClick={() => onTogglePanelTab('blocks')} />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="BLOCK" size={12} />} label="Create Blk" active={activeCommand === 'BLOCK'} onClick={() => runCmd('BLOCK')} />
                <MiniBtn icon={<CadToolIcon command="BEDIT" size={12} />} label="Block Edit" onClick={() => openSys('bedit', 'BEDIT')} />
                <MiniBtn icon={<CadToolIcon command="WBLOCK" size={12} />} label="Write Blk" onClick={() => openSys('wblock', 'WBLOCK')} />
              </div>
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="ATTDEF" size={12} />} label="Attr Def" active={activeCommand === 'ATTDEF'} onClick={() => runCmd('ATTDEF')} />
                <MiniBtn icon={<CadToolIcon command="EATTEDIT" size={12} />} label="Edit Attr" onClick={() => openSys('eattedit', 'EATTEDIT')} />
                <MiniBtn icon={<CadToolIcon command="EXPLODE" size={12} />} label="Explode" active={activeCommand === 'EXPLODE'} onClick={() => runCmd('EXPLODE')} />
              </div>
            </div>
          ),
        },
        {
          id: 'insert-xref',
          title: 'Reference',
          expandedWidth: 162,
          collapsedWidth: 62,
          collapsedIcon: <CadToolIcon command="XREF" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<CadToolIcon command="XREF" size={22} />} label="Attach XREF" onClick={() => openSys('xref', 'XREF')} />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="ATTACH" size={12} />} label="XREF Palette" active={showRightPanels && activeRightTab === 'xrefs'} onClick={() => onTogglePanelTab('xrefs')} />
                <MiniBtn icon={<CadToolIcon command="OPEN" size={12} />} label="Open File" onClick={() => onFileAction('open')} />
              </div>
            </div>
          ),
        },
        {
          id: 'insert-import',
          title: 'Import & Formats',
          expandedWidth: 236,
          collapsedWidth: 74,
          collapsedIcon: <CadToolIcon command="OPEN" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <SplitLargeBtn
                icon={<CadToolIcon command="OPEN" size={22} />}
                label="Open DWG"
                menuOpen={openMenu?.id === 'ins-open'}
                onClick={() => onFileAction('open')}
                onToggleMenu={(el) =>
                  toggleMenu('ins-open', el, () => (
                    <>
                      <DropdownItem icon={<CadToolIcon command="OPEN" size={12} />} label="Open Drawing (.dwg / .dxf)" hint="Ctrl+O" onClick={() => { onFileAction('open'); closeAllMenus(); }} />
                      <DropdownItem icon={<CadToolIcon command="UI_IMPORT" size={12} />} label="Import Vector PDF / SVG" onClick={() => { onFileAction('open'); closeAllMenus(); }} />
                      <DropdownItem icon={<CadToolIcon command="UI_TEMPLATES" size={12} />} label="New From Template..." onClick={() => { onOpenModal('templates'); closeAllMenus(); }} />
                      <DropdownDivider />
                      <DropdownItem icon={<CadToolIcon command="UI_DWG_INFO" size={12} />} label="DWG Compatibility Info" onClick={() => { onFileAction('dwg_info'); closeAllMenus(); }} />
                    </>
                  ))
                }
              />
              <LargeBtn icon={<CadToolIcon command="UI_IMPORT" size={22} />} label="PDF Import" onClick={() => onFileAction('open')} />
              <LargeBtn icon={<CadToolIcon command="UI_DWG_INFO" size={22} />} label="DWG->DXF" onClick={() => onFileAction('dwg_info')} />
              <LargeBtn icon={<CadToolIcon command="UI_TEMPLATES" size={22} />} label="Templates" onClick={() => onOpenModal('templates')} />
            </div>
          ),
        },
        {
          id: 'insert-output',
          title: 'Layout & Output',
          expandedWidth: 184,
          collapsedWidth: 68,
          collapsedIcon: <CadToolIcon command="PRINT" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<CadToolIcon command="MVIEW" size={22} />} label="Viewport" active={activeCommand === 'MVIEW'} onClick={() => runCmd('MVIEW')} />
              <LargeBtn icon={<CadToolIcon command="VPORTS" size={22} />} label="Multi-VP" onClick={() => (onOpenMultiViewport ? onOpenMultiViewport() : runCmd('VPORTS'))} />
              <LargeBtn icon={<CadToolIcon command="PRINT" size={22} />} label="Plot PDF" onClick={() => onFileAction('print')} />
            </div>
          ),
        },
      ];
    }

    if (activeTab === 'Annotate') {
      return [
        {
          id: 'ann-text',
          title: 'Text',
          expandedWidth: 244,
          collapsedWidth: 54,
          collapsedIcon: <CadToolIcon command="MTEXT" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-1 h-full">
              <SplitLargeBtn
                icon={<CadToolIcon command="MTEXT" size={22} />}
                label="Multiline"
                active={activeCommand === 'MTEXT' || activeCommand === 'TEXT'}
                menuOpen={openMenu?.id === 'ann-text-split'}
                onClick={() => runCmd('MTEXT')}
                onToggleMenu={(el) =>
                  toggleMenu('ann-text-split', el, () => (
                    <>
                      <DropdownItem icon={<CadToolIcon command="MTEXT" size={12} />} label="Multiline Text" hint="MT" onClick={() => runCmd('MTEXT')} />
                      <DropdownItem icon={<CadToolIcon command="TEXT" size={12} />} label="Single-Line Text" hint="DT" onClick={() => runCmd('TEXT')} />
                      <DropdownItem icon={<CadToolIcon command="TEXTEDIT" size={12} />} label="Spot Edit Text" hint="ED" onClick={() => runCmd('TEXTEDIT')} />
                    </>
                  ))
                }
              />
              <div className="flex flex-col justify-between py-0.5 w-[124px]">
                <button
                  type="button"
                  data-keep-popover="true"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) =>
                    toggleMenu('ann-text-style', e.currentTarget, (close) => (
                      <>
                        <DropdownSection label="Active Text Style" />
                        {doc.textStyles.map((st) => (
                          <DropdownItem
                            key={st.id}
                            label={st.name}
                            hint={st.height ? `H${st.height}` : undefined}
                            checked={st.id === (activeTextStyle?.id || doc.activeTextStyleId)}
                            onClick={() => {
                              if (onSelectTextStyle) {
                                onSelectTextStyle(st.id);
                                close();
                              } else {
                                openSys('style', 'STYLE');
                              }
                            }}
                          />
                        ))}
                        <DropdownDivider />
                        <DropdownItem
                          icon={<CadToolIcon command="STYLE" size={12} />}
                          label="Manage Text Styles..."
                          hint="ST"
                          onClick={() => openSys('style', 'STYLE')}
                        />
                      </>
                    ))
                  }
                  title="Select Active Text Style"
                  className="flex items-center justify-between gap-1 px-1.5 py-0.5 rounded-xs bg-[#242932] hover:bg-[#2f3644] border border-[#444d5d] text-[10px] text-[#7dd3fc]"
                >
                  <span className="truncate">{activeTextStyle?.name || 'Standard'}</span>
                  <ChevronDown size={10} className="text-[#94a3b8] shrink-0" />
                </button>
                <div className="flex items-center gap-0.5">
                  <MiniBtn icon={<CadToolIcon command="TEXT" size={12} />} label="Single" active={activeCommand === 'TEXT'} onClick={() => runCmd('TEXT')} />
                  <MiniBtn icon={<CadToolIcon command="ATTDEF" size={12} />} label="AttrDef" active={activeCommand === 'ATTDEF'} onClick={() => runCmd('ATTDEF')} />
                </div>
                <MiniBtn icon={<CadToolIcon command="FIND" size={12} />} label="Find Text" onClick={onOpenFind} />
              </div>
              <LargeBtn icon={<CadToolIcon command="TEXTEDIT" size={22} />} label="Edit Text" active={activeCommand === 'TEXTEDIT'} onClick={() => runCmd('TEXTEDIT')} />
            </div>
          ),
        },
        {
          id: 'ann-dim',
          title: 'Dimensions',
          expandedWidth: 388,
          collapsedWidth: 68,
          collapsedIcon: <CadToolIcon command="DIMLINEAR" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<CadToolIcon command="DIMLINEAR" size={23} />} label="Linear" active={activeCommand === 'DIMLINEAR'} onClick={() => runCmd('DIMLINEAR')} />
              <div className="flex flex-col justify-between py-0.5 w-[130px]">
                <button
                  type="button"
                  data-keep-popover="true"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) =>
                    toggleMenu('ann-dim-style', e.currentTarget, (close) => (
                      <>
                        <DropdownSection label="Active Dimension Style" />
                        {doc.dimStyles.map((ds) => (
                          <DropdownItem
                            key={ds.id}
                            label={ds.name}
                            checked={ds.id === (activeDimStyle?.id || doc.activeDimStyleId)}
                            onClick={() => {
                              if (onSelectDimStyle) {
                                onSelectDimStyle(ds.id);
                                close();
                              } else {
                                onOpenModal('dimstyle');
                                close();
                              }
                            }}
                          />
                        ))}
                        <DropdownDivider />
                        <DropdownItem
                          icon={<CadToolIcon command="DIMSTYLE" size={12} />}
                          label="Manage Dim Styles..."
                          hint="D"
                          onClick={() => {
                            onOpenModal('dimstyle');
                            close();
                          }}
                        />
                      </>
                    ))
                  }
                  title="Select Active Dimension Style"
                  className="flex items-center justify-between gap-1 px-1.5 py-0.5 rounded-xs bg-[#242932] hover:bg-[#2f3644] border border-[#444d5d] text-[10px] text-[#7dd3fc]"
                >
                  <span className="truncate">{activeDimStyle?.name || 'ISO-25'}</span>
                  <ChevronDown size={10} className="text-[#94a3b8] shrink-0" />
                </button>
                <div className="grid grid-cols-2 gap-0.5">
                  <MiniBtn icon={<CadToolIcon command="DIMALIGNED" size={12} />} label="Aligned" active={activeCommand === 'DIMALIGNED'} onClick={() => runCmd('DIMALIGNED')} />
                  <MiniBtn icon={<CadToolIcon command="DIMANGULAR" size={12} />} label="Angular" active={activeCommand === 'DIMANGULAR'} onClick={() => runCmd('DIMANGULAR')} />
                  <MiniBtn icon={<CadToolIcon command="DIMRADIUS" size={12} />} label="Radius" active={activeCommand === 'DIMRADIUS'} onClick={() => runCmd('DIMRADIUS')} />
                  <MiniBtn icon={<CadToolIcon command="DIMDIAMETER" size={12} />} label="Diam" active={activeCommand === 'DIMDIAMETER'} onClick={() => runCmd('DIMDIAMETER')} />
                </div>
              </div>
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="DIMCONTINUE" size={12} />} label="Continue" active={activeCommand === 'DIMCONTINUE'} onClick={() => runCmd('DIMCONTINUE')} />
                <MiniBtn icon={<CadToolIcon command="DIMBASELINE" size={12} />} label="Baseline" active={activeCommand === 'DIMBASELINE'} onClick={() => runCmd('DIMBASELINE')} />
                <MiniBtn icon={<CadToolIcon command="DIMORDINATE" size={12} />} label="Ordinate" active={activeCommand === 'DIMORDINATE'} onClick={() => runCmd('DIMORDINATE')} />
              </div>
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="DIMJOGGED" size={12} />} label="Jogged" active={activeCommand === 'DIMJOGGED'} onClick={() => runCmd('DIMJOGGED')} />
                <MiniBtn icon={<CadToolIcon command="TOLERANCE" size={12} />} label="GD&T Tol" active={activeCommand === 'TOLERANCE'} onClick={() => runCmd('TOLERANCE')} />
                <MiniBtn icon={<CadToolIcon command="DIMINSPECT" size={12} />} label="Inspect" active={activeCommand === 'DIMINSPECT'} onClick={() => runCmd('DIMINSPECT')} />
              </div>
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="DIMSPACE" size={12} />} label="DimSpace" active={activeCommand === 'DIMSPACE'} onClick={() => runCmd('DIMSPACE')} />
                <MiniBtn icon={<CadToolIcon command="DIMBREAK" size={12} />} label="DimBreak" active={activeCommand === 'DIMBREAK'} onClick={() => runCmd('DIMBREAK')} />
                <MiniBtn icon={<CadToolIcon command="DIMEDIT_OBLIQUE" size={12} />} label="Oblique" active={activeCommand === 'DIMEDIT_OBLIQUE'} onClick={() => runCmd('DIMEDIT_OBLIQUE')} />
              </div>
            </div>
          ),
        },
        {
          id: 'ann-leaders',
          title: 'Leaders',
          expandedWidth: 320,
          collapsedWidth: 58,
          collapsedIcon: <CadToolIcon command="MLEADER" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-1 h-full">
              <LargeBtn icon={<CadToolIcon command="MLEADER" size={23} />} label="Multileader" active={activeCommand === 'MLEADER'} onClick={() => runCmd('MLEADER')} />
              <LargeBtn icon={<CadToolIcon command="LEADER" size={23} />} label="Leader" active={activeCommand === 'LEADER'} onClick={() => runCmd('LEADER')} />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="ADD_LEADER" size={12} />} label="Add Ldr" active={activeCommand === 'ADD_LEADER'} onClick={() => runCmd('ADD_LEADER')} />
                <MiniBtn icon={<CadToolIcon command="REMOVE_LEADER" size={12} />} label="Rem Ldr" active={activeCommand === 'REMOVE_LEADER'} onClick={() => runCmd('REMOVE_LEADER')} />
                <MiniBtn icon={<CadToolIcon command="MLEADER_ALIGN" size={12} />} label="Align" active={activeCommand === 'MLEADER_ALIGN'} onClick={() => runCmd('MLEADER_ALIGN')} />
              </div>
              <div className="flex flex-col justify-between py-0.5 pl-0.5 w-[114px]">
                <button
                  type="button"
                  data-keep-popover="true"
                  aria-label="Active Multileader Style"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) =>
                    toggleMenu('ann-mleader-style', e.currentTarget, (close) => (
                      <>
                        <DropdownSection label="Multileader Styles" />
                        {(doc.mleaderStyles || []).map((st) => (
                          <DropdownItem
                            key={st.id}
                            label={st.name}
                            checked={st.id === (activeMLeaderStyle?.id || doc.activeMLeaderStyleId)}
                            onClick={() => {
                              onSelectMLeaderStyle?.(st.id);
                              close();
                            }}
                          />
                        ))}
                        <DropdownDivider />
                        <DropdownItem
                          icon={<CadToolIcon command="MLEADERSTYLE" size={12} />}
                          label="Manage MLeader Styles..."
                          hint="MLS"
                          onClick={() => openSys('mleaderstyle', 'MLEADERSTYLE')}
                        />
                      </>
                    ))
                  }
                  title="Active Multileader Style"
                  className="flex items-center justify-between gap-1 bg-[#242932] hover:bg-[#2f3644] border border-[#444d5d] rounded-xs px-1.5 py-0.5 text-[10px] text-[#7dd3fc]"
                >
                  <span className="truncate">{activeMLeaderStyle?.name || 'Standard'}</span>
                  <ChevronDown size={10} className="text-[#94a3b8] shrink-0" />
                </button>
                <MiniBtn icon={<CadToolIcon command="MLEADER_COLLECT" size={12} />} label="Collect" active={activeCommand === 'MLEADER_COLLECT'} onClick={() => runCmd('MLEADER_COLLECT')} />
                <MiniBtn icon={<CadToolIcon command="MLEADERSTYLE" size={12} />} label="ML Style" onClick={() => openSys('mleaderstyle', 'MLEADERSTYLE')} />
              </div>
            </div>
          ),
        },
        {
          id: 'ann-tables',
          title: 'Tables & Hatch',
          expandedWidth: 146,
          collapsedWidth: 56,
          collapsedIcon: <CadToolIcon command="TABLE" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<CadToolIcon command="TABLE" size={23} />} label="Table" active={activeCommand === 'TABLE'} onClick={() => runCmd('TABLE')} />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="TABLEEDIT" size={12} />} label="Edit Table" onClick={() => openSys('tableedit', 'TABLEEDIT')} />
                <MiniBtn icon={<CadToolIcon command="BHATCH" size={12} />} label="Hatch..." active={activeCommand === 'HATCH' || activeCommand === 'BHATCH'} onClick={() => openSys('bhatch', 'BHATCH')} />
                <MiniBtn icon={<CadToolIcon command="GRADIENT" size={12} />} label="Gradient" active={activeCommand === 'GRADIENT'} onClick={() => openSys('gradient', 'GRADIENT')} />
              </div>
            </div>
          ),
        },
        {
          id: 'ann-markup',
          title: 'Markup & Review',
          expandedWidth: 236,
          collapsedWidth: 62,
          collapsedIcon: <CadToolIcon command="REVCLOUD" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<CadToolIcon command="REVCLOUD" size={23} />} label="Rev Cloud" active={activeCommand === 'REVCLOUD'} onClick={() => runCmd('REVCLOUD')} />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="MARKUP_CALLOUT" size={12} />} label="Callout" active={activeCommand === 'MARKUP_CALLOUT'} onClick={() => runCmd('MARKUP_CALLOUT')} />
                <MiniBtn icon={<CadToolIcon command="MARKUP_HIGHLIGHT" size={12} />} label="Highlight" active={activeCommand === 'MARKUP_HIGHLIGHT'} onClick={() => runCmd('MARKUP_HIGHLIGHT')} />
                <MiniBtn icon={<CadToolIcon command="MARKUP_STAMP" size={12} />} label="Stamp" active={activeCommand === 'MARKUP_STAMP'} onClick={() => runCmd('MARKUP_STAMP')} />
              </div>
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="MARKUP_FREEHAND" size={12} />} label="Freehand" active={activeCommand === 'MARKUP_FREEHAND'} onClick={() => runCmd('MARKUP_FREEHAND')} />
                <MiniBtn icon={<CadToolIcon command="WIPEOUT" size={12} />} label="Wipeout" active={activeCommand === 'WIPEOUT'} onClick={() => runCmd('WIPEOUT')} />
                <MiniBtn icon={<CadToolIcon command="MARKUP_TOGGLE" size={12} />} label="Markups" active={showRightPanels && activeRightTab === 'markups'} onClick={() => onTogglePanelTab('markups')} />
              </div>
            </div>
          ),
        },
        {
          id: 'ann-scale',
          title: 'Annotation Scaling',
          expandedWidth: 150,
          collapsedWidth: 66,
          collapsedIcon: <CadToolIcon command="CANNOSCALE" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <SplitLargeBtn
                icon={<CadToolIcon command="CANNOSCALE" size={22} />}
                label={doc.settings.annoScale || '1:1'}
                menuOpen={openMenu?.id === 'ann-scale-split'}
                onClick={() => openSys('cannoscale', 'CANNOSCALE')}
                onToggleMenu={(el) => toggleMenu('ann-scale-split', el, renderAnnoScaleMenu, 172)}
              />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="CENTERMARK" size={12} />} label="Center Mk" active={activeCommand === 'CENTERMARK'} onClick={() => runCmd('CENTERMARK')} />
                <MiniBtn icon={<CadToolIcon command="CENTERLINE" size={12} />} label="Center Ln" active={activeCommand === 'CENTERLINE'} onClick={() => runCmd('CENTERLINE')} />
                <MiniBtn icon={<CadToolIcon command="UI_ANNO_ALL" size={12} />} label="Anno Vis" onClick={() => openSys('cannoscale', 'CANNOSCALE')} />
              </div>
            </div>
          ),
        },
      ];
    }

    if (activeTab === 'View') {
      return [
        {
          id: 'view-nav',
          title: 'Navigate & Views',
          expandedWidth: 232,
          collapsedWidth: 62,
          collapsedIcon: <CadToolIcon command="PAN" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<CadToolIcon command="PAN" size={22} />} label="Pan" active={activeCommand === 'PAN'} onClick={() => runCmd('PAN')} />
              <SplitLargeBtn
                icon={<CadToolIcon command="ZOOM_EXTENTS" size={22} />}
                label="Extents"
                menuOpen={openMenu?.id === 'view-zoom'}
                onClick={() => runCmd('ZOOM_EXTENTS')}
                onToggleMenu={(el) =>
                  toggleMenu('view-zoom', el, () => (
                    <>
                      <DropdownSection label="Zoom & Camera" />
                      <DropdownItem icon={<CadToolIcon command="ZOOM_EXTENTS" size={12} />} label="Zoom Extents" hint="ZE" onClick={() => runCmd('ZOOM_EXTENTS')} />
                      <DropdownItem icon={<CadToolIcon command="ZOOM_WINDOW" size={12} />} label="Zoom Window" hint="ZW" onClick={() => runCmd('ZOOM_WINDOW')} />
                      <DropdownItem icon={<CadToolIcon command="ZOOM_IN" size={12} />} label="Zoom In" hint="ZI" onClick={() => runCmd('ZOOM_IN')} />
                      <DropdownItem icon={<CadToolIcon command="ZOOM_OUT" size={12} />} label="Zoom Out" hint="ZO" onClick={() => runCmd('ZOOM_OUT')} />
                      <DropdownDivider />
                      <DropdownItem icon={<CadToolIcon command="VIEW_PREV" size={12} />} label="Previous View" hint="ZP" onClick={() => runCmd('VIEW_PREV')} />
                      <DropdownItem icon={<CadToolIcon command="VIEW_NEXT" size={12} />} label="Next View" onClick={() => runCmd('VIEW_NEXT')} />
                      <DropdownItem icon={<CadToolIcon command="VIEW" size={12} />} label="Named Views..." hint="V" onClick={() => openSys('view', 'VIEW')} />
                    </>
                  ))
                }
              />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="ZOOM_WINDOW" size={12} />} label="Window" active={activeCommand === 'ZOOM_WINDOW'} onClick={() => runCmd('ZOOM_WINDOW')} />
                <MiniBtn icon={<CadToolIcon command="ZOOM_IN" size={12} />} label="Zoom In" onClick={() => runCmd('ZOOM_IN')} />
                <MiniBtn icon={<CadToolIcon command="ZOOM_OUT" size={12} />} label="Zoom Out" onClick={() => runCmd('ZOOM_OUT')} />
              </div>
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="VIEW" size={12} />} label="Views" onClick={() => openSys('view', 'VIEW')} />
                <MiniBtn icon={<CadToolIcon command="VIEW_PREV" size={12} />} label="Prev" onClick={() => runCmd('VIEW_PREV')} />
                <MiniBtn icon={<CadToolIcon command="VIEW_NEXT" size={12} />} label="Next" onClick={() => runCmd('VIEW_NEXT')} />
              </div>
            </div>
          ),
        },
        {
          id: 'view-visual',
          title: 'Visual Styles',
          expandedWidth: 146,
          collapsedWidth: 62,
          collapsedIcon: <CadToolIcon command="VISUALSTYLES" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <SplitLargeBtn
                icon={<CadToolIcon command="VISUALSTYLES" size={22} />}
                label="Visual Sty"
                menuOpen={openMenu?.id === 'view-vs'}
                onClick={() => openSys('visualstyles', 'VISUALSTYLES')}
                onToggleMenu={(el) => toggleMenu('view-vs', el, renderVisualStyleMenu, 196)}
              />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="UI_BG_THEME" size={12} />} label="BG Color" onClick={onCycleBgColor} />
                <MiniBtn
                  icon={<CadToolIcon command="MARKUP_TOGGLE" size={12} />}
                  label="Markups"
                  active={doc.settings.showMarkups !== false}
                  onClick={() => onToggleShowMarkups?.()}
                />
              </div>
            </div>
          ),
        },
        {
          id: 'view-vp',
          title: 'Model Viewports',
          expandedWidth: 212,
          collapsedWidth: 72,
          collapsedIcon: <CadToolIcon command="VPORTS" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <SplitLargeBtn
                icon={<CadToolIcon command="VPORTS" size={22} />}
                label="Multi-VP"
                menuOpen={openMenu?.id === 'view-vp-menu'}
                onClick={() => (onOpenMultiViewport ? onOpenMultiViewport() : runCmd('VPORTS'))}
                onToggleMenu={(el) =>
                  toggleMenu('view-vp-menu', el, () => (
                    <>
                      <DropdownSection label="Layout & Viewports" />
                      <DropdownItem
                        icon={<CadToolIcon command="VPORTS" size={12} />}
                        label="Multi-Viewport Builder..."
                        hint="VPORTS"
                        onClick={() => {
                          if (onOpenMultiViewport) onOpenMultiViewport();
                          else runCmd('VPORTS');
                          closeAllMenus();
                        }}
                      />
                      <DropdownItem icon={<CadToolIcon command="MVIEW" size={12} />} label="Draw Single Viewport" hint="MV" onClick={() => runCmd('MVIEW')} />
                      <DropdownDivider />
                      <DropdownItem icon={<CadToolIcon command="MSPACE" size={12} />} label="Enter Model Space (VP)" hint="MS" onClick={() => runCmd('MSPACE')} />
                      <DropdownItem icon={<CadToolIcon command="PSPACE" size={12} />} label="Exit to Paper Space" hint="PS" onClick={() => runCmd('PSPACE')} />
                    </>
                  ))
                }
              />
              <LargeBtn icon={<CadToolIcon command="MVIEW" size={22} />} label="New VP" active={activeCommand === 'MVIEW'} onClick={() => runCmd('MVIEW')} />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="UI_MODEL_PAPER" size={12} />} label={isModelSpace ? 'To Paper' : 'To Model'} onClick={onToggleModelPaper} />
                <MiniBtn icon={<CadToolIcon command="MSPACE" size={12} />} label="Enter MSPACE" onClick={() => runCmd('MSPACE')} />
                <MiniBtn icon={<CadToolIcon command="PSPACE" size={12} />} label="Exit PSPACE" onClick={() => runCmd('PSPACE')} />
              </div>
            </div>
          ),
        },
        {
          id: 'view-palettes',
          title: 'Palettes',
          expandedWidth: 274,
          collapsedWidth: 60,
          collapsedIcon: <CadToolIcon command="PROPERTIES" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<CadToolIcon command="PROPERTIES" size={22} />} label="Properties" active={showRightPanels && activeRightTab === 'properties'} onClick={() => onTogglePanelTab('properties')} />
              <LargeBtn icon={<CadToolIcon command="LAYER" size={22} />} label="Layers" active={showRightPanels && activeRightTab === 'layers'} onClick={() => onTogglePanelTab('layers')} />
              <LargeBtn icon={<CadToolIcon command="BLOCK" size={22} />} label="Blocks" active={showRightPanels && activeRightTab === 'blocks'} onClick={() => onTogglePanelTab('blocks')} />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="GROUP" size={12} />} label="Groups" active={showRightPanels && activeRightTab === 'groups'} onClick={() => onTogglePanelTab('groups')} />
                <MiniBtn icon={<CadToolIcon command="XREF" size={12} />} label="XREFs" active={showRightPanels && activeRightTab === 'xrefs'} onClick={() => onTogglePanelTab('xrefs')} />
                <MiniBtn icon={<CadToolIcon command="MARKUP_TOGGLE" size={12} />} label="Markups" active={showRightPanels && activeRightTab === 'markups'} onClick={() => onTogglePanelTab('markups')} />
              </div>
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="UI_DESIGN" size={12} />} label="Design" active={showRightPanels && activeRightTab === 'design'} onClick={() => onTogglePanelTab('design')} />
                <MiniBtn icon={<CadToolIcon command="UI_EXPLORER" size={12} />} label="Explorer" active={showRightPanels && activeRightTab === 'explorer'} onClick={() => onTogglePanelTab('explorer')} />
              </div>
            </div>
          ),
        },
        {
          id: 'view-iface',
          title: 'Interface',
          expandedWidth: 170,
          collapsedWidth: 62,
          collapsedIcon: <CadToolIcon command="UI_MODEL_PAPER" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn
                icon={<CadToolIcon command="UI_FILE_TABS" size={22} />}
                label="File Tabs"
                active={showFileTabs}
                onClick={onToggleFileTabs}
              />
              <LargeBtn
                icon={<CadToolIcon command="UI_LAYOUT_TABS" size={22} />}
                label="Layout Tabs"
                active={showLayoutTabs}
                onClick={onToggleLayoutTabs}
              />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="UI_TOOLBARS" size={12} />} label="Toolbars" onClick={() => onOpenModal('toolbar_customize')} />
                <MiniBtn icon={<CadToolIcon command="OPTIONS" size={12} />} label="Options" onClick={() => onOpenModal('settings')} />
              </div>
            </div>
          ),
        },
      ];
    }

    if (activeTab === 'Manage') {
      return [
        {
          id: 'manage-styles',
          title: 'Styles & Property Standards',
          expandedWidth: 278,
          collapsedWidth: 74,
          collapsedIcon: <CadToolIcon command="LTYPE" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<CadToolIcon command="DIMSTYLE" size={23} />} label="DimStyle" onClick={() => onOpenModal('dimstyle')} />
              <LargeBtn icon={<CadToolIcon command="STYLE" size={23} />} label="TextStyle" onClick={() => openSys('style', 'STYLE')} />
              <LargeBtn icon={<CadToolIcon command="LTYPE" size={23} />} label="Linetypes" onClick={() => openSys('ltype', 'LTYPE')} />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="LWEIGHT" size={12} />} label="LWeight" onClick={() => openSys('lweight', 'LWEIGHT')} />
                <MiniBtn icon={<CadToolIcon command="MLEADERSTYLE" size={12} />} label="MLeader Sty" onClick={() => openSys('mleaderstyle', 'MLEADERSTYLE')} />
                <MiniBtn icon={<CadToolIcon command="LAYERSTATE" size={12} />} label="Layer States" onClick={() => openSys('layerstate', 'LAYERSTATE')} />
              </div>
            </div>
          ),
        },
        {
          id: 'manage-custom',
          title: 'Customization & Settings',
          expandedWidth: 168,
          collapsedWidth: 78,
          collapsedIcon: <CadToolIcon command="OPTIONS" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<CadToolIcon command="OPTIONS" size={22} />} label="Options" onClick={() => onOpenModal('settings')} />
              <LargeBtn icon={<CadToolIcon command="UI_TOOLBARS" size={22} />} label="Toolbars" onClick={() => onOpenModal('toolbar_customize')} />
              <LargeBtn icon={<CadToolIcon command="UNITS" size={22} />} label="Units" onClick={() => onOpenModal('units')} />
            </div>
          ),
        },
        {
          id: 'manage-standards',
          title: 'CAD Standards & Repair',
          expandedWidth: 212,
          collapsedWidth: 78,
          collapsedIcon: <CadToolIcon command="ALIGN" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<CadToolIcon command="JOIN" size={23} />} label="Join" active={activeCommand === 'JOIN'} onClick={() => runCmd('JOIN')} />
              <LargeBtn icon={<CadToolIcon command="ALIGN" size={23} />} label="Align" active={activeCommand === 'ALIGN'} onClick={() => runCmd('ALIGN')} />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="AUDIT" size={12} />} label="Audit" onClick={() => runCmd('AUDIT')} />
                <MiniBtn icon={<CadToolIcon command="PURGE" size={12} />} label="Purge" onClick={() => runCmd('PURGE')} />
                <MiniBtn icon={<CadToolIcon command="UI_GUIDE" size={12} />} label="Cmd Guide" onClick={() => onOpenModal('tool_guide')} />
              </div>
            </div>
          ),
        },
      ];
    }

    if (activeTab === '3D Modeling') {
      return [
        {
          id: '3d-workspace',
          title: 'Workspace & Views',
          expandedWidth: 264,
          collapsedWidth: 66,
          collapsedIcon: <CadToolIcon command="3DORBIT" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn
                icon={<CadToolIcon command="UI_MODE_2D" size={22} />}
                label="2D Plan"
                active={moduleMode === '2d'}
                onClick={() => onChangeModuleMode?.('2d')}
              />
              <LargeBtn
                icon={<CadToolIcon command="UI_MODE_SPLIT" size={22} />}
                label="Split"
                active={moduleMode === 'split'}
                onClick={() => onChangeModuleMode?.('split')}
              />
              <LargeBtn
                icon={<CadToolIcon command="UI_MODE_3D" size={22} />}
                label="3D Orbit"
                active={moduleMode === '3d' && !isWorld3dWorkspace}
                onClick={() => onChangeModuleMode?.('3d')}
              />
              <LargeBtn
                icon={<CadToolIcon command="WORKSPACE_WORLD3D" size={22} />}
                label="3D World"
                active={isWorld3dWorkspace}
                onClick={() => runCmd('WORKSPACE_WORLD3D')}
              />
              <div className="flex flex-col justify-between py-0.5 pl-0.5">
                <MiniBtn icon={<CadToolIcon command="VPOINT3D" size={12} />} label="SW Iso" onClick={() => onRequestView3dPreset ? onRequestView3dPreset('sw_iso') : runCmd('VPOINT3D')} />
                <MiniBtn icon={<CadToolIcon command="VPOINT3D" size={12} />} label="Top View" onClick={() => onRequestView3dPreset ? onRequestView3dPreset('top') : runCmd('VPOINT3D')} />
                <MiniBtn icon={<CadToolIcon command="SECTIONPLANE" size={12} />} label="Section" active={Boolean(doc.settings.sectionPlane3d?.enabled)} onClick={() => runCmd('SECTIONPLANE')} />
              </div>
            </div>
          ),
        },
        {
          id: '3d-primitives',
          title: '3D Primitives',
          expandedWidth: 248,
          collapsedWidth: 64,
          collapsedIcon: <CadToolIcon command="BOX" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <SplitLargeBtn
                icon={<CadToolIcon command="BOX" size={22} />}
                label="Box"
                active={activeCommand === 'BOX'}
                menuOpen={openMenu?.id === '3d-prim-menu'}
                onClick={() => runCmd('BOX')}
                onToggleMenu={(el) =>
                  toggleMenu('3d-prim-menu', el, () => (
                    <>
                      <DropdownSection label="Solid Primitives" />
                      <DropdownItem icon={<CadToolIcon command="BOX" size={12} />} label="3D Box" hint="BOX" onClick={() => runCmd('BOX')} />
                      <DropdownItem icon={<CadToolIcon command="CYLINDER" size={12} />} label="3D Cylinder" hint="CYL" onClick={() => runCmd('CYLINDER')} />
                      <DropdownItem icon={<CadToolIcon command="CONE" size={12} />} label="3D Cone / Frustum" hint="CONE" onClick={() => runCmd('CONE')} />
                      <DropdownItem icon={<CadToolIcon command="SPHERE" size={12} />} label="3D Sphere" hint="SPH" onClick={() => runCmd('SPHERE')} />
                      <DropdownItem icon={<CadToolIcon command="PYRAMID" size={12} />} label="3D Pyramid" hint="PYR" onClick={() => runCmd('PYRAMID')} />
                      <DropdownItem icon={<CadToolIcon command="WEDGE" size={12} />} label="3D Wedge" hint="WE" onClick={() => runCmd('WEDGE')} />
                      <DropdownItem icon={<CadToolIcon command="TORUS" size={12} />} label="3D Torus" hint="TOR" onClick={() => runCmd('TORUS')} />
                      <DropdownItem icon={<CadToolIcon command="HELIX" size={12} />} label="3D Helix Coil" hint="HEL" onClick={() => runCmd('HELIX')} />
                    </>
                  ))
                }
              />
              <LargeBtn icon={<CadToolIcon command="CYLINDER" size={22} />} label="Cylinder" active={activeCommand === 'CYLINDER'} onClick={() => runCmd('CYLINDER')} />
              <LargeBtn icon={<CadToolIcon command="SPHERE" size={22} />} label="Sphere" active={activeCommand === 'SPHERE'} onClick={() => runCmd('SPHERE')} />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="CONE" size={12} />} label="Cone" active={activeCommand === 'CONE'} onClick={() => runCmd('CONE')} />
                <MiniBtn icon={<CadToolIcon command="PYRAMID" size={12} />} label="Pyramid" active={activeCommand === 'PYRAMID'} onClick={() => runCmd('PYRAMID')} />
                <MiniBtn icon={<CadToolIcon command="WEDGE" size={12} />} label="Wedge" active={activeCommand === 'WEDGE'} onClick={() => runCmd('WEDGE')} />
              </div>
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="TORUS" size={12} />} label="Torus" active={activeCommand === 'TORUS'} onClick={() => runCmd('TORUS')} />
                <MiniBtn icon={<CadToolIcon command="HELIX" size={12} />} label="Helix" active={activeCommand === 'HELIX'} onClick={() => runCmd('HELIX')} />
              </div>
            </div>
          ),
        },
        {
          id: '3d-derive',
          title: '2D → 3D Modeling',
          expandedWidth: 238,
          collapsedWidth: 68,
          collapsedIcon: <CadToolIcon command="EXTRUDE" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<CadToolIcon command="EXTRUDE" size={22} />} label="Extrude" active={activeCommand === 'EXTRUDE'} onClick={() => runCmd('EXTRUDE')} />
              <LargeBtn icon={<CadToolIcon command="3DPLAN" size={22} />} label="2D→3D" active={activeCommand === '3DPLAN'} onClick={() => runCmd('3DPLAN')} />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="PRESSPULL" size={12} />} label="Presspull" active={activeCommand === 'PRESSPULL'} onClick={() => runCmd('PRESSPULL')} />
                <MiniBtn icon={<CadToolIcon command="REVOLVE" size={12} />} label="Revolve" active={activeCommand === 'REVOLVE'} onClick={() => runCmd('REVOLVE')} />
                <MiniBtn icon={<CadToolIcon command="SWEEP" size={12} />} label="Sweep" active={activeCommand === 'SWEEP'} onClick={() => runCmd('SWEEP')} />
              </div>
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="LOFT" size={12} />} label="Loft" active={activeCommand === 'LOFT'} onClick={() => runCmd('LOFT')} />
                <MiniBtn icon={<CadToolIcon command="SHELL" size={12} />} label="Shell" active={activeCommand === 'SHELL'} onClick={() => runCmd('SHELL')} />
              </div>
            </div>
          ),
        },
        {
          id: '3d-boolean-edit',
          title: 'Boolean & 3D Edit',
          expandedWidth: 274,
          collapsedWidth: 68,
          collapsedIcon: <CadToolIcon command="UNION" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<CadToolIcon command="UNION" size={22} />} label="Union" active={activeCommand === 'UNION'} onClick={() => runCmd('UNION')} />
              <LargeBtn icon={<CadToolIcon command="SUBTRACT" size={22} />} label="Subtract" active={activeCommand === 'SUBTRACT'} onClick={() => runCmd('SUBTRACT')} />
              <LargeBtn icon={<CadToolIcon command="INTERSECT" size={22} />} label="Intersect" active={activeCommand === 'INTERSECT'} onClick={() => runCmd('INTERSECT')} />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="3DMOVE" size={12} />} label="3D Move" active={activeCommand === '3DMOVE'} onClick={() => runCmd('3DMOVE')} />
                <MiniBtn icon={<CadToolIcon command="3DROTATE" size={12} />} label="3D Rot" active={activeCommand === '3DROTATE'} onClick={() => runCmd('3DROTATE')} />
                <MiniBtn icon={<CadToolIcon command="3DSCALE" size={12} />} label="3D Scale" active={activeCommand === '3DSCALE'} onClick={() => runCmd('3DSCALE')} />
              </div>
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="3DARRAY" size={12} />} label="3D Array" active={activeCommand === '3DARRAY'} onClick={() => runCmd('3DARRAY')} />
                <MiniBtn icon={<CadToolIcon command="3DMIRROR" size={12} />} label="3D Mirror" active={activeCommand === '3DMIRROR'} onClick={() => runCmd('3DMIRROR')} />
              </div>
            </div>
          ),
        },
        {
          id: '3d-export',
          title: '3D Mesh Export',
          expandedWidth: 140,
          collapsedWidth: 58,
          collapsedIcon: <CadToolIcon command="STLOUT" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<CadToolIcon command="STLOUT" size={22} />} label="STL Out" onClick={() => runCmd('STLOUT')} />
              <LargeBtn icon={<CadToolIcon command="OBJOUT" size={22} />} label="OBJ Out" onClick={() => runCmd('OBJOUT')} />
            </div>
          ),
        },
      ];
    }

    if (activeTab === 'Civil 3D') {
      const civilCfg = doc.settings.civil3dWorld;
      const terrainActive = civilCfg?.showTerrainSurface !== false;
      const corridorActive = civilCfg?.showCorridor3d !== false;
      return [
        {
          id: 'c3d-workspace',
          title: 'Workspace & Views',
          expandedWidth: 212,
          collapsedWidth: 66,
          collapsedIcon: <CadToolIcon command="WORKSPACE_WORLD3D" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn
                icon={<CadToolIcon command="WORKSPACE_WORLD3D" size={22} />}
                label="3D World"
                active={isWorld3dWorkspace}
                onClick={() => runCmd('WORKSPACE_WORLD3D')}
              />
              <LargeBtn
                icon={<CadToolIcon command="UI_MODE_SPLIT" size={22} />}
                label="Split"
                active={moduleMode === 'split'}
                onClick={() => onChangeModuleMode?.('split')}
              />
              <LargeBtn
                icon={<CadToolIcon command="UI_MODE_2D" size={22} />}
                label="2D Plan"
                active={moduleMode === '2d'}
                onClick={() => onChangeModuleMode?.('2d')}
              />
              <div className="flex flex-col justify-between py-0.5 pl-0.5">
                <MiniBtn icon={<CadToolIcon command="VPOINT3D" size={12} />} label="SW Iso" onClick={() => onRequestView3dPreset ? onRequestView3dPreset('sw_iso') : runCmd('VPOINT3D')} />
                <MiniBtn icon={<CadToolIcon command="VPOINT3D" size={12} />} label="Top View" onClick={() => onRequestView3dPreset ? onRequestView3dPreset('top') : runCmd('VPOINT3D')} />
              </div>
            </div>
          ),
        },
        {
          id: 'c3d-ground',
          title: 'Ground Data & Surfaces',
          expandedWidth: 236,
          collapsedWidth: 68,
          collapsedIcon: <CadToolIcon command="TIN_SURFACE" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn
                icon={<CadToolIcon command="COGOIMPORT" size={22} />}
                label="Points"
                active={activeCommand === 'COGOIMPORT'}
                onClick={() => runCmd('COGOIMPORT')}
              />
              <LargeBtn
                icon={<CadToolIcon command="TIN_SURFACE" size={22} />}
                label="TIN Surf"
                active={terrainActive && (doc.cogoPoints?.length || 0) >= 3}
                onClick={() => runCmd('TIN_SURFACE')}
              />
              <LargeBtn
                icon={<CadToolIcon command="SAMPLE_WORLD3D" size={22} />}
                label="3D Site"
                onClick={() => runCmd('SAMPLE_WORLD3D')}
              />
              <div className="flex flex-col justify-between py-0.5 pl-0.5">
                <MiniBtn icon={<CadToolIcon command="GEOGRAPHICLOCATION" size={12} />} label="Geo Coord" onClick={() => runCmd('GEOGRAPHICLOCATION')} />
                <MiniBtn icon={<CadToolIcon command="VISUALSTYLES" size={12} />} label="Styles" onClick={() => openSys('visualstyles', 'VISUALSTYLES')} />
              </div>
            </div>
          ),
        },
        {
          id: 'c3d-design',
          title: 'Create Design',
          expandedWidth: 256,
          collapsedWidth: 70,
          collapsedIcon: <CadToolIcon command="CIVILALIGNMENT" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn
                icon={<CadToolIcon command="CIVILALIGNMENT" size={22} />}
                label="Alignment"
                active={activeCommand === 'CIVILALIGNMENT'}
                onClick={() => runCmd('CIVILALIGNMENT')}
              />
              <LargeBtn
                icon={<CadToolIcon command="CIVILPROFILE" size={22} />}
                label="Profile"
                active={activeCommand === 'CIVILPROFILE'}
                onClick={() => runCmd('CIVILPROFILE')}
              />
              <LargeBtn
                icon={<CadToolIcon command="CORRIDOR_3D" size={22} />}
                label="Corridor"
                active={corridorActive && (doc.civilAlignments?.length || 0) > 0}
                onClick={() => runCmd('CORRIDOR_3D')}
              />
              <div className="flex flex-col justify-between py-0.5 pl-0.5">
                <MiniBtn icon={<CadToolIcon command="BOX" size={12} />} label="Pier Box" onClick={() => runCmd('BOX')} />
                <MiniBtn icon={<CadToolIcon command="CYLINDER" size={12} />} label="Column" onClick={() => runCmd('CYLINDER')} />
                <MiniBtn icon={<CadToolIcon command="EXTRUDE" size={12} />} label="Extrude" onClick={() => runCmd('EXTRUDE')} />
              </div>
            </div>
          ),
        },
        {
          id: 'c3d-palettes',
          title: 'Palettes & Analyze',
          expandedWidth: 234,
          collapsedWidth: 66,
          collapsedIcon: <CadToolIcon command="UI_PROPERTIES" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn
                icon={<CadToolIcon command="UI_DESIGN_CENTER" size={22} />}
                label="Toolspace"
                active={showRightPanels && activeRightTab === 'civil3d'}
                onClick={() => onTogglePanelTab('civil3d')}
              />
              <LargeBtn
                icon={<CadToolIcon command="UI_PROPERTIES" size={22} />}
                label="Properties"
                active={showRightPanels && activeRightTab === 'properties'}
                onClick={() => onTogglePanelTab('properties')}
              />
              <div className="flex flex-col justify-between py-0.5 pl-0.5">
                <MiniBtn icon={<CadToolIcon command="SECTIONPLANE" size={12} />} label="Section" active={Boolean(doc.settings.sectionPlane3d?.enabled)} onClick={() => runCmd('SECTIONPLANE')} />
                <MiniBtn icon={<CadToolIcon command="DIST" size={12} />} label="Measure" onClick={() => runCmd('DIST')} />
                <MiniBtn icon={<CadToolIcon command="LAYER" size={12} />} label="Layers" active={showRightPanels && activeRightTab === 'layers'} onClick={() => onTogglePanelTab('layers')} />
              </div>
            </div>
          ),
        },
      ];
    }

    if (activeTab === 'Express Tools') {
      return [
      {
        id: 'exp-blocks',
        title: 'Blocks & Burst',
        expandedWidth: 214,
        collapsedWidth: 56,
        collapsedIcon: <CadToolIcon command="BURST" size={22} />,
        renderContent: () => (
          <div className="flex items-stretch gap-0.5 h-full">
            <LargeBtn icon={<CadToolIcon command="BURST" size={23} />} label="Burst" active={activeCommand === 'BURST'} onClick={() => runCmd('BURST')} />
            <LargeBtn icon={<CadToolIcon command="EXPLODE" size={23} />} label="Explode" active={activeCommand === 'EXPLODE'} onClick={() => runCmd('EXPLODE')} />
            <SplitLargeBtn
              icon={<CadToolIcon command="INSERT" size={22} />}
              label="Insert"
              active={activeCommand === 'INSERT'}
              menuOpen={openMenu?.id === 'exp-ins-blk'}
              onClick={() => runCmd('INSERT')}
              onToggleMenu={(el) => toggleMenu('exp-ins-blk', el, renderInsertBlockMenu, 210)}
            />
            <div className="flex flex-col justify-between py-0.5">
              <MiniBtn icon={<CadToolIcon command="BLOCK" size={12} />} label="Make Blk" active={activeCommand === 'BLOCK'} onClick={() => runCmd('BLOCK')} />
              <MiniBtn icon={<CadToolIcon command="BEDIT" size={12} />} label="Block Edit" onClick={() => openSys('bedit', 'BEDIT')} />
            </div>
          </div>
        ),
      },
      {
        id: 'exp-text',
        title: 'Express Text',
        expandedWidth: 236,
        collapsedWidth: 54,
        collapsedIcon: <CadToolIcon command="ARCTEXT" size={22} />,
        renderContent: () => (
          <div className="flex items-stretch gap-0.5 h-full">
            <LargeBtn icon={<CadToolIcon command="ARCTEXT" size={23} />} label="ArcText" active={activeCommand === 'ARCTEXT'} onClick={() => runCmd('ARCTEXT')} />
            <LargeBtn icon={<CadToolIcon command="TCOUNT" size={23} />} label="TCount" active={activeCommand === 'TCOUNT'} onClick={() => runCmd('TCOUNT')} />
            <div className="flex flex-col justify-between py-0.5">
              <MiniBtn icon={<CadToolIcon command="TXTEXP" size={12} />} label="TxtExplode" active={activeCommand === 'TXTEXP'} onClick={() => runCmd('TXTEXP')} />
              <MiniBtn icon={<CadToolIcon command="TEXT" size={12} />} label="Text" active={activeCommand === 'TEXT'} onClick={() => runCmd('TEXT')} />
              <MiniBtn icon={<CadToolIcon command="FIND" size={12} />} label="Find" onClick={onOpenFind} />
            </div>
          </div>
        ),
      },
      {
        id: 'exp-modify',
        title: 'Modify & Draw',
        expandedWidth: 214,
        collapsedWidth: 58,
        collapsedIcon: <CadToolIcon command="BREAKLINE" size={22} />,
        renderContent: () => (
          <div className="flex items-stretch gap-0.5 h-full">
            <LargeBtn icon={<CadToolIcon command="BREAKLINE" size={23} />} label="Breakline" active={activeCommand === 'BREAKLINE'} onClick={() => runCmd('BREAKLINE')} />
            <div className="flex flex-col justify-between py-0.5">
              <MiniBtn icon={<CadToolIcon command="MOVE" size={12} />} label="Move" active={activeCommand === 'MOVE'} onClick={() => runCmd('MOVE')} />
              <MiniBtn icon={<CadToolIcon command="STRETCH" size={12} />} label="Stretch" active={activeCommand === 'STRETCH'} onClick={() => runCmd('STRETCH')} />
              <MiniBtn icon={<CadToolIcon command="ARRAYPATH" size={12} />} label="PathArr" active={activeCommand === 'ARRAYPATH'} onClick={() => runCmd('ARRAYPATH')} />
            </div>
            <div className="flex flex-col justify-between py-0.5">
              <MiniBtn icon={<CadToolIcon command="CHSPACE" size={12} />} label="ChSpace" active={activeCommand === 'CHSPACE'} onClick={() => runCmd('CHSPACE')} />
              <MiniBtn icon={<CadToolIcon command="FLATTEN" size={12} />} label="Flatten" active={activeCommand === 'FLATTEN'} onClick={() => runCmd('FLATTEN')} />
              <MiniBtn icon={<CadToolIcon command="BREAKATPOINT" size={12} />} label="BrkPt" active={activeCommand === 'BREAKATPOINT'} onClick={() => runCmd('BREAKATPOINT')} />
            </div>
          </div>
        ),
      },
      {
        id: 'exp-select',
        title: 'Selection & Layout',
        expandedWidth: 274,
        collapsedWidth: 70,
        collapsedIcon: <CadToolIcon command="QSELECT" size={22} />,
        renderContent: () => (
          <div className="flex items-stretch gap-0.5 h-full">
            <LargeBtn icon={<CadToolIcon command="QSELECT" size={22} />} label="Quick Sel" onClick={() => runCmd('QSELECT')} />
            <LargeBtn icon={<CadToolIcon command="FILTER" size={22} />} label="Filter" onClick={() => runCmd('FILTER')} />
            <div className="flex flex-col justify-between py-0.5">
              <MiniBtn icon={<CadToolIcon command="FENCE" size={12} />} label="Fence" active={activeCommand === 'FENCE'} onClick={() => runCmd('FENCE')} />
              <MiniBtn icon={<CadToolIcon command="WPOLYGON" size={12} />} label="WPoly" active={activeCommand === 'WPOLYGON'} onClick={() => runCmd('WPOLYGON')} />
              <MiniBtn icon={<CadToolIcon command="CPOLYGON" size={12} />} label="CPoly" active={activeCommand === 'CPOLYGON'} onClick={() => runCmd('CPOLYGON')} />
            </div>
            <div className="flex flex-col justify-between py-0.5">
              <MiniBtn icon={<CadToolIcon command="SELECTSIMILAR" size={12} />} label="Similar" active={activeCommand === 'SELECTSIMILAR'} onClick={() => runCmd('SELECTSIMILAR')} />
              <MiniBtn icon={<CadToolIcon command="SELECTPREV" size={12} />} label="Previous" onClick={() => runCmd('SELECTPREV')} />
              <MiniBtn icon={<CadToolIcon command="INVERTSELECT" size={12} />} label="Invert" onClick={() => runCmd('INVERTSELECT')} />
            </div>
            <div className="flex flex-col justify-between py-0.5">
              <MiniBtn icon={<CadToolIcon command="ISOLATEOBJECTS" size={12} />} label="Isolate" onClick={() => runCmd('ISOLATEOBJECTS')} />
              <MiniBtn icon={<CadToolIcon command="VPORTS" size={12} />} label="Multi-VP" onClick={() => (onOpenMultiViewport ? onOpenMultiViewport() : runCmd('VPORTS'))} />
              <MiniBtn icon={<CadToolIcon command="UI_MODEL_PAPER" size={12} />} label="Space" onClick={onToggleModelPaper} />
            </div>
          </div>
        ),
      },
      {
        id: 'exp-tools',
        title: 'Tools',
        expandedWidth: 234,
        collapsedWidth: 56,
        collapsedIcon: <CadToolIcon command="OVERKILL" size={22} />,
        renderContent: () => (
          <div className="flex items-stretch gap-0.5 h-full">
            <LargeBtn icon={<CadToolIcon command="OVERKILL" size={23} />} label="Overkill" onClick={() => runCmd('OVERKILL')} />
            <LargeBtn icon={<CadToolIcon command="CALIBRATE" size={23} />} label="Calibrate" active={activeCommand === 'CALIBRATE'} onClick={() => runCmd('CALIBRATE')} />
            <LargeBtn icon={<CadToolIcon command="MATCHPROP" size={23} />} label="Match Prop" active={activeCommand === 'MATCHPROP'} onClick={() => runCmd('MATCHPROP')} />
            <div className="flex flex-col justify-between py-0.5">
              <MiniBtn icon={<CadToolIcon command="SETBYLAYER" size={12} />} label="ByLayer" active={activeCommand === 'SETBYLAYER'} onClick={() => runCmd('SETBYLAYER')} />
              <MiniBtn icon={<CadToolIcon command="OPTIONS" size={12} />} label="Options" onClick={() => onOpenModal('settings')} />
            </div>
          </div>
        ),
      },
      ];
    }

    if (activeTab === 'Parametric') {
      return [
        {
          id: 'par-geometric',
          title: 'Geometric Constraints',
          expandedWidth: 372,
          collapsedWidth: 74,
          collapsedIcon: <CadToolIcon command="GCAUTOCONSTRAIN" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<CadToolIcon command="GCAUTOCONSTRAIN" size={23} />} label="AutoConst" active={activeCommand === 'GCAUTOCONSTRAIN'} onClick={() => runCmd('GCAUTOCONSTRAIN')} />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="GCCOINCIDENT" size={12} />} label="Coincident" active={activeCommand === 'GCCOINCIDENT'} onClick={() => runCmd('GCCOINCIDENT')} />
                <MiniBtn icon={<CadToolIcon command="GCPARALLEL" size={12} />} label="Parallel" active={activeCommand === 'GCPARALLEL'} onClick={() => runCmd('GCPARALLEL')} />
                <MiniBtn icon={<CadToolIcon command="GCPERPENDICULAR" size={12} />} label="Perp" active={activeCommand === 'GCPERPENDICULAR'} onClick={() => runCmd('GCPERPENDICULAR')} />
              </div>
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="GCTANGENT" size={12} />} label="Tangent" active={activeCommand === 'GCTANGENT'} onClick={() => runCmd('GCTANGENT')} />
                <MiniBtn icon={<CadToolIcon command="GCCONCENTRIC" size={12} />} label="Concentric" active={activeCommand === 'GCCONCENTRIC'} onClick={() => runCmd('GCCONCENTRIC')} />
                <MiniBtn icon={<CadToolIcon command="GCSYMMETRIC" size={12} />} label="Symmetric" active={activeCommand === 'GCSYMMETRIC'} onClick={() => runCmd('GCSYMMETRIC')} />
              </div>
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="GCEQUAL" size={12} />} label="Equal" active={activeCommand === 'GCEQUAL'} onClick={() => runCmd('GCEQUAL')} />
                <MiniBtn icon={<CadToolIcon command="GCHORIZONTAL" size={12} />} label="Horiz" active={activeCommand === 'GCHORIZONTAL'} onClick={() => runCmd('GCHORIZONTAL')} />
                <MiniBtn icon={<CadToolIcon command="GCVERTICAL" size={12} />} label="Vert" active={activeCommand === 'GCVERTICAL'} onClick={() => runCmd('GCVERTICAL')} />
              </div>
              <LargeBtn icon={<CadToolIcon command="GCFIX" size={23} />} label="Fix Anchor" active={activeCommand === 'GCFIX'} onClick={() => runCmd('GCFIX')} />
            </div>
          ),
        },
        {
          id: 'par-dimensional',
          title: 'Dimensional Constraints',
          expandedWidth: 230,
          collapsedWidth: 68,
          collapsedIcon: <CadToolIcon command="DCLINEAR" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<CadToolIcon command="DCLINEAR" size={23} />} label="Linear" active={activeCommand === 'DCLINEAR'} onClick={() => runCmd('DCLINEAR')} />
              <LargeBtn icon={<CadToolIcon command="DCALIGNED" size={23} />} label="Aligned" active={activeCommand === 'DCALIGNED'} onClick={() => runCmd('DCALIGNED')} />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="DCRADIUS" size={12} />} label="Radius" active={activeCommand === 'DCRADIUS'} onClick={() => runCmd('DCRADIUS')} />
                <MiniBtn icon={<CadToolIcon command="DCANGULAR" size={12} />} label="Angular" active={activeCommand === 'DCANGULAR'} onClick={() => runCmd('DCANGULAR')} />
              </div>
            </div>
          ),
        },
        {
          id: 'par-manage',
          title: 'Manage & Expressions',
          expandedWidth: 186,
          collapsedWidth: 64,
          collapsedIcon: <CadToolIcon command="PARAMETERS" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<CadToolIcon command="PARAMETERS" size={23} />} label="Parameters" active={activeCommand === 'PARAMETERS'} onClick={() => runCmd('PARAMETERS')} />
              <LargeBtn icon={<CadToolIcon command="DELCON" size={23} />} label="Delete Con" active={activeCommand === 'DELCON'} onClick={() => runCmd('DELCON')} />
            </div>
          ),
        },
      ];
    }

    if (activeTab === 'Output') {
      return [
        {
          id: 'out-plot',
          title: 'Batch Publish & Plot',
          expandedWidth: 268,
          collapsedWidth: 68,
          collapsedIcon: <CadToolIcon command="PUBLISH" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<CadToolIcon command="PUBLISH" size={23} />} label="Batch PDF" active={activeCommand === 'PUBLISH'} onClick={() => runCmd('PUBLISH')} />
              <LargeBtn icon={<CadToolIcon command="PRINT" size={23} />} label="Plot" onClick={() => onFileAction('print')} />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="PAGESETUP" size={12} />} label="Page Setup" onClick={() => onOpenModal('pagesetup')} />
                <MiniBtn icon={<CadToolIcon command="NEWLAYOUT" size={12} />} label="New Layout" onClick={() => runCmd('NEWLAYOUT')} />
                <MiniBtn icon={<CadToolIcon command="VPORTS" size={12} />} label="Multi-VP" onClick={() => (onOpenMultiViewport ? onOpenMultiViewport() : runCmd('VPORTS'))} />
              </div>
            </div>
          ),
        },
        {
          id: 'out-civil',
          title: 'Civil & Railway Engineering',
          expandedWidth: 244,
          collapsedWidth: 74,
          collapsedIcon: <CadToolIcon command="CIVILALIGNMENT" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<CadToolIcon command="COGOIMPORT" size={23} />} label="COGO CSV" active={activeCommand === 'COGOIMPORT'} onClick={() => runCmd('COGOIMPORT')} />
              <LargeBtn icon={<CadToolIcon command="CIVILALIGNMENT" size={23} />} label="Alignment" active={activeCommand === 'CIVILALIGNMENT'} onClick={() => runCmd('CIVILALIGNMENT')} />
              <LargeBtn icon={<CadToolIcon command="CIVILPROFILE" size={23} />} label="Profile" active={activeCommand === 'CIVILPROFILE'} onClick={() => runCmd('CIVILPROFILE')} />
            </div>
          ),
        },
      ];
    }

    if (activeTab === 'Collaborate') {
      return [
        {
          id: 'col-cloud',
          title: 'Cloud Sync & Team Share',
          expandedWidth: 210,
          collapsedWidth: 68,
          collapsedIcon: <CadToolIcon command="CLOUDSYNC" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<CadToolIcon command="CLOUDSYNC" size={23} />} label="Cloud Sync" active={activeCommand === 'CLOUDSYNC'} onClick={() => runCmd('CLOUDSYNC')} />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="PUBLISH" size={12} />} label="Share PDF" onClick={() => runCmd('PUBLISH')} />
                <MiniBtn icon={<CadToolIcon command="CHECKSTANDARDS" size={12} />} label="Standards" onClick={() => openSys('checkstandards', 'CHECKSTANDARDS')} />
              </div>
            </div>
          ),
        },
        {
          id: 'col-review',
          title: 'Markup & Audit',
          expandedWidth: 224,
          collapsedWidth: 66,
          collapsedIcon: <CadToolIcon command="REVCLOUD" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<CadToolIcon command="REVCLOUD" size={23} />} label="RevCloud" active={activeCommand === 'REVCLOUD'} onClick={() => runCmd('REVCLOUD')} />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="MARKUP_CALLOUT" size={12} />} label="Callout" active={activeCommand === 'MARKUP_CALLOUT'} onClick={() => runCmd('MARKUP_CALLOUT')} />
                <MiniBtn icon={<CadToolIcon command="MARKUP_STAMP" size={12} />} label="Stamp" active={activeCommand === 'MARKUP_STAMP'} onClick={() => runCmd('MARKUP_STAMP')} />
              </div>
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="AUDIT" size={12} />} label="Audit" onClick={() => runCmd('AUDIT')} />
                <MiniBtn icon={<CadToolIcon command="OVERKILL" size={12} />} label="Overkill" onClick={() => runCmd('OVERKILL')} />
              </div>
            </div>
          ),
        },
      ];
    }

    if (activeTab === 'Layout') {
      const fireLay = (a: LayoutRibbonAction, fallbackCmd?: CadCommandId) => {
        if (onLayoutAction) onLayoutAction(a);
        else if (fallbackCmd) runCmd(fallbackCmd);
        closeAllMenus();
      };
      const anyLocked = Boolean(activeLayout?.viewports.some((v) => v.locked));
      const anyClipped = Boolean(activeLayout?.viewports.some((v) => v.clipPolygon && v.clipPolygon.length >= 3));
      const autoUpdateOn = activeLayout?.autoUpdateViews !== false;
      const layoutStandard = activeLayout?.standardScaleLabel || doc.settings.annoScale || 'Metric50';

      const renderViewportSharedPanel = (idPrefix: string): RibbonPanelDef => ({
        id: `${idPrefix}-viewports`,
        title: 'Layout Viewports',
        expandedWidth: 162,
        collapsedWidth: 66,
        collapsedIcon: <CadToolIcon command="VPORTS" size={22} />,
        renderContent: () => (
          <div className="flex items-stretch gap-0.5 h-full">
            <LargeBtn
              icon={<CadToolIcon command="VPORTS" size={23} />}
              label="Insert View"
              onClick={() => fireLay({ type: 'insert_view' }, 'VPORTS')}
            />
            <div className="flex flex-col justify-between py-0.5">
              <SplitMiniBtn
                icon={<CadToolIcon command="MVIEW" size={12} />}
                label="Rectangular"
                active={activeCommand === 'MVIEW'}
                menuOpen={openMenu?.id === `${idPrefix}-vp-rect`}
                onClick={() => runCmd('MVIEW')}
                onToggleMenu={(el) =>
                  toggleMenu(
                    `${idPrefix}-vp-rect`,
                    el,
                    () => (
                      <>
                        <DropdownSection label="Create Viewport" />
                        <DropdownItem
                          icon={<CadToolIcon command="MVIEW" size={12} />}
                          label="Rectangular (Pick 2 Corners)"
                          hint="MV"
                          onClick={() => runCmd('MVIEW')}
                        />
                        <DropdownItem
                          icon={<CadToolIcon command="VPORTS" size={12} />}
                          label="Multi-Viewport Arrangements..."
                          hint="VPORTS"
                          onClick={() => fireLay({ type: 'insert_view' }, 'VPORTS')}
                        />
                        <DropdownDivider />
                        <DropdownItem
                          icon={<CadToolIcon command="MSPACE" size={12} />}
                          label="Enter Active Viewport (MSPACE)"
                          onClick={() => runCmd('MSPACE')}
                        />
                        <DropdownItem
                          icon={<CadToolIcon command="PSPACE" size={12} />}
                          label="Return to Paper Space (PSPACE)"
                          onClick={() => runCmd('PSPACE')}
                        />
                        <DropdownItem
                          icon={<CadToolIcon command="VPMAX" size={12} />}
                          label="Maximize Viewport (VPMAX)"
                          onClick={() => runCmd('VPMAX')}
                        />
                        <DropdownItem
                          icon={<CadToolIcon command="VPMIN" size={12} />}
                          label="Restore Viewport (VPMIN)"
                          onClick={() => runCmd('VPMIN')}
                        />
                      </>
                    ),
                    220
                  )
                }
              />
              <SplitMiniBtn
                icon={<CadToolIcon command="VPCLIP" size={12} />}
                label="Clip"
                active={anyClipped}
                menuOpen={openMenu?.id === `${idPrefix}-vp-clip`}
                onClick={() => fireLay({ type: 'clip_viewport', shape: anyClipped ? 'clear' : 'octagonal' }, 'VPCLIP')}
                onToggleMenu={(el) =>
                  toggleMenu(
                    `${idPrefix}-vp-clip`,
                    el,
                    () => (
                      <>
                        <DropdownSection label="Viewport Clip Boundary" />
                        <DropdownItem
                          icon={<CadToolIcon command="VPCLIP" size={12} />}
                          label="Circular / Elliptical Clip"
                          onClick={() => fireLay({ type: 'clip_viewport', shape: 'octagonal' })}
                        />
                        <DropdownItem
                          icon={<CadToolIcon command="VPCLIP" size={12} />}
                          label="Chamfered Polygon Clip"
                          onClick={() => fireLay({ type: 'clip_viewport', shape: 'chamfer' })}
                        />
                        <DropdownDivider />
                        <DropdownItem
                          label="Delete Clip Boundary (Reset)"
                          onClick={() => fireLay({ type: 'clip_viewport', shape: 'clear' })}
                        />
                      </>
                    ),
                    210
                  )
                }
              />
              <SplitMiniBtn
                icon={<CadToolIcon command="VPLOCK" size={12} />}
                label="Lock"
                active={anyLocked}
                menuOpen={openMenu?.id === `${idPrefix}-vp-lock`}
                onClick={() => fireLay({ type: 'lock_viewport', mode: 'toggle' }, 'VPLOCK')}
                onToggleMenu={(el) =>
                  toggleMenu(
                    `${idPrefix}-vp-lock`,
                    el,
                    () => (
                      <>
                        <DropdownSection label="Viewport Display Lock" />
                        <DropdownItem
                          icon={<CadToolIcon command="VPLOCK" size={12} />}
                          label="Toggle Selected Viewport Lock"
                          hint="VPLOCK"
                          onClick={() => fireLay({ type: 'lock_viewport', mode: 'toggle' })}
                        />
                        <DropdownItem
                          label="Lock All Viewports"
                          onClick={() => fireLay({ type: 'lock_viewport', mode: 'lock_all' })}
                        />
                        <DropdownItem
                          label="Unlock All Viewports"
                          onClick={() => fireLay({ type: 'lock_viewport', mode: 'unlock_all' })}
                        />
                      </>
                    ),
                    205
                  )
                }
              />
            </div>
          </div>
        ),
      });

      return [
        {
          id: 'lay-layout',
          title: 'Layout',
          expandedWidth: 112,
          collapsedWidth: 54,
          collapsedIcon: <CadToolIcon command="NEWLAYOUT" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <SplitLargeBtn
                icon={<CadToolIcon command="NEWLAYOUT" size={23} />}
                label="New"
                menuOpen={openMenu?.id === 'lay-new-menu'}
                onClick={() => fireLay({ type: 'new_layout' }, 'NEWLAYOUT')}
                onToggleMenu={(el) =>
                  toggleMenu(
                    'lay-new-menu',
                    el,
                    () => (
                      <>
                        <DropdownSection label="Layout Management" />
                        <DropdownItem
                          icon={<CadToolIcon command="NEWLAYOUT" size={12} />}
                          label="New Paper Layout"
                          onClick={() => fireLay({ type: 'new_layout' }, 'NEWLAYOUT')}
                        />
                        <DropdownItem
                          icon={<CadToolIcon command="PAGESETUP" size={12} />}
                          label="Page Setup Manager..."
                          onClick={() => fireLay({ type: 'page_setup' }, 'PAGESETUP')}
                        />
                        <DropdownDivider />
                        <DropdownItem
                          icon={<CadToolIcon command="UI_MODEL_PAPER" size={12} />}
                          label="Switch to Model Space"
                          onClick={onToggleModelPaper}
                        />
                      </>
                    ),
                    195
                  )
                }
              />
              <LargeBtn
                icon={<CadToolIcon command="PAGESETUP" size={23} />}
                label="Page Setup"
                onClick={() => fireLay({ type: 'page_setup' }, 'PAGESETUP')}
              />
            </div>
          ),
        },
        renderViewportSharedPanel('lay'),
        {
          id: 'lay-create-view',
          title: 'Create View',
          expandedWidth: 196,
          collapsedWidth: 64,
          collapsedIcon: <CadToolIcon command="VIEWBASE" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <SplitLargeBtn
                icon={<CadToolIcon command="VIEWBASE" size={23} />}
                label="Base"
                menuOpen={openMenu?.id === 'lay-base-menu'}
                onClick={() => fireLay({ type: 'create_view', kind: 'base' }, 'VIEWBASE')}
                onToggleMenu={(el) =>
                  toggleMenu(
                    'lay-base-menu',
                    el,
                    () => (
                      <>
                        <DropdownSection label="Base Drawing View" />
                        <DropdownItem
                          icon={<CadToolIcon command="VIEWBASE" size={12} />}
                          label="From Model Space"
                          hint="VIEWBASE"
                          onClick={() => fireLay({ type: 'create_view', kind: 'base' }, 'VIEWBASE')}
                        />
                        <DropdownItem
                          icon={<CadToolIcon command="3DPLAN" size={12} />}
                          label="Switch to 3D Modeling"
                          onClick={() => {
                            onChangeModuleMode?.('3d');
                            onChangeTab('3D Modeling');
                          }}
                        />
                      </>
                    ),
                    195
                  )
                }
              />
              <LargeBtn
                icon={<CadToolIcon command="VIEWPROJ" size={23} />}
                label="Projected"
                onClick={() => fireLay({ type: 'create_view', kind: 'projected' }, 'VIEWPROJ')}
              />
              <LargeBtn
                icon={<CadToolIcon command="VIEWSECTION" size={23} />}
                label="Section"
                onClick={() => fireLay({ type: 'create_view', kind: 'section' }, 'VIEWSECTION')}
              />
              <LargeBtn
                icon={<CadToolIcon command="VIEWDETAIL" size={23} />}
                label="Detail"
                onClick={() => fireLay({ type: 'create_view', kind: 'detail' }, 'VIEWDETAIL')}
              />
            </div>
          ),
        },
        {
          id: 'lay-modify-view',
          title: 'Modify View',
          expandedWidth: 186,
          collapsedWidth: 60,
          collapsedIcon: <CadToolIcon command="UI_EDIT_VIEW" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn
                icon={<CadToolIcon command="UI_EDIT_VIEW" size={23} />}
                label="Edit View"
                onClick={() => fireLay({ type: 'edit_view' }, 'MSPACE')}
              />
              <LargeBtn
                icon={<CadToolIcon command="UI_EDIT_COMPONENTS" size={23} />}
                label="Components"
                onClick={() => onTogglePanelTab('properties')}
              />
              <LargeBtn
                icon={<CadToolIcon command="UI_SYMBOL_SKETCH" size={23} />}
                label="Symbol Sketch"
                active={activeCommand === 'REVCLOUD'}
                onClick={() => runCmd('REVCLOUD')}
              />
            </div>
          ),
        },
        {
          id: 'lay-update',
          title: 'Update',
          expandedWidth: 118,
          collapsedWidth: 56,
          collapsedIcon: <CadToolIcon command="VIEWUPDATE" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn
                icon={<CadToolIcon command="UI_AUTO_UPDATE" size={23} />}
                label="Auto Update"
                active={autoUpdateOn}
                onClick={() => fireLay({ type: 'toggle_auto_update' })}
              />
              <SplitLargeBtn
                icon={<CadToolIcon command="VIEWUPDATE" size={23} />}
                label="Update View"
                menuOpen={openMenu?.id === 'lay-update-menu'}
                onClick={() => fireLay({ type: 'update_views' }, 'VIEWUPDATE')}
                onToggleMenu={(el) =>
                  toggleMenu(
                    'lay-update-menu',
                    el,
                    () => (
                      <>
                        <DropdownSection label="Refresh Layout Views" />
                        <DropdownItem
                          icon={<CadToolIcon command="VIEWUPDATE" size={12} />}
                          label="Update All Views"
                          hint="VIEWUPDATE"
                          onClick={() => fireLay({ type: 'update_views' }, 'VIEWUPDATE')}
                        />
                        <DropdownItem
                          label={autoUpdateOn ? 'Disable Auto Update' : 'Enable Auto Update'}
                          checked={autoUpdateOn}
                          onClick={() => fireLay({ type: 'toggle_auto_update' })}
                        />
                      </>
                    ),
                    190
                  )
                }
              />
            </div>
          ),
        },
        {
          id: 'lay-styles',
          title: 'Styles and Standards',
          expandedWidth: 138,
          collapsedWidth: 66,
          collapsedIcon: <CadToolIcon command="DIMSTYLE" size={22} />,
          renderContent: () => (
            <div className="flex flex-col justify-center gap-1 px-0.5 h-full min-w-[122px]">
              <button
                type="button"
                data-keep-popover="true"
                onClick={(e) => toggleMenu('lay-std-1', e.currentTarget, renderAnnoScaleMenu, 170)}
                className="flex items-center justify-between gap-1 px-1.5 h-[22px] rounded-xs border border-[#4a5464] bg-[#252b35] hover:bg-[#313846] text-[10.5px] text-[#e2e8f0]"
              >
                <span className="truncate">{layoutStandard}</span>
                <ChevronDown size={10} className="text-[#94a3b8] shrink-0" />
              </button>
              <button
                type="button"
                data-keep-popover="true"
                onClick={(e) =>
                  toggleMenu(
                    'lay-std-2',
                    e.currentTarget,
                    () => (
                      <>
                        <DropdownSection label="Drafting Standard" />
                        {['Metric50', 'Metric100', 'ISO-25', 'Architectural'].map((std) => (
                          <DropdownItem
                            key={std}
                            label={std}
                            checked={layoutStandard === std}
                            onClick={() => fireLay({ type: 'set_layout_standard', standard: std })}
                          />
                        ))}
                        <DropdownDivider />
                        <DropdownItem
                          icon={<CadToolIcon command="DIMSTYLE" size={12} />}
                          label="Dimension Style Manager..."
                          onClick={() => {
                            onOpenModal('dimstyle');
                            closeAllMenus();
                          }}
                        />
                      </>
                    ),
                    185
                  )
                }
                className="flex items-center justify-between gap-1 px-1.5 h-[22px] rounded-xs border border-[#4a5464] bg-[#252b35] hover:bg-[#313846] text-[10.5px] text-[#e2e8f0]"
              >
                <span className="truncate">{activeDimStyle?.name || 'Metric50'}</span>
                <ChevronDown size={10} className="text-[#94a3b8] shrink-0" />
              </button>
            </div>
          ),
        },
      ];
    }

    if (activeTab === 'Layout Tools') {
      const fireLay = (a: LayoutRibbonAction, fallbackCmd?: CadCommandId) => {
        if (onLayoutAction) onLayoutAction(a);
        else if (fallbackCmd) runCmd(fallbackCmd);
        closeAllMenus();
      };
      const anyLocked = Boolean(activeLayout?.viewports.some((v) => v.locked));
      const anyClipped = Boolean(activeLayout?.viewports.some((v) => v.clipPolygon && v.clipPolygon.length >= 3));
      const mapActive = Boolean(primaryVp && primaryVp.mapMode && primaryVp.mapMode !== 'off');
      const refGridActive = Boolean(primaryVp?.showCoordGrid);

      return [
        {
          id: 'lt-viewports',
          title: 'Layout Viewports',
          expandedWidth: 162,
          collapsedWidth: 66,
          collapsedIcon: <CadToolIcon command="VPORTS" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn
                icon={<CadToolIcon command="VPORTS" size={23} />}
                label="Insert View"
                onClick={() => fireLay({ type: 'insert_view' }, 'VPORTS')}
              />
              <div className="flex flex-col justify-between py-0.5">
                <SplitMiniBtn
                  icon={<CadToolIcon command="MVIEW" size={12} />}
                  label="Rectangular"
                  active={activeCommand === 'MVIEW'}
                  menuOpen={openMenu?.id === 'lt-vp-rect'}
                  onClick={() => runCmd('MVIEW')}
                  onToggleMenu={(el) =>
                    toggleMenu(
                      'lt-vp-rect',
                      el,
                      () => (
                        <>
                          <DropdownSection label="Create Viewport" />
                          <DropdownItem
                            icon={<CadToolIcon command="MVIEW" size={12} />}
                            label="Rectangular (Pick 2 Corners)"
                            onClick={() => runCmd('MVIEW')}
                          />
                          <DropdownItem
                            icon={<CadToolIcon command="VPORTS" size={12} />}
                            label="Multi-Viewport Builder..."
                            onClick={() => fireLay({ type: 'insert_view' }, 'VPORTS')}
                          />
                        </>
                      ),
                      205
                    )
                  }
                />
                <SplitMiniBtn
                  icon={<CadToolIcon command="VPCLIP" size={12} />}
                  label="Clip"
                  active={anyClipped}
                  menuOpen={openMenu?.id === 'lt-vp-clip'}
                  onClick={() => fireLay({ type: 'clip_viewport', shape: anyClipped ? 'clear' : 'octagonal' })}
                  onToggleMenu={(el) =>
                    toggleMenu(
                      'lt-vp-clip',
                      el,
                      () => (
                        <>
                          <DropdownSection label="Clip Viewport" />
                          <DropdownItem
                            label="Circular / Elliptical Clip"
                            onClick={() => fireLay({ type: 'clip_viewport', shape: 'octagonal' })}
                          />
                          <DropdownItem
                            label="Chamfered Clip"
                            onClick={() => fireLay({ type: 'clip_viewport', shape: 'chamfer' })}
                          />
                          <DropdownDivider />
                          <DropdownItem
                            label="Reset Clip Boundary"
                            onClick={() => fireLay({ type: 'clip_viewport', shape: 'clear' })}
                          />
                        </>
                      ),
                      190
                    )
                  }
                />
                <SplitMiniBtn
                  icon={<CadToolIcon command="VPLOCK" size={12} />}
                  label="Lock"
                  active={anyLocked}
                  menuOpen={openMenu?.id === 'lt-vp-lock'}
                  onClick={() => fireLay({ type: 'lock_viewport', mode: 'toggle' })}
                  onToggleMenu={(el) =>
                    toggleMenu(
                      'lt-vp-lock',
                      el,
                      () => (
                        <>
                          <DropdownSection label="Viewport Lock" />
                          <DropdownItem
                            label="Toggle Active / Primary Lock"
                            onClick={() => fireLay({ type: 'lock_viewport', mode: 'toggle' })}
                          />
                          <DropdownItem
                            label="Lock All Viewports"
                            onClick={() => fireLay({ type: 'lock_viewport', mode: 'lock_all' })}
                          />
                          <DropdownItem
                            label="Unlock All Viewports"
                            onClick={() => fireLay({ type: 'lock_viewport', mode: 'unlock_all' })}
                          />
                        </>
                      ),
                      195
                    )
                  }
                />
              </div>
            </div>
          ),
        },
        {
          id: 'lt-map-viewport',
          title: 'Map Viewport',
          expandedWidth: 186,
          collapsedWidth: 64,
          collapsedIcon: <CadToolIcon command="UI_DISPLAY_MAPS" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <SplitLargeBtn
                icon={<CadToolIcon command="UI_DISPLAY_MAPS" size={23} />}
                label="Display Maps"
                active={mapActive}
                menuOpen={openMenu?.id === 'lt-maps-menu'}
                onClick={() =>
                  fireLay({
                    type: 'set_map_mode',
                    mode: mapActive ? 'off' : 'survey_grid',
                  })
                }
                onToggleMenu={(el) =>
                  toggleMenu(
                    'lt-maps-menu',
                    el,
                    () => (
                      <>
                        <DropdownSection label="Viewport Map Underlay" />
                        {(
                          [
                            { id: 'aerial' as const, label: 'Map Aerial Grid' },
                            { id: 'roads' as const, label: 'Map Road Grid' },
                            { id: 'hybrid' as const, label: 'Map Hybrid Grid' },
                            { id: 'survey_grid' as const, label: 'Survey Coordinate Grid' },
                            { id: 'off' as const, label: 'Map Off' },
                          ]
                        ).map((m) => (
                          <DropdownItem
                            key={m.id}
                            label={m.label}
                            checked={(primaryVp?.mapMode || 'off') === m.id}
                            onClick={() => fireLay({ type: 'set_map_mode', mode: m.id })}
                          />
                        ))}
                      </>
                    ),
                    195
                  )
                }
              />
              <LargeBtn
                icon={<CadToolIcon command="UI_LAYER_VISIBILITY" size={23} />}
                label="Layer Vis"
                onClick={() => onTogglePanelTab('layers')}
              />
              <LargeBtn
                icon={<CadToolIcon command="UI_REFERENCE_SYSTEM" size={23} />}
                label="Ref System"
                active={refGridActive}
                onClick={() => fireLay({ type: 'toggle_coord_grid' })}
              />
            </div>
          ),
        },
        {
          id: 'lt-layout-elements',
          title: 'Layout Elements',
          expandedWidth: 186,
          collapsedWidth: 64,
          collapsedIcon: <CadToolIcon command="NORTHARROW" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <SplitLargeBtn
                icon={<CadToolIcon command="LEGEND" size={23} />}
                label="Legend"
                menuOpen={openMenu?.id === 'lt-legend-menu'}
                onClick={() => fireLay({ type: 'insert_legend', mode: 'layers' }, 'LEGEND')}
                onToggleMenu={(el) =>
                  toggleMenu(
                    'lt-legend-menu',
                    el,
                    () => (
                      <>
                        <DropdownSection label="Insert CAD Legend Table" />
                        <DropdownItem
                          icon={<CadToolIcon command="LEGEND" size={12} />}
                          label="Layer Legend Table"
                          onClick={() => fireLay({ type: 'insert_legend', mode: 'layers' }, 'LEGEND')}
                        />
                        <DropdownItem
                          icon={<CadToolIcon command="TABLE" size={12} />}
                          label="Block Schedule Table"
                          onClick={() => fireLay({ type: 'insert_legend', mode: 'blocks' }, 'LEGEND')}
                        />
                      </>
                    ),
                    195
                  )
                }
              />
              <SplitLargeBtn
                icon={<CadToolIcon command="NORTHARROW" size={23} />}
                label="North Arrow"
                menuOpen={openMenu?.id === 'lt-north-menu'}
                onClick={() => fireLay({ type: 'insert_north_arrow', style: 'classic' }, 'NORTHARROW')}
                onToggleMenu={(el) =>
                  toggleMenu(
                    'lt-north-menu',
                    el,
                    () => (
                      <>
                        <DropdownSection label="North Arrow Styles" />
                        <DropdownItem
                          icon={<CadToolIcon command="NORTHARROW" size={12} />}
                          label="Classic Split North Arrow"
                          onClick={() => fireLay({ type: 'insert_north_arrow', style: 'classic' }, 'NORTHARROW')}
                        />
                        <DropdownItem
                          icon={<CadToolIcon command="NORTHARROW" size={12} />}
                          label="Architectural Ring Arrow"
                          onClick={() => fireLay({ type: 'insert_north_arrow', style: 'architectural' }, 'NORTHARROW')}
                        />
                        <DropdownItem
                          icon={<CadToolIcon command="NORTHARROW" size={12} />}
                          label="Survey Compass Rose"
                          onClick={() => fireLay({ type: 'insert_north_arrow', style: 'compass' }, 'NORTHARROW')}
                        />
                      </>
                    ),
                    205
                  )
                }
              />
              <SplitLargeBtn
                icon={<CadToolIcon command="SCALEBAR" size={23} />}
                label="Scale Bar"
                menuOpen={openMenu?.id === 'lt-scalebar-menu'}
                onClick={() => fireLay({ type: 'insert_scale_bar', style: 'metric_alt' }, 'SCALEBAR')}
                onToggleMenu={(el) =>
                  toggleMenu(
                    'lt-scalebar-menu',
                    el,
                    () => (
                      <>
                        <DropdownSection label="Calibrated Scale Bar" />
                        <DropdownItem
                          icon={<CadToolIcon command="SCALEBAR" size={12} />}
                          label="Alternating Bar (Active Scale)"
                          onClick={() => fireLay({ type: 'insert_scale_bar', style: 'metric_alt' }, 'SCALEBAR')}
                        />
                        <DropdownItem
                          icon={<CadToolIcon command="SCALEBAR" size={12} />}
                          label="Stepped Survey Bar"
                          onClick={() => fireLay({ type: 'insert_scale_bar', style: 'metric_stepped' }, 'SCALEBAR')}
                        />
                        <DropdownItem
                          icon={<CadToolIcon command="SCALEBAR" size={12} />}
                          label="Dual Unit / Paper Bar"
                          onClick={() => fireLay({ type: 'insert_scale_bar', style: 'dual' }, 'SCALEBAR')}
                        />
                      </>
                    ),
                    210
                  )
                }
              />
            </div>
          ),
        },
      ];
    }

    if (activeTab === 'Modify') {
      return [
        {
          id: 'c3d-mod-core',
          title: 'Modify Objects',
          expandedWidth: 260,
          collapsedWidth: 56,
          collapsedIcon: <CadToolIcon command="MOVE" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<CadToolIcon command="MOVE" size={22} />} label="Move" active={activeCommand === 'MOVE'} onClick={() => runCmd('MOVE')} />
              <LargeBtn icon={<CadToolIcon command="COPY" size={22} />} label="Copy" active={activeCommand === 'COPY'} onClick={() => runCmd('COPY')} />
              <LargeBtn icon={<CadToolIcon command="ROTATE" size={22} />} label="Rotate" active={activeCommand === 'ROTATE'} onClick={() => runCmd('ROTATE')} />
              <div className="flex flex-col justify-between py-0.5 pl-1">
                <MiniBtn icon={<CadToolIcon command="TRIM" size={12} />} label="Trim" onClick={() => runCmd('TRIM')} />
                <MiniBtn icon={<CadToolIcon command="EXTEND" size={12} />} label="Extend" onClick={() => runCmd('EXTEND')} />
                <MiniBtn icon={<CadToolIcon command="OFFSET" size={12} />} label="Offset" onClick={() => runCmd('OFFSET')} />
              </div>
            </div>
          ),
        },
        {
          id: 'c3d-mod-civil',
          title: 'Design Cleanup',
          expandedWidth: 190,
          collapsedWidth: 56,
          collapsedIcon: <CadToolIcon command="FLATTEN" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<CadToolIcon command="OVERKILL" size={22} />} label="Overkill" onClick={() => runCmd('OVERKILL')} />
              <LargeBtn icon={<CadToolIcon command="FLATTEN" size={22} />} label="Flatten" onClick={() => runCmd('FLATTEN')} />
              <div className="flex flex-col justify-between py-0.5 pl-1">
                <MiniBtn icon={<CadToolIcon command="FILLET" size={12} />} label="Fillet" onClick={() => runCmd('FILLET')} />
                <MiniBtn icon={<CadToolIcon command="EXPLODE" size={12} />} label="Explode" onClick={() => runCmd('EXPLODE')} />
              </div>
            </div>
          ),
        },
      ];
    }

    if (
      activeTab === 'Analyze' ||
      activeTab === 'Survey' ||
      activeTab === 'Rail' ||
      activeTab === 'Transparent' ||
      activeTab === 'InfraWorks' ||
      activeTab === 'Help' ||
      activeTab === 'Add-ins' ||
      activeTab === 'Featured Apps'
    ) {
      return [
        {
          id: 'c3d-ctx-primary',
          title: `${activeTab} Tools`,
          expandedWidth: 320,
          collapsedWidth: 66,
          collapsedIcon: <CadToolIcon command="TIN_SURFACE" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<CadToolIcon command="COGOIMPORT" size={22} />} label="Points" onClick={() => runCmd('COGOIMPORT')} />
              <LargeBtn icon={<CadToolIcon command="TIN_SURFACE" size={22} />} label="TIN Surf" onClick={() => runCmd('TIN_SURFACE')} />
              <LargeBtn icon={<CadToolIcon command="CIVILALIGNMENT" size={22} />} label="Alignment" onClick={() => runCmd('CIVILALIGNMENT')} />
              <LargeBtn icon={<CadToolIcon command="CIVILPROFILE" size={22} />} label="Profile" onClick={() => runCmd('CIVILPROFILE')} />
              <LargeBtn icon={<CadToolIcon command="CORRIDOR_3D" size={22} />} label="Corridor" onClick={() => runCmd('CORRIDOR_3D')} />
              <LargeBtn icon={<CadToolIcon command="SAMPLE_WORLD3D" size={22} />} label="3D Site" onClick={() => runCmd('SAMPLE_WORLD3D')} />
            </div>
          ),
        },
        {
          id: 'c3d-ctx-inquiry',
          title: 'Inquiry & Analysis',
          expandedWidth: 196,
          collapsedWidth: 56,
          collapsedIcon: <CadToolIcon command="DIST" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<CadToolIcon command="DIST" size={22} />} label="Measure" onClick={() => runCmd('DIST')} />
              <LargeBtn icon={<CadToolIcon command="AREA" size={22} />} label="Area" onClick={() => runCmd('AREA')} />
              <div className="flex flex-col justify-between py-0.5 pl-1">
                <MiniBtn icon={<CadToolIcon command="SECTIONPLANE" size={12} />} label="Section" onClick={() => runCmd('SECTIONPLANE')} />
                <MiniBtn icon={<CadToolIcon command="GEOGRAPHICLOCATION" size={12} />} label="Geo Coord" onClick={() => runCmd('GEOGRAPHICLOCATION')} />
                <MiniBtn icon={<CadToolIcon command="UI_GUIDE" size={12} />} label="Guide" onClick={() => onOpenModal('tool_guide')} />
              </div>
            </div>
          ),
        },
      ];
    }

    return [];
  }, [
    activeTab,
    activeCommand,
    activeLayer,
    activeLayout,
    primaryVp,
    activeRightTab,
    activeDimStyle,
    activeTextStyle,
    activeMLeaderStyle,
    doc.activeLayerId,
    doc.activeLayoutId,
    doc.activeDimStyleId,
    doc.activeTextStyleId,
    doc.activeMLeaderStyleId,
    doc.layers,
    doc.layouts,
    doc.textStyles,
    doc.dimStyles,
    doc.mleaderStyles,
    doc.settings.annoScale,
    doc.settings.annoAllVisible,
    doc.settings.showMarkups,
    doc.settings.sectionPlane3d?.enabled,
    moduleMode,
    isModelSpace,
    isWorld3dWorkspace,
    civilToolspaceOpen,
    onToggleCivilToolspace,
    openMenu?.id,
    selectedCount,
    showFileTabs,
    showLayoutTabs,
    showRightPanels,
    closeAllMenus,
    onChangeTab,
    onFileAction,
    onEditAction,
    onSetActiveLayer,
    onToggleActiveLayerProp,
    onToggleLayerPropById,
    onUpdateActiveLayer,
    onSelectTextStyle,
    onSelectDimStyle,
    onSelectMLeaderStyle,
    onTogglePanelTab,
    onOpenModal,
    onToggleShowMarkups,
    onOpenFind,
    onCycleBgColor,
    onToggleFileTabs,
    onToggleLayoutTabs,
    onToggleModelPaper,
    onOpenMultiViewport,
    onChangeModuleMode,
    onRequestView3dPreset,
    onLayoutAction,
    openSys,
    renderAnnoScaleMenu,
    renderInsertBlockMenu,
    renderVisualStyleMenu,
    runCmd,
    toggleMenu,
  ]);

  const ribbonOverflowLayout = useMemo(() => {
    const budget = Math.max(200, rowWidth - 10);
    // Keep base progressive collapse alignment with AutoCAD Ribbon fit
    void computeCollapsedRibbonPanelIds(panels, budget);
    return computeRibbonOverflowLayout(panels, budget, 28);
  }, [panels, rowWidth]);

  const [extraOverflowIds, setExtraOverflowIds] = useState<string[]>([]);

  useEffect(() => {
    setExtraOverflowIds([]);
  }, [activeTab, collapsed, rowWidth, panels]);

  useLayoutEffect(() => {
    if (collapsed) return;
    const rowEl = panelRowRef.current;
    if (!rowEl) return;
    const available = rowEl.clientWidth;
    if (available <= 0) return;

    const overflowReserve = 30;
    const children = Array.from(rowEl.querySelectorAll<HTMLElement>('[data-ribbon-panel-id]'));
    if (children.length === 0) return;

    const needsOverflow = rowEl.scrollWidth > available + 1 || ribbonOverflowLayout.overflowIds.size > 0;
    if (!needsOverflow) return;

    const detected: string[] = [];
    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      const pid = child.dataset.ribbonPanelId;
      if (!pid) continue;
      if (i > 0 && child.offsetLeft + child.offsetWidth > available - overflowReserve) {
        detected.push(pid);
      }
    }
    if (detected.length > 0) {
      setExtraOverflowIds((prev) => {
        const merged = Array.from(new Set([...prev, ...detected]));
        return merged.length === prev.length ? prev : merged;
      });
    }
  }, [collapsed, activeTab, rowWidth, panels, ribbonOverflowLayout, extraOverflowIds.length]);

  const overflowIdSet = useMemo(() => {
    const s = new Set(ribbonOverflowLayout.overflowIds);
    for (const id of extraOverflowIds) s.add(id);
    return s;
  }, [ribbonOverflowLayout.overflowIds, extraOverflowIds]);

  const collapsedPanelIds = ribbonOverflowLayout.collapsedIds;
  const visiblePanels = useMemo(
    () => panels.filter((p) => !overflowIdSet.has(p.id)),
    [panels, overflowIdSet]
  );
  const overflowPanels = useMemo(
    () => panels.filter((p) => overflowIdSet.has(p.id)),
    [panels, overflowIdSet]
  );

  const activePopoverPanel = useMemo(
    () => (openPopover && openPopover.id !== '__ribbon_overflow__' ? panels.find((p) => p.id === openPopover.id) || null : null),
    [openPopover, panels]
  );

  return (
    <div className="bg-[#2a2f38] border-b border-[#1c2026] select-none shrink-0 relative">
      {/* Ribbon Tab Strip (Single Horizontal Row like AutoCAD, with contextual Layout tabs) */}
      <div className="flex flex-nowrap items-center gap-0.5 px-2 h-[24px] bg-[#20242c] border-b border-[#3b4351] text-[11px] overflow-x-auto no-scrollbar">
        {visibleRibbonTabs.map((tab) => {
          const isActive = !collapsed && activeTab === tab;
          const isContextualLayout = tab === 'Layout' || tab === 'Layout Tools';
          return (
            <button
              key={tab}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                if (collapsed) {
                  onChangeTab(tab);
                  onToggleCollapsed();
                } else {
                  onChangeTab(tab);
                }
              }}
              className={`px-2.5 h-5 rounded-t-xs border-x border-t transition-colors whitespace-nowrap shrink-0 ${
                isContextualLayout
                  ? isActive
                    ? 'bg-[#0284c7] border-[#38bdf8] text-white font-semibold relative top-px z-10 shadow-xs'
                    : 'bg-[#0c4a6e]/45 border-[#0284c7]/50 text-[#7dd3fc] hover:text-white hover:bg-[#0369a1]/70'
                  : isActive
                    ? 'bg-[#343b46] border-[#4b5464] text-white font-medium relative top-px z-10'
                    : 'border-transparent text-[#c8d0dc] hover:text-white hover:bg-[#2a303b]'
              }`}
            >
              {tab}
            </button>
          );
        })}

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={onToggleCollapsed}
          title={collapsed ? 'Expand Ribbon' : 'Minimize Ribbon'}
          aria-label={collapsed ? 'Expand Ribbon' : 'Minimize Ribbon'}
          className="ml-1 px-1.5 h-4.5 flex items-center justify-center rounded-xs border border-[#434b59] bg-[#2a303a] hover:bg-[#3a4250] text-[#cbd5e1] hover:text-white shrink-0"
        >
          {collapsed ? <ChevronDown size={11} /> : <ChevronUp size={11} />}
        </button>

        {/* Quick 2D / Split / 3D Switcher & AutoCAD Palette Switcher */}
        <div className="ml-auto pl-2 flex items-center gap-0.5 shrink-0">
          {onChangeModuleMode && (
            <div className="flex items-center gap-0.5 mr-1.5 pr-1.5 border-r border-[#3b4351]">
              {(
                [
                  { id: '2d' as const, label: '2D' },
                  { id: 'split' as const, label: '2D+3D' },
                  { id: '3d' as const, label: '3D' },
                ]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onChangeModuleMode(m.id)}
                  title={`Switch to ${m.label} Viewport Mode`}
                  className={`px-1.5 h-4.5 rounded-xs border text-[10px] transition-colors whitespace-nowrap shrink-0 ${
                    moduleMode === m.id
                      ? 'bg-[#38bdf8] border-[#38bdf8] text-[#0f172a] font-bold'
                      : 'bg-[#262c36] border-[#3a4353] text-[#cbd5e1] hover:text-white hover:bg-[#313846]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}
          {(
            [
              { id: 'layers' as const, label: 'Layers' },
              { id: 'properties' as const, label: 'Props' },
              { id: 'blocks' as const, label: 'Blocks' },
              { id: 'groups' as const, label: 'Groups' },
              { id: 'xrefs' as const, label: 'XREF' },
              { id: 'markups' as const, label: 'Markup' },
            ]
          ).map((p) => {
            const active = showRightPanels && activeRightTab === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onTogglePanelTab(p.id)}
                title={`Toggle ${p.label} Palette`}
                className={`px-1.5 h-4.5 rounded-xs border text-[10px] transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#38bdf8]/20 border-[#38bdf8]/60 text-[#38bdf8] font-medium'
                    : 'bg-[#262c36] border-[#3a4353] text-[#cbd5e1] hover:text-white hover:bg-[#313846]'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Ribbon Panel Row: Single Horizontal Row with progressive collapse & ">>" overflow */}
      {!collapsed && (
        <div
          ref={panelRowRef}
          aria-label="Ribbon Panel Row"
          className="flex flex-nowrap items-stretch h-[82px] bg-[#343b46] border-t border-[#454e5d] px-1 overflow-hidden"
        >
          <div key={activeTab} className="flex flex-nowrap items-stretch w-full min-w-0 cad-anim-panel">
            {visiblePanels.map((panel, index) => {
              const isLast = index === visiblePanels.length - 1 && overflowPanels.length === 0;
              const isCollapsed = collapsedPanelIds.has(panel.id);
              if (isCollapsed) {
                return (
                  <CollapsedPanelTile
                    key={panel.id}
                    panelId={panel.id}
                    title={panel.title}
                    icon={panel.collapsedIcon}
                    open={openPopover?.id === panel.id}
                    last={isLast}
                    onClick={(btn) => {
                      if (openPopover?.id === panel.id) {
                        setOpenPopover(null);
                      } else {
                        const rect = btn.getBoundingClientRect();
                        const maxLeft =
                          typeof window !== 'undefined'
                            ? Math.max(8, window.innerWidth - panel.expandedWidth - 16)
                            : rect.left;
                        setOpenPopover({
                          id: panel.id,
                          left: Math.min(rect.left, maxLeft),
                          top: rect.bottom + 1,
                        });
                      }
                    }}
                  />
                );
              }
              return (
                <RibbonGroup key={panel.id} panelId={panel.id} title={panel.title} last={isLast}>
                  {panel.renderContent()}
                </RibbonGroup>
              );
            })}

            {overflowPanels.length > 0 && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  const btn = e.currentTarget;
                  btn.blur();
                  if (openPopover?.id === '__ribbon_overflow__') {
                    setOpenPopover(null);
                  } else {
                    const rect = btn.getBoundingClientRect();
                    setOpenPopover({
                      id: '__ribbon_overflow__',
                      left: Math.max(8, rect.right - 280),
                      top: rect.bottom + 1,
                    });
                  }
                }}
                aria-label="More Ribbon Panels"
                aria-expanded={openPopover?.id === '__ribbon_overflow__'}
                title={`Show ${overflowPanels.length} overflow ribbon panel(s)`}
                className={`ml-auto px-2 h-full flex flex-col items-center justify-center border-l border-[#4a5364] transition-colors shrink-0 ${
                  openPopover?.id === '__ribbon_overflow__'
                    ? 'bg-[#38bdf8]/25 text-white'
                    : 'bg-[#2c323c] hover:bg-[#424b59] text-[#e2e8f0] hover:text-white'
                }`}
              >
                <span className="font-mono-cad text-[12px] font-bold tracking-tighter leading-none">
                  &gt;&gt;
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* AutoCAD Collapsed Panel Dropdown Popover */}
      {!collapsed && openPopover && activePopoverPanel && (
        <div
          ref={popoverRef}
          style={{ left: openPopover.left, top: openPopover.top }}
          onClick={(e) => {
            const target = e.target as HTMLElement;
            if (target.closest('[data-keep-popover="true"]')) return;
            if (target.closest('button')) {
              setOpenPopover(null);
            }
          }}
          className="fixed z-50 bg-[#343b46] border border-[#5b6678] rounded-xs shadow-2xl px-2 pt-1.5 pb-1 flex flex-col justify-between cad-anim-menu"
        >
          <div className="flex items-stretch min-h-[58px] pb-1">
            {activePopoverPanel.renderContent()}
          </div>
          <div className="text-center text-[9.5px] leading-[15px] text-[#b8c1cf] bg-[#2c323c] -mx-2 -mb-1 px-2 py-[1px] border-t border-[#454e5d] tracking-wide">
            {activePopoverPanel.title}
          </div>
        </div>
      )}

      {/* AutoCAD ">>" Ribbon Overflow Panels Flyout */}
      {!collapsed && openPopover?.id === '__ribbon_overflow__' && overflowPanels.length > 0 && (
        <div
          ref={popoverRef}
          style={{ right: 6, top: openPopover.top }}
          onClick={(e) => {
            const target = e.target as HTMLElement;
            if (target.closest('[data-keep-popover="true"]')) return;
            if (target.closest('button')) {
              setOpenPopover(null);
            }
          }}
          className="fixed z-50 max-w-[94vw] overflow-x-auto bg-[#343b46] border border-[#5b6678] rounded-xs shadow-2xl p-1 flex flex-nowrap items-stretch gap-1 cad-anim-menu"
        >
          {overflowPanels.map((panel, idx) => (
            <RibbonGroup
              key={`ov_${panel.id}`}
              panelId={panel.id}
              title={panel.title}
              last={idx === overflowPanels.length - 1}
            >
              {panel.renderContent()}
            </RibbonGroup>
          ))}
        </div>
      )}

      {/* Portal Flyout Dropdown for Split Ribbon Tools */}
      <PortalDropdown
        open={Boolean(openMenu)}
        anchorEl={openMenu?.anchor || null}
        minWidth={openMenu?.minWidth ?? 188}
        placement="bottom-start"
        onClose={() => setOpenMenu(null)}
      >
        {openMenu?.render(() => setOpenMenu(null))}
      </PortalDropdown>
    </div>
  );
};

const CollapsedPanelTile: React.FC<{
  panelId: string;
  title: string;
  icon: React.ReactNode;
  open: boolean;
  last?: boolean;
  onClick: (btn: HTMLButtonElement) => void;
}> = ({ panelId, title, icon, open, last = false, onClick }) => (
  <div
    data-ribbon-panel-id={panelId}
    className={`flex flex-col justify-between px-0.5 shrink-0 h-full ${
      last ? '' : 'border-r border-[#4a5364]'
    }`}
  >
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={(e) => {
        const btn = e.currentTarget;
        btn.blur();
        onClick(btn);
      }}
      title={`Expand ${title} Panel`}
      aria-expanded={open}
      className={`flex-1 flex flex-col items-center justify-center gap-0.5 px-1.5 py-1 min-w-[50px] rounded-xs border transition-colors ${
        open
          ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-white'
          : 'border-transparent hover:bg-[#424b59] hover:border-[#5b6678] text-[#e2e8f0]'
      }`}
    >
      <span className="flex items-center justify-center h-6">{icon}</span>
      <span className="text-[10px] leading-tight whitespace-nowrap">{title}</span>
      <ChevronDown size={9} className="text-[#94a3b8] -mt-0.5" />
    </button>
  </div>
);

const RibbonGroup: React.FC<{ panelId?: string; title: string; children: React.ReactNode; last?: boolean }> = ({
  panelId,
  title,
  children,
  last = false,
}) => (
  <div
    data-ribbon-panel-id={panelId}
    className={`flex flex-col justify-between px-1.5 shrink-0 h-full ${
      last ? '' : 'border-r border-[#4a5364]'
    }`}
  >
    <div className="flex-1 flex items-center py-0.5 min-h-[58px]">{children}</div>
    <div className="text-center text-[9.5px] leading-[15px] py-[1px] text-[#b8c1cf] bg-[#2c323c]/85 -mx-1.5 px-1.5 border-t border-[#404856] tracking-wide shrink-0 whitespace-nowrap">
      {title}
    </div>
  </div>
);

const LargeBtn: React.FC<{
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  active?: boolean;
}> = ({ icon, label, onClick, active = false }) => (
  <button
    type="button"
    onMouseDown={(e) => e.preventDefault()}
    onClick={(e) => {
      e.currentTarget.blur();
      onClick();
    }}
    className={`flex flex-col items-center justify-center gap-0.5 px-1 py-0.5 min-w-[38px] min-h-[48px] rounded-xs border transition-colors shrink-0 ${
      active
        ? 'bg-[#38bdf8]/22 border-[#38bdf8] text-white'
        : 'border-transparent hover:bg-[#424b59] hover:border-[#5b6678] text-[#e2e8f0]'
    }`}
  >
    <span className="flex items-center justify-center h-6">{icon}</span>
    <span className="text-[10px] leading-tight whitespace-nowrap">{label}</span>
  </button>
);

const SplitLargeBtn: React.FC<{
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  onToggleMenu: (anchor: HTMLElement) => void;
  active?: boolean;
  menuOpen?: boolean;
}> = ({ icon, label, onClick, onToggleMenu, active = false, menuOpen = false }) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  return (
    <div
      ref={wrapRef}
      className={`flex flex-col items-stretch justify-between min-w-[40px] min-h-[50px] rounded-xs border transition-colors shrink-0 overflow-hidden ${
        active || menuOpen
          ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-white'
          : 'border-transparent hover:border-[#5b6678] text-[#e2e8f0]'
      }`}
    >
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => {
          e.currentTarget.blur();
          onClick();
        }}
        className="flex-1 flex items-center justify-center px-1 pt-0.5 hover:bg-[#424b59]/85 transition-colors"
        title={label}
      >
        <span className="flex items-center justify-center h-6">{icon}</span>
      </button>
      <button
        type="button"
        data-keep-popover="true"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-label={`${label} options`}
        title={`${label} options`}
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => {
          e.stopPropagation();
          e.currentTarget.blur();
          onToggleMenu(wrapRef.current || e.currentTarget);
        }}
        className="flex items-center justify-center gap-0.5 px-1 py-[1px] hover:bg-[#4b5565] transition-colors"
      >
        <span className="text-[9.5px] leading-tight whitespace-nowrap">{label}</span>
        <ChevronDown size={8} className="text-[#94a3b8] shrink-0" />
      </button>
    </div>
  );
};

const MiniBtn: React.FC<{
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
}> = ({ icon, label, onClick, active = false, disabled = false }) => (
  <button
    type="button"
    disabled={disabled}
    onMouseDown={(e) => e.preventDefault()}
    onClick={(e) => {
      e.currentTarget.blur();
      onClick();
    }}
    className={`flex items-center gap-1 px-1 h-[18px] rounded-xs border text-[10px] transition-colors whitespace-nowrap text-left ${
      active
        ? 'bg-[#38bdf8]/22 border-[#38bdf8] text-white font-medium'
        : 'border-transparent hover:bg-[#424b59] hover:border-[#5b6678] text-[#dce3ed]'
    } disabled:opacity-35 disabled:pointer-events-none`}
  >
    <span className="w-3.5 h-3.5 flex items-center justify-center shrink-0">{icon}</span>
    <span className="truncate">{label}</span>
  </button>
);

const SplitMiniBtn: React.FC<{
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  onToggleMenu: (anchor: HTMLElement) => void;
  active?: boolean;
  menuOpen?: boolean;
}> = ({ icon, label, onClick, onToggleMenu, active = false, menuOpen = false }) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  return (
    <div
      ref={wrapRef}
      className={`flex items-center h-[18px] rounded-xs border transition-colors overflow-hidden ${
        active || menuOpen
          ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-white font-medium'
          : 'border-transparent hover:border-[#5b6678] text-[#dce3ed]'
      }`}
    >
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => {
          e.currentTarget.blur();
          onClick();
        }}
        className="flex-1 min-w-0 flex items-center gap-1 pl-1 pr-0.5 h-full text-[10px] hover:bg-[#424b59]/85 whitespace-nowrap text-left"
      >
        <span className="w-3.5 h-3.5 flex items-center justify-center shrink-0">{icon}</span>
        <span className="truncate">{label}</span>
      </button>
      <button
        type="button"
        data-keep-popover="true"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-label={`${label} options`}
        title={`${label} options`}
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => {
          e.stopPropagation();
          e.currentTarget.blur();
          onToggleMenu(wrapRef.current || e.currentTarget);
        }}
        className="px-0.5 h-full flex items-center justify-center hover:bg-[#4b5565] text-[#94a3b8] hover:text-white shrink-0"
      >
        <ChevronDown size={8} />
      </button>
    </div>
  );
};
