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
import { getTableGridAndTextGeometry, tessellatePolylinePoints } from './drawingTools';
import { generateHatchVectorSegments, resolveGradientStops } from './hatchPatterns';
import { buildTagShapePolygon, computeLeaderLayout } from './leaderGeometry';
import { buildArrowheadPrimitives } from './arrowheads';
import type { DxfConversionReport } from './dxf';
import { renderCadViewport } from './renderer';
import { createBlankMetricDocument } from './templates';
import { createId } from './math';
import type { CadEntity, DimensionArrowStyle, DrawingDocument, Layer, LinetypeName, Point2D } from './types';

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
    const effectiveTrans = Math.max(0, Math.min(90, ent.transparency > 0 ? ent.transparency : layer?.transparency ?? 0));
    const opacityAttr =
      effectiveTrans > 0 ? ` opacity="${Math.max(0.1, 1 - effectiveTrans / 100).toFixed(2)}"` : '';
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
        const pts = ent.bulges?.some((bv) => Math.abs(bv) > 1e-6)
          ? tessellatePolylinePoints(ent.points, ent.bulges, ent.closed, 8)
          : ent.points;
        const ptsAttr = pts.map((p) => `${p.x.toFixed(3)},${(-p.y).toFixed(3)}`).join(' ');
        const fillCol = ent.wipeout ? (bg === 'light' ? '#ffffff' : '#0b0e14') : ent.filled ? stroke : 'none';
        const polyCommon = fillCol !== 'none' ? common.replace('fill="none"', `fill="${escapeXml(fillCol)}"`) : common;
        out.push(
          ent.closed
            ? `<polygon points="${ptsAttr}" ${polyCommon} />`
            : `<polyline points="${ptsAttr}" ${common} />`
        );
        break;
      }

      case 'table': {
        const geom = getTableGridAndTextGeometry(ent);
        for (const cp of geom.cellPolys) {
          if (cp.fill && cp.corners.length >= 3) {
            const ptsAttr = cp.corners.map((p) => `${p.x.toFixed(3)},${(-p.y).toFixed(3)}`).join(' ');
            out.push(`<polygon points="${ptsAttr}" fill="${escapeXml(cp.fill)}" fill-opacity="0.45" stroke="none" />`);
          }
        }
        const borderCommon = ent.borderColor
          ? common.replace(/stroke="[^"]*"/, `stroke="${escapeXml(ent.borderColor)}"`)
          : common;
        for (const [a, bPt] of geom.lines) {
          out.push(
            `<line x1="${a.x.toFixed(3)}" y1="${(-a.y).toFixed(3)}" x2="${bPt.x.toFixed(3)}" y2="${(-bPt.y).toFixed(3)}" ${borderCommon} />`
          );
        }
        for (const cell of geom.cellTexts) {
          const cx = cell.center.x.toFixed(3);
          const cy = (-cell.center.y).toFixed(3);
          const rot = ent.rotation ? ` transform="rotate(${(-ent.rotation).toFixed(2)} ${cx} ${cy})"` : '';
          const cellFill = cell.textColor ? resolveSvgStroke(cell.textColor, layer, bg) : stroke;
          out.push(
            `<text x="${cx}" y="${cy}" font-size="${cell.height.toFixed(2)}" font-family="sans-serif" fill="${escapeXml(cellFill)}" text-anchor="middle" dominant-baseline="central"${rot}>${escapeXml(cell.text)}</text>`
          );
        }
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
        const hatchStyle = ent.hatchStyle ?? 0;
        const holes = hatchStyle === 2 ? [] : (ent.holes || []).filter((h) => h.length >= 3);
        const polyPath = (pts: Point2D[]) =>
          pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p.x.toFixed(3)},${(-p.y).toFixed(3)}`).join(' ') + ' Z';
        const compoundD = [polyPath(ent.boundary), ...holes.map(polyPath)].join(' ');
        const safeId = ent.id.replace(/[^a-zA-Z0-9_-]/g, '_');

        if (ent.backgroundColor) {
          out.push(
            `<path d="${compoundD}" fill="${escapeXml(ent.backgroundColor)}" fill-opacity="0.35" fill-rule="evenodd" stroke="none" />`
          );
        }
        if (ent.pattern === 'GRADIENT') {
          const { c1, c2 } = resolveGradientStops(ent, stroke);
          const gType = ent.gradientType || 'linear';
          const gradId = `hg_${safeId}`;
          if (gType === 'spherical' || gType === 'hemispherical' || gType === 'curved') {
            out.push(
              `<defs><radialGradient id="${gradId}" cx="50%" cy="50%" r="55%"><stop offset="0%" stop-color="${escapeXml(c2)}" /><stop offset="100%" stop-color="${escapeXml(c1)}" /></radialGradient></defs>`
            );
          } else {
            const rad = ((ent.gradientAngle ?? ent.angle ?? 0) * Math.PI) / 180;
            const x1 = (50 - Math.cos(rad) * 50).toFixed(1);
            const y1 = (50 + Math.sin(rad) * 50).toFixed(1);
            const x2 = (50 + Math.cos(rad) * 50).toFixed(1);
            const y2 = (50 - Math.sin(rad) * 50).toFixed(1);
            out.push(
              `<defs><linearGradient id="${gradId}" x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%"><stop offset="0%" stop-color="${escapeXml(c1)}" />${
                gType === 'cylindrical' || gType === 'invcylindrical'
                  ? `<stop offset="50%" stop-color="${escapeXml(gType === 'cylindrical' ? c2 : c1)}" /><stop offset="100%" stop-color="${escapeXml(gType === 'cylindrical' ? c1 : c2)}" />`
                  : `<stop offset="100%" stop-color="${escapeXml(c2)}" />`
              }</linearGradient></defs>`
            );
          }
          out.push(
            `<path d="${compoundD}" fill="url(#${gradId})" fill-opacity="0.82" fill-rule="evenodd" stroke="${escapeXml(stroke)}" stroke-width="${sw}" />`
          );
        } else if (ent.pattern === 'SOLID') {
          out.push(
            `<path d="${compoundD}" fill="${escapeXml(stroke)}" fill-opacity="0.4" fill-rule="evenodd" stroke="${escapeXml(stroke)}" stroke-width="${sw}" />`
          );
        } else {
          const segs = generateHatchVectorSegments(ent, 1800);
          if (segs.length > 0) {
            const clipId = `hc_${safeId}`;
            const segD = segs
              .map(([a, b]) => `M${a.x.toFixed(2)},${(-a.y).toFixed(2)}L${b.x.toFixed(2)},${(-b.y).toFixed(2)}`)
              .join('');
            out.push(
              `<defs><clipPath id="${clipId}"><path d="${compoundD}" clip-rule="evenodd" /></clipPath></defs>`
            );
            out.push(
              `<path d="${segD}" clip-path="url(#${clipId})" fill="none" stroke="${escapeXml(stroke)}" stroke-width="${Math.max(0.5, Number(sw) * 0.8).toFixed(2)}" />`
            );
          }
          out.push(
            `<path d="${compoundD}" fill="none" stroke="${escapeXml(stroke)}" stroke-width="${sw}" />`
          );
        }
        break;
      }

      case 'attdef': {
        if (ent.invisible) break;
        const px = ent.position.x.toFixed(3);
        const py = (-ent.position.y).toFixed(3);
        const rot = ent.rotation ? ` transform="rotate(${(-ent.rotation).toFixed(2)} ${px} ${py})"` : '';
        out.push(
          `<text x="${px}" y="${py}" font-size="${ent.height.toFixed(2)}" font-family="sans-serif" fill="${escapeXml(stroke)}"${rot}>${escapeXml(ent.defaultValue || `[${ent.tag}]`)}</text>`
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
        const layout = computeLeaderLayout(ent, doc);
        const ldrStroke = layout.leaderColor ? resolveSvgStroke(layout.leaderColor, layer, bg) : stroke;
        const textClr = layout.textColor ? resolveSvgStroke(layout.textColor, layer, bg) : stroke;
        const ldrCommon = common.replace(/stroke="[^"]*"/, `stroke="${escapeXml(ldrStroke)}"`);
        const maskFill = layout.backgroundMaskColor || (bg === 'light' ? '#ffffff' : '#0b0e14');

        const pushArrowheadSvg = (fromWorld: Point2D, tipWorld: Point2D, size: number, style: DimensionArrowStyle, clr: string) => {
          const prims = buildArrowheadPrimitives(
            { x: fromWorld.x, y: -fromWorld.y },
            { x: tipWorld.x, y: -tipWorld.y },
            size,
            style
          );
          for (const pr of prims) {
            if (pr.kind === 'circle') {
              const fill = pr.fill === 'foreground' ? clr : pr.fill === 'background' ? maskFill : 'none';
              const sc = pr.stroke ? ` stroke="${escapeXml(clr)}" stroke-width="${(Number(sw) * (pr.strokeWidthMul ?? 1)).toFixed(3)}"` : '';
              out.push(`<circle cx="${pr.center.x.toFixed(3)}" cy="${pr.center.y.toFixed(3)}" r="${pr.radius.toFixed(3)}" fill="${escapeXml(fill)}"${sc} />`);
            } else if (pr.kind === 'polyline') {
              const pts = pr.points.map((p) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`).join(' ');
              out.push(`<polyline points="${pts}" fill="none" stroke="${escapeXml(clr)}" stroke-width="${(Number(sw) * (pr.strokeWidthMul ?? 1)).toFixed(3)}" stroke-linecap="round" stroke-linejoin="round" />`);
            } else if (pr.kind === 'polygon') {
              const pts = pr.points.map((p) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`).join(' ');
              const fill = pr.fill === 'foreground' ? clr : pr.fill === 'background' ? maskFill : 'none';
              const sc = pr.stroke ? ` stroke="${escapeXml(clr)}" stroke-width="${(Number(sw) * (pr.strokeWidthMul ?? 1)).toFixed(3)}"` : '';
              out.push(`<polygon points="${pts}" fill="${escapeXml(fill)}"${sc} />`);
            }
          }
        };

        for (const arm of layout.arms) {
          if (arm.strokePts.length < 2) continue;
          const ptsAttr = arm.strokePts.map((p) => `${p.x.toFixed(3)},${(-p.y).toFixed(3)}`).join(' ');
          out.push(`<polyline points="${ptsAttr}" ${ldrCommon} />`);
          if (layout.hasArrowhead && layout.arrowStyle !== 'none') {
            pushArrowheadSvg(arm.arrowFrom, arm.arrowTip, layout.arrowSize, layout.arrowStyle, ldrStroke);
          }
        }
        if (layout.underlineSeg) {
          const [ua, ub] = layout.underlineSeg;
          out.push(`<line x1="${ua.x.toFixed(3)}" y1="${(-ua.y).toFixed(3)}" x2="${ub.x.toFixed(3)}" y2="${(-ub.y).toFixed(3)}" ${ldrCommon} />`);
        }
        if (layout.contentType === 'block' && layout.tagCenter) {
          const poly = buildTagShapePolygon(layout.tagShape, layout.tagCenter, layout.tagRx, layout.tagRy);
          const ptsAttr = poly.map((p) => `${p.x.toFixed(3)},${(-p.y).toFixed(3)}`).join(' ');
          const fillAttr = layout.backgroundMask ? escapeXml(maskFill) : 'none';
          out.push(`<polygon points="${ptsAttr}" fill="${fillAttr}" stroke="${escapeXml(ldrStroke)}" stroke-width="${sw}" />`);
          if (layout.lines[0]) {
            out.push(`<text x="${layout.tagCenter.x.toFixed(3)}" y="${(-layout.tagCenter.y).toFixed(3)}" font-size="${(layout.effectiveTextHeight * 0.86).toFixed(2)}" font-family="sans-serif" font-weight="600" text-anchor="middle" dominant-baseline="central" fill="${escapeXml(textClr)}">${escapeXml(layout.lines[0])}</text>`);
          }
        } else if (layout.contentType === 'mtext' && layout.lines.length > 0) {
          const rotAttr =
            Math.abs(layout.textRotation) > 1e-4
              ? ` transform="rotate(${(-layout.textRotation).toFixed(3)} ${layout.landingPoint.x.toFixed(3)} ${(-layout.landingPoint.y).toFixed(3)})"`
              : '';
          if (rotAttr) out.push(`<g${rotAttr}>`);
          if (layout.frameBox && (layout.backgroundMask || layout.frameStyle !== 'none')) {
            const fw = layout.frameBox.maxX - layout.frameBox.minX;
            const fh = layout.frameBox.maxY - layout.frameBox.minY;
            const rx = layout.frameStyle === 'capsule' ? fh / 2 : layout.frameStyle === 'rounded' ? fh * 0.22 : 0;
            const fillAttr = layout.backgroundMask ? escapeXml(maskFill) : 'none';
            const strokeAttr = layout.frameStyle !== 'none' ? escapeXml(ldrStroke) : 'none';
            out.push(`<rect x="${layout.frameBox.minX.toFixed(3)}" y="${(-layout.frameBox.maxY).toFixed(3)}" width="${fw.toFixed(3)}" height="${fh.toFixed(3)}" rx="${rx.toFixed(3)}" fill="${fillAttr}" stroke="${strokeAttr}" stroke-width="${sw}" />`);
          }
          const anchor = layout.textAlign === 'center' ? 'middle' : layout.textAlign === 'right' ? 'end' : 'start';
          const fwAttr = layout.fontBold ? ' font-weight="700"' : '';
          const fsAttr = layout.fontItalic ? ' font-style="italic"' : '';
          const decoParts: string[] = [];
          if (layout.fontUnderline) decoParts.push('underline');
          if (layout.fontStrikethrough) decoParts.push('line-through');
          const tdAttr = decoParts.length > 0 ? ` text-decoration="${decoParts.join(' ')}"` : '';
          for (let li = 0; li < layout.lines.length; li++) {
            out.push(
              `<text x="${layout.textAnchorX.toFixed(3)}" y="${(-layout.lineYs[li]).toFixed(3)}" font-size="${layout.effectiveTextHeight.toFixed(2)}" font-family="sans-serif"${fwAttr}${fsAttr}${tdAttr} text-anchor="${anchor}" dominant-baseline="central" fill="${escapeXml(textClr)}">${escapeXml(layout.lines[li])}</text>`
            );
          }
          if (rotAttr) out.push('</g>');
        }
        break;
      }

      case 'dimension': {
        const style = dimMap.get(ent.styleId) || doc.dimStyles[0];
        const eff = resolveEffectiveDimStyle(ent, style);
        const overallScale = eff.overallScale || 1;
        const normalizeSvgClr = (c: string) =>
          bg === 'light' && c.toLowerCase() === '#ffffff' ? '#0f172a' : c;
        const dimLineClr = normalizeSvgClr(eff.dimLineColor || stroke);
        const extLineClr = normalizeSvgClr(eff.extLineColor || stroke);
        const textClr = normalizeSvgClr(eff.textColor || stroke);
        const maskFill = eff.textBackgroundColor || (bg === 'light' ? '#ffffff' : '#0b0e14');
        const geom = getDimensionGeometry(ent);
        const label = formatDimensionText(ent, style, doc.settings.units, doc.settings);
        const th =
          ent.textHeight !== undefined
            ? Math.max(0.01, eff.textHeight * overallScale)
            : Math.min(Math.max(0.01, span * 0.035), (eff.textHeight * overallScale) || Math.max(0.01, span * 0.015));
        const arrSz = Math.max(0.01, eff.arrowSize * overallScale);

        const pushDimArrowSvg = (fromWorld: Point2D, tipWorld: Point2D, aStyle: DimensionArrowStyle) => {
          if (aStyle === 'none') return;
          const prims = buildArrowheadPrimitives(
            { x: fromWorld.x, y: -fromWorld.y },
            { x: tipWorld.x, y: -tipWorld.y },
            arrSz,
            aStyle
          );
          for (const pr of prims) {
            if (pr.kind === 'circle') {
              const fill = pr.fill === 'foreground' ? dimLineClr : pr.fill === 'background' ? maskFill : 'none';
              const sc = pr.stroke ? ` stroke="${escapeXml(dimLineClr)}" stroke-width="${(Number(sw) * (pr.strokeWidthMul ?? 1)).toFixed(3)}"` : '';
              out.push(`<circle cx="${pr.center.x.toFixed(3)}" cy="${pr.center.y.toFixed(3)}" r="${pr.radius.toFixed(3)}" fill="${escapeXml(fill)}"${sc} />`);
            } else if (pr.kind === 'polyline') {
              const pts = pr.points.map((p) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`).join(' ');
              out.push(`<polyline points="${pts}" fill="none" stroke="${escapeXml(dimLineClr)}" stroke-width="${(Number(sw) * (pr.strokeWidthMul ?? 1)).toFixed(3)}" stroke-linecap="round" stroke-linejoin="round" />`);
            } else if (pr.kind === 'polygon') {
              const pts = pr.points.map((p) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`).join(' ');
              const fill = pr.fill === 'foreground' ? dimLineClr : pr.fill === 'background' ? maskFill : 'none';
              const sc = pr.stroke ? ` stroke="${escapeXml(dimLineClr)}" stroke-width="${(Number(sw) * (pr.strokeWidthMul ?? 1)).toFixed(3)}"` : '';
              out.push(`<polygon points="${pts}" fill="${escapeXml(fill)}"${sc} />`);
            }
          }
        };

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
          const ux = lineLen > 1e-6 ? dx / lineLen : 1;
          const uy = lineLen > 1e-6 ? dy / lineLen : 0;
          if (gapHalf > 0 && lineLen > gapHalf * 2 + th * 0.2) {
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
          if (lineLen > 1e-4) {
            if (eff.flipArrows) {
              const tail = Math.max(arrSz * 1.4, th * 0.8);
              const out1 = { x: geom.d1.x - ux * tail, y: geom.d1.y - uy * tail };
              const out2 = { x: geom.d2.x + ux * tail, y: geom.d2.y + uy * tail };
              if (!eff.suppressDimLine1) {
                out.push(`<line x1="${out1.x.toFixed(3)}" y1="${(-out1.y).toFixed(3)}" x2="${geom.d1.x.toFixed(3)}" y2="${(-geom.d1.y).toFixed(3)}" stroke="${escapeXml(dimLineClr)}" stroke-width="${sw}" fill="none" />`);
                pushDimArrowSvg(out1, geom.d1, eff.arrowStyle);
              }
              if (!eff.suppressDimLine2) {
                out.push(`<line x1="${geom.d2.x.toFixed(3)}" y1="${(-geom.d2.y).toFixed(3)}" x2="${out2.x.toFixed(3)}" y2="${(-out2.y).toFixed(3)}" stroke="${escapeXml(dimLineClr)}" stroke-width="${sw}" fill="none" />`);
                pushDimArrowSvg(out2, geom.d2, eff.arrowStyle2 ?? eff.arrowStyle);
              }
            } else {
              if (!eff.suppressDimLine1) pushDimArrowSvg(geom.d2, geom.d1, eff.arrowStyle);
              if (!eff.suppressDimLine2) pushDimArrowSvg(geom.d1, geom.d2, eff.arrowStyle2 ?? eff.arrowStyle);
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
          if (ent.subtype === 'radius' || ent.subtype === 'diameter') {
            const radArrow = eff.leaderArrowStyle || eff.arrowStyle;
            pushDimArrowSvg(ent.p1, ent.p2, radArrow);
            if (ent.subtype === 'diameter') {
              const opp = { x: 2 * ent.p1.x - ent.p2.x, y: 2 * ent.p1.y - ent.p2.y };
              pushDimArrowSvg(ent.p1, opp, radArrow);
            }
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
    if (ent.isMarkup && doc.settings.showMarkups === false) continue;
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
  let lastCtrlX = 0;
  let lastCtrlY = 0;
  let lastCmd = '';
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
          lastCtrlX = x2;
          lastCtrlY = y2;
          lastCmd = 'C';
          cx = x3;
          cy = y3;
        }
        break;
      }
      case 'S':
      case 's': {
        const rel = cmd === 's';
        while (isNumNext()) {
          const x0 = cx;
          const y0 = cy;
          const x1 = lastCmd === 'C' || lastCmd === 'S' ? 2 * x0 - lastCtrlX : x0;
          const y1 = lastCmd === 'C' || lastCmd === 'S' ? 2 * y0 - lastCtrlY : y0;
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
          lastCtrlX = x2;
          lastCtrlY = y2;
          lastCmd = 'S';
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
          lastCtrlX = x1;
          lastCtrlY = y1;
          lastCmd = 'Q';
          cx = x2;
          cy = y2;
        }
        break;
      }
      case 'T':
      case 't': {
        const rel = cmd === 't';
        while (isNumNext()) {
          const x0 = cx;
          const y0 = cy;
          const x1 = lastCmd === 'Q' || lastCmd === 'T' ? 2 * x0 - lastCtrlX : x0;
          const y1 = lastCmd === 'Q' || lastCmd === 'T' ? 2 * y0 - lastCtrlY : y0;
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
          lastCtrlX = x1;
          lastCtrlY = y1;
          lastCmd = 'T';
          cx = x2;
          cy = y2;
        }
        break;
      }
      case 'A':
      case 'a': {
        const rel = cmd === 'a';
        while (isNumNext()) {
          let rx = Math.abs(nextNum());
          let ry = Math.abs(nextNum());
          const xAxisRotDeg = nextNum();
          const largeArc = nextNum() !== 0;
          const sweep = nextNum() !== 0;
          const x2 = nextNum() + (rel ? cx : 0);
          const y2 = nextNum() + (rel ? cy : 0);
          const x1 = cx;
          const y1 = cy;
          if (Math.hypot(x2 - x1, y2 - y1) > 1e-6 && rx > 1e-6 && ry > 1e-6) {
            // W3C SVG endpoint-to-center parameterization
            const phi = (xAxisRotDeg * Math.PI) / 180;
            const cosP = Math.cos(phi);
            const sinP = Math.sin(phi);
            const dx2 = (x1 - x2) / 2;
            const dy2 = (y1 - y2) / 2;
            const x1p = cosP * dx2 + sinP * dy2;
            const y1p = -sinP * dx2 + cosP * dy2;
            const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
            if (lam > 1) {
              const sLam = Math.sqrt(lam);
              rx *= sLam;
              ry *= sLam;
            }
            const rx2 = rx * rx;
            const ry2 = ry * ry;
            const x1p2 = x1p * x1p;
            const y1p2 = y1p * y1p;
            const num = Math.max(0, rx2 * ry2 - rx2 * y1p2 - ry2 * x1p2);
            const den = Math.max(1e-12, rx2 * y1p2 + ry2 * x1p2);
            const factor = (largeArc === sweep ? -1 : 1) * Math.sqrt(num / den);
            const cxp = factor * ((rx * y1p) / ry);
            const cyp = factor * (-(ry * x1p) / rx);
            const acx = cosP * cxp - sinP * cyp + (x1 + x2) / 2;
            const acy = sinP * cxp + cosP * cyp + (y1 + y2) / 2;
            const vecAng = (ux: number, uy: number, vx: number, vy: number) => {
              const dot = ux * vx + uy * vy;
              const mag = Math.max(1e-12, Math.hypot(ux, uy) * Math.hypot(vx, vy));
              const a = Math.acos(Math.max(-1, Math.min(1, dot / mag)));
              return ux * vy - uy * vx < 0 ? -a : a;
            };
            const th1 = vecAng(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
            let dTh = vecAng(
              (x1p - cxp) / rx,
              (y1p - cyp) / ry,
              (-x1p - cxp) / rx,
              (-y1p - cyp) / ry
            );
            if (!sweep && dTh > 0) dTh -= Math.PI * 2;
            if (sweep && dTh < 0) dTh += Math.PI * 2;
            const segs = Math.max(6, Math.min(36, Math.ceil((Math.abs(dTh) / (Math.PI * 2)) * 24)));
            for (let s = 1; s <= segs; s++) {
              const ang = th1 + (dTh * s) / segs;
              const ex = rx * Math.cos(ang);
              const ey = ry * Math.sin(ang);
              current.push({
                x: acx + cosP * ex - sinP * ey,
                y: acy + sinP * ex + cosP * ey,
              });
            }
          } else {
            current.push({ x: x2, y: y2 });
          }
          cx = x2;
          cy = y2;
          lastCmd = 'A';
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
        lastCmd = 'Z';
        cmd = '';
        break;
      }
      default: {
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
      plot: true,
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

function pdfBytesToLatin1(bytes: Uint8Array): string {
  const chunks: string[] = [];
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    const slice = bytes.subarray(i, Math.min(i + step, bytes.length));
    chunks.push(String.fromCharCode(...slice));
  }
  return chunks.join('');
}

function latin1ToBytes(str: string): Uint8Array {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    out[i] = str.charCodeAt(i) & 0xff;
  }
  return out;
}

function decodeAsciiHexBytes(bytes: Uint8Array): Uint8Array {
  const out: number[] = [];
  let hi: number | null = null;
  for (let i = 0; i < bytes.length; i++) {
    const ch = bytes[i];
    if (ch === 0x3e) break; // '>' EOD
    let nibble = -1;
    if (ch >= 48 && ch <= 57) nibble = ch - 48;
    else if (ch >= 65 && ch <= 70) nibble = ch - 55;
    else if (ch >= 97 && ch <= 102) nibble = ch - 87;
    else continue;
    if (hi === null) {
      hi = nibble;
    } else {
      out.push((hi << 4) | nibble);
      hi = null;
    }
  }
  if (hi !== null) out.push(hi << 4);
  return new Uint8Array(out);
}

function decodeAscii85Bytes(bytes: Uint8Array): Uint8Array {
  const text = pdfBytesToLatin1(bytes);
  const start = text.startsWith('<~') ? 2 : 0;
  const digits: number[] = [];
  const out: number[] = [];
  const flushTuple = (tuple: number[], count: number) => {
    let val = 0;
    for (let i = 0; i < 5; i++) {
      val = val * 85 + (i < count ? tuple[i] : 84);
    }
    const emitCount = count - 1;
    if (emitCount >= 1) out.push((val >>> 24) & 0xff);
    if (emitCount >= 2) out.push((val >>> 16) & 0xff);
    if (emitCount >= 3) out.push((val >>> 8) & 0xff);
    if (emitCount >= 4) out.push(val & 0xff);
  };
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (ch === '~' && text[i + 1] === '>') break;
    if (ch <= ' ') continue;
    if (ch === 'z' && digits.length === 0) {
      out.push(0, 0, 0, 0);
      continue;
    }
    const code = ch.charCodeAt(0);
    if (code < 33 || code > 117) continue;
    digits.push(code - 33);
    if (digits.length === 5) {
      flushTuple(digits, 5);
      digits.length = 0;
    }
  }
  if (digits.length >= 2) {
    flushTuple(digits, digits.length);
  }
  return new Uint8Array(out);
}

function decodeRunLengthBytes(bytes: Uint8Array): Uint8Array {
  const out: number[] = [];
  let i = 0;
  while (i < bytes.length) {
    const len = bytes[i++];
    if (len === 128) break;
    if (len < 128) {
      const count = len + 1;
      for (let k = 0; k < count && i < bytes.length; k++) {
        out.push(bytes[i++]);
      }
    } else {
      const count = 257 - len;
      if (i >= bytes.length) break;
      const val = bytes[i++];
      for (let k = 0; k < count; k++) {
        out.push(val);
      }
    }
  }
  return new Uint8Array(out);
}

function extractPdfFilterChain(dict: string): string[] {
  const arrMatch = /\/Filter\s*\[([^\]]+)\]/i.exec(dict);
  if (arrMatch) {
    return Array.from(arrMatch[1].matchAll(/\/([A-Za-z0-9]+)/g)).map((m) => m[1]);
  }
  const singleMatch = /\/Filter\s*\/([A-Za-z0-9]+)/i.exec(dict);
  return singleMatch ? [singleMatch[1]] : [];
}

async function decodePdfStreamWithFilters(rawData: string, dict: string): Promise<Uint8Array | null> {
  let bytes = latin1ToBytes(rawData);
  const filters = extractPdfFilterChain(dict);
  for (const f of filters) {
    const lower = f.toLowerCase();
    if (lower === 'flatedecode' || lower === 'fl') {
      const inflated = await inflatePdfBytes(bytes);
      if (!inflated) return null;
      bytes = inflated;
    } else if (lower === 'asciihexdecode' || lower === 'ahx') {
      bytes = decodeAsciiHexBytes(bytes);
    } else if (lower === 'ascii85decode' || lower === 'a85') {
      bytes = decodeAscii85Bytes(bytes);
    } else if (lower === 'runlengthdecode' || lower === 'rl') {
      bytes = decodeRunLengthBytes(bytes);
    } else {
      return null;
    }
  }
  return bytes;
}

async function inflatePdfBytes(compressed: Uint8Array): Promise<Uint8Array | null> {
  if (typeof process !== 'undefined' && process.versions?.node) {
    try {
      const nodeZlibId = ['node', 'zlib'].join(':');
      const zlib = (await import(/* @vite-ignore */ nodeZlibId)) as typeof import('node:zlib');
      try {
        return new Uint8Array(zlib.inflateSync(compressed));
      } catch {
        return new Uint8Array(zlib.inflateRawSync(compressed));
      }
    } catch {
      // Fall through to Web DecompressionStream
    }
  }

  if (typeof DecompressionStream !== 'undefined') {
    for (const fmt of ['deflate', 'deflate-raw'] as const) {
      try {
        const ds = new DecompressionStream(fmt);
        const resPromise = new Response(ds.readable).arrayBuffer();
        const writer = ds.writable.getWriter();
        const copy = new Uint8Array(compressed.byteLength);
        copy.set(compressed);
        await writer.write(copy);
        await writer.close();
        const res = await resPromise;
        if (res.byteLength > 0) return new Uint8Array(res);
      } catch {
        // Try next compression format
      }
    }
  }

  if (typeof process !== 'undefined' && process.versions?.node) {
    try {
      const nodeZlibId = ['node', 'zlib'].join(':');
      const zlib = (await import(/* @vite-ignore */ nodeZlibId)) as typeof import('node:zlib');
      try {
        return new Uint8Array(zlib.inflateSync(compressed));
      } catch {
        return new Uint8Array(zlib.inflateRawSync(compressed));
      }
    } catch {
      return null;
    }
  }

  return null;
}

function rgbFloatToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
  const hex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${hex(clamp(r))}${hex(clamp(g))}${hex(clamp(b))}`;
}

function isNearBlackHex(hex: string): boolean {
  if (!hex || !hex.startsWith('#') || hex.length < 7) return false;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return r <= 28 && g <= 28 && b <= 28;
}

type PdfToken =
  | { kind: 'num'; value: number }
  | { kind: 'str'; value: string }
  | { kind: 'name'; value: string }
  | { kind: 'op'; value: string }
  | { kind: 'delim'; value: '[' | ']' | '<<' | '>>' };

function tokenizePdfContent(streamText: string): PdfToken[] {
  const tokens: PdfToken[] = [];
  const len = streamText.length;
  let i = 0;

  while (i < len) {
    const ch = streamText[i];
    if (ch <= ' ') {
      i++;
      continue;
    }
    if (ch === '%') {
      while (i < len && streamText[i] !== '\n' && streamText[i] !== '\r') i++;
      continue;
    }
    if (ch === '(') {
      i++;
      let depth = 1;
      let str = '';
      while (i < len && depth > 0) {
        const c = streamText[i++];
        if (c === '\\' && i < len) {
          const esc = streamText[i++];
          if (esc === 'n') str += '\n';
          else if (esc === 'r') str += '\r';
          else if (esc === 't') str += '\t';
          else if (esc === 'b') str += '\b';
          else if (esc === 'f') str += '\f';
          else if (esc >= '0' && esc <= '7') {
            let oct = esc;
            for (let k = 0; k < 2 && i < len && streamText[i] >= '0' && streamText[i] <= '7'; k++) {
              oct += streamText[i++];
            }
            str += String.fromCharCode(parseInt(oct, 8));
          } else {
            str += esc;
          }
        } else if (c === '(') {
          depth++;
          str += c;
        } else if (c === ')') {
          depth--;
          if (depth > 0) str += c;
        } else {
          str += c;
        }
      }
      tokens.push({ kind: 'str', value: str });
      continue;
    }
    if (ch === '<') {
      if (streamText[i + 1] === '<') {
        tokens.push({ kind: 'delim', value: '<<' });
        i += 2;
        continue;
      }
      i++;
      let hex = '';
      while (i < len && streamText[i] !== '>') {
        const hc = streamText[i++];
        if (!/\s/.test(hc)) hex += hc;
      }
      if (streamText[i] === '>') i++;
      let decoded = '';
      for (let h = 0; h + 1 < hex.length; h += 2) {
        const code = parseInt(hex.slice(h, h + 2), 16);
        if (Number.isFinite(code) && code >= 32 && code <= 126) decoded += String.fromCharCode(code);
      }
      tokens.push({ kind: 'str', value: decoded });
      continue;
    }
    if (ch === '>' && streamText[i + 1] === '>') {
      tokens.push({ kind: 'delim', value: '>>' });
      i += 2;
      continue;
    }
    if (ch === '[' || ch === ']') {
      tokens.push({ kind: 'delim', value: ch });
      i++;
      continue;
    }
    if (ch === '/') {
      i++;
      let name = '';
      while (i < len && !/[\s()<>[\]{}/%]/.test(streamText[i])) {
        name += streamText[i++];
      }
      tokens.push({ kind: 'name', value: name });
      continue;
    }

    let word = '';
    while (i < len && !/[\s()<>[\]{}/%]/.test(streamText[i])) {
      word += streamText[i++];
    }
    if (word) {
      if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(word)) {
        const num = parseFloat(word);
        if (Number.isFinite(num)) {
          tokens.push({ kind: 'num', value: num });
          continue;
        }
      }
      tokens.push({ kind: 'op', value: word });
    }
  }
  return tokens;
}

