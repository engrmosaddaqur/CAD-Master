import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Compass,
  Download,
  FileCode2,
  GitBranch,
  Layers,
  MapPin,
  Plus,
  RefreshCw,
  Ruler,
  Trash2,
  Upload,
} from 'lucide-react';
import { UniversalWindow } from './UniversalWindow';
import {
  appendCivilEvent,
  buildDelaunayTin,
  computeAssemblyTotalWidth,
  computeCatchmentRunoffLps,
  computeCurveDataTable,
  computeElevationBands,
  computeFeatureLineStats,
  computeParcelMetrics,
  computePondStorageCurve,
  computeSlopeAnalysisSummary,
  computeStationOffsetAtPoint,
  computeSurfaceComparisonVolume,
  computeWatershedFlowPaths,
  createDefaultDesignProfile,
  createDefaultPipeNetwork,
  createSampleCatchment,
  createSampleFeatureLine,
  createSampleIntersection,
  createSampleLineGroupEntry,
  createSampleParcel,
  createSamplePond,
  DEFAULT_HIGHWAY_ASSEMBLY,
  DEFAULT_RAILWAY_ASSEMBLY,
  evaluateVerticalProfileAtStation,
  exportCivilGeoJson,
  exportLandXml,
  generateSampleLineCrossSections,
  generateViewFramesForAlignment,
  getEffectiveAssemblies,
  importCivilGeoJson,
  importLandXml,
  sampleExistingGroundProfile,
  syncPipeNetworkToSolids,
  validatePipeNetworkHydraulics,
} from '../engine/civil3dEngineering';
import {
  computeCantOrSuperelevation,
  validateCorridorProjectModel,
  type CorridorProjectModel,
} from '../engine/cad-master-geometry';
import {
  applyExchangeBundleToDoc,
  drawingDocToExchangeBundle,
  exportBundleToAsciiDxf,
  exportBundleToLandXml,
  parseAsciiDxfToBundle,
  parseLandXmlToBundle,
  type ExchangeBaseOrigin,
  type ExchangeWarning,
} from '../engine/exchangeIr';
import { resolveCivil3DSettings, sampleTerrainElevationAt } from '../engine/civil3dWorld';
import { createId } from '../engine/math';
import type {
  CivilAssembly,
  CivilAssemblyComponent,
  CivilSurfaceStyleId,
  DrawingDocument,
} from '../engine/types';

export type Civil3DStudioTab =
  | 'objects'
  | 'surfaces'
  | 'pipes'
  | 'profiles'
  | 'assemblies'
  | 'data'
  | 'panorama';

interface Civil3DStudioModalProps {
  doc: DrawingDocument;
  initialTab: Civil3DStudioTab;
  onUpdateDocument: (updater: (prev: DrawingDocument) => DrawingDocument, pushHistory?: boolean) => void;
  onClose: () => void;
  onLoadSampleSite?: () => void;
  onSwitch3dOrbit?: () => void;
  onOpenSplitViewport?: () => void;
  onStatusMessage?: (msg: string) => void;
}

const STUDIO_TABS: Array<{ id: Civil3DStudioTab; label: string; icon: React.ReactNode }> = [
  { id: 'objects', label: 'Civil Objects', icon: <MapPin className="w-3.5 h-3.5" /> },
  { id: 'surfaces', label: 'TIN & Analysis', icon: <Layers className="w-3.5 h-3.5" /> },
  { id: 'pipes', label: 'Pipe Networks', icon: <GitBranch className="w-3.5 h-3.5" /> },
  { id: 'profiles', label: 'Profile & Sections', icon: <Activity className="w-3.5 h-3.5" /> },
  { id: 'assemblies', label: 'Assemblies', icon: <Ruler className="w-3.5 h-3.5" /> },
  { id: 'data', label: 'Inquiry & Data', icon: <FileCode2 className="w-3.5 h-3.5" /> },
  { id: 'panorama', label: 'Panorama', icon: <AlertTriangle className="w-3.5 h-3.5" /> },
];

const CRS_PRESETS = [
  'EPSG:4326 (WGS 84 Geographic)',
  'EPSG:32645 (UTM Zone 45N - Dhaka/West Bengal)',
  'EPSG:32646 (UTM Zone 46N - Chattogram/Sylhet)',
  'EPSG:3106 (BTM - Bangladesh Transverse Mercator)',
  'EPSG:3857 (Web Mercator)',
  'EPSG:32643 (UTM Zone 43N)',
];

