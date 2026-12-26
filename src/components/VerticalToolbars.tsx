import React, { useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Lock,
  RotateCw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { CadToolIcon } from './CadIcons';
import { CmGripLineIcon } from './studio/StudioIcons';
import { getCommandDefinition, type CadCommandId } from '../engine/commands';
import {
  ALL_TOOLBAR_IDS,
  ANNOTATION_TOOLS,
  DIMENSION_TOOLS,
  DRAW_TOOLS,
  INQUIRY_TOOLS,
  LAYERS_TOOLS,
  MODIFY_TOOLS,
  TOOLBAR_DISPLAY_LABELS,
  TOOLBAR_MASTER_TOOLS,
  VIEW_TOOLS,
  getDefaultSingleToolbarConfig,
  getVisibleToolsForToolbar,
  type SingleToolbarConfig,
  type ToolButtonSpec,
  type ToolbarDockSide,
  type ToolbarId,
} from '../engine/toolbarConfig';

export {
  ALL_TOOLBAR_IDS,
  ANNOTATION_TOOLS,
  DIMENSION_TOOLS,
  DRAW_TOOLS,
  INQUIRY_TOOLS,
  LAYERS_TOOLS,
  MODIFY_TOOLS,
  TOOLBAR_MASTER_TOOLS,
  VIEW_TOOLS,
  type ToolButtonSpec,
};

export type StartToolbarDragHandler = (
  toolbarId: ToolbarId,
  clientX: number,
  clientY: number,
  grabOffsetX: number,
  grabOffsetY: number
) => void;

const TOOLBAR_LEAD_ICON: Record<ToolbarId, CadCommandId> = {
  draw: 'LINE',
  modify: 'MOVE',
  dimension: 'DIMLINEAR',
  annotation: 'MTEXT',
  view: 'ZOOM_EXTENTS',
  layers: 'LAYER',
  inquiry: 'DIST',
  solid3d: 'BOX',
};

interface HoveredToolState {
  tool: ToolButtonSpec;
  left: number;
  top: number;
  alignRight?: boolean;
}

const ToolUsageCard: React.FC<{ hovered: HoveredToolState | null }> = ({ hovered }) => {
  if (!hovered) return null;
  const hoveredDef = getCommandDefinition(hovered.tool.id);
  if (!hoveredDef) return null;

  return (
    <div
      style={
        hovered.alignRight
          ? { right: Math.max(8, hovered.left), top: hovered.top }
          : { left: Math.max(8, hovered.left), top: hovered.top }
      }
      className="fixed z-50 w-64 pointer-events-none bg-[#181c24]/95 backdrop-blur-xs border border-[#3d4758] rounded-md shadow-2xl p-2.5 text-[11px] space-y-1.5 cad-anim-toast"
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
  );
};

function attachDragThreshold(
  e: React.PointerEvent<HTMLElement>,
  containerEl: HTMLElement | null,
  onStartDrag: (clientX: number, clientY: number, offsetX: number, offsetY: number) => void,
  onClickFallback?: () => void
) {
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  const startX = e.clientX;
  const startY = e.clientY;
  const rect = containerEl?.getBoundingClientRect();
  const offsetX = rect ? Math.max(8, Math.min(rect.width - 8, startX - rect.left)) : 20;
  const offsetY = rect ? Math.max(6, Math.min(rect.height - 6, startY - rect.top)) : 12;
  let dragged = false;

  const onMove = (ev: PointerEvent) => {
    if (dragged) return;
    const dx = ev.clientX - startX;
    const dy = ev.clientY - startY;
    if (Math.hypot(dx, dy) >= 5) {
      dragged = true;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      onStartDrag(ev.clientX, ev.clientY, offsetX, offsetY);
    }
  };
  const onUp = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    if (!dragged) {
      onClickFallback?.();
    }
  };

  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
}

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
  onStartDragToolbar?: StartToolbarDragHandler;
  locked?: boolean;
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
  onUpdateConfig,
  onStartDragToolbar,
  locked = false,
}) => {
  const [localCollapsed, setLocalCollapsed] = useState(false);
  const [hovered, setHovered] = useState<HoveredToolState | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const resolvedId = toolbarId || 'draw';
  const effectiveCfg = config || getDefaultSingleToolbarConfig(resolvedId);
  const collapsed = config?.collapsed !== undefined ? Boolean(config.collapsed) : localCollapsed;
  const visibleTools = config ? getVisibleToolsForToolbar(config, tools) : tools;
  const displayLabel = TOOLBAR_DISPLAY_LABELS[resolvedId] || title;
  const leadIconCmd = TOOLBAR_LEAD_ICON[resolvedId] || 'LINE';

  const toggleCollapsed = () => {
    setHovered(null);
    if (onUpdateConfig) {
      onUpdateConfig({ ...effectiveCfg, collapsed: !collapsed });
    } else {
      setLocalCollapsed((c) => !c);
    }
  };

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
      ref={rootRef}
      data-toolbar-id={resolvedId}
      data-toolbar-collapsed={collapsed ? 'true' : 'false'}
      className={`flex flex-col bg-[#21252e] ${
        collapsed ? 'w-[24px]' : containerWidthClass
      } ${
        side === 'left' ? 'border-r border-[#333a47]' : 'border-l border-[#333a47]'
      } select-none shrink-0 relative`}
      onMouseLeave={() => setHovered(null)}
    >
      {/* Draggable Vertical Toolbar Grip Handle + Explicit Expand/Collapse Toggle */}
      <div className="flex flex-col bg-[#191c23] border-b border-[#313845] shrink-0">
        <div className="flex items-center justify-center h-5 w-full overflow-hidden">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              if (locked || !toolbarId || !onStartDragToolbar) return;
              setHovered(null);
              attachDragThreshold(
                e,
                rootRef.current,
                (cx, cy, ox, oy) => onStartDragToolbar(toolbarId, cx, cy, ox, oy),
                () => toggleCollapsed()
              );
            }}
            onDoubleClick={() => {
              if (locked || !onUpdateConfig) return;
              setHovered(null);
              onUpdateConfig({ ...effectiveCfg, dock: 'floating' });
            }}
            onClick={(e) => {
              e.currentTarget.blur();
              if (locked || !onStartDragToolbar) {
                toggleCollapsed();
              }
            }}
            onContextMenu={(e) => {
              if (toolbarId && onOpenCustomize) {
                e.preventDefault();
                e.stopPropagation();
                setHovered(null);
                onOpenCustomize(toolbarId);
              }
            }}
            aria-label={`${displayLabel} toolbar grip`}
            title={
              locked
                ? `${displayLabel} toolbar is locked (LOCKUI) · Click to ${collapsed ? 'expand' : 'collapse'}`
                : `Drag ${displayLabel} toolbar to move/dock/reorder · Click to ${collapsed ? 'expand' : 'collapse'} · Double-click to float`
            }
            className={`flex items-center justify-center w-full h-full px-0.5 leading-none ${
              locked
                ? 'text-[#f59e0b]/80 cursor-default'
                : 'text-[#7c8aa0] hover:text-white cursor-grab active:cursor-grabbing'
            }`}
          >
            {locked ? <Lock size={10} className="shrink-0" /> : <CmGripLineIcon size={16} orientation="horizontal" />}
          </button>
        </div>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.currentTarget.blur();
            toggleCollapsed();
          }}
          title={collapsed ? `Expand ${displayLabel} Toolbar` : `Collapse ${displayLabel} Toolbar`}
          aria-label={collapsed ? `Expand ${displayLabel} toolbar` : `Collapse ${displayLabel} toolbar`}
          aria-expanded={!collapsed}
          className="flex items-center justify-center h-3.5 w-full border-t border-[#292f3b] text-[#7c8aa0] hover:text-[#38bdf8] hover:bg-[#252c38] transition-colors"
        >
          {side === 'left' ? (
            collapsed ? <ChevronRight size={9} /> : <ChevronLeft size={9} />
          ) : collapsed ? (
            <ChevronLeft size={9} />
          ) : (
            <ChevronRight size={9} />
          )}
        </button>
      </div>

      {collapsed ? (
        <div className="flex-1 flex flex-col items-center justify-between py-2">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.currentTarget.blur();
              toggleCollapsed();
            }}
            title={`Expand ${displayLabel} Toolbar (${visibleTools.length} tools)`}
            aria-label={`Expand ${displayLabel} tools`}
            className="w-5 h-6 flex items-center justify-center rounded-xs hover:bg-[#2b3240] text-[#cbd5e1]"
          >
            <CadToolIcon command={leadIconCmd} size={13} />
          </button>
          {toolbarId && onOpenCustomize && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onOpenCustomize(toolbarId)}
              title={`Customize ${displayLabel} Toolbar`}
              aria-label={`Customize ${displayLabel} Toolbar`}
              className="w-5 h-5 flex items-center justify-center rounded-xs text-[#64748b] hover:text-[#38bdf8] hover:bg-[#2b3240]"
            >
              <SlidersHorizontal size={10} />
            </button>
          )}
        </div>
      ) : (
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
                    const winH = typeof window !== 'undefined' ? window.innerHeight : 720;
                    const winW = typeof window !== 'undefined' ? window.innerWidth : 1280;
                    const top = Math.max(58, Math.min(r.top, winH - 210));
                    if (side === 'left') {
                      setHovered({ tool, top, left: r.right + 8 });
                    } else {
                      setHovered({ tool, top, left: winW - r.left + 8, alignRight: true });
                    }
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

      <ToolUsageCard hovered={hovered} />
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
  onUpdateConfig?: (next: SingleToolbarConfig) => void;
  dockSide?: 'top' | 'bottom';
  onStartDragToolbar?: StartToolbarDragHandler;
  locked?: boolean;
}> = ({
  toolbarId,
  config,
  tools,
  activeCommand,
  onSelectCommand,
  onOpenCustomize,
  onUpdateConfig,
  dockSide = 'top',
  onStartDragToolbar,
  locked = false,
}) => {
  const [localCollapsed, setLocalCollapsed] = useState(false);
  const [hovered, setHovered] = useState<HoveredToolState | null>(null);
  const stripRef = useRef<HTMLDivElement | null>(null);

  const collapsed = config.collapsed !== undefined ? Boolean(config.collapsed) : localCollapsed;
  const visibleTools = getVisibleToolsForToolbar(config, tools);
  const displayLabel = TOOLBAR_DISPLAY_LABELS[toolbarId] || config.title;
  const leadIconCmd = TOOLBAR_LEAD_ICON[toolbarId] || 'LINE';
  const iconSizePx = config.iconSize === 'large' ? 18 : config.iconSize === 'compact' ? 13 : 15;

  const toggleCollapsed = () => {
    setHovered(null);
    if (onUpdateConfig) {
      onUpdateConfig({ ...config, collapsed: !collapsed });
    } else {
      setLocalCollapsed((c) => !c);
    }
  };

  const CollapseIcon =
    dockSide === 'bottom'
      ? collapsed
        ? ChevronUp
        : ChevronDown
      : collapsed
        ? ChevronDown
        : ChevronUp;

  return (
    <div
      ref={stripRef}
      data-toolbar-id={toolbarId}
      data-toolbar-collapsed={collapsed ? 'true' : 'false'}
      onMouseLeave={() => setHovered(null)}
      className={`flex items-center gap-1 px-1.5 py-0.5 bg-[#1e232c] ${
        dockSide === 'bottom' ? 'border-t border-[#313846]' : 'border-b border-[#313846]'
      } overflow-x-auto cad-scroll shrink-0 select-none`}
    >
      <div
        onPointerDown={(e) => {
          if (locked || !onStartDragToolbar) return;
          setHovered(null);
          attachDragThreshold(e, stripRef.current, (cx, cy, ox, oy) =>
            onStartDragToolbar(toolbarId, cx, cy, ox, oy)
          );
        }}
        onDoubleClick={() => {
          if (locked || !onUpdateConfig) return;
          setHovered(null);
          onUpdateConfig({ ...config, dock: 'floating' });
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          onOpenCustomize(toolbarId);
        }}
        title={
          locked
            ? `${displayLabel} toolbar locked (LOCKUI)`
            : `Drag ${displayLabel} toolbar to move/dock/reorder · Double-click to float · Click chevron to ${collapsed ? 'expand' : 'collapse'}`
        }
        className={`flex items-center gap-0.5 px-1 py-0.5 rounded-xs bg-[#171a21] border border-[#313846] text-[#94a3b8] hover:text-white shrink-0 ${
          locked ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
        }`}
      >
        {locked ? <Lock size={10} className="text-[#f59e0b]/80" /> : <CmGripLineIcon size={14} orientation="vertical" className="text-[#64748b]" />}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={toggleCollapsed}
          title={collapsed ? `Expand ${displayLabel} Toolbar` : `Collapse ${displayLabel} Toolbar`}
          aria-label={collapsed ? `Expand ${displayLabel} toolbar` : `Collapse ${displayLabel} toolbar`}
          aria-expanded={!collapsed}
          className="text-[#94a3b8] hover:text-[#38bdf8] px-0.5"
        >
          <CollapseIcon size={11} />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => onOpenCustomize(toolbarId)}
          title={`Customize ${displayLabel} Toolbar`}
          aria-label={`Customize ${displayLabel} Toolbar`}
          className="text-[#94a3b8] hover:text-[#38bdf8]"
        >
          <SlidersHorizontal size={9} />
        </button>
      </div>

      {collapsed ? (
        <div className="flex items-center gap-1.5 text-[10.5px] text-[#cbd5e1] py-0.5">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={toggleCollapsed}
            className="flex items-center gap-1.5 px-1.5 py-0.5 rounded-xs bg-[#262c38] hover:bg-[#31394a] border border-[#394254] text-[#e2e8f0] whitespace-nowrap"
          >
            <CadToolIcon command={leadIconCmd} size={13} />
            <span className="font-medium">{displayLabel}</span>
            <span className="text-[9.5px] text-[#94a3b8] tabular-nums">({visibleTools.length})</span>
          </button>
          {onUpdateConfig && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onUpdateConfig({ ...config, visible: false })}
              title="Close Toolbar"
              aria-label={`Close ${displayLabel} Toolbar`}
              className="p-0.5 rounded-xs text-[#94a3b8] hover:text-[#fca5a5] hover:bg-[#3e252c]"
            >
              <X size={10} />
            </button>
          )}
        </div>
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
                const winW = typeof window !== 'undefined' ? window.innerWidth : 1280;
                const winH = typeof window !== 'undefined' ? window.innerHeight : 720;
                const top =
                  dockSide === 'bottom' ? Math.max(48, r.top - 175) : Math.min(winH - 210, r.bottom + 8);
                const left = Math.max(8, Math.min(winW - 266, r.left));
                setHovered({ tool, top, left });
              }}
              onMouseLeave={() => setHovered(null)}
              onClick={(e) => {
                e.currentTarget.blur();
                setHovered(null);
                onSelectCommand(tool.id);
              }}
              aria-label={`${tool.label} (${tool.alias})`}
              aria-pressed={isActive}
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
        })
      )}
      <ToolUsageCard hovered={hovered} />
    </div>
  );
};

