import React, { useMemo, useState } from 'react';
import {
  CmCloseIcon,
  CmCorridorIcon,
  CmEyeIcon,
  CmEyeOffIcon,
  CmLayersIcon,
  CmLockIcon,
  CmModel3DIcon,
  CmPlotIcon,
  CmPlusIcon,
  CmPropsIcon,
  CmRailIcon,
  CmSparkIcon,
  CmTrashIcon,
  CmUnlockIcon,
} from './StudioIcons';
import type { CadCommandId } from '../../engine/commands';
import type { DrawingDocument } from '../../engine/types';
import type { StudioWorkspaceId } from './StudioHeader';
import type { RailToolModalId } from '../RailToolsModal';

export type StudioInspectorTab = 'properties' | 'layers' | 'tools';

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

interface StudioInspectorDrawerProps {
  open: boolean;
  activeTab: StudioInspectorTab;
  onChangeTab: (tab: StudioInspectorTab) => void;
  onClose: () => void;
  doc: DrawingDocument;
  selectedIds: Set<string>;
  activeWorkspace: StudioWorkspaceId;
  onUpdateDocument: (updater: (prev: DrawingDocument) => DrawingDocument, pushHistory?: boolean) => void;
  onExecuteCommand: (cmd: CadCommandId) => void;
  onDeleteSelected: () => void;
  onOpenCivilStudio: (tab: 'objects' | 'surfaces' | 'pipes' | 'profiles' | 'assemblies' | 'data' | 'panorama') => void;
  onOpenPlanProfileSplit: () => void;
  onOpenRailTool: (tab: RailToolModalId) => void;
  onOpenPlot: () => void;
  onOpenBlocksPanel: () => void;
}

