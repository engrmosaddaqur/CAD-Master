import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { CmCloseIcon, CmTrashIcon } from './StudioIcons';
import {
  acquireDrawingLock,
  addReviewComment,
  deleteReviewComment,
  formatPresenceAge,
  isCollaboratorActive,
  releaseDrawingLock,
  removePresence,
  setReviewCommentStatus,
  subscribeDrawingLock,
  subscribePresence,
  subscribeReviewComments,
  upsertPresence,
  type CollaboratorPresence,
  type DrawingLockInfo,
  type ReviewComment,
} from '../../engine/collabService';
import { useCollaboratorCursors } from '../../hooks/useCollaboratorCursors';
import {
  listAccessibleCloudProjects,
  signInWithGooglePopup,
  subscribeToFirebaseAuth,
  type CloudCadProjectRecord,
} from '../../engine/firebaseClient';
import type { Point2D } from '../../engine/types';

interface StudioCollabPanelProps {
  open: boolean;
  onClose: () => void;
  activeLayerId: string;
  cursorWorld: Point2D;
  onZoomToPoint?: (pt: Point2D) => void;
  onStatusToast?: (msg: string) => void;
  onPresenceChange?: (items: CollaboratorPresence[], currentUserId?: string | null) => void;
  onCommentsChange?: (items: ReviewComment[]) => void;
  onLockChange?: (lock: DrawingLockInfo | null) => void;
}

/**
 * Real-time Firestore Collaboration drawer/modal:
 * - Active collaborator presence list (real Firestore subcollection)
 * - Advisory drawing check-out lock (acquire / release)
 * - Coordinate-anchored review comments (add / resolve / jump / delete)
 */
