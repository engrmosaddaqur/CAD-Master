import React, { useEffect, useRef, useState } from 'react';
import { StudioBrandLogo } from './StudioBrandLogo';
import {
  CmChevronDownIcon,
  CmCloseIcon,
  CmMoonIcon,
  CmNewFileIcon,
  CmOpenFileIcon,
  CmPlotIcon,
  CmRedoIcon,
  CmSaveIcon,
  CmSearchIcon,
  CmSunIcon,
  CmSystemIcon,
  CmUndoIcon,
  CmWinMaxIcon,
  CmWinMinIcon,
} from './StudioIcons';
import type { StudioDrawingTab, StudioWorkspaceId } from './StudioHeader';
import type { UiThemePreference } from '../../engine/uiTheme';

interface StudioTitleBarProps {
  tabs: StudioDrawingTab[];
  activeTabId: string;
  activeWorkspace: StudioWorkspaceId;
  themePref: UiThemePreference;
  canUndo?: boolean;
  canRedo?: boolean;
  onSwitchTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onNewFile: () => void;
  onOpenFile?: () => void;
  onSaveFile?: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  onOpenPlot?: () => void;
  onChangeWorkspace: (ws: StudioWorkspaceId) => void;
  onChangeTheme: (pref: UiThemePreference) => void;
  onOpenPalette: () => void;
}

const WORKSPACES: Array<{ id: StudioWorkspaceId; label: string }> = [
  { id: 'drafting', label: 'Drafting Workspace' },
  { id: 'modeling', label: '3D Modeling' },
  { id: 'corridor', label: 'Civil & Corridor' },
  { id: 'rail', label: 'Railway Engineering' },
  { id: 'sheets', label: 'Sheet Layouts' },
];

type ElectronApiLike = {
  windowControl?: (action: 'minimize' | 'maximize' | 'close') => void;
};

