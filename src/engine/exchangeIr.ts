/**
 * CAD Master — Canonical Intermediate Representation (IR) for DXF & LandXML
 * Pure TypeScript module — zero DOMParser / React / browser / Android dependencies.
 * Runs identically in Node (GitHub Actions CI), Windows (Electron), Web, and Android.
 */

import { createId } from './math';
import type { CorridorProjectModel } from './cad-master-geometry';
import type {
  AlignmentPiNode,
  CivilDesignProfile,
  CivilEventLogEntry,
  CogoPointEntry,
  DrawingDocument,
  HorizontalAlignmentData,
} from './types';

export type ImportSourceFormat = 'dxf' | 'landxml';

export interface ExchangeWarning {
  code: string;
  message: string;
  ref?: string;
}

export interface ExchangeBaseOrigin {
  x: number; // Easting offset (m)
  y: number; // Northing offset (m)
  z?: number; // Elevation offset (m)
}

export interface ImportedSurfacePoint {
  id: string;
  pointNumber?: string;
  x: number; // Easting
  y: number; // Northing
  z: number; // Elevation
  code?: string; // e.g., "RAIL_CL", "EG", "SHLD"
  layer?: string;
}

export interface ImportedCoordGeomElement {
  kind: 'LINE' | 'CURVE' | 'SPIRAL';
  start: { x: number; y: number };
  end: { x: number; y: number };
  radiusM?: number; // CURVE
  clockwise?: boolean; // CURVE / SPIRAL
  lengthM?: number; // SPIRAL or CURVE
  radiusStartM?: number; // SPIRAL (Infinity / INF -> undefined)
  radiusEndM?: number; // SPIRAL (Infinity / INF -> undefined)
  pi?: { x: number; y: number };
}

export interface ImportedAlignment {
  name: string;
  staStart: number;
  coordGeom: ImportedCoordGeomElement[];
  sourceLayer?: string;
}

export interface ImportedProfilePVI {
  station: number;
  elevationM: number;
  curveLengthM?: number;
  curveKind?: 'NONE' | 'PARABOLIC' | 'CIRCULAR';
}

export interface ImportedProfile {
  name: string;
  alignmentName?: string;
  kind: 'EXISTING_GROUND' | 'DESIGN_PROFILE';
  pvis: ImportedProfilePVI[];
}

export interface ExchangeBundle {
  format: ImportSourceFormat;
  units: { linear: 'meter' | 'foot'; angular: 'decimal degrees' | 'radians' };
  crsCode?: string;
  /** Optional subtracted UTM/BTM origin applied when coordinates exceed precision threshold. */
  baseOrigin?: ExchangeBaseOrigin;
  surfacePoints: ImportedSurfacePoint[];
  alignments: ImportedAlignment[];
  profiles: ImportedProfile[];
  warnings: ExchangeWarning[];
}

export interface ExchangeImportOptions {
  /** Swap Easting (X) and Northing (Y) when survey/LandXML files store reversed order. */
  swapEN?: boolean;
  /** Automatically subtract base origin when coordinates exceed LARGE_COORD_THRESHOLD_M. */
  autoBaseOrigin?: boolean;
  /** Explicit base origin to subtract on import (overrides autoBaseOrigin). */
  baseOrigin?: ExchangeBaseOrigin;
  /** Custom threshold in meters for auto large-coordinate detection (default: 10000). */
  largeCoordThresholdM?: number;
}

export interface ExchangeExportOptions {
  /** Restore baseOrigin offset when writing coordinates back out. Defaults to true if bundle.baseOrigin is set. */
  restoreBaseOrigin?: boolean;
  /** Write LandXML CgPoint coordinates as N E Z (true, LandXML standard) or E N Z (false). */
  landXmlNorthingFirst?: boolean;
  /** Vertical exaggeration applied to Profile View geometry when exporting DXF (default: 10). */
  profileVerticalExaggeration?: number;
  /** Optional X/Y origin in DXF modelspace where Profile View entities are placed. */
  profileViewOrigin?: { x: number; y: number };
}

export interface DxfEntityRecord {
  type: 'POINT' | 'LINE' | 'LWPOLYLINE' | 'ARC' | 'TEXT';
  layer: string;
  data: Record<string, unknown>;
}

export interface DxfLayerMap {
  points: string;
  align: string;
  profile: string;
}

export const DEFAULT_DXF_LAYERS: DxfLayerMap = {
  points: 'C-SURVEY-PT',
  align: 'C-ALIGN-CL',
  profile: 'C-PROF-FG',
};

const DEFAULT_LARGE_COORD_THRESHOLD_M = 10_000;

// ============================================================================
// Pure XML Mini-Parser (Zero DOMParser dependency — safe for Node & Android)
// ============================================================================