export const StudioCollabPanel: React.FC<StudioCollabPanelProps> = ({
  open,
  onClose,
  activeLayerId,
  cursorWorld,
  onZoomToPoint,
  onStatusToast,
  onPresenceChange,
  onCommentsChange,
  onLockChange,
}) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [projects, setProjects] = useState<CloudCadProjectRecord[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [presence, setPresence] = useState<CollaboratorPresence[]>([]);
  const [lock, setLock] = useState<DrawingLockInfo | null>(null);
  const [comments, setComments] = useState<ReviewComment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [commentFilter, setCommentFilter] = useState<'all' | 'open' | 'resolved'>('all');
  const [commentSearch, setCommentSearch] = useState('');
  const [activeJumpIdx, setActiveJumpIdx] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    const unsub = subscribeToFirebaseAuth((u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!open || !authReady || !user) return;
    let cancelled = false;
    setErrorMsg(null);
    listAccessibleCloudProjects(user)
      .then((list) => {
        if (cancelled) return;
        setProjects(list);
        if (!selectedProjectId && list.length > 0) {
          setSelectedProjectId(list[0].projectId);
        }
      })
      .catch((err) => {
        if (!cancelled) setErrorMsg(err instanceof Error ? err.message : 'Unable to load cloud projects.');
      });
    return () => {
      cancelled = true;
    };
  }, [open, authReady, user, selectedProjectId]);

  useEffect(() => {
    if (!open || !authReady || !user || !selectedProjectId) return;
    const pid = selectedProjectId;
    void upsertPresence(pid, user, {
      activeLayerId,
      cursorX: cursorWorld.x,
      cursorY: cursorWorld.y,
      isInitial: true,
    }).catch(() => {});

    const surfaceSubError = (err: Error) => {
      try {
        const parsed = JSON.parse(err.message) as { error?: string };
        setErrorMsg(parsed.error || 'Collaboration sync unavailable.');
      } catch {
        setErrorMsg(err.message || 'Collaboration sync unavailable.');
      }
    };

    const unsubPresence = subscribePresence(
      pid,
      (items) => {
        setPresence(items);
        onPresenceChange?.(items, user.uid);
      },
      surfaceSubError
    );
    const unsubLock = subscribeDrawingLock(
      pid,
      (nextLock) => {
        setLock(nextLock);
        onLockChange?.(nextLock);
      },
      surfaceSubError
    );
    const unsubComments = subscribeReviewComments(
      pid,
      (items) => {
        setComments(items);
        onCommentsChange?.(items);
      },
      surfaceSubError
    );

    return () => {
      unsubPresence();
      unsubLock();
      unsubComments();
      onPresenceChange?.([], user.uid);
      onLockChange?.(null);
      onCommentsChange?.([]);
      void removePresence(pid, user.uid);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, authReady, user?.uid, selectedProjectId]);

  useCollaboratorCursors({
    enabled: open && authReady && Boolean(user) && Boolean(selectedProjectId),
    projectId: selectedProjectId,
    user,
    activeLayerId,
    cursorWorld,
  });

  if (!open) return null;

  const isLockOwner = Boolean(lock && user && lock.holderUid === user.uid);
  const isLockedByOther = Boolean(lock && !lock.isExpired && user && lock.holderUid !== user.uid);

  const handleSignIn = async () => {
    setErrorMsg(null);
    setBusy(true);
    try {
      await signInWithGooglePopup();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleLock = async () => {
    if (!user || !selectedProjectId) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      if (isLockOwner) {
        await releaseDrawingLock(selectedProjectId);
        onStatusToast?.('Released drawing check-out lock.');
      } else {
        await acquireDrawingLock(selectedProjectId, user, 30);
        onStatusToast?.('Drawing checked out for 30 minutes.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lock update failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddComment = async () => {
    if (!user || !selectedProjectId || !commentText.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await addReviewComment(selectedProjectId, user, {
        text: commentText,
        worldX: cursorWorld.x,
        worldY: cursorWorld.y,
        layerId: activeLayerId,
      });
      setCommentText('');
      onStatusToast?.('Review comment pinned at cursor coordinates.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to post review comment.');
    } finally {
      setBusy(false);
    }
  };

  const filteredComments = comments.filter((c) => {
    if (commentFilter !== 'all' && c.status !== commentFilter) return false;
    const q = commentSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      c.text.toLowerCase().includes(q) ||
      c.authorName.toLowerCase().includes(q) ||
      c.layerId.toLowerCase().includes(q)
    );
  });
  const selectedProject = projects.find((p) => p.projectId === selectedProjectId) || null;
  const openCount = comments.filter((c) => c.status === 'open').length;

  const handleJumpComment = (delta: number) => {
    if (filteredComments.length === 0) return;
    const nextIdx =
      ((activeJumpIdx + delta) % filteredComments.length + filteredComments.length) %
      filteredComments.length;
    setActiveJumpIdx(nextIdx);
    const target = filteredComments[nextIdx];
    onZoomToPoint?.({ x: target.worldX, y: target.worldY });
  };

  return (
    <div
      className="cad-anim-backdrop fixed inset-0 z-[120] bg-black/50 flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="studio-collab-title"
        className="cad-anim-window w-full max-w-2xl max-h-[82vh] rounded-2xl cm-surface-solid border border-[var(--cm-border-strong)] shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-4 h-12 flex items-center justify-between border-b border-[var(--cm-border)] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <h2 id="studio-collab-title" className="text-[13.5px] font-semibold text-[var(--cm-text)] truncate">
              Cloud Collaboration &amp; Reviews
            </h2>
            {selectedProject && (
              <span className="text-[10px] font-mono-cad text-[var(--cm-text-subtle)] shrink-0">
                Rev {selectedProject.revision}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close collaboration panel"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--cm-text-muted)] hover:bg-[var(--cm-surface-hover)]"
          >
            <CmCloseIcon size={15} />
          </button>
        </div>

        <div className="p-4 overflow-y-auto cad-scroll space-y-4 text-[12px]">
          {errorMsg && (
            <div className="p-2.5 rounded-lg border border-rose-500/50 bg-rose-950/60 text-rose-200 text-[11px]">
              {errorMsg}
            </div>
          )}

          {!authReady ? (
            <div className="py-8 text-center text-[var(--cm-text-subtle)]">Checking authentication...</div>
          ) : !user ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-[var(--cm-text-muted)] max-w-sm mx-auto">
                Sign in with Google to view active collaborators, acquire drawing check-out locks, and post anchored review comments.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSignIn()}
                className="h-9 px-4 rounded-lg bg-[var(--cm-accent)] hover:bg-[var(--cm-accent-hover)] text-[var(--cm-accent-fg)] font-semibold"
              >
                Sign in with Google
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <label className="text-[11px] font-medium text-[var(--cm-text-subtle)] shrink-0">
                    Cloud Project
                  </label>
                  <select
                    value={selectedProjectId}
                    onChange={(e) => setSelectedProjectId(e.target.value)}
                    className="h-8 flex-1 min-w-[160px] rounded-lg border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] px-2 text-[11.5px] text-[var(--cm-text)]"
                  >
                    {projects.length === 0 ? (
                      <option value="">No synced cloud projects yet</option>
                    ) : (
                      projects.map((p) => (
                        <option key={p.projectId} value={p.projectId} className="bg-[var(--cm-surface-solid)]">
                          {p.name} (rev {p.revision})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                {selectedProjectId && (
                  <button
                    type="button"
                    disabled={busy || isLockedByOther}
                    onClick={() => void handleToggleLock()}
                    className={`h-8 px-3 rounded-lg border text-[11.5px] font-semibold transition-colors disabled:opacity-50 ${
                      isLockOwner
                        ? 'border-amber-500/70 bg-amber-600/20 text-amber-300'
                        : 'border-[var(--cm-border-strong)] bg-[var(--cm-surface-muted)] text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
                    }`}
                  >
                    {isLockOwner ? 'Release Check-Out Lock' : isLockedByOther ? `Locked by ${lock?.holderName}` : 'Check Out / Lock'}
                  </button>
                )}
              </div>

              {selectedProjectId && (
                <>
                  {/* Active Collaborators */}
                  <section className="rounded-xl border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--cm-text-subtle)]">
                        Active Collaborators ({presence.length})
                      </span>
                      {lock && !lock.isExpired && (
                        <span className="text-[10.5px] font-medium text-amber-400">
                          Lock: {lock.holderName}
                        </span>
                      )}
                    </div>
                    {presence.length === 0 ? (
                      <div className="text-[11px] text-[var(--cm-text-subtle)]">No other collaborators active.</div>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {presence.map((p) => {
                          const active = isCollaboratorActive(p);
                          return (
                            <button
                              key={p.userId}
                              type="button"
                              onClick={() => onZoomToPoint?.({ x: p.cursorX, y: p.cursorY })}
                              title={`Zoom to ${p.displayName}'s cursor (${p.activeLayerId})`}
                              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[var(--cm-border)] bg-[var(--cm-surface-solid)] text-[11px] hover:border-[var(--cm-accent)] transition-colors ${
                                active ? '' : 'opacity-55'
                              }`}
                            >
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: p.color }}
                              />
                              <span className="font-medium text-[var(--cm-text)]">{p.displayName}</span>
                              <span className="font-mono-cad text-[10px] text-[var(--cm-cyan)]">
                                ({p.cursorX.toFixed(0)}, {p.cursorY.toFixed(0)})
                              </span>
                              <span className="text-[9.5px] text-[var(--cm-text-subtle)]">
                                {formatPresenceAge(p.updatedAtIso)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  {/* Anchored Review Comments */}
                  <section className="rounded-xl border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] p-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--cm-text-subtle)]">
                        Review Comments ({openCount} open / {comments.length} total)
                      </span>
                      <span className="font-mono-cad text-[10px] text-[var(--cm-text-subtle)]">
                        Anchor: {cursorWorld.x.toFixed(1)}, {cursorWorld.y.toFixed(1)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {(['all', 'open', 'resolved'] as const).map((status) => (
                        <button
                          key={status}
                          type="button"
                          aria-pressed={commentFilter === status}
                          onClick={() => {
                            setCommentFilter(status);
                            setActiveJumpIdx(0);
                          }}
                          className={`h-6 px-2 rounded border text-[10px] font-semibold uppercase transition-colors ${
                            commentFilter === status
                              ? 'border-[var(--cm-accent)] bg-[var(--cm-accent)] text-[var(--cm-accent-fg)]'
                              : 'border-[var(--cm-border)] bg-[var(--cm-surface-solid)] text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)]'
                          }`}
                        >
                          {status}
                        </button>
                      ))}
                      <input
                        type="search"
                        aria-label="Search review comments"
                        value={commentSearch}
                        onChange={(e) => {
                          setCommentSearch(e.target.value);
                          setActiveJumpIdx(0);
                        }}
                        placeholder="Filter text, author, layer..."
                        className="flex-1 min-w-[140px] h-6 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-solid)] px-2 text-[10.5px] text-[var(--cm-text)] focus:outline-none focus:border-[var(--cm-accent)]"
                      />
                      <button
                        type="button"
                        aria-label="Jump to previous comment"
                        disabled={filteredComments.length === 0}
                        onClick={() => handleJumpComment(-1)}
                        className="h-6 px-2 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-solid)] text-[10px] text-[var(--cm-text)] disabled:opacity-40"
                      >
                        Prev
                      </button>
                      <button
                        type="button"
                        aria-label="Jump to next comment"
                        disabled={filteredComments.length === 0}
                        onClick={() => handleJumpComment(1)}
                        className="h-6 px-2 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-solid)] text-[10px] text-[var(--cm-text)] disabled:opacity-40"
                      >
                        Next
                      </button>
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        aria-label="New review comment"
                        maxLength={1000}
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleAddComment();
                          }
                        }}
                        placeholder="Add review note pinned at current cursor coordinate..."
                        className="flex-1 h-8 rounded-lg border border-[var(--cm-border)] bg-[var(--cm-surface-solid)] px-2.5 text-[11.5px] text-[var(--cm-text)] focus:outline-none focus:border-[var(--cm-accent)]"
                      />
                      <button
                        type="button"
                        disabled={busy || !commentText.trim()}
                        onClick={() => void handleAddComment()}
                        className="h-8 px-3 rounded-lg bg-[var(--cm-accent)] text-[var(--cm-accent-fg)] text-[11.5px] font-semibold disabled:opacity-45"
                      >
                        Post
                      </button>
                    </div>

                    <div className="max-h-56 overflow-y-auto cad-scroll space-y-1.5">
                      {filteredComments.length === 0 ? (
                        <div className="py-4 text-center text-[11px] text-[var(--cm-text-subtle)]">
                          {comments.length === 0 ? 'No review comments yet.' : 'No comments match the current filter.'}
                        </div>
                      ) : (
                        filteredComments.map((c) => (
                          <div
                            key={c.commentId}
                            className="p-2.5 rounded-lg border border-[var(--cm-border)] bg-[var(--cm-surface-solid)] flex items-start justify-between gap-2"
                          >
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center gap-2 text-[10.5px]">
                                <span className="font-semibold text-[var(--cm-text)]">{c.authorName}</span>
                                <button
                                  type="button"
                                  onClick={() => onZoomToPoint?.({ x: c.worldX, y: c.worldY })}
                                  className="font-mono-cad text-[10px] text-[var(--cm-cyan)] hover:underline"
                                >
                                  @ {c.worldX.toFixed(1)}, {c.worldY.toFixed(1)}
                                </button>
                                <span
                                  className={`text-[9.5px] font-semibold uppercase ${
                                    c.status === 'resolved' ? 'text-emerald-400' : 'text-amber-400'
                                  }`}
                                >
                                  {c.status}
                                </span>
                              </div>
                              <p className="text-[11.5px] text-[var(--cm-text-muted)] break-words">{c.text}</p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  void setReviewCommentStatus(
                                    selectedProjectId,
                                    c.commentId,
                                    c.status === 'resolved' ? 'open' : 'resolved'
                                  ).catch((err) =>
                                    setErrorMsg(
                                      err instanceof Error
                                        ? err.message
                                        : 'Failed to update comment status.'
                                    )
                                  )
                                }
                                className="h-6 px-2 rounded border border-[var(--cm-border)] text-[10px] text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]"
                              >
                                {c.status === 'resolved' ? 'Reopen' : 'Resolve'}
                              </button>
                              <button
                                type="button"
                                aria-label="Delete comment"
                                onClick={() =>
                                  void deleteReviewComment(selectedProjectId, c.commentId).catch(
                                    (err) =>
                                      setErrorMsg(
                                        err instanceof Error
                                          ? err.message
                                          : 'Failed to delete comment.'
                                      )
                                  )
                                }
                                className="w-6 h-6 rounded flex items-center justify-center text-[var(--cm-text-subtle)] hover:text-rose-400 hover:bg-[var(--cm-surface-hover)]"
                              >
                                <CmTrashIcon size={12} />
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </section>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
