import { degToRad, dist, polygonShoelaceArea } from './math';
import type {
  HatchDefinitionLine,
  HatchEntity,
  HatchGradientType,
  HatchOriginMode,
  HatchPatternName,
  Point2D,
} from './types';

export type HatchCategory =
  | 'All'
  | 'Solid & Gradient'
  | 'ANSI'
  | 'ISO'
  | 'Architectural'
  | 'Civil & Geology'
  | 'Geometric & Other'
  | 'User Defined';

export type ProceduralHatchKind =
  | 'concrete'
  | 'sacncr'
  | 'gravel'
  | 'sand'
  | 'dots'
  | 'plast'
  | 'plasti'
  | 'grass'
  | 'swamp'
  | 'insul';

export interface PatLineSpec {
  angleDeg: number;
  originX: number;
  originY: number;
  deltaX: number;
  deltaY: number;
  dashes?: number[];
}

export interface HatchPatternMeta {
  id: HatchPatternName;
  label: string;
  category: Exclude<HatchCategory, 'All'>;
  description: string;
  patLines?: PatLineSpec[];
  proceduralKind?: ProceduralHatchKind;
}

export const HATCH_CATEGORIES: HatchCategory[] = [
  'All',
  'Solid & Gradient',
  'ANSI',
  'ISO',
  'Architectural',
  'Civil & Geology',
  'Geometric & Other',
  'User Defined',
];

const S3_2 = Math.sqrt(3) / 2;

