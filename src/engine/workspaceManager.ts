import {
  ALL_TOOLBAR_IDS,
  TOOLBAR_MASTER_TOOLS,
  getDefaultPanelDockConfig,
  getDefaultSingleToolbarConfig,
  type DockingPanelTab,
  type PanelDockSide,
  type SingleToolbarConfig,
  type ToolbarDockSide,
  type ToolbarFloatOrientation,
  type ToolbarIconSize,
  type ToolbarId,
  type WorkspacePanelDockConfig,
  type WorkspaceToolbarConfig,
} from './toolbarConfig';
import type { CadCommandId } from './commands';
import type { StorageSaveResult } from './storage';
import type { WorkspaceModuleMode } from './types';

export type BuiltInWorkspaceId = 'drafting' | 'classic' | 'modeling3d' | 'world3d';
export type WorkspaceBasePreset = BuiltInWorkspaceId;

export interface WorkspaceSnapshot {
  basePreset: WorkspaceBasePreset;
  moduleMode: WorkspaceModuleMode;
  ribbonCollapsed: boolean;
  showFileTabs: boolean;
  showLayoutTabs: boolean;
  showCommandLine: boolean;
  toolbarConfig: WorkspaceToolbarConfig;
  panelDockConfig: WorkspacePanelDockConfig;
}

export interface WorkspaceProfile extends WorkspaceSnapshot {
  id: string;
  name: string;
  builtIn: boolean;
  updatedAt: string;
}

export interface WorkspaceSystemState {
  activeWorkspaceId: string;
  myWorkspaceId: string;
  autoSaveChanges: boolean;
  profiles: WorkspaceProfile[];
}

export const WORKSPACE_SYSTEM_STORAGE_KEY = 'cadmaster_workspaces_v2';

export const BUILT_IN_WORKSPACE_IDS: BuiltInWorkspaceId[] = [
  'drafting',
  'classic',
  'modeling3d',
  'world3d',
];

export const BUILT_IN_WORKSPACE_META: Record<
  BuiltInWorkspaceId,
  { name: string; shortBadge: string; description: string }
> = {
  drafting: {
    name: 'Drafting & Annotation',
    shortBadge: '2D Ribbon',
    description:
      'Default clean 2D Ribbon drafting workspace with all floating/docked toolbars and palettes turned off.',
  },
  classic: {
    name: 'CAD Classic',
    shortBadge: 'Classic',
    description:
      'Classic Menu Bar & Standard Toolbar with Draw, Modify, and Dimension docked vertically on the left and Layer/Properties palettes docked on the right.',
  },
  modeling3d: {
    name: '3D Modeling',
    shortBadge: '3D Solid',
    description:
      '3D Solid Modeling workspace with the 3D Modeling toolbar docked vertically on the left and palettes hidden.',
  },
  world3d: {
    name: '3D World',
    shortBadge: 'Civil 3D',
    description:
      'Civil 3D Workspace with Toolspace (Prospector & Settings), 3D Terrain & Railway Corridor viewport, Earthwork & Alignment tools, and Properties panel.',
  },
};

export function cloneToolbarConfig(cfg: WorkspaceToolbarConfig): WorkspaceToolbarConfig {
  const out = {} as WorkspaceToolbarConfig;
  for (const id of ALL_TOOLBAR_IDS) {
    const src = cfg[id] || getDefaultSingleToolbarConfig(id);
    out[id] = {
      ...src,
      toolOrder: [...src.toolOrder],
      hiddenToolIds: [...src.hiddenToolIds],
    };
  }
  return out;
}

export function clonePanelDockConfig(cfg: WorkspacePanelDockConfig): WorkspacePanelDockConfig {
  return { ...cfg };
}

export function cloneWorkspaceSnapshot(snap: WorkspaceSnapshot): WorkspaceSnapshot {
  return {
    basePreset: snap.basePreset,
    moduleMode: snap.moduleMode,
    ribbonCollapsed: Boolean(snap.ribbonCollapsed),
    showFileTabs: snap.showFileTabs !== false,
    showLayoutTabs: snap.showLayoutTabs !== false,
    showCommandLine: snap.showCommandLine !== false,
    toolbarConfig: cloneToolbarConfig(snap.toolbarConfig),
    panelDockConfig: clonePanelDockConfig(snap.panelDockConfig),
  };
}

