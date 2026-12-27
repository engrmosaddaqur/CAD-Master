/**
 * CAD MASTER Studio — Individual Toolbar, Panel & Palette Docking Engine.
 * Supports independent docking to top / bottom / left / right rails or free floating,
 * plus per-item visibility, collapse, size, order, layout presets, and localStorage persistence.
 */

export type StudioDockZone = 'top' | 'bottom' | 'left' | 'right' | 'float';

export type StudioDockItemKind = 'toolbar' | 'panel' | 'palette';

export type StudioDockItemId =
  | 'tb_standard'
  | 'tb_draw'
  | 'tb_modify'
  | 'tb_dimension'
  | 'tb_annotate'
  | 'tb_layers'
  | 'tb_blocks'
  | 'tb_view'
  | 'tb_zoom'
  | 'tb_ucs'
  | 'tb_visual'
  | 'tb_draworder'
  | 'tb_styles'
  | 'tb_layout'
  | 'tb_constraints'
  | 'tb_selection'
  | 'tb_inquiry'
  | 'tb_solid3d'
  | 'tb_engineering'
  | 'tb_dynamic'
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

export type StudioLayoutPresetId = 'default' | 'minimal' | 'engineering' | 'floating';

export interface StudioDockItemMeta {
  id: StudioDockItemId;
  title: string;
  shortTitle: string;
  kind: StudioDockItemKind;
  description: string;
  allowedDocks: StudioDockZone[];
  defaultWidth: number;
  defaultHeight: number;
  minWidth: number;
  minHeight: number;
}

export interface StudioDockItemState {
  visible: boolean;
  dock: StudioDockZone;
  order: number;
  collapsed: boolean;
  floatX: number;
  floatY: number;
  width: number;
  height: number;
  sizeWeight?: number;
  lastDock?: Exclude<StudioDockZone, 'float'>;
  autoHide?: boolean;
  tabGroupId?: string;
  tabOrder?: number;
  isActiveTab?: boolean;
  zIndex: number;
}

export interface StudioDockSlot {
  key: string;
  groupId?: string;
  itemIds: StudioDockItemId[];
  activeId: StudioDockItemId;
  isGroup: boolean;
  order: number;
  sizeWeight: number;
}

export type StudioPanelStripDockSide = 'left' | 'right';
export type StudioPanelStripDockZone = StudioPanelStripDockSide | 'float';

/** Default 11 panels shown in the Panels Strip out of the box. */
export const DEFAULT_PANEL_STRIP_ORDER: StudioDockItemId[] = [
  'panel_properties',
  'panel_layers',
  'panel_blocks',
  'panel_groups',
  'panel_xrefs',
  'panel_textstyle',
  'panel_dimstyle',
  'panel_pointstyle',
  'panel_hatch',
  'panel_drawing_settings',
  'panel_print_manager',
];

/** Optional panels that users can add/remove from the Panels Strip at any time. */
export const OPTIONAL_PANEL_STRIP_IDS: StudioDockItemId[] = [
  'panel_civil_3d',
  'panel_attributes',
  'panel_dynamic_blocks',
  'panel_actions',
  'panel_drawings',
  'panel_platform',
  'panel_command',
];

/** All panels compatible with the Panels Strip (default + optional). */
export const ALL_STRIP_PANEL_IDS: StudioDockItemId[] = [
  ...DEFAULT_PANEL_STRIP_ORDER,
  ...OPTIONAL_PANEL_STRIP_IDS,
];

export const PANEL_STRIP_PRESET_VERSION = 2;

export interface StudioPanelStripState {
  dock: StudioPanelStripDockZone;
  orientation: 'vertical' | 'horizontal';
  floatX: number;
  floatY: number;
  lastDock: StudioPanelStripDockSide;
  panelOrder: StudioDockItemId[];
  stripPresetVersion?: number;
}

export const DEFAULT_PANEL_STRIP_STATE: StudioPanelStripState = {
  dock: 'right',
  orientation: 'vertical',
  floatX: 120,
  floatY: 140,
  lastDock: 'right',
  panelOrder: [...DEFAULT_PANEL_STRIP_ORDER],
  stripPresetVersion: PANEL_STRIP_PRESET_VERSION,
};

export interface StudioDockLayoutState {
  version: 1;
  locked: boolean;
  activePreset: StudioLayoutPresetId;
  leftRailWidth: number;
  rightRailWidth: number;
  topRailHeight: number;
  bottomRailHeight: number;
  panelStrip?: StudioPanelStripState;
  items: Record<StudioDockItemId, StudioDockItemState>;
}

export const STUDIO_DOCK_STORAGE_KEY = 'cadmaster_studio_dock_layout_v1';

