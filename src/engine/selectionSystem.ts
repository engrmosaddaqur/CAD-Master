import { getEntityBBox, getPolygonVertices, getRectVertices, tessellatePolylinePoints } from './math';
import type {
  BlockDefinition,
  CadEntity,
  EntityGroup,
  Layer,
  SelectSimilarSettings,
} from './types';

export type PickAddMode = 0 | 1 | 2;
export type PickDragMode = 0 | 1 | 2;
export type SelectionPreviewMode = 0 | 1 | 2 | 3;

export const DEFAULT_SELECT_SIMILAR_SETTINGS: SelectSimilarSettings = {
  layer: true,
  color: false,
  linetype: false,
  lineweight: false,
  linetypeScale: false,
  objectStyle: true,
};

export function normalizeSelectSimilarSettings(
  raw?: Partial<SelectSimilarSettings>
): SelectSimilarSettings {
  return {
    layer: raw?.layer ?? true,
    color: Boolean(raw?.color),
    linetype: Boolean(raw?.linetype),
    lineweight: Boolean(raw?.lineweight),
    linetypeScale: Boolean(raw?.linetypeScale),
    objectStyle: raw?.objectStyle ?? true,
  };
}

function getEntityStyleSignature(entity: CadEntity): string {
  switch (entity.type) {
    case 'blockref':
      return `blk:${entity.blockName.toUpperCase()}`;
    case 'text':
    case 'mtext':
    case 'attdef':
      return `txt:${(entity.styleId || 'standard').toLowerCase()}`;
    case 'dimension':
      return `dim:${entity.subtype}:${(entity.styleId || 'default').toLowerCase()}`;
    case 'leader':
      return `ldr:${(entity.styleId || 'default').toLowerCase()}`;
    case 'hatch':
      return `hatch:${entity.pattern.toUpperCase()}`;
    default:
      return entity.type;
  }
}

function resolveEntityColorKey(entity: CadEntity, layersById?: Map<string, Layer>): string {
  const raw = (entity.color || 'BYLAYER').toUpperCase();
  if (raw === 'BYLAYER' && layersById) {
    return `BYLAYER:${(layersById.get(entity.layerId)?.color || '#FFFFFF').toUpperCase()}`;
  }
  return raw;
}

/**
 * AutoCAD SELECTSIMILAR implementation with configurable matching criteria
 * (Type is always matched; Layer, Color, Linetype, Lineweight, LinetypeScale, Object Style are optional).
 */
export function matchSimilarEntities(
  seedEntities: readonly CadEntity[],
  candidateEntities: readonly CadEntity[],
  rawSettings?: Partial<SelectSimilarSettings>,
  layers?: readonly Layer[]
): CadEntity[] {
  if (seedEntities.length === 0) return [];
  const cfg = normalizeSelectSimilarSettings(rawSettings);
  const layersById = layers ? new Map(layers.map((l) => [l.id, l])) : undefined;

  const makeKey = (ent: CadEntity): string => {
    const parts: string[] = [ent.type];
    if (cfg.layer) parts.push(`L:${ent.layerId}`);
    if (cfg.color) parts.push(`C:${resolveEntityColorKey(ent, layersById)}`);
    if (cfg.linetype) parts.push(`LT:${(ent.linetype || 'BYLAYER').toUpperCase()}`);
    if (cfg.lineweight) parts.push(`LW:${ent.lineweight}`);
    if (cfg.linetypeScale) parts.push(`LTS:${ent.linetypeScale ?? 1}`);
    if (cfg.objectStyle) parts.push(`ST:${getEntityStyleSignature(ent)}`);
    return parts.join('|');
  };

  const signatures = new Set(seedEntities.map(makeKey));
  return candidateEntities.filter((ent) => {
    if (ent.type === 'point' && ent.isDefpoint) return false;
    return signatures.has(makeKey(ent));
  });
}

/**
 * Expands a base entity ID set to include all members of selectable groups
 * when PICKSTYLE group selection is active.
 */
