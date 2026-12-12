import React, { useMemo, useState } from 'react';
import {
  Check,
  Columns,
  Grid,
  Lock,
  Maximize2,
  Plus,
  Trash2,
  Unlock,
} from 'lucide-react';
import { UniversalWindow } from './UniversalWindow';
import {
  MULTI_VIEWPORT_PRESETS,
  VIEWPORT_SCALE_OPTIONS,
  computePresetPaperRects,
  formatViewportScaleLabel,
  generateMultiViewportsForLayout,
  parseViewportScaleInput,
  type MultiViewportPresetId,
  type MultiViewportSlotConfig,
} from '../engine/multiViewport';
import { PAPER_DIMENSIONS_MM } from '../engine/pdfPrint';
import { createId, getDocumentBBox } from '../engine/math';
import type {
  DrawingDocument,
  LayoutTab,
  PaperViewport,
  VisualStyleId,
} from '../engine/types';

interface MultiViewportModalProps {
  doc: DrawingDocument;
  onUpdateDocument: (updater: (prev: DrawingDocument) => DrawingDocument, recordUndo?: boolean) => void;
  onSwitchLayout: (layoutId: string, updatedDoc?: DrawingDocument) => void;
  onStartCornerDraw: () => void;
  onEnterMspace: (vpId: string) => void;
  onNotify: (msg: string, kind?: 'success' | 'error') => void;
  onClose: () => void;
}

