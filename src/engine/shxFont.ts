import type { Point2D } from './types';

export interface ShxGlyph {
  code: number;
  name?: string;
  /** Polylines in glyph-local coordinates scaled by (1 / above) */
  polylines: Point2D[][];
  advanceX: number;
}

export interface ShxFont {
  name: string;
  stem: string;
  format: 'unifont' | 'shapes' | 'bigfont';
  above: number;
  below: number;
  modes: number;
  glyphs: Map<number, ShxGlyph>;
  /** Raw unparsed bytecode by shape code so subshape opcode 0x07 can recurse cleanly */
  rawBytecode: Map<number, Uint8Array>;
}

// AutoCAD 16-direction octant vector table (square grid, not unit circle).
const DIR_VEC_X = [
  1, 1, 1, 0.5, 0, -0.5, -1, -1, -1, -1, -1, -0.5, 0, 0.5, 1, 1,
];
const DIR_VEC_Y = [
  0, 0.5, 1, 1, 1, 1, 1, 0.5, 0, -0.5, -1, -1, -1, -1, -1, -0.5,
];

function stripStem(raw?: string): string {
  if (!raw) return '';
  const base = raw.replace(/\\/g, '/').split('/').pop() || raw;
  return base.trim().replace(/\.(shx|ttf|otf|ttc|pfb|woff2?)$/i, '').toLowerCase();
}

function readInt8(bytes: Uint8Array, idx: number): number {
  const v = bytes[idx] ?? 0;
  return v > 127 ? v - 256 : v;
}

function readUint16LE(view: DataView, offset: number): number {
  return offset + 2 <= view.byteLength ? view.getUint16(offset, true) : 0;
}

function readUint32LE(view: DataView, offset: number): number {
  return offset + 4 <= view.byteLength ? view.getUint32(offset, true) : 0;
}

function findHeaderEnd(bytes: Uint8Array): { headerText: string; dataOffset: number } {
  const limit = Math.min(bytes.length, 128);
  for (let i = 0; i < limit; i++) {
    if (bytes[i] === 0x1a) {
      const headerText = new TextDecoder('ascii', { fatal: false }).decode(bytes.subarray(0, i));
      return { headerText, dataOffset: i + 1 };
    }
  }
  return { headerText: '', dataOffset: 0 };
}

function skipOpcodeOperands(bytes: Uint8Array, opcode: number, idx: number, isUnicode: boolean): number {
  switch (opcode) {
    case 0x03:
    case 0x04:
      return idx + 1;
    case 0x07:
      return idx + (isUnicode ? 2 : 1);
    case 0x08:
    case 0x0a:
      return idx + 2;
    case 0x0c:
      return idx + 3;
    case 0x0b:
      return idx + 5;
    case 0x09: {
      let p = idx;
      while (p + 1 < bytes.length) {
        const dx = bytes[p];
        const dy = bytes[p + 1];
        p += 2;
        if (dx === 0 && dy === 0) break;
      }
      return p;
    }
    case 0x0d: {
      let p = idx;
      while (p + 1 < bytes.length) {
        const dx = bytes[p];
        const dy = bytes[p + 1];
        p += 2;
        if (dx === 0 && dy === 0) break;
        p += 1; // bulge byte
      }
      return p;
    }
    default:
      return idx;
  }
}

function tessellateBulgeArc(
  x1: number,
  y1: number,
  dx: number,
  dy: number,
  bulgeByte: number,
  steps = 8
): Point2D[] {
  const x2 = x1 + dx;
  const y2 = y1 + dy;
  if (bulgeByte === 0 || (dx === 0 && dy === 0)) {
    return [{ x: x2, y: y2 }];
  }
  const bulge = Math.max(-1, Math.min(1, bulgeByte / 127));
  const chord = Math.hypot(dx, dy);
  if (chord < 1e-6) return [{ x: x2, y: y2 }];
  const theta = 4 * Math.atan(bulge);
  const sinHalf = Math.sin(theta / 2);
  if (Math.abs(sinHalf) < 1e-6) return [{ x: x2, y: y2 }];
  const radius = chord / (2 * Math.abs(sinHalf));
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const sag = (bulge * chord) / 2;
  const distToCenter = Math.max(0, radius - Math.abs(sag));
  const nx = -dy / chord;
  const ny = dx / chord;
  const sign = bulge >= 0 ? 1 : -1;
  const centerSign = Math.abs(theta) > Math.PI ? -sign : sign;
  const cx = mx + nx * distToCenter * centerSign;
  const cy = my + ny * distToCenter * centerSign;
  const startAngle = Math.atan2(y1 - cy, x1 - cx);

  const pts: Point2D[] = [];
  const segCount = Math.max(4, Math.min(16, steps));
  for (let i = 1; i <= segCount; i++) {
    const a = startAngle + (theta * i) / segCount;
    pts.push({ x: cx + Math.cos(a) * radius, y: cy + Math.sin(a) * radius });
  }
  return pts;
}

