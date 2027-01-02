import {
  extractCameraRelativeFloat32Positions,
  type PackedLineScene,
} from '../../engine/bigDwgScene';

const VERTEX_SHADER_SRC = `#version 300 es
precision highp float;
in vec2 a_pos;
in vec4 a_color;
uniform vec2 u_resolution;
uniform vec2 u_camOffset;
uniform float u_zoom;
out vec4 v_color;
void main() {
  vec2 screen = (a_pos - u_camOffset) * vec2(u_zoom, -u_zoom) + u_resolution * 0.5;
  vec2 ndc = (screen / u_resolution) * 2.0 - 1.0;
  gl_Position = vec4(ndc.x, -ndc.y, 0.0, 1.0);
  v_color = a_color;
}
`;

const FRAGMENT_SHADER_SRC = `#version 300 es
precision mediump float;
in vec4 v_color;
out vec4 outColor;
void main() {
  outColor = v_color;
}
`;

export function isWebGL2Supported(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2'));
  } catch {
    return false;
  }
}

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Failed to create WebGL2 shader.');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) || 'Unknown shader compile error';
    gl.deleteShader(shader);
    throw new Error(log);
  }
  return shader;
}

/**
 * Zero-dependency WebGL2 2D CAD line renderer designed for 30 MB+ drawings
 * (500k–1M+ segments). Uses Float64 camera-origin subtraction on CPU so large
 * UTM/civil coordinates never jitter when zoomed in.
 */
export class WebGL2CadLineRenderer {
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private posBuffer: WebGLBuffer;
  private colorBuffer: WebGLBuffer;
  private vao: WebGLVertexArrayObject;
  private uResolution: WebGLUniformLocation | null;
  private uCamOffset: WebGLUniformLocation | null;
  private uZoom: WebGLUniformLocation | null;
  private originX = 0;
  private originY = 0;
  private vertexCount = 0;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', {
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: false,
    });
    if (!gl) {
      throw new Error('WebGL2 context unavailable.');
    }
    this.gl = gl;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
    const program = gl.createProgram();
    if (!program) throw new Error('Failed to create WebGL2 program.');
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(program) || 'Unknown link error';
      gl.deleteProgram(program);
      throw new Error(log);
    }
    this.program = program;

    const vao = gl.createVertexArray();
    const posBuffer = gl.createBuffer();
    const colorBuffer = gl.createBuffer();
    if (!vao || !posBuffer || !colorBuffer) {
      throw new Error('Failed to allocate WebGL2 buffers.');
    }
    this.vao = vao;
    this.posBuffer = posBuffer;
    this.colorBuffer = colorBuffer;

    gl.bindVertexArray(vao);
    const aPos = gl.getAttribLocation(program, 'a_pos');
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const aColor = gl.getAttribLocation(program, 'a_color');
    gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer);
    gl.enableVertexAttribArray(aColor);
    gl.vertexAttribPointer(aColor, 4, gl.UNSIGNED_BYTE, true, 0, 0);
    gl.bindVertexArray(null);

    this.uResolution = gl.getUniformLocation(program, 'u_resolution');
    this.uCamOffset = gl.getUniformLocation(program, 'u_camOffset');
    this.uZoom = gl.getUniformLocation(program, 'u_zoom');
  }

  uploadScene(scene: PackedLineScene, segmentSubset?: Uint32Array): void {
    if (this.disposed) return;
    const { gl } = this;
    this.originX = scene.originX;
    this.originY = scene.originY;
    const { positions, colors, vertexCount } = extractCameraRelativeFloat32Positions(
      scene,
      this.originX,
      this.originY,
      segmentSubset
    );
    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.colorBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, colors, gl.STATIC_DRAW);
    this.vertexCount = vertexCount;
  }

  render(
    camera: { centerX: number; centerY: number; zoom: number },
    widthCss: number,
    heightCss: number,
    dpr = 1,
    clearRgba: [number, number, number, number] = [0.027, 0.067, 0.125, 1]
  ): void {
    if (this.disposed) return;
    const { gl } = this;
    const pw = Math.max(1, Math.round(widthCss * dpr));
    const ph = Math.max(1, Math.round(heightCss * dpr));
    if (gl.canvas.width !== pw || gl.canvas.height !== ph) {
      gl.canvas.width = pw;
      gl.canvas.height = ph;
    }
    gl.viewport(0, 0, pw, ph);
    gl.clearColor(clearRgba[0], clearRgba[1], clearRgba[2], clearRgba[3]);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (this.vertexCount === 0) return;

    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);
    gl.uniform2f(this.uResolution, widthCss, heightCss);
    gl.uniform2f(this.uCamOffset, camera.centerX - this.originX, camera.centerY - this.originY);
    gl.uniform1f(this.uZoom, camera.zoom);
    gl.drawArrays(gl.LINES, 0, this.vertexCount);
    gl.bindVertexArray(null);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    const { gl } = this;
    gl.deleteBuffer(this.posBuffer);
    gl.deleteBuffer(this.colorBuffer);
    gl.deleteVertexArray(this.vao);
    gl.deleteProgram(this.program);
  }
}
