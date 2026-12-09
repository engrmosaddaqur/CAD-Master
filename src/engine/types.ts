export interface Point2D {
  x: number;
  y: number;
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
  | 'ANSI31'
  | 'ANSI32'
  | 'GRID'
  | 'CROSS'
  | 'DOTS'
  | 'BRICK';

export type UnitName = 'mm' | 'cm' | 'm' | 'km' | 'um' | 'in' | 'ft' | 'yd' | 'mi' | 'unitless';

export type LinearUnitFormat = 'Decimal' | 'Architectural' | 'Engineering' | 'Fractional' | 'Scientific';

export type AngularUnitFormat = 'DecimalDegrees' | 'DegMinSec' | 'Grads' | 'Radians' | 'Surveyor';

export type AngleBaseDirection = 'east' | 'north' | 'west' | 'south';

export type PaperSizeName = 'A4' | 'A3' | 'A2' | 'A1' | 'A0';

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
  | 'blockref'
  | 'dimension'
  | 'leader'
  | 'table';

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
  definitionLines?: HatchDefinitionLine[];
  hatchStyle?: number; // 0 = Normal, 1 = Outer, 2 = Ignore
}

export interface TextEntity extends BaseEntity {
  type: 'text';
  position: Point2D;
  text: string;
  height: number;
  rotation: number; // degrees
  align: 'left' | 'center' | 'right';
  verticalAlign?: 'top' | 'middle' | 'bottom';
  widthFactor?: number;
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
  widthFactor?: number;
  backgroundMask?: boolean;
  backgroundFillColor?: string;
  styleId: string;
}

export interface BlockRefEntity extends BaseEntity {
  type: 'blockref';
  blockName: string;
  position: Point2D;
  scaleX: number;
  scaleY: number;
  rotation: number; // degrees
  attributes?: Record<string, string>;
}

export type DimensionArrowStyle = 'closed' | 'open' | 'tick' | 'dot' | 'none';

export type DimensionToleranceMode = 'none' | 'symmetrical' | 'deviation' | 'limits';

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
  arrowSize?: number;
  arrowStyle?: DimensionArrowStyle;
  extLineOffset?: number;
  extLineExtend?: number;
  dimLineGap?: number;
  precision?: number;
  decimalSeparator?: '.' | ',';
  unitFormat?: LinearUnitFormat;
  scaleFactor?: number;
  textPlacement?: 'above' | 'centered' | 'below';
  textRotation?: 'aligned' | 'horizontal' | 'custom';
  textRotationDeg?: number;
  textOffset?: number;
  textColor?: string;
  dimLineColor?: string;
  extLineColor?: string;
  textBackgroundMask?: boolean;
  suppressDimLine1?: boolean;
  suppressDimLine2?: boolean;
  suppressExtLine1?: boolean;
  suppressExtLine2?: boolean;
  flipArrows?: boolean;
  alternateUnits?: boolean;
  alternateMultiplier?: number;
  alternateSuffix?: string;
  alternatePrecision?: number;
  toleranceMode?: DimensionToleranceMode;
  toleranceUpper?: number;
  toleranceLower?: number;
}

export interface LeaderEntity extends BaseEntity {
  type: 'leader';
  points: Point2D[];
  text: string;
  textHeight: number;
  isMulti: boolean;
  hasArrowhead?: boolean;
  arrowSize?: number;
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
  description?: string;
}

export interface BlockAttributeDef {
  tag: string;
  prompt: string;
  defaultValue: string;
}

export interface BlockDefinition {
  name: string;
  basePoint: Point2D;
  entities: CadEntity[];
  description?: string;
  attributes?: BlockAttributeDef[];
}

export interface DimensionStyle {
  id: string;
  name: string;
  textHeight: number;
  arrowSize: number;
  arrowStyle?: DimensionArrowStyle;
  extLineOffset: number;
  extLineExtend: number;
  dimLineGap: number;
  precision: number;
  decimalSeparator: '.' | ',';
  unitFormat: LinearUnitFormat;
  unitSuffix: string;
  scaleFactor: number;
  color: string;
  textPlacement: 'above' | 'centered';
  textRotation?: 'aligned' | 'horizontal' | 'custom';
  alternateUnits?: boolean;
  alternateMultiplier?: number;
  alternateSuffix?: string;
  alternatePrecision?: number;
}

export interface TextStyle {
  id: string;
  name: string;
  fontFamily: string;
  height: number;
  widthFactor: number;
  obliqueAngle: number;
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
  locked?: boolean;
  showBorder?: boolean;
  twistAngle?: number;
  hiddenLayerIds?: string[];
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
  gridSpacing: number;
  snapSpacing: number;
  ltscale?: number;
  pdmode?: number;
  osnapModes: Record<OSnapMode, boolean>;
  backgroundColor: string;
  crosshairColor: string;
  crosshairSize: number; // 5..100 (% or px)
  pickboxSize?: number; // 4..24 px
  gripSize?: number; // 4..16 px
  showGrips?: boolean;
  selectionCycling?: boolean;
  lassoSelect?: boolean;
  selectionPreview?: boolean;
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

export interface DrawingDocument {
  version: string;
  metadata: DrawingMetadata;
  entities: CadEntity[];
  layers: Layer[];
  activeLayerId: string;
  linetypes?: Record<string, number[]>;
  blocks: Record<string, BlockDefinition>;
  dimStyles: DimensionStyle[];
  activeDimStyleId: string;
  textStyles: TextStyle[];
  activeTextStyleId: string;
  layouts: LayoutTab[];
  activeLayoutId: string;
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

export interface PageSetup {
  paperSize: PaperSizeName;
  orientation: 'landscape' | 'portrait';
  plotArea: 'extents' | 'display' | 'window';
  windowMin?: Point2D;
  windowMax?: Point2D;
  scaleMode: 'fit' | 'custom';
  customScale: number; // e.g. 0.01 for 1:100
  colorMode: 'color' | 'monochrome';
  useLineweights: boolean;
}
