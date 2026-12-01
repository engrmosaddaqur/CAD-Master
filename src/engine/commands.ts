import { add, degToRad, normalize, polarPoint, sub } from './math';
import type { Point2D } from './types';

export type CadCommandId =
  // Draw (18)
  | 'LINE'
  | 'PLINE'
  | 'XLINE'
  | 'RAY'
  | 'MLINE'
  | 'CIRCLE'
  | 'ARC'
  | 'ELLIPSE'
  | 'RECTANG'
  | 'POLYGON'
  | 'SPLINE'
  | 'POINT'
  | 'HATCH'
  | 'BOUNDARY'
  | 'TEXT'
  | 'MTEXT'
  | 'TEXTEDIT'
  | 'BLOCK'
  | 'INSERT'
  // Modify (18)
  | 'MOVE'
  | 'COPY'
  | 'ROTATE'
  | 'SCALE'
  | 'MIRROR'
  | 'OFFSET'
  | 'TRIM'
  | 'EXTEND'
  | 'FILLET'
  | 'CHAMFER'
  | 'STRETCH'
  | 'BREAK'
  | 'JOIN'
  | 'EXPLODE'
  | 'ARRAY'
  | 'ALIGN'
  | 'LENGTHEN'
  | 'ERASE'
  // Dimension (12)
  | 'DIMLINEAR'
  | 'DIMALIGNED'
  | 'DIMANGULAR'
  | 'DIMRADIUS'
  | 'DIMDIAMETER'
  | 'DIMARC'
  | 'DIMCONTINUE'
  | 'DIMBASELINE'
  | 'DIMORDINATE'
  | 'LEADER'
  | 'MLEADER'
  | 'DIMSTYLE'
  // Navigation & Utility
  | 'SELECT'
  | 'PAN'
  | 'ZOOM_IN'
  | 'ZOOM_OUT'
  | 'ZOOM_EXTENTS'
  | 'ZOOM_WINDOW'
  | 'UNDO'
  | 'REDO'
  | 'LAYER'
  | 'PROPERTIES'
  | 'NEW'
  | 'OPEN'
  | 'SAVE'
  | 'SAVEAS'
  | 'DXFOUT'
  | 'SVGOUT'
  | 'PNGOUT'
  | 'DWG'
  | 'PRINT';

export interface CommandDefinition {
  id: CadCommandId;
  aliases: string[];
  category: 'draw' | 'modify' | 'dimension' | 'view' | 'file' | 'manage';
  label: string;
  description: string;
}