export const HATCH_PATTERN_CATALOG: HatchPatternMeta[] = [
  // Solid & Gradient
  {
    id: 'SOLID',
    label: 'SOLID',
    category: 'Solid & Gradient',
    description: 'Uniform solid color area fill',
  },
  {
    id: 'GRADIENT',
    label: 'GRADIENT',
    category: 'Solid & Gradient',
    description: '1-color or 2-color smooth gradient shading',
  },

  // ANSI Standard Patterns
  {
    id: 'ANSI31',
    label: 'ANSI31',
    category: 'ANSI',
    description: 'ANSI Iron, Brick, Stone masonry (45° diagonal)',
    patLines: [{ angleDeg: 45, originX: 0, originY: 0, deltaX: 0, deltaY: 1.0 }],
  },
  {
    id: 'ANSI32',
    label: 'ANSI32',
    category: 'ANSI',
    description: 'ANSI Steel paired diagonal section',
    patLines: [
      { angleDeg: 45, originX: 0, originY: 0, deltaX: 0, deltaY: 1.45 },
      { angleDeg: 45, originX: 0.34, originY: 0, deltaX: 0, deltaY: 1.45 },
    ],
  },
  {
    id: 'ANSI33',
    label: 'ANSI33',
    category: 'ANSI',
    description: 'ANSI Bronze, Brass, Copper alternating solid & dashed',
    patLines: [
      { angleDeg: 45, originX: 0, originY: 0, deltaX: 0, deltaY: 1.25 },
      { angleDeg: 45, originX: 0.34, originY: 0, deltaX: 0, deltaY: 1.25, dashes: [0.72, -0.42] },
    ],
  },
  {
    id: 'ANSI34',
    label: 'ANSI34',
    category: 'ANSI',
    description: 'ANSI Rubber, Plastic, Electrical insulation (4-band)',
    patLines: [
      { angleDeg: 45, originX: 0, originY: 0, deltaX: 0, deltaY: 2.2 },
      { angleDeg: 45, originX: 0.25, originY: 0, deltaX: 0, deltaY: 2.2 },
      { angleDeg: 45, originX: 0.5, originY: 0, deltaX: 0, deltaY: 2.2 },
      { angleDeg: 45, originX: 0.75, originY: 0, deltaX: 0, deltaY: 2.2 },
    ],
  },
  {
    id: 'ANSI35',
    label: 'ANSI35',
    category: 'ANSI',
    description: 'ANSI Fire brick, Refractory material (solid + dash-dot)',
    patLines: [
      { angleDeg: 45, originX: 0, originY: 0, deltaX: 0, deltaY: 1.35 },
      { angleDeg: 45, originX: 0.36, originY: 0, deltaX: 0, deltaY: 1.35, dashes: [0.95, -0.28, 0, -0.28] },
    ],
  },
  {
    id: 'ANSI36',
    label: 'ANSI36',
    category: 'ANSI',
    description: 'ANSI Marble, Slate, Glass (triple diagonal)',
    patLines: [
      { angleDeg: 45, originX: 0, originY: 0, deltaX: 0, deltaY: 1.85 },
      { angleDeg: 45, originX: 0.28, originY: 0, deltaX: 0, deltaY: 1.85 },
      { angleDeg: 45, originX: 0.56, originY: 0, deltaX: 0, deltaY: 1.85 },
    ],
  },
  {
    id: 'ANSI37',
    label: 'ANSI37',
    category: 'ANSI',
    description: 'ANSI Lead, Zinc, Magnesium crosshatch',
    patLines: [
      { angleDeg: 45, originX: 0, originY: 0, deltaX: 0, deltaY: 1.05 },
      { angleDeg: 135, originX: 0, originY: 0, deltaX: 0, deltaY: 1.05 },
    ],
  },
  {
    id: 'ANSI38',
    label: 'ANSI38',
    category: 'ANSI',
    description: 'ANSI Aluminum (diagonal + dashed perpendicular)',
    patLines: [
      { angleDeg: 45, originX: 0, originY: 0, deltaX: 0, deltaY: 1.15 },
      { angleDeg: 135, originX: 0, originY: 0, deltaX: 0, deltaY: 1.15, dashes: [0.65, -0.38] },
    ],
  },

  // ISO Standard Patterns
  {
    id: 'ISO02W100',
    label: 'ACAD_ISO02W100',
    category: 'ISO',
    description: 'ISO Dashed line fill',
    patLines: [{ angleDeg: 0, originX: 0, originY: 0, deltaX: 0, deltaY: 0.95, dashes: [1.2, -0.4] }],
  },
  {
    id: 'ISO03W100',
    label: 'ACAD_ISO03W100',
    category: 'ISO',
    description: 'ISO Dashed wide-space fill',
    patLines: [{ angleDeg: 0, originX: 0, originY: 0, deltaX: 0, deltaY: 0.95, dashes: [1.2, -1.0] }],
  },
  {
    id: 'ISO04W100',
    label: 'ACAD_ISO04W100',
    category: 'ISO',
    description: 'ISO Long-dash dot pattern',
    patLines: [{ angleDeg: 0, originX: 0, originY: 0, deltaX: 0, deltaY: 0.95, dashes: [1.75, -0.35, 0, -0.35] }],
  },
  {
    id: 'ISO07W100',
    label: 'ACAD_ISO07W100',
    category: 'ISO',
    description: 'ISO Dotted grid fill',
    patLines: [{ angleDeg: 0, originX: 0, originY: 0, deltaX: 0, deltaY: 0.78, dashes: [0, -0.52] }],
  },

  // Architectural Patterns
  {
    id: 'BRICK',
    label: 'BRICK',
    category: 'Architectural',
    description: 'Masonry running bond brick course',
    patLines: [
      { angleDeg: 0, originX: 0, originY: 0, deltaX: 0, deltaY: 0.72 },
      { angleDeg: 90, originX: 0, originY: 0, deltaX: 0.72, deltaY: 1.44, dashes: [0.72, -0.72] },
    ],
  },
  {
    id: 'AR-B816',
    label: 'AR-B816',
    category: 'Architectural',
    description: '8x16 Concrete Masonry Unit (CMU) running bond',
    patLines: [
      { angleDeg: 0, originX: 0, originY: 0, deltaX: 0, deltaY: 0.92 },
      { angleDeg: 90, originX: 0, originY: 0, deltaX: 0.92, deltaY: 1.84, dashes: [0.92, -0.92] },
    ],
  },
  {
    id: 'AR-B816C',
    label: 'AR-B816C',
    category: 'Architectural',
    description: '8x16 Concrete Block with mortar joint',
    patLines: [
      { angleDeg: 0, originX: 0, originY: 0, deltaX: 0, deltaY: 1.0 },
      { angleDeg: 0, originX: 0, originY: 0.16, deltaX: 0, deltaY: 1.0 },
      { angleDeg: 90, originX: 0, originY: 0.16, deltaX: 1.0, deltaY: 2.0, dashes: [0.84, -1.16] },
    ],
  },
  {
    id: 'AR-B88',
    label: 'AR-B88',
    category: 'Architectural',
    description: '8x8 Square architectural block staggered',
    patLines: [
      { angleDeg: 0, originX: 0, originY: 0, deltaX: 0, deltaY: 0.95 },
      { angleDeg: 90, originX: 0, originY: 0, deltaX: 0.95, deltaY: 0.95, dashes: [0.95, -0.95] },
    ],
  },
  {
    id: 'AR-BRSTD',
    label: 'AR-BRSTD',
    category: 'Architectural',
    description: 'Standard modular brick in running bond',
    patLines: [
      { angleDeg: 0, originX: 0, originY: 0, deltaX: 0, deltaY: 0.56 },
      { angleDeg: 90, originX: 0, originY: 0, deltaX: 0.56, deltaY: 1.5, dashes: [0.56, -0.56] },
    ],
  },
  {
    id: 'AR-CONC',
    label: 'AR-CONC',
    category: 'Architectural',
    description: 'Architectural Concrete aggregate triangles & sand',
    proceduralKind: 'concrete',
  },
  {
    id: 'AR-HBONE',
    label: 'AR-HBONE',
    category: 'Architectural',
    description: 'Herringbone brick & stone pavers',
    patLines: [
      { angleDeg: 45, originX: 0, originY: 0, deltaX: 0.65, deltaY: 0.65, dashes: [1.95, -0.65] },
      { angleDeg: -45, originX: 0, originY: 0, deltaX: -0.65, deltaY: 0.65, dashes: [1.95, -0.65] },
    ],
  },
  {
    id: 'AR-PARQ1',
    label: 'AR-PARQ1',
    category: 'Architectural',
    description: '2x12 Parquet hardwood floor tiles',
    patLines: [
      { angleDeg: 0, originX: 0, originY: 0, deltaX: 1.5, deltaY: 1.5, dashes: [1.5, -1.5] },
      { angleDeg: 0, originX: 0, originY: 0.5, deltaX: 1.5, deltaY: 1.5, dashes: [1.5, -1.5] },
      { angleDeg: 0, originX: 0, originY: 1.0, deltaX: 1.5, deltaY: 1.5, dashes: [1.5, -1.5] },
      { angleDeg: 90, originX: 0, originY: 0, deltaX: 1.5, deltaY: 1.5, dashes: [1.5, -1.5] },
      { angleDeg: 90, originX: 0.5, originY: 0, deltaX: 1.5, deltaY: 1.5, dashes: [1.5, -1.5] },
      { angleDeg: 90, originX: 1.0, originY: 0, deltaX: 1.5, deltaY: 1.5, dashes: [1.5, -1.5] },
    ],
  },
  {
    id: 'AR-RROOF',
    label: 'AR-RROOF',
    category: 'Architectural',
    description: 'Roofing tiles / corrugated lap texture',
    patLines: [
      { angleDeg: 0, originX: 0, originY: 0, deltaX: 0, deltaY: 0.72 },
      { angleDeg: 90, originX: 0, originY: 0, deltaX: 0, deltaY: 1.15, dashes: [0.28, -0.44] },
    ],
  },
  {
    id: 'AR-RSHKE',
    label: 'AR-RSHKE',
    category: 'Architectural',
    description: 'Wood roof shingles & shakes',
    patLines: [
      { angleDeg: 0, originX: 0, originY: 0, deltaX: 0, deltaY: 1.1 },
      { angleDeg: 90, originX: 0, originY: 0, deltaX: 1.1, deltaY: 1.35, dashes: [1.1, -1.1] },
      { angleDeg: 90, originX: 0.72, originY: 0, deltaX: 1.1, deltaY: 1.35, dashes: [1.1, -1.1] },
    ],
  },
  {
    id: 'AR-SAND',
    label: 'AR-SAND',
    category: 'Architectural',
    description: 'Architectural Sand & mortar stipple',
    proceduralKind: 'sand',
  },

  // Civil & Geology Patterns
  {
    id: 'DOLMIT',
    label: 'DOLMIT',
    category: 'Civil & Geology',
    description: 'Dolomite geological strata (paired vertical joints)',
    patLines: [
      { angleDeg: 0, originX: 0, originY: 0, deltaX: 0, deltaY: 0.95 },
      { angleDeg: 90, originX: 0, originY: 0, deltaX: 0.95, deltaY: 2.1, dashes: [0.95, -0.95] },
      { angleDeg: 90, originX: 0.22, originY: 0, deltaX: 0.95, deltaY: 2.1, dashes: [0.95, -0.95] },
    ],
  },
  {
    id: 'EARTH',
    label: 'EARTH',
    category: 'Civil & Geology',
    description: 'Subterranean earth alternating triad hatch',
    patLines: [
      { angleDeg: 0, originX: 0, originY: 0, deltaX: 0.9, deltaY: 0.9, dashes: [0.9, -0.9] },
      { angleDeg: 0, originX: 0, originY: 0.28, deltaX: 0.9, deltaY: 0.9, dashes: [0.9, -0.9] },
      { angleDeg: 0, originX: 0, originY: 0.56, deltaX: 0.9, deltaY: 0.9, dashes: [0.9, -0.9] },
      { angleDeg: 90, originX: 0, originY: 0, deltaX: 0.9, deltaY: 0.9, dashes: [0.9, -0.9] },
      { angleDeg: 90, originX: 0.28, originY: 0, deltaX: 0.9, deltaY: 0.9, dashes: [0.9, -0.9] },
      { angleDeg: 90, originX: 0.56, originY: 0, deltaX: 0.9, deltaY: 0.9, dashes: [0.9, -0.9] },
    ],
  },
  {
    id: 'GRASS',
    label: 'GRASS',
    category: 'Civil & Geology',
    description: 'Landscaping & turf grass tufts',
    proceduralKind: 'grass',
  },
  {
    id: 'GRAVEL',
    label: 'GRAVEL',
    category: 'Civil & Geology',
    description: 'Railway ballast, crushed stone & gravel bed',
    proceduralKind: 'gravel',
  },
  {
    id: 'MUDST',
    label: 'MUDST',
    category: 'Civil & Geology',
    description: 'Mudstone & shale alternating solid/dashed layers',
    patLines: [
      { angleDeg: 0, originX: 0, originY: 0, deltaX: 0, deltaY: 0.85 },
      { angleDeg: 0, originX: 0, originY: 0.34, deltaX: 0.6, deltaY: 0.85, dashes: [0.65, -0.45] },
    ],
  },
  {
    id: 'SACNCR',
    label: 'SACNCR',
    category: 'Civil & Geology',
    description: 'Section concrete aggregate fill (ANSI style)',
    proceduralKind: 'sacncr',
  },
  {
    id: 'SWAMP',
    label: 'SWAMP',
    category: 'Civil & Geology',
    description: 'Marsh, wetland & swamp reed tufts',
    proceduralKind: 'swamp',
  },

  // Geometric & Other Patterns
  {
    id: 'BOX',
    label: 'BOX',
    category: 'Geometric & Other',
    description: 'Nested rectangular box tiles',
    patLines: [
      { angleDeg: 0, originX: 0, originY: 0, deltaX: 0, deltaY: 1.25, dashes: [0.82, -0.43] },
      { angleDeg: 0, originX: 0, originY: 0.82, deltaX: 0, deltaY: 1.25, dashes: [0.82, -0.43] },
      { angleDeg: 90, originX: 0, originY: 0, deltaX: 0, deltaY: 1.25, dashes: [0.82, -0.43] },
      { angleDeg: 90, originX: 0.82, originY: 0, deltaX: 0, deltaY: 1.25, dashes: [0.82, -0.43] },
    ],
  },
  {
    id: 'CROSS',
    label: 'CROSS',
    category: 'Geometric & Other',
    description: '45° Diagonal crisscross mesh',
    patLines: [
      { angleDeg: 45, originX: 0, originY: 0, deltaX: 0, deltaY: 1.0 },
      { angleDeg: -45, originX: 0, originY: 0, deltaX: 0, deltaY: 1.0 },
    ],
  },
  {
    id: 'DASH',
    label: 'DASH',
    category: 'Geometric & Other',
    description: 'Staggered horizontal dashed lines',
    patLines: [{ angleDeg: 0, originX: 0, originY: 0, deltaX: 0.6, deltaY: 0.68, dashes: [0.72, -0.48] }],
  },
  {
    id: 'DOTS',
    label: 'DOTS',
    category: 'Geometric & Other',
    description: 'Regular precision dot matrix',
    proceduralKind: 'dots',
  },
  {
    id: 'FLEX',
    label: 'FLEX',
    category: 'Geometric & Other',
    description: 'Flexible diagonal cross-weave',
    patLines: [
      { angleDeg: 45, originX: 0, originY: 0, deltaX: 0, deltaY: 1.05, dashes: [0.7, -0.35] },
      { angleDeg: -45, originX: 0, originY: 0, deltaX: 0, deltaY: 1.05, dashes: [0.7, -0.35] },
    ],
  },
  {
    id: 'GRATE',
    label: 'GRATE',
    category: 'Geometric & Other',
    description: 'Industrial metal floor grating',
    patLines: [
      { angleDeg: 0, originX: 0, originY: 0, deltaX: 0, deltaY: 0.42 },
      { angleDeg: 90, originX: 0, originY: 0, deltaX: 0, deltaY: 1.26 },
    ],
  },
  {
    id: 'GRID',
    label: 'GRID',
    category: 'Geometric & Other',
    description: 'Orthogonal square grid',
    patLines: [
      { angleDeg: 0, originX: 0, originY: 0, deltaX: 0, deltaY: 1.0 },
      { angleDeg: 90, originX: 0, originY: 0, deltaX: 0, deltaY: 1.0 },
    ],
  },
  {
    id: 'HEX',
    label: 'HEX',
    category: 'Geometric & Other',
    description: 'Hexagonal honeycomb tile',
    patLines: [
      { angleDeg: 0, originX: 0, originY: 0, deltaX: 0.96, deltaY: 0.64 * S3_2, dashes: [0.64, -1.28] },
      { angleDeg: 120, originX: 0, originY: 0, deltaX: 0.96, deltaY: 0.64 * S3_2, dashes: [0.64, -1.28] },
      { angleDeg: 60, originX: 0.64, originY: 0, deltaX: 0.96, deltaY: 0.64 * S3_2, dashes: [0.64, -1.28] },
    ],
  },
  {
    id: 'HONEY',
    label: 'HONEY',
    category: 'Geometric & Other',
    description: 'Honeycomb cellular structure',
    patLines: [
      { angleDeg: 0, originX: 0, originY: 0, deltaX: 1.125, deltaY: 0.75 * S3_2, dashes: [0.75, -1.5] },
      { angleDeg: 120, originX: 0, originY: 0, deltaX: 1.125, deltaY: 0.75 * S3_2, dashes: [0.75, -1.5] },
      { angleDeg: 60, originX: 0.75, originY: 0, deltaX: 1.125, deltaY: 0.75 * S3_2, dashes: [0.75, -1.5] },
    ],
  },
  {
    id: 'HOUND',
    label: 'HOUND',
    category: 'Geometric & Other',
    description: 'Houndstooth geometric weave',
    patLines: [
      { angleDeg: 0, originX: 0, originY: 0, deltaX: 0.55, deltaY: 0.55, dashes: [0.82, -0.28] },
      { angleDeg: 90, originX: 0, originY: 0, deltaX: -0.55, deltaY: 0.55, dashes: [0.82, -0.28] },
    ],
  },
  {
    id: 'INSUL',
    label: 'INSUL',
    category: 'Geometric & Other',
    description: 'Thermal/acoustic batting insulation',
    proceduralKind: 'insul',
  },
  {
    id: 'LINE',
    label: 'LINE',
    category: 'Geometric & Other',
    description: 'Simple parallel horizontal lines',
    patLines: [{ angleDeg: 0, originX: 0, originY: 0, deltaX: 0, deltaY: 0.85 }],
  },
  {
    id: 'NET',
    label: 'NET',
    category: 'Geometric & Other',
    description: 'Fine rectangular square net',
    patLines: [
      { angleDeg: 0, originX: 0, originY: 0, deltaX: 0, deltaY: 0.72 },
      { angleDeg: 90, originX: 0, originY: 0, deltaX: 0, deltaY: 0.72 },
    ],
  },
  {
    id: 'NET3',
    label: 'NET3',
    category: 'Geometric & Other',
    description: 'Equilateral 3-way triangular mesh (0° / 60° / 120°)',
    patLines: [
      { angleDeg: 0, originX: 0, originY: 0, deltaX: 0, deltaY: 0.9 * S3_2 },
      { angleDeg: 60, originX: 0, originY: 0, deltaX: 0, deltaY: 0.9 * S3_2 },
      { angleDeg: 120, originX: 0, originY: 0, deltaX: 0, deltaY: 0.9 * S3_2 },
    ],
  },
  {
    id: 'PLAST',
    label: 'PLAST',
    category: 'Geometric & Other',
    description: 'Plaster stipple dense texture',
    proceduralKind: 'plast',
  },
  {
    id: 'PLASTI',
    label: 'PLASTI',
    category: 'Geometric & Other',
    description: 'Polished plastic & glass diagonal reflection lines',
    patLines: [
      { angleDeg: 60, originX: 0, originY: 0, deltaX: 0, deltaY: 1.5, dashes: [0.95, -0.35, 0.35, -0.6] },
      { angleDeg: 60, originX: 0.45, originY: 0.15, deltaX: 0, deltaY: 1.5, dashes: [0.5, -0.5, 0.25, -1.0] },
    ],
  },
  {
    id: 'SQUARE',
    label: 'SQUARE',
    category: 'Geometric & Other',
    description: 'Small spaced square array',
    patLines: [
      { angleDeg: 0, originX: 0, originY: 0, deltaX: 0, deltaY: 1.1, dashes: [0.62, -0.48] },
      { angleDeg: 0, originX: 0, originY: 0.62, deltaX: 0, deltaY: 1.1, dashes: [0.62, -0.48] },
      { angleDeg: 90, originX: 0, originY: 0, deltaX: 0, deltaY: 1.1, dashes: [0.62, -0.48] },
      { angleDeg: 90, originX: 0.62, originY: 0, deltaX: 0, deltaY: 1.1, dashes: [0.62, -0.48] },
    ],
  },
  {
    id: 'STEEL',
    label: 'STEEL',
    category: 'Geometric & Other',
    description: 'Heavy structural steel wide section',
    patLines: [
      { angleDeg: 45, originX: 0, originY: 0, deltaX: 0, deltaY: 1.55 },
      { angleDeg: 45, originX: 0.42, originY: 0, deltaX: 0, deltaY: 1.55 },
    ],
  },
  {
    id: 'TRANS',
    label: 'TRANS',
    category: 'Geometric & Other',
    description: 'Heat transfer & baffle alternating wave',
    patLines: [
      { angleDeg: 0, originX: 0, originY: 0, deltaX: 0.72, deltaY: 0.72, dashes: [0.72, -0.72] },
      { angleDeg: 45, originX: 0.72, originY: 0, deltaX: 0.509, deltaY: 0.509, dashes: [1.018, -1.018] },
    ],
  },
  {
    id: 'TRIANG',
    label: 'TRIANG',
    category: 'Geometric & Other',
    description: 'Equilateral spaced triangle mosaic',
    patLines: [
      { angleDeg: 60, originX: 0, originY: 0, deltaX: 1.0, deltaY: 0.866, dashes: [0.5, -0.5] },
      { angleDeg: 120, originX: 0.5, originY: 0, deltaX: 0.5, deltaY: 0.866, dashes: [0.5, -0.5] },
      { angleDeg: 0, originX: 0, originY: 0, deltaX: 1.0, deltaY: 0.866, dashes: [0.5, -0.5] },
    ],
  },
  {
    id: 'ZIGZAG',
    label: 'ZIGZAG',
    category: 'Geometric & Other',
    description: 'Chevron zigzag staircase weave',
    patLines: [
      { angleDeg: 45, originX: 0, originY: 0, deltaX: 0.65, deltaY: 0.65, dashes: [0.65, -0.65] },
      { angleDeg: -45, originX: 0.46, originY: 0.46, deltaX: -0.65, deltaY: 0.65, dashes: [0.65, -0.65] },
    ],
  },

  // User Defined
  {
    id: 'USER',
    label: 'USER DEFINED',
    category: 'User Defined',
    description: 'Custom line spacing & angle (supports Double cross-hatch)',
    patLines: [{ angleDeg: 0, originX: 0, originY: 0, deltaX: 0, deltaY: 1.0 }],
  },
];

