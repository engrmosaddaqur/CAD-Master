import type { CadEntity, Layer, ViewportCamera } from './types';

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
  private uPan: WebGLUniformLocation | null = null;
  private uZoom: WebGLUniformLocation | null = null;
  private uViewport: WebGLUniformLocation | null = null;
  private vertexCount = 0;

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
    this.uPan = gl.getUniformLocation(prog, 'u_pan');
    this.uZoom = gl.getUniformLocation(prog, 'u_zoom');
    this.uViewport = gl.getUniformLocation(prog, 'u_viewport');

    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    const stride = 6 * 4;
    const aPos = gl.getAttribLocation(prog, 'a_pos');
    const aColor = gl.getAttribLocation(prog, 'a_color');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(aColor);
    gl.vertexAttribPointer(aColor, 4, gl.FLOAT, false, stride, 8);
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

  uploadEntities(entities: CadEntity[], layers: Layer[], lightBg: boolean): number {
    if (!this.gl || !this.buffer) return 0;
    const layerMap = new Map(layers.map((l) => [l.id, l]));
    const verts: number[] = [];

    const pushSeg = (x1: number, y1: number, x2: number, y2: number, rgba: [number, number, number, number]) => {
      verts.push(x1, y1, rgba[0], rgba[1], rgba[2], rgba[3]);
      verts.push(x2, y2, rgba[0], rgba[1], rgba[2], rgba[3]);
    };

    for (const e of entities) {
      const layer = layerMap.get(e.layerId);
      if (layer && (!layer.visible || layer.frozen)) continue;
      const stroke = e.color && e.color !== 'BYLAYER' ? e.color : layer?.color || '#ffffff';
      const baseRgba = hexToRgba(stroke, lightBg);
      const trans = e.transparency > 0 ? e.transparency : layer?.transparency || 0;
      const alpha = Math.max(0.1, 1 - Math.max(0, Math.min(90, trans)) / 100);
      const rgba: [number, number, number, number] = [baseRgba[0], baseRgba[1], baseRgba[2], alpha];

      if (e.type === 'line') {
        pushSeg(e.p1.x, e.p1.y, e.p2.x, e.p2.y, rgba);
      } else if (e.type === 'polyline' && e.points.length >= 2) {
        for (let i = 0; i < e.points.length - 1; i++) {
          pushSeg(e.points[i].x, e.points[i].y, e.points[i + 1].x, e.points[i + 1].y, rgba);
        }
        if (e.closed) {
          const last = e.points[e.points.length - 1];
          pushSeg(last.x, last.y, e.points[0].x, e.points[0].y, rgba);
        }
      } else if (e.type === 'rect') {
        const x1 = e.p1.x;
        const y1 = e.p1.y;
        const x2 = e.p2.x;
        const y2 = e.p2.y;
        let corners: Array<[number, number]> = [
          [x1, y1],
          [x2, y1],
          [x2, y2],
          [x1, y2],
        ];
        if (e.rotation) {
          const cx = (x1 + x2) * 0.5;
          const cy = (y1 + y2) * 0.5;
          const cos = Math.cos(e.rotation);
          const sin = Math.sin(e.rotation);
          corners = corners.map(([px, py]) => {
            const dx = px - cx;
            const dy = py - cy;
            return [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos];
          });
        }
        pushSeg(corners[0][0], corners[0][1], corners[1][0], corners[1][1], rgba);
        pushSeg(corners[1][0], corners[1][1], corners[2][0], corners[2][1], rgba);
        pushSeg(corners[2][0], corners[2][1], corners[3][0], corners[3][1], rgba);
        pushSeg(corners[3][0], corners[3][1], corners[0][0], corners[0][1], rgba);
      } else if (e.type === 'circle') {
        const segs = 32;
        for (let i = 0; i < segs; i++) {
          const a1 = (i / segs) * Math.PI * 2;
          const a2 = ((i + 1) / segs) * Math.PI * 2;
          pushSeg(
            e.center.x + Math.cos(a1) * e.radius,
            e.center.y + Math.sin(a1) * e.radius,
            e.center.x + Math.cos(a2) * e.radius,
            e.center.y + Math.sin(a2) * e.radius,
            rgba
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
            e.center.x + Math.cos(a1) * e.radius,
            e.center.y + Math.sin(a1) * e.radius,
            e.center.x + Math.cos(a2) * e.radius,
            e.center.y + Math.sin(a2) * e.radius,
            rgba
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
            e.center.x + lx1 * cos - ly1 * sin,
            e.center.y + lx1 * sin + ly1 * cos,
            e.center.x + lx2 * cos - ly2 * sin,
            e.center.y + lx2 * sin + ly2 * cos,
            rgba
          );
        }
      } else if (e.type === 'polygon' && e.sides >= 3) {
        const step = (Math.PI * 2) / e.sides;
        for (let i = 0; i < e.sides; i++) {
          const a1 = (e.rotation || 0) + step * i;
          const a2 = (e.rotation || 0) + step * (i + 1);
          pushSeg(
            e.center.x + Math.cos(a1) * e.radius,
            e.center.y + Math.sin(a1) * e.radius,
            e.center.x + Math.cos(a2) * e.radius,
            e.center.y + Math.sin(a2) * e.radius,
            rgba
          );
        }
      } else if (e.type === 'spline' && e.controlPoints.length >= 2) {
        const pts = e.controlPoints;
        for (let i = 0; i < pts.length - 1; i++) {
          pushSeg(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y, rgba);
        }
        if (e.closed) {
          pushSeg(pts[pts.length - 1].x, pts[pts.length - 1].y, pts[0].x, pts[0].y, rgba);
        }
      }
    }

    const gl = this.gl;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.DYNAMIC_DRAW);
    this.vertexCount = verts.length / 6;
    return this.vertexCount / 2;
  }

  render(camera: ViewportCamera, width: number, height: number): void {
    if (!this.gl || !this.program || this.vertexCount === 0) return;
    const gl = this.gl;
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.program);
    gl.uniform2f(this.uPan, camera.panX, camera.panY);
    gl.uniform1f(this.uZoom, camera.zoom);
    gl.uniform2f(this.uViewport, width, height);
    gl.drawArrays(gl.LINES, 0, this.vertexCount);
  }

  dispose(): void {
    if (!this.gl) return;
    if (this.buffer) this.gl.deleteBuffer(this.buffer);
    if (this.program) this.gl.deleteProgram(this.program);
    this.gl = null;
  }
}
