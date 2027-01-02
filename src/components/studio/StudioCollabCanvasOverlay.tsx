import React from 'react';
import {
  isCollaboratorActive,
  type CollaboratorPresence,
  type DrawingLockInfo,
  type ReviewComment,
} from '../../engine/collabService';

interface StudioCollabCanvasOverlayProps {
  presence: CollaboratorPresence[];
  currentUserId?: string | null;
  camera: { zoom: number; panX: number; panY: number };
  comments?: ReviewComment[];
  lock?: DrawingLockInfo | null;
  onSelectComment?: (comment: ReviewComment) => void;
}

/**
 * Renders live remote collaborators' cursor markers, clickable open review
 * comment pins, and remote check-out lock status over the 2D CAD viewport.
 */
export const StudioCollabCanvasOverlay: React.FC<StudioCollabCanvasOverlayProps> = ({
  presence,
  currentUserId,
  camera,
  comments = [],
  lock = null,
  onSelectComment,
}) => {
  const remoteActive = presence.filter(
    (p) => p.userId !== currentUserId && isCollaboratorActive(p)
  );
  const openComments = comments.filter((c) => c.status === 'open');
  const lockedByOther = Boolean(lock && !lock.isExpired && lock.holderUid !== currentUserId);

  if (remoteActive.length === 0 && openComments.length === 0 && !lockedByOther) {
    return null;
  }

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden z-20">
      {lockedByOther && lock && (
        <div
          role="status"
          className="absolute top-2.5 right-3 px-2.5 py-1 rounded-md border border-amber-500/70 bg-amber-950/85 text-amber-200 text-[10.5px] font-semibold shadow-lg backdrop-blur-sm"
        >
          Drawing checked out by {lock.holderName}
        </div>
      )}

      {openComments.map((c, idx) => {
        const sx = camera.panX + c.worldX * camera.zoom;
        const sy = camera.panY - c.worldY * camera.zoom;
        if (!Number.isFinite(sx) || !Number.isFinite(sy)) return null;
        return (
          <button
            key={c.commentId}
            type="button"
            aria-label={`Jump to review comment ${idx + 1} by ${c.authorName}`}
            title={`${c.authorName}: ${c.text}`}
            onClick={() => onSelectComment?.(c)}
            className="pointer-events-auto absolute -translate-x-1/2 -translate-y-full flex items-center gap-1 rounded-md border border-amber-300/80 bg-amber-500 text-slate-950 px-1.5 py-0.5 text-[10px] font-bold shadow-md hover:bg-amber-400 focus:outline-none focus:ring-2 focus:ring-white transition-colors cursor-pointer"
            style={{ left: `${sx.toFixed(1)}px`, top: `${sy.toFixed(1)}px` }}
          >
            <svg width="10" height="10" viewBox="0 0 12 12" aria-hidden="true">
              <path d="M2 2h8v6H5.5L3 10.5V8H2V2z" fill="currentColor" />
            </svg>
            <span>{idx + 1}</span>
          </button>
        );
      })}

      {remoteActive.map((p) => {
        const sx = camera.panX + p.cursorX * camera.zoom;
        const sy = camera.panY - p.cursorY * camera.zoom;
        if (!Number.isFinite(sx) || !Number.isFinite(sy)) return null;
        return (
          <div
            key={p.userId}
            aria-hidden="true"
            className="absolute will-change-transform transition-transform duration-150 ease-out"
            style={{ transform: `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)` }}
          >
            <svg width="14" height="14" viewBox="0 0 14 14" className="drop-shadow">
              <path
                d="M1 1L12 5.5L7.2 7.2L5.5 12L1 1Z"
                fill={p.color}
                stroke="#0f172a"
                strokeWidth="1"
              />
            </svg>
            <div
              className="mt-0.5 ml-2.5 px-1.5 py-0.5 rounded text-[10px] font-semibold text-white whitespace-nowrap shadow-md"
              style={{ backgroundColor: p.color }}
            >
              {p.displayName}
            </div>
          </div>
        );
      })}
    </div>
  );
};
