import type {
  BlockDefinition,
  DimensionArrowStyle,
  DrawingDocument,
  LeaderAttachmentMode,
  LeaderEntity,
  LeaderFrameStyle,
  LeaderLineType,
  LeaderPrefixSuffixMode,
  LeaderTagShape,
  MLeaderStyle,
  Point2D,
} from './types';

export type LeaderPlacementOrder = 'head_first' | 'landing_first' | 'content_first';
export type LeaderCollectSeparator = 'newline' | 'comma' | 'space';

export const LEADER_ANGLE_PRESETS: ReadonlyArray<number | null> = [null, 15, 30, 45, 60, 90, 120, 135];
export const LEADER_TEXT_ROTATION_PRESETS: ReadonlyArray<number> = [0, 15, 30, 45, 90];
export const LEADER_FIELD_TOKENS: ReadonlyArray<{ token: string; label: string; desc: string }> = [
  { token: '%LAYER%', label: 'Layer', desc: 'Current entity layer name' },
  { token: '%SCALE%', label: 'Scale', desc: 'Drawing annotation scale' },
  { token: '%SHEET%', label: 'Sheet', desc: 'Active Model/Layout tab' },
  { token: '%DATE%', label: 'Date', desc: 'Current YYYY-MM-DD date' },
  { token: '%STYLE%', label: 'Style', desc: 'Multileader style name' },
  { token: '%BRANCHES%', label: 'Arms', desc: 'Total arrow branch count' },
  { token: '%ANGLE%', label: 'Angle', desc: 'Primary leader approach angle' },
];

export interface LeaderDraftOptions {
  styleId: string;
  placementOrder: LeaderPlacementOrder;
  leaderType: LeaderLineType;
  maxPoints: number; // 0 = unlimited multi-segment until Enter/Finish; 2 = arrow -> landing; 3 = arrow -> bend -> landing
  hasArrowhead: boolean;
  arrowStyle: DimensionArrowStyle;
  arrowSize: number;
  hasDogleg: boolean;
  doglegLength: number;
  landingGap: number;
  contentType: 'mtext' | 'block' | 'none';
  tagShape: LeaderTagShape;
  blockName: string;
  tagSize: number;
  textHeight: number;
  textStyleId: string;
  textSide: 'auto' | 'left' | 'right';
  textAttachment: LeaderAttachmentMode;
  textAlign: 'auto' | 'left' | 'center' | 'right';
  textVerticalAlign: 'top' | 'middle' | 'bottom';
  textWidth: number;
  lineSpacingFactor: number;
  textRotation: number;
  leaderAnglePreset: number | null;
  fontBold: boolean;
  fontItalic: boolean;
  fontUnderline: boolean;
  fontStrikethrough: boolean;
  textPrefix: string;
  textSuffix: string;
  prefixSuffixMode: LeaderPrefixSuffixMode;
  frameStyle: LeaderFrameStyle;
  backgroundMask: boolean;
  backgroundMaskColor: string;
  textColor: string;
  leaderColor: string;
  overallScale: number;
  extendLeaderToText: boolean;
  breakSize: number;
  blockScale: number;
  blockRotation: number;
  annotative: boolean;
  defaultText: string;
}

export function resolveEffectiveFrameStyle(
  frameStyle?: LeaderFrameStyle,
  boxed?: boolean
): LeaderFrameStyle {
  if (frameStyle) return frameStyle;
  return boxed ? 'rect' : 'none';
}

export function leaderOptionsFromStyle(
  style: MLeaderStyle | undefined,
  fallbackTextHeight = 180,
  isMulti = true,
  defaultTextStyleId = 'txt_standard'
): LeaderDraftOptions {
  const th = Math.max(0.01, style?.textHeight ?? fallbackTextHeight);
  const arrowSize = Math.max(0.01, style?.arrowSize ?? th * 0.68);
  const doglegLength = Math.max(0, style?.doglegLength ?? th * 1.25);
  const landingGap = Math.max(0, style?.landingGap ?? th * 0.38);
  const frameStyle = resolveEffectiveFrameStyle(style?.frameStyle, style?.boxed);
  const att = style?.textAttachment || 'middle';
  const vAlign: 'top' | 'middle' | 'bottom' =
    style?.textVerticalAlign || (att === 'top' || att === 'underline_top' ? 'top' : att === 'bottom' || att === 'underline_bottom' ? 'bottom' : 'middle');
  return {
    styleId: style?.id || 'ml_standard',
    placementOrder: 'head_first',
    leaderType: style?.leaderType || 'straight',
    maxPoints: isMulti ? (style?.maxPoints ?? 2) : 0,
    hasArrowhead: style?.hasArrowhead !== false,
    arrowStyle: style?.arrowStyle || 'closed',
    arrowSize,
    hasDogleg: style?.hasDogleg !== undefined ? style.hasDogleg : isMulti || doglegLength > 0,
    doglegLength,
    landingGap,
    contentType: style?.contentType || 'mtext',
    tagShape: style?.tagShape || 'circle',
    blockName: style?.blockName || '',
    tagSize: Math.max(0.01, style?.tagSize ?? th * 1.1),
    textHeight: th,
    textStyleId: style?.textStyleId || defaultTextStyleId,
    textSide: 'auto',
    textAttachment: att,
    textAlign: style?.textAlign || 'auto',
    textVerticalAlign: vAlign,
    textWidth: Math.max(0, style?.textWidth ?? 0),
    lineSpacingFactor: Math.max(0.8, Math.min(3, style?.lineSpacingFactor ?? 1.25)),
    textRotation: Number.isFinite(style?.textRotation) ? Number(style?.textRotation) : 0,
    leaderAnglePreset: style?.leaderAnglePreset ?? null,
    fontBold: Boolean(style?.fontBold),
    fontItalic: Boolean(style?.fontItalic),
    fontUnderline: Boolean(style?.fontUnderline),
    fontStrikethrough: Boolean(style?.fontStrikethrough),
    textPrefix: style?.textPrefix || '',
    textSuffix: style?.textSuffix || '',
    prefixSuffixMode: style?.prefixSuffixMode || 'callout',
    frameStyle,
    backgroundMask: Boolean(style?.backgroundMask),
    backgroundMaskColor: style?.backgroundMaskColor || '',
    textColor: style?.textColor || 'BYLAYER',
    leaderColor: style?.leaderColor || 'BYLAYER',
    overallScale: Math.max(0.05, style?.overallScale ?? 1),
    extendLeaderToText: Boolean(style?.extendLeaderToText),
    breakSize: Math.max(0, style?.breakSize ?? 0),
    blockScale: Math.max(0.05, style?.blockScale ?? 1),
    blockRotation: style?.blockRotation ?? 0,
    annotative: Boolean(style?.annotative),
    defaultText: style?.defaultText || (isMulti ? 'DETAIL CALLOUT' : 'LEADER NOTE'),
  };
}