export const COMMAND_REGISTRY: CommandDefinition[] = [
  // Draw
  { id: 'LINE', aliases: ['L'], category: 'draw', label: 'Line', description: 'Creates straight line segments' },
  { id: 'PLINE', aliases: ['PL', 'POLYLINE'], category: 'draw', label: 'Polyline', description: 'Creates a 2D polyline' },
  { id: 'XLINE', aliases: ['XL', 'CONSTRUCTIONLINE'], category: 'draw', label: 'Construction Line', description: 'Creates an infinite construction line' },
  { id: 'RAY', aliases: ['RAY'], category: 'draw', label: 'Ray', description: 'Creates a semi-infinite line starting from a point' },
  { id: 'MLINE', aliases: ['ML', 'MULTILINE'], category: 'draw', label: 'Multiline', description: 'Creates parallel double lines (walls/tracks)' },
  { id: 'CIRCLE', aliases: ['C'], category: 'draw', label: 'Circle', description: 'Creates a circle by center and radius/diameter' },
  { id: 'ARC', aliases: ['A'], category: 'draw', label: 'Arc', description: 'Creates an arc using center, start, and end' },
  { id: 'ELLIPSE', aliases: ['EL'], category: 'draw', label: 'Ellipse', description: 'Creates an ellipse by center and major/minor axes' },
  { id: 'RECTANG', aliases: ['REC', 'RECTANGLE'], category: 'draw', label: 'Rectangle', description: 'Creates a rectangular polyline' },
  { id: 'POLYGON', aliases: ['POL'], category: 'draw', label: 'Polygon', description: 'Creates an equilateral closed polygon' },
  { id: 'SPLINE', aliases: ['SPL'], category: 'draw', label: 'Spline', description: 'Creates a smooth curve passing through control points' },
  { id: 'POINT', aliases: ['PO'], category: 'draw', label: 'Point', description: 'Creates a node point object' },
  { id: 'HATCH', aliases: ['H', 'BH'], category: 'draw', label: 'Hatch', description: 'Fills an enclosed area with a hatch pattern' },
  { id: 'BOUNDARY', aliases: ['BO'], category: 'draw', label: 'Boundary', description: 'Creates a closed polyline boundary around a region' },
  { id: 'TEXT', aliases: ['T', 'DT'], category: 'draw', label: 'Text', description: 'Creates a single-line text object' },
  { id: 'MTEXT', aliases: ['MT'], category: 'draw', label: 'Multiline Text', description: 'Creates a multiline text block' },
  { id: 'TEXTEDIT', aliases: ['ED', 'DDEDIT', 'TEDIT'], category: 'modify', label: 'Edit Text', description: 'Edits existing text, mtext, leader, or dimension text' },
  { id: 'BLOCK', aliases: ['B'], category: 'draw', label: 'Create Block', description: 'Defines a reusable block from selected objects' },
  { id: 'INSERT', aliases: ['I'], category: 'draw', label: 'Insert Block', description: 'Inserts a named block into the drawing' },

  // Modify
  { id: 'MOVE', aliases: ['M'], category: 'modify', label: 'Move', description: 'Moves objects a specified distance and direction' },
  { id: 'COPY', aliases: ['CO', 'CP'], category: 'modify', label: 'Copy', description: 'Copies objects a specified distance and direction' },
  { id: 'ROTATE', aliases: ['RO'], category: 'modify', label: 'Rotate', description: 'Rotates objects around a base point' },
  { id: 'SCALE', aliases: ['SC'], category: 'modify', label: 'Scale', description: 'Enlarges or reduces selected objects proportionally' },
  { id: 'MIRROR', aliases: ['MI'], category: 'modify', label: 'Mirror', description: 'Creates a mirrored copy of selected objects' },
  { id: 'OFFSET', aliases: ['O'], category: 'modify', label: 'Offset', description: 'Creates concentric circles, parallel lines, and parallel curves' },
  { id: 'TRIM', aliases: ['TR'], category: 'modify', label: 'Trim', description: 'Trims objects to meet the edges of other objects' },
  { id: 'EXTEND', aliases: ['EX'], category: 'modify', label: 'Extend', description: 'Extends objects to meet the edges of other objects' },
  { id: 'FILLET', aliases: ['F'], category: 'modify', label: 'Fillet', description: 'Rounds and fillets the edges of two lines' },
  { id: 'CHAMFER', aliases: ['CHA'], category: 'modify', label: 'Chamfer', description: 'Bevels the edges of two lines' },
  { id: 'STRETCH', aliases: ['S'], category: 'modify', label: 'Stretch', description: 'Stretches objects crossed by a selection window' },
  { id: 'BREAK', aliases: ['BR'], category: 'modify', label: 'Break', description: 'Breaks a line into two segments at a picked point' },
  { id: 'JOIN', aliases: ['J'], category: 'modify', label: 'Join', description: 'Joins similar objects to form a single polyline' },
  { id: 'EXPLODE', aliases: ['X'], category: 'modify', label: 'Explode', description: 'Breaks a compound object or block into component entities' },
  { id: 'ARRAY', aliases: ['AR'], category: 'modify', label: 'Array', description: 'Creates rectangular or polar arrays of objects' },
  { id: 'ALIGN', aliases: ['AL'], category: 'modify', label: 'Align', description: 'Aligns objects with other objects using two point pairs' },
  { id: 'LENGTHEN', aliases: ['LEN'], category: 'modify', label: 'Lengthen', description: 'Changes the length of lines by delta or total length' },
  { id: 'ERASE', aliases: ['E', 'DEL', 'DELETE'], category: 'modify', label: 'Erase', description: 'Removes objects from the drawing' },

  // Dimension
  { id: 'DIMLINEAR', aliases: ['DLI'], category: 'dimension', label: 'Linear Dimension', description: 'Creates a horizontal or vertical linear dimension' },
  { id: 'DIMALIGNED', aliases: ['DAL'], category: 'dimension', label: 'Aligned Dimension', description: 'Creates an aligned linear dimension' },
  { id: 'DIMANGULAR', aliases: ['DAN'], category: 'dimension', label: 'Angular Dimension', description: 'Creates an angular dimension between three points' },
  { id: 'DIMRADIUS', aliases: ['DRA'], category: 'dimension', label: 'Radius Dimension', description: 'Creates a radius dimension for a circle or arc' },
  { id: 'DIMDIAMETER', aliases: ['DDI'], category: 'dimension', label: 'Diameter Dimension', description: 'Creates a diameter dimension for a circle or arc' },
  { id: 'DIMARC', aliases: ['DAR'], category: 'dimension', label: 'Arc Length', description: 'Measures the length of an arc segment' },
  { id: 'DIMCONTINUE', aliases: ['DCO'], category: 'dimension', label: 'Continue Dimension', description: 'Continues a linear dimension from the previous second extension line' },
  { id: 'DIMBASELINE', aliases: ['DBA'], category: 'dimension', label: 'Baseline Dimension', description: 'Creates a dimension from the baseline of the previous dimension' },
  { id: 'DIMORDINATE', aliases: ['DOR'], category: 'dimension', label: 'Ordinate Dimension', description: 'Creates X or Y ordinate dimensions from origin' },
  { id: 'LEADER', aliases: ['LE'], category: 'dimension', label: 'Leader', description: 'Creates a line that connects annotation to a feature' },
  { id: 'MLEADER', aliases: ['MLE'], category: 'dimension', label: 'Multileader', description: 'Creates a multileader callout annotation' },
  { id: 'DIMSTYLE', aliases: ['D', 'DDIM'], category: 'dimension', label: 'Dim Style Manager', description: 'Opens the Dimension Style Manager' },

  // View & Utility
  { id: 'SELECT', aliases: ['SEL'], category: 'view', label: 'Select', description: 'Selects objects in the drawing' },
  { id: 'PAN', aliases: ['P'], category: 'view', label: 'Pan', description: 'Moves the view planar to the screen' },
  { id: 'ZOOM_IN', aliases: ['ZI'], category: 'view', label: 'Zoom In', description: 'Increases viewport magnification' },
  { id: 'ZOOM_OUT', aliases: ['ZO'], category: 'view', label: 'Zoom Out', description: 'Decreases viewport magnification' },
  { id: 'ZOOM_EXTENTS', aliases: ['ZE', 'Z'], category: 'view', label: 'Zoom Extents', description: 'Zooms to display all drawing objects' },
  { id: 'ZOOM_WINDOW', aliases: ['ZW'], category: 'view', label: 'Zoom Window', description: 'Zooms to a rectangular window area' },
  { id: 'UNDO', aliases: ['U'], category: 'manage', label: 'Undo', description: 'Reverses the most recent operation' },
  { id: 'REDO', aliases: ['REDO'], category: 'manage', label: 'Redo', description: 'Restores the previously undone operation' },
  { id: 'LAYER', aliases: ['LA'], category: 'manage', label: 'Layer Manager', description: 'Opens or focuses the Layer Properties Manager' },
  { id: 'PROPERTIES', aliases: ['PR', 'MO'], category: 'manage', label: 'Properties', description: 'Opens or focuses the Object Properties Inspector' },
  { id: 'NEW', aliases: ['NEW'], category: 'file', label: 'New Drawing', description: 'Creates a new drawing' },
  { id: 'OPEN', aliases: ['OPEN', 'IMPORT', 'DWGIN', 'DXFIN'], category: 'file', label: 'Open / Import Drawing', description: 'Opens a .dwg, .dxf, .svg, or .cadmaster file' },
  { id: 'SAVE', aliases: ['QSAVE', 'SAVE'], category: 'file', label: 'Save', description: 'Saves the current drawing (.cadmaster)' },
  { id: 'SAVEAS', aliases: ['SAVEAS'], category: 'file', label: 'Save As', description: 'Saves a copy of the drawing (.cadmaster)' },
  { id: 'DXFOUT', aliases: ['DXF', 'DXFOUT'], category: 'file', label: 'Export AutoCAD DXF', description: 'Exports the drawing to AutoCAD ASCII .DXF' },
  { id: 'SVGOUT', aliases: ['SVG', 'SVGOUT'], category: 'file', label: 'Export Vector SVG', description: 'Exports layered vector graphics as .SVG' },
  { id: 'PNGOUT', aliases: ['PNG', 'PNGOUT'], category: 'file', label: 'Export PNG Image', description: 'Exports a high-resolution .PNG blueprint image' },
  { id: 'DWG', aliases: ['DWG', 'DWG2DXF', 'EXPORT'], category: 'file', label: 'DWG & Format Center', description: 'Opens CAD File Formats & .DWG to .DXF Converter' },
  { id: 'PRINT', aliases: ['PLOT', 'PRINT'], category: 'file', label: 'Print / PDF', description: 'Opens Page Setup & Vector PDF Export' },
];

