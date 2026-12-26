/**
 * CAD Master Viewer — Pure Client-Side Export, Copy, Vector PDF, SVG, and Print Engine.
 * Zero DOM dependencies for string/byte generators so they are cleanly unit-testable.
 */
import type { ViewerBBox, ViewerDocument, ViewerEntity, ViewerPoint } from '../types';
import type { ViewerMarkup } from './viewerAnalysis';

export interface ViewerExportOptions {
  layerVisibility?: Record<string, boolean>;
  markups?: readonly ViewerMarkup[];
  showMarkups?: boolean;
  paperSize?: 'A4' | 'A3' | 'Letter';
  orientation?: 'landscape' | 'portrait';
  title?: string;
  background?: 'white' | 'dark';
}

export interface ViewerPaperDimensionsPt {
  width: number;
  height: number;
}

const PAPER_SIZES_PT: Record<'A4' | 'A3' | 'Letter', ViewerPaperDimensionsPt> = {
  A4: { width: 595.28, height: 841.89 },
  A3: { width: 841.89, height: 1190.55 },
  Letter: { width: 612, height: 792 },
};

function sanitizePdfText(input: string): string {
  return input
    .replace(/[^\x20-\x7e]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function escapeXml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function hexToRgb01(hex?: string, fallback: [number, number, number] = [0.08, 0.12, 0.18]): [number, number, number] {
  if (!hex) return fallback;
  const m = hex.trim().match(/^#([0-9a-fA-F]{6})$/);
  if (!m) return fallback;
  const v = m[1];
  const r = parseInt(v.slice(0, 2), 16) / 255;
  const g = parseInt(v.slice(2, 4), 16) / 255;
  const b = parseInt(v.slice(4, 6), 16) / 255;
  return [r, g, b];
}

function darkenIfLightForPaper(hex?: string, onWhite = true): string {
  if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex)) {
    return onWhite ? '#111827' : '#e2e8f0';
  }
  if (!onWhite) return hex;
  const [r, g, b] = hexToRgb01(hex);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  if (lum > 0.78) return '#1e293b';
  return hex;
}

function getVisibleEntities(
  doc: ViewerDocument,
  layerVisibility?: Record<string, boolean>
): ViewerEntity[] {
  if (!layerVisibility) {
    const map = new Map(doc.layers.map((l) => [l.id, l.visible]));
    return doc.entities.filter((e) => map.get(e.layerId) !== false);
  }
  return doc.entities.filter((e) => layerVisibility[e.layerId] !== false);
}

function computeBounds(
  entities: readonly ViewerEntity[],
  markups: readonly ViewerMarkup[] = [],
  fallback: ViewerBBox | null = null
): ViewerBBox {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const grow = (x: number, y: number) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };
  for (const e of entities) {
    if (e.type === 'line') {
      if (e.excludeFromBBox) continue;
      grow(e.p1.x, e.p1.y);
      grow(e.p2.x, e.p2.y);
    } else if (e.type === 'polyline') {
      if (e.excludeFromBBox) continue;
      for (const p of e.points) grow(p.x, p.y);
    } else if (e.type === 'circle' || e.type === 'arc') {
      grow(e.center.x - e.radius, e.center.y - e.radius);
      grow(e.center.x + e.radius, e.center.y + e.radius);
    } else if (e.type === 'ellipse') {
      const r = Math.max(e.rx, e.ry);
      grow(e.center.x - r, e.center.y - r);
      grow(e.center.x + r, e.center.y + r);
    } else if (e.type === 'text' || e.type === 'point') {
      grow(e.position.x, e.position.y);
    }
  }
  for (const m of markups) {
    grow(m.p1.x, m.p1.y);
    if (m.p2) grow(m.p2.x, m.p2.y);
  }
  if (!Number.isFinite(minX)) {
    return fallback ?? { minX: 0, minY: 0, maxX: 100, maxY: 100 };
  }
  if (maxX - minX < 1e-6) {
    minX -= 5;
    maxX += 5;
  }
  if (maxY - minY < 1e-6) {
    minY -= 5;
    maxY += 5;
  }
  return { minX, minY, maxX, maxY };
}

