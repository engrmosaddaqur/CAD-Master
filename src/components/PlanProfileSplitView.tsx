import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Columns2,
  Link2,
  Link2Off,
  PanelLeft,
  PanelRight,
  RefreshCw,
  Rows2,
  Search,
} from 'lucide-react';
import { UniversalWindow } from './UniversalWindow';
import {
  clampSplitRatio,
  DEFAULT_CAD_UI_STATE,
  propagateOutOfDate,
  resolveResponsiveLayout,
  type CadUiState,
  type DataBandId,
  type SelectionTarget,
  type SplitOrientation,
} from '../engine/cadUiState';
import {
  computeAlignment,
  computeCantOrSuperelevation,
  computeProfile,
  evalProfileAtStation,
  type HorizontalAlignment,
  type VerticalProfile,
} from '../engine/cad-master-geometry';
import { appendCivilEvent, createDefaultDesignProfile, sampleExistingGroundProfile } from '../engine/civil3dEngineering';
import { formatChainageLabel } from '../engine/civilRailwayTools';
import type { DrawingDocument } from '../engine/types';

interface PlanProfileSplitViewProps {
  doc: DrawingDocument;
  onUpdateDocument: (updater: (prev: DrawingDocument) => DrawingDocument, pushHistory?: boolean) => void;
  onClose: () => void;
  onStatusMessage?: (msg: string) => void;
}

const BAND_META: Array<{ id: DataBandId; label: string }> = [
  { id: 'station', label: 'Station' },
  { id: 'eg', label: 'EG Elev' },
  { id: 'fg', label: 'FG Elev' },
  { id: 'cut_fill', label: 'Cut/Fill' },
  { id: 'grade', label: 'Grade %' },
  { id: 'horiz_geom', label: 'Horiz. R' },
];

