import {
  ALL_TOOLBAR_IDS,
  type DockingPanelTab,
  type PanelDockSide,
  type SingleToolbarConfig,
  type ToolbarDockSide,
  type ToolbarId,
  type WorkspacePanelDockConfig,
  type WorkspaceToolbarConfig,
} from './toolbarConfig';

export type CommandLineDockSide = 'bottom' | 'top' | 'floating';

export const ALL_PANEL_TABS: DockingPanelTab[] = [
  'layers',
  'properties',
  'civil3d',
  'blocks',
  'groups',
  'xrefs',
  'markups',
  'design',
  'explorer',
];

export const PANEL_TAB_LABELS: Record<DockingPanelTab, string> = {
  layers: 'Layers',
  properties: 'Properties',
  civil3d: 'Civil 3D',
  blocks: 'Blocks',
  groups: 'Groups',
  xrefs: 'XREFs',
  markups: 'Markups',
  design: 'Design',
  explorer: 'Explorer',
};

export interface UiArchitectureState {
  lockUi: boolean;
  showRibbon: boolean;
  showStatusBar: boolean;
  showQuickAccessBar: boolean;
  commandLineDock: CommandLineDockSide;
  commandLineExpanded: boolean;
  commandLineHeight: number;
  commandLineFloatX: number;
  commandLineFloatY: number;
  commandLineFloatWidth: number;
  panelTabOrder: DockingPanelTab[];
  hiddenPanelTabs: DockingPanelTab[];
  realTimePreview: boolean;
  crossTabSync: boolean;
}

export const UI_ARCH_STORAGE_KEY = 'cadmaster_ui_arch_v1';
export const UI_SYNC_CHANNEL_NAME = 'cadmaster_ui_sync_v1';
export const UI_SYNC_STORAGE_KEY = 'cadmaster_ui_sync_evt_v1';

export const DEFAULT_UI_ARCHITECTURE: UiArchitectureState = {
  lockUi: false,
  showRibbon: true,
  showStatusBar: true,
  showQuickAccessBar: true,
  commandLineDock: 'bottom',
  commandLineExpanded: false,
  commandLineHeight: 132,
  commandLineFloatX: 120,
  commandLineFloatY: 420,
  commandLineFloatWidth: 680,
  panelTabOrder: [...ALL_PANEL_TABS],
  hiddenPanelTabs: [],
  realTimePreview: true,
  crossTabSync: true,
};

const VALID_PANEL_TABS = new Set<string>(ALL_PANEL_TABS);

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function sanitizePanelTabOrder(raw: unknown): DockingPanelTab[] {
  const seen = new Set<DockingPanelTab>();
  const out: DockingPanelTab[] = [];
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string' && VALID_PANEL_TABS.has(item)) {
        const tab = item as DockingPanelTab;
        if (!seen.has(tab)) {
          seen.add(tab);
          out.push(tab);
        }
      }
    }
  }
  for (const tab of ALL_PANEL_TABS) {
    if (!seen.has(tab)) out.push(tab);
  }
  return out;
}

export function sanitizeHiddenPanelTabs(raw: unknown): DockingPanelTab[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<DockingPanelTab>();
  const out: DockingPanelTab[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && VALID_PANEL_TABS.has(item)) {
      const tab = item as DockingPanelTab;
      if (!seen.has(tab)) {
        seen.add(tab);
        out.push(tab);
      }
    }
  }
  // Never hide every single tab; keep at least one accessible.
  if (out.length >= ALL_PANEL_TABS.length) {
    return out.slice(0, ALL_PANEL_TABS.length - 1);
  }
  return out;
}

