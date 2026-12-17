import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  BookmarkPlus,
  Check,
  GitBranch,
  Indent,
  Italic,
  List,
  ListOrdered,
  Minus,
  Plus,
  RotateCw,
  Sparkles,
  Strikethrough,
  Underline,
  X,
} from 'lucide-react';
import { UniversalWindow } from './UniversalWindow';
import type {
  DimensionArrowStyle,
  DrawingDocument,
  LeaderAttachmentMode,
  LeaderEntity,
  LeaderFrameStyle,
  LeaderLineType,
  LeaderPrefixSuffixMode,
  LeaderTagShape,
  Point2D,
} from '../engine/types';
import {
  applyOptionsToLeaderFields,
  buildTagShapePolygon,
  computeLeaderLayout,
  LEADER_ANGLE_PRESETS,
  LEADER_FIELD_TOKENS,
  LEADER_TEXT_ROTATION_PRESETS,
  leaderOptionsFromStyle,
  type LeaderDraftOptions,
  type LeaderPlacementOrder,
} from '../engine/leaderGeometry';
import { buildArrowheadPrimitives } from '../engine/arrowheads';
import { ArrowStylePicker } from './ArrowStylePicker';

const CAD_SYMBOLS: Array<{ label: string; value: string; title: string }> = [
  { label: '°', value: '°', title: 'Degree' },
  { label: 'Ø', value: 'Ø', title: 'Diameter' },
  { label: '±', value: '±', title: 'Plus / Minus' },
  { label: '×', value: '×', title: 'Multiply / By' },
  { label: '÷', value: '÷', title: 'Divide' },
  { label: '²', value: '²', title: 'Squared' },
  { label: '³', value: '³', title: 'Cubed' },
  { label: '≥', value: '≥', title: 'Greater or Equal' },
  { label: '≤', value: '≤', title: 'Less or Equal' },
  { label: '≠', value: '≠', title: 'Not Equal' },
  { label: '℄', value: '℄', title: 'Centerline' },
  { label: '∠', value: '∠', title: 'Angle' },
  { label: 'Δ', value: 'Δ', title: 'Delta' },
  { label: 'R', value: 'R', title: 'Radius' },
  { label: 'TYP.', value: ' TYP.', title: 'Typical' },
  { label: 'NTS', value: ' NTS', title: 'Not To Scale' },
  { label: 'VIF', value: ' VIF', title: 'Verify In Field' },
  { label: 'EQ.', value: ' EQ.', title: 'Equal' },
];


const ATTACHMENT_OPTIONS: Array<{ value: LeaderAttachmentMode; label: string }> = [
  { value: 'top', label: 'Middle of Top Line' },
  { value: 'middle', label: 'Middle of Text' },
  { value: 'bottom', label: 'Middle of Bottom Line' },
  { value: 'underline_top', label: 'Underline Top Line' },
  { value: 'underline_bottom', label: 'Underline Bottom Line' },
];

const FRAME_OPTIONS: Array<{ value: LeaderFrameStyle; label: string }> = [
  { value: 'none', label: 'None' },
  { value: 'rect', label: 'Rectangle' },
  { value: 'rounded', label: 'Rounded Box' },
  { value: 'capsule', label: 'Capsule / Pill' },
];

const TAG_SHAPE_OPTIONS: Array<{ value: LeaderTagShape; label: string }> = [
  { value: 'circle', label: 'Circle Bubble' },
  { value: 'hexagon', label: 'Hexagon Tag' },
  { value: 'square', label: 'Square Box' },
  { value: 'triangle', label: 'Triangle Callout' },
  { value: 'diamond', label: 'Diamond Mark' },
  { value: 'slot', label: 'Slot / Stadium' },
  { value: 'block', label: 'Drawing Block' },
];

const PREFIX_PRESETS: Array<{ label: string; value: string }> = [
  { label: 'None', value: '' },
  { label: 'NOTE: ', value: 'NOTE: ' },
  { label: 'TYP. ', value: 'TYP. ' },
  { label: 'SEE ', value: 'SEE ' },
  { label: 'REF: ', value: 'REF: ' },
  { label: '(', value: '(' },
  { label: '[', value: '[' },
  { label: 'Ø', value: 'Ø' },
];

const SUFFIX_PRESETS: Array<{ label: string; value: string }> = [
  { label: 'None', value: '' },
  { label: ' TYP.', value: ' TYP.' },
  { label: ' (VIF)', value: ' (VIF)' },
  { label: ' (NTS)', value: ' (NTS)' },
  { label: ' mm', value: ' mm' },
  { label: ')', value: ')' },
  { label: ']', value: ']' },
];

function renderArrowSvg(
  tip: Point2D,
  from: Point2D,
  size: number,
  style: DimensionArrowStyle,
  color: string,
  bgColor: string,
  key: string
): React.ReactNode {
  const prims = buildArrowheadPrimitives(from, tip, size, style);
  if (prims.length === 0) return null;
  return (
    <g key={key}>
      {prims.map((p, idx) => {
        if (p.kind === 'polygon') {
          const pts = p.points.map((pt) => `${pt.x.toFixed(2)},${(-pt.y).toFixed(2)}`).join(' ');
          const fill = p.fill === 'foreground' ? color : p.fill === 'background' ? bgColor : 'none';
          return (
            <polygon
              key={idx}
              points={pts}
              fill={fill}
              stroke={p.stroke ? color : 'none'}
              strokeWidth={p.stroke ? 1.25 * (p.strokeWidthMul ?? 1) : 0}
              strokeLinejoin="round"
            />
          );
        }
        if (p.kind === 'polyline') {
          const pts = p.points.map((pt) => `${pt.x.toFixed(2)},${(-pt.y).toFixed(2)}`).join(' ');
          return (
            <polyline
              key={idx}
              points={pts}
              fill="none"
              stroke={color}
              strokeWidth={1.3 * (p.strokeWidthMul ?? 1)}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          );
        }
        if (p.kind === 'circle') {
          const fill = p.fill === 'foreground' ? color : p.fill === 'background' ? bgColor : 'none';
          return (
            <circle
              key={idx}
              cx={p.center.x}
              cy={-p.center.y}
              r={p.radius}
              fill={fill}
              stroke={p.stroke ? color : 'none'}
              strokeWidth={p.stroke ? 1.25 * (p.strokeWidthMul ?? 1) : 0}
            />
          );
        }
        return null;
      })}
    </g>
  );
}

export interface LeaderPreviewSvgProps {
  text: string;
  options: LeaderDraftOptions;
  isMulti?: boolean;
  side?: 'left' | 'right';
  doc?: Pick<DrawingDocument, 'mleaderStyles' | 'textStyles' | 'blocks' | 'settings'>;
  height?: number;
  className?: string;
}