export function cloneWorkspaceProfile(profile: WorkspaceProfile): WorkspaceProfile {
  return {
    ...cloneWorkspaceSnapshot(profile),
    id: profile.id,
    name: profile.name,
    builtIn: Boolean(profile.builtIn),
    updatedAt: profile.updatedAt,
  };
}

function buildAllHiddenToolbarConfig(): WorkspaceToolbarConfig {
  const cfg = {} as WorkspaceToolbarConfig;
  for (const id of ALL_TOOLBAR_IDS) {
    const base = getDefaultSingleToolbarConfig(id);
    cfg[id] = {
      ...base,
      visible: false,
      collapsed: false,
    };
  }
  return cfg;
}

export function getBuiltInWorkspaceProfile(id: BuiltInWorkspaceId): WorkspaceProfile {
  const nowIso = '2026-01-01T00:00:00.000Z';

  if (id === 'classic') {
    const toolbars = buildAllHiddenToolbarConfig();
    const classicLeftIds: ToolbarId[] = ['draw', 'modify', 'dimension'];
    for (const tbId of classicLeftIds) {
      toolbars[tbId] = {
        ...toolbars[tbId],
        visible: true,
        collapsed: false,
        dock: 'left',
        columns: 1,
        iconSize: 'standard',
        showLabels: false,
      };
    }
    return {
      id: 'classic',
      name: BUILT_IN_WORKSPACE_META.classic.name,
      builtIn: true,
      basePreset: 'classic',
      moduleMode: '2d',
      ribbonCollapsed: false,
      showFileTabs: true,
      showLayoutTabs: true,
      showCommandLine: true,
      toolbarConfig: toolbars,
      panelDockConfig: {
        ...getDefaultPanelDockConfig(true),
        visible: true,
        collapsed: false,
        dock: 'right',
        activeTab: 'layers',
      },
      updatedAt: nowIso,
    };
  }

  if (id === 'modeling3d') {
    const toolbars = buildAllHiddenToolbarConfig();
    toolbars.solid3d = {
      ...toolbars.solid3d,
      visible: true,
      collapsed: false,
      dock: 'left',
      columns: 1,
      iconSize: 'standard',
      showLabels: false,
    };
    return {
      id: 'modeling3d',
      name: BUILT_IN_WORKSPACE_META.modeling3d.name,
      builtIn: true,
      basePreset: 'modeling3d',
      moduleMode: '3d',
      ribbonCollapsed: false,
      showFileTabs: true,
      showLayoutTabs: true,
      showCommandLine: true,
      toolbarConfig: toolbars,
      panelDockConfig: {
        ...getDefaultPanelDockConfig(false),
        visible: false,
        collapsed: false,
        dock: 'right',
        activeTab: 'layers',
      },
      updatedAt: nowIso,
    };
  }

  if (id === 'world3d') {
    const toolbars = buildAllHiddenToolbarConfig();
    toolbars.solid3d = {
      ...toolbars.solid3d,
      visible: true,
      collapsed: false,
      dock: 'left',
      columns: 1,
      iconSize: 'standard',
      showLabels: false,
    };
    toolbars.view = {
      ...toolbars.view,
      visible: true,
      collapsed: false,
      dock: 'top',
      columns: 1,
      iconSize: 'standard',
      showLabels: false,
    };
    return {
      id: 'world3d',
      name: BUILT_IN_WORKSPACE_META.world3d.name,
      builtIn: true,
      basePreset: 'world3d',
      moduleMode: '3d',
      ribbonCollapsed: false,
      showFileTabs: true,
      showLayoutTabs: true,
      showCommandLine: true,
      toolbarConfig: toolbars,
      panelDockConfig: {
        ...getDefaultPanelDockConfig(true),
        visible: true,
        collapsed: false,
        dock: 'right',
        activeTab: 'civil3d',
        width: 318,
      },
      updatedAt: nowIso,
    };
  }

  // Default: 'drafting' (Drafting & Annotation) -> NO toolbars and NO palettes open
  const toolbars = buildAllHiddenToolbarConfig();
  return {
    id: 'drafting',
    name: BUILT_IN_WORKSPACE_META.drafting.name,
    builtIn: true,
    basePreset: 'drafting',
    moduleMode: '2d',
    ribbonCollapsed: false,
    showFileTabs: true,
    showLayoutTabs: true,
    showCommandLine: true,
    toolbarConfig: toolbars,
    panelDockConfig: {
      ...getDefaultPanelDockConfig(false),
      visible: false,
      collapsed: false,
      dock: 'right',
      activeTab: 'layers',
    },
    updatedAt: nowIso,
  };
}

