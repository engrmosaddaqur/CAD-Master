import { createId } from './math';
import type {
  CadEntity,
  DrawingDocument,
  LayerStateSnapshot,
  MultilineStyle,
  PlotStyleTableId,
  TableStyle,
} from './types';

export const ACI_PRIMARY_COLORS: Array<{ index: number; name: string; hex: string }> = [
  { index: 1, name: 'Red', hex: '#ef4444' },
  { index: 2, name: 'Yellow', hex: '#facc15' },
  { index: 3, name: 'Green', hex: '#22c55e' },
  { index: 4, name: 'Cyan', hex: '#22d3ee' },
  { index: 5, name: 'Blue', hex: '#3b82f6' },
  { index: 6, name: 'Magenta', hex: '#e879f9' },
  { index: 7, name: 'White / Black', hex: '#f8fafc' },
  { index: 8, name: 'Dark Gray', hex: '#64748b' },
  { index: 9, name: 'Light Gray', hex: '#cbd5e1' },
];

export const ACI_EXTENDED_SWATCHES: string[] = [
  '#ef4444', '#f87171', '#fca5a5', '#dc2626', '#991b1b',
  '#f97316', '#fb923c', '#fdba74', '#ea580c', '#9a3412',
  '#eab308', '#facc15', '#fde047', '#ca8a04', '#854d0e',
  '#22c55e', '#4ade80', '#86efac', '#16a34a', '#166534',
  '#14b8a6', '#2dd4bf', '#5eead4', '#0d9488', '#115e59',
  '#06b6d4', '#22d3ee', '#67e8f9', '#0891b2', '#155e75',
  '#3b82f6', '#60a5fa', '#93c5fd', '#2563eb', '#1e40af',
  '#8b5cf6', '#a78bfa', '#c4b5fd', '#7c3aed', '#5b21b6',
  '#d946ef', '#e879f9', '#f0abfc', '#c026d3', '#86198f',
  '#ffffff', '#e2e8f0', '#94a3b8', '#475569', '#0f172a',
];

export const DEFAULT_TABLE_STYLES: TableStyle[] = [
  {
    id: 'tbl_standard',
    name: 'Standard',
    flowDirection: 'down',
    titleRow: true,
    headerRow: true,
    titleFill: '#1e293b',
    headerFill: '#0f172a',
    borderColor: '#94a3b8',
    textColor: '#f8fafc',
    textHeight: 160,
    rowHeight: 460,
    colWidth: 1800,
    cellMargin: 60,
    textStyleId: 'txt_standard',
  },
  {
    id: 'tbl_schedule',
    name: 'Architectural Schedule',
    flowDirection: 'down',
    titleRow: true,
    headerRow: true,
    titleFill: '#0c4a6e',
    headerFill: '#164e63',
    dataFill: '#0b1120',
    borderColor: '#38bdf8',
    textColor: '#e2e8f0',
    textHeight: 150,
    rowHeight: 420,
    colWidth: 2000,
    cellMargin: 50,
    textStyleId: 'txt_standard',
  },
  {
    id: 'tbl_bom',
    name: 'Bill of Materials',
    flowDirection: 'up',
    titleRow: true,
    headerRow: true,
    titleFill: '#3b2f13',
    headerFill: '#292524',
    borderColor: '#fbbf24',
    textColor: '#fef3c7',
    textHeight: 140,
    rowHeight: 400,
    colWidth: 1700,
    cellMargin: 45,
    textStyleId: 'txt_standard',
  },
];

export const DEFAULT_MULTILINE_STYLES: MultilineStyle[] = [
  {
    id: 'ml_standard',
    name: 'STANDARD',
    description: 'Two parallel offset lines with solid end caps',
    startCapLine: true,
    endCapLine: true,
    startCapArc: false,
    endCapArc: false,
    capAngleDeg: 90,
    elements: [
      { offset: 100, color: 'BYLAYER', linetype: 'Continuous' },
      { offset: -100, color: 'BYLAYER', linetype: 'Continuous' },
    ],
  },
  {
    id: 'ml_wall200',
    name: 'WALL-200',
    description: '200mm architectural wall with dashed centerline',
    fillColor: '#1e293b',
    startCapLine: true,
    endCapLine: true,
    startCapArc: false,
    endCapArc: false,
    capAngleDeg: 90,
    elements: [
      { offset: 100, color: '#22d3ee', linetype: 'Continuous' },
      { offset: 0, color: '#f59e0b', linetype: 'Center' },
      { offset: -100, color: '#22d3ee', linetype: 'Continuous' },
    ],
  },
  {
    id: 'ml_pipe_corridor',
    name: 'PIPE-CORRIDOR',
    description: 'Triple utility corridor lines',
    startCapLine: false,
    endCapLine: false,
    startCapArc: true,
    endCapArc: true,
    capAngleDeg: 90,
    elements: [
      { offset: 150, color: '#4ade80', linetype: 'Continuous' },
      { offset: 0, color: '#ef4444', linetype: 'Center' },
      { offset: -150, color: '#4ade80', linetype: 'Continuous' },
    ],
  },
];

