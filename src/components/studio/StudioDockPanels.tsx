import React, { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { CmdFileIcon, DwgFileIcon, DwtFileIcon, resolveFileIcon } from './StudioFileIcons';
import {
  CmAnnotateIcon,
  CmArcIcon,
  CmAreaIcon,
  CmBlocksIcon,
  CmChevronDownIcon,
  CmCircleIcon,
  CmCloseIcon,
  CmCopyIcon,
  CmCorridorIcon,
  CmDiffIcon,
  CmEyeIcon,
  CmEyeOffIcon,
  CmFilletIcon,
  CmHatchIcon,
  CmLayersIcon,
  CmLeaderIcon,
  CmLineIcon,
  CmLockIcon,
  CmMeasureIcon,
  CmMirrorIcon,
  CmModel3DIcon,
  CmMoveIcon,
  CmNewFileIcon,
  CmOffsetIcon,
  CmOpenFileIcon,
  CmPlatformIcon,
  CmPlotIcon,
  CmPlusIcon,
  CmPolylineIcon,
  CmPrefsIcon,
  CmRailIcon,
  CmRectIcon,
  CmRotateIcon,
  CmScaleIcon,
  CmSearchIcon,
  CmSheetIcon,
  CmSplineIcon,
  CmTableIcon,
  CmTerminalIcon,
  CmTextIcon,
  CmTrashIcon,
  CmTrimIcon,
  CmUnlockIcon,
} from './StudioIcons';
import type { CadCommandId } from '../../engine/commands';
import type { DrawingDocument } from '../../engine/types';
import type { StudioDrawingTab, StudioWorkspaceId } from './StudioHeader';
import type { RailToolModalId } from '../RailToolsModal';
import type { PlatformHubTab } from './StudioPlatformHub';
import {
  getActiveAccordionItem,
  isSectionExpanded,
  loadStudioAccordionState,
  saveStudioAccordionState,
  setAccordionSections,
  toggleAccordionSection,
  toggleActiveAccordionItem,
  type StudioAccordionState,
} from '../../engine/studioAccordions';
import {
  StudioAttributesPanelBody,
  StudioCivil3DEngineeringPanelBody,
  StudioDimStylePanelBody,
  StudioDrawingSettingsPanelBody,
  StudioDynamicBlocksPanelBody,
  StudioGroupsPanelBody,
  StudioHatchPanelBody,
  StudioPointStylePanelBody,
  StudioPrintManagerPanelBody,
  StudioTextStylePanelBody,
  StudioXrefsPanelBody,
} from './StudioExtendedPanels';

let cachedAccordionState: StudioAccordionState | null = null;
const accordionListeners = new Set<(next: StudioAccordionState) => void>();

function getSharedAccordionState(): StudioAccordionState {
  if (!cachedAccordionState) {
    cachedAccordionState = loadStudioAccordionState();
  }
  return cachedAccordionState;
}

function updateSharedAccordionState(
  updater: (prev: StudioAccordionState) => StudioAccordionState
): void {
  const next = updater(getSharedAccordionState());
  cachedAccordionState = next;
  saveStudioAccordionState(next);
  accordionListeners.forEach((fn) => fn(next));
}

function useStudioAccordions() {
  const [state, setState] = useState<StudioAccordionState>(() => getSharedAccordionState());

  useEffect(() => {
    const onChange = (next: StudioAccordionState) => setState(next);
    accordionListeners.add(onChange);
    return () => {
      accordionListeners.delete(onChange);
    };
  }, []);

  const isOpen = useCallback(
    (key: string, fallback = true) => isSectionExpanded(state, key, fallback),
    [state]
  );

  const toggleSection = useCallback((key: string, fallback = true) => {
    updateSharedAccordionState((prev) => toggleAccordionSection(prev, key, fallback));
  }, []);

  const setMany = useCallback((keys: string[], expanded: boolean) => {
    updateSharedAccordionState((prev) => setAccordionSections(prev, keys, expanded));
  }, []);

  const getActive = useCallback(
    (groupKey: string, fallback = '') => getActiveAccordionItem(state, groupKey, fallback),
    [state]
  );

  const toggleActive = useCallback((groupKey: string, itemKey: string) => {
    updateSharedAccordionState((prev) => toggleActiveAccordionItem(prev, groupKey, itemKey));
  }, []);

  return { isOpen, toggleSection, setMany, getActive, toggleActive };
}

const AccordionSection: React.FC<{
  title: string;
  expanded: boolean;
  onToggle: () => void;
  icon?: React.ReactNode;
  badge?: number | string;
  accent?: boolean;
  children: React.ReactNode;
}> = ({ title, expanded, onToggle, icon, badge, accent = false, children }) => {
  const regionId = useId();
  return (
    <div className="rounded-md border border-[var(--cm-border)] overflow-hidden bg-[var(--cm-surface-muted)]">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        aria-controls={regionId}
        className="w-full h-7 px-2 flex items-center justify-between gap-2 text-left text-[11px] font-semibold tracking-tight hover:bg-[var(--cm-surface-hover)] transition-colors select-none"
      >
        <span className="flex items-center gap-1.5 min-w-0">
          {icon && <span className="text-[var(--cm-cyan)] shrink-0">{icon}</span>}
          <span
            className={`truncate ${
              accent ? 'text-[var(--cm-cyan)]' : 'text-[var(--cm-text)]'
            }`}
          >
            {title}
          </span>
        </span>
        <span className="flex items-center gap-1.5 shrink-0">
          {badge !== undefined && (
            <span className="font-mono-cad text-[10px] font-medium tabular-nums text-[var(--cm-text-subtle)]">
              {badge}
            </span>
          )}
          <span
            className="cad-chevron-rot inline-flex text-[var(--cm-text-subtle)]"
            data-open={expanded ? 'true' : 'false'}
          >
            <CmChevronDownIcon size={11} />
          </span>
        </span>
      </button>

      <div
        id={regionId}
        role="region"
        aria-label={title}
        data-open={expanded ? 'true' : 'false'}
        aria-hidden={!expanded}
        className={`cad-collapse-grid ${expanded ? '' : 'pointer-events-none'}`}
      >
        <div className="cad-collapse-inner">
          <div className="p-2 border-t border-[var(--cm-border)] bg-[var(--cm-surface-solid)]">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
};

export type StudioPanelItemId =
  | 'panel_properties'
  | 'panel_layers'
  | 'panel_blocks'
  | 'panel_groups'
  | 'panel_xrefs'
  | 'panel_textstyle'
  | 'panel_dimstyle'
  | 'panel_pointstyle'
  | 'panel_hatch'
  | 'panel_drawing_settings'
  | 'panel_print_manager'
  | 'panel_civil_3d'
  | 'panel_attributes'
  | 'panel_dynamic_blocks'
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
  onSelectEntities?: (ids: string[]) => void;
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
  const { isOpen, toggleSection, setMany } = useStudioAccordions();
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
    const units = doc.settings?.units || 'm';
    const emptyKeys = ['prop.general', 'prop.drawing_info'];
    const allOpen = emptyKeys.every((k) => isOpen(k, true));
    return (
      <div className="p-2 space-y-1.5 text-[11.5px]">
        <div className="px-2 py-1 rounded bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] text-[var(--cm-text-muted)] flex items-center justify-between gap-2">
          <span>No Selection</span>
          <button
            type="button"
            onClick={() => setMany(emptyKeys, !allOpen)}
            className="text-[10px] font-medium text-[var(--cm-cyan)] hover:underline whitespace-nowrap"
          >
            {allOpen ? 'Collapse all' : 'Expand all'}
          </button>
        </div>

        <AccordionSection
          title="General"
          accent
          expanded={isOpen('prop.general', true)}
          onToggle={() => toggleSection('prop.general', true)}
        >
          <div className="divide-y divide-[var(--cm-border)]/70">
            <div className="py-1 flex items-center justify-between gap-2">
              <span className="text-[var(--cm-text-subtle)]">Active Layer</span>
              <span className="text-[var(--cm-text)] truncate max-w-[130px]">
                {doc.layers.find((l) => l.id === doc.activeLayerId)?.name || '0'}
              </span>
            </div>
            <div className="py-1 flex items-center justify-between gap-2">
              <span className="text-[var(--cm-text-subtle)]">Units</span>
              <span className="font-mono-cad text-[var(--cm-text)]">{units}</span>
            </div>
            <div className="py-1 flex items-center justify-between gap-2">
              <span className="text-[var(--cm-text-subtle)]">File</span>
              <span className="text-[var(--cm-text)] truncate max-w-[130px]">
                {doc.metadata.filename}
              </span>
            </div>
          </div>
        </AccordionSection>

        <AccordionSection
          title="Drawing Info"
          accent
          badge={doc.entities.length}
          expanded={isOpen('prop.drawing_info', true)}
          onToggle={() => toggleSection('prop.drawing_info', true)}
        >
          <div className="grid grid-cols-2 gap-1.5">
            <div className="p-2 rounded-md border border-[var(--cm-border)] bg-[var(--cm-surface-muted)]">
              <div className="text-[10px] text-[var(--cm-text-subtle)]">Entities</div>
              <div className="font-mono-cad text-[13px] font-semibold tabular-nums text-[var(--cm-text)]">
                {doc.entities.length}
              </div>
            </div>
            <div className="p-2 rounded-md border border-[var(--cm-border)] bg-[var(--cm-surface-muted)]">
              <div className="text-[10px] text-[var(--cm-text-subtle)]">Layers</div>
              <div className="font-mono-cad text-[13px] font-semibold tabular-nums text-[var(--cm-text)]">
                {doc.layers.length}
              </div>
            </div>
            <div className="p-2 rounded-md border border-[var(--cm-border)] bg-[var(--cm-surface-muted)]">
              <div className="text-[10px] text-[var(--cm-text-subtle)]">Blocks</div>
              <div className="font-mono-cad text-[13px] font-semibold tabular-nums text-[var(--cm-text)]">
                {Object.keys(doc.blocks || {}).length}
              </div>
            </div>
            <div className="p-2 rounded-md border border-[var(--cm-border)] bg-[var(--cm-surface-muted)]">
              <div className="text-[10px] text-[var(--cm-text-subtle)]">Layouts</div>
              <div className="font-mono-cad text-[13px] font-semibold tabular-nums text-[var(--cm-text)]">
                {doc.layouts.length}
              </div>
            </div>
          </div>
        </AccordionSection>
      </div>
    );
  }

  const selKeys = ['prop.selection_layer', 'prop.appearance', 'prop.transform'];
  const allSelOpen = selKeys.every((k) => isOpen(k, k !== 'prop.transform'));

  return (
    <div className="p-2 space-y-1.5 text-[11.5px]">
      <div className="flex items-center justify-between px-2 py-1.5 rounded-md border border-[var(--cm-border)] bg-[var(--cm-surface-muted)]">
        <div className="min-w-0">
          <div className="font-semibold text-[var(--cm-text)] tabular-nums">
            {selectedEntities.length} {selectedEntities.length === 1 ? 'Object' : 'Objects'}
          </div>
          <div className="text-[10.5px] text-[var(--cm-text-subtle)] truncate">
            {summary.map(([t, n]) => `${n} ${t}`).join(', ')}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setMany(selKeys, !allSelOpen)}
            className="text-[10px] font-medium text-[var(--cm-cyan)] hover:underline whitespace-nowrap"
          >
            {allSelOpen ? 'Collapse' : 'Expand'}
          </button>
          <button
            type="button"
            onClick={onDeleteSelected}
            title="Delete selected objects"
            className="w-6 h-6 flex items-center justify-center rounded-md text-[var(--cm-danger)] hover:bg-[var(--cm-surface-hover)]"
          >
            <CmTrashIcon size={13} />
          </button>
        </div>
      </div>

      <AccordionSection
        title="Layer"
        accent
        expanded={isOpen('prop.selection_layer', true)}
        onToggle={() => toggleSection('prop.selection_layer', true)}
      >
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
      </AccordionSection>

      <AccordionSection
        title="Appearance"
        accent
        expanded={isOpen('prop.appearance', true)}
        onToggle={() => toggleSection('prop.appearance', true)}
      >
        <div className="space-y-2">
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
        </div>
      </AccordionSection>

      <AccordionSection
        title="Quick Transform"
        accent
        expanded={isOpen('prop.transform', false)}
        onToggle={() => toggleSection('prop.transform', false)}
      >
        <div className="grid grid-cols-3 gap-1">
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
      </AccordionSection>
    </div>
  );
};

