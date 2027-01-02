import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CmdFileIcon,
  DwgFileIcon,
  DxfFileIcon,
  LandXmlFileIcon,
  PdfFileIcon,
} from './StudioFileIcons';
import {
  CmCloseIcon,
  CmMoonIcon,
  CmSearchIcon,
  CmSunIcon,
  CmSystemIcon,
} from './StudioIcons';
import type { CadCommandId } from '../../engine/commands';
import type { StudioWorkspaceId } from './studioTypes';
import type { UiThemePreference } from '../../engine/uiTheme';
import type { RailToolModalId } from '../RailToolsModal';
import {
  STUDIO_DOCK_CATALOG,
  type StudioDockItemId,
  type StudioLayoutPresetId,
} from '../../engine/studioDocking';

interface PaletteAction {
  id: string;
  title: string;
  group: string;
  keywords: string;
  shortcut?: string;
  icon?: React.ReactNode;
  run: () => void;
}

interface StudioPaletteModalProps {
  open: boolean;
  onClose: () => void;
  onExecuteCommand: (cmd: CadCommandId) => void;
  onChangeWorkspace: (ws: StudioWorkspaceId) => void;
  onChangeTheme: (pref: UiThemePreference) => void;
  onOpenCivilStudio: (tab: 'objects' | 'surfaces' | 'pipes' | 'profiles' | 'assemblies' | 'data' | 'panorama') => void;
  onOpenPlanProfileSplit: () => void;
  onOpenRailTool: (tab: RailToolModalId) => void;
  onOpenPlatformHub: (tab: 'performance' | 'storage' | 'crs' | 'spiral' | 'exchange' | 'diff' | 'macros') => void;
  onFileAction: (action: 'new' | 'open' | 'save' | 'save_cmd' | 'save_as' | 'export_dxf' | 'export_dwg_server' | 'export_svg' | 'export_pdf' | 'plot') => void;
  onToggleClassicShell: () => void;
  onToggleDockItem?: (id: StudioDockItemId) => void;
  onApplyLayoutPreset?: (preset: StudioLayoutPresetId) => void;
  onResetDockLayout?: () => void;
  onOpenPhase1Viewer?: () => void;
  onSelectAllVisible?: () => void;
  onInvertSelection?: () => void;
  onCycleSelectionFilter?: () => void;
  onOpenCollab?: () => void;
}

