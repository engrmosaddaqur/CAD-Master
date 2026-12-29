export interface Point2D {
  x: number;
  y: number;
}

export interface Point3D {
  x: number;
  y: number;
  z: number;
}

export type WorkspaceModuleMode = '2d' | '3d' | 'split';

export type Solid3DPrimitiveType =
  | 'box'
  | 'cylinder'
  | 'cone'
  | 'sphere'
  | 'pyramid'
  | 'wedge'
  | 'torus'
  | 'helix'
  | 'extrude'
  | 'revolve'
  | 'sweep'
  | 'loft'
  | 'wall'
  | 'csg_mesh';

export type Cad3DMaterialPreset =
  | 'layer_color'
  | 'brushed_steel'
  | 'anodized_aluminum'
  | 'architectural_concrete'
  | 'warm_timber'
  | 'red_brick'
  | 'tempered_glass'
  | 'matte_plaster'
  | 'copper_brass'
  | 'dark_slate';

export type Cad3DVisualStyle =
  | 'realistic'
  | 'conceptual'
  | 'shaded_edges'
  | 'wireframe_3d'
  | 'hidden_3d'
  | 'xray_3d';

export type Cad3DViewPreset =
  | 'top'
  | 'bottom'
  | 'front'
  | 'back'
  | 'left'
  | 'right'
  | 'sw_iso'
  | 'se_iso'
  | 'ne_iso'
  | 'nw_iso';

export interface Solid3DParams {
  width?: number;
  depth?: number;
  height?: number;
  radius?: number;
  radiusTop?: number;
  radiusBottom?: number;
  tubeRadius?: number;
  majorRadius?: number;
  sides?: number;
  turns?: number;
  taperAngleDeg?: number;
  bevelSize?: number;
  hollowShell?: boolean;
  wallThickness?: number;
  sweepAngleDeg?: number;
  revolveAxis?: 'x' | 'y';
  profilePoints?: Point2D[];
  holeLoops?: Point2D[][];
  pathPoints?: Point3D[];
  loftProfiles?: Array<{ points: Point2D[]; z: number }>;
  sourceEntityId?: string;
}

export interface Solid3DSerializedMesh {
  positions: number[];
  normals: number[];
}

export interface Solid3DEntity {
  id: string;
  name: string;
  primitiveType: Solid3DPrimitiveType;
  layerId: string;
  color: string; // 'BYLAYER' or hex string
  materialPreset: Cad3DMaterialPreset;
  position: Point3D; // CAD WCS (X, Y, Z bottom elevation)
  rotation: Point3D; // Euler degrees RX, RY, RZ in CAD WCS
  scale: Point3D;
  params: Solid3DParams;
  csgMesh?: Solid3DSerializedMesh;
  transparency?: number; // 0..90
  visible?: boolean;
  locked?: boolean;
}

export type LinetypeName =
  | 'Continuous'
  | 'Dashed'
  | 'Center'
  | 'Hidden'
  | 'Phantom'
  | 'DashDot';

export type HatchPatternName =
  | 'SOLID'
  | 'GRADIENT'
  | 'ANSI31'
  | 'ANSI32'
  | 'ANSI33'
  | 'ANSI34'
  | 'ANSI35'
  | 'ANSI36'
  | 'ANSI37'
  | 'ANSI38'
  | 'ISO02W100'
  | 'ISO03W100'
  | 'ISO04W100'
  | 'ISO07W100'
  | 'BRICK'
  | 'AR-B816'
  | 'AR-B816C'
  | 'AR-B88'
  | 'AR-BRSTD'
  | 'AR-CONC'
  | 'AR-HBONE'
  | 'AR-PARQ1'
  | 'AR-RROOF'
  | 'AR-RSHKE'
  | 'AR-SAND'
  | 'BOX'
  | 'CROSS'
  | 'DASH'
  | 'DOLMIT'
  | 'DOTS'
  | 'EARTH'
  | 'FLEX'
  | 'GRASS'
  | 'GRATE'
  | 'GRAVEL'
  | 'GRID'
  | 'HEX'
  | 'HONEY'
  | 'HOUND'
  | 'INSUL'
  | 'LINE'
  | 'MUDST'
  | 'NET'
  | 'NET3'
  | 'PLAST'
  | 'PLASTI'
  | 'SACNCR'
  | 'SQUARE'
  | 'STEEL'
  | 'SWAMP'
  | 'TRANS'
  | 'TRIANG'
  | 'ZIGZAG'
  | 'USER';

export type HatchGradientType =
  | 'linear'
  | 'cylindrical'
  | 'invcylindrical'
  | 'spherical'
  | 'hemispherical'
  | 'curved';

export type HatchOriginMode =
  | 'current'
  | 'bottom_left'
  | 'bottom_right'
  | 'top_left'
  | 'top_right'
  | 'center';

export type UnitName = 'mm' | 'cm' | 'm' | 'km' | 'um' | 'in' | 'ft' | 'yd' | 'mi' | 'unitless';

export type LinearUnitFormat = 'Decimal' | 'Architectural' | 'Engineering' | 'Fractional' | 'Scientific';

export type AngularUnitFormat = 'DecimalDegrees' | 'DegMinSec' | 'Grads' | 'Radians' | 'Surveyor';

export type AngleBaseDirection = 'east' | 'north' | 'west' | 'south';

export type PaperSizeName =
  | 'A4'
  | 'A3'
  | 'A2'
  | 'A1'
  | 'A0'
  | 'Letter'
  | 'Tabloid'
  | 'ArchC'
  | 'ArchD'
  | 'ArchE';

export type PlotterId = 'browser_print' | 'pdf_vector' | 'png_raster' | 'svg_vector' | 'none';
export type PlotStyleTableId = 'none' | 'acad' | 'monochrome' | 'grayscale' | 'screening50';
export type ShadePlotMode = 'as_displayed' | 'wireframe' | 'hidden' | 'rendered';
export type PlotQuality = 'draft' | 'normal' | 'presentation' | 'maximum';

export type OSnapMode =
  | 'endpoint'
  | 'midpoint'
  | 'center'
  | 'node'
  | 'quadrant'
  | 'intersection'
  | 'perpendicular'
  | 'tangent'
  | 'nearest'
  | 'extension'
  | 'parallel';