export const StudioTitleBar: React.FC<StudioTitleBarProps> = ({
  activeWorkspace,
  themePref,
  canUndo = false,
  canRedo = false,
  onNewFile,
  onOpenFile,
  onSaveFile,
  onUndo,
  onRedo,
  onOpenPlot,
  onChangeWorkspace,
  onChangeTheme,
  onOpenPalette,
}) => {
  const [themeOpen, setThemeOpen] = useState(false);
  const [wsOpen, setWsOpen] = useState(false);
  const themeRef = useRef<HTMLDivElement | null>(null);
  const wsRef = useRef<HTMLDivElement | null>(null);
  const electronApi =
    typeof window !== 'undefined'
      ? (window as unknown as { electronAPI?: ElectronApiLike }).electronAPI
      : undefined;
  const hasNativeControls = Boolean(electronApi?.windowControl);

  useEffect(() => {
    if (!themeOpen && !wsOpen) return;
    const onDown = (e: MouseEvent) => {
      if (themeOpen && themeRef.current && !themeRef.current.contains(e.target as Node)) {
        setThemeOpen(false);
      }
      if (wsOpen && wsRef.current && !wsRef.current.contains(e.target as Node)) {
        setWsOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [themeOpen, wsOpen]);

  const ThemeIcon =
    themePref === 'light' ? CmSunIcon : themePref === 'dark' ? CmMoonIcon : CmSystemIcon;
  const activeWsLabel =
    WORKSPACES.find((w) => w.id === activeWorkspace)?.label || 'Drafting Workspace';

  return (
    <header
      className="relative z-50 h-10 px-2.5 flex items-center justify-between gap-3 bg-[var(--cm-surface-solid)] border-b border-[var(--cm-border)] text-[var(--cm-text)] shrink-0 select-none"
      style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
    >
      {/* Left: Brand Wordmark & Quick Access Toolbar */}
      <div
        className="flex items-center gap-2 shrink-0"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        <div className="flex items-center gap-2 pr-2">
          <StudioBrandLogo size={22} />
          <span className="text-[14px] font-bold tracking-tight text-[var(--cm-text)] whitespace-nowrap">
            CAD MASTER
          </span>
        </div>

        <span aria-hidden="true" className="hidden sm:block h-4 w-px bg-[var(--cm-border)]" />

        <div className="hidden sm:flex items-center gap-0.5">
          <button
            type="button"
            onClick={onNewFile}
            title="New Drawing (Ctrl+N)"
            aria-label="New Drawing"
            className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors"
          >
            <CmNewFileIcon size={15} />
          </button>
          {onOpenFile && (
            <button
              type="button"
              onClick={onOpenFile}
              title="Open / Import (Ctrl+O)"
              aria-label="Open Drawing"
              className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors"
            >
              <CmOpenFileIcon size={15} />
            </button>
          )}
          {onSaveFile && (
            <button
              type="button"
              onClick={onSaveFile}
              title="Save Drawing (Ctrl+S)"
              aria-label="Save Drawing"
              className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors"
            >
              <CmSaveIcon size={15} />
            </button>
          )}
          {onOpenPlot && (
            <button
              type="button"
              onClick={onOpenPlot}
              title="Print / Plot (Ctrl+P)"
              aria-label="Print"
              className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors"
            >
              <CmPlotIcon size={15} />
            </button>
          )}
          {onUndo && (
            <button
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
              className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] disabled:opacity-35 transition-colors"
            >
              <CmUndoIcon size={15} />
            </button>
          )}
          {onRedo && (
            <button
              type="button"
              disabled={!canRedo}
              onClick={onRedo}
              title="Redo (Ctrl+Y)"
              aria-label="Redo"
              className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] disabled:opacity-35 transition-colors"
            >
              <CmRedoIcon size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Center: Command Search Trigger */}
      <div
        className="flex-1 max-w-md min-w-0 flex justify-center"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        <button
          type="button"
          onClick={onOpenPalette}
          title="Search Commands (Ctrl+K)"
          className="w-full h-7 px-2.5 rounded-md border border-[var(--cm-border-strong)] bg-[var(--cm-surface-muted)] text-[11.5px] text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)] hover:border-[var(--cm-accent)] flex items-center gap-2 transition-colors whitespace-nowrap min-w-0"
        >
          <CmSearchIcon size={13} className="text-[var(--cm-cyan)] shrink-0" />
          <span className="truncate">Search Commands...</span>
          <span className="hidden md:inline font-mono-cad text-[10px] text-[var(--cm-text-subtle)] ml-auto shrink-0">
            Ctrl+K
          </span>
        </button>
      </div>

      {/* Right: Workspace Dropdown, Theme Switcher & Native Window Controls */}
      <div
        className="flex items-center gap-1.5 shrink-0"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        <div ref={wsRef} className="relative hidden md:block">
          <button
            type="button"
            onClick={() => setWsOpen((v) => !v)}
            aria-expanded={wsOpen}
            className="h-7 px-2.5 rounded-md border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] text-[11.5px] font-medium text-[var(--cm-text)] hover:border-[var(--cm-border-strong)] flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <span>{activeWsLabel}</span>
            <CmChevronDownIcon size={12} className="text-[var(--cm-text-subtle)]" />
          </button>

          {wsOpen && (
            <div className="cad-anim-menu absolute right-0 top-full mt-1.5 w-48 rounded-lg border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] shadow-lg p-1 z-[130]">
              {WORKSPACES.map((ws) => (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => {
                    onChangeWorkspace(ws.id);
                    setWsOpen(false);
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-md text-[11.5px] transition-colors whitespace-nowrap ${
                    activeWorkspace === ws.id
                      ? 'bg-[var(--cm-accent)] text-[var(--cm-accent-fg)] font-semibold'
                      : 'text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
                  }`}
                >
                  {ws.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 3-Mode Theme Switcher */}
        <div ref={themeRef} className="relative">
          <button
            type="button"
            onClick={() => setThemeOpen((v) => !v)}
            title={`Theme: ${themePref === 'system' ? 'System Default' : themePref === 'dark' ? 'Dark' : 'Light'}`}
            aria-label="Switch Theme"
            className="h-7 px-2 rounded-md border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] flex items-center gap-1.5 text-[11px] text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:border-[var(--cm-border-strong)] transition-colors whitespace-nowrap"
          >
            <ThemeIcon size={13} />
            <span className="hidden xl:inline">
              {themePref === 'system' ? 'System' : themePref === 'dark' ? 'Dark' : 'Light'}
            </span>
          </button>

          {themeOpen && (
            <div className="cad-anim-menu absolute right-0 top-full mt-1.5 w-40 rounded-lg border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] shadow-lg p-1 z-[130]">
              {(
                [
                  { id: 'dark', label: 'Dark Blueprint', icon: <CmMoonIcon size={13} /> },
                  { id: 'light', label: 'Light Daylight', icon: <CmSunIcon size={13} /> },
                  { id: 'system', label: 'System Default', icon: <CmSystemIcon size={13} /> },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    onChangeTheme(opt.id);
                    setThemeOpen(false);
                  }}
                  className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-[11.5px] transition-colors ${
                    themePref === opt.id
                      ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-cyan)] font-semibold'
                      : 'text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
                  }`}
                >
                  {opt.icon}
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Native Electron Desktop Window Controls */}
        {hasNativeControls && (
          <div className="flex items-center gap-0.5 pl-1 ml-0.5 border-l border-[var(--cm-border)]">
            <button
              type="button"
              onClick={() => electronApi?.windowControl?.('minimize')}
              aria-label="Minimize Window"
              className="w-7 h-6 rounded flex items-center justify-center text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]"
            >
              <CmWinMinIcon size={11} />
            </button>
            <button
              type="button"
              onClick={() => electronApi?.windowControl?.('maximize')}
              aria-label="Maximize Window"
              className="w-7 h-6 rounded flex items-center justify-center text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]"
            >
              <CmWinMaxIcon size={10} />
            </button>
            <button
              type="button"
              onClick={() => electronApi?.windowControl?.('close')}
              aria-label="Close Window"
              className="w-7 h-6 rounded flex items-center justify-center text-[var(--cm-text-muted)] hover:text-white hover:bg-[#dc2626]"
            >
              <CmCloseIcon size={11} />
            </button>
          </div>
        )}
      </div>
    </header>
  );
};