export const PlanProfileSplitView: React.FC<PlanProfileSplitViewProps> = ({
  doc,
  onUpdateDocument,
  onClose,
  onStatusMessage,
}) => {
  const [ui, setUi] = useState<CadUiState>(() => {
    const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const lay = resolveResponsiveLayout(w);
    return {
      ...DEFAULT_CAD_UI_STATE,
      toolspace: { ...DEFAULT_CAD_UI_STATE.toolspace, dock: lay.toolspaceDock },
      properties: { ...DEFAULT_CAD_UI_STATE.properties, dock: lay.propertiesDock },
      splitViewport: { ...DEFAULT_CAD_UI_STATE.splitViewport, orientation: lay.defaultOrientation },
    };
  });
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );
  const [jumpStationText, setJumpStationText] = useState('');
  const [draftProp, setDraftProp] = useState<Record<string, string>>({});
  const rafRef = useRef<number | null>(null);
  const pendingStationRef = useRef<number | null>(null);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const draggingSplitRef = useRef(false);

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const layout = resolveResponsiveLayout(viewportWidth);
  const alignments = doc.civilAlignments || [];
  const activeDocAln = alignments[0] || null;

  // Build unified geometry alignment from doc
  const computedAln = useMemo(() => {
    if (!activeDocAln) return null;
    const al: HorizontalAlignment = {
      id: activeDocAln.id,
      name: activeDocAln.name,
      mode: activeDocAln.gaugeMm > 0 ? 'railway' : 'highway',
      crsCode: doc.settings.civil3dWorld?.coordinateSystem || 'EPSG:32646',
      startStation: activeDocAln.startChainage,
      startPoint: activeDocAln.pis[0] ? { x: activeDocAln.pis[0].x, y: activeDocAln.pis[0].y } : { x: 0, y: 0 },
      initialAzimuthDeg: 0,
      pis: activeDocAln.pis.map((p, idx) => ({
        id: `pi_${idx + 1}`,
        station: activeDocAln.startChainage + idx * 100,
        point: { x: p.x, y: p.y },
        radiusM: idx === 0 || idx === activeDocAln.pis.length - 1 ? 0 : p.radius || 45,
        spiral: p.spiralLength > 0 ? { entryLengthM: p.spiralLength, exitLengthM: p.spiralLength, spiralType: 'clothoid' } : undefined,
      })),
    };
    return computeAlignment(al);
  }, [activeDocAln, doc.settings.civil3dWorld?.coordinateSystem]);

  const egLine = useMemo(
    () => (activeDocAln ? sampleExistingGroundProfile(doc.cogoPoints || [], activeDocAln, 10) : []),
    [activeDocAln, doc.cogoPoints]
  );

  const computedProfile = useMemo(() => {
    if (!activeDocAln) return null;
    const docProf =
      (doc.civilProfiles || []).find((p) => p.alignmentId === activeDocAln.id) ||
      createDefaultDesignProfile(doc, activeDocAln.id);
    if (!docProf) return null;
    const vp: VerticalProfile = {
      id: docProf.id,
      alignmentId: docProf.alignmentId,
      name: docProf.name,
      kind: 'DESIGN_PROFILE',
      pvis: docProf.pvis.map((pv) => ({
        id: pv.id,
        station: pv.station,
        elevationM: pv.elevation,
        curveType: pv.curveLength > 0 ? 'PARABOLIC_SYMMETRIC' : 'NONE',
        curveLengthM: pv.curveLength,
      })),
    };
    return computeProfile(vp, activeDocAln.gaugeMm > 0 ? 0.5 : 5);
  }, [activeDocAln, doc]);

  const cantRecords = useMemo(() => {
    if (!computedAln) return [];
    const stds = {
      railway: {
        gaugeMm: activeDocAln?.gaugeMm || 1676,
        designSpeedKmh: activeDocAln?.designSpeedKmh || 120,
        maxCantMm: activeDocAln?.maxCantMm || 165,
        maxCantDeficiencyMm: 100,
        maxGradientPercent: 0.5,
      },
      highway: {
        designSpeedKmh: activeDocAln?.designSpeedKmh || 100,
        maxSuperelevationPct: 8,
        maxSideFrictionF: 0.14,
        runoffLengthMethod: 'formula' as const,
        maxGradePercent: 5,
      },
    };
    return computeCantOrSuperelevation(computedAln.alignment, stds);
  }, [computedAln, activeDocAln]);

  const scheduleActiveStation = (sta: number | null) => {
    if (!ui.splitViewport.stationSyncEnabled) return;
    pendingStationRef.current = sta;
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      setUi((prev) => ({
        ...prev,
        splitViewport: { ...prev.splitViewport, activeStation: pendingStationRef.current },
      }));
    });
  };

  const selection: SelectionTarget = ui.properties.selection[0] || { kind: 'NONE' };
  const setSelection = (sel: SelectionTarget) =>
    setUi((prev) => ({
      ...prev,
      toolspace: { ...prev.toolspace, selectedNodeId: sel.id },
      properties: { ...prev.properties, selection: [sel], isEditingDraft: false },
    }));

  const handleRebuild = () => {
    setUi((prev) => ({ ...prev, toolspace: { ...prev.toolspace, outOfDateIds: [] } }));
    onUpdateDocument(
      (prev) =>
        appendCivilEvent(
          prev,
          'info',
          'Corridor Rebuild',
          `Rebuilt profiles, cant, and corridors for "${activeDocAln?.name || 'Active Alignment'}".`
        ),
      false
    );
    onStatusMessage?.('Rebuilt dependent Profiles, Cant, and Corridors.');
  };

  // Commit-on-Enter/blur property editor updater (never recalculates on every keystroke)
  const commitAlignmentField = (field: 'name' | 'designSpeedKmh' | 'gaugeMm' | 'startChainage', rawVal: string) => {
    if (!activeDocAln) return;
    onUpdateDocument((prev) => {
      const nextAlns = (prev.civilAlignments || []).map((a) => {
        if (a.id !== activeDocAln.id) return a;
        if (field === 'name') return { ...a, name: rawVal.trim() || a.name };
        const num = Number(rawVal);
        if (!Number.isFinite(num)) return a;
        return { ...a, [field]: num };
      });
      return { ...prev, civilAlignments: nextAlns };
    }, true);
    setUi((prev) => ({
      ...prev,
      toolspace: {
        ...prev.toolspace,
        outOfDateIds: propagateOutOfDate(prev.toolspace.outOfDateIds, { kind: 'ALIGNMENT', id: activeDocAln.id }),
      },
      properties: { ...prev.properties, isEditingDraft: false },
    }));
  };

  const commitPiField = (piIndex: number, field: 'radius' | 'spiralLength', rawVal: string) => {
    if (!activeDocAln) return;
    const num = Number(rawVal);
    if (!Number.isFinite(num) || num < 0) return;
    onUpdateDocument((prev) => ({
      ...prev,
      civilAlignments: (prev.civilAlignments || []).map((a) =>
        a.id !== activeDocAln.id
          ? a
          : { ...a, pis: a.pis.map((p, i) => (i === piIndex ? { ...p, [field]: num } : p)) }
      ),
    }), true);
    setUi((prev) => ({
      ...prev,
      toolspace: {
        ...prev.toolspace,
        outOfDateIds: propagateOutOfDate(prev.toolspace.outOfDateIds, {
          kind: 'PI',
          id: `pi_${piIndex + 1}`,
          parentId: activeDocAln.id,
        }),
      },
      properties: { ...prev.properties, isEditingDraft: false },
    }));
  };

  const commitPviField = (pviId: string, field: 'station' | 'elevation' | 'curveLength', rawVal: string) => {
    if (!activeDocAln || !computedProfile) return;
    const num = Number(rawVal);
    if (!Number.isFinite(num)) return;
    onUpdateDocument((prev) => {
      const existing = (prev.civilProfiles || []).find((p) => p.alignmentId === activeDocAln.id);
      const base = existing || createDefaultDesignProfile(prev, activeDocAln.id);
      if (!base) return prev;
      const nextProf = {
        ...base,
        pvis: base.pvis.map((pv) => (pv.id === pviId ? { ...pv, [field]: num } : pv)),
      };
      const others = (prev.civilProfiles || []).filter((p) => p.alignmentId !== activeDocAln.id);
      return { ...prev, civilProfiles: [...others, nextProf] };
    }, true);
    setUi((prev) => ({
      ...prev,
      toolspace: {
        ...prev.toolspace,
        outOfDateIds: propagateOutOfDate(prev.toolspace.outOfDateIds, {
          kind: 'PVI',
          id: pviId,
          parentId: computedProfile.profile.id,
        }),
      },
      properties: { ...prev.properties, isEditingDraft: false },
    }));
  };

  const filterQ = ui.toolspace.filterText.trim().toLowerCase();
  const minSta = egLine[0]?.station ?? activeDocAln?.startChainage ?? 0;
  const maxSta = Math.max(minSta + 1, egLine[egLine.length - 1]?.station ?? minSta + 100);
  const activeSta = ui.splitViewport.activeStation;
  const outOfDate = ui.toolspace.outOfDateIds.length > 0;

  // Plan SVG bounds
  const renderPlanPane = () => {
    if (!computedAln || !activeDocAln || activeDocAln.pis.length < 2) {
      return (
        <div className="h-full flex items-center justify-center text-[11px] text-slate-400 bg-[#141923]">
          No horizontal alignment loaded. Create one in Civil 3D to activate Plan view.
        </div>
      );
    }
    const pts = activeDocAln.pis;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const W = 520, H = 260, pad = 28;
    const spanX = Math.max(10, maxX - minX);
    const spanY = Math.max(10, maxY - minY);
    const sx = (x: number) => pad + ((x - minX) / spanX) * (W - pad * 2);
    const sy = (y: number) => H - pad - ((y - minY) / spanY) * (H - pad * 2);

    const activeSample =
      activeSta !== null && egLine.length > 0
        ? egLine.reduce((b, c) => (Math.abs(c.station - activeSta) < Math.abs(b.station - activeSta) ? c : b))
        : null;

    return (
      <div className="relative w-full h-full bg-[#141923] flex flex-col">
        <div className="px-2 py-1 text-[9.5px] font-semibold uppercase tracking-wider text-slate-300 border-b border-[#252f40] flex justify-between">
          <span>Plan View — {activeDocAln.name}</span>
          <span className="text-sky-300">{activeDocAln.gaugeMm > 0 ? `Rail ${activeDocAln.gaugeMm}mm` : 'Highway'}</span>
        </div>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="flex-1 w-full h-full cursor-crosshair"
          onPointerMove={(e) => {
            if (!egLine.length) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const px = ((e.clientX - rect.left) / rect.width) * W;
            const py = ((e.clientY - rect.top) / rect.height) * H;
            let best = egLine[0];
            let bestD = Infinity;
            for (const s of egLine) {
              const d = Math.hypot(sx(s.x) - px, sy(s.y) - py);
              if (d < bestD) {
                bestD = d;
                best = s;
              }
            }
            scheduleActiveStation(best.station);
          }}
        >
          <polyline
            points={pts.map((p) => `${sx(p.x)},${sy(p.y)}`).join(' ')}
            fill="none"
            stroke="#38bdf8"
            strokeWidth={2.2}
          />
          {pts.map((p, i) => {
            const isSel = selection.kind === 'PI' && selection.id === `pi_${i + 1}`;
            return (
              <g key={i} className="cursor-pointer" onClick={() => setSelection({ kind: 'PI', id: `pi_${i + 1}`, parentId: activeDocAln.id })}>
                <circle cx={sx(p.x)} cy={sy(p.y)} r={isSel ? 6.5 : 4.5} fill={isSel ? '#f97316' : '#facc15'} stroke="#0f172a" strokeWidth={1.2} />
                <text x={sx(p.x) + 7} y={sy(p.y) - 6} fontSize={8.5} fill="#e2e8f0">
                  PI-{i + 1} {p.radius > 0 ? `(R=${p.radius})` : ''}
                </text>
              </g>
            );
          })}
          {activeSample && (
            <g>
              <circle cx={sx(activeSample.x)} cy={sy(activeSample.y)} r={6} fill="none" stroke="#f43f5e" strokeWidth={1.8} />
              <text x={sx(activeSample.x) + 8} y={sy(activeSample.y) + 12} fontSize={8.5} fill="#fda4af">
                {formatChainageLabel(activeSample.station)}
              </text>
            </g>
          )}
        </svg>
      </div>
    );
  };

  // Profile SVG + Data Bands
  const renderProfilePane = () => {
    if (!egLine.length || !computedProfile) {
      return (
        <div className="h-full flex items-center justify-center text-[11px] text-slate-400 bg-[#141923]">
          No profile data yet.
        </div>
      );
    }
    const vEx = Math.max(1, ui.splitViewport.verticalExaggeration);
    const fgPts = egLine.map((p) => ({
      station: p.station,
      fg: evalProfileAtStation(computedProfile.profile, p.station),
    }));
    const allZ = [...egLine.map((p) => p.egElev), ...fgPts.map((p) => p.fg)];
    const zMinRaw = Math.min(...allZ);
    const zMaxRaw = Math.max(...allZ);
    const zMid = (zMinRaw + zMaxRaw) * 0.5;
    const zHalf = Math.max(2, ((zMaxRaw - zMinRaw) * 0.6) / Math.max(0.4, vEx * 0.35));
    const minZ = zMid - zHalf;
    const maxZ = zMid + zHalf;

    const W = 520, H = 185, padL = 42, padR = 16, padT = 14, padB = 18;
    const sx = (s: number) => padL + ((s - minSta) / (maxSta - minSta)) * (W - padL - padR);
    const sy = (z: number) => H - padB - ((z - minZ) / Math.max(0.5, maxZ - minZ)) * (H - padT - padB);

    const bandSamples = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const target = minSta + t * (maxSta - minSta);
      const eg = egLine.reduce((b, c) => (Math.abs(c.station - target) < Math.abs(b.station - target) ? c : b));
      const fg = evalProfileAtStation(computedProfile.profile, target);
      return { sta: target, eg: eg.egElev, fg, diff: fg - eg.egElev };
    });

    return (
      <div className="w-full h-full bg-[#141923] flex flex-col">
        <div className="px-2 py-1 text-[9.5px] font-semibold uppercase tracking-wider text-slate-300 border-b border-[#252f40] flex justify-between">
          <span>Profile View — {computedProfile.profile.name}</span>
          <span className="text-emerald-300">VEx {vEx}x</span>
        </div>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="flex-1 w-full cursor-crosshair"
          onPointerMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const px = ((e.clientX - rect.left) / rect.width) * W;
            const frac = Math.max(0, Math.min(1, (px - padL) / (W - padL - padR)));
            scheduleActiveStation(minSta + frac * (maxSta - minSta));
          }}
        >
          <polyline points={egLine.map((p) => `${sx(p.station)},${sy(p.egElev)}`).join(' ')} fill="none" stroke="#22c55e" strokeWidth={1.6} />
          <polyline points={fgPts.map((p) => `${sx(p.station)},${sy(p.fg)}`).join(' ')} fill="none" stroke="#38bdf8" strokeWidth={2.1} />
          {computedProfile.profile.pvis.map((pv) => {
            const isSel = selection.kind === 'PVI' && selection.id === pv.id;
            return (
              <circle
                key={pv.id}
                cx={sx(pv.station)}
                cy={sy(pv.elevationM)}
                r={isSel ? 5.5 : 3.8}
                fill={isSel ? '#f43f5e' : '#f59e0b'}
                stroke="#0f172a"
                className="cursor-pointer"
                onClick={() => setSelection({ kind: 'PVI', id: pv.id, parentId: computedProfile.profile.id })}
              />
            );
          })}
          {activeSta !== null && (
            <g>
              <line x1={sx(activeSta)} y1={padT} x2={sx(activeSta)} y2={H - padB} stroke="#f43f5e" strokeDasharray="3 2" strokeWidth={1.3} />
              <text x={Math.min(W - 55, sx(activeSta) + 4)} y={padT + 9} fontSize={8.5} fill="#fda4af">
                {formatChainageLabel(activeSta)}
              </text>
            </g>
          )}
        </svg>

        {/* Data Bands */}
        <div className="border-t border-[#252f40] bg-[#10151e] px-2 py-1 space-y-0.5 text-[9px] font-mono-cad">
          {BAND_META.filter((b) => ui.splitViewport.activeBands.includes(b.id)).map((band) => (
            <div key={band.id} className="grid grid-cols-6 gap-1 border-b border-[#1c2432] last:border-b-0 py-0.5">
              <span className="text-slate-400 font-sans font-semibold">{band.label}</span>
              {bandSamples.map((s, idx) => (
                <span key={idx} className="text-right tabular-nums text-slate-200">
                  {band.id === 'station' && formatChainageLabel(s.sta)}
                  {band.id === 'eg' && s.eg.toFixed(2)}
                  {band.id === 'fg' && s.fg.toFixed(2)}
                  {band.id === 'cut_fill' && (
                    <span className={s.diff >= 0 ? 'text-sky-300' : 'text-rose-300'}>
                      {s.diff >= 0 ? `+${s.diff.toFixed(2)}` : s.diff.toFixed(2)}
                    </span>
                  )}
                  {band.id === 'grade' && (
                    `${(computedProfile.profile.pvis[Math.min(idx, computedProfile.profile.pvis.length - 1)]?.gradeInPct ?? 0).toFixed(2)}%`
                  )}
                  {band.id === 'horiz_geom' && (activeDocAln?.pis[1]?.radius ? `R${activeDocAln.pis[1].radius}` : 'TAN')}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  };

  // Properties Inspector (commit on Enter or blur; computed fields read-only)
  const renderProperties = () => {
    const selectedPiIdx =
      selection.kind === 'PI' && selection.id ? Number(selection.id.replace('pi_', '')) - 1 : -1;
    const selectedPi = selectedPiIdx >= 0 ? activeDocAln?.pis[selectedPiIdx] : null;
    const computedPi = selectedPiIdx >= 0 ? computedAln?.alignment.pis[selectedPiIdx] : null;
    const selectedPvi =
      selection.kind === 'PVI'
        ? computedProfile?.profile.pvis.find((p) => p.id === selection.id)
        : null;
    const cantRec = cantRecords.find((c) => c.id === `cant_pi_${selectedPiIdx + 1}` || c.id === `sup_pi_${selectedPiIdx + 1}`);

    const fieldInput = (key: string, value: string, onCommit: (v: string) => void) => (
      <input
        value={draftProp[key] ?? value}
        onChange={(e) => {
          setDraftProp((prev) => ({ ...prev, [key]: e.target.value }));
          setUi((prev) => ({ ...prev, properties: { ...prev.properties, isEditingDraft: true } }));
        }}
        onBlur={() => {
          if (draftProp[key] !== undefined) {
            onCommit(draftProp[key]);
            setDraftProp((prev) => {
              const copy = { ...prev };
              delete copy[key];
              return copy;
            });
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            (e.currentTarget as HTMLInputElement).blur();
          }
        }}
        className="w-full px-1.5 py-0.5 rounded bg-[#141923] border border-[#384355] text-[10px] text-slate-100 focus:outline-none focus:border-[#38bdf8]"
      />
    );

    return (
      <div className="h-full overflow-y-auto bg-[#1b212d] border-l border-[#2f3949] p-2 space-y-2 text-[10px]">
        <div className="font-semibold uppercase tracking-wider text-slate-300 border-b border-[#2f3949] pb-1">
          Properties ({selection.kind})
        </div>

        {selection.kind === 'NONE' && (
          <div className="space-y-1 text-slate-300">
            <div>Mode: <b className="text-sky-300">{activeDocAln?.gaugeMm ? 'Railway' : 'Highway'}</b></div>
            <div>Units: <b>{doc.settings.units || 'm'}</b></div>
            <div>Active Layer: <b>{doc.activeLayerId}</b></div>
            <div className="text-slate-400 pt-1">Click a PI, PVI, or Tree node to edit geometry. Edits commit on Enter/blur.</div>
          </div>
        )}

        {selection.kind === 'ALIGNMENT' && activeDocAln && (
          <div className="space-y-1.5">
            <label className="block"><span className="text-slate-400">Name</span>{fieldInput('aln_name', activeDocAln.name, (v) => commitAlignmentField('name', v))}</label>
            <label className="block"><span className="text-slate-400">Start Station</span>{fieldInput('aln_sta', String(activeDocAln.startChainage), (v) => commitAlignmentField('startChainage', v))}</label>
            <label className="block"><span className="text-slate-400">Design Speed (km/h)</span>{fieldInput('aln_spd', String(activeDocAln.designSpeedKmh), (v) => commitAlignmentField('designSpeedKmh', v))}</label>
            <label className="block"><span className="text-slate-400">Gauge (mm, 0=Hwy)</span>{fieldInput('aln_gg', String(activeDocAln.gaugeMm), (v) => commitAlignmentField('gaugeMm', v))}</label>
          </div>
        )}

        {selection.kind === 'PI' && selectedPi && computedPi && (
          <div className="space-y-1.5">
            <div className="font-semibold text-amber-300">PI-{selectedPiIdx + 1}</div>
            <label className="block"><span className="text-slate-400">Radius R (m)</span>{fieldInput(`pi_r_${selectedPiIdx}`, String(selectedPi.radius), (v) => commitPiField(selectedPiIdx, 'radius', v))}</label>
            <label className="block"><span className="text-slate-400">Spiral Ls (m)</span>{fieldInput(`pi_ls_${selectedPiIdx}`, String(selectedPi.spiralLength), (v) => commitPiField(selectedPiIdx, 'spiralLength', v))}</label>
            <div className="pt-1 border-t border-[#2f3949] space-y-0.5 text-slate-400">
              <div className="text-[9px] uppercase text-slate-500">Computed (Read-only)</div>
              <div>Δ: <b className="text-slate-200">{(computedPi.deflectionAngleDeg ?? 0).toFixed(2)}°</b></div>
              <div>T: <b className="text-slate-200">{(computedPi.tangentLengthM ?? 0).toFixed(2)} m</b></div>
              <div>Lc: <b className="text-slate-200">{(computedPi.curveLengthM ?? 0).toFixed(2)} m</b></div>
              {cantRec && (
                <div className={`mt-1 px-1.5 py-0.5 rounded border ${cantRec.compliant === false ? 'border-amber-500/70 text-amber-300 bg-amber-500/10' : 'border-emerald-500/40 text-emerald-300 bg-emerald-500/10'}`}>
                  {cantRec.mode === 'railway'
                    ? `Ca ${cantRec.appliedCantMm?.toFixed(0)}mm · Cd ${cantRec.cantDeficiencyMm?.toFixed(0)}mm`
                    : `e ${cantRec.superelevationPct?.toFixed(1)}%`}
                </div>
              )}
            </div>
          </div>
        )}

        {selection.kind === 'PVI' && selectedPvi && (
          <div className="space-y-1.5">
            <div className="font-semibold text-sky-300">PVI {selectedPvi.id}</div>
            <label className="block"><span className="text-slate-400">Station</span>{fieldInput(`pvi_s_${selectedPvi.id}`, String(selectedPvi.station), (v) => commitPviField(selectedPvi.id, 'station', v))}</label>
            <label className="block"><span className="text-slate-400">Elevation z (m)</span>{fieldInput(`pvi_z_${selectedPvi.id}`, String(selectedPvi.elevationM), (v) => commitPviField(selectedPvi.id, 'elevation', v))}</label>
            <label className="block"><span className="text-slate-400">Curve Length L</span>{fieldInput(`pvi_l_${selectedPvi.id}`, String(selectedPvi.curveLengthM), (v) => commitPviField(selectedPvi.id, 'curveLength', v))}</label>
            <div className="pt-1 border-t border-[#2f3949] space-y-0.5 text-slate-400">
              <div className="text-[9px] uppercase text-slate-500">Computed (Read-only)</div>
              <div>g1 / g2: <b className="text-slate-200">{(selectedPvi.gradeInPct ?? 0).toFixed(2)}% / {(selectedPvi.gradeOutPct ?? 0).toFixed(2)}%</b></div>
              <div>K-Value: <b className="text-slate-200">{selectedPvi.kValueMPerPct ? selectedPvi.kValueMPerPct.toFixed(1) : '—'}</b></div>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderToolspace = () => (
    <div className="h-full overflow-y-auto bg-[#1b212d] border-r border-[#2f3949] p-2 space-y-2 text-[10px]">
      <div className="flex gap-1">
        {(['prospector', 'settings'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setUi((p) => ({ ...p, toolspace: { ...p.toolspace, activeTab: t } }))}
            className={`flex-1 py-0.5 rounded uppercase font-semibold text-[9.5px] ${
              ui.toolspace.activeTab === t ? 'bg-[#2563eb] text-white' : 'bg-[#252d3d] text-slate-300'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {ui.toolspace.activeTab === 'prospector' ? (
        <>
          <div className="relative">
            <Search size={10} className="absolute left-1.5 top-1.5 text-slate-400" />
            <input
              value={ui.toolspace.filterText}
              onChange={(e) => setUi((p) => ({ ...p, toolspace: { ...p.toolspace, filterText: e.target.value } }))}
              placeholder="Filter name / station..."
              className="w-full pl-5 pr-1.5 py-0.5 rounded bg-[#141923] border border-[#364152] text-[10px]"
            />
          </div>
          {outOfDate && (
            <button
              type="button"
              onClick={handleRebuild}
              className="w-full flex items-center justify-center gap-1 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/60 text-amber-200 font-semibold"
            >
              <RefreshCw size={10} /> Rebuild ({ui.toolspace.outOfDateIds.length})
            </button>
          )}
          {activeDocAln && (
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setSelection({ kind: 'ALIGNMENT', id: activeDocAln.id })}
                className={`w-full text-left px-1.5 py-1 rounded flex justify-between items-center ${
                  selection.kind === 'ALIGNMENT' ? 'bg-[#1d4ed8] text-white' : 'hover:bg-[#273041] text-slate-200'
                }`}
              >
                <span className="truncate font-semibold">{activeDocAln.name}</span>
                <span className={`text-[8.5px] px-1 rounded ${outOfDate ? 'bg-amber-500/30 text-amber-200' : 'bg-emerald-500/20 text-emerald-300'}`}>
                  {outOfDate ? 'Out of date' : 'Up to date'}
                </span>
              </button>
              <div className="pl-2 space-y-0.5">
                {activeDocAln.pis
                  .map((p, i) => ({ p, i, label: `PI-${i + 1} (R=${p.radius})` }))
                  .filter((x) => !filterQ || x.label.toLowerCase().includes(filterQ))
                  .map(({ i, label }) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setSelection({ kind: 'PI', id: `pi_${i + 1}`, parentId: activeDocAln.id })}
                      className={`w-full text-left px-1.5 py-0.5 rounded ${
                        selection.kind === 'PI' && selection.id === `pi_${i + 1}` ? 'bg-[#0369a1] text-white' : 'hover:bg-[#273041] text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
              </div>
              {computedProfile && (
                <div className="pt-1 space-y-0.5">
                  <div className="text-[9px] uppercase text-slate-400 font-semibold">Design Profile PVIs</div>
                  {computedProfile.profile.pvis
                    .filter((pv) => !filterQ || pv.id.toLowerCase().includes(filterQ) || String(pv.station).includes(filterQ))
                    .map((pv) => (
                      <button
                        key={pv.id}
                        type="button"
                        onClick={() => setSelection({ kind: 'PVI', id: pv.id, parentId: computedProfile.profile.id })}
                        className={`w-full text-left px-1.5 py-0.5 rounded ${
                          selection.kind === 'PVI' && selection.id === pv.id ? 'bg-[#0369a1] text-white' : 'hover:bg-[#273041] text-slate-300'
                        }`}
                      >
                        Sta {pv.station.toFixed(0)} · z {pv.elevationM.toFixed(2)}
                      </button>
                    ))}
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-2 text-slate-300">
          <div>CRS: <b className="text-sky-300">{doc.settings.civil3dWorld?.coordinateSystem || 'EPSG:32646'}</b></div>
          <div className="space-y-1">
            <div className="text-[9px] uppercase text-slate-400 font-semibold">Data Bands</div>
            {BAND_META.map((b) => (
              <label key={b.id} className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ui.splitViewport.activeBands.includes(b.id)}
                  onChange={() =>
                    setUi((prev) => {
                      const has = prev.splitViewport.activeBands.includes(b.id);
                      const activeBands = has
                        ? prev.splitViewport.activeBands.filter((x) => x !== b.id)
                        : [...prev.splitViewport.activeBands, b.id];
                      return { ...prev, splitViewport: { ...prev.splitViewport, activeBands } };
                    })
                  }
                />
                <span>{b.label}</span>
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const orient = ui.splitViewport.orientation;
  const splitPct = Math.round(ui.splitViewport.splitRatio * 100);

  return (
    <UniversalWindow
      title="Plan-Profile Split Viewport"
      subtitle={`Layout: ${layout.tier.toUpperCase()} · Synced Station Crosshair · Live Properties`}
      icon={<Columns2 className="w-4 h-4 text-[#38bdf8]" />}
      width="max-w-6xl"
      initialHeight={620}
      zIndexClass="z-[125]"
      onClose={onClose}
    >
      <div className="flex flex-col h-full bg-[#161b24] text-[#e2e8f0] text-[10.5px]">
        {/* Sync Bar */}
        <div className="flex flex-wrap items-center gap-1.5 px-2 py-1.5 bg-[#1d2430] border-b border-[#2f3949]">
          <button
            type="button"
            onClick={() => setUi((p) => ({ ...p, toolspace: { ...p.toolspace, dock: p.toolspace.dock === 'hidden' ? 'left' : 'hidden' } }))}
            className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#273041] hover:bg-[#334155]"
            title="Toggle Toolspace"
          >
            <PanelLeft size={12} /> Tree
          </button>
          <button
            type="button"
            onClick={() =>
              setUi((p) => ({
                ...p,
                splitViewport: { ...p.splitViewport, stationSyncEnabled: !p.splitViewport.stationSyncEnabled },
              }))
            }
            className={`flex items-center gap-1 px-2 py-0.5 rounded font-medium ${
              ui.splitViewport.stationSyncEnabled ? 'bg-[#0284c7] text-white' : 'bg-[#273041] text-slate-300'
            }`}
          >
            {ui.splitViewport.stationSyncEnabled ? <Link2 size={12} /> : <Link2Off size={12} />}
            Sync Cursor
          </button>
          <div className="flex items-center gap-1 ml-1">
            {([
              ['horizontal', 'H-Split', <Columns2 key="h" size={12} />],
              ['vertical', 'V-Split', <Rows2 key="v" size={12} />],
              ['plan_only', 'Plan', null],
              ['profile_only', 'Profile', null],
            ] as Array<[SplitOrientation, string, React.ReactNode]>).map(([id, lbl, ic]) => (
              <button
                key={id}
                type="button"
                onClick={() => setUi((p) => ({ ...p, splitViewport: { ...p.splitViewport, orientation: id } }))}
                className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] ${
                  orient === id ? 'bg-[#2563eb] text-white' : 'bg-[#273041] text-slate-300'
                }`}
              >
                {ic}
                {lbl}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-1 ml-1">
            <span className="text-slate-400">VEx:</span>
            <select
              value={ui.splitViewport.verticalExaggeration}
              onChange={(e) => setUi((p) => ({ ...p, splitViewport: { ...p.splitViewport, verticalExaggeration: Number(e.target.value) } }))}
              className="px-1 py-0.5 rounded bg-[#141923] border border-[#364152]"
            >
              {[1, 2, 5, 10].map((v) => <option key={v} value={v}>{v}x</option>)}
            </select>
          </label>
          <div className="flex items-center gap-1 ml-auto">
            <input
              value={jumpStationText}
              onChange={(e) => setJumpStationText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  const n = Number(jumpStationText);
                  if (Number.isFinite(n)) scheduleActiveStation(n);
                }
              }}
              placeholder="Jump Sta"
              className="w-18 px-1.5 py-0.5 rounded bg-[#141923] border border-[#364152] text-[10px]"
            />
            {activeSta !== null && (
              <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-200 font-mono-cad text-[9.5px]">
                {formatChainageLabel(activeSta)}
              </span>
            )}
            {outOfDate && (
              <span className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 text-[9.5px]">
                <AlertTriangle size={10} /> Out of date
              </span>
            )}
            <button
              type="button"
              onClick={() => setUi((p) => ({ ...p, properties: { ...p.properties, dock: p.properties.dock === 'hidden' ? 'right' : 'hidden' } }))}
              className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#273041] hover:bg-[#334155]"
            >
              <PanelRight size={12} /> Props
            </button>
          </div>
        </div>

        {/* Main Tri-Pane Layout */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {ui.toolspace.dock === 'left' && (
            <div className="w-[210px] shrink-0 h-full overflow-hidden">{renderToolspace()}</div>
          )}

          {/* Split Viewport Center */}
          <div
            ref={splitContainerRef}
            className={`flex-1 flex min-w-0 min-h-0 ${orient === 'vertical' ? 'flex-col' : 'flex-row'}`}
            onPointerMove={(e) => {
              if (!draggingSplitRef.current || !splitContainerRef.current) return;
              const rect = splitContainerRef.current.getBoundingClientRect();
              const ratio =
                orient === 'vertical'
                  ? (e.clientY - rect.top) / Math.max(1, rect.height)
                  : (e.clientX - rect.left) / Math.max(1, rect.width);
              setUi((p) => ({ ...p, splitViewport: { ...p.splitViewport, splitRatio: clampSplitRatio(ratio) } }));
            }}
            onPointerUp={() => { draggingSplitRef.current = false; }}
            onPointerLeave={() => { draggingSplitRef.current = false; }}
          >
            {orient !== 'profile_only' && (
              <div
                style={orient === 'plan_only' ? { flex: 1 } : orient === 'vertical' ? { height: `${splitPct}%` } : { width: `${splitPct}%` }}
                className="min-w-0 min-h-0 overflow-hidden"
              >
                {renderPlanPane()}
              </div>
            )}
            {(orient === 'horizontal' || orient === 'vertical') && (
              <div
                onPointerDown={() => { draggingSplitRef.current = true; }}
                title="Drag to resize Plan/Profile split"
                className={`${orient === 'vertical' ? 'h-1.5 cursor-row-resize' : 'w-1.5 cursor-col-resize'} bg-[#252f40] hover:bg-[#38bdf8] shrink-0 transition-colors`}
              />
            )}
            {orient !== 'plan_only' && (
              <div className="flex-1 min-w-0 min-h-0 overflow-hidden">{renderProfilePane()}</div>
            )}
          </div>

          {ui.properties.dock === 'right' && (
            <div className="w-[215px] shrink-0 h-full overflow-hidden">{renderProperties()}</div>
          )}
        </div>
      </div>
    </UniversalWindow>
  );
};
