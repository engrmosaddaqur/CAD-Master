import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowLeftRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Edit3,
  ExternalLink,
  FlipHorizontal2,
  GitBranch,
  GripVertical,
  Maximize2,
  Move,
  Paintbrush,
  RotateCw,
  Sliders,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AttDefEntity,
  CadEntity,
  DimensionEntity,
  DrawingDocument,
  HatchPatternName,
  LeaderEntity,
  LeaderFrameStyle,
  LeaderLineType,
  LinetypeName,
  MTextEntity,
  Point2D,
  TextEntity,
} from '../engine/types';
import type { CadCommandId } from '../engine/commands';
import { HATCH_CATEGORIES, HATCH_PATTERN_CATALOG } from '../engine/hatchPatterns';

export type SpotTextEntity =
  | TextEntity
  | MTextEntity
  | AttDefEntity
  | DimensionEntity
  | LeaderEntity;

export interface SpotTextCommitPayload {
  text: string;
  height?: number;
  rotation?: number;
  styleId?: string;
  align?: 'left' | 'center' | 'right';
  color?: string;
  tag?: string;
  prompt?: string;
}

const SPOT_SYMBOLS = ['°', 'Ø', '±', '×', '÷', '²', '³', '≥', '≤', '≠', '℄', '∠', 'Δ', 'R'];

const QUICK_LINETYPES: Array<{ value: LinetypeName | 'BYLAYER'; label: string }> = [
  { value: 'BYLAYER', label: 'ByLayer' },
  { value: 'Continuous', label: 'Continuous' },
  { value: 'Dashed', label: 'Dashed' },
  { value: 'Center', label: 'Center' },
  { value: 'Hidden', label: 'Hidden' },
  { value: 'Phantom', label: 'Phantom' },
  { value: 'DashDot', label: 'DashDot' },
];

/* Universal pattern list sourced from HATCH_PATTERN_CATALOG */

export function computeSpotAnchorPosition(
  anchor: { minX: number; minY: number; maxX: number; maxY: number },
  box: { width: number; height: number },
  container: { width: number; height: number },
  preferAbove = true,
  margin = 10
): { left: number; top: number } {
  const cx = (anchor.minX + anchor.maxX) / 2;
  const maxLeft = Math.max(margin, container.width - box.width - margin);
  const left = Math.max(margin, Math.min(cx - box.width / 2, maxLeft));

  const aboveTop = anchor.minY - box.height - 14;
  const belowTop = anchor.maxY + 14;
  const maxTop = Math.max(margin, container.height - box.height - margin);

  let top: number;
  if (preferAbove) {
    top = aboveTop >= margin ? aboveTop : belowTop <= maxTop ? belowTop : margin;
  } else {
    top = belowTop <= maxTop ? belowTop : aboveTop >= margin ? aboveTop : margin;
  }
  return { left: Math.round(left), top: Math.round(Math.max(margin, Math.min(top, maxTop))) };
}

interface SpotTextEditorProps {
  entity: SpotTextEntity;
  screenAnchor: Point2D;
  containerSize: { width: number; height: number };
  doc: DrawingDocument;
  onCommit: (payload: SpotTextCommitPayload) => void;
  onCancel: () => void;
  onOpenFullLeaderEditor?: (ent: LeaderEntity, draftText: string) => void;
}

