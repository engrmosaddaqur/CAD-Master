import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, Download, Printer, Check, FileCode, Layers, Search, Play, Compass, ArrowRightLeft, Trash2, ArrowUp, ArrowDown, RotateCcw, SlidersHorizontal, Share2 } from 'lucide-react';
import { generateVectorPdf, PAPER_DIMENSIONS_MM } from '../engine/pdfPrint';
import { saveLocalFileWithPicker, shareLocalFile } from '../engine/localFile';
import { getPaperSheetFitCamera, renderCadViewport } from '../engine/renderer';
import { filterEntitiesForQuickSelect, formatDimensionText, getDocumentBBox } from '../engine/math';
import {
  UNIT_LIST,
  UNIT_PRESETS,
  convertAreaValue,
  convertUnitValue,
  formatAngleValue,
  formatDualLength,
  formatLinearValue,
  getUnitDefinition,
  getUnitScaleFactor,
} from '../engine/units';
import { COMMAND_REGISTRY, type CadCommandId, type CommandDefinition } from '../engine/commands';
import {
  ESSENTIAL_TOOLBAR_TOOL_IDS,
  TOOLBAR_MASTER_TOOLS,
  getDefaultSingleToolbarConfig,
  getDefaultToolbarConfig,
  getOrderedToolbarTools,
  type SingleToolbarConfig,
  type ToolbarDockSide,
  type ToolbarIconSize,
  type ToolbarId,
  type WorkspaceToolbarConfig,
} from '../engine/toolbarConfig';
import { CadToolIcon } from './CadIcons';
import type { RecentFileEntry } from '../engine/storage';
import type {
  AngleBaseDirection,
  AngularUnitFormat,
  CadEntity,
  DimensionStyle,
  DraftingSettings,
  DrawingDocument,
  Layer,
  LinearUnitFormat,
  OSnapMode,
  PageSetup,
  PaperSizeName,
  UnitName,
} from '../engine/types';

export type ActiveModalType =
  | null
  | 'dimstyle'
  | 'units'
  | 'print'
  | 'settings'
  | 'templates'
  | 'dwg_notice'
  | 'save_as'
  | 'tool_guide'
  | 'toolbar_customize'
  | 'qselect'
  | 'text_prompt'
  | 'array_prompt'
  | 'about';

export interface ApplyUnitSystemPayload {
  targetUnit: UnitName;
  settingsPatch: Partial<DraftingSettings>;
  scaleGeometry: boolean;
  scaleAnnotationStyles: boolean;
  rescaleGridAndSnap: boolean;
}

export const DimStyleModal: React.FC<{
  doc: DrawingDocument;
  onUpdate: (updater: (prev: DrawingDocument) => DrawingDocument) => void;
  onClose: () => void;
}> = ({ doc, onUpdate, onClose }) => {
  const [selectedId, setSelectedId] = useState(doc.activeDimStyleId);
  const style = doc.dimStyles.find((s) => s.id === selectedId) || doc.dimStyles[0];

  const updateStyle = (patch: Partial<DimensionStyle>) => {
    onUpdate((prev) => ({
      ...prev,
      dimStyles: prev.dimStyles.map((s) => (s.id === style.id ? { ...s, ...patch } : s)),
    }));
  };

  return (
    <ModalShell title="Dimension Style Manager" onClose={onClose} width="max-w-xl">
      <div className="grid grid-cols-1 sm:grid-cols-[170px_1fr] gap-4">
        <div className="space-y-2 border-r border-[#333a47] pr-3">
          <div className="text-[11px] font-semibold text-[#94a3b8]">STYLES</div>
          <div className="space-y-1">
            {doc.dimStyles.map((s) => (
              <button
                key={s.id}
                onClick={() => setSelectedId(s.id)}
                className={`w-full text-left px-2.5 py-1.5 rounded text-xs flex items-center justify-between ${
                  s.id === style.id
                    ? 'bg-[#38bdf8]/20 text-[#38bdf8] border border-[#38bdf8]/50'
                    : 'bg-[#1a1e26] text-[#cbd5e1] hover:bg-[#252a35]'
                }`}
              >
                <span className="truncate">{s.name}</span>
                {doc.activeDimStyleId === s.id && <Check size={12} />}
              </button>
            ))}
          </div>
          <button
            onClick={() =>
              onUpdate((prev) => ({ ...prev, activeDimStyleId: style.id }))
            }
            className="w-full py-1.5 px-2 bg-[#2c3442] hover:bg-[#38bdf8] hover:text-[#0f172a] rounded text-xs font-medium transition-colors"
          >
            Set Current
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <Field label="Text Height">
            <input
              type="number"
              step="any"
              value={style.textHeight}
              onChange={(e) => updateStyle({ textHeight: Math.max(0.001, parseFloat(e.target.value) || 0.25) })}
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1 text-white tabular-nums"
            />
          </Field>
          <Field label="Arrow Size">
            <input
              type="number"
              step="any"
              value={style.arrowSize}
              onChange={(e) => updateStyle({ arrowSize: Math.max(0.001, parseFloat(e.target.value) || 0.15) })}
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1 text-white tabular-nums"
            />
          </Field>
          <Field label="Ext Line Offset">
            <input
              type="number"
              step="any"
              value={style.extLineOffset}
              onChange={(e) => updateStyle({ extLineOffset: Math.max(0, parseFloat(e.target.value) || 0) })}
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1 text-white tabular-nums"
            />
          </Field>
          <Field label="Ext Line Extend">
            <input
              type="number"
              step="any"
              value={style.extLineExtend}
              onChange={(e) => updateStyle({ extLineExtend: Math.max(0, parseFloat(e.target.value) || 0) })}
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1 text-white tabular-nums"
            />
          </Field>
          <Field label="Precision (Decimals)">
            <input
              type="number"
              min={0}
              max={6}
              value={style.precision}
              onChange={(e) => updateStyle({ precision: Math.max(0, Math.min(6, parseInt(e.target.value, 10) || 0)) })}
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1 text-white tabular-nums"
            />
          </Field>
          <Field label="Scale Factor">
            <input
              type="number"
              step="0.1"
              value={style.scaleFactor}
              onChange={(e) => updateStyle({ scaleFactor: Math.max(0.001, parseFloat(e.target.value) || 1) })}
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1 text-white tabular-nums"
            />
          </Field>
          <Field label="Unit Format">
            <select
              value={style.unitFormat}
              onChange={(e) => updateStyle({ unitFormat: e.target.value as DimensionStyle['unitFormat'] })}
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1 text-white"
            >
              <option value="Decimal">Decimal</option>
              <option value="Architectural">Architectural (ft-in)</option>
              <option value="Engineering">Engineering (ft-dec in)</option>
              <option value="Fractional">Fractional</option>
              <option value="Scientific">Scientific</option>
            </select>
          </Field>
          <Field label="Decimal Separator">
            <select
              value={style.decimalSeparator}
              onChange={(e) => updateStyle({ decimalSeparator: e.target.value as '.' | ',' })}
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1 text-white"
            >
              <option value=".">Period (.)</option>
              <option value=",">Comma (,)</option>
            </select>
          </Field>
          <Field label="Unit Suffix">
            <input
              type="text"
              value={style.unitSuffix}
              onChange={(e) => updateStyle({ unitSuffix: e.target.value })}
              placeholder="e.g. mm"
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1 text-white"
            />
          </Field>
          <Field label="Text Placement">
            <select
              value={style.textPlacement}
              onChange={(e) => updateStyle({ textPlacement: e.target.value as 'above' | 'centered' })}
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1 text-white"
            >
              <option value="above">Above Line</option>
              <option value="centered">Centered</option>
            </select>
          </Field>
          <Field label="Dimension Color">
            <input
              type="color"
              value={style.color}
              onChange={(e) => updateStyle({ color: e.target.value })}
              className="w-full h-7 bg-[#13161c] border border-[#343b48] rounded cursor-pointer"
            />
          </Field>
          <div className="col-span-2 mt-1 pt-2.5 border-t border-[#333a47] space-y-2">
            <label className="flex items-center justify-between gap-2 cursor-pointer">
              <span className="font-semibold text-[#e2e8f0]">Display Alternate Units [Dual]</span>
              <input
                type="checkbox"
                checked={Boolean(style.alternateUnits)}
                onChange={(e) => {
                  const enabled = e.target.checked;
                  const def = getUnitDefinition(doc.settings.units);
                  const secDef = getUnitDefinition(def.secondaryUnit);
                  updateStyle({
                    alternateUnits: enabled,
                    alternateMultiplier:
                      style.alternateMultiplier ?? getUnitScaleFactor(doc.settings.units, secDef.id),
                    alternateSuffix: style.alternateSuffix ?? ` ${secDef.shortLabel}`,
                    alternatePrecision: style.alternatePrecision ?? 2,
                  });
                }}
                className="accent-[#38bdf8]"
              />
            </label>
            {style.alternateUnits && (
              <div className="grid grid-cols-3 gap-2">
                <Field label="Alt Multiplier">
                  <input
                    type="number"
                    step="any"
                    value={style.alternateMultiplier ?? 0.03937}
                    onChange={(e) =>
                      updateStyle({
                        alternateMultiplier: Math.max(1e-9, parseFloat(e.target.value) || 1),
                      })
                    }
                    className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1 text-white tabular-nums"
                  />
                </Field>
                <Field label="Alt Precision">
                  <input
                    type="number"
                    min={0}
                    max={6}
                    value={style.alternatePrecision ?? 2}
                    onChange={(e) =>
                      updateStyle({
                        alternatePrecision: Math.max(0, Math.min(6, parseInt(e.target.value, 10) || 0)),
                      })
                    }
                    className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1 text-white tabular-nums"
                  />
                </Field>
                <Field label="Alt Suffix">
                  <input
                    type="text"
                    value={style.alternateSuffix ?? ''}
                    onChange={(e) => updateStyle({ alternateSuffix: e.target.value })}
                    placeholder="e.g. in"
                    className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1 text-white"
                  />
                </Field>
              </div>
            )}
            <div className="px-2.5 py-1.5 rounded bg-[#141820] border border-[#2d3442] flex items-center justify-between text-[11px]">
              <span className="text-[#94a3b8]">Sample Dimension Preview:</span>
              <span className="font-mono-cad font-semibold text-[#38bdf8]">
                {formatDimensionText(
                  {
                    id: '_preview',
                    type: 'dimension',
                    layerId: '0',
                    color: 'BYLAYER',
                    linetype: 'Continuous',
                    lineweight: -1,
                    transparency: 0,
                    subtype: 'linear',
                    styleId: style.id,
                    p1: { x: 0, y: 0 },
                    p2: { x: 1000, y: 0 },
                    textPos: { x: 500, y: 100 },
                  },
                  style,
                  doc.settings.units,
                  doc.settings
                )}
              </span>
            </div>
          </div>
        </div>
      </div>
    </ModalShell>
  );
};

