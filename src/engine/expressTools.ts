import { createId, getEntityBBox } from './math';
import type {
  BlockRefEntity,
  CadEntity,
  CircleEntity,
  DrawingDocument,
  MTextEntity,
  PolylineEntity,
  TextEntity,
} from './types';

export type TextCaseMode = 'upper' | 'lower' | 'sentence' | 'title' | 'toggle';
export type TextEnclosureShape = 'circle' | 'rectangle' | 'slot';

export function transformTextCase(input: string, mode: TextCaseMode): string {
  if (!input) return input;
  switch (mode) {
    case 'upper':
      return input.toUpperCase();
    case 'lower':
      return input.toLowerCase();
    case 'sentence': {
      const lower = input.toLowerCase();
      return lower.replace(/(^\s*[a-z]|[.!?]\s+[a-z])/g, (m) => m.toUpperCase());
    }
    case 'title':
      return input
        .toLowerCase()
        .replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
    case 'toggle':
      return input
        .split('')
        .map((ch) =>
          ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase()
        )
        .join('');
    default:
      return input;
  }
}

export function changeTextCaseInDocument(
  doc: DrawingDocument,
  targetIds: ReadonlySet<string>,
  mode: TextCaseMode
): { doc: DrawingDocument; changedCount: number } {
  const applyAll = targetIds.size === 0;
  let changedCount = 0;
  const entities = doc.entities.map((ent) => {
    if (!applyAll && !targetIds.has(ent.id)) return ent;
    if (ent.type === 'text') {
      const nextText = transformTextCase(ent.text, mode);
      if (nextText !== ent.text) {
        changedCount++;
        return { ...ent, text: nextText };
      }
    } else if (ent.type === 'dimension' && ent.overrideText) {
      const nextText = transformTextCase(ent.overrideText, mode);
      if (nextText !== ent.overrideText) {
        changedCount++;
        return { ...ent, overrideText: nextText };
      }
    }
    return ent;
  });
  return { doc: changedCount > 0 ? { ...doc, entities } : doc, changedCount };
}

export function justifyTextEntities(
  doc: DrawingDocument,
  targetIds: ReadonlySet<string>,
  align: 'left' | 'center' | 'right'
): { doc: DrawingDocument; changedCount: number } {
  const applyAll = targetIds.size === 0;
  let changedCount = 0;
  const entities = doc.entities.map((ent) => {
    if (!applyAll && !targetIds.has(ent.id)) return ent;
    if (ent.type === 'text' && ent.align !== align) {
      changedCount++;
      return { ...ent, align };
    }
    return ent;
  });
  return { doc: changedCount > 0 ? { ...doc, entities } : doc, changedCount };
}

export function orientTextEntities(
  doc: DrawingDocument,
  targetIds: ReadonlySet<string>,
  opts: { mode: 'readable' | 'angle'; angleDeg?: number }
): { doc: DrawingDocument; changedCount: number } {
  const applyAll = targetIds.size === 0;
  let changedCount = 0;
  const entities = doc.entities.map((ent) => {
    if (!applyAll && !targetIds.has(ent.id)) return ent;
    if (ent.type !== 'text') return ent;
    let nextRot = ent.rotation;
    if (opts.mode === 'angle') {
      nextRot = ((opts.angleDeg ?? 0) % 360 + 360) % 360;
    } else {
      const norm = ((ent.rotation % 360) + 360) % 360;
      if (norm > 90 && norm <= 270) {
        nextRot = (norm + 180) % 360;
      }
    }
    if (nextRot !== ent.rotation) {
      changedCount++;
      return { ...ent, rotation: nextRot };
    }
    return ent;
  });
  return { doc: changedCount > 0 ? { ...doc, entities } : doc, changedCount };
}