interface XmlNode {
  tag: string;
  attrs: Record<string, string>;
  children: XmlNode[];
  text: string;
}

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function parseXmlAttributes(attrChunk: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRe = /([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m: RegExpExecArray | null;
  while ((m = attrRe.exec(attrChunk)) !== null) {
    const key = m[1].includes(':') ? m[1].split(':').pop() || m[1] : m[1];
    attrs[key] = decodeXmlEntities(m[2] ?? m[3] ?? '');
  }
  return attrs;
}

function parseXmlTree(xmlText: string): { root: XmlNode | null; errors: string[] } {
  const errors: string[] = [];
  const cleaned = xmlText
    .replace(/^\uFEFF/, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\?[\s\S]*?\?>/g, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '');

  const stack: XmlNode[] = [];
  let root: XmlNode | null = null;
  const tokenRe = /<(\/?)([A-Za-z_][\w:.-]*)([^>]*?)(\/?)>/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRe.exec(cleaned)) !== null) {
    const textBetween = cleaned.slice(lastIndex, match.index);
    if (textBetween && stack.length > 0) {
      const stripped = decodeXmlEntities(textBetween).trim();
      if (stripped) {
        const cur = stack[stack.length - 1];
        cur.text = cur.text ? `${cur.text} ${stripped}` : stripped;
      }
    }
    lastIndex = tokenRe.lastIndex;

    const isClosing = match[1] === '/';
    const rawTag = match[2];
    const tag = rawTag.includes(':') ? rawTag.split(':').pop() || rawTag : rawTag;
    const attrStr = match[3] || '';
    const isSelfClosing = match[4] === '/';

    if (isClosing) {
      if (stack.length === 0) {
        errors.push(`Unexpected closing tag </${tag}>`);
        continue;
      }
      const idx = (() => {
        for (let i = stack.length - 1; i >= 0; i--) {
          if (stack[i].tag === tag) return i;
        }
        return -1;
      })();
      if (idx === -1) {
        errors.push(`Mismatched closing tag </${tag}>`);
        continue;
      }
      if (idx < stack.length - 1) {
        errors.push(`Implicitly closed unclosed tag <${stack[stack.length - 1].tag}> before </${tag}>`);
      }
      stack.length = idx;
      continue;
    }

    const node: XmlNode = {
      tag,
      attrs: parseXmlAttributes(attrStr),
      children: [],
      text: '',
    };

    if (stack.length > 0) {
      stack[stack.length - 1].children.push(node);
    } else if (!root) {
      root = node;
    }

    if (!isSelfClosing) {
      stack.push(node);
    }
  }

  return { root, errors };
}

function findDirectChildren(node: XmlNode | null, tag: string): XmlNode[] {
  if (!node) return [];
  const lower = tag.toLowerCase();
  return node.children.filter((c) => c.tag.toLowerCase() === lower);
}

function findFirstChild(node: XmlNode | null, tag: string): XmlNode | null {
  return findDirectChildren(node, tag)[0] || null;
}

function findDescendants(node: XmlNode | null, tag: string): XmlNode[] {
  if (!node) return [];
  const lower = tag.toLowerCase();
  const out: XmlNode[] = [];
  const visit = (cur: XmlNode) => {
    for (const ch of cur.children) {
      if (ch.tag.toLowerCase() === lower) out.push(ch);
      visit(ch);
    }
  };
  visit(node);
  return out;
}

// ============================================================================
// Safeguards: Base Origin Offset (Large UTM/BTM Coordinates)
// ============================================================================

export function computeSuggestedBaseOrigin(
  bundle: Pick<ExchangeBundle, 'surfacePoints' | 'alignments'>,
  thresholdM = DEFAULT_LARGE_COORD_THRESHOLD_M
): ExchangeBaseOrigin | undefined {
  let sumX = 0;
  let sumY = 0;
  let count = 0;
  let hasLarge = false;

  const inspect = (x: number, y: number) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (Math.abs(x) > thresholdM || Math.abs(y) > thresholdM) {
      hasLarge = true;
    }
    sumX += x;
    sumY += y;
    count++;
  };

  for (const pt of bundle.surfacePoints) inspect(pt.x, pt.y);
  for (const aln of bundle.alignments) {
    for (const seg of aln.coordGeom) {
      inspect(seg.start.x, seg.start.y);
      inspect(seg.end.x, seg.end.y);
    }
  }

  if (!hasLarge || count === 0) return undefined;
  return {
    x: Math.round((sumX / count) * 100) / 100,
    y: Math.round((sumY / count) * 100) / 100,
    z: 0,
  };
}

export function applyBaseOriginOffset(
  bundle: ExchangeBundle,
  origin: ExchangeBaseOrigin
): ExchangeBundle {
  const ox = origin.x;
  const oy = origin.y;
  const oz = origin.z ?? 0;

  return {
    ...bundle,
    baseOrigin: { x: ox, y: oy, z: oz },
    surfacePoints: bundle.surfacePoints.map((pt) => ({
      ...pt,
      x: pt.x - ox,
      y: pt.y - oy,
      z: pt.z - oz,
    })),
    alignments: bundle.alignments.map((aln) => ({
      ...aln,
      coordGeom: aln.coordGeom.map((seg) => ({
        ...seg,
        start: { x: seg.start.x - ox, y: seg.start.y - oy },
        end: { x: seg.end.x - ox, y: seg.end.y - oy },
        pi: seg.pi ? { x: seg.pi.x - ox, y: seg.pi.y - oy } : undefined,
      })),
    })),
  };
}

export function restoreBaseOriginOffset(bundle: ExchangeBundle): ExchangeBundle {
  if (!bundle.baseOrigin) return bundle;
  const ox = bundle.baseOrigin.x;
  const oy = bundle.baseOrigin.y;
  const oz = bundle.baseOrigin.z ?? 0;

  return {
    ...bundle,
    baseOrigin: undefined,
    surfacePoints: bundle.surfacePoints.map((pt) => ({
      ...pt,
      x: pt.x + ox,
      y: pt.y + oy,
      z: pt.z + oz,
    })),
    alignments: bundle.alignments.map((aln) => ({
      ...aln,
      coordGeom: aln.coordGeom.map((seg) => ({
        ...seg,
        start: { x: seg.start.x + ox, y: seg.start.y + oy },
        end: { x: seg.end.x + ox, y: seg.end.y + oy },
        pi: seg.pi ? { x: seg.pi.x + ox, y: seg.pi.y + oy } : undefined,
      })),
    })),
  };
}

function parsePair(text: string, swapEN: boolean): { x: number; y: number } | null {
  const nums = text.trim().split(/[\s,]+/).map(Number);
  if (nums.length < 2 || !Number.isFinite(nums[0]) || !Number.isFinite(nums[1])) {
    return null;
  }
  // LandXML standard is Northing Easting; swapEN flips to Easting Northing
  return swapEN
    ? { x: nums[0], y: nums[1] }
    : { x: nums[1], y: nums[0] };
}

function parseOptionalRadius(raw?: string): number | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim().toUpperCase();
  if (trimmed === 'INF' || trimmed === 'INFINITY' || trimmed === '') return undefined;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : undefined;
}

