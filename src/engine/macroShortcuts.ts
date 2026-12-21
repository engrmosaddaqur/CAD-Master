export interface CustomShortcutEntry {
  actionId: string;
  label: string;
  command: string;
  shortcut: string;
}

export interface CommandMacroEntry {
  id: string;
  name: string;
  steps: string[];
  createdAt: string;
}

const SHORTCUTS_KEY = 'cadmaster_custom_shortcuts_v1';
const MACROS_KEY = 'cadmaster_command_macros_v1';

export const DEFAULT_SHORTCUTS: CustomShortcutEntry[] = [
  { actionId: 'line', label: 'Draw Line', command: 'LINE', shortcut: 'L' },
  { actionId: 'pline', label: 'Draw Polyline', command: 'PLINE', shortcut: 'PL' },
  { actionId: 'circle', label: 'Draw Circle', command: 'CIRCLE', shortcut: 'C' },
  { actionId: 'rect', label: 'Draw Rectangle', command: 'RECTANG', shortcut: 'REC' },
  { actionId: 'move', label: 'Move Objects', command: 'MOVE', shortcut: 'M' },
  { actionId: 'copy', label: 'Copy Objects', command: 'COPY', shortcut: 'CO' },
  { actionId: 'trim', label: 'Trim Geometry', command: 'TRIM', shortcut: 'TR' },
  { actionId: 'offset', label: 'Offset Curve', command: 'OFFSET', shortcut: 'O' },
  { actionId: 'palette', label: 'Command Palette', command: 'PALETTE', shortcut: 'Ctrl+K' },
  { actionId: 'save', label: 'Save Drawing (.dwg)', command: 'SAVE', shortcut: 'Ctrl+S' },
];

export const DEFAULT_MACROS: CommandMacroEntry[] = [
  {
    id: 'macro_extents_clean',
    name: 'Audit & Fit View',
    steps: ['OVERKILL', 'ZOOM_EXTENTS'],
    createdAt: new Date(0).toISOString(),
  },
  {
    id: 'macro_civil_start',
    name: 'Setup Corridor Site',
    steps: ['SAMPLE_WORLD3D', 'ZOOM_EXTENTS'],
    createdAt: new Date(0).toISOString(),
  },
];

export function loadCustomShortcuts(): CustomShortcutEntry[] {
  try {
    const raw = window.localStorage.getItem(SHORTCUTS_KEY);
    if (!raw) return DEFAULT_SHORTCUTS;
    const parsed = JSON.parse(raw) as CustomShortcutEntry[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_SHORTCUTS;
  } catch {
    return DEFAULT_SHORTCUTS;
  }
}

export function saveCustomShortcuts(list: CustomShortcutEntry[]): void {
  try {
    window.localStorage.setItem(SHORTCUTS_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

export function loadCommandMacros(): CommandMacroEntry[] {
  try {
    const raw = window.localStorage.getItem(MACROS_KEY);
    if (!raw) return DEFAULT_MACROS;
    const parsed = JSON.parse(raw) as CommandMacroEntry[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_MACROS;
  } catch {
    return DEFAULT_MACROS;
  }
}

export function saveCommandMacros(list: CommandMacroEntry[]): void {
  try {
    window.localStorage.setItem(MACROS_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}