function sampleArcPoints(
  center: ViewerPoint,
  radius: number,
  startAngle: number,
  endAngle: number,
  ccw: boolean,
  segments = 32
): ViewerPoint[] {
  const twoPi = Math.PI * 2;
  let span = ccw
    ? ((endAngle - startAngle) % twoPi + twoPi) % twoPi
    : -(((startAngle - endAngle) % twoPi + twoPi) % twoPi);
  if (Math.abs(span) < 1e-6) span = ccw ? twoPi : -twoPi;
  const pts: ViewerPoint[] = [];
  for (let i = 0; i <= segments; i++) {
    const a = startAngle + (span * i) / segments;
    pts.push({ x: center.x + Math.cos(a) * radius, y: center.y + Math.sin(a) * radius });
  }
  return pts;
}

function sampleEllipsePoints(
  center: ViewerPoint,
  rx: number,
  ry: number,
  rotation: number,
  segments = 36
): ViewerPoint[] {
  const cosR = Math.cos(rotation);
  const sinR = Math.sin(rotation);
  const pts: ViewerPoint[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = (i / segments) * Math.PI * 2;
    const lx = Math.cos(t) * rx;
    const ly = Math.sin(t) * ry;
    pts.push({
      x: center.x + lx * cosR - ly * sinR,
      y: center.y + lx * sinR + ly * cosR,
    });
  }
  return pts;
}

function hexToAci(hex?: string): number {
  if (!hex) return 7;
  const [r, g, b] = hexToRgb01(hex);
  if (r > 0.7 && g < 0.3 && b < 0.3) return 1;
  if (r > 0.7 && g > 0.7 && b < 0.3) return 2;
  if (r < 0.3 && g > 0.7 && b < 0.3) return 3;
  if (r < 0.3 && g > 0.7 && b > 0.7) return 4;
  if (r < 0.3 && g < 0.3 && b > 0.7) return 5;
  if (r > 0.7 && g < 0.3 && b > 0.7) return 6;
  return 7;
}

/**
 * Generates an ASCII DXF representation of the currently viewed document and optional redlines.
 */
