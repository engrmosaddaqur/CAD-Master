import React, { useEffect, useRef, useState } from 'react';
import { StudioBrandLogo } from './StudioBrandLogo';
import {
  CmdFileIcon,
  DwgFileIcon,
  DwtFileIcon,
  DxfFileIcon,
  LandXmlFileIcon,
  PdfFileIcon,
  SvgFileIcon,
  resolveFileIcon,
} from './StudioFileIcons';
import {
  CmChevronDownIcon,
  CmCloseIcon,
  CmCloudIcon,
  CmCommandKeyIcon,
  CmInspectorIcon,
  CmMoonIcon,
  CmNewFileIcon,
  CmOpenFileIcon,
  CmPlotIcon,
  CmPrefsIcon,
  CmRedoIcon,
  CmSaveIcon,
  CmSunIcon,
  CmSystemIcon,
  CmUndoIcon,
  CmUnitsIcon,
} from './StudioIcons';
import type { UiThemePreference } from '../../engine/uiTheme';

export type StudioWorkspaceId = 'drafting' | 'modeling' | 'corridor' | 'rail' | 'sheets';

export interface StudioDrawingTab {
  id: string;
  filename: string;
  entityCount: number;
  isDirty: boolean;
}

interface StudioHeaderProps {
  activeWorkspace: StudioWorkspaceId;
  onChangeWorkspace: (ws: StudioWorkspaceId) => void;
  tabs: StudioDrawingTab[];
  activeTabId: string;
  isDirty: boolean;
  canUndo: boolean;
  canRedo: boolean;
  themePref: UiThemePreference;
  onChangeTheme: (pref: UiThemePreference) => void;
  inspectorOpen: boolean;
  onToggleInspector: () => void;
  onOpenPalette: () => void;
  onOpenPlatformHub: (tab?: 'performance' | 'storage' | 'crs' | 'spiral' | 'exchange' | 'diff' | 'macros') => void;
  onUndo: () => void;
  onRedo: () => void;
  onSwitchTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onNewFile: () => void;
  onOpenFile: () => void;
  onSaveFile: () => void;
  onSaveCmdFile: () => void;
  onSaveAsFile: () => void;
  onExportDxf: () => void;
  onExportSvg: () => void;
  onExportPdf: () => void;
  onOpenLandXml: () => void;
  onOpenPlot: () => void;
  onOpenSettings: () => void;
  onOpenUnits: () => void;
  onOpenTemplates: () => void;
  onOpenCloudSync: () => void;
}

const WORKSPACES: Array<{ id: StudioWorkspaceId; label: string; shortLabel: string }> = [
  { id: 'drafting', label: 'Drafting', shortLabel: '2D' },
  { id: 'modeling', label: 'Modeling', shortLabel: '3D' },
  { id: 'corridor', label: 'Corridor', shortLabel: 'Civil' },
  { id: 'rail', label: 'Rail Lab', shortLabel: 'Rail' },
  { id: 'sheets', label: 'Sheets', shortLabel: 'Plot' },
];

