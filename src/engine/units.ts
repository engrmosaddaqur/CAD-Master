import { scaleEntity } from './math';
import type {
  AngleBaseDirection,
  AngularUnitFormat,
  CadEntity,
  DimensionStyle,
  DraftingSettings,
  DrawingDocument,
  LinearUnitFormat,
  UnitName,
} from './types';

export interface UnitDefinition {
  id: UnitName;
  name: string;
  shortLabel: string;
  insunits: number;
  metersPerUnit: number;
  system: 'metric' | 'imperial' | 'unitless';
  defaultFormat: LinearUnitFormat;
  defaultPrecision: number;
  defaultGrid: number;
  defaultSnap: number;
  defaultDimTextHeight: number;
  secondaryUnit: UnitName;
}

export const UNIT_DEFINITIONS: Record<UnitName, UnitDefinition> = {
  mm: {
    id: 'mm',
    name: 'Millimeters',
    shortLabel: 'mm',
    insunits: 4,
    metersPerUnit: 0.001,
    system: 'metric',
    defaultFormat: 'Decimal',
    defaultPrecision: 2,
    defaultGrid: 500,
    defaultSnap: 100,
    defaultDimTextHeight: 180,
    secondaryUnit: 'in',
  },
  cm: {
    id: 'cm',
    name: 'Centimeters',
    shortLabel: 'cm',
    insunits: 5,
    metersPerUnit: 0.01,
    system: 'metric',
    defaultFormat: 'Decimal',
    defaultPrecision: 2,
    defaultGrid: 50,
    defaultSnap: 10,
    defaultDimTextHeight: 18,
    secondaryUnit: 'in',
  },
  m: {
    id: 'm',
    name: 'Meters',
    shortLabel: 'm',
    insunits: 6,
    metersPerUnit: 1,
    system: 'metric',
    defaultFormat: 'Decimal',
    defaultPrecision: 3,
    defaultGrid: 1,
    defaultSnap: 0.25,
    defaultDimTextHeight: 0.25,
    secondaryUnit: 'ft',
  },
  km: {
    id: 'km',
    name: 'Kilometers',
    shortLabel: 'km',
    insunits: 7,
    metersPerUnit: 1000,
    system: 'metric',
    defaultFormat: 'Decimal',
    defaultPrecision: 4,
    defaultGrid: 0.5,
    defaultSnap: 0.1,
    defaultDimTextHeight: 0.05,
    secondaryUnit: 'mi',
  },
  um: {
    id: 'um',
    name: 'Micrometers',
    shortLabel: 'μm',
    insunits: 13,
    metersPerUnit: 1e-6,
    system: 'metric',
    defaultFormat: 'Decimal',
    defaultPrecision: 1,
    defaultGrid: 500,
    defaultSnap: 100,
    defaultDimTextHeight: 150,
    secondaryUnit: 'in',
  },
  in: {
    id: 'in',
    name: 'Inches',
    shortLabel: 'in',
    insunits: 1,
    metersPerUnit: 0.0254,
    system: 'imperial',
    defaultFormat: 'Architectural',
    defaultPrecision: 2,
    defaultGrid: 12,
    defaultSnap: 1,
    defaultDimTextHeight: 6,
    secondaryUnit: 'mm',
  },
  ft: {
    id: 'ft',
    name: 'Feet',
    shortLabel: 'ft',
    insunits: 2,
    metersPerUnit: 0.3048,
    system: 'imperial',
    defaultFormat: 'Engineering',
    defaultPrecision: 2,
    defaultGrid: 5,
    defaultSnap: 1,
    defaultDimTextHeight: 0.75,
    secondaryUnit: 'm',
  },
  yd: {
    id: 'yd',
    name: 'Yards',
    shortLabel: 'yd',
    insunits: 10,
    metersPerUnit: 0.9144,
    system: 'imperial',
    defaultFormat: 'Decimal',
    defaultPrecision: 3,
    defaultGrid: 5,
    defaultSnap: 1,
    defaultDimTextHeight: 0.5,
    secondaryUnit: 'm',
  },
  mi: {
    id: 'mi',
    name: 'Miles',
    shortLabel: 'mi',
    insunits: 3,
    metersPerUnit: 1609.344,
    system: 'imperial',
    defaultFormat: 'Decimal',
    defaultPrecision: 4,
    defaultGrid: 0.5,
    defaultSnap: 0.1,
    defaultDimTextHeight: 0.05,
    secondaryUnit: 'km',
  },
  unitless: {
    id: 'unitless',
    name: 'Unitless',
    shortLabel: 'units',
    insunits: 0,
    metersPerUnit: 1,
    system: 'unitless',
    defaultFormat: 'Decimal',
    defaultPrecision: 2,
    defaultGrid: 100,
    defaultSnap: 10,
    defaultDimTextHeight: 10,
    secondaryUnit: 'm',
  },
};