export const STUDIO_DOCK_CATALOG: StudioDockItemMeta[] = [
  // Individual Toolbars
  {
    id: 'tb_standard',
    title: 'Standard Tools',
    shortTitle: 'Standard',
    kind: 'toolbar',
    description: 'File, save (.dwg/.cmd), undo/redo, plot, measure, and view tools',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 520,
    defaultHeight: 40,
    minWidth: 220,
    minHeight: 36,
  },
  {
    id: 'tb_draw',
    title: 'Draw Toolbar',
    shortTitle: 'Draw',
    kind: 'toolbar',
    description: 'Lines, polylines, xlines, rectangles, circles, arcs, polygons, ellipses, splines, hatch, and revcloud',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 440,
    defaultHeight: 40,
    minWidth: 160,
    minHeight: 36,
  },
  {
    id: 'tb_modify',
    title: 'Modify Toolbar',
    shortTitle: 'Modify',
    kind: 'toolbar',
    description: 'Move, copy, rotate, scale, mirror, offset, array, trim, extend, fillet, chamfer, break, join, and erase',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 460,
    defaultHeight: 40,
    minWidth: 160,
    minHeight: 36,
  },
  {
    id: 'tb_dimension',
    title: 'Dimension Toolbar',
    shortTitle: 'Dimension',
    kind: 'toolbar',
    description: 'Linear, aligned, angular, radius, diameter, arc length, continue, baseline, ordinate, center mark, and dim styles',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 420,
    defaultHeight: 40,
    minWidth: 160,
    minHeight: 36,
  },
  {
    id: 'tb_annotate',
    title: 'Annotate Toolbar',
    shortTitle: 'Annotate',
    kind: 'toolbar',
    description: 'Single-line/multiline text, leaders, multileaders, tables, fields, hatch, and text/leader styles',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 380,
    defaultHeight: 40,
    minWidth: 160,
    minHeight: 36,
  },
  {
    id: 'tb_layers',
    title: 'Layers & Properties Toolbar',
    shortTitle: 'Layers',
    kind: 'toolbar',
    description: 'Layer manager, isolate, freeze, lock, color, linetype, lineweight, match properties, and groups',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 420,
    defaultHeight: 40,
    minWidth: 160,
    minHeight: 36,
  },
  {
    id: 'tb_blocks',
    title: 'Blocks & References Toolbar',
    shortTitle: 'Blocks',
    kind: 'toolbar',
    description: 'Create/insert blocks, block editor, attributes, burst, xref manager, and PDF/image attach',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 360,
    defaultHeight: 40,
    minWidth: 160,
    minHeight: 36,
  },
  {
    id: 'tb_view',
    title: 'View & Projection Toolbar',
    shortTitle: 'View',
    kind: 'toolbar',
    description: 'Orthographic views (Top/Bottom/Front/Back/Left/Right), Isometric views, 3D Orbit, Camera, Named Views, and Regen',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 480,
    defaultHeight: 40,
    minWidth: 160,
    minHeight: 36,
  },
  {
    id: 'tb_zoom',
    title: 'Zoom & Navigation Toolbar',
    shortTitle: 'Zoom',
    kind: 'toolbar',
    description: 'Pan, Zoom Window, Extents, All, Center, Scale, Object, In, Out, Previous, Next, and Redraw',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 420,
    defaultHeight: 40,
    minWidth: 160,
    minHeight: 36,
  },
  {
    id: 'tb_ucs',
    title: 'Coordinate System (UCS) Toolbar',
    shortTitle: 'UCS',
    kind: 'toolbar',
    description: 'World UCS, Origin pick, Rotate Z ±90°, UCS Manager, UCS Icon visibility/origin, and Geographic Location',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 320,
    defaultHeight: 40,
    minWidth: 160,
    minHeight: 36,
  },
  {
    id: 'tb_visual',
    title: 'Visual Styles Toolbar',
    shortTitle: 'Visual',
    kind: 'toolbar',
    description: '2D/3D Wireframe, Hidden, Conceptual, Realistic, Shaded, Shaded with Edges, X-Ray, Sketchy, Hide, Render, ViewCube & NavBar',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 400,
    defaultHeight: 40,
    minWidth: 160,
    minHeight: 36,
  },
  {
    id: 'tb_draworder',
    title: 'Draw Order Toolbar',
    shortTitle: 'Order',
    kind: 'toolbar',
    description: 'Bring to Front, Send to Back, Above/Under, Text to Front, Hatch to Back, and Wipeout to Back',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 260,
    defaultHeight: 40,
    minWidth: 140,
    minHeight: 36,
  },
  {
    id: 'tb_styles',
    title: 'Styles & Standards Toolbar',
    shortTitle: 'Styles',
    kind: 'toolbar',
    description: 'Text, Dimension, Multileader, Table, Point, Multiline styles, Linetype, Lineweight, Scale List, and Standards',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 420,
    defaultHeight: 40,
    minWidth: 160,
    minHeight: 36,
  },
  {
    id: 'tb_layout',
    title: 'Layouts & Sheets Toolbar',
    shortTitle: 'Layout',
    kind: 'toolbar',
    description: 'New Layout, Page Setup, Model/Paper Space, Viewports, North Arrow, Scale Bar, Legend, and Batch Publish',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 400,
    defaultHeight: 40,
    minWidth: 160,
    minHeight: 36,
  },
  {
    id: 'tb_constraints',
    title: 'Parametric Constraints Toolbar',
    shortTitle: 'Parametric',
    kind: 'toolbar',
    description: 'Parameters, Auto-Constrain, geometric constraints (Parallel/Perp/Tangent/Equal/Fix), and dimensional constraints',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 440,
    defaultHeight: 40,
    minWidth: 160,
    minHeight: 36,
  },
  {
    id: 'tb_selection',
    title: 'Selection Tools Toolbar',
    shortTitle: 'Selection',
    kind: 'toolbar',
    description: 'Select All, Deselect, Invert, Previous, Similar, Fence, WPolygon, CPolygon, Lasso, QSelect, Filter, and Isolate',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 420,
    defaultHeight: 40,
    minWidth: 160,
    minHeight: 36,
  },
  {
    id: 'tb_inquiry',
    title: 'Inquiry & Utilities Toolbar',
    shortTitle: 'Inquiry',
    kind: 'toolbar',
    description: 'Distance, area, radius, angle, ID, calibrate, QuickCalc, Quick Select, isolate, find, purge, and audit',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 420,
    defaultHeight: 40,
    minWidth: 160,
    minHeight: 36,
  },
  {
    id: 'tb_solid3d',
    title: '3D Modeling Toolbar',
    shortTitle: '3D Solid',
    kind: 'toolbar',
    description: '3D primitives, extrude, revolve, sweep, loft, boolean union/subtract/intersect, 3D transforms, and STL/OBJ export',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 440,
    defaultHeight: 40,
    minWidth: 160,
    minHeight: 36,
  },
  {
    id: 'tb_engineering',
    title: 'Engineering Toolbar',
    shortTitle: 'Engineering',
    kind: 'toolbar',
    description: '3D solids, corridor/civil, rail engineering, and sheet tools',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 360,
    defaultHeight: 40,
    minWidth: 160,
    minHeight: 36,
  },
  {
    id: 'tb_dynamic',
    title: 'Dynamic Contextual Toolbar',
    shortTitle: 'Dynamic',
    kind: 'toolbar',
    description: 'Smart contextual toolbar that automatically adapts tools to the selected objects or active command',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 420,
    defaultHeight: 40,
    minWidth: 160,
    minHeight: 36,
  },

  // Individual Panels & Palettes (all support 4-side docking + float)
  {
    id: 'panel_properties',
    title: 'Properties Inspector',
    shortTitle: 'Properties',
    kind: 'panel',
    description: 'Selected object layer, stroke color, lineweight, and transforms',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 276,
    defaultHeight: 360,
    minWidth: 220,
    minHeight: 140,
  },
  {
    id: 'panel_layers',
    title: 'Layers Palette',
    shortTitle: 'Layers',
    kind: 'palette',
    description: 'Manage drawing layers, active layer, visibility, and lock state',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 276,
    defaultHeight: 320,
    minWidth: 220,
    minHeight: 140,
  },
  {
    id: 'panel_blocks',
    title: 'Blocks Library',
    shortTitle: 'Blocks',
    kind: 'palette',
    description: 'Browse, insert, create, and import reusable drawing blocks',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 268,
    defaultHeight: 300,
    minWidth: 210,
    minHeight: 140,
  },
  {
    id: 'panel_actions',
    title: 'Tool Palette',
    shortTitle: 'Tools',
    kind: 'panel',
    description: 'Searchable Draw, Modify, Dimension, Annotation, Hatch, Measure, and Engineering tools',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 248,
    defaultHeight: 340,
    minWidth: 200,
    minHeight: 140,
  },
  {
    id: 'panel_drawings',
    title: 'Project Manager',
    shortTitle: 'Projects',
    kind: 'panel',
    description: 'New/open/save drawings, templates, open tabs, and model/paper sheets',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 248,
    defaultHeight: 220,
    minWidth: 200,
    minHeight: 120,
  },
  {
    id: 'panel_command',
    title: 'Command Console',
    shortTitle: 'Console',
    kind: 'panel',
    description: 'Direct command input, aliases, prompt history, and feedback log',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 520,
    defaultHeight: 112,
    minWidth: 260,
    minHeight: 58,
  },
  {
    id: 'panel_platform',
    title: 'Platform & GIS Tools',
    shortTitle: 'Platform',
    kind: 'palette',
    description: 'Performance, IndexedDB/.cmd v2, CRS/GIS, Spirals, Diff, and Macros',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 260,
    defaultHeight: 280,
    minWidth: 210,
    minHeight: 140,
  },
  {
    id: 'panel_groups',
    title: 'Groups Manager',
    shortTitle: 'Groups',
    kind: 'palette',
    description: 'Create, rename, select, edit membership, toggle selectable, and ungroup entity groups',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 276,
    defaultHeight: 340,
    minWidth: 220,
    minHeight: 140,
  },
  {
    id: 'panel_xrefs',
    title: 'External References (XREFs)',
    shortTitle: 'XREFs',
    kind: 'palette',
    description: 'Attach, reload, unload, fade, scale, rotate, clip, bind, and detach external references',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 284,
    defaultHeight: 360,
    minWidth: 220,
    minHeight: 140,
  },
  {
    id: 'panel_textstyle',
    title: 'Text Style Manager',
    shortTitle: 'Text Style',
    kind: 'palette',
    description: 'Create and edit text styles, fonts, height, width factor, oblique angle, and apply to selection',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 284,
    defaultHeight: 380,
    minWidth: 220,
    minHeight: 160,
  },
  {
    id: 'panel_dimstyle',
    title: 'Dimension Style Manager',
    shortTitle: 'Dim Style',
    kind: 'palette',
    description: 'Manage dimension styles, arrows, text height, precision, units, fit, tolerance, and apply to dims',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 292,
    defaultHeight: 420,
    minWidth: 228,
    minHeight: 160,
  },
  {
    id: 'panel_pointstyle',
    title: 'Point Style (PDMODE)',
    shortTitle: 'Point Style',
    kind: 'palette',
    description: 'Select AutoCAD PDMODE marker glyph, PDSIZE scaling, and manage point entities',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 276,
    defaultHeight: 360,
    minWidth: 220,
    minHeight: 160,
  },
  {
    id: 'panel_hatch',
    title: 'Hatch & Gradient',
    shortTitle: 'Hatch',
    kind: 'palette',
    description: 'Browse hatch patterns, gradients, scale, angle, background fill, transparency, and edit selected hatches',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 288,
    defaultHeight: 420,
    minWidth: 228,
    minHeight: 180,
  },
  {
    id: 'panel_drawing_settings',
    title: 'Drawing Settings',
    shortTitle: 'Settings',
    kind: 'palette',
    description: 'Units, precision, grid, snap, polar, OSNAP modes, limits, LTSCALE, annotation scale, and display',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 288,
    defaultHeight: 420,
    minWidth: 228,
    minHeight: 180,
  },
  {
    id: 'panel_print_manager',
    title: 'Print & Plot Manager',
    shortTitle: 'Print Mgr',
    kind: 'palette',
    description: 'Manage layouts, page setups, CTB/STB plot styles, vector PDF export, and batch plot books',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 288,
    defaultHeight: 420,
    minWidth: 228,
    minHeight: 180,
  },
  {
    id: 'panel_civil_3d',
    title: '3D Engineering',
    shortTitle: '3D Eng',
    kind: 'palette',
    description: 'Alignment design, profile design, 3D COGO points, surface design, automatic labels, and corridors',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 312,
    defaultHeight: 460,
    minWidth: 248,
    minHeight: 200,
  },
  {
    id: 'panel_attributes',
    title: 'Block Attributes',
    shortTitle: 'Attributes',
    kind: 'palette',
    description: 'Create ATTDEF tags, edit block attribute values live, run ATTSYNC, and export schedules',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 288,
    defaultHeight: 390,
    minWidth: 228,
    minHeight: 160,
  },
  {
    id: 'panel_dynamic_blocks',
    title: 'Dynamic Blocks',
    shortTitle: 'Dyn Blocks',
    kind: 'palette',
    description: 'Configure visibility states, flip, linear stretch, lookup parameters, and insert dynamic blocks',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 292,
    defaultHeight: 400,
    minWidth: 228,
    minHeight: 160,
  },
];

export const ALL_STUDIO_DOCK_IDS: StudioDockItemId[] = STUDIO_DOCK_CATALOG.map((m) => m.id);

export const STUDIO_DOCK_META_MAP: Record<StudioDockItemId, StudioDockItemMeta> =
  STUDIO_DOCK_CATALOG.reduce((acc, item) => {
    acc[item.id] = item;
    return acc;
  }, {} as Record<StudioDockItemId, StudioDockItemMeta>);