export function getDefaultWorkspaceSystemState(): WorkspaceSystemState {
  return {
    activeWorkspaceId: 'drafting',
    myWorkspaceId: 'drafting',
    autoSaveChanges: false,
    profiles: [
      getBuiltInWorkspaceProfile('drafting'),
      getBuiltInWorkspaceProfile('classic'),
      getBuiltInWorkspaceProfile('modeling3d'),
      getBuiltInWorkspaceProfile('world3d'),
    ],
  };
}

function sanitizeSingleToolbar(
  id: ToolbarId,
  raw: Partial<SingleToolbarConfig> | undefined,
  fallback: SingleToolbarConfig
): SingleToolbarConfig {
  if (!raw || typeof raw !== 'object') {
    return {
      ...fallback,
      toolOrder: [...fallback.toolOrder],
      hiddenToolIds: [...fallback.hiddenToolIds],
    };
  }
  const masterIds = new Set(TOOLBAR_MASTER_TOOLS[id].map((t) => t.id));
  const rawOrder = Array.isArray(raw.toolOrder)
    ? raw.toolOrder.filter(
        (x): x is CadCommandId => typeof x === 'string' && masterIds.has(x as CadCommandId)
      )
    : fallback.toolOrder;
  const mergedOrder = [...rawOrder];
  for (const mId of fallback.toolOrder) {
    if (!mergedOrder.includes(mId)) mergedOrder.push(mId);
  }
  const hiddenToolIds = Array.isArray(raw.hiddenToolIds)
    ? raw.hiddenToolIds.filter(
        (x): x is CadCommandId => typeof x === 'string' && masterIds.has(x as CadCommandId)
      )
    : [...fallback.hiddenToolIds];

  const dock: ToolbarDockSide =
    raw.dock === 'left' ||
    raw.dock === 'right' ||
    raw.dock === 'top' ||
    raw.dock === 'bottom' ||
    raw.dock === 'floating'
      ? raw.dock
      : fallback.dock;
  const iconSize: ToolbarIconSize =
    raw.iconSize === 'compact' || raw.iconSize === 'standard' || raw.iconSize === 'large'
      ? raw.iconSize
      : fallback.iconSize;
  const floatOrientation: ToolbarFloatOrientation =
    raw.floatOrientation === 'horizontal' || raw.floatOrientation === 'vertical'
      ? raw.floatOrientation
      : fallback.floatOrientation || 'horizontal';

  return {
    id,
    title: fallback.title,
    visible: typeof raw.visible === 'boolean' ? raw.visible : fallback.visible,
    collapsed: typeof raw.collapsed === 'boolean' ? raw.collapsed : Boolean(fallback.collapsed),
    dock,
    columns: raw.columns === 2 ? 2 : 1,
    iconSize,
    showLabels: Boolean(raw.showLabels),
    floatX: typeof raw.floatX === 'number' && Number.isFinite(raw.floatX) ? raw.floatX : fallback.floatX,
    floatY: typeof raw.floatY === 'number' && Number.isFinite(raw.floatY) ? raw.floatY : fallback.floatY,
    floatOrientation,
    layoutVersion: fallback.layoutVersion,
    toolOrder: mergedOrder,
    hiddenToolIds,
  };
}

