import React, { useEffect, useRef } from 'react';
import { CmCloseIcon, CmInfoIcon, CmWarningIcon } from './StudioIcons';

export type StudioConfirmVariant = 'info' | 'warning' | 'danger';

export interface StudioConfirmDialogProps {
  open: boolean;
  variant?: StudioConfirmVariant;
  title: string;
  message: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Reusable accessible confirmation and warning modal dialog.
 * Supports Escape cancellation and explicit visual severity states.
 */
export const StudioConfirmDialog: React.FC<StudioConfirmDialogProps> = ({
  open,
  variant = 'warning',
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
}) => {
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    cancelBtnRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  const isDanger = variant === 'danger';
  const isWarning = variant === 'warning';
  const iconColor = isDanger
    ? 'text-[#dc2626]'
    : isWarning
      ? 'text-[#d97706]'
      : 'text-[var(--cm-cyan)]';
  const confirmClass = isDanger
    ? 'bg-[#dc2626] hover:bg-[#b91c1c] text-white border-[#dc2626]'
    : 'bg-[var(--cm-accent)] hover:bg-[var(--cm-accent-hover)] text-[var(--cm-accent-fg)] border-[var(--cm-accent)]';

  return (
    <div
      className="fixed inset-0 z-[260] flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px] cad-anim-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-md rounded-xl border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] text-[var(--cm-text)] shadow-[var(--cm-shadow)] overflow-hidden cad-anim-window"
      >
        <div className="h-11 px-4 flex items-center justify-between gap-2 border-b border-[var(--cm-border)] bg-[var(--cm-surface-muted)]/70">
          <div className="flex items-center gap-2 min-w-0">
            <span className={`shrink-0 ${iconColor}`}>
              {variant === 'info' ? <CmInfoIcon size={16} /> : <CmWarningIcon size={16} />}
            </span>
            <h2 className="text-[13px] font-semibold tracking-tight truncate">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close dialog"
            className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors"
          >
            <CmCloseIcon size={14} />
          </button>
        </div>

        <div className="px-4 py-4 text-[12.5px] leading-relaxed text-[var(--cm-text-muted)]">
          {message}
        </div>

        <div className="px-4 py-2.5 border-t border-[var(--cm-border)] bg-[var(--cm-surface-muted)]/55 flex items-center justify-end gap-2">
          <button
            ref={cancelBtnRef}
            type="button"
            onClick={onCancel}
            className="h-8 px-3.5 rounded-md border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] text-[12px] font-medium text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`h-8 px-3.5 rounded-md border text-[12px] font-medium transition-colors ${confirmClass}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
