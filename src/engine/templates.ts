import { createId } from './math';
import type {
  BlockCategory,
  BlockDefinition,
  CadEntity,
  DimensionStyle,
  DraftingSettings,
  DrawingDocument,
  Layer,
  LayoutTab,
  LinetypeDefinition,
  MLeaderStyle,
  TextStyle,
} from './types';

export const DEFAULT_SETTINGS: DraftingSettings = {
  snap: false,
  grid: true,
  ortho: false,
  polar: true,
  polarAngle: 45,
  osnap: true,
  otrack: true,
  dynInput: true,
  lineweightDisplay: true,
  gridSpacing: 500,
  snapSpacing: 100,
  osnapModes: {
    endpoint: true,
    midpoint: true,
    center: true,
    node: true,
    quadrant: true,
    intersection: true,
    perpendicular: true,
    tangent: true,
    nearest: false,
    extension: true,
    parallel: false,
  },
  backgroundColor: '#000000',
  paperBackgroundColor: '#2b303a',
  paperSheetColor: '#ffffff',
  crosshairColor: '#ffffff',
  crosshairSize: 40,
  pickboxSize: 10,
  gripSize: 8,
  showGrips: true,
  selectionCycling: true,
  lassoSelect: false,
  selectionPreview: true,
  selectionPreviewMode: 3,
  pickFirst: true,
  pickAdd: 2,
  pickAuto: true,
  pickDrag: 2,
  selectSimilarSettings: {
    layer: true,
    color: false,
    linetype: false,
    lineweight: false,
    linetypeScale: false,
    objectStyle: true,
  },
  applySolidFill: true,
  selectionColor: '#38bdf8',
  units: 'mm',
  precision: 2,
  linearUnitFormat: 'Decimal',
  fractionPrecision: 16,
  angularUnitFormat: 'DecimalDegrees',
  angularPrecision: 2,
  angleClockwise: false,
  angleBaseDirection: 'east',
  dualUnits: false,
  measurementSystem: 'metric',
  ucsOrigin: { x: 0, y: 0 },
  ucsAngle: 0,
  ltscale: 1,
  celtscale: 1,
  lwDefault: 0.25,
  pdmode: 34,
  annoScale: '1:1',
  annoScaleRatio: 1,
  annoAllVisible: true,
  annoAutoScale: true,
  visualStyle: '2d_wireframe',
  visualStyleFillOpacity: 0.35,
  viewRotationDeg: 0,
  viewCubeVisible: true,
  navBarVisible: true,
  pickStyleGroup: true,
  showMarkups: true,
};

export const DEFAULT_DIM_STYLES: DimensionStyle[] = [
  {
    id: 'dim_iso25',
    name: 'ISO-25',
    textHeight: 180,
    arrowSize: 120,
    extLineOffset: 60,
    extLineExtend: 100,
    dimLineGap: 60,
    precision: 0,
    decimalSeparator: '.',
    unitFormat: 'Decimal',
    unitSuffix: '',
    scaleFactor: 1,
    color: '#22d3ee',
    textPlacement: 'centered',
  },
  {
    id: 'dim_arch',
    name: 'Architectural-100',
    textHeight: 200,
    arrowSize: 130,
    extLineOffset: 80,
    extLineExtend: 120,
    dimLineGap: 70,
    precision: 0,
    decimalSeparator: '.',
    unitFormat: 'Architectural',
    unitSuffix: ' mm',
    scaleFactor: 1,
    color: '#fbbf24',
    textPlacement: 'centered',
  },
  {
    id: 'dim_mech',
    name: 'Mechanical-Fine',
    textHeight: 3.5,
    arrowSize: 2.5,
    extLineOffset: 1.5,
    extLineExtend: 2,
    dimLineGap: 1.5,
    precision: 2,
    decimalSeparator: '.',
    unitFormat: 'Decimal',
    unitSuffix: '',
    scaleFactor: 1,
    color: '#38bdf8',
    textPlacement: 'centered',
  },
];

export const DEFAULT_TEXT_STYLES: TextStyle[] = [
  {
    id: 'txt_standard',
    name: 'Standard',
    fontFamily: 'Plus Jakarta Sans, sans-serif',
    height: 200,
    widthFactor: 1,
    obliqueAngle: 0,
    backwards: false,
    upsideDown: false,
    vertical: false,
    annotative: false,
    paperTextHeight: 2.5,
  },
  {
    id: 'txt_tech',
    name: 'Technical Mono',
    fontFamily: 'JetBrains Mono, monospace',
    height: 180,
    widthFactor: 1,
    obliqueAngle: 0,
    backwards: false,
    upsideDown: false,
    vertical: false,
    annotative: false,
    paperTextHeight: 2.5,
  },
];

export const DEFAULT_LINETYPE_DEFS: LinetypeDefinition[] = [
  { name: 'Continuous', baseType: 'Continuous', description: 'Solid line ____________', dashes: [], isIso: false },
  { name: 'Dashed', baseType: 'Dashed', description: 'ACAD Dashed _ _ _ _ _', dashes: [12, 6], isIso: false },
  { name: 'Dashed2', baseType: 'Dashed', description: 'ACAD Dashed 0.5x _ _ _ _', dashes: [6, 3], isIso: false },
  { name: 'Hidden', baseType: 'Hidden', description: 'ACAD Hidden - - - - -', dashes: [6, 4], isIso: false },
  { name: 'Hidden2', baseType: 'Hidden', description: 'ACAD Hidden 0.5x - - - -', dashes: [3, 2], isIso: false },
  { name: 'Center', baseType: 'Center', description: 'ACAD Center ____ _ ____ _', dashes: [18, 4, 4, 4], isIso: false },
  { name: 'Center2', baseType: 'Center', description: 'ACAD Center 0.5x ____ _ ____', dashes: [9, 2, 2, 2], isIso: false },
  { name: 'DashDot', baseType: 'DashDot', description: 'ACAD DashDot ____ . ____ .', dashes: [12, 4, 1.5, 4], isIso: false },
  { name: 'Phantom', baseType: 'Phantom', description: 'ACAD Phantom ____ _ _ ____', dashes: [18, 4, 3, 4, 3, 4], isIso: false },
  { name: 'Phantom2', baseType: 'Phantom', description: 'ACAD Phantom 0.5x ____ _ _', dashes: [9, 2, 1.5, 2, 1.5, 2], isIso: false },
  { name: 'ACAD_ISO02W100', baseType: 'Dashed', description: 'ISO dash __ __ __', dashes: [12, 3], isIso: true },
  { name: 'ACAD_ISO04W100', baseType: 'DashDot', description: 'ISO long-dash dot ____ .', dashes: [24, 3, 1, 3], isIso: true },
  { name: 'ACAD_ISO05W100', baseType: 'Phantom', description: 'ISO long-dash double-dot', dashes: [24, 3, 1, 3, 1, 3], isIso: true },
  { name: 'Divide', baseType: 'Phantom', description: 'Divide ____ . . ____ . .', dashes: [14, 4, 1.5, 4, 1.5, 4], isIso: false },
  { name: 'Border', baseType: 'Center', description: 'Border ____ ____ . ____', dashes: [14, 3, 14, 3, 1.5, 3], isIso: false },
];