export function expandSelectionIdsWithGroups(
  baseIds: Iterable<string>,
  groups: readonly EntityGroup[] | undefined,
  pickStyleGroup: boolean
): Set<string> {
  const expanded = new Set(baseIds);
  if (!pickStyleGroup || !groups || groups.length === 0 || expanded.size === 0) {
    return expanded;
  }
  for (const g of groups) {
    if (g.selectable === false) continue;
    if (g.entityIds.some((eid) => expanded.has(eid))) {
      for (const eid of g.entityIds) expanded.add(eid);
    }
  }
  return expanded;
}

export interface PickApplyResult {
  nextSelectedIds: Set<string>;
  action: 'added' | 'removed' | 'replaced';
}

/**
 * Applies AutoCAD pickbox click rules honoring PICKADD, Shift-to-remove, and command Add/Remove sub-mode.
 */
export function applyPickToSelection(params: {
  currentSelectedIds: ReadonlySet<string>;
  pickedId: string;
  groups?: readonly EntityGroup[];
  pickStyleGroup: boolean;
  pickAdd: PickAddMode;
  shiftKey: boolean;
  inCmdSelect: boolean;
  cmdSubMode?: 'add' | 'remove';
}): PickApplyResult {
  const {
    currentSelectedIds,
    pickedId,
    groups,
    pickStyleGroup,
    pickAdd,
    shiftKey,
    inCmdSelect,
    cmdSubMode = 'add',
  } = params;

  const targetIds = expandSelectionIdsWithGroups([pickedId], groups, pickStyleGroup);
  const alreadySelected = currentSelectedIds.has(pickedId);

  if (inCmdSelect) {
    const effectiveRemove = cmdSubMode === 'remove' ? !shiftKey : shiftKey;
    const next = new Set(currentSelectedIds);
    if (effectiveRemove) {
      for (const id of targetIds) next.delete(id);
      return { nextSelectedIds: next, action: 'removed' };
    }
    for (const id of targetIds) next.add(id);
    return { nextSelectedIds: next, action: 'added' };
  }

  // Idle / PICKFIRST selection
  if (pickAdd === 0) {
    // PICKADD=0: Clicking replaces selection unless Shift is held (Shift adds or removes)
    if (!shiftKey) {
      return { nextSelectedIds: targetIds, action: 'replaced' };
    }
    const next = new Set(currentSelectedIds);
    if (alreadySelected) {
      for (const id of targetIds) next.delete(id);
      return { nextSelectedIds: next, action: 'removed' };
    }
    for (const id of targetIds) next.add(id);
    return { nextSelectedIds: next, action: 'added' };
  }

  // PICKADD=1 or 2: Clicking adds cumulatively; Shift+Click removes (or toggles off if already selected)
  const next = new Set(currentSelectedIds);
  if (shiftKey && alreadySelected) {
    for (const id of targetIds) next.delete(id);
    return { nextSelectedIds: next, action: 'removed' };
  }
  if (!shiftKey && alreadySelected && pickAdd === 1) {
    // PICKADD=1 convenience: clicking an already selected object keeps selection unless Shift removes
    return { nextSelectedIds: next, action: 'added' };
  }
  if (shiftKey && !alreadySelected) {
    for (const id of targetIds) next.add(id);
    return { nextSelectedIds: next, action: 'added' };
  }
  for (const id of targetIds) next.add(id);
  return { nextSelectedIds: next, action: 'added' };
}

// ---------------------------------------------------------------------------
// Enhanced Quick Select (QSELECT)
// ---------------------------------------------------------------------------

export type QuickSelectOperator = 'any' | 'equals' | 'not_equal' | 'contains';

export interface QuickSelectAdvancedCriteria {
  applyTo: 'entire' | 'current';
  currentSelectedIds?: ReadonlySet<string>;
  entityType: 'ALL' | CadEntity['type'];
  layerId: 'ALL' | string;
  color: 'ALL' | string;
  linetype: 'ALL' | string;
  lineweight?: 'ALL' | number;
  textOrBlockOperator?: QuickSelectOperator;
  textOrBlockQuery?: string;
  excludeLocked?: boolean;
  lockedLayerIds?: ReadonlySet<string>;
}

