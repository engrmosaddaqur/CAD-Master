import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  GripVertical,
  LayoutGrid,
  Lock,
  Maximize2,
  Minimize2,
  PanelBottom,
  PanelLeft,
  PanelRight,
  PanelTop,
  RotateCcw,
  SlidersHorizontal,
  Unlock,
} from 'lucide-react';
import { UniversalWindow } from './UniversalWindow';
import {
  ALL_TOOLBAR_IDS,
  TOOLBAR_DISPLAY_LABELS,
  type DockingPanelTab,
  type PanelDockSide,
  type ToolbarDockSide,
  type ToolbarId,
  type WorkspacePanelDockConfig,
  type WorkspaceToolbarConfig,
} from '../engine/toolbarConfig';
import {
  ALL_PANEL_TABS,
  DEFAULT_UI_ARCHITECTURE,
  PANEL_TAB_LABELS,
  type CommandLineDockSide,
  type UiArchitectureState,
  reorderById,
  setToolbarOrderList,
  toggleHiddenPanelTab,
} from '../engine/uiLayoutSystem';
import type { DraftingSettings } from '../engine/types';

export interface UiLayoutManagerPanelProps {
  uiArch: UiArchitectureState;
  onChangeUiArch: (next: UiArchitectureState | ((prev: UiArchitectureState) => UiArchitectureState)) => void;
  toolbarConfig: WorkspaceToolbarConfig;
  onChangeToolbarConfig: (next: WorkspaceToolbarConfig | ((prev: WorkspaceToolbarConfig) => WorkspaceToolbarConfig)) => void;
  panelDockConfig: WorkspacePanelDockConfig;
  onChangePanelDockConfig: (next: WorkspacePanelDockConfig | ((prev: WorkspacePanelDockConfig) => WorkspacePanelDockConfig)) => void;
  showFileTabs: boolean;
  onToggleFileTabs: (next: boolean) => void;
  showLayoutTabs: boolean;
  onToggleLayoutTabs: (next: boolean) => void;
  showCommandLine: boolean;
  onToggleCommandLine: (next: boolean) => void;
  ribbonCollapsed: boolean;
  onToggleRibbonCollapsed: (next: boolean) => void;
  cleanScreen: boolean;
  onToggleCleanScreen: (next: boolean) => void;
  quickPropsEnabled: boolean;
  onToggleQuickProps: (next: boolean) => void;
  settings: DraftingSettings;
  onUpdateSettings: (patch: Partial<DraftingSettings>) => void;
  onResetLayout: () => void;
  onClose: () => void;
}

type ManagerTabId = 'elements' | 'toolbars' | 'palette' | 'live';

