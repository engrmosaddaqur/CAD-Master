/**
 * Unified Command Line Aliases, Keyboard Shortcuts, Command Dispatcher JSON (v1.0),
 * and Multi-Step Prompt FSM for CAD Master (Drafting + Civil 3D Rail & Highway).
 *
 * Pure TypeScript module — zero DOM, React, or platform dependencies so it can
 * be shared identically between Windows (Desktop), Android/Tablet, and CI tests.
 */

export type DispatcherWorkspace = 'all' | 'drafting' | 'civil3d_rail_highway';

export type ActiveWorkspaceContext = 'drafting' | 'civil3d_rail_highway';

export type ExecutionMode =
  | 'interactive'
  | 'modal'
  | 'palette'
  | 'toggle'
  | 'viewport'
  | 'one_shot';

export type DependencyBucket =
  | 'profiles'
  | 'cant'
  | 'corridors'
  | 'sections'
  | 'volumes'
  | 'plan_profile_view'
  | 'labels';

export interface CommandArgField {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'enum' | 'point' | 'entity_id';
  required?: boolean;
  defaultValue?: string | number | boolean;
  enumValues?: string[];
  description?: string;
}

export interface CommandDefinition {
  commandId: string;
  fullName: string;
  label: string;
  requiresWorkspace: DispatcherWorkspace;
  requiresSelection: boolean;
  executionMode: ExecutionMode;
  undoGroup: boolean;
  argsSchema?: CommandArgField[];
  marksOutOfDate: DependencyBucket[];
  engineTarget: string;
  /** Optional quick chip label for Android / Touch compact bar. */
  quickChip?: string;
  summary: string;
}

export interface ShortcutBinding {
  keys: string;
  commandId: string;
  context: DispatcherWorkspace;
  description: string;
}

export interface QuickChipDef {
  id: string;
  alias: string;
  label: string;
  commandId: string;
  context: DispatcherWorkspace;
}

export interface CommandDispatcherConfig {
  schemaVersion: '1.0';
  caseSensitive: false;
  defaultWorkspace: 'drafting';
  aliases: Record<string, string>;
  shortcuts: ShortcutBinding[];
  quickChips: QuickChipDef[];
  commands: Record<string, CommandDefinition>;
  dispatchPipeline: string[];
}