export const LeaderPreviewSvg: React.FC<LeaderPreviewSvgProps> = ({
  text,
  options,
  isMulti = true,
  side = 'right',
  doc,
  height = 112,
  className = '',
}) => {
  const patternId = useId().replace(/:/g, '_');

  const previewData = useMemo(() => {
    const baseH = 14;
    const scale = baseH / Math.max(0.01, options.textHeight || 180);
    const clampedDogleg = options.hasDogleg
      ? Math.max(0, Math.min(48, options.doglegLength * scale))
      : 0;
    const clampedArrow = Math.max(3, Math.min(24, options.arrowSize * scale));
    const clampedGap = Math.max(0, Math.min(20, options.landingGap * scale));
    const clampedTag = Math.max(8, Math.min(28, options.tagSize * scale));
    const clampedWrap = options.textWidth > 0 ? Math.max(40, Math.min(260, options.textWidth * scale)) : 0;

    const dir = side === 'left' ? -1 : 1;
    const elbow: Point2D = { x: -dir * 10, y: 8 };
    const defaultTip: Point2D = { x: -dir * 54, y: -26 };
    const tip: Point2D =
      options.leaderAnglePreset !== null && options.leaderAnglePreset !== undefined
        ? (() => {
            // Position tip such that tip -> elbow follows the chosen approach angle preset
            const rad = (options.leaderAnglePreset * Math.PI) / 180;
            const armLen = 54;
            const ax =
              Math.abs(options.leaderAnglePreset - 90) < 1e-4
                ? 0
                : options.leaderAnglePreset > 90
                  ? Math.cos(rad)
                  : dir * Math.abs(Math.cos(rad));
            const ay = Math.abs(Math.sin(rad));
            return { x: elbow.x - ax * armLen, y: elbow.y - ay * armLen };
          })()
        : defaultTip;
    const points: Point2D[] =
      clampedDogleg > 0.5
        ? [tip, elbow, { x: elbow.x + dir * clampedDogleg, y: elbow.y }]
        : [tip, elbow];
    const branches: Point2D[][] | undefined = isMulti
      ? [[{ x: -dir * 62, y: 12 }, { x: elbow.x, y: elbow.y }]]
      : undefined;

    const previewOpts: LeaderDraftOptions = {
      ...options,
      textHeight: baseH,
      arrowSize: clampedArrow,
      doglegLength: clampedDogleg,
      landingGap: clampedGap,
      tagSize: clampedTag,
      textWidth: clampedWrap,
      textSide: options.textSide === 'auto' ? side : options.textSide,
      annotative: false,
    };

    const sampleText =
      options.contentType === 'none'
        ? ''
        : text.trim().length > 0
          ? text
          : options.contentType === 'block'
            ? 'A1'
            : options.defaultText || 'DETAIL CALLOUT\nLINE 2';

    const entity: LeaderEntity = {
      id: '__leader_preview__',
      type: 'leader',
      layerId: '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      points,
      branches,
      isMulti,
      text: sampleText,
      textHeight: baseH,
      ...applyOptionsToLeaderFields(previewOpts),
      annotative: false,
    };

    const layout = computeLeaderLayout(entity, doc, 1);
    const padX = 20;
    const padY = 16;
    const minX = layout.bbox.minX - padX;
    const maxX = layout.bbox.maxX + padX;
    const minY = -layout.bbox.maxY - padY;
    const maxY = -layout.bbox.minY + padY;
    const w = Math.max(160, maxX - minX);
    const h = Math.max(76, maxY - minY);
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;

    return {
      layout,
      viewBox: `${(cx - w / 2).toFixed(1)} ${(cy - h / 2).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`,
    };
  }, [text, options, isMulti, side, doc]);

  const { layout, viewBox } = previewData;
  const strokeColor = layout.leaderColor || '#38bdf8';
  const fillTextColor = layout.textColor || '#f8fafc';
  const maskColor = layout.backgroundMaskColor || '#0c1016';

  const frameRx =
    layout.frameBox && layout.frameStyle === 'capsule'
      ? (layout.frameBox.maxY - layout.frameBox.minY) / 2
      : layout.frameStyle === 'rounded'
        ? 4
        : 0;

  const tagPts =
    layout.contentType === 'block' && layout.tagCenter
      ? buildTagShapePolygon(
          layout.tagShape === 'block' ? 'square' : layout.tagShape,
          layout.tagCenter,
          layout.tagRx,
          layout.tagRy
        )
      : null;

  const svgAnchor =
    layout.textAlign === 'center' ? 'middle' : layout.textAlign === 'right' ? 'end' : 'start';

  return (
    <div
      className={`w-full rounded border border-[#2a3240] bg-[#0b0f15] overflow-hidden relative ${className}`}
      style={{ height }}
    >
      <svg viewBox={viewBox} className="w-full h-full block" preserveAspectRatio="xMidYMid meet">
        <defs>
          <pattern id={patternId} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="14" stroke="#1e293b" strokeWidth="0.9" strokeOpacity="0.65" />
          </pattern>
        </defs>
        <rect x="-5000" y="-5000" width="10000" height="10000" fill={`url(#${patternId})`} />

        {layout.arms.map((arm, idx) => (
          <g key={`arm-${idx}`}>
            <polyline
              points={arm.strokePts.map((p) => `${p.x.toFixed(2)},${(-p.y).toFixed(2)}`).join(' ')}
              fill="none"
              stroke={strokeColor}
              strokeWidth={1.35}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {layout.hasArrowhead &&
              renderArrowSvg(
                arm.arrowTip,
                arm.arrowFrom,
                layout.arrowSize,
                layout.arrowStyle,
                strokeColor,
                maskColor,
                `arr-${idx}`
              )}
          </g>
        ))}

        {layout.underlineSeg && (
          <line
            x1={layout.underlineSeg[0].x}
            y1={-layout.underlineSeg[0].y}
            x2={layout.underlineSeg[1].x}
            y2={-layout.underlineSeg[1].y}
            stroke={strokeColor}
            strokeWidth={1.35}
          />
        )}

        {layout.contentType === 'mtext' && (
          <g
            transform={
              Math.abs(layout.textRotation) > 1e-4
                ? `rotate(${(-layout.textRotation).toFixed(2)} ${layout.landingPoint.x.toFixed(2)} ${(-layout.landingPoint.y).toFixed(2)})`
                : undefined
            }
          >
            {layout.frameBox && (layout.backgroundMask || layout.frameStyle !== 'none') && (
              <rect
                x={layout.frameBox.minX}
                y={-layout.frameBox.maxY}
                width={layout.frameBox.maxX - layout.frameBox.minX}
                height={layout.frameBox.maxY - layout.frameBox.minY}
                rx={frameRx}
                ry={frameRx}
                fill={layout.backgroundMask ? maskColor : 'none'}
                stroke={layout.frameStyle !== 'none' ? strokeColor : 'none'}
                strokeWidth={1.2}
              />
            )}

            {layout.lines.map((line, i) => (
              <text
                key={`ln-${i}`}
                x={layout.textAnchorX}
                y={-(layout.lineYs[i] ?? 0)}
                fill={fillTextColor}
                fontSize={layout.effectiveTextHeight}
                fontFamily={layout.fontFamily}
                fontWeight={layout.fontBold ? 700 : 400}
                fontStyle={layout.fontItalic ? 'italic' : 'normal'}
                textDecoration={
                  [
                    layout.fontUnderline ? 'underline' : '',
                    layout.fontStrikethrough ? 'line-through' : '',
                  ]
                    .filter(Boolean)
                    .join(' ') || undefined
                }
                textAnchor={svgAnchor}
                dominantBaseline="central"
              >
                {line}
              </text>
            ))}
          </g>
        )}

        {layout.contentType === 'block' && tagPts && (
          <>
            <polygon
              points={tagPts.map((p) => `${p.x.toFixed(2)},${(-p.y).toFixed(2)}`).join(' ')}
              fill={layout.backgroundMask ? maskColor : '#0b0f15'}
              fillOpacity={layout.backgroundMask ? 1 : 0.72}
              stroke={strokeColor}
              strokeWidth={1.35}
              strokeDasharray={layout.tagShape === 'block' ? '3 2' : undefined}
            />
            {layout.lines.map((line, i) => (
              <text
                key={`bln-${i}`}
                x={layout.textAnchorX}
                y={-(layout.lineYs[i] ?? 0)}
                fill={fillTextColor}
                fontSize={layout.effectiveTextHeight * 0.84}
                fontFamily={layout.fontFamily}
                fontWeight={600}
                fontStyle={layout.fontItalic ? 'italic' : 'normal'}
                textAnchor="middle"
                dominantBaseline="central"
              >
                {line}
              </text>
            ))}
          </>
        )}
      </svg>
      <div className="pointer-events-none absolute top-1.5 right-2 text-[9px] uppercase tracking-wider text-[#64748b] bg-[#0b0f15]/80 px-1.5 py-0.5 rounded border border-[#1f2937]">
        Live Preview
      </div>
    </div>
  );
};

