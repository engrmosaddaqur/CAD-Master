import { getDimensionGeometry, getEntitySegments, getSplinePoints } from './math';
import { generateHatchWorldSegments, getTableGridAndTextGeometry } from './drawingTools';
import { getShxFont, layoutShxGlyphRuns } from './shxFont';
import type {
  BlockDefinition,
  CadEntity,
  Layer,
  LinetypeName,
  Point2D,
  TextStyle,
  ViewportCamera,
} from './types';

export interface WebGL2UploadOptions {
  blocks?: Record<string, BlockDefinition>;
  textStyles?: TextStyle[];
  linetypeScale?: number;
  maxHatchSegments?: number;
  selectedIds?: ReadonlySet<string>;
  selectionColor?: string;
}

const LINETYPE_DASH_PATTERNS: Partial<Record<LinetypeName, number[]>> = {
  Dashed: [12, 6],
  Hidden: [6, 4],
  Center: [18, 5, 4, 5],
  DashDot: [12, 4, 2, 4],
  Phantom: [20, 4, 3, 4, 3, 4],
};

function hexToRgba(hex: string, lightBg: boolean): [number, number, number, number] {
  const clean = (hex || '#14b8a6').trim().toLowerCase();
  if (clean === '#ffffff' || clean === 'white') {
    return lightBg ? [0.07, 0.1, 0.15, 1] : [0.96, 0.98, 1, 1];
  }
  const m = clean.match(/^#([0-9a-f]{6})$/i);
  if (!m) return [0.08, 0.72, 0.65, 1];
  const n = parseInt(m[1], 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1];
}

export function isWebGL2Supported(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2'));
  } catch {
    return false;
  }
}

/**
 * Hardware-accelerated WebGL2 2D geometry layer capable of drawing 200k-500k line segments smoothly.
 */
