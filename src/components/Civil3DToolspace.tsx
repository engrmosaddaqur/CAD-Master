import React, { useMemo, useState } from 'react';
import {
  Anchor,
  Box,
  Calculator,
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  Copy,
  Database,
  Download,
  Eye,
  EyeOff,
  FileText,
  FolderOpen,
  GitBranch,
  HelpCircle,
  Layers,
  MapPin,
  MinusSquare,
  Mountain,
  Network,
  Plus,
  PlusSquare,
  RefreshCw,
  RotateCcw,
  Route,
  Ruler,
  Settings,
  Sliders,
  Trash2,
  Waves,
  Wrench,
  X,
} from 'lucide-react';
import {
  DEFAULT_CIVIL3D_WORLD_SETTINGS,
  appendSingleCogoPoint,
  buildCivil3dReportText,
  computeAlignmentTotalLength,
  computeCivilTerrainStats,
  computeCutFillVolumeReport,
  computePointGroupSummaries,
  createQuickPipeRunSolid,
  exportCogoPointsToCsv,
  removeCivilAlignment,
  resolveCivil3DSettings,
} from '../engine/civil3dWorld';
import type { CadCommandId } from '../engine/commands';
import type { Cad3DViewPreset, Civil3DWorldSettings, DrawingDocument } from '../engine/types';
import type { RightPanelTab } from './RightPanels';

export type Civil3DToolspaceTab = 'prospector' | 'settings' | 'survey' | 'toolbox';

export interface Civil3DToolspaceProps {
  doc: DrawingDocument;
  onUpdateDocument: (updater: (prev: DrawingDocument) => DrawingDocument, recordUndo?: boolean) => void;
  onRunCommand?: (cmd: CadCommandId) => void;
  onRequestView3dPreset?: (preset: Cad3DViewPreset) => void;
  onOpenPanelTab?: (tab: RightPanelTab) => void;
  onSelectSolidIds?: (ids: Set<string>) => void;
  onOpenUnits?: () => void;
  onOpenQuickCalc?: () => void;
  onOpenCivilStudio?: (tab: 'objects' | 'surfaces' | 'pipes' | 'profiles' | 'assemblies' | 'data' | 'panorama') => void;
  showLeftStrip?: boolean;
  onClose?: () => void;
  compact?: boolean;
}

interface TreeNodeSpec {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: string | number;
  expandable?: boolean;
  onClick?: () => void;
  onDoubleClick?: () => void;
  title?: string;
}

const LEFT_EDGE_TABS: Array<{ id: string; label: string; tab?: RightPanelTab; cmd?: CadCommandId }> = [
  { id: 'tool_palettes', label: 'Tool Palettes', tab: 'blocks' },
  { id: 'subassemblies', label: 'Civil Metric Subassemblies', cmd: 'CORRIDOR_3D' },
  { id: 'layer_mgr', label: 'Layer Properties Manager', tab: 'layers' },
  { id: 'properties', label: 'Properties', tab: 'properties' },
];

function triggerTextDownload(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  try {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  } catch {
    // ignore download errors in non-browser contexts
  }
}

