import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { CadToolIcon } from './CadIcons';
import type { CadCommandId } from '../engine/commands';

export interface ToolButtonSpec {
  id: CadCommandId;
  label: string;
  alias: string;
}

export const DRAW_TOOLS: ToolButtonSpec[] = [
  { id: 'LINE', label: 'Line', alias: 'L' },
  { id: 'PLINE', label: 'Polyline', alias: 'PL' },
  { id: 'XLINE', label: 'Construction Line', alias: 'XL' },
  { id: 'RAY', label: 'Ray', alias: 'RAY' },
  { id: 'MLINE', label: 'Multiline', alias: 'ML' },
  { id: 'CIRCLE', label: 'Circle', alias: 'C' },
  { id: 'ARC', label: 'Arc', alias: 'A' },
  { id: 'ELLIPSE', label: 'Ellipse', alias: 'EL' },
  { id: 'RECTANG', label: 'Rectangle', alias: 'REC' },
  { id: 'POLYGON', label: 'Polygon', alias: 'POL' },
  { id: 'SPLINE', label: 'Spline', alias: 'SPL' },
  { id: 'POINT', label: 'Point', alias: 'PO' },
  { id: 'HATCH', label: 'Hatch', alias: 'H' },
  { id: 'BOUNDARY', label: 'Boundary', alias: 'BO' },
  { id: 'TEXT', label: 'Text', alias: 'T' },
  { id: 'MTEXT', label: 'Multiline Text', alias: 'MT' },
  { id: 'BLOCK', label: 'Create Block', alias: 'B' },
  { id: 'INSERT', label: 'Insert Block', alias: 'I' },
];

export const MODIFY_TOOLS: ToolButtonSpec[] = [
  { id: 'MOVE', label: 'Move', alias: 'M' },
  { id: 'COPY', label: 'Copy', alias: 'CO' },
  { id: 'ROTATE', label: 'Rotate', alias: 'RO' },
  { id: 'SCALE', label: 'Scale', alias: 'SC' },
  { id: 'MIRROR', label: 'Mirror', alias: 'MI' },
  { id: 'OFFSET', label: 'Offset', alias: 'O' },
  { id: 'TRIM', label: 'Trim', alias: 'TR' },
  { id: 'EXTEND', label: 'Extend', alias: 'EX' },
  { id: 'FILLET', label: 'Fillet', alias: 'F' },
  { id: 'CHAMFER', label: 'Chamfer', alias: 'CHA' },
  { id: 'STRETCH', label: 'Stretch', alias: 'S' },
  { id: 'BREAK', label: 'Break', alias: 'BR' },
  { id: 'JOIN', label: 'Join', alias: 'J' },
  { id: 'EXPLODE', label: 'Explode', alias: 'X' },
  { id: 'ARRAY', label: 'Array', alias: 'AR' },
  { id: 'ALIGN', label: 'Align', alias: 'AL' },
  { id: 'LENGTHEN', label: 'Lengthen', alias: 'LEN' },
  { id: 'ERASE', label: 'Erase', alias: 'E' },
];

export const DIMENSION_TOOLS: ToolButtonSpec[] = [
  { id: 'DIMLINEAR', label: 'Linear Dimension', alias: 'DLI' },
  { id: 'DIMALIGNED', label: 'Aligned Dimension', alias: 'DAL' },
  { id: 'DIMANGULAR', label: 'Angular Dimension', alias: 'DAN' },
  { id: 'DIMRADIUS', label: 'Radius Dimension', alias: 'DRA' },
  { id: 'DIMDIAMETER', label: 'Diameter Dimension', alias: 'DDI' },
  { id: 'DIMARC', label: 'Arc Length Dimension', alias: 'DAR' },
  { id: 'DIMCONTINUE', label: 'Continue Dimension', alias: 'DCO' },
  { id: 'DIMBASELINE', label: 'Baseline Dimension', alias: 'DBA' },
  { id: 'DIMORDINATE', label: 'Ordinate Dimension', alias: 'DOR' },
  { id: 'LEADER', label: 'Leader', alias: 'LE' },
  { id: 'MLEADER', label: 'Multileader', alias: 'MLE' },
  { id: 'DIMSTYLE', label: 'Dimension Style Manager', alias: 'D' },
];

interface VerticalToolbarProps {
  title: string;
  tools: ToolButtonSpec[];
  activeCommand: CadCommandId | null;
  onSelectCommand: (cmd: CadCommandId) => void;
  side: 'left' | 'right';
  compactTouch?: boolean;
}

export const VerticalToolbarColumn: React.FC<VerticalToolbarProps> = ({
  title,
  tools,
  activeCommand,
  onSelectCommand,
  side,
  compactTouch = false,
}) => {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div
      className={`flex flex-col bg-[#21252e] ${
        side === 'left' ? 'border-r border-[#333a47]' : 'border-l border-[#333a47]'
      } select-none shrink-0`}
    >
      {/* Toolbar Header Grip */}
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => {
          e.currentTarget.blur();
          setCollapsed((c) => !c);
        }}
        title={`${collapsed ? 'Expand' : 'Collapse'} ${title} Toolbar`}
        className="flex items-center justify-center gap-0.5 h-5 px-1 bg-[#191c23] border-b border-[#313845] text-[9px] font-semibold tracking-wider text-[#94a3b8] hover:text-white"
      >
        {!collapsed && <span>{title}</span>}
        {side === 'left' ? (
          collapsed ? <ChevronRight size={10} /> : <ChevronLeft size={10} />
        ) : collapsed ? (
          <ChevronLeft size={10} />
        ) : (
          <ChevronRight size={10} />
        )}
      </button>

      {!collapsed && (
        <div
          className={`flex-1 overflow-y-auto cad-scroll flex flex-col items-center py-1 gap-0.5 ${
            compactTouch ? 'w-10' : 'w-[34px]'
          }`}
        >
          {tools.map((tool) => {
            const isActive = activeCommand === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSelectCommand(tool.id);
                }}
                title={`${tool.label} (${tool.alias})`}
                aria-label={`${tool.label} (${tool.alias})`}
                aria-pressed={isActive}
                className={`flex items-center justify-center rounded-sm border transition-colors shrink-0 ${
                  compactTouch ? 'w-8 h-8' : 'w-[28px] h-[27px]'
                } ${
                  isActive
                    ? 'bg-[#38bdf8]/30 border-[#38bdf8] shadow-[inset_0_0_0_1px_rgba(56,189,248,0.45)]'
                    : 'border-transparent hover:bg-[#2f3644] hover:border-[#434c5e]'
                }`}
              >
                <CadToolIcon command={tool.id} size={compactTouch ? 18 : 16} />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
