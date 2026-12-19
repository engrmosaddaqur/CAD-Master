import type { CadCommandId } from './commands';
import type { StorageSaveResult } from './storage';

export type ToolbarId =
  | 'draw'
  | 'modify'
  | 'dimension'
  | 'annotation'
  | 'view'
  | 'layers'
  | 'inquiry'
  | 'solid3d';

export const ALL_TOOLBAR_IDS: ToolbarId[] = [
  'draw',
  'modify',
  'dimension',
  'annotation',
  'view',
  'layers',
  'inquiry',
  'solid3d',
];

export type ToolbarDockSide = 'left' | 'right' | 'top' | 'bottom' | 'floating';
export type ToolbarIconSize = 'compact' | 'standard' | 'large';
export type ToolbarFloatOrientation = 'vertical' | 'horizontal';

export type PanelDockSide = 'left' | 'right' | 'floating';
export type DockingPanelTab =
  | 'layers'
  | 'properties'
  | 'blocks'
  | 'groups'
  | 'xrefs'
  | 'markups'
  | 'design'
  | 'explorer'
  | 'civil3d';

export interface WorkspacePanelDockConfig {
  visible: boolean;
  collapsed?: boolean;
  activeTab: DockingPanelTab;
  dock: PanelDockSide;
  width: number;
  floatX: number;
  floatY: number;
  floatHeight: number;
}

export interface ToolButtonSpec {
  id: CadCommandId;
  label: string;
  alias: string;
}

