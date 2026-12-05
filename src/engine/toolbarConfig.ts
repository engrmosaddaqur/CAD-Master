import type { CadCommandId } from './commands';
import type { StorageSaveResult } from './storage';

export type ToolbarId = 'draw' | 'modify' | 'dimension';
export type ToolbarDockSide = 'left' | 'right' | 'top';
export type ToolbarIconSize = 'compact' | 'standard' | 'large';

export interface ToolButtonSpec {
  id: CadCommandId;
  label: string;
  alias: string;
}

export interface SingleToolbarConfig {
  id: ToolbarId;
  title: string;
  visible: boolean;
  dock: ToolbarDockSide;
  columns: 1 | 2;
  iconSize: ToolbarIconSize;
  showLabels: boolean;
  toolOrder: CadCommandId[];
  hiddenToolIds: CadCommandId[];
}

export type WorkspaceToolbarConfig = Record<ToolbarId, SingleToolbarConfig>;

export const DRAW_TOOLS: ToolButtonSpec[] = [
  { id: 'LINE', label: 'Line', alias: 'L' },
  { id: 'PLINE', label: 'Polyline', alias: 'PL' },
  { id: 'XLINE', label: 'Construction Line', alias: 'XL' },
  { id: 'RAY', label: 'Ray', alias: 'RAY' },
  { id: 'MLINE', label: 'Multiline', alias: 'ML' },
  { id: 'CIRCLE', label: 'Circle', alias: 'C' },
  { id: 'ARC', label: 'Arc', alias: 'A' },
  { id: 'ELLIPSE', label: 'Ellipse', alias: 'EL' },
  { id: 'RECTANG', label: 'Rectangle', alias: 'REC' },
  { id: 'POLYGON', label: 'Polygon', alias: 'POL' },
  { id: 'SPLINE', label: 'Spline', alias: 'SPL' },
  { id: 'POINT', label: 'Point', alias: 'PO' },
  { id: 'HATCH', label: 'Hatch', alias: 'H' },
  { id: 'BOUNDARY', label: 'Boundary', alias: 'BO' },
  { id: 'TEXT', label: 'Text', alias: 'T' },
  { id: 'MTEXT', label: 'Multiline Text', alias: 'MT' },
  { id: 'BLOCK', label: 'Create Block', alias: 'B' },
  { id: 'INSERT', label: 'Insert Block', alias: 'I' },
];

export const MODIFY_TOOLS: ToolButtonSpec[] = [
  { id: 'MOVE', label: 'Move', alias: 'M' },
  { id: 'COPY', label: 'Copy', alias: 'CO' },
  { id: 'ROTATE', label: 'Rotate', alias: 'RO' },
  { id: 'SCALE', label: 'Scale', alias: 'SC' },
  { id: 'MIRROR', label: 'Mirror', alias: 'MI' },
  { id: 'OFFSET', label: 'Offset', alias: 'O' },
  { id: 'TRIM', label: 'Trim', alias: 'TR' },
  { id: 'EXTEND', label: 'Extend', alias: 'EX' },
  { id: 'FILLET', label: 'Fillet', alias: 'F' },
  { id: 'CHAMFER', label: 'Chamfer', alias: 'CHA' },
  { id: 'STRETCH', label: 'Stretch', alias: 'S' },
  { id: 'BREAK', label: 'Break', alias: 'BR' },
  { id: 'JOIN', label: 'Join', alias: 'J' },
  { id: 'EXPLODE', label: 'Explode', alias: 'X' },
  { id: 'ARRAY', label: 'Array', alias: 'AR' },
  { id: 'ALIGN', label: 'Align', alias: 'AL' },
  { id: 'LENGTHEN', label: 'Lengthen', alias: 'LEN' },
  { id: 'ERASE', label: 'Erase', alias: 'E' },
];

export const DIMENSION_TOOLS: ToolButtonSpec[] = [
  { id: 'DIMLINEAR', label: 'Linear Dimension', alias: 'DLI' },
  { id: 'DIMALIGNED', label: 'Aligned Dimension', alias: 'DAL' },
  { id: 'DIMANGULAR', label: 'Angular Dimension', alias: 'DAN' },
  { id: 'DIMRADIUS', label: 'Radius Dimension', alias: 'DRA' },
  { id: 'DIMDIAMETER', label: 'Diameter Dimension', alias: 'DDI' },
  { id: 'DIMARC', label: 'Arc Length Dimension', alias: 'DAR' },
  { id: 'DIMCONTINUE', label: 'Continue Dimension', alias: 'DCO' },
  { id: 'DIMBASELINE', label: 'Baseline Dimension', alias: 'DBA' },
  { id: 'DIMORDINATE', label: 'Ordinate Dimension', alias: 'DOR' },
  { id: 'LEADER', label: 'Leader', alias: 'LE' },
  { id: 'MLEADER', label: 'Multileader', alias: 'MLE' },
  { id: 'DIMSTYLE', label: 'Dimension Style Manager', alias: 'D' },
];

export const TOOLBAR_MASTER_TOOLS: Record<ToolbarId, ToolButtonSpec[]> = {
  draw: DRAW_TOOLS,
  modify: MODIFY_TOOLS,
  dimension: DIMENSION_TOOLS,
};