export function leaderOptionsFromEntity(
  ent: LeaderEntity,
  doc?: Pick<DrawingDocument, 'mleaderStyles' | 'activeTextStyleId'>
): LeaderDraftOptions {
  const style = ent.styleId ? doc?.mleaderStyles?.find((s) => s.id === ent.styleId) : undefined;
  const base = leaderOptionsFromStyle(style, ent.textHeight || 180, ent.isMulti, doc?.activeTextStyleId || 'txt_standard');
  const frameStyle =
    ent.frameStyle !== undefined
      ? ent.frameStyle
      : ent.boxed !== undefined
        ? ent.boxed
          ? 'rect'
          : 'none'
        : base.frameStyle;
  const att = ent.textAttachment ?? base.textAttachment;
  const vAlign: 'top' | 'middle' | 'bottom' =
    ent.textVerticalAlign || (att === 'top' || att === 'underline_top' ? 'top' : att === 'bottom' || att === 'underline_bottom' ? 'bottom' : base.textVerticalAlign);
  return {
    ...base,
    styleId: ent.styleId || base.styleId,
    leaderType: ent.leaderType ?? base.leaderType,
    hasArrowhead: ent.hasArrowhead !== undefined ? ent.hasArrowhead : base.hasArrowhead,
    arrowStyle: ent.arrowStyle ?? base.arrowStyle,
    arrowSize: ent.arrowSize ?? base.arrowSize,
    hasDogleg: ent.hasDogleg !== undefined ? ent.hasDogleg : (ent.doglegLength ?? base.doglegLength) > 0,
    doglegLength: ent.doglegLength ?? base.doglegLength,
    landingGap: ent.landingGap ?? base.landingGap,
    contentType: ent.contentType ?? base.contentType,
    tagShape: ent.tagShape ?? (ent.blockName ? 'block' : base.tagShape),
    blockName: ent.blockName ?? base.blockName,
    tagSize: ent.tagSize ?? Math.max(0.01, (ent.textHeight || base.textHeight) * 1.1),
    textHeight: ent.textHeight || base.textHeight,
    textStyleId: ent.textStyleId || base.textStyleId,
    textSide: ent.textSide || 'auto',
    textAttachment: att,
    textAlign: ent.textAlign ?? base.textAlign,
    textVerticalAlign: vAlign,
    textWidth: ent.textWidth ?? base.textWidth,
    lineSpacingFactor: ent.lineSpacingFactor ?? base.lineSpacingFactor,
    textRotation: ent.textRotation ?? base.textRotation,
    leaderAnglePreset: ent.leaderAnglePreset !== undefined ? ent.leaderAnglePreset : base.leaderAnglePreset,
    fontBold: ent.fontBold !== undefined ? ent.fontBold : base.fontBold,
    fontItalic: ent.fontItalic !== undefined ? ent.fontItalic : base.fontItalic,
    fontUnderline: ent.fontUnderline !== undefined ? ent.fontUnderline : base.fontUnderline,
    fontStrikethrough: ent.fontStrikethrough !== undefined ? ent.fontStrikethrough : base.fontStrikethrough,
    textPrefix: ent.textPrefix !== undefined ? ent.textPrefix : base.textPrefix,
    textSuffix: ent.textSuffix !== undefined ? ent.textSuffix : base.textSuffix,
    prefixSuffixMode: ent.prefixSuffixMode ?? base.prefixSuffixMode,
    frameStyle,
    backgroundMask: ent.backgroundMask !== undefined ? ent.backgroundMask : base.backgroundMask,
    backgroundMaskColor: ent.backgroundMaskColor ?? base.backgroundMaskColor,
    textColor: ent.textColor ?? base.textColor,
    leaderColor: ent.leaderColor ?? base.leaderColor,
    overallScale: ent.overallScale ?? base.overallScale,
    extendLeaderToText: ent.extendLeaderToText ?? base.extendLeaderToText,
    breakSize: ent.breakSize ?? base.breakSize,
    blockScale: ent.blockScale ?? base.blockScale,
    blockRotation: ent.blockRotation ?? base.blockRotation,
    annotative: ent.annotative !== undefined ? ent.annotative : base.annotative,
    defaultText: ent.text,
  };
}

export function applyOptionsToLeaderFields(opts: LeaderDraftOptions): Partial<LeaderEntity> {
  return {
    styleId: opts.styleId,
    leaderType: opts.leaderType,
    hasArrowhead: opts.hasArrowhead,
    arrowStyle: opts.arrowStyle,
    arrowSize: Math.max(0.01, opts.arrowSize),
    hasDogleg: opts.hasDogleg,
    doglegLength: opts.hasDogleg ? Math.max(0, opts.doglegLength) : 0,
    landingGap: Math.max(0, opts.landingGap),
    contentType: opts.contentType,
    tagShape: opts.tagShape,
    blockName: opts.tagShape === 'block' ? opts.blockName || undefined : opts.blockName || opts.tagShape,
    tagSize: Math.max(0.01, opts.tagSize),
    textHeight: Math.max(0.01, opts.textHeight),
    textStyleId: opts.textStyleId,
    textSide: opts.textSide,
    textAttachment: opts.textAttachment,
    textAlign: opts.textAlign,
    textVerticalAlign: opts.textVerticalAlign,
    textWidth: opts.textWidth > 0 ? opts.textWidth : undefined,
    lineSpacingFactor: Math.max(0.8, Math.min(3, opts.lineSpacingFactor)),
    textRotation: Math.abs(opts.textRotation || 0) > 1e-4 ? opts.textRotation : undefined,
    leaderAnglePreset: opts.leaderAnglePreset ?? undefined,
    fontBold: opts.fontBold || undefined,
    fontItalic: opts.fontItalic || undefined,
    fontUnderline: opts.fontUnderline || undefined,
    fontStrikethrough: opts.fontStrikethrough || undefined,
    textPrefix: opts.textPrefix ? opts.textPrefix : undefined,
    textSuffix: opts.textSuffix ? opts.textSuffix : undefined,
    prefixSuffixMode: opts.prefixSuffixMode === 'each_line' ? 'each_line' : undefined,
    frameStyle: opts.frameStyle,
    boxed: opts.frameStyle !== 'none',
    backgroundMask: opts.backgroundMask,
    backgroundMaskColor: opts.backgroundMaskColor || undefined,
    textColor: opts.textColor === 'BYLAYER' ? undefined : opts.textColor,
    leaderColor: opts.leaderColor === 'BYLAYER' ? undefined : opts.leaderColor,
    overallScale: Math.abs((opts.overallScale ?? 1) - 1) > 1e-4 ? opts.overallScale : undefined,
    extendLeaderToText: opts.extendLeaderToText || undefined,
    breakSize: opts.breakSize > 0 ? opts.breakSize : undefined,
    blockScale: Math.abs((opts.blockScale ?? 1) - 1) > 1e-4 ? opts.blockScale : undefined,
    blockRotation: Math.abs(opts.blockRotation || 0) > 1e-4 ? opts.blockRotation : undefined,
    annotative: opts.annotative,
  };
}