export type EntityType =
  | 'line'
  | 'polyline'
  | 'xline'
  | 'ray'
  | 'mline'
  | 'circle'
  | 'arc'
  | 'ellipse'
  | 'rect'
  | 'polygon'
  | 'spline'
  | 'point'
  | 'hatch'
  | 'text'
  | 'mtext'
  | 'attdef'
  | 'blockref'
  | 'dimension'
  | 'leader'
  | 'table';

export type VisualStyleId =
  | '2d_wireframe'
  | 'shaded_fills'
  | 'technical_blueprint'
  | 'monochrome_cad'
  | 'xray'
  | 'high_contrast';

export type TextJustifyCode = 'TL' | 'TC' | 'TR' | 'ML' | 'MC' | 'MR' | 'BL' | 'BC' | 'BR';

export interface BaseEntity {
  id: string;
  type: EntityType;
  layerId: string;
  color: string; // 'BYLAYER', 'BYBLOCK', or hex string
  linetype: LinetypeName | 'BYLAYER' | 'BYBLOCK';
  rawLinetype?: string; // original CAD linetype table name (e.g. ACAD_ISO02W100, DASHED2)
  linetypeScale?: number; // entity-level LTSCALE multiplier
  lineweight: number; // -1 for BYLAYER, -2 for BYBLOCK, or mm thickness (0.05..2.11)
  transparency: number; // 0..90
  groupId?: string;
  annotative?: boolean;
  annoScales?: string[];
  isMarkup?: boolean;
  markupStatus?: 'open' | 'resolved';
  markupAuthor?: string;
  markupNote?: string;
  markupTimestamp?: string;
  hyperlink?: string;
  elevation?: number;
}

export interface LineEntity extends BaseEntity {
  type: 'line';
  p1: Point2D;
  p2: Point2D;
}

export interface PolylineEntity extends BaseEntity {
  type: 'polyline';
  points: Point2D[];
  bulges?: number[]; // DXF group 42 bulge per segment (tan(theta/4))
  widths?: Array<{ start: number; end: number }>; // Per-segment start/end width (PEDIT)
  elevations?: number[]; // Optional Z per vertex for 3DPOLY
  is3d?: boolean;
  closed: boolean;
  filled?: boolean;
  wipeout?: boolean;
  isRevCloud?: boolean;
}

export interface XLineEntity extends BaseEntity {
  type: 'xline';
  origin: Point2D;
  direction: Point2D; // unit vector
}

export interface RayEntity extends BaseEntity {
  type: 'ray';
  origin: Point2D;
  direction: Point2D; // unit vector
}

export interface MLineEntity extends BaseEntity {
  type: 'mline';
  points: Point2D[];
  offset: number; // total wall/track separation
  closed: boolean;
}

export interface CircleEntity extends BaseEntity {
  type: 'circle';
  center: Point2D;
  radius: number;
}

export interface ArcEntity extends BaseEntity {
  type: 'arc';
  center: Point2D;
  radius: number;
  startAngle: number; // radians
  endAngle: number;   // radians
}

export interface EllipseEntity extends BaseEntity {
  type: 'ellipse';
  center: Point2D;
  rx: number;
  ry: number;
  rotation: number; // radians
  startAngle?: number; // parameter radians (default 0)
  endAngle?: number; // parameter radians (default 2*PI)
}

export interface RectEntity extends BaseEntity {
  type: 'rect';
  p1: Point2D;
  p2: Point2D;
  rotation?: number; // radians around center
}

export interface PolygonEntity extends BaseEntity {
  type: 'polygon';
  center: Point2D;
  radius: number;
  sides: number;
  rotation: number;
  inscribed: boolean;
}

export interface SplineEntity extends BaseEntity {
  type: 'spline';
  controlPoints: Point2D[];
  fitPoints?: Point2D[];
  useFitPoints?: boolean;
  closed: boolean;
}

export interface PointEntity extends BaseEntity {
  type: 'point';
  position: Point2D;
  isDefpoint?: boolean;
}

export interface HatchDefinitionLine {
  angle: number; // radians
  base: Point2D;
  offset: Point2D;
  dashLengths: number[]; // >0 dash, <0 gap, 0 dot (world units)
}

export interface HatchEntity extends BaseEntity {
  type: 'hatch';
  boundary: Point2D[];
  holes?: Point2D[][];
  pattern: HatchPatternName;
  patternNameRaw?: string;
  scale: number;
  angle: number; // degrees
  origin?: Point2D;
  backgroundColor?: string;
  definitionLines?: HatchDefinitionLine[];
  hatchStyle?: number; // 0 = Normal (Outer+Inner alternating), 1 = Outer, 2 = Ignore
  associative?: boolean;
  doubleHatch?: boolean; // Mirror pattern +90 deg (User Defined / cross hatch)
  customSpacing?: number; // Spacing override for USER pattern
  retainBoundary?: boolean;
  gapTolerance?: number;
  gradientType?: HatchGradientType;
  gradientColor1?: string;
  gradientColor2?: string;
  gradientAngle?: number; // degrees
  gradientCentered?: boolean;
  gradientOneColor?: boolean;
  gradientTint?: number; // 0..100 shade/tint percentage
}

export interface TextEntity extends BaseEntity {
  type: 'text';
  position: Point2D;
  text: string;
  height: number;
  rotation: number; // degrees
  align: 'left' | 'center' | 'right';
  verticalAlign?: 'top' | 'middle' | 'bottom';
  justify?: TextJustifyCode;
  widthFactor?: number;
  obliqueAngle?: number;
  backwards?: boolean;
  upsideDown?: boolean;
  styleId: string;
}

export interface MTextEntity extends BaseEntity {
  type: 'mtext';
  position: Point2D;
  text: string;
  height: number;
  width: number;
  rotation: number; // degrees
  align: 'left' | 'center' | 'right';
  verticalAlign?: 'top' | 'middle' | 'bottom';
  justify?: TextJustifyCode;
  widthFactor?: number;
  obliqueAngle?: number;
  lineSpacingFactor?: number;
  backgroundMask?: boolean;
  backgroundFillColor?: string;
  richTextRaw?: string;
  styleId: string;
}