export const COMMAND_DISPATCHER_CONFIG: CommandDispatcherConfig = {
  schemaVersion: '1.0',
  caseSensitive: false,
  defaultWorkspace: 'drafting',
  dispatchPipeline: [
    'normalize_input',
    'resolve_alias_or_shortcut',
    'check_workspace_guard',
    'check_selection_guard',
    'parse_or_prompt_args',
    'execute_command_in_undo_group',
    'propagate_out_of_date_dependencies',
    'emit_panorama_and_command_log',
  ],
  aliases: {
    // Core Drafting & Annotation
    L: 'LINE_CREATE',
    PL: 'PLINE_CREATE',
    M: 'MOVE_OBJ',
    CO: 'COPY_OBJ',
    CP: 'COPY_OBJ',
    RO: 'ROTATE_OBJ',
    TR: 'TRIM_OBJ',
    EX: 'EXTEND_OBJ',
    O: 'OFFSET_OBJ',
    LA: 'LAYER_PROPS',
    // Palettes & Viewport Controls
    TS: 'TOOLSPACE_TOGGLE',
    PR: 'PALETTE_TOGGLE',
    CH: 'PALETTE_TOGGLE',
    PVIEW: 'PROF_VIEW_CREATE',
    // Civil 3D — Railway & Highway
    ALN: 'ALIGN_FROM_LAYOUT',
    CREATEALIGN: 'ALIGN_FROM_LAYOUT',
    ALNPL: 'ALIGN_FROM_POLYLINE',
    PROF: 'PROF_SURFACE_CREATE',
    CREATEPROF: 'PROF_SURFACE_CREATE',
    CANT: 'CANT_DESIGN_CALC',
    SUPERELEV: 'CANT_DESIGN_CALC',
    CORR: 'CORRIDOR_CREATE',
    SL: 'SAMPLE_LINES_CREATE',
    QVOL: 'VOLUME_DASHBOARD',
    RAILGAUGE: 'RAIL_GAUGE_SET',
  },
  shortcuts: [
    { keys: 'Ctrl+N', commandId: 'FILE_NEW', context: 'all', description: 'New drawing' },
    { keys: 'Ctrl+O', commandId: 'FILE_OPEN', context: 'all', description: 'Open drawing' },
    { keys: 'Ctrl+S', commandId: 'FILE_SAVE', context: 'all', description: 'Save drawing' },
    { keys: 'Ctrl+Z', commandId: 'EDIT_UNDO', context: 'all', description: 'Undo' },
    { keys: 'Ctrl+Y', commandId: 'EDIT_REDO', context: 'all', description: 'Redo' },
    { keys: 'Ctrl+P', commandId: 'FILE_PLOT', context: 'all', description: 'Plot / Publish' },
    { keys: 'Ctrl+A', commandId: 'SELECT_ALL', context: 'all', description: 'Select all objects' },
    { keys: 'Ctrl+C', commandId: 'EDIT_COPY', context: 'all', description: 'Copy selection' },
    { keys: 'Ctrl+X', commandId: 'EDIT_CUT', context: 'all', description: 'Cut selection' },
    { keys: 'Ctrl+V', commandId: 'EDIT_PASTE', context: 'all', description: 'Paste' },
    { keys: 'Ctrl+1', commandId: 'PALETTE_TOGGLE', context: 'all', description: 'Toggle Properties Palette' },
    { keys: 'Ctrl+9', commandId: 'CMD_LINE_TOGGLE', context: 'all', description: 'Toggle Command Line' },
    { keys: 'Ctrl+Shift+P', commandId: 'PLAN_PROFILE_SPLIT_TOGGLE', context: 'all', description: 'Toggle Plan-Profile Split Viewport' },
    { keys: 'Alt+T', commandId: 'TOOLSPACE_TOGGLE', context: 'all', description: 'Toggle Toolspace (Prospector/Settings)' },
    { keys: 'F2', commandId: 'PANORAMA_TOGGLE', context: 'all', description: 'Toggle Panorama / Command History' },
    { keys: 'F3', commandId: 'OSNAP_TOGGLE', context: 'all', description: 'Toggle Object Snap' },
    { keys: 'F8', commandId: 'ORTHO_TOGGLE', context: 'all', description: 'Toggle Ortho Mode' },
    { keys: 'Esc', commandId: 'CMD_CANCEL', context: 'all', description: 'Cancel active command' },
  ],
  quickChips: [
    { id: 'chip_l', alias: 'L', label: 'L', commandId: 'LINE_CREATE', context: 'all' },
    { id: 'chip_pl', alias: 'PL', label: 'PL', commandId: 'PLINE_CREATE', context: 'all' },
    { id: 'chip_tr', alias: 'TR', label: 'TR', commandId: 'TRIM_OBJ', context: 'all' },
    { id: 'chip_aln', alias: 'ALN', label: 'ALN', commandId: 'ALIGN_FROM_LAYOUT', context: 'civil3d_rail_highway' },
    { id: 'chip_prof', alias: 'PROF', label: 'PROF', commandId: 'PROF_SURFACE_CREATE', context: 'civil3d_rail_highway' },
    { id: 'chip_cant', alias: 'CANT', label: 'CANT', commandId: 'CANT_DESIGN_CALC', context: 'civil3d_rail_highway' },
    { id: 'chip_pview', alias: 'PVIEW', label: 'PVIEW', commandId: 'PROF_VIEW_CREATE', context: 'civil3d_rail_highway' },
    { id: 'chip_ts', alias: 'TS', label: 'TS', commandId: 'TOOLSPACE_TOGGLE', context: 'all' },
    { id: 'chip_esc', alias: 'ESC', label: 'ESC', commandId: 'CMD_CANCEL', context: 'all' },
  ],
  commands: {
    LINE_CREATE: {
      commandId: 'LINE_CREATE',
      fullName: 'LINE',
      label: 'Line',
      requiresWorkspace: 'all',
      requiresSelection: false,
      executionMode: 'interactive',
      undoGroup: true,
      marksOutOfDate: [],
      engineTarget: 'LINE',
      quickChip: 'L',
      summary: 'Create straight line segments.',
    },
    PLINE_CREATE: {
      commandId: 'PLINE_CREATE',
      fullName: 'PLINE',
      label: 'Polyline',
      requiresWorkspace: 'all',
      requiresSelection: false,
      executionMode: 'interactive',
      undoGroup: true,
      marksOutOfDate: [],
      engineTarget: 'PLINE',
      quickChip: 'PL',
      summary: 'Create a 2D polyline.',
    },
    MOVE_OBJ: {
      commandId: 'MOVE_OBJ',
      fullName: 'MOVE',
      label: 'Move',
      requiresWorkspace: 'all',
      requiresSelection: true,
      executionMode: 'interactive',
      undoGroup: true,
      marksOutOfDate: [],
      engineTarget: 'MOVE',
      summary: 'Move selected objects by displacement.',
    },
    COPY_OBJ: {
      commandId: 'COPY_OBJ',
      fullName: 'COPY',
      label: 'Copy',
      requiresWorkspace: 'all',
      requiresSelection: true,
      executionMode: 'interactive',
      undoGroup: true,
      marksOutOfDate: [],
      engineTarget: 'COPY',
      summary: 'Copy selected objects.',
    },
    ROTATE_OBJ: {
      commandId: 'ROTATE_OBJ',
      fullName: 'ROTATE',
      label: 'Rotate',
      requiresWorkspace: 'all',
      requiresSelection: true,
      executionMode: 'interactive',
      undoGroup: true,
      marksOutOfDate: [],
      engineTarget: 'ROTATE',
      summary: 'Rotate selected objects around a base point.',
    },
    TRIM_OBJ: {
      commandId: 'TRIM_OBJ',
      fullName: 'TRIM',
      label: 'Trim',
      requiresWorkspace: 'all',
      requiresSelection: false,
      executionMode: 'interactive',
      undoGroup: true,
      marksOutOfDate: [],
      engineTarget: 'TRIM',
      quickChip: 'TR',
      summary: 'Trim objects to meet the edges of other objects.',
    },
    EXTEND_OBJ: {
      commandId: 'EXTEND_OBJ',
      fullName: 'EXTEND',
      label: 'Extend',
      requiresWorkspace: 'all',
      requiresSelection: false,
      executionMode: 'interactive',
      undoGroup: true,
      marksOutOfDate: [],
      engineTarget: 'EXTEND',
      summary: 'Extend objects to meet boundary edges.',
    },
    OFFSET_OBJ: {
      commandId: 'OFFSET_OBJ',
      fullName: 'OFFSET',
      label: 'Offset',
      requiresWorkspace: 'all',
      requiresSelection: false,
      executionMode: 'interactive',
      undoGroup: true,
      argsSchema: [
        { name: 'distance', type: 'number', required: true, description: 'Offset distance in drawing units' },
        { name: 'side', type: 'enum', enumValues: ['left', 'right', 'both'], defaultValue: 'right' },
      ],
      marksOutOfDate: [],
      engineTarget: 'OFFSET',
      summary: 'Create concentric circles, parallel lines, and parallel curves.',
    },
    LAYER_PROPS: {
      commandId: 'LAYER_PROPS',
      fullName: 'LAYER',
      label: 'Layer Properties',
      requiresWorkspace: 'all',
      requiresSelection: false,
      executionMode: 'palette',
      undoGroup: false,
      marksOutOfDate: [],
      engineTarget: 'LAYERS',
      summary: 'Open the Layer Properties Manager palette.',
    },
    TOOLSPACE_TOGGLE: {
      commandId: 'TOOLSPACE_TOGGLE',
      fullName: 'TOOLSPACE',
      label: 'Toolspace',
      requiresWorkspace: 'all',
      requiresSelection: false,
      executionMode: 'toggle',
      undoGroup: false,
      marksOutOfDate: [],
      engineTarget: 'TOOLSPACE',
      quickChip: 'TS',
      summary: 'Toggle Civil 3D Toolspace (Prospector & Settings).',
    },
    PALETTE_TOGGLE: {
      commandId: 'PALETTE_TOGGLE',
      fullName: 'PROPERTIES',
      label: 'Properties Palette',
      requiresWorkspace: 'all',
      requiresSelection: false,
      executionMode: 'toggle',
      undoGroup: false,
      marksOutOfDate: [],
      engineTarget: 'PROPERTIES',
      summary: 'Toggle Properties Palette.',
    },
    PLAN_PROFILE_SPLIT_TOGGLE: {
      commandId: 'PLAN_PROFILE_SPLIT_TOGGLE',
      fullName: 'PLANPROFILESPLIT',
      label: 'Plan-Profile Split Viewport',
      requiresWorkspace: 'all',
      requiresSelection: false,
      executionMode: 'toggle',
      undoGroup: false,
      marksOutOfDate: [],
      engineTarget: 'PLAN_PROFILE_SPLIT',
      summary: 'Toggle synced Plan-Profile Split Viewport.',
    },
    PANORAMA_TOGGLE: {
      commandId: 'PANORAMA_TOGGLE',
      fullName: 'PANORAMA',
      label: 'Panorama / Command History',
      requiresWorkspace: 'all',
      requiresSelection: false,
      executionMode: 'toggle',
      undoGroup: false,
      marksOutOfDate: [],
      engineTarget: 'PANORAMA',
      summary: 'Open Panorama Event Viewer / Command History.',
    },
    CMD_LINE_TOGGLE: {
      commandId: 'CMD_LINE_TOGGLE',
      fullName: 'COMMANDLINE',
      label: 'Command Line',
      requiresWorkspace: 'all',
      requiresSelection: false,
      executionMode: 'toggle',
      undoGroup: false,
      marksOutOfDate: [],
      engineTarget: 'CMD_LINE',
      summary: 'Toggle Command Line visibility.',
    },
    OSNAP_TOGGLE: {
      commandId: 'OSNAP_TOGGLE',
      fullName: 'OSNAP',
      label: 'Object Snap',
      requiresWorkspace: 'all',
      requiresSelection: false,
      executionMode: 'toggle',
      undoGroup: false,
      marksOutOfDate: [],
      engineTarget: 'OSNAP',
      summary: 'Toggle Object Snap (F3).',
    },
    ORTHO_TOGGLE: {
      commandId: 'ORTHO_TOGGLE',
      fullName: 'ORTHO',
      label: 'Ortho Mode',
      requiresWorkspace: 'all',
      requiresSelection: false,
      executionMode: 'toggle',
      undoGroup: false,
      marksOutOfDate: [],
      engineTarget: 'ORTHO',
      summary: 'Toggle Orthogonal constraint (F8).',
    },
    CMD_CANCEL: {
      commandId: 'CMD_CANCEL',
      fullName: 'CANCEL',
      label: 'Cancel',
      requiresWorkspace: 'all',
      requiresSelection: false,
      executionMode: 'one_shot',
      undoGroup: false,
      marksOutOfDate: [],
      engineTarget: 'CANCEL',
      quickChip: 'ESC',
      summary: 'Cancel the currently active command.',
    },
    FILE_NEW: {
      commandId: 'FILE_NEW',
      fullName: 'NEW',
      label: 'New Drawing',
      requiresWorkspace: 'all',
      requiresSelection: false,
      executionMode: 'one_shot',
      undoGroup: false,
      marksOutOfDate: [],
      engineTarget: 'NEW',
      summary: 'Create a new drawing.',
    },
    FILE_OPEN: {
      commandId: 'FILE_OPEN',
      fullName: 'OPEN',
      label: 'Open Drawing',
      requiresWorkspace: 'all',
      requiresSelection: false,
      executionMode: 'modal',
      undoGroup: false,
      marksOutOfDate: [],
      engineTarget: 'OPEN',
      summary: 'Open an existing drawing.',
    },
    FILE_SAVE: {
      commandId: 'FILE_SAVE',
      fullName: 'QSAVE',
      label: 'Save Drawing',
      requiresWorkspace: 'all',
      requiresSelection: false,
      executionMode: 'one_shot',
      undoGroup: false,
      marksOutOfDate: [],
      engineTarget: 'SAVE',
      summary: 'Save the current drawing.',
    },
    FILE_PLOT: {
      commandId: 'FILE_PLOT',
      fullName: 'PLOT',
      label: 'Plot',
      requiresWorkspace: 'all',
      requiresSelection: false,
      executionMode: 'modal',
      undoGroup: false,
      marksOutOfDate: [],
      engineTarget: 'PLOT',
      summary: 'Open Plot / Publish dialog.',
    },
    EDIT_UNDO: {
      commandId: 'EDIT_UNDO',
      fullName: 'UNDO',
      label: 'Undo',
      requiresWorkspace: 'all',
      requiresSelection: false,
      executionMode: 'one_shot',
      undoGroup: false,
      marksOutOfDate: [],
      engineTarget: 'UNDO',
      summary: 'Reverse the last action.',
    },
    EDIT_REDO: {
      commandId: 'EDIT_REDO',
      fullName: 'REDO',
      label: 'Redo',
      requiresWorkspace: 'all',
      requiresSelection: false,
      executionMode: 'one_shot',
      undoGroup: false,
      marksOutOfDate: [],
      engineTarget: 'REDO',
      summary: 'Restore the last undone action.',
    },
    EDIT_COPY: {
      commandId: 'EDIT_COPY',
      fullName: 'COPYCLIP',
      label: 'Copy to Clipboard',
      requiresWorkspace: 'all',
      requiresSelection: true,
      executionMode: 'one_shot',
      undoGroup: false,
      marksOutOfDate: [],
      engineTarget: 'COPYCLIP',
      summary: 'Copy selected objects to clipboard.',
    },
    EDIT_CUT: {
      commandId: 'EDIT_CUT',
      fullName: 'CUTCLIP',
      label: 'Cut to Clipboard',
      requiresWorkspace: 'all',
      requiresSelection: true,
      executionMode: 'one_shot',
      undoGroup: true,
      marksOutOfDate: [],
      engineTarget: 'CUTCLIP',
      summary: 'Cut selected objects to clipboard.',
    },
    EDIT_PASTE: {
      commandId: 'EDIT_PASTE',
      fullName: 'PASTECLIP',
      label: 'Paste from Clipboard',
      requiresWorkspace: 'all',
      requiresSelection: false,
      executionMode: 'one_shot',
      undoGroup: true,
      marksOutOfDate: [],
      engineTarget: 'PASTECLIP',
      summary: 'Paste objects from clipboard.',
    },
    SELECT_ALL: {
      commandId: 'SELECT_ALL',
      fullName: 'SELECTALL',
      label: 'Select All',
      requiresWorkspace: 'all',
      requiresSelection: false,
      executionMode: 'one_shot',
      undoGroup: false,
      marksOutOfDate: [],
      engineTarget: 'SELECTALL',
      summary: 'Select all unlocked objects.',
    },
    // Civil 3D — Railway & Highway Commands
    ALIGN_FROM_LAYOUT: {
      commandId: 'ALIGN_FROM_LAYOUT',
      fullName: 'CREATEALIGNMENT',
      label: 'Create Alignment (PI/Spiral)',
      requiresWorkspace: 'civil3d_rail_highway',
      requiresSelection: false,
      executionMode: 'interactive',
      undoGroup: true,
      argsSchema: [
        { name: 'name', type: 'string', required: true, defaultValue: 'Mainline CL' },
        { name: 'mode', type: 'enum', enumValues: ['railway', 'highway'], defaultValue: 'railway' },
        { name: 'designSpeedKmh', type: 'number', defaultValue: 120 },
      ],
      marksOutOfDate: ['profiles', 'cant', 'corridors', 'plan_profile_view', 'labels'],
      engineTarget: 'CIVILALIGNMENT',
      quickChip: 'ALN',
      summary: 'Create a new horizontal alignment with PI/Curve/Transition Spiral.',
    },
    ALIGN_FROM_POLYLINE: {
      commandId: 'ALIGN_FROM_POLYLINE',
      fullName: 'ALIGNFROMPOLYLINE',
      label: 'Create Alignment from Polyline',
      requiresWorkspace: 'civil3d_rail_highway',
      requiresSelection: true,
      executionMode: 'one_shot',
      undoGroup: true,
      marksOutOfDate: ['profiles', 'cant', 'corridors', 'plan_profile_view', 'labels'],
      engineTarget: 'ALIGNFROMPOLYLINE',
      summary: 'Convert a selected polyline into a Civil 3D alignment.',
    },
    PROF_SURFACE_CREATE: {
      commandId: 'PROF_SURFACE_CREATE',
      fullName: 'CREATEPROFILE',
      label: 'Create Surface / Design Profile',
      requiresWorkspace: 'civil3d_rail_highway',
      requiresSelection: false,
      executionMode: 'interactive',
      undoGroup: true,
      marksOutOfDate: ['corridors', 'sections', 'volumes', 'plan_profile_view'],
      engineTarget: 'CIVILPROFILE',
      quickChip: 'PROF',
      summary: 'Create an Existing Ground or Design vertical profile.',
    },
    PROF_VIEW_CREATE: {
      commandId: 'PROF_VIEW_CREATE',
      fullName: 'PROFILEVIEW',
      label: 'Plan-Profile Split View',
      requiresWorkspace: 'civil3d_rail_highway',
      requiresSelection: false,
      executionMode: 'viewport',
      undoGroup: false,
      marksOutOfDate: [],
      engineTarget: 'PLAN_PROFILE_SPLIT',
      quickChip: 'PVIEW',
      summary: 'Open synchronized Plan & Profile Viewport with data bands.',
    },
    CANT_DESIGN_CALC: {
      commandId: 'CANT_DESIGN_CALC',
      fullName: 'SUPERELEVATION',
      label: 'Cant / Superelevation Design',
      requiresWorkspace: 'civil3d_rail_highway',
      requiresSelection: false,
      executionMode: 'modal',
      undoGroup: true,
      marksOutOfDate: ['cant', 'corridors', 'plan_profile_view'],
      engineTarget: 'CIVIL_STUDIO_PROFILES',
      quickChip: 'CANT',
      summary: 'Calculate railway cant (Ca/Cd/Ce) or highway superelevation.',
    },
    CORRIDOR_CREATE: {
      commandId: 'CORRIDOR_CREATE',
      fullName: 'CORRIDOR',
      label: 'Create Corridor',
      requiresWorkspace: 'civil3d_rail_highway',
      requiresSelection: false,
      executionMode: 'interactive',
      undoGroup: true,
      marksOutOfDate: ['sections', 'volumes'],
      engineTarget: 'CORRIDOR_3D',
      summary: 'Build a 3D corridor along alignment and profile.',
    },
    SAMPLE_LINES_CREATE: {
      commandId: 'SAMPLE_LINES_CREATE',
      fullName: 'SAMPLELINES',
      label: 'Create Sample Lines',
      requiresWorkspace: 'civil3d_rail_highway',
      requiresSelection: false,
      executionMode: 'modal',
      undoGroup: true,
      marksOutOfDate: ['sections', 'volumes'],
      engineTarget: 'CIVIL_STUDIO_PROFILES',
      summary: 'Create cross-section sample lines along an alignment.',
    },
    VOLUME_DASHBOARD: {
      commandId: 'VOLUME_DASHBOARD',
      fullName: 'VOLUMEDASHBOARD',
      label: 'Cut / Fill Volume Dashboard',
      requiresWorkspace: 'civil3d_rail_highway',
      requiresSelection: false,
      executionMode: 'modal',
      undoGroup: false,
      marksOutOfDate: [],
      engineTarget: 'CIVIL_STUDIO_SURFACES',
      summary: 'Inspect earthwork cut/fill volumes and mass-haul summary.',
    },
    RAIL_GAUGE_SET: {
      commandId: 'RAIL_GAUGE_SET',
      fullName: 'RAILGAUGE',
      label: 'Set Railway Track Gauge',
      requiresWorkspace: 'civil3d_rail_highway',
      requiresSelection: false,
      executionMode: 'modal',
      undoGroup: true,
      argsSchema: [
        {
          name: 'gaugeMm',
          type: 'enum',
          enumValues: ['1676', '1435', '1000'],
          defaultValue: '1676',
          description: 'Broad (1676), Standard (1435), or Meter (1000) gauge',
        },
      ],
      marksOutOfDate: ['cant', 'corridors'],
      engineTarget: 'CIVIL_STUDIO_PROFILES',
      summary: 'Configure railway gauge preset (1676 / 1435 / 1000 mm).',
    },
  },
};

