import type { CadEntity, DrawingDocument } from './types';

export interface EntityDelta {
  added: CadEntity[];
  removed: CadEntity[];
  modified: Array<{ id: string; before: CadEntity; after: CadEntity }>;
  timestamp: string;
  label?: string;
}

/**
 * Computes a compact entity-level diff between two DrawingDocument snapshots.
 * Unchanged entities are NEVER duplicated in memory.
 */
export function computeDocumentDelta(
  prevDoc: DrawingDocument,
  nextDoc: DrawingDocument,
  label?: string
): EntityDelta | null {
  const prevMap = new Map<string, CadEntity>();
  for (const e of prevDoc.entities) prevMap.set(e.id, e);

  const nextMap = new Map<string, CadEntity>();
  for (const e of nextDoc.entities) nextMap.set(e.id, e);

  const added: CadEntity[] = [];
  const removed: CadEntity[] = [];
  const modified: Array<{ id: string; before: CadEntity; after: CadEntity }> = [];

  for (const [id, nextEnt] of nextMap) {
    const prevEnt = prevMap.get(id);
    if (!prevEnt) {
      added.push(nextEnt);
    } else if (prevEnt !== nextEnt) {
      // Fast structural compare only for changed references
      if (JSON.stringify(prevEnt) !== JSON.stringify(nextEnt)) {
        modified.push({ id, before: prevEnt, after: nextEnt });
      }
    }
  }

  for (const [id, prevEnt] of prevMap) {
    if (!nextMap.has(id)) {
      removed.push(prevEnt);
    }
  }

  if (added.length === 0 && removed.length === 0 && modified.length === 0) {
    return null;
  }

  return {
    added,
    removed,
    modified,
    timestamp: new Date().toISOString(),
    label,
  };
}

/**
 * Applies a delta either forward (redo) or backward (undo) to a DrawingDocument.
 */
export function applyDocumentDelta(
  doc: DrawingDocument,
  delta: EntityDelta,
  direction: 'undo' | 'redo'
): DrawingDocument {
  const map = new Map<string, CadEntity>();
  for (const e of doc.entities) map.set(e.id, e);

  if (direction === 'undo') {
    for (const e of delta.added) map.delete(e.id);
    for (const e of delta.removed) map.set(e.id, e);
    for (const m of delta.modified) map.set(m.id, m.before);
  } else {
    for (const e of delta.removed) map.delete(e.id);
    for (const e of delta.added) map.set(e.id, e);
    for (const m of delta.modified) map.set(m.id, m.after);
  }

  return {
    ...doc,
    entities: Array.from(map.values()),
  };
}

export class DeltaUndoStack {
  private undoList: EntityDelta[] = [];
  private redoList: EntityDelta[] = [];
  private readonly maxDepth: number;

  constructor(maxDepth = 150) {
    this.maxDepth = maxDepth;
  }

  record(prevDoc: DrawingDocument, nextDoc: DrawingDocument, label?: string): boolean {
    const delta = computeDocumentDelta(prevDoc, nextDoc, label);
    if (!delta) return false;
    this.undoList.push(delta);
    if (this.undoList.length > this.maxDepth) {
      this.undoList.shift();
    }
    this.redoList = [];
    return true;
  }

  undo(currentDoc: DrawingDocument): DrawingDocument | null {
    const delta = this.undoList.pop();
    if (!delta) return null;
    this.redoList.push(delta);
    return applyDocumentDelta(currentDoc, delta, 'undo');
  }

  redo(currentDoc: DrawingDocument): DrawingDocument | null {
    const delta = this.redoList.pop();
    if (!delta) return null;
    this.undoList.push(delta);
    return applyDocumentDelta(currentDoc, delta, 'redo');
  }

  clear(): void {
    this.undoList = [];
    this.redoList = [];
  }

  getStats() {
    const touchedEntities = this.undoList.reduce(
      (sum, d) => sum + d.added.length + d.removed.length + d.modified.length * 2,
      0
    );
    return {
      undoDepth: this.undoList.length,
      redoDepth: this.redoList.length,
      storedEntityPatches: touchedEntities,
    };
  }
}
