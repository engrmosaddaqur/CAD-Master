import {
  add,
  createId,
  dist,
  normalize,
  polarPoint,
  scaleVec,
  sub,
} from './math';
import type {
  ArcEntity,
  CadEntity,
  CircleEntity,
  DimensionalConstraint,
  DimensionalConstraintType,
  DrawingDocument,
  DrawingParameter,
  GeometricConstraint,
  GeometricConstraintType,
  LineEntity,
  Point2D,
} from './types';

// Safe recursive-descent math expression evaluator (no eval/Function)
export function evaluateParameterExpression(
  expression: string,
  variables: Record<string, number> = {}
): { ok: true; value: number } | { ok: false; error: string } {
  const src = expression.trim();
  if (!src) return { ok: false, error: 'Empty expression' };

  const tokens: Array<{ type: 'num' | 'id' | 'op' | 'paren'; val: string }> = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = ch;
      i++;
      while (i < src.length && /[0-9.]/.test(src[i])) numStr += src[i++];
      if (Number.isNaN(Number(numStr))) return { ok: false, error: `Invalid number "${numStr}"` };
      tokens.push({ type: 'num', val: numStr });
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let idStr = ch;
      i++;
      while (i < src.length && /[a-zA-Z0-9_]/.test(src[i])) idStr += src[i++];
      tokens.push({ type: 'id', val: idStr });
      continue;
    }
    if ('+-*/^,'.includes(ch)) {
      tokens.push({ type: 'op', val: ch });
      i++;
      continue;
    }
    if (ch === '(' || ch === ')') {
      tokens.push({ type: 'paren', val: ch });
      i++;
      continue;
    }
    return { ok: false, error: `Unsupported character "${ch}"` };
  }

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const lowerVars = new Map<string, number>();
  for (const [k, v] of Object.entries(variables)) {
    lowerVars.set(k.toLowerCase(), v);
  }

  function parseExpr(): number {
    let left = parseTerm();
    while (peek()?.type === 'op' && (peek()!.val === '+' || peek()!.val === '-')) {
      const op = consume().val;
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parsePower();
    while (peek()?.type === 'op' && (peek()!.val === '*' || peek()!.val === '/')) {
      const op = consume().val;
      const right = parsePower();
      if (op === '/' && Math.abs(right) < 1e-12) throw new Error('Division by zero');
      left = op === '*' ? left * right : left / right;
    }
    return left;
  }

  function parsePower(): number {
    const base = parseUnary();
    if (peek()?.type === 'op' && peek()!.val === '^') {
      consume();
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number {
    if (peek()?.type === 'op' && (peek()!.val === '+' || peek()!.val === '-')) {
      const op = consume().val;
      const v = parseUnary();
      return op === '-' ? -v : v;
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    const tk = peek();
    if (!tk) throw new Error('Unexpected end of expression');
    if (tk.type === 'num') {
      consume();
      return Number(tk.val);
    }
    if (tk.type === 'paren' && tk.val === '(') {
      consume();
      const v = parseExpr();
      if (peek()?.val !== ')') throw new Error('Missing closing parenthesis');
      consume();
      return v;
    }
    if (tk.type === 'id') {
      consume();
      const name = tk.val.toLowerCase();
      if (peek()?.type === 'paren' && peek()!.val === '(') {
        consume();
        const args: number[] = [];
        if (peek()?.val !== ')') {
          args.push(parseExpr());
          while (peek()?.type === 'op' && peek()!.val === ',') {
            consume();
            args.push(parseExpr());
          }
        }
        if (peek()?.val !== ')') throw new Error('Missing closing parenthesis in function call');
        consume();
        const x = args[0] ?? 0;
        switch (name) {
          case 'sqrt': return Math.sqrt(Math.max(0, x));
          case 'abs': return Math.abs(x);
          case 'sin': return Math.sin((x * Math.PI) / 180);
          case 'cos': return Math.cos((x * Math.PI) / 180);
          case 'tan': return Math.tan((x * Math.PI) / 180);
          case 'min': return Math.min(...args);
          case 'max': return Math.max(...args);
          case 'round': return Math.round(x);
          default: throw new Error(`Unknown function "${tk.val}"`);
        }
      }
      if (name === 'pi') return Math.PI;
      if (name === 'e') return Math.E;
      if (lowerVars.has(name)) return lowerVars.get(name)!;
      throw new Error(`Unknown parameter "${tk.val}"`);
    }
    throw new Error(`Unexpected token "${tk.val}"`);
  }

  try {
    const val = parseExpr();
    if (pos < tokens.length) return { ok: false, error: `Unexpected trailing token "${tokens[pos].val}"` };
    if (!Number.isFinite(val)) return { ok: false, error: 'Expression evaluated to non-finite number' };
    return { ok: true, value: Number(val.toFixed(6)) };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Invalid expression' };
  }
}

export function buildParameterVariableMap(params: DrawingParameter[] = []): Record<string, number> {
  const map: Record<string, number> = {};
  for (const p of params) {
    map[p.name] = p.value;
  }
  return map;
}

export function recomputeDrawingParameters(params: DrawingParameter[]): DrawingParameter[] {
  const resolved = new Map<string, number>();
  const out = params.map((p) => ({ ...p }));
  // Multi-pass resolution so dependent formulas like w = d1 * 2 resolve cleanly
  for (let pass = 0; pass < Math.min(8, out.length + 1); pass++) {
    for (const p of out) {
      const vars: Record<string, number> = {};
      resolved.forEach((v, k) => {
        vars[k] = v;
      });
      const res = evaluateParameterExpression(p.expression, vars);
      if (res.ok) {
        p.value = res.value;
        resolved.set(p.name, res.value);
      } else {
        resolved.set(p.name, p.value);
      }
    }
  }
  return out;
}

export function upsertDrawingParameter(
  doc: DrawingDocument,
  name: string,
  expression: string,
  comment = ''
): { ok: boolean; doc: DrawingDocument; error?: string } {
  const cleanName = name.trim().replace(/[^a-zA-Z0-9_]/g, '');
  if (!cleanName || !/^[a-zA-Z_]/.test(cleanName)) {
    return { ok: false, doc, error: 'Parameter name must start with a letter or underscore.' };
  }
  const existing = [...(doc.drawingParameters || [])];
  const vars = buildParameterVariableMap(existing);
  const evalRes = evaluateParameterExpression(expression, vars);
  if (!evalRes.ok) return { ok: false, doc, error: evalRes.error };

  const idx = existing.findIndex((p) => p.name.toLowerCase() === cleanName.toLowerCase());
  if (idx >= 0) {
    existing[idx] = { ...existing[idx], name: cleanName, expression, value: evalRes.value, comment };
  } else {
    existing.push({
      id: createId('param'),
      name: cleanName,
      expression,
      value: evalRes.value,
      comment,
    });
  }
  const recomputed = recomputeDrawingParameters(existing);
  const updatedDoc = applyParametersAndConstraintsToDoc({ ...doc, drawingParameters: recomputed });
  return { ok: true, doc: updatedDoc };
}

function getEntityCenter(ent: CadEntity): Point2D | null {
  if (ent.type === 'circle' || ent.type === 'arc' || ent.type === 'ellipse' || ent.type === 'polygon') {
    return ent.center;
  }
  if (ent.type === 'line') {
    return { x: (ent.p1.x + ent.p2.x) / 2, y: (ent.p1.y + ent.p2.y) / 2 };
  }
  if (ent.type === 'rect') {
    return { x: (ent.p1.x + ent.p2.x) / 2, y: (ent.p1.y + ent.p2.y) / 2 };
  }
  return null;
}

function shiftEntity(ent: CadEntity, delta: Point2D): CadEntity {
  switch (ent.type) {
    case 'line':
      return { ...ent, p1: add(ent.p1, delta), p2: add(ent.p2, delta) };
    case 'circle':
    case 'arc':
    case 'ellipse':
    case 'polygon':
      return { ...ent, center: add(ent.center, delta) };
    case 'rect':
      return { ...ent, p1: add(ent.p1, delta), p2: add(ent.p2, delta) };
    case 'polyline':
      return { ...ent, points: ent.points.map((p) => add(p, delta)) };
    default:
      return ent;
  }
}

export function solveGeometricConstraints(
  entities: CadEntity[],
  constraints: GeometricConstraint[]
): CadEntity[] {
  if (!constraints.length) return entities;
  const fixedIds = new Set<string>();
  for (const c of constraints) {
    if (c.active && c.type === 'fix') {
      c.entityIds.forEach((id) => fixedIds.add(id));
    }
  }

  let current = entities.map((e) => e);
  const byId = () => new Map(current.map((e, i) => [e.id, { ent: e, idx: i }]));

  for (let iter = 0; iter < 3; iter++) {
    const map = byId();
    for (const c of constraints) {
      if (!c.active || c.type === 'fix') continue;
      if (c.type === 'horizontal' && c.entityIds.length >= 1) {
        for (const id of c.entityIds) {
          if (fixedIds.has(id)) continue;
          const entry = map.get(id);
          if (entry?.ent.type === 'line') {
            const l = entry.ent;
            const midY = (l.p1.y + l.p2.y) / 2;
            const len = dist(l.p1, l.p2);
            const sign = l.p2.x >= l.p1.x ? 1 : -1;
            const midX = (l.p1.x + l.p2.x) / 2;
            current[entry.idx] = {
              ...l,
              p1: { x: midX - (sign * len) / 2, y: midY },
              p2: { x: midX + (sign * len) / 2, y: midY },
            };
          }
        }
      } else if (c.type === 'vertical' && c.entityIds.length >= 1) {
        for (const id of c.entityIds) {
          if (fixedIds.has(id)) continue;
          const entry = map.get(id);
          if (entry?.ent.type === 'line') {
            const l = entry.ent;
            const midX = (l.p1.x + l.p2.x) / 2;
            const len = dist(l.p1, l.p2);
            const sign = l.p2.y >= l.p1.y ? 1 : -1;
            const midY = (l.p1.y + l.p2.y) / 2;
            current[entry.idx] = {
              ...l,
              p1: { x: midX, y: midY - (sign * len) / 2 },
              p2: { x: midX, y: midY + (sign * len) / 2 },
            };
          }
        }
      } else if (c.type === 'parallel' && c.entityIds.length >= 2) {
        const refEntry = map.get(c.entityIds[0]);
        if (refEntry?.ent.type === 'line') {
          const refDir = normalize(sub(refEntry.ent.p2, refEntry.ent.p1));
          for (let k = 1; k < c.entityIds.length; k++) {
            const id = c.entityIds[k];
            if (fixedIds.has(id)) continue;
            const entry = map.get(id);
            if (entry?.ent.type === 'line') {
              const l = entry.ent;
              const len = Math.max(1e-3, dist(l.p1, l.p2));
              const alignSign =
                refDir.x * (l.p2.x - l.p1.x) + refDir.y * (l.p2.y - l.p1.y) >= 0 ? 1 : -1;
              current[entry.idx] = {
                ...l,
                p2: add(l.p1, scaleVec(refDir, len * alignSign)),
              };
            }
          }
        }
      } else if (c.type === 'perpendicular' && c.entityIds.length >= 2) {
        const refEntry = map.get(c.entityIds[0]);
        const targetEntry = map.get(c.entityIds[1]);
        if (
          refEntry?.ent.type === 'line' &&
          targetEntry?.ent.type === 'line' &&
          !fixedIds.has(targetEntry.ent.id)
        ) {
          const refDir = normalize(sub(refEntry.ent.p2, refEntry.ent.p1));
          const perpDir = { x: -refDir.y, y: refDir.x };
          const l = targetEntry.ent;
          const len = Math.max(1e-3, dist(l.p1, l.p2));
          const sign =
            perpDir.x * (l.p2.x - l.p1.x) + perpDir.y * (l.p2.y - l.p1.y) >= 0 ? 1 : -1;
          current[targetEntry.idx] = {
            ...l,
            p2: add(l.p1, scaleVec(perpDir, len * sign)),
          };
        }
      } else if (c.type === 'equal' && c.entityIds.length >= 2) {
        const refEntry = map.get(c.entityIds[0]);
        if (refEntry) {
          for (let k = 1; k < c.entityIds.length; k++) {
            const targetEntry = map.get(c.entityIds[k]);
            if (!targetEntry || fixedIds.has(targetEntry.ent.id)) continue;
            if (refEntry.ent.type === 'line' && targetEntry.ent.type === 'line') {
              const refLen = dist(refEntry.ent.p1, refEntry.ent.p2);
              const dir = normalize(sub(targetEntry.ent.p2, targetEntry.ent.p1));
              current[targetEntry.idx] = {
                ...targetEntry.ent,
                p2: add(targetEntry.ent.p1, scaleVec(dir, refLen)),
              };
            } else if (
              (refEntry.ent.type === 'circle' || refEntry.ent.type === 'arc') &&
              (targetEntry.ent.type === 'circle' || targetEntry.ent.type === 'arc')
            ) {
              current[targetEntry.idx] = {
                ...targetEntry.ent,
                radius: refEntry.ent.radius,
              };
            }
          }
        }
      } else if (c.type === 'concentric' && c.entityIds.length >= 2) {
        const refEntry = map.get(c.entityIds[0]);
        const refCenter = refEntry ? getEntityCenter(refEntry.ent) : null;
        if (refCenter) {
          for (let k = 1; k < c.entityIds.length; k++) {
            const targetEntry = map.get(c.entityIds[k]);
            if (!targetEntry || fixedIds.has(targetEntry.ent.id)) continue;
            const tc = getEntityCenter(targetEntry.ent);
            if (tc) {
              current[targetEntry.idx] = shiftEntity(targetEntry.ent, sub(refCenter, tc));
            }
          }
        }
      } else if (c.type === 'coincident' && c.entityIds.length >= 2) {
        const e1 = map.get(c.entityIds[0]);
        const e2 = map.get(c.entityIds[1]);
        if (e1?.ent.type === 'line' && e2?.ent.type === 'line' && !fixedIds.has(e2.ent.id)) {
          const dEndStart = dist(e1.ent.p2, e2.ent.p1);
          const dStartStart = dist(e1.ent.p1, e2.ent.p1);
          const snapTo = dEndStart <= dStartStart ? e1.ent.p2 : e1.ent.p1;
          current[e2.idx] = { ...e2.ent, p1: { ...snapTo } };
        }
      } else if (c.type === 'tangent' && c.entityIds.length >= 2) {
        const cEntry = map.get(c.entityIds[0]);
        const lEntry = map.get(c.entityIds[1]);
        const circle =
          cEntry?.ent.type === 'circle' || cEntry?.ent.type === 'arc'
            ? cEntry.ent
            : lEntry?.ent.type === 'circle' || lEntry?.ent.type === 'arc'
              ? lEntry.ent
              : null;
        const line =
          lEntry?.ent.type === 'line'
            ? lEntry
            : cEntry?.ent.type === 'line'
              ? cEntry
              : null;
        if (circle && line && !fixedIds.has(line.ent.id)) {
          const ln = line.ent as LineEntity;
          const dir = normalize(sub(ln.p2, ln.p1));
          const nrm = { x: -dir.y, y: dir.x };
          const signedDist = (ln.p1.x - circle.center.x) * nrm.x + (ln.p1.y - circle.center.y) * nrm.y;
          const sign = signedDist >= 0 ? 1 : -1;
          const shift = scaleVec(nrm, sign * circle.radius - signedDist);
          current[line.idx] = { ...ln, p1: add(ln.p1, shift), p2: add(ln.p2, shift) };
        }
      } else if (c.type === 'symmetric' && c.entityIds.length >= 2) {
        const e1 = map.get(c.entityIds[0]);
        const e2 = map.get(c.entityIds[1]);
        if (e1 && e2 && !fixedIds.has(e2.ent.id)) {
          const c1 = getEntityCenter(e1.ent);
          const c2 = getEntityCenter(e2.ent);
          if (c1 && c2) {
            current[e2.idx] = shiftEntity(e2.ent, { x: -c1.x - c2.x, y: c1.y - c2.y });
          }
        }
      }
    }
  }
  return current;
}

export function applyDimensionalConstraints(
  entities: CadEntity[],
  dimConstraints: DimensionalConstraint[],
  parameters: DrawingParameter[]
): { entities: CadEntity[]; dimConstraints: DimensionalConstraint[] } {
  if (!dimConstraints.length) return { entities, dimConstraints };
  const vars = buildParameterVariableMap(parameters);
  let nextEntities = [...entities];
  const nextDims = dimConstraints.map((dc) => {
    if (!dc.active) return dc;
    const res = evaluateParameterExpression(dc.expression, vars);
    const targetVal = res.ok ? res.value : dc.value;
    if (targetVal <= 0) return dc;

    const targetId = dc.entityIds[0];
    const idx = nextEntities.findIndex((e) => e.id === targetId);
    if (idx < 0) return { ...dc, value: targetVal };
    const ent = nextEntities[idx];

    if ((dc.type === 'dclinear' || dc.type === 'dcaligned') && ent.type === 'line') {
      const dir = normalize(sub(ent.p2, ent.p1));
      nextEntities[idx] = {
        ...ent,
        p2: add(ent.p1, scaleVec(dir, targetVal)),
      };
    } else if (dc.type === 'dcradius' && (ent.type === 'circle' || ent.type === 'arc')) {
      nextEntities[idx] = { ...ent, radius: Math.max(0.01, targetVal) };
    } else if (dc.type === 'dcangular' && ent.type === 'line') {
      const len = Math.max(1e-3, dist(ent.p1, ent.p2));
      nextEntities[idx] = {
        ...ent,
        p2: polarPoint(ent.p1, len, (targetVal * Math.PI) / 180),
      };
    }
    return { ...dc, value: targetVal };
  });

  return { entities: nextEntities, dimConstraints: nextDims };
}

export function applyParametersAndConstraintsToDoc(doc: DrawingDocument): DrawingDocument {
  const params = recomputeDrawingParameters(doc.drawingParameters || []);
  const dimStep = applyDimensionalConstraints(
    doc.entities,
    doc.dimensionalConstraints || [],
    params
  );
  const solvedEnts = solveGeometricConstraints(
    dimStep.entities,
    doc.geometricConstraints || []
  );
  return {
    ...doc,
    drawingParameters: params,
    dimensionalConstraints: dimStep.dimConstraints,
    entities: solvedEnts,
  };
}

export function addGeometricConstraintToDoc(
  doc: DrawingDocument,
  type: GeometricConstraintType,
  entityIds: string[]
): { ok: boolean; doc: DrawingDocument; message: string } {
  const minCount =
    type === 'fix' || type === 'horizontal' || type === 'vertical' ? 1 : 2;
  if (entityIds.length < minCount) {
    return {
      ok: false,
      doc,
      message: `${type.toUpperCase()} constraint requires at least ${minCount} selected object(s).`,
    };
  }
  const created: GeometricConstraint = {
    id: createId('gc'),
    type,
    entityIds: entityIds.slice(0, minCount === 1 ? 4 : 4),
    active: true,
    createdAt: new Date().toISOString(),
  };
  const updated = applyParametersAndConstraintsToDoc({
    ...doc,
    geometricConstraints: [...(doc.geometricConstraints || []), created],
  });
  return {
    ok: true,
    doc: updated,
    message: `Applied ${type.toUpperCase()} constraint to ${created.entityIds.length} object(s).`,
  };
}

export function autoConstrainEntitiesInDoc(
  doc: DrawingDocument,
  entityIds: string[]
): { ok: boolean; doc: DrawingDocument; addedCount: number } {
  const pool =
    entityIds.length > 0
      ? doc.entities.filter((e) => entityIds.includes(e.id))
      : doc.entities;
  const added: GeometricConstraint[] = [];
  const tolAngle = 0.035; // ~2 degrees

  const lines = pool.filter((e): e is LineEntity => e.type === 'line');
  for (const l of lines) {
    const dx = l.p2.x - l.p1.x;
    const dy = l.p2.y - l.p1.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-3) continue;
    if (Math.abs(dy / len) < tolAngle) {
      added.push({ id: createId('gc'), type: 'horizontal', entityIds: [l.id], active: true });
    } else if (Math.abs(dx / len) < tolAngle) {
      added.push({ id: createId('gc'), type: 'vertical', entityIds: [l.id], active: true });
    }
  }

  const circles = pool.filter((e): e is CircleEntity | ArcEntity => e.type === 'circle' || e.type === 'arc');
  for (let i = 0; i < circles.length; i++) {
    for (let j = i + 1; j < circles.length; j++) {
      if (dist(circles[i].center, circles[j].center) < 1e-2) {
        added.push({
          id: createId('gc'),
          type: 'concentric',
          entityIds: [circles[i].id, circles[j].id],
          active: true,
        });
      }
      if (Math.abs(circles[i].radius - circles[j].radius) < 1e-2) {
        added.push({
          id: createId('gc'),
          type: 'equal',
          entityIds: [circles[i].id, circles[j].id],
          active: true,
        });
      }
    }
  }

  if (added.length === 0) return { ok: false, doc, addedCount: 0 };
  const nextDoc = applyParametersAndConstraintsToDoc({
    ...doc,
    geometricConstraints: [...(doc.geometricConstraints || []), ...added],
  });
  return { ok: true, doc: nextDoc, addedCount: added.length };
}

export function addDimensionalConstraintToDoc(
  doc: DrawingDocument,
  type: DimensionalConstraintType,
  entityId: string,
  expressionInput?: string
): { ok: boolean; doc: DrawingDocument; paramName: string; value: number } {
  const ent = doc.entities.find((e) => e.id === entityId);
  if (!ent) return { ok: false, doc, paramName: '', value: 0 };

  const existingParams = doc.drawingParameters || [];
  const nextIdx = (doc.dimensionalConstraints?.length || 0) + 1;
  const prefix = type === 'dcradius' ? 'r' : type === 'dcangular' ? 'a' : 'd';
  const paramName = `${prefix}${nextIdx}`;

  let currentVal = 100;
  if (ent.type === 'line') {
    currentVal =
      type === 'dcangular'
        ? Number((((Math.atan2(ent.p2.y - ent.p1.y, ent.p2.x - ent.p1.x) * 180) / Math.PI + 360) % 360).toFixed(2))
        : Number(dist(ent.p1, ent.p2).toFixed(3));
  } else if (ent.type === 'circle' || ent.type === 'arc') {
    currentVal = Number(ent.radius.toFixed(3));
  }

  const expr = expressionInput?.trim() || String(currentVal);
  const vars = buildParameterVariableMap(existingParams);
  const evalRes = evaluateParameterExpression(expr, vars);
  const val = evalRes.ok ? evalRes.value : currentVal;

  const newParam: DrawingParameter = {
    id: createId('param'),
    name: paramName,
    expression: expr,
    value: val,
    comment: `${type.toUpperCase()} on ${ent.type}`,
  };
  const newDc: DimensionalConstraint = {
    id: createId('dc'),
    type,
    name: paramName,
    expression: paramName,
    value: val,
    entityIds: [ent.id],
    active: true,
  };

  const nextDoc = applyParametersAndConstraintsToDoc({
    ...doc,
    drawingParameters: [...existingParams, newParam],
    dimensionalConstraints: [...(doc.dimensionalConstraints || []), newDc],
  });
  return { ok: true, doc: nextDoc, paramName, value: val };
}