export interface AliasResolution {
  alias: string;
  commandId: string;
  command: CommandDefinition;
  args: string[];
}

export function resolveDispatcherAlias(
  rawInput: string,
  config: CommandDispatcherConfig = COMMAND_DISPATCHER_CONFIG
): AliasResolution | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  const tokens = trimmed.split(/\s+/);
  const headRaw = tokens[0];
  const args = tokens.slice(1);
  const lookupKey = config.caseSensitive ? headRaw : headRaw.toUpperCase();

  // 1. Direct alias match
  const aliasedId = config.aliases[lookupKey];
  if (aliasedId && config.commands[aliasedId]) {
    return {
      alias: lookupKey,
      commandId: aliasedId,
      command: config.commands[aliasedId],
      args,
    };
  }

  // 2. Full command name match
  for (const def of Object.values(config.commands)) {
    const fullName = config.caseSensitive ? def.fullName : def.fullName.toUpperCase();
    const cmdId = config.caseSensitive ? def.commandId : def.commandId.toUpperCase();
    if (lookupKey === fullName || lookupKey === cmdId) {
      return {
        alias: lookupKey,
        commandId: def.commandId,
        command: def,
        args,
      };
    }
  }

  return null;
}

export interface DispatchContext {
  activeWorkspace: ActiveWorkspaceContext;
  selectedCount: number;
  selectedTypes?: string[];
}