export function exportViewerDocToDxf(
  doc: ViewerDocument,
  options: ViewerExportOptions = {}
): string {
  const lines: string[] = [];
  const push = (code: number, value: string | number) => {
    lines.push(String(code), String(value));
  };

  const layerById = new Map(doc.layers.map((l) => [l.id, l]));
  const entities = getVisibleEntities(doc, options.layerVisibility);
  const activeMarkups = options.showMarkups !== false ? options.markups ?? [] : [];

  push(0, 'SECTION');
  push(2, 'HEADER');
  push(9, '$ACADVER');
  push(1, 'AC1015');
  push(9, '$INSUNITS');
  push(70, doc.units === 'mm' ? 4 : doc.units === 'm' ? 6 : doc.units === 'in' ? 1 : doc.units === 'ft' ? 2 : 0);
  push(0, 'ENDSEC');

  push(0, 'SECTION');
  push(2, 'TABLES');
  push(0, 'TABLE');
  push(2, 'LAYER');
  push(70, doc.layers.length + (activeMarkups.length > 0 ? 1 : 0));
  for (const layer of doc.layers) {
    push(0, 'LAYER');
    push(2, layer.name || '0');
    push(70, options.layerVisibility?.[layer.id] === false ? 1 : 0);
    push(62, hexToAci(layer.color));
    push(6, 'CONTINUOUS');
  }
  if (activeMarkups.length > 0) {
    push(0, 'LAYER');
    push(2, 'REDLINE');
    push(70, 0);
    push(62, 1);
    push(6, 'CONTINUOUS');
  }
  push(0, 'ENDTAB');
  push(0, 'ENDSEC');

  push(0, 'SECTION');
  push(2, 'ENTITIES');

  const safeLayerName = (id: string) => layerById.get(id)?.name || '0';
  const fmt = (n: number) => (Number.isFinite(n) ? n.toFixed(6) : '0');

  for (const ent of entities) {
    const ln = safeLayerName(ent.layerId);
    if (ent.type === 'line') {
      push(0, 'LINE');
      push(8, ln);
      push(10, fmt(ent.p1.x));
      push(20, fmt(ent.p1.y));
      push(30, '0');
      push(11, fmt(ent.p2.x));
      push(21, fmt(ent.p2.y));
      push(31, '0');
    } else if (ent.type === 'polyline' && ent.points.length >= 2) {
      push(0, 'LWPOLYLINE');
      push(8, ln);
      push(90, ent.points.length);
      push(70, ent.closed ? 1 : 0);
      for (const p of ent.points) {
        push(10, fmt(p.x));
        push(20, fmt(p.y));
      }
    } else if (ent.type === 'circle') {
      push(0, 'CIRCLE');
      push(8, ln);
      push(10, fmt(ent.center.x));
      push(20, fmt(ent.center.y));
      push(30, '0');
      push(40, fmt(ent.radius));
    } else if (ent.type === 'arc') {
      push(0, 'ARC');
      push(8, ln);
      push(10, fmt(ent.center.x));
      push(20, fmt(ent.center.y));
      push(30, '0');
      push(40, fmt(ent.radius));
      push(50, fmt((ent.startAngle * 180) / Math.PI));
      push(51, fmt((ent.endAngle * 180) / Math.PI));
    } else if (ent.type === 'ellipse') {
      const pts = sampleEllipsePoints(ent.center, ent.rx, ent.ry, ent.rotation, 40);
      push(0, 'LWPOLYLINE');
      push(8, ln);
      push(90, pts.length);
      push(70, 1);
      for (const p of pts) {
        push(10, fmt(p.x));
        push(20, fmt(p.y));
      }
    } else if (ent.type === 'text') {
      push(0, 'TEXT');
      push(8, ln);
      push(10, fmt(ent.position.x));
      push(20, fmt(ent.position.y));
      push(30, '0');
      push(40, fmt(Math.max(0.1, ent.height)));
      push(50, fmt((ent.rotation * 180) / Math.PI));
      push(1, ent.content.replace(/[\r\n]+/g, ' '));
    } else if (ent.type === 'point') {
      push(0, 'POINT');
      push(8, ln);
      push(10, fmt(ent.position.x));
      push(20, fmt(ent.position.y));
      push(30, '0');
    }
  }

  for (const m of activeMarkups) {
    if (m.kind === 'line' && m.p2) {
      push(0, 'LINE');
      push(8, 'REDLINE');
      push(62, 1);
      push(10, fmt(m.p1.x));
      push(20, fmt(m.p1.y));
      push(11, fmt(m.p2.x));
      push(21, fmt(m.p2.y));
    } else if (m.kind === 'note' && m.text) {
      push(0, 'TEXT');
      push(8, 'REDLINE');
      push(62, 1);
      push(10, fmt(m.p1.x));
      push(20, fmt(m.p1.y));
      push(40, '2.5');
      push(1, m.text.replace(/[\r\n]+/g, ' '));
    }
  }

  push(0, 'ENDSEC');
  push(0, 'EOF');
  return lines.join('\n') + '\n';
}

/**
 * Generates a standalone vector SVG of the viewed drawing with title footer.
 */
