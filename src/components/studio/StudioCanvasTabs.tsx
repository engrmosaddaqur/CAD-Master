import React from 'react';
import { resolveFileIcon } from './StudioFileIcons';
import { CmCloseIcon, CmPlusIcon } from './StudioIcons';
import type { StudioDrawingTab } from './StudioHeader';
import type { LayoutTab } from '../../engine/types';

interface StudioDrawingTabsBarProps {
  tabs: StudioDrawingTab[];
  activeTabId: string;
  onSwitchTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onNewFile: () => void;
}

export const StudioDrawingTabsBar: React.FC<StudioDrawingTabsBarProps> = ({
  tabs,
  activeTabId,
  onSwitchTab,
  onCloseTab,
  onNewFile,
}) => (
  <div
    role="tablist"
    aria-label="Open Drawings"
    className="flex items-end justify-between gap-2 h-7 px-1.5 bg-[var(--cm-surface-muted)] border-b border-[var(--cm-border)] shrink-0 select-none"
  >
    <div className="flex items-end gap-0.5 min-w-0 overflow-x-auto no-scrollbar">
      {tabs.map((tab) => {
        const active = tab.id === activeTabId;
        return (
          <div
            key={tab.id}
            role="tab"
            aria-selected={active}
            onClick={() => onSwitchTab(tab.id)}
            title={`${tab.filename} (${tab.entityCount} entities)`}
            className={`group h-[25px] px-2.5 rounded-t-md flex items-center gap-1.5 text-[11.5px] cursor-pointer transition-colors max-w-[200px] shrink-0 border-t border-x ${
              active
                ? 'bg-[var(--cm-accent)] text-[var(--cm-accent-fg)] border-[var(--cm-accent)] font-semibold'
                : 'bg-[var(--cm-surface-solid)]/80 text-[var(--cm-text-muted)] border-[var(--cm-border)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
            }`}
          >
            {resolveFileIcon(tab.filename, 13)}
            <span className="truncate">{tab.filename}</span>
            {tab.isDirty && <span className="font-bold leading-none">*</span>}
            {tabs.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseTab(tab.id);
                }}
                aria-label={`Close ${tab.filename}`}
                className={`w-4 h-4 rounded flex items-center justify-center transition-opacity ${
                  active
                    ? 'opacity-80 hover:opacity-100 hover:bg-white/20'
                    : 'opacity-50 group-hover:opacity-100 hover:bg-[var(--cm-border)]'
                }`}
              >
                <CmCloseIcon size={9} />
              </button>
            )}
          </div>
        );
      })}
      <button
        type="button"
        onClick={onNewFile}
        title="New Drawing (.dwg)"
        aria-label="New Drawing"
        className="w-6 h-6 mb-0.5 ml-0.5 rounded flex items-center justify-center text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] shrink-0"
      >
        <CmPlusIcon size={12} />
      </button>
    </div>
  </div>
);

interface StudioModelLayoutBarProps {
  layouts: LayoutTab[];
  activeLayoutId: string;
  onSwitchLayout: (layoutId: string) => void;
  onCreateLayout: () => void;
}

export const StudioModelLayoutBar: React.FC<StudioModelLayoutBarProps> = ({
  layouts,
  activeLayoutId,
  onSwitchLayout,
  onCreateLayout,
}) => (
  <div
    role="tablist"
    aria-label="Model and Paper Space Layouts"
    className="flex items-center gap-0.5 h-6 px-1.5 bg-[var(--cm-surface-muted)] border-t border-[var(--cm-border)] shrink-0 select-none overflow-x-auto no-scrollbar"
  >
    {layouts.map((lay) => {
      const active = lay.id === activeLayoutId;
      return (
        <button
          key={lay.id}
          type="button"
          role="tab"
          aria-selected={active}
          onClick={() => onSwitchLayout(lay.id)}
          className={`h-[20px] px-2.5 rounded-sm text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 border ${
            active
              ? 'bg-[var(--cm-accent)] text-[var(--cm-accent-fg)] border-[var(--cm-accent)] font-semibold'
              : 'bg-[var(--cm-surface-solid)] text-[var(--cm-text-muted)] border-[var(--cm-border)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
          }`}
        >
          {lay.isModel ? 'Model' : lay.name}
        </button>
      );
    })}
    <button
      type="button"
      onClick={onCreateLayout}
      title="New Layout Sheet"
      aria-label="New Layout Sheet"
      className="w-5 h-5 ml-0.5 rounded-sm flex items-center justify-center text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] shrink-0"
    >
      <CmPlusIcon size={11} />
    </button>
  </div>
);
