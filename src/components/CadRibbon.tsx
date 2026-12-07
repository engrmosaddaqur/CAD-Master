import React from 'react';
import {
  ChevronUp,
  ChevronDown,
  Layers,
  Eye,
  EyeOff,
  Snowflake,
  Lock,
  Unlock,
  Box,
  Scissors,
  Copy,
  ClipboardPaste,
  CheckSquare,
  Ruler,
  LocateFixed,
  Search,
  Sliders,
  FolderOpen,
  FileUp,
  Printer,
  RefreshCw,
  Compass,
  Hand,
  Maximize2,
  ScanSearch,
  ZoomIn,
  ZoomOut,
  Palette,
  Wrench,
  Settings,
  HelpCircle,
  Grid,
  FileText,
  Sparkles,
  PenTool,
  Edit3,
  Undo2,
  Monitor,
  LayoutGrid,
} from 'lucide-react';
import { CadToolIcon } from './CadIcons';
import type { CadCommandId } from '../engine/commands';
import type { DrawingDocument } from '../engine/types';
import type { RightPanelTab } from './RightPanels';

export type RibbonTabId = 'Home' | 'Insert' | 'Annotate' | 'View' | 'Manage' | 'Express Tools';

interface CadRibbonProps {
  doc: DrawingDocument;
  activeTab: RibbonTabId;
  collapsed: boolean;
  onChangeTab: (tab: RibbonTabId) => void;
  onToggleCollapsed: () => void;
  activeCommand: CadCommandId | null;
  selectedCount: number;
  showRightPanels: boolean;
  activeRightTab: RightPanelTab;
  showFileTabs: boolean;
  showLayoutTabs: boolean;
  isModelSpace: boolean;
  onExecuteCommand: (cmd: CadCommandId) => void;
  onFileAction: (
    action: 'new_dwg' | 'open' | 'save' | 'saveas' | 'dwg_info' | 'print'
  ) => void;
  onEditAction: (action: 'cut_clip' | 'copy_clip' | 'paste_clip' | 'select_all') => void;
  onSetActiveLayer: (layerId: string) => void;
  onToggleActiveLayerProp: (prop: 'visible' | 'frozen' | 'locked') => void;
  onTogglePanelTab: (tab: RightPanelTab) => void;
  onOpenModal: (
    modal: 'dimstyle' | 'units' | 'print' | 'settings' | 'templates' | 'dwg_notice' | 'tool_guide' | 'toolbar_customize'
  ) => void;
  onOpenFind: () => void;
  onCycleBgColor: () => void;
  onToggleFileTabs: () => void;
  onToggleLayoutTabs: () => void;
  onToggleModelPaper: () => void;
}

const RIBBON_TABS: RibbonTabId[] = [
  'Home',
  'Insert',
  'Annotate',
  'View',
  'Manage',
  'Express Tools',
];