export function exportViewerDocToSvg(
  doc: ViewerDocument,
  options: ViewerExportOptions = {}
): string {
  const onWhite = (options.background ?? 'white') === 'white';
  const paper = PAPER_SIZES_PT[options.paperSize ?? 'A3'];
  const landscape = (options.orientation ?? 'landscape') === 'landscape';
  const svgW = landscape ? paper.height : paper.width;
  const svgH = landscape ? paper.width : paper.height;
  const margin = 32;
  const footerH = 38;
  const drawW = svgW - margin * 2;
  const drawH = svgH - margin * 2 - footerH;

  const layerColor = new Map(doc.layers.map((l) => [l.id, l.color]));
  const entities = getVisibleEntities(doc, options.layerVisibility);
  const markups = options.showMarkups !== false ? options.markups ?? [] : [];
  const bbox = computeBounds(entities, markups, doc.bbox);
  const bw = Math.max(1e-6, bbox.maxX - bbox.minX);
  const bh = Math.max(1e-6, bbox.maxY - bbox.minY);
  const scale = Math.min(drawW / bw, drawH / bh) * 0.94;
  const cx = (bbox.minX + bbox.maxX) / 2;
  const cy = (bbox.minY + bbox.maxY) / 2;
  const ox = margin + drawW / 2;
  const oy = margin + drawH / 2;

  const mapPt = (p: ViewerPoint) => ({
    x: ox + (p.x - cx) * scale,
    y: oy - (p.y - cy) * scale,
  });

  const body: string[] = [];
  for (const e of entities) {
    const stroke = darkenIfLightForPaper(e.color ?? layerColor.get(e.layerId), onWhite);
    const dash = 'dashed' in e && e.dashed ? ' stroke-dasharray="5 3"' : '';
    if (e.type === 'line') {
      const a = mapPt(e.p1);
      const b = mapPt(e.p2);
      body.push(`<line x1="${a.x.toFixed(2)}" y1="${a.y.toFixed(2)}" x2="${b.x.toFixed(2)}" y2="${b.y.toFixed(2)}" stroke="${stroke}" stroke-width="0.9"${dash}/>`);
    } else if (e.type === 'polyline' && e.points.length >= 2) {
      const d = e.points.map((p) => {
        const q = mapPt(p);
        return `${q.x.toFixed(2)},${q.y.toFixed(2)}`;
      }).join(' ');
      const tag = e.closed ? 'polygon' : 'polyline';
      body.push(`<${tag} points="${d}" fill="none" stroke="${stroke}" stroke-width="0.9"${dash}/>`);
    } else if (e.type === 'circle') {
      const c = mapPt(e.center);
      const r = Math.max(0.5, e.radius * scale);
      body.push(`<circle cx="${c.x.toFixed(2)}" cy="${c.y.toFixed(2)}" r="${r.toFixed(2)}" fill="none" stroke="${stroke}" stroke-width="0.9"${dash}/>`);
    } else if (e.type === 'arc') {
      const pts = sampleArcPoints(e.center, e.radius, e.startAngle, e.endAngle, e.ccw, 28);
      const d = pts.map((p) => {
        const q = mapPt(p);
        return `${q.x.toFixed(2)},${q.y.toFixed(2)}`;
      }).join(' ');
      body.push(`<polyline points="${d}" fill="none" stroke="${stroke}" stroke-width="0.9"${dash}/>`);
    } else if (e.type === 'ellipse') {
      const c = mapPt(e.center);
      const rx = Math.max(0.5, e.rx * scale);
      const ry = Math.max(0.5, e.ry * scale);
      const deg = (-e.rotation * 180) / Math.PI;
      body.push(`<ellipse cx="${c.x.toFixed(2)}" cy="${c.y.toFixed(2)}" rx="${rx.toFixed(2)}" ry="${ry.toFixed(2)}" transform="rotate(${deg.toFixed(2)} ${c.x.toFixed(2)} ${c.y.toFixed(2)})" fill="none" stroke="${stroke}" stroke-width="0.9"/>`);
    } else if (e.type === 'text') {
      const p = mapPt(e.position);
      const fs = Math.max(6, Math.min(28, e.height * scale));
      const deg = (-e.rotation * 180) / Math.PI;
      body.push(`<text x="${p.x.toFixed(2)}" y="${p.y.toFixed(2)}" fill="${stroke}" font-size="${fs.toFixed(1)}" font-family="sans-serif" transform="rotate(${deg.toFixed(1)} ${p.x.toFixed(2)} ${p.y.toFixed(2)})">${escapeXml(e.content)}</text>`);
    } else if (e.type === 'point') {
      const p = mapPt(e.position);
      body.push(`<circle cx="${p.x.toFixed(2)}" cy="${p.y.toFixed(2)}" r="1.4" fill="${stroke}"/>`);
    }
  }

  for (const m of markups) {
    if (m.kind === 'line' && m.p2) {
      const a = mapPt(m.p1);
      const b = mapPt(m.p2);
      body.push(`<line x1="${a.x.toFixed(2)}" y1="${a.y.toFixed(2)}" x2="${b.x.toFixed(2)}" y2="${b.y.toFixed(2)}" stroke="${m.color}" stroke-width="1.8"/>`);
    } else if (m.kind === 'cloud' && m.p2) {
      const a = mapPt(m.p1);
      const b = mapPt(m.p2);
      const x = Math.min(a.x, b.x);
      const y = Math.min(a.y, b.y);
      body.push(`<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${Math.abs(b.x - a.x).toFixed(2)}" height="${Math.abs(b.y - a.y).toFixed(2)}" fill="${m.color}" fill-opacity="0.08" stroke="${m.color}" stroke-width="1.6" stroke-dasharray="6 3"/>`);
    } else if (m.kind === 'note') {
      const p = mapPt(m.p1);
      body.push(`<circle cx="${p.x.toFixed(2)}" cy="${p.y.toFixed(2)}" r="4" fill="${m.color}"/>`);
      if (m.text) {
        body.push(`<text x="${(p.x + 7).toFixed(2)}" y="${(p.y + 3.5).toFixed(2)}" fill="${m.color}" font-size="9" font-weight="600" font-family="sans-serif">${escapeXml(m.text)}</text>`);
      }
    }
  }

  const bg = onWhite ? '#ffffff' : '#0b0f17';
  const frameStroke = onWhite ? '#334155' : '#475569';
  const textFill = onWhite ? '#0f172a' : '#e2e8f0';
  const subFill = onWhite ? '#475569' : '#94a3b8';
  const title = options.title || doc.filename;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}">
  <rect x="0" y="0" width="${svgW}" height="${svgH}" fill="${bg}"/>
  <rect x="${margin}" y="${margin}" width="${drawW}" height="${drawH}" fill="none" stroke="${frameStroke}" stroke-width="0.9"/>
  <g>${body.join('\n  ')}</g>
  <rect x="${margin}" y="${margin + drawH}" width="${drawW}" height="${footerH}" fill="${onWhite ? '#f8fafc' : '#111827'}" stroke="${frameStroke}" stroke-width="0.9"/>
  <text x="${margin + 12}" y="${margin + drawH + 17}" fill="${textFill}" font-size="11" font-weight="700" font-family="sans-serif">${escapeXml(title)}</text>
  <text x="${margin + 12}" y="${margin + drawH + 30}" fill="${subFill}" font-size="8.5" font-family="sans-serif">CAD Master Viewer · ${escapeXml(doc.format.toUpperCase())} · Units: ${escapeXml(doc.units)} · Entities: ${entities.length} · Layers: ${doc.layers.length}</text>
  <text x="${margin + drawW - 12}" y="${margin + drawH + 24}" text-anchor="end" fill="${subFill}" font-size="8.5" font-family="monospace">${escapeXml(options.paperSize ?? 'A3')} ${landscape ? 'Landscape' : 'Portrait'}</text>