function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const Civil3DStudioModal: React.FC<Civil3DStudioModalProps> = ({
  doc,
  initialTab,
  onUpdateDocument,
  onClose,
  onLoadSampleSite,
  onSwitch3dOrbit,
  onOpenSplitViewport,
  onStatusMessage,
}) => {
  const [activeTab, setActiveTab] = useState<Civil3DStudioTab>(initialTab);
  const [selectedAlignmentId, setSelectedAlignmentId] = useState<string>(
    doc.civilAlignments?.[0]?.id || ''
  );
  const [selectedSectionIdx, setSelectedSectionIdx] = useState(0);
  const [selectedNetworkId, setSelectedNetworkId] = useState<string>(
    doc.civilPipeNetworks?.[0]?.id || ''
  );
  const [selectedAsmId, setSelectedAsmId] = useState<string>(
    getEffectiveAssemblies(doc)[0]?.id || ''
  );
  const [probeX, setProbeX] = useState('0');
  const [probeY, setProbeY] = useState('0');
  const [sampleInterval, setSampleInterval] = useState(20);
  const [sheetLength, setSheetLength] = useState(60);
  const [panoramaFilter, setPanoramaFilter] = useState<'all' | 'info' | 'warning' | 'error'>('all');
  const xmlInputRef = useRef<HTMLInputElement | null>(null);
  const geoJsonInputRef = useRef<HTMLInputElement | null>(null);
  const dxfIrInputRef = useRef<HTMLInputElement | null>(null);
  const [swapEN, setSwapEN] = useState(false);
  const [autoBaseOrigin, setAutoBaseOrigin] = useState(true);
  const [lastExchangeWarnings, setLastExchangeWarnings] = useState<ExchangeWarning[]>([]);
  const [lastBaseOrigin, setLastBaseOrigin] = useState<ExchangeBaseOrigin | null>(null);

  const cfg = resolveCivil3DSettings(doc);
  const cogo = doc.cogoPoints || [];
  const alignments = doc.civilAlignments || [];
  const activeAlignment =
    alignments.find((a) => a.id === selectedAlignmentId) || alignments[0] || null;
  const networks = doc.civilPipeNetworks || [];
  const activeNetwork = networks.find((n) => n.id === selectedNetworkId) || networks[0] || null;
  const assemblies = getEffectiveAssemblies(doc);
  const activeAsm = assemblies.find((a) => a.id === selectedAsmId) || assemblies[0];
  const eventLog = doc.civilEventLog || [];
  const filteredEvents =
    panoramaFilter === 'all' ? eventLog : eventLog.filter((e) => e.level === panoramaFilter);

  const tin = useMemo(
    () => buildDelaunayTin(cogo, doc.civilFeatureLines || []),
    [cogo, doc.civilFeatureLines]
  );
  const elevBands = useMemo(() => computeElevationBands(cogo, 5), [cogo]);
  const slopeStats = useMemo(() => computeSlopeAnalysisSummary(cogo, 16), [cogo]);
  const flowPaths = useMemo(() => computeWatershedFlowPaths(cogo, 6, 14), [cogo]);
  const surfaceComp = useMemo(
    () =>
      computeSurfaceComparisonVolume(
        cogo,
        cfg.proposedSurfaceOffset ?? 0,
        cfg.designDatumElev,
        20
      ),
    [cogo, cfg.proposedSurfaceOffset, cfg.designDatumElev]
  );

  const egProfile = useMemo(
    () => (activeAlignment ? sampleExistingGroundProfile(cogo, activeAlignment, 8) : []),
    [cogo, activeAlignment]
  );
  const activeProfile = useMemo(() => {
    if (!activeAlignment) return null;
    return (
      (doc.civilProfiles || []).find((p) => p.alignmentId === activeAlignment.id) ||
      createDefaultDesignProfile(doc, activeAlignment.id)
    );
  }, [doc, activeAlignment]);

  const sections = useMemo(
    () =>
      activeAlignment
        ? generateSampleLineCrossSections(doc, activeAlignment.id, sampleInterval, 12)
        : [],
    [doc, activeAlignment, sampleInterval]
  );
  const activeSection = sections[Math.min(selectedSectionIdx, Math.max(0, sections.length - 1))];

  const curveRows = useMemo(
    () => (activeAlignment ? computeCurveDataTable(activeAlignment) : []),
    [activeAlignment]
  );

  const inquiryStationOffset = useMemo(() => {
    if (!activeAlignment) return null;
    const x = Number(probeX);
    const y = Number(probeY);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    return computeStationOffsetAtPoint(activeAlignment, x, y);
  }, [activeAlignment, probeX, probeY]);

  const probeElevation = useMemo(() => {
    const x = Number(probeX);
    const y = Number(probeY);
    if (!cogo.length || !Number.isFinite(x) || !Number.isFinite(y)) return null;
    return sampleTerrainElevationAt(cogo, x, y);
  }, [cogo, probeX, probeY]);

  const updateSettings = (patch: Partial<typeof cfg>) => {
    onUpdateDocument(
      (prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          civil3dWorld: { ...resolveCivil3DSettings(prev), ...patch },
        },
      }),
      false
    );
  };

  const handleSaveAssembly = (nextAsm: CivilAssembly) => {
    onUpdateDocument((prev) => {
      const list = getEffectiveAssemblies(prev);
      const updated = list.some((a) => a.id === nextAsm.id)
        ? list.map((a) => (a.id === nextAsm.id ? nextAsm : a))
        : [...list, nextAsm];
      return appendCivilEvent(
        { ...prev, civilAssemblies: updated },
        'info',
        'Assembly',
        `Updated assembly "${nextAsm.name}" (Total width ${computeAssemblyTotalWidth(nextAsm).toFixed(2)}m).`
      );
    }, true);
  };

  const handleAddSubassembly = () => {
    if (!activeAsm) return;
    const comp: CivilAssemblyComponent = {
      id: createId('sub'),
      name: 'Sidewalk / Berm',
      type: 'sidewalk',
      side: 'right',
      widthM: 1.8,
      depthM: 0.15,
      crossSlopePct: -2,
    };
    handleSaveAssembly({ ...activeAsm, components: [...activeAsm.components, comp] });
  };

  const handleEnsureProfile = () => {
    if (!activeAlignment) return;
    const existing = (doc.civilProfiles || []).find((p) => p.alignmentId === activeAlignment.id);
    if (existing) return;
    const created = createDefaultDesignProfile(doc, activeAlignment.id);
    if (!created) return;
    onUpdateDocument(
      (prev) =>
        appendCivilEvent(
          { ...prev, civilProfiles: [...(prev.civilProfiles || []), created] },
          'info',
          'Profile',
          `Created editable vertical profile "${created.name}" (${created.pvis.length} PVIs).`
        ),
      true
    );
  };

  const handleUpdatePvi = (pviId: string, field: 'station' | 'elevation' | 'curveLength', val: number) => {
    if (!activeAlignment || !activeProfile || !Number.isFinite(val)) return;
    const nextProf = {
      ...activeProfile,
      pvis: activeProfile.pvis.map((p) => (p.id === pviId ? { ...p, [field]: val } : p)),
    };
    onUpdateDocument((prev) => {
      const others = (prev.civilProfiles || []).filter((p) => p.alignmentId !== activeAlignment.id);
      return { ...prev, civilProfiles: [...others, nextProf] };
    }, true);
  };

  const handleAddPvi = () => {
    if (!activeAlignment || !activeProfile) return;
    const pvis = [...activeProfile.pvis].sort((a, b) => a.station - b.station);
    const midSta =
      pvis.length >= 2 ? (pvis[0].station + pvis[pvis.length - 1].station) * 0.5 + 8 : 50;
    const midElev = evaluateVerticalProfileAtStation(activeProfile, midSta) + 0.8;
    const nextProf = {
      ...activeProfile,
      pvis: [
        ...pvis,
        {
          id: createId('pvi'),
          station: Number(midSta.toFixed(1)),
          elevation: Number(midElev.toFixed(2)),
          curveLength: 25,
        },
      ].sort((a, b) => a.station - b.station),
    };
    onUpdateDocument((prev) => {
      const others = (prev.civilProfiles || []).filter((p) => p.alignmentId !== activeAlignment.id);
      return { ...prev, civilProfiles: [...others, nextProf] };
    }, true);
  };

  const renderTinSvg = () => {
    if (tin.vertices.length < 3 || tin.triangles.length === 0) {
      return (
        <div className="h-[220px] flex flex-col items-center justify-center rounded border border-dashed border-[#364152] bg-[#141923] text-[11px] text-slate-400 gap-2">
          <span>Load or import at least 3 COGO survey points to generate a Delaunay TIN mesh.</span>
          {onLoadSampleSite && (
            <button
              type="button"
              onClick={onLoadSampleSite}
              className="px-3 py-1 rounded bg-[#2563eb] hover:bg-[#3b82f6] text-white font-semibold"
            >
              Load Sample 3D Terrain
            </button>
          )}
        </div>
      );
    }
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const v of tin.vertices) {
      if (v.x < minX) minX = v.x;
      if (v.x > maxX) maxX = v.x;
      if (v.y < minY) minY = v.y;
      if (v.y > maxY) maxY = v.y;
      if (v.z < minZ) minZ = v.z;
      if (v.z > maxZ) maxZ = v.z;
    }
    const w = Math.max(1, maxX - minX);
    const h = Math.max(1, maxY - minY);
    const spanZ = Math.max(0.5, maxZ - minZ);
    const pad = 18;
    const W = 460;
    const H = 220;
    const sx = (x: number) => pad + ((x - minX) / w) * (W - pad * 2);
    const sy = (y: number) => H - pad - ((y - minY) / h) * (H - pad * 2);
    const bandColor = (z: number) => {
      const idx = Math.min(4, Math.floor(((z - minZ) / spanZ) * 5));
      return ['#1e3a8a', '#0369a1', '#047857', '#b45309', '#b91c1c'][idx] || '#047857';
    };

    return (
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[220px] rounded border border-[#2f3949] bg-[#141923]">
        {tin.triangles.map(([a, b, c], idx) => {
          const va = tin.vertices[a];
          const vb = tin.vertices[b];
          const vc = tin.vertices[c];
          const avgZ = (va.z + vb.z + vc.z) / 3;
          return (
            <polygon
              key={idx}
              points={`${sx(va.x)},${sy(va.y)} ${sx(vb.x)},${sy(vb.y)} ${sx(vc.x)},${sy(vc.y)}`}
              fill={bandColor(avgZ)}
              fillOpacity={0.38}
              stroke="#64748b"
              strokeWidth={0.7}
            />
          );
        })}
        {cfg.showBreaklines !== false &&
          (doc.civilFeatureLines || []).map((fl) => (
            <polyline
              key={fl.id}
              points={fl.vertices.map((v) => `${sx(v.x)},${sy(v.y)}`).join(' ')}
              fill="none"
              stroke="#fbbf24"
              strokeWidth={1.8}
              strokeDasharray="4 2"
            />
          ))}
        {cfg.showWatershed !== false &&
          flowPaths.map((path, i) => (
            <polyline
              key={i}
              points={path.map((p) => `${sx(p.x)},${sy(p.y)}`).join(' ')}
              fill="none"
              stroke="#38bdf8"
              strokeWidth={1.4}
              strokeOpacity={0.9}
            />
          ))}
        {tin.vertices.map((v, i) => (
          <circle key={i} cx={sx(v.x)} cy={sy(v.y)} r={2} fill="#e2e8f0" />
        ))}
      </svg>
    );
  };

  const renderProfileSvg = () => {
    if (!egProfile.length || !activeProfile) {
      return (
        <div className="h-[175px] flex items-center justify-center rounded border border-dashed border-[#364152] bg-[#141923] text-[11px] text-slate-400">
          Create or load an alignment to view its Plan & Profile chart.
        </div>
      );
    }
    const minSta = egProfile[0].station;
    const maxSta = Math.max(minSta + 1, egProfile[egProfile.length - 1].station);
    const fgSamples = egProfile.map((p) => ({
      station: p.station,
      fgElev: evaluateVerticalProfileAtStation(activeProfile, p.station),
    }));
    const allZ = [...egProfile.map((p) => p.egElev), ...fgSamples.map((p) => p.fgElev)];
    const minZ = Math.min(...allZ) - 1;
    const maxZ = Math.max(...allZ) + 1;
    const W = 540, H = 175, padL = 42, padR = 16, padT = 14, padB = 26;
    const sx = (s: number) => padL + ((s - minSta) / (maxSta - minSta)) * (W - padL - padR);
    const sy = (z: number) => H - padB - ((z - minZ) / Math.max(0.5, maxZ - minZ)) * (H - padT - padB);
    const egPath = egProfile.map((p) => `${sx(p.station)},${sy(p.egElev)}`).join(' ');
    const fgPath = fgSamples.map((p) => `${sx(p.station)},${sy(p.fgElev)}`).join(' ');

    return (
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[175px] rounded border border-[#2f3949] bg-[#141923]">
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const z = minZ + (maxZ - minZ) * t;
          const y = sy(z);
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#232c3b" strokeWidth={0.8} />
              <text x={padL - 5} y={y + 3} textAnchor="end" fontSize={8.5} fill="#94a3b8">
                {z.toFixed(1)}
              </text>
            </g>
          );
        })}
        <polyline points={egPath} fill="none" stroke="#22c55e" strokeWidth={1.6} />
        <polyline points={fgPath} fill="none" stroke="#38bdf8" strokeWidth={2} />
        {activeProfile.pvis.map((pvi) => (
          <g key={pvi.id}>
            <circle cx={sx(pvi.station)} cy={sy(pvi.elevation)} r={3.5} fill="#f59e0b" stroke="#0f172a" strokeWidth={1} />
          </g>
        ))}
        <text x={padL} y={H - 8} fontSize={8.5} fill="#94a3b8">
          Sta {minSta.toFixed(0)}
        </text>
        <text x={W - padR} y={H - 8} textAnchor="end" fontSize={8.5} fill="#94a3b8">
          Sta {maxSta.toFixed(0)}
        </text>
        <text x={padL + 6} y={padT + 8} fontSize={8.5} fill="#22c55e">
          — EG Ground
        </text>
        <text x={padL + 74} y={padT + 8} fontSize={8.5} fill="#38bdf8">
          — FG Design
        </text>
        <text x={padL + 140} y={padT + 8} fontSize={8.5} fill="#f59e0b">
          ● PVI
        </text>
      </svg>
    );
  };

  const renderCrossSectionSvg = () => {
    if (!activeSection) return null;
    const pts = activeSection.profile;
    const minOff = pts[0].offset;
    const maxOff = pts[pts.length - 1].offset;
    const allZ = pts.flatMap((p) => [p.eg, p.fg]);
    const minZ = Math.min(...allZ) - 1;
    const maxZ = Math.max(...allZ) + 1;
    const W = 540, H = 135, padL = 42, padR = 16, padT = 12, padB = 22;
    const sx = (o: number) => padL + ((o - minOff) / Math.max(1, maxOff - minOff)) * (W - padL - padR);
    const sy = (z: number) => H - padB - ((z - minZ) / Math.max(0.5, maxZ - minZ)) * (H - padT - padB);
    return (
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[135px] rounded border border-[#2f3949] bg-[#141923]">
        <line x1={sx(0)} y1={padT} x2={sx(0)} y2={H - padB} stroke="#334155" strokeDasharray="3 3" />
        <polyline points={pts.map((p) => `${sx(p.offset)},${sy(p.eg)}`).join(' ')} fill="none" stroke="#22c55e" strokeWidth={1.6} />
        <polyline points={pts.map((p) => `${sx(p.offset)},${sy(p.fg)}`).join(' ')} fill="none" stroke="#f97316" strokeWidth={2} />
        <text x={padL + 6} y={padT + 9} fontSize={8.5} fill="#cbd5e1">
          Sta {activeSection.station.toFixed(1)} | Cut Area: {activeSection.cutArea.toFixed(2)} | Fill Area: {activeSection.fillArea.toFixed(2)}
        </text>
      </svg>
    );
  };

  const renderAssemblySvg = () => {
    if (!activeAsm) return null;
    const lefts = activeAsm.components.filter((c) => c.side === 'left');
    const rights = activeAsm.components.filter((c) => c.side === 'right');
    const centers = activeAsm.components.filter((c) => c.side === 'center');
    const halfSpan = Math.max(6, computeAssemblyTotalWidth(activeAsm) * 0.65);
    const W = 540, H = 140, cx = W / 2, cy = 62;
    const scaleX = (W - 60) / (halfSpan * 2);
    const rects: React.ReactNode[] = [];
    const colorOf = (t: CivilAssemblyComponent['type']) =>
      t === 'lane' ? '#475569' : t === 'shoulder' ? '#64748b' : t === 'curb' ? '#cbd5e1' : t === 'sidewalk' ? '#94a3b8' : t === 'ballast' ? '#78716c' : t === 'sleeper' ? '#a8a29e' : '#22c55e';

    centers.forEach((c) => {
      const w = c.widthM * scaleX;
      const h = Math.max(6, c.depthM * 26);
      rects.push(
        <g key={c.id}>
          <rect x={cx - w / 2} y={cy} width={w} height={h} fill={colorOf(c.type)} stroke="#0f172a" strokeWidth={0.8} />
          <text x={cx} y={cy + h / 2 + 3} textAnchor="middle" fontSize={7.5} fill="#f8fafc">{c.name}</text>
        </g>
      );
    });
    let lx = cx;
    lefts.forEach((c) => {
      const w = Math.max(12, c.widthM * scaleX);
      const h = Math.max(7, c.depthM * 28);
      lx -= w;
      rects.push(
        <g key={c.id}>
          <rect x={lx} y={cy} width={w} height={h} fill={colorOf(c.type)} stroke="#0f172a" strokeWidth={0.8} />
          <text x={lx + w / 2} y={cy - 4} textAnchor="middle" fontSize={7} fill="#cbd5e1">{c.widthM}m</text>
        </g>
      );
    });
    let rx = cx;
    rights.forEach((c) => {
      const w = Math.max(12, c.widthM * scaleX);
      const h = Math.max(7, c.depthM * 28);
      rects.push(
        <g key={c.id}>
          <rect x={rx} y={cy} width={w} height={h} fill={colorOf(c.type)} stroke="#0f172a" strokeWidth={0.8} />
          <text x={rx + w / 2} y={cy - 4} textAnchor="middle" fontSize={7} fill="#cbd5e1">{c.widthM}m</text>
        </g>
      );
      rx += w;
    });

    return (
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[140px] rounded border border-[#2f3949] bg-[#141923]">
        <line x1={cx} y1={14} x2={cx} y2={H - 14} stroke="#38bdf8" strokeDasharray="3 3" strokeWidth={1} />
        <text x={cx + 4} y={24} fontSize={8} fill="#38bdf8">CL</text>
        {rects}
      </svg>
    );
  };

  return (
    <UniversalWindow
      title="Civil 3D / 3D World Engineering Studio"
      subtitle="Surfaces · Feature Lines · Parcels · Pipe Networks · Plan & Profile · Assemblies · LandXML"
      icon={<Compass className="w-4 h-4 text-[#38bdf8]" />}
      width="max-w-4xl"
      initialHeight={610}
      zIndexClass="z-[120]"
      onClose={onClose}
      headerExtra={
        <div className="flex items-center gap-1">
          {onOpenSplitViewport && (
            <button
              type="button"
              onClick={onOpenSplitViewport}
              className="px-2 py-0.5 rounded bg-[#0284c7] hover:bg-[#0ea5e9] text-white text-[10px] font-semibold"
            >
              Plan-Profile Split
            </button>
          )}
          {onSwitch3dOrbit && (
            <button
              type="button"
              onClick={onSwitch3dOrbit}
              className="px-2 py-0.5 rounded bg-[#1d4ed8] hover:bg-[#2563eb] text-white text-[10px] font-semibold"
            >
              3D Orbit View
            </button>
          )}
        </div>
      }
    >
      <div className="flex flex-col h-full bg-[#1a202c] text-[#e2e8f0] text-[11px]">
        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-1 px-3 py-2 border-b border-[#2f3949] bg-[#141923]">
          {STUDIO_TABS.map((tab) => {
            const active = activeTab === tab.id;
            const warnCount =
              tab.id === 'panorama' ? eventLog.filter((e) => e.level === 'warning' || e.level === 'error').length : 0;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                  active
                    ? 'bg-[#2563eb] text-white'
                    : 'bg-[#222938] text-slate-300 hover:bg-[#2d374a]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {warnCount > 0 && (
                  <span className="px-1 rounded bg-amber-500 text-black text-[9px] font-bold">
                    {warnCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          {/* TAB 1: CIVIL OBJECTS */}
          {activeTab === 'objects' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Feature Lines */}
              <div className="p-2.5 rounded border border-[#2f3949] bg-[#1f2634] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#93c5fd]">Feature Lines ({doc.civilFeatureLines?.length || 0})</span>
                  <button
                    type="button"
                    onClick={() => onUpdateDocument((prev) => createSampleFeatureLine(prev), true)}
                    className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#2563eb] hover:bg-[#3b82f6] text-white text-[10px]"
                  >
                    <Plus className="w-3 h-3" /> Add Feature Line
                  </button>
                </div>
                {(doc.civilFeatureLines || []).length === 0 ? (
                  <div className="text-[10px] text-slate-400">No feature lines yet. Feature lines act as TIN breaklines with slope/daylight control.</div>
                ) : (
                  <div className="space-y-1 max-h-40 overflow-y-auto">
                    {(doc.civilFeatureLines || []).map((fl) => {
                      const st = computeFeatureLineStats(fl);
                      return (
                        <div key={fl.id} className="flex items-center justify-between px-2 py-1 rounded bg-[#141923] border border-[#2b3444]">
                          <div>
                            <div className="font-medium text-slate-100">{fl.name} <span className="text-[9px] text-amber-300">[{fl.style}]</span></div>
                            <div className="text-[9.5px] text-slate-400">L={st.length3d.toFixed(1)} · Z {st.minElev.toFixed(1)}..{st.maxElev.toFixed(1)} · Slope {st.avgGradePct.toFixed(2)}%</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onUpdateDocument((prev) => ({ ...prev, civilFeatureLines: (prev.civilFeatureLines || []).filter((x) => x.id !== fl.id) }), true)}
                            className="p-1 text-slate-400 hover:text-rose-400"
                            title="Delete Feature Line"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Parcels */}
              <div className="p-2.5 rounded border border-[#2f3949] bg-[#1f2634] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#c4b5fd]">Sites & Parcels ({doc.civilParcels?.length || 0})</span>
                  <button
                    type="button"
                    onClick={() => onUpdateDocument((prev) => createSampleParcel(prev), true)}
                    className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#7c3aed] hover:bg-[#8b5cf6] text-white text-[10px]"
                  >
                    <Plus className="w-3 h-3" /> Add Parcel
                  </button>
                </div>
                {(doc.civilParcels || []).length === 0 ? (
                  <div className="text-[10px] text-slate-400">No parcels yet. Parcels calculate area, perimeter, and edge bearings automatically.</div>
                ) : (
                  <div className="space-y-1 max-h-40 overflow-y-auto">
                    {(doc.civilParcels || []).map((par) => {
                      const m = computeParcelMetrics(par.vertices);
                      return (
                        <div key={par.id} className="px-2 py-1 rounded bg-[#141923] border border-[#2b3444]">
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-slate-100">{par.name} ({par.lotNumber || 'LOT'})</span>
                            <button
                              type="button"
                              onClick={() => onUpdateDocument((prev) => ({ ...prev, civilParcels: (prev.civilParcels || []).filter((x) => x.id !== par.id) }), true)}
                              className="p-0.5 text-slate-400 hover:text-rose-400"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                          <div className="text-[9.5px] text-slate-400">
                            Area {m.areaSqUnits.toFixed(1)} sq.u · Perim {m.perimeter.toFixed(1)} · Edge 1: {m.edges[0]?.bearingLabel} ({m.edges[0]?.length.toFixed(1)})
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Catchments & Ponds */}
              <div className="p-2.5 rounded border border-[#2f3949] bg-[#1f2634] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#5eead4]">Catchments ({doc.civilCatchments?.length || 0}) & Ponds ({doc.civilPonds?.length || 0})</span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => onUpdateDocument((prev) => createSampleCatchment(prev), true)}
                      className="px-2 py-0.5 rounded bg-[#0d9488] hover:bg-[#14b8a6] text-white text-[10px]"
                    >
                      + Basin
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateDocument((prev) => createSamplePond(prev), true)}
                      className="px-2 py-0.5 rounded bg-[#0284c7] hover:bg-[#0ea5e9] text-white text-[10px]"
                    >
                      + Pond
                    </button>
                  </div>
                </div>
                <div className="space-y-1 max-h-36 overflow-y-auto">
                  {(doc.civilCatchments || []).map((c) => (
                    <div key={c.id} className="px-2 py-1 rounded bg-[#141923] border border-[#2b3444] text-[10px] flex justify-between">
                      <span>{c.name} · C={c.runoffCoeff}</span>
                      <span className="text-teal-300 font-semibold">Q = {computeCatchmentRunoffLps(c).toFixed(1)} L/s</span>
                    </div>
                  ))}
                  {(doc.civilPonds || []).map((p) => {
                    const curve = computePondStorageCurve(p);
                    const total = curve[curve.length - 1]?.cumulativeVol ?? 0;
                    return (
                      <div key={p.id} className="px-2 py-1 rounded bg-[#141923] border border-[#2b3444] text-[10px] flex justify-between">
                        <span>{p.name} ({p.bottomElevation}–{p.topElevation}m)</span>
                        <span className="text-sky-300 font-semibold">Vol = {total.toFixed(0)} m³</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Intersections */}
              <div className="p-2.5 rounded border border-[#2f3949] bg-[#1f2634] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#fcd34d]">Intersections ({doc.civilIntersections?.length || 0})</span>
                  <button
                    type="button"
                    onClick={() => onUpdateDocument((prev) => createSampleIntersection(prev), true)}
                    className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#d97706] hover:bg-[#f59e0b] text-white text-[10px]"
                  >
                    <Plus className="w-3 h-3" /> Add Junction
                  </button>
                </div>
                {(doc.civilIntersections || []).length === 0 ? (
                  <div className="text-[10px] text-slate-400">No road intersections yet. Add a parametric curb-return junction.</div>
                ) : (
                  <div className="space-y-1">
                    {(doc.civilIntersections || []).map((ix) => (
                      <div key={ix.id} className="px-2 py-1 rounded bg-[#141923] border border-[#2b3444] text-[10px] flex justify-between">
                        <span>{ix.name} · Main {ix.mainRoadWidthM}m / Side {ix.sideRoadWidthM}m</span>
                        <span className="text-amber-300">R={ix.curbReturnRadiusM}m</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: SURFACES & DELAUNAY TIN */}
          {activeTab === 'surfaces' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 p-2 rounded border border-[#2f3949] bg-[#1f2634]">
                <label className="flex items-center gap-1.5 text-[10px]">
                  <span className="text-slate-400">Surface Style:</span>
                  <select
                    value={cfg.surfaceStyle}
                    onChange={(e) => updateSettings({ surfaceStyle: e.target.value as CivilSurfaceStyleId })}
                    className="px-1.5 py-0.5 rounded bg-[#141923] border border-[#364152] text-slate-100"
                  >
                    <option value="shaded_contours">Shaded + Contours</option>
                    <option value="triangles">TIN Triangles</option>
                    <option value="elevation_bands">Elevation Bands (5)</option>
                    <option value="slope_analysis">Slope Analysis</option>
                    <option value="watershed">Watershed / Aspect</option>
                    <option value="cut_fill">Cut / Fill Heatmap</option>
                  </select>
                </label>
                <label className="flex items-center gap-1 text-[10px]">
                  <input
                    type="checkbox"
                    checked={cfg.showBreaklines !== false}
                    onChange={(e) => updateSettings({ showBreaklines: e.target.checked })}
                  />
                  Breaklines
                </label>
                <label className="flex items-center gap-1 text-[10px]">
                  <input
                    type="checkbox"
                    checked={cfg.showWatershed !== false}
                    onChange={(e) => updateSettings({ showWatershed: e.target.checked })}
                  />
                  Watershed Flow
                </label>
                <label className="flex items-center gap-1 text-[10px] ml-auto">
                  <span className="text-slate-400">FG Offset:</span>
                  <input
                    type="number"
                    step={0.5}
                    value={cfg.proposedSurfaceOffset ?? 0}
                    onChange={(e) => updateSettings({ proposedSurfaceOffset: Number(e.target.value) || 0 })}
                    className="w-16 px-1.5 py-0.5 rounded bg-[#141923] border border-[#364152] text-slate-100"
                  />
                </label>
              </div>

              {renderTinSvg()}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                <div className="p-2 rounded border border-[#2f3949] bg-[#1f2634]">
                  <div className="text-[10px] font-semibold text-[#93c5fd] mb-1">Delaunay TIN Mesh</div>
                  <div className="text-[10px] text-slate-300">Vertices: <b>{tin.vertices.length}</b></div>
                  <div className="text-[10px] text-slate-300">Triangles: <b>{tin.triangles.length}</b></div>
                  <div className="text-[10px] text-slate-300">Breaklines: <b>{tin.breaklineCount}</b></div>
                  <div className="text-[10px] text-slate-300">Flow Paths: <b>{flowPaths.length}</b></div>
                </div>
                <div className="p-2 rounded border border-[#2f3949] bg-[#1f2634]">
                  <div className="text-[10px] font-semibold text-amber-300 mb-1">Slope Analysis</div>
                  {slopeStats ? (
                    <>
                      <div className="text-[10px] text-slate-300">Min / Mean: <b>{slopeStats.minSlopePct.toFixed(1)}% / {slopeStats.meanSlopePct.toFixed(1)}%</b></div>
                      <div className="text-[10px] text-slate-300">Max Slope: <b>{slopeStats.maxSlopePct.toFixed(1)}%</b></div>
                      <div className="text-[10px] text-slate-300">Steep (&gt;10%): <b>{slopeStats.steepCellsPct.toFixed(1)}%</b></div>
                    </>
                  ) : (
                    <div className="text-[10px] text-slate-400">Need ≥3 points.</div>
                  )}
                </div>
                <div className="p-2 rounded border border-[#2f3949] bg-[#1f2634]">
                  <div className="text-[10px] font-semibold text-emerald-300 mb-1">EG vs FG Comparison</div>
                  {surfaceComp ? (
                    <>
                      <div className="text-[10px] text-rose-300">Cut: <b>{surfaceComp.cutVolume.toFixed(0)} m³</b></div>
                      <div className="text-[10px] text-sky-300">Fill: <b>{surfaceComp.fillVolume.toFixed(0)} m³</b></div>
                      <div className="text-[10px] text-slate-200">Net: <b>{surfaceComp.netVolume.toFixed(0)} m³</b></div>
                    </>
                  ) : (
                    <div className="text-[10px] text-slate-400">Need ≥3 points.</div>
                  )}
                </div>
              </div>

              {elevBands.length > 0 && (
                <div className="p-2 rounded border border-[#2f3949] bg-[#1f2634] space-y-1">
                  <div className="text-[10px] font-semibold text-slate-200">Elevation Bands</div>
                  <div className="flex flex-wrap gap-1.5">
                    {elevBands.map((b) => (
                      <div key={b.index} className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#141923] border border-[#2b3444] text-[9.5px]">
                        <span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ backgroundColor: b.color }} />
                        <span>{b.minElev.toFixed(1)}–{b.maxElev.toFixed(1)}m ({b.areaPct.toFixed(0)}%)</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: CONNECTED PIPE NETWORKS */}
          {activeTab === 'pipes' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onUpdateDocument((prev) => createDefaultPipeNetwork(prev, 'gravity'), true)}
                  className="px-2.5 py-1 rounded bg-[#0284c7] hover:bg-[#0ea5e9] text-white font-medium text-[10.5px]"
                >
                  + Storm Gravity Network
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateDocument((prev) => createDefaultPipeNetwork(prev, 'pressure'), true)}
                  className="px-2.5 py-1 rounded bg-[#2563eb] hover:bg-[#3b82f6] text-white font-medium text-[10.5px]"
                >
                  + Pressure Water Main
                </button>
                {networks.length > 0 && (
                  <select
                    value={activeNetwork?.id || ''}
                    onChange={(e) => setSelectedNetworkId(e.target.value)}
                    className="px-2 py-1 rounded bg-[#141923] border border-[#364152] text-[10.5px]"
                  >
                    {networks.map((n) => (
                      <option key={n.id} value={n.id}>{n.name} ({n.networkType})</option>
                    ))}
                  </select>
                )}
                {activeNetwork && (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateDocument((prev) => syncPipeNetworkToSolids(prev, activeNetwork.id), true);
                      onStatusMessage?.(`Synced 3D solids for ${activeNetwork.name}`);
                    }}
                    className="ml-auto flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10.5px] font-medium"
                  >
                    <RefreshCw className="w-3 h-3" /> Sync 3D Solids
                  </button>
                )}
              </div>

              {!activeNetwork ? (
                <div className="p-4 text-center rounded border border-dashed border-[#364152] bg-[#141923] text-slate-400">
                  Create a Storm Gravity or Pressure Water network to inspect manholes, invert elevations, slopes, cover depths, and Manning hydraulics.
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="overflow-x-auto rounded border border-[#2f3949]">
                    <table className="w-full text-left text-[10px]">
                      <thead className="bg-[#141923] text-slate-300">
                        <tr>
                          <th className="px-2 py-1.5">Pipe</th>
                          <th className="px-2 py-1.5">Dia (m)</th>
                          <th className="px-2 py-1.5">Length</th>
                          <th className="px-2 py-1.5">Slope %</th>
                          <th className="px-2 py-1.5">Velocity</th>
                          <th className="px-2 py-1.5">Q Full</th>
                          <th className="px-2 py-1.5">Min Cover</th>
                          <th className="px-2 py-1.5">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {validatePipeNetworkHydraulics(activeNetwork).map((h) => (
                          <tr key={h.pipeId} className="border-t border-[#263041] bg-[#1f2634]">
                            <td className="px-2 py-1.5 font-semibold text-sky-300">{h.pipeName}</td>
                            <td className="px-2 py-1.5">
                              {activeNetwork.pipes.find((p) => p.id === h.pipeId)?.diameterM.toFixed(2)}
                            </td>
                            <td className="px-2 py-1.5">{h.length.toFixed(1)}</td>
                            <td className="px-2 py-1.5">{h.slopePct.toFixed(2)}%</td>
                            <td className="px-2 py-1.5">{h.velocityMs.toFixed(2)} m/s</td>
                            <td className="px-2 py-1.5">{h.fullFlowLps.toFixed(1)} L/s</td>
                            <td className="px-2 py-1.5">{h.minCoverM.toFixed(2)} m</td>
                            <td className="px-2 py-1.5">
                              {h.warnings.length === 0 ? (
                                <span className="text-emerald-400 font-semibold">OK</span>
                              ) : (
                                <span className="text-amber-300">{h.warnings.join(', ')}</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                    {activeNetwork.structures.map((s) => (
                      <div key={s.id} className="p-2 rounded border border-[#2f3949] bg-[#1f2634] text-[10px]">
                        <div className="font-semibold text-slate-100">{s.name} <span className="text-slate-400">({s.type})</span></div>
                        <div className="text-slate-400">Rim {s.rimElevation.toFixed(2)}m · Sump {s.sumpElevation.toFixed(2)}m</div>
                        <div className="text-slate-400">XY ({s.x.toFixed(1)}, {s.y.toFixed(1)})</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: PROFILE, PVIs, SUPERELEVATION & CROSS-SECTIONS */}
          {activeTab === 'profiles' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={activeAlignment?.id || ''}
                  onChange={(e) => {
                    setSelectedAlignmentId(e.target.value);
                    setSelectedSectionIdx(0);
                  }}
                  className="px-2 py-1 rounded bg-[#141923] border border-[#364152] text-[10.5px]"
                >
                  {alignments.length === 0 && <option value="">No alignments</option>}
                  {alignments.map((a) => (
                    <option key={a.id} value={a.id}>{a.name} ({a.designSpeedKmh} km/h)</option>
                  ))}
                </select>
                {activeAlignment && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        handleEnsureProfile();
                        handleAddPvi();
                      }}
                      className="px-2 py-1 rounded bg-[#2563eb] hover:bg-[#3b82f6] text-white text-[10px]"
                    >
                      + Add PVI
                    </button>
                    <label className="flex items-center gap-1 text-[10px]">
                      <span className="text-slate-400">Section Step:</span>
                      <input
                        type="number"
                        min={5}
                        max={100}
                        value={sampleInterval}
                        onChange={(e) => setSampleInterval(Math.max(5, Number(e.target.value) || 20))}
                        className="w-14 px-1.5 py-0.5 rounded bg-[#141923] border border-[#364152]"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => onUpdateDocument((prev) => createSampleLineGroupEntry(prev, activeAlignment.id, sampleInterval, 12), true)}
                      className="px-2 py-1 rounded bg-[#0d9488] hover:bg-[#14b8a6] text-white text-[10px]"
                    >
                      Save Sample Lines
                    </button>
                  </>
                )}
              </div>

              {renderProfileSvg()}

              {activeProfile && (
                <div className="overflow-x-auto rounded border border-[#2f3949]">
                  <table className="w-full text-left text-[10px]">
                    <thead className="bg-[#141923] text-slate-300">
                      <tr>
                        <th className="px-2 py-1">PVI</th>
                        <th className="px-2 py-1">Station</th>
                        <th className="px-2 py-1">Elevation</th>
                        <th className="px-2 py-1">Vert. Curve L</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeProfile.pvis.map((pvi, i) => (
                        <tr key={pvi.id} className="border-t border-[#263041] bg-[#1f2634]">
                          <td className="px-2 py-1 font-semibold">PVI-{i + 1}</td>
                          <td className="px-2 py-1">
                            <input
                              type="number"
                              value={pvi.station}
                              onChange={(e) => handleUpdatePvi(pvi.id, 'station', Number(e.target.value))}
                              className="w-20 px-1 py-0.5 rounded bg-[#141923] border border-[#364152]"
                            />
                          </td>
                          <td className="px-2 py-1">
                            <input
                              type="number"
                              step={0.2}
                              value={pvi.elevation}
                              onChange={(e) => handleUpdatePvi(pvi.id, 'elevation', Number(e.target.value))}
                              className="w-20 px-1 py-0.5 rounded bg-[#141923] border border-[#364152]"
                            />
                          </td>
                          <td className="px-2 py-1">
                            <input
                              type="number"
                              step={5}
                              value={pvi.curveLength}
                              onChange={(e) => handleUpdatePvi(pvi.id, 'curveLength', Number(e.target.value))}
                              className="w-20 px-1 py-0.5 rounded bg-[#141923] border border-[#364152]"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {sections.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-semibold text-orange-300">Cross-Section Viewer ({sections.length} Stations)</span>
                    <div className="flex items-center gap-2">
                      <span className="text-rose-300">Cum. Cut: {sections[sections.length - 1].cumCutVol.toFixed(0)}</span>
                      <span className="text-sky-300">Cum. Fill: {sections[sections.length - 1].cumFillVol.toFixed(0)}</span>
                      <select
                        value={Math.min(selectedSectionIdx, sections.length - 1)}
                        onChange={(e) => setSelectedSectionIdx(Number(e.target.value))}
                        className="px-1.5 py-0.5 rounded bg-[#141923] border border-[#364152]"
                      >
                        {sections.map((s, i) => (
                          <option key={i} value={i}>Sta {s.station.toFixed(1)}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  {renderCrossSectionSvg()}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: ASSEMBLIES & SUBASSEMBLIES */}
          {activeTab === 'assemblies' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={activeAsm?.id || ''}
                  onChange={(e) => setSelectedAsmId(e.target.value)}
                  className="px-2 py-1 rounded bg-[#141923] border border-[#364152] text-[10.5px]"
                >
                  {assemblies.map((a) => (
                    <option key={a.id} value={a.id}>{a.name} ({a.mode})</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => handleSaveAssembly({ ...DEFAULT_HIGHWAY_ASSEMBLY, id: createId('asm'), name: `Highway Assembly ${assemblies.length + 1}` })}
                  className="px-2 py-1 rounded bg-[#2563eb] hover:bg-[#3b82f6] text-white text-[10px]"
                >
                  + Highway
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveAssembly({ ...DEFAULT_RAILWAY_ASSEMBLY, id: createId('asm'), name: `Railway Assembly ${assemblies.length + 1}` })}
                  className="px-2 py-1 rounded bg-[#7c3aed] hover:bg-[#8b5cf6] text-white text-[10px]"
                >
                  + Railway (BR)
                </button>
                <button
                  type="button"
                  onClick={handleAddSubassembly}
                  className="ml-auto px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px]"
                >
                  + Add Subassembly
                </button>
              </div>
              {renderAssemblySvg()}
              {activeAsm && (
                <div className="text-[10px] text-slate-300 flex justify-between px-1">
                  <span>Mode: <b className="uppercase">{activeAsm.mode}</b> · Components: <b>{activeAsm.components.length}</b></span>
                  <span>Total Corridor Width: <b>{computeAssemblyTotalWidth(activeAsm).toFixed(2)} m</b></span>
                </div>
              )}
              {activeAsm && (
                <div className="overflow-x-auto rounded border border-[#2f3949]">
                  <table className="w-full text-left text-[10px]">
                    <thead className="bg-[#141923] text-slate-300">
                      <tr>
                        <th className="px-2 py-1">Subassembly</th>
                        <th className="px-2 py-1">Side</th>
                        <th className="px-2 py-1">Width (m)</th>
                        <th className="px-2 py-1">Depth (m)</th>
                        <th className="px-2 py-1">Slope %</th>
                        <th className="px-2 py-1"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeAsm.components.map((c) => (
                        <tr key={c.id} className="border-t border-[#263041] bg-[#1f2634]">
                          <td className="px-2 py-1">{c.name}</td>
                          <td className="px-2 py-1 uppercase text-slate-400">{c.side}</td>
                          <td className="px-2 py-1">
                            <input
                              type="number"
                              step={0.1}
                              value={c.widthM}
                              onChange={(e) =>
                                handleSaveAssembly({
                                  ...activeAsm,
                                  components: activeAsm.components.map((x) =>
                                    x.id === c.id ? { ...x, widthM: Math.max(0.1, Number(e.target.value) || 0.1) } : x
                                  ),
                                })
                              }
                              className="w-16 px-1 py-0.5 rounded bg-[#141923] border border-[#364152]"
                            />
                          </td>
                          <td className="px-2 py-1">{c.depthM.toFixed(2)}</td>
                          <td className="px-2 py-1">{c.crossSlopePct}%</td>
                          <td className="px-2 py-1 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                handleSaveAssembly({
                                  ...activeAsm,
                                  components: activeAsm.components.filter((x) => x.id !== c.id),
                                })
                              }
                              className="text-slate-400 hover:text-rose-400"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 6: INQUIRY, CURVE DATA, LANDXML, GEOJSON, SHEET SETS & CRS */}
          {activeTab === 'data' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Station/Offset Inquiry */}
                <div className="p-2.5 rounded border border-[#2f3949] bg-[#1f2634] space-y-2">
                  <div className="font-semibold text-[#93c5fd]">Station / Offset & Terrain Inquiry</div>
                  <div className="flex gap-2">
                    <label className="text-[10px]">
                      Easting (X):
                      <input value={probeX} onChange={(e) => setProbeX(e.target.value)} className="w-20 ml-1 px-1.5 py-0.5 rounded bg-[#141923] border border-[#364152]" />
                    </label>
                    <label className="text-[10px]">
                      Northing (Y):
                      <input value={probeY} onChange={(e) => setProbeY(e.target.value)} className="w-20 ml-1 px-1.5 py-0.5 rounded bg-[#141923] border border-[#364152]" />
                    </label>
                  </div>
                  <div className="text-[10px] space-y-0.5 text-slate-300">
                    <div>Terrain Elevation: <b>{probeElevation !== null ? `${probeElevation.toFixed(2)} m` : '—'}</b></div>
                    {inquiryStationOffset ? (
                      <>
                        <div>Station: <b>{inquiryStationOffset.station.toFixed(2)}</b> · Offset: <b>{inquiryStationOffset.offset >= 0 ? `R +${inquiryStationOffset.offset.toFixed(2)}` : `L ${inquiryStationOffset.offset.toFixed(2)}`}</b></div>
                        <div>Bearing: <b>{inquiryStationOffset.bearingDeg.toFixed(1)}°</b></div>
                      </>
                    ) : (
                      <div className="text-slate-400">Load an alignment to query station/offset.</div>
                    )}
                  </div>
                </div>

                {/* Coordinate System & Data Exchange */}
                <div className="p-2.5 rounded border border-[#2f3949] bg-[#1f2634] space-y-2">
                  <div className="font-semibold text-emerald-300">CRS, LandXML 1.2 & GeoJSON</div>
                  <select
                    value={cfg.coordinateSystem || CRS_PRESETS[0]}
                    onChange={(e) => updateSettings({ coordinateSystem: e.target.value })}
                    className="w-full px-1.5 py-1 rounded bg-[#141923] border border-[#364152] text-[10px]"
                  >
                    {CRS_PRESETS.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        downloadText('civil3d-project.xml', exportLandXml(doc), 'application/xml');
                        onStatusMessage?.('Exported LandXML 1.2 file.');
                      }}
                      className="flex items-center gap-1 px-2 py-1 rounded bg-[#2563eb] hover:bg-[#3b82f6] text-white text-[10px]"
                    >
                      <Download className="w-3 h-3" /> Export LandXML
                    </button>
                    <button
                      type="button"
                      onClick={() => xmlInputRef.current?.click()}
                      className="flex items-center gap-1 px-2 py-1 rounded bg-[#334155] hover:bg-[#475569] text-white text-[10px]"
                    >
                      <Upload className="w-3 h-3" /> Import LandXML
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        downloadText('civil3d-data.geojson', exportCivilGeoJson(doc), 'application/geo+json');
                        onStatusMessage?.('Exported GeoJSON FeatureCollection.');
                      }}
                      className="flex items-center gap-1 px-2 py-1 rounded bg-[#0d9488] hover:bg-[#14b8a6] text-white text-[10px]"
                    >
                      <Download className="w-3 h-3" /> Export GeoJSON
                    </button>
                    <button
                      type="button"
                      onClick={() => geoJsonInputRef.current?.click()}
                      className="flex items-center gap-1 px-2 py-1 rounded bg-[#334155] hover:bg-[#475569] text-white text-[10px]"
                    >
                      <Upload className="w-3 h-3" /> Import GeoJSON
                    </button>
                    <input
                      ref={xmlInputRef}
                      type="file"
                      accept=".xml,.landxml"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const text = await f.text();
                        const bundle = parseLandXmlToBundle(text, { swapEN, autoBaseOrigin });
                        setLastExchangeWarnings(bundle.warnings);
                        setLastBaseOrigin(bundle.baseOrigin || null);
                        onUpdateDocument((prev) => applyExchangeBundleToDoc(prev, bundle).doc, true);
                        onStatusMessage?.(
                          `Imported LandXML IR: ${f.name} (${bundle.surfacePoints.length} pts, ${bundle.alignments.length} aln, ${bundle.warnings.length} warn)`
                        );
                        e.target.value = '';
                      }}
                    />
                    <input
                      ref={dxfIrInputRef}
                      type="file"
                      accept=".dxf"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const text = await f.text();
                        const bundle = parseAsciiDxfToBundle(text, { swapEN, autoBaseOrigin });
                        setLastExchangeWarnings(bundle.warnings);
                        setLastBaseOrigin(bundle.baseOrigin || null);
                        onUpdateDocument((prev) => applyExchangeBundleToDoc(prev, bundle).doc, true);
                        onStatusMessage?.(
                          `Imported DXF IR: ${f.name} (${bundle.surfacePoints.length} pts, ${bundle.alignments.length} aln, ${bundle.warnings.length} warn)`
                        );
                        e.target.value = '';
                      }}
                    />
                    <input
                      ref={geoJsonInputRef}
                      type="file"
                      accept=".geojson,.json"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const text = await f.text();
                        try {
                          onUpdateDocument((prev) => importCivilGeoJson(text, prev).doc, true);
                          onStatusMessage?.(`Imported GeoJSON: ${f.name}`);
                        } catch {
                          onStatusMessage?.('Invalid GeoJSON file.');
                        }
                        e.target.value = '';
                      }}
                    />
                  </div>

                  {/* Canonical IR Exchange Safeguards (DXF / LandXML) */}
                  <div className="pt-2 mt-1 border-t border-[#2f3949] space-y-1.5">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-semibold text-sky-300">Canonical IR Safeguards (DXF / LandXML)</span>
                      {lastBaseOrigin && (
                        <span className="px-1.5 py-0.5 rounded bg-sky-900/50 text-sky-200 font-mono-cad">
                          Origin: {lastBaseOrigin.x}, {lastBaseOrigin.y}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-[10px] text-slate-300">
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={swapEN}
                          onChange={(e) => setSwapEN(e.target.checked)}
                          className="accent-sky-500"
                        />
                        <span>Swap E/N (N↔E)</span>
                      </label>
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={autoBaseOrigin}
                          onChange={(e) => setAutoBaseOrigin(e.target.checked)}
                          className="accent-sky-500"
                        />
                        <span>Auto Base Origin (UTM/BTM)</span>
                      </label>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const bundle = drawingDocToExchangeBundle(doc, 'dxf');
                          downloadText('civil3d-canonical.dxf', exportBundleToAsciiDxf(bundle), 'application/dxf');
                          onStatusMessage?.('Exported Canonical ASCII DXF (points, alignments, profile).');
                        }}
                        className="flex items-center gap-1 px-2 py-1 rounded bg-sky-700 hover:bg-sky-600 text-white text-[10px]"
                      >
                        <Download className="w-3 h-3" /> Export DXF (IR)
                      </button>
                      <button
                        type="button"
                        onClick={() => dxfIrInputRef.current?.click()}
                        className="flex items-center gap-1 px-2 py-1 rounded bg-[#334155] hover:bg-[#475569] text-white text-[10px]"
                      >
                        <Upload className="w-3 h-3" /> Import DXF (IR)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const bundle = drawingDocToExchangeBundle(doc, 'landxml');
                          downloadText('civil3d-canonical.xml', exportBundleToLandXml(bundle), 'application/xml');
                          onStatusMessage?.('Exported Canonical LandXML 1.2.');
                        }}
                        className="flex items-center gap-1 px-2 py-1 rounded bg-indigo-700 hover:bg-indigo-600 text-white text-[10px]"
                      >
                        <Download className="w-3 h-3" /> Export LandXML (IR)
                      </button>
                    </div>
                    {lastExchangeWarnings.length > 0 && (
                      <div className="p-1.5 rounded border border-amber-700/60 bg-amber-950/30 text-[10px] text-amber-200 space-y-0.5 max-h-24 overflow-y-auto">
                        <div className="font-semibold">
                          Import Warnings ({lastExchangeWarnings.length}) — logged to Panorama:
                        </div>
                        {lastExchangeWarnings.slice(0, 6).map((w, idx) => (
                          <div key={`${w.code}-${idx}`} className="truncate">
                            [{w.code}] {w.message}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Curve Data & Superelevation / Cant */}
              <div className="p-2.5 rounded border border-[#2f3949] bg-[#1f2634] space-y-1.5">
                <div className="font-semibold text-amber-300">Curve Data Table (R, L, T, E, Superelevation & Rail Cant)</div>
                {curveRows.length === 0 ? (
                  <div className="text-[10px] text-slate-400">Requires an alignment with at least 3 PIs.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[10px]">
                      <thead className="text-slate-400">
                        <tr>
                          <th className="py-1 pr-2">PI</th>
                          <th className="py-1 pr-2">Δ (°)</th>
                          <th className="py-1 pr-2">R</th>
                          <th className="py-1 pr-2">T</th>
                          <th className="py-1 pr-2">L</th>
                          <th className="py-1 pr-2">E</th>
                          <th className="py-1 pr-2">Hwy e%</th>
                          <th className="py-1 pr-2">Rail Cant (mm)</th>
                          <th className="py-1">Deficiency</th>
                        </tr>
                      </thead>
                      <tbody>
                        {curveRows.map((r) => (
                          <tr key={r.piIndex} className="border-t border-[#2b3444]">
                            <td className="py-1 pr-2">PI-{r.piIndex}</td>
                            <td className="py-1 pr-2">{r.deltaDeg.toFixed(1)}°</td>
                            <td className="py-1 pr-2">{r.radius.toFixed(1)}</td>
                            <td className="py-1 pr-2">{r.tangentLen.toFixed(1)}</td>
                            <td className="py-1 pr-2">{r.curveLen.toFixed(1)}</td>
                            <td className="py-1 pr-2">{r.externalDist.toFixed(2)}</td>
                            <td className="py-1 pr-2 text-sky-300">{r.highwaySuperelevPct.toFixed(1)}%</td>
                            <td className="py-1 pr-2 text-amber-300">{r.railAppliedCantMm.toFixed(0)}</td>
                            <td className="py-1">{r.railCantDeficiencyMm.toFixed(0)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* View Frame Sheet Set Generator */}
              <div className="p-2.5 rounded border border-[#2f3949] bg-[#1f2634] flex flex-wrap items-center gap-2">
                <span className="font-semibold text-violet-300">View Frame Sheet Series ({doc.civilViewFrames?.length || 0})</span>
                <label className="text-[10px]">
                  Sheet Span:
                  <input
                    type="number"
                    min={20}
                    value={sheetLength}
                    onChange={(e) => setSheetLength(Math.max(20, Number(e.target.value) || 60))}
                    className="w-16 ml-1 px-1.5 py-0.5 rounded bg-[#141923] border border-[#364152]"
                  />
                </label>
                <button
                  type="button"
                  disabled={!activeAlignment}
                  onClick={() => activeAlignment && onUpdateDocument((prev) => generateViewFramesForAlignment(prev, activeAlignment.id, sheetLength, 1000), true)}
                  className="px-2.5 py-1 rounded bg-[#7c3aed] hover:bg-[#8b5cf6] disabled:opacity-40 text-white text-[10px]"
                >
                  Generate Plan & Profile Sheets
                </button>
                {(doc.civilViewFrames || []).length > 0 && (
                  <span className="text-[10px] text-slate-300 ml-auto">
                    Latest: {(doc.civilViewFrames || []).map((f) => f.name).join(' · ')}
                  </span>
                )}
              </div>

              {/* Unified Corridor Geometry Model (JSON) & Non-Blocking Validation */}
              <div className="p-2.5 rounded border border-[#2f3949] bg-[#1f2634] flex flex-wrap items-center gap-2">
                <span className="font-semibold text-sky-300">Unified Corridor Model (JSON v1.0)</span>
                <button
                  type="button"
                  disabled={alignments.length === 0}
                  onClick={() => {
                    const isRail = (activeAlignment?.gaugeMm || 0) > 0;
                    const stds = {
                      railway: {
                        gaugeMm: activeAlignment?.gaugeMm || 1676,
                        designSpeedKmh: activeAlignment?.designSpeedKmh || 120,
                        maxCantMm: activeAlignment?.maxCantMm || 165,
                        maxCantDeficiencyMm: 100,
                        maxGradientPercent: 0.5,
                      },
                      highway: {
                        designSpeedKmh: activeAlignment?.designSpeedKmh || 100,
                        maxSuperelevationPct: 8,
                        maxSideFrictionF: 0.14,
                        runoffLengthMethod: 'formula' as const,
                        maxGradePercent: 5,
                      },
                    };
                    const geoAlignments = alignments.map((al) => ({
                      id: al.id,
                      name: al.name,
                      mode: (al.gaugeMm > 0 ? 'railway' : 'highway') as 'railway' | 'highway',
                      crsCode: cfg.coordinateSystem || 'EPSG:32646',
                      startStation: al.startChainage,
                      startPoint: al.pis[0] ? { x: al.pis[0].x, y: al.pis[0].y } : { x: 0, y: 0 },
                      initialAzimuthDeg: 0,
                      pis: al.pis.map((p, idx) => ({
                        id: `pi_${idx + 1}`,
                        station: al.startChainage + idx * 100,
                        point: { x: p.x, y: p.y },
                        radiusM: p.radius || 0,
                        spiral: p.spiralLength > 0 ? { entryLengthM: p.spiralLength, exitLengthM: p.spiralLength, spiralType: 'clothoid' as const } : undefined,
                      })),
                    }));
                    const geoProfiles = (doc.civilProfiles || []).map((pr) => ({
                      id: pr.id,
                      alignmentId: pr.alignmentId,
                      name: pr.name,
                      kind: 'DESIGN_PROFILE' as const,
                      pvis: pr.pvis.map((pv) => ({
                        id: pv.id,
                        station: pv.station,
                        elevationM: pv.elevation,
                        curveType: pv.curveLength > 0 ? ('PARABOLIC_SYMMETRIC' as const) : ('NONE' as const),
                        curveLengthM: pv.curveLength,
                      })),
                    }));
                    const model: CorridorProjectModel = {
                      schemaVersion: '1.0',
                      mode: isRail ? 'railway' : 'highway',
                      units: { length: 'm', angle: 'deg' },
                      standards: stds,
                      alignments: geoAlignments,
                      profiles: geoProfiles,
                      cantAndSuperelevation: geoAlignments.flatMap((a) => computeCantOrSuperelevation(a, stds)),
                    };
                    const issues = validateCorridorProjectModel(model);
                    if (issues.length > 0) {
                      onUpdateDocument((prev) => {
                        let next = prev;
                        for (const iss of issues) {
                          next = appendCivilEvent(next, 'warning', iss.category, iss.message);
                        }
                        return next;
                      }, false);
                      onStatusMessage?.(`Validated model: ${issues.length} warning(s) logged to Panorama.`);
                    } else {
                      onStatusMessage?.('Validated Corridor Model: 0 warnings.');
                    }
                    downloadText('cad-master-corridor-model.json', JSON.stringify(model, null, 2), 'application/json');
                  }}
                  className="px-2.5 py-1 rounded bg-[#0284c7] hover:bg-[#0ea5e9] disabled:opacity-40 text-white text-[10px]"
                >
                  Validate & Export JSON Model
                </button>
              </div>
            </div>
          )}

          {/* TAB 7: PANORAMA (EVENT VIEWER) */}
          {activeTab === 'panorama' && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                {(['all', 'info', 'warning', 'error'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setPanoramaFilter(lvl)}
                    className={`px-2 py-0.5 rounded text-[10px] uppercase font-semibold ${
                      panoramaFilter === lvl ? 'bg-[#2563eb] text-white' : 'bg-[#222938] text-slate-300'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => onUpdateDocument((prev) => ({ ...prev, civilEventLog: [] }), false)}
                  className="ml-auto px-2 py-0.5 rounded bg-[#334155] hover:bg-[#475569] text-[10px]"
                >
                  Clear Log
                </button>
              </div>
              {filteredEvents.length === 0 ? (
                <div className="p-4 text-center rounded border border-dashed border-[#364152] bg-[#141923] text-slate-400">
                  Panorama Event Viewer is empty. Civil 3D operations, hydraulic checks, and LandXML imports log here.
                </div>
              ) : (
                <div className="space-y-1 max-h-[380px] overflow-y-auto">
                  {filteredEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-start gap-2 px-2.5 py-1.5 rounded bg-[#1f2634] border border-[#2f3949] text-[10px]"
                    >
                      <span className="text-slate-400 font-mono shrink-0">{ev.timestamp}</span>
                      <span
                        className={`px-1.5 rounded font-semibold uppercase shrink-0 ${
                          ev.level === 'error'
                            ? 'bg-rose-500/25 text-rose-300'
                            : ev.level === 'warning'
                            ? 'bg-amber-500/25 text-amber-300'
                            : 'bg-sky-500/20 text-sky-300'
                        }`}
                      >
                        {ev.category}
                      </span>
                      <span className="text-slate-200">{ev.message}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </UniversalWindow>
  );
};
