import { add, degToRad, normalize, polarPoint, sub } from './math';
import { parseUnitAngle, parseUnitLength } from './units';
import type { DraftingSettings, Point2D } from './types';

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
  | 'SELECTSIMILAR'
  | 'DIST'
  | 'AREA'
  | 'ID'
  | 'FIND'
  | 'PAN'
  | 'ZOOM_IN'
  | 'ZOOM_OUT'
  | 'ZOOM_EXTENTS'
  | 'ZOOM_WINDOW'
  | 'UNDO'
  | 'REDO'
  | 'LAYER'
  | 'PROPERTIES'
  | 'UNITS'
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
  steps: string[];
  tip?: string;
}

export const COMMAND_REGISTRY: CommandDefinition[] = [
  // Draw
  {
    id: 'LINE',
    aliases: ['L'],
    category: 'draw',
    label: 'Line',
    description: 'Creates straight line segments between picked or typed points',
    steps: [
      'Click first point or type X,Y (e.g. 0,0).',
      'Click next point or type distance / @dist<angle (e.g. 2000 or @1000<45).',
      'Press Space/Enter to finish, or type C to close a loop.',
    ],
    tip: 'Turn on ORTHO (F8) for strict 0°/90° lines.',
  },
  {
    id: 'PLINE',
    aliases: ['PL', 'POLYLINE'],
    category: 'draw',
    label: 'Polyline',
    description: 'Creates a continuous single-object 2D polyline across multiple vertices',
    steps: [
      'Click start vertex on the canvas.',
      'Click each subsequent vertex in sequence.',
      'Press Space/Enter to finish open, or click Close (C) for a closed area.',
    ],
    tip: 'Closed polylines automatically calculate enclosed area in Properties.',
  },
  {
    id: 'XLINE',
    aliases: ['XL', 'CONSTRUCTIONLINE'],
    category: 'draw',
    label: 'Construction Line',
    description: 'Creates an infinite reference line passing through two points',
    steps: [
      'Click origin point for the construction line.',
      'Click a second point to lock its direction.',
    ],
    tip: 'Great for aligning floor plans, grids, and elevations.',
  },
  {
    id: 'RAY',
    aliases: ['RAY'],
    category: 'draw',
    label: 'Ray',
    description: 'Creates a semi-infinite line extending outward from an origin point',
    steps: [
      'Click the starting origin point.',
      'Click any point along the desired outward direction.',
    ],
  },
  {
    id: 'MLINE',
    aliases: ['ML', 'MULTILINE'],
    category: 'draw',
    label: 'Multiline',
    description: 'Creates parallel double lines ideal for walls or railway tracks',
    steps: [
      'Optionally type wall width (default 200) and press Enter.',
      'Click start and corner points along the centerline.',
      'Press Space/Enter to finish or C to close.',
    ],
    tip: 'Use Properties -> Wall Width anytime to resize.',
  },
  {
    id: 'CIRCLE',
    aliases: ['C'],
    category: 'draw',
    label: 'Circle',
    description: 'Creates a circle by Center-Radius or Center-Diameter',
    steps: [
      'Click center point (or type X,Y). Toggle Radius/Diameter anytime with D.',
      'Click radius/diameter point on canvas or type exact value + Enter.',
    ],
    tip: 'Type D + Enter (or click the HUD toggle) to enter Diameter directly.',
  },
  {
    id: 'ARC',
    aliases: ['A'],
    category: 'draw',
    label: 'Arc',
    description: 'Creates a circular arc via Center-Start-End or 3-Point Arc',
    steps: [
      'Choose Center-Start-End (default) or switch to 3-Point Arc (type 3P).',
      'Pick center & start point (or 1st & 2nd arc points in 3P mode).',
      'Click end point—or type sweep angle in degrees (e.g. 90) in Center-Start-End mode.',
    ],
  },
  {
    id: 'ELLIPSE',
    aliases: ['EL'],
    category: 'draw',
    label: 'Ellipse',
    description: 'Creates an ellipse using center, major axis endpoint, and minor radius',
    steps: [
      'Click center point of the ellipse.',
      'Click major axis endpoint (or type radius along cursor direction).',
      'Click or type minor axis radius + Enter.',
    ],
  },
  {
    id: 'RECTANG',
    aliases: ['REC', 'RECTANGLE'],
    category: 'draw',
    label: 'Rectangle',
    description: 'Creates a closed rectangular polyline from two opposite corners',
    steps: [
      'Click first corner point.',
      'Click opposite corner (or type @width,height e.g. @4000,3000).',
    ],
    tip: 'Area, Width, Height, and Rotation are shown & editable in Properties.',
  },
  {
    id: 'POLYGON',
    aliases: ['POL'],
    category: 'draw',
    label: 'Polygon',
    description: 'Creates an equilateral closed polygon (3+ sides)',
    steps: [
      'Type number of sides (default 6) + Enter if desired.',
      'Click center point of the polygon.',
      'Click vertex radius point to finish.',
    ],
  },
  {
    id: 'SPLINE',
    aliases: ['SPL'],
    category: 'draw',
    label: 'Spline',
    description: 'Creates a smooth Catmull-Rom curve through control points',
    steps: [
      'Click first control point.',
      'Click additional curve control points.',
      'Press Space/Enter to finish or C to close.',
    ],
  },
  {
    id: 'POINT',
    aliases: ['PO'],
    category: 'draw',
    label: 'Point',
    description: 'Places snapable node marker points on the drawing',
    steps: [
      'Click each desired point location on the canvas.',
      'Press ESC or Space/Enter when finished.',
    ],
  },
  {
    id: 'HATCH',
    aliases: ['H', 'BH'],
    category: 'draw',
    label: 'Hatch',
    description: 'Fills any closed shape or enclosed line loop with an engineering pattern',
    steps: [
      'Pick Pattern (ANSI31, GRID, BRICK, DOTS, SOLID) and Scale from the top HUD.',
      'Click inside any closed rectangle, circle, polygon, or 4-line room loop (or pre-select boundaries).',
    ],
    tip: 'Hover inside a closed region to preview the hatch boundary before clicking.',
  },
  {
    id: 'BOUNDARY',
    aliases: ['BO'],
    category: 'draw',
    label: 'Boundary',
    description: 'Generates a closed polyline boundary from an enclosed shape or picked loop',
    steps: [
      'Click inside an enclosed region OR pick boundary vertices manually.',
      'Press Space/Enter to close and generate the boundary.',
    ],
  },
  {
    id: 'TEXT',
    aliases: ['T', 'DT'],
    category: 'draw',
    label: 'Text',
    description: 'Creates a single-line text annotation',
    steps: [
      'Click insertion point on canvas.',
      'Type text in the popup and press Enter to place.',
    ],
    tip: 'Double-click any placed text anytime to re-edit its contents.',
  },
  {
    id: 'MTEXT',
    aliases: ['MT'],
    category: 'draw',
    label: 'Multiline Text',
    description: 'Creates a multi-line formatted text block',
    steps: [
      'Click top-left insertion point on canvas.',
      'Type multi-line text (Shift+Enter for new line) and press Enter to place.',
    ],
  },
  {
    id: 'TEXTEDIT',
    aliases: ['ED', 'DDEDIT', 'TEDIT'],
    category: 'modify',
    label: 'Edit Text',
    description: 'Edits any existing text, multiline text, leader callout, or dimension value',
    steps: [
      'Click any text, leader, or dimension on canvas (or select it first).',
      'Modify the text/value in the dialog and press Enter to update.',
    ],
    tip: 'You can also simply double-click any text or dimension!',
  },
  {
    id: 'BLOCK',
    aliases: ['B'],
    category: 'draw',
    label: 'Create Block',
    description: 'Packages selected objects into a named reusable block definition',
    steps: [
      'Select objects on canvas (or select them during the prompt and click Done).',
      'Enter a block name and click Confirm.',
    ],
  },
  {
    id: 'INSERT',
    aliases: ['I'],
    category: 'draw',
    label: 'Insert Block',
    description: 'Inserts a saved block from the Blocks library into Model Space',
    steps: [
      'Choose a block, scale, and rotation in the Blocks panel.',
      'Click the insertion point on canvas.',
    ],
  },

  // Modify
  {
    id: 'MOVE',
    aliases: ['M'],
    category: 'modify',
    label: 'Move',
    description: 'Moves selected objects by a base point and displacement',
    steps: [
      'Select object(s) and press Space/Enter (or pre-select before clicking Move).',
      'Click base point.',
      'Click destination point (or type @dx,dy).',
    ],
  },
  {
    id: 'COPY',
    aliases: ['CO', 'CP'],
    category: 'modify',
    label: 'Copy',
    description: 'Creates one or more displaced copies of selected objects',
    steps: [
      'Select object(s) and confirm selection.',
      'Click base point.',
      'Click each copy destination; press Space/Enter when done.',
    ],
  },
  {
    id: 'ROTATE',
    aliases: ['RO'],
    category: 'modify',
    label: 'Rotate',
    description: 'Rotates selected objects around a chosen pivot base point',
    steps: [
      'Select object(s) and confirm selection.',
      'Click pivot base point.',
      'Click target angle point OR type exact angle in degrees (e.g. 90) + Enter.',
    ],
  },
  {
    id: 'SCALE',
    aliases: ['SC'],
    category: 'modify',
    label: 'Scale',
    description: 'Scales selected objects up or down around a base point',
    steps: [
      'Select object(s) and confirm selection.',
      'Click base point.',
      'Type scale factor (e.g. 2 or 0.5) + Enter, or click reference + target length points.',
    ],
  },
  {
    id: 'MIRROR',
    aliases: ['MI'],
    category: 'modify',
    label: 'Mirror',
    description: 'Creates a symmetrical mirrored copy across a two-point axis line',
    steps: [
      'Select object(s) and confirm selection.',
      'Click first point of the mirror line.',
      'Click second point of the mirror line.',
    ],
  },
  {
    id: 'OFFSET',
    aliases: ['O'],
    category: 'modify',
    label: 'Offset',
    description: 'Creates parallel lines/polylines or concentric circles/arcs at an exact distance',
    steps: [
      'Type offset distance (default 200) + Enter if needed.',
      'Click the object to offset.',
      'Click on the side where the offset copy should appear.',
    ],
  },
  {
    id: 'TRIM',
    aliases: ['TR'],
    category: 'modify',
    label: 'Trim',
    description: 'Cuts away line, arc, circle, ray, xline, or polyline segments at crossing edges',
    steps: [
      'Hover over any segment to see the red cut & green keep preview.',
      'Click the portion to remove; press Space/Enter or ESC when finished.',
    ],
    tip: 'Works across lines, arcs, circles, rays, xlines, polylines, rectangles, and blocks.',
  },
  {
    id: 'EXTEND',
    aliases: ['EX'],
    category: 'modify',
    label: 'Extend',
    description: 'Lengthens a line, arc, or open polyline cleanly until it meets the nearest boundary',
    steps: [
      'Hover near the end of a line, arc, or open polyline to preview the green extension.',
      'Click to extend; press Space/Enter or ESC when done.',
    ],
  },
  {
    id: 'FILLET',
    aliases: ['F'],
    category: 'modify',
    label: 'Fillet',
    description: 'Connects two edges with a tangent arc corner (or 180° U-turn for parallel lines)',
    steps: [
      'Set fillet radius in the HUD or type a number (0 for sharp corner) + Enter.',
      'Click the first edge (turns yellow), then hover/click the second edge to preview & apply.',
    ],
  },
  {
    id: 'CHAMFER',
    aliases: ['CHA'],
    category: 'modify',
    label: 'Chamfer',
    description: 'Bevels the corner where two edges meet using distances D1 and D2',
    steps: [
      'Set D1 and D2 in the HUD or type "D1,D2" (or single equal distance) + Enter.',
      'Click the first edge, then hover/click the second edge to preview & apply the bevel.',
    ],
  },
  {
    id: 'STRETCH',
    aliases: ['S'],
    category: 'modify',
    label: 'Stretch',
    description: 'Stretches vertices enclosed inside a selection window while keeping outside ends fixed',
    steps: [
      'Click two opposite corners to define the green stretch window.',
      'Click base point, then destination point (or type distance / @dx,dy).',
    ],
  },
  {
    id: 'BREAK',
    aliases: ['BR'],
    category: 'modify',
    label: 'Break',
    description: 'Splits a line, arc, circle, rect, or polyline cleanly at a chosen point',
    steps: [
      'Hover on an object to see the yellow split marker (OSNAP snaps work!).',
      'Click to split into separate editable pieces.',
    ],
  },
  {
    id: 'JOIN',
    aliases: ['J'],
    category: 'modify',
    label: 'Join',
    description: 'Combines connected lines and polylines into a single polyline',
    steps: [
      'Select 2 or more lines/polylines that share touching endpoints.',
      'Click Done or press Space/Enter to merge them (closed loops auto-close!).',
    ],
    tip: 'Join 4 lines into 1 closed polyline to fill with Hatch or measure single-object Area.',
  },
  {
    id: 'EXPLODE',
    aliases: ['X'],
    category: 'modify',
    label: 'Explode',
    description: 'Breaks a rectangle, polygon, multiline, polyline, or block into individual lines/arcs',
    steps: [
      'Pre-select compound object(s) OR click the compound object on canvas.',
    ],
  },
  {
    id: 'ARRAY',
    aliases: ['AR'],
    category: 'modify',
    label: 'Array',
    description: 'Duplicates selected objects into a grid of rows and columns',
    steps: [
      'Select object(s) and confirm selection.',
      'Set Rows, Columns, Row Offset, and Column Offset, then click Create Array.',
    ],
  },
  {
    id: 'ALIGN',
    aliases: ['AL'],
    category: 'modify',
    label: 'Align',
    description: 'Moves, rotates, and optionally scales objects using 1 or 2 point pairs',
    steps: [
      'Select object(s) and confirm selection.',
      'Click 1st source -> 1st destination (or press Enter after 2nd source for Move-Only).',
      'Toggle Move+Rotate vs Move+Rotate+Scale in HUD, then click 2nd destination.',
    ],
  },
  {
    id: 'LENGTHEN',
    aliases: ['LEN'],
    category: 'modify',
    label: 'Lengthen',
    description: 'Extends or shortens a line, arc, or open polyline end by an exact delta length',
    steps: [
      'Type positive or negative delta (or pick a preset in HUD, e.g. -200, +500).',
      'Hover near the end to preview, then click to adjust length.',
    ],
  },
  {
    id: 'ERASE',
    aliases: ['E', 'DEL', 'DELETE'],
    category: 'modify',
    label: 'Erase',
    description: 'Deletes selected objects or picked objects from unlocked layers',
    steps: [
      'Pre-select object(s) and click Erase (or press Delete), OR click objects one by one.',
    ],
  },

  // Dimension
  {
    id: 'DIMLINEAR',
    aliases: ['DLI'],
    category: 'dimension',
    label: 'Linear Dimension',
    description: 'Measures horizontal or vertical distance with centered text between both side lines',
    steps: [
      'Click first extension line origin.',
      'Click second extension line origin.',
      'Move cursor horizontally or vertically and click to place the dimension line.',
    ],
  },
  {
    id: 'DIMALIGNED',
    aliases: ['DAL'],
    category: 'dimension',
    label: 'Aligned Dimension',
    description: 'Measures true point-to-point distance parallel to an angled edge',
    steps: [
      'Click first point.',
      'Click second point.',
      'Move perpendicular to the edge and click to place the dimension.',
    ],
  },
  {
    id: 'DIMANGULAR',
    aliases: ['DAN'],
    category: 'dimension',
    label: 'Angular Dimension',
    description: 'Measures the angle in degrees between two rays from a shared vertex',
    steps: [
      'Click the corner vertex.',
      'Click a point on the first angle ray.',
      'Click a point on the second angle ray, then click arc placement.',
    ],
  },
  {
    id: 'DIMRADIUS',
    aliases: ['DRA'],
    category: 'dimension',
    label: 'Radius Dimension',
    description: 'Labels the radius (R) of a circle or arc',
    steps: [
      'Click directly on a Circle or Arc.',
      'Click where you want the radius label placed.',
    ],
  },
  {
    id: 'DIMDIAMETER',
    aliases: ['DDI'],
    category: 'dimension',
    label: 'Diameter Dimension',
    description: 'Labels the diameter (Ø) of a circle or arc',
    steps: [
      'Click directly on a Circle or Arc.',
      'Click where you want the diameter label placed.',
    ],
  },
  {
    id: 'DIMARC',
    aliases: ['DAR'],
    category: 'dimension',
    label: 'Arc Length',
    description: 'Measures and labels the curved length along an arc',
    steps: [
      'Click directly on an Arc entity.',
      'Click outside/inside the arc to place the arc-length label.',
    ],
  },
  {
    id: 'DIMCONTINUE',
    aliases: ['DCO'],
    category: 'dimension',
    label: 'Continue Dimension',
    description: 'Chains sequential linear dimensions from the previous dimension line',
    steps: [
      'Ensure a Linear/Aligned dimension already exists.',
      'Click each next extension point along the chain; press ESC/Enter when done.',
    ],
  },
  {
    id: 'DIMBASELINE',
    aliases: ['DBA'],
    category: 'dimension',
    label: 'Baseline Dimension',
    description: 'Stacks multiple linear dimensions sharing the same first baseline origin',
    steps: [
      'Ensure a Linear/Aligned dimension already exists.',
      'Click each subsequent target point; press ESC/Enter when done.',
    ],
  },
  {
    id: 'DIMORDINATE',
    aliases: ['DOR'],
    category: 'dimension',
    label: 'Ordinate Dimension',
    description: 'Displays exact X or Y coordinate datum from origin (0,0)',
    steps: [
      'Click the feature point.',
      'Drag horizontally (for Y ordinate) or vertically (for X ordinate) and click.',
    ],
  },
  {
    id: 'LEADER',
    aliases: ['LE'],
    category: 'dimension',
    label: 'Leader',
    description: 'Draws an arrowed callout pointer with editable note text',
    steps: [
      'Click arrow tip point on feature.',
      'Click elbow/landing point.',
      'Press Space/Enter and enter the callout text.',
    ],
  },
  {
    id: 'MLEADER',
    aliases: ['MLE'],
    category: 'dimension',
    label: 'Multileader',
    description: 'Draws a boxed multileader callout annotation',
    steps: [
      'Click arrow tip point and landing point(s).',
      'Press Space/Enter and enter the multileader callout text.',
    ],
  },
  {
    id: 'DIMSTYLE',
    aliases: ['D', 'DDIM'],
    category: 'dimension',
    label: 'Dim Style Manager',
    description: 'Configures text height, arrow size, precision, units, and placement',
    steps: [
      'Select a style (ISO-25 or Architectural-100), edit parameters, and click Set Current.',
    ],
  },

  // View & Utility
  {
    id: 'SELECT',
    aliases: ['SEL'],
    category: 'view',
    label: 'Select',
    description: 'Returns to default pointer selection mode (Window / Crossing / Multi-Select)',
    steps: [
      'Click an object to select; Hold Shift or enable MULTI mode to select multiple.',
      'Drag Left→Right for Window (blue, fully inside) or Right→Left for Crossing (green).',
    ],
  },
  {
    id: 'SELECTSIMILAR',
    aliases: ['SS', 'SELECTSIMILAR'],
    category: 'view',
    label: 'Select Similar',
    description: 'Selects all objects in the drawing matching the selected object type and layer',
    steps: [
      'Select one or more reference objects first, then run SELECTSIMILAR (SS).',
    ],
  },
  {
    id: 'DIST',
    aliases: ['DI', 'MEASURE'],
    category: 'view',
    label: 'Distance & Angle',
    description: 'Measures exact distance, ΔX, ΔY, and angle between any two points without drawing',
    steps: [
      'Click first point on canvas.',
      'Click second point to display Distance, ΔX, ΔY, and Angle in the Command Log.',
    ],
  },
  {
    id: 'AREA',
    aliases: ['AA'],
    category: 'view',
    label: 'Measure Area',
    description: 'Measures enclosed area & perimeter of picked polygon points or selected objects',
    steps: [
      'Select closed objects/4-line rectangle to see Area immediately, OR pick 3+ boundary points.',
      'Press Space/Enter to calculate enclosed Area & Perimeter.',
    ],
  },
  {
    id: 'ID',
    aliases: ['IDPOINT', 'COORD'],
    category: 'view',
    label: 'ID Coordinates',
    description: 'Picks any point on the .DWG canvas to display exact X, Y, Z coordinates',
    steps: [
      'Click or tap any point/snap on the drawing to inspect its exact X, Y coordinates.',
    ],
  },
  {
    id: 'FIND',
    aliases: ['SEARCH', 'TEXTFIND'],
    category: 'view',
    label: 'Find Text in DWG',
    description: 'Searches labels, room names, dimensions, and block attributes and zooms straight to matches',
    steps: [
      'Type any text or dimension keyword (Ctrl+F / FIND) and press Enter or Next to jump between matches.',
    ],
  },
  {
    id: 'PAN',
    aliases: ['P'],
    category: 'view',
    label: 'Pan',
    description: 'Pans the drawing viewport freely in any direction',
    steps: [
      'Drag with left mouse button (or middle-mouse drag anytime in any command).',
      'Press ESC when finished.',
    ],
  },
  {
    id: 'ZOOM_IN',
    aliases: ['ZI'],
    category: 'view',
    label: 'Zoom In',
    description: 'Zooms into the center of the viewport',
    steps: ['Click Zoom In (or scroll mouse wheel forward at cursor).'],
  },
  {
    id: 'ZOOM_OUT',
    aliases: ['ZO'],
    category: 'view',
    label: 'Zoom Out',
    description: 'Zooms out from the center of the viewport',
    steps: ['Click Zoom Out (or scroll mouse wheel backward at cursor).'],
  },
  {
    id: 'ZOOM_EXTENTS',
    aliases: ['ZE', 'Z'],
    category: 'view',
    label: 'Zoom Extents',
    description: 'Fits all visible drawing objects cleanly inside the viewport',
    steps: ['Click Zoom Extents or type Z + Space/Enter.'],
  },
  {
    id: 'ZOOM_WINDOW',
    aliases: ['ZW'],
    category: 'view',
    label: 'Zoom Window',
    description: 'Zooms tightly into a user-drawn rectangular window area',
    steps: [
      'Click first corner of desired zoom area.',
      'Click opposite corner to zoom directly into that region.',
    ],
  },
  {
    id: 'UNDO',
    aliases: ['U'],
    category: 'manage',
    label: 'Undo',
    description: 'Reverses the most recent drawing or property modification',
    steps: ['Click Undo or press Ctrl+Z.'],
  },
  {
    id: 'REDO',
    aliases: ['REDO'],
    category: 'manage',
    label: 'Redo',
    description: 'Restores the last undone operation',
    steps: ['Click Redo or press Ctrl+Y.'],
  },
  {
    id: 'LAYER',
    aliases: ['LA'],
    category: 'manage',
    label: 'Layer Manager',
    description: 'Manages drawing layers, colors, linetypes, lineweights, freeze, and lock states',
    steps: [
      'Click a layer row to make it active, or click + Add to create a new layer.',
      'Double-click a layer name to rename it.',
    ],
  },
  {
    id: 'PROPERTIES',
    aliases: ['PR', 'MO'],
    category: 'manage',
    label: 'Properties',
    description: 'Inspects and edits full geometry, coordinates, area, layer, and style of selected objects',
    steps: [
      'Select one or multiple objects (including 4 lines forming a rectangle) to view & edit all properties.',
    ],
  },
  {
    id: 'UNITS',
    aliases: ['UN', 'DWGUNITS', 'DDUNITS'],
    category: 'manage',
    label: 'Drawing Units & Converter',
    description: 'Configures linear/angular unit formats, precision, dual metric/imperial readouts, and converts drawing geometry between units',
    steps: [
      'Choose Length format (Decimal, Architectural, Engineering, Fractional, Scientific) & Angle format (Degrees, DMS, Grads, Radians, Surveyor).',
      'Pick a target Insertion Scale (mm, cm, m, in, ft, etc.) and optionally scale existing drawing geometry & styles accurately.',
    ],
  },
  {
    id: 'NEW',
    aliases: ['NEW', 'NEWDWG'],
    category: 'file',
    label: 'New .DWG Drawing',
    description: 'Creates a blank .DWG drawing directly in Model Space ready for immediate drafting',
    steps: ['Click New (Ctrl+N) or + New .DWG tab to open a fresh .DWG directly in Model Space.'],
  },
  {
    id: 'OPEN',
    aliases: ['OPEN', 'IMPORT', 'DWGIN', 'DXFIN'],
    category: 'file',
    label: 'Open / Import Drawing',
    description: 'Opens binary .DWG, ASCII/Binary .DXF, layered .SVG, or .CADMASTER files',
    steps: ['Choose a local file or drag-and-drop it directly onto the CAD canvas.'],
  },
  {
    id: 'SAVE',
    aliases: ['QSAVE', 'SAVE'],
    category: 'file',
    label: 'Save',
    description: 'Quick-saves the active drawing in its current format (or opens Save As for .DWG)',
    steps: ['Click Save or press Ctrl+S.'],
  },
  {
    id: 'SAVEAS',
    aliases: ['SAVEAS'],
    category: 'file',
    label: 'Save As',
    description: 'Saves the drawing with a chosen filename and format (.DXF, .CADMASTER, .SVG, .PDF, .PNG)',
    steps: [
      'Enter desired file name.',
      'Select output format (.DXF for AutoCAD, .CADMASTER native, .SVG, .PDF, or .PNG) and confirm.',
    ],
  },
  {
    id: 'DXFOUT',
    aliases: ['DXF', 'DXFOUT'],
    category: 'file',
    label: 'Export AutoCAD DXF',
    description: 'Exports the drawing directly as an AutoCAD-compatible AC1015 .DXF file',
    steps: ['Click Export .DXF to download immediately.'],
  },
  {
    id: 'SVGOUT',
    aliases: ['SVG', 'SVGOUT'],
    category: 'file',
    label: 'Export Vector SVG',
    description: 'Exports layered vector graphics as .SVG',
    steps: ['Click Export .SVG to download the vector SVG file.'],
  },
  {
    id: 'PNGOUT',
    aliases: ['PNG', 'PNGOUT'],
    category: 'file',
    label: 'Export PNG Image',
    description: 'Renders and downloads a crisp 2400×1600 .PNG blueprint image',
    steps: ['Click Export .PNG to download the high-resolution image.'],
  },
  {
    id: 'DWG',
    aliases: ['DWG', 'DWG2DXF', 'EXPORT'],
    category: 'file',
    label: 'DWG & Format Center',
    description: 'Imports .DWG files and converts binary .DWG files directly to .DXF',
    steps: ['Use Open / Import to edit a .DWG or click Convert .DWG → .DXF.'],
  },
  {
    id: 'PRINT',
    aliases: ['PLOT', 'PRINT'],
    category: 'file',
    label: 'Print / PDF',
    description: 'Opens Page Setup, live print preview, and Vector PDF 1.4 export',
    steps: [
      'Select paper size (A0–A4), orientation, plot scale, and color mode.',
      'Click Export Vector PDF or Print.',
    ],
  },
];

