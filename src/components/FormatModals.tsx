import React, { useMemo, useState } from 'react';
import {
  Check,
  Palette,
  Plus,
  RotateCcw,
  Sliders,
  Trash2,
} from 'lucide-react';
import { UniversalWindow } from './UniversalWindow';
import type {
  CadEntity,
  DrawingDocument,
  LinetypeName,
  MultilineStyle,
  PlotStyleTableId,
  TableStyle,
  ViewportCamera,
} from '../engine/types';
import {
  ACI_EXTENDED_SWATCHES,
  ACI_PRIMARY_COLORS,
  DEFAULT_MULTILINE_STYLES,
  DEFAULT_TABLE_STYLES,
  PLOT_STYLE_TABLE_CATALOG,
  POINT_STYLE_MODES,
  STANDARD_LIMITS_PRESETS,
  getRenameCategoryItems,
  renameDocumentObject,
  type RenameObjectCategory,
} from '../engine/formatTools';
import { DEFAULT_ANNO_SCALES } from '../engine/templates';
import { createId } from '../engine/math';

export type FormatModalId =
  | 'color'
  | 'transparency'
  | 'scalelist'
  | 'tablestyle'
  | 'plotstyle'
  | 'ddptype'
  | 'mlstyle'
  | 'thickness'
  | 'limits'
  | 'rename';

interface FormatModalProps {
  modal: FormatModalId;
  doc: DrawingDocument;
  selectedIds: Set<string>;
  onUpdate: (updater: (prev: DrawingDocument) => DrawingDocument, recordUndo?: boolean) => void;
  onUpdateSpaceEntities: (updater: (entities: CadEntity[]) => CadEntity[], recordUndo?: boolean) => void;
  onApplyCamera?: (cam: ViewportCamera) => void;
  onOpenPageSetup?: () => void;
  onNotify: (msg: string, kind?: 'success' | 'error') => void;
  onClose: () => void;
}