interface PdfGraphicsState {
  ctm: Mat2D;
  strokeColor: string;
  fillColor: string;
  lineWidth: number;
  linetype: 'BYLAYER' | 'BYBLOCK' | LinetypeName;
  fontSize: number;
}

interface PdfSubpath {
  points: Point2D[];
  closed: boolean;
}

function classifyPdfDashPattern(pattern: number[]): 'BYLAYER' | LinetypeName {
  if (pattern.length === 0) return 'BYLAYER';
  if (pattern.length >= 6) return 'Phantom';
  if (pattern.length >= 4) return 'Center';
  if (pattern[0] <= 3.5) return 'Hidden';
  return 'Dashed';
}

function parsePdfContentStreamIntoDoc(
  streamText: string,
  doc: DrawingDocument,
  layer: Layer,
  importScale = 1
): void {
  const tokens = tokenizePdfContent(streamText);
  if (tokens.length === 0) return;

  const s0 = Number.isFinite(importScale) && importScale > 0 ? importScale : 1;
  const baseMat: Mat2D = { a: s0, b: 0, c: 0, d: s0, e: 0, f: 0 };

  const stack: PdfGraphicsState[] = [];
  let state: PdfGraphicsState = {
    ctm: { ...baseMat },
    strokeColor: 'BYLAYER',
    fillColor: 'BYLAYER',
    lineWidth: -1,
    linetype: 'BYLAYER',
    fontSize: 12,
  };

  let subpaths: PdfSubpath[] = [];
  let activeSubpath: Point2D[] = [];
  let curLocal: Point2D = { x: 0, y: 0 };
  let startLocal: Point2D = { x: 0, y: 0 };
  let hasCur = false;

  let inTextBlock = false;
  let textMat: Mat2D = IDENTITY_MAT;
  let textLeading = 14;

  const operands: PdfToken[] = [];
  let arrayOpenIdx: number | null = null;
  let lastArrayNumbers: number[] = [];

  const popNumbers = (count: number): number[] | null => {
    if (operands.length < count) return null;
    const slice = operands.slice(operands.length - count);
    if (!slice.every((t) => t.kind === 'num')) return null;
    operands.length -= count;
    return slice.map((t) => (t as { kind: 'num'; value: number }).value);
  };

  const flushActiveSubpath = (closed = false) => {
    if (activeSubpath.length >= 2) {
      subpaths.push({ points: activeSubpath, closed });
    }
    activeSubpath = [];
  };

  const emitCurrentPath = (mode: 'stroke' | 'fill' | 'both', closeOpen = false) => {
    if (closeOpen && activeSubpath.length >= 2) {
      subpaths.push({ points: activeSubpath, closed: true });
      activeSubpath = [];
    } else {
      flushActiveSubpath(false);
    }

    const col =
      mode === 'fill'
        ? state.fillColor
        : state.strokeColor !== 'BYLAYER'
          ? state.strokeColor
          : state.fillColor;

    for (const sp of subpaths) {
      if (sp.points.length < 2) continue;
      if (!sp.closed && sp.points.length === 2) {
        const [p1, p2] = sp.points;
        if (Math.hypot(p2.x - p1.x, p2.y - p1.y) > 1e-5) {
          doc.entities.push({
            id: createId('line'),
            type: 'line',
            layerId: layer.id,
            color: col,
            linetype: state.linetype,
            lineweight: state.lineWidth,
            transparency: 0,
            p1,
            p2,
          });
        }
      } else {
        doc.entities.push({
          id: createId('pline'),
          type: 'polyline',
          layerId: layer.id,
          color: col,
          linetype: state.linetype,
          lineweight: state.lineWidth,
          transparency: 0,
          points: sp.points,
          closed: sp.closed || mode === 'fill',
        });
      }
    }
    subpaths = [];
    activeSubpath = [];
    hasCur = false;
  };

  const normalizeColorHex = (hex: string): string =>
    isNearBlackHex(hex) ? 'BYLAYER' : hex;

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok.kind === 'delim') {
      if (tok.value === '[') {
        arrayOpenIdx = operands.length;
        lastArrayNumbers = [];
      } else if (tok.value === ']' && arrayOpenIdx !== null) {
        const items = operands.splice(arrayOpenIdx);
        arrayOpenIdx = null;
        lastArrayNumbers = items
          .filter((item): item is { kind: 'num'; value: number } => item.kind === 'num')
          .map((item) => item.value);
        const joined = items
          .filter((item): item is { kind: 'str'; value: string } => item.kind === 'str')
          .map((item) => item.value)
          .join('');
        if (joined || items.every((item) => item.kind !== 'num')) {
          operands.push({ kind: 'str', value: joined });
        }
      }
      continue;
    }

    if (tok.kind !== 'op') {
      operands.push(tok);
      continue;
    }

    const op = tok.value;
    switch (op) {
      case 'q': {
        stack.push({ ...state, ctm: { ...state.ctm } });
        break;
      }
      case 'Q': {
        const prev = stack.pop();
        if (prev) state = prev;
        break;
      }
      case 'cm': {
        const nums = popNumbers(6);
        if (nums) {
          state.ctm = mulMat(state.ctm, {
            a: nums[0],
            b: nums[1],
            c: nums[2],
            d: nums[3],
            e: nums[4],
            f: nums[5],
          });
        }
        break;
      }
      case 'w': {
        const nums = popNumbers(1);
        if (nums) {
          state.lineWidth = nums[0] > 0 ? Math.min(2.11, Math.max(0.05, nums[0] * 0.35)) : -1;
        }
        break;
      }
      case 'd': {
        popNumbers(1);
        state.linetype = classifyPdfDashPattern(lastArrayNumbers);
        lastArrayNumbers = [];
        break;
      }
      case 'RG': {
        const nums = popNumbers(3);
        if (nums) state.strokeColor = normalizeColorHex(rgbFloatToHex(nums[0], nums[1], nums[2]));
        break;
      }
      case 'rg': {
        const nums = popNumbers(3);
        if (nums) state.fillColor = normalizeColorHex(rgbFloatToHex(nums[0], nums[1], nums[2]));
        break;
      }
      case 'G': {
        const nums = popNumbers(1);
        if (nums) state.strokeColor = normalizeColorHex(rgbFloatToHex(nums[0], nums[0], nums[0]));
        break;
      }
      case 'g': {
        const nums = popNumbers(1);
        if (nums) state.fillColor = normalizeColorHex(rgbFloatToHex(nums[0], nums[0], nums[0]));
        break;
      }
      case 'K': {
        const nums = popNumbers(4);
        if (nums) {
          const [c, m, y, k] = nums;
          state.strokeColor = normalizeColorHex(
            rgbFloatToHex((1 - c) * (1 - k), (1 - m) * (1 - k), (1 - y) * (1 - k))
          );
        }
        break;
      }
      case 'k': {
        const nums = popNumbers(4);
        if (nums) {
          const [c, m, y, k] = nums;
          state.fillColor = normalizeColorHex(
            rgbFloatToHex((1 - c) * (1 - k), (1 - m) * (1 - k), (1 - y) * (1 - k))
          );
        }
        break;
      }
      case 'm': {
        const nums = popNumbers(2);
        if (nums) {
          flushActiveSubpath(false);
          curLocal = { x: nums[0], y: nums[1] };
          startLocal = { ...curLocal };
          activeSubpath = [applyMat(state.ctm, curLocal)];
          hasCur = true;
        }
        break;
      }
      case 'l': {
        const nums = popNumbers(2);
        if (nums) {
          curLocal = { x: nums[0], y: nums[1] };
          if (!hasCur) {
            startLocal = { ...curLocal };
            hasCur = true;
          }
          activeSubpath.push(applyMat(state.ctm, curLocal));
        }
        break;
      }
      case 'c': {
        const nums = popNumbers(6);
        if (nums && hasCur) {
          const p0 = curLocal;
          const p1 = { x: nums[0], y: nums[1] };
          const p2 = { x: nums[2], y: nums[3] };
          const p3 = { x: nums[4], y: nums[5] };
          for (let s = 1; s <= 10; s++) {
            const t = s / 10;
            const mt = 1 - t;
            activeSubpath.push(
              applyMat(state.ctm, {
                x: mt * mt * mt * p0.x + 3 * mt * mt * t * p1.x + 3 * mt * t * t * p2.x + t * t * t * p3.x,
                y: mt * mt * mt * p0.y + 3 * mt * mt * t * p1.y + 3 * mt * t * t * p2.y + t * t * t * p3.y,
              })
            );
          }
          curLocal = p3;
        }
        break;
      }
      case 'v': {
        const nums = popNumbers(4);
        if (nums && hasCur) {
          const p0 = curLocal;
          const p1 = curLocal;
          const p2 = { x: nums[0], y: nums[1] };
          const p3 = { x: nums[2], y: nums[3] };
          for (let s = 1; s <= 10; s++) {
            const t = s / 10;
            const mt = 1 - t;
            activeSubpath.push(
              applyMat(state.ctm, {
                x: mt * mt * mt * p0.x + 3 * mt * mt * t * p1.x + 3 * mt * t * t * p2.x + t * t * t * p3.x,
                y: mt * mt * mt * p0.y + 3 * mt * mt * t * p1.y + 3 * mt * t * t * p2.y + t * t * t * p3.y,
              })
            );
          }
          curLocal = p3;
        }
        break;
      }
      case 'y': {
        const nums = popNumbers(4);
        if (nums && hasCur) {
          const p0 = curLocal;
          const p1 = { x: nums[0], y: nums[1] };
          const p3 = { x: nums[2], y: nums[3] };
          const p2 = p3;
          for (let s = 1; s <= 10; s++) {
            const t = s / 10;
            const mt = 1 - t;
            activeSubpath.push(
              applyMat(state.ctm, {
                x: mt * mt * mt * p0.x + 3 * mt * mt * t * p1.x + 3 * mt * t * t * p2.x + t * t * t * p3.x,
                y: mt * mt * mt * p0.y + 3 * mt * mt * t * p1.y + 3 * mt * t * t * p2.y + t * t * t * p3.y,
              })
            );
          }
          curLocal = p3;
        }
        break;
      }
      case 're': {
        const nums = popNumbers(4);
        if (nums) {
          flushActiveSubpath(false);
          const [rx, ry, rw, rh] = nums;
          subpaths.push({
            points: [
              applyMat(state.ctm, { x: rx, y: ry }),
              applyMat(state.ctm, { x: rx + rw, y: ry }),
              applyMat(state.ctm, { x: rx + rw, y: ry + rh }),
              applyMat(state.ctm, { x: rx, y: ry + rh }),
            ],
            closed: true,
          });
          curLocal = { x: rx, y: ry };
          startLocal = { ...curLocal };
          hasCur = true;
        }
        break;
      }
      case 'h': {
        flushActiveSubpath(true);
        curLocal = { ...startLocal };
        break;
      }
      case 'S':
        emitCurrentPath('stroke', false);
        break;
      case 's':
        emitCurrentPath('stroke', true);
        break;
      case 'f':
      case 'F':
      case 'f*':
        emitCurrentPath('fill', true);
        break;
      case 'B':
      case 'B*':
        emitCurrentPath('both', false);
        break;
      case 'b':
      case 'b*':
        emitCurrentPath('both', true);
        break;
      case 'n':
        subpaths = [];
        activeSubpath = [];
        hasCur = false;
        break;
      case 'BT':
        inTextBlock = true;
        textMat = IDENTITY_MAT;
        break;
      case 'ET':
        inTextBlock = false;
        break;
      case 'Tf': {
        const nums = popNumbers(1);
        if (nums && nums[0] > 0) state.fontSize = nums[0];
        if (operands.length > 0 && operands[operands.length - 1].kind === 'name') {
          operands.pop();
        }
        break;
      }
      case 'TL': {
        const nums = popNumbers(1);
        if (nums) textLeading = nums[0];
        break;
      }
      case 'Tm': {
        const nums = popNumbers(6);
        if (nums) {
          textMat = { a: nums[0], b: nums[1], c: nums[2], d: nums[3], e: nums[4], f: nums[5] };
        }
        break;
      }
      case 'Td':
      case 'TD': {
        const nums = popNumbers(2);
        if (nums) {
          if (op === 'TD') textLeading = -nums[1];
          textMat = mulMat(textMat, { a: 1, b: 0, c: 0, d: 1, e: nums[0], f: nums[1] });
        }
        break;
      }
      case 'T*':
        textMat = mulMat(textMat, { a: 1, b: 0, c: 0, d: 1, e: 0, f: -textLeading });
        break;
      case 'Tj':
      case 'TJ':
      case "'": {
        if (op === "'") {
          textMat = mulMat(textMat, { a: 1, b: 0, c: 0, d: 1, e: 0, f: -textLeading });
        }
        const txtTok = operands.pop();
        if (inTextBlock && txtTok && txtTok.kind === 'str') {
          const clean = txtTok.value.replace(/\s+/g, ' ').trim();
          if (clean) {
            const worldMat = mulMat(state.ctm, textMat);
            const pos = applyMat(worldMat, { x: 0, y: 0 });
            const scaleY = Math.hypot(worldMat.c, worldMat.d) || 1;
            const rot = (Math.atan2(worldMat.b, worldMat.a) * 180) / Math.PI;
            doc.entities.push({
              id: createId('txt'),
              type: 'text',
              layerId: layer.id,
              color: state.fillColor !== 'BYLAYER' ? state.fillColor : state.strokeColor,
              linetype: 'BYLAYER',
              lineweight: -1,
              transparency: 0,
              position: pos,
              text: clean,
              height: Math.max(1.5, Math.abs(state.fontSize * scaleY)),
              rotation: Number.isFinite(rot) ? rot : 0,
              align: 'left',
              styleId: 'txt_standard',
            });
          }
        }
        break;
      }
      default:
        break;
    }

    operands.length = 0;
  }
}