export interface AttDefEntity extends BaseEntity {
  type: 'attdef';
  tag: string;
  prompt: string;
  defaultValue: string;
  position: Point2D;
  height: number;
  rotation: number;
  align: 'left' | 'center' | 'right';
  verticalAlign?: 'top' | 'middle' | 'bottom';
  styleId: string;
  invisible?: boolean;
  constant?: boolean;
  preset?: boolean;
  lockPosition?: boolean;
}

export interface BlockRefAttributeMeta {
  visible?: boolean;
  offset?: Point2D;
  height?: number;
  rotation?: number;
}

export interface BlockRefEntity extends BaseEntity {
  type: 'blockref';
  blockName: string;
  position: Point2D;
  scaleX: number;
  scaleY: number;
  rotation: number; // degrees
  attributes?: Record<string, string>;
  attributeMeta?: Record<string, BlockRefAttributeMeta>;
  visibilityState?: string;
  flipX?: boolean;
  flipY?: boolean;
  stretchX?: number;
  stretchY?: number;
  lookupValue?: string;
  clipPolygon?: Point2D[];
}

export type DimensionArrowStyle =
  | 'closed'
  | 'closed_blank'
  | 'closed_hollow'
  | 'open'
  | 'open_30'
  | 'right_angle'
  | 'tick'
  | 'oblique'
  | 'dot'
  | 'dot_small'
  | 'dot_blank'
  | 'origin'
  | 'origin2'
  | 'box_filled'
  | 'box_blank'
  | 'datum_filled'
  | 'datum_blank'
  | 'integral'
  | 'none';

export type DimensionToleranceMode = 'none' | 'symmetrical' | 'deviation' | 'limits';
export type DimensionFitMode = 'best' | 'arrows' | 'text' | 'both' | 'always_inside';
export type DimensionCenterMarkMode = 'mark' | 'line' | 'none';

export type DimensionSubtype =
  | 'linear'
  | 'aligned'
  | 'angular'
  | 'radius'
  | 'diameter'
  | 'arcLength'
  | 'ordinate';

export interface AssociativeRef {
  entityId: string;
  anchorRole: 'p1' | 'p2' | 'p3';
  gripIndex: number;
}

export interface DimensionEntity extends BaseEntity {
  type: 'dimension';
  subtype: DimensionSubtype;
  p1: Point2D;
  p2: Point2D;
  p3?: Point2D; // vertex for angular, or arc center for arcLength
  textPos: Point2D;
  styleId: string;
  overrideText?: string;
  linearAxis?: 'auto' | 'horizontal' | 'vertical';
  ordinateAxis?: 'X' | 'Y';
  associativeRefs?: AssociativeRef[];
  textPrefix?: string;
  textSuffix?: string;
  textHeight?: number;
  textStyleId?: string;
  arrowSize?: number;
  arrowStyle?: DimensionArrowStyle;
  arrowStyle2?: DimensionArrowStyle;
  leaderArrowStyle?: DimensionArrowStyle;
  extLineOffset?: number;
  extLineExtend?: number;
  dimLineExtendBeyondTicks?: number;
  dimLineGap?: number;
  baselineSpacing?: number;
  fixedExtLineLength?: boolean;
  fixedExtLineLen?: number;
  centerMarkMode?: DimensionCenterMarkMode;
  centerMarkSize?: number;
  precision?: number;
  decimalSeparator?: '.' | ',';
  unitFormat?: LinearUnitFormat;
  scaleFactor?: number;
  overallScale?: number;
  zeroSuppressionLeading?: boolean;
  zeroSuppressionTrailing?: boolean;
  angularFormat?: AngularUnitFormat;
  angularPrecision?: number;
  textPlacement?: 'above' | 'centered' | 'below';
  textRotation?: 'aligned' | 'horizontal' | 'custom';
  textRotationDeg?: number;
  textOffset?: number;
  textColor?: string;
  dimLineColor?: string;
  extLineColor?: string;
  textBackgroundMask?: boolean;
  textBackgroundColor?: string;
  fitMode?: DimensionFitMode;
  suppressDimLine1?: boolean;
  suppressDimLine2?: boolean;
  suppressExtLine1?: boolean;
  suppressExtLine2?: boolean;
  flipArrows?: boolean;
  alternateUnits?: boolean;
  alternateMultiplier?: number;
  alternateSuffix?: string;
  alternatePrecision?: number;
  alternateFormat?: LinearUnitFormat;
  alternatePlacement?: 'after' | 'below';
  toleranceMode?: DimensionToleranceMode;
  toleranceUpper?: number;
  toleranceLower?: number;
  tolerancePrecision?: number;
  toleranceHeightScale?: number;
  toleranceVerticalPos?: 'top' | 'middle' | 'bottom';
  // Extended AutoCAD Dimension features (DIMJOGGED, TOLERANCE/GD&T, DIMBREAK, DIMINSPECT, Oblique)
  isJogged?: boolean;
  jogCenter?: Point2D;
  jogPoint?: Point2D;
  obliqueAngleDeg?: number;
  inspectionLabel?: string;
  inspectionRate?: string;
  dimBreakActive?: boolean;
  dimBreakGaps?: Array<{ tStart: number; tEnd: number }>;
  gdtFrames?: Array<{
    characteristic: string;
    diameterSymbol?: boolean;
    toleranceValue: string;
    materialCondition?: '' | 'M' | 'L';
    datum1?: string;
    datum2?: string;
    datum3?: string;
  }>;
}

export type LeaderLineType = 'straight' | 'spline' | 'none';
export type LeaderAttachmentMode = 'top' | 'middle' | 'bottom' | 'underline_top' | 'underline_bottom';
export type LeaderFrameStyle = 'none' | 'rect' | 'rounded' | 'capsule';
export type LeaderTagShape = 'circle' | 'hexagon' | 'square' | 'triangle' | 'diamond' | 'slot' | 'block';
export type LeaderPrefixSuffixMode = 'callout' | 'each_line';

