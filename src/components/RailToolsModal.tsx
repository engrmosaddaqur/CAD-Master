import React, { useMemo, useState } from 'react';
import { Download, Plus } from 'lucide-react';
import { UniversalWindow } from './UniversalWindow';
import {
  RAIL_GAUGE_PRESETS,
  TURNOUT_CATALOG,
  applyRailGaugePreset,
  calculateCantTabularData,
  computeHorizontalRegression,
  createCantDiagramEntities,
  createCrossoverGeometry,
  createPlatformEdgeForAlignment,
  createRailLinesForAlignment,
  createTurnoutGeometry,
  exportPlatformEdgeCsv,
  exportRailLinesCsv,
} from '../engine/railDesignTools';
import type { DrawingDocument } from '../engine/types';

export type RailToolModalId =
  | 'regression'
  | 'rail_lines'
  | 'platform_edge'
  | 'cant_editor'
  | 'turnout_catalog';

interface RailToolsModalProps {
  mode: RailToolModalId;
  doc: DrawingDocument;
  onUpdateDocument: (updater: (prev: DrawingDocument) => DrawingDocument, pushHistory?: boolean) => void;
  onClose: () => void;
}

function downloadCsv(filename: string, text: string) {
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const MODAL_TITLES: Record<RailToolModalId, { title: string; subtitle: string }> = {
  regression: {
    title: 'Horizontal Regression Analysis',
    subtitle: 'Least-squares best-fit line & residual RMSE across COGO / Alignment PIs',
  },
  rail_lines: {
    title: 'Rail Lines Editor',
    subtitle: 'Parallel Left/Right rail geometry by gauge standard',
  },
  platform_edge: {
    title: 'Platform Edge Editor',
    subtitle: 'Dashed platform coping & tactile safety offset along alignment',
  },
  cant_editor: {
    title: 'Cant Tabular Editor',
    subtitle: 'Equilibrium cant (Ce), applied cant (Ca) & deficiency (Cd)',
  },
  turnout_catalog: {
    title: 'Turnout & Crossover Catalog',
    subtitle: 'Standard BG / SG / MG railway turnout specifications',
  },
};

export const RailToolsModal: React.FC<RailToolsModalProps> = ({
  mode,
  doc,
  onUpdateDocument,
  onClose,
}) => {
  const alignments = doc.civilAlignments || [];
  const [selectedAlnId, setSelectedAlnId] = useState(alignments[0]?.id || '');
  const activeAln = alignments.find((a) => a.id === selectedAlnId) || alignments[0] || null;

  const [platSide, setPlatSide] = useState<'left' | 'right'>('left');
  const [platOffsetM, setPlatOffsetM] = useState(1.67);
  const [platStartM, setPlatStartM] = useState(0);
  const [platLengthM, setPlatLengthM] = useState(120);
  const [turnoutHand, setTurnoutHand] = useState<'left' | 'right'>('left');
  const [crossoverSpacing, setCrossoverSpacing] = useState(4.725);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const regression = useMemo(
    () => computeHorizontalRegression(doc, activeAln?.id).report,
    [doc, activeAln?.id]
  );
  const cantRows = useMemo(
    () => calculateCantTabularData(doc, activeAln?.id),
    [doc, activeAln?.id]
  );

  const meta = MODAL_TITLES[mode];

  return (
    <UniversalWindow
      title={meta.title}
      subtitle={meta.subtitle}
      onClose={onClose}
      initialWidth={mode === 'cant_editor' || mode === 'turnout_catalog' ? 680 : 520}
      initialHeight={mode === 'turnout_catalog' ? 420 : 340}
      minWidth={400}
      minHeight={250}
    >
      <div className="p-3 space-y-3 text-xs text-[#e2e8f0] bg-[#181d26] h-full overflow-y-auto">
        {alignments.length > 0 && (
          <div className="flex items-center gap-2">
            <label className="text-[11px] text-[#94a3b8] whitespace-nowrap">Active Alignment:</label>
            <select
              value={activeAln?.id || ''}
              onChange={(e) => setSelectedAlnId(e.target.value)}
              className="flex-1 px-2 py-1 rounded bg-[#11151d] border border-[#334155] text-xs"
            >
              {alignments.map((al) => (
                <option key={al.id} value={al.id}>
                  {al.name} (Gauge {al.gaugeMm}mm · {al.designSpeedKmh} km/h)
                </option>
              ))}
            </select>
          </div>
        )}

        {mode === 'regression' && (
          <div className="space-y-2.5">
            {regression ? (
              <div className="grid grid-cols-2 gap-2 p-2.5 rounded border border-[#2f3949] bg-[#1f2634] font-mono-cad text-[11px]">
                <div>Source: <b className="text-sky-300">{regression.source === 'cogo' ? 'COGO Survey Points' : 'Alignment PIs'}</b></div>
                <div>Points Analyzed: <b>{regression.pointCount}</b></div>
                <div>Best-Fit Bearing: <b>{regression.bearingDeg.toFixed(2)}°</b></div>
                <div>Slope (dN/dE): <b>{regression.slope.toFixed(4)}</b></div>
                <div>RMSE Deviation: <b className={regression.rmseM > 2 ? 'text-amber-300' : 'text-emerald-300'}>{regression.rmseM.toFixed(3)} m</b></div>
                <div>Max Residual: <b>{regression.maxResidualM.toFixed(3)} m</b></div>
              </div>
            ) : (
              <div className="p-3 rounded border border-amber-700/50 bg-amber-950/30 text-amber-200 text-[11px]">
                Add at least 2 COGO points or an alignment with 2+ PIs to run horizontal regression analysis.
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                onUpdateDocument((prev) => computeHorizontalRegression(prev, activeAln?.id).doc, false);
                setStatusMsg('Logged regression analysis report to Panorama.');
              }}
              className="px-3 py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-medium"
            >
              Log Analysis to Panorama
            </button>
          </div>
        )}

        {mode === 'rail_lines' && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              {RAIL_GAUGE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    onUpdateDocument((prev) => applyRailGaugePreset(prev, preset.id), true);
                    setStatusMsg(`Applied ${preset.label}.`);
                  }}
                  className={`p-2 rounded border text-left transition-colors ${
                    activeAln?.gaugeMm === preset.gaugeMm
                      ? 'border-sky-500 bg-sky-950/40 text-sky-200'
                      : 'border-[#334155] bg-[#1f2634] hover:border-slate-400'
                  }`}
                >
                  <div className="font-semibold text-[11px]">{preset.shortLabel}</div>
                  <div className="text-[10px] text-[#94a3b8]">Max Cant {preset.maxCantMm}mm</div>
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  onUpdateDocument((prev) => createRailLinesForAlignment(prev, activeAln?.id).doc, true);
                  setStatusMsg('Generated Left & Right rail lines on C-RAIL-LINES.');
                }}
                className="flex items-center gap-1 px-3 py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-[11px]"
              >
                <Plus className="w-3.5 h-3.5" /> Create / Regenerate Rails
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadCsv('rail-lines.csv', exportRailLinesCsv(doc, activeAln?.id));
                  setStatusMsg('Exported rail-lines.csv.');
                }}
                className="flex items-center gap-1 px-3 py-1.5 rounded bg-[#334155] hover:bg-[#475569] text-white text-[11px]"
              >
                <Download className="w-3.5 h-3.5" /> Export CSV
              </button>
            </div>
          </div>
        )}

        {mode === 'platform_edge' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="text-[10px] text-[#94a3b8]">Platform Side</span>
                <select
                  value={platSide}
                  onChange={(e) => setPlatSide(e.target.value as 'left' | 'right')}
                  className="w-full px-2 py-1 rounded bg-[#11151d] border border-[#334155]"
                >
                  <option value="left">Left of Track CL</option>
                  <option value="right">Right of Track CL</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-[#94a3b8]">Clearance Offset (m)</span>
                <input
                  type="number"
                  step={0.01}
                  value={platOffsetM}
                  onChange={(e) => setPlatOffsetM(Number(e.target.value) || 1.67)}
                  className="w-full px-2 py-1 rounded bg-[#11151d] border border-[#334155]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-[#94a3b8]">Start Offset from Sta 0 (m)</span>
                <input
                  type="number"
                  step={10}
                  value={platStartM}
                  onChange={(e) => setPlatStartM(Number(e.target.value) || 0)}
                  className="w-full px-2 py-1 rounded bg-[#11151d] border border-[#334155]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-[#94a3b8]">Platform Length (m)</span>
                <input
                  type="number"
                  step={10}
                  value={platLengthM}
                  onChange={(e) => setPlatLengthM(Number(e.target.value) || 100)}
                  className="w-full px-2 py-1 rounded bg-[#11151d] border border-[#334155]"
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  onUpdateDocument(
                    (prev) =>
                      createPlatformEdgeForAlignment(prev, {
                        alignmentId: activeAln?.id,
                        side: platSide,
                        offsetM: platOffsetM,
                        startOffsetStaM: platStartM,
                        lengthM: platLengthM,
                      }).doc,
                    true
                  );
                  setStatusMsg(`Created ${platSide.toUpperCase()} platform edge on C-RAIL-PLAT.`);
                }}
                className="flex items-center gap-1 px-3 py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-[11px]"
              >
                <Plus className="w-3.5 h-3.5" /> Create / Update Platform Edge
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadCsv(
                    'platform-edge.csv',
                    exportPlatformEdgeCsv(doc, activeAln?.id, platSide, platOffsetM)
                  );
                  setStatusMsg('Exported platform-edge.csv.');
                }}
                className="flex items-center gap-1 px-3 py-1.5 rounded bg-[#334155] hover:bg-[#475569] text-white text-[11px]"
              >
                <Download className="w-3.5 h-3.5" /> Export CSV
              </button>
            </div>
          </div>
        )}

        {mode === 'cant_editor' && (
          <div className="space-y-2.5">
            {cantRows.length === 0 ? (
              <div className="p-3 rounded border border-amber-700/50 bg-amber-950/30 text-amber-200 text-[11px]">
                No curved PIs found. Create an alignment with curve radius &gt; 0 to inspect Cant calculations.
              </div>
            ) : (
              <div className="overflow-x-auto rounded border border-[#2f3949]">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-[#11151d] text-[#94a3b8]">
                    <tr>
                      <th className="px-2 py-1.5">PI</th>
                      <th className="px-2 py-1.5">Radius (m)</th>
                      <th className="px-2 py-1.5">Speed (km/h)</th>
                      <th className="px-2 py-1.5">Gauge (mm)</th>
                      <th className="px-2 py-1.5">Eq. Cant Ce</th>
                      <th className="px-2 py-1.5">Applied Ca</th>
                      <th className="px-2 py-1.5">Deficiency Cd</th>
                      <th className="px-2 py-1.5">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cantRows.map((row) => (
                      <tr key={row.curveIndex} className="border-t border-[#283040] bg-[#1f2634]">
                        <td className="px-2 py-1">PI {row.curveIndex}</td>
                        <td className="px-2 py-1 font-mono-cad">{row.radiusM.toFixed(1)}</td>
                        <td className="px-2 py-1 font-mono-cad">{row.speedKmh}</td>
                        <td className="px-2 py-1 font-mono-cad">{row.gaugeMm}</td>
                        <td className="px-2 py-1 font-mono-cad">{row.equilibriumCantMm.toFixed(1)} mm</td>
                        <td className="px-2 py-1 font-mono-cad text-sky-300">{row.appliedCantMm.toFixed(1)} mm</td>
                        <td className="px-2 py-1 font-mono-cad">{row.cantDeficiencyMm.toFixed(1)} mm</td>
                        <td className="px-2 py-1">
                          <span className={row.status === 'ok' ? 'text-emerald-300' : 'text-amber-300'}>
                            {row.status === 'ok' ? 'OK' : 'WARN'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  onUpdateDocument((prev) => createCantDiagramEntities(prev, activeAln?.id).doc, true);
                  setStatusMsg('Generated Cant diagram view on layer C-RAIL-CANT.');
                }}
                className="px-3 py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-[11px]"
              >
                Create Cant View Diagram
              </button>
            </div>
          </div>
        )}

        {mode === 'turnout_catalog' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-3 text-[11px]">
              <label className="flex items-center gap-1.5">
                <span className="text-[#94a3b8]">Hand:</span>
                <select
                  value={turnoutHand}
                  onChange={(e) => setTurnoutHand(e.target.value as 'left' | 'right')}
                  className="px-2 py-0.5 rounded bg-[#11151d] border border-[#334155]"
                >
                  <option value="left">Left Hand</option>
                  <option value="right">Right Hand</option>
                </select>
              </label>
              <label className="flex items-center gap-1.5">
                <span className="text-[#94a3b8]">Track Spacing (m):</span>
                <input
                  type="number"
                  step={0.05}
                  value={crossoverSpacing}
                  onChange={(e) => setCrossoverSpacing(Number(e.target.value) || 4.725)}
                  className="w-20 px-2 py-0.5 rounded bg-[#11151d] border border-[#334155]"
                />
              </label>
            </div>
            <div className="overflow-x-auto rounded border border-[#2f3949]">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-[#11151d] text-[#94a3b8]">
                  <tr>
                    <th className="px-2 py-1.5">Turnout</th>
                    <th className="px-2 py-1.5">Gauge</th>
                    <th className="px-2 py-1.5">Ratio</th>
                    <th className="px-2 py-1.5">Angle</th>
                    <th className="px-2 py-1.5">Lead</th>
                    <th className="px-2 py-1.5">Vmax</th>
                    <th className="px-2 py-1.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {TURNOUT_CATALOG.map((spec) => (
                    <tr key={spec.id} className="border-t border-[#283040] bg-[#1f2634]">
                      <td className="px-2 py-1 font-medium">{spec.name}</td>
                      <td className="px-2 py-1 font-mono-cad">{spec.gaugeMm}</td>
                      <td className="px-2 py-1 font-mono-cad">{spec.crossingRatio}</td>
                      <td className="px-2 py-1 font-mono-cad">{spec.angleDeg.toFixed(2)}°</td>
                      <td className="px-2 py-1 font-mono-cad">{spec.leadLengthM} m</td>
                      <td className="px-2 py-1 font-mono-cad">{spec.maxDivergingSpeedKmh} km/h</td>
                      <td className="px-2 py-1 text-right space-x-1 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateDocument(
                              (prev) => createTurnoutGeometry(prev, spec.id, activeAln?.id, turnoutHand).doc,
                              true
                            );
                            setStatusMsg(`Inserted ${spec.name}.`);
                          }}
                          className="px-2 py-0.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-[10px]"
                        >
                          Turnout
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateDocument(
                              (prev) => createCrossoverGeometry(prev, spec.id, crossoverSpacing, activeAln?.id).doc,
                              true
                            );
                            setStatusMsg(`Inserted ${spec.crossingRatio} Crossover.`);
                          }}
                          className="px-2 py-0.5 rounded bg-[#334155] hover:bg-[#475569] text-white text-[10px]"
                        >
                          Crossover
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {statusMsg && (
          <div className="px-2 py-1 rounded border border-emerald-700/60 bg-emerald-950/30 text-emerald-200 text-[11px]">
            {statusMsg}
          </div>
        )}
      </div>
    </UniversalWindow>
  );
};