function decodeOctantArc(
  cx0: number,
  cy0: number,
  radius: number,
  startOctant: number,
  spanOctants: number,
  ccw: boolean,
  steps = 12
): Point2D[] {
  const startAng = (startOctant * Math.PI) / 4;
  const fullSpan = spanOctants === 0 ? 8 : spanOctants;
  const totalAng = (ccw ? 1 : -1) * ((fullSpan * Math.PI) / 4);
  const cx = cx0 - Math.cos(startAng) * radius;
  const cy = cy0 - Math.sin(startAng) * radius;
  const pts: Point2D[] = [];
  const segs = Math.max(4, Math.min(24, Math.ceil((fullSpan / 8) * steps)));
  for (let i = 1; i <= segs; i++) {
    const a = startAng + (totalAng * i) / segs;
    pts.push({ x: cx + Math.cos(a) * radius, y: cy + Math.sin(a) * radius });
  }
  return pts;
}

interface TraceState {
  x: number;
  y: number;
  maxX: number;
  penDown: boolean;
  scale: number;
  stack: Array<{ x: number; y: number }>;
  polylines: Point2D[][];
  activePoly: Point2D[] | null;
}

function traceBytecode(
  bytes: Uint8Array,
  rawBytecode: Map<number, Uint8Array>,
  state: TraceState,
  isUnicode: boolean,
  vertical: boolean,
  depth: number
): void {
  if (depth > 6) return;

  const ensurePoly = () => {
    if (!state.activePoly) {
      state.activePoly = [{ x: state.x, y: state.y }];
      state.polylines.push(state.activePoly);
    }
  };

  const moveTo = (nx: number, ny: number) => {
    if (state.penDown) {
      ensurePoly();
      state.activePoly!.push({ x: nx, y: ny });
    } else {
      state.activePoly = null;
    }
    state.x = nx;
    state.y = ny;
    if (nx > state.maxX) state.maxX = nx;
  };

  let i = 0;
  let skipNextIfHorizontal = false;
  while (i < bytes.length) {
    const op = bytes[i++];
    if (skipNextIfHorizontal) {
      skipNextIfHorizontal = false;
      if (!vertical) {
        if (op >= 0x10) continue;
        i = skipOpcodeOperands(bytes, op, i, isUnicode);
        continue;
      }
    }

    if (op === 0x00) {
      break;
    } else if (op === 0x01) {
      state.penDown = true;
      state.activePoly = null;
    } else if (op === 0x02) {
      state.penDown = false;
      state.activePoly = null;
    } else if (op === 0x03) {
      const div = bytes[i++] || 1;
      if (div > 0) state.scale /= div;
    } else if (op === 0x04) {
      const mul = bytes[i++] || 1;
      if (mul > 0) state.scale *= mul;
    } else if (op === 0x05) {
      if (state.stack.length < 16) {
        state.stack.push({ x: state.x, y: state.y });
      }
    } else if (op === 0x06) {
      const popped = state.stack.pop();
      if (popped) {
        state.x = popped.x;
        state.y = popped.y;
        state.activePoly = null;
      }
    } else if (op === 0x07) {
      const subCode = isUnicode
        ? ((bytes[i] ?? 0) | ((bytes[i + 1] ?? 0) << 8))
        : (bytes[i] ?? 0);
      i += isUnicode ? 2 : 1;
      const subBytes = rawBytecode.get(subCode);
      if (subBytes) {
        traceBytecode(subBytes, rawBytecode, state, isUnicode, vertical, depth + 1);
      }
    } else if (op === 0x08) {
      const dx = readInt8(bytes, i++) * state.scale;
      const dy = readInt8(bytes, i++) * state.scale;
      moveTo(state.x + dx, state.y + dy);
    } else if (op === 0x09) {
      while (i + 1 < bytes.length) {
        const rawDx = readInt8(bytes, i++);
        const rawDy = readInt8(bytes, i++);
        if (rawDx === 0 && rawDy === 0) break;
        moveTo(state.x + rawDx * state.scale, state.y + rawDy * state.scale);
      }
    } else if (op === 0x0a) {
      const radius = (bytes[i++] ?? 0) * state.scale;
      const spec = readInt8(bytes, i++);
      const ccw = spec >= 0;
      const absSpec = Math.abs(spec);
      const startOct = (absSpec >> 4) & 0x07;
      const spanOct = absSpec & 0x07;
      const pts = decodeOctantArc(state.x, state.y, radius, startOct, spanOct, ccw);
      if (pts.length > 0) {
        if (state.penDown) {
          ensurePoly();
          for (const p of pts) {
            state.activePoly!.push(p);
            if (p.x > state.maxX) state.maxX = p.x;
          }
        }
        const last = pts[pts.length - 1];
        state.x = last.x;
        state.y = last.y;
        if (!state.penDown) state.activePoly = null;
      }
    } else if (op === 0x0b) {
      const startOff = bytes[i++] ?? 0;
      const endOff = bytes[i++] ?? 0;
      const highR = bytes[i++] ?? 0;
      const lowR = bytes[i++] ?? 0;
      const spec = readInt8(bytes, i++);
      const radius = ((highR << 8) | lowR) * state.scale;
      const ccw = spec >= 0;
      const absSpec = Math.abs(spec);
      const startOct = ((absSpec >> 4) & 0x07) + startOff / 256;
      const spanOct = (absSpec & 0x07) + endOff / 256;
      const pts = decodeOctantArc(state.x, state.y, radius, startOct, spanOct, ccw, 16);
      if (pts.length > 0) {
        if (state.penDown) {
          ensurePoly();
          for (const p of pts) {
            state.activePoly!.push(p);
            if (p.x > state.maxX) state.maxX = p.x;
          }
        }
        const last = pts[pts.length - 1];
        state.x = last.x;
        state.y = last.y;
        if (!state.penDown) state.activePoly = null;
      }
    } else if (op === 0x0c) {
      const dx = readInt8(bytes, i++) * state.scale;
      const dy = readInt8(bytes, i++) * state.scale;
      const bulge = readInt8(bytes, i++);
      const pts = tessellateBulgeArc(state.x, state.y, dx, dy, bulge);
      if (pts.length > 0) {
        if (state.penDown) {
          ensurePoly();
          for (const p of pts) {
            state.activePoly!.push(p);
            if (p.x > state.maxX) state.maxX = p.x;
          }
        }
        const last = pts[pts.length - 1];
        state.x = last.x;
        state.y = last.y;
        if (!state.penDown) state.activePoly = null;
      }
    } else if (op === 0x0d) {
      while (i + 1 < bytes.length) {
        const rawDx = readInt8(bytes, i++);
        const rawDy = readInt8(bytes, i++);
        if (rawDx === 0 && rawDy === 0) break;
        const bulge = readInt8(bytes, i++);
        const pts = tessellateBulgeArc(state.x, state.y, rawDx * state.scale, rawDy * state.scale, bulge);
        if (pts.length > 0) {
          if (state.penDown) {
            ensurePoly();
            for (const p of pts) {
              state.activePoly!.push(p);
              if (p.x > state.maxX) state.maxX = p.x;
            }
          }
          const last = pts[pts.length - 1];
          state.x = last.x;
          state.y = last.y;
          if (!state.penDown) state.activePoly = null;
        }
      }
    } else if (op === 0x0e) {
      skipNextIfHorizontal = true;
    } else if (op >= 0x10) {
      const len = (op >> 4) * state.scale;
      const dir = op & 0x0f;
      moveTo(state.x + DIR_VEC_X[dir] * len, state.y + DIR_VEC_Y[dir] * len);
    }
  }
}