</svg>`;
}

interface PdfPageSpec {
  width: number;
  height: number;
  stream: string;
}

function buildPdfBinary(pages: PdfPageSpec[]): Uint8Array {
  const objects: string[] = [];
  const addObj = (content: string) => {
    objects.push(content);
    return objects.length;
  };

  const catalogId = addObj(''); // placeholder 1
  const pagesId = addObj('');   // placeholder 2
  const fontId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const pageIds: number[] = [];

  for (const p of pages) {
    const streamLen = p.stream.length;
    const contentId = addObj(`<< /Length ${streamLen} >>\nstream\n${p.stream}\nendstream`);
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${p.width.toFixed(2)} ${p.height.toFixed(2)}] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  }

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) {
    bytes[i] = pdf.charCodeAt(i) & 0xff;
  }
  return bytes;
}

function buildDrawingPdfPage(doc: ViewerDocument, options: ViewerExportOptions): PdfPageSpec {
  const paper = PAPER_SIZES_PT[options.paperSize ?? 'A3'];
  const landscape = (options.orientation ?? 'landscape') === 'landscape';
  const w = landscape ? paper.height : paper.width;
  const h = landscape ? paper.width : paper.height;
  const margin = 32;
  const footerH = 42;
  const drawW = w - margin * 2;
  const drawH = h - margin * 2 - footerH;

  const layerColor = new Map(doc.layers.map((l) => [l.id, l.color]));
  const entities = getVisibleEntities(doc, options.layerVisibility);
  const markups = options.showMarkups !== false ? options.markups ?? [] : [];
  const bbox = computeBounds(entities, markups, doc.bbox);
  const bw = Math.max(1e-6, bbox.maxX - bbox.minX);
  const bh = Math.max(1e-6, bbox.maxY - bbox.minY);
  const scale = Math.min(drawW / bw, drawH / bh) * 0.94;
  const cx = (bbox.minX + bbox.maxX) / 2;
  const cy = (bbox.minY + bbox.maxY) / 2;
  const ox = margin + drawW / 2;
  const oy = margin + footerH + drawH / 2;

  const mapPt = (p: ViewerPoint) => ({
    x: ox + (p.x - cx) * scale,
    y: oy + (p.y - cy) * scale,
  });

  const ops: string[] = [];
  // White sheet frame + title strip
  ops.push('0.2 0.25 0.33 RG 0.8 w');
  ops.push(`${margin} ${margin + footerH} ${drawW} ${drawH} re S`);
  ops.push(`0.96 0.97 0.99 rg ${margin} ${margin} ${drawW} ${footerH} re B`);

  // Clip geometry to viewport frame
  ops.push('q');
  ops.push(`${margin} ${margin + footerH} ${drawW} ${drawH} re W n`);
  ops.push('0.65 w');

  for (const e of entities) {
    const [r, g, b] = hexToRgb01(darkenIfLightForPaper(e.color ?? layerColor.get(e.layerId), true));
    ops.push(`${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG`);
    if (e.type === 'line') {
      const a = mapPt(e.p1);
      const bPt = mapPt(e.p2);
      ops.push(`${a.x.toFixed(2)} ${a.y.toFixed(2)} m ${bPt.x.toFixed(2)} ${bPt.y.toFixed(2)} l S`);
    } else if (e.type === 'polyline' && e.points.length >= 2) {
      const p0 = mapPt(e.points[0]);
      ops.push(`${p0.x.toFixed(2)} ${p0.y.toFixed(2)} m`);
      for (let i = 1; i < e.points.length; i++) {
        const pi = mapPt(e.points[i]);
        ops.push(`${pi.x.toFixed(2)} ${pi.y.toFixed(2)} l`);
      }
      ops.push(e.closed ? 'h S' : 'S');
    } else if (e.type === 'circle') {
      const pts = sampleArcPoints(e.center, e.radius, 0, Math.PI * 2, true, 36);
      const p0 = mapPt(pts[0]);
      ops.push(`${p0.x.toFixed(2)} ${p0.y.toFixed(2)} m`);
      for (let i = 1; i < pts.length; i++) {
        const pi = mapPt(pts[i]);
        ops.push(`${pi.x.toFixed(2)} ${pi.y.toFixed(2)} l`);
      }
      ops.push('h S');
    } else if (e.type === 'arc') {
      const pts = sampleArcPoints(e.center, e.radius, e.startAngle, e.endAngle, e.ccw, 28);
      const p0 = mapPt(pts[0]);
      ops.push(`${p0.x.toFixed(2)} ${p0.y.toFixed(2)} m`);
      for (let i = 1; i < pts.length; i++) {
        const pi = mapPt(pts[i]);
        ops.push(`${pi.x.toFixed(2)} ${pi.y.toFixed(2)} l`);
      }
      ops.push('S');
    } else if (e.type === 'ellipse') {
      const pts = sampleEllipsePoints(e.center, e.rx, e.ry, e.rotation, 32);
      const p0 = mapPt(pts[0]);
      ops.push(`${p0.x.toFixed(2)} ${p0.y.toFixed(2)} m`);
      for (let i = 1; i < pts.length; i++) {
        const pi = mapPt(pts[i]);
        ops.push(`${pi.x.toFixed(2)} ${pi.y.toFixed(2)} l`);
      }
      ops.push('h S');
    } else if (e.type === 'text') {
      const pt = mapPt(e.position);
      const fs = Math.max(5, Math.min(20, e.height * scale));
      ops.push(`${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg`);
      ops.push(`BT /F1 ${fs.toFixed(1)} Tf ${pt.x.toFixed(2)} ${pt.y.toFixed(2)} Td (${sanitizePdfText(e.content)}) Tj ET`);
    }
  }

  for (const m of markups) {
    const [r, g, b] = hexToRgb01(m.color, [0.94, 0.27, 0.27]);
    ops.push(`${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg 1.4 w`);
    if (m.kind === 'line' && m.p2) {
      const a = mapPt(m.p1);
      const bPt = mapPt(m.p2);
      ops.push(`${a.x.toFixed(2)} ${a.y.toFixed(2)} m ${bPt.x.toFixed(2)} ${bPt.y.toFixed(2)} l S`);
    } else if (m.kind === 'cloud' && m.p2) {
      const a = mapPt(m.p1);
      const bPt = mapPt(m.p2);
      ops.push(`${Math.min(a.x, bPt.x).toFixed(2)} ${Math.min(a.y, bPt.y).toFixed(2)} ${Math.abs(bPt.x - a.x).toFixed(2)} ${Math.abs(bPt.y - a.y).toFixed(2)} re S`);
    } else if (m.kind === 'note' && m.text) {
      const pt = mapPt(m.p1);
      ops.push(`BT /F1 8 Tf ${pt.x.toFixed(2)} ${pt.y.toFixed(2)} Td (${sanitizePdfText('[NOTE] ' + m.text)}) Tj ET`);
    }
  }
  ops.push('Q');

  // Footer text
  const title = options.title || doc.filename;
  ops.push('0.06 0.09 0.16 rg');
  ops.push(`BT /F1 11 Tf ${margin + 12} ${margin + 24} Td (${sanitizePdfText(title)}) Tj ET`);
  ops.push('0.28 0.34 0.42 rg');
  ops.push(
    `BT /F1 8 Tf ${margin + 12} ${margin + 10} Td (${sanitizePdfText(
      `CAD Master Viewer  |  ${doc.format.toUpperCase()}  |  Units: ${doc.units}  |  Visible Entities: ${entities.length}  |  Layers: ${doc.layers.length}`
    )}) Tj ET`
  );

  return { width: w, height: h, stream: ops.join('\n') };
}

function buildSummaryPdfPage(
  doc: ViewerDocument,
  options: ViewerExportOptions,
  measurementsSummary: string[]
): PdfPageSpec {
  const paper = PAPER_SIZES_PT[options.paperSize ?? 'A3'];
  const landscape = (options.orientation ?? 'landscape') === 'landscape';
  const w = landscape ? paper.height : paper.width;
  const h = landscape ? paper.width : paper.height;
  const ops: string[] = [];
  let y = h - 56;
  const write = (text: string, size = 10, indent = 40, color = '0.1 0.14 0.2') => {
    if (y < 42) return;
    ops.push(`${color} rg BT /F1 ${size} Tf ${indent} ${y.toFixed(1)} Td (${sanitizePdfText(text)}) Tj ET`);
    y -= size + 7;
  };

  write(`Batch Plot Sheet 2 — Layer & Review Schedule`, 15, 40, '0.04 0.09 0.18');
  write(`Drawing: ${doc.filename} (${doc.format.toUpperCase()}, Units: ${doc.units})`, 10, 40, '0.3 0.36 0.45');
  y -= 10;
  write(`Layers (${doc.layers.length}):`, 11, 40, '0.04 0.09 0.18');
  for (const l of doc.layers.slice(0, 32)) {
    const visible = options.layerVisibility ? options.layerVisibility[l.id] !== false : l.visible;
    write(`  - ${l.name}  |  ${l.entityCount} entities  |  ${visible ? 'Visible' : 'Hidden'}`, 9, 48);
  }
  if (measurementsSummary.length > 0) {
    y -= 12;
    write(`Measurements (${measurementsSummary.length}):`, 11, 40, '0.04 0.09 0.18');
    for (const m of measurementsSummary.slice(0, 24)) {
      write(`  - ${m}`, 9, 48);
    }
  }
  const markups = options.markups ?? [];
  if (markups.length > 0) {
    y -= 12;
    write(`Redline Markups (${markups.length}):`, 11, 40, '0.04 0.09 0.18');
    for (const mk of markups.slice(0, 20)) {
      const desc = mk.kind === 'note' ? `Note: ${mk.text || '(empty)'}` : mk.kind === 'line' ? 'Redline Line' : 'Revision Cloud';
      write(`  - ${desc} @ (${mk.p1.x.toFixed(2)}, ${mk.p1.y.toFixed(2)})`, 9, 48);
    }
  }
  return { width: w, height: h, stream: ops.join('\n') };
}

export function exportViewerDocToPdfBytes(
  doc: ViewerDocument,
  options: ViewerExportOptions = {}
): Uint8Array {
  return buildPdfBinary([buildDrawingPdfPage(doc, options)]);
}

export function exportViewerBatchPdfBytes(
  doc: ViewerDocument,
  options: ViewerExportOptions = {},
  measurementsSummary: string[] = []
): Uint8Array {
  const sheet1 = buildDrawingPdfPage(doc, { ...options, title: `${doc.filename} — Sheet 1 (Drawing)` });
  const sheet2 = buildSummaryPdfPage(doc, options, measurementsSummary);
  return buildPdfBinary([sheet1, sheet2]);
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function baseName(filename: string): string {
  return filename.replace(/\.[^.]+$/, '') || 'drawing';
}

export function downloadViewerDxf(doc: ViewerDocument, options: ViewerExportOptions = {}): string {
  const dxf = exportViewerDocToDxf(doc, options);
  const outName = `${baseName(doc.filename)}-export.dxf`;
  triggerDownload(new Blob([dxf], { type: 'application/dxf;charset=utf-8' }), outName);
  return outName;
}

export function downloadViewerPdf(doc: ViewerDocument, options: ViewerExportOptions = {}): string {
  const bytes = exportViewerDocToPdfBytes(doc, options);
  const outName = `${baseName(doc.filename)}.pdf`;
  const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  triggerDownload(new Blob([ab], { type: 'application/pdf' }), outName);
  return outName;
}

export function downloadViewerBatchPdf(
  doc: ViewerDocument,
  options: ViewerExportOptions = {},
  measurementsSummary: string[] = []
): string {
  const bytes = exportViewerBatchPdfBytes(doc, options, measurementsSummary);
  const outName = `${baseName(doc.filename)}-batch-plot.pdf`;
  const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  triggerDownload(new Blob([ab], { type: 'application/pdf' }), outName);
  return outName;
}

export function downloadViewerCopy(
  doc: ViewerDocument,
  options: ViewerExportOptions = {},
  measurementsSummary: string[] = []
): string {
  const payload = {
    sourceFilename: doc.filename,
    format: doc.format,
    units: doc.units,
    readOnlySnapshot: true,
    exportedAt: new Date().toISOString(),
    layerCount: doc.layers.length,
    entityCount: doc.entities.length,
    markups: options.markups ?? [],
    measurements: measurementsSummary,
    dxf: exportViewerDocToDxf(doc, options),
  };
  const outName = `${baseName(doc.filename)}-copy.json`;
  triggerDownload(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), outName);
  return outName;
}

/**
 * Prints the viewed drawing cleanly using a hidden iframe (never calls window.open).
 */
export function printViewerDocument(doc: ViewerDocument, options: ViewerExportOptions = {}): void {
  const svg = exportViewerDocToSvg(doc, { ...options, background: 'white' });
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const win = iframe.contentWindow;
  const docRef = iframe.contentDocument;
  if (!win || !docRef) {
    document.body.removeChild(iframe);
    return;
  }

  docRef.open();
  docRef.write(
    `<!DOCTYPE html><html><head><title>${escapeXml(doc.filename)}</title>` +
      `<style>@page{margin:8mm;}body{margin:0;display:flex;align-items:center;justify-content:center;background:#fff;}svg{max-width:100vw;max-height:100vh;width:100%;height:auto;}</style>` +
      `</head><body>${svg}</body></html>`
  );
  docRef.close();

  const cleanup = () => {
    if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
  };
  setTimeout(() => {
    try {
      win.focus();
      win.print();
    } finally {
      setTimeout(cleanup, 1200);
    }
  }, 150);
}