export const DEFAULT_MLEADER_STYLES: MLeaderStyle[] = [
  {
    id: 'ml_standard',
    name: 'Standard',
    leaderType: 'straight',
    hasArrowhead: true,
    arrowStyle: 'closed',
    arrowSize: 120,
    hasDogleg: true,
    doglegLength: 220,
    landingGap: 70,
    textHeight: 180,
    textStyleId: 'txt_standard',
    textColor: 'BYLAYER',
    leaderColor: 'BYLAYER',
    contentType: 'mtext',
    textAttachment: 'middle',
    textAlign: 'auto',
    lineSpacingFactor: 1.25,
    frameStyle: 'none',
    boxed: false,
    backgroundMask: false,
    annotative: false,
    maxPoints: 2,
    defaultText: 'DETAIL CALLOUT',
  },
  {
    id: 'ml_callout_box',
    name: 'Boxed Callout',
    leaderType: 'straight',
    hasArrowhead: true,
    arrowStyle: 'closed',
    arrowSize: 120,
    hasDogleg: true,
    doglegLength: 260,
    landingGap: 85,
    textHeight: 180,
    textStyleId: 'txt_standard',
    textColor: 'BYLAYER',
    leaderColor: 'BYLAYER',
    contentType: 'mtext',
    textAttachment: 'middle',
    textAlign: 'auto',
    lineSpacingFactor: 1.25,
    frameStyle: 'rect',
    boxed: true,
    backgroundMask: true,
    annotative: true,
    maxPoints: 2,
    defaultText: 'KEYNOTE\nSEE DETAIL D-01',
  },
  {
    id: 'ml_dot_tag',
    name: 'Architectural Dot',
    leaderType: 'straight',
    hasArrowhead: true,
    arrowStyle: 'dot',
    arrowSize: 95,
    hasDogleg: true,
    doglegLength: 200,
    landingGap: 65,
    textHeight: 160,
    textStyleId: 'txt_standard',
    textColor: 'BYLAYER',
    leaderColor: 'BYLAYER',
    contentType: 'mtext',
    textAttachment: 'underline_top',
    textAlign: 'auto',
    lineSpacingFactor: 1.22,
    frameStyle: 'none',
    boxed: false,
    backgroundMask: false,
    annotative: true,
    maxPoints: 2,
    defaultText: 'FINISH NOTE',
  },
  {
    id: 'ml_spline_note',
    name: 'Spline Underline',
    leaderType: 'spline',
    hasArrowhead: true,
    arrowStyle: 'closed',
    arrowSize: 120,
    hasDogleg: true,
    doglegLength: 200,
    landingGap: 60,
    textHeight: 170,
    textStyleId: 'txt_standard',
    textColor: 'BYLAYER',
    leaderColor: 'BYLAYER',
    contentType: 'mtext',
    textAttachment: 'underline_bottom',
    textAlign: 'auto',
    lineSpacingFactor: 1.25,
    frameStyle: 'none',
    boxed: false,
    backgroundMask: false,
    annotative: false,
    maxPoints: 3,
    defaultText: 'CURVED LEADER NOTE',
  },
  {
    id: 'ml_detail_bubble',
    name: 'Detail Bubble',
    leaderType: 'straight',
    hasArrowhead: true,
    arrowStyle: 'closed',
    arrowSize: 120,
    hasDogleg: true,
    doglegLength: 200,
    landingGap: 0,
    textHeight: 160,
    textStyleId: 'txt_tech',
    textColor: 'BYLAYER',
    leaderColor: 'BYLAYER',
    contentType: 'block',
    tagShape: 'circle',
    tagSize: 190,
    textAttachment: 'middle',
    textAlign: 'center',
    frameStyle: 'none',
    boxed: false,
    backgroundMask: true,
    annotative: false,
    maxPoints: 2,
    defaultText: 'A1',
  },
];

export const DEFAULT_ANNO_SCALES: Array<{ name: string; ratio: number }> = [
  { name: '1:1', ratio: 1 },
  { name: '1:2', ratio: 2 },
  { name: '1:5', ratio: 5 },
  { name: '1:10', ratio: 10 },
  { name: '1:20', ratio: 20 },
  { name: '1:50', ratio: 50 },
  { name: '1:100', ratio: 100 },
  { name: '1:200', ratio: 200 },
  { name: '1:500', ratio: 500 },
];

export const UNIVERSAL_BLOCK_CATEGORIES: readonly BlockCategory[] = [
  'Architectural',
  'Structural',
  'Annotation',
  'Electrical',
  'Mechanical',
  'Civil',
  'General',
];

function blkLine(
  id: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  linetype: 'Continuous' | 'Dashed' | 'Center' = 'Continuous',
  lineweight = 0.18
): CadEntity {
  return {
    id,
    type: 'line',
    layerId: '0',
    color: 'BYLAYER',
    linetype,
    lineweight,
    transparency: 0,
    p1: { x: x1, y: y1 },
    p2: { x: x2, y: y2 },
  };
}

function blkRect(
  id: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  linetype: 'Continuous' | 'Dashed' | 'Center' = 'Continuous',
  lineweight = 0.25
): CadEntity {
  return {
    id,
    type: 'rect',
    layerId: '0',
    color: 'BYLAYER',
    linetype,
    lineweight,
    transparency: 0,
    p1: { x: x1, y: y1 },
    p2: { x: x2, y: y2 },
  };
}

function blkCircle(
  id: string,
  cx: number,
  cy: number,
  radius: number,
  linetype: 'Continuous' | 'Dashed' | 'Center' = 'Continuous',
  lineweight = 0.25
): CadEntity {
  return {
    id,
    type: 'circle',
    layerId: '0',
    color: 'BYLAYER',
    linetype,
    lineweight,
    transparency: 0,
    center: { x: cx, y: cy },
    radius,
  };
}

function blkArc(
  id: string,
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number,
  linetype: 'Continuous' | 'Dashed' | 'Center' = 'Continuous',
  lineweight = 0.13
): CadEntity {
  return {
    id,
    type: 'arc',
    layerId: '0',
    color: 'BYLAYER',
    linetype,
    lineweight,
    transparency: 0,
    center: { x: cx, y: cy },
    radius,
    startAngle,
    endAngle,
  };
}

function blkPolyline(
  id: string,
  points: Array<{ x: number; y: number }>,
  closed = true,
  linetype: 'Continuous' | 'Dashed' | 'Center' = 'Continuous',
  lineweight = 0.25
): CadEntity {
  return {
    id,
    type: 'polyline',
    layerId: '0',
    color: 'BYLAYER',
    linetype,
    lineweight,
    transparency: 0,
    points,
    closed,
  };
}

function blkText(
  id: string,
  x: number,
  y: number,
  text: string,
  height = 120,
  align: 'left' | 'center' | 'right' = 'center'
): CadEntity {
  return {
    id,
    type: 'text',
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'Continuous',
    lineweight: 0.18,
    transparency: 0,
    position: { x, y },
    text,
    height,
    rotation: 0,
    align,
    styleId: 'txt_standard',
  };
}

