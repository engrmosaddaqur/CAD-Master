import type { CadEntity, DrawingDocument } from './types';

export interface DrawingDiffReport {
  added: CadEntity[];
  removed: CadEntity[];
  modified: Array<{ id: string; before: CadEntity; after: CadEntity }>;
  unchangedCount: number;
  summary: string;
}

/**
 * Compares two DrawingDocument revisions and classifies added, removed, and modified entities.
 */
export function compareDrawings(baseDoc: DrawingDocument, currentDoc: DrawingDocument): DrawingDiffReport {
  const baseMap = new Map<string, CadEntity>();
  for (const e of baseDoc.entities) baseMap.set(e.id, e);

  const curMap = new Map<string, CadEntity>();
  for (const e of currentDoc.entities) curMap.set(e.id, e);

  const added: CadEntity[] = [];
  const removed: CadEntity[] = [];
  const modified: Array<{ id: string; before: CadEntity; after: CadEntity }> = [];
  let unchangedCount = 0;

  for (const [id, curEnt] of curMap) {
    const baseEnt = baseMap.get(id);
    if (!baseEnt) {
      added.push(curEnt);
    } else if (JSON.stringify(baseEnt) !== JSON.stringify(curEnt)) {
      modified.push({ id, before: baseEnt, after: curEnt });
    } else {
      unchangedCount++;
    }
  }

  for (const [id, baseEnt] of baseMap) {
    if (!curMap.has(id)) {
      removed.push(baseEnt);
    }
  }

  return {
    added,
    removed,
    modified,
    unchangedCount,
    summary: `+${added.length} added · -${removed.length} removed · ~${modified.length} modified · ${unchangedCount} unchanged`,
  };
}

/**
 * Generates temporary color-coded overlay entities (green added, red removed, amber modified)
 * placed on a dedicated comparison layer.
 */
export function buildDiffOverlayEntities(report: DrawingDiffReport, layerId = 'DIFF-COMPARE'): CadEntity[] {
  const out: CadEntity[] = [];
  for (const e of report.added) {
    out.push({ ...e, id: `diff_add_${e.id}`, layerId, color: '#10b981', lineweight: 0.45 });
  }
  for (const e of report.removed) {
    out.push({ ...e, id: `diff_rem_${e.id}`, layerId, color: '#ef4444', lineweight: 0.45 });
  }
  for (const m of report.modified) {
    out.push({ ...m.after, id: `diff_mod_${m.id}`, layerId, color: '#f59e0b', lineweight: 0.45 });
  }
  return out;
}