export function convertTextsToMText(
  doc: DrawingDocument,
  targetIds: ReadonlySet<string>
): { doc: DrawingDocument; mergedCount: number; newId?: string } {
  const selectedTexts = doc.entities.filter(
    (e): e is TextEntity => e.type === 'text' && targetIds.has(e.id)
  );
  if (selectedTexts.length === 0) {
    return { doc, mergedCount: 0 };
  }
  const sorted = [...selectedTexts].sort((a, b) => b.position.y - a.position.y || a.position.x - b.position.x);
  const first = sorted[0];
  const combined = sorted.map((t) => t.text).join('\n');
  const mergedId = createId('mtext');
  const merged: MTextEntity = {
    id: mergedId,
    type: 'mtext',
    layerId: first.layerId,
    color: first.color,
    linetype: first.linetype,
    lineweight: first.lineweight,
    transparency: first.transparency,
    position: { ...first.position },
    text: combined,
    height: first.height,
    width: Math.max(...sorted.map((t) => Math.max(t.height * 4, t.text.length * t.height * 0.65))),
    rotation: first.rotation,
    align: first.align,
    verticalAlign: first.verticalAlign,
    justify: first.justify,
    widthFactor: first.widthFactor,
    obliqueAngle: first.obliqueAngle,
    styleId: first.styleId,
  };
  const removed = new Set(sorted.map((t) => t.id));
  const entities = [...doc.entities.filter((e) => !removed.has(e.id)), merged];
  return { doc: { ...doc, entities }, mergedCount: sorted.length, newId: mergedId };
}

export function fitTextEntitiesWidth(
  doc: DrawingDocument,
  targetIds: ReadonlySet<string>,
  targetHeight: number
): { doc: DrawingDocument; changedCount: number } {
  const safeH = Math.max(1, targetHeight);
  const applyAll = targetIds.size === 0;
  let changedCount = 0;
  const entities = doc.entities.map((ent) => {
    if (!applyAll && !targetIds.has(ent.id)) return ent;
    if (ent.type === 'text') {
      changedCount++;
      return { ...ent, height: safeH };
    }
    return ent;
  });
  return { doc: changedCount > 0 ? { ...doc, entities } : doc, changedCount };
}

export function maskTextEntities(
  doc: DrawingDocument,
  targetIds: ReadonlySet<string>,
  paddingRatio = 0.25
): { doc: DrawingDocument; maskedCount: number } {
  const applyAll = targetIds.size === 0;
  const textEnts = doc.entities.filter(
    (e): e is TextEntity => e.type === 'text' && (applyAll || targetIds.has(e.id))
  );
  if (textEnts.length === 0) return { doc, maskedCount: 0 };

  const newMasks: PolylineEntity[] = [];
  for (const t of textEnts) {
    const bb = getEntityBBox(t, doc.blocks);
    if (!bb) continue;
    const pad = Math.max(2, t.height * paddingRatio);
    newMasks.push({
      id: createId(`tmask_${t.id}`),
      type: 'polyline',
      layerId: t.layerId,
      color: t.color,
      linetype: t.linetype,
      lineweight: t.lineweight,
      transparency: 0,
      points: [
        { x: bb.minX - pad, y: bb.minY - pad },
        { x: bb.maxX + pad, y: bb.minY - pad },
        { x: bb.maxX + pad, y: bb.maxY + pad },
        { x: bb.minX - pad, y: bb.maxY + pad },
      ],
      closed: true,
      wipeout: true,
    });
  }
  // Place wipeouts immediately before entities so masked text draws cleanly above them.
  return {
    doc: { ...doc, entities: [...newMasks, ...doc.entities] },
    maskedCount: newMasks.length,
  };
}

export function unmaskTextEntities(
  doc: DrawingDocument,
  targetIds: ReadonlySet<string>
): { doc: DrawingDocument; removedCount: number } {
  const removeAll = targetIds.size === 0;
  let removedCount = 0;
  const entities = doc.entities.filter((e) => {
    if (e.type !== 'polyline' || !e.wipeout || !e.id.startsWith('tmask_')) return true;
    if (removeAll) {
      removedCount++;
      return false;
    }
    for (const tid of targetIds) {
      if (e.id.startsWith(`tmask_${tid}`)) {
        removedCount++;
        return false;
      }
    }
    return true;
  });
  return { doc: removedCount > 0 ? { ...doc, entities } : doc, removedCount };
}

