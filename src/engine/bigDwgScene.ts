import type { CadEntity, Layer, Point2D } from './types';

export const BIG_DWG_BYTE_THRESHOLD = 10 * 1024 * 1024; // 10 MB
export const BIG_DWG_ENTITY_THRESHOLD = 100_000;

export interface BigFileGuardrailDecision {
  isLargeFile: boolean;
  recommendedMode: 'editor' | 'fast_viewer';
  disableLocalAutosave: boolean;
  disableSnapshotUndo: boolean;
  disableJsonDeltaDiff: boolean;
  releaseWasmAfterImport: boolean;
  useObjectStorageOnly: boolean;
  reasons: string[];
}

/**
 * Evaluates memory/performance guardrails for large CAD files (e.g., ~30 MB DWGs)
 * so the browser avoids OOM crashes, GC stalls, and Firestore document overflows.
 */
export function assessBigFileGuardrails(
  byteSize: number,
  entityCount: number
): BigFileGuardrailDecision {
  const reasons: string[] = [];
  if (byteSize >= BIG_DWG_BYTE_THRESHOLD) {
    reasons.push(`File size ${(byteSize / (1024 * 1024)).toFixed(1)} MB exceeds 10 MB threshold.`);
  }
  if (entityCount >= BIG_DWG_ENTITY_THRESHOLD) {
    reasons.push(`Entity count ${entityCount.toLocaleString()} exceeds 100k threshold.`);
  }
  const isLargeFile = reasons.length > 0;
  return {
    isLargeFile,
    recommendedMode: isLargeFile ? 'fast_viewer' : 'editor',
    disableLocalAutosave: isLargeFile,
    disableSnapshotUndo: isLargeFile,
    disableJsonDeltaDiff: isLargeFile,
    releaseWasmAfterImport: byteSize >= BIG_DWG_BYTE_THRESHOLD,
    useObjectStorageOnly: byteSize >= 1024 * 1024,
    reasons,
  };
}

export interface PackedSceneBBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/**
 * Flat Structure-of-Arrays (SoA) binary scene store for huge 2D CAD drawings.
 * Keeps full Float64 world coordinates to prevent jitter on large UTM/civil
 * origins while packing colors and CSR spatial tile indices in typed arrays.
 */
export interface PackedLineScene {
  segmentCount: number;
  /** Length = segmentCount * 4: [x1, y1, x2, y2, ...] in Float64 world units */
  coords: Float64Array;
  /** Length = segmentCount * 4: [r, g, b, a, ...] */
  colors: Uint8Array;
  /** Length = segmentCount: layer index matching `layerIds` */
  layerIndices: Uint16Array;
  layerIds: string[];
  bbox: PackedSceneBBox;
  originX: number;
  originY: number;
  tileCols: number;
  tileRows: number;
  /** CSR tile index offsets: length = tileCols * tileRows + 1 */
  tileOffsets: Uint32Array;
  /** Flat array of segment indices grouped by spatial tile */
  tileSegmentIds: Uint32Array;
  memoryEstimateBytes: number;
}

function parseHexRgba(color: string | undefined, fallback = '#cbd5e1'): [number, number, number, number] {
  const raw = color && color.startsWith('#') ? color.slice(1) : fallback.slice(1);
  if (raw.length === 3) {
    const r = parseInt(raw[0] + raw[0], 16) || 203;
    const g = parseInt(raw[1] + raw[1], 16) || 213;
    const b = parseInt(raw[2] + raw[2], 16) || 225;
    return [r, g, b, 255];
  }
  if (raw.length >= 6) {
    const r = parseInt(raw.slice(0, 2), 16) || 203;
    const g = parseInt(raw.slice(2, 4), 16) || 213;
    const b = parseInt(raw.slice(4, 6), 16) || 225;
    return [r, g, b, 255];
  }
  return [203, 213, 225, 255];
}

function perpendicularDistance(pt: Point2D, start: Point2D, end: Point2D): number {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(pt.x - start.x, pt.y - start.y);
  const t = Math.max(0, Math.min(1, ((pt.x - start.x) * dx + (pt.y - start.y) * dy) / lenSq));
  return Math.hypot(pt.x - (start.x + t * dx), pt.y - (start.y + t * dy));
}