export interface SingleToolbarConfig {
  id: ToolbarId;
  title: string;
  visible: boolean;
  collapsed?: boolean;
  dock: ToolbarDockSide;
  columns: 1 | 2;
  iconSize: ToolbarIconSize;
  showLabels: boolean;
  floatX?: number;
  floatY?: number;
  floatOrientation?: ToolbarFloatOrientation;
  layoutVersion?: number;
  order?: number;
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

export const ANNOTATION_TOOLS: ToolButtonSpec[] = [
  { id: 'MTEXT', label: 'Multiline Text', alias: 'MT' },
  { id: 'TEXT', label: 'Single Line Text', alias: 'T' },
  { id: 'TEXTEDIT', label: 'Edit Text / Dim', alias: 'ED' },
  { id: 'MLEADER', label: 'Multileader', alias: 'MLE' },
  { id: 'ADD_LEADER', label: 'Add Leader Branch', alias: 'MLA+' },
  { id: 'REMOVE_LEADER', label: 'Remove Leader Branch', alias: 'MLA-' },
  { id: 'MLEADER_ALIGN', label: 'Align Multileaders', alias: 'MLA' },
  { id: 'MLEADER_COLLECT', label: 'Collect Multileaders', alias: 'MLC' },
  { id: 'TABLE', label: 'Insert Table', alias: 'TB' },
  { id: 'REVCLOUD', label: 'Revision Cloud', alias: 'REVC' },
  { id: 'WIPEOUT', label: 'Wipeout Mask', alias: 'WI' },
  { id: 'CENTERMARK', label: 'Center Mark', alias: 'CM' },
  { id: 'CENTERLINE', label: 'Centerline', alias: 'CL' },
  { id: 'STYLE', label: 'Text Style', alias: 'ST' },
  { id: 'MLEADERSTYLE', label: 'MLeader Style', alias: 'MLS' },
  { id: 'CANNOSCALE', label: 'Annotation Scale', alias: 'ANNO' },
  { id: 'HATCHEDIT', label: 'Hatch Editor', alias: 'HE' },
  { id: 'TABLEEDIT', label: 'Table Editor', alias: 'TE' },
];

export const VIEW_TOOLS: ToolButtonSpec[] = [
  { id: 'PAN', label: 'Pan Realtime', alias: 'P' },
  { id: 'ZOOM_EXTENTS', label: 'Zoom Extents', alias: 'ZE' },
  { id: 'ZOOM_WINDOW', label: 'Zoom Window', alias: 'ZW' },
  { id: 'ZOOM_IN', label: 'Zoom In', alias: 'ZI' },
  { id: 'ZOOM_OUT', label: 'Zoom Out', alias: 'ZO' },
  { id: 'VIEW_PREV', label: 'View Previous', alias: 'VP' },
  { id: 'VIEW_NEXT', label: 'View Next', alias: 'VN' },
  { id: 'VIEW', label: 'Named Views', alias: 'V' },
  { id: 'MVIEW', label: 'Single Viewport (MVIEW)', alias: 'MV' },
  { id: 'VPORTS', label: 'Multi-Viewport Builder', alias: 'VPORTS' },
  { id: 'MSPACE', label: 'Activate Model Space', alias: 'MS' },
  { id: 'PSPACE', label: 'Return to Paper Space', alias: 'PS' },
  { id: 'VISUALSTYLES', label: 'Visual Styles', alias: 'VS' },
];

export const LAYERS_TOOLS: ToolButtonSpec[] = [
  { id: 'LAYER', label: 'Layer Manager', alias: 'LA' },
  { id: 'LAYERSTATE', label: 'Layer States', alias: 'LAS' },
  { id: 'LTYPE', label: 'Linetype Manager', alias: 'LT' },
  { id: 'LWEIGHT', label: 'Lineweight Settings', alias: 'LW' },
  { id: 'PROPERTIES', label: 'Properties Palette', alias: 'PR' },
  { id: 'MATCHPROP', label: 'Match Properties', alias: 'MA' },
  { id: 'GROUP', label: 'Create Group', alias: 'G' },
  { id: 'UNGROUP', label: 'Ungroup Objects', alias: 'UNG' },
  { id: 'BLOCK', label: 'Create Block', alias: 'B' },
  { id: 'INSERT', label: 'Insert Block', alias: 'I' },
  { id: 'BEDIT', label: 'Block Editor', alias: 'BE' },
  { id: 'ATTDEF', label: 'Define Attribute', alias: 'ATT' },
  { id: 'EATTEDIT', label: 'Edit Attributes', alias: 'ATE' },
  { id: 'XREF', label: 'External References', alias: 'XR' },
  { id: 'WBLOCK', label: 'Write Block', alias: 'W' },
];

export const INQUIRY_TOOLS: ToolButtonSpec[] = [
  { id: 'DIST', label: 'Measure Distance', alias: 'DI' },
  { id: 'AREA', label: 'Measure Area', alias: 'AA' },
  { id: 'ID', label: 'ID Point Coordinates', alias: 'ID' },
  { id: 'CALIBRATE', label: 'Calibrate Scale', alias: 'CAL' },
  { id: 'QSELECT', label: 'Quick Select', alias: 'QS' },
  { id: 'SELECTSIMILAR', label: 'Select Similar', alias: 'SS' },
  { id: 'FENCE', label: 'Fence Select', alias: 'FS' },
  { id: 'SELECTPREV', label: 'Select Previous', alias: 'PREV' },
  { id: 'INVERTSELECT', label: 'Invert Selection', alias: 'INV' },
  { id: 'FIND', label: 'Find & Replace Text', alias: 'FIND' },
  { id: 'OVERKILL', label: 'Overkill Duplicates', alias: 'OV' },
  { id: 'PURGE', label: 'Purge Unused', alias: 'PU' },
  { id: 'AUDIT', label: 'Audit Drawing', alias: 'AU' },
  { id: 'UNITS', label: 'Drawing Units', alias: 'UN' },
  { id: 'OPTIONS', label: 'Drafting Options', alias: 'OP' },
];

export const SOLID3D_TOOLS: ToolButtonSpec[] = [
  { id: 'BOX', label: '3D Box', alias: 'BOX' },
  { id: 'CYLINDER', label: '3D Cylinder', alias: 'CYL' },
  { id: 'CONE', label: '3D Cone', alias: 'CONE' },
  { id: 'SPHERE', label: '3D Sphere', alias: 'SPH' },
  { id: 'PYRAMID', label: '3D Pyramid', alias: 'PYR' },
  { id: 'WEDGE', label: '3D Wedge', alias: 'WE' },
  { id: 'TORUS', label: '3D Torus', alias: 'TOR' },
  { id: 'HELIX', label: '3D Helix', alias: 'HEL' },
  { id: 'EXTRUDE', label: 'Extrude 2D → 3D', alias: 'EXT' },
  { id: 'REVOLVE', label: 'Revolve 2D → 3D', alias: 'REV' },
  { id: 'SWEEP', label: 'Sweep 2D Path', alias: 'SW' },
  { id: 'LOFT', label: 'Loft Profiles', alias: 'LOFT' },
  { id: 'UNION', label: 'Boolean Union', alias: 'UNI' },
  { id: 'SUBTRACT', label: 'Boolean Subtract', alias: 'SU' },
  { id: 'INTERSECT', label: 'Boolean Intersect', alias: 'IN' },
  { id: '3DMOVE', label: '3D Move Gizmo', alias: '3MV' },
  { id: '3DROTATE', label: '3D Rotate Gizmo', alias: '3RO' },
  { id: '3DSCALE', label: '3D Scale Gizmo', alias: '3SC' },
  { id: 'SECTIONPLANE', label: '3D Section Plane', alias: 'SLICE' },
  { id: '3DPLAN', label: 'Auto 2D → 3D Plan', alias: '3DPLAN' },
];

export const TOOLBAR_MASTER_TOOLS: Record<ToolbarId, ToolButtonSpec[]> = {
  draw: DRAW_TOOLS,
  modify: MODIFY_TOOLS,
  dimension: DIMENSION_TOOLS,
  annotation: ANNOTATION_TOOLS,
  view: VIEW_TOOLS,
  layers: LAYERS_TOOLS,
  inquiry: INQUIRY_TOOLS,
  solid3d: SOLID3D_TOOLS,
};

export const TOOLBAR_DISPLAY_LABELS: Record<ToolbarId, string> = {
  draw: 'Draw',
  modify: 'Modify',
  dimension: 'Dimension',
  annotation: 'Annotation',
  view: 'View & Navigation',
  layers: 'Layers & Blocks',
  inquiry: 'Inquiry & Utilities',
  solid3d: '3D Modeling',
};

export const ESSENTIAL_TOOLBAR_TOOL_IDS: Record<ToolbarId, CadCommandId[]> = {
  draw: ['LINE', 'PLINE', 'CIRCLE', 'ARC', 'RECTANG', 'POLYGON', 'HATCH', 'TEXT', 'MTEXT'],
  modify: ['MOVE', 'COPY', 'ROTATE', 'SCALE', 'MIRROR', 'OFFSET', 'TRIM', 'EXTEND', 'FILLET', 'ERASE'],
  dimension: ['DIMLINEAR', 'DIMALIGNED', 'DIMANGULAR', 'DIMRADIUS', 'DIMDIAMETER', 'LEADER', 'DIMSTYLE'],
  annotation: ['MTEXT', 'TEXTEDIT', 'MLEADER', 'ADD_LEADER', 'TABLE', 'REVCLOUD', 'STYLE', 'MLEADERSTYLE'],
  view: ['PAN', 'ZOOM_EXTENTS', 'ZOOM_WINDOW', 'ZOOM_IN', 'ZOOM_OUT', 'MVIEW', 'MSPACE', 'PSPACE'],
  layers: ['LAYER', 'PROPERTIES', 'MATCHPROP', 'GROUP', 'BLOCK', 'INSERT', 'ATTDEF', 'XREF'],
  inquiry: ['DIST', 'AREA', 'ID', 'CALIBRATE', 'QSELECT', 'FIND', 'PURGE', 'UNITS'],
  solid3d: ['BOX', 'CYLINDER', 'SPHERE', 'EXTRUDE', 'REVOLVE', 'UNION', 'SUBTRACT', '3DMOVE', '3DROTATE', '3DPLAN'],
};

const TOOLBAR_CONFIG_KEY = 'cadmaster_toolbar_config_v1';

const TOOLBAR_LAYOUT_VERSION = 2;

export function getDefaultSingleToolbarConfig(id: ToolbarId): SingleToolbarConfig {
  const master = TOOLBAR_MASTER_TOOLS[id];
  if (id === 'draw') {
    return {
      id: 'draw',
      title: 'DRAW',
      visible: true,
      collapsed: false,
      dock: 'floating',
      columns: 1,
      iconSize: 'standard',
      showLabels: false,
      floatX: 52,
      floatY: 14,
      floatOrientation: 'horizontal',
      layoutVersion: TOOLBAR_LAYOUT_VERSION,
      toolOrder: master.map((t) => t.id),
      hiddenToolIds: [],
    };
  }
  if (id === 'modify') {
    return {
      id: 'modify',
      title: 'MOD',
      visible: true,
      collapsed: false,
      dock: 'floating',
      columns: 1,
      iconSize: 'standard',
      showLabels: false,
      floatX: 52,
      floatY: 50,
      floatOrientation: 'horizontal',
      layoutVersion: TOOLBAR_LAYOUT_VERSION,
      toolOrder: master.map((t) => t.id),
      hiddenToolIds: [],
    };
  }
  if (id === 'dimension') {
    return {
      id: 'dimension',
      title: 'DIM',
      visible: true,
      collapsed: false,
      dock: 'floating',
      columns: 1,
      iconSize: 'standard',
      showLabels: false,
      floatX: 52,
      floatY: 86,
      floatOrientation: 'horizontal',
      layoutVersion: TOOLBAR_LAYOUT_VERSION,
      toolOrder: master.map((t) => t.id),
      hiddenToolIds: [],
    };
  }
  if (id === 'view') {
    return {
      id: 'view',
      title: 'VIEW',
      visible: true,
      collapsed: false,
      dock: 'left',
      columns: 1,
      iconSize: 'compact',
      showLabels: false,
      floatX: 52,
      floatY: 122,
      floatOrientation: 'horizontal',
      layoutVersion: TOOLBAR_LAYOUT_VERSION,
      toolOrder: master.map((t) => t.id),
      hiddenToolIds: [],
    };
  }
  if (id === 'layers') {
    return {
      id: 'layers',
      title: 'PROP',
      visible: true,
      collapsed: true,
      dock: 'right',
      columns: 1,
      iconSize: 'compact',
      showLabels: false,
      floatX: 52,
      floatY: 158,
      floatOrientation: 'horizontal',
      layoutVersion: TOOLBAR_LAYOUT_VERSION,
      toolOrder: master.map((t) => t.id),
      hiddenToolIds: [],
    };
  }
  if (id === 'annotation') {
    return {
      id: 'annotation',
      title: 'ANNO',
      visible: false,
      collapsed: false,
      dock: 'bottom',
      columns: 1,
      iconSize: 'compact',
      showLabels: false,
      floatX: 52,
      floatY: 194,
      floatOrientation: 'horizontal',
      layoutVersion: TOOLBAR_LAYOUT_VERSION,
      toolOrder: master.map((t) => t.id),
      hiddenToolIds: [],
    };
  }
  if (id === 'solid3d') {
    return {
      id: 'solid3d',
      title: '3D',
      visible: false,
      collapsed: false,
      dock: 'left',
      columns: 1,
      iconSize: 'compact',
      showLabels: false,
      floatX: 52,
      floatY: 266,
      floatOrientation: 'horizontal',
      layoutVersion: TOOLBAR_LAYOUT_VERSION,
      toolOrder: master.map((t) => t.id),
      hiddenToolIds: [],
    };
  }
  return {
    id: 'inquiry',
    title: 'INQ',
    visible: false,
    collapsed: false,
    dock: 'top',
    columns: 1,
    iconSize: 'compact',
    showLabels: false,
    floatX: 52,
    floatY: 230,
    floatOrientation: 'horizontal',
    layoutVersion: TOOLBAR_LAYOUT_VERSION,
    toolOrder: master.map((t) => t.id),
    hiddenToolIds: [],
  };
}

export function getDefaultToolbarConfig(): WorkspaceToolbarConfig {
  return {
    draw: getDefaultSingleToolbarConfig('draw'),
    modify: getDefaultSingleToolbarConfig('modify'),
    dimension: getDefaultSingleToolbarConfig('dimension'),
    annotation: getDefaultSingleToolbarConfig('annotation'),
    view: getDefaultSingleToolbarConfig('view'),
    layers: getDefaultSingleToolbarConfig('layers'),
    inquiry: getDefaultSingleToolbarConfig('inquiry'),
    solid3d: getDefaultSingleToolbarConfig('solid3d'),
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

function sanitizeSingleToolbar(
  id: ToolbarId,
  raw: Partial<SingleToolbarConfig> | undefined,
  forceMigrate?: boolean
): SingleToolbarConfig {
  const def = getDefaultSingleToolbarConfig(id);
  if (!raw || typeof raw !== 'object') return def;
  // Migrate legacy v1 configs that defaulted to left/right docked columns to undocked horizontal strips
  if (forceMigrate || raw.layoutVersion !== TOOLBAR_LAYOUT_VERSION) {
    return def;
  }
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
    raw.dock === 'left' ||
    raw.dock === 'right' ||
    raw.dock === 'top' ||
    raw.dock === 'bottom' ||
    raw.dock === 'floating'
      ? raw.dock
      : def.dock;
  const iconSize: ToolbarIconSize =
    raw.iconSize === 'compact' || raw.iconSize === 'standard' || raw.iconSize === 'large'
      ? raw.iconSize
      : def.iconSize;
  const floatOrientation: ToolbarFloatOrientation =
    raw.floatOrientation === 'horizontal' || raw.floatOrientation === 'vertical'
      ? raw.floatOrientation
      : 'horizontal';
  return {
    id,
    title: def.title,
    visible: typeof raw.visible === 'boolean' ? raw.visible : def.visible,
    collapsed: typeof raw.collapsed === 'boolean' ? raw.collapsed : Boolean(def.collapsed),
    dock,
    columns: raw.columns === 2 ? 2 : 1,
    iconSize,
    showLabels: Boolean(raw.showLabels),
    floatX: typeof raw.floatX === 'number' && Number.isFinite(raw.floatX) ? raw.floatX : def.floatX,
    floatY: typeof raw.floatY === 'number' && Number.isFinite(raw.floatY) ? raw.floatY : def.floatY,
    floatOrientation,
    layoutVersion: TOOLBAR_LAYOUT_VERSION,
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
    const isCoreV2 = parsed.draw?.layoutVersion === TOOLBAR_LAYOUT_VERSION;
    return {
      draw: sanitizeSingleToolbar('draw', parsed.draw, !isCoreV2),
      modify: sanitizeSingleToolbar('modify', parsed.modify, !isCoreV2),
      dimension: sanitizeSingleToolbar('dimension', parsed.dimension, !isCoreV2),
      annotation: sanitizeSingleToolbar('annotation', parsed.annotation, !isCoreV2),
      view: sanitizeSingleToolbar('view', parsed.view, !isCoreV2),
      layers: sanitizeSingleToolbar('layers', parsed.layers, !isCoreV2),
      inquiry: sanitizeSingleToolbar('inquiry', parsed.inquiry, !isCoreV2),
      solid3d: sanitizeSingleToolbar('solid3d', parsed.solid3d, !isCoreV2),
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
    const stamped = {} as WorkspaceToolbarConfig;
    for (const id of ALL_TOOLBAR_IDS) {
      const base = cfg[id] || getDefaultSingleToolbarConfig(id);
      stamped[id] = { ...base, layoutVersion: TOOLBAR_LAYOUT_VERSION };
    }
    window.localStorage.setItem(TOOLBAR_CONFIG_KEY, JSON.stringify(stamped));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to save toolbar layout.',
    };
  }
}

const PANEL_DOCK_CONFIG_KEY = 'cadmaster_panel_dock_v1';

export function getDefaultPanelDockConfig(defaultVisible = true): WorkspacePanelDockConfig {
  return {
    visible: defaultVisible,
    collapsed: false,
    activeTab: 'layers',
    dock: 'right',
    width: 288,
    floatX: 84,
    floatY: 28,
    floatHeight: 460,
  };
}

export function loadPanelDockConfig(defaultVisible = true): WorkspacePanelDockConfig {
  const def = getDefaultPanelDockConfig(defaultVisible);
  try {
    if (typeof window === 'undefined' || !window.localStorage) return def;
    const raw = window.localStorage.getItem(PANEL_DOCK_CONFIG_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<WorkspacePanelDockConfig>;
    const dock: PanelDockSide =
      parsed.dock === 'left' || parsed.dock === 'right' || parsed.dock === 'floating'
        ? parsed.dock
        : def.dock;
    const activeTab: DockingPanelTab =
      parsed.activeTab === 'layers' ||
      parsed.activeTab === 'properties' ||
      parsed.activeTab === 'civil3d' ||
      parsed.activeTab === 'blocks' ||
      parsed.activeTab === 'groups' ||
      parsed.activeTab === 'xrefs' ||
      parsed.activeTab === 'markups' ||
      parsed.activeTab === 'design' ||
      parsed.activeTab === 'explorer'
        ? parsed.activeTab
        : def.activeTab;
    return {
      visible: typeof parsed.visible === 'boolean' ? parsed.visible : def.visible,
      collapsed: typeof parsed.collapsed === 'boolean' ? parsed.collapsed : false,
      activeTab,
      dock,
      width:
        typeof parsed.width === 'number' && Number.isFinite(parsed.width)
          ? Math.max(228, Math.min(460, Math.round(parsed.width)))
          : def.width,
      floatX:
        typeof parsed.floatX === 'number' && Number.isFinite(parsed.floatX)
          ? Math.max(0, Math.round(parsed.floatX))
          : def.floatX,
      floatY:
        typeof parsed.floatY === 'number' && Number.isFinite(parsed.floatY)
          ? Math.max(0, Math.round(parsed.floatY))
          : def.floatY,
      floatHeight:
        typeof parsed.floatHeight === 'number' && Number.isFinite(parsed.floatHeight)
          ? Math.max(280, Math.min(820, Math.round(parsed.floatHeight)))
          : def.floatHeight,
    };
  } catch {
    return def;
  }
}

export function savePanelDockConfig(cfg: WorkspacePanelDockConfig): StorageSaveResult {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ok: false, error: 'Browser localStorage unavailable.' };
    }
    window.localStorage.setItem(PANEL_DOCK_CONFIG_KEY, JSON.stringify(cfg));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to save panel dock layout.',
    };
  }
}