export function createUniversalPresetBlocks(): Record<string, BlockDefinition> {
  return {
    DOOR_900: {
      name: 'DOOR_900',
      category: 'Architectural',
      isUniversalPreset: true,
      basePoint: { x: 0, y: 0 },
      description: 'Standard 900mm architectural swing door',
      attributes: [{ tag: 'DOOR_NO', prompt: 'Door Tag', defaultValue: 'D1' }],
      entities: [
        blkRect('blk_door_leaf', 0, 0, 45, 900, 'Continuous', 0.25),
        blkArc('blk_door_swing', 0, 0, 900, 0, Math.PI / 2, 'Dashed', 0.13),
      ],
    },
    DOOR_DOUBLE_1800: {
      name: 'DOOR_DOUBLE_1800',
      category: 'Architectural',
      isUniversalPreset: true,
      basePoint: { x: 0, y: 0 },
      description: '1800mm double-leaf architectural swing door',
      attributes: [{ tag: 'DOOR_NO', prompt: 'Door Tag', defaultValue: 'D2' }],
      entities: [
        blkRect('blk_dd_leaf_l', 0, 0, 45, 900, 'Continuous', 0.25),
        blkArc('blk_dd_swing_l', 0, 0, 900, 0, Math.PI / 2, 'Dashed', 0.13),
        blkRect('blk_dd_leaf_r', 1755, 0, 1800, 900, 'Continuous', 0.25),
        blkArc('blk_dd_swing_r', 1800, 0, 900, Math.PI / 2, Math.PI, 'Dashed', 0.13),
      ],
    },
    WINDOW_1500: {
      name: 'WINDOW_1500',
      category: 'Architectural',
      isUniversalPreset: true,
      basePoint: { x: 0, y: 0 },
      description: '1500mm double-glazed window assembly',
      entities: [
        blkRect('blk_win_frame', 0, -100, 1500, 100, 'Continuous', 0.25),
        blkLine('blk_win_glaze1', 0, -25, 1500, -25, 'Continuous', 0.18),
        blkLine('blk_win_glaze2', 0, 25, 1500, 25, 'Continuous', 0.18),
      ],
    },
    DESK_WORKSTATION: {
      name: 'DESK_WORKSTATION',
      category: 'Architectural',
      isUniversalPreset: true,
      basePoint: { x: 0, y: 0 },
      description: '1600x800mm engineering desk and chair',
      entities: [
        blkRect('blk_desk_top', 0, 0, 1600, 800, 'Continuous', 0.18),
        blkCircle('blk_chair', 800, -320, 260, 'Continuous', 0.18),
      ],
    },
    WC_TOILET: {
      name: 'WC_TOILET',
      category: 'Architectural',
      isUniversalPreset: true,
      basePoint: { x: 0, y: 0 },
      description: 'Architectural WC / water closet plan fixture',
      entities: [
        blkRect('blk_wc_tank', -210, 0, 210, 190, 'Continuous', 0.25),
        blkPolyline(
          'blk_wc_bowl',
          [
            { x: -165, y: 190 },
            { x: 165, y: 190 },
            { x: 190, y: 420 },
            { x: 140, y: 630 },
            { x: 0, y: 700 },
            { x: -140, y: 630 },
            { x: -190, y: 420 },
          ],
          true,
          'Continuous',
          0.25
        ),
        blkCircle('blk_wc_seat', 0, 440, 120, 'Dashed', 0.13),
      ],
    },
    BASIN_SINK: {
      name: 'BASIN_SINK',
      category: 'Architectural',
      isUniversalPreset: true,
      basePoint: { x: 0, y: 0 },
      description: '550x420mm washbasin / vanity sink plan symbol',
      entities: [
        blkRect('blk_sink_outer', -275, 0, 275, 420, 'Continuous', 0.25),
        blkRect('blk_sink_bowl', -220, 75, 220, 365, 'Continuous', 0.18),
        blkCircle('blk_sink_drain', 0, 195, 28, 'Continuous', 0.18),
        blkLine('blk_sink_tap', 0, 35, 0, 115, 'Continuous', 0.25),
      ],
    },
    STAIR_ARROW: {
      name: 'STAIR_ARROW',
      category: 'Architectural',
      isUniversalPreset: true,
      basePoint: { x: 0, y: 0 },
      description: 'Staircase direction & UP run indicator',
      attributes: [{ tag: 'DIR', prompt: 'Direction', defaultValue: 'UP' }],
      entities: [
        blkCircle('blk_st_dot', 0, 0, 50, 'Continuous', 0.25),
        blkLine('blk_st_shaft', 0, 0, 1200, 0, 'Continuous', 0.25),
        blkPolyline(
          'blk_st_head',
          [
            { x: 1200, y: 0 },
            { x: 960, y: 120 },
            { x: 960, y: -120 },
          ],
          true,
          'Continuous',
          0.25
        ),
        blkText('blk_st_lbl', 520, 80, 'UP', 140, 'center'),
      ],
    },
    COLUMN_400: {
      name: 'COLUMN_400',
      category: 'Structural',
      isUniversalPreset: true,
      basePoint: { x: 0, y: 0 },
      description: '400x400mm reinforced concrete structural column',
      entities: [
        blkRect('blk_col_rect', -200, -200, 200, 200, 'Continuous', 0.35),
        blkLine('blk_col_x1', -200, -200, 200, 200, 'Continuous', 0.13),
        blkLine('blk_col_x2', -200, 200, 200, -200, 'Continuous', 0.13),
      ],
    },
    STEEL_BEAM_I: {
      name: 'STEEL_BEAM_I',
      category: 'Structural',
      isUniversalPreset: true,
      basePoint: { x: 0, y: 0 },
      description: 'Standard 300x150mm structural I-beam section',
      entities: [
        blkPolyline(
          'blk_ibeam_prof',
          [
            { x: -75, y: 150 },
            { x: 75, y: 150 },
            { x: 75, y: 125 },
            { x: 10, y: 125 },
            { x: 10, y: -125 },
            { x: 75, y: -125 },
            { x: 75, y: -150 },
            { x: -75, y: -150 },
            { x: -75, y: -125 },
            { x: -10, y: -125 },
            { x: -10, y: 125 },
            { x: -75, y: 125 },
          ],
          true,
          'Continuous',
          0.35
        ),
        blkLine('blk_ibeam_clv', 0, -180, 0, 180, 'Center', 0.13),
        blkLine('blk_ibeam_clh', -105, 0, 105, 0, 'Center', 0.13),
      ],
    },
    GRID_BUBBLE: {
      name: 'GRID_BUBBLE',
      category: 'Structural',
      isUniversalPreset: true,
      basePoint: { x: 0, y: 0 },
      description: 'Structural axis grid bubble marker (Ø700)',
      attributes: [{ tag: 'GRID_ID', prompt: 'Grid Axis Label', defaultValue: 'A' }],
      entities: [
        blkCircle('blk_gb_ring', 0, 0, 350, 'Continuous', 0.25),
        blkCircle('blk_gb_inner', 0, 0, 310, 'Continuous', 0.13),
      ],
    },
    NORTH_ARROW: {
      name: 'NORTH_ARROW',
      category: 'Annotation',
      isUniversalPreset: true,
      basePoint: { x: 0, y: 0 },
      description: 'Surveyor North Compass Symbol',
      entities: [
        blkCircle('blk_na_circ', 0, 0, 400, 'Continuous', 0.25),
        blkPolyline(
          'blk_na_tri',
          [
            { x: 0, y: 550 },
            { x: -160, y: -250 },
            { x: 0, y: -120 },
            { x: 160, y: -250 },
          ],
          true,
          'Continuous',
          0.35
        ),
      ],
    },
    DETAIL_CALLOUT: {
      name: 'DETAIL_CALLOUT',
      category: 'Annotation',
      isUniversalPreset: true,
      basePoint: { x: 0, y: 0 },
      description: 'Detail callout split-circle tag with number and sheet',
      attributes: [
        { tag: 'DETAIL_NO', prompt: 'Detail No.', defaultValue: '1' },
        { tag: 'SHEET', prompt: 'Sheet Ref', defaultValue: 'A-501' },
      ],
      entities: [
        blkCircle('blk_det_c', 0, 0, 320, 'Continuous', 0.25),
        blkLine('blk_det_div', -320, 0, 320, 0, 'Continuous', 0.18),
      ],
    },
    SECTION_MARKER: {
      name: 'SECTION_MARKER',
      category: 'Annotation',
      isUniversalPreset: true,
      basePoint: { x: 0, y: 0 },
      description: 'Architectural section cut arrow & tag bubble',
      attributes: [
        { tag: 'SEC_ID', prompt: 'Section Mark', defaultValue: 'A' },
        { tag: 'SHEET', prompt: 'Sheet Ref', defaultValue: 'A-301' },
      ],
      entities: [
        blkCircle('blk_sec_c', 0, 0, 300, 'Continuous', 0.25),
        blkLine('blk_sec_div', -300, 0, 300, 0, 'Continuous', 0.18),
        blkPolyline(
          'blk_sec_arr',
          [
            { x: 0, y: 460 },
            { x: -300, y: 0 },
            { x: 300, y: 0 },
          ],
          true,
          'Continuous',
          0.3
        ),
      ],
    },
    ELEVATION_MARKER: {
      name: 'ELEVATION_MARKER',
      category: 'Annotation',
      isUniversalPreset: true,
      basePoint: { x: 0, y: 0 },
      description: 'Interior/exterior elevation directional tag',
      attributes: [
        { tag: 'ELEV', prompt: 'Elevation No.', defaultValue: '1' },
        { tag: 'SHEET', prompt: 'Sheet Ref', defaultValue: 'A-201' },
      ],
      entities: [
        blkCircle('blk_elv_c', 0, 0, 260, 'Continuous', 0.25),
        blkPolyline(
          'blk_elv_ptr',
          [
            { x: 0, y: 400 },
            { x: -240, y: 100 },
            { x: 240, y: 100 },
          ],
          true,
          'Continuous',
          0.25
        ),
      ],
    },
    DATUM_TRIANGLE: {
      name: 'DATUM_TRIANGLE',
      category: 'Annotation',
      isUniversalPreset: true,
      basePoint: { x: 0, y: 0 },
      description: 'Elevation level datum triangle & target bar',
      attributes: [{ tag: 'LEVEL', prompt: 'Datum Elevation', defaultValue: '+0.000m' }],
      entities: [
        blkPolyline(
          'blk_dat_tri',
          [
            { x: 0, y: 0 },
            { x: -160, y: 240 },
            { x: 160, y: 240 },
          ],
          true,
          'Continuous',
          0.25
        ),
        blkLine('blk_dat_bar', -200, 0, 700, 0, 'Continuous', 0.18),
      ],
    },
    REVISION_TRIANGLE: {
      name: 'REVISION_TRIANGLE',
      category: 'Annotation',
      isUniversalPreset: true,
      basePoint: { x: 0, y: 0 },
      description: 'Drawing revision delta triangle tag',
      attributes: [{ tag: 'REV', prompt: 'Revision', defaultValue: 'R1' }],
      entities: [
        blkPolyline(
          'blk_rev_tri',
          [
            { x: 0, y: 260 },
            { x: -225, y: -130 },
            { x: 225, y: -130 },
          ],
          true,
          'Continuous',
          0.25
        ),
      ],
    },
    GRAPHIC_SCALE_BAR: {
      name: 'GRAPHIC_SCALE_BAR',
      category: 'Annotation',
      isUniversalPreset: true,
      basePoint: { x: 0, y: 0 },
      description: 'Metric 0–1000–2000mm graphic scale bar',
      entities: [
        blkRect('blk_gs_outer', 0, 0, 2000, 120, 'Continuous', 0.25),
        blkLine('blk_gs_m1', 500, 0, 500, 120, 'Continuous', 0.18),
        blkLine('blk_gs_m2', 1000, 0, 1000, 120, 'Continuous', 0.18),
        blkLine('blk_gs_mid', 0, 60, 2000, 60, 'Continuous', 0.13),
        blkText('blk_gs_0', 0, 175, '0', 110, 'center'),
        blkText('blk_gs_1', 1000, 175, '1000', 110, 'center'),
        blkText('blk_gs_2', 2000, 175, '2000mm', 110, 'center'),
      ],
    },
    ELEC_OUTLET_DUPLEX: {
      name: 'ELEC_OUTLET_DUPLEX',
      category: 'Electrical',
      isUniversalPreset: true,
      basePoint: { x: 0, y: 0 },
      description: 'Duplex power outlet receptacle symbol',
      entities: [
        blkCircle('blk_eo_c', 0, 0, 150, 'Continuous', 0.25),
        blkLine('blk_eo_p1', -65, -180, -65, 180, 'Continuous', 0.18),
        blkLine('blk_eo_p2', 65, -180, 65, 180, 'Continuous', 0.18),
      ],
    },
    ELEC_SWITCH_1G: {
      name: 'ELEC_SWITCH_1G',
      category: 'Electrical',
      isUniversalPreset: true,
      basePoint: { x: 0, y: 0 },
      description: 'Single-pole lighting switch symbol',
      entities: [
        blkCircle('blk_sw_c', 0, 0, 90, 'Continuous', 0.25),
        blkLine('blk_sw_arm', 45, 78, 220, 280, 'Continuous', 0.25),
        blkLine('blk_sw_tip', 220, 280, 300, 235, 'Continuous', 0.25),
      ],
    },
    ELEC_CEILING_LIGHT: {
      name: 'ELEC_CEILING_LIGHT',
      category: 'Electrical',
      isUniversalPreset: true,
      basePoint: { x: 0, y: 0 },
      description: 'Recessed ceiling luminaire Ø400mm fixture',
      entities: [
        blkCircle('blk_cl_c', 0, 0, 200, 'Continuous', 0.25),
        blkLine('blk_cl_x1', -141, -141, 141, 141, 'Continuous', 0.18),
        blkLine('blk_cl_x2', -141, 141, 141, -141, 'Continuous', 0.18),
      ],
    },
    VALVE_GATE: {
      name: 'VALVE_GATE',
      category: 'Electrical',
      isUniversalPreset: true,
      basePoint: { x: 0, y: 0 },
      description: 'MEP inline gate valve bowtie symbol',
      entities: [
        blkPolyline(
          'blk_vg_body',
          [
            { x: -180, y: 120 },
            { x: -180, y: -120 },
            { x: 180, y: 120 },
            { x: 180, y: -120 },
          ],
          true,
          'Continuous',
          0.25
        ),
        blkLine('blk_vg_stem', 0, 0, 0, 170, 'Continuous', 0.25),
        blkLine('blk_vg_wheel', -90, 170, 90, 170, 'Continuous', 0.25),
      ],
    },
    PUMP_CENTRIFUGAL: {
      name: 'PUMP_CENTRIFUGAL',
      category: 'Electrical',
      isUniversalPreset: true,
      basePoint: { x: 0, y: 0 },
      description: 'MEP centrifugal pump symbol',
      entities: [
        blkCircle('blk_pmp_c', 0, 0, 220, 'Continuous', 0.25),
        blkPolyline(
          'blk_pmp_tri',
          [
            { x: 220, y: 0 },
            { x: -110, y: 190 },
            { x: -110, y: -190 },
          ],
          true,
          'Continuous',
          0.25
        ),
      ],
    },
    HEX_BOLT_M16: {
      name: 'HEX_BOLT_M16',
      category: 'Mechanical',
      isUniversalPreset: true,
      basePoint: { x: 0, y: 0 },
      description: 'M16 hexagon bolt head top-view symbol',
      entities: [
        blkPolyline(
          'blk_hb_hex',
          [
            { x: 24, y: 0 },
            { x: 12, y: 20.78 },
            { x: -12, y: 20.78 },
            { x: -24, y: 0 },
            { x: -12, y: -20.78 },
            { x: 12, y: -20.78 },
          ],
          true,
          'Continuous',
          0.25
        ),
        blkCircle('blk_hb_chamf', 0, 0, 20.5, 'Continuous', 0.13),
        blkCircle('blk_hb_shank', 0, 0, 8, 'Dashed', 0.13),
      ],
    },
    WELD_SYMBOL_FILLET: {
      name: 'WELD_SYMBOL_FILLET',
      category: 'Mechanical',
      isUniversalPreset: true,
      basePoint: { x: 0, y: 0 },
      description: 'AWS/ISO fillet weld reference symbol',
      entities: [
        blkLine('blk_wld_ref', 0, 0, 420, 0, 'Continuous', 0.25),
        blkLine('blk_wld_tail1', 420, 0, 520, 100, 'Continuous', 0.18),
        blkLine('blk_wld_tail2', 420, 0, 520, -100, 'Continuous', 0.18),
        blkPolyline(
          'blk_wld_tri',
          [
            { x: 120, y: 0 },
            { x: 120, y: -130 },
            { x: 250, y: 0 },
          ],
          true,
          'Continuous',
          0.25
        ),
      ],
    },
    CENTER_CROSS: {
      name: 'CENTER_CROSS',
      category: 'Mechanical',
      isUniversalPreset: true,
      basePoint: { x: 0, y: 0 },
      description: 'Precision datum crosshair & target circle',
      entities: [
        blkCircle('blk_cc_c', 0, 0, 120, 'Continuous', 0.18),
        blkLine('blk_cc_h', -220, 0, 220, 0, 'Center', 0.13),
        blkLine('blk_cc_v', 0, -220, 0, 220, 'Center', 0.13),
      ],
    },
    BENCHMARK_BM: {
      name: 'BENCHMARK_BM',
      category: 'Civil',
      isUniversalPreset: true,
      basePoint: { x: 0, y: 0 },
      description: 'Survey control benchmark / monument target',
      attributes: [{ tag: 'EL', prompt: 'Benchmark Elevation', defaultValue: 'BM 100.00' }],
      entities: [
        blkCircle('blk_bm_c', 0, 0, 240, 'Continuous', 0.25),
        blkLine('blk_bm_h', -340, 0, 340, 0, 'Continuous', 0.18),
        blkLine('blk_bm_v', 0, -340, 0, 340, 'Continuous', 0.18),
        blkPolyline(
          'blk_bm_q1',
          [
            { x: 0, y: 0 },
            { x: 240, y: 0 },
            { x: 0, y: 240 },
          ],
          true,
          'Continuous',
          0.25
        ),
      ],
    },
    TREE_CANOPY: {
      name: 'TREE_CANOPY',
      category: 'Civil',
      isUniversalPreset: true,
      basePoint: { x: 0, y: 0 },
      description: 'Site & landscape tree canopy symbol (Ø2400mm)',
      entities: [
        blkCircle('blk_tr_trunk', 0, 0, 160, 'Continuous', 0.3),
        blkPolyline(
          'blk_tr_canopy',
          [
            { x: 1200, y: 0 },
            { x: 1080, y: 520 },
            { x: 740, y: 920 },
            { x: 260, y: 1170 },
            { x: -320, y: 1150 },
            { x: -820, y: 860 },
            { x: -1140, y: 380 },
            { x: -1160, y: -240 },
            { x: -880, y: -790 },
            { x: -380, y: -1120 },
            { x: 240, y: -1160 },
            { x: 790, y: -880 },
            { x: 1120, y: -420 },
          ],
          true,
          'Continuous',
          0.25
        ),
      ],
    },
  };
}