export type DispatchResult =
  | {
      status: 'unknown';
      rawInput: string;
    }
  | {
      status: 'needs_workspace_switch';
      commandId: string;
      command: CommandDefinition;
      targetWorkspace: ActiveWorkspaceContext;
      prompt: string;
    }
  | {
      status: 'needs_selection';
      commandId: string;
      command: CommandDefinition;
      prompt: string;
    }
  | {
      status: 'ready';
      commandId: string;
      command: CommandDefinition;
      args: string[];
      marksOutOfDate: DependencyBucket[];
      promptFsm?: PromptFsmState | null;
    };

export function dispatchCommandRequest(
  rawInput: string,
  ctx: DispatchContext,
  config: CommandDispatcherConfig = COMMAND_DISPATCHER_CONFIG
): DispatchResult {
  const resolved = resolveDispatcherAlias(rawInput, config);
  if (!resolved) {
    return { status: 'unknown', rawInput: rawInput.trim() };
  }

  const { command, commandId, args } = resolved;

  // Workspace guard: return non-destructive auto-prompt instead of failing
  if (
    command.requiresWorkspace !== 'all' &&
    command.requiresWorkspace !== ctx.activeWorkspace
  ) {
    const targetWorkspace = command.requiresWorkspace;
    const modeLabel =
      targetWorkspace === 'civil3d_rail_highway'
        ? 'Civil 3D (Railway & Highway)'
        : 'Drafting & Annotation';
    return {
      status: 'needs_workspace_switch',
      commandId,
      command,
      targetWorkspace,
      prompt: `${command.fullName} requires ${modeLabel} mode. Switch workspace now? [Y/N]`,
    };
  }

  // Selection guard
  if (command.requiresSelection && ctx.selectedCount === 0 && args.length === 0) {
    return {
      status: 'needs_selection',
      commandId,
      command,
      prompt: `${command.fullName}: Select at least one object first.`,
    };
  }

  return {
    status: 'ready',
    commandId,
    command,
    args,
    marksOutOfDate: command.marksOutOfDate,
    promptFsm: createPromptFsm(commandId),
  };
}