export const HATCH_PATTERN_MAP: Record<string, HatchPatternMeta> = Object.fromEntries(
  HATCH_PATTERN_CATALOG.map((p) => [p.id, p])
);

export interface GradientPreset {
  id: HatchGradientType;
  label: string;
  shortLabel: string;
}

export const GRADIENT_PRESET_CATALOG: GradientPreset[] = [
  { id: 'linear', label: 'Linear', shortLabel: 'Linear' },
  { id: 'cylindrical', label: 'Cylindrical', shortLabel: 'Cyl' },
  { id: 'invcylindrical', label: 'Inv. Cylindrical', shortLabel: 'InvCyl' },
  { id: 'spherical', label: 'Spherical', shortLabel: 'Sphere' },
  { id: 'hemispherical', label: 'Hemispherical', shortLabel: 'Hemi' },
  { id: 'curved', label: 'Curved', shortLabel: 'Curved' },
];

export function getHatchPatternMeta(pattern: HatchPatternName | string): HatchPatternMeta {
  const key = String(pattern || 'ANSI31').toUpperCase();
  return HATCH_PATTERN_MAP[key] || HATCH_PATTERN_MAP.ANSI31;
}

/**
 * Compiles a HatchEntity's pattern, scale, angle, origin, customSpacing, and doubleHatch
 * into explicit AutoCAD-compatible HatchDefinitionLine[] families.
 */
