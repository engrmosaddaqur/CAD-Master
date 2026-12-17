import React, { useMemo, useRef, useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  ClipboardCopy,
  Code2,
  Compass,
  Download,
  FileCode,
  Globe,
  Layers,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  SpellCheck,
  Square,
  Table,
  Terminal,
  Trash2,
  Upload,
} from 'lucide-react';
import { UniversalWindow } from './UniversalWindow';
import { COMMAND_REGISTRY, type CadCommandId } from '../engine/commands';
import { createId, getDocumentBBox } from '../engine/math';
import { PAPER_DIMENSIONS_MM } from '../engine/pdfPrint';
import { UNIT_DEFINITIONS, UNIT_LIST } from '../engine/units';
import {
  CAD_SYSTEM_VARIABLES,
  DEFAULT_STANDARDS_CONFIG,
  applySpellingReplacement,
  auditDrawingSpelling,
  buildExtractionTableEntity,
  computeEntityListReport,
  computeMassProperties,
  evaluateMiniAutoLisp,
  evaluateSafeMathExpression,
  extractDrawingData,
  extractionRowsToCsv,
  fixCadStandardIssue,
  formatDrawingStatusLines,
  parseCadScriptLines,
  parseCsvToDataLinkTable,
  runCadStandardsCheck,
  syncDataLinksInDocument,
  translateDocumentLayers,
  type SpellingIssue,
} from '../engine/toolsFeatures';
import type {
  ActionMacroEntry,
  CadEntity,
  DataLinkEntry,
  DraftingSettings,
  DrawingDocument,
  GeographicLocationConfig,
  LayoutTab,
  LoadedAppRoutine,
  NamedUcsPreset,
  OSnapMode,
  PaperSizeName,
  TableEntity,
  UnitName,
} from '../engine/types';

export type ToolsModalId =
  | 'spell'
  | 'inquiry_list'
  | 'inquiry_massprop'
  | 'inquiry_time'
  | 'inquiry_status'
  | 'setvar'
  | 'quickcalc'
  | 'dataextraction'
  | 'datalink'
  | 'actionrecorder'
  | 'appload'
  | 'script_runner'
  | 'macro_ide'
  | 'vlisp'
  | 'ucsman'
  | 'geo'
  | 'cadstandards'
  | 'checkstandards'
  | 'laytrans'
  | 'layout_wizard'
  | 'dsettings'
  | 'alias_edit';

export interface ToolsModalRouterProps {
  modal: ToolsModalId;
  doc: DrawingDocument;
  selectedIds: Set<string>;
  sessionStartMs?: number;
  actionRecording?: boolean;
  recordedSteps?: Array<{ command: string; param?: string }>;
  onToggleActionRecording?: () => void;
  onStopActionRecording?: (macroName?: string) => void;
  onPlayActionSteps?: (steps: Array<{ command: string; param?: string }>) => void;
  onExecuteScriptLines?: (lines: string[]) => void;
  onInsertResultToCmd?: (val: string) => void;
  onUpdate: (updater: (prev: DrawingDocument) => DrawingDocument, recordUndo?: boolean) => void;
  onUpdateSpaceEntities: (updater: (entities: CadEntity[]) => CadEntity[], recordUndo?: boolean) => void;
  onSelectIds: (ids: Set<string>) => void;
  onSwitchLayout?: (layoutId: string) => void;
  onExecuteCommand?: (cmd: CadCommandId) => void;
  onNotify: (msg: string, kind?: 'success' | 'error') => void;
  onClose: () => void;
}