function extractPdfStreamBlocks(latin1Pdf: string): Array<{ dict: string; rawData: string }> {
  const blocks: Array<{ dict: string; rawData: string }> = [];
  let cursor = 0;

  while (cursor < latin1Pdf.length) {
    const streamPos = latin1Pdf.indexOf('stream', cursor);
    if (streamPos === -1) break;

    const afterKw = latin1Pdf[streamPos + 6];
    if (afterKw !== '\n' && afterKw !== '\r') {
      cursor = streamPos + 6;
      continue;
    }
    const prevCh = streamPos > 0 ? latin1Pdf[streamPos - 1] : ' ';
    if (!/[\s>\]]/.test(prevCh)) {
      cursor = streamPos + 6;
      continue;
    }

    let dataStart = streamPos + 6;
    if (latin1Pdf[dataStart] === '\r' && latin1Pdf[dataStart + 1] === '\n') {
      dataStart += 2;
    } else if (latin1Pdf[dataStart] === '\n' || latin1Pdf[dataStart] === '\r') {
      dataStart += 1;
    }

    const endPos = latin1Pdf.indexOf('endstream', dataStart);
    if (endPos === -1) break;

    let dataEnd = endPos;
    if (dataEnd > dataStart && latin1Pdf[dataEnd - 1] === '\n') dataEnd--;
    if (dataEnd > dataStart && latin1Pdf[dataEnd - 1] === '\r') dataEnd--;

    const lookbackStart = Math.max(0, streamPos - 600);
    const dictSlice = latin1Pdf.slice(lookbackStart, streamPos);
    const dictOpen = dictSlice.lastIndexOf('<<');
    const dict = dictOpen >= 0 ? dictSlice.slice(dictOpen) : '';

    blocks.push({
      dict,
      rawData: latin1Pdf.slice(dataStart, dataEnd),
    });
    cursor = endPos + 9;
  }

  return blocks;
}