export function compileHatchDefinitionLines(
  hatch: Pick<
    HatchEntity,
    'pattern' | 'scale' | 'angle' | 'origin' | 'doubleHatch' | 'customSpacing'
  >
): HatchDefinitionLine[] {
  if (hatch.pattern === 'SOLID' || hatch.pattern === 'GRADIENT') return [];
  const meta = getHatchPatternMeta(hatch.pattern);
  if (!meta.patLines || meta.patLines.length === 0) return [];

  const unitScale =
    hatch.pattern === 'USER'
      ? Math.max(1e-3, hatch.customSpacing ?? (hatch.scale || 100) * 0.65)
      : Math.max(1e-3, (hatch.scale || 100) * 0.65);

  const entityRotDeg = hatch.angle ?? 0;
  const entityRotRad = degToRad(entityRotDeg);
  const ox = hatch.origin?.x || 0;
  const oy = hatch.origin?.y || 0;

  const compileWithOffsetDeg = (extraAngleDeg: number): HatchDefinitionLine[] => {
    const out: HatchDefinitionLine[] = [];
    const totalRotRad = degToRad(entityRotDeg + extraAngleDeg);
    const cosR = Math.cos(totalRotRad);
    const sinR = Math.sin(totalRotRad);

    for (const pl of meta.patLines || []) {
      const lineAngRad = degToRad(pl.angleDeg + entityRotDeg + extraAngleDeg);
      const localAngRad = degToRad(pl.angleDeg);
      const cosL = Math.cos(localAngRad);
      const sinL = Math.sin(localAngRad);

      // Transform pattern-local offset (deltaX parallel, deltaY perpendicular) -> rotated by totalRotRad
      const rawOx = pl.deltaX * cosL - pl.deltaY * sinL;
      const rawOy = pl.deltaX * sinL + pl.deltaY * cosL;
      const worldOffX = (rawOx * cosR - rawOy * sinR) * unitScale;
      const worldOffY = (rawOx * sinR + rawOy * cosR) * unitScale;

      const worldBaseX = ox + (pl.originX * cosR - pl.originY * sinR) * unitScale;
      const worldBaseY = oy + (pl.originX * sinR + pl.originY * cosR) * unitScale;

      out.push({
        angle: lineAngRad,
        base: { x: worldBaseX, y: worldBaseY },
        offset: { x: worldOffX, y: worldOffY },
        dashLengths: (pl.dashes || []).map((d) => d * unitScale),
      });
    }
    return out;
  };

  const lines = compileWithOffsetDeg(0);
  if (hatch.doubleHatch) {
    lines.push(...compileWithOffsetDeg(90));
  }
  // Keep compiler happy if entityRotRad was needed later
  void entityRotRad;
  return lines;
}