export function applyStyleToLeaderEntity(leader: LeaderEntity, style: MLeaderStyle): LeaderEntity {
  const frameStyle = resolveEffectiveFrameStyle(style.frameStyle, style.boxed);
  return {
    ...leader,
    styleId: style.id,
    leaderType: style.leaderType || 'straight',
    hasArrowhead: style.hasArrowhead !== false,
    arrowStyle: style.arrowStyle,
    arrowSize: style.arrowSize,
    hasDogleg: style.hasDogleg !== false && style.doglegLength > 0,
    doglegLength: style.hasDogleg === false ? 0 : style.doglegLength,
    landingGap: style.landingGap,
    textHeight: style.textHeight,
    textStyleId: style.textStyleId || leader.textStyleId,
    textColor: style.textColor === 'BYLAYER' ? undefined : style.textColor,
    leaderColor: style.leaderColor === 'BYLAYER' ? undefined : style.leaderColor,
    contentType: style.contentType,
    tagShape: style.tagShape || 'circle',
    blockName: style.blockName,
    tagSize: style.tagSize,
    textAttachment: style.textAttachment || 'middle',
    textAlign: style.textAlign || 'auto',
    textVerticalAlign: style.textVerticalAlign || leader.textVerticalAlign,
    textWidth: style.textWidth && style.textWidth > 0 ? style.textWidth : undefined,
    lineSpacingFactor: style.lineSpacingFactor ?? 1.25,
    textRotation: style.textRotation,
    leaderAnglePreset: style.leaderAnglePreset ?? undefined,
    overallScale: style.overallScale,
    extendLeaderToText: style.extendLeaderToText,
    breakSize: style.breakSize,
    blockScale: style.blockScale,
    blockRotation: style.blockRotation,
    fontBold: style.fontBold || undefined,
    fontItalic: style.fontItalic || undefined,
    fontUnderline: style.fontUnderline || undefined,
    fontStrikethrough: style.fontStrikethrough || undefined,
    textPrefix: style.textPrefix || undefined,
    textSuffix: style.textSuffix || undefined,
    prefixSuffixMode: style.prefixSuffixMode || undefined,
    frameStyle,
    boxed: frameStyle !== 'none',
    backgroundMask: Boolean(style.backgroundMask),
    backgroundMaskColor: style.backgroundMaskColor || undefined,
    annotative: Boolean(style.annotative),
  };
}

/**
 * Snaps a candidate point relative to an origin along the nearest quadrant-symmetric ray
 * matching an angle preset (degrees). Returns target unchanged when preset is null/invalid.
 */
export function snapPointToAnglePreset(
  origin: Point2D,
  target: Point2D,
  angleDeg: number | null | undefined
): Point2D {
  if (angleDeg === null || angleDeg === undefined || !Number.isFinite(angleDeg)) {
    return target;
  }
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return target;

  const normDeg = ((angleDeg % 360) + 360) % 360;
  const rad = (normDeg * Math.PI) / 180;
  let ux: number;
  let uy: number;
  if (Math.abs(normDeg - 90) < 1e-4 || Math.abs(normDeg - 270) < 1e-4) {
    ux = 0;
    uy = dy >= 0 ? 1 : -1;
  } else if (normDeg > 90 && normDeg < 270) {
    const sy = dy >= 0 ? 1 : -1;
    ux = Math.cos(rad);
    uy = sy * Math.abs(Math.sin(rad));
  } else {
    const sx = dx >= 0 ? 1 : -1;
    const sy = dy >= 0 ? 1 : -1;
    ux = sx * Math.abs(Math.cos(rad));
    uy = sy * Math.abs(Math.sin(rad));
  }
  return {
    x: origin.x + ux * len,
    y: origin.y + uy * len,
  };
}

/**
 * Re-angles the primary leader arm (keeping the arrowhead tip fixed) to match a preset angle
 * and shifts the landing/dogleg and attached secondary branch tails cleanly.
 */
export function applyLeaderAnglePresetToEntity(
  leader: LeaderEntity,
  angleDeg: number | null | undefined
): LeaderEntity {
  if (angleDeg === null || angleDeg === undefined || !Number.isFinite(angleDeg) || leader.points.length < 2) {
    return {
      ...leader,
      leaderAnglePreset: angleDeg ?? undefined,
    };
  }
  const tip = leader.points[0];
  const oldElbow = leader.points[1];
  const oldLand = leader.points[leader.points.length - 1];
  const newElbow = snapPointToAnglePreset(tip, oldElbow, angleDeg);
  const dx = newElbow.x - oldElbow.x;
  const dy = newElbow.y - oldElbow.y;
  const nextPoints = leader.points.map((p, idx) =>
    idx === 0 ? p : idx === 1 ? newElbow : { x: p.x + dx, y: p.y + dy }
  );
  const nextBranches = leader.branches?.map((br) =>
    br.map((bp, bi) => {
      if (bi === 0) return bp;
      const nearElbow = Math.hypot(bp.x - oldElbow.x, bp.y - oldElbow.y) < 1e-2;
      const nearLand = Math.hypot(bp.x - oldLand.x, bp.y - oldLand.y) < 1e-2;
      return nearElbow || nearLand || bi === br.length - 1
        ? { x: bp.x + dx, y: bp.y + dy }
        : bp;
    })
  );
  return {
    ...leader,
    leaderAnglePreset: angleDeg,
    points: nextPoints,
    ...(nextBranches ? { branches: nextBranches } : {}),
  };
}

/**
 * Resolves dynamic CAD field tokens inside leader text, prefix, or suffix strings.
 */