export function encloseTextEntities(
  doc: DrawingDocument,
  targetIds: ReadonlySet<string>,
  shape: TextEnclosureShape,
  paddingRatio = 0.35
): { doc: DrawingDocument; createdCount: number } {
  const applyAll = targetIds.size === 0;
  const textEnts = doc.entities.filter(
    (e): e is TextEntity => e.type === 'text' && (applyAll || targetIds.has(e.id))
  );
  if (textEnts.length === 0) return { doc, createdCount: 0 };

  const created: CadEntity[] = [];
  for (const t of textEnts) {
    const bb = getEntityBBox(t, doc.blocks);
    if (!bb) continue;
    const pad = Math.max(2, t.height * paddingRatio);
    const cx = (bb.minX + bb.maxX) / 2;
    const cy = (bb.minY + bb.maxY) / 2;
    const w = bb.maxX - bb.minX + pad * 2;
    const h = bb.maxY - bb.minY + pad * 2;

    if (shape === 'circle') {
      const ent: CircleEntity = {
        id: createId('tcir'),
        type: 'circle',
        layerId: t.layerId,
        color: t.color,
        linetype: t.linetype,
        lineweight: t.lineweight,
        transparency: t.transparency,
        center: { x: cx, y: cy },
        radius: Math.max(4, Math.hypot(w / 2, h / 2)),
      };
      created.push(ent);
    } else if (shape === 'slot') {
      const r = h / 2;
      const straightHalf = Math.max(0, w / 2 - r);
      const pts: Array<{ x: number; y: number }> = [];
      const steps = 8;
      for (let i = 0; i <= steps; i++) {
        const a = -Math.PI / 2 + (Math.PI * i) / steps;
        pts.push({ x: cx + straightHalf + Math.cos(a) * r, y: cy + Math.sin(a) * r });
      }
      for (let i = 0; i <= steps; i++) {
        const a = Math.PI / 2 + (Math.PI * i) / steps;
        pts.push({ x: cx - straightHalf + Math.cos(a) * r, y: cy + Math.sin(a) * r });
      }
      const ent: PolylineEntity = {
        id: createId('tslot'),
        type: 'polyline',
        layerId: t.layerId,
        color: t.color,
        linetype: t.linetype,
        lineweight: t.lineweight,
        transparency: t.transparency,
        points: pts,
        closed: true,
      };
      created.push(ent);
    } else {
      const ent: PolylineEntity = {
        id: createId('trect'),
        type: 'polyline',
        layerId: t.layerId,
        color: t.color,
        linetype: t.linetype,
        lineweight: t.lineweight,
        transparency: t.transparency,
        points: [
          { x: bb.minX - pad, y: bb.minY - pad },
          { x: bb.maxX + pad, y: bb.minY - pad },
          { x: bb.maxX + pad, y: bb.maxY + pad },
          { x: bb.minX - pad, y: bb.maxY + pad },
        ],
        closed: true,
      };
      created.push(ent);
    }
  }
  return {
    doc: { ...doc, entities: [...doc.entities, ...created] },
    createdCount: created.length,
  };
}

export function exportAttributesToTsv(
  doc: DrawingDocument,
  targetIds: ReadonlySet<string>
): { tsv: string; rowCount: number } {
  const applyAll = targetIds.size === 0;
  const refs = doc.entities.filter(
    (e): e is BlockRefEntity => e.type === 'blockref' && (applyAll || targetIds.has(e.id))
  );
  const tagSet = new Set<string>();
  for (const r of refs) {
    Object.keys(r.attributes || {}).forEach((k) => tagSet.add(k));
    const def = doc.blocks[r.blockName];
    for (const ad of def?.attributes || []) tagSet.add(ad.tag);
  }
  const tags = Array.from(tagSet);
  const header = ['HANDLE', 'BLOCKNAME', ...tags].join('\t');
  const rows = refs.map((r) => {
    const vals = tags.map((tag) => {
      const def = doc.blocks[r.blockName]?.attributes?.find((a) => a.tag === tag);
      return (r.attributes?.[tag] ?? def?.defaultValue ?? '').replace(/[\t\r\n]+/g, ' ');
    });
    return [r.id, r.blockName, ...vals].join('\t');
  });
  return {
    tsv: [header, ...rows].join('\n'),
    rowCount: rows.length,
  };
}

export function importAttributesFromTsv(
  doc: DrawingDocument,
  tsvContent: string
): { doc: DrawingDocument; updatedCount: number } {
  const lines = tsvContent
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l) => l.length > 0);
  if (lines.length < 2) return { doc, updatedCount: 0 };

  const headers = lines[0].split('\t').map((h) => h.trim());
  const handleIdx = headers.findIndex((h) => h.toUpperCase() === 'HANDLE');
  const blkIdx = headers.findIndex((h) => h.toUpperCase() === 'BLOCKNAME');
  if (handleIdx < 0) return { doc, updatedCount: 0 };

  const byHandle = new Map<string, Record<string, string>>();
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split('\t');
    const handle = (cols[handleIdx] || '').trim();
    if (!handle) continue;
    const attrs: Record<string, string> = {};
    headers.forEach((h, idx) => {
      if (idx === handleIdx || idx === blkIdx) return;
      if (cols[idx] !== undefined) attrs[h] = cols[idx];
    });
    byHandle.set(handle, attrs);
  }

  let updatedCount = 0;
  const entities = doc.entities.map((e) => {
    if (e.type !== 'blockref') return e;
    const patch = byHandle.get(e.id);
    if (!patch) return e;
    updatedCount++;
    return {
      ...e,
      attributes: { ...(e.attributes || {}), ...patch },
    };
  });
  return { doc: updatedCount > 0 ? { ...doc, entities } : doc, updatedCount };
}