/**
 * Resolves point-in-polygon visibility respecting AutoCAD Island Detection styles:
 *   0 = Normal (Outer & nested odd/even islands alternate filled/empty)
 *   1 = Outer (Outer boundary minus all outermost holes; nested inner islands ignored)
 *   2 = Ignore (Holes completely ignored)
 */
export function isPointInHatchFill(
  pt: Point2D,
  boundary: Point2D[],
  holes: Point2D[][] | undefined,
  hatchStyle: number = 0
): boolean {
  if (!pointInPoly(pt, boundary)) return false;
  if (!holes || holes.length === 0 || hatchStyle === 2) return true;

  let insideCount = 0;
  for (const hole of holes) {
    if (hole.length >= 3 && pointInPoly(pt, hole)) {
      insideCount++;
    }
  }
  if (insideCount === 0) return true;
  if (hatchStyle === 1) return false; // Outer only: stop after outermost island
  // Normal (0): evenodd alternating parity (1 hole = empty, 2 nested holes = filled, etc.)
  return insideCount % 2 === 0;
}

function pointInPoly(pt: Point2D, poly: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Clips an infinite line through origin along unit vector `dir` against boundary and holes
 * respecting `hatchStyle` (0 = Normal alternating parity, 1 = Outer, 2 = Ignore).
 */
function clipInfiniteLineForHatch(
  origin: Point2D,
  dir: Point2D,
  boundary: Point2D[],
  holes: Point2D[][] | undefined,
  hatchStyle: number
): Array<[Point2D, Point2D]> {
  const ts: number[] = [];
  const collect = (poly: Point2D[]) => {
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const vx = b.x - a.x;
      const vy = b.y - a.y;
      const denom = dir.x * vy - dir.y * vx;
      if (Math.abs(denom) < 1e-10) continue;
      const qx = a.x - origin.x;
      const qy = a.y - origin.y;
      const t = (qx * vy - qy * vx) / denom;
      const u = (qx * dir.y - qy * dir.x) / denom;
      if (u >= -1e-7 && u <= 1 + 1e-7) {
        ts.push(t);
      }
    }
  };
  collect(boundary);
  if (holes && hatchStyle !== 2) {
    for (const h of holes) {
      if (h.length >= 3) collect(h);
    }
  }
  ts.sort((a, b) => a - b);
  const dedup: number[] = [];
  for (const t of ts) {
    if (dedup.length === 0 || Math.abs(t - dedup[dedup.length - 1]) > 1e-5) {
      dedup.push(t);
    }
  }
  const segs: Array<[Point2D, Point2D]> = [];
  for (let i = 0; i + 1 < dedup.length; i++) {
    const t0 = dedup[i];
    const t1 = dedup[i + 1];
    if (t1 - t0 < 1e-5) continue;
    const mid = {
      x: origin.x + dir.x * ((t0 + t1) / 2),
      y: origin.y + dir.y * ((t0 + t1) / 2),
    };
    if (!isPointInHatchFill(mid, boundary, holes, hatchStyle)) continue;
    segs.push([
      { x: origin.x + dir.x * t0, y: origin.y + dir.y * t0 },
      { x: origin.x + dir.x * t1, y: origin.y + dir.y * t1 },
    ]);
  }
  return segs;
}

