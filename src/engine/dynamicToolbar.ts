import type { CadCommandId } from './commands';

export interface DynamicToolSpec {
  command: CadCommandId;
  label: string;
  hint?: string;
  dividerBefore?: boolean;
}

export type DynamicToolbarContextId =
  | 'idle'
  | 'command_draw'
  | 'command_modify'
  | 'command_dim'
  | 'command_annotate'
  | 'command_view'
  | 'command_3d'
  | 'command_other'
  | 'sel_line_curve'
  | 'sel_circle_arc'
  | 'sel_text'
  | 'sel_dimension'
  | 'sel_leader'
  | 'sel_hatch'
  | 'sel_block'
  | 'sel_table'
  | 'sel_point'
  | 'sel_mixed';

export interface DynamicToolbarContext {
  contextId: DynamicToolbarContextId;
  badgeLabel: string;
  subtitle: string;
  commands: DynamicToolSpec[];
  showDraftingToggles: boolean;
}

export interface DynamicEntitySummary {
  id: string;
  type: string;
}

const DRAW_CMDS = new Set<CadCommandId>([
  'LINE', 'PLINE', 'XLINE', 'RAY', 'MLINE', 'CIRCLE', 'ARC', 'ELLIPSE',
  'RECTANG', 'POLYGON', 'SPLINE', 'POINT', 'DONUT', '3DPOLY', 'SOLID',
  'BOUNDARY', 'REVCLOUD', 'WIPEOUT', 'REGION',
]);

const MODIFY_CMDS = new Set<CadCommandId>([
  'MOVE', 'COPY', 'ROTATE', 'SCALE', 'MIRROR', 'OFFSET', 'TRIM', 'EXTEND',
  'FILLET', 'CHAMFER', 'STRETCH', 'BREAK', 'BREAKATPOINT', 'JOIN', 'EXPLODE',
  'ARRAY', 'ARRAYPOLAR', 'ARRAYPATH', 'ALIGN', 'LENGTHEN', 'PEDIT', 'SPLINEDIT',
  'MATCHPROP', 'OVERKILL', 'ERASE', 'BLEND', 'REVERSE',
]);

const DIM_CMDS = new Set<CadCommandId>([
  'DIMLINEAR', 'DIMALIGNED', 'DIMANGULAR', 'DIMRADIUS', 'DIMDIAMETER',
  'DIMARC', 'DIMCONTINUE', 'DIMBASELINE', 'DIMORDINATE', 'DIMJOGGED',
  'CENTERMARK', 'CENTERLINE', 'TOLERANCE', 'DIMSPACE', 'DIMBREAK', 'DIMSTYLE',
  'DIMINSPECT', 'DIMEDIT_OBLIQUE',
]);

const ANNOTATE_CMDS = new Set<CadCommandId>([
  'TEXT', 'MTEXT', 'TEXTEDIT', 'LEADER', 'MLEADER', 'ADD_LEADER', 'REMOVE_LEADER',
  'MLEADER_ALIGN', 'MLEADER_COLLECT', 'MLEADERSTYLE', 'STYLE', 'TABLE',
  'TABLEEDIT', 'TABLESTYLE', 'HATCH', 'BHATCH', 'GRADIENT', 'HATCHEDIT', 'FIELD',
]);

const VIEW_CMDS = new Set<CadCommandId>([
  'PAN', 'ZOOM_IN', 'ZOOM_OUT', 'ZOOM_EXTENTS', 'ZOOM_WINDOW',
  'VIEW', 'VIEW_PREV', 'VIEW_NEXT', 'MVIEW', 'VPORTS', 'MSPACE', 'PSPACE',
  'REDRAW', 'REGEN', 'REGENALL', '3DORBIT', 'CLEANSCREEN',
]);