export const Civil3DToolspace: React.FC<Civil3DToolspaceProps> = ({
  doc,
  onUpdateDocument,
  onRunCommand,
  onRequestView3dPreset,
  onOpenPanelTab,
  onSelectSolidIds,
  onOpenUnits,
  onOpenCivilStudio,
  showLeftStrip = false,
  onClose,
  compact = false,
}) => {
  const [activeTab, setActiveTab] = useState<Civil3DToolspaceTab>('prospector');
  const [viewMode, setViewMode] = useState<'active' | 'master'>('active');
  const [showDataShortcuts, setShowDataShortcuts] = useState(true);
  const [selectedAlignmentIdx, setSelectedAlignmentIdx] = useState(0);
  const [pointFilter, setPointFilter] = useState('');
  const [showAddPoint, setShowAddPoint] = useState(false);
  const [newPtE, setNewPtE] = useState('0');
  const [newPtN, setNewPtN] = useState('0');
  const [newPtZ, setNewPtZ] = useState('100');
  const [newPtCode, setNewPtCode] = useState('TOPO');
  const [confirmClearPoints, setConfirmClearPoints] = useState(false);
  const [showReportPreview, setShowReportPreview] = useState(false);
  const [copiedReport, setCopiedReport] = useState(false);

  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    drawing_root: true,
    data_shortcuts: true,
    surfaces: false,
    alignments: false,
    points: false,
    point_groups: false,
    corridors: false,
    bridges: false,
    pipe_networks: false,
  });

  const civilCfg = resolveCivil3DSettings(doc);
  const cogoPoints = doc.cogoPoints || [];
  const alignments = doc.civilAlignments || [];
  const solids = doc.solids3d || [];
  const pipeSolids = useMemo(
    () => solids.filter((s) => s.primitiveType === 'cylinder' || s.layerId === 'C-STRM-PIPE'),
    [solids]
  );
  const terrainStats = useMemo(() => computeCivilTerrainStats(cogoPoints), [cogoPoints]);
  const volumeReport = useMemo(
    () => computeCutFillVolumeReport(cogoPoints, civilCfg.designDatumElev),
    [cogoPoints, civilCfg.designDatumElev]
  );
  const pointGroups = useMemo(() => computePointGroupSummaries(cogoPoints), [cogoPoints]);
  const alignmentLengths = useMemo(
    () => alignments.map((al) => computeAlignmentTotalLength(al)),
    [alignments]
  );
  const filteredPoints = useMemo(() => {
    const q = pointFilter.trim().toLowerCase();
    if (!q) return cogoPoints.slice(0, 12);
    return cogoPoints
      .filter(
        (p) =>
          String(p.pointNumber).includes(q) ||
          (p.code || '').toLowerCase().includes(q)
      )
      .slice(0, 16);
  }, [cogoPoints, pointFilter]);
  const engineeringReport = useMemo(
    () => (showReportPreview ? buildCivil3dReportText(doc) : ''),
    [doc, showReportPreview]
  );
  const drawingTitle = (doc.metadata.filename || 'Drawing1.dwg').replace(/\.[^.]+$/, '');

  const patchCivil = (patch: Partial<Civil3DWorldSettings>, recordUndo = false) => {
    onUpdateDocument(
      (prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          civil3dWorld: {
            ...resolveCivil3DSettings(prev),
            ...patch,
          },
        },
      }),
      recordUndo
    );
  };

  const toggleNode = (id: string) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const jumpToNode = (nodeId: string, fallbackCmd?: CadCommandId) => {
    setActiveTab('prospector');
    setExpanded((prev) => ({ ...prev, drawing_root: true, [nodeId]: true }));
    if (fallbackCmd) {
      onRunCommand?.(fallbackCmd);
    }
  };

  const handleAddSinglePoint = (e: React.FormEvent) => {
    e.preventDefault();
    const easting = Number(newPtE);
    const northing = Number(newPtN);
    const elevation = Number(newPtZ);
    if (!Number.isFinite(easting) || !Number.isFinite(northing) || !Number.isFinite(elevation)) {
      return;
    }
    onUpdateDocument(
      (prev) =>
        appendSingleCogoPoint(prev, {
          easting,
          northing,
          elevation,
          code: newPtCode || 'TOPO',
        }),
      true
    );
    setShowAddPoint(false);
    setNewPtE(String(easting + 10));
    setNewPtN(String(northing + 5));
  };

  const handleExportCsv = () => {
    if (cogoPoints.length === 0) return;
    const csv = exportCogoPointsToCsv(cogoPoints);
    triggerTextDownload(`${drawingTitle}_cogo_points.csv`, csv, 'text/csv;charset=utf-8');
  };

  const handleCopyReport = () => {
    if (!engineeringReport) return;
    navigator.clipboard?.writeText(engineeringReport).catch(() => {});
    setCopiedReport(true);
    window.setTimeout(() => setCopiedReport(false), 1600);
  };

  const handleDownloadReport = () => {
    const txt = engineeringReport || buildCivil3dReportText(doc);
    triggerTextDownload(`${drawingTitle}_civil3d_report.txt`, txt);
  };

  const handleClearPoints = () => {
    onUpdateDocument(
      (prev) => ({
        ...prev,
        cogoPoints: [],
        entities: prev.entities.filter((ent) => ent.layerId !== 'V-NODE'),
      }),
      true
    );
    setConfirmClearPoints(false);
  };

  const handleToggleSolidVisible = (solidId: string) => {
    onUpdateDocument(
      (prev) => ({
        ...prev,
        solids3d: (prev.solids3d || []).map((s) =>
          s.id === solidId ? { ...s, visible: s.visible === false ? true : false } : s
        ),
      }),
      false
    );
  };

  const handleDeleteSolid = (solidId: string) => {
    onUpdateDocument(
      (prev) => ({
        ...prev,
        solids3d: (prev.solids3d || []).filter((s) => s.id !== solidId),
      }),
      true
    );
  };

  const drawingNodes: TreeNodeSpec[] = [
    {
      id: 'points',
      label: 'Points',
      icon: <MapPin size={12} className="text-sky-400 shrink-0" />,
      badge: cogoPoints.length > 0 ? cogoPoints.length : undefined,
      expandable: true,
      onDoubleClick: () => onRunCommand?.('COGOIMPORT'),
      title: 'Double-click to import COGO points CSV',
    },
    {
      id: 'point_groups',
      label: 'Point Groups',
      icon: <Layers size={12} className="text-sky-300 shrink-0" />,
      badge: pointGroups.length > 0 ? pointGroups.length : undefined,
      expandable: pointGroups.length > 0,
      onDoubleClick: () => setActiveTab('survey'),
      title: 'COGO point groups by descriptor code',
    },
    {
      id: 'surfaces',
      label: 'Surfaces',
      icon: <Mountain size={12} className="text-emerald-400 shrink-0" />,
      badge: terrainStats ? 1 : undefined,
      expandable: true,
      onDoubleClick: () => onRunCommand?.('TIN_SURFACE'),
      title: 'TIN surface, contours, exaggeration & cut/fill volume',
    },
    {
      id: 'alignments',
      label: 'Alignments',
      icon: <Route size={12} className="text-amber-400 shrink-0" />,
      badge: alignments.length > 0 ? alignments.length : undefined,
      expandable: true,
      onDoubleClick: () => onRunCommand?.('CIVILALIGNMENT'),
      title: 'Horizontal alignments, spirals & profiles',
    },
    {
      id: 'feature_lines',
      label: 'Feature Lines',
      icon: <GitBranch size={12} className="text-slate-300 shrink-0" />,
      badge: (doc.civilFeatureLines?.length || 0) > 0 ? doc.civilFeatureLines!.length : undefined,
      onClick: () => (onOpenCivilStudio ? onOpenCivilStudio('objects') : onRunCommand?.('SPLINE')),
      title: 'Manage 3D feature lines & TIN breaklines',
    },
    {
      id: 'sites',
      label: 'Sites',
      icon: <Compass size={12} className="text-teal-400 shrink-0" />,
      badge: (doc.civilParcels?.length || 0) > 0 ? doc.civilParcels!.length : undefined,
      onClick: () => (onOpenCivilStudio ? onOpenCivilStudio('objects') : onRunCommand?.('GEOGRAPHICLOCATION')),
      title: 'Manage sites & parcels (area, bearings, setbacks)',
    },
    {
      id: 'catchments',
      label: 'Catchments',
      icon: <Waves size={12} className="text-cyan-400 shrink-0" />,
      badge: (doc.civilCatchments?.length || 0) > 0 ? doc.civilCatchments!.length : undefined,
      onClick: () => (onOpenCivilStudio ? onOpenCivilStudio('objects') : onRunCommand?.('PLINE')),
      title: 'Manage drainage catchments & rational runoff',
    },
    {
      id: 'channels',
      label: 'Channels',
      icon: <Waves size={12} className="text-sky-500 shrink-0" />,
      onClick: () => (onOpenCivilStudio ? onOpenCivilStudio('surfaces') : onRunCommand?.('EXTRUDE')),
      title: 'Open surface & watershed channel analysis',
    },
    {
      id: 'stormwater',
      label: 'Stormwater Controls',
      icon: <Waves size={12} className="text-blue-400 shrink-0" />,
      badge: (doc.civilPonds?.length || 0) > 0 ? doc.civilPonds!.length : undefined,
      onClick: () => (onOpenCivilStudio ? onOpenCivilStudio('objects') : onRunCommand?.('CIRCLE')),
      title: 'Manage stormwater detention ponds & stage-storage',
    },
    {
      id: 'pipe_networks',
      label: 'Pipe Networks',
      icon: <Network size={12} className="text-slate-300 shrink-0" />,
      badge: (doc.civilPipeNetworks?.length || 0) + pipeSolids.length > 0 ? (doc.civilPipeNetworks?.length || 0) + pipeSolids.length : undefined,
      expandable: true,
      onDoubleClick: () => (onOpenCivilStudio ? onOpenCivilStudio('pipes') : onUpdateDocument((prev) => createQuickPipeRunSolid(prev), true)),
      title: 'Connected gravity pipe networks & hydraulics',
    },
    {
      id: 'pressure_networks',
      label: 'Pressure Networks',
      icon: <Network size={12} className="text-indigo-300 shrink-0" />,
      badge: (doc.civilPipeNetworks || []).filter((n) => n.networkType === 'pressure').length || undefined,
      onClick: () => (onOpenCivilStudio ? onOpenCivilStudio('pipes') : onRunCommand?.('CYLINDER')),
      title: 'Manage pressure water mains & junctions',
    },
    {
      id: 'bridges',
      label: 'Bridges',
      icon: <Box size={12} className="text-amber-200 shrink-0" />,
      badge: solids.length > 0 ? solids.length : undefined,
      expandable: true,
      onDoubleClick: () => onRunCommand?.('BOX'),
      title: '3D bridge piers & solid structures',
    },
    {
      id: 'turnouts',
      label: 'Turnouts and Cross...',
      icon: <GitBranch size={12} className="text-rose-300 shrink-0" />,
      onClick: () => (onOpenCivilStudio ? onOpenCivilStudio('profiles') : onRunCommand?.('CIVILALIGNMENT')),
      title: 'Open profile, cant & turnout alignment studio',
    },
    {
      id: 'corridors',
      label: 'Corridors',
      icon: <Route size={12} className="text-emerald-300 shrink-0" />,
      badge: alignments.length > 0 ? alignments.length : undefined,
      expandable: true,
      onDoubleClick: () => onRunCommand?.('CORRIDOR_3D'),
      title: 'Toggle and configure swept 3D corridor mesh',
    },
    {
      id: 'assemblies',
      label: 'Assemblies',
      icon: <Sliders size={12} className="text-violet-300 shrink-0" />,
      badge: (doc.civilAssemblies?.length || 0) > 0 ? doc.civilAssemblies!.length : undefined,
      onClick: () => (onOpenCivilStudio ? onOpenCivilStudio('assemblies') : setActiveTab('settings')),
      title: 'Open interactive Highway & Railway Assembly Builder',
    },
    {
      id: 'subassemblies',
      label: 'Subassemblies',
      icon: <Sliders size={12} className="text-slate-400 shrink-0" />,
      onClick: () => (onOpenCivilStudio ? onOpenCivilStudio('assemblies') : setActiveTab('settings')),
      title: 'Edit subassembly lanes, shoulders, curbs & ballast',
    },
    {
      id: 'intersections',
      label: 'Intersections',
      icon: <Anchor size={12} className="text-amber-300 shrink-0" />,
      badge: (doc.civilIntersections?.length || 0) > 0 ? doc.civilIntersections!.length : undefined,
      onClick: () => (onOpenCivilStudio ? onOpenCivilStudio('objects') : onRunCommand?.('INTERSECT')),
      title: 'Manage parametric road intersections & curb returns',
    },
    {
      id: 'survey_node',
      label: 'Survey',
      icon: <Ruler size={12} className="text-lime-300 shrink-0" />,
      onClick: () => setActiveTab('survey'),
      title: 'Open Survey tab',
    },
    {
      id: 'view_frame_groups',
      label: 'View Frame Groups',
      icon: <FileText size={12} className="text-slate-300 shrink-0" />,
      badge: (doc.civilViewFrames?.length || 0) > 0 ? doc.civilViewFrames!.length : undefined,
      onClick: () => (onOpenCivilStudio ? onOpenCivilStudio('data') : onRunCommand?.('NEWLAYOUT')),
      title: 'Generate Plan & Profile View Frame sheet sets',
    },
  ];

  const shortcutNodes: TreeNodeSpec[] = [
    {
      id: 'ds_surfaces',
      label: 'Surfaces',
      icon: <Mountain size={12} className="text-emerald-400/80 shrink-0" />,
      badge: terrainStats ? 1 : undefined,
      onClick: () => jumpToNode('surfaces', terrainStats ? undefined : 'SAMPLE_WORLD3D'),
    },
    {
      id: 'ds_alignments',
      label: 'Alignments',
      icon: <Route size={12} className="text-amber-400/80 shrink-0" />,
      badge: alignments.length || undefined,
      onClick: () => jumpToNode('alignments', alignments.length ? undefined : 'CIVILALIGNMENT'),
    },
    {
      id: 'ds_ponds',
      label: 'Ponds',
      icon: <Waves size={12} className="text-cyan-400/80 shrink-0" />,
      onClick: () => onRunCommand?.('CIRCLE'),
    },
    {
      id: 'ds_pipes',
      label: 'Pipe Networks',
      icon: <Network size={12} className="text-slate-400 shrink-0" />,
      badge: pipeSolids.length || undefined,
      onClick: () => jumpToNode('pipe_networks'),
    },
    {
      id: 'ds_pressure',
      label: 'Pressure Networks',
      icon: <Network size={12} className="text-indigo-300/80 shrink-0" />,
      onClick: () => onRunCommand?.('CYLINDER'),
    },
    {
      id: 'ds_corridors',
      label: 'Corridors',
      icon: <Route size={12} className="text-emerald-300/80 shrink-0" />,
      badge: alignments.length || undefined,
      onClick: () => jumpToNode('corridors'),
    },
    {
      id: 'ds_vfg',
      label: 'View Frame Groups',
      icon: <FileText size={12} className="text-slate-400 shrink-0" />,
      onClick: () => onRunCommand?.('NEWLAYOUT'),
    },
  ];

  const verticalTabs: Array<{ id: Civil3DToolspaceTab; label: string }> = [
    { id: 'prospector', label: 'Prospector' },
    { id: 'settings', label: 'Settings' },
    { id: 'survey', label: 'Survey' },
    { id: 'toolbox', label: 'Toolbox' },
  ];

  const renderExpandGlyph = (isOpen: boolean, hasAction = true) =>
    hasAction ? (
      isOpen ? (
        <MinusSquare size={10} className="text-[#94a3b8] shrink-0" />
      ) : (
        <PlusSquare size={10} className="text-[#94a3b8] shrink-0" />
      )
    ) : (
      <span className="w-[10px] shrink-0" />
    );

  const isNodeOpen = (node: TreeNodeSpec) =>
    Boolean(expanded[node.id]) ||
    (viewMode === 'master' && Boolean(node.expandable) && Number(node.badge || 0) > 0);

  return (
    <div
      className="flex h-full min-h-0 bg-[#2d323b] text-[#e2e8f0] select-none border-r border-[#454d5c]"
      style={{ fontSize: '11px' }}
    >
      {/* Far-left vertical docked auto-hide strip (hidden by default; toggled via General menu) */}
      {showLeftStrip && !compact && (
        <div className="w-[20px] shrink-0 bg-[#23272f] border-r border-[#3c4352] flex flex-col items-center py-2 gap-3 overflow-hidden">
          {LEFT_EDGE_TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.tab) onOpenPanelTab?.(item.tab);
                else if (item.cmd) onRunCommand?.(item.cmd);
              }}
              title={item.label}
              className="text-[10px] leading-none text-[#b8c1cf] hover:text-white transition-colors whitespace-nowrap py-1"
              style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {/* Main Toolspace body */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Header */}
        <div className="h-[24px] px-2 bg-[#23272f] border-b border-[#3f4654] flex items-center justify-between gap-1 shrink-0">
          <span className="text-[10.5px] font-semibold tracking-[0.06em] text-[#e5eaf2] uppercase truncate">
            TOOLSPACE
          </span>
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => onRequestView3dPreset?.('sw_iso')}
              title="Open 3D Orbit View (SW Isometric)"
              className="p-0.5 rounded hover:bg-[#3a4252] text-[#cbd5e1] hover:text-white"
            >
              <RefreshCw size={11} />
            </button>
            <button
              type="button"
              onClick={() => setShowDataShortcuts((v) => !v)}
              title={showDataShortcuts ? 'Hide Data Shortcuts' : 'Show Data Shortcuts'}
              className={`p-0.5 rounded hover:bg-[#3a4252] ${showDataShortcuts ? 'text-[#38bdf8]' : 'text-[#94a3b8]'}`}
            >
              <Database size={11} />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('toolbox')}
              title="Civil 3D Quick Toolbox"
              className="p-0.5 rounded hover:bg-[#3a4252] text-[#cbd5e1] hover:text-white"
            >
              <HelpCircle size={11} />
            </button>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                title="Hide Toolspace"
                className="p-0.5 rounded hover:bg-rose-500/30 text-[#cbd5e1] hover:text-white"
              >
                <X size={11} />
              </button>
            )}
          </div>
        </div>

        {/* View dropdown */}
        {activeTab === 'prospector' && (
          <div className="px-1.5 py-1 bg-[#2b303a] border-b border-[#3e4654] shrink-0 space-y-1">
            <select
              value={viewMode}
              onChange={(e) => setViewMode(e.target.value as 'active' | 'master')}
              aria-label="Toolspace View Mode"
              className="w-full h-[21px] px-1.5 bg-[#363c48] border border-[#525b6d] rounded-xs text-[11px] text-[#f1f5f9] focus:outline-none focus:border-[#38bdf8]"
            >
              <option value="active">Active Drawing View</option>
              <option value="master">Master View</option>
            </select>
            {onOpenCivilStudio && (
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    ['objects', 'Objects'],
                    ['surfaces', 'TIN/Slope'],
                    ['pipes', 'Pipes'],
                    ['profiles', 'Profile'],
                    ['assemblies', 'Assembly'],
                    ['data', 'LandXML'],
                  ] as const
                ).map(([tab, label]) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => onOpenCivilStudio(tab)}
                    className="px-1 py-0.5 rounded-xs bg-[#212836] hover:bg-[#1d4ed8] border border-[#3e4654] text-[9.5px] font-medium text-[#dbeafe] transition-colors truncate"
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            {viewMode === 'master' && (
              <div className="grid grid-cols-3 gap-1 text-[9.5px] font-mono-cad text-[#cbd5e1] bg-[#1c212b] border border-[#343c4b] rounded-xs px-1.5 py-1 tabular-nums">
                <div>Pts: {cogoPoints.length}</div>
                <div>Aln: {alignments.length}</div>
                <div>3D: {solids.length}</div>
              </div>
            )}
          </div>
        )}

        {/* Active vertical tab content */}
        <div className="flex-1 min-h-0 overflow-y-auto cad-scroll bg-[#1c212b] text-[#e2e8f0]">
          {activeTab === 'prospector' && (
            <div className="py-1 font-sans text-[11px] leading-[19px]">
              {/* Drawing root */}
              <div
                onClick={() => toggleNode('drawing_root')}
                className="flex items-center gap-1 px-1.5 hover:bg-[#263244] cursor-pointer font-semibold text-white"
              >
                {renderExpandGlyph(expanded.drawing_root)}
                <FileText size={12} className="text-[#38bdf8] shrink-0" />
                <span className="truncate">{drawingTitle}</span>
              </div>

              {expanded.drawing_root && (
                <div className="pl-3.5 border-l border-dotted border-[#475569]/70 ml-2.5">
                  {drawingNodes.map((node) => {
                    const isOpen = isNodeOpen(node);
                    return (
                      <div key={node.id}>
                        <div
                          onClick={() => {
                            if (node.expandable) toggleNode(node.id);
                            else node.onClick?.();
                          }}
                          onDoubleClick={node.onDoubleClick}
                          title={node.title}
                          className="flex items-center gap-1 px-1 py-[0.5px] hover:bg-[#263244] text-[#dce3ed] hover:text-white cursor-pointer"
                        >
                          {renderExpandGlyph(isOpen, Boolean(node.expandable))}
                          {node.icon}
                          <span className="truncate flex-1">{node.label}</span>
                          {node.badge !== undefined && (
                            <span className="text-[9.5px] font-mono-cad text-[#94a3b8] pr-1 tabular-nums">
                              {node.badge}
                            </span>
                          )}
                        </div>

                        {/* Surfaces */}
                        {node.id === 'surfaces' && isOpen && (
                          <div className="ml-4 my-1 mr-1.5 p-1.5 rounded bg-[#141820] border border-[#2f3745] text-[10.5px] space-y-1.5">
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-semibold text-emerald-400">EG-TIN Surface</span>
                              <button
                                type="button"
                                onClick={() => patchCivil({ showTerrainSurface: !civilCfg.showTerrainSurface })}
                                className={`px-1.5 py-0.5 rounded text-[9.5px] font-semibold ${
                                  civilCfg.showTerrainSurface
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-[#2a3140] text-[#94a3b8]'
                                }`}
                              >
                                {civilCfg.showTerrainSurface ? 'On' : 'Off'}
                              </button>
                            </div>
                            <select
                              value={civilCfg.surfaceStyle}
                              onChange={(e) =>
                                patchCivil({ surfaceStyle: e.target.value as Civil3DWorldSettings['surfaceStyle'] })
                              }
                              className="w-full px-1 py-0.5 bg-[#0f131a] border border-[#3a4252] text-[#e2e8f0] rounded-xs text-[10px]"
                            >
                              <option value="shaded_contours">Shaded + Contours</option>
                              <option value="triangles">TIN Triangles</option>
                              <option value="slope_analysis">Slope Analysis</option>
                              <option value="cut_fill">Cut / Fill Zones</option>
                            </select>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[9.5px] text-[#94a3b8] shrink-0 w-14">
                                Exag {civilCfg.verticalExaggeration.toFixed(1)}x
                              </span>
                              <input
                                type="range"
                                min={0.5}
                                max={10}
                                step={0.5}
                                value={civilCfg.verticalExaggeration}
                                onChange={(e) => patchCivil({ verticalExaggeration: Number(e.target.value) })}
                                className="flex-1 accent-[#38bdf8]"
                              />
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[9.5px] text-[#94a3b8] shrink-0 w-14">
                                Cntr {civilCfg.contourInterval.toFixed(1)}m
                              </span>
                              <input
                                type="range"
                                min={0.5}
                                max={10}
                                step={0.5}
                                value={civilCfg.contourInterval}
                                onChange={(e) => patchCivil({ contourInterval: Number(e.target.value) })}
                                className="flex-1 accent-emerald-400"
                              />
                            </div>
                            {terrainStats ? (
                              <>
                                <div className="grid grid-cols-2 gap-x-1 text-[9.5px] text-[#cbd5e1] tabular-nums bg-[#0f131a] border border-[#262d3b] rounded-xs px-1.5 py-1">
                                  <span>Tri: {terrainStats.triangleCount}</span>
                                  <span>Pts: {terrainStats.pointCount}</span>
                                  <span>Min: {terrainStats.minElev.toFixed(1)}</span>
                                  <span>Max: {terrainStats.maxElev.toFixed(1)}</span>
                                </div>
                                {volumeReport && (
                                  <div className="grid grid-cols-2 gap-x-1 text-[9.5px] tabular-nums bg-[#0f131a] border border-[#262d3b] rounded-xs px-1.5 py-1">
                                    <span className="text-rose-300">Cut: {volumeReport.cutVolume.toFixed(0)}</span>
                                    <span className="text-sky-300">Fill: {volumeReport.fillVolume.toFixed(0)}</span>
                                    <span className="col-span-2 text-amber-300">
                                      Net: {volumeReport.netVolume.toFixed(0)} (Bal: {volumeReport.balancedDatumElev.toFixed(2)}m)
                                    </span>
                                  </div>
                                )}
                                <div className="grid grid-cols-2 gap-1">
                                  <button
                                    type="button"
                                    onClick={() => onRequestView3dPreset?.('sw_iso')}
                                    className="py-0.5 rounded bg-[#0284c7] hover:bg-[#38bdf8] hover:text-[#0b1018] text-white text-[9.5px] font-medium"
                                  >
                                    3D Orbit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onRequestView3dPreset?.('top')}
                                    className="py-0.5 rounded bg-[#252c38] hover:bg-[#3a4252] border border-[#3a4252] text-[#e2e8f0] text-[9.5px]"
                                  >
                                    Top 2D
                                  </button>
                                </div>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onRunCommand?.('SAMPLE_WORLD3D')}
                                className="w-full py-1 rounded bg-[#0284c7] hover:bg-[#38bdf8] hover:text-[#0b1018] text-white text-[10px] font-medium"
                              >
                                Load Sample Terrain
                              </button>
                            )}
                          </div>
                        )}

                        {/* Points */}
                        {node.id === 'points' && isOpen && (
                          <div className="ml-4 my-1 mr-1.5 p-1.5 rounded bg-[#141820] border border-[#2f3745] text-[10px] space-y-1.5">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[#cbd5e1]">{cogoPoints.length} COGO pt(s)</span>
                              <button
                                type="button"
                                onClick={() => patchCivil({ showCogoStakes3d: !civilCfg.showCogoStakes3d })}
                                className={`px-1.5 py-0.5 rounded text-[9.5px] ${
                                  civilCfg.showCogoStakes3d ? 'bg-[#0284c7] text-white' : 'bg-[#2a3140] text-[#94a3b8]'
                                }`}
                              >
                                Stakes {civilCfg.showCogoStakes3d ? 'On' : 'Off'}
                              </button>
                            </div>
                            <div className="grid grid-cols-2 gap-1">
                              <button
                                type="button"
                                onClick={() => setShowAddPoint((v) => !v)}
                                className="py-0.5 rounded bg-[#252c38] hover:bg-[#38bdf8] hover:text-[#0b1018] border border-[#3a4252] text-[#e2e8f0] text-[9.5px] flex items-center justify-center gap-0.5"
                              >
                                <Plus size={10} /> Add Pt
                              </button>
                              <button
                                type="button"
                                onClick={() => onRunCommand?.('COGOIMPORT')}
                                className="py-0.5 rounded bg-[#0284c7] hover:bg-[#38bdf8] hover:text-[#0b1018] text-white text-[9.5px]"
                              >
                                Import CSV
                              </button>
                            </div>
                            {showAddPoint && (
                              <form onSubmit={handleAddSinglePoint} className="p-1.5 rounded bg-[#0f131a] border border-[#334155] space-y-1">
                                <div className="grid grid-cols-3 gap-1">
                                  <input
                                    type="number"
                                    step="any"
                                    value={newPtE}
                                    onChange={(e) => setNewPtE(e.target.value)}
                                    placeholder="E"
                                    aria-label="Easting"
                                    className="px-1 py-0.5 bg-[#1a202c] border border-[#3a4252] rounded-xs text-[9.5px] font-mono-cad"
                                  />
                                  <input
                                    type="number"
                                    step="any"
                                    value={newPtN}
                                    onChange={(e) => setNewPtN(e.target.value)}
                                    placeholder="N"
                                    aria-label="Northing"
                                    className="px-1 py-0.5 bg-[#1a202c] border border-[#3a4252] rounded-xs text-[9.5px] font-mono-cad"
                                  />
                                  <input
                                    type="number"
                                    step="any"
                                    value={newPtZ}
                                    onChange={(e) => setNewPtZ(e.target.value)}
                                    placeholder="Z"
                                    aria-label="Elevation"
                                    className="px-1 py-0.5 bg-[#1a202c] border border-[#3a4252] rounded-xs text-[9.5px] font-mono-cad"
                                  />
                                </div>
                                <div className="flex gap-1">
                                  <input
                                    type="text"
                                    value={newPtCode}
                                    onChange={(e) => setNewPtCode(e.target.value)}
                                    placeholder="Code"
                                    aria-label="Point Code"
                                    className="flex-1 min-w-0 px-1 py-0.5 bg-[#1a202c] border border-[#3a4252] rounded-xs text-[9.5px]"
                                  />
                                  <button
                                    type="submit"
                                    className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[9.5px] font-medium"
                                  >
                                    Save
                                  </button>
                                </div>
                              </form>
                            )}
                            {cogoPoints.length > 0 && (
                              <>
                                <input
                                  type="text"
                                  value={pointFilter}
                                  onChange={(e) => setPointFilter(e.target.value)}
                                  placeholder="Filter by # or code..."
                                  className="w-full px-1.5 py-0.5 bg-[#0f131a] border border-[#334155] rounded-xs text-[9.5px]"
                                />
                                <div className="max-h-24 overflow-y-auto cad-scroll space-y-0.5 font-mono-cad text-[9px] tabular-nums">
                                  {filteredPoints.map((pt) => (
                                    <div
                                      key={pt.id}
                                      className="flex items-center justify-between px-1 py-[1px] rounded bg-[#0f131a] text-[#cbd5e1]"
                                    >
                                      <span className="text-sky-300">#{pt.pointNumber}</span>
                                      <span>{pt.elevation.toFixed(1)}m</span>
                                      <span className="text-emerald-300 truncate max-w-[44px]">{pt.code}</span>
                                    </div>
                                  ))}
                                </div>
                                <button
                                  type="button"
                                  onClick={handleExportCsv}
                                  className="w-full py-0.5 rounded bg-[#252c38] hover:bg-[#3a4252] border border-[#3a4252] text-[#e2e8f0] text-[9.5px] flex items-center justify-center gap-1"
                                >
                                  <Download size={10} /> Export CSV
                                </button>
                              </>
                            )}
                          </div>
                        )}

                        {/* Point Groups */}
                        {node.id === 'point_groups' && isOpen && (
                          <div className="ml-4 my-1 mr-1.5 p-1.5 rounded bg-[#141820] border border-[#2f3745] text-[9.5px] space-y-1">
                            {pointGroups.map((g) => (
                              <div
                                key={g.code}
                                onClick={() => {
                                  setPointFilter(g.code);
                                  setExpanded((prev) => ({ ...prev, points: true }));
                                }}
                                className="flex items-center justify-between px-1.5 py-0.5 rounded bg-[#0f131a] hover:bg-[#222c3c] border border-[#262d3b] cursor-pointer"
                              >
                                <span className="font-semibold text-sky-300">{g.code}</span>
                                <span className="font-mono-cad text-[#cbd5e1] tabular-nums">
                                  {g.count} ({g.minElev.toFixed(1)}–{g.maxElev.toFixed(1)})
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Alignments */}
                        {node.id === 'alignments' && isOpen && (
                          <div className="ml-4 my-1 mr-1.5 p-1.5 rounded bg-[#141820] border border-[#2f3745] text-[10px] space-y-1">
                            {alignments.map((al, idx) => (
                              <div
                                key={al.id}
                                onClick={() => {
                                  setSelectedAlignmentIdx(idx);
                                  onRequestView3dPreset?.('sw_iso');
                                }}
                                className={`px-1.5 py-1 rounded cursor-pointer border space-y-0.5 ${
                                  idx === selectedAlignmentIdx
                                    ? 'bg-[#38bdf8]/18 border-[#38bdf8]/60 text-white'
                                    : 'bg-[#0f131a] border-[#262d3b] text-[#cbd5e1] hover:border-[#475569]'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="truncate font-semibold">{al.name}</span>
                                  <button
                                    type="button"
                                    title={`Delete ${al.name}`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onUpdateDocument((prev) => removeCivilAlignment(prev, al.id), true);
                                    }}
                                    className="p-0.5 rounded hover:bg-rose-500/30 text-[#94a3b8] hover:text-rose-300 shrink-0"
                                  >
                                    <Trash2 size={9} />
                                  </button>
                                </div>
                                <div className="flex items-center justify-between text-[9px] font-mono-cad text-[#94a3b8] tabular-nums">
                                  <span>{al.pis.length} PIs</span>
                                  <span>L={alignmentLengths[idx]?.toFixed(1) || '0.0'}</span>
                                  <span>{al.designSpeedKmh} km/h</span>
                                </div>
                              </div>
                            ))}
                            <div className="grid grid-cols-2 gap-1">
                              <button
                                type="button"
                                onClick={() => onRunCommand?.('CIVILALIGNMENT')}
                                className="py-0.5 rounded bg-[#252c38] hover:bg-[#38bdf8] hover:text-[#0b1018] border border-[#3a4252] text-[#e2e8f0] text-[9.5px]"
                              >
                                + Alignment
                              </button>
                              <button
                                type="button"
                                onClick={() => onRunCommand?.('CIVILPROFILE')}
                                className="py-0.5 rounded bg-[#0284c7] hover:bg-[#38bdf8] hover:text-[#0b1018] text-white text-[9.5px]"
                              >
                                Profile
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Corridors */}
                        {node.id === 'corridors' && isOpen && (
                          <div className="ml-4 my-1 mr-1.5 p-1.5 rounded bg-[#141820] border border-[#2f3745] text-[10px] space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[#cbd5e1]">3D Corridor Mesh</span>
                              <button
                                type="button"
                                onClick={() => patchCivil({ showCorridor3d: !civilCfg.showCorridor3d })}
                                className={`px-1.5 py-0.5 rounded text-[9.5px] font-semibold ${
                                  civilCfg.showCorridor3d ? 'bg-emerald-600 text-white' : 'bg-[#2a3140] text-[#94a3b8]'
                                }`}
                              >
                                {civilCfg.showCorridor3d ? 'On' : 'Off'}
                              </button>
                            </div>
                            <div className="grid grid-cols-2 gap-x-1 text-[9.5px] font-mono-cad text-[#cbd5e1] bg-[#0f131a] border border-[#262d3b] rounded-xs px-1.5 py-1 tabular-nums">
                              <span>W: {civilCfg.corridorWidth.toFixed(1)}m</span>
                              <span>D: {civilCfg.roadbedDepth.toFixed(1)}m</span>
                              <span>Cut: {civilCfg.cutSlopeRatio}:1</span>
                              <span>Fill: {civilCfg.fillSlopeRatio}:1</span>
                            </div>
                            <div className="grid grid-cols-2 gap-1">
                              <button
                                type="button"
                                onClick={() => setActiveTab('settings')}
                                className="py-0.5 rounded bg-[#252c38] hover:bg-[#3a4252] border border-[#3a4252] text-[#e2e8f0] text-[9.5px]"
                              >
                                Assembly
                              </button>
                              <button
                                type="button"
                                onClick={() => onRequestView3dPreset?.('sw_iso')}
                                className="py-0.5 rounded bg-[#0284c7] hover:bg-[#38bdf8] hover:text-[#0b1018] text-white text-[9.5px]"
                              >
                                3D View
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Pipe Networks */}
                        {node.id === 'pipe_networks' && isOpen && (
                          <div className="ml-4 my-1 mr-1.5 p-1.5 rounded bg-[#141820] border border-[#2f3745] text-[10px] space-y-1">
                            {pipeSolids.length === 0 ? (
                              <div className="text-[9.5px] text-[#94a3b8]">No pipes added yet.</div>
                            ) : (
                              pipeSolids.map((s) => (
                                <div
                                  key={s.id}
                                  onClick={() => {
                                    onSelectSolidIds?.(new Set([s.id]));
                                    onOpenPanelTab?.('properties');
                                  }}
                                  className="flex items-center justify-between gap-1 px-1.5 py-0.5 rounded bg-[#0f131a] border border-[#262d3b] hover:border-[#38bdf8] cursor-pointer text-[9.5px]"
                                >
                                  <span className="truncate">{s.name}</span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDeleteSolid(s.id);
                                    }}
                                    className="text-[#94a3b8] hover:text-rose-300"
                                  >
                                    <Trash2 size={9} />
                                  </button>
                                </div>
                              ))
                            )}
                            <button
                              type="button"
                              onClick={() => onUpdateDocument((prev) => createQuickPipeRunSolid(prev), true)}
                              className="w-full py-0.5 rounded bg-[#0284c7] hover:bg-[#38bdf8] hover:text-[#0b1018] text-white text-[9.5px]"
                            >
                              + Add Pipe Run
                            </button>
                          </div>
                        )}

                        {/* Bridges / 3D Solids */}
                        {node.id === 'bridges' && isOpen && (
                          <div className="ml-4 my-1 mr-1.5 p-1.5 rounded bg-[#141820] border border-[#2f3745] text-[10px] space-y-1">
                            {solids.length === 0 ? (
                              <div className="text-[9.5px] text-[#94a3b8]">No 3D bridge/solid elements.</div>
                            ) : (
                              solids.slice(0, 12).map((s) => (
                                <div
                                  key={s.id}
                                  onClick={() => {
                                    onSelectSolidIds?.(new Set([s.id]));
                                    onOpenPanelTab?.('properties');
                                  }}
                                  className="flex items-center justify-between gap-1 px-1.5 py-0.5 rounded bg-[#0f131a] border border-[#262d3b] hover:border-[#38bdf8] cursor-pointer text-[9.5px] text-[#e2e8f0]"
                                >
                                  <span className={`truncate flex-1 ${s.visible === false ? 'opacity-45 line-through' : ''}`}>
                                    {s.name}
                                  </span>
                                  <button
                                    type="button"
                                    title={s.visible === false ? 'Show solid' : 'Hide solid'}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleToggleSolidVisible(s.id);
                                    }}
                                    className="text-[#94a3b8] hover:text-[#38bdf8]"
                                  >
                                    {s.visible === false ? <EyeOff size={10} /> : <Eye size={10} />}
                                  </button>
                                  <button
                                    type="button"
                                    title={`Delete ${s.name}`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDeleteSolid(s.id);
                                    }}
                                    className="text-[#94a3b8] hover:text-rose-300"
                                  >
                                    <Trash2 size={9} />
                                  </button>
                                </div>
                              ))
                            )}
                            <button
                              type="button"
                              onClick={() => onRunCommand?.('BOX')}
                              className="w-full py-0.5 rounded bg-[#252c38] hover:bg-[#38bdf8] hover:text-[#0b1018] border border-[#3a4252] text-[#e2e8f0] text-[9.5px]"
                            >
                              + Add Pier Box Solid
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Data Shortcuts tree */}
              {showDataShortcuts && (
                <div className="mt-1">
                  <div
                    onClick={() => toggleNode('data_shortcuts')}
                    className="flex items-center gap-1 px-1.5 hover:bg-[#263244] cursor-pointer font-semibold text-white"
                  >
                    {renderExpandGlyph(expanded.data_shortcuts)}
                    <Database size={12} className="text-[#94a3b8] shrink-0" />
                    <span className="truncate">Data Shortcuts []</span>
                  </div>
                  {expanded.data_shortcuts && (
                    <div className="pl-3.5 border-l border-dotted border-[#475569]/70 ml-2.5">
                      {shortcutNodes.map((n) => (
                        <div
                          key={n.id}
                          onClick={n.onClick}
                          className="flex items-center gap-1 px-1 py-[0.5px] hover:bg-[#263244] cursor-pointer text-[#cbd5e1] hover:text-white"
                        >
                          <span className="w-[10px] shrink-0" />
                          {n.icon}
                          <span className="truncate flex-1">{n.label}</span>
                          {n.badge !== undefined && (
                            <span className="text-[9.5px] font-mono-cad text-[#94a3b8] pr-1 tabular-nums">
                              {n.badge}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="p-2 bg-[#1c212b] text-[#e2e8f0] h-full space-y-2 text-[11px]">
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1.5 text-[#38bdf8] font-semibold">
                  <Settings size={13} />
                  <span>Corridor &amp; Surface</span>
                </div>
                <button
                  type="button"
                  onClick={() => patchCivil({ ...DEFAULT_CIVIL3D_WORLD_SETTINGS }, true)}
                  title="Reset Civil 3D defaults"
                  className="p-1 rounded bg-[#252c38] hover:bg-[#3a4252] border border-[#3a4252] text-[#cbd5e1]"
                >
                  <RotateCcw size={10} />
                </button>
              </div>
              <label className="flex items-center justify-between gap-2">
                <span className="text-[#94a3b8]">Vertical Exag.</span>
                <input
                  type="number"
                  value={civilCfg.verticalExaggeration}
                  min={0.5}
                  max={12}
                  step={0.5}
                  onChange={(e) =>
                    patchCivil({ verticalExaggeration: Math.max(0.5, Math.min(12, Number(e.target.value) || 2)) }, false)
                  }
                  className="w-20 px-1.5 py-0.5 rounded bg-[#12161d] border border-[#3a4252] text-right font-mono-cad"
                />
              </label>
              <label className="flex items-center justify-between gap-2">
                <span className="text-[#94a3b8]">Contour Interval</span>
                <input
                  type="number"
                  value={civilCfg.contourInterval}
                  min={0.25}
                  step={0.25}
                  onChange={(e) =>
                    patchCivil({ contourInterval: Math.max(0.25, Number(e.target.value) || 2) }, false)
                  }
                  className="w-20 px-1.5 py-0.5 rounded bg-[#12161d] border border-[#3a4252] text-right font-mono-cad"
                />
              </label>
              <label className="flex items-center justify-between gap-2">
                <span className="text-[#94a3b8]">Corridor Width</span>
                <input
                  type="number"
                  value={civilCfg.corridorWidth}
                  min={2}
                  step={0.5}
                  onChange={(e) => patchCivil({ corridorWidth: Math.max(2, Number(e.target.value) || 2) }, true)}
                  className="w-20 px-1.5 py-0.5 rounded bg-[#12161d] border border-[#3a4252] text-right font-mono-cad"
                />
              </label>
              <label className="flex items-center justify-between gap-2">
                <span className="text-[#94a3b8]">Roadbed Depth</span>
                <input
                  type="number"
                  value={civilCfg.roadbedDepth}
                  min={0.3}
                  step={0.1}
                  onChange={(e) => patchCivil({ roadbedDepth: Math.max(0.3, Number(e.target.value) || 0.3) }, true)}
                  className="w-20 px-1.5 py-0.5 rounded bg-[#12161d] border border-[#3a4252] text-right font-mono-cad"
                />
              </label>
              <label className="flex items-center justify-between gap-2">
                <span className="text-[#94a3b8]">Cut Slope (H:1)</span>
                <input
                  type="number"
                  value={civilCfg.cutSlopeRatio}
                  min={0.25}
                  step={0.25}
                  onChange={(e) => patchCivil({ cutSlopeRatio: Math.max(0.25, Number(e.target.value) || 0.25) }, true)}
                  className="w-20 px-1.5 py-0.5 rounded bg-[#12161d] border border-[#3a4252] text-right font-mono-cad"
                />
              </label>
              <label className="flex items-center justify-between gap-2">
                <span className="text-[#94a3b8]">Fill Slope (H:1)</span>
                <input
                  type="number"
                  value={civilCfg.fillSlopeRatio}
                  min={0.25}
                  step={0.25}
                  onChange={(e) => patchCivil({ fillSlopeRatio: Math.max(0.25, Number(e.target.value) || 0.25) }, true)}
                  className="w-20 px-1.5 py-0.5 rounded bg-[#12161d] border border-[#3a4252] text-right font-mono-cad"
                />
              </label>
              <label className="flex items-center justify-between gap-2">
                <span className="text-[#94a3b8]">Datum Elevation</span>
                <input
                  type="number"
                  value={civilCfg.designDatumElev}
                  step={0.5}
                  onChange={(e) => patchCivil({ designDatumElev: Number(e.target.value) || 0 }, true)}
                  className="w-20 px-1.5 py-0.5 rounded bg-[#12161d] border border-[#3a4252] text-right font-mono-cad"
                />
              </label>
              <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-[#2e3543]">
                <button
                  type="button"
                  onClick={() => onRunCommand?.('GEOGRAPHICLOCATION')}
                  className="py-1 rounded bg-[#252c38] hover:bg-[#38bdf8] hover:text-[#0b1018] border border-[#3a4252] text-[10.5px]"
                >
                  Geolocation
                </button>
                <button
                  type="button"
                  onClick={() => onOpenUnits?.()}
                  className="py-1 rounded bg-[#252c38] hover:bg-[#38bdf8] hover:text-[#0b1018] border border-[#3a4252] text-[10.5px]"
                >
                  Units
                </button>
              </div>
            </div>
          )}

          {activeTab === 'survey' && (
            <div className="p-2 bg-[#1c212b] text-[#e2e8f0] h-full space-y-2 text-[11px]">
              <div className="flex items-center gap-1.5 text-emerald-400 font-semibold">
                <Ruler size={13} />
                <span>Survey Database &amp; Points</span>
              </div>
              <div className="p-2 rounded bg-[#12161d] border border-[#2f3645] space-y-1 text-[10.5px]">
                <div className="flex justify-between">
                  <span className="text-[#94a3b8]">COGO Points</span>
                  <span className="font-mono-cad tabular-nums">{cogoPoints.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#94a3b8]">TIN Triangles</span>
                  <span className="font-mono-cad tabular-nums">{terrainStats?.triangleCount || 0}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#94a3b8]">3D Stakes</span>
                  <button
                    type="button"
                    onClick={() => patchCivil({ showCogoStakes3d: !civilCfg.showCogoStakes3d })}
                    className="font-mono-cad text-[#38bdf8] hover:underline"
                  >
                    {civilCfg.showCogoStakes3d ? 'Visible' : 'Hidden'}
                  </button>
                </div>
              </div>
              {pointGroups.length > 0 && (
                <div className="p-2 rounded bg-[#12161d] border border-[#2f3645] space-y-1 text-[10px]">
                  <div className="text-[#94a3b8] font-semibold">Point Groups</div>
                  {pointGroups.map((g) => (
                    <div key={g.code} className="flex justify-between font-mono-cad tabular-nums">
                      <span className="text-sky-300">{g.code}</span>
                      <span>
                        {g.count} pts ({g.minElev.toFixed(1)}–{g.maxElev.toFixed(1)})
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={() => onRunCommand?.('COGOIMPORT')}
                className="w-full py-1.5 rounded bg-[#0284c7] hover:bg-[#38bdf8] hover:text-[#0b1018] text-white font-medium text-[11px]"
              >
                Import Survey CSV Points
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={cogoPoints.length === 0}
                className="w-full py-1.5 rounded bg-[#252c38] hover:bg-[#3a4252] border border-[#3c4556] text-[11px] disabled:opacity-40"
              >
                Export COGO Points CSV
              </button>
              <button
                type="button"
                onClick={() => onRunCommand?.('TIN_SURFACE')}
                className="w-full py-1.5 rounded bg-[#252c38] hover:bg-[#3a4252] border border-[#3c4556] text-[11px]"
              >
                Toggle TIN Surface Mesh
              </button>
              {cogoPoints.length > 0 && (
                confirmClearPoints ? (
                  <div className="flex items-center gap-1 pt-1">
                    <button
                      type="button"
                      onClick={handleClearPoints}
                      className="flex-1 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-[10.5px] font-medium"
                    >
                      Confirm Clear
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearPoints(false)}
                      className="flex-1 py-1 rounded bg-[#252c38] border border-[#3c4556] text-[10.5px]"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearPoints(true)}
                    className="w-full py-1 rounded bg-[#252c38] hover:bg-rose-500/25 border border-[#3c4556] text-rose-300 text-[10.5px]"
                  >
                    Clear All Survey Points
                  </button>
                )
              )}
            </div>
          )}

          {activeTab === 'toolbox' && (
            <div className="p-2 bg-[#1c212b] text-[#e2e8f0] h-full space-y-1.5 text-[11px]">
              <div className="flex items-center gap-1.5 text-amber-300 font-semibold pb-1">
                <Wrench size={13} />
                <span>Civil 3D Toolbox</span>
              </div>
              <div className="grid grid-cols-2 gap-1 pb-1">
                <button
                  type="button"
                  onClick={() => onRequestView3dPreset?.('top')}
                  className="py-1 rounded bg-[#252c38] hover:bg-[#3a4252] border border-[#3c4556] text-[10px]"
                >
                  Top 2D View
                </button>
                <button
                  type="button"
                  onClick={() => onRequestView3dPreset?.('sw_iso')}
                  className="py-1 rounded bg-[#0284c7] hover:bg-[#38bdf8] hover:text-[#0b1018] text-white text-[10px] font-medium"
                >
                  3D Orbit View
                </button>
              </div>
              {[
                { label: 'Load Sample 3D Terrain & Corridor', cmd: 'SAMPLE_WORLD3D' as CadCommandId },
                { label: 'Create Horizontal Alignment', cmd: 'CIVILALIGNMENT' as CadCommandId },
                { label: 'Generate Profile & Earthwork', cmd: 'CIVILPROFILE' as CadCommandId },
                { label: 'Toggle 3D Corridor Mesh', cmd: 'CORRIDOR_3D' as CadCommandId },
                { label: 'Insert 3D Pier Box Solid', cmd: 'BOX' as CadCommandId },
                { label: 'Section Plane Analysis', cmd: 'SECTIONPLANE' as CadCommandId },
                { label: 'Measure Distance / Slope', cmd: 'DIST' as CadCommandId },
                { label: 'Export 3D Mesh (.OBJ)', cmd: 'OBJOUT' as CadCommandId },
                { label: 'Export 3D Print (.STL)', cmd: 'STLOUT' as CadCommandId },
              ].map((item) => (
                <button
                  key={item.cmd}
                  type="button"
                  onClick={() => onRunCommand?.(item.cmd)}
                  className="w-full flex items-center justify-between px-2 py-1.5 rounded bg-[#141820] hover:bg-[#252d3c] border border-[#2f3645] text-left text-[10.5px]"
                >
                  <span className="truncate">{item.label}</span>
                  <ChevronRight size={11} className="text-[#94a3b8] shrink-0" />
                </button>
              ))}
              <button
                type="button"
                onClick={() => setShowReportPreview((v) => !v)}
                className="w-full flex items-center justify-between px-2 py-1.5 rounded bg-[#0f2537] hover:bg-[#173954] border border-[#0284c7]/60 text-left text-[10.5px] text-sky-200"
              >
                <span>{showReportPreview ? 'Hide' : 'Generate'} Earthwork Report</span>
                <FileText size={11} className="text-[#38bdf8] shrink-0" />
              </button>
              {showReportPreview && (
                <div className="p-1.5 rounded bg-[#0f131a] border border-[#334155] space-y-1.5">
                  <pre className="text-[9px] font-mono-cad text-[#cbd5e1] whitespace-pre-wrap max-h-40 overflow-y-auto cad-scroll leading-[13px]">
                    {engineeringReport}
                  </pre>
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      onClick={handleCopyReport}
                      className="py-0.5 rounded bg-[#252c38] hover:bg-[#3a4252] border border-[#3a4252] text-[9.5px] flex items-center justify-center gap-1"
                    >
                      {copiedReport ? <Check size={10} className="text-emerald-400" /> : <Copy size={10} />}
                      {copiedReport ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadReport}
                      className="py-0.5 rounded bg-[#0284c7] hover:bg-[#38bdf8] hover:text-[#0b1018] text-white text-[9.5px] flex items-center justify-center gap-1"
                    >
                      <Download size={10} /> Save .TXT
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right-edge vertical rotated tabs inside Toolspace (Prospector / Settings / Survey / Toolbox) */}
      <div className="w-[22px] shrink-0 bg-[#23272f] border-l border-[#3e4554] flex flex-col items-stretch py-1 gap-1">
        {verticalTabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              title={tab.label}
              className={`flex-1 flex items-center justify-center py-2 text-[10px] font-medium transition-colors border-l-2 ${
                isActive
                  ? 'bg-[#363d4b] border-[#38bdf8] text-white'
                  : 'border-transparent text-[#b4becc] hover:bg-[#2c313b] hover:text-white'
              }`}
              style={{ writingMode: 'vertical-rl' }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export interface Civil3DRightEdgeStripProps {
  onOpenPanelTab: (tab: RightPanelTab) => void;
  onOpenQuickCalc?: () => void;
}

export const Civil3DRightEdgeStrip: React.FC<Civil3DRightEdgeStripProps> = ({
  onOpenPanelTab,
  onOpenQuickCalc,
}) => (
  <div className="w-[22px] shrink-0 bg-[#23272f] border-l border-[#3e4554] flex flex-col items-center py-3 gap-5 select-none">
    <button
      type="button"
      onClick={() => (onOpenQuickCalc ? onOpenQuickCalc() : onOpenPanelTab('properties'))}
      title="QuickCalc"
      className="flex items-center gap-1 text-[10px] text-[#c2cbd8] hover:text-white transition-colors whitespace-nowrap"
      style={{ writingMode: 'vertical-rl' }}
    >
      <Calculator size={11} className="shrink-0" />
      <span>QuickCalc</span>
    </button>
    <button
      type="button"
      onClick={() => onOpenPanelTab('xrefs')}
      title="External References"
      className="flex items-center gap-1 text-[10px] text-[#c2cbd8] hover:text-white transition-colors whitespace-nowrap"
      style={{ writingMode: 'vertical-rl' }}
    >
      <FolderOpen size={11} className="shrink-0" />
      <span>External References</span>
    </button>
    <button
      type="button"
      onClick={() => onOpenPanelTab('layers')}
      title="Layer Properties"
      className="flex items-center gap-1 text-[10px] text-[#94a3b8] hover:text-white transition-colors whitespace-nowrap mt-auto"
      style={{ writingMode: 'vertical-rl' }}
    >
      <ChevronDown size={11} className="shrink-0" />
      <span>Layers</span>
    </button>
  </div>
);