/**
 * Generates clipped world-space vector segments for any HatchEntity (standard `.PAT`, custom
 * `definitionLines`, `doubleHatch`, `USER`, or procedural aggregate/tuft/insulation patterns).
 * Used cleanly across Vector PDF export, SVG export, and geometric previews.
 */
export function generateHatchVectorSegments(
  hatch: HatchEntity,
  maxSegments = 2200
): Array<[Point2D, Point2D]> {
  if (hatch.boundary.length < 3 || hatch.pattern === 'SOLID' || hatch.pattern === 'GRADIENT') {
    return [];
  }

  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const p of hatch.boundary) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  if (!isFinite(minX)) return [];
  const span = Math.max(1e-3, Math.hypot(maxX - minX, maxY - minY));
  const hatchStyle = hatch.hatchStyle ?? 0;
  const out: Array<[Point2D, Point2D]> = [];

  const meta = getHatchPatternMeta(hatch.pattern);
  const defLines =
    hatch.definitionLines && hatch.definitionLines.length > 0
      ? hatch.definitionLines
      : compileHatchDefinitionLines(hatch);

  if (defLines.length > 0) {
    const corners: Point2D[] = [
      { x: minX, y: minY },
      { x: maxX, y: minY },
      { x: maxX, y: maxY },
      { x: minX, y: maxY },
    ];

    for (const dl of defLines) {
      const ux = Math.cos(dl.angle);
      const uy = Math.sin(dl.angle);
      const nx = -uy;
      const ny = ux;
      let dPerp = dl.offset.x * nx + dl.offset.y * ny;
      if (Math.abs(dPerp) < 1e-6) {
        const offMag = Math.hypot(dl.offset.x, dl.offset.y);
        if (offMag < 1e-6) continue;
        dPerp = offMag;
      }

      const baseN = dl.base.x * nx + dl.base.y * ny;
      let minN = Infinity,
        maxN = -Infinity;
      for (const c of corners) {
        const n = c.x * nx + c.y * ny;
        if (n < minN) minN = n;
        if (n > maxN) maxN = n;
      }

      const minStep = span / 150;
      const rawStep = Math.abs(dPerp);
      const kStride = Math.max(1, Math.ceil(minStep / Math.max(1e-6, rawStep)));
      const kA = Math.floor((minN - baseN) / dPerp) - 1;
      const kB = Math.ceil((maxN - baseN) / dPerp) + 1;
      const kMin = Math.min(kA, kB);
      const kMax = Math.max(kA, kB);

      const dashes = dl.dashLengths || [];
      const period = dashes.reduce((acc, d) => acc + Math.abs(d), 0);

      for (let k = kMin; k <= kMax && out.length < maxSegments; k += kStride) {
        const rowOrigin = {
          x: dl.base.x + k * dl.offset.x,
          y: dl.base.y + k * dl.offset.y,
        };
        const clipped = clipInfiniteLineForHatch(
          rowOrigin,
          { x: ux, y: uy },
          hatch.boundary,
          hatch.holes,
          hatchStyle
        );
        for (const [a, b] of clipped) {
          if (dashes.length === 0 || period <= 1e-5) {
            out.push([a, b]);
          } else {
            const sA = (a.x - rowOrigin.x) * ux + (a.y - rowOrigin.y) * uy;
            const sB = (b.x - rowOrigin.x) * ux + (b.y - rowOrigin.y) * uy;
            const sMin = Math.min(sA, sB);
            const sMax = Math.max(sA, sB);
            const cStart = Math.floor(sMin / period) - 1;
            const cEnd = Math.ceil(sMax / period) + 1;
            const dotStub = Math.max(span * 0.0025, Math.min(period * 0.08, (hatch.scale || 100) * 0.035));

            for (let c = cStart; c <= cEnd && out.length < maxSegments; c++) {
              let t = c * period;
              for (let di = 0; di < dashes.length && out.length < maxSegments; di++) {
                const dv = dashes[di];
                if (Math.abs(dv) <= 1e-5) {
                  if (t >= sMin - dotStub && t <= sMax + dotStub) {
                    const p0 = Math.max(sMin, t - dotStub * 0.5);
                    const p1 = Math.min(sMax, t + dotStub * 0.5);
                    if (p1 > p0) {
                      out.push([
                        { x: rowOrigin.x + ux * p0, y: rowOrigin.y + uy * p0 },
                        { x: rowOrigin.x + ux * p1, y: rowOrigin.y + uy * p1 },
                      ]);
                    }
                  }
                } else if (dv > 0) {
                  const p0 = Math.max(sMin, t);
                  const p1 = Math.min(sMax, t + dv);
                  if (p1 > p0 + 1e-5) {
                    out.push([
                      { x: rowOrigin.x + ux * p0, y: rowOrigin.y + uy * p0 },
                      { x: rowOrigin.x + ux * p1, y: rowOrigin.y + uy * p1 },
                    ]);
                  }
                  t += dv;
                } else {
                  t += Math.abs(dv);
                }
              }
            }
          }
          if (out.length >= maxSegments) break;
        }
      }
    }
    return out;
  }

  // Procedural patterns (concrete, gravel, sand, dots, plast, grass, swamp, insul)
  if (meta.proceduralKind) {
    const unit = Math.max(span / 80, (hatch.scale || 100) * 0.72);
    const rotRad = degToRad(hatch.angle || 0);
    const cosR = Math.cos(rotRad);
    const sinR = Math.sin(rotRad);
    const ox = hatch.origin?.x || 0;
    const oy = hatch.origin?.y || 0;

    const addSeg = (ax: number, ay: number, bx: number, by: number) => {
      if (out.length >= maxSegments) return;
      const mid = { x: (ax + bx) * 0.5, y: (ay + by) * 0.5 };
      if (isPointInHatchFill(mid, hatch.boundary, hatch.holes, hatchStyle)) {
        out.push([
          { x: ax, y: ay },
          { x: bx, y: by },
        ]);
      }
    };

    const ixStart = Math.floor((minX - ox) / unit) - 1;
    const ixEnd = Math.ceil((maxX - ox) / unit) + 1;
    const iyStart = Math.floor((minY - oy) / unit) - 1;
    const iyEnd = Math.ceil((maxY - oy) / unit) + 1;

    const strideX = Math.max(1, Math.ceil((ixEnd - ixStart + 1) / 36));
    const strideY = Math.max(1, Math.ceil((iyEnd - iyStart + 1) / 36));
    const effUnitX = unit * strideX;
    const effUnitY = unit * strideY;

    for (let ix = ixStart; ix <= ixEnd && out.length < maxSegments; ix += strideX) {
      for (let iy = iyStart; iy <= iyEnd && out.length < maxSegments; iy += strideY) {
        const h1 = ((((ix * 73856093) ^ (iy * 19349663)) >>> 0) % 256) / 256 - 0.5;
        const h2 = ((((ix * 83492791) ^ (iy * 2971215073)) >>> 0) % 256) / 256 - 0.5;
        const cx = ox + (ix + 0.5 + h1 * 0.55) * effUnitX;
        const cy = oy + (iy + 0.5 + h2 * 0.55) * effUnitY;

        if (!isPointInHatchFill({ x: cx, y: cy }, hatch.boundary, hatch.holes, hatchStyle)) continue;

        const kind = meta.proceduralKind;
        if (kind === 'concrete' || kind === 'sacncr') {
          if (((ix + iy * 3) & 3) === 0) {
            const sz = Math.min(effUnitX, effUnitY) * 0.28;
            const rot = ((ix * 37 + iy * 71) % 360) * (Math.PI / 180) + rotRad;
            const p0 = { x: cx + Math.cos(rot) * sz, y: cy + Math.sin(rot) * sz };
            const p1 = { x: cx + Math.cos(rot + 2.15) * sz * 0.9, y: cy + Math.sin(rot + 2.15) * sz * 0.9 };
            const p2 = { x: cx + Math.cos(rot + 4.35) * sz * 0.85, y: cy + Math.sin(rot + 4.35) * sz * 0.85 };
            addSeg(p0.x, p0.y, p1.x, p1.y);
            addSeg(p1.x, p1.y, p2.x, p2.y);
            addSeg(p2.x, p2.y, p0.x, p0.y);
          } else {
            const stub = Math.min(effUnitX, effUnitY) * 0.07;
            addSeg(cx - stub, cy, cx + stub, cy);
          }
        } else if (kind === 'gravel') {
          const rx = Math.min(effUnitX, effUnitY) * (0.28 + Math.abs(h1) * 0.16);
          const ry = rx * 0.65;
          const rot = ((ix * 41 + iy * 83) % 360) * (Math.PI / 180) + rotRad;
          const pts: Point2D[] = [];
          for (let k = 0; k < 5; k++) {
            const a = rot + (k * Math.PI * 2) / 5;
            const lx = Math.cos(a) * rx;
            const ly = Math.sin(a) * ry;
            pts.push({ x: cx + lx, y: cy + ly });
          }
          for (let k = 0; k < 5; k++) {
            addSeg(pts[k].x, pts[k].y, pts[(k + 1) % 5].x, pts[(k + 1) % 5].y);
          }
        } else if (kind === 'grass' || kind === 'swamp') {
          const sz = Math.min(effUnitX, effUnitY) * 0.34;
          const baseW = sz * 0.7;
          const tx = (dx: number, dy: number) => ({
            x: cx + dx * cosR - dy * sinR,
            y: cy + dx * sinR + dy * cosR,
          });
          if (kind === 'swamp') {
            const l = tx(-baseW, 0);
            const r = tx(baseW, 0);
            addSeg(l.x, l.y, r.x, r.y);
          }
          const b0 = tx(0, 0);
          const b1 = tx(-baseW * 0.55, sz * 0.9);
          const b2 = tx(0, sz * 1.15);
          const b3 = tx(baseW * 0.55, sz * 0.9);
          addSeg(b0.x, b0.y, b1.x, b1.y);
          addSeg(b0.x, b0.y, b2.x, b2.y);
          addSeg(b0.x, b0.y, b3.x, b3.y);
        } else if (kind === 'insul') {
          const sz = Math.min(effUnitX, effUnitY) * 0.38;
          const tx = (dx: number, dy: number) => ({
            x: cx + dx * cosR - dy * sinR,
            y: cy + dx * sinR + dy * cosR,
          });
          const p0 = tx(-sz, -sz * 0.7);
          const p1 = tx(0, sz * 0.7);
          const p2 = tx(sz, -sz * 0.7);
          addSeg(p0.x, p0.y, p1.x, p1.y);
          addSeg(p1.x, p1.y, p2.x, p2.y);
        } else {
          // dots / sand / plast
          const stub = Math.min(effUnitX, effUnitY) * 0.09;
          addSeg(cx - stub, cy, cx + stub, cy);
        }
      }
    }
  }
  return out;
}

