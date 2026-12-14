import { createId, getDocumentBBox } from './math';
import { PAPER_DIMENSIONS_MM } from './pdfPrint';
import type {
  BlockDefinition,
  CadEntity,
  LayoutTab,
  PaperViewport,
  Point2D,
  VisualStyleId,
} from './types';

export type MultiViewportPresetId =
  | 'single'
  | 'two_vertical'
  | 'two_horizontal'
  | 'three_left'
  | 'three_right'
  | 'three_top'
  | 'four_equal'
  | 'custom_grid';

export interface ViewportScaleOption {
  label: string;
  ratio: number; // denominator N in 1:N (e.g. 50 -> modelScale = 0.02)
  modelScale: number;
  isCustom?: boolean;
  paperUnits?: number;
  drawingUnits?: number;
}

export const VIEWPORT_SCALE_OPTIONS: ViewportScaleOption[] = [
  { label: '2:1 (Enlarged)', ratio: 0.5, modelScale: 2, paperUnits: 2, drawingUnits: 1 },
  { label: '1:1', ratio: 1, modelScale: 1, paperUnits: 1, drawingUnits: 1 },
  { label: '1:2', ratio: 2, modelScale: 0.5, paperUnits: 1, drawingUnits: 2 },
  { label: '1:5', ratio: 5, modelScale: 0.2, paperUnits: 1, drawingUnits: 5 },
  { label: '1:10', ratio: 10, modelScale: 0.1, paperUnits: 1, drawingUnits: 10 },
  { label: '1:20', ratio: 20, modelScale: 0.05, paperUnits: 1, drawingUnits: 20 },
  { label: '1:25', ratio: 25, modelScale: 0.04, paperUnits: 1, drawingUnits: 25 },
  { label: '1:50', ratio: 50, modelScale: 0.02, paperUnits: 1, drawingUnits: 50 },
  { label: '1:100', ratio: 100, modelScale: 0.01, paperUnits: 1, drawingUnits: 100 },
  { label: '1:200', ratio: 200, modelScale: 0.005, paperUnits: 1, drawingUnits: 200 },
  { label: '1:500', ratio: 500, modelScale: 0.002, paperUnits: 1, drawingUnits: 500 },
  { label: '1:1000', ratio: 1000, modelScale: 0.001, paperUnits: 1, drawingUnits: 1000 },
  { label: '1/4" = 1\'-0" (1:48)', ratio: 48, modelScale: 1 / 48, paperUnits: 1, drawingUnits: 48 },
  { label: '1/8" = 1\'-0" (1:96)', ratio: 96, modelScale: 1 / 96, paperUnits: 1, drawingUnits: 96 },
];

export function getDocumentViewportScales(
  scaleList?: ViewportScaleOption[] | null
): ViewportScaleOption[] {
  if (scaleList && scaleList.length > 0) return scaleList;
  return VIEWPORT_SCALE_OPTIONS;
}

export function createViewportScaleOption(
  label: string,
  paperUnits: number,
  drawingUnits: number
): ViewportScaleOption | null {
  if (!Number.isFinite(paperUnits) || !Number.isFinite(drawingUnits) || paperUnits <= 0 || drawingUnits <= 0) {
    return null;
  }
  const modelScale = paperUnits / drawingUnits;
  const ratio = drawingUnits / paperUnits;
  const cleanLabel = label.trim() || formatViewportScaleLabel(modelScale);
  return {
    label: cleanLabel,
    ratio,
    modelScale,
    isCustom: true,
    paperUnits,
    drawingUnits,
  };
}

export interface MultiViewportSlotConfig {
  name: string;
  modelScale: number; // paper mm per model unit (e.g. 0.02 for 1:50) or 0 for auto-fit
  autoFit?: boolean;
  visualStyle?: VisualStyleId;
  locked?: boolean;
  showBorder?: boolean;
}

export interface MultiViewportPresetMeta {
  id: MultiViewportPresetId;
  label: string;
  count: number;
  description: string;
  defaultSlots: MultiViewportSlotConfig[];
}

