/**
 * CAD Master — Step 2 Viewer Panel Layout Persistence.
 * Manages docked/floating/open/closed state for Layers, Properties, and Measurements panels.
 */

export type ViewerPanelId = 'layers' | 'properties' | 'measurements';

export type ViewerPanelDock = 'left' | 'right' | 'float';

export interface ViewerPanelState {
  id: ViewerPanelId;
  title: string;
  open: boolean;
  dock: ViewerPanelDock;
  order: number;
  width: number;
  floatX: number;
  floatY: number;
  floatWidth: number;
  floatHeight: number;
  zIndex: number;
  autoHide?: boolean;
}

export interface ViewerLayoutState {
  version: 1;
  ribbonCollapsed: boolean;
  activeRibbonTab: 'home' | 'view' | 'measure' | 'output';
  panels: Record<ViewerPanelId, ViewerPanelState>;
  topZ: number;
}

export const VIEWER_LAYOUT_STORAGE_KEY = 'cadmaster_viewer_ui_layout_v1';

export function createDefaultViewerLayout(): ViewerLayoutState {
  return {
    version: 1,
    ribbonCollapsed: false,
    activeRibbonTab: 'home',
    topZ: 30,
    panels: {
      layers: {
        id: 'layers',
        title: 'Layers',
        open: true,
        dock: 'right',
        order: 0,
        width: 280,
        floatX: 92,
        floatY: 168,
        floatWidth: 280,
        floatHeight: 340,
        zIndex: 25,
      },
      properties: {
        id: 'properties',
        title: 'Properties',
        open: true,
        dock: 'right',
        order: 1,
        width: 280,
        floatX: 400,
        floatY: 168,
        floatWidth: 288,
        floatHeight: 340,
        zIndex: 26,
      },
      measurements: {
        id: 'measurements',
        title: 'Measurements',
        open: false,
        dock: 'right',
        order: 2,
        width: 280,
        floatX: 120,
        floatY: 220,
        floatWidth: 284,
        floatHeight: 300,
        zIndex: 27,
      },
    },
  };
}

function isValidDock(v: unknown): v is ViewerPanelDock {
  return v === 'left' || v === 'right' || v === 'float';
}

function isValidRibbonTab(v: unknown): v is ViewerLayoutState['activeRibbonTab'] {
  return v === 'home' || v === 'view' || v === 'measure' || v === 'output';
}

function clampNum(v: unknown, fallback: number, min: number, max: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

export function sanitizeViewerLayout(raw: unknown): ViewerLayoutState {
  const def = createDefaultViewerLayout();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Partial<ViewerLayoutState>;
  const rawPanels = (obj.panels || {}) as Partial<Record<ViewerPanelId, Partial<ViewerPanelState>>>;
  const nextPanels = { ...def.panels };

  (['layers', 'properties', 'measurements'] as ViewerPanelId[]).forEach((id) => {
    const base = def.panels[id];
    const src = rawPanels[id];
    if (!src || typeof src !== 'object') return;
    nextPanels[id] = {
      id,
      title: base.title,
      open: typeof src.open === 'boolean' ? src.open : base.open,
      dock: isValidDock(src.dock) ? src.dock : base.dock,
      order: clampNum(src.order, base.order, 0, 10),
      width: clampNum(src.width, base.width, 220, 440),
      floatX: clampNum(src.floatX, base.floatX, 8, 2400),
      floatY: clampNum(src.floatY, base.floatY, 40, 1600),
      floatWidth: clampNum(src.floatWidth, base.floatWidth, 230, 520),
      floatHeight: clampNum(src.floatHeight, base.floatHeight, 180, 900),
      zIndex: clampNum(src.zIndex, base.zIndex, 20, 200),
      autoHide: typeof src.autoHide === 'boolean' ? src.autoHide : base.autoHide,
    };
  });

  return {
    version: 1,
    ribbonCollapsed: typeof obj.ribbonCollapsed === 'boolean' ? obj.ribbonCollapsed : def.ribbonCollapsed,
    activeRibbonTab: isValidRibbonTab(obj.activeRibbonTab) ? obj.activeRibbonTab : def.activeRibbonTab,
    topZ: clampNum(obj.topZ, def.topZ, 25, 250),
    panels: nextPanels,
  };
}

export function loadViewerLayout(storage?: Pick<Storage, 'getItem'>): ViewerLayoutState {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return createDefaultViewerLayout();
  try {
    const raw = target.getItem(VIEWER_LAYOUT_STORAGE_KEY);
    if (!raw) return createDefaultViewerLayout();
    return sanitizeViewerLayout(JSON.parse(raw));
  } catch {
    return createDefaultViewerLayout();
  }
}

export function saveViewerLayout(
  layout: ViewerLayoutState,
  storage?: Pick<Storage, 'setItem'>
): void {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return;
  try {
    target.setItem(VIEWER_LAYOUT_STORAGE_KEY, JSON.stringify(layout));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function updateViewerPanel(
  layout: ViewerLayoutState,
  id: ViewerPanelId,
  patch: Partial<ViewerPanelState>
): ViewerLayoutState {
  const prev = layout.panels[id];
  const bringFront = patch.open === true || patch.dock === 'float';
  const nextTopZ = bringFront ? layout.topZ + 1 : layout.topZ;
  return {
    ...layout,
    topZ: nextTopZ,
    panels: {
      ...layout.panels,
      [id]: {
        ...prev,
        ...patch,
        zIndex: bringFront ? nextTopZ : (patch.zIndex ?? prev.zIndex),
      },
    },
  };
}

export function bringViewerPanelToFront(
  layout: ViewerLayoutState,
  id: ViewerPanelId
): ViewerLayoutState {
  const nextTopZ = layout.topZ + 1;
  return {
    ...layout,
    topZ: nextTopZ,
    panels: {
      ...layout.panels,
      [id]: {
        ...layout.panels[id],
        zIndex: nextTopZ,
      },
    },
  };
}