/**
 * Computes HEX stops (color1, color2) for Gradient fills (supporting both 1-Color tint/shade and 2-Color).
 */
export function resolveGradientStops(
  hatch: Pick<
    HatchEntity,
    'color' | 'gradientColor1' | 'gradientColor2' | 'gradientOneColor' | 'gradientTint'
  >,
  fallbackColor = '#2563eb'
): { c1: string; c2: string } {
  const c1 = normalizeHexColor(hatch.gradientColor1, normalizeHexColor(hatch.color, fallbackColor));
  if (hatch.gradientOneColor) {
    const tint = Math.max(0, Math.min(100, hatch.gradientTint ?? 78)) / 100;
    const rgb = parseHexRgb(c1);
    if (!rgb) return { c1, c2: '#ffffff' };
    // AutoCAD 1-color gradient blends from base color toward dark shade (<50) or white tint (>50)
    const target = tint >= 0.5 ? 255 : 0;
    const amt = Math.abs(tint - 0.5) * 2;
    const mix = (v: number) => Math.round(v + (target - v) * amt);
    return {
      c1,
      c2: rgbToHex(mix(rgb[0]), mix(rgb[1]), mix(rgb[2])),
    };
  }
  const c2 = normalizeHexColor(hatch.gradientColor2, '#f8fafc');
  return { c1, c2 };
}