export const StudioLayersBody: React.FC<StudioPanelContextProps> = ({
  doc,
  onUpdateDocument,
}) => {
  const [newLayerName, setNewLayerName] = useState('');
  const { isOpen, toggleSection } = useStudioAccordions();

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
    <div className="p-2 space-y-1.5 text-[11.5px]">
      <AccordionSection
        title="Create Layer"
        expanded={isOpen('layers.create', true)}
        onToggle={() => toggleSection('layers.create', true)}
      >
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
      </AccordionSection>

      <AccordionSection
        title="Drawing Layers"
        accent
        badge={doc.layers.length}
        expanded={isOpen('layers.list', true)}
        onToggle={() => toggleSection('layers.list', true)}
      >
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
      </AccordionSection>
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
  const { isOpen, toggleSection } = useStudioAccordions();

  return (
    <div className="p-2 space-y-1.5 text-[11.5px]">
      <AccordionSection
        title="Block Actions"
        expanded={isOpen('blocks.actions', true)}
        onToggle={() => toggleSection('blocks.actions', true)}
      >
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
      </AccordionSection>

      <AccordionSection
        title="Drawing Blocks"
        accent
        badge={blockNames.length}
        expanded={isOpen('blocks.list', true)}
        onToggle={() => toggleSection('blocks.list', true)}
      >
        {blockNames.length === 0 ? (
          <div className="py-4 text-center text-[var(--cm-text-subtle)] text-[11px] leading-relaxed">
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
      </AccordionSection>
    </div>
  );
};

export const StudioActionsBody: React.FC<StudioPanelContextProps> = ({
  onExecuteCommand,
  onOpenCivilStudio,
  onOpenPlanProfileSplit,
  onOpenRailTool,
  onOpenPlot,
  onOpenMultiViewport,
}) => {
  const [query, setQuery] = useState('');
  const { getActive, toggleActive } = useStudioAccordions();
  const openCat = getActive('tool_palette', 'draw');

  const categories: Array<{
    id: string;
    label: string;
    icon: React.ReactNode;
    items: Array<{ id: string; label: string; hint?: string; onClick: () => void }>;
  }> = [
    {
      id: 'draw',
      label: 'Draw',
      icon: <CmLineIcon size={14} />,
      items: [
        { id: 'tp-l', label: 'Line', hint: 'L', onClick: () => onExecuteCommand('LINE') },
        { id: 'tp-pl', label: 'Polyline', hint: 'PL', onClick: () => onExecuteCommand('PLINE') },
        { id: 'tp-rec', label: 'Rectangle', hint: 'REC', onClick: () => onExecuteCommand('RECTANG') },
        { id: 'tp-c', label: 'Circle', hint: 'C', onClick: () => onExecuteCommand('CIRCLE') },
        { id: 'tp-a', label: 'Arc', hint: 'A', onClick: () => onExecuteCommand('ARC') },
        { id: 'tp-spl', label: 'Spline', hint: 'SPL', onClick: () => onExecuteCommand('SPLINE') },
      ],
    },
    {
      id: 'modify',
      label: 'Modify',
      icon: <CmMoveIcon size={14} />,
      items: [
        { id: 'tp-mv', label: 'Move', hint: 'M', onClick: () => onExecuteCommand('MOVE') },
        { id: 'tp-co', label: 'Copy', hint: 'CO', onClick: () => onExecuteCommand('COPY') },
        { id: 'tp-ro', label: 'Rotate', hint: 'RO', onClick: () => onExecuteCommand('ROTATE') },
        { id: 'tp-mi', label: 'Mirror', hint: 'MI', onClick: () => onExecuteCommand('MIRROR') },
        { id: 'tp-sc', label: 'Scale', hint: 'SC', onClick: () => onExecuteCommand('SCALE') },
        { id: 'tp-tr', label: 'Trim', hint: 'TR', onClick: () => onExecuteCommand('TRIM') },
        { id: 'tp-off', label: 'Offset', hint: 'O', onClick: () => onExecuteCommand('OFFSET') },
        { id: 'tp-fil', label: 'Fillet', hint: 'F', onClick: () => onExecuteCommand('FILLET') },
      ],
    },
    {
      id: 'dimension',
      label: 'Dimension',
      icon: <CmAnnotateIcon size={14} />,
      items: [
        { id: 'tp-dli', label: 'Linear Dim', hint: 'DLI', onClick: () => onExecuteCommand('DIMLINEAR') },
        { id: 'tp-dal', label: 'Aligned Dim', hint: 'DAL', onClick: () => onExecuteCommand('DIMALIGNED') },
        { id: 'tp-dra', label: 'Radius Dim', hint: 'DRA', onClick: () => onExecuteCommand('DIMRADIUS') },
        { id: 'tp-dan', label: 'Angular Dim', hint: 'DAN', onClick: () => onExecuteCommand('DIMANGULAR') },
      ],
    },
    {
      id: 'annotation',
      label: 'Annotation',
      icon: <CmTextIcon size={14} />,
      items: [
        { id: 'tp-dt', label: 'Single Text', hint: 'DT', onClick: () => onExecuteCommand('TEXT') },
        { id: 'tp-mt', label: 'MText', hint: 'MT', onClick: () => onExecuteCommand('MTEXT') },
        { id: 'tp-mld', label: 'Multileader', hint: 'MLD', onClick: () => onExecuteCommand('MLEADER') },
        { id: 'tp-tb', label: 'Table', hint: 'TB', onClick: () => onExecuteCommand('TABLE') },
      ],
    },
    {
      id: 'hatch',
      label: 'Hatch',
      icon: <CmHatchIcon size={14} />,
      items: [
        { id: 'tp-h', label: 'Hatch Fill', hint: 'H', onClick: () => onExecuteCommand('HATCH') },
        { id: 'tp-rev', label: 'Revision Cloud', onClick: () => onExecuteCommand('REVCLOUD') },
      ],
    },
    {
      id: 'measure',
      label: 'Measure',
      icon: <CmMeasureIcon size={14} />,
      items: [
        { id: 'tp-di', label: 'Distance', hint: 'DI', onClick: () => onExecuteCommand('DIST') },
        { id: 'tp-aa', label: 'Area & Perimeter', hint: 'AA', onClick: () => onExecuteCommand('AREA') },
        { id: 'tp-ang', label: 'Angle', onClick: () => onExecuteCommand('MEASUREANGLE') },
        { id: 'tp-rad', label: 'Radius / Dia', onClick: () => onExecuteCommand('MEASURERADIUS') },
      ],
    },
    {
      id: 'engineering',
      label: 'Engineering',
      icon: <CmRailIcon size={14} />,
      items: [
        { id: 'tp-cant', label: 'Cant Editor', onClick: () => onOpenRailTool('cant_editor') },
        { id: 'tp-turn', label: 'Turnout Catalog', onClick: () => onOpenRailTool('turnout_catalog') },
        { id: 'tp-reg', label: 'Track Regression', onClick: () => onOpenRailTool('regression') },
        { id: 'tp-split', label: 'Plan & Profile', onClick: onOpenPlanProfileSplit },
        { id: 'tp-surf', label: 'Surfaces & Volumes', onClick: () => onOpenCivilStudio('surfaces') },
        { id: 'tp-3d', label: '3D Sample Site', onClick: () => onExecuteCommand('SAMPLE_WORLD3D') },
        { id: 'tp-mvp', label: 'Multi-Viewport', onClick: onOpenMultiViewport },
        { id: 'tp-plot', label: 'Plot / PDF', onClick: onOpenPlot },
      ],
    },
  ];

  const q = query.trim().toLowerCase();

  return (
    <div className="p-2 space-y-1.5 text-[11.5px]">
      <div className="relative">
        <CmSearchIcon
          size={12}
          className="absolute left-2 top-1/2 -translate-y-1/2 text-[var(--cm-text-subtle)] pointer-events-none"
        />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search tools..."
          className="w-full h-7 pl-7 pr-2 rounded-md bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] text-[11.5px] text-[var(--cm-text)] placeholder:text-[var(--cm-text-subtle)] focus:outline-none focus:border-[var(--cm-accent)]"
        />
      </div>

      <div className="space-y-1">
        {categories.map((cat) => {
          const items = q
            ? cat.items.filter(
                (i) =>
                  i.label.toLowerCase().includes(q) ||
                  (i.hint || '').toLowerCase().includes(q) ||
                  cat.label.toLowerCase().includes(q)
              )
            : cat.items;
          if (q && items.length === 0) return null;
          const expanded = Boolean(q) || openCat === cat.id;

          return (
            <AccordionSection
              key={cat.id}
              title={cat.label}
              icon={cat.icon}
              badge={items.length}
              expanded={expanded}
              onToggle={() => toggleActive('tool_palette', cat.id)}
            >
              <div className="grid grid-cols-2 gap-1">
                {items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onClick}
                    title={item.hint ? `${item.label} (${item.hint})` : item.label}
                    className="h-6 px-1.5 rounded text-left text-[10.5px] text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-accent-soft)] border border-transparent hover:border-[var(--cm-accent)]/40 transition-colors truncate"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </AccordionSection>
          );
        })}
      </div>
    </div>
  );
};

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
  onExecuteCommand,
}) => {
  const { isOpen, toggleSection } = useStudioAccordions();

  return (
    <div className="p-2 space-y-1.5 text-[11.5px]">
      <AccordionSection
        title="Quick Actions"
        expanded={isOpen('drawings.actions', true)}
        onToggle={() => toggleSection('drawings.actions', true)}
      >
        <div className="space-y-0.5">
          <button
            type="button"
            onClick={onNewFile}
            className="w-full h-7 px-2 rounded-md flex items-center gap-2 text-left text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors"
          >
            <CmNewFileIcon size={14} className="text-[var(--cm-cyan)] shrink-0" />
            <span className="truncate">New Project (.dwg)</span>
          </button>
          <button
            type="button"
            onClick={() => onExecuteCommand('OPEN')}
            className="w-full h-7 px-2 rounded-md flex items-center gap-2 text-left text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors"
          >
            <CmOpenFileIcon size={14} className="text-[var(--cm-cyan)] shrink-0" />
            <span className="truncate">Open Project</span>
          </button>
          <button
            type="button"
            onClick={onOpenTemplates}
            className="w-full h-7 px-2 rounded-md flex items-center gap-2 text-left text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors"
          >
            <DwtFileIcon size={14} className="shrink-0" />
            <span className="truncate">Templates</span>
          </button>
          <div className="grid grid-cols-2 gap-1 pt-1">
            <button
              type="button"
              onClick={onSaveFile}
              className="h-6 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] hover:bg-[var(--cm-surface-hover)] flex items-center justify-center gap-1 text-[10.5px]"
            >
              <DwgFileIcon size={12} /> Save .dwg
            </button>
            <button
              type="button"
              onClick={onSaveCmdFile}
              className="h-6 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] hover:bg-[var(--cm-surface-hover)] flex items-center justify-center gap-1 text-[10.5px]"
            >
              <CmdFileIcon size={12} /> Save .cmd
            </button>
          </div>
        </div>
      </AccordionSection>

      <AccordionSection
        title="Open Drawings"
        accent
        badge={tabs.length}
        expanded={isOpen('drawings.tabs', true)}
        onToggle={() => toggleSection('drawings.tabs', true)}
      >
        <div className="space-y-0.5">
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
                  {resolveFileIcon(tab.filename, 13)}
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
      </AccordionSection>

      <AccordionSection
        title="Spaces & Sheets"
        accent
        badge={doc.layouts.length}
        expanded={isOpen('drawings.layouts', true)}
        onToggle={() => toggleSection('drawings.layouts', true)}
      >
        <div className="space-y-0.5">
          {doc.layouts.map((lay) => {
            const active = lay.id === activeLayoutId;
            return (
              <button
                key={lay.id}
                type="button"
                onClick={() => onSwitchLayout(lay.id)}
                className={`w-full flex items-center gap-1.5 px-1.5 py-1 rounded-md text-left ${
                  active
                    ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-cyan)] font-semibold'
                    : 'text-[var(--cm-text-muted)] hover:bg-[var(--cm-surface-hover)]'
                }`}
              >
                <CmSheetIcon size={12} />
                <span className="truncate">{lay.name}</span>
              </button>
            );
          })}
        </div>
      </AccordionSection>
    </div>
  );
};