export function getEntitySearchableLabel(ent: CadEntity): string {
  switch (ent.type) {
    case 'text':
    case 'mtext':
    case 'leader':
      return ent.text || '';
    case 'attdef':
      return `${ent.tag} ${ent.defaultValue || ''}`.trim();
    case 'blockref':
      return ent.blockName || '';
    case 'dimension':
      return ent.overrideText || '';
    case 'hatch':
      return ent.pattern || '';
    case 'table':
      return ent.cells.flat().join(' ');
    default:
      return '';
  }
}

function wildcardToRegExp(pattern: string): RegExp {
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  const regexStr = escaped.replace(/\*/g, '.*').replace(/\?/g, '.');
  return new RegExp(`^${regexStr}$`, 'i');
}

export function matchesWildcardOrText(
  candidate: string,
  query: string,
  operator: 'equals' | 'not_equal' | 'contains'
): boolean {
  const q = query.trim();
  const c = candidate.trim();
  if (!q) return true;
  if (operator === 'contains') {
    return c.toLowerCase().includes(q.toLowerCase());
  }
  const hasWildcard = q.includes('*') || q.includes('?');
  const matched = hasWildcard
    ? wildcardToRegExp(q).test(c)
    : c.toLowerCase() === q.toLowerCase();
  return operator === 'equals' ? matched : !matched;
}

export function filterEntitiesForQuickSelectAdvanced(
  entities: readonly CadEntity[],
  criteria: QuickSelectAdvancedCriteria
): CadEntity[] {
  const op = criteria.textOrBlockOperator || 'any';
  const q = criteria.textOrBlockQuery?.trim() || '';
  return entities.filter((ent) => {
    if (ent.type === 'point' && ent.isDefpoint) return false;
    if (
      criteria.applyTo === 'current' &&
      criteria.currentSelectedIds &&
      !criteria.currentSelectedIds.has(ent.id)
    ) {
      return false;
    }
    if (criteria.excludeLocked && criteria.lockedLayerIds?.has(ent.layerId)) return false;
    if (criteria.entityType !== 'ALL' && ent.type !== criteria.entityType) return false;
    if (criteria.layerId !== 'ALL' && ent.layerId !== criteria.layerId) return false;
    if (criteria.color !== 'ALL' && ent.color.toUpperCase() !== criteria.color.toUpperCase()) return false;
    if (criteria.linetype !== 'ALL' && ent.linetype.toUpperCase() !== criteria.linetype.toUpperCase()) {
      return false;
    }
    if (
      criteria.lineweight !== undefined &&
      criteria.lineweight !== 'ALL' &&
      ent.lineweight !== criteria.lineweight
    ) {
      return false;
    }
    if (op !== 'any' && q.length > 0) {
      const textVal = getEntitySearchableLabel(ent);
      if (!matchesWildcardOrText(textVal, q, op)) return false;
    }
    return true;
  });
}

// ---------------------------------------------------------------------------
// AutoCAD Object Selection Filters (FILTER / FI)
// ---------------------------------------------------------------------------

export type SelectionFilterField =
  | 'type'
  | 'layer'
  | 'color'
  | 'linetype'
  | 'lineweight'
  | 'text'
  | 'blockName'
  | 'length'
  | 'radius'
  | 'area';

export type SelectionFilterOperator = '=' | '!=' | 'contains' | '>' | '<' | '>=' | '<=';
export type SelectionFilterCombinator = 'AND' | 'OR';

export interface SelectionFilterRule {
  id: string;
  field: SelectionFilterField;
  operator: SelectionFilterOperator;
  value: string;
}

export interface NamedSelectionFilter {
  id: string;
  name: string;
  combinator: SelectionFilterCombinator;
  excludeLocked: boolean;
  rules: SelectionFilterRule[];
}

export const SELECTION_FILTERS_STORAGE_KEY = 'cadmaster_selection_filters_v1';