export interface PdfImportOptions {
  scale?: number;
  pageNumber?: number;
  layerPrefix?: string;
}

export async function importFromPdf(
  pdfInput: Uint8Array | ArrayBuffer | string,
  filename = 'Imported.pdf',
  options: PdfImportOptions = {}
): Promise<DxfConversionReport> {
  const rawBytes =
    typeof pdfInput === 'string'
      ? latin1ToBytes(pdfInput)
      : pdfInput instanceof Uint8Array
        ? pdfInput
        : new Uint8Array(pdfInput);

  const latin1 = typeof pdfInput === 'string' ? pdfInput : pdfBytesToLatin1(rawBytes);
  const trimmed = latin1.trim();
  const isPdfHeader = latin1.includes('%PDF-');
  const isStructuredText =
    trimmed.startsWith('{') || trimmed.startsWith('[') || trimmed.startsWith('<');
  const firstMoveIdx = isPdfHeader || isStructuredText ? -1 : trimmed.search(/\b(?:m|l|c|re)\b/);
  const hasStrokeOp =
    firstMoveIdx >= 0 && /\b(?:S|s|f|F|B|b)\b/.test(trimmed.slice(firstMoveIdx));
  const looksLikeRawContentStream = !isPdfHeader && !isStructuredText && hasStrokeOp;

  if (!isPdfHeader && !looksLikeRawContentStream) {
    throw new Error('Invalid PDF file: %PDF- header not found.');
  }

  const doc = createBlankMetricDocument(filename.replace(/\.pdf$/i, '.cadmaster'));
  doc.entities = [];
  const warnings: string[] = [];
  const importScale = options.scale && options.scale > 0 ? options.scale : 1;
  const layerPrefix = options.layerPrefix?.trim() || 'PDF_STREAM';

  const ensurePdfLayer = (name: string): Layer => {
    const existing = doc.layers.find((l) => l.name.toUpperCase() === name.toUpperCase());
    if (existing) return existing;
    const created: Layer = {
      id: name,
      name,
      color: '#ffffff',
      linetype: 'Continuous',
      lineweight: 0.25,
      transparency: 0,
      visible: true,
      frozen: false,
      locked: false,
    };
    doc.layers.push(created);
    return created;
  };

  if (looksLikeRawContentStream) {
    parsePdfContentStreamIntoDoc(latin1, doc, doc.layers[0], importScale);
  } else {
    const blocks = extractPdfStreamBlocks(latin1);
    let streamIdx = 0;

    for (const block of blocks) {
      if (
        /\/Subtype\s*\/Image\b/i.test(block.dict) ||
        /\/Type\s*\/XRef\b/i.test(block.dict) ||
        /\/Type\s*\/ObjStm\b/i.test(block.dict) ||
        /\/Length1\b/i.test(block.dict)
      ) {
        continue;
      }

      let decodedText = block.rawData;
      const filters = extractPdfFilterChain(block.dict);
      if (filters.length > 0) {
        const decodedBytes = await decodePdfStreamWithFilters(block.rawData, block.dict);
        if (!decodedBytes) {
          warnings.push(`Skipped stream using unsupported/corrupt filter (${filters.join(', ')}).`);
          continue;
        }
        decodedText = pdfBytesToLatin1(decodedBytes);
      }

      if (!/\b(?:m|l|c|v|y|re|S|s|f|F|B|b|Tj|TJ)\b/.test(decodedText)) {
        continue;
      }

      streamIdx++;
      if (options.pageNumber && options.pageNumber > 0 && streamIdx !== options.pageNumber) {
        continue;
      }

      const targetLayer =
        streamIdx <= 1 && !options.layerPrefix
          ? doc.layers[0]
          : ensurePdfLayer(`${layerPrefix}_${streamIdx}`);
      parsePdfContentStreamIntoDoc(decodedText, doc, targetLayer, importScale);
    }

    if (doc.entities.length === 0) {
      warnings.push(
        options.pageNumber
          ? `No editable vector paths found on PDF page/stream #${options.pageNumber}.`
          : 'No editable vector paths found in PDF (file may contain only raster/scanned images or unsupported compression).'
      );
    }
  }

  const populatedLayers = new Set(doc.entities.map((e) => e.layerId));

  return {
    document: doc,
    importedEntities: doc.entities.length,
    importedLayers: populatedLayers.size,
    importedBlocks: 0,
    warnings,
    skippedTypes: {},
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
