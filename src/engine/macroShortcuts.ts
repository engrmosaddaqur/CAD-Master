export type ShortcutCategory =
  | 'panels'
  | 'draw'
  | 'modify'
  | 'annotate'
  | 'measure'
  | 'view'
  | '3d'
  | 'aids'
  | 'file';

export type ShortcutTriggerKind = 'hotkey' | 'alias';

export interface CustomShortcutEntry {
  actionId: string;
  label: string;
  command: string;
  shortcut: string;
  category?: ShortcutCategory;
  kind?: ShortcutTriggerKind;
}

export interface CommandMacroEntry {
  id: string;
  name: string;
  steps: string[];
  createdAt: string;
}

export const SHORTCUT_CATEGORY_LABELS: Record<ShortcutCategory, string> = {
  panels: 'Panels',
  draw: 'Draw',
  modify: 'Modify',
  annotate: 'Annotate',
  measure: 'Measure',
  view: 'View & Zoom',
  '3d': '3D Modeling',
  aids: 'Drafting Aids',
  file: 'File & Edit',
};

const SHORTCUTS_KEY = 'cadmaster_custom_shortcuts_v1';
const MACROS_KEY = 'cadmaster_command_macros_v1';

export const DEFAULT_SHORTCUTS: CustomShortcutEntry[] = [
  // Panels & UI Chrome (AutoCAD palette hotkeys)
  { actionId: 'panel_layers', label: 'Layers Panel', command: 'PANEL_LAYERS', shortcut: 'Ctrl+7', category: 'panels', kind: 'hotkey' },
  { actionId: 'panel_properties', label: 'Properties Panel', command: 'PANEL_PROPERTIES', shortcut: 'Ctrl+1', category: 'panels', kind: 'hotkey' },
  { actionId: 'panel_blocks', label: 'Blocks & DesignCenter Panel', command: 'PANEL_BLOCKS', shortcut: 'Ctrl+2', category: 'panels', kind: 'hotkey' },
  { actionId: 'panel_actions', label: 'Quick Actions Palette', command: 'PANEL_ACTIONS', shortcut: 'Ctrl+3', category: 'panels', kind: 'hotkey' },
  { actionId: 'panel_drawings', label: 'Drawings / Sheet Set Panel', command: 'PANEL_DRAWINGS', shortcut: 'Ctrl+4', category: 'panels', kind: 'hotkey' },
  { actionId: 'panel_platform', label: 'Platform & Docs Panel', command: 'PANEL_PLATFORM', shortcut: 'Ctrl+5', category: 'panels', kind: 'hotkey' },
  { actionId: 'panel_command', label: 'Command Console Panel', command: 'PANEL_COMMAND', shortcut: 'Ctrl+6', category: 'panels', kind: 'hotkey' },
  { actionId: 'command_line', label: 'Command Line Bar', command: 'COMMANDLINE', shortcut: 'Ctrl+9', category: 'panels', kind: 'hotkey' },
  { actionId: 'toggle_autohide', label: 'Toggle Right Panel Auto-Hide', command: 'TOGGLE_AUTOHIDE', shortcut: 'Ctrl+Shift+H', category: 'panels', kind: 'hotkey' },
  { actionId: 'cleanscreen', label: 'Clean Screen Toggle', command: 'CLEANSCREEN', shortcut: 'Ctrl+0', category: 'panels', kind: 'hotkey' },
  { actionId: 'civil_toolspace', label: 'Civil Toolspace', command: 'CIVIL_TOOLSPACE', shortcut: 'Alt+T', category: 'panels', kind: 'hotkey' },
  { actionId: 'plan_profile', label: 'Plan & Profile Split', command: 'PLAN_PROFILE', shortcut: 'Ctrl+Shift+P', category: 'panels', kind: 'hotkey' },
  { actionId: 'palette', label: 'Command Palette', command: 'PALETTE', shortcut: 'Ctrl+K', category: 'panels', kind: 'hotkey' },
  { actionId: 'shortcuts_mgr', label: 'Keyboard Shortcut Manager', command: 'SHORTCUTS', shortcut: 'Ctrl+/', category: 'panels', kind: 'hotkey' },

  // Draw Tools (AutoCAD aliases)
  { actionId: 'line', label: 'Draw Line', command: 'LINE', shortcut: 'L', category: 'draw', kind: 'alias' },
  { actionId: 'pline', label: 'Draw Polyline', command: 'PLINE', shortcut: 'PL', category: 'draw', kind: 'alias' },
  { actionId: 'xline', label: 'Construction Line', command: 'XLINE', shortcut: 'XL', category: 'draw', kind: 'alias' },
  { actionId: 'mline', label: 'Multiline', command: 'MLINE', shortcut: 'ML', category: 'draw', kind: 'alias' },
  { actionId: 'circle', label: 'Draw Circle', command: 'CIRCLE', shortcut: 'C', category: 'draw', kind: 'alias' },
  { actionId: 'arc', label: 'Draw Arc', command: 'ARC', shortcut: 'A', category: 'draw', kind: 'alias' },
  { actionId: 'ellipse', label: 'Draw Ellipse', command: 'ELLIPSE', shortcut: 'EL', category: 'draw', kind: 'alias' },
  { actionId: 'rect', label: 'Draw Rectangle', command: 'RECTANG', shortcut: 'REC', category: 'draw', kind: 'alias' },
  { actionId: 'polygon', label: 'Draw Polygon', command: 'POLYGON', shortcut: 'POL', category: 'draw', kind: 'alias' },
  { actionId: 'spline', label: 'Draw Spline', command: 'SPLINE', shortcut: 'SPL', category: 'draw', kind: 'alias' },
  { actionId: 'point', label: 'Draw Point', command: 'POINT', shortcut: 'PO', category: 'draw', kind: 'alias' },
  { actionId: 'hatch', label: 'Hatch Fill', command: 'HATCH', shortcut: 'H', category: 'draw', kind: 'alias' },
  { actionId: 'gradient', label: 'Gradient Fill', command: 'GRADIENT', shortcut: 'GD', category: 'draw', kind: 'alias' },
  { actionId: 'boundary', label: 'Boundary Region', command: 'BOUNDARY', shortcut: 'BO', category: 'draw', kind: 'alias' },
  { actionId: 'revcloud', label: 'Revision Cloud', command: 'REVCLOUD', shortcut: 'REVC', category: 'draw', kind: 'alias' },
  { actionId: 'wipeout', label: 'Wipeout Mask', command: 'WIPEOUT', shortcut: 'WI', category: 'draw', kind: 'alias' },
  { actionId: 'block', label: 'Create Block', command: 'BLOCK', shortcut: 'B', category: 'draw', kind: 'alias' },
  { actionId: 'insert', label: 'Insert Block', command: 'INSERT', shortcut: 'I', category: 'draw', kind: 'alias' },
  { actionId: 'attdef', label: 'Attribute Definition', command: 'ATTDEF', shortcut: 'ATT', category: 'draw', kind: 'alias' },
  { actionId: 'table', label: 'Insert Table', command: 'TABLE', shortcut: 'TB', category: 'draw', kind: 'alias' },
  { actionId: 'text', label: 'Single-line Text', command: 'TEXT', shortcut: 'DT', category: 'draw', kind: 'alias' },
  { actionId: 'mtext', label: 'Multiline Text', command: 'MTEXT', shortcut: 'MT', category: 'draw', kind: 'alias' },

  // Modify Tools (AutoCAD aliases)
  { actionId: 'move', label: 'Move Objects', command: 'MOVE', shortcut: 'M', category: 'modify', kind: 'alias' },
  { actionId: 'copy', label: 'Copy Objects', command: 'COPY', shortcut: 'CO', category: 'modify', kind: 'alias' },
  { actionId: 'rotate', label: 'Rotate Objects', command: 'ROTATE', shortcut: 'RO', category: 'modify', kind: 'alias' },
  { actionId: 'scale', label: 'Scale Objects', command: 'SCALE', shortcut: 'SC', category: 'modify', kind: 'alias' },
  { actionId: 'mirror', label: 'Mirror Objects', command: 'MIRROR', shortcut: 'MI', category: 'modify', kind: 'alias' },
  { actionId: 'offset', label: 'Offset Curve', command: 'OFFSET', shortcut: 'O', category: 'modify', kind: 'alias' },
  { actionId: 'trim', label: 'Trim Geometry', command: 'TRIM', shortcut: 'TR', category: 'modify', kind: 'alias' },
  { actionId: 'extend', label: 'Extend Geometry', command: 'EXTEND', shortcut: 'EX', category: 'modify', kind: 'alias' },
  { actionId: 'fillet', label: 'Fillet Corner', command: 'FILLET', shortcut: 'F', category: 'modify', kind: 'alias' },
  { actionId: 'chamfer', label: 'Chamfer Corner', command: 'CHAMFER', shortcut: 'CHA', category: 'modify', kind: 'alias' },
  { actionId: 'stretch', label: 'Stretch Objects', command: 'STRETCH', shortcut: 'S', category: 'modify', kind: 'alias' },
  { actionId: 'break', label: 'Break Object', command: 'BREAK', shortcut: 'BR', category: 'modify', kind: 'alias' },
  { actionId: 'join', label: 'Join Curves', command: 'JOIN', shortcut: 'J', category: 'modify', kind: 'alias' },
  { actionId: 'explode', label: 'Explode Objects', command: 'EXPLODE', shortcut: 'X', category: 'modify', kind: 'alias' },
  { actionId: 'array', label: 'Array Pattern', command: 'ARRAY', shortcut: 'AR', category: 'modify', kind: 'alias' },
  { actionId: 'align', label: 'Align Objects', command: 'ALIGN', shortcut: 'AL', category: 'modify', kind: 'alias' },
  { actionId: 'lengthen', label: 'Lengthen Curve', command: 'LENGTHEN', shortcut: 'LEN', category: 'modify', kind: 'alias' },
  { actionId: 'matchprop', label: 'Match Properties', command: 'MATCHPROP', shortcut: 'MA', category: 'modify', kind: 'alias' },
  { actionId: 'erase', label: 'Erase Objects', command: 'ERASE', shortcut: 'E', category: 'modify', kind: 'alias' },
  { actionId: 'overkill', label: 'Overkill Cleanup', command: 'OVERKILL', shortcut: 'OK', category: 'modify', kind: 'alias' },
  { actionId: 'group', label: 'Group Objects', command: 'GROUP', shortcut: 'G', category: 'modify', kind: 'alias' },

  // Annotate & Dimensions
  { actionId: 'dimlinear', label: 'Linear Dimension', command: 'DIMLINEAR', shortcut: 'DLI', category: 'annotate', kind: 'alias' },
  { actionId: 'dimaligned', label: 'Aligned Dimension', command: 'DIMALIGNED', shortcut: 'DAL', category: 'annotate', kind: 'alias' },
  { actionId: 'dimangular', label: 'Angular Dimension', command: 'DIMANGULAR', shortcut: 'DAN', category: 'annotate', kind: 'alias' },
  { actionId: 'dimradius', label: 'Radius Dimension', command: 'DIMRADIUS', shortcut: 'DRA', category: 'annotate', kind: 'alias' },
  { actionId: 'dimdiameter', label: 'Diameter Dimension', command: 'DIMDIAMETER', shortcut: 'DDI', category: 'annotate', kind: 'alias' },
  { actionId: 'dimarc', label: 'Arc Length Dimension', command: 'DIMARC', shortcut: 'DAR', category: 'annotate', kind: 'alias' },
  { actionId: 'dimcontinue', label: 'Continue Dimension', command: 'DIMCONTINUE', shortcut: 'DCO', category: 'annotate', kind: 'alias' },
  { actionId: 'dimbaseline', label: 'Baseline Dimension', command: 'DIMBASELINE', shortcut: 'DBA', category: 'annotate', kind: 'alias' },
  { actionId: 'dimordinate', label: 'Ordinate Dimension', command: 'DIMORDINATE', shortcut: 'DOR', category: 'annotate', kind: 'alias' },
  { actionId: 'mleader', label: 'Multileader Callout', command: 'MLEADER', shortcut: 'MLD', category: 'annotate', kind: 'alias' },
  { actionId: 'dimstyle', label: 'Dimension Styles', command: 'DIMSTYLE', shortcut: 'D', category: 'annotate', kind: 'alias' },
  { actionId: 'style', label: 'Text Styles', command: 'STYLE', shortcut: 'ST', category: 'annotate', kind: 'alias' },

  // Measure & Inquiry
  { actionId: 'dist', label: 'Measure Distance', command: 'DIST', shortcut: 'DI', category: 'measure', kind: 'alias' },
  { actionId: 'area', label: 'Measure Area & Perimeter', command: 'AREA', shortcut: 'AA', category: 'measure', kind: 'alias' },
  { actionId: 'id_pt', label: 'ID Point Coordinates', command: 'ID', shortcut: 'ID', category: 'measure', kind: 'alias' },
  { actionId: 'find_alias', label: 'Find Text / Entity', command: 'FIND', shortcut: 'FI', category: 'measure', kind: 'alias' },

  // View & Zoom
  { actionId: 'pan', label: 'Pan Viewport', command: 'PAN', shortcut: 'P', category: 'view', kind: 'alias' },
  { actionId: 'zoom_extents', label: 'Zoom Extents', command: 'ZOOM_EXTENTS', shortcut: 'ZE', category: 'view', kind: 'alias' },
  { actionId: 'zoom_window', label: 'Zoom Window', command: 'ZOOM_WINDOW', shortcut: 'ZW', category: 'view', kind: 'alias' },
  { actionId: 'zoom_in', label: 'Zoom In', command: 'ZOOM_IN', shortcut: 'ZI', category: 'view', kind: 'alias' },
  { actionId: 'zoom_out', label: 'Zoom Out', command: 'ZOOM_OUT', shortcut: 'ZO', category: 'view', kind: 'alias' },
  { actionId: 'regen', label: 'Regenerate View', command: 'REGEN', shortcut: 'RE', category: 'view', kind: 'alias' },
  { actionId: 'regenall', label: 'Regenerate All Viewports', command: 'REGENALL', shortcut: 'REA', category: 'view', kind: 'alias' },

  // 3D Solid Modeling
  { actionId: 'box', label: '3D Box Solid', command: 'BOX', shortcut: 'BOX', category: '3d', kind: 'alias' },
  { actionId: 'cylinder', label: '3D Cylinder Solid', command: 'CYLINDER', shortcut: 'CYL', category: '3d', kind: 'alias' },
  { actionId: 'extrude', label: 'Extrude 2D to 3D', command: 'EXTRUDE', shortcut: 'EXT', category: '3d', kind: 'alias' },
  { actionId: 'revolve', label: 'Revolve 2D to 3D', command: 'REVOLVE', shortcut: 'REV', category: '3d', kind: 'alias' },
  { actionId: 'sweep', label: 'Sweep Profile', command: 'SWEEP', shortcut: 'SW', category: '3d', kind: 'alias' },
  { actionId: 'union', label: 'Boolean Union', command: 'UNION', shortcut: 'UNI', category: '3d', kind: 'alias' },
  { actionId: 'subtract', label: 'Boolean Subtract', command: 'SUBTRACT', shortcut: 'SU', category: '3d', kind: 'alias' },
  { actionId: 'intersect', label: 'Boolean Intersect', command: 'INTERSECT', shortcut: 'IN', category: '3d', kind: 'alias' },
  { actionId: 'orbit3d', label: '3D Orbit View', command: '3DORBIT', shortcut: '3DO', category: '3d', kind: 'alias' },

  // Drafting Aids (AutoCAD Function Keys)
  { actionId: 'help_f1', label: 'Help & Tool Guide', command: 'HELP', shortcut: 'F1', category: 'aids', kind: 'hotkey' },
  { actionId: 'textwin_f2', label: 'Command History / Panorama', command: 'TEXTWINDOW', shortcut: 'F2', category: 'aids', kind: 'hotkey' },
  { actionId: 'osnap_f3', label: 'Toggle Object Snap (OSNAP)', command: 'OSNAP', shortcut: 'F3', category: 'aids', kind: 'hotkey' },
  { actionId: 'grid_f7', label: 'Toggle Grid Display', command: 'GRID', shortcut: 'F7', category: 'aids', kind: 'hotkey' },
  { actionId: 'ortho_f8', label: 'Toggle Ortho Mode', command: 'ORTHO', shortcut: 'F8', category: 'aids', kind: 'hotkey' },
  { actionId: 'snap_f9', label: 'Toggle Grid Snap', command: 'SNAP', shortcut: 'F9', category: 'aids', kind: 'hotkey' },
  { actionId: 'polar_f10', label: 'Toggle Polar Tracking', command: 'POLAR', shortcut: 'F10', category: 'aids', kind: 'hotkey' },
  { actionId: 'otrack_f11', label: 'Toggle Snap Tracking', command: 'OTRACK', shortcut: 'F11', category: 'aids', kind: 'hotkey' },
  { actionId: 'dyninput_f12', label: 'Toggle Dynamic Input', command: 'DYNINPUT', shortcut: 'F12', category: 'aids', kind: 'hotkey' },

  // File, Edit & Management
  { actionId: 'new_file', label: 'New Drawing (.dwg)', command: 'NEW', shortcut: 'Ctrl+N', category: 'file', kind: 'hotkey' },
  { actionId: 'open_file', label: 'Open Drawing', command: 'OPEN', shortcut: 'Ctrl+O', category: 'file', kind: 'hotkey' },
  { actionId: 'save', label: 'Save Drawing (.dwg)', command: 'SAVE', shortcut: 'Ctrl+S', category: 'file', kind: 'hotkey' },
  { actionId: 'save_as', label: 'Save Drawing As', command: 'SAVEAS', shortcut: 'Ctrl+Shift+S', category: 'file', kind: 'hotkey' },
  { actionId: 'print', label: 'Plot / Print Drawing', command: 'PRINT', shortcut: 'Ctrl+P', category: 'file', kind: 'hotkey' },
  { actionId: 'undo', label: 'Undo Last Action', command: 'UNDO', shortcut: 'Ctrl+Z', category: 'file', kind: 'hotkey' },
  { actionId: 'redo', label: 'Redo Action', command: 'REDO', shortcut: 'Ctrl+Y', category: 'file', kind: 'hotkey' },
  { actionId: 'select_all', label: 'Select All Entities', command: 'SELECTALL', shortcut: 'Ctrl+A', category: 'file', kind: 'hotkey' },
  { actionId: 'find_bar', label: 'Find in Drawing', command: 'FIND', shortcut: 'Ctrl+F', category: 'file', kind: 'hotkey' },
  { actionId: 'layer_alias', label: 'Layer Properties Manager', command: 'LAYER', shortcut: 'LA', category: 'panels', kind: 'alias' },
  { actionId: 'prop_alias', label: 'Properties Inspector', command: 'PROPERTIES', shortcut: 'PR', category: 'panels', kind: 'alias' },
  { actionId: 'units', label: 'Drawing Units', command: 'UNITS', shortcut: 'UN', category: 'file', kind: 'alias' },
  { actionId: 'options', label: 'CAD Options', command: 'OPTIONS', shortcut: 'OP', category: 'file', kind: 'alias' },
  { actionId: 'purge', label: 'Purge Unused Items', command: 'PURGE', shortcut: 'PU', category: 'file', kind: 'alias' },
  { actionId: 'audit', label: 'Audit Drawing', command: 'AUDIT', shortcut: 'AU', category: 'file', kind: 'alias' },
  { actionId: 'xref', label: 'External References', command: 'XREF', shortcut: 'XR', category: 'file', kind: 'alias' },
  { actionId: 'bedit', label: 'Block Editor', command: 'BEDIT', shortcut: 'BE', category: 'file', kind: 'alias' },
  { actionId: 'cycle_sel_filter', label: 'Cycle Selection Type Filter', command: 'CYCLE_SEL_FILTER', shortcut: 'Alt+F', category: 'aids', kind: 'hotkey' },
  { actionId: 'invert_selection', label: 'Invert Visible Selection', command: 'INVERT_SELECTION', shortcut: 'Ctrl+Shift+I', category: 'file', kind: 'hotkey' },
  { actionId: 'layiso_quick', label: 'Isolate Selected Layers', command: 'LAYISO', shortcut: 'Alt+I', category: 'panels', kind: 'hotkey' },
  { actionId: 'layuniso_quick', label: 'Restore Isolated Layers', command: 'LAYUNISO', shortcut: 'Alt+U', category: 'panels', kind: 'hotkey' },
  { actionId: 'drawing_diff', label: 'Open Drawing Compare / Diff', command: 'DRAWING_DIFF', shortcut: 'Alt+D', category: 'file', kind: 'hotkey' },
];