export function replaceBlockInDocument(
  doc: DrawingDocument,
  sourceBlockName: string,
  targetBlockName: string
): { doc: DrawingDocument; replacedCount: number } {
  if (!sourceBlockName || !targetBlockName || sourceBlockName === targetBlockName) {
    return { doc, replacedCount: 0 };
  }
  if (!doc.blocks[targetBlockName]) {
    return { doc, replacedCount: 0 };
  }
  let replacedCount = 0;
  const entities = doc.entities.map((e) => {
    if (e.type === 'blockref' && e.blockName === sourceBlockName) {
      replacedCount++;
      return { ...e, blockName: targetBlockName };
    }
    return e;
  });
  return { doc: replacedCount > 0 ? { ...doc, entities } : doc, replacedCount };
}

export function listBlockOrXrefProperties(
  doc: DrawingDocument,
  targetIds: ReadonlySet<string>
): Array<{
  id: string;
  blockName: string;
  layerName: string;
  nestedCount: number;
  attributes: Array<{ tag: string; value: string }>;
  scale: string;
  rotation: number;
}> {
  const applyAll = targetIds.size === 0;
  const layerMap = new Map(doc.layers.map((l) => [l.id, l.name]));
  return doc.entities
    .filter((e): e is BlockRefEntity => e.type === 'blockref' && (applyAll || targetIds.has(e.id)))
    .map((ref) => {
      const def = doc.blocks[ref.blockName];
      const attrEntries = Object.entries(ref.attributes || {}).map(([tag, value]) => ({ tag, value }));
      return {
        id: ref.id,
        blockName: ref.blockName,
        layerName: layerMap.get(ref.layerId) || ref.layerId,
        nestedCount: def?.entities.length || 0,
        attributes: attrEntries,
        scale: `${ref.scaleX.toFixed(2)} x ${ref.scaleY.toFixed(2)}`,
        rotation: ref.rotation,
      };
    });
}

export function getSelectionBySeed(
  doc: DrawingDocument,
  seedIds: ReadonlySet<string>
): Set<string> {
  if (seedIds.size === 0) return new Set();
  const seedKeys = new Set<string>();
  for (const e of doc.entities) {
    if (seedIds.has(e.id)) {
      seedKeys.add(`${e.layerId}::${e.type}`);
    }
  }
  const result = new Set<string>();
  for (const e of doc.entities) {
    if (seedKeys.has(`${e.layerId}::${e.type}`)) {
      result.add(e.id);
    }
  }
  return result;
}

export function fastSelectConnected(
  doc: DrawingDocument,
  seedIds: ReadonlySet<string>,
  tolerance = 5
): Set<string> {
  if (seedIds.size === 0) return new Set();
  const boxes = new Map<string, { minX: number; minY: number; maxX: number; maxY: number }>();
  for (const e of doc.entities) {
    const bb = getEntityBBox(e, doc.blocks);
    if (bb) boxes.set(e.id, bb);
  }
  const visited = new Set<string>(seedIds);
  const queue = Array.from(seedIds);
  while (queue.length > 0) {
    const curId = queue.shift()!;
    const a = boxes.get(curId);
    if (!a) continue;
    for (const [otherId, b] of boxes.entries()) {
      if (visited.has(otherId)) continue;
      const overlaps =
        a.minX - tolerance <= b.maxX &&
        a.maxX + tolerance >= b.minX &&
        a.minY - tolerance <= b.maxY &&
        a.maxY + tolerance >= b.minY;
      if (overlaps) {
        visited.add(otherId);
        queue.push(otherId);
      }
    }
  }
  return visited;
}