export const UNIT_LIST: UnitDefinition[] = [
  UNIT_DEFINITIONS.mm,
  UNIT_DEFINITIONS.cm,
  UNIT_DEFINITIONS.m,
  UNIT_DEFINITIONS.km,
  UNIT_DEFINITIONS.um,
  UNIT_DEFINITIONS.in,
  UNIT_DEFINITIONS.ft,
  UNIT_DEFINITIONS.yd,
  UNIT_DEFINITIONS.mi,
  UNIT_DEFINITIONS.unitless,
];

export function getUnitDefinition(unit?: UnitName | string): UnitDefinition {
  if (unit && unit in UNIT_DEFINITIONS) {
    return UNIT_DEFINITIONS[unit as UnitName];
  }
  return UNIT_DEFINITIONS.mm;
}

export function getUnitScaleFactor(fromUnit: UnitName, toUnit: UnitName): number {
  if (fromUnit === toUnit) return 1;
  const fromDef = getUnitDefinition(fromUnit);
  const toDef = getUnitDefinition(toUnit);
  if (fromDef.id === 'unitless' || toDef.id === 'unitless') return 1;
  return fromDef.metersPerUnit / toDef.metersPerUnit;
}

export function convertUnitValue(value: number, fromUnit: UnitName, toUnit: UnitName): number {
  return value * getUnitScaleFactor(fromUnit, toUnit);
}

export function convertAreaValue(area: number, fromUnit: UnitName, toUnit: UnitName): number {
  const f = getUnitScaleFactor(fromUnit, toUnit);
  return area * f * f;
}

export function insunitsToUnitName(insunits?: number): UnitName | null {
  switch (insunits) {
    case 0:
      return 'unitless';
    case 1:
      return 'in';
    case 2:
      return 'ft';
    case 3:
      return 'mi';
    case 4:
      return 'mm';
    case 5:
      return 'cm';
    case 6:
      return 'm';
    case 7:
      return 'km';
    case 10:
      return 'yd';
    case 13:
      return 'um';
    default:
      return null;
  }
}

export function unitNameToInsunits(unit?: UnitName): number {
  return getUnitDefinition(unit).insunits;
}

export function lunitsToFormat(lunits?: number): LinearUnitFormat | null {
  switch (lunits) {
    case 1:
      return 'Scientific';
    case 2:
      return 'Decimal';
    case 3:
      return 'Engineering';
    case 4:
      return 'Architectural';
    case 5:
      return 'Fractional';
    default:
      return null;
  }
}

export function formatToLunits(fmt?: LinearUnitFormat): number {
  switch (fmt) {
    case 'Scientific':
      return 1;
    case 'Engineering':
      return 3;
    case 'Architectural':
      return 4;
    case 'Fractional':
      return 5;
    case 'Decimal':
    default:
      return 2;
  }
}

export function aunitsToFormat(aunits?: number): AngularUnitFormat | null {
  switch (aunits) {
    case 0:
      return 'DecimalDegrees';
    case 1:
      return 'DegMinSec';
    case 2:
      return 'Grads';
    case 3:
      return 'Radians';
    case 4:
      return 'Surveyor';
    default:
      return null;
  }
}