export function createDefaultBlocks(): Record<string, BlockDefinition> {
  return createUniversalPresetBlocks();
}

export function installUniversalPresetBlocks(
  doc: DrawingDocument,
  overwrite = false
): {
  nextDoc: DrawingDocument;
  addedCount: number;
  updatedCount: number;
} {
  const presets = createUniversalPresetBlocks();
  const nextBlocks: Record<string, BlockDefinition> = { ...(doc.blocks || {}) };
  let addedCount = 0;
  let updatedCount = 0;

  for (const [name, preset] of Object.entries(presets)) {
    const existing = nextBlocks[name];
    if (!existing) {
      nextBlocks[name] = preset;
      addedCount += 1;
    } else if (overwrite) {
      nextBlocks[name] = preset;
      updatedCount += 1;
    } else if (!existing.isUniversalPreset || !existing.category) {
      nextBlocks[name] = {
        ...existing,
        category: existing.category || preset.category,
        isUniversalPreset: true,
      };
      updatedCount += 1;
    }
  }

  return {
    nextDoc: {
      ...doc,
      blocks: nextBlocks,
    },
    addedCount,
    updatedCount,
  };
}

export function createDefaultLayers(): Layer[] {
  return [
    {
      id: '0',
      name: '0',
      color: '#ffffff',
      linetype: 'Continuous',
      lineweight: 0.25,
      transparency: 0,
      visible: true,
      frozen: false,
      locked: false,
      plot: true,
      description: 'Default base layer',
    },
    {
      id: 'A-WALL',
      name: 'A-WALL',
      color: '#facc15',
      linetype: 'Continuous',
      lineweight: 0.5,
      transparency: 0,
      visible: true,
      frozen: false,
      locked: false,
      plot: true,
      description: 'Architectural structural & partition walls',
    },
    {
      id: 'A-DOOR',
      name: 'A-DOOR',
      color: '#fb923c',
      linetype: 'Continuous',
      lineweight: 0.25,
      transparency: 0,
      visible: true,
      frozen: false,
      locked: false,
      plot: true,
      description: 'Doors and swings',
    },
    {
      id: 'A-WIND',
      name: 'A-WIND',
      color: '#38bdf8',
      linetype: 'Continuous',
      lineweight: 0.25,
      transparency: 0,
      visible: true,
      frozen: false,
      locked: false,
      plot: true,
      description: 'Windows and glazing',
    },
    {
      id: 'A-FURN',
      name: 'A-FURN',
      color: '#a78bfa',
      linetype: 'Continuous',
      lineweight: 0.18,
      transparency: 0,
      visible: true,
      frozen: false,
      locked: false,
      plot: true,
      description: 'Furniture & equipment',
    },
    {
      id: 'S-COLS',
      name: 'S-COLS',
      color: '#ef4444',
      linetype: 'Continuous',
      lineweight: 0.35,
      transparency: 0,
      visible: true,
      frozen: false,
      locked: false,
      plot: true,
      description: 'Structural columns & piers',
    },
    {
      id: 'A-GRID',
      name: 'A-GRID',
      color: '#64748b',
      linetype: 'Center',
      lineweight: 0.13,
      transparency: 20,
      visible: true,
      frozen: false,
      locked: false,
      plot: true,
      description: 'Structural axis gridlines',
    },
    {
      id: 'A-ANNO-DIMS',
      name: 'A-ANNO-DIMS',
      color: '#22d3ee',
      linetype: 'Continuous',
      lineweight: 0.18,
      transparency: 0,
      visible: true,
      frozen: false,
      locked: false,
      plot: true,
      description: 'Dimensions & callouts',
    },
    {
      id: 'A-ANNO-TEXT',
      name: 'A-ANNO-TEXT',
      color: '#4ade80',
      linetype: 'Continuous',
      lineweight: 0.18,
      transparency: 0,
      visible: true,
      frozen: false,
      locked: false,
      plot: true,
      description: 'Room labels & notes',
    },
  ];
}