export const MULTI_VIEWPORT_PRESETS: MultiViewportPresetMeta[] = [
  {
    id: 'single',
    label: 'Single Viewport',
    count: 1,
    description: 'Full sheet viewport inside printable margin',
    defaultSlots: [{ name: 'Main Viewport', modelScale: 0.02, visualStyle: '2d_wireframe' }],
  },
  {
    id: 'two_vertical',
    label: 'Two: Vertical',
    count: 2,
    description: 'Left & right side-by-side viewports with independent scales',
    defaultSlots: [
      { name: 'VP Left (Plan)', modelScale: 0.02, visualStyle: '2d_wireframe' },
      { name: 'VP Right (Detail)', modelScale: 0.05, visualStyle: '2d_wireframe' },
    ],
  },
  {
    id: 'two_horizontal',
    label: 'Two: Horizontal',
    count: 2,
    description: 'Top & bottom stacked viewports with independent scales',
    defaultSlots: [
      { name: 'VP Top (Overview)', modelScale: 0.01, visualStyle: '2d_wireframe' },
      { name: 'VP Bottom (Enlarged)', modelScale: 0.04, visualStyle: '2d_wireframe' },
    ],
  },
  {
    id: 'three_left',
    label: 'Three: Major Left',
    count: 3,
    description: 'Large primary viewport on left + two detail viewports on right',
    defaultSlots: [
      { name: 'VP Primary Plan', modelScale: 0.02, visualStyle: '2d_wireframe' },
      { name: 'VP Detail A', modelScale: 0.05, visualStyle: '2d_wireframe' },
      { name: 'VP Detail B', modelScale: 0.1, visualStyle: 'shaded_fills' },
    ],
  },
  {
    id: 'three_right',
    label: 'Three: Major Right',
    count: 3,
    description: 'Two detail viewports on left + large primary viewport on right',
    defaultSlots: [
      { name: 'VP Detail A', modelScale: 0.05, visualStyle: '2d_wireframe' },
      { name: 'VP Detail B', modelScale: 0.1, visualStyle: '2d_wireframe' },
      { name: 'VP Primary Plan', modelScale: 0.02, visualStyle: '2d_wireframe' },
    ],
  },
  {
    id: 'three_top',
    label: 'Three: Major Top',
    count: 3,
    description: 'Wide main viewport above two side-by-side detail viewports',
    defaultSlots: [
      { name: 'VP Main Elevation', modelScale: 0.02, visualStyle: '2d_wireframe' },
      { name: 'VP Section A', modelScale: 0.05, visualStyle: '2d_wireframe' },
      { name: 'VP Section B', modelScale: 0.1, visualStyle: '2d_wireframe' },
    ],
  },
  {
    id: 'four_equal',
    label: 'Four: Quad Grid',
    count: 4,
    description: '2x2 multi-scale quadrant layout',
    defaultSlots: [
      { name: 'VP 1 (Key Plan)', modelScale: 0.01, visualStyle: '2d_wireframe' },
      { name: 'VP 2 (Detail 1:20)', modelScale: 0.05, visualStyle: '2d_wireframe' },
      { name: 'VP 3 (Detail 1:25)', modelScale: 0.04, visualStyle: '2d_wireframe' },
      { name: 'VP 4 (Detail 1:50)', modelScale: 0.02, visualStyle: 'shaded_fills' },
    ],
  },
  {
    id: 'custom_grid',
    label: 'Custom Rows × Cols',
    count: 4,
    description: 'Create any N×M array of viewports with individual scale',
    defaultSlots: [
      { name: 'VP 1', modelScale: 0.02, visualStyle: '2d_wireframe' },
      { name: 'VP 2', modelScale: 0.05, visualStyle: '2d_wireframe' },
      { name: 'VP 3', modelScale: 0.01, visualStyle: '2d_wireframe' },
      { name: 'VP 4', modelScale: 0.1, visualStyle: '2d_wireframe' },
    ],
  },
];

export function formatViewportScaleLabel(modelScale: number): string {
  if (!Number.isFinite(modelScale) || modelScale <= 0) return '1:50';
  if (Math.abs(modelScale - 1) < 1e-4) return '1:1';
  if (modelScale > 1) {
    const num = Math.round(modelScale * 10) / 10;
    return `${Number.isInteger(num) ? num : num.toFixed(1)}:1`;
  }
  const denom = 1 / modelScale;
  const rounded = Math.round(denom);
  if (Math.abs(denom - rounded) < 0.05) {
    return `1:${rounded}`;
  }
  return `1:${denom.toFixed(1)}`;
}

