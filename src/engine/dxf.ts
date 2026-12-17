import { aciIndexToHex, hexToNearestAci } from './aciPalette';
import { createId, degToRad, getDocumentBBox, getEntitySegments, radToDeg } from './math';
import { getTableGridAndTextGeometry } from './drawingTools';
import { createBlankMetricDocument, unitNameToBlockSystem } from './templates';
import { exportSolidsToDxf3DFace } from './solid3d';
import {
  aunitsToFormat,
  formatToAunits,
  formatToLunits,
  insunitsToUnitName as insunitsToUnitNameShared,
  lunitsToFormat,
  unitNameToInsunits,
} from './units';
import type {
  BlockAttributeDef,
  BlockDefinition,
  BlockRefEntity,
  CadEntity,
  DrawingDocument,
  HatchEntity,
  HatchPatternName,
  Layer,
  LinetypeName,
  Point2D,
} from './types';

export interface DxfConversionReport {
  document?: DrawingDocument;
  dxfText?: string;
  importedEntities: number;
  importedLayers: number;
  importedBlocks: number;
  warnings: string[];
  skippedTypes: Record<string, number>;
}

function hexToAci(hex: string): number {
  return hexToNearestAci(hex);
}

export function aciToHex(aci: number): string {
  return aciIndexToHex(aci);
}

export function classifyLinetypeFromPattern(pattern?: number[]): LinetypeName {
  if (!pattern || pattern.length === 0) return 'Continuous';
  const dashes = pattern.filter((v) => Number.isFinite(v) && v > 1e-4);
  const dots = pattern.filter((v) => Number.isFinite(v) && Math.abs(v) <= 1e-4);
  const gaps = pattern.filter((v) => Number.isFinite(v) && v < -1e-4);
  if (gaps.length === 0 && dots.length === 0) return 'Continuous';
  if (dashes.length === 0 && dots.length > 0) return 'Hidden';
  if (dots.length >= 2) return 'Phantom';
  if (dots.length === 1 && dashes.length >= 1) return 'DashDot';
  if (dashes.length === 1) {
    return dashes[0] <= 0.28 ? 'Hidden' : 'Dashed';
  }
  if (dashes.length === 2) return 'Center';
  return 'Phantom';
}

export function normalizeLinetype(lt?: string, pattern?: number[]): LinetypeName {
  const fromPattern = classifyLinetypeFromPattern(pattern);
  if (!lt) return fromPattern;
  const up = lt.trim().toUpperCase();
  if (!up || up === 'CONTINUOUS' || up === 'BYLAYER' || up === 'BYBLOCK') {
    return fromPattern;
  }
  // If the LTYPE table supplies an explicit multi-element dash/dot geometry, honor it over ambiguous names
  if (pattern && pattern.length > 0 && fromPattern !== 'Continuous') {
    if (up.includes('HIDDEN') && (fromPattern === 'Dashed' || fromPattern === 'Hidden')) {
      return 'Hidden';
    }
    return fromPattern;
  }
  // Check compound patterns BEFORE 'DASH' (since 'DASHDOT' includes 'DASH')
  if (
    up.includes('DASHDOT') ||
    up.includes('DASH_DOT') ||
    up.includes('DOTDASH') ||
    up.includes('BORDER') ||
    up.includes('FENCELINE') ||
    up.includes('ISO04') ||
    up.includes('ISO10') ||
    up.includes('ISO13')
  ) {
    return 'DashDot';
  }
  if (up.includes('PHANTOM') || up.includes('DIVIDE') || up.includes('ISO05') || up.includes('ISO09') || up.includes('ISO14')) {
    return 'Phantom';
  }
  if (up.includes('CENTER') || up.includes('CENTRE') || up.includes('ISO08')) {
    return 'Center';
  }
  if (up.includes('HIDDEN') || up.includes('ISO07') || /^DOT\d*$/.test(up) || up.startsWith('DOT')) {
    return 'Hidden';
  }
  if (
    up.includes('DASH') ||
    up.includes('ISO02') ||
    up.includes('ISO03') ||
    up.includes('ISO06') ||
    up.includes('ISO11') ||
    up.includes('ISO12') ||
    up.includes('ISO15')
  ) {
    return 'Dashed';
  }
  return fromPattern;
}

const KNOWN_HATCH_PATTERN_SET = new Set<string>([
  'SOLID', 'GRADIENT',
  'ANSI31', 'ANSI32', 'ANSI33', 'ANSI34', 'ANSI35', 'ANSI36', 'ANSI37', 'ANSI38',
  'ISO02W100', 'ISO03W100', 'ISO04W100', 'ISO07W100',
  'BRICK', 'AR-B816', 'AR-B816C', 'AR-B88', 'AR-BRSTD', 'AR-CONC', 'AR-HBONE',
  'AR-PARQ1', 'AR-RROOF', 'AR-RSHKE', 'AR-SAND',
  'BOX', 'CROSS', 'DASH', 'DOLMIT', 'DOTS', 'EARTH', 'FLEX', 'GRASS', 'GRATE',
  'GRAVEL', 'GRID', 'HEX', 'HONEY', 'HOUND', 'INSUL', 'LINE', 'MUDST', 'NET',
  'NET3', 'PLAST', 'PLASTI', 'SACNCR', 'SQUARE', 'STEEL', 'SWAMP', 'TRANS',
  'TRIANG', 'ZIGZAG', 'USER',
]);

export function classifyHatchPattern(rawName: string, solidFill?: number): HatchPatternName {
  const patName = String(rawName || '').trim().toUpperCase();
  if (patName === 'GRADIENT') return 'GRADIENT';
  if (solidFill === 1 || patName === 'SOLID') return 'SOLID';
  const normalized = patName.replace(/^ACAD_/, '');
  if (KNOWN_HATCH_PATTERN_SET.has(normalized)) {
    return normalized as HatchPatternName;
  }
  if (KNOWN_HATCH_PATTERN_SET.has(patName)) {
    return patName as HatchPatternName;
  }
  if (patName.includes('B816C')) return 'AR-B816C';
  if (patName.includes('B816')) return 'AR-B816';
  if (patName.includes('B88')) return 'AR-B88';
  if (patName.includes('BRSTD')) return 'AR-BRSTD';
  if (patName.includes('CONC')) return 'AR-CONC';
  if (patName.includes('HBONE')) return 'AR-HBONE';
  if (patName.includes('PARQ')) return 'AR-PARQ1';
  if (patName.includes('RROOF')) return 'AR-RROOF';
  if (patName.includes('RSHKE')) return 'AR-RSHKE';
  if (patName.includes('SAND')) return 'AR-SAND';
  if (patName.includes('GRAVEL')) return 'GRAVEL';
  if (patName.includes('GRASS')) return 'GRASS';
  if (patName.includes('EARTH')) return 'EARTH';
  if (patName.includes('HONEY') || patName.includes('HEX')) return 'HONEY';
  if (patName.includes('INSUL')) return 'INSUL';
  if (patName.includes('BRICK')) return 'BRICK';
  if (patName.includes('DOT')) return 'DOTS';
  if (patName.includes('NET3')) return 'NET3';
  if (patName.includes('NET') || patName.includes('GRID')) return 'GRID';
  if (patName.includes('CROSS')) return 'CROSS';
  if (patName.includes('32')) return 'ANSI32';
  return 'ANSI31';
}