const Shell: React.FC<{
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

export const FormatModalRouter: React.FC<FormatModalProps> = (props) => {
  switch (props.modal) {
    case 'color':
      return <ColorModal {...props} />;
    case 'transparency':
      return <TransparencyModal {...props} />;
    case 'scalelist':
      return <ScaleListEditModal {...props} />;
    case 'tablestyle':
      return <TableStyleModal {...props} />;
    case 'plotstyle':
      return <PlotStyleModal {...props} />;
    case 'ddptype':
      return <PointStyleModal {...props} />;
    case 'mlstyle':
      return <MultilineStyleModal {...props} />;
    case 'thickness':
      return <ThicknessModal {...props} />;
    case 'limits':
      return <DrawingLimitsModal {...props} />;
    case 'rename':
      return <RenameModal {...props} />;
  }
};

/* ============================================================================
 * 1. SELECT COLOR (COLOR / CECOLOR)
 * ========================================================================== */
const ColorModal: React.FC<FormatModalProps> = ({
  doc,
  selectedIds,
  onUpdate,
  onUpdateSpaceEntities,
  onNotify,
  onClose,
}) => {
  const [color, setColor] = useState<string>(doc.settings.cecolor || 'BYLAYER');
  const [applyToSelection, setApplyToSelection] = useState<boolean>(selectedIds.size > 0);
  const customHex = color.startsWith('#') ? color : '#38bdf8';

  const apply = () => {
    onUpdate(
      (prev) => ({
        ...prev,
        settings: { ...prev.settings, cecolor: color },
      }),
      false
    );
    if (applyToSelection && selectedIds.size > 0) {
      onUpdateSpaceEntities(
        (ents) => ents.map((e) => (selectedIds.has(e.id) ? { ...e, color } : e)),
        true
      );
      onNotify(`Set color to ${color} on ${selectedIds.size} object(s) & CECOLOR.`, 'success');
    } else {
      onNotify(`Active drawing color (CECOLOR) set to ${color}.`, 'success');
    }
    onClose();
  };

  return (
    <Shell
      title="Select Color (COLOR / CECOLOR)"
      subtitle="Set active entity color for new geometry or override selected entities"
      width="max-w-xl"
      onClose={onClose}
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2 bg-[#12161c] border border-[#2a3240] rounded p-2.5">
          {(['BYLAYER', 'BYBLOCK'] as const).map((token) => (
            <button
              key={token}
              type="button"
              onClick={() => setColor(token)}
              className={`px-3 py-1 rounded font-mono-cad text-[11px] border ${
                color === token
                  ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-white font-semibold'
                  : 'bg-[#0e1116] border-[#333c4d] text-[#cbd5e1]'
              }`}
            >
              {token}
            </button>
          ))}
          <div className="ml-auto flex items-center gap-2">
            <span className="text-[11px] text-[#94a3b8]">True Color:</span>
            <input
              type="color"
              value={customHex}
              onChange={(e) => setColor(e.target.value)}
              className="w-8 h-6 bg-transparent border border-[#333c4d] rounded cursor-pointer"
            />
            <span className="font-mono-cad text-[11px] text-[#7dd3fc] w-20 text-right truncate">{color}</span>
          </div>
        </div>

        <div className="bg-[#12161c] border border-[#2a3240] rounded p-2.5 space-y-2">
          <div className="text-[11px] text-[#94a3b8]">Standard AutoCAD Index Colors (ACI 1–9)</div>
          <div className="grid grid-cols-9 gap-1.5">
            {ACI_PRIMARY_COLORS.map((c) => (
              <button
                key={c.index}
                type="button"
                title={`ACI ${c.index} — ${c.name}`}
                onClick={() => setColor(c.hex)}
                className={`h-7 rounded border flex items-center justify-center font-mono-cad text-[10px] ${
                  color.toLowerCase() === c.hex.toLowerCase()
                    ? 'border-white ring-2 ring-[#38bdf8]'
                    : 'border-[#333c4d]'
                }`}
                style={{ backgroundColor: c.hex, color: c.index === 2 || c.index === 7 || c.index === 9 ? '#0f172a' : '#fff' }}
              >
                {c.index}
              </button>
            ))}
          </div>

          <div className="text-[11px] text-[#94a3b8] pt-1">Index Palette</div>
          <div className="grid grid-cols-10 gap-1">
            {ACI_EXTENDED_SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                title={hex}
                onClick={() => setColor(hex)}
                className={`h-5 rounded border ${
                  color.toLowerCase() === hex.toLowerCase()
                    ? 'border-white ring-1 ring-[#38bdf8]'
                    : 'border-[#252d3b]'
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>

        {selectedIds.size > 0 && (
          <label className="flex items-center gap-2 text-[11px] cursor-pointer">
            <input
              type="checkbox"
              checked={applyToSelection}
              onChange={(e) => setApplyToSelection(e.target.checked)}
            />
            <span>Also apply to {selectedIds.size} selected entity/entities</span>
          </label>
        )}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded bg-[#2a313e] text-[#cbd5e1]">
            Cancel
          </button>
          <button
            type="button"
            onClick={apply}
            className="px-4 py-1.5 rounded bg-[#38bdf8] text-[#0b1018] font-semibold flex items-center gap-1.5"
          >
            <Palette size={12} /> OK
          </button>
        </div>
      </div>
    </Shell>
  );
};

/* ============================================================================
 * 2. TRANSPARENCY (CETRANSPARENCY)
 * ========================================================================== */
const TransparencyModal: React.FC<FormatModalProps> = ({
  doc,
  selectedIds,
  onUpdate,
  onUpdateSpaceEntities,
  onNotify,
  onClose,
}) => {
  const [val, setVal] = useState<number>(doc.settings.cetransparency ?? 0);
  const [applyToSelection, setApplyToSelection] = useState<boolean>(selectedIds.size > 0);

  const apply = () => {
    const clamped = Math.max(0, Math.min(90, Math.round(val)));
    onUpdate(
      (prev) => ({
        ...prev,
        settings: { ...prev.settings, cetransparency: clamped },
      }),
      false
    );
    if (applyToSelection && selectedIds.size > 0) {
      onUpdateSpaceEntities(
        (ents) => ents.map((e) => (selectedIds.has(e.id) ? { ...e, transparency: clamped } : e)),
        true
      );
      onNotify(`Set transparency to ${clamped}% on ${selectedIds.size} object(s).`, 'success');
    } else {
      onNotify(`Default entity transparency (CETRANSPARENCY) set to ${clamped}%.`, 'success');
    }
    onClose();
  };

  return (
    <Shell
      title="Transparency (CETRANSPARENCY)"
      subtitle="Control default opacity (0% opaque – 90% translucent) for new and selected objects"
      width="max-w-md"
      onClose={onClose}
    >
      <div className="space-y-3">
        <div className="bg-[#12161c] border border-[#2a3240] rounded p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[#94a3b8]">Transparency Level</span>
            <span className="font-mono-cad tabular-nums text-[#7dd3fc] font-semibold">{val}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="90"
            step="5"
            value={val}
            onChange={(e) => setVal(Number(e.target.value))}
            className="w-full"
          />
          <div className="flex flex-wrap gap-1.5">
            {[0, 15, 30, 50, 70, 90].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setVal(preset)}
                className={`px-2.5 py-1 rounded font-mono-cad tabular-nums text-[11px] border ${
                  val === preset
                    ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-white'
                    : 'bg-[#0e1116] border-[#333c4d] text-[#cbd5e1]'
                }`}
              >
                {preset === 0 ? '0% (ByLayer)' : `${preset}%`}
              </button>
            ))}
          </div>
        </div>

        {selectedIds.size > 0 && (
          <label className="flex items-center gap-2 text-[11px] cursor-pointer">
            <input
              type="checkbox"
              checked={applyToSelection}
              onChange={(e) => setApplyToSelection(e.target.checked)}
            />
            <span>Apply {val}% transparency to {selectedIds.size} selected object(s)</span>
          </label>
        )}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded bg-[#2a313e] text-[#cbd5e1]">
            Cancel
          </button>
          <button type="button" onClick={apply} className="px-4 py-1.5 rounded bg-[#38bdf8] text-[#0b1018] font-semibold">
            OK
          </button>
        </div>
      </div>
    </Shell>
  );
};

/* ============================================================================
 * 3. EDIT DRAWING SCALES (SCALELISTEDIT)
 * ========================================================================== */
const ScaleListEditModal: React.FC<FormatModalProps> = ({ doc, onUpdate, onNotify, onClose }) => {
  const scaleList = doc.annoScaleList && doc.annoScaleList.length > 0 ? doc.annoScaleList : DEFAULT_ANNO_SCALES;
  const [selectedName, setSelectedName] = useState<string>(doc.settings.annoScale || scaleList[0]?.name || '1:1');
  const [newLabel, setNewLabel] = useState('');
  const [paperUnits, setPaperUnits] = useState(1);
  const [drawingUnits, setDrawingUnits] = useState(25);

  const addScale = () => {
    const p = Math.max(0.01, paperUnits || 1);
    const d = Math.max(0.01, drawingUnits || 1);
    const name = newLabel.trim() || `${p}:${d}`;
    const ratio = d / p;
    onUpdate(
      (prev) => ({
        ...prev,
        annoScaleList: [...(prev.annoScaleList || DEFAULT_ANNO_SCALES).filter((s) => s.name !== name), { name, ratio }],
      }),
      true
    );
    setSelectedName(name);
    setNewLabel('');
    onNotify(`Added drawing scale "${name}".`, 'success');
  };

  const deleteScale = (name: string) => {
    if (name === '1:1' || scaleList.length <= 1) return;
    onUpdate(
      (prev) => ({
        ...prev,
        annoScaleList: (prev.annoScaleList || DEFAULT_ANNO_SCALES).filter((s) => s.name !== name),
        settings:
          prev.settings.annoScale === name
            ? { ...prev.settings, annoScale: '1:1', annoScaleRatio: 1 }
            : prev.settings,
      }),
      true
    );
    onNotify(`Removed scale "${name}".`, 'success');
  };

  const resetDefaults = () => {
    onUpdate(
      (prev) => ({
        ...prev,
        annoScaleList: [...DEFAULT_ANNO_SCALES],
      }),
      true
    );
    onNotify('Reset Scale List to standard AutoCAD metric/architectural presets.', 'success');
  };

  const setCurrent = (sc: { name: string; ratio: number }) => {
    onUpdate(
      (prev) => ({
        ...prev,
        settings: { ...prev.settings, annoScale: sc.name, annoScaleRatio: sc.ratio },
      }),
      false
    );
    setSelectedName(sc.name);
    onNotify(`Current annotation scale set to ${sc.name}.`, 'success');
  };

  return (
    <Shell
      title="Edit Drawing Scales (SCALELISTEDIT)"
      subtitle="Add, remove, reset, and set current paper-to-drawing scale presets"
      width="max-w-xl"
      onClose={onClose}
    >
      <div className="space-y-3">
        <div className="grid grid-cols-[1fr_140px] gap-3">
          <div className="bg-[#12161c] border border-[#2a3240] rounded max-h-60 overflow-y-auto cad-scroll divide-y divide-[#1f2531]">
            {scaleList.map((sc) => {
              const isSelected = sc.name === selectedName;
              const isCurrent = doc.settings.annoScale === sc.name;
              return (
                <button
                  key={sc.name}
                  type="button"
                  onClick={() => setSelectedName(sc.name)}
                  onDoubleClick={() => setCurrent(sc)}
                  className={`w-full px-3 py-1.5 text-left flex items-center justify-between text-[11px] ${
                    isSelected ? 'bg-[#38bdf8]/20 text-white' : 'text-[#cbd5e1] hover:bg-[#1a2230]'
                  }`}
                >
                  <span className="font-mono-cad tabular-nums">
                    {sc.name} {isCurrent ? ' (Current)' : ''}
                  </span>
                  <span className="text-[10px] font-mono-cad tabular-nums text-[#94a3b8]">
                    1 : {Number(sc.ratio.toFixed(4))}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => {
                const target = scaleList.find((s) => s.name === selectedName);
                if (target) setCurrent(target);
              }}
              className="w-full py-1.5 rounded bg-[#38bdf8] text-[#0b1018] font-semibold text-[11px]"
            >
              Set Current
            </button>
            <button
              type="button"
              disabled={selectedName === '1:1' || scaleList.length <= 1}
              onClick={() => deleteScale(selectedName)}
              className="w-full py-1.5 rounded bg-[#2a1c22] hover:bg-[#3f222b] disabled:opacity-40 text-[#fca5a5] text-[11px]"
            >
              Delete
            </button>
            <button
              type="button"
              onClick={resetDefaults}
              className="w-full py-1.5 rounded bg-[#1d2533] hover:bg-[#283346] text-[#cbd5e1] text-[11px] flex items-center justify-center gap-1"
            >
              <RotateCcw size={11} /> Reset
            </button>
          </div>
        </div>

        <div className="bg-[#12161c] border border-[#2a3240] rounded p-2.5 grid grid-cols-[1fr_76px_76px_auto] gap-2 items-end">
          <label className="space-y-1">
            <span className="text-[10px] text-[#94a3b8]">Name in Scale List</span>
            <input
              type="text"
              placeholder="e.g. 1:25"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] text-[#94a3b8]">Paper</span>
            <input
              type="number"
              min="0.01"
              step="1"
              value={paperUnits}
              onChange={(e) => setPaperUnits(Number(e.target.value) || 1)}
              className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad tabular-nums"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] text-[#94a3b8]">Drawing</span>
            <input
              type="number"
              min="0.01"
              step="1"
              value={drawingUnits}
              onChange={(e) => setDrawingUnits(Number(e.target.value) || 25)}
              className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad tabular-nums"
            />
          </label>
          <button
            type="button"
            onClick={addScale}
            className="px-3 py-1 rounded bg-[#1d283a] hover:bg-[#293952] text-[#7dd3fc] font-semibold flex items-center gap-1"
          >
            <Plus size={12} /> Add
          </button>
        </div>

        <div className="flex justify-end">
          <button type="button" onClick={onClose} className="px-4 py-1.5 rounded bg-[#2a313e] text-white">
            OK
          </button>
        </div>
      </div>
    </Shell>
  );
};

/* ============================================================================
 * 4. TABLE STYLE MANAGER (TABLESTYLE)
 * ========================================================================== */
const TableStyleModal: React.FC<FormatModalProps> = ({ doc, onUpdate, onNotify, onClose }) => {
  const styles: TableStyle[] =
    doc.tableStyles && doc.tableStyles.length > 0 ? doc.tableStyles : DEFAULT_TABLE_STYLES;
  const activeId = doc.activeTableStyleId || styles[0].id;
  const [selectedId, setSelectedId] = useState<string>(activeId);
  const [newName, setNewName] = useState('');
  const cur = styles.find((s) => s.id === selectedId) || styles[0];

  const patchStyle = (p: Partial<TableStyle>) => {
    onUpdate(
      (prev) => {
        const list = prev.tableStyles && prev.tableStyles.length > 0 ? prev.tableStyles : DEFAULT_TABLE_STYLES;
        return {
          ...prev,
          tableStyles: list.map((s) => (s.id === cur.id ? { ...s, ...p } : s)),
        };
      },
      true
    );
  };

  const addStyle = () => {
    const clean = newName.trim();
    if (!clean) return;
    const created: TableStyle = { ...cur, id: createId('tbls'), name: clean };
    onUpdate(
      (prev) => {
        const list = prev.tableStyles && prev.tableStyles.length > 0 ? prev.tableStyles : DEFAULT_TABLE_STYLES;
        return {
          ...prev,
          tableStyles: [...list, created],
          activeTableStyleId: created.id,
        };
      },
      true
    );
    setSelectedId(created.id);
    setNewName('');
    onNotify(`Created Table Style "${clean}".`, 'success');
  };

  return (
    <Shell
      title="Table Style Manager (TABLESTYLE)"
      subtitle="Configure title/header rows, fills, borders, text height & default cell dimensions"
      width="max-w-3xl"
      onClose={onClose}
    >
      <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-3">
        <div className="bg-[#12161c] border border-[#2a3240] rounded p-2 space-y-2">
          <div className="space-y-1 max-h-52 overflow-y-auto cad-scroll">
            {styles.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedId(s.id)}
                className={`w-full text-left px-2 py-1.5 rounded flex items-center justify-between text-[11px] ${
                  s.id === cur.id ? 'bg-[#38bdf8]/20 text-white border border-[#38bdf8]/60' : 'text-[#cbd5e1] hover:bg-[#1d2430]'
                }`}
              >
                <span className="truncate">{s.name}</span>
                {s.id === activeId && <Check size={11} className="text-[#4ade80] shrink-0" />}
              </button>
            ))}
          </div>
          <div className="flex gap-1 pt-2 border-t border-[#262d3b]">
            <input
              type="text"
              placeholder="New style..."
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-[11px]"
            />
            <button type="button" onClick={addStyle} className="px-2 py-1 rounded bg-[#38bdf8] text-[#0b1018]">
              <Plus size={12} />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              onUpdate(
                (prev) => ({
                  ...prev,
                  tableStyles: prev.tableStyles && prev.tableStyles.length > 0 ? prev.tableStyles : DEFAULT_TABLE_STYLES,
                  activeTableStyleId: cur.id,
                }),
                false
              );
              onNotify(`Active Table Style: "${cur.name}".`, 'success');
            }}
            className="w-full py-1.5 rounded bg-[#1d283a] hover:bg-[#293952] text-[#7dd3fc] text-[11px] font-medium"
          >
            Set Current
          </button>
        </div>

        <div className="bg-[#12161c] border border-[#2a3240] rounded p-3 space-y-2.5">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <label className="space-y-1">
              <span className="text-[#94a3b8]">Table Direction</span>
              <select
                value={cur.flowDirection}
                onChange={(e) => patchStyle({ flowDirection: e.target.value as 'down' | 'up' })}
                className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white"
              >
                <option value="down">Down (Top to Bottom)</option>
                <option value="up">Up (Bottom to Top)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[#94a3b8]">Text Height</span>
              <input
                type="number"
                min="10"
                step="10"
                value={cur.textHeight}
                onChange={(e) => patchStyle({ textHeight: Math.max(10, Number(e.target.value) || 160) })}
                className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#94a3b8]">Row Height</span>
              <input
                type="number"
                min="50"
                step="20"
                value={cur.rowHeight}
                onChange={(e) => patchStyle({ rowHeight: Math.max(50, Number(e.target.value) || 460) })}
                className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#94a3b8]">Column Width</span>
              <input
                type="number"
                min="200"
                step="100"
                value={cur.colWidth}
                onChange={(e) => patchStyle({ colWidth: Math.max(200, Number(e.target.value) || 1800) })}
                className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#94a3b8]">Title Fill</span>
              <input
                type="color"
                value={cur.titleFill}
                onChange={(e) => patchStyle({ titleFill: e.target.value })}
                className="w-full h-7 bg-[#0e1116] border border-[#333c4d] rounded px-1"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#94a3b8]">Header Fill</span>
              <input
                type="color"
                value={cur.headerFill}
                onChange={(e) => patchStyle({ headerFill: e.target.value })}
                className="w-full h-7 bg-[#0e1116] border border-[#333c4d] rounded px-1"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={cur.titleRow} onChange={(e) => patchStyle({ titleRow: e.target.checked })} />
              <span>Include Title Row</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={cur.headerRow} onChange={(e) => patchStyle({ headerRow: e.target.checked })} />
              <span>Include Column Header</span>
            </label>
          </div>

          {/* Live Table Style Preview */}
          <div className="bg-[#0b0e14] border border-[#252d3a] rounded p-2">
            <table className="w-full border-collapse text-[10.5px]" style={{ borderColor: cur.borderColor, color: cur.textColor }}>
              {cur.titleRow && (
                <thead>
                  <tr>
                    <th colSpan={3} className="border px-2 py-1 text-center font-semibold" style={{ backgroundColor: cur.titleFill, borderColor: cur.borderColor }}>
                      {cur.name.toUpperCase()} SCHEDULE
                    </th>
                  </tr>
                </thead>
              )}
              <tbody>
                {cur.headerRow && (
                  <tr style={{ backgroundColor: cur.headerFill }}>
                    <td className="border px-2 py-1 font-medium" style={{ borderColor: cur.borderColor }}>MARK</td>
                    <td className="border px-2 py-1 font-medium" style={{ borderColor: cur.borderColor }}>DESCRIPTION</td>
                    <td className="border px-2 py-1 font-medium text-right" style={{ borderColor: cur.borderColor }}>QTY</td>
                  </tr>
                )}
                <tr style={{ backgroundColor: cur.dataFill || 'transparent' }}>
                  <td className="border px-2 py-1 font-mono-cad" style={{ borderColor: cur.borderColor }}>D-01</td>
                  <td className="border px-2 py-1" style={{ borderColor: cur.borderColor }}>Timber Flush Door</td>
                  <td className="border px-2 py-1 font-mono-cad text-right" style={{ borderColor: cur.borderColor }}>04</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <div className="mt-3 flex justify-end">
        <button type="button" onClick={onClose} className="px-4 py-1.5 rounded bg-[#2a313e] text-white">
          Close
        </button>
      </div>
    </Shell>
  );
};

/* ============================================================================
 * 5. PLOT STYLE MANAGER (PLOTSTYLE / CTB / STB)
 * ========================================================================== */
const PlotStyleModal: React.FC<FormatModalProps> = ({ doc, onUpdate, onOpenPageSetup, onNotify, onClose }) => {
  const mode = doc.settings.plotStyleMode || 'CTB';
  const activeTable = doc.settings.activePlotStyle || 'acad';

  return (
    <Shell
      title="Plot Style Manager (PLOTSTYLE)"
      subtitle="Choose Color-Dependent (CTB) or Named (STB) plot style tables and output pen mapping"
      width="max-w-xl"
      onClose={onClose}
    >
      <div className="space-y-3">
        <div className="bg-[#12161c] border border-[#2a3240] rounded p-2.5 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-[#94a3b8]">Drawing Plot Style Mode:</span>
          <div className="flex gap-1.5">
            {(['CTB', 'STB'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  onUpdate(
                    (prev) => ({
                      ...prev,
                      settings: { ...prev.settings, plotStyleMode: m },
                    }),
                    false
                  );
                  onNotify(`Plot style mode switched to ${m === 'CTB' ? 'Color-Dependent (CTB)' : 'Named (STB)'}.`, 'success');
                }}
                className={`px-3 py-1 rounded text-[11px] font-medium border ${
                  mode === m
                    ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-white'
                    : 'bg-[#0e1116] border-[#333c4d] text-[#cbd5e1]'
                }`}
              >
                {m === 'CTB' ? 'Color-Dependent (CTB)' : 'Named (STB)'}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-[#12161c] border border-[#2a3240] rounded divide-y divide-[#1f2531] max-h-60 overflow-y-auto cad-scroll">
          {PLOT_STYLE_TABLE_CATALOG.map((tbl) => {
            const selected = activeTable === tbl.id || activeTable === tbl.label;
            return (
              <button
                key={tbl.id}
                type="button"
                onClick={() => {
                  onUpdate(
                    (prev) => {
                      const activeLayId = prev.activeLayoutId;
                      return {
                        ...prev,
                        settings: { ...prev.settings, activePlotStyle: tbl.id },
                        layouts: prev.layouts.map((l) =>
                          l.id === activeLayId && l.pageSetup
                            ? { ...l, pageSetup: { ...l.pageSetup, plotStyleTable: tbl.id as PlotStyleTableId } }
                            : l
                        ),
                      };
                    },
                    false
                  );
                  onNotify(`Active Plot Style Table set to ${tbl.label}.`, 'success');
                }}
                className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 ${
                  selected ? 'bg-[#38bdf8]/15 text-white' : 'hover:bg-[#1a2230] text-[#cbd5e1]'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-mono-cad font-semibold text-[11.5px]">{tbl.label}</div>
                  <div className="text-[10.5px] text-[#94a3b8] truncate">{tbl.description}</div>
                </div>
                {selected && <Check size={14} className="text-[#38bdf8] shrink-0" />}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between">
          {onOpenPageSetup ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenPageSetup();
              }}
              className="px-3 py-1.5 rounded bg-[#1d283a] hover:bg-[#293952] text-[#7dd3fc] text-[11px] flex items-center gap-1.5"
            >
              <Sliders size={12} /> Open Page Setup Manager...
            </button>
          ) : (
            <span />
          )}
          <button type="button" onClick={onClose} className="px-4 py-1.5 rounded bg-[#2a313e] text-white">
            Close
          </button>
        </div>
      </div>
    </Shell>
  );
};

/* ============================================================================
 * 6. POINT STYLE (DDPTYPE / PDMODE + PDSIZE)
 * ========================================================================== */
const PointGlyphSvg: React.FC<{ pdmode: number }> = ({ pdmode }) => {
  const base = pdmode & 7;
  const circle = (pdmode & 32) !== 0;
  const square = (pdmode & 64) !== 0;
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
      {base === 0 && <rect x="13" y="13" width="2" height="2" fill="#e2e8f0" />}
      {base === 2 && (
        <>
          <line x1="6" y1="14" x2="22" y2="14" stroke="#e2e8f0" strokeWidth="1.4" />
          <line x1="14" y1="6" x2="14" y2="22" stroke="#e2e8f0" strokeWidth="1.4" />
        </>
      )}
      {base === 3 && (
        <>
          <line x1="8" y1="8" x2="20" y2="20" stroke="#e2e8f0" strokeWidth="1.4" />
          <line x1="8" y1="20" x2="20" y2="8" stroke="#e2e8f0" strokeWidth="1.4" />
        </>
      )}
      {base === 4 && <line x1="14" y1="14" x2="14" y2="5" stroke="#e2e8f0" strokeWidth="1.4" />}
      {circle && <circle cx="14" cy="14" r="5.5" stroke="#38bdf8" strokeWidth="1.3" />}
      {square && <rect x="7" y="7" width="14" height="14" stroke="#f59e0b" strokeWidth="1.2" />}
    </svg>
  );
};

const PointStyleModal: React.FC<FormatModalProps> = ({ doc, onUpdate, onNotify, onClose }) => {
  const [pdmode, setPdmode] = useState<number>(doc.settings.pdmode ?? 34);
  const [pdsize, setPdsize] = useState<number>(doc.settings.pdsize ?? 6);

  const apply = () => {
    onUpdate(
      (prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          pdmode,
          pdsize: Math.max(1, Math.min(32, pdsize || 6)),
        },
      }),
      true
    );
    onNotify(`Point Style set (PDMODE=${pdmode}, PDSIZE=${pdsize}).`, 'success');
    onClose();
  };

  return (
    <Shell
      title="Point Style (DDPTYPE)"
      subtitle="Select AutoCAD PDMODE marker glyph and PDSIZE pixel scale for Point entities"
      width="max-w-lg"
      onClose={onClose}
    >
      <div className="space-y-3">
        <div className="grid grid-cols-5 gap-1.5 bg-[#12161c] border border-[#2a3240] rounded p-2.5">
          {POINT_STYLE_MODES.map((m) => (
            <button
              key={m.pdmode}
              type="button"
              title={`${m.label} (PDMODE ${m.pdmode})`}
              onClick={() => setPdmode(m.pdmode)}
              className={`flex flex-col items-center justify-center py-1.5 rounded border ${
                pdmode === m.pdmode
                  ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-white'
                  : 'bg-[#0e1116] border-[#262e3d] text-[#94a3b8] hover:border-[#475569]'
              }`}
            >
              <PointGlyphSvg pdmode={m.pdmode} />
              <span className="font-mono-cad tabular-nums text-[9.5px] mt-0.5">{m.pdmode}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between gap-3 bg-[#12161c] border border-[#2a3240] rounded p-2.5">
          <label className="flex items-center gap-2">
            <span className="text-[#94a3b8]">Point Size (PDSIZE):</span>
            <input
              type="number"
              min="2"
              max="28"
              step="1"
              value={pdsize}
              onChange={(e) => setPdsize(Number(e.target.value) || 6)}
              className="w-20 bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad tabular-nums"
            />
          </label>
          <span className="text-[11px] font-mono-cad tabular-nums text-[#7dd3fc]">PDMODE: {pdmode}</span>
        </div>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded bg-[#2a313e] text-[#cbd5e1]">
            Cancel
          </button>
          <button type="button" onClick={apply} className="px-4 py-1.5 rounded bg-[#38bdf8] text-[#0b1018] font-semibold">
            OK
          </button>
        </div>
      </div>
    </Shell>
  );
};

/* ============================================================================
 * 7. MULTILINE STYLE MANAGER (MLSTYLE)
 * ========================================================================== */
const MultilineStyleModal: React.FC<FormatModalProps> = ({ doc, onUpdate, onNotify, onClose }) => {
  const styles: MultilineStyle[] =
    doc.mlineStyles && doc.mlineStyles.length > 0 ? doc.mlineStyles : DEFAULT_MULTILINE_STYLES;
  const activeId = doc.activeMlineStyleId || styles[0].id;
  const [selectedId, setSelectedId] = useState<string>(activeId);
  const [newName, setNewName] = useState('');
  const cur = styles.find((s) => s.id === selectedId) || styles[0];

  const patchCur = (p: Partial<MultilineStyle>) => {
    onUpdate(
      (prev) => {
        const list = prev.mlineStyles && prev.mlineStyles.length > 0 ? prev.mlineStyles : DEFAULT_MULTILINE_STYLES;
        return {
          ...prev,
          mlineStyles: list.map((m) => (m.id === cur.id ? { ...m, ...p } : m)),
        };
      },
      true
    );
  };

  const addStyle = () => {
    const clean = newName.trim().toUpperCase();
    if (!clean) return;
    const created: MultilineStyle = { ...cur, id: createId('mls'), name: clean, elements: cur.elements.map((e) => ({ ...e })) };
    onUpdate(
      (prev) => {
        const list = prev.mlineStyles && prev.mlineStyles.length > 0 ? prev.mlineStyles : DEFAULT_MULTILINE_STYLES;
        return {
          ...prev,
          mlineStyles: [...list, created],
          activeMlineStyleId: created.id,
        };
      },
      true
    );
    setSelectedId(created.id);
    setNewName('');
    onNotify(`Created Multiline Style "${clean}".`, 'success');
  };

  const maxOff = Math.max(100, ...cur.elements.map((e) => Math.abs(e.offset)));

  return (
    <Shell
      title="Multiline Style (MLSTYLE)"
      subtitle="Define parallel line offsets, linetypes, colors & end caps for MLINE drafting"
      width="max-w-3xl"
      onClose={onClose}
    >
      <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-3">
        <div className="bg-[#12161c] border border-[#2a3240] rounded p-2 space-y-2">
          <div className="space-y-1 max-h-52 overflow-y-auto cad-scroll">
            {styles.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedId(s.id)}
                className={`w-full text-left px-2 py-1.5 rounded flex items-center justify-between text-[11px] ${
                  s.id === cur.id ? 'bg-[#38bdf8]/20 text-white border border-[#38bdf8]/60' : 'text-[#cbd5e1] hover:bg-[#1d2430]'
                }`}
              >
                <span className="truncate">{s.name}</span>
                {s.id === activeId && <Check size={11} className="text-[#4ade80] shrink-0" />}
              </button>
            ))}
          </div>
          <div className="flex gap-1 pt-2 border-t border-[#262d3b]">
            <input
              type="text"
              placeholder="New ML style..."
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-[11px]"
            />
            <button type="button" onClick={addStyle} className="px-2 py-1 rounded bg-[#38bdf8] text-[#0b1018]">
              <Plus size={12} />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              onUpdate(
                (prev) => ({
                  ...prev,
                  mlineStyles: prev.mlineStyles && prev.mlineStyles.length > 0 ? prev.mlineStyles : DEFAULT_MULTILINE_STYLES,
                  activeMlineStyleId: cur.id,
                }),
                false
              );
              onNotify(`Active Multiline Style: "${cur.name}".`, 'success');
            }}
            className="w-full py-1.5 rounded bg-[#1d283a] hover:bg-[#293952] text-[#7dd3fc] text-[11px] font-medium"
          >
            Set Current
          </button>
        </div>

        <div className="bg-[#12161c] border border-[#2a3240] rounded p-3 space-y-2.5">
          {/* SVG Preview */}
          <div className="bg-[#0b0e14] border border-[#252d3a] rounded p-2">
            <svg width="100%" height="74" viewBox="0 0 360 74">
              {cur.elements.map((el, idx) => {
                const y = 37 - (el.offset / maxOff) * 24;
                const stroke = el.color === 'BYLAYER' ? '#e2e8f0' : el.color;
                return (
                  <line
                    key={idx}
                    x1="28"
                    y1={y}
                    x2="332"
                    y2={y}
                    stroke={stroke}
                    strokeWidth="1.8"
                    strokeDasharray={el.linetype === 'Continuous' ? undefined : '7 4'}
                  />
                );
              })}
              {cur.startCapLine && cur.elements.length >= 2 && (
                <line
                  x1="28"
                  y1={37 - (Math.max(...cur.elements.map((e) => e.offset)) / maxOff) * 24}
                  x2="28"
                  y2={37 - (Math.min(...cur.elements.map((e) => e.offset)) / maxOff) * 24}
                  stroke="#38bdf8"
                  strokeWidth="1.6"
                />
              )}
              {cur.endCapLine && cur.elements.length >= 2 && (
                <line
                  x1="332"
                  y1={37 - (Math.max(...cur.elements.map((e) => e.offset)) / maxOff) * 24}
                  x2="332"
                  y2={37 - (Math.min(...cur.elements.map((e) => e.offset)) / maxOff) * 24}
                  stroke="#38bdf8"
                  strokeWidth="1.6"
                />
              )}
            </svg>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[11px]">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={cur.startCapLine} onChange={(e) => patchCur({ startCapLine: e.target.checked })} />
              <span>Start Cap Line</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={cur.endCapLine} onChange={(e) => patchCur({ endCapLine: e.target.checked })} />
              <span>End Cap Line</span>
            </label>
            <button
              type="button"
              onClick={() =>
                patchCur({
                  elements: [...cur.elements, { offset: 0, color: '#38bdf8', linetype: 'Continuous' }],
                })
              }
              className="ml-auto px-2.5 py-1 rounded bg-[#1d283a] text-[#7dd3fc] flex items-center gap-1"
            >
              <Plus size={11} /> Add Element
            </button>
          </div>

          <div className="space-y-1.5 max-h-36 overflow-y-auto cad-scroll">
            {cur.elements.map((el, i) => (
              <div key={i} className="grid grid-cols-[90px_1fr_110px_auto] gap-2 items-center bg-[#0e1116] border border-[#252d3a] rounded p-1.5">
                <input
                  type="number"
                  step="10"
                  value={el.offset}
                  onChange={(e) => {
                    const next = cur.elements.map((x, idx) =>
                      idx === i ? { ...x, offset: Number(e.target.value) || 0 } : x
                    );
                    patchCur({ elements: next });
                  }}
                  className="bg-[#141922] border border-[#333c4d] rounded px-1.5 py-0.5 font-mono-cad tabular-nums"
                />
                <input
                  type="text"
                  value={el.color}
                  onChange={(e) => {
                    const next = cur.elements.map((x, idx) =>
                      idx === i ? { ...x, color: e.target.value } : x
                    );
                    patchCur({ elements: next });
                  }}
                  className="bg-[#141922] border border-[#333c4d] rounded px-1.5 py-0.5 font-mono-cad"
                />
                <select
                  value={el.linetype}
                  onChange={(e) => {
                    const next = cur.elements.map((x, idx) =>
                      idx === i ? { ...x, linetype: e.target.value as LinetypeName } : x
                    );
                    patchCur({ elements: next });
                  }}
                  className="bg-[#141922] border border-[#333c4d] rounded px-1.5 py-0.5 text-white"
                >
                  <option value="Continuous">Continuous</option>
                  <option value="Dashed">Dashed</option>
                  <option value="Center">Center</option>
                  <option value="Hidden">Hidden</option>
                  <option value="Phantom">Phantom</option>
                </select>
                <button
                  type="button"
                  disabled={cur.elements.length <= 2}
                  onClick={() => patchCur({ elements: cur.elements.filter((_, idx) => idx !== i) })}
                  className="p-1 rounded bg-[#2a1c22] text-[#fca5a5] disabled:opacity-40"
                >
                  <Trash2 size={11} />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-3 flex justify-end">
        <button type="button" onClick={onClose} className="px-4 py-1.5 rounded bg-[#2a313e] text-white">
          Close
        </button>
      </div>
    </Shell>
  );
};

/* ============================================================================
 * 8. 3D THICKNESS (THICKNESS)
 * ========================================================================== */
const ThicknessModal: React.FC<FormatModalProps> = ({ doc, onUpdate, onNotify, onClose }) => {
  const [thickness, setThickness] = useState<number>(doc.settings.thickness ?? 0);

  const apply = () => {
    const val = Number.isFinite(thickness) ? thickness : 0;
    onUpdate(
      (prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          thickness: val,
          extrudeDefaultHeight: val > 0 ? val : prev.settings.extrudeDefaultHeight,
        },
      }),
      true
    );
    onNotify(`Default 3D thickness set to ${val} ${doc.settings.units}.`, 'success');
    onClose();
  };

  return (
    <Shell
      title="Thickness (THICKNESS)"
      subtitle="Set default Z-extrusion thickness applied when creating or extruding 2D/3D profiles"
      width="max-w-sm"
      onClose={onClose}
    >
      <div className="space-y-3">
        <label className="block space-y-1">
          <span className="text-[11px] text-[#94a3b8]">Thickness ({doc.settings.units})</span>
          <input
            type="number"
            step="50"
            value={thickness}
            onChange={(e) => setThickness(Number(e.target.value) || 0)}
            className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2.5 py-1.5 font-mono-cad tabular-nums text-white"
          />
        </label>
        <div className="flex flex-wrap gap-1.5">
          {[0, 100, 250, 500, 1000, 3000].map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setThickness(v)}
              className="px-2 py-1 rounded bg-[#141922] border border-[#2d3646] hover:border-[#38bdf8] font-mono-cad tabular-nums text-[11px]"
            >
              {v}
            </button>
          ))}
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded bg-[#2a313e] text-[#cbd5e1]">
            Cancel
          </button>
          <button type="button" onClick={apply} className="px-4 py-1.5 rounded bg-[#38bdf8] text-[#0b1018] font-semibold">
            OK
          </button>
        </div>
      </div>
    </Shell>
  );
};

/* ============================================================================
 * 9. DRAWING LIMITS (LIMITS)
 * ========================================================================== */
const DrawingLimitsModal: React.FC<FormatModalProps> = ({
  doc,
  onUpdate,
  onApplyCamera,
  onNotify,
  onClose,
}) => {
  const [minX, setMinX] = useState<number>(doc.settings.limitsMin?.x ?? 0);
  const [minY, setMinY] = useState<number>(doc.settings.limitsMin?.y ?? 0);
  const [maxX, setMaxX] = useState<number>(doc.settings.limitsMax?.x ?? 42000);
  const [maxY, setMaxY] = useState<number>(doc.settings.limitsMax?.y ?? 29700);
  const [limitsVisible, setLimitsVisible] = useState<boolean>(doc.settings.limitsVisible ?? true);
  const [limitsCheck, setLimitsCheck] = useState<boolean>(Boolean(doc.settings.limitsCheck));

  const apply = (zoomAfter = false) => {
    const loX = Math.min(minX, maxX);
    const loY = Math.min(minY, maxY);
    const hiX = Math.max(loX + 10, maxX);
    const hiY = Math.max(loY + 10, maxY);
    onUpdate(
      (prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          limitsMin: { x: loX, y: loY },
          limitsMax: { x: hiX, y: hiY },
          limitsVisible,
          limitsCheck,
        },
      }),
      true
    );
    if (zoomAfter && onApplyCamera) {
      const w = typeof window !== 'undefined' ? window.innerWidth * 0.65 : 900;
      const h = typeof window !== 'undefined' ? window.innerHeight * 0.62 : 600;
      const zoom = Math.min(w / Math.max(10, hiX - loX), h / Math.max(10, hiY - loY)) * 0.86;
      const cx = (loX + hiX) / 2;
      const cy = (loY + hiY) / 2;
      onApplyCamera({
        zoom,
        panX: w / 2 - cx * zoom,
        panY: h / 2 + cy * zoom,
      });
    }
    onNotify(`Drawing limits set to (${loX}, ${loY}) → (${hiX}, ${hiY}).`, 'success');
    onClose();
  };

  return (
    <Shell
      title="Drawing Limits (LIMITS)"
      subtitle="Define rectangular Model Space working boundary & optional visual frame"
      width="max-w-lg"
      onClose={onClose}
    >
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2.5 bg-[#12161c] border border-[#2a3240] rounded p-2.5">
          <label className="space-y-1">
            <span className="text-[11px] text-[#94a3b8]">Lower-Left X</span>
            <input type="number" value={minX} onChange={(e) => setMinX(Number(e.target.value) || 0)} className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad tabular-nums" />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-[#94a3b8]">Lower-Left Y</span>
            <input type="number" value={minY} onChange={(e) => setMinY(Number(e.target.value) || 0)} className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad tabular-nums" />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-[#94a3b8]">Upper-Right X</span>
            <input type="number" value={maxX} onChange={(e) => setMaxX(Number(e.target.value) || 42000)} className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad tabular-nums" />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-[#94a3b8]">Upper-Right Y</span>
            <input type="number" value={maxY} onChange={(e) => setMaxY(Number(e.target.value) || 29700)} className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 font-mono-cad tabular-nums" />
          </label>
        </div>

        <div className="bg-[#12161c] border border-[#2a3240] rounded p-2.5 space-y-1.5">
          <div className="text-[11px] text-[#94a3b8]">Quick Sheet / Site Presets</div>
          <div className="flex flex-wrap gap-1.5">
            {STANDARD_LIMITS_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setMinX(0);
                  setMinY(0);
                  setMaxX(p.width);
                  setMaxY(p.height);
                }}
                className="px-2 py-1 rounded bg-[#0e1116] border border-[#2e3848] hover:border-[#38bdf8] text-[10.5px] text-[#cbd5e1]"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-[11px]">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={limitsVisible} onChange={(e) => setLimitsVisible(e.target.checked)} />
            <span>Display Drawing Limits boundary on canvas</span>
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={limitsCheck} onChange={(e) => setLimitsCheck(e.target.checked)} />
            <span>Enable Limits Checking (LIMCHECK)</span>
          </label>
        </div>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded bg-[#2a313e] text-[#cbd5e1]">
            Cancel
          </button>
          <button type="button" onClick={() => apply(true)} className="px-3 py-1.5 rounded bg-[#1d283a] hover:bg-[#293952] text-[#7dd3fc] font-medium">
            Apply &amp; Zoom Limits
          </button>
          <button type="button" onClick={() => apply(false)} className="px-4 py-1.5 rounded bg-[#38bdf8] text-[#0b1018] font-semibold">
            OK
          </button>
        </div>
      </div>
    </Shell>
  );
};

/* ============================================================================
 * 10. RENAME NAMED OBJECTS (RENAME)
 * ========================================================================== */
const RENAME_CATEGORIES: RenameObjectCategory[] = [
  'Blocks',
  'Dimension Styles',
  'Layers',
  'Linetypes',
  'Multileader Styles',
  'Table Styles',
  'Multiline Styles',
  'Text Styles',
  'Views',
  'Layouts',
  'Groups',
];

const RenameModal: React.FC<FormatModalProps> = ({ doc, onUpdate, onNotify, onClose }) => {
  const [category, setCategory] = useState<RenameObjectCategory>('Layers');
  const items = useMemo(() => getRenameCategoryItems(doc, category), [doc, category]);
  const [selectedKey, setSelectedKey] = useState<string>(items[0]?.key || '');
  const activeItem = items.find((i) => i.key === selectedKey) || items[0];
  const [newName, setNewName] = useState<string>(activeItem?.name || '');

  const selectCategory = (cat: RenameObjectCategory) => {
    setCategory(cat);
    const list = getRenameCategoryItems(doc, cat);
    setSelectedKey(list[0]?.key || '');
    setNewName(list[0]?.name || '');
  };

  const handleRename = () => {
    if (!activeItem) return;
    let resMsg = '';
    let resOk = false;
    onUpdate((prev) => {
      const res = renameDocumentObject(prev, category, activeItem.key, newName);
      resMsg = res.message;
      resOk = res.ok;
      return res.doc;
    }, true);
    onNotify(resMsg || 'Rename completed.', resOk ? 'success' : 'error');
  };

  return (
    <Shell
      title="Rename (RENAME)"
      subtitle="Rename Layers, Blocks, Styles, Linetypes, Named Views, Layouts & Groups safely"
      width="max-w-2xl"
      onClose={onClose}
    >
      <div className="space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-1">
            <div className="text-[11px] text-[#94a3b8]">Named Objects</div>
            <div className="bg-[#12161c] border border-[#2a3240] rounded p-1 max-h-52 overflow-y-auto cad-scroll space-y-0.5">
              {RENAME_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => selectCategory(cat)}
                  className={`w-full text-left px-2.5 py-1 rounded text-[11px] ${
                    category === cat ? 'bg-[#38bdf8]/20 text-white border border-[#38bdf8]/60' : 'text-[#cbd5e1] hover:bg-[#1d2430]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-[11px] text-[#94a3b8]">Items ({items.length})</div>
            <div className="bg-[#12161c] border border-[#2a3240] rounded p-1 max-h-52 overflow-y-auto cad-scroll space-y-0.5">
              {items.length === 0 ? (
                <div className="p-4 text-center text-[#64748b] text-[11px]">No items in {category}.</div>
              ) : (
                items.map((it) => (
                  <button
                    key={it.key}
                    type="button"
                    onClick={() => {
                      setSelectedKey(it.key);
                      setNewName(it.name);
                    }}
                    className={`w-full text-left px-2.5 py-1 rounded flex items-center justify-between text-[11px] ${
                      it.key === activeItem?.key ? 'bg-[#38bdf8]/20 text-white border border-[#38bdf8]/60' : 'text-[#cbd5e1] hover:bg-[#1d2430]'
                    }`}
                  >
                    <span className="truncate">{it.name}</span>
                    {it.locked && <span className="text-[9.5px] text-[#64748b] shrink-0">Default</span>}
                  </button>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="bg-[#12161c] border border-[#2a3240] rounded p-2.5 grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2 items-end">
          <label className="space-y-1">
            <span className="text-[10.5px] text-[#94a3b8]">Old Name</span>
            <input
              type="text"
              readOnly
              value={activeItem?.name || ''}
              className="w-full bg-[#0b0e14] border border-[#2a3240] rounded px-2 py-1 text-[#94a3b8]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10.5px] text-[#94a3b8]">Rename To</span>
            <input
              type="text"
              value={newName}
              disabled={!activeItem || activeItem.locked}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full bg-[#0e1116] border border-[#333c4d] rounded px-2 py-1 text-white disabled:opacity-50"
            />
          </label>
          <button
            type="button"
            disabled={!activeItem || activeItem.locked || !newName.trim() || newName.trim() === activeItem.name}
            onClick={handleRename}
            className="px-3.5 py-1 rounded bg-[#38bdf8] disabled:opacity-40 text-[#0b1018] font-semibold"
          >
            Rename To
          </button>
        </div>

        <div className="flex justify-end">
          <button type="button" onClick={onClose} className="px-4 py-1.5 rounded bg-[#2a313e] text-white">
            OK
          </button>
        </div>
      </div>
    </Shell>
  );
};
