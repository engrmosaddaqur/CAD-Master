import { createId, getSelectionGeometricSummary } from './math';
import type {
  CadEntity,
  DrawingDocument,
  LineEntity,
  Point2D,
  PolylineEntity,
  RectEntity,
  Solid3DEntity,
} from './types';

function makeBase(layerId: string, color = 'BYLAYER') {
  return {
    layerId,
    color,
    linetype: 'BYLAYER' as const,
    lineweight: -1,
    transparency: 0,
  };
}

/**
 * Builds a clean rectangular underlay placeholder frame & label when a binary
 * DWF / DGN / raster-only PDF lacks extractable vector primitives.
 */
export function buildUnderlayFrameEntities(
  badge: string,
  fileName: string,
  width: number,
  height: number,
  layerId = '0'
): CadEntity[] {
  const w = Math.max(100, width);
  const h = Math.max(80, height);
  const frame: RectEntity = {
    id: createId('rect'),
    type: 'rect',
    ...makeBase(layerId, '#38bdf8'),
    p1: { x: 0, y: 0 },
    p2: { x: w, y: h },
  };
  const cross1: LineEntity = {
    id: createId('line'),
    type: 'line',
    ...makeBase(layerId, '#64748b'),
    linetype: 'Dashed',
    p1: { x: 0, y: 0 },
    p2: { x: w, y: h },
  };
  const cross2: LineEntity = {
    id: createId('line'),
    type: 'line',
    ...makeBase(layerId, '#64748b'),
    linetype: 'Dashed',
    p1: { x: 0, y: h },
    p2: { x: w, y: 0 },
  };
  const titleHeight = Math.max(14, Math.min(48, h * 0.045));
  const titleText: CadEntity = {
    id: createId('text'),
    type: 'text',
    ...makeBase(layerId, '#e2e8f0'),
    position: { x: w * 0.04, y: h * 0.5 + titleHeight * 0.6 },
    text: `[${badge}] ${fileName}`,
    height: titleHeight,
    rotation: 0,
    align: 'left',
    styleId: 'txt_standard',
  };
  return [frame, cross1, cross2, titleText];
}

/**
 * Parses AutoCAD Drawing Exchange Binary (.dxb) streams ("AutoCAD DXB 1.0\r\n\x1a\0").
 * Supports Line (1), Point (2), Circle (3), Arc (8), Trace (9), Solid (11),
 * Polyline (19) + Vertex (20) + SeqEnd (17), 3Dface (22), and Scale Factor (128).
 */