export function sanitizeUiArchitecture(raw: unknown): UiArchitectureState {
  const obj = raw && typeof raw === 'object' ? (raw as Partial<UiArchitectureState>) : {};
  const commandLineDock: CommandLineDockSide =
    obj.commandLineDock === 'bottom' || obj.commandLineDock === 'top' || obj.commandLineDock === 'floating'
      ? obj.commandLineDock
      : DEFAULT_UI_ARCHITECTURE.commandLineDock;
  return {
    lockUi: typeof obj.lockUi === 'boolean' ? obj.lockUi : DEFAULT_UI_ARCHITECTURE.lockUi,
    showRibbon: typeof obj.showRibbon === 'boolean' ? obj.showRibbon : DEFAULT_UI_ARCHITECTURE.showRibbon,
    showStatusBar:
      typeof obj.showStatusBar === 'boolean' ? obj.showStatusBar : DEFAULT_UI_ARCHITECTURE.showStatusBar,
    showQuickAccessBar:
      typeof obj.showQuickAccessBar === 'boolean'
        ? obj.showQuickAccessBar
        : DEFAULT_UI_ARCHITECTURE.showQuickAccessBar,
    commandLineDock,
    commandLineExpanded:
      typeof obj.commandLineExpanded === 'boolean'
        ? obj.commandLineExpanded
        : DEFAULT_UI_ARCHITECTURE.commandLineExpanded,
    commandLineHeight: clampInt(obj.commandLineHeight, 72, 360, DEFAULT_UI_ARCHITECTURE.commandLineHeight),
    commandLineFloatX: clampInt(obj.commandLineFloatX, 0, 4000, DEFAULT_UI_ARCHITECTURE.commandLineFloatX),
    commandLineFloatY: clampInt(obj.commandLineFloatY, 0, 3000, DEFAULT_UI_ARCHITECTURE.commandLineFloatY),
    commandLineFloatWidth: clampInt(
      obj.commandLineFloatWidth,
      360,
      1280,
      DEFAULT_UI_ARCHITECTURE.commandLineFloatWidth
    ),
    panelTabOrder: sanitizePanelTabOrder(obj.panelTabOrder),
    hiddenPanelTabs: sanitizeHiddenPanelTabs(obj.hiddenPanelTabs),
    realTimePreview:
      typeof obj.realTimePreview === 'boolean'
        ? obj.realTimePreview
        : DEFAULT_UI_ARCHITECTURE.realTimePreview,
    crossTabSync:
      typeof obj.crossTabSync === 'boolean' ? obj.crossTabSync : DEFAULT_UI_ARCHITECTURE.crossTabSync,
  };
}

export function loadUiArchitecture(): UiArchitectureState {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_UI_ARCHITECTURE, panelTabOrder: [...ALL_PANEL_TABS], hiddenPanelTabs: [] };
    }
    const raw = window.localStorage.getItem(UI_ARCH_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_UI_ARCHITECTURE, panelTabOrder: [...ALL_PANEL_TABS], hiddenPanelTabs: [] };
    }
    return sanitizeUiArchitecture(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_UI_ARCHITECTURE, panelTabOrder: [...ALL_PANEL_TABS], hiddenPanelTabs: [] };
  }
}

export function saveUiArchitecture(state: UiArchitectureState): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.setItem(UI_ARCH_STORAGE_KEY, JSON.stringify(sanitizeUiArchitecture(state)));
    return true;
  } catch {
    return false;
  }
}

export function toggleHiddenPanelTab(
  currentHidden: readonly DockingPanelTab[],
  tab: DockingPanelTab
): DockingPanelTab[] {
  const has = currentHidden.includes(tab);
  if (has) {
    return currentHidden.filter((t) => t !== tab);
  }
  if (currentHidden.length >= ALL_PANEL_TABS.length - 1) {
    return [...currentHidden];
  }
  return [...currentHidden, tab];
}

export function reorderArray<T>(list: readonly T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= list.length ||
    toIndex >= list.length
  ) {
    return [...list];
  }
  const next = [...list];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function reorderById<T>(list: readonly T[], activeId: T, targetId: T): T[] {
  if (activeId === targetId) return [...list];
  const fromIdx = list.indexOf(activeId);
  const toIdx = list.indexOf(targetId);
  if (fromIdx < 0 || toIdx < 0) return [...list];
  return reorderArray(list, fromIdx, toIdx);
}

export function getOrderedToolbarIds(
  config: WorkspaceToolbarConfig,
  dock: ToolbarDockSide,
  onlyVisible = true
): ToolbarId[] {
  return ALL_TOOLBAR_IDS.filter((id) => {
    const item = config[id];
    if (!item) return false;
    if (onlyVisible && !item.visible) return false;
    return item.dock === dock;
  }).sort((a, b) => {
    const oa = typeof config[a]?.order === 'number' ? (config[a].order as number) : ALL_TOOLBAR_IDS.indexOf(a);
    const ob = typeof config[b]?.order === 'number' ? (config[b].order as number) : ALL_TOOLBAR_IDS.indexOf(b);
    if (oa !== ob) return oa - ob;
    return ALL_TOOLBAR_IDS.indexOf(a) - ALL_TOOLBAR_IDS.indexOf(b);
  });
}

export function reorderToolbarWithinDock(
  config: WorkspaceToolbarConfig,
  activeId: ToolbarId,
  targetId: ToolbarId,
  dock: ToolbarDockSide
): WorkspaceToolbarConfig {
  const ordered = getOrderedToolbarIds(config, dock, false);
  const ensured = ordered.includes(activeId) ? ordered : [...ordered, activeId];
  const reordered = reorderById(ensured, activeId, targetId);
  const next: WorkspaceToolbarConfig = { ...config };
  reordered.forEach((id, idx) => {
    next[id] = {
      ...next[id],
      dock: id === activeId ? dock : next[id].dock,
      order: idx,
    };
  });
  return next;
}