function fmtNum(n: number, decimals = 4): string {
  if (!Number.isFinite(n)) return '0';
  const rounded = Number(n.toFixed(decimals));
  return String(rounded);
}

// ============================================================================
// 1. LandXML 1.2 Parser & Exporter (Pure — No DOMParser)
// ============================================================================

export function parseLandXmlToBundle(
  xmlText: string,
  options: ExchangeImportOptions = {}
): ExchangeBundle {
  const swapEN = Boolean(options.swapEN);
  const warnings: ExchangeWarning[] = [];
  const { root, errors } = parseXmlTree(xmlText);

  for (const err of errors) {
    warnings.push({ code: 'XML_SYNTAX', message: err });
  }

  if (!root) {
    warnings.push({ code: 'EMPTY_XML', message: 'No valid XML root element found.' });
    return {
      format: 'landxml',
      units: { linear: 'meter', angular: 'decimal degrees' },
      surfacePoints: [],
      alignments: [],
      profiles: [],
      warnings,
    };
  }

  const unitsNode = findFirstChild(root, 'Units');
  const metricNode = findFirstChild(unitsNode, 'Metric');
  const imperialNode = findFirstChild(unitsNode, 'Imperial');
  const unitEl = metricNode || imperialNode;
  const linearUnitRaw = unitEl?.attrs.linearUnit?.toLowerCase() || '';
  const linearUnit: 'meter' | 'foot' =
    imperialNode && !metricNode
      ? 'foot'
      : linearUnitRaw.includes('foot') || linearUnitRaw.includes('ft')
        ? 'foot'
        : 'meter';
  const angularRaw = unitEl?.attrs.angularUnit?.toLowerCase() || '';
  const angularUnit: 'decimal degrees' | 'radians' = angularRaw.includes('rad')
    ? 'radians'
    : 'decimal degrees';

  const crsNode = findFirstChild(root, 'CoordinateSystem');
  const crsCode =
    crsNode?.attrs.epsgCode
      ? `EPSG:${crsNode.attrs.epsgCode.replace(/^EPSG:/i, '')}`
      : crsNode?.attrs.name || undefined;

  // CgPoints (default LandXML order: N E Z; swapEN flips to E N Z)
  const surfacePoints: ImportedSurfacePoint[] = [];
  const cgPointsNodes = findDescendants(root, 'CgPoint');
  cgPointsNodes.forEach((el, idx) => {
    const parts = el.text.trim().split(/[\s,]+/).map(Number);
    if (parts.length < 2 || !Number.isFinite(parts[0]) || !Number.isFinite(parts[1])) {
      warnings.push({
        code: 'INVALID_CGPOINT',
        message: `Skipped malformed CgPoint #${el.attrs.name ?? idx + 1}.`,
        ref: el.attrs.name ?? `pt_${idx + 1}`,
      });
      return;
    }
    const z = parts.length >= 3 && Number.isFinite(parts[2]) ? parts[2] : 0;
    const x = swapEN ? parts[0] : parts[1];
    const y = swapEN ? parts[1] : parts[0];
    surfacePoints.push({
      id: `pt_${surfacePoints.length + 1}`,
      pointNumber: el.attrs.name ?? `${idx + 1}`,
      x,
      y,
      z,
      code: el.attrs.code || undefined,
    });
  });

  // Alignments & Vertical Profiles
  const alignments: ImportedAlignment[] = [];
  const profiles: ImportedProfile[] = [];
  const alignmentNodes = findDescendants(root, 'Alignment');

  for (const alnEl of alignmentNodes) {
    const name = alnEl.attrs.name || `Alignment_${alignments.length + 1}`;
    const staStartRaw = Number(alnEl.attrs.staStart ?? '0');
    const staStart = Number.isFinite(staStartRaw) ? staStartRaw : 0;
    const coordGeomNode = findFirstChild(alnEl, 'CoordGeom');
    const coordGeom: ImportedCoordGeomElement[] = [];

    if (coordGeomNode) {
      coordGeomNode.children.forEach((seg, segIdx) => {
        const tag = seg.tag;
        const startEl = findFirstChild(seg, 'Start');
        const endEl = findFirstChild(seg, 'End');
        const start = startEl ? parsePair(startEl.text, swapEN) : null;
        const end = endEl ? parsePair(endEl.text, swapEN) : null;

        if (!start || !end) {
          warnings.push({
            code: 'INVALID_COORDGEOM',
            message: `Skipped ${tag} segment #${segIdx + 1} in "${name}" (missing/invalid Start or End).`,
            ref: name,
          });
          return;
        }

        const piEl = findFirstChild(seg, 'PI');
        const pi = piEl ? parsePair(piEl.text, swapEN) ?? undefined : undefined;

        if (tag === 'Line') {
          coordGeom.push({ kind: 'LINE', start, end, lengthM: Number(seg.attrs.length) || undefined });
        } else if (tag === 'Curve') {
          const radiusM = Number(seg.attrs.radius ?? '0');
          if (!Number.isFinite(radiusM) || radiusM <= 0) {
            warnings.push({
              code: 'INVALID_CURVE_RADIUS',
              message: `Curve segment #${segIdx + 1} in "${name}" has invalid radius; imported with radiusM=0.`,
              ref: name,
            });
          }
          coordGeom.push({
            kind: 'CURVE',
            start,
            end,
            radiusM: Number.isFinite(radiusM) ? radiusM : 0,
            clockwise: seg.attrs.rot?.toLowerCase() === 'cw',
            lengthM: Number.isFinite(Number(seg.attrs.length)) ? Number(seg.attrs.length) : undefined,
            pi,
          });
        } else if (tag === 'Spiral') {
          const lengthM = Number(seg.attrs.length ?? '0');
          coordGeom.push({
            kind: 'SPIRAL',
            start,
            end,
            lengthM: Number.isFinite(lengthM) ? lengthM : 0,
            clockwise: seg.attrs.rot?.toLowerCase() === 'cw',
            radiusStartM: parseOptionalRadius(seg.attrs.radiusStart),
            radiusEndM: parseOptionalRadius(seg.attrs.radiusEnd),
            pi,
          });
        } else {
          warnings.push({
            code: 'UNSUPPORTED_COORDGEOM',
            message: `Ignored unsupported CoordGeom element <${tag}> in "${name}".`,
            ref: name,
          });
        }
      });
    }

    alignments.push({ name, staStart, coordGeom });

    // Profiles inside Alignment
    const profileContainers = findDirectChildren(alnEl, 'Profile');
    for (const profContainer of profileContainers) {
      const profAlignNodes = [
        ...findDirectChildren(profContainer, 'ProfAlign'),
        ...findDirectChildren(profContainer, 'ProfSurf'),
      ];
      for (const profEl of profAlignNodes) {
        const isEg = profEl.tag === 'ProfSurf';
        const pvis: ImportedProfilePVI[] = [];
        for (const child of profEl.children) {
          if (child.tag === 'PVI') {
            const pair = child.text.trim().split(/[\s,]+/).map(Number);
            if (pair.length < 2 || !Number.isFinite(pair[0]) || !Number.isFinite(pair[1])) {
              warnings.push({
                code: 'INVALID_PVI',
                message: `Skipped malformed PVI in profile "${profEl.attrs.name || 'Profile'}".`,
                ref: name,
              });
              continue;
            }
            pvis.push({
              station: pair[0],
              elevationM: pair[1],
              curveKind: 'NONE',
            });
          } else if (child.tag === 'ParaCurve' && pvis.length > 0) {
            const nums = child.text.trim().split(/[\s,]+/).map(Number);
            const lenAttr = Number(child.attrs.length ?? '0');
            if (nums.length >= 2 && Number.isFinite(nums[0]) && Number.isFinite(nums[1])) {
              pvis.push({
                station: nums[0],
                elevationM: nums[1],
                curveKind: 'PARABOLIC',
                curveLengthM: Number.isFinite(lenAttr) ? lenAttr : 0,
              });
            } else {
              const prev = pvis[pvis.length - 1];
              prev.curveKind = 'PARABOLIC';
              prev.curveLengthM = Number.isFinite(lenAttr) ? lenAttr : 0;
            }
          } else if (child.tag === 'CircCurve' && pvis.length > 0) {
            const lenAttr = Number(child.attrs.length ?? child.attrs.radius ?? '0');
            const prev = pvis[pvis.length - 1];
            prev.curveKind = 'CIRCULAR';
            prev.curveLengthM = Number.isFinite(lenAttr) ? lenAttr : 0;
          }
        }
        profiles.push({
          name: profEl.attrs.name || `${name}_${isEg ? 'EG' : 'FG'}`,
          alignmentName: name,
          kind: isEg ? 'EXISTING_GROUND' : 'DESIGN_PROFILE',
          pvis,
        });
      }
    }
  }

  if (alignments.length === 0) {
    warnings.push({ code: 'NO_ALIGNMENTS', message: 'No Alignment elements found in LandXML.' });
  }

  let bundle: ExchangeBundle = {
    format: 'landxml',
    units: { linear: linearUnit, angular: angularUnit },
    crsCode,
    surfacePoints,
    alignments,
    profiles,
    warnings,
  };

  const origin =
    options.baseOrigin ??
    (options.autoBaseOrigin
      ? computeSuggestedBaseOrigin(bundle, options.largeCoordThresholdM)
      : undefined);

  if (origin) {
    bundle = applyBaseOriginOffset(bundle, origin);
  }

  return bundle;
}