export function createDefaultDockLayout(preset: StudioLayoutPresetId = 'default'): StudioDockLayoutState {
  const baseItems: Record<StudioDockItemId, StudioDockItemState> = {
    tb_standard: {
      visible: true,
      dock: 'top',
      order: 0,
      collapsed: false,
      floatX: 24,
      floatY: 96,
      width: 520,
      height: 40,
      zIndex: 20,
    },
    tb_draw: {
      visible: true,
      dock: 'left',
      order: 0,
      collapsed: false,
      floatX: 24,
      floatY: 148,
      width: 420,
      height: 42,
      zIndex: 21,
    },
    tb_modify: {
      visible: true,
      dock: 'left',
      order: 1,
      collapsed: false,
      floatX: 24,
      floatY: 204,
      width: 440,
      height: 42,
      zIndex: 22,
    },
    tb_dimension: {
      visible: true,
      dock: 'top',
      order: 1,
      collapsed: false,
      floatX: 24,
      floatY: 260,
      width: 420,
      height: 42,
      zIndex: 23,
    },
    tb_annotate: {
      visible: false,
      dock: 'top',
      order: 3,
      collapsed: false,
      floatX: 24,
      floatY: 316,
      width: 360,
      height: 42,
      zIndex: 24,
    },
    tb_layers: {
      visible: false,
      dock: 'top',
      order: 4,
      collapsed: false,
      floatX: 24,
      floatY: 372,
      width: 420,
      height: 42,
      zIndex: 25,
    },
    tb_blocks: {
      visible: false,
      dock: 'top',
      order: 5,
      collapsed: false,
      floatX: 24,
      floatY: 428,
      width: 360,
      height: 42,
      zIndex: 26,
    },
    tb_view: {
      visible: false,
      dock: 'right',
      order: 0,
      collapsed: false,
      floatX: 460,
      floatY: 148,
      width: 480,
      height: 42,
      zIndex: 27,
    },
    tb_zoom: {
      visible: false,
      dock: 'right',
      order: 1,
      collapsed: false,
      floatX: 460,
      floatY: 196,
      width: 420,
      height: 42,
      zIndex: 27,
    },
    tb_ucs: {
      visible: false,
      dock: 'top',
      order: 7,
      collapsed: false,
      floatX: 460,
      floatY: 244,
      width: 320,
      height: 42,
      zIndex: 27,
    },
    tb_visual: {
      visible: false,
      dock: 'top',
      order: 8,
      collapsed: false,
      floatX: 460,
      floatY: 292,
      width: 400,
      height: 42,
      zIndex: 27,
    },
    tb_draworder: {
      visible: false,
      dock: 'left',
      order: 3,
      collapsed: false,
      floatX: 120,
      floatY: 320,
      width: 260,
      height: 42,
      zIndex: 27,
    },
    tb_styles: {
      visible: false,
      dock: 'top',
      order: 9,
      collapsed: false,
      floatX: 120,
      floatY: 368,
      width: 420,
      height: 42,
      zIndex: 27,
    },
    tb_layout: {
      visible: false,
      dock: 'bottom',
      order: 2,
      collapsed: false,
      floatX: 120,
      floatY: 416,
      width: 400,
      height: 42,
      zIndex: 27,
    },
    tb_constraints: {
      visible: false,
      dock: 'top',
      order: 10,
      collapsed: false,
      floatX: 120,
      floatY: 464,
      width: 440,
      height: 42,
      zIndex: 27,
    },
    tb_selection: {
      visible: false,
      dock: 'bottom',
      order: 3,
      collapsed: false,
      floatX: 120,
      floatY: 512,
      width: 420,
      height: 42,
      zIndex: 27,
    },
    tb_inquiry: {
      visible: false,
      dock: 'bottom',
      order: 1,
      collapsed: false,
      floatX: 460,
      floatY: 204,
      width: 400,
      height: 42,
      zIndex: 28,
    },
    tb_solid3d: {
      visible: false,
      dock: 'left',
      order: 2,
      collapsed: false,
      floatX: 460,
      floatY: 260,
      width: 420,
      height: 42,
      zIndex: 29,
    },
    tb_engineering: {
      visible: false,
      dock: 'top',
      order: 6,
      collapsed: false,
      floatX: 460,
      floatY: 316,
      width: 360,
      height: 42,
      zIndex: 29,
    },
    tb_dynamic: {
      visible: true,
      dock: 'top',
      order: 2,
      collapsed: false,
      floatX: 24,
      floatY: 96,
      width: 420,
      height: 42,
      zIndex: 29,
    },
    panel_properties: {
      visible: true,
      dock: 'right',
      order: 0,
      collapsed: false,
      floatX: 820,
      floatY: 120,
      width: 268,
      height: 360,
      tabGroupId: 'grp_right_inspector',
      tabOrder: 0,
      isActiveTab: true,
      zIndex: 30,
    },
    panel_layers: {
      visible: true,
      dock: 'right',
      order: 1,
      collapsed: false,
      floatX: 820,
      floatY: 120,
      width: 268,
      height: 360,
      tabGroupId: 'grp_right_inspector',
      tabOrder: 1,
      isActiveTab: false,
      zIndex: 31,
    },
    panel_blocks: {
      visible: false,
      dock: 'right',
      order: 2,
      collapsed: false,
      floatX: 780,
      floatY: 200,
      width: 268,
      height: 290,
      zIndex: 32,
    },
    panel_actions: {
      visible: true,
      dock: 'left',
      order: 1,
      collapsed: false,
      floatX: 750,
      floatY: 220,
      width: 244,
      height: 340,
      zIndex: 33,
    },
    panel_drawings: {
      visible: true,
      dock: 'left',
      order: 0,
      collapsed: false,
      floatX: 84,
      floatY: 120,
      width: 244,
      height: 220,
      zIndex: 34,
    },
    panel_command: {
      visible: true,
      dock: 'bottom',
      order: 0,
      collapsed: false,
      floatX: 240,
      floatY: 500,
      width: 560,
      height: 112,
      zIndex: 35,
    },
    panel_platform: {
      visible: false,
      dock: 'right',
      order: 4,
      collapsed: false,
      floatX: 710,
      floatY: 180,
      width: 264,
      height: 290,
      zIndex: 36,
    },
    panel_groups: {
      visible: true,
      dock: 'right',
      order: 5,
      collapsed: false,
      floatX: 740,
      floatY: 160,
      width: 276,
      height: 340,
      autoHide: true,
      zIndex: 37,
    },
    panel_xrefs: {
      visible: true,
      dock: 'right',
      order: 6,
      collapsed: false,
      floatX: 740,
      floatY: 160,
      width: 284,
      height: 360,
      autoHide: true,
      zIndex: 38,
    },
    panel_textstyle: {
      visible: true,
      dock: 'right',
      order: 7,
      collapsed: false,
      floatX: 740,
      floatY: 160,
      width: 284,
      height: 380,
      autoHide: true,
      zIndex: 39,
    },
    panel_dimstyle: {
      visible: true,
      dock: 'right',
      order: 8,
      collapsed: false,
      floatX: 740,
      floatY: 160,
      width: 292,
      height: 420,
      autoHide: true,
      zIndex: 40,
    },
    panel_pointstyle: {
      visible: true,
      dock: 'right',
      order: 9,
      collapsed: false,
      floatX: 740,
      floatY: 160,
      width: 276,
      height: 360,
      autoHide: true,
      zIndex: 41,
    },
    panel_hatch: {
      visible: true,
      dock: 'right',
      order: 10,
      collapsed: false,
      floatX: 740,
      floatY: 160,
      width: 288,
      height: 420,
      autoHide: true,
      zIndex: 42,
    },
    panel_drawing_settings: {
      visible: true,
      dock: 'right',
      order: 11,
      collapsed: false,
      floatX: 740,
      floatY: 160,
      width: 288,
      height: 420,
      autoHide: true,
      zIndex: 43,
    },
    panel_print_manager: {
      visible: true,
      dock: 'right',
      order: 12,
      collapsed: false,
      floatX: 740,
      floatY: 160,
      width: 288,
      height: 420,
      autoHide: true,
      zIndex: 44,
    },
    panel_civil_3d: {
      visible: true,
      dock: 'right',
      order: 13,
      collapsed: false,
      floatX: 720,
      floatY: 140,
      width: 312,
      height: 460,
      autoHide: true,
      zIndex: 45,
    },
    panel_attributes: {
      visible: true,
      dock: 'right',
      order: 14,
      collapsed: false,
      floatX: 740,
      floatY: 160,
      width: 288,
      height: 390,
      autoHide: true,
      zIndex: 46,
    },
    panel_dynamic_blocks: {
      visible: true,
      dock: 'right',
      order: 15,
      collapsed: false,
      floatX: 740,
      floatY: 160,
      width: 292,
      height: 400,
      autoHide: true,
      zIndex: 47,
    },
  };

  if (preset === 'minimal') {
    baseItems.tb_draw.visible = false;
    baseItems.tb_modify.visible = false;
    baseItems.tb_dimension.visible = false;
    baseItems.tb_annotate.visible = false;
    baseItems.tb_layers.visible = false;
    baseItems.tb_blocks.visible = false;
    baseItems.tb_view.visible = false;
    baseItems.tb_zoom.visible = false;
    baseItems.tb_ucs.visible = false;
    baseItems.tb_visual.visible = false;
    baseItems.tb_draworder.visible = false;
    baseItems.tb_styles.visible = false;
    baseItems.tb_layout.visible = false;
    baseItems.tb_constraints.visible = false;
    baseItems.tb_selection.visible = false;
    baseItems.tb_inquiry.visible = false;
    baseItems.tb_solid3d.visible = false;
    baseItems.tb_engineering.visible = false;
    baseItems.tb_dynamic.visible = true;
    baseItems.panel_properties.visible = false;
    baseItems.panel_layers.visible = false;
    baseItems.panel_blocks.visible = false;
    baseItems.panel_actions.visible = false;
    baseItems.panel_drawings.visible = false;
    baseItems.panel_platform.visible = false;
    baseItems.panel_command.visible = true;
    baseItems.panel_command.collapsed = true;
  } else if (preset === 'engineering') {
    baseItems.tb_engineering.visible = true;
    baseItems.tb_engineering.dock = 'top';
    baseItems.tb_engineering.order = 3;
    baseItems.tb_layers.visible = true;
    baseItems.tb_layers.dock = 'top';
    baseItems.tb_layers.order = 4;
    baseItems.tb_solid3d.visible = true;
    baseItems.tb_solid3d.dock = 'left';
    baseItems.tb_solid3d.order = 2;
    baseItems.panel_actions.visible = true;
    baseItems.panel_actions.dock = 'right';
    baseItems.panel_actions.order = 0;
    baseItems.panel_properties.visible = true;
    baseItems.panel_properties.order = 1;
    baseItems.panel_layers.visible = true;
    baseItems.panel_layers.order = 2;
    baseItems.panel_platform.visible = true;
    baseItems.panel_platform.dock = 'left';
    baseItems.panel_platform.order = 2;
    baseItems.panel_drawings.visible = false;
  } else if (preset === 'floating') {
    baseItems.tb_standard.dock = 'top';
    baseItems.tb_standard.visible = true;
    baseItems.tb_dynamic.dock = 'top';
    baseItems.tb_dynamic.visible = true;
    baseItems.tb_draw.dock = 'float';
    baseItems.tb_draw.visible = true;
    baseItems.tb_draw.floatX = 20;
    baseItems.tb_draw.floatY = 18;
    baseItems.tb_modify.dock = 'float';
    baseItems.tb_modify.visible = true;
    baseItems.tb_modify.floatX = 20;
    baseItems.tb_modify.floatY = 74;
    baseItems.tb_dimension.dock = 'float';
    baseItems.tb_dimension.visible = true;
    baseItems.tb_dimension.floatX = 20;
    baseItems.tb_dimension.floatY = 130;
    baseItems.tb_annotate.dock = 'float';
    baseItems.tb_annotate.visible = true;
    baseItems.tb_annotate.floatX = 20;
    baseItems.tb_annotate.floatY = 186;
    baseItems.panel_properties.dock = 'float';
    baseItems.panel_properties.visible = true;
    baseItems.panel_properties.floatX = 760;
    baseItems.panel_properties.floatY = 18;
    baseItems.panel_properties.tabGroupId = undefined;
    baseItems.panel_properties.tabOrder = undefined;
    baseItems.panel_properties.isActiveTab = undefined;
    baseItems.panel_layers.dock = 'float';
    baseItems.panel_layers.visible = true;
    baseItems.panel_layers.floatX = 760;
    baseItems.panel_layers.floatY = 394;
    baseItems.panel_layers.tabGroupId = undefined;
    baseItems.panel_layers.tabOrder = undefined;
    baseItems.panel_layers.isActiveTab = undefined;
    baseItems.panel_command.dock = 'bottom';
    baseItems.panel_command.visible = true;
  }

  return {
    version: 1,
    locked: false,
    activePreset: preset,
    leftRailWidth: 260,
    rightRailWidth: 276,
    topRailHeight: 132,
    bottomRailHeight: 112,
    panelStrip: { ...DEFAULT_PANEL_STRIP_STATE },
    items: baseItems,
  };
}