export class WebGL2CadLayer {
  private gl: WebGL2RenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private buffer: WebGLBuffer | null = null;
  private triBuffer: WebGLBuffer | null = null;
  private aPos = -1;
  private aColor = -1;
  private uPan: WebGLUniformLocation | null = null;
  private uZoom: WebGLUniformLocation | null = null;
  private uViewport: WebGLUniformLocation | null = null;
  private vertexCount = 0;
  private triVertexCount = 0;

  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, preserveDrawingBuffer: false });
    if (!gl) return;
    this.gl = gl;

    const vsSrc = `#version 300 es
      in vec2 a_pos;
      in vec4 a_color;
      uniform vec2 u_pan;
      uniform float u_zoom;
      uniform vec2 u_viewport;
      out vec4 v_color;
      void main() {
        vec2 screen = a_pos * vec2(u_zoom, -u_zoom) + u_pan;
        vec2 ndc = (screen / u_viewport) * 2.0 - 1.0;
        gl_Position = vec4(ndc.x, -ndc.y, 0.0, 1.0);
        v_color = a_color;
      }
    `;
    const fsSrc = `#version 300 es
      precision mediump float;
      in vec4 v_color;
      out vec4 outColor;
      void main() {
        outColor = v_color;
      }
    `;

    const vs = this.compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = this.compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;

    this.program = prog;
    this.buffer = gl.createBuffer();
    this.triBuffer = gl.createBuffer();
    this.uPan = gl.getUniformLocation(prog, 'u_pan');
    this.uZoom = gl.getUniformLocation(prog, 'u_zoom');
    this.uViewport = gl.getUniformLocation(prog, 'u_viewport');

    this.aPos = gl.getAttribLocation(prog, 'a_pos');
    this.aColor = gl.getAttribLocation(prog, 'a_color');
  }

  private compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
  }

  get active(): boolean {
    return Boolean(this.gl && this.program && this.buffer);
  }

  uploadEntities(
    entities: CadEntity[],
    layers: Layer[],
    lightBg: boolean,
    options: WebGL2UploadOptions = {}
  ): number {
    if (!this.gl || !this.buffer) return 0;
    const layerMap = new Map(layers.map((l) => [l.id, l]));
    const verts: number[] = [];
    const triVerts: number[] = [];
    const blocks = options.blocks;
    const ltScale = Math.max(0.05, options.linetypeScale ?? 1);
    const maxHatchSegs = options.maxHatchSegments ?? 600;
    const selectedIds = options.selectedIds;
    const selRgbaBase = hexToRgba(options.selectionColor || '#38bdf8', false);
    const selRgba: [number, number, number, number] = [selRgbaBase[0], selRgbaBase[1], selRgbaBase[2], 1];

    const pushRawSeg = (x1: number, y1: number, x2: number, y2: number, rgba: [number, number, number, number]) => {
      verts.push(x1, y1, rgba[0], rgba[1], rgba[2], rgba[3]);
      verts.push(x2, y2, rgba[0], rgba[1], rgba[2], rgba[3]);
    };

    const pushFilledPoly = (
      pts: Point2D[],
      rgba1: [number, number, number, number],
      rgba2?: [number, number, number, number],
      gradAngleDeg = 0,
      holes?: Point2D[][]
    ) => {
      if (pts.length < 3 || pts.length > 256) return;
      const validHoles = (holes || []).filter((h) => h.length >= 3);
      const triMesh =
        validHoles.length > 0
          ? triangulatePolygonWithHoles(pts, validHoles)
          : { vertices: pts, indices: triangulateSimplePolygon(pts) };
      const meshPts = triMesh.vertices;
      const indices = triMesh.indices;
      if (indices.length < 3) return;
      let minP = 0;
      let span = 1;
      let dirX = 1;
      let dirY = 0;
      if (rgba2) {
        const rad = (gradAngleDeg * Math.PI) / 180;
        dirX = Math.cos(rad);
        dirY = Math.sin(rad);
        let lo = Infinity;
        let hi = -Infinity;
        for (const p of pts) {
          const proj = p.x * dirX + p.y * dirY;
          if (proj < lo) lo = proj;
          if (proj > hi) hi = proj;
        }
        minP = lo;
        span = Math.max(1e-6, hi - lo);
      }
      const vertexColor = (p: Point2D): [number, number, number, number] => {
        if (!rgba2) return rgba1;
        const t = Math.max(0, Math.min(1, (p.x * dirX + p.y * dirY - minP) / span));
        return [
          rgba1[0] + (rgba2[0] - rgba1[0]) * t,
          rgba1[1] + (rgba2[1] - rgba1[1]) * t,
          rgba1[2] + (rgba2[2] - rgba1[2]) * t,
          rgba1[3] + (rgba2[3] - rgba1[3]) * t,
        ];
      };
      for (let i = 0; i + 2 < indices.length; i += 3) {
        const a = meshPts[indices[i]];
        const b = meshPts[indices[i + 1]];
        const c = meshPts[indices[i + 2]];
        if (!a || !b || !c) continue;
        const ca = vertexColor(a);
        const cb = vertexColor(b);
        const cc = vertexColor(c);
        triVerts.push(a.x, a.y, ca[0], ca[1], ca[2], ca[3]);
        triVerts.push(b.x, b.y, cb[0], cb[1], cb[2], cb[3]);
        triVerts.push(c.x, c.y, cc[0], cc[1], cc[2], cc[3]);
      }
    };
    const textStyleMap = new Map((options.textStyles || []).map((s) => [s.id, s]));

    const pushStyledSeg = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      rgba: [number, number, number, number],
      linetype?: LinetypeName,
      entityLtScale = 1
    ) => {
      const pattern = linetype ? LINETYPE_DASH_PATTERNS[linetype] : undefined;
      if (!pattern || pattern.length < 2) {
        pushRawSeg(x1, y1, x2, y2, rgba);
        return;
      }
      const len = Math.hypot(x2 - x1, y2 - y1);
      if (len < 1e-4) return;
      const effLtScale = Math.max(0.05, ltScale * Math.max(0.05, entityLtScale));
      const period = pattern.reduce((a, b) => a + b, 0) * effLtScale;
      if (len / period > 250) {
        // Avoid excessive vertex explosion on ultra-long lines
        pushRawSeg(x1, y1, x2, y2, rgba);
        return;
      }
      const ux = (x2 - x1) / len;
      const uy = (y2 - y1) / len;
      let dist = 0;
      let pIdx = 0;
      while (dist < len) {
        const step = pattern[pIdx % pattern.length] * effLtScale;
        const end = Math.min(len, dist + step);
        if (pIdx % 2 === 0 && end > dist) {
          pushRawSeg(x1 + ux * dist, y1 + uy * dist, x1 + ux * end, y1 + uy * end, rgba);
        }
        dist = end;
        pIdx++;
      }
    };

    const emitEntity = (
      e: CadEntity,
      transformPt: (p: Point2D) => Point2D,
      scaleMag: number,
      depth: number,
      parentColor?: string,
      parentSelected = false
    ) => {
      const layer = layerMap.get(e.layerId);
      if (layer && (!layer.visible || layer.frozen)) return;
      const isSelected = parentSelected || Boolean(selectedIds && selectedIds.has(e.id));
      const resolvedColor =
        e.color === 'BYBLOCK'
          ? parentColor || '#ffffff'
          : e.color && e.color !== 'BYLAYER'
            ? e.color
            : layer?.color || '#ffffff';
      const baseRgba = hexToRgba(resolvedColor, lightBg);
      const trans = e.transparency > 0 ? e.transparency : layer?.transparency || 0;
      const alpha = Math.max(0.1, 1 - Math.max(0, Math.min(90, trans)) / 100);
      const rgba: [number, number, number, number] = isSelected
        ? selRgba
        : [baseRgba[0], baseRgba[1], baseRgba[2], alpha];
      const effLt: LinetypeName =
        e.linetype === 'BYLAYER' || e.linetype === 'BYBLOCK'
          ? layer?.linetype || 'Continuous'
          : e.linetype;
      const entLtScale = e.linetypeScale ?? 1;

      const pushSeg = (a: Point2D, b: Point2D) => {
        const ta = transformPt(a);
        const tb = transformPt(b);
        pushStyledSeg(ta.x, ta.y, tb.x, tb.y, rgba, effLt, entLtScale);
      };

      if (e.type === 'line') {
        pushSeg(e.p1, e.p2);
      } else if (e.type === 'polyline' && e.points.length >= 2) {
        for (let i = 0; i < e.points.length - 1; i++) {
          pushSeg(e.points[i], e.points[i + 1]);
        }
        if (e.closed) {
          pushSeg(e.points[e.points.length - 1], e.points[0]);
        }
      } else if (e.type === 'rect') {
        const x1 = e.p1.x;
        const y1 = e.p1.y;
        const x2 = e.p2.x;
        const y2 = e.p2.y;
        let corners: Point2D[] = [
          { x: x1, y: y1 },
          { x: x2, y: y1 },
          { x: x2, y: y2 },
          { x: x1, y: y2 },
        ];
        if (e.rotation) {
          const cx = (x1 + x2) * 0.5;
          const cy = (y1 + y2) * 0.5;
          const cos = Math.cos(e.rotation);
          const sin = Math.sin(e.rotation);
          corners = corners.map((p) => {
            const dx = p.x - cx;
            const dy = p.y - cy;
            return { x: cx + dx * cos - dy * sin, y: cy + dx * sin + dy * cos };
          });
        }
        for (let i = 0; i < 4; i++) pushSeg(corners[i], corners[(i + 1) % 4]);
      } else if (e.type === 'circle') {
        const segs = 36;
        for (let i = 0; i < segs; i++) {
          const a1 = (i / segs) * Math.PI * 2;
          const a2 = ((i + 1) / segs) * Math.PI * 2;
          pushSeg(
            { x: e.center.x + Math.cos(a1) * e.radius, y: e.center.y + Math.sin(a1) * e.radius },
            { x: e.center.x + Math.cos(a2) * e.radius, y: e.center.y + Math.sin(a2) * e.radius }
          );
        }
      } else if (e.type === 'arc') {
        let sweep = e.endAngle - e.startAngle;
        while (sweep <= 0) sweep += Math.PI * 2;
        const segs = Math.max(8, Math.min(48, Math.ceil((sweep / (Math.PI * 2)) * 40)));
        for (let i = 0; i < segs; i++) {
          const a1 = e.startAngle + (sweep * i) / segs;
          const a2 = e.startAngle + (sweep * (i + 1)) / segs;
          pushSeg(
            { x: e.center.x + Math.cos(a1) * e.radius, y: e.center.y + Math.sin(a1) * e.radius },
            { x: e.center.x + Math.cos(a2) * e.radius, y: e.center.y + Math.sin(a2) * e.radius }
          );
        }
      } else if (e.type === 'ellipse') {
        const sa = e.startAngle ?? 0;
        const ea = e.endAngle ?? Math.PI * 2;
        const cos = Math.cos(e.rotation || 0);
        const sin = Math.sin(e.rotation || 0);
        const segs = 36;
        for (let i = 0; i < segs; i++) {
          const t1 = sa + ((ea - sa) * i) / segs;
          const t2 = sa + ((ea - sa) * (i + 1)) / segs;
          const lx1 = Math.cos(t1) * e.rx;
          const ly1 = Math.sin(t1) * e.ry;
          const lx2 = Math.cos(t2) * e.rx;
          const ly2 = Math.sin(t2) * e.ry;
          pushSeg(
            { x: e.center.x + lx1 * cos - ly1 * sin, y: e.center.y + lx1 * sin + ly1 * cos },
            { x: e.center.x + lx2 * cos - ly2 * sin, y: e.center.y + lx2 * sin + ly2 * cos }
          );
        }
      } else if (e.type === 'polygon' && e.sides >= 3) {
        const step = (Math.PI * 2) / e.sides;
        for (let i = 0; i < e.sides; i++) {
          const a1 = (e.rotation || 0) + step * i;
          const a2 = (e.rotation || 0) + step * (i + 1);
          pushSeg(
            { x: e.center.x + Math.cos(a1) * e.radius, y: e.center.y + Math.sin(a1) * e.radius },
            { x: e.center.x + Math.cos(a2) * e.radius, y: e.center.y + Math.sin(a2) * e.radius }
          );
        }
      } else if (e.type === 'spline' && e.controlPoints.length >= 2) {
        const pts = getSplinePoints(e, 14);
        for (let i = 0; i < pts.length - 1; i++) pushSeg(pts[i], pts[i + 1]);
      } else if (e.type === 'dimension') {
        const geom = getDimensionGeometry(e);
        for (const [a, b] of geom.segments) pushSeg(a, b);
      } else if (e.type === 'leader' && e.points.length >= 2) {
        for (let i = 0; i < e.points.length - 1; i++) pushSeg(e.points[i], e.points[i + 1]);
        if (e.branches) {
          for (const br of e.branches) {
            for (let i = 0; i < br.length - 1; i++) pushSeg(br[i], br[i + 1]);
          }
        }
      } else if (e.type === 'table') {
        const geom = getTableGridAndTextGeometry(e);
        for (const [a, b] of geom.lines) pushSeg(a, b);
      } else if (e.type === 'mline') {
        for (const [a, b] of getEntitySegments(e)) pushSeg(a, b);
      } else if (e.type === 'hatch' && e.boundary.length >= 3) {
        for (let i = 0; i < e.boundary.length; i++) {
          pushSeg(e.boundary[i], e.boundary[(i + 1) % e.boundary.length]);
        }
        if (e.holes) {
          for (const hole of e.holes) {
            for (let i = 0; i < hole.length; i++) {
              pushSeg(hole[i], hole[(i + 1) % hole.length]);
            }
          }
        }
        if (e.pattern === 'SOLID' || e.pattern === 'GRADIENT') {
          const fillPts = e.boundary.map((p) => transformPt(p));
          const holePts = e.holes?.map((h) => h.map((p) => transformPt(p)));
          const c1 =
            e.pattern === 'GRADIENT' && e.gradientColor1
              ? hexToRgba(e.gradientColor1, lightBg)
              : rgba;
          const c2 =
            e.pattern === 'GRADIENT' && e.gradientColor2
              ? hexToRgba(e.gradientColor2, lightBg)
              : undefined;
          const alphaFill = Math.min(rgba[3], 0.85);
          pushFilledPoly(
            fillPts,
            [c1[0], c1[1], c1[2], alphaFill],
            c2 ? [c2[0], c2[1], c2[2], alphaFill] : undefined,
            e.gradientAngle ?? 0,
            holePts
          );
        } else if (scaleMag > 0) {
          const hatchSegs = generateHatchWorldSegments(e, maxHatchSegs);
          for (const [a, b] of hatchSegs) {
            const ta = transformPt(a);
            const tb = transformPt(b);
            pushRawSeg(ta.x, ta.y, tb.x, tb.y, rgba);
          }
        }
      } else if ((e.type === 'text' || e.type === 'mtext') && e.text) {
        const st = e.styleId ? textStyleMap.get(e.styleId) : undefined;
        const shxFont = getShxFont(st?.fontName) || getShxFont(st?.fontFamily);
        if (shxFont && shxFont.glyphs.size > 0) {
          const h = Math.max(0.1, e.height || st?.height || 2.5);
          const wf = e.widthFactor ?? st?.widthFactor ?? 1;
          const ob = e.obliqueAngle ?? st?.obliqueAngle ?? 0;
          const rotRad = ((e.rotation || 0) * Math.PI) / 180;
          const cos = Math.cos(rotRad);
          const sin = Math.sin(rotRad);
          const lines = e.text.split('\n');
          const lineStep = h * (e.type === 'mtext' ? (e.lineSpacingFactor ?? 1.5) : 1.5);
          lines.forEach((line, li) => {
            if (!line) return;
            const layout = layoutShxGlyphRuns(shxFont, line, h, wf, ob);
            const yOff = e.type === 'mtext' ? -(li + 1) * h - li * (lineStep - h) : (lines.length - 1 - li) * lineStep;
            const xOff = e.align === 'center' ? -layout.width * 0.5 : e.align === 'right' ? -layout.width : 0;
            for (const run of layout.runs) {
              if (run.kind !== 'shx') continue;
              for (const poly of run.polylines) {
                for (let k = 0; k < poly.length - 1; k++) {
                  const p1 = poly[k];
                  const p2 = poly[k + 1];
                  const a = transformPt({
                    x: e.position.x + (p1.x + xOff) * cos - (p1.y + yOff) * sin,
                    y: e.position.y + (p1.x + xOff) * sin + (p1.y + yOff) * cos,
                  });
                  const b = transformPt({
                    x: e.position.x + (p2.x + xOff) * cos - (p2.y + yOff) * sin,
                    y: e.position.y + (p2.x + xOff) * sin + (p2.y + yOff) * cos,
                  });
                  pushRawSeg(a.x, a.y, b.x, b.y, rgba);
                }
              }
            }
          });
        }
      } else if (e.type === 'blockref' && blocks && depth < 4) {
        const def = blocks[e.blockName];
        if (!def) return;
        const rad = ((e.rotation || 0) * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const childTx = (p: Point2D): Point2D => {
          const lx = (p.x - def.basePoint.x) * (e.scaleX || 1);
          const ly = (p.y - def.basePoint.y) * (e.scaleY || 1);
          return transformPt({
            x: e.position.x + lx * cos - ly * sin,
            y: e.position.y + lx * sin + ly * cos,
          });
        };
        for (const child of def.entities) {
          emitEntity(child, childTx, scaleMag * Math.abs(e.scaleX || 1), depth + 1, resolvedColor, isSelected);
        }
      }
    };

    const identity = (p: Point2D): Point2D => p;
    for (const e of entities) {
      emitEntity(e, identity, 1, 0);
    }

    const gl = this.gl;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.DYNAMIC_DRAW);
    this.vertexCount = verts.length / 6;

    if (this.triBuffer) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.triBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(triVerts), gl.DYNAMIC_DRAW);
      this.triVertexCount = triVerts.length / 6;
    }
    return this.vertexCount / 2;
  }

  private bindAttribs(gl: WebGL2RenderingContext, buf: WebGLBuffer): void {
    const stride = 6 * 4;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(this.aPos);
    gl.vertexAttribPointer(this.aPos, 2, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(this.aColor);
    gl.vertexAttribPointer(this.aColor, 4, gl.FLOAT, false, stride, 8);
  }

  render(camera: ViewportCamera, width: number, height: number): void {
    if (!this.gl || !this.program || (this.vertexCount === 0 && this.triVertexCount === 0)) return;
    const gl = this.gl;
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.program);
    gl.uniform2f(this.uPan, camera.panX, camera.panY);
    gl.uniform1f(this.uZoom, camera.zoom);
    gl.uniform2f(this.uViewport, width, height);

    if (this.triBuffer && this.triVertexCount >= 3) {
      this.bindAttribs(gl, this.triBuffer);
      gl.drawArrays(gl.TRIANGLES, 0, this.triVertexCount);
    }
    if (this.buffer && this.vertexCount >= 2) {
      this.bindAttribs(gl, this.buffer);
      gl.drawArrays(gl.LINES, 0, this.vertexCount);
    }
  }

  dispose(): void {
    if (!this.gl) return;
    if (this.buffer) this.gl.deleteBuffer(this.buffer);
    if (this.triBuffer) this.gl.deleteBuffer(this.triBuffer);
    if (this.program) this.gl.deleteProgram(this.program);
    this.gl = null;
  }
}