export const MultiViewportModal: React.FC<MultiViewportModalProps> = ({
  doc,
  onUpdateDocument,
  onSwitchLayout,
  onStartCornerDraw,
  onEnterMspace,
  onNotify,
  onClose,
}) => {
  const paperLayouts = useMemo(() => doc.layouts.filter((l) => !l.isModel), [doc.layouts]);
  const initialLayoutId =
    paperLayouts.find((l) => l.id === doc.activeLayoutId)?.id || paperLayouts[0]?.id || '';

  const [targetLayoutId, setTargetLayoutId] = useState<string>(initialLayoutId);
  const [preset, setPreset] = useState<MultiViewportPresetId>('two_vertical');
  const [gridRows, setGridRows] = useState<number>(2);
  const [gridCols, setGridCols] = useState<number>(2);
  const [gapMm, setGapMm] = useState<number>(6);
  const [replaceExisting, setReplaceExisting] = useState<boolean>(true);
  const [slots, setSlots] = useState<MultiViewportSlotConfig[]>(() => [
    { name: 'VP 1 (Plan)', modelScale: 0.02, visualStyle: '2d_wireframe', locked: false, showBorder: true },
    { name: 'VP 2 (Detail)', modelScale: 0.05, visualStyle: '2d_wireframe', locked: false, showBorder: true },
    { name: 'VP 3 (Section)', modelScale: 0.1, visualStyle: '2d_wireframe', locked: false, showBorder: true },
    { name: 'VP 4 (Key)', modelScale: 0.01, visualStyle: '2d_wireframe', locked: false, showBorder: true },
  ]);

  const targetLayout: LayoutTab | undefined =
    paperLayouts.find((l) => l.id === targetLayoutId) || paperLayouts[0];

  const requiredSlotCount = useMemo(() => {
    if (preset === 'custom_grid') return Math.max(1, Math.min(12, gridRows * gridCols));
    return MULTI_VIEWPORT_PRESETS.find((p) => p.id === preset)?.count || 1;
  }, [preset, gridRows, gridCols]);

  const effectiveSlots: MultiViewportSlotConfig[] = useMemo(() => {
    const fallbackScales = [0.02, 0.05, 0.1, 0.01, 0.04, 0.005];
    const out: MultiViewportSlotConfig[] = [];
    for (let i = 0; i < requiredSlotCount; i++) {
      out.push(
        slots[i] || {
          name: `VP ${i + 1}`,
          modelScale: fallbackScales[i % fallbackScales.length],
          visualStyle: '2d_wireframe',
          locked: false,
          showBorder: true,
        }
      );
    }
    return out;
  }, [requiredSlotCount, slots]);

  const selectPreset = (nextPreset: MultiViewportPresetId) => {
    setPreset(nextPreset);
    const meta = MULTI_VIEWPORT_PRESETS.find((p) => p.id === nextPreset);
    if (meta && nextPreset !== 'custom_grid') {
      setSlots((prev) =>
        meta.defaultSlots.map((def, i) => ({
          ...def,
          locked: prev[i]?.locked ?? false,
          showBorder: prev[i]?.showBorder ?? true,
        }))
      );
    }
  };

  const updateSlot = (idx: number, patch: Partial<MultiViewportSlotConfig>) => {
    setSlots((prev) => {
      const next = [...effectiveSlots];
      next[idx] = { ...next[idx], ...patch };
      // Preserve any extra slots beyond current count
      for (let j = next.length; j < prev.length; j++) next.push(prev[j]);
      return next;
    });
  };

  const previewDims = useMemo(() => {
    const ps = targetLayout?.paperSize || 'A3';
    const ori = targetLayout?.orientation || 'landscape';
    const dims = PAPER_DIMENSIONS_MM[ps] || PAPER_DIMENSIONS_MM.A3;
    const sw = ori === 'landscape' ? dims.height : dims.width;
    const sh = ori === 'landscape' ? dims.width : dims.height;
    const rects = computePresetPaperRects(preset, sw, sh, {
      marginMm: 16,
      gapMm,
      titleBlockClearanceMm: targetLayout?.showTitleBlock === false ? 18 : 34,
      gridRows,
      gridCols,
    });
    return { sw, sh, rects };
  }, [targetLayout, preset, gapMm, gridRows, gridCols]);

  const handleApplyPreset = () => {
    if (!targetLayout) return;
    const created = generateMultiViewportsForLayout(targetLayout, doc.entities, doc.blocks, {
      preset,
      slots: effectiveSlots,
      gapMm,
      gridRows,
      gridCols,
      baseIndexOffset: replaceExisting ? 0 : targetLayout.viewports.length,
    });

    let updatedDoc: DrawingDocument | null = null;
    onUpdateDocument((prev) => {
      const next: DrawingDocument = {
        ...prev,
        layouts: prev.layouts.map((l) =>
          l.id === targetLayout.id
            ? {
                ...l,
                viewports: replaceExisting ? created : [...l.viewports, ...created],
              }
            : l
        ),
      };
      updatedDoc = next;
      return next;
    }, true);

    if (doc.activeLayoutId !== targetLayout.id) {
      onSwitchLayout(targetLayout.id, updatedDoc || undefined);
    }
    onNotify(
      `Applied ${created.length} viewport(s) with individual scales on "${targetLayout.name}".`,
      'success'
    );
    onClose();
  };

  const handleAddSingleViewportAtNextSlot = () => {
    if (!targetLayout) return;
    const dims = PAPER_DIMENSIONS_MM[targetLayout.paperSize] || PAPER_DIMENSIONS_MM.A3;
    const sw = targetLayout.orientation === 'landscape' ? dims.height : dims.width;
    const sh = targetLayout.orientation === 'landscape' ? dims.width : dims.height;
    const idx = targetLayout.viewports.length;
    const bbox = getDocumentBBox(doc.entities, doc.blocks);
    const w = Math.max(45, Math.round(sw * 0.36));
    const h = Math.max(40, Math.round(sh * 0.36));
    const newVp: PaperViewport = {
      id: createId('vp'),
      name: `VP ${idx + 1}`,
      x: 20 + ((idx * 24) % Math.max(24, sw - w - 36)),
      y: 20 + ((idx * 20) % Math.max(24, sh - h - 46)),
      width: w,
      height: h,
      modelCenter: bbox
        ? { x: (bbox.minX + bbox.maxX) / 2, y: (bbox.minY + bbox.maxY) / 2 }
        : { x: 0, y: 0 },
      modelScale: 0.02,
      annoScaleRatio: 50,
      locked: false,
      showBorder: true,
      visualStyle: '2d_wireframe',
    };
    onUpdateDocument(
      (prev) => ({
        ...prev,
        layouts: prev.layouts.map((l) =>
          l.id === targetLayout.id ? { ...l, viewports: [...l.viewports, newVp] } : l
        ),
      }),
      true
    );
    onNotify(`Added "${newVp.name}" (1:50) to ${targetLayout.name}.`, 'success');
  };

  const updateExistingVp = (vpId: string, patch: Partial<PaperViewport>) => {
    if (!targetLayout) return;
    onUpdateDocument(
      (prev) => ({
        ...prev,
        layouts: prev.layouts.map((l) =>
          l.id === targetLayout.id
            ? {
                ...l,
                viewports: l.viewports.map((v) => (v.id === vpId ? { ...v, ...patch } : v)),
              }
            : l
        ),
      }),
      true
    );
  };

  const deleteExistingVp = (vpId: string) => {
    if (!targetLayout) return;
    onUpdateDocument(
      (prev) => ({
        ...prev,
        layouts: prev.layouts.map((l) =>
          l.id === targetLayout.id
            ? { ...l, viewports: l.viewports.filter((v) => v.id !== vpId) }
            : l
        ),
      }),
      true
    );
  };

  return (
    <UniversalWindow
      title="Multi-Viewport Builder & Individual Scale Manager (MVIEW / VPORTS)"
      subtitle="Create multi-viewport paper sheets with independent scale, visual style, and lock controls"
      width="max-w-4xl"
      onClose={onClose}
      bodyClassName="p-3.5 text-xs space-y-3"
    >
      {/* Target Layout Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#161a22] border border-[#2f3644] rounded p-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[11px] font-semibold text-[#94a3b8]">Target Layout:</span>
          <select
            value={targetLayout?.id || ''}
            onChange={(e) => setTargetLayoutId(e.target.value)}
            className="bg-[#11141a] border border-[#384152] rounded px-2 py-1 text-white font-medium"
          >
            {paperLayouts.map((lay) => (
              <option key={lay.id} value={lay.id}>
                {lay.name} ({lay.paperSize} {lay.orientation} · {lay.viewports.length} VP)
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleAddSingleViewportAtNextSlot}
            className="px-2 py-1 rounded bg-[#232b38] hover:bg-[#38bdf8] hover:text-[#0f172a] border border-[#3a4558] text-[#e2e8f0] font-medium flex items-center gap-1 transition-colors"
          >
            <Plus size={12} />
            Quick +1 Viewport
          </button>
          <button
            type="button"
            onClick={() => {
              if (targetLayout && doc.activeLayoutId !== targetLayout.id) {
                onSwitchLayout(targetLayout.id);
              }
              onClose();
              onStartCornerDraw();
            }}
            className="px-2 py-1 rounded bg-[#1d2836] hover:bg-[#38bdf8]/20 border border-[#38bdf8]/50 text-[#7dd3fc] font-medium flex items-center gap-1"
          >
            <Maximize2 size={11} />
            Draw Custom VP on Sheet (2 Corners)
          </button>
        </div>

        <div className="flex items-center gap-2 text-[11px]">
          <label className="flex items-center gap-1 text-[#cbd5e1]">
            <span>Gap (mm):</span>
            <input
              type="number"
              min={0}
              max={30}
              value={gapMm}
              onChange={(e) => setGapMm(Math.max(0, Math.min(30, Number(e.target.value) || 0)))}
              className="w-12 bg-[#11141a] border border-[#384152] rounded px-1.5 py-0.5 text-white tabular-nums"
            />
          </label>
          <label className="flex items-center gap-1.5 text-[#cbd5e1] cursor-pointer">
            <input
              type="checkbox"
              checked={replaceExisting}
              onChange={(e) => setReplaceExisting(e.target.checked)}
              className="accent-[#38bdf8]"
            />
            <span>Replace existing VPs</span>
          </label>
        </div>
      </div>

      {/* Main Split: Presets + Live Preview (Left) | Individual Viewport Scales (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-5 space-y-2.5 bg-[#161a22] border border-[#2f3644] rounded p-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-semibold uppercase tracking-wide text-[#94a3b8] flex items-center gap-1.5">
              <Columns size={12} className="text-[#38bdf8]" />
              Viewport Arrangement Preset
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {MULTI_VIEWPORT_PRESETS.map((p) => {
              const active = preset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => selectPreset(p.id)}
                  className={`px-2 py-1.5 rounded border text-left transition-colors ${
                    active
                      ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-white'
                      : 'bg-[#12161d] border-[#2d3544] text-[#cbd5e1] hover:border-[#49566e]'
                  }`}
                >
                  <div className="font-semibold text-[11px] flex items-center justify-between">
                    <span>{p.label}</span>
                    <span className="text-[9.5px] text-[#38bdf8] tabular-nums">
                      {p.id === 'custom_grid' ? `${gridRows}×${gridCols}` : `${p.count} VP`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {preset === 'custom_grid' && (
            <div className="flex items-center gap-3 bg-[#11141a] border border-[#303848] rounded px-2.5 py-1.5">
              <Grid size={13} className="text-[#38bdf8]" />
              <label className="flex items-center gap-1.5 text-[11px]">
                <span className="text-[#94a3b8]">Rows:</span>
                <input
                  type="number"
                  min={1}
                  max={4}
                  value={gridRows}
                  onChange={(e) => setGridRows(Math.max(1, Math.min(4, Number(e.target.value) || 1)))}
                  className="w-12 bg-[#1a1f28] border border-[#3a4458] rounded px-1.5 py-0.5 text-white tabular-nums"
                />
              </label>
              <label className="flex items-center gap-1.5 text-[11px]">
                <span className="text-[#94a3b8]">Cols:</span>
                <input
                  type="number"
                  min={1}
                  max={4}
                  value={gridCols}
                  onChange={(e) => setGridCols(Math.max(1, Math.min(4, Number(e.target.value) || 1)))}
                  className="w-12 bg-[#1a1f28] border border-[#3a4458] rounded px-1.5 py-0.5 text-white tabular-nums"
                />
              </label>
            </div>
          )}

          {/* Live Sheet Wireframe Preview */}
          <div className="bg-[#0e1218] border border-[#2a313f] rounded p-2.5 flex flex-col items-center gap-1.5">
            <svg
              viewBox={`0 0 ${previewDims.sw} ${previewDims.sh}`}
              className="w-full max-h-40 bg-[#f8fafc] rounded-xs border border-[#334155]"
            >
              <rect
                x={8}
                y={8}
                width={previewDims.sw - 16}
                height={previewDims.sh - 16}
                fill="none"
                stroke="#94a3b8"
                strokeWidth={1.5}
                strokeDasharray="4 3"
              />
              {targetLayout?.showTitleBlock !== false && (
                <rect
                  x={previewDims.sw - 168}
                  y={previewDims.sh - 30}
                  width={156}
                  height={20}
                  fill="#e2e8f0"
                  stroke="#475569"
                  strokeWidth={1.2}
                />
              )}
              {previewDims.rects.map((r, i) => {
                const slot = effectiveSlots[i];
                const scaleStr = slot?.autoFit
                  ? 'Fit'
                  : formatViewportScaleLabel(slot?.modelScale ?? 0.02);
                return (
                  <g key={i}>
                    <rect
                      x={r.x}
                      y={r.y}
                      width={r.width}
                      height={r.height}
                      fill="#0f172a"
                      stroke="#38bdf8"
                      strokeWidth={2}
                    />
                    <text
                      x={r.x + r.width / 2}
                      y={r.y + r.height / 2 - 2}
                      textAnchor="middle"
                      fill="#e2e8f0"
                      fontSize={Math.max(9, Math.min(16, r.height * 0.14))}
                      fontWeight="bold"
                    >
                      {slot?.name || `VP ${i + 1}`}
                    </text>
                    <text
                      x={r.x + r.width / 2}
                      y={r.y + r.height / 2 + 12}
                      textAnchor="middle"
                      fill="#38bdf8"
                      fontSize={Math.max(8, Math.min(13, r.height * 0.11))}
                    >
                      {scaleStr}
                    </text>
                  </g>
                );
              })}
            </svg>
            <span className="text-[10px] text-[#94a3b8]">
              Sheet: {targetLayout?.paperSize || 'A3'} ({previewDims.sw}×{previewDims.sh} mm)
            </span>
          </div>
        </div>

        {/* Right: Individual Scale per New Viewport */}
        <div className="lg:col-span-7 flex flex-col justify-between bg-[#161a22] border border-[#2f3644] rounded p-2.5 space-y-2">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-semibold uppercase tracking-wide text-[#94a3b8]">
                Individual Scale &amp; Display per Viewport ({effectiveSlots.length})
              </span>
            </div>

            <div className="max-h-64 overflow-y-auto cad-scroll space-y-1.5 pr-0.5">
              {effectiveSlots.map((slot, i) => {
                const isStdScale = VIEWPORT_SCALE_OPTIONS.some(
                  (o) => Math.abs(o.modelScale - slot.modelScale) < 1e-6
                );
                return (
                  <div
                    key={i}
                    className="grid grid-cols-12 items-center gap-1.5 bg-[#11151c] border border-[#2a3140] rounded px-2 py-1.5"
                  >
                    <div className="col-span-4 flex items-center gap-1.5">
                      <span className="w-5 h-5 rounded bg-[#38bdf8]/15 border border-[#38bdf8]/40 text-[#38bdf8] text-[10px] font-bold flex items-center justify-center shrink-0">
                        {i + 1}
                      </span>
                      <input
                        type="text"
                        value={slot.name}
                        onChange={(e) => updateSlot(i, { name: e.target.value })}
                        placeholder={`VP ${i + 1}`}
                        className="w-full min-w-0 bg-[#181d27] border border-[#333c4e] rounded px-1.5 py-0.5 text-white text-[11px]"
                      />
                    </div>

                    <div className="col-span-3">
                      <select
                        value={slot.autoFit ? 'auto' : String(slot.modelScale)}
                        onChange={(e) => {
                          if (e.target.value === 'auto') {
                            updateSlot(i, { autoFit: true });
                          } else {
                            updateSlot(i, {
                              autoFit: false,
                              modelScale: parseFloat(e.target.value) || 0.02,
                            });
                          }
                        }}
                        className="w-full bg-[#181d27] border border-[#333c4e] rounded px-1 py-0.5 text-white text-[11px] tabular-nums"
                      >
                        <option value="auto">Auto Fit</option>
                        {!isStdScale && !slot.autoFit && (
                          <option value={String(slot.modelScale)}>
                            {formatViewportScaleLabel(slot.modelScale)}
                          </option>
                        )}
                        {VIEWPORT_SCALE_OPTIONS.map((opt) => (
                          <option key={opt.label} value={String(opt.modelScale)}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-span-2">
                      <input
                        type="text"
                        defaultValue={slot.autoFit ? 'Fit' : formatViewportScaleLabel(slot.modelScale)}
                        key={`${i}_${slot.modelScale}_${slot.autoFit}`}
                        onBlur={(e) => {
                          const parsed = parseViewportScaleInput(e.target.value);
                          if (parsed && parsed > 0) {
                            updateSlot(i, { autoFit: false, modelScale: parsed });
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            const parsed = parseViewportScaleInput(e.currentTarget.value);
                            if (parsed && parsed > 0) {
                              updateSlot(i, { autoFit: false, modelScale: parsed });
                            }
                          }
                        }}
                        title="Type custom scale like 1:75 or 1:250 and press Enter"
                        className="w-full bg-[#181d27] border border-[#333c4e] rounded px-1.5 py-0.5 text-[#7dd3fc] font-mono-cad text-[10.5px] tabular-nums"
                      />
                    </div>

                    <div className="col-span-2">
                      <select
                        value={slot.visualStyle || '2d_wireframe'}
                        onChange={(e) =>
                          updateSlot(i, { visualStyle: e.target.value as VisualStyleId })
                        }
                        className="w-full bg-[#181d27] border border-[#333c4e] rounded px-1 py-0.5 text-[#cbd5e1] text-[10px]"
                      >
                        <option value="2d_wireframe">Wireframe</option>
                        <option value="shaded_fills">Shaded</option>
                        <option value="technical_blueprint">Blueprint</option>
                        <option value="monochrome_cad">Mono</option>
                      </select>
                    </div>

                    <div className="col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => updateSlot(i, { locked: !slot.locked })}
                        title={slot.locked ? 'Unlock Viewport Display' : 'Lock Viewport Display'}
                        className={`p-1 rounded border ${
                          slot.locked
                            ? 'bg-[#f59e0b]/20 border-[#f59e0b]/50 text-[#fbbf24]'
                            : 'bg-[#181d27] border-[#333c4e] text-[#94a3b8]'
                        }`}
                      >
                        {slot.locked ? <Lock size={11} /> : <Unlock size={11} />}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#29303e]">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded bg-[#232935] hover:bg-[#31394a] border border-[#3a4354] text-[#cbd5e1]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApplyPreset}
              className="px-3.5 py-1.5 rounded bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0f172a] font-semibold flex items-center gap-1.5"
            >
              <Check size={13} />
              {replaceExisting ? 'Create Multi-Viewport Layout' : 'Add Viewports to Sheet'}
            </button>
          </div>
        </div>
      </div>

      {/* Existing Viewports on Target Layout (Live Individual Scale Editor) */}
      {targetLayout && targetLayout.viewports.length > 0 && (
        <div className="bg-[#161a22] border border-[#2f3644] rounded p-2.5 space-y-1.5">
          <div className="text-[10.5px] font-semibold uppercase tracking-wide text-[#94a3b8]">
            Existing Viewports on "{targetLayout.name}" ({targetLayout.viewports.length})
          </div>
          <div className="max-h-36 overflow-y-auto cad-scroll divide-y divide-[#252b36]">
            {targetLayout.viewports.map((vp, idx) => (
              <div key={vp.id} className="flex flex-wrap items-center justify-between gap-2 py-1 text-[11px]">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[#64748b] font-mono-cad tabular-nums">#{idx + 1}</span>
                  <input
                    type="text"
                    value={vp.name || `Viewport ${idx + 1}`}
                    onChange={(e) => updateExistingVp(vp.id, { name: e.target.value })}
                    className="w-36 bg-[#11141a] border border-[#303848] rounded px-1.5 py-0.5 text-white text-[11px]"
                  />
                  <span className="text-[10px] text-[#64748b] tabular-nums">
                    {vp.width.toFixed(0)}×{vp.height.toFixed(0)}mm
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <select
                    value={String(vp.modelScale)}
                    onChange={(e) => {
                      const nextScale = parseFloat(e.target.value);
                      if (nextScale > 0) {
                        updateExistingVp(vp.id, {
                          modelScale: nextScale,
                          annoScaleRatio: Math.round(1 / nextScale),
                        });
                      }
                    }}
                    className="bg-[#11141a] border border-[#303848] rounded px-1.5 py-0.5 text-[#38bdf8] tabular-nums text-[11px]"
                  >
                    {!VIEWPORT_SCALE_OPTIONS.some((o) => Math.abs(o.modelScale - vp.modelScale) < 1e-6) && (
                      <option value={String(vp.modelScale)}>
                        {formatViewportScaleLabel(vp.modelScale)}
                      </option>
                    )}
                    {VIEWPORT_SCALE_OPTIONS.map((opt) => (
                      <option key={opt.label} value={String(opt.modelScale)}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => updateExistingVp(vp.id, { locked: !vp.locked })}
                    title={vp.locked ? 'Unlock Viewport' : 'Lock Viewport'}
                    className={`p-1 rounded border ${
                      vp.locked
                        ? 'bg-[#f59e0b]/20 border-[#f59e0b]/50 text-[#fbbf24]'
                        : 'bg-[#1a1f28] border-[#333c4d] text-[#94a3b8]'
                    }`}
                  >
                    {vp.locked ? <Lock size={11} /> : <Unlock size={11} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (doc.activeLayoutId !== targetLayout.id) {
                        onSwitchLayout(targetLayout.id);
                      }
                      onClose();
                      onEnterMspace(vp.id);
                    }}
                    className="px-2 py-0.5 rounded bg-[#212936] hover:bg-[#38bdf8] hover:text-[#0f172a] border border-[#354052] text-[#cbd5e1] text-[10px]"
                  >
                    MSPACE
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteExistingVp(vp.id)}
                    title="Delete Viewport"
                    className="p-1 rounded bg-[#2a2225] hover:bg-[#ef4444]/25 border border-[#3f2f34] text-[#f87171]"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </UniversalWindow>
  );
};
