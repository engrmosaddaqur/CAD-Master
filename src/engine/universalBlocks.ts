import { scaleEntity } from './math';
import { getUnitScaleFactor, UNIT_DEFINITIONS } from './units';
import type {
  BlockCategory,
  BlockDefinition,
  BlockUnitSystem,
  CadEntity,
  UnitName,
} from './types';

export const UNIVERSAL_BLOCK_CATEGORIES: readonly BlockCategory[] = [
  'Architectural',
  'Structural',
  'Annotation',
  'Electrical',
  'Plumbing & HVAC',
  'Mechanical',
  'Civil',
  'Railway & Transport',
  'General',
];

export function unitNameToBlockSystem(unit?: UnitName): BlockUnitSystem {
  if (!unit || unit === 'unitless') return 'Unitless';
  const def = UNIT_DEFINITIONS[unit];
  if (!def) return 'Unitless';
  if (def.system === 'imperial') return 'FPS';
  if (def.system === 'metric') return 'SI';
  return 'Unitless';
}

export function inferBlockUnitInfo(block: BlockDefinition): {
  unitSystem: BlockUnitSystem;
  unit: UnitName;
  insunits: number;
} {
  if (block.unit && UNIT_DEFINITIONS[block.unit]) {
    const def = UNIT_DEFINITIONS[block.unit];
    return {
      unitSystem: block.unitSystem || (def.system === 'imperial' ? 'FPS' : def.system === 'metric' ? 'SI' : 'Unitless'),
      unit: block.unit,
      insunits: block.insunits ?? def.insunits,
    };
  }
  const upper = block.name.toUpperCase();
  if (
    upper.endsWith('_FPS') ||
    upper.includes('_IN') ||
    upper.includes('36IN') ||
    upper.includes('30IN') ||
    upper.includes('60IN') ||
    upper.includes('72IN') ||
    upper.includes('24IN') ||
    upper.includes('18IN') ||
    upper.includes('16X16IN') ||
    upper.includes('W12X') ||
    upper.includes('C8X') ||
    upper.includes('L4X4') ||
    upper.includes('_UNC') ||
    upper.includes('ARCH_D') ||
    upper.includes('TROFFER_2X4')
  ) {
    return { unitSystem: 'FPS', unit: 'in', insunits: 1 };
  }
  if (
    upper.endsWith('_FT') ||
    upper.includes('_8FT') ||
    upper.includes('9X18FT') ||
    upper.includes('3FT_') ||
    upper.includes('SCALE_BAR_FEET') ||
    upper.includes('4FT8_5')
  ) {
    return { unitSystem: 'FPS', unit: 'ft', insunits: 2 };
  }
  if (block.unitSystem === 'FPS') {
    return { unitSystem: 'FPS', unit: 'in', insunits: 1 };
  }
  if (block.unitSystem === 'Unitless') {
    return { unitSystem: 'Unitless', unit: 'unitless', insunits: 0 };
  }
  return { unitSystem: 'SI', unit: 'mm', insunits: 4 };
}

/**
 * Computes AutoCAD INSUNITS auto-conversion ratio when inserting `block`
 * into a drawing working in `targetDrawingUnit`.
 */
export function computeBlockInsertUnitFactor(
  block: Pick<BlockDefinition, 'name' | 'unitSystem' | 'unit' | 'insunits'>,
  targetDrawingUnit: UnitName
): number {
  const info = inferBlockUnitInfo(block as BlockDefinition);
  if (info.unit === 'unitless' || targetDrawingUnit === 'unitless') return 1;
  return getUnitScaleFactor(info.unit, targetDrawingUnit);
}

/**
 * Scales an entire BlockDefinition cleanly by factor (used when converting block native units).
 */
export function scaleBlockDefinition(
  block: BlockDefinition,
  factor: number,
  targetUnit?: UnitName
): BlockDefinition {
  const origin = { x: 0, y: 0 };
  const nextUnit = targetUnit ?? block.unit;
  const nextInfo = nextUnit ? UNIT_DEFINITIONS[nextUnit] : undefined;
  return {
    ...block,
    basePoint: {
      x: block.basePoint.x * factor,
      y: block.basePoint.y * factor,
    },
    entities: block.entities.map((e) => scaleEntity(e, origin, factor)),
    attributes: block.attributes?.map((a) => ({
      ...a,
      position: a.position ? { x: a.position.x * factor, y: a.position.y * factor } : undefined,
      height: a.height ? a.height * factor : undefined,
    })),
    ...(nextUnit && nextInfo
      ? {
          unit: nextUnit,
          unitSystem: nextInfo.system === 'imperial' ? 'FPS' : nextInfo.system === 'metric' ? 'SI' : 'Unitless',
          insunits: nextInfo.insunits,
        }
      : {}),
  };
}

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

/**
 * Universal SI (Metric - ISO/DIN/BS/EN) Default AutoCAD Block Library.
 * Canonical units: Millimeters (mm, INSUNITS = 4), auto-converted when inserted into cm/m/in/ft drawings.
 */