export function getCommandDefinition(id: CadCommandId): CommandDefinition | undefined {
  return COMMAND_REGISTRY.find((c) => c.id === id);
}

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
 * Parses CAD coordinate input with full unit & angle format awareness:
 * - "100,200" or "10'-6\",5'" or "2.5m,1.2m" -> absolute Cartesian
 * - "@50,0" or "@2.5m,0" -> relative Cartesian from lastPoint
 * - "@100<45", "@10'-6\"<45d30'", "@2.5m<N45E", "@50<50g" -> relative Polar from lastPoint
 * - "100<45" -> absolute Polar from origin
 * - "500" or "10'6\"" or "2.5m" -> direct distance along cursorWorld from lastPoint
 */
export function parseCoordinateInput(
  raw: string,
  lastPoint: Point2D | null,
  cursorWorld: Point2D | null,
  settings?: Partial<DraftingSettings>
): Point2D | null {
  const s = raw.trim();
  if (!s) return null;

  const activeUnit = settings?.units || 'mm';
  const isRel = s.startsWith('@');
  const body = isRel ? s.slice(1).trim() : s;
  const origin = isRel && lastPoint ? lastPoint : { x: 0, y: 0 };

  // Polar: dist<angle (supports unit-suffixed/feet-inch distance & DMS/Surveyor/Grad/Rad angle)
  const ltIdx = body.indexOf('<');
  if (ltIdx > 0) {
    const distPart = body.slice(0, ltIdx).trim();
    const angPart = body.slice(ltIdx + 1).trim();
    const r = parseUnitLength(distPart, activeUnit);
    const deg = parseUnitAngle(angPart, settings);
    if (r !== null && deg !== null) {
      return polarPoint(origin, r, degToRad(deg));
    }
  }

  // Cartesian: x,y (supports unit-suffixed / architectural x and y)
  const commaIdx = body.indexOf(',');
  if (commaIdx > 0 && body.indexOf(',', commaIdx + 1) === -1) {
    const xPart = body.slice(0, commaIdx).trim();
    const yPart = body.slice(commaIdx + 1).trim();
    const x = parseUnitLength(xPart, activeUnit);
    const y = parseUnitLength(yPart, activeUnit);
    if (x !== null && y !== null) {
      return add(origin, { x, y });
    }
  }

  // Direct distance entry (number, feet-inch like 10'6", or unit-suffixed like 2.5m) along cursor direction
  if (!isRel && lastPoint) {
    const d = parseUnitLength(body, activeUnit);
    if (d !== null) {
      const dir = cursorWorld ? normalize(sub(cursorWorld, lastPoint)) : { x: 1, y: 0 };
      return add(lastPoint, { x: dir.x * d, y: dir.y * d });
    }
  }

  return null;
}