export function parseDxbToEntities(buffer: ArrayBuffer, layerId = '0'): {
  entities: CadEntity[];
  warnings: string[];
} {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const entities: CadEntity[] = [];
  const warnings: string[] = [];

  // AutoCAD DXB sentinel: "AutoCAD DXB 1.0\r\n\x1a\0" (19 bytes)
  const headerStr = new TextDecoder('ascii').decode(bytes.subarray(0, Math.min(19, bytes.length)));
  let offset = headerStr.startsWith('AutoCAD DXB 1.0') ? 19 : 0;
  let scaleFactor = 1;
  let inPolyline = false;
  let polyClosed = false;
  let polyPts: Point2D[] = [];

  const readF32 = () => {
    const v = view.getFloat32(offset, true);
    offset += 4;
    return v * scaleFactor;
  };
  const readI16 = () => {
    const v = view.getInt16(offset, true);
    offset += 2;
    return v;
  };

  while (offset < bytes.length) {
    const op = bytes[offset++];
    if (op === 0) break; // EOF

    try {
      if (op === 1) {
        // Line: x1, y1, z1, x2, y2, z2 (float32 or int16 — AutoCAD writes float32 after DXB R10 when scaled, here support float32 when remaining fits)
        if (offset + 24 <= bytes.length) {
          const x1 = readF32();
          const y1 = readF32();
          readF32();
          const x2 = readF32();
          const y2 = readF32();
          readF32();
          entities.push({
            id: createId('line'),
            type: 'line',
            ...makeBase(layerId),
            p1: { x: x1, y: y1 },
            p2: { x: x2, y: y2 },
          });
        } else break;
      } else if (op === 2) {
        if (offset + 8 <= bytes.length) {
          const x = readF32();
          const y = readF32();
          entities.push({
            id: createId('point'),
            type: 'point',
            ...makeBase(layerId),
            position: { x, y },
          });
        } else break;
      } else if (op === 3) {
        if (offset + 12 <= bytes.length) {
          const cx = readF32();
          const cy = readF32();
          const radius = Math.abs(readF32());
          if (radius > 0) {
            entities.push({
              id: createId('circle'),
              type: 'circle',
              ...makeBase(layerId),
              center: { x: cx, y: cy },
              radius,
            });
          }
        } else break;
      } else if (op === 8) {
        if (offset + 20 <= bytes.length) {
          const cx = readF32();
          const cy = readF32();
          const radius = Math.abs(readF32());
          const startAngle = view.getFloat32(offset, true);
          offset += 4;
          const endAngle = view.getFloat32(offset, true);
          offset += 4;
          if (radius > 0) {
            entities.push({
              id: createId('arc'),
              type: 'arc',
              ...makeBase(layerId),
              center: { x: cx, y: cy },
              radius,
              startAngle,
              endAngle,
            });
          }
        } else break;
      } else if (op === 9 || op === 11 || op === 22) {
        // Trace / Solid / 3Dface (4 XY corners)
        if (offset + 32 <= bytes.length) {
          const pts: Point2D[] = [];
          for (let i = 0; i < 4; i++) {
            pts.push({ x: readF32(), y: readF32() });
          }
          entities.push({
            id: createId('polyline'),
            type: 'polyline',
            ...makeBase(layerId),
            points: pts,
            closed: true,
          });
        } else break;
      } else if (op === 19) {
        if (offset + 2 <= bytes.length) {
          polyClosed = (readI16() & 1) !== 0;
          inPolyline = true;
          polyPts = [];
        } else break;
      } else if (op === 20 && inPolyline) {
        if (offset + 8 <= bytes.length) {
          polyPts.push({ x: readF32(), y: readF32() });
        } else break;
      } else if (op === 17) {
        if (inPolyline && polyPts.length >= 2) {
          entities.push({
            id: createId('polyline'),
            type: 'polyline',
            ...makeBase(layerId),
            points: polyPts,
            closed: polyClosed,
          });
        }
        inPolyline = false;
        polyPts = [];
      } else if (op === 128) {
        if (offset + 4 <= bytes.length) {
          const nextScale = view.getFloat32(offset, true);
          offset += 4;
          if (Number.isFinite(nextScale) && nextScale > 0) scaleFactor = nextScale;
        } else break;
      } else {
        warnings.push(`Stopped DXB scan at unsupported opcode 0x${op.toString(16)}.`);
        break;
      }
    } catch {
      break;
    }
  }

  if (inPolyline && polyPts.length >= 2) {
    entities.push({
      id: createId('polyline'),
      type: 'polyline',
      ...makeBase(layerId),
      points: polyPts,
      closed: polyClosed,
    });
  }

  return { entities, warnings };
}

/**
 * Parses standard / Aldus Placeable Windows Metafile (.wmf) vector drawing records
 * (MoveTo, LineTo, Polyline, Polygon, Rectangle, Ellipse) into CAD entities.
 */