export const ESSENTIAL_TOOLBAR_TOOL_IDS: Record<ToolbarId, CadCommandId[]> = {
  draw: ['LINE', 'PLINE', 'CIRCLE', 'ARC', 'RECTANG', 'POLYGON', 'HATCH', 'TEXT', 'MTEXT'],
  modify: ['MOVE', 'COPY', 'ROTATE', 'SCALE', 'MIRROR', 'OFFSET', 'TRIM', 'EXTEND', 'FILLET', 'ERASE'],
  dimension: ['DIMLINEAR', 'DIMALIGNED', 'DIMANGULAR', 'DIMRADIUS', 'DIMDIAMETER', 'LEADER', 'DIMSTYLE'],
};

const TOOLBAR_CONFIG_KEY = 'cadmaster_toolbar_config_v1';

export function getDefaultSingleToolbarConfig(id: ToolbarId): SingleToolbarConfig {
  const master = TOOLBAR_MASTER_TOOLS[id];
  if (id === 'draw') {
    return {
      id: 'draw',
      title: 'DRAW',
      visible: true,
      dock: 'left',
      columns: 1,
      iconSize: 'standard',
      showLabels: false,
      toolOrder: master.map((t) => t.id),
      hiddenToolIds: [],
    };
  }
  if (id === 'modify') {
    return {
      id: 'modify',
      title: 'MOD',
      visible: true,
      dock: 'left',
      columns: 1,
      iconSize: 'standard',
      showLabels: false,
      toolOrder: master.map((t) => t.id),
      hiddenToolIds: [],
    };
  }
  return {
    id: 'dimension',
    title: 'DIM',
    visible: true,
    dock: 'right',
    columns: 1,
    iconSize: 'standard',
    showLabels: false,
    toolOrder: master.map((t) => t.id),
    hiddenToolIds: [],
  };
}

export function getDefaultToolbarConfig(): WorkspaceToolbarConfig {
  return {
    draw: getDefaultSingleToolbarConfig('draw'),
    modify: getDefaultSingleToolbarConfig('modify'),
    dimension: getDefaultSingleToolbarConfig('dimension'),
  };
}

export function getOrderedToolbarTools(
  cfg: SingleToolbarConfig,
  masterList: ToolButtonSpec[]
): ToolButtonSpec[] {
  const byId = new Map<CadCommandId, ToolButtonSpec>();
  for (const t of masterList) byId.set(t.id, t);
  const seen = new Set<CadCommandId>();
  const ordered: ToolButtonSpec[] = [];
  for (const id of cfg.toolOrder) {
    const spec = byId.get(id);
    if (spec && !seen.has(id)) {
      seen.add(id);
      ordered.push(spec);
    }
  }
  for (const spec of masterList) {
    if (!seen.has(spec.id)) {
      seen.add(spec.id);
      ordered.push(spec);
    }
  }
  return ordered;
}

export function getVisibleToolsForToolbar(
  cfg: SingleToolbarConfig,
  masterList: ToolButtonSpec[]
): ToolButtonSpec[] {
  const hiddenSet = new Set(cfg.hiddenToolIds);
  return getOrderedToolbarTools(cfg, masterList).filter((t) => !hiddenSet.has(t.id));
}

function sanitizeSingleToolbar(id: ToolbarId, raw: Partial<SingleToolbarConfig> | undefined): SingleToolbarConfig {
  const def = getDefaultSingleToolbarConfig(id);
  if (!raw || typeof raw !== 'object') return def;
  const masterIds = new Set(TOOLBAR_MASTER_TOOLS[id].map((t) => t.id));
  const rawOrder = Array.isArray(raw.toolOrder)
    ? raw.toolOrder.filter((x): x is CadCommandId => typeof x === 'string' && masterIds.has(x as CadCommandId))
    : def.toolOrder;
  const mergedOrder = [...rawOrder];
  for (const mId of def.toolOrder) {
    if (!mergedOrder.includes(mId)) mergedOrder.push(mId);
  }
  const hiddenToolIds = Array.isArray(raw.hiddenToolIds)
    ? raw.hiddenToolIds.filter((x): x is CadCommandId => typeof x === 'string' && masterIds.has(x as CadCommandId))
    : [];
  const dock: ToolbarDockSide =
    raw.dock === 'left' || raw.dock === 'right' || raw.dock === 'top' ? raw.dock : def.dock;
  const iconSize: ToolbarIconSize =
    raw.iconSize === 'compact' || raw.iconSize === 'standard' || raw.iconSize === 'large'
      ? raw.iconSize
      : def.iconSize;
  return {
    id,
    title: def.title,
    visible: typeof raw.visible === 'boolean' ? raw.visible : def.visible,
    dock,
    columns: raw.columns === 2 ? 2 : 1,
    iconSize,
    showLabels: Boolean(raw.showLabels),
    toolOrder: mergedOrder,
    hiddenToolIds,
  };
}

export function loadToolbarConfig(): WorkspaceToolbarConfig {
  const defaults = getDefaultToolbarConfig();
  try {
    if (typeof window === 'undefined' || !window.localStorage) return defaults;
    const raw = window.localStorage.getItem(TOOLBAR_CONFIG_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<Record<ToolbarId, Partial<SingleToolbarConfig>>>;
    return {
      draw: sanitizeSingleToolbar('draw', parsed.draw),
      modify: sanitizeSingleToolbar('modify', parsed.modify),
      dimension: sanitizeSingleToolbar('dimension', parsed.dimension),
    };
  } catch {
    return defaults;
  }
}

export function saveToolbarConfig(cfg: WorkspaceToolbarConfig): StorageSaveResult {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ok: false, error: 'Browser localStorage unavailable.' };
    }
    window.localStorage.setItem(TOOLBAR_CONFIG_KEY, JSON.stringify(cfg));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to save toolbar layout.',
    };
  }
}