/**
 * Iterative Ramer–Douglas–Peucker polyline decimation for zoom-adaptive LOD on
 * dense contours, alignments, and splines.
 */
export function decimatePolylineLod(points: readonly Point2D[], tolerance: number): Point2D[] {
  const n = points.length;
  if (n <= 2 || tolerance <= 0) return points.slice();
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;
  const stack: Array<[number, number]> = [[0, n - 1]];
  while (stack.length > 0) {
    const [start, end] = stack.pop()!;
    let maxDist = -1;
    let maxIdx = -1;
    for (let i = start + 1; i < end; i++) {
      const d = perpendicularDistance(points[i], points[start], points[end]);
      if (d > maxDist) {
        maxDist = d;
        maxIdx = i;
      }
    }
    if (maxDist > tolerance && maxIdx !== -1) {
      keep[maxIdx] = 1;
      stack.push([start, maxIdx], [maxIdx, end]);
    }
  }
  const out: Point2D[] = [];
  for (let i = 0; i < n; i++) {
    if (keep[i]) out.push(points[i]);
  }
  return out;
}

/**
 * Packs CAD entities into flat typed arrays + a CSR spatial grid suitable for
 * WebGL2 rendering and worker-to-main-thread transferable transfers.
 */
export function buildPackedLineScene(
  entities: readonly CadEntity[],
  layers: readonly Layer[],
  options: { tileGridSize?: number; circleSegments?: number } = {}
): PackedLineScene {
  const tileGridSize = Math.max(4, Math.min(64, options.tileGridSize ?? 16));
  const circleSegments = Math.max(8, Math.min(64, options.circleSegments ?? 24));

  const layerIndexMap = new Map<string, number>();
  const layerColorMap = new Map<string, [number, number, number, number]>();
  const layerIds: string[] = [];
  for (let i = 0; i < layers.length; i++) {
    const l = layers[i];
    layerIndexMap.set(l.id, i);
    layerColorMap.set(l.id, parseHexRgba(l.color));
    layerIds.push(l.id);
  }
  if (layerIds.length === 0) {
    layerIndexMap.set('0', 0);
    layerColorMap.set('0', [203, 213, 225, 255]);
    layerIds.push('0');
  }

  // Pass 1: count segments to allocate exact typed arrays without reallocations
  let segCount = 0;
  for (let i = 0; i < entities.length; i++) {
    const ent = entities[i];
    if (ent.type === 'line') segCount += 1;
    else if (ent.type === 'polyline') {
      const len = ent.points.length;
      if (len >= 2) segCount += ent.closed ? len : len - 1;
    } else if (ent.type === 'circle') {
      segCount += circleSegments;
    } else if (ent.type === 'arc') {
      segCount += Math.max(4, Math.round(circleSegments / 2));
    }
  }

  const coords = new Float64Array(segCount * 4);
  const colors = new Uint8Array(segCount * 4);
  const layerIndices = new Uint16Array(segCount);

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  let cursor = 0;
  const pushSeg = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    rgba: [number, number, number, number],
    lIdx: number
  ) => {
    if (!Number.isFinite(x1) || !Number.isFinite(y1) || !Number.isFinite(x2) || !Number.isFinite(y2)) {
      return;
    }
    const cOff = cursor * 4;
    coords[cOff] = x1;
    coords[cOff + 1] = y1;
    coords[cOff + 2] = x2;
    coords[cOff + 3] = y2;
    colors[cOff] = rgba[0];
    colors[cOff + 1] = rgba[1];
    colors[cOff + 2] = rgba[2];
    colors[cOff + 3] = rgba[3];
    layerIndices[cursor] = lIdx;
    if (x1 < minX) minX = x1;
    if (x2 < minX) minX = x2;
    if (y1 < minY) minY = y1;
    if (y2 < minY) minY = y2;
    if (x1 > maxX) maxX = x1;
    if (x2 > maxX) maxX = x2;
    if (y1 > maxY) maxY = y1;
    if (y2 > maxY) maxY = y2;
    cursor++;
  };

  for (let i = 0; i < entities.length; i++) {
    const ent = entities[i];
    const lIdx = layerIndexMap.get(ent.layerId) ?? 0;
    const rgba =
      ent.color && ent.color !== 'BYLAYER' && ent.color !== 'BYBLOCK'
        ? parseHexRgba(ent.color)
        : layerColorMap.get(ent.layerId) ?? [203, 213, 225, 255];

    if (ent.type === 'line') {
      pushSeg(ent.p1.x, ent.p1.y, ent.p2.x, ent.p2.y, rgba, lIdx);
    } else if (ent.type === 'polyline') {
      const verts = ent.points;
      for (let j = 0; j < verts.length - 1; j++) {
        pushSeg(verts[j].x, verts[j].y, verts[j + 1].x, verts[j + 1].y, rgba, lIdx);
      }
      if (ent.closed && verts.length >= 2) {
        const last = verts[verts.length - 1];
        pushSeg(last.x, last.y, verts[0].x, verts[0].y, rgba, lIdx);
      }
    } else if (ent.type === 'circle') {
      const step = (Math.PI * 2) / circleSegments;
      for (let j = 0; j < circleSegments; j++) {
        const a0 = j * step;
        const a1 = (j + 1) * step;
        pushSeg(
          ent.center.x + Math.cos(a0) * ent.radius,
          ent.center.y + Math.sin(a0) * ent.radius,
          ent.center.x + Math.cos(a1) * ent.radius,
          ent.center.y + Math.sin(a1) * ent.radius,
          rgba,
          lIdx
        );
      }
    } else if (ent.type === 'arc') {
      const segs = Math.max(4, Math.round(circleSegments / 2));
      let sweep = ent.endAngle - ent.startAngle;
      if (sweep <= 0) sweep += Math.PI * 2;
      const step = sweep / segs;
      for (let j = 0; j < segs; j++) {
        const a0 = ent.startAngle + j * step;
        const a1 = ent.startAngle + (j + 1) * step;
        pushSeg(
          ent.center.x + Math.cos(a0) * ent.radius,
          ent.center.y + Math.sin(a0) * ent.radius,
          ent.center.x + Math.cos(a1) * ent.radius,
          ent.center.y + Math.sin(a1) * ent.radius,
          rgba,
          lIdx
        );
      }
    }
  }

  const finalCount = cursor;
  const trimmedCoords = finalCount === segCount ? coords : coords.subarray(0, finalCount * 4);
  const trimmedColors = finalCount === segCount ? colors : colors.subarray(0, finalCount * 4);
  const trimmedLayers = finalCount === segCount ? layerIndices : layerIndices.subarray(0, finalCount);

  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 1;
    maxY = 1;
  }
  const spanX = Math.max(1e-6, maxX - minX);
  const spanY = Math.max(1e-6, maxY - minY);
  const originX = (minX + maxX) * 0.5;
  const originY = (minY + maxY) * 0.5;

  // Build flat CSR spatial grid indexed by segment midpoint
  const totalCells = tileGridSize * tileGridSize;
  const counts = new Uint32Array(totalCells);
  for (let i = 0; i < finalCount; i++) {
    const o = i * 4;
    const mx = (trimmedCoords[o] + trimmedCoords[o + 2]) * 0.5;
    const my = (trimmedCoords[o + 1] + trimmedCoords[o + 3]) * 0.5;
    const cx = Math.min(tileGridSize - 1, Math.max(0, Math.floor(((mx - minX) / spanX) * tileGridSize)));
    const cy = Math.min(tileGridSize - 1, Math.max(0, Math.floor(((my - minY) / spanY) * tileGridSize)));
    counts[cy * tileGridSize + cx]++;
  }

  const tileOffsets = new Uint32Array(totalCells + 1);
  for (let c = 0; c < totalCells; c++) {
    tileOffsets[c + 1] = tileOffsets[c] + counts[c];
  }
  const tileWrite = tileOffsets.slice(0, totalCells);
  const tileSegmentIds = new Uint32Array(finalCount);
  for (let i = 0; i < finalCount; i++) {
    const o = i * 4;
    const mx = (trimmedCoords[o] + trimmedCoords[o + 2]) * 0.5;
    const my = (trimmedCoords[o + 1] + trimmedCoords[o + 3]) * 0.5;
    const cx = Math.min(tileGridSize - 1, Math.max(0, Math.floor(((mx - minX) / spanX) * tileGridSize)));
    const cy = Math.min(tileGridSize - 1, Math.max(0, Math.floor(((my - minY) / spanY) * tileGridSize)));
    const cell = cy * tileGridSize + cx;
    tileSegmentIds[tileWrite[cell]++] = i;
  }

  const memoryEstimateBytes =
    trimmedCoords.byteLength +
    trimmedColors.byteLength +
    trimmedLayers.byteLength +
    tileOffsets.byteLength +
    tileSegmentIds.byteLength;

  return {
    segmentCount: finalCount,
    coords: trimmedCoords,
    colors: trimmedColors,
    layerIndices: trimmedLayers,
    layerIds,
    bbox: { minX, minY, maxX, maxY },
    originX,
    originY,
    tileCols: tileGridSize,
    tileRows: tileGridSize,
    tileOffsets,
    tileSegmentIds,
    memoryEstimateBytes,
  };
}