export function clampFloatingBounds(
  x: number,
  y: number,
  width: number,
  height: number,
  viewportW: number,
  viewportH: number
): { x: number; y: number } {
  const safeW = Math.max(240, viewportW);
  const safeH = Math.max(200, viewportH);
  const maxX = Math.max(8, safeW - Math.min(width, safeW - 16) - 8);
  const maxY = Math.max(8, safeH - Math.min(Math.max(40, height), safeH - 16) - 8);
  return {
    x: Math.round(Math.max(8, Math.min(maxX, x))),
    y: Math.round(Math.max(8, Math.min(maxY, y))),
  };
}

export function sanitizePanelStripState(raw?: Partial<StudioPanelStripState> | null): StudioPanelStripState {
  if (!raw || typeof raw !== 'object') {
    return {
      ...DEFAULT_PANEL_STRIP_STATE,
      panelOrder: [...DEFAULT_PANEL_STRIP_ORDER],
      stripPresetVersion: PANEL_STRIP_PRESET_VERSION,
    };
  }
  const rawDock = raw.dock as string | undefined;
  const dock: StudioPanelStripDockZone =
    rawDock === 'left' || rawDock === 'right' || rawDock === 'float' ? rawDock : 'right';
  const rawLast = raw.lastDock as string | undefined;
  const lastDock: StudioPanelStripDockSide =
    dock !== 'float'
      ? dock
      : rawLast === 'left' || rawLast === 'right'
        ? rawLast
        : 'right';
  const orientation: 'vertical' | 'horizontal' =
    raw.orientation === 'horizontal' || raw.orientation === 'vertical'
      ? raw.orientation
      : 'vertical';
  const floatX =
    typeof raw.floatX === 'number' && Number.isFinite(raw.floatX)
      ? Math.max(0, Math.round(raw.floatX))
      : DEFAULT_PANEL_STRIP_STATE.floatX;
  const floatY =
    typeof raw.floatY === 'number' && Number.isFinite(raw.floatY)
      ? Math.max(0, Math.round(raw.floatY))
      : DEFAULT_PANEL_STRIP_STATE.floatY;

  const allowedPanelSet = new Set<StudioDockItemId>(ALL_STRIP_PANEL_IDS);
  const rawVersion = typeof raw.stripPresetVersion === 'number' ? raw.stripPresetVersion : 1;
  let panelOrder: StudioDockItemId[];
  if (rawVersion >= PANEL_STRIP_PRESET_VERSION && Array.isArray(raw.panelOrder)) {
    const seen = new Set<StudioDockItemId>();
    panelOrder = [];
    for (const candidate of raw.panelOrder) {
      if (
        typeof candidate === 'string' &&
        allowedPanelSet.has(candidate as StudioDockItemId) &&
        !seen.has(candidate as StudioDockItemId)
      ) {
        seen.add(candidate as StudioDockItemId);
        panelOrder.push(candidate as StudioDockItemId);
      }
    }
  } else {
    panelOrder = [...DEFAULT_PANEL_STRIP_ORDER];
  }

  return {
    dock,
    orientation,
    floatX,
    floatY,
    lastDock,
    panelOrder,
    stripPresetVersion: PANEL_STRIP_PRESET_VERSION,
  };
}

export function getPanelStripState(layout: StudioDockLayoutState): StudioPanelStripState {
  return sanitizePanelStripState(layout.panelStrip);
}

/**
 * Resolves which horizontal side ('left' | 'right') linked panels expand & collapse on.
 */
export function getPanelStripLinkedSide(strip: StudioPanelStripState): StudioPanelStripDockSide {
  if (strip.dock === 'left' || strip.dock === 'right') return strip.dock;
  return strip.lastDock === 'left' ? 'left' : 'right';
}

export function getPanelStripOrientation(strip: StudioPanelStripState): 'vertical' | 'horizontal' {
  if (strip.dock === 'left' || strip.dock === 'right') return 'vertical';
  return strip.orientation;
}

export function clampPanelStripScreenPos(
  x: number,
  y: number,
  orientation: 'vertical' | 'horizontal',
  viewportW: number,
  viewportH: number,
  stripW?: number,
  stripH?: number
): { x: number; y: number } {
  const safeVW = Math.max(240, viewportW);
  const safeVH = Math.max(200, viewportH);
  const estW = stripW && stripW > 0 ? stripW : orientation === 'horizontal' ? 336 : 44;
  const estH = stripH && stripH > 0 ? stripH : orientation === 'horizontal' ? 44 : 336;
  const margin = 4;
  const maxX = Math.max(margin, safeVW - Math.min(estW, safeVW - margin * 2) - margin);
  const maxY = Math.max(margin, safeVH - Math.min(estH, safeVH - margin * 2) - margin);
  return {
    x: Math.round(Math.max(margin, Math.min(maxX, x))),
    y: Math.round(Math.max(margin, Math.min(maxY, y))),
  };
}

export function updatePanelStripState(
  layout: StudioDockLayoutState,
  patch: Partial<StudioPanelStripState>
): StudioDockLayoutState {
  const cur = getPanelStripState(layout);
  const rawNextDock = (patch.dock ?? cur.dock) as string;
  const nextDock: StudioPanelStripDockZone =
    rawNextDock === 'left' || rawNextDock === 'right' || rawNextDock === 'float'
      ? rawNextDock
      : cur.dock;
  const nextLastDock: StudioPanelStripDockSide =
    nextDock !== 'float'
      ? nextDock
      : patch.lastDock === 'left' || patch.lastDock === 'right'
        ? patch.lastDock
        : cur.dock !== 'float'
          ? cur.dock
          : cur.lastDock;
  const next = sanitizePanelStripState({
    ...cur,
    ...patch,
    dock: nextDock,
    lastDock: nextLastDock,
    panelOrder: patch.panelOrder !== undefined ? patch.panelOrder : cur.panelOrder,
    stripPresetVersion: PANEL_STRIP_PRESET_VERSION,
  });
  return {
    ...layout,
    panelStrip: next,
  };
}

export function togglePanelStripFloat(
  layout: StudioDockLayoutState,
  floatPos?: { x: number; y: number }
): StudioDockLayoutState {
  const cur = getPanelStripState(layout);
  if (cur.dock === 'float') {
    return updatePanelStripState(layout, { dock: cur.lastDock || 'right' });
  }
  return updatePanelStripState(layout, {
    dock: 'float',
    lastDock: cur.dock,
    orientation: 'vertical',
    floatX: floatPos ? floatPos.x : cur.floatX,
    floatY: floatPos ? floatPos.y : cur.floatY,
  });
}

export function togglePanelStripOrientation(layout: StudioDockLayoutState): StudioDockLayoutState {
  const cur = getPanelStripState(layout);
  const nextOrientation: 'vertical' | 'horizontal' =
    cur.orientation === 'horizontal' ? 'vertical' : 'horizontal';
  return updatePanelStripState(layout, { orientation: nextOrientation });
}

