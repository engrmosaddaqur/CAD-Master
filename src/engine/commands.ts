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
  | 'BHATCH'
  | 'GRADIENT'
  | 'BOUNDARY'
  | 'REVCLOUD'
  | 'WIPEOUT'
  | 'TABLE'
  | 'TEXT'
  | 'MTEXT'
  | 'TEXTEDIT'
  | 'BLOCK'
  | 'INSERT'
  | 'ATTDEF'
  | 'EATTEDIT'
  | 'BEDIT'
  | 'WBLOCK'
  | 'UNIVERSALBLOCKS'
  // Modify (21)
  | 'MOVE'
  | 'COPY'
  | 'ROTATE'
  | 'SCALE'
  | 'CALIBRATE'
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
  | 'MATCHPROP'
  | 'OVERKILL'
  | 'ERASE'
  | 'HATCHEDIT'
  | 'TABLEEDIT'
  // Dimension & Leaders (18)
  | 'DIMLINEAR'
  | 'DIMALIGNED'
  | 'DIMANGULAR'
  | 'DIMRADIUS'
  | 'DIMDIAMETER'
  | 'DIMARC'
  | 'DIMCONTINUE'
  | 'DIMBASELINE'
  | 'DIMORDINATE'
  | 'CENTERMARK'
  | 'CENTERLINE'
  | 'LEADER'
  | 'MLEADER'
  | 'ADD_LEADER'
  | 'REMOVE_LEADER'
  | 'MLEADER_ALIGN'
  | 'MLEADER_COLLECT'
  | 'MLEADERSTYLE'
  | 'DIMSTYLE'
  | 'STYLE'
  // Markup
  | 'MARKUP_CALLOUT'
  | 'MARKUP_HIGHLIGHT'
  | 'MARKUP_STAMP'
  | 'MARKUP_FREEHAND'
  // Navigation & Utility
  | 'SELECT'
  | 'SELECTSIMILAR'
  | 'FENCE'
  | 'WPOLYGON'
  | 'CPOLYGON'
  | 'LASSO'
  | 'SCYCLE'
  | 'QSELECT'
  | 'FILTER'
  | 'SELECTPREV'
  | 'INVERTSELECT'
  | 'SELECTALL'
  | 'DESELECT'
  | 'ISOLATEOBJECTS'
  | 'HIDEOBJECTS'
  | 'UNISOLATEOBJECTS'
  | 'PICKFIRST'
  | 'PICKADD'
  | 'DIST'
  | 'AREA'
  | 'ID'
  | 'FIND'
  | 'PAN'
  | 'ZOOM_IN'
  | 'ZOOM_OUT'
  | 'ZOOM_EXTENTS'
  | 'ZOOM_WINDOW'
  | 'VIEW'
  | 'VIEW_PREV'
  | 'VIEW_NEXT'
  | 'REDRAW'
  | 'REGEN'
  | 'REGENALL'
  | 'STEERINGWHEELS'
  | 'SHOWMOTION'
  | 'CAMERA'
  | 'WALK'
  | 'FLY'
  | 'HIDE'
  | 'RENDER'
  | 'ANIPATH'
  | 'UCSICON'
  | 'CLEANSCREEN'
  | 'UIMANAGER'
  | 'LOCKUI'
  | 'VISUALSTYLES'
  | 'CANNOSCALE'
  | 'MVIEW'
  | 'VPORTS'
  | 'MSPACE'
  | 'PSPACE'
  | 'PAGESETUP'
  | 'NEWLAYOUT'
  | 'VPCLIP'
  | 'VPLOCK'
  | 'VPMAX'
  | 'VPMIN'
  | 'NORTHARROW'
  | 'SCALEBAR'
  | 'LEGEND'
  | 'VIEWBASE'
  | 'VIEWPROJ'
  | 'VIEWSECTION'
  | 'VIEWDETAIL'
  | 'VIEWUPDATE'
  | 'UNDO'
  | 'REDO'
  | 'CUTCLIP'
  | 'CUTBASE'
  | 'COPYCLIP'
  | 'COPYBASE'
  | 'COPYLINK'
  | 'PASTECLIP'
  | 'PASTEBLOCK'
  | 'PASTEASHYPERLINK'
  | 'PASTEORIG'
  | 'PASTESPEC'
  | 'OLELINKS'
  | 'LAYER'
  | 'LAYERSTATE'
  | 'LAYISO'
  | 'LAYUNISO'
  | 'LAYFRZ'
  | 'LAYOFF'
  | 'LAYON'
  | 'LAYTHW'
  | 'LAYLCK'
  | 'LAYULK'
  | 'LAYMCUR'
  | 'LAYCUR'
  | 'LAYERP'
  | 'LTYPE'
  | 'LWEIGHT'
  | 'COLOR'
  | 'CETRANSPARENCY'
  | 'SCALELISTEDIT'
  | 'TABLESTYLE'
  | 'PLOTSTYLE'
  | 'DDPTYPE'
  | 'MLSTYLE'
  | 'THICKNESS'
  | 'LIMITS'
  | 'RENAME'
  | 'GROUP'
  | 'UNGROUP'
  | 'XREF'
  | 'ATTACH'
  | 'DWGATTACH'
  | 'DWFATTACH'
  | 'DGNATTACH'
  | 'PDFATTACH'
  | 'IMAGEATTACH'
  | 'FIELD'
  | '3DSIN'
  | 'ACISIN'
  | 'DXBIN'
  | 'WMFIN'
  | 'INSERTOBJ'
  | 'HYPERLINK'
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
  | 'DWGPROPS'
  | 'PURGE'
  | 'AUDIT'
  | 'PRINT'
  | 'OPTIONS'
  // 3D Solid Modeling, 2D-to-3D, Boolean CSG, Navigation & Export
  | 'BOX'
  | 'CYLINDER'
  | 'CONE'
  | 'SPHERE'
  | 'PYRAMID'
  | 'WEDGE'
  | 'TORUS'
  | 'HELIX'
  | 'EXTRUDE'
  | 'PRESSPULL'
  | 'REVOLVE'
  | 'SWEEP'
  | 'LOFT'
  | 'UNION'
  | 'SUBTRACT'
  | 'INTERSECT'
  | 'SECTIONPLANE'
  | 'SHELL'
  | '3DORBIT'
  | '3DMOVE'
  | '3DROTATE'
  | '3DSCALE'
  | '3DARRAY'
  | '3DMIRROR'
  | '3DPLAN'
  | 'STLOUT'
  | 'OBJOUT'
  | 'VPOINT3D'
  // Workspaces & UI Customization
  | 'WSSAVE'
  | 'WSSETTINGS'
  | 'CUI'
  // AutoCAD Tools Menu Commands
  | 'SPELL'
  | 'DRAWORDER'
  | 'UPDATEFIELD'
  | 'REFEDIT'
  | 'DATAEXTRACTION'
  | 'DATALINK'
  | 'DATALINKUPDATE'
  | 'ACTRECORD'
  | 'ACTSTOP'
  | 'ACTPLAY'
  | 'APPLOAD'
  | 'SCRIPT'
  | 'VBARUN'
  | 'VBAIDE'
  | 'VLISP'
  | 'IMAGEADJUST'
  | 'IMAGEQUALITY'
  | 'IMAGEFRAME'
  | 'UCS'
  | 'UCSMAN'
  | 'GEOGRAPHICLOCATION'
  | 'STANDARDS'
  | 'CHECKSTANDARDS'
  | 'LAYTRANS'
  | 'LAYOUTWIZARD'
  | 'DSETTINGS'
  | 'TABLET'
  | 'LIST'
  | 'MASSPROP'
  | 'TIME'
  | 'STATUS'
  | 'SETVAR'
  | 'MEASURERADIUS'
  | 'MEASUREANGLE'
  | 'QUICKCALC'
  | 'ALIASEDIT'
  // Extended Draw, Modify & Express
  | 'DONUT'
  | 'DIVIDE'
  | 'MEASURE'
  | 'REGION'
  | '3DPOLY'
  | 'SOLID'
  | 'PEDIT'
  | 'SPLINEDIT'
  | 'ARRAYPATH'
  | 'ARRAYPOLAR'
  | 'BLEND'
  | 'BREAKATPOINT'
  | 'CHSPACE'
  | 'REVERSE'
  | 'SETBYLAYER'
  | 'BURST'
  | 'BREAKLINE'
  | 'ARCTEXT'
  | 'TXTEXP'
  | 'FLATTEN'
  | 'TCOUNT'
  | 'XLIST'
  | 'ATTOUT'
  | 'ATTIN'
  | 'BLOCKREPLACE'
  | 'TCASE'
  | 'TJUST'
  | 'TORIENT'
  | 'TXT2MTXT'
  | 'TEXTMASK'
  | 'TEXTUNMASK'
  | 'TCIRCLE'
  | 'VPSYNC'
  | 'VPSCALE'
  | 'LAYOUTMERGE'
  | 'DIMREASSOC'
  | 'DIMEX'
  | 'GETSEL'
  | 'FASTSEL'
  | 'PROPULATE'
  | 'SHOWURLS'
  | 'ABOUTEXPRESS'
  // Extended Dimension & GD&T
  | 'DIMJOGGED'
  | 'TOLERANCE'
  | 'DIMBREAK'
  | 'DIMSPACE'
  | 'DIMEDIT_OBLIQUE'
  | 'DIMINSPECT'
  // Parametric Geometric & Dimensional Constraints
  | 'PARAMETERS'
  | 'GCCOINCIDENT'
  | 'GCPARALLEL'
  | 'GCPERPENDICULAR'
  | 'GCTANGENT'
  | 'GCCONCENTRIC'
  | 'GCSYMMETRIC'
  | 'GCEQUAL'
  | 'GCFIX'
  | 'GCHORIZONTAL'
  | 'GCVERTICAL'
  | 'GCAUTOCONSTRAIN'
  | 'DCLINEAR'
  | 'DCALIGNED'
  | 'DCRADIUS'
  | 'DCANGULAR'
  | 'DELCON'
  // Civil & Railway Engineering + 3D World
  | 'COGOIMPORT'
  | 'CIVILALIGNMENT'
  | 'CIVILPROFILE'
  | 'TIN_SURFACE'
  | 'CORRIDOR_3D'
  | 'SAMPLE_WORLD3D'
  | 'WORKSPACE_WORLD3D'
  // Production Output & Cloud Collaboration
  | 'PUBLISH'
  | 'CLOUDSYNC';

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
    aliases: ['L', 'LIN'],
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
    aliases: [],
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
    aliases: ['H', '-HATCH'],
    category: 'draw',
    label: 'Hatch',
    description: 'Fills closed boundaries or islands with 50+ AutoCAD patterns, Solid fill, or Gradient shading',
    steps: [
      'Choose a Hatch pattern, scale, angle, or open Hatch & Gradient Settings from the top HUD.',
      'Click inside any enclosed boundary/island region or pre-select closed shapes.',
    ],
    tip: 'Type BH or click Settings in the HUD for the full Hatch & Gradient Gallery.',
  },
  {
    id: 'BHATCH',
    aliases: ['BH', 'HATCHDLG', 'HATCHSETTINGS'],
    category: 'draw',
    label: 'Hatch & Gradient...',
    description: 'Opens the full AutoCAD Hatch & Gradient dialog with pattern swatches, islands, origin & transparency',
    steps: [
      'Pick a pattern or gradient, configure scale, angle, origin, and island detection.',
      'Click Pick Points or Apply to Selected Boundaries.',
    ],
  },
  {
    id: 'GRADIENT',
    aliases: ['GD', 'GRAD'],
    category: 'draw',
    label: 'Gradient',
    description: 'Fills enclosed boundaries with 1-color or 2-color smooth AutoCAD gradient shading',
    steps: [
      'Configure gradient colors & shape or pick inside any enclosed region.',
      'Click inside a closed room or pre-select boundaries to apply gradient fill.',
    ],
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
    description: 'Inserts a saved SI (Metric) or FPS (Imperial) block with automatic INSUNITS scaling',
    steps: [
      'Choose a block, SI/FPS scale, and rotation in the Blocks panel.',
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
    aliases: ['LE', 'QLEADER'],
    category: 'dimension',
    label: 'Leader with Text',
    description: 'Draws a customizable straight or spline arrowed leader with multiline text, frame, dogleg, or tag bubble',
    steps: [
      'Choose options in the top bar (Straight/Spline, Arrow, Dogleg, Frame, Content) or type keywords.',
      'Click the arrowhead tip point, elbow vertex(es), and landing point.',
      'Press Space/Enter (or click Finish & Text) to compose multiline callout text and options.',
    ],
  },
  {
    id: 'MLEADER',
    aliases: ['MLE', 'MLD'],
    category: 'dimension',
    label: 'Multileader',
    description: 'Draws a style-driven multileader callout with auto-dogleg, text/block tag content, frame, mask, and branch arms',
    steps: [
      'Pick a style or toggle Straight/Spline, Arrowhead, Content (MText/Tag/None), Frame, Mask, or Placement Order.',
      'Click the arrowhead point and landing point (auto-adds horizontal dogleg).',
      'Enter multiline callout text or tag label in the Leader Editor, or use ADD_LEADER to add more arrows.',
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
    aliases: ['SS'],
    category: 'view',
    label: 'Select Similar',
    description: 'Selects all objects in the drawing matching the selected object type and layer',
    steps: [
      'Select one or more reference objects first, then run SELECTSIMILAR (SS).',
    ],
  },
  {
    id: 'FENCE',
    aliases: ['FS'],
    category: 'view',
    label: 'Fence Select',
    description: 'Draws a multi-segment fence line and selects every object it crosses',
    steps: [
      'Click first fence point on the canvas.',
      'Click subsequent fence points across objects you want to select.',
      'Press Space/Enter or click Finish to select all crossed objects.',
    ],
  },
  {
    id: 'WPOLYGON',
    aliases: ['WP', 'WINDOWPOLYGON'],
    category: 'view',
    label: 'Window Polygon',
    description: 'Draws a closed polygon and selects objects completely enclosed within it',
    steps: [
      'Click 3 or more polygon vertices surrounding the target objects.',
      'Press Space/Enter or click Finish to select fully enclosed objects.',
    ],
  },
  {
    id: 'CPOLYGON',
    aliases: ['CPOLY', 'CROSSINGPOLYGON'],
    category: 'view',
    label: 'Crossing Polygon',
    description: 'Draws a closed polygon and selects objects inside or crossing its boundary',
    steps: [
      'Click 3 or more polygon vertices across the target objects.',
      'Press Space/Enter or click Finish to select enclosed and crossed objects.',
    ],
  },
  {
    id: 'LASSO',
    aliases: ['LSEL'],
    category: 'view',
    label: 'Lasso Select Mode',
    description: 'Toggles freehand Lasso drag selection (Left→Right = Window, Right→Left = Crossing)',
    steps: [
      'Run LASSO to toggle freehand Lasso drag mode on/off, or press Space during a drag.',
    ],
  },
  {
    id: 'SCYCLE',
    aliases: ['SELECTIONCYCLING', 'CYCLING'],
    category: 'view',
    label: 'Selection Cycling',
    description: 'Toggles the overlapping-object Selection Cycling picker when clicking stacked entities',
    steps: [
      'Hover stacked lines/shapes to see the overlap indicator, then click or press Tab to cycle.',
    ],
  },
  {
    id: 'QSELECT',
    aliases: ['QS', 'QUICKSELECT'],
    category: 'view',
    label: 'Quick Select',
    description: 'Selects objects filtered by Object Type, Layer, and Color criteria',
    steps: [
      'Choose Object Type, Layer, Color, and Selection Mode, then click Apply.',
    ],
  },
  {
    id: 'SELECTPREV',
    aliases: ['PREV', 'PREVIOUS'],
    category: 'view',
    label: 'Select Previous',
    description: 'Restores the most recent previous selection set',
    steps: [
      'Run PREV to immediately re-select your previous selection set.',
    ],
  },
  {
    id: 'INVERTSELECT',
    aliases: ['INVERT', 'SEL_INVERT'],
    category: 'view',
    label: 'Invert Selection',
    description: 'Swaps selected and unselected visible objects in the active space',
    steps: [
      'Run INVERT to select all currently unselected visible objects.',
    ],
  },
  {
    id: 'SELECTALL',
    aliases: ['ALL', 'SEL_ALL'],
    category: 'view',
    label: 'Select All',
    description: 'Selects all visible objects in the active Model or Paper Space',
    steps: [
      'Run ALL or press Ctrl+A to select every visible object.',
    ],
  },
  {
    id: 'FILTER',
    aliases: ['FI', 'SELFILTER'],
    category: 'view',
    label: 'Object Selection Filters',
    description: 'Builds multi-criteria AND/OR selection filter rules with wildcards and geometric bounds',
    steps: [
      'Add property or geometric rules (Type, Layer, Color, Linetype, Text, Block, Length, Radius, Area) and apply.',
    ],
  },
  {
    id: 'DESELECT',
    aliases: ['SELECTNONE', 'CLEARSEL'],
    category: 'view',
    label: 'Deselect All',
    description: 'Clears the active selection set (same as pressing Esc when idle)',
    steps: ['Clears all selected objects and grips immediately.'],
  },
  {
    id: 'ISOLATEOBJECTS',
    aliases: ['ISOLATE', 'ISOOBJ'],
    category: 'view',
    label: 'Isolate Objects',
    description: 'Keeps only the selected objects visible and temporarily hides all other objects',
    steps: ['Select one or more objects and run ISOLATEOBJECTS to focus exclusively on them.'],
  },
  {
    id: 'HIDEOBJECTS',
    aliases: ['HIDEOBJ'],
    category: 'view',
    label: 'Hide Objects',
    description: 'Temporarily hides selected objects from the viewport without changing layer states',
    steps: ['Select objects to temporarily hide and run HIDEOBJECTS; restore with UNISOLATEOBJECTS.'],
  },
  {
    id: 'UNISOLATEOBJECTS',
    aliases: ['UNISOLATE', 'UNHIDEOBJ'],
    category: 'view',
    label: 'End Object Isolation',
    description: 'Restores all objects hidden by ISOLATEOBJECTS or HIDEOBJECTS',
    steps: ['Restores visibility for all isolated or hidden objects in the drawing.'],
  },
  {
    id: 'PICKFIRST',
    aliases: ['NOUNVERB'],
    category: 'manage',
    label: 'Noun/Verb Selection (PICKFIRST)',
    description: 'Toggles whether objects selected before a command are automatically passed into Modify commands',
    steps: ['Run PICKFIRST to toggle Noun/Verb pre-selection ON or OFF.'],
  },
  {
    id: 'PICKADD',
    aliases: [],
    category: 'manage',
    label: 'Additive Selection (PICKADD)',
    description: 'Toggles cumulative click selection (PICKADD=2) vs Shift-to-add (PICKADD=0)',
    steps: ['Run PICKADD to toggle cumulative click selection vs Shift-to-add mode.'],
  },
  {
    id: 'TABLE',
    aliases: ['TB'],
    category: 'draw',
    label: 'Table',
    description: 'Inserts a structured CAD schedule table with editable rows, columns, and cell text',
    steps: [
      'Optionally type rows,cols (e.g. 5,4) in the command bar.',
      'Click insertion point on canvas to place the table.',
    ],
  },
  {
    id: 'REVCLOUD',
    aliases: ['RC', 'CLOUD'],
    category: 'draw',
    label: 'Revision Cloud',
    description: 'Creates a scalloped revision cloud polyline around a rectangular markup region',
    steps: [
      'Click first corner of the revision cloud.',
      'Click opposite corner (or type chord radius first) to place scalloped cloud.',
    ],
  },
  {
    id: 'WIPEOUT',
    aliases: ['WO'],
    category: 'draw',
    label: 'Wipeout Mask',
    description: 'Creates a closed polygonal mask matching canvas background to hide geometry underneath',
    steps: [
      'Pick 3 or more boundary vertices around the area to mask.',
      'Press Space/Enter or type C to close the wipeout polygon.',
    ],
  },
  {
    id: 'CENTERMARK',
    aliases: ['CM'],
    category: 'dimension',
    label: 'Center Mark',
    description: 'Places associative crosshair centerlines on a selected circle or arc',
    steps: ['Click any circle or arc to place centerlines extending past its radius.'],
  },
  {
    id: 'CENTERLINE',
    aliases: ['CL'],
    category: 'dimension',
    label: 'Centerline',
    description: 'Draws a centered Center linetype axis midway between two selected line segments',
    steps: [
      'Click the first line segment.',
      'Click the second line segment to draw the symmetric centerline between them.',
    ],
  },
  {
    id: 'MATCHPROP',
    aliases: ['MA', 'PAINTER'],
    category: 'modify',
    label: 'Match Properties',
    description: 'Copies layer, color, linetype, lineweight, and transparency from a source object to targets',
    steps: [
      'Click the source object whose properties you want to copy.',
      'Click one or more target objects to apply matching properties (ESC when finished).',
    ],
  },
  {
    id: 'OVERKILL',
    aliases: ['OK', 'DEDUP'],
    category: 'modify',
    label: 'Overkill Cleanup',
    description: 'Removes overlapping or duplicate lines, circles, arcs, points, and polylines on unlocked layers',
    steps: ['Run OVERKILL (or click Overkill) to clean duplicate overlapping geometry automatically.'],
  },
  {
    id: 'CALIBRATE',
    aliases: ['SCALEREF', 'CAL'],
    category: 'modify',
    label: 'Calibrate Scale',
    description: 'Rescales imported PDF/CAD drawings uniformly from a measured 2-point reference distance',
    steps: [
      'Click the first reference endpoint on the drawing.',
      'Click the second reference endpoint.',
      'Type the true real-world distance to calibrate the entire unlocked drawing (or selection).',
    ],
  },
  {
    id: 'DIST',
    aliases: ['DI', 'MEASUREDIST'],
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
    id: 'MVIEW',
    aliases: ['MV'],
    category: 'view',
    label: 'Create Viewport',
    description: 'Creates a rectangular Model Space viewport on the active Paper Space layout',
    steps: [
      'Switch to a Layout tab if in Model Space.',
      'Click two opposite corners on the paper sheet to place the Model Space viewport.',
    ],
  },
  {
    id: 'VPORTS',
    aliases: ['VPORT', 'MULTIVP', '-VPORTS'],
    category: 'view',
    label: 'Multi-Viewport Builder',
    description: 'Create and manage multiple Paper Space viewports with individual scales and visual styles',
    steps: [
      'Choose a layout arrangement (Single, 2 Vertical, 2 Horizontal, 3-Pane, 4-Equal, or Custom Grid).',
      'Assign each viewport its own scale, visual style, and lock state.',
    ],
  },
  {
    id: 'MSPACE',
    aliases: ['MS'],
    category: 'view',
    label: 'Model Space in Viewport',
    description: 'Activates Model Space inside a Paper Space viewport so you can pan, zoom, and edit model geometry',
    steps: ['Double-click inside any viewport (or run MSPACE) to activate Model Space inside it.'],
  },
  {
    id: 'PSPACE',
    aliases: ['PS'],
    category: 'view',
    label: 'Paper Space',
    description: 'Exits the active viewport back to Paper Space sheet editing',
    steps: ['Double-click outside the viewport (or run PSPACE) to return to Paper Space.'],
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
    aliases: [],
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
    aliases: ['NEWDWG'],
    category: 'file',
    label: 'New .DWG Drawing',
    description: 'Creates a blank .DWG drawing directly in Model Space ready for immediate drafting',
    steps: ['Click New (Ctrl+N) or + New .DWG tab to open a fresh .DWG directly in Model Space.'],
  },
  {
    id: 'OPEN',
    aliases: ['IMPORT', 'DWGIN', 'DXFIN', 'PDFIMPORT', 'PDFIN'],
    category: 'file',
    label: 'Open / Import Drawing',
    description: 'Opens binary .DWG, ASCII/Binary .DXF, vector .PDF, layered .SVG, or .CADMASTER files',
    steps: ['Choose a local file or drag-and-drop it directly onto the CAD canvas.'],
  },
  {
    id: 'SAVE',
    aliases: ['QSAVE'],
    category: 'file',
    label: 'Save',
    description: 'Quick-saves the active drawing in its current format (or opens Save As for .DWG)',
    steps: ['Click Save or press Ctrl+S.'],
  },
  {
    id: 'SAVEAS',
    aliases: [],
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
    aliases: ['DXF'],
    category: 'file',
    label: 'Export AutoCAD DXF',
    description: 'Exports the drawing directly as an AutoCAD-compatible AC1015 .DXF file',
    steps: ['Click Export .DXF to download immediately.'],
  },
  {
    id: 'SVGOUT',
    aliases: ['SVG'],
    category: 'file',
    label: 'Export Vector SVG',
    description: 'Exports layered vector graphics as .SVG',
    steps: ['Click Export .SVG to download the vector SVG file.'],
  },
  {
    id: 'PNGOUT',
    aliases: ['PNG'],
    category: 'file',
    label: 'Export PNG Image',
    description: 'Renders and downloads a crisp 2400×1600 .PNG blueprint image',
    steps: ['Click Export .PNG to download the high-resolution image.'],
  },
  {
    id: 'DWG',
    aliases: ['DWG2DXF', 'EXPORT'],
    category: 'file',
    label: 'DWG & Format Center',
    description: 'Imports .DWG files and converts binary .DWG files directly to .DXF',
    steps: ['Use Open / Import to edit a .DWG or click Convert .DWG → .DXF.'],
  },
  {
    id: 'DWGPROPS',
    aliases: ['PROPS', 'FILEPROPS'],
    category: 'file',
    label: 'Drawing Properties',
    description: 'Views and edits drawing metadata, units, file path, extents, and entity statistics',
    steps: ['Edit drawing title, author, subject, or comments and click Save Properties.'],
  },
  {
    id: 'PURGE',
    aliases: ['PU'],
    category: 'manage',
    label: 'Purge Unused Items',
    description: 'Removes unused layers and unreferenced block definitions from the drawing',
    steps: ['Run PURGE to clean up unused layers and blocks immediately.'],
  },
  {
    id: 'AUDIT',
    aliases: [],
    category: 'manage',
    label: 'Audit Drawing',
    description: 'Inspects and repairs degenerate geometry or orphaned layer references',
    steps: ['Run AUDIT to verify drawing integrity and repair any issues.'],
  },
  {
    id: 'PRINT',
    aliases: ['PLOT'],
    category: 'file',
    label: 'Print / PDF',
    description: 'Opens Page Setup, live print preview, and Vector PDF 1.4 export',
    steps: [
      'Select paper size (A0–A4), orientation, plot scale, and color mode.',
      'Click Export Vector PDF or Print.',
    ],
  },
  {
    id: 'OPTIONS',
    aliases: ['OP', 'PREF', 'PREFERENCES', 'SETTINGS'],
    category: 'manage',
    label: 'Options',
    description: 'Configures AutoCAD workspace display, solid fill, crosshair, pickbox, grips, selection modes, and drafting snap settings',
    steps: [
      'Switch between Files, Display, Open & Save, Drafting, and Selection tabs.',
      'Adjust settings and click Apply or OK.',
    ],
  },
  {
    id: 'ATTDEF',
    aliases: ['ATT', 'DDATTDEF'],
    category: 'draw',
    label: 'Define Attribute',
    description: 'Creates an editable Block Attribute Definition (TAG, Prompt, Default Value, Flags)',
    steps: ['Configure attribute tag, prompt, default value, height, and flags, then click placement point.'],
  },
  {
    id: 'EATTEDIT',
    aliases: ['ATE', 'ATTEDIT'],
    category: 'modify',
    label: 'Edit Block Attributes',
    description: 'Opens the Enhanced Attribute Editor to customize tag values and visibility on inserted blocks',
    steps: ['Click an inserted block reference to edit its attribute values and visibility.'],
  },
  {
    id: 'BEDIT',
    aliases: ['BE'],
    category: 'manage',
    label: 'Block Editor',
    description: 'Opens the interactive Block Definition Editor for base point, entities, attributes, and annotative state',
    steps: ['Select a block definition to edit geometry, base point, or attribute definitions.'],
  },
  {
    id: 'WBLOCK',
    aliases: ['W', 'EXPORTBLOCK'],
    category: 'file',
    label: 'Write Block',
    description: 'Exports a selected block definition as an external standalone .DWG / .DXF drawing file',
    steps: ['Choose a block definition and export format to save as a standalone file.'],
  },
  {
    id: 'UNIVERSALBLOCKS',
    aliases: ['UBLOCKS', 'BLOCKLIB'],
    category: 'manage',
    label: 'Install Universal Blocks',
    description: 'Installs universal SI (Metric mm/ISO/IEC) and FPS (Imperial in/ft/AIA/AISC/ASME) preset blocks across all disciplines',
    steps: ['Installs all missing SI and FPS universal preset block definitions into the current drawing.'],
  },
  {
    id: 'STYLE',
    aliases: ['ST', 'TEXTSTYLE'],
    category: 'dimension',
    label: 'Text Style Manager',
    description: 'Configures fonts, fixed/annotative text height, width factor, oblique angle, and effects',
    steps: ['Create or customize text styles and click Set Current.'],
  },
  {
    id: 'LTYPE',
    aliases: ['LT', 'LINETYPE'],
    category: 'manage',
    label: 'Linetype Manager',
    description: 'Loads ISO/ACAD linetypes, creates custom dash patterns, and controls global LTSCALE & CELTSCALE',
    steps: ['Load or customize linetypes and set global/current linetype scale factors.'],
  },
  {
    id: 'LWEIGHT',
    aliases: ['LW', 'LINEWEIGHT'],
    category: 'manage',
    label: 'Lineweight Settings',
    description: 'Configures default lineweight thickness, display scaling, and millimeter presets',
    steps: ['Pick default lineweight (0.00–2.11 mm) and toggle viewport display weight.'],
  },
  {
    id: 'LAYERSTATE',
    aliases: ['LAS', 'LMAN'],
    category: 'manage',
    label: 'Layer States Manager',
    description: 'Saves and restores named snapshots of layer visibility, freeze, lock, color, linetype, and plot states',
    steps: ['Save current layer settings as a named state or restore an existing snapshot.'],
  },
  {
    id: 'GROUP',
    aliases: ['G'],
    category: 'manage',
    label: 'Group',
    description: 'Combines selected entities into a named selectable entity group',
    steps: ['Select objects to group or open the Group Manager to organize named groups.'],
  },
  {
    id: 'UNGROUP',
    aliases: ['UG'],
    category: 'modify',
    label: 'Ungroup',
    description: 'Dissolves selected entity group membership',
    steps: ['Select grouped objects and run UNGROUP to release them back into independent objects.'],
  },
  {
    id: 'XREF',
    aliases: ['XR', 'EXTERNALREFERENCES'],
    category: 'manage',
    label: 'External References',
    description: 'Manages attached .DWG/.DXF/.SVG external underlays (attach, reload, unload, fade, clip, bind)',
    steps: ['Attach external reference files and configure scale, position, rotation, fade, or bind into block.'],
  },
  {
    id: 'ATTACH',
    aliases: ['XA', 'XATTACH'],
    category: 'file',
    label: 'Attach Reference',
    description: 'Attaches an external .DWG, .DXF, or .SVG file as a positioned underlay reference',
    steps: ['Pick a drawing file to attach as an external reference.'],
  },
  {
    id: 'MLEADERSTYLE',
    aliases: ['MLS'],
    category: 'dimension',
    label: 'Multileader Style',
    description: 'Configures arrowhead style, dogleg length, landing gap, content type (MText/Block), and frame box',
    steps: ['Customize multileader style parameters and set active style.'],
  },
  {
    id: 'ADD_LEADER',
    aliases: ['MLADD', 'MLEADEREDITADD'],
    category: 'dimension',
    label: 'Add Leader Branch',
    description: 'Adds a new arrowed branch arm to an existing single or multileader',
    steps: ['Click an existing leader, then click the new arrow tip point to attach a branch.'],
  },
  {
    id: 'REMOVE_LEADER',
    aliases: ['MLREM', 'MLEADEREDITREM'],
    category: 'dimension',
    label: 'Remove Leader Branch',
    description: 'Removes an extra branch arm from a multileader',
    steps: ['Click near a multileader branch arm to remove it.'],
  },
  {
    id: 'MLEADER_ALIGN',
    aliases: ['MLA', 'MLEADERALIGN'],
    category: 'dimension',
    label: 'Align Multileaders',
    description: 'Aligns selected leader/multileader landings vertically or horizontally while keeping arrow tips anchored',
    steps: [
      'Select two or more leaders/multileaders and confirm.',
      'Choose Vertical (X) or Horizontal (Y) alignment and optional uniform spacing.',
      'Click the alignment reference point.',
    ],
  },
  {
    id: 'MLEADER_COLLECT',
    aliases: ['MLC', 'MLEADERCOLLECT'],
    category: 'dimension',
    label: 'Collect Multileaders',
    description: 'Combines selected leaders/multileaders into a single callout while preserving every arrow branch arm',
    steps: [
      'Select two or more leaders/multileaders and confirm.',
      'Choose a text separator (New Line, Comma, or Space).',
      'Click the new landing point (or press Enter to keep the first leader landing).',
    ],
  },
  {
    id: 'TABLEEDIT',
    aliases: ['TEDIT_TBL', 'EDITTABLE'],
    category: 'modify',
    label: 'Table Spreadsheet Editor',
    description: 'Edits table cells, inserts/deletes rows & columns, merges cells, sets colors/alignment, and imports/exports CSV',
    steps: ['Click a table (or select it first) to open the spreadsheet editor.'],
  },
  {
    id: 'HATCHEDIT',
    aliases: ['HE', 'DDHATCHEDIT'],
    category: 'modify',
    label: 'Hatch Editor',
    description: 'Edits hatch pattern, angle, scale, origin, background fill color, and island detection mode',
    steps: ['Click a hatch object (or select it first) to customize pattern and boundary behavior.'],
  },
  {
    id: 'CANNOSCALE',
    aliases: ['ASCALE', 'ANNOSCALE'],
    category: 'view',
    label: 'Annotation Scale',
    description: 'Sets active annotation scale (1:1 to 1:500 or custom) and manages annotative scaling',
    steps: ['Select active annotation scale or toggle auto-scaling/visibility.'],
  },
  {
    id: 'VISUALSTYLES',
    aliases: ['VS', 'VSCURRENT', 'SHADEMODE'],
    category: 'view',
    label: 'Visual Styles',
    description: 'Switches between 2D Wireframe, Shaded Fills, Technical Blueprint, Monochrome, X-Ray, and High Contrast',
    steps: ['Choose a visual style preset and fill opacity.'],
  },
  {
    id: 'VIEW',
    aliases: ['V', 'NAMEDVIEWS'],
    category: 'view',
    label: 'View Manager',
    description: 'Saves, restores, renames, and deletes named camera views with zoom and rotation',
    steps: ['Save current view or click Restore to jump directly to a saved view.'],
  },
  {
    id: 'VIEW_PREV',
    aliases: ['VP', 'ZOOMPREV'],
    category: 'view',
    label: 'Previous View',
    description: 'Steps backward through viewport zoom/pan history',
    steps: ['Click Previous View to restore the prior viewport zoom/pan.'],
  },
  {
    id: 'VIEW_NEXT',
    aliases: ['VN', 'ZOOMNEXT'],
    category: 'view',
    label: 'Next View',
    description: 'Steps forward through viewport zoom/pan history',
    steps: ['Click Next View to step forward in viewport history.'],
  },
  {
    id: 'REDRAW',
    aliases: ['R'],
    category: 'view',
    label: 'Redraw',
    description: 'Refreshes the current viewport display and clears temporary visual markers',
    steps: ['Run REDRAW (R) to immediately refresh the active viewport canvas.'],
  },
  {
    id: 'REGEN',
    aliases: ['RE'],
    category: 'view',
    label: 'Regen',
    description: 'Regenerates geometry, spatial index, hatches, and dimension caches for the active viewport',
    steps: ['Run REGEN (RE) to recalculate tessellation and spatial index caches.'],
  },
  {
    id: 'REGENALL',
    aliases: ['REA'],
    category: 'view',
    label: 'Regen All',
    description: 'Regenerates all Model Space and Paper Space viewports across the drawing',
    steps: ['Run REGENALL (REA) to refresh every viewport and layout tab.'],
  },
  {
    id: 'STEERINGWHEELS',
    aliases: ['NAVSWHEEL'],
    category: 'view',
    label: 'SteeringWheels',
    description: 'Toggles the floating Navigation Bar and ViewCube steering controls',
    steps: ['Click to toggle in-canvas Navigation Bar & ViewCube steering controls.'],
  },
  {
    id: 'SHOWMOTION',
    aliases: ['NAVSMOTION'],
    category: 'view',
    label: 'ShowMotion',
    description: 'Cycles through saved Named Views as a smooth camera storyboard tour',
    steps: ['Save Named Views via VIEW, then run SHOWMOTION to step smoothly between views.'],
  },
  {
    id: 'CAMERA',
    aliases: ['CAM'],
    category: 'view',
    label: 'Create Camera',
    description: 'Opens interactive 3D modeling perspective camera view positioned at the active model',
    steps: ['Switches to 3D Perspective Camera view and focuses the 3D scene.'],
  },
  {
    id: 'WALK',
    aliases: ['3DWALK'],
    category: 'view',
    label: 'Walk',
    description: 'Activates 3D first-person architectural walk navigation in Perspective mode',
    steps: ['Switches to 3D Perspective view at eye-level for walkthrough inspection.'],
  },
  {
    id: 'FLY',
    aliases: ['3DFLY'],
    category: 'view',
    label: 'Fly',
    description: 'Activates free-flight 3D camera navigation in Perspective mode',
    steps: ['Switches to 3D Perspective free-flight orbit and zoom navigation.'],
  },
  {
    id: 'HIDE',
    aliases: ['HI'],
    category: 'view',
    label: 'Hide',
    description: 'Displays 3D objects with hidden-line removal so back faces are obscured',
    steps: ['Applies Hidden visual style in the 3D modeling viewport.'],
  },
  {
    id: 'RENDER',
    aliases: ['RR'],
    category: 'view',
    label: 'Render',
    description: 'Renders the drawing with Realistic 3D shading and lighting in the 3D viewport',
    steps: ['Switches to Realistic 3D Visual Style with studio lighting and shadows.'],
  },
  {
    id: 'ANIPATH',
    aliases: ['MOTIONPATH'],
    category: 'view',
    label: 'Motion Path Animations',
    description: 'Animates a smooth camera fly-through across saved Named Views or 3D isometric angles',
    steps: ['Runs a smooth multi-step camera motion tour across the model.'],
  },
  {
    id: 'UCSICON',
    aliases: [],
    category: 'view',
    label: 'UCS Icon Display',
    description: 'Toggles display visibility of the X/Y User Coordinate System axis icon',
    steps: ['Run UCSICON to toggle coordinate icon visibility in Model Space.'],
  },
  {
    id: 'CLEANSCREEN',
    aliases: ['CLEANSCREENON'],
    category: 'view',
    label: 'Clean Screen',
    description: 'Maximizes canvas workspace by hiding Ribbon, toolbars, and docked palettes (Ctrl+0)',
    steps: ['Press Ctrl+0 or run CLEANSCREEN to toggle full-canvas Clean Screen mode.'],
  },
  {
    id: 'UIMANAGER',
    aliases: ['UIARCH', 'UILAYOUT', 'PANELMANAGER'],
    category: 'view',
    label: 'UI Architecture & Panels',
    description: 'Opens live controls for showing, hiding, docking, reordering, expanding, and tuning all UI elements',
    steps: ['Run UIMANAGER to toggle panels, toolbars, command line docking, live sliders, and cross-tab sync.'],
  },
  {
    id: 'LOCKUI',
    aliases: ['UILOCK'],
    category: 'view',
    label: 'Lock UI Layout',
    description: 'Locks or unlocks drag-and-drop docking and reordering for toolbars, palettes, tabs, and command line',
    steps: ['Run LOCKUI to toggle UI drag/dock lock ON or OFF.'],
  },
  {
    id: 'MARKUP_CALLOUT',
    aliases: ['MC', 'MARKUP'],
    category: 'draw',
    label: 'Markup Callout',
    description: 'Places a redlined review callout leader tagged with reviewer metadata & status',
    steps: ['Click callout arrow point, landing point, and enter review comment.'],
  },
  {
    id: 'MARKUP_HIGHLIGHT',
    aliases: ['MH', 'HIGHLIGHT'],
    category: 'draw',
    label: 'Markup Highlight',
    description: 'Draws a translucent highlight markup rectangle over an area for review',
    steps: ['Click two opposite corners to highlight the review zone.'],
  },
  {
    id: 'MARKUP_STAMP',
    aliases: ['STAMP', 'MKSTAMP'],
    category: 'draw',
    label: 'Markup Stamp',
    description: 'Places a review status stamp (APPROVED, REVISE, HOLD, FOR REVIEW) on the drawing',
    steps: ['Click placement point to stamp the drawing.'],
  },
  {
    id: 'MARKUP_FREEHAND',
    aliases: ['MF', 'SKETCH'],
    category: 'draw',
    label: 'Markup Redline Sketch',
    description: 'Draws a freehand or multi-point redline markup stroke',
    steps: ['Click points along the redline stroke and press Space/Enter to finish.'],
  },
  // 3D Modeling & Solid Primitives
  {
    id: 'BOX',
    aliases: ['3DBOX'],
    category: 'draw',
    label: '3D Box',
    description: 'Creates a parametric 3D solid rectangular box with optional edge bevels or hollow shell',
    steps: ['Specify dimensions or click in 3D viewport to place a 3D Box solid.'],
  },
  {
    id: 'CYLINDER',
    aliases: ['CYL', '3DCYLINDER'],
    category: 'draw',
    label: '3D Cylinder',
    description: 'Creates a parametric 3D solid cylinder with adjustable radius and height',
    steps: ['Places a 3D Cylinder solid at the WCS origin or selected coordinates.'],
  },
  {
    id: 'CONE',
    aliases: ['3DCONE'],
    category: 'draw',
    label: '3D Cone',
    description: 'Creates a 3D cone or truncated frustum solid with top and bottom radii',
    steps: ['Places a 3D Cone solid (set top radius > 0 for frustum).'],
  },
  {
    id: 'SPHERE',
    aliases: ['SPH', '3DSPHERE'],
    category: 'draw',
    label: '3D Sphere',
    description: 'Creates a smooth 3D solid sphere seated on the active workplane',
    steps: ['Places a 3D Sphere solid in the 3D scene.'],
  },
  {
    id: 'PYRAMID',
    aliases: ['PYR'],
    category: 'draw',
    label: '3D Pyramid',
    description: 'Creates a multi-sided 3D pyramid or flat-top frustum pyramid',
    steps: ['Places a 3D Pyramid solid with configurable base sides.'],
  },
  {
    id: 'WEDGE',
    aliases: ['WE'],
    category: 'draw',
    label: '3D Wedge',
    description: 'Creates a sloped 3D solid wedge / ramp profile',
    steps: ['Places a 3D Wedge solid sloped along the X axis.'],
  },
  {
    id: 'TORUS',
    aliases: ['TOR'],
    category: 'draw',
    label: '3D Torus',
    description: 'Creates a 3D ring torus with major and tube radii',
    steps: ['Places a 3D Torus solid ring on the XY plane.'],
  },
  {
    id: 'HELIX',
    aliases: ['HEL'],
    category: 'draw',
    label: '3D Helix Coil',
    description: 'Creates a swept 3D spiral helix coil tube with configurable turns and pitch height',
    steps: ['Places a 3D Helix solid coil along the Z axis.'],
  },
  {
    id: 'EXTRUDE',
    aliases: ['EXT'],
    category: 'draw',
    label: 'Extrude 2D→3D',
    description: 'Extrudes selected 2D rectangles, circles, polygons, closed polylines, or splines into 3D solids',
    steps: ['Select 2D closed profile(s) in 2D view and run EXTRUDE (or type height).'],
  },
  {
    id: 'PRESSPULL',
    aliases: ['PP'],
    category: 'modify',
    label: 'Presspull',
    description: 'Extrudes selected 2D regions or interactively increases/decreases existing 3D solid height',
    steps: ['Select 2D geometry or 3D solid and enter extrusion delta height.'],
  },
  {
    id: 'REVOLVE',
    aliases: ['REV'],
    category: 'draw',
    label: 'Revolve 2D→3D',
    description: 'Revolves a 2D polyline/shape profile around the X or Y axis into a 3D lathe solid',
    steps: ['Select a 2D profile or polyline and revolve up to 360 degrees.'],
  },
  {
    id: 'SWEEP',
    aliases: ['SW'],
    category: 'draw',
    label: 'Sweep Along Path',
    description: 'Sweeps a circular or square cross-section along a selected 2D line, arc, polyline, or spline',
    steps: ['Select a 2D path entity to generate a 3D swept pipe or duct solid.'],
  },
  {
    id: 'LOFT',
    aliases: ['LFT'],
    category: 'draw',
    label: 'Loft Profiles',
    description: 'Skins a smooth 3D solid transition between two or more selected 2D cross-section profiles',
    steps: ['Select 2 or more closed 2D shapes (circles, rects, polygons, polylines) to loft.'],
  },
  {
    id: 'UNION',
    aliases: ['UNI'],
    category: 'modify',
    label: '3D Union',
    description: 'Combines two or more selected 3D solids into a single unified Boolean solid',
    steps: ['Select 2+ 3D solids (Shift-click) and run UNION.'],
  },
  {
    id: 'SUBTRACT',
    aliases: ['SU'],
    category: 'modify',
    label: '3D Subtract',
    description: 'Subtracts subsequent selected 3D solids from the first selected base 3D solid',
    steps: ['Select base 3D solid first, Shift-select cutting solid(s), then run SUBTRACT.'],
  },
  {
    id: 'INTERSECT',
    aliases: ['IN'],
    category: 'modify',
    label: '3D Intersect',
    description: 'Creates a Boolean solid from the overlapping volume of two or more selected 3D solids',
    steps: ['Select 2+ overlapping 3D solids and run INTERSECT.'],
  },
  {
    id: 'SECTIONPLANE',
    aliases: ['SEC', 'SLICE3D'],
    category: 'view',
    label: 'Section Plane',
    description: 'Toggles live 3D cross-section clipping plane along X, Y, or Z axes',
    steps: ['Toggle live section plane and adjust offset/axis in the 3D HUD.'],
  },
  {
    id: 'SHELL',
    aliases: ['SHELL3D'],
    category: 'modify',
    label: 'Shell Hollow',
    description: 'Toggles hollow thin-wall shell mode on selected 3D solids',
    steps: ['Select 3D solid(s) to hollow out or restore to solid volume.'],
  },
  {
    id: '3DORBIT',
    aliases: ['3DO', 'ORBIT'],
    category: 'view',
    label: '3D Orbit',
    description: 'Switches to interactive 3D modeling view with free orbital camera navigation',
    steps: ['Drag left mouse to orbit, right mouse to pan, scroll wheel to zoom.'],
  },
  {
    id: '3DMOVE',
    aliases: ['3MV'],
    category: 'modify',
    label: '3D Move Gizmo',
    description: 'Activates the XYZ translation gizmo on the selected 3D solid',
    steps: ['Select a 3D solid and drag the Red/Green/Blue axis arrows to move in 3D space.'],
  },
  {
    id: '3DROTATE',
    aliases: ['3RO'],
    category: 'modify',
    label: '3D Rotate Gizmo',
    description: 'Activates the XYZ rotation rings gizmo on the selected 3D solid',
    steps: ['Select a 3D solid and drag the axis rings to rotate in 3D space.'],
  },
  {
    id: '3DSCALE',
    aliases: ['3SC'],
    category: 'modify',
    label: '3D Scale Gizmo',
    description: 'Activates the XYZ non-uniform or uniform scaling gizmo on the selected 3D solid',
    steps: ['Select a 3D solid and drag axis handles to scale in 3D space.'],
  },
  {
    id: '3DARRAY',
    aliases: ['3A'],
    category: 'modify',
    label: '3D Array',
    description: 'Creates a 3D rectangular grid array (rows × columns × levels) from the selected 3D solid',
    steps: ['Select a 3D solid and run 3DARRAY (or type rows,cols,levels).'],
  },
  {
    id: '3DMIRROR',
    aliases: ['3MI'],
    category: 'modify',
    label: '3D Mirror',
    description: 'Mirrors selected 3D solid(s) across the YZ plane at X=0',
    steps: ['Select 3D solid(s) to mirror across the centerline plane.'],
  },
  {
    id: '3DPLAN',
    aliases: ['BUILD3D', 'BIM3D'],
    category: 'draw',
    label: 'Auto 3D From 2D Plan',
    description: 'Automatically builds 3D architectural walls, columns, slabs, and openings from 2D plan entities',
    steps: ['Extrudes walls, columns, circles, and closed polylines from your 2D drawing into 3D.'],
  },
  {
    id: 'STLOUT',
    aliases: ['EXPORTSTL'],
    category: 'file',
    label: 'Export .STL',
    description: 'Exports 3D solids in the scene to an ASCII .STL file for 3D printing or CAM',
    steps: ['Exports all visible 3D solids to a .stl mesh file.'],
  },
  {
    id: 'OBJOUT',
    aliases: ['EXPORTOBJ'],
    category: 'file',
    label: 'Export .OBJ',
    description: 'Exports 3D solids in the scene to a Wavefront .OBJ mesh file',
    steps: ['Exports all visible 3D solids to an .obj mesh file.'],
  },
  {
    id: 'VPOINT3D',
    aliases: ['VP3D', 'ISO3D'],
    category: 'view',
    label: '3D Isometric View',
    description: 'Snaps the 3D camera smoothly to SW Isometric CAD projection',
    steps: ['Focuses the 3D viewport camera on an SW Isometric view of the model.'],
  },
  // Edit & Clipboard Operations
  {
    id: 'CUTCLIP',
    aliases: ['CUT'],
    category: 'modify',
    label: 'Cut',
    description: 'Cuts selected objects from the drawing and places them on the clipboard',
    steps: ['Select objects to cut (or pre-select and run CUTCLIP / Ctrl+X).'],
  },
  {
    id: 'CUTBASE',
    aliases: ['CUTWITHBASE'],
    category: 'modify',
    label: 'Cut with Base Point',
    description: 'Cuts selected objects with an exact reference base point for precision pasting',
    steps: [
      'Select objects to cut.',
      'Click a base point on the canvas (Ctrl+Shift+X).',
    ],
  },
  {
    id: 'COPYCLIP',
    aliases: ['COPYC'],
    category: 'modify',
    label: 'Copy to Clipboard',
    description: 'Copies selected objects to the clipboard',
    steps: ['Select objects to copy (or pre-select and run COPYCLIP / Ctrl+C).'],
  },
  {
    id: 'COPYBASE',
    aliases: ['CB', 'COPYWITHBASE'],
    category: 'modify',
    label: 'Copy with Base Point',
    description: 'Copies selected objects along with a user-picked base point for precision placement',
    steps: [
      'Select objects to copy.',
      'Click a base point on the canvas (Ctrl+Shift+C).',
    ],
  },
  {
    id: 'COPYLINK',
    aliases: ['CLINK'],
    category: 'modify',
    label: 'Copy Link',
    description: 'Copies a structured drawing/selection reference link to the clipboard',
    steps: ['Copies the active drawing view and selection link URI for OLE/Hyperlink linking.'],
  },
  {
    id: 'PASTECLIP',
    aliases: ['PASTE'],
    category: 'modify',
    label: 'Paste',
    description: 'Pastes objects from the clipboard (interactively at base point if copied with Base Point)',
    steps: ['Click insertion point if pasted from a Base Point copy, or pastes immediately (Ctrl+V).'],
  },
  {
    id: 'PASTEBLOCK',
    aliases: ['PB', 'PASTEASBLOCK'],
    category: 'modify',
    label: 'Paste as Block',
    description: 'Bundles clipboard objects into a new normalized Block definition and inserts a block reference',
    steps: ['Inserts clipboard objects as a reusable Block Reference (Ctrl+Shift+V).'],
  },
  {
    id: 'PASTEASHYPERLINK',
    aliases: ['PASTEHL', 'PASTEHYPERLINK'],
    category: 'modify',
    label: 'Paste as Hyperlink',
    description: 'Attaches copied link or URL as an entity hyperlink on selected objects or inserts a hyperlink callout',
    steps: ['Attaches hyperlink metadata to selected objects or places a clickable hyperlink callout.'],
  },
  {
    id: 'PASTEORIG',
    aliases: ['PASTEORIGIN', 'PASTEORIGINAL'],
    category: 'modify',
    label: 'Paste to Original Coordinates',
    description: 'Pastes clipboard objects at their exact original X, Y coordinates without offset',
    steps: ['Places clipboard objects back at their exact source coordinates.'],
  },
  {
    id: 'PASTESPEC',
    aliases: ['PASTESPECIAL'],
    category: 'modify',
    label: 'Paste Special',
    description: 'Opens Paste Special dialog to paste as Entities, Block Reference, MText, Table, or Hyperlink',
    steps: ['Choose output format, placement coordinates, scale, and rotation in Paste Special.'],
  },
  {
    id: 'OLELINKS',
    aliases: ['OLE', 'LINKS'],
    category: 'manage',
    label: 'OLE Links',
    description: 'Manages linked external files, URLs, entity hyperlinks, and XREF links in the drawing',
    steps: ['Add, update, launch, or break external OLE links and inspect entity hyperlinks.'],
  },
  // Layout & Universal Page Setup
  {
    id: 'PAGESETUP',
    aliases: ['PAGESETUPMANAGER', 'PLOTSETUP'],
    category: 'file',
    label: 'Page Setup',
    description: 'Configures paper size, plotter, scale, plot style table, and orientation for the active layout',
    steps: ['Configure Page Setup parameters and click Apply to Layout or OK.'],
  },
  {
    id: 'NEWLAYOUT',
    aliases: ['LAYOUTNEW', 'CREATELAYOUT'],
    category: 'view',
    label: 'New Layout',
    description: 'Creates a new Paper Space layout sheet with a default scaled Model Space viewport',
    steps: ['Run NEWLAYOUT to add and switch to a new Paper Space layout tab.'],
  },
  {
    id: 'VPCLIP',
    aliases: ['CLIPVP'],
    category: 'view',
    label: 'Clip Viewport',
    description: 'Applies or resets an octagonal/polygonal clipping boundary on the selected Paper Space viewport',
    steps: ['Select a viewport and run VPCLIP to toggle clipped boundary framing.'],
  },
  {
    id: 'VPLOCK',
    aliases: ['LOCKVP'],
    category: 'view',
    label: 'Lock Viewport',
    description: 'Locks or unlocks display panning and scale zoom inside the selected Paper Space viewport',
    steps: ['Select a viewport and run VPLOCK to toggle its display lock.'],
  },
  {
    id: 'VPMAX',
    aliases: ['MAXVP'],
    category: 'view',
    label: 'Maximize Viewport',
    description: 'Maximizes the selected or active Paper Space viewport to fill the screen for Model Space editing',
    steps: ['Select or activate a viewport and run VPMAX to maximize it.'],
  },
  {
    id: 'VPMIN',
    aliases: ['MINVP'],
    category: 'view',
    label: 'Minimize Viewport',
    description: 'Restores a maximized viewport back to the Paper Space layout sheet',
    steps: ['Run VPMIN to restore the Paper Space layout view.'],
  },
  {
    id: 'NORTHARROW',
    aliases: ['NORTH'],
    category: 'draw',
    label: 'Insert North Arrow',
    description: 'Places a precision vector North Arrow symbol into the active Paper Space sheet',
    steps: ['Click a point on the Paper Space sheet (or auto-place at sheet corner).'],
  },
  {
    id: 'SCALEBAR',
    aliases: ['SCBAR'],
    category: 'draw',
    label: 'Insert Scale Bar',
    description: 'Places an accurate graphical Scale Bar calibrated to the active viewport scale on the sheet',
    steps: ['Click a point on the Paper Space sheet to insert the scaled bar.'],
  },
  {
    id: 'LEGEND',
    aliases: ['LAYLEGEND', 'TABLELEGEND'],
    category: 'draw',
    label: 'Insert Legend',
    description: 'Generates and inserts a formatted Layer / Block CAD Legend table onto the active Layout sheet',
    steps: ['Generates a CAD Legend table summarizing active drawing layers and symbols.'],
  },
  {
    id: 'VIEWBASE',
    aliases: ['BASEVIEW'],
    category: 'view',
    label: 'Create Base View',
    description: 'Creates a scaled Base orthographic/plan viewport from Model Space onto the active Layout sheet',
    steps: ['Places a Base Model Space viewport cleanly framed inside the active sheet.'],
  },
  {
    id: 'VIEWPROJ',
    aliases: ['PROJVIEW'],
    category: 'view',
    label: 'Create Projected View',
    description: 'Creates an aligned projected orthographic viewport beside the current base viewport',
    steps: ['Generates an aligned projected viewport next to the existing base view.'],
  },
  {
    id: 'VIEWSECTION',
    aliases: ['SECTIONVIEW'],
    category: 'view',
    label: 'Create Section View',
    description: 'Creates a section-focused viewport on the active Paper Space layout sheet',
    steps: ['Places a section viewport with cross-section annotation tag.'],
  },
  {
    id: 'VIEWDETAIL',
    aliases: ['DETAILVIEW'],
    category: 'view',
    label: 'Create Detail View',
    description: 'Creates an enlarged detail callout viewport (e.g. 2× scale) on the active Layout sheet',
    steps: ['Places an enlarged detail viewport framed on the sheet.'],
  },
  {
    id: 'VIEWUPDATE',
    aliases: ['UPDATEVIEW'],
    category: 'view',
    label: 'Update Views',
    description: 'Refreshes and re-syncs all Paper Space layout viewports and scales with current Model geometry',
    steps: ['Updates viewport extents, annotations, and layout title scales immediately.'],
  },
  // Workspaces & UI Customization
  {
    id: 'WSSAVE',
    aliases: ['SAVEWS'],
    category: 'manage',
    label: 'Save Current Workspace As',
    description: 'Saves the current customized toolbars, palettes, and 2D/3D layout as a reusable Workspace',
    steps: ['Enter a custom workspace name or overwrite an existing workspace, then click Save.'],
  },
  {
    id: 'WSSETTINGS',
    aliases: ['WORKSPACES', 'WS'],
    category: 'manage',
    label: 'Workspace Settings',
    description: 'Manages saved workspaces, sets the startup workspace, and toggles automatic workspace saving',
    steps: ['Select your startup workspace, reorder/delete custom workspaces, or choose save mode.'],
  },
  {
    id: 'CUI',
    aliases: ['CUSTOMIZE'],
    category: 'manage',
    label: 'Customize Workspace & Toolbars',
    description: 'Customizes toolbars, docking positions, icon sizes, visible tools, and palette docking',
    steps: ['Configure toolbar visibility, docking side, tool order, and palette visibility.'],
  },
  // Insert Menu References, Underlays, Fields & Imports
  {
    id: 'DWGATTACH',
    aliases: ['DWGUNDERLAY'],
    category: 'file',
    label: 'DWG Reference',
    description: 'Attaches an external DWG/DXF drawing file as an XREF underlay reference',
    steps: ['Choose a .dwg or .dxf drawing file to attach as an external reference.'],
  },
  {
    id: 'DWFATTACH',
    aliases: ['DWFUNDERLAY'],
    category: 'file',
    label: 'DWF Underlay',
    description: 'Attaches a DWF/DWFx design web format sheet as an underlay reference',
    steps: ['Select a .dwf or .dwfx file to attach as an underlay in the current space.'],
  },
  {
    id: 'DGNATTACH',
    aliases: ['DGNUNDERLAY'],
    category: 'file',
    label: 'DGN Underlay',
    description: 'Attaches a MicroStation DGN drawing file as an underlay reference',
    steps: ['Select a .dgn file to attach as an underlay reference.'],
  },
  {
    id: 'PDFATTACH',
    aliases: ['PDFUNDERLAY', 'PDFA'],
    category: 'file',
    label: 'PDF Underlay',
    description: 'Imports vector PDF paths or attaches a PDF sheet as a scaled drawing underlay',
    steps: ['Select a .pdf file to import geometry and attach as a positioned underlay.'],
  },
  {
    id: 'IMAGEATTACH',
    aliases: ['IAT', 'IMAGE', 'RASTERIMAGE'],
    category: 'file',
    label: 'Raster Image Reference',
    description: 'Attaches a PNG, JPG, WebP, BMP, or GIF raster image as a scaled drawing reference',
    steps: ['Pick an image file to attach with fade, scale, rotation, and clipping controls.'],
  },
  {
    id: 'FIELD',
    aliases: ['INSERTFIELD'],
    category: 'dimension',
    label: 'Insert Field',
    description: 'Inserts a dynamic CAD field (Date, Filename, Area, Length, Scale, Layer, or Author)',
    steps: ['Select a field category, format, and text height, then insert into the drawing.'],
  },
  {
    id: '3DSIN',
    aliases: ['3DSIMPORT', 'OBJIN', 'STLIN'],
    category: 'file',
    label: 'Import 3D Studio / Mesh',
    description: 'Imports 3D Studio (.3ds), Wavefront (.obj), or STL (.stl) mesh models into CAD geometry',
    steps: ['Select a .3ds, .obj, or .stl file to import into Model Space.'],
  },
  {
    id: 'ACISIN',
    aliases: ['SATIN', 'IMPORTACIS'],
    category: 'file',
    label: 'Import ACIS File',
    description: 'Imports ACIS solid model files (.sat / .sab) into 3D solids and CAD geometry',
    steps: ['Select a .sat or .sab ACIS solid file to import.'],
  },
  {
    id: 'DXBIN',
    aliases: ['DXBIMPORT'],
    category: 'file',
    label: 'Import Drawing Exchange Binary',
    description: 'Imports AutoCAD Drawing Exchange Binary (.dxb) or DXF/DWG vector geometry',
    steps: ['Select a .dxb binary drawing exchange file to import lines, circles, arcs, and polylines.'],
  },
  {
    id: 'WMFIN',
    aliases: ['WMFIMPORT'],
    category: 'file',
    label: 'Import Windows Metafile',
    description: 'Imports Windows Metafile (.wmf / .emf) or SVG vector graphics as CAD entities',
    steps: ['Select a .wmf, .emf, or .svg file to import into the drawing.'],
  },
  {
    id: 'INSERTOBJ',
    aliases: ['IO', 'OLEOBJECT'],
    category: 'manage',
    label: 'Insert OLE Object',
    description: 'Inserts or links external OLE documents, spreadsheets, images, and web references',
    steps: ['Add or manage linked OLE objects in the OLE Links dialog.'],
  },
  {
    id: 'HYPERLINK',
    aliases: ['HL', 'ATTACHLINK'],
    category: 'manage',
    label: 'Insert Hyperlink',
    description: 'Attaches a clickable URL or drawing-view hyperlink to selected objects or places a callout (Ctrl+K)',
    steps: ['Enter the target URL or view coordinate link and apply to selected objects.'],
  },
  {
    id: 'COLOR',
    aliases: ['COL', 'CECOLOR', 'DDCOLOR'],
    category: 'manage',
    label: 'Select Color',
    description: 'Sets the active drawing color (CECOLOR) or applies ACI/TrueColor to selected objects',
    steps: ['Choose BYLAYER, BYBLOCK, Index Color, or True Color in the Color dialog.'],
  },
  {
    id: 'CETRANSPARENCY',
    aliases: ['TRANSPARENCY'],
    category: 'manage',
    label: 'Transparency',
    description: 'Sets default transparency (CETRANSPARENCY) for new objects or updates selection opacity',
    steps: ['Adjust transparency percentage (0–90%) or ByLayer in the Transparency dialog.'],
  },
  {
    id: 'SCALELISTEDIT',
    aliases: ['SCALELIST', 'EDITSCALES'],
    category: 'manage',
    label: 'Scale List',
    description: 'Adds, edits, reorders, and resets drawing annotation and viewport scales',
    steps: ['Manage drawing scale presets and active annotation scale.'],
  },
  {
    id: 'TABLESTYLE',
    aliases: ['TS', 'TBLSTYLE'],
    category: 'dimension',
    label: 'Table Style',
    description: 'Creates, modifies, and sets the active AutoCAD Table Style',
    steps: ['Configure header fills, borders, text heights, and cell margins for tables.'],
  },
  {
    id: 'PLOTSTYLE',
    aliases: ['STYLESMANAGER', 'CTB', 'STB'],
    category: 'manage',
    label: 'Plot Style',
    description: 'Selects CTB/STB plot style tables and configures color/named plotting mode',
    steps: ['Choose Color-Dependent (CTB) or Named (STB) plot style mode and configure table settings.'],
  },
  {
    id: 'DDPTYPE',
    aliases: ['PTYPE', 'POINTSTYLE'],
    category: 'manage',
    label: 'Point Style',
    description: 'Sets PDMODE display geometry and PDSIZE point marker scaling',
    steps: ['Choose a point marker symbol and point size, then click OK.'],
  },
  {
    id: 'MLSTYLE',
    aliases: ['MLST', 'MULTILINESTYLE'],
    category: 'draw',
    label: 'Multiline Style',
    description: 'Creates, edits, and sets parallel multiline styles with offsets, colors, and end caps',
    steps: ['Configure multiline elements and caps in the Multiline Style Manager.'],
  },
  {
    id: 'THICKNESS',
    aliases: ['TH', 'ELEV'],
    category: 'manage',
    label: 'Thickness',
    description: 'Sets the default 3D extrusion thickness (THICKNESS) for new entities and 3D solids',
    steps: ['Enter extrusion thickness value in drawing units.'],
  },
  {
    id: 'LIMITS',
    aliases: ['DRAWINGLIMITS'],
    category: 'manage',
    label: 'Drawing Limits',
    description: 'Sets and displays rectangular Model Space drawing boundary limits (lower-left / upper-right)',
    steps: ['Specify lower-left and upper-right drawing limits or choose a standard sheet size.'],
  },
  {
    id: 'RENAME',
    aliases: ['REN'],
    category: 'manage',
    label: 'Rename',
    description: 'Renames named drawing objects including Layers, Blocks, Styles, Views, and Layouts',
    steps: ['Select category and object name, type a new name, and click Rename.'],
  },
  {
    id: 'LAYISO',
    aliases: ['LAYERISOLATE'],
    category: 'manage',
    label: 'Layer Isolate',
    description: 'Hides all layers except those of the selected objects',
    steps: ['Select object(s) whose layers should remain visible.'],
  },
  {
    id: 'LAYUNISO',
    aliases: ['LAYERUNISOLATE'],
    category: 'manage',
    label: 'Layer Unisolate',
    description: 'Restores layer visibility saved prior to Layer Isolate',
    steps: ['Restores previously isolated layer states.'],
  },
  {
    id: 'LAYFRZ',
    aliases: ['LAYERFREEZE'],
    category: 'manage',
    label: 'Freeze Layer',
    description: 'Freezes the layers of selected objects',
    steps: ['Freezes layers belonging to selected entities.'],
  },
  {
    id: 'LAYOFF',
    aliases: ['LAYEROFF'],
    category: 'manage',
    label: 'Turn Layer Off',
    description: 'Turns off visibility of layers belonging to selected objects',
    steps: ['Turns off layers of selected entities.'],
  },
  {
    id: 'LAYON',
    aliases: ['ALLAYERSON'],
    category: 'manage',
    label: 'Turn All Layers On',
    description: 'Turns on visibility for every layer in the drawing',
    steps: ['Turns all layers visible.'],
  },
  {
    id: 'LAYTHW',
    aliases: ['THAWALL'],
    category: 'manage',
    label: 'Thaw All Layers',
    description: 'Thaws every frozen layer in the drawing',
    steps: ['Thaws all layers.'],
  },
  {
    id: 'LAYLCK',
    aliases: ['LAYERLOCK'],
    category: 'manage',
    label: 'Lock Layer',
    description: 'Locks the layers of selected objects to prevent edits',
    steps: ['Locks layers belonging to selected entities.'],
  },
  {
    id: 'LAYULK',
    aliases: ['LAYERUNLOCK'],
    category: 'manage',
    label: 'Unlock Layer',
    description: 'Unlocks layers of selected objects or unlocks all layers if none selected',
    steps: ['Unlocks layers.'],
  },
  {
    id: 'LAYMCUR',
    aliases: ['MAKECURRENT'],
    category: 'manage',
    label: 'Make Object Layer Current',
    description: 'Sets the active drawing layer to match the selected object',
    steps: ['Select an entity to make its layer current.'],
  },
  {
    id: 'LAYCUR',
    aliases: ['CHANGECURRENT'],
    category: 'manage',
    label: 'Change to Current Layer',
    description: 'Moves selected objects onto the currently active layer',
    steps: ['Select objects to move to the active layer.'],
  },
  {
    id: 'LAYERP',
    aliases: ['LAYERPREVIOUS'],
    category: 'manage',
    label: 'Layer Previous',
    description: 'Reverts the most recent change to layer visibility, freeze, or lock settings',
    steps: ['Restores previous layer settings snapshot.'],
  },
  // Tools Menu Commands
  {
    id: 'SPELL',
    aliases: ['SP', 'SPELLCHECK'],
    category: 'manage',
    label: 'Spelling',
    description: 'Checks spelling across single-line text, multiline text, attributes, dimensions, leaders, and tables',
    steps: ['Review flagged words, accept suggestions or custom corrections, and apply across the drawing.'],
  },
  {
    id: 'DRAWORDER',
    aliases: ['DR', 'AI_DRAWORDER'],
    category: 'modify',
    label: 'Draw Order',
    description: 'Changes the display stacking order of selected objects (Bring to Front, Send to Back, Above/Under)',
    steps: ['Select objects and apply Bring to Front, Send to Back, Bring Text to Front, or Send Hatch to Back.'],
  },
  {
    id: 'UPDATEFIELD',
    aliases: ['UPDF', 'FIELDUPDATE'],
    category: 'dimension',
    label: 'Update Fields',
    description: 'Recomputes dynamic document, date, scale, and geometry field values across text and tables',
    steps: ['Updates all dynamic field tokens in the active drawing space.'],
  },
  {
    id: 'REFEDIT',
    aliases: ['REFE', 'EDITREF'],
    category: 'manage',
    label: 'Edit Reference In-Place',
    description: 'Opens an in-place editor for the selected block reference or external XREF underlay',
    steps: ['Select an inserted block reference or XREF and run REFEDIT.'],
  },
  {
    id: 'DATAEXTRACTION',
    aliases: ['DX', 'EATTEXT'],
    category: 'manage',
    label: 'Data Extraction',
    description: 'Extracts entity counts, layers, block quantities, lengths, areas, and attributes to CSV or CAD Table',
    steps: ['Inspect extracted schedule rows, export CSV, or insert directly into the drawing as a CAD Table.'],
  },
  {
    id: 'DATALINK',
    aliases: ['DL', 'DATALINKMGR'],
    category: 'manage',
    label: 'Data Link Manager',
    description: 'Links CSV/TSV spreadsheet data into synchronized CAD schedule tables',
    steps: ['Import or paste spreadsheet data, link it to the drawing, and insert a synced CAD Table.'],
  },
  {
    id: 'DATALINKUPDATE',
    aliases: ['DLU'],
    category: 'manage',
    label: 'Update Data Links',
    description: 'Re-syncs all linked spreadsheet data tables in the current drawing',
    steps: ['Refreshes linked CAD Table contents from stored data link sources.'],
  },
  {
    id: 'ACTRECORD',
    aliases: ['ACTR'],
    category: 'manage',
    label: 'Record Action Macro',
    description: 'Toggles Action Recorder capture of CAD commands into a replayable macro sequence',
    steps: ['Run ACTRECORD to start capturing commands, then ACTSTOP when finished.'],
  },
  {
    id: 'ACTSTOP',
    aliases: ['ACTS'],
    category: 'manage',
    label: 'Stop Action Recorder',
    description: 'Stops recording and saves the captured Action Macro',
    steps: ['Stops live action recording and saves the macro to the drawing.'],
  },
  {
    id: 'ACTPLAY',
    aliases: ['ACTP', 'ACTMANAGER'],
    category: 'manage',
    label: 'Action Macro Manager',
    description: 'Manages, edits, and replays recorded Action Macros',
    steps: ['Choose a saved Action Macro and click Play to execute its command sequence.'],
  },
  {
    id: 'APPLOAD',
    aliases: ['AP'],
    category: 'manage',
    label: 'Load Application',
    description: 'Loads .LSP, .SCR, or automation macro routines into the active drawing session',
    steps: ['Load AutoLISP or Script files or add startup routines for quick execution.'],
  },
  {
    id: 'SCRIPT',
    aliases: ['SCR', 'RUNSCRIPT'],
    category: 'manage',
    label: 'Run Script',
    description: 'Executes a multi-line AutoCAD command script (.scr) sequentially against the active drawing',
    steps: ['Enter or load script lines (commands + points/values) and run them against the drawing.'],
  },
  {
    id: 'VBARUN',
    aliases: ['VBA', 'MACRO'],
    category: 'manage',
    label: 'Macros',
    description: 'Lists and runs saved CAD automation macros against the current document',
    steps: ['Select a macro routine and run it.'],
  },
  {
    id: 'VBAIDE',
    aliases: ['MACROEDIT'],
    category: 'manage',
    label: 'Macro Editor',
    description: 'Opens the interactive CAD automation Macro Editor & Runner',
    steps: ['Write and execute parametric CAD automation routines.'],
  },
  {
    id: 'VLISP',
    aliases: ['LISP', 'VLIDE'],
    category: 'manage',
    label: 'Visual LISP Editor',
    description: 'Interactive AutoLISP console & editor supporting (command), (setq), math, and entity creation',
    steps: ['Enter AutoLISP expressions and click Evaluate to run directly in the drawing.'],
  },
  {
    id: 'IMAGEADJUST',
    aliases: ['IAD'],
    category: 'manage',
    label: 'Adjust Image Display',
    description: 'Adjusts raster image fade, contrast, scale, and clip boundaries via XREF/Image Manager',
    steps: ['Select an attached raster image to adjust fade, scale, or boundary clipping.'],
  },
  {
    id: 'IMAGEQUALITY',
    aliases: ['IQ'],
    category: 'view',
    label: 'Image Display Quality',
    description: 'Toggles raster image rendering between Draft and High anti-aliased quality',
    steps: ['Toggles image smoothing quality in the viewport.'],
  },
  {
    id: 'IMAGEFRAME',
    aliases: ['IMF'],
    category: 'view',
    label: 'Image Frame Display',
    description: 'Cycles raster image frame border visibility (On / Off / Display but Do Not Plot)',
    steps: ['Cycles IMAGEFRAME between 1 (On), 0 (Off), and 2 (Display Only).'],
  },
  {
    id: 'UCS',
    aliases: ['NEWUCS'],
    category: 'manage',
    label: 'User Coordinate System',
    description: 'Sets a custom UCS origin point and rotation angle relative to World Coordinate System (WCS)',
    steps: ['Click new UCS origin point on canvas (or reset to World / align to object).'],
  },
  {
    id: 'UCSMAN',
    aliases: ['UC', 'NAMEDUCS'],
    category: 'manage',
    label: 'Named UCS Manager',
    description: 'Creates, saves, renames, activates, and deletes custom Named UCS coordinate systems',
    steps: ['Choose World or create a custom origin/angle UCS preset and click Set Current.'],
  },
  {
    id: 'GEOGRAPHICLOCATION',
    aliases: ['GEO', 'GEOLOC'],
    category: 'manage',
    label: 'Geographic Location',
    description: 'Sets drawing latitude, longitude, elevation, North angle, and GIS coordinate reference system',
    steps: ['Specify site latitude/longitude, coordinate system, and North direction.'],
  },
  {
    id: 'STANDARDS',
    aliases: ['CADSTANDARDS'],
    category: 'manage',
    label: 'Configure CAD Standards',
    description: 'Configures required layers, ByLayer enforcement rules, and drawing standard tolerances',
    steps: ['Set standard rules and save configuration for automatic drawing checks.'],
  },
  {
    id: 'CHECKSTANDARDS',
    aliases: ['CHKSTD'],
    category: 'manage',
    label: 'Check CAD Standards',
    description: 'Audits the drawing against CAD Standards for non-ByLayer overrides, missing layers, and zero geometry',
    steps: ['Review detected standards violations and click Fix Selected or Fix All.'],
  },
  {
    id: 'LAYTRANS',
    aliases: ['LAYERTRANS'],
    category: 'manage',
    label: 'Layer Translator',
    description: 'Translates and merges drawing layers into standardized target layer names and properties',
    steps: ['Map source layers to target standard layers and click Translate.'],
  },
  {
    id: 'LAYOUTWIZARD',
    aliases: ['LWIZ', 'CREATELAYOUTWIZ'],
    category: 'view',
    label: 'Create Layout Wizard',
    description: 'Guided wizard to create a Paper Space layout sheet with paper size, titleblock, and scaled viewport',
    steps: ['Configure layout name, sheet size, orientation, titleblock, and viewport scale.'],
  },
  {
    id: 'DSETTINGS',
    aliases: ['DS', 'SE', 'OSNAP'],
    category: 'manage',
    label: 'Drafting Settings',
    description: 'Configures Snap & Grid, Polar Tracking, Object Snap (OSNAP) modes, and Dynamic Input',
    steps: ['Toggle OSNAP modes, snap/grid spacing, polar angle increments, and dynamic input.'],
  },
  {
    id: 'TABLET',
    aliases: ['TA', 'TOUCHTABLET'],
    category: 'manage',
    label: 'Tablet Mode',
    description: 'Toggles Tablet / Touch digitizer crosshair precision mode for pointer input',
    steps: ['Run TABLET to toggle high-precision touch/tablet drafting mode.'],
  },
  {
    id: 'LIST',
    aliases: ['LI', 'LS'],
    category: 'view',
    label: 'List Entity Properties',
    description: 'Displays full geometric coordinates, lengths, areas, handles, and style data for selected objects',
    steps: ['Select objects and run LIST to inspect full CAD database details.'],
  },
  {
    id: 'MASSPROP',
    aliases: ['MP', 'REGIONPROP'],
    category: 'view',
    label: 'Region / Mass Properties',
    description: 'Calculates area, perimeter, bounding box, centroid, and moments of inertia for closed regions',
    steps: ['Select closed shapes or polylines and run MASSPROP.'],
  },
  {
    id: 'TIME',
    aliases: ['DWGTIME'],
    category: 'view',
    label: 'Drawing Time & Statistics',
    description: 'Displays drawing creation timestamp, last update, active editing duration, and autosave status',
    steps: ['Inspect drawing clock and session timestamps.'],
  },
  {
    id: 'STATUS',
    aliases: ['DWGSTATUS'],
    category: 'view',
    label: 'Drawing Status',
    description: 'Reports drawing limits, extents, current space, layers, blocks, memory usage, and drafting toggles',
    steps: ['Inspect comprehensive drawing status report.'],
  },
  {
    id: 'SETVAR',
    aliases: ['SV'],
    category: 'manage',
    label: 'Set System Variable',
    description: 'Views and modifies CAD system variables (LTSCALE, CELTSCALE, PDMODE, PICKFIRST, ORTHO, UCS)',
    steps: ['Search any system variable, update its value, and apply immediately.'],
  },
  {
    id: 'MEASURERADIUS',
    aliases: ['MRAD'],
    category: 'view',
    label: 'Measure Radius & Diameter',
    description: 'Inspects radius, diameter, circumference, and center of a picked Circle or Arc',
    steps: ['Click directly on any Circle or Arc to inspect exact Radius and Diameter.'],
  },
  {
    id: 'MEASUREANGLE',
    aliases: ['MANG'],
    category: 'view',
    label: 'Measure Angle',
    description: 'Measures exact interior and complementary angles between 3 picked points or 2 lines',
    steps: ['Click vertex point, first ray point, and second ray point to measure the angle.'],
  },
  {
    id: 'QUICKCALC',
    aliases: ['QC', 'CALC'],
    category: 'view',
    label: 'QuickCalc Calculator',
    description: 'Engineering scientific & CAD unit conversion calculator with trigonometry and feet-inch parsing',
    steps: ['Evaluate expressions, convert units, or copy results to command bar inputs.'],
  },
  {
    id: 'ALIASEDIT',
    aliases: ['PGP', 'AI_EDITCUSTFILE'],
    category: 'manage',
    label: 'Edit Program Parameters (PGP)',
    description: 'Customizes custom command aliases and shortcuts saved with the workspace',
    steps: ['Add or inspect short command aliases mapped to full CAD commands.'],
  },
  // Extended Draw
  {
    id: 'DONUT',
    aliases: ['DO', 'DONUT2D'],
    category: 'draw',
    label: 'Donut',
    description: 'Creates a filled circular ring or solid dot from inside and outside diameters',
    steps: ['Specify inside diameter (0 for solid circle) and outside diameter, then click centers.'],
  },
  {
    id: 'DIVIDE',
    aliases: ['DIV'],
    category: 'draw',
    label: 'Divide',
    description: 'Places evenly spaced point markers along the length or perimeter of a selected object',
    steps: ['Click a curve/line/polyline and enter number of equal segments (2..500).'],
  },
  {
    id: 'MEASURE',
    aliases: ['ME'],
    category: 'draw',
    label: 'Measure Interval Points',
    description: 'Places point markers at exact measured spacing intervals along an object',
    steps: ['Click a curve/line/polyline and specify interval length along path.'],
  },
  {
    id: 'REGION',
    aliases: ['REG'],
    category: 'draw',
    label: 'Region',
    description: 'Converts closed loops or shapes into closed boundary region objects',
    steps: ['Click closed loops or rectangles/circles to convert into Region polylines.'],
  },
  {
    id: '3DPOLY',
    aliases: ['3DP'],
    category: 'draw',
    label: '3D Polyline',
    description: 'Draws a polyline whose vertices store individual Z elevations',
    steps: ['Click vertices and optionally specify elevation changes; press Enter to finish.'],
  },
  {
    id: 'SOLID',
    aliases: ['SO', '2DSOLID'],
    category: 'draw',
    label: '2D Solid Fill',
    description: 'Creates solid-filled 2D triangular or quadrilateral planar faces',
    steps: ['Click 3 or 4 corner points to create a filled 2D solid polygon.'],
  },
  // Extended Modify & Express
  {
    id: 'PEDIT',
    aliases: ['PE'],
    category: 'modify',
    label: 'Edit Polyline',
    description: 'Edits polyline width, open/close state, spline curve fit, decurve, reverse, or join',
    steps: ['Click a polyline to edit width, closure, curve smoothing, or direction.'],
  },
  {
    id: 'SPLINEDIT',
    aliases: ['SPE'],
    category: 'modify',
    label: 'Edit Spline',
    description: 'Toggles Spline Fit Points vs. Control Vertices, closes, reverses, or refines vertices',
    steps: ['Click a spline object to edit fit/control representation, refine, or close.'],
  },
  {
    id: 'ARRAYPATH',
    aliases: ['ARPATH', 'PARRAY'],
    category: 'modify',
    label: 'Path Array',
    description: 'Distributes evenly spaced copies of selected objects along any path curve with optional alignment',
    steps: ['Select source objects, click path curve, and specify item count or spacing.'],
  },
  {
    id: 'ARRAYPOLAR',
    aliases: ['ARPOL'],
    category: 'modify',
    label: 'Polar Array',
    description: 'Distributes copies of selected objects evenly in a circular pattern around a center point',
    steps: ['Select objects, pick center point, and set count and fill angle.'],
  },
  {
    id: 'BLEND',
    aliases: ['BLN'],
    category: 'modify',
    label: 'Blend Curves',
    description: 'Creates a tangent-continuous cubic Bezier spline connecting endpoints of two open curves',
    steps: ['Click first open curve endpoint/segment, then click second open curve to blend smoothly.'],
  },
  {
    id: 'BREAKATPOINT',
    aliases: ['BAP'],
    category: 'modify',
    label: 'Break at Point',
    description: 'Splits a line, arc, or polyline cleanly into two separate objects at a single picked point',
    steps: ['Click directly on a curve at the exact point where you want to split it.'],
  },
  {
    id: 'CHSPACE',
    aliases: ['CHS'],
    category: 'modify',
    label: 'Change Space',
    description: 'Transfers selected objects between Model Space and Paper Space scaled through active viewport',
    steps: ['Select objects and run CHSPACE to move them between Model and active Layout Paper Space.'],
  },
  {
    id: 'REVERSE',
    aliases: ['REVDIR', 'FLIPDIR'],
    category: 'modify',
    label: 'Reverse Direction',
    description: 'Reverses vertex order and start-to-end orientation of lines, polylines, splines, or arcs',
    steps: ['Click or select curves whose direction/linetype orientation should be reversed.'],
  },
  {
    id: 'SETBYLAYER',
    aliases: ['SBL'],
    category: 'modify',
    label: 'Set to ByLayer',
    description: 'Resets color, linetype, and lineweight overrides back to BYLAYER on selected entities',
    steps: ['Select objects (or run directly to normalize selection) to set properties to BYLAYER.'],
  },
  {
    id: 'BURST',
    aliases: ['BURSTATT'],
    category: 'modify',
    label: 'Burst Block Attributes',
    description: 'Explodes block references while converting visible attributes into standard Text entities',
    steps: ['Select block references (or click one) to burst into geometry + evaluated text.'],
  },
  {
    id: 'BREAKLINE',
    aliases: ['BLINE'],
    category: 'draw',
    label: 'Breakline Symbol',
    description: 'Draws a standard architectural/civil breakline polyline with centered zigzag tick symbol',
    steps: ['Specify first breakline point, second point, and optional symbol location.'],
  },
  {
    id: 'ARCTEXT',
    aliases: ['ATXT'],
    category: 'draw',
    label: 'Arc-Aligned Text',
    description: 'Places text characters curved radially along a selected circular Arc',
    steps: ['Click an Arc entity and type the curved label text + height.'],
  },
  {
    id: 'TXTEXP',
    aliases: ['TXEXP'],
    category: 'modify',
    label: 'Explode Text',
    description: 'Converts single-line/multiline text strings into geometric polyline vector strokes',
    steps: ['Click a Text or MText object to explode its characters into CAD vector polylines.'],
  },
  {
    id: 'FLATTEN',
    aliases: ['FLAT'],
    category: 'modify',
    label: 'Flatten Z=0',
    description: 'Projects 3D coordinates and non-zero elevations flat onto Z = 0 plan plane',
    steps: ['Flatten selected objects or entire drawing to Z = 0.'],
  },
  {
    id: 'TCOUNT',
    aliases: ['TCNT'],
    category: 'modify',
    label: 'Auto-Number Text',
    description: 'Sequentially numbers selected text labels with prefix, suffix, start number, and step',
    steps: ['Select text entities and configure numbering sequence rule.'],
  },
  {
    id: 'XLIST',
    aliases: [],
    category: 'manage',
    label: 'List Xref/Block Properties',
    description: 'Displays layer, scale, rotation, nested count, and attributes for block references',
    steps: ['Select block reference(s) and run XLIST to inspect nested properties.'],
  },
  {
    id: 'ATTOUT',
    aliases: ['ATTEX'],
    category: 'modify',
    label: 'Export Attribute Info',
    description: 'Exports block attribute data as tab-separated values (TSV)',
    steps: ['Run ATTOUT to review or download block attributes in TSV format.'],
  },
  {
    id: 'ATTIN',
    aliases: ['ATTIM'],
    category: 'modify',
    label: 'Import Attribute Info',
    description: 'Updates block reference attributes from tab-separated values (TSV)',
    steps: ['Run ATTIN to paste or import updated TSV block attributes.'],
  },
  {
    id: 'BLOCKREPLACE',
    aliases: ['BLKREP'],
    category: 'modify',
    label: 'Replace Block',
    description: 'Replaces all references of one block definition with another block',
    steps: ['Choose source and target block names to swap references.'],
  },
  {
    id: 'TCASE',
    aliases: ['TEXTCASE'],
    category: 'modify',
    label: 'Change Text Case',
    description: 'Converts text to UPPERCASE, lowercase, Sentence, Title, or tOGGLE case',
    steps: ['Select text objects (or all) and pick the target case transform.'],
  },
  {
    id: 'TJUST',
    aliases: [],
    category: 'modify',
    label: 'Justify Text',
    description: 'Cycles or sets text alignment (Left, Center, Right)',
    steps: ['Select text entities and run TJUST to justify alignment.'],
  },
  {
    id: 'TORIENT',
    aliases: [],
    category: 'modify',
    label: 'Rotate Text Upright',
    description: 'Rotates upside-down text so it reads upright and legibly',
    steps: ['Select rotated text entities and run TORIENT to orient upright.'],
  },
  {
    id: 'TXT2MTXT',
    aliases: ['T2M'],
    category: 'modify',
    label: 'Convert Text to MText',
    description: 'Combines selected single-line Text objects into a single multiline MText',
    steps: ['Select two or more Text entities and run TXT2MTXT.'],
  },
  {
    id: 'TEXTMASK',
    aliases: ['TXTMASK'],
    category: 'modify',
    label: 'Text Mask',
    description: 'Places wipeout mask frames behind selected text for clear readability',
    steps: ['Select text objects and run TEXTMASK to add wipeout masks.'],
  },
  {
    id: 'TEXTUNMASK',
    aliases: ['TXTUNMASK'],
    category: 'modify',
    label: 'Unmask Text',
    description: 'Removes wipeout text masks created behind selected or all text objects',
    steps: ['Run TEXTUNMASK to clear text wipeout masks.'],
  },
  {
    id: 'TCIRCLE',
    aliases: ['TXTCIR'],
    category: 'draw',
    label: 'Enclose Text with Object',
    description: 'Encloses selected text entities with a rectangle, circle, or slot frame',
    steps: ['Pick rectangle, circle, or slot enclosure and offset ratio.'],
  },
  {
    id: 'VPSYNC',
    aliases: [],
    category: 'view',
    label: 'Synchronize Viewports',
    description: 'Synchronizes unlocked paper-space viewports to match the first viewport scale',
    steps: ['Switch to a Paper Space layout with 2+ viewports and run VPSYNC.'],
  },
  {
    id: 'VPSCALE',
    aliases: [],
    category: 'view',
    label: 'List Viewport Scale',
    description: 'Reports the active paper-space viewport scale ratio to the command line',
    steps: ['Select or activate a paper-space viewport and run VPSCALE.'],
  },
  {
    id: 'LAYOUTMERGE',
    aliases: [],
    category: 'view',
    label: 'Merge Layout',
    description: 'Merges viewports from other paper-space layouts into the active layout',
    steps: ['Switch to the destination paper layout and run LAYOUTMERGE.'],
  },
  {
    id: 'DIMREASSOC',
    aliases: ['DIMRESET'],
    category: 'dimension',
    label: 'Reset Dim Text Value',
    description: 'Removes manual dimension text overrides so live measurements display',
    steps: ['Select dimensions (or all) and run DIMREASSOC.'],
  },
  {
    id: 'DIMEX',
    aliases: [],
    category: 'dimension',
    label: 'Export Dimension Styles',
    description: 'Exports current drawing dimension styles to a JSON file',
    steps: ['Run DIMEX to download the dimension styles configuration.'],
  },
  {
    id: 'GETSEL',
    aliases: [],
    category: 'manage',
    label: 'Get Selection Set',
    description: 'Selects all entities matching the layer and object type of current selection',
    steps: ['Select one or more seed objects and run GETSEL.'],
  },
  {
    id: 'FASTSEL',
    aliases: ['FSEL'],
    category: 'manage',
    label: 'Fast Select Connected',
    description: 'Selects all entities touching or connected to the selected object(s)',
    steps: ['Select a seed object and run FASTSEL to chain connected geometry.'],
  },
  {
    id: 'PROPULATE',
    aliases: [],
    category: 'manage',
    label: 'Export Drawing Properties',
    description: 'Exports drawing metadata, unit info, and object counts as JSON',
    steps: ['Run PROPULATE to download a drawing properties snapshot.'],
  },
  {
    id: 'SHOWURLS',
    aliases: ['REPURLS'],
    category: 'manage',
    label: 'Show / Replace URLs',
    description: 'Lists all entity hyperlinks and allows bulk find-and-replace',
    steps: ['Run SHOWURLS to view, zoom to, or update entity hyperlinks.'],
  },
  {
    id: 'ABOUTEXPRESS',
    aliases: [],
    category: 'view',
    label: 'About Express Tools',
    description: 'Shows overview of available Express Tools utilities',
    steps: ['Run ABOUTEXPRESS to view the Express Tools summary dialog.'],
  },
  // Extended Dimension & GD&T
  {
    id: 'DIMJOGGED',
    aliases: ['DJO', 'JOGDIM'],
    category: 'dimension',
    label: 'Jogged Radius Dimension',
    description: 'Creates a foreshortened jogged radius dimension for large arcs whose true center is off-sheet',
    steps: ['Click a Circle or Arc, pick jogged center location, and pick dimension text location.'],
  },
  {
    id: 'TOLERANCE',
    aliases: ['TOL', 'GDT'],
    category: 'dimension',
    label: 'Geometric Tolerance (GD&T)',
    description: 'Builds ANSI/ISO GD&T Feature Control Frames with geometric symbols, material conditions, and datums',
    steps: ['Define tolerance frame rows and click canvas placement point.'],
  },
  {
    id: 'DIMBREAK',
    aliases: ['DBRK'],
    category: 'dimension',
    label: 'Dimension Break',
    description: 'Adds or removes extension/dimension line breaks cleanly across crossing geometry',
    steps: ['Click a Dimension to toggle extension/dimension line break mask.'],
  },
  {
    id: 'DIMSPACE',
    aliases: ['DSP'],
    category: 'dimension',
    label: 'Adjust Dimension Space',
    description: 'Spaces parallel linear or aligned dimension lines evenly relative to a base dimension',
    steps: ['Select 2+ parallel dimensions and specify uniform spacing distance.'],
  },
  {
    id: 'DIMEDIT_OBLIQUE',
    aliases: ['DED', 'DIMOBL'],
    category: 'dimension',
    label: 'Oblique Dimension',
    description: 'Slants linear/aligned dimension extension lines to a custom oblique angle for isometric clarity',
    steps: ['Click a Linear or Aligned dimension and enter oblique slant angle (e.g. 30°).'],
  },
  {
    id: 'DIMINSPECT',
    aliases: ['DINS'],
    category: 'dimension',
    label: 'Inspection Dimension',
    description: 'Adds rounded stadium inspection frame and inspection rate/label onto a dimension',
    steps: ['Click a Dimension and specify inspection rate/label (e.g. 100%).'],
  },
  // Parametric Constraints & Parameters Manager
  {
    id: 'PARAMETERS',
    aliases: ['PAR', 'PARAMS', 'PARAMSMGR'],
    category: 'manage',
    label: 'Parameters Manager',
    description: 'Defines user variables, formulas (e.g. width * 2), and parametric dimension constraints',
    steps: ['Add/edit named parameters and formulas to drive constrained geometry automatically.'],
  },
  {
    id: 'GCCOINCIDENT',
    aliases: ['GCON'],
    category: 'manage',
    label: 'Coincident Constraint',
    description: 'Constrains endpoints/centers of two picked objects to stay coincident',
    steps: ['Pick first object and second object to enforce endpoint coincidence.'],
  },
  {
    id: 'GCPARALLEL',
    aliases: ['GPARA'],
    category: 'manage',
    label: 'Parallel Constraint',
    description: 'Constrains two lines to remain geometrically parallel',
    steps: ['Pick first line and second line to constrain them parallel.'],
  },
  {
    id: 'GCPERPENDICULAR',
    aliases: ['GPERP'],
    category: 'manage',
    label: 'Perpendicular Constraint',
    description: 'Constrains two lines to remain strictly perpendicular (90°)',
    steps: ['Pick first line and second line to constrain them perpendicular.'],
  },
  {
    id: 'GCTANGENT',
    aliases: ['GTAN'],
    category: 'manage',
    label: 'Tangent Constraint',
    description: 'Constrains a line and circle/arc (or two circles) to maintain tangency',
    steps: ['Pick first curve/line and second curve to constrain tangency.'],
  },
  {
    id: 'GCCONCENTRIC',
    aliases: ['GCONC'],
    category: 'manage',
    label: 'Concentric Constraint',
    description: 'Constrains two circles or arcs to share an identical center point',
    steps: ['Pick two circles or arcs to lock them concentric.'],
  },
  {
    id: 'GCSYMMETRIC',
    aliases: ['GSYM'],
    category: 'manage',
    label: 'Symmetric Constraint',
    description: 'Constrains two entities symmetrically about an axis line',
    steps: ['Pick two objects and symmetry line to enforce bilateral symmetry.'],
  },
  {
    id: 'GCEQUAL',
    aliases: ['GEQ'],
    category: 'manage',
    label: 'Equal Constraint',
    description: 'Constrains two lines to equal length or two circles/arcs to equal radius',
    steps: ['Pick first line/arc/circle and second object to lock equal size.'],
  },
  {
    id: 'GCFIX',
    aliases: ['GFIX'],
    category: 'manage',
    label: 'Fix Constraint',
    description: 'Locks the picked entity position and geometry against solver movement',
    steps: ['Pick an entity to anchor it in place during parametric solves.'],
  },
  {
    id: 'GCHORIZONTAL',
    aliases: ['GHOR'],
    category: 'manage',
    label: 'Horizontal Constraint',
    description: 'Constrains a line segment to remain strictly horizontal (0°)',
    steps: ['Pick a line segment to constrain horizontal.'],
  },
  {
    id: 'GCVERTICAL',
    aliases: ['GVER'],
    category: 'manage',
    label: 'Vertical Constraint',
    description: 'Constrains a line segment to remain strictly vertical (90°)',
    steps: ['Pick a line segment to constrain vertical.'],
  },
  {
    id: 'GCAUTOCONSTRAIN',
    aliases: ['GCAUTO'],
    category: 'manage',
    label: 'Auto Constrain',
    description: 'Automatically infers Horizontal, Vertical, Parallel, Perpendicular, Concentric, and Equal constraints',
    steps: ['Select geometry or run directly to auto-constrain unlocked shapes.'],
  },
  {
    id: 'DCLINEAR',
    aliases: ['DCLIN'],
    category: 'manage',
    label: 'Linear Constraint',
    description: 'Applies a parametric horizontal/vertical distance constraint driven by an expression',
    steps: ['Pick a line or two points and specify constraint formula/distance.'],
  },
  {
    id: 'DCALIGNED',
    aliases: ['DCAL'],
    category: 'manage',
    label: 'Aligned Constraint',
    description: 'Applies a parametric aligned length constraint driven by a named parameter formula',
    steps: ['Pick a line segment to bind its length to a parametric variable.'],
  },
  {
    id: 'DCRADIUS',
    aliases: ['DCRAD'],
    category: 'manage',
    label: 'Radius Constraint',
    description: 'Applies a parametric radius constraint to a circle or arc',
    steps: ['Pick a circle or arc to bind its radius to a parametric variable.'],
  },
  {
    id: 'DCANGULAR',
    aliases: ['DCANG'],
    category: 'manage',
    label: 'Angular Constraint',
    description: 'Applies a parametric angle constraint between two intersecting/adjacent lines',
    steps: ['Pick first line and second line to lock their included angle parametrically.'],
  },
  {
    id: 'DELCON',
    aliases: ['PARDEL'],
    category: 'manage',
    label: 'Delete Constraints',
    description: 'Removes geometric and dimensional constraints from selected objects (or all)',
    steps: ['Click a constrained entity or clear constraints on active selection.'],
  },
  // Civil & Railway Engineering
  {
    id: 'COGOIMPORT',
    aliases: ['COGO'],
    category: 'draw',
    label: 'Survey / COGO Import',
    description: 'Imports CSV/PNEZD/PENZD topographic survey coordinates with elevation labels and feature codes',
    steps: ['Paste or upload PNEZD/PENZD survey CSV points and place into C-SURVEY-PTS layer.'],
  },
  {
    id: 'CIVILALIGNMENT',
    aliases: ['ALIGNCIVIL', 'SPIRAL'],
    category: 'draw',
    label: 'Horizontal Spiral Alignment',
    description: 'Designs Civil & Railway centerline alignments with Euler Clothoid transition spirals, cant & chainage ticks',
    steps: ['Configure PI nodes, curve radii, spiral lengths, track gauge, and station interval.'],
  },
  {
    id: 'CIVILPROFILE',
    aliases: ['PROF', 'EARTHWORK'],
    category: 'draw',
    label: 'Profile & Earthwork Cut/Fill',
    description: 'Generates longitudinal NGL vs. Formation grade profile view and trapezoidal Cut/Fill earthwork table',
    steps: ['Enter chainage ground vs. design elevation stations to draft Profile View & Cut/Fill schedule.'],
  },
  {
    id: 'TIN_SURFACE',
    aliases: ['TINSURFACE', 'SURFACE3D'],
    category: 'manage',
    label: 'TIN Terrain Surface (3D World)',
    description: 'Builds and toggles 3D Triangulated Irregular Network (TIN) terrain contours from COGO elevation points',
    steps: ['Toggle 3D Terrain Surface visibility and inspect contours in Civil 3D Toolspace.'],
  },
  {
    id: 'CORRIDOR_3D',
    aliases: ['CORRIDOR', '3DCORRIDOR'],
    category: 'manage',
    label: '3D Corridor & Railway Assembly',
    description: 'Sweeps 3D ballast bed, sleepers, twin canted rails & embankment slopes along Horizontal Alignments',
    steps: ['Generate or toggle 3D Civil Corridor geometry in the 3D World viewport.'],
  },
  {
    id: 'SAMPLE_WORLD3D',
    aliases: ['CIVIL3DDEMO', 'SAMPLEWORLD'],
    category: 'draw',
    label: 'Load Civil 3D Sample Site',
    description: 'Populates realistic survey COGO terrain, curved spiral track alignment, cant & bridge piers for 3D World',
    steps: ['Loads sample Civil 3D survey terrain and railway corridor into the active drawing.'],
  },
  {
    id: 'WORKSPACE_WORLD3D',
    aliases: ['3DWORLD', 'CIVIL3D'],
    category: 'view',
    label: '3D World Workspace (Civil 3D)',
    description: 'Switches to the 3D World Civil 3D Workspace with Toolspace, 3D Terrain & Corridor, and Properties panel',
    steps: ['Activates 3D World workspace, Civil 3D Ribbon, and Toolspace palette.'],
  },
  // Production Output & Cloud Sync
  {
    id: 'PUBLISH',
    aliases: ['PUB', 'BATCHPDF'],
    category: 'file',
    label: 'Batch Publish PDF',
    description: 'Publishes Model Space and multiple Paper Space layout sheets into a single multi-page vector PDF package',
    steps: ['Select sheets to include and export combined multi-sheet engineering PDF package.'],
  },
  {
    id: 'CLOUDSYNC',
    aliases: ['CSYNC', 'COLLAB'],
    category: 'file',
    label: 'Cloud Sync & Share',
    description: 'Signs in with Google/Firebase to save, load, and collaborate on shared cloud drawings across devices',
    steps: ['Sign in to sync drawings to Firebase Cloud Firestore or invite collaborator emails.'],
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
  'SELECT',
  'MOVE',
  'COPY',
  'ROTATE',
  'SCALE',
  'MIRROR',
  'ALIGN',
  'BLOCK',
  'JOIN',
  'ARRAY',
  'MLEADER_ALIGN',
  'MLEADER_COLLECT',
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
  'CENTERMARK',
  'CENTERLINE',
  'MATCHPROP',
  'EATTEDIT',
  'HATCHEDIT',
  'TABLEEDIT',
  'ADD_LEADER',
  'REMOVE_LEADER',
  'DIVIDE',
  'MEASURE',
  'REGION',
  'PEDIT',
  'SPLINEDIT',
  'ARRAYPATH',
  'BLEND',
  'BREAKATPOINT',
  'REVERSE',
  'SETBYLAYER',
  'BURST',
  'ARCTEXT',
  'TXTEXP',
  'DIMJOGGED',
  'DIMBREAK',
  'DIMSPACE',
  'DIMEDIT_OBLIQUE',
  'DIMINSPECT',
  'GCCOINCIDENT',
  'GCPARALLEL',
  'GCPERPENDICULAR',
  'GCTANGENT',
  'GCCONCENTRIC',
  'GCSYMMETRIC',
  'GCEQUAL',
  'GCFIX',
  'GCHORIZONTAL',
  'GCVERTICAL',
  'DCLINEAR',
  'DCALIGNED',
  'DCRADIUS',
  'DCANGULAR',
  'DELCON',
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
  BHATCH: 'BHATCH',
  GRADIENT: 'GRADIENT',
  BOUNDARY: 'BND',
  REVCLOUD: 'CLOUD',
  WIPEOUT: 'WIPEOUT',
  TABLE: 'TABLE',
  TEXT: 'TEXT',
  MTEXT: 'MTEXT',
  TEXTEDIT: 'EDIT',
  BLOCK: 'BLOCK',
  INSERT: 'INSERT',
  MOVE: 'MOVE',
  COPY: 'COPY',
  ROTATE: 'ROTATE',
  SCALE: 'SCALE',
  CALIBRATE: 'CALIB',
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
  MATCHPROP: 'MATCH',
  OVERKILL: 'OVERKILL',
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
  CENTERMARK: 'CMARK',
  CENTERLINE: 'CLINE',
  LEADER: 'LEADER',
  MLEADER: 'MLEADER',
  PAN: 'PAN',
  ZOOM_WINDOW: 'ZOOM',
  MVIEW: 'MVIEW',
  VPORTS: 'VPORTS',
  MSPACE: 'MSPACE',
  PSPACE: 'PSPACE',
  VPMAX: 'VPMAX',
  VPMIN: 'VPMIN',
  SELECT: 'SELECT',
  SELECTSIMILAR: 'SIMILAR',
  FENCE: 'FENCE',
  WPOLYGON: 'W-POLY',
  CPOLYGON: 'C-POLY',
  LASSO: 'LASSO',
  SCYCLE: 'CYCLE',
  QSELECT: 'QSELECT',
  FILTER: 'FILTER',
  SELECTPREV: 'PREV',
  INVERTSELECT: 'INVERT',
  SELECTALL: 'ALL',
  DESELECT: 'DESEL',
  ISOLATEOBJECTS: 'ISOLATE',
  HIDEOBJECTS: 'HIDE',
  UNISOLATEOBJECTS: 'UNHIDE',
  PICKFIRST: 'PICKFIRST',
  PICKADD: 'PICKADD',
  DIST: 'DIST',
  AREA: 'AREA',
  ID: 'ID',
  PURGE: 'PURGE',
  AUDIT: 'AUDIT',
  DWGPROPS: 'PROPS',
  ATTDEF: 'ATTDEF',
  EATTEDIT: 'ATE',
  BEDIT: 'BEDIT',
  WBLOCK: 'WBLOCK',
  UNIVERSALBLOCKS: 'U-BLOCKS',
  STYLE: 'STYLE',
  LTYPE: 'LTYPE',
  LWEIGHT: 'LWEIGHT',
  LAYERSTATE: 'LAS',
  LAYISO: 'LAYISO',
  LAYUNISO: 'LAYUNISO',
  LAYFRZ: 'LAYFRZ',
  LAYOFF: 'LAYOFF',
  LAYON: 'LAYON',
  LAYTHW: 'LAYTHW',
  LAYLCK: 'LAYLCK',
  LAYULK: 'LAYULK',
  LAYMCUR: 'LAYMCUR',
  LAYCUR: 'LAYCUR',
  LAYERP: 'LAYERP',
  COLOR: 'COLOR',
  CETRANSPARENCY: 'TRANSP',
  SCALELISTEDIT: 'SCALELIST',
  TABLESTYLE: 'TABLESTYLE',
  PLOTSTYLE: 'PLOTSTYLE',
  DDPTYPE: 'DDPTYPE',
  MLSTYLE: 'MLSTYLE',
  THICKNESS: 'THICKNESS',
  LIMITS: 'LIMITS',
  RENAME: 'RENAME',
  GROUP: 'GROUP',
  UNGROUP: 'UNGROUP',
  XREF: 'XREF',
  ATTACH: 'ATTACH',
  DWGATTACH: 'DWG REF',
  DWFATTACH: 'DWF REF',
  DGNATTACH: 'DGN REF',
  PDFATTACH: 'PDF REF',
  IMAGEATTACH: 'IMAGE',
  FIELD: 'FIELD',
  '3DSIN': '3DS IN',
  ACISIN: 'ACIS IN',
  DXBIN: 'DXB IN',
  WMFIN: 'WMF IN',
  INSERTOBJ: 'OLE OBJ',
  HYPERLINK: 'HYPERLINK',
  MLEADERSTYLE: 'MLS',
  ADD_LEADER: '+LEADER',
  REMOVE_LEADER: '-LEADER',
  MLEADER_ALIGN: 'ML ALIGN',
  MLEADER_COLLECT: 'ML COLL',
  TABLEEDIT: 'TBL EDIT',
  HATCHEDIT: 'HATCH ED',
  CANNOSCALE: 'ANNO',
  VISUALSTYLES: 'VSTYLE',
  VIEW: 'VIEW',
  VIEW_PREV: 'PREV',
  VIEW_NEXT: 'NEXT',
  REDRAW: 'REDRAW',
  REGEN: 'REGEN',
  REGENALL: 'REGENALL',
  STEERINGWHEELS: 'WHEEL',
  SHOWMOTION: 'MOTION',
  CAMERA: 'CAMERA',
  WALK: 'WALK',
  FLY: 'FLY',
  HIDE: 'HIDE',
  RENDER: 'RENDER',
  ANIPATH: 'ANIPATH',
  UCSICON: 'UCSICON',
  CLEANSCREEN: 'CLEAN',
  UIMANAGER: 'UI MGR',
  LOCKUI: 'LOCKUI',
  MARKUP_CALLOUT: 'CALLOUT',
  MARKUP_HIGHLIGHT: 'HILITE',
  MARKUP_STAMP: 'STAMP',
  MARKUP_FREEHAND: 'REDLINE',
  BOX: 'BOX 3D',
  CYLINDER: 'CYL 3D',
  CONE: 'CONE 3D',
  SPHERE: 'SPH 3D',
  PYRAMID: 'PYR 3D',
  WEDGE: 'WEDGE 3D',
  TORUS: 'TORUS 3D',
  HELIX: 'HELIX 3D',
  EXTRUDE: 'EXTRUDE',
  PRESSPULL: 'PRESSPULL',
  REVOLVE: 'REVOLVE',
  SWEEP: 'SWEEP',
  LOFT: 'LOFT',
  UNION: 'UNION',
  SUBTRACT: 'SUBTRACT',
  INTERSECT: 'INTERSECT',
  SECTIONPLANE: 'SECTION',
  SHELL: 'SHELL',
  '3DORBIT': 'ORBIT',
  '3DMOVE': '3D MOVE',
  '3DROTATE': '3D ROT',
  '3DSCALE': '3D SCALE',
  '3DARRAY': '3D ARRAY',
  '3DMIRROR': '3D MIR',
  '3DPLAN': '2D→3D',
  STLOUT: 'STL OUT',
  OBJOUT: 'OBJ OUT',
  VPOINT3D: 'ISO VIEW',
  CUTCLIP: 'CUT',
  CUTBASE: 'CUT BASE',
  COPYCLIP: 'COPY',
  COPYBASE: 'COPY BASE',
  COPYLINK: 'COPY LINK',
  PASTECLIP: 'PASTE',
  PASTEBLOCK: 'PASTE BLK',
  PASTEASHYPERLINK: 'HYPERLINK',
  PASTEORIG: 'PASTE ORIG',
  PASTESPEC: 'PASTE SPEC',
  OLELINKS: 'OLE LINKS',
  WSSAVE: 'WS SAVE',
  WSSETTINGS: 'WS SETTINGS',
  CUI: 'CUSTOMIZE',
  SPELL: 'SPELL',
  DRAWORDER: 'ORDER',
  UPDATEFIELD: 'UPD FIELD',
  REFEDIT: 'REFEDIT',
  DATAEXTRACTION: 'EXTRACT',
  DATALINK: 'DATALINK',
  DATALINKUPDATE: 'DL UPDATE',
  ACTRECORD: 'RECORD',
  ACTSTOP: 'STOP REC',
  ACTPLAY: 'PLAY REC',
  APPLOAD: 'APPLOAD',
  SCRIPT: 'SCRIPT',
  VBARUN: 'MACRO',
  VBAIDE: 'MACRO IDE',
  VLISP: 'VLISP',
  IMAGEADJUST: 'IMG ADJ',
  IMAGEQUALITY: 'IMG QUAL',
  IMAGEFRAME: 'IMG FRAME',
  UCS: 'NEW UCS',
  UCSMAN: 'UCS MAN',
  GEOGRAPHICLOCATION: 'GEO LOC',
  STANDARDS: 'STD CFG',
  CHECKSTANDARDS: 'CHK STD',
  LAYTRANS: 'LAY TRANS',
  LAYOUTWIZARD: 'LAY WIZ',
  DSETTINGS: 'DSETTINGS',
  TABLET: 'TABLET',
  LIST: 'LIST',
  MASSPROP: 'MASSPROP',
  TIME: 'TIME',
  STATUS: 'STATUS',
  SETVAR: 'SETVAR',
  MEASURERADIUS: 'RADIUS',
  MEASUREANGLE: 'ANGLE',
  QUICKCALC: 'CALC',
  ALIASEDIT: 'PGP ALIAS',
  DONUT: 'DONUT',
  DIVIDE: 'DIVIDE',
  MEASURE: 'MEASURE',
  REGION: 'REGION',
  '3DPOLY': '3DPOLY',
  SOLID: '2D SOLID',
  PEDIT: 'PEDIT',
  SPLINEDIT: 'SPLINE ED',
  ARRAYPATH: 'PATH ARR',
  ARRAYPOLAR: 'POLAR ARR',
  BLEND: 'BLEND',
  BREAKATPOINT: 'BREAK PT',
  CHSPACE: 'CHSPACE',
  REVERSE: 'REVERSE',
  SETBYLAYER: 'BYLAYER',
  BURST: 'BURST',
  BREAKLINE: 'BREAKLINE',
  ARCTEXT: 'ARC TEXT',
  TXTEXP: 'EXP TEXT',
  FLATTEN: 'FLATTEN',
  TCOUNT: 'TCOUNT',
  XLIST: 'XLIST',
  ATTOUT: 'ATTOUT',
  ATTIN: 'ATTIN',
  BLOCKREPLACE: 'BLKREP',
  TCASE: 'TCASE',
  TJUST: 'TJUST',
  TORIENT: 'TORIENT',
  TXT2MTXT: 'TXT2MTXT',
  TEXTMASK: 'TXTMASK',
  TEXTUNMASK: 'UNMASK',
  TCIRCLE: 'TCIRCLE',
  VPSYNC: 'VPSYNC',
  VPSCALE: 'VPSCALE',
  LAYOUTMERGE: 'MERGE LAY',
  DIMREASSOC: 'DIMRESET',
  DIMEX: 'DIMEX',
  GETSEL: 'GETSEL',
  FASTSEL: 'FASTSEL',
  PROPULATE: 'PROPS EX',
  SHOWURLS: 'URLS',
  ABOUTEXPRESS: 'EXPRESS',
  DIMJOGGED: 'JOG RAD',
  TOLERANCE: 'GD&T',
  DIMBREAK: 'DIM BREAK',
  DIMSPACE: 'DIM SPACE',
  DIMEDIT_OBLIQUE: 'OBLIQUE',
  DIMINSPECT: 'INSPECT',
  PARAMETERS: 'PARAMS',
  GCCOINCIDENT: 'COINCID',
  GCPARALLEL: 'PARALLEL',
  GCPERPENDICULAR: 'PERP',
  GCTANGENT: 'TANGENT',
  GCCONCENTRIC: 'CONCENTR',
  GCSYMMETRIC: 'SYMM',
  GCEQUAL: 'EQUAL',
  GCFIX: 'FIX',
  GCHORIZONTAL: 'HORIZ',
  GCVERTICAL: 'VERT',
  GCAUTOCONSTRAIN: 'AUTO CON',
  DCLINEAR: 'DC LIN',
  DCALIGNED: 'DC ALN',
  DCRADIUS: 'DC RAD',
  DCANGULAR: 'DC ANG',
  DELCON: 'DEL CON',
  COGOIMPORT: 'COGO',
  CIVILALIGNMENT: 'ALIGNMENT',
  CIVILPROFILE: 'PROFILE',
  TIN_SURFACE: 'TIN',
  CORRIDOR_3D: 'CORRIDOR',
  SAMPLE_WORLD3D: '3D SITE',
  WORKSPACE_WORLD3D: '3D WORLD',
  PUBLISH: 'PUBLISH',
  CLOUDSYNC: 'CLOUD',
};

/**
 * Returns the AutoCAD-authentic canvas cursor shape & icon badge for the active command and step.
 */
export function getCommandCursorSpec(
  commandId: CadCommandId | null,
  step = 0,
  pointCount = 0,
  dimSelectObj = false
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
    ((commandId === 'DIMRADIUS' || commandId === 'DIMDIAMETER' || commandId === 'DIMARC') ||
      ((commandId === 'DIMLINEAR' || commandId === 'DIMALIGNED') && dimSelectObj)) &&
    pointCount === 0
  ) {
    return { mode: 'pickbox', badge };
  }
  return { mode: 'crosshair', badge };
}

export interface CommandPromptState {
  id: CadCommandId;
  step: number;
  pointsCount: number;
  selectedCount: number;
  targetCount: number;
  numericParam: number;
  numericParam2: number;
  textParam: string;
  multiple?: boolean;
  copyMode?: boolean;
  eraseSource?: boolean;
  throughMode?: boolean;
  breakTwoPoint?: boolean;
  lengthenMode?: 'delta' | 'total' | 'percent';
  dimSelectObj?: boolean;
  rectDimMode?: boolean;
}

export interface CommandStepPrompt {
  prompt: string;
  hudInstruction: string;
  options?: Array<{ label: string; value: string }>;
}

const COMMAND_LABEL_MAP: Partial<Record<CadCommandId, string>> = Object.fromEntries(
  COMMAND_REGISTRY.map((c) => [c.id, c.label])
);

function withHud(cmdId: CadCommandId, text: string, options?: Array<{ label: string; value: string }>): CommandStepPrompt {
  const label = COMMAND_LABEL_MAP[cmdId] || cmdId;
  return {
    prompt: text,
    hudInstruction: `${label}: ${text}`,
    ...(options ? { options } : {}),
  };
}

/**
 * Returns the live step-by-step prompt (for command bar) and concise cursor HUD instruction for every CAD tool.
 */
export function getCommandStepPrompt(
  c: CommandPromptState | null,
  isTwoClickBoxSelecting = false,
  hasLinearOrAlignedDim = false
): CommandStepPrompt {
  if (isTwoClickBoxSelecting && (!c || (c.step === 0 && SELECTION_COMMANDS.has(c.id)))) {
    return {
      prompt: 'Specify opposite corner (Left→Right: Window, Right→Left: Crossing):',
      hudInstruction: 'Select opposite corner · L→R Window (inside) | R→L Crossing (touch)',
    };
  }
  if (!c) {
    return { prompt: '', hudInstruction: '' };
  }

  switch (c.id) {
    case 'LINE':
      return c.pointsCount === 0
        ? withHud(c.id, 'Specify first point:')
        : withHud(c.id, 'Specify next point or [Close/Undo]:', [
            ...(c.pointsCount >= 3 ? [{ label: 'Close', value: 'C' }] : []),
            { label: 'Undo', value: 'U' },
            { label: 'Finish', value: '' },
          ]);
    case 'PLINE':
    case 'MLINE':
    case 'SPLINE':
      return c.pointsCount === 0
        ? withHud(c.id, 'Specify start point:')
        : withHud(c.id, 'Specify next vertex:', [
            ...(c.pointsCount >= 3 ? [{ label: 'Close', value: 'C' }] : []),
            { label: 'Undo', value: 'U' },
            { label: 'Finish', value: '' },
          ]);
    case 'XLINE':
    case 'RAY':
      return c.pointsCount === 0
        ? withHud(c.id, 'Specify origin point:')
        : withHud(c.id, 'Specify through point (direction):');
    case 'CIRCLE': {
      const mode = c.textParam || 'R';
      const opts = [
        { label: 'Radius (R)', value: 'R' },
        { label: 'Diameter (D)', value: 'D' },
        { label: '2P', value: '2P' },
        { label: '3P', value: '3P' },
      ];
      if (mode === '2P') {
        return c.pointsCount === 0
          ? withHud(c.id, 'Specify first endpoint of circle diameter:', opts)
          : withHud(c.id, 'Specify second endpoint of circle diameter:', opts);
      }
      if (mode === '3P') {
        if (c.pointsCount === 0) return withHud(c.id, 'Specify first point on 3-point circle:', opts);
        if (c.pointsCount === 1) return withHud(c.id, 'Specify second point on circle:', opts);
        return withHud(c.id, 'Specify third point on circle:', opts);
      }
      return c.pointsCount === 0
        ? withHud(c.id, `Specify center point (${mode === 'D' ? 'Diameter' : 'Radius'} mode):`, opts)
        : withHud(
            c.id,
            mode === 'D'
              ? 'Specify diameter point (or type diameter):'
              : 'Specify radius (click or type value):',
            opts
          );
    }
    case 'ARC':
      if (c.textParam === '3P') {
        if (c.pointsCount === 0) {
          return withHud(c.id, 'Specify start point of 3-point arc:', [
            { label: 'Center-Start-End Mode', value: 'CE' },
          ]);
        }
        if (c.pointsCount === 1) return withHud(c.id, 'Specify second point on arc:');
        return withHud(c.id, 'Specify end point of arc:');
      }
      if (c.pointsCount === 0) {
        return withHud(c.id, 'Specify center point of arc (or switch to 3-Point):', [
          { label: '3-Point Mode', value: '3P' },
        ]);
      }
      if (c.pointsCount === 1) return withHud(c.id, 'Specify start point of arc:');
      return withHud(c.id, 'Specify end angle point (or type angle in °):');
    case 'ELLIPSE':
      if (c.pointsCount === 0) return withHud(c.id, 'Specify center of ellipse:');
      if (c.pointsCount === 1) return withHud(c.id, 'Specify major axis endpoint:');
      return withHud(c.id, 'Specify minor axis distance (click or type value):');
    case 'RECTANG':
      return c.pointsCount === 0
        ? withHud(c.id, 'Specify first corner point:')
        : withHud(
            c.id,
            c.rectDimMode
              ? 'Type WxH or W,H (e.g. 500x300) or click other corner:'
              : 'Specify other corner (or type WxH e.g. 500x300):',
            [{ label: c.rectDimMode ? 'Dimensions: ON' : 'Dimensions (D)', value: 'D' }]
          );
    case 'POLYGON':
      return c.pointsCount === 0
        ? withHud(
            c.id,
            `POLYGON (${c.numericParam} sides, ${c.textParam === 'C' ? 'Circumscribed' : 'Inscribed'}) — Specify center point:`,
            [
              { label: 'Inscribed (I)', value: 'I' },
              { label: 'Circumscribed (C)', value: 'C' },
            ]
          )
        : withHud(c.id, `Specify ${c.textParam === 'C' ? 'circumscribed' : 'inscribed'} radius:`, [
            { label: 'Inscribed (I)', value: 'I' },
            { label: 'Circumscribed (C)', value: 'C' },
          ]);
    case 'POINT':
      return withHud(c.id, 'Specify point location (ESC or Enter when done):');
    case 'HATCH':
    case 'BHATCH':
    case 'GRADIENT':
      return withHud(
        c.id,
        c.id === 'GRADIENT'
          ? 'Click inside a closed shape or enclosed loop to apply Gradient fill (ESC to finish):'
          : 'Click inside a closed shape or enclosed loop to hatch (ESC to finish):',
        [{ label: 'Settings & Swatches (T)', value: 'SETTINGS' }]
      );
    case 'BOUNDARY':
      return c.pointsCount === 0
        ? withHud(c.id, 'Click inside a closed shape or pick boundary vertices:')
        : withHud(c.id, 'Specify next boundary vertex:', [
            ...(c.pointsCount >= 3 ? [{ label: 'Close & Finish', value: '' }] : []),
            { label: 'Undo', value: 'U' },
          ]);
    case 'TEXT':
    case 'MTEXT':
      return withHud(c.id, 'Specify insertion point for text:');
    case 'BLOCK':
      return withHud(
        c.id,
        `Select objects for block (${c.selectedCount} selected), then click Done:`,
        [
          { label: `Done (${c.selectedCount})`, value: 'DONE' },
          { label: 'All', value: 'ALL' },
          { label: 'Previous (P)', value: 'P' },
        ]
      );
    case 'INSERT':
      return withHud(c.id, `Specify insertion point for block [${c.textParam}]:`);
    case 'MOVE':
    case 'COPY':
      if (c.step === 0) {
        return withHud(
          c.id,
          `Select objects (${c.selectedCount} selected), then click Done or press Enter:`,
          [
            { label: `Done (${c.selectedCount})`, value: 'DONE' },
            { label: c.textParam === 'remove' ? 'Remove: ON (A)' : 'Remove (R)', value: c.textParam === 'remove' ? 'A' : 'R' },
            { label: 'Window (W)', value: 'W' },
            { label: 'Crossing (C)', value: 'C' },
            { label: 'Fence (F)', value: 'F' },
            { label: 'WPoly (WP)', value: 'WP' },
            { label: 'CPoly (CP)', value: 'CP' },
            { label: 'All', value: 'ALL' },
            { label: 'Previous (P)', value: 'P' },
            { label: 'Last (L)', value: 'L' },
            { label: 'Undo (U)', value: 'U' },
          ]
        );
      }
      if (c.pointsCount === 0) return withHud(c.id, 'Specify base point:');
      return withHud(
        c.id,
        c.id === 'COPY' ? 'Specify second point (Enter to finish):' : 'Specify second point of displacement:',
        c.id === 'COPY' ? [{ label: 'Finish', value: '' }] : undefined
      );
    case 'ROTATE':
      if (c.step === 0) {
        return withHud(
          c.id,
          `Select objects (${c.selectedCount} selected), then click Done or press Enter:`,
          [
            { label: `Done (${c.selectedCount})`, value: 'DONE' },
            { label: c.textParam === 'remove' ? 'Remove: ON (A)' : 'Remove (R)', value: c.textParam === 'remove' ? 'A' : 'R' },
            { label: 'Window (W)', value: 'W' },
            { label: 'Crossing (C)', value: 'C' },
            { label: 'Fence (F)', value: 'F' },
            { label: 'All', value: 'ALL' },
            { label: 'Previous (P)', value: 'P' },
            { label: 'Last (L)', value: 'L' },
            { label: 'Undo (U)', value: 'U' },
          ]
        );
      }
      if (c.pointsCount === 0) {
        return withHud(c.id, 'Specify base point:', [
          { label: c.copyMode ? 'Copy: ON' : 'Copy (C)', value: 'C' },
        ]);
      }
      return withHud(
        c.id,
        `Specify rotation angle (click or type degrees)${c.copyMode ? ' [Copy ON]' : ''}:`,
        [{ label: c.copyMode ? 'Copy: ON' : 'Copy (C)', value: 'C' }]
      );
    case 'SCALE':
      if (c.step === 0) {
        return withHud(
          c.id,
          `Select objects (${c.selectedCount} selected), then click Done or press Enter:`,
          [
            { label: `Done (${c.selectedCount})`, value: 'DONE' },
            { label: c.textParam === 'remove' ? 'Remove: ON (A)' : 'Remove (R)', value: c.textParam === 'remove' ? 'A' : 'R' },
            { label: 'Window (W)', value: 'W' },
            { label: 'Crossing (C)', value: 'C' },
            { label: 'Fence (F)', value: 'F' },
            { label: 'All', value: 'ALL' },
            { label: 'Previous (P)', value: 'P' },
            { label: 'Last (L)', value: 'L' },
            { label: 'Undo (U)', value: 'U' },
          ]
        );
      }
      if (c.pointsCount === 0) {
        return withHud(c.id, 'Specify base point:', [
          { label: c.copyMode ? 'Copy: ON' : 'Copy (C)', value: 'C' },
        ]);
      }
      if (c.pointsCount === 1) {
        return withHud(
          c.id,
          `Type scale factor (e.g. 2 or 0.5) or click reference point${c.copyMode ? ' [Copy ON]' : ''}:`,
          [{ label: c.copyMode ? 'Copy: ON' : 'Copy (C)', value: 'C' }]
        );
      }
      return withHud(
        c.id,
        `Specify new target length point (or type target length)${c.copyMode ? ' [Copy ON]' : ''}:`,
        [{ label: c.copyMode ? 'Copy: ON' : 'Copy (C)', value: 'C' }]
      );
    case 'MIRROR':
      if (c.step === 0) {
        return withHud(
          c.id,
          `Select objects (${c.selectedCount} selected), then click Done or press Enter:`,
          [
            { label: `Done (${c.selectedCount})`, value: 'DONE' },
            { label: c.textParam === 'remove' ? 'Remove: ON (A)' : 'Remove (R)', value: c.textParam === 'remove' ? 'A' : 'R' },
            { label: 'Window (W)', value: 'W' },
            { label: 'Crossing (C)', value: 'C' },
            { label: 'Fence (F)', value: 'F' },
            { label: 'All', value: 'ALL' },
            { label: 'Previous (P)', value: 'P' },
            { label: 'Last (L)', value: 'L' },
            { label: 'Undo (U)', value: 'U' },
          ]
        );
      }
      if (c.pointsCount === 0) {
        return withHud(c.id, 'Specify first point of mirror line:', [
          { label: c.eraseSource ? 'Erase Source: YES' : 'Keep Source: NO', value: c.eraseSource ? 'N' : 'Y' },
        ]);
      }
      return withHud(
        c.id,
        `Specify second point of mirror line (Erase source: ${c.eraseSource ? 'Yes' : 'No'}):`,
        [{ label: c.eraseSource ? 'Erase Source: YES' : 'Keep Source: NO', value: c.eraseSource ? 'N' : 'Y' }]
      );
    case 'OFFSET': {
      const opts = [{ label: c.throughMode ? 'Through: ON' : 'Through (T)', value: 'T' }];
      if (c.step === 0) {
        return withHud(
          c.id,
          c.throughMode
            ? 'Through mode — Click object to offset:'
            : `Specify offset distance <${c.numericParam}> or click object to offset:`,
          opts
        );
      }
      return withHud(
        c.id,
        c.throughMode ? 'Specify through point (ESC to exit):' : 'Specify point on side to offset (ESC to exit):',
        opts
      );
    }
    case 'TRIM':
      return withHud(c.id, 'Click segment to trim (Shift+Click to Extend · Enter/ESC to exit):');
    case 'EXTEND':
      return withHud(c.id, 'Click near end to extend (Shift+Click to Trim · Enter/ESC to exit):');
    case 'FILLET': {
      const opts = [{ label: c.multiple ? 'Multiple: ON' : 'Multiple (M)', value: 'M' }];
      return c.targetCount === 0
        ? withHud(
            c.id,
            `Select first edge (Radius=${c.numericParam}${c.multiple ? ', Multiple' : ''}):`,
            opts
          )
        : withHud(c.id, 'Select second edge to fillet:', opts);
    }
    case 'CHAMFER': {
      const opts = [{ label: c.multiple ? 'Multiple: ON' : 'Multiple (M)', value: 'M' }];
      return c.targetCount === 0
        ? withHud(
            c.id,
            `Select first edge (D1=${c.numericParam}, D2=${c.numericParam2}${c.multiple ? ', Multiple' : ''}):`,
            opts
          )
        : withHud(c.id, 'Select second edge to chamfer:', opts);
    }
    case 'STRETCH':
      if (c.pointsCount === 0) return withHud(c.id, 'Specify first corner of stretch crossing window:');
      if (c.pointsCount === 1) return withHud(c.id, 'Specify opposite corner of stretch window:');
      if (c.pointsCount === 2) return withHud(c.id, 'Specify base point (or @dx,dy):');
      return withHud(c.id, 'Specify second point of displacement:');
    case 'BREAK': {
      const opts = [{ label: c.breakTwoPoint ? '2-Point Gap (2P)' : 'At Point (1P)', value: c.breakTwoPoint ? '1P' : '2P' }];
      if (c.breakTwoPoint) {
        return c.targetCount === 0
          ? withHud(c.id, 'Click object at first break point (2-Point Gap mode):', opts)
          : withHud(c.id, 'Click second break point along object to cut gap:', opts);
      }
      return withHud(c.id, 'Click line, arc, circle, rect, or polyline at break point:', opts);
    }
    case 'JOIN':
      return withHud(
        c.id,
        `Select 2+ connected lines/polylines/arcs (${c.selectedCount} selected), then click Done:`,
        [{ label: `Done (${c.selectedCount})`, value: 'DONE' }]
      );
    case 'EXPLODE':
      return withHud(c.id, 'Click compound object (Block, Polyline, Rect, Hatch, Dim, Polygon) to explode:');
    case 'ARRAY':
      return withHud(
        c.id,
        `Select objects for Rectangular Array (${c.selectedCount} selected), then click Done:`,
        [{ label: `Done (${c.selectedCount})`, value: 'DONE' }]
      );
    case 'ALIGN':
      if (c.step === 0) {
        return withHud(
          c.id,
          `Select objects to align (${c.selectedCount} selected), then click Done:`,
          [{ label: `Done (${c.selectedCount})`, value: 'DONE' }]
        );
      }
      if (c.pointsCount === 0) return withHud(c.id, 'Specify first source point:');
      if (c.pointsCount === 1) return withHud(c.id, 'Specify first destination point:');
      if (c.pointsCount === 2) {
        return withHud(c.id, 'Specify second source point (or press Enter to Move using 1 pair):', [
          { label: 'Move Only (Done)', value: '' },
        ]);
      }
      return withHud(c.id, `Specify second destination point (${c.textParam === 'SCALE' ? 'Scale ON' : 'No Scale'}):`);
    case 'LENGTHEN': {
      const lMode = c.lengthenMode || 'delta';
      const opts = [
        { label: 'Delta (DE)', value: 'DE' },
        { label: 'Total (T)', value: 'T' },
        { label: 'Percent (PE)', value: 'PE' },
      ];
      const desc =
        lMode === 'total'
          ? `set Total length = ${c.numericParam}`
          : lMode === 'percent'
            ? `scale to ${c.numericParam}%`
            : `adjust Delta ${c.numericParam >= 0 ? '+' : ''}${c.numericParam}`;
      return withHud(c.id, `Click near line, arc, or open polyline end to ${desc}:`, opts);
    }
    case 'TEXTEDIT':
      return withHud(c.id, 'Click any text, multiline text, leader, or dimension to edit (ESC to exit):');
    case 'ERASE':
      return withHud(c.id, 'Click objects to erase (Enter/ESC to exit):');
    case 'DIMLINEAR':
    case 'DIMALIGNED':
      if (c.pointsCount === 0) {
        return withHud(
          c.id,
          c.dimSelectObj
            ? 'Select Line, Edge, Arc, or Circle to dimension:'
            : 'Specify first extension line origin (or [Object] for 1-click):',
          [{ label: c.dimSelectObj ? 'Object Pick: ON' : 'Select Object (O)', value: 'O' }]
        );
      }
      if (c.pointsCount === 1) return withHud(c.id, 'Specify second extension line origin:');
      return withHud(c.id, 'Specify dimension line location:');
    case 'DIMANGULAR':
      if (c.pointsCount === 0) return withHud(c.id, 'Specify angle vertex:');
      if (c.pointsCount === 1) return withHud(c.id, 'Specify first angle ray point:');
      if (c.pointsCount === 2) return withHud(c.id, 'Specify second angle ray point:');
      return withHud(c.id, 'Specify dimension arc location:');
    case 'DIMRADIUS':
    case 'DIMDIAMETER':
    case 'DIMARC':
      return c.pointsCount === 0
        ? withHud(c.id, 'Select circle or arc:')
        : withHud(c.id, 'Specify dimension text location:');
    case 'MVIEW':
      return c.pointsCount === 0
        ? withHud(c.id, 'Specify first corner of Paper Space viewport (mm):')
        : withHud(c.id, 'Specify opposite corner of viewport:');
    case 'DIMCONTINUE':
    case 'DIMBASELINE':
      return withHud(
        c.id,
        hasLinearOrAlignedDim
          ? 'Specify next extension line origin (Enter/ESC to finish):'
          : 'Create a Linear/Aligned dimension first.'
      );
    case 'DIMORDINATE':
      return c.pointsCount === 0
        ? withHud(c.id, 'Specify feature location:')
        : withHud(c.id, 'Specify leader endpoint:');
    case 'LEADER':
    case 'MLEADER': {
      const mode = c.textParam || 'head_first';
      const firstLabel =
        mode === 'content_first'
          ? 'Specify text/content placement point:'
          : mode === 'landing_first'
            ? 'Specify leader landing point:'
            : 'Specify leader arrowhead point:';
      const secondLabel =
        mode === 'landing_first' || mode === 'content_first'
          ? 'Specify leader arrowhead point:'
          : 'Specify leader landing point:';
      if (c.pointsCount === 0) {
        return withHud(c.id, firstLabel, [
          { label: 'Spline/Straight (S)', value: 'S' },
          { label: 'Dogleg (D)', value: 'D' },
          { label: 'Frame (F)', value: 'F' },
          { label: 'Styles (O)', value: 'O' },
        ]);
      }
      if (c.pointsCount === 1) {
        return withHud(c.id, secondLabel, [
          { label: 'Spline/Straight (S)', value: 'S' },
          { label: 'Dogleg (D)', value: 'D' },
          { label: 'Undo (U)', value: 'U' },
        ]);
      }
      return withHud(c.id, 'Specify next vertex or Finish to add text:', [
        { label: 'Enter Text & Finish', value: '' },
        { label: 'Undo (U)', value: 'U' },
      ]);
    }
    case 'PAN':
      return withHud(c.id, 'Drag on canvas to Pan viewport (ESC to exit).');
    case 'ZOOM_WINDOW':
      return c.pointsCount === 0
        ? withHud(c.id, 'Specify first corner of zoom window:')
        : withHud(c.id, 'Specify opposite corner:');
    case 'SELECT': {
      const removeMode = c.textParam === 'remove';
      return withHud(
        c.id,
        `Select objects (${c.selectedCount} selected) [${removeMode ? 'Remove' : 'Add'} mode]:`,
        [
          { label: `Done (${c.selectedCount})`, value: 'DONE' },
          { label: removeMode ? 'Mode: Remove (A)' : 'Mode: Add (R)', value: removeMode ? 'A' : 'R' },
          { label: 'Window (W)', value: 'W' },
          { label: 'Crossing (C)', value: 'C' },
          { label: 'Fence (F)', value: 'F' },
          { label: 'WPoly (WP)', value: 'WP' },
          { label: 'CPoly (CP)', value: 'CP' },
          { label: 'All', value: 'ALL' },
          { label: 'Prev (P)', value: 'P' },
          { label: 'Last (L)', value: 'L' },
          { label: 'Undo (U)', value: 'U' },
        ]
      );
    }
    case 'SELECTSIMILAR':
      return withHud(c.id, 'Click an object to select all similar objects (based on SELECTSIMILAR criteria):');
    case 'FENCE':
      return c.pointsCount === 0
        ? withHud(c.id, 'Specify first fence point:')
        : withHud(c.id, 'Specify next fence point (Space/Enter to finish):', [
            ...(c.pointsCount >= 2 ? [{ label: 'Select Crossed', value: '' }] : []),
            { label: 'Undo', value: 'U' },
          ]);
    case 'WPOLYGON':
      return c.pointsCount === 0
        ? withHud(c.id, 'Specify first Window Polygon vertex:')
        : withHud(c.id, 'Specify next Window Polygon vertex (Space/Enter when 3+ pts):', [
            ...(c.pointsCount >= 3 ? [{ label: 'Select Inside', value: '' }] : []),
            { label: 'Undo', value: 'U' },
          ]);
    case 'CPOLYGON':
      return c.pointsCount === 0
        ? withHud(c.id, 'Specify first Crossing Polygon vertex:')
        : withHud(c.id, 'Specify next Crossing Polygon vertex (Space/Enter when 3+ pts):', [
            ...(c.pointsCount >= 3 ? [{ label: 'Select Crossed', value: '' }] : []),
            { label: 'Undo', value: 'U' },
          ]);
    case 'DIST':
      return c.pointsCount === 0
        ? withHud(c.id, 'Specify first point to measure:')
        : withHud(c.id, 'Specify second point to measure distance & angle:');
    case 'AREA':
      return c.pointsCount === 0
        ? withHud(c.id, 'Specify first corner point of area boundary:')
        : withHud(c.id, 'Specify next boundary vertex (Space/Enter when 3+ points):', [
            ...(c.pointsCount >= 3 ? [{ label: 'Compute Area', value: '' }] : []),
            { label: 'Undo', value: 'U' },
          ]);
    case 'ID':
      return withHud(c.id, 'Specify point to identify exact X, Y, Z coordinates:');
    case 'TABLE':
      return withHud(
        c.id,
        `Specify top-left insertion point for ${Math.max(1, Math.round(c.numericParam || 4))}×${Math.max(1, Math.round(c.numericParam2 || 3))} Table (or type rows,cols):`
      );
    case 'REVCLOUD':
      return c.pointsCount === 0
        ? withHud(c.id, 'Specify first corner of revision cloud (or type arc chord size):')
        : withHud(c.id, 'Specify opposite corner of revision cloud:');
    case 'WIPEOUT':
      return c.pointsCount === 0
        ? withHud(c.id, 'Specify first vertex of wipeout mask:')
        : withHud(c.id, 'Specify next wipeout vertex (Space/Enter when 3+ points):', [
            ...(c.pointsCount >= 3 ? [{ label: 'Close Wipeout', value: '' }] : []),
            { label: 'Undo', value: 'U' },
          ]);
    case 'CENTERMARK':
      return withHud(c.id, 'Select circle or arc to place Center Mark (ESC to exit):');
    case 'CENTERLINE':
      return c.targetCount === 0
        ? withHud(c.id, 'Select first line segment:')
        : withHud(c.id, 'Select second line segment to generate centerline:');
    case 'MATCHPROP':
      return c.targetCount === 0
        ? withHud(c.id, 'Select source object to copy properties from:')
        : withHud(c.id, 'Select target object(s) to apply properties (ESC when finished):');
    case 'OVERKILL':
      return withHud(c.id, 'Click to run duplicate geometry cleanup.');
    case 'CALIBRATE':
      if (c.pointsCount === 0) return withHud(c.id, 'Pick first point of known reference edge:');
      if (c.pointsCount === 1) return withHud(c.id, 'Pick second point of known reference edge:');
      return withHud(c.id, 'Type true real-world distance between picked points and press Enter:');
    case 'ATTDEF':
      return withHud(c.id, 'Click insertion point for Attribute Definition:');
    case 'EATTEDIT':
      return withHud(c.id, 'Click an inserted Block Reference to edit its attributes:');
    case 'HATCHEDIT':
      return withHud(c.id, 'Click a Hatch object to customize pattern, angle, scale, or background:');
    case 'TABLEEDIT':
      return withHud(c.id, 'Click a Table object to open the Spreadsheet Editor:');
    case 'ADD_LEADER':
      return c.targetCount === 0
        ? withHud(c.id, 'Click existing Leader/Multileader to add a branch arm:')
        : withHud(c.id, 'Click new arrow tip location on canvas (ESC when done):');
    case 'REMOVE_LEADER':
      return withHud(c.id, 'Click near a Multileader branch arm to remove it:');
    case 'MLEADER_ALIGN':
      return c.step === 0
        ? withHud(c.id, 'Select 2 or more Leaders/Multileaders to align, then press Enter:', [{ label: 'Confirm', value: '' }])
        : withHud(c.id, 'Click alignment point for leader landings:', [
            { label: 'Vertical (V)', value: 'V' },
            { label: 'Horizontal (H)', value: 'H' },
          ]);
    case 'MLEADER_COLLECT':
      return c.step === 0
        ? withHud(c.id, 'Select 2 or more Leaders/Multileaders to collect into one, then press Enter:', [{ label: 'Confirm', value: '' }])
        : withHud(c.id, 'Click destination landing point (or Enter to keep first leader landing):', [
            { label: 'Keep Current', value: '' },
            { label: 'New Line (N)', value: 'N' },
            { label: 'Comma (C)', value: 'C' },
          ]);
    case 'MARKUP_CALLOUT':
      if (c.pointsCount === 0) return withHud(c.id, 'Click review markup callout arrow point:');
      if (c.pointsCount === 1) return withHud(c.id, 'Click callout landing point:');
      return withHud(c.id, 'Click next point or Finish to enter review note:', [{ label: 'Enter Note & Finish', value: '' }]);
    case 'MARKUP_HIGHLIGHT':
      return c.pointsCount === 0
        ? withHud(c.id, 'Click first corner of markup highlight box:')
        : withHud(c.id, 'Click opposite corner of markup highlight box:');
    case 'MARKUP_STAMP':
      return withHud(c.id, `Click point to place [${c.textParam || 'FOR REVIEW'}] stamp:`);
    case 'MARKUP_FREEHAND':
      return c.pointsCount === 0
        ? withHud(c.id, 'Click start point of redline markup sketch:')
        : withHud(c.id, 'Click next sketch point (Space/Enter to finish):', [
            ...(c.pointsCount >= 2 ? [{ label: 'Finish', value: '' }] : []),
            { label: 'Undo', value: 'U' },
          ]);
    case 'CUTBASE':
      return c.step === 0
        ? withHud(c.id, 'Select objects to cut with Base Point, then press Enter:', [{ label: 'Confirm Selection', value: '' }])
        : withHud(c.id, 'Specify base point for Cut:');
    case 'COPYBASE':
      return c.step === 0
        ? withHud(c.id, 'Select objects to copy with Base Point, then press Enter:', [{ label: 'Confirm Selection', value: '' }])
        : withHud(c.id, 'Specify base point for Copy:');
    case 'PASTECLIP':
      return withHud(c.id, 'Specify insertion point for pasted objects:');
    case 'PASTEBLOCK':
      return withHud(c.id, 'Specify insertion point for pasted Block:');
    case 'MEASURERADIUS':
      return withHud(c.id, 'Select a Circle or Arc to measure radius & diameter:');
    case 'MEASUREANGLE':
      if (c.pointsCount === 0) return withHud(c.id, 'Click angle vertex point (center):');
      if (c.pointsCount === 1) return withHud(c.id, 'Click first angle ray point:');
      return withHud(c.id, 'Click second angle ray point:');
    case 'UCS':
      return withHud(c.id, 'Click new UCS origin point (or choose World/Rotate):', [
        { label: 'World (W)', value: 'W' },
        { label: 'Rotate +90° (Z)', value: 'Z' },
      ]);
    case 'DRAWORDER':
      return withHud(c.id, 'Choose Draw Order mode:', [
        { label: 'Front (F)', value: 'F' },
        { label: 'Back (B)', value: 'B' },
        { label: 'Above (A)', value: 'A' },
        { label: 'Under (U)', value: 'U' },
        { label: 'Text Front (T)', value: 'T' },
        { label: 'Hatch Back (H)', value: 'H' },
      ]);
    case 'REFEDIT':
      return withHud(c.id, 'Click a Block Reference to edit in-place:');
    case 'DONUT':
      return withHud(c.id, `Specify donut center point (ID=${c.numericParam}, OD=${c.numericParam2}):`);
    case 'DIVIDE':
      return withHud(c.id, `Select object to divide into ${Math.max(2, Math.round(c.numericParam || 4))} equal segments:`);
    case 'MEASURE':
      return withHud(c.id, `Select object to measure markers every ${c.numericParam || 100} units:`);
    case 'REGION':
      return withHud(c.id, 'Click a closed loop, polygon, rectangle, or circle to convert to Region:');
    case '3DPOLY':
      return c.pointsCount === 0
        ? withHud(c.id, 'Specify 3D polyline start point:')
        : withHud(c.id, 'Specify next 3D vertex (Enter to finish, C to close):', [
            ...(c.pointsCount >= 3 ? [{ label: 'Close', value: 'C' }] : []),
            { label: 'Finish', value: '' },
          ]);
    case 'SOLID':
      return withHud(c.id, `Click corner ${c.pointsCount + 1} of 2D Solid (${c.pointsCount >= 3 ? 'Enter to finish' : 'min 3 points'}):`, [
        ...(c.pointsCount >= 3 ? [{ label: 'Finish Solid', value: '' }] : []),
      ]);
    case 'PEDIT':
      return withHud(c.id, 'Click a Polyline to open Polyline Edit options:');
    case 'SPLINEDIT':
      return withHud(c.id, 'Click a Spline to toggle Fit/Control vertices, refine, or close:');
    case 'ARRAYPATH':
      return c.step === 0
        ? withHud(c.id, `Select source object(s) (${c.selectedCount} selected), then click Done:`, [{ label: `Done (${c.selectedCount})`, value: 'DONE' }])
        : withHud(c.id, 'Click Path curve (Line, Polyline, Arc, Circle, or Spline):');
    case 'ARRAYPOLAR':
      return c.step === 0
        ? withHud(c.id, `Select objects for Polar Array (${c.selectedCount} selected), then click Done:`, [{ label: `Done (${c.selectedCount})`, value: 'DONE' }])
        : withHud(c.id, 'Specify center point of Polar Array:');
    case 'BLEND':
      return c.targetCount === 0
        ? withHud(c.id, 'Click first open Line, Arc, Polyline, or Spline to blend:')
        : withHud(c.id, 'Click second open curve to create smooth tangent Blend Spline:');
    case 'BREAKATPOINT':
      return withHud(c.id, 'Click curve at the exact point to split cleanly into two objects:');
    case 'REVERSE':
      return withHud(c.id, 'Click Line, Polyline, Spline, or Arc to reverse vertex direction:');
    case 'SETBYLAYER':
      return withHud(c.id, 'Click object to reset Color, Linetype & Lineweight to BYLAYER:');
    case 'BURST':
      return withHud(c.id, 'Click a Block Reference to burst geometry & convert Attributes to Text:');
    case 'BREAKLINE':
      return c.pointsCount === 0
        ? withHud(c.id, 'Specify first point of Breakline symbol:')
        : withHud(c.id, 'Specify second point of Breakline symbol:');
    case 'ARCTEXT':
      return withHud(c.id, 'Click a circular Arc to place Arc-Aligned Text:');
    case 'TXTEXP':
      return withHud(c.id, 'Click Text or MText to explode glyphs into vector polylines:');
    case 'DIMJOGGED':
      return c.pointsCount === 0
        ? withHud(c.id, 'Select Circle or Arc for Jogged Radius Dimension:')
        : c.pointsCount === 1
          ? withHud(c.id, 'Click jogged center override point:')
          : withHud(c.id, 'Click dimension line/text location:');
    case 'TOLERANCE':
      return withHud(c.id, 'Click insertion point for GD&T Geometric Tolerance Feature Control Frame:');
    case 'DIMBREAK':
      return withHud(c.id, 'Click a Dimension to toggle extension/dimension line break:');
    case 'DIMSPACE':
      return c.targetCount === 0
        ? withHud(c.id, 'Select base Dimension to space from:')
        : withHud(c.id, 'Click second Dimension to adjust parallel spacing (Enter to exit):');
    case 'DIMEDIT_OBLIQUE':
      return withHud(c.id, `Click Linear/Aligned Dimension to apply ${c.numericParam || 30}° oblique slant:`);
    case 'DIMINSPECT':
      return withHud(c.id, 'Click Dimension to attach/toggle Inspection Frame:');
    case 'GCCOINCIDENT':
    case 'GCPARALLEL':
    case 'GCPERPENDICULAR':
    case 'GCTANGENT':
    case 'GCCONCENTRIC':
    case 'GCEQUAL':
      return c.targetCount === 0
        ? withHud(c.id, 'Pick first object for geometric constraint:')
        : withHud(c.id, 'Pick second object to apply geometric constraint:');
    case 'GCSYMMETRIC':
      if (c.targetCount === 0) return withHud(c.id, 'Pick first object to make symmetric:');
      if (c.targetCount === 1) return withHud(c.id, 'Pick second object to make symmetric:');
      return withHud(c.id, 'Pick symmetry center line:');
    case 'GCFIX':
    case 'GCHORIZONTAL':
    case 'GCVERTICAL':
    case 'DCLINEAR':
    case 'DCALIGNED':
    case 'DCRADIUS':
    case 'DELCON':
      return withHud(c.id, 'Pick target object on canvas:');
    case 'DCANGULAR':
      return c.targetCount === 0
        ? withHud(c.id, 'Pick first line for Angular Constraint:')
        : withHud(c.id, 'Pick second line for Angular Constraint:');
    default:
      return withHud(c.id, 'Specify point:');
  }
}


