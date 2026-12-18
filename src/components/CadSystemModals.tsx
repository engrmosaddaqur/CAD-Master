import React, { useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Box,
  Check,
  Download,
  Eye,
  EyeOff,
  FolderOpen,
  Layers,
  Link2,
  Paintbrush,
  Plus,
  RefreshCw,
  Sliders,
  Table,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import { UniversalWindow } from './UniversalWindow';
import type {
  AttDefEntity,
  BlockAttributeDef,
  BlockCategory,
  BlockDefinition,
  BlockRefEntity,
  BlockUnitSystem,
  CadEntity,
  DraftingSettings,
  DrawingDocument,
  EntityGroup,
  ExternalReference,
  HatchEntity,
  HatchPatternName,
  LayerStateSnapshot,
  LeaderAttachmentMode,
  LeaderFrameStyle,
  LeaderLineType,
  LeaderPrefixSuffixMode,
  LeaderTagShape,
  LinetypeDefinition,
  LinetypeName,
  MLeaderStyle,
  NamedView,
  OleLinkEntry,
  Point2D,
  TableEntity,
  TextStyle,
  UnitName,
  ViewportCamera,
  VisualStyleId,
} from '../engine/types';
import {
  bindXrefAsBlock,
  createGroupFromIds,
  exportTableToCsv,
  parseTableCsv,
  STANDARD_LINETYPE_CATALOG,
} from '../engine/drawingTools';
import {
  computeBlockInsertUnitFactor,
  DEFAULT_ANNO_SCALES,
  inferBlockUnitInfo,
  installUniversalPresetBlocks,
  scaleBlockDefinition,
  UNIVERSAL_BLOCK_CATEGORIES,
  unitNameToBlockSystem,
} from '../engine/templates';
import { getUnitScaleFactor, UNIT_DEFINITIONS } from '../engine/units';
import { createId } from '../engine/math';
import { importFromDxf, parseNativeDocument, serializeNativeDocument, exportToDxf } from '../engine/dxf';
import { importFromDwgAsync } from '../engine/dwg';
import { importFromPdf, importFromSvg } from '../engine/svgExchange';
import {
  buildUnderlayFrameEntities,
  CAD_FIELD_CATALOG,
  resolveCadFieldValue,
  type CadFieldCategory,
  type CadFieldFormat,
} from '../engine/insertImporters';
import { saveLocalFileWithPicker } from '../engine/localFile';
import {
  applyStyleToLeaderEntity,
  LEADER_ANGLE_PRESETS,
  LEADER_TEXT_ROTATION_PRESETS,
  leaderOptionsFromStyle,
  resolveEffectiveFrameStyle,
} from '../engine/leaderGeometry';
import { LeaderPreviewSvg } from './LeaderEditorModal';
import { ArrowStylePicker } from './ArrowStylePicker';
import { FormatModalRouter, type FormatModalId } from './FormatModals';
import { ToolsModalRouter, type ToolsModalId } from './ToolsModals';
import { HatchDialog } from './HatchDialog';
import { ParametersModal } from './ParametricModals';
import { CivilRailwayModal } from './CivilRailwayModal';
import {
  CloudCollabModal,
  PeditModal,
  PolarArrayModal,
  PublishModal,
  SplineditModal,
  TCountModal,
  ToleranceModal,
  type GdtFrameRow,
} from './PublishModal';
import type { CadCommandId } from '../engine/commands';
import type { PolylineEntity, SplineEntity } from '../engine/types';

export type ActiveCadSystemModal =
  | 'style'
  | 'ltype'
  | 'lweight'
  | 'layerstate'
  | 'attdef'
  | 'eattedit'
  | 'bedit'
  | 'wblock'
  | 'mleaderstyle'
  | 'tableedit'
  | 'hatchedit'
  | 'bhatch'
  | 'gradient'
  | 'group'
  | 'xref'
  | 'visualstyles'
  | 'cannoscale'
  | 'view'
  | 'paste_special'
  | 'ole_links'
  | 'field'
  | 'hyperlink'
  | 'parameters'
  | 'civil_cogo'
  | 'civil_alignment'
  | 'civil_profile'
  | 'publish'
  | 'tolerance'
  | 'tcount'
  | 'pedit'
  | 'splinedit'
  | 'polar_array'
  | 'cloud_sync'
  | FormatModalId
  | ToolsModalId
  | null;

export interface PasteSpecialPayload {
  mode: 'entities' | 'block' | 'original' | 'mtext' | 'table' | 'hyperlink';
  insertPt: Point2D;
  scale: number;
  rotationDeg: number;
  blockName?: string;
  textPayload?: string;
}

interface CadSystemModalsProps {
  modal: ActiveCadSystemModal;
  doc: DrawingDocument;
  camera: ViewportCamera;
  selectedIds: Set<string>;
  clipboard?: CadEntity[];
  clipboardBasePoint?: Point2D | null;
  copiedLink?: string;
  attdefTargetPoint?: Point2D | null;
  targetEntityId?: string | null;
  targetBlockName?: string | null;
  onUpdate: (updater: (prev: DrawingDocument) => DrawingDocument, recordUndo?: boolean) => void;
  onUpdateSpaceEntities: (updater: (entities: CadEntity[]) => CadEntity[], recordUndo?: boolean) => void;
  onSelectIds: (ids: Set<string>) => void;
  onApplyCamera: (cam: ViewportCamera) => void;
  onPasteFromSpecial?: (payload: PasteSpecialPayload) => void;
  onAttachHyperlink?: (url: string) => void;
  onInsertFieldText?: (text: string, height: number) => void;
  onOpenPageSetup?: () => void;
  onStartHatchPick?: (pattern: HatchPatternName, scale: number, settingsPatch: Partial<DraftingSettings>) => void;
  onApplyHatchToSelection?: (settingsPatch: Partial<DraftingSettings>) => void;
  onRecreateBoundary?: (hatch: HatchEntity) => void;
  sessionStartMs?: number;
  actionRecording?: boolean;
  recordedSteps?: Array<{ command: string; param?: string }>;
  onToggleActionRecording?: () => void;
  onStopActionRecording?: (macroName?: string) => void;
  onPlayActionSteps?: (steps: Array<{ command: string; param?: string }>) => void;
  onExecuteScriptLines?: (lines: string[]) => void;
  onInsertResultToCmd?: (val: string) => void;
  onSwitchLayout?: (layoutId: string) => void;
  onExecuteCommand?: (cmd: CadCommandId) => void;
  pendingArrayCenter?: Point2D | null;
  onConfirmGdtFrames?: (frames: GdtFrameRow[]) => void;
  onAppendSpaceEntities?: (entities: CadEntity[]) => void;
  onLoadCloudDoc?: (doc: DrawingDocument) => void;
  onNotify: (msg: string, kind?: 'success' | 'error') => void;
  onClose: () => void;
}

const SysModalShell: React.FC<{
  title: string;
  subtitle?: string;
  width?: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ title, subtitle, width = 'max-w-2xl', onClose, children }) => (
  <UniversalWindow
    title={title}
    subtitle={subtitle}
    width={width}
    onClose={onClose}
    bodyClassName="p-3.5 text-xs"
  >
    {children}
  </UniversalWindow>
);

function getActiveSpaceEnts(doc: DrawingDocument): CadEntity[] {
  const lay = doc.layouts.find((l) => l.id === doc.activeLayoutId);
  if (lay && !lay.isModel) return lay.paperEntities || [];
  return doc.entities;
}

const LINEWEIGHT_LIST = [
  0, 0.05, 0.09, 0.13, 0.15, 0.18, 0.2, 0.25, 0.3, 0.35, 0.4, 0.5, 0.53, 0.6, 0.7, 0.8, 0.9, 1.0, 1.06, 1.2, 1.4,
  1.58, 2.0, 2.11,
];


const VISUAL_STYLES: Array<{ id: VisualStyleId; name: string; desc: string }> = [
  { id: '2d_wireframe', name: '2D Wireframe', desc: 'Classic sharp CAD vectors on dark drafting background.' },
  { id: 'shaded_fills', name: 'Shaded with Fills', desc: 'Renders solid fills, hatch backgrounds, and translucent polygons.' },
  { id: 'technical_blueprint', name: 'Technical Blueprint', desc: 'Deep cyan-navy drafting blueprint grid and white/cyan linework.' },
  { id: 'monochrome_cad', name: 'Monochrome CAD', desc: 'Clean high-clarity white/silver plot preview over dark canvas.' },
  { id: 'xray', name: 'X-Ray Ghosted', desc: 'Translucent entities and overlapping underlays for inspection.' },
  { id: 'high_contrast', name: 'High Contrast', desc: 'Pure black canvas with boosted brightness and crisp strokes.' },
];

export const CadSystemModals: React.FC<CadSystemModalsProps> = ({
  modal,
  doc,
  camera,
  selectedIds,
  clipboard = [],
  clipboardBasePoint = null,
  copiedLink = '',
  attdefTargetPoint,
  targetEntityId,
  targetBlockName,
  onUpdate,
  onUpdateSpaceEntities,
  onSelectIds,
  onApplyCamera,
  onPasteFromSpecial,
  onAttachHyperlink,
  onInsertFieldText,
  onOpenPageSetup,
  onStartHatchPick,
  onApplyHatchToSelection,
  onRecreateBoundary,
  sessionStartMs,
  actionRecording,
  recordedSteps,
  onToggleActionRecording,
  onStopActionRecording,
  onPlayActionSteps,
  onExecuteScriptLines,
  onInsertResultToCmd,
  onSwitchLayout,
  onExecuteCommand,
  pendingArrayCenter,
  onConfirmGdtFrames,
  onAppendSpaceEntities,
  onLoadCloudDoc,
  onNotify,
  onClose,
}) => {
  if (!modal) return null;

  switch (modal) {
    case 'style':
      return <TextStyleModal doc={doc} onUpdate={onUpdate} onClose={onClose} />;
    case 'ltype':
    case 'lweight':
      return (
        <LinetypeWeightModal
          initialTab={modal}
          doc={doc}
          onUpdate={onUpdate}
          onNotify={onNotify}
          onClose={onClose}
        />
      );
    case 'layerstate':
      return <LayerStatesModal doc={doc} onUpdate={onUpdate} onNotify={onNotify} onClose={onClose} />;
    case 'attdef':
      return (
        <AttDefModal
          doc={doc}
          targetPoint={attdefTargetPoint || { x: 0, y: 0 }}
          onUpdateSpaceEntities={onUpdateSpaceEntities}
          onNotify={onNotify}
          onClose={onClose}
        />
      );
    case 'eattedit':
      return (
        <EditAttributesModal
          doc={doc}
          selectedIds={selectedIds}
          targetEntityId={targetEntityId}
          onUpdateSpaceEntities={onUpdateSpaceEntities}
          onNotify={onNotify}
          onClose={onClose}
        />
      );
    case 'bedit':
    case 'wblock':
      return (
        <BlockEditorModal
          mode={modal}
          doc={doc}
          initialBlockName={targetBlockName}
          selectedIds={selectedIds}
          onUpdate={onUpdate}
          onNotify={onNotify}
          onClose={onClose}
        />
      );
    case 'mleaderstyle':
      return (
        <MLeaderStyleModal
          doc={doc}
          onUpdate={onUpdate}
          onUpdateSpaceEntities={onUpdateSpaceEntities}
          onNotify={onNotify}
          onClose={onClose}
        />
      );
    case 'tableedit':
      return (
        <TableEditorModal
          doc={doc}
          selectedIds={selectedIds}
          targetEntityId={targetEntityId}
          onUpdateSpaceEntities={onUpdateSpaceEntities}
          onNotify={onNotify}
          onClose={onClose}
        />
      );
    case 'hatchedit':
    case 'bhatch':
    case 'gradient':
      return (
        <HatchDialog
          mode={modal === 'hatchedit' ? 'edit' : 'create'}
          initialGradientTab={modal === 'gradient'}
          doc={doc}
          selectedIds={selectedIds}
          targetEntityId={targetEntityId}
          onUpdate={onUpdate}
          onUpdateSpaceEntities={onUpdateSpaceEntities}
          onStartHatchPick={onStartHatchPick}
          onApplyHatchToSelection={onApplyHatchToSelection}
          onRecreateBoundary={onRecreateBoundary}
          onNotify={onNotify}
          onClose={onClose}
        />
      );
    case 'group':
      return (
        <GroupManagerModal
          doc={doc}
          selectedIds={selectedIds}
          onUpdate={onUpdate}
          onSelectIds={onSelectIds}
          onNotify={onNotify}
          onClose={onClose}
        />
      );
    case 'xref':
      return (
        <XrefManagerModal
          doc={doc}
          onUpdate={onUpdate}
          onNotify={onNotify}
          onClose={onClose}
        />
      );
    case 'visualstyles':
    case 'cannoscale':
      return (
        <VisualStyleAnnoModal
          initialTab={modal}
          doc={doc}
          onUpdate={onUpdate}
          onNotify={onNotify}
          onClose={onClose}
        />
      );
    case 'view':
      return (
        <NamedViewsModal
          doc={doc}
          camera={camera}
          onUpdate={onUpdate}
          onApplyCamera={onApplyCamera}
          onNotify={onNotify}
          onClose={onClose}
        />
      );
    case 'paste_special':
      return (
        <PasteSpecialModal
          doc={doc}
          camera={camera}
          selectedIds={selectedIds}
          clipboard={clipboard}
          clipboardBasePoint={clipboardBasePoint}
          copiedLink={copiedLink}
          onPasteFromSpecial={onPasteFromSpecial}
          onNotify={onNotify}
          onClose={onClose}
        />
      );
    case 'ole_links':
      return (
        <OleLinksModal
          doc={doc}
          camera={camera}
          copiedLink={copiedLink}
          onUpdate={onUpdate}
          onUpdateSpaceEntities={onUpdateSpaceEntities}
          onSelectIds={onSelectIds}
          onApplyCamera={onApplyCamera}
          onAttachHyperlink={onAttachHyperlink}
          onNotify={onNotify}
          onClose={onClose}
        />
      );
    case 'field':
      return (
        <FieldModal
          doc={doc}
          selectedIds={selectedIds}
          onInsertFieldText={onInsertFieldText}
          onUpdateSpaceEntities={onUpdateSpaceEntities}
          onNotify={onNotify}
          onClose={onClose}
        />
      );
    case 'hyperlink':
      return (
        <HyperlinkModal
          doc={doc}
          selectedIds={selectedIds}
          copiedLink={copiedLink}
          onAttachHyperlink={onAttachHyperlink}
          onUpdateSpaceEntities={onUpdateSpaceEntities}
          onNotify={onNotify}
          onClose={onClose}
        />
      );
    case 'color':
    case 'transparency':
    case 'scalelist':
    case 'tablestyle':
    case 'plotstyle':
    case 'ddptype':
    case 'mlstyle':
    case 'thickness':
    case 'limits':
    case 'rename':
      return (
        <FormatModalRouter
          modal={modal}
          doc={doc}
          selectedIds={selectedIds}
          onUpdate={onUpdate}
          onUpdateSpaceEntities={onUpdateSpaceEntities}
          onApplyCamera={onApplyCamera}
          onOpenPageSetup={onOpenPageSetup}
          onNotify={onNotify}
          onClose={onClose}
        />
      );
    case 'spell':
    case 'inquiry_list':
    case 'inquiry_massprop':
    case 'inquiry_time':
    case 'inquiry_status':
    case 'setvar':
    case 'quickcalc':
    case 'dataextraction':
    case 'datalink':
    case 'actionrecorder':
    case 'appload':
    case 'script_runner':
    case 'macro_ide':
    case 'vlisp':
    case 'ucsman':
    case 'geo':
    case 'cadstandards':
    case 'checkstandards':
    case 'laytrans':
    case 'layout_wizard':
    case 'dsettings':
    case 'alias_edit':
      return (
        <ToolsModalRouter
          modal={modal}
          doc={doc}
          selectedIds={selectedIds}
          sessionStartMs={sessionStartMs}
          actionRecording={actionRecording}
          recordedSteps={recordedSteps}
          onToggleActionRecording={onToggleActionRecording}
          onStopActionRecording={onStopActionRecording}
          onPlayActionSteps={onPlayActionSteps}
          onExecuteScriptLines={onExecuteScriptLines}
          onInsertResultToCmd={onInsertResultToCmd}
          onUpdate={onUpdate}
          onUpdateSpaceEntities={onUpdateSpaceEntities}
          onSelectIds={onSelectIds}
          onSwitchLayout={onSwitchLayout}
          onExecuteCommand={onExecuteCommand}
          onNotify={onNotify}
          onClose={onClose}
        />
      );
    case 'parameters':
      return (
        <ParametersModal
          doc={doc}
          selectedIds={selectedIds}
          onUpdate={onUpdate}
          onNotify={onNotify}
          onClose={onClose}
        />
      );
    case 'civil_cogo':
    case 'civil_alignment':
    case 'civil_profile':
      return (
        <CivilRailwayModal
          initialTab={
            modal === 'civil_cogo'
              ? 'cogo'
              : modal === 'civil_alignment'
                ? 'alignment'
                : 'profile'
          }
          doc={doc}
          onUpdate={onUpdate}
          onApplyCamera={onApplyCamera}
          onNotify={onNotify}
          onClose={onClose}
        />
      );
    case 'publish':
      return <PublishModal doc={doc} onNotify={onNotify} onClose={onClose} />;
    case 'tolerance':
      return (
        <ToleranceModal
          onConfirmPlacement={(frames) => {
            onConfirmGdtFrames?.(frames);
            onClose();
          }}
          onClose={onClose}
        />
      );
    case 'tcount':
      return (
        <TCountModal
          doc={doc}
          selectedIds={selectedIds}
          onUpdateSpaceEntities={onUpdateSpaceEntities}
          onNotify={onNotify}
          onClose={onClose}
        />
      );
    case 'pedit': {
      const ents = getActiveSpaceEnts(doc);
      const poly = ents.find(
        (e): e is PolylineEntity =>
          e.type === 'polyline' &&
          (e.id === targetEntityId || selectedIds.has(e.id))
      );
      if (!poly) {
        return (
          <SysModalShell title="Edit Polyline (PEDIT)" onClose={onClose}>
            <p className="text-[#cbd5e1] mb-3">
              Select or click directly on a Polyline first, then invoke PEDIT.
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 rounded bg-[#2a313e] text-white"
              >
                OK
              </button>
            </div>
          </SysModalShell>
        );
      }
      return (
        <PeditModal
          poly={poly}
          onUpdateSpaceEntities={onUpdateSpaceEntities}
          onNotify={onNotify}
          onClose={onClose}
        />
      );
    }
    case 'splinedit': {
      const ents = getActiveSpaceEnts(doc);
      const spline = ents.find(
        (e): e is SplineEntity =>
          e.type === 'spline' &&
          (e.id === targetEntityId || selectedIds.has(e.id))
      );
      if (!spline) {
        return (
          <SysModalShell title="Edit Spline (SPLINEDIT)" onClose={onClose}>
            <p className="text-[#cbd5e1] mb-3">
              Select or click directly on a Spline first, then invoke SPLINEDIT.
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 rounded bg-[#2a313e] text-white"
              >
                OK
              </button>
            </div>
          </SysModalShell>
        );
      }
      return (
        <SplineditModal
          spline={spline}
          onUpdateSpaceEntities={onUpdateSpaceEntities}
          onNotify={onNotify}
          onClose={onClose}
        />
      );
    }
    case 'polar_array': {
      const ents = getActiveSpaceEnts(doc);
      const sourceEntities = ents.filter((e) => selectedIds.has(e.id));
      return (
        <PolarArrayModal
          center={pendingArrayCenter || { x: 0, y: 0 }}
          sourceEntities={sourceEntities}
          onAppendEntities={(created) => {
            if (onAppendSpaceEntities) onAppendSpaceEntities(created);
            else onUpdateSpaceEntities((prev) => [...prev, ...created], true);
          }}
          onNotify={onNotify}
          onClose={onClose}
        />
      );
    }
    case 'cloud_sync':
      return (
        <CloudCollabModal
          doc={doc}
          onLoadCloudDoc={onLoadCloudDoc}
          onNotify={onNotify}
          onClose={onClose}
        />
      );
  }
};

/* ============================================================================
 * 1. TEXT STYLE MANAGER (STYLE)
 * ========================================================================== */
const TextStyleModal: React.FC<{
  doc: DrawingDocument;
  onUpdate: CadSystemModalsProps['onUpdate'];
  onClose: () => void;
}> = ({ doc, onUpdate, onClose }) => {
  const [selectedId, setSelectedId] = useState<string>(doc.activeTextStyleId || doc.textStyles[0]?.id || '');
  const [newName, setNewName] = useState('');
  const activeStyle = doc.textStyles.find((s) => s.id === selectedId) || doc.textStyles[0];

  const patchStyle = (patch: Partial<TextStyle>) => {
    if (!activeStyle) return;
    onUpdate(
      (prev) => ({
        ...prev,
        textStyles: prev.textStyles.map((s) => (s.id === activeStyle.id ? { ...s, ...patch } : s)),
      }),
      true
    );
  };

  const addStyle = () => {
    const clean = newName.trim() || `Style_${doc.textStyles.length + 1}`;
    const id = createId('tstyle');
    const created: TextStyle = {
      id,
      name: clean,
      fontFamily: activeStyle?.fontFamily || 'Inter, sans-serif',
      height: activeStyle?.height ?? 250,
      widthFactor: activeStyle?.widthFactor ?? 1,
      obliqueAngle: activeStyle?.obliqueAngle ?? 0,
      backwards: false,
      upsideDown: false,
      vertical: false,
      annotative: false,
      paperTextHeight: 2.5,
    };
    onUpdate(
      (prev) => ({
        ...prev,
        textStyles: [...prev.textStyles, created],
        activeTextStyleId: id,
      }),
      true
    );
    setSelectedId(id);
    setNewName('');
  };

  return (
    <SysModalShell title="Text Style Manager (STYLE)" subtitle="Configure font, oblique angle, width factor, effects & annotative sizing" onClose={onClose}>
      <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-3">
        <div className="bg-[#12161c] border border-[#2a3240] rounded p-2 flex flex-col gap-2">
          <div className="text-[11px] font-semibold text-[#94a3b8] flex items-center gap-1.5">
            <Type size={12} /> Styles
          </div>
          <div className="flex-1 max-h-56 overflow-y-auto cad-scroll space-y-1">
            {doc.textStyles.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedId(s.id)}
                className={`w-full text-left px-2 py-1.5 rounded flex items-center justify-between text-[11px] ${
                  s.id === activeStyle?.id ? 'bg-[#38bdf8]/20 text-white border border-[#38bdf8]/60' : 'hover:bg-[#1e2430] text-[#cbd5e1]'
                }`}
              >
                <span className="truncate">{s.name}</span>
                {doc.activeTextStyleId === s.id && <Check size={11} className="text-[#38bdf8] shrink-0" />}
              </button>
            ))}
          </div>
          <div className="flex gap-1 pt-1 border-t border-[#272f3d]">
            <input
              type="text"
              placeholder="New style..."
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="flex-1 min-w-0 bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-[11px]"
            />
            <button type="button" onClick={addStyle} className="px-2 py-1 rounded bg-[#38bdf8] text-[#0f172a] font-semibold">
              <Plus size={12} />
            </button>
          </div>
        </div>

        {activeStyle && (
          <div className="bg-[#12161c] border border-[#2a3240] rounded p-3 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="font-semibold text-white">{activeStyle.name}</div>
                <div className="text-[10.5px] text-[#94a3b8]">Sample: ABCdef 1234.50 ±0.02</div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdate((prev) => ({ ...prev, activeTextStyleId: activeStyle.id }), false)}
                  className="px-2.5 py-1 rounded bg-[#0f2936] hover:bg-[#163b4e] border border-[#0284c7]/60 text-[#7dd3fc] text-[11px]"
                >
                  Set Current
                </button>
                {doc.textStyles.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      const remaining = doc.textStyles.filter((s) => s.id !== activeStyle.id);
                      onUpdate(
                        (prev) => ({
                          ...prev,
                          textStyles: remaining,
                          activeTextStyleId:
                            prev.activeTextStyleId === activeStyle.id ? remaining[0].id : prev.activeTextStyleId,
                        }),
                        true
                      );
                      setSelectedId(remaining[0].id);
                    }}
                    className="p-1.5 rounded bg-[#2a1c22] hover:bg-[#3f222b] text-[#fca5a5]"
                  >
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="text-[#94a3b8] text-[11px]">Font Name</span>
                <select
                  value={activeStyle.fontFamily}
                  onChange={(e) => patchStyle({ fontFamily: e.target.value })}
                  className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
                >
                  <option value="Inter, sans-serif">Inter (Modern CAD)</option>
                  <option value="'JetBrains Mono', monospace">JetBrains Mono (Technical)</option>
                  <option value="Arial, sans-serif">Arial (SHX / ISO Equivalent)</option>
                  <option value="'Times New Roman', serif">RomanS / Serif</option>
                  <option value="'Courier New', monospace">Monotxt / Courier</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[#94a3b8] text-[11px]">Height (0 = variable)</span>
                <input
                  type="number"
                  step="10"
                  min="0"
                  value={activeStyle.height}
                  onChange={(e) => patchStyle({ height: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white font-mono-cad"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[#94a3b8] text-[11px]">Width Factor</span>
                <input
                  type="number"
                  step="0.05"
                  min="0.1"
                  max="5"
                  value={activeStyle.widthFactor}
                  onChange={(e) => patchStyle({ widthFactor: Math.max(0.1, Number(e.target.value) || 1) })}
                  className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white font-mono-cad"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[#94a3b8] text-[11px]">Oblique Angle (°)</span>
                <input
                  type="number"
                  step="1"
                  min="-85"
                  max="85"
                  value={activeStyle.obliqueAngle}
                  onChange={(e) => patchStyle({ obliqueAngle: Math.max(-85, Math.min(85, Number(e.target.value) || 0)) })}
                  className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white font-mono-cad"
                />
              </label>
            </div>

            <div className="border-t border-[#262d3b] pt-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(activeStyle.annotative)}
                  onChange={(e) => patchStyle({ annotative: e.target.checked })}
                />
                <span>Annotative</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(activeStyle.backwards)}
                  onChange={(e) => patchStyle({ backwards: e.target.checked })}
                />
                <span>Backwards</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(activeStyle.upsideDown)}
                  onChange={(e) => patchStyle({ upsideDown: e.target.checked })}
                />
                <span>Upside down</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(activeStyle.vertical)}
                  onChange={(e) => patchStyle({ vertical: e.target.checked })}
                />
                <span>Vertical</span>
              </label>
            </div>

            {activeStyle.annotative && (
              <label className="block space-y-1">
                <span className="text-[#94a3b8] text-[11px]">Paper Text Height (mm)</span>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  value={activeStyle.paperTextHeight ?? 2.5}
                  onChange={(e) => patchStyle({ paperTextHeight: Math.max(0.5, Number(e.target.value) || 2.5) })}
                  className="w-40 bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white font-mono-cad"
                />
              </label>
            )}
          </div>
        )}
      </div>
      <div className="mt-3 flex justify-end">
        <button type="button" onClick={onClose} className="px-4 py-1.5 rounded bg-[#38bdf8] text-[#0f172a] font-semibold">
          Done
        </button>
      </div>
    </SysModalShell>
  );
};

