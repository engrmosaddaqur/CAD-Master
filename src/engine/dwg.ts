import {
  Dwg_File_Type,
  LibreDwg,
  type DwgDatabase,
  type DwgEntity,
  type LibreDwgEx,
} from '@mlightcad/libredwg-web';
import {
  aciToHex,
  cleanAutoCadText,
  insunitsToUnitName,
  normalizeLinetype,
  tessellateBulgePolyline,
  type DxfConversionReport,
} from './dxf';
import { createId, radToDeg } from './math';
import { createBlankMetricDocument } from './templates';
import type {
  BlockDefinition,
  CadEntity,
  DrawingDocument,
  Layer,
  LinetypeName,
  Point2D,
} from './types';

let libreDwgPromise: Promise<LibreDwgEx> | null = null;

export async function getLibreDwg(): Promise<LibreDwgEx> {
  if (!libreDwgPromise) {
    const wasmDir =
      typeof window !== 'undefined'
        ? window.location.protocol === 'file:'
          ? './wasm'
          : '/wasm'
        : './node_modules/@mlightcad/libredwg-web/wasm';
    libreDwgPromise = LibreDwg.create(wasmDir).catch((err) => {
      libreDwgPromise = null;
      throw err;
    });
  }
  return libreDwgPromise;
}

export function isBinaryDxf(bytes: Uint8Array | ArrayBuffer): boolean {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (view.length < 18) return false;
  const sig = 'AutoCAD Binary DXF';
  for (let i = 0; i < sig.length; i++) {
    if (view[i] !== sig.charCodeAt(i)) return false;
  }
  return true;
}

function rgb24ToHex(rgb?: number): string | null {
  if (typeof rgb !== 'number' || !Number.isFinite(rgb) || rgb < 0) return null;
  const val = Math.trunc(rgb) & 0xffffff;
  return `#${val.toString(16).padStart(6, '0')}`;
}

function resolveDwgColor(ent: { color?: number; colorIndex?: number }): string {
  const rgbHex = rgb24ToHex(ent.color);
  if (rgbHex && ent.colorIndex !== 256) {
    return rgbHex;
  }
  if (typeof ent.colorIndex === 'number') {
    if (ent.colorIndex === 256) return 'BYLAYER';
    if (ent.colorIndex === 0) return '#ffffff';
    return aciToHex(ent.colorIndex);
  }
  return 'BYLAYER';
}

function toArrayBuffer(input: ArrayBuffer | Uint8Array): ArrayBuffer {
  if (input instanceof ArrayBuffer) return input;
  if (
    input.buffer instanceof ArrayBuffer &&
    input.byteOffset === 0 &&
    input.byteLength === input.buffer.byteLength
  ) {
    return input.buffer;
  }
  const copy = new Uint8Array(input.byteLength);
  copy.set(input);
  return copy.buffer;
}

