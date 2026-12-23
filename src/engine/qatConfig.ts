/**
 * Customizable Quick Access Toolbar (QAT) configuration with localStorage persistence.
 */

export type QatItemId =
  | 'new'
  | 'open'
  | 'save'
  | 'save_as'
  | 'plot'
  | 'undo'
  | 'redo'
  | 'palette'
  | 'export_dxf'
  | 'dimensions'
  | 'layouts'
  | 'shortcuts';

export interface QatItemMeta {
  id: QatItemId;
  label: string;
  shortcut?: string;
  description: string;
  defaultVisible: boolean;
}

export interface QatConfigState {
  version: 1;
  order: QatItemId[];
  visible: Record<QatItemId, boolean>;
}

export const QAT_STORAGE_KEY = 'cadmaster_qat_config_v1';

export const QAT_CATALOG: QatItemMeta[] = [
  { id: 'new', label: 'New Drawing', shortcut: 'Ctrl+N', description: 'Create a new blank drawing tab', defaultVisible: true },
  { id: 'open', label: 'Open File', shortcut: 'Ctrl+O', description: 'Open or browse drawings', defaultVisible: true },
  { id: 'save', label: 'Save', shortcut: 'Ctrl+S', description: 'Save current drawing', defaultVisible: true },
  { id: 'save_as', label: 'Save As', description: 'Save drawing with a new name or format', defaultVisible: false },
  { id: 'plot', label: 'Print / Plot', shortcut: 'Ctrl+P', description: 'Plot drawing to PDF or printer', defaultVisible: true },
  { id: 'undo', label: 'Undo', shortcut: 'Ctrl+Z', description: 'Undo last change', defaultVisible: true },
  { id: 'redo', label: 'Redo', shortcut: 'Ctrl+Y', description: 'Redo undone change', defaultVisible: true },
  { id: 'palette', label: 'Command Palette', shortcut: 'Ctrl+K', description: 'Search and run any command', defaultVisible: false },
  { id: 'export_dxf', label: 'Export DXF', description: 'Export current drawing as DXF', defaultVisible: false },
  { id: 'dimensions', label: 'Panel Dimensions', description: 'Configure split pane and panel sizes', defaultVisible: false },
  { id: 'layouts', label: 'Workspace Layouts', description: 'Save and restore custom layouts', defaultVisible: false },
  { id: 'shortcuts', label: 'Keyboard Shortcuts', description: 'Manage custom keybindings', defaultVisible: false },
];

const VALID_IDS = new Set<QatItemId>(QAT_CATALOG.map((item) => item.id));

export function createDefaultQatConfig(): QatConfigState {
  const visible = {} as Record<QatItemId, boolean>;
  for (const item of QAT_CATALOG) {
    visible[item.id] = item.defaultVisible;
  }
  return {
    version: 1,
    order: QAT_CATALOG.map((item) => item.id),
    visible,
  };
}

export function loadQatConfig(): QatConfigState {
  const fallback = createDefaultQatConfig();
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(QAT_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<QatConfigState>;
    if (!parsed || typeof parsed !== 'object') return fallback;

    const seen = new Set<QatItemId>();
    const order: QatItemId[] = [];
    if (Array.isArray(parsed.order)) {
      for (const id of parsed.order) {
        if (VALID_IDS.has(id as QatItemId) && !seen.has(id as QatItemId)) {
          seen.add(id as QatItemId);
          order.push(id as QatItemId);
        }
      }
    }
    for (const item of QAT_CATALOG) {
      if (!seen.has(item.id)) order.push(item.id);
    }

    const visible = { ...fallback.visible };
    if (parsed.visible && typeof parsed.visible === 'object') {
      for (const item of QAT_CATALOG) {
        const val = parsed.visible[item.id];
        if (typeof val === 'boolean') visible[item.id] = val;
      }
    }

    return { version: 1, order, visible };
  } catch {
    return fallback;
  }
}

export function saveQatConfig(config: QatConfigState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(QAT_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage quota errors
  }
}

export function toggleQatItem(config: QatConfigState, id: QatItemId): QatConfigState {
  return {
    ...config,
    visible: {
      ...config.visible,
      [id]: !config.visible[id],
    },
  };
}

export function moveQatItem(
  config: QatConfigState,
  id: QatItemId,
  direction: -1 | 1
): QatConfigState {
  const idx = config.order.indexOf(id);
  if (idx === -1) return config;
  const targetIdx = idx + direction;
  if (targetIdx < 0 || targetIdx >= config.order.length) return config;
  const nextOrder = [...config.order];
  const [moved] = nextOrder.splice(idx, 1);
  nextOrder.splice(targetIdx, 0, moved);
  return { ...config, order: nextOrder };
}