export function formatToAunits(fmt?: AngularUnitFormat): number {
  switch (fmt) {
    case 'DegMinSec':
      return 1;
    case 'Grads':
      return 2;
    case 'Radians':
      return 3;
    case 'Surveyor':
      return 4;
    case 'DecimalDegrees':
    default:
      return 0;
  }
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

function formatFractionPart(absValue: number, denominator: number): { whole: number; num: number; den: number } {
  const den = Math.max(1, Math.min(256, Math.round(denominator)));
  const totalUnits = Math.round(absValue * den);
  const whole = Math.floor(totalUnits / den);
  const rem = totalUnits % den;
  if (rem === 0) return { whole, num: 0, den: 1 };
  const g = gcd(rem, den);
  return { whole, num: rem / g, den: den / g };
}

export interface LinearFormatOptions {
  units?: UnitName;
  linearUnitFormat?: LinearUnitFormat;
  precision?: number;
  fractionPrecision?: number;
  decimalSeparator?: '.' | ',';
  includeUnitSuffix?: boolean;
}

function toInchesForImperialFormat(value: number, units: UnitName): number {
  if (units === 'in' || units === 'unitless') return value;
  if (units === 'ft') return value * 12;
  if (units === 'yd') return value * 36;
  return convertUnitValue(value, units, 'in');
}

export function formatLinearValue(
  value: number,
  options: LinearFormatOptions | DraftingSettings = {}
): string {
  const safeVal = Math.abs(value) < 1e-10 ? 0 : value;
  const sign = safeVal < 0 ? '-' : '';
  const abs = Math.abs(safeVal);
  const units: UnitName = options.units || 'mm';
  const format: LinearUnitFormat = options.linearUnitFormat || 'Decimal';
  const precision = Math.max(0, Math.min(8, options.precision ?? 2));
  const fracDen = 'fractionPrecision' in options && options.fractionPrecision ? options.fractionPrecision : 16;
  const decSep = 'decimalSeparator' in options && options.decimalSeparator ? options.decimalSeparator : '.';
  const includeSuffix = 'includeUnitSuffix' in options ? Boolean(options.includeUnitSuffix) : false;

  const applySep = (s: string) => (decSep === ',' ? s.replace(/\./g, ',') : s);
  const unitSuffix = includeSuffix && units !== 'unitless' ? ` ${getUnitDefinition(units).shortLabel}` : '';

  if (format === 'Scientific') {
    const exp = safeVal === 0 ? (0).toExponential(Math.min(4, Math.max(1, precision))) : safeVal.toExponential(Math.min(6, Math.max(1, precision)));
    return `${applySep(exp.toUpperCase())}${unitSuffix}`;
  }

  if (format === 'Architectural') {
    const totalInches = toInchesForImperialFormat(abs, units);
    const { whole: wholeInchesTotal, num, den } = formatFractionPart(totalInches, fracDen);
    const feet = Math.floor(wholeInchesTotal / 12);
    const remInches = wholeInchesTotal % 12;
    const inchStr = num > 0 ? (remInches > 0 ? `${remInches} ${num}/${den}"` : `${num}/${den}"`) : `${remInches}"`;
    return `${sign}${feet}'-${inchStr}`;
  }

  if (format === 'Engineering') {
    const totalInches = toInchesForImperialFormat(abs, units);
    let feet = Math.floor(totalInches / 12);
    let remInches = totalInches - feet * 12;
    const roundedStr = remInches.toFixed(Math.min(6, precision));
    if (parseFloat(roundedStr) >= 12) {
      feet += 1;
      remInches = 0;
    }
    return `${sign}${feet}'-${applySep(remInches.toFixed(Math.min(6, precision)))}"`;
  }

  if (format === 'Fractional') {
    const { whole, num, den } = formatFractionPart(abs, fracDen);
    const body =
      num > 0
        ? whole > 0
          ? `${whole} ${num}/${den}`
          : `${num}/${den}`
        : `${whole}`;
    const quote = units === 'in' ? '"' : unitSuffix;
    return `${sign}${body}${quote}`;
  }

  // Decimal
  return `${applySep(safeVal.toFixed(precision))}${unitSuffix}`;
}

export function formatAreaValue(
  areaSqUnits: number,
  settings: Pick<DraftingSettings, 'units' | 'precision'> & Partial<DraftingSettings>
): string {
  const units = settings.units || 'mm';
  const p = Math.max(0, Math.min(6, settings.precision ?? 2));
  const label = units === 'unitless' ? 'sq units' : `${getUnitDefinition(units).shortLabel}²`;
  return `${areaSqUnits.toFixed(p)} ${label}`;
}

export function getSecondaryUnit(settings: Partial<DraftingSettings>): UnitName {
  if (settings.dualUnitTarget && settings.dualUnitTarget !== settings.units) {
    return settings.dualUnitTarget;
  }
  return getUnitDefinition(settings.units).secondaryUnit;
}

export function formatDualLength(
  value: number,
  settings: Pick<DraftingSettings, 'units' | 'precision'> & Partial<DraftingSettings>
): string {
  const primary = formatLinearValue(value, { ...settings, includeUnitSuffix: true });
  if (!settings.dualUnits || settings.units === 'unitless') return primary;
  const secUnit = getSecondaryUnit(settings);
  const converted = convertUnitValue(value, settings.units, secUnit);
  const secFormat: LinearUnitFormat = secUnit === 'in' ? 'Architectural' : secUnit === 'ft' ? 'Engineering' : 'Decimal';
  const secStr = formatLinearValue(converted, {
    units: secUnit,
    linearUnitFormat: secFormat,
    precision: secUnit === 'm' || secUnit === 'km' ? Math.max(2, settings.precision) : settings.precision,
    fractionPrecision: settings.fractionPrecision ?? 16,
    includeUnitSuffix: true,
  });
  return `${primary} [${secStr}]`;
}

export function formatDualArea(
  areaSqUnits: number,
  settings: Pick<DraftingSettings, 'units' | 'precision'> & Partial<DraftingSettings>
): string {
  const primary = formatAreaValue(areaSqUnits, settings);
  if (!settings.dualUnits || settings.units === 'unitless') return primary;
  // For mm/cm also show smart m² + imperial sq ft, or secondary unit area
  const secUnit: UnitName =
    settings.dualUnitTarget && settings.dualUnitTarget !== settings.units
      ? settings.dualUnitTarget
      : settings.units === 'mm' || settings.units === 'cm' || settings.units === 'm'
        ? 'ft'
        : 'm';
  const convArea = convertAreaValue(areaSqUnits, settings.units, secUnit);
  const p = Math.max(2, Math.min(4, settings.precision ?? 2));
  return `${primary} [${convArea.toFixed(p)} ${getUnitDefinition(secUnit).shortLabel}²]`;
}

function getBaseAngleOffsetDeg(dir?: AngleBaseDirection): number {
  switch (dir) {
    case 'north':
      return 90;
    case 'west':
      return 180;
    case 'south':
      return 270;
    case 'east':
    default:
      return 0;
  }
}

function normalizeDeg360(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function formatDmsBody(degAbs: number, secPrec = 0): string {
  const safe = Math.abs(degAbs);
  let d = Math.floor(safe);
  const remMin = (safe - d) * 60;
  let m = Math.floor(remMin);
  let s = (remMin - m) * 60;
  const sRounded = parseFloat(s.toFixed(secPrec));
  if (sRounded >= 60) {
    s = 0;
    m += 1;
  }
  if (m >= 60) {
    m = 0;
    d += 1;
  }
  const sStr = secPrec > 0 ? s.toFixed(secPrec).padStart(3 + secPrec, '0') : Math.round(s).toString().padStart(2, '0');
  return `${d}°${String(m).padStart(2, '0')}'${sStr}"`;
}

export function formatAngleValue(
  mathDegCCWFromEast: number,
  settings?: Partial<DraftingSettings>
): string {
  const fmt: AngularUnitFormat = settings?.angularUnitFormat || 'DecimalDegrees';
  const prec = Math.max(0, Math.min(6, settings?.angularPrecision ?? 2));

  if (fmt === 'Surveyor') {
    // Bearing uses standard geographic azimuth (0=North clockwise, East=90)
    const mathNorm = normalizeDeg360(mathDegCCWFromEast);
    const azimuth = normalizeDeg360(90 - mathNorm);
    let ns: 'N' | 'S' = 'N';
    let ew: 'E' | 'W' = 'E';
    let bearing = azimuth;
    if (azimuth <= 90) {
      ns = 'N';
      ew = 'E';
      bearing = azimuth;
    } else if (azimuth <= 180) {
      ns = 'S';
      ew = 'E';
      bearing = 180 - azimuth;
    } else if (azimuth <= 270) {
      ns = 'S';
      ew = 'W';
      bearing = azimuth - 180;
    } else {
      ns = 'N';
      ew = 'W';
      bearing = 360 - azimuth;
    }
    return `${ns} ${formatDmsBody(bearing, Math.max(0, prec - 2))} ${ew}`;
  }

  const baseOffset = getBaseAngleOffsetDeg(settings?.angleBaseDirection);
  let deg = mathDegCCWFromEast - baseOffset;
  if (settings?.angleClockwise) {
    deg = -deg;
  }
  const norm = normalizeDeg360(deg);

  if (fmt === 'DegMinSec') {
    return formatDmsBody(norm, Math.max(0, prec - 2));
  }
  if (fmt === 'Grads') {
    const grads = (norm * 400) / 360;
    return `${grads.toFixed(prec)}g`;
  }
  if (fmt === 'Radians') {
    const rad = (norm * Math.PI) / 180;
    return `${rad.toFixed(Math.max(2, prec))}r`;
  }
  return `${norm.toFixed(Math.min(4, prec))}°`;
}

function parseFractionOrNumber(raw: string): number | null {
  const s = raw.trim();
  if (!s) return null;
  const mixed = /^(-?\d+)\s+(\d+)\s*\/\s*(\d+)$/.exec(s);
  if (mixed) {
    const w = parseInt(mixed[1], 10);
    const n = parseInt(mixed[2], 10);
    const d = parseInt(mixed[3], 10);
    if (d === 0) return null;
    const sign = w < 0 || s.startsWith('-') ? -1 : 1;
    return sign * (Math.abs(w) + n / d);
  }
  const frac = /^(-?\d+)\s*\/\s*(\d+)$/.exec(s);
  if (frac) {
    const n = parseInt(frac[1], 10);
    const d = parseInt(frac[2], 10);
    if (d === 0) return null;
    return n / d;
  }
  if (/^-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(s)) {
    const val = parseFloat(s);
    return Number.isFinite(val) ? val : null;
  }
  return null;
}

/**
 * Parses architectural feet-inches (`10'-6 1/2"`, `5'`, `6 3/4"`), explicit unit suffixes
 * (`2.5m`, `300cm`, `1500mm`, `12in`, `10ft`, `2yd`, `0.5km`, `500um`), or plain numbers,
 * returning the equivalent value expressed in `targetUnit`.
 */
export function parseUnitLength(raw: string, targetUnit: UnitName = 'mm'): number | null {
  const s = raw.trim();
  if (!s) return null;

  // 1. Feet and optional inches: e.g. 10'6", 10'-6 1/2", -4'-3.25", 5'
  const archMatch = /^([+-]?\d+(?:\.\d+)?)\s*'(?:\s*-?\s*(.*?)\s*"?)?$/.exec(s);
  if (archMatch) {
    const feetVal = parseFloat(archMatch[1]);
    if (!Number.isFinite(feetVal)) return null;
    const sign = archMatch[1].startsWith('-') ? -1 : 1;
    let inchesVal = 0;
    const inchPart = (archMatch[2] || '').replace(/"$/, '').trim();
    if (inchPart.length > 0) {
      const parsedIn = parseFractionOrNumber(inchPart);
      if (parsedIn === null) return null;
      inchesVal = Math.abs(parsedIn);
    }
    const totalInches = sign * (Math.abs(feetVal) * 12 + inchesVal);
    return convertUnitValue(totalInches, 'in', targetUnit);
  }

  // 2. Inches with trailing quote: e.g. 6 3/4", 1/2", 24.5"
  if (s.endsWith('"')) {
    const parsedIn = parseFractionOrNumber(s.slice(0, -1));
    if (parsedIn === null) return null;
    return convertUnitValue(parsedIn, 'in', targetUnit);
  }

  // 3. Explicit unit suffix: mm, cm, m, km, um, in, ft, yd, mi
  const suffixMatch = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\s*(mm|cm|km|um|μm|in|ft|yd|mi|m)$/i.exec(s);
  if (suffixMatch) {
    const num = parseFloat(suffixMatch[1]);
    if (!Number.isFinite(num)) return null;
    const rawUnit = suffixMatch[2].toLowerCase();
    const fromUnit: UnitName = rawUnit === 'μm' ? 'um' : (rawUnit as UnitName);
    return convertUnitValue(num, fromUnit, targetUnit);
  }

  // 4. Plain fraction or decimal/scientific number (assumed already in targetUnit)
  return parseFractionOrNumber(s);
}

/**
 * Parses an angle string (`45`, `45d30'15"`, `45°30'`, `50g`, `1.57r`, `N45d30'E`)
 * and returns standard CAD mathematical degrees (CCW from East = 0°).
 */
export function parseUnitAngle(raw: string, settings?: Partial<DraftingSettings>): number | null {
  const s = raw.trim();
  if (!s) return null;

  // Surveyor's bearing: N 45d30'15" E
  const surv = /^([NS])\s*(.*?)\s*([EW])$/i.exec(s);
  if (surv) {
    const ns = surv[1].toUpperCase();
    const ew = surv[3].toUpperCase();
    const inner = surv[2].trim();
    const bearingDeg = inner === '' ? 0 : parseRawAngleMagnitude(inner);
    if (bearingDeg === null) return null;
    let azimuth = 0;
    if (ns === 'N' && ew === 'E') azimuth = bearingDeg;
    else if (ns === 'S' && ew === 'E') azimuth = 180 - bearingDeg;
    else if (ns === 'S' && ew === 'W') azimuth = 180 + bearingDeg;
    else azimuth = 360 - bearingDeg;
    return 90 - azimuth;
  }

  // Radians
  const radMatch = /^([+-]?(?:\d+\.?\d*|\.\d+))\s*(?:r|rad)$/i.exec(s);
  if (radMatch) {
    const deg = (parseFloat(radMatch[1]) * 180) / Math.PI;
    return applyUserAngleOrientationToMath(deg, settings);
  }

  // Grads
  const gradMatch = /^([+-]?(?:\d+\.?\d*|\.\d+))\s*g(?:rad)?$/i.exec(s);
  if (gradMatch) {
    const deg = (parseFloat(gradMatch[1]) * 360) / 400;
    return applyUserAngleOrientationToMath(deg, settings);
  }

  const degVal = parseRawAngleMagnitude(s.replace(/°/g, 'd'));
  if (degVal === null) return null;
  return applyUserAngleOrientationToMath(degVal, settings);
}

function parseRawAngleMagnitude(s: string): number | null {
  const clean = s.trim().replace(/°/g, 'd');
  const dms = /^([+-]?\d+(?:\.\d+)?)\s*d(?:\s*(\d+(?:\.\d+)?)\s*'(?:\s*(\d+(?:\.\d+)?)\s*"?)?)?$/i.exec(clean);
  if (dms) {
    const d = parseFloat(dms[1]);
    const sign = dms[1].startsWith('-') ? -1 : 1;
    const m = dms[2] ? parseFloat(dms[2]) : 0;
    const sec = dms[3] ? parseFloat(dms[3]) : 0;
    if (!Number.isFinite(d) || !Number.isFinite(m) || !Number.isFinite(sec)) return null;
    return sign * (Math.abs(d) + m / 60 + sec / 3600);
  }
  const num = parseFloat(clean);
  return Number.isFinite(num) ? num : null;
}

function applyUserAngleOrientationToMath(userDeg: number, settings?: Partial<DraftingSettings>): number {
  const base = getBaseAngleOffsetDeg(settings?.angleBaseDirection);
  return settings?.angleClockwise ? base - userDeg : base + userDeg;
}

export interface UnitPreset {
  id: string;
  label: string;
  subtitle: string;
  patch: Partial<DraftingSettings>;
}

export const UNIT_PRESETS: UnitPreset[] = [
  {
    id: 'metric_arch_mm',
    label: 'Metric Arch (mm)',
    subtitle: 'Millimeters · Decimal (0.00) · Grid 500',
    patch: {
      units: 'mm',
      linearUnitFormat: 'Decimal',
      precision: 2,
      angularUnitFormat: 'DecimalDegrees',
      angularPrecision: 2,
      angleClockwise: false,
      angleBaseDirection: 'east',
      measurementSystem: 'metric',
      gridSpacing: 500,
      snapSpacing: 100,
    },
  },
  {
    id: 'metric_civil_m',
    label: 'Metric Civil (m)',
    subtitle: 'Meters · Decimal (0.000) · Grid 1.0',
    patch: {
      units: 'm',
      linearUnitFormat: 'Decimal',
      precision: 3,
      angularUnitFormat: 'DecimalDegrees',
      angularPrecision: 2,
      angleClockwise: false,
      angleBaseDirection: 'east',
      measurementSystem: 'metric',
      gridSpacing: 1,
      snapSpacing: 0.25,
    },
  },
  {
    id: 'imperial_arch',
    label: 'Imperial Arch (ft-in)',
    subtitle: "Inches · Architectural (1'-6 1/2\") · 1/16\"",
    patch: {
      units: 'in',
      linearUnitFormat: 'Architectural',
      precision: 2,
      fractionPrecision: 16,
      angularUnitFormat: 'DecimalDegrees',
      angularPrecision: 2,
      angleClockwise: false,
      angleBaseDirection: 'east',
      measurementSystem: 'imperial',
      gridSpacing: 12,
      snapSpacing: 1,
    },
  },
  {
    id: 'imperial_eng_ft',
    label: 'Imperial Civil (ft)',
    subtitle: "Feet · Engineering (12'-6.50\")",
    patch: {
      units: 'ft',
      linearUnitFormat: 'Engineering',
      precision: 2,
      angularUnitFormat: 'DecimalDegrees',
      angularPrecision: 2,
      angleClockwise: false,
      angleBaseDirection: 'east',
      measurementSystem: 'imperial',
      gridSpacing: 5,
      snapSpacing: 1,
    },
  },
  {
    id: 'surveyor_m',
    label: 'Land Survey (m / Bearing)',
    subtitle: 'Meters · Surveyor Bearings (N 45° E)',
    patch: {
      units: 'm',
      linearUnitFormat: 'Decimal',
      precision: 3,
      angularUnitFormat: 'Surveyor',
      angularPrecision: 2,
      angleClockwise: true,
      angleBaseDirection: 'north',
      measurementSystem: 'metric',
      gridSpacing: 10,
      snapSpacing: 1,
    },
  },
  {
    id: 'mech_fine_mm',
    label: 'Mechanical Fine (mm)',
    subtitle: 'Millimeters · 4 Decimals · Dual Inch',
    patch: {
      units: 'mm',
      linearUnitFormat: 'Decimal',
      precision: 3,
      angularUnitFormat: 'DecimalDegrees',
      angularPrecision: 3,
      angleClockwise: false,
      angleBaseDirection: 'east',
      dualUnits: true,
      dualUnitTarget: 'in',
      measurementSystem: 'metric',
      gridSpacing: 10,
      snapSpacing: 1,
    },
  },
];

export interface UnitConversionOptions {
  scaleGeometry: boolean;
  scaleAnnotationStyles: boolean;
  rescaleGridAndSnap: boolean;
  settingsPatch?: Partial<DraftingSettings>;
}

export interface UnitConversionResult {
  document: DrawingDocument;
  scaleFactor: number;
  entitiesConverted: number;
  blocksConverted: number;
}

function scaleDimensionStyleForUnits(style: DimensionStyle, factor: number, targetUnit: UnitName, targetFormat?: LinearUnitFormat): DimensionStyle {
  return {
    ...style,
    textHeight: Math.max(0.005, Number((style.textHeight * factor).toPrecision(5))),
    arrowSize: Math.max(0.003, Number((style.arrowSize * factor).toPrecision(5))),
    extLineOffset: Math.max(0, Number((style.extLineOffset * factor).toPrecision(5))),
    extLineExtend: Math.max(0, Number((style.extLineExtend * factor).toPrecision(5))),
    dimLineGap: Math.max(0, Number((style.dimLineGap * factor).toPrecision(5))),
    unitFormat: targetFormat || style.unitFormat,
    unitSuffix: style.unitSuffix.trim() ? ` ${getUnitDefinition(targetUnit).shortLabel}` : '',
  };
}

export function convertDocumentUnits(
  doc: DrawingDocument,
  targetUnit: UnitName,
  options: UnitConversionOptions
): UnitConversionResult {
  const fromUnit = doc.settings.units || 'mm';
  const factor = options.scaleGeometry ? getUnitScaleFactor(fromUnit, targetUnit) : 1;
  const targetDef = getUnitDefinition(targetUnit);
  const origin = { x: 0, y: 0 };

  let nextEntities: CadEntity[] = doc.entities;
  let entitiesConverted = 0;
  if (options.scaleGeometry && Math.abs(factor - 1) > 1e-12) {
    nextEntities = doc.entities.map((e) => scaleEntity(e, origin, factor));
    entitiesConverted = nextEntities.length;
  }

  let nextBlocks = doc.blocks;
  let blocksConverted = 0;
  if (options.scaleGeometry && Math.abs(factor - 1) > 1e-12) {
    nextBlocks = {};
    const targetBlockSystem =
      targetDef.system === 'imperial' ? 'FPS' : targetDef.system === 'metric' ? 'SI' : 'Unitless';
    for (const [key, blk] of Object.entries(doc.blocks)) {
      nextBlocks[key] = {
        ...blk,
        basePoint: { x: blk.basePoint.x * factor, y: blk.basePoint.y * factor },
        entities: blk.entities.map((e) => scaleEntity(e, origin, factor)),
        attributes: blk.attributes?.map((a) => ({
          ...a,
          position: a.position ? { x: a.position.x * factor, y: a.position.y * factor } : undefined,
          height: a.height ? a.height * factor : undefined,
        })),
        unitSystem: targetBlockSystem,
        unit: targetUnit,
        insunits: targetDef.insunits,
      };
      blocksConverted++;
    }
  }

  const nextLayouts =
    options.scaleGeometry && Math.abs(factor - 1) > 1e-12
      ? doc.layouts.map((lay) => ({
          ...lay,
          viewports: lay.viewports.map((vp) => ({
            ...vp,
            modelCenter: { x: vp.modelCenter.x * factor, y: vp.modelCenter.y * factor },
            modelScale: vp.modelScale / factor,
          })),
        }))
      : doc.layouts;

  const unitScale = getUnitScaleFactor(fromUnit, targetUnit);
  const targetFormat = options.settingsPatch?.linearUnitFormat ?? doc.settings.linearUnitFormat;
  const nextDimStyles =
    options.scaleAnnotationStyles && Math.abs(unitScale - 1) > 1e-12
      ? doc.dimStyles.map((s) => scaleDimensionStyleForUnits(s, unitScale, targetUnit, targetFormat))
      : targetFormat
        ? doc.dimStyles.map((s) =>
            s.id === doc.activeDimStyleId ? { ...s, unitFormat: targetFormat } : s
          )
        : doc.dimStyles;

  const nextTextStyles =
    options.scaleAnnotationStyles && Math.abs(unitScale - 1) > 1e-12
      ? doc.textStyles.map((ts) => ({
          ...ts,
          height: Math.max(0.005, Number((ts.height * unitScale).toPrecision(5))),
        }))
      : doc.textStyles;

  const nextGrid = options.rescaleGridAndSnap
    ? Math.max(0.001, Number((doc.settings.gridSpacing * unitScale).toPrecision(4)))
    : doc.settings.gridSpacing;
  const nextSnap = options.rescaleGridAndSnap
    ? Math.max(0.0005, Number((doc.settings.snapSpacing * unitScale).toPrecision(4)))
    : doc.settings.snapSpacing;

  const measurementSystem: 'metric' | 'imperial' =
    targetDef.system === 'imperial' ? 'imperial' : targetDef.system === 'metric' ? 'metric' : (doc.settings.measurementSystem || 'metric');

  const nextDoc: DrawingDocument = {
    ...doc,
    entities: nextEntities,
    blocks: nextBlocks,
    layouts: nextLayouts,
    dimStyles: nextDimStyles,
    textStyles: nextTextStyles,
    settings: {
      ...doc.settings,
      ...options.settingsPatch,
      units: targetUnit,
      measurementSystem,
      gridSpacing: nextGrid,
      snapSpacing: nextSnap,
    },
  };

  return {
    document: nextDoc,
    scaleFactor: factor,
    entitiesConverted,
    blocksConverted,
  };
}
