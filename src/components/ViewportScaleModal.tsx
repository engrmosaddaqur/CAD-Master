import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Lock,
  Maximize2,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Unlock,
} from 'lucide-react';
import { PortalDropdown, UniversalWindow } from './UniversalWindow';
import {
  VIEWPORT_SCALE_OPTIONS,
  createViewportScaleOption,
  formatViewportScaleLabel,
  parseViewportScaleInput,
  type ViewportScaleOption,
} from '../engine/multiViewport';
import type { PaperViewport } from '../engine/types';

interface ViewportScaleDropdownProps {
  viewport: PaperViewport;
  scaleOptions: ViewportScaleOption[];
  locked?: boolean;
  compact?: boolean;
  onApplyScale: (modelScale: number, annoRatio?: number) => void;
  onFitExtents?: () => void;
  onOpenConfigDialog: () => void;
}

export const ViewportScaleDropdown: React.FC<ViewportScaleDropdownProps> = ({
  viewport,
  scaleOptions,
  locked = false,
  compact = false,
  onApplyScale,
  onFitExtents,
  onOpenConfigDialog,
}) => {
  const [open, setOpen] = useState(false);
  const [quickInput, setQuickInput] = useState('');
  const [quickError, setQuickError] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const matchedOption = useMemo(
    () => scaleOptions.find((o) => Math.abs(o.modelScale - viewport.modelScale) < 1e-6) || null,
    [scaleOptions, viewport.modelScale]
  );

  const currentLabel = matchedOption
    ? matchedOption.label
    : `Custom (${formatViewportScaleLabel(viewport.modelScale)})`;

  const applyCustomText = () => {
    const parsed = parseViewportScaleInput(quickInput);
    if (!parsed || parsed <= 0) {
      setQuickError(true);
      return;
    }
    setQuickError(false);
    const ratio = Math.max(0.01, Math.round((1 / parsed) * 100) / 100);
    onApplyScale(parsed, ratio);
    setQuickInput('');
    setOpen(false);
  };

  return (
    <div className="flex items-center gap-1 min-w-0 w-full">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        title={
          locked
            ? `Viewport is locked at ${currentLabel} (open menu to inspect or configure scales)`
            : `Select or manage viewport scale (${currentLabel})`
        }
        className={`flex-1 min-w-0 flex items-center justify-between gap-1.5 bg-[#13161c] hover:bg-[#191e27] border ${
          open ? 'border-[#38bdf8]' : 'border-[#343b48] hover:border-[#4b5568]'
        } rounded px-2 ${compact ? 'py-0.5 text-[10.5px]' : 'py-1 text-[11px]'} text-white transition-colors`}
      >
        <span className="flex items-center gap-1.5 min-w-0">
          {locked && <Lock size={10} className="text-[#fbbf24] shrink-0" />}
          <span className="truncate font-medium tabular-nums">{currentLabel}</span>
        </span>
        <span className="flex items-center gap-1 shrink-0 text-[9.5px] font-mono-cad text-[#7dd3fc]">
          {!compact && (
            <span className="hidden sm:inline">
              {Number(viewport.modelScale.toFixed(4))}xp
            </span>
          )}
          <ChevronDown
            size={12}
            className={`text-[#94a3b8] transition-transform duration-150 ${open ? 'rotate-180 text-[#38bdf8]' : ''}`}
          />
        </span>
      </button>

      <button
        type="button"
        onClick={() => {
          setOpen(false);
          onOpenConfigDialog();
        }}
        title="Open Custom Scale Configuration Dialog"
        aria-label="Configure Custom Viewport Scales"
        className="px-1.5 py-1 rounded bg-[#1d232d] hover:bg-[#38bdf8] hover:text-[#0f172a] border border-[#343b48] text-[#cbd5e1] transition-colors shrink-0 flex items-center justify-center"
      >
        <SlidersHorizontal size={12} />
      </button>

      <PortalDropdown
        open={open}
        anchorEl={triggerRef.current}
        onClose={() => {
          setOpen(false);
          setQuickError(false);
        }}
        placement="bottom-start"
        minWidth={256}
        className="w-64"
      >
        <div className="px-2.5 py-1.5 border-b border-[#2b3240] flex items-center justify-between gap-2 bg-[#141820]">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-[#94a3b8] truncate">
            VP Scale · {viewport.name || 'Viewport'}
          </span>
          <span className="text-[10px] font-mono-cad text-[#38bdf8] shrink-0">
            {formatViewportScaleLabel(viewport.modelScale)}
          </span>
        </div>

        {locked && (
          <div className="px-2.5 py-1.5 bg-[#f59e0b]/12 border-b border-[#f59e0b]/30 text-[10px] text-[#fbbf24] flex items-center gap-1.5">
            <Lock size={10} className="shrink-0" />
            <span>Viewport display is locked. Unlock to change scale.</span>
          </div>
        )}

        <div className="max-h-56 overflow-y-auto cad-scroll py-1">
          {scaleOptions.map((opt) => {
            const isSelected = Math.abs(viewport.modelScale - opt.modelScale) < 1e-6;
            return (
              <button
                key={`${opt.label}_${opt.modelScale}`}
                type="button"
                disabled={locked}
                onClick={() => {
                  const nextRatio = Math.max(0.01, Math.round(opt.ratio * 100) / 100);
                  onApplyScale(opt.modelScale, nextRatio);
                  setOpen(false);
                }}
                className={`w-full px-2.5 py-1.5 text-left text-[11px] flex items-center justify-between gap-2 transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                  isSelected
                    ? 'bg-[#38bdf8]/15 text-[#7dd3fc] font-semibold'
                    : 'text-[#e2e8f0] hover:bg-[#273041]'
                }`}
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <span className="w-3.5 shrink-0 flex items-center justify-center text-[#38bdf8]">
                    {isSelected && <Check size={11} />}
                  </span>
                  <span className="truncate">{opt.label}</span>
                  {opt.isCustom && (
                    <span className="text-[9.5px] text-[#fbbf24] shrink-0">· Custom</span>
                  )}
                </span>
                <span className="text-[10px] font-mono-cad text-[#94a3b8] shrink-0 tabular-nums">
                  {Number(opt.modelScale.toFixed(4))}xp
                </span>
              </button>
            );
          })}
        </div>

        <div className="p-2 border-t border-[#2b3240] bg-[#141820] space-y-1.5">
          <div className="flex items-center gap-1">
            <input
              type="text"
              value={quickInput}
              disabled={locked}
              onChange={(e) => {
                setQuickInput(e.target.value);
                setQuickError(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  applyCustomText();
                }
              }}
              placeholder="Custom: 1:75 or 1/50xp"
              className={`flex-1 min-w-0 px-2 py-1 rounded bg-[#0f1319] border ${
                quickError ? 'border-[#ef4444]' : 'border-[#343b48]'
              } text-[10.5px] font-mono-cad text-white focus:outline-none focus:border-[#38bdf8] disabled:opacity-50`}
            />
            <button
              type="button"
              disabled={locked || !quickInput.trim()}
              onClick={applyCustomText}
              className="px-2 py-1 rounded bg-[#38bdf8]/20 hover:bg-[#38bdf8] hover:text-[#0f172a] text-[#38bdf8] text-[10.5px] font-semibold disabled:opacity-40 transition-colors"
            >
              Set
            </button>
          </div>
          {quickError && (
            <div className="text-[10px] text-[#f87171]">
              Enter a ratio like 1:75, 1/50xp, or 0.02
            </div>
          )}

          <div className="flex items-center justify-between gap-1 pt-0.5">
            {onFitExtents && (
              <button
                type="button"
                disabled={locked}
                onClick={() => {
                  onFitExtents();
                  setOpen(false);
                }}
                className="flex-1 py-1 px-2 rounded bg-[#212834] hover:bg-[#2c3546] text-[#cbd5e1] text-[10.5px] font-medium flex items-center justify-center gap-1 border border-[#343d4d] disabled:opacity-45"
              >
                <Maximize2 size={10} /> Fit Model
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenConfigDialog();
              }}
              className="flex-1 py-1 px-2 rounded bg-[#212834] hover:bg-[#38bdf8] hover:text-[#0f172a] text-[#7dd3fc] text-[10.5px] font-medium flex items-center justify-center gap-1 border border-[#38bdf8]/40 transition-colors"
            >
              <SlidersHorizontal size={10} /> Custom Scales...
            </button>
          </div>
        </div>
      </PortalDropdown>
    </div>
  );
};

interface ViewportScaleConfigModalProps {
  open: boolean;
  viewport: PaperViewport | null;
  scaleList: ViewportScaleOption[];
  onUpdateScaleList: (nextList: ViewportScaleOption[]) => void;
  onApplyScaleToViewport: (vpId: string, modelScale: number, annoRatio?: number) => void;
  onToggleViewportLock?: (vpId: string) => void;
  onClose: () => void;
}

export const ViewportScaleConfigModal: React.FC<ViewportScaleConfigModalProps> = ({
  open,
  viewport,
  scaleList,
  onUpdateScaleList,
  onApplyScaleToViewport,
  onToggleViewportLock,
  onClose,
}) => {
  const [paperUnits, setPaperUnits] = useState(1);
  const [drawingUnits, setDrawingUnits] = useState(50);
  const [directInput, setDirectInput] = useState('1:50');
  const [syncAnno, setSyncAnno] = useState(true);
  const [newScaleName, setNewScaleName] = useState('');
  const [newPaperUnits, setNewPaperUnits] = useState(1);
  const [newDrawingUnits, setNewDrawingUnits] = useState(75);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !viewport) return;
    const scale = viewport.modelScale > 0 ? viewport.modelScale : 0.02;
    if (scale >= 1) {
      setPaperUnits(Math.round(scale * 100) / 100);
      setDrawingUnits(1);
    } else {
      setPaperUnits(1);
      setDrawingUnits(Math.round((1 / scale) * 100) / 100);
    }
    setDirectInput(formatViewportScaleLabel(scale));
    setErrorMsg(null);
  }, [open, viewport]);

  if (!open) return null;

  const computedScale =
    paperUnits > 0 && drawingUnits > 0 ? paperUnits / drawingUnits : 0.02;
  const computedRatio =
    paperUnits > 0 && drawingUnits > 0 ? Math.max(0.01, Math.round((drawingUnits / paperUnits) * 100) / 100) : 50;

  const handleDirectInputChange = (val: string) => {
    setDirectInput(val);
    setErrorMsg(null);
    const parsed = parseViewportScaleInput(val);
    if (parsed && parsed > 0) {
      if (parsed >= 1) {
        setPaperUnits(Math.round(parsed * 1000) / 1000);
        setDrawingUnits(1);
      } else {
        setPaperUnits(1);
        setDrawingUnits(Math.round((1 / parsed) * 100) / 100);
      }
    }
  };

  const handlePaperOrDrawingChange = (nextPaper: number, nextDrawing: number) => {
    setPaperUnits(nextPaper);
    setDrawingUnits(nextDrawing);
    setErrorMsg(null);
    if (nextPaper > 0 && nextDrawing > 0) {
      setDirectInput(formatViewportScaleLabel(nextPaper / nextDrawing));
    }
  };

  const handleApplyToViewport = () => {
    if (!viewport) return;
    if (viewport.locked) {
      setErrorMsg('Viewport is locked. Unlock it first to apply a new scale.');
      return;
    }
    const parsed = parseViewportScaleInput(directInput) || computedScale;
    if (!parsed || parsed <= 0) {
      setErrorMsg('Please enter a valid positive scale ratio (e.g. 1:75 or 1/50xp).');
      return;
    }
    const annoRatio = syncAnno
      ? Math.max(0.01, Math.round((1 / parsed) * 100) / 100)
      : undefined;
    onApplyScaleToViewport(viewport.id, parsed, annoRatio);
    setErrorMsg(null);
  };

  const handleAddPreset = () => {
    const label = newScaleName.trim() || `${newPaperUnits}:${newDrawingUnits}`;
    const created = createViewportScaleOption(label, newPaperUnits, newDrawingUnits);
    if (!created) {
      setErrorMsg('Paper units and Drawing units must both be positive numbers.');
      return;
    }
    const deduped = scaleList.filter(
      (item) =>
        item.label.toLowerCase() !== created.label.toLowerCase() &&
        Math.abs(item.modelScale - created.modelScale) > 1e-6
    );
    const nextList = [...deduped, created].sort((a, b) => b.modelScale - a.modelScale);
    onUpdateScaleList(nextList);
    setNewScaleName('');
    setErrorMsg(null);
  };

  return (
    <UniversalWindow
      title="Viewport Scale Configuration"
      subtitle={
        viewport
          ? `Custom scale calculator & scale list for ${viewport.name || 'Viewport'}`
          : 'Manage standard & custom Paper Space viewport scales'
      }
      initialWidth={660}
      initialHeight={540}
      minWidth={460}
      minHeight={380}
      onClose={onClose}
      footer={
        <div className="flex items-center justify-between gap-2 w-full">
          <button
            type="button"
            onClick={() => onUpdateScaleList(VIEWPORT_SCALE_OPTIONS)}
            className="px-2.5 py-1.5 rounded bg-[#222834] hover:bg-[#2d3646] text-[#cbd5e1] text-xs border border-[#384152] flex items-center gap-1.5 transition-colors"
          >
            <RotateCcw size={12} /> Reset Defaults
          </button>
          <div className="flex items-center gap-2">
            {viewport && (
              <button
                type="button"
                disabled={Boolean(viewport.locked)}
                onClick={handleApplyToViewport}
                className="px-3.5 py-1.5 rounded bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0f172a] text-xs font-semibold transition-colors disabled:opacity-45"
              >
                Apply to Viewport
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded bg-[#2a313e] hover:bg-[#374151] text-white text-xs font-medium border border-[#3c4658]"
            >
              Close
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-3 text-xs text-[#e2e8f0]">
        {viewport && (
          <div className="bg-[#151820] border border-[#2d3442] rounded p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-semibold text-[#7dd3fc] uppercase tracking-wide">
                  Active Viewport: {viewport.name || viewport.id}
                </div>
                <div className="text-[10.5px] text-[#94a3b8] font-mono-cad">
                  Current Scale: {formatViewportScaleLabel(viewport.modelScale)} ({viewport.modelScale.toFixed(5)}xp)
                </div>
              </div>
              {onToggleViewportLock && (
                <button
                  type="button"
                  onClick={() => onToggleViewportLock(viewport.id)}
                  className={`px-2 py-1 rounded border text-[11px] font-medium flex items-center gap-1 ${
                    viewport.locked
                      ? 'bg-[#f59e0b]/20 border-[#f59e0b]/50 text-[#fbbf24] hover:bg-[#f59e0b]/30'
                      : 'bg-[#1d2430] border-[#364052] text-[#cbd5e1] hover:text-white'
                  }`}
                >
                  {viewport.locked ? <Lock size={11} /> : <Unlock size={11} />}
                  <span>{viewport.locked ? 'Locked (Click to Unlock)' : 'Unlocked'}</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
              <label className="space-y-1">
                <span className="text-[10.5px] text-[#94a3b8] block">Direct Scale / Nxp</span>
                <input
                  type="text"
                  value={directInput}
                  onChange={(e) => handleDirectInputChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleApplyToViewport();
                  }}
                  placeholder="1:75 or 1/50xp"
                  className="w-full px-2 py-1 rounded bg-[#0f1318] border border-[#343b48] text-[#38bdf8] font-mono-cad focus:outline-none focus:border-[#38bdf8]"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[10.5px] text-[#94a3b8] block">Paper Units (mm)</span>
                <input
                  type="number"
                  min={0.01}
                  step="any"
                  value={paperUnits}
                  onChange={(e) =>
                    handlePaperOrDrawingChange(Math.max(0.001, Number(e.target.value) || 1), drawingUnits)
                  }
                  className="w-full px-2 py-1 rounded bg-[#0f1318] border border-[#343b48] text-white font-mono-cad tabular-nums focus:outline-none focus:border-[#38bdf8]"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[10.5px] text-[#94a3b8] block">Drawing Units (Model)</span>
                <input
                  type="number"
                  min={0.01}
                  step="any"
                  value={drawingUnits}
                  onChange={(e) =>
                    handlePaperOrDrawingChange(paperUnits, Math.max(0.001, Number(e.target.value) || 1))
                  }
                  className="w-full px-2 py-1 rounded bg-[#0f1318] border border-[#343b48] text-white font-mono-cad tabular-nums focus:outline-none focus:border-[#38bdf8]"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#262d3a] text-[10.5px]">
              <div className="text-[#94a3b8] font-mono-cad tabular-nums">
                1000 model units = <span className="text-white font-semibold">{(1000 * computedScale).toFixed(2)} mm</span> on sheet · Anno 1:{computedRatio}
              </div>
              <label className="flex items-center gap-1.5 text-[#cbd5e1] cursor-pointer">
                <input
                  type="checkbox"
                  checked={syncAnno}
                  onChange={(e) => setSyncAnno(e.target.checked)}
                  className="accent-[#38bdf8]"
                />
                <span>Sync Annotation Scale</span>
              </label>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="px-2.5 py-1.5 rounded bg-[#ef4444]/15 border border-[#ef4444]/40 text-[#fca5a5] text-[11px]">
            {errorMsg}
          </div>
        )}

        {/* Saved Custom & Standard Scale Presets */}
        <div className="bg-[#151820] border border-[#2d3442] rounded p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#94a3b8] uppercase tracking-wide">
              Drawing Viewport Scale List ({scaleList.length})
            </span>
          </div>

          <div className="max-h-48 overflow-y-auto cad-scroll border border-[#252c38] rounded divide-y divide-[#222834] bg-[#101319]">
            {scaleList.map((sc) => {
              const isCurrent = viewport
                ? Math.abs(viewport.modelScale - sc.modelScale) < 1e-6
                : false;
              return (
                <div
                  key={`${sc.label}_${sc.modelScale}`}
                  className={`px-2.5 py-1.5 flex items-center justify-between gap-2 ${
                    isCurrent ? 'bg-[#38bdf8]/12' : 'hover:bg-[#1a202b]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`font-medium truncate ${isCurrent ? 'text-[#7dd3fc]' : 'text-white'}`}>
                      {sc.label}
                    </span>
                    {sc.isCustom && (
                      <span className="text-[10px] text-[#fbbf24]">Custom</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10.5px] font-mono-cad text-[#94a3b8] tabular-nums">
                      {sc.paperUnits ?? 1} : {sc.drawingUnits ?? sc.ratio} ({Number(sc.modelScale.toFixed(4))}xp)
                    </span>
                    {viewport && (
                      <button
                        type="button"
                        disabled={Boolean(viewport.locked)}
                        onClick={() => {
                          onApplyScaleToViewport(
                            viewport.id,
                            sc.modelScale,
                            syncAnno ? Math.max(0.01, Math.round(sc.ratio * 100) / 100) : undefined
                          );
                        }}
                        className="px-2 py-0.5 rounded bg-[#222a38] hover:bg-[#38bdf8] hover:text-[#0f172a] text-[#cbd5e1] text-[10px] font-medium border border-[#343e50] disabled:opacity-40"
                      >
                        {isCurrent ? 'Active' : 'Apply'}
                      </button>
                    )}
                    {Math.abs(sc.modelScale - 1) > 1e-6 && scaleList.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateScaleList(
                            scaleList.filter(
                              (item) =>
                                !(
                                  item.label === sc.label &&
                                  Math.abs(item.modelScale - sc.modelScale) < 1e-6
                                )
                            )
                          )
                        }
                        title={`Remove ${sc.label}`}
                        className="p-1 rounded text-[#94a3b8] hover:text-[#f87171] hover:bg-[#2a1f24]"
                      >
                        <Trash2 size={11} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-1 border-t border-[#262d3a] space-y-1.5">
            <div className="text-[10.5px] font-semibold text-[#94a3b8]">Add Custom Viewport Scale Preset</div>
            <div className="grid grid-cols-[1fr_76px_76px_auto] gap-1.5 items-center">
              <input
                type="text"
                value={newScaleName}
                onChange={(e) => setNewScaleName(e.target.value)}
                placeholder="Name (e.g. 1:75 or Site Plan)"
                className="px-2 py-1 rounded bg-[#0f1318] border border-[#343b48] text-white text-[11px] focus:outline-none focus:border-[#38bdf8]"
              />
              <input
                type="number"
                min={0.01}
                step="any"
                value={newPaperUnits}
                onChange={(e) => setNewPaperUnits(Math.max(0.01, Number(e.target.value) || 1))}
                title="Paper units (mm)"
                className="px-2 py-1 rounded bg-[#0f1318] border border-[#343b48] text-white font-mono-cad text-[11px] tabular-nums"
              />
              <input
                type="number"
                min={0.01}
                step="any"
                value={newDrawingUnits}
                onChange={(e) => setNewDrawingUnits(Math.max(0.01, Number(e.target.value) || 75))}
                title="Drawing units (model)"
                className="px-2 py-1 rounded bg-[#0f1318] border border-[#343b48] text-white font-mono-cad text-[11px] tabular-nums"
              />
              <button
                type="button"
                onClick={handleAddPreset}
                className="px-2.5 py-1 rounded bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0f172a] font-semibold text-[11px] flex items-center gap-1"
              >
                <Plus size={12} /> Add
              </button>
            </div>
          </div>
        </div>
      </div>
    </UniversalWindow>
  );
};