export function createUniversalSIBlocks(): Record<string, BlockDefinition> {
  const SI_MM: Pick<BlockDefinition, 'unitSystem' | 'unit' | 'insunits' | 'isUniversalPreset'> = {
    unitSystem: 'SI',
    unit: 'mm',
    insunits: 4,
    isUniversalPreset: true,
  };
  return {
    // ── Architectural (SI - mm) ──────────────────────────────────────────────────
    DOOR_900: {
      ...SI_MM,
      name: 'DOOR_900',
      category: 'Architectural',
      standard: 'ISO / Metric (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'Standard 900mm architectural swing door (SI)',
      attributes: [{ tag: 'DOOR_NO', prompt: 'Door Tag', defaultValue: 'D1' }],
      entities: [
        blkRect('blk_door_leaf', 0, 0, 45, 900, 'Continuous', 0.25),
        blkArc('blk_door_swing', 0, 0, 900, 0, Math.PI / 2, 'Dashed', 0.13),
      ],
    },
    DOOR_750: {
      ...SI_MM,
      name: 'DOOR_750',
      category: 'Architectural',
      standard: 'ISO / Metric (mm)',
      basePoint: { x: 0, y: 0 },
      description: '750mm interior / bathroom swing door (SI)',
      attributes: [{ tag: 'DOOR_NO', prompt: 'Door Tag', defaultValue: 'D3' }],
      entities: [
        blkRect('blk_d750_leaf', 0, 0, 40, 750, 'Continuous', 0.25),
        blkArc('blk_d750_swing', 0, 0, 750, 0, Math.PI / 2, 'Dashed', 0.13),
      ],
    },
    DOOR_DOUBLE_1800: {
      ...SI_MM,
      name: 'DOOR_DOUBLE_1800',
      category: 'Architectural',
      standard: 'ISO / Metric (mm)',
      basePoint: { x: 0, y: 0 },
      description: '1800mm double-leaf architectural swing door (SI)',
      attributes: [{ tag: 'DOOR_NO', prompt: 'Door Tag', defaultValue: 'D2' }],
      entities: [
        blkRect('blk_dd_leaf_l', 0, 0, 45, 900, 'Continuous', 0.25),
        blkArc('blk_dd_swing_l', 0, 0, 900, 0, Math.PI / 2, 'Dashed', 0.13),
        blkRect('blk_dd_leaf_r', 1755, 0, 1800, 900, 'Continuous', 0.25),
        blkArc('blk_dd_swing_r', 1800, 0, 900, Math.PI / 2, Math.PI, 'Dashed', 0.13),
      ],
    },
    SLIDING_DOOR_2400: {
      ...SI_MM,
      name: 'SLIDING_DOOR_2400',
      category: 'Architectural',
      standard: 'ISO / Metric (mm)',
      basePoint: { x: 0, y: 0 },
      description: '2400mm 2-panel sliding glass patio door (SI)',
      entities: [
        blkRect('blk_sld_frm', 0, -75, 2400, 75, 'Continuous', 0.25),
        blkRect('blk_sld_p1', 30, 5, 1230, 45, 'Continuous', 0.25),
        blkRect('blk_sld_p2', 1170, -45, 2370, -5, 'Continuous', 0.25),
        blkLine('blk_sld_arr', 400, 25, 1000, 25, 'Continuous', 0.18),
      ],
    },
    WINDOW_1500: {
      ...SI_MM,
      name: 'WINDOW_1500',
      category: 'Architectural',
      standard: 'ISO / Metric (mm)',
      basePoint: { x: 0, y: 0 },
      description: '1500mm double-glazed window assembly (SI)',
      entities: [
        blkRect('blk_win_frame', 0, -100, 1500, 100, 'Continuous', 0.25),
        blkLine('blk_win_glaze1', 0, -25, 1500, -25, 'Continuous', 0.18),
        blkLine('blk_win_glaze2', 0, 25, 1500, 25, 'Continuous', 0.18),
      ],
    },
    DESK_WORKSTATION: {
      ...SI_MM,
      name: 'DESK_WORKSTATION',
      category: 'Architectural',
      standard: 'ISO / Metric (mm)',
      basePoint: { x: 0, y: 0 },
      description: '1600x800mm engineering desk and chair (SI)',
      entities: [
        blkRect('blk_desk_top', 0, 0, 1600, 800, 'Continuous', 0.18),
        blkCircle('blk_chair', 800, -320, 260, 'Continuous', 0.18),
      ],
    },
    CONF_TABLE_1800: {
      ...SI_MM,
      name: 'CONF_TABLE_1800',
      category: 'Architectural',
      standard: 'ISO / Metric (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'Ø1800mm round conference table with 6 chairs (SI)',
      entities: [
        blkCircle('blk_ct_tbl', 0, 0, 900, 'Continuous', 0.25),
        blkCircle('blk_ct_c1', 0, 1180, 220, 'Continuous', 0.18),
        blkCircle('blk_ct_c2', 1022, 590, 220, 'Continuous', 0.18),
        blkCircle('blk_ct_c3', 1022, -590, 220, 'Continuous', 0.18),
        blkCircle('blk_ct_c4', 0, -1180, 220, 'Continuous', 0.18),
        blkCircle('blk_ct_c5', -1022, -590, 220, 'Continuous', 0.18),
        blkCircle('blk_ct_c6', -1022, 590, 220, 'Continuous', 0.18),
      ],
    },
    SOFA_3SEAT_2100: {
      ...SI_MM,
      name: 'SOFA_3SEAT_2100',
      category: 'Architectural',
      standard: 'ISO / Metric (mm)',
      basePoint: { x: 0, y: 0 },
      description: '2100x900mm 3-seater living room sofa (SI)',
      entities: [
        blkRect('blk_sf_outer', 0, 0, 2100, 900, 'Continuous', 0.25),
        blkRect('blk_sf_back', 140, 720, 1960, 900, 'Continuous', 0.18),
        blkRect('blk_sf_arm_l', 0, 0, 140, 900, 'Continuous', 0.18),
        blkRect('blk_sf_arm_r', 1960, 0, 2100, 900, 'Continuous', 0.18),
        blkLine('blk_sf_c1', 746, 0, 746, 720, 'Continuous', 0.13),
        blkLine('blk_sf_c2', 1353, 0, 1353, 720, 'Continuous', 0.13),
      ],
    },
    QUEEN_BED_1600: {
      ...SI_MM,
      name: 'QUEEN_BED_1600',
      category: 'Architectural',
      standard: 'ISO / Metric (mm)',
      basePoint: { x: 0, y: 0 },
      description: '1600x2100mm metric double/queen bed (SI)',
      entities: [
        blkRect('blk_qb_frame', 0, 0, 1600, 2100, 'Continuous', 0.25),
        blkRect('blk_qb_p1', 120, 1620, 740, 1980, 'Continuous', 0.18),
        blkRect('blk_qb_p2', 860, 1620, 1480, 1980, 'Continuous', 0.18),
        blkLine('blk_qb_fold', 0, 1400, 1600, 1400, 'Dashed', 0.13),
      ],
    },
    WC_TOILET: {
      ...SI_MM,
      name: 'WC_TOILET',
      category: 'Architectural',
      standard: 'ISO / Metric (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'Architectural WC / water closet plan fixture (SI)',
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
      ...SI_MM,
      name: 'BASIN_SINK',
      category: 'Architectural',
      standard: 'ISO / Metric (mm)',
      basePoint: { x: 0, y: 0 },
      description: '550x420mm washbasin / vanity sink plan symbol (SI)',
      entities: [
        blkRect('blk_sink_outer', -275, 0, 275, 420, 'Continuous', 0.25),
        blkRect('blk_sink_bowl', -220, 75, 220, 365, 'Continuous', 0.18),
        blkCircle('blk_sink_drain', 0, 195, 28, 'Continuous', 0.18),
        blkLine('blk_sink_tap', 0, 35, 0, 115, 'Continuous', 0.25),
      ],
    },
    BATHTUB_1700: {
      ...SI_MM,
      name: 'BATHTUB_1700',
      category: 'Architectural',
      standard: 'ISO / Metric (mm)',
      basePoint: { x: 0, y: 0 },
      description: '1700x750mm standard recessed bathtub plan (SI)',
      entities: [
        blkRect('blk_tub_ext', 0, 0, 1700, 750, 'Continuous', 0.25),
        blkRect('blk_tub_int', 90, 90, 1610, 660, 'Continuous', 0.18),
        blkCircle('blk_tub_drn', 220, 375, 28, 'Continuous', 0.18),
      ],
    },
    STAIR_ARROW: {
      ...SI_MM,
      name: 'STAIR_ARROW',
      category: 'Architectural',
      standard: 'ISO / Metric (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'Staircase direction & UP run indicator (SI)',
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

    // ── Structural (SI - mm) ────────────────────────────────────────────────────
    COLUMN_400: {
      ...SI_MM,
      name: 'COLUMN_400',
      category: 'Structural',
      standard: 'Eurocode / IS (mm)',
      basePoint: { x: 0, y: 0 },
      description: '400x400mm reinforced concrete structural column (SI)',
      entities: [
        blkRect('blk_col_rect', -200, -200, 200, 200, 'Continuous', 0.35),
        blkLine('blk_col_x1', -200, -200, 200, 200, 'Continuous', 0.13),
        blkLine('blk_col_x2', -200, 200, 200, -200, 'Continuous', 0.13),
      ],
    },
    COLUMN_CIRC_450: {
      ...SI_MM,
      name: 'COLUMN_CIRC_450',
      category: 'Structural',
      standard: 'Eurocode / IS (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'Ø450mm circular RC structural pier / column (SI)',
      entities: [
        blkCircle('blk_cc450_o', 0, 0, 225, 'Continuous', 0.35),
        blkLine('blk_cc450_h', -260, 0, 260, 0, 'Center', 0.13),
        blkLine('blk_cc450_v', 0, -260, 0, 260, 'Center', 0.13),
      ],
    },
    STEEL_BEAM_I: {
      ...SI_MM,
      name: 'STEEL_BEAM_I',
      category: 'Structural',
      standard: 'EN 10365 IPE 300 (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'Standard IPE 300 (300x150mm) structural I-beam section (SI)',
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
    STEEL_HEB_300: {
      ...SI_MM,
      name: 'STEEL_HEB_300',
      category: 'Structural',
      standard: 'EN 10365 HEB 300 (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'HEB 300 (300x300mm) wide-flange H-column section (SI)',
      entities: [
        blkPolyline(
          'blk_heb300_prof',
          [
            { x: -150, y: 150 },
            { x: 150, y: 150 },
            { x: 150, y: 131 },
            { x: 5.5, y: 131 },
            { x: 5.5, y: -131 },
            { x: 150, y: -131 },
            { x: 150, y: -150 },
            { x: -150, y: -150 },
            { x: -150, y: -131 },
            { x: -5.5, y: -131 },
            { x: -5.5, y: 131 },
            { x: -150, y: 131 },
          ],
          true,
          'Continuous',
          0.35
        ),
        blkLine('blk_heb_v', 0, -180, 0, 180, 'Center', 0.13),
        blkLine('blk_heb_h', -180, 0, 180, 0, 'Center', 0.13),
      ],
    },
    STEEL_UPN_200: {
      ...SI_MM,
      name: 'STEEL_UPN_200',
      category: 'Structural',
      standard: 'DIN 1026 UPN 200 (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'UPN 200 (200x75mm) metric structural C-channel (SI)',
      entities: [
        blkPolyline(
          'blk_upn200',
          [
            { x: -37.5, y: 100 },
            { x: 37.5, y: 100 },
            { x: 37.5, y: 88 },
            { x: -29, y: 88 },
            { x: -29, y: -88 },
            { x: 37.5, y: -88 },
            { x: 37.5, y: -100 },
            { x: -37.5, y: -100 },
          ],
          true,
          'Continuous',
          0.3
        ),
      ],
    },
    STEEL_L_100: {
      ...SI_MM,
      name: 'STEEL_L_100',
      category: 'Structural',
      standard: 'EN 10056 L100x100x10 (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'Equal structural angle L100x100x10mm (SI)',
      entities: [
        blkPolyline(
          'blk_l100',
          [
            { x: 0, y: 0 },
            { x: 100, y: 0 },
            { x: 100, y: 10 },
            { x: 10, y: 10 },
            { x: 10, y: 100 },
            { x: 0, y: 100 },
          ],
          true,
          'Continuous',
          0.3
        ),
      ],
    },
    GRID_BUBBLE: {
      ...SI_MM,
      name: 'GRID_BUBBLE',
      category: 'Structural',
      standard: 'ISO (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'Structural axis grid bubble marker Ø700mm (SI)',
      attributes: [{ tag: 'GRID_ID', prompt: 'Grid Axis Label', defaultValue: 'A' }],
      entities: [
        blkCircle('blk_gb_ring', 0, 0, 350, 'Continuous', 0.25),
        blkCircle('blk_gb_inner', 0, 0, 310, 'Continuous', 0.13),
      ],
    },

    // ── Annotation (SI - mm) ────────────────────────────────────────────────────
    NORTH_ARROW: {
      ...SI_MM,
      name: 'NORTH_ARROW',
      category: 'Annotation',
      standard: 'ISO / Metric (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'Surveyor North Compass Symbol (SI)',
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
      ...SI_MM,
      name: 'DETAIL_CALLOUT',
      category: 'Annotation',
      standard: 'ISO (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'Detail callout split-circle tag with number & sheet (SI)',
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
      ...SI_MM,
      name: 'SECTION_MARKER',
      category: 'Annotation',
      standard: 'ISO (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'Architectural section cut arrow & tag bubble (SI)',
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
      ...SI_MM,
      name: 'ELEVATION_MARKER',
      category: 'Annotation',
      standard: 'ISO (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'Interior/exterior elevation directional tag (SI)',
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
      ...SI_MM,
      name: 'DATUM_TRIANGLE',
      category: 'Annotation',
      standard: 'ISO (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'Elevation level datum triangle & target bar (SI)',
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
      ...SI_MM,
      name: 'REVISION_TRIANGLE',
      category: 'Annotation',
      standard: 'ISO (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'Drawing revision delta triangle tag (SI)',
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
    DOOR_TAG: {
      ...SI_MM,
      name: 'DOOR_TAG',
      category: 'Annotation',
      standard: 'ISO (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'Architectural door number hexagon tag (SI)',
      attributes: [{ tag: 'TAG', prompt: 'Door Number', defaultValue: 'D01' }],
      entities: [
        blkPolyline(
          'blk_dtag_hex',
          [
            { x: 260, y: 0 },
            { x: 130, y: 200 },
            { x: -130, y: 200 },
            { x: -260, y: 0 },
            { x: -130, y: -200 },
            { x: 130, y: -200 },
          ],
          true,
          'Continuous',
          0.22
        ),
      ],
    },
    ROOM_TAG: {
      ...SI_MM,
      name: 'ROOM_TAG',
      category: 'Annotation',
      standard: 'ISO (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'Room name, number & area schedule box (SI)',
      attributes: [
        { tag: 'ROOM_NAME', prompt: 'Room Name', defaultValue: 'CONFERENCE' },
        { tag: 'ROOM_NO', prompt: 'Room No.', defaultValue: '101' },
      ],
      entities: [
        blkRect('blk_rtag_box', -600, -140, 600, 140, 'Continuous', 0.2),
        blkLine('blk_rtag_div', -600, 0, 600, 0, 'Continuous', 0.13),
      ],
    },
    GRAPHIC_SCALE_BAR: {
      ...SI_MM,
      name: 'GRAPHIC_SCALE_BAR',
      category: 'Annotation',
      standard: 'ISO Metric (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'Metric 0–1000–2000mm graphic scale bar (SI)',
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

    // ── Electrical (SI - mm) ────────────────────────────────────────────────────
    ELEC_OUTLET_DUPLEX: {
      ...SI_MM,
      name: 'ELEC_OUTLET_DUPLEX',
      category: 'Electrical',
      standard: 'IEC 60617 (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'Duplex power outlet receptacle symbol (SI)',
      entities: [
        blkCircle('blk_eo_c', 0, 0, 150, 'Continuous', 0.25),
        blkLine('blk_eo_p1', -65, -180, -65, 180, 'Continuous', 0.18),
        blkLine('blk_eo_p2', 65, -180, 65, 180, 'Continuous', 0.18),
      ],
    },
    ELEC_GFCI_SI: {
      ...SI_MM,
      name: 'ELEC_GFCI_SI',
      category: 'Electrical',
      standard: 'IEC 60617 (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'RCD / GFCI protected power socket outlet (SI)',
      entities: [
        blkCircle('blk_gfci_c', 0, 0, 150, 'Continuous', 0.25),
        blkLine('blk_gfci_p1', -65, -180, -65, 180, 'Continuous', 0.18),
        blkLine('blk_gfci_p2', 65, -180, 65, 180, 'Continuous', 0.18),
        blkText('blk_gfci_t', 260, -50, 'RCD', 120, 'left'),
      ],
    },
    ELEC_SWITCH_1G: {
      ...SI_MM,
      name: 'ELEC_SWITCH_1G',
      category: 'Electrical',
      standard: 'IEC 60617 (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'Single-pole lighting switch symbol (SI)',
      entities: [
        blkCircle('blk_sw_c', 0, 0, 90, 'Continuous', 0.25),
        blkLine('blk_sw_arm', 45, 78, 220, 280, 'Continuous', 0.25),
        blkLine('blk_sw_tip', 220, 280, 300, 235, 'Continuous', 0.25),
      ],
    },
    ELEC_CEILING_LIGHT: {
      ...SI_MM,
      name: 'ELEC_CEILING_LIGHT',
      category: 'Electrical',
      standard: 'IEC 60617 (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'Recessed ceiling luminaire Ø400mm fixture (SI)',
      entities: [
        blkCircle('blk_cl_c', 0, 0, 200, 'Continuous', 0.25),
        blkLine('blk_cl_x1', -141, -141, 141, 141, 'Continuous', 0.18),
        blkLine('blk_cl_x2', -141, 141, 141, -141, 'Continuous', 0.18),
      ],
    },
    ELEC_TROFFER_600: {
      ...SI_MM,
      name: 'ELEC_TROFFER_600',
      category: 'Electrical',
      standard: 'IEC Metric Grid (mm)',
      basePoint: { x: 0, y: 0 },
      description: '600x1200mm LED ceiling panel luminaire (SI)',
      entities: [
        blkRect('blk_tr600_r', -600, -300, 600, 300, 'Continuous', 0.22),
        blkLine('blk_tr600_d1', -600, -300, 600, 300, 'Dashed', 0.13),
        blkLine('blk_tr600_d2', -600, 300, 600, -300, 'Dashed', 0.13),
      ],
    },
    ELEC_PANEL_BOARD: {
      ...SI_MM,
      name: 'ELEC_PANEL_BOARD',
      category: 'Electrical',
      standard: 'IEC 60617 (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'Electrical distribution panel board (SI)',
      attributes: [{ tag: 'PANEL', prompt: 'Panel Name', defaultValue: 'DB-1' }],
      entities: [
        blkRect('blk_pb_outer', -300, 0, 300, 180, 'Continuous', 0.25),
        blkPolyline(
          'blk_pb_fill',
          [
            { x: -300, y: 0 },
            { x: 300, y: 180 },
            { x: 300, y: 0 },
          ],
          true,
          'Continuous',
          0.2
        ),
      ],
    },
    ELEC_EARTH_GROUND: {
      ...SI_MM,
      name: 'ELEC_EARTH_GROUND',
      category: 'Electrical',
      standard: 'IEC 60617 (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'Protective earth / grounding symbol (SI)',
      entities: [
        blkLine('blk_eg_v', 0, 220, 0, 0, 'Continuous', 0.22),
        blkLine('blk_eg_1', -140, 0, 140, 0, 'Continuous', 0.25),
        blkLine('blk_eg_2', -90, -65, 90, -65, 'Continuous', 0.22),
        blkLine('blk_eg_3', -40, -130, 40, -130, 'Continuous', 0.2),
      ],
    },
    VALVE_GATE: {
      ...SI_MM,
      name: 'VALVE_GATE',
      category: 'Electrical',
      standard: 'ISO 10628 (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'MEP inline gate valve bowtie symbol (SI)',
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
      ...SI_MM,
      name: 'PUMP_CENTRIFUGAL',
      category: 'Electrical',
      standard: 'ISO 10628 (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'MEP centrifugal pump symbol (SI)',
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

    // ── Plumbing & HVAC (SI - mm) ───────────────────────────────────────────────
    VALVE_CHECK_DN100: {
      ...SI_MM,
      name: 'VALVE_CHECK_DN100',
      category: 'Plumbing & HVAC',
      standard: 'ISO 10628 DN100 (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'Inline non-return / check valve symbol (SI)',
      entities: [
        blkLine('blk_vc_l1', -180, 120, -180, -120, 'Continuous', 0.25),
        blkLine('blk_vc_l2', 180, 120, 180, -120, 'Continuous', 0.25),
        blkLine('blk_vc_diag', -180, 120, 180, -120, 'Continuous', 0.25),
        blkCircle('blk_vc_dot', 180, -120, 35, 'Continuous', 0.25),
      ],
    },
    HVAC_DIFFUSER_600: {
      ...SI_MM,
      name: 'HVAC_DIFFUSER_600',
      category: 'Plumbing & HVAC',
      standard: 'EN Metric (mm)',
      basePoint: { x: 0, y: 0 },
      description: '600x600mm 4-way ceiling supply air diffuser (SI)',
      entities: [
        blkRect('blk_dif_o', -300, -300, 300, 300, 'Continuous', 0.22),
        blkRect('blk_dif_i', -150, -150, 150, 150, 'Continuous', 0.18),
        blkLine('blk_dif_d1', -300, -300, 300, 300, 'Continuous', 0.13),
        blkLine('blk_dif_d2', -300, 300, 300, -300, 'Continuous', 0.13),
      ],
    },
    PIPE_FLANGE_DN100: {
      ...SI_MM,
      name: 'PIPE_FLANGE_DN100',
      category: 'Plumbing & HVAC',
      standard: 'EN 1092-1 PN16 (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'DN100 welded neck pipe flange front view (SI)',
      entities: [
        blkCircle('blk_fl_od', 0, 0, 110, 'Continuous', 0.25),
        blkCircle('blk_fl_pcd', 0, 0, 90, 'Center', 0.13),
        blkCircle('blk_fl_id', 0, 0, 57, 'Continuous', 0.25),
        blkCircle('blk_fl_b1', 90, 0, 9, 'Continuous', 0.18),
        blkCircle('blk_fl_b2', 0, 90, 9, 'Continuous', 0.18),
        blkCircle('blk_fl_b3', -90, 0, 9, 'Continuous', 0.18),
        blkCircle('blk_fl_b4', 0, -90, 9, 'Continuous', 0.18),
      ],
    },

    // ── Mechanical (SI - mm) ────────────────────────────────────────────────────
    HEX_BOLT_M16: {
      ...SI_MM,
      name: 'HEX_BOLT_M16',
      category: 'Mechanical',
      standard: 'ISO 4014 M16 (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'M16 hexagon bolt head top-view symbol (SI)',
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
    HEX_NUT_M16: {
      ...SI_MM,
      name: 'HEX_NUT_M16',
      category: 'Mechanical',
      standard: 'ISO 4032 M16 (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'M16 ISO hex nut top-view with thread runout (SI)',
      entities: [
        blkPolyline(
          'blk_hn_hex',
          [
            { x: 13.86, y: 0 },
            { x: 6.93, y: 12 },
            { x: -6.93, y: 12 },
            { x: -13.86, y: 0 },
            { x: -6.93, y: -12 },
            { x: 6.93, y: -12 },
          ],
          true,
          'Continuous',
          0.25
        ),
        blkCircle('blk_hn_ch', 0, 0, 12, 'Continuous', 0.13),
        blkCircle('blk_hn_th', 0, 0, 8, 'Continuous', 0.2),
        blkArc('blk_hn_tr', 0, 0, 9.6, 0, Math.PI * 1.5, 'Continuous', 0.13),
      ],
    },
    BEARING_6206: {
      ...SI_MM,
      name: 'BEARING_6206',
      category: 'Mechanical',
      standard: 'ISO 15 / 6206 (mm)',
      basePoint: { x: 0, y: 0 },
      description: '6206 Deep Groove Ball Bearing Ø62xØ30mm front view (SI)',
      entities: [
        blkCircle('blk_b6206_od', 0, 0, 31, 'Continuous', 0.25),
        blkCircle('blk_b6206_or', 0, 0, 26, 'Continuous', 0.18),
        blkCircle('blk_b6206_ir', 0, 0, 19, 'Continuous', 0.18),
        blkCircle('blk_b6206_id', 0, 0, 15, 'Continuous', 0.25),
        blkLine('blk_b6206_h', -36, 0, 36, 0, 'Center', 0.13),
        blkLine('blk_b6206_v', 0, -36, 0, 36, 'Center', 0.13),
      ],
    },
    WELD_SYMBOL_FILLET: {
      ...SI_MM,
      name: 'WELD_SYMBOL_FILLET',
      category: 'Mechanical',
      standard: 'ISO 2553 (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'AWS/ISO fillet weld reference symbol (SI)',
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
    SURFACE_FINISH_RA: {
      ...SI_MM,
      name: 'SURFACE_FINISH_RA',
      category: 'Mechanical',
      standard: 'ISO 1302 (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'ISO 1302 surface roughness machined symbol (Ra μm)',
      attributes: [{ tag: 'RA', prompt: 'Roughness Ra (μm)', defaultValue: 'Ra 1.6' }],
      entities: [
        blkLine('blk_sf_l1', 0, 0, -90, 160, 'Continuous', 0.22),
        blkLine('blk_sf_l2', 0, 0, 190, 320, 'Continuous', 0.22),
        blkLine('blk_sf_cap', -90, 160, 95, 160, 'Continuous', 0.18),
      ],
    },
    CENTER_CROSS: {
      ...SI_MM,
      name: 'CENTER_CROSS',
      category: 'Mechanical',
      standard: 'ISO (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'Precision datum crosshair & target circle (SI)',
      entities: [
        blkCircle('blk_cc_c', 0, 0, 120, 'Continuous', 0.18),
        blkLine('blk_cc_h', -220, 0, 220, 0, 'Center', 0.13),
        blkLine('blk_cc_v', 0, -220, 0, 220, 'Center', 0.13),
      ],
    },

    // ── Civil & Landscape (SI - mm) ─────────────────────────────────────────────
    BENCHMARK_BM: {
      ...SI_MM,
      name: 'BENCHMARK_BM',
      category: 'Civil',
      standard: 'ISO Survey (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'Survey control benchmark / monument target (SI)',
      attributes: [{ tag: 'EL', prompt: 'Benchmark Elevation', defaultValue: 'BM 100.000m' }],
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
      ...SI_MM,
      name: 'TREE_CANOPY',
      category: 'Civil',
      standard: 'ISO Landscape (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'Site & landscape tree canopy symbol Ø2400mm (SI)',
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
    PARKING_STALL_SI: {
      ...SI_MM,
      name: 'PARKING_STALL_SI',
      category: 'Civil',
      standard: 'ISO Civil (mm)',
      basePoint: { x: 0, y: 0 },
      description: '2500x5000mm standard metric parking bay (SI)',
      entities: [
        blkLine('blk_pk_l', 0, 0, 0, 5000, 'Continuous', 0.25),
        blkLine('blk_pk_t', 0, 5000, 2500, 5000, 'Continuous', 0.25),
        blkLine('blk_pk_r', 2500, 5000, 2500, 0, 'Continuous', 0.25),
        blkRect('blk_pk_stop', 350, 4400, 2150, 4580, 'Continuous', 0.18),
      ],
    },
    VEHICLE_SEDAN_SI: {
      ...SI_MM,
      name: 'VEHICLE_SEDAN_SI',
      category: 'Civil',
      standard: 'ISO Traffic (mm)',
      basePoint: { x: 0, y: 0 },
      description: '4800x1850mm passenger sedan plan view (SI)',
      entities: [
        blkRect('blk_car_body', -925, 0, 925, 4800, 'Continuous', 0.25),
        blkRect('blk_car_roof', -760, 1200, 760, 3200, 'Continuous', 0.18),
        blkLine('blk_car_ws', -780, 3450, 780, 3450, 'Continuous', 0.18),
      ],
    },
    MANHOLE_900_SI: {
      ...SI_MM,
      name: 'MANHOLE_900_SI',
      category: 'Civil',
      standard: 'BS EN 124 (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'Ø900mm stormwater / sewer inspection manhole (SI)',
      attributes: [{ tag: 'MH_ID', prompt: 'Manhole ID', defaultValue: 'MH-01' }],
      entities: [
        blkCircle('blk_mh_o', 0, 0, 450, 'Continuous', 0.3),
        blkCircle('blk_mh_i', 0, 0, 325, 'Continuous', 0.18),
        blkLine('blk_mh_x', -450, 0, 450, 0, 'Dashed', 0.13),
      ],
    },

    // ── Railway & Transport (SI - mm) ───────────────────────────────────────────
    RAIL_SIGNAL_SI: {
      ...SI_MM,
      name: 'RAIL_SIGNAL_SI',
      category: 'Railway & Transport',
      standard: 'UIC / IRS Railway (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'Railway 3-aspect color light signal mast symbol (SI)',
      attributes: [{ tag: 'SIG_NO', prompt: 'Signal Number', defaultValue: 'S-12' }],
      entities: [
        blkLine('blk_rs_base', -220, -250, 220, -250, 'Continuous', 0.3),
        blkLine('blk_rs_mast', 0, -250, 0, 600, 'Continuous', 0.25),
        blkCircle('blk_rs_l1', 0, 800, 160, 'Continuous', 0.25),
        blkCircle('blk_rs_l2', 0, 1140, 160, 'Continuous', 0.25),
        blkCircle('blk_rs_l3', 0, 1480, 160, 'Continuous', 0.25),
      ],
    },
    RAIL_SLEEPER_BG_SI: {
      ...SI_MM,
      name: 'RAIL_SLEEPER_BG_SI',
      category: 'Railway & Transport',
      standard: 'BG 1676mm Track (mm)',
      basePoint: { x: 0, y: 0 },
      description: '1676mm Broad Gauge PSC sleeper & rail section (SI)',
      entities: [
        blkRect('blk_slp_tie', -1375, -135, 1375, 135, 'Continuous', 0.22),
        blkLine('blk_slp_r1', -838, -450, -838, 450, 'Continuous', 0.35),
        blkLine('blk_slp_r2', 838, -450, 838, 450, 'Continuous', 0.35),
        blkLine('blk_slp_cl', 0, -450, 0, 450, 'Center', 0.13),
      ],
    },
    TITLE_BLOCK_A3_SI: {
      ...SI_MM,
      name: 'TITLE_BLOCK_A3_SI',
      category: 'General',
      standard: 'ISO 5457 / 7200 A3 (mm)',
      basePoint: { x: 0, y: 0 },
      description: 'ISO A3 (420x297mm) drawing border and engineering title block (SI)',
      attributes: [
        { tag: 'PROJECT', prompt: 'Project Name', defaultValue: 'CAD PROJECT' },
        { tag: 'DWG_NO', prompt: 'Drawing No.', defaultValue: 'A-101' },
      ],
      entities: [
        blkRect('blk_tb_si_o', 0, 0, 420, 297, 'Continuous', 0.25),
        blkRect('blk_tb_si_i', 20, 10, 410, 287, 'Continuous', 0.35),
        blkRect('blk_tb_si_box', 230, 10, 410, 65, 'Continuous', 0.25),
        blkLine('blk_tb_si_r1', 230, 28, 410, 28, 'Continuous', 0.18),
        blkLine('blk_tb_si_r2', 230, 46, 410, 46, 'Continuous', 0.18),
        blkText('blk_tb_si_t', 320, 52, 'SI METRIC (mm)', 6, 'center'),
      ],
    },
  };
}

/**
 * Universal FPS (Foot-Pound-Second / Imperial — ANSI/ASME/AISC) Default AutoCAD Block Library.
 * Canonical units: Inches (in, INSUNITS = 1) for building/mechanical/MEP & Feet (ft, INSUNITS = 2) for Civil/Site.
 */
export function createUniversalFPSBlocks(): Record<string, BlockDefinition> {
  const FPS_IN: Pick<BlockDefinition, 'unitSystem' | 'unit' | 'insunits' | 'isUniversalPreset'> = {
    unitSystem: 'FPS',
    unit: 'in',
    insunits: 1,
    isUniversalPreset: true,
  };
  const FPS_FT: Pick<BlockDefinition, 'unitSystem' | 'unit' | 'insunits' | 'isUniversalPreset'> = {
    unitSystem: 'FPS',
    unit: 'ft',
    insunits: 2,
    isUniversalPreset: true,
  };

  return {
    // ── Architectural (FPS - Inches) ────────────────────────────────────────────
    DOOR_36IN: {
      ...FPS_IN,
      name: 'DOOR_36IN',
      category: 'Architectural',
      standard: 'AIA / Imperial (in)',
      basePoint: { x: 0, y: 0 },
      description: '3\'-0" (36") commercial architectural swing door (FPS)',
      attributes: [{ tag: 'DOOR_NO', prompt: 'Door Tag', defaultValue: '101' }],
      entities: [
        blkRect('blk_fps_d36_l', 0, 0, 1.75, 36, 'Continuous', 0.25),
        blkArc('blk_fps_d36_s', 0, 0, 36, 0, Math.PI / 2, 'Dashed', 0.13),
      ],
    },
    DOOR_30IN: {
      ...FPS_IN,
      name: 'DOOR_30IN',
      category: 'Architectural',
      standard: 'AIA / Imperial (in)',
      basePoint: { x: 0, y: 0 },
      description: '2\'-6" (30") interior bedroom/restroom swing door (FPS)',
      attributes: [{ tag: 'DOOR_NO', prompt: 'Door Tag', defaultValue: '102' }],
      entities: [
        blkRect('blk_fps_d30_l', 0, 0, 1.5, 30, 'Continuous', 0.25),
        blkArc('blk_fps_d30_s', 0, 0, 30, 0, Math.PI / 2, 'Dashed', 0.13),
      ],
    },
    DOOR_DOUBLE_72IN: {
      ...FPS_IN,
      name: 'DOOR_DOUBLE_72IN',
      category: 'Architectural',
      standard: 'AIA / Imperial (in)',
      basePoint: { x: 0, y: 0 },
      description: '6\'-0" (72") double-leaf entry swing door (FPS)',
      attributes: [{ tag: 'DOOR_NO', prompt: 'Door Tag', defaultValue: '100' }],
      entities: [
        blkRect('blk_fps_dd_ll', 0, 0, 1.75, 36, 'Continuous', 0.25),
        blkArc('blk_fps_dd_sl', 0, 0, 36, 0, Math.PI / 2, 'Dashed', 0.13),
        blkRect('blk_fps_dd_lr', 70.25, 0, 72, 36, 'Continuous', 0.25),
        blkArc('blk_fps_dd_sr', 72, 0, 36, Math.PI / 2, Math.PI, 'Dashed', 0.13),
      ],
    },
    SLIDING_DOOR_72IN: {
      ...FPS_IN,
      name: 'SLIDING_DOOR_72IN',
      category: 'Architectural',
      standard: 'AIA / Imperial (in)',
      basePoint: { x: 0, y: 0 },
      description: '6\'-0" (72") 2-panel sliding glass patio door (FPS)',
      entities: [
        blkRect('blk_fps_sld_f', 0, -3, 72, 3, 'Continuous', 0.25),
        blkRect('blk_fps_sld_1', 1, 0.25, 37, 2, 'Continuous', 0.22),
        blkRect('blk_fps_sld_2', 35, -2, 71, -0.25, 'Continuous', 0.22),
        blkLine('blk_fps_sld_a', 12, 1.1, 30, 1.1, 'Continuous', 0.15),
      ],
    },
    WINDOW_60IN: {
      ...FPS_IN,
      name: 'WINDOW_60IN',
      category: 'Architectural',
      standard: 'AIA / Imperial (in)',
      basePoint: { x: 0, y: 0 },
      description: '5\'-0" (60") double-glazed casement window (FPS)',
      entities: [
        blkRect('blk_fps_w60_f', 0, -4, 60, 4, 'Continuous', 0.25),
        blkLine('blk_fps_w60_g1', 0, -1, 60, -1, 'Continuous', 0.18),
        blkLine('blk_fps_w60_g2', 0, 1, 60, 1, 'Continuous', 0.18),
      ],
    },
    DESK_60X30IN: {
      ...FPS_IN,
      name: 'DESK_60X30IN',
      category: 'Architectural',
      standard: 'AIA / Imperial (in)',
      basePoint: { x: 0, y: 0 },
      description: '60"x30" office executive workstation & task chair (FPS)',
      entities: [
        blkRect('blk_fps_dk_top', 0, 0, 60, 30, 'Continuous', 0.18),
        blkCircle('blk_fps_dk_chr', 30, -13, 10, 'Continuous', 0.18),
      ],
    },
    CONF_TABLE_72IN: {
      ...FPS_IN,
      name: 'CONF_TABLE_72IN',
      category: 'Architectural',
      standard: 'AIA / Imperial (in)',
      basePoint: { x: 0, y: 0 },
      description: '6\'-0" Ø round conference table & 6 chairs (FPS)',
      entities: [
        blkCircle('blk_fps_ct_t', 0, 0, 36, 'Continuous', 0.25),
        blkCircle('blk_fps_ct_1', 0, 47, 9, 'Continuous', 0.18),
        blkCircle('blk_fps_ct_2', 41, 23.5, 9, 'Continuous', 0.18),
        blkCircle('blk_fps_ct_3', 41, -23.5, 9, 'Continuous', 0.18),
        blkCircle('blk_fps_ct_4', 0, -47, 9, 'Continuous', 0.18),
        blkCircle('blk_fps_ct_5', -41, -23.5, 9, 'Continuous', 0.18),
        blkCircle('blk_fps_ct_6', -41, 23.5, 9, 'Continuous', 0.18),
      ],
    },
    SOFA_84X36IN: {
      ...FPS_IN,
      name: 'SOFA_84X36IN',
      category: 'Architectural',
      standard: 'AIA / Imperial (in)',
      basePoint: { x: 0, y: 0 },
      description: '7\'-0"x3\'-0" (84"x36") 3-seat sofa (FPS)',
      entities: [
        blkRect('blk_fps_sf_o', 0, 0, 84, 36, 'Continuous', 0.25),
        blkRect('blk_fps_sf_b', 6, 29, 78, 36, 'Continuous', 0.18),
        blkRect('blk_fps_sf_al', 0, 0, 6, 36, 'Continuous', 0.18),
        blkRect('blk_fps_sf_ar', 78, 0, 84, 36, 'Continuous', 0.18),
        blkLine('blk_fps_sf_c1', 30, 0, 30, 29, 'Continuous', 0.13),
        blkLine('blk_fps_sf_c2', 54, 0, 54, 29, 'Continuous', 0.13),
      ],
    },
    QUEEN_BED_60X80IN: {
      ...FPS_IN,
      name: 'QUEEN_BED_60X80IN',
      category: 'Architectural',
      standard: 'US Standard (in)',
      basePoint: { x: 0, y: 0 },
      description: '60"x80" US standard Queen size bed (FPS)',
      entities: [
        blkRect('blk_fps_qb_f', 0, 0, 60, 80, 'Continuous', 0.25),
        blkRect('blk_fps_qb_p1', 4, 62, 28, 76, 'Continuous', 0.18),
        blkRect('blk_fps_qb_p2', 32, 62, 56, 76, 'Continuous', 0.18),
        blkLine('blk_fps_qb_s', 0, 54, 60, 54, 'Dashed', 0.13),
      ],
    },
    WC_TOILET_FPS: {
      ...FPS_IN,
      name: 'WC_TOILET_FPS',
      category: 'Architectural',
      standard: 'AIA / ANSI (in)',
      basePoint: { x: 0, y: 0 },
      description: 'Elongated water closet 18"x28" plumbing fixture (FPS)',
      entities: [
        blkRect('blk_fps_wc_t', -8.5, 0, 8.5, 7.5, 'Continuous', 0.25),
        blkPolyline(
          'blk_fps_wc_b',
          [
            { x: -6.5, y: 7.5 },
            { x: 6.5, y: 7.5 },
            { x: 7.5, y: 17 },
            { x: 5.5, y: 25 },
            { x: 0, y: 28 },
            { x: -5.5, y: 25 },
            { x: -7.5, y: 17 },
          ],
          true,
          'Continuous',
          0.25
        ),
        blkCircle('blk_fps_wc_s', 0, 17.5, 4.8, 'Dashed', 0.13),
      ],
    },
    BASIN_SINK_FPS: {
      ...FPS_IN,
      name: 'BASIN_SINK_FPS',
      category: 'Architectural',
      standard: 'AIA / ANSI (in)',
      basePoint: { x: 0, y: 0 },
      description: '22"x18" vanity lavatory sink plan fixture (FPS)',
      entities: [
        blkRect('blk_fps_sk_o', -11, 0, 11, 18, 'Continuous', 0.25),
        blkRect('blk_fps_sk_b', -8.5, 3, 8.5, 15, 'Continuous', 0.18),
        blkCircle('blk_fps_sk_d', 0, 8, 1.1, 'Continuous', 0.18),
        blkLine('blk_fps_sk_t', 0, 1.5, 0, 4.5, 'Continuous', 0.25),
      ],
    },
    BATHTUB_60X30IN: {
      ...FPS_IN,
      name: 'BATHTUB_60X30IN',
      category: 'Architectural',
      standard: 'AIA / Imperial (in)',
      basePoint: { x: 0, y: 0 },
      description: '60"x30" (5\'-0"x2\'-6") alcove bathtub plan (FPS)',
      entities: [
        blkRect('blk_fps_tb_o', 0, 0, 60, 30, 'Continuous', 0.25),
        blkRect('blk_fps_tb_i', 3.5, 3.5, 56.5, 26.5, 'Continuous', 0.18),
        blkCircle('blk_fps_tb_d', 8.5, 15, 1.2, 'Continuous', 0.18),
      ],
    },
    STAIR_ARROW_FPS: {
      ...FPS_IN,
      name: 'STAIR_ARROW_FPS',
      category: 'Architectural',
      standard: 'AIA / Imperial (in)',
      basePoint: { x: 0, y: 0 },
      description: '48" staircase UP/DN direction arrow (FPS)',
      attributes: [{ tag: 'DIR', prompt: 'Direction', defaultValue: 'UP' }],
      entities: [
        blkCircle('blk_fps_st_d', 0, 0, 2, 'Continuous', 0.25),
        blkLine('blk_fps_st_s', 0, 0, 48, 0, 'Continuous', 0.25),
        blkPolyline(
          'blk_fps_st_h',
          [
            { x: 48, y: 0 },
            { x: 38, y: 5 },
            { x: 38, y: -5 },
          ],
          true,
          'Continuous',
          0.25
        ),
        blkText('blk_fps_st_l', 21, 3.2, 'UP', 5.5, 'center'),
      ],
    },

    // ── Structural (FPS - AISC Inches) ──────────────────────────────────────────
    COLUMN_16X16IN: {
      ...FPS_IN,
      name: 'COLUMN_16X16IN',
      category: 'Structural',
      standard: 'ACI 318 (in)',
      basePoint: { x: 0, y: 0 },
      description: '16"x16" reinforced concrete structural column (FPS)',
      entities: [
        blkRect('blk_fps_c16_r', -8, -8, 8, 8, 'Continuous', 0.35),
        blkLine('blk_fps_c16_1', -8, -8, 8, 8, 'Continuous', 0.13),
        blkLine('blk_fps_c16_2', -8, 8, 8, -8, 'Continuous', 0.13),
      ],
    },
    STEEL_W12X26: {
      ...FPS_IN,
      name: 'STEEL_W12X26',
      category: 'Structural',
      standard: 'AISC W12x26 (in)',
      basePoint: { x: 0, y: 0 },
      description: 'AISC W12x26 (12.22"x6.49") wide-flange steel beam (FPS)',
      entities: [
        blkPolyline(
          'blk_fps_w12',
          [
            { x: -3.245, y: 6.11 },
            { x: 3.245, y: 6.11 },
            { x: 3.245, y: 5.73 },
            { x: 0.115, y: 5.73 },
            { x: 0.115, y: -5.73 },
            { x: 3.245, y: -5.73 },
            { x: 3.245, y: -6.11 },
            { x: -3.245, y: -6.11 },
            { x: -3.245, y: -5.73 },
            { x: -0.115, y: -5.73 },
            { x: -0.115, y: 5.73 },
            { x: -3.245, y: 5.73 },
          ],
          true,
          'Continuous',
          0.35
        ),
        blkLine('blk_fps_w12_v', 0, -7.2, 0, 7.2, 'Center', 0.13),
        blkLine('blk_fps_w12_h', -4.2, 0, 4.2, 0, 'Center', 0.13),
      ],
    },
    STEEL_C8X11_5: {
      ...FPS_IN,
      name: 'STEEL_C8X11_5',
      category: 'Structural',
      standard: 'AISC C8x11.5 (in)',
      basePoint: { x: 0, y: 0 },
      description: 'AISC C8x11.5 (8.00"x2.26") American standard channel (FPS)',
      entities: [
        blkPolyline(
          'blk_fps_c8',
          [
            { x: -1.13, y: 4.0 },
            { x: 1.13, y: 4.0 },
            { x: 1.13, y: 3.61 },
            { x: -0.91, y: 3.61 },
            { x: -0.91, y: -3.61 },
            { x: 1.13, y: -3.61 },
            { x: 1.13, y: -4.0 },
            { x: -1.13, y: -4.0 },
          ],
          true,
          'Continuous',
          0.3
        ),
      ],
    },
    STEEL_L4X4X3_8: {
      ...FPS_IN,
      name: 'STEEL_L4X4X3_8',
      category: 'Structural',
      standard: 'AISC L4x4x3/8 (in)',
      basePoint: { x: 0, y: 0 },
      description: 'AISC L4x4x3/8" equal leg structural steel angle (FPS)',
      entities: [
        blkPolyline(
          'blk_fps_l4',
          [
            { x: 0, y: 0 },
            { x: 4, y: 0 },
            { x: 4, y: 0.375 },
            { x: 0.375, y: 0.375 },
            { x: 0.375, y: 4 },
            { x: 0, y: 4 },
          ],
          true,
          'Continuous',
          0.3
        ),
      ],
    },
    GRID_BUBBLE_FPS: {
      ...FPS_IN,
      name: 'GRID_BUBBLE_FPS',
      category: 'Structural',
      standard: 'AIA / Imperial (in)',
      basePoint: { x: 0, y: 0 },
      description: 'Ø28" structural column line grid bubble (FPS)',
      attributes: [{ tag: 'GRID_ID', prompt: 'Grid Line ID', defaultValue: 'A' }],
      entities: [
        blkCircle('blk_fps_gb_o', 0, 0, 14, 'Continuous', 0.25),
        blkCircle('blk_fps_gb_i', 0, 0, 12.5, 'Continuous', 0.13),
      ],
    },

    // ── Annotation (FPS - Inches) ───────────────────────────────────────────────
    NORTH_ARROW_FPS: {
      ...FPS_IN,
      name: 'NORTH_ARROW_FPS',
      category: 'Annotation',
      standard: 'AIA / Imperial (in)',
      basePoint: { x: 0, y: 0 },
      description: '32" Imperial surveyor North Compass Arrow (FPS)',
      entities: [
        blkCircle('blk_fps_na_c', 0, 0, 16, 'Continuous', 0.25),
        blkPolyline(
          'blk_fps_na_t',
          [
            { x: 0, y: 22 },
            { x: -6.5, y: -10 },
            { x: 0, y: -4.8 },
            { x: 6.5, y: -10 },
          ],
          true,
          'Continuous',
          0.35
        ),
      ],
    },
    DETAIL_CALLOUT_FPS: {
      ...FPS_IN,
      name: 'DETAIL_CALLOUT_FPS',
      category: 'Annotation',
      standard: 'NCS / AIA (in)',
      basePoint: { x: 0, y: 0 },
      description: 'US National CAD Standard Ø24" Detail Callout tag (FPS)',
      attributes: [
        { tag: 'DETAIL_NO', prompt: 'Detail No.', defaultValue: '1' },
        { tag: 'SHEET', prompt: 'Sheet Ref', defaultValue: 'A5.01' },
      ],
      entities: [
        blkCircle('blk_fps_dc_c', 0, 0, 12, 'Continuous', 0.25),
        blkLine('blk_fps_dc_l', -12, 0, 12, 0, 'Continuous', 0.18),
      ],
    },
    SECTION_MARKER_FPS: {
      ...FPS_IN,
      name: 'SECTION_MARKER_FPS',
      category: 'Annotation',
      standard: 'NCS / AIA (in)',
      basePoint: { x: 0, y: 0 },
      description: 'US National CAD Standard Section Cut Arrow (FPS)',
      attributes: [
        { tag: 'SEC_ID', prompt: 'Section No.', defaultValue: 'A' },
        { tag: 'SHEET', prompt: 'Sheet Ref', defaultValue: 'A3.01' },
      ],
      entities: [
        blkCircle('blk_fps_sm_c', 0, 0, 12, 'Continuous', 0.25),
        blkLine('blk_fps_sm_d', -12, 0, 12, 0, 'Continuous', 0.18),
        blkPolyline(
          'blk_fps_sm_a',
          [
            { x: 0, y: 18 },
            { x: -12, y: 0 },
            { x: 12, y: 0 },
          ],
          true,
          'Continuous',
          0.3
        ),
      ],
    },
    ELEVATION_MARKER_FPS: {
      ...FPS_IN,
      name: 'ELEVATION_MARKER_FPS',
      category: 'Annotation',
      standard: 'NCS / AIA (in)',
      basePoint: { x: 0, y: 0 },
      description: 'NCS interior/exterior elevation pointer symbol (FPS)',
      attributes: [
        { tag: 'ELEV', prompt: 'Elevation No.', defaultValue: '1' },
        { tag: 'SHEET', prompt: 'Sheet Ref', defaultValue: 'A2.01' },
      ],
      entities: [
        blkCircle('blk_fps_em_c', 0, 0, 10, 'Continuous', 0.25),
        blkPolyline(
          'blk_fps_em_p',
          [
            { x: 0, y: 16 },
            { x: -9.5, y: 4 },
            { x: 9.5, y: 4 },
          ],
          true,
          'Continuous',
          0.25
        ),
      ],
    },
    DATUM_TRIANGLE_FPS: {
      ...FPS_IN,
      name: 'DATUM_TRIANGLE_FPS',
      category: 'Annotation',
      standard: 'AIA / Imperial (in)',
      basePoint: { x: 0, y: 0 },
      description: 'Finish floor / datum elevation target in Feet-Inches (FPS)',
      attributes: [{ tag: 'LEVEL', prompt: 'Elevation', defaultValue: 'FF +0\'-0"' }],
      entities: [
        blkPolyline(
          'blk_fps_dt_t',
          [
            { x: 0, y: 0 },
            { x: -6, y: 9 },
            { x: 6, y: 9 },
          ],
          true,
          'Continuous',
          0.25
        ),
        blkLine('blk_fps_dt_b', -8, 0, 28, 0, 'Continuous', 0.18),
      ],
    },
    REVISION_TRIANGLE_FPS: {
      ...FPS_IN,
      name: 'REVISION_TRIANGLE_FPS',
      category: 'Annotation',
      standard: 'AIA / Imperial (in)',
      basePoint: { x: 0, y: 0 },
      description: 'Imperial revision delta triangle tag (FPS)',
      attributes: [{ tag: 'REV', prompt: 'Revision', defaultValue: '1' }],
      entities: [
        blkPolyline(
          'blk_fps_rt_t',
          [
            { x: 0, y: 10 },
            { x: -8.66, y: -5 },
            { x: 8.66, y: -5 },
          ],
          true,
          'Continuous',
          0.25
        ),
      ],
    },
    SCALE_BAR_FEET: {
      ...FPS_IN,
      name: 'SCALE_BAR_FEET',
      category: 'Annotation',
      standard: 'AIA Graphic Scale (in)',
      basePoint: { x: 0, y: 0 },
      description: 'Imperial 0–4\'-0"–8\'-0" graphic bar scale (FPS)',
      entities: [
        blkRect('blk_fps_sb_o', 0, 0, 96, 5, 'Continuous', 0.25),
        blkLine('blk_fps_sb_1', 24, 0, 24, 5, 'Continuous', 0.18),
        blkLine('blk_fps_sb_2', 48, 0, 48, 5, 'Continuous', 0.18),
        blkLine('blk_fps_sb_m', 0, 2.5, 96, 2.5, 'Continuous', 0.13),
        blkText('blk_fps_sb_t0', 0, 7.5, '0', 4.5, 'center'),
        blkText('blk_fps_sb_t1', 48, 7.5, '4 FT', 4.5, 'center'),
        blkText('blk_fps_sb_t2', 96, 7.5, '8 FT', 4.5, 'center'),
      ],
    },
    DOOR_TAG_FPS: {
      ...FPS_IN,
      name: 'DOOR_TAG_FPS',
      category: 'Annotation',
      standard: 'NCS / AIA (in)',
      basePoint: { x: 0, y: 0 },
      description: 'Imperial oval/hex door tag symbol (FPS)',
      attributes: [{ tag: 'TAG', prompt: 'Door Mark', defaultValue: '101A' }],
      entities: [
        blkPolyline(
          'blk_fps_dtag',
          [
            { x: 10, y: 0 },
            { x: 5, y: 8 },
            { x: -5, y: 8 },
            { x: -10, y: 0 },
            { x: -5, y: -8 },
            { x: 5, y: -8 },
          ],
          true,
          'Continuous',
          0.22
        ),
      ],
    },

    // ── Electrical (FPS - NEMA / ANSI Inches) ───────────────────────────────────
    ELEC_OUTLET_120V_FPS: {
      ...FPS_IN,
      name: 'ELEC_OUTLET_120V_FPS',
      category: 'Electrical',
      standard: 'ANSI / NEMA Y32.9 (in)',
      basePoint: { x: 0, y: 0 },
      description: 'NEMA 120V duplex power receptacle symbol (FPS)',
      entities: [
        blkCircle('blk_fps_eo_c', 0, 0, 6, 'Continuous', 0.25),
        blkLine('blk_fps_eo_1', -2.5, -7.2, -2.5, 7.2, 'Continuous', 0.18),
        blkLine('blk_fps_eo_2', 2.5, -7.2, 2.5, 7.2, 'Continuous', 0.18),
      ],
    },
    ELEC_GFCI_FPS: {
      ...FPS_IN,
      name: 'ELEC_GFCI_FPS',
      category: 'Electrical',
      standard: 'ANSI / NEC (in)',
      basePoint: { x: 0, y: 0 },
      description: 'NEC GFCI weatherproof 120V duplex receptacle (FPS)',
      entities: [
        blkCircle('blk_fps_gf_c', 0, 0, 6, 'Continuous', 0.25),
        blkLine('blk_fps_gf_1', -2.5, -7.2, -2.5, 7.2, 'Continuous', 0.18),
        blkLine('blk_fps_gf_2', 2.5, -7.2, 2.5, 7.2, 'Continuous', 0.18),
        blkText('blk_fps_gf_t', 9, -2, 'GFI', 4.5, 'left'),
      ],
    },
    ELEC_SWITCH_1G_FPS: {
      ...FPS_IN,
      name: 'ELEC_SWITCH_1G_FPS',
      category: 'Electrical',
      standard: 'ANSI Y32.9 (in)',
      basePoint: { x: 0, y: 0 },
      description: 'NEC single-pole wall toggle switch (FPS)',
      entities: [
        blkCircle('blk_fps_sw_c', 0, 0, 3.5, 'Continuous', 0.25),
        blkLine('blk_fps_sw_a', 1.8, 3, 8.8, 11, 'Continuous', 0.25),
        blkLine('blk_fps_sw_t', 8.8, 11, 12, 9.2, 'Continuous', 0.25),
      ],
    },
    ELEC_CEILING_LIGHT_FPS: {
      ...FPS_IN,
      name: 'ELEC_CEILING_LIGHT_FPS',
      category: 'Electrical',
      standard: 'ANSI Y32.9 (in)',
      basePoint: { x: 0, y: 0 },
      description: 'Ø16" recessed ceiling downlight fixture (FPS)',
      entities: [
        blkCircle('blk_fps_cl_c', 0, 0, 8, 'Continuous', 0.25),
        blkLine('blk_fps_cl_1', -5.65, -5.65, 5.65, 5.65, 'Continuous', 0.18),
        blkLine('blk_fps_cl_2', -5.65, 5.65, 5.65, -5.65, 'Continuous', 0.18),
      ],
    },
    ELEC_TROFFER_2X4FT: {
      ...FPS_IN,
      name: 'ELEC_TROFFER_2X4FT',
      category: 'Electrical',
      standard: 'US Commercial 2x4ft (in)',
      basePoint: { x: 0, y: 0 },
      description: '2\'-0"x4\'-0" (24"x48") recessed LED troffer light (FPS)',
      entities: [
        blkRect('blk_fps_tr_r', -24, -12, 24, 12, 'Continuous', 0.22),
        blkLine('blk_fps_tr_d1', -24, -12, 24, 12, 'Dashed', 0.13),
        blkLine('blk_fps_tr_d2', -24, 12, 24, -12, 'Dashed', 0.13),
      ],
    },
    ELEC_PANEL_200A_FPS: {
      ...FPS_IN,
      name: 'ELEC_PANEL_200A_FPS',
      category: 'Electrical',
      standard: 'NEC / ANSI (in)',
      basePoint: { x: 0, y: 0 },
      description: '200A NEMA electrical distribution panelboard (FPS)',
      attributes: [{ tag: 'PANEL', prompt: 'Panel Designation', defaultValue: 'LP-1' }],
      entities: [
        blkRect('blk_fps_pb_r', -10, 0, 10, 6, 'Continuous', 0.25),
        blkPolyline(
          'blk_fps_pb_f',
          [
            { x: -10, y: 0 },
            { x: 10, y: 6 },
            { x: 10, y: 0 },
          ],
          true,
          'Continuous',
          0.2
        ),
      ],
    },
    ELEC_EARTH_GROUND_FPS: {
      ...FPS_IN,
      name: 'ELEC_EARTH_GROUND_FPS',
      category: 'Electrical',
      standard: 'IEEE 315 (in)',
      basePoint: { x: 0, y: 0 },
      description: 'IEEE 315 earth grounding terminal symbol (FPS)',
      entities: [
        blkLine('blk_fps_eg_v', 0, 9, 0, 0, 'Continuous', 0.22),
        blkLine('blk_fps_eg_1', -5.5, 0, 5.5, 0, 'Continuous', 0.25),
        blkLine('blk_fps_eg_2', -3.5, -2.5, 3.5, -2.5, 'Continuous', 0.22),
        blkLine('blk_fps_eg_3', -1.5, -5, 1.5, -5, 'Continuous', 0.2),
      ],
    },

    // ── Plumbing & HVAC (FPS - Inches) ──────────────────────────────────────────
    VALVE_GATE_FPS: {
      ...FPS_IN,
      name: 'VALVE_GATE_FPS',
      category: 'Plumbing & HVAC',
      standard: 'ASME / ANSI (in)',
      basePoint: { x: 0, y: 0 },
      description: 'ASME inline gate valve bowtie symbol (FPS)',
      entities: [
        blkPolyline(
          'blk_fps_vg_b',
          [
            { x: -7, y: 4.5 },
            { x: -7, y: -4.5 },
            { x: 7, y: 4.5 },
            { x: 7, y: -4.5 },
          ],
          true,
          'Continuous',
          0.25
        ),
        blkLine('blk_fps_vg_s', 0, 0, 0, 6.8, 'Continuous', 0.25),
        blkLine('blk_fps_vg_w', -3.5, 6.8, 3.5, 6.8, 'Continuous', 0.25),
      ],
    },
    VALVE_CHECK_FPS: {
      ...FPS_IN,
      name: 'VALVE_CHECK_FPS',
      category: 'Plumbing & HVAC',
      standard: 'ASME / ANSI (in)',
      basePoint: { x: 0, y: 0 },
      description: 'ASME inline swing check valve symbol (FPS)',
      entities: [
        blkLine('blk_fps_vc_1', -7, 4.5, -7, -4.5, 'Continuous', 0.25),
        blkLine('blk_fps_vc_2', 7, 4.5, 7, -4.5, 'Continuous', 0.25),
        blkLine('blk_fps_vc_d', -7, 4.5, 7, -4.5, 'Continuous', 0.25),
        blkCircle('blk_fps_vc_o', 7, -4.5, 1.4, 'Continuous', 0.25),
      ],
    },
    PUMP_CENTRIFUGAL_FPS: {
      ...FPS_IN,
      name: 'PUMP_CENTRIFUGAL_FPS',
      category: 'Plumbing & HVAC',
      standard: 'ASME / ASHRAE (in)',
      basePoint: { x: 0, y: 0 },
      description: 'ASHRAE centrifugal hydronic pump symbol (FPS)',
      entities: [
        blkCircle('blk_fps_pm_c', 0, 0, 8.5, 'Continuous', 0.25),
        blkPolyline(
          'blk_fps_pm_t',
          [
            { x: 8.5, y: 0 },
            { x: -4.25, y: 7.36 },
            { x: -4.25, y: -7.36 },
          ],
          true,
          'Continuous',
          0.25
        ),
      ],
    },
    HVAC_DIFFUSER_24IN: {
      ...FPS_IN,
      name: 'HVAC_DIFFUSER_24IN',
      category: 'Plumbing & HVAC',
      standard: 'ASHRAE 2x2ft (in)',
      basePoint: { x: 0, y: 0 },
      description: '24"x24" (2\'-0"x2\'-0") 4-way ceiling supply diffuser (FPS)',
      entities: [
        blkRect('blk_fps_df_o', -12, -12, 12, 12, 'Continuous', 0.22),
        blkRect('blk_fps_df_i', -6, -6, 6, 6, 'Continuous', 0.18),
        blkLine('blk_fps_df_d1', -12, -12, 12, 12, 'Continuous', 0.13),
        blkLine('blk_fps_df_d2', -12, 12, 12, -12, 'Continuous', 0.13),
      ],
    },
    PIPE_FLANGE_4IN_FPS: {
      ...FPS_IN,
      name: 'PIPE_FLANGE_4IN_FPS',
      category: 'Plumbing & HVAC',
      standard: 'ASME B16.5 Class 150 (in)',
      basePoint: { x: 0, y: 0 },
      description: '4" NPS ASME B16.5 Class 150 pipe flange (FPS)',
      entities: [
        blkCircle('blk_fps_fl_od', 0, 0, 4.5, 'Continuous', 0.25),
        blkCircle('blk_fps_fl_pc', 0, 0, 3.75, 'Center', 0.13),
        blkCircle('blk_fps_fl_id', 0, 0, 2.25, 'Continuous', 0.25),
        blkCircle('blk_fps_fl_b1', 3.75, 0, 0.375, 'Continuous', 0.18),
        blkCircle('blk_fps_fl_b2', 0, 3.75, 0.375, 'Continuous', 0.18),
        blkCircle('blk_fps_fl_b3', -3.75, 0, 0.375, 'Continuous', 0.18),
        blkCircle('blk_fps_fl_b4', 0, -3.75, 0.375, 'Continuous', 0.18),
      ],
    },

    // ── Mechanical (FPS - ASME / Unified Inch) ──────────────────────────────────
    HEX_BOLT_5_8_UNC: {
      ...FPS_IN,
      name: 'HEX_BOLT_5_8_UNC',
      category: 'Mechanical',
      standard: 'ASME B18.2.1 5/8"-11 (in)',
      basePoint: { x: 0, y: 0 },
      description: '5/8"-11 UNC hex cap screw head top view (FPS)',
      entities: [
        blkPolyline(
          'blk_fps_hb_h',
          [
            { x: 0.541, y: 0 },
            { x: 0.2705, y: 0.4688 },
            { x: -0.2705, y: 0.4688 },
            { x: -0.541, y: 0 },
            { x: -0.2705, y: -0.4688 },
            { x: 0.2705, y: -0.4688 },
          ],
          true,
          'Continuous',
          0.25
        ),
        blkCircle('blk_fps_hb_c', 0, 0, 0.46, 'Continuous', 0.13),
        blkCircle('blk_fps_hb_s', 0, 0, 0.3125, 'Dashed', 0.13),
      ],
    },
    HEX_NUT_5_8_UNC: {
      ...FPS_IN,
      name: 'HEX_NUT_5_8_UNC',
      category: 'Mechanical',
      standard: 'ASME B18.2.2 5/8"-11 (in)',
      basePoint: { x: 0, y: 0 },
      description: '5/8"-11 UNC heavy hex nut top view (FPS)',
      entities: [
        blkPolyline(
          'blk_fps_hn_h',
          [
            { x: 0.541, y: 0 },
            { x: 0.2705, y: 0.4688 },
            { x: -0.2705, y: 0.4688 },
            { x: -0.541, y: 0 },
            { x: -0.2705, y: -0.4688 },
            { x: 0.2705, y: -0.4688 },
          ],
          true,
          'Continuous',
          0.25
        ),
        blkCircle('blk_fps_hn_ch', 0, 0, 0.46, 'Continuous', 0.13),
        blkCircle('blk_fps_hn_th', 0, 0, 0.3125, 'Continuous', 0.2),
      ],
    },
    WELD_SYMBOL_FILLET_FPS: {
      ...FPS_IN,
      name: 'WELD_SYMBOL_FILLET_FPS',
      category: 'Mechanical',
      standard: 'AWS A2.4 (in)',
      basePoint: { x: 0, y: 0 },
      description: 'AWS A2.4 Imperial fillet weld callout symbol (FPS)',
      attributes: [{ tag: 'SIZE', prompt: 'Weld Size (in)', defaultValue: '1/4"' }],
      entities: [
        blkLine('blk_fps_wl_r', 0, 0, 16, 0, 'Continuous', 0.25),
        blkLine('blk_fps_wl_t1', 16, 0, 20, 4, 'Continuous', 0.18),
        blkLine('blk_fps_wl_t2', 16, 0, 20, -4, 'Continuous', 0.18),
        blkPolyline(
          'blk_fps_wl_tri',
          [
            { x: 4.5, y: 0 },
            { x: 4.5, y: -5 },
            { x: 9.5, y: 0 },
          ],
          true,
          'Continuous',
          0.25
        ),
      ],
    },
    SURFACE_FINISH_FPS: {
      ...FPS_IN,
      name: 'SURFACE_FINISH_FPS',
      category: 'Mechanical',
      standard: 'ASME B46.1 (in)',
      basePoint: { x: 0, y: 0 },
      description: 'ASME B46.1 surface texture callout symbol (μin)',
      attributes: [{ tag: 'RA', prompt: 'Finish (μin)', defaultValue: '63' }],
      entities: [
        blkLine('blk_fps_sf_1', 0, 0, -3.5, 6, 'Continuous', 0.22),
        blkLine('blk_fps_sf_2', 0, 0, 7.5, 12.5, 'Continuous', 0.22),
        blkLine('blk_fps_sf_c', -3.5, 6, 3.8, 6, 'Continuous', 0.18),
      ],
    },
    CENTER_CROSS_FPS: {
      ...FPS_IN,
      name: 'CENTER_CROSS_FPS',
      category: 'Mechanical',
      standard: 'ASME Y14.5 (in)',
      basePoint: { x: 0, y: 0 },
      description: 'ASME precision datum target crosshair Ø9" (FPS)',
      entities: [
        blkCircle('blk_fps_cc_c', 0, 0, 4.5, 'Continuous', 0.18),
        blkLine('blk_fps_cc_h', -8.5, 0, 8.5, 0, 'Center', 0.13),
        blkLine('blk_fps_cc_v', 0, -8.5, 0, 8.5, 'Center', 0.13),
      ],
    },

    // ── Civil & Railway (FPS - Survey Feet) ─────────────────────────────────────
    BENCHMARK_BM_FPS: {
      ...FPS_FT,
      name: 'BENCHMARK_BM_FPS',
      category: 'Civil',
      standard: 'US Survey (ft)',
      basePoint: { x: 0, y: 0 },
      description: 'US Survey control monument / benchmark target (FPS - ft)',
      attributes: [{ tag: 'EL', prompt: 'Benchmark Elevation (ft)', defaultValue: 'EL 100.00\'' }],
      entities: [
        blkCircle('blk_fps_bm_c', 0, 0, 1.5, 'Continuous', 0.25),
        blkLine('blk_fps_bm_h', -2.2, 0, 2.2, 0, 'Continuous', 0.18),
        blkLine('blk_fps_bm_v', 0, -2.2, 0, 2.2, 'Continuous', 0.18),
        blkPolyline(
          'blk_fps_bm_q',
          [
            { x: 0, y: 0 },
            { x: 1.5, y: 0 },
            { x: 0, y: 1.5 },
          ],
          true,
          'Continuous',
          0.25
        ),
      ],
    },
    TREE_CANOPY_8FT: {
      ...FPS_FT,
      name: 'TREE_CANOPY_8FT',
      category: 'Civil',
      standard: 'US Site Plan (ft)',
      basePoint: { x: 0, y: 0 },
      description: 'Ø8\'-0" site & landscape tree canopy symbol (FPS - ft)',
      entities: [
        blkCircle('blk_fps_tr_t', 0, 0, 0.55, 'Continuous', 0.3),
        blkPolyline(
          'blk_fps_tr_c',
          [
            { x: 4.0, y: 0 },
            { x: 3.6, y: 1.75 },
            { x: 2.45, y: 3.1 },
            { x: 0.85, y: 3.9 },
            { x: -1.05, y: 3.85 },
            { x: -2.75, y: 2.85 },
            { x: -3.8, y: 1.25 },
            { x: -3.85, y: -0.8 },
            { x: -2.95, y: -2.6 },
            { x: -1.25, y: -3.7 },
            { x: 0.8, y: -3.85 },
            { x: 2.6, y: -2.9 },
            { x: 3.7, y: -1.4 },
          ],
          true,
          'Continuous',
          0.25
        ),
      ],
    },
    PARKING_STALL_9X18FT: {
      ...FPS_FT,
      name: 'PARKING_STALL_9X18FT',
      category: 'Civil',
      standard: 'MUTCD / US Standard (ft)',
      basePoint: { x: 0, y: 0 },
      description: '9\'-0"x18\'-0" US standard parking stall w/ wheel stop (FPS - ft)',
      entities: [
        blkLine('blk_fps_pk_l', 0, 0, 0, 18, 'Continuous', 0.25),
        blkLine('blk_fps_pk_t', 0, 18, 9, 18, 'Continuous', 0.25),
        blkLine('blk_fps_pk_r', 9, 18, 9, 0, 'Continuous', 0.25),
        blkRect('blk_fps_pk_w', 1.5, 15.8, 7.5, 16.4, 'Continuous', 0.18),
      ],
    },
    VEHICLE_SEDAN_FPS: {
      ...FPS_FT,
      name: 'VEHICLE_SEDAN_FPS',
      category: 'Civil',
      standard: 'US Design Vehicle (ft)',
      basePoint: { x: 0, y: 0 },
      description: '16\'-0"x6\'-3" US passenger sedan design vehicle (FPS - ft)',
      entities: [
        blkRect('blk_fps_car_b', -3.1, 0, 3.1, 16, 'Continuous', 0.25),
        blkRect('blk_fps_car_r', -2.5, 4, 2.5, 10.5, 'Continuous', 0.18),
        blkLine('blk_fps_car_w', -2.6, 11.4, 2.6, 11.4, 'Continuous', 0.18),
      ],
    },
    MANHOLE_3FT_FPS: {
      ...FPS_FT,
      name: 'MANHOLE_3FT_FPS',
      category: 'Civil',
      standard: 'US Civil (ft)',
      basePoint: { x: 0, y: 0 },
      description: 'Ø3\'-0" storm/sanitary sewer manhole cover (FPS - ft)',
      attributes: [{ tag: 'MH_ID', prompt: 'Structure ID', defaultValue: 'SMH-1' }],
      entities: [
        blkCircle('blk_fps_mh_o', 0, 0, 1.5, 'Continuous', 0.3),
        blkCircle('blk_fps_mh_i', 0, 0, 1.05, 'Continuous', 0.18),
        blkLine('blk_fps_mh_x', -1.5, 0, 1.5, 0, 'Dashed', 0.13),
      ],
    },
    RAIL_SIGNAL_FPS: {
      ...FPS_FT,
      name: 'RAIL_SIGNAL_FPS',
      category: 'Railway & Transport',
      standard: 'AREMA Railway (ft)',
      basePoint: { x: 0, y: 0 },
      description: 'AREMA 3-aspect wayside railroad signal mast (FPS - ft)',
      attributes: [{ tag: 'SIG_NO', prompt: 'Signal Mast ID', defaultValue: 'SIG-12W' }],
      entities: [
        blkLine('blk_fps_rs_b', -0.75, -0.8, 0.75, -0.8, 'Continuous', 0.3),
        blkLine('blk_fps_rs_m', 0, -0.8, 0, 2.0, 'Continuous', 0.25),
        blkCircle('blk_fps_rs_1', 0, 2.65, 0.52, 'Continuous', 0.25),
        blkCircle('blk_fps_rs_2', 0, 3.75, 0.52, 'Continuous', 0.25),
        blkCircle('blk_fps_rs_3', 0, 4.85, 0.52, 'Continuous', 0.25),
      ],
    },
    RAIL_TRACK_STD_4FT8_5: {
      ...FPS_FT,
      name: 'RAIL_TRACK_STD_4FT8_5',
      category: 'Railway & Transport',
      standard: 'AREMA 4\'-8.5" Std Gauge (ft)',
      basePoint: { x: 0, y: 0 },
      description: 'AREMA 4\'-8.5" (4.708 ft) standard gauge railroad crosstie (FPS - ft)',
      entities: [
        blkRect('blk_fps_tie_t', -4.25, -0.375, 4.25, 0.375, 'Continuous', 0.22),
        blkLine('blk_fps_tie_r1', -2.354, -1.5, -2.354, 1.5, 'Continuous', 0.35),
        blkLine('blk_fps_tie_r2', 2.354, -1.5, 2.354, 1.5, 'Continuous', 0.35),
        blkLine('blk_fps_tie_cl', 0, -1.5, 0, 1.5, 'Center', 0.13),
      ],
    },
    TITLE_BLOCK_ARCHD_FPS: {
      ...FPS_IN,
      name: 'TITLE_BLOCK_ARCHD_FPS',
      category: 'General',
      standard: 'ASME Y14.1 Arch D (in)',
      basePoint: { x: 0, y: 0 },
      description: 'US Arch D (36"x24") drawing border & engineering title block (FPS - in)',
      attributes: [
        { tag: 'PROJECT', prompt: 'Project Name', defaultValue: 'IMPERIAL CAD PROJECT' },
        { tag: 'SHEET', prompt: 'Sheet No.', defaultValue: 'A-101' },
      ],
      entities: [
        blkRect('blk_tb_fps_o', 0, 0, 36, 24, 'Continuous', 0.25),
        blkRect('blk_tb_fps_i', 1, 0.5, 35.5, 23.5, 'Continuous', 0.35),
        blkRect('blk_tb_fps_box', 27.5, 0.5, 35.5, 23.5, 'Continuous', 0.25),
        blkLine('blk_tb_fps_r1', 27.5, 4.5, 35.5, 4.5, 'Continuous', 0.18),
        blkLine('blk_tb_fps_r2', 27.5, 8.5, 35.5, 8.5, 'Continuous', 0.18),
        blkText('blk_tb_fps_t', 31.5, 6.2, 'FPS ARCH D (in)', 0.45, 'center'),
      ],
    },
  };
}

export function createUniversalPresetBlocks(
  system: 'SI' | 'FPS' | 'BOTH' = 'BOTH'
): Record<string, BlockDefinition> {
  if (system === 'SI') return createUniversalSIBlocks();
  if (system === 'FPS') return createUniversalFPSBlocks();
  return {
    ...createUniversalSIBlocks(),
    ...createUniversalFPSBlocks(),
  };
}
