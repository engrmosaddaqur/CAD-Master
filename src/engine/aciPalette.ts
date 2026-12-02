/**
 * Official AutoCAD 256-Color ACI (AutoCAD Color Index) Palette
 * Indices 1..9: Primary & standard neutral tones (7 flips white on dark viewports)
 * Indices 10..249: 24-hue chromatic wheel x 5 brightness tiers x 2 saturations
 * Indices 250..255: Architectural grayscale ramp
 */

const STANDARD_1_TO_9: Record<number, string> = {
  1: '#ff0000',
  2: '#ffff00',
  3: '#00ff00',
  4: '#00ffff',
  5: '#0000ff',
  6: '#ff00ff',
  7: '#ffffff',
  8: '#808080',
  9: '#c0c0c0',
};

const GRAYSCALE_250_TO_255: Record<number, string> = {
  250: '#474747',
  251: '#5b5b5b',
  252: '#848484',
  253: '#adadad',
  254: '#d6d6d6',
  255: '#ffffff',
};

const VALUE_TIERS = [1.0, 0.8, 0.6, 0.5, 0.3];

function hsvToHex(hDeg: number, s: number, v: number): string {
  const c = v * s;
  const hp = ((hDeg % 360) + 360) % 360 / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r1 = 0, g1 = 0, b1 = 0;
  if (hp < 1) [r1, g1, b1] = [c, x, 0];
  else if (hp < 2) [r1, g1, b1] = [x, c, 0];
  else if (hp < 3) [r1, g1, b1] = [0, c, x];
  else if (hp < 4) [r1, g1, b1] = [0, x, c];
  else if (hp < 5) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];
  const m = v - c;
  const r = Math.round((r1 + m) * 255);
  const g = Math.round((g1 + m) * 255);
  const b = Math.round((b1 + m) * 255);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export const ACI_PALETTE: string[] = Array.from({ length: 256 }, (_, idx) => {
  if (idx === 0) return '#ffffff';
  if (idx >= 1 && idx <= 9) return STANDARD_1_TO_9[idx];
  if (idx >= 250 && idx <= 255) return GRAYSCALE_250_TO_255[idx];
  const offset = idx - 10;
  const hueStep = Math.floor(offset / 10); // 0..23
  const sub = offset % 10; // 0..9
  const tier = Math.floor(sub / 2); // 0..4
  const pastel = sub % 2 === 1;
  const hueDeg = hueStep * 15;
  const s = pastel ? 0.5 : 1.0;
  const v = VALUE_TIERS[tier] ?? 0.8;
  return hsvToHex(hueDeg, s, v);
});

export function aciIndexToHex(aci: number): string {
  const abs = Math.trunc(Math.abs(aci));
  if (abs === 0) return 'BYBLOCK';
  if (abs === 256) return 'BYLAYER';
  if (abs >= 1 && abs <= 255) return ACI_PALETTE[abs];
  return '#ffffff';
}

export function hexToNearestAci(hex: string): number {
  if (!hex || hex === 'BYLAYER') return 256;
  if (hex === 'BYBLOCK') return 0;
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return 7;
  const r = parseInt(m[1].slice(0, 2), 16);
  const g = parseInt(m[1].slice(2, 4), 16);
  const b = parseInt(m[1].slice(4, 6), 16);

  // Check primary 1..9 first for clean canonical exports
  let best = 7;
  let bestDist = Infinity;
  for (let i = 1; i <= 255; i++) {
    const h = ACI_PALETTE[i];
    const hr = parseInt(h.slice(1, 3), 16);
    const hg = parseInt(h.slice(3, 5), 16);
    const hb = parseInt(h.slice(5, 7), 16);
    const d = (r - hr) ** 2 + (g - hg) ** 2 + (b - hb) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = i;
      if (d === 0) break;
    }
  }
  return best;
}