export const StudioInspectorDrawer: React.FC<StudioInspectorDrawerProps> = ({
  open,
  activeTab,
  onChangeTab,
  onClose,
  doc,
  selectedIds,
  activeWorkspace,
  onUpdateDocument,
  onExecuteCommand,
  onDeleteSelected,
  onOpenCivilStudio,
  onOpenPlanProfileSplit,
  onOpenRailTool,
  onOpenPlot,
  onOpenBlocksPanel,
}) => {
  const [newLayerName, setNewLayerName] = useState('');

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

  const entityTypeSummary = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const ent of selectedEntities) {
      counts[ent.type] = (counts[ent.type] || 0) + 1;
    }
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [selectedEntities]);

  if (!open) return null;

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
            ...(patch.color !== undefined ? { color: patch.color === 'ByLayer' ? undefined : patch.color } : {}),
            ...(patch.lineweight !== undefined ? { lineweight: patch.lineweight } : {}),
          };
        }),
      }),
      true
    );
  };

  const handleAddLayer = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newLayerName.trim();
    if (!trimmed) return;
    const palette = ['#0d9488', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#10b981', '#ec4899'];
    const color = palette[doc.layers.length % palette.length];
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
            color,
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

  const QuickActionRow = ({
    icon,
    title,
    subtitle,
    onClick,
  }: {
    icon: React.ReactNode;
    title: string;
    subtitle: string;
    onClick: () => void;
  }) => (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center gap-2.5 p-2.5 rounded-xl text-left border border-[var(--cm-border)] hover:border-[var(--cm-border-strong)] hover:bg-[var(--cm-surface-hover)] transition-colors"
    >
      <div className="w-8 h-8 rounded-lg bg-[var(--cm-accent-soft)] text-[var(--cm-accent)] flex items-center justify-center shrink-0">
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-[12px] font-semibold text-[var(--cm-text)] truncate">{title}</div>
        <div className="text-[11px] text-[var(--cm-text-subtle)] truncate">{subtitle}</div>
      </div>
    </button>
  );

  return (
    <aside
      aria-label="Inspector Drawer"
      className="fixed right-3 top-[60px] bottom-[64px] z-30 w-72 max-w-[calc(100vw-24px)] rounded-2xl cm-surface-solid flex flex-col overflow-hidden"
    >
      {/* Header + Segmented Tabs */}
      <div className="px-3 pt-2.5 pb-2 border-b border-[var(--cm-border)] shrink-0">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[12.5px] font-bold text-[var(--cm-text)]">Inspector</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector"
            className="w-6 h-6 flex items-center justify-center rounded-md text-[var(--cm-text-muted)] hover:bg-[var(--cm-surface-hover)] hover:text-[var(--cm-text)]"
          >
            <CmCloseIcon size={13} />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-0.5 p-0.5 rounded-xl bg-[var(--cm-surface-muted)] border border-[var(--cm-border)]">
          {(
            [
              { id: 'properties', label: 'Props', icon: <CmPropsIcon size={13} /> },
              { id: 'layers', label: 'Layers', icon: <CmLayersIcon size={13} /> },
              { id: 'tools', label: 'Actions', icon: <CmSparkIcon size={13} /> },
            ] as const
          ).map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onChangeTab(t.id)}
                className={`h-7 rounded-lg text-[11.5px] font-medium flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[var(--cm-surface-solid)] text-[var(--cm-text)] shadow-sm border border-[var(--cm-border)]'
                    : 'text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] border border-transparent'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 min-h-0 overflow-y-auto cad-scroll p-3 space-y-3 text-[12px]">
        {activeTab === 'properties' && (
          <>
            {selectedEntities.length === 0 ? (
              <div className="py-6 text-center space-y-2">
                <div className="text-[12.5px] font-semibold text-[var(--cm-text)]">
                  No Selection
                </div>
                <p className="text-[11.5px] text-[var(--cm-text-subtle)] leading-relaxed">
                  Select geometry on the canvas to inspect and adjust its layer, color, or lineweight.
                </p>
                <p className="text-[11px] text-[var(--cm-text-muted)] pt-1">
                  Tip: Click any blue vertex grip to pick it up and move it manually.
                </p>
                <div className="pt-3 border-t border-[var(--cm-border)] grid grid-cols-2 gap-2 text-left">
                  <div className="p-2 rounded-xl bg-[var(--cm-surface-muted)]">
                    <div className="text-[10.5px] text-[var(--cm-text-subtle)]">Entities</div>
                    <div className="font-mono-cad text-[14px] font-semibold tabular-nums text-[var(--cm-text)]">
                      {doc.entities.length}
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-[var(--cm-surface-muted)]">
                    <div className="text-[10.5px] text-[var(--cm-text-subtle)]">Layers</div>
                    <div className="font-mono-cad text-[14px] font-semibold tabular-nums text-[var(--cm-text)]">
                      {doc.layers.length}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between pb-2 border-b border-[var(--cm-border)]">
                  <div>
                    <div className="font-semibold text-[var(--cm-text)] tabular-nums">
                      {selectedEntities.length} {selectedEntities.length === 1 ? 'Object' : 'Objects'}
                    </div>
                    <div className="text-[11px] text-[var(--cm-text-subtle)]">
                      {entityTypeSummary.map(([t, n]) => `${n} ${t}`).join(', ')}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onDeleteSelected}
                    title="Delete selected objects"
                    className="w-7 h-7 flex items-center justify-center rounded-lg text-[var(--cm-danger)] hover:bg-[var(--cm-surface-hover)] transition-colors"
                  >
                    <CmTrashIcon size={14} />
                  </button>
                </div>

                {/* Layer Assignment */}
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[var(--cm-text-muted)]">Layer</label>
                  <select
                    value={commonLayerId}
                    onChange={(e) => {
                      if (e.target.value !== '__mixed__') {
                        updateSelected({ layerId: e.target.value });
                      }
                    }}
                    className="w-full h-8 px-2 rounded-lg bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] text-[12px] text-[var(--cm-text)] focus:outline-none focus:border-[var(--cm-accent)]"
                  >
                    {commonLayerId === '__mixed__' && <option value="__mixed__">Mixed Layers</option>}
                    {doc.layers.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Color Swatches */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-[var(--cm-text-muted)]">Stroke Color</span>
                    <span className="font-mono-cad text-[10.5px] text-[var(--cm-text-subtle)]">
                      {commonColor === '__mixed__' ? 'Mixed' : commonColor}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {COLOR_SWATCHES.map((swatch) => {
                      const active = commonColor === swatch;
                      if (swatch === 'ByLayer') {
                        return (
                          <button
                            key={swatch}
                            type="button"
                            onClick={() => updateSelected({ color: 'ByLayer' })}
                            className={`h-6 px-2 rounded-md text-[10.5px] font-medium border transition-colors ${
                              active
                                ? 'border-[var(--cm-accent)] bg-[var(--cm-accent-soft)] text-[var(--cm-accent)]'
                                : 'border-[var(--cm-border)] bg-[var(--cm-surface-muted)] text-[var(--cm-text-muted)] hover:text-[var(--cm-text)]'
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
                          className={`w-6 h-6 rounded-md border transition-transform ${
                            active
                              ? 'border-[var(--cm-accent)] ring-2 ring-[var(--cm-accent)]/40 scale-105'
                              : 'border-black/20 hover:scale-105'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Lineweight */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-medium text-[var(--cm-text-muted)]">Lineweight (mm)</span>
                  <div className="grid grid-cols-4 gap-1">
                    {LINEWEIGHTS.map((lw) => {
                      const active = commonLineweight === lw;
                      return (
                        <button
                          key={lw}
                          type="button"
                          onClick={() => updateSelected({ lineweight: lw })}
                          className={`h-7 rounded-lg font-mono-cad text-[11px] tabular-nums border transition-colors ${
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

                {/* Quick Transform Actions */}
                <div className="pt-2 border-t border-[var(--cm-border)] space-y-1.5">
                  <span className="text-[11px] font-medium text-[var(--cm-text-muted)]">Transform</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['MOVE', 'COPY', 'ROTATE', 'MIRROR', 'SCALE', 'OFFSET'] as CadCommandId[]).map((cmd) => (
                      <button
                        key={cmd}
                        type="button"
                        onClick={() => onExecuteCommand(cmd)}
                        className="h-7 rounded-lg bg-[var(--cm-surface-muted)] hover:bg-[var(--cm-surface-hover)] border border-[var(--cm-border)] text-[11px] font-medium text-[var(--cm-text)] transition-colors"
                      >
                        {cmd[0] + cmd.slice(1).toLowerCase()}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </>
        )}

        {activeTab === 'layers' && (
          <>
            <form onSubmit={handleAddLayer} className="flex gap-1.5">
              <input
                type="text"
                value={newLayerName}
                onChange={(e) => setNewLayerName(e.target.value)}
                placeholder="New layer name..."
                className="flex-1 min-w-0 h-8 px-2.5 rounded-lg bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] text-[12px] text-[var(--cm-text)] placeholder:text-[var(--cm-text-subtle)] focus:outline-none focus:border-[var(--cm-accent)]"
              />
              <button
                type="submit"
                title="Add Layer"
                className="w-8 h-8 rounded-lg bg-[var(--cm-accent)] hover:bg-[var(--cm-accent-hover)] text-[var(--cm-accent-fg)] flex items-center justify-center shrink-0 transition-colors"
              >
                <CmPlusIcon size={15} />
              </button>
            </form>

            <div className="space-y-1">
              {doc.layers.map((layer) => {
                const isActive = layer.id === doc.activeLayerId;
                return (
                  <div
                    key={layer.id}
                    className={`flex items-center gap-2 px-2 py-1.5 rounded-xl border transition-colors ${
                      isActive
                        ? 'bg-[var(--cm-accent-soft)] border-[var(--cm-accent)]/40'
                        : 'border-transparent hover:bg-[var(--cm-surface-hover)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onUpdateDocument((prev) => ({ ...prev, activeLayerId: layer.id }), false)}
                      className="flex items-center gap-2 flex-1 min-w-0 text-left"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/20"
                        style={{ backgroundColor: layer.color || '#0d9488' }}
                      />
                      <span className={`truncate text-[12px] ${isActive ? 'font-semibold text-[var(--cm-text)]' : 'text-[var(--cm-text-muted)]'}`}>
                        {layer.name}
                      </span>
                    </button>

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
                      className="w-6 h-6 flex items-center justify-center rounded-md text-[var(--cm-text-muted)] hover:text-[var(--cm-text)]"
                    >
                      {layer.visible ? <CmEyeIcon size={14} /> : <CmEyeOffIcon size={14} className="opacity-45" />}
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
                      className="w-6 h-6 flex items-center justify-center rounded-md text-[var(--cm-text-muted)] hover:text-[var(--cm-text)]"
                    >
                      {layer.locked ? <CmLockIcon size={14} className="text-[var(--cm-accent)]" /> : <CmUnlockIcon size={14} className="opacity-45" />}
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {activeTab === 'tools' && (
          <div className="space-y-2">
            {activeWorkspace === 'rail' && (
              <>
                <QuickActionRow
                  icon={<CmRailIcon size={16} />}
                  title="Cant Tabular Editor"
                  subtitle="Equilibrium cant, applied & deficiency"
                  onClick={() => onOpenRailTool('cant_editor')}
                />
                <QuickActionRow
                  icon={<CmRailIcon size={16} />}
                  title="Turnout & Crossover"
                  subtitle="Switch catalog and geometry builder"
                  onClick={() => onOpenRailTool('turnout_catalog')}
                />
                <QuickActionRow
                  icon={<CmRailIcon size={16} />}
                  title="Horizontal Regression"
                  subtitle="Best-fit alignment & residual RMSE"
                  onClick={() => onOpenRailTool('regression')}
                />
                <QuickActionRow
                  icon={<CmRailIcon size={16} />}
                  title="Left / Right Rail Lines"
                  subtitle="Parallel track rails by gauge preset"
                  onClick={() => onOpenRailTool('rail_lines')}
                />
                <QuickActionRow
                  icon={<CmRailIcon size={16} />}
                  title="Platform Edge Offset"
                  subtitle="Coping & tactile safety clearances"
                  onClick={() => onOpenRailTool('platform_edge')}
                />
              </>
            )}

            {(activeWorkspace === 'corridor' || activeWorkspace === 'drafting') && (
              <>
                <QuickActionRow
                  icon={<CmCorridorIcon size={16} />}
                  title="Plan & Profile Split"
                  subtitle="Synchronized horizontal & vertical view"
                  onClick={onOpenPlanProfileSplit}
                />
                <QuickActionRow
                  icon={<CmCorridorIcon size={16} />}
                  title="Surfaces & Volumes"
                  subtitle="TIN terrain, contours & cut/fill"
                  onClick={() => onOpenCivilStudio('surfaces')}
                />
                <QuickActionRow
                  icon={<CmCorridorIcon size={16} />}
                  title="Pipe Networks"
                  subtitle="Storm & utility runs in plan/profile"
                  onClick={() => onOpenCivilStudio('pipes')}
                />
                <QuickActionRow
                  icon={<CmCorridorIcon size={16} />}
                  title="DXF & LandXML Exchange"
                  subtitle="Import and export engineering data"
                  onClick={() => onOpenCivilStudio('data')}
                />
              </>
            )}

            {activeWorkspace === 'modeling' && (
              <>
                <QuickActionRow
                  icon={<CmModel3DIcon size={16} />}
                  title="Generate 3D Sample Site"
                  subtitle="Terrain, corridor & structural solids"
                  onClick={() => onExecuteCommand('SAMPLE_WORLD3D')}
                />
                <QuickActionRow
                  icon={<CmModel3DIcon size={16} />}
                  title="Toggle 3D Corridor Mesh"
                  subtitle="Build road or rail surface mesh"
                  onClick={() => onExecuteCommand('CORRIDOR_3D')}
                />
                <QuickActionRow
                  icon={<CmModel3DIcon size={16} />}
                  title="3D Section Plane"
                  subtitle="Slice solid models interactively"
                  onClick={() => onExecuteCommand('SECTIONPLANE')}
                />
              </>
            )}

            {activeWorkspace === 'sheets' && (
              <QuickActionRow
                icon={<CmPlotIcon size={16} />}
                title="Plot / Export PDF"
                subtitle="Configure sheet scale and print layout"
                onClick={onOpenPlot}
              />
            )}

            <div className="pt-2 border-t border-[var(--cm-border)] space-y-2">
              <QuickActionRow
                icon={<CmLayersIcon size={16} />}
                title="Block Library"
                subtitle="Insert reusable symbols and assemblies"
                onClick={onOpenBlocksPanel}
              />
              <QuickActionRow
                icon={<CmPlotIcon size={16} />}
                title="Plot Sheet"
                subtitle="Print or save vector PDF"
                onClick={onOpenPlot}
              />
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