export function parseWmfToEntities(buffer: ArrayBuffer, layerId = '0'): {
  entities: CadEntity[];
  warnings: string[];
} {
  const view = new DataView(buffer);
  const entities: CadEntity[] = [];
  const warnings: string[] = [];
  if (buffer.byteLength < 18) {
    return { entities, warnings: ['File is too small to be a valid WMF metafile.'] };
  }

  let offset = 0;
  let unitsPerInch = 96;
  // Check Aldus Placeable Metafile magic 0x9AC6CDD7
  if (view.getUint32(0, true) === 0x9ac6cdd7) {
    const inch = view.getUint16(14, true);
    if (inch > 0) unitsPerInch = inch;
    offset = 22;
  }
  const mmPerUnit = 25.4 / unitsPerInch;
  const headerSizeWords = view.getUint16(offset + 2, true) || 9;
  offset += headerSizeWords * 2;

  let penPos: Point2D = { x: 0, y: 0 };
  const mapPt = (x: number, y: number): Point2D => ({
    x: Math.round(x * mmPerUnit * 1000) / 1000,
    y: Math.round(-y * mmPerUnit * 1000) / 1000,
  });

  while (offset + 6 <= buffer.byteLength) {
    const sizeWords = view.getUint32(offset, true);
    const fn = view.getUint16(offset + 4, true);
    const byteLen = sizeWords * 2;
    if (sizeWords < 3 || offset + byteLen > buffer.byteLength) break;
    if (fn === 0x0000) break; // META_EOF

    const paramsOffset = offset + 6;
    if (fn === 0x0214 && byteLen >= 10) {
      // META_MOVETO (y, x)
      const y = view.getInt16(paramsOffset, true);
      const x = view.getInt16(paramsOffset + 2, true);
      penPos = mapPt(x, y);
    } else if (fn === 0x0213 && byteLen >= 10) {
      // META_LINETO (y, x)
      const y = view.getInt16(paramsOffset, true);
      const x = view.getInt16(paramsOffset + 2, true);
      const nextPt = mapPt(x, y);
      entities.push({
        id: createId('line'),
        type: 'line',
        ...makeBase(layerId),
        p1: penPos,
        p2: nextPt,
      });
      penPos = nextPt;
    } else if ((fn === 0x0325 || fn === 0x0324) && byteLen >= 8) {
      // META_POLYLINE (0x0325) or META_POLYGON (0x0324)
      const count = view.getUint16(paramsOffset, true);
      const pts: Point2D[] = [];
      for (let i = 0; i < count && paramsOffset + 2 + i * 4 + 4 <= offset + byteLen; i++) {
        const px = view.getInt16(paramsOffset + 2 + i * 4, true);
        const py = view.getInt16(paramsOffset + 2 + i * 4 + 2, true);
        pts.push(mapPt(px, py));
      }
      if (pts.length >= 2) {
        entities.push({
          id: createId('polyline'),
          type: 'polyline',
          ...makeBase(layerId),
          points: pts,
          closed: fn === 0x0324,
        });
      }
    } else if (fn === 0x041b && byteLen >= 14) {
      // META_RECTANGLE (bottom, right, top, left)
      const bottom = view.getInt16(paramsOffset, true);
      const right = view.getInt16(paramsOffset + 2, true);
      const top = view.getInt16(paramsOffset + 4, true);
      const left = view.getInt16(paramsOffset + 6, true);
      entities.push({
        id: createId('rect'),
        type: 'rect',
        ...makeBase(layerId),
        p1: mapPt(left, top),
        p2: mapPt(right, bottom),
      });
    } else if (fn === 0x0418 && byteLen >= 14) {
      // META_ELLIPSE (bottom, right, top, left)
      const bottom = view.getInt16(paramsOffset, true);
      const right = view.getInt16(paramsOffset + 2, true);
      const top = view.getInt16(paramsOffset + 4, true);
      const left = view.getInt16(paramsOffset + 6, true);
      const pA = mapPt(left, top);
      const pB = mapPt(right, bottom);
      const rx = Math.abs(pB.x - pA.x) / 2;
      const ry = Math.abs(pB.y - pA.y) / 2;
      if (rx > 0 && ry > 0) {
        entities.push({
          id: createId('ellipse'),
          type: 'ellipse',
          ...makeBase(layerId),
          center: { x: (pA.x + pB.x) / 2, y: (pA.y + pB.y) / 2 },
          rx,
          ry,
          rotation: 0,
        });
      }
    }

    offset += byteLen;
  }

  return { entities, warnings };
}

/**
 * Parses STL (binary/ASCII), OBJ, or basic 3DS mesh buffers into a Solid3DEntity
 * with full triangle mesh (`csgMesh`) plus a projected 2D wireframe Polyline footprint.
 */