function sanitizePanelDock(
  raw: Partial<WorkspacePanelDockConfig> | undefined,
  fallback: WorkspacePanelDockConfig
): WorkspacePanelDockConfig {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  const dock: PanelDockSide =
    raw.dock === 'left' || raw.dock === 'right' || raw.dock === 'floating' ? raw.dock : fallback.dock;
  const activeTab: DockingPanelTab =
    raw.activeTab === 'layers' ||
    raw.activeTab === 'properties' ||
    raw.activeTab === 'blocks' ||
    raw.activeTab === 'groups' ||
    raw.activeTab === 'xrefs' ||
    raw.activeTab === 'markups' ||
    raw.activeTab === 'design' ||
    raw.activeTab === 'explorer' ||
    raw.activeTab === 'civil3d'
      ? raw.activeTab
      : fallback.activeTab;

  return {
    visible: typeof raw.visible === 'boolean' ? raw.visible : fallback.visible,
    collapsed: typeof raw.collapsed === 'boolean' ? raw.collapsed : Boolean(fallback.collapsed),
    activeTab,
    dock,
    width:
      typeof raw.width === 'number' && Number.isFinite(raw.width)
        ? Math.max(228, Math.min(460, Math.round(raw.width)))
        : fallback.width,
    floatX:
      typeof raw.floatX === 'number' && Number.isFinite(raw.floatX)
        ? Math.max(0, Math.round(raw.floatX))
        : fallback.floatX,
    floatY:
      typeof raw.floatY === 'number' && Number.isFinite(raw.floatY)
        ? Math.max(0, Math.round(raw.floatY))
        : fallback.floatY,
    floatHeight:
      typeof raw.floatHeight === 'number' && Number.isFinite(raw.floatHeight)
        ? Math.max(280, Math.min(820, Math.round(raw.floatHeight)))
        : fallback.floatHeight,
  };
}

function sanitizeProfile(
  raw: Partial<WorkspaceProfile> | undefined,
  fallback: WorkspaceProfile
): WorkspaceProfile {
  if (!raw || typeof raw !== 'object') return cloneWorkspaceProfile(fallback);
  const basePreset: WorkspaceBasePreset =
    raw.basePreset === 'classic' ||
    raw.basePreset === 'modeling3d' ||
    raw.basePreset === 'world3d' ||
    raw.basePreset === 'drafting'
      ? raw.basePreset
      : fallback.basePreset;
  const moduleMode: WorkspaceModuleMode =
    raw.moduleMode === '2d' || raw.moduleMode === '3d' || raw.moduleMode === 'split'
      ? raw.moduleMode
      : fallback.moduleMode;

  const toolbars = {} as WorkspaceToolbarConfig;
  for (const tbId of ALL_TOOLBAR_IDS) {
    toolbars[tbId] = sanitizeSingleToolbar(
      tbId,
      raw.toolbarConfig?.[tbId],
      fallback.toolbarConfig[tbId]
    );
  }

  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : fallback.id,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : fallback.name,
    builtIn: fallback.builtIn,
    basePreset,
    moduleMode,
    ribbonCollapsed:
      typeof raw.ribbonCollapsed === 'boolean' ? raw.ribbonCollapsed : fallback.ribbonCollapsed,
    showFileTabs:
      typeof raw.showFileTabs === 'boolean' ? raw.showFileTabs : fallback.showFileTabs,
    showLayoutTabs:
      typeof raw.showLayoutTabs === 'boolean' ? raw.showLayoutTabs : fallback.showLayoutTabs,
    showCommandLine:
      typeof raw.showCommandLine === 'boolean' ? raw.showCommandLine : fallback.showCommandLine,
    toolbarConfig: toolbars,
    panelDockConfig: sanitizePanelDock(raw.panelDockConfig, fallback.panelDockConfig),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : fallback.updatedAt,
  };
}