export function cleanAutoCadText(raw: string): string {
  if (!raw) return '';
  let s = raw
    .replace(/\\P/g, '\n')
    .replace(/\\~/g, ' ')
    // Toggle codes without semicolons (underline, overline, strikethrough)
    .replace(/\\[LlOoKk]/g, '')
    // Paragraph & inline property codes with semicolons (may be nested in braces)
    .replace(/\\(?:px|p|f|F|H|W|A|C|T|Q|c)[^;{}]*;/g, '');

  // Unwrap nested {...} formatting groups before fraction decoding so `1{\H0.7x;\S1/4;}"` -> `1\S1/4;"`
  for (let pass = 0; pass < 4; pass++) {
    const next = s.replace(/\{([^{}]*)\}/g, '$1');
    if (next === s) break;
    s = next;
  }

  return s
    .replace(/[{}]/g, '')
    // Stacked fractions: \Snum^den; or \Snum#den; or \Snum/den;
    .replace(/([0-9])\\S([^^#/;]+)[#^/]([^;]*);/gi, '$1 $2/$3')
    .replace(/\\S([^^#/;]+)[#^/]([^;]*);/gi, '$1/$2')
    .replace(/%%d/gi, '°')
    .replace(/%%c/gi, 'Ø')
    .replace(/%%p/gi, '±')
    .replace(/%%[uok]/gi, '')
    .replace(/%%%/g, '%')
    .trim();
}

export function tessellateBulgeSegment(p1: Point2D, p2: Point2D, bulge: number): Point2D[] {
  if (!Number.isFinite(bulge) || Math.abs(bulge) < 1e-4) return [];
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const chord = Math.hypot(dx, dy);
  if (chord < 1e-6) return [];

  const theta = 4 * Math.atan(bulge);
  const sinHalf = Math.sin(Math.abs(theta) / 2);
  if (sinHalf < 1e-6) return [];
  const radius = chord / (2 * sinHalf);
  const sagitta = Math.abs(bulge) * (chord / 2);
  const distToCenter = radius - sagitta;

  const midX = (p1.x + p2.x) / 2;
  const midY = (p1.y + p2.y) / 2;
  const nx = -dy / chord;
  const ny = dx / chord;
  const sign = bulge >= 0 ? 1 : -1;
  const cx = midX + nx * distToCenter * sign;
  const cy = midY + ny * distToCenter * sign;

  const startAng = Math.atan2(p1.y - cy, p1.x - cx);
  const steps = Math.max(4, Math.min(24, Math.ceil((Math.abs(theta) / (Math.PI * 2)) * 32)));
  const pts: Point2D[] = [];
  for (let i = 1; i < steps; i++) {
    const a = startAng + (theta * i) / steps;
    pts.push({ x: cx + radius * Math.cos(a), y: cy + radius * Math.sin(a) });
  }
  return pts;
}

export function tessellateBulgePolyline(
  vertices: Array<{ x: number; y: number; bulge?: number }>,
  closed: boolean
): Point2D[] {
  if (vertices.length === 0) return [];
  const out: Point2D[] = [];
  const n = vertices.length;
  for (let i = 0; i < n; i++) {
    const curr = vertices[i];
    out.push({ x: curr.x, y: curr.y });
    const nextIdx = i + 1 < n ? i + 1 : closed ? 0 : -1;
    if (nextIdx !== -1 && curr.bulge && Math.abs(curr.bulge) > 1e-4) {
      const next = vertices[nextIdx];
      out.push(...tessellateBulgeSegment(curr, next, curr.bulge));
    }
  }
  return out;
}

export function insunitsToUnitName(insunits?: number): DrawingDocument['settings']['units'] | null {
  return insunitsToUnitNameShared(insunits);
}

export function serializeNativeDocument(doc: DrawingDocument): string {
  const updated: DrawingDocument = {
    ...doc,
    metadata: {
      ...doc.metadata,
      modifiedAt: new Date().toISOString(),
    },
  };
  return JSON.stringify(updated, null, 2);
}

export function parseNativeDocument(jsonText: string): DrawingDocument {
  const parsed = JSON.parse(jsonText) as DrawingDocument;
  if (!parsed || !Array.isArray(parsed.entities) || !Array.isArray(parsed.layers)) {
    throw new Error('Invalid .cadmaster drawing format: missing entities or layers array.');
  }
  return parsed;
}

export type DxfAcadVersion = 'AC1032' | 'AC1027' | 'AC1024' | 'AC1021' | 'AC1018' | 'AC1015' | 'AC1014' | 'AC1009';

export interface DxfExportOptions {
  acadVer?: DxfAcadVersion;
  standardsOnly?: boolean;
}

export function exportToDxf(doc: DrawingDocument, options?: DxfExportOptions): DxfConversionReport {
  const acadVer: DxfAcadVersion = options?.acadVer || 'AC1015';
  const isR12 = acadVer === 'AC1009';
  const standardsOnly = Boolean(options?.standardsOnly);
  const lines: string[] = [];
  const warnings: string[] = [];
  const skippedTypes: Record<string, number> = {};
  const pair = (code: number, val: string | number) => {
    lines.push(String(code), String(val));
  };

  const ext = getDocumentBBox(doc.entities, doc.blocks) || { minX: 0, minY: 0, maxX: 1000, maxY: 1000 };

  // HEADER
  pair(0, 'SECTION');
  pair(2, 'HEADER');
  pair(9, '$ACADVER');
  pair(1, acadVer);
  pair(9, '$INSUNITS');
  pair(70, unitNameToInsunits(doc.settings.units));
  pair(9, '$LUNITS');
  pair(70, formatToLunits(doc.settings.linearUnitFormat));
  pair(9, '$LUPREC');
  pair(70, Math.max(0, Math.min(8, doc.settings.precision ?? 2)));
  pair(9, '$AUNITS');
  pair(70, formatToAunits(doc.settings.angularUnitFormat));
  pair(9, '$AUPREC');
  pair(70, Math.max(0, Math.min(8, doc.settings.angularPrecision ?? 2)));
  pair(9, '$MEASUREMENT');
  pair(70, doc.settings.measurementSystem === 'imperial' || doc.settings.units === 'in' || doc.settings.units === 'ft' ? 0 : 1);
  pair(9, '$EXTMIN');
  pair(10, ext.minX.toFixed(6));
  pair(20, ext.minY.toFixed(6));
  pair(30, 0);
  pair(9, '$EXTMAX');
  pair(10, ext.maxX.toFixed(6));
  pair(20, ext.maxY.toFixed(6));
  pair(30, 0);
  pair(9, '$LTSCALE');
  pair(40, (doc.settings.ltscale ?? 1).toFixed(4));
  pair(0, 'ENDSEC');

  // TABLES (LTYPE + LAYER + STYLE)
  pair(0, 'SECTION');
  pair(2, 'TABLES');

  const ltDefs = [...(doc.linetypeDefs || [])];
  const seenLtNames = new Set(ltDefs.map((d) => d.name.toUpperCase()));
  if (doc.linetypes) {
    for (const [rawName, pattern] of Object.entries(doc.linetypes)) {
      const upper = rawName.toUpperCase();
      if (seenLtNames.has(upper) || !Array.isArray(pattern) || pattern.length === 0) continue;
      seenLtNames.add(upper);
      ltDefs.push({
        name: upper,
        baseType: 'Dashed',
        description: upper,
        dashes: pattern,
        isIso: upper.includes('ISO'),
      });
    }
  }
  pair(0, 'TABLE');
  pair(2, 'LTYPE');
  pair(70, Math.max(1, ltDefs.length));
  if (ltDefs.length === 0) {
    pair(0, 'LTYPE');
    pair(2, 'CONTINUOUS');
    pair(70, 0);
    pair(3, 'Solid line');
    pair(72, 65);
    pair(73, 0);
    pair(40, '0.0');
  } else {
    for (const ltDef of ltDefs) {
      pair(0, 'LTYPE');
      pair(2, ltDef.name.toUpperCase());
      pair(70, 0);
      pair(3, ltDef.description || ltDef.name);
      pair(72, 65);
      pair(73, ltDef.dashes.length);
      const totalLen = ltDef.dashes.reduce((s, v) => s + Math.abs(v), 0);
      pair(40, totalLen.toFixed(4));
      ltDef.dashes.forEach((seg, si) => {
        // Alternate dash (+) and gap (-) for DXF LTYPE format unless caller already signed segments
        const hasNegative = ltDef.dashes.some((v) => v < 0);
        const signed = hasNegative ? seg : si % 2 === 1 ? -Math.abs(seg) : Math.abs(seg);
        pair(49, signed.toFixed(4));
      });
    }
  }
  pair(0, 'ENDTAB');

  pair(0, 'TABLE');
  pair(2, 'LAYER');
  pair(70, doc.layers.length);
  for (const layer of doc.layers) {
    pair(0, 'LAYER');
    pair(2, layer.name);
    pair(70, (layer.frozen ? 1 : 0) | (layer.locked ? 4 : 0));
    const aci = hexToAci(layer.color);
    pair(62, layer.visible ? aci : -aci);
    pair(6, layer.linetype.toUpperCase());
    pair(290, layer.plot === false ? 0 : 1);
  }
  pair(0, 'ENDTAB');

  pair(0, 'TABLE');
  pair(2, 'STYLE');
  pair(70, doc.textStyles.length);
  for (const ts of doc.textStyles) {
    pair(0, 'STYLE');
    pair(2, ts.name);
    pair(70, ts.vertical ? 4 : 0);
    pair(40, (ts.height || 0).toFixed(4));
    pair(41, (ts.widthFactor || 1).toFixed(4));
    pair(50, (ts.obliqueAngle || 0).toFixed(4));
    pair(71, (ts.backwards ? 2 : 0) | (ts.upsideDown ? 4 : 0));
    pair(3, ts.fontFamily || 'Arial');
  }
  pair(0, 'ENDTAB');
  pair(0, 'ENDSEC');

  const layerNameById = new Map<string, string>();
  for (const l of doc.layers) layerNameById.set(l.id, l.name);

  const writeEntity = (ent: CadEntity) => {
    const layerName = layerNameById.get(ent.layerId) || '0';
    const writeCommon = () => {
      pair(8, layerName);
      if (ent.color !== 'BYLAYER') pair(62, hexToAci(ent.color));
      if (ent.linetype !== 'BYLAYER') pair(6, ent.linetype.toUpperCase());
    };

    switch (ent.type) {
      case 'line':
        pair(0, 'LINE');
        writeCommon();
        pair(10, ent.p1.x.toFixed(6));
        pair(20, ent.p1.y.toFixed(6));
        pair(30, 0);
        pair(11, ent.p2.x.toFixed(6));
        pair(21, ent.p2.y.toFixed(6));
        pair(31, 0);
        break;
      case 'circle':
        pair(0, 'CIRCLE');
        writeCommon();
        pair(10, ent.center.x.toFixed(6));
        pair(20, ent.center.y.toFixed(6));
        pair(30, 0);
        pair(40, ent.radius.toFixed(6));
        break;
      case 'arc':
        pair(0, 'ARC');
        writeCommon();
        pair(10, ent.center.x.toFixed(6));
        pair(20, ent.center.y.toFixed(6));
        pair(30, 0);
        pair(40, ent.radius.toFixed(6));
        pair(50, radToDeg(ent.startAngle).toFixed(6));
        pair(51, radToDeg(ent.endAngle).toFixed(6));
        break;
      case 'ellipse':
        pair(0, 'ELLIPSE');
        writeCommon();
        pair(10, ent.center.x.toFixed(6));
        pair(20, ent.center.y.toFixed(6));
        pair(30, 0);
        pair(11, (ent.rx * Math.cos(ent.rotation)).toFixed(6));
        pair(21, (ent.rx * Math.sin(ent.rotation)).toFixed(6));
        pair(31, 0);
        pair(40, (ent.ry / Math.max(1e-6, ent.rx)).toFixed(6));
        pair(41, 0);
        pair(42, (Math.PI * 2).toFixed(6));
        break;
      case 'polyline':
        if (isR12) {
          pair(0, 'POLYLINE');
          writeCommon();
          pair(66, 1);
          pair(70, ent.closed ? 1 : 0);
          ent.points.forEach((p, idx) => {
            pair(0, 'VERTEX');
            pair(8, layerName);
            pair(10, p.x.toFixed(6));
            pair(20, p.y.toFixed(6));
            pair(30, 0);
            const b = ent.bulges?.[idx];
            if (b && Math.abs(b) > 1e-6) {
              pair(42, b.toFixed(6));
            }
          });
          pair(0, 'SEQEND');
          pair(8, layerName);
        } else {
          pair(0, 'LWPOLYLINE');
          writeCommon();
          pair(90, ent.points.length);
          pair(70, ent.closed ? 1 : 0);
          ent.points.forEach((p, idx) => {
            pair(10, p.x.toFixed(6));
            pair(20, p.y.toFixed(6));
            const b = ent.bulges?.[idx];
            if (b && Math.abs(b) > 1e-6) {
              pair(42, b.toFixed(6));
            }
          });
        }
        break;
      case 'table': {
        const geo = getTableGridAndTextGeometry(ent);
        for (const [a, b] of geo.lines) {
          pair(0, 'LINE');
          writeCommon();
          pair(10, a.x.toFixed(6));
          pair(20, a.y.toFixed(6));
          pair(30, 0);
          pair(11, b.x.toFixed(6));
          pair(21, b.y.toFixed(6));
          pair(31, 0);
        }
        for (const cell of geo.cellTexts) {
          pair(0, 'TEXT');
          writeCommon();
          pair(10, cell.center.x.toFixed(6));
          pair(20, cell.center.y.toFixed(6));
          pair(30, 0);
          pair(40, cell.height.toFixed(4));
          pair(1, cell.text);
          pair(50, (ent.rotation || 0).toFixed(4));
        }
        break;
      }
      case 'rect':
      case 'polygon': {
        const segs = getEntitySegments(ent);
        const pts = segs.map((s) => s[0]);
        if (isR12) {
          pair(0, 'POLYLINE');
          writeCommon();
          pair(66, 1);
          pair(70, 1);
          for (const p of pts) {
            pair(0, 'VERTEX');
            pair(8, layerName);
            pair(10, p.x.toFixed(6));
            pair(20, p.y.toFixed(6));
            pair(30, 0);
          }
          pair(0, 'SEQEND');
          pair(8, layerName);
        } else {
          pair(0, 'LWPOLYLINE');
          writeCommon();
          pair(90, pts.length);
          pair(70, 1);
          for (const p of pts) {
            pair(10, p.x.toFixed(6));
            pair(20, p.y.toFixed(6));
          }
        }
        break;
      }
      case 'mline': {
        for (const [a, b] of getEntitySegments(ent)) {
          pair(0, 'LINE');
          writeCommon();
          pair(10, a.x.toFixed(6));
          pair(20, a.y.toFixed(6));
          pair(11, b.x.toFixed(6));
          pair(21, b.y.toFixed(6));
        }
        break;
      }
      case 'point':
        pair(0, 'POINT');
        writeCommon();
        pair(10, ent.position.x.toFixed(6));
        pair(20, ent.position.y.toFixed(6));
        pair(30, 0);
        break;
      case 'text':
        pair(0, 'TEXT');
        writeCommon();
        pair(10, ent.position.x.toFixed(6));
        pair(20, ent.position.y.toFixed(6));
        pair(30, 0);
        pair(40, ent.height.toFixed(4));
        pair(1, ent.text);
        pair(50, ent.rotation.toFixed(4));
        break;
      case 'mtext':
        if (isR12) {
          pair(0, 'TEXT');
          writeCommon();
          pair(10, ent.position.x.toFixed(6));
          pair(20, ent.position.y.toFixed(6));
          pair(30, 0);
          pair(40, ent.height.toFixed(4));
          pair(1, ent.text.replace(/\n/g, ' '));
          pair(50, ent.rotation.toFixed(4));
        } else {
          pair(0, 'MTEXT');
          writeCommon();
          pair(10, ent.position.x.toFixed(6));
          pair(20, ent.position.y.toFixed(6));
          pair(30, 0);
          pair(40, ent.height.toFixed(4));
          pair(41, ent.width.toFixed(4));
          pair(1, ent.text.replace(/\n/g, '\\P'));
        }
        break;
      case 'spline':
        if (isR12) {
          pair(0, 'POLYLINE');
          writeCommon();
          pair(66, 1);
          pair(70, ent.closed ? 1 : 0);
          for (const [a] of getEntitySegments(ent)) {
            pair(0, 'VERTEX');
            pair(8, layerName);
            pair(10, a.x.toFixed(6));
            pair(20, a.y.toFixed(6));
            pair(30, 0);
          }
          pair(0, 'SEQEND');
          pair(8, layerName);
        } else {
          pair(0, 'SPLINE');
          writeCommon();
          pair(70, ent.closed ? 1 : 0);
          pair(71, 3);
          pair(73, ent.controlPoints.length);
          for (const p of ent.controlPoints) {
            pair(10, p.x.toFixed(6));
            pair(20, p.y.toFixed(6));
            pair(30, 0);
          }
        }
        break;
      case 'attdef':
        pair(0, 'ATTDEF');
        writeCommon();
        pair(10, ent.position.x.toFixed(6));
        pair(20, ent.position.y.toFixed(6));
        pair(30, 0);
        pair(40, ent.height.toFixed(4));
        pair(1, ent.defaultValue);
        pair(2, ent.tag);
        pair(3, ent.prompt || ent.tag);
        pair(50, (ent.rotation || 0).toFixed(4));
        pair(
          70,
          (ent.invisible ? 1 : 0) |
            (ent.constant ? 2 : 0) |
            (ent.preset ? 8 : 0)
        );
        break;
      case 'blockref': {
        const blkDef = doc.blocks[ent.blockName];
        const attrEntries = Object.entries(ent.attributes || {});
        pair(0, 'INSERT');
        writeCommon();
        if (attrEntries.length > 0) pair(66, 1);
        pair(2, ent.blockName);
        pair(10, ent.position.x.toFixed(6));
        pair(20, ent.position.y.toFixed(6));
        pair(30, 0);
        pair(41, ent.scaleX.toFixed(6));
        pair(42, ent.scaleY.toFixed(6));
        pair(50, ent.rotation.toFixed(4));
        if (attrEntries.length > 0) {
          const rad = degToRad(ent.rotation || 0);
          const cos = Math.cos(rad);
          const sin = Math.sin(rad);
          for (const [tag, val] of attrEntries) {
            const defAttr = blkDef?.attributes?.find((a) => a.tag === tag);
            const meta = ent.attributeMeta?.[tag];
            const lx = ((defAttr?.position?.x ?? 0) - (blkDef?.basePoint.x ?? 0)) * ent.scaleX + (meta?.offset?.x ?? 0);
            const ly = ((defAttr?.position?.y ?? 0) - (blkDef?.basePoint.y ?? 0)) * ent.scaleY + (meta?.offset?.y ?? 0);
            const wx = ent.position.x + lx * cos - ly * sin;
            const wy = ent.position.y + lx * sin + ly * cos;
            pair(0, 'ATTRIB');
            pair(8, layerName);
            pair(10, wx.toFixed(6));
            pair(20, wy.toFixed(6));
            pair(30, 0);
            pair(40, ((defAttr?.height ?? 150) * Math.abs(ent.scaleY || 1)).toFixed(4));
            pair(1, val);
            pair(2, tag);
            pair(50, ((defAttr?.rotation ?? 0) + (ent.rotation || 0)).toFixed(4));
            pair(70, (meta?.visible === false || defAttr?.invisible) ? 1 : 0);
          }
          pair(0, 'SEQEND');
          pair(8, layerName);
        }
        break;
      }
      case 'dimension': {
        const dStyle = doc.dimStyles.find((ds) => ds.id === ent.styleId);
        pair(0, 'DIMENSION');
        writeCommon();
        if (dStyle?.name) pair(3, dStyle.name);
        pair(10, ent.textPos.x.toFixed(6));
        pair(20, ent.textPos.y.toFixed(6));
        pair(11, ent.textPos.x.toFixed(6));
        pair(21, ent.textPos.y.toFixed(6));
        pair(13, ent.p1.x.toFixed(6));
        pair(23, ent.p1.y.toFixed(6));
        pair(14, ent.p2.x.toFixed(6));
        pair(24, ent.p2.y.toFixed(6));
        if (ent.p3) {
          pair(15, ent.p3.x.toFixed(6));
          pair(25, ent.p3.y.toFixed(6));
        }
        pair(
          70,
          ent.subtype === 'aligned'
            ? 1
            : ent.subtype === 'angular'
              ? 2
              : ent.subtype === 'diameter'
                ? 3
                : ent.subtype === 'radius'
                  ? 4
                  : ent.subtype === 'ordinate'
                    ? 6 | (ent.ordinateAxis === 'X' ? 64 : 0)
                    : 0
        );
        if (ent.overrideText) pair(1, ent.overrideText);
        const dimMeta: Record<string, unknown> = {
          ...(ent.styleId ? { styleId: ent.styleId } : {}),
          ...(ent.arrowStyle ? { arrowStyle: ent.arrowStyle } : {}),
          ...(ent.arrowStyle2 ? { arrowStyle2: ent.arrowStyle2 } : {}),
          ...(ent.leaderArrowStyle ? { leaderArrowStyle: ent.leaderArrowStyle } : {}),
          ...(ent.arrowSize !== undefined ? { arrowSize: ent.arrowSize } : {}),
          ...(ent.textHeight !== undefined ? { textHeight: ent.textHeight } : {}),
          ...(ent.overallScale !== undefined ? { overallScale: ent.overallScale } : {}),
          ...(ent.textPrefix ? { textPrefix: ent.textPrefix } : {}),
          ...(ent.textSuffix ? { textSuffix: ent.textSuffix } : {}),
          ...(ent.textPlacement ? { textPlacement: ent.textPlacement } : {}),
          ...(ent.textRotation ? { textRotation: ent.textRotation } : {}),
          ...(ent.toleranceMode ? { toleranceMode: ent.toleranceMode } : {}),
          ...(ent.toleranceUpper !== undefined ? { toleranceUpper: ent.toleranceUpper } : {}),
          ...(ent.toleranceLower !== undefined ? { toleranceLower: ent.toleranceLower } : {}),
          ...(ent.zeroSuppressionLeading ? { zeroSuppressionLeading: true } : {}),
          ...(ent.zeroSuppressionTrailing ? { zeroSuppressionTrailing: true } : {}),
          ...(ent.dimLineColor ? { dimLineColor: ent.dimLineColor } : {}),
          ...(ent.extLineColor ? { extLineColor: ent.extLineColor } : {}),
          ...(ent.textColor ? { textColor: ent.textColor } : {}),
          ...(ent.flipArrows ? { flipArrows: true } : {}),
          ...(ent.suppressDimLine1 ? { suppressDimLine1: true } : {}),
          ...(ent.suppressDimLine2 ? { suppressDimLine2: true } : {}),
          ...(ent.suppressExtLine1 ? { suppressExtLine1: true } : {}),
          ...(ent.suppressExtLine2 ? { suppressExtLine2: true } : {}),
        };
        if (Object.keys(dimMeta).length > 0) {
          pair(1001, 'CADMASTER_DIM');
          pair(1000, JSON.stringify(dimMeta));
        }
        break;
      }
      case 'hatch': {
        pair(0, 'HATCH');
        writeCommon();
        pair(2, ent.pattern);
        pair(70, ent.pattern === 'SOLID' || ent.pattern === 'GRADIENT' ? 1 : 0);
        pair(75, ent.hatchStyle ?? 0);
        if (ent.doubleHatch) pair(77, 1);
        const holeLoops = (ent.holes || []).filter((h) => h.length >= 3);
        pair(91, 1 + holeLoops.length);
        pair(92, 2);
        pair(93, ent.boundary.length);
        for (const p of ent.boundary) {
          pair(10, p.x.toFixed(6));
          pair(20, p.y.toFixed(6));
        }
        for (const h of holeLoops) {
          pair(92, 16);
          pair(93, h.length);
          for (const p of h) {
            pair(10, p.x.toFixed(6));
            pair(20, p.y.toFixed(6));
          }
        }
        pair(52, ent.angle.toFixed(4));
        pair(41, ent.scale.toFixed(4));
        if (ent.origin) {
          pair(43, ent.origin.x.toFixed(6));
          pair(44, ent.origin.y.toFixed(6));
        }
        if (
          ent.pattern === 'GRADIENT' ||
          ent.backgroundColor ||
          ent.doubleHatch ||
          ent.customSpacing !== undefined
        ) {
          pair(1001, 'CADMASTER_HATCH');
          pair(
            1000,
            JSON.stringify({
              pattern: ent.pattern,
              doubleHatch: ent.doubleHatch,
              backgroundColor: ent.backgroundColor,
              customSpacing: ent.customSpacing,
              gradientType: ent.gradientType,
              gradientColor1: ent.gradientColor1,
              gradientColor2: ent.gradientColor2,
              gradientAngle: ent.gradientAngle,
              gradientCentered: ent.gradientCentered,
              gradientOneColor: ent.gradientOneColor,
              gradientTint: ent.gradientTint,
            })
          );
        }
        break;
      }
      case 'xline':
      case 'ray':
        pair(0, ent.type === 'xline' ? 'XLINE' : 'RAY');
        writeCommon();
        pair(10, ent.origin.x.toFixed(6));
        pair(20, ent.origin.y.toFixed(6));
        pair(11, ent.direction.x.toFixed(6));
        pair(21, ent.direction.y.toFixed(6));
        break;
      case 'leader': {
        const metaPayload = JSON.stringify({
          gid: ent.id,
          isMulti: ent.isMulti,
          leaderType: ent.leaderType,
          arrowStyle: ent.arrowStyle,
          arrowSize: ent.arrowSize,
          hasDogleg: ent.hasDogleg,
          doglegLength: ent.doglegLength,
          landingGap: ent.landingGap,
          contentType: ent.contentType,
          tagShape: ent.tagShape,
          blockName: ent.blockName,
          tagSize: ent.tagSize,
          styleId: ent.styleId,
          textStyleId: ent.textStyleId,
          textSide: ent.textSide,
          textAttachment: ent.textAttachment,
          textAlign: ent.textAlign,
          textVerticalAlign: ent.textVerticalAlign,
          textWidth: ent.textWidth,
          lineSpacingFactor: ent.lineSpacingFactor,
          textRotation: ent.textRotation,
          leaderAnglePreset: ent.leaderAnglePreset,
          fontBold: ent.fontBold,
          fontItalic: ent.fontItalic,
          fontUnderline: ent.fontUnderline,
          fontStrikethrough: ent.fontStrikethrough,
          textPrefix: ent.textPrefix,
          textSuffix: ent.textSuffix,
          prefixSuffixMode: ent.prefixSuffixMode,
          frameStyle: ent.frameStyle,
          boxed: ent.boxed,
          backgroundMask: ent.backgroundMask,
          backgroundMaskColor: ent.backgroundMaskColor,
          textColor: ent.textColor,
          leaderColor: ent.leaderColor,
          textHeight: ent.textHeight,
          overallScale: ent.overallScale,
          extendLeaderToText: ent.extendLeaderToText,
          breakSize: ent.breakSize,
          blockScale: ent.blockScale,
          blockRotation: ent.blockRotation,
        });
        pair(0, 'LEADER');
        writeCommon();
        pair(71, ent.hasArrowhead === false ? 0 : 1);
        pair(72, ent.leaderType === 'spline' ? 1 : 0);
        pair(73, ent.contentType === 'block' ? 2 : ent.contentType === 'none' ? 3 : 0);
        pair(76, ent.points.length);
        for (const p of ent.points) {
          pair(10, p.x.toFixed(6));
          pair(20, p.y.toFixed(6));
        }
        pair(1001, 'CADMASTER_LEADER');
        pair(1000, metaPayload);
        if (ent.branches) {
          for (const br of ent.branches) {
            if (br.length < 2) continue;
            pair(0, 'LEADER');
            writeCommon();
            pair(71, ent.hasArrowhead === false ? 0 : 1);
            pair(72, ent.leaderType === 'spline' ? 1 : 0);
            pair(76, br.length);
            for (const p of br) {
              pair(10, p.x.toFixed(6));
              pair(20, p.y.toFixed(6));
            }
            pair(1001, 'CADMASTER_LEADER');
            pair(1000, JSON.stringify({ branchOf: ent.id }));
          }
        }
        if (ent.text && ent.contentType !== 'none' && ent.points.length >= 1) {
          const land = ent.points[ent.points.length - 1];
          const prev = ent.points[ent.points.length - 2] || land;
          const dir = ent.textSide === 'left' ? -1 : ent.textSide === 'right' ? 1 : land.x < prev.x ? -1 : 1;
          const gap = ent.landingGap ?? ent.textHeight * 0.35;
          pair(0, 'MTEXT');
          writeCommon();
          pair(10, (land.x + dir * gap).toFixed(6));
          pair(20, land.y.toFixed(6));
          pair(30, 0);
          pair(40, (ent.textHeight || 150).toFixed(4));
          pair(41, (ent.textWidth || 0).toFixed(4));
          pair(71, dir < 0 ? 6 : 4);
          pair(1, ent.text.replace(/\n/g, '\\P'));
          pair(1001, 'CADMASTER_LEADER');
          pair(1000, JSON.stringify({ textOf: ent.id }));
        }
        break;
      }
      default: {
        const t = (ent as CadEntity).type;
        skippedTypes[t] = (skippedTypes[t] || 0) + 1;
      }
    }
  };

  // BLOCKS
  pair(0, 'SECTION');
  pair(2, 'BLOCKS');
  for (const blk of Object.values(doc.blocks)) {
    pair(0, 'BLOCK');
    pair(8, '0');
    pair(2, blk.name);
    pair(70, blk.attributes && blk.attributes.length > 0 ? 2 : 0);
    pair(10, blk.basePoint.x.toFixed(6));
    pair(20, blk.basePoint.y.toFixed(6));
    pair(30, 0);
    for (const child of blk.entities) writeEntity(child);
    if (blk.attributes) {
      for (const attr of blk.attributes) {
        pair(0, 'ATTDEF');
        pair(8, '0');
        pair(10, (attr.position?.x ?? 0).toFixed(6));
        pair(20, (attr.position?.y ?? 0).toFixed(6));
        pair(30, 0);
        pair(40, (attr.height || 150).toFixed(4));
        pair(1, attr.defaultValue);
        pair(2, attr.tag);
        pair(3, attr.prompt || attr.tag);
        pair(50, (attr.rotation || 0).toFixed(4));
        pair(
          70,
          (attr.invisible ? 1 : 0) |
            (attr.constant ? 2 : 0) |
            (attr.preset ? 8 : 0)
        );
      }
    }
    pair(0, 'ENDBLK');
  }
  pair(0, 'ENDSEC');

  // ENTITIES (omitted when exporting Drawing Standards .DWS unless entities are needed)
  pair(0, 'SECTION');
  pair(2, 'ENTITIES');
  if (!standardsOnly) {
    for (const ent of doc.entities) {
      writeEntity(ent);
    }
    if (doc.solids3d && doc.solids3d.length > 0) {
      const layerLookup = new Map<string, string>(doc.layers.map((l) => [l.id, l.name]));
      const facesBlock = exportSolidsToDxf3DFace(doc.solids3d, layerLookup);
      if (facesBlock) {
        lines.push(facesBlock);
      }
    }
  }
  pair(0, 'ENDSEC');
  pair(0, 'EOF');

  if (Object.keys(skippedTypes).length > 0) {
    warnings.push(`Unsupported entity types skipped: ${JSON.stringify(skippedTypes)}`);
  }

  return {
    dxfText: lines.join('\n'),
    importedEntities: standardsOnly ? 0 : doc.entities.length,
    importedLayers: doc.layers.length,
    importedBlocks: Object.keys(doc.blocks).length,
    warnings,
    skippedTypes,
  };
}

export function importFromDxf(dxfText: string, filename = 'Imported.dxf'): DxfConversionReport {
  const rawLines = dxfText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const pairs: Array<{ code: number; value: string }> = [];
  for (let i = 0; i + 1 < rawLines.length; i += 2) {
    const code = parseInt(rawLines[i].trim(), 10);
    if (!Number.isNaN(code)) {
      pairs.push({ code, value: rawLines[i + 1].trim() });
    }
  }

  const doc = createBlankMetricDocument(filename.replace(/\.(dxf|dwt|dws)$/i, '.cadmaster'));
  doc.entities = [];
  doc.settings.lineweightDisplay = false;
  const layersMap = new Map<string, Layer>();
  for (const l of doc.layers) layersMap.set(l.name.toUpperCase(), l);

  const ensureLayer = (name: string): Layer => {
    const key = (name || '0').toUpperCase();
    const existing = layersMap.get(key);
    if (existing) return existing;
    const created: Layer = {
      id: name || '0',
      name: name || '0',
      color: '#ffffff',
      linetype: 'Continuous',
      lineweight: 0.25,
      transparency: 0,
      visible: true,
      frozen: false,
      locked: false,
      plot: true,
    };
    layersMap.set(key, created);
    doc.layers.push(created);
    return created;
  };

  let section = '';
  let tableType = '';
  let idx = 0;
  let importedLayers = 0;
  let importedBlocks = 0;
  const skippedTypes: Record<string, number> = {};
  const warnings: string[] = [];
  let lastInsertedBlockRef: BlockRefEntity | null = null;
  const leaderGroupMap = new Map<string, Extract<CadEntity, { type: 'leader' }>>();
  let pendingLeaderBranch: { branchOf: string; points: Point2D[] } | null = null;
  let pendingLeaderText: { textOf: string; text: string; height: number } | null = null;

  const readEntityBlock = (entityType: string, startIdx: number): { entity: CadEntity | null; nextIdx: number } => {
    const props: Array<{ code: number; value: string }> = [];
    let j = startIdx;
    while (j < pairs.length && pairs[j].code !== 0) {
      props.push(pairs[j]);
      j++;
    }

    const first = (c: number, def = ''): string => props.find((p) => p.code === c)?.value ?? def;
    const num = (c: number, def = 0): number => {
      const v = parseFloat(first(c, String(def)));
      return Number.isFinite(v) ? v : def;
    };
    const allNum = (c: number): number[] => props.filter((p) => p.code === c).map((p) => parseFloat(p.value));

    const layerName = first(8, '0');
    const layer = ensureLayer(layerName);
    const aci = first(62);
    const color = aci ? aciToHex(parseInt(aci, 10)) : 'BYLAYER';
    const lt = first(6);
    const ltUpper = lt ? lt.trim().toUpperCase() : '';
    const ltPattern = ltUpper ? doc.linetypes?.[ltUpper] : undefined;
    const linetype: LinetypeName | 'BYLAYER' | 'BYBLOCK' =
      ltUpper === 'BYBLOCK'
        ? 'BYBLOCK'
        : lt && ltUpper !== 'BYLAYER'
          ? normalizeLinetype(lt, ltPattern)
          : 'BYLAYER';
    const rawLtScale = parseFloat(first(48, '1'));
    const base = {
      layerId: layer.id,
      color,
      linetype,
      ...(lt && ltUpper !== 'BYLAYER' && ltUpper !== 'BYBLOCK' ? { rawLinetype: lt.trim() } : {}),
      ...(Number.isFinite(rawLtScale) && rawLtScale > 0 && rawLtScale !== 1 ? { linetypeScale: rawLtScale } : {}),
      lineweight: -1,
      transparency: 0,
    };

    switch (entityType) {
      case 'LINE':
        return {
          entity: {
            ...base,
            id: createId('line'),
            type: 'line',
            p1: { x: num(10), y: num(20) },
            p2: { x: num(11), y: num(21) },
          },
          nextIdx: j,
        };
      case 'CIRCLE':
        return {
          entity: {
            ...base,
            id: createId('circle'),
            type: 'circle',
            center: { x: num(10), y: num(20) },
            radius: Math.max(0.01, num(40, 10)),
          },
          nextIdx: j,
        };
      case 'ARC':
        return {
          entity: {
            ...base,
            id: createId('arc'),
            type: 'arc',
            center: { x: num(10), y: num(20) },
            radius: Math.max(0.01, num(40, 10)),
            startAngle: degToRad(num(50, 0)),
            endAngle: degToRad(num(51, 90)),
          },
          nextIdx: j,
        };
      case 'ELLIPSE': {
        const cx = num(10);
        const cy = num(20);
        const mx = num(11, 10);
        const my = num(21, 0);
        const rx = Math.max(0.01, Math.hypot(mx, my));
        const ratio = num(40, 0.5);
        return {
          entity: {
            ...base,
            id: createId('ellipse'),
            type: 'ellipse',
            center: { x: cx, y: cy },
            rx,
            ry: Math.max(0.01, rx * ratio),
            rotation: Math.atan2(my, mx),
          },
          nextIdx: j,
        };
      }
      case 'LWPOLYLINE': {
        const verts: Array<{ x: number; y: number; bulge?: number }> = [];
        let cur: { x: number; y: number; bulge?: number } | null = null;
        for (const pr of props) {
          if (pr.code === 10) {
            if (cur) verts.push(cur);
            cur = { x: parseFloat(pr.value) || 0, y: 0, bulge: 0 };
          } else if (pr.code === 20 && cur) {
            cur.y = parseFloat(pr.value) || 0;
          } else if (pr.code === 42 && cur) {
            cur.bulge = parseFloat(pr.value) || 0;
          }
        }
        if (cur) verts.push(cur);
        const flags = parseInt(first(70, '0'), 10);
        const closed = (flags & 1) === 1;
        const pts = tessellateBulgePolyline(verts, closed);
        if (pts.length < 2) return { entity: null, nextIdx: j };
        return {
          entity: {
            ...base,
            id: createId('pline'),
            type: 'polyline',
            points: pts,
            closed,
          },
          nextIdx: j,
        };
      }
      case 'SOLID':
      case '3DFACE': {
        const p1 = { x: num(10), y: num(20) };
        const p2 = { x: num(11), y: num(21) };
        const p3 = { x: num(12), y: num(22) };
        const hasP4 = props.some((pr) => pr.code === 13);
        const p4 = hasP4 ? { x: num(13), y: num(23) } : p3;
        // DXF SOLID stores corners 3 & 4 swapped in Z-order (1, 2, 4, 3)
        const pts =
          entityType === 'SOLID' && hasP4 && (p4.x !== p3.x || p4.y !== p3.y)
            ? [p1, p2, p4, p3]
            : hasP4 && (p4.x !== p3.x || p4.y !== p3.y)
              ? [p1, p2, p3, p4]
              : [p1, p2, p3];
        return {
          entity: {
            ...base,
            id: createId('solid'),
            type: 'polyline',
            points: pts,
            closed: true,
            filled: entityType === 'SOLID',
          },
          nextIdx: j,
        };
      }
      case 'MLINE': {
        const xs = allNum(11);
        const ys = allNum(21);
        const pts: Point2D[] = xs.map((x, k) => ({ x, y: ys[k] ?? 0 }));
        if (pts.length < 2) return { entity: null, nextIdx: j };
        const flags = parseInt(first(71, '0'), 10);
        return {
          entity: {
            ...base,
            id: createId('mline'),
            type: 'mline',
            points: pts,
            offset: Math.max(10, Math.abs(num(40, 200))),
            closed: (flags & 2) === 2,
          },
          nextIdx: j,
        };
      }
      case 'POINT':
        return {
          entity: {
            ...base,
            id: createId('pt'),
            type: 'point',
            position: { x: num(10), y: num(20) },
            isDefpoint: layer.name.toUpperCase() === 'DEFPOINTS',
          },
          nextIdx: j,
        };
      case 'TEXT':
        return {
          entity: {
            ...base,
            id: createId('txt'),
            type: 'text',
            position: { x: num(10), y: num(20) },
            height: Math.max(1, num(40, 180)),
            text: cleanAutoCadText(first(1, '')),
            rotation: num(50, 0),
            align: 'left',
            styleId: 'txt_standard',
          },
          nextIdx: j,
        };
      case 'MTEXT': {
        const cmAppIdx = props.findIndex((pr) => pr.code === 1001 && pr.value === 'CADMASTER_LEADER');
        const cmJson = cmAppIdx >= 0 ? props.slice(cmAppIdx + 1).find((pr) => pr.code === 1000)?.value : undefined;
        const decodedText = cleanAutoCadText(first(1, ''));
        const decodedH = Math.max(1, num(40, 180));
        if (cmJson) {
          try {
            const parsed = JSON.parse(cmJson) as { textOf?: string };
            if (parsed.textOf) {
              pendingLeaderText = { textOf: parsed.textOf, text: decodedText, height: decodedH };
              return { entity: null, nextIdx: j };
            }
          } catch {
            // fall through to regular MTEXT
          }
        }
        return {
          entity: {
            ...base,
            id: createId('mtxt'),
            type: 'mtext',
            position: { x: num(10), y: num(20) },
            height: decodedH,
            width: Math.max(10, num(41, 1000)),
            text: decodedText,
            rotation: num(50, 0),
            align: 'left',
            styleId: 'txt_standard',
          },
          nextIdx: j,
        };
      }
      case 'SPLINE': {
        const xs = allNum(10);
        const ys = allNum(20);
        const pts: Point2D[] = xs.map((x, k) => ({ x, y: ys[k] ?? 0 }));
        const flags = parseInt(first(70, '0'), 10);
        return {
          entity: {
            ...base,
            id: createId('spl'),
            type: 'spline',
            controlPoints: pts,
            closed: (flags & 1) === 1,
          },
          nextIdx: j,
        };
      }
      case 'INSERT':
        return {
          entity: {
            ...base,
            id: createId('blk'),
            type: 'blockref',
            blockName: first(2, 'DOOR_900'),
            position: { x: num(10), y: num(20) },
            scaleX: num(41, 1),
            scaleY: num(42, 1),
            rotation: num(50, 0),
          },
          nextIdx: j,
        };
      case 'DIMENSION': {
        const rawFlag = parseInt(first(70, '0'), 10);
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
        const hasP3 = props.some((pr) => pr.code === 15);
        const cmDimIdx = props.findIndex((pr) => pr.code === 1001 && pr.value === 'CADMASTER_DIM');
        const cmDimJson = cmDimIdx >= 0 ? props.slice(cmDimIdx + 1).find((pr) => pr.code === 1000)?.value : undefined;
        let dimMeta: Record<string, unknown> | null = null;
        if (cmDimJson) {
          try {
            dimMeta = JSON.parse(cmDimJson) as Record<string, unknown>;
          } catch {
            dimMeta = null;
          }
        }
        return {
          entity: {
            ...base,
            id: createId('dim'),
            type: 'dimension',
            subtype,
            p1: { x: num(13), y: num(23) },
            p2: { x: num(14), y: num(24) },
            p3: hasP3 ? { x: num(15), y: num(25) } : undefined,
            ordinateAxis: dimType === 6 ? ((rawFlag & 64) === 64 ? 'X' : 'Y') : undefined,
            textPos: { x: num(11, num(10)), y: num(21, num(20)) },
            overrideText: first(1) || undefined,
            styleId: typeof dimMeta?.styleId === 'string' ? dimMeta.styleId : 'dim_iso25',
            ...(dimMeta?.arrowStyle ? { arrowStyle: dimMeta.arrowStyle as Extract<CadEntity, { type: 'dimension' }>['arrowStyle'] } : {}),
            ...(dimMeta?.arrowStyle2 ? { arrowStyle2: dimMeta.arrowStyle2 as Extract<CadEntity, { type: 'dimension' }>['arrowStyle2'] } : {}),
            ...(dimMeta?.leaderArrowStyle ? { leaderArrowStyle: dimMeta.leaderArrowStyle as Extract<CadEntity, { type: 'dimension' }>['leaderArrowStyle'] } : {}),
            ...(typeof dimMeta?.arrowSize === 'number' ? { arrowSize: dimMeta.arrowSize } : {}),
            ...(typeof dimMeta?.textHeight === 'number' ? { textHeight: dimMeta.textHeight } : {}),
            ...(typeof dimMeta?.overallScale === 'number' ? { overallScale: dimMeta.overallScale } : {}),
            ...(typeof dimMeta?.textPrefix === 'string' ? { textPrefix: dimMeta.textPrefix } : {}),
            ...(typeof dimMeta?.textSuffix === 'string' ? { textSuffix: dimMeta.textSuffix } : {}),
            ...(dimMeta?.textPlacement ? { textPlacement: dimMeta.textPlacement as 'above' | 'centered' | 'below' } : {}),
            ...(dimMeta?.textRotation ? { textRotation: dimMeta.textRotation as 'aligned' | 'horizontal' | 'custom' } : {}),
            ...(dimMeta?.toleranceMode ? { toleranceMode: dimMeta.toleranceMode as Extract<CadEntity, { type: 'dimension' }>['toleranceMode'] } : {}),
            ...(typeof dimMeta?.toleranceUpper === 'number' ? { toleranceUpper: dimMeta.toleranceUpper } : {}),
            ...(typeof dimMeta?.toleranceLower === 'number' ? { toleranceLower: dimMeta.toleranceLower } : {}),
            ...(typeof dimMeta?.zeroSuppressionLeading === 'boolean' ? { zeroSuppressionLeading: dimMeta.zeroSuppressionLeading } : {}),
            ...(typeof dimMeta?.zeroSuppressionTrailing === 'boolean' ? { zeroSuppressionTrailing: dimMeta.zeroSuppressionTrailing } : {}),
            ...(typeof dimMeta?.dimLineColor === 'string' ? { dimLineColor: dimMeta.dimLineColor } : {}),
            ...(typeof dimMeta?.extLineColor === 'string' ? { extLineColor: dimMeta.extLineColor } : {}),
            ...(typeof dimMeta?.textColor === 'string' ? { textColor: dimMeta.textColor } : {}),
            ...(typeof dimMeta?.flipArrows === 'boolean' ? { flipArrows: dimMeta.flipArrows } : {}),
            ...(typeof dimMeta?.suppressDimLine1 === 'boolean' ? { suppressDimLine1: dimMeta.suppressDimLine1 } : {}),
            ...(typeof dimMeta?.suppressDimLine2 === 'boolean' ? { suppressDimLine2: dimMeta.suppressDimLine2 } : {}),
            ...(typeof dimMeta?.suppressExtLine1 === 'boolean' ? { suppressExtLine1: dimMeta.suppressExtLine1 } : {}),
            ...(typeof dimMeta?.suppressExtLine2 === 'boolean' ? { suppressExtLine2: dimMeta.suppressExtLine2 } : {}),
          },
          nextIdx: j,
        };
      }
      case 'XLINE':
        return {
          entity: {
            ...base,
            id: createId('xline'),
            type: 'xline',
            origin: { x: num(10), y: num(20) },
            direction: { x: num(11, 1), y: num(21, 0) },
          },
          nextIdx: j,
        };
      case 'RAY':
        return {
          entity: {
            ...base,
            id: createId('ray'),
            type: 'ray',
            origin: { x: num(10), y: num(20) },
            direction: { x: num(11, 1), y: num(21, 0) },
          },
          nextIdx: j,
        };
      case 'ATTDEF': {
        const flags = parseInt(first(70, '0'), 10);
        return {
          entity: {
            ...base,
            id: createId('att'),
            type: 'attdef',
            tag: first(2, 'TAG').trim() || 'TAG',
            prompt: first(3, first(2, 'Prompt')),
            defaultValue: cleanAutoCadText(first(1, '')),
            position: { x: num(10), y: num(20) },
            height: Math.max(1, num(40, 150)),
            rotation: num(50, 0),
            align: 'left',
            styleId: 'txt_standard',
            invisible: (flags & 1) === 1,
            constant: (flags & 2) === 2,
            preset: (flags & 8) === 8,
          },
          nextIdx: j,
        };
      }
      case 'HATCH': {
        const xs = allNum(10);
        const ys = allNum(20);
        if (xs.length < 3) return { entity: null, nextIdx: j };
        const loopCounts = props.filter((pr) => pr.code === 93).map((pr) => parseInt(pr.value, 10)).filter((n) => n >= 3);
        let boundary: Point2D[] = [];
        const holes: Point2D[][] = [];
        if (loopCounts.length > 0 && loopCounts.reduce((a, b) => a + b, 0) <= xs.length) {
          let cursor = 0;
          for (let li = 0; li < loopCounts.length; li++) {
            const cnt = loopCounts[li];
            const lpPts: Point2D[] = [];
            for (let k = 0; k < cnt && cursor + k < xs.length; k++) {
              lpPts.push({ x: xs[cursor + k], y: ys[cursor + k] ?? 0 });
            }
            cursor += cnt;
            if (li === 0) boundary = lpPts;
            else if (lpPts.length >= 3) holes.push(lpPts);
          }
        } else {
          boundary = xs.map((x, k) => ({ x, y: ys[k] ?? 0 }));
        }
        if (boundary.length < 3) return { entity: null, nextIdx: j };
        const rawPat = first(2, 'ANSI31');
        const solidFlag = parseInt(first(70, '0'), 10);
        const hatchStyleRaw = parseInt(first(75, '0'), 10);
        const hatchStyle: 0 | 1 | 2 = hatchStyleRaw === 1 ? 1 : hatchStyleRaw === 2 ? 2 : 0;
        const doubleHatch = parseInt(first(77, '0'), 10) === 1;
        const hasOrigin = props.some((pr) => pr.code === 43);
        const cmIdx = props.findIndex((pr) => pr.code === 1001 && pr.value === 'CADMASTER_HATCH');
        const cmJson = cmIdx >= 0 ? props.slice(cmIdx + 1).find((pr) => pr.code === 1000)?.value : undefined;
        let meta: Record<string, unknown> | null = null;
        if (cmJson) {
          try {
            meta = JSON.parse(cmJson) as Record<string, unknown>;
          } catch {
            meta = null;
          }
        }
        return {
          entity: {
            ...base,
            id: createId('hatch'),
            type: 'hatch',
            boundary,
            holes: holes.length > 0 ? holes : undefined,
            pattern: meta?.pattern ? (String(meta.pattern) as HatchPatternName) : classifyHatchPattern(rawPat, solidFlag),
            patternNameRaw: rawPat,
            scale: Math.max(0.05, num(41, 100)),
            angle: num(52, 0),
            hatchStyle,
            doubleHatch: typeof meta?.doubleHatch === 'boolean' ? meta.doubleHatch : doubleHatch || undefined,
            backgroundColor: typeof meta?.backgroundColor === 'string' ? meta.backgroundColor : undefined,
            customSpacing: typeof meta?.customSpacing === 'number' ? meta.customSpacing : undefined,
            gradientType: meta?.gradientType as HatchEntity['gradientType'] | undefined,
            gradientColor1: typeof meta?.gradientColor1 === 'string' ? meta.gradientColor1 : undefined,
            gradientColor2: typeof meta?.gradientColor2 === 'string' ? meta.gradientColor2 : undefined,
            gradientAngle: typeof meta?.gradientAngle === 'number' ? meta.gradientAngle : undefined,
            gradientCentered: typeof meta?.gradientCentered === 'boolean' ? meta.gradientCentered : undefined,
            gradientOneColor: typeof meta?.gradientOneColor === 'boolean' ? meta.gradientOneColor : undefined,
            gradientTint: typeof meta?.gradientTint === 'number' ? meta.gradientTint : undefined,
            origin: hasOrigin ? { x: num(43), y: num(44) } : undefined,
          },
          nextIdx: j,
        };
      }
      case 'LEADER': {
        const xs = allNum(10);
        const ys = allNum(20);
        const pts: Point2D[] = xs.map((x, k) => ({ x, y: ys[k] ?? 0 }));
        const hasArrow = first(71, '1') !== '0';
        const isSpline = first(72, '0') === '1';
        const cmAppIdx = props.findIndex((pr) => pr.code === 1001 && pr.value === 'CADMASTER_LEADER');
        const cmJson = cmAppIdx >= 0 ? props.slice(cmAppIdx + 1).find((pr) => pr.code === 1000)?.value : undefined;
        let meta: Record<string, unknown> | null = null;
        if (cmJson) {
          try {
            meta = JSON.parse(cmJson) as Record<string, unknown>;
          } catch {
            meta = null;
          }
        }
        if (meta && typeof meta.branchOf === 'string') {
          pendingLeaderBranch = { branchOf: meta.branchOf, points: pts };
          return { entity: null, nextIdx: j };
        }
        const leaderEnt: Extract<CadEntity, { type: 'leader' }> = {
          ...base,
          id: createId('lead'),
          type: 'leader',
          points: pts,
          text: '',
          textHeight: typeof meta?.textHeight === 'number' ? meta.textHeight : 150,
          isMulti: Boolean(meta?.isMulti),
          hasArrowhead: hasArrow,
          leaderType:
            meta?.leaderType === 'spline' || meta?.leaderType === 'none' || meta?.leaderType === 'straight'
              ? meta.leaderType
              : isSpline
                ? 'spline'
                : 'straight',
          ...(meta?.arrowStyle ? { arrowStyle: meta.arrowStyle as Extract<CadEntity, { type: 'leader' }>['arrowStyle'] } : {}),
          ...(typeof meta?.arrowSize === 'number' ? { arrowSize: meta.arrowSize } : {}),
          ...(typeof meta?.hasDogleg === 'boolean' ? { hasDogleg: meta.hasDogleg } : {}),
          ...(typeof meta?.doglegLength === 'number' ? { doglegLength: meta.doglegLength } : {}),
          ...(typeof meta?.landingGap === 'number' ? { landingGap: meta.landingGap } : {}),
          ...(meta?.contentType ? { contentType: meta.contentType as 'mtext' | 'block' | 'none' } : {}),
          ...(meta?.tagShape ? { tagShape: meta.tagShape as Extract<CadEntity, { type: 'leader' }>['tagShape'] } : {}),
          ...(typeof meta?.blockName === 'string' ? { blockName: meta.blockName } : {}),
          ...(typeof meta?.tagSize === 'number' ? { tagSize: meta.tagSize } : {}),
          ...(typeof meta?.styleId === 'string' ? { styleId: meta.styleId } : {}),
          ...(typeof meta?.textStyleId === 'string' ? { textStyleId: meta.textStyleId } : {}),
          ...(meta?.textSide ? { textSide: meta.textSide as 'auto' | 'left' | 'right' } : {}),
          ...(meta?.textAttachment ? { textAttachment: meta.textAttachment as Extract<CadEntity, { type: 'leader' }>['textAttachment'] } : {}),
          ...(meta?.textAlign ? { textAlign: meta.textAlign as 'auto' | 'left' | 'center' | 'right' } : {}),
          ...(meta?.textVerticalAlign ? { textVerticalAlign: meta.textVerticalAlign as 'top' | 'middle' | 'bottom' } : {}),
          ...(typeof meta?.textWidth === 'number' ? { textWidth: meta.textWidth } : {}),
          ...(typeof meta?.lineSpacingFactor === 'number' ? { lineSpacingFactor: meta.lineSpacingFactor } : {}),
          ...(typeof meta?.textRotation === 'number' ? { textRotation: meta.textRotation } : {}),
          ...(typeof meta?.leaderAnglePreset === 'number' ? { leaderAnglePreset: meta.leaderAnglePreset } : {}),
          ...(typeof meta?.fontBold === 'boolean' ? { fontBold: meta.fontBold } : {}),
          ...(typeof meta?.fontItalic === 'boolean' ? { fontItalic: meta.fontItalic } : {}),
          ...(typeof meta?.fontUnderline === 'boolean' ? { fontUnderline: meta.fontUnderline } : {}),
          ...(typeof meta?.fontStrikethrough === 'boolean' ? { fontStrikethrough: meta.fontStrikethrough } : {}),
          ...(typeof meta?.textPrefix === 'string' ? { textPrefix: meta.textPrefix } : {}),
          ...(typeof meta?.textSuffix === 'string' ? { textSuffix: meta.textSuffix } : {}),
          ...(meta?.prefixSuffixMode === 'each_line' || meta?.prefixSuffixMode === 'callout' ? { prefixSuffixMode: meta.prefixSuffixMode } : {}),
          ...(meta?.frameStyle ? { frameStyle: meta.frameStyle as Extract<CadEntity, { type: 'leader' }>['frameStyle'] } : {}),
          ...(typeof meta?.boxed === 'boolean' ? { boxed: meta.boxed } : {}),
          ...(typeof meta?.backgroundMask === 'boolean' ? { backgroundMask: meta.backgroundMask } : {}),
          ...(typeof meta?.backgroundMaskColor === 'string' ? { backgroundMaskColor: meta.backgroundMaskColor } : {}),
          ...(typeof meta?.textColor === 'string' ? { textColor: meta.textColor } : {}),
          ...(typeof meta?.leaderColor === 'string' ? { leaderColor: meta.leaderColor } : {}),
          ...(typeof meta?.overallScale === 'number' ? { overallScale: meta.overallScale } : {}),
          ...(typeof meta?.extendLeaderToText === 'boolean' ? { extendLeaderToText: meta.extendLeaderToText } : {}),
          ...(typeof meta?.breakSize === 'number' ? { breakSize: meta.breakSize } : {}),
          ...(typeof meta?.blockScale === 'number' ? { blockScale: meta.blockScale } : {}),
          ...(typeof meta?.blockRotation === 'number' ? { blockRotation: meta.blockRotation } : {}),
        };
        if (meta && typeof meta.gid === 'string') {
          leaderGroupMap.set(meta.gid, leaderEnt);
        }
        return {
          entity: leaderEnt,
          nextIdx: j,
        };
      }
      default:
        skippedTypes[entityType] = (skippedTypes[entityType] || 0) + 1;
        return { entity: null, nextIdx: j };
    }
  };

  while (idx < pairs.length) {
    const p = pairs[idx];
    if (p.code === 0 && p.value === 'SECTION') {
      section = pairs[idx + 1]?.code === 2 ? pairs[idx + 1].value : '';
      idx += 2;
      continue;
    }
    if (p.code === 0 && p.value === 'ENDSEC') {
      section = '';
      idx++;
      continue;
    }

    if (section === 'HEADER' && p.code === 9) {
      const nextPair = pairs[idx + 1];
      if (p.value === '$INSUNITS' && nextPair && nextPair.code === 70) {
        const unit = insunitsToUnitName(parseInt(nextPair.value, 10));
        if (unit) doc.settings.units = unit;
        idx += 2;
        continue;
      }
      if (p.value === '$LUNITS' && nextPair && nextPair.code === 70) {
        const fmt = lunitsToFormat(parseInt(nextPair.value, 10));
        if (fmt) doc.settings.linearUnitFormat = fmt;
        idx += 2;
        continue;
      }
      if (p.value === '$LUPREC' && nextPair && nextPair.code === 70) {
        const pr = parseInt(nextPair.value, 10);
        if (Number.isFinite(pr) && pr >= 0 && pr <= 8) doc.settings.precision = pr;
        idx += 2;
        continue;
      }
      if (p.value === '$AUNITS' && nextPair && nextPair.code === 70) {
        const afmt = aunitsToFormat(parseInt(nextPair.value, 10));
        if (afmt) doc.settings.angularUnitFormat = afmt;
        idx += 2;
        continue;
      }
      if (p.value === '$AUPREC' && nextPair && nextPair.code === 70) {
        const apr = parseInt(nextPair.value, 10);
        if (Number.isFinite(apr) && apr >= 0 && apr <= 8) doc.settings.angularPrecision = apr;
        idx += 2;
        continue;
      }
      if (p.value === '$MEASUREMENT' && nextPair && nextPair.code === 70) {
        const meas = parseInt(nextPair.value, 10);
        doc.settings.measurementSystem = meas === 0 ? 'imperial' : 'metric';
        idx += 2;
        continue;
      }
      if (p.value === '$LTSCALE' && nextPair && nextPair.code === 40) {
        const lts = parseFloat(nextPair.value);
        if (Number.isFinite(lts) && lts > 0) doc.settings.ltscale = lts;
        idx += 2;
        continue;
      }
    }

    if (section === 'TABLES') {
      if (p.code === 0 && p.value === 'TABLE') {
        tableType = pairs[idx + 1]?.code === 2 ? pairs[idx + 1].value : '';
        idx += 2;
        continue;
      }
      if (tableType === 'LTYPE' && p.code === 0 && p.value === 'LTYPE') {
        idx++;
        let ltName = '';
        const pattern: number[] = [];
        while (idx < pairs.length && pairs[idx].code !== 0) {
          if (pairs[idx].code === 2) ltName = pairs[idx].value.trim();
          if (pairs[idx].code === 49) {
            const seg = parseFloat(pairs[idx].value);
            if (Number.isFinite(seg)) pattern.push(seg);
          }
          idx++;
        }
        if (ltName && pattern.length > 0) {
          if (!doc.linetypes) doc.linetypes = {};
          doc.linetypes[ltName.toUpperCase()] = pattern;
        }
        continue;
      }
      if (tableType === 'LAYER' && p.code === 0 && p.value === 'LAYER') {
        idx++;
        let name = '0';
        let colorNum = 7;
        let lt = 'Continuous';
        let flags = 0;
        let plotFlag = 1;
        while (idx < pairs.length && pairs[idx].code !== 0) {
          if (pairs[idx].code === 2) name = pairs[idx].value;
          if (pairs[idx].code === 62) colorNum = parseInt(pairs[idx].value, 10);
          if (pairs[idx].code === 6) lt = pairs[idx].value;
          if (pairs[idx].code === 70) flags = parseInt(pairs[idx].value, 10);
          if (pairs[idx].code === 290) plotFlag = parseInt(pairs[idx].value, 10);
          idx++;
        }
        const layer = ensureLayer(name);
        layer.color = aciToHex(colorNum);
        layer.visible = colorNum >= 0;
        layer.frozen = (flags & 1) === 1;
        layer.locked = (flags & 4) === 4;
        layer.plot = plotFlag !== 0;
        const cleanLt = lt.trim();
        layer.rawLinetype = cleanLt;
        layer.linetype = normalizeLinetype(cleanLt, doc.linetypes?.[cleanLt.toUpperCase()]);
        importedLayers++;
        continue;
      }
      if (tableType === 'STYLE' && p.code === 0 && p.value === 'STYLE') {
        idx++;
        let tsName = '';
        let tsFont = 'Arial';
        let tsHeight = 0;
        let tsWidth = 1;
        let tsOblique = 0;
        let tsFlags = 0;
        let tsGenFlags = 0;
        while (idx < pairs.length && pairs[idx].code !== 0) {
          if (pairs[idx].code === 2) tsName = pairs[idx].value.trim();
          if (pairs[idx].code === 3) tsFont = pairs[idx].value.trim() || tsFont;
          if (pairs[idx].code === 40) tsHeight = parseFloat(pairs[idx].value) || 0;
          if (pairs[idx].code === 41) tsWidth = parseFloat(pairs[idx].value) || 1;
          if (pairs[idx].code === 50) tsOblique = parseFloat(pairs[idx].value) || 0;
          if (pairs[idx].code === 70) tsFlags = parseInt(pairs[idx].value, 10) || 0;
          if (pairs[idx].code === 71) tsGenFlags = parseInt(pairs[idx].value, 10) || 0;
          idx++;
        }
        if (tsName && !doc.textStyles.some((ts) => ts.name.toLowerCase() === tsName.toLowerCase())) {
          doc.textStyles.push({
            id: createId('txtstyle'),
            name: tsName,
            fontFamily: tsFont,
            height: Math.max(0, tsHeight),
            widthFactor: Math.max(0.2, tsWidth),
            obliqueAngle: tsOblique,
            backwards: (tsGenFlags & 2) === 2,
            upsideDown: (tsGenFlags & 4) === 4,
            vertical: (tsFlags & 4) === 4,
          });
        }
        continue;
      }
    }

    if (section === 'BLOCKS' && p.code === 0 && p.value === 'BLOCK') {
      idx++;
      let blkName = '';
      let bx = 0;
      let by = 0;
      while (idx < pairs.length && pairs[idx].code !== 0) {
        if (pairs[idx].code === 2) blkName = pairs[idx].value;
        if (pairs[idx].code === 10) bx = parseFloat(pairs[idx].value) || 0;
        if (pairs[idx].code === 20) by = parseFloat(pairs[idx].value) || 0;
        idx++;
      }
      const blkEnts: CadEntity[] = [];
      const blkAttrs: BlockAttributeDef[] = [];
      while (idx < pairs.length && !(pairs[idx].code === 0 && pairs[idx].value === 'ENDBLK')) {
        if (pairs[idx].code === 0) {
          const res = readEntityBlock(pairs[idx].value, idx + 1);
          if (res.entity) {
            if (res.entity.type === 'attdef') {
              blkAttrs.push({
                tag: res.entity.tag,
                prompt: res.entity.prompt,
                defaultValue: res.entity.defaultValue,
                position: res.entity.position,
                height: res.entity.height,
                rotation: res.entity.rotation,
                align: res.entity.align,
                invisible: res.entity.invisible,
                constant: res.entity.constant,
                preset: res.entity.preset,
                lockPosition: res.entity.lockPosition,
                styleId: res.entity.styleId,
              });
            } else {
              blkEnts.push(res.entity);
            }
          }
          idx = res.nextIdx;
        } else {
          idx++;
        }
      }
      if (blkName && !blkName.startsWith('*')) {
        const dxfUnit = doc.settings.units;
        const blk: BlockDefinition = {
          name: blkName,
          basePoint: { x: bx, y: by },
          entities: blkEnts,
          ...(dxfUnit
            ? {
                unit: dxfUnit,
                unitSystem: unitNameToBlockSystem(dxfUnit),
                insunits: unitNameToInsunits(dxfUnit),
              }
            : {}),
          ...(blkAttrs.length > 0 ? { attributes: blkAttrs } : {}),
        };
        doc.blocks[blkName] = blk;
        importedBlocks++;
      }
      idx++;
      continue;
    }

    if (section === 'ENTITIES' && p.code === 0) {
      if (p.value === 'ATTRIB' && lastInsertedBlockRef) {
        idx++;
        let tag = '';
        let val = '';
        let attrFlags = 0;
        while (idx < pairs.length && pairs[idx].code !== 0) {
          if (pairs[idx].code === 2) tag = pairs[idx].value.trim();
          if (pairs[idx].code === 1) val = cleanAutoCadText(pairs[idx].value);
          if (pairs[idx].code === 70) attrFlags = parseInt(pairs[idx].value, 10) || 0;
          idx++;
        }
        if (tag) {
          lastInsertedBlockRef.attributes = {
            ...(lastInsertedBlockRef.attributes || {}),
            [tag]: val,
          };
          lastInsertedBlockRef.attributeMeta = {
            ...(lastInsertedBlockRef.attributeMeta || {}),
            [tag]: { visible: (attrFlags & 1) !== 1 },
          };
        }
        continue;
      }
      if (p.value === 'SEQEND') {
        lastInsertedBlockRef = null;
        idx++;
        continue;
      }
      if (p.value === 'POLYLINE') {
        // Legacy DXF POLYLINE + VERTEX sequence
        idx++;
        let layerName = '0';
        let flags = 0;
        while (idx < pairs.length && pairs[idx].code !== 0) {
          if (pairs[idx].code === 8) layerName = pairs[idx].value;
          if (pairs[idx].code === 70) flags = parseInt(pairs[idx].value, 10);
          idx++;
        }
        const verts: Array<{ x: number; y: number; bulge?: number }> = [];
        while (idx < pairs.length && !(pairs[idx].code === 0 && pairs[idx].value === 'SEQEND')) {
          if (pairs[idx].code === 0 && pairs[idx].value === 'VERTEX') {
            idx++;
            let vx = 0,
              vy = 0,
              bulge = 0;
            while (idx < pairs.length && pairs[idx].code !== 0) {
              if (pairs[idx].code === 10) vx = parseFloat(pairs[idx].value) || 0;
              if (pairs[idx].code === 20) vy = parseFloat(pairs[idx].value) || 0;
              if (pairs[idx].code === 42) bulge = parseFloat(pairs[idx].value) || 0;
              idx++;
            }
            verts.push({ x: vx, y: vy, bulge });
          } else {
            idx++;
          }
        }
        const layer = ensureLayer(layerName);
        const closed = (flags & 1) === 1;
        const pts = tessellateBulgePolyline(verts, closed);
        if (pts.length >= 2) {
          doc.entities.push({
            id: createId('pline'),
            type: 'polyline',
            layerId: layer.id,
            color: 'BYLAYER',
            linetype: 'BYLAYER',
            lineweight: -1,
            transparency: 0,
            points: pts,
            closed,
          });
        }
        lastInsertedBlockRef = null;
        idx++;
        continue;
      }

      pendingLeaderBranch = null;
      pendingLeaderText = null;
      const res = readEntityBlock(p.value, idx + 1);
      const capturedBranch = pendingLeaderBranch as { branchOf: string; points: Point2D[] } | null;
      const capturedText = pendingLeaderText as { textOf: string; text: string; height: number } | null;
      if (capturedBranch) {
        const owner = leaderGroupMap.get(capturedBranch.branchOf);
        if (owner && capturedBranch.points.length >= 2) {
          owner.isMulti = true;
          owner.branches = [...(owner.branches || []), capturedBranch.points];
        }
        pendingLeaderBranch = null;
      } else if (capturedText) {
        const owner = leaderGroupMap.get(capturedText.textOf);
        if (owner) {
          owner.text = capturedText.text;
          if (!owner.textHeight) owner.textHeight = capturedText.height;
        }
        pendingLeaderText = null;
      } else if (res.entity) {
        doc.entities.push(res.entity);
        lastInsertedBlockRef = res.entity.type === 'blockref' ? res.entity : null;
      } else if (p.value !== 'ATTRIB') {
        lastInsertedBlockRef = null;
      }
      idx = res.nextIdx;
      continue;
    }

    idx++;
  }

  if (Object.keys(skippedTypes).length > 0) {
    warnings.push(
      `Some DXF entity types are not directly editable and were flagged: ${Object.entries(skippedTypes)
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
  };
}