/**
 * Returns segment indices falling inside the spatial tiles overlapping `viewBox`.
 */
export function queryPackedSceneTiles(scene: PackedLineScene, viewBox: PackedSceneBBox): Uint32Array {
  if (scene.segmentCount === 0) return new Uint32Array(0);
  const { minX, minY, maxX, maxY } = scene.bbox;
  const spanX = Math.max(1e-6, maxX - minX);
  const spanY = Math.max(1e-6, maxY - minY);

  const c0 = Math.max(0, Math.min(scene.tileCols - 1, Math.floor(((viewBox.minX - minX) / spanX) * scene.tileCols)));
  const c1 = Math.max(0, Math.min(scene.tileCols - 1, Math.floor(((viewBox.maxX - minX) / spanX) * scene.tileCols)));
  const r0 = Math.max(0, Math.min(scene.tileRows - 1, Math.floor(((viewBox.minY - minY) / spanY) * scene.tileRows)));
  const r1 = Math.max(0, Math.min(scene.tileRows - 1, Math.floor(((viewBox.maxY - minY) / spanY) * scene.tileRows)));

  let total = 0;
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const cell = r * scene.tileCols + c;
      total += scene.tileOffsets[cell + 1] - scene.tileOffsets[cell];
    }
  }
  const out = new Uint32Array(total);
  let pos = 0;
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const cell = r * scene.tileCols + c;
      const start = scene.tileOffsets[cell];
      const end = scene.tileOffsets[cell + 1];
      out.set(scene.tileSegmentIds.subarray(start, end), pos);
      pos += end - start;
    }
  }
  return out;
}