export function reorderPanelStripItem(
  layout: StudioDockLayoutState,
  draggedId: StudioDockItemId,
  targetIndex: number
): StudioDockLayoutState {
  const strip = getPanelStripState(layout);
  const idx = strip.panelOrder.indexOf(draggedId);
  if (idx < 0) return layout;
  const without = strip.panelOrder.filter((id) => id !== draggedId);
  const safeIdx = Math.max(0, Math.min(without.length, Math.round(targetIndex)));
  const nextOrder = [...without.slice(0, safeIdx), draggedId, ...without.slice(safeIdx)];
  return updatePanelStripState(layout, { panelOrder: nextOrder });
}

export function addPanelToStrip(
  layout: StudioDockLayoutState,
  panelId: StudioDockItemId,
  insertIndex?: number
): StudioDockLayoutState {
  if (!ALL_STRIP_PANEL_IDS.includes(panelId)) return layout;
  const strip = getPanelStripState(layout);
  if (strip.panelOrder.includes(panelId)) return layout;
  const safeIdx =
    insertIndex !== undefined && Number.isFinite(insertIndex)
      ? Math.max(0, Math.min(strip.panelOrder.length, Math.round(insertIndex)))
      : strip.panelOrder.length;
  const nextOrder = [
    ...strip.panelOrder.slice(0, safeIdx),
    panelId,
    ...strip.panelOrder.slice(safeIdx),
  ];
  return updatePanelStripState(layout, { panelOrder: nextOrder });
}

export function removePanelFromStrip(
  layout: StudioDockLayoutState,
  panelId: StudioDockItemId
): StudioDockLayoutState {
  const strip = getPanelStripState(layout);
  if (!strip.panelOrder.includes(panelId)) return layout;
  const nextOrder = strip.panelOrder.filter((id) => id !== panelId);
  return updatePanelStripState(layout, { panelOrder: nextOrder });
}

export function resetPanelStripOrder(layout: StudioDockLayoutState): StudioDockLayoutState {
  return updatePanelStripState(layout, { panelOrder: [...DEFAULT_PANEL_STRIP_ORDER] });
}

export function getMaxZIndex(layout: StudioDockLayoutState): number {
  let max = 20;
  for (const id of ALL_STUDIO_DOCK_IDS) {
    const z = layout.items[id]?.zIndex ?? 20;
    if (z > max) max = z;
  }
  return max;
}

export function bringItemToFront(
  layout: StudioDockLayoutState,
  id: StudioDockItemId
): StudioDockLayoutState {
  const max = getMaxZIndex(layout);
  if ((layout.items[id]?.zIndex ?? 0) === max) return layout;
  return {
    ...layout,
    items: {
      ...layout.items,
      [id]: {
        ...layout.items[id],
        zIndex: max + 1,
      },
    },
  };
}

function cleanupSingletonTabGroups(
  items: Record<StudioDockItemId, StudioDockItemState>
): Record<StudioDockItemId, StudioDockItemState> {
  const counts = new Map<string, StudioDockItemId[]>();
  for (const id of ALL_STUDIO_DOCK_IDS) {
    const item = items[id];
    if (!item || !item.visible || item.autoHide || !item.tabGroupId) continue;
    const key = `${item.dock}::${item.tabGroupId}`;
    const list = counts.get(key) || [];
    list.push(id);
    counts.set(key, list);
  }
  const next = { ...items };
  for (const [, memberIds] of counts.entries()) {
    if (memberIds.length === 1) {
      const only = memberIds[0];
      next[only] = {
        ...next[only],
        tabGroupId: undefined,
        tabOrder: undefined,
        isActiveTab: undefined,
      };
    } else if (memberIds.length > 1) {
      const sorted = [...memberIds].sort(
        (a, b) => (next[a].tabOrder ?? next[a].order ?? 0) - (next[b].tabOrder ?? next[b].order ?? 0)
      );
      const hasActive = sorted.some((id) => next[id].isActiveTab);
      sorted.forEach((id, idx) => {
        next[id] = {
          ...next[id],
          tabOrder: idx,
          isActiveTab: hasActive ? Boolean(next[id].isActiveTab) : idx === 0,
        };
      });
    }
  }
  return next;
}

export function getActiveTabId(
  layout: StudioDockLayoutState,
  itemIds: StudioDockItemId[]
): StudioDockItemId {
  const active = itemIds.find((id) => layout.items[id]?.isActiveTab);
  return active || itemIds[0];
}

export function toggleDockItemVisibility(
  layout: StudioDockLayoutState,
  id: StudioDockItemId
): StudioDockLayoutState {
  const item = layout.items[id];
  const nextVisible = !item.visible;
  const max = getMaxZIndex(layout);
  let nextItems: Record<StudioDockItemId, StudioDockItemState> = {
    ...layout.items,
    [id]: {
      ...item,
      visible: nextVisible,
      collapsed: nextVisible ? false : item.collapsed,
      ...(nextVisible && item.tabGroupId ? { isActiveTab: true } : {}),
      ...(!nextVisible ? { tabGroupId: undefined, tabOrder: undefined, isActiveTab: undefined } : {}),
      zIndex: nextVisible ? max + 1 : item.zIndex,
    },
  };
  if (nextVisible && item.tabGroupId) {
    for (const otherId of ALL_STUDIO_DOCK_IDS) {
      if (otherId !== id && nextItems[otherId].tabGroupId === item.tabGroupId) {
        nextItems[otherId] = { ...nextItems[otherId], isActiveTab: false };
      }
    }
  }
  nextItems = cleanupSingletonTabGroups(nextItems);
  return {
    ...layout,
    items: nextItems,
  };
}

/**
 * Bulk-applies toolbar visibility presets without touching panel states or positions.
 */
export function setToolbarsVisibility(
  layout: StudioDockLayoutState,
  visibleIds: StudioDockItemId[]
): StudioDockLayoutState {
  const showSet = new Set(visibleIds);
  const nextItems = { ...layout.items };
  for (const meta of STUDIO_DOCK_CATALOG) {
    if (meta.kind !== 'toolbar') continue;
    const prev = nextItems[meta.id];
    const nextVisible = showSet.has(meta.id);
    nextItems[meta.id] = {
      ...prev,
      visible: nextVisible,
      collapsed: nextVisible ? false : prev.collapsed,
    };
  }
  return { ...layout, items: nextItems };
}

export function moveDockItem(
  layout: StudioDockLayoutState,
  id: StudioDockItemId,
  targetDock: StudioDockZone,
  floatPos?: { x: number; y: number },
  insertIndex?: number
): StudioDockLayoutState {
  const meta = STUDIO_DOCK_META_MAP[id];
  if (!meta.allowedDocks.includes(targetDock)) {
    return layout;
  }
  const current = layout.items[id];
  const maxZ = getMaxZIndex(layout);
  const nextLastDock: Exclude<StudioDockZone, 'float'> | undefined =
    targetDock !== 'float'
      ? targetDock
      : current.dock !== 'float'
        ? current.dock
        : current.lastDock;

  let nextItems: Record<StudioDockItemId, StudioDockItemState> = {
    ...layout.items,
    [id]: {
      ...current,
      visible: true,
      dock: targetDock,
      collapsed: false,
      autoHide: targetDock === 'float' ? false : current.autoHide,
      tabGroupId: undefined,
      tabOrder: undefined,
      isActiveTab: undefined,
      lastDock: nextLastDock,
      floatX: floatPos ? Math.round(floatPos.x) : current.floatX,
      floatY: floatPos ? Math.round(floatPos.y) : current.floatY,
      zIndex: maxZ + 1,
    },
  };

  if (targetDock !== 'float') {
    const movedKind = STUDIO_DOCK_META_MAP[id].kind;
    const isMovingToolbar = movedKind === 'toolbar';
    const siblings = ALL_STUDIO_DOCK_IDS.filter((otherId) => {
      if (otherId === id) return false;
      const other = nextItems[otherId];
      if (!other || !other.visible || other.dock !== targetDock) return false;
      if (isMovingToolbar) {
        return STUDIO_DOCK_META_MAP[otherId].kind === 'toolbar';
      }
      return STUDIO_DOCK_META_MAP[otherId].kind !== 'toolbar' && !other.autoHide;
    }).sort((a, b) => (nextItems[a].order ?? 0) - (nextItems[b].order ?? 0));

    const safeIdx =
      insertIndex !== undefined && Number.isFinite(insertIndex)
        ? Math.max(0, Math.min(siblings.length, Math.round(insertIndex)))
        : siblings.length;
    const ordered = [...siblings.slice(0, safeIdx), id, ...siblings.slice(safeIdx)];
    ordered.forEach((sid, idx) => {
      nextItems[sid] = { ...nextItems[sid], order: idx };
    });
  }

  nextItems = cleanupSingletonTabGroups(nextItems);

  return {
    ...layout,
    items: nextItems,
  };
}

/**
 * Group a panel/palette as a tab inside another panel/palette's container (docked or floating).
 */
