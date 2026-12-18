import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import { UniversalWindow } from './UniversalWindow';
import type {
  AlignmentPiNode,
  CadEntity,
  DrawingDocument,
  HorizontalAlignmentData,
  ViewportCamera,
} from '../engine/types';
import { createId } from '../engine/math';
import {
  buildCogoPointEntities,
  ensureCivilLayer,
  generateHorizontalAlignmentGeometry,
  generateProfileAndEarthwork,
  parseCogoPointsCsv,
  type ProfileStationInput,
} from '../engine/civilRailwayTools';

export type CivilRailwayModalTab = 'cogo' | 'alignment' | 'profile';

interface CivilRailwayModalProps {
  initialTab: CivilRailwayModalTab;
  doc: DrawingDocument;
  onUpdate: (updater: (prev: DrawingDocument) => DrawingDocument, recordUndo?: boolean) => void;
  onApplyCamera?: (cam: ViewportCamera) => void;
  onNotify: (msg: string, kind?: 'success' | 'error') => void;
  onClose: () => void;
}

const SAMPLE_COGO_CSV = `101,5000.000,12000.000,102.450,BM-START
102,5120.500,12085.250,103.120,NGL-CL
103,5250.000,12160.000,104.600,NGL-CL
104,5385.750,12235.800,103.940,CULVERT
105,5520.000,12310.000,102.800,NGL-END`;

const DEFAULT_PIS: AlignmentPiNode[] = [
  { x: 0, y: 0, radius: 0, spiralLength: 0 },
  { x: 800, y: 0, radius: 300, spiralLength: 90 },
  { x: 1450, y: 520, radius: 350, spiralLength: 100 },
  { x: 2200, y: 520, radius: 0, spiralLength: 0 },
];

const DEFAULT_PROFILE_STATIONS: ProfileStationInput[] = [
  { chainage: 0, existingElev: 101.2, designElev: 101.5 },
  { chainage: 100, existingElev: 102.8, designElev: 102.1 },
  { chainage: 200, existingElev: 104.4, designElev: 102.7 },
  { chainage: 300, existingElev: 103.1, designElev: 103.3 },
  { chainage: 400, existingElev: 101.9, designElev: 103.9 },
  { chainage: 500, existingElev: 104.5, designElev: 104.5 },
];