const Shell: React.FC<{
  title: string;
  subtitle?: string;
  width?: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ title, subtitle, width = 'max-w-3xl', onClose, children }) => (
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

export const ToolsModalRouter: React.FC<ToolsModalRouterProps> = (props) => {
  switch (props.modal) {
    case 'spell':
      return <SpellCheckModal {...props} />;
    case 'inquiry_list':
    case 'inquiry_massprop':
    case 'inquiry_time':
    case 'inquiry_status':
    case 'setvar':
      return <InquiryHubModal {...props} />;
    case 'quickcalc':
      return <QuickCalcModal {...props} />;
    case 'dataextraction':
      return <DataExtractionModal {...props} />;
    case 'datalink':
      return <DataLinkModal {...props} />;
    case 'actionrecorder':
      return <ActionRecorderModal {...props} />;
    case 'appload':
      return <AppLoadModal {...props} />;
    case 'script_runner':
      return <ScriptRunnerModal {...props} />;
    case 'macro_ide':
      return <MacroIdeModal {...props} />;
    case 'vlisp':
      return <VisualLispModal {...props} />;
    case 'ucsman':
      return <UcsManagerModal {...props} />;
    case 'geo':
      return <GeographicLocationModal {...props} />;
    case 'cadstandards':
    case 'checkstandards':
    case 'laytrans':
      return <CadStandardsModal {...props} />;
    case 'layout_wizard':
      return <LayoutWizardModal {...props} />;
    case 'dsettings':
      return <DraftingSettingsModal {...props} />;
    case 'alias_edit':
      return <AliasEditorModal {...props} />;
  }
};

function getSpaceEnts(doc: DrawingDocument): CadEntity[] {
  const lay = doc.layouts.find((l) => l.id === doc.activeLayoutId);
  return lay && !lay.isModel ? lay.paperEntities || [] : doc.entities;
}

/* ============================================================================
 * 1. SPELLING CHECKER (SPELL)
 * ========================================================================== */
const SpellCheckModal: React.FC<ToolsModalRouterProps> = ({
  doc,
  selectedIds,
  onUpdateSpaceEntities,
  onSelectIds,
  onNotify,
  onClose,
}) => {
  const [scope, setScope] = useState<'all' | 'selection'>(selectedIds.size > 0 ? 'selection' : 'all');
  const [ignoreWords, setIgnoreWords] = useState<string[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [customFix, setCustomFix] = useState('');

  const targetEnts = useMemo(() => {
    const space = getSpaceEnts(doc);
    return scope === 'selection' && selectedIds.size > 0
      ? space.filter((e) => selectedIds.has(e.id))
      : space;
  }, [doc, scope, selectedIds]);

  const issues = useMemo(
    () => auditDrawingSpelling(targetEnts, ignoreWords),
    [targetEnts, ignoreWords]
  );

  const safeIdx = issues.length > 0 ? Math.min(activeIdx, issues.length - 1) : 0;
  const current: SpellingIssue | undefined = issues[safeIdx];
  const suggestionValue = customFix || current?.suggestions[0] || '';

  const applyChange = (issue: SpellingIssue, replacement: string, replaceAllSame: boolean) => {
    const clean = replacement.trim();
    if (!clean) return;
    if (replaceAllSame) {
      const sameWord = issues.filter((it) => it.word.toLowerCase() === issue.word.toLowerCase());
      onUpdateSpaceEntities((ents) => {
        let next = ents;
        for (const it of sameWord) {
          next = applySpellingReplacement(next, it, clean);
        }
        return next;
      }, true);
      onNotify(`Replaced ${sameWord.length} occurrence(s) of "${issue.word}" with "${clean}".`, 'success');
    } else {
      onUpdateSpaceEntities((ents) => applySpellingReplacement(ents, issue, clean), true);
      onNotify(`Replaced "${issue.word}" with "${clean}".`, 'success');
    }
    setCustomFix('');
  };

  return (
    <Shell
      title="Check Spelling (SPELL)"
      subtitle="Checks text, MText, block attributes, dimensions, leaders, and schedule tables"
      width="max-w-2xl"
      onClose={onClose}
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#12161c] border border-[#2a3240] rounded p-2.5">
          <div className="flex items-center gap-2">
            <span className="text-[#94a3b8]">Where to check:</span>
            <select
              value={scope}
              onChange={(e) => {
                setScope(e.target.value as 'all' | 'selection');
                setActiveIdx(0);
              }}
              className="bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
            >
              <option value="all">Entire active space ({getSpaceEnts(doc).length} objects)</option>
              <option value="selection" disabled={selectedIds.size === 0}>
                Current selection ({selectedIds.size} selected)
              </option>
            </select>
          </div>
          <div className="text-[11px] font-mono-cad text-[#38bdf8] tabular-nums">
            {issues.length} flagged word{issues.length === 1 ? '' : 's'}
          </div>
        </div>

        {issues.length === 0 ? (
          <div className="bg-[#12161c] border border-[#2a3240] rounded p-6 text-center space-y-2">
            <CheckCircle2 size={24} className="mx-auto text-emerald-400" />
            <div className="text-white font-semibold">Spelling Check Complete</div>
            <div className="text-[#94a3b8]">No spelling issues detected in the checked annotations.</div>
          </div>
        ) : current ? (
          <div className="grid grid-cols-1 md:grid-cols-[1fr_200px] gap-3">
            <div className="bg-[#12161c] border border-[#2a3240] rounded p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#94a3b8]">
                  Not in dictionary ({safeIdx + 1}/{issues.length}) — {current.locationLabel}
                </span>
                <button
                  type="button"
                  onClick={() => onSelectIds(new Set([current.entityId]))}
                  className="px-2 py-0.5 rounded bg-[#1b2433] hover:bg-[#243044] text-[#7dd3fc] text-[10.5px]"
                >
                  Select Object
                </button>
              </div>
              <div className="bg-[#0e1116] border border-[#2a3240] rounded p-2">
                <div className="text-amber-300 font-semibold text-sm">{current.word}</div>
                <div className="text-[#94a3b8] text-[11px] mt-1 truncate">Context: {current.context}</div>
              </div>

              <label className="block space-y-1">
                <span className="text-[#94a3b8]">Change to:</span>
                <input
                  type="text"
                  value={suggestionValue}
                  onChange={(e) => setCustomFix(e.target.value)}
                  className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2.5 py-1.5 text-white"
                />
              </label>

              <div className="space-y-1">
                <span className="text-[#94a3b8]">Suggestions:</span>
                <div className="max-h-28 overflow-y-auto cad-scroll bg-[#0e1116] border border-[#2a3240] rounded p-1.5 space-y-1">
                  {current.suggestions.length === 0 ? (
                    <div className="text-[#64748b] px-1 py-1">No automatic suggestions — enter correction above.</div>
                  ) : (
                    current.suggestions.map((sug) => (
                      <button
                        key={sug}
                        type="button"
                        onClick={() => setCustomFix(sug)}
                        className={`w-full text-left px-2 py-1 rounded ${
                          suggestionValue.toLowerCase() === sug.toLowerCase()
                            ? 'bg-[#38bdf8]/20 text-white border border-[#38bdf8]/50'
                            : 'hover:bg-[#1a2230] text-[#cbd5e1]'
                        }`}
                      >
                        {sug}
                      </button>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                disabled={!suggestionValue.trim()}
                onClick={() => applyChange(current, suggestionValue, false)}
                className="px-3 py-1.5 rounded bg-[#38bdf8] disabled:opacity-40 text-[#0f172a] font-semibold"
              >
                Change
              </button>
              <button
                type="button"
                disabled={!suggestionValue.trim()}
                onClick={() => applyChange(current, suggestionValue, true)}
                className="px-3 py-1.5 rounded bg-[#0f2936] hover:bg-[#163a4d] border border-[#0284c7]/60 text-[#7dd3fc]"
              >
                Change All
              </button>
              <button
                type="button"
                onClick={() => {
                  setCustomFix('');
                  setActiveIdx((i) => (i + 1 < issues.length ? i + 1 : 0));
                }}
                className="px-3 py-1.5 rounded bg-[#1e2634] hover:bg-[#2a3447] text-[#e2e8f0]"
              >
                Ignore Once
              </button>
              <button
                type="button"
                onClick={() => {
                  setIgnoreWords((prev) => [...prev, current.word]);
                  setCustomFix('');
                }}
                className="px-3 py-1.5 rounded bg-[#1e2634] hover:bg-[#2a3447] text-[#e2e8f0]"
              >
                Ignore All
              </button>
              <button
                type="button"
                onClick={() => {
                  setIgnoreWords((prev) => [...prev, current.word]);
                  setCustomFix('');
                  onNotify(`Added "${current.word}" to session dictionary.`, 'success');
                }}
                className="px-3 py-1.5 rounded bg-[#16202c] border border-[#2a3240] hover:border-[#475569] text-[#cbd5e1]"
              >
                Add to Dictionary
              </button>
            </div>
          </div>
        ) : null}

        <div className="flex justify-end">
          <button type="button" onClick={onClose} className="px-4 py-1.5 rounded bg-[#2a313e] text-white">
            Close
          </button>
        </div>
      </div>
    </Shell>
  );
};

/* ============================================================================
 * 2. INQUIRY HUB (LIST / MASSPROP / TIME / STATUS / SETVAR)
 * ========================================================================== */
const InquiryHubModal: React.FC<ToolsModalRouterProps> = ({
  modal,
  doc,
  selectedIds,
  sessionStartMs = Date.now(),
  onUpdate,
  onNotify,
  onClose,
}) => {
  const initialTab =
    modal === 'inquiry_massprop'
      ? 'massprop'
      : modal === 'inquiry_time'
        ? 'time'
        : modal === 'inquiry_status'
          ? 'status'
          : modal === 'setvar'
            ? 'setvar'
            : 'list';
  const [tab, setTab] = useState<'list' | 'massprop' | 'time' | 'status' | 'setvar'>(initialTab);
  const [varQuery, setVarQuery] = useState('');
  const [editingVar, setEditingVar] = useState<string | null>(null);
  const [editingVal, setEditingVal] = useState('');

  const spaceEnts = getSpaceEnts(doc);
  const targetEnts = useMemo(
    () => (selectedIds.size > 0 ? spaceEnts.filter((e) => selectedIds.has(e.id)) : spaceEnts),
    [spaceEnts, selectedIds]
  );

  const listItems = useMemo(() => computeEntityListReport(targetEnts.slice(0, 60), doc), [targetEnts, doc]);
  const massProps = useMemo(() => computeMassProperties(targetEnts), [targetEnts]);
  const statusLines = useMemo(() => formatDrawingStatusLines(doc), [doc]);
  const elapsedMin = Math.max(0, Math.floor((Date.now() - sessionStartMs) / 60000));
  const bbox = useMemo(() => getDocumentBBox(doc.entities, doc.blocks), [doc.entities, doc.blocks]);

  const filteredVars = useMemo(() => {
    const q = varQuery.trim().toUpperCase();
    return q
      ? CAD_SYSTEM_VARIABLES.filter((v) => v.name.includes(q) || v.description.toUpperCase().includes(q))
      : CAD_SYSTEM_VARIABLES;
  }, [varQuery]);

  return (
    <Shell
      title="Drawing Inquiry & System Variables"
      subtitle="LIST, MASSPROP, TIME, STATUS, and live SETVAR inspector"
      width="max-w-3xl"
      onClose={onClose}
    >
      <div className="space-y-3">
        <div className="flex flex-wrap gap-1 border-b border-[#2a3240] pb-2">
          {(
            [
              ['list', `LIST (${targetEnts.length})`],
              ['massprop', 'MASSPROP'],
              ['time', 'TIME'],
              ['status', 'STATUS'],
              ['setvar', 'SETVAR'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1 rounded text-[11px] font-medium whitespace-nowrap ${
                tab === id ? 'bg-[#38bdf8] text-[#0f172a]' : 'bg-[#12161c] text-[#94a3b8] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'list' && (
          <div className="max-h-80 overflow-y-auto cad-scroll space-y-2">
            {listItems.length === 0 ? (
              <div className="p-6 text-center text-[#94a3b8] bg-[#12161c] border border-[#2a3240] rounded">
                No entities in current space.
              </div>
            ) : (
              listItems.map((item) => (
                <div key={item.id} className="bg-[#12161c] border border-[#2a3240] rounded p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-white font-semibold">
                    <span>{item.type.toUpperCase()}</span>
                    <span className="text-[11px] text-[#7dd3fc] font-normal">
                      Layer: {item.layerName} · Color: {item.color} · Linetype: {item.linetype}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0.5 text-[11px]">
                    {item.details.map((d, i) => (
                      <div key={i} className="flex justify-between gap-2 border-b border-[#1c222e] py-0.5">
                        <span className="text-[#94a3b8]">{d.label}</span>
                        <span className="font-mono-cad text-[#e2e8f0] tabular-nums truncate">{d.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'massprop' && (
          <div className="bg-[#12161c] border border-[#2a3240] rounded p-3 space-y-2">
            <div className="text-[#94a3b8]">
              Calculated across {massProps.regionCount} closed regions/shapes ({selectedIds.size > 0 ? 'Selection' : 'Entire Space'}).
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11.5px]">
              {[
                ['Regions / Closed Shapes', `${massProps.regionCount}`],
                ['Total Area', `${massProps.area.toFixed(3)} sq ${doc.settings.units}`],
                ['Total Perimeter', `${massProps.perimeter.toFixed(3)} ${doc.settings.units}`],
                ['Centroid (X, Y)', `(${massProps.centroid.x.toFixed(3)}, ${massProps.centroid.y.toFixed(3)})`],
                ['Bounding Box Min', `(${massProps.minX.toFixed(2)}, ${massProps.minY.toFixed(2)})`],
                ['Bounding Box Max', `(${massProps.maxX.toFixed(2)}, ${massProps.maxY.toFixed(2)})`],
                ['Moment of Inertia Ix', `${massProps.momentIx.toExponential(3)}`],
                ['Moment of Inertia Iy', `${massProps.momentIy.toExponential(3)}`],
              ].map(([lbl, val]) => (
                <div key={lbl} className="bg-[#0e1116] border border-[#242c3a] rounded px-2.5 py-2 flex justify-between gap-2">
                  <span className="text-[#94a3b8]">{lbl}</span>
                  <span className="font-mono-cad text-white tabular-nums">{val}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'time' && (
          <div className="bg-[#12161c] border border-[#2a3240] rounded p-3 space-y-2">
            {[
              ['Current Local Time', new Date().toLocaleString()],
              ['Drawing Created', new Date(doc.metadata.createdAt).toLocaleString()],
              ['Last Updated', new Date(doc.metadata.modifiedAt).toLocaleString()],
              ['Current Session Duration', `${elapsedMin} minute(s)`],
              ['Drawing Geometry Extents', bbox ? `(${bbox.minX.toFixed(1)}, ${bbox.minY.toFixed(1)}) to (${bbox.maxX.toFixed(1)}, ${bbox.maxY.toFixed(1)})` : 'Empty'],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-2 border-b border-[#1f2633] py-1.5">
                <span className="text-[#94a3b8]">{k}</span>
                <span className="font-mono-cad text-white tabular-nums">{v}</span>
              </div>
            ))}
          </div>
        )}

        {tab === 'status' && (
          <div className="bg-[#12161c] border border-[#2a3240] rounded p-3 space-y-1.5">
            {statusLines.map((row) => (
              <div key={row.label} className="flex flex-wrap justify-between gap-2 border-b border-[#1f2633] py-1.5">
                <span className="text-[#94a3b8]">{row.label}</span>
                <span className="font-mono-cad text-[#e2e8f0] tabular-nums">{row.value}</span>
              </div>
            ))}
          </div>
        )}

        {tab === 'setvar' && (
          <div className="space-y-2">
            <input
              type="text"
              placeholder="Search system variable (e.g. LTSCALE, PICKFIRST, IMAGEFRAME, POLARANG)..."
              value={varQuery}
              onChange={(e) => setVarQuery(e.target.value)}
              className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2.5 py-1.5 text-white"
            />
            <div className="max-h-64 overflow-y-auto cad-scroll bg-[#12161c] border border-[#2a3240] rounded divide-y divide-[#1f2531]">
              {filteredVars.map((spec) => {
                const curVal = spec.read(doc);
                const isEditing = editingVar === spec.name;
                return (
                  <div key={spec.name} className="px-2.5 py-1.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-mono-cad font-semibold text-[#7dd3fc]">{spec.name}</div>
                      <div className="text-[10.5px] text-[#94a3b8] truncate">{spec.description}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isEditing ? (
                        <>
                          <input
                            type="text"
                            value={editingVal}
                            onChange={(e) => setEditingVal(e.target.value)}
                            className="w-24 bg-[#0e1116] border border-[#38bdf8] rounded px-1.5 py-0.5 font-mono-cad text-white"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              onUpdate((prev) => spec.write(prev, editingVal), false);
                              setEditingVar(null);
                              onNotify(`SETVAR ${spec.name} = ${editingVal}`, 'success');
                            }}
                            className="px-2 py-0.5 rounded bg-[#38bdf8] text-[#0f172a] font-semibold"
                          >
                            Apply
                          </button>
                        </>
                      ) : (
                        <>
                          <span className="font-mono-cad text-white bg-[#0e1116] border border-[#2a3240] rounded px-2 py-0.5 tabular-nums">
                            {curVal}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingVar(spec.name);
                              setEditingVal(curVal);
                            }}
                            className="px-2 py-0.5 rounded bg-[#1e2634] hover:bg-[#2a3447] text-[#cbd5e1]"
                          >
                            Edit
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex justify-end">
          <button type="button" onClick={onClose} className="px-4 py-1.5 rounded bg-[#38bdf8] text-[#0f172a] font-semibold">
            Done
          </button>
        </div>
      </div>
    </Shell>
  );
};

/* ============================================================================
 * 3. QUICKCALC CALCULATOR (QUICKCALC)
 * ========================================================================== */
const QuickCalcModal: React.FC<ToolsModalRouterProps> = ({
  doc,
  onInsertResultToCmd,
  onNotify,
  onClose,
}) => {
  const [expr, setExpr] = useState('250 * cos(30) + sqrt(144)');
  const [history, setHistory] = useState<Array<{ expr: string; result: string }>>([]);
  const [convVal, setConvVal] = useState('1000');
  const [fromUnit, setFromUnit] = useState<UnitName>(doc.settings.units || 'mm');
  const [toUnit, setToUnit] = useState<UnitName>(doc.settings.units === 'ft' ? 'm' : 'ft');

  const evalResult = useMemo(() => evaluateSafeMathExpression(expr), [expr]);
  const convertedVal = useMemo(() => {
    const num = Number(convVal);
    if (!Number.isFinite(num)) return '-';
    const fromM = UNIT_DEFINITIONS[fromUnit]?.metersPerUnit || 1;
    const toM = UNIT_DEFINITIONS[toUnit]?.metersPerUnit || 1;
    return ((num * fromM) / toM).toFixed(4);
  }, [convVal, fromUnit, toUnit]);

  const commitEval = () => {
    if (!evalResult.ok || evalResult.value === undefined) {
      onNotify(evalResult.error || 'Invalid expression', 'error');
      return;
    }
    const formatted = Number(evalResult.value.toFixed(6)).toString();
    setHistory((prev) => [{ expr, result: formatted }, ...prev].slice(0, 12));
    setExpr(formatted);
  };

  const keys = [
    '7', '8', '9', '/', 'sin(',
    '4', '5', '6', '*', 'cos(',
    '1', '2', '3', '-', 'tan(',
    '0', '.', '(', ')', '+',
    'pi', 'sqrt(', 'hypot(', '^', 'C',
  ];

  return (
    <Shell
      title="QuickCalc Engineering Calculator (QUICKCALC)"
      subtitle="Evaluate CAD trigonometry, expressions, and SI/FPS unit conversions"
      width="max-w-xl"
      onClose={onClose}
    >
      <div className="space-y-3">
        <div className="bg-[#12161c] border border-[#2a3240] rounded p-2.5 space-y-2">
          <div className="flex gap-1.5">
            <input
              type="text"
              value={expr}
              onChange={(e) => setExpr(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitEval();
              }}
              placeholder="Enter expression (e.g. hypot(3000, 4000))"
              className="flex-1 bg-[#0e1116] border border-[#333c4d] rounded px-2.5 py-1.5 text-white font-mono-cad"
            />
            <button
              type="button"
              onClick={commitEval}
              className="px-3 py-1.5 rounded bg-[#38bdf8] text-[#0f172a] font-semibold"
            >
              =
            </button>
          </div>
          <div className="flex items-center justify-between text-[11px]">
            <span className={evalResult.ok ? 'font-mono-cad text-[#7dd3fc] tabular-nums' : 'text-amber-300'}>
              {evalResult.ok && evalResult.value !== undefined
                ? `Result: ${Number(evalResult.value.toFixed(6))}`
                : evalResult.error}
            </span>
            {evalResult.ok && evalResult.value !== undefined && (
              <button
                type="button"
                onClick={() => {
                  const s = String(Number(evalResult.value!.toFixed(6)));
                  if (onInsertResultToCmd) onInsertResultToCmd(s);
                  else void navigator.clipboard?.writeText(s);
                  onNotify(`Copied ${s} to clipboard / command prompt.`, 'success');
                }}
                className="px-2 py-0.5 rounded bg-[#1b2433] hover:bg-[#243044] text-[#cbd5e1] flex items-center gap-1"
              >
                <ClipboardCopy size={11} /> Use Value
              </button>
            )}
          </div>
          <div className="grid grid-cols-5 gap-1">
            {keys.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  if (k === 'C') setExpr('');
                  else setExpr((prev) => prev + k);
                }}
                className="py-1.5 rounded bg-[#0e1116] hover:bg-[#1e2634] border border-[#2a3240] font-mono-cad text-[#e2e8f0]"
              >
                {k}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-[#12161c] border border-[#2a3240] rounded p-2.5 space-y-2">
          <div className="font-semibold text-[#94a3b8] flex items-center gap-1.5">
            <Calculator size={12} /> Units Conversion (SI & FPS)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="number"
              value={convVal}
              onChange={(e) => setConvVal(e.target.value)}
              className="bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white font-mono-cad tabular-nums"
            />
            <select
              value={fromUnit}
              onChange={(e) => setFromUnit(e.target.value as UnitName)}
              className="bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
            >
              {UNIT_LIST.filter((u) => u.id !== 'unitless').map((u) => (
                <option key={u.id} value={u.id}>{u.name} ({u.shortLabel})</option>
              ))}
            </select>
            <select
              value={toUnit}
              onChange={(e) => setToUnit(e.target.value as UnitName)}
              className="bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
            >
              {UNIT_LIST.filter((u) => u.id !== 'unitless').map((u) => (
                <option key={u.id} value={u.id}>{u.name} ({u.shortLabel})</option>
              ))}
            </select>
          </div>
          <div className="text-[11px] font-mono-cad text-white tabular-nums">
            {convVal || 0} {UNIT_DEFINITIONS[fromUnit]?.shortLabel} = {convertedVal} {UNIT_DEFINITIONS[toUnit]?.shortLabel}
          </div>
        </div>

        {history.length > 0 && (
          <div className="max-h-24 overflow-y-auto cad-scroll bg-[#12161c] border border-[#2a3240] rounded p-2 space-y-1">
            {history.map((h, i) => (
              <div key={i} className="flex justify-between font-mono-cad text-[11px]">
                <span className="text-[#94a3b8] truncate">{h.expr}</span>
                <button type="button" onClick={() => setExpr(h.result)} className="text-[#38bdf8] hover:underline">
                  = {h.result}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </Shell>
  );
};

/* ============================================================================
 * 4. DATA EXTRACTION (DATAEXTRACTION)
 * ========================================================================== */
const DataExtractionModal: React.FC<ToolsModalRouterProps> = ({
  doc,
  selectedIds,
  onUpdateSpaceEntities,
  onNotify,
  onClose,
}) => {
  const [scope, setScope] = useState<'all' | 'selection'>(selectedIds.size > 0 ? 'selection' : 'all');
  const [groupIdentical, setGroupIdentical] = useState(true);
  const [query, setQuery] = useState('');

  const rows = useMemo(() => {
    const raw = extractDrawingData(doc, scope, selectedIds, groupIdentical);
    const q = query.trim().toLowerCase();
    return q
      ? raw.filter(
          (r) =>
            r.entityType.toLowerCase().includes(q) ||
            r.nameOrText.toLowerCase().includes(q) ||
            r.layer.toLowerCase().includes(q)
        )
      : raw;
  }, [doc, scope, selectedIds, groupIdentical, query]);

  const handleExportCsv = () => {
    const csv = extractionRowsToCsv(rows);
    const stem = doc.metadata.filename.replace(/\.[^.]+$/, '') || 'Drawing';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${stem}_extraction.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify(`Exported ${rows.length} row(s) to "${stem}_extraction.csv".`, 'success');
  };

  const handleInsertTable = () => {
    const bbox = getDocumentBBox(doc.entities, doc.blocks);
    const insertPt = bbox ? { x: bbox.maxX + 400, y: bbox.maxY } : { x: 0, y: 0 };
    const tbl = buildExtractionTableEntity(rows, insertPt, doc.activeLayerId || '0');
    onUpdateSpaceEntities((ents) => [...ents, tbl], true);
    onNotify(`Inserted Data Extraction Table (${tbl.rows} rows).`, 'success');
    onClose();
  };

  return (
    <Shell
      title="Data Extraction Schedule (DATAEXTRACTION)"
      subtitle="Extract block quantities, entity lengths, areas, layers, and text into CSV or a CAD Table"
      width="max-w-3xl"
      onClose={onClose}
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2 bg-[#12161c] border border-[#2a3240] rounded p-2.5">
          <select
            value={scope}
            onChange={(e) => setScope(e.target.value as 'all' | 'selection')}
            className="bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
          >
            <option value="all">Include entire current space</option>
            <option value="selection" disabled={selectedIds.size === 0}>
              Selected objects only ({selectedIds.size})
            </option>
          </select>
          <label className="flex items-center gap-1.5 cursor-pointer text-[#cbd5e1]">
            <input
              type="checkbox"
              checked={groupIdentical}
              onChange={(e) => setGroupIdentical(e.target.checked)}
            />
            <span>Combine identical rows</span>
          </label>
          <input
            type="text"
            placeholder="Filter rows..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="ml-auto bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
          />
        </div>

        <div className="max-h-64 overflow-auto cad-scroll bg-[#12161c] border border-[#2a3240] rounded">
          <table className="w-full text-left border-collapse text-[11px]">
            <thead className="bg-[#161c26] text-[#94a3b8] sticky top-0">
              <tr>
                <th className="px-2.5 py-1.5 border-b border-[#2a3240]">Qty</th>
                <th className="px-2.5 py-1.5 border-b border-[#2a3240]">Type</th>
                <th className="px-2.5 py-1.5 border-b border-[#2a3240]">Name / Text</th>
                <th className="px-2.5 py-1.5 border-b border-[#2a3240]">Layer</th>
                <th className="px-2.5 py-1.5 border-b border-[#2a3240] text-right">Length</th>
                <th className="px-2.5 py-1.5 border-b border-[#2a3240] text-right">Area</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1d2430] font-mono-cad tabular-nums">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-5 text-center text-[#64748b] font-sans">
                    No matching drawing entities found.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.groupKey} className="hover:bg-[#19212e]">
                    <td className="px-2.5 py-1.5 text-[#38bdf8]">{r.count}</td>
                    <td className="px-2.5 py-1.5 text-white">{r.entityType}</td>
                    <td className="px-2.5 py-1.5 text-[#cbd5e1] max-w-[180px] truncate">{r.nameOrText}</td>
                    <td className="px-2.5 py-1.5 text-[#94a3b8]">{r.layer}</td>
                    <td className="px-2.5 py-1.5 text-right text-[#e2e8f0]">{r.totalLength > 0 ? r.totalLength.toFixed(1) : '-'}</td>
                    <td className="px-2.5 py-1.5 text-right text-[#e2e8f0]">{r.totalArea > 0 ? r.totalArea.toFixed(1) : '-'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={() => void handleExportCsv()}
            className="px-3 py-1.5 rounded bg-[#0f2936] hover:bg-[#163a4d] border border-[#0284c7]/60 text-[#7dd3fc] flex items-center gap-1.5"
          >
            <Download size={12} /> Export .CSV
          </button>
          <button
            type="button"
            onClick={handleInsertTable}
            className="px-3 py-1.5 rounded bg-[#38bdf8] text-[#0f172a] font-semibold flex items-center gap-1.5"
          >
            <Table size={12} /> Insert CAD Table
          </button>
        </div>
      </div>
    </Shell>
  );
};

/* ============================================================================
 * 5. DATA LINK MANAGER (DATALINK)
 * ========================================================================== */
const DataLinkModal: React.FC<ToolsModalRouterProps> = ({
  doc,
  onUpdate,
  onNotify,
  onClose,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [name, setName] = useState('Door_Window_Schedule');
  const [csvText, setCsvText] = useState(
    'MARK,WIDTH (mm),HEIGHT (mm),FIRE RATING\nD1,900,2100,60 min\nD2,1000,2100,90 min\nW1,1500,1200,-'
  );
  const links = doc.dataLinks || [];

  const createAndInsertLink = () => {
    const cleanName = name.trim() || `DataLink_${links.length + 1}`;
    const parsed = parseCsvToDataLinkTable(csvText);
    const allCells = [parsed.headers, ...parsed.rows];
    const tableId = createId('table');
    const bbox = getDocumentBBox(doc.entities, doc.blocks);
    const pos = bbox ? { x: bbox.maxX + 400, y: bbox.maxY } : { x: 0, y: 0 };

    const tbl: TableEntity = {
      id: tableId,
      type: 'table',
      layerId: doc.activeLayerId || '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      position: pos,
      rows: allCells.length,
      cols: parsed.headers.length,
      rowHeights: Array.from({ length: allCells.length }, () => 120),
      colWidths: Array.from({ length: parsed.headers.length }, () => 300),
      cells: allCells,
      textHeight: 42,
      headerRow: true,
      headerFillColor: '#1e293b',
    };

    const entry: DataLinkEntry = {
      id: createId('dlink'),
      name: cleanName,
      sourceName: `${cleanName}.csv`,
      headers: parsed.headers,
      rows: parsed.rows,
      tableEntityId: tableId,
      updatedAt: new Date().toISOString(),
      autoSync: true,
    };

    onUpdate(
      (prev) => ({
        ...prev,
        entities: [...prev.entities, tbl],
        dataLinks: [...(prev.dataLinks || []), entry],
      }),
      true
    );
    onNotify(`Created Data Link "${cleanName}" and inserted CAD Table.`, 'success');
  };

  return (
    <Shell
      title="Data Link Manager (DATALINK)"
      subtitle="Link external CSV / spreadsheet schedules directly to drawing CAD Tables"
      width="max-w-3xl"
      onClose={onClose}
    >
      <div className="space-y-3">
        <div className="bg-[#12161c] border border-[#2a3240] rounded p-2.5 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Data link name"
              className="flex-1 bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
            />
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.tsv,.txt"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setName(file.name.replace(/\.[^.]+$/, ''));
                setCsvText(await file.text());
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="px-2.5 py-1 rounded bg-[#1b2433] hover:bg-[#243044] text-[#cbd5e1] flex items-center gap-1"
            >
              <Upload size={12} /> Load .CSV/.TSV
            </button>
            <button
              type="button"
              onClick={createAndInsertLink}
              className="px-3 py-1 rounded bg-[#38bdf8] text-[#0f172a] font-semibold flex items-center gap-1"
            >
              <Plus size={12} /> Link & Insert Table
            </button>
          </div>
          <textarea
            rows={4}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full bg-[#0e1116] border border-[#333c4d] rounded p-2 font-mono-cad text-[11px] text-[#e2e8f0]"
          />
        </div>

        <div className="bg-[#12161c] border border-[#2a3240] rounded divide-y divide-[#1f2531] max-h-44 overflow-y-auto cad-scroll">
          {links.length === 0 ? (
            <div className="p-4 text-center text-[#64748b]">No data links created in this drawing yet.</div>
          ) : (
            links.map((lk) => (
              <div key={lk.id} className="px-3 py-2 flex items-center justify-between gap-2">
                <div>
                  <div className="text-white font-semibold">{lk.name}</div>
                  <div className="text-[10.5px] text-[#94a3b8]">
                    {lk.rows.length} rows × {lk.headers.length} cols · Updated {new Date(lk.updatedAt).toLocaleString()}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const res = syncDataLinksInDocument(doc);
                      onUpdate(() => res.doc, true);
                      onNotify(`Updated ${res.syncedCount} linked table(s).`, 'success');
                    }}
                    className="px-2.5 py-1 rounded bg-[#0f2936] text-[#7dd3fc] flex items-center gap-1"
                  >
                    <RefreshCw size={11} /> Sync
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((prev) => ({
                        ...prev,
                        dataLinks: (prev.dataLinks || []).filter((x) => x.id !== lk.id),
                      }), true)
                    }
                    className="p-1.5 rounded bg-[#2a1c22] text-[#fca5a5]"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </Shell>
  );
};

/* ============================================================================
 * 6. ACTION RECORDER (ACTPLAY / ACTRECORD)
 * ========================================================================== */
const ActionRecorderModal: React.FC<ToolsModalRouterProps> = ({
  doc,
  actionRecording = false,
  recordedSteps = [],
  onToggleActionRecording,
  onStopActionRecording,
  onPlayActionSteps,
  onUpdate,
  onNotify,
  onClose,
}) => {
  const [macroName, setMacroName] = useState(`ActionMacro_${(doc.actionMacros?.length || 0) + 1}`);
  const macros = doc.actionMacros || [];

  return (
    <Shell
      title="Action Recorder & Macro Manager"
      subtitle="Record command sequences and replay parametric drafting macros"
      width="max-w-2xl"
      onClose={onClose}
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#12161c] border border-[#2a3240] rounded p-3">
          <div>
            <div className="text-white font-semibold">
              {actionRecording ? `Recording Active (${recordedSteps.length} step(s))` : 'Recorder Ready'}
            </div>
            <div className="text-[11px] text-[#94a3b8]">
              Capture live drawing commands as you work, then save & replay them anytime.
            </div>
          </div>
          <div className="flex items-center gap-2">
            {!actionRecording ? (
              <button
                type="button"
                onClick={onToggleActionRecording}
                className="px-3 py-1.5 rounded bg-rose-600 hover:bg-rose-500 text-white font-semibold flex items-center gap-1.5"
              >
                <Play size={12} /> Start Recording
              </button>
            ) : (
              <>
                <input
                  type="text"
                  value={macroName}
                  onChange={(e) => setMacroName(e.target.value)}
                  className="bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white w-36"
                />
                <button
                  type="button"
                  onClick={() => onStopActionRecording?.(macroName)}
                  className="px-3 py-1.5 rounded bg-[#38bdf8] text-[#0f172a] font-semibold flex items-center gap-1.5"
                >
                  <Square size={12} /> Stop & Save
                </button>
              </>
            )}
          </div>
        </div>

        <div className="bg-[#12161c] border border-[#2a3240] rounded divide-y divide-[#1f2531] max-h-56 overflow-y-auto cad-scroll">
          {macros.length === 0 ? (
            <div className="p-5 text-center text-[#64748b]">No saved Action Macros yet. Click Start Recording and run CAD commands.</div>
          ) : (
            macros.map((m: ActionMacroEntry) => (
              <div key={m.id} className="px-3 py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-white font-semibold">{m.name}</div>
                  <div className="text-[10.5px] text-[#94a3b8] font-mono-cad truncate">
                    {m.steps.length} step(s): {m.steps.map((s) => (s.param ? `${s.command}(${s.param})` : s.command)).join(' -> ')}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onPlayActionSteps?.(m.steps);
                      onNotify(`Replayed Action Macro "${m.name}".`, 'success');
                      onClose();
                    }}
                    className="px-2.5 py-1 rounded bg-[#38bdf8] text-[#0f172a] font-semibold flex items-center gap-1"
                  >
                    <Play size={11} /> Play
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((prev) => ({
                        ...prev,
                        actionMacros: (prev.actionMacros || []).filter((x) => x.id !== m.id),
                      }), true)
                    }
                    className="p-1.5 rounded bg-[#2a1c22] text-[#fca5a5]"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </Shell>
  );
};

/* ============================================================================
 * 7. LOAD APPLICATION (APPLOAD)
 * ========================================================================== */
const SAMPLE_ROUTINES: Array<{ name: string; kind: 'lsp' | 'scr'; code: string }> = [
  {
    name: 'TitleBox_Border.scr',
    kind: 'scr',
    code: '; Draws 420x297 border & inner frame\nREC\n0,0\n4200,2970\nREC\n150,150\n4050,2820',
  },
  {
    name: 'Datum_Crosshair.lsp',
    kind: 'lsp',
    code: '(defun C:DATUM ()\n  (command "CIRCLE" "0,0" "250")\n  (command "LINE" "-400,0" "400,0" "")\n  (command "LINE" "0,-400" "0,400" "")\n  (princ "Datum created.")\n)\n(DATUM)',
  },
];

const AppLoadModal: React.FC<ToolsModalRouterProps> = ({
  doc,
  onExecuteScriptLines,
  onUpdate,
  onNotify,
  onClose,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const apps = doc.loadedApps || [];

  const runRoutine = (app: LoadedAppRoutine | { name: string; kind: 'lsp' | 'scr' | 'macro'; code: string }) => {
    if (app.kind === 'lsp') {
      const res = evaluateMiniAutoLisp(app.code);
      if (res.queuedScriptLines.length > 0) {
        onExecuteScriptLines?.(res.queuedScriptLines);
      }
      onNotify(`Executed AutoLISP "${app.name}" (${res.queuedScriptLines.length} CAD step(s)).`, 'success');
    } else {
      const lines = parseCadScriptLines(app.code);
      onExecuteScriptLines?.(lines);
      onNotify(`Executed script "${app.name}" (${lines.length} line(s)).`, 'success');
    }
    onClose();
  };

  const addApp = (name: string, kind: 'lsp' | 'scr' | 'macro', code: string) => {
    const entry: LoadedAppRoutine = {
      id: createId('app'),
      name,
      kind,
      code,
      loadedAt: new Date().toISOString(),
    };
    onUpdate((prev) => ({
      ...prev,
      loadedApps: [...(prev.loadedApps || []), entry],
    }), false);
    onNotify(`Loaded "${name}".`, 'success');
  };

  return (
    <Shell
      title="Load / Unload Applications (APPLOAD)"
      subtitle="Load AutoLISP (.lsp) and Script (.scr) routines into your active drafting session"
      width="max-w-2xl"
      onClose={onClose}
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#12161c] border border-[#2a3240] rounded p-2.5">
          <input
            ref={fileRef}
            type="file"
            accept=".lsp,.scr,.txt"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const kind = f.name.toLowerCase().endsWith('.lsp') ? 'lsp' : 'scr';
              addApp(f.name, kind, await f.text());
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="px-3 py-1.5 rounded bg-[#38bdf8] text-[#0f172a] font-semibold flex items-center gap-1.5"
          >
            <Upload size={12} /> Browse .LSP / .SCR File...
          </button>
          <div className="flex items-center gap-1.5">
            {SAMPLE_ROUTINES.map((sr) => (
              <button
                key={sr.name}
                type="button"
                onClick={() => addApp(sr.name, sr.kind, sr.code)}
                className="px-2.5 py-1 rounded bg-[#1b2433] hover:bg-[#243044] text-[#cbd5e1]"
              >
                + Load {sr.name}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-[#12161c] border border-[#2a3240] rounded divide-y divide-[#1f2531] max-h-56 overflow-y-auto cad-scroll">
          {apps.length === 0 ? (
            <div className="p-5 text-center text-[#64748b]">No external applications loaded yet.</div>
          ) : (
            apps.map((app) => (
              <div key={app.id} className="px-3 py-2 flex items-center justify-between gap-2">
                <div>
                  <div className="text-white font-semibold flex items-center gap-1.5">
                    <FileCode size={12} className="text-[#38bdf8]" /> {app.name}
                  </div>
                  <div className="text-[10px] text-[#94a3b8]">
                    Type: {app.kind.toUpperCase()} · Loaded {new Date(app.loadedAt).toLocaleTimeString()}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => runRoutine(app)}
                    className="px-2.5 py-1 rounded bg-[#0f2936] text-[#7dd3fc] flex items-center gap-1"
                  >
                    <Play size={11} /> Run
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((prev) => ({
                        ...prev,
                        loadedApps: (prev.loadedApps || []).filter((x) => x.id !== app.id),
                      }), false)
                    }
                    className="p-1.5 rounded bg-[#2a1c22] text-[#fca5a5]"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </Shell>
  );
};

/* ============================================================================
 * 8. RUN SCRIPT (SCRIPT)
 * ========================================================================== */
const ScriptRunnerModal: React.FC<ToolsModalRouterProps> = ({
  onExecuteScriptLines,
  onNotify,
  onClose,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [scriptText, setScriptText] = useState(
    '; AutoCAD Script (.scr) — commands & coordinates one per line\nRECTANG\n0,0\n3000,2000\nCIRCLE\n1500,1000\n450\nZOOM_EXTENTS'
  );

  const runScript = () => {
    const lines = parseCadScriptLines(scriptText);
    if (lines.length === 0) {
      onNotify('Script contains no executable lines.', 'error');
      return;
    }
    onExecuteScriptLines?.(lines);
    onNotify(`Executed CAD Script (${lines.length} line(s)).`, 'success');
    onClose();
  };

  return (
    <Shell
      title="Run CAD Script (SCRIPT)"
      subtitle="Execute multi-line .SCR command & coordinate sequences automatically"
      width="max-w-2xl"
      onClose={onClose}
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".scr,.txt"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setScriptText(await f.text());
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="px-3 py-1 rounded bg-[#1b2433] hover:bg-[#243044] text-[#cbd5e1] flex items-center gap-1.5"
          >
            <Upload size={12} /> Open .SCR File...
          </button>
          <span className="text-[11px] text-[#94a3b8]">Lines starting with ; are ignored as comments</span>
        </div>

        <textarea
          rows={9}
          value={scriptText}
          onChange={(e) => setScriptText(e.target.value)}
          className="w-full bg-[#0e1116] border border-[#333c4d] rounded p-2.5 font-mono-cad text-[#e2e8f0]"
        />

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded bg-[#2a313e] text-[#cbd5e1]">
            Cancel
          </button>
          <button
            type="button"
            onClick={runScript}
            className="px-4 py-1.5 rounded bg-[#38bdf8] text-[#0f172a] font-semibold flex items-center gap-1.5"
          >
            <Terminal size={12} /> Run Script
          </button>
        </div>
      </div>
    </Shell>
  );
};

/* ============================================================================
 * 9. MACRO EDITOR / RUNNER (VBAIDE / VBARUN)
 * ========================================================================== */
const MacroIdeModal: React.FC<ToolsModalRouterProps> = ({
  doc,
  onExecuteScriptLines,
  onUpdate,
  onNotify,
  onClose,
}) => {
  const [macroTitle, setMacroTitle] = useState('Grid_Columns_Macro');
  const [macroBody, setMacroBody] = useState(
    'CIRCLE\n0,0\n150\nCIRCLE\n3000,0\n150\nCIRCLE\n0,3000\n150\nCIRCLE\n3000,3000\n150'
  );
  const macros = (doc.loadedApps || []).filter((a) => a.kind === 'macro');

  const runMacroCode = (code: string) => {
    const lines = parseCadScriptLines(code);
    onExecuteScriptLines?.(lines);
    onNotify(`Macro executed (${lines.length} command step(s)).`, 'success');
    onClose();
  };

  return (
    <Shell
      title="Automation Macros (VBARUN / VBAIDE)"
      subtitle="Create, save, and execute parametric CAD automation routines"
      width="max-w-2xl"
      onClose={onClose}
    >
      <div className="space-y-3">
        <div className="flex gap-2">
          <input
            type="text"
            value={macroTitle}
            onChange={(e) => setMacroTitle(e.target.value)}
            className="flex-1 bg-[#0e1116] border border-[#333c4d] rounded px-2.5 py-1.5 text-white"
            placeholder="Macro name"
          />
          <button
            type="button"
            onClick={() => {
              onUpdate(
                (prev) => ({
                  ...prev,
                  loadedApps: [
                    ...(prev.loadedApps || []).filter((a) => a.name !== macroTitle),
                    {
                      id: createId('macro'),
                      name: macroTitle.trim() || 'Macro1',
                      kind: 'macro',
                      code: macroBody,
                      loadedAt: new Date().toISOString(),
                    },
                  ],
                }),
                false
              );
              onNotify(`Saved macro "${macroTitle}".`, 'success');
            }}
            className="px-3 py-1.5 rounded bg-[#1b2433] hover:bg-[#243044] text-[#7dd3fc]"
          >
            Save Macro
          </button>
          <button
            type="button"
            onClick={() => runMacroCode(macroBody)}
            className="px-3 py-1.5 rounded bg-[#38bdf8] text-[#0f172a] font-semibold flex items-center gap-1"
          >
            <Play size={12} /> Run
          </button>
        </div>

        <textarea
          rows={7}
          value={macroBody}
          onChange={(e) => setMacroBody(e.target.value)}
          className="w-full bg-[#0e1116] border border-[#333c4d] rounded p-2.5 font-mono-cad text-[#e2e8f0]"
        />

        {macros.length > 0 && (
          <div className="bg-[#12161c] border border-[#2a3240] rounded divide-y divide-[#1f2531] max-h-32 overflow-y-auto cad-scroll">
            {macros.map((m) => (
              <div key={m.id} className="px-2.5 py-1.5 flex items-center justify-between gap-2">
                <span className="text-white">{m.name}</span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMacroTitle(m.name);
                      setMacroBody(m.code);
                    }}
                    className="px-2 py-0.5 rounded bg-[#1b2433] text-[#cbd5e1]"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => runMacroCode(m.code)}
                    className="px-2 py-0.5 rounded bg-[#0f2936] text-[#7dd3fc]"
                  >
                    Run
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Shell>
  );
};

/* ============================================================================
 * 10. VISUAL LISP CONSOLE & EDITOR (VLISP)
 * ========================================================================== */
const VisualLispModal: React.FC<ToolsModalRouterProps> = ({
  onExecuteScriptLines,
  onNotify,
  onClose,
}) => {
  const [code, setCode] = useState(
    '(setq cx 1000 cy 800 r 350)\n(command "CIRCLE" (list cx cy) r)\n(command "LINE" (list (- cx r) cy) (list (+ cx r) cy) "")\n(princ (strcat "Circle at R=" (rtos r 2 1)))'
  );
  const [output, setOutput] = useState<string[]>([]);

  const handleEvaluate = () => {
    try {
      const res = evaluateMiniAutoLisp(code);
      setOutput([
        ...res.logs,
        `Return value: ${res.returnValue}`,
        ...(res.queuedScriptLines.length > 0
          ? [`Executed ${res.queuedScriptLines.length} (command ...) token(s) on canvas.`]
          : []),
      ]);
      if (res.queuedScriptLines.length > 0) {
        onExecuteScriptLines?.(res.queuedScriptLines);
      }
      onNotify(`AutoLISP evaluated cleanly (${res.returnValue}).`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AutoLISP syntax error';
      setOutput([`[ERROR] ${msg}`]);
      onNotify(msg, 'error');
    }
  };

  return (
    <Shell
      title="Visual LISP Console & Editor (VLISP)"
      subtitle="Evaluate AutoLISP (setq), (defun), (command), (polar), and math expressions"
      width="max-w-2xl"
      onClose={onClose}
    >
      <div className="space-y-3">
        <textarea
          rows={7}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className="w-full bg-[#0e1116] border border-[#333c4d] rounded p-2.5 font-mono-cad text-[#e2e8f0]"
        />
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-[#94a3b8]">
            Supports: setq, defun, command, repeat, if, list, polar, +, -, *, /, sqrt, sin, cos, rtos, princ
          </span>
          <button
            type="button"
            onClick={handleEvaluate}
            className="px-4 py-1.5 rounded bg-[#38bdf8] text-[#0f172a] font-semibold flex items-center gap-1.5"
          >
            <Code2 size={12} /> Evaluate LISP
          </button>
        </div>

        <div className="bg-[#0b0f14] border border-[#2a3240] rounded p-2.5 max-h-32 overflow-y-auto cad-scroll font-mono-cad text-[11px] space-y-0.5">
          {output.length === 0 ? (
            <div className="text-[#64748b]">Console ready. Click Evaluate LISP to run.</div>
          ) : (
            output.map((line, i) => (
              <div key={i} className={line.startsWith('[ERROR]') ? 'text-rose-400' : 'text-emerald-300'}>
                {line}
              </div>
            ))
          )}
        </div>
      </div>
    </Shell>
  );
};

/* ============================================================================
 * 11. NAMED UCS MANAGER (UCSMAN)
 * ========================================================================== */
const UcsManagerModal: React.FC<ToolsModalRouterProps> = ({
  doc,
  onUpdate,
  onNotify,
  onClose,
}) => {
  const [name, setName] = useState(`UCS_${(doc.namedUcs?.length || 0) + 1}`);
  const [ox, setOx] = useState(String(doc.settings.ucsOrigin.x));
  const [oy, setOy] = useState(String(doc.settings.ucsOrigin.y));
  const [ang, setAng] = useState(String(doc.settings.ucsAngle || 0));

  const presets = doc.namedUcs || [];

  const activateUcs = (label: string, origin: { x: number; y: number }, angle: number) => {
    onUpdate(
      (prev) => ({
        ...prev,
        activeUcsName: label,
        settings: {
          ...prev.settings,
          ucsOrigin: origin,
          ucsAngle: angle,
          ucsIconVisible: true,
        },
      }),
      false
    );
    onNotify(`Active UCS set to "${label}" (${origin.x}, ${origin.y}) @ ${angle}°.`, 'success');
  };

  const saveNamedUcs = () => {
    const clean = name.trim() || `UCS_${presets.length + 1}`;
    const entry: NamedUcsPreset = {
      id: createId('ucs'),
      name: clean,
      origin: { x: Number(ox) || 0, y: Number(oy) || 0 },
      angle: Number(ang) || 0,
    };
    onUpdate(
      (prev) => ({
        ...prev,
        activeUcsName: clean,
        namedUcs: [...(prev.namedUcs || []).filter((u) => u.name !== clean), entry],
        settings: {
          ...prev.settings,
          ucsOrigin: entry.origin,
          ucsAngle: entry.angle,
          ucsIconVisible: true,
        },
      }),
      true
    );
    onNotify(`Saved & activated UCS "${clean}".`, 'success');
  };

  return (
    <Shell
      title="UCS Manager (UCSMAN)"
      subtitle="Manage Named User Coordinate Systems, Origin, and X-Axis rotation"
      width="max-w-2xl"
      onClose={onClose}
    >
      <div className="space-y-3">
        <div className="bg-[#12161c] border border-[#2a3240] rounded p-2.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-white font-semibold flex items-center gap-1.5">
              <Compass size={13} className="text-[#38bdf8]" /> Current UCS: {doc.activeUcsName || 'World'}
            </div>
            <div className="text-[11px] font-mono-cad text-[#94a3b8] tabular-nums">
              Origin: ({doc.settings.ucsOrigin.x}, {doc.settings.ucsOrigin.y}) · Angle: {doc.settings.ucsAngle}°
            </div>
          </div>
          <button
            type="button"
            onClick={() => activateUcs('World', { x: 0, y: 0 }, 0)}
            className="px-3 py-1 rounded bg-[#1b2433] hover:bg-[#243044] text-[#7dd3fc]"
          >
            Set Current: World (WCS)
          </button>
        </div>

        <div className="bg-[#12161c] border border-[#2a3240] rounded p-2.5 space-y-2">
          <div className="text-[#94a3b8] font-semibold">Define / Save Named UCS</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="UCS Name"
              className="bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
            />
            <input
              type="number"
              value={ox}
              onChange={(e) => setOx(e.target.value)}
              placeholder="Origin X"
              className="bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white font-mono-cad tabular-nums"
            />
            <input
              type="number"
              value={oy}
              onChange={(e) => setOy(e.target.value)}
              placeholder="Origin Y"
              className="bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white font-mono-cad tabular-nums"
            />
            <input
              type="number"
              value={ang}
              onChange={(e) => setAng(e.target.value)}
              placeholder="Angle °"
              className="bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white font-mono-cad tabular-nums"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={saveNamedUcs}
              className="px-3 py-1 rounded bg-[#38bdf8] text-[#0f172a] font-semibold flex items-center gap-1"
            >
              <Plus size={12} /> Save & Set Current
            </button>
          </div>
        </div>

        <div className="bg-[#12161c] border border-[#2a3240] rounded divide-y divide-[#1f2531] max-h-44 overflow-y-auto cad-scroll">
          <div className="px-3 py-2 flex items-center justify-between gap-2">
            <div>
              <div className="text-white font-semibold">World (WCS)</div>
              <div className="text-[10.5px] font-mono-cad text-[#94a3b8]">Origin (0, 0) · 0°</div>
            </div>
            <button
              type="button"
              onClick={() => activateUcs('World', { x: 0, y: 0 }, 0)}
              className="px-2.5 py-1 rounded bg-[#0f2936] text-[#7dd3fc]"
            >
              Set Current
            </button>
          </div>
          {presets.map((u) => (
            <div key={u.id} className="px-3 py-2 flex items-center justify-between gap-2">
              <div>
                <div className="text-white font-semibold">{u.name}</div>
                <div className="text-[10.5px] font-mono-cad text-[#94a3b8] tabular-nums">
                  Origin ({u.origin.x}, {u.origin.y}) · {u.angle}°
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => activateUcs(u.name, u.origin, u.angle)}
                  className="px-2.5 py-1 rounded bg-[#0f2936] text-[#7dd3fc]"
                >
                  Set Current
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdate((prev) => ({
                      ...prev,
                      namedUcs: (prev.namedUcs || []).filter((x) => x.id !== u.id),
                    }), true)
                  }
                  className="p-1.5 rounded bg-[#2a1c22] text-[#fca5a5]"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Shell>
  );
};

/* ============================================================================
 * 12. GEOGRAPHIC LOCATION (GEOGRAPHICLOCATION)
 * ========================================================================== */
const GeographicLocationModal: React.FC<ToolsModalRouterProps> = ({
  doc,
  onUpdate,
  onNotify,
  onClose,
}) => {
  const existing = doc.settings.geoLocation || {
    enabled: true,
    latitude: 37.7749,
    longitude: -122.4194,
    elevation: 16,
    northAngleDeg: 0,
    coordinateSystem: 'WGS84 (EPSG:4326)',
    timeZone: 'UTC-08:00',
    locationLabel: 'Project Site Datum',
  };
  const [geo, setGeo] = useState<GeographicLocationConfig>(existing);

  const saveGeo = (enabled: boolean) => {
    onUpdate(
      (prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          geoLocation: { ...geo, enabled },
        },
      }),
      true
    );
    onNotify(
      enabled
        ? `Geographic Location set: ${geo.locationLabel} (${geo.latitude.toFixed(4)}, ${geo.longitude.toFixed(4)}).`
        : 'Cleared Geographic Location marker.',
      'success'
    );
    onClose();
  };

  return (
    <Shell
      title="Geographic Location (GEOGRAPHICLOCATION)"
      subtitle="Assign real-world Latitude/Longitude, CRS projection, elevation, and North azimuth"
      width="max-w-xl"
      onClose={onClose}
    >
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <label className="space-y-1 sm:col-span-2">
            <span className="text-[#94a3b8]">Site / Location Label</span>
            <input
              type="text"
              value={geo.locationLabel}
              onChange={(e) => setGeo({ ...geo, locationLabel: e.target.value })}
              className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[#94a3b8]">Latitude (°)</span>
            <input
              type="number"
              step="0.0001"
              value={geo.latitude}
              onChange={(e) => setGeo({ ...geo, latitude: Number(e.target.value) || 0 })}
              className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white font-mono-cad tabular-nums"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[#94a3b8]">Longitude (°)</span>
            <input
              type="number"
              step="0.0001"
              value={geo.longitude}
              onChange={(e) => setGeo({ ...geo, longitude: Number(e.target.value) || 0 })}
              className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white font-mono-cad tabular-nums"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[#94a3b8]">Site Elevation (m)</span>
            <input
              type="number"
              step="0.5"
              value={geo.elevation}
              onChange={(e) => setGeo({ ...geo, elevation: Number(e.target.value) || 0 })}
              className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white font-mono-cad tabular-nums"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[#94a3b8]">North Direction (°)</span>
            <input
              type="number"
              step="1"
              value={geo.northAngleDeg}
              onChange={(e) => setGeo({ ...geo, northAngleDeg: Number(e.target.value) || 0 })}
              className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white font-mono-cad tabular-nums"
            />
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="text-[#94a3b8]">GIS Coordinate System</span>
            <select
              value={geo.coordinateSystem}
              onChange={(e) => setGeo({ ...geo, coordinateSystem: e.target.value })}
              className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
            >
              <option value="WGS84 (EPSG:4326)">WGS84 (EPSG:4326)</option>
              <option value="WGS84 / Pseudo-Mercator (EPSG:3857)">WGS84 / Pseudo-Mercator (EPSG:3857)</option>
              <option value="NAD83 / StatePlane">NAD83 / US StatePlane</option>
              <option value="ETRS89 / UTM">ETRS89 / European UTM</option>
              <option value="OSGB 1936 / British National Grid">OSGB 1936 / British National Grid</option>
            </select>
          </label>
        </div>

        <div className="flex justify-between gap-2">
          <button
            type="button"
            onClick={() => saveGeo(false)}
            className="px-3 py-1.5 rounded bg-[#2a1c22] hover:bg-[#3f222b] text-[#fca5a5]"
          >
            Remove Location
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="px-3 py-1.5 rounded bg-[#2a313e] text-[#cbd5e1]">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => saveGeo(true)}
              className="px-4 py-1.5 rounded bg-[#38bdf8] text-[#0f172a] font-semibold flex items-center gap-1.5"
            >
              <Globe size={12} /> Set Geographic Location
            </button>
          </div>
        </div>
      </div>
    </Shell>
  );
};

/* ============================================================================
 * 13. CAD STANDARDS & LAYER TRANSLATOR (STANDARDS / CHECKSTANDARDS / LAYTRANS)
 * ========================================================================== */
const CadStandardsModal: React.FC<ToolsModalRouterProps> = ({
  modal,
  doc,
  onUpdate,
  onNotify,
  onClose,
}) => {
  const [tab, setTab] = useState<'check' | 'configure' | 'translate'>(
    modal === 'laytrans' ? 'translate' : modal === 'cadstandards' ? 'configure' : 'check'
  );
  const cfg = doc.settings.standardsConfig || DEFAULT_STANDARDS_CONFIG;
  const [reqLayersText, setReqLayersText] = useState((cfg.requiredLayers || ['0']).join(', '));
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [purgeSource, setPurgeSource] = useState(true);

  const issues = useMemo(() => runCadStandardsCheck(doc), [doc]);

  return (
    <Shell
      title="CAD Standards & Layer Translator"
      subtitle="Configure .DWS standard rules, check violations, and translate drawing layers"
      width="max-w-3xl"
      onClose={onClose}
    >
      <div className="space-y-3">
        <div className="flex gap-1.5 border-b border-[#2a3240] pb-2">
          <button
            type="button"
            onClick={() => setTab('check')}
            className={`px-3 py-1 rounded text-[11px] font-medium ${
              tab === 'check' ? 'bg-[#38bdf8] text-[#0f172a]' : 'bg-[#12161c] text-[#94a3b8]'
            }`}
          >
            Check Standards ({issues.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('configure')}
            className={`px-3 py-1 rounded text-[11px] font-medium ${
              tab === 'configure' ? 'bg-[#38bdf8] text-[#0f172a]' : 'bg-[#12161c] text-[#94a3b8]'
            }`}
          >
            Configure Standards...
          </button>
          <button
            type="button"
            onClick={() => setTab('translate')}
            className={`px-3 py-1 rounded text-[11px] font-medium ${
              tab === 'translate' ? 'bg-[#38bdf8] text-[#0f172a]' : 'bg-[#12161c] text-[#94a3b8]'
            }`}
          >
            Layer Translator (LAYTRANS)
          </button>
        </div>

        {tab === 'check' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between bg-[#12161c] border border-[#2a3240] rounded p-2.5">
              <span className="text-[#cbd5e1] flex items-center gap-1.5">
                <ShieldCheck size={14} className={issues.length === 0 ? 'text-emerald-400' : 'text-amber-300'} />
                {issues.length === 0
                  ? 'No CAD Standards violations found.'
                  : `${issues.length} standard issue(s) found`}
              </span>
              {issues.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onUpdate((prev) => {
                      let cur = prev;
                      for (const iss of runCadStandardsCheck(cur)) {
                        cur = fixCadStandardIssue(cur, iss);
                      }
                      return cur;
                    }, true);
                    onNotify(`Fixed ${issues.length} CAD standard issue(s).`, 'success');
                  }}
                  className="px-3 py-1 rounded bg-[#38bdf8] text-[#0f172a] font-semibold"
                >
                  Fix All Issues
                </button>
              )}
            </div>
            <div className="max-h-60 overflow-y-auto cad-scroll bg-[#12161c] border border-[#2a3240] rounded divide-y divide-[#1f2531]">
              {issues.map((iss) => (
                <div key={iss.id} className="px-3 py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-white font-semibold truncate">{iss.title}</div>
                    <div className="text-[10.5px] text-[#94a3b8] truncate">{iss.description}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdate((prev) => fixCadStandardIssue(prev, iss), true);
                      onNotify(`Applied: ${iss.fixActionLabel}`, 'success');
                    }}
                    className="px-2.5 py-1 rounded bg-[#0f2936] text-[#7dd3fc] shrink-0"
                  >
                    {iss.fixActionLabel}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'configure' && (
          <div className="bg-[#12161c] border border-[#2a3240] rounded p-3 space-y-2.5">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={cfg.enforceByLayer}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    settings: {
                      ...prev.settings,
                      standardsConfig: { ...cfg, enforceByLayer: e.target.checked },
                    },
                  }), false)
                }
              />
              <span>Enforce BYLAYER color and linetype inheritance</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={cfg.checkZeroLength}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    settings: {
                      ...prev.settings,
                      standardsConfig: { ...cfg, checkZeroLength: e.target.checked },
                    },
                  }), false)
                }
              />
              <span>Flag degenerate zero-length lines & zero-radius circles</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={cfg.checkUnusedStyles}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    settings: {
                      ...prev.settings,
                      standardsConfig: { ...cfg, checkUnusedStyles: e.target.checked },
                    },
                  }), false)
                }
              />
              <span>Flag unused Text and Dimension styles</span>
            </label>
            <label className="block space-y-1">
              <span className="text-[#94a3b8]">Required Standard Layers (comma-separated)</span>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={reqLayersText}
                  onChange={(e) => setReqLayersText(e.target.value)}
                  className="flex-1 bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    const list = reqLayersText
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean);
                    onUpdate((prev) => ({
                      ...prev,
                      settings: {
                        ...prev.settings,
                        standardsConfig: { ...cfg, requiredLayers: list },
                      },
                    }), false);
                    onNotify('Saved CAD Standards configuration.', 'success');
                  }}
                  className="px-3 py-1 rounded bg-[#38bdf8] text-[#0f172a] font-semibold"
                >
                  Save Rules
                </button>
              </div>
            </label>
          </div>
        )}

        {tab === 'translate' && (
          <div className="space-y-2.5">
            <div className="max-h-60 overflow-y-auto cad-scroll bg-[#12161c] border border-[#2a3240] rounded divide-y divide-[#1f2531]">
              {doc.layers.map((srcLayer) => (
                <div key={srcLayer.id} className="px-3 py-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-xs border border-white/20" style={{ backgroundColor: srcLayer.color }} />
                    <span className="text-white font-medium">{srcLayer.name}</span>
                  </div>
                  <select
                    value={mapping[srcLayer.id] || srcLayer.id}
                    onChange={(e) => setMapping((prev) => ({ ...prev, [srcLayer.id]: e.target.value }))}
                    className="bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
                  >
                    {doc.layers.map((tgt) => (
                      <option key={tgt.id} value={tgt.id}>
                        {tgt.id === srcLayer.id ? `(Keep on ${tgt.name})` : `Map -> ${tgt.name}`}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 cursor-pointer text-[#cbd5e1]">
                <input
                  type="checkbox"
                  checked={purgeSource}
                  onChange={(e) => setPurgeSource(e.target.checked)}
                />
                <span>Remove empty translated source layers</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  const res = translateDocumentLayers(doc, mapping, purgeSource);
                  onUpdate(() => res.doc, true);
                  setMapping({});
                  onNotify(`Translated ${res.movedCount} object(s) across layers.`, 'success');
                }}
                className="px-4 py-1.5 rounded bg-[#38bdf8] text-[#0f172a] font-semibold"
              >
                Translate Layers
              </button>
            </div>
          </div>
        )}
      </div>
    </Shell>
  );
};

/* ============================================================================
 * 14. CREATE LAYOUT WIZARD (LAYOUTWIZARD)
 * ========================================================================== */
const LayoutWizardModal: React.FC<ToolsModalRouterProps> = ({
  doc,
  onUpdate,
  onSwitchLayout,
  onNotify,
  onClose,
}) => {
  const existingPaperCount = doc.layouts.filter((l) => !l.isModel).length;
  const [name, setName] = useState(`Layout${existingPaperCount + 1}`);
  const [paperSize, setPaperSize] = useState<PaperSizeName>('A3');
  const [orientation, setOrientation] = useState<'landscape' | 'portrait'>('landscape');
  const [includeTitleBlock, setIncludeTitleBlock] = useState(true);
  const [drawingTitle, setDrawingTitle] = useState(doc.metadata.title || 'FLOOR PLAN & SECTION');
  const [vpScaleDenom, setVpScaleDenom] = useState(50);

  const createLayout = () => {
    const id = createId('layout');
    const paperSpec = PAPER_DIMENSIONS_MM[paperSize] || PAPER_DIMENSIONS_MM.A3;
    const sheetW = orientation === 'landscape' ? Math.max(paperSpec.width, paperSpec.height) : Math.min(paperSpec.width, paperSpec.height);
    const sheetH = orientation === 'landscape' ? Math.min(paperSpec.width, paperSpec.height) : Math.max(paperSpec.width, paperSpec.height);
    const bbox = getDocumentBBox(doc.entities, doc.blocks);
    const mc = bbox ? { x: (bbox.minX + bbox.maxX) / 2, y: (bbox.minY + bbox.maxY) / 2 } : { x: 0, y: 0 };

    const newTab: LayoutTab = {
      id,
      name: name.trim() || `Layout${existingPaperCount + 1}`,
      isModel: false,
      paperSize,
      orientation,
      showTitleBlock: includeTitleBlock,
      titleBlock: {
        projectTitle: doc.metadata.filename.replace(/\.[^.]+$/, '') || 'CAD PROJECT',
        drawingTitle,
        drawingNo: `A-10${existingPaperCount + 1}`,
        revision: 'R0',
        scaleLabel: `1:${vpScaleDenom}`,
        drawnBy: doc.metadata.author || 'CAD Designer',
        checkedBy: 'Chief Engineer',
        date: new Date().toISOString().slice(0, 10),
      },
      viewports: [
        {
          id: createId('vp'),
          name: 'Main Viewport',
          x: 20,
          y: 20,
          width: Math.max(80, sheetW - 40),
          height: Math.max(80, sheetH - (includeTitleBlock ? 64 : 40)),
          modelCenter: mc,
          modelScale: 1 / Math.max(1, vpScaleDenom),
          annoScaleRatio: vpScaleDenom,
          locked: false,
          on: true,
          showBorder: true,
          visualStyle: '2d_wireframe',
        },
      ],
      paperEntities: [],
      pageSetup: {
        paperSize,
        orientation,
        plotArea: 'layout',
        scaleMode: 'custom',
        customScale: 1 / Math.max(1, vpScaleDenom),
        colorMode: 'color',
        useLineweights: true,
      },
      standardScaleLabel: `1:${vpScaleDenom}`,
    };

    onUpdate((prev) => ({
      ...prev,
      layouts: [...prev.layouts, newTab],
      activeLayoutId: id,
    }), true);
    onSwitchLayout?.(id);
    onNotify(`Created Paper Layout "${newTab.name}" (${paperSize} ${orientation}).`, 'success');
    onClose();
  };

  return (
    <Shell
      title="Create Layout Wizard (LAYOUTWIZARD)"
      subtitle="Step-by-step setup for Paper Space sheet size, titleblock, and scaled Model viewport"
      width="max-w-xl"
      onClose={onClose}
    >
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <label className="space-y-1">
            <span className="text-[#94a3b8]">Layout Tab Name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[#94a3b8]">Drawing Sheet Title</span>
            <input
              type="text"
              value={drawingTitle}
              onChange={(e) => setDrawingTitle(e.target.value)}
              className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[#94a3b8]">Paper Size</span>
            <select
              value={paperSize}
              onChange={(e) => setPaperSize(e.target.value as PaperSizeName)}
              className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
            >
              {Object.keys(PAPER_DIMENSIONS_MM).map((sz) => (
                <option key={sz} value={sz}>{sz}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[#94a3b8]">Orientation</span>
            <select
              value={orientation}
              onChange={(e) => setOrientation(e.target.value as 'landscape' | 'portrait')}
              className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
            >
              <option value="landscape">Landscape</option>
              <option value="portrait">Portrait</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[#94a3b8]">Initial Viewport Scale</span>
            <select
              value={vpScaleDenom}
              onChange={(e) => setVpScaleDenom(Number(e.target.value))}
              className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white font-mono-cad"
            >
              {[1, 5, 10, 20, 25, 50, 100, 200, 500].map((d) => (
                <option key={d} value={d}>1:{d}</option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 pt-5 cursor-pointer">
            <input
              type="checkbox"
              checked={includeTitleBlock}
              onChange={(e) => setIncludeTitleBlock(e.target.checked)}
            />
            <span>Include CAD Title Block border</span>
          </label>
        </div>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded bg-[#2a313e] text-[#cbd5e1]">
            Cancel
          </button>
          <button
            type="button"
            onClick={createLayout}
            className="px-4 py-1.5 rounded bg-[#38bdf8] text-[#0f172a] font-semibold flex items-center gap-1.5"
          >
            <Layers size={12} /> Create Layout
          </button>
        </div>
      </div>
    </Shell>
  );
};

/* ============================================================================
 * 15. DRAFTING SETTINGS (DSETTINGS)
 * ========================================================================== */
const OSNAP_LABELS: Array<[OSnapMode, string]> = [
  ['endpoint', 'Endpoint'],
  ['midpoint', 'Midpoint'],
  ['center', 'Center'],
  ['node', 'Node'],
  ['quadrant', 'Quadrant'],
  ['intersection', 'Intersection'],
  ['extension', 'Extension'],
  ['perpendicular', 'Perpendicular'],
  ['tangent', 'Tangent'],
  ['nearest', 'Nearest'],
  ['parallel', 'Parallel'],
];

const DraftingSettingsModal: React.FC<ToolsModalRouterProps> = ({
  doc,
  onUpdate,
  onClose,
}) => {
  const [tab, setTab] = useState<'osnap' | 'grid' | 'polar' | 'dyn'>('osnap');
  const s = doc.settings;

  const patchSettings = (patch: Partial<DraftingSettings>) => {
    onUpdate((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }), false);
  };

  return (
    <Shell
      title="Drafting Settings (DSETTINGS / OSNAP)"
      subtitle="Configure Object Snap modes, Snap & Grid, Polar Tracking, and Dynamic Input"
      width="max-w-xl"
      onClose={onClose}
    >
      <div className="space-y-3">
        <div className="flex flex-wrap gap-1 border-b border-[#2a3240] pb-2">
          {(
            [
              ['osnap', 'Object Snap (F3)'],
              ['grid', 'Snap & Grid (F7/F9)'],
              ['polar', 'Polar Tracking (F10)'],
              ['dyn', 'Dynamic Input & Selection'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1 rounded text-[11px] font-medium ${
                tab === id ? 'bg-[#38bdf8] text-[#0f172a]' : 'bg-[#12161c] text-[#94a3b8]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'osnap' && (
          <div className="bg-[#12161c] border border-[#2a3240] rounded p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#232b38]">
              <label className="flex items-center gap-2 font-semibold text-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={s.osnap}
                  onChange={(e) => patchSettings({ osnap: e.target.checked })}
                />
                <span>Object Snap On (F3)</span>
              </label>
              <label className="flex items-center gap-2 text-[#cbd5e1] cursor-pointer">
                <input
                  type="checkbox"
                  checked={s.otrack}
                  onChange={(e) => patchSettings({ otrack: e.target.checked })}
                />
                <span>Object Snap Tracking (F11)</span>
              </label>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {OSNAP_LABELS.map(([key, lbl]) => (
                <label key={key} className="flex items-center gap-1.5 cursor-pointer text-[#cbd5e1]">
                  <input
                    type="checkbox"
                    checked={Boolean(s.osnapModes[key])}
                    onChange={(e) =>
                      patchSettings({
                        osnapModes: { ...s.osnapModes, [key]: e.target.checked },
                      })
                    }
                  />
                  <span>{lbl}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        {tab === 'grid' && (
          <div className="bg-[#12161c] border border-[#2a3240] rounded p-3 grid grid-cols-2 gap-3">
            <label className="flex items-center gap-2 cursor-pointer text-white">
              <input
                type="checkbox"
                checked={s.snap}
                onChange={(e) => patchSettings({ snap: e.target.checked })}
              />
              <span>Snap On (F9)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer text-white">
              <input
                type="checkbox"
                checked={s.grid}
                onChange={(e) => patchSettings({ grid: e.target.checked })}
              />
              <span>Grid On (F7)</span>
            </label>
            <label className="space-y-1">
              <span className="text-[#94a3b8]">Snap Spacing</span>
              <input
                type="number"
                min="1"
                value={s.snapSpacing}
                onChange={(e) => patchSettings({ snapSpacing: Math.max(1, Number(e.target.value) || 100) })}
                className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white font-mono-cad"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#94a3b8]">Grid Spacing</span>
              <input
                type="number"
                min="1"
                value={s.gridSpacing}
                onChange={(e) => patchSettings({ gridSpacing: Math.max(1, Number(e.target.value) || 500) })}
                className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white font-mono-cad"
              />
            </label>
          </div>
        )}

        {tab === 'polar' && (
          <div className="bg-[#12161c] border border-[#2a3240] rounded p-3 space-y-2.5">
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 cursor-pointer text-white">
                <input
                  type="checkbox"
                  checked={s.polar}
                  onChange={(e) => patchSettings({ polar: e.target.checked })}
                />
                <span>Polar Tracking On (F10)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer text-white">
                <input
                  type="checkbox"
                  checked={s.ortho}
                  onChange={(e) => patchSettings({ ortho: e.target.checked })}
                />
                <span>Ortho Mode On (F8)</span>
              </label>
            </div>
            <label className="block space-y-1 w-48">
              <span className="text-[#94a3b8]">Increment Angle (°)</span>
              <select
                value={s.polarAngle}
                onChange={(e) => patchSettings({ polarAngle: Number(e.target.value) || 45 })}
                className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white font-mono-cad"
              >
                {[5, 10, 15, 22.5, 30, 45, 90].map((a) => (
                  <option key={a} value={a}>{a}°</option>
                ))}
              </select>
            </label>
          </div>
        )}

        {tab === 'dyn' && (
          <div className="bg-[#12161c] border border-[#2a3240] rounded p-3 space-y-2">
            <label className="flex items-center gap-2 cursor-pointer text-white">
              <input
                type="checkbox"
                checked={s.dynInput}
                onChange={(e) => patchSettings({ dynInput: e.target.checked })}
              />
              <span>Enable Dynamic Input HUD at cursor (F12)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer text-[#cbd5e1]">
              <input
                type="checkbox"
                checked={s.selectionCycling !== false}
                onChange={(e) => patchSettings({ selectionCycling: e.target.checked })}
              />
              <span>Enable Selection Cycling for overlapping objects</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer text-[#cbd5e1]">
              <input
                type="checkbox"
                checked={Boolean(s.tabletMode)}
                onChange={(e) => patchSettings({ tabletMode: e.target.checked })}
              />
              <span>Tablet / Touch precision crosshair mode</span>
            </label>
          </div>
        )}

        <div className="flex justify-end">
          <button type="button" onClick={onClose} className="px-4 py-1.5 rounded bg-[#38bdf8] text-[#0f172a] font-semibold">
            OK
          </button>
        </div>
      </div>
    </Shell>
  );
};

/* ============================================================================
 * 16. PROGRAM PARAMETERS / ALIAS EDITOR (ALIASEDIT)
 * ========================================================================== */
const AliasEditorModal: React.FC<ToolsModalRouterProps> = ({
  doc,
  onUpdate,
  onNotify,
  onClose,
}) => {
  const [newAlias, setNewAlias] = useState('');
  const [targetCmd, setTargetCmd] = useState<CadCommandId>('LINE');
  const [query, setQuery] = useState('');
  const customAliases = doc.customCommandAliases || {};

  const builtInFiltered = useMemo(() => {
    const q = query.trim().toUpperCase();
    return COMMAND_REGISTRY.filter(
      (c) => !q || c.id.includes(q) || c.label.toUpperCase().includes(q) || c.aliases.some((a) => a.includes(q))
    ).slice(0, 60);
  }, [query]);

  return (
    <Shell
      title="Edit Program Parameters / Command Aliases (PGP)"
      subtitle="Inspect shortcut keys and bind custom command aliases saved in the drawing"
      width="max-w-2xl"
      onClose={onClose}
    >
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr_auto] gap-2 bg-[#12161c] border border-[#2a3240] rounded p-2.5">
          <input
            type="text"
            placeholder="Alias (e.g. LL)"
            value={newAlias}
            onChange={(e) => setNewAlias(e.target.value.toUpperCase())}
            className="bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white font-mono-cad"
          />
          <select
            value={targetCmd}
            onChange={(e) => setTargetCmd(e.target.value as CadCommandId)}
            className="bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
          >
            {COMMAND_REGISTRY.map((c) => (
              <option key={c.id} value={c.id}>{c.id} — {c.label}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              const clean = newAlias.trim().toUpperCase();
              if (!clean) return;
              onUpdate((prev) => ({
                ...prev,
                customCommandAliases: { ...(prev.customCommandAliases || {}), [clean]: targetCmd },
              }), false);
              setNewAlias('');
              onNotify(`Bound custom alias "${clean}" -> ${targetCmd}.`, 'success');
            }}
            className="px-3 py-1 rounded bg-[#38bdf8] text-[#0f172a] font-semibold flex items-center gap-1"
          >
            <Plus size={12} /> Bind
          </button>
        </div>

        {Object.keys(customAliases).length > 0 && (
          <div className="bg-[#12161c] border border-[#2a3240] rounded p-2 space-y-1">
            <div className="text-[11px] font-semibold text-[#7dd3fc]">Custom PGP Aliases</div>
            {Object.entries(customAliases).map(([alias, cmd]) => (
              <div key={alias} className="flex items-center justify-between text-[11px] font-mono-cad">
                <span className="text-white">{alias} -&gt; {cmd}</span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdate((prev) => {
                      const next = { ...(prev.customCommandAliases || {}) };
                      delete next[alias];
                      return { ...prev, customCommandAliases: next };
                    }, false)
                  }
                  className="text-[#fca5a5] hover:underline"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}

        <input
          type="text"
          placeholder="Search built-in command aliases..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2.5 py-1 text-white"
        />

        <div className="max-h-48 overflow-y-auto cad-scroll bg-[#12161c] border border-[#2a3240] rounded divide-y divide-[#1f2531]">
          {builtInFiltered.map((c) => (
            <div key={c.id} className="px-2.5 py-1.5 flex items-center justify-between text-[11px]">
              <span className="text-white">{c.label} <span className="text-[#64748b] font-mono-cad">({c.id})</span></span>
              <span className="font-mono-cad text-[#38bdf8]">{c.aliases.join(', ') || '-'}</span>
            </div>
          ))}
        </div>
      </div>
    </Shell>
  );
};
