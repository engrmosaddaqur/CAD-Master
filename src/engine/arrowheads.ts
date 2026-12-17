import type { DimensionArrowStyle, Point2D } from './types';

export type ArrowCategory =
  | 'Arrows'
  | 'Architectural & Ticks'
  | 'Dots & Origins'
  | 'Datum & Boxes'
  | 'Special';

export interface UniversalArrowSpec {
  id: DimensionArrowStyle;
  label: string;
  shortLabel: string;
  dxfName: string;
  category: ArrowCategory;
}

export const UNIVERSAL_ARROW_STYLES: ReadonlyArray<UniversalArrowSpec> = [
  { id: 'closed', label: 'Closed Filled', shortLabel: 'Closed Filled', dxfName: '', category: 'Arrows' },
  { id: 'closed_blank', label: 'Closed Blank', shortLabel: 'Closed Blank', dxfName: '_CLOSEDBLANK', category: 'Arrows' },
  { id: 'closed_hollow', label: 'Closed', shortLabel: 'Closed', dxfName: '_CLOSED', category: 'Arrows' },
  { id: 'open', label: 'Open', shortLabel: 'Open', dxfName: '_OPEN', category: 'Arrows' },
  { id: 'open_30', label: 'Open 30°', shortLabel: 'Open 30°', dxfName: '_OPEN30', category: 'Arrows' },
  { id: 'right_angle', label: 'Right Angle (90°)', shortLabel: 'Right Angle', dxfName: '_OPEN90', category: 'Arrows' },
  { id: 'tick', label: 'Architectural Tick', shortLabel: 'Arch Tick', dxfName: '_ARCHTICK', category: 'Architectural & Ticks' },
  { id: 'oblique', label: 'Oblique Stroke', shortLabel: 'Oblique', dxfName: '_OBLIQUE', category: 'Architectural & Ticks' },
  { id: 'integral', label: 'Integral', shortLabel: 'Integral', dxfName: '_INTEGRAL', category: 'Architectural & Ticks' },
  { id: 'dot', label: 'Dot', shortLabel: 'Dot', dxfName: '_DOT', category: 'Dots & Origins' },
  { id: 'dot_small', label: 'Dot Small', shortLabel: 'Dot Small', dxfName: '_DOTSMALL', category: 'Dots & Origins' },
  { id: 'dot_blank', label: 'Dot Blank', shortLabel: 'Dot Blank', dxfName: '_DOTBLANK', category: 'Dots & Origins' },
  { id: 'origin', label: 'Origin Indicator', shortLabel: 'Origin', dxfName: '_ORIGIN', category: 'Dots & Origins' },
  { id: 'origin2', label: 'Origin Indicator 2', shortLabel: 'Origin 2', dxfName: '_ORIGIN2', category: 'Dots & Origins' },
  { id: 'box_filled', label: 'Box Filled', shortLabel: 'Box Filled', dxfName: '_BOXFILLED', category: 'Datum & Boxes' },
  { id: 'box_blank', label: 'Box Blank', shortLabel: 'Box Blank', dxfName: '_BOXBLANK', category: 'Datum & Boxes' },
  { id: 'datum_filled', label: 'Datum Triangle Filled', shortLabel: 'Datum Filled', dxfName: '_DATUMFILLED', category: 'Datum & Boxes' },
  { id: 'datum_blank', label: 'Datum Triangle', shortLabel: 'Datum Blank', dxfName: '_DATUMBLANK', category: 'Datum & Boxes' },
  { id: 'none', label: 'None', shortLabel: 'None', dxfName: '_NONE', category: 'Special' },
];

export const ARROW_STYLE_MAP: Readonly<Record<DimensionArrowStyle, UniversalArrowSpec>> =
  UNIVERSAL_ARROW_STYLES.reduce(
    (acc, spec) => {
      acc[spec.id] = spec;
      return acc;
    },
    {} as Record<DimensionArrowStyle, UniversalArrowSpec>
  );

export function getArrowStyleLabel(style?: DimensionArrowStyle): string {
  if (!style) return 'Closed Filled';
  return ARROW_STYLE_MAP[style]?.label || 'Closed Filled';
}

export function mapArrowStyleToDxfDimblk(style?: DimensionArrowStyle): string {
  if (!style) return '';
  return ARROW_STYLE_MAP[style]?.dxfName ?? '';
}