export interface LeaderEntity extends BaseEntity {
  type: 'leader';
  points: Point2D[];
  branches?: Point2D[][]; // additional multileader arrow branches sharing landing point
  text: string;
  textHeight: number;
  isMulti: boolean;
  leaderType?: LeaderLineType;
  hasArrowhead?: boolean;
  arrowSize?: number;
  arrowStyle?: DimensionArrowStyle;
  hasDogleg?: boolean;
  doglegLength?: number;
  landingGap?: number;
  overallScale?: number;
  extendLeaderToText?: boolean;
  breakSize?: number;
  contentType?: 'mtext' | 'block' | 'none';
  blockName?: string;
  blockScale?: number;
  blockRotation?: number;
  tagShape?: LeaderTagShape;
  tagSize?: number;
  styleId?: string;
  textStyleId?: string;
  textSide?: 'auto' | 'left' | 'right';
  textAttachment?: LeaderAttachmentMode;
  textAlign?: 'auto' | 'left' | 'center' | 'right';
  textVerticalAlign?: 'top' | 'middle' | 'bottom';
  textWidth?: number;
  lineSpacingFactor?: number;
  textRotation?: number; // degrees
  leaderAnglePreset?: number | null;
  fontBold?: boolean;
  fontItalic?: boolean;
  fontUnderline?: boolean;
  fontStrikethrough?: boolean;
  textPrefix?: string;
  textSuffix?: string;
  prefixSuffixMode?: LeaderPrefixSuffixMode;
  frameStyle?: LeaderFrameStyle;
  boxed?: boolean;
  backgroundMask?: boolean;
  backgroundMaskColor?: string;
  textColor?: string;
  leaderColor?: string;
}

export interface TableMergedRange {
  r1: number;
  c1: number;
  r2: number;
  c2: number;
}

export interface TableEntity extends BaseEntity {
  type: 'table';
  position: Point2D; // top-left corner in world space
  rows: number;
  cols: number;
  rowHeights: number[];
  colWidths: number[];
  cells: string[][];
  textHeight: number;
  rotation?: number; // degrees
  headerRow?: boolean;
  titleRow?: boolean;
  headerFillColor?: string;
  borderColor?: string;
  cellAlignments?: Record<string, 'left' | 'center' | 'right'>;
  cellFills?: Record<string, string>;
  cellTextColors?: Record<string, string>;
  mergedRanges?: TableMergedRange[];
}

export type CadEntity =
  | LineEntity
  | PolylineEntity
  | XLineEntity
  | RayEntity
  | MLineEntity
  | CircleEntity
  | ArcEntity
  | EllipseEntity
  | RectEntity
  | PolygonEntity
  | SplineEntity
  | PointEntity
  | HatchEntity
  | TextEntity
  | MTextEntity
  | AttDefEntity
  | BlockRefEntity
  | DimensionEntity
  | LeaderEntity
  | TableEntity;

export interface Layer {
  id: string;
  name: string;
  color: string;
  linetype: LinetypeName;
  rawLinetype?: string;
  lineweight: number;
  /** 0..90% transparency (0 = 100% opaque, 90 = 10% opacity) */
  transparency: number;
  visible: boolean;
  frozen: boolean;
  locked: boolean;
  plot?: boolean;
  description?: string;
}

export interface LayerStateSnapshot {
  id: string;
  name: string;
  description?: string;
  savedAt: string;
  layers: Array<{
    id: string;
    name: string;
    color: string;
    linetype: LinetypeName;
    rawLinetype?: string;
    lineweight: number;
    transparency: number;
    visible: boolean;
    frozen: boolean;
    locked: boolean;
    plot?: boolean;
  }>;
}

export interface ComplexLinetypeElement {
  length: number; // >0 dash, <0 gap, 0 dot
  text?: string;
  shapeGlyph?: string;
  scale?: number;
  rotation?: number; // radians
  offsetX?: number;
  offsetY?: number;
  absoluteRotation?: boolean;
}

export interface PlotStylePenRule {
  color?: string;
  lineweight?: number; // mm
  screening?: number; // 0..100
  transparency?: number; // 0..90
}

export type PlotStylePenMap = Record<string, PlotStylePenRule>;

export interface LinetypeDefinition {
  name: string;
  baseType: LinetypeName;
  description: string;
  dashes: number[];
  isIso?: boolean;
}

export interface EntityGroup {
  id: string;
  name: string;
  entityIds: string[];
  selectable: boolean;
  description?: string;
  unnamed?: boolean;
}

export interface ExternalReference {
  id: string;
  name: string;
  fileName: string;
  type: 'attach' | 'overlay';
  refKind?: 'dwg' | 'dwf' | 'dgn' | 'pdf' | 'image';
  imageDataUrl?: string;
  imageWidth?: number;
  imageHeight?: number;
  pageLabel?: string;
  status: 'loaded' | 'unloaded' | 'not_found';
  position: Point2D;
  scaleX: number;
  scaleY: number;
  rotation: number; // degrees
  fade: number; // 0..90
  clipEnabled?: boolean;
  clipMin?: Point2D;
  clipMax?: Point2D;
  clipPolygon?: Point2D[];
  entities: CadEntity[];
  layers?: Layer[];
  blocks?: Record<string, BlockDefinition>;
  attachedAt: string;
}

export interface MLeaderStyle {
  id: string;
  name: string;
  leaderType?: LeaderLineType;
  hasArrowhead?: boolean;
  arrowStyle: DimensionArrowStyle;
  arrowSize: number;
  hasDogleg?: boolean;
  doglegLength: number;
  landingGap: number;
  textHeight: number;
  textStyleId?: string;
  textColor: string;
  leaderColor: string;
  contentType: 'mtext' | 'block' | 'none';
  blockName?: string;
  tagShape?: LeaderTagShape;
  tagSize?: number;
  textAttachment?: LeaderAttachmentMode;
  textAlign?: 'auto' | 'left' | 'center' | 'right';
  textVerticalAlign?: 'top' | 'middle' | 'bottom';
  textWidth?: number;
  lineSpacingFactor?: number;
  textRotation?: number;
  leaderAnglePreset?: number | null;
  fontBold?: boolean;
  fontItalic?: boolean;
  fontUnderline?: boolean;
  fontStrikethrough?: boolean;
  textPrefix?: string;
  textSuffix?: string;
  prefixSuffixMode?: LeaderPrefixSuffixMode;
  frameStyle?: LeaderFrameStyle;
  boxed?: boolean;
  backgroundMask?: boolean;
  backgroundMaskColor?: string;
  overallScale?: number;
  extendLeaderToText?: boolean;
  breakSize?: number;
  blockScale?: number;
  blockRotation?: number;
  annotative?: boolean;
  maxPoints?: number;
  defaultText?: string;
}