function mapSingleDwgEntity(
  ent: DwgEntity,
  ensureLayer: (name: string) => Layer,
  skippedTypes: Record<string, number>
): CadEntity[] {
  const layer = ensureLayer(ent.layer || '0');
  const color = resolveDwgColor(ent);
  const linetype: LinetypeName | 'BYLAYER' =
    ent.lineType && ent.lineType.toUpperCase() !== 'BYLAYER'
      ? normalizeLinetype(ent.lineType)
      : 'BYLAYER';

  const base = {
    layerId: layer.id,
    color,
    linetype,
    lineweight: -1,
    transparency: 0,
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const e = ent as any;

  switch (ent.type) {
    case 'LINE': {
      if (!e.startPoint || !e.endPoint) return [];
      return [
        {
          ...base,
          id: createId('line'),
          type: 'line',
          p1: { x: Number(e.startPoint.x) || 0, y: Number(e.startPoint.y) || 0 },
          p2: { x: Number(e.endPoint.x) || 0, y: Number(e.endPoint.y) || 0 },
        },
      ];
    }

    case 'CIRCLE': {
      if (!e.center) return [];
      return [
        {
          ...base,
          id: createId('circle'),
          type: 'circle',
          center: { x: Number(e.center.x) || 0, y: Number(e.center.y) || 0 },
          radius: Math.max(0.01, Number(e.radius) || 10),
        },
      ];
    }

    case 'ARC': {
      if (!e.center) return [];
      return [
        {
          ...base,
          id: createId('arc'),
          type: 'arc',
          center: { x: Number(e.center.x) || 0, y: Number(e.center.y) || 0 },
          radius: Math.max(0.01, Number(e.radius) || 10),
          startAngle: Number(e.startAngle) || 0,
          endAngle: Number(e.endAngle) || Math.PI / 2,
        },
      ];
    }

    case 'ELLIPSE': {
      if (!e.center || !e.majorAxisEndPoint) return [];
      const mx = Number(e.majorAxisEndPoint.x) || 10;
      const my = Number(e.majorAxisEndPoint.y) || 0;
      const rx = Math.max(0.01, Math.hypot(mx, my));
      const ratio = Math.max(0.01, Number(e.axisRatio) || 0.5);
      return [
        {
          ...base,
          id: createId('ellipse'),
          type: 'ellipse',
          center: { x: Number(e.center.x) || 0, y: Number(e.center.y) || 0 },
          rx,
          ry: Math.max(0.01, rx * ratio),
          rotation: Math.atan2(my, mx),
        },
      ];
    }

    case 'LWPOLYLINE': {
      const verts: Array<{ x: number; y: number; bulge?: number }> = Array.isArray(e.vertices)
        ? e.vertices.map((v: { x?: number; y?: number; bulge?: number }) => ({
            x: Number(v.x) || 0,
            y: Number(v.y) || 0,
            bulge: Number(v.bulge) || 0,
          }))
        : [];
      const closed = (Number(e.flag || 0) & 1) === 1;
      const pts = tessellateBulgePolyline(verts, closed);
      if (pts.length < 2) return [];
      return [
        {
          ...base,
          id: createId('pline'),
          type: 'polyline',
          points: pts,
          closed,
        },
      ];
    }

    case 'POLYLINE2D':
    case 'POLYLINE3D': {
      const verts: Array<{ x: number; y: number; bulge?: number }> = Array.isArray(e.vertices)
        ? e.vertices.map((v: { x?: number; y?: number; bulge?: number }) => ({
            x: Number(v.x) || 0,
            y: Number(v.y) || 0,
            bulge: Number(v.bulge) || 0,
          }))
        : [];
      const closed = (Number(e.flag || 0) & 1) === 1;
      const pts = tessellateBulgePolyline(verts, closed);
      if (pts.length < 2) return [];
      return [
        {
          ...base,
          id: createId('pline'),
          type: 'polyline',
          points: pts,
          closed,
        },
      ];
    }

    case 'POINT': {
      const p = e.position || e.center || { x: 0, y: 0 };
      return [
        {
          ...base,
          id: createId('pt'),
          type: 'point',
          position: { x: Number(p.x) || 0, y: Number(p.y) || 0 },
        },
      ];
    }

    case 'TEXT':
    case 'ATTRIB':
    case 'ATTDEF': {
      const p = e.startPoint || e.endPoint || e.position || { x: 0, y: 0 };
      const txt = cleanAutoCadText(String(e.text ?? e.defaultValue ?? ''));
      if (!txt) return [];
      return [
        {
          ...base,
          id: createId('txt'),
          type: 'text',
          position: { x: Number(p.x) || 0, y: Number(p.y) || 0 },
          height: Math.max(1, Number(e.textHeight) || 180),
          text: txt,
          rotation: radToDeg(Number(e.rotation) || 0),
          align: e.halign === 1 || e.halign === 4 ? 'center' : e.halign === 2 ? 'right' : 'left',
          styleId: 'txt_standard',
        },
      ];
    }

    case 'MTEXT': {
      const p = e.insertionPoint || { x: 0, y: 0 };
      const txt = cleanAutoCadText(String(e.text ?? ''));
      if (!txt) return [];
      const rot =
        typeof e.rotation === 'number' && Number.isFinite(e.rotation) && e.rotation !== 0
          ? radToDeg(e.rotation)
          : e.direction
            ? radToDeg(Math.atan2(Number(e.direction.y) || 0, Number(e.direction.x) || 1))
            : 0;
      return [
        {
          ...base,
          id: createId('mtxt'),
          type: 'mtext',
          position: { x: Number(p.x) || 0, y: Number(p.y) || 0 },
          height: Math.max(1, Number(e.textHeight) || 180),
          width: Math.max(10, Number(e.rectWidth) || 1000),
          text: txt,
          rotation: rot,
          align: 'left',
          styleId: 'txt_standard',
        },
      ];
    }

    case 'SPLINE': {
      const rawPts =
        Array.isArray(e.controlPoints) && e.controlPoints.length >= 2
          ? e.controlPoints
          : Array.isArray(e.fitPoints)
            ? e.fitPoints
            : [];
      const pts: Point2D[] = rawPts.map((p: { x?: number; y?: number }) => ({
        x: Number(p.x) || 0,
        y: Number(p.y) || 0,
      }));
      if (pts.length < 2) return [];
      return [
        {
          ...base,
          id: createId('spl'),
          type: 'spline',
          controlPoints: pts,
          closed: (Number(e.flag || 0) & 1) === 1,
        },
      ];
    }

    case 'INSERT': {
      const cols = Math.max(1, Number(e.columnCount) || 1);
      const rows = Math.max(1, Number(e.rowCount) || 1);
      const colSpace = Number(e.columnSpacing) || 0;
      const rowSpace = Number(e.rowSpacing) || 0;
      const basePos = e.insertionPoint || { x: 0, y: 0 };
      const rotRad = Number(e.rotation) || 0;
      const rotDeg = radToDeg(rotRad);
      const out: CadEntity[] = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const lx = c * colSpace;
          const ly = r * rowSpace;
          const gx = (Number(basePos.x) || 0) + lx * Math.cos(rotRad) - ly * Math.sin(rotRad);
          const gy = (Number(basePos.y) || 0) + lx * Math.sin(rotRad) + ly * Math.cos(rotRad);
          out.push({
            ...base,
            id: createId('blk'),
            type: 'blockref',
            blockName: String(e.name || 'BLOCK'),
            position: { x: gx, y: gy },
            scaleX: Number(e.xScale) || 1,
            scaleY: Number(e.yScale) || 1,
            rotation: rotDeg,
          });
        }
      }
      return out;
    }

    case 'DIMENSION': {
      const rawFlag = Number(e.dimensionType || 0);
      const dimType = rawFlag & 7;
      const subtype =
        dimType === 1
          ? 'aligned'
          : dimType === 2 || dimType === 5
            ? 'angular'
            : dimType === 3
              ? 'diameter'
              : dimType === 4
                ? 'radius'
                : dimType === 6
                  ? 'ordinate'
                  : 'linear';
      const p1Raw = e.subDefinitionPoint1 || e.centerPoint || e.definitionPoint || { x: 0, y: 0 };
      const p2Raw = e.subDefinitionPoint2 || e.definitionPoint || p1Raw;
      const textRaw = e.textPoint || e.definitionPoint || p2Raw;
      const p3Raw = e.centerPoint || e.arcPoint;
      return [
        {
          ...base,
          id: createId('dim'),
          type: 'dimension',
          subtype,
          p1: { x: Number(p1Raw.x) || 0, y: Number(p1Raw.y) || 0 },
          p2: { x: Number(p2Raw.x) || 0, y: Number(p2Raw.y) || 0 },
          p3:
            subtype === 'angular' && p3Raw
              ? { x: Number(p3Raw.x) || 0, y: Number(p3Raw.y) || 0 }
              : undefined,
          ordinateAxis: dimType === 6 ? ((rawFlag & 64) === 64 ? 'X' : 'Y') : undefined,
          textPos: { x: Number(textRaw.x) || 0, y: Number(textRaw.y) || 0 },
          overrideText: typeof e.text === 'string' && e.text !== '<>' ? e.text : undefined,
          styleId: 'dim_iso25',
        },
      ];
    }

    case 'HATCH': {
      const paths = Array.isArray(e.boundaryPaths) ? e.boundaryPaths : [];
      const created: CadEntity[] = [];
      for (const path of paths) {
        let pts: Point2D[] = [];
        if (Array.isArray(path.vertices) && path.vertices.length >= 3) {
          pts = tessellateBulgePolyline(
            path.vertices.map((v: { x?: number; y?: number; bulge?: number }) => ({
              x: Number(v.x) || 0,
              y: Number(v.y) || 0,
              bulge: Number(v.bulge) || 0,
            })),
            true
          );
        } else if (Array.isArray(path.edges) && path.edges.length > 0) {
          for (const edge of path.edges) {
            if (edge.start) {
              pts.push({ x: Number(edge.start.x) || 0, y: Number(edge.start.y) || 0 });
            } else if (edge.center && typeof edge.radius === 'number') {
              const sa = Number(edge.startAngle) || 0;
              const ea = Number(edge.endAngle) || Math.PI * 2;
              const steps = 12;
              for (let i = 0; i <= steps; i++) {
                const a = sa + ((ea - sa) * i) / steps;
                pts.push({
                  x: (Number(edge.center.x) || 0) + edge.radius * Math.cos(a),
                  y: (Number(edge.center.y) || 0) + edge.radius * Math.sin(a),
                });
              }
            }
          }
        }
        if (pts.length >= 3) {
          created.push({
            ...base,
            id: createId('hatch'),
            type: 'hatch',
            boundary: pts,
            pattern: e.solidFill === 1 || String(e.patternName).toUpperCase() === 'SOLID' ? 'SOLID' : 'ANSI31',
            scale: Math.max(1, Number(e.patternScale) || 100),
            angle: Number(e.patternAngle) || 45,
          });
        }
      }
      return created;
    }

    case 'XLINE':
    case 'RAY': {
      const origin = e.basePoint || e.startPoint || { x: 0, y: 0 };
      const dir = e.unitDirectionVector || e.direction || { x: 1, y: 0 };
      const len = Math.hypot(Number(dir.x) || 0, Number(dir.y) || 0) || 1;
      return [
        {
          ...base,
          id: createId(ent.type === 'XLINE' ? 'xline' : 'ray'),
          type: ent.type === 'XLINE' ? 'xline' : 'ray',
          origin: { x: Number(origin.x) || 0, y: Number(origin.y) || 0 },
          direction: { x: (Number(dir.x) || 1) / len, y: (Number(dir.y) || 0) / len },
        },
      ];
    }

    case 'LEADER': {
      const verts: Point2D[] = Array.isArray(e.vertices)
        ? e.vertices.map((v: { x?: number; y?: number }) => ({
            x: Number(v.x) || 0,
            y: Number(v.y) || 0,
          }))
        : [];
      if (verts.length < 2) return [];
      return [
        {
          ...base,
          id: createId('lead'),
          type: 'leader',
          points: verts,
          text: '',
          textHeight: Math.max(10, Number(e.textHeight) || 150),
          isMulti: false,
        },
      ];
    }

    case 'MLINE': {
      const verts: Point2D[] = Array.isArray(e.vertices)
        ? e.vertices
            .map((v: { vertex?: { x?: number; y?: number } }) => v.vertex)
            .filter(Boolean)
            .map((p: { x?: number; y?: number }) => ({ x: Number(p.x) || 0, y: Number(p.y) || 0 }))
        : [];
      if (verts.length < 2) return [];
      return [
        {
          ...base,
          id: createId('mline'),
          type: 'mline',
          points: verts,
          offset: Math.max(10, Math.abs(Number(e.scale) || 200)),
          closed: (Number(e.flags || 0) & 2) === 2,
        },
      ];
    }

    case 'SOLID':
    case '3DFACE': {
      const c1 = e.corner1;
      const c2 = e.corner2;
      const c3 = e.corner3;
      const c4 = e.corner4;
      if (!c1 || !c2 || !c3) return [];
      const p1 = { x: Number(c1.x) || 0, y: Number(c1.y) || 0 };
      const p2 = { x: Number(c2.x) || 0, y: Number(c2.y) || 0 };
      const p3 = { x: Number(c3.x) || 0, y: Number(c3.y) || 0 };
      const has4 = Boolean(c4 && (Number(c4.x) !== p3.x || Number(c4.y) !== p3.y));
      const p4 = c4 ? { x: Number(c4.x) || 0, y: Number(c4.y) || 0 } : p3;
      const pts =
        ent.type === 'SOLID' && has4
          ? [p1, p2, p4, p3]
          : has4
            ? [p1, p2, p3, p4]
            : [p1, p2, p3];
      return [
        {
          ...base,
          id: createId('solid'),
          type: 'polyline',
          points: pts,
          closed: true,
        },
      ];
    }

    default:
      skippedTypes[ent.type] = (skippedTypes[ent.type] || 0) + 1;
      return [];
  }
}