function normalizeHexColor(hex: string | undefined, fallback: string): string {
  if (!hex || hex === 'BYLAYER' || hex === 'BYBLOCK') return fallback;
  if (/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  if (/^#[0-9a-f]{3}$/i.test(hex)) {
    const h = hex.slice(1);
    return `#${h[0]}${h[0]}${h[1]}${h[1]}${h[2]}${h[2]}`;
  }
  return fallback;
}

function parseHexRgb(hex: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return null;
  return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${clamp(r)}${clamp(g)}${clamp(b)}`;
}

/**
 * Computes hatch origin coordinates from boundary bounding box for AutoCAD HPORIGIN presets.
 */
export function computeHatchOriginForBoundary(
  boundary: Point2D[],
  mode: HatchOriginMode,
  fallbackOrigin: Point2D = { x: 0, y: 0 }
): Point2D {
  if (mode === 'current' || boundary.length === 0) return { ...fallbackOrigin };
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const p of boundary) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  if (!isFinite(minX)) return { ...fallbackOrigin };
  switch (mode) {
    case 'bottom_left':
      return { x: minX, y: minY };
    case 'bottom_right':
      return { x: maxX, y: minY };
    case 'top_left':
      return { x: minX, y: maxY };
    case 'top_right':
      return { x: maxX, y: maxY };
    case 'center':
      return { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
    default:
      return { ...fallbackOrigin };
  }
}

/**
 * Generates crisp normalized SVG path `d` string inside a `0..size x 0..size` viewBox
 * for lightweight Hatch pattern swatch cards and live UI previews.
 */
export function renderHatchSwatchSvgPath(
  pattern: HatchPatternName,
  size = 44,
  angleDeg = 0,
  doubleHatch = false,
  scaleFactor = 1
): string {
  if (pattern === 'SOLID' || pattern === 'GRADIENT') return '';
  const unitScale = Math.max(4, Math.min(18, 9.5 * scaleFactor));
  const synthetic: HatchEntity = {
    id: '__swatch__',
    type: 'hatch',
    layerId: '0',
    color: '#ffffff',
    linetype: 'Continuous',
    lineweight: -1,
    transparency: 0,
    boundary: [
      { x: 0, y: 0 },
      { x: size, y: 0 },
      { x: size, y: size },
      { x: 0, y: size },
    ],
    pattern,
    scale: unitScale / 0.65,
    angle: angleDeg,
    origin: { x: size * 0.5, y: size * 0.5 },
    doubleHatch,
    customSpacing: unitScale,
  };
  const segs = generateHatchVectorSegments(synthetic, 240);
  const parts: string[] = [];
  for (const [a, b] of segs) {
    parts.push(`M${a.x.toFixed(1)},${(size - a.y).toFixed(1)}L${b.x.toFixed(1)},${(size - b.y).toFixed(1)}`);
  }
  return parts.join('');
}

/**
 * Utility helper returning outer polygon area minus holes area (respecting hatchStyle).
 */
export function computeHatchNetArea(hatch: HatchEntity): number {
  if (hatch.boundary.length < 3) return 0;
  const outer = polygonShoelaceArea(hatch.boundary);
  const holes = hatch.holes || [];
  if (holes.length === 0 || hatch.hatchStyle === 2) return outer;
  const holesArea = holes.reduce((acc, h) => acc + (h.length >= 3 ? polygonShoelaceArea(h) : 0), 0);
  if (hatch.hatchStyle === 1) return Math.max(0, outer - holesArea);
  return Math.max(0, outer - holesArea);
}

/**
 * Checks if a segment list has valid minimal distance.
 */
export function hasValidBoundaryLoop(boundary: Point2D[]): boolean {
  if (boundary.length < 3) return false;
  let perim = 0;
  for (let i = 0; i < boundary.length; i++) {
    perim += dist(boundary[i], boundary[(i + 1) % boundary.length]);
  }
  return perim > 1e-3 && polygonShoelaceArea(boundary) > 1e-4;
}