export function resolveCommandInput(input: string): CommandDefinition | null {
  const clean = input.trim().toUpperCase();
  if (!clean) return null;
  for (const cmd of COMMAND_REGISTRY) {
    if (cmd.id === clean || cmd.aliases.includes(clean)) {
      return cmd;
    }
  }
  if (clean.length >= 2) {
    const prefixMatches = COMMAND_REGISTRY.filter(
      (cmd) => cmd.id.startsWith(clean) || cmd.aliases.some((a) => a.startsWith(clean))
    );
    if (prefixMatches.length === 1) {
      return prefixMatches[0];
    }
  }
  return null;
}

export function getCommandSuggestions(prefix: string): CommandDefinition[] {
  const clean = prefix.trim().toUpperCase();
  if (!clean) return [];
  return COMMAND_REGISTRY.filter(
    (c) =>
      c.id.startsWith(clean) ||
      c.label.toUpperCase().startsWith(clean) ||
      c.aliases.some((a) => a.startsWith(clean))
  ).slice(0, 8);
}

/**
 * Parses CAD coordinate input:
 * - "100,200" -> absolute Cartesian
 * - "@50,0" -> relative Cartesian from lastPoint
 * - "@100<45" -> relative Polar from lastPoint
 * - "100<45" -> absolute Polar from origin
 * - "500" (single number) -> direct distance along cursorWorld from lastPoint
 */