export function createDefaultLayouts(drawingTitle = 'GROUND FLOOR BUILDING PLAN'): LayoutTab[] {
  return [
    {
      id: 'model',
      name: 'Model',
      isModel: true,
      paperSize: 'A3',
      orientation: 'landscape',
      titleBlock: {
        projectTitle: 'CAD MASTER ENGINEERING SUITE',
        drawingTitle,
        drawingNo: 'A-101',
        revision: 'R0',
        scaleLabel: '1:100',
        drawnBy: 'CAD MASTER',
        checkedBy: 'CHIEF ENG.',
        date: '2026-11-30',
      },
      viewports: [],
    },
    {
      id: 'layout1',
      name: 'Layout1',
      isModel: false,
      paperSize: 'A3',
      orientation: 'landscape',
      titleBlock: {
        projectTitle: 'CAD MASTER ENGINEERING SUITE',
        drawingTitle,
        drawingNo: 'A-101',
        revision: 'R0',
        scaleLabel: '1:50 @ A3',
        drawnBy: 'CAD MASTER',
        checkedBy: 'CHIEF ENG.',
        date: '2026-11-30',
      },
      viewports: [
        {
          id: 'vp_main_1',
          x: 20,
          y: 20,
          width: 380,
          height: 225,
          modelCenter: { x: 6000, y: 4000 },
          modelScale: 0.02,
        },
      ],
    },
    {
      id: 'layout2',
      name: 'Layout2',
      isModel: false,
      paperSize: 'A4',
      orientation: 'portrait',
      titleBlock: {
        projectTitle: 'CAD MASTER ENGINEERING SUITE',
        drawingTitle: `${drawingTitle} — DETAIL`,
        drawingNo: 'A-102',
        revision: 'R0',
        scaleLabel: '1:25 @ A4',
        drawnBy: 'CAD MASTER',
        checkedBy: 'CHIEF ENG.',
        date: '2026-11-30',
      },
      viewports: [
        {
          id: 'vp_detail_1',
          x: 15,
          y: 18,
          width: 180,
          height: 215,
          modelCenter: { x: 3000, y: 5500 },
          modelScale: 0.025,
        },
      ],
    },
  ];
}

