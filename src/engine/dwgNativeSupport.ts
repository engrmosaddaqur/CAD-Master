import { aciToHex } from './dxf';
import { createId } from './math';
import { PAPER_DIMENSIONS_MM } from './pdfPrint';
import { parseShxFont, registerShxFont } from './shxFont';
import type {
  CadEntity,
  ComplexLinetypeElement,
  PaperSizeName,
  PlotStylePenMap,
  PlotStylePenRule,
  Point2D,
} from './types';

/* ── 1. SHX / BigFont / TTF Font Resolver ───────────────────────────────── */

export interface ResolvedCadFont {
  fontFamily: string;
  isShx: boolean;
  defaultWidthFactor?: number;
  baseFontName: string;
  bigFontName?: string;
}

const SHX_FONT_MAP: Record<string, { family: string; widthFactor?: number }> = {
  simplex: { family: '"JetBrains Mono", "Consolas", "Courier New", monospace', widthFactor: 0.92 },
  romans: { family: '"Plus Jakarta Sans", "Segoe UI", Arial, sans-serif', widthFactor: 0.9 },
  romand: { family: '"Plus Jakarta Sans", "Segoe UI", Arial, sans-serif', widthFactor: 0.95 },
  romanc: { family: '"Georgia", "Times New Roman", serif', widthFactor: 0.95 },
  romant: { family: '"Georgia", "Times New Roman", serif', widthFactor: 0.98 },
  complex: { family: '"Georgia", "Times New Roman", serif', widthFactor: 0.95 },
  txt: { family: '"JetBrains Mono", "Consolas", monospace', widthFactor: 0.88 },
  monotxt: { family: '"JetBrains Mono", "Consolas", monospace', widthFactor: 1.0 },
  isocp: { family: '"Plus Jakarta Sans", "Segoe UI", Arial, sans-serif', widthFactor: 0.92 },
  isocp2: { family: '"Plus Jakarta Sans", "Segoe UI", Arial, sans-serif', widthFactor: 0.92 },
  isocp3: { family: '"Plus Jakarta Sans", "Segoe UI", Arial, sans-serif', widthFactor: 0.92 },
  isoct: { family: '"Plus Jakarta Sans", "Segoe UI", Arial, sans-serif', widthFactor: 0.9 },
  isoct2: { family: '"Plus Jakarta Sans", "Segoe UI", Arial, sans-serif', widthFactor: 0.9 },
  isoct3: { family: '"Plus Jakarta Sans", "Segoe UI", Arial, sans-serif', widthFactor: 0.9 },
  italic: { family: '"Georgia", "Times New Roman", serif', widthFactor: 0.9 },
  italicc: { family: '"Georgia", "Times New Roman", serif', widthFactor: 0.92 },
  italict: { family: '"Georgia", "Times New Roman", serif', widthFactor: 0.95 },
  scripts: { family: '"Georgia", "Palatino Linotype", serif', widthFactor: 0.92 },
  scriptc: { family: '"Georgia", "Palatino Linotype", serif', widthFactor: 0.95 },
  gdt: { family: '"Segoe UI Symbol", "Noto Sans Symbols", "JetBrains Mono", monospace', widthFactor: 1.0 },
  symath: { family: '"Cambria Math", "Segoe UI Symbol", "Noto Sans Math", serif', widthFactor: 1.0 },
  symap: { family: '"Segoe UI Symbol", "Noto Sans Symbols", sans-serif', widthFactor: 1.0 },
  symeteo: { family: '"Segoe UI Symbol", "Noto Sans Symbols", sans-serif', widthFactor: 1.0 },
  symusic: { family: '"Segoe UI Symbol", "Noto Sans Symbols", sans-serif', widthFactor: 1.0 },
  amgdt: { family: '"Segoe UI Symbol", "Noto Sans Symbols", "JetBrains Mono", monospace', widthFactor: 1.0 },
};

const BIGFONT_FALLBACK_MAP: Record<string, string> = {
  gbcbig: '"Noto Sans SC", "Microsoft YaHei", "PingFang SC"',
  hztxt: '"Noto Sans SC", "Microsoft YaHei", "PingFang SC"',
  chineset: '"Noto Sans TC", "Microsoft JhengHei", "PingFang TC"',
  bigfont: '"Noto Sans JP", "Yu Gothic", "Meiryo"',
  extfont: '"Noto Sans JP", "Yu Gothic", "Meiryo"',
  extfont2: '"Noto Sans JP", "Yu Gothic", "Meiryo"',
  whgtxt: '"Noto Sans KR", "Malgun Gothic"',
  whtgtxt: '"Noto Sans KR", "Malgun Gothic"',
  vrinda: '"Noto Sans Bengali", "Nirmala UI", "Vrinda"',
  kalpurush: '"Kalpurush", "Noto Sans Bengali", "Nirmala UI"',
  solaimanlipi: '"SolaimanLipi", "Noto Sans Bengali", "Nirmala UI"',
  sutonnymj: '"Noto Sans Bengali", "Nirmala UI"',
};

function stripFontPathAndExt(raw?: string): { clean: string; stem: string; isShx: boolean } {
  if (!raw) return { clean: '', stem: '', isShx: false };
  const base = raw.replace(/\\/g, '/').split('/').pop() || raw;
  const trimmed = base.trim();
  const isShx = /\.shx$/i.test(trimmed);
  const stem = trimmed.replace(/\.(shx|ttf|otf|ttc|pfb)$/i, '').toLowerCase();
  return { clean: trimmed, stem, isShx };
}

