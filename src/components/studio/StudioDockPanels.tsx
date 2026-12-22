import React, { useMemo, useState } from 'react';
import { CmdFileIcon, DwgFileIcon, DwtFileIcon, resolveFileIcon } from './StudioFileIcons';
import {
  CmBlocksIcon,
  CmCloseIcon,
  CmCorridorIcon,
  CmDiffIcon,
  CmEyeIcon,
  CmEyeOffIcon,
  CmLayersIcon,
  CmLockIcon,
  CmModel3DIcon,
  CmNewFileIcon,
  CmPlatformIcon,
  CmPlotIcon,
  CmPlusIcon,
  CmRailIcon,
  CmSheetIcon,
  CmSplineIcon,
  CmTerminalIcon,
  CmTrashIcon,
  CmUnlockIcon,
} from './StudioIcons';
import type { CadCommandId } from '../../engine/commands';
import type { DrawingDocument } from '../../engine/types';
import type { StudioDrawingTab, StudioWorkspaceId } from './StudioHeader';
import type { RailToolModalId } from '../RailToolsModal';
import type { PlatformHubTab } from './StudioPlatformHub';

export type StudioPanelItemId =
  | 'panel_properties'
  | 'panel_layers'
  | 'panel_blocks'
  | 'panel_actions'
  | 'panel_drawings'
  | 'panel_command'
  | 'panel_platform';

interface LogEntry {
  id: string;
  text: string;
  kind: 'command' | 'prompt' | 'info' | 'error';
}

const COLOR_SWATCHES = [
  'ByLayer',
  '#ffffff',
  '#0f172a',
  '#ef4444',
  '#f59e0b',
  '#10b981',
  '#0d9488',
  '#38bdf8',
  '#6366f1',
  '#ec4899',
];

const LINEWEIGHTS = [0.13, 0.18, 0.25, 0.35, 0.5, 0.7, 1.0];

export interface StudioPanelContextProps {
  doc: DrawingDocument;
  selectedIds: Set<string>;
  activeWorkspace: StudioWorkspaceId;
  tabs: StudioDrawingTab[];
  activeTabId: string;
  isModelSpace: boolean;
  activeLayoutId: string;
  logs: LogEntry[];
  activePrompt: string | null;
  commandInputRef: React.RefObject<HTMLInputElement | null>;
  onUpdateDocument: (updater: (prev: DrawingDocument) => DrawingDocument, pushHistory?: boolean) => void;
  onExecuteCommand: (cmd: CadCommandId) => void;
  onDeleteSelected: () => void;
  onInsertBlock: (blockName: string) => void;
  onImportBlockFile: () => void;
  onSwitchTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onSwitchLayout: (layoutId: string) => void;
  onNewFile: () => void;
  onSaveFile: () => void;
  onSaveCmdFile: () => void;
  onOpenTemplates: () => void;
  onOpenPlot: () => void;
  onOpenMultiViewport: () => void;
  onOpenCivilStudio: (tab: 'objects' | 'surfaces' | 'pipes' | 'profiles' | 'assemblies' | 'data' | 'panorama') => void;
  onOpenPlanProfileSplit: () => void;
  onOpenRailTool: (tab: RailToolModalId) => void;
  onOpenPlatformHub: (tab: PlatformHubTab) => void;
  onSubmitCommand: (raw: string) => void;
}

