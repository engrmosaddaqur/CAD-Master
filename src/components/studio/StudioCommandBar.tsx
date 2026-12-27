import React, { useState } from 'react';
import {
  CmChevronDownIcon,
  CmChevronUpIcon,
  CmFitViewIcon,
  CmGridIcon,
  CmOrthoIcon,
  CmPolarIcon,
  CmSnapIcon,
  CmTerminalIcon,
} from './StudioIcons';
import type { DraftingSettings } from '../../engine/types';

interface LogEntry {
  id: string;
  text: string;
  kind: 'command' | 'prompt' | 'info' | 'error';
}

interface StudioCommandBarProps {
  logs: LogEntry[];
  settings: DraftingSettings;
  coordRef: React.RefObject<HTMLDivElement | null>;
  commandInputRef: React.RefObject<HTMLInputElement | null>;
  onSubmitCommand: (raw: string) => void;
  onToggleSetting: (key: 'grid' | 'ortho' | 'osnap' | 'polar') => void;
  onZoomExtents: () => void;
  onOpenPalette: () => void;
}

export const StudioCommandBar: React.FC<StudioCommandBarProps> = ({
  logs,
  settings,
  coordRef,
  commandInputRef,
  onSubmitCommand,
  onToggleSetting,
  onZoomExtents,
  onOpenPalette,
}) => {
  const [input, setInput] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);

  const submitValue = (raw: string) => {
    const val = raw.trim();
    setInput('');
    onSubmitCommand(val);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitValue(input);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const isSpace = e.key === ' ' || e.code === 'Space';
    if ((e.key === 'Enter' || isSpace) && !e.nativeEvent.isComposing) {
      e.preventDefault();
      e.stopPropagation();
      submitValue(input);
    }
  };

  const ToggleBtn = ({
    active,
    icon,
    label,
    onClick,
  }: {
    active: boolean;
    icon: React.ReactNode;
    label: string;
    onClick: () => void;
  }) => (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      title={label}
      className={`h-7 px-2 rounded-lg flex items-center gap-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
        active
          ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-accent)]'
          : 'text-[var(--cm-text-muted)] hover:bg-[var(--cm-surface-hover)] hover:text-[var(--cm-text)]'
      }`}
    >
      {icon}
      <span className="hidden lg:inline">{label}</span>
    </button>
  );

  return (
    <div className="fixed bottom-3 left-3 right-3 z-30 flex items-end justify-between gap-2 pointer-events-none">
      {/* Left / Center Floating Command Bar */}
      <div className="relative pointer-events-auto flex-1 max-w-xl">
        {historyOpen && (
          <div className="cad-anim-menu-up absolute bottom-full left-0 right-0 mb-2 max-h-48 overflow-y-auto cad-scroll rounded-2xl cm-surface-solid p-2.5 space-y-1 text-[11.5px] font-mono-cad">
            {logs.length === 0 ? (
              <div className="text-[var(--cm-text-subtle)] px-1 py-2">
                No commands run yet. Type a command (e.g. L, PL, C, ALN, CANT) or press Ctrl+K.
              </div>
            ) : (
              logs.slice(-24).map((entry) => (
                <div
                  key={entry.id}
                  className={
                    entry.kind === 'error'
                      ? 'text-[var(--cm-danger)]'
                      : entry.kind === 'command'
                        ? 'text-[var(--cm-text)] font-medium'
                        : 'text-[var(--cm-text-muted)]'
                  }
                >
                  {entry.text}
                </div>
              ))
            )}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="h-10 px-2.5 rounded-2xl cm-surface flex items-center gap-2"
        >
          <CmTerminalIcon size={15} className="text-[var(--cm-accent)] shrink-0" />
          <input
            ref={commandInputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type command or alias (L, PL, C, TR, ALN, CANT)..."
            className="flex-1 min-w-0 bg-transparent text-[12px] font-mono-cad text-[var(--cm-text)] placeholder:text-[var(--cm-text-subtle)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onOpenPalette}
            className="hidden sm:inline-flex items-center h-6 px-1.5 rounded-md text-[10px] font-mono-cad text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors shrink-0"
            title="Open Command Palette"
          >
            Ctrl K
          </button>
          <button
            type="button"
            onClick={() => setHistoryOpen((v) => !v)}
            title="Toggle command history"
            className="w-6 h-6 flex items-center justify-center rounded-md text-[var(--cm-text-muted)] hover:bg-[var(--cm-surface-hover)] shrink-0"
          >
            {historyOpen ? <CmChevronDownIcon size={14} /> : <CmChevronUpIcon size={14} />}
          </button>
        </form>
      </div>

      {/* Right Floating Precision Dock */}
      <div className="pointer-events-auto h-10 px-2 rounded-2xl cm-surface flex items-center gap-1 shrink-0">
        <div
          ref={coordRef}
          className="hidden md:block font-mono-cad text-[11px] tabular-nums text-[var(--cm-text-muted)] px-1.5 min-w-[138px] text-right whitespace-nowrap"
        >
          0.00, 0.00
        </div>
        <span aria-hidden="true" className="hidden md:block h-4 w-px bg-[var(--cm-border)] mx-0.5" />
        <ToggleBtn
          active={Boolean(settings.grid)}
          icon={<CmGridIcon size={14} />}
          label="Grid"
          onClick={() => onToggleSetting('grid')}
        />
        <ToggleBtn
          active={Boolean(settings.ortho)}
          icon={<CmOrthoIcon size={14} />}
          label="Ortho"
          onClick={() => onToggleSetting('ortho')}
        />
        <ToggleBtn
          active={Boolean(settings.osnap)}
          icon={<CmSnapIcon size={14} />}
          label="Snap"
          onClick={() => onToggleSetting('osnap')}
        />
        <ToggleBtn
          active={Boolean(settings.polar)}
          icon={<CmPolarIcon size={14} />}
          label="Polar"
          onClick={() => onToggleSetting('polar')}
        />
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={onZoomExtents}
          title="Fit drawing to view"
          aria-label="Zoom extents"
          className="w-7 h-7 flex items-center justify-center rounded-lg text-[var(--cm-text-muted)] hover:bg-[var(--cm-surface-hover)] hover:text-[var(--cm-text)] transition-colors shrink-0"
        >
          <CmFitViewIcon size={14} />
        </button>
      </div>
    </div>
  );
};
