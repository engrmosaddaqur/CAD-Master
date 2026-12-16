import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Layers,
  MousePointerClick,
  Paintbrush,
  Search,
  Shapes,
  Sparkles,
} from 'lucide-react';
import { UniversalWindow } from './UniversalWindow';
import {
  computeHatchOriginForBoundary,
  GRADIENT_PRESET_CATALOG,
  HATCH_CATEGORIES,
  HATCH_PATTERN_CATALOG,
  renderHatchSwatchSvgPath,
  resolveGradientStops,
  type HatchCategory,
} from '../engine/hatchPatterns';
import type {
  CadEntity,
  DraftingSettings,
  DrawingDocument,
  HatchEntity,
  HatchGradientType,
  HatchOriginMode,
  HatchPatternName,
} from '../engine/types';

export interface HatchDialogProps {
  mode: 'create' | 'edit';
  initialGradientTab?: boolean;
  doc: DrawingDocument;
  selectedIds: Set<string>;
  targetEntityId?: string | null;
  onUpdate: (updater: (prev: DrawingDocument) => DrawingDocument, recordUndo?: boolean) => void;
  onUpdateSpaceEntities: (updater: (entities: CadEntity[]) => CadEntity[], recordUndo?: boolean) => void;
  onStartHatchPick?: (pattern: HatchPatternName, scale: number, settingsPatch: Partial<DraftingSettings>) => void;
  onApplyHatchToSelection?: (settingsPatch: Partial<DraftingSettings>) => void;
  onRecreateBoundary?: (hatch: HatchEntity) => void;
  onNotify: (msg: string, kind?: 'success' | 'error') => void;
  onClose: () => void;
}

const ORIGIN_MODE_LABELS: Array<{ id: HatchOriginMode; label: string }> = [
  { id: 'current', label: 'Current Origin' },
  { id: 'bottom_left', label: 'Bottom-Left' },
  { id: 'bottom_right', label: 'Bottom-Right' },
  { id: 'top_left', label: 'Top-Left' },
  { id: 'top_right', label: 'Top-Right' },
  { id: 'center', label: 'Center' },
];

const QUICK_COLORS = ['BYLAYER', 'BYBLOCK', '#ffffff', '#38bdf8', '#f59e0b', '#10b981', '#ef4444', '#a855f7'];

function getActiveSpaceEntities(doc: DrawingDocument): CadEntity[] {
  const lay = doc.layouts.find((l) => l.id === doc.activeLayoutId);
  if (lay && !lay.isModel) return lay.paperEntities || [];
  return doc.entities;
}

const GradientPreviewSwatch: React.FC<{
  type: HatchGradientType;
  c1: string;
  c2: string;
  angle: number;
  centered: boolean;
  uid: string;
  className?: string;
}> = ({ type, c1, c2, angle, centered, uid, className = 'w-full h-full' }) => {
  const rad = (angle * Math.PI) / 180;
  const x1 = 50 - Math.cos(rad) * 50;
  const y1 = 50 + Math.sin(rad) * 50;
  const x2 = 50 + Math.cos(rad) * 50;
  const y2 = 50 - Math.sin(rad) * 50;
  const isRadial = type === 'spherical' || type === 'hemispherical' || type === 'curved';
  const fx = centered ? 50 : 35;
  const fy = centered ? 50 : 35;

  return (
    <svg viewBox="0 0 100 100" className={className} preserveAspectRatio="none">
      <defs>
        {isRadial ? (
          <radialGradient id={uid} cx="50%" cy="50%" fx={`${fx}%`} fy={`${fy}%`} r={type === 'curved' ? '68%' : '52%'}>
            <stop offset="0%" stopColor={c2} />
            <stop offset="100%" stopColor={c1} />
          </radialGradient>
        ) : (
          <linearGradient id={uid} x1={`${x1}%`} y1={`${y1}%`} x2={`${x2}%`} y2={`${y2}%`}>
            <stop offset="0%" stopColor={type === 'invcylindrical' ? c2 : c1} />
            {(type === 'cylindrical' || type === 'invcylindrical') && (
              <stop offset="50%" stopColor={type === 'cylindrical' ? c2 : c1} />
            )}
            <stop offset="100%" stopColor={type === 'cylindrical' ? c1 : c2} />
          </linearGradient>
        )}
      </defs>
      <rect x="0" y="0" width="100" height="100" fill={`url(#${uid})`} />
    </svg>
  );
};