export const CadRibbon: React.FC<CadRibbonProps> = ({
  doc,
  activeTab,
  collapsed,
  onChangeTab,
  onToggleCollapsed,
  activeCommand,
  selectedCount,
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
  onTogglePanelTab,
  onOpenModal,
  onOpenFind,
  onCycleBgColor,
  onToggleFileTabs,
  onToggleLayoutTabs,
  onToggleModelPaper,
}) => {
  const activeLayer = doc.layers.find((l) => l.id === doc.activeLayerId) || doc.layers[0];
  const activeDimStyle = doc.dimStyles.find((d) => d.id === doc.activeDimStyleId) || doc.dimStyles[0];
  const activeTextStyle = doc.textStyles.find((t) => t.id === doc.activeTextStyleId) || doc.textStyles[0];

  return (
    <div className="bg-[#2a2f38] border-b border-[#1c2026] select-none shrink-0">
      {/* Ribbon Tab Strip */}
      <div className="flex items-center gap-0.5 px-2 h-6 bg-[#20242c] border-b border-[#3b4351] text-[11px] overflow-x-auto cad-scroll">
        {RIBBON_TABS.map((tab) => {
          const isActive = !collapsed && activeTab === tab;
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
              className={`px-2.5 h-5.5 mt-0.5 rounded-t-xs border-x border-t transition-colors whitespace-nowrap shrink-0 ${
                isActive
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
          className="ml-1.5 px-1.5 h-4.5 flex items-center justify-center rounded-xs border border-[#434b59] bg-[#2a303a] hover:bg-[#3a4250] text-[#cbd5e1] hover:text-white shrink-0"
        >
          {collapsed ? <ChevronDown size={11} /> : <ChevronUp size={11} />}
        </button>
      </div>

      {/* Ribbon Panel Row */}
      {!collapsed && (
        <div className="flex items-stretch h-[78px] bg-[#343b46] border-t border-[#454e5d] overflow-x-auto cad-scroll px-1 py-0.5">
          {activeTab === 'Home' && (
            <>
              {/* DRAW */}
              <RibbonGroup title="Draw">
                <div className="flex items-stretch gap-0.5 h-full">
                  <LargeBtn
                    icon={<CadToolIcon command="LINE" size={24} />}
                    label="Line"
                    active={activeCommand === 'LINE'}
                    onClick={() => onExecuteCommand('LINE')}
                  />
                  <LargeBtn
                    icon={<CadToolIcon command="PLINE" size={24} />}
                    label="Polyline"
                    active={activeCommand === 'PLINE'}
                    onClick={() => onExecuteCommand('PLINE')}
                  />
                  <LargeBtn
                    icon={<CadToolIcon command="CIRCLE" size={24} />}
                    label="Circle"
                    active={activeCommand === 'CIRCLE'}
                    onClick={() => onExecuteCommand('CIRCLE')}
                  />
                  <LargeBtn
                    icon={<CadToolIcon command="ARC" size={24} />}
                    label="Arc"
                    active={activeCommand === 'ARC'}
                    onClick={() => onExecuteCommand('ARC')}
                  />
                  <div className="grid grid-cols-2 grid-rows-3 gap-x-1 gap-y-0.5 pl-0.5 justify-center">
                    <MiniBtn
                      icon={<CadToolIcon command="RECTANG" size={13} />}
                      label="Rect"
                      active={activeCommand === 'RECTANG'}
                      onClick={() => onExecuteCommand('RECTANG')}
                    />
                    <MiniBtn
                      icon={<CadToolIcon command="ELLIPSE" size={13} />}
                      label="Ellipse"
                      active={activeCommand === 'ELLIPSE'}
                      onClick={() => onExecuteCommand('ELLIPSE')}
                    />
                    <MiniBtn
                      icon={<CadToolIcon command="POLYGON" size={13} />}
                      label="Polygon"
                      active={activeCommand === 'POLYGON'}
                      onClick={() => onExecuteCommand('POLYGON')}
                    />
                    <MiniBtn
                      icon={<CadToolIcon command="SPLINE" size={13} />}
                      label="Spline"
                      active={activeCommand === 'SPLINE'}
                      onClick={() => onExecuteCommand('SPLINE')}
                    />
                    <MiniBtn
                      icon={<CadToolIcon command="HATCH" size={13} />}
                      label="Hatch"
                      active={activeCommand === 'HATCH'}
                      onClick={() => onExecuteCommand('HATCH')}
                    />
                    <MiniBtn
                      icon={<CadToolIcon command="MLINE" size={13} />}
                      label="MLine"
                      active={activeCommand === 'MLINE'}
                      onClick={() => onExecuteCommand('MLINE')}
                    />
                  </div>
                </div>
              </RibbonGroup>

              {/* MODIFY */}
              <RibbonGroup title="Modify">
                <div className="grid grid-cols-4 grid-rows-3 gap-x-1 gap-y-0.5 h-full items-center">
                  <MiniBtn icon={<CadToolIcon command="MOVE" size={13} />} label="Move" active={activeCommand === 'MOVE'} onClick={() => onExecuteCommand('MOVE')} />
                  <MiniBtn icon={<CadToolIcon command="ROTATE" size={13} />} label="Rotate" active={activeCommand === 'ROTATE'} onClick={() => onExecuteCommand('ROTATE')} />
                  <MiniBtn icon={<CadToolIcon command="TRIM" size={13} />} label="Trim" active={activeCommand === 'TRIM'} onClick={() => onExecuteCommand('TRIM')} />
                  <MiniBtn icon={<CadToolIcon command="ERASE" size={13} />} label="Erase" active={activeCommand === 'ERASE'} onClick={() => onExecuteCommand('ERASE')} />

                  <MiniBtn icon={<CadToolIcon command="COPY" size={13} />} label="Copy" active={activeCommand === 'COPY'} onClick={() => onExecuteCommand('COPY')} />
                  <MiniBtn icon={<CadToolIcon command="MIRROR" size={13} />} label="Mirror" active={activeCommand === 'MIRROR'} onClick={() => onExecuteCommand('MIRROR')} />
                  <MiniBtn icon={<CadToolIcon command="EXTEND" size={13} />} label="Extend" active={activeCommand === 'EXTEND'} onClick={() => onExecuteCommand('EXTEND')} />
                  <MiniBtn icon={<CadToolIcon command="EXPLODE" size={13} />} label="Explode" active={activeCommand === 'EXPLODE'} onClick={() => onExecuteCommand('EXPLODE')} />

                  <MiniBtn icon={<CadToolIcon command="STRETCH" size={13} />} label="Stretch" active={activeCommand === 'STRETCH'} onClick={() => onExecuteCommand('STRETCH')} />
                  <MiniBtn icon={<CadToolIcon command="SCALE" size={13} />} label="Scale" active={activeCommand === 'SCALE'} onClick={() => onExecuteCommand('SCALE')} />
                  <MiniBtn icon={<CadToolIcon command="FILLET" size={13} />} label="Fillet" active={activeCommand === 'FILLET'} onClick={() => onExecuteCommand('FILLET')} />
                  <MiniBtn icon={<CadToolIcon command="OFFSET" size={13} />} label="Offset" active={activeCommand === 'OFFSET'} onClick={() => onExecuteCommand('OFFSET')} />
                </div>
              </RibbonGroup>

              {/* ANNOTATION */}
              <RibbonGroup title="Annotation">
                <div className="flex items-stretch gap-0.5 h-full">
                  <LargeBtn
                    icon={<CadToolIcon command="TEXT" size={24} />}
                    label="Text"
                    active={activeCommand === 'TEXT' || activeCommand === 'MTEXT'}
                    onClick={() => onExecuteCommand('MTEXT')}
                  />
                  <LargeBtn
                    icon={<CadToolIcon command="DIMLINEAR" size={24} />}
                    label="Dimension"
                    active={activeCommand === 'DIMLINEAR'}
                    onClick={() => onExecuteCommand('DIMLINEAR')}
                  />
                  <div className="flex flex-col justify-between py-0.5 pl-0.5">
                    <MiniBtn
                      icon={<CadToolIcon command="DIMALIGNED" size={13} />}
                      label="Aligned"
                      active={activeCommand === 'DIMALIGNED'}
                      onClick={() => onExecuteCommand('DIMALIGNED')}
                    />
                    <MiniBtn
                      icon={<CadToolIcon command="LEADER" size={13} />}
                      label="Leader"
                      active={activeCommand === 'LEADER' || activeCommand === 'MLEADER'}
                      onClick={() => onExecuteCommand('MLEADER')}
                    />
                    <MiniBtn
                      icon={<CadToolIcon command="TABLE" size={13} />}
                      label="Table"
                      active={activeCommand === 'TABLE'}
                      onClick={() => onExecuteCommand('TABLE')}
                    />
                  </div>
                </div>
              </RibbonGroup>

              {/* LAYERS */}
              <RibbonGroup title="Layers">
                <div className="flex items-stretch gap-1.5 h-full">
                  <LargeBtn
                    icon={<Layers size={22} className="text-[#38bdf8]" />}
                    label="Layer Props"
                    active={showRightPanels && activeRightTab === 'layers'}
                    onClick={() => onTogglePanelTab('layers')}
                  />
                  <div className="flex flex-col justify-center gap-1 min-w-[138px]">
                    <div className="flex items-center gap-1.5 bg-[#242932] border border-[#4a5364] rounded-xs px-1.5 py-0.5">
                      <span
                        className="w-2.5 h-2.5 rounded-xs border border-white/25 shrink-0"
                        style={{ backgroundColor: activeLayer?.color || '#ffffff' }}
                      />
                      <select
                        value={doc.activeLayerId}
                        onChange={(e) => onSetActiveLayer(e.target.value)}
                        title="Current Active Layer"
                        className="bg-transparent text-[11px] text-white focus:outline-none flex-1 min-w-0"
                      >
                        {doc.layers.map((l) => (
                          <option key={l.id} value={l.id} className="bg-[#1e232c] text-white">
                            {l.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => onToggleActiveLayerProp('visible')}
                        title={activeLayer?.visible ? 'Turn Current Layer OFF' : 'Turn Current Layer ON'}
                        className={`flex-1 flex items-center justify-center gap-1 py-0.5 rounded-xs border text-[10px] ${
                          activeLayer?.visible
                            ? 'bg-[#2a313c] border-[#454f60] text-[#fde68a]'
                            : 'bg-[#20242c] border-[#363e4c] text-[#64748b]'
                        }`}
                      >
                        {activeLayer?.visible ? <Eye size={11} /> : <EyeOff size={11} />}
                        <span>On</span>
                      </button>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => onToggleActiveLayerProp('frozen')}
                        title={activeLayer?.frozen ? 'Thaw Current Layer' : 'Freeze Current Layer'}
                        className={`flex-1 flex items-center justify-center gap-1 py-0.5 rounded-xs border text-[10px] ${
                          activeLayer?.frozen
                            ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#7dd3fc]'
                            : 'bg-[#2a313c] border-[#454f60] text-[#cbd5e1]'
                        }`}
                      >
                        <Snowflake size={11} />
                        <span>Freeze</span>
                      </button>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => onToggleActiveLayerProp('locked')}
                        title={activeLayer?.locked ? 'Unlock Current Layer' : 'Lock Current Layer'}
                        className={`flex-1 flex items-center justify-center gap-1 py-0.5 rounded-xs border text-[10px] ${
                          activeLayer?.locked
                            ? 'bg-[#f59e0b]/20 border-[#f59e0b] text-[#fde68a]'
                            : 'bg-[#2a313c] border-[#454f60] text-[#cbd5e1]'
                        }`}
                      >
                        {activeLayer?.locked ? <Lock size={11} /> : <Unlock size={11} />}
                        <span>Lock</span>
                      </button>
                    </div>
                  </div>
                </div>
              </RibbonGroup>

              {/* BLOCK */}
              <RibbonGroup title="Block">
                <div className="flex items-stretch gap-0.5 h-full">
                  <LargeBtn
                    icon={<CadToolIcon command="INSERT" size={24} />}
                    label="Insert"
                    active={activeCommand === 'INSERT'}
                    onClick={() => onExecuteCommand('INSERT')}
                  />
                  <div className="flex flex-col justify-between py-0.5">
                    <MiniBtn
                      icon={<CadToolIcon command="BLOCK" size={13} />}
                      label="Create"
                      active={activeCommand === 'BLOCK'}
                      onClick={() => onExecuteCommand('BLOCK')}
                    />
                    <MiniBtn
                      icon={<Box size={13} className="text-[#38bdf8]" />}
                      label="Palette"
                      active={showRightPanels && activeRightTab === 'blocks'}
                      onClick={() => onTogglePanelTab('blocks')}
                    />
                    <MiniBtn
                      icon={<Edit3 size={13} className="text-[#fde68a]" />}
                      label="Edit Txt"
                      active={activeCommand === 'TEXTEDIT'}
                      onClick={() => onExecuteCommand('TEXTEDIT')}
                    />
                  </div>
                </div>
              </RibbonGroup>

              {/* PROPERTIES */}
              <RibbonGroup title="Properties">
                <div className="flex items-stretch gap-1 h-full">
                  <LargeBtn
                    icon={<CadToolIcon command="MATCHPROP" size={24} />}
                    label="Match Prop"
                    active={activeCommand === 'MATCHPROP'}
                    onClick={() => onExecuteCommand('MATCHPROP')}
                  />
                  <div className="flex flex-col justify-between py-0.5">
                    <div className="flex items-center gap-1.5 px-1.5 py-0.5 rounded-xs bg-[#242932] border border-[#444d5d] text-[10.5px] text-[#e2e8f0]">
                      <span
                        className="w-2.5 h-2.5 rounded-xs border border-white/25"
                        style={{ backgroundColor: activeLayer?.color || '#ffffff' }}
                      />
                      <span className="truncate max-w-[74px]">
                        {activeLayer?.linetype || 'Continuous'}
                      </span>
                    </div>
                    <MiniBtn
                      icon={<Sliders size={13} className="text-[#38bdf8]" />}
                      label="Properties"
                      active={showRightPanels && activeRightTab === 'properties'}
                      onClick={() => onTogglePanelTab('properties')}
                    />
                    <MiniBtn
                      icon={<Compass size={13} className="text-[#38bdf8]" />}
                      label={`Units (${doc.settings.units})`}
                      onClick={() => onOpenModal('units')}
                    />
                  </div>
                </div>
              </RibbonGroup>

              {/* UTILITIES */}
              <RibbonGroup title="Utilities">
                <div className="flex items-stretch gap-0.5 h-full">
                  <LargeBtn
                    icon={<Ruler size={22} className="text-[#fde68a]" />}
                    label="Measure"
                    active={activeCommand === 'DIST'}
                    onClick={() => onExecuteCommand('DIST')}
                  />
                  <div className="flex flex-col justify-between py-0.5">
                    <MiniBtn
                      icon={<CadToolIcon command="CALIBRATE" size={13} />}
                      label="Calibrate"
                      active={activeCommand === 'CALIBRATE'}
                      onClick={() => onExecuteCommand('CALIBRATE')}
                    />
                    <MiniBtn
                      icon={<ScanSearch size={13} className="text-[#38bdf8]" />}
                      label="Quick Sel"
                      onClick={() => onExecuteCommand('QSELECT')}
                    />
                    <MiniBtn
                      icon={<LocateFixed size={13} className="text-[#4ade80]" />}
                      label="ID Point"
                      active={activeCommand === 'ID'}
                      onClick={() => onExecuteCommand('ID')}
                    />
                  </div>
                </div>
              </RibbonGroup>

              {/* CLIPBOARD */}
              <RibbonGroup title="Clipboard" last>
                <div className="flex items-stretch gap-0.5 h-full">
                  <LargeBtn
                    icon={<ClipboardPaste size={22} className="text-[#fde68a]" />}
                    label="Paste"
                    onClick={() => onEditAction('paste_clip')}
                  />
                  <div className="flex flex-col justify-between py-0.5">
                    <MiniBtn
                      icon={<Scissors size={13} />}
                      label="Cut"
                      disabled={selectedCount === 0}
                      onClick={() => onEditAction('cut_clip')}
                    />
                    <MiniBtn
                      icon={<Copy size={13} />}
                      label="Copy"
                      disabled={selectedCount === 0}
                      onClick={() => onEditAction('copy_clip')}
                    />
                    <MiniBtn
                      icon={<CheckSquare size={13} />}
                      label="Sel All"
                      onClick={() => onEditAction('select_all')}
                    />
                  </div>
                </div>
              </RibbonGroup>
            </>
          )}

          {activeTab === 'Insert' && (
            <>
              <RibbonGroup title="Block">
                <div className="flex items-stretch gap-0.5 h-full">
                  <LargeBtn icon={<CadToolIcon command="INSERT" size={24} />} label="Insert" active={activeCommand === 'INSERT'} onClick={() => onExecuteCommand('INSERT')} />
                  <LargeBtn icon={<Box size={22} className="text-[#38bdf8]" />} label="Blocks" active={showRightPanels && activeRightTab === 'blocks'} onClick={() => onTogglePanelTab('blocks')} />
                  <div className="flex flex-col justify-between py-0.5">
                    <MiniBtn icon={<CadToolIcon command="BLOCK" size={13} />} label="Create Blk" active={activeCommand === 'BLOCK'} onClick={() => onExecuteCommand('BLOCK')} />
                    <MiniBtn icon={<CadToolIcon command="EXPLODE" size={13} />} label="Explode" active={activeCommand === 'EXPLODE'} onClick={() => onExecuteCommand('EXPLODE')} />
                    <MiniBtn icon={<CadToolIcon command="JOIN" size={13} />} label="Join" active={activeCommand === 'JOIN'} onClick={() => onExecuteCommand('JOIN')} />
                  </div>
                </div>
              </RibbonGroup>
              <RibbonGroup title="Import & Formats">
                <div className="flex items-stretch gap-0.5 h-full">
                  <LargeBtn icon={<FolderOpen size={22} className="text-[#fde68a]" />} label="Open DWG" onClick={() => onFileAction('open')} />
                  <LargeBtn icon={<FileUp size={22} className="text-[#fb7185]" />} label="PDF Import" onClick={() => onFileAction('open')} />
                  <LargeBtn icon={<RefreshCw size={22} className="text-[#38bdf8]" />} label="DWG->DXF" onClick={() => onFileAction('dwg_info')} />
                  <LargeBtn icon={<PenTool size={22} className="text-[#4ade80]" />} label="Templates" onClick={() => onOpenModal('templates')} />
                </div>
              </RibbonGroup>
              <RibbonGroup title="Layout & Output" last>
                <div className="flex items-stretch gap-0.5 h-full">
                  <LargeBtn icon={<LayoutGrid size={22} className="text-[#38bdf8]" />} label="Viewport" active={activeCommand === 'MVIEW'} onClick={() => onExecuteCommand('MVIEW')} />
                  <LargeBtn icon={<Printer size={22} className="text-[#e2e8f0]" />} label="Plot PDF" onClick={() => onFileAction('print')} />
                </div>
              </RibbonGroup>
            </>
          )}

          {activeTab === 'Annotate' && (
            <>
              <RibbonGroup title="Text">
                <div className="flex items-stretch gap-1 h-full">
                  <LargeBtn icon={<CadToolIcon command="MTEXT" size={24} />} label="Multiline" active={activeCommand === 'MTEXT'} onClick={() => onExecuteCommand('MTEXT')} />
                  <div className="flex flex-col justify-between py-0.5 min-w-[120px]">
                    <div className="px-1.5 py-0.5 rounded-xs bg-[#242932] border border-[#444d5d] text-[10.5px] text-[#e2e8f0] truncate">
                      Style: {activeTextStyle?.name || 'Standard'}
                    </div>
                    <MiniBtn icon={<CadToolIcon command="TEXT" size={13} />} label="Single Text" active={activeCommand === 'TEXT'} onClick={() => onExecuteCommand('TEXT')} />
                    <MiniBtn icon={<Search size={13} className="text-[#38bdf8]" />} label="Find Text" onClick={onOpenFind} />
                  </div>
                  <LargeBtn icon={<Edit3 size={22} className="text-[#fde68a]" />} label="Edit Text" active={activeCommand === 'TEXTEDIT'} onClick={() => onExecuteCommand('TEXTEDIT')} />
                </div>
              </RibbonGroup>

              <RibbonGroup title="Dimensions">
                <div className="flex items-stretch gap-0.5 h-full">
                  <LargeBtn icon={<CadToolIcon command="DIMLINEAR" size={24} />} label="Linear" active={activeCommand === 'DIMLINEAR'} onClick={() => onExecuteCommand('DIMLINEAR')} />
                  <div className="flex flex-col justify-between py-0.5 min-w-[130px]">
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => onOpenModal('dimstyle')}
                      title="Open Dimension Style Manager"
                      className="px-1.5 py-0.5 rounded-xs bg-[#242932] hover:bg-[#2f3644] border border-[#444d5d] text-[10.5px] text-[#7dd3fc] text-left truncate"
                    >
                      Style: {activeDimStyle?.name || 'ISO-25'}
                    </button>
                    <div className="grid grid-cols-2 gap-0.5">
                      <MiniBtn icon={<CadToolIcon command="DIMALIGNED" size={13} />} label="Aligned" active={activeCommand === 'DIMALIGNED'} onClick={() => onExecuteCommand('DIMALIGNED')} />
                      <MiniBtn icon={<CadToolIcon command="DIMANGULAR" size={13} />} label="Angular" active={activeCommand === 'DIMANGULAR'} onClick={() => onExecuteCommand('DIMANGULAR')} />
                      <MiniBtn icon={<CadToolIcon command="DIMRADIUS" size={13} />} label="Radius" active={activeCommand === 'DIMRADIUS'} onClick={() => onExecuteCommand('DIMRADIUS')} />
                      <MiniBtn icon={<CadToolIcon command="DIMDIAMETER" size={13} />} label="Diam" active={activeCommand === 'DIMDIAMETER'} onClick={() => onExecuteCommand('DIMDIAMETER')} />
                    </div>
                  </div>
                  <div className="flex flex-col justify-between py-0.5">
                    <MiniBtn icon={<CadToolIcon command="DIMCONTINUE" size={13} />} label="Continue" active={activeCommand === 'DIMCONTINUE'} onClick={() => onExecuteCommand('DIMCONTINUE')} />
                    <MiniBtn icon={<CadToolIcon command="DIMBASELINE" size={13} />} label="Baseline" active={activeCommand === 'DIMBASELINE'} onClick={() => onExecuteCommand('DIMBASELINE')} />
                    <MiniBtn icon={<CadToolIcon command="DIMORDINATE" size={13} />} label="Ordinate" active={activeCommand === 'DIMORDINATE'} onClick={() => onExecuteCommand('DIMORDINATE')} />
                  </div>
                  <div className="flex flex-col justify-between py-0.5">
                    <MiniBtn icon={<CadToolIcon command="DIMARC" size={13} />} label="Arc Len" active={activeCommand === 'DIMARC'} onClick={() => onExecuteCommand('DIMARC')} />
                    <MiniBtn icon={<CadToolIcon command="DIMSTYLE" size={13} />} label="DimStyle" onClick={() => onOpenModal('dimstyle')} />
                  </div>
                </div>
              </RibbonGroup>

              <RibbonGroup title="Leaders">
                <div className="flex items-stretch gap-0.5 h-full">
                  <LargeBtn icon={<CadToolIcon command="MLEADER" size={24} />} label="Multileader" active={activeCommand === 'MLEADER'} onClick={() => onExecuteCommand('MLEADER')} />
                  <LargeBtn icon={<CadToolIcon command="LEADER" size={24} />} label="Leader" active={activeCommand === 'LEADER'} onClick={() => onExecuteCommand('LEADER')} />
                </div>
              </RibbonGroup>

              <RibbonGroup title="Tables">
                <div className="flex items-stretch gap-0.5 h-full">
                  <LargeBtn icon={<CadToolIcon command="TABLE" size={24} />} label="Table" active={activeCommand === 'TABLE'} onClick={() => onExecuteCommand('TABLE')} />
                </div>
              </RibbonGroup>

              <RibbonGroup title="Markup">
                <div className="flex items-stretch gap-0.5 h-full">
                  <LargeBtn icon={<CadToolIcon command="WIPEOUT" size={24} />} label="Wipeout" active={activeCommand === 'WIPEOUT'} onClick={() => onExecuteCommand('WIPEOUT')} />
                  <LargeBtn icon={<CadToolIcon command="REVCLOUD" size={24} />} label="Rev Cloud" active={activeCommand === 'REVCLOUD'} onClick={() => onExecuteCommand('REVCLOUD')} />
                  <div className="flex flex-col justify-between py-0.5">
                    <MiniBtn icon={<CadToolIcon command="HATCH" size={13} />} label="Hatch" active={activeCommand === 'HATCH'} onClick={() => onExecuteCommand('HATCH')} />
                    <MiniBtn icon={<CadToolIcon command="BOUNDARY" size={13} />} label="Boundary" active={activeCommand === 'BOUNDARY'} onClick={() => onExecuteCommand('BOUNDARY')} />
                  </div>
                </div>
              </RibbonGroup>

              <RibbonGroup title="Centerlines" last>
                <div className="flex items-stretch gap-0.5 h-full">
                  <LargeBtn icon={<CadToolIcon command="CENTERMARK" size={24} />} label="Center Mark" active={activeCommand === 'CENTERMARK'} onClick={() => onExecuteCommand('CENTERMARK')} />
                  <LargeBtn icon={<CadToolIcon command="CENTERLINE" size={24} />} label="Centerline" active={activeCommand === 'CENTERLINE'} onClick={() => onExecuteCommand('CENTERLINE')} />
                </div>
              </RibbonGroup>
            </>
          )}

          {activeTab === 'View' && (
            <>
              <RibbonGroup title="Navigate">
                <div className="flex items-stretch gap-0.5 h-full">
                  <LargeBtn icon={<Hand size={22} className="text-[#38bdf8]" />} label="Pan" active={activeCommand === 'PAN'} onClick={() => onExecuteCommand('PAN')} />
                  <LargeBtn icon={<Maximize2 size={22} className="text-[#fde68a]" />} label="Extents" onClick={() => onExecuteCommand('ZOOM_EXTENTS')} />
                  <div className="flex flex-col justify-between py-0.5">
                    <MiniBtn icon={<ScanSearch size={13} className="text-[#38bdf8]" />} label="Window" active={activeCommand === 'ZOOM_WINDOW'} onClick={() => onExecuteCommand('ZOOM_WINDOW')} />
                    <MiniBtn icon={<ZoomIn size={13} />} label="Zoom In" onClick={() => onExecuteCommand('ZOOM_IN')} />
                    <MiniBtn icon={<ZoomOut size={13} />} label="Zoom Out" onClick={() => onExecuteCommand('ZOOM_OUT')} />
                  </div>
                </div>
              </RibbonGroup>

              <RibbonGroup title="Model Viewports">
                <div className="flex items-stretch gap-0.5 h-full">
                  <LargeBtn icon={<LayoutGrid size={22} className="text-[#38bdf8]" />} label="New VP" active={activeCommand === 'MVIEW'} onClick={() => onExecuteCommand('MVIEW')} />
                  <div className="flex flex-col justify-between py-0.5">
                    <MiniBtn icon={<Monitor size={13} className="text-[#4ade80]" />} label={isModelSpace ? 'To Paper' : 'To Model'} onClick={onToggleModelPaper} />
                    <MiniBtn icon={<Maximize2 size={13} />} label="Enter MSPACE" onClick={() => onExecuteCommand('MSPACE')} />
                    <MiniBtn icon={<FileText size={13} />} label="Exit PSPACE" onClick={() => onExecuteCommand('PSPACE')} />
                  </div>
                </div>
              </RibbonGroup>

              <RibbonGroup title="Palettes">
                <div className="flex items-stretch gap-0.5 h-full">
                  <LargeBtn icon={<Sliders size={22} className="text-[#38bdf8]" />} label="Properties" active={showRightPanels && activeRightTab === 'properties'} onClick={() => onTogglePanelTab('properties')} />
                  <LargeBtn icon={<Layers size={22} className="text-[#fde68a]" />} label="Layers" active={showRightPanels && activeRightTab === 'layers'} onClick={() => onTogglePanelTab('layers')} />
                  <LargeBtn icon={<Box size={22} className="text-[#38bdf8]" />} label="Blocks" active={showRightPanels && activeRightTab === 'blocks'} onClick={() => onTogglePanelTab('blocks')} />
                  <div className="flex flex-col justify-between py-0.5">
                    <MiniBtn icon={<Compass size={13} />} label="Design" active={showRightPanels && activeRightTab === 'design'} onClick={() => onTogglePanelTab('design')} />
                    <MiniBtn icon={<Search size={13} />} label="Explorer" active={showRightPanels && activeRightTab === 'explorer'} onClick={() => onTogglePanelTab('explorer')} />
                  </div>
                </div>
              </RibbonGroup>

              <RibbonGroup title="Interface" last>
                <div className="flex items-stretch gap-0.5 h-full">
                  <LargeBtn
                    icon={<FileText size={22} className={showFileTabs ? 'text-[#38bdf8]' : 'text-[#94a3b8]'} />}
                    label="File Tabs"
                    active={showFileTabs}
                    onClick={onToggleFileTabs}
                  />
                  <LargeBtn
                    icon={<Monitor size={22} className={showLayoutTabs ? 'text-[#38bdf8]' : 'text-[#94a3b8]'} />}
                    label="Layout Tabs"
                    active={showLayoutTabs}
                    onClick={onToggleLayoutTabs}
                  />
                  <div className="flex flex-col justify-between py-0.5">
                    <MiniBtn icon={<Palette size={13} />} label="BG Color" onClick={onCycleBgColor} />
                    <MiniBtn icon={<Wrench size={13} />} label="Toolbars" onClick={() => onOpenModal('toolbar_customize')} />
                  </div>
                </div>
              </RibbonGroup>
            </>
          )}

          {activeTab === 'Manage' && (
            <>
              <RibbonGroup title="Customization & Settings">
                <div className="flex items-stretch gap-0.5 h-full">
                  <LargeBtn icon={<Settings size={22} className="text-[#38bdf8]" />} label="Options" onClick={() => onOpenModal('settings')} />
                  <LargeBtn icon={<Wrench size={22} className="text-[#fde68a]" />} label="Toolbars" onClick={() => onOpenModal('toolbar_customize')} />
                  <LargeBtn icon={<Compass size={22} className="text-[#4ade80]" />} label="Units" onClick={() => onOpenModal('units')} />
                  <LargeBtn icon={<CadToolIcon command="DIMSTYLE" size={24} />} label="DimStyle" onClick={() => onOpenModal('dimstyle')} />
                </div>
              </RibbonGroup>
              <RibbonGroup title="CAD Standards & Repair" last>
                <div className="flex items-stretch gap-0.5 h-full">
                  <LargeBtn icon={<CadToolIcon command="JOIN" size={24} />} label="Join" active={activeCommand === 'JOIN'} onClick={() => onExecuteCommand('JOIN')} />
                  <LargeBtn icon={<CadToolIcon command="ALIGN" size={24} />} label="Align" active={activeCommand === 'ALIGN'} onClick={() => onExecuteCommand('ALIGN')} />
                  <LargeBtn icon={<HelpCircle size={22} className="text-[#fde68a]" />} label="Cmd Guide" onClick={() => onOpenModal('tool_guide')} />
                </div>
              </RibbonGroup>
            </>
          )}

          {activeTab === 'Express Tools' && (
            <>
              <RibbonGroup title="Blocks">
                <div className="flex items-stretch gap-0.5 h-full">
                  <LargeBtn icon={<CadToolIcon command="EXPLODE" size={24} />} label="Explode" active={activeCommand === 'EXPLODE'} onClick={() => onExecuteCommand('EXPLODE')} />
                  <LargeBtn icon={<CadToolIcon command="BLOCK" size={24} />} label="Make Blk" active={activeCommand === 'BLOCK'} onClick={() => onExecuteCommand('BLOCK')} />
                  <LargeBtn icon={<CadToolIcon command="INSERT" size={24} />} label="Insert" active={activeCommand === 'INSERT'} onClick={() => onExecuteCommand('INSERT')} />
                </div>
              </RibbonGroup>
              <RibbonGroup title="Text">
                <div className="flex items-stretch gap-0.5 h-full">
                  <LargeBtn icon={<CadToolIcon command="TEXT" size={24} />} label="Text" active={activeCommand === 'TEXT'} onClick={() => onExecuteCommand('TEXT')} />
                  <LargeBtn icon={<Edit3 size={22} className="text-[#38bdf8]" />} label="Edit Text" active={activeCommand === 'TEXTEDIT'} onClick={() => onExecuteCommand('TEXTEDIT')} />
                  <div className="flex flex-col justify-between py-0.5">
                    <MiniBtn icon={<CadToolIcon command="MTEXT" size={13} />} label="MText" active={activeCommand === 'MTEXT'} onClick={() => onExecuteCommand('MTEXT')} />
                    <MiniBtn icon={<Search size={13} />} label="Find" onClick={onOpenFind} />
                  </div>
                </div>
              </RibbonGroup>
              <RibbonGroup title="Modify">
                <div className="flex items-stretch gap-0.5 h-full">
                  <div className="flex flex-col justify-between py-0.5">
                    <MiniBtn icon={<CadToolIcon command="MOVE" size={13} />} label="Move" active={activeCommand === 'MOVE'} onClick={() => onExecuteCommand('MOVE')} />
                    <MiniBtn icon={<CadToolIcon command="STRETCH" size={13} />} label="Stretch" active={activeCommand === 'STRETCH'} onClick={() => onExecuteCommand('STRETCH')} />
                    <MiniBtn icon={<CadToolIcon command="ARRAY" size={13} />} label="Array" active={activeCommand === 'ARRAY'} onClick={() => onExecuteCommand('ARRAY')} />
                  </div>
                  <div className="flex flex-col justify-between py-0.5">
                    <MiniBtn icon={<CadToolIcon command="ALIGN" size={13} />} label="Align" active={activeCommand === 'ALIGN'} onClick={() => onExecuteCommand('ALIGN')} />
                    <MiniBtn icon={<CadToolIcon command="LENGTHEN" size={13} />} label="Lengthen" active={activeCommand === 'LENGTHEN'} onClick={() => onExecuteCommand('LENGTHEN')} />
                    <MiniBtn icon={<CadToolIcon command="BREAK" size={13} />} label="Break" active={activeCommand === 'BREAK'} onClick={() => onExecuteCommand('BREAK')} />
                  </div>
                </div>
              </RibbonGroup>
              <RibbonGroup title="Selection & Layout">
                <div className="flex items-stretch gap-0.5 h-full">
                  <LargeBtn icon={<Sparkles size={22} className="text-[#38bdf8]" />} label="Quick Sel" onClick={() => onExecuteCommand('QSELECT')} />
                  <div className="flex flex-col justify-between py-0.5">
                    <MiniBtn icon={<Compass size={13} className="text-[#fde68a]" />} label="Fence" active={activeCommand === 'FENCE'} onClick={() => onExecuteCommand('FENCE')} />
                    <MiniBtn icon={<ScanSearch size={13} className="text-[#38bdf8]" />} label="Similar" active={activeCommand === 'SELECTSIMILAR'} onClick={() => onExecuteCommand('SELECTSIMILAR')} />
                    <MiniBtn icon={<Undo2 size={13} />} label="Previous" onClick={() => onExecuteCommand('SELECTPREV')} />
                  </div>
                  <div className="flex flex-col justify-between py-0.5">
                    <MiniBtn icon={<RefreshCw size={13} />} label="Invert" onClick={() => onExecuteCommand('INVERTSELECT')} />
                    <MiniBtn icon={<LayoutGrid size={13} />} label="Viewport" active={activeCommand === 'MVIEW'} onClick={() => onExecuteCommand('MVIEW')} />
                    <MiniBtn icon={<Monitor size={13} />} label="Space" onClick={onToggleModelPaper} />
                  </div>
                </div>
              </RibbonGroup>
              <RibbonGroup title="Tools" last>
                <div className="flex items-stretch gap-0.5 h-full">
                  <LargeBtn icon={<CadToolIcon command="OVERKILL" size={24} />} label="Overkill" onClick={() => onExecuteCommand('OVERKILL')} />
                  <LargeBtn icon={<CadToolIcon command="CALIBRATE" size={24} />} label="Calibrate" active={activeCommand === 'CALIBRATE'} onClick={() => onExecuteCommand('CALIBRATE')} />
                  <LargeBtn icon={<CadToolIcon command="MATCHPROP" size={24} />} label="Match Prop" active={activeCommand === 'MATCHPROP'} onClick={() => onExecuteCommand('MATCHPROP')} />
                  <div className="flex flex-col justify-between py-0.5">
                    <MiniBtn icon={<Wrench size={13} className="text-[#fde68a]" />} label="Toolbars" onClick={() => onOpenModal('toolbar_customize')} />
                    <MiniBtn icon={<Settings size={13} className="text-[#cbd5e1]" />} label="Options" onClick={() => onOpenModal('settings')} />
                  </div>
                </div>
              </RibbonGroup>
            </>
          )}
        </div>
      )}
    </div>
  );
};

const RibbonGroup: React.FC<{ title: string; children: React.ReactNode; last?: boolean }> = ({
  title,
  children,
  last = false,
}) => (
  <div
    className={`flex flex-col justify-between px-1.5 shrink-0 ${
      last ? '' : 'border-r border-[#4a5364]'
    }`}
  >
    <div className="flex-1 flex items-center py-0.5">{children}</div>
    <div className="text-center text-[9.5px] leading-[13px] text-[#b8c1cf] bg-[#2c323c]/80 -mx-1.5 px-1.5 border-t border-[#404856] tracking-wide">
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
    className={`flex flex-col items-center justify-center gap-0.5 px-2 min-w-[44px] h-full rounded-xs border transition-colors shrink-0 ${
      active
        ? 'bg-[#38bdf8]/22 border-[#38bdf8] text-white'
        : 'border-transparent hover:bg-[#424b59] hover:border-[#5b6678] text-[#e2e8f0]'
    }`}
  >
    <span className="flex items-center justify-center h-6">{icon}</span>
    <span className="text-[10px] leading-tight whitespace-nowrap">{label}</span>
  </button>
);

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
    className={`flex items-center gap-1 px-1.5 h-[18px] rounded-xs border text-[10px] transition-colors whitespace-nowrap text-left ${
      active
        ? 'bg-[#38bdf8]/22 border-[#38bdf8] text-white font-medium'
        : 'border-transparent hover:bg-[#424b59] hover:border-[#5b6678] text-[#dce3ed]'
    } disabled:opacity-35 disabled:pointer-events-none`}
  >
    <span className="w-3.5 h-3.5 flex items-center justify-center shrink-0">{icon}</span>
    <span className="truncate">{label}</span>
  </button>
);
