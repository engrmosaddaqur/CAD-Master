import {
  formatDimensionText,
  getDimensionGeometry,
  getDocumentBBox,
  getEntitySegments,
  getSplinePoints,
  polarPoint,
  radToDeg,
} from './math';
import {
  generateHatchWorldSegments,
  getTableGridAndTextGeometry,
  tessellatePolylinePoints,
} from './drawingTools';
import { buildTagShapePolygon, computeLeaderLayout } from './leaderGeometry';
import type {
  CadEntity,
  DimensionStyle,
  DrawingDocument,
  Layer,
  PageSetup,
  PaperSizeName,
  Point2D,
} from './types';

export const PAPER_DIMENSIONS_MM: Record<PaperSizeName, { width: number; height: number }> = {
  A4: { width: 210, height: 297 },
  A3: { width: 297, height: 420 },
  A2: { width: 420, height: 594 },
  A1: { width: 594, height: 841 },
  A0: { width: 841, height: 1189 },
};

const MM_TO_PT = 72 / 25.4;

function hexToRgbNorm(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return [0, 0, 0];
  const r = parseInt(m[1].slice(0, 2), 16) / 255;
  const g = parseInt(m[1].slice(2, 4), 16) / 255;
  const b = parseInt(m[1].slice(4, 6), 16) / 255;
  return [r, g, b];
}

function escapePdfText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function resolveEntityColor(ent: CadEntity, layerMap: Map<string, Layer>, monochrome: boolean): [number, number, number] {
  if (monochrome) return [0, 0, 0];
  const hex = ent.color === 'BYLAYER' ? layerMap.get(ent.layerId)?.color || '#000000' : ent.color;
  // White entities in dark Model Space plot as dark ink on white PDF paper
  if (hex.toLowerCase() === '#ffffff' || hex.toLowerCase() === '#f8fafc') return [0.05, 0.05, 0.05];
  const [r, g, b] = hexToRgbNorm(hex);
  // Darken very bright yellow/cyan slightly for crisp paper contrast
  return [r * 0.85, g * 0.85, b * 0.85];
}

function resolveEntityAlpha(ent: CadEntity, layerMap: Map<string, Layer>): number {
  const layerTrans = layerMap.get(ent.layerId)?.transparency ?? 0;
  const effectiveTrans = ent.transparency > 0 ? ent.transparency : layerTrans;
  const clamped = Math.max(0, Math.min(90, effectiveTrans));
  return Math.max(0.1, Number((1 - clamped / 100).toFixed(2)));
}

