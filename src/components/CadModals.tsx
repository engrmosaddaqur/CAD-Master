import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { X, Download, Printer, Check, FileCode, Layers, Search, Play, Compass, ArrowRightLeft, Trash2, ArrowUp, ArrowDown, RotateCcw, SlidersHorizontal, Share2, Clock, HardDrive, FolderOpen, FileText, Monitor, Save, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Eye, Plus, RefreshCw } from 'lucide-react';
import {
  generateVectorPdf,
  PAPER_DIMENSIONS_MM,
  PAPER_SIZE_OPTIONS,
  PLOTTER_CONFIGS,
  PLOT_SCALE_PRESETS,
  PLOT_STYLE_TABLE_OPTIONS,
} from '../engine/pdfPrint';
import {
  renderPlotSheetToCanvas,
  renderPlotSheetToPngBlob,
  triggerIframeSystemPrint,
} from '../engine/plotEngine';
import { exportToSvg } from '../engine/svgExchange';
import { saveLocalFileWithPicker, shareLocalFile } from '../engine/localFile';
import { renderCadViewport } from '../engine/renderer';
import { createId, formatDimensionText, getDocumentBBox, resolveEffectiveDimStyle } from '../engine/math';
import { buildArrowheadPrimitives } from '../engine/arrowheads';
import { ArrowStylePicker } from './ArrowStylePicker';
import {
  DEFAULT_SELECT_SIMILAR_SETTINGS,
  evaluateSelectionFilter,
  filterEntitiesForQuickSelectAdvanced,
  loadNamedSelectionFilters,
  normalizeSelectSimilarSettings,
  saveNamedSelectionFilters,
  type NamedSelectionFilter,
  type PickAddMode,
  type PickDragMode,
  type QuickSelectOperator,
  type SelectionFilterCombinator,
  type SelectionFilterField,
  type SelectionFilterOperator,
  type SelectionFilterRule,
  type SelectionPreviewMode,
} from '../engine/selectionSystem';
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
  ALL_TOOLBAR_IDS,
  ESSENTIAL_TOOLBAR_TOOL_IDS,
  TOOLBAR_DISPLAY_LABELS,
  TOOLBAR_MASTER_TOOLS,
  getDefaultSingleToolbarConfig,
  getDefaultToolbarConfig,
  getOrderedToolbarTools,
  type PanelDockSide,
  type SingleToolbarConfig,
  type ToolbarDockSide,
  type ToolbarIconSize,
  type ToolbarId,
  type WorkspacePanelDockConfig,
  type WorkspaceToolbarConfig,
} from '../engine/toolbarConfig';
import {
  BUILT_IN_WORKSPACE_META,
  deleteCustomWorkspaceProfile,
  moveCustomWorkspaceProfile,
  renameCustomWorkspaceProfile,
  resetBuiltInWorkspaceProfile,
  type BuiltInWorkspaceId,
  type WorkspaceProfile,
  type WorkspaceSystemState,
} from '../engine/workspaceManager';
import { CadToolIcon } from './CadIcons';
import { UniversalWindow } from './UniversalWindow';
import type { RecentFileEntry } from '../engine/storage';
import type {
  AngleBaseDirection,
  AngularUnitFormat,
  CadEntity,
  DimensionArrowStyle,
  DimensionCenterMarkMode,
  DimensionEntity,
  DimensionFitMode,
  DimensionStyle,
  DimensionToleranceMode,
  DraftingSettings,
  DrawingDocument,
  Layer,
  LinearUnitFormat,
  OSnapMode,
  PageSetup,
  PaperSizeName,
  PlotQuality,
  PlotStyleTableId,
  PlotterId,
  Point2D,
  ShadePlotMode,
  UnitName,
} from '../engine/types';
import { loadGlobalPlotStyleLibrary, parseBinaryPlotStyleBuffer } from '../engine/dwgNativeSupport';

export type ActiveModalType =
  | null
  | 'dimstyle'
  | 'units'
  | 'print'
  | 'pagesetup'
  | 'settings'
  | 'templates'
  | 'dwg_notice'
  | 'dwg_props'
  | 'save_as'
  | 'tool_guide'
  | 'toolbar_customize'
  | 'workspace_save_as'
  | 'workspace_settings'
  | 'qselect'
  | 'filter'
  | 'multi_viewport'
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

type DimStyleTabId =
  | 'lines'
  | 'symbols'
  | 'text'
  | 'fit'
  | 'primary'
  | 'alternate'
  | 'tolerances';

const DIM_STYLE_TABS: Array<{ id: DimStyleTabId; label: string }> = [
  { id: 'lines', label: 'Lines' },
  { id: 'symbols', label: 'Symbols & Arrows' },
  { id: 'text', label: 'Text' },
  { id: 'fit', label: 'Fit' },
  { id: 'primary', label: 'Primary Units' },
  { id: 'alternate', label: 'Alternate Units' },
  { id: 'tolerances', label: 'Tolerances' },
];

const DimPreviewSvg: React.FC<{
  style: DimensionStyle;
  doc: DrawingDocument;
}> = ({ style, doc }) => {
  const patternId = useId().replace(/:/g, '_');
  const sampleLinear: DimensionEntity = {
    id: '_preview_lin',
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
  };
  const sampleRadius: DimensionEntity = {
    id: '_preview_rad',
    type: 'dimension',
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'Continuous',
    lineweight: -1,
    transparency: 0,
    subtype: 'radius',
    styleId: style.id,
    p1: { x: 0, y: 0 },
    p2: { x: 150, y: 0 },
    textPos: { x: 200, y: 50 },
  };

  const eff = resolveEffectiveDimStyle(sampleLinear, style);
  const linearLabel = formatDimensionText(sampleLinear, style, doc.settings.units, doc.settings);
  const radLabel = formatDimensionText(sampleRadius, style, doc.settings.units, doc.settings);

  const dimClr = eff.dimLineColor || eff.color || '#22d3ee';
  const extClr = eff.extLineColor || eff.color || '#22d3ee';
  const txtClr = eff.textColor || '#f8fafc';
  const bgFill = eff.textBackgroundColor || '#0b0f15';

  // Normalized preview geometry (viewBox 0..380 x 0..108)
  const x1 = 42;
  const x2 = 218;
  const dimY = 30;
  const objY = 82;
  const arrSz = Math.max(7, Math.min(18, 12));
  const extOff = Math.min(16, Math.max(2, eff.extLineOffset * 0.08));
  const extExt = Math.min(14, Math.max(2, eff.extLineExtend * 0.07));
  const tickExt = eff.dimLineExtendBeyondTicks > 0 ? Math.min(12, Math.max(3, eff.dimLineExtendBeyondTicks * 0.07)) : 0;

  const midX = (x1 + x2) / 2;
  const isCentered = eff.textPlacement === 'centered';
  const textY =
    eff.textPlacement === 'above'
      ? dimY - 10
      : eff.textPlacement === 'below'
        ? dimY + 12
        : dimY;
  const gapHalf = isCentered ? Math.min((x2 - x1) * 0.36, Math.max(24, linearLabel.length * 3.8 + 8)) : 0;

  const renderArrow = (from: Point2D, tip: Point2D, aStyle: DimensionArrowStyle, clr: string, keyPrefix: string) => {
    const prims = buildArrowheadPrimitives(from, tip, arrSz, aStyle);
    return prims.map((p, idx) => {
      if (p.kind === 'polygon') {
        const pts = p.points.map((pt) => `${pt.x.toFixed(2)},${pt.y.toFixed(2)}`).join(' ');
        const fill = p.fill === 'foreground' ? clr : p.fill === 'background' ? bgFill : 'none';
        return (
          <polygon
            key={`${keyPrefix}-${idx}`}
            points={pts}
            fill={fill}
            stroke={p.stroke ? clr : 'none'}
            strokeWidth={p.stroke ? 1.1 * (p.strokeWidthMul ?? 1) : 0}
          />
        );
      }
      if (p.kind === 'polyline') {
        const pts = p.points.map((pt) => `${pt.x.toFixed(2)},${pt.y.toFixed(2)}`).join(' ');
        return (
          <polyline
            key={`${keyPrefix}-${idx}`}
            points={pts}
            fill="none"
            stroke={clr}
            strokeWidth={1.25 * (p.strokeWidthMul ?? 1)}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        );
      }
      if (p.kind === 'circle') {
        const fill = p.fill === 'foreground' ? clr : p.fill === 'background' ? bgFill : 'none';
        return (
          <circle
            key={`${keyPrefix}-${idx}`}
            cx={p.center.x}
            cy={p.center.y}
            r={p.radius}
            fill={fill}
            stroke={p.stroke ? clr : 'none'}
            strokeWidth={p.stroke ? 1.15 * (p.strokeWidthMul ?? 1) : 0}
          />
        );
      }
      return null;
    });
  };

  // Sample radial circle on the right side
  const cx = 292;
  const cy = 62;
  const radR = 26;
  const edgeX = cx + radR * Math.cos(-Math.PI / 5);
  const edgeY = cy + radR * Math.sin(-Math.PI / 5);

  return (
    <div className="rounded border border-[#1b3456] bg-[#071120] overflow-hidden">
      <svg viewBox="0 0 380 104" className="w-full h-[106px] block">
        <defs>
          <pattern id={patternId} width="14" height="14" patternUnits="userSpaceOnUse">
            <path d="M 14 0 L 0 0 0 14" fill="none" stroke="#18202c" strokeWidth="0.7" />
          </pattern>
        </defs>
        <rect x="0" y="0" width="380" height="104" fill={`url(#${patternId})`} />

        {/* Sample part silhouette (rectangle + hole) */}
        <rect x={x1} y={objY - 12} width={x2 - x1} height={20} fill="#151d28" stroke="#475569" strokeWidth={1.2} />
        <circle cx={cx} cy={cy} r={radR} fill="#151d28" stroke="#475569" strokeWidth={1.2} />

        {/* Center Mark */}
        {eff.centerMarkMode !== 'none' && (
          <g stroke={extClr} strokeWidth={0.9}>
            <line x1={cx - 6} y1={cy} x2={cx + 6} y2={cy} />
            <line x1={cx} y1={cy - 6} x2={cx} y2={cy + 6} />
            {eff.centerMarkMode === 'line' && (
              <>
                <line x1={cx - radR - 5} y1={cy} x2={cx - 9} y2={cy} strokeDasharray="3 2" />
                <line x1={cx + 9} y1={cy} x2={cx + radR + 5} y2={cy} strokeDasharray="3 2" />
                <line x1={cx} y1={cy - radR - 5} x2={cx} y2={cy - 9} strokeDasharray="3 2" />
                <line x1={cx} y1={cy + 9} x2={cx} y2={cy + radR + 5} strokeDasharray="3 2" />
              </>
            )}
          </g>
        )}

        {/* Extension Lines */}
        {!eff.suppressExtLine1 && (
          <line x1={x1} y1={objY - 12 - extOff} x2={x1} y2={dimY - extExt} stroke={extClr} strokeWidth={1.1} />
        )}
        {!eff.suppressExtLine2 && (
          <line x1={x2} y1={objY - 12 - extOff} x2={x2} y2={dimY - extExt} stroke={extClr} strokeWidth={1.1} />
        )}

        {/* Dimension Lines */}
        {!eff.suppressDimLine1 && (
          <line x1={x1 - tickExt} y1={dimY} x2={gapHalf > 0 ? midX - gapHalf : midX} y2={dimY} stroke={dimClr} strokeWidth={1.15} />
        )}
        {!eff.suppressDimLine2 && (
          <line x1={gapHalf > 0 ? midX + gapHalf : midX} y1={dimY} x2={x2 + tickExt} y2={dimY} stroke={dimClr} strokeWidth={1.15} />
        )}

        {/* Arrowheads */}
        {!eff.suppressDimLine1 &&
          renderArrow(
            eff.flipArrows ? { x: x1 - 24, y: dimY } : { x: x2, y: dimY },
            { x: x1, y: dimY },
            eff.arrowStyle,
            dimClr,
            'a1'
          )}
        {!eff.suppressDimLine2 &&
          renderArrow(
            eff.flipArrows ? { x: x2 + 24, y: dimY } : { x: x1, y: dimY },
            { x: x2, y: dimY },
            eff.arrowStyle2 ?? eff.arrowStyle,
            dimClr,
            'a2'
          )}

        {/* Linear Dim Text */}
        {eff.textBackgroundMask && (
          <rect
            x={midX - Math.max(20, linearLabel.length * 3.4) - 3}
            y={textY - 7}
            width={Math.max(40, linearLabel.length * 6.8) + 6}
            height={14}
            fill={bgFill}
          />
        )}
        <text
          x={midX}
          y={textY}
          fill={txtClr}
          fontSize={10.5}
          fontFamily="JetBrains Mono, monospace"
          textAnchor="middle"
          dominantBaseline="central"
        >
          {linearLabel}
        </text>

        {/* Radial leader dim preview */}
        <polyline
          points={`${cx},${cy} ${edgeX.toFixed(1)},${edgeY.toFixed(1)} 338,${edgeY.toFixed(1)}`}
          fill="none"
          stroke={dimClr}
          strokeWidth={1.1}
        />
        {renderArrow({ x: cx, y: cy }, { x: edgeX, y: edgeY }, eff.leaderArrowStyle || eff.arrowStyle, dimClr, 'rad')}
        <text
          x={341}
          y={edgeY}
          fill={txtClr}
          fontSize={9.5}
          fontFamily="JetBrains Mono, monospace"
          textAnchor="start"
          dominantBaseline="central"
        >
          {radLabel}
        </text>
      </svg>
    </div>
  );
};

