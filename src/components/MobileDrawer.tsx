import React, { useState } from 'react';
import {
  Layers,
  Sliders,
  PenTool,
  Wrench,
  Ruler,
  X,
  Maximize2,
  Crosshair,
  HelpCircle,
  CheckSquare,
  BoxSelect,
  FilePlus,
  Search,
  Edit3,
  Palette,
  LocateFixed,
} from 'lucide-react';
import { CadToolIcon } from './CadIcons';
import { DRAW_TOOLS, MODIFY_TOOLS, DIMENSION_TOOLS, type ToolButtonSpec } from './VerticalToolbars';
import { RightPanels } from './RightPanels';
import { getCommandDefinition } from '../engine/commands';
import type { CadCommandId } from '../engine/commands';
import type { CadEntity, DrawingDocument } from '../engine/types';

const MOBILE_EXTRA_MODIFY_TOOLS: ToolButtonSpec[] = [
  { id: 'TEXTEDIT', label: 'Edit Text', alias: 'ED' },
  { id: 'SELECTSIMILAR', label: 'Sel Similar', alias: 'SS' },
];

const MOBILE_EXTRA_DIM_TOOLS: ToolButtonSpec[] = [
  { id: 'DIST', label: 'Distance', alias: 'DI' },
  { id: 'AREA', label: 'Area', alias: 'AA' },
  { id: 'ID', label: 'ID Point', alias: 'ID' },
  { id: 'ZOOM_WINDOW', label: 'Zoom Box', alias: 'ZW' },
];

export type MobileSheetMode = null | 'draw' | 'modify' | 'dim' | 'layers' | 'properties';

interface MobileBottomDockProps {
  doc: DrawingDocument;
  activeCommand: CadCommandId | null;
  activeSheet: MobileSheetMode;
  onChangeSheet: (sheet: MobileSheetMode) => void;
  onSelectCommand: (cmd: CadCommandId) => void;
  selectedIds: Set<string>;
  onSelectIds: (ids: Set<string>) => void;
  onUpdateDocument: (updater: (prev: DrawingDocument) => DrawingDocument, recordUndo?: boolean) => void;
  onInsertBlock: (blockName: string, scale: number, rotation: number) => void;
  onCreateBlockFromSelection: () => void;
  onZoomToEntity: (entity: CadEntity) => void;
  onZoomExtents: () => void;
  touchCrosshairMode: boolean;
  onToggleTouchCrosshair: () => void;
  touchBoxSelectMode?: boolean;
  onToggleTouchBoxSelect?: () => void;
  multiSelectMode?: boolean;
  onToggleMultiSelect?: () => void;
  onSelectSimilar?: () => void;
  onJoinSelection?: () => void;
  onOpenGuide?: () => void;
  activePrompt?: string;
  canConfirmSelection?: boolean;
  canFinishCommand?: boolean;
  canCloseChain?: boolean;
  canUndoVertex?: boolean;
  onConfirmSelection?: () => void;
  onFinishCommand?: () => void;
  onCloseChain?: () => void;
  onUndoVertex?: () => void;
  onCancelCommand?: () => void;
  workspaceMode?: 'edit' | 'fastview';
  onToggleWorkspaceMode?: () => void;
  onNewDwg?: () => void;
  onOpenFind?: () => void;
  onCycleBgColor?: () => void;
  onRunIdCommand?: () => void;
}