export interface TableStyle {
  id: string;
  name: string;
  flowDirection: 'down' | 'up';
  titleRow: boolean;
  headerRow: boolean;
  headerFill: string;
  titleFill: string;
  dataFill?: string;
  borderColor: string;
  textColor: string;
  textHeight: number;
  rowHeight: number;
  colWidth: number;
  cellMargin: number;
  textStyleId?: string;
}

export interface MultilineElement {
  offset: number;
  color: string;
  linetype: LinetypeName;
}

export interface MultilineStyle {
  id: string;
  name: string;
  description?: string;
  fillColor?: string;
  startCapLine: boolean;
  endCapLine: boolean;
  startCapArc: boolean;
  endCapArc: boolean;
  capAngleDeg: number;
  elements: MultilineElement[];
}

export interface NamedView {
  id: string;
  name: string;
  center: Point2D;
  zoom: number;
  rotationDeg?: number;
  visualStyle?: VisualStyleId;
  layoutId?: string;
}

export interface BlockAttributeDef {
  tag: string;
  prompt: string;
  defaultValue: string;
  position?: Point2D;
  height?: number;
  rotation?: number;
  align?: 'left' | 'center' | 'right';
  invisible?: boolean;
  constant?: boolean;
  preset?: boolean;
  lockPosition?: boolean;
  styleId?: string;
}

export type BlockUnitSystem = 'SI' | 'FPS' | 'Unitless';

export type BlockCategory =
  | 'Architectural'
  | 'Structural'
  | 'Annotation'
  | 'Electrical'
  | 'Plumbing & HVAC'
  | 'Mechanical'
  | 'Civil'
  | 'Railway & Transport'
  | 'General';

export interface DynamicBlockParameter {
  id: string;
  kind: 'visibility' | 'flip' | 'linear' | 'lookup';
  label: string;
  value?: string | number;
  options?: string[];
  axis?: 'x' | 'y';
  minVal?: number;
  maxVal?: number;
  baseOffset?: Point2D;
}

export interface BlockDefinition {
  name: string;
  basePoint: Point2D;
  entities: CadEntity[];
  description?: string;
  attributes?: BlockAttributeDef[];
  annotative?: boolean;
  category?: BlockCategory;
  unitSystem?: BlockUnitSystem;
  unit?: UnitName;
  insunits?: number;
  standard?: string;
  isUniversalPreset?: boolean;
  visibilityStates?: string[];
  activeVisibilityState?: string;
  dynamicParams?: DynamicBlockParameter[];
}

export interface DimensionStyle {
  id: string;
  name: string;
  textHeight: number;
  textStyleId?: string;
  arrowSize: number;
  arrowStyle?: DimensionArrowStyle;
  arrowStyle2?: DimensionArrowStyle;
  leaderArrowStyle?: DimensionArrowStyle;
  centerMarkMode?: DimensionCenterMarkMode;
  centerMarkSize?: number;
  extLineOffset: number;
  extLineExtend: number;
  dimLineExtendBeyondTicks?: number;
  dimLineGap: number;
  baselineSpacing?: number;
  fixedExtLineLength?: boolean;
  fixedExtLineLen?: number;
  suppressDimLine1?: boolean;
  suppressDimLine2?: boolean;
  suppressExtLine1?: boolean;
  suppressExtLine2?: boolean;
  precision: number;
  decimalSeparator: '.' | ',';
  unitFormat: LinearUnitFormat;
  unitSuffix: string;
  textPrefix?: string;
  textSuffix?: string;
  scaleFactor: number;
  overallScale?: number;
  zeroSuppressionLeading?: boolean;
  zeroSuppressionTrailing?: boolean;
  angularFormat?: AngularUnitFormat;
  angularPrecision?: number;
  color: string;
  dimLineColor?: string;
  extLineColor?: string;
  textColor?: string;
  textBackgroundMask?: boolean;
  textBackgroundColor?: string;
  textPlacement: 'above' | 'centered' | 'below';
  textRotation?: 'aligned' | 'horizontal' | 'custom';
  textRotationDeg?: number;
  textOffset?: number;
  fitMode?: DimensionFitMode;
  flipArrows?: boolean;
  alternateUnits?: boolean;
  alternateMultiplier?: number;
  alternateSuffix?: string;
  alternatePrecision?: number;
  alternateFormat?: LinearUnitFormat;
  alternatePlacement?: 'after' | 'below';
  toleranceMode?: DimensionToleranceMode;
  toleranceUpper?: number;
  toleranceLower?: number;
  tolerancePrecision?: number;
  toleranceHeightScale?: number;
  toleranceVerticalPos?: 'top' | 'middle' | 'bottom';
  annotative?: boolean;
}

export interface TextStyle {
  id: string;
  name: string;
  fontFamily: string;
  height: number;
  widthFactor: number;
  obliqueAngle: number;
  backwards?: boolean;
  upsideDown?: boolean;
  vertical?: boolean;
  annotative?: boolean;
  paperTextHeight?: number;
  fontName?: string;
  bigFontName?: string;
  isShx?: boolean;
}

export interface TitleBlockInfo {
  projectTitle: string;
  drawingTitle: string;
  drawingNo: string;
  revision: string;
  scaleLabel: string;
  drawnBy: string;
  checkedBy: string;
  date: string;
}

