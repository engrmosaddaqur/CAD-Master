import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
  FileText,
  Sparkles,
  PenTool,
  Edit3,
  Undo2,
  Monitor,
  LayoutGrid,
  Users,
  Grid,
  Link2,
  Bookmark,
  Tag,
  Highlighter,
  Stamp,
  Table,
  GitBranch,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
} from 'lucide-react';
import { CadToolIcon } from './CadIcons';
import type { CadCommandId } from '../engine/commands';
import {
  computeCollapsedRibbonPanelIds,
  computeRibbonOverflowLayout,
} from '../engine/toolbarConfig';
import type { DrawingDocument } from '../engine/types';
import type { RightPanelTab } from './RightPanels';
import type { ActiveCadSystemModal } from './CadSystemModals';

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
  onOpenSystemModal?: (modal: Exclude<ActiveCadSystemModal, null>) => void;
  onToggleShowMarkups?: () => void;
}

interface RibbonPanelDef {
  id: string;
  title: string;
  expandedWidth: number;
  collapsedWidth: number;
  collapsedIcon: React.ReactNode;
  renderContent: () => React.ReactNode;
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
  onOpenSystemModal,
  onToggleShowMarkups,
}) => {
  const activeLayer = doc.layers.find((l) => l.id === doc.activeLayerId) || doc.layers[0];
  const activeDimStyle = doc.dimStyles.find((d) => d.id === doc.activeDimStyleId) || doc.dimStyles[0];
  const activeTextStyle = doc.textStyles.find((t) => t.id === doc.activeTextStyleId) || doc.textStyles[0];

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
  }, [activeTab, collapsed]);

  useEffect(() => {
    if (!openPopover) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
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

  const panels: RibbonPanelDef[] = useMemo(() => {
    if (activeTab === 'Home') {
      return [
        {
          id: 'home-draw',
          title: 'Draw',
          expandedWidth: 268,
          collapsedWidth: 54,
          collapsedIcon: <CadToolIcon command="LINE" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn
                icon={<CadToolIcon command="LINE" size={23} />}
                label="Line"
                active={activeCommand === 'LINE'}
                onClick={() => onExecuteCommand('LINE')}
              />
              <LargeBtn
                icon={<CadToolIcon command="PLINE" size={23} />}
                label="Polyline"
                active={activeCommand === 'PLINE'}
                onClick={() => onExecuteCommand('PLINE')}
              />
              <LargeBtn
                icon={<CadToolIcon command="CIRCLE" size={23} />}
                label="Circle"
                active={activeCommand === 'CIRCLE'}
                onClick={() => onExecuteCommand('CIRCLE')}
              />
              <LargeBtn
                icon={<CadToolIcon command="ARC" size={23} />}
                label="Arc"
                active={activeCommand === 'ARC'}
                onClick={() => onExecuteCommand('ARC')}
              />
              <div className="grid grid-cols-2 grid-rows-3 gap-x-0.5 gap-y-0.5 pl-0.5 justify-center">
                <MiniBtn
                  icon={<CadToolIcon command="RECTANG" size={12} />}
                  label="Rect"
                  active={activeCommand === 'RECTANG'}
                  onClick={() => onExecuteCommand('RECTANG')}
                />
                <MiniBtn
                  icon={<CadToolIcon command="ELLIPSE" size={12} />}
                  label="Ellipse"
                  active={activeCommand === 'ELLIPSE'}
                  onClick={() => onExecuteCommand('ELLIPSE')}
                />
                <MiniBtn
                  icon={<CadToolIcon command="POLYGON" size={12} />}
                  label="Polygon"
                  active={activeCommand === 'POLYGON'}
                  onClick={() => onExecuteCommand('POLYGON')}
                />
                <MiniBtn
                  icon={<CadToolIcon command="SPLINE" size={12} />}
                  label="Spline"
                  active={activeCommand === 'SPLINE'}
                  onClick={() => onExecuteCommand('SPLINE')}
                />
                <MiniBtn
                  icon={<CadToolIcon command="HATCH" size={12} />}
                  label="Hatch"
                  active={activeCommand === 'HATCH'}
                  onClick={() => onExecuteCommand('HATCH')}
                />
                <MiniBtn
                  icon={<CadToolIcon command="MLINE" size={12} />}
                  label="MLine"
                  active={activeCommand === 'MLINE'}
                  onClick={() => onExecuteCommand('MLINE')}
                />
              </div>
            </div>
          ),
        },
        {
          id: 'home-modify',
          title: 'Modify',
          expandedWidth: 224,
          collapsedWidth: 58,
          collapsedIcon: <CadToolIcon command="MOVE" size={22} />,
          renderContent: () => (
            <div className="grid grid-cols-4 grid-rows-3 gap-x-0.5 gap-y-0.5 h-full items-center">
              <MiniBtn icon={<CadToolIcon command="MOVE" size={12} />} label="Move" active={activeCommand === 'MOVE'} onClick={() => onExecuteCommand('MOVE')} />
              <MiniBtn icon={<CadToolIcon command="ROTATE" size={12} />} label="Rotate" active={activeCommand === 'ROTATE'} onClick={() => onExecuteCommand('ROTATE')} />
              <MiniBtn icon={<CadToolIcon command="TRIM" size={12} />} label="Trim" active={activeCommand === 'TRIM'} onClick={() => onExecuteCommand('TRIM')} />
              <MiniBtn icon={<CadToolIcon command="ERASE" size={12} />} label="Erase" active={activeCommand === 'ERASE'} onClick={() => onExecuteCommand('ERASE')} />

              <MiniBtn icon={<CadToolIcon command="COPY" size={12} />} label="Copy" active={activeCommand === 'COPY'} onClick={() => onExecuteCommand('COPY')} />
              <MiniBtn icon={<CadToolIcon command="MIRROR" size={12} />} label="Mirror" active={activeCommand === 'MIRROR'} onClick={() => onExecuteCommand('MIRROR')} />
              <MiniBtn icon={<CadToolIcon command="EXTEND" size={12} />} label="Extend" active={activeCommand === 'EXTEND'} onClick={() => onExecuteCommand('EXTEND')} />
              <MiniBtn icon={<CadToolIcon command="EXPLODE" size={12} />} label="Explode" active={activeCommand === 'EXPLODE'} onClick={() => onExecuteCommand('EXPLODE')} />

              <MiniBtn icon={<CadToolIcon command="STRETCH" size={12} />} label="Stretch" active={activeCommand === 'STRETCH'} onClick={() => onExecuteCommand('STRETCH')} />
              <MiniBtn icon={<CadToolIcon command="SCALE" size={12} />} label="Scale" active={activeCommand === 'SCALE'} onClick={() => onExecuteCommand('SCALE')} />
              <MiniBtn icon={<CadToolIcon command="FILLET" size={12} />} label="Fillet" active={activeCommand === 'FILLET'} onClick={() => onExecuteCommand('FILLET')} />
              <MiniBtn icon={<CadToolIcon command="OFFSET" size={12} />} label="Offset" active={activeCommand === 'OFFSET'} onClick={() => onExecuteCommand('OFFSET')} />
            </div>
          ),
        },
        {
          id: 'home-layers',
          title: 'Layers',
          expandedWidth: 204,
          collapsedWidth: 58,
          collapsedIcon: <Layers size={22} className="text-[#38bdf8]" />,
          renderContent: () => (
            <div className="flex items-stretch gap-1 h-full">
              <LargeBtn
                icon={<Layers size={21} className="text-[#38bdf8]" />}
                label="Layer Props"
                active={showRightPanels && activeRightTab === 'layers'}
                onClick={() => onTogglePanelTab('layers')}
              />
              <div className="flex flex-col justify-center gap-1 min-w-[128px]">
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="flex items-center gap-1.5 bg-[#242932] border border-[#4a5364] rounded-xs px-1.5 py-0.5"
                >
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
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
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
                    onClick={() => onOpenSystemModal ? onOpenSystemModal('layerstate') : onExecuteCommand('LAYERSTATE')}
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
          expandedWidth: 162,
          collapsedWidth: 66,
          collapsedIcon: <CadToolIcon command="DIMLINEAR" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn
                icon={<CadToolIcon command="TEXT" size={23} />}
                label="Text"
                active={activeCommand === 'TEXT' || activeCommand === 'MTEXT'}
                onClick={() => onExecuteCommand('MTEXT')}
              />
              <LargeBtn
                icon={<CadToolIcon command="DIMLINEAR" size={23} />}
                label="Dimension"
                active={activeCommand === 'DIMLINEAR'}
                onClick={() => onExecuteCommand('DIMLINEAR')}
              />
              <div className="flex flex-col justify-between py-0.5 pl-0.5">
                <MiniBtn
                  icon={<CadToolIcon command="DIMALIGNED" size={12} />}
                  label="Aligned"
                  active={activeCommand === 'DIMALIGNED'}
                  onClick={() => onExecuteCommand('DIMALIGNED')}
                />
                <MiniBtn
                  icon={<CadToolIcon command="LEADER" size={12} />}
                  label="Leader"
                  active={activeCommand === 'LEADER' || activeCommand === 'MLEADER'}
                  onClick={() => onExecuteCommand('MLEADER')}
                />
                <MiniBtn
                  icon={<CadToolIcon command="TABLE" size={12} />}
                  label="Table"
                  active={activeCommand === 'TABLE'}
                  onClick={() => onExecuteCommand('TABLE')}
                />
              </div>
            </div>
          ),
        },
        {
          id: 'home-block',
          title: 'Block',
          expandedWidth: 118,
          collapsedWidth: 54,
          collapsedIcon: <CadToolIcon command="INSERT" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn
                icon={<CadToolIcon command="INSERT" size={23} />}
                label="Insert"
                active={activeCommand === 'INSERT'}
                onClick={() => onExecuteCommand('INSERT')}
              />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn
                  icon={<CadToolIcon command="BLOCK" size={12} />}
                  label="Create"
                  active={activeCommand === 'BLOCK'}
                  onClick={() => onExecuteCommand('BLOCK')}
                />
                <MiniBtn
                  icon={<Box size={12} className="text-[#38bdf8]" />}
                  label="Palette"
                  active={showRightPanels && activeRightTab === 'blocks'}
                  onClick={() => onTogglePanelTab('blocks')}
                />
                <MiniBtn
                  icon={<Edit3 size={12} className="text-[#fde68a]" />}
                  label="Edit Txt"
                  active={activeCommand === 'TEXTEDIT'}
                  onClick={() => onExecuteCommand('TEXTEDIT')}
                />
              </div>
            </div>
          ),
        },
        {
          id: 'home-properties',
          title: 'Properties',
          expandedWidth: 168,
          collapsedWidth: 64,
          collapsedIcon: <Sliders size={21} className="text-[#38bdf8]" />,
          renderContent: () => (
            <div className="flex items-stretch gap-1 h-full">
              <LargeBtn
                icon={<CadToolIcon command="MATCHPROP" size={23} />}
                label="Match Prop"
                active={activeCommand === 'MATCHPROP'}
                onClick={() => onExecuteCommand('MATCHPROP')}
              />
              <div className="flex flex-col justify-between py-0.5">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onOpenSystemModal ? onOpenSystemModal('ltype') : onExecuteCommand('LTYPE')}
                  title="Linetype Manager (LTYPE)"
                  className="flex items-center gap-1.5 px-1.5 py-0.5 rounded-xs bg-[#242932] hover:bg-[#2f3644] border border-[#444d5d] text-[10px] text-[#e2e8f0]"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-xs border border-white/25 shrink-0"
                    style={{ backgroundColor: activeLayer?.color || '#ffffff' }}
                  />
                  <span className="truncate max-w-[78px]">
                    {activeLayer?.linetype || 'Continuous'}
                  </span>
                </button>
                <div className="flex items-center gap-0.5">
                  <MiniBtn
                    icon={<SlidersHorizontal size={12} className="text-[#fde68a]" />}
                    label="LWeight"
                    onClick={() => onOpenSystemModal ? onOpenSystemModal('lweight') : onExecuteCommand('LWEIGHT')}
                  />
                  <MiniBtn
                    icon={<Sliders size={12} className="text-[#38bdf8]" />}
                    label="Props"
                    active={showRightPanels && activeRightTab === 'properties'}
                    onClick={() => onTogglePanelTab('properties')}
                  />
                </div>
                <MiniBtn
                  icon={<Compass size={12} className="text-[#38bdf8]" />}
                  label={`Anno ${doc.settings.annoScale || '1:1'}`}
                  onClick={() => onOpenSystemModal ? onOpenSystemModal('cannoscale') : onExecuteCommand('CANNOSCALE')}
                />
              </div>
            </div>
          ),
        },
        {
          id: 'home-groups',
          title: 'Groups',
          expandedWidth: 138,
          collapsedWidth: 56,
          collapsedIcon: <Users size={21} className="text-[#fde68a]" />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn
                icon={<Users size={21} className="text-[#fde68a]" />}
                label="Group"
                onClick={() => onOpenSystemModal ? onOpenSystemModal('group') : onExecuteCommand('GROUP')}
              />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn
                  icon={<ScanSearch size={12} className="text-[#38bdf8]" />}
                  label="Quick Sel"
                  onClick={() => onExecuteCommand('QSELECT')}
                />
                <MiniBtn
                  icon={<Sparkles size={12} className="text-[#fde68a]" />}
                  label="Ungroup"
                  onClick={() => onExecuteCommand('UNGROUP')}
                />
                <MiniBtn
                  icon={<CadToolIcon command="JOIN" size={12} />}
                  label="Join"
                  active={activeCommand === 'JOIN'}
                  onClick={() => onExecuteCommand('JOIN')}
                />
              </div>
            </div>
          ),
        },
        {
          id: 'home-utilities',
          title: 'Utilities',
          expandedWidth: 124,
          collapsedWidth: 58,
          collapsedIcon: <Ruler size={21} className="text-[#fde68a]" />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn
                icon={<Ruler size={21} className="text-[#fde68a]" />}
                label="Measure"
                active={activeCommand === 'DIST'}
                onClick={() => onExecuteCommand('DIST')}
              />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn
                  icon={<CadToolIcon command="CALIBRATE" size={12} />}
                  label="Calibrate"
                  active={activeCommand === 'CALIBRATE'}
                  onClick={() => onExecuteCommand('CALIBRATE')}
                />
                <MiniBtn
                  icon={<Grid size={12} className="text-[#38bdf8]" />}
                  label="Area"
                  active={activeCommand === 'AREA'}
                  onClick={() => onExecuteCommand('AREA')}
                />
                <MiniBtn
                  icon={<LocateFixed size={12} className="text-[#4ade80]" />}
                  label="ID Point"
                  active={activeCommand === 'ID'}
                  onClick={() => onExecuteCommand('ID')}
                />
              </div>
            </div>
          ),
        },
        {
          id: 'home-clipboard',
          title: 'Clipboard',
          expandedWidth: 112,
          collapsedWidth: 62,
          collapsedIcon: <ClipboardPaste size={21} className="text-[#fde68a]" />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn
                icon={<ClipboardPaste size={21} className="text-[#fde68a]" />}
                label="Paste"
                onClick={() => onEditAction('paste_clip')}
              />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn
                  icon={<Scissors size={12} />}
                  label="Cut"
                  disabled={selectedCount === 0}
                  onClick={() => onEditAction('cut_clip')}
                />
                <MiniBtn
                  icon={<Copy size={12} />}
                  label="Copy"
                  disabled={selectedCount === 0}
                  onClick={() => onEditAction('copy_clip')}
                />
                <MiniBtn
                  icon={<CheckSquare size={12} />}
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
          expandedWidth: 268,
          collapsedWidth: 62,
          collapsedIcon: <CadToolIcon command="INSERT" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<CadToolIcon command="INSERT" size={23} />} label="Insert" active={activeCommand === 'INSERT'} onClick={() => onExecuteCommand('INSERT')} />
              <LargeBtn icon={<Box size={21} className="text-[#38bdf8]" />} label="Blocks" active={showRightPanels && activeRightTab === 'blocks'} onClick={() => onTogglePanelTab('blocks')} />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="BLOCK" size={12} />} label="Create Blk" active={activeCommand === 'BLOCK'} onClick={() => onExecuteCommand('BLOCK')} />
                <MiniBtn icon={<Edit3 size={12} className="text-[#fde68a]" />} label="Block Edit" onClick={() => onOpenSystemModal ? onOpenSystemModal('bedit') : onExecuteCommand('BEDIT')} />
                <MiniBtn icon={<FileUp size={12} className="text-[#4ade80]" />} label="Write Blk" onClick={() => onOpenSystemModal ? onOpenSystemModal('wblock') : onExecuteCommand('WBLOCK')} />
              </div>
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<Tag size={12} className="text-[#38bdf8]" />} label="Attr Def" active={activeCommand === 'ATTDEF'} onClick={() => onExecuteCommand('ATTDEF')} />
                <MiniBtn icon={<Edit3 size={12} className="text-[#7dd3fc]" />} label="Edit Attr" onClick={() => onOpenSystemModal ? onOpenSystemModal('eattedit') : onExecuteCommand('EATTEDIT')} />
                <MiniBtn icon={<CadToolIcon command="EXPLODE" size={12} />} label="Explode" active={activeCommand === 'EXPLODE'} onClick={() => onExecuteCommand('EXPLODE')} />
              </div>
            </div>
          ),
        },
        {
          id: 'insert-xref',
          title: 'Reference',
          expandedWidth: 162,
          collapsedWidth: 62,
          collapsedIcon: <Link2 size={21} className="text-[#38bdf8]" />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<Link2 size={21} className="text-[#38bdf8]" />} label="Attach XREF" onClick={() => onOpenSystemModal ? onOpenSystemModal('xref') : onExecuteCommand('XREF')} />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<Layers size={12} className="text-[#fde68a]" />} label="XREF Palette" active={showRightPanels && activeRightTab === 'xrefs'} onClick={() => onTogglePanelTab('xrefs')} />
                <MiniBtn icon={<FolderOpen size={12} />} label="Open File" onClick={() => onFileAction('open')} />
              </div>
            </div>
          ),
        },
        {
          id: 'insert-import',
          title: 'Import & Formats',
          expandedWidth: 230,
          collapsedWidth: 74,
          collapsedIcon: <FolderOpen size={21} className="text-[#fde68a]" />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<FolderOpen size={21} className="text-[#fde68a]" />} label="Open DWG" onClick={() => onFileAction('open')} />
              <LargeBtn icon={<FileUp size={21} className="text-[#fb7185]" />} label="PDF Import" onClick={() => onFileAction('open')} />
              <LargeBtn icon={<RefreshCw size={21} className="text-[#38bdf8]" />} label="DWG->DXF" onClick={() => onFileAction('dwg_info')} />
              <LargeBtn icon={<PenTool size={21} className="text-[#4ade80]" />} label="Templates" onClick={() => onOpenModal('templates')} />
            </div>
          ),
        },
        {
          id: 'insert-output',
          title: 'Layout & Output',
          expandedWidth: 120,
          collapsedWidth: 68,
          collapsedIcon: <Printer size={21} className="text-[#e2e8f0]" />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<LayoutGrid size={21} className="text-[#38bdf8]" />} label="Viewport" active={activeCommand === 'MVIEW'} onClick={() => onExecuteCommand('MVIEW')} />
              <LargeBtn icon={<Printer size={21} className="text-[#e2e8f0]" />} label="Plot PDF" onClick={() => onFileAction('print')} />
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
          expandedWidth: 236,
          collapsedWidth: 54,
          collapsedIcon: <CadToolIcon command="MTEXT" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-1 h-full">
              <LargeBtn icon={<CadToolIcon command="MTEXT" size={23} />} label="Multiline" active={activeCommand === 'MTEXT'} onClick={() => onExecuteCommand('MTEXT')} />
              <div className="flex flex-col justify-between py-0.5 min-w-[116px]">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onOpenSystemModal ? onOpenSystemModal('style') : onExecuteCommand('STYLE')}
                  title="Text Style Manager (STYLE)"
                  className="px-1.5 py-0.5 rounded-xs bg-[#242932] hover:bg-[#2f3644] border border-[#444d5d] text-[10px] text-[#7dd3fc] text-left truncate"
                >
                  Style: {activeTextStyle?.name || 'Standard'}
                </button>
                <div className="flex items-center gap-0.5">
                  <MiniBtn icon={<CadToolIcon command="TEXT" size={12} />} label="Single" active={activeCommand === 'TEXT'} onClick={() => onExecuteCommand('TEXT')} />
                  <MiniBtn icon={<Tag size={12} className="text-[#38bdf8]" />} label="AttrDef" active={activeCommand === 'ATTDEF'} onClick={() => onExecuteCommand('ATTDEF')} />
                </div>
                <MiniBtn icon={<Search size={12} className="text-[#38bdf8]" />} label="Find Text" onClick={onOpenFind} />
              </div>
              <LargeBtn icon={<Edit3 size={21} className="text-[#fde68a]" />} label="Edit Text" active={activeCommand === 'TEXTEDIT'} onClick={() => onExecuteCommand('TEXTEDIT')} />
            </div>
          ),
        },
        {
          id: 'ann-dim',
          title: 'Dimensions',
          expandedWidth: 325,
          collapsedWidth: 68,
          collapsedIcon: <CadToolIcon command="DIMLINEAR" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<CadToolIcon command="DIMLINEAR" size={23} />} label="Linear" active={activeCommand === 'DIMLINEAR'} onClick={() => onExecuteCommand('DIMLINEAR')} />
              <div className="flex flex-col justify-between py-0.5 min-w-[126px]">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onOpenModal('dimstyle')}
                  title="Open Dimension Style Manager"
                  className="px-1.5 py-0.5 rounded-xs bg-[#242932] hover:bg-[#2f3644] border border-[#444d5d] text-[10px] text-[#7dd3fc] text-left truncate"
                >
                  Style: {activeDimStyle?.name || 'ISO-25'}
                </button>
                <div className="grid grid-cols-2 gap-0.5">
                  <MiniBtn icon={<CadToolIcon command="DIMALIGNED" size={12} />} label="Aligned" active={activeCommand === 'DIMALIGNED'} onClick={() => onExecuteCommand('DIMALIGNED')} />
                  <MiniBtn icon={<CadToolIcon command="DIMANGULAR" size={12} />} label="Angular" active={activeCommand === 'DIMANGULAR'} onClick={() => onExecuteCommand('DIMANGULAR')} />
                  <MiniBtn icon={<CadToolIcon command="DIMRADIUS" size={12} />} label="Radius" active={activeCommand === 'DIMRADIUS'} onClick={() => onExecuteCommand('DIMRADIUS')} />
                  <MiniBtn icon={<CadToolIcon command="DIMDIAMETER" size={12} />} label="Diam" active={activeCommand === 'DIMDIAMETER'} onClick={() => onExecuteCommand('DIMDIAMETER')} />
                </div>
              </div>
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="DIMCONTINUE" size={12} />} label="Continue" active={activeCommand === 'DIMCONTINUE'} onClick={() => onExecuteCommand('DIMCONTINUE')} />
                <MiniBtn icon={<CadToolIcon command="DIMBASELINE" size={12} />} label="Baseline" active={activeCommand === 'DIMBASELINE'} onClick={() => onExecuteCommand('DIMBASELINE')} />
                <MiniBtn icon={<CadToolIcon command="DIMORDINATE" size={12} />} label="Ordinate" active={activeCommand === 'DIMORDINATE'} onClick={() => onExecuteCommand('DIMORDINATE')} />
              </div>
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="DIMARC" size={12} />} label="Arc Len" active={activeCommand === 'DIMARC'} onClick={() => onExecuteCommand('DIMARC')} />
                <MiniBtn icon={<CadToolIcon command="DIMSTYLE" size={12} />} label="DimStyle" onClick={() => onOpenModal('dimstyle')} />
              </div>
            </div>
          ),
        },
        {
          id: 'ann-leaders',
          title: 'Leaders',
          expandedWidth: 196,
          collapsedWidth: 58,
          collapsedIcon: <CadToolIcon command="MLEADER" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<CadToolIcon command="MLEADER" size={23} />} label="Multileader" active={activeCommand === 'MLEADER'} onClick={() => onExecuteCommand('MLEADER')} />
              <LargeBtn icon={<CadToolIcon command="LEADER" size={23} />} label="Leader" active={activeCommand === 'LEADER'} onClick={() => onExecuteCommand('LEADER')} />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<GitBranch size={12} className="text-[#4ade80]" />} label="Add Ldr" active={activeCommand === 'ADD_LEADER'} onClick={() => onExecuteCommand('ADD_LEADER')} />
                <MiniBtn icon={<GitBranch size={12} className="text-[#fb7185]" />} label="Rem Ldr" active={activeCommand === 'REMOVE_LEADER'} onClick={() => onExecuteCommand('REMOVE_LEADER')} />
                <MiniBtn icon={<Sliders size={12} className="text-[#38bdf8]" />} label="ML Style" onClick={() => onOpenSystemModal ? onOpenSystemModal('mleaderstyle') : onExecuteCommand('MLEADERSTYLE')} />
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
              <LargeBtn icon={<CadToolIcon command="TABLE" size={23} />} label="Table" active={activeCommand === 'TABLE'} onClick={() => onExecuteCommand('TABLE')} />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<Table size={12} className="text-[#38bdf8]" />} label="Edit Table" onClick={() => onOpenSystemModal ? onOpenSystemModal('tableedit') : onExecuteCommand('TABLEEDIT')} />
                <MiniBtn icon={<CadToolIcon command="HATCH" size={12} />} label="Hatch" active={activeCommand === 'HATCH'} onClick={() => onExecuteCommand('HATCH')} />
                <MiniBtn icon={<Edit3 size={12} className="text-[#fde68a]" />} label="Edit Hatch" onClick={() => onOpenSystemModal ? onOpenSystemModal('hatchedit') : onExecuteCommand('HATCHEDIT')} />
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
              <LargeBtn icon={<CadToolIcon command="REVCLOUD" size={23} />} label="Rev Cloud" active={activeCommand === 'REVCLOUD'} onClick={() => onExecuteCommand('REVCLOUD')} />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<Edit3 size={12} className="text-[#fb7185]" />} label="Callout" active={activeCommand === 'MARKUP_CALLOUT'} onClick={() => onExecuteCommand('MARKUP_CALLOUT')} />
                <MiniBtn icon={<Highlighter size={12} className="text-[#facc15]" />} label="Highlight" active={activeCommand === 'MARKUP_HIGHLIGHT'} onClick={() => onExecuteCommand('MARKUP_HIGHLIGHT')} />
                <MiniBtn icon={<Stamp size={12} className="text-[#f87171]" />} label="Stamp" active={activeCommand === 'MARKUP_STAMP'} onClick={() => onExecuteCommand('MARKUP_STAMP')} />
              </div>
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<PenTool size={12} className="text-[#fda4af]" />} label="Freehand" active={activeCommand === 'MARKUP_FREEHAND'} onClick={() => onExecuteCommand('MARKUP_FREEHAND')} />
                <MiniBtn icon={<CadToolIcon command="WIPEOUT" size={12} />} label="Wipeout" active={activeCommand === 'WIPEOUT'} onClick={() => onExecuteCommand('WIPEOUT')} />
                <MiniBtn icon={<Eye size={12} className={doc.settings.showMarkups !== false ? 'text-[#fb7185]' : 'text-[#64748b]'} />} label="Markups" active={showRightPanels && activeRightTab === 'markups'} onClick={() => onTogglePanelTab('markups')} />
              </div>
            </div>
          ),
        },
        {
          id: 'ann-scale',
          title: 'Annotation Scaling',
          expandedWidth: 142,
          collapsedWidth: 66,
          collapsedIcon: <Compass size={21} className="text-[#fde68a]" />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<Compass size={21} className="text-[#fde68a]" />} label={doc.settings.annoScale || '1:1'} onClick={() => onOpenSystemModal ? onOpenSystemModal('cannoscale') : onExecuteCommand('CANNOSCALE')} />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<CadToolIcon command="CENTERMARK" size={12} />} label="Center Mk" active={activeCommand === 'CENTERMARK'} onClick={() => onExecuteCommand('CENTERMARK')} />
                <MiniBtn icon={<CadToolIcon command="CENTERLINE" size={12} />} label="Center Ln" active={activeCommand === 'CENTERLINE'} onClick={() => onExecuteCommand('CENTERLINE')} />
                <MiniBtn icon={<Eye size={12} className={doc.settings.annoAllVisible !== false ? 'text-[#4ade80]' : 'text-[#64748b]'} />} label="Anno Vis" onClick={() => onOpenSystemModal ? onOpenSystemModal('cannoscale') : onExecuteCommand('CANNOSCALE')} />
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
          expandedWidth: 224,
          collapsedWidth: 62,
          collapsedIcon: <Hand size={21} className="text-[#38bdf8]" />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<Hand size={21} className="text-[#38bdf8]" />} label="Pan" active={activeCommand === 'PAN'} onClick={() => onExecuteCommand('PAN')} />
              <LargeBtn icon={<Maximize2 size={21} className="text-[#fde68a]" />} label="Extents" onClick={() => onExecuteCommand('ZOOM_EXTENTS')} />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<ScanSearch size={12} className="text-[#38bdf8]" />} label="Window" active={activeCommand === 'ZOOM_WINDOW'} onClick={() => onExecuteCommand('ZOOM_WINDOW')} />
                <MiniBtn icon={<ZoomIn size={12} />} label="Zoom In" onClick={() => onExecuteCommand('ZOOM_IN')} />
                <MiniBtn icon={<ZoomOut size={12} />} label="Zoom Out" onClick={() => onExecuteCommand('ZOOM_OUT')} />
              </div>
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<Bookmark size={12} className="text-[#fde68a]" />} label="Views" onClick={() => onOpenSystemModal ? onOpenSystemModal('view') : onExecuteCommand('VIEW')} />
                <MiniBtn icon={<ChevronLeft size={12} />} label="Prev" onClick={() => onExecuteCommand('VIEW_PREV')} />
                <MiniBtn icon={<ChevronRight size={12} />} label="Next" onClick={() => onExecuteCommand('VIEW_NEXT')} />
              </div>
            </div>
          ),
        },
        {
          id: 'view-visual',
          title: 'Visual Styles',
          expandedWidth: 138,
          collapsedWidth: 62,
          collapsedIcon: <Eye size={21} className="text-[#38bdf8]" />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<Eye size={21} className="text-[#38bdf8]" />} label="Visual Sty" onClick={() => onOpenSystemModal ? onOpenSystemModal('visualstyles') : onExecuteCommand('VISUALSTYLES')} />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<Palette size={12} />} label="BG Color" onClick={onCycleBgColor} />
                <MiniBtn
                  icon={<Highlighter size={12} className={doc.settings.showMarkups !== false ? 'text-[#fb7185]' : 'text-[#64748b]'} />}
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
          expandedWidth: 152,
          collapsedWidth: 72,
          collapsedIcon: <LayoutGrid size={21} className="text-[#38bdf8]" />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<LayoutGrid size={21} className="text-[#38bdf8]" />} label="New VP" active={activeCommand === 'MVIEW'} onClick={() => onExecuteCommand('MVIEW')} />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<Monitor size={12} className="text-[#4ade80]" />} label={isModelSpace ? 'To Paper' : 'To Model'} onClick={onToggleModelPaper} />
                <MiniBtn icon={<Maximize2 size={12} />} label="Enter MSPACE" onClick={() => onExecuteCommand('MSPACE')} />
                <MiniBtn icon={<FileText size={12} />} label="Exit PSPACE" onClick={() => onExecuteCommand('PSPACE')} />
              </div>
            </div>
          ),
        },
        {
          id: 'view-palettes',
          title: 'Palettes',
          expandedWidth: 274,
          collapsedWidth: 60,
          collapsedIcon: <Sliders size={21} className="text-[#38bdf8]" />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<Sliders size={21} className="text-[#38bdf8]" />} label="Properties" active={showRightPanels && activeRightTab === 'properties'} onClick={() => onTogglePanelTab('properties')} />
              <LargeBtn icon={<Layers size={21} className="text-[#fde68a]" />} label="Layers" active={showRightPanels && activeRightTab === 'layers'} onClick={() => onTogglePanelTab('layers')} />
              <LargeBtn icon={<Box size={21} className="text-[#38bdf8]" />} label="Blocks" active={showRightPanels && activeRightTab === 'blocks'} onClick={() => onTogglePanelTab('blocks')} />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<Users size={12} className="text-[#fde68a]" />} label="Groups" active={showRightPanels && activeRightTab === 'groups'} onClick={() => onTogglePanelTab('groups')} />
                <MiniBtn icon={<Link2 size={12} className="text-[#38bdf8]" />} label="XREFs" active={showRightPanels && activeRightTab === 'xrefs'} onClick={() => onTogglePanelTab('xrefs')} />
                <MiniBtn icon={<Highlighter size={12} className="text-[#fb7185]" />} label="Markups" active={showRightPanels && activeRightTab === 'markups'} onClick={() => onTogglePanelTab('markups')} />
              </div>
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<Compass size={12} />} label="Design" active={showRightPanels && activeRightTab === 'design'} onClick={() => onTogglePanelTab('design')} />
                <MiniBtn icon={<Search size={12} />} label="Explorer" active={showRightPanels && activeRightTab === 'explorer'} onClick={() => onTogglePanelTab('explorer')} />
              </div>
            </div>
          ),
        },
        {
          id: 'view-iface',
          title: 'Interface',
          expandedWidth: 170,
          collapsedWidth: 62,
          collapsedIcon: <Monitor size={21} className="text-[#38bdf8]" />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn
                icon={<FileText size={21} className={showFileTabs ? 'text-[#38bdf8]' : 'text-[#94a3b8]'} />}
                label="File Tabs"
                active={showFileTabs}
                onClick={onToggleFileTabs}
              />
              <LargeBtn
                icon={<Monitor size={21} className={showLayoutTabs ? 'text-[#38bdf8]' : 'text-[#94a3b8]'} />}
                label="Layout Tabs"
                active={showLayoutTabs}
                onClick={onToggleLayoutTabs}
              />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<Wrench size={12} />} label="Toolbars" onClick={() => onOpenModal('toolbar_customize')} />
                <MiniBtn icon={<Settings size={12} />} label="Options" onClick={() => onOpenModal('settings')} />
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
          collapsedIcon: <SlidersHorizontal size={21} className="text-[#fde68a]" />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<CadToolIcon command="DIMSTYLE" size={23} />} label="DimStyle" onClick={() => onOpenModal('dimstyle')} />
              <LargeBtn icon={<CadToolIcon command="TEXT" size={23} />} label="TextStyle" onClick={() => onOpenSystemModal ? onOpenSystemModal('style') : onExecuteCommand('STYLE')} />
              <LargeBtn icon={<SlidersHorizontal size={21} className="text-[#38bdf8]" />} label="Linetypes" onClick={() => onOpenSystemModal ? onOpenSystemModal('ltype') : onExecuteCommand('LTYPE')} />
              <div className="flex flex-col justify-between py-0.5">
                <MiniBtn icon={<Sliders size={12} className="text-[#fde68a]" />} label="LWeight" onClick={() => onOpenSystemModal ? onOpenSystemModal('lweight') : onExecuteCommand('LWEIGHT')} />
                <MiniBtn icon={<GitBranch size={12} className="text-[#38bdf8]" />} label="MLeader Sty" onClick={() => onOpenSystemModal ? onOpenSystemModal('mleaderstyle') : onExecuteCommand('MLEADERSTYLE')} />
                <MiniBtn icon={<Layers size={12} className="text-[#4ade80]" />} label="Layer States" onClick={() => onOpenSystemModal ? onOpenSystemModal('layerstate') : onExecuteCommand('LAYERSTATE')} />
              </div>
            </div>
          ),
        },
        {
          id: 'manage-custom',
          title: 'Customization & Settings',
          expandedWidth: 168,
          collapsedWidth: 78,
          collapsedIcon: <Settings size={21} className="text-[#38bdf8]" />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<Settings size={21} className="text-[#38bdf8]" />} label="Options" onClick={() => onOpenModal('settings')} />
              <LargeBtn icon={<Wrench size={21} className="text-[#fde68a]" />} label="Toolbars" onClick={() => onOpenModal('toolbar_customize')} />
              <LargeBtn icon={<Compass size={21} className="text-[#4ade80]" />} label="Units" onClick={() => onOpenModal('units')} />
            </div>
          ),
        },
        {
          id: 'manage-standards',
          title: 'CAD Standards & Repair',
          expandedWidth: 162,
          collapsedWidth: 78,
          collapsedIcon: <CadToolIcon command="ALIGN" size={22} />,
          renderContent: () => (
            <div className="flex items-stretch gap-0.5 h-full">
              <LargeBtn icon={<CadToolIcon command="JOIN" size={23} />} label="Join" active={activeCommand === 'JOIN'} onClick={() => onExecuteCommand('JOIN')} />
              <LargeBtn icon={<CadToolIcon command="ALIGN" size={23} />} label="Align" active={activeCommand === 'ALIGN'} onClick={() => onExecuteCommand('ALIGN')} />
              <LargeBtn icon={<HelpCircle size={21} className="text-[#fde68a]" />} label="Cmd Guide" onClick={() => onOpenModal('tool_guide')} />
            </div>
          ),
        },
      ];
    }

    // Express Tools
    return [
      {
        id: 'exp-blocks',
        title: 'Blocks',
        expandedWidth: 158,
        collapsedWidth: 56,
        collapsedIcon: <CadToolIcon command="EXPLODE" size={22} />,
        renderContent: () => (
          <div className="flex items-stretch gap-0.5 h-full">
            <LargeBtn icon={<CadToolIcon command="EXPLODE" size={23} />} label="Explode" active={activeCommand === 'EXPLODE'} onClick={() => onExecuteCommand('EXPLODE')} />
            <LargeBtn icon={<CadToolIcon command="BLOCK" size={23} />} label="Make Blk" active={activeCommand === 'BLOCK'} onClick={() => onExecuteCommand('BLOCK')} />
            <LargeBtn icon={<CadToolIcon command="INSERT" size={23} />} label="Insert" active={activeCommand === 'INSERT'} onClick={() => onExecuteCommand('INSERT')} />
          </div>
        ),
      },
      {
        id: 'exp-text',
        title: 'Text',
        expandedWidth: 164,
        collapsedWidth: 54,
        collapsedIcon: <CadToolIcon command="TEXT" size={22} />,
        renderContent: () => (
          <div className="flex items-stretch gap-0.5 h-full">
            <LargeBtn icon={<CadToolIcon command="TEXT" size={23} />} label="Text" active={activeCommand === 'TEXT'} onClick={() => onExecuteCommand('TEXT')} />
            <LargeBtn icon={<Edit3 size={21} className="text-[#38bdf8]" />} label="Edit Text" active={activeCommand === 'TEXTEDIT'} onClick={() => onExecuteCommand('TEXTEDIT')} />
            <div className="flex flex-col justify-between py-0.5">
              <MiniBtn icon={<CadToolIcon command="MTEXT" size={12} />} label="MText" active={activeCommand === 'MTEXT'} onClick={() => onExecuteCommand('MTEXT')} />
              <MiniBtn icon={<Search size={12} />} label="Find" onClick={onOpenFind} />
            </div>
          </div>
        ),
      },
      {
        id: 'exp-modify',
        title: 'Modify',
        expandedWidth: 146,
        collapsedWidth: 58,
        collapsedIcon: <CadToolIcon command="MOVE" size={22} />,
        renderContent: () => (
          <div className="flex items-stretch gap-0.5 h-full">
            <div className="flex flex-col justify-between py-0.5">
              <MiniBtn icon={<CadToolIcon command="MOVE" size={12} />} label="Move" active={activeCommand === 'MOVE'} onClick={() => onExecuteCommand('MOVE')} />
              <MiniBtn icon={<CadToolIcon command="STRETCH" size={12} />} label="Stretch" active={activeCommand === 'STRETCH'} onClick={() => onExecuteCommand('STRETCH')} />
              <MiniBtn icon={<CadToolIcon command="ARRAY" size={12} />} label="Array" active={activeCommand === 'ARRAY'} onClick={() => onExecuteCommand('ARRAY')} />
            </div>
            <div className="flex flex-col justify-between py-0.5">
              <MiniBtn icon={<CadToolIcon command="ALIGN" size={12} />} label="Align" active={activeCommand === 'ALIGN'} onClick={() => onExecuteCommand('ALIGN')} />
              <MiniBtn icon={<CadToolIcon command="LENGTHEN" size={12} />} label="Lengthen" active={activeCommand === 'LENGTHEN'} onClick={() => onExecuteCommand('LENGTHEN')} />
              <MiniBtn icon={<CadToolIcon command="BREAK" size={12} />} label="Break" active={activeCommand === 'BREAK'} onClick={() => onExecuteCommand('BREAK')} />
            </div>
          </div>
        ),
      },
      {
        id: 'exp-select',
        title: 'Selection & Layout',
        expandedWidth: 204,
        collapsedWidth: 70,
        collapsedIcon: <Sparkles size={21} className="text-[#38bdf8]" />,
        renderContent: () => (
          <div className="flex items-stretch gap-0.5 h-full">
            <LargeBtn icon={<Sparkles size={21} className="text-[#38bdf8]" />} label="Quick Sel" onClick={() => onExecuteCommand('QSELECT')} />
            <div className="flex flex-col justify-between py-0.5">
              <MiniBtn icon={<Compass size={12} className="text-[#fde68a]" />} label="Fence" active={activeCommand === 'FENCE'} onClick={() => onExecuteCommand('FENCE')} />
              <MiniBtn icon={<ScanSearch size={12} className="text-[#38bdf8]" />} label="Similar" active={activeCommand === 'SELECTSIMILAR'} onClick={() => onExecuteCommand('SELECTSIMILAR')} />
              <MiniBtn icon={<Undo2 size={12} />} label="Previous" onClick={() => onExecuteCommand('SELECTPREV')} />
            </div>
            <div className="flex flex-col justify-between py-0.5">
              <MiniBtn icon={<RefreshCw size={12} />} label="Invert" onClick={() => onExecuteCommand('INVERTSELECT')} />
              <MiniBtn icon={<LayoutGrid size={12} />} label="Viewport" active={activeCommand === 'MVIEW'} onClick={() => onExecuteCommand('MVIEW')} />
              <MiniBtn icon={<Monitor size={12} />} label="Space" onClick={onToggleModelPaper} />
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
            <LargeBtn icon={<CadToolIcon command="OVERKILL" size={23} />} label="Overkill" onClick={() => onExecuteCommand('OVERKILL')} />
            <LargeBtn icon={<CadToolIcon command="CALIBRATE" size={23} />} label="Calibrate" active={activeCommand === 'CALIBRATE'} onClick={() => onExecuteCommand('CALIBRATE')} />
            <LargeBtn icon={<CadToolIcon command="MATCHPROP" size={23} />} label="Match Prop" active={activeCommand === 'MATCHPROP'} onClick={() => onExecuteCommand('MATCHPROP')} />
            <div className="flex flex-col justify-between py-0.5">
              <MiniBtn icon={<Wrench size={12} className="text-[#fde68a]" />} label="Toolbars" onClick={() => onOpenModal('toolbar_customize')} />
              <MiniBtn icon={<Settings size={12} className="text-[#cbd5e1]" />} label="Options" onClick={() => onOpenModal('settings')} />
            </div>
          </div>
        ),
      },
    ];
  }, [
    activeTab,
    activeCommand,
    activeLayer,
    activeRightTab,
    activeDimStyle,
    activeTextStyle,
    doc.activeLayerId,
    doc.layers,
    doc.settings.units,
    doc.settings.annoScale,
    doc.settings.annoAllVisible,
    doc.settings.showMarkups,
    isModelSpace,
    selectedCount,
    showFileTabs,
    showLayoutTabs,
    showRightPanels,
    onExecuteCommand,
    onFileAction,
    onEditAction,
    onSetActiveLayer,
    onToggleActiveLayerProp,
    onTogglePanelTab,
    onOpenModal,
    onOpenSystemModal,
    onToggleShowMarkups,
    onOpenFind,
    onCycleBgColor,
    onToggleFileTabs,
    onToggleLayoutTabs,
    onToggleModelPaper,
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
      {/* Ribbon Tab Strip (Single Horizontal Row like AutoCAD) */}
      <div className="flex flex-nowrap items-center gap-0.5 px-2 h-[24px] bg-[#20242c] border-b border-[#3b4351] text-[11px] overflow-x-auto no-scrollbar">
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
              className={`px-2.5 h-5 rounded-t-xs border-x border-t transition-colors whitespace-nowrap shrink-0 ${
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
          className="ml-1 px-1.5 h-4.5 flex items-center justify-center rounded-xs border border-[#434b59] bg-[#2a303a] hover:bg-[#3a4250] text-[#cbd5e1] hover:text-white shrink-0"
        >
          {collapsed ? <ChevronDown size={11} /> : <ChevronUp size={11} />}
        </button>

        {/* Quick AutoCAD Palette Switcher (replaces removed right-edge vertical strip) */}
        <div className="ml-auto pl-2 flex items-center gap-0.5 shrink-0">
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

      {/* Ribbon Panel Row: Single Horizontal Row; collapses panels right-to-left and puts any unaccommodated panels behind ">>" */}
      {!collapsed && (
        <div
          ref={panelRowRef}
          aria-label="Ribbon Panel Row"
          className="flex flex-nowrap items-stretch h-[82px] bg-[#343b46] border-t border-[#454e5d] px-1 overflow-hidden"
        >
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
      )}

      {/* AutoCAD Collapsed Panel Dropdown Popover */}
      {!collapsed && openPopover && activePopoverPanel && (
        <div
          ref={popoverRef}
          style={{ left: openPopover.left, top: openPopover.top }}
          onClick={(e) => {
            const target = e.target as HTMLElement;
            if (target.closest('button')) {
              setOpenPopover(null);
            }
          }}
          className="fixed z-50 bg-[#343b46] border border-[#5b6678] rounded-xs shadow-2xl px-2 pt-1.5 pb-1 flex flex-col justify-between"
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
            if (target.closest('button')) {
              setOpenPopover(null);
            }
          }}
          className="fixed z-50 max-w-[94vw] overflow-x-auto bg-[#343b46] border border-[#5b6678] rounded-xs shadow-2xl p-1 flex flex-nowrap items-stretch gap-1"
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
