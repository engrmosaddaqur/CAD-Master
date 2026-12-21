import React from 'react';
import {
  CmCloseIcon,
  CmCopyIcon,
  CmMirrorIcon,
  CmMoveIcon,
  CmRotateIcon,
  CmTrashIcon,
} from './StudioIcons';
import type { CadCommandId } from '../../engine/commands';

interface StudioContextBarProps {
  selectedCount: number;
  activePrompt: string | null;
  activeCommandId: CadCommandId | null;
  isMovingVertex: boolean;
  onExecuteCommand: (cmd: CadCommandId) => void;
  onCancel: () => void;
  onDeleteSelected: () => void;
}

export const StudioContextBar: React.FC<StudioContextBarProps> = ({
  selectedCount,
  activePrompt,
  activeCommandId,
  isMovingVertex,
  onExecuteCommand,
  onCancel,
  onDeleteSelected,
}) => {
  if (!activeCommandId && !isMovingVertex && selectedCount === 0) {
    return null;
  }

  return (
    <div className="cad-anim-toast fixed top-[60px] left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 px-3 py-1.5 rounded-2xl cm-surface text-[12px] text-[var(--cm-text)] max-w-[90vw]">
      {isMovingVertex ? (
        <>
          <span className="font-medium whitespace-nowrap">
            Moving vertex
          </span>
          <span aria-hidden="true" className="text-[var(--cm-text-subtle)]">·</span>
          <span className="text-[var(--cm-text-muted)] whitespace-nowrap hidden sm:inline">
            Click to place
          </span>
          <button
            type="button"
            onClick={onCancel}
            className="ml-1 px-2 py-0.5 rounded-md bg-[var(--cm-surface-hover)] text-[11px] font-medium hover:text-[var(--cm-danger)] transition-colors whitespace-nowrap"
          >
            Cancel
          </button>
        </>
      ) : activeCommandId ? (
        <>
          <span className="font-semibold text-[var(--cm-accent)] whitespace-nowrap">
            {activeCommandId}
          </span>
          {activePrompt && (
            <>
              <span aria-hidden="true" className="text-[var(--cm-text-subtle)]">·</span>
              <span className="text-[var(--cm-text-muted)] truncate max-w-[42vw]">
                {activePrompt}
              </span>
            </>
          )}
          <button
            type="button"
            onClick={onCancel}
            title="Cancel (Esc)"
            className="ml-1 w-6 h-6 flex items-center justify-center rounded-md hover:bg-[var(--cm-surface-hover)] text-[var(--cm-text-muted)] shrink-0"
          >
            <CmCloseIcon size={13} />
          </button>
        </>
      ) : (
        <>
          <span className="font-medium whitespace-nowrap tabular-nums">
            {selectedCount} selected
          </span>
          <span aria-hidden="true" className="h-3.5 w-px bg-[var(--cm-border)] mx-0.5" />
          <ActionChip icon={<CmMoveIcon size={14} />} label="Move" onClick={() => onExecuteCommand('MOVE')} />
          <ActionChip icon={<CmCopyIcon size={14} />} label="Copy" onClick={() => onExecuteCommand('COPY')} />
          <ActionChip icon={<CmRotateIcon size={14} />} label="Rotate" onClick={() => onExecuteCommand('ROTATE')} />
          <ActionChip icon={<CmMirrorIcon size={14} />} label="Mirror" onClick={() => onExecuteCommand('MIRROR')} />
          <button
            type="button"
            onClick={onDeleteSelected}
            title="Delete selected"
            className="w-7 h-7 flex items-center justify-center rounded-lg text-[var(--cm-danger)] hover:bg-[var(--cm-surface-hover)] transition-colors shrink-0"
          >
            <CmTrashIcon size={14} />
          </button>
          <span className="hidden md:inline text-[11px] text-[var(--cm-text-subtle)] pl-1 whitespace-nowrap">
            Click any blue vertex to move
          </span>
        </>
      )}
    </div>
  );
};

const ActionChip: React.FC<{ icon: React.ReactNode; label: string; onClick: () => void }> = ({
  icon,
  label,
  onClick,
}) => (
  <button
    type="button"
    onMouseDown={(e) => e.preventDefault()}
    onClick={onClick}
    className="h-7 px-2 rounded-lg flex items-center gap-1 text-[11.5px] font-medium text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors whitespace-nowrap shrink-0"
  >
    {icon}
    <span className="hidden sm:inline">{label}</span>
  </button>
);