/* ============================================================================
 * 2. LINETYPE & LINEWEIGHT MANAGER (LTYPE / LWEIGHT)
 * ========================================================================== */
const LinetypeWeightModal: React.FC<{
  initialTab: 'ltype' | 'lweight';
  doc: DrawingDocument;
  onUpdate: CadSystemModalsProps['onUpdate'];
  onNotify: CadSystemModalsProps['onNotify'];
  onClose: () => void;
}> = ({ initialTab, doc, onUpdate, onNotify, onClose }) => {
  const [tab, setTab] = useState<'ltype' | 'lweight'>(initialTab);
  const [customName, setCustomName] = useState('');
  const [customBase, setCustomBase] = useState<LinetypeName>('Dashed');
  const [customDashes, setCustomDashes] = useState('10, 4, 2, 4');
  const [customDesc, setCustomDesc] = useState('Custom dash-gap pattern');

  const defs = useMemo<LinetypeDefinition[]>(
    () => (doc.linetypeDefs && doc.linetypeDefs.length > 0 ? doc.linetypeDefs : STANDARD_LINETYPE_CATALOG.slice(0, 6)),
    [doc.linetypeDefs]
  );

  const loadFromCatalog = (entry: LinetypeDefinition) => {
    onUpdate((prev) => {
      const existing = prev.linetypeDefs || [];
      if (existing.some((x) => x.name.toLowerCase() === entry.name.toLowerCase())) return prev;
      return {
        ...prev,
        linetypeDefs: [...existing, entry],
        linetypes: { ...(prev.linetypes || {}), [entry.name]: entry.dashes },
      };
    }, true);
    onNotify(`Loaded linetype "${entry.name}".`, 'success');
  };

  const addCustomLinetype = () => {
    const clean = customName.trim();
    if (!clean) return;
    const dashes = customDashes
      .split(/[,\s]+/)
      .map((n) => Math.abs(Number(n)))
      .filter((n) => Number.isFinite(n) && n > 0);
    const entry: LinetypeDefinition = {
      name: clean,
      baseType: customBase,
      description: customDesc.trim() || 'User-defined linetype',
      dashes: dashes.length >= 2 ? dashes : [8, 4],
    };
    onUpdate((prev) => ({
      ...prev,
      linetypeDefs: [...(prev.linetypeDefs || []).filter((d) => d.name !== clean), entry],
      linetypes: { ...(prev.linetypes || {}), [clean]: entry.dashes },
    }), true);
    setCustomName('');
    onNotify(`Saved custom linetype "${clean}".`, 'success');
  };

  return (
    <SysModalShell
      title="Linetype & Lineweight Settings"
      subtitle="Manage loaded linetypes, LTSCALE / CELTSCALE, and plotted stroke lineweights"
      width="max-w-3xl"
      onClose={onClose}
    >
      <div className="flex gap-1.5 mb-3 border-b border-[#2a3240] pb-2">
        <button
          type="button"
          onClick={() => setTab('ltype')}
          className={`px-3 py-1 rounded text-[11px] font-medium ${
            tab === 'ltype' ? 'bg-[#38bdf8] text-[#0f172a]' : 'bg-[#12161c] text-[#94a3b8] hover:text-white'
          }`}
        >
          Linetype Manager (LTYPE)
        </button>
        <button
          type="button"
          onClick={() => setTab('lweight')}
          className={`px-3 py-1 rounded text-[11px] font-medium ${
            tab === 'lweight' ? 'bg-[#38bdf8] text-[#0f172a]' : 'bg-[#12161c] text-[#94a3b8] hover:text-white'
          }`}
        >
          Lineweight Settings (LWEIGHT)
        </button>
      </div>

      {tab === 'ltype' ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3 bg-[#12161c] border border-[#2a3240] rounded p-2.5">
            <label className="space-y-1">
              <span className="text-[11px] text-[#94a3b8]">Global Scale Factor (LTSCALE)</span>
              <input
                type="number"
                step="0.25"
                min="0.05"
                value={doc.settings.ltscale ?? 1}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, ltscale: Math.max(0.05, Number(e.target.value) || 1) },
                  }), false)
                }
                className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white font-mono-cad"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[#94a3b8]">Current Object Scale (CELTSCALE)</span>
              <input
                type="number"
                step="0.25"
                min="0.05"
                value={doc.settings.celtscale ?? 1}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, celtscale: Math.max(0.05, Number(e.target.value) || 1) },
                  }), false)
                }
                className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white font-mono-cad"
              />
            </label>
          </div>

          <div className="bg-[#12161c] border border-[#2a3240] rounded overflow-hidden">
            <div className="px-2.5 py-1.5 bg-[#161b24] border-b border-[#2a3240] text-[11px] font-semibold text-[#94a3b8]">
              Loaded Drawing Linetypes ({defs.length})
            </div>
            <div className="max-h-40 overflow-y-auto cad-scroll divide-y divide-[#1f2531]">
              {defs.map((lt) => (
                <div key={lt.name} className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]">
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">{lt.name}</div>
                    <div className="text-[10px] text-[#94a3b8] truncate">{lt.description}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono-cad text-[10px] text-[#38bdf8]">
                      {lt.dashes.length === 0 ? 'Solid' : `[${lt.dashes.join(', ')}]`}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#12161c] border border-[#2a3240] rounded p-2.5 space-y-2">
            <div className="text-[11px] font-semibold text-[#94a3b8]">Load from AutoCAD / ISO Catalog</div>
            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto cad-scroll">
              {STANDARD_LINETYPE_CATALOG.map((cat) => {
                const loaded = defs.some((d) => d.name.toLowerCase() === cat.name.toLowerCase());
                return (
                  <button
                    key={cat.name}
                    type="button"
                    disabled={loaded}
                    onClick={() => loadFromCatalog(cat)}
                    className={`px-2 py-1 rounded text-[10.5px] border ${
                      loaded
                        ? 'bg-[#1a2230] border-[#2e3848] text-[#64748b]'
                        : 'bg-[#172230] border-[#334155] hover:border-[#38bdf8] text-[#cbd5e1] hover:text-white'
                    }`}
                  >
                    {loaded ? `✓ ${cat.name}` : `+ ${cat.name}`}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-[#12161c] border border-[#2a3240] rounded p-2.5 space-y-2">
            <div className="text-[11px] font-semibold text-[#94a3b8]">Create Custom Linetype Pattern</div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                type="text"
                placeholder="Name (e.g. GAS_LINE)"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                className="bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-[11px]"
              />
              <select
                value={customBase}
                onChange={(e) => setCustomBase(e.target.value as LinetypeName)}
                className="bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-[11px]"
              >
                <option value="Dashed">Dashed</option>
                <option value="Center">Center</option>
                <option value="Hidden">Hidden</option>
                <option value="Phantom">Phantom</option>
                <option value="DashDot">DashDot</option>
              </select>
              <input
                type="text"
                placeholder="Dashes (10, 4, 2, 4)"
                value={customDashes}
                onChange={(e) => setCustomDashes(e.target.value)}
                className="bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-[11px] font-mono-cad"
              />
              <button
                type="button"
                onClick={addCustomLinetype}
                className="px-3 py-1 rounded bg-[#38bdf8] text-[#0f172a] font-semibold"
              >
                Add Pattern
              </button>
            </div>
            <input
              type="text"
              placeholder="Description"
              value={customDesc}
              onChange={(e) => setCustomDesc(e.target.value)}
              className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-[11px]"
            />
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#12161c] border border-[#2a3240] rounded p-3">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={doc.settings.lineweightDisplay}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, lineweightDisplay: e.target.checked },
                  }), false)
                }
              />
              <span className="font-medium text-white">Display Lineweight on Viewport (LWT)</span>
            </label>
            <div className="flex items-center gap-2">
              <span className="text-[#94a3b8]">Default Lineweight (LWDEFAULT):</span>
              <span className="font-mono-cad text-[#38bdf8] font-semibold">
                {(doc.settings.lwDefault ?? 0.25).toFixed(2)} mm
              </span>
            </div>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5 bg-[#12161c] border border-[#2a3240] rounded p-2.5">
            {LINEWEIGHT_LIST.map((lw) => {
              const active = Math.abs((doc.settings.lwDefault ?? 0.25) - lw) < 0.001;
              return (
                <button
                  key={lw}
                  type="button"
                  onClick={() =>
                    onUpdate((prev) => ({
                      ...prev,
                      settings: { ...prev.settings, lwDefault: lw },
                    }), false)
                  }
                  className={`px-2 py-1.5 rounded border text-left space-y-1 ${
                    active
                      ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-white'
                      : 'bg-[#0e1116] border-[#29313f] text-[#cbd5e1] hover:border-[#475569]'
                  }`}
                >
                  <div className="text-[10.5px] font-mono-cad">{lw.toFixed(2)} mm</div>
                  <div
                    className="w-full bg-current rounded-full"
                    style={{ height: `${Math.max(1, Math.min(6, lw * 2.5))}px` }}
                  />
                </button>
              );
            })}
          </div>
        </div>
      )}
      <div className="mt-3 flex justify-end">
        <button type="button" onClick={onClose} className="px-4 py-1.5 rounded bg-[#38bdf8] text-[#0f172a] font-semibold">
          Done
        </button>
      </div>
    </SysModalShell>
  );
};

/* ============================================================================
 * 3. LAYER STATES MANAGER (LAYERSTATE)
 * ========================================================================== */
const LayerStatesModal: React.FC<{
  doc: DrawingDocument;
  onUpdate: CadSystemModalsProps['onUpdate'];
  onNotify: CadSystemModalsProps['onNotify'];
  onClose: () => void;
}> = ({ doc, onUpdate, onNotify, onClose }) => {
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const states = doc.layerStates || [];

  const saveCurrentState = () => {
    const clean = name.trim() || `LayerState_${states.length + 1}`;
    const snap: LayerStateSnapshot = {
      id: createId('lstate'),
      name: clean,
      description: desc.trim() || undefined,
      savedAt: new Date().toISOString(),
      layers: doc.layers.map((l) => ({
        id: l.id,
        name: l.name,
        color: l.color,
        linetype: l.linetype,
        rawLinetype: l.rawLinetype,
        lineweight: l.lineweight,
        transparency: l.transparency,
        visible: l.visible,
        frozen: l.frozen,
        locked: l.locked,
        plot: l.plot,
      })),
    };
    onUpdate((prev) => ({
      ...prev,
      layerStates: [...(prev.layerStates || []), snap],
    }), true);
    setName('');
    setDesc('');
    onNotify(`Saved Layer State "${clean}".`, 'success');
  };

  const restoreState = (snap: LayerStateSnapshot) => {
    const map = new Map(snap.layers.map((l) => [l.id, l]));
    onUpdate(
      (prev) => ({
        ...prev,
        layers: prev.layers.map((l) => {
          const saved = map.get(l.id);
          return saved ? { ...l, ...saved } : l;
        }),
      }),
      true
    );
    onNotify(`Restored Layer State "${snap.name}".`, 'success');
  };

  return (
    <SysModalShell title="Layer States Manager (LAYERSTATE)" subtitle="Snapshot and restore layer visibility, freeze, lock, color, and plot overrides" onClose={onClose}>
      <div className="space-y-3">
        <div className="bg-[#12161c] border border-[#2a3240] rounded p-2.5 grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2">
          <input
            type="text"
            placeholder="State name (e.g. Print_Plan_Only)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1"
          />
          <input
            type="text"
            placeholder="Description (optional)"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            className="bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1"
          />
          <button
            type="button"
            onClick={saveCurrentState}
            className="px-3 py-1 rounded bg-[#38bdf8] text-[#0f172a] font-semibold flex items-center gap-1"
          >
            <Plus size={12} /> Save Current
          </button>
        </div>

        <div className="bg-[#12161c] border border-[#2a3240] rounded divide-y divide-[#1f2531] max-h-60 overflow-y-auto cad-scroll">
          {states.length === 0 ? (
            <div className="p-6 text-center text-[#64748b]">No layer state snapshots saved yet.</div>
          ) : (
            states.map((st) => (
              <div key={st.id} className="px-3 py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-white flex items-center gap-1.5">
                    <Layers size={12} className="text-[#38bdf8]" /> {st.name}
                  </div>
                  <div className="text-[10px] text-[#94a3b8]">
                    {st.layers.length} layers captured • {new Date(st.savedAt).toLocaleString()}
                    {st.description ? ` — ${st.description}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => restoreState(st)}
                    className="px-2.5 py-1 rounded bg-[#0f2936] hover:bg-[#163a4d] border border-[#0284c7]/60 text-[#7dd3fc]"
                  >
                    Restore
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate(
                        (prev) => ({ ...prev, layerStates: (prev.layerStates || []).filter((x) => x.id !== st.id) }),
                        true
                      )
                    }
                    className="p-1.5 rounded bg-[#2a1c22] hover:bg-[#3f222b] text-[#fca5a5]"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
      <div className="mt-3 flex justify-end">
        <button type="button" onClick={onClose} className="px-4 py-1.5 rounded bg-[#2a313e] hover:bg-[#364052] text-white">
          Close
        </button>
      </div>
    </SysModalShell>
  );
};

/* ============================================================================
 * 4. ATTRIBUTE DEFINITION (ATTDEF) & ENHANCED ATTRIBUTE EDITOR (EATTEDIT)
 * ========================================================================== */
const AttDefModal: React.FC<{
  doc: DrawingDocument;
  targetPoint: Point2D;
  onUpdateSpaceEntities: CadSystemModalsProps['onUpdateSpaceEntities'];
  onNotify: CadSystemModalsProps['onNotify'];
  onClose: () => void;
}> = ({ doc, targetPoint, onUpdateSpaceEntities, onNotify, onClose }) => {
  const [tag, setTag] = useState('TAG_1');
  const [prompt, setPrompt] = useState('Enter value:');
  const [defaultValue, setDefaultValue] = useState('VALUE');
  const [height, setHeight] = useState(250);
  const [rotation, setRotation] = useState(0);
  const [align, setAlign] = useState<'left' | 'center' | 'right'>('left');
  const [invisible, setInvisible] = useState(false);
  const [constant, setConstant] = useState(false);
  const [preset, setPreset] = useState(false);
  const [lockPosition, setLockPosition] = useState(true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTag = tag.trim().toUpperCase().replace(/\s+/g, '_') || 'ATTR';
    const ent: AttDefEntity = {
      id: createId('attdef'),
      type: 'attdef',
      layerId: doc.activeLayerId || '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      tag: cleanTag,
      prompt: prompt.trim() || cleanTag,
      defaultValue,
      position: { ...targetPoint },
      height: Math.max(1, height),
      rotation,
      align,
      styleId: doc.activeTextStyleId || 'standard',
      invisible,
      constant,
      preset,
      lockPosition,
    };
    onUpdateSpaceEntities((ents) => [...ents, ent], true);
    onNotify(`Placed Attribute Definition "${cleanTag}".`, 'success');
    onClose();
  };

  return (
    <SysModalShell title="Attribute Definition (ATTDEF)" subtitle={`Insertion point: (${targetPoint.x.toFixed(1)}, ${targetPoint.y.toFixed(1)})`} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <label className="space-y-1">
            <span className="text-[#94a3b8]">Tag</span>
            <input type="text" required value={tag} onChange={(e) => setTag(e.target.value)} className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white font-mono-cad" />
          </label>
          <label className="space-y-1">
            <span className="text-[#94a3b8]">Prompt</span>
            <input type="text" value={prompt} onChange={(e) => setPrompt(e.target.value)} className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white" />
          </label>
          <label className="space-y-1">
            <span className="text-[#94a3b8]">Default Value</span>
            <input type="text" value={defaultValue} onChange={(e) => setDefaultValue(e.target.value)} className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white" />
          </label>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <label className="space-y-1">
            <span className="text-[#94a3b8]">Text Height</span>
            <input type="number" min="1" step="10" value={height} onChange={(e) => setHeight(Number(e.target.value) || 250)} className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white font-mono-cad" />
          </label>
          <label className="space-y-1">
            <span className="text-[#94a3b8]">Rotation (°)</span>
            <input type="number" step="15" value={rotation} onChange={(e) => setRotation(Number(e.target.value) || 0)} className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white font-mono-cad" />
          </label>
          <label className="space-y-1">
            <span className="text-[#94a3b8]">Justification</span>
            <select value={align} onChange={(e) => setAlign(e.target.value as 'left' | 'center' | 'right')} className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white">
              <option value="left">Left</option>
              <option value="center">Center</option>
              <option value="right">Right</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-[#12161c] border border-[#2a3240] rounded p-2.5 text-[11px]">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={invisible} onChange={(e) => setInvisible(e.target.checked)} />
            <span>Invisible</span>
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={constant} onChange={(e) => setConstant(e.target.checked)} />
            <span>Constant</span>
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={preset} onChange={(e) => setPreset(e.target.checked)} />
            <span>Preset</span>
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={lockPosition} onChange={(e) => setLockPosition(e.target.checked)} />
            <span>Lock position</span>
          </label>
        </div>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded bg-[#2a313e] text-[#cbd5e1]">Cancel</button>
          <button type="submit" className="px-4 py-1.5 rounded bg-[#38bdf8] text-[#0f172a] font-semibold">Create Attribute</button>
        </div>
      </form>
    </SysModalShell>
  );
};

const EditAttributesModal: React.FC<{
  doc: DrawingDocument;
  selectedIds: Set<string>;
  targetEntityId?: string | null;
  onUpdateSpaceEntities: CadSystemModalsProps['onUpdateSpaceEntities'];
  onNotify: CadSystemModalsProps['onNotify'];
  onClose: () => void;
}> = ({ doc, selectedIds, targetEntityId, onUpdateSpaceEntities, onNotify, onClose }) => {
  const spaceEnts = getActiveSpaceEnts(doc);
  const blkRef = spaceEnts.find(
    (e): e is BlockRefEntity =>
      e.type === 'blockref' && (targetEntityId ? e.id === targetEntityId : selectedIds.has(e.id))
  );
  const blkDef = blkRef ? doc.blocks[blkRef.blockName] : undefined;

  const initialRows = useMemo(() => {
    if (!blkRef) return [] as Array<{ tag: string; prompt: string; value: string; visible: boolean; height: number }>;
    const tags = new Map<string, { tag: string; prompt: string; value: string; visible: boolean; height: number }>();
    for (const def of blkDef?.attributes || []) {
      const meta = blkRef.attributeMeta?.[def.tag];
      tags.set(def.tag, {
        tag: def.tag,
        prompt: def.prompt || def.tag,
        value: blkRef.attributes?.[def.tag] ?? def.defaultValue ?? '',
        visible: meta?.visible ?? !def.invisible,
        height: meta?.height ?? def.height ?? 180,
      });
    }
    for (const [k, v] of Object.entries(blkRef.attributes || {})) {
      if (!tags.has(k)) {
        const meta = blkRef.attributeMeta?.[k];
        tags.set(k, {
          tag: k,
          prompt: k,
          value: v,
          visible: meta?.visible ?? true,
          height: meta?.height ?? 180,
        });
      }
    }
    return Array.from(tags.values());
  }, [blkDef, blkRef]);

  const [rows, setRows] = useState(initialRows);
  const [newTag, setNewTag] = useState('');
  const [newVal, setNewVal] = useState('');

  if (!blkRef) {
    return (
      <SysModalShell title="Enhanced Attribute Editor (EATTEDIT)" onClose={onClose}>
        <p className="text-[#94a3b8]">Select a Block Reference first, then run EATTEDIT.</p>
      </SysModalShell>
    );
  }

  const applyChanges = () => {
    const attributes: Record<string, string> = {};
    const attributeMeta: BlockRefEntity['attributeMeta'] = { ...(blkRef.attributeMeta || {}) };
    for (const r of rows) {
      attributes[r.tag] = r.value;
      attributeMeta[r.tag] = {
        ...(attributeMeta[r.tag] || {}),
        visible: r.visible,
        height: r.height,
      };
    }
    onUpdateSpaceEntities(
      (ents) => ents.map((e) => (e.id === blkRef.id ? { ...blkRef, attributes, attributeMeta } : e)),
      true
    );
    onNotify(`Updated attributes on block "${blkRef.blockName}".`, 'success');
    onClose();
  };

  return (
    <SysModalShell title={`Enhanced Attribute Editor — ${blkRef.blockName}`} subtitle="Edit block attribute values, visibility, and text heights" onClose={onClose}>
      <div className="space-y-3">
        <div className="bg-[#12161c] border border-[#2a3240] rounded divide-y divide-[#1f2531] max-h-60 overflow-y-auto cad-scroll">
          {rows.length === 0 ? (
            <div className="p-4 text-center text-[#64748b]">No attributes on this block yet. Add one below.</div>
          ) : (
            rows.map((r, idx) => (
              <div key={r.tag} className="p-2 grid grid-cols-1 sm:grid-cols-[110px_1fr_76px_auto] gap-2 items-center">
                <div>
                  <div className="font-mono-cad font-semibold text-[#38bdf8]">{r.tag}</div>
                  <div className="text-[10px] text-[#94a3b8] truncate">{r.prompt}</div>
                </div>
                <input
                  type="text"
                  value={r.value}
                  onChange={(e) => setRows((prev) => prev.map((x, i) => (i === idx ? { ...x, value: e.target.value } : x)))}
                  className="bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
                />
                <input
                  type="number"
                  min="1"
                  step="10"
                  value={r.height}
                  onChange={(e) => setRows((prev) => prev.map((x, i) => (i === idx ? { ...x, height: Math.max(1, Number(e.target.value) || 180) } : x)))}
                  title="Attribute Text Height"
                  className="bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white font-mono-cad"
                />
                <button
                  type="button"
                  onClick={() => setRows((prev) => prev.map((x, i) => (i === idx ? { ...x, visible: !x.visible } : x)))}
                  className="p-1.5 rounded bg-[#1b222e] hover:bg-[#273142] text-[#cbd5e1]"
                  title={r.visible ? 'Visible' : 'Hidden'}
                >
                  {r.visible ? <Eye size={13} className="text-[#38bdf8]" /> : <EyeOff size={13} className="text-[#64748b]" />}
                </button>
              </div>
            ))
          )}
        </div>

        <div className="flex gap-2 bg-[#12161c] border border-[#2a3240] rounded p-2">
          <input
            type="text"
            placeholder="Add tag (e.g. MARK)"
            value={newTag}
            onChange={(e) => setNewTag(e.target.value)}
            className="w-36 bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad"
          />
          <input
            type="text"
            placeholder="Value"
            value={newVal}
            onChange={(e) => setNewVal(e.target.value)}
            className="flex-1 bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1"
          />
          <button
            type="button"
            onClick={() => {
              const clean = newTag.trim().toUpperCase().replace(/\s+/g, '_');
              if (!clean) return;
              setRows((prev) => [
                ...prev.filter((x) => x.tag !== clean),
                { tag: clean, prompt: clean, value: newVal, visible: true, height: 180 },
              ]);
              setNewTag('');
              setNewVal('');
            }}
            className="px-3 py-1 rounded bg-[#223044] hover:bg-[#2c3f58] text-[#7dd3fc]"
          >
            Add Attribute
          </button>
        </div>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded bg-[#2a313e] text-[#cbd5e1]">Cancel</button>
          <button type="button" onClick={applyChanges} className="px-4 py-1.5 rounded bg-[#38bdf8] text-[#0f172a] font-semibold">Apply</button>
        </div>
      </div>
    </SysModalShell>
  );
};

/* ============================================================================
 * 5. BLOCK EDITOR (BEDIT) & WRITE BLOCK EXPORT (WBLOCK)
 * ========================================================================== */
const BlockEditorModal: React.FC<{
  mode: 'bedit' | 'wblock';
  doc: DrawingDocument;
  initialBlockName?: string | null;
  selectedIds: Set<string>;
  onUpdate: CadSystemModalsProps['onUpdate'];
  onNotify: CadSystemModalsProps['onNotify'];
  onClose: () => void;
}> = ({ mode, doc, initialBlockName, selectedIds, onUpdate, onNotify, onClose }) => {
  const blockNames = Object.keys(doc.blocks);
  const [unitFilter, setUnitFilter] = useState<'ALL' | 'SI' | 'FPS'>('ALL');
  const [selectedName, setSelectedName] = useState<string>(
    (initialBlockName && doc.blocks[initialBlockName] ? initialBlockName : blockNames[0]) || ''
  );
  const filteredNames = blockNames.filter((bn) => {
    if (unitFilter === 'ALL') return true;
    return inferBlockUnitInfo(doc.blocks[bn]).unitSystem === unitFilter;
  });
  const activeDef: BlockDefinition | undefined = doc.blocks[selectedName];
  const activeUnitInfo = activeDef ? inferBlockUnitInfo(activeDef) : null;

  const [newAttrTag, setNewAttrTag] = useState('');
  const [newAttrPrompt, setNewAttrPrompt] = useState('');
  const [newAttrDefault, setNewAttrDefault] = useState('');
  const [newVisState, setNewVisState] = useState('');
  const [exportFormat, setExportFormat] = useState<'dwg' | 'dxf' | 'cadmaster'>('dwg');

  const patchBlock = (patch: Partial<BlockDefinition>) => {
    if (!activeDef) return;
    onUpdate(
      (prev) => ({
        ...prev,
        blocks: {
          ...prev.blocks,
          [activeDef.name]: { ...activeDef, ...patch },
        },
      }),
      true
    );
  };

  const handleInstallSystem = (sys: 'SI' | 'FPS' | 'BOTH') => {
    let added = 0;
    onUpdate((prev) => {
      const res = installUniversalPresetBlocks(prev, false, sys);
      added = res.addedCount;
      return res.nextDoc;
    }, true);
    onNotify(
      added > 0
        ? `Installed ${added} ${sys === 'BOTH' ? 'SI + FPS' : sys} universal preset block(s).`
        : `${sys === 'BOTH' ? 'SI + FPS' : sys} universal preset blocks already installed.`,
      'success'
    );
  };

  const handleConvertBlockUnits = (nextUnit: UnitName) => {
    if (!activeDef || !activeUnitInfo) return;
    if (activeUnitInfo.unit === nextUnit) return;
    const factor =
      activeUnitInfo.unit === 'unitless' || nextUnit === 'unitless'
        ? 1
        : getUnitScaleFactor(activeUnitInfo.unit, nextUnit);
    const scaled = scaleBlockDefinition(activeDef, factor, nextUnit);
    onUpdate(
      (prev) => ({
        ...prev,
        blocks: {
          ...prev.blocks,
          [activeDef.name]: scaled,
        },
      }),
      true
    );
    onNotify(`Converted "${activeDef.name}" from ${activeUnitInfo.unit} to ${nextUnit} (×${Number(factor.toPrecision(4))}).`, 'success');
  };

  const handleExportWblock = async () => {
    const spaceEnts = getActiveSpaceEnts(doc);
    const selEnts = spaceEnts.filter((e) => selectedIds.has(e.id));
    const exportEnts = activeDef ? activeDef.entities : selEnts;
    const stem = (activeDef?.name || 'BlockExport').replace(/[^A-Za-z0-9_-]/g, '_');
    const standaloneDoc: DrawingDocument = {
      ...doc,
      metadata: {
        ...doc.metadata,
        filename: `${stem}.${exportFormat}`,
        modifiedAt: new Date().toISOString(),
      },
      entities: exportEnts.map((e) => ({ ...e, id: createId(e.type) })),
      blocks: activeDef ? { [activeDef.name]: activeDef } : doc.blocks,
      activeLayoutId: 'model',
    };
    const res = await saveLocalFileWithPicker(`${stem}.${exportFormat}`, exportFormat, () => {
      if (exportFormat === 'dxf') {
        return { text: exportToDxf(standaloneDoc).dxfText || '', mimeType: 'application/dxf' };
      }
      return { text: serializeNativeDocument(standaloneDoc), mimeType: 'application/json' };
    });
    if (res.status === 'saved' || res.status === 'downloaded') {
      onNotify(`Exported WBLOCK "${res.fileName}".`, 'success');
      onClose();
    } else if (res.status === 'error') {
      onNotify(res.error, 'error');
    }
  };

  return (
    <SysModalShell
      title={mode === 'wblock' ? 'Write Block to File (WBLOCK)' : 'Block Definition Editor (BEDIT)'}
      subtitle={mode === 'wblock' ? 'Export a block definition or selected entities to a standalone CAD file' : 'Edit SI/FPS unit system, base point, attributes, and block metadata'}
      width="max-w-3xl"
      onClose={onClose}
    >
      <div className="grid grid-cols-1 md:grid-cols-[225px_1fr] gap-3">
        <div className="bg-[#12161c] border border-[#2a3240] rounded p-2 space-y-1.5 max-h-80 overflow-y-auto cad-scroll">
          <div className="text-[11px] font-semibold text-[#94a3b8] flex items-center justify-between gap-1">
            <span className="flex items-center gap-1">
              <Box size={12} /> Blocks ({filteredNames.length})
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleInstallSystem('SI')}
                className="px-1.5 py-0.5 rounded bg-[#0f2936] hover:bg-[#163a4d] border border-[#0284c7]/50 text-[#7dd3fc] text-[9.5px]"
                title="Install missing SI (Metric) universal blocks"
              >
                +SI
              </button>
              <button
                type="button"
                onClick={() => handleInstallSystem('FPS')}
                className="px-1.5 py-0.5 rounded bg-[#271f0f] hover:bg-[#3a2d15] border border-[#f59e0b]/45 text-[#fcd34d] text-[9.5px]"
                title="Install missing FPS (Imperial) universal blocks"
              >
                +FPS
              </button>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-0.5 bg-[#0d1015] p-0.5 rounded border border-[#242c38]">
            {(['ALL', 'SI', 'FPS'] as const).map((uf) => (
              <button
                key={uf}
                type="button"
                onClick={() => setUnitFilter(uf)}
                className={`py-0.5 rounded text-[10px] font-medium ${
                  unitFilter === uf ? 'bg-[#38bdf8]/20 text-white' : 'text-[#94a3b8] hover:text-white'
                }`}
              >
                {uf}
              </button>
            ))}
          </div>
          {filteredNames.length === 0 ? (
            <div className="text-[11px] text-[#64748b] p-2">No blocks in this unit filter.</div>
          ) : (
            filteredNames.map((bn) => {
              const info = inferBlockUnitInfo(doc.blocks[bn]);
              return (
                <button
                  key={bn}
                  type="button"
                  onClick={() => setSelectedName(bn)}
                  className={`w-full text-left px-2 py-1.5 rounded flex items-center justify-between gap-1 text-[11px] ${
                    bn === selectedName ? 'bg-[#38bdf8]/20 text-white border border-[#38bdf8]/60' : 'hover:bg-[#1d2430] text-[#cbd5e1]'
                  }`}
                >
                  <span className="truncate">{bn}</span>
                  <span className="text-[9.5px] text-[#7c8ea6] shrink-0 tabular-nums">
                    {info.unitSystem}·{info.unit}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {activeDef && activeUnitInfo ? (
          <div className="bg-[#12161c] border border-[#2a3240] rounded p-3 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="font-semibold text-white">{activeDef.name}</div>
                <div className="text-[10.5px] text-[#94a3b8] tabular-nums">
                  {activeDef.entities.length} objects · {(activeDef.attributes || []).length} attributes · {activeUnitInfo.unitSystem} ({activeUnitInfo.unit}) · INSUNITS ×{Number(computeBlockInsertUnitFactor(activeDef, doc.settings.units).toPrecision(4))} into {doc.settings.units}
                </div>
              </div>
              <label className="flex items-center gap-1.5 cursor-pointer text-[11px] shrink-0">
                <input
                  type="checkbox"
                  checked={Boolean(activeDef.annotative)}
                  onChange={(e) => patchBlock({ annotative: e.target.checked })}
                />
                <span>Annotative</span>
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <label className="space-y-1">
                <span className="text-[#94a3b8]">Unit System</span>
                <select
                  value={activeUnitInfo.unitSystem}
                  onChange={(e) => {
                    const nextSys = e.target.value as BlockUnitSystem;
                    const defaultUnit: UnitName =
                      nextSys === 'FPS' ? 'in' : nextSys === 'SI' ? 'mm' : 'unitless';
                    patchBlock({
                      unitSystem: nextSys,
                      unit: defaultUnit,
                      insunits: UNIT_DEFINITIONS[defaultUnit].insunits,
                    });
                  }}
                  className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
                >
                  <option value="SI">SI (Metric)</option>
                  <option value="FPS">FPS (Imperial)</option>
                  <option value="Unitless">Unitless</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[#94a3b8]">Block Unit (INSUNITS)</span>
                <select
                  value={activeUnitInfo.unit}
                  onChange={(e) => {
                    const nextU = e.target.value as UnitName;
                    patchBlock({
                      unit: nextU,
                      unitSystem: unitNameToBlockSystem(nextU),
                      insunits: UNIT_DEFINITIONS[nextU]?.insunits ?? 0,
                    });
                  }}
                  className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
                >
                  <option value="mm">mm (Millimeters · SI)</option>
                  <option value="cm">cm (Centimeters · SI)</option>
                  <option value="m">m (Meters · SI)</option>
                  <option value="in">in (Inches · FPS)</option>
                  <option value="ft">ft (Feet · FPS)</option>
                  <option value="unitless">Unitless</option>
                </select>
              </label>
              <div className="space-y-1 flex flex-col justify-end">
                <button
                  type="button"
                  onClick={() => handleConvertBlockUnits(doc.settings.units)}
                  disabled={activeUnitInfo.unit === doc.settings.units}
                  className="w-full px-2 py-1 rounded bg-[#1b2430] hover:bg-[#253345] disabled:opacity-40 border border-[#334155] text-[#7dd3fc] text-[10.5px] whitespace-nowrap"
                  title="Scale block geometry cleanly into current drawing units"
                >
                  Scale Geometry to {doc.settings.units}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <label className="space-y-1">
                <span className="text-[#94a3b8]">Base Point X</span>
                <input
                  type="number"
                  value={activeDef.basePoint.x}
                  onChange={(e) => patchBlock({ basePoint: { ...activeDef.basePoint, x: Number(e.target.value) || 0 } })}
                  className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[#94a3b8]">Base Point Y</span>
                <input
                  type="number"
                  value={activeDef.basePoint.y}
                  onChange={(e) => patchBlock({ basePoint: { ...activeDef.basePoint, y: Number(e.target.value) || 0 } })}
                  className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[#94a3b8]">Category</span>
                <select
                  value={activeDef.category || 'General'}
                  onChange={(e) => patchBlock({ category: e.target.value as BlockCategory })}
                  className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
                >
                  {UNIVERSAL_BLOCK_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[#94a3b8]">Description</span>
                <input
                  type="text"
                  value={activeDef.description || ''}
                  onChange={(e) => patchBlock({ description: e.target.value })}
                  className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1"
                />
              </label>
            </div>

            <div className="border-t border-[#262d3b] pt-2 space-y-2">
              <div className="text-[11px] font-semibold text-[#94a3b8]">Block Attribute Definitions</div>
              <div className="max-h-28 overflow-y-auto cad-scroll space-y-1">
                {(activeDef.attributes || []).map((attr: BlockAttributeDef, idx: number) => (
                  <div key={`${attr.tag}_${idx}`} className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-[#0e1116] border border-[#28313f] text-[11px]">
                    <span className="font-mono-cad text-[#38bdf8]">{attr.tag}</span>
                    <span className="text-[#94a3b8] truncate flex-1">{attr.prompt} ({attr.defaultValue})</span>
                    <button
                      type="button"
                      onClick={() => patchBlock({ attributes: (activeDef.attributes || []).filter((_, i) => i !== idx) })}
                      className="text-[#fca5a5] hover:text-white"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-[1fr_1fr_1fr_auto] gap-1.5">
                <input type="text" placeholder="TAG" value={newAttrTag} onChange={(e) => setNewAttrTag(e.target.value)} className="bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad text-[11px]" />
                <input type="text" placeholder="Prompt" value={newAttrPrompt} onChange={(e) => setNewAttrPrompt(e.target.value)} className="bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-[11px]" />
                <input type="text" placeholder="Default" value={newAttrDefault} onChange={(e) => setNewAttrDefault(e.target.value)} className="bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-[11px]" />
                <button
                  type="button"
                  onClick={() => {
                    const clean = newAttrTag.trim().toUpperCase().replace(/\s+/g, '_');
                    if (!clean) return;
                    const nextAttr: BlockAttributeDef = {
                      tag: clean,
                      prompt: newAttrPrompt.trim() || clean,
                      defaultValue: newAttrDefault,
                      position: { x: activeDef.basePoint.x, y: activeDef.basePoint.y - 250 },
                      height: 180,
                    };
                    patchBlock({ attributes: [...(activeDef.attributes || []), nextAttr] });
                    setNewAttrTag('');
                    setNewAttrPrompt('');
                    setNewAttrDefault('');
                  }}
                  className="px-2.5 py-1 rounded bg-[#233246] hover:bg-[#2d415c] text-[#7dd3fc]"
                >
                  Add
                </button>
              </div>
            </div>

            {mode === 'bedit' && (
              <div className="border-t border-[#262d3b] pt-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#94a3b8]">Dynamic Block Actions & Visibility States</span>
                  <div className="flex items-center gap-2 text-[10.5px]">
                    <button
                      type="button"
                      onClick={() => {
                        const existing = activeDef.dynamicParams || [];
                        const hasFlip = existing.some((p) => p.kind === 'flip');
                        patchBlock({
                          dynamicParams: hasFlip
                            ? existing.filter((p) => p.kind !== 'flip')
                            : [...existing, { id: createId('dynp'), kind: 'flip', label: 'Flip X/Y', axis: 'x', options: ['Normal', 'Flipped'] }],
                        });
                      }}
                      className={`px-2 py-0.5 rounded border text-[10px] ${
                        (activeDef.dynamicParams || []).some((p) => p.kind === 'flip')
                          ? 'bg-[#0c293a] border-[#38bdf8] text-[#7dd3fc]'
                          : 'bg-[#0e1116] border-[#333c4d] text-[#94a3b8]'
                      }`}
                    >
                      + Flip Action
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const existing = activeDef.dynamicParams || [];
                        const hasLinear = existing.some((p) => p.kind === 'linear');
                        patchBlock({
                          dynamicParams: hasLinear
                            ? existing.filter((p) => p.kind !== 'linear')
                            : [...existing, { id: createId('dynp'), kind: 'linear', label: 'Stretch Scale', axis: 'x', minVal: 0.25, maxVal: 5, value: 1 }],
                        });
                      }}
                      className={`px-2 py-0.5 rounded border text-[10px] ${
                        (activeDef.dynamicParams || []).some((p) => p.kind === 'linear')
                          ? 'bg-[#0c293a] border-[#38bdf8] text-[#7dd3fc]'
                          : 'bg-[#0e1116] border-[#333c4d] text-[#94a3b8]'
                      }`}
                    >
                      + Stretch Action
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  {(activeDef.visibilityStates || []).map((vs) => (
                    <span
                      key={vs}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10.5px] border ${
                        activeDef.activeVisibilityState === vs
                          ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-white'
                          : 'bg-[#0e1116] border-[#2c3545] text-[#cbd5e1]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => patchBlock({ activeVisibilityState: vs })}
                        className="hover:underline"
                        title="Set preview/default visibility state"
                      >
                        {vs}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const nextStates = (activeDef.visibilityStates || []).filter((s) => s !== vs);
                          patchBlock({
                            visibilityStates: nextStates,
                            activeVisibilityState:
                              activeDef.activeVisibilityState === vs ? nextStates[0] : activeDef.activeVisibilityState,
                          });
                        }}
                        className="text-[#fca5a5] hover:text-white"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  <div className="flex items-center gap-1 ml-auto">
                    <input
                      type="text"
                      value={newVisState}
                      onChange={(e) => setNewVisState(e.target.value)}
                      placeholder="New visibility state..."
                      className="w-36 bg-[#0e1116] border border-[#333c4d] rounded px-2 py-0.5 text-[10.5px]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const clean = newVisState.trim();
                        if (!clean) return;
                        const nextStates = Array.from(new Set([...(activeDef.visibilityStates || []), clean]));
                        patchBlock({
                          visibilityStates: nextStates,
                          activeVisibilityState: activeDef.activeVisibilityState || clean,
                        });
                        setNewVisState('');
                      }}
                      className="px-2 py-0.5 rounded bg-[#233246] hover:bg-[#2d415c] text-[#7dd3fc] text-[10.5px]"
                    >
                      + State
                    </button>
                  </div>
                </div>

                {(activeDef.visibilityStates || []).length > 0 && activeDef.entities.length > 0 && (
                  <div className="max-h-24 overflow-y-auto cad-scroll space-y-1 bg-[#0e1116] border border-[#232b38] rounded p-1.5">
                    {activeDef.entities.slice(0, 18).map((be, idx) => (
                      <div key={be.id} className="flex items-center justify-between gap-2 text-[10.5px] px-1">
                        <span className="font-mono-cad text-[#cbd5e1] truncate">
                          #{idx + 1} {be.type.toUpperCase()}
                        </span>
                        <select
                          value={be.layerId.startsWith('VIS_') ? be.layerId.slice(4) : '__ALL__'}
                          onChange={(e) => {
                            const val = e.target.value;
                            const nextLayerId = val === '__ALL__' ? '0' : `VIS_${val}`;
                            patchBlock({
                              entities: activeDef.entities.map((item) =>
                                item.id === be.id ? { ...item, layerId: nextLayerId } : item
                              ),
                            });
                          }}
                          className="bg-[#161c26] border border-[#2f394a] rounded px-1.5 py-0.5 text-[10px] text-[#7dd3fc]"
                        >
                          <option value="__ALL__">Visible in ALL States</option>
                          {(activeDef.visibilityStates || []).map((vs) => (
                            <option key={vs} value={vs}>
                              Only in "{vs}"
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {mode === 'wblock' && (
              <div className="border-t border-[#262d3b] pt-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[#94a3b8]">Export Format:</span>
                  <select
                    value={exportFormat}
                    onChange={(e) => setExportFormat(e.target.value as 'dwg' | 'dxf' | 'cadmaster')}
                    className="bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
                  >
                    <option value="dwg">AutoCAD Drawing (.dwg)</option>
                    <option value="dxf">AutoCAD DXF (.dxf)</option>
                    <option value="cadmaster">CAD MASTER (.cadmaster)</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => void handleExportWblock()}
                  className="px-3.5 py-1.5 rounded bg-[#38bdf8] text-[#0f172a] font-semibold flex items-center gap-1.5"
                >
                  <Download size={13} /> Write Block File...
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-[#12161c] border border-[#2a3240] rounded p-4 flex flex-col justify-center items-center gap-2 text-[#94a3b8]">
            <p>Select objects or create a block with BLOCK command first.</p>
            {mode === 'wblock' && selectedIds.size > 0 && (
              <button
                type="button"
                onClick={() => void handleExportWblock()}
                className="px-3 py-1.5 rounded bg-[#38bdf8] text-[#0f172a] font-semibold"
              >
                Export {selectedIds.size} Selected Object(s)...
              </button>
            )}
          </div>
        )}
      </div>
      <div className="mt-3 flex justify-end">
        <button type="button" onClick={onClose} className="px-4 py-1.5 rounded bg-[#2a313e] text-white">Done</button>
      </div>
    </SysModalShell>
  );
};

/* ============================================================================
 * 6. MULTILEADER STYLE MANAGER (MLEADERSTYLE)
 * ========================================================================== */
const MLeaderStyleModal: React.FC<{
  doc: DrawingDocument;
  onUpdate: CadSystemModalsProps['onUpdate'];
  onUpdateSpaceEntities: CadSystemModalsProps['onUpdateSpaceEntities'];
  onNotify: CadSystemModalsProps['onNotify'];
  onClose: () => void;
}> = ({ doc, onUpdate, onUpdateSpaceEntities, onNotify, onClose }) => {
  const styles = doc.mleaderStyles || [];
  const textStyles = doc.textStyles || [];
  const blockNames = useMemo(() => Object.keys(doc.blocks || {}).sort(), [doc.blocks]);
  const [selectedId, setSelectedId] = useState<string>(doc.activeMLeaderStyleId || styles[0]?.id || '');
  const [newName, setNewName] = useState('');
  const [activeTab, setActiveTab] = useState<'format' | 'structure' | 'content'>('format');
  const active = styles.find((s) => s.id === selectedId) || styles[0];

  const patch = (p: Partial<MLeaderStyle>) => {
    if (!active) return;
    onUpdate(
      (prev) => ({
        ...prev,
        mleaderStyles: (prev.mleaderStyles || []).map((s) => (s.id === active.id ? { ...s, ...p } : s)),
      }),
      true
    );
  };

  const applyToExisting = () => {
    if (!active) return;
    let updatedCount = 0;
    onUpdateSpaceEntities((ents) =>
      ents.map((e) => {
        if (e.type === 'leader' && (e.styleId === active.id || (!e.styleId && active.id === 'ml_standard'))) {
          updatedCount += 1;
          return applyStyleToLeaderEntity(e, active);
        }
        return e;
      })
    );
    onNotify(
      updatedCount > 0
        ? `Updated ${updatedCount} existing leader${updatedCount === 1 ? '' : 's'} with style "${active.name}".`
        : `No leaders currently use style "${active.name}".`,
      updatedCount > 0 ? 'success' : undefined
    );
  };

  const deleteActiveStyle = () => {
    if (!active || styles.length <= 1) return;
    const remaining = styles.filter((s) => s.id !== active.id);
    const fallbackId = remaining[0].id;
    onUpdate(
      (prev) => ({
        ...prev,
        mleaderStyles: remaining,
        activeMLeaderStyleId: prev.activeMLeaderStyleId === active.id ? fallbackId : prev.activeMLeaderStyleId,
      }),
      true
    );
    setSelectedId(fallbackId);
    onNotify(`Deleted Multileader style "${active.name}".`, 'success');
  };

  const activeFrame = active ? resolveEffectiveFrameStyle(active.frameStyle, active.boxed) : 'none';
  const previewOpts = active
    ? leaderOptionsFromStyle(active, active.textHeight, true, doc.activeTextStyleId || 'txt_standard')
    : null;

  return (
    <SysModalShell
      title="Multileader Style Manager (MLEADERSTYLE)"
      subtitle="Configure AutoCAD leader format, structure, arrowhead symbol, scale, and MText/block content"
      width="max-w-4xl"
      onClose={onClose}
    >
      <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-3">
        <div className="bg-[#12161c] border border-[#2a3240] rounded p-2 space-y-2">
          <div className="space-y-1 max-h-72 overflow-y-auto cad-scroll">
            {styles.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedId(s.id)}
                className={`w-full text-left px-2 py-1.5 rounded flex items-center justify-between text-[11px] ${
                  s.id === active?.id ? 'bg-[#38bdf8]/20 text-white border border-[#38bdf8]/60' : 'hover:bg-[#1d2430] text-[#cbd5e1]'
                }`}
              >
                <span className="truncate">{s.name}</span>
                {doc.activeMLeaderStyleId === s.id && <Check size={11} className="text-[#38bdf8] shrink-0" />}
              </button>
            ))}
          </div>
          <div className="flex gap-1 pt-1 border-t border-[#272f3d]">
            <input
              type="text"
              placeholder="New style..."
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="flex-1 min-w-0 bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-[11px]"
            />
            <button
              type="button"
              onClick={() => {
                const clean = newName.trim() || `ML_${styles.length + 1}`;
                const created: MLeaderStyle = {
                  ...(active || {
                    leaderType: 'straight',
                    maxPoints: 2,
                    hasArrowhead: true,
                    arrowStyle: 'closed',
                    arrowSize: 180,
                    hasDogleg: true,
                    doglegLength: 300,
                    landingGap: 100,
                    overallScale: 1,
                    extendLeaderToText: false,
                    breakSize: 0,
                    blockScale: 1,
                    blockRotation: 0,
                    textHeight: 200,
                    textColor: '#f8fafc',
                    leaderColor: 'BYLAYER',
                    contentType: 'mtext',
                    textAttachment: 'middle',
                    textAlign: 'auto',
                    lineSpacingFactor: 1.25,
                    frameStyle: 'none',
                    boxed: false,
                    backgroundMask: false,
                    annotative: false,
                  }),
                  id: createId('mlstyle'),
                  name: clean,
                };
                onUpdate(
                  (prev) => ({
                    ...prev,
                    mleaderStyles: [...(prev.mleaderStyles || []), created],
                    activeMLeaderStyleId: created.id,
                  }),
                  true
                );
                setSelectedId(created.id);
                setNewName('');
              }}
              className="px-2 py-1 rounded bg-[#38bdf8] text-[#0f172a] font-semibold"
              title="Create new style"
            >
              <Plus size={12} />
            </button>
          </div>
        </div>

        {active && previewOpts && (
          <div className="bg-[#12161c] border border-[#2a3240] rounded p-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-semibold text-white">{active.name}</div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onUpdate((prev) => ({ ...prev, activeMLeaderStyleId: active.id }), false);
                    onNotify(`Set active Multileader style "${active.name}".`, 'success');
                  }}
                  className="px-2.5 py-1 rounded bg-[#0f2936] hover:bg-[#163a4d] border border-[#0284c7]/60 text-[#7dd3fc] text-[11px]"
                >
                  Set Current
                </button>
                <button
                  type="button"
                  onClick={applyToExisting}
                  className="px-2.5 py-1 rounded bg-[#1c2432] hover:bg-[#263144] border border-[#334155] text-[#e2e8f0] text-[11px] flex items-center gap-1"
                >
                  <RefreshCw size={11} /> Apply to Existing
                </button>
                {styles.length > 1 && (
                  <button
                    type="button"
                    onClick={deleteActiveStyle}
                    className="p-1.5 rounded bg-[#2a1c22] hover:bg-[#3f222b] text-[#fca5a5]"
                    title="Delete style"
                  >
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
            </div>

            <LeaderPreviewSvg
              text={active.defaultText || (active.contentType === 'block' ? 'A1' : `${active.name.toUpperCase()}\nNOTE LINE 2`)}
              options={previewOpts}
              isMulti
              side="right"
              doc={doc}
              height={112}
            />

            <div className="flex items-center gap-1 border-b border-[#263040] bg-[#0e1218] px-1 pt-1 rounded-t">
              {(
                [
                  { id: 'format', label: 'Leader Format' },
                  { id: 'structure', label: 'Leader Structure' },
                  { id: 'content', label: 'Content' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 text-[11px] font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === tab.id
                      ? 'border-[#38bdf8] text-white bg-[#141a24]'
                      : 'border-transparent text-[#94a3b8] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeTab === 'format' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-[11px]">
                <label className="space-y-1">
                  <span className="text-[#94a3b8]">Leader Line Type</span>
                  <select
                    value={active.leaderType || 'straight'}
                    onChange={(e) => patch({ leaderType: e.target.value as LeaderLineType })}
                    className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
                  >
                    <option value="straight">Straight</option>
                    <option value="spline">Spline</option>
                    <option value="none">None</option>
                  </select>
                </label>
                <div className="space-y-1">
                  <span className="text-[#94a3b8] block">Arrowhead Symbol</span>
                  <ArrowStylePicker
                    ariaLabel="Multileader Arrowhead Symbol"
                    value={active.hasArrowhead !== false ? active.arrowStyle : 'none'}
                    onChange={(v) => patch({ arrowStyle: v, hasArrowhead: v !== 'none' })}
                  />
                </div>
                <label className="space-y-1">
                  <span className="text-[#94a3b8]">Arrow Size</span>
                  <input
                    type="number"
                    min="0.1"
                    step="20"
                    value={active.arrowSize}
                    onChange={(e) => patch({ arrowSize: Math.max(0.05, Number(e.target.value) || 180) })}
                    className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad tabular-nums"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[#94a3b8]">Break Size</span>
                  <input
                    type="number"
                    min="0"
                    step="10"
                    value={active.breakSize ?? 0}
                    onChange={(e) => patch({ breakSize: Math.max(0, Number(e.target.value) || 0) })}
                    className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad tabular-nums"
                  />
                </label>
                <div className="space-y-1">
                  <span className="text-[#94a3b8] block">Leader Color</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={active.leaderColor.startsWith('#') ? active.leaderColor : '#38bdf8'}
                      onChange={(e) => patch({ leaderColor: e.target.value })}
                      className="w-7 h-6 bg-[#0e1116] border border-[#333c4d] rounded p-0.5 cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() => patch({ leaderColor: 'BYLAYER' })}
                      className={`px-2 py-1 rounded text-[10px] border ${
                        active.leaderColor === 'BYLAYER'
                          ? 'border-[#38bdf8] bg-[#38bdf8]/15 text-white'
                          : 'border-[#333c4d] text-[#94a3b8]'
                      }`}
                    >
                      ByLayer
                    </button>
                  </div>
                </div>
                <div className="flex items-end pb-1">
                  <label className="flex items-center gap-1.5 cursor-pointer text-[#cbd5e1]">
                    <input
                      type="checkbox"
                      checked={active.hasArrowhead !== false}
                      onChange={(e) => patch({ hasArrowhead: e.target.checked })}
                    />
                    <span>Show Arrowhead</span>
                  </label>
                </div>
              </div>
            )}

            {activeTab === 'structure' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-[11px]">
                <label className="space-y-1">
                  <span className="text-[#94a3b8]">Max Leader Points</span>
                  <select
                    value={active.maxPoints ?? 2}
                    onChange={(e) => patch({ maxPoints: Number(e.target.value) })}
                    className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
                  >
                    <option value={2}>2 Points (Quick)</option>
                    <option value={3}>3 Points (Bend)</option>
                    <option value={0}>Unlimited (Enter)</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[#94a3b8]">Arm Angle Preset</span>
                  <select
                    value={active.leaderAnglePreset == null ? 'free' : String(active.leaderAnglePreset)}
                    onChange={(e) =>
                      patch({ leaderAnglePreset: e.target.value === 'free' ? null : Number(e.target.value) })
                    }
                    className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
                  >
                    {LEADER_ANGLE_PRESETS.map((ang) => (
                      <option key={ang === null ? 'free' : ang} value={ang === null ? 'free' : String(ang)}>
                        {ang === null ? 'Free Angle' : `${ang}°`}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[#94a3b8]">Overall Scale</span>
                  <input
                    type="number"
                    min="0.05"
                    step="0.25"
                    value={active.overallScale ?? 1}
                    onChange={(e) => patch({ overallScale: Math.max(0.05, Number(e.target.value) || 1) })}
                    className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad tabular-nums"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[#94a3b8]">Dogleg Distance</span>
                  <input
                    type="number"
                    min="0"
                    step="50"
                    disabled={active.hasDogleg === false}
                    value={active.doglegLength}
                    onChange={(e) => patch({ doglegLength: Math.max(0, Number(e.target.value) || 0) })}
                    className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad tabular-nums disabled:opacity-45"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[#94a3b8]">Landing Gap</span>
                  <input
                    type="number"
                    min="0"
                    step="25"
                    value={active.landingGap}
                    onChange={(e) => patch({ landingGap: Math.max(0, Number(e.target.value) || 0) })}
                    className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad tabular-nums"
                  />
                </label>
                <div className="flex flex-col justify-end gap-1.5 pb-0.5">
                  <label className="flex items-center gap-1.5 cursor-pointer text-[#cbd5e1]">
                    <input
                      type="checkbox"
                      checked={active.hasDogleg !== false}
                      onChange={(e) => patch({ hasDogleg: e.target.checked })}
                    />
                    <span>Include Dogleg Landing</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer text-[#cbd5e1]">
                    <input
                      type="checkbox"
                      checked={Boolean(active.annotative)}
                      onChange={(e) => patch({ annotative: e.target.checked })}
                    />
                    <span>Annotative Scale</span>
                  </label>
                </div>
              </div>
            )}

            {activeTab === 'content' && (
              <div className="space-y-3 text-[11px]">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <label className="space-y-1">
                    <span className="text-[#94a3b8]">Multileader Type</span>
                    <select
                      value={active.contentType}
                      onChange={(e) => patch({ contentType: e.target.value as MLeaderStyle['contentType'] })}
                      className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
                    >
                      <option value="mtext">MText</option>
                      <option value="block">Tag Bubble / Block</option>
                      <option value="none">None</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#94a3b8]">Text Style</span>
                    <select
                      value={active.textStyleId || doc.activeTextStyleId || 'txt_standard'}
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
                    <span className="text-[#94a3b8]">Text Height</span>
                    <input
                      type="number"
                      min="0.1"
                      step="20"
                      value={active.textHeight}
                      onChange={(e) => patch({ textHeight: Math.max(0.05, Number(e.target.value) || 200) })}
                      className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad tabular-nums"
                    />
                  </label>

                  {active.contentType === 'mtext' && (
                    <>
                      <label className="space-y-1">
                        <span className="text-[#94a3b8]">Leader Connection</span>
                        <select
                          value={active.textAttachment || 'middle'}
                          onChange={(e) => patch({ textAttachment: e.target.value as LeaderAttachmentMode })}
                          className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
                        >
                          <option value="top">Middle of Top Line</option>
                          <option value="middle">Middle of Text</option>
                          <option value="bottom">Middle of Bottom Line</option>
                          <option value="underline_top">Underline Top Line</option>
                          <option value="underline_bottom">Underline Bottom Line</option>
                        </select>
                      </label>
                      <label className="space-y-1">
                        <span className="text-[#94a3b8]">Text Justification</span>
                        <select
                          value={active.textAlign || 'auto'}
                          onChange={(e) => patch({ textAlign: e.target.value as NonNullable<MLeaderStyle['textAlign']> })}
                          className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
                        >
                          <option value="auto">Auto</option>
                          <option value="left">Left</option>
                          <option value="center">Center</option>
                          <option value="right">Right</option>
                        </select>
                      </label>
                      <label className="space-y-1">
                        <span className="text-[#94a3b8]">Frame Style</span>
                        <select
                          value={activeFrame}
                          onChange={(e) => {
                            const fs = e.target.value as LeaderFrameStyle;
                            patch({ frameStyle: fs, boxed: fs !== 'none' });
                          }}
                          className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
                        >
                          <option value="none">None</option>
                          <option value="rect">Rectangle</option>
                          <option value="rounded">Rounded</option>
                          <option value="capsule">Capsule</option>
                        </select>
                      </label>
                      <label className="space-y-1">
                        <span className="text-[#94a3b8]">Wrap Width (0 = off)</span>
                        <input
                          type="number"
                          min="0"
                          step="100"
                          value={active.textWidth ?? 0}
                          onChange={(e) => patch({ textWidth: Math.max(0, Number(e.target.value) || 0) })}
                          className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad tabular-nums"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[#94a3b8]">Line Spacing</span>
                        <input
                          type="number"
                          min="0.8"
                          max="3"
                          step="0.05"
                          value={active.lineSpacingFactor ?? 1.25}
                          onChange={(e) =>
                            patch({ lineSpacingFactor: Math.max(0.8, Math.min(3, Number(e.target.value) || 1.25)) })
                          }
                          className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad tabular-nums"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[#94a3b8]">Text Rotation (°)</span>
                        <select
                          value={String(active.textRotation ?? 0)}
                          onChange={(e) => patch({ textRotation: Number(e.target.value) || 0 })}
                          className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white font-mono-cad"
                        >
                          {LEADER_TEXT_ROTATION_PRESETS.map((ang) => (
                            <option key={ang} value={String(ang)}>
                              {ang}°
                            </option>
                          ))}
                          {!LEADER_TEXT_ROTATION_PRESETS.includes(active.textRotation ?? 0) && (
                            <option value={String(active.textRotation ?? 0)}>{active.textRotation}°</option>
                          )}
                        </select>
                      </label>
                      <label className="space-y-1">
                        <span className="text-[#94a3b8]">Default Text</span>
                        <input
                          type="text"
                          value={active.defaultText || ''}
                          placeholder="DETAIL CALLOUT"
                          onChange={(e) => patch({ defaultText: e.target.value })}
                          className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[#94a3b8]">Prefix Field</span>
                        <input
                          type="text"
                          value={active.textPrefix || ''}
                          placeholder="e.g. NOTE: "
                          onChange={(e) => patch({ textPrefix: e.target.value })}
                          className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[#94a3b8]">Suffix Field</span>
                        <input
                          type="text"
                          value={active.textSuffix || ''}
                          placeholder="e.g.  (TYP.)"
                          onChange={(e) => patch({ textSuffix: e.target.value })}
                          className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[#94a3b8]">Affix Scope</span>
                        <select
                          value={active.prefixSuffixMode || 'callout'}
                          onChange={(e) => patch({ prefixSuffixMode: e.target.value as LeaderPrefixSuffixMode })}
                          className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
                        >
                          <option value="callout">Whole Callout</option>
                          <option value="each_line">Every Line</option>
                        </select>
                      </label>
                    </>
                  )}

                  {active.contentType === 'block' && (
                    <>
                      <label className="space-y-1">
                        <span className="text-[#94a3b8]">Tag / Block Shape</span>
                        <select
                          value={active.tagShape || 'circle'}
                          onChange={(e) => patch({ tagShape: e.target.value as LeaderTagShape })}
                          className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
                        >
                          <option value="circle">Circle Bubble</option>
                          <option value="hexagon">Hexagon Tag</option>
                          <option value="square">Square Box</option>
                          <option value="triangle">Triangle Callout</option>
                          <option value="diamond">Diamond Mark</option>
                          <option value="slot">Slot / Stadium</option>
                          <option value="block">Drawing Block</option>
                        </select>
                      </label>
                      <label className="space-y-1">
                        <span className="text-[#94a3b8]">Tag Size</span>
                        <input
                          type="number"
                          min="0.1"
                          step="20"
                          value={active.tagSize ?? Math.round(active.textHeight * 1.1)}
                          onChange={(e) => patch({ tagSize: Math.max(0.1, Number(e.target.value) || active.textHeight) })}
                          className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad tabular-nums"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[#94a3b8]">Block Scale</span>
                        <input
                          type="number"
                          min="0.05"
                          step="0.25"
                          value={active.blockScale ?? 1}
                          onChange={(e) => patch({ blockScale: Math.max(0.05, Number(e.target.value) || 1) })}
                          className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad tabular-nums"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[#94a3b8]">Block Rotation (°)</span>
                        <input
                          type="number"
                          step="15"
                          value={active.blockRotation ?? 0}
                          onChange={(e) => patch({ blockRotation: Number(e.target.value) || 0 })}
                          className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad tabular-nums"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[#94a3b8]">Default Tag Value</span>
                        <input
                          type="text"
                          value={active.defaultText || ''}
                          placeholder="A1"
                          onChange={(e) => patch({ defaultText: e.target.value })}
                          className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1"
                        />
                      </label>
                      {active.tagShape === 'block' && (
                        <label className="space-y-1">
                          <span className="text-[#94a3b8]">Source Block</span>
                          <select
                            value={active.blockName || ''}
                            onChange={(e) => patch({ blockName: e.target.value || undefined })}
                            className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
                          >
                            <option value="">-- Select block --</option>
                            {blockNames.map((bn) => (
                              <option key={bn} value={bn}>
                                {bn}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                    </>
                  )}
                </div>

                {active.contentType !== 'none' && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 border-t border-[#242c39]">
                    {active.contentType === 'mtext' && (
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(active.extendLeaderToText)}
                          onChange={(e) => patch({ extendLeaderToText: e.target.checked })}
                        />
                        <span>Extend Leader to Text</span>
                      </label>
                    )}
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(active.backgroundMask)}
                        onChange={(e) => patch({ backgroundMask: e.target.checked })}
                      />
                      <span>Background Mask</span>
                    </label>
                    {active.backgroundMask && (
                      <div className="flex items-center gap-1">
                        <input
                          type="color"
                          value={active.backgroundMaskColor?.startsWith('#') ? active.backgroundMaskColor : '#0e1116'}
                          onChange={(e) => patch({ backgroundMaskColor: e.target.value })}
                          className="w-6 h-5 bg-transparent border-0 cursor-pointer"
                        />
                        {active.backgroundMaskColor && (
                          <button
                            type="button"
                            onClick={() => patch({ backgroundMaskColor: undefined })}
                            className="text-[10px] text-[#94a3b8] hover:text-white underline"
                          >
                            Auto
                          </button>
                        )}
                      </div>
                    )}
                    {active.contentType === 'mtext' && (
                      <div className="flex items-center gap-1">
                        <span className="text-[#94a3b8] mr-0.5">Format:</span>
                        <button
                          type="button"
                          onClick={() => patch({ fontBold: !active.fontBold })}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                            active.fontBold ? 'border-[#38bdf8] bg-[#38bdf8]/20 text-white' : 'border-[#333c4d] text-[#94a3b8]'
                          }`}
                        >
                          B
                        </button>
                        <button
                          type="button"
                          onClick={() => patch({ fontItalic: !active.fontItalic })}
                          className={`px-1.5 py-0.5 rounded text-[10px] italic border ${
                            active.fontItalic ? 'border-[#38bdf8] bg-[#38bdf8]/20 text-white' : 'border-[#333c4d] text-[#94a3b8]'
                          }`}
                        >
                          I
                        </button>
                        <button
                          type="button"
                          onClick={() => patch({ fontUnderline: !active.fontUnderline })}
                          className={`px-1.5 py-0.5 rounded text-[10px] underline border ${
                            active.fontUnderline ? 'border-[#38bdf8] bg-[#38bdf8]/20 text-white' : 'border-[#333c4d] text-[#94a3b8]'
                          }`}
                        >
                          U
                        </button>
                        <button
                          type="button"
                          onClick={() => patch({ fontStrikethrough: !active.fontStrikethrough })}
                          className={`px-1.5 py-0.5 rounded text-[10px] line-through border ${
                            active.fontStrikethrough ? 'border-[#38bdf8] bg-[#38bdf8]/20 text-white' : 'border-[#333c4d] text-[#94a3b8]'
                          }`}
                        >
                          S
                        </button>
                      </div>
                    )}
                    <div className="flex items-center gap-1">
                      <span className="text-[#94a3b8]">Text Color:</span>
                      <input
                        type="color"
                        value={active.textColor.startsWith('#') ? active.textColor : '#f8fafc'}
                        onChange={(e) => patch({ textColor: e.target.value })}
                        className="w-6 h-5 bg-transparent border-0 cursor-pointer"
                      />
                      <button
                        type="button"
                        onClick={() => patch({ textColor: 'BYLAYER' })}
                        className={`px-1.5 py-0.5 rounded text-[10px] border ${
                          active.textColor === 'BYLAYER'
                            ? 'border-[#38bdf8] text-white'
                            : 'border-[#333c4d] text-[#94a3b8]'
                        }`}
                      >
                        ByLayer
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
      <div className="mt-3 flex justify-end">
        <button type="button" onClick={onClose} className="px-4 py-1.5 rounded bg-[#38bdf8] text-[#0f172a] font-semibold">
          Done
        </button>
      </div>
    </SysModalShell>
  );
};

/* ============================================================================
 * 7. TABLE SPREADSHEET EDITOR (TABLEEDIT)
 * ========================================================================== */
const TableEditorModal: React.FC<{
  doc: DrawingDocument;
  selectedIds: Set<string>;
  targetEntityId?: string | null;
  onUpdateSpaceEntities: CadSystemModalsProps['onUpdateSpaceEntities'];
  onNotify: CadSystemModalsProps['onNotify'];
  onClose: () => void;
}> = ({ doc, selectedIds, targetEntityId, onUpdateSpaceEntities, onNotify, onClose }) => {
  const spaceEnts = getActiveSpaceEnts(doc);
  const srcTable = spaceEnts.find(
    (e): e is TableEntity =>
      e.type === 'table' && (targetEntityId ? e.id === targetEntityId : selectedIds.has(e.id))
  );

  const [draft, setDraft] = useState<TableEntity | null>(() =>
    srcTable
      ? {
          ...srcTable,
          cells: srcTable.cells.map((r) => [...r]),
          rowHeights: [...srcTable.rowHeights],
          colWidths: [...srcTable.colWidths],
          cellAlignments: { ...(srcTable.cellAlignments || {}) },
          cellFills: { ...(srcTable.cellFills || {}) },
          cellTextColors: { ...(srcTable.cellTextColors || {}) },
          mergedRanges: [...(srcTable.mergedRanges || [])],
        }
      : null
  );
  const [anchorCell, setAnchorCell] = useState<{ r: number; c: number }>({ r: 0, c: 0 });
  const [endCell, setEndCell] = useState<{ r: number; c: number }>({ r: 0, c: 0 });
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  if (!draft) {
    return (
      <SysModalShell title="Table Editor (TABLEEDIT)" onClose={onClose}>
        <p className="text-[#94a3b8]">Select a Table object first, then open Table Editor.</p>
      </SysModalShell>
    );
  }

  const r1 = Math.min(anchorCell.r, endCell.r);
  const r2 = Math.max(anchorCell.r, endCell.r);
  const c1 = Math.min(anchorCell.c, endCell.c);
  const c2 = Math.max(anchorCell.c, endCell.c);
  const activeKey = `${anchorCell.r},${anchorCell.c}`;

  const addRow = () => {
    const newRow = Array.from({ length: draft.cols }, () => '');
    setDraft({
      ...draft,
      rows: draft.rows + 1,
      cells: [...draft.cells, newRow],
      rowHeights: [...draft.rowHeights, draft.rowHeights[draft.rowHeights.length - 1] || 400],
    });
  };

  const deleteLastRow = () => {
    if (draft.rows <= 1) return;
    setDraft({
      ...draft,
      rows: draft.rows - 1,
      cells: draft.cells.slice(0, -1),
      rowHeights: draft.rowHeights.slice(0, -1),
      mergedRanges: (draft.mergedRanges || []).filter((m) => m.r2 < draft.rows - 1),
    });
  };

  const addCol = () => {
    setDraft({
      ...draft,
      cols: draft.cols + 1,
      cells: draft.cells.map((row) => [...row, '']),
      colWidths: [...draft.colWidths, draft.colWidths[draft.colWidths.length - 1] || 1800],
    });
  };

  const deleteLastCol = () => {
    if (draft.cols <= 1) return;
    setDraft({
      ...draft,
      cols: draft.cols - 1,
      cells: draft.cells.map((row) => row.slice(0, -1)),
      colWidths: draft.colWidths.slice(0, -1),
      mergedRanges: (draft.mergedRanges || []).filter((m) => m.c2 < draft.cols - 1),
    });
  };

  const mergeSelected = () => {
    if (r1 === r2 && c1 === c2) return;
    const filtered = (draft.mergedRanges || []).filter(
      (m) => m.r2 < r1 || m.r1 > r2 || m.c2 < c1 || m.c1 > c2
    );
    setDraft({ ...draft, mergedRanges: [...filtered, { r1, c1, r2, c2 }] });
  };

  const unmergeAtSelection = () => {
    setDraft({
      ...draft,
      mergedRanges: (draft.mergedRanges || []).filter(
        (m) => !(anchorCell.r >= m.r1 && anchorCell.r <= m.r2 && anchorCell.c >= m.c1 && anchorCell.c <= m.c2)
      ),
    });
  };

  const handleSave = () => {
    onUpdateSpaceEntities((ents) => ents.map((e) => (e.id === draft.id ? draft : e)), true);
    onNotify('Updated Table geometry and cells.', 'success');
    onClose();
  };

  const handleExportCsv = async () => {
    const csv = exportTableToCsv(draft);
    const res = await saveLocalFileWithPicker('Table_Export.json', 'json', () => ({ text: csv, mimeType: 'text/csv' }));
    if (res.status === 'saved' || res.status === 'downloaded') {
      onNotify(`Exported table CSV (${res.fileName}).`, 'success');
    }
  };

  return (
    <SysModalShell title="Table Spreadsheet Editor (TABLEEDIT)" subtitle="Edit cells, merge ranges, alignments, fills, row/col sizing & CSV exchange" width="max-w-4xl" onClose={onClose}>
      <input
        ref={csvInputRef}
        type="file"
        accept=".csv,.txt"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const parsed = parseTableCsv(await f.text());
          const rows = Math.max(1, parsed.length);
          const cols = Math.max(1, parsed[0]?.length || 1);
          setDraft({
            ...draft,
            rows,
            cols,
            cells: parsed,
            rowHeights: Array.from({ length: rows }, (_, i) => draft.rowHeights[i] || 400),
            colWidths: Array.from({ length: cols }, (_, i) => draft.colWidths[i] || 1800),
            mergedRanges: [],
          });
          onNotify(`Imported ${rows}×${cols} cells from CSV.`, 'success');
        }}
      />

      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-1.5 bg-[#12161c] border border-[#2a3240] rounded p-2">
          <button type="button" onClick={addRow} className="px-2 py-1 rounded bg-[#1d2533] hover:bg-[#283346] text-[#cbd5e1]">+ Row</button>
          <button type="button" onClick={deleteLastRow} className="px-2 py-1 rounded bg-[#1d2533] hover:bg-[#3a222a] text-[#fca5a5]">- Row</button>
          <button type="button" onClick={addCol} className="px-2 py-1 rounded bg-[#1d2533] hover:bg-[#283346] text-[#cbd5e1]">+ Col</button>
          <button type="button" onClick={deleteLastCol} className="px-2 py-1 rounded bg-[#1d2533] hover:bg-[#3a222a] text-[#fca5a5]">- Col</button>
          <span className="text-[#475569]">|</span>
          <button type="button" onClick={mergeSelected} className="px-2 py-1 rounded bg-[#1d2533] hover:bg-[#283346] text-[#7dd3fc]">Merge Range ({r1 + 1}:{c1 + 1}–{r2 + 1}:{c2 + 1})</button>
          <button type="button" onClick={unmergeAtSelection} className="px-2 py-1 rounded bg-[#1d2533] hover:bg-[#283346] text-[#cbd5e1]">Unmerge</button>
          <span className="text-[#475569]">|</span>
          <button type="button" onClick={() => csvInputRef.current?.click()} className="px-2 py-1 rounded bg-[#1d2533] hover:bg-[#283346] text-[#cbd5e1] flex items-center gap-1"><Upload size={11} /> Import CSV</button>
          <button type="button" onClick={() => void handleExportCsv()} className="px-2 py-1 rounded bg-[#1d2533] hover:bg-[#283346] text-[#cbd5e1] flex items-center gap-1"><Download size={11} /> Export CSV</button>
        </div>

        {/* Formatting Controls for Selected Cell + Table Style */}
        <div className="flex flex-wrap items-center gap-3 bg-[#12161c] border border-[#2a3240] rounded p-2 text-[11px]">
          <label className="flex items-center gap-1">
            <input type="checkbox" checked={Boolean(draft.titleRow)} onChange={(e) => setDraft({ ...draft, titleRow: e.target.checked })} />
            <span>Title Row</span>
          </label>
          <label className="flex items-center gap-1">
            <input type="checkbox" checked={draft.headerRow !== false} onChange={(e) => setDraft({ ...draft, headerRow: e.target.checked })} />
            <span>Header Row</span>
          </label>
          <label className="flex items-center gap-1">
            <span className="text-[#94a3b8]">Align ({anchorCell.r + 1},{anchorCell.c + 1}):</span>
            <select
              value={draft.cellAlignments?.[activeKey] || 'center'}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  cellAlignments: { ...(draft.cellAlignments || {}), [activeKey]: e.target.value as 'left' | 'center' | 'right' },
                })
              }
              className="bg-[#0e1116] border border-[#333c4d] rounded px-1.5 py-0.5 text-white"
            >
              <option value="left">Left</option>
              <option value="center">Center</option>
              <option value="right">Right</option>
            </select>
          </label>
          <label className="flex items-center gap-1">
            <span className="text-[#94a3b8]">Cell Fill:</span>
            <input
              type="color"
              value={draft.cellFills?.[activeKey] || '#1e293b'}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  cellFills: { ...(draft.cellFills || {}), [activeKey]: e.target.value },
                })
              }
              className="w-6 h-5 bg-transparent border-0"
            />
          </label>
          <label className="flex items-center gap-1">
            <span className="text-[#94a3b8]">Text Color:</span>
            <input
              type="color"
              value={draft.cellTextColors?.[activeKey] || '#f8fafc'}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  cellTextColors: { ...(draft.cellTextColors || {}), [activeKey]: e.target.value },
                })
              }
              className="w-6 h-5 bg-transparent border-0"
            />
          </label>
          <label className="flex items-center gap-1">
            <span className="text-[#94a3b8]">Border:</span>
            <input
              type="color"
              value={draft.borderColor || '#94a3b8'}
              onChange={(e) => setDraft({ ...draft, borderColor: e.target.value })}
              className="w-6 h-5 bg-transparent border-0"
            />
          </label>
        </div>

        {/* Spreadsheet Grid */}
        <div className="overflow-auto cad-scroll max-h-64 border border-[#2a3240] rounded bg-[#0e1116]">
          <table className="border-collapse w-full text-[11px]">
            <thead>
              <tr className="bg-[#161b24] text-[#94a3b8]">
                <th className="border border-[#262e3c] px-2 py-1 w-10">#</th>
                {Array.from({ length: draft.cols }, (_, ci) => (
                  <th key={ci} className="border border-[#262e3c] px-1.5 py-1 min-w-[110px]">
                    <div className="flex items-center justify-between gap-1">
                      <span>C{ci + 1}</span>
                      <input
                        type="number"
                        min="200"
                        step="100"
                        value={draft.colWidths[ci] || 1800}
                        onChange={(e) => {
                          const nextW = [...draft.colWidths];
                          nextW[ci] = Math.max(100, Number(e.target.value) || 1800);
                          setDraft({ ...draft, colWidths: nextW });
                        }}
                        title="Column Width"
                        className="w-14 bg-[#0e1116] border border-[#2f3848] rounded px-1 py-0.5 text-[10px] font-mono-cad text-right"
                      />
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {draft.cells.map((row, ri) => (
                <tr key={ri}>
                  <td className="border border-[#262e3c] bg-[#141922] px-1.5 py-1 text-center font-mono-cad text-[#94a3b8]">
                    <div>R{ri + 1}</div>
                  </td>
                  {row.map((val, ci) => {
                    const inSelection = ri >= r1 && ri <= r2 && ci >= c1 && ci <= c2;
                    return (
                      <td
                        key={`${ri}_${ci}`}
                        onClick={(ev) => {
                          if (ev.shiftKey) setEndCell({ r: ri, c: ci });
                          else {
                            setAnchorCell({ r: ri, c: ci });
                            setEndCell({ r: ri, c: ci });
                          }
                        }}
                        className={`border border-[#262e3c] p-0.5 ${inSelection ? 'ring-1 ring-inset ring-[#38bdf8] bg-[#38bdf8]/10' : ''}`}
                      >
                        <input
                          type="text"
                          value={val}
                          onChange={(e) => {
                            const nextCells = draft.cells.map((rItem, rIdx) =>
                              rIdx === ri ? rItem.map((cItem, cIdx) => (cIdx === ci ? e.target.value : cItem)) : rItem
                            );
                            setDraft({ ...draft, cells: nextCells });
                          }}
                          style={{
                            color: draft.cellTextColors?.[`${ri},${ci}`] || undefined,
                          }}
                          className="w-full bg-transparent px-1.5 py-1 text-white focus:outline-none"
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between text-[10.5px] text-[#94a3b8]">
          <span>Tip: Hold Shift + Click a second cell to select a range for Merging.</span>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="px-3 py-1.5 rounded bg-[#2a313e] text-[#cbd5e1]">Cancel</button>
            <button type="button" onClick={handleSave} className="px-4 py-1.5 rounded bg-[#38bdf8] text-[#0f172a] font-semibold flex items-center gap-1">
              <Table size={12} /> Apply Table
            </button>
          </div>
        </div>
      </div>
    </SysModalShell>
  );
};

/* HatchEditorModal migrated to ./HatchDialog.tsx */

/* ============================================================================
 * 9. OBJECT GROUP MANAGER (GROUP / PICKSTYLE)
 * ========================================================================== */
const GroupManagerModal: React.FC<{
  doc: DrawingDocument;
  selectedIds: Set<string>;
  onUpdate: CadSystemModalsProps['onUpdate'];
  onSelectIds: CadSystemModalsProps['onSelectIds'];
  onNotify: CadSystemModalsProps['onNotify'];
  onClose: () => void;
}> = ({ doc, selectedIds, onUpdate, onSelectIds, onNotify, onClose }) => {
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const groups = doc.groups || [];

  const handleCreateGroup = () => {
    if (selectedIds.size < 2) {
      onNotify('Select 2 or more objects first to create a Group.', 'error');
      return;
    }
    const ids = Array.from(selectedIds);
    const grp = createGroupFromIds(name, ids, groups, desc.trim() || undefined);
    onUpdate(
      (prev) => ({
        ...prev,
        groups: [...(prev.groups || []), grp],
        entities: prev.entities.map((e) => (selectedIds.has(e.id) ? { ...e, groupId: grp.id } : e)),
      }),
      true
    );
    setName('');
    setDesc('');
    onNotify(`Created Group "${grp.name}" with ${ids.length} object(s).`, 'success');
  };

  const toggleSelectable = (grp: EntityGroup) => {
    onUpdate(
      (prev) => ({
        ...prev,
        groups: (prev.groups || []).map((g) => (g.id === grp.id ? { ...g, selectable: !g.selectable } : g)),
      }),
      true
    );
  };

  const deleteGroup = (grp: EntityGroup) => {
    const idSet = new Set(grp.entityIds);
    onUpdate(
      (prev) => ({
        ...prev,
        groups: (prev.groups || []).filter((g) => g.id !== grp.id),
        entities: prev.entities.map((e) => (e.groupId === grp.id || idSet.has(e.id) ? { ...e, groupId: undefined } : e)),
      }),
      true
    );
    onNotify(`Exploded / Ungrouped "${grp.name}".`, 'success');
  };

  return (
    <SysModalShell title="Object Grouping Manager (GROUP)" subtitle="Create, select, toggle selectable / PICKSTYLE, and ungroup object collections" onClose={onClose}>
      <div className="space-y-3">
        <div className="flex items-center justify-between bg-[#12161c] border border-[#2a3240] rounded p-2.5">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={doc.settings.pickStyleGroup !== false}
              onChange={(e) =>
                onUpdate((prev) => ({
                  ...prev,
                  settings: { ...prev.settings, pickStyleGroup: e.target.checked },
                }), false)
              }
            />
            <span className="font-medium text-white">Enable Group Selection (PICKSTYLE)</span>
          </label>
          <span className="text-[11px] text-[#94a3b8]">Current selection: {selectedIds.size} object(s)</span>
        </div>

        <div className="bg-[#12161c] border border-[#2a3240] rounded p-2.5 grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2">
          <input type="text" placeholder="Group name (*A1 if blank)" value={name} onChange={(e) => setName(e.target.value)} className="bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1" />
          <input type="text" placeholder="Description" value={desc} onChange={(e) => setDesc(e.target.value)} className="bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1" />
          <button type="button" onClick={handleCreateGroup} className="px-3 py-1 rounded bg-[#38bdf8] text-[#0f172a] font-semibold">Create Group</button>
        </div>

        <div className="bg-[#12161c] border border-[#2a3240] rounded divide-y divide-[#1f2531] max-h-56 overflow-y-auto cad-scroll">
          {groups.length === 0 ? (
            <div className="p-5 text-center text-[#64748b]">No groups defined in this drawing.</div>
          ) : (
            groups.map((g) => (
              <div key={g.id} className="px-3 py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-white">{g.name} <span className="text-[10px] text-[#38bdf8] font-mono-cad">({g.entityIds.length} obj)</span></div>
                  {g.description && <div className="text-[10px] text-[#94a3b8] truncate">{g.description}</div>}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectIds(new Set(g.entityIds));
                      onNotify(`Selected group "${g.name}".`, 'success');
                    }}
                    className="px-2 py-1 rounded bg-[#1d2736] hover:bg-[#273549] text-[#7dd3fc] text-[10.5px]"
                  >
                    Select
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleSelectable(g)}
                    className={`px-2 py-1 rounded text-[10.5px] ${
                      g.selectable ? 'bg-[#17362b] text-[#6ee7b7]' : 'bg-[#2a2f3a] text-[#94a3b8]'
                    }`}
                  >
                    {g.selectable ? 'Selectable' : 'Individual'}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteGroup(g)}
                    className="px-2 py-1 rounded bg-[#2a1c22] hover:bg-[#3f222b] text-[#fca5a5] text-[10.5px]"
                  >
                    Ungroup
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
      <div className="mt-3 flex justify-end">
        <button type="button" onClick={onClose} className="px-4 py-1.5 rounded bg-[#2a313e] text-white">Close</button>
      </div>
    </SysModalShell>
  );
};

/* ============================================================================
 * 10. EXTERNAL REFERENCES MANAGER (XREF / ATTACH)
 * ========================================================================== */
const XrefManagerModal: React.FC<{
  doc: DrawingDocument;
  onUpdate: CadSystemModalsProps['onUpdate'];
  onNotify: CadSystemModalsProps['onNotify'];
  onClose: () => void;
}> = ({ doc, onUpdate, onNotify, onClose }) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const xrefs = doc.xrefs || [];
  const [selectedId, setSelectedId] = useState<string>(xrefs[0]?.id || '');
  const active = xrefs.find((x) => x.id === selectedId) || xrefs[0];

  const handleAttachFile = async (file: File) => {
    try {
      const lower = file.name.toLowerCase();
      const baseName = file.name.replace(/\.[^.]+$/, '') || 'Reference';
      const isRaster = /\.(png|jpe?g|webp|bmp|gif)$/i.test(lower);
      if (isRaster) {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
          reader.onerror = () => reject(new Error('Could not read raster image file.'));
          reader.readAsDataURL(file);
        });
        const dims = await new Promise<{ w: number; h: number }>((resolve) => {
          const img = new Image();
          img.onload = () => resolve({ w: img.naturalWidth || 1000, h: img.naturalHeight || 700 });
          img.onerror = () => resolve({ w: 1000, h: 700 });
          img.src = dataUrl;
        });
        const targetW = 2000;
        const targetH = Math.max(100, Math.round((targetW * dims.h) / Math.max(1, dims.w)));
        const xref: ExternalReference = {
          id: createId('xref'),
          name: baseName,
          fileName: file.name,
          refKind: 'image',
          type: 'attach',
          status: 'loaded',
          position: { x: 0, y: 0 },
          scaleX: 1,
          scaleY: 1,
          rotation: 0,
          fade: 0,
          imageDataUrl: dataUrl,
          imageWidth: targetW,
          imageHeight: targetH,
          entities: [],
          attachedAt: new Date().toISOString(),
        };
        onUpdate((prev) => ({ ...prev, xrefs: [...(prev.xrefs || []), xref] }), true);
        setSelectedId(xref.id);
        onNotify(`Attached Raster Image "${file.name}" (${dims.w}×${dims.h}px).`, 'success');
        return;
      }

      let importedDoc: DrawingDocument | null = null;
      let refKind: ExternalReference['refKind'] = 'dwg';
      if (lower.endsWith('.dwg')) {
        refKind = 'dwg';
        const buf = await file.arrayBuffer();
        importedDoc = (await importFromDwgAsync(buf, file.name)).document || null;
      } else if (lower.endsWith('.dxf') || lower.endsWith('.dwt') || lower.endsWith('.dws')) {
        refKind = 'dwg';
        importedDoc = importFromDxf(await file.text(), file.name).document || null;
      } else if (lower.endsWith('.svg')) {
        refKind = 'dwg';
        importedDoc = importFromSvg(await file.text(), file.name).document || null;
      } else if (lower.endsWith('.pdf')) {
        refKind = 'pdf';
        const buf = await file.arrayBuffer();
        importedDoc = (await importFromPdf(buf, file.name)).document || null;
        if (!importedDoc || importedDoc.entities.length === 0) {
          const fallbackEnts = buildUnderlayFrameEntities('PDF', file.name, 2970, 2100, doc.activeLayerId);
          importedDoc = { ...doc, entities: fallbackEnts, blocks: {} };
        }
      } else if (lower.endsWith('.dwf') || lower.endsWith('.dwfx')) {
        refKind = 'dwf';
        const text = await file.text();
        importedDoc = /^0\s*\r?\n\s*SECTION\b/i.test(text) ? importFromDxf(text, file.name).document || null : null;
        if (!importedDoc || importedDoc.entities.length === 0) {
          const fallbackEnts = buildUnderlayFrameEntities('DWF', file.name, 2970, 2100, doc.activeLayerId);
          importedDoc = { ...doc, entities: fallbackEnts, blocks: {} };
        }
      } else if (lower.endsWith('.dgn')) {
        refKind = 'dgn';
        const text = await file.text();
        importedDoc = /^0\s*\r?\n\s*SECTION\b/i.test(text) ? importFromDxf(text, file.name).document || null : null;
        if (!importedDoc || importedDoc.entities.length === 0) {
          const fallbackEnts = buildUnderlayFrameEntities('DGN', file.name, 2970, 2100, doc.activeLayerId);
          importedDoc = { ...doc, entities: fallbackEnts, blocks: {} };
        }
      } else {
        importedDoc = parseNativeDocument(await file.text());
      }
      if (!importedDoc || importedDoc.entities.length === 0) {
        onNotify(`No CAD entities found in "${file.name}".`, 'error');
        return;
      }
      const xref: ExternalReference = {
        id: createId('xref'),
        name: baseName,
        fileName: file.name,
        refKind,
        type: 'attach',
        status: 'loaded',
        position: { x: 0, y: 0 },
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
        fade: refKind === 'pdf' ? 20 : 45,
        entities: importedDoc.entities,
        blocks: importedDoc.blocks,
        attachedAt: new Date().toISOString(),
      };
      onUpdate((prev) => ({ ...prev, xrefs: [...(prev.xrefs || []), xref] }), true);
      setSelectedId(xref.id);
      onNotify(`Attached ${(refKind || 'dwg').toUpperCase()} reference "${file.name}" (${importedDoc.entities.length} objects).`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to attach reference file.', 'error');
    }
  };

  const patchXref = (p: Partial<ExternalReference>) => {
    if (!active) return;
    onUpdate(
      (prev) => ({
        ...prev,
        xrefs: (prev.xrefs || []).map((x) => (x.id === active.id ? { ...x, ...p } : x)),
      }),
      true
    );
  };

  return (
    <SysModalShell title="External References Manager (XREF)" subtitle="Attach DWG, DWF, DGN, PDF underlays & raster images with fade, clip & bind" width="max-w-3xl" onClose={onClose}>
      <input
        ref={fileRef}
        type="file"
        accept=".dwg,.dxf,.dwt,.dws,.dwf,.dwfx,.dgn,.pdf,.svg,.png,.jpg,.jpeg,.webp,.bmp,.gif,.cadmaster,.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleAttachFile(f);
          e.target.value = '';
        }}
      />

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[#94a3b8]">Attached References ({xrefs.length})</span>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="px-3 py-1.5 rounded bg-[#38bdf8] text-[#0f172a] font-semibold flex items-center gap-1.5"
          >
            <FolderOpen size={13} /> Attach DWG / Underlay / Image...
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-3">
          <div className="bg-[#12161c] border border-[#2a3240] rounded p-2 space-y-1 max-h-60 overflow-y-auto cad-scroll">
            {xrefs.length === 0 ? (
              <div className="p-4 text-center text-[#64748b] text-[11px]">No XREFs or underlays attached yet.</div>
            ) : (
              xrefs.map((x) => (
                <button
                  key={x.id}
                  type="button"
                  onClick={() => setSelectedId(x.id)}
                  className={`w-full text-left px-2 py-1.5 rounded flex items-center justify-between gap-2 text-[11px] ${
                    x.id === active?.id ? 'bg-[#38bdf8]/20 text-white border border-[#38bdf8]/60' : 'hover:bg-[#1d2430] text-[#cbd5e1]'
                  }`}
                >
                  <span className="truncate flex items-center gap-1.5">
                    <Link2 size={11} className="text-[#38bdf8] shrink-0" />
                    <span className="truncate">{x.name}</span>
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0 font-mono-cad text-[9.5px] uppercase">
                    <span className="text-[#7dd3fc]">{x.refKind || 'dwg'}</span>
                    <span className={x.status === 'loaded' ? 'text-[#4ade80]' : 'text-[#94a3b8]'}>
                      {x.status}
                    </span>
                  </span>
                </button>
              ))
            )}
          </div>

          {active && (
            <div className="bg-[#12161c] border border-[#2a3240] rounded p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-white">{active.fileName}</div>
                  <div className="text-[10.5px] text-[#94a3b8] font-mono-cad tabular-nums">
                    {(active.refKind || 'dwg').toUpperCase()} • {active.refKind === 'image' ? `${active.imageWidth || 1000}×${active.imageHeight || 700}` : `${active.entities.length} objects`}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => patchXref({ status: active.status === 'loaded' ? 'unloaded' : 'loaded' })}
                    className="px-2 py-1 rounded bg-[#1d2636] hover:bg-[#273348] text-[#cbd5e1] text-[10.5px] flex items-center gap-1"
                  >
                    <RefreshCw size={11} /> {active.status === 'loaded' ? 'Unload' : 'Reload'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdate((prev) => bindXrefAsBlock(prev, active.id), true);
                      onNotify(`Bound XREF "${active.name}" as Block Reference.`, 'success');
                    }}
                    className="px-2 py-1 rounded bg-[#0f2936] hover:bg-[#163a4d] text-[#7dd3fc] text-[10.5px]"
                  >
                    Bind to Block
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdate((prev) => ({ ...prev, xrefs: (prev.xrefs || []).filter((x) => x.id !== active.id) }), true);
                      onNotify(`Detached "${active.name}".`, 'success');
                    }}
                    className="px-2 py-1 rounded bg-[#2a1c22] hover:bg-[#3f222b] text-[#fca5a5] text-[10.5px]"
                  >
                    Detach
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <label className="space-y-1">
                  <span className="text-[#94a3b8]">Origin X</span>
                  <input type="number" value={active.position.x} onChange={(e) => patchXref({ position: { ...active.position, x: Number(e.target.value) || 0 } })} className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad" />
                </label>
                <label className="space-y-1">
                  <span className="text-[#94a3b8]">Origin Y</span>
                  <input type="number" value={active.position.y} onChange={(e) => patchXref({ position: { ...active.position, y: Number(e.target.value) || 0 } })} className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad" />
                </label>
                <label className="space-y-1">
                  <span className="text-[#94a3b8]">Rotation (°)</span>
                  <input type="number" value={active.rotation} onChange={(e) => patchXref({ rotation: Number(e.target.value) || 0 })} className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad" />
                </label>
                <label className="space-y-1">
                  <span className="text-[#94a3b8]">Scale X</span>
                  <input type="number" step="0.1" value={active.scaleX} onChange={(e) => patchXref({ scaleX: Number(e.target.value) || 1 })} className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad" />
                </label>
                <label className="space-y-1">
                  <span className="text-[#94a3b8]">Scale Y</span>
                  <input type="number" step="0.1" value={active.scaleY} onChange={(e) => patchXref({ scaleY: Number(e.target.value) || 1 })} className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad" />
                </label>
                <label className="space-y-1">
                  <span className="text-[#94a3b8]">Ref Type</span>
                  <select value={active.type} onChange={(e) => patchXref({ type: e.target.value as 'attach' | 'overlay' })} className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white">
                    <option value="attach">Attachment</option>
                    <option value="overlay">Overlay</option>
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#262d3b]">
                <label className="flex items-center gap-2">
                  <span className="text-[#94a3b8]">XREF Fade ({active.fade}%):</span>
                  <input type="range" min="0" max="90" value={active.fade} onChange={(e) => patchXref({ fade: Number(e.target.value) })} />
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(active.clipEnabled)}
                    onChange={(e) =>
                      patchXref({
                        clipEnabled: e.target.checked,
                        clipMin: active.clipMin || { x: -10000, y: -10000 },
                        clipMax: active.clipMax || { x: 10000, y: 10000 },
                      })
                    }
                  />
                  <span>Clip Boundary</span>
                </label>
              </div>
            </div>
          )}
        </div>
      </div>
      <div className="mt-3 flex justify-end">
        <button type="button" onClick={onClose} className="px-4 py-1.5 rounded bg-[#2a313e] text-white">Close</button>
      </div>
    </SysModalShell>
  );
};

/* ============================================================================
 * 11. VISUAL STYLES & ANNOTATION SCALING (VISUALSTYLES / CANNOSCALE)
 * ========================================================================== */
const VisualStyleAnnoModal: React.FC<{
  initialTab: 'visualstyles' | 'cannoscale';
  doc: DrawingDocument;
  onUpdate: CadSystemModalsProps['onUpdate'];
  onNotify: CadSystemModalsProps['onNotify'];
  onClose: () => void;
}> = ({ initialTab, doc, onUpdate, onNotify, onClose }) => {
  const [tab, setTab] = useState<'visualstyles' | 'cannoscale'>(initialTab);
  const [customScaleName, setCustomScaleName] = useState('');
  const [customPaperUnits, setCustomPaperUnits] = useState(1);
  const [customDrawingUnits, setCustomDrawingUnits] = useState(25);

  const scaleList = doc.annoScaleList && doc.annoScaleList.length > 0 ? doc.annoScaleList : DEFAULT_ANNO_SCALES;
  const activeVisualStyle = doc.settings.visualStyle || '2d_wireframe';
  const activeAnnoScale = doc.settings.annoScale || '1:1';

  return (
    <SysModalShell title="Visual Styles & Annotation Scaling" subtitle="Control viewport rendering style and CANNOSCALE / ANNOALLVISIBLE settings" onClose={onClose}>
      <div className="flex gap-1.5 mb-3 border-b border-[#2a3240] pb-2">
        <button
          type="button"
          onClick={() => setTab('visualstyles')}
          className={`px-3 py-1 rounded text-[11px] font-medium flex items-center gap-1.5 ${
            tab === 'visualstyles' ? 'bg-[#38bdf8] text-[#0f172a]' : 'bg-[#12161c] text-[#94a3b8]'
          }`}
        >
          <Sliders size={12} /> Visual Styles
        </button>
        <button
          type="button"
          onClick={() => setTab('cannoscale')}
          className={`px-3 py-1 rounded text-[11px] font-medium ${
            tab === 'cannoscale' ? 'bg-[#38bdf8] text-[#0f172a]' : 'bg-[#12161c] text-[#94a3b8]'
          }`}
        >
          Annotation Scale (CANNOSCALE)
        </button>
      </div>

      {tab === 'visualstyles' ? (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {VISUAL_STYLES.map((vs) => {
              const selected = activeVisualStyle === vs.id;
              return (
                <button
                  key={vs.id}
                  type="button"
                  onClick={() => {
                    onUpdate(
                      (prev) => ({
                        ...prev,
                        settings: { ...prev.settings, visualStyle: vs.id },
                      }),
                      false
                    );
                    onNotify(`Visual style: ${vs.name}`, 'success');
                  }}
                  className={`p-2.5 rounded border text-left transition-colors ${
                    selected
                      ? 'bg-[#38bdf8]/15 border-[#38bdf8] text-white'
                      : 'bg-[#12161c] border-[#2a3240] text-[#cbd5e1] hover:border-[#475569]'
                  }`}
                >
                  <div className="font-semibold flex items-center justify-between">
                    <span>{vs.name}</span>
                    {selected && <Check size={12} className="text-[#38bdf8]" />}
                  </div>
                  <div className="text-[10.5px] text-[#94a3b8] mt-0.5">{vs.desc}</div>
                </button>
              );
            })}
          </div>
          <label className="flex items-center justify-between bg-[#12161c] border border-[#2a3240] rounded p-2.5">
            <span className="text-[#cbd5e1]">
              Fill Opacity ({Math.round((doc.settings.visualStyleFillOpacity ?? 0.35) * 100)}%)
            </span>
            <input
              type="range"
              min="0.05"
              max="1"
              step="0.05"
              value={doc.settings.visualStyleFillOpacity ?? 0.35}
              onChange={(e) =>
                onUpdate((prev) => ({
                  ...prev,
                  settings: { ...prev.settings, visualStyleFillOpacity: Number(e.target.value) },
                }), false)
              }
            />
          </label>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="bg-[#12161c] border border-[#2a3240] rounded p-2.5 flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={doc.settings.annoAllVisible !== false}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, annoAllVisible: e.target.checked },
                  }), false)
                }
              />
              <span>Show All Annotative Objects (ANNOALLVISIBLE)</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(doc.settings.annoAutoScale)}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, annoAutoScale: e.target.checked },
                  }), false)
                }
              />
              <span>Auto-Add Scale (ANNOAUTOSCALE)</span>
            </label>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
            {scaleList.map((sc) => {
              const isCurrent = activeAnnoScale === sc.name;
              return (
                <button
                  key={sc.name}
                  type="button"
                  onClick={() => {
                    onUpdate(
                      (prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          annoScale: sc.name,
                          annoScaleRatio: sc.ratio,
                        },
                      }),
                      false
                    );
                    onNotify(`Annotation Scale set to ${sc.name}.`, 'success');
                  }}
                  className={`px-2 py-1.5 rounded border font-mono-cad text-center ${
                    isCurrent
                      ? 'bg-[#38bdf8] border-[#38bdf8] text-[#0f172a] font-semibold'
                      : 'bg-[#12161c] border-[#2a3240] text-[#cbd5e1] hover:border-[#475569]'
                  }`}
                >
                  {sc.name}
                </button>
              );
            })}
          </div>

          <div className="bg-[#12161c] border border-[#2a3240] rounded p-2.5 grid grid-cols-[1fr_70px_70px_auto] gap-2 items-center">
            <input type="text" placeholder="Custom label (e.g. 1:25)" value={customScaleName} onChange={(e) => setCustomScaleName(e.target.value)} className="bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1" />
            <input type="number" min="0.1" step="1" value={customPaperUnits} onChange={(e) => setCustomPaperUnits(Number(e.target.value) || 1)} title="Paper Units" className="bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad" />
            <input type="number" min="0.1" step="1" value={customDrawingUnits} onChange={(e) => setCustomDrawingUnits(Number(e.target.value) || 25)} title="Drawing Units" className="bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad" />
            <button
              type="button"
              onClick={() => {
                const ratio = Math.max(0.01, customDrawingUnits / Math.max(0.01, customPaperUnits));
                const name = customScaleName.trim() || `${customPaperUnits}:${customDrawingUnits}`;
                onUpdate(
                  (prev) => ({
                    ...prev,
                    annoScaleList: [...(prev.annoScaleList || DEFAULT_ANNO_SCALES).filter((s) => s.name !== name), { name, ratio }],
                    settings: { ...prev.settings, annoScale: name, annoScaleRatio: ratio },
                  }),
                  true
                );
                setCustomScaleName('');
              }}
              className="px-3 py-1 rounded bg-[#38bdf8] text-[#0f172a] font-semibold"
            >
              Add
            </button>
          </div>
        </div>
      )}
      <div className="mt-3 flex justify-end">
        <button type="button" onClick={onClose} className="px-4 py-1.5 rounded bg-[#2a313e] text-white">Done</button>
      </div>
    </SysModalShell>
  );
};