const ActionRow: React.FC<{
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  onClick: () => void;
}> = ({ icon, title, subtitle, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="w-full flex items-center gap-2.5 p-2 rounded-lg text-left border border-[var(--cm-border)] hover:border-[var(--cm-border-strong)] hover:bg-[var(--cm-surface-hover)] transition-colors"
  >
    <div className="w-7 h-7 rounded-md bg-[var(--cm-accent-soft)] text-[var(--cm-accent)] flex items-center justify-center shrink-0">
      {icon}
    </div>
    <div className="min-w-0">
      <div className="text-[11.5px] font-semibold text-[var(--cm-text)] truncate">{title}</div>
      <div className="text-[10.5px] text-[var(--cm-text-subtle)] truncate">{subtitle}</div>
    </div>
  </button>
);

export const StudioPropertiesBody: React.FC<StudioPanelContextProps> = ({
  doc,
  selectedIds,
  onUpdateDocument,
  onExecuteCommand,
  onDeleteSelected,
}) => {
  const selectedEntities = useMemo(() => {
    if (selectedIds.size === 0) return [];
    return doc.entities.filter((e) => selectedIds.has(e.id));
  }, [doc.entities, selectedIds]);

  const commonLayerId = useMemo(() => {
    if (selectedEntities.length === 0) return doc.activeLayerId;
    const first = selectedEntities[0].layerId;
    return selectedEntities.every((e) => e.layerId === first) ? first : '__mixed__';
  }, [selectedEntities, doc.activeLayerId]);

  const commonColor = useMemo(() => {
    if (selectedEntities.length === 0) return 'ByLayer';
    const first = selectedEntities[0].color || 'ByLayer';
    return selectedEntities.every((e) => (e.color || 'ByLayer') === first) ? first : '__mixed__';
  }, [selectedEntities]);

  const commonLineweight = useMemo(() => {
    if (selectedEntities.length === 0) return 0.25;
    const first = selectedEntities[0].lineweight;
    if (first === undefined) return -1;
    return selectedEntities.every((e) => e.lineweight === first) ? first : -1;
  }, [selectedEntities]);

  const summary = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const ent of selectedEntities) counts[ent.type] = (counts[ent.type] || 0) + 1;
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [selectedEntities]);

  const updateSelected = (patch: { layerId?: string; color?: string; lineweight?: number }) => {
    if (selectedIds.size === 0) return;
    onUpdateDocument(
      (prev) => ({
        ...prev,
        entities: prev.entities.map((ent) => {
          if (!selectedIds.has(ent.id)) return ent;
          return {
            ...ent,
            ...(patch.layerId !== undefined ? { layerId: patch.layerId } : {}),
            ...(patch.color !== undefined
              ? { color: patch.color === 'ByLayer' ? undefined : patch.color }
              : {}),
            ...(patch.lineweight !== undefined ? { lineweight: patch.lineweight } : {}),
          };
        }),
      }),
      true
    );
  };

  if (selectedEntities.length === 0) {
    return (
      <div className="p-3 space-y-2.5 text-[11.5px]">
        <div className="text-[var(--cm-text)] font-semibold">No Selection</div>
        <p className="text-[var(--cm-text-subtle)] leading-relaxed">
          Select geometry on the canvas to edit its layer, stroke color, or lineweight. Click any blue vertex grip to pick up and move it manually.
        </p>
        <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-[var(--cm-border)]">
          <div className="p-2 rounded-lg bg-[var(--cm-surface-muted)]">
            <div className="text-[10px] text-[var(--cm-text-subtle)]">Entities</div>
            <div className="font-mono-cad text-[13px] font-semibold tabular-nums text-[var(--cm-text)]">
              {doc.entities.length}
            </div>
          </div>
          <div className="p-2 rounded-lg bg-[var(--cm-surface-muted)]">
            <div className="text-[10px] text-[var(--cm-text-subtle)]">Layers</div>
            <div className="font-mono-cad text-[13px] font-semibold tabular-nums text-[var(--cm-text)]">
              {doc.layers.length}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-3 space-y-2.5 text-[11.5px]">
      <div className="flex items-center justify-between pb-2 border-b border-[var(--cm-border)]">
        <div className="min-w-0">
          <div className="font-semibold text-[var(--cm-text)] tabular-nums">
            {selectedEntities.length} {selectedEntities.length === 1 ? 'Object' : 'Objects'}
          </div>
          <div className="text-[10.5px] text-[var(--cm-text-subtle)] truncate">
            {summary.map(([t, n]) => `${n} ${t}`).join(', ')}
          </div>
        </div>
        <button
          type="button"
          onClick={onDeleteSelected}
          title="Delete selected objects"
          className="w-6 h-6 flex items-center justify-center rounded-md text-[var(--cm-danger)] hover:bg-[var(--cm-surface-hover)]"
        >
          <CmTrashIcon size={13} />
        </button>
      </div>

      <div className="space-y-1">
        <label className="text-[10.5px] font-medium text-[var(--cm-text-muted)]">Layer</label>
        <select
          value={commonLayerId}
          onChange={(e) => {
            if (e.target.value !== '__mixed__') updateSelected({ layerId: e.target.value });
          }}
          className="w-full h-7 px-2 rounded-md bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] text-[11.5px] text-[var(--cm-text)] focus:outline-none focus:border-[var(--cm-accent)]"
        >
          {commonLayerId === '__mixed__' && <option value="__mixed__">Mixed Layers</option>}
          {doc.layers.map((l) => (
            <option key={l.id} value={l.id}>{l.name}</option>
          ))}
        </select>
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <span className="text-[10.5px] font-medium text-[var(--cm-text-muted)]">Color</span>
          <span className="font-mono-cad text-[10px] text-[var(--cm-text-subtle)]">
            {commonColor === '__mixed__' ? 'Mixed' : commonColor}
          </span>
        </div>
        <div className="flex flex-wrap gap-1">
          {COLOR_SWATCHES.map((swatch) => {
            const active = commonColor === swatch;
            if (swatch === 'ByLayer') {
              return (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => updateSelected({ color: 'ByLayer' })}
                  className={`h-5 px-1.5 rounded text-[10px] font-medium border ${
                    active
                      ? 'border-[var(--cm-accent)] bg-[var(--cm-accent-soft)] text-[var(--cm-accent)]'
                      : 'border-[var(--cm-border)] bg-[var(--cm-surface-muted)] text-[var(--cm-text-muted)]'
                  }`}
                >
                  ByLayer
                </button>
              );
            }
            return (
              <button
                key={swatch}
                type="button"
                onClick={() => updateSelected({ color: swatch })}
                title={swatch}
                style={{ backgroundColor: swatch }}
                className={`w-5 h-5 rounded border ${
                  active ? 'border-[var(--cm-accent)] ring-1 ring-[var(--cm-accent)]' : 'border-black/25'
                }`}
              />
            );
          })}
        </div>
      </div>

      <div className="space-y-1">
        <span className="text-[10.5px] font-medium text-[var(--cm-text-muted)]">Lineweight (mm)</span>
        <div className="grid grid-cols-4 gap-1">
          {LINEWEIGHTS.map((lw) => {
            const active = commonLineweight === lw;
            return (
              <button
                key={lw}
                type="button"
                onClick={() => updateSelected({ lineweight: lw })}
                className={`h-6 rounded font-mono-cad text-[10.5px] tabular-nums border ${
                  active
                    ? 'border-[var(--cm-accent)] bg-[var(--cm-accent-soft)] text-[var(--cm-accent)] font-semibold'
                    : 'border-[var(--cm-border)] bg-[var(--cm-surface-muted)] text-[var(--cm-text-muted)] hover:text-[var(--cm-text)]'
                }`}
              >
                {lw.toFixed(2)}
              </button>
            );
          })}
        </div>
      </div>

      <div className="pt-2 border-t border-[var(--cm-border)] grid grid-cols-3 gap-1">
        {(['MOVE', 'COPY', 'ROTATE', 'MIRROR', 'SCALE', 'OFFSET'] as CadCommandId[]).map((cmd) => (
          <button
            key={cmd}
            type="button"
            onClick={() => onExecuteCommand(cmd)}
            className="h-6 rounded bg-[var(--cm-surface-muted)] hover:bg-[var(--cm-surface-hover)] border border-[var(--cm-border)] text-[10.5px] font-medium text-[var(--cm-text)]"
          >
            {cmd[0] + cmd.slice(1).toLowerCase()}
          </button>
        ))}
      </div>
    </div>
  );
};