export function createBuildingPlanDocument(): DrawingDocument {
  const entities: CadEntity[] = [
    // Structural Gridlines
    { id: 'grid_x1', type: 'line', layerId: 'A-GRID', color: 'BYLAYER', linetype: 'BYLAYER', lineweight: -1, transparency: 0, p1: { x: 0, y: -1400 }, p2: { x: 0, y: 9400 } },
    { id: 'grid_x2', type: 'line', layerId: 'A-GRID', color: 'BYLAYER', linetype: 'BYLAYER', lineweight: -1, transparency: 0, p1: { x: 6000, y: -1400 }, p2: { x: 6000, y: 9400 } },
    { id: 'grid_x3', type: 'line', layerId: 'A-GRID', color: 'BYLAYER', linetype: 'BYLAYER', lineweight: -1, transparency: 0, p1: { x: 12000, y: -1400 }, p2: { x: 12000, y: 9400 } },
    { id: 'grid_y1', type: 'line', layerId: 'A-GRID', color: 'BYLAYER', linetype: 'BYLAYER', lineweight: -1, transparency: 0, p1: { x: -1400, y: 0 }, p2: { x: 13400, y: 0 } },
    { id: 'grid_y2', type: 'line', layerId: 'A-GRID', color: 'BYLAYER', linetype: 'BYLAYER', lineweight: -1, transparency: 0, p1: { x: -1400, y: 4500 }, p2: { x: 13400, y: 4500 } },
    { id: 'grid_y3', type: 'line', layerId: 'A-GRID', color: 'BYLAYER', linetype: 'BYLAYER', lineweight: -1, transparency: 0, p1: { x: -1400, y: 8000 }, p2: { x: 13400, y: 8000 } },

    // Grid Bubbles
    { id: 'gb_1', type: 'circle', layerId: 'A-GRID', color: 'BYLAYER', linetype: 'Continuous', lineweight: 0.18, transparency: 0, center: { x: 0, y: 9750 }, radius: 350 },
    { id: 'gb_1_t', type: 'text', layerId: 'A-ANNO-TEXT', color: 'BYLAYER', linetype: 'Continuous', lineweight: -1, transparency: 0, position: { x: 0, y: 9660 }, text: '1', height: 240, rotation: 0, align: 'center', styleId: 'txt_standard' },
    { id: 'gb_2', type: 'circle', layerId: 'A-GRID', color: 'BYLAYER', linetype: 'Continuous', lineweight: 0.18, transparency: 0, center: { x: 6000, y: 9750 }, radius: 350 },
    { id: 'gb_2_t', type: 'text', layerId: 'A-ANNO-TEXT', color: 'BYLAYER', linetype: 'Continuous', lineweight: -1, transparency: 0, position: { x: 6000, y: 9660 }, text: '2', height: 240, rotation: 0, align: 'center', styleId: 'txt_standard' },
    { id: 'gb_3', type: 'circle', layerId: 'A-GRID', color: 'BYLAYER', linetype: 'Continuous', lineweight: 0.18, transparency: 0, center: { x: 12000, y: 9750 }, radius: 350 },
    { id: 'gb_3_t', type: 'text', layerId: 'A-ANNO-TEXT', color: 'BYLAYER', linetype: 'Continuous', lineweight: -1, transparency: 0, position: { x: 12000, y: 9660 }, text: '3', height: 240, rotation: 0, align: 'center', styleId: 'txt_standard' },

    // Exterior Structural Walls (MLine perimeter)
    {
      id: 'wall_ext',
      type: 'mline',
      layerId: 'A-WALL',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      points: [
        { x: 0, y: 0 },
        { x: 12000, y: 0 },
        { x: 12000, y: 8000 },
        { x: 0, y: 8000 },
      ],
      offset: 250,
      closed: true,
    },

    // Interior Partitions
    {
      id: 'wall_int_v1',
      type: 'mline',
      layerId: 'A-WALL',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      points: [
        { x: 6000, y: 4500 },
        { x: 6000, y: 7875 },
      ],
      offset: 150,
      closed: false,
    },
    {
      id: 'wall_int_h1',
      type: 'mline',
      layerId: 'A-WALL',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      points: [
        { x: 125, y: 4500 },
        { x: 4600, y: 4500 },
      ],
      offset: 150,
      closed: false,
    },
    {
      id: 'wall_int_h2',
      type: 'mline',
      layerId: 'A-WALL',
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      points: [
        { x: 6000, y: 4500 },
        { x: 9600, y: 4500 },
      ],
      offset: 150,
      closed: false,
    },

    // Hatch Pattern in Utility / Core Bay
    {
      id: 'hatch_core',
      type: 'hatch',
      layerId: 'A-WALL',
      color: '#475569',
      linetype: 'Continuous',
      lineweight: 0.13,
      transparency: 35,
      boundary: [
        { x: 9800, y: 4575 },
        { x: 11875, y: 4575 },
        { x: 11875, y: 7875 },
        { x: 9800, y: 7875 },
      ],
      pattern: 'ANSI31',
      scale: 250,
      angle: 45,
    },

    // Structural Columns
    { id: 'col_1', type: 'blockref', layerId: 'S-COLS', color: 'BYLAYER', linetype: 'BYLAYER', lineweight: -1, transparency: 0, blockName: 'COLUMN_400', position: { x: 0, y: 0 }, scaleX: 1, scaleY: 1, rotation: 0 },
    { id: 'col_2', type: 'blockref', layerId: 'S-COLS', color: 'BYLAYER', linetype: 'BYLAYER', lineweight: -1, transparency: 0, blockName: 'COLUMN_400', position: { x: 6000, y: 0 }, scaleX: 1, scaleY: 1, rotation: 0 },
    { id: 'col_3', type: 'blockref', layerId: 'S-COLS', color: 'BYLAYER', linetype: 'BYLAYER', lineweight: -1, transparency: 0, blockName: 'COLUMN_400', position: { x: 12000, y: 0 }, scaleX: 1, scaleY: 1, rotation: 0 },
    { id: 'col_4', type: 'blockref', layerId: 'S-COLS', color: 'BYLAYER', linetype: 'BYLAYER', lineweight: -1, transparency: 0, blockName: 'COLUMN_400', position: { x: 0, y: 4500 }, scaleX: 1, scaleY: 1, rotation: 0 },
    { id: 'col_5', type: 'blockref', layerId: 'S-COLS', color: 'BYLAYER', linetype: 'BYLAYER', lineweight: -1, transparency: 0, blockName: 'COLUMN_400', position: { x: 6000, y: 4500 }, scaleX: 1, scaleY: 1, rotation: 0 },
    { id: 'col_6', type: 'blockref', layerId: 'S-COLS', color: 'BYLAYER', linetype: 'BYLAYER', lineweight: -1, transparency: 0, blockName: 'COLUMN_400', position: { x: 12000, y: 4500 }, scaleX: 1, scaleY: 1, rotation: 0 },
    { id: 'col_7', type: 'blockref', layerId: 'S-COLS', color: 'BYLAYER', linetype: 'BYLAYER', lineweight: -1, transparency: 0, blockName: 'COLUMN_400', position: { x: 0, y: 8000 }, scaleX: 1, scaleY: 1, rotation: 0 },
    { id: 'col_8', type: 'blockref', layerId: 'S-COLS', color: 'BYLAYER', linetype: 'BYLAYER', lineweight: -1, transparency: 0, blockName: 'COLUMN_400', position: { x: 6000, y: 8000 }, scaleX: 1, scaleY: 1, rotation: 0 },
    { id: 'col_9', type: 'blockref', layerId: 'S-COLS', color: 'BYLAYER', linetype: 'BYLAYER', lineweight: -1, transparency: 0, blockName: 'COLUMN_400', position: { x: 12000, y: 8000 }, scaleX: 1, scaleY: 1, rotation: 0 },

    // Doors & Windows
    { id: 'door_main', type: 'blockref', layerId: 'A-DOOR', color: 'BYLAYER', linetype: 'BYLAYER', lineweight: -1, transparency: 0, blockName: 'DOOR_900', position: { x: 4700, y: 4500 }, scaleX: 1, scaleY: 1, rotation: 0 },
    { id: 'door_entry', type: 'blockref', layerId: 'A-DOOR', color: 'BYLAYER', linetype: 'BYLAYER', lineweight: -1, transparency: 0, blockName: 'DOOR_900', position: { x: 2500, y: 0 }, scaleX: 1, scaleY: 1, rotation: 0 },
    { id: 'win_south1', type: 'blockref', layerId: 'A-WIND', color: 'BYLAYER', linetype: 'BYLAYER', lineweight: -1, transparency: 0, blockName: 'WINDOW_1500', position: { x: 7500, y: 0 }, scaleX: 1, scaleY: 1, rotation: 0 },
    { id: 'win_north1', type: 'blockref', layerId: 'A-WIND', color: 'BYLAYER', linetype: 'BYLAYER', lineweight: -1, transparency: 0, blockName: 'WINDOW_1500', position: { x: 2200, y: 8000 }, scaleX: 1, scaleY: 1, rotation: 0 },
    { id: 'win_north2', type: 'blockref', layerId: 'A-WIND', color: 'BYLAYER', linetype: 'BYLAYER', lineweight: -1, transparency: 0, blockName: 'WINDOW_1500', position: { x: 7300, y: 8000 }, scaleX: 1, scaleY: 1, rotation: 0 },

    // Furniture & Conference Table
    { id: 'desk_1', type: 'blockref', layerId: 'A-FURN', color: 'BYLAYER', linetype: 'BYLAYER', lineweight: -1, transparency: 0, blockName: 'DESK_WORKSTATION', position: { x: 1100, y: 6300 }, scaleX: 1, scaleY: 1, rotation: 0 },
    { id: 'desk_2', type: 'blockref', layerId: 'A-FURN', color: 'BYLAYER', linetype: 'BYLAYER', lineweight: -1, transparency: 0, blockName: 'DESK_WORKSTATION', position: { x: 6800, y: 6300 }, scaleX: 1, scaleY: 1, rotation: 0 },
    { id: 'conf_table', type: 'circle', layerId: 'A-FURN', color: 'BYLAYER', linetype: 'BYLAYER', lineweight: -1, transparency: 0, center: { x: 8600, y: 2250 }, radius: 950 },
    { id: 'north_sym', type: 'blockref', layerId: 'A-ANNO-TEXT', color: 'BYLAYER', linetype: 'BYLAYER', lineweight: -1, transparency: 0, blockName: 'NORTH_ARROW', position: { x: 14200, y: 7400 }, scaleX: 1, scaleY: 1, rotation: 0 },

    // Room Text Labels
    { id: 'lbl_studio', type: 'text', layerId: 'A-ANNO-TEXT', color: 'BYLAYER', linetype: 'Continuous', lineweight: -1, transparency: 0, position: { x: 3000, y: 6100 }, text: 'DESIGN STUDIO 01', height: 260, rotation: 0, align: 'center', styleId: 'txt_standard' },
    { id: 'lbl_office', type: 'text', layerId: 'A-ANNO-TEXT', color: 'BYLAYER', linetype: 'Continuous', lineweight: -1, transparency: 0, position: { x: 7800, y: 5600 }, text: 'DIRECTOR OFFICE', height: 240, rotation: 0, align: 'center', styleId: 'txt_standard' },
    { id: 'lbl_lobby', type: 'text', layerId: 'A-ANNO-TEXT', color: 'BYLAYER', linetype: 'Continuous', lineweight: -1, transparency: 0, position: { x: 4500, y: 2250 }, text: 'MAIN RECEPTION & LOBBY', height: 280, rotation: 0, align: 'center', styleId: 'txt_standard' },
    { id: 'lbl_core', type: 'text', layerId: 'A-ANNO-TEXT', color: 'BYLAYER', linetype: 'Continuous', lineweight: -1, transparency: 0, position: { x: 10850, y: 6200 }, text: 'CORE', height: 220, rotation: 0, align: 'center', styleId: 'txt_standard' },

    // Associative Dimensions
    {
      id: 'dim_total_w',
      type: 'dimension',
      layerId: 'A-ANNO-DIMS',
      color: 'BYLAYER',
      linetype: 'Continuous',
      lineweight: -1,
      transparency: 0,
      subtype: 'linear',
      linearAxis: 'horizontal',
      p1: { x: 0, y: 0 },
      p2: { x: 12000, y: 0 },
      textPos: { x: 6000, y: -950 },
      styleId: 'dim_iso25',
    },
    {
      id: 'dim_bay1',
      type: 'dimension',
      layerId: 'A-ANNO-DIMS',
      color: 'BYLAYER',
      linetype: 'Continuous',
      lineweight: -1,
      transparency: 0,
      subtype: 'linear',
      linearAxis: 'horizontal',
      p1: { x: 0, y: 8000 },
      p2: { x: 6000, y: 8000 },
      textPos: { x: 3000, y: 8750 },
      styleId: 'dim_iso25',
    },
    {
      id: 'dim_bay2',
      type: 'dimension',
      layerId: 'A-ANNO-DIMS',
      color: 'BYLAYER',
      linetype: 'Continuous',
      lineweight: -1,
      transparency: 0,
      subtype: 'linear',
      linearAxis: 'horizontal',
      p1: { x: 6000, y: 8000 },
      p2: { x: 12000, y: 8000 },
      textPos: { x: 9000, y: 8750 },
      styleId: 'dim_iso25',
    },
    {
      id: 'dim_total_h',
      type: 'dimension',
      layerId: 'A-ANNO-DIMS',
      color: 'BYLAYER',
      linetype: 'Continuous',
      lineweight: -1,
      transparency: 0,
      subtype: 'linear',
      linearAxis: 'vertical',
      p1: { x: 0, y: 0 },
      p2: { x: 0, y: 8000 },
      textPos: { x: -950, y: 4000 },
      styleId: 'dim_iso25',
    },
    {
      id: 'dim_conf_rad',
      type: 'dimension',
      layerId: 'A-ANNO-DIMS',
      color: 'BYLAYER',
      linetype: 'Continuous',
      lineweight: -1,
      transparency: 0,
      subtype: 'radius',
      p1: { x: 8600, y: 2250 },
      p2: { x: 9550, y: 2250 },
      textPos: { x: 10050, y: 2750 },
      styleId: 'dim_iso25',
      associativeRefs: [
        { entityId: 'conf_table', anchorRole: 'p1', gripIndex: 0 },
        { entityId: 'conf_table', anchorRole: 'p2', gripIndex: 1 },
      ],
    },
    {
      id: 'lead_wall',
      type: 'leader',
      layerId: 'A-ANNO-DIMS',
      color: 'BYLAYER',
      linetype: 'Continuous',
      lineweight: -1,
      transparency: 0,
      points: [
        { x: 12000, y: 2600 },
        { x: 13200, y: 3100 },
        { x: 14100, y: 3100 },
      ],
      text: '250mm RC SHEAR WALL',
      textHeight: 180,
      isMulti: true,
    },
  ];

  const now = new Date().toISOString();
  return {
    version: '1.0.0',
    metadata: {
      filename: 'Building_Plan.cadmaster',
      author: 'CAD MASTER Architect',
      description: 'Ground Floor Structural & Architectural Plan (Metric mm)',
      createdAt: now,
      modifiedAt: now,
      templateName: 'Architectural Floor Plan',
    },
    entities,
    layers: createDefaultLayers(),
    activeLayerId: 'A-WALL',
    linetypeDefs: JSON.parse(JSON.stringify(DEFAULT_LINETYPE_DEFS)),
    layerStates: [],
    blocks: createDefaultBlocks(),
    groups: [],
    xrefs: [],
    dimStyles: JSON.parse(JSON.stringify(DEFAULT_DIM_STYLES)),
    activeDimStyleId: 'dim_iso25',
    textStyles: JSON.parse(JSON.stringify(DEFAULT_TEXT_STYLES)),
    activeTextStyleId: 'txt_standard',
    mleaderStyles: JSON.parse(JSON.stringify(DEFAULT_MLEADER_STYLES)),
    activeMLeaderStyleId: 'ml_standard',
    namedViews: [],
    annoScaleList: JSON.parse(JSON.stringify(DEFAULT_ANNO_SCALES)),
    layouts: createDefaultLayouts('GROUND FLOOR BUILDING PLAN'),
    activeLayoutId: 'model',
    settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),
  };
}