export type CadCursorMode = 'default' | 'crosshair' | 'pickbox' | 'text' | 'zoom' | 'pan';

export interface CommandCursorSpec {
  mode: CadCursorMode;
  badge: string | null;
}

const SELECTION_COMMANDS: ReadonlySet<CadCommandId> = new Set([
  'MOVE',
  'COPY',
  'ROTATE',
  'SCALE',
  'MIRROR',
  'ALIGN',
  'BLOCK',
  'JOIN',
  'ARRAY',
]);

const ALWAYS_PICKBOX_COMMANDS: ReadonlySet<CadCommandId> = new Set([
  'ERASE',
  'TRIM',
  'EXTEND',
  'FILLET',
  'CHAMFER',
  'BREAK',
  'LENGTHEN',
  'EXPLODE',
  'SELECTSIMILAR',
]);

const CURSOR_BADGE_MAP: Partial<Record<CadCommandId, string>> = {
  LINE: 'LINE',
  PLINE: 'PLINE',
  XLINE: 'XLINE',
  RAY: 'RAY',
  MLINE: 'MLINE',
  CIRCLE: 'CIRCLE',
  ARC: 'ARC',
  ELLIPSE: 'ELLIPSE',
  RECTANG: 'RECT',
  POLYGON: 'POLY',
  SPLINE: 'SPLINE',
  POINT: 'POINT',
  HATCH: 'HATCH',
  BOUNDARY: 'BND',
  TEXT: 'TEXT',
  MTEXT: 'MTEXT',
  TEXTEDIT: 'EDIT',
  BLOCK: 'BLOCK',
  INSERT: 'INSERT',
  MOVE: 'MOVE',
  COPY: 'COPY',
  ROTATE: 'ROTATE',
  SCALE: 'SCALE',
  MIRROR: 'MIRROR',
  OFFSET: 'OFFSET',
  TRIM: 'TRIM',
  EXTEND: 'EXTEND',
  FILLET: 'FILLET',
  CHAMFER: 'CHAMFER',
  STRETCH: 'STRETCH',
  BREAK: 'BREAK',
  JOIN: 'JOIN',
  EXPLODE: 'EXPLODE',
  ARRAY: 'ARRAY',
  ALIGN: 'ALIGN',
  LENGTHEN: 'LENGTH',
  ERASE: 'ERASE',
  DIMLINEAR: 'DLI',
  DIMALIGNED: 'DAL',
  DIMANGULAR: 'DAN',
  DIMRADIUS: 'DRA',
  DIMDIAMETER: 'DDI',
  DIMARC: 'DAR',
  DIMCONTINUE: 'DCO',
  DIMBASELINE: 'DBA',
  DIMORDINATE: 'DOR',
  LEADER: 'LEADER',
  MLEADER: 'MLEADER',
  PAN: 'PAN',
  ZOOM_WINDOW: 'ZOOM',
  SELECTSIMILAR: 'SIMILAR',
  DIST: 'DIST',
  AREA: 'AREA',
  ID: 'ID',
};

