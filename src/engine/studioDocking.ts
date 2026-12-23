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
  | 'tb_annotate'
  | 'tb_engineering'
  | 'panel_properties'
  | 'panel_layers'
  | 'panel_blocks'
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
  zIndex: number;
}

export interface StudioDockLayoutState {
  version: 1;
  locked: boolean;
  activePreset: StudioLayoutPresetId;
  leftRailWidth: number;
  rightRailWidth: number;
  topRailHeight: number;
  bottomRailHeight: number;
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
    description: 'Lines, polylines, rectangles, circles, arcs, splines, and points',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 380,
    defaultHeight: 40,
    minWidth: 160,
    minHeight: 36,
  },
  {
    id: 'tb_modify',
    title: 'Modify Toolbar',
    shortTitle: 'Modify',
    kind: 'toolbar',
    description: 'Move, copy, rotate, mirror, trim, extend, offset, fillet, and erase',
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
    description: 'Text, dimensions, multileaders, tables, hatch, and revision clouds',
    allowedDocks: ['top', 'bottom', 'left', 'right', 'float'],
    defaultWidth: 360,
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

  // Individual Panels & Palettes
  {
    id: 'panel_properties',
    title: 'Properties Inspector',
    shortTitle: 'Properties',
    kind: 'panel',
    description: 'Selected object layer, stroke color, lineweight, and transforms',
    allowedDocks: ['left', 'right', 'float'],
    defaultWidth: 276,
    defaultHeight: 360,
    minWidth: 220,
    minHeight: 160,
  },
  {
    id: 'panel_layers',
    title: 'Layers Palette',
    shortTitle: 'Layers',
    kind: 'palette',
    description: 'Manage drawing layers, active layer, visibility, and lock state',
    allowedDocks: ['left', 'right', 'float'],
    defaultWidth: 276,
    defaultHeight: 320,
    minWidth: 220,
    minHeight: 160,
  },
  {
    id: 'panel_blocks',
    title: 'Blocks Library',
    shortTitle: 'Blocks',
    kind: 'palette',
    description: 'Browse, insert, create, and import reusable drawing blocks',
    allowedDocks: ['left', 'right', 'float'],
    defaultWidth: 268,
    defaultHeight: 300,
    minWidth: 210,
    minHeight: 150,
  },
  {
    id: 'panel_actions',
    title: 'Tool Palette',
    shortTitle: 'Tools',
    kind: 'panel',
    description: 'Searchable Draw, Modify, Dimension, Annotation, Hatch, Measure, and Engineering tools',
    allowedDocks: ['left', 'right', 'float'],
    defaultWidth: 248,
    defaultHeight: 340,
    minWidth: 200,
    minHeight: 160,
  },
  {
    id: 'panel_drawings',
    title: 'Project Manager',
    shortTitle: 'Projects',
    kind: 'panel',
    description: 'New/open/save drawings, templates, open tabs, and model/paper sheets',
    allowedDocks: ['left', 'right', 'bottom', 'float'],
    defaultWidth: 248,
    defaultHeight: 220,
    minWidth: 200,
    minHeight: 130,
  },
  {
    id: 'panel_command',
    title: 'Command Console',
    shortTitle: 'Console',
    kind: 'panel',
    description: 'Direct command input, aliases, prompt history, and feedback log',
    allowedDocks: ['bottom', 'top', 'left', 'right', 'float'],
    defaultWidth: 520,
    defaultHeight: 96,
    minWidth: 260,
    minHeight: 48,
  },
  {
    id: 'panel_platform',
    title: 'Platform & GIS Tools',
    shortTitle: 'Platform',
    kind: 'palette',
    description: 'Performance, IndexedDB/.cmd v2, CRS/GIS, Spirals, Diff, and Macros',
    allowedDocks: ['left', 'right', 'float'],
    defaultWidth: 260,
    defaultHeight: 280,
    minWidth: 210,
    minHeight: 150,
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
      visible: false,
      dock: 'left',
      order: 0,
      collapsed: false,
      floatX: 24,
      floatY: 148,
      width: 340,
      height: 42,
      zIndex: 21,
    },
    tb_modify: {
      visible: false,
      dock: 'left',
      order: 1,
      collapsed: false,
      floatX: 24,
      floatY: 204,
      width: 380,
      height: 42,
      zIndex: 22,
    },
    tb_annotate: {
      visible: false,
      dock: 'top',
      order: 1,
      collapsed: false,
      floatX: 24,
      floatY: 260,
      width: 340,
      height: 42,
      zIndex: 23,
    },
    tb_engineering: {
      visible: false,
      dock: 'top',
      order: 2,
      collapsed: false,
      floatX: 24,
      floatY: 316,
      width: 360,
      height: 42,
      zIndex: 24,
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
      zIndex: 30,
    },
    panel_layers: {
      visible: true,
      dock: 'right',
      order: 1,
      collapsed: false,
      floatX: 850,
      floatY: 160,
      width: 268,
      height: 300,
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
  };

  if (preset === 'minimal') {
    baseItems.tb_annotate.visible = false;
    baseItems.tb_modify.visible = false;
    baseItems.tb_engineering.visible = false;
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
    baseItems.tb_engineering.order = 2;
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
    baseItems.tb_draw.dock = 'float';
    baseItems.tb_draw.visible = true;
    baseItems.tb_draw.floatX = 20;
    baseItems.tb_draw.floatY = 18;
    baseItems.tb_modify.dock = 'float';
    baseItems.tb_modify.visible = true;
    baseItems.tb_modify.floatX = 20;
    baseItems.tb_modify.floatY = 74;
    baseItems.tb_annotate.dock = 'float';
    baseItems.tb_annotate.visible = true;
    baseItems.tb_annotate.floatX = 20;
    baseItems.tb_annotate.floatY = 130;
    baseItems.panel_properties.dock = 'float';
    baseItems.panel_properties.visible = true;
    baseItems.panel_properties.floatX = 760;
    baseItems.panel_properties.floatY = 18;
    baseItems.panel_layers.dock = 'float';
    baseItems.panel_layers.visible = true;
    baseItems.panel_layers.floatX = 760;
    baseItems.panel_layers.floatY = 394;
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

export function toggleDockItemVisibility(
  layout: StudioDockLayoutState,
  id: StudioDockItemId
): StudioDockLayoutState {
  const item = layout.items[id];
  const nextVisible = !item.visible;
  const max = getMaxZIndex(layout);
  return {
    ...layout,
    items: {
      ...layout.items,
      [id]: {
        ...item,
        visible: nextVisible,
        collapsed: nextVisible ? false : item.collapsed,
        zIndex: nextVisible ? max + 1 : item.zIndex,
      },
    },
  };
}

export function moveDockItem(
  layout: StudioDockLayoutState,
  id: StudioDockItemId,
  targetDock: StudioDockZone,
  floatPos?: { x: number; y: number }
): StudioDockLayoutState {
  const meta = STUDIO_DOCK_META_MAP[id];
  if (!meta.allowedDocks.includes(targetDock)) {
    return layout;
  }
  const current = layout.items[id];
  const siblingsInTarget = ALL_STUDIO_DOCK_IDS.filter(
    (otherId) => otherId !== id && layout.items[otherId].dock === targetDock
  );
  const nextOrder =
    targetDock === current.dock
      ? current.order
      : siblingsInTarget.reduce((max, sid) => Math.max(max, layout.items[sid].order + 1), 0);
  const maxZ = getMaxZIndex(layout);
  return {
    ...layout,
    items: {
      ...layout.items,
      [id]: {
        ...current,
        visible: true,
        dock: targetDock,
        order: nextOrder,
        collapsed: false,
        floatX: floatPos ? Math.round(floatPos.x) : current.floatX,
        floatY: floatPos ? Math.round(floatPos.y) : current.floatY,
        zIndex: maxZ + 1,
      },
    },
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

export function detectDockZoneFromPointer(
  clientX: number,
  clientY: number,
  containerRect: { left: number; top: number; right: number; bottom: number; width: number; height: number },
  allowedDocks: StudioDockZone[]
): StudioDockZone {
  const edgeX = Math.min(72, Math.max(40, containerRect.width * 0.08));
  const edgeY = Math.min(56, Math.max(36, containerRect.height * 0.09));

  const distLeft = clientX - containerRect.left;
  const distRight = containerRect.right - clientX;
  const distTop = clientY - containerRect.top;
  const distBottom = containerRect.bottom - clientY;

  if (distLeft >= -16 && distLeft <= edgeX && allowedDocks.includes('left')) return 'left';
  if (distRight >= -16 && distRight <= edgeX && allowedDocks.includes('right')) return 'right';
  if (distTop >= -16 && distTop <= edgeY && allowedDocks.includes('top')) return 'top';
  if (distBottom >= -16 && distBottom <= edgeY && allowedDocks.includes('bottom')) return 'bottom';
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
        zIndex:
          typeof saved.zIndex === 'number' && Number.isFinite(saved.zIndex)
            ? Math.max(10, Math.min(200, saved.zIndex))
            : def.zIndex,
      };
    }

    return {
      version: 1,
      locked: Boolean(parsed.locked),
      activePreset:
        parsed.activePreset && ['default', 'minimal', 'engineering', 'floating'].includes(parsed.activePreset)
          ? parsed.activePreset
          : 'default',
      leftRailWidth:
        typeof parsed.leftRailWidth === 'number'
          ? Math.max(190, Math.min(520, parsed.leftRailWidth))
          : fallback.leftRailWidth,
      rightRailWidth:
        typeof parsed.rightRailWidth === 'number'
          ? Math.max(200, Math.min(540, parsed.rightRailWidth))
          : fallback.rightRailWidth,
      topRailHeight:
        typeof parsed.topRailHeight === 'number'
          ? Math.max(72, Math.min(340, parsed.topRailHeight))
          : fallback.topRailHeight,
      bottomRailHeight:
        typeof parsed.bottomRailHeight === 'number'
          ? Math.max(58, Math.min(420, parsed.bottomRailHeight))
          : fallback.bottomRailHeight,
      items: mergedItems,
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