export function exportBundleToLandXml(
  rawBundle: ExchangeBundle,
  options: ExchangeExportOptions = {}
): string {
  const restore = options.restoreBaseOrigin !== false;
  const northingFirst = options.landXmlNorthingFirst !== false;
  const bundle = restore ? restoreBaseOriginOffset(rawBundle) : rawBundle;

  const isFoot = bundle.units.linear === 'foot';
  const unitTag = isFoot
    ? `<Imperial linearUnit="foot" angularUnit="${escapeXml(bundle.units.angular)}" />`
    : `<Metric linearUnit="meter" angularUnit="${escapeXml(bundle.units.angular)}" />`;

  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<LandXML version="1.2" xmlns="http://www.landxml.org/schema/LandXML-1.2">',
    `  <Units>${unitTag}</Units>`,
  ];

  if (bundle.crsCode) {
    lines.push(`  <CoordinateSystem name="${escapeXml(bundle.crsCode)}" epsgCode="${escapeXml(bundle.crsCode)}" />`);
  }

  if (bundle.surfacePoints.length > 0) {
    lines.push('  <CgPoints>');
    for (const pt of bundle.surfacePoints) {
      const codeAttr = pt.code ? ` code="${escapeXml(pt.code)}"` : '';
      const coordText = northingFirst
        ? `${fmtNum(pt.y)} ${fmtNum(pt.x)} ${fmtNum(pt.z)}`
        : `${fmtNum(pt.x)} ${fmtNum(pt.y)} ${fmtNum(pt.z)}`;
      lines.push(`    <CgPoint name="${escapeXml(pt.pointNumber || pt.id)}"${codeAttr}>${coordText}</CgPoint>`);
    }
    lines.push('  </CgPoints>');
  }

  if (bundle.alignments.length > 0) {
    lines.push('  <Alignments>');
    for (const aln of bundle.alignments) {
      const totalLen = aln.coordGeom.reduce(
        (acc, s) => acc + (s.lengthM ?? Math.hypot(s.end.x - s.start.x, s.end.y - s.start.y)),
        0
      );
      lines.push(
        `    <Alignment name="${escapeXml(aln.name)}" staStart="${fmtNum(aln.staStart)}" length="${fmtNum(totalLen)}">`
      );
      lines.push('      <CoordGeom>');
      for (const seg of aln.coordGeom) {
        const sTxt = northingFirst
          ? `${fmtNum(seg.start.y)} ${fmtNum(seg.start.x)}`
          : `${fmtNum(seg.start.x)} ${fmtNum(seg.start.y)}`;
        const eTxt = northingFirst
          ? `${fmtNum(seg.end.y)} ${fmtNum(seg.end.x)}`
          : `${fmtNum(seg.end.x)} ${fmtNum(seg.end.y)}`;
        const piTxt = seg.pi
          ? northingFirst
            ? `${fmtNum(seg.pi.y)} ${fmtNum(seg.pi.x)}`
            : `${fmtNum(seg.pi.x)} ${fmtNum(seg.pi.y)}`
          : null;

        if (seg.kind === 'LINE') {
          const len = seg.lengthM ?? Math.hypot(seg.end.x - seg.start.x, seg.end.y - seg.start.y);
          lines.push(`        <Line length="${fmtNum(len)}"><Start>${sTxt}</Start><End>${eTxt}</End></Line>`);
        } else if (seg.kind === 'CURVE') {
          const rot = seg.clockwise ? 'cw' : 'ccw';
          const lenAttr = seg.lengthM !== undefined ? ` length="${fmtNum(seg.lengthM)}"` : '';
          lines.push(
            `        <Curve rot="${rot}" radius="${fmtNum(seg.radiusM ?? 0)}"${lenAttr}><Start>${sTxt}</Start>${piTxt ? `<PI>${piTxt}</PI>` : ''}<End>${eTxt}</End></Curve>`
          );
        } else if (seg.kind === 'SPIRAL') {
          const rot = seg.clockwise ? 'cw' : 'ccw';
          const rStart = seg.radiusStartM !== undefined ? fmtNum(seg.radiusStartM) : 'INF';
          const rEnd = seg.radiusEndM !== undefined ? fmtNum(seg.radiusEndM) : 'INF';
          lines.push(
            `        <Spiral rot="${rot}" length="${fmtNum(seg.lengthM ?? 0)}" radiusStart="${rStart}" radiusEnd="${rEnd}" spiType="clothoid"><Start>${sTxt}</Start>${piTxt ? `<PI>${piTxt}</PI>` : ''}<End>${eTxt}</End></Spiral>`
          );
        }
      }
      lines.push('      </CoordGeom>');

      const matchingProfiles = bundle.profiles.filter((p) => !p.alignmentName || p.alignmentName === aln.name);
      if (matchingProfiles.length > 0) {
        lines.push('      <Profile>');
        for (const prof of matchingProfiles) {
          const tag = prof.kind === 'EXISTING_GROUND' ? 'ProfSurf' : 'ProfAlign';
          lines.push(`        <${tag} name="${escapeXml(prof.name)}">`);
          for (const pvi of prof.pvis) {
            lines.push(`          <PVI>${fmtNum(pvi.station)} ${fmtNum(pvi.elevationM)}</PVI>`);
            if (pvi.curveKind === 'PARABOLIC' && (pvi.curveLengthM ?? 0) > 0) {
              lines.push(`          <ParaCurve length="${fmtNum(pvi.curveLengthM!)}" />`);
            } else if (pvi.curveKind === 'CIRCULAR' && (pvi.curveLengthM ?? 0) > 0) {
              lines.push(`          <CircCurve length="${fmtNum(pvi.curveLengthM!)}" />`);
            }
          }
          lines.push(`        </${tag}>`);
        }
        lines.push('      </Profile>');
      }

      lines.push('    </Alignment>');
    }
    lines.push('  </Alignments>');
  }

  lines.push('</LandXML>');
  return lines.join('\n');
}