export function mapDwgDatabaseToDocument(
  db: DwgDatabase,
  filename = 'Imported.dwg',
  dwgVersion?: string
): DxfConversionReport & { dwgVersion?: string } {
  const doc = createBlankMetricDocument(filename.replace(/\.(dwg|dxf)$/i, '.cadmaster'));
  doc.entities = [];
  doc.blocks = {};

  const units = insunitsToUnitName(db.header?.INSUNITS);
  if (units) doc.settings.units = units;
  if (db.header?.ACADVER || dwgVersion) {
    doc.metadata.description = `Imported from ${filename} (${dwgVersion || db.header?.ACADVER || 'DWG'})`;
  }

  const layersMap = new Map<string, Layer>();
  for (const l of doc.layers) layersMap.set(l.name.toUpperCase(), l);

  const ensureLayer = (name: string): Layer => {
    const cleanName = name || '0';
    const key = cleanName.toUpperCase();
    const existing = layersMap.get(key);
    if (existing) return existing;
    const created: Layer = {
      id: cleanName,
      name: cleanName,
      color: '#ffffff',
      linetype: 'Continuous',
      lineweight: 0.25,
      transparency: 0,
      visible: true,
      frozen: false,
      locked: false,
    };
    layersMap.set(key, created);
    doc.layers.push(created);
    return created;
  };

  let importedLayers = 0;
  for (const l of db.tables?.LAYER?.entries || []) {
    if (!l?.name) continue;
    const target = ensureLayer(l.name);
    const rgbHex = rgb24ToHex(l.color);
    target.color = rgbHex || aciToHex(l.colorIndex ?? 7);
    target.visible = !l.off && (l.colorIndex ?? 7) >= 0;
    target.frozen = Boolean(l.frozen);
    target.locked = Boolean(l.locked);
    target.linetype = normalizeLinetype(l.lineType);
    importedLayers++;
  }

  const skippedTypes: Record<string, number> = {};
  let importedBlocks = 0;

  for (const blkRec of db.tables?.BLOCK_RECORD?.entries || []) {
    if (!blkRec?.name || blkRec.name.startsWith('*')) continue;
    const childEnts: CadEntity[] = [];
    for (const child of blkRec.entities || []) {
      childEnts.push(...mapSingleDwgEntity(child, ensureLayer, skippedTypes));
    }
    const def: BlockDefinition = {
      name: blkRec.name,
      basePoint: {
        x: Number(blkRec.basePoint?.x) || 0,
        y: Number(blkRec.basePoint?.y) || 0,
      },
      entities: childEnts,
      description: blkRec.description,
    };
    doc.blocks[blkRec.name] = def;
    importedBlocks++;
  }

  for (const ent of db.entities || []) {
    if (ent.isInPaperSpace) continue;
    doc.entities.push(...mapSingleDwgEntity(ent, ensureLayer, skippedTypes));
  }

  const warnings: string[] = [];
  if (Object.keys(skippedTypes).length > 0) {
    warnings.push(
      `Skipped unsupported CAD entities: ${Object.entries(skippedTypes)
        .map(([k, v]) => `${k} (${v})`)
        .join(', ')}.`
    );
  }

  return {
    document: doc,
    importedEntities: doc.entities.length,
    importedLayers,
    importedBlocks,
    warnings,
    skippedTypes,
    dwgVersion: dwgVersion ? String(dwgVersion) : db.header?.ACADVER,
  };
}