export function mapDxfDimblkToArrowStyle(dimblk?: string, dimtsz?: number): DimensionArrowStyle {
  if (typeof dimtsz === 'number' && Number.isFinite(dimtsz) && dimtsz > 0) {
    return 'tick';
  }
  const b = String(dimblk || '').trim().toUpperCase();
  if (!b) return 'closed';
  if (b === '_CLOSEDBLANK' || b === 'CLOSEDBLANK') return 'closed_blank';
  if (b === '_CLOSED' || b === 'CLOSED') return 'closed_hollow';
  if (b === '_OPEN30' || b === 'OPEN30') return 'open_30';
  if (b === '_OPEN90' || b === 'OPEN90' || b.includes('RIGHT')) return 'right_angle';
  if (b === '_OPEN' || b === 'OPEN') return 'open';
  if (b === '_ARCHTICK' || b === 'ARCHTICK' || b.includes('ARCHTICK')) return 'tick';
  if (b === '_OBLIQUE' || b === 'OBLIQUE' || b.includes('OBLIQUE')) return 'oblique';
  if (b === '_INTEGRAL' || b === 'INTEGRAL' || b.includes('INTEGRAL')) return 'integral';
  if (b === '_DOTSMALL' || b === 'DOTSMALL' || b.includes('DOTSMALL')) return 'dot_small';
  if (b === '_DOTBLANK' || b === 'DOTBLANK' || b.includes('DOTBLANK')) return 'dot_blank';
  if (b === '_DOT' || b === 'DOT' || b.includes('DOT')) return 'dot';
  if (b === '_ORIGIN2' || b === 'ORIGIN2' || b.includes('ORIGIN2')) return 'origin2';
  if (b === '_ORIGIN' || b === 'ORIGIN' || b.includes('ORIGIN')) return 'origin';
  if (b === '_BOXFILLED' || b === 'BOXFILLED' || b.includes('BOXFILLED')) return 'box_filled';
  if (b === '_BOXBLANK' || b === 'BOXBLANK' || b.includes('BOXBLANK') || b === '_BOX') return 'box_blank';
  if (b === '_DATUMFILLED' || b === 'DATUMFILLED' || b.includes('DATUMFILLED')) return 'datum_filled';
  if (b === '_DATUMBLANK' || b === 'DATUMBLANK' || b.includes('DATUMBLANK') || b === '_DATUM') return 'datum_blank';
  if (b === '_NONE' || b === 'NONE' || b.includes('NONE')) return 'none';
  if (b.includes('TICK')) return 'tick';
  return 'closed';
}

export type ArrowFillMode = 'foreground' | 'background' | 'none';

export type ArrowPrimitive =
  | {
      kind: 'polygon';
      points: Point2D[];
      fill: ArrowFillMode;
      stroke: boolean;
      strokeWidthMul?: number;
    }
  | {
      kind: 'polyline';
      points: Point2D[];
      strokeWidthMul?: number;
    }
  | {
      kind: 'circle';
      center: Point2D;
      radius: number;
      fill: ArrowFillMode;
      stroke: boolean;
      strokeWidthMul?: number;
    };

/**
 * Builds canonical vector primitives in whatever 2D coordinate space `from` & `tip` live in
 * (Canvas screen space, SVG space, or Vector PDF pt space).
 */