export function createBlankMetricDocument(filename = 'Drawing1.cadmaster'): DrawingDocument {
  const now = new Date().toISOString();
  return {
    version: '1.0.0',
    metadata: {
      filename,
      author: 'User',
      description: 'Blank Metric Drawing (mm)',
      createdAt: now,
      modifiedAt: now,
      templateName: 'Blank Metric A3',
    },
    entities: [],
    layers: createDefaultLayers(),
    activeLayerId: '0',
    linetypeDefs: JSON.parse(JSON.stringify(DEFAULT_LINETYPE_DEFS)),
    layerStates: [],
    blocks: createDefaultBlocks(),
    groups: [],
    xrefs: [],
    dimStyles: JSON.parse(JSON.stringify(DEFAULT_DIM_STYLES)),
    activeDimStyleId: 'dim_iso25',
    textStyles: JSON.parse(JSON.stringify(DEFAULT_TEXT_STYLES)),
    activeTextStyleId: 'txt_standard',
    mleaderStyles: JSON.parse(JSON.stringify(DEFAULT_MLEADER_STYLES)),
    activeMLeaderStyleId: 'ml_standard',
    namedViews: [],
    annoScaleList: JSON.parse(JSON.stringify(DEFAULT_ANNO_SCALES)),
    layouts: createDefaultLayouts('UNTITLED ENGINEERING DRAWING'),
    activeLayoutId: 'model',
    settings: { ...JSON.parse(JSON.stringify(DEFAULT_SETTINGS)), gridSpacing: 100, snapSpacing: 25 },
  };
}