export function parseViewportScaleInput(raw: string): number | null {
  let s = (raw || '').trim();
  if (!s) return null;
  const hasXp = /xp$/i.test(s);
  if (hasXp) {
    s = s.replace(/xp$/i, '').trim();
  }
  if (s.includes(':')) {
    const [aStr, bStr] = s.split(':');
    const a = parseFloat(aStr);
    const b = parseFloat(bStr);
    if (Number.isFinite(a) && Number.isFinite(b) && a > 0 && b > 0) {
      return a / b;
    }
    return null;
  }
  if (s.includes('/')) {
    const [aStr, bStr] = s.split('/');
    const a = parseFloat(aStr);
    const b = parseFloat(bStr);
    if (Number.isFinite(a) && Number.isFinite(b) && a > 0 && b > 0) {
      return a / b;
    }
    return null;
  }
  const val = parseFloat(s);
  if (!Number.isFinite(val) || val <= 0) return null;
  if (hasXp) return val;
  // Treat numbers > 1 (like "50" or "100") as 1:N architectural denominator
  return val > 1 ? 1 / val : val;
}

export function computeRatioDenominator(modelScale: number): number {
  if (!Number.isFinite(modelScale) || modelScale <= 0) return 50;
  return Math.max(0.1, Math.round((1 / modelScale) * 100) / 100);
}

interface BoxRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function computePresetPaperRects(
  preset: MultiViewportPresetId,
  sheetW: number,
  sheetH: number,
  options?: {
    marginMm?: number;
    gapMm?: number;
    titleBlockClearanceMm?: number;
    gridRows?: number;
    gridCols?: number;
  }
): BoxRect[] {
  const margin = options?.marginMm ?? 16;
  const gap = options?.gapMm ?? 6;
  const bottomReserved = options?.titleBlockClearanceMm ?? 34;
  const usableW = Math.max(40, sheetW - margin * 2);
  const usableH = Math.max(40, sheetH - margin - bottomReserved);
  const x0 = margin;
  const y0 = margin;

  switch (preset) {
    case 'single':
      return [{ x: x0, y: y0, width: usableW, height: usableH }];
    case 'two_vertical': {
      const w = (usableW - gap) / 2;
      return [
        { x: x0, y: y0, width: w, height: usableH },
        { x: x0 + w + gap, y: y0, width: w, height: usableH },
      ];
    }
    case 'two_horizontal': {
      const h = (usableH - gap) / 2;
      return [
        { x: x0, y: y0, width: usableW, height: h },
        { x: x0, y: y0 + h + gap, width: usableW, height: h },
      ];
    }
    case 'three_left': {
      const leftW = Math.round((usableW - gap) * 0.56);
      const rightW = usableW - gap - leftW;
      const rightH = (usableH - gap) / 2;
      return [
        { x: x0, y: y0, width: leftW, height: usableH },
        { x: x0 + leftW + gap, y: y0, width: rightW, height: rightH },
        { x: x0 + leftW + gap, y: y0 + rightH + gap, width: rightW, height: rightH },
      ];
    }
    case 'three_right': {
      const rightW = Math.round((usableW - gap) * 0.56);
      const leftW = usableW - gap - rightW;
      const leftH = (usableH - gap) / 2;
      return [
        { x: x0, y: y0, width: leftW, height: leftH },
        { x: x0, y: y0 + leftH + gap, width: leftW, height: leftH },
        { x: x0 + leftW + gap, y: y0, width: rightW, height: usableH },
      ];
    }
    case 'three_top': {
      const topH = Math.round((usableH - gap) * 0.55);
      const botH = usableH - gap - topH;
      const botW = (usableW - gap) / 2;
      return [
        { x: x0, y: y0, width: usableW, height: topH },
        { x: x0, y: y0 + topH + gap, width: botW, height: botH },
        { x: x0 + botW + gap, y: y0 + topH + gap, width: botW, height: botH },
      ];
    }
    case 'four_equal': {
      const w = (usableW - gap) / 2;
      const h = (usableH - gap) / 2;
      return [
        { x: x0, y: y0, width: w, height: h },
        { x: x0 + w + gap, y: y0, width: w, height: h },
        { x: x0, y: y0 + h + gap, width: w, height: h },
        { x: x0 + w + gap, y: y0 + h + gap, width: w, height: h },
      ];
    }
    case 'custom_grid': {
      const rows = Math.max(1, Math.min(4, Math.round(options?.gridRows ?? 2)));
      const cols = Math.max(1, Math.min(4, Math.round(options?.gridCols ?? 2)));
      const cellW = (usableW - gap * (cols - 1)) / cols;
      const cellH = (usableH - gap * (rows - 1)) / rows;
      const out: BoxRect[] = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          out.push({
            x: x0 + c * (cellW + gap),
            y: y0 + r * (cellH + gap),
            width: cellW,
            height: cellH,
          });
        }
      }
      return out;
    }
  }
}