/* ============================================================================
 * 12. NAMED VIEWS MANAGER (VIEW)
 * ========================================================================== */
const NamedViewsModal: React.FC<{
  doc: DrawingDocument;
  camera: ViewportCamera;
  onUpdate: CadSystemModalsProps['onUpdate'];
  onApplyCamera: (cam: ViewportCamera) => void;
  onNotify: CadSystemModalsProps['onNotify'];
  onClose: () => void;
}> = ({ doc, camera, onUpdate, onApplyCamera, onNotify, onClose }) => {
  const [name, setName] = useState('');
  const views = doc.namedViews || [];

  const saveCurrentView = () => {
    const clean = name.trim() || `View_${views.length + 1}`;
    const canvas = typeof document !== 'undefined' ? document.querySelector('canvas') : null;
    const w = canvas ? canvas.clientWidth || 1000 : 1000;
    const h = canvas ? canvas.clientHeight || 600 : 600;
    const center: Point2D = {
      x: (w / 2 - camera.panX) / camera.zoom,
      y: (camera.panY - h / 2) / camera.zoom,
    };
    const nv: NamedView = {
      id: createId('view'),
      name: clean,
      center,
      zoom: camera.zoom,
      rotationDeg: doc.settings.viewRotationDeg || 0,
      visualStyle: doc.settings.visualStyle || '2d_wireframe',
      layoutId: doc.activeLayoutId,
    };
    onUpdate((prev) => ({ ...prev, namedViews: [...(prev.namedViews || []), nv] }), true);
    setName('');
    onNotify(`Saved Named View "${clean}".`, 'success');
  };

  const restoreView = (nv: NamedView) => {
    const canvas = typeof document !== 'undefined' ? document.querySelector('canvas') : null;
    const w = canvas ? canvas.clientWidth || 1000 : 1000;
    const h = canvas ? canvas.clientHeight || 600 : 600;
    if (nv.layoutId || nv.visualStyle || nv.rotationDeg !== undefined) {
      onUpdate(
        (prev) => ({
          ...prev,
          activeLayoutId: nv.layoutId || prev.activeLayoutId,
          settings: {
            ...prev.settings,
            visualStyle: nv.visualStyle || prev.settings.visualStyle,
            viewRotationDeg: nv.rotationDeg ?? prev.settings.viewRotationDeg,
          },
        }),
        false
      );
    }
    onApplyCamera({
      zoom: nv.zoom,
      panX: w / 2 - nv.center.x * nv.zoom,
      panY: h / 2 + nv.center.y * nv.zoom,
    });
    onNotify(`Restored view "${nv.name}".`, 'success');
    onClose();
  };

  return (
    <SysModalShell title="Named Views Manager (VIEW)" subtitle="Save camera positions, zoom scales, rotation & visual styles for one-click navigation" onClose={onClose}>
      <div className="space-y-3">
        <div className="flex gap-2 bg-[#12161c] border border-[#2a3240] rounded p-2.5">
          <input
            type="text"
            placeholder="View name (e.g. Staircase_Detail)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="flex-1 bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1"
          />
          <button
            type="button"
            onClick={saveCurrentView}
            className="px-3.5 py-1 rounded bg-[#38bdf8] text-[#0f172a] font-semibold flex items-center gap-1"
          >
            <Bookmark size={12} /> Save Current View
          </button>
        </div>

        <div className="bg-[#12161c] border border-[#2a3240] rounded divide-y divide-[#1f2531] max-h-60 overflow-y-auto cad-scroll">
          {views.length === 0 ? (
            <div className="p-5 text-center text-[#64748b]">No Named Views saved yet.</div>
          ) : (
            views.map((v) => (
              <div key={v.id} className="px-3 py-2 flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-white">{v.name}</div>
                  <div className="text-[10px] text-[#94a3b8] font-mono-cad">
                    Center ({v.center.x.toFixed(1)}, {v.center.y.toFixed(1)}) • Zoom {v.zoom.toFixed(3)}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => restoreView(v)}
                    className="px-2.5 py-1 rounded bg-[#0f2936] hover:bg-[#163a4d] text-[#7dd3fc] text-[11px]"
                  >
                    Set Current
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate(
                        (prev) => ({ ...prev, namedViews: (prev.namedViews || []).filter((x) => x.id !== v.id) }),
                        true
                      )
                    }
                    className="p-1.5 rounded bg-[#2a1c22] hover:bg-[#3f222b] text-[#fca5a5]"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
      <div className="mt-3 flex justify-end">
        <button type="button" onClick={onClose} className="px-4 py-1.5 rounded bg-[#2a313e] text-white">Close</button>
      </div>
    </SysModalShell>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 11. PASTE SPECIAL (PASTESPEC)
// ─────────────────────────────────────────────────────────────────────────────
const PasteSpecialModal: React.FC<{
  doc: DrawingDocument;
  camera: ViewportCamera;
  selectedIds: Set<string>;
  clipboard: CadEntity[];
  clipboardBasePoint: Point2D | null;
  copiedLink: string;
  onPasteFromSpecial?: (payload: PasteSpecialPayload) => void;
  onNotify: (msg: string, kind?: 'success' | 'error') => void;
  onClose: () => void;
}> = ({
  doc,
  camera,
  selectedIds,
  clipboard,
  clipboardBasePoint,
  copiedLink,
  onPasteFromSpecial,
  onNotify,
  onClose,
}) => {
  const hasEntities = clipboard.length > 0;
  const [format, setFormat] = useState<'entities' | 'block' | 'original' | 'mtext' | 'table' | 'hyperlink'>(
    hasEntities ? 'entities' : copiedLink ? 'hyperlink' : 'mtext'
  );
  const [placement, setPlacement] = useState<'offset' | 'viewport_center' | 'custom'>('viewport_center');
  const [customX, setCustomX] = useState<string>(clipboardBasePoint ? String(Math.round(clipboardBasePoint.x)) : '0');
  const [customY, setCustomY] = useState<string>(clipboardBasePoint ? String(Math.round(clipboardBasePoint.y)) : '0');
  const [scale, setScale] = useState<string>('1');
  const [rotationDeg, setRotationDeg] = useState<string>('0');
  const [blockName, setBlockName] = useState<string>(() => {
    let n = 1;
    while (doc.blocks[`PASTE_BLK_${n}`]) n++;
    return `PASTE_BLK_${n}`;
  });
  const [textPayload, setTextPayload] = useState<string>(
    copiedLink || (hasEntities ? `${clipboard.length} CAD entity/entities` : '')
  );

  const readSystemClipboard = async () => {
    try {
      const txt = await navigator.clipboard?.readText();
      if (txt) {
        setTextPayload(txt);
        if (/^https?:\/\/|^cadmaster:\/\//i.test(txt.trim())) {
          setFormat('hyperlink');
        } else if (txt.includes('\t') || txt.includes(',')) {
          setFormat('table');
        } else {
          setFormat('mtext');
        }
        onNotify('Loaded text from system clipboard.', 'success');
      } else {
        onNotify('System clipboard text is empty.', 'error');
      }
    } catch {
      onNotify('Browser blocked clipboard read — paste text into the box below.', 'error');
    }
  };

  const resolveInsertPoint = (): Point2D => {
    if (placement === 'custom') {
      return { x: Number(customX) || 0, y: Number(customY) || 0 };
    }
    if (placement === 'offset' && clipboardBasePoint) {
      return { x: clipboardBasePoint.x + 400, y: clipboardBasePoint.y - 400 };
    }
    const w = typeof window !== 'undefined' ? window.innerWidth * 0.65 : 900;
    const h = typeof window !== 'undefined' ? window.innerHeight * 0.65 : 600;
    return {
      x: (w / 2 - camera.panX) / Math.max(1e-5, camera.zoom),
      y: -(h / 2 - camera.panY) / Math.max(1e-5, camera.zoom),
    };
  };

  const handleApplyPaste = () => {
    if ((format === 'entities' || format === 'block' || format === 'original') && !hasEntities) {
      onNotify('CAD clipboard has no buffered objects. Copy or Cut objects first.', 'error');
      return;
    }
    if ((format === 'mtext' || format === 'table' || format === 'hyperlink') && !textPayload.trim()) {
      onNotify('Enter or paste text / CSV / URL payload first.', 'error');
      return;
    }
    onPasteFromSpecial?.({
      mode: format,
      insertPt: resolveInsertPoint(),
      scale: Math.max(0.01, Number(scale) || 1),
      rotationDeg: Number(rotationDeg) || 0,
      blockName: blockName.trim() || undefined,
      textPayload,
    });
    onClose();
  };

  const formatOptions: Array<{
    id: 'entities' | 'block' | 'original' | 'mtext' | 'table' | 'hyperlink';
    label: string;
    desc: string;
    disabled?: boolean;
  }> = [
    {
      id: 'entities',
      label: 'CAD MASTER Entities (Native Geometry)',
      desc: hasEntities ? `${clipboard.length} buffered object(s)` : 'Empty CAD clipboard',
      disabled: !hasEntities,
    },
    {
      id: 'block',
      label: 'Block Reference (Normalized Block Definition)',
      desc: hasEntities ? `Bundles ${clipboard.length} object(s) as reusable Block` : 'Empty CAD clipboard',
      disabled: !hasEntities,
    },
    {
      id: 'original',
      label: 'Original Source Coordinates',
      desc: hasEntities ? 'Restores exact X, Y coordinates without offset' : 'Empty CAD clipboard',
      disabled: !hasEntities,
    },
    {
      id: 'mtext',
      label: 'Multiline Text (MText)',
      desc: 'Converts clipboard or entered text into CAD MText',
    },
    {
      id: 'table',
      label: 'Schedule Table (CSV / Tab-Separated Text)',
      desc: 'Parses spreadsheet rows/columns into a CAD Table entity',
    },
    {
      id: 'hyperlink',
      label: selectedIds.size > 0 ? `Hyperlink (Attach to ${selectedIds.size} Selected)` : 'Hyperlink Callout (URL / Drawing Link)',
      desc: 'Attaches clickable hyperlink metadata or places URL annotation',
    },
  ];

  return (
    <SysModalShell
      title="Paste Special (PASTESPEC)"
      subtitle="Choose target CAD format, placement coordinates, scale, and rotation"
      width="max-w-xl"
      onClose={onClose}
    >
      <div className="space-y-3">
        <div className="bg-[#12161c] border border-[#2a3240] rounded px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] text-[#cbd5e1]">
            <span className="text-[#94a3b8]">CAD Buffer: </span>
            <span className="font-mono-cad text-[#38bdf8] font-semibold">{clipboard.length} object(s)</span>
            {clipboardBasePoint && (
              <span className="ml-2 text-[10px] font-mono-cad text-[#f59e0b]">
                Base ({clipboardBasePoint.x.toFixed(1)}, {clipboardBasePoint.y.toFixed(1)})
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={readSystemClipboard}
            className="px-2.5 py-1 rounded bg-[#1b2433] hover:bg-[#243247] border border-[#334155] text-[#7dd3fc] text-[10.5px] font-medium"
          >
            Read System Clipboard
          </button>
        </div>

        <div className="space-y-1">
          <div className="text-[10.5px] font-semibold uppercase tracking-wide text-[#94a3b8]">As Format</div>
          <div className="bg-[#12161c] border border-[#2a3240] rounded divide-y divide-[#1f2531]">
            {formatOptions.map((opt) => (
              <label
                key={opt.id}
                className={`flex items-start gap-2.5 px-3 py-1.5 cursor-pointer transition-colors ${
                  format === opt.id ? 'bg-[#172638]' : 'hover:bg-[#181e27]'
                } ${opt.disabled ? 'opacity-45 cursor-not-allowed' : ''}`}
              >
                <input
                  type="radio"
                  name="paste_special_format"
                  disabled={opt.disabled}
                  checked={format === opt.id}
                  onChange={() => setFormat(opt.id)}
                  className="mt-0.5 accent-[#38bdf8]"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-[11.5px] font-medium text-white">{opt.label}</div>
                  <div className="text-[10px] text-[#94a3b8]">{opt.desc}</div>
                </div>
              </label>
            ))}
          </div>
        </div>

        {format === 'block' && (
          <div className="flex items-center gap-2 bg-[#12161c] border border-[#2a3240] rounded px-3 py-2">
            <label className="text-[11px] text-[#94a3b8] w-24 shrink-0">Block Name</label>
            <input
              type="text"
              value={blockName}
              onChange={(e) => setBlockName(e.target.value)}
              className="flex-1 bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white font-mono-cad"
            />
          </div>
        )}

        {(format === 'mtext' || format === 'table' || format === 'hyperlink') && (
          <div className="space-y-1">
            <label className="text-[10.5px] font-semibold uppercase tracking-wide text-[#94a3b8]">
              {format === 'table'
                ? 'CSV / Tab-Separated Rows (paste Excel or CSV rows)'
                : format === 'hyperlink'
                  ? 'Target URL or CAD Drawing Link'
                  : 'Text Content'}
            </label>
            <textarea
              rows={format === 'hyperlink' ? 2 : 4}
              value={textPayload}
              onChange={(e) => setTextPayload(e.target.value)}
              placeholder={
                format === 'table'
                  ? 'ITEM,DESCRIPTION,QTY\n1,Structural Column,4\n2,Main Beam,8'
                  : format === 'hyperlink'
                    ? 'https://example.com/drawing-spec.pdf'
                    : 'Enter or Ctrl+V multiline text here...'
              }
              className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2.5 py-1.5 text-[11px] font-mono-cad text-white focus:border-[#38bdf8] focus:outline-none"
            />
          </div>
        )}

        {format !== 'original' && format !== 'hyperlink' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-[#12161c] border border-[#2a3240] rounded p-2.5">
            <div className="col-span-2">
              <label className="block text-[10px] text-[#94a3b8] mb-0.5">Placement</label>
              <select
                value={placement}
                onChange={(e) => setPlacement(e.target.value as 'offset' | 'viewport_center' | 'custom')}
                className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
              >
                <option value="viewport_center">Current Viewport Center</option>
                <option value="offset">Offset (+400, -400)</option>
                <option value="custom">Exact Coordinates (X, Y)</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-[#94a3b8] mb-0.5">Scale</label>
              <input
                type="number"
                step="0.1"
                min="0.01"
                value={scale}
                onChange={(e) => setScale(e.target.value)}
                className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white font-mono-cad"
              />
            </div>
            <div>
              <label className="block text-[10px] text-[#94a3b8] mb-0.5">Rotation (°)</label>
              <input
                type="number"
                step="15"
                value={rotationDeg}
                onChange={(e) => setRotationDeg(e.target.value)}
                className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white font-mono-cad"
              />
            </div>
            {placement === 'custom' && (
              <>
                <div className="col-span-2">
                  <label className="block text-[10px] text-[#94a3b8] mb-0.5">Insert X</label>
                  <input
                    type="number"
                    value={customX}
                    onChange={(e) => setCustomX(e.target.value)}
                    className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white font-mono-cad"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[10px] text-[#94a3b8] mb-0.5">Insert Y</label>
                  <input
                    type="number"
                    value={customY}
                    onChange={(e) => setCustomY(e.target.value)}
                    className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white font-mono-cad"
                  />
                </div>
              </>
            )}
          </div>
        )}
      </div>

      <div className="mt-3 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="px-3.5 py-1.5 rounded bg-[#2a313e] text-white">
          Cancel
        </button>
        <button
          type="button"
          onClick={handleApplyPaste}
          className="px-4 py-1.5 rounded bg-[#38bdf8] hover:bg-[#0ea5e9] text-[#0b1018] font-semibold"
        >
          Paste Now
        </button>
      </div>
    </SysModalShell>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 12. OLE LINKS & HYPERLINKS MANAGER (OLELINKS)
// ─────────────────────────────────────────────────────────────────────────────
const OleLinksModal: React.FC<{
  doc: DrawingDocument;
  camera: ViewportCamera;
  copiedLink: string;
  onUpdate: (updater: (prev: DrawingDocument) => DrawingDocument, recordUndo?: boolean) => void;
  onUpdateSpaceEntities: (updater: (entities: CadEntity[]) => CadEntity[], recordUndo?: boolean) => void;
  onSelectIds: (ids: Set<string>) => void;
  onApplyCamera: (cam: ViewportCamera) => void;
  onAttachHyperlink?: (url: string) => void;
  onNotify: (msg: string, kind?: 'success' | 'error') => void;
  onClose: () => void;
}> = ({
  doc,
  camera,
  copiedLink,
  onUpdate,
  onUpdateSpaceEntities,
  onSelectIds,
  onApplyCamera,
  onAttachHyperlink,
  onNotify,
  onClose,
}) => {
  const [tab, setTab] = useState<'ole' | 'hyperlinks' | 'xrefs'>('ole');
  const [newName, setNewName] = useState('');
  const [newSource, setNewSource] = useState(copiedLink || '');
  const [newType, setNewType] = useState<OleLinkEntry['linkType']>('document');
  const [newMode, setNewMode] = useState<OleLinkEntry['updateMode']>('automatic');

  const oleLinks = doc.oleLinks || [];
  const spaceEnts = getActiveSpaceEnts(doc);
  const linkedEntities = useMemo(
    () => spaceEnts.filter((e) => Boolean(e.hyperlink && e.hyperlink.trim().length > 0)),
    [spaceEnts]
  );
  const xrefs = doc.xrefs || [];

  const handleAddOleLink = () => {
    const src = newSource.trim();
    if (!src) {
      onNotify('Enter a source file path, URL, or cadmaster:// link.', 'error');
      return;
    }
    const cleanName = newName.trim() || src.split(/[/?#]/).filter(Boolean).pop() || 'Linked Object';
    const entry: OleLinkEntry = {
      id: createId('ole'),
      name: cleanName,
      source: src,
      linkType: newType,
      updateMode: newMode,
      updatedAt: new Date().toISOString(),
      status: 'linked',
    };
    onUpdate(
      (prev) => ({ ...prev, oleLinks: [...(prev.oleLinks || []), entry] }),
      true
    );
    setNewName('');
    setNewSource('');
    onNotify(`Added OLE link "${cleanName}".`, 'success');
  };

  const handleUpdateLink = (id: string) => {
    onUpdate(
      (prev) => ({
        ...prev,
        oleLinks: (prev.oleLinks || []).map((l) =>
          l.id === id ? { ...l, updatedAt: new Date().toISOString(), status: 'linked' } : l
        ),
      }),
      true
    );
    onNotify('OLE link refreshed.', 'success');
  };

  const handleToggleUpdateMode = (id: string) => {
    onUpdate(
      (prev) => ({
        ...prev,
        oleLinks: (prev.oleLinks || []).map((l) =>
          l.id === id
            ? { ...l, updateMode: l.updateMode === 'automatic' ? 'manual' : 'automatic' }
            : l
        ),
      }),
      true
    );
  };

  const handleBreakLink = (id: string) => {
    onUpdate(
      (prev) => ({
        ...prev,
        oleLinks: (prev.oleLinks || []).filter((l) => l.id !== id),
      }),
      true
    );
    onNotify('OLE link broken/removed.', 'success');
  };

  const handleCopyOrJumpLink = (src: string) => {
    if (src.startsWith('cadmaster://')) {
      const qIdx = src.indexOf('?');
      if (qIdx >= 0) {
        const params = new URLSearchParams(src.slice(qIdx + 1));
        const x = Number(params.get('x'));
        const y = Number(params.get('y'));
        const zoom = Number(params.get('zoom')) || camera.zoom;
        if (Number.isFinite(x) && Number.isFinite(y)) {
          const w = typeof window !== 'undefined' ? window.innerWidth * 0.65 : 900;
          const h = typeof window !== 'undefined' ? window.innerHeight * 0.65 : 600;
          onApplyCamera({
            zoom,
            panX: w / 2 - x * zoom,
            panY: h / 2 + y * zoom,
          });
          onNotify('Navigated camera to linked drawing view.', 'success');
          return;
        }
      }
    }
    try {
      void navigator.clipboard?.writeText(src);
      onNotify(`Copied source link "${src}" to clipboard.`, 'success');
    } catch {
      onNotify(`Source: ${src}`, 'success');
    }
  };

  return (
    <SysModalShell
      title="OLE Links & Linked Objects (OLELINKS)"
      subtitle="Manage external document/spreadsheet/URL OLE links, entity hyperlinks, and XREF links"
      width="max-w-2xl"
      onClose={onClose}
    >
      <div className="space-y-3">
        <div className="flex border-b border-[#2a3240] gap-1">
          {[
            { id: 'ole' as const, label: `OLE Links (${oleLinks.length})` },
            { id: 'hyperlinks' as const, label: `Entity Hyperlinks (${linkedEntities.length})` },
            { id: 'xrefs' as const, label: `XREF Links (${xrefs.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 text-[11px] font-medium border-b-2 transition-colors ${
                tab === t.id
                  ? 'border-[#38bdf8] text-[#38bdf8]'
                  : 'border-transparent text-[#94a3b8] hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'ole' && (
          <div className="space-y-2.5">
            <div className="bg-[#12161c] border border-[#2a3240] rounded p-2.5 grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
              <div className="sm:col-span-3">
                <label className="block text-[10px] text-[#94a3b8] mb-0.5">Link Name</label>
                <input
                  type="text"
                  placeholder="Schedule / Spec"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="block text-[10px] text-[#94a3b8] mb-0.5">Source Path or URL</label>
                <input
                  type="text"
                  placeholder="https://... or /specs/schedule.xlsx"
                  value={newSource}
                  onChange={(e) => setNewSource(e.target.value)}
                  className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white font-mono-cad"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[10px] text-[#94a3b8] mb-0.5">Type</label>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as OleLinkEntry['linkType'])}
                  className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-1.5 py-1 text-white"
                >
                  <option value="document">Document</option>
                  <option value="spreadsheet">Spreadsheet</option>
                  <option value="image">Image</option>
                  <option value="url">Web / CAD URI</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[10px] text-[#94a3b8] mb-0.5">Update</label>
                <select
                  value={newMode}
                  onChange={(e) => setNewMode(e.target.value as OleLinkEntry['updateMode'])}
                  className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-1.5 py-1 text-white"
                >
                  <option value="automatic">Automatic</option>
                  <option value="manual">Manual</option>
                </select>
              </div>
              <div className="sm:col-span-1">
                <button
                  type="button"
                  onClick={handleAddOleLink}
                  title="Add OLE Link"
                  className="w-full py-1 px-2 rounded bg-[#38bdf8] hover:bg-[#0ea5e9] text-[#0b1018] font-semibold flex items-center justify-center"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>

            <div className="bg-[#12161c] border border-[#2a3240] rounded divide-y divide-[#1f2531] max-h-60 overflow-y-auto cad-scroll">
              {oleLinks.length === 0 ? (
                <div className="p-6 text-center text-[#64748b]">
                  No OLE links defined in this drawing yet. Add a document, spreadsheet, image, or copied drawing link above.
                </div>
              ) : (
                oleLinks.map((lnk) => (
                  <div key={lnk.id} className="px-3 py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Link2 size={12} className="text-[#38bdf8] shrink-0" />
                        <span className="font-semibold text-white truncate">{lnk.name}</span>
                        <span className="text-[10px] font-mono-cad text-[#94a3b8] uppercase">{lnk.linkType}</span>
                        <span className="text-[10px] font-mono-cad text-[#4ade80]">{lnk.status}</span>
                      </div>
                      <div className="text-[10.5px] font-mono-cad text-[#94a3b8] truncate mt-0.5">
                        {lnk.source}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleUpdateMode(lnk.id)}
                        className="px-2 py-1 rounded bg-[#1b2230] hover:bg-[#253042] text-[10px] text-[#cbd5e1] capitalize"
                        title="Toggle Automatic / Manual update"
                      >
                        {lnk.updateMode}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUpdateLink(lnk.id)}
                        className="p-1.5 rounded bg-[#152836] hover:bg-[#1e3a4f] text-[#7dd3fc]"
                        title="Update Link Now"
                      >
                        <RefreshCw size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyOrJumpLink(lnk.source)}
                        className="px-2 py-1 rounded bg-[#152836] hover:bg-[#1e3a4f] text-[#7dd3fc] text-[10px]"
                        title="Open / Copy Source"
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBreakLink(lnk.id)}
                        className="p-1.5 rounded bg-[#2a1c22] hover:bg-[#3f222b] text-[#fca5a5]"
                        title="Break Link"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === 'hyperlinks' && (
          <div className="space-y-2.5">
            {copiedLink && (
              <div className="bg-[#12161c] border border-[#2a3240] rounded px-3 py-2 flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1 text-[10.5px] font-mono-cad text-[#7dd3fc] truncate">
                  Buffered Link: {copiedLink}
                </div>
                {onAttachHyperlink && (
                  <button
                    type="button"
                    onClick={() => {
                      onAttachHyperlink(copiedLink);
                      onClose();
                    }}
                    className="px-2.5 py-1 rounded bg-[#38bdf8] text-[#0b1018] text-[10.5px] font-semibold shrink-0"
                  >
                    Attach / Place
                  </button>
                )}
              </div>
            )}
            <div className="bg-[#12161c] border border-[#2a3240] rounded divide-y divide-[#1f2531] max-h-60 overflow-y-auto cad-scroll">
              {linkedEntities.length === 0 ? (
                <div className="p-6 text-center text-[#64748b]">
                  No objects in the active space have hyperlinks attached. Use Edit → Paste as Hyperlink or the Properties palette to attach URLs.
                </div>
              ) : (
                linkedEntities.map((ent) => (
                  <div key={ent.id} className="px-3 py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-semibold text-white uppercase">
                        {ent.type} <span className="font-mono-cad text-[10px] text-[#64748b]">#{ent.id.slice(-6)}</span>
                      </div>
                      <input
                        type="text"
                        value={ent.hyperlink || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          onUpdateSpaceEntities(
                            (ents) => ents.map((x) => (x.id === ent.id ? { ...x, hyperlink: val } : x)),
                            false
                          );
                        }}
                        className="mt-1 w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-0.5 text-[10.5px] font-mono-cad text-[#7dd3fc]"
                      />
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectIds(new Set([ent.id]));
                          onClose();
                        }}
                        className="px-2 py-1 rounded bg-[#152836] hover:bg-[#1e3a4f] text-[#7dd3fc] text-[10px]"
                      >
                        Select
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSpaceEntities(
                            (ents) => ents.map((x) => (x.id === ent.id ? { ...x, hyperlink: undefined } : x)),
                            true
                          )
                        }
                        className="p-1.5 rounded bg-[#2a1c22] hover:bg-[#3f222b] text-[#fca5a5]"
                        title="Remove Hyperlink"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === 'xrefs' && (
          <div className="bg-[#12161c] border border-[#2a3240] rounded divide-y divide-[#1f2531] max-h-60 overflow-y-auto cad-scroll">
            {xrefs.length === 0 ? (
              <div className="p-6 text-center text-[#64748b]">
                No External References (XREFs) attached. Use Insert → External References (XREF) to attach drawings.
              </div>
            ) : (
              xrefs.map((xr) => (
                <div key={xr.id} className="px-3 py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-white">{xr.name}</div>
                    <div className="text-[10px] font-mono-cad text-[#94a3b8] truncate">
                      {xr.fileName} • {xr.entities.length} objects • {xr.status === 'loaded' ? 'Loaded' : 'Unloaded'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdate(
                        (prev) => ({
                          ...prev,
                          xrefs: (prev.xrefs || []).map((x) =>
                            x.id === xr.id
                              ? { ...x, status: x.status === 'loaded' ? 'unloaded' : 'loaded' }
                              : x
                          ),
                        }),
                        true
                      );
                    }}
                    className="px-2.5 py-1 rounded bg-[#1b2230] hover:bg-[#253042] text-[10.5px] text-[#cbd5e1]"
                  >
                    {xr.status === 'loaded' ? 'Unload' : 'Reload'}
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>
      <div className="mt-3 flex justify-end">
        <button type="button" onClick={onClose} className="px-4 py-1.5 rounded bg-[#2a313e] text-white">
          Close
        </button>
      </div>
    </SysModalShell>
  );
};

/* ============================================================================
 * 15. FIELD INSERTION MODAL (FIELD)
 * ========================================================================== */
const FieldModal: React.FC<{
  doc: DrawingDocument;
  selectedIds: Set<string>;
  onInsertFieldText?: (text: string, height: number) => void;
  onUpdateSpaceEntities: CadSystemModalsProps['onUpdateSpaceEntities'];
  onNotify: CadSystemModalsProps['onNotify'];
  onClose: () => void;
}> = ({ doc, selectedIds, onInsertFieldText, onUpdateSpaceEntities, onNotify, onClose }) => {
  const [category, setCategory] = useState<'All' | CadFieldCategory>('All');
  const [selectedKey, setSelectedKey] = useState<string>(CAD_FIELD_CATALOG[0]?.key || 'filename');
  const [formatCase, setFormatCase] = useState<CadFieldFormat>('as_is');
  const defaultHeight =
    doc.textStyles.find((s) => s.id === doc.activeTextStyleId)?.height ||
    doc.dimStyles.find((d) => d.id === doc.activeDimStyleId)?.textHeight ||
    180;
  const [textHeight, setTextHeight] = useState<number>(defaultHeight > 0 ? defaultHeight : 180);

  const spaceEnts = getActiveSpaceEnts(doc);
  const selectedEnts = useMemo(
    () => spaceEnts.filter((e) => selectedIds.has(e.id)),
    [spaceEnts, selectedIds]
  );

  const filteredFields = useMemo(
    () =>
      category === 'All'
        ? CAD_FIELD_CATALOG
        : CAD_FIELD_CATALOG.filter((f) => f.category === category),
    [category]
  );

  const activeField =
    CAD_FIELD_CATALOG.find((f) => f.key === selectedKey) || filteredFields[0] || CAD_FIELD_CATALOG[0];

  const previewValue = useMemo(
    () => resolveCadFieldValue(activeField.key, doc, selectedEnts, formatCase),
    [activeField.key, doc, selectedEnts, formatCase]
  );

  const selectedTextEntity = selectedEnts.find((e) => e.type === 'text' || e.type === 'mtext');

  const handleInsert = () => {
    if (selectedTextEntity) {
      onUpdateSpaceEntities(
        (ents) =>
          ents.map((e) => {
            if (e.id !== selectedTextEntity.id) return e;
            if (e.type === 'text') return { ...e, text: previewValue };
            if (e.type === 'mtext') return { ...e, text: previewValue };
            return e;
          }),
        true
      );
      onNotify(`Updated selected text with field "${activeField.label}": ${previewValue}`, 'success');
      onClose();
      return;
    }

    if (onInsertFieldText) {
      onInsertFieldText(previewValue, Math.max(10, textHeight));
    } else {
      onUpdateSpaceEntities(
        (ents) => [
          ...ents,
          {
            id: createId('mtext'),
            type: 'mtext',
            layerId: doc.activeLayerId,
            color: 'BYLAYER',
            linetype: 'BYLAYER',
            lineweight: -1,
            transparency: 0,
            position: { x: 0, y: 0 },
            text: previewValue,
            height: Math.max(10, textHeight),
            width: Math.max(1800, previewValue.length * Math.max(10, textHeight) * 0.7),
            rotation: 0,
            align: 'left',
            justify: 'TL',
            styleId: doc.activeTextStyleId || 'txt_standard',
          },
        ],
        true
      );
    }
    onNotify(`Inserted field "${activeField.label}": ${previewValue}`, 'success');
    onClose();
  };

  return (
    <SysModalShell
      title="Field (FIELD)"
      subtitle="Insert dynamic drawing metadata, layout, date/time, or measured geometry fields"
      width="max-w-2xl"
      onClose={onClose}
    >
      <div className="space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-3">
          <div className="space-y-2">
            <label className="block space-y-1">
              <span className="text-[11px] text-[#94a3b8]">Field category</span>
              <select
                value={category}
                onChange={(e) => {
                  const nextCat = e.target.value as 'All' | CadFieldCategory;
                  setCategory(nextCat);
                  const first =
                    nextCat === 'All'
                      ? CAD_FIELD_CATALOG[0]
                      : CAD_FIELD_CATALOG.find((f) => f.category === nextCat);
                  if (first) setSelectedKey(first.key);
                }}
                className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1.5 text-white"
              >
                <option value="All">All</option>
                <option value="Document">Document</option>
                <option value="Date & Time">Date &amp; Time</option>
                <option value="Drawing & Scale">Drawing &amp; Scale</option>
                <option value="Object">Object</option>
              </select>
            </label>

            <div className="bg-[#12161c] border border-[#2a3240] rounded p-1.5 max-h-56 overflow-y-auto cad-scroll space-y-0.5">
              {filteredFields.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setSelectedKey(f.key)}
                  className={`w-full text-left px-2 py-1.5 rounded text-[11px] truncate ${
                    f.key === activeField.key
                      ? 'bg-[#38bdf8]/20 text-white border border-[#38bdf8]/60'
                      : 'text-[#cbd5e1] hover:bg-[#1d2430]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-[#12161c] border border-[#2a3240] rounded p-3 space-y-3">
            <div>
              <div className="text-[11px] text-[#94a3b8] mb-0.5">Field Description</div>
              <div className="text-[11.5px] text-[#e2e8f0]">{activeField.description}</div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="text-[11px] text-[#94a3b8]">Format Case</span>
                <select
                  value={formatCase}
                  onChange={(e) => setFormatCase(e.target.value as CadFieldFormat)}
                  className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
                >
                  <option value="as_is">(none / As Defined)</option>
                  <option value="upper">Uppercase</option>
                  <option value="lower">Lowercase</option>
                  <option value="title">Title Case</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[#94a3b8]">Text Height</span>
                <input
                  type="number"
                  min="10"
                  step="10"
                  disabled={Boolean(selectedTextEntity)}
                  value={textHeight}
                  onChange={(e) => setTextHeight(Math.max(10, Number(e.target.value) || 180))}
                  className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad tabular-nums disabled:opacity-50"
                />
              </label>
            </div>

            <div>
              <div className="text-[11px] text-[#94a3b8] mb-1">Evaluated Field Expression</div>
              <div className="bg-[#0e1116] border border-[#333c4d] rounded px-2.5 py-2 font-mono-cad text-[#7dd3fc] text-[11px] break-all">
                {previewValue}
              </div>
              <div className="mt-1 text-[10px] font-mono-cad text-[#64748b] truncate">
                Token: %&lt;\AcVar {activeField.key}&gt;%
              </div>
            </div>

            {activeField.category === 'Object' && selectedEnts.length === 0 && (
              <div className="text-[10.5px] text-[#fbbf24]">
                Tip: Select entities before opening FIELD to compute live Area and Length from selection.
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded bg-[#2a313e] text-[#cbd5e1]">
            Cancel
          </button>
          <button
            type="button"
            onClick={handleInsert}
            className="px-4 py-1.5 rounded bg-[#38bdf8] text-[#0b1018] font-semibold flex items-center gap-1.5"
          >
            <Type size={12} /> {selectedTextEntity ? 'Update Selected Text' : 'Insert Field'}
          </button>
        </div>
      </div>
    </SysModalShell>
  );
};

/* ============================================================================
 * 16. INSERT HYPERLINK MODAL (HYPERLINK / Ctrl+K)
 * ========================================================================== */
const HyperlinkModal: React.FC<{
  doc: DrawingDocument;
  selectedIds: Set<string>;
  copiedLink?: string;
  onAttachHyperlink?: (url: string) => void;
  onUpdateSpaceEntities: CadSystemModalsProps['onUpdateSpaceEntities'];
  onNotify: CadSystemModalsProps['onNotify'];
  onClose: () => void;
}> = ({ doc, selectedIds, copiedLink = '', onAttachHyperlink, onUpdateSpaceEntities, onNotify, onClose }) => {
  const spaceEnts = getActiveSpaceEnts(doc);
  const selectedEnts = spaceEnts.filter((e) => selectedIds.has(e.id));
  const existingUrl = selectedEnts.find((e) => e.hyperlink)?.hyperlink || copiedLink || 'https://';
  const [url, setUrl] = useState<string>(existingUrl);
  const [description, setDescription] = useState<string>(
    selectedEnts.length > 0 ? `${selectedEnts.length} selected CAD object(s)` : 'Hyperlink Reference'
  );

  const namedViews = doc.namedViews || [];

  const handleApply = () => {
    const clean = url.trim();
    if (!clean) {
      onNotify('Enter a URL, file path, or cadmaster:// view target.', 'error');
      return;
    }
    if (onAttachHyperlink) {
      onAttachHyperlink(clean);
    }
    onClose();
  };

  const handleRemove = () => {
    if (selectedEnts.length === 0) return;
    onUpdateSpaceEntities(
      (ents) => ents.map((e) => (selectedIds.has(e.id) ? { ...e, hyperlink: undefined } : e)),
      true
    );
    onNotify(`Removed hyperlink from ${selectedEnts.length} object(s).`, 'success');
    onClose();
  };

  return (
    <SysModalShell
      title="Insert Hyperlink (HYPERLINK — Ctrl+K)"
      subtitle={
        selectedEnts.length > 0
          ? `Attach link to ${selectedEnts.length} selected object(s)`
          : 'No objects selected — inserts a clickable hyperlink callout at viewport center'
      }
      width="max-w-lg"
      onClose={onClose}
    >
      <div className="space-y-3">
        <label className="block space-y-1">
          <span className="text-[11px] text-[#94a3b8]">Text to display / Target description</span>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2.5 py-1.5 text-white"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-[11px] text-[#94a3b8]">Type the file or Web page name (URL / cadmaster://)</span>
          <input
            type="text"
            autoFocus
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com/spec.pdf or cadmaster://view?..."
            className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2.5 py-1.5 text-[#7dd3fc] font-mono-cad"
          />
        </label>

        {namedViews.length > 0 && (
          <div className="bg-[#12161c] border border-[#2a3240] rounded p-2 space-y-1">
            <div className="text-[10.5px] text-[#94a3b8]">Link to Named View in this Drawing:</div>
            <div className="flex flex-wrap gap-1">
              {namedViews.slice(0, 6).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() =>
                    setUrl(
                      `cadmaster://view?name=${encodeURIComponent(v.name)}&x=${v.center.x.toFixed(1)}&y=${v.center.y.toFixed(1)}&zoom=${v.zoom.toFixed(4)}`
                    )
                  }
                  className="px-2 py-0.5 rounded bg-[#1b2432] hover:bg-[#263449] text-[10.5px] text-[#cbd5e1]"
                >
                  {v.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-1">
          <div>
            {selectedEnts.some((e) => Boolean(e.hyperlink)) && (
              <button
                type="button"
                onClick={handleRemove}
                className="px-3 py-1.5 rounded bg-[#2a1c22] hover:bg-[#3f222b] text-[#fca5a5] text-[11px]"
              >
                Remove Link
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="px-3 py-1.5 rounded bg-[#2a313e] text-[#cbd5e1]">
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="px-4 py-1.5 rounded bg-[#38bdf8] text-[#0b1018] font-semibold flex items-center gap-1.5"
            >
              <Link2 size={12} /> OK
            </button>
          </div>
        </div>
      </div>
    </SysModalShell>
  );
};
