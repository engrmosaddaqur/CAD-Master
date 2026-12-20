/**
 * Decoupled UI State Store Schema for CAD Master (AutoCAD 2027 + Civil 3D Mode).
 * Kept completely separate from CorridorProjectModel / DrawingDocument so panel toggles,
 * split ratio, active station crosshair, and selection focus never pollute Undo/Redo history.
 */

export type DockSide = 'left' | 'right' | 'bottom' | 'hidden';
export type SplitOrientation = 'horizontal' | 'vertical' | 'plan_only' | 'profile_only';
export type DataBandId = 'station' | 'eg' | 'fg' | 'cut_fill' | 'grade' | 'horiz_geom';

export interface SelectionTarget {
  kind: 'NONE' | 'CAD_ENTITY' | 'ALIGNMENT' | 'PI' | 'PROFILE' | 'PVI' | 'CANT_RECORD';
  id?: string;
  parentId?: string;
}

export interface CadUiState {
  workspace: 'drafting' | 'civil3d_rail_highway';
  menuBarVisible: boolean;
  commandLineVisible: boolean;

  toolspace: {
    activeTab: 'prospector' | 'settings';
    dock: DockSide;
    widthPx: number;
    selectedNodeId?: string;
    filterText: string;
    outOfDateIds: string[];
  };

  properties: {
    dock: DockSide;
    widthPx: number;
    selection: SelectionTarget[];
    isEditingDraft: boolean;
  };

  splitViewport: {
    orientation: SplitOrientation;
    splitRatio: number; // 0.2 to 0.8
    stationSyncEnabled: boolean;
    activeStation: number | null;
    verticalExaggeration: number; // e.g., 1, 2, 5, 10
    activeBands: DataBandId[];
  };
}

export const DEFAULT_CAD_UI_STATE: CadUiState = {
  workspace: 'civil3d_rail_highway',
  menuBarVisible: true,
  commandLineVisible: true,
  toolspace: {
    activeTab: 'prospector',
    dock: 'left',
    widthPx: 256,
    filterText: '',
    outOfDateIds: [],
  },
  properties: {
    dock: 'right',
    widthPx: 248,
    selection: [{ kind: 'NONE' }],
    isEditingDraft: false,
  },
  splitViewport: {
    orientation: 'horizontal',
    splitRatio: 0.52,
    stationSyncEnabled: true,
    activeStation: null,
    verticalExaggeration: 2,
    activeBands: ['station', 'eg', 'fg', 'cut_fill', 'grade', 'horiz_geom'],
  },
};

export type DeviceLayoutTier = 'desktop' | 'tablet' | 'phone';

/**
 * Single Layout Config rule matching breakpoints:
 * - Windows Desktop (>= 1200px): docked Toolspace + Split + docked Properties
 * - Tablet / Landscape Android (900px–1199px): collapsible drawers, Split visible
 * - Phone / Portrait Android (< 900px): full-screen viewport, bottom sheets, Plan/Profile/Split switch
 */
export function resolveResponsiveLayout(viewportWidth: number): {
  tier: DeviceLayoutTier;
  toolspaceDock: DockSide;
  propertiesDock: DockSide;
  defaultOrientation: SplitOrientation;
} {
  if (viewportWidth >= 1200) {
    return {
      tier: 'desktop',
      toolspaceDock: 'left',
      propertiesDock: 'right',
      defaultOrientation: 'horizontal',
    };
  }
  if (viewportWidth >= 900) {
    return {
      tier: 'tablet',
      toolspaceDock: 'hidden',
      propertiesDock: 'hidden',
      defaultOrientation: 'horizontal',
    };
  }
  return {
    tier: 'phone',
    toolspaceDock: 'bottom',
    propertiesDock: 'bottom',
    defaultOrientation: 'vertical',
  };
}

export function clampSplitRatio(ratio: number): number {
  if (!Number.isFinite(ratio)) return 0.5;
  return Math.max(0.2, Math.min(0.8, ratio));
}

/**
 * Dirty / Out-of-Date propagation:
 * Modifying a HorizontalPI or VerticalPVI marks dependent Profiles, Cant, and Corridors out of date.
 */
export function propagateOutOfDate(
  currentIds: string[],
  changed: SelectionTarget
): string[] {
  const next = new Set(currentIds);
  if (changed.kind === 'PI' || changed.kind === 'ALIGNMENT') {
    const alnId = changed.kind === 'ALIGNMENT' ? changed.id : changed.parentId;
    if (alnId) {
      next.add(`profiles:${alnId}`);
      next.add(`cant:${alnId}`);
      next.add(`corridors:${alnId}`);
    }
  } else if (changed.kind === 'PVI' || changed.kind === 'PROFILE') {
    const profId = changed.kind === 'PROFILE' ? changed.id : changed.parentId;
    if (profId) {
      next.add(`corridors:${profId}`);
      next.add(`sections:${profId}`);
    }
  }
  return Array.from(next);
}

/**
 * Formats mixed multi-select property values as "< *Varies* >" when values differ.
 */
export function resolveMixedPropertyValue<T>(values: T[]): T | '< *Varies* >' | undefined {
  if (values.length === 0) return undefined;
  const first = values[0];
  for (let i = 1; i < values.length; i++) {
    if (values[i] !== first) return '< *Varies* >';
  }
  return first;
}