/**
 * Subtracts a Float64 camera origin on CPU before uploading Float32 vertex
 * buffers to WebGL2 so large UTM/civil coordinates never jitter at high zoom.
 */
export function extractCameraRelativeFloat32Positions(
  scene: PackedLineScene,
  originX = scene.originX,
  originY = scene.originY,
  segmentSubset?: Uint32Array
): { positions: Float32Array; colors: Uint8Array; vertexCount: number } {
  const ids = segmentSubset;
  const count = ids ? ids.length : scene.segmentCount;
  const positions = new Float32Array(count * 4);
  const colors = new Uint8Array(count * 8);

  for (let i = 0; i < count; i++) {
    const segIdx = ids ? ids[i] : i;
    const sOff = segIdx * 4;
    const pOff = i * 4;
    positions[pOff] = scene.coords[sOff] - originX;
    positions[pOff + 1] = scene.coords[sOff + 1] - originY;
    positions[pOff + 2] = scene.coords[sOff + 2] - originX;
    positions[pOff + 3] = scene.coords[sOff + 3] - originY;

    const r = scene.colors[sOff];
    const g = scene.colors[sOff + 1];
    const b = scene.colors[sOff + 2];
    const a = scene.colors[sOff + 3];
    const vOff = i * 8;
    colors[vOff] = r;
    colors[vOff + 1] = g;
    colors[vOff + 2] = b;
    colors[vOff + 3] = a;
    colors[vOff + 4] = r;
    colors[vOff + 5] = g;
    colors[vOff + 6] = b;
    colors[vOff + 7] = a;
  }

  return { positions, colors, vertexCount: count * 2 };
}
