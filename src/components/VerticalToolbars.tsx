import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, SlidersHorizontal } from 'lucide-react';
import { CadToolIcon } from './CadIcons';
import { getCommandDefinition, type CadCommandId } from '../engine/commands';
import {
  DIMENSION_TOOLS,
  DRAW_TOOLS,
  MODIFY_TOOLS,
  getDefaultSingleToolbarConfig,
  getVisibleToolsForToolbar,
  type SingleToolbarConfig,
  type ToolButtonSpec,
  type ToolbarId,
} from '../engine/toolbarConfig';

export { DRAW_TOOLS, MODIFY_TOOLS, DIMENSION_TOOLS, type ToolButtonSpec };

interface VerticalToolbarProps {
  title: string;
  toolbarId?: ToolbarId;
  tools: ToolButtonSpec[];
  config?: SingleToolbarConfig;
  activeCommand: CadCommandId | null;
  onSelectCommand: (cmd: CadCommandId) => void;
  side: 'left' | 'right';
  compactTouch?: boolean;
  onOpenCustomize?: (toolbarId: ToolbarId) => void;
  onUpdateConfig?: (next: SingleToolbarConfig) => void;
}

export const VerticalToolbarColumn: React.FC<VerticalToolbarProps> = ({
  title,
  toolbarId,
  tools,
  config,
  activeCommand,
  onSelectCommand,
  side,
  compactTouch = false,
  onOpenCustomize,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [hovered, setHovered] = useState<{
    tool: ToolButtonSpec;
    top: number;
    anchorX: number;
  } | null>(null);

  const effectiveCfg = config || getDefaultSingleToolbarConfig(toolbarId || 'draw');
  const visibleTools = config ? getVisibleToolsForToolbar(config, tools) : tools;
  const hoveredDef = hovered ? getCommandDefinition(hovered.tool.id) : undefined;

  const isTwoCol = !effectiveCfg.showLabels && effectiveCfg.columns === 2;
  const iconSizePx = compactTouch
    ? 18
    : effectiveCfg.iconSize === 'large'
      ? 20
      : effectiveCfg.iconSize === 'compact'
        ? 14
        : 16;

  const btnBoxClass = compactTouch
    ? 'w-8 h-8'
    : effectiveCfg.showLabels
      ? 'w-full px-1.5 h-7 justify-start gap-1.5'
      : effectiveCfg.iconSize === 'large'
        ? 'w-9 h-8'
        : effectiveCfg.iconSize === 'compact'
          ? 'w-6 h-6'
          : 'w-[28px] h-[27px]';

  const containerWidthClass = effectiveCfg.showLabels
    ? 'w-[126px]'
    : isTwoCol
      ? compactTouch
        ? 'w-[74px]'
        : effectiveCfg.iconSize === 'large'
          ? 'w-[80px]'
          : effectiveCfg.iconSize === 'compact'
            ? 'w-[54px]'
            : 'w-[62px]'
      : compactTouch
        ? 'w-[38px]'
        : effectiveCfg.iconSize === 'large'
          ? 'w-[40px]'
          : effectiveCfg.iconSize === 'compact'
            ? 'w-[28px]'
            : 'w-[32px]';

  return (
    <div
      className={`flex flex-col bg-[#21252e] ${
        collapsed ? 'w-[20px]' : containerWidthClass
      } ${
        side === 'left' ? 'border-r border-[#333a47]' : 'border-l border-[#333a47]'
      } select-none shrink-0 relative`}
      onMouseLeave={() => setHovered(null)}
    >
      {/* Slim Vertical Toolbar Header (Click to collapse/expand, Right-click or use Express menu to customize) */}
      <div className="flex items-center justify-center h-5 w-full bg-[#191c23] border-b border-[#313845] overflow-hidden">
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.currentTarget.blur();
            setCollapsed((c) => !c);
            setHovered(null);
          }}
          onContextMenu={(e) => {
            if (toolbarId && onOpenCustomize) {
              e.preventDefault();
              e.stopPropagation();
              setHovered(null);
              onOpenCustomize(toolbarId);
            }
          }}
          title={`${collapsed ? 'Expand' : 'Collapse'} ${title} Toolbar (Right-click or use Express menu to customize)`}
          className="flex items-center justify-center w-full h-full px-0.5 text-[8.5px] font-bold tracking-tight text-[#94a3b8] hover:text-white leading-none"
        >
          {collapsed ? (
            side === 'left' ? (
              <ChevronRight size={10} />
            ) : (
              <ChevronLeft size={10} />
            )
          ) : (
            <span className="truncate">{title}</span>
          )}
        </button>
      </div>

      {!collapsed && (
        <div
          className={`flex-1 overflow-y-auto cad-scroll py-0.5 w-full ${
            isTwoCol
              ? 'grid grid-cols-2 auto-rows-max justify-items-center gap-0.5 px-0.5'
              : effectiveCfg.showLabels
                ? 'flex flex-col gap-0.5 px-1'
                : 'flex flex-col items-center gap-0.5'
          }`}
        >
          {visibleTools.length === 0 ? (
            <button
              type="button"
              onClick={() => toolbarId && onOpenCustomize?.(toolbarId)}
              className="col-span-2 text-[9px] text-[#64748b] hover:text-[#38bdf8] px-1 py-2 text-center"
              title="All tools hidden — click to customize"
            >
              +Add
            </button>
          ) : (
            visibleTools.map((tool) => {
              const isActive = activeCommand === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    const maxTop = typeof window !== 'undefined' ? window.innerHeight - 210 : r.top;
                    setHovered({
                      tool,
                      top: Math.max(58, Math.min(r.top, maxTop)),
                      anchorX: side === 'left' ? r.right + 8 : r.left - 8,
                    });
                  }}
                  onMouseLeave={() => setHovered(null)}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setHovered(null);
                    onSelectCommand(tool.id);
                  }}
                  aria-label={`${tool.label} (${tool.alias})`}
                  aria-pressed={isActive}
                  className={`flex items-center rounded-sm border transition-colors shrink-0 ${
                    effectiveCfg.showLabels ? '' : 'justify-center'
                  } ${btnBoxClass} ${
                    isActive
                      ? 'bg-[#38bdf8]/30 border-[#38bdf8] shadow-[inset_0_0_0_1px_rgba(56,189,248,0.45)] text-white'
                      : 'border-transparent hover:bg-[#2f3644] hover:border-[#434c5e] text-[#cbd5e1]'
                  }`}
                >
                  <CadToolIcon command={tool.id} size={iconSizePx} />
                  {effectiveCfg.showLabels && (
                    <span className="text-[10.5px] truncate leading-tight flex-1 text-left">
                      {tool.label}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      )}

      {/* Rich Floating CAD Tool Usage Card */}
      {hovered && hoveredDef && (
        <div
          style={
            side === 'left'
              ? { left: hovered.anchorX, top: hovered.top }
              : { right: typeof window !== 'undefined' ? window.innerWidth - hovered.anchorX : 42, top: hovered.top }
          }
          className="fixed z-50 w-64 pointer-events-none bg-[#181c24]/95 backdrop-blur-xs border border-[#3d4758] rounded-md shadow-2xl p-2.5 text-[11px] space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#2e3543] pb-1">
            <span className="font-semibold text-white truncate">{hoveredDef.label}</span>
            <span className="font-mono-cad text-[10px] px-1.5 py-0.5 rounded bg-[#38bdf8]/15 text-[#38bdf8] shrink-0">
              {hoveredDef.id} ({hoveredDef.aliases[0]})
            </span>
          </div>
          <div className="text-[#cbd5e1] leading-snug">{hoveredDef.description}</div>
          {hoveredDef.steps.length > 0 && (
            <div className="space-y-0.5 pt-0.5">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-[#94a3b8]">
                How to Use
              </div>
              <ol className="list-decimal pl-4 space-y-0.5 text-[#cbd5e1] leading-snug">
                {hoveredDef.steps.map((st, idx) => (
                  <li key={idx}>{st}</li>
                ))}
              </ol>
            </div>
          )}
          {hoveredDef.tip && (
            <div className="text-[10px] text-[#fde68a] bg-[#f59e0b]/10 border border-[#f59e0b]/25 rounded px-1.5 py-1">
              Tip: {hoveredDef.tip}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const HorizontalToolbarStrip: React.FC<{
  toolbarId: ToolbarId;
  config: SingleToolbarConfig;
  tools: ToolButtonSpec[];
  activeCommand: CadCommandId | null;
  onSelectCommand: (cmd: CadCommandId) => void;
  onOpenCustomize: (toolbarId: ToolbarId) => void;
}> = ({ toolbarId, config, tools, activeCommand, onSelectCommand, onOpenCustomize }) => {
  const visibleTools = getVisibleToolsForToolbar(config, tools);
  const iconSizePx = config.iconSize === 'large' ? 18 : config.iconSize === 'compact' ? 13 : 15;

  return (
    <div className="flex items-center gap-1 px-2 py-0.5 bg-[#1e232c] border-b border-[#313846] overflow-x-auto cad-scroll shrink-0 select-none">
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => onOpenCustomize(toolbarId)}
        title={`Customize ${config.title} Toolbar`}
        className="flex items-center gap-1 px-1.5 py-0.5 rounded-xs bg-[#171a21] border border-[#313846] text-[9px] font-bold tracking-wider text-[#94a3b8] hover:text-[#38bdf8] shrink-0"
      >
        <span>{config.title}</span>
        <SlidersHorizontal size={9} />
      </button>
      {visibleTools.map((tool) => {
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
            className={`flex items-center gap-1 rounded-sm border transition-colors shrink-0 ${
              config.showLabels ? 'px-1.5 py-0.5' : 'w-6 h-6 justify-center'
            } ${
              isActive
                ? 'bg-[#38bdf8]/30 border-[#38bdf8] text-white'
                : 'border-transparent hover:bg-[#2f3644] hover:border-[#434c5e] text-[#cbd5e1]'
            }`}
          >
            <CadToolIcon command={tool.id} size={iconSizePx} />
            {config.showLabels && <span className="text-[10.5px] whitespace-nowrap">{tool.label}</span>}
          </button>
        );
      })}
    </div>
  );
};