const FAVORITE_COMMANDS: Array<{ label: string; cmd: string }> = [
  { label: 'Line (L)', cmd: 'L' },
  { label: 'Polyline (PL)', cmd: 'PL' },
  { label: 'Circle (C)', cmd: 'C' },
  { label: 'Zoom Extents', cmd: 'ZE' },
  { label: 'Distance (DI)', cmd: 'DI' },
  { label: 'Area (AA)', cmd: 'AA' },
];

export const StudioCommandConsoleBody: React.FC<StudioPanelContextProps> = ({
  logs,
  activePrompt,
  commandInputRef,
  onSubmitCommand,
}) => {
  const [input, setInput] = useState('');
  const [sideTab, setSideTab] = useState<'history' | 'favorites'>('history');
  const [sideWidth, setSideWidth] = useState<number>(() => {
    try {
      const saved = Number(window.localStorage.getItem('cadmaster_console_rail_w_v1'));
      return Number.isFinite(saved) && saved >= 72 && saved <= 220 ? saved : 98;
    } catch {
      return 98;
    }
  });

  const handleSideResize = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startW = sideWidth;
    const prevSelect = document.body.style.userSelect;
    document.body.style.userSelect = 'none';
    const onMove = (ev: PointerEvent) => {
      const next = Math.max(72, Math.min(220, Math.round(startW + (ev.clientX - startX))));
      setSideWidth(next);
      try {
        window.localStorage.setItem('cadmaster_console_rail_w_v1', String(next));
      } catch {
        // ignore
      }
    };
    const onUp = () => {
      document.body.style.userSelect = prevSelect;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = input.trim();
    setInput('');
    onSubmitCommand(val);
  };

  return (
    <div className="flex flex-col h-full min-h-[76px] text-[11px] font-mono-cad bg-[var(--cm-surface-muted)]">
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Left History / Favorites Rail */}
        <div
          style={{ width: sideWidth }}
          className="hidden sm:flex flex-col gap-0.5 p-1 border-r border-[var(--cm-border)] bg-[var(--cm-surface-solid)] shrink-0 font-sans"
        >
          <button
            type="button"
            onClick={() => setSideTab('history')}
            className={`h-6 px-2 rounded text-left text-[11px] font-medium transition-colors truncate ${
              sideTab === 'history'
                ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-cyan)]'
                : 'text-[var(--cm-text-muted)] hover:bg-[var(--cm-surface-hover)]'
            }`}
          >
            History
          </button>
          <button
            type="button"
            onClick={() => setSideTab('favorites')}
            className={`h-6 px-2 rounded text-left text-[11px] font-medium transition-colors truncate ${
              sideTab === 'favorites'
                ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-cyan)]'
                : 'text-[var(--cm-text-muted)] hover:bg-[var(--cm-surface-hover)]'
            }`}
          >
            Favorites
          </button>
        </div>
        <div
          role="separator"
          aria-orientation="vertical"
          onPointerDown={handleSideResize}
          onDoubleClick={() => {
            setSideWidth(98);
            try {
              window.localStorage.setItem('cadmaster_console_rail_w_v1', '98');
            } catch {
              // ignore
            }
          }}
          title="Drag to resize History / Favorites rail (double-click to reset)"
          className="hidden sm:flex group w-[5px] -mx-[2px] shrink-0 cursor-col-resize items-center justify-center touch-none select-none z-10"
        >
          <div className="w-[2px] h-full bg-transparent group-hover:bg-[var(--cm-accent)] group-active:bg-[var(--cm-cyan)] transition-colors" />
        </div>

        {/* Log or Quick Favorites */}
        <div className="flex-1 min-w-0 min-h-0 overflow-y-auto cad-scroll px-2.5 py-1.5 space-y-0.5">
          {sideTab === 'favorites' ? (
            <div className="flex flex-wrap gap-1 font-sans">
              {FAVORITE_COMMANDS.map((fav) => (
                <button
                  key={fav.cmd}
                  type="button"
                  onClick={() => onSubmitCommand(fav.cmd)}
                  className="h-6 px-2 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-solid)] text-[10.5px] text-[var(--cm-text)] hover:border-[var(--cm-accent)] hover:bg-[var(--cm-accent-soft)] transition-colors"
                >
                  {fav.label}
                </button>
              ))}
            </div>
          ) : logs.length === 0 ? (
            <div className="text-[var(--cm-text-subtle)]">
              Type any command or alias (L, PL, C, M, TR, DI, AA, ZE) and press Enter.
            </div>
          ) : (
            logs.slice(-24).map((entry) => (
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
      </div>

      <form
        onSubmit={handleSubmit}
        className="h-7 px-2 border-t border-[var(--cm-border)] bg-[var(--cm-surface-solid)] flex items-center gap-1.5 shrink-0"
      >
        <CmTerminalIcon size={13} className="text-[var(--cm-cyan)] shrink-0" />
        <input
          ref={commandInputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            const isSpace = e.key === ' ' || e.code === 'Space';
            if ((e.key === 'Enter' || isSpace) && !e.nativeEvent.isComposing) {
              e.preventDefault();
              e.stopPropagation();
              const val = input.trim();
              setInput('');
              onSubmitCommand(val);
            }
          }}
          placeholder={activePrompt || 'Type a command (L, PL, REC, C, TR, DI, AA)...'}
          className="flex-1 min-w-0 bg-transparent text-[11px] text-[var(--cm-text)] placeholder:text-[var(--cm-text-subtle)] focus:outline-none"
        />
        <button
          type="submit"
          className="h-5 px-2.5 rounded-sm bg-[var(--cm-accent)] hover:bg-[var(--cm-accent-hover)] text-[var(--cm-accent-fg)] text-[10.5px] font-sans font-semibold transition-colors shrink-0"
        >
          Run
        </button>
      </form>
    </div>
  );
};

export const StudioPlatformPaletteBody: React.FC<StudioPanelContextProps> = ({
  onOpenPlatformHub,
}) => {
  const { getActive, toggleActive } = useStudioAccordions();
  const activeGroup = getActive('platform_hub', 'core');

  return (
    <div className="p-2 space-y-1.5">
      <AccordionSection
        title="Core Engine & Storage"
        icon={<CmPlatformIcon size={13} />}
        badge={2}
        expanded={activeGroup === 'core'}
        onToggle={() => toggleActive('platform_hub', 'core')}
      >
        <div className="space-y-1.5">
          <ActionRow icon={<CmPlatformIcon size={15} />} title="Performance & WebGL2" subtitle="50k benchmark & worker engine" onClick={() => onOpenPlatformHub('performance')} />
          <ActionRow icon={<CmdFileIcon size={15} />} title="IndexedDB & .cmd v2" subtitle="Compressed storage & thumbnails" onClick={() => onOpenPlatformHub('storage')} />
        </div>
      </AccordionSection>

      <AccordionSection
        title="Civil, GIS & Rail"
        icon={<CmLayersIcon size={13} />}
        badge={3}
        expanded={activeGroup === 'civil'}
        onToggle={() => toggleActive('platform_hub', 'civil')}
      >
        <div className="space-y-1.5">
          <ActionRow icon={<CmLayersIcon size={15} />} title="CRS / UTM / BTM & GIS" subtitle="Coordinate systems & GeoJSON" onClick={() => onOpenPlatformHub('crs')} />
          <ActionRow icon={<CmSplineIcon size={15} />} title="Clothoid Spiral & Cant" subtitle="Euler spiral & superelevation ramp" onClick={() => onOpenPlatformHub('spiral')} />
          <ActionRow icon={<CmSheetIcon size={15} />} title="LandXML & Batch Plot" subtitle="Multi-sheet plot book export" onClick={() => onOpenPlatformHub('exchange')} />
        </div>
      </AccordionSection>

      <AccordionSection
        title="Review & Automation"
        icon={<CmTerminalIcon size={13} />}
        badge={2}
        expanded={activeGroup === 'automation'}
        onToggle={() => toggleActive('platform_hub', 'automation')}
      >
        <div className="space-y-1.5">
          <ActionRow icon={<CmDiffIcon size={15} />} title="Revisions & Diff" subtitle="Compare drawing snapshots" onClick={() => onOpenPlatformHub('diff')} />
          <ActionRow icon={<CmTerminalIcon size={15} />} title="Shortcuts & Macros" subtitle="Custom hotkeys & automation" onClick={() => onOpenPlatformHub('macros')} />
        </div>
      </AccordionSection>
    </div>
  );
};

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
    case 'panel_groups':
      return <StudioGroupsPanelBody {...ctx} />;
    case 'panel_xrefs':
      return <StudioXrefsPanelBody {...ctx} />;
    case 'panel_textstyle':
      return <StudioTextStylePanelBody {...ctx} />;
    case 'panel_dimstyle':
      return <StudioDimStylePanelBody {...ctx} />;
    case 'panel_pointstyle':
      return <StudioPointStylePanelBody {...ctx} />;
    case 'panel_hatch':
      return <StudioHatchPanelBody {...ctx} />;
    case 'panel_drawing_settings':
      return <StudioDrawingSettingsPanelBody {...ctx} />;
    case 'panel_print_manager':
      return <StudioPrintManagerPanelBody {...ctx} />;
    case 'panel_civil_3d':
      return <StudioCivil3DEngineeringPanelBody {...ctx} />;
    case 'panel_attributes':
      return <StudioAttributesPanelBody {...ctx} />;
    case 'panel_dynamic_blocks':
      return <StudioDynamicBlocksPanelBody {...ctx} />;
  }
};
