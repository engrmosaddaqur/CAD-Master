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
    if (typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent(SHORTCUTS_UPDATED_EVENT, { detail: list }));
    }
  } catch {
    // ignore storage errors
  }
}

export const SHORTCUTS_UPDATED_EVENT = 'cadmaster:shortcuts-updated';

export interface KeyboardEventLike {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}

export function formatKeyboardEventCombo(ev: KeyboardEventLike): string {
  const parts: string[] = [];
  if (ev.ctrlKey) parts.push('Ctrl');
  if (ev.altKey) parts.push('Alt');
  if (ev.shiftKey) parts.push('Shift');
  if (ev.metaKey) parts.push('Cmd');
  const rawKey = ev.key === ' ' ? 'SPACE' : ev.key.toUpperCase();
  if (!['CONTROL', 'ALT', 'SHIFT', 'META'].includes(rawKey)) {
    parts.push(rawKey);
  }
  return parts.join('+');
}

export function matchKeyboardEventToShortcut(
  ev: KeyboardEventLike,
  entries: CustomShortcutEntry[],
  inInput: boolean
): CustomShortcutEntry | null {
  const hasModifier = ev.ctrlKey || ev.metaKey || ev.altKey;
  if (inInput && !hasModifier) return null;
  const pressed = normalizeShortcutCombo(formatKeyboardEventCombo(ev)).toLowerCase();
  if (!pressed) return null;

  for (const entry of entries) {
    const bound = normalizeShortcutCombo(entry.shortcut).toLowerCase();
    if (!bound) continue;
    // Allow Ctrl+ bindings to match Cmd+ on macOS automatically
    const boundMac = bound.startsWith('ctrl+') ? `cmd+${bound.slice(5)}` : bound;
    if (pressed === bound || pressed === boundMac) {
      // Require modifier for single-key bindings when in input (already guarded)
      if (!hasModifier && bound.includes('+')) continue;
      return entry;
    }
  }
  return null;
}

export function getShortcutForCommand(
  command: string,
  entries?: CustomShortcutEntry[]
): string | null {
  const target = command.trim().toUpperCase();
  const list = entries || loadCustomShortcuts();
  const hit = list.find((e) => e.command.toUpperCase() === target);
  return hit?.shortcut ? normalizeShortcutCombo(hit.shortcut) : null;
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

export function normalizeShortcutCombo(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned) return '';
  const parts = cleaned
    .split('+')
    .map((p) => p.trim())
    .filter(Boolean);
  const modifiers: string[] = [];
  let key = '';
  for (const part of parts) {
    const low = part.toLowerCase();
    if (low === 'ctrl' || low === 'control') {
      if (!modifiers.includes('Ctrl')) modifiers.push('Ctrl');
    } else if (low === 'alt' || low === 'option') {
      if (!modifiers.includes('Alt')) modifiers.push('Alt');
    } else if (low === 'shift') {
      if (!modifiers.includes('Shift')) modifiers.push('Shift');
    } else if (low === 'meta' || low === 'cmd' || low === 'command') {
      if (!modifiers.includes('Cmd')) modifiers.push('Cmd');
    } else {
      key = part.length === 1 ? part.toUpperCase() : part.toUpperCase();
    }
  }
  return [...modifiers, key].filter(Boolean).join('+');
}

export function detectShortcutConflicts(
  list: CustomShortcutEntry[]
): Map<string, string[]> {
  const byCombo = new Map<string, CustomShortcutEntry[]>();
  for (const entry of list) {
    const norm = normalizeShortcutCombo(entry.shortcut).toLowerCase();
    if (!norm) continue;
    const bucket = byCombo.get(norm) || [];
    bucket.push(entry);
    byCombo.set(norm, bucket);
  }
  const conflicts = new Map<string, string[]>();
  for (const [, entries] of byCombo) {
    if (entries.length < 2) continue;
    for (const entry of entries) {
      conflicts.set(
        entry.actionId,
        entries.filter((other) => other.actionId !== entry.actionId).map((o) => o.label)
      );
    }
  }
  return conflicts;
}

export function resetShortcutsToDefault(): CustomShortcutEntry[] {
  const fresh = DEFAULT_SHORTCUTS.map((entry) => ({ ...entry }));
  saveCustomShortcuts(fresh);
  return fresh;
}

