import type { DrawingDocument } from '../../engine/types';
import type {
  ViewerBBox,
  ViewerDocument,
  ViewerEntity,
  ViewerLayer,
  ViewerPoint,
} from '../types';

function expandBBox(bbox: ViewerBBox | null, x: number, y: number): ViewerBBox {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return bbox || { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  if (!bbox) return { minX: x, minY: y, maxX: x, maxY: y };
  return {
    minX: Math.min(bbox.minX, x),
    minY: Math.min(bbox.minY, y),
    maxX: Math.max(bbox.maxX, x),
    maxY: Math.max(bbox.maxY, y),
  };
}

export function computeViewerBBox(entities: readonly ViewerEntity[]): ViewerBBox | null {
  let bbox: ViewerBBox | null = null;
  for (let i = 0; i < entities.length; i++) {
    const ent = entities[i];
    if (ent.type === 'line') {
      bbox = expandBBox(bbox, ent.p1.x, ent.p1.y);
      bbox = expandBBox(bbox, ent.p2.x, ent.p2.y);
    } else if (ent.type === 'polyline') {
      for (const p of ent.points) {
        bbox = expandBBox(bbox, p.x, p.y);
      }
    } else if (ent.type === 'circle' || ent.type === 'arc') {
      bbox = expandBBox(bbox, ent.center.x - ent.radius, ent.center.y - ent.radius);
      bbox = expandBBox(bbox, ent.center.x + ent.radius, ent.center.y + ent.radius);
    } else if (ent.type === 'ellipse') {
      const m = Math.max(ent.rx, ent.ry);
      bbox = expandBBox(bbox, ent.center.x - m, ent.center.y - m);
      bbox = expandBBox(bbox, ent.center.x + m, ent.center.y + m);
    } else if (ent.type === 'point' || ent.type === 'text') {
      bbox = expandBBox(bbox, ent.position.x, ent.position.y);
    }
  }
  return bbox;
}

function isDashed(linetype?: string): boolean {
  if (!linetype) return false;
  const lt = linetype.toUpperCase();
  return lt.includes('DASH') || lt.includes('HIDDEN') || lt.includes('CENTER') || lt.includes('DOT');
}

function transformPt(
  p: ViewerPoint,
  insertPos: ViewerPoint,
  base: ViewerPoint,
  scaleX: number,
  scaleY: number,
  rotationRad: number
): ViewerPoint {
  const lx = (p.x - base.x) * scaleX;
  const ly = (p.y - base.y) * scaleY;
  const c = Math.cos(rotationRad);
  const s = Math.sin(rotationRad);
  return {
    x: insertPos.x + lx * c - ly * s,
    y: insertPos.y + lx * s + ly * c,
  };
}

/**
 * Pure mapper converting a LibreDWG/DXF DrawingDocument into the immutable Phase 1 ViewerDocument.
 * Expands block references so users can snap to and measure geometry inside blocks cleanly.
 */
export function mapDrawingDocumentToViewer(
  doc: DrawingDocument,
  meta: {
    filename: string;
    format: 'dwg' | 'dxf';
    dwgVersion?: string;
    byteSize: number;
    sha256: string;
    warnings?: string[];
    parsedVia: 'worker' | 'main';
    parseDurationMs: number;
  }
): ViewerDocument {
  const outEntities: ViewerEntity[] = [];
  const layerEntityCounts = new Map<string, number>();

  const bump = (layerId: string) => {
    layerEntityCounts.set(layerId, (layerEntityCounts.get(layerId) || 0) + 1);
  };

  const pushMapped = (
    ent: DrawingDocument['entities'][number],
    idPrefix: string,
    overrideLayer?: string,
    tx?: (p: ViewerPoint) => ViewerPoint,
    scaleFactor = 1,
    rotAdd = 0,
    depth = 0
  ) => {
    if (depth > 4) return;
    const layerId = overrideLayer || ent.layerId;
    const dashed = isDashed(ent.linetype);
    const mapPt = (p: ViewerPoint) => (tx ? tx(p) : { x: p.x, y: p.y });
    const uid = idPrefix ? `${idPrefix}_${ent.id}` : ent.id;

    switch (ent.type) {
      case 'line': {
        outEntities.push({
          id: uid,
          type: 'line',
          layerId,
          color: ent.color,
          p1: mapPt(ent.p1),
          p2: mapPt(ent.p2),
          dashed,
        });
        bump(layerId);
        break;
      }
      case 'polyline': {
        if (ent.points.length >= 2) {
          outEntities.push({
            id: uid,
            type: 'polyline',
            layerId,
            color: ent.color,
            points: ent.points.map(mapPt),
            closed: Boolean(ent.closed),
            dashed,
          });
          bump(layerId);
        }
        break;
      }
      case 'rect': {
        const p1 = ent.p1;
        const p2 = ent.p2;
        const rawCorners: ViewerPoint[] = [
          { x: p1.x, y: p1.y },
          { x: p2.x, y: p1.y },
          { x: p2.x, y: p2.y },
          { x: p1.x, y: p2.y },
        ];
        const rot = ent.rotation || 0;
        const cx = (p1.x + p2.x) * 0.5;
        const cy = (p1.y + p2.y) * 0.5;
        const c = Math.cos(rot);
        const s = Math.sin(rot);
        const rotated =
          Math.abs(rot) > 1e-6
            ? rawCorners.map((pt) => {
                const dx = pt.x - cx;
                const dy = pt.y - cy;
                return { x: cx + dx * c - dy * s, y: cy + dx * s + dy * c };
              })
            : rawCorners;
        outEntities.push({
          id: uid,
          type: 'polyline',
          layerId,
          color: ent.color,
          points: rotated.map(mapPt),
          closed: true,
          dashed,
        });
        bump(layerId);
        break;
      }
      case 'circle': {
        const r = Math.abs(ent.radius * scaleFactor);
        if (r > 0 && Number.isFinite(r)) {
          outEntities.push({
            id: uid,
            type: 'circle',
            layerId,
            color: ent.color,
            center: mapPt(ent.center),
            radius: r,
            dashed,
          });
          bump(layerId);
        }
        break;
      }
      case 'arc': {
        const r = Math.abs(ent.radius * scaleFactor);
        if (r > 0 && Number.isFinite(r)) {
          outEntities.push({
            id: uid,
            type: 'arc',
            layerId,
            color: ent.color,
            center: mapPt(ent.center),
            radius: r,
            startAngle: ent.startAngle + rotAdd,
            endAngle: ent.endAngle + rotAdd,
            ccw: true,
            dashed,
          });
          bump(layerId);
        }
        break;
      }
      case 'ellipse': {
        outEntities.push({
          id: uid,
          type: 'ellipse',
          layerId,
          color: ent.color,
          center: mapPt(ent.center),
          rx: Math.abs(ent.rx * scaleFactor),
          ry: Math.abs(ent.ry * scaleFactor),
          rotation: (ent.rotation || 0) + rotAdd,
        });
        bump(layerId);
        break;
      }
      case 'polygon': {
        const sides = Math.max(3, Math.floor(ent.sides || 3));
        const pts: ViewerPoint[] = [];
        for (let i = 0; i < sides; i++) {
          const a = (ent.rotation || 0) + (i * Math.PI * 2) / sides;
          pts.push({
            x: ent.center.x + Math.cos(a) * ent.radius,
            y: ent.center.y + Math.sin(a) * ent.radius,
          });
        }
        outEntities.push({
          id: uid,
          type: 'polyline',
          layerId,
          color: ent.color,
          points: pts.map(mapPt),
          closed: true,
          dashed,
        });
        bump(layerId);
        break;
      }
      case 'spline': {
        const srcPts =
          ent.useFitPoints && ent.fitPoints && ent.fitPoints.length >= 2
            ? ent.fitPoints
            : ent.controlPoints;
        if (srcPts && srcPts.length >= 2) {
          outEntities.push({
            id: uid,
            type: 'polyline',
            layerId,
            color: ent.color,
            points: srcPts.map(mapPt),
            closed: Boolean(ent.closed),
            dashed,
          });
          bump(layerId);
        }
        break;
      }
      case 'text':
      case 'mtext': {
        if (ent.text) {
          outEntities.push({
            id: uid,
            type: 'text',
            layerId,
            color: ent.color,
            position: mapPt(ent.position),
            height: Math.max(0.01, (ent.height || 2.5) * scaleFactor),
            rotation: ((ent.rotation || 0) * Math.PI) / 180 + rotAdd,
            content: ent.text,
          });
          bump(layerId);
        }
        break;
      }
      case 'point': {
        outEntities.push({
          id: uid,
          type: 'point',
          layerId,
          color: ent.color,
          position: mapPt(ent.position),
        });
        bump(layerId);
        break;
      }
      case 'blockref': {
        const blk = doc.blocks?.[ent.blockName];
        if (!blk || !blk.entities?.length) break;
        const sx = ent.scaleX ?? 1;
        const sy = ent.scaleY ?? 1;
        const rotRad = ((ent.rotation ?? 0) * Math.PI) / 180;
        const base = blk.basePoint || { x: 0, y: 0 };
        const nestedTx = (pt: ViewerPoint) =>
          mapPt(transformPt(pt, ent.position, base, sx, sy, rotRad));
        const nestedScale = scaleFactor * Math.max(Math.abs(sx), Math.abs(sy));
        for (let i = 0; i < blk.entities.length; i++) {
          const child = blk.entities[i];
          const childLayer = child.layerId === '0' ? layerId : child.layerId;
          pushMapped(
            child,
            `${uid}_${i}`,
            childLayer,
            nestedTx,
            nestedScale,
            rotAdd + rotRad,
            depth + 1
          );
        }
        break;
      }
      default:
        break;
    }
  };

  for (let i = 0; i < doc.entities.length; i++) {
    pushMapped(doc.entities[i], '');
  }

  const layers: ViewerLayer[] = doc.layers.map((l) => ({
    id: l.id,
    name: l.name,
    color: l.color || '#cbd5e1',
    visible: l.visible !== false && !l.frozen,
    entityCount: layerEntityCounts.get(l.id) || 0,
  }));

  return {
    id: `vdoc_${Date.now().toString(36)}`,
    filename: meta.filename,
    format: meta.format,
    dwgVersion: meta.dwgVersion,
    byteSize: meta.byteSize,
    sha256: meta.sha256,
    readOnly: true,
    units: doc.settings?.units || 'mm',
    layers,
    entities: outEntities,
    bbox: computeViewerBBox(outEntities),
    warnings: meta.warnings || [],
    parsedVia: meta.parsedVia,
    parseDurationMs: meta.parseDurationMs,
  };
}

/**
 * Generates an original architectural + mechanical demo blueprint so Phase 1 pan, zoom,
 * layer on/off, Endpoint/Midpoint/Center snaps, and Distance/Area measurements can be
 * tested immediately before selecting a local .dwg/.dxf file.
 */
export function createSampleViewerDocument(): ViewerDocument {
  const entities: ViewerEntity[] = [
    // Layer: axes
    { id: 'ax_1', type: 'line', layerId: 'axes', p1: { x: -20, y: 0 }, p2: { x: 180, y: 0 }, dashed: true },
    { id: 'ax_2', type: 'line', layerId: 'axes', p1: { x: -20, y: 80 }, p2: { x: 180, y: 80 }, dashed: true },
    { id: 'ax_3', type: 'line', layerId: 'axes', p1: { x: 0, y: -20 }, p2: { x: 0, y: 120 }, dashed: true },
    { id: 'ax_4', type: 'line', layerId: 'axes', p1: { x: 80, y: -20 }, p2: { x: 80, y: 120 }, dashed: true },
    { id: 'ax_5', type: 'line', layerId: 'axes', p1: { x: 160, y: -20 }, p2: { x: 160, y: 120 }, dashed: true },

    // Layer: walls (outer shell 160m x 80m scaled demo plan)
    {
      id: 'w_outer',
      type: 'polyline',
      layerId: 'walls',
      closed: true,
      points: [
        { x: 0, y: 0 },
        { x: 160, y: 0 },
        { x: 160, y: 80 },
        { x: 0, y: 80 },
      ],
    },
    { id: 'w_div1', type: 'line', layerId: 'walls', p1: { x: 80, y: 0 }, p2: { x: 80, y: 36 } },
    { id: 'w_div2', type: 'line', layerId: 'walls', p1: { x: 80, y: 50 }, p2: { x: 80, y: 80 } },
    { id: 'w_h1', type: 'line', layerId: 'walls', p1: { x: 0, y: 42 }, p2: { x: 34, y: 42 } },
    { id: 'w_h2', type: 'line', layerId: 'walls', p1: { x: 48, y: 42 }, p2: { x: 80, y: 42 } },

    // Layer: doors (great for Endpoint / Midpoint / Center snaps)
    { id: 'd_1', type: 'arc', layerId: 'doors', center: { x: 80, y: 36 }, radius: 14, startAngle: 0, endAngle: Math.PI / 2, ccw: true },
    { id: 'd_1l', type: 'line', layerId: 'doors', p1: { x: 80, y: 36 }, p2: { x: 94, y: 36 } },
    { id: 'd_2', type: 'arc', layerId: 'doors', center: { x: 34, y: 42 }, radius: 14, startAngle: 0, endAngle: Math.PI / 2, ccw: true },
    { id: 'd_2l', type: 'line', layerId: 'doors', p1: { x: 34, y: 42 }, p2: { x: 34, y: 56 } },

    // Layer: structure (columns & circular atrium skylight)
    { id: 'c_1', type: 'circle', layerId: 'structure', center: { x: 120, y: 40 }, radius: 22 },
    { id: 'c_2', type: 'circle', layerId: 'structure', center: { x: 120, y: 40 }, radius: 14, dashed: true },
    { id: 'c_3', type: 'circle', layerId: 'structure', center: { x: 120, y: 40 }, radius: 4.5 },
    {
      id: 'col_1',
      type: 'polyline',
      layerId: 'structure',
      closed: true,
      points: [{ x: -2, y: -2 }, { x: 2, y: -2 }, { x: 2, y: 2 }, { x: -2, y: 2 }],
    },
    {
      id: 'col_2',
      type: 'polyline',
      layerId: 'structure',
      closed: true,
      points: [{ x: 78, y: -2 }, { x: 82, y: -2 }, { x: 82, y: 2 }, { x: 78, y: 2 }],
    },
    {
      id: 'col_3',
      type: 'polyline',
      layerId: 'structure',
      closed: true,
      points: [{ x: 158, y: -2 }, { x: 162, y: -2 }, { x: 162, y: 2 }, { x: 158, y: 2 }],
    },
    {
      id: 'col_4',
      type: 'polyline',
      layerId: 'structure',
      closed: true,
      points: [{ x: 158, y: 78 }, { x: 162, y: 78 }, { x: 162, y: 82 }, { x: 158, y: 82 }],
    },
    {
      id: 'col_5',
      type: 'polyline',
      layerId: 'structure',
      closed: true,
      points: [{ x: 78, y: 78 }, { x: 82, y: 78 }, { x: 82, y: 82 }, { x: 78, y: 82 }],
    },
    {
      id: 'col_6',
      type: 'polyline',
      layerId: 'structure',
      closed: true,
      points: [{ x: -2, y: 78 }, { x: 2, y: 78 }, { x: 2, y: 82 }, { x: -2, y: 82 }],
    },

    // Layer: annotations
    { id: 't_1', type: 'text', layerId: 'annotations', position: { x: 24, y: 61 }, height: 3.4, rotation: 0, content: 'DESIGN STUDIO' },
    { id: 't_2', type: 'text', layerId: 'annotations', position: { x: 24, y: 20 }, height: 3.4, rotation: 0, content: 'DRAFTING BAY' },
    { id: 't_3', type: 'text', layerId: 'annotations', position: { x: 105, y: 70 }, height: 3.4, rotation: 0, content: 'ATRIUM HALL' },
    { id: 't_4', type: 'text', layerId: 'annotations', position: { x: 104, y: 9 }, height: 2.6, rotation: 0, content: 'R22.0 / R14.0 SKYLIGHT' },
  ];

  const layerDefs: Array<{ id: string; name: string; color: string }> = [
    { id: 'walls', name: 'A-WALL', color: '#e2e8f0' },
    { id: 'doors', name: 'A-DOOR', color: '#38bdf8' },
    { id: 'structure', name: 'S-STRUCT', color: '#2dd4bf' },
    { id: 'axes', name: 'G-AXES', color: '#64748b' },
    { id: 'annotations', name: 'A-TEXT', color: '#fbbf24' },
  ];

  const layers: ViewerLayer[] = layerDefs.map((l) => ({
    id: l.id,
    name: l.name,
    color: l.color,
    visible: true,
    entityCount: entities.filter((e) => e.layerId === l.id).length,
  }));

  return {
    id: 'sample_phase1_plan',
    filename: 'CAD-Master-Sample-Plan.dxf',
    format: 'sample',
    dwgVersion: 'Demo Blueprint',
    byteSize: 0,
    sha256: 'sample-read-only',
    readOnly: true,
    units: 'm',
    layers,
    entities,
    bbox: computeViewerBBox(entities),
    warnings: [],
    parsedVia: 'sample',
    parseDurationMs: 1,
  };
}