export function buildArrowheadPrimitives(
  from: Point2D,
  tip: Point2D,
  size: number,
  style: DimensionArrowStyle = 'closed'
): ArrowPrimitive[] {
  if (style === 'none' || size <= 0.001) return [];
  const dx = tip.x - from.x;
  const dy = tip.y - from.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return [];

  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const s = size;

  const pt = (backDist: number, perpDist: number): Point2D => ({
    x: tip.x - ux * backDist + nx * perpDist,
    y: tip.y - uy * backDist + ny * perpDist,
  });

  switch (style) {
    case 'closed':
      return [
        {
          kind: 'polygon',
          points: [pt(0, 0), pt(s, s * 0.28), pt(s, -s * 0.28)],
          fill: 'foreground',
          stroke: false,
        },
      ];
    case 'closed_blank':
      return [
        {
          kind: 'polygon',
          points: [pt(0, 0), pt(s, s * 0.28), pt(s, -s * 0.28)],
          fill: 'background',
          stroke: true,
          strokeWidthMul: 1.0,
        },
      ];
    case 'closed_hollow':
      return [
        {
          kind: 'polygon',
          points: [pt(0, 0), pt(s, s * 0.28), pt(s, -s * 0.28)],
          fill: 'none',
          stroke: true,
          strokeWidthMul: 1.0,
        },
      ];
    case 'open':
      return [
        {
          kind: 'polyline',
          points: [pt(s, s * 0.31), pt(0, 0), pt(s, -s * 0.31)],
          strokeWidthMul: 1.05,
        },
      ];
    case 'open_30':
      return [
        {
          kind: 'polyline',
          points: [pt(s, s * 0.21), pt(0, 0), pt(s, -s * 0.21)],
          strokeWidthMul: 1.05,
        },
      ];
    case 'right_angle':
      return [
        {
          kind: 'polyline',
          points: [pt(s * 0.56, s * 0.56), pt(0, 0), pt(s * 0.56, -s * 0.56)],
          strokeWidthMul: 1.1,
        },
      ];
    case 'tick':
      return [
        {
          kind: 'polyline',
          points: [pt(-s * 0.38, -s * 0.38), pt(s * 0.38, s * 0.38)],
          strokeWidthMul: 1.7,
        },
      ];
    case 'oblique':
      return [
        {
          kind: 'polyline',
          points: [pt(-s * 0.35, -s * 0.35), pt(s * 0.35, s * 0.35)],
          strokeWidthMul: 1.0,
        },
      ];
    case 'integral': {
      const curvePts: Point2D[] = [];
      const steps = 10;
      for (let i = 0; i <= steps; i++) {
        const t = (i / steps) * 2 - 1; // -1 to 1
        const back = Math.sin(t * Math.PI * 0.5) * s * 0.22;
        const perp = t * s * 0.48;
        curvePts.push(pt(back, perp));
      }
      return [{ kind: 'polyline', points: curvePts, strokeWidthMul: 1.15 }];
    }
    case 'dot':
      return [
        {
          kind: 'circle',
          center: tip,
          radius: s * 0.26,
          fill: 'foreground',
          stroke: false,
        },
      ];
    case 'dot_small':
      return [
        {
          kind: 'circle',
          center: tip,
          radius: s * 0.14,
          fill: 'foreground',
          stroke: false,
        },
      ];
    case 'dot_blank':
      return [
        {
          kind: 'circle',
          center: tip,
          radius: s * 0.26,
          fill: 'background',
          stroke: true,
          strokeWidthMul: 1.05,
        },
      ];
    case 'origin':
      return [
        {
          kind: 'circle',
          center: tip,
          radius: s * 0.3,
          fill: 'none',
          stroke: true,
          strokeWidthMul: 1.05,
        },
      ];
    case 'origin2':
      return [
        {
          kind: 'circle',
          center: tip,
          radius: s * 0.34,
          fill: 'background',
          stroke: true,
          strokeWidthMul: 1.0,
        },
        {
          kind: 'circle',
          center: tip,
          radius: s * 0.17,
          fill: 'none',
          stroke: true,
          strokeWidthMul: 1.0,
        },
      ];
    case 'box_filled': {
      const h = s * 0.25;
      return [
        {
          kind: 'polygon',
          points: [pt(-h, -h), pt(h, -h), pt(h, h), pt(-h, h)],
          fill: 'foreground',
          stroke: false,
        },
      ];
    }
    case 'box_blank': {
      const h = s * 0.25;
      return [
        {
          kind: 'polygon',
          points: [pt(-h, -h), pt(h, -h), pt(h, h), pt(-h, h)],
          fill: 'background',
          stroke: true,
          strokeWidthMul: 1.05,
        },
      ];
    }
    case 'datum_filled':
      return [
        {
          kind: 'polygon',
          points: [pt(0, s * 0.36), pt(0, -s * 0.36), pt(s * 0.68, 0)],
          fill: 'foreground',
          stroke: false,
        },
      ];
    case 'datum_blank':
      return [
        {
          kind: 'polygon',
          points: [pt(0, s * 0.36), pt(0, -s * 0.36), pt(s * 0.68, 0)],
          fill: 'background',
          stroke: true,
          strokeWidthMul: 1.05,
        },
      ];
    default:
      return [
        {
          kind: 'polygon',
          points: [pt(0, 0), pt(s, s * 0.28), pt(s, -s * 0.28)],
          fill: 'foreground',
          stroke: false,
        },
      ];
  }
}