export interface RibbonPanelSizeSpec {
  id: string;
  expandedWidth: number;
  collapsedWidth: number;
}

/**
 * Progressively collapses Ribbon panels from right to left (matching AutoCAD's Ribbon fit behavior)
 * so all panels for the active tab remain on a single horizontal row without wrapping.
 */
export function computeCollapsedRibbonPanelIds(
  panels: readonly RibbonPanelSizeSpec[],
  availableWidth: number
): Set<string> {
  const collapsed = new Set<string>();
  if (panels.length === 0 || availableWidth <= 0) return collapsed;
  let total = panels.reduce((sum, p) => sum + p.expandedWidth, 0);
  for (let i = panels.length - 1; i >= 0 && total > availableWidth; i--) {
    const p = panels[i];
    if (p.collapsedWidth < p.expandedWidth) {
      collapsed.add(p.id);
      total = total - p.expandedWidth + p.collapsedWidth;
    }
  }
  return collapsed;
}

export interface RibbonOverflowLayout {
  collapsedIds: Set<string>;
  overflowIds: Set<string>;
}

/**
 * Fits Ribbon panels on a single horizontal row without wrapping or scrolling:
 * 1) Progressively collapses panels from right to left.
 * 2) If all panels still cannot accommodate horizontally, moves remaining right-side panels
 *    into `overflowIds` behind a right-edge ">>" overflow button.
 */
export function computeRibbonOverflowLayout(
  panels: readonly RibbonPanelSizeSpec[],
  availableWidth: number,
  overflowButtonWidth = 28
): RibbonOverflowLayout {
  const collapsedIds = computeCollapsedRibbonPanelIds(panels, availableWidth);
  const overflowIds = new Set<string>();
  if (panels.length === 0 || availableWidth <= 0) {
    return { collapsedIds, overflowIds };
  }

  let total = panels.reduce(
    (sum, p) => sum + (collapsedIds.has(p.id) ? p.collapsedWidth : p.expandedWidth),
    0
  );
  if (total <= availableWidth) {
    return { collapsedIds, overflowIds };
  }

  const budget = Math.max(40, availableWidth - overflowButtonWidth);
  for (let i = panels.length - 1; i >= 1 && total > budget; i--) {
    const p = panels[i];
    const w = collapsedIds.has(p.id) ? p.collapsedWidth : p.expandedWidth;
    overflowIds.add(p.id);
    collapsedIds.delete(p.id);
    total -= w;
  }

  return { collapsedIds, overflowIds };
}
