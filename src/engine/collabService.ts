import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  OperationType,
  db,
  handleFirestoreError,
} from './firebaseClient';

export interface CollaboratorPresence {
  userId: string;
  projectId: string;
  displayName: string;
  color: string;
  activeLayerId: string;
  cursorX: number;
  cursorY: number;
  updatedAtIso: string;
}

export interface DrawingLockInfo {
  lockId: string;
  projectId: string;
  holderUid: string;
  holderName: string;
  expiresAtIso: string;
  isExpired: boolean;
}

export interface ReviewComment {
  commentId: string;
  projectId: string;
  authorUid: string;
  authorName: string;
  text: string;
  worldX: number;
  worldY: number;
  layerId: string;
  status: 'open' | 'resolved';
  createdAtIso: string;
  updatedAtIso: string;
}

const PRESENCE_COLORS = ['#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#f97316'];

export function pickPresenceColor(uid: string): string {
  let hash = 0;
  for (let i = 0; i < uid.length; i++) {
    hash = (hash * 31 + uid.charCodeAt(i)) | 0;
  }
  return PRESENCE_COLORS[Math.abs(hash) % PRESENCE_COLORS.length];
}

export const PRESENCE_STALE_MS = 2 * 60 * 1000;

export function isCollaboratorActive(
  item: Pick<CollaboratorPresence, 'updatedAtIso'>,
  nowMs = Date.now(),
  staleAfterMs = PRESENCE_STALE_MS
): boolean {
  const ts = Date.parse(item.updatedAtIso);
  if (!Number.isFinite(ts)) return true;
  return nowMs - ts <= staleAfterMs;
}

export function formatPresenceAge(updatedAtIso: string, nowMs = Date.now()): string {
  const ts = Date.parse(updatedAtIso);
  if (!Number.isFinite(ts)) return 'now';
  const sec = Math.max(0, Math.round((nowMs - ts) / 1000));
  if (sec < 10) return 'now';
  if (sec < 60) return `${sec}s ago`;
  const min = Math.round(sec / 60);
  if (min < 60) return `${min}m ago`;
  return `${Math.round(min / 60)}h ago`;
}