// ---------------------------------------------------------------------------
// Multi-step Prompt FSM (e.g., ALN, OFFSET / O)
// ---------------------------------------------------------------------------

export interface PromptStepDef {
  id: string;
  key: string;
  prompt: string;
  inputType: 'string' | 'number' | 'point' | 'enum';
  enumValues?: string[];
  defaultValue?: string;
  optional?: boolean;
}

export interface PromptFsmState {
  commandId: string;
  stepIndex: number;
  steps: PromptStepDef[];
  values: Record<string, string>;
  status: 'active' | 'complete' | 'cancelled';
  lastError?: string;
}

const PROMPT_FSM_TEMPLATES: Record<string, PromptStepDef[]> = {
  ALIGN_FROM_LAYOUT: [
    {
      id: 'aln_name',
      key: 'name',
      prompt: 'Specify alignment name <Mainline CL>:',
      inputType: 'string',
      defaultValue: 'Mainline CL',
    },
    {
      id: 'aln_mode',
      key: 'mode',
      prompt: 'Select corridor mode [Railway/Highway] <Railway>:',
      inputType: 'enum',
      enumValues: ['RAILWAY', 'HIGHWAY'],
      defaultValue: 'RAILWAY',
    },
    {
      id: 'aln_speed',
      key: 'designSpeedKmh',
      prompt: 'Specify design speed (km/h) <120>:',
      inputType: 'number',
      defaultValue: '120',
    },
    {
      id: 'aln_pi1',
      key: 'startPoint',
      prompt: 'Specify first PI point (x,y) or click viewport:',
      inputType: 'point',
    },
  ],
  OFFSET_OBJ: [
    {
      id: 'off_dist',
      key: 'distance',
      prompt: 'Specify offset distance <1.5>:',
      inputType: 'number',
      defaultValue: '1.5',
    },
    {
      id: 'off_side',
      key: 'side',
      prompt: 'Specify side to offset [Left/Right/Both] <Right>:',
      inputType: 'enum',
      enumValues: ['LEFT', 'RIGHT', 'BOTH'],
      defaultValue: 'RIGHT',
    },
  ],
};

