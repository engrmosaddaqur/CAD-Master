import { createId } from './math';
import type {
  BlockDefinition,
  CadEntity,
  DimensionStyle,
  DraftingSettings,
  DrawingDocument,
  Layer,
  LayoutTab,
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
  crosshairColor: '#ffffff',
  crosshairSize: 40,
  selectionColor: '#38bdf8',
  units: 'mm',
  precision: 2,
  ucsOrigin: { x: 0, y: 0 },
  ucsAngle: 0,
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
  },
  {
    id: 'txt_tech',
    name: 'Technical Mono',
    fontFamily: 'JetBrains Mono, monospace',
    height: 180,
    widthFactor: 1,
    obliqueAngle: 0,
  },
];

export function createDefaultBlocks(): Record<string, BlockDefinition> {
  return {
    DOOR_900: {
      name: 'DOOR_900',
      basePoint: { x: 0, y: 0 },
      description: 'Standard 900mm architectural swing door',
      attributes: [{ tag: 'DOOR_NO', prompt: 'Door Tag', defaultValue: 'D1' }],
      entities: [
        {
          id: 'blk_door_leaf',
          type: 'rect',
          layerId: '0',
          color: 'BYLAYER',
          linetype: 'Continuous',
          lineweight: 0.25,
          transparency: 0,
          p1: { x: 0, y: 0 },
          p2: { x: 45, y: 900 },
        },
        {
          id: 'blk_door_swing',
          type: 'arc',
          layerId: '0',
          color: 'BYLAYER',
          linetype: 'Dashed',
          lineweight: 0.13,
          transparency: 0,
          center: { x: 0, y: 0 },
          radius: 900,
          startAngle: 0,
          endAngle: Math.PI / 2,
        },
      ],
    },
    WINDOW_1500: {
      name: 'WINDOW_1500',
      basePoint: { x: 0, y: 0 },
      description: '1500mm double-glazed window assembly',
      entities: [
        {
          id: 'blk_win_frame',
          type: 'rect',
          layerId: '0',
          color: 'BYLAYER',
          linetype: 'Continuous',
          lineweight: 0.25,
          transparency: 0,
          p1: { x: 0, y: -100 },
          p2: { x: 1500, y: 100 },
        },
        {
          id: 'blk_win_glaze1',
          type: 'line',
          layerId: '0',
          color: 'BYLAYER',
          linetype: 'Continuous',
          lineweight: 0.18,
          transparency: 0,
          p1: { x: 0, y: -25 },
          p2: { x: 1500, y: -25 },
        },
        {
          id: 'blk_win_glaze2',
          type: 'line',
          layerId: '0',
          color: 'BYLAYER',
          linetype: 'Continuous',
          lineweight: 0.18,
          transparency: 0,
          p1: { x: 0, y: 25 },
          p2: { x: 1500, y: 25 },
        },
      ],
    },
    COLUMN_400: {
      name: 'COLUMN_400',
      basePoint: { x: 0, y: 0 },
      description: '400x400mm reinforced concrete structural column',
      entities: [
        {
          id: 'blk_col_rect',
          type: 'rect',
          layerId: '0',
          color: 'BYLAYER',
          linetype: 'Continuous',
          lineweight: 0.35,
          transparency: 0,
          p1: { x: -200, y: -200 },
          p2: { x: 200, y: 200 },
        },
        {
          id: 'blk_col_x1',
          type: 'line',
          layerId: '0',
          color: 'BYLAYER',
          linetype: 'Continuous',
          lineweight: 0.13,
          transparency: 0,
          p1: { x: -200, y: -200 },
          p2: { x: 200, y: 200 },
        },
        {
          id: 'blk_col_x2',
          type: 'line',
          layerId: '0',
          color: 'BYLAYER',
          linetype: 'Continuous',
          lineweight: 0.13,
          transparency: 0,
          p1: { x: -200, y: 200 },
          p2: { x: 200, y: -200 },
        },
      ],
    },
    DESK_WORKSTATION: {
      name: 'DESK_WORKSTATION',
      basePoint: { x: 0, y: 0 },
      description: '1600x800mm engineering desk and chair',
      entities: [
        {
          id: 'blk_desk_top',
          type: 'rect',
          layerId: '0',
          color: 'BYLAYER',
          linetype: 'Continuous',
          lineweight: 0.18,
          transparency: 0,
          p1: { x: 0, y: 0 },
          p2: { x: 1600, y: 800 },
        },
        {
          id: 'blk_chair',
          type: 'circle',
          layerId: '0',
          color: 'BYLAYER',
          linetype: 'Continuous',
          lineweight: 0.18,
          transparency: 0,
          center: { x: 800, y: -320 },
          radius: 260,
        },
      ],
    },
    NORTH_ARROW: {
      name: 'NORTH_ARROW',
      basePoint: { x: 0, y: 0 },
      description: 'Surveyor North Compass Symbol',
      entities: [
        {
          id: 'blk_na_circ',
          type: 'circle',
          layerId: '0',
          color: 'BYLAYER',
          linetype: 'Continuous',
          lineweight: 0.25,
          transparency: 0,
          center: { x: 0, y: 0 },
          radius: 400,
        },
        {
          id: 'blk_na_tri',
          type: 'polyline',
          layerId: '0',
          color: 'BYLAYER',
          linetype: 'Continuous',
          lineweight: 0.35,
          transparency: 0,
          points: [
            { x: 0, y: 550 },
            { x: -160, y: -250 },
            { x: 0, y: -120 },
            { x: 160, y: -250 },
          ],
          closed: true,
        },
      ],
    },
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
    blocks: createDefaultBlocks(),
    dimStyles: JSON.parse(JSON.stringify(DEFAULT_DIM_STYLES)),
    activeDimStyleId: 'dim_iso25',
    textStyles: JSON.parse(JSON.stringify(DEFAULT_TEXT_STYLES)),
    activeTextStyleId: 'txt_standard',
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
    blocks: createDefaultBlocks(),
    dimStyles: JSON.parse(JSON.stringify(DEFAULT_DIM_STYLES)),
    activeDimStyleId: 'dim_iso25',
    textStyles: JSON.parse(JSON.stringify(DEFAULT_TEXT_STYLES)),
    activeTextStyleId: 'txt_standard',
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