export const PLOT_STYLE_TABLE_CATALOG: Array<{
  id: PlotStyleTableId;
  mode: 'CTB' | 'STB';
  label: string;
  description: string;
}> = [
  { id: 'acad', mode: 'CTB', label: 'acad.ctb', description: 'Color-dependent full color output using object colors' },
  { id: 'monochrome', mode: 'CTB', label: 'monochrome.ctb', description: 'Maps all AutoCAD colors to crisp black ink' },
  { id: 'grayscale', mode: 'CTB', label: 'Grayscale.ctb', description: 'Converts colors to calibrated grayscale intensities' },
  { id: 'screening50', mode: 'CTB', label: 'Screening 50%.ctb', description: '50% halftone screening for underlays and backgrounds' },
  { id: 'none', mode: 'STB', label: 'None (Use Object Color)', description: 'Outputs entities without a CTB/STB pen override table' },
];

export const POINT_STYLE_MODES: Array<{ pdmode: number; label: string }> = [
  { pdmode: 0, label: 'Dot' },
  { pdmode: 1, label: 'Blank' },
  { pdmode: 2, label: 'Plus (+)' },
  { pdmode: 3, label: 'Cross (X)' },
  { pdmode: 4, label: 'Tick (|)' },
  { pdmode: 32, label: 'Circle' },
  { pdmode: 33, label: 'Circle + Blank' },
  { pdmode: 34, label: 'Circle + Plus' },
  { pdmode: 35, label: 'Circle + Cross' },
  { pdmode: 36, label: 'Circle + Tick' },
  { pdmode: 64, label: 'Square' },
  { pdmode: 65, label: 'Square + Blank' },
  { pdmode: 66, label: 'Square + Plus' },
  { pdmode: 67, label: 'Square + Cross' },
  { pdmode: 68, label: 'Square + Tick' },
  { pdmode: 96, label: 'Circle + Square' },
  { pdmode: 97, label: 'Circle + Square + Blank' },
  { pdmode: 98, label: 'Circle + Square + Plus' },
  { pdmode: 99, label: 'Circle + Square + Cross' },
  { pdmode: 100, label: 'Circle + Square + Tick' },
];

export const STANDARD_LIMITS_PRESETS: Array<{
  label: string;
  width: number;
  height: number;
}> = [
  { label: 'ISO A4 (297 × 210)', width: 297, height: 210 },
  { label: 'ISO A3 (420 × 297)', width: 420, height: 297 },
  { label: 'ISO A1 (841 × 594)', width: 841, height: 594 },
  { label: 'ISO A0 (1189 × 841)', width: 1189, height: 841 },
  { label: 'Architectural Site (50000 × 35000)', width: 50000, height: 35000 },
  { label: 'Floor Plan 1:100 (42000 × 29700)', width: 42000, height: 29700 },
];

export type LayerToolOp =
  | 'layiso'
  | 'layuniso'
  | 'layfrz'
  | 'layoff'
  | 'layon'
  | 'laythw'
  | 'laylck'
  | 'layulk'
  | 'laymcur'
  | 'laycur'
  | 'layerp';

