import React, { useState } from 'react';
import {
  VIEWER_UNIT_LABELS,
  formatAngleDeg,
  formatAreaValue,
  formatLengthValue,
  type MeasureUnitSettings,
  type ViewerMeasureItem,
  type ViewerUnit,
} from './viewerMeasurements';
import {
  ViewerCalibrateIcon,
  ViewerCloseIcon,
  ViewerExportIcon,
  ViewerTrashIcon,
} from './ViewerIcons';

interface ViewerMeasurementsPanelProps {
  measurements: readonly ViewerMeasureItem[];
  unitSettings: MeasureUnitSettings;
  isCalibrating: boolean;
  calibrationPointCount: number;
  calibrationRawDistance: number | null;
  onChangeUnit: (unit: ViewerUnit) => void;
  onChangeDecimals: (decimals: number) => void;
  onStartCalibrate: () => void;
  onCancelCalibrate: () => void;
  onApplyCalibration: (realLength: number) => void;
  onResetCalibration: () => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
  onExportCsv: () => void;
}

const KIND_META: Record<ViewerMeasureItem['kind'], { label: string; color: string }> = {
  distance: { label: 'Distance', color: 'text-sky-300' },
  polyline_distance: { label: 'Polyline Dist', color: 'text-cyan-300' },
  area: { label: 'Area', color: 'text-teal-300' },
  angle: { label: 'Angle', color: 'text-amber-300' },
  radius: { label: 'Radius / Dia', color: 'text-purple-300' },
};