const SOLID3D_CMDS = new Set<CadCommandId>([
  'BOX', 'CYLINDER', 'CONE', 'SPHERE', 'PYRAMID', 'WEDGE', 'TORUS', 'HELIX',
  'EXTRUDE', 'PRESSPULL', 'REVOLVE', 'SWEEP', 'LOFT', 'UNION', 'SUBTRACT',
  'INTERSECT', 'SHELL', 'SECTIONPLANE', '3DMOVE', '3DROTATE', '3DSCALE',
  '3DARRAY', '3DMIRROR', '3DPLAN', 'STLOUT', 'OBJOUT', 'VPOINT3D',
]);

const LINE_CURVE_TYPES = new Set(['line', 'polyline', 'xline', 'ray', 'mline', 'rect', 'polygon', 'spline']);
const CIRCLE_ARC_TYPES = new Set(['circle', 'arc', 'ellipse']);
const TEXT_TYPES = new Set(['text', 'mtext', 'attdef']);

/**
 * Resolves the live contextual commands for the Studio Dynamic Toolbar based on
 * the active command session and currently selected entity types.
 */
export function resolveDynamicToolbarContext(
  activeCommand: CadCommandId | null,
  selectedEntities: DynamicEntitySummary[] = []
): DynamicToolbarContext {
  // 1. Active command takes priority so companion tools stay at hand while drawing/editing
  if (activeCommand) {
    if (DRAW_CMDS.has(activeCommand)) {
      return {
        contextId: 'command_draw',
        badgeLabel: activeCommand,
        subtitle: `Drawing with ${activeCommand} — quick switch & drafting aids`,
        showDraftingToggles: true,
        commands: [
          { command: 'LINE', label: 'Line', hint: 'L' },
          { command: 'PLINE', label: 'Polyline', hint: 'PL' },
          { command: 'RECTANG', label: 'Rectangle', hint: 'REC' },
          { command: 'CIRCLE', label: 'Circle', hint: 'C' },
          { command: 'ARC', label: 'Arc', hint: 'A' },
          { command: 'TRIM', label: 'Trim', hint: 'TR', dividerBefore: true },
          { command: 'OFFSET', label: 'Offset', hint: 'O' },
          { command: 'DIMLINEAR', label: 'Linear Dim', hint: 'DLI' },
          { command: 'ZOOM_EXTENTS', label: 'Zoom Extents', hint: 'ZE', dividerBefore: true },
        ],
      };
    }
    if (MODIFY_CMDS.has(activeCommand)) {
      return {
        contextId: 'command_modify',
        badgeLabel: activeCommand,
        subtitle: `Modifying with ${activeCommand} — companion edit tools`,
        showDraftingToggles: true,
        commands: [
          { command: 'MOVE', label: 'Move', hint: 'M' },
          { command: 'COPY', label: 'Copy', hint: 'CO' },
          { command: 'ROTATE', label: 'Rotate', hint: 'RO' },
          { command: 'SCALE', label: 'Scale', hint: 'SC' },
          { command: 'MIRROR', label: 'Mirror', hint: 'MI' },
          { command: 'OFFSET', label: 'Offset', hint: 'O', dividerBefore: true },
          { command: 'TRIM', label: 'Trim', hint: 'TR' },
          { command: 'EXTEND', label: 'Extend', hint: 'EX' },
          { command: 'FILLET', label: 'Fillet', hint: 'F' },
          { command: 'ERASE', label: 'Erase', hint: 'E', dividerBefore: true },
        ],
      };
    }
    if (DIM_CMDS.has(activeCommand)) {
      return {
        contextId: 'command_dim',
        badgeLabel: activeCommand,
        subtitle: `Dimensioning (${activeCommand}) — switch dimension type or style`,
        showDraftingToggles: true,
        commands: [
          { command: 'DIMLINEAR', label: 'Linear', hint: 'DLI' },
          { command: 'DIMALIGNED', label: 'Aligned', hint: 'DAL' },
          { command: 'DIMANGULAR', label: 'Angular', hint: 'DAN' },
          { command: 'DIMRADIUS', label: 'Radius', hint: 'DRA' },
          { command: 'DIMDIAMETER', label: 'Diameter', hint: 'DDI' },
          { command: 'DIMCONTINUE', label: 'Continue', hint: 'DCO', dividerBefore: true },
          { command: 'DIMBASELINE', label: 'Baseline', hint: 'DBA' },
          { command: 'DIMORDINATE', label: 'Ordinate', hint: 'DOR' },
          { command: 'CENTERMARK', label: 'Center Mark', hint: 'CM' },
          { command: 'DIMSTYLE', label: 'Dim Style', hint: 'D', dividerBefore: true },
        ],
      };
    }
    if (ANNOTATE_CMDS.has(activeCommand)) {
      return {
        contextId: 'command_annotate',
        badgeLabel: activeCommand,
        subtitle: `Annotating (${activeCommand}) — text, leaders, tables & hatch`,
        showDraftingToggles: false,
        commands: [
          { command: 'MTEXT', label: 'MText', hint: 'MT' },
          { command: 'TEXT', label: 'Text', hint: 'T' },
          { command: 'TEXTEDIT', label: 'Edit Text', hint: 'ED' },
          { command: 'MLEADER', label: 'Multileader', hint: 'MLD', dividerBefore: true },
          { command: 'TABLE', label: 'Table', hint: 'TB' },
          { command: 'HATCH', label: 'Hatch', hint: 'H' },
          { command: 'STYLE', label: 'Text Style', hint: 'ST', dividerBefore: true },
          { command: 'MLEADERSTYLE', label: 'Leader Style', hint: 'MLS' },
        ],
      };
    }
    if (VIEW_CMDS.has(activeCommand)) {
      return {
        contextId: 'command_view',
        badgeLabel: activeCommand,
        subtitle: `Navigation (${activeCommand}) — pan, zoom & view controls`,
        showDraftingToggles: false,
        commands: [
          { command: 'PAN', label: 'Pan', hint: 'P' },
          { command: 'ZOOM_EXTENTS', label: 'Zoom Extents', hint: 'ZE' },
          { command: 'ZOOM_WINDOW', label: 'Zoom Window', hint: 'ZW' },
          { command: 'ZOOM_IN', label: 'Zoom In', hint: 'ZI' },
          { command: 'ZOOM_OUT', label: 'Zoom Out', hint: 'ZO' },
          { command: 'VIEW_PREV', label: 'Prev View', dividerBefore: true },
          { command: 'VIEW_NEXT', label: 'Next View' },
          { command: '3DORBIT', label: '3D Orbit' },
          { command: 'REGEN', label: 'Regen', hint: 'RE', dividerBefore: true },
        ],
      };
    }
    if (SOLID3D_CMDS.has(activeCommand)) {
      return {
        contextId: 'command_3d',
        badgeLabel: activeCommand,
        subtitle: `3D Modeling (${activeCommand}) — solids, booleans & transforms`,
        showDraftingToggles: false,
        commands: [
          { command: 'BOX', label: 'Box' },
          { command: 'CYLINDER', label: 'Cylinder' },
          { command: 'SPHERE', label: 'Sphere' },
          { command: 'EXTRUDE', label: 'Extrude', hint: 'EXT', dividerBefore: true },
          { command: 'REVOLVE', label: 'Revolve', hint: 'REV' },
          { command: 'UNION', label: 'Union', hint: 'UNI', dividerBefore: true },
          { command: 'SUBTRACT', label: 'Subtract', hint: 'SU' },
          { command: 'INTERSECT', label: 'Intersect', hint: 'IN' },
          { command: '3DMOVE', label: '3D Move', dividerBefore: true },
          { command: '3DROTATE', label: '3D Rotate' },
          { command: '3DPLAN', label: 'Plan View' },
        ],
      };
    }
    return {
      contextId: 'command_other',
      badgeLabel: activeCommand,
      subtitle: `Active tool: ${activeCommand}`,
      showDraftingToggles: true,
      commands: [
        { command: 'SELECT', label: 'Select' },
        { command: 'DIST', label: 'Distance', hint: 'DI' },
        { command: 'AREA', label: 'Area', hint: 'AA' },
        { command: 'PAN', label: 'Pan', hint: 'P', dividerBefore: true },
        { command: 'ZOOM_EXTENTS', label: 'Zoom Extents', hint: 'ZE' },
      ],
    };
  }

  // 2. Selection-aware dynamic toolbar when objects are selected
  if (selectedEntities.length > 0) {
    const count = selectedEntities.length;
    const types = Array.from(new Set(selectedEntities.map((e) => e.type)));
    const allLineCurve = types.every((t) => LINE_CURVE_TYPES.has(t));
    const allCircleArc = types.every((t) => CIRCLE_ARC_TYPES.has(t));
    const allText = types.every((t) => TEXT_TYPES.has(t));

    if (types.length === 1 && types[0] === 'dimension') {
      return {
        contextId: 'sel_dimension',
        badgeLabel: `Dim · ${count}`,
        subtitle: 'Dimension selected — edit style, continue, spacing & break',
        showDraftingToggles: false,
        commands: [
          { command: 'DIMSTYLE', label: 'Dim Style', hint: 'D' },
          { command: 'DIMCONTINUE', label: 'Continue', hint: 'DCO' },
          { command: 'DIMBASELINE', label: 'Baseline', hint: 'DBA' },
          { command: 'DIMSPACE', label: 'Dim Space' },
          { command: 'DIMBREAK', label: 'Dim Break' },
          { command: 'MATCHPROP', label: 'Match Prop', hint: 'MA', dividerBefore: true },
          { command: 'MOVE', label: 'Move', hint: 'M' },
          { command: 'COPY', label: 'Copy', hint: 'CO' },
          { command: 'PROPERTIES', label: 'Properties', hint: 'PR', dividerBefore: true },
          { command: 'ERASE', label: 'Erase', hint: 'E' },
        ],
      };
    }

    if (types.length === 1 && types[0] === 'leader') {
      return {
        contextId: 'sel_leader',
        badgeLabel: `Leader · ${count}`,
        subtitle: 'Leader / Multileader selected — add, remove, align or style',
        showDraftingToggles: false,
        commands: [
          { command: 'ADD_LEADER', label: 'Add Leader' },
          { command: 'REMOVE_LEADER', label: 'Remove Leader' },
          { command: 'MLEADER_ALIGN', label: 'Align Leaders' },
          { command: 'MLEADER_COLLECT', label: 'Collect Leaders' },
          { command: 'MLEADERSTYLE', label: 'Leader Style', hint: 'MLS', dividerBefore: true },
          { command: 'MATCHPROP', label: 'Match Prop', hint: 'MA' },
          { command: 'MOVE', label: 'Move', hint: 'M', dividerBefore: true },
          { command: 'ERASE', label: 'Erase', hint: 'E' },
        ],
      };
    }

    if (types.length === 1 && types[0] === 'hatch') {
      return {
        contextId: 'sel_hatch',
        badgeLabel: `Hatch · ${count}`,
        subtitle: 'Hatch selected — edit pattern, boundary or match properties',
        showDraftingToggles: false,
        commands: [
          { command: 'HATCHEDIT', label: 'Edit Hatch', hint: 'HE' },
          { command: 'BOUNDARY', label: 'Boundary', hint: 'BO' },
          { command: 'MATCHPROP', label: 'Match Prop', hint: 'MA', dividerBefore: true },
          { command: 'PROPERTIES', label: 'Properties', hint: 'PR' },
          { command: 'MOVE', label: 'Move', hint: 'M', dividerBefore: true },
          { command: 'COPY', label: 'Copy', hint: 'CO' },
          { command: 'ERASE', label: 'Erase', hint: 'E' },
        ],
      };
    }

    if (types.length === 1 && types[0] === 'blockref') {
      return {
        contextId: 'sel_block',
        badgeLabel: `Block · ${count}`,
        subtitle: 'Block reference selected — edit, attributes, burst or explode',
        showDraftingToggles: false,
        commands: [
          { command: 'BEDIT', label: 'Block Editor', hint: 'BE' },
          { command: 'EATTEDIT', label: 'Edit Attributes' },
          { command: 'BURST', label: 'Burst Block' },
          { command: 'EXPLODE', label: 'Explode', hint: 'X' },
          { command: 'ARRAY', label: 'Array', hint: 'AR', dividerBefore: true },
          { command: 'MOVE', label: 'Move', hint: 'M' },
          { command: 'COPY', label: 'Copy', hint: 'CO' },
          { command: 'ROTATE', label: 'Rotate', hint: 'RO' },
          { command: 'SCALE', label: 'Scale', hint: 'SC' },
          { command: 'ERASE', label: 'Erase', hint: 'E', dividerBefore: true },
        ],
      };
    }

    if (types.length === 1 && types[0] === 'table') {
      return {
        contextId: 'sel_table',
        badgeLabel: `Table · ${count}`,
        subtitle: 'Table selected — edit cells, style or transform',
        showDraftingToggles: false,
        commands: [
          { command: 'TABLEEDIT', label: 'Edit Table' },
          { command: 'TABLESTYLE', label: 'Table Style' },
          { command: 'MATCHPROP', label: 'Match Prop', hint: 'MA', dividerBefore: true },
          { command: 'MOVE', label: 'Move', hint: 'M' },
          { command: 'COPY', label: 'Copy', hint: 'CO' },
          { command: 'SCALE', label: 'Scale', hint: 'SC' },
          { command: 'ERASE', label: 'Erase', hint: 'E', dividerBefore: true },
        ],
      };
    }

    if (allText) {
      return {
        contextId: 'sel_text',
        badgeLabel: `Text · ${count}`,
        subtitle: 'Text selected — edit, style, mask & transform',
        showDraftingToggles: false,
        commands: [
          { command: 'TEXTEDIT', label: 'Edit Text', hint: 'ED' },
          { command: 'STYLE', label: 'Text Style', hint: 'ST' },
          { command: 'TEXTMASK', label: 'Text Mask' },
          { command: 'MATCHPROP', label: 'Match Prop', hint: 'MA', dividerBefore: true },
          { command: 'MOVE', label: 'Move', hint: 'M' },
          { command: 'COPY', label: 'Copy', hint: 'CO' },
          { command: 'ROTATE', label: 'Rotate', hint: 'RO' },
          { command: 'SCALE', label: 'Scale', hint: 'SC' },
          { command: 'ERASE', label: 'Erase', hint: 'E', dividerBefore: true },
        ],
      };
    }

    if (allCircleArc) {
      const label = types.length === 1
        ? `${types[0].charAt(0).toUpperCase()}${types[0].slice(1)} · ${count}`
        : `Curve · ${count}`;
      return {
        contextId: 'sel_circle_arc',
        badgeLabel: label,
        subtitle: 'Circular/arc geometry selected — dimension, center mark & modify',
        showDraftingToggles: false,
        commands: [
          { command: 'DIMRADIUS', label: 'Radius Dim', hint: 'DRA' },
          { command: 'DIMDIAMETER', label: 'Diameter Dim', hint: 'DDI' },
          { command: 'CENTERMARK', label: 'Center Mark', hint: 'CM' },
          { command: 'OFFSET', label: 'Offset', hint: 'O', dividerBefore: true },
          { command: 'ARRAYPOLAR', label: 'Polar Array' },
          { command: 'TRIM', label: 'Trim', hint: 'TR' },
          { command: 'MOVE', label: 'Move', hint: 'M', dividerBefore: true },
          { command: 'COPY', label: 'Copy', hint: 'CO' },
          { command: 'SCALE', label: 'Scale', hint: 'SC' },
          { command: 'ERASE', label: 'Erase', hint: 'E', dividerBefore: true },
        ],
      };
    }

    if (allLineCurve) {
      const label = types.length === 1
        ? `${types[0] === 'polyline' ? 'Pline' : types[0].charAt(0).toUpperCase() + types[0].slice(1)} · ${count}`
        : `Geometry · ${count}`;
      return {
        contextId: 'sel_line_curve',
        badgeLabel: label,
        subtitle: 'Geometry selected — quick modify, join, trim & dimension',
        showDraftingToggles: false,
        commands: [
          { command: 'MOVE', label: 'Move', hint: 'M' },
          { command: 'COPY', label: 'Copy', hint: 'CO' },
          { command: 'ROTATE', label: 'Rotate', hint: 'RO' },
          { command: 'MIRROR', label: 'Mirror', hint: 'MI' },
          { command: 'OFFSET', label: 'Offset', hint: 'O', dividerBefore: true },
          { command: 'TRIM', label: 'Trim', hint: 'TR' },
          { command: 'EXTEND', label: 'Extend', hint: 'EX' },
          { command: 'FILLET', label: 'Fillet', hint: 'F' },
          { command: 'JOIN', label: 'Join', hint: 'J' },
          { command: 'DIMLINEAR', label: 'Linear Dim', hint: 'DLI', dividerBefore: true },
          { command: 'DIMALIGNED', label: 'Aligned Dim', hint: 'DAL' },
          { command: 'ERASE', label: 'Erase', hint: 'E', dividerBefore: true },
        ],
      };
    }

    if (types.length === 1 && types[0] === 'point') {
      return {
        contextId: 'sel_point',
        badgeLabel: `Point · ${count}`,
        subtitle: 'Point selected — inspect coordinates, copy or erase',
        showDraftingToggles: false,
        commands: [
          { command: 'ID', label: 'ID Point', hint: 'ID' },
          { command: 'MOVE', label: 'Move', hint: 'M', dividerBefore: true },
          { command: 'COPY', label: 'Copy', hint: 'CO' },
          { command: 'ARRAY', label: 'Array', hint: 'AR' },
          { command: 'PROPERTIES', label: 'Properties', hint: 'PR', dividerBefore: true },
          { command: 'ERASE', label: 'Erase', hint: 'E' },
        ],
      };
    }

    return {
      contextId: 'sel_mixed',
      badgeLabel: `Selected · ${count}`,
      subtitle: `${count} mixed objects selected — group, align, isolate or transform`,
      showDraftingToggles: false,
      commands: [
        { command: 'MOVE', label: 'Move', hint: 'M' },
        { command: 'COPY', label: 'Copy', hint: 'CO' },
        { command: 'ROTATE', label: 'Rotate', hint: 'RO' },
        { command: 'SCALE', label: 'Scale', hint: 'SC' },
        { command: 'MIRROR', label: 'Mirror', hint: 'MI' },
        { command: 'GROUP', label: 'Group', hint: 'G', dividerBefore: true },
        { command: 'UNGROUP', label: 'Ungroup' },
        { command: 'ALIGN', label: 'Align', hint: 'AL' },
        { command: 'MATCHPROP', label: 'Match Prop', hint: 'MA' },
        { command: 'ISOLATEOBJECTS', label: 'Isolate', dividerBefore: true },
        { command: 'ERASE', label: 'Erase', hint: 'E' },
      ],
    };
  }

  // 3. Default idle quick-access dynamic toolbar
  return {
    contextId: 'idle',
    badgeLabel: 'Dynamic',
    subtitle: 'Contextual Dynamic Toolbar — updates automatically as you select objects or run tools',
    showDraftingToggles: false,
    commands: [
      { command: 'LINE', label: 'Line', hint: 'L' },
      { command: 'PLINE', label: 'Polyline', hint: 'PL' },
      { command: 'RECTANG', label: 'Rectangle', hint: 'REC' },
      { command: 'CIRCLE', label: 'Circle', hint: 'C' },
      { command: 'MTEXT', label: 'MText', hint: 'MT', dividerBefore: true },
      { command: 'DIMLINEAR', label: 'Linear Dim', hint: 'DLI' },
      { command: 'MOVE', label: 'Move', hint: 'M', dividerBefore: true },
      { command: 'TRIM', label: 'Trim', hint: 'TR' },
      { command: 'OFFSET', label: 'Offset', hint: 'O' },
      { command: 'DIST', label: 'Distance', hint: 'DI', dividerBefore: true },
      { command: 'ZOOM_EXTENTS', label: 'Zoom Extents', hint: 'ZE' },
    ],
  };
}