export function resolveLeaderFieldTokens(
  raw: string,
  ent: Partial<LeaderEntity>,
  doc?: Partial<Pick<DrawingDocument, 'layers' | 'layouts' | 'activeLayoutId' | 'mleaderStyles' | 'settings'>>
): string {
  if (!raw || raw.indexOf('%') === -1) return raw;
  const layerName =
    doc?.layers?.find((l) => l.id === ent.layerId || l.name === ent.layerId)?.name ||
    ent.layerId ||
    '0';
  const scale = doc?.settings?.annoScale || '1:1';
  const sheet =
    doc?.layouts?.find((l) => l.id === doc.activeLayoutId)?.name ||
    'Model';
  const today = new Date().toISOString().slice(0, 10);
  const styleName =
    doc?.mleaderStyles?.find((s) => s.id === ent.styleId)?.name ||
    'Standard';
  const branchTotal = String(1 + (ent.branches?.length || 0));
  let angleStr = '0°';
  if (ent.points && ent.points.length >= 2) {
    const a = ent.points[0];
    const b = ent.points[1];
    const deg = Math.round(((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI + 360) % 360);
    angleStr = `${deg}°`;
  } else if (ent.leaderAnglePreset !== null && ent.leaderAnglePreset !== undefined) {
    angleStr = `${ent.leaderAnglePreset}°`;
  }
  return raw
    .replace(/%LAYER%/gi, layerName)
    .replace(/%SCALE%/gi, scale)
    .replace(/%SHEET%/gi, sheet)
    .replace(/%DATE%/gi, today)
    .replace(/%STYLE%/gi, styleName)
    .replace(/%BRANCHES%/gi, branchTotal)
    .replace(/%ANGLE%/gi, angleStr);
}

/**
 * Applies custom prefix, suffix, and dynamic fields to a leader's display string.
 */
export function formatLeaderDisplayText(
  ent: Pick<
    LeaderEntity,
    | 'text'
    | 'textPrefix'
    | 'textSuffix'
    | 'prefixSuffixMode'
    | 'layerId'
    | 'styleId'
    | 'branches'
    | 'points'
    | 'leaderAnglePreset'
  >,
  doc?: Partial<Pick<DrawingDocument, 'layers' | 'layouts' | 'activeLayoutId' | 'mleaderStyles' | 'settings'>>
): string {
  const baseText = resolveLeaderFieldTokens(ent.text || '', ent, doc);
  const prefix = resolveLeaderFieldTokens(ent.textPrefix || '', ent, doc);
  const suffix = resolveLeaderFieldTokens(ent.textSuffix || '', ent, doc);
  if (!prefix && !suffix) return baseText;
  if (ent.prefixSuffixMode === 'each_line') {
    const lines = baseText.split('\n');
    return lines
      .map((ln) => (ln.trim().length > 0 || lines.length === 1 ? `${prefix}${ln}${suffix}` : ln))
      .join('\n');
  }
  return `${prefix}${baseText}${suffix}`;
}

/**
 * Normalizes picked vertices into [arrowTip, ..., elbow, landingEnd] honoring placement order and auto dogleg.
 */
export function buildLeaderPointsFromPicks(
  rawPoints: Point2D[],
  opts: Pick<LeaderDraftOptions, 'placementOrder' | 'hasDogleg' | 'doglegLength' | 'textSide'>
): Point2D[] {
  if (rawPoints.length === 0) return [];
  const ordered =
    opts.placementOrder === 'landing_first' || opts.placementOrder === 'content_first'
      ? [...rawPoints].reverse().map((p) => ({ x: p.x, y: p.y }))
      : rawPoints.map((p) => ({ x: p.x, y: p.y }));

  if (ordered.length < 2) return ordered;
  if (!opts.hasDogleg || opts.doglegLength <= 1e-4) return ordered;

  const prev = ordered[ordered.length - 2];
  const last = ordered[ordered.length - 1];
  const dx = last.x - prev.x;
  const dy = last.y - prev.y;
  const segLen = Math.hypot(dx, dy);
  if (segLen < 1e-6) return ordered;

  // Determine horizontal landing direction
  const dirX =
    opts.textSide === 'left'
      ? -1
      : opts.textSide === 'right'
        ? 1
        : dx < -1e-4
          ? -1
          : 1;

  // If the final segment is already nearly horizontal in the matching direction (e.g. user drew a dogleg manually), keep it
  const alreadyHorizontal = ordered.length >= 3 && Math.abs(dy) <= segLen * 0.08 && Math.sign(dx) === dirX;
  if (alreadyHorizontal) {
    return ordered;
  }

  return [...ordered, { x: last.x + dirX * opts.doglegLength, y: last.y }];
}

/**
 * Evaluates a smooth centripetal-like Catmull-Rom curve passing through every control vertex.
 */
export function sampleCatmullRom(pts: Point2D[], segmentsPerSpan = 14): Point2D[] {
  if (pts.length <= 2) return pts.map((p) => ({ x: p.x, y: p.y }));
  const out: Point2D[] = [];
  const n = pts.length;
  const getPt = (i: number): Point2D => pts[Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < n - 1; i++) {
    const p0 = getPt(i - 1);
    const p1 = getPt(i);
    const p2 = getPt(i + 1);
    const p3 = getPt(i + 2);
    const steps = Math.max(4, segmentsPerSpan);
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push({
        x:
          0.5 *
          (2 * p1.x +
            (-p0.x + p2.x) * t +
            (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
            (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y:
          0.5 *
          (2 * p1.y +
            (-p0.y + p2.y) * t +
            (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
            (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
      });
    }
  }
  out.push({ x: pts[n - 1].x, y: pts[n - 1].y });
  return out;
}

/**
 * Samples a single 2-point leader arm with a subtle gentle arc when in spline mode,
 * or full Catmull-Rom spline when 3+ vertices exist.
 */
export function sampleLeaderArm(
  armPts: Point2D[],
  leaderType: LeaderLineType,
  preserveTrailingDogleg: boolean,
  segmentsPerSpan = 14
): {
  strokePts: Point2D[];
  arrowTip: Point2D;
  arrowFrom: Point2D;
} {
  if (armPts.length === 0) {
    return { strokePts: [], arrowTip: { x: 0, y: 0 }, arrowFrom: { x: 1, y: 0 } };
  }
  if (armPts.length === 1) {
    return { strokePts: [armPts[0]], arrowTip: armPts[0], arrowFrom: armPts[0] };
  }
  if (leaderType !== 'spline') {
    return {
      strokePts: armPts,
      arrowTip: armPts[0],
      arrowFrom: armPts[1],
    };
  }

  let bodyPts = armPts;
  let doglegEnd: Point2D | null = null;
  if (preserveTrailingDogleg && armPts.length >= 3) {
    const prev = armPts[armPts.length - 2];
    const last = armPts[armPts.length - 1];
    const dx = Math.abs(last.x - prev.x);
    const dy = Math.abs(last.y - prev.y);
    if (dx > 1e-4 && dy <= dx * 0.12) {
      bodyPts = armPts.slice(0, -1);
      doglegEnd = last;
    }
  }

  let sampled: Point2D[];
  if (bodyPts.length === 2) {
    const a = bodyPts[0];
    const b = bodyPts[1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    // Cubic Bezier entering the landing horizontally for a crisp CAD curved callout
    const c1: Point2D = { x: a.x + dx * 0.28, y: a.y + dy * 0.72 };
    const c2: Point2D = { x: a.x + dx * 0.62, y: b.y };
    const steps = Math.max(8, segmentsPerSpan);
    sampled = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const mt = 1 - t;
      sampled.push({
        x: mt * mt * mt * a.x + 3 * mt * mt * t * c1.x + 3 * mt * t * t * c2.x + t * t * t * b.x,
        y: mt * mt * mt * a.y + 3 * mt * mt * t * c1.y + 3 * mt * t * t * c2.y + t * t * t * b.y,
      });
    }
  } else {
    sampled = sampleCatmullRom(bodyPts, segmentsPerSpan);
  }

  if (doglegEnd) {
    sampled.push(doglegEnd);
  }
  const arrowTip = sampled[0];
  let arrowFrom = sampled[1] || armPts[1];
  for (let i = 1; i < sampled.length; i++) {
    if (Math.hypot(sampled[i].x - arrowTip.x, sampled[i].y - arrowTip.y) > 1e-4) {
      arrowFrom = sampled[i];
      break;
    }
  }
  return { strokePts: sampled, arrowTip, arrowFrom };
}

export function wrapLeaderTextLines(
  text: string,
  maxWorldWidth: number | undefined,
  effectiveTextHeight: number
): string[] {
  const rawParagraphs = (text || '').split('\n');
  if (!maxWorldWidth || maxWorldWidth <= 0 || effectiveTextHeight <= 0) {
    return rawParagraphs;
  }
  const approxCharW = effectiveTextHeight * 0.58;
  const maxChars = Math.max(4, Math.floor(maxWorldWidth / Math.max(1e-4, approxCharW)));
  const out: string[] = [];
  for (const para of rawParagraphs) {
    if (!para.trim() || para.length <= maxChars) {
      out.push(para);
      continue;
    }
    const words = para.split(/(\s+)/);
    let line = '';
    for (const token of words) {
      if ((line + token).length <= maxChars || line.length === 0) {
        line += token;
      } else {
        out.push(line.trimEnd());
        line = token.trimStart();
      }
    }
    if (line.length > 0) out.push(line.trimEnd());
  }
  return out.length > 0 ? out : [''];
}

export function buildTagShapePolygon(
  shape: LeaderTagShape,
  center: Point2D,
  rx: number,
  ry: number
): Point2D[] {
  const pts: Point2D[] = [];
  switch (shape) {
    case 'square':
      return [
        { x: center.x - rx, y: center.y - ry },
        { x: center.x + rx, y: center.y - ry },
        { x: center.x + rx, y: center.y + ry },
        { x: center.x - rx, y: center.y + ry },
      ];
    case 'diamond':
      return [
        { x: center.x, y: center.y + ry * 1.15 },
        { x: center.x + rx * 1.15, y: center.y },
        { x: center.x, y: center.y - ry * 1.15 },
        { x: center.x - rx * 1.15, y: center.y },
      ];
    case 'triangle': {
      const r = Math.max(rx, ry) * 1.25;
      for (let i = 0; i < 3; i++) {
        const a = Math.PI / 2 + (i * Math.PI * 2) / 3;
        pts.push({ x: center.x + r * Math.cos(a), y: center.y + r * Math.sin(a) });
      }
      return pts;
    }
    case 'hexagon': {
      const r = Math.max(rx, ry) * 1.06;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        pts.push({ x: center.x + r * Math.cos(a), y: center.y + r * Math.sin(a) });
      }
      return pts;
    }
    case 'slot': {
      const halfFlat = Math.max(ry * 0.55, rx - ry);
      const steps = 10;
      for (let i = 0; i <= steps; i++) {
        const a = -Math.PI / 2 + (Math.PI * i) / steps;
        pts.push({ x: center.x + halfFlat + ry * Math.cos(a), y: center.y + ry * Math.sin(a) });
      }
      for (let i = 0; i <= steps; i++) {
        const a = Math.PI / 2 + (Math.PI * i) / steps;
        pts.push({ x: center.x - halfFlat + ry * Math.cos(a), y: center.y + ry * Math.sin(a) });
      }
      return pts;
    }
    case 'circle':
    default: {
      const r = Math.max(rx, ry);
      const steps = 28;
      for (let i = 0; i < steps; i++) {
        const a = (i * Math.PI * 2) / steps;
        pts.push({ x: center.x + r * Math.cos(a), y: center.y + r * Math.sin(a) });
      }
      return pts;
    }
  }
}

export interface ResolvedLeaderArm {
  isPrimary: boolean;
  branchIndex: number; // -1 for primary
  strokePts: Point2D[];
  arrowTip: Point2D;
  arrowFrom: Point2D;
}

export interface ResolvedLeaderLayout {
  leaderType: LeaderLineType;
  hasArrowhead: boolean;
  arrowStyle: DimensionArrowStyle;
  arrowSize: number;
  arms: ResolvedLeaderArm[];
  landingPoint: Point2D;
  elbowPoint: Point2D;
  oppositeAnchor: Point2D;
  side: 'left' | 'right';
  dirX: 1 | -1;
  landingGap: number;
  contentType: 'mtext' | 'block' | 'none';
  effectiveTextHeight: number;
  lineStep: number;
  lines: string[];
  fontFamily: string;
  fontBold: boolean;
  fontItalic: boolean;
  fontUnderline: boolean;
  fontStrikethrough: boolean;
  textRotation: number;
  leaderAnglePreset: number | null;
  textAttachment: LeaderAttachmentMode;
  textVerticalAlign: 'top' | 'middle' | 'bottom';
  textAlign: 'left' | 'center' | 'right';
  textAnchorX: number;
  lineYs: number[];
  lineWidths: number[];
  underlineSeg: [Point2D, Point2D] | null;
  frameStyle: LeaderFrameStyle;
  frameBox: { minX: number; minY: number; maxX: number; maxY: number } | null;
  backgroundMask: boolean;
  backgroundMaskColor?: string;
  textColor?: string;
  leaderColor?: string;
  tagShape: LeaderTagShape;
  tagCenter: Point2D | null;
  tagRx: number;
  tagRy: number;
  tagBlockDef: BlockDefinition | null;
  bbox: { minX: number; minY: number; maxX: number; maxY: number };
}

export function resolveLeaderLandingSide(ent: Pick<LeaderEntity, 'points' | 'textSide'>): 'left' | 'right' {
  if (ent.textSide === 'left' || ent.textSide === 'right') return ent.textSide;
  const pts = ent.points;
  if (pts.length < 2) return 'right';
  const last = pts[pts.length - 1];
  const prev = pts[pts.length - 2];
  const dx = last.x - prev.x;
  if (Math.abs(dx) > 1e-4) return dx < 0 ? 'left' : 'right';
  const first = pts[0];
  return last.x < first.x - 1e-4 ? 'left' : 'right';
}

export function computeLeaderLayout(
  ent: LeaderEntity,
  doc?: Partial<Pick<DrawingDocument, 'mleaderStyles' | 'textStyles' | 'blocks' | 'settings' | 'layers' | 'layouts' | 'activeLayoutId'>>,
  annoMulOverride?: number,
  measureTextWidthWorld?: (line: string, fontHeight: number, fontFamily: string) => number
): ResolvedLeaderLayout {
  const style = ent.styleId ? doc?.mleaderStyles?.find((s) => s.id === ent.styleId) : undefined;
  const annoMul =
    annoMulOverride !== undefined
      ? annoMulOverride
      : ent.annotative && doc?.settings?.annoScaleRatio && doc.settings.annoScaleRatio !== 1
        ? Math.max(0.05, Math.min(500, doc.settings.annoScaleRatio / 10))
        : 1;
  const styleScale = Math.max(0.05, Math.min(100, ent.overallScale ?? style?.overallScale ?? 1));
  const totalMul = annoMul * styleScale;

  const leaderType: LeaderLineType = ent.leaderType ?? style?.leaderType ?? 'straight';
  const hasArrowhead = ent.hasArrowhead !== undefined ? ent.hasArrowhead : style?.hasArrowhead !== false;
  const arrowStyle: DimensionArrowStyle = ent.arrowStyle ?? style?.arrowStyle ?? 'closed';
  const effectiveTextHeight = Math.max(0.01, (ent.textHeight || style?.textHeight || 180) * totalMul);
  const arrowSize = Math.max(0.01, (ent.arrowSize ?? style?.arrowSize ?? (ent.textHeight || 180) * 0.72) * totalMul);
  const contentType: 'mtext' | 'block' | 'none' = ent.contentType ?? style?.contentType ?? 'mtext';
  const rawGap = ent.landingGap !== undefined ? ent.landingGap : (style?.landingGap ?? (ent.textHeight || 180) * 0.35);
  const landingGap = contentType === 'block' && ent.landingGap === undefined && style?.landingGap === undefined
    ? 0
    : Math.max(0, rawGap * totalMul);
  const lineSpacingFactor = Math.max(0.8, Math.min(3, ent.lineSpacingFactor ?? style?.lineSpacingFactor ?? 1.25));
  const lineStep = effectiveTextHeight * lineSpacingFactor;
  const textAttachment: LeaderAttachmentMode = ent.textAttachment ?? style?.textAttachment ?? 'middle';
  const textVerticalAlign: 'top' | 'middle' | 'bottom' =
    ent.textVerticalAlign ??
    style?.textVerticalAlign ??
    (textAttachment === 'top' || textAttachment === 'underline_top'
      ? 'top'
      : textAttachment === 'bottom' || textAttachment === 'underline_bottom'
        ? 'bottom'
        : 'middle');
  const fontBold = ent.fontBold !== undefined ? ent.fontBold : Boolean(style?.fontBold);
  const fontItalic = ent.fontItalic !== undefined ? ent.fontItalic : Boolean(style?.fontItalic);
  const fontUnderline = ent.fontUnderline !== undefined ? ent.fontUnderline : Boolean(style?.fontUnderline);
  const fontStrikethrough = ent.fontStrikethrough !== undefined ? ent.fontStrikethrough : Boolean(style?.fontStrikethrough);
  const textRotation = Number.isFinite(ent.textRotation)
    ? Number(ent.textRotation)
    : Number.isFinite(style?.textRotation)
      ? Number(style?.textRotation)
      : 0;
  const leaderAnglePreset =
    ent.leaderAnglePreset !== undefined ? ent.leaderAnglePreset : (style?.leaderAnglePreset ?? null);
  const frameStyle =
    ent.frameStyle !== undefined
      ? ent.frameStyle
      : ent.boxed !== undefined
        ? ent.boxed
          ? 'rect'
          : 'none'
        : resolveEffectiveFrameStyle(style?.frameStyle, style?.boxed);
  const backgroundMask = ent.backgroundMask !== undefined ? ent.backgroundMask : Boolean(style?.backgroundMask);
  const backgroundMaskColor = ent.backgroundMaskColor || style?.backgroundMaskColor || undefined;
  const textColor =
    ent.textColor && ent.textColor !== 'BYLAYER'
      ? ent.textColor
      : style?.textColor && style.textColor !== 'BYLAYER'
        ? style.textColor
        : undefined;
  const leaderColor =
    ent.leaderColor && ent.leaderColor !== 'BYLAYER'
      ? ent.leaderColor
      : style?.leaderColor && style.leaderColor !== 'BYLAYER'
        ? style.leaderColor
        : undefined;
  const textStyleId = ent.textStyleId || style?.textStyleId;
  const fontFamily =
    doc?.textStyles?.find((ts) => ts.id === textStyleId)?.fontFamily ||
    (contentType === 'block' ? '"JetBrains Mono", monospace' : '"Plus Jakarta Sans", "Segoe UI", Arial, sans-serif');
  const tagShape: LeaderTagShape = ent.tagShape ?? style?.tagShape ?? 'circle';
  const tagBlockName = ent.blockName || style?.blockName;
  const tagBlockDef =
    contentType === 'block' && tagShape === 'block' && tagBlockName ? doc?.blocks?.[tagBlockName] || null : null;

  const side = resolveLeaderLandingSide(ent);
  const dirX: 1 | -1 = side === 'right' ? 1 : -1;
  const pts = ent.points;
  const landingPoint = pts.length > 0 ? pts[pts.length - 1] : { x: 0, y: 0 };
  const elbowPoint = pts.length >= 2 ? pts[pts.length - 2] : landingPoint;
  const hasDoglegSeg = ent.hasDogleg !== false && pts.length >= 3;

  const arms: ResolvedLeaderArm[] = [];
  if (leaderType !== 'none' && pts.length >= 2) {
    const sampled = sampleLeaderArm(pts, leaderType, hasDoglegSeg);
    arms.push({ isPrimary: true, branchIndex: -1, ...sampled });
  }
  if (leaderType !== 'none' && ent.branches) {
    ent.branches.forEach((br, bi) => {
      if (br.length >= 2) {
        const sampled = sampleLeaderArm(br, leaderType, false);
        arms.push({ isPrimary: false, branchIndex: bi, ...sampled });
      }
    });
  }

  const effectiveEntForText: LeaderEntity = {
    ...ent,
    textPrefix: ent.textPrefix !== undefined ? ent.textPrefix : style?.textPrefix,
    textSuffix: ent.textSuffix !== undefined ? ent.textSuffix : style?.textSuffix,
    prefixSuffixMode: ent.prefixSuffixMode ?? style?.prefixSuffixMode,
  };
  const displayText = contentType === 'none' ? '' : formatLeaderDisplayText(effectiveEntForText, doc);

  let lines: string[] = [];
  let lineWidths: number[] = [];
  let textAlign: 'left' | 'center' | 'right' = side === 'right' ? 'left' : 'right';
  let textAnchorX = landingPoint.x + dirX * landingGap;
  let lineYs: number[] = [];
  let underlineSeg: [Point2D, Point2D] | null = null;
  let frameBox: { minX: number; minY: number; maxX: number; maxY: number } | null = null;
  let tagCenter: Point2D | null = null;
  let tagRx = 0;
  let tagRy = 0;
  let oppositeAnchor: Point2D = { x: elbowPoint.x, y: elbowPoint.y };

  if (contentType === 'block') {
    const label = displayText.trim();
    lines = label ? [label] : [];
    const blkMul = Math.max(0.1, ent.blockScale ?? style?.blockScale ?? 1);
    const baseR = Math.max(effectiveTextHeight * 0.72, (ent.tagSize ?? style?.tagSize ?? (ent.textHeight || 180) * 1.1) * totalMul * blkMul);
    const estW = label
      ? measureTextWidthWorld
        ? measureTextWidthWorld(label, effectiveTextHeight * 0.86, fontFamily)
        : label.length * effectiveTextHeight * (fontBold ? 0.6 : 0.56)
      : 0;
    lineWidths = label ? [estW] : [];
    tagRy = baseR;
    tagRx = tagShape === 'slot' ? Math.max(baseR * 1.5, estW * 0.5 + baseR * 0.65) : Math.max(baseR, estW * 0.5 + effectiveTextHeight * 0.35);
    if (tagShape === 'circle' || tagShape === 'hexagon' || tagShape === 'triangle') {
      const rUniform = Math.max(tagRx, tagRy);
      tagRx = rUniform;
      tagRy = rUniform;
    }
    const edgeOffset = tagShape === 'diamond' ? tagRx * 1.15 : tagShape === 'hexagon' ? tagRx * 1.06 : tagShape === 'triangle' ? tagRx * 1.08 : tagRx;
    tagCenter = { x: landingPoint.x + dirX * (landingGap + edgeOffset), y: landingPoint.y };
    textAlign = 'center';
    textAnchorX = tagCenter.x;
    lineYs = lines.length > 0 ? [tagCenter.y] : [];
    frameBox = {
      minX: tagCenter.x - edgeOffset,
      maxX: tagCenter.x + edgeOffset,
      minY: tagCenter.y - edgeOffset,
      maxY: tagCenter.y + edgeOffset,
    };
    oppositeAnchor = {
      x: tagCenter.x + dirX * (edgeOffset + landingGap + (ent.doglegLength ?? style?.doglegLength ?? effectiveTextHeight * 0.9) * totalMul),
      y: landingPoint.y,
    };
  } else if (contentType === 'mtext' && displayText.length > 0) {
    lines = wrapLeaderTextLines(displayText, ent.textWidth ?? style?.textWidth, effectiveTextHeight);
    const widths = lines.map((ln) =>
      measureTextWidthWorld
        ? measureTextWidthWorld(ln, effectiveTextHeight, fontFamily) * (fontBold ? 1.05 : 1)
        : Math.max(0.4, ln.length) * effectiveTextHeight * (fontBold ? 0.64 : 0.6)
    );
    lineWidths = widths;
    const contentW = Math.max(effectiveTextHeight * 0.8, ...widths);
    const padX = frameStyle === 'capsule' ? effectiveTextHeight * 0.55 : effectiveTextHeight * 0.32;
    const padY = effectiveTextHeight * 0.28;
    const padShift = frameStyle !== 'none' ? padX : 0;
    const nearEdgeX = landingPoint.x + dirX * (landingGap + padShift);
    const boxLeft = side === 'right' ? nearEdgeX : nearEdgeX - contentW;
    const boxRight = boxLeft + contentW;

    const reqAlign = ent.textAlign ?? style?.textAlign ?? 'auto';
    textAlign = reqAlign === 'auto' ? (side === 'right' ? 'left' : 'right') : reqAlign;
    textAnchorX = textAlign === 'left' ? boxLeft : textAlign === 'right' ? boxRight : (boxLeft + boxRight) / 2;

    // World Y is UP (+Y above landingPoint, -Y below landingPoint)
    const underlineOffset = effectiveTextHeight * 0.66;
    let firstLineCenterY = landingPoint.y;
    if (textAttachment === 'top') {
      firstLineCenterY = landingPoint.y;
    } else if (textAttachment === 'bottom') {
      firstLineCenterY = landingPoint.y + (lines.length - 1) * lineStep;
    } else if (textAttachment === 'underline_top') {
      firstLineCenterY = landingPoint.y + underlineOffset;
    } else if (textAttachment === 'underline_bottom') {
      firstLineCenterY = landingPoint.y + (lines.length - 1) * lineStep + underlineOffset;
    } else {
      // middle
      firstLineCenterY = landingPoint.y + ((lines.length - 1) * lineStep) / 2;
    }
    lineYs = lines.map((_, i) => firstLineCenterY - i * lineStep);

    const topY = lineYs[0] + effectiveTextHeight * 0.54;
    const botY = lineYs[lineYs.length - 1] - effectiveTextHeight * 0.54;
    frameBox = {
      minX: boxLeft - padX,
      maxX: boxRight + padX,
      minY: botY - padY,
      maxY: topY + padY,
    };

    const extendToText = Boolean(ent.extendLeaderToText ?? style?.extendLeaderToText);
    if (textAttachment === 'underline_top' || textAttachment === 'underline_bottom') {
      const farX = side === 'right' ? boxRight + padX * 0.35 : boxLeft - padX * 0.35;
      underlineSeg = [
        { x: landingPoint.x, y: landingPoint.y },
        { x: farX, y: landingPoint.y },
      ];
    } else if (extendToText && landingGap > 0.01) {
      underlineSeg = [
        { x: landingPoint.x, y: landingPoint.y },
        { x: nearEdgeX, y: landingPoint.y },
      ];
    }
    const oppositeEdgeX = side === 'right' ? frameBox.maxX : frameBox.minX;
    oppositeAnchor = {
      x: oppositeEdgeX + dirX * Math.max(landingGap, effectiveTextHeight * 0.55),
      y: landingPoint.y,
    };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const expand = (p: Point2D) => {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  };
  for (const p of pts) expand(p);
  if (ent.branches) {
    for (const br of ent.branches) for (const p of br) expand(p);
  }
  for (const arm of arms) for (const p of arm.strokePts) expand(p);
  if (underlineSeg) {
    expand(underlineSeg[0]);
    expand(underlineSeg[1]);
  }
  if (frameBox) {
    if (Math.abs(textRotation) > 1e-4 && contentType === 'mtext') {
      const rad = (textRotation * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const pivot = { x: landingPoint.x, y: landingPoint.y };
      const corners: Point2D[] = [
        { x: frameBox.minX, y: frameBox.minY },
        { x: frameBox.maxX, y: frameBox.minY },
        { x: frameBox.maxX, y: frameBox.maxY },
        { x: frameBox.minX, y: frameBox.maxY },
      ];
      for (const c of corners) {
        const dx = c.x - pivot.x;
        const dy = c.y - pivot.y;
        expand({ x: pivot.x + dx * cos - dy * sin, y: pivot.y + dx * sin + dy * cos });
      }
    } else {
      expand({ x: frameBox.minX, y: frameBox.minY });
      expand({ x: frameBox.maxX, y: frameBox.maxY });
    }
  }
  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 0;
    maxY = 0;
  }

  return {
    leaderType,
    hasArrowhead,
    arrowStyle,
    arrowSize,
    arms,
    landingPoint,
    elbowPoint,
    oppositeAnchor,
    side,
    dirX,
    landingGap,
    contentType,
    effectiveTextHeight,
    lineStep,
    lines,
    fontFamily,
    fontBold,
    fontItalic,
    fontUnderline,
    fontStrikethrough,
    textRotation,
    leaderAnglePreset,
    textAttachment,
    textVerticalAlign,
    textAlign,
    textAnchorX,
    lineYs,
    lineWidths,
    underlineSeg,
    frameStyle,
    frameBox,
    backgroundMask,
    backgroundMaskColor,
    textColor,
    leaderColor,
    tagShape,
    tagCenter,
    tagRx,
    tagRy,
    tagBlockDef,
    bbox: { minX, minY, maxX, maxY },
  };
}

/**
 * Adds a multileader arrow branch anchored naturally to the near side of the leader's landing/text block.
 */
export function addSmartBranchToLeader(
  leader: LeaderEntity,
  newTip: Point2D,
  doc?: Pick<DrawingDocument, 'mleaderStyles' | 'textStyles' | 'blocks' | 'settings'>
): LeaderEntity {
  const layout = computeLeaderLayout(leader, doc);
  const sameSideAsElbow =
    layout.side === 'right'
      ? newTip.x <= (layout.frameBox ? (layout.frameBox.minX + layout.frameBox.maxX) / 2 : layout.landingPoint.x)
      : newTip.x >= (layout.frameBox ? (layout.frameBox.minX + layout.frameBox.maxX) / 2 : layout.landingPoint.x);

  let branch: Point2D[];
  if (sameSideAsElbow || !layout.frameBox) {
    branch = [newTip, { x: layout.elbowPoint.x, y: layout.elbowPoint.y }];
  } else {
    const oppEdgeX = layout.side === 'right' ? layout.frameBox.maxX + layout.landingGap * 0.5 : layout.frameBox.minX - layout.landingGap * 0.5;
    branch = [
      newTip,
      { x: layout.oppositeAnchor.x, y: layout.oppositeAnchor.y },
      { x: oppEdgeX, y: layout.landingPoint.y },
    ];
  }
  return {
    ...leader,
    isMulti: true,
    branches: [...(leader.branches || []), branch],
  };
}

function pointToSegDist(p: Point2D, a: Point2D, b: Point2D): number {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-12) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / lenSq));
  return Math.hypot(p.x - (a.x + vx * t), p.y - (a.y + vy * t));
}

/**
 * Finds the secondary multileader branch arm closest to a world pick point by perpendicular segment distance.
 */
export function findClosestLeaderBranch(
  leader: LeaderEntity,
  pickWorld: Point2D,
  doc?: Partial<Pick<DrawingDocument, 'mleaderStyles' | 'textStyles' | 'blocks' | 'settings' | 'layers' | 'layouts' | 'activeLayoutId'>>
): { branchIndex: number; distance: number } | null {
  if (!leader.branches || leader.branches.length === 0) return null;
  const layout = computeLeaderLayout(leader, doc);
  let bestIdx = -1;
  let bestDist = Infinity;
  for (const arm of layout.arms) {
    if (arm.isPrimary || arm.branchIndex < 0) continue;
    for (let i = 0; i < arm.strokePts.length - 1; i++) {
      const d = pointToSegDist(pickWorld, arm.strokePts[i], arm.strokePts[i + 1]);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = arm.branchIndex;
      }
    }
  }
  return bestIdx >= 0 ? { branchIndex: bestIdx, distance: bestDist } : null;
}

/**
 * Finds the closest leader arm (primary or secondary branch) to a world point.
 * armIndex matches layout.arms index; branchIndex is -1 for primary and 0..N-1 for secondary branches.
 */
export function findClosestLeaderArm(
  leader: LeaderEntity,
  pickWorld: Point2D,
  doc?: Partial<Pick<DrawingDocument, 'mleaderStyles' | 'textStyles' | 'blocks' | 'settings' | 'layers' | 'layouts' | 'activeLayoutId'>>
): { armIndex: number; branchIndex: number; isPrimary: boolean; distance: number } | null {
  const layout = computeLeaderLayout(leader, doc);
  let bestArmIdx = -1;
  let bestBranchIdx = -1;
  let bestPrimary = true;
  let bestDist = Infinity;
  layout.arms.forEach((arm, armIdx) => {
    for (let i = 0; i < arm.strokePts.length - 1; i++) {
      const d = pointToSegDist(pickWorld, arm.strokePts[i], arm.strokePts[i + 1]);
      if (d < bestDist) {
        bestDist = d;
        bestArmIdx = armIdx;
        bestBranchIdx = arm.branchIndex;
        bestPrimary = arm.isPrimary;
      }
    }
  });
  return bestArmIdx >= 0
    ? { armIndex: bestArmIdx, branchIndex: bestBranchIdx, isPrimary: bestPrimary, distance: bestDist }
    : null;
}

/**
 * Maps a leader grip index (from getEntityGrips) to its arm index in layout.arms.
 */
export function getLeaderArmIndexForGrip(leader: LeaderEntity, gripIndex: number): number {
  if (gripIndex < 0) return -1;
  if (gripIndex < leader.points.length) return 0;
  let offset = leader.points.length;
  const branches = leader.branches || [];
  for (let bi = 0; bi < branches.length; bi++) {
    const len = branches[bi].length;
    if (gripIndex < offset + len) return bi + 1;
    offset += len;
  }
  return -1;
}

/**
 * Aligns multiple leader / multileader landing points vertically (shared X) or horizontally (shared Y),
 * keeping each arrowhead tip anchored to its original drawing feature.
 */
export function alignLeaderEntities(
  leaders: LeaderEntity[],
  anchorPoint: Point2D,
  axis: 'vertical' | 'horizontal',
  spacing = 0
): LeaderEntity[] {
  if (leaders.length === 0) return [];
  const indexed = leaders.map((l, idx) => {
    const land = l.points[l.points.length - 1] || { x: 0, y: 0 };
    return { l, idx, land };
  });
  const sorted = [...indexed].sort((a, b) =>
    axis === 'vertical' ? b.land.y - a.land.y : a.land.x - b.land.x
  );
  const effectiveSpacing = Math.max(0, spacing);
  const result = new Array<LeaderEntity>(leaders.length);

  sorted.forEach((item, orderIdx) => {
    const { l, idx, land } = item;
    if (l.points.length < 2) {
      result[idx] = l;
      return;
    }
    const targetX =
      axis === 'vertical'
        ? anchorPoint.x
        : effectiveSpacing > 0
          ? anchorPoint.x + orderIdx * effectiveSpacing
          : land.x;
    const targetY =
      axis === 'horizontal'
        ? anchorPoint.y
        : effectiveSpacing > 0
          ? anchorPoint.y - orderIdx * effectiveSpacing
          : land.y;
    const dx = targetX - land.x;
    const dy = targetY - land.y;
    const lastIdx = l.points.length - 1;
    const elbowIdx = l.points.length >= 3 ? l.points.length - 2 : lastIdx;
    const oldElbow = l.points[elbowIdx];
    const nextPoints = l.points.map((p, pi) =>
      pi >= elbowIdx ? { x: p.x + dx, y: p.y + dy } : p
    );
    const nextBranches = l.branches?.map((br) =>
      br.map((bp, bi) => {
        if (bi === 0) return bp; // keep arrowhead tip fixed
        const nearElbow = Math.hypot(bp.x - oldElbow.x, bp.y - oldElbow.y) < 1e-2;
        const nearLand = Math.hypot(bp.x - land.x, bp.y - land.y) < 1e-2;
        return nearElbow || nearLand || bi === br.length - 1
          ? { x: bp.x + dx, y: bp.y + dy }
          : bp;
      })
    );
    result[idx] = {
      ...l,
      points: nextPoints,
      ...(nextBranches ? { branches: nextBranches } : {}),
    };
  });
  return result;
}

/**
 * Collects/merges multiple leaders & multileaders into one combined multileader,
 * concatenating unique text entries and preserving every arrowhead tip as a branch arm.
 */
export function collectLeaderEntities(
  leaders: LeaderEntity[],
  targetLanding?: Point2D,
  separator: LeaderCollectSeparator = 'newline',
  doc?: Pick<DrawingDocument, 'mleaderStyles' | 'textStyles' | 'blocks' | 'settings'>
): { merged: LeaderEntity; removedIds: string[] } | null {
  if (leaders.length < 2) return null;
  const primary = leaders[0];
  const rest = leaders.slice(1);
  const joiner = separator === 'comma' ? ', ' : separator === 'space' ? ' ' : '\n';
  const combinedText = leaders
    .map((l) => l.text.trim())
    .filter((t) => t.length > 0)
    .join(joiner);

  let basePts = primary.points.map((p) => ({ x: p.x, y: p.y }));
  if (targetLanding && basePts.length >= 2) {
    const oldLand = basePts[basePts.length - 1];
    const dx = targetLanding.x - oldLand.x;
    const dy = targetLanding.y - oldLand.y;
    const elbowIdx = basePts.length >= 3 ? basePts.length - 2 : basePts.length - 1;
    basePts = basePts.map((p, pi) => (pi >= elbowIdx ? { x: p.x + dx, y: p.y + dy } : p));
  }

  let merged: LeaderEntity = {
    ...primary,
    isMulti: true,
    points: basePts,
    text: combinedText,
    branches: primary.branches ? primary.branches.map((br) => br.map((p) => ({ ...p }))) : [],
  };

  // Re-anchor primary's existing secondary tips if targetLanding shifted
  if (targetLanding && primary.branches && primary.branches.length > 0) {
    merged = { ...merged, branches: [] };
    for (const br of primary.branches) {
      if (br.length > 0) merged = addSmartBranchToLeader(merged, br[0], doc);
    }
  }

  for (const other of rest) {
    if (other.points.length > 0) {
      merged = addSmartBranchToLeader(merged, other.points[0], doc);
    }
    if (other.branches) {
      for (const br of other.branches) {
        if (br.length > 0) merged = addSmartBranchToLeader(merged, br[0], doc);
      }
    }
  }

  return {
    merged: {
      ...merged,
      branches: merged.branches && merged.branches.length > 0 ? merged.branches : undefined,
    },
    removedIds: rest.map((r) => r.id),
  };
}