export function generateVectorPdf(doc: DrawingDocument, setup: PageSetup): Uint8Array {
  const basePaper = PAPER_DIMENSIONS_MM[setup.paperSize];
  const pageWmm = setup.orientation === 'landscape' ? basePaper.height : basePaper.width;
  const pageHmm = setup.orientation === 'landscape' ? basePaper.width : basePaper.height;
  const pageWpt = pageWmm * MM_TO_PT;
  const pageHpt = pageHmm * MM_TO_PT;

  const marginMm = 12;
  const titleBlockH = 22;
  const drawLeftPt = marginMm * MM_TO_PT;
  const drawBottomPt = (marginMm + titleBlockH + 4) * MM_TO_PT;
  const drawRightPt = (pageWmm - marginMm) * MM_TO_PT;
  const drawTopPt = (pageHmm - marginMm) * MM_TO_PT;
  const availW = drawRightPt - drawLeftPt;
  const availH = drawTopPt - drawBottomPt;

  const layerMap = new Map<string, Layer>();
  for (const l of doc.layers) layerMap.set(l.id, l);
  const dimStyleMap = new Map<string, DimensionStyle>();
  for (const s of doc.dimStyles) dimStyleMap.set(s.id, s);

  const visibleEntities = doc.entities.filter((e) => {
    if (e.isMarkup && doc.settings.showMarkups === false) return false;
    const l = layerMap.get(e.layerId);
    return !l || (l.visible && !l.frozen && l.plot !== false);
  });

  const activeLayout = doc.layouts.find((l) => l.id === doc.activeLayoutId) || doc.layouts[0];
  const ops: string[] = [];

  // Track ExtGState alpha entries so transparent layers/entities plot accurately
  const usedAlphaStates = new Map<string, number>();
  const ensureAlphaState = (alpha: number): string => {
    const pct = Math.max(10, Math.min(100, Math.round(alpha * 100)));
    const key = `GS${String(pct).padStart(3, '0')}`;
    if (!usedAlphaStates.has(key)) {
      usedAlphaStates.set(key, pct / 100);
    }
    return key;
  };
  ensureAlphaState(1);

  const emitPdfEntities = (
    entities: CadEntity[],
    toPdf: (p: Point2D) => [number, number],
    scalePtPerUnit: number
  ) => {
    const drawSegment = (a: Point2D, b: Point2D) => {
      const [x1, y1] = toPdf(a);
      const [x2, y2] = toPdf(b);
      ops.push(`${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
    };

    const tracePolygonPath = (pts: Point2D[]) => {
      if (pts.length < 3) return;
      const [x0, y0] = toPdf(pts[0]);
      ops.push(`${x0.toFixed(2)} ${y0.toFixed(2)} m`);
      for (let i = 1; i < pts.length; i++) {
        const [xi, yi] = toPdf(pts[i]);
        ops.push(`${xi.toFixed(2)} ${yi.toFixed(2)} l`);
      }
      ops.push('h');
    };

    const renderEntity = (ent: CadEntity) => {
      const [r, g, b] = resolveEntityColor(ent, layerMap, setup.colorMode === 'monochrome');
      const alpha = resolveEntityAlpha(ent, layerMap);
      const gsKey = ensureAlphaState(alpha);
      const lwMm = ent.lineweight > 0 ? ent.lineweight : layerMap.get(ent.layerId)?.lineweight ?? 0.25;
      const lwPt = setup.useLineweights ? Math.max(0.35, lwMm * MM_TO_PT * 0.9) : 0.6;
      ops.push(`/${gsKey} gs ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg ${lwPt.toFixed(2)} w`);

      const lt = ent.linetype === 'BYLAYER' ? layerMap.get(ent.layerId)?.linetype || 'Continuous' : ent.linetype;
      if (lt === 'Dashed' || lt === 'Hidden') ops.push('[5 3] 0 d');
      else if (lt === 'Center' || lt === 'DashDot') ops.push('[8 2 2 2] 0 d');
      else if (lt === 'Phantom') ops.push('[10 2 2 2 2 2] 0 d');
      else ops.push('[] 0 d');

      if (ent.type === 'polyline') {
        const pts = ent.bulges?.some((bv) => Math.abs(bv) > 1e-6)
          ? tessellatePolylinePoints(ent.points, ent.bulges, ent.closed, 8)
          : ent.points;
        if (pts.length >= 2) {
          if (ent.closed && ent.wipeout && pts.length >= 3) {
            ops.push('q 1.000 1.000 1.000 rg /GS100 gs');
            tracePolygonPath(pts);
            ops.push('f Q');
            ops.push(`/${gsKey} gs ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG`);
          } else if (ent.closed && ent.filled && pts.length >= 3) {
            tracePolygonPath(pts);
            ops.push('B');
            return;
          }
          const [x0, y0] = toPdf(pts[0]);
          ops.push(`${x0.toFixed(2)} ${y0.toFixed(2)} m`);
          for (let i = 1; i < pts.length; i++) {
            const [xi, yi] = toPdf(pts[i]);
            ops.push(`${xi.toFixed(2)} ${yi.toFixed(2)} l`);
          }
          ops.push(ent.closed ? 'h S' : 'S');
        }
        return;
      }

      if (ent.type === 'table') {
        const geom = getTableGridAndTextGeometry(ent);
        for (const cp of geom.cellPolys) {
          if (cp.fill && cp.corners.length >= 3) {
            const [fr, fg, fb] = setup.colorMode === 'monochrome' ? [0.9, 0.9, 0.9] : hexToRgbNorm(cp.fill);
            ops.push(`q ${fr.toFixed(3)} ${fg.toFixed(3)} ${fb.toFixed(3)} rg /GS030 gs`);
            tracePolygonPath(cp.corners);
            ops.push('f Q');
          }
        }
        ops.push(`/${gsKey} gs ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg`);
        for (const [a, bPt] of geom.lines) drawSegment(a, bPt);
        const rad = ((ent.rotation || 0) * Math.PI) / 180;
        const cRot = Math.cos(rad);
        const sRot = Math.sin(rad);
        for (const cell of geom.cellTexts) {
          const fontPt = Math.max(5, Math.min(20, cell.height * scalePtPerUnit));
          const [cx, cy] = toPdf(cell.center);
          const approxW = cell.text.length * fontPt * 0.56;
          const ox = -approxW / 2;
          const oy = -fontPt * 0.34;
          const tx = cx + ox * cRot - oy * sRot;
          const ty = cy + ox * sRot + oy * cRot;
          ops.push(
            `BT /F1 ${fontPt.toFixed(2)} Tf ${cRot.toFixed(4)} ${sRot.toFixed(4)} ${(-sRot).toFixed(4)} ${cRot.toFixed(4)} ${tx.toFixed(2)} ${ty.toFixed(2)} Tm (${escapePdfText(cell.text)}) Tj ET`
          );
        }
        return;
      }

      if (ent.type === 'leader') {
        const layout = computeLeaderLayout(ent, doc);
        const [lr, lg, lb] =
          setup.colorMode === 'monochrome'
            ? [0, 0, 0]
            : layout.leaderColor
              ? hexToRgbNorm(layout.leaderColor)
              : [r, g, b];
        const [tr, tg, tb] =
          setup.colorMode === 'monochrome'
            ? [0, 0, 0]
            : layout.textColor
              ? hexToRgbNorm(layout.textColor)
              : [r, g, b];
        ops.push(`q /${gsKey} gs ${lr.toFixed(3)} ${lg.toFixed(3)} ${lb.toFixed(3)} RG ${lr.toFixed(3)} ${lg.toFixed(3)} ${lb.toFixed(3)} rg`);
        for (const arm of layout.arms) {
          for (let i = 0; i < arm.strokePts.length - 1; i++) {
            drawSegment(arm.strokePts[i], arm.strokePts[i + 1]);
          }
          if (layout.hasArrowhead && layout.arrowStyle !== 'none') {
            const [tx, ty] = toPdf(arm.arrowTip);
            const [fx, fy] = toPdf(arm.arrowFrom);
            const ang = Math.atan2(ty - fy, tx - fx);
            const sz = Math.max(2, Math.min(14, layout.arrowSize * scalePtPerUnit));
            const spread = 0.28;
            if (layout.arrowStyle === 'tick') {
              const rad = sz * 0.55;
              const ta = ang + Math.PI / 4;
              ops.push(`${(tx - rad * Math.cos(ta)).toFixed(2)} ${(ty - rad * Math.sin(ta)).toFixed(2)} m ${(tx + rad * Math.cos(ta)).toFixed(2)} ${(ty + rad * Math.sin(ta)).toFixed(2)} l S`);
            } else {
              const x1 = tx - sz * Math.cos(ang - spread);
              const y1 = ty - sz * Math.sin(ang - spread);
              const x2 = tx - sz * Math.cos(ang + spread);
              const y2 = ty - sz * Math.sin(ang + spread);
              ops.push(
                layout.arrowStyle === 'open'
                  ? `${x1.toFixed(2)} ${y1.toFixed(2)} m ${tx.toFixed(2)} ${ty.toFixed(2)} l ${x2.toFixed(2)} ${y2.toFixed(2)} l S`
                  : `${tx.toFixed(2)} ${ty.toFixed(2)} m ${x1.toFixed(2)} ${y1.toFixed(2)} l ${x2.toFixed(2)} ${y2.toFixed(2)} l f`
              );
            }
          }
        }
        if (layout.underlineSeg) {
          drawSegment(layout.underlineSeg[0], layout.underlineSeg[1]);
        }
        const [mr, mg, mb] = layout.backgroundMaskColor ? hexToRgbNorm(layout.backgroundMaskColor) : [1, 1, 1];
        if (layout.contentType === 'block' && layout.tagCenter) {
          const poly = buildTagShapePolygon(layout.tagShape, layout.tagCenter, layout.tagRx, layout.tagRy);
          if (layout.backgroundMask) {
            ops.push(`q ${mr.toFixed(3)} ${mg.toFixed(3)} ${mb.toFixed(3)} rg`);
            tracePolygonPath(poly);
            ops.push('f Q');
          }
          tracePolygonPath(poly);
          ops.push('S');
          if (layout.lines[0]) {
            const [cx, cy] = toPdf(layout.tagCenter);
            const fontPt = Math.max(5, Math.min(20, layout.effectiveTextHeight * 0.86 * scalePtPerUnit));
            const approxW = layout.lines[0].length * fontPt * 0.56;
            ops.push(`${tr.toFixed(3)} ${tg.toFixed(3)} ${tb.toFixed(3)} rg BT /F1 ${fontPt.toFixed(2)} Tf ${(cx - approxW / 2).toFixed(2)} ${(cy - fontPt * 0.34).toFixed(2)} Td (${escapePdfText(layout.lines[0])}) Tj ET`);
          }
        } else if (layout.contentType === 'mtext' && layout.lines.length > 0) {
          if (layout.frameBox && (layout.backgroundMask || layout.frameStyle !== 'none')) {
            const boxPoly: Point2D[] = [
              { x: layout.frameBox.minX, y: layout.frameBox.minY },
              { x: layout.frameBox.maxX, y: layout.frameBox.minY },
              { x: layout.frameBox.maxX, y: layout.frameBox.maxY },
              { x: layout.frameBox.minX, y: layout.frameBox.maxY },
            ];
            if (layout.backgroundMask) {
              ops.push(`q ${mr.toFixed(3)} ${mg.toFixed(3)} ${mb.toFixed(3)} rg`);
              tracePolygonPath(boxPoly);
              ops.push('f Q');
            }
            if (layout.frameStyle !== 'none') {
              tracePolygonPath(boxPoly);
              ops.push('S');
            }
          }
          const fontPt = Math.max(5, Math.min(22, layout.effectiveTextHeight * scalePtPerUnit));
          ops.push(`${tr.toFixed(3)} ${tg.toFixed(3)} ${tb.toFixed(3)} rg`);
          for (let li = 0; li < layout.lines.length; li++) {
            const txt = layout.lines[li];
            const [ax, ay] = toPdf({ x: layout.textAnchorX, y: layout.lineYs[li] });
            const approxW = txt.length * fontPt * 0.56;
            const dx = layout.textAlign === 'right' ? -approxW : layout.textAlign === 'center' ? -approxW / 2 : 0;
            ops.push(`BT /F1 ${fontPt.toFixed(2)} Tf ${(ax + dx).toFixed(2)} ${(ay - fontPt * 0.34).toFixed(2)} Td (${escapePdfText(txt)}) Tj ET`);
          }
        }
        ops.push('Q');
        return;
      }

      const segs = getEntitySegments(ent);
      if (segs.length > 0 && ent.type !== 'hatch') {
        for (const [p1, p2] of segs) drawSegment(p1, p2);
        return;
      }

      switch (ent.type) {
        case 'circle': {
          const steps = 48;
          for (let i = 0; i < steps; i++) {
            const a1 = (i * Math.PI * 2) / steps;
            const a2 = ((i + 1) * Math.PI * 2) / steps;
            drawSegment(polarPoint(ent.center, ent.radius, a1), polarPoint(ent.center, ent.radius, a2));
          }
          break;
        }
        case 'arc': {
          let sweep = ent.endAngle - ent.startAngle;
          if (sweep <= 0) sweep += Math.PI * 2;
          const steps = Math.max(12, Math.ceil((sweep / (Math.PI * 2)) * 48));
          for (let i = 0; i < steps; i++) {
            const a1 = ent.startAngle + (i * sweep) / steps;
            const a2 = ent.startAngle + ((i + 1) * sweep) / steps;
            drawSegment(polarPoint(ent.center, ent.radius, a1), polarPoint(ent.center, ent.radius, a2));
          }
          break;
        }
        case 'ellipse': {
          const steps = 48;
          const cos = Math.cos(ent.rotation);
          const sin = Math.sin(ent.rotation);
          for (let i = 0; i < steps; i++) {
            const t1 = (i * Math.PI * 2) / steps;
            const t2 = ((i + 1) * Math.PI * 2) / steps;
            const p1 = {
              x: ent.center.x + ent.rx * Math.cos(t1) * cos - ent.ry * Math.sin(t1) * sin,
              y: ent.center.y + ent.rx * Math.cos(t1) * sin + ent.ry * Math.sin(t1) * cos,
            };
            const p2 = {
              x: ent.center.x + ent.rx * Math.cos(t2) * cos - ent.ry * Math.sin(t2) * sin,
              y: ent.center.y + ent.rx * Math.cos(t2) * sin + ent.ry * Math.sin(t2) * cos,
            };
            drawSegment(p1, p2);
          }
          break;
        }
        case 'spline': {
          const pts = getSplinePoints(ent, 12);
          for (let i = 0; i < pts.length - 1; i++) drawSegment(pts[i], pts[i + 1]);
          break;
        }
        case 'attdef': {
          if (ent.invisible) break;
          const [tx, ty] = toPdf(ent.position);
          const fontPt = Math.max(5, Math.min(24, ent.height * scalePtPerUnit));
          ops.push(`BT /F1 ${fontPt.toFixed(2)} Tf ${tx.toFixed(2)} ${ty.toFixed(2)} Td (${escapePdfText(ent.defaultValue || ent.tag)}) Tj ET`);
          break;
        }
        case 'text':
        case 'mtext': {
          const [tx, ty] = toPdf(ent.position);
          const fontPt = Math.max(5, Math.min(28, ent.height * scalePtPerUnit));
          const firstLine = ent.text.split('\n')[0] || '';
          const rad = (ent.rotation * Math.PI) / 180;
          const c = Math.cos(rad);
          const s = Math.sin(rad);
          ops.push(
            `BT /F1 ${fontPt.toFixed(2)} Tf ${c.toFixed(4)} ${s.toFixed(4)} ${(-s).toFixed(4)} ${c.toFixed(4)} ${tx.toFixed(2)} ${ty.toFixed(2)} Tm (${escapePdfText(firstLine)}) Tj ET`
          );
          break;
        }
        case 'dimension': {
          const style = dimStyleMap.get(ent.styleId) || doc.dimStyles[0];
          const label = formatDimensionText(ent, style, doc.settings.units, doc.settings);
          const geom = getDimensionGeometry(ent);
          const fontPt = Math.max(6, Math.min(14, style.textHeight * scalePtPerUnit));
          if ((ent.subtype === 'linear' || ent.subtype === 'aligned') && geom.d1 && geom.d2) {
            drawSegment(ent.p1, geom.d1);
            drawSegment(ent.p2, geom.d2);
            const [x1, y1] = toPdf(geom.d1);
            const [x2, y2] = toPdf(geom.d2);
            const [mx, my] = toPdf(geom.textCenter);
            const lineLenPt = Math.hypot(x2 - x1, y2 - y1);
            const approxTextW = Math.max(12, label.length * fontPt * 0.62);
            const gapHalf = style?.textPlacement !== 'above' ? Math.min(lineLenPt * 0.42, approxTextW / 2 + 4) : 0;
            if (gapHalf > 0 && lineLenPt > gapHalf * 2 + 4) {
              const ux = (x2 - x1) / lineLenPt;
              const uy = (y2 - y1) / lineLenPt;
              ops.push(`${x1.toFixed(2)} ${y1.toFixed(2)} m ${(mx - ux * gapHalf).toFixed(2)} ${(my - uy * gapHalf).toFixed(2)} l S`);
              ops.push(`${(mx + ux * gapHalf).toFixed(2)} ${(my + uy * gapHalf).toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
            } else {
              ops.push(`${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
            }
            let ang = Math.atan2(y2 - y1, x2 - x1);
            if (ang > Math.PI / 2 || ang < -Math.PI / 2) ang += Math.PI;
            const c = Math.cos(ang);
            const s = Math.sin(ang);
            const yOff = style?.textPlacement === 'above' ? fontPt * 0.45 : -fontPt * 0.34;
            const ox = -approxTextW / 2;
            const tx = mx + ox * c - yOff * s;
            const ty = my + ox * s + yOff * c;
            ops.push(
              `BT /F1 ${fontPt.toFixed(2)} Tf ${c.toFixed(4)} ${s.toFixed(4)} ${(-s).toFixed(4)} ${c.toFixed(4)} ${tx.toFixed(2)} ${ty.toFixed(2)} Tm (${escapePdfText(label)}) Tj ET`
            );
          } else {
            for (const [a, b] of geom.segments) drawSegment(a, b);
            const [tx, ty] = toPdf(geom.textCenter);
            const approxTextW = Math.max(12, label.length * fontPt * 0.6);
            ops.push(`BT /F1 ${fontPt.toFixed(2)} Tf ${(tx - approxTextW / 2).toFixed(2)} ${(ty - fontPt * 0.34).toFixed(2)} Td (${escapePdfText(label)}) Tj ET`);
          }
          break;
        }
        case 'hatch': {
          if (ent.boundary.length >= 3) {
            if (ent.backgroundColor && setup.colorMode !== 'monochrome') {
              const [br, bgc, bb] = hexToRgbNorm(ent.backgroundColor);
              const bgGs = ensureAlphaState(0.35);
              ops.push(`q ${br.toFixed(3)} ${bgc.toFixed(3)} ${bb.toFixed(3)} rg /${bgGs} gs`);
              tracePolygonPath(ent.boundary);
              if (ent.holes) {
                for (const hole of ent.holes) tracePolygonPath(hole);
              }
              ops.push('f* Q');
              ops.push(`/${gsKey} gs ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg`);
            }
            if (ent.pattern === 'SOLID') {
              const fillGs = ensureAlphaState(Math.min(alpha, 0.35));
              ops.push(`q /${fillGs} gs`);
              tracePolygonPath(ent.boundary);
              if (ent.holes) {
                for (const hole of ent.holes) tracePolygonPath(hole);
              }
              ops.push('f* Q');
            } else {
              const hatchSegs = generateHatchWorldSegments(ent, 1400);
              ops.push('q');
              tracePolygonPath(ent.boundary);
              if (ent.holes) {
                for (const hole of ent.holes) tracePolygonPath(hole);
              }
              ops.push('W* n');
              for (const [a, bPt] of hatchSegs) drawSegment(a, bPt);
              ops.push('Q');
              for (let i = 0; i < ent.boundary.length; i++) {
                drawSegment(ent.boundary[i], ent.boundary[(i + 1) % ent.boundary.length]);
              }
            }
          }
          break;
        }
        case 'blockref': {
          const def = doc.blocks[ent.blockName];
          if (!def) break;
          const rad = (ent.rotation * Math.PI) / 180;
          const cos = Math.cos(rad);
          const sin = Math.sin(rad);
          const transform = (p: Point2D): Point2D => {
            const lx = (p.x - def.basePoint.x) * ent.scaleX;
            const ly = (p.y - def.basePoint.y) * ent.scaleY;
            return {
              x: ent.position.x + lx * cos - ly * sin,
              y: ent.position.y + lx * sin + ly * cos,
            };
          };
          for (const child of def.entities) {
            for (const [a, b] of getEntitySegments(child)) {
              drawSegment(transform(a), transform(b));
            }
            if (child.type === 'circle') {
              const c = transform(child.center);
              const rScaled = child.radius * Math.abs(ent.scaleX);
              const steps = 24;
              for (let i = 0; i < steps; i++) {
                drawSegment(
                  polarPoint(c, rScaled, (i * Math.PI * 2) / steps),
                  polarPoint(c, rScaled, ((i + 1) * Math.PI * 2) / steps)
                );
              }
            }
            if (child.type === 'arc') {
              const c = transform(child.center);
              const rScaled = child.radius * Math.abs(ent.scaleX);
              const sA = child.startAngle + rad;
              const eA = child.endAngle + rad;
              let sw = eA - sA;
              if (sw <= 0) sw += Math.PI * 2;
              const steps = 16;
              for (let i = 0; i < steps; i++) {
                drawSegment(polarPoint(c, rScaled, sA + (i * sw) / steps), polarPoint(c, rScaled, sA + ((i + 1) * sw) / steps));
              }
            }
          }
          if (def.attributes && def.attributes.length > 0) {
            for (const defAttr of def.attributes) {
              const meta = ent.attributeMeta?.[defAttr.tag];
              if (defAttr.invisible || meta?.visible === false) continue;
              const val = ent.attributes?.[defAttr.tag] ?? defAttr.defaultValue ?? '';
              if (!val) continue;
              const pos = transform({
                x: (defAttr.position?.x ?? 0) + (meta?.offset?.x ?? 0),
                y: (defAttr.position?.y ?? 0) + (meta?.offset?.y ?? 0),
              });
              const [ax, ay] = toPdf(pos);
              const fontPt = Math.max(5, Math.min(20, (defAttr.height || 150) * Math.abs(ent.scaleY || 1) * scalePtPerUnit));
              ops.push(`BT /F1 ${fontPt.toFixed(2)} Tf ${ax.toFixed(2)} ${ay.toFixed(2)} Td (${escapePdfText(val)}) Tj ET`);
            }
          }
          break;
        }
        case 'point': {
          const [px, py] = toPdf(ent.position);
          ops.push(`${(px - 2).toFixed(2)} ${py.toFixed(2)} m ${(px + 2).toFixed(2)} ${py.toFixed(2)} l S`);
          ops.push(`${px.toFixed(2)} ${(py - 2).toFixed(2)} m ${px.toFixed(2)} ${(py + 2).toFixed(2)} l S`);
          break;
        }
        default:
          void radToDeg;
          break;
      }
    };

    for (const ent of entities) {
      renderEntity(ent);
    }
  };

  if (activeLayout && !activeLayout.isModel && setup.plotArea !== 'window') {
    const layBase = PAPER_DIMENSIONS_MM[activeLayout.paperSize] || basePaper;
    const sheetWmm = activeLayout.orientation === 'landscape' ? layBase.height : layBase.width;
    const sheetHmm = activeLayout.orientation === 'landscape' ? layBase.width : layBase.height;
    const sheetFit = Math.min(pageWmm / sheetWmm, pageHmm / sheetHmm);
    const sheetOffX = (pageWmm - sheetWmm * sheetFit) / 2;
    const sheetOffY = (pageHmm - sheetHmm * sheetFit) / 2;
    const mmScalePt = sheetFit * MM_TO_PT;
    const sheetToPdf = (p: Point2D): [number, number] => [
      (sheetOffX + p.x * sheetFit) * MM_TO_PT,
      (sheetOffY + p.y * sheetFit) * MM_TO_PT,
    ];

    // Printable sheet frame
    ops.push('0.2 0.2 0.2 RG 0.75 w');
    ops.push(
      `${((sheetOffX + 10 * sheetFit) * MM_TO_PT).toFixed(2)} ${((sheetOffY + 10 * sheetFit) * MM_TO_PT).toFixed(2)} ${((sheetWmm - 20) * mmScalePt).toFixed(2)} ${((sheetHmm - 20) * mmScalePt).toFixed(2)} re S`
    );

    // Clipped Model Space viewports
    for (const vp of activeLayout.viewports) {
      const vxPt = (sheetOffX + vp.x * sheetFit) * MM_TO_PT;
      const vyPt = (sheetOffY + (sheetHmm - (vp.y + vp.height)) * sheetFit) * MM_TO_PT;
      const vwPt = vp.width * mmScalePt;
      const vhPt = vp.height * mmScalePt;
      const vpCxPt = vxPt + vwPt / 2;
      const vpCyPt = vyPt + vhPt / 2;
      const vpScalePt = Math.max(1e-6, vp.modelScale * mmScalePt);
      const hiddenSet = vp.hiddenLayerIds && vp.hiddenLayerIds.length > 0 ? new Set(vp.hiddenLayerIds) : null;
      const vpEntities = hiddenSet ? visibleEntities.filter((e) => !hiddenSet.has(e.layerId)) : visibleEntities;

      ops.push('q');
      ops.push(`${vxPt.toFixed(2)} ${vyPt.toFixed(2)} ${vwPt.toFixed(2)} ${vhPt.toFixed(2)} re W n`);
      emitPdfEntities(
        vpEntities,
        (p) => [
          vpCxPt + (p.x - vp.modelCenter.x) * vpScalePt,
          vpCyPt + (p.y - vp.modelCenter.y) * vpScalePt,
        ],
        vpScalePt
      );
      ops.push('Q');

      if (vp.showBorder !== false) {
        ops.push('0.25 0.3 0.38 RG 0.65 w [] 0 d /GS100 gs');
        ops.push(`${vxPt.toFixed(2)} ${vyPt.toFixed(2)} ${vwPt.toFixed(2)} ${vhPt.toFixed(2)} re S`);
      }
    }

    // Paper Space annotations & frames
    const visiblePaperEnts = (activeLayout.paperEntities || []).filter((e) => {
      const l = layerMap.get(e.layerId);
      return !l || (l.visible && !l.frozen);
    });
    if (visiblePaperEnts.length > 0) {
      emitPdfEntities(visiblePaperEnts, sheetToPdf, mmScalePt);
    }

    // Title block (unless disabled)
    if (activeLayout.showTitleBlock !== false) {
      const tbWpt = Math.min(180 * mmScalePt, Math.max(80, (sheetWmm - 20) * mmScalePt));
      const tbHpt = 26 * mmScalePt;
      const tbXpt = (sheetOffX + (sheetWmm - 10) * sheetFit) * MM_TO_PT - tbWpt;
      const tbYpt = (sheetOffY + 10 * sheetFit) * MM_TO_PT;
      ops.push('0.15 0.15 0.15 RG 0.7 w [] 0 d /GS100 gs');
      ops.push(`${tbXpt.toFixed(2)} ${tbYpt.toFixed(2)} ${tbWpt.toFixed(2)} ${tbHpt.toFixed(2)} re S`);
      const tb = activeLayout.titleBlock;
      ops.push('0.1 0.1 0.1 rg');
      ops.push(
        `BT /F1 9 Tf ${(tbXpt + 8).toFixed(2)} ${(tbYpt + tbHpt - 15).toFixed(2)} Td (${escapePdfText(tb?.projectTitle || 'CAD MASTER')}) Tj ET`
      );
      ops.push(
        `BT /F1 7.5 Tf ${(tbXpt + 8).toFixed(2)} ${(tbYpt + 10).toFixed(2)} Td (${escapePdfText(`${activeLayout.name} | DWG: ${tb?.drawingNo || ''} | REV: ${tb?.revision || ''} | ${tb?.scaleLabel || ''}`)}) Tj ET`
      );
    }
  } else {
    const bbox =
      setup.plotArea === 'window' && setup.windowMin && setup.windowMax
        ? {
            minX: Math.min(setup.windowMin.x, setup.windowMax.x),
            minY: Math.min(setup.windowMin.y, setup.windowMax.y),
            maxX: Math.max(setup.windowMin.x, setup.windowMax.x),
            maxY: Math.max(setup.windowMin.y, setup.windowMax.y),
          }
        : getDocumentBBox(visibleEntities, doc.blocks) || { minX: 0, minY: 0, maxX: 1000, maxY: 1000 };

    const worldW = Math.max(1, bbox.maxX - bbox.minX);
    const worldH = Math.max(1, bbox.maxY - bbox.minY);

    const scalePtPerUnit =
      setup.scaleMode === 'fit'
        ? Math.min(availW / worldW, availH / worldH) * 0.94
        : setup.customScale * MM_TO_PT;

    const cxWorld = (bbox.minX + bbox.maxX) / 2;
    const cyWorld = (bbox.minY + bbox.maxY) / 2;
    const cxPt = (drawLeftPt + drawRightPt) / 2;
    const cyPt = (drawBottomPt + drawTopPt) / 2;

    const toPdf = (p: Point2D): [number, number] => [
      cxPt + (p.x - cxWorld) * scalePtPerUnit,
      cyPt + (p.y - cyWorld) * scalePtPerUnit,
    ];

    // Border & Title Block
    ops.push('0.15 0.15 0.15 RG 0.8 w');
    ops.push(
      `${(marginMm * MM_TO_PT).toFixed(2)} ${(marginMm * MM_TO_PT).toFixed(2)} ${((pageWmm - 2 * marginMm) * MM_TO_PT).toFixed(2)} ${((pageHmm - 2 * marginMm) * MM_TO_PT).toFixed(2)} re S`
    );
    const tbY = marginMm * MM_TO_PT;
    const tbH = titleBlockH * MM_TO_PT;
    ops.push(
      `${(marginMm * MM_TO_PT).toFixed(2)} ${tbY.toFixed(2)} ${((pageWmm - 2 * marginMm) * MM_TO_PT).toFixed(2)} ${tbH.toFixed(2)} re S`
    );

    const tb = activeLayout?.titleBlock;
    ops.push('0.1 0.1 0.1 rg');
    ops.push(
      `BT /F1 10 Tf ${((marginMm + 5) * MM_TO_PT).toFixed(2)} ${(tbY + tbH - 16).toFixed(2)} Td (${escapePdfText(tb?.projectTitle || 'CAD MASTER')}) Tj ET`
    );
    ops.push(
      `BT /F1 8 Tf ${((marginMm + 5) * MM_TO_PT).toFixed(2)} ${(tbY + 12).toFixed(2)} Td (${escapePdfText(`DWG: ${doc.metadata.filename} | ${tb?.drawingTitle || ''} | Units: ${doc.settings.units} | Paper: ${setup.paperSize} ${setup.orientation.toUpperCase()}`)}) Tj ET`
    );

    // Clip drawing area
    ops.push('q');
    ops.push(
      `${drawLeftPt.toFixed(2)} ${drawBottomPt.toFixed(2)} ${availW.toFixed(2)} ${availH.toFixed(2)} re W n`
    );

    emitPdfEntities(visibleEntities, toPdf, scalePtPerUnit);
    ops.push('Q');
  }

  const extGStateEntries = Array.from(usedAlphaStates.entries())
    .map(([key, alpha]) => `/${key} << /Type /ExtGState /ca ${alpha.toFixed(2)} /CA ${alpha.toFixed(2)} >>`)
    .join(' ');

  const contentStream = ops.join('\n');
  const encoder = new TextEncoder();
  const streamBytes = encoder.encode(contentStream);

  // Assemble PDF 1.4 objects cleanly with accurate byte offsets
  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWpt.toFixed(2)} ${pageHpt.toFixed(2)}] /Resources << /Font << /F1 4 0 R >> /ExtGState << ${extGStateEntries} >> >> /Contents 5 0 R >>\nendobj\n`,
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    `5 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n${contentStream}\nendstream\nendobj\n`,
  ];

  let body = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(encoder.encode(body).length);
    body += obj;
  }
  const xrefOffset = encoder.encode(body).length;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  xref += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return encoder.encode(body + xref);
}
