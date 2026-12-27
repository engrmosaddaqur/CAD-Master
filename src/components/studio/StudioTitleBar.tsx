import React, { useEffect, useRef, useState } from 'react';
import { StudioBrandLogo } from './StudioBrandLogo';
import {
  CmArrowUpIcon,
  CmCheckIcon,
  CmChevronDownIcon,
  CmCloseIcon,
  CmCommandKeyIcon,
  CmExitFullscreenIcon,
  CmFullscreenIcon,
  CmLayoutResetIcon,
  CmMoonIcon,
  CmNewFileIcon,
  CmOpenFileIcon,
  CmPanelsIcon,
  CmPlotIcon,
  CmRedoIcon,
  CmSaveIcon,
  CmSearchIcon,
  CmSheetIcon,
  CmSunIcon,
  CmSystemIcon,
  CmUndoIcon,
  CmWinMaxIcon,
  CmWinMinIcon,
} from './StudioIcons';
import {
  captureCurrentWindowBounds,
  savePersistedWindowBounds,
} from '../../engine/windowState';
import type { StudioDrawingTab, StudioWorkspaceId } from './StudioHeader';
import {
  DEFAULT_MODEL_WORKSPACE_BG,
  MODEL_WORKSPACE_BG_PRESETS,
  resolveModelWorkspaceBg,
  type UiThemePreference,
} from '../../engine/uiTheme';
import {
  QAT_CATALOG,
  createDefaultQatConfig,
  loadQatConfig,
  moveQatItem,
  saveQatConfig,
  toggleQatItem,
  type QatConfigState,
  type QatItemId,
} from '../../engine/qatConfig';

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
  onSaveAsFile?: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  onOpenPlot?: () => void;
  onExportDxf?: () => void;
  onOpenDimensions?: () => void;
  onOpenLayouts?: () => void;
  onOpenShortcuts?: () => void;
  onChangeWorkspace: (ws: StudioWorkspaceId) => void;
  onChangeTheme: (pref: UiThemePreference) => void;
  modelWorkspaceBg?: string | null;
  onChangeModelWorkspaceBg?: (hex: string | null) => void;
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
  onSaveAsFile,
  onUndo,
  onRedo,
  onOpenPlot,
  onExportDxf,
  onOpenDimensions,
  onOpenLayouts,
  onOpenShortcuts,
  onChangeWorkspace,
  onChangeTheme,
  modelWorkspaceBg = null,
  onChangeModelWorkspaceBg,
  onOpenPalette,
}) => {
  const [themeOpen, setThemeOpen] = useState(false);
  const [wsOpen, setWsOpen] = useState(false);
  const [qatMenuOpen, setQatMenuOpen] = useState(false);
  const [qatConfig, setQatConfig] = useState<QatConfigState>(() => loadQatConfig());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const themeRef = useRef<HTMLDivElement | null>(null);
  const wsRef = useRef<HTMLDivElement | null>(null);
  const qatRef = useRef<HTMLDivElement | null>(null);
  const electronApi =
    typeof window !== 'undefined'
      ? (window as unknown as { electronAPI?: ElectronApiLike }).electronAPI
      : undefined;
  const hasNativeControls = Boolean(electronApi?.windowControl);

  useEffect(() => {
    saveQatConfig(qatConfig);
  }, [qatConfig]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const syncFullscreen = () => setIsFullscreen(Boolean(document.fullscreenElement));
    const persistBounds = () => savePersistedWindowBounds(captureCurrentWindowBounds());
    let resizeTimer: number | null = null;
    const onResize = () => {
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(persistBounds, 180);
    };
    syncFullscreen();
    persistBounds();
    document.addEventListener('fullscreenchange', syncFullscreen);
    window.addEventListener('resize', onResize);
    window.addEventListener('beforeunload', persistBounds);
    return () => {
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      document.removeEventListener('fullscreenchange', syncFullscreen);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('beforeunload', persistBounds);
    };
  }, []);

  const toggleBrowserFullscreen = async () => {
    if (typeof document === 'undefined') return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (document.documentElement?.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Browser or sandboxed iframe may block fullscreen; ignore gracefully.
    }
  };

  useEffect(() => {
    if (!themeOpen && !wsOpen && !qatMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (themeOpen && themeRef.current && !themeRef.current.contains(e.target as Node)) {
        setThemeOpen(false);
      }
      if (wsOpen && wsRef.current && !wsRef.current.contains(e.target as Node)) {
        setWsOpen(false);
      }
      if (qatMenuOpen && qatRef.current && !qatRef.current.contains(e.target as Node)) {
        setQatMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setThemeOpen(false);
        setWsOpen(false);
        setQatMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [themeOpen, wsOpen, qatMenuOpen]);

  const ThemeIcon =
    themePref === 'light' ? CmSunIcon : themePref === 'dark' ? CmMoonIcon : CmSystemIcon;
  const activeWsLabel =
    WORKSPACES.find((w) => w.id === activeWorkspace)?.label || 'Drafting Workspace';

  const getQatAction = (id: QatItemId) => {
    switch (id) {
      case 'new':
        return { icon: <CmNewFileIcon size={15} />, onClick: onNewFile, disabled: false };
      case 'open':
        return onOpenFile ? { icon: <CmOpenFileIcon size={15} />, onClick: onOpenFile, disabled: false } : null;
      case 'save':
        return onSaveFile ? { icon: <CmSaveIcon size={15} />, onClick: onSaveFile, disabled: false } : null;
      case 'save_as':
        return onSaveAsFile ? { icon: <CmSaveIcon size={15} />, onClick: onSaveAsFile, disabled: false } : null;
      case 'plot':
        return onOpenPlot ? { icon: <CmPlotIcon size={15} />, onClick: onOpenPlot, disabled: false } : null;
      case 'undo':
        return onUndo ? { icon: <CmUndoIcon size={15} />, onClick: onUndo, disabled: !canUndo } : null;
      case 'redo':
        return onRedo ? { icon: <CmRedoIcon size={15} />, onClick: onRedo, disabled: !canRedo } : null;
      case 'palette':
        return { icon: <CmSearchIcon size={14} />, onClick: onOpenPalette, disabled: false };
      case 'export_dxf':
        return onExportDxf ? { icon: <CmSheetIcon size={14} />, onClick: onExportDxf, disabled: false } : null;
      case 'dimensions':
        return onOpenDimensions ? { icon: <CmPanelsIcon size={14} />, onClick: onOpenDimensions, disabled: false } : null;
      case 'layouts':
        return onOpenLayouts ? { icon: <CmSheetIcon size={14} />, onClick: onOpenLayouts, disabled: false } : null;
      case 'shortcuts':
        return onOpenShortcuts ? { icon: <CmCommandKeyIcon size={14} />, onClick: onOpenShortcuts, disabled: false } : null;
    }
  };

  return (
    <header
      className="relative z-50 h-10 px-2.5 flex items-center justify-between gap-3 bg-[var(--cm-surface-solid)] border-b border-[var(--cm-border)] text-[var(--cm-text)] shrink-0 select-none"
      style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
    >
      {/* Left: Brand Wordmark & Customizable Quick Access Toolbar */}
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

        <div ref={qatRef} className="relative hidden sm:flex items-center gap-0.5">
          {qatConfig.order.map((id) => {
            if (!qatConfig.visible[id]) return null;
            const meta = QAT_CATALOG.find((m) => m.id === id);
            const action = getQatAction(id);
            if (!meta || !action) return null;
            return (
              <button
                key={id}
                type="button"
                disabled={action.disabled}
                onClick={action.onClick}
                title={meta.shortcut ? `${meta.label} (${meta.shortcut})` : meta.label}
                aria-label={meta.label}
                className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] disabled:opacity-35 transition-colors"
              >
                {action.icon}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setQatMenuOpen((v) => !v)}
            aria-expanded={qatMenuOpen}
            aria-label="Customize Quick Access Toolbar"
            title="Customize Quick Access Toolbar"
            className={`w-5 h-7 rounded-md flex items-center justify-center transition-colors ${
              qatMenuOpen
                ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-accent)]'
                : 'text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
            }`}
          >
            <CmChevronDownIcon size={11} />
          </button>

          {qatMenuOpen && (
            <div className="cad-anim-menu absolute left-0 top-full mt-1.5 w-64 rounded-xl border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] shadow-[var(--cm-shadow)] p-2 z-[150]">
              <div className="px-1.5 pb-1.5 mb-1 border-b border-[var(--cm-border)] flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[var(--cm-text)]">
                  Quick Access Toolbar
                </span>
                <button
                  type="button"
                  onClick={() => setQatConfig(createDefaultQatConfig())}
                  className="text-[10.5px] text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)] flex items-center gap-1"
                >
                  <CmLayoutResetIcon size={11} />
                  <span>Reset</span>
                </button>
              </div>
              <div className="max-h-64 overflow-y-auto cad-scroll space-y-0.5">
                {qatConfig.order.map((id, idx) => {
                  const meta = QAT_CATALOG.find((m) => m.id === id);
                  if (!meta) return null;
                  const checked = qatConfig.visible[id];
                  const isAvailable = Boolean(getQatAction(id));
                  if (!isAvailable) return null;
                  return (
                    <div
                      key={id}
                      className="flex items-center justify-between gap-1 px-1.5 py-1 rounded-md hover:bg-[var(--cm-surface-hover)]"
                    >
                      <button
                        type="button"
                        onClick={() => setQatConfig((prev) => toggleQatItem(prev, id))}
                        className="flex-1 flex items-center gap-2 min-w-0 text-left text-[11.5px]"
                      >
                        <span className="w-4 flex items-center justify-center shrink-0 text-[var(--cm-accent)]">
                          {checked ? <CmCheckIcon size={12} /> : null}
                        </span>
                        <span className="truncate">{meta.label}</span>
                      </button>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => setQatConfig((prev) => moveQatItem(prev, id, -1))}
                          aria-label={`Move ${meta.label} left`}
                          className="w-5 h-5 rounded flex items-center justify-center text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)] disabled:opacity-25"
                        >
                          <CmArrowUpIcon size={10} />
                        </button>
                        <button
                          type="button"
                          disabled={idx === qatConfig.order.length - 1}
                          onClick={() => setQatConfig((prev) => moveQatItem(prev, id, 1))}
                          aria-label={`Move ${meta.label} right`}
                          className="w-5 h-5 rounded flex items-center justify-center text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)] disabled:opacity-25"
                        >
                          <CmChevronDownIcon size={10} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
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
            <div className="cad-anim-menu absolute right-0 top-full mt-1.5 w-60 rounded-lg border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] shadow-lg p-1.5 z-[130]">
              <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--cm-text-subtle)]">
                Interface Theme
              </div>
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
                  }}
                  className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-[11.5px] transition-colors ${
                    themePref === opt.id
                      ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-cyan)] font-semibold'
                      : 'text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
                  }`}
                >
                  {opt.icon}
                  <span>{opt.label}</span>
                  {themePref === opt.id && <CmCheckIcon size={11} className="ml-auto" />}
                </button>
              ))}

              {onChangeModelWorkspaceBg && (() => {
                const activeBg = resolveModelWorkspaceBg(modelWorkspaceBg);
                const isDefaultDark = activeBg === DEFAULT_MODEL_WORKSPACE_BG;
                return (
                  <>
                    <div className="h-px bg-[var(--cm-border)] my-1.5" />
                    <div className="px-2 pb-1 flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--cm-text-subtle)]">
                        Model Workspace Color
                      </span>
                      {!isDefaultDark && (
                        <button
                          type="button"
                          onClick={() => onChangeModelWorkspaceBg(null)}
                          className="text-[10px] text-[var(--cm-cyan)] hover:underline"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                    <div className="px-2 py-1 flex items-center gap-1.5">
                      {MODEL_WORKSPACE_BG_PRESETS.map((preset) => {
                        const selected = activeBg === preset.color;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            data-model-bg-preset={preset.id}
                            title={`${preset.label} (${preset.color})`}
                            aria-label={preset.label}
                            aria-pressed={selected}
                            onClick={() => onChangeModelWorkspaceBg(preset.id === 'obsidian' ? null : preset.color)}
                            style={{ backgroundColor: preset.color }}
                            className={`w-6 h-6 rounded-md border transition-transform hover:scale-105 ${
                              selected
                                ? 'border-[var(--cm-cyan)] ring-2 ring-[var(--cm-cyan)]/40'
                                : 'border-[var(--cm-border-strong)]'
                            }`}
                          />
                        );
                      })}
                    </div>
                    <label className="mt-1 px-2 py-1.5 rounded-md bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] flex items-center justify-between gap-2 cursor-pointer hover:border-[var(--cm-accent)]">
                      <span className="text-[11px] text-[var(--cm-text-muted)]">Custom Color</span>
                      <span className="flex items-center gap-1.5">
                        <span className="font-mono-cad text-[10.5px] uppercase text-[var(--cm-text)]">
                          {activeBg}
                        </span>
                        <input
                          type="color"
                          data-model-bg-picker="studio"
                          aria-label="Custom Model Workspace Color"
                          value={activeBg}
                          onChange={(e) => onChangeModelWorkspaceBg(e.target.value)}
                          className="w-5 h-5 p-0 border-0 bg-transparent rounded cursor-pointer"
                        />
                      </span>
                    </label>
                  </>
                );
              })()}
            </div>
          )}
        </div>

        {/* Native Electron Desktop Window Controls or Web Fullscreen Control */}
        {hasNativeControls ? (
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
        ) : (
          <div className="flex items-center pl-1 ml-0.5 border-l border-[var(--cm-border)]">
            <button
              type="button"
              onClick={() => void toggleBrowserFullscreen()}
              title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              aria-pressed={isFullscreen}
              className={`w-7 h-6 rounded flex items-center justify-center transition-colors ${
                isFullscreen
                  ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-cyan)]'
                  : 'text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
              }`}
            >
              {isFullscreen ? <CmExitFullscreenIcon size={12} /> : <CmFullscreenIcon size={12} />}
            </button>
          </div>
        )}
      </div>
    </header>
  );
};