export function groupPanelAsTab(
  layout: StudioDockLayoutState,
  draggedId: StudioDockItemId,
  targetId: StudioDockItemId,
  insertTabIndex?: number
): StudioDockLayoutState {
  if (draggedId === targetId) return layout;
  const draggedMeta = STUDIO_DOCK_META_MAP[draggedId];
  const targetMeta = STUDIO_DOCK_META_MAP[targetId];
  if (draggedMeta.kind === 'toolbar' || targetMeta.kind === 'toolbar') return layout;

  const target = layout.items[targetId];
  const dragged = layout.items[draggedId];
  const maxZ = getMaxZIndex(layout);
  const groupId = target.tabGroupId || `tabgrp_${targetId}`;
  const isTargetFloat = target.dock === 'float';

  const existingMembers = ALL_STUDIO_DOCK_IDS.filter(
    (id) =>
      id !== draggedId &&
      layout.items[id].visible &&
      !layout.items[id].autoHide &&
      layout.items[id].dock === target.dock &&
      (layout.items[id].tabGroupId === groupId || id === targetId)
  ).sort(
    (a, b) =>
      (layout.items[a].tabOrder ?? layout.items[a].order ?? 0) -
      (layout.items[b].tabOrder ?? layout.items[b].order ?? 0)
  );

  const safeIdx =
    insertTabIndex !== undefined && Number.isFinite(insertTabIndex)
      ? Math.max(0, Math.min(existingMembers.length, Math.round(insertTabIndex)))
      : existingMembers.length;

  const newOrder = [...existingMembers.slice(0, safeIdx), draggedId, ...existingMembers.slice(safeIdx)];
  const baseOrder = Math.min(...existingMembers.map((id) => layout.items[id].order ?? 0));

  let nextItems: Record<StudioDockItemId, StudioDockItemState> = { ...layout.items };
  newOrder.forEach((id, idx) => {
    const prev = nextItems[id];
    const isDragged = id === draggedId;
    nextItems[id] = {
      ...prev,
      visible: true,
      dock: target.dock,
      autoHide: false,
      collapsed: target.collapsed,
      lastDock: target.dock !== 'float' ? target.dock : prev.lastDock || (dragged.dock !== 'float' ? dragged.dock : undefined),
      tabGroupId: groupId,
      tabOrder: idx,
      isActiveTab: isDragged,
      order: baseOrder,
      sizeWeight: target.sizeWeight ?? prev.sizeWeight ?? 1,
      ...(isTargetFloat
        ? {
            floatX: target.floatX,
            floatY: target.floatY,
            width: Math.max(target.width, draggedMeta.minWidth),
            height: Math.max(target.height, draggedMeta.minHeight),
            zIndex: maxZ + 1,
          }
        : {}),
    };
  });

  nextItems = cleanupSingletonTabGroups(nextItems);
  return {
    ...layout,
    items: nextItems,
  };
}

/**
 * Reorder tabs within an existing tab group.
 */
export function reorderTabInGroup(
  layout: StudioDockLayoutState,
  draggedId: StudioDockItemId,
  groupId: string,
  targetIndex: number
): StudioDockLayoutState {
  const members = ALL_STUDIO_DOCK_IDS.filter(
    (id) =>
      layout.items[id].visible &&
      !layout.items[id].autoHide &&
      layout.items[id].tabGroupId === groupId &&
      layout.items[id].dock === layout.items[draggedId].dock
  ).sort(
    (a, b) =>
      (layout.items[a].tabOrder ?? layout.items[a].order ?? 0) -
      (layout.items[b].tabOrder ?? layout.items[b].order ?? 0)
  );
  if (!members.includes(draggedId) || members.length < 2) return layout;

  const without = members.filter((id) => id !== draggedId);
  const safeIdx = Math.max(0, Math.min(without.length, Math.round(targetIndex)));
  const reordered = [...without.slice(0, safeIdx), draggedId, ...without.slice(safeIdx)];

  const nextItems = { ...layout.items };
  reordered.forEach((id, idx) => {
    nextItems[id] = {
      ...nextItems[id],
      tabOrder: idx,
      isActiveTab: id === draggedId,
    };
  });
  return { ...layout, items: nextItems };
}

/**
 * Detach a single tab from its group and dock or float it independently.
 */
export function detachTabFromGroup(
  layout: StudioDockLayoutState,
  tabId: StudioDockItemId,
  targetDock: StudioDockZone,
  floatPos?: { x: number; y: number },
  insertIndex?: number
): StudioDockLayoutState {
  return moveDockItem(layout, tabId, targetDock, floatPos, insertIndex);
}

/**
 * Switch the active visible tab inside a tabbed panel group (and bring floating groups forward).
 */
export function setActiveTabInGroup(
  layout: StudioDockLayoutState,
  groupId: string,
  tabId: StudioDockItemId
): StudioDockLayoutState {
  const target = layout.items[tabId];
  if (!target || target.tabGroupId !== groupId) return layout;
  const maxZ = getMaxZIndex(layout);
  const nextItems = { ...layout.items };
  for (const id of ALL_STUDIO_DOCK_IDS) {
    const it = nextItems[id];
    if (it.tabGroupId === groupId && it.dock === target.dock) {
      nextItems[id] = {
        ...it,
        isActiveTab: id === tabId,
        ...(target.dock === 'float' ? { zIndex: maxZ + 1 } : {}),
      };
    }
  }
  return { ...layout, items: nextItems };
}

/**
 * Move an entire tab group together to a new dock zone or floating coordinates.
 */
export function moveDockGroup(
  layout: StudioDockLayoutState,
  itemIds: StudioDockItemId[],
  targetDock: StudioDockZone,
  floatPos?: { x: number; y: number },
  insertIndex?: number
): StudioDockLayoutState {
  const validIds = itemIds.filter((id) => STUDIO_DOCK_META_MAP[id].allowedDocks.includes(targetDock));
  if (validIds.length === 0) return layout;
  if (validIds.length === 1) {
    return moveDockItem(layout, validIds[0], targetDock, floatPos, insertIndex);
  }
  const activeId = getActiveTabId(layout, validIds);
  const first = layout.items[activeId];
  const groupId = first.tabGroupId || `tabgrp_${activeId}`;
  const maxZ = getMaxZIndex(layout);
  const nextLastDock: Exclude<StudioDockZone, 'float'> | undefined =
    targetDock !== 'float'
      ? targetDock
      : first.dock !== 'float'
        ? first.dock
        : first.lastDock;

  const nextItems = { ...layout.items };
  validIds.forEach((id, idx) => {
    const prev = nextItems[id];
    nextItems[id] = {
      ...prev,
      visible: true,
      dock: targetDock,
      collapsed: false,
      autoHide: false,
      lastDock: nextLastDock,
      tabGroupId: groupId,
      tabOrder: prev.tabOrder ?? idx,
      isActiveTab: id === activeId,
      floatX: floatPos ? Math.round(floatPos.x) : prev.floatX,
      floatY: floatPos ? Math.round(floatPos.y) : prev.floatY,
      zIndex: maxZ + 1,
    };
  });

  if (targetDock !== 'float') {
    const idSet = new Set(validIds);
    const otherSlots = getPinnedSlotsInDockZone({ ...layout, items: nextItems }, targetDock).filter(
      (s) => !s.itemIds.some((id) => idSet.has(id))
    );
    const safeIdx =
      insertIndex !== undefined && Number.isFinite(insertIndex)
        ? Math.max(0, Math.min(otherSlots.length, Math.round(insertIndex)))
        : otherSlots.length;
    const mergedOrder: StudioDockItemId[][] = [
      ...otherSlots.slice(0, safeIdx).map((s) => s.itemIds),
      validIds,
      ...otherSlots.slice(safeIdx).map((s) => s.itemIds),
    ];
    let ord = 0;
    mergedOrder.forEach((slotIds) => {
      slotIds.forEach((sid) => {
        nextItems[sid] = { ...nextItems[sid], order: ord };
      });
      ord += 1;
    });
  }

  return { ...layout, items: nextItems };
}

/**
 * Hide all panels inside a tab group.
 */
export function closeDockGroup(
  layout: StudioDockLayoutState,
  itemIds: StudioDockItemId[]
): StudioDockLayoutState {
  const nextItems = { ...layout.items };
  for (const id of itemIds) {
    nextItems[id] = {
      ...nextItems[id],
      visible: false,
      tabGroupId: undefined,
      tabOrder: undefined,
      isActiveTab: undefined,
    };
  }
  return { ...layout, items: cleanupSingletonTabGroups(nextItems) };
}

/**
 * Apply shared bounds/collapse/zIndex updates across all panels in a tab group.
 */
export function updateGroupBounds(
  layout: StudioDockLayoutState,
  itemIds: StudioDockItemId[],
  patch: Partial<Pick<StudioDockItemState, 'floatX' | 'floatY' | 'width' | 'height' | 'collapsed' | 'zIndex'>>
): StudioDockLayoutState {
  const nextItems = { ...layout.items };
  for (const id of itemIds) {
    nextItems[id] = {
      ...nextItems[id],
      ...patch,
    };
  }
  return { ...layout, items: nextItems };
}

/**
 * Toggle a panel/toolbar between floating and its last docked edge.
 */
export function toggleDockFloat(
  layout: StudioDockLayoutState,
  id: StudioDockItemId,
  floatPos?: { x: number; y: number }
): StudioDockLayoutState {
  const item = layout.items[id];
  if (item.dock === 'float') {
    const fallbackEdge: Exclude<StudioDockZone, 'float'> =
      item.lastDock || createDefaultDockLayout('default').items[id].dock === 'float'
        ? item.lastDock || 'right'
        : (createDefaultDockLayout('default').items[id].dock as Exclude<StudioDockZone, 'float'>);
    return moveDockItem(layout, id, fallbackEdge);
  }
  return moveDockItem(layout, id, 'float', floatPos);
}

/**
 * Toggle a docked panel/palette between pinned and auto-hide edge tab mode.
 */
export function toggleDockAutoHide(
  layout: StudioDockLayoutState,
  id: StudioDockItemId
): StudioDockLayoutState {
  const meta = STUDIO_DOCK_META_MAP[id];
  const item = layout.items[id];
  if (meta.kind === 'toolbar' || item.dock === 'float') return layout;
  const nextAutoHide = !item.autoHide;
  let nextItems: Record<StudioDockItemId, StudioDockItemState> = {
    ...layout.items,
    [id]: {
      ...item,
      autoHide: nextAutoHide,
      collapsed: nextAutoHide ? false : item.collapsed,
      ...(nextAutoHide ? { tabGroupId: undefined, tabOrder: undefined, isActiveTab: undefined } : {}),
    },
  };
  nextItems = cleanupSingletonTabGroups(nextItems);
  return {
    ...layout,
    items: nextItems,
  };
}