function stripOptionalShapeName(raw: Uint8Array, hasName: boolean): Uint8Array {
  if (!hasName) return raw;
  const zeroIdx = raw.indexOf(0);
  if (zeroIdx >= 0 && zeroIdx < raw.length - 1) {
    // Only strip if the prefix looks like printable ASCII label bytes
    let looksLikeName = true;
    for (let k = 0; k < zeroIdx; k++) {
      const b = raw[k];
      if (b < 0x20 || b > 0x7e) {
        looksLikeName = false;
        break;
      }
    }
    if (looksLikeName) {
      return raw.subarray(zeroIdx + 1);
    }
  }
  return raw;
}

function compileGlyphs(font: ShxFont): void {
  const norm = 1 / Math.max(1, font.above);
  const isUnicode = font.format === 'unifont';
  for (const [code, bytecode] of font.rawBytecode.entries()) {
    if (code === 0) continue;
    const state: TraceState = {
      x: 0,
      y: 0,
      maxX: 0,
      penDown: true,
      scale: 1,
      stack: [],
      polylines: [],
      activePoly: null,
    };
    traceBytecode(bytecode, font.rawBytecode, state, isUnicode, false, 0);
    const cleaned = state.polylines
      .filter((p) => p.length >= 2)
      .map((poly) => poly.map((pt) => ({ x: pt.x * norm, y: pt.y * norm })));
    const advRaw = Math.max(state.x, state.maxX);
    font.glyphs.set(code, {
      code,
      polylines: cleaned,
      advanceX: advRaw > 0 ? advRaw * norm : code === 32 ? 0.55 : 0.65,
    });
  }
}