export const CivilRailwayModal: React.FC<CivilRailwayModalProps> = ({
  initialTab,
  doc,
  onUpdate,
  onNotify,
  onClose,
}) => {
  const [tab, setTab] = useState<CivilRailwayModalTab>(initialTab);

  // COGO state
  const [cogoFormat, setCogoFormat] = useState<'PNEZD' | 'PENZD'>('PNEZD');
  const [cogoText, setCogoText] = useState<string>(SAMPLE_COGO_CSV);
  const [cogoScale, setCogoScale] = useState<number>(1);
  const [cogoTextHeight, setCogoTextHeight] = useState<number>(4);

  // Horizontal Alignment state
  const [alignName, setAlignName] = useState('MAIN-LINE-1');
  const [startChainage, setStartChainage] = useState(1000);
  const [stationInterval, setStationInterval] = useState(100);
  const [designSpeedKmh, setDesignSpeedKmh] = useState(160);
  const [gaugeMm, setGaugeMm] = useState(1676);
  const [maxCantMm, setMaxCantMm] = useState(165);
  const [drawDualRails, setDrawDualRails] = useState(true);
  const [pis, setPis] = useState<AlignmentPiNode[]>(DEFAULT_PIS);

  // Longitudinal Profile & Earthwork state
  const [stations, setStations] = useState<ProfileStationInput[]>(DEFAULT_PROFILE_STATIONS);
  const [roadbedWidth, setRoadbedWidth] = useState(12);
  const [sideSlope, setSideSlope] = useState(1.5);
  const [vExaggeration, setVExaggeration] = useState(5);

  const parsedCogo = useMemo(() => parseCogoPointsCsv(cogoText, cogoFormat), [cogoText, cogoFormat]);

  const handleImportCogo = () => {
    if (parsedCogo.length === 0) {
      onNotify('No valid COGO survey coordinates parsed. Expected Pt#, N, E, Elev, Code.', 'error');
      return;
    }
    const { layer, entities } = buildCogoPointEntities(parsedCogo, cogoTextHeight, cogoScale);
    onUpdate((prev) => {
      const nextLayers = ensureCivilLayer(prev.layers, layer.id, layer.name, layer.color);
      return {
        ...prev,
        layers: nextLayers,
        cogoPoints: [...(prev.cogoPoints || []), ...parsedCogo],
        entities: [...prev.entities, ...entities],
      };
    }, true);
    onNotify(`Imported ${parsedCogo.length} survey COGO points into layer C-SURVEY-PTS.`, 'success');
    onClose();
  };

  const handleGenerateAlignment = () => {
    if (pis.length < 2) {
      onNotify('At least 2 PI nodes are required to build a Horizontal Alignment.', 'error');
      return;
    }
    const res = generateHorizontalAlignmentGeometry(pis, {
      name: alignName.trim() || 'ALIGNMENT-1',
      startChainage,
      stationInterval: Math.max(5, stationInterval),
      designSpeedKmh: Math.max(20, designSpeedKmh),
      gaugeMm: Math.max(500, gaugeMm),
      maxCantMm: Math.max(0, maxCantMm),
      drawRails: drawDualRails,
      styleId: doc.activeTextStyleId || 'txt_standard',
    });
    const curveCount = pis.filter((p, idx) => idx > 0 && idx < pis.length - 1 && p.radius > 0).length;
    onUpdate((prev) => {
      let nextLayers = ensureCivilLayer(prev.layers, 'C-ALIGN-CL', 'C-ALIGN-CL', '#ef4444', 'Center');
      nextLayers = ensureCivilLayer(nextLayers, 'C-TRACK-RAIL', 'C-TRACK-RAIL', '#38bdf8', 'Continuous');
      nextLayers = ensureCivilLayer(nextLayers, 'C-ALIGN-STA', 'C-ALIGN-STA', '#f59e0b', 'Continuous');
      return {
        ...prev,
        layers: nextLayers,
        civilAlignments: [...(prev.civilAlignments || []), res.alignment],
        entities: [...prev.entities, ...res.entities],
      };
    }, true);
    onNotify(
      `Generated alignment "${res.alignment.name}" (Len: ${res.totalLength.toFixed(2)}, ${curveCount} curve(s) with Euler spirals, Max Cant: ${res.requiredCantMm}mm).`,
      'success'
    );
    onClose();
  };

  const handleGenerateProfile = () => {
    if (stations.length < 2) {
      onNotify('At least 2 profile stations are required.', 'error');
      return;
    }
    const sorted = [...stations]
      .sort((a, b) => a.chainage - b.chainage)
      .map((s) => ({
        ...s,
        roadbedWidth: Math.max(2, roadbedWidth),
        sideSlopeRatio: Math.max(0.2, sideSlope),
      }));
    const origin = { x: doc.settings.limitsMin?.x ?? 0, y: (doc.settings.limitsMin?.y ?? 0) - 250 };
    const result = generateProfileAndEarthwork(sorted, origin, {
      horizontalScale: 1,
      verticalExaggeration: Math.max(1, vExaggeration),
      styleId: doc.activeTextStyleId || 'txt_standard',
    });
    onUpdate((prev) => {
      let nextLayers = ensureCivilLayer(prev.layers, 'C-PROFILE', 'C-PROFILE', '#38bdf8', 'Continuous');
      nextLayers = ensureCivilLayer(nextLayers, 'C-EARTHWORK', 'C-EARTHWORK', '#e2e8f0', 'Continuous');
      return {
        ...prev,
        layers: nextLayers,
        entities: [...prev.entities, ...result.entities],
      };
    }, true);
    onNotify(
      `Drafted Profile & Earthwork Schedule — Cut: ${result.totalCutVolume.toFixed(1)} m³, Fill: ${result.totalFillVolume.toFixed(1)} m³.`,
      'success'
    );
    onClose();
  };

  const earthworkPreview = useMemo(() => {
    const sorted = [...stations]
      .sort((a, b) => a.chainage - b.chainage)
      .map((s) => ({
        ...s,
        roadbedWidth: Math.max(2, roadbedWidth),
        sideSlopeRatio: Math.max(0.2, sideSlope),
      }));
    return generateProfileAndEarthwork(
      sorted,
      { x: 0, y: 0 },
      { horizontalScale: 1, verticalExaggeration: Math.max(1, vExaggeration) }
    );
  }, [stations, roadbedWidth, sideSlope, vExaggeration]);

  return (
    <UniversalWindow
      title="Civil & Railway Engineering Workbench"
      subtitle="COGO Survey Points, Euler Clothoid Transition Spirals, Cant & Cut/Fill Earthwork"
      width="max-w-4xl"
      onClose={onClose}
      bodyClassName="p-3.5 text-xs space-y-3"
    >
      {/* Workbench Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[#252d3a] pb-2">
        {(
          [
            { id: 'cogo' as const, label: '1. Survey / COGO Import' },
            { id: 'alignment' as const, label: '2. Horizontal Alignment & Spirals' },
            { id: 'profile' as const, label: '3. Profile & Cut/Fill Earthwork' },
          ]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1 rounded text-[11px] font-medium whitespace-nowrap ${
              tab === t.id
                ? 'bg-[#38bdf8]/20 text-[#7dd3fc] border border-[#38bdf8]/60'
                : 'bg-[#171c24] text-[#94a3b8] border border-[#2c3442] hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab 1: COGO Survey Points */}
      {tab === 'cogo' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <label className="space-y-1">
              <span className="text-[#94a3b8]">Column Order</span>
              <select
                value={cogoFormat}
                onChange={(e) => setCogoFormat(e.target.value as 'PNEZD' | 'PENZD')}
                className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
              >
                <option value="PNEZD">PNEZD (Pt, N, E, Z, Code)</option>
                <option value="PENZD">PENZD (Pt, E, N, Z, Code)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[#94a3b8]">Coord Scale</span>
              <input
                type="number"
                step="0.1"
                value={cogoScale}
                onChange={(e) => setCogoScale(Math.max(0.001, Number(e.target.value) || 1))}
                className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#94a3b8]">Label Text Height</span>
              <input
                type="number"
                min="0.2"
                step="0.5"
                value={cogoTextHeight}
                onChange={(e) => setCogoTextHeight(Math.max(0.2, Number(e.target.value) || 2))}
                className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad"
              />
            </label>
            <label className="space-y-1 flex flex-col justify-end">
              <span className="px-2.5 py-1.5 rounded bg-[#182230] hover:bg-[#223045] border border-[#334155] text-[#7dd3fc] text-center cursor-pointer flex items-center justify-center gap-1">
                <Upload size={12} /> Load CSV/TXT
                <input
                  type="file"
                  accept=".csv,.txt"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setCogoText(await f.text());
                  }}
                />
              </span>
            </label>
          </div>

          <textarea
            rows={7}
            value={cogoText}
            onChange={(e) => setCogoText(e.target.value)}
            className="w-full bg-[#0d1016] border border-[#2c3442] rounded p-2.5 font-mono-cad text-[11px] text-[#e2e8f0]"
          />

          <div className="flex items-center justify-between">
            <span className="text-[#94a3b8] tabular-nums">
              Parsed <strong className="text-[#34d399]">{parsedCogo.length}</strong> COGO survey point(s)
            </span>
            <button
              type="button"
              onClick={handleImportCogo}
              className="px-4 py-1.5 rounded bg-[#38bdf8] text-[#0b1018] font-semibold"
            >
              Plot COGO Points to Canvas
            </button>
          </div>
        </div>
      )}

      {/* Tab 2: Horizontal Alignment + Euler Clothoids + Cant */}
      {tab === 'alignment' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
            <label className="space-y-1 sm:col-span-2">
              <span className="text-[#94a3b8]">Alignment Name</span>
              <input
                type="text"
                value={alignName}
                onChange={(e) => setAlignName(e.target.value)}
                className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#94a3b8]">Start Ch. (m)</span>
              <input
                type="number"
                value={startChainage}
                onChange={(e) => setStartChainage(Number(e.target.value) || 0)}
                className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#94a3b8]">Tick Int. (m)</span>
              <input
                type="number"
                min="5"
                value={stationInterval}
                onChange={(e) => setStationInterval(Math.max(5, Number(e.target.value) || 100))}
                className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#94a3b8]">Design km/h</span>
              <input
                type="number"
                min="20"
                value={designSpeedKmh}
                onChange={(e) => setDesignSpeedKmh(Math.max(20, Number(e.target.value) || 120))}
                className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#94a3b8]">Track Gauge (mm)</span>
              <select
                value={String(gaugeMm)}
                onChange={(e) => setGaugeMm(Number(e.target.value))}
                className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white font-mono-cad"
              >
                <option value="1676">1676 BG (India/Pak/BD)</option>
                <option value="1435">1435 Std UIC</option>
                <option value="1000">1000 Meter Gauge</option>
                <option value="1067">1067 Cape Gauge</option>
              </select>
            </label>
          </div>

          <div className="max-h-52 overflow-y-auto cad-scroll border border-[#252d3a] rounded bg-[#0e1116]">
            <table className="w-full border-collapse text-left text-[11px]">
              <thead className="bg-[#151a23] text-[#94a3b8] sticky top-0">
                <tr>
                  <th className="px-2 py-1 border-b border-[#252d3a]">PI #</th>
                  <th className="px-2 py-1 border-b border-[#252d3a]">Easting / X</th>
                  <th className="px-2 py-1 border-b border-[#252d3a]">Northing / Y</th>
                  <th className="px-2 py-1 border-b border-[#252d3a]">Radius R</th>
                  <th className="px-2 py-1 border-b border-[#252d3a]">Euler Spiral Ls</th>
                  <th className="px-2 py-1 border-b border-[#252d3a] w-8"></th>
                </tr>
              </thead>
              <tbody>
                {pis.map((pi, idx) => (
                  <tr key={idx} className="border-b border-[#1d2430]">
                    <td className="px-2 py-1 font-mono-cad text-[#38bdf8]">PI-{idx + 1}</td>
                    <td className="px-1.5 py-1">
                      <input
                        type="number"
                        value={pi.x}
                        onChange={(e) =>
                          setPis((prev) => prev.map((p, i) => (i === idx ? { ...p, x: Number(e.target.value) || 0 } : p)))
                        }
                        className="w-full bg-[#11151d] border border-[#2c3442] rounded px-1.5 py-0.5 font-mono-cad"
                      />
                    </td>
                    <td className="px-1.5 py-1">
                      <input
                        type="number"
                        value={pi.y}
                        onChange={(e) =>
                          setPis((prev) => prev.map((p, i) => (i === idx ? { ...p, y: Number(e.target.value) || 0 } : p)))
                        }
                        className="w-full bg-[#11151d] border border-[#2c3442] rounded px-1.5 py-0.5 font-mono-cad"
                      />
                    </td>
                    <td className="px-1.5 py-1">
                      <input
                        type="number"
                        disabled={idx === 0 || idx === pis.length - 1}
                        value={pi.radius}
                        onChange={(e) =>
                          setPis((prev) => prev.map((p, i) => (i === idx ? { ...p, radius: Math.max(0, Number(e.target.value) || 0) } : p)))
                        }
                        className="w-full bg-[#11151d] border border-[#2c3442] rounded px-1.5 py-0.5 font-mono-cad disabled:opacity-40"
                      />
                    </td>
                    <td className="px-1.5 py-1">
                      <input
                        type="number"
                        disabled={idx === 0 || idx === pis.length - 1}
                        value={pi.spiralLength}
                        onChange={(e) =>
                          setPis((prev) => prev.map((p, i) => (i === idx ? { ...p, spiralLength: Math.max(0, Number(e.target.value) || 0) } : p)))
                        }
                        className="w-full bg-[#11151d] border border-[#2c3442] rounded px-1.5 py-0.5 font-mono-cad disabled:opacity-40"
                      />
                    </td>
                    <td className="px-1.5 py-1 text-center">
                      {pis.length > 2 && (
                        <button
                          type="button"
                          onClick={() => setPis((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1 text-[#fca5a5] hover:bg-[#3a1f28] rounded"
                        >
                          <Trash2 size={11} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const last = pis[pis.length - 1] || { x: 0, y: 0, radius: 0, spiralLength: 0 };
                  setPis((prev) => [...prev, { x: last.x + 600, y: last.y, radius: 0, spiralLength: 0 }]);
                }}
                className="px-2.5 py-1 rounded bg-[#182230] hover:bg-[#233246] border border-[#334155] text-[#7dd3fc] flex items-center gap-1"
              >
                <Plus size={12} /> Add PI Node
              </button>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={drawDualRails}
                  onChange={(e) => setDrawDualRails(e.target.checked)}
                />
                <span>Generate Left/Right Rail Edges</span>
              </label>
              <label className="flex items-center gap-1.5">
                <span className="text-[#94a3b8]">Max Cant (mm):</span>
                <input
                  type="number"
                  min="0"
                  max="200"
                  value={maxCantMm}
                  onChange={(e) => setMaxCantMm(Math.max(0, Number(e.target.value) || 0))}
                  className="w-16 bg-[#0e1116] border border-[#333c4d] rounded px-1.5 py-0.5 font-mono-cad"
                />
              </label>
            </div>
            <button
              type="button"
              onClick={handleGenerateAlignment}
              className="px-4 py-1.5 rounded bg-[#38bdf8] text-[#0b1018] font-semibold"
            >
              Generate Alignment & Spirals
            </button>
          </div>
        </div>
      )}

      {/* Tab 3: Profile & Earthwork Cut/Fill */}
      {tab === 'profile' && (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <label className="space-y-1">
              <span className="text-[#94a3b8]">Formation Width (m)</span>
              <input
                type="number"
                min="2"
                step="0.5"
                value={roadbedWidth}
                onChange={(e) => setRoadbedWidth(Math.max(2, Number(e.target.value) || 12))}
                className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#94a3b8]">Side Slope (H:1V)</span>
              <input
                type="number"
                min="0.25"
                step="0.25"
                value={sideSlope}
                onChange={(e) => setSideSlope(Math.max(0.25, Number(e.target.value) || 1.5))}
                className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#94a3b8]">Vertical Exaggeration</span>
              <input
                type="number"
                min="1"
                max="20"
                value={vExaggeration}
                onChange={(e) => setVExaggeration(Math.max(1, Number(e.target.value) || 5))}
                className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad"
              />
            </label>
          </div>

          <div className="max-h-52 overflow-y-auto cad-scroll border border-[#252d3a] rounded bg-[#0e1116]">
            <table className="w-full border-collapse text-left text-[11px]">
              <thead className="bg-[#151a23] text-[#94a3b8] sticky top-0">
                <tr>
                  <th className="px-2 py-1 border-b border-[#252d3a]">Chainage (m)</th>
                  <th className="px-2 py-1 border-b border-[#252d3a]">NGL Ground (m)</th>
                  <th className="px-2 py-1 border-b border-[#252d3a]">Formation Grade (m)</th>
                  <th className="px-2 py-1 border-b border-[#252d3a] text-right">Diff (m)</th>
                  <th className="px-2 py-1 border-b border-[#252d3a] w-8"></th>
                </tr>
              </thead>
              <tbody>
                {stations.map((st, idx) => {
                  const diff = st.designElev - st.existingElev;
                  return (
                    <tr key={idx} className="border-b border-[#1d2430]">
                      <td className="px-1.5 py-1">
                        <input
                          type="number"
                          value={st.chainage}
                          onChange={(e) =>
                            setStations((prev) =>
                              prev.map((s, i) => (i === idx ? { ...s, chainage: Number(e.target.value) || 0 } : s))
                            )
                          }
                          className="w-full bg-[#11151d] border border-[#2c3442] rounded px-1.5 py-0.5 font-mono-cad"
                        />
                      </td>
                      <td className="px-1.5 py-1">
                        <input
                          type="number"
                          step="0.1"
                          value={st.existingElev}
                          onChange={(e) =>
                            setStations((prev) =>
                              prev.map((s, i) => (i === idx ? { ...s, existingElev: Number(e.target.value) || 0 } : s))
                            )
                          }
                          className="w-full bg-[#11151d] border border-[#2c3442] rounded px-1.5 py-0.5 font-mono-cad"
                        />
                      </td>
                      <td className="px-1.5 py-1">
                        <input
                          type="number"
                          step="0.1"
                          value={st.designElev}
                          onChange={(e) =>
                            setStations((prev) =>
                              prev.map((s, i) => (i === idx ? { ...s, designElev: Number(e.target.value) || 0 } : s))
                            )
                          }
                          className="w-full bg-[#11151d] border border-[#2c3442] rounded px-1.5 py-0.5 font-mono-cad"
                        />
                      </td>
                      <td
                        className={`px-2 py-1 text-right font-mono-cad tabular-nums ${
                          diff < 0 ? 'text-[#f87171]' : 'text-[#34d399]'
                        }`}
                      >
                        {diff >= 0 ? `+${diff.toFixed(2)} Fill` : `${diff.toFixed(2)} Cut`}
                      </td>
                      <td className="px-1.5 py-1 text-center">
                        {stations.length > 2 && (
                          <button
                            type="button"
                            onClick={() => setStations((prev) => prev.filter((_, i) => i !== idx))}
                            className="p-1 text-[#fca5a5] hover:bg-[#3a1f28] rounded"
                          >
                            <Trash2 size={11} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const last = stations[stations.length - 1] || {
                    chainage: 0,
                    existingElev: 100,
                    designElev: 100,
                  };
                  setStations((prev) => [
                    ...prev,
                    {
                      chainage: last.chainage + 100,
                      existingElev: last.existingElev,
                      designElev: last.designElev,
                    },
                  ]);
                }}
                className="px-2.5 py-1 rounded bg-[#182230] hover:bg-[#233246] border border-[#334155] text-[#7dd3fc] flex items-center gap-1"
              >
                <Plus size={12} /> Add Station
              </button>
              <div className="text-[11px] font-mono-cad tabular-nums text-[#cbd5e1]">
                Cut: <strong className="text-[#f87171]">{earthworkPreview.totalCutVolume.toFixed(1)} m³</strong> · Fill:{' '}
                <strong className="text-[#34d399]">{earthworkPreview.totalFillVolume.toFixed(1)} m³</strong>
              </div>
            </div>
            <button
              type="button"
              onClick={handleGenerateProfile}
              className="px-4 py-1.5 rounded bg-[#38bdf8] text-[#0b1018] font-semibold"
            >
              Draft Profile & Schedule
            </button>
          </div>
        </div>
      )}
    </UniversalWindow>
  );
};