export const StudioHeader: React.FC<StudioHeaderProps> = ({
  activeWorkspace,
  onChangeWorkspace,
  tabs,
  activeTabId,
  isDirty,
  canUndo,
  canRedo,
  themePref,
  onChangeTheme,
  inspectorOpen,
  onToggleInspector,
  onOpenPalette,
  onOpenPlatformHub,
  onUndo,
  onRedo,
  onSwitchTab,
  onCloseTab,
  onNewFile,
  onOpenFile,
  onSaveFile,
  onSaveCmdFile,
  onSaveAsFile,
  onExportDxf,
  onExportSvg,
  onExportPdf,
  onOpenLandXml,
  onOpenPlot,
  onOpenSettings,
  onOpenUnits,
  onOpenTemplates,
  onOpenCloudSync,
}) => {
  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const fileMenuRef = useRef<HTMLDivElement | null>(null);
  const themeMenuRef = useRef<HTMLDivElement | null>(null);

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (fileMenuOpen && fileMenuRef.current && !fileMenuRef.current.contains(target)) {
        setFileMenuOpen(false);
      }
      if (themeMenuOpen && themeMenuRef.current && !themeMenuRef.current.contains(target)) {
        setThemeMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onDocClick);
    return () => window.removeEventListener('mousedown', onDocClick);
  }, [fileMenuOpen, themeMenuOpen]);

  const ThemeIcon =
    themePref === 'light' ? CmSunIcon : themePref === 'dark' ? CmMoonIcon : CmSystemIcon;

  const MenuBtn = ({
    icon,
    label,
    hint,
    onClick,
  }: {
    icon: React.ReactNode;
    label: string;
    hint?: string;
    onClick: () => void;
  }) => (
    <button
      type="button"
      onClick={() => {
        setFileMenuOpen(false);
        onClick();
      }}
      className="w-full flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-lg text-[12px] text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors whitespace-nowrap"
    >
      <span className="flex items-center gap-2 min-w-0">
        <span className="text-[var(--cm-text-muted)] shrink-0 flex items-center">{icon}</span>
        <span className="truncate">{label}</span>
      </span>
      {hint && <span className="font-mono-cad text-[10px] text-[var(--cm-text-subtle)] shrink-0">{hint}</span>}
    </button>
  );

  return (
    <header className="relative z-40 h-12 px-3 flex items-center justify-between gap-3 border-b border-[var(--cm-border)] bg-[var(--cm-surface-solid)] text-[var(--cm-text)] shrink-0">
      {/* Zone 1: Brand + Active Document Menu */}
      <div className="flex items-center gap-2.5 min-w-0 shrink-0" ref={fileMenuRef}>
        <button
          type="button"
          onClick={() => setFileMenuOpen((v) => !v)}
          className="flex items-center gap-2 pr-2 py-1 rounded-lg hover:bg-[var(--cm-surface-hover)] transition-colors whitespace-nowrap shrink-0"
          aria-label="Open file and document menu"
        >
          <StudioBrandLogo size={24} />
          <span className="text-[14px] font-bold tracking-tight whitespace-nowrap">
            CAD MASTER
          </span>
        </button>

        <span aria-hidden="true" className="hidden sm:block h-4 w-px bg-[var(--cm-border)]" />

        <div className="relative hidden sm:block">
          <button
            type="button"
            onClick={() => setFileMenuOpen((v) => !v)}
            className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[12px] font-medium text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors max-w-[230px] whitespace-nowrap"
          >
            {resolveFileIcon(activeTab?.filename || 'Drawing1.dwg', 17)}
            <span className="truncate">
              {activeTab?.filename || 'Drawing1.dwg'}
            </span>
            {isDirty && (
              <span className="text-[var(--cm-accent)] font-bold" title="Unsaved changes">
                *
              </span>
            )}
            <CmChevronDownIcon size={13} className="shrink-0 opacity-70" />
          </button>

          {fileMenuOpen && (
            <div className="cad-anim-menu absolute left-0 top-full mt-1.5 w-80 rounded-xl cm-surface-solid p-2 z-50">
              <div className="px-2 py-1 text-[11px] font-semibold text-[var(--cm-text-subtle)]">
                Open Drawings
              </div>
              <div className="max-h-40 overflow-y-auto cad-scroll space-y-0.5 mb-1.5">
                {tabs.map((tab) => {
                  const active = tab.id === activeTabId;
                  return (
                    <div
                      key={tab.id}
                      className={`flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg text-[12px] transition-colors ${
                        active
                          ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-text)] font-semibold'
                          : 'text-[var(--cm-text-muted)] hover:bg-[var(--cm-surface-hover)] hover:text-[var(--cm-text)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSwitchTab(tab.id);
                          setFileMenuOpen(false);
                        }}
                        className="flex-1 min-w-0 flex items-center gap-1.5 text-left truncate"
                      >
                        {resolveFileIcon(tab.filename, 17)}
                        <span className="truncate">
                          {tab.filename}
                          {tab.isDirty ? ' *' : ''}
                        </span>
                      </button>
                      <span className="font-mono-cad text-[10px] text-[var(--cm-text-subtle)] tabular-nums shrink-0">
                        {tab.entityCount}
                      </span>
                      {tabs.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onCloseTab(tab.id);
                          }}
                          className="p-0.5 rounded hover:bg-[var(--cm-border)] text-[var(--cm-text-subtle)]"
                          title="Close drawing"
                        >
                          <CmCloseIcon size={11} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="h-px bg-[var(--cm-border)] my-1.5" />
              <MenuBtn icon={<CmNewFileIcon size={15} />} label="New Drawing (.dwg)" hint="Ctrl+N" onClick={onNewFile} />
              <MenuBtn icon={<DwtFileIcon size={17} />} label="Templates" onClick={onOpenTemplates} />
              <MenuBtn icon={<CmOpenFileIcon size={15} />} label="Open / Import (.dwg, .cmd, .dxf)..." hint="Ctrl+O" onClick={onOpenFile} />
              <MenuBtn icon={<DwgFileIcon size={17} />} label="Save (.dwg Default)" hint="Ctrl+S" onClick={onSaveFile} />
              <MenuBtn icon={<CmdFileIcon size={17} />} label="Save as CAD MASTER (.cmd)" onClick={onSaveCmdFile} />
              <MenuBtn icon={<CmSaveIcon size={15} />} label="Save As..." onClick={onSaveAsFile} />

              <div className="h-px bg-[var(--cm-border)] my-1.5" />
              <MenuBtn icon={<DxfFileIcon size={17} />} label="Export DXF" onClick={onExportDxf} />
              <MenuBtn icon={<SvgFileIcon size={17} />} label="Export SVG" onClick={onExportSvg} />
              <MenuBtn icon={<PdfFileIcon size={17} />} label="Export PDF" onClick={onExportPdf} />
              <MenuBtn icon={<LandXmlFileIcon size={17} />} label="DXF / LandXML Exchange" onClick={onOpenLandXml} />
              <MenuBtn icon={<CmPlotIcon size={15} />} label="Plot / Print..." hint="Ctrl+P" onClick={onOpenPlot} />

              <div className="h-px bg-[var(--cm-border)] my-1.5" />
              <MenuBtn icon={<CmUnitsIcon size={15} />} label="Drawing Units" onClick={onOpenUnits} />
              <MenuBtn icon={<CmPrefsIcon size={15} />} label="Studio Preferences" onClick={onOpenSettings} />
              <MenuBtn icon={<CmCloudIcon size={15} />} label="Cloud Sync" onClick={onOpenCloudSync} />
              <div className="h-px bg-[var(--cm-border)] my-1.5" />
              <MenuBtn icon={<CmUnitsIcon size={15} />} label="Platform Hub (Perf / GIS / Diff)" onClick={() => onOpenPlatformHub('performance')} />
            </div>
          )}
        </div>
      </div>

      {/* Zone 2: Original 5-Workspace Segmented Switcher */}
      <nav
        aria-label="Workspaces"
        className="flex items-center gap-0.5 p-1 rounded-xl bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] shrink-0 overflow-x-auto no-scrollbar"
      >
        {WORKSPACES.map((ws) => {
          const active = activeWorkspace === ws.id;
          return (
            <button
              key={ws.id}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onChangeWorkspace(ws.id)}
              className={`h-7 px-3 rounded-lg text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[var(--cm-surface-solid)] text-[var(--cm-text)] shadow-sm border border-[var(--cm-border)]'
                  : 'text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] border border-transparent'
              }`}
            >
              <span className="hidden md:inline">{ws.label}</span>
              <span className="md:hidden">{ws.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Quick Actions, Theme Switcher & Primary Save */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onOpenPalette}
          title="Command Palette (Ctrl+K)"
          className="hidden lg:flex items-center gap-2 h-8 px-2.5 rounded-lg border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] text-[12px] text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:border-[var(--cm-border-strong)] transition-colors whitespace-nowrap shrink-0"
        >
          <CmCommandKeyIcon size={14} />
          <span>Search</span>
          <kbd className="font-mono-cad text-[10px] text-[var(--cm-text-subtle)] pl-1">Ctrl K</kbd>
        </button>

        <button
          type="button"
          onClick={onOpenPalette}
          title="Command Palette (Ctrl+K)"
          aria-label="Open Command Palette"
          className="lg:hidden w-8 h-8 flex items-center justify-center rounded-lg text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors shrink-0"
        >
          <CmCommandKeyIcon size={16} />
        </button>

        <div className="hidden sm:flex items-center gap-0.5">
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
            className="w-8 h-8 flex items-center justify-center rounded-lg text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] disabled:opacity-35 transition-colors shrink-0"
          >
            <CmUndoIcon size={16} />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            title="Redo (Ctrl+Y)"
            aria-label="Redo"
            className="w-8 h-8 flex items-center justify-center rounded-lg text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] disabled:opacity-35 transition-colors shrink-0"
          >
            <CmRedoIcon size={16} />
          </button>
        </div>

        {/* 3-Mode Theme Switcher: Light / Dark / System Default */}
        <div className="relative" ref={themeMenuRef}>
          <button
            type="button"
            onClick={() => setThemeMenuOpen((v) => !v)}
            title={`Theme: ${themePref === 'system' ? 'System Default' : themePref === 'dark' ? 'Dark' : 'Light'}`}
            aria-label="Switch Theme"
            className="h-8 px-2 flex items-center gap-1 rounded-lg text-[12px] text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors whitespace-nowrap shrink-0"
          >
            <ThemeIcon size={16} />
            <span className="hidden xl:inline">
              {themePref === 'system' ? 'System' : themePref === 'dark' ? 'Dark' : 'Light'}
            </span>
          </button>

          {themeMenuOpen && (
            <div className="cad-anim-menu absolute right-0 top-full mt-1.5 w-44 rounded-xl cm-surface-solid p-1.5 z-50">
              {(
                [
                  { id: 'light', label: 'Light', icon: <CmSunIcon size={15} /> },
                  { id: 'dark', label: 'Dark', icon: <CmMoonIcon size={15} /> },
                  { id: 'system', label: 'System Default', icon: <CmSystemIcon size={15} /> },
                ] as const
              ).map((opt) => {
                const selected = themePref === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onChangeTheme(opt.id);
                      setThemeMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[12px] transition-colors whitespace-nowrap ${
                      selected
                        ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-text)] font-semibold'
                        : 'text-[var(--cm-text-muted)] hover:bg-[var(--cm-surface-hover)] hover:text-[var(--cm-text)]'
                    }`}
                  >
                    {opt.icon}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleInspector}
          title="Toggle Inspector Panel"
          aria-label="Toggle Inspector Panel"
          className={`w-8 h-8 flex items-center justify-center rounded-lg transition-colors shrink-0 ${
            inspectorOpen
              ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-accent)]'
              : 'text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
          }`}
        >
          <CmInspectorIcon size={16} />
        </button>

        <button
          type="button"
          onClick={onSaveFile}
          title="Save drawing (.dwg default)"
          className="h-8 px-3.5 rounded-lg bg-[var(--cm-accent)] hover:bg-[var(--cm-accent-hover)] text-[var(--cm-accent-fg)] text-[12px] font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <CmSaveIcon size={14} />
          <span className="hidden sm:inline">Save</span>
        </button>
      </div>
    </header>
  );
};