export interface PaperViewport {
  id: string;
  name?: string;
  x: number; // mm from sheet left
  y: number; // mm from sheet top
  width: number;
  height: number;
  modelCenter: Point2D;
  modelScale: number; // paper mm per model unit
  annoScaleRatio?: number;
  locked?: boolean;
  on?: boolean;
  showBorder?: boolean;
  showGrid?: boolean;
  backgroundColor?: string;
  twistAngle?: number;
  visualStyle?: VisualStyleId;
  hiddenLayerIds?: string[];
  clipPolygon?: Point2D[]; // Paper Space sheet mm polygon boundary when clipped
  mapMode?: 'off' | 'aerial' | 'roads' | 'hybrid' | 'survey_grid';
  crsCode?: string;
  showCoordGrid?: boolean;
  viewType?: 'model' | 'base' | 'projected' | 'section' | 'detail';
}

export interface LayoutTab {
  id: string;
  name: string;
  isModel: boolean;
  paperSize: PaperSizeName;
  orientation: 'landscape' | 'portrait';
  titleBlock: TitleBlockInfo;
  viewports: PaperViewport[];
  paperEntities?: CadEntity[];
  showTitleBlock?: boolean;
  camera?: ViewportCamera;
  pageSetup?: PageSetup;
  autoUpdateViews?: boolean;
  standardScaleLabel?: string;
}

export interface SelectSimilarSettings {
  layer: boolean;
  color: boolean;
  linetype: boolean;
  lineweight: boolean;
  linetypeScale: boolean;
  objectStyle: boolean;
}

export interface DraftingSettings {
  snap: boolean;
  grid: boolean;
  ortho: boolean;
  polar: boolean;
  polarAngle: number; // degrees: 15, 30, 45, 90
  osnap: boolean;
  otrack: boolean;
  dynInput: boolean;
  lineweightDisplay: boolean;
  lwDefault?: number;
  gridSpacing: number;
  snapSpacing: number;
  ltscale?: number;
  celtscale?: number;
  cecolor?: string;
  cetransparency?: number;
  pdmode?: number;
  pdsize?: number;
  thickness?: number;
  limitsMin?: Point2D;
  limitsMax?: Point2D;
  limitsVisible?: boolean;
  limitsCheck?: boolean;
  plotStyleMode?: 'CTB' | 'STB';
  activePlotStyle?: string;
  osnapModes: Record<OSnapMode, boolean>;
  backgroundColor: string;
  paperBackgroundColor?: string;
  paperSheetColor?: string;
  crosshairColor: string;
  crosshairSize: number; // 5..100 (% or px)
  pickboxSize?: number; // 4..24 px
  gripSize?: number; // 4..16 px
  showGrips?: boolean;
  selectionCycling?: boolean;
  lassoSelect?: boolean;
  selectionPreview?: boolean;
  selectionPreviewMode?: 0 | 1 | 2 | 3; // 0=Off, 1=No cmd, 2=Active selection cmd, 3=Both
  pickFirst?: boolean; // PICKFIRST (Noun/Verb pre-selection)
  pickAdd?: 0 | 1 | 2; // PICKADD (0=Shift to add, 1/2=Additive click, Shift removes)
  pickAuto?: boolean; // PICKAUTO (Implied Window/Crossing on empty click)
  pickDrag?: 0 | 1 | 2; // PICKDRAG (0=2-click, 1=Press-and-drag, 2=Hybrid)
  dragMoveSelected?: boolean; // Optional mouse-first: drag already-selected body to move
  hoverTooltipEnabled?: boolean; // Show compact hover quick-info tooltip (default true)
  selectSimilarSettings?: SelectSimilarSettings;
  applySolidFill?: boolean;
  selectionColor: string;
  units: UnitName;
  precision: number;
  linearUnitFormat?: LinearUnitFormat;
  fractionPrecision?: number; // denominator power 1,2,4,8,16,32,64
  angularUnitFormat?: AngularUnitFormat;
  angularPrecision?: number;
  angleClockwise?: boolean;
  angleBaseDirection?: AngleBaseDirection;
  dualUnits?: boolean;
  dualUnitTarget?: UnitName;
  measurementSystem?: 'metric' | 'imperial';
  ucsOrigin: Point2D;
  ucsAngle: number; // degrees
  annoScale?: string;
  annoScaleRatio?: number; // e.g. 1 for 1:1, 50 for 1:50, 100 for 1:100
  annoAllVisible?: boolean;
  annoAutoScale?: boolean;
  visualStyle?: VisualStyleId;
  visualStyleFillOpacity?: number;
  viewRotationDeg?: number;
  viewCubeVisible?: boolean;
  navBarVisible?: boolean;
  ucsIconVisible?: boolean;
  ucsIconAtOrigin?: boolean;
  pickStyleGroup?: boolean;
  showMarkups?: boolean;
  // Universal Hatch & Gradient creation defaults (AutoCAD HPNAME, HPSCALE, HPANG, etc.)
  hatchPattern?: HatchPatternName;
  hatchScale?: number;
  hatchAngle?: number;
  hatchStyle?: 0 | 1 | 2;
  hatchDouble?: boolean;
  hatchTransparency?: number;
  hatchBackgroundColor?: string;
  hatchOriginMode?: HatchOriginMode;
  hatchAssociative?: boolean;
  hatchRetainBoundary?: boolean;
  hatchSeparate?: boolean;
  hatchGapTolerance?: number;
  hatchCustomSpacing?: number;
  hatchGradientType?: HatchGradientType;
  hatchGradientColor1?: string;
  hatchGradientColor2?: string;
  hatchGradientAngle?: number;
  hatchGradientCentered?: boolean;
  hatchGradientOneColor?: boolean;
  hatchGradientTint?: number;
  visualStyle3d?: Cad3DVisualStyle;
  projection3d?: 'perspective' | 'orthographic';
  extrudeDefaultHeight?: number;
  show2dUnderlayIn3d?: boolean;
  show3dEdges?: boolean;
  sectionPlane3d?: {
    enabled: boolean;
    axis: 'x' | 'y' | 'z';
    offset: number;
    flipped: boolean;
  };
  imageFrameMode?: 0 | 1 | 2;
  imageQuality?: 'draft' | 'high';
  imageTransparency?: boolean;
  tabletMode?: boolean;
  geoLocation?: GeographicLocationConfig;
  standardsConfig?: CadStandardsConfig;
  civil3dWorld?: Civil3DWorldSettings;
}