export function createPromptFsm(commandId: string): PromptFsmState | null {
  const steps = PROMPT_FSM_TEMPLATES[commandId];
  if (!steps || steps.length === 0) return null;
  return {
    commandId,
    stepIndex: 0,
    steps,
    values: {},
    status: 'active',
  };
}

export function getActivePromptText(fsm: PromptFsmState): string | null {
  if (fsm.status !== 'active') return null;
  return fsm.steps[fsm.stepIndex]?.prompt ?? null;
}

export function advancePromptFsm(
  fsm: PromptFsmState,
  rawInput: string
): PromptFsmState {
  if (fsm.status !== 'active') return fsm;
  const trimmed = rawInput.trim();
  const upper = trimmed.toUpperCase();

  if (upper === 'ESC' || upper === 'CANCEL') {
    return { ...fsm, status: 'cancelled', lastError: undefined };
  }

  const step = fsm.steps[fsm.stepIndex];
  if (!step) {
    return { ...fsm, status: 'complete', lastError: undefined };
  }

  const effective = trimmed === '' && step.defaultValue !== undefined ? step.defaultValue : trimmed;

  if (step.inputType === 'number') {
    const parsed = Number(effective);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      return {
        ...fsm,
        lastError: `Expected a positive number for ${step.key}.`,
      };
    }
  } else if (step.inputType === 'enum' && step.enumValues) {
    const candidate = effective.toUpperCase();
    if (!step.enumValues.includes(candidate)) {
      return {
        ...fsm,
        lastError: `Invalid option "${effective}". Choose ${step.enumValues.join(' / ')}.`,
      };
    }
  } else if (step.inputType === 'point') {
    const parts = effective.split(/[,\s]+/).map(Number);
    if (parts.length < 2 || !Number.isFinite(parts[0]) || !Number.isFinite(parts[1])) {
      return {
        ...fsm,
        lastError: 'Enter coordinates as x,y (e.g. 100,250).',
      };
    }
  } else if (step.inputType === 'string' && !effective && !step.optional) {
    return {
      ...fsm,
      lastError: `Value required for ${step.key}.`,
    };
  }

  const nextValues = {
    ...fsm.values,
    [step.key]: step.inputType === 'enum' ? effective.toUpperCase() : effective,
  };
  const nextIndex = fsm.stepIndex + 1;
  const complete = nextIndex >= fsm.steps.length;

  return {
    ...fsm,
    stepIndex: nextIndex,
    values: nextValues,
    status: complete ? 'complete' : 'active',
    lastError: undefined,
  };
}