export const SpotTextEditor: React.FC<SpotTextEditorProps> = ({
  entity,
  screenAnchor,
  containerSize,
  doc,
  onCommit,
  onCancel,
  onOpenFullLeaderEditor,
}) => {
  const isMultiline = entity.type === 'mtext' || entity.type === 'leader';
  const isDim = entity.type === 'dimension';
  const isAttDef = entity.type === 'attdef';
  const isLeader = entity.type === 'leader';

  const initialText = isDim
    ? entity.overrideText || ''
    : isAttDef
      ? entity.defaultValue
      : entity.text;

  const [text, setText] = useState(initialText);
  const [tag, setTag] = useState(isAttDef ? entity.tag : '');
  const [prompt, setPrompt] = useState(isAttDef ? entity.prompt : '');
  const [height, setHeight] = useState<number>(
    isLeader ? entity.textHeight : isDim ? 0 : entity.height
  );
  const [rotation, setRotation] = useState<number>(
    isDim || isLeader ? 0 : entity.rotation
  );
  const [styleId, setStyleId] = useState<string>(
    isDim ? doc.activeTextStyleId : entity.styleId || doc.activeTextStyleId
  );
  const [align, setAlign] = useState<'left' | 'center' | 'right'>(
    isDim
      ? 'center'
      : isLeader
        ? entity.textAlign === 'left' || entity.textAlign === 'center' || entity.textAlign === 'right'
          ? entity.textAlign
          : 'left'
        : entity.align
  );
  const [color, setColor] = useState<string>(
    isLeader ? entity.textColor || 'BYLAYER' : entity.color
  );
  const [showSymbols, setShowSymbols] = useState(false);
  const [dragOffset, setDragOffset] = useState<Point2D>({ x: 0, y: 0 });

  const inputRef = useRef<HTMLTextAreaElement | HTMLInputElement | null>(null);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.focus();
    el.select();
  }, [entity.id]);

  const panelW = isDim ? 316 : 368;
  const panelH = isMultiline ? 156 : isAttDef ? 154 : 118;
  const basePos = useMemo(
    () =>
      computeSpotAnchorPosition(
        {
          minX: screenAnchor.x - 20,
          minY: screenAnchor.y - 12,
          maxX: screenAnchor.x + 20,
          maxY: screenAnchor.y + 12,
        },
        { width: panelW, height: panelH },
        containerSize,
        false,
        10
      ),
    [screenAnchor.x, screenAnchor.y, panelW, panelH, containerSize]
  );

  const left = Math.max(8, Math.min(basePos.left + dragOffset.x, Math.max(8, containerSize.width - panelW - 8)));
  const top = Math.max(8, Math.min(basePos.top + dragOffset.y, Math.max(8, containerSize.height - 48)));

  const startDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const t = e.target as HTMLElement;
    if (t.closest('button, input, select, textarea')) return;
    e.preventDefault();
    const sx = e.clientX;
    const sy = e.clientY;
    const ox = dragOffset.x;
    const oy = dragOffset.y;
    const onMove = (ev: PointerEvent) => setDragOffset({ x: ox + (ev.clientX - sx), y: oy + (ev.clientY - sy) });
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const insertToken = (token: string) => {
    const el = inputRef.current;
    if (!el) {
      setText((prev) => prev + token);
      return;
    }
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    const next = text.slice(0, start) + token + text.slice(end);
    setText(next);
    requestAnimationFrame(() => {
      el.focus();
      const caret = start + token.length;
      el.setSelectionRange(caret, caret);
    });
  };

  const handleConfirm = () => {
    if (isDim) {
      onCommit({ text });
      return;
    }
    if (isAttDef) {
      onCommit({
        text,
        tag: tag.trim() || entity.tag,
        prompt: prompt.trim(),
        height: Math.max(0.01, height || entity.height),
        rotation,
        styleId,
        align,
        color,
      });
      return;
    }
    if (isLeader) {
      onCommit({
        text,
        height: Math.max(0.01, height || entity.textHeight),
        align,
        color,
      });
      return;
    }
    onCommit({
      text,
      height: Math.max(0.01, height || entity.height),
      rotation,
      styleId,
      align,
      color,
    });
  };

  const badgeLabel =
    entity.type === 'mtext'
      ? 'MTEXT'
      : entity.type === 'text'
        ? 'TEXT'
        : entity.type === 'attdef'
          ? 'ATTDEF'
          : entity.type === 'leader'
            ? entity.isMulti
              ? 'MLEADER'
              : 'LEADER'
            : 'DIMENSION';

  return (
    <div
      data-spot-editor="text"
      style={{ left, top, width: panelW }}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') {
          e.preventDefault();
          onCancel();
        }
      }}
      className="absolute z-30 rounded-md border border-[#38bdf8] bg-[#141922]/96 backdrop-blur-xs shadow-[0_14px_38px_rgba(0,0,0,0.68)] text-[#e2e8f0] text-[11px] overflow-hidden cad-anim-toast"
    >
      {/* Contextual Spot Formatting Toolbar */}
      <div
        onPointerDown={startDrag}
        className="flex flex-wrap items-center gap-1 px-2 py-1 bg-[#0f131a] border-b border-[#283244] cursor-move select-none"
      >
        <GripVertical size={11} className="text-[#475569] shrink-0" />
        <span className="text-[9.5px] font-mono-cad font-semibold tracking-wider text-[#38bdf8] mr-0.5">
          {badgeLabel}
        </span>

        {!isDim && (
          <label className="flex items-center gap-0.5 text-[10px] text-[#94a3b8]" title="Text Height">
            <span>H</span>
            <input
              type="number"
              min={0.1}
              step={10}
              value={height}
              onChange={(e) => setHeight(Math.max(0.01, Number(e.target.value) || 1))}
              className="w-12 bg-[#1a212e] border border-[#334055] rounded-xs px-1 py-[1px] text-[10px] font-mono-cad text-white tabular-nums focus:outline-none focus:border-[#38bdf8]"
            />
          </label>
        )}

        {!isDim && !isLeader && (
          <label className="flex items-center gap-0.5 text-[10px] text-[#94a3b8]" title="Rotation (degrees)">
            <span>∠</span>
            <input
              type="number"
              step={15}
              value={Number(rotation.toFixed(2))}
              onChange={(e) => setRotation(Number(e.target.value) || 0)}
              className="w-11 bg-[#1a212e] border border-[#334055] rounded-xs px-1 py-[1px] text-[10px] font-mono-cad text-white tabular-nums focus:outline-none focus:border-[#38bdf8]"
            />
          </label>
        )}

        {!isDim && (
          <div className="inline-flex rounded-xs border border-[#334055] overflow-hidden">
            {(
              [
                { v: 'left' as const, icon: <AlignLeft size={10} /> },
                { v: 'center' as const, icon: <AlignCenter size={10} /> },
                { v: 'right' as const, icon: <AlignRight size={10} /> },
              ]
            ).map((opt) => (
              <button
                key={opt.v}
                type="button"
                title={`Align ${opt.v}`}
                onClick={() => setAlign(opt.v)}
                className={`p-1 ${
                  align === opt.v ? 'bg-[#38bdf8] text-[#0f172a]' : 'bg-[#1a212e] text-[#94a3b8] hover:text-white'
                }`}
              >
                {opt.icon}
              </button>
            ))}
          </div>
        )}

        {!isDim && (
          <div className="flex items-center gap-0.5" title="Text color">
            <input
              type="color"
              value={color.startsWith('#') ? color : '#f8fafc'}
              onChange={(e) => setColor(e.target.value)}
              className="w-4.5 h-4.5 rounded-xs border border-[#334055] bg-transparent cursor-pointer p-0"
            />
            {color !== 'BYLAYER' && (
              <button
                type="button"
                onClick={() => setColor('BYLAYER')}
                title="Reset color to ByLayer"
                className="px-1 py-[1px] text-[9px] rounded-xs border border-[#334055] text-[#94a3b8] hover:text-white"
              >
                ByL
              </button>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            const upper = text === text.toUpperCase() && text !== text.toLowerCase();
            setText(upper ? text.toLowerCase() : text.toUpperCase());
          }}
          title="Toggle UPPERCASE / lowercase"
          className="px-1 py-[1px] text-[9.5px] font-mono-cad rounded-xs border border-[#334055] bg-[#1a212e] text-[#cbd5e1] hover:text-white"
        >
          Aa
        </button>

        <button
          type="button"
          onClick={() => setShowSymbols((v) => !v)}
          title="Insert CAD symbol"
          className={`px-1 py-[1px] text-[9.5px] font-mono-cad rounded-xs border ${
            showSymbols
              ? 'border-[#38bdf8] bg-[#38bdf8]/20 text-white'
              : 'border-[#334055] bg-[#1a212e] text-[#cbd5e1] hover:text-white'
          }`}
        >
          Ø±
        </button>

        <button
          type="button"
          onClick={onCancel}
          aria-label="Cancel spot text edit"
          title="Cancel (Esc)"
          className="ml-auto p-0.5 rounded-xs text-[#94a3b8] hover:text-white hover:bg-[#2a3342]"
        >
          <X size={12} />
        </button>
      </div>

      {/* Text Style Row (for text / mtext / attdef) */}
      {!isDim && !isLeader && doc.textStyles.length > 0 && (
        <div className="flex items-center gap-1.5 px-2 py-1 bg-[#121720] border-b border-[#222a38] text-[10px]">
          <span className="text-[#64748b] shrink-0">Style</span>
          <select
            value={styleId}
            onChange={(e) => setStyleId(e.target.value)}
            className="flex-1 min-w-0 bg-[#1a212e] border border-[#334055] rounded-xs px-1.5 py-[1px] text-[10px] text-white focus:outline-none focus:border-[#38bdf8]"
          >
            {doc.textStyles.map((st) => (
              <option key={st.id} value={st.id}>
                {st.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Optional CAD Symbols Strip */}
      {showSymbols && (
        <div className="flex flex-wrap gap-1 px-2 py-1 bg-[#10151e] border-b border-[#222a38]">
          {SPOT_SYMBOLS.map((sym) => (
            <button
              key={sym}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => insertToken(sym)}
              className="px-1.5 py-[1px] rounded-xs bg-[#1c2433] hover:bg-[#38bdf8] hover:text-[#0f172a] border border-[#2f3b50] font-mono-cad text-[10px] text-[#e2e8f0]"
            >
              {sym}
            </button>
          ))}
        </div>
      )}

      {/* Input Area */}
      <div className="p-2 space-y-1.5">
        {isAttDef && (
          <div className="grid grid-cols-2 gap-1.5">
            <label className="space-y-0.5">
              <span className="text-[9.5px] text-[#94a3b8]">Tag</span>
              <input
                type="text"
                value={tag}
                onChange={(e) => setTag(e.target.value.toUpperCase().replace(/\s+/g, '_'))}
                className="w-full bg-[#0c1017] border border-[#334055] focus:border-[#38bdf8] rounded-xs px-1.5 py-1 font-mono-cad text-[11px] text-white outline-none"
              />
            </label>
            <label className="space-y-0.5">
              <span className="text-[9.5px] text-[#94a3b8]">Prompt</span>
              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                className="w-full bg-[#0c1017] border border-[#334055] focus:border-[#38bdf8] rounded-xs px-1.5 py-1 text-[11px] text-white outline-none"
              />
            </label>
          </div>
        )}

        {isMultiline ? (
          <textarea
            ref={inputRef as React.RefObject<HTMLTextAreaElement>}
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                handleConfirm();
              }
            }}
            placeholder="Type text..."
            style={{ textAlign: align }}
            className="w-full bg-[#0b0f16] border border-[#334155] focus:border-[#38bdf8] rounded-xs px-2 py-1.5 font-mono-cad text-[12px] text-white outline-none resize-y min-h-[54px]"
          />
        ) : (
          <input
            ref={inputRef as React.RefObject<HTMLInputElement>}
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleConfirm();
              }
            }}
            placeholder={
              isDim
                ? 'Override text (blank or <> for auto)'
                : isAttDef
                  ? 'Default attribute value'
                  : 'Enter text...'
            }
            className="w-full bg-[#0b0f16] border border-[#334155] focus:border-[#38bdf8] rounded-xs px-2 py-1.5 font-mono-cad text-[12px] text-white outline-none"
          />
        )}

        {isDim && (
          <div className="flex flex-wrap items-center gap-1">
            {[
              { label: 'Ø<>', val: 'Ø<>' },
              { label: 'R<>', val: 'R<>' },
              { label: '<>±0.5', val: '<>±0.5' },
              { label: '<> TYP.', val: '<> TYP.' },
              { label: 'Auto (<>)', val: '' },
            ].map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => setText(chip.val)}
                className="px-1.5 py-[1px] rounded-xs bg-[#1d2533] hover:bg-[#2a3548] border border-[#334055] font-mono-cad text-[9.5px] text-[#cbd5e1] hover:text-white"
              >
                {chip.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="flex items-center justify-between gap-2 px-2 py-1 bg-[#0f131a] border-t border-[#283244]">
        <div className="flex items-center gap-1.5">
          {isLeader && onOpenFullLeaderEditor ? (
            <button
              type="button"
              onClick={() => onOpenFullLeaderEditor(entity, text)}
              className="flex items-center gap-1 px-1.5 py-0.5 rounded-xs border border-[#334055] bg-[#1a212e] hover:bg-[#263042] text-[10px] text-[#7dd3fc]"
            >
              <ExternalLink size={10} />
              <span>Full Editor</span>
            </button>
          ) : (
            <span className="text-[9.5px] text-[#64748b]">
              {isMultiline ? 'Ctrl+Enter Apply · Esc Cancel' : 'Enter Apply · Esc Cancel'}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onCancel}
            className="px-2 py-0.5 rounded-xs bg-[#222936] hover:bg-[#2d3647] text-[#cbd5e1] text-[10.5px]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="flex items-center gap-1 px-2.5 py-0.5 rounded-xs bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0f172a] font-semibold text-[10.5px]"
          >
            <Check size={11} />
            <span>Apply</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface SpotObjectEditorProps {
  entities: CadEntity[];
  screenBBox: { minX: number; minY: number; maxX: number; maxY: number };
  containerSize: { width: number; height: number };
  doc: DrawingDocument;
  onPatchEntities: (ids: string[], updater: (ent: CadEntity) => CadEntity) => void;
  onRunCommand: (cmd: CadCommandId) => void;
  onOpenSpotText: (ent: SpotTextEntity) => void;
  onOpenFullLeaderEditor: (ent: LeaderEntity) => void;
  onOpenSystemModal: (modal: 'hatchedit' | 'tableedit' | 'eattedit' | 'bedit') => void;
  onOpenPropertiesPanel: () => void;
  onDeleteSelected: () => void;
  onDismiss: () => void;
}

export const SpotObjectEditor: React.FC<SpotObjectEditorProps> = ({
  entities,
  screenBBox,
  containerSize,
  doc,
  onPatchEntities,
  onRunCommand,
  onOpenSpotText,
  onOpenFullLeaderEditor,
  onOpenSystemModal,
  onOpenPropertiesPanel,
  onDeleteSelected,
  onDismiss,
}) => {
  const [folded, setFolded] = useState(false);
  const [dragOffset, setDragOffset] = useState<Point2D>({ x: 0, y: 0 });
  const selectionSignature = useMemo(() => entities.map((e) => e.id).join(','), [entities]);

  useEffect(() => {
    setDragOffset({ x: 0, y: 0 });
  }, [selectionSignature]);

  const single = entities.length === 1 ? entities[0] : null;
  const ids = useMemo(() => entities.map((e) => e.id), [entities]);
  const lockedLayerIds = useMemo(
    () => new Set(doc.layers.filter((l) => l.locked).map((l) => l.id)),
    [doc.layers]
  );
  const allLocked = entities.length > 0 && entities.every((e) => lockedLayerIds.has(e.layerId));

  const commonLayerId = useMemo(() => {
    const first = entities[0]?.layerId;
    return entities.every((e) => e.layerId === first) ? first : '__MIXED__';
  }, [entities]);

  const commonLinetype = useMemo(() => {
    const first = entities[0]?.linetype;
    return entities.every((e) => e.linetype === first) ? first : '__MIXED__';
  }, [entities]);

  const commonColor = useMemo(() => {
    const first = entities[0]?.color || 'BYLAYER';
    if (!entities.every((e) => e.color === first)) return 'MIXED';
    return first;
  }, [entities]);

  const activeLayerColor =
    doc.layers.find((l) => l.id === (commonLayerId === '__MIXED__' ? doc.activeLayerId : commonLayerId))
      ?.color || '#ffffff';

  const estWidth = Math.min(468, Math.max(296, containerSize.width - 20));
  const estHeight = folded ? 30 : 62;
  const basePos = useMemo(
    () => computeSpotAnchorPosition(screenBBox, { width: estWidth, height: estHeight }, containerSize, true, 10),
    [screenBBox, estWidth, estHeight, containerSize]
  );

  const left = Math.max(8, Math.min(basePos.left + dragOffset.x, Math.max(8, containerSize.width - estWidth - 8)));
  const top = Math.max(8, Math.min(basePos.top + dragOffset.y, Math.max(8, containerSize.height - estHeight - 8)));

  if (entities.length === 0 || containerSize.width < 260) return null;

  const leaderCount = entities.filter((e) => e.type === 'leader').length;

  const startDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('button, input, select')) return;
    e.preventDefault();
    const sx = e.clientX;
    const sy = e.clientY;
    const ox = dragOffset.x;
    const oy = dragOffset.y;
    const onMove = (ev: PointerEvent) => setDragOffset({ x: ox + (ev.clientX - sx), y: oy + (ev.clientY - sy) });
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const titleLabel = single ? single.type.toUpperCase() : `${entities.length} OBJECTS`;

  const patchSingle = (fn: (ent: CadEntity) => CadEntity) => {
    if (!single || allLocked) return;
    onPatchEntities([single.id], fn);
  };

  const renderSpecificControls = () => {
    if (!single) {
      return (
        <div className="flex flex-wrap items-center gap-1">
          <SpotBtn label="Group" onClick={() => onRunCommand('GROUP')} disabled={allLocked} />
          <SpotBtn label="Ungroup" onClick={() => onRunCommand('UNGROUP')} disabled={allLocked} />
          <SpotBtn label="Join" onClick={() => onRunCommand('JOIN')} disabled={allLocked} />
          <SpotBtn label="Align" onClick={() => onRunCommand('ALIGN')} disabled={allLocked} />
          {leaderCount >= 2 && (
            <>
              <SpotBtn label="Align Leaders" accent onClick={() => onRunCommand('MLEADER_ALIGN')} disabled={allLocked} />
              <SpotBtn label="Collect" accent onClick={() => onRunCommand('MLEADER_COLLECT')} disabled={allLocked} />
            </>
          )}
        </div>
      );
    }

    switch (single.type) {
      case 'line': {
        const dx = single.p2.x - single.p1.x;
        const dy = single.p2.y - single.p1.y;
        const len = Math.hypot(dx, dy);
        const angDeg = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
        return (
          <>
            <SpotNum
              label="Len"
              value={Number(len.toFixed(2))}
              min={0.01}
              step={10}
              disabled={allLocked}
              onChange={(nextLen) => {
                const rad = Math.atan2(dy, dx);
                patchSingle((e) =>
                  e.type === 'line'
                    ? { ...e, p2: { x: e.p1.x + Math.cos(rad) * nextLen, y: e.p1.y + Math.sin(rad) * nextLen } }
                    : e
                );
              }}
            />
            <SpotNum
              label="Ang°"
              value={Number(angDeg.toFixed(2))}
              step={5}
              disabled={allLocked}
              onChange={(nextDeg) => {
                const rad = (nextDeg * Math.PI) / 180;
                const d = Math.max(0.01, len);
                patchSingle((e) =>
                  e.type === 'line'
                    ? { ...e, p2: { x: e.p1.x + Math.cos(rad) * d, y: e.p1.y + Math.sin(rad) * d } }
                    : e
                );
              }}
            />
            <SpotBtn
              label="Flip"
              icon={<ArrowLeftRight size={10} />}
              disabled={allLocked}
              onClick={() => patchSingle((e) => (e.type === 'line' ? { ...e, p1: e.p2, p2: e.p1 } : e))}
            />
          </>
        );
      }
      case 'circle':
        return (
          <>
            <SpotNum
              label="R"
              value={Number(single.radius.toFixed(2))}
              min={0.01}
              step={10}
              disabled={allLocked}
              onChange={(r) => patchSingle((e) => (e.type === 'circle' ? { ...e, radius: Math.max(0.01, r) } : e))}
            />
            <SpotNum
              label="Ø"
              value={Number((single.radius * 2).toFixed(2))}
              min={0.02}
              step={10}
              disabled={allLocked}
              onChange={(d) => patchSingle((e) => (e.type === 'circle' ? { ...e, radius: Math.max(0.01, d / 2) } : e))}
            />
          </>
        );
      case 'arc': {
        const sDeg = ((single.startAngle * 180) / Math.PI + 360) % 360;
        const eDeg = ((single.endAngle * 180) / Math.PI + 360) % 360;
        return (
          <>
            <SpotNum
              label="R"
              value={Number(single.radius.toFixed(2))}
              min={0.01}
              step={10}
              disabled={allLocked}
              onChange={(r) => patchSingle((e) => (e.type === 'arc' ? { ...e, radius: Math.max(0.01, r) } : e))}
            />
            <SpotNum
              label="Start°"
              value={Number(sDeg.toFixed(1))}
              step={5}
              disabled={allLocked}
              onChange={(d) =>
                patchSingle((e) => (e.type === 'arc' ? { ...e, startAngle: (d * Math.PI) / 180 } : e))
              }
            />
            <SpotNum
              label="End°"
              value={Number(eDeg.toFixed(1))}
              step={5}
              disabled={allLocked}
              onChange={(d) =>
                patchSingle((e) => (e.type === 'arc' ? { ...e, endAngle: (d * Math.PI) / 180 } : e))
              }
            />
          </>
        );
      }
      case 'rect': {
        const w = Math.abs(single.p2.x - single.p1.x);
        const h = Math.abs(single.p2.y - single.p1.y);
        const rotDeg = ((single.rotation || 0) * 180) / Math.PI;
        return (
          <>
            <SpotNum
              label="W"
              value={Number(w.toFixed(2))}
              min={0.01}
              step={10}
              disabled={allLocked}
              onChange={(nw) =>
                patchSingle((e) => {
                  if (e.type !== 'rect') return e;
                  const dir = e.p2.x >= e.p1.x ? 1 : -1;
                  return { ...e, p2: { ...e.p2, x: e.p1.x + dir * Math.max(0.01, nw) } };
                })
              }
            />
            <SpotNum
              label="H"
              value={Number(h.toFixed(2))}
              min={0.01}
              step={10}
              disabled={allLocked}
              onChange={(nh) =>
                patchSingle((e) => {
                  if (e.type !== 'rect') return e;
                  const dir = e.p2.y >= e.p1.y ? 1 : -1;
                  return { ...e, p2: { ...e.p2, y: e.p1.y + dir * Math.max(0.01, nh) } };
                })
              }
            />
            <SpotNum
              label="Rot°"
              value={Number(rotDeg.toFixed(1))}
              step={15}
              disabled={allLocked}
              onChange={(deg) =>
                patchSingle((e) => (e.type === 'rect' ? { ...e, rotation: (deg * Math.PI) / 180 } : e))
              }
            />
          </>
        );
      }
      case 'ellipse':
        return (
          <>
            <SpotNum
              label="Rx"
              value={Number(single.rx.toFixed(2))}
              min={0.01}
              step={10}
              disabled={allLocked}
              onChange={(rx) => patchSingle((e) => (e.type === 'ellipse' ? { ...e, rx: Math.max(0.01, rx) } : e))}
            />
            <SpotNum
              label="Ry"
              value={Number(single.ry.toFixed(2))}
              min={0.01}
              step={10}
              disabled={allLocked}
              onChange={(ry) => patchSingle((e) => (e.type === 'ellipse' ? { ...e, ry: Math.max(0.01, ry) } : e))}
            />
            <SpotNum
              label="Rot°"
              value={Number(((single.rotation * 180) / Math.PI).toFixed(1))}
              step={15}
              disabled={allLocked}
              onChange={(deg) =>
                patchSingle((e) => (e.type === 'ellipse' ? { ...e, rotation: (deg * Math.PI) / 180 } : e))
              }
            />
          </>
        );
      case 'polygon':
        return (
          <>
            <SpotNum
              label="Sides"
              value={single.sides}
              min={3}
              max={64}
              step={1}
              widthClass="w-10"
              disabled={allLocked}
              onChange={(sides) =>
                patchSingle((e) =>
                  e.type === 'polygon' ? { ...e, sides: Math.max(3, Math.min(64, Math.round(sides))) } : e
                )
              }
            />
            <SpotNum
              label="R"
              value={Number(single.radius.toFixed(2))}
              min={0.01}
              step={10}
              disabled={allLocked}
              onChange={(r) => patchSingle((e) => (e.type === 'polygon' ? { ...e, radius: Math.max(0.01, r) } : e))}
            />
            <SpotBtn
              label={single.inscribed ? 'Inscribed' : 'Circum.'}
              disabled={allLocked}
              onClick={() => patchSingle((e) => (e.type === 'polygon' ? { ...e, inscribed: !e.inscribed } : e))}
            />
          </>
        );
      case 'polyline':
        return (
          <>
            <span className="text-[10px] font-mono-cad text-[#94a3b8] px-1">
              {single.points.length} pts
            </span>
            <SpotBtn
              label={single.closed ? 'Closed' : 'Open'}
              accent={single.closed}
              disabled={allLocked}
              onClick={() => patchSingle((e) => (e.type === 'polyline' ? { ...e, closed: !e.closed } : e))}
            />
            <SpotBtn label="Explode" disabled={allLocked} onClick={() => onRunCommand('EXPLODE')} />
          </>
        );
      case 'mline':
        return (
          <>
            <SpotNum
              label="Width"
              value={Number(single.offset.toFixed(2))}
              min={0.1}
              step={10}
              disabled={allLocked}
              onChange={(w) => patchSingle((e) => (e.type === 'mline' ? { ...e, offset: Math.max(0.1, w) } : e))}
            />
            <SpotBtn
              label={single.closed ? 'Closed' : 'Open'}
              accent={single.closed}
              disabled={allLocked}
              onClick={() => patchSingle((e) => (e.type === 'mline' ? { ...e, closed: !e.closed } : e))}
            />
          </>
        );
      case 'spline':
        return (
          <>
            <span className="text-[10px] font-mono-cad text-[#94a3b8] px-1">
              {single.controlPoints.length} ctrl pts
            </span>
            <SpotBtn
              label={single.closed ? 'Closed' : 'Open'}
              accent={single.closed}
              disabled={allLocked}
              onClick={() => patchSingle((e) => (e.type === 'spline' ? { ...e, closed: !e.closed } : e))}
            />
          </>
        );
      case 'text':
      case 'mtext':
        return (
          <>
            <SpotBtn
              label="Edit Text"
              icon={<Edit3 size={10} />}
              accent
              disabled={allLocked}
              onClick={() => onOpenSpotText(single)}
            />
            <SpotNum
              label="H"
              value={Number(single.height.toFixed(2))}
              min={0.01}
              step={10}
              disabled={allLocked}
              onChange={(h) =>
                patchSingle((e) =>
                  e.type === 'text' || e.type === 'mtext' ? { ...e, height: Math.max(0.01, h) } : e
                )
              }
            />
            <SpotNum
              label="Rot°"
              value={Number(single.rotation.toFixed(1))}
              step={15}
              widthClass="w-11"
              disabled={allLocked}
              onChange={(rot) =>
                patchSingle((e) => (e.type === 'text' || e.type === 'mtext' ? { ...e, rotation: rot } : e))
              }
            />
            <div className="inline-flex rounded-xs border border-[#334055] overflow-hidden">
              {(['left', 'center', 'right'] as const).map((al) => (
                <button
                  key={al}
                  type="button"
                  disabled={allLocked}
                  onClick={() =>
                    patchSingle((e) => (e.type === 'text' || e.type === 'mtext' ? { ...e, align: al } : e))
                  }
                  className={`px-1 py-[2px] text-[9.5px] uppercase ${
                    single.align === al
                      ? 'bg-[#38bdf8] text-[#0f172a] font-semibold'
                      : 'bg-[#1a212e] text-[#94a3b8] hover:text-white'
                  }`}
                >
                  {al[0]}
                </button>
              ))}
            </div>
          </>
        );
      case 'attdef':
        return (
          <>
            <SpotBtn
              label="Spot Edit"
              icon={<Edit3 size={10} />}
              accent
              disabled={allLocked}
              onClick={() => onOpenSpotText(single)}
            />
            <span className="text-[10px] font-mono-cad text-[#7dd3fc] truncate max-w-[90px]">
              {single.tag}
            </span>
            <SpotNum
              label="H"
              value={Number(single.height.toFixed(2))}
              min={0.01}
              step={10}
              disabled={allLocked}
              onChange={(h) =>
                patchSingle((e) => (e.type === 'attdef' ? { ...e, height: Math.max(0.01, h) } : e))
              }
            />
          </>
        );
      case 'leader':
        return (
          <>
            <SpotBtn
              label="Spot Text"
              icon={<Edit3 size={10} />}
              accent
              disabled={allLocked}
              onClick={() => onOpenSpotText(single)}
            />
            <SpotBtn
              label="Options"
              icon={<ExternalLink size={10} />}
              disabled={allLocked}
              onClick={() => onOpenFullLeaderEditor(single)}
            />
            <select
              value={single.leaderType || 'straight'}
              disabled={allLocked}
              title="Leader line type"
              onChange={(e) =>
                patchSingle((ent) =>
                  ent.type === 'leader' ? { ...ent, leaderType: e.target.value as LeaderLineType } : ent
                )
              }
              className="bg-[#1a212e] border border-[#334055] rounded-xs px-1 py-[2px] text-[10px] text-white"
            >
              <option value="straight">Straight</option>
              <option value="spline">Spline</option>
              <option value="none">None</option>
            </select>
            <select
              value={single.frameStyle || (single.boxed ? 'rect' : 'none')}
              disabled={allLocked}
              title="Text frame"
              onChange={(e) => {
                const fs = e.target.value as LeaderFrameStyle;
                patchSingle((ent) =>
                  ent.type === 'leader' ? { ...ent, frameStyle: fs, boxed: fs !== 'none' } : ent
                );
              }}
              className="bg-[#1a212e] border border-[#334055] rounded-xs px-1 py-[2px] text-[10px] text-white"
            >
              <option value="none">No Frame</option>
              <option value="rect">Rect</option>
              <option value="rounded">Rounded</option>
              <option value="capsule">Capsule</option>
            </select>
            <SpotBtn
              label="+Branch"
              icon={<GitBranch size={10} />}
              disabled={allLocked}
              onClick={() => onRunCommand('ADD_LEADER')}
            />
            <SpotBtn
              label="Flip"
              icon={<ArrowLeftRight size={10} />}
              disabled={allLocked}
              onClick={() =>
                patchSingle((ent) => {
                  if (ent.type !== 'leader') return ent;
                  const nextSide = ent.textSide === 'left' ? 'right' : 'left';
                  return { ...ent, textSide: nextSide };
                })
              }
            />
          </>
        );
      case 'dimension':
        return (
          <>
            <SpotBtn
              label="Override"
              icon={<Edit3 size={10} />}
              accent
              disabled={allLocked}
              onClick={() => onOpenSpotText(single)}
            />
            <select
              value={single.styleId}
              disabled={allLocked}
              title="Dimension Style"
              onChange={(e) =>
                patchSingle((ent) => (ent.type === 'dimension' ? { ...ent, styleId: e.target.value } : ent))
              }
              className="bg-[#1a212e] border border-[#334055] rounded-xs px-1 py-[2px] text-[10px] text-white max-w-[110px]"
            >
              {doc.dimStyles.map((ds) => (
                <option key={ds.id} value={ds.id}>
                  {ds.name}
                </option>
              ))}
            </select>
            {single.overrideText && (
              <SpotBtn
                label="Reset <>"
                disabled={allLocked}
                onClick={() =>
                  patchSingle((ent) => (ent.type === 'dimension' ? { ...ent, overrideText: '' } : ent))
                }
              />
            )}
          </>
        );
      case 'hatch':
        return (
          <>
            <select
              value={single.pattern}
              disabled={allLocked}
              title="Hatch Pattern"
              onChange={(e) =>
                patchSingle((ent) =>
                  ent.type === 'hatch'
                    ? { ...ent, pattern: e.target.value as HatchPatternName, definitionLines: undefined }
                    : ent
                )
              }
              className="bg-[#1a212e] border border-[#334055] rounded-xs px-1 py-[2px] text-[10px] text-white max-w-[115px]"
            >
              {HATCH_CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                <optgroup key={cat} label={cat}>
                  {HATCH_PATTERN_CATALOG.filter((p) => p.category === cat).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.id}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            {single.pattern !== 'SOLID' && single.pattern !== 'GRADIENT' && (
              <SpotNum
                label="Scale"
                value={Number(single.scale.toFixed(2))}
                min={0.1}
                step={25}
                disabled={allLocked}
                onChange={(sc) =>
                  patchSingle((ent) =>
                    ent.type === 'hatch'
                      ? { ...ent, scale: Math.max(0.1, sc), definitionLines: undefined }
                      : ent
                  )
                }
              />
            )}
            {single.pattern !== 'SOLID' && (
              <SpotNum
                label="Ang°"
                value={Number((single.pattern === 'GRADIENT' ? (single.gradientAngle ?? single.angle) : single.angle).toFixed(1))}
                step={15}
                widthClass="w-11"
                disabled={allLocked}
                onChange={(ang) =>
                  patchSingle((ent) =>
                    ent.type === 'hatch'
                      ? ent.pattern === 'GRADIENT'
                        ? { ...ent, gradientAngle: ang }
                        : { ...ent, angle: ang, definitionLines: undefined }
                      : ent
                  )
                }
              />
            )}
            {single.pattern !== 'SOLID' && single.pattern !== 'GRADIENT' && (
              <SpotBtn
                label="Double"
                accent={Boolean(single.doubleHatch)}
                disabled={allLocked}
                onClick={() =>
                  patchSingle((ent) =>
                    ent.type === 'hatch'
                      ? { ...ent, doubleHatch: !ent.doubleHatch, definitionLines: undefined }
                      : ent
                  )
                }
              />
            )}
            <SpotBtn label="Edit..." accent onClick={() => onOpenSystemModal('hatchedit')} />
          </>
        );
      case 'table':
        return (
          <>
            <span className="text-[10px] font-mono-cad text-[#94a3b8] px-1">
              {single.rows}×{single.cols}
            </span>
            <SpotBtn label="Edit Table..." accent onClick={() => onOpenSystemModal('tableedit')} />
          </>
        );
      case 'blockref': {
        const blk = doc.blocks[single.blockName];
        const hasAttrs = Boolean(
          (blk?.attributes && blk.attributes.length > 0) ||
            (single.attributes && Object.keys(single.attributes).length > 0)
        );
        return (
          <>
            <span className="text-[10px] font-mono-cad text-[#7dd3fc] truncate max-w-[96px]">
              {single.blockName}
            </span>
            <SpotNum
              label="SX"
              value={Number(single.scaleX.toFixed(3))}
              step={0.1}
              widthClass="w-12"
              disabled={allLocked}
              onChange={(sc) =>
                patchSingle((ent) =>
                  ent.type === 'blockref'
                    ? { ...ent, scaleX: Math.abs(sc) < 0.01 ? (sc < 0 ? -0.01 : 0.01) : sc }
                    : ent
                )
              }
            />
            <SpotNum
              label="SY"
              value={Number(single.scaleY.toFixed(3))}
              step={0.1}
              widthClass="w-12"
              disabled={allLocked}
              onChange={(sc) =>
                patchSingle((ent) =>
                  ent.type === 'blockref'
                    ? { ...ent, scaleY: Math.abs(sc) < 0.01 ? (sc < 0 ? -0.01 : 0.01) : sc }
                    : ent
                )
              }
            />
            <SpotNum
              label="Rot°"
              value={Number(single.rotation.toFixed(1))}
              step={15}
              widthClass="w-11"
              disabled={allLocked}
              onChange={(rot) =>
                patchSingle((ent) => (ent.type === 'blockref' ? { ...ent, rotation: rot } : ent))
              }
            />
            {hasAttrs && (
              <SpotBtn label="Attrs" accent onClick={() => onOpenSystemModal('eattedit')} />
            )}
            <SpotBtn label="Edit Blk" onClick={() => onOpenSystemModal('bedit')} />
            <SpotBtn label="Explode" disabled={allLocked} onClick={() => onRunCommand('EXPLODE')} />
          </>
        );
      }
      case 'point':
        return (
          <>
            <SpotNum
              label="X"
              value={Number(single.position.x.toFixed(2))}
              step={10}
              disabled={allLocked}
              onChange={(x) =>
                patchSingle((ent) => (ent.type === 'point' ? { ...ent, position: { ...ent.position, x } } : ent))
              }
            />
            <SpotNum
              label="Y"
              value={Number(single.position.y.toFixed(2))}
              step={10}
              disabled={allLocked}
              onChange={(y) =>
                patchSingle((ent) => (ent.type === 'point' ? { ...ent, position: { ...ent.position, y } } : ent))
              }
            />
          </>
        );
      default:
        return (
          <SpotBtn label="Open Properties" icon={<Sliders size={10} />} onClick={onOpenPropertiesPanel} />
        );
    }
  };

  return (
    <div
      data-spot-editor="object"
      style={{ left, top, maxWidth: Math.max(260, containerSize.width - 16) }}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      className="absolute z-20 rounded-md border border-[#3a4559] bg-[#141922]/94 backdrop-blur-xs shadow-[0_10px_28px_rgba(0,0,0,0.58)] text-[#e2e8f0] text-[10.5px] select-none overflow-hidden cad-anim-toast"
    >
      {/* Row 1: Type, Layer, Color, Linetype, Common Transform Actions */}
      <div
        onPointerDown={startDrag}
        className="flex items-center gap-1 px-1.5 py-1 bg-[#0f131a] cursor-move"
      >
        <GripVertical size={11} className="text-[#475569] shrink-0" />
        <span className="font-mono-cad text-[9.5px] font-semibold tracking-wider text-[#38bdf8] whitespace-nowrap pr-0.5">
          {titleLabel}
        </span>
        {allLocked && (
          <span className="text-[9px] font-semibold text-[#fbbf24] px-1 py-0 bg-[#f59e0b]/15 border border-[#f59e0b]/40 rounded-xs">
            LOCKED
          </span>
        )}

        <div className="flex items-center gap-1 bg-[#1a212e] border border-[#303a4d] rounded-xs px-1 py-[1px]">
          <span
            className="w-2 h-2 rounded-[1px] shrink-0 border border-white/25"
            style={{ backgroundColor: activeLayerColor }}
          />
          <select
            aria-label="Object layer"
            title="Change Layer"
            disabled={allLocked}
            value={commonLayerId}
            onChange={(e) => {
              if (e.target.value === '__MIXED__') return;
              onPatchEntities(ids, (ent) => ({ ...ent, layerId: e.target.value }));
            }}
            className="bg-transparent text-[10px] text-white max-w-[78px] focus:outline-none"
          >
            {commonLayerId === '__MIXED__' && <option value="__MIXED__" className="bg-[#181d26]">*Varies*</option>}
            {doc.layers.map((l) => (
              <option key={l.id} value={l.id} className="bg-[#181d26] text-white">
                {l.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-0.5" title="Object color">
          <input
            type="color"
            disabled={allLocked}
            value={commonColor.startsWith('#') ? commonColor : activeLayerColor}
            onChange={(e) => onPatchEntities(ids, (ent) => ({ ...ent, color: e.target.value }))}
            className="w-4.5 h-4.5 rounded-xs border border-[#303a4d] bg-transparent cursor-pointer p-0 disabled:opacity-40"
          />
          {commonColor !== 'BYLAYER' && (
            <button
              type="button"
              disabled={allLocked}
              onClick={() => onPatchEntities(ids, (ent) => ({ ...ent, color: 'BYLAYER' }))}
              title="Set color to ByLayer"
              className="px-1 py-[1px] rounded-xs border border-[#303a4d] text-[9px] text-[#94a3b8] hover:text-white"
            >
              ByL
            </button>
          )}
        </div>

        <select
          aria-label="Object linetype"
          title="Change Linetype"
          disabled={allLocked}
          value={commonLinetype}
          onChange={(e) => {
            if (e.target.value === '__MIXED__') return;
            onPatchEntities(ids, (ent) => ({
              ...ent,
              linetype: e.target.value as LinetypeName | 'BYLAYER',
            }));
          }}
          className="hidden sm:block bg-[#1a212e] border border-[#303a4d] rounded-xs px-1 py-[1px] text-[10px] text-[#dce3ed] max-w-[74px] focus:outline-none"
        >
          {commonLinetype === '__MIXED__' && <option value="__MIXED__">*Varies*</option>}
          {QUICK_LINETYPES.map((lt) => (
            <option key={lt.value} value={lt.value}>
              {lt.label}
            </option>
          ))}
        </select>

        <div className="w-px h-3.5 bg-[#2a3342] mx-0.5 shrink-0" />

        <SpotIconBtn icon={<Move size={11} />} title="Move (M)" disabled={allLocked} onClick={() => onRunCommand('MOVE')} />
        <SpotIconBtn icon={<Copy size={11} />} title="Copy (CO)" onClick={() => onRunCommand('COPY')} />
        <SpotIconBtn icon={<RotateCw size={11} />} title="Rotate (RO)" disabled={allLocked} onClick={() => onRunCommand('ROTATE')} />
        <SpotIconBtn icon={<Maximize2 size={11} />} title="Scale (SC)" disabled={allLocked} onClick={() => onRunCommand('SCALE')} />
        <SpotIconBtn icon={<FlipHorizontal2 size={11} />} title="Mirror (MI)" onClick={() => onRunCommand('MIRROR')} />
        <SpotIconBtn icon={<Paintbrush size={11} />} title="Match Properties (MA)" onClick={() => onRunCommand('MATCHPROP')} />
        <SpotIconBtn icon={<Sliders size={11} />} title="Properties Palette (PR)" onClick={onOpenPropertiesPanel} />
        <SpotIconBtn icon={<Trash2 size={11} />} title="Erase (Del)" danger disabled={allLocked} onClick={onDeleteSelected} />

        <div className="w-px h-3.5 bg-[#2a3342] mx-0.5 shrink-0" />
        <SpotIconBtn
          icon={folded ? <ChevronDown size={11} /> : <ChevronUp size={11} />}
          title={folded ? 'Expand spot controls' : 'Collapse spot controls'}
          onClick={() => setFolded((v) => !v)}
        />
        <SpotIconBtn icon={<X size={11} />} title="Hide for this selection" onClick={onDismiss} />
      </div>

      {/* Row 2: Entity-Specific Spot Controls */}
      {!folded && (
        <div className="flex flex-wrap items-center gap-1.5 px-2 py-1 border-t border-[#242c3b] bg-[#161c26]">
          {renderSpecificControls()}
        </div>
      )}
    </div>
  );
};

const SpotNum: React.FC<{
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  widthClass?: string;
  disabled?: boolean;
  onChange: (val: number) => void;
}> = ({ label, value, min, max, step = 1, widthClass = 'w-14', disabled, onChange }) => {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commit = () => {
    const parsed = Number(draft);
    if (!Number.isFinite(parsed)) {
      setDraft(String(value));
      return;
    }
    const clamped =
      min !== undefined && parsed < min
        ? min
        : max !== undefined && parsed > max
          ? max
          : parsed;
    if (Math.abs(clamped - value) > 1e-6) {
      onChange(clamped);
    } else {
      setDraft(String(value));
    }
  };

  return (
    <label className="flex items-center gap-1 text-[10px] text-[#94a3b8]">
      <span>{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter') {
            commit();
            e.currentTarget.blur();
          } else if (e.key === 'Escape') {
            setDraft(String(value));
            e.currentTarget.blur();
          }
        }}
        className={`${widthClass} bg-[#0d1118] border border-[#334055] focus:border-[#38bdf8] rounded-xs px-1 py-[1px] font-mono-cad tabular-nums text-[10px] text-white outline-none disabled:opacity-45`}
      />
    </label>
  );
};

const SpotBtn: React.FC<{
  label: string;
  icon?: React.ReactNode;
  accent?: boolean;
  disabled?: boolean;
  onClick: () => void;
}> = ({ label, icon, accent, disabled, onClick }) => (
  <button
    type="button"
    disabled={disabled}
    onMouseDown={(e) => e.preventDefault()}
    onClick={(e) => {
      e.stopPropagation();
      onClick();
    }}
    className={`inline-flex items-center gap-1 px-1.5 py-[2px] rounded-xs border text-[10px] whitespace-nowrap transition-colors disabled:opacity-40 disabled:pointer-events-none ${
      accent
        ? 'bg-[#38bdf8]/20 hover:bg-[#38bdf8] border-[#38bdf8]/70 text-[#7dd3fc] hover:text-[#0f172a] font-medium'
        : 'bg-[#1d2533] hover:bg-[#2a3447] border-[#334055] text-[#dce3ed] hover:text-white'
    }`}
  >
    {icon}
    <span>{label}</span>
  </button>
);

const SpotIconBtn: React.FC<{
  icon: React.ReactNode;
  title: string;
  danger?: boolean;
  disabled?: boolean;
  onClick: () => void;
}> = ({ icon, title, danger, disabled, onClick }) => (
  <button
    type="button"
    disabled={disabled}
    title={title}
    aria-label={title}
    onMouseDown={(e) => e.preventDefault()}
    onClick={(e) => {
      e.stopPropagation();
      onClick();
    }}
    className={`p-1 rounded-xs transition-colors disabled:opacity-35 disabled:pointer-events-none ${
      danger
        ? 'text-[#f87171] hover:bg-[#dc2626]/25 hover:text-white'
        : 'text-[#cbd5e1] hover:bg-[#2a3342] hover:text-white'
    }`}
  >
    {icon}
  </button>
);
