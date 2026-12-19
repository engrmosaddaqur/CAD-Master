import React, { useMemo, useState } from 'react';
import {
  Anchor,
  Box,
  Calculator,
  ChevronDown,
  ChevronRight,
  Compass,
  Database,
  FileText,
  FolderOpen,
  GitBranch,
  HelpCircle,
  Layers,
  MapPin,
  MinusSquare,
  Mountain,
  Network,
  PlusSquare,
  RefreshCw,
  Route,
  Ruler,
  Settings,
  Sliders,
  Waves,
  Wrench,
  X,
} from 'lucide-react';
import {
  computeCivilTerrainStats,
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
  onDoubleClick?: () => void;
}

const LEFT_EDGE_TABS: Array<{ id: string; label: string; tab?: RightPanelTab; cmd?: CadCommandId }> = [
  { id: 'tool_palettes', label: 'Tool Palettes', tab: 'blocks' },
  { id: 'subassemblies', label: 'Civil Metric Subassemblies', cmd: 'CORRIDOR_3D' },
  { id: 'layer_mgr', label: 'Layer Properties Manager', tab: 'layers' },
  { id: 'properties', label: 'Properties', tab: 'properties' },
];

export const Civil3DToolspace: React.FC<Civil3DToolspaceProps> = ({
  doc,
  onUpdateDocument,
  onRunCommand,
  onRequestView3dPreset,
  onOpenPanelTab,
  onSelectSolidIds,
  onOpenUnits,
  showLeftStrip = false,
  onClose,
  compact = false,
}) => {
  const [activeTab, setActiveTab] = useState<Civil3DToolspaceTab>('prospector');
  const [viewMode, setViewMode] = useState<'active' | 'master'>('active');
  const [showDataShortcuts, setShowDataShortcuts] = useState(true);
  const [selectedAlignmentIdx, setSelectedAlignmentIdx] = useState(0);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    drawing_root: true,
    data_shortcuts: true,
    surfaces: false,
    alignments: false,
    points: false,
    corridors: false,
  });

  const civilCfg = resolveCivil3DSettings(doc);
  const cogoPoints = doc.cogoPoints || [];
  const alignments = doc.civilAlignments || [];
  const solids = doc.solids3d || [];
  const terrainStats = useMemo(() => computeCivilTerrainStats(cogoPoints), [cogoPoints]);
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

  const drawingNodes: TreeNodeSpec[] = [
    {
      id: 'points',
      label: 'Points',
      icon: <MapPin size={12} className="text-sky-400 shrink-0" />,
      badge: cogoPoints.length > 0 ? cogoPoints.length : undefined,
      expandable: true,
      onDoubleClick: () => onRunCommand?.('COGOIMPORT'),
    },
    {
      id: 'point_groups',
      label: 'Point Groups',
      icon: <Layers size={12} className="text-sky-300 shrink-0" />,
      badge: cogoPoints.length > 0 ? 1 : undefined,
      expandable: cogoPoints.length > 0,
    },
    {
      id: 'surfaces',
      label: 'Surfaces',
      icon: <Mountain size={12} className="text-emerald-400 shrink-0" />,
      badge: terrainStats ? 1 : undefined,
      expandable: true,
      onDoubleClick: () => onRunCommand?.('TIN_SURFACE'),
    },
    {
      id: 'alignments',
      label: 'Alignments',
      icon: <Route size={12} className="text-amber-400 shrink-0" />,
      badge: alignments.length > 0 ? alignments.length : undefined,
      expandable: true,
      onDoubleClick: () => onRunCommand?.('CIVILALIGNMENT'),
    },
    {
      id: 'feature_lines',
      label: 'Feature Lines',
      icon: <GitBranch size={12} className="text-slate-300 shrink-0" />,
    },
    {
      id: 'sites',
      label: 'Sites',
      icon: <Compass size={12} className="text-teal-400 shrink-0" />,
    },
    {
      id: 'catchments',
      label: 'Catchments',
      icon: <Waves size={12} className="text-cyan-400 shrink-0" />,
    },
    {
      id: 'channels',
      label: 'Channels',
      icon: <Waves size={12} className="text-sky-500 shrink-0" />,
    },
    {
      id: 'stormwater',
      label: 'Stormwater Controls',
      icon: <Waves size={12} className="text-blue-400 shrink-0" />,
    },
    {
      id: 'pipe_networks',
      label: 'Pipe Networks',
      icon: <Network size={12} className="text-slate-300 shrink-0" />,
    },
    {
      id: 'pressure_networks',
      label: 'Pressure Networks',
      icon: <Network size={12} className="text-indigo-300 shrink-0" />,
    },
    {
      id: 'bridges',
      label: 'Bridges',
      icon: <Box size={12} className="text-amber-200 shrink-0" />,
      badge: solids.length > 0 ? solids.length : undefined,
      expandable: solids.length > 0,
    },
    {
      id: 'turnouts',
      label: 'Turnouts and Cross...',
      icon: <GitBranch size={12} className="text-rose-300 shrink-0" />,
    },
    {
      id: 'corridors',
      label: 'Corridors',
      icon: <Route size={12} className="text-emerald-300 shrink-0" />,
      badge: alignments.length > 0 ? alignments.length : undefined,
      expandable: true,
      onDoubleClick: () => onRunCommand?.('CORRIDOR_3D'),
    },
    {
      id: 'assemblies',
      label: 'Assemblies',
      icon: <Sliders size={12} className="text-violet-300 shrink-0" />,
    },
    {
      id: 'subassemblies',
      label: 'Subassemblies',
      icon: <Sliders size={12} className="text-slate-400 shrink-0" />,
    },
    {
      id: 'intersections',
      label: 'Intersections',
      icon: <Anchor size={12} className="text-amber-300 shrink-0" />,
    },
    {
      id: 'survey_node',
      label: 'Survey',
      icon: <Ruler size={12} className="text-lime-300 shrink-0" />,
    },
    {
      id: 'view_frame_groups',
      label: 'View Frame Groups',
      icon: <FileText size={12} className="text-slate-300 shrink-0" />,
    },
  ];

  const shortcutNodes: TreeNodeSpec[] = [
    { id: 'ds_surfaces', label: 'Surfaces', icon: <Mountain size={12} className="text-emerald-400/80 shrink-0" /> },
    { id: 'ds_alignments', label: 'Alignments', icon: <Route size={12} className="text-amber-400/80 shrink-0" /> },
    { id: 'ds_ponds', label: 'Ponds', icon: <Waves size={12} className="text-cyan-400/80 shrink-0" /> },
    { id: 'ds_pipes', label: 'Pipe Networks', icon: <Network size={12} className="text-slate-400 shrink-0" /> },
    { id: 'ds_pressure', label: 'Pressure Networks', icon: <Network size={12} className="text-indigo-300/80 shrink-0" /> },
    { id: 'ds_corridors', label: 'Corridors', icon: <Route size={12} className="text-emerald-300/80 shrink-0" /> },
    { id: 'ds_vfg', label: 'View Frame Groups', icon: <FileText size={12} className="text-slate-400 shrink-0" /> },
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

  return (
    <div
      className="flex h-full min-h-0 bg-[#2d323b] text-[#e2e8f0] select-none border-r border-[#454d5c]"
      style={{ fontSize: '11px' }}
    >
      {/* Far-left vertical docked auto-hide strip matching Autodesk Civil 3D 2027 */}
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
              title="Refresh 3D World View"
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
          <div className="px-1.5 py-1 bg-[#2b303a] border-b border-[#3e4654] shrink-0">
            <select
              value={viewMode}
              onChange={(e) => setViewMode(e.target.value as 'active' | 'master')}
              aria-label="Toolspace View Mode"
              className="w-full h-[21px] px-1.5 bg-[#363c48] border border-[#525b6d] rounded-xs text-[11px] text-[#f1f5f9] focus:outline-none focus:border-[#38bdf8]"
            >
              <option value="active">Active Drawing View</option>
              <option value="master">Master View</option>
            </select>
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
                    const isOpen = Boolean(expanded[node.id]);
                    return (
                      <div key={node.id}>
                        <div
                          onClick={() => node.expandable && toggleNode(node.id)}
                          onDoubleClick={node.onDoubleClick}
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

                        {/* Expanded interactive child panels */}
                        {node.id === 'surfaces' && isOpen && (
                          <div className="ml-4 my-1 mr-1.5 p-1.5 rounded bg-[#141820] border border-[#2f3745] text-[10.5px] space-y-1">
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
                              <span className="text-[9.5px] text-[#94a3b8] shrink-0">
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
                            {terrainStats ? (
                              <div className="grid grid-cols-2 gap-x-1 text-[9.5px] text-[#cbd5e1] tabular-nums">
                                <span>Tri: {terrainStats.triangleCount}</span>
                                <span>Pts: {terrainStats.pointCount}</span>
                                <span>Min: {terrainStats.minElev.toFixed(1)}</span>
                                <span>Max: {terrainStats.maxElev.toFixed(1)}</span>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onRunCommand?.('SAMPLE_WORLD3D')}
                                className="w-full py-0.5 rounded bg-[#0284c7] hover:bg-[#38bdf8] hover:text-[#0b1018] text-white text-[10px] font-medium"
                              >
                                Load Sample Terrain
                              </button>
                            )}
                          </div>
                        )}

                        {node.id === 'points' && isOpen && (
                          <div className="ml-4 my-1 mr-1.5 p-1.5 rounded bg-[#141820] border border-[#2f3745] text-[10px] space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="text-[#cbd5e1]">{cogoPoints.length} COGO point(s)</span>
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
                            <button
                              type="button"
                              onClick={() => onRunCommand?.('COGOIMPORT')}
                              className="w-full py-0.5 rounded bg-[#252c38] hover:bg-[#38bdf8] hover:text-[#0b1018] border border-[#3a4252] text-[#e2e8f0] text-[10px]"
                            >
                              Import COGO CSV...
                            </button>
                          </div>
                        )}

                        {node.id === 'alignments' && isOpen && (
                          <div className="ml-4 my-1 mr-1.5 p-1.5 rounded bg-[#141820] border border-[#2f3745] text-[10px] space-y-1">
                            {alignments.map((al, idx) => (
                              <div
                                key={al.id}
                                onClick={() => {
                                  setSelectedAlignmentIdx(idx);
                                  onRequestView3dPreset?.('sw_iso');
                                }}
                                className={`flex items-center justify-between px-1.5 py-0.5 rounded cursor-pointer border ${
                                  idx === selectedAlignmentIdx
                                    ? 'bg-[#38bdf8]/20 border-[#38bdf8]/60 text-white font-semibold'
                                    : 'bg-[#0f131a] border-[#262d3b] text-[#cbd5e1] hover:border-[#475569]'
                                }`}
                              >
                                <span className="truncate">{al.name}</span>
                                <span className="tabular-nums text-[9px] text-[#94a3b8]">{al.pis.length} PIs</span>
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

                        {node.id === 'corridors' && isOpen && (
                          <div className="ml-4 my-1 mr-1.5 p-1.5 rounded bg-[#141820] border border-[#2f3745] text-[10px] flex items-center justify-between">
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
                        )}

                        {node.id === 'bridges' && isOpen && solids.length > 0 && (
                          <div className="ml-4 my-0.5 mr-1.5 space-y-0.5">
                            {solids.slice(0, 8).map((s) => (
                              <div
                                key={s.id}
                                onClick={() => {
                                  onSelectSolidIds?.(new Set([s.id]));
                                  onOpenPanelTab?.('properties');
                                }}
                                className="flex items-center justify-between px-1.5 py-0.5 rounded bg-[#141820] border border-[#2f3745] hover:border-[#38bdf8] cursor-pointer text-[10px] text-[#e2e8f0]"
                              >
                                <span className="truncate">{s.name}</span>
                                <span className="text-[9px] text-[#94a3b8]">Props</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Data Shortcuts tree matching screenshot */}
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
                          className="flex items-center gap-1 px-1 py-[0.5px] hover:bg-[#263244] cursor-pointer text-[#cbd5e1] hover:text-white"
                        >
                          <span className="w-[10px] shrink-0" />
                          {n.icon}
                          <span className="truncate">{n.label}</span>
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
              <div className="flex items-center gap-1.5 text-[#38bdf8] font-semibold">
                <Settings size={13} />
                <span>Corridor &amp; Surface Settings</span>
              </div>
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
                  step={1}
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
                  <span className="font-mono-cad">{civilCfg.showCogoStakes3d ? 'Visible' : 'Hidden'}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onRunCommand?.('COGOIMPORT')}
                className="w-full py-1.5 rounded bg-[#0284c7] hover:bg-[#38bdf8] hover:text-[#0b1018] text-white font-medium text-[11px]"
              >
                Import Survey CSV Points
              </button>
              <button
                type="button"
                onClick={() => onRunCommand?.('TIN_SURFACE')}
                className="w-full py-1.5 rounded bg-[#252c38] hover:bg-[#3a4252] border border-[#3c4556] text-[11px]"
              >
                Toggle TIN Surface Mesh
              </button>
            </div>
          )}

          {activeTab === 'toolbox' && (
            <div className="p-2 bg-[#1c212b] text-[#e2e8f0] h-full space-y-1.5 text-[11px]">
              <div className="flex items-center gap-1.5 text-amber-300 font-semibold pb-1">
                <Wrench size={13} />
                <span>Civil 3D Toolbox</span>
              </div>
              {[
                { label: 'Load Sample 3D Terrain & Corridor', cmd: 'SAMPLE_WORLD3D' as CadCommandId },
                { label: 'Create Horizontal Alignment', cmd: 'CIVILALIGNMENT' as CadCommandId },
                { label: 'Generate Profile & Earthwork', cmd: 'CIVILPROFILE' as CadCommandId },
                { label: 'Toggle 3D Corridor Mesh', cmd: 'CORRIDOR_3D' as CadCommandId },
                { label: 'Insert 3D Pier Box Solid', cmd: 'BOX' as CadCommandId },
                { label: 'Section Plane Analysis', cmd: 'SECTIONPLANE' as CadCommandId },
                { label: 'Measure Distance / Slope', cmd: 'DIST' as CadCommandId },
              ].map((item) => (
                <button
                  key={item.cmd}
                  type="button"
                  onClick={() => onRunCommand?.(item.cmd)}
                  className="w-full flex items-center justify-between px-2 py-1.5 rounded bg-[#141820] hover:bg-[#252d3c] border border-[#2f3645] text-left text-[10.5px]"
                >
                  <span className="truncate">{item.label}</span>
                  <ChevronRight size={11} className="text-[#64748b] shrink-0" />
                </button>
              ))}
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