export function createBlankDwgDocument(filename = 'Drawing1.dwg'): DrawingDocument {
  const doc = createBlankMetricDocument(filename.endsWith('.dwg') ? filename : `${filename}.dwg`);
  doc.metadata.description = 'AutoCAD .DWG Model Space Workspace (mm)';
  doc.metadata.templateName = 'AutoCAD .DWG Model Space';
  doc.activeLayoutId = 'model';
  doc.settings = {
    ...doc.settings,
    lineweightDisplay: false,
    grid: true,
    osnap: true,
    polar: true,
    gridSpacing: 500,
    snapSpacing: 100,
  };
  return doc;
}

export function createMechanicalFlangeDocument(): DrawingDocument {
  const doc = createBlankMetricDocument('Mechanical_Flange.cadmaster');
  doc.metadata.templateName = 'Mechanical Flange Detail';
  doc.activeDimStyleId = 'dim_mech';
  doc.settings.gridSpacing = 10;
  doc.settings.snapSpacing = 5;
  const boltAngles = [0, 60, 120, 180, 240, 300];
  const bolts: CadEntity[] = boltAngles.map((deg, idx) => {
    const rad = (deg * Math.PI) / 180;
    return {
      id: createId(`bolt_${idx}`),
      type: 'circle',
      layerId: '0',
      color: '#38bdf8',
      linetype: 'Continuous',
      lineweight: 0.25,
      transparency: 0,
      center: { x: 85 * Math.cos(rad), y: 85 * Math.sin(rad) },
      radius: 9,
    };
  });
  doc.entities = [
    { id: 'flange_outer', type: 'circle', layerId: '0', color: '#ffffff', linetype: 'Continuous', lineweight: 0.5, transparency: 0, center: { x: 0, y: 0 }, radius: 115 },
    { id: 'flange_pcd', type: 'circle', layerId: 'A-GRID', color: '#ef4444', linetype: 'Center', lineweight: 0.13, transparency: 0, center: { x: 0, y: 0 }, radius: 85 },
    { id: 'flange_bore', type: 'circle', layerId: '0', color: '#ffffff', linetype: 'Continuous', lineweight: 0.35, transparency: 0, center: { x: 0, y: 0 }, radius: 42 },
    { id: 'cl_h', type: 'line', layerId: 'A-GRID', color: '#ef4444', linetype: 'Center', lineweight: 0.13, transparency: 0, p1: { x: -135, y: 0 }, p2: { x: 135, y: 0 } },
    { id: 'cl_v', type: 'line', layerId: 'A-GRID', color: '#ef4444', linetype: 'Center', lineweight: 0.13, transparency: 0, p1: { x: 0, y: -135 }, p2: { x: 0, y: 135 } },
    ...bolts,
    { id: 'dim_od', type: 'dimension', layerId: 'A-ANNO-DIMS', color: 'BYLAYER', linetype: 'Continuous', lineweight: -1, transparency: 0, subtype: 'diameter', p1: { x: 0, y: 0 }, p2: { x: 115, y: 0 }, textPos: { x: 145, y: 85 }, styleId: 'dim_mech' },
    { id: 'dim_bore', type: 'dimension', layerId: 'A-ANNO-DIMS', color: 'BYLAYER', linetype: 'Continuous', lineweight: -1, transparency: 0, subtype: 'diameter', p1: { x: 0, y: 0 }, p2: { x: 42, y: 0 }, textPos: { x: -135, y: 75 }, styleId: 'dim_mech' },
  ];
  return doc;
}

export function createRailwayLayoutDocument(): DrawingDocument {
  const doc = createBlankMetricDocument('Railway_Turnout_BG.cadmaster');
  doc.metadata.templateName = 'Railway Track Turnout';
  doc.settings.units = 'm';
  doc.settings.gridSpacing = 5;
  doc.settings.snapSpacing = 1;
  doc.entities = [
    { id: 'rail_main', type: 'mline', layerId: 'S-COLS', color: '#facc15', linetype: 'Continuous', lineweight: 0.5, transparency: 0, points: [{ x: 0, y: 0 }, { x: 60, y: 0 }], offset: 1.676, closed: false },
    { id: 'rail_cl', type: 'line', layerId: 'A-GRID', color: '#ef4444', linetype: 'Center', lineweight: 0.18, transparency: 0, p1: { x: -5, y: 0 }, p2: { x: 65, y: 0 } },
    { id: 'rail_turnout', type: 'arc', layerId: 'A-WIND', color: '#38bdf8', linetype: 'Continuous', lineweight: 0.35, transparency: 0, center: { x: 15, y: 45 }, radius: 45, startAngle: -Math.PI / 2, endAngle: -Math.PI / 2 + 0.55 },
    { id: 'rail_tangent', type: 'line', layerId: 'A-WIND', color: '#38bdf8', linetype: 'Continuous', lineweight: 0.35, transparency: 0, p1: { x: 38.54, y: 6.64 }, p2: { x: 62, y: 20.9 } },
    { id: 'rail_lbl', type: 'text', layerId: 'A-ANNO-TEXT', color: 'BYLAYER', linetype: 'Continuous', lineweight: -1, transparency: 0, position: { x: 30, y: -4.2 }, text: '1676mm BROAD GAUGE MAIN LINE (1 IN 12 TURNOUT)', height: 1.1, rotation: 0, align: 'center', styleId: 'txt_standard' },
  ];
  return doc;
}