export function getEntityMetricValue(
  ent: CadEntity,
  field: 'length' | 'radius' | 'area',
  blocks?: Record<string, BlockDefinition>
): number | null {
  if (field === 'radius') {
    if (ent.type === 'circle' || ent.type === 'arc') return ent.radius;
    if (ent.type === 'polygon') return ent.radius;
    if (ent.type === 'ellipse') return Math.max(ent.rx, ent.ry);
    return null;
  }
  if (field === 'length') {
    switch (ent.type) {
      case 'line':
        return Math.hypot(ent.p2.x - ent.p1.x, ent.p2.y - ent.p1.y);
      case 'circle':
        return 2 * Math.PI * ent.radius;
      case 'arc': {
        let sweep = ent.endAngle - ent.startAngle;
        if (sweep <= 0) sweep += Math.PI * 2;
        return ent.radius * sweep;
      }
      case 'polyline': {
        const pts = tessellatePolylinePoints(ent.points, ent.bulges, ent.closed);
        let len = 0;
        for (let i = 1; i < pts.length; i++) {
          len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
        }
        if (ent.closed && pts.length >= 2) {
          len += Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y);
        }
        return len;
      }
      case 'rect': {
        const v = getRectVertices(ent);
        return 2 * (Math.hypot(v[1].x - v[0].x, v[1].y - v[0].y) + Math.hypot(v[2].x - v[1].x, v[2].y - v[1].y));
      }
      case 'polygon': {
        const v = getPolygonVertices(ent);
        let p = 0;
        for (let i = 0; i < v.length; i++) {
          const a = v[i];
          const b = v[(i + 1) % v.length];
          p += Math.hypot(b.x - a.x, b.y - a.y);
        }
        return p;
      }
      default: {
        const b = getEntityBBox(ent, blocks);
        return b ? Math.hypot(b.maxX - b.minX, b.maxY - b.minY) : null;
      }
    }
  }
  if (field === 'area') {
    if (ent.type === 'circle') return Math.PI * ent.radius * ent.radius;
    if (ent.type === 'ellipse') return Math.PI * ent.rx * ent.ry;
    if (ent.type === 'rect') {
      const v = getRectVertices(ent);
      return Math.hypot(v[1].x - v[0].x, v[1].y - v[0].y) * Math.hypot(v[2].x - v[1].x, v[2].y - v[1].y);
    }
    if (ent.type === 'polygon' || (ent.type === 'polyline' && ent.closed) || ent.type === 'hatch') {
      const pts =
        ent.type === 'polygon'
          ? getPolygonVertices(ent)
          : ent.type === 'hatch'
            ? ent.boundary
            : tessellatePolylinePoints(ent.points, ent.bulges, true);
      if (pts.length < 3) return 0;
      let sum = 0;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        sum += a.x * b.y - b.x * a.y;
      }
      return Math.abs(sum) / 2;
    }
    return null;
  }
  return null;
}

function evaluateSingleFilterRule(
  ent: CadEntity,
  rule: SelectionFilterRule,
  layerMap: Map<string, Layer>,
  blocks?: Record<string, BlockDefinition>
): boolean {
  const val = rule.value.trim();
  if (!val) return true;

  if (rule.field === 'length' || rule.field === 'radius' || rule.field === 'area' || rule.field === 'lineweight') {
    const numTarget = Number(val);
    if (!Number.isFinite(numTarget)) return false;
    const actual =
      rule.field === 'lineweight'
        ? ent.lineweight
        : getEntityMetricValue(ent, rule.field, blocks);
    if (actual === null || !Number.isFinite(actual)) return false;
    const eps = 1e-4;
    switch (rule.operator) {
      case '=':
        return Math.abs(actual - numTarget) <= eps;
      case '!=':
        return Math.abs(actual - numTarget) > eps;
      case '>':
        return actual > numTarget + eps;
      case '<':
        return actual < numTarget - eps;
      case '>=':
        return actual >= numTarget - eps;
      case '<=':
        return actual <= numTarget + eps;
      default:
        return String(actual).includes(val);
    }
  }

  let candidate = '';
  switch (rule.field) {
    case 'type':
      candidate = ent.type;
      break;
    case 'layer':
      candidate = layerMap.get(ent.layerId)?.name || ent.layerId;
      break;
    case 'color':
      candidate = ent.color;
      break;
    case 'linetype':
      candidate = ent.linetype || 'BYLAYER';
      break;
    case 'text':
      candidate = getEntitySearchableLabel(ent);
      break;
    case 'blockName':
      candidate = ent.type === 'blockref' ? ent.blockName : '';
      break;
  }

  if (rule.operator === 'contains') {
    return matchesWildcardOrText(candidate, val, 'contains');
  }
  if (rule.operator === '!=') {
    return matchesWildcardOrText(candidate, val, 'not_equal');
  }
  return matchesWildcardOrText(candidate, val, 'equals');
}

