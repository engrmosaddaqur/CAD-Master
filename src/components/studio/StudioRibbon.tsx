import React, { useState } from 'react';
import {
  DxfFileIcon,
  LandXmlFileIcon,
  PdfFileIcon,
  SvgFileIcon,
} from './StudioFileIcons';
import {
  CmAnnotateIcon,
  CmArcIcon,
  CmAreaIcon,
  CmArrayIcon,
  CmBlocksIcon,
  CmChamferIcon,
  CmChevronDownIcon,
  CmChevronUpIcon,
  CmCircleIcon,
  CmCopyIcon,
  CmCorridorIcon,
  CmDiffIcon,
  CmEllipseIcon,
  CmExplodeIcon,
  CmExtendIcon,
  CmFilletIcon,
  CmFitViewIcon,
  CmGridIcon,
  CmHatchIcon,
  CmJoinIcon,
  CmLayersIcon,
  CmLeaderIcon,
  CmLineIcon,
  CmMeasureIcon,
  CmMirrorIcon,
  CmModel3DIcon,
  CmMoveIcon,
  CmOffsetIcon,
  CmOpenFileIcon,
  CmOrthoIcon,
  CmPlatformIcon,
  CmPlotIcon,
  CmPointIcon,
  CmPolarIcon,
  CmPolygonIcon,
  CmPolylineIcon,
  CmPrefsIcon,
  CmRailIcon,
  CmRectIcon,
  CmRotateIcon,
  CmScaleIcon,
  CmSearchIcon,
  CmSelectIcon,
  CmSheetIcon,
  CmSnapIcon,
  CmSplineIcon,
  CmTableIcon,
  CmTextIcon,
  CmTrashIcon,
  CmTrimIcon,
  CmUnitsIcon,
} from './StudioIcons';
import type { CadCommandId } from '../../engine/commands';
import type { RailToolModalId } from '../RailToolsModal';
import type { PlatformHubTab } from './StudioPlatformHub';
import type { StudioDockItemId } from '../../engine/studioDocking';

export type StudioRibbonTabId =
  | 'home'
  | 'insert'
  | 'annotate'
  | 'view'
  | 'layers'
  | 'measure'
  | 'engineering'
  | 'tools'
  | 'output';

interface RibbonItem {
  id: string;
  label: string;
  hint?: string;
  icon: React.ReactNode;
  command?: CadCommandId;
  active?: boolean;
  onClick?: () => void;
}

interface RibbonGroup {
  id: string;
  label: string;
  items: RibbonItem[];
}

interface StudioRibbonProps {
  activeCommand: CadCommandId | null;
  gridOn: boolean;
  orthoOn: boolean;
  osnapOn: boolean;
  polarOn: boolean;
  onExecuteCommand: (cmd: CadCommandId) => void;
  onClearSelection: () => void;
  onToggleSetting: (key: 'grid' | 'ortho' | 'osnap' | 'polar') => void;
  onOpenFile: () => void;
  onOpenTemplates: () => void;
  onImportBlockFile: () => void;
  onExportDxf: () => void;
  onExportSvg: () => void;
  onExportPdf: () => void;
  onOpenPlot: () => void;
  onOpenUnits: () => void;
  onOpenSettings: () => void;
  onOpenMultiViewport: () => void;
  onOpenPlanProfileSplit: () => void;
  onOpenCivilStudio: (tab: 'objects' | 'surfaces' | 'pipes' | 'profiles' | 'assemblies' | 'data' | 'panorama') => void;
  onOpenRailTool: (tab: RailToolModalId) => void;
  onOpenPlatformHub: (tab: PlatformHubTab) => void;
  onToggleDockItem: (id: StudioDockItemId) => void;
  onOpenPalette: () => void;
}

const TABS: Array<{ id: StudioRibbonTabId; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'insert', label: 'Insert' },
  { id: 'annotate', label: 'Annotate' },
  { id: 'view', label: 'View' },
  { id: 'layers', label: 'Layers' },
  { id: 'measure', label: 'Measure' },
  { id: 'engineering', label: 'Engineering' },
  { id: 'tools', label: 'Tools' },
  { id: 'output', label: 'Output' },
];