// ============================================================================
// 2. ASCII DXF Parser & Exporter (Pure — No DOMParser)
// ============================================================================

function bulgeToCurve(
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  bulge: number
): ImportedCoordGeomElement | null {
  const chord = Math.hypot(p2.x - p1.x, p2.y - p1.y);
  if (chord < 1e-9 || Math.abs(bulge) < 1e-9) return null;
  const theta = 4 * Math.atan(Math.abs(bulge));
  const sinHalf = Math.sin(theta / 2);
  if (Math.abs(sinHalf) < 1e-9) return null;
  const radiusM = chord / (2 * sinHalf);
  const lengthM = radiusM * theta;
  return {
    kind: 'CURVE',
    start: p1,
    end: p2,
    radiusM,
    lengthM,
    clockwise: bulge < 0,
  };
}

export function parseAsciiDxfToBundle(
  dxfText: string,
  options: ExchangeImportOptions = {}
): ExchangeBundle {
  const swapEN = Boolean(options.swapEN);
  const warnings: ExchangeWarning[] = [];
  const rawLines = dxfText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');

  const pairs: Array<{ code: number; value: string }> = [];
  for (let i = 0; i + 1 < rawLines.length; i += 2) {
    const code = Number(rawLines[i].trim());
    const value = rawLines[i + 1].trim();
    if (Number.isFinite(code)) {
      pairs.push({ code, value });
    }
  }

  const surfacePoints: ImportedSurfacePoint[] = [];
  const alignments: ImportedAlignment[] = [];
  const looseLineSegsByLayer = new Map<string, ImportedCoordGeomElement[]>();
  const maybeSwap = (x: number, y: number) => (swapEN ? { x: y, y: x } : { x, y });

  let inEntities = false;
  let i = 0;

  while (i < pairs.length) {
    const p = pairs[i];
    if (p.code === 0 && p.value === 'SECTION') {
      const next = pairs[i + 1];
      if (next && next.code === 2 && next.value === 'ENTITIES') {
        inEntities = true;
        i += 2;
        continue;
      }
    }
    if (p.code === 0 && p.value === 'ENDSEC' && inEntities) {
      inEntities = false;
      i++;
      continue;
    }

    if (!inEntities || p.code !== 0) {
      i++;
      continue;
    }

    const entType = p.value.toUpperCase();
    const fields: Array<{ code: number; value: string }> = [];
    let j = i + 1;
    while (j < pairs.length && pairs[j].code !== 0) {
      fields.push(pairs[j]);
      j++;
    }
    i = j;

    const getStr = (code: number) => fields.find((f) => f.code === code)?.value;
    const getNum = (code: number, fallback = 0) => {
      const raw = getStr(code);
      if (raw === undefined) return fallback;
      const n = Number(raw);
      return Number.isFinite(n) ? n : fallback;
    };
    const layer = getStr(8) || '0';

    if (entType === 'POINT') {
      const xRaw = getStr(10);
      const yRaw = getStr(20);
      if (xRaw === undefined || yRaw === undefined) {
        warnings.push({ code: 'DXF_BAD_POINT', message: `Skipped malformed POINT on layer "${layer}".` });
        continue;
      }
      const pt = maybeSwap(getNum(10), getNum(20));
      surfacePoints.push({
        id: `pt_${surfacePoints.length + 1}`,
        pointNumber: `${surfacePoints.length + 1}`,
        x: pt.x,
        y: pt.y,
        z: getNum(30, 0),
        layer,
      });
    } else if (entType === 'LINE') {
      const s = maybeSwap(getNum(10), getNum(20));
      const e = maybeSwap(getNum(11), getNum(21));
      const list = looseLineSegsByLayer.get(layer) || [];
      list.push({
        kind: 'LINE',
        start: s,
        end: e,
        lengthM: Math.hypot(e.x - s.x, e.y - s.y),
      });
      looseLineSegsByLayer.set(layer, list);
    } else if (entType === 'ARC') {
      const c = maybeSwap(getNum(10), getNum(20));
      const r = getNum(40, 0);
      const startDeg = getNum(50, 0);
      const endDeg = getNum(51, 0);
      if (r <= 0) {
        warnings.push({ code: 'DXF_BAD_ARC', message: `Skipped ARC with invalid radius on layer "${layer}".` });
        continue;
      }
      const sRad = (startDeg * Math.PI) / 180;
      const eRad = (endDeg * Math.PI) / 180;
      const sweep = ((endDeg - startDeg + 360) % 360) * (Math.PI / 180);
      const list = looseLineSegsByLayer.get(layer) || [];
      list.push({
        kind: 'CURVE',
        start: { x: c.x + r * Math.cos(sRad), y: c.y + r * Math.sin(sRad) },
        end: { x: c.x + r * Math.cos(eRad), y: c.y + r * Math.sin(eRad) },
        radiusM: r,
        lengthM: r * sweep,
        clockwise: false,
      });
      looseLineSegsByLayer.set(layer, list);
    } else if (entType === 'LWPOLYLINE') {
      const vertices: Array<{ x: number; y: number; bulge: number }> = [];
      let closed = (getNum(70, 0) & 1) === 1;
      for (const f of fields) {
        if (f.code === 10) {
          vertices.push({ x: Number(f.value) || 0, y: 0, bulge: 0 });
        } else if (f.code === 20 && vertices.length > 0) {
          vertices[vertices.length - 1].y = Number(f.value) || 0;
        } else if (f.code === 42 && vertices.length > 0) {
          vertices[vertices.length - 1].bulge = Number(f.value) || 0;
        } else if (f.code === 70) {
          closed = (Number(f.value) & 1) === 1;
        }
      }

      if (vertices.length < 2) {
        warnings.push({ code: 'DXF_SHORT_PLINE', message: `Skipped LWPOLYLINE with < 2 vertices on layer "${layer}".` });
        continue;
      }

      const coordGeom: ImportedCoordGeomElement[] = [];
      const count = closed ? vertices.length : vertices.length - 1;
      for (let k = 0; k < count; k++) {
        const v1 = vertices[k];
        const v2 = vertices[(k + 1) % vertices.length];
        const s = maybeSwap(v1.x, v1.y);
        const e = maybeSwap(v2.x, v2.y);
        if (Math.abs(v1.bulge) > 1e-6) {
          const arcSeg = bulgeToCurve(s, e, v1.bulge);
          if (arcSeg) {
            coordGeom.push(arcSeg);
            continue;
          }
        }
        coordGeom.push({
          kind: 'LINE',
          start: s,
          end: e,
          lengthM: Math.hypot(e.x - s.x, e.y - s.y),
        });
      }

      alignments.push({
        name: `${layer}_PLINE_${alignments.length + 1}`,
        staStart: 0,
        coordGeom,
        sourceLayer: layer,
      });
    } else if (entType === 'TEXT' || entType === 'MTEXT') {
      // Elevation/station text annotation — silently tolerated in IR
      const txt = getStr(1);
      if (txt && /^STA\b/i.test(txt)) {
        // Metadata text recognized
      }
    }
  }

  for (const [layer, segs] of looseLineSegsByLayer.entries()) {
    if (segs.length > 0) {
      alignments.push({
        name: `${layer}_CHAIN`,
        staStart: 0,
        coordGeom: segs,
        sourceLayer: layer,
      });
    }
  }

  if (surfacePoints.length === 0 && alignments.length === 0) {
    warnings.push({ code: 'DXF_EMPTY', message: 'No supported POINT, LINE, ARC, or LWPOLYLINE entities found in DXF.' });
  }

  let bundle: ExchangeBundle = {
    format: 'dxf',
    units: { linear: 'meter', angular: 'decimal degrees' },
    surfacePoints,
    alignments,
    profiles: [],
    warnings,
  };

  const origin =
    options.baseOrigin ??
    (options.autoBaseOrigin
      ? computeSuggestedBaseOrigin(bundle, options.largeCoordThresholdM)
      : undefined);

  if (origin) {
    bundle = applyBaseOriginOffset(bundle, origin);
  }

  return bundle;
}