const CUSTOM_FONT_REGISTRY = new Map<string, string>();
const CUSTOM_FONT_FILES = new Map<string, { fileName: string; bytes: Uint8Array }>();

export function registerCustomFontAlias(fontOrFileName: string, cssFamily: string): void {
  const { stem } = stripFontPathAndExt(fontOrFileName);
  if (stem && cssFamily) {
    CUSTOM_FONT_REGISTRY.set(stem, cssFamily);
  }
}

export function getRegisteredCustomFonts(): Array<{ stem: string; family: string }> {
  return Array.from(CUSTOM_FONT_REGISTRY.entries()).map(([stem, family]) => ({ stem, family }));
}

export function getRegisteredCustomFontFiles(): Array<{ stem: string; fileName: string; bytes: Uint8Array }> {
  return Array.from(CUSTOM_FONT_FILES.entries()).map(([stem, entry]) => ({
    stem,
    fileName: entry.fileName,
    bytes: entry.bytes,
  }));
}

export function removeCustomFontAlias(fontOrFileName: string): void {
  const { stem } = stripFontPathAndExt(fontOrFileName);
  if (stem) {
    CUSTOM_FONT_REGISTRY.delete(stem);
    CUSTOM_FONT_FILES.delete(stem);
  }
}

export function resolveCadFontFamily(
  font?: string,
  bigFont?: string,
  extendedFont?: string
): ResolvedCadFont {
  const primary = stripFontPathAndExt(extendedFont || font);
  const big = stripFontPathAndExt(bigFont);

  const customMatch =
    (primary.stem && CUSTOM_FONT_REGISTRY.get(primary.stem)) ||
    (big.stem && CUSTOM_FONT_REGISTRY.get(big.stem));
  if (customMatch) {
    return {
      fontFamily: customMatch,
      isShx: primary.isShx,
      defaultWidthFactor: 1,
      baseFontName: primary.clean || big.clean || '',
      ...(big.clean ? { bigFontName: big.clean } : {}),
    };
  }

  const bigStack =
    big.stem && BIGFONT_FALLBACK_MAP[big.stem]
      ? BIGFONT_FALLBACK_MAP[big.stem]
      : big.stem.includes('beng') || big.stem.includes('bangla') || big.stem.includes('nikosh')
        ? '"Noto Sans Bengali", "Nirmala UI"'
        : '';

  if (primary.stem && SHX_FONT_MAP[primary.stem]) {
    const mapped = SHX_FONT_MAP[primary.stem];
    return {
      fontFamily: bigStack ? `${bigStack}, ${mapped.family}` : mapped.family,
      isShx: true,
      defaultWidthFactor: mapped.widthFactor,
      baseFontName: primary.clean,
      ...(big.clean ? { bigFontName: big.clean } : {}),
    };
  }

  // Known Bengali / Indic TTF names
  if (primary.stem && BIGFONT_FALLBACK_MAP[primary.stem]) {
    return {
      fontFamily: `${BIGFONT_FALLBACK_MAP[primary.stem]}, "Plus Jakarta Sans", sans-serif`,
      isShx: primary.isShx,
      baseFontName: primary.clean,
      ...(big.clean ? { bigFontName: big.clean } : {}),
    };
  }

  if (primary.isShx) {
    const fallback = '"Plus Jakarta Sans", "Segoe UI", "JetBrains Mono", Arial, sans-serif';
    return {
      fontFamily: bigStack ? `${bigStack}, ${fallback}` : fallback,
      isShx: true,
      defaultWidthFactor: 0.92,
      baseFontName: primary.clean,
      ...(big.clean ? { bigFontName: big.clean } : {}),
    };
  }

  if (primary.clean) {
    const quoted = primary.stem.replace(/["']/g, '');
    const display = quoted.charAt(0).toUpperCase() + quoted.slice(1);
    const tail = '"Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';
    return {
      fontFamily: bigStack ? `"${display}", ${bigStack}, ${tail}` : `"${display}", ${tail}`,
      isShx: false,
      baseFontName: primary.clean,
      ...(big.clean ? { bigFontName: big.clean } : {}),
    };
  }

  return {
    fontFamily: bigStack
      ? `${bigStack}, "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif`
      : '"Plus Jakarta Sans", "Segoe UI", Arial, sans-serif',
    isShx: false,
    baseFontName: 'Standard',
    ...(big.clean ? { bigFontName: big.clean } : {}),
  };
}

/* ── 2. AutoCAD DWG Transparency Decoder (group 440 / 0x02000000|alpha) ── */

/**
 * Converts AutoCAD transparency representations to CAD MASTER percent (0 = opaque, 90 = max transparent).
 * - transparencyType: 0 = BYLAYER, 1 = BYBLOCK, 3 = explicit alpha
 * - Packed DXF/DWG group 440: (0x02000000 | alpha), where alpha 0 = 90% transparent and 255 = opaque.
 * - LibreDWG may also pass raw 0..255 alpha byte or 0..90 percentage.
 */
export function decodeDwgTransparency(raw?: number, transparencyType?: number): number {
  if (transparencyType === 0 || transparencyType === 1) return 0;
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0) return 0;

  const val = Math.trunc(raw);
  // Packed 32-bit DXF group 440 flag: 0x02000000 (33554432) indicates explicit alpha byte
  if ((val & 0x02000000) !== 0) {
    const alpha = val & 0xff;
    return Math.max(0, Math.min(90, Math.round(((255 - alpha) / 255) * 100)));
  }
  // 0x01000000 = ByBlock, 0x00000000 = ByLayer when raw is a full 32-bit code
  if ((val & 0x01000000) !== 0) return 0;
  if (val === 0) return 0;
  // Already percent (1..90) if <= 90, otherwise treat as raw 0..255 alpha (255 = opaque)
  if (val <= 90) return val;
  if (val <= 255) {
    return Math.max(0, Math.min(90, Math.round(((255 - val) / 255) * 100)));
  }
  return 0;
}

/* ── 3. Rich MTEXT Escape Sequence Parser ───────────────────────────────── */

export interface MTextRunStyle {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  overline: boolean;
  strikethrough: boolean;
  color?: string;
  heightScale: number;
  widthFactor?: number;
  obliqueAngle?: number;
  fontFamily?: string;
}

export interface MTextStyledToken {
  text: string;
  style: MTextRunStyle;
  fraction?: { num: string; den: string; kind: 'horizontal' | 'diagonal' | 'tolerance' };
}

export type MTextRichLine = MTextStyledToken[];

function bgrIntToHex(bgr: number): string {
  const v = Math.trunc(bgr) & 0xffffff;
  const r = v & 0xff;
  const g = (v >> 8) & 0xff;
  const b = (v >> 16) & 0xff;
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function hasMTextRichMarkup(raw?: string): boolean {
  if (!raw) return false;
  return /\\[CcFfHhWwQqLlOoKkSs]|%%[dcpukoa]/i.test(raw);
}

/**
 * Parses AutoCAD MTEXT markup into lines of styled runs preserving color, font,
 * bold/italic, underline/overline/strikethrough, relative height, and stacked fractions.
 */
export function parseMTextRichLines(raw: string): MTextRichLine[] {
  if (!raw) return [];

  const defaultStyle: MTextRunStyle = {
    bold: false,
    italic: false,
    underline: false,
    overline: false,
    strikethrough: false,
    heightScale: 1,
  };

  const stack: MTextRunStyle[] = [];
  let cur: MTextRunStyle = { ...defaultStyle };
  const lines: MTextRichLine[] = [[]];

  const pushText = (txt: string) => {
    if (!txt) return;
    const expanded = txt
      .replace(/%%d/gi, '°')
      .replace(/%%c/gi, 'Ø')
      .replace(/%%p/gi, '±')
      .replace(/%%%/g, '%')
      .replace(/%%[uok]/gi, '');
    const parts = expanded.split('\n');
    for (let pi = 0; pi < parts.length; pi++) {
      if (pi > 0) lines.push([]);
      if (parts[pi]) {
        lines[lines.length - 1].push({ text: parts[pi], style: { ...cur } });
      }
    }
  };

  let i = 0;
  while (i < raw.length) {
    const ch = raw[i];
    if (ch === '{') {
      stack.push({ ...cur });
      i++;
      continue;
    }
    if (ch === '}') {
      cur = stack.pop() || { ...defaultStyle };
      i++;
      continue;
    }
    if (ch === '\\' && i + 1 < raw.length) {
      const code = raw[i + 1];
      if (code === 'P') {
        lines.push([]);
        i += 2;
        continue;
      }
      if (code === '~') {
        pushText(' ');
        i += 2;
        continue;
      }
      if (code === '\\' || code === '{' || code === '}') {
        pushText(code);
        i += 2;
        continue;
      }
      if (code === 'L') { cur = { ...cur, underline: true }; i += 2; continue; }
      if (code === 'l') { cur = { ...cur, underline: false }; i += 2; continue; }
      if (code === 'O') { cur = { ...cur, overline: true }; i += 2; continue; }
      if (code === 'o') { cur = { ...cur, overline: false }; i += 2; continue; }
      if (code === 'K') { cur = { ...cur, strikethrough: true }; i += 2; continue; }
      if (code === 'k') { cur = { ...cur, strikethrough: false }; i += 2; continue; }

      const semi = raw.indexOf(';', i + 2);
      if (semi !== -1 && semi - i < 140) {
        const arg = raw.slice(i + 2, semi);
        if (code === 'S') {
          const sepMatch = arg.match(/^([^^#/]*)([\^#/])(.*)$/);
          if (sepMatch) {
            const sep = sepMatch[2];
            lines[lines.length - 1].push({
              text: `${sepMatch[1]}/${sepMatch[3]}`,
              style: { ...cur },
              fraction: {
                num: sepMatch[1].trim(),
                den: sepMatch[3].trim(),
                kind: sep === '#' ? 'diagonal' : sep === '^' ? 'tolerance' : 'horizontal',
              },
            });
          } else {
            pushText(arg);
          }
          i = semi + 1;
          continue;
        }
        if (code === 'C') {
          const aci = parseInt(arg, 10);
          if (Number.isFinite(aci) && aci > 0 && aci < 256) {
            cur = { ...cur, color: aciToHex(aci) };
          } else if (aci === 256 || aci === 0) {
            cur = { ...cur, color: undefined };
          }
          i = semi + 1;
          continue;
        }
        if (code === 'c') {
          const bgr = parseInt(arg, 10);
          if (Number.isFinite(bgr) && bgr >= 0) {
            cur = { ...cur, color: bgrIntToHex(bgr) };
          }
          i = semi + 1;
          continue;
        }
        if (code === 'H') {
          if (/x$/i.test(arg)) {
            const factor = parseFloat(arg.slice(0, -1));
            if (Number.isFinite(factor) && factor > 0.1 && factor <= 10) {
              cur = { ...cur, heightScale: Math.max(0.25, Math.min(4, cur.heightScale * factor)) };
            }
          }
          i = semi + 1;
          continue;
        }
        if (code === 'W') {
          const wf = parseFloat(arg.replace(/x$/i, ''));
          if (Number.isFinite(wf) && wf >= 0.25 && wf <= 4) {
            cur = { ...cur, widthFactor: wf };
          }
          i = semi + 1;
          continue;
        }
        if (code === 'Q') {
          const ob = parseFloat(arg);
          if (Number.isFinite(ob)) {
            cur = { ...cur, obliqueAngle: Math.max(-75, Math.min(75, ob)) };
          }
          i = semi + 1;
          continue;
        }
        if (code === 'f' || code === 'F') {
          const segs = arg.split('|');
          const fontName = segs[0]?.trim();
          const next: MTextRunStyle = { ...cur };
          if (fontName) {
            next.fontFamily = resolveCadFontFamily(fontName).fontFamily;
          }
          for (let si = 1; si < segs.length; si++) {
            const tag = segs[si];
            if (tag === 'b1') next.bold = true;
            else if (tag === 'b0') next.bold = false;
            else if (tag === 'i1') next.italic = true;
            else if (tag === 'i0') next.italic = false;
          }
          cur = next;
          i = semi + 1;
          continue;
        }
        if (code === 'p' || code === 'A' || code === 'T') {
          i = semi + 1;
          continue;
        }
      }
      i += 2;
      continue;
    }

    let j = i + 1;
    while (j < raw.length && raw[j] !== '{' && raw[j] !== '}' && raw[j] !== '\\') {
      j++;
    }
    pushText(raw.slice(i, j));
    i = j;
  }

  return lines;
}

/* ── 4. Complex Linetype Element Extractor (GAS_LINE, FENCELINE, etc.) ─── */

export function parseComplexLinetypeElements(
  rawPattern: Array<{
    elementLength?: number;
    elementTypeFlag?: number;
    text?: string;
    scale?: number;
    rotation?: number;
    offsetX?: number;
    offsetY?: number;
    shapeNumber?: number;
  }>
): ComplexLinetypeElement[] {
  const out: ComplexLinetypeElement[] = [];
  for (const el of rawPattern) {
    if (!el || typeof el !== 'object') continue;
    const len = Number(el.elementLength);
    if (!Number.isFinite(len)) continue;
    const flag = Number(el.elementTypeFlag || 0);
    const hasText = (flag & 2) !== 0 && typeof el.text === 'string' && el.text.length > 0;
    const hasShape = (flag & 4) !== 0 && Number.isFinite(Number(el.shapeNumber));
    out.push({
      length: len,
      ...(hasText ? { text: el.text } : {}),
      ...(hasShape ? { shapeGlyph: inferShapeGlyph(Number(el.shapeNumber)) } : {}),
      ...(hasText || hasShape
        ? {
            scale: Number.isFinite(Number(el.scale)) && Number(el.scale) > 0 ? Number(el.scale) : 1,
            rotation: Number.isFinite(Number(el.rotation)) ? Number(el.rotation) : 0,
            offsetX: Number.isFinite(Number(el.offsetX)) ? Number(el.offsetX) : 0,
            offsetY: Number.isFinite(Number(el.offsetY)) ? Number(el.offsetY) : 0,
            absoluteRotation: (flag & 1) !== 0,
          }
        : {}),
    });
  }
  return out;
}

function inferShapeGlyph(shapeNo: number): string {
  // Standard AutoCAD ltypeshp.shx common shape numbers
  switch (shapeNo) {
    case 130:
      return '|'; // TRACK1 / ZIG
    case 131:
      return 'Z'; // ZIGZAG
    case 132:
      return '□'; // BOX
    case 133:
      return '○'; // CIRC1
    case 134:
      return 'S'; // BAT / BATTING
    case 135:
      return 'X';
    default:
      return '•';
  }
}

/* ── 5. Canonical AutoCAD Paper Size & Orientation Matcher ──────────────── */

export function matchPaperSizeFromMm(
  paperW: number,
  paperH: number,
  plotRotation?: number
): { paperSize: PaperSizeName; orientation: 'landscape' | 'portrait' } {
  const w0 = Math.abs(Number(paperW) || 0);
  const h0 = Math.abs(Number(paperH) || 0);
  if (w0 < 10 || h0 < 10) {
    return { paperSize: 'A3', orientation: 'landscape' };
  }

  // plotRotation 1 (90°) or 3 (270°) swaps width & height
  const rotated = plotRotation === 1 || plotRotation === 3;
  const effW = rotated ? h0 : w0;
  const effH = rotated ? w0 : h0;
  const orientation: 'landscape' | 'portrait' = effW >= effH ? 'landscape' : 'portrait';
  const shortSide = Math.min(effW, effH);
  const longSide = Math.max(effW, effH);

  let best: PaperSizeName = 'A3';
  let bestErr = Infinity;
  for (const [name, dims] of Object.entries(PAPER_DIMENSIONS_MM) as Array<[PaperSizeName, { width: number; height: number }]>) {
    const s = Math.min(dims.width, dims.height);
    const l = Math.max(dims.width, dims.height);
    const err = Math.abs(s - shortSide) + Math.abs(l - longSide);
    if (err < bestErr) {
      bestErr = err;
      best = name;
    }
  }
  return { paperSize: best, orientation };
}

/* ── 6. CTB / STB Plot Style Parser & Pen Override Resolver ─────────────── */

export function parseCtbPlotStyleText(text: string, fallbackName = 'custom.ctb'): {
  name: string;
  pens: PlotStylePenMap;
} {
  const pens: PlotStylePenMap = {};
  const trimmed = text.trim();
  const name = fallbackName.trim() || 'custom.ctb';

  if (trimmed.startsWith('{')) {
    const parsed = JSON.parse(trimmed) as {
      name?: string;
      pens?: Record<string, PlotStylePenRule>;
      styles?: Array<PlotStylePenRule & { aci?: number; name?: string }>;
    };
    if (parsed.pens && typeof parsed.pens === 'object') {
      for (const [k, v] of Object.entries(parsed.pens)) {
        if (v && typeof v === 'object') pens[k] = v;
      }
    }
    if (Array.isArray(parsed.styles)) {
      for (const st of parsed.styles) {
        const key = st.aci !== undefined ? String(st.aci) : st.name;
        if (key) {
          pens[key] = {
            color: st.color,
            lineweight: st.lineweight,
            screening: st.screening,
            transparency: st.transparency,
          };
        }
      }
    }
    return { name: parsed.name || name, pens };
  }

  // AutoCAD PIAFILEVERSION decompressed plot_style{ ... } text format
  if (/plot_style\s*\{/i.test(trimmed)) {
    const blockRe = /(\d+)\s*\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}/g;
    const styleSection = trimmed.match(/plot_style\s*\{([\s\S]*)\}/i)?.[1] || trimmed;
    let m: RegExpExecArray | null;
    while ((m = blockRe.exec(styleSection)) !== null) {
      const idx = parseInt(m[1], 10);
      const body = m[2];
      const rule: PlotStylePenRule = {};
      const nameMatch = body.match(/name\s*=\s*"([^"]+)"/i);
      const colorMatch = body.match(/custom_color\s*=\s*(-?\d+)/i);
      const colorPolMatch = body.match(/color_policy\s*=\s*(\d+)/i);
      const lwMatch = body.match(/lineweight\s*=\s*(\d+)/i);
      const screenMatch = body.match(/screening\s*=\s*(\d+)/i);
      // AutoCAD stores RGB packed as signed 32-bit int: 0x00RRGGBB (or -1 / 0xC2... for ACI)
      if (colorMatch) {
        const raw = parseInt(colorMatch[1], 10);
        if (raw >= 0 && raw <= 0xffffff) {
          const r = (raw >> 16) & 0xff;
          const g = (raw >> 8) & 0xff;
          const b = raw & 0xff;
          rule.color = `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
        }
      } else if (colorPolMatch && parseInt(colorPolMatch[1], 10) === 1) {
        rule.color = '#000000';
      }
      if (lwMatch) {
        // AutoCAD CTB lineweight index maps to mm table
        const lwIdx = parseInt(lwMatch[1], 10);
        const lwTable = [
          0.0, 0.05, 0.09, 0.1, 0.13, 0.15, 0.18, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45,
          0.5, 0.53, 0.6, 0.65, 0.7, 0.8, 0.9, 1.0, 1.06, 1.2, 1.4, 1.58, 2.0, 2.11,
        ];
        if (lwIdx >= 1 && lwIdx <= lwTable.length) {
          rule.lineweight = lwTable[lwIdx - 1];
        }
      }
      if (screenMatch) {
        const sc = parseInt(screenMatch[1], 10);
        if (sc >= 0 && sc <= 100) rule.screening = sc;
      }
      if (rule.color || rule.lineweight !== undefined || rule.screening !== undefined) {
        const aciKey = nameMatch ? nameMatch[1].replace(/^Color_/i, '') : String(idx + 1);
        pens[aciKey] = rule;
      }
    }
    return { name, pens };
  }

  // AutoCAD ASCII plot style table (.ctb/.stb text dump or CSV: aci,color,lineweight,screening)
  const lines = trimmed.split(/\r?\n/);
  for (const line of lines) {
    const l = line.trim();
    if (!l || l.startsWith('#') || l.startsWith(';')) continue;
    const csv = l.split(/[,;\t]+/).map((p) => p.trim());
    if (csv.length >= 2 && /^(?:[1-9]\d?|1\d\d|2[0-4]\d|25[0-5])$/.test(csv[0])) {
      const rule: PlotStylePenRule = {};
      if (csv[1] && /^#[0-9a-f]{6}$/i.test(csv[1])) rule.color = csv[1];
      else if (csv[1]?.toLowerCase() === 'black') rule.color = '#000000';
      if (csv[2] && Number.isFinite(parseFloat(csv[2]))) rule.lineweight = parseFloat(csv[2]);
      if (csv[3] && Number.isFinite(parseFloat(csv[3]))) rule.screening = parseFloat(csv[3]);
      pens[csv[0]] = rule;
    }
  }
  return { name, pens };
}

/**
 * Parses either a native binary zlib-compressed AutoCAD .CTB/.STB file
 * (PIAFILEVERSION header + 60-byte preamble + zlib stream) or plain JSON/CSV text.
 */
export async function parseBinaryPlotStyleBuffer(
  buffer: ArrayBuffer,
  fallbackName = 'custom.ctb'
): Promise<{ name: string; pens: PlotStylePenMap; binary: boolean }> {
  const bytes = new Uint8Array(buffer);
  const headAscii = new TextDecoder('ascii', { fatal: false }).decode(bytes.subarray(0, 64));
  if (headAscii.includes('PIAFILEVERSION')) {
    // AutoCAD stores the zlib header (0x78 0x9C / 0x78 0xDA / 0x78 0x01) right after the 60-byte header
    let zlibOffset = -1;
    for (let i = 48; i < Math.min(bytes.length - 2, 128); i++) {
      if (bytes[i] === 0x78 && (bytes[i + 1] === 0x9c || bytes[i + 1] === 0xda || bytes[i + 1] === 0x01)) {
        zlibOffset = i;
        break;
      }
    }
    if (zlibOffset >= 0 && typeof DecompressionStream !== 'undefined') {
      try {
        const compressed = bytes.subarray(zlibOffset);
        const ds = new DecompressionStream('deflate');
        const stream = new Blob([compressed]).stream().pipeThrough(ds);
        const text = await new Response(stream).text();
        const parsed = parseCtbPlotStyleText(text, fallbackName);
        return { ...parsed, binary: true };
      } catch {
        // Fall through to plain text parse
      }
    }
  }
  const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  return { ...parseCtbPlotStyleText(text, fallbackName), binary: false };
}

export function resolvePlotStylePen(
  pens: PlotStylePenMap | undefined,
  aciColor: number | undefined,
  hexColor: string,
  styleName?: string
): PlotStylePenRule | null {
  if (!pens) return null;
  if (styleName && pens[styleName]) return pens[styleName];
  if (aciColor !== undefined && pens[String(aciColor)]) return pens[String(aciColor)];
  if (hexColor && pens[hexColor.toLowerCase()]) return pens[hexColor.toLowerCase()];
  if (hexColor && pens[hexColor.toUpperCase()]) return pens[hexColor.toUpperCase()];
  return null;
}

/* ── 7. Official AutoCAD Arbitrary Axis Algorithm (3D OCS -> WCS) ───────── */

export interface OcsBasis {
  ax: [number, number, number];
  ay: [number, number, number];
  az: [number, number, number];
  isIdentity: boolean;
  isInvertedZ: boolean;
}

function normalize3(x: number, y: number, z: number): [number, number, number] {
  const len = Math.hypot(x, y, z);
  if (len < 1e-12) return [0, 0, 1];
  return [x / len, y / len, z / len];
}

function cross3(
  a: [number, number, number],
  b: [number, number, number]
): [number, number, number] {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function buildOcsBasis(extrusion?: { x?: number; y?: number; z?: number } | null): OcsBasis {
  if (!extrusion) {
    return { ax: [1, 0, 0], ay: [0, 1, 0], az: [0, 0, 1], isIdentity: true, isInvertedZ: false };
  }
  const az = normalize3(Number(extrusion.x) || 0, Number(extrusion.y) || 0, Number(extrusion.z ?? 1));
  if (Math.abs(az[0]) < 1e-6 && Math.abs(az[1]) < 1e-6) {
    if (az[2] >= 0) {
      return { ax: [1, 0, 0], ay: [0, 1, 0], az: [0, 0, 1], isIdentity: true, isInvertedZ: false };
    }
    return { ax: [-1, 0, 0], ay: [0, 1, 0], az: [0, 0, -1], isIdentity: false, isInvertedZ: true };
  }
  const threshold = 1 / 64;
  const ref: [number, number, number] =
    Math.abs(az[0]) < threshold && Math.abs(az[1]) < threshold ? [0, 1, 0] : [0, 0, 1];
  const axRaw = cross3(ref, az);
  const ax = normalize3(axRaw[0], axRaw[1], axRaw[2]);
  const ayRaw = cross3(az, ax);
  const ay = normalize3(ayRaw[0], ayRaw[1], ayRaw[2]);
  return { ax, ay, az, isIdentity: false, isInvertedZ: false };
}

export function transformOcsPointToWcs(
  pt: { x?: number; y?: number; z?: number },
  basis: OcsBasis,
  elevation = 0
): Point2D {
  const ox = Number(pt.x) || 0;
  const oy = Number(pt.y) || 0;
  const oz = Number(pt.z ?? elevation) || 0;
  if (basis.isIdentity) return { x: ox, y: oy };
  if (basis.isInvertedZ) return { x: -ox, y: oy };
  return {
    x: ox * basis.ax[0] + oy * basis.ay[0] + oz * basis.az[0],
    y: ox * basis.ax[1] + oy * basis.ay[1] + oz * basis.az[1],
  };
}

/* ── 8. ACIS / SAT Wireframe Extractor (3DSOLID, REGION, BODY, SURFACE) ── */

export function extractAcisWireframeEntities(
  satData: string | undefined,
  base: Pick<CadEntity, 'layerId' | 'color' | 'linetype' | 'lineweight' | 'transparency'>
): CadEntity[] {
  if (!satData || typeof satData !== 'string') return [];
  // Detect ASCII SAT lines containing `point` and `straight-curve` or `edge`
  if (!/\bpoint\b|\bstraight-curve\b|\bellipse-curve\b/i.test(satData)) {
    return [];
  }

  const lines = satData.split(/\r?\n/);
  const points: Point2D[] = [];
  const out: CadEntity[] = [];

  for (const line of lines) {
    // Parse SAT point lines: e.g. `point $-1 $-1 12.5 45.0 0.0 #`
    const ptMatch = line.match(/\bpoint\b.*?(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\s+(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\s+(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\s*#/);
    if (ptMatch) {
      const px = parseFloat(ptMatch[1]);
      const py = parseFloat(ptMatch[2]);
      if (Number.isFinite(px) && Number.isFinite(py)) {
        points.push({ x: px, y: py });
      }
      continue;
    }

    // Parse straight-curve ray segments as short construction segments if bounded
    const scMatch = line.match(/\bstraight-curve\b.*?(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\s+(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\s+(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\s+(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\s+(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\s+(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/);
    if (scMatch) {
      const ox = parseFloat(scMatch[1]);
      const oy = parseFloat(scMatch[2]);
      const dx = parseFloat(scMatch[4]);
      const dy = parseFloat(scMatch[5]);
      if (Number.isFinite(ox) && Number.isFinite(oy) && Number.isFinite(dx) && Number.isFinite(dy)) {
        points.push({ x: ox, y: oy });
      }
    }
  }

  if (points.length >= 2) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of points) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    if (Number.isFinite(minX) && maxX > minX && maxY > minY) {
      out.push({
        ...base,
        id: createId('acis'),
        type: 'polyline',
        points: [
          { x: minX, y: minY },
          { x: maxX, y: minY },
          { x: maxX, y: maxY },
          { x: minX, y: maxY },
        ],
        closed: true,
      });
    }
  }
  return out;
}

/* ── 9. SPATIAL_FILTER (XCLIP) Polygon Resolver ─────────────────────────── */

export function resolveSpatialFilterPolygon(filter: {
  clipBoundaryVisible?: boolean;
  vertices?: Array<{ x?: number; y?: number }>;
  origin?: { x?: number; y?: number };
  matrix?: number[];
}): Point2D[] | null {
  if (!filter || filter.clipBoundaryVisible === false) return null;
  const verts = Array.isArray(filter.vertices) ? filter.vertices : [];
  if (verts.length < 2) return null;
  const ox = Number(filter.origin?.x) || 0;
  const oy = Number(filter.origin?.y) || 0;

  // Apply 4x3 column-major matrix if non-identity
  const m = Array.isArray(filter.matrix) && filter.matrix.length >= 12 ? filter.matrix : null;
  const tx = (x: number, y: number): Point2D => {
    const lx = x + ox;
    const ly = y + oy;
    if (!m) return { x: lx, y: ly };
    return {
      x: m[0] * lx + m[3] * ly + m[9],
      y: m[1] * lx + m[4] * ly + m[10],
    };
  };

  if (verts.length === 2) {
    const p1 = tx(Number(verts[0].x) || 0, Number(verts[0].y) || 0);
    const p2 = tx(Number(verts[1].x) || 0, Number(verts[1].y) || 0);
    const minX = Math.min(p1.x, p2.x);
    const maxX = Math.max(p1.x, p2.x);
    const minY = Math.min(p1.y, p2.y);
    const maxY = Math.max(p1.y, p2.y);
    if (maxX - minX < 1e-6 || maxY - minY < 1e-6) return null;
    return [
      { x: minX, y: minY },
      { x: maxX, y: minY },
      { x: maxX, y: maxY },
      { x: minX, y: maxY },
    ];
  }

  return verts.map((v) => tx(Number(v.x) || 0, Number(v.y) || 0));
}

/* ── 10. Dynamic AutoCAD FIELD Expression Evaluator ─────────────────────── */

export interface CadFieldContext {
  filename?: string;
  author?: string;
  layoutName?: string;
  units?: string;
  entityCount?: number;
  date?: Date;
}

function safeEvalSimpleMath(expr: string): number | null {
  const clean = expr.replace(/\s+/g, '');
  if (!/^[0-9+\-*/().]+$/.test(clean) || clean.length === 0 || clean.length > 120) {
    return null;
  }
  try {
    // Recursive-descent arithmetic evaluator (no eval/Function)
    let pos = 0;
    const parseExpr = (): number => {
      let val = parseTerm();
      while (pos < clean.length && (clean[pos] === '+' || clean[pos] === '-')) {
        const op = clean[pos++];
        const rhs = parseTerm();
        val = op === '+' ? val + rhs : val - rhs;
      }
      return val;
    };
    const parseTerm = (): number => {
      let val = parseFactor();
      while (pos < clean.length && (clean[pos] === '*' || clean[pos] === '/')) {
        const op = clean[pos++];
        const rhs = parseFactor();
        val = op === '*' ? val * rhs : rhs !== 0 ? val / rhs : NaN;
      }
      return val;
    };
    const parseFactor = (): number => {
      if (clean[pos] === '+') {
        pos++;
        return parseFactor();
      }
      if (clean[pos] === '-') {
        pos++;
        return -parseFactor();
      }
      if (clean[pos] === '(') {
        pos++;
        const v = parseExpr();
        if (clean[pos] === ')') pos++;
        return v;
      }
      const start = pos;
      while (pos < clean.length && /[0-9.]/.test(clean[pos])) pos++;
      return Number(clean.slice(start, pos));
    };
    const res = parseExpr();
    return Number.isFinite(res) && pos === clean.length ? res : null;
  } catch {
    return null;
  }
}

export function evaluateCadFieldExpression(raw: string, ctx: CadFieldContext = {}): string {
  if (!raw || !raw.includes('%<')) return raw;
  const now = ctx.date || new Date();
  return raw.replace(/%<([^>]+)>%/g, (_full, innerRaw: string) => {
    const inner = String(innerRaw || '').trim();
    const acVar = inner.match(/^\\AcVar\s+([A-Za-z0-9_]+)/i);
    if (acVar) {
      const key = acVar[1].toLowerCase();
      if (key === 'filename') return ctx.filename || 'Drawing.dwg';
      if (key === 'date' || key === 'savedate' || key === 'createdate' || key === 'plotdate') {
        return now.toISOString().slice(0, 10);
      }
      if (key === 'ctab' || key === 'layout') return ctx.layoutName || 'Model';
      if (key === 'author' || key === 'login') return ctx.author || 'User';
      if (key === 'insunits' || key === 'units') return ctx.units || 'mm';
      if (key === 'entitycount') return String(ctx.entityCount ?? 0);
      return key.toUpperCase();
    }
    const acExpr = inner.match(/^\\AcExpr\s+(.+?)(?:\s+\\f\s+"([^"]*)")?$/i);
    if (acExpr) {
      const evalNum = safeEvalSimpleMath(acExpr[1]);
      if (evalNum !== null) {
        return Number.isInteger(evalNum) ? String(evalNum) : evalNum.toFixed(3).replace(/\.?0+$/, '');
      }
      return acExpr[1].trim();
    }
    const acSm = inner.match(/^\\AcSm\s+([A-Za-z0-9_.]+)/i);
    if (acSm) {
      const prop = acSm[1].split('.').pop() || acSm[1];
      if (/number/i.test(prop)) return '1';
      if (/title/i.test(prop)) return ctx.layoutName || ctx.filename || 'Sheet';
      return prop;
    }
    // Strip formatting suffix from unresolved %<\AcObjProp ...>%
    const objProp = inner.match(/^\\AcObjProp\s+[^.]*\.([A-Za-z0-9_]+)/i);
    if (objProp) return `[${objProp[1]}]`;
    return '';
  });
}

/* ── 11. Browser Custom Font Loader (.TTF / .OTF / .WOFF2 / .SHX alias) ─── */

export async function registerUploadedCadFont(
  fileName: string,
  data: ArrayBuffer
): Promise<{
  fontFamily: string;
  stem: string;
  isShx: boolean;
  loaded: boolean;
  glyphCount?: number;
  format?: 'unifont' | 'shapes' | 'bigfont';
}> {
  const { clean, stem, isShx } = stripFontPathAndExt(fileName);
  if (stem && clean && data.byteLength > 0) {
    CUSTOM_FONT_FILES.set(stem, { fileName: clean, bytes: new Uint8Array(data.slice(0)) });
  }
  const safeFamily = `CAD_${(stem || 'custom').replace(/[^a-zA-Z0-9_]/g, '_')}`;
  if (isShx) {
    // Parse authentic binary AutoCAD SHX vector stroke bytecode and register it
    // for Canvas/PDF stroke rendering, while keeping a CSS fallback alias for
    // any characters outside the SHX glyph table.
    const mapped = SHX_FONT_MAP[stem]?.family || '"Space Grotesk", "Consolas", monospace';
    registerCustomFontAlias(clean, mapped);
    try {
      const parsed = parseShxFont(data, clean);
      if (parsed.glyphs.size > 0) {
        registerShxFont(parsed);
        return {
          fontFamily: mapped,
          stem,
          isShx: true,
          loaded: true,
          glyphCount: parsed.glyphs.size,
          format: parsed.format,
        };
      }
    } catch {
      // Fall back to alias-only mode if file is corrupt or unsupported.
    }
    return { fontFamily: mapped, stem, isShx: true, loaded: true, glyphCount: 0 };
  }
  if (typeof FontFace !== 'undefined' && typeof document !== 'undefined' && document.fonts) {
    const face = new FontFace(safeFamily, data);
    await face.load();
    document.fonts.add(face);
    registerCustomFontAlias(clean, `"${safeFamily}", sans-serif`);
    return { fontFamily: `"${safeFamily}", sans-serif`, stem, isShx: false, loaded: true };
  }
  registerCustomFontAlias(clean, `"${safeFamily}", sans-serif`);
  return { fontFamily: `"${safeFamily}", sans-serif`, stem, isShx: false, loaded: false };
}

/* ── Global Persistent Plot Style Table (.CTB / .STB) Library ── */

const GLOBAL_PLOT_STYLES_KEY = 'cadmaster.plotStyles.v1';

export function loadGlobalPlotStyleLibrary(storage?: Storage): Record<string, PlotStylePenMap> {
  try {
    const s = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    if (!s) return {};
    const raw = s.getItem(GLOBAL_PLOT_STYLES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, PlotStylePenMap>)
      : {};
  } catch {
    return {};
  }
}

export function saveGlobalPlotStylePreset(
  name: string,
  pens: PlotStylePenMap,
  storage?: Storage
): Record<string, PlotStylePenMap> {
  const cleanName = name.trim();
  const lib = loadGlobalPlotStyleLibrary(storage);
  if (!cleanName) return lib;
  const next = { ...lib, [cleanName]: pens };
  try {
    const s = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    s?.setItem(GLOBAL_PLOT_STYLES_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
  return next;
}

export function deleteGlobalPlotStylePreset(
  name: string,
  storage?: Storage
): Record<string, PlotStylePenMap> {
  const lib = loadGlobalPlotStyleLibrary(storage);
  const next = { ...lib };
  delete next[name];
  try {
    const s = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    s?.setItem(GLOBAL_PLOT_STYLES_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
  return next;
}