export type CivilSurfaceStyleId =
  | 'shaded_contours'
  | 'triangles'
  | 'slope_analysis'
  | 'cut_fill'
  | 'elevation_bands'
  | 'watershed';

export interface Civil3DWorldSettings {
  showTerrainSurface: boolean;
  showCorridor3d: boolean;
  showCogoStakes3d: boolean;
  surfaceStyle: CivilSurfaceStyleId;
  verticalExaggeration: number;
  contourInterval: number;
  corridorWidth: number;
  roadbedDepth: number;
  cutSlopeRatio: number;
  fillSlopeRatio: number;
  designDatumElev: number;
  showBreaklines?: boolean;
  showWatershed?: boolean;
  proposedSurfaceOffset?: number;
  coordinateSystem?: string;
  ambientStationFormat?: '0+000' | '0+00';
}

export interface CivilFeatureLineVertex {
  x: number;
  y: number;
  z: number;
}

export interface CivilFeatureLine {
  id: string;
  name: string;
  site?: string;
  style: 'grading' | 'curb' | 'ditch' | 'breakline' | 'ridge';
  vertices: CivilFeatureLineVertex[];
  daylightSlopeRatio?: number;
  isBreakline?: boolean;
}

export interface CivilParcel {
  id: string;
  name: string;
  site?: string;
  lotNumber?: string;
  vertices: Point2D[];
  setbackFront?: number;
  setbackSide?: number;
  color?: string;
}

export interface CivilCatchment {
  id: string;
  name: string;
  areaSqUnits: number;
  runoffCoeff: number;
  timeOfConcentrationMin: number;
  rainfallIntensityMmHr: number;
  outletPoint?: Point2D;
}

export interface CivilPondStage {
  elevation: number;
  areaSqUnits: number;
}

export interface CivilPond {
  id: string;
  name: string;
  bottomElevation: number;
  topElevation: number;
  sideSlopeRatio: number;
  stages: CivilPondStage[];
}

export interface CivilPipeStructure {
  id: string;
  name: string;
  type: 'manhole' | 'catch_basin' | 'inlet' | 'junction' | 'headwall';
  x: number;
  y: number;
  rimElevation: number;
  sumpElevation: number;
  diameterM: number;
}

export interface CivilPipeSegment {
  id: string;
  name: string;
  startStructureId: string;
  endStructureId: string;
  startInvert: number;
  endInvert: number;
  diameterM: number;
  roughnessN: number;
  material: 'concrete' | 'hdpe' | 'ductile_iron' | 'pvc';
}

export interface CivilPipeNetwork {
  id: string;
  name: string;
  networkType: 'gravity' | 'pressure';
  structures: CivilPipeStructure[];
  pipes: CivilPipeSegment[];
}

export interface CivilProfilePvi {
  id: string;
  station: number;
  elevation: number;
  curveLength: number;
}

export interface CivilDesignProfile {
  id: string;
  name: string;
  alignmentId: string;
  isRailway?: boolean;
  pvis: CivilProfilePvi[];
}

export interface CivilAssemblyComponent {
  id: string;
  name: string;
  type: 'lane' | 'shoulder' | 'curb' | 'sidewalk' | 'ditch' | 'retaining_wall' | 'ballast' | 'sleeper' | 'daylight';
  side: 'left' | 'right' | 'center';
  widthM: number;
  depthM: number;
  crossSlopePct: number;
  slopeRatio?: number;
}

export interface CivilAssembly {
  id: string;
  name: string;
  mode: 'highway' | 'railway';
  components: CivilAssemblyComponent[];
}

export interface CivilSampleLineGroup {
  id: string;
  name: string;
  alignmentId: string;
  interval: number;
  halfWidth: number;
}

export interface CivilIntersection {
  id: string;
  name: string;
  center: Point2D;
  mainRoadWidthM: number;
  sideRoadWidthM: number;
  curbReturnRadiusM: number;
  angleDeg: number;
}

export interface CivilViewFrame {
  id: string;
  name: string;
  alignmentId: string;
  sheetNumber: number;
  startStation: number;
  endStation: number;
  center: Point2D;
  angleDeg: number;
  scale: number;
}

export interface CivilEventLogEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'warning' | 'error';
  category: string;
  message: string;
}

export interface NamedUcsPreset {
  id: string;
  name: string;
  origin: Point2D;
  angle: number;
  description?: string;
}

export interface GeographicLocationConfig {
  enabled: boolean;
  latitude: number;
  longitude: number;
  elevation: number;
  northAngleDeg: number;
  coordinateSystem: string;
  timeZone: string;
  locationLabel: string;
}

export interface CadStandardsConfig {
  enforceByLayer: boolean;
  checkZeroLength: boolean;
  checkUnusedStyles: boolean;
  requiredLayers: string[];
  standardFileName?: string;
}

export interface DataLinkEntry {
  id: string;
  name: string;
  sourceName: string;
  headers: string[];
  rows: string[][];
  tableEntityId?: string;
  updatedAt: string;
  autoSync?: boolean;
}

export interface ActionMacroEntry {
  id: string;
  name: string;
  description?: string;
  steps: Array<{
    command: string;
    param?: string;
  }>;
  createdAt: string;
}

export interface LoadedAppRoutine {
  id: string;
  name: string;
  kind: 'lsp' | 'scr' | 'macro';
  code: string;
  loadedAt: string;
}

export interface DrawingMetadata {
  filename: string;
  author: string;
  description: string;
  createdAt: string;
  modifiedAt: string;
  templateName?: string;
  title?: string;
  subject?: string;
  keywords?: string;
}

export type CadEditAction =
  | 'undo'
  | 'redo'
  | 'cut_clip'
  | 'cut_base'
  | 'copy_clip'
  | 'copy_base'
  | 'copy_link'
  | 'paste_clip'
  | 'paste_block'
  | 'paste_hyperlink'
  | 'paste_orig'
  | 'paste_special'
  | 'ole_links'
  | 'select_all'
  | 'deselect';

export interface OleLinkEntry {
  id: string;
  name: string;
  source: string;
  linkType: 'document' | 'spreadsheet' | 'image' | 'url';
  updateMode: 'automatic' | 'manual';
  updatedAt: string;
  status: 'linked' | 'broken' | 'embedded';
}