export const VIEWER_SHORTCUTS: Array<{
  category: 'Panels' | 'Navigation' | 'Measure' | 'File';
  label: string;
  hotkey: string;
  alias?: string;
}> = [
  { category: 'Panels', label: 'Layers Panel', hotkey: 'Ctrl+7', alias: 'LA' },
  { category: 'Panels', label: 'Properties Panel', hotkey: 'Ctrl+1', alias: 'PR' },
  { category: 'Panels', label: 'Measurements Panel', hotkey: 'Ctrl+2', alias: 'ME' },
  { category: 'Panels', label: 'Toggle Auto-Hide ON/OFF', hotkey: 'Ctrl+Shift+H' },
  { category: 'Panels', label: 'Keyboard Shortcuts Help', hotkey: 'Ctrl+/', alias: '?' },
  { category: 'Navigation', label: 'Zoom Extents', hotkey: 'Z', alias: 'ZE' },
  { category: 'Navigation', label: 'Zoom In', hotkey: '+', alias: 'ZI' },
  { category: 'Navigation', label: 'Zoom Out', hotkey: '-', alias: 'ZO' },
  { category: 'Navigation', label: 'Pan Mode (or hold Space)', hotkey: 'P', alias: 'PAN' },
  { category: 'Navigation', label: 'Select Mode', hotkey: 'S', alias: 'SEL' },
  { category: 'Navigation', label: 'Cancel Active Tool / Deselect', hotkey: 'Esc' },
  { category: 'Measure', label: 'Distance Measurement', hotkey: 'DI', alias: 'DIST' },
  { category: 'Measure', label: 'Polyline / Chain Distance', hotkey: 'PL', alias: 'PLDIST' },
  { category: 'Measure', label: 'Area & Perimeter', hotkey: 'AA', alias: 'AREA' },
  { category: 'Measure', label: 'Angle Measurement', hotkey: 'AN', alias: 'DAN' },
  { category: 'Measure', label: 'Radius / Diameter', hotkey: 'RA', alias: 'DRA' },
  { category: 'Measure', label: 'Calibrate Scale', hotkey: 'CAL' },
  { category: 'File', label: 'Open DWG / DXF File', hotkey: 'Ctrl+O', alias: 'OPEN' },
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

export function mergeWithDefaultShortcuts(saved: CustomShortcutEntry[]): CustomShortcutEntry[] {
  const byId = new Map<string, CustomShortcutEntry>();
  for (const item of saved) {
    if (item && item.actionId) byId.set(item.actionId, item);
  }
  const merged: CustomShortcutEntry[] = [];
  for (const def of DEFAULT_SHORTCUTS) {
    const existing = byId.get(def.actionId);
    if (existing) {
      merged.push({
        ...def,
        ...existing,
        category: existing.category ?? def.category,
        kind: existing.kind ?? def.kind,
      });
      byId.delete(def.actionId);
    } else {
      merged.push({ ...def });
    }
  }
  for (const extra of byId.values()) {
    merged.push(extra);
  }
  return merged;
}

export function loadCustomShortcuts(): CustomShortcutEntry[] {
  try {
    const raw = window.localStorage.getItem(SHORTCUTS_KEY);
    if (!raw) return DEFAULT_SHORTCUTS.map((e) => ({ ...e }));
    const parsed = JSON.parse(raw) as CustomShortcutEntry[];
    return Array.isArray(parsed) && parsed.length > 0
      ? mergeWithDefaultShortcuts(parsed)
      : DEFAULT_SHORTCUTS.map((e) => ({ ...e }));
  } catch {
    return DEFAULT_SHORTCUTS.map((e) => ({ ...e }));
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
  const isFunctionKey = /^F(?:[1-9]|1[0-2])$/i.test(ev.key);
  if (inInput && !hasModifier && !isFunctionKey) return null;
  const pressed = normalizeShortcutCombo(formatKeyboardEventCombo(ev)).toLowerCase();
  if (!pressed) return null;

  for (const entry of entries) {
    const bound = normalizeShortcutCombo(entry.shortcut).toLowerCase();
    if (!bound) continue;
    // Allow Ctrl+ bindings to match Cmd+ on macOS automatically
    const boundMac = bound.startsWith('ctrl+') ? `cmd+${bound.slice(5)}` : bound;
    if (pressed === bound || pressed === boundMac) {
      if (!hasModifier && !isFunctionKey && bound.includes('+')) continue;
      return entry;
    }
  }
  return null;
}

/**
 * Resolves a typed alias buffer (e.g. "PL", "LA", "PR", "DI", "ZE") against shortcuts.
 */
export function matchAliasToShortcut(
  alias: string,
  entries: CustomShortcutEntry[]
): CustomShortcutEntry | null {
  const target = alias.trim().toUpperCase();
  if (!target) return null;
  return (
    entries.find(
      (e) =>
        e.kind === 'alias' &&
        e.shortcut.trim().toUpperCase() === target
    ) ??
    entries.find(
      (e) => !e.shortcut.includes('+') && e.shortcut.trim().toUpperCase() === target
    ) ??
    null
  );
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
      key = part.toUpperCase();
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