export const DrawingUnitsModal: React.FC<{
  doc: DrawingDocument;
  onApply: (payload: ApplyUnitSystemPayload) => void;
  onClose: () => void;
}> = ({ doc, onApply, onClose }) => {
  const s = doc.settings;
  const [targetUnit, setTargetUnit] = useState<UnitName>(s.units || 'mm');
  const [linearFormat, setLinearFormat] = useState<LinearUnitFormat>(s.linearUnitFormat || 'Decimal');
  const [precision, setPrecision] = useState<number>(s.precision ?? 2);
  const [fractionPrecision, setFractionPrecision] = useState<number>(s.fractionPrecision ?? 16);
  const [angularFormat, setAngularFormat] = useState<AngularUnitFormat>(s.angularUnitFormat || 'DecimalDegrees');
  const [angularPrecision, setAngularPrecision] = useState<number>(s.angularPrecision ?? 2);
  const [angleClockwise, setAngleClockwise] = useState<boolean>(Boolean(s.angleClockwise));
  const [angleBaseDirection, setAngleBaseDirection] = useState<AngleBaseDirection>(s.angleBaseDirection || 'east');
  const [dualUnits, setDualUnits] = useState<boolean>(Boolean(s.dualUnits));
  const [dualUnitTarget, setDualUnitTarget] = useState<UnitName | 'auto'>(s.dualUnitTarget || 'auto');

  const [scaleGeometry, setScaleGeometry] = useState<boolean>(true);
  const [scaleAnnotationStyles, setScaleAnnotationStyles] = useState<boolean>(true);
  const [rescaleGridAndSnap, setRescaleGridAndSnap] = useState<boolean>(true);

  const [calcValue, setCalcValue] = useState<string>('1000');
  const [calcFrom, setCalcFrom] = useState<UnitName>(s.units || 'mm');
  const [calcTo, setCalcTo] = useState<UnitName>(getUnitDefinition(s.units).secondaryUnit);

  const currentUnit = s.units || 'mm';
  const unitChanged = targetUnit !== currentUnit;
  const conversionFactor = getUnitScaleFactor(currentUnit, targetUnit);

  const docBBox = useMemo(() => getDocumentBBox(doc.entities, doc.blocks), [doc.entities, doc.blocks]);

  const draftPreviewSettings: DraftingSettings = {
    ...s,
    units: targetUnit,
    linearUnitFormat: linearFormat,
    precision,
    fractionPrecision,
    angularUnitFormat: angularFormat,
    angularPrecision,
    angleClockwise,
    angleBaseDirection,
    dualUnits,
    dualUnitTarget: dualUnitTarget === 'auto' ? undefined : dualUnitTarget,
  };

  const sampleLinearValue =
    targetUnit === 'km' || targetUnit === 'mi'
      ? 1.25
      : targetUnit === 'm' || targetUnit === 'yd'
        ? 4.375
        : targetUnit === 'in'
          ? 18.625
          : targetUnit === 'ft'
            ? 12.54
            : 1524.5;

  const sampleLinearText = formatDualLength(sampleLinearValue, draftPreviewSettings);
  const sampleAngleText = formatAngleValue(42.5875, draftPreviewSettings);

  const calcNumeric = parseFloat(calcValue);
  const calcValid = Number.isFinite(calcNumeric);
  const calcLinearResult = calcValid ? convertUnitValue(calcNumeric, calcFrom, calcTo) : 0;
  const calcAreaResult = calcValid ? convertAreaValue(calcNumeric, calcFrom, calcTo) : 0;
  const calcFromDef = getUnitDefinition(calcFrom);
  const calcToDef = getUnitDefinition(calcTo);

  const applyPreset = (presetPatch: Partial<DraftingSettings>) => {
    if (presetPatch.units) setTargetUnit(presetPatch.units);
    if (presetPatch.linearUnitFormat) setLinearFormat(presetPatch.linearUnitFormat);
    if (presetPatch.precision !== undefined) setPrecision(presetPatch.precision);
    if (presetPatch.fractionPrecision !== undefined) setFractionPrecision(presetPatch.fractionPrecision);
    if (presetPatch.angularUnitFormat) setAngularFormat(presetPatch.angularUnitFormat);
    if (presetPatch.angularPrecision !== undefined) setAngularPrecision(presetPatch.angularPrecision);
    if (presetPatch.angleClockwise !== undefined) setAngleClockwise(presetPatch.angleClockwise);
    if (presetPatch.angleBaseDirection) setAngleBaseDirection(presetPatch.angleBaseDirection);
    if (presetPatch.dualUnits !== undefined) setDualUnits(presetPatch.dualUnits);
    if (presetPatch.dualUnitTarget) setDualUnitTarget(presetPatch.dualUnitTarget);
    else setDualUnitTarget('auto');
  };

  const handleSubmit = () => {
    onApply({
      targetUnit,
      settingsPatch: {
        linearUnitFormat: linearFormat,
        precision,
        fractionPrecision,
        angularUnitFormat: angularFormat,
        angularPrecision,
        angleClockwise,
        angleBaseDirection,
        dualUnits,
        dualUnitTarget: dualUnitTarget === 'auto' ? undefined : dualUnitTarget,
      },
      scaleGeometry: unitChanged && scaleGeometry,
      scaleAnnotationStyles: unitChanged && scaleAnnotationStyles,
      rescaleGridAndSnap: unitChanged && rescaleGridAndSnap,
    });
    onClose();
  };

  return (
    <ModalShell title="Drawing Units & Unit System Manager (UNITS)" onClose={onClose} width="max-w-3xl">
      <div className="space-y-3.5 text-xs max-h-[82vh] overflow-y-auto cad-scroll pr-1">
        {/* Quick Industry Presets */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#94a3b8]">
              Quick CAD Standards &amp; Presets
            </span>
            <span className="text-[10px] text-[#64748b]">
              INSUNITS = {getUnitDefinition(targetUnit).insunits}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {UNIT_PRESETS.map((preset) => {
              const active =
                preset.patch.units === targetUnit &&
                preset.patch.linearUnitFormat === linearFormat &&
                preset.patch.angularUnitFormat === angularFormat;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.patch)}
                  className={`text-left px-2.5 py-1.5 rounded border transition-colors ${
                    active
                      ? 'bg-[#38bdf8]/15 border-[#38bdf8] text-white'
                      : 'bg-[#171b23] border-[#313847] text-[#cbd5e1] hover:border-[#4b566b]'
                  }`}
                >
                  <div className="font-semibold text-[11px] flex items-center justify-between gap-1">
                    <span className="truncate">{preset.label}</span>
                    {active && <Check size={11} className="text-[#38bdf8] shrink-0" />}
                  </div>
                  <div className="text-[10px] text-[#94a3b8] truncate">{preset.subtitle}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Length & Angle Grids */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Length Panel */}
          <div className="bg-[#181c24] border border-[#313847] rounded p-3 space-y-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#38bdf8] flex items-center gap-1.5">
              <Compass size={12} />
              Length Format
            </div>
            <Field label="Linear Type">
              <select
                value={linearFormat}
                onChange={(e) => setLinearFormat(e.target.value as LinearUnitFormat)}
                className="w-full bg-[#12151b] border border-[#343b48] rounded px-2 py-1.5 text-white"
              >
                <option value="Decimal">Decimal (1524.50)</option>
                <option value="Architectural">Architectural (5&apos;-0 1/2&quot;)</option>
                <option value="Engineering">Engineering (5&apos;-0.50&quot;)</option>
                <option value="Fractional">Fractional (15 1/2)</option>
                <option value="Scientific">Scientific (1.52E+3)</option>
              </select>
            </Field>
            {linearFormat === 'Architectural' || linearFormat === 'Fractional' ? (
              <Field label="Fraction Precision">
                <select
                  value={fractionPrecision}
                  onChange={(e) => setFractionPrecision(Number(e.target.value))}
                  className="w-full bg-[#12151b] border border-[#343b48] rounded px-2 py-1.5 text-white tabular-nums"
                >
                  {[1, 2, 4, 8, 16, 32, 64].map((d) => (
                    <option key={d} value={d}>
                      {d === 1 ? '0 (Whole)' : `1/${d}`}
                    </option>
                  ))}
                </select>
              </Field>
            ) : (
              <Field label="Decimal Precision">
                <select
                  value={precision}
                  onChange={(e) => setPrecision(Number(e.target.value))}
                  className="w-full bg-[#12151b] border border-[#343b48] rounded px-2 py-1.5 text-white tabular-nums"
                >
                  {[0, 1, 2, 3, 4, 5, 6].map((p) => (
                    <option key={p} value={p}>
                      {p === 0 ? '0' : `0.${'0'.repeat(p)}`} ({p} decimal{p === 1 ? '' : 's'})
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <div className="px-2 py-1.5 rounded bg-[#12151b] border border-[#2a303d] flex items-center justify-between text-[11px]">
              <span className="text-[#94a3b8]">Sample Output:</span>
              <span className="font-mono-cad font-semibold text-white">{sampleLinearText}</span>
            </div>
          </div>

          {/* Angle Panel */}
          <div className="bg-[#181c24] border border-[#313847] rounded p-3 space-y-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#38bdf8]">
              Angle Format &amp; Direction
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Angle Type">
                <select
                  value={angularFormat}
                  onChange={(e) => setAngularFormat(e.target.value as AngularUnitFormat)}
                  className="w-full bg-[#12151b] border border-[#343b48] rounded px-2 py-1.5 text-white"
                >
                  <option value="DecimalDegrees">Decimal Degrees</option>
                  <option value="DegMinSec">Deg / Min / Sec</option>
                  <option value="Grads">Grads (g)</option>
                  <option value="Radians">Radians (r)</option>
                  <option value="Surveyor">Surveyor&apos;s Units</option>
                </select>
              </Field>
              <Field label="Angle Precision">
                <select
                  value={angularPrecision}
                  onChange={(e) => setAngularPrecision(Number(e.target.value))}
                  className="w-full bg-[#12151b] border border-[#343b48] rounded px-2 py-1.5 text-white tabular-nums"
                >
                  {[0, 1, 2, 3, 4, 5, 6].map((p) => (
                    <option key={p} value={p}>
                      {p} {angularFormat === 'DegMinSec' ? '(sec)' : 'dec'}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-2 items-end">
              <Field label="Base Angle (0°)">
                <select
                  value={angleBaseDirection}
                  onChange={(e) => setAngleBaseDirection(e.target.value as AngleBaseDirection)}
                  disabled={angularFormat === 'Surveyor'}
                  className="w-full bg-[#12151b] border border-[#343b48] rounded px-2 py-1.5 text-white disabled:opacity-50"
                >
                  <option value="east">East (0° Right)</option>
                  <option value="north">North (90° Up)</option>
                  <option value="west">West (180° Left)</option>
                  <option value="south">South (270° Down)</option>
                </select>
              </Field>
              <label className="flex items-center gap-2 px-2 py-1.5 rounded bg-[#12151b] border border-[#343b48] cursor-pointer text-[11px] text-[#e2e8f0]">
                <input
                  type="checkbox"
                  checked={angleClockwise}
                  onChange={(e) => setAngleClockwise(e.target.checked)}
                  disabled={angularFormat === 'Surveyor'}
                  className="accent-[#38bdf8]"
                />
                <span>Clockwise</span>
              </label>
            </div>
            <div className="px-2 py-1.5 rounded bg-[#12151b] border border-[#2a303d] flex items-center justify-between text-[11px]">
              <span className="text-[#94a3b8]">Sample Angle:</span>
              <span className="font-mono-cad font-semibold text-white">{sampleAngleText}</span>
            </div>
          </div>
        </div>

        {/* Insertion Scale & Dual Units */}
        <div className="bg-[#181c24] border border-[#313847] rounded p-3 space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
            <Field label="Drawing &amp; Insertion Scale Units ($INSUNITS)">
              <select
                value={targetUnit}
                onChange={(e) => {
                  const next = e.target.value as UnitName;
                  setTargetUnit(next);
                  setCalcFrom(next);
                  setCalcTo(getUnitDefinition(next).secondaryUnit);
                }}
                className="w-full bg-[#12151b] border border-[#343b48] rounded px-2 py-1.5 text-white"
              >
                {UNIT_LIST.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.shortLabel}) — DXF #{u.insunits}
                  </option>
                ))}
              </select>
            </Field>
            <div className="space-y-1.5">
              <label className="flex items-center justify-between gap-2 text-[11px] text-[#e2e8f0] cursor-pointer pt-0.5">
                <span>Dual / Alternate Unit Readout (Metric ↔ Imperial)</span>
                <input
                  type="checkbox"
                  checked={dualUnits}
                  onChange={(e) => setDualUnits(e.target.checked)}
                  className="accent-[#38bdf8]"
                />
              </label>
              <select
                value={dualUnitTarget}
                onChange={(e) => setDualUnitTarget(e.target.value as UnitName | 'auto')}
                disabled={!dualUnits}
                className="w-full bg-[#12151b] border border-[#343b48] rounded px-2 py-1.5 text-white disabled:opacity-45"
              >
                <option value="auto">
                  Auto Secondary ({getUnitDefinition(getUnitDefinition(targetUnit).secondaryUnit).name})
                </option>
                {UNIT_LIST.filter((u) => u.id !== targetUnit && u.id !== 'unitless').map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.shortLabel})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {unitChanged && (
            <div className="mt-1 p-2.5 rounded bg-[#0f2336]/70 border border-[#38bdf8]/45 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-[#7dd3fc]">
                  Unit Conversion: {getUnitDefinition(currentUnit).name} → {getUnitDefinition(targetUnit).name}
                </span>
                <span className="font-mono-cad text-[#fde68a]">
                  Scale Factor: ×{Number(conversionFactor.toPrecision(7))}
                </span>
              </div>
              {docBBox && (
                <div className="text-[10.5px] font-mono-cad text-[#cbd5e1] flex flex-wrap gap-x-4 gap-y-1">
                  <span>
                    Current Extent: {(docBBox.maxX - docBBox.minX).toFixed(2)} × {(docBBox.maxY - docBBox.minY).toFixed(2)}{' '}
                    {getUnitDefinition(currentUnit).shortLabel}
                  </span>
                  <span>
                    After Conversion:{' '}
                    {formatLinearValue(
                      (docBBox.maxX - docBBox.minX) * (scaleGeometry ? conversionFactor : 1),
                      { units: targetUnit, linearUnitFormat: linearFormat, precision, fractionPrecision }
                    )}{' '}
                    ×{' '}
                    {formatLinearValue(
                      (docBBox.maxY - docBBox.minY) * (scaleGeometry ? conversionFactor : 1),
                      { units: targetUnit, linearUnitFormat: linearFormat, precision, fractionPrecision }
                    )}{' '}
                    {getUnitDefinition(targetUnit).shortLabel}
                  </span>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-0.5 text-[11px] text-[#e2e8f0]">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={scaleGeometry}
                    onChange={(e) => setScaleGeometry(e.target.checked)}
                    className="accent-[#38bdf8]"
                  />
                  <span>Scale Objects &amp; Blocks</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={scaleAnnotationStyles}
                    onChange={(e) => setScaleAnnotationStyles(e.target.checked)}
                    className="accent-[#38bdf8]"
                  />
                  <span>Scale Text &amp; Dim Styles</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rescaleGridAndSnap}
                    onChange={(e) => setRescaleGridAndSnap(e.target.checked)}
                    className="accent-[#38bdf8]"
                  />
                  <span>Rescale Grid &amp; Snap</span>
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Built-in Unit Conversion Calculator */}
        <div className="bg-[#161a21] border border-[#2d3442] rounded p-2.5 space-y-2">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#94a3b8] flex items-center gap-1.5">
            <ArrowRightLeft size={11} className="text-[#38bdf8]" />
            Quick Engineering Unit Converter Calculator
          </div>
          <div className="grid grid-cols-[1fr_1fr_auto_1fr] gap-2 items-center">
            <input
              type="number"
              step="any"
              value={calcValue}
              onChange={(e) => setCalcValue(e.target.value)}
              className="bg-[#12151b] border border-[#343b48] rounded px-2 py-1 text-white font-mono-cad tabular-nums"
              placeholder="Value"
            />
            <select
              value={calcFrom}
              onChange={(e) => setCalcFrom(e.target.value as UnitName)}
              className="bg-[#12151b] border border-[#343b48] rounded px-2 py-1 text-white"
            >
              {UNIT_LIST.filter((u) => u.id !== 'unitless').map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.shortLabel})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                setCalcFrom(calcTo);
                setCalcTo(calcFrom);
              }}
              title="Swap Units"
              className="px-2 py-1 rounded bg-[#252c38] hover:bg-[#38bdf8] hover:text-[#0f172a] text-[#cbd5e1] transition-colors"
            >
              ⇄
            </button>
            <select
              value={calcTo}
              onChange={(e) => setCalcTo(e.target.value as UnitName)}
              className="bg-[#12151b] border border-[#343b48] rounded px-2 py-1 text-white"
            >
              {UNIT_LIST.filter((u) => u.id !== 'unitless').map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.shortLabel})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-mono-cad">
            <div className="px-2 py-1 rounded bg-[#12151b] border border-[#2a303d] flex justify-between gap-2">
              <span className="text-[#94a3b8]">Length:</span>
              <span className="text-[#38bdf8] font-semibold tabular-nums">
                {calcValid
                  ? `${Number(calcLinearResult.toPrecision(7))} ${calcToDef.shortLabel}${
                      calcTo === 'in'
                        ? ` (${formatLinearValue(calcLinearResult, { units: 'in', linearUnitFormat: 'Architectural', fractionPrecision: 16 })})`
                        : ''
                    }`
                  : '—'}
              </span>
            </div>
            <div className="px-2 py-1 rounded bg-[#12151b] border border-[#2a303d] flex justify-between gap-2">
              <span className="text-[#94a3b8]">Area ({calcFromDef.shortLabel}² → {calcToDef.shortLabel}²):</span>
              <span className="text-[#4ade80] font-semibold tabular-nums">
                {calcValid ? `${Number(calcAreaResult.toPrecision(7))} ${calcToDef.shortLabel}²` : '—'}
              </span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-2 pt-1 border-t border-[#313847]">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded bg-[#252c38] hover:bg-[#313a4a] text-[#cbd5e1] border border-[#3a4354]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="px-4 py-1.5 rounded bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0f172a] font-semibold transition-colors"
          >
            {unitChanged && scaleGeometry ? 'Convert & Apply Units' : 'Apply Unit Settings'}
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export const PrintPlotModal: React.FC<{
  doc: DrawingDocument;
  onClose: () => void;
}> = ({ doc, onClose }) => {
  const [setup, setSetup] = useState<PageSetup>({
    paperSize: 'A3',
    orientation: 'landscape',
    plotArea: 'extents',
    scaleMode: 'fit',
    customScale: 0.02,
    colorMode: 'color',
    useLineweights: true,
  });
  const previewRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = 360;
    const h = 250;
    canvas.width = w;
    canvas.height = h;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    const activeLayout = doc.layouts.find((l) => l.id === doc.activeLayoutId) || doc.layouts[0];
    const isPaperPreview = Boolean(activeLayout && !activeLayout.isModel);

    const monoDoc: DrawingDocument = {
      ...doc,
      activeLayoutId: isPaperPreview ? activeLayout.id : 'model',
      layers: doc.layers.map((l) => ({
        ...l,
        color:
          setup.colorMode === 'monochrome'
            ? '#111827'
            : l.color.toLowerCase() === '#ffffff'
              ? isPaperPreview
                ? '#ffffff'
                : '#0f172a'
              : l.color,
      })),
      entities: doc.entities.map((e) => ({
        ...e,
        color:
          setup.colorMode === 'monochrome'
            ? '#111827'
            : e.color.toLowerCase() === '#ffffff'
              ? isPaperPreview
                ? '#ffffff'
                : '#0f172a'
              : e.color,
      })),
      settings: {
        ...doc.settings,
        backgroundColor: isPaperPreview ? '#0a0d12' : '#ffffff',
        grid: false,
        lineweightDisplay: setup.useLineweights,
      },
    };

    const previewCam = isPaperPreview
      ? getPaperSheetFitCamera(activeLayout, w, h, 14)
      : (() => {
          const bbox = getDocumentBBox(doc.entities, doc.blocks) || { minX: 0, minY: 0, maxX: 1000, maxY: 1000 };
          const worldW = Math.max(1, bbox.maxX - bbox.minX);
          const worldH = Math.max(1, bbox.maxY - bbox.minY);
          const zoom = Math.min((w - 36) / worldW, (h - 46) / worldH) * 0.9;
          const cx = (bbox.minX + bbox.maxX) / 2;
          const cy = (bbox.minY + bbox.maxY) / 2;
          return { panX: w / 2 - cx * zoom, panY: h / 2 + cy * zoom, zoom };
        })();

    renderCadViewport(
      ctx,
      w,
      h,
      1,
      monoDoc,
      previewCam,
      {
        selectedIds: new Set(),
        hoveredId: null,
        cursorWorld: null,
        cursorScreen: null,
        snapResult: null,
        selectionBox: null,
        previewEntities: [],
        showCrosshair: false,
      }
    );

    if (!isPaperPreview) {
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      ctx.strokeRect(10, 10, w - 20, h - 20);
    }
  }, [doc, setup]);

  const [pdfStatus, setPdfStatus] = useState<string | null>(null);

  const buildPdfFilename = () =>
    `${doc.metadata.filename.replace(/\.[^.]+$/, '') || 'Drawing'}_${setup.paperSize}.pdf`;

  const handleExportPdf = async () => {
    const bytes = generateVectorPdf(doc, setup);
    const filename = buildPdfFilename();
    const res = await saveLocalFileWithPicker(filename, 'pdf', () => ({
      bytes,
      mimeType: 'application/pdf',
    }));
    if (res.status === 'saved') {
      setPdfStatus(res.uri ? `Saved to Documents/CAD MASTER/${filename}` : `Saved "${res.fileName}"`);
    } else if (res.status === 'downloaded') {
      setPdfStatus(`Downloaded "${res.fileName}"`);
    } else if (res.status === 'error') {
      setPdfStatus(res.error);
    }
  };

  const handleSharePdf = async () => {
    const bytes = generateVectorPdf(doc, setup);
    const filename = buildPdfFilename();
    const res = await shareLocalFile(filename, { bytes, mimeType: 'application/pdf' });
    if (res.shared) {
      setPdfStatus(`Shared "${filename}"`);
    } else if (res.error) {
      setPdfStatus(res.error);
    }
  };

  return (
    <ModalShell title="Plot / Page Setup & Vector PDF Export" onClose={onClose} width="max-w-2xl">
      <div className="grid grid-cols-1 md:grid-cols-[1fr_360px] gap-4">
        <div className="space-y-2.5 text-xs">
          <Field label="Paper Size">
            <select
              value={setup.paperSize}
              onChange={(e) => setSetup({ ...setup, paperSize: e.target.value as PaperSizeName })}
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1.5 text-white"
            >
              {(Object.keys(PAPER_DIMENSIONS_MM) as PaperSizeName[]).map((sz) => (
                <option key={sz} value={sz}>
                  {sz} ({PAPER_DIMENSIONS_MM[sz].width} × {PAPER_DIMENSIONS_MM[sz].height} mm)
                </option>
              ))}
            </select>
          </Field>
          <Field label="Orientation">
            <div className="grid grid-cols-2 gap-1.5">
              {(['landscape', 'portrait'] as const).map((o) => (
                <button
                  key={o}
                  onClick={() => setSetup({ ...setup, orientation: o })}
                  className={`py-1.5 rounded border capitalize ${
                    setup.orientation === o
                      ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8]'
                      : 'bg-[#15181e] border-[#343b48] text-[#94a3b8]'
                  }`}
                >
                  {o}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Plot Scale">
            <select
              value={setup.scaleMode}
              onChange={(e) => setSetup({ ...setup, scaleMode: e.target.value as 'fit' | 'custom' })}
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1.5 text-white"
            >
              <option value="fit">Fit to Paper</option>
              <option value="custom">Custom Scale Factor</option>
            </select>
          </Field>
          {setup.scaleMode === 'custom' && (
            <Field label="Scale Ratio (mm/unit)">
              <input
                type="number"
                step="0.005"
                value={setup.customScale}
                onChange={(e) => setSetup({ ...setup, customScale: Math.max(0.0001, parseFloat(e.target.value) || 0.01) })}
                className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1 text-white tabular-nums"
              />
            </Field>
          )}
          <Field label="Plot Style">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => setSetup({ ...setup, colorMode: 'color' })}
                className={`py-1.5 rounded border ${
                  setup.colorMode === 'color'
                    ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8]'
                    : 'bg-[#15181e] border-[#343b48] text-[#94a3b8]'
                }`}
              >
                Color Plot
              </button>
              <button
                onClick={() => setSetup({ ...setup, colorMode: 'monochrome' })}
                className={`py-1.5 rounded border ${
                  setup.colorMode === 'monochrome'
                    ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8]'
                    : 'bg-[#15181e] border-[#343b48] text-[#94a3b8]'
                }`}
              >
                Monochrome
              </button>
            </div>
          </Field>
          <label className="flex items-center gap-2 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={setup.useLineweights}
              onChange={(e) => setSetup({ ...setup, useLineweights: e.target.checked })}
            />
            <span>Plot Object Lineweights</span>
          </label>

          <div className="pt-3 flex gap-2">
            <button
              type="button"
              onClick={handleExportPdf}
              className="flex-1 py-2 px-3 bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0f172a] font-semibold rounded flex items-center justify-center gap-1.5 transition-colors"
            >
              <Download size={14} />
              Save PDF
            </button>
            <button
              type="button"
              onClick={handleSharePdf}
              title="Share Vector PDF"
              className="py-2 px-3 bg-[#242b38] hover:bg-[#323b4d] text-[#7dd3fc] rounded flex items-center justify-center gap-1.5 border border-[#38bdf8]/35"
            >
              <Share2 size={14} />
              Share
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="py-2 px-3 bg-[#2c3442] hover:bg-[#3b4556] text-white rounded flex items-center justify-center gap-1.5 border border-[#424c5f]"
            >
              <Printer size={14} />
              Print
            </button>
          </div>
          {pdfStatus && (
            <div className="px-2.5 py-1.5 rounded bg-[#0f2936] border border-[#0284c7]/40 text-[11px] text-[#7dd3fc]">
              {pdfStatus}
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold text-[#94a3b8]">PRINT PREVIEW ({setup.paperSize})</div>
          <canvas
            ref={previewRef}
            className="w-full rounded border border-[#343b48] bg-white"
          />
          <div className="text-[11px] text-[#94a3b8]">
            Vector PDF 1.4 output preserves crisp geometry, hatch fills, wipeout masks, layer transparency, lineweights, and title block border.
          </div>
        </div>
      </div>
    </ModalShell>
  );
};

export const WorkspaceSettingsModal: React.FC<{
  doc: DrawingDocument;
  onUpdate: (updater: (prev: DrawingDocument) => DrawingDocument) => void;
  onClose: () => void;
  workspacePreset?: 'drafting' | 'classic';
  onChangeWorkspacePreset?: (preset: 'drafting' | 'classic') => void;
  showFileTabs?: boolean;
  onToggleFileTabs?: (next: boolean) => void;
  showLayoutTabs?: boolean;
  onToggleLayoutTabs?: (next: boolean) => void;
  multiSelectMode?: boolean;
  onToggleMultiSelect?: (next: boolean) => void;
  linkedFileLabel?: string | null;
  onOpenFile?: () => void;
  onOpenSaveAs?: () => void;
  onOpenToolbars?: () => void;
  onOpenGuide?: () => void;
}> = ({
  doc,
  onUpdate,
  onClose,
  workspacePreset = 'drafting',
  onChangeWorkspacePreset,
  showFileTabs = true,
  onToggleFileTabs,
  showLayoutTabs = true,
  onToggleLayoutTabs,
  multiSelectMode = true,
  onToggleMultiSelect,
  linkedFileLabel = null,
  onOpenFile,
  onOpenSaveAs,
  onOpenToolbars,
  onOpenGuide,
}) => {
  type OptionsTab = 'Files' | 'Display' | 'Open and Save' | 'Drafting' | 'Selection';
  const [activeTab, setActiveTab] = useState<OptionsTab>('Display');
  const [draftSettings, setDraftSettings] = useState<DraftingSettings>(() => ({
    ...doc.settings,
    osnapModes: { ...doc.settings.osnapModes },
    pickboxSize: doc.settings.pickboxSize ?? 10,
    gripSize: doc.settings.gripSize ?? 8,
    showGrips: doc.settings.showGrips !== false,
    applySolidFill: doc.settings.applySolidFill !== false,
  }));
  const [draftPreset, setDraftPreset] = useState<'drafting' | 'classic'>(workspacePreset);
  const [draftFileTabs, setDraftFileTabs] = useState<boolean>(showFileTabs);
  const [draftLayoutTabs, setDraftLayoutTabs] = useState<boolean>(showLayoutTabs);
  const [draftMultiSelect, setDraftMultiSelect] = useState<boolean>(multiSelectMode);

  const osnapList: Array<{ key: OSnapMode; label: string }> = [
    { key: 'endpoint', label: 'Endpoint' },
    { key: 'midpoint', label: 'Midpoint' },
    { key: 'center', label: 'Center' },
    { key: 'node', label: 'Node' },
    { key: 'quadrant', label: 'Quadrant' },
    { key: 'intersection', label: 'Intersection' },
    { key: 'perpendicular', label: 'Perpendicular' },
    { key: 'tangent', label: 'Tangent' },
    { key: 'nearest', label: 'Nearest' },
    { key: 'extension', label: 'Extension' },
    { key: 'parallel', label: 'Parallel' },
  ];

  const patchDraft = (patch: Partial<DraftingSettings>) => {
    setDraftSettings((prev) => ({ ...prev, ...patch }));
  };

  const applyChanges = () => {
    onUpdate((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...draftSettings,
        osnapModes: { ...draftSettings.osnapModes },
      },
    }));
    if (onChangeWorkspacePreset && draftPreset !== workspacePreset) {
      onChangeWorkspacePreset(draftPreset);
    }
    if (onToggleFileTabs && draftFileTabs !== showFileTabs) {
      onToggleFileTabs(draftFileTabs);
    }
    if (onToggleLayoutTabs && draftLayoutTabs !== showLayoutTabs) {
      onToggleLayoutTabs(draftLayoutTabs);
    }
    if (onToggleMultiSelect && draftMultiSelect !== multiSelectMode) {
      onToggleMultiSelect(draftMultiSelect);
    }
  };

  const pickboxPx = Math.max(4, Math.min(24, draftSettings.pickboxSize ?? 10));
  const gripPx = Math.max(4, Math.min(18, draftSettings.gripSize ?? 8));
  const tabs: OptionsTab[] = ['Files', 'Display', 'Open and Save', 'Drafting', 'Selection'];

  return (
    <ModalShell title="Options — AutoCAD Workspace & Drafting" onClose={onClose} width="max-w-2xl">
      <div className="space-y-3 text-xs text-[#cbd5e1]">
        {/* Current Profile Header */}
        <div className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[#161a21] border border-[#2f3643] text-[11px]">
          <span className="text-[#94a3b8]">
            Active Drawing: <strong className="text-white">{doc.metadata.filename}</strong>
          </span>
          <span className="text-[#38bdf8] font-mono-cad">
            Profile: {draftPreset === 'drafting' ? 'Drafting & Annotation' : 'CAD Classic'}
          </span>
        </div>

        {/* AutoCAD Options Horizontal Tabs */}
        <div className="flex items-center gap-0.5 border-b border-[#343b48] overflow-x-auto cad-scroll">
          {tabs.map((tab) => {
            const active = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`px-3 py-1.5 text-[11.5px] font-medium rounded-t border border-b-0 transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#2a303c] border-[#454f62] text-white'
                    : 'bg-[#191d25] border-transparent text-[#94a3b8] hover:text-[#e2e8f0]'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="min-h-[290px] bg-[#1a1e26] border border-[#323947] rounded p-3.5">
          {activeTab === 'Files' && (
            <div className="space-y-3">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[#94a3b8]">
                Search Paths, File Target &amp; Workspace Support
              </div>
              <div className="space-y-2 bg-[#14171d] border border-[#2c3340] rounded p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94a3b8]">Linked Local Disk Target</span>
                  <span className="font-mono-cad text-[#38bdf8] truncate max-w-[320px]">
                    {linkedFileLabel || 'Not linked yet (Ctrl+S prompts Save As)'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94a3b8]">Browser Auto-Recovery &amp; Recent Store</span>
                  <span className="font-mono-cad text-[#e2e8f0]">Local Indexed Snapshot (Active)</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94a3b8]">Supported CAD Interop</span>
                  <span className="font-mono-cad text-[#cbd5e1]">.DWG (LibreDWG), .DXF, .CADMASTER, .SVG, .PDF</span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                {onOpenFile && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenFile();
                    }}
                    className="px-3 py-1.5 rounded bg-[#252b36] hover:bg-[#313847] border border-[#3d4657] text-[#e2e8f0]"
                  >
                    Open Drawing (.DWG / .DXF)...
                  </button>
                )}
                {onOpenSaveAs && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSaveAs();
                    }}
                    className="px-3 py-1.5 rounded bg-[#252b36] hover:bg-[#313847] border border-[#3d4657] text-[#e2e8f0]"
                  >
                    Change Save Location (Save As)...
                  </button>
                )}
                {onOpenToolbars && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenToolbars();
                    }}
                    className="px-3 py-1.5 rounded bg-[#252b36] hover:bg-[#313847] border border-[#3d4657] text-[#e2e8f0]"
                  >
                    Customize Classic Toolbars...
                  </button>
                )}
              </div>
            </div>
          )}

          {activeTab === 'Display' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-3">
                <div className="border border-[#2e3543] rounded p-2.5 space-y-2 bg-[#151820]">
                  <div className="text-[11px] font-semibold text-[#94a3b8]">Window Elements</div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftPreset === 'drafting'}
                      onChange={(e) => setDraftPreset(e.target.checked ? 'drafting' : 'classic')}
                    />
                    <span>Show AutoCAD Ribbon (Drafting &amp; Annotation)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftFileTabs}
                      onChange={(e) => setDraftFileTabs(e.target.checked)}
                    />
                    <span>Display file tabs</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftLayoutTabs}
                      onChange={(e) => setDraftLayoutTabs(e.target.checked)}
                    />
                    <span>Display Layout and Model tabs</span>
                  </label>
                </div>

                <div className="border border-[#2e3543] rounded p-2.5 space-y-2 bg-[#151820]">
                  <div className="text-[11px] font-semibold text-[#94a3b8]">Display Performance</div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftSettings.applySolidFill !== false}
                      onChange={(e) => patchDraft({ applySolidFill: e.target.checked })}
                    />
                    <span>Apply solid fill (Hatches &amp; Wide Polylines)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftSettings.lineweightDisplay}
                      onChange={(e) => patchDraft({ lineweightDisplay: e.target.checked })}
                    />
                    <span>Display object lineweights (LWT)</span>
                  </label>
                </div>
              </div>

              <div className="space-y-3">
                <div className="border border-[#2e3543] rounded p-2.5 space-y-2.5 bg-[#151820]">
                  <div className="text-[11px] font-semibold text-[#94a3b8]">Colors &amp; Crosshair Size</div>
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="Model Space BG">
                      <input
                        type="color"
                        value={draftSettings.backgroundColor}
                        onChange={(e) => patchDraft({ backgroundColor: e.target.value })}
                        className="w-full h-7 bg-[#13161c] border border-[#343b48] rounded cursor-pointer"
                      />
                    </Field>
                    <Field label="Crosshair Color">
                      <input
                        type="color"
                        value={draftSettings.crosshairColor}
                        onChange={(e) => patchDraft({ crosshairColor: e.target.value })}
                        className="w-full h-7 bg-[#13161c] border border-[#343b48] rounded cursor-pointer"
                      />
                    </Field>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => patchDraft({ backgroundColor: '#000000', crosshairColor: '#ffffff' })}
                      className="px-2 py-1 rounded bg-[#222833] border border-[#384152] text-[10.5px] hover:text-white"
                    >
                      AutoCAD Black
                    </button>
                    <button
                      type="button"
                      onClick={() => patchDraft({ backgroundColor: '#1b2029', crosshairColor: '#e2e8f0' })}
                      className="px-2 py-1 rounded bg-[#222833] border border-[#384152] text-[10.5px] hover:text-white"
                    >
                      Dark Slate
                    </button>
                    <button
                      type="button"
                      onClick={() => patchDraft({ backgroundColor: '#f8fafc', crosshairColor: '#0f172a' })}
                      className="px-2 py-1 rounded bg-[#222833] border border-[#384152] text-[10.5px] hover:text-white"
                    >
                      Paper White
                    </button>
                  </div>

                  <Field label={`Crosshair size: ${draftSettings.crosshairSize}%`}>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={5}
                        max={100}
                        value={draftSettings.crosshairSize}
                        onChange={(e) => patchDraft({ crosshairSize: Number(e.target.value) })}
                        className="flex-1"
                      />
                      <input
                        type="number"
                        min={5}
                        max={100}
                        value={draftSettings.crosshairSize}
                        onChange={(e) =>
                          patchDraft({ crosshairSize: Math.max(5, Math.min(100, Number(e.target.value) || 5)) })
                        }
                        className="w-14 px-1.5 py-0.5 rounded bg-[#0f1318] border border-[#343b48] text-white font-mono-cad text-right"
                      />
                    </div>
                  </Field>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'Open and Save' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="border border-[#2e3543] rounded p-3 space-y-2.5 bg-[#151820]">
                <div className="text-[11px] font-semibold text-[#94a3b8]">File Save Behavior</div>
                <p className="text-[11px] text-[#94a3b8] leading-relaxed">
                  CAD MASTER links your drawing directly to the file chosen in <strong>Save</strong> or <strong>Save As</strong>. Pressing <strong>Ctrl+S</strong> overwrites that exact file cleanly in-place without prompting or duplicating files.
                </p>
                <div className="px-2.5 py-2 rounded bg-[#11141a] border border-[#2a303c] text-[11px]">
                  <span className="text-[#94a3b8] block">Current Linked Target:</span>
                  <span className="font-mono-cad text-[#38bdf8] break-all">
                    {linkedFileLabel || 'Unlinked drawing (first Ctrl+S opens folder picker)'}
                  </span>
                </div>
              </div>

              <div className="border border-[#2e3543] rounded p-3 space-y-2.5 bg-[#151820]">
                <div className="text-[11px] font-semibold text-[#94a3b8]">Default Export &amp; Recovery</div>
                <div className="space-y-1.5 text-[11px] text-[#cbd5e1]">
                  <div>• <strong>CAD MASTER (.cadmaster)</strong>: Full lossless styles, layouts &amp; viewports.</div>
                  <div>• <strong>AutoCAD DXF (.dxf)</strong>: AC1015 ASCII exchange format.</div>
                  <div>• <strong>Auto-Recovery</strong>: Periodically snapshots active workspace locally.</div>
                </div>
                {onOpenSaveAs && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSaveAs();
                    }}
                    className="mt-2 px-3 py-1.5 rounded bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0f172a] font-semibold"
                  >
                    Save As / Relink File...
                  </button>
                )}
              </div>
            </div>
          )}

          {activeTab === 'Drafting' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="border border-[#2e3543] rounded p-2.5 space-y-2 bg-[#151820]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[#94a3b8]">Object Snap Modes (F3)</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const allOn = Object.fromEntries(osnapList.map((i) => [i.key, true])) as Record<OSnapMode, boolean>;
                        patchDraft({ osnapModes: allOn });
                      }}
                      className="text-[10px] text-[#38bdf8] hover:underline"
                    >
                      Select All
                    </button>
                    <span className="text-[#475569]">|</span>
                    <button
                      type="button"
                      onClick={() => {
                        const allOff = Object.fromEntries(osnapList.map((i) => [i.key, false])) as Record<OSnapMode, boolean>;
                        patchDraft({ osnapModes: allOff });
                      }}
                      className="text-[10px] text-[#94a3b8] hover:text-white"
                    >
                      Clear All
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  {osnapList.map((item) => (
                    <label key={item.key} className="flex items-center gap-1.5 cursor-pointer text-[#cbd5e1]">
                      <input
                        type="checkbox"
                        checked={draftSettings.osnapModes[item.key]}
                        onChange={(e) =>
                          patchDraft({
                            osnapModes: { ...draftSettings.osnapModes, [item.key]: e.target.checked },
                          })
                        }
                      />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="border border-[#2e3543] rounded p-2.5 space-y-2.5 bg-[#151820]">
                <div className="text-[11px] font-semibold text-[#94a3b8]">Drafting Aids &amp; Spacing</div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftSettings.osnap}
                      onChange={(e) => patchDraft({ osnap: e.target.checked })}
                    />
                    <span>OSNAP (F3)</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftSettings.grid}
                      onChange={(e) => patchDraft({ grid: e.target.checked })}
                    />
                    <span>Grid (F7)</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftSettings.ortho}
                      onChange={(e) => patchDraft({ ortho: e.target.checked })}
                    />
                    <span>Ortho (F8)</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftSettings.snap}
                      onChange={(e) => patchDraft({ snap: e.target.checked })}
                    />
                    <span>Grid Snap (F9)</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftSettings.polar}
                      onChange={(e) => patchDraft({ polar: e.target.checked })}
                    />
                    <span>Polar (F10)</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftSettings.otrack}
                      onChange={(e) => patchDraft({ otrack: e.target.checked })}
                    />
                    <span>OTRACK (F11)</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer col-span-2">
                    <input
                      type="checkbox"
                      checked={draftSettings.dynInput}
                      onChange={(e) => patchDraft({ dynInput: e.target.checked })}
                    />
                    <span>Dynamic Input HUD (F12)</span>
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1">
                  <Field label="Grid Step">
                    <input
                      type="number"
                      min={1}
                      value={draftSettings.gridSpacing}
                      onChange={(e) => patchDraft({ gridSpacing: Math.max(1, Number(e.target.value) || 100) })}
                      className="w-full px-1.5 py-1 rounded bg-[#0f1318] border border-[#343b48] text-white font-mono-cad"
                    />
                  </Field>
                  <Field label="Snap Step">
                    <input
                      type="number"
                      min={1}
                      value={draftSettings.snapSpacing}
                      onChange={(e) => patchDraft({ snapSpacing: Math.max(1, Number(e.target.value) || 10) })}
                      className="w-full px-1.5 py-1 rounded bg-[#0f1318] border border-[#343b48] text-white font-mono-cad"
                    />
                  </Field>
                  <Field label="Polar °">
                    <select
                      value={draftSettings.polarAngle}
                      onChange={(e) => patchDraft({ polarAngle: Number(e.target.value) })}
                      className="w-full px-1.5 py-1 rounded bg-[#0f1318] border border-[#343b48] text-white font-mono-cad"
                    >
                      {[15, 30, 45, 90].map((deg) => (
                        <option key={deg} value={deg}>
                          {deg}°
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'Selection' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Pickbox size with live black preview tile */}
              <div className="border border-[#2e3543] rounded p-2.5 space-y-3 bg-[#151820]">
                <div className="text-[11px] font-semibold text-[#94a3b8]">Pickbox size</div>
                <div className="flex items-center gap-3">
                  <div className="w-16 h-16 bg-black border border-[#475569] flex items-center justify-center shrink-0">
                    <div
                      style={{ width: pickboxPx, height: pickboxPx }}
                      className="border border-white"
                    />
                  </div>
                  <div className="flex-1 space-y-1.5">
                    <input
                      type="range"
                      min={4}
                      max={24}
                      value={pickboxPx}
                      onChange={(e) => patchDraft({ pickboxSize: Number(e.target.value) })}
                      className="w-full"
                    />
                    <div className="text-[10.5px] text-[#94a3b8] font-mono-cad">
                      {pickboxPx} px hit aperture
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#29303d] space-y-1.5">
                  <div className="text-[11px] font-semibold text-[#94a3b8]">Selection modes</div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftMultiSelect}
                      onChange={(e) => setDraftMultiSelect(e.target.checked)}
                    />
                    <span>Use Shift to add disabled (Auto Multi-Select ON)</span>
                  </label>
                  <div className="text-[10.5px] text-[#7e8b9f]">
                    Left-to-Right box selects fully enclosed objects (Window); Right-to-Left selects intersecting objects (Crossing).
                  </div>
                </div>
              </div>

              {/* Grip size with live blue square preview tile */}
              <div className="border border-[#2e3543] rounded p-2.5 space-y-3 bg-[#151820]">
                <div className="text-[11px] font-semibold text-[#94a3b8]">Grip size</div>
                <div className="flex items-center gap-3">
                  <div className="w-16 h-16 bg-black border border-[#475569] flex items-center justify-center shrink-0">
                    <div
                      style={{ width: gripPx, height: gripPx }}
                      className="bg-[#2563eb] border border-white/80"
                    />
                  </div>
                  <div className="flex-1 space-y-1.5">
                    <input
                      type="range"
                      min={4}
                      max={18}
                      value={gripPx}
                      onChange={(e) => patchDraft({ gripSize: Number(e.target.value) })}
                      className="w-full"
                    />
                    <div className="text-[10.5px] text-[#94a3b8] font-mono-cad">
                      {gripPx} px grip handle
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#29303d] space-y-2">
                  <div className="text-[11px] font-semibold text-[#94a3b8]">Grips &amp; Highlight</div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftSettings.showGrips !== false}
                      onChange={(e) => patchDraft({ showGrips: e.target.checked })}
                    />
                    <span>Show grips on selected objects</span>
                  </label>
                  <Field label="Selection Highlight Color">
                    <input
                      type="color"
                      value={draftSettings.selectionColor}
                      onChange={(e) => patchDraft({ selectionColor: e.target.value })}
                      className="w-full h-7 bg-[#13161c] border border-[#343b48] rounded cursor-pointer"
                    />
                  </Field>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* AutoCAD Bottom Dialog Action Bar (OK / Cancel / Apply / Help) */}
        <div className="flex items-center justify-between pt-1">
          <div>
            {onOpenGuide && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenGuide();
                }}
                className="px-3 py-1.5 rounded bg-[#232833] border border-[#384050] text-[#cbd5e1] hover:text-white"
              >
                Help
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                applyChanges();
                onClose();
              }}
              className="px-4 py-1.5 rounded bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0f172a] font-semibold"
            >
              OK
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded bg-[#232833] border border-[#384050] text-[#cbd5e1] hover:text-white"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={applyChanges}
              className="px-3.5 py-1.5 rounded bg-[#232833] border border-[#384050] text-[#cbd5e1] hover:text-white"
            >
              Apply
            </button>
          </div>
        </div>
      </div>
    </ModalShell>
  );
};

export const TemplatesModal: React.FC<{
  recentFiles: RecentFileEntry[];
  onLoadTemplate: (key: 'dwg' | 'building' | 'blank' | 'flange' | 'railway') => void;
  onLoadRecent: (filename: string) => void;
  onDeleteRecent?: (filename: string) => void;
  onClose: () => void;
}> = ({ recentFiles, onLoadTemplate, onLoadRecent, onDeleteRecent, onClose }) => {
  const templates = [
    {
      key: 'dwg' as const,
      title: 'Blank .DWG Drawing (Model Space)',
      desc: 'Start immediately in Model Space with a clean .DWG workspace ready for drafting and DWG FastView.',
    },
    {
      key: 'building' as const,
      title: 'Architectural Ground Floor Plan (mm)',
      desc: 'Structural grid, 250mm RC walls, doors, windows, columns, hatches, and associative dims.',
    },
    {
      key: 'blank' as const,
      title: 'Blank Metric A3 Template (mm)',
      desc: 'Clean architectural/engineering layers, ISO-25 dimstyle, and A3 Layout sheets.',
    },
    {
      key: 'flange' as const,
      title: 'Mechanical Flange & Bolt Circle (mm)',
      desc: 'Precision concentric bores, 6-bolt PCD array, centerlines, and diameter callouts.',
    },
    {
      key: 'railway' as const,
      title: 'Railway 1676mm Broad Gauge Turnout (m)',
      desc: 'Double-rail MLine track geometry, centerline alignment, and 1-in-12 turnout curve.',
    },
  ];

  return (
    <ModalShell title="New Drawing Templates & Local Storage Files" onClose={onClose} width="max-w-xl">
      <div className="space-y-4 text-xs">
        <div>
          <div className="text-[11px] font-semibold text-[#94a3b8] mb-2">ENGINEERING TEMPLATES</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {templates.map((t) => (
              <button
                key={t.key}
                onClick={() => {
                  onLoadTemplate(t.key);
                  onClose();
                }}
                className="text-left p-2.5 rounded bg-[#181c23] hover:bg-[#232934] border border-[#313846] hover:border-[#38bdf8] transition-colors space-y-1"
              >
                <div className="font-semibold text-[#e2e8f0]">{t.title}</div>
                <div className="text-[11px] text-[#94a3b8] leading-snug">{t.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {recentFiles.length > 0 && (
          <div>
            <div className="text-[11px] font-semibold text-[#94a3b8] mb-2">SAVED IN LOCAL STORAGE</div>
            <div className="space-y-1 max-h-40 overflow-y-auto cad-scroll">
              {recentFiles.map((rf) => (
                <div
                  key={rf.filename}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-[#181c23] hover:bg-[#232934] border border-[#2f3643]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onLoadRecent(rf.filename);
                      onClose();
                    }}
                    className="flex-1 text-left min-w-0"
                  >
                    <div className="font-medium text-white truncate">{rf.filename}</div>
                    <div className="text-[10px] text-[#94a3b8]">
                      {rf.entityCount} entities · {new Date(rf.modifiedAt).toLocaleString()}
                    </div>
                  </button>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onLoadRecent(rf.filename);
                        onClose();
                      }}
                      className="text-[#38bdf8] text-[11px] px-1.5 py-0.5 rounded hover:bg-[#38bdf8]/15"
                    >
                      Open
                    </button>
                    {onDeleteRecent && (
                      <button
                        type="button"
                        onClick={() => onDeleteRecent(rf.filename)}
                        title={`Delete "${rf.filename}" from local storage`}
                        className="p-1 rounded text-[#94a3b8] hover:text-[#f87171] hover:bg-[#2c3340]"
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </ModalShell>
  );
};

export const DwgCompatibilityModal: React.FC<{
  onExportDxf: () => void;
  onExportSvg: () => void;
  onExportPng: () => void;
  onExportNative: () => void;
  onImportFile: () => void;
  onConvertDwgToDxf: () => void;
  onClose: () => void;
}> = ({
  onExportDxf,
  onExportSvg,
  onExportPng,
  onExportNative,
  onImportFile,
  onConvertDwgToDxf,
  onClose,
}) => (
  <ModalShell title="CAD File Formats & .DWG Converter" onClose={onClose} width="max-w-xl">
    <div className="space-y-3 text-xs text-[#cbd5e1] leading-relaxed">
      <div className="flex items-start gap-2.5 p-2.5 rounded bg-[#38bdf8]/10 border border-[#38bdf8]/40 text-[#bae6fd]">
        <FileCode size={18} className="shrink-0 mt-0.5 text-[#38bdf8]" />
        <div>
          <div className="font-semibold mb-0.5 text-white">AutoCAD .DWG Binary Import & .DXF Converter Ready</div>
          CAD MASTER runs an embedded LibreDWG WebAssembly engine directly in your workspace to parse binary <code>.dwg</code> files (R13–R2022+) with layers, blocks, hatches, dimensions, splines, and polylines, or convert <code>.dwg</code> files directly to <code>.dxf</code>.
        </div>
      </div>

      <div className="p-2.5 rounded bg-[#161a21] border border-[#2f3643] space-y-1.5">
        <div className="font-semibold text-white">Supported Drawing File Formats</div>
        <ul className="list-disc pl-4 space-y-1 text-[#94a3b8]">
          <li>
            <strong className="text-[#e2e8f0]">.DWG (AutoCAD Binary R13–R2022+)</strong> — Direct import onto the CAD canvas + 1-click <code>.DWG → .DXF</code> converter. (For exporting back to AutoCAD, use <code>.DXF</code>.)
          </li>
          <li>
            <strong className="text-[#e2e8f0]">.DXF (ASCII AC1015 &amp; Binary DXF)</strong> — Full bi-directional import/export preserving layers, blocks, units, bulges, splines, hatches, text, and dimensions.
          </li>
          <li>
            <strong className="text-[#e2e8f0]">.CADMASTER</strong> — Native lossless CAD MASTER project format with all styles, layouts, and associative dims.
          </li>
          <li>
            <strong className="text-[#e2e8f0]">.SVG / .PNG / Vector .PDF</strong> — Scalable layered SVG import &amp; export, high-resolution PNG blueprint image export, and Vector PDF 1.4 plotting.
          </li>
        </ul>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
        <button
          onClick={() => {
            onImportFile();
            onClose();
          }}
          className="py-2 px-3 bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0f172a] font-semibold rounded transition-colors"
        >
          Open / Import (.DWG, .DXF, .SVG, .CADMASTER)
        </button>
        <button
          onClick={() => {
            onConvertDwgToDxf();
            onClose();
          }}
          className="py-2 px-3 bg-[#2c3442] hover:bg-[#3b4556] text-[#38bdf8] border border-[#38bdf8]/40 rounded font-medium transition-colors"
        >
          Convert .DWG File → .DXF...
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <button
          onClick={() => {
            onExportDxf();
            onClose();
          }}
          className="py-1.5 px-2 bg-[#1c212b] hover:bg-[#2a3140] border border-[#363f50] rounded text-[#e2e8f0]"
        >
          Export .DXF
        </button>
        <button
          onClick={() => {
            onExportSvg();
            onClose();
          }}
          className="py-1.5 px-2 bg-[#1c212b] hover:bg-[#2a3140] border border-[#363f50] rounded text-[#e2e8f0]"
        >
          Export .SVG
        </button>
        <button
          onClick={() => {
            onExportPng();
            onClose();
          }}
          className="py-1.5 px-2 bg-[#1c212b] hover:bg-[#2a3140] border border-[#363f50] rounded text-[#e2e8f0]"
        >
          Export .PNG
        </button>
        <button
          onClick={() => {
            onExportNative();
            onClose();
          }}
          className="py-1.5 px-2 bg-[#1c212b] hover:bg-[#2a3140] border border-[#363f50] rounded text-[#e2e8f0]"
        >
          Save .CADMASTER
        </button>
      </div>
    </div>
  </ModalShell>
);

export type SaveAsFormat = 'local' | 'dxf' | 'cadmaster' | 'svg' | 'pdf' | 'png';

export const SaveAsModal: React.FC<{
  filename: string;
  linkedFileLabel?: string | null;
  onSaveFormat: (format: SaveAsFormat, baseName: string, options: { background: 'dark' | 'light' }) => void;
  onConvertDwgToDxf: () => void;
  onClose: () => void;
}> = ({ filename, linkedFileLabel, onSaveFormat, onConvertDwgToDxf, onClose }) => {
  const initialBase = filename.replace(/\.[^.]+$/, '') || 'Drawing';
  const defaultFmt: SaveAsFormat = filename.toLowerCase().endsWith('.cadmaster') ? 'cadmaster' : 'dxf';
  const [baseName, setBaseName] = useState(initialBase);
  const [format, setFormat] = useState<SaveAsFormat>(defaultFmt);
  const [background, setBackground] = useState<'dark' | 'light'>('dark');

  const formatOptions: Array<{
    id: SaveAsFormat;
    ext: string;
    title: string;
    desc: string;
    badge?: string;
  }> = [
    {
      id: 'dxf',
      ext: '.DXF',
      title: 'AutoCAD Drawing Exchange (.dxf)',
      desc: 'Choose any folder on your device. Preserves layers, blocks, hatches, text & dimensions; future Ctrl+S updates this same file.',
      badge: 'AutoCAD Standard',
    },
    {
      id: 'cadmaster',
      ext: '.CADMASTER',
      title: 'CAD MASTER Native Project (.cadmaster)',
      desc: 'Choose any folder on your device. Lossless project archive with full dimension styles & layouts; future Ctrl+S updates this same file.',
      badge: 'Lossless Native',
    },
    {
      id: 'svg',
      ext: '.SVG',
      title: 'Scalable Vector Graphics (.svg)',
      desc: 'Layered vector CAD output for Illustrator, Inkscape, web publishing, and laser cutters.',
    },
    {
      id: 'pdf',
      ext: '.PDF',
      title: 'Vector Plot PDF (.pdf)',
      desc: 'Open Page Setup & Plot dialog to export scaled A0–A4 architectural/engineering PDF sheets.',
    },
    {
      id: 'png',
      ext: '.PNG',
      title: 'High-Res Blueprint Image (.png)',
      desc: 'Crisp 2400×1600 raster drawing snapshot for reports, email sharing, and previews.',
    },
    {
      id: 'local',
      ext: 'CACHE',
      title: 'Browser Workspace Cache Only',
      desc: 'Quickly saves inside browser storage only (does not write a file to your folders).',
    },
  ];

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanBase = baseName.trim().replace(/[\\/:*?"<>|]+/g, '_') || 'Drawing';
    onSaveFormat(format, cleanBase, { background });
    onClose();
  };

  return (
    <ModalShell title="Save Drawing As" onClose={onClose} width="max-w-xl">
      <form onSubmit={handleConfirm} className="space-y-3.5 text-xs">
        {filename.toLowerCase().endsWith('.dwg') && (
          <div className="px-2.5 py-2 rounded bg-[#f59e0b]/12 border border-[#f59e0b]/40 text-[#fde68a] text-[11px]">
            Opened from binary <strong>.DWG</strong>: saving as <strong>.DXF</strong> exports full AutoCAD-compatible geometry and links future <strong>Ctrl+S</strong> saves directly to that file.
          </div>
        )}
        {linkedFileLabel && (
          <div className="px-2.5 py-1.5 rounded bg-[#0f2936] border border-[#0284c7]/50 text-[#7dd3fc] text-[11px] flex items-center justify-between gap-2">
            <span className="truncate">
              Current file: <strong className="text-white">{linkedFileLabel}</strong>
            </span>
            <span className="text-[10px] text-[#38bdf8] shrink-0">Ctrl+S updates in-place</span>
          </div>
        )}

        <Field label="File Name">
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              autoFocus
              value={baseName}
              onChange={(e) => setBaseName(e.target.value)}
              className="flex-1 bg-[#13161c] border border-[#343b48] rounded px-2.5 py-1.5 text-white focus:outline-none focus:border-[#38bdf8]"
            />
            <span className="px-2.5 py-1.5 rounded bg-[#181c23] border border-[#343b48] font-mono-cad text-[#38bdf8] font-semibold">
              {format === 'local' ? (filename.toLowerCase().endsWith('.dwg') ? '.dwg' : '.cadmaster') : `.${format}`}
            </span>
          </div>
        </Field>

        <div className="space-y-1.5">
          <div className="text-[11px] text-[#94a3b8]">Save as type</div>
          <div className="space-y-1.5 max-h-64 overflow-y-auto cad-scroll pr-0.5">
            {formatOptions.map((opt) => {
              const selected = format === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFormat(opt.id)}
                  className={`w-full text-left p-2.5 rounded border transition-colors flex items-start justify-between gap-3 ${
                    selected
                      ? 'bg-[#38bdf8]/15 border-[#38bdf8] text-white'
                      : 'bg-[#181c23] border-[#313846] text-[#cbd5e1] hover:bg-[#222833]'
                  }`}
                >
                  <div className="space-y-0.5">
                    <div className="font-semibold flex items-center gap-2">
                      <span>{opt.title}</span>
                      {opt.badge && (
                        <span className="px-1.5 py-0.5 rounded bg-[#38bdf8]/20 text-[#38bdf8] text-[10px] font-medium">
                          {opt.badge}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#94a3b8] leading-snug">{opt.desc}</div>
                  </div>
                  <span className="font-mono-cad text-[11px] font-semibold text-[#38bdf8] shrink-0">
                    {opt.ext}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {(format === 'svg' || format === 'png') && (
          <div className="flex items-center justify-between p-2 rounded bg-[#181c23] border border-[#2f3643]">
            <span className="text-[#94a3b8]">Export Background Theme</span>
            <div className="flex items-center gap-1">
              {(['dark', 'light'] as const).map((bg) => (
                <button
                  key={bg}
                  type="button"
                  onClick={() => setBackground(bg)}
                  className={`px-2.5 py-1 rounded border capitalize ${
                    background === bg
                      ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8]'
                      : 'bg-[#13161c] border-[#343b48] text-[#94a3b8]'
                  }`}
                >
                  {bg}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="p-2 rounded bg-[#161a21] border border-[#2f3643] flex items-center justify-between gap-2 text-[11px] text-[#94a3b8]">
          <span>
            Need AutoCAD compatibility? Save as <strong className="text-[#e2e8f0]">.DXF</strong> (opens directly in AutoCAD) or convert an existing binary <strong className="text-[#e2e8f0]">.DWG</strong> file.
          </span>
          <button
            type="button"
            onClick={() => {
              onClose();
              onConvertDwgToDxf();
            }}
            className="px-2 py-1 rounded bg-[#2c3442] hover:bg-[#3b4556] text-[#38bdf8] whitespace-nowrap shrink-0"
          >
            .DWG → .DXF
          </button>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded bg-[#2c3340] hover:bg-[#374050] text-[#cbd5e1]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-1.5 rounded bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0f172a] font-semibold flex items-center gap-1.5"
          >
            <Download size={14} />
            {format === 'pdf'
              ? 'Continue to Plot Setup'
              : format === 'local'
                ? 'Save to Browser Cache'
                : `Choose Location & Save .${format.toUpperCase()}`}
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

export const ToolGuideModal: React.FC<{
  onRunCommand: (cmd: CadCommandId) => void;
  onClose: () => void;
}> = ({ onRunCommand, onClose }) => {
  const [cat, setCat] = useState<'all' | CommandDefinition['category']>('all');
  const [query, setQuery] = useState('');

  const categories: Array<{ id: 'all' | CommandDefinition['category']; label: string }> = [
    { id: 'all', label: `All (${COMMAND_REGISTRY.length})` },
    { id: 'draw', label: 'Draw Toolbar' },
    { id: 'modify', label: 'Modify Toolbar' },
    { id: 'dimension', label: 'Dimension Toolbar' },
    { id: 'view', label: 'View & Measure' },
    { id: 'file', label: 'File & Export' },
    { id: 'manage', label: 'Manage' },
  ];

  const filtered = COMMAND_REGISTRY.filter((cmd) => {
    if (cat !== 'all' && cmd.category !== cat) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      cmd.id.toLowerCase().includes(q) ||
      cmd.label.toLowerCase().includes(q) ||
      cmd.description.toLowerCase().includes(q) ||
      cmd.aliases.some((a) => a.toLowerCase().includes(q)) ||
      cmd.steps.some((s) => s.toLowerCase().includes(q))
    );
  });

  return (
    <ModalShell title="Toolbar & Command Usage Guide" onClose={onClose} width="max-w-3xl">
      <div className="space-y-3 text-xs">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search size={13} className="absolute left-2.5 top-2 text-[#64748b]" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search any tool, shortcut (L, M, DLI, DI, SS...), or step..."
              className="w-full bg-[#13161c] border border-[#343b48] rounded pl-8 pr-3 py-1.5 text-white placeholder-[#64748b] focus:outline-none focus:border-[#38bdf8]"
            />
          </div>
          <div className="flex flex-wrap gap-1">
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCat(c.id)}
                className={`px-2 py-1 rounded border text-[11px] transition-colors ${
                  cat === c.id
                    ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8] font-medium'
                    : 'bg-[#181c23] border-[#313846] text-[#94a3b8] hover:text-white'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <div className="max-h-[58vh] overflow-y-auto cad-scroll grid grid-cols-1 md:grid-cols-2 gap-2 pr-1">
          {filtered.map((cmd) => (
            <div
              key={cmd.id}
              className="bg-[#181c23] border border-[#2f3643] rounded p-2.5 flex flex-col justify-between gap-2"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 rounded bg-[#222834] border border-[#363e4d] flex items-center justify-center shrink-0">
                      <CadToolIcon command={cmd.id} size={16} />
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate">{cmd.label}</div>
                      <div className="text-[10px] font-mono-cad text-[#38bdf8] truncate">
                        {cmd.id} · Shortcuts: {cmd.aliases.join(', ')}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onRunCommand(cmd.id);
                    }}
                    title={`Activate ${cmd.label}`}
                    className="px-2 py-1 rounded bg-[#2a3240] hover:bg-[#38bdf8] text-[#38bdf8] hover:text-[#0f172a] text-[10px] font-semibold flex items-center gap-1 shrink-0 transition-colors"
                  >
                    <Play size={10} />
                    Use
                  </button>
                </div>
                <p className="text-[11px] text-[#cbd5e1] leading-snug">{cmd.description}</p>
                <ol className="list-decimal pl-4 space-y-0.5 text-[11px] text-[#94a3b8] leading-snug">
                  {cmd.steps.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ol>
                {cmd.tip && (
                  <div className="text-[10px] text-[#fde68a] bg-[#f59e0b]/10 border border-[#f59e0b]/25 rounded px-2 py-1">
                    Tip: {cmd.tip}
                  </div>
                )}
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="col-span-full py-8 text-center text-[#64748b]">
              No commands match "{query}".
            </div>
          )}
        </div>
      </div>
    </ModalShell>
  );
};

export const ToolbarCustomizeModal: React.FC<{
  config: WorkspaceToolbarConfig;
  initialTab?: ToolbarId;
  onChange: (next: WorkspaceToolbarConfig) => void;
  onClose: () => void;
}> = ({ config, initialTab = 'draw', onChange, onClose }) => {
  const [activeTab, setActiveTab] = useState<ToolbarId>(initialTab);
  const current = config[activeTab];
  const master = TOOLBAR_MASTER_TOOLS[activeTab];
  const orderedTools = getOrderedToolbarTools(current, master);
  const hiddenSet = new Set(current.hiddenToolIds);

  const patchToolbar = (patch: Partial<SingleToolbarConfig>) => {
    onChange({
      ...config,
      [activeTab]: { ...current, ...patch },
    });
  };

  const toggleTool = (cmdId: CadCommandId) => {
    const nextHidden = hiddenSet.has(cmdId)
      ? current.hiddenToolIds.filter((id) => id !== cmdId)
      : [...current.hiddenToolIds, cmdId];
    patchToolbar({ hiddenToolIds: nextHidden });
  };

  const moveTool = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= orderedTools.length) return;
    const ids = orderedTools.map((t) => t.id);
    const [item] = ids.splice(index, 1);
    ids.splice(target, 0, item);
    patchToolbar({ toolOrder: ids });
  };

  const applyEssential = () => {
    const ess = new Set(ESSENTIAL_TOOLBAR_TOOL_IDS[activeTab]);
    patchToolbar({
      hiddenToolIds: master.filter((t) => !ess.has(t.id)).map((t) => t.id),
    });
  };

  const tabs: Array<{ id: ToolbarId; label: string }> = [
    { id: 'draw', label: 'Draw Toolbar' },
    { id: 'modify', label: 'Modify Toolbar' },
    { id: 'dimension', label: 'Dimension Toolbar' },
  ];

  return (
    <ModalShell title="Customize Toolbars (Draw / Modify / Dimension)" onClose={onClose} width="max-w-2xl">
      <div className="space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#323947] pb-2">
          <div className="flex items-center gap-1">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-3 py-1.5 rounded font-semibold transition-colors border ${
                  activeTab === t.id
                    ? 'bg-[#38bdf8]/20 text-[#38bdf8] border-[#38bdf8]/60'
                    : 'bg-[#171a22] text-[#cbd5e1] border-[#303746] hover:bg-[#232834]'
                }`}
              >
                {t.label} ({TOOLBAR_MASTER_TOOLS[t.id].length - config[t.id].hiddenToolIds.length}/{TOOLBAR_MASTER_TOOLS[t.id].length})
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => onChange(getDefaultToolbarConfig())}
            className="px-2.5 py-1 rounded bg-[#252c38] hover:bg-[#323b4b] border border-[#3c4658] text-[#cbd5e1] flex items-center gap-1 text-[11px]"
          >
            <RotateCcw size={11} />
            Reset All Toolbars
          </button>
        </div>

        {/* Appearance & Docking Settings */}
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 bg-[#161a22] border border-[#2f3644] rounded p-2.5">
          <label className="flex flex-col justify-center gap-1">
            <span className="text-[10px] text-[#94a3b8] uppercase font-semibold">Visibility</span>
            <span className="flex items-center gap-1.5 cursor-pointer text-[#e2e8f0]">
              <input
                type="checkbox"
                checked={current.visible}
                onChange={(e) => patchToolbar({ visible: e.target.checked })}
                className="accent-[#38bdf8]"
              />
              Show Toolbar
            </span>
          </label>

          <label className="space-y-1">
            <span className="text-[10px] text-[#94a3b8] uppercase font-semibold block">Dock Position</span>
            <select
              value={current.dock}
              onChange={(e) => patchToolbar({ dock: e.target.value as ToolbarDockSide })}
              className="w-full bg-[#12151b] border border-[#343b48] rounded px-1.5 py-1 text-white"
            >
              <option value="floating">Floating Strip</option>
              <option value="left">Left Side</option>
              <option value="right">Right Side</option>
              <option value="top">Top Strip</option>
              <option value="bottom">Bottom Strip</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[10px] text-[#94a3b8] uppercase font-semibold block">Float Layout</span>
            <select
              value={current.floatOrientation || 'horizontal'}
              disabled={current.dock !== 'floating'}
              onChange={(e) =>
                patchToolbar({
                  floatOrientation: e.target.value === 'vertical' ? 'vertical' : 'horizontal',
                })
              }
              className="w-full bg-[#12151b] border border-[#343b48] rounded px-1.5 py-1 text-white disabled:opacity-45"
            >
              <option value="horizontal">Horizontal</option>
              <option value="vertical">Vertical</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[10px] text-[#94a3b8] uppercase font-semibold block">Columns</span>
            <select
              value={current.columns}
              disabled={
                current.dock === 'top' ||
                current.dock === 'bottom' ||
                (current.dock === 'floating' && current.floatOrientation !== 'vertical') ||
                current.showLabels
              }
              onChange={(e) => patchToolbar({ columns: Number(e.target.value) === 2 ? 2 : 1 })}
              className="w-full bg-[#12151b] border border-[#343b48] rounded px-1.5 py-1 text-white disabled:opacity-45"
            >
              <option value={1}>1 Column</option>
              <option value={2}>2 Columns</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[10px] text-[#94a3b8] uppercase font-semibold block">Icon Size</span>
            <select
              value={current.iconSize}
              onChange={(e) => patchToolbar({ iconSize: e.target.value as ToolbarIconSize })}
              className="w-full bg-[#12151b] border border-[#343b48] rounded px-1.5 py-1 text-white"
            >
              <option value="compact">Compact</option>
              <option value="standard">Standard</option>
              <option value="large">Large</option>
            </select>
          </label>

          <label className="flex flex-col justify-center gap-1">
            <span className="text-[10px] text-[#94a3b8] uppercase font-semibold">Labels</span>
            <span className="flex items-center gap-1.5 cursor-pointer text-[#e2e8f0]">
              <input
                type="checkbox"
                checked={current.showLabels}
                onChange={(e) => patchToolbar({ showLabels: e.target.checked })}
                className="accent-[#38bdf8]"
              />
              Show Names
            </span>
          </label>
        </div>

        {/* Presets & Quick Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] text-[#94a3b8] flex items-center gap-1.5">
            <SlidersHorizontal size={12} className="text-[#38bdf8]" />
            <span>Toggle tools on/off or reorder buttons with the arrows:</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => patchToolbar({ hiddenToolIds: [] })}
              className="px-2 py-1 rounded bg-[#1b222c] hover:bg-[#2a3444] border border-[#364152] text-[#e2e8f0] text-[11px]"
            >
              Show All
            </button>
            <button
              type="button"
              onClick={applyEssential}
              className="px-2 py-1 rounded bg-[#1b222c] hover:bg-[#2a3444] border border-[#364152] text-[#e2e8f0] text-[11px]"
            >
              Essential Only
            </button>
            <button
              type="button"
              onClick={() => onChange({ ...config, [activeTab]: getDefaultSingleToolbarConfig(activeTab) })}
              className="px-2 py-1 rounded bg-[#1b222c] hover:bg-[#2a3444] border border-[#364152] text-[#fde68a] text-[11px]"
            >
              Reset {current.title}
            </button>
          </div>
        </div>

        {/* Tool Checklist + Reorder List */}
        <div className="max-h-72 overflow-y-auto cad-scroll border border-[#2f3643] rounded bg-[#15181f] divide-y divide-[#252b36]">
          {orderedTools.map((tool, idx) => {
            const visible = !hiddenSet.has(tool.id);
            return (
              <div
                key={tool.id}
                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 ${
                  visible ? 'bg-transparent' : 'opacity-50 bg-[#12151a]'
                }`}
              >
                <label className="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={visible}
                    onChange={() => toggleTool(tool.id)}
                    className="accent-[#38bdf8]"
                  />
                  <span className="w-6 h-6 rounded bg-[#1e242e] border border-[#323a48] flex items-center justify-center shrink-0">
                    <CadToolIcon command={tool.id} size={15} />
                  </span>
                  <span className="font-medium text-white truncate">{tool.label}</span>
                  <span className="font-mono-cad text-[10px] px-1.5 py-0.5 rounded bg-[#232934] text-[#38bdf8] shrink-0">
                    {tool.alias}
                  </span>
                </label>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveTool(idx, -1)}
                    title="Move Up"
                    className="p-1 rounded bg-[#1e242e] hover:bg-[#313948] disabled:opacity-30 text-[#cbd5e1]"
                  >
                    <ArrowUp size={12} />
                  </button>
                  <button
                    type="button"
                    disabled={idx === orderedTools.length - 1}
                    onClick={() => moveTool(idx, 1)}
                    title="Move Down"
                    className="p-1 rounded bg-[#1e242e] hover:bg-[#313948] disabled:opacity-30 text-[#cbd5e1]"
                  >
                    <ArrowDown size={12} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0f172a] font-semibold"
          >
            Done
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export const QSelectModal: React.FC<{
  entities: CadEntity[];
  layers: Layer[];
  currentSelectedCount: number;
  onApply: (matchedIds: string[], mode: 'replace' | 'add' | 'remove') => void;
  onClose: () => void;
}> = ({ entities, layers, currentSelectedCount, onApply, onClose }) => {
  const [entityType, setEntityType] = useState<'ALL' | CadEntity['type']>('ALL');
  const [layerId, setLayerId] = useState<'ALL' | string>('ALL');
  const [color, setColor] = useState<'ALL' | string>('ALL');
  const [mode, setMode] = useState<'replace' | 'add' | 'remove'>('replace');

  const typeCounts = useMemo(() => {
    const map = new Map<CadEntity['type'], number>();
    for (const ent of entities) {
      if (ent.type === 'point' && ent.isDefpoint) continue;
      map.set(ent.type, (map.get(ent.type) || 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [entities]);

  const distinctColors = useMemo(() => {
    const set = new Set<string>();
    for (const ent of entities) {
      if (ent.type === 'point' && ent.isDefpoint) continue;
      set.add(ent.color.toUpperCase());
    }
    return Array.from(set).sort();
  }, [entities]);

  const matched = useMemo(
    () => filterEntitiesForQuickSelect(entities, { entityType, layerId, color }),
    [color, entities, entityType, layerId]
  );

  return (
    <ModalShell title="Quick Select (QSELECT)" onClose={onClose} width="max-w-md">
      <div className="space-y-3 text-xs text-[#cbd5e1]">
        <Field label="Object Type">
          <select
            value={entityType}
            onChange={(e) => setEntityType(e.target.value as 'ALL' | CadEntity['type'])}
            className="w-full bg-[#13161c] border border-[#343b48] rounded px-2.5 py-1.5 text-white"
          >
            <option value="ALL">Multiple / All Types ({entities.filter((e) => !(e.type === 'point' && e.isDefpoint)).length})</option>
            {typeCounts.map(([t, cnt]) => (
              <option key={t} value={t}>
                {t.toUpperCase()} ({cnt})
              </option>
            ))}
          </select>
        </Field>

        <Field label="Layer">
          <select
            value={layerId}
            onChange={(e) => setLayerId(e.target.value)}
            className="w-full bg-[#13161c] border border-[#343b48] rounded px-2.5 py-1.5 text-white"
          >
            <option value="ALL">All Layers</option>
            {layers.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Color">
          <select
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="w-full bg-[#13161c] border border-[#343b48] rounded px-2.5 py-1.5 text-white"
          >
            <option value="ALL">All Colors</option>
            {distinctColors.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>

        <Field label="How to Apply">
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'replace', label: 'New Set' },
                { id: 'add', label: 'Add to Sel' },
                { id: 'remove', label: 'Exclude' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={opt.id !== 'replace' && currentSelectedCount === 0}
                onClick={() => setMode(opt.id)}
                className={`py-1.5 px-2 rounded border text-[11px] font-medium transition-colors disabled:opacity-35 ${
                  mode === opt.id
                    ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8]'
                    : 'bg-[#171b23] border-[#343b48] text-[#cbd5e1] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </Field>

        <div className="flex items-center justify-between px-2.5 py-2 rounded bg-[#161b23] border border-[#2d3544] text-[11px]">
          <span className="text-[#94a3b8]">Matching Objects in Active Space</span>
          <span className="font-mono-cad font-semibold text-[#38bdf8]">{matched.length}</span>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded bg-[#232833] border border-[#384050] text-[#cbd5e1] hover:text-white"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={matched.length === 0 && mode !== 'replace'}
            onClick={() => {
              onApply(
                matched.map((m) => m.id),
                mode
              );
              onClose();
            }}
            className="px-4 py-1.5 rounded bg-[#38bdf8] hover:bg-[#7dd3fc] disabled:opacity-40 text-[#0f172a] font-semibold"
          >
            OK ({matched.length})
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export const AboutModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <ModalShell title="About CAD MASTER" onClose={onClose} width="max-w-md">
    <div className="space-y-3 text-xs text-[#cbd5e1]">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded bg-[#141820] border border-[#38bdf8]/40 flex items-center justify-center">
          <Layers size={20} className="text-[#38bdf8]" />
        </div>
        <div>
          <div className="text-sm font-bold text-white">CAD MASTER</div>
          <div className="text-[11px] text-[#94a3b8]">
            Professional Cross-Platform 2D CAD Design & Drafting Software
          </div>
        </div>
      </div>
      <p className="text-[#94a3b8] leading-relaxed">
        Engineered with a shared precision 2D computational geometry core supporting Windows Desktop (Electron), Android Phone & Tablet (Capacitor), and Web. Features full OSNAP precision snapping, associative dimensions, layer management, block definitions, ASCII DXF interoperability, and Vector PDF plotting.
      </p>
    </div>
  </ModalShell>
);

const ModalShell: React.FC<{
  title: string;
  onClose: () => void;
  width?: string;
  children: React.ReactNode;
}> = ({ title, onClose, width = 'max-w-lg', children }) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-3"
    onClick={onClose}
  >
    <div
      className={`w-full ${width} bg-[#22262f] border border-[#3d4554] rounded-md shadow-2xl overflow-hidden`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between px-3.5 py-2 bg-[#181b22] border-b border-[#333a47]">
        <span className="text-xs font-semibold text-[#e2e8f0]">{title}</span>
        <button
          onClick={onClose}
          className="p-1 rounded text-[#94a3b8] hover:text-white hover:bg-[#2c3340]"
        >
          <X size={14} />
        </button>
      </div>
      <div className="p-4">{children}</div>
    </div>
  </div>
);

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <label className="block space-y-1">
    <span className="text-[11px] text-[#94a3b8] block">{label}</span>
    {children}
  </label>
);