export const StudioRibbon: React.FC<StudioRibbonProps> = ({
  activeCommand,
  gridOn,
  orthoOn,
  osnapOn,
  polarOn,
  onExecuteCommand,
  onClearSelection,
  onToggleSetting,
  onOpenFile,
  onOpenTemplates,
  onImportBlockFile,
  onExportDxf,
  onExportSvg,
  onExportPdf,
  onOpenPlot,
  onOpenUnits,
  onOpenSettings,
  onOpenMultiViewport,
  onOpenPlanProfileSplit,
  onOpenCivilStudio,
  onOpenRailTool,
  onOpenPlatformHub,
  onToggleDockItem,
  onOpenPalette,
}) => {
  const RIBBON_HEIGHT_KEY = 'cadmaster_studio_ribbon_height_v1';
  const [activeTab, setActiveTab] = useState<StudioRibbonTabId>('home');
  const [collapsed, setCollapsed] = useState(false);
  const [ribbonHeight, setRibbonHeight] = useState<number>(() => {
    try {
      const saved = Number(window.localStorage.getItem(RIBBON_HEIGHT_KEY));
      return Number.isFinite(saved) && saved >= 56 && saved <= 160 ? saved : 92;
    } catch {
      return 92;
    }
  });

  const handleRibbonResizeStart = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture?.(e.pointerId);
    const startY = e.clientY;
    const startH = ribbonHeight;
    const prevSelect = document.body.style.userSelect;
    document.body.style.userSelect = 'none';
    const onMove = (ev: PointerEvent) => {
      const nextH = Math.max(56, Math.min(160, Math.round(startH + (ev.clientY - startY))));
      setRibbonHeight(nextH);
      try {
        window.localStorage.setItem(RIBBON_HEIGHT_KEY, String(nextH));
      } catch {
        // ignore
      }
    };
    const onUp = () => {
      document.body.style.userSelect = prevSelect;
      el.releasePointerCapture?.(e.pointerId);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const groupsByTab: Record<StudioRibbonTabId, RibbonGroup[]> = {
    home: [
      {
        id: 'draw',
        label: 'Draw',
        items: [
          { id: 'r-sel', label: 'Select', hint: 'Esc', icon: <CmSelectIcon size={20} />, active: !activeCommand, onClick: onClearSelection },
          { id: 'r-line', label: 'Line', hint: 'L', icon: <CmLineIcon size={20} />, command: 'LINE' },
          { id: 'r-pl', label: 'Polyline', hint: 'PL', icon: <CmPolylineIcon size={20} />, command: 'PLINE' },
          { id: 'r-cir', label: 'Circle', hint: 'C', icon: <CmCircleIcon size={20} />, command: 'CIRCLE' },
          { id: 'r-arc', label: 'Arc', hint: 'A', icon: <CmArcIcon size={20} />, command: 'ARC' },
          { id: 'r-rect', label: 'Rectangle', hint: 'REC', icon: <CmRectIcon size={20} />, command: 'RECTANG' },
        ],
      },
      {
        id: 'modify',
        label: 'Modify',
        items: [
          { id: 'r-mv', label: 'Move', hint: 'M', icon: <CmMoveIcon size={20} />, command: 'MOVE' },
          { id: 'r-co', label: 'Copy', hint: 'CO', icon: <CmCopyIcon size={20} />, command: 'COPY' },
          { id: 'r-ro', label: 'Rotate', hint: 'RO', icon: <CmRotateIcon size={20} />, command: 'ROTATE' },
          { id: 'r-mi', label: 'Mirror', hint: 'MI', icon: <CmMirrorIcon size={20} />, command: 'MIRROR' },
          { id: 'r-sc', label: 'Scale', hint: 'SC', icon: <CmScaleIcon size={20} />, command: 'SCALE' },
        ],
      },
      {
        id: 'edit',
        label: 'Edit',
        items: [
          { id: 'r-tr', label: 'Trim', hint: 'TR', icon: <CmTrimIcon size={20} />, command: 'TRIM' },
          { id: 'r-ex', label: 'Extend', hint: 'EX', icon: <CmExtendIcon size={20} />, command: 'EXTEND' },
          { id: 'r-fil', label: 'Fillet', hint: 'F', icon: <CmFilletIcon size={20} />, command: 'FILLET' },
          { id: 'r-cha', label: 'Chamfer', hint: 'CHA', icon: <CmChamferIcon size={20} />, command: 'CHAMFER' },
        ],
      },
      {
        id: 'annot',
        label: 'Annotation',
        items: [
          { id: 'r-txt', label: 'Text', hint: 'DT', icon: <CmTextIcon size={20} />, command: 'TEXT' },
          { id: 'r-mtxt', label: 'MText', hint: 'MT', icon: <CmTextIcon size={20} />, command: 'MTEXT' },
          { id: 'r-dim', label: 'Dimension', hint: 'DLI', icon: <CmAnnotateIcon size={20} />, command: 'DIMLINEAR' },
        ],
      },
      {
        id: 'layers',
        label: 'Layers',
        items: [
          { id: 'r-lay', label: 'Layers', icon: <CmLayersIcon size={20} />, onClick: () => onToggleDockItem('panel_layers') },
        ],
      },
      {
        id: 'measure',
        label: 'Measure',
        items: [
          { id: 'r-di', label: 'Distance', hint: 'DI', icon: <CmMeasureIcon size={20} />, command: 'DIST' },
          { id: 'r-aa', label: 'Area', hint: 'AA', icon: <CmAreaIcon size={20} />, command: 'AREA' },
        ],
      },
      {
        id: 'eng',
        label: 'Engineering',
        items: [
          { id: 'r-rail', label: 'Rail Tools', icon: <CmRailIcon size={20} />, onClick: () => onOpenRailTool('cant_editor') },
        ],
      },
      {
        id: 'output',
        label: 'Output',
        items: [
          { id: 'r-plot', label: 'Print', hint: 'Ctrl+P', icon: <CmPlotIcon size={20} />, onClick: onOpenPlot },
          { id: 'r-pdf', label: 'Export PDF', icon: <PdfFileIcon size={22} />, onClick: onExportPdf },
        ],
      },
    ],
    insert: [
      {
        id: 'ins-files',
        label: 'Import',
        items: [
          { id: 'i-open', label: 'Open File', hint: 'Ctrl+O', icon: <CmOpenFileIcon size={20} />, onClick: onOpenFile },
          { id: 'i-tpl', label: 'Templates', icon: <CmSheetIcon size={20} />, onClick: onOpenTemplates },
          { id: 'i-xml', label: 'LandXML', icon: <LandXmlFileIcon size={22} />, onClick: () => onOpenCivilStudio('data') },
        ],
      },
      {
        id: 'ins-blk',
        label: 'Blocks & Objects',
        items: [
          { id: 'i-blk', label: 'Blocks Panel', icon: <CmBlocksIcon size={20} />, onClick: () => onToggleDockItem('panel_blocks') },
          { id: 'i-newblk', label: 'Create Block', hint: 'B', icon: <CmBlocksIcon size={20} />, command: 'BLOCK' },
          { id: 'i-impblk', label: 'Import Block', icon: <CmOpenFileIcon size={20} />, onClick: onImportBlockFile },
          { id: 'i-tbl', label: 'Table', hint: 'TB', icon: <CmTableIcon size={20} />, command: 'TABLE' },
          { id: 'i-hatch', label: 'Hatch', hint: 'H', icon: <CmHatchIcon size={20} />, command: 'HATCH' },
        ],
      },
      {
        id: 'ins-prim',
        label: 'More Shapes',
        items: [
          { id: 'i-pol', label: 'Polygon', hint: 'POL', icon: <CmPolygonIcon size={20} />, command: 'POLYGON' },
          { id: 'i-ell', label: 'Ellipse', hint: 'EL', icon: <CmEllipseIcon size={20} />, command: 'ELLIPSE' },
          { id: 'i-spl', label: 'Spline', hint: 'SPL', icon: <CmSplineIcon size={20} />, command: 'SPLINE' },
          { id: 'i-pt', label: 'Point', hint: 'PO', icon: <CmPointIcon size={20} />, command: 'POINT' },
        ],
      },
    ],
    annotate: [
      {
        id: 'an-text',
        label: 'Text',
        items: [
          { id: 'a-dt', label: 'Single Text', hint: 'DT', icon: <CmTextIcon size={20} />, command: 'TEXT' },
          { id: 'a-mt', label: 'MText', hint: 'MT', icon: <CmTextIcon size={20} />, command: 'MTEXT' },
          { id: 'a-mld', label: 'Leader', hint: 'MLD', icon: <CmLeaderIcon size={20} />, command: 'MLEADER' },
        ],
      },
      {
        id: 'an-dim',
        label: 'Dimensions',
        items: [
          { id: 'a-dli', label: 'Linear', hint: 'DLI', icon: <CmAnnotateIcon size={20} />, command: 'DIMLINEAR' },
          { id: 'a-dal', label: 'Aligned', hint: 'DAL', icon: <CmMeasureIcon size={20} />, command: 'DIMALIGNED' },
          { id: 'a-dra', label: 'Radius', hint: 'DRA', icon: <CmCircleIcon size={20} />, command: 'DIMRADIUS' },
          { id: 'a-dan', label: 'Angular', hint: 'DAN', icon: <CmArcIcon size={20} />, command: 'DIMANGULAR' },
        ],
      },
      {
        id: 'an-tbl',
        label: 'Tables & Hatch',
        items: [
          { id: 'a-tb', label: 'Table', hint: 'TB', icon: <CmTableIcon size={20} />, command: 'TABLE' },
          { id: 'a-h', label: 'Hatch Fill', hint: 'H', icon: <CmHatchIcon size={20} />, command: 'HATCH' },
        ],
      },
    ],
    view: [
      {
        id: 'v-nav',
        label: 'Navigate',
        items: [
          { id: 'v-fit', label: 'Extents', hint: 'ZE', icon: <CmFitViewIcon size={20} />, command: 'ZOOM_EXTENTS' },
          { id: 'v-win', label: 'Window', hint: 'ZW', icon: <CmSearchIcon size={20} />, command: 'ZOOM_WINDOW' },
          { id: 'v-pan', label: 'Pan', hint: 'P', icon: <CmMoveIcon size={20} />, command: 'PAN' },
        ],
      },
      {
        id: 'v-layout',
        label: 'Viewports',
        items: [
          { id: 'v-mvp', label: 'Multi-View', icon: <CmSheetIcon size={20} />, onClick: onOpenMultiViewport },
          { id: 'v-spl', label: 'Plan/Profile', icon: <CmCorridorIcon size={20} />, onClick: onOpenPlanProfileSplit },
          { id: 'v-3d', label: '3D Sample', icon: <CmModel3DIcon size={20} />, command: 'SAMPLE_WORLD3D' },
        ],
      },
      {
        id: 'v-draft',
        label: 'Drafting Aids',
        items: [
          { id: 'v-gr', label: 'Grid', icon: <CmGridIcon size={20} />, active: gridOn, onClick: () => onToggleSetting('grid') },
          { id: 'v-or', label: 'Ortho', icon: <CmOrthoIcon size={20} />, active: orthoOn, onClick: () => onToggleSetting('ortho') },
          { id: 'v-sn', label: 'OSnap', icon: <CmSnapIcon size={20} />, active: osnapOn, onClick: () => onToggleSetting('osnap') },
          { id: 'v-po', label: 'Polar', icon: <CmPolarIcon size={20} />, active: polarOn, onClick: () => onToggleSetting('polar') },
        ],
      },
    ],
    layers: [
      {
        id: 'ly-mgr',
        label: 'Layer Control',
        items: [
          { id: 'l-panel', label: 'Layers Panel', icon: <CmLayersIcon size={20} />, onClick: () => onToggleDockItem('panel_layers') },
          { id: 'l-props', label: 'Properties', icon: <CmSelectIcon size={20} />, onClick: () => onToggleDockItem('panel_properties') },
          { id: 'l-units', label: 'Units', icon: <CmUnitsIcon size={20} />, onClick: onOpenUnits },
        ],
      },
      {
        id: 'ly-clean',
        label: 'Cleanup',
        items: [
          { id: 'l-over', label: 'Overkill', icon: <CmTrashIcon size={20} />, command: 'OVERKILL' },
          { id: 'l-join', label: 'Join', hint: 'J', icon: <CmJoinIcon size={20} />, command: 'JOIN' },
          { id: 'l-exp', label: 'Explode', hint: 'X', icon: <CmExplodeIcon size={20} />, command: 'EXPLODE' },
        ],
      },
    ],
    measure: [
      {
        id: 'ms-tools',
        label: 'Inquiry',
        items: [
          { id: 'm-di', label: 'Distance', hint: 'DI', icon: <CmMeasureIcon size={20} />, command: 'DIST' },
          { id: 'm-aa', label: 'Area', hint: 'AA', icon: <CmAreaIcon size={20} />, command: 'AREA' },
          { id: 'm-id', label: 'Coordinates', hint: 'ID', icon: <CmPointIcon size={20} />, command: 'ID' },
          { id: 'm-rad', label: 'Radius', icon: <CmCircleIcon size={20} />, command: 'MEASURERADIUS' },
          { id: 'm-ang', label: 'Angle', icon: <CmArcIcon size={20} />, command: 'MEASUREANGLE' },
        ],
      },
      {
        id: 'ms-settings',
        label: 'Scale & Units',
        items: [
          { id: 'm-units', label: 'Units', icon: <CmUnitsIcon size={20} />, onClick: onOpenUnits },
          { id: 'm-cal', label: 'Calibrate', icon: <CmScaleIcon size={20} />, command: 'CALIBRATE' },
        ],
      },
    ],
    engineering: [
      {
        id: 'eng-civil',
        label: 'Civil & Corridor',
        items: [
          { id: 'e-aln', label: 'Alignment', hint: 'ALN', icon: <CmCorridorIcon size={20} />, command: 'CIVILALIGNMENT' },
          { id: 'e-prof', label: 'Profile', hint: 'PROF', icon: <CmPolylineIcon size={20} />, command: 'CIVILPROFILE' },
          { id: 'e-tin', label: 'TIN Surface', icon: <CmAreaIcon size={20} />, command: 'TIN_SURFACE' },
          { id: 'e-surf', label: 'Volumes', icon: <CmCorridorIcon size={20} />, onClick: () => onOpenCivilStudio('surfaces') },
          { id: 'e-pipe', label: 'Pipes', icon: <CmJoinIcon size={20} />, onClick: () => onOpenCivilStudio('pipes') },
        ],
      },
      {
        id: 'eng-rail',
        label: 'Railway',
        items: [
          { id: 'e-cant', label: 'Cant Editor', icon: <CmRailIcon size={20} />, onClick: () => onOpenRailTool('cant_editor') },
          { id: 'e-turn', label: 'Turnouts', icon: <CmRailIcon size={20} />, onClick: () => onOpenRailTool('turnout_catalog') },
          { id: 'e-reg', label: 'Regression', icon: <CmSplineIcon size={20} />, onClick: () => onOpenRailTool('regression') },
          { id: 'e-spr', label: 'Clothoid', icon: <CmSplineIcon size={20} />, onClick: () => onOpenPlatformHub('spiral') },
        ],
      },
      {
        id: 'eng-gis',
        label: 'GIS & 3D',
        items: [
          { id: 'e-crs', label: 'CRS / GIS', icon: <CmPlatformIcon size={20} />, onClick: () => onOpenPlatformHub('crs') },
          { id: 'e-3d', label: '3D Corridor', icon: <CmModel3DIcon size={20} />, command: 'CORRIDOR_3D' },
        ],
      },
    ],
    tools: [
      {
        id: 'tl-adv',
        label: 'Modify & Clean',
        items: [
          { id: 't-off', label: 'Offset', hint: 'O', icon: <CmOffsetIcon size={20} />, command: 'OFFSET' },
          { id: 't-arr', label: 'Array', hint: 'AR', icon: <CmArrayIcon size={20} />, command: 'ARRAY' },
          { id: 't-qsel', label: 'Quick Select', icon: <CmSearchIcon size={20} />, command: 'QSELECT' },
          { id: 't-diff', label: 'Drawing Diff', icon: <CmDiffIcon size={20} />, onClick: () => onOpenPlatformHub('diff') },
        ],
      },
      {
        id: 'tl-sys',
        label: 'Workspace',
        items: [
          { id: 't-pal', label: 'Commands', hint: 'Ctrl+K', icon: <CmSearchIcon size={20} />, onClick: onOpenPalette },
          { id: 't-mac', label: 'Macros', icon: <CmPlatformIcon size={20} />, onClick: () => onOpenPlatformHub('macros') },
          { id: 't-pref', label: 'Preferences', icon: <CmPrefsIcon size={20} />, onClick: onOpenSettings },
        ],
      },
    ],
    output: [
      {
        id: 'out-plot',
        label: 'Plot & Sheets',
        items: [
          { id: 'o-plot', label: 'Plot / Print', hint: 'Ctrl+P', icon: <CmPlotIcon size={20} />, onClick: onOpenPlot },
          { id: 'o-mvp', label: 'Multi-View', icon: <CmSheetIcon size={20} />, onClick: onOpenMultiViewport },
          { id: 'o-batch', label: 'Batch Plot', icon: <CmSheetIcon size={20} />, onClick: () => onOpenPlatformHub('exchange') },
        ],
      },
      {
        id: 'out-exp',
        label: 'Export',
        items: [
          { id: 'o-pdf', label: 'Export PDF', icon: <PdfFileIcon size={22} />, onClick: onExportPdf },
          { id: 'o-dxf', label: 'Export DXF', icon: <DxfFileIcon size={22} />, onClick: onExportDxf },
          { id: 'o-svg', label: 'Export SVG', icon: <SvgFileIcon size={22} />, onClick: onExportSvg },
        ],
      },
    ],
  };

  const groups = groupsByTab[activeTab];

  return (
    <section
      aria-label="Command Ribbon"
      className="relative z-30 shrink-0 bg-[var(--cm-surface-solid)] border-b border-[var(--cm-border)] select-none"
    >
      {/* Ribbon Tab Strip */}
      <div className="flex items-center justify-between h-7 px-2 border-b border-[var(--cm-border)] bg-[var(--cm-surface-muted)]">
        <div role="tablist" aria-label="Ribbon Tabs" className="flex items-center gap-0.5 overflow-x-auto no-scrollbar">
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setActiveTab(tab.id);
                  if (collapsed) setCollapsed(false);
                }}
                className={`h-7 px-3 text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 rounded-t-md border-t border-x ${
                  active
                    ? 'bg-[var(--cm-accent)] text-[var(--cm-accent-fg)] border-[var(--cm-accent)] font-semibold'
                    : 'bg-transparent text-[var(--cm-text-muted)] border-transparent hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          title={collapsed ? 'Expand ribbon' : 'Collapse ribbon'}
          aria-label={collapsed ? 'Expand ribbon' : 'Collapse ribbon'}
          className="w-6 h-5 rounded flex items-center justify-center text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] shrink-0 ml-2"
        >
          {collapsed ? <CmChevronDownIcon size={12} /> : <CmChevronUpIcon size={12} />}
        </button>
      </div>

      {/* Ribbon Tool Groups */}
      {!collapsed && (
        <>
          <div
            style={{ height: ribbonHeight }}
            className="flex items-stretch gap-1 px-2 py-1.5 overflow-x-auto no-scrollbar bg-[var(--cm-surface-solid)]"
          >
            {groups.map((group) => (
              <div
                key={group.id}
                className="flex flex-col justify-between px-1.5 py-1 rounded-md border border-[var(--cm-border)] bg-[var(--cm-surface-muted)]/60 shrink-0"
              >
                <div className="flex items-center gap-0.5 flex-1 min-h-0">
                  {group.items.map((item) => {
                    const isActive = Boolean(
                      item.active || (item.command && item.command === activeCommand)
                    );
                    const compact = ribbonHeight < 78;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          if (item.onClick) item.onClick();
                          else if (item.command) onExecuteCommand(item.command);
                        }}
                        title={item.hint ? `${item.label} (${item.hint})` : item.label}
                        className={`rounded-md flex items-center justify-center transition-colors border whitespace-nowrap shrink-0 ${
                          compact
                            ? 'h-full px-2 flex-row gap-1.5 text-[11px]'
                            : 'min-w-[48px] h-full min-h-[46px] px-1.5 flex-col gap-1 text-[10.5px] leading-none'
                        } ${
                          isActive
                            ? 'bg-[var(--cm-accent-soft)] border-[var(--cm-accent)] text-[var(--cm-text)] font-semibold'
                            : 'bg-transparent border-transparent text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] hover:border-[var(--cm-border)]'
                        }`}
                      >
                        <span className={isActive ? 'text-[var(--cm-cyan)]' : 'text-[var(--cm-cyan)]/90'}>
                          {item.icon}
                        </span>
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
                {ribbonHeight >= 76 && (
                  <div className="text-center text-[9.5px] font-medium text-[var(--cm-text-subtle)] pt-1 leading-none">
                    {group.label}
                  </div>
                )}
              </div>
            ))}
          </div>
          <div
            role="separator"
            aria-orientation="horizontal"
            onPointerDown={handleRibbonResizeStart}
            onDoubleClick={() => {
              setRibbonHeight(92);
              try {
                window.localStorage.setItem(RIBBON_HEIGHT_KEY, '92');
              } catch {
                // ignore
              }
            }}
            title="Drag to resize ribbon height (double-click to reset)"
            className="group h-[5px] -mt-[2px] w-full cursor-row-resize flex items-center justify-center touch-none select-none z-20"
          >
            <div className="h-[2px] w-full bg-transparent group-hover:bg-[var(--cm-accent)] group-active:bg-[var(--cm-cyan)] transition-colors" />
          </div>
        </>
      )}
    </section>
  );
};