/**
 * Returns the AutoCAD-authentic canvas cursor shape & icon badge for the active command and step.
 */
export function getCommandCursorSpec(
  commandId: CadCommandId | null,
  step = 0,
  pointCount = 0
): CommandCursorSpec {
  if (!commandId) {
    return { mode: 'default', badge: null };
  }
  const badge = CURSOR_BADGE_MAP[commandId] ?? commandId;

  if (commandId === 'PAN') {
    return { mode: 'pan', badge };
  }
  if (commandId === 'ZOOM_WINDOW') {
    return { mode: 'zoom', badge };
  }
  if (commandId === 'TEXT' || commandId === 'MTEXT' || commandId === 'TEXTEDIT') {
    return { mode: 'text', badge };
  }
  if (SELECTION_COMMANDS.has(commandId) && step === 0) {
    return { mode: 'pickbox', badge };
  }
  if (ALWAYS_PICKBOX_COMMANDS.has(commandId)) {
    return { mode: 'pickbox', badge };
  }
  if (commandId === 'OFFSET' && step === 0) {
    return { mode: 'pickbox', badge };
  }
  if (
    (commandId === 'DIMRADIUS' || commandId === 'DIMDIAMETER' || commandId === 'DIMARC') &&
    pointCount === 0
  ) {
    return { mode: 'pickbox', badge };
  }
  return { mode: 'crosshair', badge };
}