export async function importFromDwg(
  bytes: ArrayBuffer | Uint8Array,
  filename = 'Imported.dwg'
): Promise<DxfConversionReport & { dwgVersion?: string }> {
  const libredwg = await getLibreDwg();
  const buf = toArrayBuffer(bytes);
  const dwgPtr = libredwg.dwg_read_data(buf, Dwg_File_Type.DWG);
  if (!dwgPtr) {
    throw new Error(
      'Unable to parse binary .DWG file (corrupted or unsupported DWG revision).'
    );
  }
  try {
    const version = libredwg.dwg_get_version_type(dwgPtr);
    const { database, stats } = libredwg.convertEx(dwgPtr);
    const report = mapDwgDatabaseToDocument(database, filename, String(version));
    if (stats.unknownEntityCount > 0) {
      report.warnings.push(`${stats.unknownEntityCount} unknown DWG entity object(s) omitted.`);
    }
    return report;
  } finally {
    libredwg.dwg_free(dwgPtr);
  }
}

export async function importDxfViaLibreDwg(
  content: string | ArrayBuffer | Uint8Array,
  filename = 'Imported.dxf'
): Promise<DxfConversionReport & { dwgVersion?: string }> {
  const libredwg = await getLibreDwg();
  const payload = typeof content === 'string' ? content : toArrayBuffer(content);
  const dwgPtr = libredwg.dwg_read_data(payload, Dwg_File_Type.DXF);
  if (!dwgPtr) {
    throw new Error('LibreDWG could not parse this DXF file.');
  }
  try {
    const version = libredwg.dwg_get_version_type(dwgPtr);
    const { database } = libredwg.convertEx(dwgPtr);
    return mapDwgDatabaseToDocument(database, filename, String(version));
  } finally {
    libredwg.dwg_free(dwgPtr);
  }
}

export async function convertDwgToDxf(
  bytes: ArrayBuffer | Uint8Array
): Promise<Uint8Array> {
  const libredwg = await getLibreDwg();
  const buf = toArrayBuffer(bytes);
  const dxfBytes = libredwg.dwg_write_dxf(buf);
  if (!dxfBytes || dxfBytes.length === 0) {
    throw new Error('Failed to convert .DWG file to .DXF format.');
  }
  return dxfBytes;
}