export function evaluateSelectionFilter(
  entities: readonly CadEntity[],
  layers: readonly Layer[],
  blocks: Record<string, BlockDefinition> | undefined,
  combinator: SelectionFilterCombinator,
  rules: readonly SelectionFilterRule[],
  excludeLocked: boolean
): CadEntity[] {
  const layerMap = new Map(layers.map((l) => [l.id, l]));
  const lockedLayerIds = new Set(layers.filter((l) => l.locked).map((l) => l.id));

  return entities.filter((ent) => {
    if (ent.type === 'point' && ent.isDefpoint) return false;
    if (excludeLocked && lockedLayerIds.has(ent.layerId)) return false;
    if (rules.length === 0) return true;
    if (combinator === 'AND') {
      return rules.every((r) => evaluateSingleFilterRule(ent, r, layerMap, blocks));
    }
    return rules.some((r) => evaluateSingleFilterRule(ent, r, layerMap, blocks));
  });
}

export function getDefaultNamedFilters(): NamedSelectionFilter[] {
  return [
    {
      id: 'flt_all_text',
      name: 'All Text & Leaders',
      combinator: 'OR',
      excludeLocked: false,
      rules: [
        { id: 'r1', field: 'type', operator: '=', value: 'text' },
        { id: 'r2', field: 'type', operator: '=', value: 'mtext' },
        { id: 'r3', field: 'type', operator: '=', value: 'leader' },
      ],
    },
    {
      id: 'flt_all_dims',
      name: 'All Dimensions',
      combinator: 'AND',
      excludeLocked: false,
      rules: [{ id: 'r1', field: 'type', operator: '=', value: 'dimension' }],
    },
    {
      id: 'flt_all_blocks',
      name: 'All Block Inserts',
      combinator: 'AND',
      excludeLocked: false,
      rules: [{ id: 'r1', field: 'type', operator: '=', value: 'blockref' }],
    },
  ];
}

export function loadNamedSelectionFilters(): NamedSelectionFilter[] {
  const defaults = getDefaultNamedFilters();
  try {
    if (typeof window === 'undefined' || !window.localStorage) return defaults;
    const raw = window.localStorage.getItem(SELECTION_FILTERS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return defaults;
    return parsed;
  } catch {
    return defaults;
  }
}

export function saveNamedSelectionFilters(filters: readonly NamedSelectionFilter[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(SELECTION_FILTERS_STORAGE_KEY, JSON.stringify(filters));
  } catch {
    // ignore storage errors
  }
}

/**
 * Summarizes the current selection set for status bar & command prompts.
 */
export function summarizeSelection(
  entities: readonly CadEntity[],
  selectedIds: ReadonlySet<string>
): { count: number; summaryLabel: string } {
  if (selectedIds.size === 0) return { count: 0, summaryLabel: 'No selection' };
  const typeCounts = new Map<string, number>();
  let total = 0;
  for (const ent of entities) {
    if (selectedIds.has(ent.id)) {
      total++;
      typeCounts.set(ent.type, (typeCounts.get(ent.type) || 0) + 1);
    }
  }
  if (total === 0) return { count: 0, summaryLabel: 'No selection' };
  if (typeCounts.size === 1) {
    const [typeName] = Array.from(typeCounts.keys());
    return {
      count: total,
      summaryLabel: total === 1 ? `1 ${typeName.toUpperCase()}` : `${total} ${typeName.toUpperCase()}s`,
    };
  }
  return { count: total, summaryLabel: `${total} objects (${typeCounts.size} types)` };
}