/**
 * Clean-room binary AutoCAD .SHX vector font parser supporting:
 * - AutoCAD-86 unifont 1.0
 * - AutoCAD-86 shapes 1.0 / 1.1
 * - AutoCAD-86 bigfont 1.0
 */
export function parseShxFont(buffer: ArrayBuffer, fileName = 'custom.shx'): ShxFont {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const { headerText, dataOffset } = findHeaderEnd(bytes);
  const headerLower = headerText.toLowerCase();
  const cleanName = fileName.replace(/\\/g, '/').split('/').pop() || fileName;
  const stem = stripStem(cleanName);

  const font: ShxFont = {
    name: cleanName,
    stem,
    format: headerLower.includes('unifont')
      ? 'unifont'
      : headerLower.includes('bigfont')
        ? 'bigfont'
        : 'shapes',
    above: 6,
    below: 2,
    modes: 0,
    glyphs: new Map(),
    rawBytecode: new Map(),
  };

  if (font.format === 'unifont') {
    let p = dataOffset;
    const numShapes = readUint32LE(view, p);
    p += 4;
    const infoLen = readUint16LE(view, p);
    p += 2;
    if (p + infoLen <= bytes.length && infoLen >= 3) {
      // Optional null-terminated description before descriptor bytes
      let dIdx = p;
      const nul = bytes.subarray(p, p + infoLen).indexOf(0);
      if (nul >= 0 && nul + 3 < infoLen) dIdx = p + nul + 1;
      font.above = Math.max(1, bytes[dIdx] || 6);
      font.below = bytes[dIdx + 1] || 2;
      font.modes = bytes[dIdx + 2] || 0;
    }
    p += infoLen;

    const maxRead = Math.min(numShapes, 20000);
    for (let s = 0; s < maxRead && p + 4 <= bytes.length; s++) {
      const code = readUint16LE(view, p);
      const byteLen = readUint16LE(view, p + 2);
      p += 4;
      if (byteLen === 0 || p + byteLen > bytes.length) break;
      const slice = bytes.subarray(p, p + byteLen);
      p += byteLen;
      if (code === 0) {
        const meta = stripOptionalShapeName(slice, true);
        if (meta.length >= 2) {
          font.above = Math.max(1, meta[0] || font.above);
          font.below = meta[1] || font.below;
          font.modes = meta[2] || font.modes;
        }
      } else {
        font.rawBytecode.set(code, stripOptionalShapeName(slice, true));
      }
    }
  } else if (font.format === 'bigfont') {
    let p = dataOffset;
    /* numItems */ readUint16LE(view, p);
    p += 2;
    const numEntries = readUint16LE(view, p);
    p += 2;
    const numChanges = readUint16LE(view, p);
    p += 2;
    p += numChanges * 4;

    const entries: Array<{ code: number; len: number; offset: number }> = [];
    const maxEntries = Math.min(numEntries, 20000);
    for (let idx = 0; idx < maxEntries && p + 8 <= bytes.length; idx++) {
      const code = readUint16LE(view, p);
      const len = readUint16LE(view, p + 2);
      const off = readUint32LE(view, p + 4);
      p += 8;
      if (len > 0 && off + len <= bytes.length) {
        entries.push({ code, len, offset: off });
      }
    }
    for (const ent of entries) {
      const slice = bytes.subarray(ent.offset, ent.offset + ent.len);
      if (ent.code === 0) {
        const meta = stripOptionalShapeName(slice, true);
        if (meta.length >= 2) {
          font.above = Math.max(1, meta[0] || 6);
          font.below = meta[1] || 2;
          font.modes = meta[2] || 0;
        }
      } else {
        font.rawBytecode.set(ent.code, stripOptionalShapeName(slice, true));
      }
    }
  } else {
    // Classic AutoCAD-86 shapes 1.0 / 1.1
    let p = dataOffset;
    /* startCode */ readUint16LE(view, p);
    p += 2;
    /* endCode */ readUint16LE(view, p);
    p += 2;
    const numEntries = readUint16LE(view, p);
    p += 2;

    const dir: Array<{ code: number; len: number }> = [];
    const maxEntries = Math.min(numEntries, 20000);
    for (let idx = 0; idx < maxEntries && p + 4 <= bytes.length; idx++) {
      const code = readUint16LE(view, p);
      const len = readUint16LE(view, p + 2);
      p += 4;
      dir.push({ code, len });
    }
    for (const ent of dir) {
      if (ent.len === 0 || p + ent.len > bytes.length) break;
      const slice = bytes.subarray(p, p + ent.len);
      p += ent.len;
      if (ent.code === 0) {
        const meta = stripOptionalShapeName(slice, true);
        if (meta.length >= 2) {
          font.above = Math.max(1, meta[0] || 6);
          font.below = meta[1] || 2;
          font.modes = meta[2] || 0;
        }
      } else {
        font.rawBytecode.set(ent.code, stripOptionalShapeName(slice, true));
      }
    }
  }

  compileGlyphs(font);
  return font;
}

