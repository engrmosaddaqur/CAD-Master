import { useEffect, useRef } from 'react';
import type { User } from 'firebase/auth';
import { upsertPresence } from '../engine/collabService';
import type { Point2D } from '../engine/types';

const DEFAULT_MIN_INTERVAL_MS = 2000;
const MIN_MOVE_THRESHOLD = 0.5;

/**
 * Throttles outgoing collaborator cursor & active-layer presence updates so
 * Firestore write quotas are respected while teammates still see live movement.
 */
export function useCollaboratorCursors(opts: {
  enabled: boolean;
  projectId: string;
  user: User | null;
  activeLayerId: string;
  cursorWorld: Point2D;
  minIntervalMs?: number;
}) {
  const {
    enabled,
    projectId,
    user,
    activeLayerId,
    cursorWorld,
    minIntervalMs = DEFAULT_MIN_INTERVAL_MS,
  } = opts;

  const lastSentRef = useRef<{ at: number; x: number; y: number; layerId: string } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!enabled || !projectId || !user) return;
    const prev = lastSentRef.current;
    const dx = prev ? Math.abs(cursorWorld.x - prev.x) : Infinity;
    const dy = prev ? Math.abs(cursorWorld.y - prev.y) : Infinity;
    const layerChanged = !prev || prev.layerId !== activeLayerId;

    // Skip no-op updates
    if (!layerChanged && dx < MIN_MOVE_THRESHOLD && dy < MIN_MOVE_THRESHOLD) return;

    const now = Date.now();
    const waitMs = prev ? Math.max(0, minIntervalMs - (now - prev.at)) : 0;

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      lastSentRef.current = {
        at: Date.now(),
        x: cursorWorld.x,
        y: cursorWorld.y,
        layerId: activeLayerId,
      };
      void upsertPresence(projectId, user, {
        activeLayerId,
        cursorX: cursorWorld.x,
        cursorY: cursorWorld.y,
        isInitial: false,
      }).catch(() => {});
    }, waitMs);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [enabled, projectId, user, activeLayerId, cursorWorld.x, cursorWorld.y, minIntervalMs]);
}