export function parseMeshFileToSolidAndEntities(
  buffer: ArrayBuffer,
  fileName: string,
  layerId = '0'
): {
  solid: Solid3DEntity | null;
  entities: CadEntity[];
  triangleCount: number;
} {
  const lower = fileName.toLowerCase();
  const positions: number[] = [];
  const normals: number[] = [];
  const entities: CadEntity[] = [];

  const pushTri = (
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    cx: number, cy: number, cz: number,
    nx?: number, ny?: number, nz?: number
  ) => {
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    let fnx = nx ?? 0;
    let fny = ny ?? 0;
    let fnz = nz ?? 1;
    if (nx === undefined || ny === undefined || nz === undefined) {
      const ux = bx - ax, uy = by - ay, uz = bz - az;
      const vx = cx - ax, vy = cy - ay, vz = cz - az;
      fnx = uy * vz - uz * vy;
      fny = uz * vx - ux * vz;
      fnz = ux * vy - uy * vx;
      const len = Math.hypot(fnx, fny, fnz) || 1;
      fnx /= len; fny /= len; fnz /= len;
    }
    normals.push(fnx, fny, fnz, fnx, fny, fnz, fnx, fny, fnz);
  };

  if (lower.endsWith('.obj')) {
    const text = new TextDecoder('utf-8').decode(buffer);
    const verts: Array<[number, number, number]> = [];
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (line.startsWith('v ')) {
        const parts = line.slice(2).trim().split(/\s+/).map(Number);
        if (parts.length >= 3 && parts.slice(0, 3).every(Number.isFinite)) {
          verts.push([parts[0], parts[1], parts[2]]);
        }
      } else if (line.startsWith('f ')) {
        const idxTokens = line
          .slice(2)
          .trim()
          .split(/\s+/)
          .map((tok) => parseInt(tok.split('/')[0], 10))
          .filter((n) => Number.isFinite(n) && n !== 0)
          .map((n) => (n < 0 ? verts.length + n : n - 1));
        for (let i = 1; i + 1 < idxTokens.length; i++) {
          const a = verts[idxTokens[0]];
          const b = verts[idxTokens[i]];
          const c = verts[idxTokens[i + 1]];
          if (a && b && c) pushTri(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
        }
      }
    }
  } else if (lower.endsWith('.stl')) {
    const head = new TextDecoder('ascii').decode(new Uint8Array(buffer, 0, Math.min(256, buffer.byteLength)));
    const isAscii = /^\s*solid\b/i.test(head) && /facet\s+normal/i.test(head);
    if (isAscii) {
      const text = new TextDecoder('utf-8').decode(buffer);
      const triVerts: Array<[number, number, number]> = [];
      let curN: [number, number, number] = [0, 0, 1];
      for (const rawLine of text.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (line.startsWith('facet normal')) {
          const p = line.replace('facet normal', '').trim().split(/\s+/).map(Number);
          if (p.length >= 3) curN = [p[0] || 0, p[1] || 0, p[2] || 1];
          triVerts.length = 0;
        } else if (line.startsWith('vertex ')) {
          const p = line.slice(7).trim().split(/\s+/).map(Number);
          if (p.length >= 3) triVerts.push([p[0], p[1], p[2]]);
        } else if (line.startsWith('endfacet') && triVerts.length >= 3) {
          pushTri(
            triVerts[0][0], triVerts[0][1], triVerts[0][2],
            triVerts[1][0], triVerts[1][1], triVerts[1][2],
            triVerts[2][0], triVerts[2][1], triVerts[2][2],
            curN[0], curN[1], curN[2]
          );
        }
      }
    } else if (buffer.byteLength >= 84) {
      const view = new DataView(buffer);
      const count = Math.min(view.getUint32(80, true), Math.floor((buffer.byteLength - 84) / 50));
      for (let i = 0; i < count; i++) {
        const base = 84 + i * 50;
        const nx = view.getFloat32(base, true);
        const ny = view.getFloat32(base + 4, true);
        const nz = view.getFloat32(base + 8, true);
        pushTri(
          view.getFloat32(base + 12, true), view.getFloat32(base + 16, true), view.getFloat32(base + 20, true),
          view.getFloat32(base + 24, true), view.getFloat32(base + 28, true), view.getFloat32(base + 32, true),
          view.getFloat32(base + 36, true), view.getFloat32(base + 40, true), view.getFloat32(base + 44, true),
          nx, ny, nz
        );
      }
    }
  } else if (lower.endsWith('.3ds') && buffer.byteLength >= 6) {
    // Parse 3DS chunk tree (0x4D4D main -> 0x3D3D 3D Editor -> 0x4000 object -> 0x4100 trimsh -> 0x4110 verts, 0x4120 faces)
    const view = new DataView(buffer);
    let objVerts: Array<[number, number, number]> = [];
    const scanChunks = (start: number, end: number) => {
      let ptr = start;
      while (ptr + 6 <= end) {
        const chunkId = view.getUint16(ptr, true);
        const chunkLen = view.getUint32(ptr + 2, true);
        if (chunkLen < 6 || ptr + chunkLen > end) break;
        if (chunkId === 0x4d4d || chunkId === 0x3d3d || chunkId === 0x4100) {
          scanChunks(ptr + 6, ptr + chunkLen);
        } else if (chunkId === 0x4000) {
          let nameEnd = ptr + 6;
          while (nameEnd < ptr + chunkLen && view.getUint8(nameEnd) !== 0) nameEnd++;
          objVerts = [];
          scanChunks(nameEnd + 1, ptr + chunkLen);
        } else if (chunkId === 0x4110 && ptr + 8 <= ptr + chunkLen) {
          const vCount = view.getUint16(ptr + 6, true);
          let vPtr = ptr + 8;
          for (let i = 0; i < vCount && vPtr + 12 <= ptr + chunkLen; i++) {
            objVerts.push([
              view.getFloat32(vPtr, true),
              view.getFloat32(vPtr + 4, true),
              view.getFloat32(vPtr + 8, true),
            ]);
            vPtr += 12;
          }
        } else if (chunkId === 0x4120 && ptr + 8 <= ptr + chunkLen) {
          const fCount = view.getUint16(ptr + 6, true);
          let fPtr = ptr + 8;
          for (let i = 0; i < fCount && fPtr + 8 <= ptr + chunkLen; i++) {
            const i0 = view.getUint16(fPtr, true);
            const i1 = view.getUint16(fPtr + 2, true);
            const i2 = view.getUint16(fPtr + 4, true);
            const a = objVerts[i0];
            const b = objVerts[i1];
            const c = objVerts[i2];
            if (a && b && c) pushTri(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
            fPtr += 8;
          }
        }
        ptr += chunkLen;
      }
    };
    scanChunks(0, buffer.byteLength);
  }

  const triangleCount = positions.length / 9;
  if (triangleCount === 0) {
    return { solid: null, entities, triangleCount: 0 };
  }

  // Compute XY bounding box for 2D plan footprint + centered 3D solid
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    minX = Math.min(minX, positions[i]);
    maxX = Math.max(maxX, positions[i]);
    minY = Math.min(minY, positions[i + 1]);
    maxY = Math.max(maxY, positions[i + 1]);
  }
  const footprint: PolylineEntity = {
    id: createId('polyline'),
    type: 'polyline',
    ...makeBase(layerId, '#f59e0b'),
    points: [
      { x: minX, y: minY },
      { x: maxX, y: minY },
      { x: maxX, y: maxY },
      { x: minX, y: maxY },
    ],
    closed: true,
  };
  entities.push(footprint);

  // Also project up to 400 wireframe triangle edges for immediate 2D plan inspection
  const maxEdges = Math.min(triangleCount, 350);
  for (let t = 0; t < maxEdges; t++) {
    const o = t * 9;
    entities.push({
      id: createId('polyline'),
      type: 'polyline',
      ...makeBase(layerId),
      points: [
        { x: positions[o], y: positions[o + 1] },
        { x: positions[o + 3], y: positions[o + 4] },
        { x: positions[o + 6], y: positions[o + 7] },
      ],
      closed: true,
    });
  }

  const solid: Solid3DEntity = {
    id: createId('solid3d'),
    name: fileName.replace(/\.[^.]+$/, '') || 'Imported Mesh',
    primitiveType: 'extrude',
    layerId,
    color: 'BYLAYER',
    materialPreset: 'anodized_aluminum',
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    params: {
      width: Math.max(10, maxX - minX),
      depth: Math.max(10, maxY - minY),
      height: 100,
    },
    csgMesh: { positions, normals },
    visible: true,
  };

  return { solid, entities, triangleCount };
}

