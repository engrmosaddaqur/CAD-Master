import type { DrawingDocument } from './types';
import { describeEntityDelta, type DeltaUndoStack } from './deltaHistory';

export interface HistoryTimelineEntry {
  steps: number;
  label: string;
  entityCount: number;
  delta: number;
  source: 'snapshot' | 'delta';
  timestamp?: string;
}

export interface UnifiedHistoryTimeline {
  mode: 'snapshot' | 'delta';
  currentEntityCount: number;
  undoCount: number;
  redoCount: number;
  undo: HistoryTimelineEntry[];
  redo: HistoryTimelineEntry[];
}

export interface SnapshotJumpResult {
  targetDoc: DrawingDocument;
  nextUndo: DrawingDocument[];
  nextRedo: DrawingDocument[];
  jumpedSteps: number;
}

/**
 * Pure helper to jump multiple steps across snapshot-based undo/redo stacks
 * while preserving exact stack ordering (next immediate redo always at top).
 */
export function jumpSnapshotHistory(
  curr: DrawingDocument,
  undoStack: readonly DrawingDocument[],
  redoStack: readonly DrawingDocument[],
  direction: 'undo' | 'redo',
  steps: number
): SnapshotJumpResult | null {
  if (steps <= 0) return null;
  if (direction === 'undo') {
    const clamped = Math.min(steps, undoStack.length);
    if (clamped === 0) return null;
    const targetIdx = undoStack.length - clamped;
    const targetDoc = undoStack[targetIdx];
    const nextUndo = undoStack.slice(0, targetIdx);
    const movedToRedo = [curr, ...undoStack.slice(targetIdx + 1).reverse()];
    const nextRedo = [...redoStack, ...movedToRedo];
    return { targetDoc, nextUndo, nextRedo, jumpedSteps: clamped };
  }

  const clamped = Math.min(steps, redoStack.length);
  if (clamped === 0) return null;
  const targetIdx = redoStack.length - clamped;
  const targetDoc = redoStack[targetIdx];
  const nextRedo = redoStack.slice(0, targetIdx);
  const movedToUndo = [curr, ...redoStack.slice(targetIdx + 1).reverse()];
  const nextUndo = [...undoStack, ...movedToUndo];
  return { targetDoc, nextUndo, nextRedo, jumpedSteps: clamped };
}

/**
 * Builds a unified timeline view for both standard snapshot stacks (<2k entities)
 * and compact DeltaUndoStack histories (>=2k entities).
 */
export function buildUnifiedHistoryTimeline(
  currentEntityCount: number,
  undoStack: readonly DrawingDocument[],
  redoStack: readonly DrawingDocument[],
  deltaStack?: DeltaUndoStack | null,
  maxItems = 12
): UnifiedHistoryTimeline {
  const deltaStats = deltaStack?.getStats();
  const useDelta =
    Boolean(deltaStack && deltaStats && (deltaStats.undoDepth > 0 || deltaStats.redoDepth > 0)) &&
    currentEntityCount >= 2000;

  if (useDelta && deltaStack && deltaStats) {
    const dt = deltaStack.getTimeline(currentEntityCount, maxItems);
    return {
      mode: 'delta',
      currentEntityCount,
      undoCount: deltaStats.undoDepth,
      redoCount: deltaStats.redoDepth,
      undo: dt.undo.map((e) => ({
        steps: e.steps,
        label: e.label,
        entityCount: e.entityCount,
        delta: e.delta,
        source: 'delta',
        timestamp: e.timestamp,
      })),
      redo: dt.redo.map((e) => ({
        steps: e.steps,
        label: e.label,
        entityCount: e.entityCount,
        delta: e.delta,
        source: 'delta',
        timestamp: e.timestamp,
      })),
    };
  }

  const undo: HistoryTimelineEntry[] = [];
  for (let i = undoStack.length - 1; i >= 0 && undo.length < maxItems; i--) {
    const cnt = undoStack[i].entities.length;
    const nextCnt = i === undoStack.length - 1 ? currentEntityCount : undoStack[i + 1].entities.length;
    const diff = nextCnt - cnt;
    const added = diff > 0 ? diff : 0;
    const removed = diff < 0 ? Math.abs(diff) : 0;
    const label =
      diff === 0
        ? `Snapshot -${undoStack.length - i}`
        : describeEntityDelta(added, removed, 0);
    undo.push({
      steps: undoStack.length - i,
      label,
      entityCount: cnt,
      delta: diff,
      source: 'snapshot',
    });
  }

  const redo: HistoryTimelineEntry[] = [];
  for (let i = redoStack.length - 1; i >= 0 && redo.length < maxItems; i--) {
    const cnt = redoStack[i].entities.length;
    const prevCnt = i === redoStack.length - 1 ? currentEntityCount : redoStack[i + 1].entities.length;
    const diff = cnt - prevCnt;
    const added = diff > 0 ? diff : 0;
    const removed = diff < 0 ? Math.abs(diff) : 0;
    const label =
      diff === 0
        ? `Redo +${redoStack.length - i}`
        : describeEntityDelta(added, removed, 0);
    redo.push({
      steps: redoStack.length - i,
      label,
      entityCount: cnt,
      delta: diff,
      source: 'snapshot',
    });
  }

  return {
    mode: 'snapshot',
    currentEntityCount,
    undoCount: undoStack.length,
    redoCount: redoStack.length,
    undo,
    redo,
  };
}