export const StudioLayersBody: React.FC<StudioPanelContextProps> = ({
  doc,
  onUpdateDocument,
}) => {
  const [newLayerName, setNewLayerName] = useState('');

  const entityCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const ent of doc.entities) counts[ent.layerId] = (counts[ent.layerId] || 0) + 1;
    return counts;
  }, [doc.entities]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newLayerName.trim();
    if (!trimmed) return;
    const palette = ['#0d9488', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#10b981', '#ec4899'];
    const id = `layer_${Date.now().toString(36)}`;
    onUpdateDocument(
      (prev) => ({
        ...prev,
        activeLayerId: id,
        layers: [
          ...prev.layers,
          {
            id,
            name: trimmed,
            color: palette[prev.layers.length % palette.length],
            linetype: 'Continuous',
            lineweight: 0.25,
            transparency: 0,
            visible: true,
            frozen: false,
            locked: false,
            plot: true,
          },
        ],
      }),
      true
    );
    setNewLayerName('');
  };

  return (
    <div className="p-2.5 space-y-2 text-[11.5px]">
      <form onSubmit={handleAdd} className="flex gap-1">
        <input
          type="text"
          value={newLayerName}
          onChange={(e) => setNewLayerName(e.target.value)}
          placeholder="New layer..."
          className="flex-1 min-w-0 h-7 px-2 rounded-md bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] text-[11.5px] text-[var(--cm-text)] placeholder:text-[var(--cm-text-subtle)] focus:outline-none focus:border-[var(--cm-accent)]"
        />
        <button
          type="submit"
          title="Add Layer"
          className="w-7 h-7 rounded-md bg-[var(--cm-accent)] hover:bg-[var(--cm-accent-hover)] text-[var(--cm-accent-fg)] flex items-center justify-center shrink-0"
        >
          <CmPlusIcon size={14} />
        </button>
      </form>

      <div className="space-y-0.5">
        {doc.layers.map((layer) => {
          const isActive = layer.id === doc.activeLayerId;
          return (
            <div
              key={layer.id}
              className={`flex items-center gap-1.5 px-1.5 py-1 rounded-md border transition-colors ${
                isActive
                  ? 'bg-[var(--cm-accent-soft)] border-[var(--cm-accent)]/40'
                  : 'border-transparent hover:bg-[var(--cm-surface-hover)]'
              }`}
            >
              <button
                type="button"
                onClick={() =>
                  onUpdateDocument((prev) => ({ ...prev, activeLayerId: layer.id }), false)
                }
                className="flex items-center gap-1.5 flex-1 min-w-0 text-left"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/25"
                  style={{ backgroundColor: layer.color || '#0d9488' }}
                />
                <span
                  className={`truncate ${isActive ? 'font-semibold text-[var(--cm-text)]' : 'text-[var(--cm-text-muted)]'}`}
                >
                  {layer.name}
                </span>
              </button>
              <span className="font-mono-cad text-[10px] text-[var(--cm-text-subtle)] tabular-nums shrink-0">
                {entityCounts[layer.id] || 0}
              </span>
              <button
                type="button"
                onClick={() =>
                  onUpdateDocument(
                    (prev) => ({
                      ...prev,
                      layers: prev.layers.map((l) =>
                        l.id === layer.id ? { ...l, visible: !l.visible } : l
                      ),
                    }),
                    false
                  )
                }
                title={layer.visible ? 'Hide layer' : 'Show layer'}
                className="w-5 h-5 flex items-center justify-center rounded text-[var(--cm-text-muted)] hover:text-[var(--cm-text)]"
              >
                {layer.visible ? <CmEyeIcon size={13} /> : <CmEyeOffIcon size={13} className="opacity-45" />}
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateDocument(
                    (prev) => ({
                      ...prev,
                      layers: prev.layers.map((l) =>
                        l.id === layer.id ? { ...l, locked: !l.locked } : l
                      ),
                    }),
                    false
                  )
                }
                title={layer.locked ? 'Unlock layer' : 'Lock layer'}
                className="w-5 h-5 flex items-center justify-center rounded text-[var(--cm-text-muted)] hover:text-[var(--cm-text)]"
              >
                {layer.locked ? (
                  <CmLockIcon size={12} className="text-[var(--cm-accent)]" />
                ) : (
                  <CmUnlockIcon size={12} className="opacity-45" />
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const StudioBlocksBody: React.FC<StudioPanelContextProps> = ({
  doc,
  onExecuteCommand,
  onInsertBlock,
  onImportBlockFile,
}) => {
  const blockNames = useMemo(() => Object.keys(doc.blocks || {}).sort(), [doc.blocks]);

  return (
    <div className="p-2.5 space-y-2 text-[11.5px]">
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => onExecuteCommand('BLOCK')}
          className="h-7 rounded-md bg-[var(--cm-accent)] hover:bg-[var(--cm-accent-hover)] text-[var(--cm-accent-fg)] font-medium text-[11px] flex items-center justify-center gap-1"
        >
          <CmPlusIcon size={12} />
          <span>New Block</span>
        </button>
        <button
          type="button"
          onClick={onImportBlockFile}
          className="h-7 rounded-md bg-[var(--cm-surface-muted)] hover:bg-[var(--cm-surface-hover)] border border-[var(--cm-border)] text-[var(--cm-text)] font-medium text-[11px]"
        >
          Import File
        </button>
      </div>

      {blockNames.length === 0 ? (
        <div className="py-5 text-center text-[var(--cm-text-subtle)] text-[11px] leading-relaxed">
          No blocks defined in this drawing yet. Select geometry and click New Block or import a DXF/DWG file.
        </div>
      ) : (
        <div className="space-y-1">
          {blockNames.map((name) => {
            const blk = doc.blocks[name];
            return (
              <button
                key={name}
                type="button"
                onClick={() => onInsertBlock(name)}
                className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg border border-[var(--cm-border)] hover:border-[var(--cm-accent)]/50 hover:bg-[var(--cm-surface-hover)] text-left transition-colors"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <CmBlocksIcon size={14} className="text-[var(--cm-accent)] shrink-0" />
                  <span className="truncate font-medium text-[var(--cm-text)]">{name}</span>
                </span>
                <span className="font-mono-cad text-[10px] text-[var(--cm-text-subtle)] tabular-nums shrink-0">
                  {blk?.entities?.length || 0}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const StudioActionsBody: React.FC<StudioPanelContextProps> = ({
  activeWorkspace,
  onExecuteCommand,
  onOpenCivilStudio,
  onOpenPlanProfileSplit,
  onOpenRailTool,
  onOpenPlot,
  onOpenMultiViewport,
}) => (
  <div className="p-2.5 space-y-1.5">
    {activeWorkspace === 'rail' && (
      <>
        <ActionRow icon={<CmRailIcon size={15} />} title="Cant Editor & Diagram" subtitle="Equilibrium, applied & deficiency" onClick={() => onOpenRailTool('cant_editor')} />
        <ActionRow icon={<CmRailIcon size={15} />} title="Turnout & Crossover" subtitle="Switch catalog & builder" onClick={() => onOpenRailTool('turnout_catalog')} />
        <ActionRow icon={<CmRailIcon size={15} />} title="Horizontal Regression" subtitle="Best-fit alignment & RMSE" onClick={() => onOpenRailTool('regression')} />
        <ActionRow icon={<CmRailIcon size={15} />} title="Left / Right Rail Lines" subtitle="Parallel track rails by gauge" onClick={() => onOpenRailTool('rail_lines')} />
        <ActionRow icon={<CmRailIcon size={15} />} title="Platform Edge Offset" subtitle="Clearance & coping lines" onClick={() => onOpenRailTool('platform_edge')} />
      </>
    )}

    {(activeWorkspace === 'corridor' || activeWorkspace === 'drafting') && (
      <>
        <ActionRow icon={<CmCorridorIcon size={15} />} title="Plan & Profile Split" subtitle="Synchronized horizontal & vertical" onClick={onOpenPlanProfileSplit} />
        <ActionRow icon={<CmCorridorIcon size={15} />} title="Surfaces & Volumes" subtitle="TIN terrain, contours & cut/fill" onClick={() => onOpenCivilStudio('surfaces')} />
        <ActionRow icon={<CmCorridorIcon size={15} />} title="Pipe Networks" subtitle="Storm & utility runs" onClick={() => onOpenCivilStudio('pipes')} />
        <ActionRow icon={<CmCorridorIcon size={15} />} title="DXF & LandXML Data" subtitle="Import and export engineering data" onClick={() => onOpenCivilStudio('data')} />
      </>
    )}

    {activeWorkspace === 'modeling' && (
      <>
        <ActionRow icon={<CmModel3DIcon size={15} />} title="Generate 3D Sample Site" subtitle="Terrain, corridor & solids" onClick={() => onExecuteCommand('SAMPLE_WORLD3D')} />
        <ActionRow icon={<CmModel3DIcon size={15} />} title="Toggle 3D Corridor Mesh" subtitle="Road or rail surface mesh" onClick={() => onExecuteCommand('CORRIDOR_3D')} />
        <ActionRow icon={<CmModel3DIcon size={15} />} title="3D Section Plane" subtitle="Slice solids interactively" onClick={() => onExecuteCommand('SECTIONPLANE')} />
      </>
    )}

    {activeWorkspace === 'sheets' && (
      <>
        <ActionRow icon={<CmSheetIcon size={15} />} title="Multi-Viewport Layout" subtitle="Arrange paper space views" onClick={onOpenMultiViewport} />
        <ActionRow icon={<CmPlotIcon size={15} />} title="Plot / Export PDF" subtitle="Scale & vector sheet output" onClick={onOpenPlot} />
      </>
    )}
  </div>
);

export const StudioDrawingsBody: React.FC<StudioPanelContextProps> = ({
  doc,
  tabs,
  activeTabId,
  activeLayoutId,
  onSwitchTab,
  onCloseTab,
  onSwitchLayout,
  onNewFile,
  onSaveFile,
  onSaveCmdFile,
  onOpenTemplates,
}) => (
  <div className="p-2.5 space-y-2.5 text-[11.5px]">
    <div className="grid grid-cols-2 gap-1">
      <button type="button" onClick={onNewFile} className="h-6 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] hover:bg-[var(--cm-surface-hover)] flex items-center justify-center gap-1 text-[10.5px]">
        <CmNewFileIcon size={12} /> New .dwg
      </button>
      <button type="button" onClick={onOpenTemplates} className="h-6 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] hover:bg-[var(--cm-surface-hover)] flex items-center justify-center gap-1 text-[10.5px]">
        <DwtFileIcon size={13} /> Templates
      </button>
      <button type="button" onClick={onSaveFile} className="h-6 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] hover:bg-[var(--cm-surface-hover)] flex items-center justify-center gap-1 text-[10.5px]">
        <DwgFileIcon size={13} /> Save .dwg
      </button>
      <button type="button" onClick={onSaveCmdFile} className="h-6 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] hover:bg-[var(--cm-surface-hover)] flex items-center justify-center gap-1 text-[10.5px]">
        <CmdFileIcon size={13} /> Save .cmd
      </button>
    </div>

    <div className="space-y-0.5">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--cm-text-subtle)] px-1">
        Open Drawings
      </div>
      {tabs.map((tab) => {
        const active = tab.id === activeTabId;
        return (
          <div
            key={tab.id}
            className={`flex items-center justify-between gap-1 px-1.5 py-1 rounded-md ${
              active
                ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-text)] font-semibold'
                : 'text-[var(--cm-text-muted)] hover:bg-[var(--cm-surface-hover)]'
            }`}
          >
            <button
              type="button"
              onClick={() => onSwitchTab(tab.id)}
              className="flex items-center gap-1.5 flex-1 min-w-0 text-left"
            >
              {resolveFileIcon(tab.filename, 14)}
              <span className="truncate">{tab.filename}{tab.isDirty ? ' *' : ''}</span>
            </button>
            {tabs.length > 1 && (
              <button
                type="button"
                onClick={() => onCloseTab(tab.id)}
                className="w-4 h-4 rounded flex items-center justify-center hover:bg-[var(--cm-border)]"
              >
                <CmCloseIcon size={9} />
              </button>
            )}
          </div>
        );
      })}
    </div>

    <div className="space-y-0.5 pt-1 border-t border-[var(--cm-border)]">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--cm-text-subtle)] px-1">
        Spaces & Sheets
      </div>
      {doc.layouts.map((lay) => {
        const active = lay.id === activeLayoutId;
        return (
          <button
            key={lay.id}
            type="button"
            onClick={() => onSwitchLayout(lay.id)}
            className={`w-full flex items-center gap-1.5 px-1.5 py-1 rounded-md text-left ${
              active
                ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-accent)] font-semibold'
                : 'text-[var(--cm-text-muted)] hover:bg-[var(--cm-surface-hover)]'
            }`}
          >
            <CmSheetIcon size={12} />
            <span className="truncate">{lay.name}</span>
          </button>
        );
      })}
    </div>
  </div>
);

export const StudioCommandConsoleBody: React.FC<StudioPanelContextProps> = ({
  logs,
  activePrompt,
  commandInputRef,
  onSubmitCommand,
}) => {
  const [input, setInput] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = input.trim();
    setInput('');
    onSubmitCommand(val);
  };

  return (
    <div className="flex flex-col h-full min-h-[60px] text-[11px] font-mono-cad">
      <div className="flex-1 min-h-0 overflow-y-auto cad-scroll px-2.5 py-1.5 space-y-0.5">
        {logs.length === 0 ? (
          <div className="text-[var(--cm-text-subtle)]">
            Type any command or alias (L, PL, C, M, TR, ALN, CANT) and press Enter.
          </div>
        ) : (
          logs.slice(-18).map((entry) => (
            <div
              key={entry.id}
              className={
                entry.kind === 'error'
                  ? 'text-[var(--cm-danger)]'
                  : entry.kind === 'command'
                    ? 'text-[var(--cm-text)] font-medium'
                    : 'text-[var(--cm-text-muted)]'
              }
            >
              {entry.text}
            </div>
          ))
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="h-7 px-2 border-t border-[var(--cm-border)] bg-[var(--cm-surface-muted)]/60 flex items-center gap-1.5 shrink-0"
      >
        <CmTerminalIcon size={12} className="text-[var(--cm-accent)] shrink-0" />
        <input
          ref={commandInputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={activePrompt || 'Command (L, PL, REC, C, TR, ALN, CANT)...'}
          className="flex-1 min-w-0 bg-transparent text-[11px] text-[var(--cm-text)] placeholder:text-[var(--cm-text-subtle)] focus:outline-none"
        />
        <button
          type="submit"
          className="h-5 px-2 rounded bg-[var(--cm-surface-solid)] border border-[var(--cm-border)] text-[10px] font-sans font-medium text-[var(--cm-text-muted)] hover:text-[var(--cm-text)]"
        >
          Run
        </button>
      </form>
    </div>
  );
};

export const StudioPlatformPaletteBody: React.FC<StudioPanelContextProps> = ({
  onOpenPlatformHub,
}) => (
  <div className="p-2.5 space-y-1.5">
    <ActionRow icon={<CmPlatformIcon size={15} />} title="Performance & WebGL2" subtitle="50k benchmark & worker engine" onClick={() => onOpenPlatformHub('performance')} />
    <ActionRow icon={<CmdFileIcon size={15} />} title="IndexedDB & .cmd v2" subtitle="Compressed storage & thumbnails" onClick={() => onOpenPlatformHub('storage')} />
    <ActionRow icon={<CmLayersIcon size={15} />} title="CRS / UTM / BTM & GIS" subtitle="Coordinate systems & GeoJSON" onClick={() => onOpenPlatformHub('crs')} />
    <ActionRow icon={<CmSplineIcon size={15} />} title="Clothoid Spiral & Cant" subtitle="Euler spiral & superelevation ramp" onClick={() => onOpenPlatformHub('spiral')} />
    <ActionRow icon={<CmSheetIcon size={15} />} title="LandXML & Batch Plot" subtitle="Multi-sheet plot book export" onClick={() => onOpenPlatformHub('exchange')} />
    <ActionRow icon={<CmDiffIcon size={15} />} title="Revisions & Diff" subtitle="Compare drawing snapshots" onClick={() => onOpenPlatformHub('diff')} />
    <ActionRow icon={<CmTerminalIcon size={15} />} title="Shortcuts & Macros" subtitle="Custom hotkeys & automation" onClick={() => onOpenPlatformHub('macros')} />
  </div>
);

export const StudioPanelContent: React.FC<{
  panelId: StudioPanelItemId;
  ctx: StudioPanelContextProps;
}> = ({ panelId, ctx }) => {
  switch (panelId) {
    case 'panel_properties':
      return <StudioPropertiesBody {...ctx} />;
    case 'panel_layers':
      return <StudioLayersBody {...ctx} />;
    case 'panel_blocks':
      return <StudioBlocksBody {...ctx} />;
    case 'panel_actions':
      return <StudioActionsBody {...ctx} />;
    case 'panel_drawings':
      return <StudioDrawingsBody {...ctx} />;
    case 'panel_command':
      return <StudioCommandConsoleBody {...ctx} />;
    case 'panel_platform':
      return <StudioPlatformPaletteBody {...ctx} />;
  }
};
