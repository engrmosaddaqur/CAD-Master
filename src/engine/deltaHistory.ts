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

export interface DeltaTimelineEntry {
  steps: number;
  label: string;
  entityCount: number;
  delta: number;
  timestamp: string;
}

export function describeEntityDelta(
  addedCount: number,
  removedCount: number,
  modifiedCount: number,
  explicitLabel?: string
): string {
  if (explicitLabel && explicitLabel.trim()) return explicitLabel.trim();
  const parts: string[] = [];
  if (addedCount > 0) parts.push(`+${addedCount} added`);
  if (removedCount > 0) parts.push(`-${removedCount} removed`);
  if (modifiedCount > 0) parts.push(`${modifiedCount} edited`);
  return parts.length > 0 ? parts.join(', ') : 'Edit';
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
    delta.label = describeEntityDelta(
      delta.added.length,
      delta.removed.length,
      delta.modified.length,
      label
    );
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

  jump(
    currentDoc: DrawingDocument,
    direction: 'undo' | 'redo',
    steps: number
  ): { doc: DrawingDocument; jumpedSteps: number } | null {
    if (steps <= 0) return null;
    let working = currentDoc;
    let count = 0;
    for (let i = 0; i < steps; i++) {
      const next = direction === 'undo' ? this.undo(working) : this.redo(working);
      if (!next) break;
      working = next;
      count += 1;
    }
    return count > 0 ? { doc: working, jumpedSteps: count } : null;
  }

  getTimeline(
    currentEntityCount: number,
    maxItems = 12
  ): { undo: DeltaTimelineEntry[]; redo: DeltaTimelineEntry[] } {
    const undo: DeltaTimelineEntry[] = [];
    let runningUndoCount = currentEntityCount;
    for (let i = this.undoList.length - 1; i >= 0 && undo.length < maxItems; i--) {
      const d = this.undoList[i];
      const netDelta = d.added.length - d.removed.length;
      const beforeCount = Math.max(0, runningUndoCount - netDelta);
      undo.push({
        steps: this.undoList.length - i,
        label: describeEntityDelta(d.added.length, d.removed.length, d.modified.length, d.label),
        entityCount: beforeCount,
        delta: netDelta,
        timestamp: d.timestamp,
      });
      runningUndoCount = beforeCount;
    }

    const redo: DeltaTimelineEntry[] = [];
    let runningRedoCount = currentEntityCount;
    for (let i = this.redoList.length - 1; i >= 0 && redo.length < maxItems; i--) {
      const d = this.redoList[i];
      const netDelta = d.added.length - d.removed.length;
      const afterCount = Math.max(0, runningRedoCount + netDelta);
      redo.push({
        steps: this.redoList.length - i,
        label: describeEntityDelta(d.added.length, d.removed.length, d.modified.length, d.label),
        entityCount: afterCount,
        delta: netDelta,
        timestamp: d.timestamp,
      });
      runningRedoCount = afterCount;
    }

    return { undo, redo };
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
