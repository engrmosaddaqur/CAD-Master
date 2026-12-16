import { createId } from './math';
import {
  computeBlockInsertUnitFactor,
  createUniversalFPSBlocks,
  createUniversalPresetBlocks,
  createUniversalSIBlocks,
  inferBlockUnitInfo,
  scaleBlockDefinition,
  UNIVERSAL_BLOCK_CATEGORIES,
  unitNameToBlockSystem,
} from './universalBlocks';
import type {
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

export {
  computeBlockInsertUnitFactor,
  createUniversalFPSBlocks,
  createUniversalPresetBlocks,
  createUniversalSIBlocks,
  inferBlockUnitInfo,
  scaleBlockDefinition,
  UNIVERSAL_BLOCK_CATEGORIES,
  unitNameToBlockSystem,
};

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
  cecolor: 'BYLAYER',
  cetransparency: 0,
  lwDefault: 0.25,
  pdmode: 34,
  pdsize: 6,
  thickness: 0,
  limitsMin: { x: 0, y: 0 },
  limitsMax: { x: 42000, y: 29700 },
  limitsVisible: false,
  limitsCheck: false,
  plotStyleMode: 'CTB',
  activePlotStyle: 'acad',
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
  hatchPattern: 'ANSI31',
  hatchScale: 200,
  hatchAngle: 0,
  hatchStyle: 0,
  hatchDouble: false,
  hatchTransparency: 0,
  hatchBackgroundColor: '',
  hatchOriginMode: 'current',
  hatchAssociative: true,
  hatchRetainBoundary: false,
  hatchSeparate: false,
  hatchGapTolerance: 0.5,
  hatchCustomSpacing: 150,
  hatchGradientType: 'linear',
  hatchGradientColor1: '#2563eb',
  hatchGradientColor2: '#f8fafc',
  hatchGradientAngle: 0,
  hatchGradientCentered: true,
  hatchGradientOneColor: false,
  hatchGradientTint: 78,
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

export function createDefaultBlocks(): Record<string, BlockDefinition> {
  return createUniversalPresetBlocks('BOTH');
}

export function installUniversalPresetBlocks(
  doc: DrawingDocument,
  overwrite = false,
  system: 'SI' | 'FPS' | 'BOTH' = 'BOTH'
): {
  nextDoc: DrawingDocument;
  addedCount: number;
  updatedCount: number;
} {
  const presets = createUniversalPresetBlocks(system);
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
        unitSystem: existing.unitSystem || preset.unitSystem,
        unit: existing.unit || preset.unit,
        insunits: existing.insunits ?? preset.insunits,
        standard: existing.standard || preset.standard,
      };
      updatedCount += 1;
    } else if (!existing.unitSystem || !existing.unit || existing.insunits === undefined) {
      nextBlocks[name] = {
        ...existing,
        unitSystem: existing.unitSystem || preset.unitSystem,
        unit: existing.unit || preset.unit,
        insunits: existing.insunits ?? preset.insunits,
        standard: existing.standard || preset.standard,
      };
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

export function createBlankImperialDocument(
  filename = 'Drawing_FPS.cadmaster',
  unit: 'in' | 'ft' = 'in'
): DrawingDocument {
  const isInches = unit === 'in';
  const now = new Date().toISOString();
  const baseLayouts = createDefaultLayouts(
    isInches ? 'UNTITLED IMPERIAL ARCH DRAWING (FPS IN)' : 'UNTITLED IMPERIAL CIVIL DRAWING (FPS FT)'
  ).map((lay) =>
    lay.isModel
      ? lay
      : {
          ...lay,
          paperSize: 'ArchD' as const,
          orientation: 'landscape' as const,
          titleBlock: {
            ...lay.titleBlock,
            scaleLabel: isInches ? '1/4" = 1\'-0"' : '1" = 20\'-0"',
          },
          viewports: lay.viewports.map((vp) => ({
            ...vp,
            modelCenter: isInches ? { x: 240, y: 160 } : { x: 40, y: 30 },
            modelScale: isInches ? 0.5 : 1,
          })),
        }
  );

  return {
    version: '1.0.0',
    metadata: {
      filename,
      author: 'User',
      description: isInches ? 'Blank Imperial FPS Drawing (Inches / ft-in)' : 'Blank Imperial FPS Drawing (Feet)',
      createdAt: now,
      modifiedAt: now,
      templateName: isInches ? 'Blank Imperial FPS (Inches)' : 'Blank Imperial FPS (Feet)',
    },
    entities: [],
    layers: createDefaultLayers(),
    activeLayerId: '0',
    linetypeDefs: JSON.parse(JSON.stringify(DEFAULT_LINETYPE_DEFS)),
    layerStates: [],
    blocks: createDefaultBlocks(),
    groups: [],
    xrefs: [],
    dimStyles: [
      {
        id: 'dim_fps_arch',
        name: isInches ? 'Imperial-Arch' : 'Imperial-Eng',
        textHeight: isInches ? 6 : 0.75,
        arrowSize: isInches ? 4 : 0.5,
        extLineOffset: isInches ? 2 : 0.25,
        extLineExtend: isInches ? 3 : 0.4,
        dimLineGap: isInches ? 2 : 0.25,
        precision: 2,
        decimalSeparator: '.',
        unitFormat: isInches ? 'Architectural' : 'Engineering',
        unitSuffix: '',
        scaleFactor: 1,
        color: '#fbbf24',
        textPlacement: 'centered',
      },
      ...JSON.parse(JSON.stringify(DEFAULT_DIM_STYLES)),
    ],
    activeDimStyleId: 'dim_fps_arch',
    textStyles: [
      {
        id: 'txt_standard',
        name: 'Standard',
        fontFamily: 'Plus Jakarta Sans, sans-serif',
        height: isInches ? 6 : 0.75,
        widthFactor: 1,
        obliqueAngle: 0,
        backwards: false,
        upsideDown: false,
        vertical: false,
        annotative: false,
        paperTextHeight: 0.125,
      },
      {
        id: 'txt_tech',
        name: 'Technical Mono',
        fontFamily: 'JetBrains Mono, monospace',
        height: isInches ? 5 : 0.65,
        widthFactor: 1,
        obliqueAngle: 0,
        backwards: false,
        upsideDown: false,
        vertical: false,
        annotative: false,
        paperTextHeight: 0.1,
      },
    ],
    activeTextStyleId: 'txt_standard',
    mleaderStyles: JSON.parse(JSON.stringify(DEFAULT_MLEADER_STYLES)),
    activeMLeaderStyleId: 'ml_standard',
    namedViews: [],
    annoScaleList: JSON.parse(JSON.stringify(DEFAULT_ANNO_SCALES)),
    layouts: baseLayouts,
    activeLayoutId: 'model',
    settings: {
      ...JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),
      units: unit,
      measurementSystem: 'imperial',
      linearUnitFormat: isInches ? 'Architectural' : 'Engineering',
      precision: 2,
      fractionPrecision: 16,
      gridSpacing: isInches ? 12 : 5,
      snapSpacing: 1,
      limitsMin: { x: 0, y: 0 },
      limitsMax: isInches ? { x: 576, y: 384 } : { x: 200, y: 150 },
      hatchScale: isInches ? 8 : 1,
      hatchCustomSpacing: isInches ? 6 : 0.5,
    },
  };
}