export function generateMultiViewportsForLayout(
  layout: Pick<LayoutTab, 'paperSize' | 'orientation' | 'showTitleBlock' | 'viewports'>,
  entities: CadEntity[],
  blocks: Record<string, BlockDefinition>,
  params: {
    preset: MultiViewportPresetId;
    slots: MultiViewportSlotConfig[];
    gapMm?: number;
    gridRows?: number;
    gridCols?: number;
    baseIndexOffset?: number;
    focusOffsets?: boolean;
  }
): PaperViewport[] {
  const dims = PAPER_DIMENSIONS_MM[layout.paperSize] || PAPER_DIMENSIONS_MM.A3;
  const sheetW = layout.orientation === 'landscape' ? dims.height : dims.width;
  const sheetH = layout.orientation === 'landscape' ? dims.width : dims.height;

  const rects = computePresetPaperRects(params.preset, sheetW, sheetH, {
    marginMm: 16,
    gapMm: params.gapMm ?? 6,
    titleBlockClearanceMm: layout.showTitleBlock === false ? 18 : 34,
    gridRows: params.gridRows,
    gridCols: params.gridCols,
  });

  const bbox = getDocumentBBox(entities, blocks);
  const center: Point2D = bbox
    ? { x: (bbox.minX + bbox.maxX) / 2, y: (bbox.minY + bbox.maxY) / 2 }
    : { x: 0, y: 0 };
  const modelW = bbox ? Math.max(10, bbox.maxX - bbox.minX) : 1000;
  const modelH = bbox ? Math.max(10, bbox.maxY - bbox.minY) : 1000;

  return rects.map((r, i) => {
    const slot = params.slots[i];
    const autoFitScale = Math.max(
      1e-6,
      Math.min((r.width * 0.84) / modelW, (r.height * 0.84) / modelH)
    );
    const chosenScale =
      slot && !slot.autoFit && slot.modelScale > 0 ? slot.modelScale : autoFitScale;

    let vpCenter = center;
    if (params.focusOffsets && bbox && rects.length > 1) {
      // Optionally offset detail viewports slightly around the model when creating multi-VP sheets
      const spreadX = (i % 2 === 0 ? -0.08 : 0.08) * modelW;
      const spreadY = (i < 2 ? 0.05 : -0.05) * modelH;
      if (i > 0) {
        vpCenter = { x: center.x + spreadX, y: center.y + spreadY };
      }
    }

    return {
      id: createId('vp'),
      name: slot?.name?.trim() || `VP ${(params.baseIndexOffset ?? 0) + i + 1}`,
      x: Math.round(r.x * 10) / 10,
      y: Math.round(r.y * 10) / 10,
      width: Math.round(r.width * 10) / 10,
      height: Math.round(r.height * 10) / 10,
      modelCenter: vpCenter,
      modelScale: chosenScale,
      annoScaleRatio: computeRatioDenominator(chosenScale),
      locked: Boolean(slot?.locked),
      showBorder: slot?.showBorder !== false,
      visualStyle: slot?.visualStyle || '2d_wireframe',
    };
  });
}