/* ── Runtime SHX Font Registry ──────────────────────────────────────────── */

const SHX_FONT_REGISTRY = new Map<string, ShxFont>();

export function registerShxFont(font: ShxFont): string {
  const key = font.stem || stripStem(font.name);
  if (key) {
    SHX_FONT_REGISTRY.set(key, font);
  }
  return key;
}

export function getShxFont(fontNameOrFamily?: string): ShxFont | null {
  if (!fontNameOrFamily || SHX_FONT_REGISTRY.size === 0) return null;
  const direct = stripStem(fontNameOrFamily);
  if (SHX_FONT_REGISTRY.has(direct)) return SHX_FONT_REGISTRY.get(direct)!;
  // Also allow matching against style fontFamily values that include the stem name
  const firstToken = fontNameOrFamily.split(',')[0]?.replace(/["']/g, '').trim();
  const tokStem = stripStem(firstToken);
  if (tokStem && SHX_FONT_REGISTRY.has(tokStem)) return SHX_FONT_REGISTRY.get(tokStem)!;
  return null;
}

export function getRegisteredShxFonts(): ShxFont[] {
  return Array.from(SHX_FONT_REGISTRY.values());
}

/**
 * Computes vector stroke polylines for a single line of text in local units
 * where baseline is y=0 and cap height equals `height`.
 */
export function layoutShxText(
  font: ShxFont,
  text: string,
  height: number,
  widthFactor = 1,
  obliqueDeg = 0
): { polylines: Point2D[][]; width: number; missingCount: number } {
  const polylines: Point2D[][] = [];
  const wf = Math.max(0.1, widthFactor || 1);
  const slant = Math.tan((Math.max(-75, Math.min(75, obliqueDeg || 0)) * Math.PI) / 180);
  let cursorX = 0;
  let missingCount = 0;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const code = ch.charCodeAt(0);
    if (ch === ' ') {
      const spGlyph = font.glyphs.get(32);
      cursorX += (spGlyph ? spGlyph.advanceX : 0.55) * height * wf;
      continue;
    }
    const glyph = font.glyphs.get(code);
    if (!glyph) {
      missingCount++;
      cursorX += 0.6 * height * wf;
      continue;
    }
    for (const poly of glyph.polylines) {
      polylines.push(
        poly.map((pt) => {
          const ly = pt.y * height;
          const lx = cursorX + pt.x * height * wf + ly * slant;
          return { x: lx, y: ly };
        })
      );
    }
    cursorX += glyph.advanceX * height * wf;
  }

  return { polylines, width: cursorX, missingCount };
}

export type ShxGlyphRun =
  | { kind: 'shx'; polylines: Point2D[][]; startX: number; width: number }
  | { kind: 'fallback'; text: string; startX: number; width: number };

/**
 * Splits a line of text into consecutive runs of authentic SHX vector strokes
 * and fallback text characters so missing symbols (e.g. °, ±, Ø) render
 * without dropping the SHX strokes for the rest of the line.
 */
export function layoutShxGlyphRuns(
  font: ShxFont,
  text: string,
  height: number,
  widthFactor = 1,
  obliqueDeg = 0
): { runs: ShxGlyphRun[]; width: number; missingCount: number; shxGlyphCount: number } {
  const runs: ShxGlyphRun[] = [];
  const wf = Math.max(0.1, widthFactor || 1);
  const slant = Math.tan((Math.max(-75, Math.min(75, obliqueDeg || 0)) * Math.PI) / 180);
  let cursorX = 0;
  let missingCount = 0;
  let shxGlyphCount = 0;

  let activeShx: { kind: 'shx'; polylines: Point2D[][]; startX: number; width: number } | null = null;
  let activeFb: { kind: 'fallback'; text: string; startX: number; width: number } | null = null;

  const flushShx = () => {
    if (activeShx) {
      runs.push(activeShx);
      activeShx = null;
    }
  };
  const flushFb = () => {
    if (activeFb) {
      runs.push(activeFb);
      activeFb = null;
    }
  };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const code = ch.charCodeAt(0);
    if (ch === ' ') {
      const spGlyph = font.glyphs.get(32);
      const adv = (spGlyph ? spGlyph.advanceX : 0.55) * height * wf;
      if (activeFb) {
        activeFb.text += ' ';
        activeFb.width += adv;
      } else if (activeShx) {
        activeShx.width += adv;
      }
      cursorX += adv;
      continue;
    }
    const glyph = font.glyphs.get(code);
    if (!glyph) {
      flushShx();
      const adv = 0.62 * height * wf;
      if (!activeFb) {
        activeFb = { kind: 'fallback', text: ch, startX: cursorX, width: adv };
      } else {
        activeFb.text += ch;
        activeFb.width += adv;
      }
      missingCount++;
      cursorX += adv;
      continue;
    }
    flushFb();
    if (!activeShx) {
      activeShx = { kind: 'shx', polylines: [], startX: cursorX, width: 0 };
    }
    for (const poly of glyph.polylines) {
      activeShx.polylines.push(
        poly.map((pt) => {
          const ly = pt.y * height;
          const lx = cursorX + pt.x * height * wf + ly * slant;
          return { x: lx, y: ly };
        })
      );
    }
    const adv = glyph.advanceX * height * wf;
    activeShx.width += adv;
    shxGlyphCount++;
    cursorX += adv;
  }

  flushShx();
  flushFb();

  return { runs, width: cursorX, missingCount, shxGlyphCount };
}