export const ViewerMeasurementsPanel: React.FC<ViewerMeasurementsPanelProps> = ({
  measurements,
  unitSettings,
  isCalibrating,
  calibrationPointCount,
  calibrationRawDistance,
  onChangeUnit,
  onChangeDecimals,
  onStartCalibrate,
  onCancelCalibrate,
  onApplyCalibration,
  onResetCalibration,
  onDelete,
  onClearAll,
  onExportCsv,
}) => {
  const [calInput, setCalInput] = useState('');

  const handleCalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number.parseFloat(calInput);
    if (!Number.isFinite(num) || num <= 0) return;
    onApplyCalibration(num);
    setCalInput('');
  };

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Units, Decimals & Calibration */}
      <div className="p-2 border-b border-slate-800 space-y-2 bg-[#131c2b]/40 shrink-0">
        <div className="grid grid-cols-2 gap-1.5">
          <label className="flex flex-col gap-0.5 text-[10.5px] text-slate-400">
            <span>Display unit</span>
            <select
              value={unitSettings.displayUnit}
              onChange={(e) => onChangeUnit(e.target.value as ViewerUnit)}
              aria-label="Measurement display unit"
              className="h-7 px-1.5 rounded bg-[#0b0f17] border border-slate-800 text-[11.5px] text-slate-100 focus:outline-none focus:border-teal-500/70"
            >
              {(['mm', 'm', 'in', 'ft'] as ViewerUnit[]).map((u) => (
                <option key={u} value={u}>
                  {VIEWER_UNIT_LABELS[u]}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-0.5 text-[10.5px] text-slate-400">
            <span>Decimals</span>
            <select
              value={unitSettings.decimals}
              onChange={(e) => onChangeDecimals(Number(e.target.value))}
              aria-label="Decimal places"
              className="h-7 px-1.5 rounded bg-[#0b0f17] border border-slate-800 text-[11.5px] font-mono text-slate-100 focus:outline-none focus:border-teal-500/70"
            >
              {[0, 1, 2, 3, 4].map((d) => (
                <option key={d} value={d}>
                  {d} {d === 1 ? 'place' : 'places'}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex items-center justify-between gap-2 text-[10.5px] text-slate-500">
          <span className="truncate">
            File unit: <span className="text-slate-300 font-mono">{unitSettings.fileUnit}</span>
          </span>
          {unitSettings.calibratedScale !== null ? (
            <button
              type="button"
              onClick={onResetCalibration}
              className="text-amber-300 hover:text-amber-200 font-medium whitespace-nowrap shrink-0"
              title={`Calibrated (${unitSettings.calibratedScale.toFixed(4)} ${unitSettings.displayUnit}/raw)`}
            >
              Calibrated · Reset
            </button>
          ) : (
            <button
              type="button"
              onClick={isCalibrating ? onCancelCalibrate : onStartCalibrate}
              className={`h-6 px-2 rounded flex items-center gap-1 font-medium whitespace-nowrap shrink-0 transition-colors ${
                isCalibrating
                  ? 'bg-orange-500/20 text-orange-300 border border-orange-400/50'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
              }`}
            >
              <ViewerCalibrateIcon size={12} />
              <span>{isCalibrating ? 'Cancel' : 'Calibrate'}</span>
            </button>
          )}
        </div>

        {/* Inline 2-point calibration prompt */}
        {isCalibrating && (
          <div className="rounded bg-[#0b0f17] border border-orange-500/40 p-2 space-y-1.5 text-[11px]">
            {calibrationPointCount < 2 ? (
              <div className="text-orange-200 leading-snug">
                Click calibration point {calibrationPointCount + 1} of 2 on the drawing (snapping active).
              </div>
            ) : (
              <form onSubmit={handleCalSubmit} className="space-y-1.5">
                <div className="text-slate-300 font-mono tabular-nums text-[10.5px]">
                  Picked span: {(calibrationRawDistance ?? 0).toFixed(3)} raw units
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    step="any"
                    min="0.0001"
                    value={calInput}
                    onChange={(e) => setCalInput(e.target.value)}
                    placeholder={`Real length (${unitSettings.displayUnit})`}
                    aria-label="Real length for calibration"
                    autoFocus
                    className="flex-1 h-7 px-2 rounded bg-[#131c2b] border border-slate-700 text-[11.5px] font-mono text-white focus:outline-none focus:border-orange-400 min-w-0"
                  />
                  <button
                    type="submit"
                    className="h-7 px-2.5 rounded bg-orange-500 hover:bg-orange-400 text-[#0b0f17] font-semibold text-[11px] shrink-0"
                  >
                    Apply
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>

      {/* Actions Header: Count / Export CSV / Clear All */}
      <div className="px-2.5 py-1.5 flex items-center justify-between border-b border-slate-800/80 text-[11px] shrink-0">
        <span className="text-slate-400 font-mono tabular-nums">
          {measurements.length} {measurements.length === 1 ? 'item' : 'items'}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={measurements.length === 0}
            onClick={onExportCsv}
            title="Export measurements to CSV"
            className="flex items-center gap-1 text-teal-300 hover:text-teal-200 disabled:text-slate-600 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            <ViewerExportIcon size={11} />
            <span>CSV</span>
          </button>
          <span className="text-slate-700" aria-hidden="true">
            ·
          </span>
          <button
            type="button"
            disabled={measurements.length === 0}
            onClick={onClearAll}
            className="flex items-center gap-1 text-rose-400 hover:text-rose-300 disabled:text-slate-600 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            <ViewerTrashIcon size={11} />
            <span>Clear All</span>
          </button>
        </div>
      </div>

      {/* Measurement Items List */}
      <div className="flex-1 min-h-0 overflow-y-auto cad-scroll p-2 space-y-1.5 text-[11.5px]">
        {measurements.length === 0 ? (
          <div className="text-slate-500 px-1 py-3 leading-relaxed">
            Pick Distance, Polyline Distance, Area, Angle, or Radius/Diameter from the Measure ribbon or left toolbar to start measuring.
          </div>
        ) : (
          measurements.map((m) => {
            const meta = KIND_META[m.kind];
            return (
              <div
                key={m.id}
                className="rounded-md bg-[#0b0f17] border border-slate-800 p-2 space-y-0.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`font-semibold text-[11px] ${meta.color}`}>{meta.label}</span>
                  <button
                    type="button"
                    onClick={() => onDelete(m.id)}
                    className="text-slate-500 hover:text-rose-400 p-0.5"
                    title="Delete measurement"
                    aria-label="Delete measurement"
                  >
                    <ViewerCloseIcon size={11} />
                  </button>
                </div>

                {m.kind === 'distance' && (
                  <>
                    <div className="font-mono text-[13px] font-semibold text-white tabular-nums">
                      {formatLengthValue(m.rawLength, unitSettings)}
                    </div>
                    <div className="font-mono text-[10px] text-slate-400 tabular-nums">
                      ΔX {formatLengthValue(m.dx, unitSettings)} · ΔY {formatLengthValue(m.dy, unitSettings)} · {formatAngleDeg(m.angleDeg)}
                    </div>
                  </>
                )}

                {m.kind === 'polyline_distance' && (
                  <>
                    <div className="font-mono text-[13px] font-semibold text-white tabular-nums">
                      {formatLengthValue(m.rawLength, unitSettings)}
                    </div>
                    <div className="font-mono text-[10px] text-slate-400 tabular-nums">
                      {m.rawSegments.length} segments · {m.points.length} points
                    </div>
                  </>
                )}

                {m.kind === 'area' && (
                  <>
                    <div className="font-mono text-[13px] font-semibold text-white tabular-nums">
                      {formatAreaValue(m.rawArea, unitSettings)}
                    </div>
                    <div className="font-mono text-[10px] text-slate-400 tabular-nums">
                      Perimeter {formatLengthValue(m.rawPerimeter, unitSettings)} · {m.points.length} pts
                    </div>
                  </>
                )}

                {m.kind === 'angle' && (
                  <div className="font-mono text-[13px] font-semibold text-white tabular-nums">
                    {formatAngleDeg(m.angleDeg, Math.min(2, unitSettings.decimals))}
                  </div>
                )}

                {m.kind === 'radius' && m.diameter !== undefined && (
                  <>
                    <div className="font-mono text-[12.5px] font-semibold text-white tabular-nums">
                      R {formatLengthValue(m.rawLength, unitSettings)}
                    </div>
                    <div className="font-mono text-[10.5px] text-slate-300 tabular-nums">
                      Ø {formatLengthValue(m.diameter, unitSettings)}
                      {m.rawArea > 0 ? ` · Area ${formatAreaValue(m.rawArea, unitSettings)}` : ''}
                    </div>
                  </>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
