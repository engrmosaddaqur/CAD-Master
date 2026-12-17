import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import {
  buildArrowheadPrimitives,
  getArrowStyleLabel,
  UNIVERSAL_ARROW_STYLES,
  type ArrowCategory,
} from '../engine/arrowheads';
import type { DimensionArrowStyle } from '../engine/types';

export const ArrowSwatchSvg: React.FC<{
  style: DimensionArrowStyle;
  color?: string;
  bg?: string;
  width?: number;
  height?: number;
  className?: string;
}> = ({
  style,
  color = '#38bdf8',
  bg = '#0b0f15',
  width = 34,
  height = 14,
  className = '',
}) => {
  const from = { x: 4, y: 7 };
  const tip = { x: 26, y: 7 };
  const prims = buildArrowheadPrimitives(from, tip, 10, style);

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 34 14"
      className={`shrink-0 block ${className}`}
      aria-hidden="true"
    >
      {/* Vertical witness line stub at tip for clear AutoCAD DIMBLK symbol context */}
      <line x1={26} y1={1.5} x2={26} y2={12.5} stroke="#475569" strokeWidth={0.85} />
      {/* Shaft */}
      <line x1={3} y1={7} x2={26} y2={7} stroke={color} strokeWidth={1.25} />
      {prims.map((p, idx) => {
        if (p.kind === 'polygon') {
          const pts = p.points.map((pt) => `${pt.x.toFixed(2)},${pt.y.toFixed(2)}`).join(' ');
          const fill = p.fill === 'foreground' ? color : p.fill === 'background' ? bg : 'none';
          return (
            <polygon
              key={idx}
              points={pts}
              fill={fill}
              stroke={p.stroke ? color : 'none'}
              strokeWidth={p.stroke ? 1.15 * (p.strokeWidthMul ?? 1) : 0}
              strokeLinejoin="round"
            />
          );
        }
        if (p.kind === 'polyline') {
          const pts = p.points.map((pt) => `${pt.x.toFixed(2)},${pt.y.toFixed(2)}`).join(' ');
          return (
            <polyline
              key={idx}
              points={pts}
              fill="none"
              stroke={color}
              strokeWidth={1.2 * (p.strokeWidthMul ?? 1)}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          );
        }
        if (p.kind === 'circle') {
          const fill = p.fill === 'foreground' ? color : p.fill === 'background' ? bg : 'none';
          return (
            <circle
              key={idx}
              cx={p.center.x}
              cy={p.center.y}
              r={p.radius}
              fill={fill}
              stroke={p.stroke ? color : 'none'}
              strokeWidth={p.stroke ? 1.15 * (p.strokeWidthMul ?? 1) : 0}
            />
          );
        }
        return null;
      })}
    </svg>
  );
};

const ARROW_CATEGORY_ORDER: ArrowCategory[] = [
  'Arrows',
  'Architectural & Ticks',
  'Dots & Origins',
  'Datum & Boxes',
  'Special',
];

export interface ArrowStylePickerProps {
  value: DimensionArrowStyle;
  onChange: (next: DimensionArrowStyle) => void;
  ariaLabel?: string;
  compact?: boolean;
  alignMenuRight?: boolean;
  includeInheritOption?: { label: string; onSelectInherit: () => void; isInherited: boolean };
  className?: string;
}

export const ArrowStylePicker: React.FC<ArrowStylePickerProps> = ({
  value,
  onChange,
  ariaLabel = 'Arrowhead style',
  compact = false,
  alignMenuRight = false,
  includeInheritOption,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (ev: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const activeLabel = includeInheritOption?.isInherited
    ? includeInheritOption.label
    : getArrowStyleLabel(value);

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`w-full flex items-center justify-between gap-1.5 rounded border border-[#333c4d] bg-[#0e1116] hover:border-[#4b5870] text-white transition-colors ${
          compact ? 'px-1.5 py-0.5 text-[10.5px]' : 'px-2 py-1 text-[11px]'
        }`}
      >
        <span className="flex items-center gap-1.5 min-w-0">
          <ArrowSwatchSvg style={value} width={compact ? 28 : 32} height={13} />
          <span className="truncate text-left">{activeLabel}</span>
        </span>
        <ChevronDown size={12} className={`text-[#94a3b8] shrink-0 transition-transform duration-150 ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className={`absolute z-[120] mt-1 w-[310px] max-h-[340px] overflow-y-auto cad-scroll rounded border border-[#364152] bg-[#10141b] shadow-2xl p-2 space-y-2 cad-anim-menu ${
            alignMenuRight ? 'right-0' : 'left-0'
          }`}
        >
          {includeInheritOption && (
            <button
              type="button"
              onClick={() => {
                includeInheritOption.onSelectInherit();
                setOpen(false);
              }}
              className={`w-full flex items-center justify-between px-2 py-1 rounded text-[11px] border ${
                includeInheritOption.isInherited
                  ? 'border-[#38bdf8] bg-[#38bdf8]/15 text-[#7dd3fc]'
                  : 'border-[#262e3b] bg-[#151a23] text-[#cbd5e1] hover:border-[#3d4a5f]'
              }`}
            >
              <span className="truncate">{includeInheritOption.label}</span>
              {includeInheritOption.isInherited && <Check size={12} className="shrink-0" />}
            </button>
          )}

          {ARROW_CATEGORY_ORDER.map((cat) => {
            const items = UNIVERSAL_ARROW_STYLES.filter((a) => a.category === cat);
            if (items.length === 0) return null;
            return (
              <div key={cat} className="space-y-1">
                <div className="text-[9.5px] font-semibold uppercase tracking-wider text-[#64748b] px-0.5">
                  {cat}
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {items.map((item) => {
                    const isActive = !includeInheritOption?.isInherited && value === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        onClick={() => {
                          onChange(item.id);
                          setOpen(false);
                        }}
                        className={`flex items-center gap-1.5 px-1.5 py-1 rounded text-left text-[10.5px] border transition-colors ${
                          isActive
                            ? 'border-[#38bdf8] bg-[#38bdf8]/15 text-white'
                            : 'border-[#232a36] bg-[#151a23] text-[#cbd5e1] hover:border-[#3e4a5e] hover:text-white'
                        }`}
                        title={`${item.label} (${item.dxfName || 'Default'})`}
                      >
                        <ArrowSwatchSvg style={item.id} width={28} height={13} color={isActive ? '#38bdf8' : '#cbd5e1'} />
                        <span className="truncate flex-1">{item.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