export function updateDockItem(
  layout: StudioDockLayoutState,
  id: StudioDockItemId,
  patch: Partial<StudioDockItemState>
): StudioDockLayoutState {
  return {
    ...layout,
    items: {
      ...layout.items,
      [id]: {
        ...layout.items[id],
        ...patch,
      },
    },
  };
}

export const STUDIO_RAIL_LIMITS: Record<
  Exclude<StudioDockZone, 'float'>,
  { min: number; max: number; label: string }
> = {
  left: { min: 190, max: 520, label: 'Left Dock Width' },
  right: { min: 200, max: 540, label: 'Right Dock Width' },
  top: { min: 72, max: 340, label: 'Top Dock Height' },
  bottom: { min: 58, max: 420, label: 'Bottom Dock Height' },
};

/**
 * Clamp and update an outer dock rail dimension (px).
 */
export function setDockRailSize(
  layout: StudioDockLayoutState,
  rail: Exclude<StudioDockZone, 'float'>,
  px: number
): StudioDockLayoutState {
  if (!Number.isFinite(px)) return layout;
  const { min, max } = STUDIO_RAIL_LIMITS[rail];
  const next = Math.round(Math.max(min, Math.min(max, px)));
  if (rail === 'left') return { ...layout, leftRailWidth: next };
  if (rail === 'right') return { ...layout, rightRailWidth: next };
  if (rail === 'top') return { ...layout, topRailHeight: next };
  return { ...layout, bottomRailHeight: next };
}

/**
 * Set exact dimensions (and optional floating position) for a panel or its tab group.
 */
export function setDockItemDimensions(
  layout: StudioDockLayoutState,
  id: StudioDockItemId,
  patch: { width?: number; height?: number; floatX?: number; floatY?: number; sizeWeight?: number },
  groupItemIds?: StudioDockItemId[]
): StudioDockLayoutState {
  const meta = STUDIO_DOCK_META_MAP[id];
  const nextW =
    patch.width !== undefined && Number.isFinite(patch.width)
      ? Math.round(Math.max(meta.minWidth, Math.min(960, patch.width)))
      : undefined;
  const nextH =
    patch.height !== undefined && Number.isFinite(patch.height)
      ? Math.round(Math.max(meta.minHeight, Math.min(860, patch.height)))
      : undefined;
  const nextFX =
    patch.floatX !== undefined && Number.isFinite(patch.floatX)
      ? Math.round(Math.max(8, patch.floatX))
      : undefined;
  const nextFY =
    patch.floatY !== undefined && Number.isFinite(patch.floatY)
      ? Math.round(Math.max(8, patch.floatY))
      : undefined;
  const nextWeight =
    patch.sizeWeight !== undefined && Number.isFinite(patch.sizeWeight)
      ? Math.max(0.25, Math.min(4.5, Number(patch.sizeWeight.toFixed(2))))
      : undefined;

  const targetIds =
    groupItemIds && groupItemIds.length > 0 ? groupItemIds : [id];
  const nextItems = { ...layout.items };
  for (const tid of targetIds) {
    const prev = nextItems[tid];
    nextItems[tid] = {
      ...prev,
      ...(nextW !== undefined ? { width: nextW } : {}),
      ...(nextH !== undefined ? { height: nextH } : {}),
      ...(nextFX !== undefined ? { floatX: nextFX } : {}),
      ...(nextFY !== undefined ? { floatY: nextFY } : {}),
      ...(nextWeight !== undefined ? { sizeWeight: nextWeight } : {}),
    };
  }
  return { ...layout, items: nextItems };
}

/**
 * Reset all rail sizes, split weights, and panel widths/heights to defaults
 * while preserving current dock positions, tab groups, and visibility.
 */
export function resetAllDockDimensions(
  layout: StudioDockLayoutState
): StudioDockLayoutState {
  const def = createDefaultDockLayout('default');
  const nextItems = { ...layout.items };
  for (const id of ALL_STUDIO_DOCK_IDS) {
    nextItems[id] = {
      ...nextItems[id],
      width: def.items[id].width,
      height: def.items[id].height,
      sizeWeight: 1,
    };
  }
  return {
    ...layout,
    leftRailWidth: def.leftRailWidth,
    rightRailWidth: def.rightRailWidth,
    topRailHeight: def.topRailHeight,
    bottomRailHeight: def.bottomRailHeight,
    items: nextItems,
  };
}

/**
 * Rebalance flex size weights between two adjacent docked panels inside a rail.
 */
export function resizeDockPairWeights(
  layout: StudioDockLayoutState,
  firstId: StudioDockItemId,
  secondId: StudioDockItemId,
  firstWeight: number,
  secondWeight: number
): StudioDockLayoutState {
  const clampW = (w: number) => Math.max(0.25, Math.min(4.5, Number(w.toFixed(3))));
  return {
    ...layout,
    items: {
      ...layout.items,
      [firstId]: { ...layout.items[firstId], sizeWeight: clampW(firstWeight) },
      [secondId]: { ...layout.items[secondId], sizeWeight: clampW(secondWeight) },
    },
  };
}

export function getItemsInDockZone(
  layout: StudioDockLayoutState,
  dock: StudioDockZone,
  kindFilter?: StudioDockItemKind | StudioDockItemKind[]
): StudioDockItemId[] {
  const kinds = kindFilter ? (Array.isArray(kindFilter) ? kindFilter : [kindFilter]) : null;
  return ALL_STUDIO_DOCK_IDS.filter((id) => {
    const item = layout.items[id];
    if (!item || !item.visible || item.dock !== dock) return false;
    if (kinds && !kinds.includes(STUDIO_DOCK_META_MAP[id].kind)) return false;
    return true;
  }).sort((a, b) => (layout.items[a].order ?? 0) - (layout.items[b].order ?? 0));
}

export function getPinnedItemsInDockZone(
  layout: StudioDockLayoutState,
  dock: StudioDockZone,
  kindFilter?: StudioDockItemKind | StudioDockItemKind[]
): StudioDockItemId[] {
  return getItemsInDockZone(layout, dock, kindFilter).filter(
    (id) => !layout.items[id].autoHide || STUDIO_DOCK_META_MAP[id].kind === 'toolbar'
  );
}

export function getAutoHideItemsInDockZone(
  layout: StudioDockLayoutState,
  dock: Exclude<StudioDockZone, 'float'>
): StudioDockItemId[] {
  return getItemsInDockZone(layout, dock, ['panel', 'palette']).filter(
    (id) => Boolean(layout.items[id].autoHide)
  );
}

function buildSlotsFromIds(
  layout: StudioDockLayoutState,
  ids: StudioDockItemId[]
): StudioDockSlot[] {
  const groupBuckets = new Map<string, StudioDockItemId[]>();
  const slots: StudioDockSlot[] = [];

  for (const id of ids) {
    const item = layout.items[id];
    const meta = STUDIO_DOCK_META_MAP[id];
    const gid = meta.kind !== 'toolbar' ? item.tabGroupId : undefined;
    if (gid) {
      const list = groupBuckets.get(gid) || [];
      list.push(id);
      groupBuckets.set(gid, list);
    } else {
      slots.push({
        key: `item_${id}`,
        itemIds: [id],
        activeId: id,
        isGroup: false,
        order: item.order ?? 0,
        sizeWeight: item.sizeWeight ?? 1,
      });
    }
  }

  for (const [gid, memberIds] of groupBuckets.entries()) {
    const sorted = [...memberIds].sort(
      (a, b) =>
        (layout.items[a].tabOrder ?? layout.items[a].order ?? 0) -
        (layout.items[b].tabOrder ?? layout.items[b].order ?? 0)
    );
    const activeId = getActiveTabId(layout, sorted);
    slots.push({
      key: `grp_${gid}`,
      groupId: memberIds.length > 1 ? gid : undefined,
      itemIds: sorted,
      activeId,
      isGroup: memberIds.length > 1,
      order: Math.min(...sorted.map((id) => layout.items[id].order ?? 0)),
      sizeWeight: layout.items[activeId]?.sizeWeight ?? layout.items[sorted[0]]?.sizeWeight ?? 1,
    });
  }

  return slots.sort((a, b) => a.order - b.order);
}

export function getPinnedSlotsInDockZone(
  layout: StudioDockLayoutState,
  dock: Exclude<StudioDockZone, 'float'>,
  kindFilter?: StudioDockItemKind | StudioDockItemKind[]
): StudioDockSlot[] {
  return buildSlotsFromIds(layout, getPinnedItemsInDockZone(layout, dock, kindFilter));
}

export function getFloatingSlots(layout: StudioDockLayoutState): StudioDockSlot[] {
  return buildSlotsFromIds(layout, getItemsInDockZone(layout, 'float'));
}