const ToggleSwitch: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  hint?: string;
}> = ({ checked, onChange, label, hint }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-[#181c24] hover:bg-[#202631] border border-[#2c3442] text-left transition-colors"
  >
    <div className="min-w-0">
      <div className="text-[11px] font-medium text-[#e2e8f0] truncate">{label}</div>
      {hint && <div className="text-[10px] text-[#7e8ba3] truncate">{hint}</div>}
    </div>
    <span
      className={`w-8 h-4 rounded-full p-0.5 flex items-center shrink-0 transition-colors ${
        checked ? 'bg-[#38bdf8] justify-end' : 'bg-[#333c4d] justify-start'
      }`}
    >
      <span className="w-3 h-3 rounded-full bg-white shadow-xs" />
    </span>
  </button>
);

export const UiLayoutManagerPanel: React.FC<UiLayoutManagerPanelProps> = ({
  uiArch,
  onChangeUiArch,
  toolbarConfig,
  onChangeToolbarConfig,
  panelDockConfig,
  onChangePanelDockConfig,
  showFileTabs,
  onToggleFileTabs,
  showLayoutTabs,
  onToggleLayoutTabs,
  showCommandLine,
  onToggleCommandLine,
  ribbonCollapsed,
  onToggleRibbonCollapsed,
  cleanScreen,
  onToggleCleanScreen,
  quickPropsEnabled,
  onToggleQuickProps,
  settings,
  onUpdateSettings,
  onResetLayout,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<ManagerTabId>('elements');
  const [dragTbId, setDragTbId] = useState<ToolbarId | null>(null);
  const [dragPanelTab, setDragPanelTab] = useState<DockingPanelTab | null>(null);

  const orderedToolbarIds = [...ALL_TOOLBAR_IDS].sort((a, b) => {
    const oa = typeof toolbarConfig[a]?.order === 'number' ? (toolbarConfig[a].order as number) : ALL_TOOLBAR_IDS.indexOf(a);
    const ob = typeof toolbarConfig[b]?.order === 'number' ? (toolbarConfig[b].order as number) : ALL_TOOLBAR_IDS.indexOf(b);
    return oa !== ob ? oa - ob : ALL_TOOLBAR_IDS.indexOf(a) - ALL_TOOLBAR_IDS.indexOf(b);
  });

  const showAllUi = () => {
    onChangeUiArch((prev) => ({
      ...prev,
      showRibbon: true,
      showStatusBar: true,
      showQuickAccessBar: true,
      commandLineExpanded: false,
      hiddenPanelTabs: [],
    }));
    onToggleFileTabs(true);
    onToggleLayoutTabs(true);
    onToggleCommandLine(true);
    onToggleRibbonCollapsed(false);
    onToggleCleanScreen(false);
    onChangePanelDockConfig((prev) => ({ ...prev, visible: true, collapsed: false }));
    onChangeToolbarConfig((prev) => {
      const next = { ...prev };
      for (const id of ALL_TOOLBAR_IDS) {
        next[id] = { ...next[id], visible: true, collapsed: false };
      }
      return next;
    });
  };

  const applyMinimalFocus = () => {
    onChangeUiArch((prev) => ({
      ...prev,
      showRibbon: false,
      showQuickAccessBar: false,
      commandLineExpanded: false,
      showStatusBar: true,
    }));
    onToggleFileTabs(true);
    onToggleLayoutTabs(true);
    onToggleCommandLine(true);
    onChangePanelDockConfig((prev) => ({ ...prev, collapsed: true }));
    onChangeToolbarConfig((prev) => {
      const next = { ...prev };
      for (const id of ALL_TOOLBAR_IDS) {
        next[id] = { ...next[id], collapsed: true };
      }
      return next;
    });
  };

  const setAllToolbars = (patch: { visible?: boolean; collapsed?: boolean }) => {
    onChangeToolbarConfig((prev) => {
      const next = { ...prev };
      for (const id of ALL_TOOLBAR_IDS) {
        next[id] = { ...next[id], ...patch };
      }
      return next;
    });
  };

  const moveToolbarOrderByStep = (id: ToolbarId, dir: -1 | 1) => {
    const idx = orderedToolbarIds.indexOf(id);
    const targetIdx = idx + dir;
    if (idx < 0 || targetIdx < 0 || targetIdx >= orderedToolbarIds.length) return;
    const nextOrder = reorderById(orderedToolbarIds, id, orderedToolbarIds[targetIdx]);
    onChangeToolbarConfig((prev) => setToolbarOrderList(prev, nextOrder));
  };

  const movePanelTabByStep = (tab: DockingPanelTab, dir: -1 | 1) => {
    const idx = uiArch.panelTabOrder.indexOf(tab);
    const targetIdx = idx + dir;
    if (idx < 0 || targetIdx < 0 || targetIdx >= uiArch.panelTabOrder.length) return;
    const nextOrder = reorderById(uiArch.panelTabOrder, tab, uiArch.panelTabOrder[targetIdx]);
    onChangeUiArch((prev) => ({ ...prev, panelTabOrder: nextOrder }));
  };

  return (
    <UniversalWindow
      title="UI Architecture, Docking & Real-Time Controls"
      subtitle="Show/hide, expand/collapse, dock, drag-reorder, and live-tune workspace chrome"
      icon={<SlidersHorizontal size={15} className="text-[#38bdf8]" />}
      width="max-w-3xl"
      initialHeight={580}
      minWidth={460}
      minHeight={360}
      resizable
      maximizable
      collapsible
      pinnable
      onClose={onClose}
      headerExtra={
        <button
          type="button"
          onClick={() => onChangeUiArch((prev) => ({ ...prev, lockUi: !prev.lockUi }))}
          title="Lock or unlock drag-and-drop docking (LOCKUI)"
          className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold border transition-colors ${
            uiArch.lockUi
              ? 'bg-[#f59e0b]/20 border-[#f59e0b]/60 text-[#fbbf24]'
              : 'bg-[#1a1f28] border-[#353d4b] text-[#cbd5e1] hover:text-white'
          }`}
        >
          {uiArch.lockUi ? <Lock size={12} /> : <Unlock size={12} />}
          <span>{uiArch.lockUi ? 'UI Locked' : 'UI Unlocked'}</span>
        </button>
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 w-full">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={showAllUi}
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#1d2533] hover:bg-[#273347] border border-[#38bdf8]/40 text-[#7dd3fc] text-[11px] font-medium"
            >
              <Eye size={12} />
              <span>Show All</span>
            </button>
            <button
              type="button"
              onClick={applyMinimalFocus}
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#1d222c] hover:bg-[#2a313f] border border-[#374050] text-[#cbd5e1] text-[11px] font-medium"
            >
              <Minimize2 size={12} />
              <span>Minimal Focus</span>
            </button>
            <button
              type="button"
              onClick={onResetLayout}
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#1d222c] hover:bg-[#2a313f] border border-[#374050] text-[#cbd5e1] text-[11px] font-medium"
            >
              <RotateCcw size={12} />
              <span>Reset Layout</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 rounded bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0b1018] text-[11px] font-semibold"
          >
            Done
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        {/* Section Tabs */}
        <div className="flex items-center gap-1 border-b border-[#2e3543] pb-1">
          {(
            [
              { id: 'elements', label: 'Elements (On/Off)' },
              { id: 'toolbars', label: 'Toolbars & Dock' },
              { id: 'palette', label: 'Palette & Tabs' },
              { id: 'live', label: 'Real-Time Tuning' },
            ] as Array<{ id: ManagerTabId; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-1.5 rounded-t text-[11.5px] font-semibold border-b-2 transition-colors ${
                activeTab === t.id
                  ? 'bg-[#232935] text-[#38bdf8] border-[#38bdf8]'
                  : 'text-[#94a3b8] border-transparent hover:text-white hover:bg-[#1e232d]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* TAB 1: ELEMENTS (ON/OFF) */}
        {activeTab === 'elements' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              <ToggleSwitch
                label="Ribbon"
                hint="Main drafting and modeling command ribbon"
                checked={uiArch.showRibbon}
                onChange={(next) => onChangeUiArch((p) => ({ ...p, showRibbon: next }))}
              />
              <ToggleSwitch
                label="Ribbon Collapsed"
                hint="Collapse ribbon panels to tab headers only"
                checked={ribbonCollapsed}
                onChange={onToggleRibbonCollapsed}
              />
              <ToggleSwitch
                label="File Tabs"
                hint="Draggable open drawing tabs strip"
                checked={showFileTabs}
                onChange={onToggleFileTabs}
              />
              <ToggleSwitch
                label="Layout Tabs"
                hint="Draggable Model / Paper space tabs"
                checked={showLayoutTabs}
                onChange={onToggleLayoutTabs}
              />
              <ToggleSwitch
                label="Quick Layer Strip"
                hint="Compact active layer and zoom strip"
                checked={uiArch.showQuickAccessBar}
                onChange={(next) => onChangeUiArch((p) => ({ ...p, showQuickAccessBar: next }))}
              />
              <ToggleSwitch
                label="Status Bar"
                hint="Coordinates, snaps, workspace, and controls"
                checked={uiArch.showStatusBar}
                onChange={(next) => onChangeUiArch((p) => ({ ...p, showStatusBar: next }))}
              />
              <ToggleSwitch
                label="Command Line (Ctrl+9)"
                hint="Docked or floating command prompt bar"
                checked={showCommandLine}
                onChange={onToggleCommandLine}
              />
              <ToggleSwitch
                label="Dockable Side Palette"
                hint="Layers, Properties, Civil 3D, Blocks, XREFs"
                checked={panelDockConfig.visible}
                onChange={(next) => onChangePanelDockConfig((p) => ({ ...p, visible: next }))}
              />
              <ToggleSwitch
                label="ViewCube"
                hint="3D/2D orientation cube overlay"
                checked={settings.viewCubeVisible !== false}
                onChange={(next) => onUpdateSettings({ viewCubeVisible: next })}
              />
              <ToggleSwitch
                label="Navigation Bar"
                hint="Zoom, Pan, Orbit quick overlay bar"
                checked={settings.navBarVisible !== false}
                onChange={(next) => onUpdateSettings({ navBarVisible: next })}
              />
              <ToggleSwitch
                label="UCS Icon"
                hint="Coordinate axes icon at origin or corner"
                checked={settings.ucsIconVisible !== false}
                onChange={(next) => onUpdateSettings({ ucsIconVisible: next })}
              />
              <ToggleSwitch
                label="Quick Properties (QP)"
                hint="Inline floating editor near selection"
                checked={quickPropsEnabled}
                onChange={onToggleQuickProps}
              />
              <ToggleSwitch
                label="Review Markups"
                hint="Show or hide redline markup layer"
                checked={settings.showMarkups !== false}
                onChange={(next) => onUpdateSettings({ showMarkups: next })}
              />
              <ToggleSwitch
                label="Clean Screen (Ctrl+0)"
                hint="Temporarily maximize drawing canvas"
                checked={cleanScreen}
                onChange={onToggleCleanScreen}
              />
            </div>

            {/* Command Line Docking & Expand/Collapse */}
            <div className="rounded border border-[#2f3746] bg-[#161a22] p-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] font-semibold text-[#e2e8f0]">Command Line Docking & History</div>
                <div className="flex items-center gap-1">
                  {(
                    [
                      { id: 'bottom', label: 'Bottom', icon: <PanelBottom size={11} /> },
                      { id: 'floating', label: 'Float', icon: <LayoutGrid size={11} /> },
                      { id: 'top', label: 'Top', icon: <PanelTop size={11} /> },
                    ] as Array<{ id: CommandLineDockSide; label: string; icon: React.ReactNode }>
                  ).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => onChangeUiArch((p) => ({ ...p, commandLineDock: d.id }))}
                      className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10.5px] font-medium border ${
                        uiArch.commandLineDock === d.id
                          ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8]'
                          : 'bg-[#1f2530] border-[#323a49] text-[#94a3b8] hover:text-white'
                      }`}
                    >
                      {d.icon}
                      <span>{d.label}</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      onChangeUiArch((p) => ({ ...p, commandLineExpanded: !p.commandLineExpanded }))
                    }
                    className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10.5px] font-medium border ${
                      uiArch.commandLineExpanded
                        ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8]'
                        : 'bg-[#1f2530] border-[#323a49] text-[#94a3b8] hover:text-white'
                    }`}
                  >
                    {uiArch.commandLineExpanded ? <ChevronDown size={11} /> : <ChevronUp size={11} />}
                    <span>{uiArch.commandLineExpanded ? 'Collapse' : 'Expand'}</span>
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-3 text-[10.5px]">
                <span className="text-[#94a3b8] w-28 shrink-0">History Height</span>
                <input
                  type="range"
                  min={72}
                  max={360}
                  step={4}
                  value={uiArch.commandLineHeight}
                  onChange={(e) =>
                    onChangeUiArch((p) => ({ ...p, commandLineHeight: Number(e.target.value) }))
                  }
                  className="flex-1 accent-[#38bdf8]"
                />
                <span className="font-mono-cad tabular-nums text-[#cbd5e1] w-12 text-right">
                  {uiArch.commandLineHeight}px
                </span>
              </div>
            </div>

            {/* Real-Time System Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              <ToggleSwitch
                label="Real-Time Live Preview"
                hint="Apply slider, resize, and drag changes instantaneously"
                checked={uiArch.realTimePreview}
                onChange={(next) => onChangeUiArch((p) => ({ ...p, realTimePreview: next }))}
              />
              <ToggleSwitch
                label="Cross-Tab Live Sync"
                hint="Mirror UI layout changes across open browser tabs"
                checked={uiArch.crossTabSync}
                onChange={(next) => onChangeUiArch((p) => ({ ...p, crossTabSync: next }))}
              />
            </div>
          </div>
        )}

        {/* TAB 2: TOOLBARS & DOCK */}
        {activeTab === 'toolbars' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] text-[#94a3b8]">
                Drag rows to reorder toolbars inside their dock lane, toggle On/Off, collapse, or switch dock edge.
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setAllToolbars({ visible: true })}
                  className="px-2 py-0.5 rounded bg-[#1f2530] hover:bg-[#2c3442] border border-[#343c4b] text-[10.5px] text-[#cbd5e1]"
                >
                  Show All
                </button>
                <button
                  type="button"
                  onClick={() => setAllToolbars({ visible: false })}
                  className="px-2 py-0.5 rounded bg-[#1f2530] hover:bg-[#2c3442] border border-[#343c4b] text-[10.5px] text-[#cbd5e1]"
                >
                  Hide All
                </button>
                <button
                  type="button"
                  onClick={() => setAllToolbars({ collapsed: false })}
                  className="px-2 py-0.5 rounded bg-[#1f2530] hover:bg-[#2c3442] border border-[#343c4b] text-[10.5px] text-[#cbd5e1]"
                >
                  Expand All
                </button>
                <button
                  type="button"
                  onClick={() => setAllToolbars({ collapsed: true })}
                  className="px-2 py-0.5 rounded bg-[#1f2530] hover:bg-[#2c3442] border border-[#343c4b] text-[10.5px] text-[#cbd5e1]"
                >
                  Collapse All
                </button>
              </div>
            </div>

            <div className="space-y-1">
              {orderedToolbarIds.map((tbId, idx) => {
                const cfg = toolbarConfig[tbId];
                if (!cfg) return null;
                return (
                  <div
                    key={tbId}
                    draggable={!uiArch.lockUi}
                    onDragStart={(e) => {
                      setDragTbId(tbId);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', tbId);
                    }}
                    onDragOver={(e) => {
                      if (!dragTbId || dragTbId === tbId || uiArch.lockUi) return;
                      e.preventDefault();
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (!dragTbId || dragTbId === tbId || uiArch.lockUi) return;
                      const nextOrder = reorderById(orderedToolbarIds, dragTbId, tbId);
                      onChangeToolbarConfig((prev) => setToolbarOrderList(prev, nextOrder));
                      setDragTbId(null);
                    }}
                    onDragEnd={() => setDragTbId(null)}
                    className={`flex flex-wrap items-center justify-between gap-2 px-2 py-1.5 rounded bg-[#181c24] border border-[#2c3442] ${
                      dragTbId === tbId ? 'opacity-50' : ''
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-[140px]">
                      <GripVertical
                        size={13}
                        className={uiArch.lockUi ? 'text-[#475569]' : 'text-[#7c8aa0] cursor-grab'}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onChangeToolbarConfig((prev) => ({
                            ...prev,
                            [tbId]: { ...prev[tbId], visible: !prev[tbId].visible },
                          }))
                        }
                        title={cfg.visible ? 'Hide Toolbar' : 'Show Toolbar'}
                        className={`p-1 rounded border ${
                          cfg.visible
                            ? 'bg-[#38bdf8]/20 border-[#38bdf8]/60 text-[#38bdf8]'
                            : 'bg-[#12161c] border-[#2e3543] text-[#64748b]'
                        }`}
                      >
                        {cfg.visible ? <Eye size={11} /> : <EyeOff size={11} />}
                      </button>
                      <span className="text-[11px] font-semibold text-[#e2e8f0]">
                        {TOOLBAR_DISPLAY_LABELS[tbId]}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 flex-wrap">
                      <button
                        type="button"
                        onClick={() =>
                          onChangeToolbarConfig((prev) => ({
                            ...prev,
                            [tbId]: { ...prev[tbId], collapsed: !prev[tbId].collapsed },
                          }))
                        }
                        className={`px-1.5 py-0.5 rounded text-[10px] border ${
                          cfg.collapsed
                            ? 'bg-[#1f2530] border-[#323a49] text-[#94a3b8]'
                            : 'bg-[#1e2d3b] border-[#38bdf8]/50 text-[#7dd3fc]'
                        }`}
                      >
                        {cfg.collapsed ? 'Collapsed' : 'Expanded'}
                      </button>

                      {(['left', 'right', 'top', 'bottom', 'floating'] as ToolbarDockSide[]).map((side) => (
                        <button
                          key={side}
                          type="button"
                          onClick={() =>
                            onChangeToolbarConfig((prev) => ({
                              ...prev,
                              [tbId]: { ...prev[tbId], dock: side, visible: true },
                            }))
                          }
                          title={`Dock ${TOOLBAR_DISPLAY_LABELS[tbId]} to ${side}`}
                          className={`px-1.5 py-0.5 rounded text-[10px] uppercase border ${
                            cfg.dock === side
                              ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8] font-semibold'
                              : 'bg-[#141820] border-[#2b3240] text-[#7c8aa0] hover:text-white'
                          }`}
                        >
                          {side === 'floating' ? 'F' : side[0]}
                        </button>
                      ))}

                      <div className="flex items-center ml-0.5">
                        <button
                          type="button"
                          disabled={idx === 0 || uiArch.lockUi}
                          onClick={() => moveToolbarOrderByStep(tbId, -1)}
                          aria-label={`Move ${TOOLBAR_DISPLAY_LABELS[tbId]} up`}
                          className="p-0.5 rounded text-[#94a3b8] hover:text-white disabled:opacity-30"
                        >
                          <ChevronUp size={12} />
                        </button>
                        <button
                          type="button"
                          disabled={idx === orderedToolbarIds.length - 1 || uiArch.lockUi}
                          onClick={() => moveToolbarOrderByStep(tbId, 1)}
                          aria-label={`Move ${TOOLBAR_DISPLAY_LABELS[tbId]} down`}
                          className="p-0.5 rounded text-[#94a3b8] hover:text-white disabled:opacity-30"
                        >
                          <ChevronDown size={12} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: PALETTE & TABS */}
        {activeTab === 'palette' && (
          <div className="space-y-3">
            <div className="rounded border border-[#2f3746] bg-[#161a22] p-2.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] font-semibold text-[#e2e8f0]">Side Palette Dock & State</div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      onChangePanelDockConfig((p) => ({ ...p, visible: !p.visible }))
                    }
                    className={`px-2 py-0.5 rounded text-[10.5px] border ${
                      panelDockConfig.visible
                        ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8]'
                        : 'bg-[#1f2530] border-[#323a49] text-[#94a3b8]'
                    }`}
                  >
                    {panelDockConfig.visible ? 'Visible' : 'Hidden'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChangePanelDockConfig((p) => ({ ...p, visible: true, collapsed: !p.collapsed }))
                    }
                    className="px-2 py-0.5 rounded text-[10.5px] bg-[#1f2530] border border-[#323a49] text-[#cbd5e1] hover:text-white"
                  >
                    {panelDockConfig.collapsed ? 'Expand' : 'Collapse'}
                  </button>
                  {(['left', 'floating', 'right'] as PanelDockSide[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() =>
                        onChangePanelDockConfig((p) => ({ ...p, visible: true, dock: d }))
                      }
                      className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10.5px] capitalize border ${
                        panelDockConfig.dock === d
                          ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8]'
                          : 'bg-[#141820] border-[#2b3240] text-[#94a3b8] hover:text-white'
                      }`}
                    >
                      {d === 'left' ? <PanelLeft size={11} /> : d === 'right' ? <PanelRight size={11} /> : <Maximize2 size={10} />}
                      <span>{d}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-3 text-[10.5px]">
                <span className="text-[#94a3b8] w-28 shrink-0">Palette Width</span>
                <input
                  type="range"
                  min={228}
                  max={480}
                  step={2}
                  value={panelDockConfig.width}
                  onChange={(e) =>
                    onChangePanelDockConfig((p) => ({ ...p, width: Number(e.target.value) }))
                  }
                  className="flex-1 accent-[#38bdf8]"
                />
                <span className="font-mono-cad tabular-nums text-[#cbd5e1] w-12 text-right">
                  {panelDockConfig.width}px
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] text-[#94a3b8]">
                <span>Drag tabs to reorder inside the palette tab strip or toggle visibility:</span>
                <button
                  type="button"
                  onClick={() =>
                    onChangeUiArch((p) => ({
                      ...p,
                      panelTabOrder: [...ALL_PANEL_TABS],
                      hiddenPanelTabs: [],
                    }))
                  }
                  className="text-[10.5px] text-[#38bdf8] hover:underline"
                >
                  Reset Tabs
                </button>
              </div>
              {uiArch.panelTabOrder.map((tab, idx) => {
                const isHidden = uiArch.hiddenPanelTabs.includes(tab);
                const isActive = panelDockConfig.activeTab === tab;
                return (
                  <div
                    key={tab}
                    draggable={!uiArch.lockUi}
                    onDragStart={(e) => {
                      setDragPanelTab(tab);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', tab);
                    }}
                    onDragOver={(e) => {
                      if (!dragPanelTab || dragPanelTab === tab || uiArch.lockUi) return;
                      e.preventDefault();
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (!dragPanelTab || dragPanelTab === tab || uiArch.lockUi) return;
                      const nextOrder = reorderById(uiArch.panelTabOrder, dragPanelTab, tab);
                      onChangeUiArch((p) => ({ ...p, panelTabOrder: nextOrder }));
                      setDragPanelTab(null);
                    }}
                    onDragEnd={() => setDragPanelTab(null)}
                    className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded bg-[#181c24] border border-[#2c3442] ${
                      dragPanelTab === tab ? 'opacity-50' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <GripVertical
                        size={13}
                        className={uiArch.lockUi ? 'text-[#475569]' : 'text-[#7c8aa0] cursor-grab'}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onChangeUiArch((p) => ({
                            ...p,
                            hiddenPanelTabs: toggleHiddenPanelTab(p.hiddenPanelTabs, tab),
                          }))
                        }
                        title={isHidden ? 'Show Tab' : 'Hide Tab'}
                        className={`p-1 rounded border ${
                          !isHidden
                            ? 'bg-[#38bdf8]/20 border-[#38bdf8]/60 text-[#38bdf8]'
                            : 'bg-[#12161c] border-[#2e3543] text-[#64748b]'
                        }`}
                      >
                        {!isHidden ? <Eye size={11} /> : <EyeOff size={11} />}
                      </button>
                      <span className="text-[11px] font-medium text-[#e2e8f0]">
                        {PANEL_TAB_LABELS[tab]}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          onChangePanelDockConfig((p) => ({
                            ...p,
                            visible: true,
                            collapsed: false,
                            activeTab: tab,
                          }))
                        }
                        className={`px-2 py-0.5 rounded text-[10px] border ${
                          isActive
                            ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8] font-semibold'
                            : 'bg-[#141820] border-[#2b3240] text-[#94a3b8] hover:text-white'
                        }`}
                      >
                        {isActive ? 'Active' : 'Open'}
                      </button>
                      <button
                        type="button"
                        disabled={idx === 0 || uiArch.lockUi}
                        onClick={() => movePanelTabByStep(tab, -1)}
                        aria-label={`Move ${PANEL_TAB_LABELS[tab]} up`}
                        className="p-0.5 rounded text-[#94a3b8] hover:text-white disabled:opacity-30"
                      >
                        <ChevronUp size={12} />
                      </button>
                      <button
                        type="button"
                        disabled={idx === uiArch.panelTabOrder.length - 1 || uiArch.lockUi}
                        onClick={() => movePanelTabByStep(tab, 1)}
                        aria-label={`Move ${PANEL_TAB_LABELS[tab]} down`}
                        className="p-0.5 rounded text-[#94a3b8] hover:text-white disabled:opacity-30"
                      >
                        <ChevronDown size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 4: REAL-TIME TUNING */}
        {activeTab === 'live' && (
          <div className="space-y-2.5">
            <div className="text-[11px] text-[#94a3b8]">
              Adjust sliders to apply real-time live changes directly to the workspace and drafting canvas.
            </div>
            {(
              [
                {
                  label: 'Palette Width',
                  value: panelDockConfig.width,
                  min: 228,
                  max: 480,
                  step: 2,
                  suffix: 'px',
                  onChange: (v: number) => onChangePanelDockConfig((p) => ({ ...p, width: v })),
                },
                {
                  label: 'Command History Height',
                  value: uiArch.commandLineHeight,
                  min: 72,
                  max: 360,
                  step: 4,
                  suffix: 'px',
                  onChange: (v: number) => onChangeUiArch((p) => ({ ...p, commandLineHeight: v })),
                },
                {
                  label: 'Floating Command Width',
                  value: uiArch.commandLineFloatWidth,
                  min: 360,
                  max: 1200,
                  step: 10,
                  suffix: 'px',
                  onChange: (v: number) => onChangeUiArch((p) => ({ ...p, commandLineFloatWidth: v })),
                },
                {
                  label: 'Crosshair Size',
                  value: settings.crosshairSize ?? 25,
                  min: 5,
                  max: 100,
                  step: 1,
                  suffix: '%',
                  onChange: (v: number) => onUpdateSettings({ crosshairSize: v }),
                },
                {
                  label: 'Pickbox Size',
                  value: settings.pickboxSize ?? 6,
                  min: 2,
                  max: 20,
                  step: 1,
                  suffix: 'px',
                  onChange: (v: number) => onUpdateSettings({ pickboxSize: v }),
                },
                {
                  label: 'Grip Size',
                  value: settings.gripSize ?? 6,
                  min: 3,
                  max: 18,
                  step: 1,
                  suffix: 'px',
                  onChange: (v: number) => onUpdateSettings({ gripSize: v }),
                },
                {
                  label: 'Grid Spacing',
                  value: settings.gridSpacing ?? 100,
                  min: 5,
                  max: 1000,
                  step: 5,
                  suffix: '',
                  onChange: (v: number) => onUpdateSettings({ gridSpacing: v }),
                },
                {
                  label: 'Snap Spacing',
                  value: settings.snapSpacing ?? 50,
                  min: 1,
                  max: 500,
                  step: 1,
                  suffix: '',
                  onChange: (v: number) => onUpdateSettings({ snapSpacing: v }),
                },
                {
                  label: 'Polar Angle Step',
                  value: settings.polarAngle ?? 45,
                  min: 5,
                  max: 90,
                  step: 5,
                  suffix: '°',
                  onChange: (v: number) => onUpdateSettings({ polarAngle: v }),
                },
              ] as const
            ).map((row) => (
              <div
                key={row.label}
                className="flex items-center gap-3 px-2.5 py-2 rounded bg-[#181c24] border border-[#2c3442]"
              >
                <span className="text-[11px] text-[#e2e8f0] w-44 shrink-0">{row.label}</span>
                <input
                  type="range"
                  min={row.min}
                  max={row.max}
                  step={row.step}
                  value={row.value}
                  onChange={(e) => row.onChange(Number(e.target.value))}
                  className="flex-1 accent-[#38bdf8]"
                />
                <span className="font-mono-cad tabular-nums text-[11px] text-[#38bdf8] w-14 text-right">
                  {row.value}
                  {row.suffix}
                </span>
              </div>
            ))}
            <div className="pt-1 flex justify-end">
              <button
                type="button"
                onClick={() =>
                  onChangeUiArch((p) => ({
                    ...p,
                    commandLineHeight: DEFAULT_UI_ARCHITECTURE.commandLineHeight,
                    commandLineFloatWidth: DEFAULT_UI_ARCHITECTURE.commandLineFloatWidth,
                  }))
                }
                className="text-[10.5px] text-[#94a3b8] hover:text-[#38bdf8]"
              >
                Reset Panel Dimensions
              </button>
            </div>
          </div>
        )}
      </div>
    </UniversalWindow>
  );
};