export const DimStyleModal: React.FC<{
  doc: DrawingDocument;
  onUpdate: (updater: (prev: DrawingDocument) => DrawingDocument) => void;
  onClose: () => void;
}> = ({ doc, onUpdate, onClose }) => {
  const [selectedId, setSelectedId] = useState(doc.activeDimStyleId);
  const [activeTab, setActiveTab] = useState<DimStyleTabId>('symbols');
  const [newName, setNewName] = useState('');
  const [appliedBanner, setAppliedBanner] = useState<string | null>(null);
  const style = doc.dimStyles.find((s) => s.id === selectedId) || doc.dimStyles[0];

  const updateStyle = (patch: Partial<DimensionStyle>) => {
    setAppliedBanner(null);
    onUpdate((prev) => ({
      ...prev,
      dimStyles: prev.dimStyles.map((s) => (s.id === style.id ? { ...s, ...patch } : s)),
    }));
  };

  const createStyle = () => {
    const clean = newName.trim() || `DimStyle_${doc.dimStyles.length + 1}`;
    const created: DimensionStyle = {
      ...style,
      id: createId('dimstyle'),
      name: clean,
    };
    onUpdate((prev) => ({
      ...prev,
      dimStyles: [...prev.dimStyles, created],
      activeDimStyleId: created.id,
    }));
    setSelectedId(created.id);
    setNewName('');
    setAppliedBanner(`Created and activated "${clean}"`);
  };

  const deleteStyle = () => {
    if (doc.dimStyles.length <= 1) return;
    const remaining = doc.dimStyles.filter((s) => s.id !== style.id);
    const fallback = remaining[0];
    onUpdate((prev) => ({
      ...prev,
      dimStyles: remaining,
      activeDimStyleId: prev.activeDimStyleId === style.id ? fallback.id : prev.activeDimStyleId,
    }));
    setSelectedId(fallback.id);
  };

  const applyToExistingDimensions = () => {
    let updated = 0;
    const clearOverridesForStyle = (ent: CadEntity): CadEntity => {
      if (ent.type === 'dimension' && ent.styleId === style.id) {
        updated += 1;
        return {
          ...ent,
          arrowStyle: undefined,
          arrowStyle2: undefined,
          leaderArrowStyle: undefined,
          arrowSize: undefined,
          textHeight: undefined,
          textColor: undefined,
          dimLineColor: undefined,
          extLineColor: undefined,
          extLineOffset: undefined,
          extLineExtend: undefined,
          dimLineExtendBeyondTicks: undefined,
          dimLineGap: undefined,
          precision: undefined,
          decimalSeparator: undefined,
          unitFormat: undefined,
          scaleFactor: undefined,
          overallScale: undefined,
          textPlacement: undefined,
          textRotation: undefined,
          textBackgroundMask: undefined,
          zeroSuppressionLeading: undefined,
          zeroSuppressionTrailing: undefined,
          toleranceMode: undefined,
          toleranceUpper: undefined,
          toleranceLower: undefined,
          tolerancePrecision: undefined,
        };
      }
      return ent;
    };
    onUpdate((prev) => ({
      ...prev,
      entities: prev.entities.map(clearOverridesForStyle),
      layouts: prev.layouts.map((l) =>
        l.paperEntities ? { ...l, paperEntities: l.paperEntities.map(clearOverridesForStyle) } : l
      ),
    }));
    setAppliedBanner(
      updated > 0
        ? `Synced ${updated} existing dimension${updated === 1 ? '' : 's'} to "${style.name}"`
        : `No existing dimensions currently reference "${style.name}"`
    );
  };

  const inputCls = 'w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1 text-white text-[11px] tabular-nums';

  return (
    <ModalShell
      title="Dimension Style Manager (DIMSTYLE)"
      subtitle="AutoCAD universal lines, symbols & arrows, text, fit, units, alternate units & tolerances"
      onClose={onClose}
      width="max-w-4xl"
    >
      <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-3.5 text-xs">
        {/* Left Style List & Actions */}
        <div className="bg-[#071120] border border-[#1b3456] rounded p-2.5 flex flex-col justify-between gap-2.5">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#94a3b8]">
                Styles ({doc.dimStyles.length})
              </span>
              {doc.dimStyles.length > 1 && (
                <button
                  type="button"
                  onClick={deleteStyle}
                  title="Delete selected style"
                  className="p-1 rounded bg-[#0a1728] hover:bg-[#3f1f29] text-[#fca5a5]"
                >
                  <Trash2 size={11} />
                </button>
              )}
            </div>
            <div className="space-y-1 max-h-[210px] overflow-y-auto cad-scroll">
              {doc.dimStyles.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(s.id);
                    setAppliedBanner(null);
                  }}
                  className={`w-full text-left px-2 py-1.5 rounded text-[11px] flex items-center justify-between gap-1.5 ${
                    s.id === style.id
                      ? 'bg-[#38bdf8]/20 text-white border border-[#38bdf8]/60'
                      : 'bg-[#0a1728] text-[#cbd5e1] hover:bg-[#0e2036] border border-transparent'
                  }`}
                >
                  <span className="truncate">{s.name}</span>
                  {doc.activeDimStyleId === s.id && <Check size={12} className="text-[#38bdf8] shrink-0" />}
                </button>
              ))}
            </div>
            <div className="flex gap-1 pt-1 border-t border-[#1b3456]">
              <input
                type="text"
                placeholder="New style name..."
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="flex-1 min-w-0 bg-[#071120] border border-[#1b3456] rounded px-2 py-1 text-[11px] text-white"
              />
              <button
                type="button"
                onClick={createStyle}
                title="Create new style from selected"
                className="px-2 py-1 rounded bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0f172a] font-semibold shrink-0"
              >
                <Plus size={12} />
              </button>
            </div>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-[#1b3456]">
            <button
              type="button"
              onClick={() => {
                onUpdate((prev) => ({ ...prev, activeDimStyleId: style.id }));
                setAppliedBanner(`"${style.name}" is now Current`);
              }}
              className="w-full py-1.5 px-2 bg-[#0f2936] hover:bg-[#163a4d] border border-[#0284c7]/60 text-[#7dd3fc] rounded text-[11px] font-medium whitespace-nowrap"
            >
              Set Current
            </button>
            <button
              type="button"
              onClick={applyToExistingDimensions}
              className="w-full py-1.5 px-2 bg-[#0e2036] hover:bg-[#132844] border border-[#1b3456] text-[#e2e8f0] rounded text-[11px] flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <RefreshCw size={11} /> Apply to Existing
            </button>
          </div>
        </div>

        {/* Right Tabs + Live Preview + Controls */}
        <div className="space-y-2.5 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[11px] font-semibold text-white truncate">{style.name}</span>
              <span className="text-[10.5px] text-[#64748b] tabular-nums whitespace-nowrap">
                Scale {style.overallScale ?? 1}x · {style.unitFormat}
              </span>
            </div>
            {appliedBanner && (
              <span className="text-[10.5px] text-[#38bdf8] truncate">{appliedBanner}</span>
            )}
          </div>

          <DimPreviewSvg style={style} doc={doc} />

          {/* AutoCAD Tab Bar */}
          <div className="flex items-center gap-1 overflow-x-auto cad-scroll border-b border-[#1b3456] pb-1.5">
            {DIM_STYLE_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-2.5 py-1 rounded text-[11px] whitespace-nowrap shrink-0 border transition-colors ${
                  activeTab === t.id
                    ? 'bg-[#38bdf8]/20 text-[#7dd3fc] border-[#38bdf8]/60 font-medium'
                    : 'bg-[#081323] text-[#94a3b8] border-transparent hover:text-white hover:bg-[#0a1728]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="bg-[#071120] border border-[#1b3456] rounded p-3 min-h-[210px]">
            {activeTab === 'lines' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#94a3b8]">
                    Dimension Lines
                  </div>
                  <Field label="Dimension Line Color">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={style.dimLineColor || style.color || '#22d3ee'}
                        onChange={(e) => updateStyle({ dimLineColor: e.target.value })}
                        className="w-8 h-6 bg-[#071120] border border-[#1b3456] rounded cursor-pointer"
                      />
                      <span className="text-[10.5px] font-mono-cad text-[#cbd5e1] flex-1">
                        {style.dimLineColor || 'ByStyle'}
                      </span>
                      {style.dimLineColor && (
                        <button
                          type="button"
                          onClick={() => updateStyle({ dimLineColor: undefined })}
                          className="text-[10px] text-[#94a3b8] hover:text-white underline"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </Field>
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="Extend Beyond Ticks">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={style.dimLineExtendBeyondTicks ?? 0}
                        onChange={(e) =>
                          updateStyle({ dimLineExtendBeyondTicks: Math.max(0, parseFloat(e.target.value) || 0) })
                        }
                        className={inputCls}
                      />
                    </Field>
                    <Field label="Baseline Spacing">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={style.baselineSpacing ?? Math.round(style.textHeight * 2.5)}
                        onChange={(e) =>
                          updateStyle({ baselineSpacing: Math.max(0, parseFloat(e.target.value) || 0) })
                        }
                        className={inputCls}
                      />
                    </Field>
                  </div>
                  <div className="flex items-center gap-4 pt-1">
                    <label className="flex items-center gap-1.5 text-[11px] text-[#cbd5e1] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(style.suppressDimLine1)}
                        onChange={(e) => updateStyle({ suppressDimLine1: e.target.checked })}
                        className="accent-[#38bdf8]"
                      />
                      Suppress Dim Line 1
                    </label>
                    <label className="flex items-center gap-1.5 text-[11px] text-[#cbd5e1] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(style.suppressDimLine2)}
                        onChange={(e) => updateStyle({ suppressDimLine2: e.target.checked })}
                        className="accent-[#38bdf8]"
                      />
                      Suppress Dim Line 2
                    </label>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#94a3b8]">
                    Extension Lines
                  </div>
                  <Field label="Extension Line Color">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={style.extLineColor || style.color || '#22d3ee'}
                        onChange={(e) => updateStyle({ extLineColor: e.target.value })}
                        className="w-8 h-6 bg-[#071120] border border-[#1b3456] rounded cursor-pointer"
                      />
                      <span className="text-[10.5px] font-mono-cad text-[#cbd5e1] flex-1">
                        {style.extLineColor || 'ByStyle'}
                      </span>
                      {style.extLineColor && (
                        <button
                          type="button"
                          onClick={() => updateStyle({ extLineColor: undefined })}
                          className="text-[10px] text-[#94a3b8] hover:text-white underline"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </Field>
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="Extend Beyond Dim">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={style.extLineExtend}
                        onChange={(e) =>
                          updateStyle({ extLineExtend: Math.max(0, parseFloat(e.target.value) || 0) })
                        }
                        className={inputCls}
                      />
                    </Field>
                    <Field label="Offset From Origin">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={style.extLineOffset}
                        onChange={(e) =>
                          updateStyle({ extLineOffset: Math.max(0, parseFloat(e.target.value) || 0) })
                        }
                        className={inputCls}
                      />
                    </Field>
                  </div>
                  <div className="flex items-center gap-2 pt-0.5">
                    <label className="flex items-center gap-1.5 text-[11px] text-[#cbd5e1] cursor-pointer whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={Boolean(style.fixedExtLineLength)}
                        onChange={(e) => updateStyle({ fixedExtLineLength: e.target.checked })}
                        className="accent-[#38bdf8]"
                      />
                      Fixed Length Ext Lines
                    </label>
                    {style.fixedExtLineLength && (
                      <input
                        type="number"
                        min={0.1}
                        step="any"
                        value={style.fixedExtLineLen ?? Math.max(style.extLineExtend * 4, style.textHeight * 3)}
                        onChange={(e) =>
                          updateStyle({ fixedExtLineLen: Math.max(0.1, parseFloat(e.target.value) || 1) })
                        }
                        className={inputCls}
                      />
                    )}
                  </div>
                  <div className="flex items-center gap-4 pt-0.5">
                    <label className="flex items-center gap-1.5 text-[11px] text-[#cbd5e1] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(style.suppressExtLine1)}
                        onChange={(e) => updateStyle({ suppressExtLine1: e.target.checked })}
                        className="accent-[#38bdf8]"
                      />
                      Suppress Ext Line 1
                    </label>
                    <label className="flex items-center gap-1.5 text-[11px] text-[#cbd5e1] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(style.suppressExtLine2)}
                        onChange={(e) => updateStyle({ suppressExtLine2: e.target.checked })}
                        className="accent-[#38bdf8]"
                      />
                      Suppress Ext Line 2
                    </label>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'symbols' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="First Arrowhead (Arrow 1)">
                  <ArrowStylePicker
                    ariaLabel="First arrowhead"
                    value={style.arrowStyle || 'closed'}
                    onChange={(next) =>
                      updateStyle({
                        arrowStyle: next,
                        ...(style.arrowStyle2 === style.arrowStyle ? { arrowStyle2: next } : {}),
                      })
                    }
                  />
                </Field>
                <Field label="Second Arrowhead (Arrow 2)">
                  <ArrowStylePicker
                    ariaLabel="Second arrowhead"
                    value={style.arrowStyle2 ?? style.arrowStyle ?? 'closed'}
                    onChange={(next) => updateStyle({ arrowStyle2: next })}
                    alignMenuRight
                  />
                </Field>
                <Field label="Radial / Leader Arrowhead">
                  <ArrowStylePicker
                    ariaLabel="Leader arrowhead"
                    value={style.leaderArrowStyle ?? style.arrowStyle ?? 'closed'}
                    onChange={(next) => updateStyle({ leaderArrowStyle: next })}
                  />
                </Field>
                <Field label="Arrow Size">
                  <input
                    type="number"
                    min={0.001}
                    step="any"
                    value={style.arrowSize}
                    onChange={(e) =>
                      updateStyle({ arrowSize: Math.max(0.001, parseFloat(e.target.value) || 0.15) })
                    }
                    className={inputCls}
                  />
                </Field>
                <Field label="Center Marks">
                  <select
                    value={style.centerMarkMode || 'mark'}
                    onChange={(e) => updateStyle({ centerMarkMode: e.target.value as DimensionCenterMarkMode })}
                    className={inputCls}
                  >
                    <option value="mark">Mark (Crosshair)</option>
                    <option value="line">Line (Centerlines)</option>
                    <option value="none">None</option>
                  </select>
                </Field>
                <Field label="Center Mark Size">
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      step="any"
                      disabled={(style.centerMarkMode || 'mark') === 'none'}
                      value={style.centerMarkSize ?? Math.round(style.arrowSize * 0.8)}
                      onChange={(e) =>
                        updateStyle({ centerMarkSize: Math.max(0, parseFloat(e.target.value) || 0) })
                      }
                      className={`${inputCls} disabled:opacity-45`}
                    />
                    <label className="flex items-center gap-1.5 text-[11px] text-[#cbd5e1] cursor-pointer whitespace-nowrap shrink-0">
                      <input
                        type="checkbox"
                        checked={Boolean(style.flipArrows)}
                        onChange={(e) => updateStyle({ flipArrows: e.target.checked })}
                        className="accent-[#38bdf8]"
                      />
                      Flip Arrows
                    </label>
                  </div>
                </Field>
              </div>
            )}

            {activeTab === 'text' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Field label="Text Style">
                  <select
                    value={style.textStyleId || doc.activeTextStyleId || doc.textStyles[0]?.id || 'txt_standard'}
                    onChange={(e) => updateStyle({ textStyleId: e.target.value })}
                    className={inputCls}
                  >
                    {doc.textStyles.map((ts) => (
                      <option key={ts.id} value={ts.id}>
                        {ts.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Text Color">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={style.textColor || style.color || '#22d3ee'}
                      onChange={(e) => updateStyle({ textColor: e.target.value })}
                      className="w-8 h-6 bg-[#071120] border border-[#1b3456] rounded cursor-pointer"
                    />
                    <span className="text-[10.5px] font-mono-cad text-[#cbd5e1] flex-1 truncate">
                      {style.textColor || 'ByStyle'}
                    </span>
                    {style.textColor && (
                      <button
                        type="button"
                        onClick={() => updateStyle({ textColor: undefined })}
                        className="text-[10px] text-[#94a3b8] hover:text-white underline"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </Field>
                <Field label="Base Style Color">
                  <input
                    type="color"
                    value={style.color}
                    onChange={(e) => updateStyle({ color: e.target.value })}
                    className="w-full h-6 bg-[#071120] border border-[#1b3456] rounded cursor-pointer"
                  />
                </Field>
                <Field label="Text Height">
                  <input
                    type="number"
                    min={0.001}
                    step="any"
                    value={style.textHeight}
                    onChange={(e) =>
                      updateStyle({ textHeight: Math.max(0.001, parseFloat(e.target.value) || 0.25) })
                    }
                    className={inputCls}
                  />
                </Field>
                <Field label="Vertical Placement">
                  <select
                    value={style.textPlacement}
                    onChange={(e) =>
                      updateStyle({ textPlacement: e.target.value as 'above' | 'centered' | 'below' })
                    }
                    className={inputCls}
                  >
                    <option value="centered">Centered (Break Line)</option>
                    <option value="above">Above Dimension Line</option>
                    <option value="below">Below Dimension Line</option>
                  </select>
                </Field>
                <Field label="Offset from Dim Line">
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={style.dimLineGap}
                    onChange={(e) =>
                      updateStyle({ dimLineGap: Math.max(0, parseFloat(e.target.value) || 0) })
                    }
                    className={inputCls}
                  />
                </Field>
                <Field label="Text Alignment">
                  <select
                    value={style.textRotation || 'aligned'}
                    onChange={(e) =>
                      updateStyle({ textRotation: e.target.value as 'aligned' | 'horizontal' | 'custom' })
                    }
                    className={inputCls}
                  >
                    <option value="aligned">Aligned with Dimension Line</option>
                    <option value="horizontal">Always Horizontal</option>
                    <option value="custom">Custom Angle</option>
                  </select>
                </Field>
                {style.textRotation === 'custom' && (
                  <Field label="Custom Rotation (°)">
                    <input
                      type="number"
                      step="1"
                      value={style.textRotationDeg ?? 0}
                      onChange={(e) => updateStyle({ textRotationDeg: parseFloat(e.target.value) || 0 })}
                      className={inputCls}
                    />
                  </Field>
                )}
                <Field label="Text Background Mask">
                  <div className="flex items-center gap-2 h-6">
                    <input
                      type="checkbox"
                      checked={Boolean(style.textBackgroundMask)}
                      onChange={(e) => updateStyle({ textBackgroundMask: e.target.checked })}
                      className="accent-[#38bdf8]"
                    />
                    <span className="text-[11px] text-[#cbd5e1]">Fill Behind Text</span>
                    {style.textBackgroundMask && (
                      <input
                        type="color"
                        value={style.textBackgroundColor || '#0b0e14'}
                        onChange={(e) => updateStyle({ textBackgroundColor: e.target.value })}
                        className="w-6 h-5 bg-transparent border-0 cursor-pointer"
                      />
                    )}
                  </div>
                </Field>
              </div>
            )}

            {activeTab === 'fit' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Fit Option (When Space Is Limited)">
                  <select
                    value={style.fitMode || 'best'}
                    onChange={(e) => updateStyle({ fitMode: e.target.value as DimensionFitMode })}
                    className={inputCls}
                  >
                    <option value="best">Best Fit (Either Text or Arrows)</option>
                    <option value="arrows">Arrows First Outside</option>
                    <option value="text">Text First Outside</option>
                    <option value="both">Both Text & Arrows Outside</option>
                    <option value="always_inside">Always Keep Text Between Ext Lines</option>
                  </select>
                </Field>
                <Field label="Use Overall Scale Of (DIMSCALE)">
                  <input
                    type="number"
                    min={0.01}
                    step="0.1"
                    value={style.overallScale ?? 1}
                    onChange={(e) =>
                      updateStyle({ overallScale: Math.max(0.01, parseFloat(e.target.value) || 1) })
                    }
                    className={inputCls}
                  />
                </Field>
                <div className="sm:col-span-2 pt-1">
                  <label className="flex items-center gap-2 text-[11px] text-[#cbd5e1] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(style.annotative)}
                      onChange={(e) => updateStyle({ annotative: e.target.checked })}
                      className="accent-[#38bdf8]"
                    />
                    Annotative Dimension Style (Scale automatically with CANNOSCALE / viewport scale)
                  </label>
                </div>
              </div>
            )}

            {activeTab === 'primary' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Field label="Unit Format">
                  <select
                    value={style.unitFormat}
                    onChange={(e) => updateStyle({ unitFormat: e.target.value as DimensionStyle['unitFormat'] })}
                    className={inputCls}
                  >
                    <option value="Decimal">Decimal</option>
                    <option value="Architectural">Architectural (ft-in)</option>
                    <option value="Engineering">Engineering (ft-dec in)</option>
                    <option value="Fractional">Fractional</option>
                    <option value="Scientific">Scientific</option>
                  </select>
                </Field>
                <Field label="Precision">
                  <select
                    value={style.precision}
                    onChange={(e) => updateStyle({ precision: parseInt(e.target.value, 10) || 0 })}
                    className={inputCls}
                  >
                    {[0, 1, 2, 3, 4, 5, 6].map((p) => (
                      <option key={p} value={p}>
                        {p} decimal place{p === 1 ? '' : 's'}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Decimal Separator">
                  <select
                    value={style.decimalSeparator}
                    onChange={(e) => updateStyle({ decimalSeparator: e.target.value as '.' | ',' })}
                    className={inputCls}
                  >
                    <option value=".">Period (.)</option>
                    <option value=",">Comma (,)</option>
                  </select>
                </Field>
                <Field label="Text Prefix">
                  <input
                    type="text"
                    value={style.textPrefix ?? ''}
                    onChange={(e) => updateStyle({ textPrefix: e.target.value })}
                    placeholder="e.g. Ø or TYP "
                    className={inputCls}
                  />
                </Field>
                <Field label="Unit / Text Suffix">
                  <input
                    type="text"
                    value={style.unitSuffix}
                    onChange={(e) => updateStyle({ unitSuffix: e.target.value })}
                    placeholder="e.g. mm"
                    className={inputCls}
                  />
                </Field>
                <Field label="Measurement Scale Factor">
                  <input
                    type="number"
                    step="0.01"
                    value={style.scaleFactor}
                    onChange={(e) =>
                      updateStyle({ scaleFactor: Math.max(0.0001, parseFloat(e.target.value) || 1) })
                    }
                    className={inputCls}
                  />
                </Field>
                <Field label="Angular Units">
                  <select
                    value={style.angularFormat || 'DecimalDegrees'}
                    onChange={(e) => updateStyle({ angularFormat: e.target.value as AngularUnitFormat })}
                    className={inputCls}
                  >
                    <option value="DecimalDegrees">Decimal Degrees</option>
                    <option value="DegreesMinutesSeconds">Deg/Min/Sec</option>
                    <option value="Gradians">Gradians</option>
                    <option value="Radians">Radians</option>
                  </select>
                </Field>
                <Field label="Angular Precision">
                  <input
                    type="number"
                    min={0}
                    max={6}
                    value={style.angularPrecision ?? style.precision}
                    onChange={(e) =>
                      updateStyle({ angularPrecision: Math.max(0, Math.min(6, parseInt(e.target.value, 10) || 0)) })
                    }
                    className={inputCls}
                  />
                </Field>
                <Field label="Zero Suppression">
                  <div className="flex items-center gap-3 h-6 text-[11px] text-[#cbd5e1]">
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(style.zeroSuppressionLeading)}
                        onChange={(e) => updateStyle({ zeroSuppressionLeading: e.target.checked })}
                        className="accent-[#38bdf8]"
                      />
                      Leading
                    </label>
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(style.zeroSuppressionTrailing)}
                        onChange={(e) => updateStyle({ zeroSuppressionTrailing: e.target.checked })}
                        className="accent-[#38bdf8]"
                      />
                      Trailing
                    </label>
                  </div>
                </Field>
              </div>
            )}

            {activeTab === 'alternate' && (
              <div className="space-y-3">
                <label className="flex items-center gap-2 cursor-pointer text-[#e2e8f0] font-medium">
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
                  Display Alternate Units [Dual Dimensioning]
                </label>
                {style.alternateUnits && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <Field label="Multiplier">
                      <input
                        type="number"
                        step="any"
                        value={style.alternateMultiplier ?? 0.03937}
                        onChange={(e) =>
                          updateStyle({ alternateMultiplier: Math.max(1e-9, parseFloat(e.target.value) || 1) })
                        }
                        className={inputCls}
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
                        className={inputCls}
                      />
                    </Field>
                    <Field label="Alt Suffix">
                      <input
                        type="text"
                        value={style.alternateSuffix ?? ''}
                        onChange={(e) => updateStyle({ alternateSuffix: e.target.value })}
                        placeholder="e.g. in"
                        className={inputCls}
                      />
                    </Field>
                    <Field label="Placement">
                      <select
                        value={style.alternatePlacement || 'after'}
                        onChange={(e) =>
                          updateStyle({ alternatePlacement: e.target.value as 'after' | 'below' })
                        }
                        className={inputCls}
                      >
                        <option value="after">After Primary Value</option>
                        <option value="below">Below Primary Line</option>
                      </select>
                    </Field>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'tolerances' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Field label="Tolerance Method">
                  <select
                    value={style.toleranceMode || 'none'}
                    onChange={(e) =>
                      updateStyle({ toleranceMode: e.target.value as DimensionToleranceMode })
                    }
                    className={inputCls}
                  >
                    <option value="none">None</option>
                    <option value="symmetrical">Symmetrical (±)</option>
                    <option value="deviation">Deviation (+ / -)</option>
                    <option value="limits">Limits (Min–Max)</option>
                  </select>
                </Field>
                <Field label="Tolerance Precision">
                  <select
                    value={style.tolerancePrecision ?? style.precision}
                    onChange={(e) => updateStyle({ tolerancePrecision: parseInt(e.target.value, 10) || 0 })}
                    className={inputCls}
                  >
                    {[0, 1, 2, 3, 4, 5, 6].map((p) => (
                      <option key={p} value={p}>
                        {p} dec
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Upper Value">
                  <input
                    type="number"
                    min={0}
                    step="any"
                    disabled={(style.toleranceMode || 'none') === 'none'}
                    value={style.toleranceUpper ?? 0.5}
                    onChange={(e) =>
                      updateStyle({ toleranceUpper: Math.max(0, parseFloat(e.target.value) || 0) })
                    }
                    className={`${inputCls} disabled:opacity-45`}
                  />
                </Field>
                <Field label="Lower Value">
                  <input
                    type="number"
                    min={0}
                    step="any"
                    disabled={(style.toleranceMode || 'none') === 'none' || style.toleranceMode === 'symmetrical'}
                    value={style.toleranceLower ?? 0.5}
                    onChange={(e) =>
                      updateStyle({ toleranceLower: Math.max(0, parseFloat(e.target.value) || 0) })
                    }
                    className={`${inputCls} disabled:opacity-45`}
                  />
                </Field>
                <Field label="Scaling for Height">
                  <input
                    type="number"
                    min={0.25}
                    max={2}
                    step="0.05"
                    value={style.toleranceHeightScale ?? 0.75}
                    onChange={(e) =>
                      updateStyle({
                        toleranceHeightScale: Math.max(0.25, Math.min(2, parseFloat(e.target.value) || 0.75)),
                      })
                    }
                    className={inputCls}
                  />
                </Field>
                <Field label="Vertical Position">
                  <select
                    value={style.toleranceVerticalPos || 'middle'}
                    onChange={(e) =>
                      updateStyle({ toleranceVerticalPos: e.target.value as 'top' | 'middle' | 'bottom' })
                    }
                    className={inputCls}
                  >
                    <option value="top">Top</option>
                    <option value="middle">Middle</option>
                    <option value="bottom">Bottom</option>
                  </select>
                </Field>
              </div>
            )}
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
                      : 'bg-[#0a1728] border-[#1b3456] text-[#cbd5e1] hover:border-[#2c5286]'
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
          <div className="bg-[#0a1728] border border-[#1b3456] rounded p-3 space-y-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#38bdf8] flex items-center gap-1.5">
              <Compass size={12} />
              Length Format
            </div>
            <Field label="Linear Type">
              <select
                value={linearFormat}
                onChange={(e) => setLinearFormat(e.target.value as LinearUnitFormat)}
                className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1.5 text-white"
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
                  className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1.5 text-white tabular-nums"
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
                  className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1.5 text-white tabular-nums"
                >
                  {[0, 1, 2, 3, 4, 5, 6].map((p) => (
                    <option key={p} value={p}>
                      {p === 0 ? '0' : `0.${'0'.repeat(p)}`} ({p} decimal{p === 1 ? '' : 's'})
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <div className="px-2 py-1.5 rounded bg-[#071120] border border-[#1b3456] flex items-center justify-between text-[11px]">
              <span className="text-[#94a3b8]">Sample Output:</span>
              <span className="font-mono-cad font-semibold text-white">{sampleLinearText}</span>
            </div>
          </div>

          {/* Angle Panel */}
          <div className="bg-[#0a1728] border border-[#1b3456] rounded p-3 space-y-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#38bdf8]">
              Angle Format &amp; Direction
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Angle Type">
                <select
                  value={angularFormat}
                  onChange={(e) => setAngularFormat(e.target.value as AngularUnitFormat)}
                  className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1.5 text-white"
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
                  className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1.5 text-white tabular-nums"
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
                  className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1.5 text-white disabled:opacity-50"
                >
                  <option value="east">East (0° Right)</option>
                  <option value="north">North (90° Up)</option>
                  <option value="west">West (180° Left)</option>
                  <option value="south">South (270° Down)</option>
                </select>
              </Field>
              <label className="flex items-center gap-2 px-2 py-1.5 rounded bg-[#071120] border border-[#1b3456] cursor-pointer text-[11px] text-[#e2e8f0]">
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
            <div className="px-2 py-1.5 rounded bg-[#071120] border border-[#1b3456] flex items-center justify-between text-[11px]">
              <span className="text-[#94a3b8]">Sample Angle:</span>
              <span className="font-mono-cad font-semibold text-white">{sampleAngleText}</span>
            </div>
          </div>
        </div>

        {/* Insertion Scale & Dual Units */}
        <div className="bg-[#0a1728] border border-[#1b3456] rounded p-3 space-y-2.5">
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
                className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1.5 text-white"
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
                className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1.5 text-white disabled:opacity-45"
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
        <div className="bg-[#081323] border border-[#1b3456] rounded p-2.5 space-y-2">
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
              className="bg-[#071120] border border-[#1b3456] rounded px-2 py-1 text-white font-mono-cad tabular-nums"
              placeholder="Value"
            />
            <select
              value={calcFrom}
              onChange={(e) => setCalcFrom(e.target.value as UnitName)}
              className="bg-[#071120] border border-[#1b3456] rounded px-2 py-1 text-white"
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
              className="px-2 py-1 rounded bg-[#0e2036] hover:bg-[#38bdf8] hover:text-[#0f172a] text-[#cbd5e1] transition-colors"
            >
              ⇄
            </button>
            <select
              value={calcTo}
              onChange={(e) => setCalcTo(e.target.value as UnitName)}
              className="bg-[#071120] border border-[#1b3456] rounded px-2 py-1 text-white"
            >
              {UNIT_LIST.filter((u) => u.id !== 'unitless').map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.shortLabel})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-mono-cad">
            <div className="px-2 py-1 rounded bg-[#071120] border border-[#1b3456] flex justify-between gap-2">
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
            <div className="px-2 py-1 rounded bg-[#071120] border border-[#1b3456] flex justify-between gap-2">
              <span className="text-[#94a3b8]">Area ({calcFromDef.shortLabel}² → {calcToDef.shortLabel}²):</span>
              <span className="text-[#4ade80] font-semibold tabular-nums">
                {calcValid ? `${Number(calcAreaResult.toPrecision(7))} ${calcToDef.shortLabel}²` : '—'}
              </span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-2 pt-1 border-t border-[#1b3456]">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded bg-[#0e2036] hover:bg-[#132844] text-[#cbd5e1] border border-[#23416b]"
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
  onUpdate?: (updater: (prev: DrawingDocument) => DrawingDocument) => void;
  initialMode?: 'plot' | 'pagesetup';
  onClose: () => void;
}> = ({ doc, onUpdate, initialMode = 'plot', onClose }) => {
  const activeLayout = useMemo(
    () => doc.layouts.find((l) => l.id === doc.activeLayoutId) || doc.layouts[0],
    [doc.layouts, doc.activeLayoutId]
  );
  const isPaperLayout = Boolean(activeLayout && !activeLayout.isModel);

  const [setup, setSetup] = useState<PageSetup>(() => {
    const saved = activeLayout?.pageSetup;
    const basePaper: PaperSizeName =
      saved?.paperSize || (!activeLayout?.isModel && activeLayout?.paperSize) || 'A3';
    const baseOrient: 'landscape' | 'portrait' =
      saved?.orientation || (!activeLayout?.isModel && activeLayout?.orientation) || 'landscape';
    return {
      paperSize: basePaper,
      orientation: baseOrient,
      plotArea: saved?.plotArea || (isPaperLayout ? 'layout' : 'extents'),
      windowMin: saved?.windowMin || { x: 0, y: 0 },
      windowMax: saved?.windowMax || { x: 1000, y: 1000 },
      scaleMode: saved?.scaleMode || (isPaperLayout ? 'custom' : 'fit'),
      customScale: saved?.customScale || (isPaperLayout ? 1 : 0.01),
      colorMode: saved?.colorMode || 'color',
      useLineweights: saved?.useLineweights !== false,
      margins: saved?.margins || { left: 20, top: 10, right: 10, bottom: 10 },
      savedSetupName: saved?.savedSetupName || '<None>',
      plotterId: saved?.plotterId || 'pdf_vector',
      plotToFile: saved?.plotToFile ?? false,
      copies: saved?.copies ?? 1,
      offsetX: saved?.offsetX ?? 0,
      offsetY: saved?.offsetY ?? 0,
      centerPlot: saved?.centerPlot ?? !isPaperLayout,
      scaleUnit: saved?.scaleUnit || 'mm',
      scaleLineweights: saved?.scaleLineweights ?? false,
      plotStyleTable: saved?.plotStyleTable || 'acad',
      ...(saved?.plotStyleFile ? { plotStyleFile: saved.plotStyleFile } : {}),
      shadePlot: saved?.shadePlot || 'as_displayed',
      quality: saved?.quality || 'normal',
      dpi: saved?.dpi ?? 300,
      plotInBackground: saved?.plotInBackground ?? false,
      plotTransparency: saved?.plotTransparency ?? false,
      plotWithStyles: saved?.plotWithStyles ?? true,
      plotPaperspaceLast: saved?.plotPaperspaceLast ?? true,
      hidePaperspaceObjects: saved?.hidePaperspaceObjects ?? false,
      plotStampOn: saved?.plotStampOn ?? false,
      saveChangesToLayout: saved?.saveChangesToLayout ?? false,
      plotUpsideDown: saved?.plotUpsideDown ?? false,
      batchAllLayouts: saved?.batchAllLayouts ?? false,
    };
  });

  const [showRightPane, setShowRightPane] = useState(true);
  const [showPropertiesNote, setShowPropertiesNote] = useState(false);
  const [showAddSetup, setShowAddSetup] = useState(false);
  const [newSetupName, setNewSetupName] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewZoom, setPreviewZoom] = useState(1);
  const [pdfStatus, setPdfStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const previewRef = useRef<HTMLCanvasElement | null>(null);

  const plotterInfo = useMemo(
    () => PLOTTER_CONFIGS.find((p) => p.id === (setup.plotterId || 'pdf_vector')) || PLOTTER_CONFIGS[0],
    [setup.plotterId]
  );

  const dimsMm = useMemo(() => {
    const base = PAPER_DIMENSIONS_MM[setup.paperSize] || PAPER_DIMENSIONS_MM.A4;
    return setup.orientation === 'landscape'
      ? { w: base.height, h: base.width }
      : { w: base.width, h: base.height };
  }, [setup.paperSize, setup.orientation]);

  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas) return;
    const baseW = previewOpen ? 760 : 320;
    const aspect = dimsMm.w / Math.max(1, dimsMm.h);
    const w = aspect >= 1 ? baseW : Math.round(baseW * aspect);
    const h = aspect >= 1 ? Math.round(baseW / aspect) : baseW;
    renderPlotSheetToCanvas(doc, setup, canvas, w, h);
  }, [doc, setup, previewOpen, dimsMm.w, dimsMm.h]);

  const savedSetups = doc.savedPageSetups || {};
  const savedSetupNames = Object.keys(savedSetups).sort();

  const applyChangesToLayout = (silent = false) => {
    if (!onUpdate) {
      if (!silent) setPdfStatus('Applied setup for current plot session.');
      return;
    }
    onUpdate((prev) => ({
      ...prev,
      layouts: prev.layouts.map((l) =>
        l.id === prev.activeLayoutId
          ? {
              ...l,
              paperSize: setup.paperSize,
              orientation: setup.orientation,
              pageSetup: { ...setup },
            }
          : l
      ),
    }));
    if (!silent) {
      setPdfStatus(`Applied Page Setup (${setup.paperSize} ${setup.orientation}) to "${activeLayout?.name || 'Layout'}".`);
    }
  };

  const handleSaveNamedSetup = () => {
    const clean = newSetupName.trim();
    if (!clean) return;
    const nextSetup: PageSetup = { ...setup, savedSetupName: clean };
    setSetup(nextSetup);
    if (onUpdate) {
      onUpdate((prev) => ({
        ...prev,
        savedPageSetups: {
          ...(prev.savedPageSetups || {}),
          [clean]: nextSetup,
        },
      }));
    }
    setNewSetupName('');
    setShowAddSetup(false);
    setPdfStatus(`Saved Page Setup preset "${clean}".`);
  };

  const handleSelectNamedSetup = (name: string) => {
    if (name === '<None>') {
      setSetup((prev) => ({ ...prev, savedSetupName: '<None>' }));
      return;
    }
    const found = savedSetups[name];
    if (found) {
      setSetup({ ...found, savedSetupName: name });
      setPdfStatus(`Loaded Page Setup "${name}".`);
    }
  };

  const buildPlotFilename = (ext: string) =>
    `${doc.metadata.filename.replace(/\.[^.]+$/, '') || 'Drawing'}_${activeLayout?.name || 'Sheet'}_${setup.paperSize}.${ext}`;

  const executePlot = async () => {
    if (setup.plotterId === 'none') {
      setPdfStatus('Select a printer/plotter configuration (PDF, System Printer, PNG, or SVG) before plotting.');
      return;
    }
    if (setup.saveChangesToLayout) {
      applyChangesToLayout(true);
    }
    setBusy(true);
    try {
      const effectivePlotter = setup.plotterId || 'pdf_vector';
      if (effectivePlotter === 'browser_print') {
        const res = await triggerIframeSystemPrint(doc, setup);
        setPdfStatus(`Sent ${res.printedPages} sheet(s) to System Printer.`);
        return;
      }
      if (effectivePlotter === 'png_raster') {
        const filename = buildPlotFilename('png');
        const blob = await renderPlotSheetToPngBlob(doc, setup);
        const bytes = new Uint8Array(await blob.arrayBuffer());
        const res = await saveLocalFileWithPicker(filename, 'png', () => ({
          bytes,
          mimeType: 'image/png',
        }));
        if (res.status === 'saved' || res.status === 'downloaded') {
          setPdfStatus(`Plotted High-Res PNG "${res.fileName}".`);
        } else if (res.status === 'error') {
          setPdfStatus(res.error);
        }
        return;
      }
      if (effectivePlotter === 'svg_vector') {
        const filename = buildPlotFilename('svg');
        const res = await saveLocalFileWithPicker(filename, 'svg', () => {
          const { svgText } = exportToSvg(doc, { background: 'light' });
          return { text: svgText, mimeType: 'image/svg+xml' };
        });
        if (res.status === 'saved' || res.status === 'downloaded') {
          setPdfStatus(`Plotted Vector SVG "${res.fileName}".`);
        } else if (res.status === 'error') {
          setPdfStatus(res.error);
        }
        return;
      }

      // Default: CAD MASTER Vector PDF
      const bytes = generateVectorPdf(doc, setup);
      const filename = buildPlotFilename('pdf');
      const res = await saveLocalFileWithPicker(filename, 'pdf', () => ({
        bytes,
        mimeType: 'application/pdf',
      }));
      if (res.status === 'saved') {
        setPdfStatus(
          res.uri
            ? `Plotted PDF to Documents/CAD MASTER/${filename}`
            : `Plotted Vector PDF "${res.fileName}".`
        );
      } else if (res.status === 'downloaded') {
        setPdfStatus(`Plotted & downloaded "${res.fileName}".`);
      } else if (res.status === 'error') {
        setPdfStatus(res.error);
      }
    } catch (err) {
      setPdfStatus(err instanceof Error ? err.message : 'Plot operation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSharePdf = async () => {
    const bytes = generateVectorPdf(doc, setup);
    const filename = buildPlotFilename('pdf');
    const res = await shareLocalFile(filename, { bytes, mimeType: 'application/pdf' });
    if (res.shared) {
      setPdfStatus(`Shared "${filename}"`);
    } else if (res.error) {
      setPdfStatus(res.error);
    }
  };

  // Scale ratio helpers: customScale is paper-mm per model unit (e.g. 1:100 => 0.01 => 1 mm = 100 unit)
  const scaleFactorMultiplier = setup.scaleUnit === 'inch' ? 25.4 : 1;
  const unitsPerPaperUnit =
    setup.customScale > 0
      ? Number((scaleFactorMultiplier / setup.customScale).toFixed(4))
      : 1;
  const matchedPreset = PLOT_SCALE_PRESETS.find(
    (p) => Math.abs(p.mmPerUnit - setup.customScale) < 1e-6
  );

  const modalTitle =
    previewOpen
      ? `Plot Preview - ${activeLayout?.name || 'Model'} (${setup.paperSize})`
      : initialMode === 'pagesetup'
        ? `Page Setup - ${activeLayout?.name || 'Model'}`
        : `Plot - ${activeLayout?.name || 'Model'}`;

  if (previewOpen) {
    return (
      <ModalShell title={modalTitle} onClose={onClose} width="max-w-4xl">
        <div className="space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#081323] border border-[#1b3456] rounded px-2.5 py-1.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPreviewZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                className="px-2 py-1 rounded bg-[#0e2036] hover:bg-[#132844] text-[#e2e8f0] border border-[#23416b] flex items-center gap-1"
              >
                <ZoomOut size={13} />
                Zoom Out
              </button>
              <button
                type="button"
                onClick={() => setPreviewZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
                className="px-2 py-1 rounded bg-[#0e2036] hover:bg-[#132844] text-[#e2e8f0] border border-[#23416b] flex items-center gap-1"
              >
                <ZoomIn size={13} />
                Zoom In
              </button>
              <button
                type="button"
                onClick={() => setPreviewZoom(1)}
                className="px-2 py-1 rounded bg-[#0e2036] hover:bg-[#132844] text-[#cbd5e1] border border-[#23416b]"
              >
                Fit ({Math.round(previewZoom * 100)}%)
              </button>
            </div>
            <div className="text-[11px] text-[#94a3b8] tabular-nums">
              {setup.paperSize} ({Math.round(dimsMm.w)} × {Math.round(dimsMm.h)} MM) ·{' '}
              {setup.orientation.toUpperCase()} ·{' '}
              {PLOT_STYLE_TABLE_OPTIONS.find((t) => t.id === (setup.plotStyleTable || 'acad'))?.label}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setPreviewOpen(false);
                  void executePlot();
                }}
                className="px-3 py-1 rounded bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0f172a] font-semibold flex items-center gap-1.5"
              >
                <Printer size={13} />
                Plot
              </button>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="px-3 py-1 rounded bg-[#132844] hover:bg-[#1a3558] text-white border border-[#23416b]"
              >
                Close Preview
              </button>
            </div>
          </div>

          <div className="bg-[#1a3558] border border-[#1b3456] rounded p-4 max-h-[62vh] overflow-auto flex items-center justify-center">
            <canvas
              ref={previewRef}
              style={{ transform: `scale(${previewZoom})`, transformOrigin: 'center center' }}
              className="bg-white shadow-2xl border border-[#132844] transition-transform"
            />
          </div>
        </div>
      </ModalShell>
    );
  }

  return (
    <ModalShell
      title={modalTitle}
      subtitle={`${doc.metadata.filename || 'Drawing1.dwg'} · ${isPaperLayout ? 'Paper Space' : 'Model Space'}`}
      onClose={onClose}
      width={showRightPane ? 'max-w-3xl' : 'max-w-lg'}
    >
      <div className="space-y-3 text-xs text-[#dce3ed]">
        <div className={`grid gap-3 ${showRightPane ? 'grid-cols-1 md:grid-cols-[1.28fr_0.92fr]' : 'grid-cols-1'}`}>
          {/* LEFT PANE: Page setup, Printer/plotter, Paper size, Copies, Plot area, Offset, Scale */}
          <div className="space-y-2.5">
            {/* 1. Page setup */}
            <fieldset className="border border-[#1b3456] rounded px-2.5 pt-1.5 pb-2 bg-[#081323]">
              <legend className="px-1 text-[11px] font-semibold text-[#cbd5e1]">Page setup</legend>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-[#94a3b8] w-11 shrink-0">Name:</span>
                <select
                  value={setup.savedSetupName || '<None>'}
                  onChange={(e) => handleSelectNamedSetup(e.target.value)}
                  className="flex-1 bg-[#071120] border border-[#1b3456] rounded px-2 py-1 text-white"
                >
                  <option value="<None>">&lt;None&gt;</option>
                  {savedSetupNames.map((nm) => (
                    <option key={nm} value={nm}>
                      {nm}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setShowAddSetup((v) => !v)}
                  className="px-2.5 py-1 rounded bg-[#0e2036] hover:bg-[#132844] border border-[#23416b] text-[#e2e8f0] shrink-0"
                >
                  Add...
                </button>
              </div>
              {showAddSetup && (
                <div className="mt-2 flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newSetupName}
                    onChange={(e) => setNewSetupName(e.target.value)}
                    placeholder="Preset name (e.g. A3-PDF-Mono)"
                    className="flex-1 bg-[#071120] border border-[#38bdf8]/60 rounded px-2 py-1 text-white"
                  />
                  <button
                    type="button"
                    onClick={handleSaveNamedSetup}
                    className="px-2.5 py-1 rounded bg-[#38bdf8] text-[#0f172a] font-semibold"
                  >
                    Save
                  </button>
                </div>
              )}
            </fieldset>

            {/* 2. Printer/plotter */}
            <fieldset className="border border-[#1b3456] rounded px-2.5 pt-1.5 pb-2 bg-[#081323] space-y-1.5">
              <legend className="px-1 text-[11px] font-semibold text-[#cbd5e1]">Printer/plotter</legend>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-[#94a3b8] w-11 shrink-0">Name:</span>
                <select
                  value={setup.plotterId || 'pdf_vector'}
                  onChange={(e) =>
                    setSetup((prev) => ({
                      ...prev,
                      plotterId: e.target.value as PlotterId,
                    }))
                  }
                  className="flex-1 bg-[#071120] border border-[#1b3456] rounded px-2 py-1 text-white"
                >
                  {PLOTTER_CONFIGS.map((cfg) => (
                    <option key={cfg.id} value={cfg.id}>
                      {cfg.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setShowPropertiesNote((v) => !v)}
                  className="px-2.5 py-1 rounded bg-[#0e2036] hover:bg-[#132844] border border-[#23416b] text-[#e2e8f0] shrink-0"
                >
                  Properties...
                </button>
              </div>

              <div className="grid grid-cols-[1fr_86px] gap-2 items-center pt-0.5">
                <div className="space-y-0.5 text-[11px] leading-snug">
                  <div className="flex gap-2">
                    <span className="text-[#94a3b8] w-16 shrink-0">Plotter:</span>
                    <span className="text-[#e2e8f0] truncate">{plotterInfo.plotter}</span>
                  </div>
                  <div className="flex gap-2">
                    <span className="text-[#94a3b8] w-16 shrink-0">Where:</span>
                    <span className="text-[#cbd5e1] truncate">{plotterInfo.where}</span>
                  </div>
                  <div className="flex gap-2">
                    <span className="text-[#94a3b8] w-16 shrink-0">Description:</span>
                    <span className="text-[#94a3b8] line-clamp-2">{plotterInfo.description}</span>
                  </div>
                  <label className="flex items-center gap-1.5 pt-1 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      disabled={!plotterInfo.supportsPlotToFile}
                      checked={Boolean(setup.plotToFile && plotterInfo.supportsPlotToFile)}
                      onChange={(e) => setSetup((prev) => ({ ...prev, plotToFile: e.target.checked }))}
                    />
                    <span className={!plotterInfo.supportsPlotToFile ? 'text-[#64748b]' : 'text-[#e2e8f0]'}>
                      Plot to file
                    </span>
                  </label>
                </div>

                {/* Live Paper Dimension Schematic matching AutoCAD Plot thumbnail */}
                <div
                  className="flex flex-col items-center justify-center bg-[#071120] border border-[#1b3456] rounded p-1.5 h-[84px]"
                  title={`Effective paper size: ${Math.round(dimsMm.w)} × ${Math.round(dimsMm.h)} mm`}
                >
                  <div className="text-[9.5px] font-mono-cad text-[#cbd5e1] tabular-nums mb-0.5">
                    {Math.round(dimsMm.w)} MM
                  </div>
                  <div className="flex items-center gap-1">
                    <div
                      className="border border-[#94a3b8] bg-[#0e2036]"
                      style={{
                        width: setup.orientation === 'landscape' ? 38 : 26,
                        height: setup.orientation === 'landscape' ? 26 : 38,
                        backgroundImage:
                          'repeating-linear-gradient(45deg, rgba(148,163,184,0.28) 0, rgba(148,163,184,0.28) 1px, transparent 1px, transparent 4px)',
                      }}
                    />
                    <span
                      className="text-[9px] font-mono-cad text-[#cbd5e1] tabular-nums"
                      style={{ writingMode: 'vertical-rl' }}
                    >
                      {Math.round(dimsMm.h)} MM
                    </span>
                  </div>
                </div>
              </div>

              {showPropertiesNote && (
                <div className="px-2 py-1 rounded bg-[#071120] border border-[#38bdf8]/30 text-[10.5px] text-[#7dd3fc]">
                  Driver: {plotterInfo.name} · Printable margins: 10 mm · Vector Precision: 0.01 pt · Transparency & Alpha ExtGState ready.
                </div>
              )}
            </fieldset>

            {/* 3. Paper size & Number of copies */}
            <div className="grid grid-cols-[1fr_110px] gap-2">
              <fieldset className="border border-[#1b3456] rounded px-2.5 pt-1 pb-2 bg-[#081323]">
                <legend className="px-1 text-[11px] font-semibold text-[#cbd5e1]">Paper size</legend>
                <select
                  value={setup.paperSize}
                  onChange={(e) =>
                    setSetup((prev) => ({ ...prev, paperSize: e.target.value as PaperSizeName }))
                  }
                  className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1 text-white"
                >
                  {PAPER_SIZE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </fieldset>
              <fieldset className="border border-[#1b3456] rounded px-2.5 pt-1 pb-2 bg-[#081323]">
                <legend className="px-1 text-[11px] font-semibold text-[#cbd5e1]">Number of copies</legend>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={setup.copies ?? 1}
                  onChange={(e) =>
                    setSetup((prev) => ({
                      ...prev,
                      copies: Math.max(1, Math.min(99, parseInt(e.target.value, 10) || 1)),
                    }))
                  }
                  className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1 text-white tabular-nums"
                />
              </fieldset>
            </div>

            {/* 4. Plot area & Offset vs Plot scale */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="space-y-2">
                <fieldset className="border border-[#1b3456] rounded px-2.5 pt-1 pb-2 bg-[#081323] space-y-1.5">
                  <legend className="px-1 text-[11px] font-semibold text-[#cbd5e1]">Plot area</legend>
                  <span className="text-[10.5px] text-[#94a3b8] block">What to plot:</span>
                  <select
                    value={setup.plotArea}
                    onChange={(e) =>
                      setSetup((prev) => ({
                        ...prev,
                        plotArea: e.target.value as PageSetup['plotArea'],
                      }))
                    }
                    className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1 text-white"
                  >
                    {isPaperLayout && <option value="layout">Layout</option>}
                    <option value="display">Display</option>
                    <option value="extents">Extents</option>
                    <option value="limits">Limits</option>
                    <option value="window">Window</option>
                  </select>
                  {setup.plotArea === 'window' && (
                    <div className="grid grid-cols-2 gap-1 pt-1 text-[10px]">
                      <input
                        type="number"
                        placeholder="Min X"
                        value={setup.windowMin?.x ?? 0}
                        onChange={(e) =>
                          setSetup((prev) => ({
                            ...prev,
                            windowMin: { x: parseFloat(e.target.value) || 0, y: prev.windowMin?.y ?? 0 },
                          }))
                        }
                        className="bg-[#071120] border border-[#1b3456] rounded px-1.5 py-0.5 text-white tabular-nums"
                      />
                      <input
                        type="number"
                        placeholder="Min Y"
                        value={setup.windowMin?.y ?? 0}
                        onChange={(e) =>
                          setSetup((prev) => ({
                            ...prev,
                            windowMin: { x: prev.windowMin?.x ?? 0, y: parseFloat(e.target.value) || 0 },
                          }))
                        }
                        className="bg-[#071120] border border-[#1b3456] rounded px-1.5 py-0.5 text-white tabular-nums"
                      />
                      <input
                        type="number"
                        placeholder="Max X"
                        value={setup.windowMax?.x ?? 1000}
                        onChange={(e) =>
                          setSetup((prev) => ({
                            ...prev,
                            windowMax: { x: parseFloat(e.target.value) || 0, y: prev.windowMax?.y ?? 1000 },
                          }))
                        }
                        className="bg-[#071120] border border-[#1b3456] rounded px-1.5 py-0.5 text-white tabular-nums"
                      />
                      <input
                        type="number"
                        placeholder="Max Y"
                        value={setup.windowMax?.y ?? 1000}
                        onChange={(e) =>
                          setSetup((prev) => ({
                            ...prev,
                            windowMax: { x: prev.windowMax?.x ?? 1000, y: parseFloat(e.target.value) || 0 },
                          }))
                        }
                        className="bg-[#071120] border border-[#1b3456] rounded px-1.5 py-0.5 text-white tabular-nums"
                      />
                    </div>
                  )}
                </fieldset>

                <fieldset className="border border-[#1b3456] rounded px-2.5 pt-1 pb-2 bg-[#081323] space-y-1.5">
                  <legend className="px-1 text-[11px] font-semibold text-[#cbd5e1]">
                    Plot offset (origin set to printable area)
                  </legend>
                  <div className="grid grid-cols-[16px_1fr_24px_1fr] items-center gap-1">
                    <span className="text-[#94a3b8]">X:</span>
                    <input
                      type="number"
                      step="1"
                      disabled={Boolean(setup.centerPlot)}
                      value={setup.offsetX ?? 0}
                      onChange={(e) =>
                        setSetup((prev) => ({ ...prev, offsetX: parseFloat(e.target.value) || 0 }))
                      }
                      className="w-full bg-[#071120] border border-[#1b3456] rounded px-1.5 py-0.5 text-white tabular-nums disabled:opacity-45"
                    />
                    <span className="text-[#94a3b8] text-[10.5px]">mm</span>
                    <label className="flex items-center gap-1 text-[10.5px] cursor-pointer whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={Boolean(setup.centerPlot)}
                        onChange={(e) =>
                          setSetup((prev) => ({ ...prev, centerPlot: e.target.checked }))
                        }
                      />
                      <span>Center the plot</span>
                    </label>
                  </div>
                  <div className="grid grid-cols-[16px_96px_24px] items-center gap-1">
                    <span className="text-[#94a3b8]">Y:</span>
                    <input
                      type="number"
                      step="1"
                      disabled={Boolean(setup.centerPlot)}
                      value={setup.offsetY ?? 0}
                      onChange={(e) =>
                        setSetup((prev) => ({ ...prev, offsetY: parseFloat(e.target.value) || 0 }))
                      }
                      className="w-full bg-[#071120] border border-[#1b3456] rounded px-1.5 py-0.5 text-white tabular-nums disabled:opacity-45"
                    />
                    <span className="text-[#94a3b8] text-[10.5px]">mm</span>
                  </div>
                </fieldset>
              </div>

              <fieldset className="border border-[#1b3456] rounded px-2.5 pt-1 pb-2 bg-[#081323] space-y-1.5">
                <legend className="px-1 text-[11px] font-semibold text-[#cbd5e1]">Plot scale</legend>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={setup.scaleMode === 'fit'}
                    onChange={(e) =>
                      setSetup((prev) => ({
                        ...prev,
                        scaleMode: e.target.checked ? 'fit' : 'custom',
                      }))
                    }
                  />
                  <span>Fit to paper</span>
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-[#94a3b8] w-10 shrink-0">Scale:</span>
                  <select
                    disabled={setup.scaleMode === 'fit'}
                    value={matchedPreset ? matchedPreset.label : 'Custom'}
                    onChange={(e) => {
                      const found = PLOT_SCALE_PRESETS.find((p) => p.label === e.target.value);
                      if (found) {
                        setSetup((prev) => ({
                          ...prev,
                          scaleMode: 'custom',
                          customScale: found.mmPerUnit,
                        }));
                      }
                    }}
                    className="flex-1 bg-[#071120] border border-[#1b3456] rounded px-2 py-1 text-white disabled:opacity-45"
                  >
                    {PLOT_SCALE_PRESETS.map((p) => (
                      <option key={p.label} value={p.label}>
                        {p.label}
                      </option>
                    ))}
                    {!matchedPreset && <option value="Custom">Custom</option>}
                  </select>
                </div>
                <div className="grid grid-cols-[1fr_70px] gap-1.5 items-center">
                  <input
                    type="number"
                    disabled
                    value={1}
                    className="bg-[#071120] border border-[#1b3456] rounded px-2 py-0.5 text-[#cbd5e1] tabular-nums opacity-75"
                  />
                  <select
                    disabled={setup.scaleMode === 'fit'}
                    value={setup.scaleUnit || 'mm'}
                    onChange={(e) =>
                      setSetup((prev) => ({
                        ...prev,
                        scaleUnit: e.target.value as 'mm' | 'inch',
                      }))
                    }
                    className="bg-[#071120] border border-[#1b3456] rounded px-1.5 py-0.5 text-white disabled:opacity-45"
                  >
                    <option value="mm">mm</option>
                    <option value="inch">inch</option>
                  </select>
                </div>
                <div className="grid grid-cols-[1fr_70px] gap-1.5 items-center">
                  <input
                    type="number"
                    step="1"
                    min={0.001}
                    disabled={setup.scaleMode === 'fit'}
                    value={unitsPerPaperUnit}
                    onChange={(e) => {
                      const unitsVal = Math.max(0.001, parseFloat(e.target.value) || 1);
                      setSetup((prev) => ({
                        ...prev,
                        scaleMode: 'custom',
                        customScale: scaleFactorMultiplier / unitsVal,
                      }));
                    }}
                    className="bg-[#071120] border border-[#1b3456] rounded px-2 py-0.5 text-white tabular-nums disabled:opacity-45"
                  />
                  <span className="text-[11px] text-[#94a3b8]">unit</span>
                </div>
                <label className="flex items-center gap-1.5 pt-0.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(setup.scaleLineweights)}
                    onChange={(e) =>
                      setSetup((prev) => ({ ...prev, scaleLineweights: e.target.checked }))
                    }
                  />
                  <span>Scale lineweights</span>
                </label>
              </fieldset>
            </div>
          </div>

          {/* RIGHT PANE: Plot style table, Shaded viewport options, Plot options, Drawing orientation + Mini Preview */}
          {showRightPane && (
            <div className="space-y-2">
              <fieldset className="border border-[#1b3456] rounded px-2.5 pt-1 pb-2 bg-[#081323]">
                <legend className="px-1 text-[11px] font-semibold text-[#cbd5e1]">
                  Plot style table (pen assignments)
                </legend>
                <select
                  value={setup.plotStyleTable || 'acad'}
                  onChange={(e) => {
                    const nextTable = e.target.value as PlotStyleTableId;
                    setSetup((prev) => ({
                      ...prev,
                      plotStyleTable: nextTable,
                      colorMode: nextTable === 'monochrome' ? 'monochrome' : 'color',
                    }));
                  }}
                  className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1 text-white"
                >
                  {PLOT_STYLE_TABLE_OPTIONS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
                <div className="mt-1.5 flex items-center justify-between gap-1.5">
                  <label className="cursor-pointer px-2 py-0.5 rounded border border-[#1b3456] bg-[#0a1728] hover:bg-[#132844] text-[10.5px] text-[#cbd5e1] whitespace-nowrap">
                    Load .CTB / .STB…
                    <input
                      type="file"
                      accept=".ctb,.stb,.json,.csv,.txt"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        try {
                          const parsed = await parseBinaryPlotStyleBuffer(await file.arrayBuffer(), file.name);
                          const count = Object.keys(parsed.pens).length;
                          if (count === 0) {
                            setPdfStatus(`No pen overrides found in ${file.name}.`);
                            return;
                          }
                          onUpdate?.((prev) => ({
                            ...prev,
                            customPlotStyles: {
                              ...(prev.customPlotStyles || {}),
                              [parsed.name]: parsed.pens,
                            },
                          }));
                          setSetup((prev) => ({
                            ...prev,
                            plotStyleFile: parsed.name,
                            plotWithStyles: true,
                          }));
                          setPdfStatus(`Loaded ${parsed.binary ? 'binary ' : ''}${parsed.name} (${count} pen rules).`);
                        } catch (err) {
                          setPdfStatus(err instanceof Error ? err.message : 'Failed to parse plot style.');
                        }
                      }}
                    />
                  </label>
                  {setup.plotStyleFile && (
                    <span className="text-[10px] font-mono-cad text-[#38bdf8] truncate max-w-[130px]" title={setup.plotStyleFile}>
                      {setup.plotStyleFile}
                    </span>
                  )}
                </div>
                {(() => {
                  const globalLib = loadGlobalPlotStyleLibrary();
                  const names = Object.keys(globalLib);
                  if (names.length === 0) return null;
                  return (
                    <div className="mt-1.5 flex flex-wrap items-center gap-1">
                      <span className="text-[9.5px] text-[#94a3b8]">Global:</span>
                      {names.map((presetName) => (
                        <button
                          key={presetName}
                          type="button"
                          onClick={() => {
                            const pens = globalLib[presetName];
                            onUpdate?.((prev) => ({
                              ...prev,
                              customPlotStyles: {
                                ...(prev.customPlotStyles || {}),
                                [presetName]: pens,
                              },
                            }));
                            setSetup((prev) => ({
                              ...prev,
                              plotStyleFile: presetName,
                              plotWithStyles: true,
                            }));
                            setPdfStatus(`Applied global plot style "${presetName}".`);
                          }}
                          className="px-1.5 py-0.5 rounded border border-[#1b3456] bg-[#0a1728] hover:bg-[#132844] text-[9.5px] text-[#38bdf8] truncate max-w-[120px]"
                          title={`Apply global preset "${presetName}"`}
                        >
                          {presetName}
                        </button>
                      ))}
                    </div>
                  );
                })()}
              </fieldset>

              <fieldset className="border border-[#1b3456] rounded px-2.5 pt-1 pb-2 bg-[#081323] space-y-1.5">
                <legend className="px-1 text-[11px] font-semibold text-[#cbd5e1]">
                  Shaded viewport options
                </legend>
                <div className="grid grid-cols-[72px_1fr] items-center gap-1.5">
                  <span className="text-[11px] text-[#94a3b8]">Shade plot:</span>
                  <select
                    value={setup.shadePlot || 'as_displayed'}
                    onChange={(e) =>
                      setSetup((prev) => ({ ...prev, shadePlot: e.target.value as ShadePlotMode }))
                    }
                    className="bg-[#071120] border border-[#1b3456] rounded px-2 py-0.5 text-white"
                  >
                    <option value="as_displayed">As displayed</option>
                    <option value="wireframe">Wireframe</option>
                    <option value="hidden">Hidden</option>
                    <option value="rendered">Rendered</option>
                  </select>
                  <span className="text-[11px] text-[#94a3b8]">Quality:</span>
                  <select
                    value={setup.quality || 'normal'}
                    onChange={(e) =>
                      setSetup((prev) => ({ ...prev, quality: e.target.value as PlotQuality }))
                    }
                    className="bg-[#071120] border border-[#1b3456] rounded px-2 py-0.5 text-white"
                  >
                    <option value="draft">Draft</option>
                    <option value="normal">Normal</option>
                    <option value="presentation">Presentation</option>
                    <option value="maximum">Maximum</option>
                  </select>
                  <span className="text-[11px] text-[#94a3b8]">DPI:</span>
                  <input
                    type="number"
                    min={72}
                    max={1200}
                    step={50}
                    value={setup.dpi ?? 300}
                    onChange={(e) =>
                      setSetup((prev) => ({
                        ...prev,
                        dpi: Math.max(72, Math.min(1200, parseInt(e.target.value, 10) || 300)),
                      }))
                    }
                    className="bg-[#071120] border border-[#1b3456] rounded px-2 py-0.5 text-white tabular-nums"
                  />
                </div>
              </fieldset>

              <fieldset className="border border-[#1b3456] rounded px-2.5 pt-1 pb-2 bg-[#081323] space-y-1 text-[11px]">
                <legend className="px-1 text-[11px] font-semibold text-[#cbd5e1]">Plot options</legend>
                {[
                  { key: 'plotInBackground' as const, label: 'Plot in background' },
                  { key: 'useLineweights' as const, label: 'Plot object lineweights' },
                  { key: 'plotTransparency' as const, label: 'Plot transparency' },
                  { key: 'plotWithStyles' as const, label: 'Plot with plot styles' },
                  { key: 'plotPaperspaceLast' as const, label: 'Plot paperspace last' },
                  { key: 'hidePaperspaceObjects' as const, label: 'Hide paperspace objects' },
                  { key: 'plotStampOn' as const, label: 'Plot stamp on' },
                  { key: 'saveChangesToLayout' as const, label: 'Save changes to layout' },
                  { key: 'batchAllLayouts' as const, label: 'Batch plot all Paper Layouts' },
                ].map((opt) => (
                  <label key={opt.key} className="flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={Boolean(setup[opt.key])}
                      onChange={(e) =>
                        setSetup((prev) => ({ ...prev, [opt.key]: e.target.checked }))
                      }
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </fieldset>

              <fieldset className="border border-[#1b3456] rounded px-2.5 pt-1 pb-2 bg-[#081323]">
                <legend className="px-1 text-[11px] font-semibold text-[#cbd5e1]">Drawing orientation</legend>
                <div className="flex items-center justify-between gap-2">
                  <div className="space-y-1">
                    {(['portrait', 'landscape'] as const).map((o) => (
                      <label key={o} className="flex items-center gap-1.5 cursor-pointer capitalize">
                        <input
                          type="radio"
                          name="cad_plot_orientation"
                          checked={setup.orientation === o}
                          onChange={() => setSetup((prev) => ({ ...prev, orientation: o }))}
                        />
                        <span>{o}</span>
                      </label>
                    ))}
                    <label className="flex items-center gap-1.5 cursor-pointer pt-0.5">
                      <input
                        type="checkbox"
                        checked={Boolean(setup.plotUpsideDown)}
                        onChange={(e) =>
                          setSetup((prev) => ({ ...prev, plotUpsideDown: e.target.checked }))
                        }
                      />
                      <span>Plot upside-down</span>
                    </label>
                  </div>

                  {/* Classic AutoCAD 'A' Orientation Schematic */}
                  <div
                    className="w-14 h-12 bg-[#071120] border border-[#1b3456] rounded flex items-center justify-center shrink-0"
                    title="Orientation preview"
                  >
                    <div
                      className="border border-[#60a5fa] bg-white flex items-center justify-center text-[#2563eb] font-bold text-sm leading-none transition-transform"
                      style={{
                        width: setup.orientation === 'landscape' ? 32 : 22,
                        height: setup.orientation === 'landscape' ? 22 : 32,
                        transform: setup.plotUpsideDown ? 'rotate(180deg)' : undefined,
                      }}
                    >
                      A
                    </div>
                  </div>
                </div>
              </fieldset>

              {/* Compact Live Sheet Thumbnail Preview */}
              <div className="flex items-center gap-2 bg-[#071120] border border-[#1b3456] rounded p-1.5">
                <canvas
                  ref={previewRef}
                  className="w-[104px] h-[72px] rounded-xs border border-[#1b3456] bg-white shrink-0 object-contain"
                />
                <div className="text-[10.5px] text-[#94a3b8] leading-snug">
                  <div className="font-semibold text-[#e2e8f0]">{activeLayout?.name || 'Model'}</div>
                  <div>{setup.paperSize} · {setup.orientation}</div>
                  <div>{setup.scaleMode === 'fit' ? 'Fit to paper' : `1:${Math.round(1 / Math.max(1e-6, setup.customScale))}`}</div>
                </div>
              </div>
            </div>
          )}
        </div>

        {!showRightPane && (
          <canvas ref={previewRef} className="hidden" />
        )}

        {pdfStatus && (
          <div className="px-2.5 py-1.5 rounded bg-[#0f2936] border border-[#0284c7]/40 text-[11px] text-[#7dd3fc]">
            {pdfStatus}
          </div>
        )}

        {/* Footer Action Bar matching AutoCAD Plot Dialog */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#1b3456]">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="px-3 py-1.5 rounded bg-[#0e2036] hover:bg-[#132844] text-[#e2e8f0] border border-[#23416b] flex items-center gap-1.5"
            >
              <Eye size={13} />
              Preview...
            </button>
            <button
              type="button"
              onClick={handleSharePdf}
              title="Share Vector PDF"
              className="px-2.5 py-1.5 rounded bg-[#0e2036] hover:bg-[#132844] text-[#7dd3fc] border border-[#38bdf8]/35 flex items-center gap-1"
            >
              <Share2 size={13} />
              Share
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => applyChangesToLayout(false)}
              className="px-3 py-1.5 rounded bg-[#0e2036] hover:bg-[#132844] text-[#e2e8f0] border border-[#23416b]"
            >
              Apply to Layout
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void executePlot()}
              className="px-4 py-1.5 rounded bg-[#38bdf8] hover:bg-[#7dd3fc] disabled:opacity-50 text-[#0f172a] font-semibold flex items-center gap-1.5 transition-colors"
            >
              {setup.plotterId === 'browser_print' ? <Printer size={13} /> : <Download size={13} />}
              {busy ? 'Plotting...' : 'OK'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded bg-[#0e2036] hover:bg-[#132844] text-[#cbd5e1] border border-[#23416b]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => setShowRightPane((v) => !v)}
              title={showRightPane ? 'Collapse More Options' : 'Expand More Options'}
              aria-label={showRightPane ? 'Collapse More Options' : 'Expand More Options'}
              className="w-7 h-7 rounded bg-[#0e2036] hover:bg-[#132844] text-[#cbd5e1] border border-[#23416b] flex items-center justify-center"
            >
              {showRightPane ? <ChevronLeft size={14} /> : <ChevronRight size={14} />}
            </button>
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
  workspacePreset?: 'drafting' | 'classic' | 'modeling3d' | 'world3d';
  onChangeWorkspacePreset?: (preset: 'drafting' | 'classic' | 'modeling3d' | 'world3d') => void;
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
  onSaveModelWorkspaceBg?: (hex: string | null) => void;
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
  onSaveModelWorkspaceBg,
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
    selectionCycling: doc.settings.selectionCycling !== false,
    lassoSelect: Boolean(doc.settings.lassoSelect),
    selectionPreview: doc.settings.selectionPreview !== false,
    selectionPreviewMode: doc.settings.selectionPreviewMode ?? (doc.settings.selectionPreview === false ? 0 : 3),
    pickFirst: doc.settings.pickFirst !== false,
    pickAdd: doc.settings.pickAdd ?? (multiSelectMode ? 2 : 0),
    pickAuto: doc.settings.pickAuto !== false,
    pickDrag: doc.settings.pickDrag ?? 2,
    dragMoveSelected: Boolean(doc.settings.dragMoveSelected),
    selectSimilarSettings: normalizeSelectSimilarSettings(doc.settings.selectSimilarSettings),
  }));
  const [draftPreset, setDraftPreset] = useState<'drafting' | 'classic' | 'modeling3d' | 'world3d'>(workspacePreset);
  const [draftFileTabs, setDraftFileTabs] = useState<boolean>(showFileTabs);
  const [draftLayoutTabs, setDraftLayoutTabs] = useState<boolean>(showLayoutTabs);
  const [draftMultiSelect, setDraftMultiSelect] = useState<boolean>(
    (doc.settings.pickAdd ?? (multiSelectMode ? 2 : 0)) !== 0
  );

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
    const resolvedPickAdd: PickAddMode = draftMultiSelect ? (draftSettings.pickAdd === 1 ? 1 : 2) : 0;
    const resolvedPreviewMode: SelectionPreviewMode =
      draftSettings.selectionPreviewMode ?? (draftSettings.selectionPreview === false ? 0 : 3);
    onUpdate((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...draftSettings,
        pickAdd: resolvedPickAdd,
        selectionPreviewMode: resolvedPreviewMode,
        selectionPreview: resolvedPreviewMode !== 0,
        osnapModes: { ...draftSettings.osnapModes },
        selectSimilarSettings: normalizeSelectSimilarSettings(draftSettings.selectSimilarSettings),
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
    if (onSaveModelWorkspaceBg && draftSettings.backgroundColor !== doc.settings.backgroundColor) {
      onSaveModelWorkspaceBg(
        draftSettings.backgroundColor.toLowerCase() === '#02060c'
          ? null
          : draftSettings.backgroundColor
      );
    }
  };

  const pickboxPx = Math.max(4, Math.min(24, draftSettings.pickboxSize ?? 10));
  const gripPx = Math.max(4, Math.min(18, draftSettings.gripSize ?? 8));
  const tabs: OptionsTab[] = ['Files', 'Display', 'Open and Save', 'Drafting', 'Selection'];

  return (
    <ModalShell title="Options — AutoCAD Workspace & Drafting" onClose={onClose} width="max-w-2xl">
      <div className="space-y-3 text-xs text-[#cbd5e1]">
        {/* Current Profile Header */}
        <div className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[#081323] border border-[#1b3456] text-[11px]">
          <span className="text-[#94a3b8]">
            Active Drawing: <strong className="text-white">{doc.metadata.filename}</strong>
          </span>
          <span className="text-[#38bdf8] font-mono-cad">
            Profile:{' '}
            {draftPreset === 'world3d'
              ? '3D World (Civil 3D)'
              : draftPreset === 'modeling3d'
                ? '3D Modeling'
                : draftPreset === 'drafting'
                  ? 'Drafting & Annotation'
                  : 'CAD Classic'}
          </span>
        </div>

        {/* AutoCAD Options Horizontal Tabs */}
        <div className="flex items-center gap-0.5 border-b border-[#1b3456] overflow-x-auto cad-scroll">
          {tabs.map((tab) => {
            const active = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`px-3 py-1.5 text-[11.5px] font-medium rounded-t border border-b-0 transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#132844] border-[#23416b] text-white'
                    : 'bg-[#0a1728] border-transparent text-[#94a3b8] hover:text-[#e2e8f0]'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="min-h-[290px] bg-[#0a1728] border border-[#1b3456] rounded p-3.5">
          {activeTab === 'Files' && (
            <div className="space-y-3">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[#94a3b8]">
                Search Paths, File Target &amp; Workspace Support
              </div>
              <div className="space-y-2 bg-[#081323] border border-[#1b3456] rounded p-3">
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
                    className="px-3 py-1.5 rounded bg-[#0e2036] hover:bg-[#132844] border border-[#23416b] text-[#e2e8f0]"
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
                    className="px-3 py-1.5 rounded bg-[#0e2036] hover:bg-[#132844] border border-[#23416b] text-[#e2e8f0]"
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
                    className="px-3 py-1.5 rounded bg-[#0e2036] hover:bg-[#132844] border border-[#23416b] text-[#e2e8f0]"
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
                <div className="border border-[#1b3456] rounded p-2.5 space-y-2 bg-[#081323]">
                  <div className="text-[11px] font-semibold text-[#94a3b8]">Window Elements</div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftPreset !== 'classic'}
                      onChange={(e) => setDraftPreset(e.target.checked ? 'drafting' : 'classic')}
                    />
                    <span>Show AutoCAD Ribbon (Drafting &amp; 3D Modeling)</span>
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

                <div className="border border-[#1b3456] rounded p-2.5 space-y-2 bg-[#081323]">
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
                <div className="border border-[#1b3456] rounded p-2.5 space-y-2.5 bg-[#081323]">
                  <div className="text-[11px] font-semibold text-[#94a3b8]">Colors &amp; Crosshair Size</div>
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="Model Space BG">
                      <input
                        type="color"
                        value={draftSettings.backgroundColor}
                        onChange={(e) => patchDraft({ backgroundColor: e.target.value })}
                        className="w-full h-7 bg-[#071120] border border-[#1b3456] rounded cursor-pointer"
                      />
                    </Field>
                    <Field label="Crosshair Color">
                      <input
                        type="color"
                        value={draftSettings.crosshairColor}
                        onChange={(e) => patchDraft({ crosshairColor: e.target.value })}
                        className="w-full h-7 bg-[#071120] border border-[#1b3456] rounded cursor-pointer"
                      />
                    </Field>
                    <Field label="Layout Backdrop BG">
                      <input
                        type="color"
                        value={draftSettings.paperBackgroundColor || '#2b303a'}
                        onChange={(e) => patchDraft({ paperBackgroundColor: e.target.value })}
                        className="w-full h-7 bg-[#071120] border border-[#1b3456] rounded cursor-pointer"
                      />
                    </Field>
                    <Field label="Paper Sheet Color">
                      <input
                        type="color"
                        value={draftSettings.paperSheetColor || '#ffffff'}
                        onChange={(e) => patchDraft({ paperSheetColor: e.target.value })}
                        className="w-full h-7 bg-[#071120] border border-[#1b3456] rounded cursor-pointer"
                      />
                    </Field>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        patchDraft({
                          backgroundColor: '#02060c',
                          crosshairColor: '#ffffff',
                          paperBackgroundColor: '#040a12',
                          paperSheetColor: '#ffffff',
                        })
                      }
                      className="px-2 py-1 rounded bg-[#0e2036] border border-[#23416b] text-[10.5px] hover:text-white"
                    >
                      Default Dark
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        patchDraft({
                          backgroundColor: '#000000',
                          crosshairColor: '#ffffff',
                          paperBackgroundColor: '#2b303a',
                          paperSheetColor: '#ffffff',
                        })
                      }
                      className="px-2 py-1 rounded bg-[#0e2036] border border-[#23416b] text-[10.5px] hover:text-white"
                    >
                      AutoCAD Classic
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        patchDraft({
                          backgroundColor: '#1b2029',
                          crosshairColor: '#e2e8f0',
                          paperBackgroundColor: '#202632',
                          paperSheetColor: '#ffffff',
                        })
                      }
                      className="px-2 py-1 rounded bg-[#0e2036] border border-[#23416b] text-[10.5px] hover:text-white"
                    >
                      Dark Slate
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        patchDraft({
                          backgroundColor: '#000000',
                          crosshairColor: '#ffffff',
                          paperBackgroundColor: '#11151d',
                          paperSheetColor: '#1a202c',
                        })
                      }
                      className="px-2 py-1 rounded bg-[#0e2036] border border-[#23416b] text-[10.5px] hover:text-white"
                    >
                      Dark Sheet
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        patchDraft({
                          backgroundColor: '#f8fafc',
                          crosshairColor: '#0f172a',
                          paperBackgroundColor: '#cbd5e1',
                          paperSheetColor: '#ffffff',
                        })
                      }
                      className="px-2 py-1 rounded bg-[#0e2036] border border-[#23416b] text-[10.5px] hover:text-white"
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
                        className="w-14 px-1.5 py-0.5 rounded bg-[#071120] border border-[#1b3456] text-white font-mono-cad text-right"
                      />
                    </div>
                  </Field>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'Open and Save' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="border border-[#1b3456] rounded p-3 space-y-2.5 bg-[#081323]">
                <div className="text-[11px] font-semibold text-[#94a3b8]">File Save Behavior</div>
                <p className="text-[11px] text-[#94a3b8] leading-relaxed">
                  CAD MASTER links your drawing directly to the file chosen in <strong>Save</strong> or <strong>Save As</strong>. Pressing <strong>Ctrl+S</strong> overwrites that exact file cleanly in-place without prompting or duplicating files.
                </p>
                <div className="px-2.5 py-2 rounded bg-[#071120] border border-[#1b3456] text-[11px]">
                  <span className="text-[#94a3b8] block">Current Linked Target:</span>
                  <span className="font-mono-cad text-[#38bdf8] break-all">
                    {linkedFileLabel || 'Unlinked drawing (first Ctrl+S opens folder picker)'}
                  </span>
                </div>
              </div>

              <div className="border border-[#1b3456] rounded p-3 space-y-2.5 bg-[#081323]">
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
              <div className="border border-[#1b3456] rounded p-2.5 space-y-2 bg-[#081323]">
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

              <div className="border border-[#1b3456] rounded p-2.5 space-y-2.5 bg-[#081323]">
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
                      className="w-full px-1.5 py-1 rounded bg-[#071120] border border-[#1b3456] text-white font-mono-cad"
                    />
                  </Field>
                  <Field label="Snap Step">
                    <input
                      type="number"
                      min={1}
                      value={draftSettings.snapSpacing}
                      onChange={(e) => patchDraft({ snapSpacing: Math.max(1, Number(e.target.value) || 10) })}
                      className="w-full px-1.5 py-1 rounded bg-[#071120] border border-[#1b3456] text-white font-mono-cad"
                    />
                  </Field>
                  <Field label="Polar °">
                    <select
                      value={draftSettings.polarAngle}
                      onChange={(e) => patchDraft({ polarAngle: Number(e.target.value) })}
                      className="w-full px-1.5 py-1 rounded bg-[#071120] border border-[#1b3456] text-white font-mono-cad"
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
              {/* Pickbox size & AutoCAD Selection Modes */}
              <div className="border border-[#1b3456] rounded p-2.5 space-y-2.5 bg-[#081323]">
                <div className="text-[11px] font-semibold text-[#94a3b8]">Pickbox size</div>
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 bg-black border border-[#2c5286] flex items-center justify-center shrink-0">
                    <div
                      style={{ width: pickboxPx, height: pickboxPx }}
                      className="border border-white"
                    />
                  </div>
                  <div className="flex-1 space-y-1">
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

                <div className="pt-2 border-t border-[#1b3456] space-y-1.5">
                  <div className="text-[11px] font-semibold text-[#94a3b8]">Selection modes (AutoCAD System Vars)</div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftSettings.pickFirst !== false}
                      onChange={(e) => patchDraft({ pickFirst: e.target.checked })}
                    />
                    <span>Noun/verb selection (PICKFIRST)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!draftMultiSelect}
                      onChange={(e) => {
                        const shiftAdds = e.target.checked;
                        setDraftMultiSelect(!shiftAdds);
                        patchDraft({ pickAdd: shiftAdds ? 0 : 2 });
                      }}
                    />
                    <span>Use Shift to add to selection (PICKADD=0)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftSettings.pickAuto !== false}
                      onChange={(e) => patchDraft({ pickAuto: e.target.checked })}
                    />
                    <span>Implied windowing on empty click (PICKAUTO)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftSettings.selectionCycling !== false}
                      onChange={(e) => patchDraft({ selectionCycling: e.target.checked })}
                    />
                    <span>Selection Cycling (overlapping object picker)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(draftSettings.lassoSelect)}
                      onChange={(e) => patchDraft({ lassoSelect: e.target.checked })}
                    />
                    <span>Press-and-drag Freehand Lasso (Space flips Box/Lasso)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(draftSettings.dragMoveSelected)}
                      onChange={(e) => patchDraft({ dragMoveSelected: e.target.checked })}
                    />
                    <span>Click-and-drag selected object body to move</span>
                  </label>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <Field label="Box Drag (PICKDRAG)">
                      <select
                        value={draftSettings.pickDrag ?? 2}
                        onChange={(e) => patchDraft({ pickDrag: Number(e.target.value) as PickDragMode })}
                        className="w-full bg-[#071120] border border-[#1b3456] rounded px-1.5 py-1 text-white text-[11px]"
                      >
                        <option value={2}>Hybrid (Click or Drag)</option>
                        <option value={0}>2-Click Only</option>
                        <option value={1}>Press-and-Drag</option>
                      </select>
                    </Field>
                    <Field label="Preview (SELECTIONPREVIEW)">
                      <select
                        value={draftSettings.selectionPreviewMode ?? (draftSettings.selectionPreview === false ? 0 : 3)}
                        onChange={(e) => {
                          const m = Number(e.target.value) as SelectionPreviewMode;
                          patchDraft({ selectionPreviewMode: m, selectionPreview: m !== 0 });
                        }}
                        className="w-full bg-[#071120] border border-[#1b3456] rounded px-1.5 py-1 text-white text-[11px]"
                      >
                        <option value={3}>Always (Idle + Cmd)</option>
                        <option value={1}>When no command</option>
                        <option value={2}>When cmd active</option>
                        <option value={0}>Off</option>
                      </select>
                    </Field>
                  </div>
                </div>
              </div>

              {/* Grip size & SELECTSIMILAR Criteria */}
              <div className="border border-[#1b3456] rounded p-2.5 space-y-2.5 bg-[#081323]">
                <div className="text-[11px] font-semibold text-[#94a3b8]">Grip size</div>
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 bg-black border border-[#2c5286] flex items-center justify-center shrink-0">
                    <div
                      style={{ width: gripPx, height: gripPx }}
                      className="bg-[#2563eb] border border-white/80"
                    />
                  </div>
                  <div className="flex-1 space-y-1">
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

                <div className="pt-2 border-t border-[#1b3456] space-y-1.5">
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
                      className="w-full h-7 bg-[#071120] border border-[#1b3456] rounded cursor-pointer"
                    />
                  </Field>
                </div>

                <div className="pt-2 border-t border-[#1b3456] space-y-1.5">
                  <div className="text-[11px] font-semibold text-[#94a3b8]">SELECTSIMILAR Matching Criteria</div>
                  <div className="grid grid-cols-2 gap-1 text-[11px]">
                    {(
                      [
                        { key: 'layer', label: 'Layer' },
                        { key: 'color', label: 'Color' },
                        { key: 'linetype', label: 'Linetype' },
                        { key: 'lineweight', label: 'Lineweight' },
                        { key: 'linetypeScale', label: 'Linetype scale' },
                        { key: 'objectStyle', label: 'Object style / Block' },
                      ] as const
                    ).map((item) => {
                      const sim = draftSettings.selectSimilarSettings || DEFAULT_SELECT_SIMILAR_SETTINGS;
                      return (
                        <label key={item.key} className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(sim[item.key])}
                            onChange={(e) =>
                              patchDraft({
                                selectSimilarSettings: {
                                  ...sim,
                                  [item.key]: e.target.checked,
                                },
                              })
                            }
                          />
                          <span>{item.label}</span>
                        </label>
                      );
                    })}
                  </div>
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
                className="px-3 py-1.5 rounded bg-[#0e2036] border border-[#1b3456] text-[#cbd5e1] hover:text-white"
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
              className="px-3.5 py-1.5 rounded bg-[#0e2036] border border-[#1b3456] text-[#cbd5e1] hover:text-white"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={applyChanges}
              className="px-3.5 py-1.5 rounded bg-[#0e2036] border border-[#1b3456] text-[#cbd5e1] hover:text-white"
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
  onLoadTemplate: (key: 'dwg' | 'building' | 'blank' | 'fps_in' | 'fps_ft' | 'flange' | 'railway') => void;
  onLoadRecent: (filename: string) => void;
  onDeleteRecent?: (filename: string) => void;
  onBrowseComputer?: () => void;
  onClose: () => void;
}> = ({ recentFiles, onLoadTemplate, onLoadRecent, onDeleteRecent, onBrowseComputer, onClose }) => {
  const templates = [
    {
      key: 'dwg' as const,
      title: 'Blank .DWG Drawing (SI Model Space)',
      desc: 'Start immediately in Model Space with a clean Metric .DWG workspace and SI + FPS blocks.',
    },
    {
      key: 'building' as const,
      title: 'Architectural Ground Floor Plan (SI · mm)',
      desc: 'Structural grid, 250mm RC walls, doors, windows, columns, hatches, and associative dims.',
    },
    {
      key: 'blank' as const,
      title: 'Blank Metric SI Template (mm)',
      desc: 'Clean architectural/engineering layers, ISO-25 dimstyle, and A3 Layout sheets.',
    },
    {
      key: 'fps_in' as const,
      title: 'Blank Imperial FPS — Arch (in / ft-in)',
      desc: 'US Architectural ft-in formatting, 1/16" precision, 12" grid, Imperial-Arch dims, and Arch D sheets.',
    },
    {
      key: 'fps_ft' as const,
      title: 'Blank Imperial FPS — Civil (ft)',
      desc: 'Engineering feet-inches formatting, 5 ft grid, Imperial-Eng dims, and AREMA/Civil site blocks.',
    },
    {
      key: 'flange' as const,
      title: 'Mechanical Flange & Bolt Circle (SI · mm)',
      desc: 'Precision concentric bores, 6-bolt PCD array, centerlines, and diameter callouts.',
    },
    {
      key: 'railway' as const,
      title: 'Railway 1676mm Broad Gauge Turnout (SI · m)',
      desc: 'Double-rail MLine track geometry, centerline alignment, and 1-in-12 turnout curve.',
    },
  ];

  return (
    <ModalShell title="New Drawing Templates & Local Storage Files" onClose={onClose} width="max-w-xl">
      <div className="space-y-4 text-xs">
        <div>
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="text-[11px] font-semibold text-[#94a3b8]">ENGINEERING TEMPLATES</div>
            {onBrowseComputer && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onBrowseComputer();
                }}
                className="px-2.5 py-1 rounded bg-[#0e2036] hover:bg-[#132844] border border-[#38bdf8]/50 text-[#38bdf8] text-[11px] font-medium flex items-center gap-1"
              >
                <FolderOpen size={12} />
                Browse Computer (.DWT / .DXF / .DWG)...
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {templates.map((t) => (
              <button
                key={t.key}
                onClick={() => {
                  onLoadTemplate(t.key);
                  onClose();
                }}
                className="text-left p-2.5 rounded bg-[#0a1728] hover:bg-[#0e2036] border border-[#1b3456] hover:border-[#38bdf8] transition-colors space-y-1"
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
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-[#0a1728] hover:bg-[#0e2036] border border-[#1b3456]"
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
                        className="p-1 rounded text-[#94a3b8] hover:text-[#f87171] hover:bg-[#132844]"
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

      <div className="p-2.5 rounded bg-[#081323] border border-[#1b3456] space-y-1.5">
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
          className="py-2 px-3 bg-[#132844] hover:bg-[#1a3558] text-[#38bdf8] border border-[#38bdf8]/40 rounded font-medium transition-colors"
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
          className="py-1.5 px-2 bg-[#0a1728] hover:bg-[#132844] border border-[#1b3456] rounded text-[#e2e8f0]"
        >
          Export .DXF
        </button>
        <button
          onClick={() => {
            onExportSvg();
            onClose();
          }}
          className="py-1.5 px-2 bg-[#0a1728] hover:bg-[#132844] border border-[#1b3456] rounded text-[#e2e8f0]"
        >
          Export .SVG
        </button>
        <button
          onClick={() => {
            onExportPng();
            onClose();
          }}
          className="py-1.5 px-2 bg-[#0a1728] hover:bg-[#132844] border border-[#1b3456] rounded text-[#e2e8f0]"
        >
          Export .PNG
        </button>
        <button
          onClick={() => {
            onExportNative();
            onClose();
          }}
          className="py-1.5 px-2 bg-[#0a1728] hover:bg-[#132844] border border-[#1b3456] rounded text-[#e2e8f0]"
        >
          Save .CADMASTER
        </button>
      </div>
    </div>
  </ModalShell>
);

export type SaveAsFormat =
  | 'dwg_2018'
  | 'dwg_2013'
  | 'dwg_2010'
  | 'dwg_2007'
  | 'dwg_2004'
  | 'dwg_2000'
  | 'dwg_r14'
  | 'dwg'
  | 'dxf_2018'
  | 'dxf_2013'
  | 'dxf_2010'
  | 'dxf_2007'
  | 'dxf_2004'
  | 'dxf_2000'
  | 'dxf_r12'
  | 'dwt'
  | 'dws'
  | 'cmd'
  | 'cadmaster'
  | 'json'
  | 'pdf'
  | 'svg'
  | 'png'
  | 'local'
  | 'dxf';

export interface SaveAsOptions {
  background: 'dark' | 'light';
  paperSize: PaperSizeName;
  orientation: 'landscape' | 'portrait';
  colorMode: 'color' | 'monochrome';
  alsoSaveWorkspace: boolean;
  destination: 'disk' | 'workspace';
}

export const SAVE_AS_FORMAT_LIST: Array<{
  id: SaveAsFormat;
  ext: string;
  label: string;
  desc: string;
  group: 'dwg' | 'dxf' | 'cad' | 'export' | 'cache';
}> = [
  {
    id: 'dwg_2018',
    ext: '.dwg',
    label: 'AutoCAD 2018 Drawing (*.dwg)',
    desc: 'Saves with .dwg extension (AC1032 drawing schema, full round-trip in CAD MASTER; use .dxf for desktop AutoCAD).',
    group: 'dwg',
  },
  {
    id: 'dwg_2013',
    ext: '.dwg',
    label: 'AutoCAD 2013/LT2013 Drawing (*.dwg)',
    desc: 'Saves with .dwg extension (AC1027 drawing schema, full round-trip in CAD MASTER).',
    group: 'dwg',
  },
  {
    id: 'dwg_2010',
    ext: '.dwg',
    label: 'AutoCAD 2010/LT2010 Drawing (*.dwg)',
    desc: 'Saves with .dwg extension (AC1024 drawing schema).',
    group: 'dwg',
  },
  {
    id: 'dwg_2007',
    ext: '.dwg',
    label: 'AutoCAD 2007/LT2007 Drawing (*.dwg)',
    desc: 'Saves with .dwg extension (AC1021 drawing schema).',
    group: 'dwg',
  },
  {
    id: 'dwg_2004',
    ext: '.dwg',
    label: 'AutoCAD 2004/LT2004 Drawing (*.dwg)',
    desc: 'Saves with .dwg extension (AC1018 drawing schema).',
    group: 'dwg',
  },
  {
    id: 'dwg_2000',
    ext: '.dwg',
    label: 'AutoCAD 2000/LT2000 Drawing (*.dwg)',
    desc: 'Saves with .dwg extension (AC1015 drawing schema).',
    group: 'dwg',
  },
  {
    id: 'dwg_r14',
    ext: '.dwg',
    label: 'AutoCAD R14/LT98/LT97 Drawing (*.dwg)',
    desc: 'Saves with .dwg extension (AC1014 legacy drawing schema).',
    group: 'dwg',
  },
  {
    id: 'dws',
    ext: '.dws',
    label: 'AutoCAD Drawing Standards (*.dws)',
    desc: 'Exports layer definitions, colors, linetypes, styles & unit standards.',
    group: 'dxf',
  },
  {
    id: 'dwt',
    ext: '.dwt',
    label: 'AutoCAD Drawing Template (*.dwt)',
    desc: 'Saves reusable drawing template with layers, blocks, dimStyles, units & layout setup.',
    group: 'dxf',
  },
  {
    id: 'dxf_2018',
    ext: '.dxf',
    label: 'AutoCAD 2018 DXF (*.dxf)',
    desc: 'Latest AutoCAD AC1032 ASCII DXF — full layers, blocks, hatches, dimensions & splines.',
    group: 'dxf',
  },
  {
    id: 'dxf_2013',
    ext: '.dxf',
    label: 'AutoCAD 2013/LT2013 DXF (*.dxf)',
    desc: 'AutoCAD AC1027 DXF format for AutoCAD 2013–2017 & Civil 3D.',
    group: 'dxf',
  },
  {
    id: 'dxf_2010',
    ext: '.dxf',
    label: 'AutoCAD 2010/LT2010 DXF (*.dxf)',
    desc: 'AutoCAD AC1024 DXF format for AutoCAD 2010–2012.',
    group: 'dxf',
  },
  {
    id: 'dxf_2007',
    ext: '.dxf',
    label: 'AutoCAD 2007/LT2007 DXF (*.dxf)',
    desc: 'Widely supported AutoCAD AC1021 DXF format.',
    group: 'dxf',
  },
  {
    id: 'dxf_2004',
    ext: '.dxf',
    label: 'AutoCAD 2004/LT2004 DXF (*.dxf)',
    desc: 'AutoCAD AC1018 DXF format.',
    group: 'dxf',
  },
  {
    id: 'dxf_2000',
    ext: '.dxf',
    label: 'AutoCAD 2000/LT2000 DXF (*.dxf)',
    desc: 'Classic AutoCAD AC1015 DXF format for legacy CAD & CAM/CNC workflows.',
    group: 'dxf',
  },
  {
    id: 'dxf_r12',
    ext: '.dxf',
    label: 'AutoCAD R12/LT2 DXF (*.dxf)',
    desc: 'Legacy AC1009 DXF (uses classic POLYLINE/VERTEX for maximum CNC & legacy compatibility).',
    group: 'dxf',
  },
  {
    id: 'cmd',
    ext: '.cmd',
    label: 'CAD MASTER Native Drawing (*.cmd)',
    desc: 'Own lossless format with checksum verification, all layers, layouts, Civil/Rail data & styles.',
    group: 'cad',
  },
  {
    id: 'cadmaster',
    ext: '.cadmaster',
    label: 'CAD MASTER Legacy Project (*.cadmaster)',
    desc: 'Legacy project file preserving entities, paper viewports, associative dims & styles.',
    group: 'cad',
  },
  {
    id: 'json',
    ext: '.json',
    label: 'CAD JSON Drawing (*.json)',
    desc: 'Readable structured JSON drawing archive for external pipelines and backups.',
    group: 'cad',
  },
  {
    id: 'pdf',
    ext: '.pdf',
    label: 'Adobe PDF Vector Plot (*.pdf)',
    desc: 'Exports scaled Vector PDF 1.4 directly to your selected folder.',
    group: 'export',
  },
  {
    id: 'svg',
    ext: '.svg',
    label: 'Scalable Vector Graphics (*.svg)',
    desc: 'Layered vector SVG for Illustrator, Inkscape, and laser cutting.',
    group: 'export',
  },
  {
    id: 'png',
    ext: '.png',
    label: 'High-Res PNG Blueprint (*.png)',
    desc: 'Crisp 2400×1600 raster snapshot image.',
    group: 'export',
  },
  {
    id: 'local',
    ext: 'CACHE',
    label: 'Workspace Library Only (Browser Storage)',
    desc: 'Saves cleanly inside CAD MASTER Workspace Library & Recent Files.',
    group: 'cache',
  },
];

function formatExtensionLabel(format: SaveAsFormat, currentFilename: string): string {
  if (format === 'local') {
    const m = /\.([a-z0-9]+)$/i.exec(currentFilename);
    return m ? `.${m[1].toLowerCase()}` : '.dwg';
  }
  if (format === 'dwg' || format.startsWith('dwg_')) return '.dwg';
  if (format === 'dxf' || format.startsWith('dxf_')) return '.dxf';
  return `.${format}`;
}

export const SaveAsModal: React.FC<{
  doc: DrawingDocument;
  filename: string;
  recentFiles: RecentFileEntry[];
  initialFormat?: SaveAsFormat;
  linkedFileLabel?: string | null;
  nativePickerBlockedNote?: boolean;
  onSaveFormat: (format: SaveAsFormat, baseName: string, options: SaveAsOptions) => Promise<boolean> | boolean | void;
  onOpenOsDialog?: () => void;
  onConvertDwgToDxf: () => void;
  onOpenPrintModal?: () => void;
  onDeleteRecent?: (filename: string) => void;
  onClose: () => void;
}> = ({
  doc,
  filename,
  recentFiles,
  initialFormat,
  linkedFileLabel,
  nativePickerBlockedNote,
  onSaveFormat,
  onOpenOsDialog,
  onConvertDwgToDxf,
  onOpenPrintModal,
  onDeleteRecent,
  onClose,
}) => {
  const initialBase = filename.replace(/\.[^.]+$/, '') || 'Drawing1';
  const resolvedDefaultFmt: SaveAsFormat =
    initialFormat && initialFormat !== 'dxf'
      ? initialFormat
      : filename.toLowerCase().endsWith('.dxf')
        ? 'dxf_2018'
        : filename.toLowerCase().endsWith('.cmd')
          ? 'cmd'
          : filename.toLowerCase().endsWith('.dwt')
            ? 'dwt'
            : filename.toLowerCase().endsWith('.dws')
              ? 'dws'
              : filename.toLowerCase().endsWith('.json')
                ? 'json'
                : 'dwg_2018';

  const [place, setPlace] = useState<'disk' | 'workspace' | 'history' | 'templates'>('disk');
  const [baseName, setBaseName] = useState(initialBase);
  const [format, setFormat] = useState<SaveAsFormat>(resolvedDefaultFmt);
  const [background, setBackground] = useState<'dark' | 'light'>('dark');
  const [paperSize, setPaperSize] = useState<PaperSizeName>('A3');
  const [orientation, setOrientation] = useState<'landscape' | 'portrait'>('landscape');
  const [colorMode, setColorMode] = useState<'color' | 'monochrome'>('color');
  const [alsoSaveWorkspace, setAlsoSaveWorkspace] = useState<boolean>(true);
  const [updatePreview, setUpdatePreview] = useState<boolean>(true);
  const [selectedFileRow, setSelectedFileRow] = useState<string | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas || !updatePreview) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#0f1319';
    ctx.fillRect(0, 0, w, h);

    const bbox = getDocumentBBox(doc.entities, doc.blocks);
    if (!bbox || doc.entities.length === 0) {
      ctx.fillStyle = '#475569';
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Empty Drawing', w / 2, h / 2);
      return;
    }
    const spanX = Math.max(10, bbox.maxX - bbox.minX);
    const spanY = Math.max(10, bbox.maxY - bbox.minY);
    const zoom = Math.min((w - 24) / spanX, (h - 20) / spanY);
    const cx = (bbox.minX + bbox.maxX) / 2;
    const cy = (bbox.minY + bbox.maxY) / 2;
    const previewCam = {
      zoom,
      panX: w / 2 - cx * zoom,
      panY: h / 2 + cy * zoom,
    };
    const previewDoc: DrawingDocument = {
      ...doc,
      activeLayoutId: 'model',
      settings: {
        ...doc.settings,
        backgroundColor: '#0f1319',
        grid: false,
      },
    };
    renderCadViewport(ctx, w, h, 1, previewDoc, previewCam, {
      selectedIds: new Set(),
      hoveredId: null,
      cursorWorld: null,
      cursorScreen: null,
      snapResult: null,
      selectionBox: null,
      previewEntities: [],
      showCrosshair: false,
    });
  }, [doc, updatePreview]);

  const activeFormatMeta = useMemo(
    () => SAVE_AS_FORMAT_LIST.find((f) => f.id === format) || SAVE_AS_FORMAT_LIST[0],
    [format]
  );

  const displayedFiles = useMemo(() => {
    if (place === 'templates') {
      return [
        { filename: 'Architectural_Metric_A3.dwt', templateName: 'Metric Building Template', modifiedAt: doc.metadata.modifiedAt, entityCount: doc.entities.length },
        { filename: 'Civil_Alignment_Standards.dws', templateName: 'Layer & Dimension Standards', modifiedAt: doc.metadata.modifiedAt, entityCount: 0 },
        ...recentFiles.filter(
          (r) =>
            /\.(dwt|dws)$/i.test(r.filename) &&
            r.filename !== 'Architectural_Metric_A3.dwt' &&
            r.filename !== 'Civil_Alignment_Standards.dws'
        ),
      ];
    }
    return recentFiles;
  }, [doc.entities.length, doc.metadata.modifiedAt, place, recentFiles]);

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanBase = baseName.trim().replace(/[\\/:*?"<>|]+/g, '_') || 'Drawing1';
    const destination: 'disk' | 'workspace' =
      place === 'workspace' || format === 'local' ? 'workspace' : 'disk';
    void onSaveFormat(format, cleanBase, {
      background,
      paperSize,
      orientation,
      colorMode,
      alsoSaveWorkspace,
      destination,
    });
    onClose();
  };

  return (
    <ModalShell title="Save Drawing As" onClose={onClose} width="max-w-3xl">
      <form onSubmit={handleConfirm} className="space-y-2.5 text-xs">
        {/* Top "Save in:" Folder Bar */}
        <div className="flex flex-wrap items-center gap-2 bg-[#081323] border border-[#1b3456] rounded px-2.5 py-1.5">
          <span className="text-[#94a3b8] font-medium whitespace-nowrap">Save in:</span>
          <select
            value={place}
            onChange={(e) => {
              const nextPlace = e.target.value as typeof place;
              setPlace(nextPlace);
              if (nextPlace === 'templates' && format !== 'dwt' && format !== 'dws') {
                setFormat('dwt');
              } else if (nextPlace === 'workspace' && format !== 'local' && format !== 'cadmaster') {
                setFormat('local');
              } else if (nextPlace === 'disk' && format === 'local') {
                setFormat('dwg_2018');
              }
            }}
            className="flex-1 min-w-[180px] bg-[#071120] border border-[#1b3456] rounded px-2 py-1 text-[#e2e8f0] focus:outline-none focus:border-[#38bdf8]"
          >
            <option value="disk">This Device / Choose Folder (Disk Export)</option>
            <option value="workspace">Workspace Library (Saved Browser Drawings)</option>
            <option value="history">History (Recent Drawings)</option>
            <option value="templates">Drawing Templates &amp; Standards (.dwt / .dws)</option>
          </select>

          {!nativePickerBlockedNote && onOpenOsDialog && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenOsDialog();
              }}
              className="px-2.5 py-1 rounded bg-[#0f2936] hover:bg-[#163a4d] border border-[#0284c7]/60 text-[#7dd3fc] font-medium whitespace-nowrap"
            >
              OS Save Dialog...
            </button>
          )}
          {selectedFileRow && onDeleteRecent && place !== 'templates' && (
            <button
              type="button"
              onClick={() => {
                onDeleteRecent(selectedFileRow);
                setSelectedFileRow(null);
              }}
              title="Remove selected from Workspace History"
              className="px-2 py-1 rounded bg-[#0e2036] hover:bg-[#3f1d24] border border-[#23416b] text-[#fca5a5] flex items-center gap-1"
            >
              <Trash2 size={12} />
            </button>
          )}
        </div>

        {nativePickerBlockedNote && (
          <div className="px-2.5 py-1.5 rounded bg-[#2c210b] border border-[#f59e0b]/40 text-[#fde68a] text-[10.5px] flex items-center justify-between gap-2">
            <span>
              Embedded preview blocks folder pickers; saving downloads straight to your Downloads folder.
            </span>
            {typeof window !== 'undefined' && (
              <a
                href={window.location.href}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2 py-0.5 rounded bg-[#f59e0b] text-[#0f172a] font-semibold whitespace-nowrap shrink-0 hover:bg-[#fbbf24]"
              >
                Open Full Window
              </a>
            )}
          </div>
        )}

        {linkedFileLabel && (
          <div className="px-2.5 py-1.5 rounded bg-[#0f2936] border border-[#0284c7]/50 text-[#7dd3fc] text-[11px] flex items-center justify-between gap-2">
            <span className="truncate">
              Linked disk file: <strong className="text-white">{linkedFileLabel}</strong>
            </span>
            <span className="text-[10px] text-[#38bdf8] shrink-0">Ctrl+S updates in-place</span>
          </div>
        )}

        {/* 3-Column AutoCAD Save Drawing As Explorer */}
        <div className="grid grid-cols-1 md:grid-cols-[100px_1fr_196px] gap-2.5">
          {/* Left Places Sidebar */}
          <div className="flex md:flex-col gap-1 bg-[#081323] border border-[#1b3456] rounded p-1.5">
            {(
              [
                { id: 'history', label: 'History', icon: <Clock size={15} /> },
                { id: 'workspace', label: 'Workspace', icon: <FolderOpen size={15} /> },
                { id: 'templates', label: 'Templates', icon: <FileText size={15} /> },
                { id: 'disk', label: 'This Device', icon: <HardDrive size={15} /> },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setPlace(p.id);
                  if (p.id === 'templates') setFormat('dwt');
                  else if (p.id === 'workspace') setFormat('local');
                  else if (p.id === 'disk' && format === 'local') setFormat('dwg_2018');
                }}
                className={`flex-1 md:flex-none flex flex-col items-center justify-center gap-1 py-2 px-1.5 rounded text-[10.5px] transition-colors border ${
                  place === p.id
                    ? 'bg-[#38bdf8]/15 border-[#38bdf8]/70 text-[#7dd3fc] font-semibold'
                    : 'bg-transparent border-transparent text-[#94a3b8] hover:bg-[#0e2036] hover:text-white'
                }`}
              >
                {p.icon}
                <span>{p.label}</span>
              </button>
            ))}
          </div>

          {/* Center Saved Files List */}
          <div className="bg-[#071120] border border-[#1b3456] rounded flex flex-col h-52">
            <div className="px-2.5 py-1.5 bg-[#0a1728] border-b border-[#1b3456] flex items-center justify-between text-[10.5px] text-[#94a3b8]">
              <span>
                {place === 'disk'
                  ? 'Saved Drawings (click name to reuse or type a new name below)'
                  : place === 'templates'
                    ? 'Templates & Standards'
                    : 'Saved Workspace Drawings'}
              </span>
              <span className="font-mono-cad">{displayedFiles.length} item(s)</span>
            </div>
            <div className="flex-1 overflow-y-auto cad-scroll divide-y divide-[#1b3456]">
              {displayedFiles.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-4 text-[#64748b] text-[11px]">
                  <p>No saved drawings in Workspace History yet.</p>
                  <p className="mt-1 text-[10px]">Type a file name below and click Save to store on your device &amp; history.</p>
                </div>
              ) : (
                displayedFiles.map((entry) => {
                  const isSel = selectedFileRow === entry.filename;
                  const extLower = entry.filename.split('.').pop()?.toLowerCase() || '';
                  return (
                    <button
                      key={entry.filename}
                      type="button"
                      onClick={() => {
                        setSelectedFileRow(entry.filename);
                        setBaseName(entry.filename.replace(/\.[^.]+$/, '') || 'Drawing');
                        if (entry.filename.toLowerCase().endsWith('.dwg')) setFormat('dwg_2018');
                        else if (entry.filename.toLowerCase().endsWith('.dwt')) setFormat('dwt');
                        else if (entry.filename.toLowerCase().endsWith('.dws')) setFormat('dws');
                        else if (entry.filename.toLowerCase().endsWith('.cadmaster')) setFormat('cadmaster');
                        else if (entry.filename.toLowerCase().endsWith('.json')) setFormat('json');
                        else if (entry.filename.toLowerCase().endsWith('.dxf')) setFormat('dxf_2018');
                      }}
                      className={`w-full px-2.5 py-1.5 text-left flex items-center justify-between gap-2 transition-colors ${
                        isSel ? 'bg-[#38bdf8]/20 text-white' : 'text-[#cbd5e1] hover:bg-[#0a1728]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="px-1 py-0.5 rounded bg-[#0e2036] text-[9px] font-mono-cad text-[#38bdf8] uppercase shrink-0">
                          {extLower || 'cad'}
                        </span>
                        <span className="truncate font-medium text-[11.5px]">{entry.filename}</span>
                      </div>
                      <span className="text-[10px] text-[#64748b] shrink-0 font-mono-cad">
                        {entry.entityCount} obj
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Preview & Options Column */}
          <div className="bg-[#081323] border border-[#1b3456] rounded p-2 flex flex-col justify-between gap-2">
            <div>
              <div className="text-[11px] font-semibold text-[#94a3b8] mb-1">Preview</div>
              <div className="rounded border border-[#1b3456] overflow-hidden bg-[#071120] flex items-center justify-center">
                {updatePreview ? (
                  <canvas ref={previewCanvasRef} width={180} height={116} className="block w-full h-[116px]" />
                ) : (
                  <div className="h-[116px] flex items-center justify-center text-[10px] text-[#64748b]">
                    Preview paused
                  </div>
                )}
              </div>
              <div className="mt-1.5 grid grid-cols-3 gap-1 text-[10px] text-[#94a3b8] font-mono-cad">
                <div className="bg-[#0a1728] rounded px-1.5 py-0.5 text-center">
                  {doc.entities.length} obj
                </div>
                <div className="bg-[#0a1728] rounded px-1.5 py-0.5 text-center">
                  {doc.layers.length} lay
                </div>
                <div className="bg-[#0a1728] rounded px-1.5 py-0.5 text-center uppercase">
                  {doc.settings.units}
                </div>
              </div>
            </div>

            <div className="border-t border-[#1b3456] pt-1.5 space-y-1 text-[10.5px] text-[#cbd5e1]">
              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={updatePreview}
                  onChange={(e) => setUpdatePreview(e.target.checked)}
                />
                <span>Live thumbnail preview</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={alsoSaveWorkspace}
                  onChange={(e) => setAlsoSaveWorkspace(e.target.checked)}
                />
                <span>Also update Workspace copy</span>
              </label>
            </div>
          </div>
        </div>

        {/* File Name + Files of Type (matching Screenshot 2) */}
        <div className="bg-[#081323] border border-[#1b3456] rounded p-2.5 space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-[90px_1fr] items-center gap-2">
            <label className="text-[11px] font-medium text-[#cbd5e1]">File name:</label>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                autoFocus
                value={baseName}
                onChange={(e) => setBaseName(e.target.value)}
                className="flex-1 bg-[#071120] border border-[#23416b] rounded px-2.5 py-1.5 text-white focus:outline-none focus:border-[#38bdf8]"
              />
              <span className="px-2.5 py-1.5 rounded bg-[#0a1728] border border-[#1b3456] font-mono-cad text-[#38bdf8] font-semibold">
                {formatExtensionLabel(format, filename)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[90px_1fr] items-center gap-2">
            <label className="text-[11px] font-medium text-[#cbd5e1]">Files of type:</label>
            <select
              value={format}
              onChange={(e) => {
                const next = e.target.value as SaveAsFormat;
                setFormat(next);
                if (next === 'local') setPlace('workspace');
                else if (next === 'dwt' || next === 'dws') setPlace('templates');
                else if (place === 'workspace') setPlace('disk');
              }}
              className="w-full bg-[#071120] border border-[#23416b] rounded px-2.5 py-1.5 text-white focus:outline-none focus:border-[#38bdf8]"
            >
              {SAVE_AS_FORMAT_LIST.map((opt) => (
                <option key={opt.id} value={opt.id} className="bg-[#081323] text-white">
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="text-[11px] text-[#94a3b8] pl-0 sm:pl-[98px]">{activeFormatMeta.desc}</div>

          {(format === 'svg' || format === 'png') && (
            <div className="flex items-center justify-between pt-1.5 border-t border-[#1b3456]">
              <span className="text-[#94a3b8] text-[11px]">Export Background Theme</span>
              <div className="flex items-center gap-1">
                {(['dark', 'light'] as const).map((bg) => (
                  <button
                    key={bg}
                    type="button"
                    onClick={() => setBackground(bg)}
                    className={`px-2.5 py-1 rounded border capitalize text-[11px] ${
                      background === bg
                        ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8]'
                        : 'bg-[#071120] border-[#1b3456] text-[#94a3b8]'
                    }`}
                  >
                    {bg}
                  </button>
                ))}
              </div>
            </div>
          )}

          {format === 'pdf' && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#1b3456] text-[11px]">
              <div className="flex items-center gap-2">
                <span className="text-[#94a3b8]">Paper:</span>
                <select
                  value={paperSize}
                  onChange={(e) => setPaperSize(e.target.value as PaperSizeName)}
                  className="bg-[#071120] border border-[#1b3456] rounded px-2 py-0.5 text-white"
                >
                  {(['A4', 'A3', 'A2', 'A1', 'A0'] as PaperSizeName[]).map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
                <select
                  value={orientation}
                  onChange={(e) => setOrientation(e.target.value as 'landscape' | 'portrait')}
                  className="bg-[#071120] border border-[#1b3456] rounded px-2 py-0.5 text-white"
                >
                  <option value="landscape">Landscape</option>
                  <option value="portrait">Portrait</option>
                </select>
                <select
                  value={colorMode}
                  onChange={(e) => setColorMode(e.target.value as 'color' | 'monochrome')}
                  className="bg-[#071120] border border-[#1b3456] rounded px-2 py-0.5 text-white"
                >
                  <option value="color">Color</option>
                  <option value="monochrome">Monochrome</option>
                </select>
              </div>
              {onOpenPrintModal && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPrintModal();
                  }}
                  className="text-[#38bdf8] hover:underline"
                >
                  Full Page Setup...
                </button>
              )}
            </div>
          )}
        </div>

        {/* Footer note + Save / Cancel */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2 text-[11px] text-[#94a3b8]">
            {format.startsWith('dwg') ? (
              <span className="text-[#fde68a]">
                <strong>.DWG</strong> saves cleanly for CAD MASTER round-trip; for desktop Autodesk AutoCAD, export <strong>.DXF</strong>.
              </span>
            ) : (
              <span>Pick any AutoCAD .DWG / .DXF release (R12–2018), .DWT, .DWS, .CADMASTER, .PDF, .SVG, or .PNG.</span>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                onConvertDwgToDxf();
              }}
              className="px-2 py-0.5 rounded bg-[#0e2036] hover:bg-[#132844] text-[#38bdf8] border border-[#1b3456] whitespace-nowrap"
            >
              .DWG → .DXF
            </button>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="submit"
              className="px-5 py-1.5 rounded bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0f172a] font-semibold flex items-center gap-1.5"
            >
              <Save size={14} />
              {place === 'workspace' || format === 'local' ? 'Save to Workspace' : 'Save'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded bg-[#132844] hover:bg-[#132844] text-[#cbd5e1]"
            >
              Cancel
            </button>
          </div>
        </div>
      </form>
    </ModalShell>
  );
};

export const DrawingPropertiesModal: React.FC<{
  doc: DrawingDocument;
  linkedFileLabel?: string | null;
  onSaveMetadata: (patch: Partial<DrawingDocument['metadata']>) => void;
  onClose: () => void;
}> = ({ doc, linkedFileLabel, onSaveMetadata, onClose }) => {
  const [title, setTitle] = useState(doc.metadata.title || '');
  const [subject, setSubject] = useState(doc.metadata.subject || '');
  const [author, setAuthor] = useState(doc.metadata.author || '');
  const [keywords, setKeywords] = useState(doc.metadata.keywords || '');
  const [description, setDescription] = useState(doc.metadata.description || '');
  const bbox = useMemo(() => getDocumentBBox(doc.entities, doc.blocks), [doc.entities, doc.blocks]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveMetadata({ title, subject, author, keywords, description });
    onClose();
  };

  return (
    <ModalShell title={`Drawing Properties — ${doc.metadata.filename}`} onClose={onClose} width="max-w-lg">
      <form onSubmit={handleSave} className="space-y-3 text-xs">
        <div className="grid grid-cols-2 gap-2 bg-[#081323] border border-[#1b3456] rounded p-2.5 text-[11px]">
          <div>
            <span className="text-[#94a3b8]">File Name:</span>{' '}
            <strong className="text-white">{doc.metadata.filename}</strong>
          </div>
          <div>
            <span className="text-[#94a3b8]">Units:</span>{' '}
            <strong className="text-[#38bdf8] uppercase">{doc.settings.units}</strong>
          </div>
          <div className="col-span-2 truncate">
            <span className="text-[#94a3b8]">Disk Location:</span>{' '}
            <span className="text-[#cbd5e1]">{linkedFileLabel || 'Workspace / Unlinked'}</span>
          </div>
          <div>
            <span className="text-[#94a3b8]">Model Objects:</span>{' '}
            <strong className="text-white">{doc.entities.length}</strong>
          </div>
          <div>
            <span className="text-[#94a3b8]">Layers / Blocks:</span>{' '}
            <strong className="text-white">{doc.layers.length} / {Object.keys(doc.blocks).length}</strong>
          </div>
          {bbox && (
            <div className="col-span-2 font-mono-cad text-[10.5px] text-[#94a3b8]">
              Extents: ({bbox.minX.toFixed(1)}, {bbox.minY.toFixed(1)}) → ({bbox.maxX.toFixed(1)}, {bbox.maxY.toFixed(1)})
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <Field label="Title">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1.5 text-white"
            />
          </Field>
          <Field label="Author">
            <input
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1.5 text-white"
            />
          </Field>
          <Field label="Subject">
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1.5 text-white"
            />
          </Field>
          <Field label="Keywords">
            <input
              type="text"
              value={keywords}
              onChange={(e) => setKeywords(e.target.value)}
              className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1.5 text-white"
            />
          </Field>
        </div>

        <Field label="Comments / Description">
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1.5 text-white resize-none"
          />
        </Field>

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="px-3.5 py-1.5 rounded bg-[#132844] hover:bg-[#132844] text-[#cbd5e1]">
            Cancel
          </button>
          <button type="submit" className="px-4 py-1.5 rounded bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0f172a] font-semibold">
            Save Properties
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
              className="w-full bg-[#071120] border border-[#1b3456] rounded pl-8 pr-3 py-1.5 text-white placeholder-[#64748b] focus:outline-none focus:border-[#38bdf8]"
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
                    : 'bg-[#0a1728] border-[#1b3456] text-[#94a3b8] hover:text-white'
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
              className="bg-[#0a1728] border border-[#1b3456] rounded p-2.5 flex flex-col justify-between gap-2"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 rounded bg-[#0e2036] border border-[#1b3456] flex items-center justify-center shrink-0">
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
                    className="px-2 py-1 rounded bg-[#132844] hover:bg-[#38bdf8] text-[#38bdf8] hover:text-[#0f172a] text-[10px] font-semibold flex items-center gap-1 shrink-0 transition-colors"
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
  activeWorkspaceName?: string;
  panelDockConfig?: WorkspacePanelDockConfig;
  onChangePanelDockConfig?: (next: WorkspacePanelDockConfig) => void;
  onResetToWorkspaceDefault?: () => void;
  onSaveWorkspaceAs?: () => void;
}> = ({
  config,
  initialTab = 'draw',
  onChange,
  onClose,
  activeWorkspaceName,
  panelDockConfig,
  onChangePanelDockConfig,
  onResetToWorkspaceDefault,
  onSaveWorkspaceAs,
}) => {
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

  const tabs: Array<{ id: ToolbarId; label: string }> = ALL_TOOLBAR_IDS.map((id) => ({
    id,
    label: TOOLBAR_DISPLAY_LABELS[id],
  }));

  const setAllCollapsed = (collapsed: boolean) => {
    const next = { ...config };
    for (const id of ALL_TOOLBAR_IDS) {
      next[id] = { ...next[id], collapsed };
    }
    onChange(next);
  };

  const setAllVisible = (visible: boolean) => {
    const next = { ...config };
    for (const id of ALL_TOOLBAR_IDS) {
      next[id] = { ...next[id], visible };
    }
    onChange(next);
  };

  return (
    <ModalShell
      title="Customize Workspace, Toolbars & Palettes"
      subtitle={activeWorkspaceName ? `Active Workspace: ${activeWorkspaceName}` : undefined}
      onClose={onClose}
      width="max-w-3xl"
    >
      <div className="space-y-3 text-xs">
        {(panelDockConfig || onSaveWorkspaceAs) && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded bg-[#081323] border border-[#1b3456]">
            {panelDockConfig && onChangePanelDockConfig ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10.5px] font-semibold uppercase tracking-wide text-[#94a3b8]">
                  Layer &amp; Property Palettes:
                </span>
                <label className="flex items-center gap-1.5 cursor-pointer text-[#e2e8f0]">
                  <input
                    type="checkbox"
                    checked={panelDockConfig.visible}
                    onChange={(e) =>
                      onChangePanelDockConfig({
                        ...panelDockConfig,
                        visible: e.target.checked,
                      })
                    }
                    className="accent-[#38bdf8]"
                  />
                  <span>Show Palettes</span>
                </label>
                <select
                  value={panelDockConfig.dock}
                  disabled={!panelDockConfig.visible}
                  onChange={(e) =>
                    onChangePanelDockConfig({
                      ...panelDockConfig,
                      visible: true,
                      dock: e.target.value as PanelDockSide,
                    })
                  }
                  className="bg-[#071120] border border-[#1b3456] rounded px-1.5 py-0.5 text-[11px] text-white disabled:opacity-45"
                >
                  <option value="right">Dock Right</option>
                  <option value="left">Dock Left</option>
                  <option value="floating">Floating Window</option>
                </select>
              </div>
            ) : (
              <span className="text-[11px] text-[#94a3b8]">
                Customize visible toolbars, dock sides, and command buttons
              </span>
            )}
            {onSaveWorkspaceAs && (
              <button
                type="button"
                onClick={onSaveWorkspaceAs}
                className="px-2.5 py-1 rounded bg-[#0e2036] hover:bg-[#26384d] border border-[#38bdf8]/50 text-[#38bdf8] text-[11px] font-semibold flex items-center gap-1.5"
              >
                <Save size={11} />
                Save Current As...
              </button>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1b3456] pb-2">
          <div className="flex flex-wrap items-center gap-1">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-2.5 py-1 rounded font-semibold transition-colors border text-[11px] flex items-center gap-1 ${
                  activeTab === t.id
                    ? 'bg-[#38bdf8]/20 text-[#38bdf8] border-[#38bdf8]/60'
                    : 'bg-[#0a1728] text-[#cbd5e1] border-[#1b3456] hover:bg-[#0e2036]'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    config[t.id].visible
                      ? config[t.id].collapsed
                        ? 'bg-[#f59e0b]'
                        : 'bg-[#22c55e]'
                      : 'bg-[#1a3558]'
                  }`}
                />
                <span>{t.label}</span>
                <span className="text-[10px] text-[#94a3b8] tabular-nums">
                  ({TOOLBAR_MASTER_TOOLS[t.id].length - config[t.id].hiddenToolIds.length}/{TOOLBAR_MASTER_TOOLS[t.id].length})
                </span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setAllVisible(true)}
              className="px-2 py-1 rounded bg-[#0a1728] hover:bg-[#132844] border border-[#1b3456] text-[#cbd5e1] text-[10.5px]"
            >
              Show All
            </button>
            <button
              type="button"
              onClick={() => setAllVisible(false)}
              className="px-2 py-1 rounded bg-[#0a1728] hover:bg-[#132844] border border-[#1b3456] text-[#cbd5e1] text-[10.5px]"
            >
              Hide All
            </button>
            <button
              type="button"
              onClick={() => setAllCollapsed(false)}
              className="px-2 py-1 rounded bg-[#0a1728] hover:bg-[#132844] border border-[#1b3456] text-[#cbd5e1] text-[10.5px]"
            >
              Expand All
            </button>
            <button
              type="button"
              onClick={() => setAllCollapsed(true)}
              className="px-2 py-1 rounded bg-[#0a1728] hover:bg-[#132844] border border-[#1b3456] text-[#cbd5e1] text-[10.5px]"
            >
              Collapse All
            </button>
            <button
              type="button"
              onClick={() =>
                onResetToWorkspaceDefault
                  ? onResetToWorkspaceDefault()
                  : onChange(getDefaultToolbarConfig())
              }
              className="px-2.5 py-1 rounded bg-[#0e2036] hover:bg-[#132844] border border-[#23416b] text-[#cbd5e1] flex items-center gap-1 text-[10.5px]"
            >
              <RotateCcw size={11} />
              Reset All
            </button>
          </div>
        </div>

        {/* Appearance & Docking Settings */}
        <div className="grid grid-cols-2 sm:grid-cols-7 gap-2 bg-[#081323] border border-[#1b3456] rounded p-2.5">
          <label className="flex flex-col justify-center gap-1">
            <span className="text-[10px] text-[#94a3b8] uppercase font-semibold">Visibility</span>
            <span className="flex items-center gap-1.5 cursor-pointer text-[#e2e8f0]">
              <input
                type="checkbox"
                checked={current.visible}
                onChange={(e) => patchToolbar({ visible: e.target.checked })}
                className="accent-[#38bdf8]"
              />
              Show Bar
            </span>
          </label>

          <label className="flex flex-col justify-center gap-1">
            <span className="text-[10px] text-[#94a3b8] uppercase font-semibold">State</span>
            <span className="flex items-center gap-1.5 cursor-pointer text-[#e2e8f0]">
              <input
                type="checkbox"
                checked={Boolean(current.collapsed)}
                onChange={(e) => patchToolbar({ collapsed: e.target.checked })}
                className="accent-[#38bdf8]"
              />
              Collapsed
            </span>
          </label>

          <label className="space-y-1">
            <span className="text-[10px] text-[#94a3b8] uppercase font-semibold block">Dock Position</span>
            <select
              value={current.dock}
              onChange={(e) => patchToolbar({ dock: e.target.value as ToolbarDockSide })}
              className="w-full bg-[#071120] border border-[#1b3456] rounded px-1.5 py-1 text-white"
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
              className="w-full bg-[#071120] border border-[#1b3456] rounded px-1.5 py-1 text-white disabled:opacity-45"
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
              className="w-full bg-[#071120] border border-[#1b3456] rounded px-1.5 py-1 text-white disabled:opacity-45"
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
              className="w-full bg-[#071120] border border-[#1b3456] rounded px-1.5 py-1 text-white"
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
              className="px-2 py-1 rounded bg-[#0a1728] hover:bg-[#132844] border border-[#1b3456] text-[#e2e8f0] text-[11px]"
            >
              Show All
            </button>
            <button
              type="button"
              onClick={applyEssential}
              className="px-2 py-1 rounded bg-[#0a1728] hover:bg-[#132844] border border-[#1b3456] text-[#e2e8f0] text-[11px]"
            >
              Essential Only
            </button>
            <button
              type="button"
              onClick={() => onChange({ ...config, [activeTab]: getDefaultSingleToolbarConfig(activeTab) })}
              className="px-2 py-1 rounded bg-[#0a1728] hover:bg-[#132844] border border-[#1b3456] text-[#fde68a] text-[11px]"
            >
              Reset {current.title}
            </button>
          </div>
        </div>

        {/* Tool Checklist + Reorder List */}
        <div className="max-h-72 overflow-y-auto cad-scroll border border-[#1b3456] rounded bg-[#081323] divide-y divide-[#1b3456]">
          {orderedTools.map((tool, idx) => {
            const visible = !hiddenSet.has(tool.id);
            return (
              <div
                key={tool.id}
                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 ${
                  visible ? 'bg-transparent' : 'opacity-50 bg-[#071120]'
                }`}
              >
                <label className="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={visible}
                    onChange={() => toggleTool(tool.id)}
                    className="accent-[#38bdf8]"
                  />
                  <span className="w-6 h-6 rounded bg-[#0e2036] border border-[#1b3456] flex items-center justify-center shrink-0">
                    <CadToolIcon command={tool.id} size={15} />
                  </span>
                  <span className="font-medium text-white truncate">{tool.label}</span>
                  <span className="font-mono-cad text-[10px] px-1.5 py-0.5 rounded bg-[#0e2036] text-[#38bdf8] shrink-0">
                    {tool.alias}
                  </span>
                </label>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveTool(idx, -1)}
                    title="Move Up"
                    className="p-1 rounded bg-[#0e2036] hover:bg-[#132844] disabled:opacity-30 text-[#cbd5e1]"
                  >
                    <ArrowUp size={12} />
                  </button>
                  <button
                    type="button"
                    disabled={idx === orderedTools.length - 1}
                    onClick={() => moveTool(idx, 1)}
                    title="Move Down"
                    className="p-1 rounded bg-[#0e2036] hover:bg-[#132844] disabled:opacity-30 text-[#cbd5e1]"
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
  currentSelectedIds?: ReadonlySet<string>;
  currentSelectedCount: number;
  onApply: (matchedIds: string[], mode: 'replace' | 'add' | 'remove') => void;
  onClose: () => void;
}> = ({ entities, layers, currentSelectedIds, currentSelectedCount, onApply, onClose }) => {
  const [applyTo, setApplyTo] = useState<'entire' | 'current'>('entire');
  const [entityType, setEntityType] = useState<'ALL' | CadEntity['type']>('ALL');
  const [layerId, setLayerId] = useState<'ALL' | string>('ALL');
  const [color, setColor] = useState<'ALL' | string>('ALL');
  const [linetype, setLinetype] = useState<'ALL' | string>('ALL');
  const [lineweight, setLineweight] = useState<'ALL' | number>('ALL');
  const [textOp, setTextOp] = useState<QuickSelectOperator>('any');
  const [textQuery, setTextQuery] = useState('');
  const [excludeLocked, setExcludeLocked] = useState(false);
  const [mode, setMode] = useState<'replace' | 'add' | 'remove'>('replace');

  const scopedEntities = useMemo(() => {
    if (applyTo === 'current' && currentSelectedIds && currentSelectedIds.size > 0) {
      return entities.filter((e) => currentSelectedIds.has(e.id));
    }
    return entities;
  }, [applyTo, currentSelectedIds, entities]);

  const typeCounts = useMemo(() => {
    const map = new Map<CadEntity['type'], number>();
    for (const ent of scopedEntities) {
      if (ent.type === 'point' && ent.isDefpoint) continue;
      map.set(ent.type, (map.get(ent.type) || 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [scopedEntities]);

  const distinctColors = useMemo(() => {
    const set = new Set<string>();
    for (const ent of scopedEntities) {
      if (ent.type === 'point' && ent.isDefpoint) continue;
      set.add(ent.color.toUpperCase());
    }
    return Array.from(set).sort();
  }, [scopedEntities]);

  const distinctLinetypes = useMemo(() => {
    const set = new Set<string>();
    for (const ent of scopedEntities) {
      if (ent.type === 'point' && ent.isDefpoint) continue;
      set.add(ent.linetype || 'BYLAYER');
    }
    return Array.from(set).sort();
  }, [scopedEntities]);

  const distinctLineweights = useMemo(() => {
    const set = new Set<number>();
    for (const ent of scopedEntities) {
      if (ent.type === 'point' && ent.isDefpoint) continue;
      set.add(ent.lineweight);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [scopedEntities]);

  const lockedLayerIds = useMemo(
    () => new Set(layers.filter((l) => l.locked).map((l) => l.id)),
    [layers]
  );

  const matched = useMemo(
    () =>
      filterEntitiesForQuickSelectAdvanced(entities, {
        applyTo,
        currentSelectedIds,
        entityType,
        layerId,
        color,
        linetype,
        lineweight,
        textOrBlockOperator: textOp,
        textOrBlockQuery: textQuery,
        excludeLocked,
        lockedLayerIds,
      }),
    [applyTo, color, currentSelectedIds, entities, entityType, excludeLocked, layerId, linetype, lineweight, lockedLayerIds, textOp, textQuery]
  );

  return (
    <ModalShell title="Quick Select (QSELECT)" onClose={onClose} width="max-w-md">
      <div className="space-y-3 text-xs text-[#cbd5e1]">
        <Field label="Apply to">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setApplyTo('entire')}
              className={`py-1 px-2 rounded border text-[11px] font-medium ${
                applyTo === 'entire'
                  ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8]'
                  : 'bg-[#0a1728] border-[#1b3456] text-[#cbd5e1]'
              }`}
            >
              Entire Active Space ({entities.filter((e) => !(e.type === 'point' && e.isDefpoint)).length})
            </button>
            <button
              type="button"
              disabled={currentSelectedCount === 0}
              onClick={() => setApplyTo('current')}
              className={`py-1 px-2 rounded border text-[11px] font-medium disabled:opacity-35 ${
                applyTo === 'current'
                  ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8]'
                  : 'bg-[#0a1728] border-[#1b3456] text-[#cbd5e1]'
              }`}
            >
              Current Selection ({currentSelectedCount})
            </button>
          </div>
        </Field>

        <div className="grid grid-cols-2 gap-2.5">
          <Field label="Object Type">
            <select
              value={entityType}
              onChange={(e) => setEntityType(e.target.value as 'ALL' | CadEntity['type'])}
              className="w-full bg-[#071120] border border-[#1b3456] rounded px-2.5 py-1.5 text-white"
            >
              <option value="ALL">Multiple / All ({scopedEntities.filter((e) => !(e.type === 'point' && e.isDefpoint)).length})</option>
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
              className="w-full bg-[#071120] border border-[#1b3456] rounded px-2.5 py-1.5 text-white"
            >
              <option value="ALL">All Layers</option>
              {layers.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}{l.locked ? ' (Locked)' : ''}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <Field label="Color">
            <select
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1.5 text-white"
            >
              <option value="ALL">All Colors</option>
              {distinctColors.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Linetype">
            <select
              value={linetype}
              onChange={(e) => setLinetype(e.target.value)}
              className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1.5 text-white"
            >
              <option value="ALL">All Linetypes</option>
              {distinctLinetypes.map((lt) => (
                <option key={lt} value={lt}>
                  {lt}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Lineweight">
            <select
              value={lineweight === 'ALL' ? 'ALL' : String(lineweight)}
              onChange={(e) => setLineweight(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))}
              className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1.5 text-white"
            >
              <option value="ALL">All Weights</option>
              {distinctLineweights.map((lw) => (
                <option key={lw} value={String(lw)}>
                  {lw === -1 ? 'BYLAYER' : lw === -2 ? 'BYBLOCK' : `${lw} mm`}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="Text / Block Name / Pattern Filter">
          <div className="grid grid-cols-[110px_1fr] gap-2">
            <select
              value={textOp}
              onChange={(e) => setTextOp(e.target.value as QuickSelectOperator)}
              className="bg-[#071120] border border-[#1b3456] rounded px-2 py-1.5 text-white"
            >
              <option value="any">* Select All</option>
              <option value="equals">= Equals</option>
              <option value="not_equal">!= Not Equal</option>
              <option value="contains">~ Contains</option>
            </select>
            <input
              type="text"
              disabled={textOp === 'any'}
              value={textQuery}
              onChange={(e) => setTextQuery(e.target.value)}
              placeholder={textOp === 'any' ? 'Disabled (Select All)' : 'Value or wildcard (*DOOR*)'}
              className="bg-[#071120] border border-[#1b3456] rounded px-2.5 py-1.5 text-white disabled:opacity-40"
            />
          </div>
        </Field>

        <label className="flex items-center gap-2 cursor-pointer text-[11px] text-[#cbd5e1]">
          <input
            type="checkbox"
            checked={excludeLocked}
            onChange={(e) => setExcludeLocked(e.target.checked)}
          />
          <span>Exclude objects on locked layers</span>
        </label>

        <Field label="How to Apply">
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'replace', label: 'Include (New)' },
                { id: 'add', label: 'Append to Sel' },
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
                    : 'bg-[#0a1728] border-[#1b3456] text-[#cbd5e1] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </Field>

        <div className="flex items-center justify-between px-2.5 py-2 rounded bg-[#0a1728] border border-[#1b3456] text-[11px]">
          <span className="text-[#94a3b8]">Matching Objects</span>
          <span className="font-mono-cad font-semibold text-[#38bdf8]">{matched.length}</span>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded bg-[#0e2036] border border-[#1b3456] text-[#cbd5e1] hover:text-white"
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

export const SelectionFilterModal: React.FC<{
  doc: DrawingDocument;
  entities: CadEntity[];
  currentSelectedCount: number;
  onApply: (matchedIds: string[], mode: 'replace' | 'add' | 'remove' | 'isolate') => void;
  onClose: () => void;
}> = ({ doc, entities, currentSelectedCount, onApply, onClose }) => {
  const [namedFilters, setNamedFilters] = useState<NamedSelectionFilter[]>(() =>
    loadNamedSelectionFilters()
  );
  const [selectedPresetId, setSelectedPresetId] = useState<string>('');
  const [combinator, setCombinator] = useState<SelectionFilterCombinator>('AND');
  const [excludeLocked, setExcludeLocked] = useState(false);
  const [rules, setRules] = useState<SelectionFilterRule[]>([
    { id: 'rule_1', field: 'type', operator: '=', value: 'line' },
  ]);
  const [presetName, setPresetName] = useState('');
  const [mode, setMode] = useState<'replace' | 'add' | 'remove' | 'isolate'>('replace');

  const matched = useMemo(
    () => evaluateSelectionFilter(entities, doc.layers, doc.blocks, combinator, rules, excludeLocked),
    [combinator, doc.blocks, doc.layers, entities, excludeLocked, rules]
  );

  const loadPreset = (id: string) => {
    setSelectedPresetId(id);
    const found = namedFilters.find((f) => f.id === id);
    if (!found) return;
    setCombinator(found.combinator);
    setExcludeLocked(found.excludeLocked);
    setRules(found.rules.map((r) => ({ ...r })));
    setPresetName(found.name);
  };

  const savePreset = () => {
    const clean = presetName.trim();
    if (!clean || rules.length === 0) return;
    const existing = namedFilters.find((f) => f.name.toLowerCase() === clean.toLowerCase());
    const nextItem: NamedSelectionFilter = {
      id: existing?.id || `flt_${Date.now().toString(36)}`,
      name: clean,
      combinator,
      excludeLocked,
      rules: rules.map((r) => ({ ...r })),
    };
    const nextList = existing
      ? namedFilters.map((f) => (f.id === existing.id ? nextItem : f))
      : [...namedFilters, nextItem];
    setNamedFilters(nextList);
    setSelectedPresetId(nextItem.id);
    saveNamedSelectionFilters(nextList);
  };

  const deletePreset = () => {
    if (!selectedPresetId) return;
    const nextList = namedFilters.filter((f) => f.id !== selectedPresetId);
    setNamedFilters(nextList);
    setSelectedPresetId('');
    saveNamedSelectionFilters(nextList);
  };

  const addRule = () => {
    setRules((prev) => [
      ...prev,
      { id: `rule_${Date.now().toString(36)}_${prev.length}`, field: 'layer', operator: '=', value: '0' },
    ]);
  };

  const updateRule = (id: string, patch: Partial<SelectionFilterRule>) => {
    setRules((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const removeRule = (id: string) => {
    setRules((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));
  };

  const fieldOptions: Array<{ value: SelectionFilterField; label: string }> = [
    { value: 'type', label: 'Object Type' },
    { value: 'layer', label: 'Layer Name' },
    { value: 'color', label: 'Color' },
    { value: 'linetype', label: 'Linetype' },
    { value: 'lineweight', label: 'Lineweight (mm)' },
    { value: 'text', label: 'Text / Label' },
    { value: 'blockName', label: 'Block Name' },
    { value: 'length', label: 'Length / Perimeter' },
    { value: 'radius', label: 'Radius' },
    { value: 'area', label: 'Area' },
  ];

  const operatorOptions: Array<{ value: SelectionFilterOperator; label: string }> = [
    { value: '=', label: '=' },
    { value: '!=', label: '!=' },
    { value: 'contains', label: '~' },
    { value: '>', label: '>' },
    { value: '<', label: '<' },
    { value: '>=', label: '>=' },
    { value: '<=', label: '<=' },
  ];

  return (
    <ModalShell
      title="Object Selection Filters (FILTER)"
      subtitle="Build multi-criteria AutoCAD filter sets with wildcards (*), boolean AND/OR, and geometric comparisons"
      onClose={onClose}
      width="max-w-2xl"
    >
      <div className="space-y-3 text-xs text-[#cbd5e1]">
        {/* Named Filter Presets */}
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto_auto] gap-2 items-end bg-[#081323] border border-[#1b3456] rounded p-2.5">
          <Field label="Saved Filter Preset">
            <select
              value={selectedPresetId}
              onChange={(e) => loadPreset(e.target.value)}
              className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1.5 text-white"
            >
              <option value="">-- Custom Filter --</option>
              {namedFilters.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.combinator}, {f.rules.length} rules)
                </option>
              ))}
            </select>
          </Field>
          <Field label="Save As Name">
            <input
              type="text"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder="e.g. Doors Layer 0"
              className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1.5 text-white"
            />
          </Field>
          <button
            type="button"
            disabled={!presetName.trim()}
            onClick={savePreset}
            className="px-2.5 py-1.5 rounded bg-[#0e2036] hover:bg-[#132844] border border-[#23416b] text-[#e2e8f0] disabled:opacity-40"
          >
            Save
          </button>
          <button
            type="button"
            disabled={!selectedPresetId}
            onClick={deletePreset}
            className="px-2 py-1.5 rounded bg-[#0e2036] hover:bg-[#7f1d1d]/50 border border-[#23416b] text-[#fca5a5] disabled:opacity-35"
            title="Delete preset"
          >
            <Trash2 size={13} />
          </button>
        </div>

        {/* Combinator & Rules */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-[#94a3b8]">Match logic:</span>
            {(['AND', 'OR'] as const).map((comb) => (
              <button
                key={comb}
                type="button"
                onClick={() => setCombinator(comb)}
                className={`px-2.5 py-1 rounded border text-[11px] font-semibold ${
                  combinator === comb
                    ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8]'
                    : 'bg-[#0a1728] border-[#1b3456] text-[#cbd5e1]'
                }`}
              >
                {comb === 'AND' ? 'Match ALL (AND)' : 'Match ANY (OR)'}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-1.5 cursor-pointer text-[11px]">
            <input
              type="checkbox"
              checked={excludeLocked}
              onChange={(e) => setExcludeLocked(e.target.checked)}
            />
            <span>Exclude locked layers</span>
          </label>
        </div>

        <div className="space-y-1.5 max-h-52 overflow-y-auto cad-scroll pr-0.5">
          {rules.map((rule, idx) => (
            <div
              key={rule.id}
              className="grid grid-cols-[26px_145px_72px_1fr_28px] gap-1.5 items-center bg-[#081323] border border-[#1b3456] rounded p-1.5"
            >
              <span className="text-[10px] font-mono-cad text-[#64748b] text-center">
                {idx === 0 ? 'IF' : combinator}
              </span>
              <select
                value={rule.field}
                onChange={(e) => updateRule(rule.id, { field: e.target.value as SelectionFilterField })}
                className="bg-[#071120] border border-[#1b3456] rounded px-1.5 py-1 text-white text-[11px]"
              >
                {fieldOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <select
                value={rule.operator}
                onChange={(e) => updateRule(rule.id, { operator: e.target.value as SelectionFilterOperator })}
                className="bg-[#071120] border border-[#1b3456] rounded px-1.5 py-1 text-white text-[11px] font-mono-cad"
              >
                {operatorOptions.map((op) => (
                  <option key={op.value} value={op.value}>
                    {op.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={rule.value}
                onChange={(e) => updateRule(rule.id, { value: e.target.value })}
                placeholder="Value (e.g. line, circle, 0, BYLAYER, *WALL*, 500)"
                className="bg-[#071120] border border-[#1b3456] rounded px-2 py-1 text-white text-[11px] font-mono-cad"
              />
              <button
                type="button"
                disabled={rules.length <= 1}
                onClick={() => removeRule(rule.id)}
                className="p-1 rounded text-[#94a3b8] hover:text-[#f87171] disabled:opacity-30"
                aria-label="Remove filter rule"
              >
                <X size={12} />
              </button>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={addRule}
            className="px-2.5 py-1 rounded bg-[#0e2036] hover:bg-[#132844] border border-[#23416b] text-[#38bdf8] text-[11px] font-medium"
          >
            + Add Filter Rule
          </button>
          <div className="text-[11px] text-[#94a3b8]">
            Matched: <strong className="text-[#38bdf8] font-mono-cad">{matched.length}</strong> object(s)
          </div>
        </div>

        {/* Apply Mode */}
        <div className="grid grid-cols-4 gap-1.5 pt-1">
          {(
            [
              { id: 'replace', label: 'New Set', disabled: false },
              { id: 'add', label: 'Add to Sel', disabled: currentSelectedCount === 0 },
              { id: 'remove', label: 'Remove', disabled: currentSelectedCount === 0 },
              { id: 'isolate', label: 'Select & Isolate', disabled: matched.length === 0 },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              disabled={opt.disabled}
              onClick={() => setMode(opt.id)}
              className={`py-1.5 px-2 rounded border text-[11px] font-medium disabled:opacity-35 ${
                mode === opt.id
                  ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8]'
                  : 'bg-[#0a1728] border-[#1b3456] text-[#cbd5e1]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded bg-[#0e2036] border border-[#1b3456] text-[#cbd5e1] hover:text-white"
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
            Apply ({matched.length})
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export const SaveWorkspaceModal: React.FC<{
  profiles: WorkspaceProfile[];
  activeProfile: WorkspaceProfile;
  currentToolbarConfig: WorkspaceToolbarConfig;
  currentPanelDockConfig: WorkspacePanelDockConfig;
  currentBasePreset: 'drafting' | 'classic' | 'modeling3d' | 'world3d';
  currentModuleMode: '2d' | '3d' | 'split';
  onSave: (name: string, overwriteId?: string) => void;
  onClose: () => void;
}> = ({
  profiles,
  activeProfile,
  currentToolbarConfig,
  currentPanelDockConfig,
  currentBasePreset,
  currentModuleMode,
  onSave,
  onClose,
}) => {
  const customProfiles = profiles.filter((p) => !p.builtIn);
  const [name, setName] = useState<string>(
    activeProfile.builtIn ? `${activeProfile.name} Custom` : activeProfile.name
  );
  const [overwriteId, setOverwriteId] = useState<string | undefined>(
    activeProfile.builtIn ? undefined : activeProfile.id
  );

  const visibleToolbars = ALL_TOOLBAR_IDS.filter((id) => currentToolbarConfig[id].visible);
  const matchedExisting = profiles.find(
    (p) => !p.builtIn && p.name.toLowerCase() === name.trim().toLowerCase()
  );
  const resolvedOverwriteId = overwriteId || matchedExisting?.id;

  const submit = () => {
    const clean = name.trim();
    if (!clean) return;
    onSave(clean, resolvedOverwriteId);
    onClose();
  };

  return (
    <ModalShell
      title="Save Workspace"
      subtitle="Save your customized toolbars, palettes & layout (WSSAVE)"
      onClose={onClose}
      width="max-w-md"
    >
      <div className="space-y-3 text-xs text-[#cbd5e1]">
        <Field label="Workspace Name">
          <input
            type="text"
            autoFocus
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setOverwriteId(undefined);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                submit();
              }
            }}
            placeholder="e.g. My Architectural Classic"
            className="w-full px-2.5 py-1.5 rounded bg-[#071120] border border-[#1b3456] focus:border-[#38bdf8] text-white focus:outline-none"
          />
        </Field>

        {customProfiles.length > 0 && (
          <div className="space-y-1">
            <div className="text-[11px] text-[#94a3b8]">Or overwrite an existing custom workspace:</div>
            <div className="flex flex-wrap gap-1.5">
              {customProfiles.map((cp) => {
                const selected = resolvedOverwriteId === cp.id;
                return (
                  <button
                    key={cp.id}
                    type="button"
                    onClick={() => {
                      setName(cp.name);
                      setOverwriteId(cp.id);
                    }}
                    className={`px-2 py-1 rounded border text-[11px] transition-colors ${
                      selected
                        ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8]'
                        : 'bg-[#0a1728] border-[#1b3456] text-[#cbd5e1] hover:text-white'
                    }`}
                  >
                    {cp.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="rounded bg-[#081323] border border-[#1b3456] p-2.5 space-y-1.5 text-[11px]">
          <div className="font-semibold text-[#94a3b8] uppercase text-[10px]">
            Current Layout Snapshot
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#94a3b8]">Interface Mode</span>
            <span className="text-white font-medium">
              {currentBasePreset === 'classic'
                ? 'CAD Classic (Menu + Toolbars)'
                : currentBasePreset === 'world3d'
                  ? '3D World (Civil 3D)'
                  : currentBasePreset === 'modeling3d'
                    ? '3D Modeling'
                    : 'Drafting & Annotation (Ribbon)'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#94a3b8]">Viewport Module</span>
            <span className="text-[#38bdf8] font-mono-cad uppercase">{currentModuleMode}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#94a3b8] shrink-0">Open Toolbars</span>
            <span className="text-[#e2e8f0] text-right truncate">
              {visibleToolbars.length === 0
                ? 'None (Clean)'
                : visibleToolbars
                    .map((id) => `${TOOLBAR_DISPLAY_LABELS[id]} (${currentToolbarConfig[id].dock})`)
                    .join(', ')}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#94a3b8]">Layers &amp; Palettes</span>
            <span className="text-[#e2e8f0]">
              {currentPanelDockConfig.visible
                ? `Visible · Docked ${currentPanelDockConfig.dock}`
                : 'Hidden (Off)'}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded bg-[#0e2036] border border-[#1b3456] text-[#cbd5e1] hover:text-white"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!name.trim()}
            onClick={submit}
            className="px-4 py-1.5 rounded bg-[#38bdf8] hover:bg-[#7dd3fc] disabled:opacity-40 text-[#0f172a] font-semibold"
          >
            {resolvedOverwriteId ? 'Replace Workspace' : 'Save Workspace'}
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export const WorkspaceSettingsDialog: React.FC<{
  workspaceSystem: WorkspaceSystemState;
  onUpdateWorkspaceSystem: (next: WorkspaceSystemState) => void;
  onSelectWorkspace: (profileId: string) => void;
  onResetBuiltIn: (id: BuiltInWorkspaceId) => void;
  onOpenSaveAs: () => void;
  onOpenCustomize: () => void;
  onClose: () => void;
}> = ({
  workspaceSystem,
  onUpdateWorkspaceSystem,
  onSelectWorkspace,
  onResetBuiltIn,
  onOpenSaveAs,
  onOpenCustomize,
  onClose,
}) => {
  const [draftState, setDraftState] = useState<WorkspaceSystemState>(workspaceSystem);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  useEffect(() => {
    setDraftState(workspaceSystem);
  }, [workspaceSystem]);

  const applyAndClose = () => {
    onUpdateWorkspaceSystem(draftState);
    onClose();
  };

  return (
    <ModalShell
      title="Workspace Settings"
      subtitle="Configure startup workspace, custom profiles & auto-save (WSSETTINGS)"
      onClose={onClose}
      width="max-w-xl"
    >
      <div className="space-y-3.5 text-xs text-[#cbd5e1]">
        {/* My Workspace Startup Selector */}
        <div className="rounded bg-[#081323] border border-[#1b3456] p-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-semibold text-white">My Workspace</div>
            <div className="text-[11px] text-[#94a3b8]">
              Default workspace profile ({BUILT_IN_WORKSPACE_META.drafting.name} by default)
            </div>
          </div>
          <select
            value={draftState.myWorkspaceId}
            onChange={(e) => setDraftState((prev) => ({ ...prev, myWorkspaceId: e.target.value }))}
            className="bg-[#071120] border border-[#1b3456] rounded px-2.5 py-1 text-white min-w-[190px]"
          >
            {draftState.profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        {/* Workspace List */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[#94a3b8]">
              Menu Display &amp; Saved Workspaces
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSaveAs();
                }}
                className="px-2 py-1 rounded bg-[#0a1728] hover:bg-[#132844] border border-[#38bdf8]/50 text-[#38bdf8] text-[10.5px] font-medium"
              >
                + Save Current As...
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCustomize();
                }}
                className="px-2 py-1 rounded bg-[#0e2036] hover:bg-[#132844] border border-[#1b3456] text-[#cbd5e1] text-[10.5px]"
              >
                Customize...
              </button>
            </div>
          </div>

          <div className="max-h-60 overflow-y-auto cad-scroll border border-[#1b3456] rounded bg-[#081323] divide-y divide-[#1b3456]">
            {draftState.profiles.map((p) => {
              const isActive = draftState.activeWorkspaceId === p.id;
              const openToolbars = ALL_TOOLBAR_IDS.filter((tb) => p.toolbarConfig[tb]?.visible);
              const customList = draftState.profiles.filter((x) => !x.builtIn);
              const customIdx = customList.findIndex((x) => x.id === p.id);

              return (
                <div
                  key={p.id}
                  className={`px-3 py-2 flex items-center justify-between gap-2 ${
                    isActive ? 'bg-[#38bdf8]/10' : 'hover:bg-[#0a1728]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {isActive ? (
                        <Check size={12} className="text-[#38bdf8] stroke-[2.6] shrink-0" />
                      ) : (
                        <span className="w-3 shrink-0" />
                      )}
                      {editingId === p.id ? (
                        <input
                          type="text"
                          autoFocus
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          onBlur={() => {
                            if (editingName.trim()) {
                              setDraftState((prev) =>
                                renameCustomWorkspaceProfile(prev, p.id, editingName)
                              );
                            }
                            setEditingId(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              if (editingName.trim()) {
                                setDraftState((prev) =>
                                  renameCustomWorkspaceProfile(prev, p.id, editingName)
                                );
                              }
                              setEditingId(null);
                            } else if (e.key === 'Escape') {
                              setEditingId(null);
                            }
                          }}
                          className="px-1.5 py-0.5 rounded bg-[#071120] border border-[#38bdf8] text-white text-xs focus:outline-none"
                        />
                      ) : (
                        <span className="font-semibold text-white truncate">{p.name}</span>
                      )}
                      <span
                        className={`px-1.5 py-0.2 rounded text-[9.5px] font-medium border ${
                          p.builtIn
                            ? 'bg-[#0e2036] border-[#1b3456] text-[#94a3b8]'
                            : 'bg-[#1a2e22] border-[#22c55e]/40 text-[#4ade80]'
                        }`}
                      >
                        {p.builtIn ? 'Built-in' : 'Custom'}
                      </span>
                    </div>
                    <div className="pl-5 text-[10.5px] text-[#94a3b8] truncate">
                      {openToolbars.length === 0
                        ? 'Toolbars: None'
                        : `Toolbars: ${openToolbars.map((id) => TOOLBAR_DISPLAY_LABELS[id]).join(', ')}`}
                      {' · '}
                      {p.panelDockConfig.visible
                        ? `Palettes: ${p.panelDockConfig.dock}`
                        : 'Palettes: Off'}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {!isActive && (
                      <button
                        type="button"
                        onClick={() => {
                          setDraftState((prev) => ({ ...prev, activeWorkspaceId: p.id }));
                          onSelectWorkspace(p.id);
                        }}
                        className="px-2 py-1 rounded bg-[#0e2036] hover:bg-[#38bdf8] hover:text-[#0f172a] border border-[#1b3456] text-[10.5px] font-medium text-[#e2e8f0]"
                      >
                        Set Current
                      </button>
                    )}
                    {p.builtIn ? (
                      <button
                        type="button"
                        title="Reset built-in preset back to factory defaults"
                        onClick={() => {
                          const { nextState } = resetBuiltInWorkspaceProfile(
                            draftState,
                            p.id as BuiltInWorkspaceId
                          );
                          setDraftState(nextState);
                          onResetBuiltIn(p.id as BuiltInWorkspaceId);
                        }}
                        className="p-1 rounded bg-[#0e2036] hover:bg-[#132844] text-[#94a3b8] hover:text-[#fde68a]"
                      >
                        <RotateCcw size={12} />
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={customIdx <= 0}
                          title="Move Up"
                          onClick={() =>
                            setDraftState((prev) => moveCustomWorkspaceProfile(prev, p.id, -1))
                          }
                          className="p-1 rounded bg-[#0e2036] hover:bg-[#132844] disabled:opacity-30 text-[#cbd5e1]"
                        >
                          <ArrowUp size={12} />
                        </button>
                        <button
                          type="button"
                          disabled={customIdx >= customList.length - 1}
                          title="Move Down"
                          onClick={() =>
                            setDraftState((prev) => moveCustomWorkspaceProfile(prev, p.id, 1))
                          }
                          className="p-1 rounded bg-[#0e2036] hover:bg-[#132844] disabled:opacity-30 text-[#cbd5e1]"
                        >
                          <ArrowDown size={12} />
                        </button>
                        <button
                          type="button"
                          title="Rename custom workspace"
                          onClick={() => {
                            setEditingId(p.id);
                            setEditingName(p.name);
                          }}
                          className="px-1.5 py-0.5 rounded bg-[#0e2036] hover:bg-[#132844] text-[#cbd5e1] text-[10.5px]"
                        >
                          Rename
                        </button>
                        <button
                          type="button"
                          title="Delete custom workspace"
                          onClick={() =>
                            setDraftState((prev) => deleteCustomWorkspaceProfile(prev, p.id))
                          }
                          className="p-1 rounded bg-[#0e2036] hover:bg-[#3b1c22] text-[#94a3b8] hover:text-[#f87171]"
                        >
                          <Trash2 size={12} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* When Switching Workspaces */}
        <div className="rounded bg-[#081323] border border-[#1b3456] p-3 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[#94a3b8]">
            When Switching Workspaces
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="ws_save_mode"
              checked={!draftState.autoSaveChanges}
              onChange={() => setDraftState((prev) => ({ ...prev, autoSaveChanges: false }))}
              className="accent-[#38bdf8]"
            />
            <span>Do not save changes to workspace (keep built-in &amp; saved layouts clean)</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="ws_save_mode"
              checked={draftState.autoSaveChanges}
              onChange={() => setDraftState((prev) => ({ ...prev, autoSaveChanges: true }))}
              className="accent-[#38bdf8]"
            />
            <span>Automatically save workspace changes</span>
          </label>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded bg-[#0e2036] border border-[#1b3456] text-[#cbd5e1] hover:text-white"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={applyAndClose}
            className="px-4 py-1.5 rounded bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0f172a] font-semibold"
          >
            OK
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export const AboutModal: React.FC<{
  onClose: () => void;
  onOpenAcknowledgements?: () => void;
}> = ({ onClose, onOpenAcknowledgements }) => (
  <ModalShell title="About CAD MASTER" onClose={onClose} width="max-w-md">
    <div className="space-y-3 text-xs text-[#cbd5e1]">
      <div className="flex items-center gap-3.5">
        <div className="w-14 h-14 rounded-lg bg-[#091833] border border-[#38bdf8]/45 overflow-hidden flex items-center justify-center shrink-0 shadow-md">
          <img
            src="./app-icon.png"
            alt="CAD MASTER Logo"
            width={56}
            height={56}
            referrerPolicy="no-referrer"
            className="w-14 h-14 object-cover"
          />
        </div>
        <div>
          <div className="text-sm font-bold text-white">CAD MASTER</div>
          <div className="text-[11px] text-[#7dd3fc] font-medium">
            Professional CAD &amp; Railway Design Software
          </div>
          <div className="text-[10.5px] text-[#94a3b8] mt-0.5">
            Building Design · Infrastructure · Railway Track · Engineering Drafting
          </div>
        </div>
      </div>
      <p className="text-[#94a3b8] leading-relaxed">
        Engineered with a shared precision 2D/3D computational geometry core supporting Windows Desktop (Electron), Android Phone &amp; Tablet (Capacitor), and Web. Features full OSNAP precision snapping, associative dimensions, universal AutoCAD hatch &amp; gradient patterns, layer management, DXF/DWG interoperability, and Vector PDF plotting.
      </p>
      {onOpenAcknowledgements && (
        <div className="pt-2 border-t border-[#1b3456] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onOpenAcknowledgements}
            className="px-3 py-1.5 rounded-md border border-[#38bdf8]/40 bg-[#0b1f3a] hover:bg-[#123059] text-[#bae6fd] text-[11.5px] font-medium transition-colors"
          >
            Open Source Acknowledgements…
          </button>
        </div>
      )}
    </div>
  </ModalShell>
);

const ModalShell: React.FC<{
  title: string;
  subtitle?: string;
  onClose: () => void;
  width?: string;
  children: React.ReactNode;
}> = ({ title, subtitle, onClose, width = 'max-w-lg', children }) => (
  <UniversalWindow
    title={title}
    subtitle={subtitle}
    width={width}
    onClose={onClose}
    bodyClassName="p-4"
  >
    {children}
  </UniversalWindow>
);

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <label className="block space-y-1">
    <span className="text-[11px] text-[#94a3b8] block">{label}</span>
    {children}
  </label>
);