export function exportBundleToAsciiDxf(
  rawBundle: ExchangeBundle,
  layers: DxfLayerMap = DEFAULT_DXF_LAYERS,
  options: ExchangeExportOptions = {}
): string {
  const restore = options.restoreBaseOrigin !== false;
  const bundle = restore ? restoreBaseOriginOffset(rawBundle) : rawBundle;
  const vEx = options.profileVerticalExaggeration ?? 10;
  const pOrigin = options.profileViewOrigin ?? { x: 0, y: -200 };

  const out: string[] = [
    '0', 'SECTION',
    '2', 'HEADER',
    '9', '$INSUNITS',
    '70', bundle.units.linear === 'foot' ? '2' : '6',
    '0', 'ENDSEC',
    '0', 'SECTION',
    '2', 'ENTITIES',
  ];

  // Surface points
  for (const pt of bundle.surfacePoints) {
    out.push(
      '0', 'POINT',
      '8', pt.layer ?? layers.points,
      '10', fmtNum(pt.x),
      '20', fmtNum(pt.y),
      '30', fmtNum(pt.z)
    );
  }

  // Horizontal alignments (LINE, CURVE with bulge, SPIRAL chord)
  for (const aln of bundle.alignments) {
    const layer = aln.sourceLayer ?? layers.align;
    for (const seg of aln.coordGeom) {
      if (seg.kind === 'LINE' || seg.kind === 'SPIRAL') {
        out.push(
          '0', 'LINE',
          '8', layer,
          '10', fmtNum(seg.start.x),
          '20', fmtNum(seg.start.y),
          '30', '0',
          '11', fmtNum(seg.end.x),
          '21', fmtNum(seg.end.y),
          '31', '0'
        );
      } else if (seg.kind === 'CURVE') {
        const chord = Math.hypot(seg.end.x - seg.start.x, seg.end.y - seg.start.y);
        const r = seg.radiusM ?? 0;
        let bulge = 0;
        if (r > chord * 0.5 && chord > 1e-6) {
          const theta = 2 * Math.asin(Math.min(1, chord / (2 * r)));
          bulge = Math.tan(theta / 4) * (seg.clockwise ? -1 : 1);
        }
        out.push(
          '0', 'LWPOLYLINE',
          '8', layer,
          '90', '2',
          '70', '0',
          '10', fmtNum(seg.start.x),
          '20', fmtNum(seg.start.y),
          '42', fmtNum(bulge, 6),
          '10', fmtNum(seg.end.x),
          '20', fmtNum(seg.end.y)
        );
      }
    }
  }

  // Vertical Profile View geometry (scaled X = station, Y = elevation * vEx)
  bundle.profiles.forEach((prof, pIdx) => {
    const baseY = pOrigin.y - pIdx * 120;
    const pLayer = prof.kind === 'EXISTING_GROUND' ? `${layers.profile}-EG` : layers.profile;
    for (let k = 1; k < prof.pvis.length; k++) {
      const a = prof.pvis[k - 1];
      const b = prof.pvis[k];
      out.push(
        '0', 'LINE',
        '8', pLayer,
        '10', fmtNum(pOrigin.x + a.station),
        '20', fmtNum(baseY + a.elevationM * vEx),
        '30', '0',
        '11', fmtNum(pOrigin.x + b.station),
        '21', fmtNum(baseY + b.elevationM * vEx),
        '31', '0'
      );
    }
  });

  out.push('0', 'ENDSEC', '0', 'EOF');
  return out.join('\n');
}