function makeLayerSnapshot(doc: DrawingDocument, name: string): LayerStateSnapshot {
  return {
    id: createId('lhist'),
    name,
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
}

function updateActiveSpaceList(
  doc: DrawingDocument,
  updater: (ents: CadEntity[]) => CadEntity[]
): DrawingDocument {
  const activeLay = doc.layouts.find((l) => l.id === doc.activeLayoutId);
  if (activeLay && !activeLay.isModel) {
    return {
      ...doc,
      layouts: doc.layouts.map((l) =>
        l.id === activeLay.id ? { ...l, paperEntities: updater(l.paperEntities || []) } : l
      ),
    };
  }
  return { ...doc, entities: updater(doc.entities) };
}

export function applyLayerToolOperation(
  doc: DrawingDocument,
  op: LayerToolOp,
  selectedIds: Set<string>
): { doc: DrawingDocument; message: string; ok: boolean } {
  const activeLay = doc.layouts.find((l) => l.id === doc.activeLayoutId);
  const spaceEnts = activeLay && !activeLay.isModel ? activeLay.paperEntities || [] : doc.entities;
  const selectedEnts = spaceEnts.filter((e) => selectedIds.has(e.id));
  const selectedLayerIds = new Set(selectedEnts.map((e) => e.layerId));

  if (op === 'layuniso' || op === 'layerp') {
    const stack = doc.layerHistoryStack || [];
    if (stack.length === 0) {
      return {
        doc,
        message: op === 'layuniso' ? 'No isolated layer state to restore.' : 'No previous layer state recorded.',
        ok: false,
      };
    }
    const snap = stack[stack.length - 1];
    const snapMap = new Map(snap.layers.map((l) => [l.id, l]));
    const restoredLayers = doc.layers.map((l) => {
      const s = snapMap.get(l.id);
      if (!s) return l;
      return {
        ...l,
        visible: s.visible,
        frozen: s.frozen,
        locked: s.locked,
      };
    });
    return {
      doc: {
        ...doc,
        layers: restoredLayers,
        layerHistoryStack: stack.slice(0, -1),
      },
      message: `${op.toUpperCase()}: Restored layer settings (${snap.name}).`,
      ok: true,
    };
  }

  const pushHistory = (nextLayers: DrawingDocument['layers'], nextActiveId?: string): DrawingDocument => {
    const snap = makeLayerSnapshot(doc, op.toUpperCase());
    const nextStack = [...(doc.layerHistoryStack || []).slice(-19), snap];
    return {
      ...doc,
      layers: nextLayers,
      activeLayerId: nextActiveId || doc.activeLayerId,
      layerHistoryStack: nextStack,
    };
  };

  if (op === 'layiso') {
    const keepIds = selectedLayerIds.size > 0 ? selectedLayerIds : new Set([doc.activeLayerId]);
    const nextActive = keepIds.has(doc.activeLayerId)
      ? doc.activeLayerId
      : Array.from(keepIds)[0] || doc.activeLayerId;
    const nextLayers = doc.layers.map((l) => ({
      ...l,
      visible: keepIds.has(l.id),
    }));
    return {
      doc: pushHistory(nextLayers, nextActive),
      message: `LAYISO: Isolated ${keepIds.size} layer(s).`,
      ok: true,
    };
  }

  if (op === 'layfrz') {
    if (selectedLayerIds.size === 0) {
      return { doc, message: 'LAYFRZ: Select object(s) on the layer(s) to freeze first.', ok: false };
    }
    let nextActive = doc.activeLayerId;
    if (selectedLayerIds.has(nextActive)) {
      const fallback = doc.layers.find((l) => !selectedLayerIds.has(l.id) && !l.frozen);
      if (fallback) nextActive = fallback.id;
    }
    const nextLayers = doc.layers.map((l) =>
      selectedLayerIds.has(l.id) ? { ...l, frozen: true } : l
    );
    return {
      doc: pushHistory(nextLayers, nextActive),
      message: `LAYFRZ: Froze ${selectedLayerIds.size} layer(s).`,
      ok: true,
    };
  }

  if (op === 'layoff') {
    if (selectedLayerIds.size === 0) {
      return { doc, message: 'LAYOFF: Select object(s) on the layer(s) to turn off first.', ok: false };
    }
    const nextLayers = doc.layers.map((l) =>
      selectedLayerIds.has(l.id) ? { ...l, visible: false } : l
    );
    return {
      doc: pushHistory(nextLayers),
      message: `LAYOFF: Turned off ${selectedLayerIds.size} layer(s).`,
      ok: true,
    };
  }

  if (op === 'layon') {
    const nextLayers = doc.layers.map((l) => ({ ...l, visible: true }));
    return {
      doc: pushHistory(nextLayers),
      message: `LAYON: Turned on all ${nextLayers.length} layer(s).`,
      ok: true,
    };
  }

  if (op === 'laythw') {
    const nextLayers = doc.layers.map((l) => ({ ...l, frozen: false }));
    return {
      doc: pushHistory(nextLayers),
      message: `LAYTHW: Thawed all ${nextLayers.length} layer(s).`,
      ok: true,
    };
  }

  if (op === 'laylck') {
    const targetIds = selectedLayerIds.size > 0 ? selectedLayerIds : new Set([doc.activeLayerId]);
    const nextLayers = doc.layers.map((l) =>
      targetIds.has(l.id) ? { ...l, locked: true } : l
    );
    return {
      doc: pushHistory(nextLayers),
      message: `LAYLCK: Locked ${targetIds.size} layer(s).`,
      ok: true,
    };
  }

  if (op === 'layulk') {
    const targetIds =
      selectedLayerIds.size > 0 ? selectedLayerIds : new Set(doc.layers.map((l) => l.id));
    const nextLayers = doc.layers.map((l) =>
      targetIds.has(l.id) ? { ...l, locked: false } : l
    );
    return {
      doc: pushHistory(nextLayers),
      message:
        selectedLayerIds.size > 0
          ? `LAYULK: Unlocked ${targetIds.size} selected layer(s).`
          : `LAYULK: Unlocked all ${nextLayers.length} layer(s).`,
      ok: true,
    };
  }

  if (op === 'laymcur') {
    if (selectedEnts.length === 0) {
      return { doc, message: 'LAYMCUR: Select an object whose layer you want to make current.', ok: false };
    }
    const targetId = selectedEnts[0].layerId;
    const found = doc.layers.find((l) => l.id === targetId);
    if (!found) {
      return { doc, message: 'LAYMCUR: Selected object layer not found.', ok: false };
    }
    return {
      doc: { ...doc, activeLayerId: found.id },
      message: `LAYMCUR: Active layer set to "${found.name}".`,
      ok: true,
    };
  }

  if (op === 'laycur') {
    if (selectedIds.size === 0) {
      return { doc, message: 'LAYCUR: Select objects to move onto the active layer.', ok: false };
    }
    const activeLayer = doc.layers.find((l) => l.id === doc.activeLayerId);
    const nextDoc = updateActiveSpaceList(doc, (ents) =>
      ents.map((e) => (selectedIds.has(e.id) ? { ...e, layerId: doc.activeLayerId } : e))
    );
    return {
      doc: nextDoc,
      message: `LAYCUR: Moved ${selectedIds.size} object(s) to layer "${activeLayer?.name || doc.activeLayerId}".`,
      ok: true,
    };
  }

  return { doc, message: 'Unknown layer tool operation.', ok: false };
}

export type RenameObjectCategory =
  | 'Blocks'
  | 'Dimension Styles'
  | 'Layers'
  | 'Linetypes'
  | 'Multileader Styles'
  | 'Table Styles'
  | 'Multiline Styles'
  | 'Text Styles'
  | 'Views'
  | 'Layouts'
  | 'Groups';

export interface RenameItemEntry {
  key: string;
  name: string;
  locked?: boolean;
}

export function getRenameCategoryItems(
  doc: DrawingDocument,
  category: RenameObjectCategory
): RenameItemEntry[] {
  switch (category) {
    case 'Blocks':
      return Object.keys(doc.blocks).map((name) => ({ key: name, name }));
    case 'Dimension Styles':
      return doc.dimStyles.map((d) => ({ key: d.id, name: d.name, locked: d.id === 'dim_standard' }));
    case 'Layers':
      return doc.layers.map((l) => ({ key: l.id, name: l.name, locked: l.name === '0' || l.id === '0' }));
    case 'Linetypes':
      return (doc.linetypeDefs || []).map((lt) => ({
        key: lt.name,
        name: lt.name,
        locked: lt.name === 'Continuous',
      }));
    case 'Multileader Styles':
      return (doc.mleaderStyles || []).map((m) => ({ key: m.id, name: m.name }));
    case 'Table Styles':
      return (doc.tableStyles || DEFAULT_TABLE_STYLES).map((t) => ({ key: t.id, name: t.name }));
    case 'Multiline Styles':
      return (doc.mlineStyles || DEFAULT_MULTILINE_STYLES).map((m) => ({ key: m.id, name: m.name }));
    case 'Text Styles':
      return doc.textStyles.map((t) => ({ key: t.id, name: t.name, locked: t.name === 'Standard' }));
    case 'Views':
      return (doc.namedViews || []).map((v) => ({ key: v.id, name: v.name }));
    case 'Layouts':
      return doc.layouts
        .filter((l) => !l.isModel)
        .map((l) => ({ key: l.id, name: l.name }));
    case 'Groups':
      return (doc.groups || []).map((g) => ({ key: g.id, name: g.name }));
    default:
      return [];
  }
}

export function renameDocumentObject(
  doc: DrawingDocument,
  category: RenameObjectCategory,
  itemKey: string,
  rawNewName: string
): { doc: DrawingDocument; ok: boolean; message: string } {
  const newName = rawNewName.trim();
  if (!newName) {
    return { doc, ok: false, message: 'Enter a valid non-empty name.' };
  }

  const existing = getRenameCategoryItems(doc, category);
  if (existing.some((x) => x.key !== itemKey && x.name.toLowerCase() === newName.toLowerCase())) {
    return { doc, ok: false, message: `${category} item "${newName}" already exists.` };
  }

  switch (category) {
    case 'Blocks': {
      const blk = doc.blocks[itemKey];
      if (!blk) return { doc, ok: false, message: 'Block not found.' };
      const nextBlocks = { ...doc.blocks };
      delete nextBlocks[itemKey];
      nextBlocks[newName] = { ...blk, name: newName };
      const remapEnts = (ents: CadEntity[]) =>
        ents.map((e) => (e.type === 'blockref' && e.blockName === itemKey ? { ...e, blockName: newName } : e));
      return {
        doc: {
          ...doc,
          blocks: nextBlocks,
          entities: remapEnts(doc.entities),
          layouts: doc.layouts.map((l) =>
            l.paperEntities ? { ...l, paperEntities: remapEnts(l.paperEntities) } : l
          ),
        },
        ok: true,
        message: `Renamed Block "${itemKey}" to "${newName}".`,
      };
    }
    case 'Layers': {
      const target = doc.layers.find((l) => l.id === itemKey);
      if (!target) return { doc, ok: false, message: 'Layer not found.' };
      if (target.name === '0' || target.id === '0') {
        return { doc, ok: false, message: 'Layer "0" cannot be renamed in AutoCAD.' };
      }
      return {
        doc: {
          ...doc,
          layers: doc.layers.map((l) => (l.id === itemKey ? { ...l, name: newName } : l)),
        },
        ok: true,
        message: `Renamed Layer "${target.name}" to "${newName}".`,
      };
    }
    case 'Dimension Styles':
      return {
        doc: {
          ...doc,
          dimStyles: doc.dimStyles.map((d) => (d.id === itemKey ? { ...d, name: newName } : d)),
        },
        ok: true,
        message: `Renamed Dimension Style to "${newName}".`,
      };
    case 'Text Styles':
      return {
        doc: {
          ...doc,
          textStyles: doc.textStyles.map((t) => (t.id === itemKey ? { ...t, name: newName } : t)),
        },
        ok: true,
        message: `Renamed Text Style to "${newName}".`,
      };
    case 'Multileader Styles':
      return {
        doc: {
          ...doc,
          mleaderStyles: (doc.mleaderStyles || []).map((m) =>
            m.id === itemKey ? { ...m, name: newName } : m
          ),
        },
        ok: true,
        message: `Renamed Multileader Style to "${newName}".`,
      };
    case 'Table Styles': {
      const list = doc.tableStyles || DEFAULT_TABLE_STYLES;
      return {
        doc: {
          ...doc,
          tableStyles: list.map((t) => (t.id === itemKey ? { ...t, name: newName } : t)),
        },
        ok: true,
        message: `Renamed Table Style to "${newName}".`,
      };
    }
    case 'Multiline Styles': {
      const list = doc.mlineStyles || DEFAULT_MULTILINE_STYLES;
      return {
        doc: {
          ...doc,
          mlineStyles: list.map((m) => (m.id === itemKey ? { ...m, name: newName } : m)),
        },
        ok: true,
        message: `Renamed Multiline Style to "${newName}".`,
      };
    }
    case 'Linetypes': {
      const defs = doc.linetypeDefs || [];
      const nextMap = { ...(doc.linetypes || {}) };
      if (nextMap[itemKey]) {
        nextMap[newName] = nextMap[itemKey];
        delete nextMap[itemKey];
      }
      return {
        doc: {
          ...doc,
          linetypes: nextMap,
          linetypeDefs: defs.map((lt) => (lt.name === itemKey ? { ...lt, name: newName } : lt)),
        },
        ok: true,
        message: `Renamed Linetype "${itemKey}" to "${newName}".`,
      };
    }
    case 'Views':
      return {
        doc: {
          ...doc,
          namedViews: (doc.namedViews || []).map((v) =>
            v.id === itemKey ? { ...v, name: newName } : v
          ),
        },
        ok: true,
        message: `Renamed Named View to "${newName}".`,
      };
    case 'Layouts':
      return {
        doc: {
          ...doc,
          layouts: doc.layouts.map((l) => (l.id === itemKey ? { ...l, name: newName } : l)),
        },
        ok: true,
        message: `Renamed Layout to "${newName}".`,
      };
    case 'Groups':
      return {
        doc: {
          ...doc,
          groups: (doc.groups || []).map((g) => (g.id === itemKey ? { ...g, name: newName } : g)),
        },
        ok: true,
        message: `Renamed Group to "${newName}".`,
      };
    default:
      return { doc, ok: false, message: 'Unsupported rename category.' };
  }
}