export function setToolbarOrderList(
  config: WorkspaceToolbarConfig,
  orderedIds: readonly ToolbarId[]
): WorkspaceToolbarConfig {
  const next: WorkspaceToolbarConfig = { ...config };
  const seen = new Set<ToolbarId>();
  let idx = 0;
  for (const id of orderedIds) {
    if (!next[id] || seen.has(id)) continue;
    seen.add(id);
    next[id] = { ...(next[id] as SingleToolbarConfig), order: idx++ };
  }
  for (const id of ALL_TOOLBAR_IDS) {
    if (!seen.has(id) && next[id]) {
      next[id] = { ...(next[id] as SingleToolbarConfig), order: idx++ };
    }
  }
  return next;
}

export interface DockRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
}

export type DockDragKind = 'toolbar' | 'panel' | 'command_line';

export function resolveDockTarget(
  kind: DockDragKind,
  pointerX: number,
  pointerY: number,
  rect: DockRect | null | undefined,
  edgeThresholdX = 96,
  edgeThresholdY = 72
): ToolbarDockSide | PanelDockSide | CommandLineDockSide {
  if (!rect || rect.width <= 0 || rect.height <= 0) return 'floating';
  const clampedX = Math.max(28, Math.min(edgeThresholdX, Math.round(rect.width * 0.16)));
  const clampedY = Math.max(24, Math.min(edgeThresholdY, Math.round(rect.height * 0.16)));

  if (kind === 'command_line') {
    if (pointerY <= rect.top + clampedY) return 'top';
    if (pointerY >= rect.bottom - clampedY) return 'bottom';
    return 'floating';
  }

  if (pointerX <= rect.left + clampedX) return 'left';
  if (pointerX >= rect.right - clampedX) return 'right';
  if (kind === 'toolbar') {
    if (pointerY <= rect.top + clampedY) return 'top';
    if (pointerY >= rect.bottom - clampedY) return 'bottom';
  }
  return 'floating';
}

export interface UiChromeVisibilityPatch {
  showFileTabs?: boolean;
  showLayoutTabs?: boolean;
  showCommandLine?: boolean;
  ribbonCollapsed?: boolean;
  cleanScreen?: boolean;
}

export interface UiSyncMessage {
  sourceId: string;
  ts: number;
  kind: 'ui_arch' | 'toolbar_config' | 'panel_dock' | 'chrome_vis';
  payload:
    | UiArchitectureState
    | WorkspaceToolbarConfig
    | WorkspacePanelDockConfig
    | UiChromeVisibilityPatch;
}

const TAB_INSTANCE_ID = `tab_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;

let cachedChannel: BroadcastChannel | null | undefined;
function getSyncChannel(): BroadcastChannel | null {
  if (cachedChannel !== undefined) return cachedChannel;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      cachedChannel = new BroadcastChannel(UI_SYNC_CHANNEL_NAME);
      return cachedChannel;
    }
  } catch {
    // Fallback to localStorage storage events
  }
  cachedChannel = null;
  return null;
}

export function getUiSyncSourceId(): string {
  return TAB_INSTANCE_ID;
}

export function broadcastUiSync(
  kind: UiSyncMessage['kind'],
  payload: UiSyncMessage['payload']
): void {
  const msg: UiSyncMessage = {
    sourceId: TAB_INSTANCE_ID,
    ts: Date.now(),
    kind,
    payload,
  };
  const ch = getSyncChannel();
  if (ch) {
    try {
      ch.postMessage(msg);
      return;
    } catch {
      // fall through to storage event
    }
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(UI_SYNC_STORAGE_KEY, JSON.stringify(msg));
    }
  } catch {
    // Ignore quota or unavailable storage
  }
}

export function subscribeUiSync(onMessage: (msg: UiSyncMessage) => void): () => void {
  const handleParsed = (raw: unknown) => {
    if (!raw || typeof raw !== 'object') return;
    const msg = raw as Partial<UiSyncMessage>;
    if (!msg.sourceId || msg.sourceId === TAB_INSTANCE_ID) return;
    if (
      msg.kind !== 'ui_arch' &&
      msg.kind !== 'toolbar_config' &&
      msg.kind !== 'panel_dock' &&
      msg.kind !== 'chrome_vis'
    ) {
      return;
    }
    onMessage(msg as UiSyncMessage);
  };

  const ch = getSyncChannel();
  const onBcMessage = (ev: MessageEvent) => handleParsed(ev.data);
  if (ch) {
    ch.addEventListener('message', onBcMessage);
  }

  const onStorage = (ev: StorageEvent) => {
    if (ev.key !== UI_SYNC_STORAGE_KEY || !ev.newValue) return;
    try {
      handleParsed(JSON.parse(ev.newValue));
    } catch {
      // Ignore malformed JSON
    }
  };

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('storage', onStorage);
  }

  return () => {
    if (ch) ch.removeEventListener('message', onBcMessage);
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('storage', onStorage);
    }
  };
}