/**
 * Parses ASCII ACIS (.sat) solid geometry records into CAD Solid3D primitives
 * and 2D plan projection outlines.
 */
export function parseAcisSatToSolidsAndEntities(
  text: string,
  fileName: string,
  layerId = '0'
): {
  solids: Solid3DEntity[];
  entities: CadEntity[];
} {
  const solids: Solid3DEntity[] = [];
  const entities: CadEntity[] = [];

  const points: Array<{ x: number; y: number; z: number }> = [];
  const ptMatches = text.matchAll(/\bpoint\s+[^\n]*?\s(-?\d+(?:\.\d+)?(?:e[+-]?\d+)?)\s+(-?\d+(?:\.\d+)?(?:e[+-]?\d+)?)\s+(-?\d+(?:\.\d+)?(?:e[+-]?\d+)?)\s*#/gi);
  for (const m of ptMatches) {
    const x = parseFloat(m[1]);
    const y = parseFloat(m[2]);
    const z = parseFloat(m[3]);
    if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
      points.push({ x, y, z });
    }
  }

  const hasSphere = /\bsphere-surface\b/i.test(text);
  const hasCone = /\bcone-surface\b/i.test(text);
  const hasTorus = /\btorus-surface\b/i.test(text);

  let minX = 0, minY = 0, minZ = 0, maxX = 1000, maxY = 1000, maxZ = 1000;
  if (points.length >= 2) {
    minX = Math.min(...points.map((p) => p.x));
    minY = Math.min(...points.map((p) => p.y));
    minZ = Math.min(...points.map((p) => p.z));
    maxX = Math.max(...points.map((p) => p.x));
    maxY = Math.max(...points.map((p) => p.y));
    maxZ = Math.max(...points.map((p) => p.z));
  }

  const w = Math.max(50, maxX - minX);
  const d = Math.max(50, maxY - minY);
  const h = Math.max(50, maxZ - minZ);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;

  const primitiveType = hasSphere ? 'sphere' : hasTorus ? 'torus' : hasCone ? 'cylinder' : 'box';
  const baseName = fileName.replace(/\.[^.]+$/, '') || 'ACIS_Solid';

  if (points.length > 0 || /\bbody\b/i.test(text) || /\blump\b/i.test(text)) {
    solids.push({
      id: createId('solid3d'),
      name: baseName,
      primitiveType,
      layerId,
      color: 'BYLAYER',
      materialPreset: 'brushed_steel',
      position: { x: cx, y: cy, z: minZ },
      rotation: { x: 0, y: 0, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
      params: {
        width: w,
        depth: d,
        height: h,
        radius: Math.max(w, d) / 2,
      },
      visible: true,
    });
    entities.push({
      id: createId('rect'),
      type: 'rect',
      ...makeBase(layerId, '#38bdf8'),
      p1: { x: cx - w / 2, y: cy - d / 2 },
      p2: { x: cx + w / 2, y: cy + d / 2 },
    });
  }

  return { solids, entities };
}

export type CadFieldCategory = 'Document' | 'Date & Time' | 'Drawing & Scale' | 'Object';
export type CadFieldFormat = 'as_is' | 'upper' | 'lower' | 'title';

export interface CadFieldDefinition {
  key: string;
  label: string;
  category: CadFieldCategory;
  description: string;
}

export const CAD_FIELD_CATALOG: CadFieldDefinition[] = [
  { key: 'Filename', label: 'Filename', category: 'Document', description: 'Current drawing filename' },
  { key: 'Author', label: 'Author', category: 'Document', description: 'Drawing author metadata' },
  { key: 'Title', label: 'Title / Template', category: 'Document', description: 'Drawing title or template name' },
  { key: 'Subject', label: 'Subject / Description', category: 'Document', description: 'Drawing subject or description' },
  { key: 'Date', label: 'Date (Current)', category: 'Date & Time', description: 'Current local date' },
  { key: 'CreateDate', label: 'Create Date', category: 'Date & Time', description: 'Date drawing was created' },
  { key: 'SaveDate', label: 'Last Save Date', category: 'Date & Time', description: 'Last modified timestamp' },
  { key: 'PlotDate', label: 'Plot Date', category: 'Date & Time', description: 'Plot timestamp' },
  { key: 'DrawingUnits', label: 'Drawing Units', category: 'Drawing & Scale', description: 'Active INSUNITS & precision' },
  { key: 'ActiveLayer', label: 'Active Layer', category: 'Drawing & Scale', description: 'Current active drawing layer' },
  { key: 'AnnotationScale', label: 'Annotation Scale', category: 'Drawing & Scale', description: 'Current CANNOSCALE value' },
  { key: 'LayoutName', label: 'Active Layout', category: 'Drawing & Scale', description: 'Current Model or Paper layout tab' },
  { key: 'PaperSize', label: 'Paper Size', category: 'Drawing & Scale', description: 'Active layout sheet size & orientation' },
  { key: 'EntityCount', label: 'Total Objects', category: 'Drawing & Scale', description: 'Count of entities in Model Space' },
  { key: 'SelectedArea', label: 'Selected Object Area', category: 'Object', description: 'Area of currently selected geometry' },
  { key: 'SelectedLength', label: 'Selected Object Length', category: 'Object', description: 'Length/perimeter of selected geometry' },
];

export function resolveCadFieldValue(
  fieldKey: string,
  doc: DrawingDocument,
  selectedEntities: CadEntity[] = [],
  formatCase: CadFieldFormat = 'as_is'
): string {
  const lay = doc.layouts.find((l) => l.id === doc.activeLayoutId) || doc.layouts[0];
  const activeLayer = doc.layers.find((l) => l.id === doc.activeLayerId);
  const summary = selectedEntities.length > 0
    ? getSelectionGeometricSummary(selectedEntities, doc.blocks)
    : null;
  const nowStr = new Date().toISOString().slice(0, 10);

  let raw = '';
  switch (fieldKey) {
    case 'Filename':
      raw = doc.metadata.filename || 'Drawing1.dwg';
      break;
    case 'Author':
      raw = doc.metadata.author || 'CAD Designer';
      break;
    case 'Title':
      raw = doc.metadata.title || doc.metadata.templateName || doc.metadata.filename;
      break;
    case 'Subject':
      raw = doc.metadata.subject || doc.metadata.description || 'Engineering Drawing';
      break;
    case 'Date':
    case 'PlotDate':
      raw = nowStr;
      break;
    case 'CreateDate':
      raw = (doc.metadata.createdAt || nowStr).slice(0, 10);
      break;
    case 'SaveDate':
      raw = (doc.metadata.modifiedAt || nowStr).slice(0, 10);
      break;
    case 'DrawingUnits':
      raw = `${doc.settings.units} (${doc.settings.linearUnitFormat || 'Decimal'})`;
      break;
    case 'ActiveLayer':
      raw = activeLayer?.name || doc.activeLayerId || '0';
      break;
    case 'AnnotationScale':
      raw = doc.settings.annoScale || '1:1';
      break;
    case 'LayoutName':
      raw = lay?.name || 'Model';
      break;
    case 'PaperSize':
      raw = lay ? `${lay.paperSize} (${lay.orientation})` : 'A3 (landscape)';
      break;
    case 'EntityCount':
      raw = `${doc.entities.length} objects`;
      break;
    case 'SelectedArea': {
      const areaVal = summary
        ? summary.directArea + summary.closedLoops.reduce((acc, l) => acc + l.area, 0)
        : 0;
      raw = `${areaVal.toFixed(doc.settings.precision ?? 2)} sq ${doc.settings.units}`;
      break;
    }
    case 'SelectedLength': {
      const lenVal = summary ? summary.totalLength : 0;
      raw = `${lenVal.toFixed(doc.settings.precision ?? 2)} ${doc.settings.units}`;
      break;
    }
    default:
      raw = fieldKey;
  }

  if (formatCase === 'upper') return raw.toUpperCase();
  if (formatCase === 'lower') return raw.toLowerCase();
  if (formatCase === 'title') {
    return raw.replace(/\b\w/g, (ch) => ch.toUpperCase());
  }
  return raw;
}
