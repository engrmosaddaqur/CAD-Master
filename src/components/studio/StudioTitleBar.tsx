import React, { useEffect, useRef, useState } from 'react';
import { StudioBrandLogo } from './StudioBrandLogo';
import { resolveFileIcon } from './StudioFileIcons';
import {
  CmCloseIcon,
  CmCommandKeyIcon,
  CmMoonIcon,
  CmPlusIcon,
  CmSunIcon,
  CmSystemIcon,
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
  onSwitchTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onNewFile: () => void;
  onChangeWorkspace: (ws: StudioWorkspaceId) => void;
  onChangeTheme: (pref: UiThemePreference) => void;
  onOpenPalette: () => void;
}

const WORKSPACES: Array<{ id: StudioWorkspaceId; label: string; shortLabel: string }> = [
  { id: 'drafting', label: 'Drafting', shortLabel: '2D' },
  { id: 'modeling', label: 'Modeling', shortLabel: '3D' },
  { id: 'corridor', label: 'Corridor', shortLabel: 'Civil' },
  { id: 'rail', label: 'Rail Lab', shortLabel: 'Rail' },
  { id: 'sheets', label: 'Sheets', shortLabel: 'Plot' },
];

type ElectronApiLike = {
  windowControl?: (action: 'minimize' | 'maximize' | 'close') => void;
};

export const StudioTitleBar: React.FC<StudioTitleBarProps> = ({
  tabs,
  activeTabId,
  activeWorkspace,
  themePref,
  onSwitchTab,
  onCloseTab,
  onNewFile,
  onChangeWorkspace,
  onChangeTheme,
  onOpenPalette,
}) => {
  const [themeOpen, setThemeOpen] = useState(false);
  const themeRef = useRef<HTMLDivElement | null>(null);
  const electronApi =
    typeof window !== 'undefined'
      ? (window as unknown as { electronAPI?: ElectronApiLike }).electronAPI
      : undefined;
  const hasNativeControls = Boolean(electronApi?.windowControl);

  useEffect(() => {
    if (!themeOpen) return;
    const onDown = (e: MouseEvent) => {
      if (themeRef.current && !themeRef.current.contains(e.target as Node)) {
        setThemeOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [themeOpen]);

  const ThemeIcon =
    themePref === 'light' ? CmSunIcon : themePref === 'dark' ? CmMoonIcon : CmSystemIcon;

  return (
    <div
      className="relative z-50 h-9 pl-2.5 pr-1 flex items-center justify-between gap-2 bg-[var(--cm-surface-solid)] border-b border-[var(--cm-border)] text-[var(--cm-text)] shrink-0 select-none"
      style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
    >
      {/* Left: Brand + Inline Drawing Tabs */}
      <div
        className="flex items-center gap-2 min-w-0 flex-1"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        <div className="flex items-center gap-1.5 pr-2 shrink-0">
          <StudioBrandLogo size={20} />
          <span className="text-[12.5px] font-bold tracking-tight text-[var(--cm-text)] whitespace-nowrap">
            CAD MASTER
          </span>
        </div>

        <span aria-hidden="true" className="h-3.5 w-px bg-[var(--cm-border)] shrink-0" />

        {/* Document Tabs Strip */}
        <div className="flex items-center gap-0.5 min-w-0 overflow-x-auto no-scrollbar">
          {tabs.map((tab) => {
            const active = tab.id === activeTabId;
            return (
              <div
                key={tab.id}
                onClick={() => onSwitchTab(tab.id)}
                title={`${tab.filename} (${tab.entityCount} entities)`}
                className={`group h-6 px-2 rounded-md flex items-center gap-1.5 text-[11.5px] cursor-pointer transition-colors max-w-[175px] shrink-0 ${
                  active
                    ? 'bg-[var(--cm-surface-muted)] text-[var(--cm-text)] font-semibold border border-[var(--cm-border-strong)]'
                    : 'text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] border border-transparent'
                }`}
              >
                {resolveFileIcon(tab.filename, 14)}
                <span className="truncate">{tab.filename}</span>
                {tab.isDirty && (
                  <span className="text-[var(--cm-accent)] font-bold leading-none">*</span>
                )}
                {tabs.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCloseTab(tab.id);
                    }}
                    aria-label={`Close ${tab.filename}`}
                    className="w-3.5 h-3.5 rounded flex items-center justify-center opacity-50 group-hover:opacity-100 hover:bg-[var(--cm-border)]"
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
            className="w-6 h-6 rounded-md flex items-center justify-center text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] shrink-0 transition-colors"
          >
            <CmPlusIcon size={12} />
          </button>
        </div>
      </div>

      {/* Center: Compact Workspace Switcher */}
      <nav
        aria-label="Workspaces"
        className="hidden md:flex items-center gap-0.5 p-0.5 rounded-lg bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] shrink-0"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        {WORKSPACES.map((ws) => {
          const active = activeWorkspace === ws.id;
          return (
            <button
              key={ws.id}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onChangeWorkspace(ws.id)}
              className={`h-5 px-2 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[var(--cm-surface-solid)] text-[var(--cm-text)] shadow-xs border border-[var(--cm-border)]'
                  : 'text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] border border-transparent'
              }`}
            >
              <span className="hidden lg:inline">{ws.label}</span>
              <span className="lg:hidden">{ws.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Right: Quick Search, Theme & Native Window Controls */}
      <div
        className="flex items-center gap-1 shrink-0"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        <button
          type="button"
          onClick={onOpenPalette}
          title="Command Palette (Ctrl+K)"
          className="h-6 px-2 rounded-md border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] text-[11px] text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:border-[var(--cm-border-strong)] flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <CmCommandKeyIcon size={12} />
          <span className="hidden sm:inline">Search</span>
          <span className="hidden xl:inline font-mono-cad text-[9.5px] text-[var(--cm-text-subtle)]">
            Ctrl+K
          </span>
        </button>

        {/* 3-Mode Theme Switcher */}
        <div ref={themeRef} className="relative">
          <button
            type="button"
            onClick={() => setThemeOpen((v) => !v)}
            title={`Theme: ${themePref === 'system' ? 'System Default' : themePref === 'dark' ? 'Dark' : 'Light'}`}
            aria-label="Switch Theme"
            className="h-6 px-1.5 rounded-md flex items-center gap-1 text-[11px] text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors whitespace-nowrap"
          >
            <ThemeIcon size={14} />
            <span className="hidden xl:inline">
              {themePref === 'system' ? 'System' : themePref === 'dark' ? 'Dark' : 'Light'}
            </span>
          </button>

          {themeOpen && (
            <div className="cad-anim-menu absolute right-0 top-full mt-1.5 w-40 rounded-lg border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] shadow-lg p-1 z-[130]">
              {(
                [
                  { id: 'light', label: 'Light', icon: <CmSunIcon size={13} /> },
                  { id: 'dark', label: 'Dark', icon: <CmMoonIcon size={13} /> },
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
                      ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-accent)] font-semibold'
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
    </div>
  );
};