function toIso(ts: unknown): string {
  if (!ts) return new Date().toISOString();
  if (typeof ts === 'string') return ts;
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

export async function upsertPresence(
  projectId: string,
  user: User,
  state: { activeLayerId: string; cursorX: number; cursorY: number; isInitial?: boolean }
): Promise<void> {
  if (!db) return;
  const path = `projects/${projectId}/presence/${user.uid}`;
  const ref = doc(db, 'projects', projectId, 'presence', user.uid);
  const payload = {
    displayName: (user.displayName || user.email?.split('@')[0] || 'CAD Engineer').slice(0, 100),
    color: pickPresenceColor(user.uid),
    activeLayerId: (state.activeLayerId || '0').slice(0, 128),
    cursorX: Number.isFinite(state.cursorX) ? Number(state.cursorX.toFixed(3)) : 0,
    cursorY: Number.isFinite(state.cursorY) ? Number(state.cursorY.toFixed(3)) : 0,
    updatedAt: serverTimestamp(),
  };

  try {
    if (state.isInitial) {
      await setDoc(ref, {
        userId: user.uid,
        projectId,
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    // Fallback to create if initial doc did not exist yet
    if (!state.isInitial) {
      try {
        await setDoc(ref, {
          userId: user.uid,
          projectId,
          ...payload,
          createdAt: serverTimestamp(),
        });
        return;
      } catch (inner) {
        handleFirestoreError(inner, OperationType.WRITE, path);
      }
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removePresence(projectId: string, userId: string): Promise<void> {
  if (!db) return;
  const path = `projects/${projectId}/presence/${userId}`;
  try {
    await deleteDoc(doc(db, 'projects', projectId, 'presence', userId));
  } catch {
    // Best-effort cleanup on leave
  }
}

export function subscribePresence(
  projectId: string,
  onUpdate: (items: CollaboratorPresence[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!db) return () => {};
  const path = `projects/${projectId}/presence`;
  const q = query(collection(db, 'projects', projectId, 'presence'), limit(25));
  return onSnapshot(
    q,
    (snap) => {
      const items: CollaboratorPresence[] = [];
      snap.forEach((d) => {
        const data = d.data() as Record<string, unknown>;
        items.push({
          userId: String(data.userId || d.id),
          projectId: String(data.projectId || projectId),
          displayName: String(data.displayName || 'Collaborator'),
          color: String(data.color || '#0ea5e9'),
          activeLayerId: String(data.activeLayerId || '0'),
          cursorX: typeof data.cursorX === 'number' ? data.cursorX : 0,
          cursorY: typeof data.cursorY === 'number' ? data.cursorY : 0,
          updatedAtIso: toIso(data.updatedAt),
        });
      });
      onUpdate(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
        return;
      }
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function acquireDrawingLock(
  projectId: string,
  user: User,
  durationMinutes = 30
): Promise<void> {
  if (!db) return;
  const lockId = 'drawing';
  const path = `projects/${projectId}/locks/${lockId}`;
  const expiresAtIso = new Date(Date.now() + Math.max(5, durationMinutes) * 60_000).toISOString();
  const holderName = (user.displayName || user.email?.split('@')[0] || 'CAD Engineer').slice(0, 100);
  const ref = doc(db, 'projects', projectId, 'locks', lockId);
  try {
    await setDoc(ref, {
      lockId,
      projectId,
      holderUid: user.uid,
      holderName,
      expiresAtIso,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    try {
      await updateDoc(ref, {
        holderUid: user.uid,
        holderName,
        expiresAtIso,
        updatedAt: serverTimestamp(),
      });
    } catch (inner) {
      handleFirestoreError(inner ?? error, OperationType.WRITE, path);
    }
  }
}

export async function releaseDrawingLock(projectId: string): Promise<void> {
  if (!db) return;
  const path = `projects/${projectId}/locks/drawing`;
  try {
    await deleteDoc(doc(db, 'projects', projectId, 'locks', 'drawing'));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeDrawingLock(
  projectId: string,
  onUpdate: (lock: DrawingLockInfo | null) => void,
  onError?: (err: Error) => void
): () => void {
  if (!db) return () => {};
  const path = `projects/${projectId}/locks/drawing`;
  return onSnapshot(
    doc(db, 'projects', projectId, 'locks', 'drawing'),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      const expiresAtIso = String(data.expiresAtIso || '');
      const isExpired = expiresAtIso ? Date.parse(expiresAtIso) < Date.now() : false;
      onUpdate({
        lockId: String(data.lockId || 'drawing'),
        projectId: String(data.projectId || projectId),
        holderUid: String(data.holderUid || ''),
        holderName: String(data.holderName || 'Collaborator'),
        expiresAtIso,
        isExpired,
      });
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.GET, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
        return;
      }
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function addReviewComment(
  projectId: string,
  user: User,
  input: { text: string; worldX: number; worldY: number; layerId?: string }
): Promise<string> {
  if (!db) throw new Error('Firestore is not initialized.');
  const commentId = `cmt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `projects/${projectId}/comments/${commentId}`;
  const cleanText = input.text.trim().slice(0, 1000);
  if (!cleanText) throw new Error('Comment text cannot be empty.');
  try {
    await setDoc(doc(db, 'projects', projectId, 'comments', commentId), {
      commentId,
      projectId,
      authorUid: user.uid,
      authorName: (user.displayName || user.email?.split('@')[0] || 'CAD Engineer').slice(0, 100),
      text: cleanText,
      worldX: Number.isFinite(input.worldX) ? Number(input.worldX.toFixed(3)) : 0,
      worldY: Number.isFinite(input.worldY) ? Number(input.worldY.toFixed(3)) : 0,
      layerId: (input.layerId || '0').slice(0, 128),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return commentId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function setReviewCommentStatus(
  projectId: string,
  commentId: string,
  status: 'open' | 'resolved'
): Promise<void> {
  if (!db) return;
  const path = `projects/${projectId}/comments/${commentId}`;
  try {
    await updateDoc(doc(db, 'projects', projectId, 'comments', commentId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteReviewComment(
  projectId: string,
  commentId: string
): Promise<void> {
  if (!db) return;
  const path = `projects/${projectId}/comments/${commentId}`;
  try {
    await deleteDoc(doc(db, 'projects', projectId, 'comments', commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeReviewComments(
  projectId: string,
  onUpdate: (comments: ReviewComment[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!db) return () => {};
  const path = `projects/${projectId}/comments`;
  const q = query(collection(db, 'projects', projectId, 'comments'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items: ReviewComment[] = [];
      snap.forEach((d) => {
        const data = d.data() as Record<string, unknown>;
        items.push({
          commentId: String(data.commentId || d.id),
          projectId: String(data.projectId || projectId),
          authorUid: String(data.authorUid || ''),
          authorName: String(data.authorName || 'Collaborator'),
          text: String(data.text || ''),
          worldX: typeof data.worldX === 'number' ? data.worldX : 0,
          worldY: typeof data.worldY === 'number' ? data.worldY : 0,
          layerId: String(data.layerId || '0'),
          status: data.status === 'resolved' ? 'resolved' : 'open',
          createdAtIso: toIso(data.createdAt),
          updatedAtIso: toIso(data.updatedAt),
        });
      });
      items.sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
      onUpdate(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
        return;
      }
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}
