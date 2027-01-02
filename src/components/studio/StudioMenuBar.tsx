import React, { useEffect, useRef, useState } from 'react';
import {
  CmdFileIcon,
  DwgFileIcon,
  DwtFileIcon,
  DxfFileIcon,
  LandXmlFileIcon,
  PdfFileIcon,
  SvgFileIcon,
  resolveFileIcon,
} from './StudioFileIcons';
import {
  CmAnnotateIcon,
  CmArcIcon,
  CmAreaIcon,
  CmBlocksIcon,
  CmCheckIcon,
  CmChevronDownIcon,
  CmCircleIcon,
  CmCloseIcon,
  CmCopyIcon,
  CmExtendIcon,
  CmFitViewIcon,
  CmGridIcon,
  CmLayersIcon,
  CmLayoutResetIcon,
  CmLeaderIcon,
  CmLineIcon,
  CmLockIcon,
  CmMeasureIcon,
  CmMirrorIcon,
  CmMoveIcon,
  CmNewFileIcon,
  CmOpenFileIcon,
  CmOrthoIcon,
  CmPanelsIcon,
  CmPlotIcon,
  CmPolarIcon,
  CmPolylineIcon,
  CmPrefsIcon,
  CmRectIcon,
  CmRedoIcon,
  CmRotateIcon,
  CmSaveIcon,
  CmSearchIcon,
  CmSelectIcon,
  CmSheetIcon,
  CmSnapIcon,
  CmTextIcon,
  CmTrimIcon,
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
import type { StudioDrawingTab, StudioWorkspaceId } from './studioTypes';
import type { UiPreferencesState } from '../../engine/uiPreferences';

interface MenuEntry {
  id: string;
  label?: string;
  shortcut?: string;
  icon?: React.ReactNode;
  checked?: boolean;
  disabled?: boolean;
  separator?: boolean;
  section?: string;
  children?: MenuEntry[];
  onClick?: () => void;
}

interface StudioMenuBarProps {
  canUndo: boolean;
  canRedo: boolean;
  dockLayout: StudioDockLayoutState;
  tabs?: StudioDrawingTab[];
  activeTabId?: string;
  activeWorkspace?: StudioWorkspaceId;
  gridOn?: boolean;
  orthoOn?: boolean;
  osnapOn?: boolean;
  polarOn?: boolean;
  onToggleSetting?: (key: 'grid' | 'ortho' | 'osnap' | 'polar') => void;
  onSwitchTab?: (tabId: string) => void;
  onCloseTab?: (tabId: string) => void;
  onChangeWorkspace?: (ws: StudioWorkspaceId) => void;
  onToggleDockItem: (id: StudioDockItemId) => void;
  onApplyPreset: (preset: StudioLayoutPresetId) => void;
  onApplyToolbarPreset?: (preset: 'core' | 'all' | 'dynamic_only' | 'minimal') => void;
  onToggleLockLayout: () => void;
  onResetLayout: () => void;
  onOpenDimensions?: () => void;
  onOpenLayouts?: () => void;
  onFitFloatingToScreen?: () => void;
  onArrangeFloatingWindows?: () => void;
  onOpenShortcuts?: () => void;
  onOpenImportExport?: (mode: 'import' | 'export') => void;
  onOpenRecovery?: () => void;
  onCloseOtherTabs?: (keepTabId: string) => void;
  onCloseAllTabs?: () => void;
  uiPrefs?: UiPreferencesState;
  onChangeUiPrefs?: (patch: Partial<UiPreferencesState>) => void;
  onExecuteCommand: (cmd: CadCommandId) => void;
  onUndo: () => void;
  onRedo: () => void;
  onNewFile: () => void;
  onOpenFile: () => void;
  onSaveFile: () => void;
  onSaveCmdFile: () => void;
  onSaveAsFile: () => void;
  onExportDxf: () => void;
  onExportNativeDwg?: () => void;
  dwgServerAvailable?: boolean | null;
  onExportSvg: () => void;
  onExportPdf: () => void;
  onOpenPlot: () => void;
  onOpenSettings: () => void;
  onOpenUnits: () => void;
  onOpenTemplates: () => void;
  onImportBlockFile?: () => void;
  onOpenCloudSync: () => void;
  onOpenPalette: () => void;
  onOpenCivilStudio: (tab: 'objects' | 'surfaces' | 'pipes' | 'profiles' | 'assemblies' | 'data' | 'panorama') => void;
  onOpenPlanProfileSplit: () => void;
  onOpenRailTool: (tab: RailToolModalId) => void;
  onOpenMultiViewport: () => void;
  onOpenPlatformHub: (tab: PlatformHubTab) => void;
  onOpenHelpCenter?: () => void;
  onOpenTutorials?: () => void;
  onOpenAbout?: () => void;
  onOpenAcknowledgements?: () => void;
  onOpenPhase1Viewer?: () => void;
  onSwitchClassicShell: () => void;
}

const WORKSPACE_LIST: Array<{ id: StudioWorkspaceId; label: string }> = [
  { id: 'drafting', label: 'Drafting Workspace' },
  { id: 'modeling', label: '3D Modeling' },
  { id: 'corridor', label: 'Civil & Corridor' },
  { id: 'rail', label: 'Railway Engineering' },
  { id: 'sheets', label: 'Sheet Layouts' },
];

export const StudioMenuBar: React.FC<StudioMenuBarProps> = ({
  canUndo,
  canRedo,
  dockLayout,
  tabs = [],
  activeTabId,
  activeWorkspace = 'drafting',
  gridOn = false,
  orthoOn = false,
  osnapOn = true,
  polarOn = false,
  onToggleSetting,
  onSwitchTab,
  onCloseTab,
  onChangeWorkspace,
  onToggleDockItem,
  onApplyPreset,
  onApplyToolbarPreset,
  onToggleLockLayout,
  onResetLayout,
  onOpenDimensions,
  onOpenLayouts,
  onFitFloatingToScreen,
  onArrangeFloatingWindows,
  onOpenShortcuts,
  onOpenImportExport,
  onOpenRecovery,
  onCloseOtherTabs,
  onCloseAllTabs,
  uiPrefs,
  onChangeUiPrefs,
  onExecuteCommand,
  onUndo,
  onRedo,
  onNewFile,
  onOpenFile,
  onSaveFile,
  onSaveCmdFile,
  onSaveAsFile,
  onExportDxf,
  onExportNativeDwg,
  dwgServerAvailable,
  onExportSvg,
  onExportPdf,
  onOpenPlot,
  onOpenSettings,
  onOpenUnits,
  onOpenTemplates,
  onImportBlockFile,
  onOpenCloudSync,
  onOpenPalette,
  onOpenCivilStudio,
  onOpenPlanProfileSplit,
  onOpenRailTool,
  onOpenMultiViewport,
  onOpenPlatformHub,
  onOpenHelpCenter,
  onOpenTutorials,
  onOpenAbout,
  onOpenAcknowledgements,
  onOpenPhase1Viewer,
  onSwitchClassicShell,
}) => {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [openSubmenu, setOpenSubmenu] = useState<string | null>(null);
  const [flipRightMenu, setFlipRightMenu] = useState(false);
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocDown = (e: MouseEvent) => {
      if (openMenu && barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
        setOpenSubmenu(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setOpenSubmenu(null);
      }
    };
    window.addEventListener('mousedown', onDocDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDocDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [openMenu]);

  const closeAll = () => {
    setOpenMenu(null);
    setOpenSubmenu(null);
  };

  const toolbarItems = STUDIO_DOCK_CATALOG.filter((m) => m.kind === 'toolbar');
  const panelItems = STUDIO_DOCK_CATALOG.filter((m) => m.kind !== 'toolbar');

  const buildToolbarsChildren = (): MenuEntry[] => [
    { id: 'sec-tb-list', section: 'Universal Toolbars' },
    ...toolbarItems.map((tb) => ({
      id: `tb-${tb.id}`,
      label: tb.title,
      shortcut: dockLayout.items[tb.id].dock.toUpperCase(),
      checked: dockLayout.items[tb.id].visible,
      onClick: () => onToggleDockItem(tb.id),
    })),
    ...(onApplyToolbarPreset
      ? [
          { id: 'sec-tb-presets', section: 'Quick Presets' },
          { id: 'tb-pre-core', label: 'Core Universal (Draw / Modify / Dim / Dynamic)', onClick: () => onApplyToolbarPreset('core') },
          { id: 'tb-pre-all', label: 'Show All Universal Toolbars', onClick: () => onApplyToolbarPreset('all') },
          { id: 'tb-pre-dyn', label: 'Dynamic Toolbar Only', onClick: () => onApplyToolbarPreset('dynamic_only') },
          { id: 'tb-pre-min', label: 'Standard Toolbar Only', onClick: () => onApplyToolbarPreset('minimal') },
        ]
      : []),
    { id: 'sep-tb-lock', separator: true },
    {
      id: 'tb-lock',
      label: dockLayout.locked ? 'Unlock Toolbars & Panels' : 'Lock Toolbars & Panels',
      icon: dockLayout.locked ? <CmUnlockIcon size={13} /> : <CmLockIcon size={13} />,
      onClick: onToggleLockLayout,
    },
  ];

  const buildPanelsChildren = (): MenuEntry[] => [
    { id: 'sec-pan', section: 'Panels & Palettes' },
    ...panelItems.map((p) => ({
      id: `pan-${p.id}`,
      label: p.title,
      shortcut: dockLayout.items[p.id].dock.toUpperCase(),
      checked: dockLayout.items[p.id].visible,
      onClick: () => onToggleDockItem(p.id),
    })),
    { id: 'sec-tb', section: 'Toolbars' },
    ...toolbarItems.map((tb) => ({
      id: `tb-p-${tb.id}`,
      label: tb.title,
      shortcut: dockLayout.items[tb.id].dock.toUpperCase(),
      checked: dockLayout.items[tb.id].visible,
      onClick: () => onToggleDockItem(tb.id),
    })),
    { id: 'sec-pre', section: 'Layout Presets' },
    { id: 'pre-def', label: 'Studio Balanced', checked: dockLayout.activePreset === 'default', onClick: () => onApplyPreset('default') },
    { id: 'pre-min', label: 'Focus Canvas', checked: dockLayout.activePreset === 'minimal', onClick: () => onApplyPreset('minimal') },
    { id: 'pre-eng', label: 'Engineering Suite', checked: dockLayout.activePreset === 'engineering', onClick: () => onApplyPreset('engineering') },
    { id: 'pre-flt', label: 'Floating Palettes', checked: dockLayout.activePreset === 'floating', onClick: () => onApplyPreset('floating') },
    { id: 'sep-pan-1', separator: true },
    ...(onOpenLayouts
      ? [
          {
            id: 'pan-layouts',
            label: 'Manage Custom Layouts…',
            icon: <CmSheetIcon size={13} />,
            onClick: onOpenLayouts,
          },
        ]
      : []),
    ...(onOpenDimensions
      ? [
          {
            id: 'pan-dims',
            label: 'Panel Dimensions…',
            icon: <CmPanelsIcon size={13} />,
            onClick: onOpenDimensions,
          },
        ]
      : []),
    {
      id: 'pan-lock',
      label: dockLayout.locked ? 'Unlock Docking Layout' : 'Lock Docking Layout',
      icon: dockLayout.locked ? <CmUnlockIcon size={13} /> : <CmLockIcon size={13} />,
      onClick: onToggleLockLayout,
    },
    { id: 'pan-reset', label: 'Reset Layout to Default', icon: <CmLayoutResetIcon size={13} />, onClick: onResetLayout },
  ];

  const buildWorkspaceChildren = (): MenuEntry[] => [
    ...WORKSPACE_LIST.map((ws) => ({
      id: `ws-${ws.id}`,
      label: ws.label,
      checked: activeWorkspace === ws.id,
      onClick: () => onChangeWorkspace?.(ws.id),
    })),
    ...(uiPrefs && onChangeUiPrefs
      ? [
          { id: 'sec-ui-den', section: 'UI Density & Scale' },
          {
            id: 'ui-den-comf',
            label: 'Comfortable Density',
            checked: uiPrefs.density === 'comfortable',
            onClick: () => onChangeUiPrefs({ density: 'comfortable' }),
          },
          {
            id: 'ui-den-comp',
            label: 'Compact Density',
            checked: uiPrefs.density === 'compact',
            onClick: () => onChangeUiPrefs({ density: 'compact' }),
          },
          {
            id: 'ui-scale-90',
            label: 'Font Scale: 90%',
            checked: uiPrefs.fontScale === 0.9,
            onClick: () => onChangeUiPrefs({ fontScale: 0.9 }),
          },
          {
            id: 'ui-scale-100',
            label: 'Font Scale: 100%',
            checked: uiPrefs.fontScale === 1,
            onClick: () => onChangeUiPrefs({ fontScale: 1 }),
          },
          {
            id: 'ui-scale-110',
            label: 'Font Scale: 110%',
            checked: uiPrefs.fontScale === 1.1,
            onClick: () => onChangeUiPrefs({ fontScale: 1.1 }),
          },
          {
            id: 'ui-reduced-motion',
            label: 'Reduce Motion',
            checked: uiPrefs.reducedMotion,
            onClick: () => onChangeUiPrefs({ reducedMotion: !uiPrefs.reducedMotion }),
          },
        ]
      : []),
    { id: 'sep-ws-1', separator: true },
    { id: 'ws-classic', label: 'Switch to Classic Shell', onClick: onSwitchClassicShell },
  ];

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];

  const menus: Array<{ id: string; label: string; items: MenuEntry[] }> = [
    {
      id: 'file',
      label: 'File',
      items: [
        { id: 'f-new', label: 'New', shortcut: 'Ctrl+N', icon: <CmNewFileIcon size={14} />, onClick: onNewFile },
        { id: 'f-open', label: 'Open', shortcut: 'Ctrl+O', icon: <CmOpenFileIcon size={14} />, onClick: onOpenFile },
        { id: 'f-save', label: 'Save', shortcut: 'Ctrl+S', icon: <DwgFileIcon size={14} />, onClick: onSaveFile },
        {
          id: 'f-saveas',
          label: 'Save As',
          icon: <CmSaveIcon size={14} />,
          children: [
            { id: 'f-saveas-dlg', label: 'Save As...', icon: <CmSaveIcon size={14} />, onClick: onSaveAsFile },
            { id: 'f-saveas-cmd', label: 'Save as CAD MASTER (.cmd)', icon: <CmdFileIcon size={14} />, onClick: onSaveCmdFile },
            { id: 'f-saveas-tpl', label: 'New from Template...', icon: <DwtFileIcon size={14} />, onClick: onOpenTemplates },
            { id: 'f-saveas-cloud', label: 'Cloud Sync...', onClick: onOpenCloudSync },
          ],
        },
        {
          id: 'f-export',
          label: 'Import / Export',
          icon: <DxfFileIcon size={14} />,
          children: [
            ...(onOpenImportExport
              ? [
                  { id: 'f-imp-dlg', label: 'Import Dialog…', icon: <CmOpenFileIcon size={13} />, onClick: () => onOpenImportExport('import') },
                  { id: 'f-exp-dlg', label: 'Export Dialog…', icon: <CmSaveIcon size={13} />, onClick: () => onOpenImportExport('export') },
                  { id: 'sep-f-ie', separator: true },
                ]
              : []),
            { id: 'f-exp-dxf', label: 'Export DXF', icon: <DxfFileIcon size={14} />, onClick: onExportDxf },
            ...(onExportNativeDwg
              ? [
                  {
                    id: 'f-exp-dwg-srv',
                    label:
                      dwgServerAvailable === false
                        ? 'Export Binary DWG (Unavailable — Use DXF)'
                        : 'Export Binary DWG (Server)',
                    shortcut: dwgServerAvailable === true ? 'Ready' : undefined,
                    icon: <DwgFileIcon size={14} />,
                    onClick: onExportNativeDwg,
                  },
                ]
              : []),
            { id: 'f-exp-svg', label: 'Export SVG', icon: <SvgFileIcon size={14} />, onClick: onExportSvg },
            { id: 'f-exp-pdf', label: 'Export PDF', icon: <PdfFileIcon size={14} />, onClick: onExportPdf },
            { id: 'f-exp-xml', label: 'LandXML / DXF Exchange', icon: <LandXmlFileIcon size={14} />, onClick: () => onOpenCivilStudio('data') },
          ],
        },
        ...(onOpenRecovery
          ? [
              {
                id: 'f-recovery',
                label: 'Recovery Manager…',
                onClick: onOpenRecovery,
              },
            ]
          : []),
        { id: 'f-print', label: 'Print', shortcut: 'Ctrl+P', icon: <CmPlotIcon size={14} />, onClick: onOpenPlot },
        { id: 'sep-f-close', separator: true },
        {
          id: 'f-close',
          label: 'Close',
          shortcut: 'Ctrl+W',
          icon: <CmCloseIcon size={13} />,
          disabled: !onCloseTab || !activeTab || tabs.length <= 1,
          onClick: () => {
            if (activeTab && onCloseTab && tabs.length > 1) onCloseTab(activeTab.id);
          },
        },
        ...(onCloseOtherTabs && activeTab && tabs.length > 1
          ? [
              {
                id: 'f-close-others',
                label: 'Close Other Tabs',
                onClick: () => onCloseOtherTabs(activeTab.id),
              },
            ]
          : []),
        ...(onCloseAllTabs && tabs.length > 0
          ? [
              {
                id: 'f-close-all',
                label: 'Close All Tabs',
                onClick: onCloseAllTabs,
              },
            ]
          : []),
      ],
    },
    {
      id: 'edit',
      label: 'Edit',
      items: [
        { id: 'e-undo', label: 'Undo', shortcut: 'Ctrl+Z', disabled: !canUndo, icon: <CmUndoIcon size={14} />, onClick: onUndo },
        { id: 'e-redo', label: 'Redo', shortcut: 'Ctrl+Y', disabled: !canRedo, icon: <CmRedoIcon size={14} />, onClick: onRedo },
        { id: 'sep-e1', separator: true },
        { id: 'e-cut', label: 'Cut', shortcut: 'Ctrl+X', onClick: () => onExecuteCommand('CUTCLIP') },
        { id: 'e-copy', label: 'Copy', shortcut: 'Ctrl+C', icon: <CmCopyIcon size={13} />, onClick: () => onExecuteCommand('COPYCLIP') },
        { id: 'e-paste', label: 'Paste', shortcut: 'Ctrl+V', onClick: () => onExecuteCommand('PASTECLIP') },
        { id: 'sep-e2', separator: true },
        { id: 'e-all', label: 'Select All', shortcut: 'Ctrl+A', icon: <CmSelectIcon size={13} />, onClick: () => onExecuteCommand('SELECTALL') },
      ],
    },
    {
      id: 'view',
      label: 'View',
      items: [
        {
          id: 'v-zoom',
          label: 'Zoom',
          icon: <CmFitViewIcon size={14} />,
          children: [
            { id: 'v-z-ext', label: 'Zoom Extents', shortcut: 'ZE', icon: <CmFitViewIcon size={13} />, onClick: () => onExecuteCommand('ZOOM_EXTENTS') },
            { id: 'v-z-win', label: 'Zoom Window', shortcut: 'ZW', onClick: () => onExecuteCommand('ZOOM_WINDOW') },
            { id: 'v-z-in', label: 'Zoom In', shortcut: '+', onClick: () => onExecuteCommand('ZOOM_IN') },
            { id: 'v-z-out', label: 'Zoom Out', shortcut: '-', onClick: () => onExecuteCommand('ZOOM_OUT') },
          ],
        },
        { id: 'v-pan', label: 'Pan', shortcut: 'P', onClick: () => onExecuteCommand('PAN') },
        {
          id: 'v-display',
          label: 'Display',
          icon: <CmGridIcon size={14} />,
          children: [
            { id: 'v-d-grid', label: 'Grid Display', checked: gridOn, icon: <CmGridIcon size={13} />, onClick: () => onToggleSetting?.('grid') },
            { id: 'v-d-ortho', label: 'Ortho Mode', checked: orthoOn, icon: <CmOrthoIcon size={13} />, onClick: () => onToggleSetting?.('ortho') },
            { id: 'v-d-osnap', label: 'Object Snap (OSNAP)', checked: osnapOn, icon: <CmSnapIcon size={13} />, onClick: () => onToggleSetting?.('osnap') },
            { id: 'v-d-polar', label: 'Polar Tracking', checked: polarOn, icon: <CmPolarIcon size={13} />, onClick: () => onToggleSetting?.('polar') },
            { id: 'sep-vd1', separator: true },
            { id: 'v-d-regen', label: 'Regenerate View', shortcut: 'RE', onClick: () => onExecuteCommand('REGEN') },
            { id: 'v-d-vp', label: 'Multi-Viewport Layout', onClick: onOpenMultiViewport },
            { id: 'v-d-split', label: 'Plan & Profile Split View', onClick: onOpenPlanProfileSplit },
            { id: 'v-d-perf', label: 'Performance & WebGL2 Hub', onClick: () => onOpenPlatformHub('performance') },
          ],
        },
        {
          id: 'v-workspace',
          label: 'Workspace',
          icon: <CmSheetIcon size={14} />,
          children: buildWorkspaceChildren(),
        },
        {
          id: 'v-panels',
          label: 'Panels',
          icon: <CmPanelsIcon size={14} />,
          children: buildPanelsChildren(),
        },
      ],
    },
    {
      id: 'insert',
      label: 'Insert',
      items: [
        {
          id: 'i-block',
          label: 'Block',
          icon: <CmBlocksIcon size={14} />,
          children: [
            { id: 'i-blk-ins', label: 'Insert Block', shortcut: 'I', icon: <CmBlocksIcon size={13} />, onClick: () => onExecuteCommand('INSERT') },
            { id: 'i-blk-create', label: 'Create Block', shortcut: 'B', onClick: () => onExecuteCommand('BLOCK') },
            ...(onImportBlockFile
              ? [{ id: 'i-blk-file', label: 'Import Block from File...', icon: <CmOpenFileIcon size={13} />, onClick: onImportBlockFile }]
              : []),
            { id: 'i-blk-panel', label: 'Show Blocks Library Panel', onClick: () => onToggleDockItem('panel_blocks') },
          ],
        },
        { id: 'i-image', label: 'Image', onClick: () => onExecuteCommand('IMAGEATTACH') },
        { id: 'i-pdf', label: 'PDF', icon: <PdfFileIcon size={14} />, onClick: () => onExecuteCommand('PDFATTACH') },
        { id: 'i-xref', label: 'External Reference', shortcut: 'XR', onClick: () => onExecuteCommand('XREF') },
      ],
    },
    {
      id: 'draw',
      label: 'Draw',
      items: [
        { id: 'd-line', label: 'Line', shortcut: 'L', icon: <CmLineIcon size={14} />, onClick: () => onExecuteCommand('LINE') },
        { id: 'd-pline', label: 'Polyline', shortcut: 'PL', icon: <CmPolylineIcon size={14} />, onClick: () => onExecuteCommand('PLINE') },
        { id: 'd-circle', label: 'Circle', shortcut: 'C', icon: <CmCircleIcon size={14} />, onClick: () => onExecuteCommand('CIRCLE') },
        { id: 'd-arc', label: 'Arc', shortcut: 'A', icon: <CmArcIcon size={14} />, onClick: () => onExecuteCommand('ARC') },
        { id: 'd-rect', label: 'Rectangle', shortcut: 'REC', icon: <CmRectIcon size={14} />, onClick: () => onExecuteCommand('RECTANG') },
      ],
    },
    {
      id: 'modify',
      label: 'Modify',
      items: [
        { id: 'm-move', label: 'Move', shortcut: 'M', icon: <CmMoveIcon size={14} />, onClick: () => onExecuteCommand('MOVE') },
        { id: 'm-copy', label: 'Copy', shortcut: 'CO', icon: <CmCopyIcon size={14} />, onClick: () => onExecuteCommand('COPY') },
        { id: 'm-rot', label: 'Rotate', shortcut: 'RO', icon: <CmRotateIcon size={14} />, onClick: () => onExecuteCommand('ROTATE') },
        { id: 'm-mir', label: 'Mirror', shortcut: 'MI', icon: <CmMirrorIcon size={14} />, onClick: () => onExecuteCommand('MIRROR') },
        { id: 'm-trim', label: 'Trim', shortcut: 'TR', icon: <CmTrimIcon size={14} />, onClick: () => onExecuteCommand('TRIM') },
        { id: 'm-ext', label: 'Extend', shortcut: 'EX', icon: <CmExtendIcon size={14} />, onClick: () => onExecuteCommand('EXTEND') },
      ],
    },
    {
      id: 'annotate',
      label: 'Annotate',
      items: [
        { id: 'a-text', label: 'Text', shortcut: 'DT', icon: <CmTextIcon size={14} />, onClick: () => onExecuteCommand('TEXT') },
        { id: 'a-mtext', label: 'MText', shortcut: 'MT', icon: <CmTextIcon size={14} />, onClick: () => onExecuteCommand('MTEXT') },
        {
          id: 'a-dim',
          label: 'Dimension',
          icon: <CmAnnotateIcon size={14} />,
          children: [
            { id: 'a-dli', label: 'Linear Dimension', shortcut: 'DLI', onClick: () => onExecuteCommand('DIMLINEAR') },
            { id: 'a-dal', label: 'Aligned Dimension', shortcut: 'DAL', onClick: () => onExecuteCommand('DIMALIGNED') },
            { id: 'a-dra', label: 'Radius Dimension', shortcut: 'DRA', onClick: () => onExecuteCommand('DIMRADIUS') },
            { id: 'a-dan', label: 'Angular Dimension', shortcut: 'DAN', onClick: () => onExecuteCommand('DIMANGULAR') },
          ],
        },
        { id: 'a-ldr', label: 'Leader', shortcut: 'MLD', icon: <CmLeaderIcon size={14} />, onClick: () => onExecuteCommand('MLEADER') },
      ],
    },
    {
      id: 'tools',
      label: 'Tools',
      items: [
        {
          id: 't-measure',
          label: 'Measure',
          icon: <CmMeasureIcon size={14} />,
          children: [
            { id: 't-m-dist', label: 'Distance', shortcut: 'DI', icon: <CmMeasureIcon size={13} />, onClick: () => onExecuteCommand('DIST') },
            { id: 't-m-area', label: 'Area & Perimeter', shortcut: 'AA', icon: <CmAreaIcon size={13} />, onClick: () => onExecuteCommand('AREA') },
            { id: 't-m-id', label: 'ID Point Coordinates', shortcut: 'ID', onClick: () => onExecuteCommand('ID') },
            { id: 't-m-list', label: 'List Entity Info', shortcut: 'LI', onClick: () => onExecuteCommand('LIST') },
            { id: 'sep-tm1', separator: true },
            { id: 't-m-rail', label: 'Railway Cant Editor', onClick: () => onOpenRailTool('cant_editor') },
            { id: 't-m-diff', label: 'Drawing Diff & Revisions', onClick: () => onOpenPlatformHub('diff') },
          ],
        },
        {
          id: 't-layers',
          label: 'Layer Tools',
          icon: <CmLayersIcon size={14} />,
          children: [
            { id: 't-l-iso', label: 'Isolate Layer', onClick: () => onExecuteCommand('LAYISO') },
            { id: 't-l-uniso', label: 'Unisolate Layers', onClick: () => onExecuteCommand('LAYUNISO') },
            { id: 't-l-mcur', label: 'Make Object Layer Current', onClick: () => onExecuteCommand('LAYMCUR') },
            { id: 'sep-tl1', separator: true },
            { id: 't-l-off', label: 'Layer Off', onClick: () => onExecuteCommand('LAYOFF') },
            { id: 't-l-on', label: 'Turn All Layers On', onClick: () => onExecuteCommand('LAYON') },
            { id: 't-l-frz', label: 'Freeze Layer', onClick: () => onExecuteCommand('LAYFRZ') },
            { id: 't-l-thw', label: 'Thaw All Layers', onClick: () => onExecuteCommand('LAYTHW') },
            { id: 'sep-tl2', separator: true },
            { id: 't-l-lck', label: 'Lock Layer', onClick: () => onExecuteCommand('LAYLCK') },
            { id: 't-l-ulk', label: 'Unlock Layer', onClick: () => onExecuteCommand('LAYULK') },
          ],
        },
        {
          id: 't-select',
          label: 'Selection Tools',
          icon: <CmSelectIcon size={14} />,
          children: [
            { id: 't-s-qsel', label: 'Quick Select...', onClick: () => onExecuteCommand('QSELECT') },
            { id: 't-s-sim', label: 'Select Similar', onClick: () => onExecuteCommand('SELECTSIMILAR') },
            { id: 't-s-flt', label: 'Selection Filter...', onClick: () => onExecuteCommand('FILTER') },
            { id: 'sep-ts1', separator: true },
            { id: 't-s-iso', label: 'Isolate Selected Objects', onClick: () => onExecuteCommand('ISOLATEOBJECTS') },
            { id: 't-s-hide', label: 'Hide Selected Objects', onClick: () => onExecuteCommand('HIDEOBJECTS') },
            { id: 't-s-uniso', label: 'End Object Isolation', onClick: () => onExecuteCommand('UNISOLATEOBJECTS') },
          ],
        },
        { id: 'sep-t-tb', separator: true },
        {
          id: 't-toolbars',
          label: 'Toolbars',
          icon: <CmPanelsIcon size={14} />,
          children: buildToolbarsChildren(),
        },
      ],
    },
    {
      id: 'manage',
      label: 'Manage',
      items: [
        { id: 'mg-layer', label: 'Layer Manager', shortcut: 'LA', icon: <CmLayersIcon size={14} />, onClick: () => onExecuteCommand('LAYER') },
        {
          id: 'mg-block',
          label: 'Block Manager',
          icon: <CmBlocksIcon size={14} />,
          children: [
            { id: 'mg-b-edit', label: 'Block Editor', shortcut: 'BE', onClick: () => onExecuteCommand('BEDIT') },
            { id: 'mg-b-new', label: 'Create Block Definition', shortcut: 'B', onClick: () => onExecuteCommand('BLOCK') },
            { id: 'mg-b-ins', label: 'Insert Block', shortcut: 'I', onClick: () => onExecuteCommand('INSERT') },
            { id: 'mg-b-panel', label: 'Toggle Blocks Panel', onClick: () => onToggleDockItem('panel_blocks') },
          ],
        },
        {
          id: 'mg-styles',
          label: 'Styles',
          icon: <CmPrefsIcon size={14} />,
          children: [
            { id: 'mg-st-txt', label: 'Text Styles', shortcut: 'ST', onClick: () => onExecuteCommand('STYLE') },
            { id: 'mg-st-dim', label: 'Dimension Styles', shortcut: 'D', onClick: () => onExecuteCommand('DIMSTYLE') },
            { id: 'mg-st-ml', label: 'Multiline Styles', onClick: () => onExecuteCommand('MLSTYLE') },
            { id: 'sep-mg1', separator: true },
            { id: 'mg-st-units', label: 'Drawing Units', icon: <CmUnitsIcon size={13} />, onClick: onOpenUnits },
            { id: 'mg-st-prefs', label: 'Studio Preferences', icon: <CmPrefsIcon size={13} />, onClick: onOpenSettings },
          ],
        },
      ],
    },
    {
      id: 'window',
      label: 'Window',
      items: [
        {
          id: 'w-docs',
          label: 'Drawing Windows',
          icon: <CmSheetIcon size={14} />,
          children: [
            ...tabs.map((tab) => ({
              id: `w-tab-${tab.id}`,
              label: `${tab.filename}${tab.isDirty ? ' *' : ''}`,
              checked: tab.id === activeTabId,
              icon: resolveFileIcon(tab.filename, 13),
              onClick: () => onSwitchTab?.(tab.id),
            })),
            ...(tabs.length > 0 ? [{ id: 'sep-wd1', separator: true }] : []),
            { id: 'w-new', label: 'New Drawing Window', shortcut: 'Ctrl+N', icon: <CmNewFileIcon size={13} />, onClick: onNewFile },
            { id: 'w-mvp', label: 'Multi-Viewport Layout', onClick: onOpenMultiViewport },
          ],
        },
        {
          id: 'w-toolbars',
          label: 'Toolbars',
          icon: <CmPanelsIcon size={14} />,
          children: buildToolbarsChildren(),
        },
        {
          id: 'w-panels',
          label: 'Panels',
          icon: <CmPanelsIcon size={14} />,
          children: buildPanelsChildren(),
        },
        {
          id: 'w-workspace',
          label: 'Workspace',
          icon: <CmSheetIcon size={14} />,
          children: buildWorkspaceChildren(),
        },
        { id: 'sep-w-mon', separator: true },
        ...(onFitFloatingToScreen
          ? [
              {
                id: 'w-fit-floating',
                label: 'Fit Floating Windows to Screen',
                onClick: onFitFloatingToScreen,
              },
            ]
          : []),
        ...(onArrangeFloatingWindows
          ? [
              {
                id: 'w-arrange-floating',
                label: 'Arrange Floating Windows',
                onClick: onArrangeFloatingWindows,
              },
            ]
          : []),
        {
          id: 'w-fullscreen',
          label: 'Toggle Fullscreen',
          onClick: () => {
            if (typeof document === 'undefined') return;
            if (document.fullscreenElement) {
              void document.exitFullscreen?.().catch(() => {});
            } else {
              void document.documentElement?.requestFullscreen?.().catch(() => {});
            }
          },
        },
      ],
    },
    {
      id: 'program',
      label: 'Program',
      items: [
        {
          id: 'prog-about',
          label: 'About CAD Master',
          onClick: onOpenAbout || (() => onOpenPlatformHub('performance')),
        },
        ...(onOpenAcknowledgements
          ? [
              {
                id: 'prog-acks',
                label: 'Open Source Acknowledgements…',
                onClick: onOpenAcknowledgements,
              },
            ]
          : []),
        { id: 'sep-prog1', separator: true },
        {
          id: 'prog-prefs',
          label: 'Studio Preferences…',
          shortcut: 'Ctrl+,',
          icon: <CmPrefsIcon size={14} />,
          onClick: onOpenSettings,
        },
        ...(onOpenPhase1Viewer
          ? [
              {
                id: 'prog-viewer',
                label: 'Open Read-Only DWG/DXF Viewer',
                onClick: onOpenPhase1Viewer,
              },
            ]
          : []),
      ],
    },
    {
      id: 'help',
      label: 'Help',
      items: [
        {
          id: 'h-center',
          label: 'Help Center',
          shortcut: 'Ctrl+K',
          icon: <CmSearchIcon size={14} />,
          onClick: onOpenHelpCenter || onOpenPalette,
        },
        {
          id: 'h-tutorials',
          label: 'Tutorials',
          children: [
            { id: 'h-tut-guide', label: 'Tool Guide & Command Reference', onClick: onOpenTutorials || onOpenHelpCenter || onOpenPalette },
            { id: 'h-tut-tpl', label: 'Starter Drawing Templates', icon: <DwtFileIcon size={13} />, onClick: onOpenTemplates },
            {
              id: 'h-tut-shortcuts',
              label: 'Keyboard Shortcut Manager…',
              onClick: onOpenShortcuts || (() => onOpenPlatformHub('macros')),
            },
            { id: 'h-tut-mac', label: 'Command Macros', onClick: () => onOpenPlatformHub('macros') },
            ...(onOpenPhase1Viewer
              ? [{ id: 'h-tut-viewer', label: 'Read-Only DWG/DXF Viewer', onClick: onOpenPhase1Viewer }]
              : []),
          ],
        },
      ],
    },
  ];

  const renderEntry = (item: MenuEntry, isSub = false) => {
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

    const hasChildren = Boolean(item.children && item.children.length > 0);
    const subOpen = !isSub && hasChildren && openSubmenu === item.id;

    return (
      <div
        key={item.id}
        className="relative"
        onMouseEnter={() => {
          if (!isSub) setOpenSubmenu(hasChildren ? item.id : null);
        }}
      >
        <button
          type="button"
          disabled={item.disabled}
          onClick={() => {
            if (item.disabled) return;
            if (hasChildren && !isSub) {
              setOpenSubmenu((prev) => (prev === item.id ? null : item.id));
              return;
            }
            closeAll();
            item.onClick?.();
          }}
          className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md text-[11.5px] transition-colors whitespace-nowrap disabled:opacity-40 ${
            subOpen
              ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-accent)]'
              : 'text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
          }`}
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
          <span className="flex items-center gap-1 shrink-0">
            {item.shortcut && (
              <span className="font-mono-cad text-[9.5px] text-[var(--cm-text-subtle)]">
                {item.shortcut}
              </span>
            )}
            {hasChildren && (
              <CmChevronDownIcon size={11} className="-rotate-90 text-[var(--cm-text-subtle)]" />
            )}
          </span>
        </button>

        {subOpen && item.children && (
          <div
            className={`cad-anim-menu absolute top-0 w-60 max-h-[70vh] overflow-y-auto cad-scroll rounded-xl border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] shadow-[var(--cm-shadow)] p-1.5 z-[160] ${
              flipRightMenu ? 'right-full mr-1' : 'left-full ml-1'
            }`}
          >
            {item.children.map((child) => renderEntry(child, true))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      ref={barRef}
      role="menubar"
      aria-label="Application Menu Bar"
      className="relative z-40 h-7 px-2 flex items-center justify-between bg-[var(--cm-surface-solid)] border-b border-[var(--cm-border)] text-[var(--cm-text)] shrink-0 select-none"
    >
      <div className="flex items-center gap-0.5 min-w-0 overflow-x-auto no-scrollbar sm:overflow-visible">
        {menus.map((menu) => {
          const isOpen = openMenu === menu.id;
          return (
            <div key={menu.id} className="relative shrink-0">
              <button
                type="button"
                role="menuitem"
                aria-expanded={isOpen}
                onMouseEnter={(e) => {
                  if (openMenu && openMenu !== menu.id) {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setFlipRightMenu(rect.left + 480 > window.innerWidth);
                    setOpenMenu(menu.id);
                    setOpenSubmenu(null);
                  }
                }}
                onClick={(e) => {
                  if (isOpen) {
                    closeAll();
                  } else {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setFlipRightMenu(rect.left + 480 > window.innerWidth);
                    setOpenMenu(menu.id);
                    setOpenSubmenu(null);
                  }
                }}
                className={`h-6 px-2 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap ${
                  isOpen
                    ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-accent)]'
                    : 'text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
                }`}
              >
                {menu.label}
              </button>

              {isOpen && (
                <div
                  className={`cad-anim-menu fixed sm:absolute top-auto mt-1 w-56 rounded-xl border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] shadow-[var(--cm-shadow)] p-1.5 z-[140] ${
                    flipRightMenu ? 'right-2 sm:right-0 left-auto' : 'left-2 sm:left-0'
                  }`}
                >
                  {menu.items.map((item) => renderEntry(item, false))}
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