export function detectDockZoneFromPointer(
  clientX: number,
  clientY: number,
  containerRect: { left: number; top: number; right: number; bottom: number; width: number; height: number },
  allowedDocks: StudioDockZone[]
): StudioDockZone {
  // 1. Center 4-way Docking Compass hit zones (exact match with rendered compass overlay)
  const cx = containerRect.left + containerRect.width / 2;
  const cy = containerRect.top + containerRect.height / 2;
  const armOffset = 46;
  const armHalf = 22;
  const inBox = (bx: number, by: number, half: number) =>
    Math.abs(clientX - bx) <= half && Math.abs(clientY - by) <= half;

  if (inBox(cx, cy - armOffset, armHalf) && allowedDocks.includes('top')) return 'top';
  if (inBox(cx, cy + armOffset, armHalf) && allowedDocks.includes('bottom')) return 'bottom';
  if (inBox(cx - armOffset, cy, armHalf) && allowedDocks.includes('left')) return 'left';
  if (inBox(cx + armOffset, cy, armHalf) && allowedDocks.includes('right')) return 'right';
  if (inBox(cx, cy, 20) && allowedDocks.includes('float')) return 'float';

  // 2. Outer edge snap strips on all 4 sides of the workspace
  const edgeX = Math.min(84, Math.max(44, containerRect.width * 0.085));
  const edgeY = Math.min(68, Math.max(40, containerRect.height * 0.1));

  const distLeft = clientX - containerRect.left;
  const distRight = containerRect.right - clientX;
  const distTop = clientY - containerRect.top;
  const distBottom = containerRect.bottom - clientY;

  const candidates: Array<{ zone: StudioDockZone; dist: number; ok: boolean }> = [
    { zone: 'left', dist: distLeft, ok: distLeft >= -24 && distLeft <= edgeX && allowedDocks.includes('left') },
    { zone: 'right', dist: distRight, ok: distRight >= -24 && distRight <= edgeX && allowedDocks.includes('right') },
    { zone: 'top', dist: distTop, ok: distTop >= -24 && distTop <= edgeY && allowedDocks.includes('top') },
    { zone: 'bottom', dist: distBottom, ok: distBottom >= -24 && distBottom <= edgeY && allowedDocks.includes('bottom') },
  ];
  const valid = candidates.filter((c) => c.ok).sort((a, b) => a.dist - b.dist);
  if (valid.length > 0) return valid[0].zone;

  return 'float';
}

export function loadStudioDockLayout(): StudioDockLayoutState {
  const fallback = createDefaultDockLayout('default');
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(STUDIO_DOCK_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StudioDockLayoutState>;
    if (!parsed || typeof parsed !== 'object' || !parsed.items) return fallback;

    const mergedItems: Record<StudioDockItemId, StudioDockItemState> = { ...fallback.items };
    for (const id of ALL_STUDIO_DOCK_IDS) {
      const saved = parsed.items[id];
      const def = fallback.items[id];
      const meta = STUDIO_DOCK_META_MAP[id];
      if (!saved || typeof saved !== 'object') continue;
      const dock =
        saved.dock && meta.allowedDocks.includes(saved.dock) ? saved.dock : def.dock;
      mergedItems[id] = {
        visible: typeof saved.visible === 'boolean' ? saved.visible : def.visible,
        dock,
        order: typeof saved.order === 'number' && Number.isFinite(saved.order) ? saved.order : def.order,
        collapsed: typeof saved.collapsed === 'boolean' ? saved.collapsed : def.collapsed,
        floatX: typeof saved.floatX === 'number' && Number.isFinite(saved.floatX) ? saved.floatX : def.floatX,
        floatY: typeof saved.floatY === 'number' && Number.isFinite(saved.floatY) ? saved.floatY : def.floatY,
        width:
          typeof saved.width === 'number' && Number.isFinite(saved.width)
            ? Math.max(meta.minWidth, Math.min(900, saved.width))
            : def.width,
        height:
          typeof saved.height === 'number' && Number.isFinite(saved.height)
            ? Math.max(meta.minHeight, Math.min(900, saved.height))
            : def.height,
        sizeWeight:
          typeof saved.sizeWeight === 'number' && Number.isFinite(saved.sizeWeight)
            ? Math.max(0.25, Math.min(4.5, saved.sizeWeight))
            : 1,
        lastDock:
          saved.lastDock && ['top', 'bottom', 'left', 'right'].includes(saved.lastDock)
            ? saved.lastDock
            : def.dock !== 'float'
              ? def.dock
              : undefined,
        autoHide:
          typeof saved.autoHide === 'boolean' &&
          dock !== 'float' &&
          meta.kind !== 'toolbar'
            ? saved.autoHide
            : false,
        tabGroupId:
          typeof saved.tabGroupId === 'string' &&
          saved.tabGroupId.trim().length > 0 &&
          meta.kind !== 'toolbar' &&
          !saved.autoHide
            ? saved.tabGroupId
            : undefined,
        tabOrder:
          typeof saved.tabOrder === 'number' && Number.isFinite(saved.tabOrder)
            ? saved.tabOrder
            : undefined,
        isActiveTab: typeof saved.isActiveTab === 'boolean' ? saved.isActiveTab : undefined,
        zIndex:
          typeof saved.zIndex === 'number' && Number.isFinite(saved.zIndex)
            ? Math.max(10, Math.min(200, saved.zIndex))
            : def.zIndex,
      };
    }

    const cleanedItems = cleanupSingletonTabGroups(mergedItems);

    return {
      version: 1,
      locked: Boolean(parsed.locked),
      activePreset:
        parsed.activePreset && ['default', 'minimal', 'engineering', 'floating'].includes(parsed.activePreset)
          ? parsed.activePreset
          : 'default',
      leftRailWidth:
        typeof parsed.leftRailWidth === 'number'
          ? Math.max(STUDIO_RAIL_LIMITS.left.min, Math.min(STUDIO_RAIL_LIMITS.left.max, parsed.leftRailWidth))
          : fallback.leftRailWidth,
      rightRailWidth:
        typeof parsed.rightRailWidth === 'number'
          ? Math.max(STUDIO_RAIL_LIMITS.right.min, Math.min(STUDIO_RAIL_LIMITS.right.max, parsed.rightRailWidth))
          : fallback.rightRailWidth,
      topRailHeight:
        typeof parsed.topRailHeight === 'number'
          ? Math.max(STUDIO_RAIL_LIMITS.top.min, Math.min(STUDIO_RAIL_LIMITS.top.max, parsed.topRailHeight))
          : fallback.topRailHeight,
      bottomRailHeight:
        typeof parsed.bottomRailHeight === 'number'
          ? Math.max(STUDIO_RAIL_LIMITS.bottom.min, Math.min(STUDIO_RAIL_LIMITS.bottom.max, parsed.bottomRailHeight))
          : fallback.bottomRailHeight,
      panelStrip: sanitizePanelStripState(parsed.panelStrip),
      items: cleanedItems,
    };
  } catch {
    return fallback;
  }
}

export function saveStudioDockLayout(layout: StudioDockLayoutState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STUDIO_DOCK_STORAGE_KEY, JSON.stringify(layout));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

/* ── Named Custom Workspace Layouts ── */

export interface CustomDockLayoutEntry {
  id: string;
  name: string;
  updatedAt: string;
  layout: StudioDockLayoutState;
}

export const STUDIO_CUSTOM_LAYOUTS_STORAGE_KEY = 'cadmaster_custom_dock_layouts_v1';

export function cloneDockLayout(layout: StudioDockLayoutState): StudioDockLayoutState {
  const clonedItems = {} as Record<StudioDockItemId, StudioDockItemState>;
  for (const id of Object.keys(layout.items) as StudioDockItemId[]) {
    clonedItems[id] = { ...layout.items[id] };
  }
  return {
    version: 1,
    locked: Boolean(layout.locked),
    activePreset: layout.activePreset,
    leftRailWidth: layout.leftRailWidth,
    rightRailWidth: layout.rightRailWidth,
    topRailHeight: layout.topRailHeight,
    bottomRailHeight: layout.bottomRailHeight,
    panelStrip: sanitizePanelStripState(layout.panelStrip),
    items: clonedItems,
  };
}

export function loadCustomDockLayouts(): CustomDockLayoutEntry[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(STUDIO_CUSTOM_LAYOUTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid: CustomDockLayoutEntry[] = [];
    for (const entry of parsed) {
      if (
        !entry ||
        typeof entry !== 'object' ||
        typeof entry.id !== 'string' ||
        typeof entry.name !== 'string' ||
        !entry.name.trim() ||
        !entry.layout ||
        typeof entry.layout !== 'object' ||
        !entry.layout.items
      ) {
        continue;
      }
      valid.push({
        id: entry.id,
        name: entry.name.trim().slice(0, 64),
        updatedAt: typeof entry.updatedAt === 'string' ? entry.updatedAt : new Date().toISOString(),
        layout: cloneDockLayout(entry.layout as StudioDockLayoutState),
      });
    }
    return valid;
  } catch {
    return [];
  }
}

export function persistCustomDockLayouts(list: CustomDockLayoutEntry[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STUDIO_CUSTOM_LAYOUTS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

export function upsertCustomDockLayout(
  list: CustomDockLayoutEntry[],
  name: string,
  layout: StudioDockLayoutState,
  existingId?: string
): CustomDockLayoutEntry[] {
  const cleanName = name.trim().slice(0, 64);
  if (!cleanName) return list;
  const now = new Date().toISOString();
  const snapshot = cloneDockLayout(layout);

  if (existingId) {
    return list.map((entry) =>
      entry.id === existingId ? { ...entry, name: cleanName, updatedAt: now, layout: snapshot } : entry
    );
  }
  const byName = list.find((e) => e.name.toLowerCase() === cleanName.toLowerCase());
  if (byName) {
    return list.map((entry) =>
      entry.id === byName.id ? { ...entry, name: cleanName, updatedAt: now, layout: snapshot } : entry
    );
  }
  const id = `layout_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  return [{ id, name: cleanName, updatedAt: now, layout: snapshot }, ...list];
}

export function renameCustomDockLayout(
  list: CustomDockLayoutEntry[],
  id: string,
  newName: string
): CustomDockLayoutEntry[] {
  const cleanName = newName.trim().slice(0, 64);
  if (!cleanName) return list;
  return list.map((entry) =>
    entry.id === id ? { ...entry, name: cleanName, updatedAt: new Date().toISOString() } : entry
  );
}

export function deleteCustomDockLayout(
  list: CustomDockLayoutEntry[],
  id: string
): CustomDockLayoutEntry[] {
  return list.filter((entry) => entry.id !== id);
}