export function loadWorkspaceSystemState(): WorkspaceSystemState {
  const def = getDefaultWorkspaceSystemState();
  try {
    if (typeof window === 'undefined' || !window.localStorage) return def;
    const raw = window.localStorage.getItem(WORKSPACE_SYSTEM_STORAGE_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<WorkspaceSystemState>;
    const rawProfiles = Array.isArray(parsed.profiles) ? parsed.profiles : [];
    const byId = new Map<string, Partial<WorkspaceProfile>>();
    for (const p of rawProfiles) {
      if (p && typeof p.id === 'string' && p.id.trim()) {
        byId.set(p.id.trim(), p);
      }
    }

    const builtInProfiles: WorkspaceProfile[] = BUILT_IN_WORKSPACE_IDS.map((bId) => {
      const builtInFallback = getBuiltInWorkspaceProfile(bId);
      const saved = byId.get(bId);
      const sanitized = sanitizeProfile(saved, builtInFallback);
      return {
        ...sanitized,
        id: bId,
        name: builtInFallback.name,
        builtIn: true,
      };
    });

    const builtInSet = new Set<string>(BUILT_IN_WORKSPACE_IDS);
    const customProfiles: WorkspaceProfile[] = [];
    for (const rawP of rawProfiles) {
      if (!rawP || typeof rawP.id !== 'string' || !rawP.id.trim()) continue;
      if (builtInSet.has(rawP.id.trim())) continue;
      const basePreset: WorkspaceBasePreset =
        rawP.basePreset === 'classic' ||
        rawP.basePreset === 'modeling3d' ||
        rawP.basePreset === 'world3d'
          ? rawP.basePreset
          : 'drafting';
      const fallback = {
        ...getBuiltInWorkspaceProfile(basePreset),
        id: rawP.id.trim(),
        name: typeof rawP.name === 'string' && rawP.name.trim() ? rawP.name.trim() : 'Custom Workspace',
        builtIn: false,
      };
      customProfiles.push({
        ...sanitizeProfile(rawP, fallback),
        builtIn: false,
      });
    }

    const profiles = [...builtInProfiles, ...customProfiles];
    const validIds = new Set(profiles.map((p) => p.id));
    const activeWorkspaceId =
      typeof parsed.activeWorkspaceId === 'string' && validIds.has(parsed.activeWorkspaceId)
        ? parsed.activeWorkspaceId
        : 'drafting';
    const myWorkspaceId =
      typeof parsed.myWorkspaceId === 'string' && validIds.has(parsed.myWorkspaceId)
        ? parsed.myWorkspaceId
        : 'drafting';

    return {
      activeWorkspaceId,
      myWorkspaceId,
      autoSaveChanges: Boolean(parsed.autoSaveChanges),
      profiles,
    };
  } catch {
    return def;
  }
}

export function saveWorkspaceSystemState(state: WorkspaceSystemState): StorageSaveResult {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ok: false, error: 'Browser localStorage unavailable.' };
    }
    window.localStorage.setItem(WORKSPACE_SYSTEM_STORAGE_KEY, JSON.stringify(state));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to save workspace configuration.',
    };
  }
}

export function getActiveWorkspaceProfile(state: WorkspaceSystemState): WorkspaceProfile {
  return (
    state.profiles.find((p) => p.id === state.activeWorkspaceId) ||
    state.profiles[0] ||
    getBuiltInWorkspaceProfile('drafting')
  );
}

export function updateProfileSnapshotInState(
  state: WorkspaceSystemState,
  profileId: string,
  snapshot: WorkspaceSnapshot
): WorkspaceSystemState {
  const cloned = cloneWorkspaceSnapshot(snapshot);
  const now = new Date().toISOString();
  return {
    ...state,
    profiles: state.profiles.map((p) =>
      p.id === profileId
        ? {
            ...p,
            ...cloned,
            updatedAt: now,
          }
        : p
    ),
  };
}

export function switchWorkspaceInState(
  state: WorkspaceSystemState,
  targetId: string,
  currentSnapshot?: WorkspaceSnapshot
): { nextState: WorkspaceSystemState; targetProfile: WorkspaceProfile } {
  let working = state;
  if (state.autoSaveChanges && currentSnapshot && state.activeWorkspaceId !== targetId) {
    working = updateProfileSnapshotInState(working, state.activeWorkspaceId, currentSnapshot);
  }
  const found =
    working.profiles.find((p) => p.id === targetId) ||
    working.profiles[0] ||
    getBuiltInWorkspaceProfile('drafting');
  const nextState: WorkspaceSystemState = {
    ...working,
    activeWorkspaceId: found.id,
  };
  return {
    nextState,
    targetProfile: cloneWorkspaceProfile(found),
  };
}