/**
 * Ear-clipping triangulator for simple polygons (handles concave hatch boundaries).
 * Falls back to a triangle fan if a boundary is self-intersecting or degenerate.
 */
export function triangulateSimplePolygon(rawPts: Point2D[]): number[] {
  const n = rawPts.length;
  if (n < 3) return [];
  if (n === 3) return [0, 1, 2];

  // Signed area to ensure CCW winding
  let area = 0;
  for (let i = 0; i < n; i++) {
    const a = rawPts[i];
    const b = rawPts[(i + 1) % n];
    area += a.x * b.y - b.x * a.y;
  }
  const verts = area >= 0 ? rawPts.map((_, i) => i) : rawPts.map((_, i) => n - 1 - i);
  const tris: number[] = [];

  const cross = (o: Point2D, a: Point2D, b: Point2D) =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

  const samePt = (p: Point2D, q: Point2D) =>
    Math.abs(p.x - q.x) <= 1e-8 && Math.abs(p.y - q.y) <= 1e-8;

  const pointInTri = (p: Point2D, a: Point2D, b: Point2D, c: Point2D) => {
    const d1 = cross(p, a, b);
    const d2 = cross(p, b, c);
    const d3 = cross(p, c, a);
    return !((d1 < -1e-9 || d2 < -1e-9 || d3 < -1e-9) && (d1 > 1e-9 || d2 > 1e-9 || d3 > 1e-9));
  };

  let guard = n * n;
  while (verts.length > 3 && guard-- > 0) {
    let clipped = false;
    for (let i = 0; i < verts.length; i++) {
      const iPrev = verts[(i + verts.length - 1) % verts.length];
      const iCur = verts[i];
      const iNext = verts[(i + 1) % verts.length];
      const a = rawPts[iPrev];
      const b = rawPts[iCur];
      const c = rawPts[iNext];
      if (cross(a, b, c) <= 1e-9) continue;
      let containsAny = false;
      for (let j = 0; j < verts.length; j++) {
        const vj = verts[j];
        if (vj === iPrev || vj === iCur || vj === iNext) continue;
        const p = rawPts[vj];
        // Ignore duplicate coordinates introduced by hole-to-outer visibility bridges
        if (samePt(p, a) || samePt(p, b) || samePt(p, c)) continue;
        if (pointInTri(p, a, b, c)) {
          containsAny = true;
          break;
        }
      }
      if (!containsAny) {
        tris.push(iPrev, iCur, iNext);
        verts.splice(i, 1);
        clipped = true;
        break;
      }
    }
    if (!clipped) break;
  }
  if (verts.length === 3) {
    tris.push(verts[0], verts[1], verts[2]);
  } else if (tris.length === 0) {
    for (let i = 1; i < n - 1; i++) tris.push(0, i, i + 1);
  }
  return tris;
}