export const FloatingToolbarWindow: React.FC<{
  toolbarId: ToolbarId;
  config: SingleToolbarConfig;
  tools: ToolButtonSpec[];
  activeCommand: CadCommandId | null;
  onSelectCommand: (cmd: CadCommandId) => void;
  onOpenCustomize: (toolbarId: ToolbarId) => void;
  onUpdateConfig: (next: SingleToolbarConfig) => void;
  onStartDragToolbar: StartToolbarDragHandler;
  locked?: boolean;
}> = ({
  toolbarId,
  config,
  tools,
  activeCommand,
  onSelectCommand,
  onOpenCustomize,
  onUpdateConfig,
  onStartDragToolbar,
  locked = false,
}) => {
  const [hovered, setHovered] = useState<HoveredToolState | null>(null);
  const floatRef = useRef<HTMLDivElement | null>(null);
  const visibleTools = getVisibleToolsForToolbar(config, tools);
  const isHorizontal = config.floatOrientation !== 'vertical';
  const collapsed = Boolean(config.collapsed);
  const displayLabel = TOOLBAR_DISPLAY_LABELS[toolbarId] || config.title;
  const leadIconCmd = TOOLBAR_LEAD_ICON[toolbarId] || 'LINE';

  const iconSizePx = config.iconSize === 'large' ? 18 : config.iconSize === 'compact' ? 13 : 15;
  const btnSizeClass = config.showLabels
    ? 'px-1.5 h-6 gap-1.5 justify-start'
    : config.iconSize === 'large'
      ? 'w-7 h-7 justify-center'
      : config.iconSize === 'compact'
        ? 'w-[22px] h-[22px] justify-center'
        : 'w-[25px] h-[25px] justify-center';
  const left = config.floatX ?? 16;
  const top = config.floatY ?? 14;

  const toggleOrientation = () =>
    onUpdateConfig({
      ...config,
      floatOrientation: isHorizontal ? 'vertical' : 'horizontal',
    });

  const toggleCollapsed = () => {
    setHovered(null);
    onUpdateConfig({
      ...config,
      collapsed: !collapsed,
    });
  };

  const cycleDock = (dock: ToolbarDockSide) => {
    setHovered(null);
    onUpdateConfig({ ...config, dock });
  };

  if (isHorizontal) {
    return (
      <div
        ref={floatRef}
        data-toolbar-id={toolbarId}
        data-toolbar-collapsed={collapsed ? 'true' : 'false'}
        style={{ left, top }}
        onMouseDown={(e) => e.stopPropagation()}
        onMouseLeave={() => setHovered(null)}
        onContextMenu={(e) => {
          e.preventDefault();
          onOpenCustomize(toolbarId);
        }}
        className="absolute z-30 flex items-center gap-0.5 px-1 py-0.5 bg-[#262b35]/95 backdrop-blur-xs border border-[#4a5468] rounded-xs shadow-2xl select-none max-w-[92vw]"
      >
        {/* Classic AutoCAD Horizontal Dotted Grab Handle */}
        <div
          onPointerDown={(e) => {
            if (locked) return;
            setHovered(null);
            attachDragThreshold(e, floatRef.current, (cx, cy, ox, oy) =>
              onStartDragToolbar(toolbarId, cx, cy, ox, oy)
            );
          }}
          onDoubleClick={toggleOrientation}
          title={
            locked
              ? `${displayLabel} toolbar locked (LOCKUI) · Double-click to rotate`
              : `Drag ${displayLabel} toolbar to move or dock · Double-click to rotate · Right-click to customize`
          }
          aria-label={`Move floating ${displayLabel} toolbar`}
          className={`flex items-center justify-center w-3 h-6 rounded-xs hover:bg-[#323947] shrink-0 ${
            locked ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
          }`}
        >
          {locked ? <Lock size={10} className="text-[#f59e0b]/80" /> : <CmGripLineIcon size={16} orientation="vertical" className="text-[#8a97ad]" />}
        </div>

        {/* Expand / Collapse Button for Floating Horizontal Strip */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={toggleCollapsed}
          title={collapsed ? `Expand ${displayLabel} Toolbar` : `Collapse ${displayLabel} Toolbar`}
          aria-label={collapsed ? `Expand ${displayLabel} toolbar` : `Collapse ${displayLabel} toolbar`}
          aria-expanded={!collapsed}
          className="w-4 h-5 flex items-center justify-center rounded-xs text-[#94a3b8] hover:text-[#38bdf8] hover:bg-[#343c4c] shrink-0"
        >
          {collapsed ? <ChevronRight size={11} /> : <ChevronLeft size={11} />}
        </button>

        {collapsed ? (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={toggleCollapsed}
            title={`Click to expand ${displayLabel} Toolbar (${visibleTools.length} tools)`}
            className="flex items-center gap-1.5 px-1.5 h-6 text-[10.5px] font-medium text-[#e2e8f0] hover:text-[#38bdf8] whitespace-nowrap"
          >
            <CadToolIcon command={leadIconCmd} size={13} />
            <span>{displayLabel}</span>
            <span className="text-[9.5px] text-[#94a3b8] tabular-nums">({visibleTools.length})</span>
          </button>
        ) : (
          <div
            className={`flex items-center flex-wrap gap-0.5 ${
              config.showLabels ? 'max-w-[78vw]' : ''
            }`}
          >
            {visibleTools.length === 0 ? (
              <button
                type="button"
                onClick={() => onOpenCustomize(toolbarId)}
                className="text-[10px] text-[#94a3b8] hover:text-[#38bdf8] px-1.5 py-0.5"
              >
                +Tools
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
                      const winW = typeof window !== 'undefined' ? window.innerWidth : 1280;
                      const winH = typeof window !== 'undefined' ? window.innerHeight : 720;
                      const cardTop = r.bottom + 8 + 180 < winH ? r.bottom + 8 : Math.max(48, r.top - 185);
                      setHovered({
                        tool,
                        top: cardTop,
                        left: Math.max(8, Math.min(winW - 266, r.left)),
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
                    className={`flex items-center rounded-xs border transition-colors shrink-0 ${btnSizeClass} ${
                      isActive
                        ? 'bg-[#38bdf8]/30 border-[#38bdf8] text-white'
                        : 'border-transparent hover:bg-[#384050] hover:border-[#535e74] text-[#dbe2ee]'
                    }`}
                  >
                    <CadToolIcon command={tool.id} size={iconSizePx} />
                    {config.showLabels && (
                      <span className="text-[10px] whitespace-nowrap">{tool.label}</span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        )}

        {/* Classic Compact Right End-Cap Controls */}
        <div
          className="flex items-center gap-0.5 pl-1 ml-0.5 border-l border-[#394152] shrink-0"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {!collapsed && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={toggleOrientation}
              title="Switch to Vertical Strip"
              aria-label="Rotate toolbar vertical"
              className="w-4 h-5 flex items-center justify-center rounded-xs text-[#94a3b8] hover:text-white hover:bg-[#343c4c]"
            >
              <RotateCw size={9} />
            </button>
          )}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => cycleDock('top')}
            title="Dock to Top Edge"
            aria-label={`Dock ${displayLabel} top`}
            className="w-4 h-5 flex items-center justify-center rounded-xs text-[#94a3b8] hover:text-[#38bdf8] hover:bg-[#343c4c]"
          >
            <ChevronUp size={10} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onOpenCustomize(toolbarId)}
            title="Customize Toolbar"
            aria-label="Customize Toolbar"
            className="w-4 h-5 flex items-center justify-center rounded-xs text-[#94a3b8] hover:text-[#38bdf8] hover:bg-[#343c4c]"
          >
            <SlidersHorizontal size={9} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onUpdateConfig({ ...config, visible: false })}
            title="Close Toolbar"
            aria-label="Close Toolbar"
            className="w-4 h-5 flex items-center justify-center rounded-xs text-[#94a3b8] hover:text-[#fca5a5] hover:bg-[#3e252c]"
          >
            <X size={10} />
          </button>
        </div>

        <ToolUsageCard hovered={hovered} />
      </div>
    );
  }

  return (
    <div
      ref={floatRef}
      data-toolbar-id={toolbarId}
      data-toolbar-collapsed={collapsed ? 'true' : 'false'}
      style={{ left, top }}
      onMouseDown={(e) => e.stopPropagation()}
      onMouseLeave={() => setHovered(null)}
      onContextMenu={(e) => {
        e.preventDefault();
        onOpenCustomize(toolbarId);
      }}
      className="absolute z-30 flex flex-col bg-[#262b35]/95 backdrop-blur-xs border border-[#4a5468] rounded-xs shadow-2xl select-none max-w-[92vw] max-h-[75vh]"
    >
      {/* Compact Vertical Floating Grip Strip with Expand/Collapse */}
      <div
        onPointerDown={(e) => {
          if (locked) return;
          setHovered(null);
          attachDragThreshold(e, floatRef.current, (cx, cy, ox, oy) =>
            onStartDragToolbar(toolbarId, cx, cy, ox, oy)
          );
        }}
        onDoubleClick={toggleOrientation}
        title={
          locked
            ? `${displayLabel} toolbar locked (LOCKUI) · Double-click for Horizontal strip`
            : `Drag ${displayLabel} toolbar to move or dock · Double-click for Horizontal strip · Right-click to customize`
        }
        className={`flex items-center justify-between gap-1 px-1 py-0.5 bg-[#1b1f27] border-b border-[#343c4b] ${
          locked ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
        }`}
      >
        <div className="flex items-center gap-0.5">
          {locked ? (
            <Lock size={10} className="text-[#f59e0b]/80 shrink-0" />
          ) : (
            <CmGripLineIcon size={16} orientation="horizontal" className="text-[#8a97ad]" />
          )}
          {collapsed && <CadToolIcon command={leadIconCmd} size={12} />}
        </div>
        <div className="flex items-center gap-0.5" onPointerDown={(e) => e.stopPropagation()}>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={toggleCollapsed}
            title={collapsed ? `Expand ${displayLabel} Toolbar` : `Collapse ${displayLabel} Toolbar`}
            aria-label={collapsed ? `Expand ${displayLabel} toolbar` : `Collapse ${displayLabel} toolbar`}
            aria-expanded={!collapsed}
            className="p-0.5 rounded-xs text-[#94a3b8] hover:text-[#38bdf8] hover:bg-[#343c4c]"
          >
            {collapsed ? <ChevronDown size={10} /> : <ChevronUp size={10} />}
          </button>
          {!collapsed && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={toggleOrientation}
              title="Switch to Horizontal Strip"
              aria-label="Rotate toolbar horizontal"
              className="p-0.5 rounded-xs text-[#94a3b8] hover:text-white hover:bg-[#343c4c]"
            >
              <RotateCw size={9} />
            </button>
          )}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onOpenCustomize(toolbarId)}
            title="Customize Toolbar"
            aria-label="Customize Toolbar"
            className="p-0.5 rounded-xs text-[#94a3b8] hover:text-[#38bdf8] hover:bg-[#343c4c]"
          >
            <SlidersHorizontal size={9} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onUpdateConfig({ ...config, visible: false })}
            title="Close Toolbar"
            aria-label="Close Toolbar"
            className="p-0.5 rounded-xs text-[#94a3b8] hover:text-[#fca5a5] hover:bg-[#3e252c]"
          >
            <X size={9} />
          </button>
        </div>
      </div>

      {/* Vertical Floating Tool Grid */}
      {!collapsed && (
        <div
          className={`p-1 overflow-auto cad-scroll ${
            config.showLabels
              ? 'flex flex-col gap-0.5 min-w-[132px]'
              : config.columns === 2
                ? 'grid grid-cols-2 gap-0.5'
                : 'flex flex-col items-center gap-0.5'
          }`}
        >
          {visibleTools.map((tool) => {
            const isActive = activeCommand === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  const winW = typeof window !== 'undefined' ? window.innerWidth : 1280;
                  const winH = typeof window !== 'undefined' ? window.innerHeight : 720;
                  const preferRight = r.right + 272 < winW;
                  setHovered({
                    tool,
                    top: Math.max(48, Math.min(winH - 210, r.top)),
                    left: preferRight ? r.right + 8 : Math.max(8, r.left - 264),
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
                className={`flex items-center rounded-xs border transition-colors shrink-0 ${btnSizeClass} ${
                  isActive
                    ? 'bg-[#38bdf8]/30 border-[#38bdf8] text-white'
                    : 'border-transparent hover:bg-[#384050] hover:border-[#535e74] text-[#dbe2ee]'
                }`}
              >
                <CadToolIcon command={tool.id} size={iconSizePx} />
                {config.showLabels && (
                  <span className="text-[10.5px] whitespace-nowrap truncate">{tool.label}</span>
                )}
              </button>
            );
          })}
        </div>
      )}

      <ToolUsageCard hovered={hovered} />
    </div>
  );
};
