import {
  formatDimensionText,
  getDimensionGeometry,
  getDocumentBBox,
  getEntitySegments,
  getPolygonVertices,
  getRectVertices,
  getSplinePoints,
  polarPoint,
  resolveEffectiveDimStyle,
} from './math';
import type { DxfConversionReport } from './dxf';
import { renderCadViewport } from './renderer';
import { createBlankMetricDocument } from './templates';
import { createId } from './math';
import type { CadEntity, DrawingDocument, Layer, LinetypeName, Point2D } from './types';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function unescapeXml(str: string): string {
  return str
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function dashArrayForLinetype(lt: LinetypeName, unitScale: number): string | undefined {
  const s = Math.max(0.5, unitScale);
  switch (lt) {
    case 'Dashed':
      return `${(10 * s).toFixed(2)} ${(6 * s).toFixed(2)}`;
    case 'Hidden':
      return `${(5 * s).toFixed(2)} ${(4 * s).toFixed(2)}`;
    case 'Center':
      return `${(16 * s).toFixed(2)} ${(4 * s).toFixed(2)} ${(4 * s).toFixed(2)} ${(4 * s).toFixed(2)}`;
    case 'DashDot':
      return `${(12 * s).toFixed(2)} ${(4 * s).toFixed(2)} ${(2 * s).toFixed(2)} ${(4 * s).toFixed(2)}`;
    case 'Phantom':
      return `${(18 * s).toFixed(2)} ${(4 * s).toFixed(2)} ${(3 * s).toFixed(2)} ${(4 * s).toFixed(2)} ${(3 * s).toFixed(2)} ${(4 * s).toFixed(2)}`;
    default:
      return undefined;
  }
}

function resolveSvgStroke(
  color: string,
  layer: Layer | undefined,
  background: 'dark' | 'light'
): string {
  const raw = color && color !== 'BYLAYER' ? color : layer?.color || '#ffffff';
  if (background === 'light' && raw.toLowerCase() === '#ffffff') {
    return '#0f172a';
  }
  return raw;
}

export function exportToSvg(
  doc: DrawingDocument,
  options: { background?: 'dark' | 'light' } = {}
): { svgText: string; exportedEntities: number } {
  const bg = options.background || 'dark';
  const ext = getDocumentBBox(doc.entities, doc.blocks) || {
    minX: 0,
    minY: 0,
    maxX: 1000,
    maxY: 1000,
  };
  const span = Math.max(1, ext.maxX - ext.minX, ext.maxY - ext.minY);
  const pad = span * 0.06;
  const vbMinX = ext.minX - pad;
  const vbMinY = -(ext.maxY + pad);
  const vbWidth = Math.max(10, ext.maxX - ext.minX + pad * 2);
  const vbHeight = Math.max(10, ext.maxY - ext.minY + pad * 2);
  const strokeBase = Math.max(0.25, span * 0.0014);

  const layerMap = new Map(doc.layers.map((l) => [l.id, l]));
  const dimMap = new Map(doc.dimStyles.map((s) => [s.id, s]));

  const layerGroups = new Map<string, string[]>();
  for (const l of doc.layers) layerGroups.set(l.id, []);

  let exportedCount = 0;

  const renderEntitySvg = (ent: CadEntity, parentLayer?: Layer): string[] => {
    const layer = layerMap.get(ent.layerId) || parentLayer;
    const stroke = resolveSvgStroke(ent.color, layer, bg);
    const lt: LinetypeName =
      ent.linetype !== 'BYLAYER' && ent.linetype !== 'BYBLOCK'
        ? ent.linetype
        : layer?.linetype || 'Continuous';
    const dash = dashArrayForLinetype(lt, strokeBase * 1.4);
    const lwRatio = ent.lineweight > 0 ? ent.lineweight : layer?.lineweight || 0.25;
    const sw = Math.max(strokeBase * 0.6, strokeBase * (lwRatio / 0.25)).toFixed(3);
    const dashAttr = dash ? ` stroke-dasharray="${dash}"` : '';
    const opacityAttr =
      ent.transparency > 0 ? ` opacity="${Math.max(0.1, 1 - ent.transparency / 100).toFixed(2)}"` : '';
    const common = `stroke="${escapeXml(stroke)}" stroke-width="${sw}" fill="none" stroke-linecap="round" stroke-linejoin="round"${dashAttr}${opacityAttr}`;

    const out: string[] = [];

    switch (ent.type) {
      case 'line':
        out.push(
          `<line x1="${ent.p1.x.toFixed(3)}" y1="${(-ent.p1.y).toFixed(3)}" x2="${ent.p2.x.toFixed(3)}" y2="${(-ent.p2.y).toFixed(3)}" ${common} />`
        );
        break;

      case 'circle':
        out.push(
          `<circle cx="${ent.center.x.toFixed(3)}" cy="${(-ent.center.y).toFixed(3)}" r="${ent.radius.toFixed(3)}" ${common} />`
        );
        break;

      case 'arc': {
        const p1 = polarPoint(ent.center, ent.radius, ent.startAngle);
        const p2 = polarPoint(ent.center, ent.radius, ent.endAngle);
        let sweep = ent.endAngle - ent.startAngle;
        while (sweep < 0) sweep += Math.PI * 2;
        while (sweep > Math.PI * 2) sweep -= Math.PI * 2;
        const largeArc = sweep > Math.PI ? 1 : 0;
        // In Y-down SVG coordinates, CCW CAD angle maps to sweep-flag=0
        const d = `M ${p1.x.toFixed(3)} ${(-p1.y).toFixed(3)} A ${ent.radius.toFixed(3)} ${ent.radius.toFixed(3)} 0 ${largeArc} 0 ${p2.x.toFixed(3)} ${(-p2.y).toFixed(3)}`;
        out.push(`<path d="${d}" ${common} />`);
        break;
      }

      case 'ellipse': {
        const deg = -((ent.rotation * 180) / Math.PI);
        out.push(
          `<ellipse cx="${ent.center.x.toFixed(3)}" cy="${(-ent.center.y).toFixed(3)}" rx="${ent.rx.toFixed(3)}" ry="${ent.ry.toFixed(3)}" transform="rotate(${deg.toFixed(3)} ${ent.center.x.toFixed(3)} ${(-ent.center.y).toFixed(3)})" ${common} />`
        );
        break;
      }

      case 'polyline': {
        if (ent.points.length < 2) break;
        const ptsAttr = ent.points.map((p) => `${p.x.toFixed(3)},${(-p.y).toFixed(3)}`).join(' ');
        out.push(
          ent.closed
            ? `<polygon points="${ptsAttr}" ${common} />`
            : `<polyline points="${ptsAttr}" ${common} />`
        );
        break;
      }

      case 'rect': {
        const pts = getRectVertices(ent);
        const ptsAttr = pts.map((p) => `${p.x.toFixed(3)},${(-p.y).toFixed(3)}`).join(' ');
        out.push(`<polygon points="${ptsAttr}" ${common} />`);
        break;
      }

      case 'polygon': {
        const pts = getPolygonVertices(ent);
        const ptsAttr = pts.map((p) => `${p.x.toFixed(3)},${(-p.y).toFixed(3)}`).join(' ');
        out.push(`<polygon points="${ptsAttr}" ${common} />`);
        break;
      }

      case 'spline': {
        const pts = getSplinePoints(ent);
        if (pts.length < 2) break;
        const ptsAttr = pts.map((p) => `${p.x.toFixed(3)},${(-p.y).toFixed(3)}`).join(' ');
        out.push(
          ent.closed
            ? `<polygon points="${ptsAttr}" ${common} />`
            : `<polyline points="${ptsAttr}" ${common} />`
        );
        break;
      }

      case 'mline': {
        for (const [a, b] of getEntitySegments(ent)) {
          out.push(
            `<line x1="${a.x.toFixed(3)}" y1="${(-a.y).toFixed(3)}" x2="${b.x.toFixed(3)}" y2="${(-b.y).toFixed(3)}" ${common} />`
          );
        }
        break;
      }

      case 'point': {
        const r = Math.max(strokeBase * 2.5, 2);
        out.push(
          `<circle cx="${ent.position.x.toFixed(3)}" cy="${(-ent.position.y).toFixed(3)}" r="${r.toFixed(3)}" fill="${escapeXml(stroke)}" stroke="none" />`
        );
        break;
      }

      case 'hatch': {
        if (ent.boundary.length < 3) break;
        const ptsAttr = ent.boundary.map((p) => `${p.x.toFixed(3)},${(-p.y).toFixed(3)}`).join(' ');
        const fillOpacity = ent.pattern === 'SOLID' ? 0.35 : 0.14;
        out.push(
          `<polygon points="${ptsAttr}" fill="${escapeXml(stroke)}" fill-opacity="${fillOpacity}" stroke="${escapeXml(stroke)}" stroke-width="${sw}" />`
        );
        break;
      }

      case 'text':
      case 'mtext': {
        const lines = ent.text.split(/\n/);
        const anchor = ent.align === 'center' ? 'middle' : ent.align === 'right' ? 'end' : 'start';
        const px = ent.position.x.toFixed(3);
        const py = (-ent.position.y).toFixed(3);
        const rot = ent.rotation ? ` transform="rotate(${(-ent.rotation).toFixed(2)} ${px} ${py})"` : '';
        const spans = lines
          .map((line, i) => `<tspan x="${px}" dy="${i === 0 ? 0 : ent.height * 1.2}">${escapeXml(line)}</tspan>`)
          .join('');
        out.push(
          `<text x="${px}" y="${py}" font-size="${ent.height.toFixed(2)}" font-family="sans-serif" fill="${escapeXml(stroke)}" text-anchor="${anchor}"${rot}>${spans}</text>`
        );
        break;
      }

      case 'leader': {
        if (ent.points.length >= 2) {
          const ptsAttr = ent.points.map((p) => `${p.x.toFixed(3)},${(-p.y).toFixed(3)}`).join(' ');
          out.push(`<polyline points="${ptsAttr}" ${common} />`);
        }
        if (ent.text && ent.points.length >= 1) {
          const last = ent.points[ent.points.length - 1];
          out.push(
            `<text x="${last.x.toFixed(3)}" y="${(-last.y).toFixed(3)}" font-size="${ent.textHeight.toFixed(2)}" font-family="sans-serif" fill="${escapeXml(stroke)}">${escapeXml(ent.text)}</text>`
          );
        }
        break;
      }

      case 'dimension': {
        const style = dimMap.get(ent.styleId) || doc.dimStyles[0];
        const eff = resolveEffectiveDimStyle(ent, style);
        const normalizeSvgClr = (c: string) =>
          bg === 'light' && c.toLowerCase() === '#ffffff' ? '#0f172a' : c;
        const dimLineClr = normalizeSvgClr(eff.dimLineColor || stroke);
        const extLineClr = normalizeSvgClr(eff.extLineColor || stroke);
        const textClr = normalizeSvgClr(eff.textColor || stroke);
        const geom = getDimensionGeometry(ent);
        const label = formatDimensionText(ent, style, doc.settings.units, doc.settings);
        const th =
          ent.textHeight !== undefined
            ? Math.max(0.01, eff.textHeight)
            : Math.min(Math.max(0.01, span * 0.035), eff.textHeight || Math.max(0.01, span * 0.015));
        if ((ent.subtype === 'linear' || ent.subtype === 'aligned') && geom.d1 && geom.d2) {
          if (!eff.suppressExtLine1) {
            out.push(
              `<line x1="${ent.p1.x.toFixed(3)}" y1="${(-ent.p1.y).toFixed(3)}" x2="${geom.d1.x.toFixed(3)}" y2="${(-geom.d1.y).toFixed(3)}" stroke="${escapeXml(extLineClr)}" stroke-width="${sw}" fill="none" />`
            );
          }
          if (!eff.suppressExtLine2) {
            out.push(
              `<line x1="${ent.p2.x.toFixed(3)}" y1="${(-ent.p2.y).toFixed(3)}" x2="${geom.d2.x.toFixed(3)}" y2="${(-geom.d2.y).toFixed(3)}" stroke="${escapeXml(extLineClr)}" stroke-width="${sw}" fill="none" />`
            );
          }
          const dx = geom.d2.x - geom.d1.x;
          const dy = geom.d2.y - geom.d1.y;
          const lineLen = Math.hypot(dx, dy);
          const approxW = Math.max(th, label.length * th * 0.65 + th * 0.5);
          const isCentered = eff.textPlacement === 'centered';
          const gapHalf = isCentered ? Math.min(lineLen * 0.42, approxW / 2) : 0;
          if (gapHalf > 0 && lineLen > gapHalf * 2 + th * 0.2) {
            const ux = dx / lineLen;
            const uy = dy / lineLen;
            if (!eff.suppressDimLine1) {
              out.push(
                `<line x1="${geom.d1.x.toFixed(3)}" y1="${(-geom.d1.y).toFixed(3)}" x2="${(geom.textCenter.x - ux * gapHalf).toFixed(3)}" y2="${(-(geom.textCenter.y - uy * gapHalf)).toFixed(3)}" stroke="${escapeXml(dimLineClr)}" stroke-width="${sw}" fill="none" />`
              );
            }
            if (!eff.suppressDimLine2) {
              out.push(
                `<line x1="${(geom.textCenter.x + ux * gapHalf).toFixed(3)}" y1="${(-(geom.textCenter.y + uy * gapHalf)).toFixed(3)}" x2="${geom.d2.x.toFixed(3)}" y2="${(-geom.d2.y).toFixed(3)}" stroke="${escapeXml(dimLineClr)}" stroke-width="${sw}" fill="none" />`
              );
            }
          } else {
            if (!eff.suppressDimLine1) {
              out.push(
                `<line x1="${geom.d1.x.toFixed(3)}" y1="${(-geom.d1.y).toFixed(3)}" x2="${geom.textCenter.x.toFixed(3)}" y2="${(-geom.textCenter.y).toFixed(3)}" stroke="${escapeXml(dimLineClr)}" stroke-width="${sw}" fill="none" />`
              );
            }
            if (!eff.suppressDimLine2) {
              out.push(
                `<line x1="${geom.textCenter.x.toFixed(3)}" y1="${(-geom.textCenter.y).toFixed(3)}" x2="${geom.d2.x.toFixed(3)}" y2="${(-geom.d2.y).toFixed(3)}" stroke="${escapeXml(dimLineClr)}" stroke-width="${sw}" fill="none" />`
              );
            }
          }
          let deg =
            eff.textRotation === 'horizontal'
              ? 0
              : eff.textRotation === 'custom'
                ? -eff.textRotationDeg
                : -((Math.atan2(dy, dx) * 180) / Math.PI);
          if (eff.textRotation === 'aligned' && (deg > 90 || deg < -90)) deg += 180;
          const tx = geom.textCenter.x.toFixed(3);
          const ty = (-geom.textCenter.y).toFixed(3);
          out.push(
            `<text x="${tx}" y="${ty}" font-size="${th.toFixed(2)}" font-family="sans-serif" fill="${escapeXml(textClr)}" text-anchor="middle" dominant-baseline="central" transform="rotate(${deg.toFixed(2)} ${tx} ${ty})">${escapeXml(label)}</text>`
          );
        } else {
          for (const [a, b] of geom.segments) {
            out.push(
              `<line x1="${a.x.toFixed(3)}" y1="${(-a.y).toFixed(3)}" x2="${b.x.toFixed(3)}" y2="${(-b.y).toFixed(3)}" stroke="${escapeXml(dimLineClr)}" stroke-width="${sw}" fill="none" />`
            );
          }
          out.push(
            `<text x="${geom.textCenter.x.toFixed(3)}" y="${(-geom.textCenter.y).toFixed(3)}" font-size="${th.toFixed(2)}" font-family="sans-serif" fill="${escapeXml(textClr)}" text-anchor="middle" dominant-baseline="central">${escapeXml(label)}</text>`
          );
        }
        break;
      }

      case 'blockref': {
        const blk = doc.blocks[ent.blockName];
        if (!blk) break;
        const dx = ent.position.x.toFixed(3);
        const dy = (-ent.position.y).toFixed(3);
        const bx = (-blk.basePoint.x).toFixed(3);
        const by = blk.basePoint.y.toFixed(3);
        const inner = blk.entities.flatMap((child) => renderEntitySvg(child, layer)).join('\n      ');
        out.push(
          `<g transform="translate(${dx} ${dy}) rotate(${(-ent.rotation).toFixed(3)}) scale(${ent.scaleX.toFixed(4)} ${ent.scaleY.toFixed(4)}) translate(${bx} ${by})">\n      ${inner}\n    </g>`
        );
        break;
      }

      default:
        break;
    }

    return out;
  };

  for (const ent of doc.entities) {
    const layer = layerMap.get(ent.layerId);
    if (layer && (!layer.visible || layer.frozen)) continue;
    const chunks = renderEntitySvg(ent, layer);
    if (chunks.length > 0) {
      exportedCount++;
      const bucket = layerGroups.get(ent.layerId) || [];
      bucket.push(...chunks);
      layerGroups.set(ent.layerId, bucket);
    }
  }

  const groupMarkup = Array.from(layerGroups.entries())
    .filter(([, items]) => items.length > 0)
    .map(([layerId, items]) => {
      const layer = layerMap.get(layerId);
      const name = escapeXml(layer?.name || layerId);
      return `  <g id="layer-${escapeXml(layerId)}" data-layer="${name}">\n    ${items.join('\n    ')}\n  </g>`;
    })
    .join('\n');

  const bgColor = bg === 'light' ? '#ffffff' : doc.settings.backgroundColor || '#0b0e14';
  const svgText = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vbMinX.toFixed(3)} ${vbMinY.toFixed(3)} ${vbWidth.toFixed(3)} ${vbHeight.toFixed(3)}" width="100%" height="100%">
  <title>${escapeXml(doc.metadata.filename)}</title>
  <rect x="${vbMinX.toFixed(3)}" y="${vbMinY.toFixed(3)}" width="${vbWidth.toFixed(3)}" height="${vbHeight.toFixed(3)}" fill="${bgColor}" />
${groupMarkup}
</svg>
`;

  return { svgText, exportedEntities: exportedCount };
}

interface ParsedSvgNode {
  tag: string;
  attrs: Record<string, string>;
  text: string;
  children: ParsedSvgNode[];
}

function parseAttributes(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRe = /([a-zA-Z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m: RegExpExecArray | null;
  while ((m = attrRe.exec(raw))) {
    attrs[m[1].toLowerCase()] = unescapeXml(m[2] ?? m[3] ?? '');
  }
  return attrs;
}

function parseSvgXmlTree(xml: string): ParsedSvgNode | null {
  const clean = xml
    .replace(/<\?[\s\S]*?\?>/g, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');
  const root: ParsedSvgNode = { tag: '__root__', attrs: {}, text: '', children: [] };
  const stack: ParsedSvgNode[] = [root];

  const tokenRe = /<(\/?)([a-zA-Z_][\w:.-]*)([^>]*?)(\/?)>|([^<]+)/g;
  let m: RegExpExecArray | null;
  while ((m = tokenRe.exec(clean))) {
    if (m[5]) {
      const parent = stack[stack.length - 1];
      const txt = unescapeXml(m[5]);
      if (txt.trim()) parent.text += (parent.text ? ' ' : '') + txt.trim();
      continue;
    }
    const isClose = m[1] === '/';
    const tag = m[2].toLowerCase();
    const attrStr = m[3] || '';
    const isSelfClose = m[4] === '/';

    if (isClose) {
      for (let i = stack.length - 1; i >= 1; i--) {
        if (stack[i].tag === tag) {
          stack.length = i;
          break;
        }
      }
    } else {
      const node: ParsedSvgNode = {
        tag,
        attrs: parseAttributes(attrStr),
        text: '',
        children: [],
      };
      stack[stack.length - 1].children.push(node);
      if (!isSelfClose) {
        stack.push(node);
      }
    }
  }

  return root.children.find((c) => c.tag === 'svg') || root.children[0] || null;
}

interface Mat2D {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

const IDENTITY_MAT: Mat2D = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };

function mulMat(m1: Mat2D, m2: Mat2D): Mat2D {
  return {
    a: m1.a * m2.a + m1.c * m2.b,
    b: m1.b * m2.a + m1.d * m2.b,
    c: m1.a * m2.c + m1.c * m2.d,
    d: m1.b * m2.c + m1.d * m2.d,
    e: m1.a * m2.e + m1.c * m2.f + m1.e,
    f: m1.b * m2.e + m1.d * m2.f + m1.f,
  };
}

function applyMat(m: Mat2D, pt: Point2D): Point2D {
  return {
    x: m.a * pt.x + m.c * pt.y + m.e,
    y: m.b * pt.x + m.d * pt.y + m.f,
  };
}

function parseTransformAttr(str?: string): Mat2D {
  if (!str) return IDENTITY_MAT;
  let mat = IDENTITY_MAT;
  const re = /(translate|scale|rotate|matrix)\s*\(([^)]+)\)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(str))) {
    const fn = m[1].toLowerCase();
    const nums = m[2]
      .trim()
      .split(/[\s,]+/)
      .map(parseFloat)
      .filter(Number.isFinite);
    let step: Mat2D = IDENTITY_MAT;
    if (fn === 'translate' && nums.length >= 1) {
      step = { a: 1, b: 0, c: 0, d: 1, e: nums[0], f: nums[1] ?? 0 };
    } else if (fn === 'scale' && nums.length >= 1) {
      const sx = nums[0];
      const sy = nums[1] ?? sx;
      step = { a: sx, b: 0, c: 0, d: sy, e: 0, f: 0 };
    } else if (fn === 'rotate' && nums.length >= 1) {
      const rad = (nums[0] * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const cx = nums[1] ?? 0;
      const cy = nums[2] ?? 0;
      const t1 = { a: 1, b: 0, c: 0, d: 1, e: cx, f: cy };
      const r = { a: cos, b: sin, c: -sin, d: cos, e: 0, f: 0 };
      const t2 = { a: 1, b: 0, c: 0, d: 1, e: -cx, f: -cy };
      step = mulMat(mulMat(t1, r), t2);
    } else if (fn === 'matrix' && nums.length >= 6) {
      step = { a: nums[0], b: nums[1], c: nums[2], d: nums[3], e: nums[4], f: nums[5] };
    }
    mat = mulMat(mat, step);
  }
  return mat;
}

function parseSvgPathData(d: string): Array<{ points: Point2D[]; closed: boolean }> {
  const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g);
  if (!tokens) return [];

  const subpaths: Array<{ points: Point2D[]; closed: boolean }> = [];
  let current: Point2D[] = [];
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  let cmd = '';
  let i = 0;

  const nextNum = (): number => {
    const v = parseFloat(tokens[i++]);
    return Number.isFinite(v) ? v : 0;
  };
  const isNumNext = () => i < tokens.length && !/^[a-zA-Z]$/.test(tokens[i]);

  while (i < tokens.length) {
    if (/^[a-zA-Z]$/.test(tokens[i])) {
      cmd = tokens[i++];
    } else if (!cmd) {
      i++;
      continue;
    }

    switch (cmd) {
      case 'M':
      case 'm': {
        if (current.length >= 2) subpaths.push({ points: current, closed: false });
        const rel = cmd === 'm';
        const nx = nextNum() + (rel ? cx : 0);
        const ny = nextNum() + (rel ? cy : 0);
        cx = sx = nx;
        cy = sy = ny;
        current = [{ x: cx, y: cy }];
        cmd = rel ? 'l' : 'L';
        break;
      }
      case 'L':
      case 'l': {
        const rel = cmd === 'l';
        while (isNumNext()) {
          cx = nextNum() + (rel ? cx : 0);
          cy = nextNum() + (rel ? cy : 0);
          current.push({ x: cx, y: cy });
        }
        break;
      }
      case 'H':
      case 'h': {
        const rel = cmd === 'h';
        while (isNumNext()) {
          cx = nextNum() + (rel ? cx : 0);
          current.push({ x: cx, y: cy });
        }
        break;
      }
      case 'V':
      case 'v': {
        const rel = cmd === 'v';
        while (isNumNext()) {
          cy = nextNum() + (rel ? cy : 0);
          current.push({ x: cx, y: cy });
        }
        break;
      }
      case 'C':
      case 'c': {
        const rel = cmd === 'c';
        while (isNumNext()) {
          const x0 = cx;
          const y0 = cy;
          const x1 = nextNum() + (rel ? x0 : 0);
          const y1 = nextNum() + (rel ? y0 : 0);
          const x2 = nextNum() + (rel ? x0 : 0);
          const y2 = nextNum() + (rel ? y0 : 0);
          const x3 = nextNum() + (rel ? x0 : 0);
          const y3 = nextNum() + (rel ? y0 : 0);
          for (let s = 1; s <= 10; s++) {
            const t = s / 10;
            const mt = 1 - t;
            current.push({
              x: mt * mt * mt * x0 + 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t * x3,
              y: mt * mt * mt * y0 + 3 * mt * mt * t * y1 + 3 * mt * t * t * y2 + t * t * t * y3,
            });
          }
          cx = x3;
          cy = y3;
        }
        break;
      }
      case 'Q':
      case 'q': {
        const rel = cmd === 'q';
        while (isNumNext()) {
          const x0 = cx;
          const y0 = cy;
          const x1 = nextNum() + (rel ? x0 : 0);
          const y1 = nextNum() + (rel ? y0 : 0);
          const x2 = nextNum() + (rel ? x0 : 0);
          const y2 = nextNum() + (rel ? y0 : 0);
          for (let s = 1; s <= 8; s++) {
            const t = s / 8;
            const mt = 1 - t;
            current.push({
              x: mt * mt * x0 + 2 * mt * t * x1 + t * t * x2,
              y: mt * mt * y0 + 2 * mt * t * y1 + t * t * y2,
            });
          }
          cx = x2;
          cy = y2;
        }
        break;
      }
      case 'Z':
      case 'z': {
        if (current.length >= 2) {
          subpaths.push({ points: current, closed: true });
        }
        cx = sx;
        cy = sy;
        current = [];
        cmd = '';
        break;
      }
      default: {
        // Consume numbers for unsupported commands (A, S, T)
        while (isNumNext()) nextNum();
        break;
      }
    }
  }
  if (current.length >= 2) subpaths.push({ points: current, closed: false });
  return subpaths;
}

export function importFromSvg(svgText: string, filename = 'Imported.svg'): DxfConversionReport {
  const svgRoot = parseSvgXmlTree(svgText);
  if (!svgRoot) {
    throw new Error('Invalid SVG file: root <svg> element not found.');
  }

  const doc = createBlankMetricDocument(filename.replace(/\.svg$/i, '.cadmaster'));
  doc.entities = [];
  const layersMap = new Map<string, Layer>();
  for (const l of doc.layers) layersMap.set(l.name.toUpperCase(), l);
  let importedLayers = 0;

  const ensureLayer = (name: string): Layer => {
    const clean = name || '0';
    const key = clean.toUpperCase();
    const existing = layersMap.get(key);
    if (existing) return existing;
    const created: Layer = {
      id: clean,
      name: clean,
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
    importedLayers++;
    return created;
  };

  // Determine vertical orientation anchor from viewBox or height so SVG Y-down flips upright into CAD Y-up
  const vb = svgRoot.attrs.viewbox?.trim().split(/[\s,]+/).map(parseFloat);
  const flipPt = (p: Point2D): Point2D => {
    void vb;
    return { x: p.x, y: -p.y };
  };

  const skippedTypes: Record<string, number> = {};

  const parseColorAttr = (val?: string): string | null => {
    if (!val || val === 'none' || val === 'transparent') return null;
    if (val === 'currentColor') return '#ffffff';
    return val;
  };

  const walk = (node: ParsedSvgNode, mat: Mat2D, layerName: string, inheritedStroke: string) => {
    const nodeMat = mulMat(mat, parseTransformAttr(node.attrs.transform));
    let nextLayerName = layerName;
    if (node.tag === 'g') {
      const grpLayer = node.attrs['data-layer'] || node.attrs['inkscape:label'] || node.attrs.id;
      if (grpLayer && !grpLayer.startsWith('layer-0')) {
        nextLayerName = grpLayer.replace(/^layer-/, '');
      } else if (node.attrs['data-layer']) {
        nextLayerName = node.attrs['data-layer'];
      }
    }

    const strokeAttr = parseColorAttr(node.attrs.stroke) || inheritedStroke;
    const fillAttr = parseColorAttr(node.attrs.fill);
    const layer = ensureLayer(nextLayerName);
    const base = {
      layerId: layer.id,
      color: strokeAttr || 'BYLAYER',
      linetype: 'BYLAYER' as const,
      lineweight: -1,
      transparency: 0,
    };

    switch (node.tag) {
      case 'line': {
        const p1 = flipPt(
          applyMat(nodeMat, {
            x: parseFloat(node.attrs.x1 || '0') || 0,
            y: parseFloat(node.attrs.y1 || '0') || 0,
          })
        );
        const p2 = flipPt(
          applyMat(nodeMat, {
            x: parseFloat(node.attrs.x2 || '0') || 0,
            y: parseFloat(node.attrs.y2 || '0') || 0,
          })
        );
        doc.entities.push({ ...base, id: createId('line'), type: 'line', p1, p2 });
        break;
      }

      case 'rect': {
        const x = parseFloat(node.attrs.x || '0') || 0;
        const y = parseFloat(node.attrs.y || '0') || 0;
        const w = parseFloat(node.attrs.width || '0') || 0;
        const h = parseFloat(node.attrs.height || '0') || 0;
        if (w <= 0 || h <= 0) break;
        // Skip background fill canvas rect exported by CAD MASTER SVG
        const corners = [
          flipPt(applyMat(nodeMat, { x, y })),
          flipPt(applyMat(nodeMat, { x: x + w, y })),
          flipPt(applyMat(nodeMat, { x: x + w, y: y + h })),
          flipPt(applyMat(nodeMat, { x, y: y + h })),
        ];
        doc.entities.push({
          ...base,
          color: strokeAttr || fillAttr || 'BYLAYER',
          id: createId('pline'),
          type: 'polyline',
          points: corners,
          closed: true,
        });
        break;
      }

      case 'circle': {
        const cx = parseFloat(node.attrs.cx || '0') || 0;
        const cy = parseFloat(node.attrs.cy || '0') || 0;
        const r = Math.max(0.01, parseFloat(node.attrs.r || '10') || 10);
        const center = flipPt(applyMat(nodeMat, { x: cx, y: cy }));
        const edge = flipPt(applyMat(nodeMat, { x: cx + r, y: cy }));
        doc.entities.push({
          ...base,
          id: createId('circle'),
          type: 'circle',
          center,
          radius: Math.max(0.01, Math.hypot(edge.x - center.x, edge.y - center.y)),
        });
        break;
      }

      case 'ellipse': {
        const cx = parseFloat(node.attrs.cx || '0') || 0;
        const cy = parseFloat(node.attrs.cy || '0') || 0;
        const rx = Math.max(0.01, parseFloat(node.attrs.rx || '10') || 10);
        const ry = Math.max(0.01, parseFloat(node.attrs.ry || '10') || 10);
        const center = flipPt(applyMat(nodeMat, { x: cx, y: cy }));
        const mx = flipPt(applyMat(nodeMat, { x: cx + rx, y: cy }));
        const my = flipPt(applyMat(nodeMat, { x: cx, y: cy + ry }));
        doc.entities.push({
          ...base,
          id: createId('ellipse'),
          type: 'ellipse',
          center,
          rx: Math.max(0.01, Math.hypot(mx.x - center.x, mx.y - center.y)),
          ry: Math.max(0.01, Math.hypot(my.x - center.x, my.y - center.y)),
          rotation: Math.atan2(mx.y - center.y, mx.x - center.x),
        });
        break;
      }

      case 'polyline':
      case 'polygon': {
        const nums = (node.attrs.points || '')
          .trim()
          .split(/[\s,]+/)
          .map(parseFloat)
          .filter(Number.isFinite);
        const pts: Point2D[] = [];
        for (let k = 0; k + 1 < nums.length; k += 2) {
          pts.push(flipPt(applyMat(nodeMat, { x: nums[k], y: nums[k + 1] })));
        }
        if (pts.length >= 2) {
          doc.entities.push({
            ...base,
            color: strokeAttr || fillAttr || 'BYLAYER',
            id: createId('pline'),
            type: 'polyline',
            points: pts,
            closed: node.tag === 'polygon',
          });
        }
        break;
      }

      case 'path': {
        const subs = parseSvgPathData(node.attrs.d || '');
        for (const subPath of subs) {
          const pts = subPath.points.map((p) => flipPt(applyMat(nodeMat, p)));
          if (pts.length >= 2) {
            doc.entities.push({
              ...base,
              color: strokeAttr || fillAttr || 'BYLAYER',
              id: createId('pline'),
              type: 'polyline',
              points: pts,
              closed: subPath.closed,
            });
          }
        }
        break;
      }

      case 'text': {
        const content = (node.text || node.children.map((c) => c.text).join('\n')).trim();
        if (!content) break;
        const x = parseFloat(node.attrs.x || '0') || 0;
        const y = parseFloat(node.attrs.y || '0') || 0;
        const fs = Math.max(1, parseFloat(node.attrs['font-size'] || '16') || 16);
        doc.entities.push({
          ...base,
          color: fillAttr || strokeAttr || 'BYLAYER',
          id: createId('txt'),
          type: 'text',
          position: flipPt(applyMat(nodeMat, { x, y })),
          text: content,
          height: fs,
          rotation: 0,
          align: 'left',
          styleId: 'txt_standard',
        });
        break;
      }

      default:
        break;
    }

    for (const child of node.children) {
      walk(child, nodeMat, nextLayerName, strokeAttr);
    }
  };

  for (const child of svgRoot.children) {
    // Skip full-viewport background rect generated during SVG export
    if (
      child.tag === 'rect' &&
      !child.attrs.stroke &&
      vb &&
      vb.length >= 4 &&
      Math.abs((parseFloat(child.attrs.width || '0') || 0) - vb[2]) < 1
    ) {
      continue;
    }
    walk(child, IDENTITY_MAT, '0', '');
  }

  return {
    document: doc,
    importedEntities: doc.entities.length,
    importedLayers,
    importedBlocks: 0,
    warnings: [],
    skippedTypes,
  };
}

export async function renderDocumentToPngBlob(
  doc: DrawingDocument,
  options: { width?: number; height?: number; background?: 'dark' | 'light' } = {}
): Promise<Blob> {
  const w = options.width || 2400;
  const h = options.height || 1600;
  const bg = options.background || 'dark';
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable for PNG export.');

  const bbox = getDocumentBBox(doc.entities, doc.blocks) || {
    minX: 0,
    minY: 0,
    maxX: 1000,
    maxY: 1000,
  };
  const worldW = Math.max(1, bbox.maxX - bbox.minX);
  const worldH = Math.max(1, bbox.maxY - bbox.minY);
  const zoom = Math.min((w - 120) / worldW, (h - 120) / worldH) * 0.92;
  const cx = (bbox.minX + bbox.maxX) / 2;
  const cy = (bbox.minY + bbox.maxY) / 2;

  const renderDoc: DrawingDocument =
    bg === 'light'
      ? {
          ...doc,
          activeLayoutId: 'model',
          layers: doc.layers.map((l) => ({
            ...l,
            color: l.color.toLowerCase() === '#ffffff' ? '#0f172a' : l.color,
          })),
          entities: doc.entities.map((e) => ({
            ...e,
            color: e.color.toLowerCase() === '#ffffff' ? '#0f172a' : e.color,
          })),
          settings: {
            ...doc.settings,
            backgroundColor: '#ffffff',
            grid: false,
          },
        }
      : {
          ...doc,
          activeLayoutId: 'model',
          settings: {
            ...doc.settings,
            grid: false,
          },
        };

  renderCadViewport(
    ctx,
    w,
    h,
    1,
    renderDoc,
    { panX: w / 2 - cx * zoom, panY: h / 2 + cy * zoom, zoom },
    {
      selectedIds: new Set(),
      hoveredId: null,
      cursorWorld: null,
      cursorScreen: null,
      snapResult: null,
      selectionBox: null,
      previewEntities: [],
      showCrosshair: false,
    }
  );

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to encode PNG image.'));
    }, 'image/png');
  });
}