// ============================================================================
// 3. Bridge Converters: DrawingDocument / CorridorProjectModel <-> ExchangeBundle
// ============================================================================

export function drawingDocToExchangeBundle(
  doc: DrawingDocument,
  format: ImportSourceFormat = 'landxml'
): ExchangeBundle {
  const surfacePoints: ImportedSurfacePoint[] = (doc.cogoPoints || []).map((pt) => ({
    id: pt.id,
    pointNumber: String(pt.pointNumber),
    x: pt.easting,
    y: pt.northing,
    z: pt.elevation,
    code: pt.code,
    layer: DEFAULT_DXF_LAYERS.points,
  }));

  const alignments: ImportedAlignment[] = (doc.civilAlignments || []).map((al) => {
    const coordGeom: ImportedCoordGeomElement[] = [];
    for (let i = 1; i < al.pis.length; i++) {
      const p0 = al.pis[i - 1];
      const p1 = al.pis[i];
      const start = { x: p0.x, y: p0.y };
      const end = { x: p1.x, y: p1.y };
      if (p1.radius > 0) {
        coordGeom.push({
          kind: 'CURVE',
          start,
          end,
          radiusM: p1.radius,
          clockwise: false,
          lengthM: Math.hypot(end.x - start.x, end.y - start.y),
        });
      } else {
        coordGeom.push({
          kind: 'LINE',
          start,
          end,
          lengthM: Math.hypot(end.x - start.x, end.y - start.y),
        });
      }
    }
    return {
      name: al.name,
      staStart: al.startChainage,
      coordGeom,
      sourceLayer: DEFAULT_DXF_LAYERS.align,
    };
  });

  const profiles: ImportedProfile[] = (doc.civilProfiles || []).map((pr) => {
    const aln = (doc.civilAlignments || []).find((a) => a.id === pr.alignmentId);
    return {
      name: pr.name,
      alignmentName: aln?.name,
      kind: 'DESIGN_PROFILE',
      pvis: pr.pvis.map((v) => ({
        station: v.station,
        elevationM: v.elevation,
        curveLengthM: v.curveLength,
        curveKind: v.curveLength > 0 ? 'PARABOLIC' : 'NONE',
      })),
    };
  });

  return {
    format,
    units: {
      linear: doc.settings.units === 'ft' || doc.settings.units === 'in' ? 'foot' : 'meter',
      angular: 'decimal degrees',
    },
    crsCode: doc.settings.civil3dWorld?.coordinateSystem,
    surfacePoints,
    alignments,
    profiles,
    warnings: [],
  };
}