export function saveCurrentAsWorkspaceProfile(
  state: WorkspaceSystemState,
  rawName: string,
  snapshot: WorkspaceSnapshot,
  overwriteId?: string
): { nextState: WorkspaceSystemState; savedProfile: WorkspaceProfile } {
  const trimmedName = rawName.trim() || 'Custom Workspace';
  const now = new Date().toISOString();
  const cloned = cloneWorkspaceSnapshot(snapshot);

  const existingById = overwriteId
    ? state.profiles.find((p) => p.id === overwriteId)
    : undefined;
  const existingCustomByName = !existingById
    ? state.profiles.find(
        (p) => !p.builtIn && p.name.toLowerCase() === trimmedName.toLowerCase()
      )
    : undefined;
  const targetExisting = existingById || existingCustomByName;

  if (targetExisting) {
    const updated: WorkspaceProfile = {
      ...targetExisting,
      ...cloned,
      name: targetExisting.builtIn ? targetExisting.name : trimmedName,
      updatedAt: now,
    };
    const nextState: WorkspaceSystemState = {
      ...state,
      activeWorkspaceId: updated.id,
      profiles: state.profiles.map((p) => (p.id === updated.id ? updated : p)),
    };
    return { nextState, savedProfile: cloneWorkspaceProfile(updated) };
  }

  const slug = trimmedName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 28);
  const newId = `ws_${slug || 'custom'}_${Date.now().toString(36)}`;
  const created: WorkspaceProfile = {
    id: newId,
    name: trimmedName,
    builtIn: false,
    ...cloned,
    updatedAt: now,
  };
  const nextState: WorkspaceSystemState = {
    ...state,
    activeWorkspaceId: created.id,
    profiles: [...state.profiles, created],
  };
  return { nextState, savedProfile: cloneWorkspaceProfile(created) };
}

export function renameCustomWorkspaceProfile(
  state: WorkspaceSystemState,
  id: string,
  rawName: string
): WorkspaceSystemState {
  const trimmed = rawName.trim();
  if (!trimmed) return state;
  return {
    ...state,
    profiles: state.profiles.map((p) =>
      p.id === id && !p.builtIn
        ? { ...p, name: trimmed, updatedAt: new Date().toISOString() }
        : p
    ),
  };
}

export function deleteCustomWorkspaceProfile(
  state: WorkspaceSystemState,
  id: string
): WorkspaceSystemState {
  const target = state.profiles.find((p) => p.id === id);
  if (!target || target.builtIn) return state;
  const remaining = state.profiles.filter((p) => p.id !== id);
  const activeWorkspaceId =
    state.activeWorkspaceId === id ? 'drafting' : state.activeWorkspaceId;
  const myWorkspaceId = state.myWorkspaceId === id ? 'drafting' : state.myWorkspaceId;
  return {
    ...state,
    activeWorkspaceId,
    myWorkspaceId,
    profiles: remaining,
  };
}

export function moveCustomWorkspaceProfile(
  state: WorkspaceSystemState,
  id: string,
  delta: -1 | 1
): WorkspaceSystemState {
  const builtIns = state.profiles.filter((p) => p.builtIn);
  const customs = state.profiles.filter((p) => !p.builtIn);
  const idx = customs.findIndex((p) => p.id === id);
  if (idx < 0) return state;
  const nextIdx = idx + delta;
  if (nextIdx < 0 || nextIdx >= customs.length) return state;
  const copy = [...customs];
  const [moved] = copy.splice(idx, 1);
  copy.splice(nextIdx, 0, moved);
  return {
    ...state,
    profiles: [...builtIns, ...copy],
  };
}

export function resetBuiltInWorkspaceProfile(
  state: WorkspaceSystemState,
  id: BuiltInWorkspaceId
): { nextState: WorkspaceSystemState; resetProfile: WorkspaceProfile } {
  const fresh = getBuiltInWorkspaceProfile(id);
  const nextState: WorkspaceSystemState = {
    ...state,
    profiles: state.profiles.map((p) => (p.id === id ? fresh : p)),
  };
  return {
    nextState,
    resetProfile: cloneWorkspaceProfile(fresh),
  };
}