export const HatchDialog: React.FC<HatchDialogProps> = ({
  mode,
  initialGradientTab = false,
  doc,
  selectedIds,
  targetEntityId,
  onUpdate,
  onUpdateSpaceEntities,
  onStartHatchPick,
  onApplyHatchToSelection,
  onRecreateBoundary,
  onNotify,
  onClose,
}) => {
  const spaceEnts = useMemo(() => getActiveSpaceEntities(doc), [doc]);
  const srcHatch = useMemo(
    () =>
      mode === 'edit'
        ? spaceEnts.find(
            (e): e is HatchEntity =>
              e.type === 'hatch' && (targetEntityId ? e.id === targetEntityId : selectedIds.has(e.id))
          )
        : undefined,
    [mode, spaceEnts, targetEntityId, selectedIds]
  );

  const existingHatches = useMemo(
    () => spaceEnts.filter((e): e is HatchEntity => e.type === 'hatch'),
    [spaceEnts]
  );

  const s = doc.settings;

  const [pattern, setPattern] = useState<HatchPatternName>(
    srcHatch?.pattern || (initialGradientTab ? 'GRADIENT' : s.hatchPattern || 'ANSI31')
  );
  const [scale, setScale] = useState<number>(srcHatch?.scale || s.hatchScale || 200);
  const [angle, setAngle] = useState<number>(srcHatch?.angle ?? s.hatchAngle ?? 0);
  const [doubleHatch, setDoubleHatch] = useState<boolean>(
    srcHatch?.doubleHatch ?? s.hatchDouble ?? false
  );
  const [customSpacing, setCustomSpacing] = useState<number>(
    srcHatch?.customSpacing || s.hatchCustomSpacing || 150
  );
  const [hatchStyle, setHatchStyle] = useState<0 | 1 | 2>(
    ((srcHatch?.hatchStyle ?? s.hatchStyle ?? 0) as 0 | 1 | 2)
  );
  const [color, setColor] = useState<string>(srcHatch?.color || 'BYLAYER');
  const [backgroundColor, setBackgroundColor] = useState<string>(
    srcHatch?.backgroundColor ?? s.hatchBackgroundColor ?? ''
  );
  const [transparency, setTransparency] = useState<number>(
    srcHatch?.transparency ?? s.hatchTransparency ?? 0
  );
  const [associative, setAssociative] = useState<boolean>(
    srcHatch?.associative ?? s.hatchAssociative ?? true
  );
  const [originMode, setOriginMode] = useState<HatchOriginMode>(s.hatchOriginMode || 'current');
  const [originX, setOriginX] = useState<number>(srcHatch?.origin?.x || 0);
  const [originY, setOriginY] = useState<number>(srcHatch?.origin?.y || 0);
  const [retainBoundary, setRetainBoundary] = useState<boolean>(
    srcHatch?.retainBoundary ?? s.hatchRetainBoundary ?? false
  );
  const [separateHatches, setSeparateHatches] = useState<boolean>(s.hatchSeparate ?? false);
  const [gapTolerance, setGapTolerance] = useState<number>(
    srcHatch?.gapTolerance ?? s.hatchGapTolerance ?? 0.5
  );

  // Gradient settings
  const [gradientType, setGradientType] = useState<HatchGradientType>(
    srcHatch?.gradientType || s.hatchGradientType || 'linear'
  );
  const [gradientColor1, setGradientColor1] = useState<string>(
    srcHatch?.gradientColor1 || s.hatchGradientColor1 || '#2563eb'
  );
  const [gradientColor2, setGradientColor2] = useState<string>(
    srcHatch?.gradientColor2 || s.hatchGradientColor2 || '#f8fafc'
  );
  const [gradientAngle, setGradientAngle] = useState<number>(
    srcHatch?.gradientAngle ?? s.hatchGradientAngle ?? 0
  );
  const [gradientCentered, setGradientCentered] = useState<boolean>(
    srcHatch?.gradientCentered ?? s.hatchGradientCentered ?? true
  );
  const [gradientOneColor, setGradientOneColor] = useState<boolean>(
    srcHatch?.gradientOneColor ?? s.hatchGradientOneColor ?? false
  );
  const [gradientTint, setGradientTint] = useState<number>(
    srcHatch?.gradientTint ?? s.hatchGradientTint ?? 78
  );

  const [category, setCategory] = useState<HatchCategory>(
    initialGradientTab ? 'Solid & Gradient' : 'All'
  );
  const [search, setSearch] = useState('');

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    return HATCH_PATTERN_CATALOG.filter((item) => {
      if (category !== 'All' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.id.toLowerCase().includes(q) ||
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [category, search]);

  const activeMeta = useMemo(
    () => HATCH_PATTERN_CATALOG.find((p) => p.id === pattern) || HATCH_PATTERN_CATALOG[2],
    [pattern]
  );

  const resolvedGradStops = useMemo(
    () =>
      resolveGradientStops({
        color,
        gradientColor1,
        gradientColor2,
        gradientOneColor,
        gradientTint,
      }),
    [color, gradientColor1, gradientColor2, gradientOneColor, gradientTint]
  );

  const livePreviewPath = useMemo(() => {
    if (pattern === 'SOLID' || pattern === 'GRADIENT') return '';
    return renderHatchSwatchSvgPath(
      pattern,
      110,
      angle,
      doubleHatch,
      Math.max(0.45, Math.min(2.2, 200 / Math.max(40, scale)))
    );
  }, [pattern, angle, doubleHatch, scale]);

  const buildSettingsPatch = (): Partial<DraftingSettings> => ({
    hatchPattern: pattern,
    hatchScale: Math.max(0.05, scale),
    hatchAngle: angle,
    hatchStyle,
    hatchDouble: doubleHatch,
    hatchTransparency: Math.max(0, Math.min(90, transparency)),
    hatchBackgroundColor: backgroundColor || '',
    hatchOriginMode: originMode,
    hatchAssociative: associative,
    hatchRetainBoundary: retainBoundary,
    hatchSeparate: separateHatches,
    hatchGapTolerance: Math.max(0, gapTolerance),
    hatchCustomSpacing: Math.max(1, customSpacing),
    hatchGradientType: gradientType,
    hatchGradientColor1: gradientColor1,
    hatchGradientColor2: gradientColor2,
    hatchGradientAngle: gradientAngle,
    hatchGradientCentered: gradientCentered,
    hatchGradientOneColor: gradientOneColor,
    hatchGradientTint: gradientTint,
  });

  const handleInheritFromExisting = (hatchId: string) => {
    const src = existingHatches.find((h) => h.id === hatchId);
    if (!src) return;
    setPattern(src.pattern);
    setScale(src.scale);
    setAngle(src.angle);
    setDoubleHatch(Boolean(src.doubleHatch));
    setCustomSpacing(src.customSpacing || 150);
    setHatchStyle(((src.hatchStyle ?? 0) as 0 | 1 | 2));
    setColor(src.color || 'BYLAYER');
    setBackgroundColor(src.backgroundColor || '');
    setTransparency(src.transparency || 0);
    if (src.origin) {
      setOriginX(src.origin.x);
      setOriginY(src.origin.y);
    }
    if (src.gradientType) setGradientType(src.gradientType);
    if (src.gradientColor1) setGradientColor1(src.gradientColor1);
    if (src.gradientColor2) setGradientColor2(src.gradientColor2);
    if (src.gradientAngle !== undefined) setGradientAngle(src.gradientAngle);
    onNotify(`Inherited properties from ${src.pattern} hatch.`, 'success');
  };

  if (mode === 'edit' && !srcHatch) {
    return (
      <UniversalWindow
        title="Hatch & Gradient Editor (HATCHEDIT)"
        subtitle="Select a Hatch or Gradient entity first"
        width="max-w-md"
        onClose={onClose}
        bodyClassName="p-4 text-xs text-[#94a3b8]"
      >
        <p className="mb-3">
          No Hatch entity is currently selected. Select a hatch on canvas or run HATCHEDIT and click any hatch pattern.
        </p>
        <div className="flex justify-end">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded bg-[#2a313e] text-white">
            Close
          </button>
        </div>
      </UniversalWindow>
    );
  }

  const handleApplyEdit = () => {
    if (!srcHatch) return;
    const nextOrigin =
      originMode === 'current'
        ? { x: originX, y: originY }
        : computeHatchOriginForBoundary(srcHatch.boundary, originMode, { x: originX, y: originY });

    onUpdateSpaceEntities(
      (ents) =>
        ents.map((e) =>
          e.id === srcHatch.id
            ? {
                ...srcHatch,
                pattern,
                scale: Math.max(0.05, scale),
                angle,
                doubleHatch,
                customSpacing: pattern === 'USER' ? Math.max(1, customSpacing) : undefined,
                color,
                backgroundColor: backgroundColor || undefined,
                hatchStyle,
                transparency: Math.max(0, Math.min(90, transparency)),
                associative,
                origin: nextOrigin,
                definitionLines: undefined,
                gradientType: pattern === 'GRADIENT' ? gradientType : undefined,
                gradientColor1: pattern === 'GRADIENT' ? gradientColor1 : undefined,
                gradientColor2: pattern === 'GRADIENT' ? gradientColor2 : undefined,
                gradientAngle: pattern === 'GRADIENT' ? gradientAngle : undefined,
                gradientCentered: pattern === 'GRADIENT' ? gradientCentered : undefined,
                gradientOneColor: pattern === 'GRADIENT' ? gradientOneColor : undefined,
                gradientTint: pattern === 'GRADIENT' ? gradientTint : undefined,
              }
            : e
        ),
      true
    );
    onNotify(`Updated Hatch (${pattern}).`, 'success');
    onClose();
  };

  const handleSaveAndPick = () => {
    const patch = buildSettingsPatch();
    onUpdate((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }), false);
    if (onStartHatchPick) {
      onClose();
      onStartHatchPick(pattern, Math.max(0.05, scale), patch);
    } else {
      onNotify(`Saved Hatch settings (${pattern}).`, 'success');
      onClose();
    }
  };

  const handleApplySelectedBoundaries = () => {
    const patch = buildSettingsPatch();
    onUpdate((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }), false);
    if (onApplyHatchToSelection) {
      onClose();
      onApplyHatchToSelection(patch);
    }
  };

  const previewStroke = color === 'BYLAYER' || color === 'BYBLOCK' ? '#38bdf8' : color;
  const isGradient = pattern === 'GRADIENT';
  const isSolid = pattern === 'SOLID';
  const isUser = pattern === 'USER';

  return (
    <UniversalWindow
      title={mode === 'edit' ? 'Hatch & Gradient Editor (HATCHEDIT)' : 'Hatch and Gradient (BHATCH)'}
      subtitle="Universal AutoCAD patterns, 1/2-color gradients, island detection, origin & transparency"
      width="max-w-4xl"
      onClose={onClose}
      bodyClassName="p-3.5 text-xs space-y-3"
    >
      {/* Top Mode Switcher + Search + Category Filter */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#12161c] border border-[#2a3240] rounded p-2">
        <div className="flex items-center gap-1">
          {(
            [
              { id: 'ANSI31' as HatchPatternName, label: 'Pattern Fill', active: !isSolid && !isGradient && !isUser },
              { id: 'SOLID' as HatchPatternName, label: 'Solid Fill', active: isSolid },
              { id: 'GRADIENT' as HatchPatternName, label: 'Gradient', active: isGradient },
              { id: 'USER' as HatchPatternName, label: 'User Defined', active: isUser },
            ]
          ).map((tab) => (
            <button
              key={tab.label}
              type="button"
              onClick={() => {
                if (tab.id === 'GRADIENT') {
                  setPattern('GRADIENT');
                  setCategory('Solid & Gradient');
                } else if (tab.id === 'SOLID') {
                  setPattern('SOLID');
                  setCategory('Solid & Gradient');
                } else if (tab.id === 'USER') {
                  setPattern('USER');
                  setCategory('User Defined');
                } else if (isSolid || isGradient || isUser) {
                  setPattern('ANSI31');
                  setCategory('All');
                }
              }}
              className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                tab.active
                  ? 'bg-[#38bdf8] text-[#0f172a] font-semibold'
                  : 'bg-[#1c232e] text-[#cbd5e1] hover:bg-[#263040]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {existingHatches.length > 0 && (
            <select
              value=""
              onChange={(e) => handleInheritFromExisting(e.target.value)}
              className="bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-[11px] text-[#7dd3fc]"
            >
              <option value="" disabled>
                Inherit Properties...
              </option>
              {existingHatches.slice(0, 15).map((h, i) => (
                <option key={h.id} value={h.id}>
                  Match #{i + 1}: {h.pattern} (S={h.scale}, {h.angle}°)
                </option>
              ))}
            </select>
          )}
          <div className="relative">
            <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-[#64748b]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search 52+ patterns..."
              className="bg-[#0e1116] border border-[#333c4d] rounded pl-6 pr-2 py-1 text-[11px] text-white w-44"
            />
          </div>
        </div>
      </div>

      {/* Main Split Workspace: Left Swatch Gallery / Gradient Picker, Right Properties + Live Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-3">
        {/* LEFT COLUMN: Category Tabs & Swatch Grid OR Gradient Designer */}
        <div className="bg-[#12161c] border border-[#2a3240] rounded p-2.5 space-y-2.5 flex flex-col">
          <div className="flex flex-wrap gap-1">
            {HATCH_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-2 py-0.5 rounded text-[10.5px] border ${
                  category === cat
                    ? 'bg-[#1d334a] border-[#38bdf8] text-[#7dd3fc] font-semibold'
                    : 'bg-[#0e1116] border-[#262e3c] text-[#94a3b8] hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-5 gap-1.5 max-h-60 overflow-y-auto cad-scroll pr-1">
            {filteredCatalog.map((item) => {
              const selected = pattern === item.id;
              const swatchD =
                item.id === 'SOLID' || item.id === 'GRADIENT'
                  ? ''
                  : renderHatchSwatchSvgPath(item.id, 44, 0, item.id === pattern && doubleHatch, 1);
              return (
                <button
                  key={item.id}
                  type="button"
                  title={`${item.label} — ${item.description}`}
                  onClick={() => setPattern(item.id)}
                  className={`group flex flex-col items-center p-1.5 rounded border text-center transition-colors ${
                    selected
                      ? 'bg-[#0f293d] border-[#38bdf8] text-white'
                      : 'bg-[#0b0e13] border-[#252d3a] text-[#cbd5e1] hover:border-[#475569]'
                  }`}
                >
                  <div className="w-11 h-11 rounded-xs overflow-hidden bg-[#07090d] border border-[#1e2633] flex items-center justify-center mb-1">
                    {item.id === 'SOLID' ? (
                      <div className="w-full h-full opacity-80" style={{ backgroundColor: previewStroke }} />
                    ) : item.id === 'GRADIENT' ? (
                      <GradientPreviewSwatch
                        type={gradientType}
                        c1={resolvedGradStops.c1}
                        c2={resolvedGradStops.c2}
                        angle={gradientAngle}
                        centered={gradientCentered}
                        uid="tile_grad_preview"
                      />
                    ) : (
                      <svg viewBox="0 0 44 44" className="w-full h-full">
                        <path
                          d={swatchD}
                          fill="none"
                          stroke={selected ? '#38bdf8' : '#cbd5e1'}
                          strokeWidth="1.25"
                        />
                      </svg>
                    )}
                  </div>
                  <span className="text-[9.5px] font-mono-cad leading-tight truncate w-full">
                    {item.id}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="text-[11px] text-[#94a3b8] bg-[#0d1117] border border-[#222a36] rounded px-2.5 py-1.5 flex items-center justify-between gap-2">
            <span className="truncate">
              <strong className="text-[#7dd3fc] font-mono-cad">{activeMeta.label}</strong> — {activeMeta.description}
            </span>
            <span className="text-[10px] font-mono-cad text-[#64748b] shrink-0">
              {filteredCatalog.length} shown
            </span>
          </div>

          {/* Gradient Controls (shown prominently whenever GRADIENT is active) */}
          {isGradient && (
            <div className="bg-[#0d1117] border border-[#2d3a4f] rounded p-2.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[#7dd3fc] flex items-center gap-1.5">
                  <Sparkles size={12} /> Gradient Color & Shape
                </span>
                <div className="flex items-center gap-2 text-[11px]">
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input
                      type="radio"
                      checked={gradientOneColor}
                      onChange={() => setGradientOneColor(true)}
                    />
                    <span>One Color</span>
                  </label>
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input
                      type="radio"
                      checked={!gradientOneColor}
                      onChange={() => setGradientOneColor(false)}
                    />
                    <span>Two Color</span>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="flex items-center justify-between bg-[#141922] border border-[#2a3342] rounded px-2 py-1">
                  <span className="text-[#94a3b8]">Color 1</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={gradientColor1}
                      onChange={(e) => setGradientColor1(e.target.value)}
                      className="w-6 h-5 bg-transparent border-0"
                    />
                    <span className="font-mono-cad text-[10px] text-white">{gradientColor1}</span>
                  </div>
                </label>
                {gradientOneColor ? (
                  <label className="flex flex-col justify-center bg-[#141922] border border-[#2a3342] rounded px-2 py-1">
                    <div className="flex justify-between text-[10px] text-[#94a3b8]">
                      <span>Shade / Tint</span>
                      <span className="font-mono-cad text-white">{gradientTint}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={gradientTint}
                      onChange={(e) => setGradientTint(Number(e.target.value))}
                    />
                  </label>
                ) : (
                  <label className="flex items-center justify-between bg-[#141922] border border-[#2a3342] rounded px-2 py-1">
                    <span className="text-[#94a3b8]">Color 2</span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={gradientColor2}
                        onChange={(e) => setGradientColor2(e.target.value)}
                        className="w-6 h-5 bg-transparent border-0"
                      />
                      <span className="font-mono-cad text-[10px] text-white">{gradientColor2}</span>
                    </div>
                  </label>
                )}
              </div>

              <div className="grid grid-cols-6 gap-1.5">
                {GRADIENT_PRESET_CATALOG.map((gp) => (
                  <button
                    key={gp.id}
                    type="button"
                    onClick={() => setGradientType(gp.id)}
                    className={`p-1 rounded border flex flex-col items-center gap-1 ${
                      gradientType === gp.id
                        ? 'border-[#38bdf8] bg-[#13293d] text-white'
                        : 'border-[#252d3a] bg-[#11151d] text-[#94a3b8]'
                    }`}
                  >
                    <div className="w-full h-6 rounded-xs overflow-hidden">
                      <GradientPreviewSwatch
                        type={gp.id}
                        c1={resolvedGradStops.c1}
                        c2={resolvedGradStops.c2}
                        angle={gradientAngle}
                        centered={gradientCentered}
                        uid={`gp_${gp.id}`}
                      />
                    </div>
                    <span className="text-[9.5px] truncate w-full text-center">{gp.shortLabel}</span>
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={gradientCentered}
                    onChange={(e) => setGradientCentered(e.target.checked)}
                  />
                  <span>Centered</span>
                </label>
                <div className="flex items-center gap-1">
                  <span className="text-[#94a3b8]">Angle:</span>
                  {[0, 45, 90, 135, 180, 270].map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() => setGradientAngle(a)}
                      className={`px-1.5 py-0.5 rounded font-mono-cad text-[10px] border ${
                        gradientAngle === a
                          ? 'bg-[#38bdf8] text-[#0f172a] border-[#7dd3fc] font-semibold'
                          : 'bg-[#171d27] border-[#2c3545] text-[#cbd5e1]'
                      }`}
                    >
                      {a}°
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Live Preview + Angle/Scale/Origin/Islands/Transparency */}
        <div className="space-y-2.5">
          {/* Live Interactive Preview Tile */}
          <div className="bg-[#12161c] border border-[#2a3240] rounded p-2.5 flex items-center gap-3">
            <div className="w-24 h-24 rounded border border-[#334155] bg-[#070a0f] relative overflow-hidden shrink-0">
              {backgroundColor && (
                <div
                  className="absolute inset-0 opacity-35"
                  style={{ backgroundColor }}
                />
              )}
              {isGradient ? (
                <div className="absolute inset-0" style={{ opacity: Math.max(0.1, (100 - transparency) / 100) }}>
                  <GradientPreviewSwatch
                    type={gradientType}
                    c1={resolvedGradStops.c1}
                    c2={resolvedGradStops.c2}
                    angle={gradientAngle}
                    centered={gradientCentered}
                    uid="live_hatch_grad_preview"
                  />
                </div>
              ) : isSolid ? (
                <div
                  className="absolute inset-0"
                  style={{
                    backgroundColor: previewStroke,
                    opacity: Math.max(0.12, ((100 - transparency) / 100) * 0.55),
                  }}
                />
              ) : (
                <svg
                  viewBox="0 0 110 110"
                  className="absolute inset-0 w-full h-full"
                  style={{ opacity: Math.max(0.1, (100 - transparency) / 100) }}
                >
                  <path d={livePreviewPath} fill="none" stroke={previewStroke} strokeWidth="1.25" />
                </svg>
              )}

              {/* Island detection preview cutout */}
              {hatchStyle !== 2 && (
                <div className="absolute inset-[26px] border border-[#38bdf8]/70 bg-[#070a0f] flex items-center justify-center">
                  {hatchStyle === 0 && (
                    <div
                      className="w-5 h-5 border border-[#38bdf8]/60"
                      style={{
                        backgroundColor: isSolid ? previewStroke : isGradient ? resolvedGradStops.c2 : 'transparent',
                        opacity: 0.75,
                      }}
                    />
                  )}
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="text-[11px] font-semibold text-white flex items-center gap-1.5">
                <Paintbrush size={12} className="text-[#38bdf8]" />
                <span className="truncate">{pattern} Preview</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <label className="space-y-0.5">
                  <span className="text-[10px] text-[#94a3b8]">
                    {isUser ? 'Spacing' : 'Scale'}
                  </span>
                  <input
                    type="number"
                    min="0.05"
                    step={isUser ? 25 : 25}
                    disabled={isSolid || isGradient}
                    value={isUser ? customSpacing : scale}
                    onChange={(e) => {
                      const v = Math.max(0.05, Number(e.target.value) || 1);
                      if (isUser) setCustomSpacing(v);
                      else setScale(v);
                    }}
                    className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad tabular-nums disabled:opacity-45"
                  />
                </label>
                <label className="space-y-0.5">
                  <span className="text-[10px] text-[#94a3b8]">Angle (°)</span>
                  <input
                    type="number"
                    step="15"
                    disabled={isSolid}
                    value={isGradient ? gradientAngle : angle}
                    onChange={(e) => {
                      const a = Number(e.target.value) || 0;
                      if (isGradient) setGradientAngle(a);
                      else setAngle(a);
                    }}
                    className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad tabular-nums disabled:opacity-45"
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <label className="flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={isSolid || isGradient}
                    checked={doubleHatch}
                    onChange={(e) => setDoubleHatch(e.target.checked)}
                  />
                  <span className={isSolid || isGradient ? 'opacity-45' : ''}>Double (+90°)</span>
                </label>
                {[0, 45, 90].map((a) => (
                  <button
                    key={a}
                    type="button"
                    disabled={isSolid}
                    onClick={() => (isGradient ? setGradientAngle(a) : setAngle(a))}
                    className="px-1.5 py-0.5 rounded bg-[#1c232e] hover:bg-[#273140] text-[10px] font-mono-cad text-[#cbd5e1] disabled:opacity-40"
                  >
                    {a}°
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Color, Background Fill & Transparency */}
          <div className="bg-[#12161c] border border-[#2a3240] rounded p-2.5 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-[10.5px] text-[#94a3b8]">Hatch Color</span>
                <div className="flex items-center gap-1">
                  <select
                    value={QUICK_COLORS.includes(color) ? color : 'CUSTOM'}
                    onChange={(e) => {
                      if (e.target.value !== 'CUSTOM') setColor(e.target.value);
                    }}
                    className="flex-1 bg-[#0e1116] border border-[#333c4d] rounded px-1.5 py-1 text-white text-[11px]"
                  >
                    <option value="BYLAYER">ByLayer</option>
                    <option value="BYBLOCK">ByBlock</option>
                    <option value="#ffffff">White</option>
                    <option value="#38bdf8">Cyan</option>
                    <option value="#f59e0b">Amber</option>
                    <option value="#10b981">Emerald</option>
                    <option value="#ef4444">Red</option>
                    <option value="#a855f7">Violet</option>
                    {!QUICK_COLORS.includes(color) && <option value="CUSTOM">{color}</option>}
                  </select>
                  <input
                    type="color"
                    value={color === 'BYLAYER' || color === 'BYBLOCK' ? '#38bdf8' : color}
                    onChange={(e) => setColor(e.target.value)}
                    className="w-6 h-6 bg-transparent border-0"
                  />
                </div>
              </label>

              <label className="space-y-1">
                <span className="text-[10.5px] text-[#94a3b8]">Background Color</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={backgroundColor || '#1e293b'}
                    onChange={(e) => setBackgroundColor(e.target.value)}
                    className="w-7 h-6 bg-transparent border-0"
                  />
                  <span className="text-[10.5px] font-mono-cad text-[#cbd5e1] flex-1 truncate">
                    {backgroundColor || 'None'}
                  </span>
                  {backgroundColor && (
                    <button
                      type="button"
                      onClick={() => setBackgroundColor('')}
                      className="px-1.5 py-0.5 rounded bg-[#232a36] text-[#cbd5e1] text-[10px]"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </label>
            </div>

            <label className="flex items-center gap-2.5 pt-0.5">
              <span className="text-[#94a3b8] w-28 shrink-0">
                Transparency ({transparency}%):
              </span>
              <input
                type="range"
                min="0"
                max="90"
                value={transparency}
                onChange={(e) => setTransparency(Number(e.target.value))}
                className="flex-1"
              />
            </label>
          </div>

          {/* Origin, Island Detection & Boundary Options */}
          <div className="bg-[#12161c] border border-[#2a3240] rounded p-2.5 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-[10.5px] text-[#94a3b8] flex items-center gap-1">
                  <Layers size={11} /> Island Detection
                </span>
                <select
                  value={hatchStyle}
                  onChange={(e) => setHatchStyle(Number(e.target.value) as 0 | 1 | 2)}
                  className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
                >
                  <option value={0}>0 — Normal (Alternating)</option>
                  <option value={1}>1 — Outer Island Only</option>
                  <option value={2}>2 — Ignore Islands</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[10.5px] text-[#94a3b8]">Hatch Origin</span>
                <select
                  value={originMode}
                  onChange={(e) => setOriginMode(e.target.value as HatchOriginMode)}
                  className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
                >
                  {ORIGIN_MODE_LABELS.map((om) => (
                    <option key={om.id} value={om.id}>
                      {om.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {originMode === 'current' && (
              <div className="grid grid-cols-3 gap-2">
                <label className="space-y-0.5">
                  <span className="text-[10px] text-[#94a3b8]">Origin X</span>
                  <input
                    type="number"
                    step="50"
                    value={originX}
                    onChange={(e) => setOriginX(Number(e.target.value) || 0)}
                    className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad tabular-nums"
                  />
                </label>
                <label className="space-y-0.5">
                  <span className="text-[10px] text-[#94a3b8]">Origin Y</span>
                  <input
                    type="number"
                    step="50"
                    value={originY}
                    onChange={(e) => setOriginY(Number(e.target.value) || 0)}
                    className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad tabular-nums"
                  />
                </label>
                <label className="space-y-0.5">
                  <span className="text-[10px] text-[#94a3b8]">Gap Tolerance</span>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={gapTolerance}
                    onChange={(e) => setGapTolerance(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad tabular-nums"
                  />
                </label>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-0.5 text-[11px]">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={associative}
                  onChange={(e) => setAssociative(e.target.checked)}
                />
                <span>Associative</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={separateHatches}
                  onChange={(e) => setSeparateHatches(e.target.checked)}
                />
                <span>Create Separate Hatches</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={retainBoundary}
                  onChange={(e) => setRetainBoundary(e.target.checked)}
                />
                <span>Retain Boundaries</span>
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#262e3c]">
        <div>
          {mode === 'edit' && srcHatch && onRecreateBoundary && (
            <button
              type="button"
              onClick={() => {
                onRecreateBoundary(srcHatch);
                onClose();
              }}
              className="px-3 py-1.5 rounded bg-[#1c2635] hover:bg-[#253449] border border-[#3b4c68] text-[#7dd3fc] flex items-center gap-1.5"
            >
              <Shapes size={12} /> Recreate Boundary Polyline
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded bg-[#2a313e] text-[#cbd5e1]"
          >
            Cancel
          </button>
          {mode === 'edit' ? (
            <button
              type="button"
              onClick={handleApplyEdit}
              className="px-4 py-1.5 rounded bg-[#38bdf8] text-[#0f172a] font-semibold flex items-center gap-1.5"
            >
              <Check size={13} /> Apply Hatch
            </button>
          ) : (
            <>
              {selectedIds.size > 0 && onApplyHatchToSelection && (
                <button
                  type="button"
                  onClick={handleApplySelectedBoundaries}
                  className="px-3 py-1.5 rounded bg-[#1c2b3d] hover:bg-[#243952] border border-[#38bdf8]/50 text-[#7dd3fc] font-medium flex items-center gap-1.5"
                >
                  <Copy size={12} /> Apply to Selected ({selectedIds.size})
                </button>
              )}
              <button
                type="button"
                onClick={handleSaveAndPick}
                className="px-4 py-1.5 rounded bg-[#38bdf8] text-[#0f172a] font-semibold flex items-center gap-1.5"
              >
                <MousePointerClick size={13} /> Pick Points on Canvas
              </button>
            </>
          )}
        </div>
      </div>
    </UniversalWindow>
  );
};