export function corridorProjectToExchangeBundle(
  project: CorridorProjectModel,
  format: ImportSourceFormat = 'landxml'
): ExchangeBundle {
  const alignments: ImportedAlignment[] = project.alignments.map((al) => {
    const coordGeom: ImportedCoordGeomElement[] = [];
    for (let i = 1; i < al.pis.length; i++) {
      const a = al.pis[i - 1];
      const b = al.pis[i];
      if (b.spiral && b.spiral.entryLengthM > 0) {
        coordGeom.push({
          kind: 'SPIRAL',
          start: a.point,
          end: b.point,
          lengthM: b.spiral.entryLengthM,
          clockwise: b.direction === 'RIGHT',
          radiusEndM: b.radiusM > 0 ? b.radiusM : undefined,
          pi: b.point,
        });
      } else if (b.radiusM > 0) {
        coordGeom.push({
          kind: 'CURVE',
          start: a.point,
          end: b.point,
          radiusM: b.radiusM,
          clockwise: b.direction === 'RIGHT',
          lengthM: b.curveLengthM,
          pi: b.point,
        });
      } else {
        coordGeom.push({
          kind: 'LINE',
          start: a.point,
          end: b.point,
          lengthM: Math.hypot(b.point.x - a.point.x, b.point.y - a.point.y),
        });
      }
    }
    return {
      name: al.name,
      staStart: al.startStation,
      coordGeom,
      sourceLayer: DEFAULT_DXF_LAYERS.align,
    };
  });

  const profiles: ImportedProfile[] = project.profiles.map((pr) => {
    const aln = project.alignments.find((a) => a.id === pr.alignmentId);
    return {
      name: pr.name,
      alignmentName: aln?.name,
      kind: pr.kind === 'EXISTING_GROUND' ? 'EXISTING_GROUND' : 'DESIGN_PROFILE',
      pvis: pr.pvis.map((pvi) => ({
        station: pvi.station,
        elevationM: pvi.elevationM,
        curveLengthM: pvi.curveLengthM,
        curveKind:
          pvi.curveType === 'PARABOLIC_SYMMETRIC'
            ? 'PARABOLIC'
            : pvi.curveType === 'CIRCULAR'
              ? 'CIRCULAR'
              : 'NONE',
      })),
    };
  });

  return {
    format,
    units: { linear: 'meter', angular: 'decimal degrees' },
    crsCode: project.alignments[0]?.crsCode,
    surfacePoints: [],
    alignments,
    profiles,
    warnings: [],
  };
}

export function applyExchangeBundleToDoc(
  doc: DrawingDocument,
  bundle: ExchangeBundle
): {
  doc: DrawingDocument;
  importedPoints: number;
  importedAlignments: number;
  importedProfiles: number;
} {
  const existingPts = doc.cogoPoints || [];
  let maxPtNum = existingPts.reduce((m, p) => Math.max(m, p.pointNumber), 0);
  const newPts: CogoPointEntry[] = bundle.surfacePoints.map((pt) => {
    const parsedNum = Number(pt.pointNumber);
    const pointNumber = Number.isFinite(parsedNum) && parsedNum > 0 ? parsedNum : ++maxPtNum;
    maxPtNum = Math.max(maxPtNum, pointNumber);
    return {
      id: createId('pt'),
      pointNumber,
      easting: pt.x,
      northing: pt.y,
      elevation: pt.z,
      code: pt.code || (bundle.format === 'dxf' ? 'DXF' : 'XML'),
    };
  });

  const existingAlns = doc.civilAlignments || [];
  const nameToId = new Map<string, string>(existingAlns.map((a) => [a.name, a.id]));
  const newAlns: HorizontalAlignmentData[] = bundle.alignments.map((aln) => {
    const id = createId('aln');
    nameToId.set(aln.name, id);
    const pis: AlignmentPiNode[] = [];
    aln.coordGeom.forEach((seg, idx) => {
      if (idx === 0) {
        pis.push({ x: seg.start.x, y: seg.start.y, radius: 0, spiralLength: 0 });
      }
      pis.push({
        x: seg.end.x,
        y: seg.end.y,
        radius: seg.kind === 'CURVE' ? seg.radiusM ?? 0 : 0,
        spiralLength: seg.kind === 'SPIRAL' ? seg.lengthM ?? 0 : 0,
      });
    });
    return {
      id,
      name: aln.name,
      startChainage: aln.staStart,
      stationInterval: 20,
      designSpeedKmh: 100,
      gaugeMm: 1676,
      maxCantMm: 150,
      pis,
      createdAt: new Date().toISOString(),
    };
  });

  const newProfiles: CivilDesignProfile[] = bundle.profiles.map((prof) => {
    const alignmentId =
      (prof.alignmentName && nameToId.get(prof.alignmentName)) ||
      newAlns[0]?.id ||
      existingAlns[0]?.id ||
      '';
    return {
      id: createId('prof'),
      name: prof.name,
      alignmentId,
      pvis: prof.pvis.map((pvi) => ({
        id: createId('pvi'),
        station: pvi.station,
        elevation: pvi.elevationM,
        curveLength: pvi.curveLengthM ?? 0,
      })),
    };
  });

  const timestamp = new Date().toISOString().slice(11, 19);
  const newEvents: CivilEventLogEntry[] = [
    {
      id: createId('cevt'),
      timestamp,
      level: 'info',
      category: `IR Import (${bundle.format.toUpperCase()})`,
      message: `Imported ${newPts.length} point(s), ${newAlns.length} alignment(s), ${newProfiles.length} profile(s)${
        bundle.baseOrigin
          ? ` (baseOrigin: ${bundle.baseOrigin.x}, ${bundle.baseOrigin.y})`
          : ''
      }.`,
    },
    ...bundle.warnings.slice(0, 20).map((w) => ({
      id: createId('cevt'),
      timestamp,
      level: 'warning' as const,
      category: w.code,
      message: w.ref ? `[${w.ref}] ${w.message}` : w.message,
    })),
  ];

  return {
    doc: {
      ...doc,
      cogoPoints: [...existingPts, ...newPts],
      civilAlignments: [...existingAlns, ...newAlns],
      civilProfiles: [...(doc.civilProfiles || []), ...newProfiles],
      civilEventLog: [...newEvents, ...(doc.civilEventLog || [])].slice(0, 120),
    },
    importedPoints: newPts.length,
    importedAlignments: newAlns.length,
    importedProfiles: newProfiles.length,
  };
}
