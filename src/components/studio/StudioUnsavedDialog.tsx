import React, { useEffect } from 'react';
import { CmCloseIcon, CmSaveIcon } from './StudioIcons';

interface StudioUnsavedDialogProps {
  open: boolean;
  filename: string;
  onSave: () => void;
  onDiscard: () => void;
  onCancel: () => void;
}

export const StudioUnsavedDialog: React.FC<StudioUnsavedDialogProps> = ({
  open,
  filename,
  onSave,
  onDiscard,
  onCancel,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[260] flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px] cad-anim-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="unsaved-dialog-title"
        aria-describedby="unsaved-dialog-desc"
        className="w-full max-w-md rounded-xl border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] text-[var(--cm-text)] shadow-[var(--cm-shadow)] overflow-hidden cad-anim-window"
      >
        <div className="h-10 px-4 flex items-center justify-between border-b border-[var(--cm-border)] bg-[var(--cm-surface-muted)]/70">
          <h2 id="unsaved-dialog-title" className="text-[13px] font-semibold">
            Unsaved Changes
          </h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel"
            className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]"
          >
            <CmCloseIcon size={14} />
          </button>
        </div>

        <div className="p-4 space-y-2">
          <p id="unsaved-dialog-desc" className="text-[12.5px] leading-relaxed text-[var(--cm-text)]">
            Do you want to save changes to <strong className="font-semibold">{filename}</strong> before closing?
          </p>
          <p className="text-[11.5px] text-[var(--cm-text-subtle)]">
            If you choose Don&apos;t Save, unsaved edits in this drawing tab will be lost.
          </p>
        </div>

        <div className="px-4 py-3 border-t border-[var(--cm-border)] bg-[var(--cm-surface-muted)]/50 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-8 px-3.5 rounded-md border border-[var(--cm-border)] bg-[var(--cm-surface-solid)] text-[12px] font-medium hover:bg-[var(--cm-surface-hover)] whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onDiscard}
            className="h-8 px-3.5 rounded-md border border-[#dc2626]/40 text-[#dc2626] hover:bg-[#dc2626] hover:text-white text-[12px] font-medium transition-colors whitespace-nowrap"
          >
            Don&apos;t Save
          </button>
          <button
            type="button"
            autoFocus
            onClick={onSave}
            className="h-8 px-3.5 rounded-md bg-[var(--cm-accent)] text-[var(--cm-accent-fg)] text-[12px] font-medium flex items-center gap-1.5 hover:opacity-95 transition-opacity whitespace-nowrap"
          >
            <CmSaveIcon size={13} />
            <span>Save</span>
          </button>
        </div>
      </div>
    </div>
  );
};