// ---------------------------------------------------------------------------
// CI Validation: detect alias/shortcut collisions & orphan commandIds
// ---------------------------------------------------------------------------

export interface DispatcherValidationReport {
  valid: boolean;
  errors: string[];
  aliasCount: number;
  shortcutCount: number;
  commandCount: number;
}

export function validateDispatcherConfig(
  config: CommandDispatcherConfig = COMMAND_DISPATCHER_CONFIG
): DispatcherValidationReport {
  const errors: string[] = [];

  // 1. Check alias case-normalized collisions & orphan targets
  const seenAliases = new Map<string, string>();
  for (const [alias, commandId] of Object.entries(config.aliases)) {
    const norm = config.caseSensitive ? alias : alias.toUpperCase();
    if (seenAliases.has(norm)) {
      errors.push(`Duplicate alias "${alias}" colliding with "${seenAliases.get(norm)}"`);
    } else {
      seenAliases.set(norm, alias);
    }
    if (!config.commands[commandId]) {
      errors.push(`Alias "${alias}" points to unknown commandId "${commandId}"`);
    }
  }

  // 2. Check shortcut collisions (same normalized key combo in overlapping context) & orphan targets
  const seenShortcuts = new Map<string, ShortcutBinding>();
  for (const binding of config.shortcuts) {
    const normKey = binding.keys.trim().toUpperCase().replace(/\s+/g, '');
    const prev = seenShortcuts.get(normKey);
    if (prev && (prev.context === 'all' || binding.context === 'all' || prev.context === binding.context)) {
      errors.push(
        `Shortcut collision on "${binding.keys}" between "${prev.commandId}" and "${binding.commandId}"`
      );
    } else {
      seenShortcuts.set(normKey, binding);
    }
    if (!config.commands[binding.commandId]) {
      errors.push(`Shortcut "${binding.keys}" points to unknown commandId "${binding.commandId}"`);
    }
  }

  // 3. Check quickChips reference valid aliases/commands
  for (const chip of config.quickChips) {
    if (!config.commands[chip.commandId]) {
      errors.push(`Quick chip "${chip.id}" points to unknown commandId "${chip.commandId}"`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    aliasCount: Object.keys(config.aliases).length,
    shortcutCount: config.shortcuts.length,
    commandCount: Object.keys(config.commands).length,
  };
}