export type GeometricConstraintType =
  | 'coincident'
  | 'parallel'
  | 'perpendicular'
  | 'tangent'
  | 'concentric'
  | 'symmetric'
  | 'equal'
  | 'fix'
  | 'horizontal'
  | 'vertical';

export interface GeometricConstraint {
  id: string;
  type: GeometricConstraintType;
  entityIds: string[];
  active: boolean;
  createdAt?: string;
}

export type DimensionalConstraintType = 'dclinear' | 'dcaligned' | 'dcradius' | 'dcangular';

export interface DimensionalConstraint {
  id: string;
  type: DimensionalConstraintType;
  name: string;
  expression: string;
  value: number;
  entityIds: string[];
  active: boolean;
}

export interface DrawingParameter {
  id: string;
  name: string;
  expression: string;
  value: number;
  comment?: string;
}

export interface CogoPointEntry {
  id: string;
  pointNumber: number;
  easting: number;
  northing: number;
  elevation: number;
  code: string;
}

export interface AlignmentPiNode {
  x: number;
  y: number;
  radius: number;
  spiralLength: number;
}

export interface HorizontalAlignmentData {
  id: string;
  name: string;
  startChainage: number;
  stationInterval: number;
  designSpeedKmh: number;
  gaugeMm: number;
  maxCantMm: number;
  pis: AlignmentPiNode[];
  entityIds?: string[];
  createdAt?: string;
}

export interface DrawingDocument {
  version: string;
  metadata: DrawingMetadata;
  entities: CadEntity[];
  solids3d?: Solid3DEntity[];
  layers: Layer[];
  activeLayerId: string;
  linetypes?: Record<string, number[]>;
  complexLinetypes?: Record<string, ComplexLinetypeElement[]>;
  customPlotStyles?: Record<string, PlotStylePenMap>;
  linetypeDefs?: LinetypeDefinition[];
  layerStates?: LayerStateSnapshot[];
  layerHistoryStack?: LayerStateSnapshot[];
  blocks: Record<string, BlockDefinition>;
  groups?: EntityGroup[];
  xrefs?: ExternalReference[];
  oleLinks?: OleLinkEntry[];
  dimStyles: DimensionStyle[];
  activeDimStyleId: string;
  textStyles: TextStyle[];
  activeTextStyleId: string;
  mleaderStyles?: MLeaderStyle[];
  activeMLeaderStyleId?: string;
  tableStyles?: TableStyle[];
  activeTableStyleId?: string;
  mlineStyles?: MultilineStyle[];
  activeMlineStyleId?: string;
  namedViews?: NamedView[];
  annoScaleList?: Array<{ name: string; ratio: number }>;
  viewportScaleList?: Array<{
    label: string;
    ratio: number;
    modelScale: number;
    isCustom?: boolean;
    paperUnits?: number;
    drawingUnits?: number;
  }>;
  layouts: LayoutTab[];
  activeLayoutId: string;
  savedPageSetups?: Record<string, PageSetup>;
  namedUcs?: NamedUcsPreset[];
  activeUcsName?: string;
  dataLinks?: DataLinkEntry[];
  actionMacros?: ActionMacroEntry[];
  loadedApps?: LoadedAppRoutine[];
  customCommandAliases?: Record<string, string>;
  geometricConstraints?: GeometricConstraint[];
  dimensionalConstraints?: DimensionalConstraint[];
  drawingParameters?: DrawingParameter[];
  cogoPoints?: CogoPointEntry[];
  civilAlignments?: HorizontalAlignmentData[];
  civilFeatureLines?: CivilFeatureLine[];
  civilParcels?: CivilParcel[];
  civilCatchments?: CivilCatchment[];
  civilPonds?: CivilPond[];
  civilPipeNetworks?: CivilPipeNetwork[];
  civilProfiles?: CivilDesignProfile[];
  civilAssemblies?: CivilAssembly[];
  civilSampleLineGroups?: CivilSampleLineGroup[];
  civilIntersections?: CivilIntersection[];
  civilViewFrames?: CivilViewFrame[];
  civilEventLog?: CivilEventLogEntry[];
  cloudProjectId?: string;
  cloudSharedBy?: string;
  cloudLastSyncedAt?: string;
  settings: DraftingSettings;
}

export interface SnapResult {
  point: Point2D;
  mode: OSnapMode | 'grid' | 'polar' | 'ortho' | 'otrack';
  label: string;
  entityId?: string;
  trackingFrom?: Point2D[];
}

export interface ViewportCamera {
  panX: number; // screen pixels of world (0,0) X
  panY: number; // screen pixels of world (0,0) Y
  zoom: number; // pixels per world unit
}

export interface BBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface PaperMargins {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface PageSetup {
  paperSize: PaperSizeName;
  orientation: 'landscape' | 'portrait';
  plotArea: 'extents' | 'display' | 'window' | 'layout' | 'limits';
  windowMin?: Point2D;
  windowMax?: Point2D;
  scaleMode: 'fit' | 'custom';
  customScale: number; // paper mm per model unit (e.g. 0.01 for 1:100)
  colorMode: 'color' | 'monochrome';
  useLineweights: boolean;
  margins?: PaperMargins;
  // Universal Plot / Page Setup properties
  savedSetupName?: string;
  plotterId?: PlotterId;
  plotToFile?: boolean;
  copies?: number;
  offsetX?: number;
  offsetY?: number;
  centerPlot?: boolean;
  scaleUnit?: 'mm' | 'inch';
  scaleLineweights?: boolean;
  plotStyleTable?: PlotStyleTableId;
  plotStyleFile?: string;
  shadePlot?: ShadePlotMode;
  quality?: PlotQuality;
  dpi?: number;
  plotInBackground?: boolean;
  plotTransparency?: boolean;
  plotWithStyles?: boolean;
  plotPaperspaceLast?: boolean;
  hidePaperspaceObjects?: boolean;
  plotStampOn?: boolean;
  saveChangesToLayout?: boolean;
  plotUpsideDown?: boolean;
  batchAllLayouts?: boolean;
}