export const MobileBottomDock: React.FC<MobileBottomDockProps> = ({
  doc,
  activeCommand,
  activeSheet,
  onChangeSheet,
  onSelectCommand,
  selectedIds,
  onSelectIds,
  onUpdateDocument,
  onInsertBlock,
  onCreateBlockFromSelection,
  onZoomToEntity,
  onZoomExtents,
  touchCrosshairMode,
  onToggleTouchCrosshair,
  touchBoxSelectMode = false,
  onToggleTouchBoxSelect,
  multiSelectMode = false,
  onToggleMultiSelect,
  onSelectSimilar,
  onJoinSelection,
  onOpenGuide,
  activePrompt,
  canConfirmSelection = false,
  canFinishCommand = false,
  canCloseChain = false,
  canUndoVertex = false,
  onConfirmSelection,
  onFinishCommand,
  onCloseChain,
  onUndoVertex,
  onCancelCommand,
  workspaceMode = 'edit',
  onToggleWorkspaceMode,
  onNewDwg,
  onOpenFind,
  onCycleBgColor,
  onRunIdCommand,
}) => {
  const [panelTab, setPanelTab] = useState<'layers' | 'properties' | 'blocks' | 'design' | 'explorer'>('layers');
  const [showMobileToolGuide, setShowMobileToolGuide] = useState(false);

  const openSheetTab = (mode: MobileSheetMode) => {
    if (mode === 'layers') setPanelTab('layers');
    if (mode === 'properties') setPanelTab('properties');
    onChangeSheet(activeSheet === mode ? null : mode);
  };

  return (
    <>
      {/* Floating Canvas Quick Controls */}
      <div className="fixed right-2.5 top-14 z-20 flex flex-col gap-1.5">
        <button
          type="button"
          onClick={onZoomExtents}
          title="Zoom Extents"
          className="w-10 h-10 rounded-full bg-[#1e232d]/90 border border-[#3a4354] text-[#e2e8f0] flex items-center justify-center shadow-lg active:scale-95"
        >
          <Maximize2 size={17} />
        </button>
        <button
          type="button"
          onClick={onToggleTouchCrosshair}
          title='Touch Crosshair Precision Mode (1" offset above finger)'
          className={`relative w-10 h-10 rounded-full border flex items-center justify-center shadow-lg active:scale-95 ${
            touchCrosshairMode
              ? 'bg-[#38bdf8] border-[#7dd3fc] text-[#0f172a]'
              : 'bg-[#1e232d]/90 border-[#3a4354] text-[#e2e8f0]'
          }`}
        >
          <Crosshair size={17} />
          {touchCrosshairMode && (
            <span className="absolute -bottom-1 -right-1 px-1 rounded bg-[#22c55e] text-[#0f172a] text-[9px] font-bold leading-tight">
              1&quot;
            </span>
          )}
        </button>
        {workspaceMode !== 'fastview' && onToggleTouchBoxSelect && (
          <button
            type="button"
            onClick={onToggleTouchBoxSelect}
            title="Drag Window / Crossing Box Select"
            className={`w-10 h-10 rounded-full border flex items-center justify-center shadow-lg active:scale-95 ${
              touchBoxSelectMode
                ? 'bg-[#facc15] border-[#fef08a] text-[#0f172a]'
                : 'bg-[#1e232d]/90 border-[#3a4354] text-[#e2e8f0]'
            }`}
          >
            <BoxSelect size={17} />
          </button>
        )}
        {onToggleMultiSelect && (
          <button
            type="button"
            onClick={onToggleMultiSelect}
            title="Toggle Multi-Select Mode"
            className={`relative w-10 h-10 rounded-full border flex items-center justify-center shadow-lg active:scale-95 ${
              multiSelectMode
                ? 'bg-[#38bdf8] border-[#7dd3fc] text-[#0f172a]'
                : 'bg-[#1e232d]/90 border-[#3a4354] text-[#e2e8f0]'
            }`}
          >
            <CheckSquare size={16} />
            {selectedIds.size > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#22c55e] text-[#0f172a] text-[10px] font-bold flex items-center justify-center">
                {selectedIds.size}
              </span>
            )}
          </button>
        )}
        {workspaceMode !== 'fastview' && onOpenFind && (
          <button
            type="button"
            onClick={onOpenFind}
            title="Find Text in Drawing"
            className="w-10 h-10 rounded-full bg-[#1e232d]/90 border border-[#3a4354] text-[#e2e8f0] flex items-center justify-center shadow-lg active:scale-95"
          >
            <Search size={16} />
          </button>
        )}
        {onRunIdCommand && (
          <button
            type="button"
            onClick={onRunIdCommand}
            title="Identify Coordinate (ID)"
            className={`w-10 h-10 rounded-full border flex items-center justify-center shadow-lg active:scale-95 ${
              activeCommand === 'ID'
                ? 'bg-[#38bdf8] border-[#7dd3fc] text-[#0f172a]'
                : 'bg-[#1e232d]/90 border-[#3a4354] text-[#e2e8f0]'
            }`}
          >
            <LocateFixed size={16} />
          </button>
        )}
        {onCycleBgColor && (
          <button
            type="button"
            onClick={onCycleBgColor}
            title="Cycle Canvas Background (Black / Slate / White)"
            className="w-10 h-10 rounded-full bg-[#1e232d]/90 border border-[#3a4354] text-[#e2e8f0] flex items-center justify-center shadow-lg active:scale-95"
          >
            <Palette size={16} />
          </button>
        )}
        {workspaceMode !== 'fastview' && onOpenGuide && (
          <button
            type="button"
            onClick={onOpenGuide}
            title="Command & Toolbar Usage Guide"
            className="w-10 h-10 rounded-full bg-[#1e232d]/90 border border-[#3a4354] text-[#e2e8f0] flex items-center justify-center shadow-lg active:scale-95"
          >
            <HelpCircle size={17} />
          </button>
        )}
      </div>

      {/* Stacked Active Command Action Bar (sits cleanly above CommandAndStatus, never overlapping) */}
      {activeCommand && !activeSheet && (
        <div className="bg-[#1a1f28] border-t border-[#3a4354] px-2.5 py-1.5 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-bold text-[#38bdf8] uppercase tracking-wide">
              {activeCommand}
            </div>
            {activePrompt && (
              <div className="text-[11px] text-[#cbd5e1] truncate">{activePrompt}</div>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {canConfirmSelection && onConfirmSelection && (
              <button
                type="button"
                onClick={onConfirmSelection}
                className="min-h-[38px] px-2.5 rounded bg-[#38bdf8] text-[#0f172a] text-[11px] font-semibold active:scale-95"
              >
                Done ({selectedIds.size})
              </button>
            )}
            {canUndoVertex && onUndoVertex && (
              <button
                type="button"
                onClick={onUndoVertex}
                className="min-h-[38px] px-2.5 rounded bg-[#272e3b] border border-[#3e4758] text-[#e2e8f0] text-[11px] font-medium active:scale-95"
              >
                Undo Pt
              </button>
            )}
            {canCloseChain && onCloseChain && (
              <button
                type="button"
                onClick={onCloseChain}
                className="min-h-[38px] px-2.5 rounded bg-[#272e3b] border border-[#3e4758] text-[#fde68a] text-[11px] font-medium active:scale-95"
              >
                Close
              </button>
            )}
            {canFinishCommand && onFinishCommand && (
              <button
                type="button"
                onClick={onFinishCommand}
                className="min-h-[38px] px-2.5 rounded bg-[#38bdf8] text-[#0f172a] text-[11px] font-semibold active:scale-95"
              >
                {activeCommand === 'AREA'
                  ? 'Compute'
                  : activeCommand === 'ALIGN'
                    ? 'Move (2pt)'
                    : 'Finish'}
              </button>
            )}
            {onCancelCommand && (
              <button
                type="button"
                onClick={onCancelCommand}
                className="min-h-[38px] px-2.5 rounded bg-[#3a2126] border border-[#7f1d1d] text-[#fca5a5] text-[11px] font-medium active:scale-95"
              >
                Cancel
              </button>
            )}
          </div>
        </div>
      )}

      {/* Expandable Bottom Sheet */}
      {activeSheet && (
        <div
          className="fixed inset-x-0 bottom-14 z-30 bg-[#1e222b] border-t border-[#3b4454] rounded-t-2xl shadow-2xl max-h-[58vh] flex flex-col overflow-hidden"
        >
          <div className="flex items-center justify-between px-4 py-2 bg-[#171a21] border-b border-[#2e3542]">
            <span className="text-xs font-semibold text-white uppercase tracking-wide">
              {activeSheet === 'draw'
                ? 'Draw Tools'
                : activeSheet === 'modify'
                  ? 'Modify Tools'
                  : activeSheet === 'dim'
                    ? 'Dimension Tools'
                    : activeSheet === 'layers'
                      ? 'Layer Manager'
                      : 'Object Properties'}
            </span>
            <div className="flex items-center gap-1.5">
              {(activeSheet === 'draw' || activeSheet === 'modify' || activeSheet === 'dim') && (
                <button
                  type="button"
                  onClick={() => setShowMobileToolGuide((v) => !v)}
                  className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 border ${
                    showMobileToolGuide
                      ? 'bg-[#38bdf8] text-[#0f172a] border-[#7dd3fc]'
                      : 'bg-[#252a35] text-[#cbd5e1] border-[#3a4354]'
                  }`}
                >
                  <HelpCircle size={12} />
                  {showMobileToolGuide ? 'Grid' : 'How to Use'}
                </button>
              )}
              <button
                onClick={() => onChangeSheet(null)}
                className="w-8 h-8 flex items-center justify-center rounded text-[#94a3b8] hover:text-white"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {(activeSheet === 'draw' || activeSheet === 'modify' || activeSheet === 'dim') &&
            (!showMobileToolGuide ? (
              <div className="p-3 grid grid-cols-4 gap-2 overflow-y-auto cad-scroll">
                {(activeSheet === 'draw'
                  ? DRAW_TOOLS
                  : activeSheet === 'modify'
                    ? [...MODIFY_TOOLS, ...MOBILE_EXTRA_MODIFY_TOOLS]
                    : [...DIMENSION_TOOLS, ...MOBILE_EXTRA_DIM_TOOLS]
                ).map((tool) => {
                  const active = activeCommand === tool.id;
                  return (
                    <button
                      key={tool.id}
                      onClick={() => {
                        onSelectCommand(tool.id);
                        onChangeSheet(null);
                      }}
                      className={`min-h-[56px] flex flex-col items-center justify-center gap-1 p-1.5 rounded-lg border text-[10px] font-medium transition-colors ${
                        active
                          ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8]'
                          : 'bg-[#252a35] border-[#333b4a] text-[#e2e8f0]'
                      }`}
                    >
                      <CadToolIcon command={tool.id} size={20} />
                      <span className="truncate w-full text-center">{tool.label}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="p-3 space-y-2 overflow-y-auto cad-scroll">
                {(activeSheet === 'draw'
                  ? DRAW_TOOLS
                  : activeSheet === 'modify'
                    ? [...MODIFY_TOOLS, ...MOBILE_EXTRA_MODIFY_TOOLS]
                    : [...DIMENSION_TOOLS, ...MOBILE_EXTRA_DIM_TOOLS]
                ).map((tool) => {
                  const def = getCommandDefinition(tool.id);
                  return (
                    <div
                      key={tool.id}
                      className="rounded-lg border border-[#333b4a] bg-[#252a35] p-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <CadToolIcon command={tool.id} size={18} />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate">
                              {tool.label}{' '}
                              <span className="text-[10px] font-mono-cad text-[#38bdf8]">
                                ({tool.id} / {tool.alias})
                              </span>
                            </div>
                            {def && (
                              <div className="text-[10px] text-[#94a3b8] truncate">
                                {def.description}
                              </div>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectCommand(tool.id);
                            onChangeSheet(null);
                          }}
                          className="px-2.5 py-1 rounded bg-[#38bdf8] text-[#0f172a] text-[11px] font-semibold shrink-0"
                        >
                          Use
                        </button>
                      </div>
                      {def && def.steps.length > 0 && (
                        <ol className="space-y-0.5 pl-4 list-decimal text-[11px] text-[#cbd5e1]">
                          {def.steps.map((s, idx) => (
                            <li key={idx}>{s}</li>
                          ))}
                        </ol>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}

          {(activeSheet === 'layers' || activeSheet === 'properties') && (
            <div className="flex-1 overflow-hidden">
              <RightPanels
                doc={doc}
                activeTab={panelTab}
                onChangeTab={setPanelTab}
                selectedIds={selectedIds}
                onSelectIds={onSelectIds}
                onUpdateDocument={onUpdateDocument}
                onInsertBlock={onInsertBlock}
                onCreateBlockFromSelection={onCreateBlockFromSelection}
                multiSelectMode={multiSelectMode}
                onToggleMultiSelect={onToggleMultiSelect}
                onSelectSimilar={onSelectSimilar}
                onJoinSelection={onJoinSelection}
                onZoomToEntity={(ent) => {
                  onZoomToEntity(ent);
                  onChangeSheet(null);
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* Fixed Thumb-Zone Mobile Dock */}
      {workspaceMode === 'fastview' ? (
        <div className="grid grid-cols-5 bg-[#181c23] border-t border-[#343b48] h-14 shrink-0">
          <button
            type="button"
            onClick={() => {
              onChangeSheet(null);
              onNewDwg?.();
            }}
            className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-[#38bdf8] active:bg-[#222834]"
          >
            <FilePlus size={18} />
            <span>New .DWG</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onChangeSheet(null);
              onOpenFind?.();
            }}
            className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-[#e2e8f0] active:bg-[#222834]"
          >
            <Search size={18} />
            <span>Find</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onChangeSheet(null);
              onSelectCommand('DIST');
            }}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
              activeCommand === 'DIST' ? 'text-[#38bdf8] bg-[#222834]' : 'text-[#e2e8f0]'
            }`}
          >
            <Ruler size={18} />
            <span>Measure</span>
          </button>
          <button
            type="button"
            onClick={() => openSheetTab('layers')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
              activeSheet === 'layers' ? 'text-[#38bdf8] bg-[#222834]' : 'text-[#94a3b8]'
            }`}
          >
            <Layers size={18} />
            <span>Layers</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onChangeSheet(null);
              onToggleWorkspaceMode?.();
            }}
            className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-[#4ade80] active:bg-[#222834]"
          >
            <Edit3 size={18} />
            <span>CAD Edit</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-5 bg-[#181c23] border-t border-[#343b48] h-14 shrink-0">
          {(
            [
              { id: 'draw' as const, label: 'Draw', icon: <PenTool size={18} /> },
              { id: 'modify' as const, label: 'Modify', icon: <Wrench size={18} /> },
              { id: 'dim' as const, label: 'Dims', icon: <Ruler size={18} /> },
              { id: 'layers' as const, label: 'Layers', icon: <Layers size={18} /> },
              { id: 'properties' as const, label: 'Props', icon: <Sliders size={18} /> },
            ]
          ).map((tab) => {
            const active = activeSheet === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => openSheetTab(tab.id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                  active ? 'text-[#38bdf8] bg-[#222834]' : 'text-[#94a3b8]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </>
  );
};