function signedPolygonArea(pts: Point2D[]): number {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area += a.x * b.y - b.x * a.y;
  }
  return area * 0.5;
}

/**
 * Triangulates a polygon with one or more inner hole rings by connecting each hole
 * (rightmost-first) to the outer boundary via a visibility bridge and then ear-clipping.
 */
export function triangulatePolygonWithHoles(
  outerRing: Point2D[],
  holeRings: Point2D[][]
): { vertices: Point2D[]; indices: number[] } {
  const validHoles = holeRings.filter((h) => h.length >= 3);
  if (outerRing.length < 3) return { vertices: [], indices: [] };
  if (validHoles.length === 0) {
    return { vertices: outerRing, indices: triangulateSimplePolygon(outerRing) };
  }

  // Ensure outer ring is CCW and every hole ring is CW
  let poly: Point2D[] =
    signedPolygonArea(outerRing) >= 0 ? outerRing.map((p) => ({ ...p })) : [...outerRing].reverse().map((p) => ({ ...p }));

  const holesMeta = validHoles
    .map((raw) => {
      const hole = signedPolygonArea(raw) <= 0 ? raw.map((p) => ({ ...p })) : [...raw].reverse().map((p) => ({ ...p }));
      let maxIdx = 0;
      for (let i = 1; i < hole.length; i++) {
        if (hole[i].x > hole[maxIdx].x) maxIdx = i;
      }
      return { hole, maxIdx, maxX: hole[maxIdx].x };
    })
    .sort((a, b) => b.maxX - a.maxX);

  const cross = (o: Point2D, a: Point2D, b: Point2D) =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

  const pointInTri = (p: Point2D, a: Point2D, b: Point2D, c: Point2D) => {
    const d1 = cross(p, a, b);
    const d2 = cross(p, b, c);
    const d3 = cross(p, c, a);
    return !((d1 < -1e-9 || d2 < -1e-9 || d3 < -1e-9) && (d1 > 1e-9 || d2 > 1e-9 || d3 > 1e-9));
  };

  for (const { hole, maxIdx } of holesMeta) {
    const M = hole[maxIdx];
    // Cast horizontal ray +X from M against edges of current outer polygon
    let bestIntersectX = Infinity;
    let bestEdgeIdx = -1;
    let candidateIdx = -1;

    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      if ((a.y <= M.y && b.y > M.y) || (b.y <= M.y && a.y > M.y)) {
        const t = (M.y - a.y) / (b.y - a.y);
        const ix = a.x + t * (b.x - a.x);
        if (ix >= M.x - 1e-9 && ix < bestIntersectX) {
          bestIntersectX = ix;
          bestEdgeIdx = i;
          if (Math.abs(ix - a.x) < 1e-9 && Math.abs(M.y - a.y) < 1e-9) candidateIdx = i;
          else candidateIdx = a.x >= b.x ? i : (i + 1) % poly.length;
        }
      }
    }

    if (candidateIdx === -1) {
      // Fallback: nearest outer vertex to the right of M (or globally closest)
      let bestDist = Infinity;
      for (let i = 0; i < poly.length; i++) {
        const dx = poly[i].x - M.x;
        const dy = poly[i].y - M.y;
        const d = dx * dx + dy * dy;
        if (d < bestDist) {
          bestDist = d;
          candidateIdx = i;
        }
      }
    } else if (bestEdgeIdx >= 0) {
      const P = poly[candidateIdx];
      const I = { x: bestIntersectX, y: M.y };
      // Check if any reflex vertex inside triangle (M, I, P) offers a closer visible bridge
      let bestAngle = Infinity;
      let bestDist = Infinity;
      for (let i = 0; i < poly.length; i++) {
        if (i === candidateIdx) continue;
        const R = poly[i];
        if (R.x < M.x - 1e-9) continue;
        const prev = poly[(i + poly.length - 1) % poly.length];
        const next = poly[(i + 1) % poly.length];
        const isReflex = cross(prev, R, next) < 0;
        if (!isReflex) continue;
        if (pointInTri(R, M, I, P)) {
          const dx = R.x - M.x;
          const dy = Math.abs(R.y - M.y);
          const angle = Math.atan2(dy, Math.max(1e-9, dx));
          const d = dx * dx + dy * dy;
          if (angle < bestAngle - 1e-7 || (Math.abs(angle - bestAngle) <= 1e-7 && d < bestDist)) {
            bestAngle = angle;
            bestDist = d;
            candidateIdx = i;
          }
        }
      }
    }

    // Splice rotated hole into outer polygon with double-edge zero-width bridge
    const rotatedHole: Point2D[] = [];
    for (let i = 0; i < hole.length; i++) {
      rotatedHole.push(hole[(maxIdx + i) % hole.length]);
    }
    const bridgePoly: Point2D[] = [];
    for (let i = 0; i <= candidateIdx; i++) bridgePoly.push(poly[i]);
    for (let i = 0; i < rotatedHole.length; i++) bridgePoly.push(rotatedHole[i]);
    bridgePoly.push(rotatedHole[0]); // close hole back to M
    bridgePoly.push(poly[candidateIdx]); // return bridge to outer vertex
    for (let i = candidateIdx + 1; i < poly.length; i++) bridgePoly.push(poly[i]);
    poly = bridgePoly;
  }

  return { vertices: poly, indices: triangulateSimplePolygon(poly) };
}