export interface LeaderEditorModalProps {
  mode: 'create' | 'edit';
  isMulti: boolean;
  initialText: string;
  initialOptions: LeaderDraftOptions;
  initialSide?: 'left' | 'right';
  doc: DrawingDocument;
  branchCount?: number;
  onConfirm: (payload: {
    text: string;
    isMulti: boolean;
    options: LeaderDraftOptions;
    applyAngleToArm?: boolean;
  }) => void;
  onCancel: () => void;
  onAddBranch?: () => void;
  onRemoveLastBranch?: () => void;
  onSaveAsStyle?: (name: string, options: LeaderDraftOptions) => void;
}

type EditorTab = 'format' | 'leader' | 'content';

export const LeaderEditorModal: React.FC<LeaderEditorModalProps> = ({
  mode,
  isMulti: initialIsMulti,
  initialText,
  initialOptions,
  initialSide = 'right',
  doc,
  branchCount = 0,
  onConfirm,
  onCancel,
  onAddBranch,
  onRemoveLastBranch,
  onSaveAsStyle,
}) => {
  const [text, setText] = useState(initialText);
  const [isMulti, setIsMulti] = useState(initialIsMulti);
  const [options, setOptions] = useState<LeaderDraftOptions>(initialOptions);
  const [activeTab, setActiveTab] = useState<EditorTab>('format');
  const [savingStyle, setSavingStyle] = useState(false);
  const [newStyleName, setNewStyleName] = useState('');
  const [applyAngleToArm, setApplyAngleToArm] = useState(false);
  const [focusedField, setFocusedField] = useState<'text' | 'prefix' | 'suffix'>('text');
  const [previewSide, setPreviewSide] = useState<'left' | 'right'>(
    initialOptions.textSide === 'auto' ? initialSide : initialOptions.textSide
  );
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const prefixInputRef = useRef<HTMLInputElement | null>(null);
  const suffixInputRef = useRef<HTMLInputElement | null>(null);

  const styles = doc.mleaderStyles || [];
  const textStyles = doc.textStyles || [];
  const blockNames = useMemo(() => Object.keys(doc.blocks || {}).sort(), [doc.blocks]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el || options.contentType === 'none') return;
    el.focus();
    if (mode === 'create') {
      el.select();
    } else {
      const len = el.value.length;
      el.setSelectionRange(len, len);
    }
  }, [mode, options.contentType]);

  const patch = (p: Partial<LeaderDraftOptions>) => {
    setOptions((prev) => {
      const next = { ...prev, ...p };
      if (p.textSide && p.textSide !== 'auto') {
        setPreviewSide(p.textSide);
      }
      return next;
    });
  };

  const applyPresetStyle = (styleId: string) => {
    const found = styles.find((s) => s.id === styleId);
    if (!found) return;
    const derived = leaderOptionsFromStyle(
      found,
      options.textHeight,
      isMulti,
      doc.activeTextStyleId || 'txt_standard'
    );
    setOptions((prev) => ({
      ...derived,
      placementOrder: prev.placementOrder,
      textSide: prev.textSide,
    }));
  };

  const insertTokenOrSymbol = (sym: string) => {
    if (focusedField === 'prefix') {
      patch({ textPrefix: (options.textPrefix || '') + sym });
      prefixInputRef.current?.focus();
      return;
    }
    if (focusedField === 'suffix') {
      patch({ textSuffix: (options.textSuffix || '') + sym });
      suffixInputRef.current?.focus();
      return;
    }
    const el = textareaRef.current;
    if (!el) {
      setText((prev) => prev + sym);
      return;
    }
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    const next = text.slice(0, start) + sym + text.slice(end);
    setText(next);
    requestAnimationFrame(() => {
      el.focus();
      const caret = start + sym.length;
      el.setSelectionRange(caret, caret);
    });
  };

  const transformSelectedLines = (fn: (lines: string[]) => string[]) => {
    const el = textareaRef.current;
    if (!el) {
      setText((prev) => fn(prev.split('\n')).join('\n'));
      return;
    }
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? text.length;
    if (start === end) {
      // Apply to all lines when nothing is highlighted
      const nextAll = fn(text.split('\n')).join('\n');
      setText(nextAll);
      return;
    }
    const lineStart = text.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
    const nextNl = text.indexOf('\n', end);
    const lineEnd = nextNl === -1 ? text.length : nextNl;
    const slice = text.slice(lineStart, lineEnd);
    const transformed = fn(slice.split('\n')).join('\n');
    const next = text.slice(0, lineStart) + transformed + text.slice(lineEnd);
    setText(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(lineStart, lineStart + transformed.length);
    });
  };

  const toggleBulletList = () => {
    transformSelectedLines((lines) => {
      const allBulleted = lines.every((l) => l.trim().length === 0 || l.trimStart().startsWith('• '));
      return lines.map((l) => {
        if (!l.trim()) return l;
        const stripped = l.replace(/^\s*(?:•\s+|\d+\.\s+)/, '');
        return allBulleted ? stripped : `• ${stripped}`;
      });
    });
  };

  const toggleNumberList = () => {
    transformSelectedLines((lines) => {
      const allNumbered = lines.every((l) => l.trim().length === 0 || /^\s*\d+\.\s+/.test(l));
      let n = 1;
      return lines.map((l) => {
        if (!l.trim()) return l;
        const stripped = l.replace(/^\s*(?:•\s+|\d+\.\s+)/, '');
        if (allNumbered) return stripped;
        const out = `${n}. ${stripped}`;
        n += 1;
        return out;
      });
    });
  };

  const indentLines = () => {
    transformSelectedLines((lines) => lines.map((l) => (l.trim() ? `  ${l}` : l)));
  };

  const cleanLines = () => {
    setText((prev) =>
      prev
        .split('\n')
        .map((l) => l.trimEnd())
        .filter((l, i, arr) => l.length > 0 || (i > 0 && arr[i - 1].length > 0))
        .join('\n')
    );
  };

  const cycleTextCase = (targetCase: 'upper' | 'lower' | 'title') => {
    const toTitle = (s: string) =>
      s.toLowerCase().replace(/\b([a-z])/g, (_, ch: string) => ch.toUpperCase());
    transformSelectedLines((lines) =>
      lines.map((l) =>
        targetCase === 'upper' ? l.toUpperCase() : targetCase === 'lower' ? l.toLowerCase() : toTitle(l)
      )
    );
  };

  const handleSaveStyle = () => {
    if (!onSaveAsStyle) return;
    const trimmed = newStyleName.trim() || `Leader_${styles.length + 1}`;
    onSaveAsStyle(trimmed, options);
    setNewStyleName('');
    setSavingStyle(false);
  };

  const handleSubmit = () => {
    onConfirm({
      text: options.contentType === 'none' ? '' : text,
      isMulti,
      options,
      applyAngleToArm: mode === 'edit' && applyAngleToArm && options.leaderAnglePreset !== null,
    });
  };

  const headerModeToggle = (
    <div className="inline-flex rounded border border-[#2d3748] overflow-hidden bg-[#0b0f15] text-[10px]">
      <button
        type="button"
        onClick={() => setIsMulti(false)}
        className={`px-2 py-0.5 ${!isMulti ? 'bg-[#38bdf8] text-[#0f172a] font-semibold' : 'text-[#94a3b8] hover:text-white'}`}
      >
        Single
      </button>
      <button
        type="button"
        onClick={() => setIsMulti(true)}
        className={`px-2 py-0.5 ${isMulti ? 'bg-[#38bdf8] text-[#0f172a] font-semibold' : 'text-[#94a3b8] hover:text-white'}`}
      >
        Multileader
      </button>
    </div>
  );

  const windowTitle =
    mode === 'create'
      ? isMulti
        ? 'New Multileader Callout (MLEADER)'
        : 'New Leader Note (LEADER)'
      : isMulti
        ? 'Edit Multileader (MLEADER)'
        : 'Edit Leader (LEADER)';

  const windowFooter = (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {onSaveAsStyle &&
          (!savingStyle ? (
            <button
              type="button"
              onClick={() => setSavingStyle(true)}
              className="px-2 py-1 rounded bg-[#18202c] hover:bg-[#222d3d] border border-[#2f3b4d] text-[#cbd5e1] text-[11px] flex items-center gap-1"
            >
              <BookmarkPlus size={12} /> Save as Style
            </button>
          ) : (
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={newStyleName}
                onChange={(e) => setNewStyleName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    e.stopPropagation();
                    handleSaveStyle();
                  }
                }}
                placeholder="Style name..."
                className="w-32 bg-[#0a0d12] border border-[#38bdf8] rounded px-2 py-0.5 text-[11px] text-white"
                autoFocus
              />
              <button
                type="button"
                onClick={handleSaveStyle}
                className="p-1 rounded bg-[#38bdf8] text-[#0f172a]"
                title="Save style"
              >
                <Check size={12} />
              </button>
              <button
                type="button"
                onClick={() => setSavingStyle(false)}
                className="p-1 rounded bg-[#1e2633] text-[#94a3b8]"
                title="Cancel"
              >
                <X size={12} />
              </button>
            </div>
          ))}

        {mode === 'edit' && onAddBranch && (
          <button
            type="button"
            onClick={() => {
              handleSubmit();
              onAddBranch();
            }}
            className="px-2 py-1 rounded bg-[#0f2936] hover:bg-[#163a4d] border border-[#0284c7]/60 text-[#7dd3fc] text-[11px] flex items-center gap-1"
          >
            <Plus size={12} /> Add Branch ({branchCount + 1})
          </button>
        )}
        {mode === 'edit' && onRemoveLastBranch && branchCount > 0 && (
          <button
            type="button"
            onClick={onRemoveLastBranch}
            className="px-2 py-1 rounded bg-[#2a1c22] hover:bg-[#3f222b] border border-[#be123c]/50 text-[#fca5a5] text-[11px] flex items-center gap-1"
          >
            <Minus size={12} /> Branch
          </button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <span className="hidden sm:inline text-[10px] text-[#64748b]">Ctrl+Enter to confirm</span>
        <button
          type="button"
          onClick={onCancel}
          className="px-3 py-1 rounded bg-[#1f2633] hover:bg-[#2a3344] text-[#cbd5e1] text-[11px]"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          className="px-3.5 py-1 rounded bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0f172a] font-semibold text-[11px]"
        >
          {mode === 'create' ? 'Place Leader' : 'Apply Changes'}
        </button>
      </div>
    </div>
  );

  return (
    <UniversalWindow
      title={windowTitle}
      subtitle="Compose multiline annotation and customize arrowhead, landing, frame, and style options"
      icon={<GitBranch size={14} className="text-[#38bdf8]" />}
      headerExtra={headerModeToggle}
      footer={windowFooter}
      width="max-w-2xl"
      minWidth={420}
      zIndexClass="z-[140]"
      bodyClassName="p-3.5 text-xs bg-[#141820] space-y-3"
      onClose={onCancel}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          e.stopPropagation();
          handleSubmit();
        }
      }}
    >
      {/* Body */}
      <div className="space-y-3">
          {/* Style bar & preview */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-1.5 text-[11px]">
              <span className="text-[#94a3b8]">Style:</span>
              <select
                value={options.styleId}
                onChange={(e) => applyPresetStyle(e.target.value)}
                className="bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white text-[11px] min-w-[160px]"
              >
                {styles.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-center gap-1.5 text-[10px] text-[#94a3b8]">
              <span>Preview side:</span>
              <button
                type="button"
                onClick={() => setPreviewSide('left')}
                className={`px-1.5 py-0.5 rounded border ${
                  previewSide === 'left'
                    ? 'border-[#38bdf8] bg-[#38bdf8]/15 text-white'
                    : 'border-[#2d3748] bg-[#0e1116] hover:text-white'
                }`}
              >
                Left
              </button>
              <button
                type="button"
                onClick={() => setPreviewSide('right')}
                className={`px-1.5 py-0.5 rounded border ${
                  previewSide === 'right'
                    ? 'border-[#38bdf8] bg-[#38bdf8]/15 text-white'
                    : 'border-[#2d3748] bg-[#0e1116] hover:text-white'
                }`}
              >
                Right
              </button>
            </div>
          </div>

          <LeaderPreviewSvg
            text={text}
            options={options}
            isMulti={isMulti}
            side={previewSide}
            doc={doc}
            height={112}
          />

          {/* Text composer */}
          {options.contentType !== 'none' ? (
            <div className="bg-[#10141b] border border-[#2a3240] rounded p-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-medium text-[#cbd5e1]">
                    {options.contentType === 'block' ? 'Tag / Bubble Label' : 'Callout Text (Multiline)'}
                  </span>
                  {(options.textPrefix || options.textSuffix) && (
                    <span className="text-[10px] font-mono-cad text-[#7dd3fc] border border-[#0284c7]/50 bg-[#0f2936]/70 rounded px-1.5 py-0.5">
                      {options.textPrefix ? `"${options.textPrefix}" + ` : ''}Text{options.textSuffix ? ` + "${options.textSuffix}"` : ''}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {/* Bold / Italic / Underline / Strikethrough */}
                  <button
                    type="button"
                    onClick={() => patch({ fontBold: !options.fontBold })}
                    title="Bold"
                    className={`p-1 rounded border ${
                      options.fontBold
                        ? 'border-[#38bdf8] bg-[#38bdf8]/20 text-white'
                        : 'border-[#2d3748] text-[#94a3b8] hover:text-white'
                    }`}
                  >
                    <Bold size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => patch({ fontItalic: !options.fontItalic })}
                    title="Italic"
                    className={`p-1 rounded border ${
                      options.fontItalic
                        ? 'border-[#38bdf8] bg-[#38bdf8]/20 text-white'
                        : 'border-[#2d3748] text-[#94a3b8] hover:text-white'
                    }`}
                  >
                    <Italic size={12} />
                  </button>
                  {options.contentType === 'mtext' && (
                    <>
                      <button
                        type="button"
                        onClick={() => patch({ fontUnderline: !options.fontUnderline })}
                        title="Underline"
                        className={`p-1 rounded border ${
                          options.fontUnderline
                            ? 'border-[#38bdf8] bg-[#38bdf8]/20 text-white'
                            : 'border-[#2d3748] text-[#94a3b8] hover:text-white'
                        }`}
                      >
                        <Underline size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => patch({ fontStrikethrough: !options.fontStrikethrough })}
                        title="Strikethrough"
                        className={`p-1 rounded border ${
                          options.fontStrikethrough
                            ? 'border-[#38bdf8] bg-[#38bdf8]/20 text-white'
                            : 'border-[#2d3748] text-[#94a3b8] hover:text-white'
                        }`}
                      >
                        <Strikethrough size={12} />
                      </button>

                      <span className="h-4 w-px bg-[#263040] mx-0.5" />

                      <button
                        type="button"
                        onClick={() => patch({ textAlign: 'auto' })}
                        title="Auto align by landing side"
                        className={`px-1.5 py-0.5 rounded text-[10px] border ${
                          options.textAlign === 'auto'
                            ? 'border-[#38bdf8] bg-[#38bdf8]/20 text-white'
                            : 'border-[#2d3748] text-[#94a3b8] hover:text-white'
                        }`}
                      >
                        Auto
                      </button>
                      <button
                        type="button"
                        onClick={() => patch({ textAlign: 'left' })}
                        title="Align Left"
                        className={`p-1 rounded border ${
                          options.textAlign === 'left'
                            ? 'border-[#38bdf8] bg-[#38bdf8]/20 text-white'
                            : 'border-[#2d3748] text-[#94a3b8] hover:text-white'
                        }`}
                      >
                        <AlignLeft size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => patch({ textAlign: 'center' })}
                        title="Align Center"
                        className={`p-1 rounded border ${
                          options.textAlign === 'center'
                            ? 'border-[#38bdf8] bg-[#38bdf8]/20 text-white'
                            : 'border-[#2d3748] text-[#94a3b8] hover:text-white'
                        }`}
                      >
                        <AlignCenter size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => patch({ textAlign: 'right' })}
                        title="Align Right"
                        className={`p-1 rounded border ${
                          options.textAlign === 'right'
                            ? 'border-[#38bdf8] bg-[#38bdf8]/20 text-white'
                            : 'border-[#2d3748] text-[#94a3b8] hover:text-white'
                        }`}
                      >
                        <AlignRight size={12} />
                      </button>

                      <span className="h-4 w-px bg-[#263040] mx-0.5" />

                      <button
                        type="button"
                        onClick={toggleBulletList}
                        title="Toggle Bulleted List (• )"
                        className="p-1 rounded border border-[#2d3748] text-[#94a3b8] hover:text-white"
                      >
                        <List size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={toggleNumberList}
                        title="Toggle Numbered List (1. 2. 3.)"
                        className="p-1 rounded border border-[#2d3748] text-[#94a3b8] hover:text-white"
                      >
                        <ListOrdered size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={indentLines}
                        title="Indent Lines"
                        className="p-1 rounded border border-[#2d3748] text-[#94a3b8] hover:text-white"
                      >
                        <Indent size={12} />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {options.contentType === 'mtext' && (
                <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px]">
                  <div className="flex items-center gap-1">
                    <span className="text-[#64748b]">Vert Align:</span>
                    {(['top', 'middle', 'bottom'] as const).map((va) => (
                      <button
                        key={va}
                        type="button"
                        onClick={() => patch({ textAttachment: va, textVerticalAlign: va })}
                        className={`px-1.5 py-0.5 rounded border capitalize ${
                          options.textAttachment === va ||
                          (va === 'top' && options.textAttachment === 'underline_top') ||
                          (va === 'bottom' && options.textAttachment === 'underline_bottom')
                            ? 'border-[#38bdf8] bg-[#38bdf8]/20 text-white'
                            : 'border-[#2d3748] text-[#94a3b8] hover:text-white'
                        }`}
                      >
                        {va}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-[#64748b]">Case:</span>
                    <button
                      type="button"
                      onClick={() => cycleTextCase('upper')}
                      className="px-1.5 py-0.5 rounded border border-[#2d3748] text-[#cbd5e1] hover:text-white font-mono-cad"
                    >
                      UPPER
                    </button>
                    <button
                      type="button"
                      onClick={() => cycleTextCase('lower')}
                      className="px-1.5 py-0.5 rounded border border-[#2d3748] text-[#cbd5e1] hover:text-white font-mono-cad"
                    >
                      lower
                    </button>
                    <button
                      type="button"
                      onClick={() => cycleTextCase('title')}
                      className="px-1.5 py-0.5 rounded border border-[#2d3748] text-[#cbd5e1] hover:text-white font-mono-cad"
                    >
                      Title
                    </button>
                    <button
                      type="button"
                      onClick={cleanLines}
                      title="Trim trailing whitespace and duplicate blank lines"
                      className="px-1.5 py-0.5 rounded border border-[#2d3748] text-[#94a3b8] hover:text-white flex items-center gap-1"
                    >
                      <Sparkles size={10} /> Clean
                    </button>
                  </div>
                </div>
              )}

              <textarea
                ref={textareaRef}
                rows={options.contentType === 'block' ? 1 : 3}
                value={text}
                onFocus={() => setFocusedField('text')}
                onChange={(e) => setText(e.target.value)}
                placeholder={
                  options.contentType === 'block'
                    ? 'Enter short tag code (e.g. A1, D-04, 12)'
                    : 'Enter leader note text... (Enter for new line, Ctrl+Enter to apply)'
                }
                style={{
                  fontWeight: options.fontBold ? 700 : 400,
                  fontStyle: options.fontItalic ? 'italic' : 'normal',
                  textDecoration:
                    [
                      options.fontUnderline ? 'underline' : '',
                      options.fontStrikethrough ? 'line-through' : '',
                    ]
                      .filter(Boolean)
                      .join(' ') || 'none',
                }}
                className="w-full bg-[#0a0d12] border border-[#334155] focus:border-[#38bdf8] outline-none rounded px-2.5 py-1.5 text-[12px] text-white font-mono-cad resize-y min-h-[38px]"
              />

              <div className="flex flex-wrap items-center gap-1">
                {CAD_SYMBOLS.map((sym) => (
                  <button
                    key={sym.label}
                    type="button"
                    title={`Insert ${sym.title}`}
                    onClick={() => insertTokenOrSymbol(sym.value)}
                    className="px-1.5 py-0.5 rounded bg-[#181f2b] hover:bg-[#243044] border border-[#2a3444] text-[10px] font-mono-cad text-[#cbd5e1] hover:text-white"
                  >
                    {sym.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="bg-[#10141b] border border-dashed border-[#334155] rounded px-3 py-2 text-[11px] text-[#94a3b8]">
              Content type is set to <span className="text-white font-medium">None</span> (arrow line only). Switch to MText or Block under Content &amp; Frame to attach annotation text.
            </div>
          )}

          {/* Option Tabs */}
          <div className="bg-[#10141b] border border-[#2a3240] rounded overflow-hidden">
            <div className="flex border-b border-[#263040] bg-[#0c1017] text-[11px]">
              {(
                [
                  { id: 'format', label: 'Format & Text' },
                  { id: 'leader', label: 'Leader & Angle' },
                  { id: 'content', label: 'Prefix, Suffix & Frame' },
                ] as Array<{ id: EditorTab; label: string }>
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`px-3 py-1.5 font-medium border-b-2 transition-colors ${
                    activeTab === t.id
                      ? 'border-[#38bdf8] text-white bg-[#141b26]'
                      : 'border-transparent text-[#94a3b8] hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="p-3">
              {activeTab === 'format' && (
                <div className="space-y-3 text-[11px]">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <label className="space-y-1">
                      <span className="text-[#94a3b8]">Text Height</span>
                      <input
                        type="number"
                        min="0.1"
                        step="10"
                        value={options.textHeight}
                        onChange={(e) => patch({ textHeight: Math.max(0.01, Number(e.target.value) || 1) })}
                        className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#94a3b8]">Text Style</span>
                      <select
                        value={options.textStyleId}
                        onChange={(e) => patch({ textStyleId: e.target.value })}
                        className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
                      >
                        {textStyles.map((ts) => (
                          <option key={ts.id} value={ts.id}>
                            {ts.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#94a3b8]">Attachment</span>
                      <select
                        value={options.textAttachment}
                        onChange={(e) => {
                          const att = e.target.value as LeaderAttachmentMode;
                          patch({
                            textAttachment: att,
                            textVerticalAlign:
                              att === 'top' || att === 'underline_top'
                                ? 'top'
                                : att === 'bottom' || att === 'underline_bottom'
                                  ? 'bottom'
                                  : 'middle',
                          });
                        }}
                        className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
                      >
                        {ATTACHMENT_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#94a3b8]">Landing Side</span>
                      <select
                        value={options.textSide}
                        onChange={(e) => patch({ textSide: e.target.value as LeaderDraftOptions['textSide'] })}
                        className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
                      >
                        <option value="auto">Auto (Follow Line)</option>
                        <option value="right">Right</option>
                        <option value="left">Left</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#94a3b8]">Wrap Width (0 = off)</span>
                      <input
                        type="number"
                        min="0"
                        step="100"
                        value={options.textWidth}
                        onChange={(e) => patch({ textWidth: Math.max(0, Number(e.target.value) || 0) })}
                        className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad text-white"
                      />
                    </label>
                    <div className="space-y-1">
                      <span className="text-[#94a3b8] block">Line Spacing</span>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min="0.8"
                          max="3"
                          step="0.05"
                          value={options.lineSpacingFactor}
                          onChange={(e) =>
                            patch({ lineSpacingFactor: Math.max(0.8, Math.min(3, Number(e.target.value) || 1.25)) })
                          }
                          className="w-16 bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad text-white"
                        />
                        {[1.0, 1.25, 1.5, 2.0].map((sp) => (
                          <button
                            key={sp}
                            type="button"
                            onClick={() => patch({ lineSpacingFactor: sp })}
                            className={`px-1.5 py-1 rounded text-[10px] border font-mono-cad ${
                              Math.abs(options.lineSpacingFactor - sp) < 0.02
                                ? 'border-[#38bdf8] bg-[#38bdf8]/20 text-white'
                                : 'border-[#2d3748] text-[#94a3b8] hover:text-white'
                            }`}
                          >
                            {sp}x
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[#94a3b8] block">Text Color</span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={options.textColor.startsWith('#') ? options.textColor : '#f8fafc'}
                          onChange={(e) => patch({ textColor: e.target.value })}
                          className="w-7 h-6 bg-[#0e1116] border border-[#333c4d] rounded p-0.5 cursor-pointer"
                        />
                        <button
                          type="button"
                          onClick={() => patch({ textColor: 'BYLAYER' })}
                          className={`px-2 py-1 rounded text-[10px] border ${
                            options.textColor === 'BYLAYER'
                              ? 'border-[#38bdf8] bg-[#38bdf8]/20 text-white'
                              : 'border-[#333c4d] text-[#94a3b8] hover:text-white'
                          }`}
                        >
                          ByLayer
                        </button>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[#94a3b8] flex items-center gap-1">
                        <RotateCw size={11} /> Text Rotation (°)
                      </span>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          step="5"
                          value={options.textRotation}
                          onChange={(e) => patch({ textRotation: Number(e.target.value) || 0 })}
                          className="w-16 bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad text-white"
                        />
                        {LEADER_TEXT_ROTATION_PRESETS.map((deg) => (
                          <button
                            key={deg}
                            type="button"
                            onClick={() => patch({ textRotation: deg })}
                            className={`px-1.5 py-1 rounded text-[10px] border font-mono-cad ${
                              Math.abs((options.textRotation || 0) - deg) < 0.1
                                ? 'border-[#38bdf8] bg-[#38bdf8]/20 text-white'
                                : 'border-[#2d3748] text-[#94a3b8] hover:text-white'
                            }`}
                          >
                            {deg}°
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-end pb-1">
                      <label className="flex items-center gap-1.5 cursor-pointer text-[#cbd5e1]">
                        <input
                          type="checkbox"
                          checked={options.annotative}
                          onChange={(e) => patch({ annotative: e.target.checked })}
                        />
                        <span>Annotative Scaling</span>
                      </label>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'leader' && (
                <div className="space-y-3 text-[11px]">
                  {/* Approach Angle Presets */}
                  <div className="bg-[#0c1017] border border-[#263040] rounded p-2 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[#cbd5e1] font-medium">Leader Arm Angle Preset</span>
                      {mode === 'edit' && options.leaderAnglePreset !== null && (
                        <label className="flex items-center gap-1.5 cursor-pointer text-[10.5px] text-[#7dd3fc]">
                          <input
                            type="checkbox"
                            checked={applyAngleToArm}
                            onChange={(e) => setApplyAngleToArm(e.target.checked)}
                          />
                          <span>Re-angle canvas arm on Apply</span>
                        </label>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      {LEADER_ANGLE_PRESETS.map((ang) => {
                        const active =
                          ang === null
                            ? options.leaderAnglePreset === null || options.leaderAnglePreset === undefined
                            : options.leaderAnglePreset === ang;
                        return (
                          <button
                            key={ang === null ? 'free' : ang}
                            type="button"
                            onClick={() => {
                              patch({ leaderAnglePreset: ang });
                              if (mode === 'edit' && ang !== null) setApplyAngleToArm(true);
                            }}
                            className={`px-2 py-1 rounded border text-[10.5px] font-mono-cad transition-colors ${
                              active
                                ? 'border-[#38bdf8] bg-[#38bdf8]/20 text-white font-semibold'
                                : 'border-[#2d3748] bg-[#0e1116] text-[#94a3b8] hover:text-white'
                            }`}
                          >
                            {ang === null ? 'Free' : `${ang}°`}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <label className="space-y-1">
                      <span className="text-[#94a3b8]">Leader Line Type</span>
                      <select
                        value={options.leaderType}
                        onChange={(e) => patch({ leaderType: e.target.value as LeaderLineType })}
                        className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
                      >
                        <option value="straight">Straight Segments</option>
                        <option value="spline">Smooth Spline</option>
                        <option value="none">None (Text Only)</option>
                      </select>
                    </label>
                    <div className="space-y-1">
                      <span className="text-[#94a3b8] block">Arrowhead Style</span>
                      <ArrowStylePicker
                        ariaLabel="Arrowhead Style"
                        value={options.hasArrowhead ? options.arrowStyle : 'none'}
                        onChange={(v) => patch({ arrowStyle: v, hasArrowhead: v !== 'none' })}
                      />
                    </div>
                    <label className="space-y-1">
                      <span className="text-[#94a3b8]">Arrow Size</span>
                      <input
                        type="number"
                        min="0.1"
                        step="10"
                        value={options.arrowSize}
                        onChange={(e) => patch({ arrowSize: Math.max(0.01, Number(e.target.value) || 1) })}
                        className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#94a3b8]">Overall Scale</span>
                      <input
                        type="number"
                        min="0.05"
                        step="0.25"
                        value={options.overallScale}
                        onChange={(e) => patch({ overallScale: Math.max(0.05, Number(e.target.value) || 1) })}
                        className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#94a3b8]">Dogleg Length</span>
                      <input
                        type="number"
                        min="0"
                        step="25"
                        disabled={!options.hasDogleg}
                        value={options.doglegLength}
                        onChange={(e) => patch({ doglegLength: Math.max(0, Number(e.target.value) || 0) })}
                        className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad text-white disabled:opacity-45"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#94a3b8]">Landing Gap</span>
                      <input
                        type="number"
                        min="0"
                        step="10"
                        value={options.landingGap}
                        onChange={(e) => patch({ landingGap: Math.max(0, Number(e.target.value) || 0) })}
                        className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#94a3b8]">Break Size</span>
                      <input
                        type="number"
                        min="0"
                        step="10"
                        value={options.breakSize}
                        onChange={(e) => patch({ breakSize: Math.max(0, Number(e.target.value) || 0) })}
                        className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad text-white"
                      />
                    </label>
                    <div className="space-y-1">
                      <span className="text-[#94a3b8] block">Leader Color</span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={options.leaderColor.startsWith('#') ? options.leaderColor : '#38bdf8'}
                          onChange={(e) => patch({ leaderColor: e.target.value })}
                          className="w-7 h-6 bg-[#0e1116] border border-[#333c4d] rounded p-0.5 cursor-pointer"
                        />
                        <button
                          type="button"
                          onClick={() => patch({ leaderColor: 'BYLAYER' })}
                          className={`px-2 py-1 rounded text-[10px] border ${
                            options.leaderColor === 'BYLAYER'
                              ? 'border-[#38bdf8] bg-[#38bdf8]/20 text-white'
                              : 'border-[#333c4d] text-[#94a3b8] hover:text-white'
                          }`}
                        >
                          ByLayer
                        </button>
                      </div>
                    </div>
                    <label className="flex items-center gap-1.5 cursor-pointer text-[#cbd5e1] pt-1">
                      <input
                        type="checkbox"
                        checked={options.hasArrowhead}
                        onChange={(e) => patch({ hasArrowhead: e.target.checked })}
                      />
                      <span>Show Arrowhead</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer text-[#cbd5e1] pt-1">
                      <input
                        type="checkbox"
                        checked={options.hasDogleg}
                        onChange={(e) => patch({ hasDogleg: e.target.checked })}
                      />
                      <span>Include Dogleg Landing</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer text-[#cbd5e1] pt-1">
                      <input
                        type="checkbox"
                        checked={options.extendLeaderToText}
                        onChange={(e) => patch({ extendLeaderToText: e.target.checked })}
                      />
                      <span>Extend Leader to Text</span>
                    </label>
                    {mode === 'create' && (
                      <label className="space-y-1">
                        <span className="text-[#94a3b8]">Next Pick Order</span>
                        <select
                          value={options.placementOrder}
                          onChange={(e) => patch({ placementOrder: e.target.value as LeaderPlacementOrder })}
                          className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
                        >
                          <option value="head_first">Arrowhead First</option>
                          <option value="landing_first">Landing First</option>
                          <option value="content_first">Content First</option>
                        </select>
                      </label>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'content' && (
                <div className="space-y-3 text-[11px]">
                  {/* Custom Prefix / Suffix & Dynamic Fields */}
                  {options.contentType !== 'none' && (
                    <div className="bg-[#0c1017] border border-[#263040] rounded p-2.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[#cbd5e1] font-medium">Custom Prefix &amp; Suffix Fields</span>
                        <div className="inline-flex rounded border border-[#2d3748] overflow-hidden bg-[#0e1116] text-[10px]">
                          <button
                            type="button"
                            onClick={() => patch({ prefixSuffixMode: 'callout' })}
                            className={`px-2 py-0.5 ${
                              options.prefixSuffixMode === 'callout'
                                ? 'bg-[#38bdf8] text-[#0f172a] font-semibold'
                                : 'text-[#94a3b8] hover:text-white'
                            }`}
                          >
                            Whole Callout
                          </button>
                          <button
                            type="button"
                            onClick={() => patch({ prefixSuffixMode: 'each_line' })}
                            className={`px-2 py-0.5 ${
                              options.prefixSuffixMode === 'each_line'
                                ? 'bg-[#38bdf8] text-[#0f172a] font-semibold'
                                : 'text-[#94a3b8] hover:text-white'
                            }`}
                          >
                            Every Line
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <span className="text-[#94a3b8] block">Prefix</span>
                          <input
                            ref={prefixInputRef}
                            type="text"
                            value={options.textPrefix}
                            onFocus={() => setFocusedField('prefix')}
                            onChange={(e) => patch({ textPrefix: e.target.value })}
                            placeholder="e.g. NOTE: , TYP. , ("
                            className="w-full bg-[#0e1116] border border-[#333c4d] focus:border-[#38bdf8] outline-none rounded px-2 py-1 font-mono-cad text-white"
                          />
                          <div className="flex flex-wrap gap-1">
                            {PREFIX_PRESETS.map((p) => (
                              <button
                                key={p.label}
                                type="button"
                                onClick={() => patch({ textPrefix: p.value })}
                                className={`px-1.5 py-0.5 rounded border text-[9.5px] font-mono-cad ${
                                  options.textPrefix === p.value
                                    ? 'border-[#38bdf8] bg-[#38bdf8]/20 text-white'
                                    : 'border-[#2a3444] bg-[#141b26] text-[#94a3b8] hover:text-white'
                                }`}
                              >
                                {p.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-1">
                          <span className="text-[#94a3b8] block">Suffix</span>
                          <input
                            ref={suffixInputRef}
                            type="text"
                            value={options.textSuffix}
                            onFocus={() => setFocusedField('suffix')}
                            onChange={(e) => patch({ textSuffix: e.target.value })}
                            placeholder="e.g.  TYP.,  (VIF),  mm"
                            className="w-full bg-[#0e1116] border border-[#333c4d] focus:border-[#38bdf8] outline-none rounded px-2 py-1 font-mono-cad text-white"
                          />
                          <div className="flex flex-wrap gap-1">
                            {SUFFIX_PRESETS.map((s) => (
                              <button
                                key={s.label}
                                type="button"
                                onClick={() => patch({ textSuffix: s.value })}
                                className={`px-1.5 py-0.5 rounded border text-[9.5px] font-mono-cad ${
                                  options.textSuffix === s.value
                                    ? 'border-[#38bdf8] bg-[#38bdf8]/20 text-white'
                                    : 'border-[#2a3444] bg-[#141b26] text-[#94a3b8] hover:text-white'
                                }`}
                              >
                                {s.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="pt-1 border-t border-[#1e2634] flex flex-wrap items-center gap-1">
                        <span className="text-[10px] text-[#64748b] mr-1">
                          Insert Field into {focusedField}:
                        </span>
                        {LEADER_FIELD_TOKENS.map((ft) => (
                          <button
                            key={ft.token}
                            type="button"
                            title={`${ft.desc} (${ft.token})`}
                            onClick={() => insertTokenOrSymbol(ft.token)}
                            className="px-1.5 py-0.5 rounded border border-[#2a3444] bg-[#141b26] hover:bg-[#1e293b] text-[9.5px] font-mono-cad text-[#7dd3fc]"
                          >
                            {ft.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <label className="space-y-1">
                      <span className="text-[#94a3b8]">Content Type</span>
                      <select
                        value={options.contentType}
                        onChange={(e) =>
                          patch({ contentType: e.target.value as LeaderDraftOptions['contentType'] })
                        }
                        className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
                      >
                        <option value="mtext">Multiline Text (MText)</option>
                        <option value="block">Tag Bubble / Block</option>
                        <option value="none">None (Arrow Only)</option>
                      </select>
                    </label>

                    {options.contentType === 'mtext' && (
                      <label className="space-y-1">
                        <span className="text-[#94a3b8]">Text Frame</span>
                        <select
                          value={options.frameStyle}
                          onChange={(e) => patch({ frameStyle: e.target.value as LeaderFrameStyle })}
                          className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
                        >
                          {FRAME_OPTIONS.map((f) => (
                            <option key={f.value} value={f.value}>
                              {f.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}

                    {options.contentType === 'block' && (
                      <>
                        <label className="space-y-1">
                          <span className="text-[#94a3b8]">Tag Shape</span>
                          <select
                            value={options.tagShape}
                            onChange={(e) => patch({ tagShape: e.target.value as LeaderTagShape })}
                            className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
                          >
                            {TAG_SHAPE_OPTIONS.map((s) => (
                              <option key={s.value} value={s.value}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="space-y-1">
                          <span className="text-[#94a3b8]">Tag Radius / Size</span>
                          <input
                            type="number"
                            min="0.1"
                            step="20"
                            value={options.tagSize}
                            onChange={(e) => patch({ tagSize: Math.max(0.01, Number(e.target.value) || 1) })}
                            className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad text-white"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[#94a3b8]">Block / Tag Scale</span>
                          <input
                            type="number"
                            min="0.05"
                            step="0.25"
                            value={options.blockScale}
                            onChange={(e) => patch({ blockScale: Math.max(0.05, Number(e.target.value) || 1) })}
                            className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad text-white"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[#94a3b8]">Block Rotation (°)</span>
                          <input
                            type="number"
                            step="15"
                            value={options.blockRotation}
                            onChange={(e) => patch({ blockRotation: Number(e.target.value) || 0 })}
                            className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad text-white"
                          />
                        </label>
                        {options.tagShape === 'block' && (
                          <label className="space-y-1 sm:col-span-2">
                            <span className="text-[#94a3b8]">Drawing Block Definition</span>
                            <select
                              value={options.blockName}
                              onChange={(e) => patch({ blockName: e.target.value })}
                              className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
                            >
                              <option value="">-- Select block --</option>
                              {blockNames.map((name) => (
                                <option key={name} value={name}>
                                  {name}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                      </>
                    )}

                    {options.contentType !== 'none' && (
                      <div className="space-y-1">
                        <span className="text-[#94a3b8] block">Background Mask</span>
                        <div className="flex items-center gap-2 pt-0.5">
                          <label className="flex items-center gap-1.5 cursor-pointer text-[#cbd5e1]">
                            <input
                              type="checkbox"
                              checked={options.backgroundMask}
                              onChange={(e) => patch({ backgroundMask: e.target.checked })}
                            />
                            <span>Mask</span>
                          </label>
                          {options.backgroundMask && (
                            <>
                              <input
                                type="color"
                                value={
                                  options.backgroundMaskColor.startsWith('#')
                                    ? options.backgroundMaskColor
                                    : '#0e1116'
                                }
                                onChange={(e) => patch({ backgroundMaskColor: e.target.value })}
                                className="w-6 h-5 bg-transparent border border-[#333c4d] rounded cursor-pointer"
                              />
                              {options.backgroundMaskColor && (
                                <button
                                  type="button"
                                  onClick={() => patch({ backgroundMaskColor: '' })}
                                  className="text-[10px] text-[#94a3b8] hover:text-white underline"
                                >
                                  Canvas
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

    </UniversalWindow>
  );
};