export const StudioPaletteModal: React.FC<StudioPaletteModalProps> = ({
  open,
  onClose,
  onExecuteCommand,
  onChangeWorkspace,
  onChangeTheme,
  onOpenCivilStudio,
  onOpenPlanProfileSplit,
  onOpenRailTool,
  onOpenPlatformHub,
  onFileAction,
  onToggleClassicShell,
  onToggleDockItem,
  onApplyLayoutPreset,
  onResetDockLayout,
  onOpenPhase1Viewer,
  onSelectAllVisible,
  onInvertSelection,
  onCycleSelectionFilter,
  onOpenCollab,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const actions = useMemo<PaletteAction[]>(() => [
    // Workspaces
    { id: 'ws-draft', title: 'Switch to Drafting (2D)', group: 'Workspaces', keywords: '2d draw drafting', run: () => onChangeWorkspace('drafting') },
    { id: 'ws-model', title: 'Switch to Modeling (3D)', group: 'Workspaces', keywords: '3d solid orbit', run: () => onChangeWorkspace('modeling') },
    { id: 'ws-corr', title: 'Switch to Corridor (Civil)', group: 'Workspaces', keywords: 'civil highway alignment surface', run: () => onChangeWorkspace('corridor') },
    { id: 'ws-rail', title: 'Switch to Rail Lab', group: 'Workspaces', keywords: 'railway track cant turnout', run: () => onChangeWorkspace('rail') },
    { id: 'ws-sheet', title: 'Switch to Sheets (Plot)', group: 'Workspaces', keywords: 'layout paper print pdf', run: () => onChangeWorkspace('sheets') },

    // Theme
    { id: 'th-light', title: 'Theme: Light (Daylight Paper)', group: 'Appearance', keywords: 'theme light white bright', icon: <CmSunIcon size={15} />, run: () => onChangeTheme('light') },
    { id: 'th-dark', title: 'Theme: Dark (Obsidian Studio)', group: 'Appearance', keywords: 'theme dark night black', icon: <CmMoonIcon size={15} />, run: () => onChangeTheme('dark') },
    { id: 'th-sys', title: 'Theme: System Default', group: 'Appearance', keywords: 'theme system auto os', icon: <CmSystemIcon size={15} />, run: () => onChangeTheme('system') },

    // File (.dwg default + .cmd native)
    { id: 'f-new', title: 'New Drawing (.dwg)', group: 'File', keywords: 'new blank dwg', shortcut: 'Ctrl+N', icon: <DwgFileIcon size={17} />, run: () => onFileAction('new') },
    { id: 'f-open', title: 'Open / Import File (.dwg, .cmd, .dxf)', group: 'File', keywords: 'open import cmd dxf dwg', shortcut: 'Ctrl+O', icon: <CmdFileIcon size={17} />, run: () => onFileAction('open') },
    { id: 'f-save', title: 'Save Drawing (.dwg Default)', group: 'File', keywords: 'save dwg default', shortcut: 'Ctrl+S', icon: <DwgFileIcon size={17} />, run: () => onFileAction('save') },
    { id: 'f-cmd', title: 'Save as CAD MASTER Native (.cmd)', group: 'File', keywords: 'save cmd native cadmaster checksum', icon: <CmdFileIcon size={17} />, run: () => onFileAction('save_cmd') },
    { id: 'f-dxf', title: 'Export DXF', group: 'File', keywords: 'export dxf', icon: <DxfFileIcon size={17} />, run: () => onFileAction('export_dxf') },
    { id: 'f-dwg-srv', title: 'Export Binary DWG (Server)', group: 'File', keywords: 'export binary dwg server dwgwrite oda', icon: <DwgFileIcon size={17} />, run: () => onFileAction('export_dwg_server') },
    { id: 'f-pdf', title: 'Export PDF', group: 'File', keywords: 'export pdf print', icon: <PdfFileIcon size={17} />, run: () => onFileAction('export_pdf') },
    { id: 'f-plot', title: 'Plot / Print Dialog', group: 'File', keywords: 'plot print sheet', shortcut: 'Ctrl+P', run: () => onFileAction('plot') },

    // Drafting
    { id: 'c-line', title: 'Draw Line', group: 'Drafting', keywords: 'line segment l', shortcut: 'L', run: () => onExecuteCommand('LINE') },
    { id: 'c-pline', title: 'Draw Polyline', group: 'Drafting', keywords: 'pline polyline pl', shortcut: 'PL', run: () => onExecuteCommand('PLINE') },
    { id: 'c-rect', title: 'Draw Rectangle', group: 'Drafting', keywords: 'rect rectangle box rec', shortcut: 'REC', run: () => onExecuteCommand('RECTANG') },
    { id: 'c-circle', title: 'Draw Circle', group: 'Drafting', keywords: 'circle c', shortcut: 'C', run: () => onExecuteCommand('CIRCLE') },
    { id: 'c-arc', title: 'Draw Arc', group: 'Drafting', keywords: 'arc curve a', shortcut: 'A', run: () => onExecuteCommand('ARC') },
    { id: 'c-spline', title: 'Draw Spline', group: 'Drafting', keywords: 'spline bezier spl', shortcut: 'SPL', run: () => onExecuteCommand('SPLINE') },
    { id: 'c-hatch', title: 'Hatch Fill', group: 'Drafting', keywords: 'hatch pattern gradient h', shortcut: 'H', run: () => onExecuteCommand('HATCH') },

    // Modify
    { id: 'c-move', title: 'Move Objects', group: 'Modify', keywords: 'move m', shortcut: 'M', run: () => onExecuteCommand('MOVE') },
    { id: 'c-copy', title: 'Copy Objects', group: 'Modify', keywords: 'copy duplicate co cp', shortcut: 'CO', run: () => onExecuteCommand('COPY') },
    { id: 'c-rotate', title: 'Rotate Objects', group: 'Modify', keywords: 'rotate turn ro', shortcut: 'RO', run: () => onExecuteCommand('ROTATE') },
    { id: 'c-mirror', title: 'Mirror Objects', group: 'Modify', keywords: 'mirror flip mi', shortcut: 'MI', run: () => onExecuteCommand('MIRROR') },
    { id: 'c-trim', title: 'Trim Geometry', group: 'Modify', keywords: 'trim cut tr', shortcut: 'TR', run: () => onExecuteCommand('TRIM') },
    { id: 'c-extend', title: 'Extend Geometry', group: 'Modify', keywords: 'extend ex', shortcut: 'EX', run: () => onExecuteCommand('EXTEND') },
    { id: 'c-offset', title: 'Offset Curve', group: 'Modify', keywords: 'offset parallel o', shortcut: 'O', run: () => onExecuteCommand('OFFSET') },
    { id: 'c-fillet', title: 'Fillet Corner', group: 'Modify', keywords: 'fillet radius f', shortcut: 'F', run: () => onExecuteCommand('FILLET') },

    // Annotate
    { id: 'c-mtext', title: 'Multiline Text', group: 'Annotate', keywords: 'text mtext label mt', shortcut: 'MT', run: () => onExecuteCommand('MTEXT') },
    { id: 'c-dimlin', title: 'Linear Dimension', group: 'Annotate', keywords: 'dimension measure linear dli', shortcut: 'DLI', run: () => onExecuteCommand('DIMLINEAR') },
    { id: 'c-mleader', title: 'Multileader Callout', group: 'Annotate', keywords: 'leader callout mld', shortcut: 'MLD', run: () => onExecuteCommand('MLEADER') },
    { id: 'c-table', title: 'Insert Table', group: 'Annotate', keywords: 'table schedule grid tb', shortcut: 'TB', run: () => onExecuteCommand('TABLE') },

    // Corridor & Rail
    { id: 'cv-aln', title: 'Create Alignment', group: 'Corridor & Rail', keywords: 'alignment horizontal pi aln', shortcut: 'ALN', run: () => onExecuteCommand('CIVILALIGNMENT') },
    { id: 'cv-prof', title: 'Create Vertical Profile', group: 'Corridor & Rail', keywords: 'profile grade pvi prof', shortcut: 'PROF', run: () => onExecuteCommand('CIVILPROFILE') },
    { id: 'cv-split', title: 'Plan & Profile Split View', group: 'Corridor & Rail', keywords: 'plan profile split view', run: onOpenPlanProfileSplit },
    { id: 'cv-tin', title: 'Build TIN Surface', group: 'Corridor & Rail', keywords: 'tin surface terrain contour', run: () => onExecuteCommand('TIN_SURFACE') },
    { id: 'cv-cant', title: 'Rail Cant Editor & Diagram', group: 'Corridor & Rail', keywords: 'cant superelevation rail', run: () => onOpenRailTool('cant_editor') },
    { id: 'cv-turn', title: 'Turnout & Crossover Catalog', group: 'Corridor & Rail', keywords: 'turnout crossover switch rail', run: () => onOpenRailTool('turnout_catalog') },
    { id: 'cv-reg', title: 'Horizontal Regression Analysis', group: 'Corridor & Rail', keywords: 'regression fit rail', run: () => onOpenRailTool('regression') },
    { id: 'cv-data', title: 'Import / Export DXF & LandXML', group: 'Corridor & Rail', keywords: 'landxml dxf exchange import export', icon: <LandXmlFileIcon size={17} />, run: () => onOpenCivilStudio('data') },

    // Platform Hub (Capacity, Performance, Engineering, Collaboration)
    { id: 'hub-perf', title: 'Performance & 50k Benchmark', group: 'Platform Hub', keywords: 'benchmark webgl2 worker performance speed', run: () => onOpenPlatformHub('performance') },
    { id: 'hub-store', title: 'IndexedDB & Compressed .cmd v2', group: 'Platform Hub', keywords: 'storage indexeddb cmdz compress thumbnail', icon: <CmdFileIcon size={17} />, run: () => onOpenPlatformHub('storage') },
    { id: 'hub-crs', title: 'CRS / UTM / BTM & GeoJSON', group: 'Platform Hub', keywords: 'crs gis utm btm wgs84 geojson epsg', run: () => onOpenPlatformHub('crs') },
    { id: 'hub-spiral', title: 'Clothoid Spiral & Cant Ramp', group: 'Platform Hub', keywords: 'spiral clothoid euler ts sc cs st cant', run: () => onOpenPlatformHub('spiral') },
    { id: 'hub-xml', title: 'LandXML 1.2 & Batch Plot Book', group: 'Platform Hub', keywords: 'landxml batch sheet plot book pdf', icon: <LandXmlFileIcon size={17} />, run: () => onOpenPlatformHub('exchange') },
    { id: 'hub-diff', title: 'Revisions & Drawing Diff Compare', group: 'Platform Hub', keywords: 'diff compare revision snapshot history', shortcut: 'Alt+D', run: () => onOpenPlatformHub('diff') },
    { id: 'hub-macro', title: 'Custom Shortcuts & Command Macros', group: 'Platform Hub', keywords: 'shortcut hotkey macro automate', run: () => onOpenPlatformHub('macros') },
    ...(onOpenCollab
      ? [{ id: 'hub-collab', title: 'Cloud Collaboration, Locks & Reviews', group: 'Platform Hub', keywords: 'collab presence lock comment review team share cloud', run: onOpenCollab }]
      : []),

    // Selection & Layers Quick Actions
    ...(onCycleSelectionFilter
      ? [{ id: 'sel-filter-cycle', title: 'Cycle Selection Object Filter', group: 'Selection', keywords: 'filter selection type cycle lines text dimensions blocks hatches', shortcut: 'Alt+F', run: onCycleSelectionFilter }]
      : []),
    ...(onSelectAllVisible
      ? [{ id: 'sel-all-vis', title: 'Select All Visible Objects', group: 'Selection', keywords: 'select all visible filter objects', run: onSelectAllVisible }]
      : []),
    ...(onInvertSelection
      ? [{ id: 'sel-invert', title: 'Invert Selection', group: 'Selection', keywords: 'invert reverse toggle selection', shortcut: 'Ctrl+Shift+I', run: onInvertSelection }]
      : []),
    { id: 'lay-iso-quick', title: 'Isolate Selected Layers (LAYISO)', group: 'Layers', keywords: 'isolate layer layiso focus hide others', shortcut: 'Alt+I', run: () => onExecuteCommand('LAYISO') },
    { id: 'lay-uniso-quick', title: 'Restore Isolated Layers (LAYUNISO)', group: 'Layers', keywords: 'restore unisolate layer layuniso show all', shortcut: 'Alt+U', run: () => onExecuteCommand('LAYUNISO') },

    ...(onToggleDockItem
      ? STUDIO_DOCK_CATALOG.map((m) => ({
          id: `dock-${m.id}`,
          title: `Toggle ${m.title}`,
          group: 'Window & Dock',
          keywords: `dock float panel toolbar palette ${m.title.toLowerCase()} ${m.shortTitle.toLowerCase()}`,
          run: () => onToggleDockItem(m.id),
        }))
      : []),
    ...(onApplyLayoutPreset
      ? [
          { id: 'lay-def', title: 'Layout Preset: Studio Balanced', group: 'Window & Dock', keywords: 'layout preset balanced default', run: () => onApplyLayoutPreset('default') },
          { id: 'lay-min', title: 'Layout Preset: Focus Canvas', group: 'Window & Dock', keywords: 'layout preset minimal clean focus', run: () => onApplyLayoutPreset('minimal') },
          { id: 'lay-eng', title: 'Layout Preset: Engineering Suite', group: 'Window & Dock', keywords: 'layout preset engineering civil rail', run: () => onApplyLayoutPreset('engineering') },
          { id: 'lay-flt', title: 'Layout Preset: Floating Palettes', group: 'Window & Dock', keywords: 'layout preset float windows', run: () => onApplyLayoutPreset('floating') },
        ]
      : []),
    ...(onResetDockLayout
      ? [
          { id: 'lay-reset', title: 'Reset Docking Layout to Default', group: 'Window & Dock', keywords: 'reset restore dock layout default', run: onResetDockLayout },
        ]
      : []),

    ...(onOpenPhase1Viewer
      ? [
          {
            id: 'viewer-phase1',
            title: 'Open CAD Master 2D Viewer (Read-Only)',
            group: 'View',
            keywords: 'viewer phase1 read only dwg dxf snap measure web worker',
            run: onOpenPhase1Viewer,
          },
        ]
      : []),

    { id: 'ui-toggle', title: 'Switch to Classic Menu/Ribbon Layout', group: 'Appearance', keywords: 'classic legacy ribbon menu', run: onToggleClassicShell },
  ], [
    onApplyLayoutPreset,
    onChangeTheme,
    onChangeWorkspace,
    onExecuteCommand,
    onFileAction,
    onOpenCivilStudio,
    onOpenPhase1Viewer,
    onOpenPlanProfileSplit,
    onOpenPlatformHub,
    onOpenRailTool,
    onResetDockLayout,
    onSelectAllVisible,
    onInvertSelection,
    onCycleSelectionFilter,
    onOpenCollab,
    onToggleClassicShell,
    onToggleDockItem,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.group.toLowerCase().includes(q) ||
        a.keywords.toLowerCase().includes(q) ||
        (a.shortcut || '').toLowerCase().includes(q)
    );
  }, [actions, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  if (!open) return null;

  const runItem = (idx: number) => {
    const item = filtered[idx];
    if (!item) return;
    onClose();
    item.run();
  };

  return (
    <div
      className="cad-anim-backdrop fixed inset-0 z-[100] bg-black/45 backdrop-blur-[2px] flex items-start justify-center pt-[12vh] px-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="cad-anim-window w-full max-w-xl rounded-2xl cm-surface-solid overflow-hidden">
        <div className="flex items-center gap-2.5 px-4 h-12 border-b border-[var(--cm-border)]">
          <CmSearchIcon size={16} className="text-[var(--cm-text-subtle)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((i) => Math.min(filtered.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                runItem(activeIndex);
              }
            }}
            placeholder="Search tools, .cmd/.dwg files, workspaces, or themes..."
            className="flex-1 bg-transparent text-[13px] text-[var(--cm-text)] placeholder:text-[var(--cm-text-subtle)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-[var(--cm-text-muted)] hover:bg-[var(--cm-surface-hover)]"
            aria-label="Close command palette"
          >
            <CmCloseIcon size={15} />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto cad-scroll p-2 space-y-0.5">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-[12px] text-[var(--cm-text-subtle)]">
              No matching commands found for "{query}".
            </div>
          ) : (
            filtered.map((item, idx) => {
              const selected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => runItem(idx)}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-left text-[12.5px] transition-colors ${
                    selected
                      ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-text)]'
                      : 'text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {item.icon && <span className="shrink-0 flex items-center text-[var(--cm-text-muted)]">{item.icon}</span>}
                    <span className="truncate font-medium">{item.title}</span>
                    <span className="text-[11px] text-[var(--cm-text-subtle)] whitespace-nowrap shrink-0">
                      · {item.group}
                    </span>
                  </div>
                  {item.shortcut && (
                    <span className="font-mono-cad text-[10.5px] text-[var(--cm-text-subtle)] shrink-0">
                      {item.shortcut}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