export function resetDimTextOverrides(
  doc: DrawingDocument,
  targetIds: ReadonlySet<string>
): { doc: DrawingDocument; resetCount: number } {
  const applyAll = targetIds.size === 0;
  let resetCount = 0;
  const entities = doc.entities.map((e) => {
    if (e.type !== 'dimension') return e;
    if (!applyAll && !targetIds.has(e.id)) return e;
    if (e.overrideText !== undefined && e.overrideText !== '') {
      resetCount++;
      const next = { ...e };
      delete next.overrideText;
      return next;
    }
    return e;
  });
  return { doc: resetCount > 0 ? { ...doc, entities } : doc, resetCount };
}

export function synchronizeLayoutViewports(
  doc: DrawingDocument
): { doc: DrawingDocument; syncedCount: number } {
  const activeLayout = doc.layouts.find((l) => l.id === doc.activeLayoutId);
  if (!activeLayout || activeLayout.isModel || activeLayout.viewports.length < 2) {
    return { doc, syncedCount: 0 };
  }
  const master = activeLayout.viewports[0];
  let syncedCount = 0;
  const layouts = doc.layouts.map((l) => {
    if (l.id !== activeLayout.id) return l;
    return {
      ...l,
      viewports: l.viewports.map((vp, idx) => {
        if (idx === 0 || vp.locked) return vp;
        syncedCount++;
        return { ...vp, modelScale: master.modelScale };
      }),
    };
  });
  return { doc: syncedCount > 0 ? { ...doc, layouts } : doc, syncedCount };
}

export function mergePaperLayoutsIntoActive(
  doc: DrawingDocument
): { doc: DrawingDocument; mergedLayouts: number; copiedViewports: number } {
  const active = doc.layouts.find((l) => l.id === doc.activeLayoutId);
  if (!active || active.isModel) {
    return { doc, mergedLayouts: 0, copiedViewports: 0 };
  }
  const others = doc.layouts.filter((l) => !l.isModel && l.id !== active.id);
  if (others.length === 0) return { doc, mergedLayouts: 0, copiedViewports: 0 };

  const extraVps = others.flatMap((l) =>
    l.viewports.map((vp) => ({ ...vp, id: createId('vp_mrg') }))
  );
  const layouts = doc.layouts
    .filter((l) => l.isModel || l.id === active.id)
    .map((l) =>
      l.id === active.id
        ? { ...l, viewports: [...l.viewports, ...extraVps] }
        : l
    );
  return {
    doc: { ...doc, layouts },
    mergedLayouts: others.length,
    copiedViewports: extraVps.length,
  };
}

export function exportDimStylesJson(doc: DrawingDocument): string {
  return JSON.stringify(
    {
      format: 'cadmaster_dimstyles_v1',
      activeDimStyleId: doc.activeDimStyleId,
      dimStyles: doc.dimStyles || [],
    },
    null,
    2
  );
}

export function exportDrawingPropsJson(doc: DrawingDocument): string {
  const typeCounts: Record<string, number> = {};
  for (const e of doc.entities) {
    typeCounts[e.type] = (typeCounts[e.type] || 0) + 1;
  }
  return JSON.stringify(
    {
      format: 'cadmaster_props_v1',
      metadata: doc.metadata,
      units: doc.settings.units,
      layerCount: doc.layers.length,
      blockCount: Object.keys(doc.blocks).length,
      layoutCount: doc.layouts.length,
      entityCount: doc.entities.length,
      typeCounts,
    },
    null,
    2
  );
}

export interface HyperlinkReportItem {
  id: string;
  type: CadEntity['type'];
  hyperlink: string;
  label: string;
}

export function collectDocumentHyperlinks(doc: DrawingDocument): HyperlinkReportItem[] {
  const out: HyperlinkReportItem[] = [];
  for (const e of doc.entities) {
    if (!e.hyperlink) continue;
    const label = e.type === 'text' ? e.text.slice(0, 48) : e.type === 'blockref' ? e.blockName : e.id;
    out.push({ id: e.id, type: e.type, hyperlink: e.hyperlink, label });
  }
  return out;
}

export function replaceDocumentHyperlinks(
  doc: DrawingDocument,
  findStr: string,
  replaceStr: string
): { doc: DrawingDocument; replacedCount: number } {
  const needle = findStr.trim();
  if (!needle) return { doc, replacedCount: 0 };
  let replacedCount = 0;
  const entities = doc.entities.map((e) => {
    if (!e.hyperlink || !e.hyperlink.includes(needle)) return e;
    replacedCount++;
    return { ...e, hyperlink: e.hyperlink.split(needle).join(replaceStr) };
  });
  return { doc: replacedCount > 0 ? { ...doc, entities } : doc, replacedCount };
}