export function parseCoordinateInput(
  raw: string,
  lastPoint: Point2D | null,
  cursorWorld: Point2D | null
): Point2D | null {
  const s = raw.trim();
  if (!s) return null;

  const isRel = s.startsWith('@');
  const body = isRel ? s.slice(1).trim() : s;
  const origin = isRel && lastPoint ? lastPoint : { x: 0, y: 0 };

  // Polar: dist<angle
  const polarMatch = /^(-?\d+(?:\.\d+)?)\s*<\s*(-?\d+(?:\.\d+)?)$/.exec(body);
  if (polarMatch) {
    const r = parseFloat(polarMatch[1]);
    const deg = parseFloat(polarMatch[2]);
    return polarPoint(origin, r, degToRad(deg));
  }

  // Cartesian: x,y
  const cartMatch = /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/.exec(body);
  if (cartMatch) {
    const x = parseFloat(cartMatch[1]);
    const y = parseFloat(cartMatch[2]);
    return add(origin, { x, y });
  }

  // Direct distance entry (single number) along current cursor direction
  if (!isRel && /^-?\d+(?:\.\d+)?$/.test(body) && lastPoint) {
    const d = parseFloat(body);
    const dir = cursorWorld ? normalize(sub(cursorWorld, lastPoint)) : { x: 1, y: 0 };
    return add(lastPoint, { x: dir.x * d, y: dir.y * d });
  }

  return null;
}
