import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Settings,
  HelpCircle,
  ChevronUp,
  ChevronDown,
  Maximize,
  Menu,
  Maximize2,
  Minimize2,
  ScanSearch,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Lock,
  Unlock,
  SlidersHorizontal,
  PanelBottom,
  PanelTop,
  ExternalLink,
  X,
} from 'lucide-react';
import { CmGripLineIcon } from './studio/StudioIcons';
import { getCommandSuggestions, resolveCommandInput } from '../engine/commands';
import { COMMAND_DISPATCHER_CONFIG } from '../engine/commandDispatcher';
import { formatLinearValue, getUnitDefinition } from '../engine/units';
import { DEFAULT_ANNO_SCALES } from '../engine/templates';
import {
  formatViewportScaleLabel,
  getDocumentViewportScales,
  parseViewportScaleInput,
  type ViewportScaleOption,
} from '../engine/multiViewport';
import {
  DropdownDivider,
  DropdownItem,
  DropdownSection,
  PortalDropdown,
} from './UniversalWindow';
import type { CadCommandId, CommandDefinition } from '../engine/commands';
import {
  SELECTION_TYPE_FILTER_OPTIONS,
  type SelectionTypeFilter,
} from '../engine/selectionSystem';
import type { WorkspaceProfile } from '../engine/workspaceManager';
import type {
  DraftingSettings,
  OSnapMode,
  PaperViewport,
  Point2D,
  UnitName,
  VisualStyleId,
} from '../engine/types';

export interface CommandLogEntry {
  id: string;
  text: string;
  kind: 'command' | 'prompt' | 'info' | 'error';
}

export interface StatusBarVisibility {
  coords: boolean;
  snap: boolean;
  grid: boolean;
  ortho: boolean;
  polar: boolean;
  osnap: boolean;
  otrack: boolean;
  dynInput: boolean;
  lineweightDisplay: boolean;
  quickProps: boolean;
  selectionModes: boolean;
  annoScale: boolean;
  visualStyle: boolean;
  units: boolean;
  space: boolean;
  zoom: boolean;
  vpScale: boolean;
  workspace: boolean;
}

const DEFAULT_STATUS_VIS: StatusBarVisibility = {
  coords: true,
  snap: true,
  grid: true,
  ortho: true,
  polar: true,
  osnap: true,
  otrack: true,
  dynInput: true,
  lineweightDisplay: true,
  quickProps: true,
  selectionModes: true,
  annoScale: true,
  visualStyle: true,
  units: true,
  space: true,
  zoom: true,
  vpScale: true,
  workspace: true,
};

const STATUS_VIS_KEY = 'cadmaster_statusbar_vis_v1';

const OSNAP_ITEMS: Array<{ mode: OSnapMode; label: string }> = [
  { mode: 'endpoint', label: 'Endpoint' },
  { mode: 'midpoint', label: 'Midpoint' },
  { mode: 'center', label: 'Center' },
  { mode: 'node', label: 'Node / Point' },
  { mode: 'quadrant', label: 'Quadrant' },
  { mode: 'intersection', label: 'Intersection' },
  { mode: 'perpendicular', label: 'Perpendicular' },
  { mode: 'tangent', label: 'Tangent' },
  { mode: 'nearest', label: 'Nearest' },
  { mode: 'extension', label: 'Extension' },
  { mode: 'parallel', label: 'Parallel' },
];

const POLAR_ANGLES = [5, 10, 15, 22.5, 30, 45, 90];
const GRID_SPACING_PRESETS = [5, 10, 25, 50, 100, 250, 500, 1000];
const QUICK_UNITS: Array<{ unit: UnitName; label: string }> = [
  { unit: 'mm', label: 'Millimeters (mm)' },
  { unit: 'cm', label: 'Centimeters (cm)' },
  { unit: 'm', label: 'Meters (m)' },
  { unit: 'km', label: 'Kilometers (km)' },
  { unit: 'in', label: 'Inches (in)' },
  { unit: 'ft', label: 'Feet (ft)' },
  { unit: 'yd', label: 'Yards (yd)' },
  { unit: 'unitless', label: 'Unitless' },
];

const VISUAL_STYLE_OPTIONS: Array<{ id: VisualStyleId; short: string; label: string }> = [
  { id: '2d_wireframe', short: '2D Wire', label: '2D Wireframe' },
  { id: 'shaded_fills', short: 'Shaded', label: 'Shaded Fills' },
  { id: 'technical_blueprint', short: 'Blueprint', label: 'Technical Blueprint' },
  { id: 'monochrome_cad', short: 'Mono', label: 'Monochrome CAD' },
  { id: 'xray', short: 'X-Ray', label: 'X-Ray Translucent' },
  { id: 'high_contrast', short: 'Contrast', label: 'High Contrast' },
];

function loadStatusVisibility(): StatusBarVisibility {
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(STATUS_VIS_KEY) : null;
    if (!raw) return DEFAULT_STATUS_VIS;
    const parsed = JSON.parse(raw) as Partial<StatusBarVisibility>;
    return { ...DEFAULT_STATUS_VIS, ...parsed };
  } catch {
    return DEFAULT_STATUS_VIS;
  }
}

interface CommandAndStatusProps {
  logs: CommandLogEntry[];
  activePrompt: string;
  activeCommand: CadCommandId | null;
  promptOptions?: Array<{ label: string; value: string }>;
  onSubmitInput: (value: string) => void;
  onCancelCommand: () => void;
  onRepeatLastCommand: () => void;
  cursorWorld: Point2D;
  settings: DraftingSettings;
  annoScaleList?: Array<{ name: string; ratio: number }>;
  onToggleSetting: (key: keyof Pick<DraftingSettings, 'snap' | 'grid' | 'ortho' | 'polar' | 'osnap' | 'otrack' | 'dynInput' | 'lineweightDisplay' | 'selectionCycling' | 'lassoSelect'>) => void;
  onUpdateSettings?: (patch: Partial<DraftingSettings>) => void;
  onToggleOsnapMode?: (mode: OSnapMode) => void;
  onSetAllOsnapModes?: (enabled: boolean) => void;
  onExecuteCommand?: (cmd: CadCommandId) => void;
  quickPropsEnabled?: boolean;
  onToggleQuickProps?: () => void;
  isModelSpace: boolean;
  onToggleModelPaper: () => void;
  zoom: number;
  onOpenSettings: () => void;
  onOpenUnits?: () => void;
  compact?: boolean;
  directTypeEnabled?: boolean;
  multiSelectMode?: boolean;
  selectedCount?: number;
  onToggleMultiSelect?: () => void;
  isolatedHiddenCount?: number;
  touchCrosshairMode?: boolean;
  onToggleTouchCrosshair?: () => void;
  onOpenGuide?: () => void;
  spaceBadgeLabel?: string;
  coordReadoutRef?: React.RefObject<HTMLDivElement | null>;
  showCommandLine?: boolean;
  cleanScreen?: boolean;
  onToggleCleanScreen?: () => void;
  onOpenSystemModal?: (modal: 'cannoscale' | 'visualstyles' | 'group') => void;
  onToggleExtendedSetting?: (key: 'pickStyleGroup' | 'showMarkups') => void;
  workspaceProfiles?: WorkspaceProfile[];
  activeWorkspaceId?: string;
  workspaceMode?: 'edit' | 'fastview';
  onSelectWorkspaceProfile?: (profileId: string) => void;
  onOpenWorkspaceSaveAs?: () => void;
  onOpenWorkspaceSettings?: () => void;
  onOpenWorkspaceCustomize?: () => void;
  inPaperLayout?: boolean;
  activePaperViewport?: PaperViewport | null;
  isViewportMaximized?: boolean;
  viewportScaleList?: ViewportScaleOption[];
  onChangeViewportScale?: (modelScale: number) => void;
  onToggleViewportLock?: () => void;
  onToggleViewportMaximize?: () => void;
  commandLineDock?: 'bottom' | 'top' | 'floating';
  commandLineExpanded?: boolean;
  commandLineHeight?: number;
  commandLineFloatX?: number;
  commandLineFloatY?: number;
  commandLineFloatWidth?: number;
  onChangeCommandLineDock?: (dock: 'bottom' | 'top' | 'floating') => void;
  onToggleCommandLineExpanded?: () => void;
  onChangeCommandLineHeight?: (height: number) => void;
  onStartDragCommandLine?: (clientX: number, clientY: number, grabOffsetX: number, grabOffsetY: number) => void;
  onChangeCommandLineFloatWidth?: (width: number) => void;
  onToggleCommandLineVisible?: () => void;
  locked?: boolean;
  onToggleLockUi?: () => void;
  showStatusBar?: boolean;
  onOpenUiManager?: () => void;
  selectionTypeFilter?: SelectionTypeFilter;
  onChangeSelectionTypeFilter?: (filter: SelectionTypeFilter) => void;
  onSelectAllVisible?: () => void;
  onInvertSelection?: () => void;
  onIsolateSelectedLayers?: () => void;
  onRestoreIsolatedLayers?: () => void;
  onChangeUnits?: (units: UnitName, scaleGeometry: boolean) => void;
}

type StatusMenuId = 'snap' | 'polar' | 'osnap' | 'anno' | 'vpScale' | 'visual' | 'units' | 'zoom' | 'workspace' | 'isolate' | 'customize';

export const CommandAndStatus: React.FC<CommandAndStatusProps> = ({
  logs,
  activePrompt,
  activeCommand,
  promptOptions,
  onSubmitInput,
  onCancelCommand,
  onRepeatLastCommand,
  cursorWorld,
  settings,
  annoScaleList,
  onToggleSetting,
  onUpdateSettings,
  onToggleOsnapMode,
  onSetAllOsnapModes,
  onExecuteCommand,
  quickPropsEnabled = true,
  onToggleQuickProps,
  isModelSpace,
  onToggleModelPaper,
  zoom,
  onOpenSettings,
  onOpenUnits,
  compact = false,
  directTypeEnabled = true,
  multiSelectMode = false,
  selectedCount = 0,
  onToggleMultiSelect,
  isolatedHiddenCount = 0,
  touchCrosshairMode = false,
  onToggleTouchCrosshair,
  onOpenGuide,
  spaceBadgeLabel,
  coordReadoutRef,
  showCommandLine = true,
  cleanScreen = false,
  onToggleCleanScreen,
  onOpenSystemModal,
  onToggleExtendedSetting,
  workspaceProfiles,
  activeWorkspaceId = 'drafting',
  workspaceMode = 'edit',
  onSelectWorkspaceProfile,
  onOpenWorkspaceSaveAs,
  onOpenWorkspaceSettings,
  onOpenWorkspaceCustomize,
  inPaperLayout = false,
  activePaperViewport = null,
  isViewportMaximized = false,
  viewportScaleList,
  onChangeViewportScale,
  onToggleViewportLock,
  onToggleViewportMaximize,
  commandLineDock = 'bottom',
  commandLineExpanded,
  commandLineHeight = 132,
  commandLineFloatX = 120,
  commandLineFloatY = 420,
  commandLineFloatWidth = 680,
  onChangeCommandLineDock,
  onToggleCommandLineExpanded,
  onChangeCommandLineHeight,
  onStartDragCommandLine,
  onChangeCommandLineFloatWidth,
  onToggleCommandLineVisible,
  locked = false,
  onToggleLockUi,
  showStatusBar = true,
  onOpenUiManager,
  selectionTypeFilter = 'all',
  onChangeSelectionTypeFilter,
  onSelectAllVisible,
  onInvertSelection,
  onIsolateSelectedLayers,
  onRestoreIsolatedLayers,
  onChangeUnits,
}) => {
  const cmdBarRef = useRef<HTMLDivElement | null>(null);
  const [input, setInput] = useState('');
  const [historyIdx, setHistoryIdx] = useState(-1);
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [historyDrawerOpen, setHistoryDrawerOpen] = useState(false);
  const [selectedSuggestionIdx, setSelectedSuggestionIdx] = useState(0);
  const [suggestionNavigated, setSuggestionNavigated] = useState(false);
  const [vis, setVis] = useState<StatusBarVisibility>(loadStatusVisibility);
  const [statusMenu, setStatusMenu] = useState<{ id: StatusMenuId; anchor: HTMLElement } | null>(null);
  const [customVpScaleInput, setCustomVpScaleInput] = useState('');
  const [scaleGeometryOnUnitChange, setScaleGeometryOnUnitChange] = useState(true);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const scales = annoScaleList && annoScaleList.length > 0 ? annoScaleList : DEFAULT_ANNO_SCALES;

  const updateVis = useCallback((patch: Partial<StatusBarVisibility>) => {
    setVis((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(STATUS_VIS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors in restricted browsing contexts.
      }
      return next;
    });
  }, []);

  const toggleStatusMenu = (id: StatusMenuId, anchor: HTMLElement) => {
    setStatusMenu((prev) => (prev?.id === id ? null : { id, anchor }));
  };

  const suggestions: CommandDefinition[] =
    !activeCommand && input.trim().length > 0 ? getCommandSuggestions(input) : [];
  const activeSuggestionIdx =
    suggestions.length > 0 ? Math.max(0, Math.min(selectedSuggestionIdx, suggestions.length - 1)) : 0;

  const latestLog = logs.length > 0 ? logs[logs.length - 1] : null;

  useEffect(() => {
    setSelectedSuggestionIdx(0);
    setSuggestionNavigated(false);
  }, [input]);

  useEffect(() => {
    if (!directTypeEnabled || compact) return;
    const onWindowKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (inInput) return;
      if (e.key.length === 1 && /^[a-zA-Z0-9@<.,\-_+*/]$/.test(e.key)) {
        e.preventDefault();
        setInput((prev) => prev + e.key);
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onWindowKeyDown);
    return () => window.removeEventListener('keydown', onWindowKeyDown);
  }, [compact, directTypeEnabled]);

  const submit = (val: string) => {
    const trimmed = val.trim();
    if (!trimmed) {
      if (activeCommand) {
        onSubmitInput('');
      } else {
        onRepeatLastCommand();
      }
      return;
    }
    let commandToSend = trimmed;
    if (!activeCommand && suggestions.length > 0) {
      const picked = suggestions[activeSuggestionIdx];
      if (picked && (suggestionNavigated || !resolveCommandInput(trimmed))) {
        commandToSend = picked.id;
      }
    }
    setCmdHistory((prev) => [commandToSend, ...prev.slice(0, 49)]);
    setHistoryIdx(-1);
    setSelectedSuggestionIdx(0);
    setSuggestionNavigated(false);
    setInput('');
    onSubmitInput(commandToSend);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const isSpace = e.key === ' ' || e.code === 'Space';
    if ((e.key === 'Enter' || isSpace) && !e.nativeEvent.isComposing) {
      e.preventDefault();
      e.stopPropagation();
      submit(input);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setInput('');
      setSuggestionNavigated(false);
      onCancelCommand();
    } else if (e.key === 'Tab' && suggestions.length > 0) {
      e.preventDefault();
      setInput(suggestions[activeSuggestionIdx].id);
      setSuggestionNavigated(false);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (suggestions.length > 0) {
        setSelectedSuggestionIdx((prev) => (prev - 1 + suggestions.length) % suggestions.length);
        setSuggestionNavigated(true);
      } else {
        const nextIdx = Math.min(cmdHistory.length - 1, historyIdx + 1);
        if (cmdHistory[nextIdx] !== undefined) {
          setHistoryIdx(nextIdx);
          setInput(cmdHistory[nextIdx]);
        }
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (suggestions.length > 0) {
        setSelectedSuggestionIdx((prev) => (prev + 1) % suggestions.length);
        setSuggestionNavigated(true);
      } else {
        const nextIdx = historyIdx - 1;
        if (nextIdx < 0) {
          setHistoryIdx(-1);
          setInput('');
        } else if (cmdHistory[nextIdx] !== undefined) {
          setHistoryIdx(nextIdx);
          setInput(cmdHistory[nextIdx]);
        }
      }
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextVal = e.target.value;
    const native = e.nativeEvent as InputEvent | undefined;
    if (
      native?.inputType === 'insertText' &&
      native.data === ' ' &&
      nextVal.endsWith(' ')
    ) {
      submit(nextVal.slice(0, -1));
      return;
    }
    setInput(nextVal);
  };

  const fmtOpts = { ...settings, includeUnitSuffix: false };
  const unitBadgeFormat =
    settings.linearUnitFormat === 'Architectural'
      ? 'Arch'
      : settings.linearUnitFormat === 'Engineering'
        ? 'Eng'
        : settings.linearUnitFormat === 'Fractional'
          ? 'Frac'
          : settings.linearUnitFormat === 'Scientific'
            ? 'Sci'
            : 'Dec';
  const unitBadgeText = `${getUnitDefinition(settings.units).shortLabel} · ${unitBadgeFormat}${
    settings.dualUnits ? ' [Dual]' : ''
  }`;
  const currentVisual =
    VISUAL_STYLE_OPTIONS.find((v) => v.id === (settings.visualStyle || '2d_wireframe')) ||
    VISUAL_STYLE_OPTIONS[0];

  const renderStatusMenuBody = () => {
    if (!statusMenu) return null;
    const close = () => setStatusMenu(null);

    if (statusMenu.id === 'snap') {
      return (
        <>
          <DropdownSection label="Snap & Grid Spacing" />
          {GRID_SPACING_PRESETS.map((sp) => (
            <DropdownItem
              key={sp}
              label={`${sp} ${getUnitDefinition(settings.units).shortLabel}`}
              checked={settings.snapSpacing === sp}
              onClick={() => {
                onUpdateSettings?.({ snapSpacing: sp, gridSpacing: sp });
                close();
              }}
            />
          ))}
          <DropdownDivider />
          <DropdownItem
            icon={<Settings size={11} />}
            label="Snap & Grid Settings..."
            onClick={() => {
              onOpenSettings();
              close();
            }}
          />
        </>
      );
    }

    if (statusMenu.id === 'polar') {
      return (
        <>
          <DropdownSection label="Polar Increment Angle" />
          {POLAR_ANGLES.map((ang) => (
            <DropdownItem
              key={ang}
              label={`${ang}°`}
              checked={settings.polarAngle === ang}
              onClick={() => {
                onUpdateSettings?.({ polarAngle: ang, polar: true });
                close();
              }}
            />
          ))}
        </>
      );
    }

    if (statusMenu.id === 'osnap') {
      return (
        <>
          <DropdownSection label="Running Object Snaps" />
          {OSNAP_ITEMS.map((item) => (
            <DropdownItem
              key={item.mode}
              label={item.label}
              checked={Boolean(settings.osnapModes?.[item.mode])}
              onClick={() => {
                if (onToggleOsnapMode) {
                  onToggleOsnapMode(item.mode);
                } else if (onUpdateSettings) {
                  onUpdateSettings({
                    osnapModes: {
                      ...settings.osnapModes,
                      [item.mode]: !settings.osnapModes?.[item.mode],
                    },
                  });
                }
              }}
            />
          ))}
          <DropdownDivider />
          <div className="flex items-center gap-1 px-2 py-1">
            <button
              type="button"
              onClick={() => onSetAllOsnapModes?.(true)}
              className="flex-1 py-0.5 rounded-xs bg-[#132844] hover:bg-[#38bdf8] hover:text-[#0f172a] text-[10px] text-[#e2e8f0]"
            >
              Select All
            </button>
            <button
              type="button"
              onClick={() => onSetAllOsnapModes?.(false)}
              className="flex-1 py-0.5 rounded-xs bg-[#0e2036] hover:bg-[#132844] text-[10px] text-[#94a3b8] hover:text-white"
            >
              Clear All
            </button>
          </div>
        </>
      );
    }

    if (statusMenu.id === 'anno') {
      return (
        <>
          <DropdownSection label="Annotation Scale" />
          {scales.map((sc) => (
            <DropdownItem
              key={`${sc.name}-${sc.ratio}`}
              label={sc.name}
              hint={`×${sc.ratio}`}
              checked={(settings.annoScale || '1:1') === sc.name}
              onClick={() => {
                onUpdateSettings?.({ annoScale: sc.name, annoScaleRatio: sc.ratio });
                close();
              }}
            />
          ))}
          {onOpenSystemModal && (
            <>
              <DropdownDivider />
              <DropdownItem
                label="Custom Scale List..."
                hint="CANNOSCALE"
                onClick={() => {
                  onOpenSystemModal('cannoscale');
                  close();
                }}
              />
            </>
          )}
        </>
      );
    }

    if (statusMenu.id === 'vpScale' && activePaperViewport) {
      const vpLocked = Boolean(activePaperViewport.locked);
      const applyCustom = () => {
        const parsed = parseViewportScaleInput(customVpScaleInput);
        if (parsed && parsed > 0) {
          onChangeViewportScale?.(parsed);
          setCustomVpScaleInput('');
          close();
        }
      };
      return (
        <>
          <DropdownSection
            label={`VP Scale · ${activePaperViewport.name || 'Viewport'}${vpLocked ? ' (Locked)' : ''}`}
          />
          {vpLocked && (
            <div className="px-2.5 py-1.5 text-[10.5px] text-[#fbbf24] bg-[#f59e0b]/10 border-b border-[#1b3456] flex items-center justify-between gap-2">
              <span>Viewport locked</span>
              {onToggleViewportLock && (
                <button
                  type="button"
                  onClick={() => onToggleViewportLock()}
                  className="px-1.5 py-0.5 rounded bg-[#f59e0b]/25 hover:bg-[#f59e0b]/40 text-[#fde68a] font-semibold"
                >
                  Unlock
                </button>
              )}
            </div>
          )}
          {getDocumentViewportScales(viewportScaleList).map((opt) => (
            <DropdownItem
              key={opt.label}
              label={opt.label}
              hint={`×${Number(opt.modelScale.toFixed(4))}`}
              disabled={vpLocked}
              checked={Math.abs(activePaperViewport.modelScale - opt.modelScale) < 1e-6}
              onClick={() => {
                onChangeViewportScale?.(opt.modelScale);
                close();
              }}
            />
          ))}
          <DropdownDivider />
          <div className="px-2 py-1.5 flex items-center gap-1">
            <input
              type="text"
              value={customVpScaleInput}
              disabled={vpLocked}
              onChange={(e) => setCustomVpScaleInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  applyCustom();
                }
              }}
              placeholder="1:75 or 1/50xp"
              className="flex-1 min-w-0 px-1.5 py-0.5 rounded bg-[#071120] border border-[#1b3456] text-[11px] font-mono-cad text-white disabled:opacity-50"
            />
            <button
              type="button"
              disabled={vpLocked}
              onClick={applyCustom}
              className="px-2 py-0.5 rounded bg-[#38bdf8]/20 hover:bg-[#38bdf8] hover:text-[#0f172a] text-[#38bdf8] text-[10.5px] font-semibold disabled:opacity-40"
            >
              Set
            </button>
          </div>
        </>
      );
    }

    if (statusMenu.id === 'visual') {
      return (
        <>
          <DropdownSection label="Visual Style" />
          {VISUAL_STYLE_OPTIONS.map((vs) => (
            <DropdownItem
              key={vs.id}
              label={vs.label}
              checked={(settings.visualStyle || '2d_wireframe') === vs.id}
              onClick={() => {
                onUpdateSettings?.({ visualStyle: vs.id });
                close();
              }}
            />
          ))}
          {onOpenSystemModal && (
            <>
              <DropdownDivider />
              <DropdownItem
                label="Visual Styles Manager..."
                hint="VS"
                onClick={() => {
                  onOpenSystemModal('visualstyles');
                  close();
                }}
              />
            </>
          )}
        </>
      );
    }

    if (statusMenu.id === 'units') {
      return (
        <>
          <DropdownSection label="Drawing Insertion Units" />
          {onChangeUnits && (
            <div className="px-2 py-1.5 flex items-center gap-1 border-b border-[#1b3456]/70">
              <button
                type="button"
                onClick={() => setScaleGeometryOnUnitChange(true)}
                className={`flex-1 h-5 rounded text-[10px] font-semibold transition-colors ${
                  scaleGeometryOnUnitChange
                    ? 'bg-[#38bdf8] text-[#0f172a]'
                    : 'bg-[#071120] text-[#94a3b8] border border-[#1b3456] hover:text-white'
                }`}
              >
                Scale Geometry
              </button>
              <button
                type="button"
                onClick={() => setScaleGeometryOnUnitChange(false)}
                className={`flex-1 h-5 rounded text-[10px] font-semibold transition-colors ${
                  !scaleGeometryOnUnitChange
                    ? 'bg-[#38bdf8] text-[#0f172a]'
                    : 'bg-[#071120] text-[#94a3b8] border border-[#1b3456] hover:text-white'
                }`}
              >
                Label Only
              </button>
            </div>
          )}
          {QUICK_UNITS.map((u) => (
            <DropdownItem
              key={u.unit}
              label={u.label}
              checked={settings.units === u.unit}
              onClick={() => {
                if (onChangeUnits && u.unit !== settings.units) {
                  onChangeUnits(u.unit, scaleGeometryOnUnitChange);
                } else {
                  onUpdateSettings?.({
                    units: u.unit,
                    measurementSystem: u.unit === 'in' || u.unit === 'ft' || u.unit === 'yd' ? 'imperial' : 'metric',
                  });
                }
                close();
              }}
            />
          ))}
          {onOpenUnits && (
            <>
              <DropdownDivider />
              <DropdownItem
                label="Units & Conversion..."
                hint="UN"
                onClick={() => {
                  onOpenUnits();
                  close();
                }}
              />
            </>
          )}
        </>
      );
    }

    if (statusMenu.id === 'zoom') {
      return (
        <>
          <DropdownSection label="Viewport Zoom" />
          <DropdownItem icon={<Maximize2 size={11} className="text-[#fde68a]" />} label="Zoom Extents" hint="ZE" onClick={() => { onExecuteCommand?.('ZOOM_EXTENTS'); close(); }} />
          <DropdownItem icon={<ScanSearch size={11} className="text-[#38bdf8]" />} label="Zoom Window" hint="ZW" onClick={() => { onExecuteCommand?.('ZOOM_WINDOW'); close(); }} />
          <DropdownItem icon={<ZoomIn size={11} />} label="Zoom In" hint="ZI" onClick={() => { onExecuteCommand?.('ZOOM_IN'); close(); }} />
          <DropdownItem icon={<ZoomOut size={11} />} label="Zoom Out" hint="ZO" onClick={() => { onExecuteCommand?.('ZOOM_OUT'); close(); }} />
        </>
      );
    }

    if (statusMenu.id === 'workspace') {
      const profiles = workspaceProfiles || [];
      return (
        <>
          <DropdownSection label="Workspace Switching" />
          {profiles.map((ws) => (
            <DropdownItem
              key={ws.id}
              label={ws.name}
              hint={ws.builtIn ? undefined : 'Custom'}
              checked={workspaceMode === 'edit' && activeWorkspaceId === ws.id}
              onClick={() => {
                onSelectWorkspaceProfile?.(ws.id);
                close();
              }}
            />
          ))}
          <DropdownDivider />
          <DropdownItem
            label="Save Current As..."
            onClick={() => {
              close();
              if (onOpenWorkspaceSaveAs) onOpenWorkspaceSaveAs();
              else onExecuteCommand?.('WSSAVE');
            }}
          />
          <DropdownItem
            label="Workspace Settings..."
            onClick={() => {
              close();
              if (onOpenWorkspaceSettings) onOpenWorkspaceSettings();
              else onExecuteCommand?.('WSSETTINGS');
            }}
          />
          <DropdownItem
            label="Customize..."
            onClick={() => {
              close();
              if (onOpenWorkspaceCustomize) onOpenWorkspaceCustomize();
              else onExecuteCommand?.('CUI');
            }}
          />
        </>
      );
    }

    if (statusMenu.id === 'isolate') {
      return (
        <>
          <DropdownSection label="Object Isolation & Selection" />
          <DropdownItem
            label="Isolate Selected Objects"
            hint="ISOLATE"
            disabled={selectedCount === 0}
            onClick={() => {
              onExecuteCommand?.('ISOLATEOBJECTS');
              close();
            }}
          />
          <DropdownItem
            label="Hide Selected Objects"
            hint="HIDEOBJ"
            disabled={selectedCount === 0}
            onClick={() => {
              onExecuteCommand?.('HIDEOBJECTS');
              close();
            }}
          />
          <DropdownItem
            label={`End Object Isolation${isolatedHiddenCount > 0 ? ` (${isolatedHiddenCount} hidden)` : ''}`}
            hint="UNISOLATE"
            disabled={isolatedHiddenCount === 0}
            onClick={() => {
              onExecuteCommand?.('UNISOLATEOBJECTS');
              close();
            }}
          />
          <DropdownDivider />
          <DropdownItem
            label="Object Selection Filters..."
            hint="FI"
            onClick={() => {
              onExecuteCommand?.('FILTER');
              close();
            }}
          />
          <DropdownItem
            label="Quick Select..."
            hint="QS"
            onClick={() => {
              onExecuteCommand?.('QSELECT');
              close();
            }}
          />
          <DropdownItem
            label="Select Similar"
            hint="SS"
            disabled={selectedCount === 0}
            onClick={() => {
              onExecuteCommand?.('SELECTSIMILAR');
              close();
            }}
          />
        </>
      );
    }

    // customize
    const toggleItems: Array<{ key: keyof StatusBarVisibility; label: string }> = [
      { key: 'coords', label: 'Coordinates (X, Y, Z)' },
      { key: 'snap', label: 'Grid Snap (SNAP)' },
      { key: 'grid', label: 'Grid Display (GRID)' },
      { key: 'ortho', label: 'Ortho Mode (ORTHO)' },
      { key: 'polar', label: 'Polar Tracking (POLAR)' },
      { key: 'osnap', label: 'Object Snap (OSNAP)' },
      { key: 'otrack', label: 'Snap Tracking (OTRACK)' },
      { key: 'dynInput', label: 'Dynamic Input (DYN)' },
      { key: 'lineweightDisplay', label: 'Lineweight (LWT)' },
      { key: 'quickProps', label: 'Quick Properties (QP)' },
      { key: 'selectionModes', label: 'Selection & Markup Modes' },
      { key: 'annoScale', label: 'Annotation Scale' },
      { key: 'vpScale', label: 'Viewport Scale & Lock' },
      { key: 'visualStyle', label: 'Visual Style' },
      { key: 'units', label: 'Drawing Units' },
      { key: 'space', label: 'Model / Paper Space' },
      { key: 'zoom', label: 'Zoom Percentage' },
      { key: 'workspace', label: 'Workspace Switching' },
    ];
    return (
      <>
        <DropdownSection label="Status Bar Customization" />
        {toggleItems.map((it) => (
          <DropdownItem
            key={it.key}
            label={it.label}
            checked={vis[it.key]}
            onClick={() => updateVis({ [it.key]: !vis[it.key] })}
          />
        ))}
        <DropdownDivider />
        <DropdownItem
          icon={<RotateCcw size={11} />}
          label="Show All Controls"
          onClick={() => {
            updateVis(DEFAULT_STATUS_VIS);
            close();
          }}
        />
      </>
    );
  };

  const effectiveExpanded =
    commandLineExpanded !== undefined ? commandLineExpanded : historyDrawerOpen;
  const toggleCmdExpanded = () => {
    if (onToggleCommandLineExpanded) {
      onToggleCommandLineExpanded();
    } else {
      setHistoryDrawerOpen((v) => !v);
    }
  };

  const startCmdResizeY = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!onChangeCommandLineHeight || (e.button !== 0 && e.pointerType === 'mouse')) return;
    e.preventDefault();
    e.stopPropagation();
    const startY = e.clientY;
    const startH = commandLineHeight;
    const isTop = commandLineDock === 'top';
    let rafId = 0;
    let pending = startH;
    const flush = () => {
      rafId = 0;
      onChangeCommandLineHeight(Math.max(72, Math.min(360, Math.round(pending))));
    };
    const onMove = (ev: PointerEvent) => {
      const delta = isTop ? ev.clientY - startY : startY - ev.clientY;
      pending = startH + delta;
      if (!rafId) rafId = window.requestAnimationFrame(flush);
    };
    const onUp = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      onChangeCommandLineHeight(Math.max(72, Math.min(360, Math.round(pending))));
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const startCmdDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (locked || !onStartDragCommandLine || (e.button !== 0 && e.pointerType === 'mouse')) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const rect = cmdBarRef.current?.getBoundingClientRect();
    const ox = rect ? Math.max(12, Math.min(rect.width - 12, startX - rect.left)) : 40;
    const oy = rect ? Math.max(8, Math.min(rect.height - 8, startY - rect.top)) : 12;
    let started = false;
    const onMove = (ev: PointerEvent) => {
      if (started) return;
      if (Math.hypot(ev.clientX - startX, ev.clientY - startY) >= 5) {
        started = true;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        onStartDragCommandLine(ev.clientX, ev.clientY, ox, oy);
      }
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const isCmdFloating = commandLineDock === 'floating';
  const isCmdTop = commandLineDock === 'top';
  const commandContainerStyle: React.CSSProperties | undefined = isCmdFloating
    ? {
        position: 'fixed',
        left: Math.max(8, commandLineFloatX),
        top: Math.max(40, commandLineFloatY),
        width: Math.min(commandLineFloatWidth, typeof window !== 'undefined' ? window.innerWidth - 16 : commandLineFloatWidth),
        zIndex: 42,
      }
    : isCmdTop
      ? {
          position: 'fixed',
          left: 12,
          right: 12,
          top: 34,
          zIndex: 35,
        }
      : undefined;

  return (
    <div className="bg-[#0a1728] border-t border-[#1b3456] select-none shrink-0 relative">
      {/* Dockable / Draggable / Resizable / Expandable Command Line */}
      {showCommandLine && (
        <div
          ref={cmdBarRef}
          style={commandContainerStyle}
          data-command-dock={commandLineDock}
          className={
            isCmdFloating
              ? 'bg-[#0a1728]/96 border border-[#2c5286] rounded shadow-2xl overflow-visible'
              : isCmdTop
                ? 'bg-[#0a1728]/96 border border-[#23416b] rounded shadow-2xl overflow-visible'
                : 'relative'
          }
        >
          {/* Vertical Resize Handle (Bottom / Floating docked) */}
          {effectiveExpanded && !isCmdTop && onChangeCommandLineHeight && (
            <div
              onPointerDown={startCmdResizeY}
              title="Drag to resize command history height"
              className="h-1.5 w-full cursor-ns-resize bg-[#0e2036] hover:bg-[#38bdf8]/60 transition-colors flex items-center justify-center"
            >
              <span className="w-8 h-0.5 rounded bg-[#1a3558]" />
            </div>
          )}

          {/* Expandable Command History Log Drawer (inline or overlay) */}
          {effectiveExpanded && (
            <div
              style={{ height: commandLineHeight }}
              className={`overflow-y-auto cad-scroll bg-[#081323]/98 px-3 py-1.5 font-mono-cad text-[11px] space-y-0.5 ${
                isCmdTop ? 'order-3 border-t border-[#1b3456]' : 'border-b border-[#1b3456]'
              }`}
            >
              {logs.slice(-40).map((entry) => (
                <div
                  key={entry.id}
                  className={
                    entry.kind === 'error'
                      ? 'text-[#f87171]'
                      : entry.kind === 'command'
                        ? 'text-[#38bdf8]'
                        : entry.kind === 'prompt'
                          ? 'text-[#fde68a]'
                          : 'text-[#cbd5e1]'
                  }
                >
                  {entry.text}
                </div>
              ))}
            </div>
          )}

          {/* Autocomplete Popup */}
          {suggestions.length > 0 && (
            <div
              className={`absolute left-2 z-40 w-72 bg-[#0a1728] border border-[#23416b] rounded shadow-xl overflow-hidden ${
                isCmdTop ? 'top-full mt-1' : 'bottom-full mb-1'
              }`}
            >
              {suggestions.map((cmd, idx) => {
                const isActiveRow = idx === activeSuggestionIdx;
                return (
                  <button
                    key={cmd.id}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => {
                      setSelectedSuggestionIdx(idx);
                      setSuggestionNavigated(true);
                    }}
                    onClick={() => {
                      setInput('');
                      setSuggestionNavigated(false);
                      onSubmitInput(cmd.id);
                      inputRef.current?.focus();
                    }}
                    className={`w-full px-2.5 py-1.5 text-left text-xs flex items-center justify-between border-b border-[#1b3456] last:border-0 transition-colors ${
                      isActiveRow
                        ? 'bg-[#132844] text-white'
                        : 'hover:bg-[#0e2036]'
                    }`}
                  >
                    <div>
                      <span className="font-semibold text-[#38bdf8]">{cmd.id}</span>
                      <span className="text-[#94a3b8] ml-2">{cmd.label}</span>
                    </div>
                    <span className="text-[10px] font-mono-cad text-[#64748b]">
                      {cmd.aliases[0] || cmd.id}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Contextual Quick Chip Aliases (Touch / Android / Fast Dispatch) */}
          <div
            data-testid="command-quick-chips"
            className="flex items-center gap-1 px-2 py-0.5 bg-[#081323] border-b border-[#1b3456] overflow-x-auto no-scrollbar"
          >
            {COMMAND_DISPATCHER_CONFIG.quickChips.map((chip) => {
              const isCivilChip = chip.context === 'civil3d_rail_highway';
              const inCivil = activeWorkspaceId === 'world3d';
              const isEsc = chip.alias === 'ESC';
              return (
                <button
                  key={chip.id}
                  type="button"
                  title={`${chip.label} (${chip.commandId})`}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isEsc) {
                      onCancelCommand();
                    } else {
                      onSubmitInput(chip.alias);
                    }
                    inputRef.current?.focus();
                  }}
                  className={`px-1.5 py-0.5 rounded-xs font-mono-cad text-[10px] font-semibold border whitespace-nowrap shrink-0 transition-colors ${
                    isEsc
                      ? 'bg-[#0a1728] border-[#5c2c35] text-[#fca5a5] hover:bg-[#ef4444] hover:text-white'
                      : isCivilChip && inCivil
                        ? 'bg-[#0e2036] border-[#0284c7] text-[#7dd3fc] hover:bg-[#0284c7] hover:text-white'
                        : isCivilChip
                          ? 'bg-[#0a1728] border-[#1b3456] text-[#93c5fd] hover:bg-[#132844] hover:text-white'
                          : 'bg-[#0e2036] border-[#1b3456] text-[#e2e8f0] hover:bg-[#38bdf8] hover:text-[#0f172a]'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          {/* Active Command Input Bar */}
          <div
            onClick={() => inputRef.current?.focus()}
            className={`flex items-center gap-1.5 px-2 py-1 bg-[#0a1728] cursor-text ${
              !isCmdFloating && !isCmdTop ? 'border-b border-[#1b3456]' : ''
            }`}
          >
            {/* Drag Handle for Docking / Floating Command Line */}
            {onStartDragCommandLine && (
              <div
                onPointerDown={startCmdDrag}
                onClick={(e) => e.stopPropagation()}
                title={
                  locked
                    ? 'Command Line locked (LOCKUI)'
                    : 'Drag Command Line to dock Bottom, Top, or Float'
                }
                className={`p-0.5 rounded-xs shrink-0 ${
                  locked
                    ? 'text-[#f59e0b]/80 cursor-default'
                    : 'text-[#64748b] hover:text-white cursor-grab active:cursor-grabbing'
                }`}
              >
                {locked ? <Lock size={11} /> : <CmGripLineIcon size={15} orientation="vertical" />}
              </div>
            )}
            <span className="px-1.5 py-0.5 rounded-xs bg-[#0e2036] border border-[#23416b] font-mono-cad text-[10px] font-bold text-[#38bdf8] shrink-0">
              &gt;_
            </span>
            <span className="font-mono-cad text-[11px] font-semibold text-[#cbd5e1] whitespace-nowrap shrink-0">
              {activeCommand ? `${activeCommand}:` : 'Type a command'}
            </span>
            {activeCommand && (
              <span className="text-[11px] text-[#e2e8f0] truncate max-w-[32vw]">
                {activePrompt}
              </span>
            )}
            {promptOptions && promptOptions.length > 0 && (
              <div className="flex items-center gap-1 shrink-0">
                {promptOptions.map((opt) => (
                  <button
                    key={opt.value + opt.label}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={(e) => {
                      e.stopPropagation();
                      e.currentTarget.blur();
                      onSubmitInput(opt.value);
                    }}
                    className="px-1.5 py-0.5 text-[10px] font-medium bg-[#132844] hover:bg-[#38bdf8] hover:text-[#0f172a] text-[#fde68a] border border-[#23416b] rounded transition-colors whitespace-nowrap"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              placeholder={
                activeCommand
                  ? 'Coordinate (500,200 or @300<45), distance, or Enter'
                  : 'LINE, L, CIRCLE, MOVE, DLI, UIMANAGER, LOCKUI...'
              }
              className="flex-1 min-w-0 bg-transparent text-xs font-mono-cad text-white placeholder-[#64748b] focus:outline-none"
            />
            {!compact && latestLog && !activeCommand && latestLog.kind === 'error' && (
              <span className="text-[10.5px] font-mono-cad text-[#f87171] truncate max-w-[26vw] shrink-0">
                {latestLog.text}
              </span>
            )}
            <div
              className="flex items-center gap-0.5 shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              {onChangeCommandLineDock && !compact && (
                <>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onChangeCommandLineDock('bottom')}
                    title="Dock Command Line Bottom"
                    aria-label="Dock Command Line Bottom"
                    className={`p-0.5 rounded-xs ${
                      commandLineDock === 'bottom'
                        ? 'text-[#38bdf8] bg-[#132844]'
                        : 'text-[#64748b] hover:text-white hover:bg-[#132844]'
                    }`}
                  >
                    <PanelBottom size={11} />
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onChangeCommandLineDock('floating')}
                    title="Float Command Line"
                    aria-label="Float Command Line"
                    className={`p-0.5 rounded-xs ${
                      commandLineDock === 'floating'
                        ? 'text-[#38bdf8] bg-[#132844]'
                        : 'text-[#64748b] hover:text-white hover:bg-[#132844]'
                    }`}
                  >
                    <ExternalLink size={10} />
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onChangeCommandLineDock('top')}
                    title="Dock Command Line Top"
                    aria-label="Dock Command Line Top"
                    className={`p-0.5 rounded-xs ${
                      commandLineDock === 'top'
                        ? 'text-[#38bdf8] bg-[#132844]'
                        : 'text-[#64748b] hover:text-white hover:bg-[#132844]'
                    }`}
                  >
                    <PanelTop size={11} />
                  </button>
                </>
              )}
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={toggleCmdExpanded}
                title={effectiveExpanded ? 'Collapse Command History' : 'Expand Command History'}
                aria-label={effectiveExpanded ? 'Collapse Command History' : 'Expand Command History'}
                aria-expanded={effectiveExpanded}
                className="p-0.5 rounded-xs text-[#94a3b8] hover:text-white hover:bg-[#132844] shrink-0"
              >
                {effectiveExpanded ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
              </button>
              {onToggleCommandLineVisible && !compact && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={onToggleCommandLineVisible}
                  title="Hide Command Line (Ctrl+9)"
                  aria-label="Hide Command Line"
                  className="p-0.5 rounded-xs text-[#64748b] hover:text-[#fca5a5] hover:bg-[#3a2026]"
                >
                  <X size={11} />
                </button>
              )}
            </div>
          </div>

          {/* Vertical Resize Handle (Top-docked) */}
          {effectiveExpanded && isCmdTop && onChangeCommandLineHeight && (
            <div
              onPointerDown={startCmdResizeY}
              title="Drag to resize command history height"
              className="h-1.5 w-full cursor-ns-resize bg-[#0e2036] hover:bg-[#38bdf8]/60 transition-colors flex items-center justify-center"
            >
              <span className="w-8 h-0.5 rounded bg-[#1a3558]" />
            </div>
          )}

          {/* Floating Width Resize Handle */}
          {isCmdFloating && onChangeCommandLineFloatWidth && (
            <div
              title="Resize floating command line width"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                const startX = e.clientX;
                const startW = commandLineFloatWidth;
                const onMove = (ev: PointerEvent) => {
                  onChangeCommandLineFloatWidth(Math.max(360, Math.min(1280, Math.round(startW + (ev.clientX - startX)))));
                };
                const onUp = () => {
                  window.removeEventListener('pointermove', onMove);
                  window.removeEventListener('pointerup', onUp);
                  window.removeEventListener('pointercancel', onUp);
                };
                window.addEventListener('pointermove', onMove);
                window.addEventListener('pointerup', onUp);
                window.addEventListener('pointercancel', onUp);
              }}
              className="absolute right-0 top-0 bottom-0 w-1.5 cursor-ew-resize hover:bg-[#38bdf8]/50 transition-colors"
            />
          )}
        </div>
      )}

      {/* Bottom Status Bar — Assigned Right-to-Left (anchored flush right, flowing leftward like AutoCAD) */}
      {showStatusBar && (
      <div
        role="status"
        aria-label="Drafting Status Bar"
        data-status-align="right-to-left"
        className="flex items-center justify-end gap-1.5 px-2 py-1 bg-[#0a1728] text-[11px] overflow-x-auto cad-scroll"
      >
        <div className="ml-auto flex flex-row-reverse items-center gap-1 shrink-0">
          {/* Far-Right Anchor: Customization, Clean Screen, Settings, Help */}
          <button
            type="button"
            aria-label="Customize Status Bar"
            aria-expanded={statusMenu?.id === 'customize'}
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.currentTarget.blur();
              toggleStatusMenu('customize', e.currentTarget);
            }}
            title="Customize Status Bar"
            className={`p-1 rounded transition-colors shrink-0 ${
              statusMenu?.id === 'customize'
                ? 'bg-[#38bdf8]/20 text-[#38bdf8]'
                : 'text-[#94a3b8] hover:text-white hover:bg-[#132844]'
            }`}
          >
            <Menu size={13} />
          </button>
          {onOpenUiManager && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenUiManager();
              }}
              title="UI Architecture & Visibility Controls (UIMANAGER)"
              aria-label="UI Architecture & Visibility Controls"
              className="p-1 rounded text-[#94a3b8] hover:text-[#38bdf8] hover:bg-[#132844] shrink-0"
            >
              <SlidersHorizontal size={12.5} />
            </button>
          )}
          {onToggleLockUi && (
            <button
              type="button"
              aria-pressed={locked}
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleLockUi();
              }}
              title={locked ? 'Unlock UI Layout (LOCKUI)' : 'Lock UI Layout (LOCKUI)'}
              aria-label={locked ? 'Unlock UI Layout' : 'Lock UI Layout'}
              className={`p-1 rounded transition-colors shrink-0 ${
                locked
                  ? 'bg-[#f59e0b]/20 text-[#fbbf24]'
                  : 'text-[#94a3b8] hover:text-white hover:bg-[#132844]'
              }`}
            >
              {locked ? <Lock size={12.5} /> : <Unlock size={12.5} />}
            </button>
          )}
          {onToggleCleanScreen && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleCleanScreen();
              }}
              title="Clean Screen (Ctrl+0)"
              className={`p-1 rounded transition-colors shrink-0 ${
                cleanScreen
                  ? 'bg-[#38bdf8]/20 text-[#38bdf8]'
                  : 'text-[#94a3b8] hover:text-white hover:bg-[#132844]'
              }`}
            >
              <Maximize size={13} />
            </button>
          )}
          {vis.workspace && workspaceProfiles && workspaceProfiles.length > 0 && (
            <button
              type="button"
              data-workspace-switcher="status"
              aria-haspopup="menu"
              aria-expanded={statusMenu?.id === 'workspace'}
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.currentTarget.blur();
                toggleStatusMenu('workspace', e.currentTarget);
              }}
              title="Workspace Switching"
              className={`px-1.5 py-0.5 rounded flex items-center gap-1 transition-colors shrink-0 ${
                statusMenu?.id === 'workspace'
                  ? 'bg-[#38bdf8]/20 text-[#38bdf8]'
                  : 'text-[#94a3b8] hover:text-white hover:bg-[#132844]'
              }`}
            >
              <Settings size={12} />
              <ChevronUp size={9} />
            </button>
          )}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSettings();
            }}
            title="Options & Drafting Settings (OP)"
            className="p-1 rounded text-[#94a3b8] hover:text-white hover:bg-[#132844] shrink-0"
          >
            <Settings size={13} />
          </button>
          {onOpenGuide && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenGuide();
              }}
              title="Toolbar & Command Usage Guide (F1)"
              className="p-1 rounded text-[#94a3b8] hover:text-[#38bdf8] hover:bg-[#132844] shrink-0"
            >
              <HelpCircle size={13} />
            </button>
          )}

          <div className="w-px h-3.5 bg-[#132844] mx-0.5 shrink-0" />

          {/* Space, Zoom, Units, Visual Style, Anno Scale */}
          {vis.zoom && (
            <button
              type="button"
              dir="ltr"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.currentTarget.blur();
                if (onExecuteCommand) toggleStatusMenu('zoom', e.currentTarget);
              }}
              title="Current Viewport Magnification (click for zoom presets)"
              className="inline-flex items-center gap-0.5 font-mono-cad tabular-nums text-[10px] text-[#94a3b8] hover:text-white hover:bg-[#132844] px-1.5 py-0.5 rounded whitespace-nowrap shrink-0 transition-colors"
            >
              <span>{(zoom * 100).toFixed(1)}%</span>
              {onExecuteCommand && <ChevronUp size={9} className="text-[#64748b]" />}
            </button>
          )}
          {vis.units && onOpenUnits && (
            <StatusSplitPill
              label={unitBadgeText}
              title="Drawing Units, Formats & Conversion (UNITS)"
              tone="sky"
              mono
              menuOpen={statusMenu?.id === 'units'}
              onClick={onOpenUnits}
              onToggleMenu={(el) => toggleStatusMenu('units', el)}
            />
          )}
          {vis.visualStyle && onOpenSystemModal && (
            <StatusSplitPill
              label={currentVisual.short}
              title="Visual Styles Manager (VISUALSTYLES)"
              tone="slate"
              menuOpen={statusMenu?.id === 'visual'}
              onClick={() => onOpenSystemModal('visualstyles')}
              onToggleMenu={(el) => toggleStatusMenu('visual', el)}
            />
          )}
          {vis.annoScale && onOpenSystemModal && (
            <StatusSplitPill
              label={settings.annoScale || '1:1'}
              title="Annotation Scale (CANNOSCALE)"
              tone="amber"
              mono
              menuOpen={statusMenu?.id === 'anno'}
              onClick={() => onOpenSystemModal('cannoscale')}
              onToggleMenu={(el) => toggleStatusMenu('anno', el)}
            />
          )}
          {vis.vpScale && inPaperLayout && activePaperViewport && (
            <>
              {onToggleViewportMaximize && (
                <button
                  type="button"
                  dir="ltr"
                  aria-pressed={isViewportMaximized}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleViewportMaximize();
                  }}
                  title={isViewportMaximized ? 'Minimize Viewport (VPMIN)' : 'Maximize Viewport (VPMAX)'}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border whitespace-nowrap shrink-0 flex items-center gap-1 transition-colors ${
                    isViewportMaximized
                      ? 'bg-[#38bdf8]/20 text-[#38bdf8] border-[#38bdf8]/70'
                      : 'bg-[#081323] text-[#94a3b8] border-[#1b3456] hover:text-white'
                  }`}
                >
                  {isViewportMaximized ? <Minimize2 size={11} /> : <Maximize2 size={11} />}
                  <span className="hidden sm:inline">{isViewportMaximized ? 'VPMIN' : 'VPMAX'}</span>
                </button>
              )}
              {onToggleViewportLock && (
                <button
                  type="button"
                  dir="ltr"
                  aria-pressed={Boolean(activePaperViewport.locked)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleViewportLock();
                  }}
                  title={
                    activePaperViewport.locked
                      ? `Viewport "${activePaperViewport.name || 'Viewport'}" Locked — click to Unlock (VPLOCK)`
                      : `Viewport "${activePaperViewport.name || 'Viewport'}" Unlocked — click to Lock scale & pan (VPLOCK)`
                  }
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border whitespace-nowrap shrink-0 flex items-center gap-1 transition-colors ${
                    activePaperViewport.locked
                      ? 'bg-[#f59e0b]/20 text-[#fbbf24] border-[#f59e0b]/60'
                      : 'bg-[#081323] text-[#94a3b8] border-[#1b3456] hover:text-white'
                  }`}
                >
                  {activePaperViewport.locked ? <Lock size={11} /> : <Unlock size={11} />}
                </button>
              )}
              <StatusSplitPill
                label={formatViewportScaleLabel(activePaperViewport.modelScale)}
                title={`Viewport Scale (${activePaperViewport.name || 'Viewport'})${
                  activePaperViewport.locked ? ' [LOCKED]' : ''
                } — click to pick preset or enter Nxp`}
                tone={activePaperViewport.locked ? 'amber' : 'sky'}
                mono
                menuOpen={statusMenu?.id === 'vpScale'}
                onClick={() => {}}
                onToggleMenu={(el) => toggleStatusMenu('vpScale', el)}
              />
            </>
          )}

          <div className="w-px h-3.5 bg-[#132844] mx-0.5 shrink-0" />

          {/* Quick Props & Selection / Markup Toggles */}
          {onToggleTouchCrosshair && vis.selectionModes && (
            <StatusToggleBtn
              label='1" TOUCH'
              active={touchCrosshairMode}
              tone="green"
              title='Toggle 1-inch Offset Touch Cursor'
              onClick={onToggleTouchCrosshair}
            />
          )}
          {vis.quickProps && onToggleQuickProps && (
            <StatusToggleBtn
              label="QP"
              active={quickPropsEnabled}
              title="Quick Properties / Spot Object Editor: Show floating inline controls near selected objects"
              onClick={onToggleQuickProps}
            />
          )}
          {vis.selectionModes && onToggleExtendedSetting && (
            <>
              <StatusToggleBtn
                label="MARKUP"
                active={settings.showMarkups !== false}
                tone="rose"
                title="Show / Hide Review Markups"
                onClick={() => onToggleExtendedSetting('showMarkups')}
              />
              <StatusToggleBtn
                label="GROUP"
                active={settings.pickStyleGroup !== false}
                title="Group Selection (PICKSTYLE)"
                onClick={() => onToggleExtendedSetting('pickStyleGroup')}
              />
            </>
          )}
          {vis.selectionModes && (
            <>
              <StatusSplitToggle
                label={isolatedHiddenCount > 0 ? `ISOLATE (${isolatedHiddenCount})` : 'ISOLATE'}
                active={isolatedHiddenCount > 0}
                title={
                  isolatedHiddenCount > 0
                    ? `${isolatedHiddenCount} object(s) hidden — click to End Isolation (UNISOLATEOBJECTS)`
                    : 'Isolate Selected Objects (ISOLATEOBJECTS) — click arrow for Hide / Filter'
                }
                menuOpen={statusMenu?.id === 'isolate'}
                onToggle={() =>
                  onExecuteCommand?.(isolatedHiddenCount > 0 ? 'UNISOLATEOBJECTS' : 'ISOLATEOBJECTS')
                }
                onToggleMenu={(el) => toggleStatusMenu('isolate', el)}
              />
              <StatusToggleBtn
                label="LASSO"
                active={Boolean(settings.lassoSelect)}
                title="Freehand Lasso Drag (LASSO)"
                onClick={() => onToggleSetting('lassoSelect')}
              />
              <StatusToggleBtn
                label="CYCLE"
                active={settings.selectionCycling !== false}
                title="Selection Cycling (SCYCLE)"
                onClick={() => onToggleSetting('selectionCycling')}
              />
              {onToggleMultiSelect && (
                <StatusToggleBtn
                  label={selectedCount > 0 ? `MULTI (${selectedCount})` : 'MULTI'}
                  active={multiSelectMode}
                  title="Additive Pick Mode (PICKADD): Shift-click removes, or toggles Shift-to-Add"
                  onClick={onToggleMultiSelect}
                />
              )}
              {onChangeSelectionTypeFilter && (
                <div className="flex items-center gap-0.5 shrink-0">
                  <select
                    aria-label="Selection Object Filter"
                    value={selectionTypeFilter}
                    onChange={(e) => onChangeSelectionTypeFilter(e.target.value as SelectionTypeFilter)}
                    title="Filter left-click, box, and polygon selection by object type (Alt+F to cycle)"
                    className={`h-[18px] rounded px-1 text-[9.5px] font-medium border focus:outline-none cursor-pointer ${
                      selectionTypeFilter !== 'all'
                        ? 'bg-[#38bdf8]/20 border-[#38bdf8]/70 text-[#7dd3fc]'
                        : 'bg-[#071120] border-[#1b3456] text-[#cbd5e1]'
                    }`}
                  >
                    {SELECTION_TYPE_FILTER_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id} className="bg-[#071120] text-white">
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  {selectionTypeFilter !== 'all' && (
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => onChangeSelectionTypeFilter('all')}
                      title="Reset selection filter to All Objects"
                      aria-label="Reset selection filter"
                      className="h-[18px] px-1 rounded border border-[#38bdf8]/60 bg-[#38bdf8]/20 text-[#7dd3fc] text-[9.5px] leading-none hover:bg-[#38bdf8]/30"
                    >
                      ×
                    </button>
                  )}
                </div>
              )}
              {onSelectAllVisible && (
                <StatusToggleBtn
                  label="ALL"
                  active={false}
                  title="Select all visible objects matching the active filter"
                  onClick={onSelectAllVisible}
                />
              )}
              {onInvertSelection && (
                <StatusToggleBtn
                  label="INV"
                  active={false}
                  title="Invert selection among visible objects (Ctrl+Shift+I)"
                  onClick={onInvertSelection}
                />
              )}
              {selectedCount > 0 && onIsolateSelectedLayers && (
                <StatusToggleBtn
                  label="ISO"
                  active={false}
                  title="Isolate layers of selected objects (LAYISO / Alt+I)"
                  onClick={onIsolateSelectedLayers}
                />
              )}
              {onRestoreIsolatedLayers && (
                <StatusToggleBtn
                  label="UNISO"
                  active={false}
                  title="Restore all layers (LAYUNISO / Alt+U)"
                  onClick={onRestoreIsolatedLayers}
                />
              )}
            </>
          )}

          {/* Core Drafting Aids with Upward Flyout Dropdowns (right → left order) */}
          {vis.lineweightDisplay && (
            <StatusToggleBtn
              label="LWT"
              active={settings.lineweightDisplay}
              title="Show/Hide Lineweight"
              onClick={() => onToggleSetting('lineweightDisplay')}
            />
          )}
          {vis.dynInput && (
            <StatusToggleBtn
              label="DYN"
              active={settings.dynInput}
              title="Dynamic Input HUD (F12)"
              onClick={() => onToggleSetting('dynInput')}
            />
          )}
          {vis.otrack && (
            <StatusToggleBtn
              label="OTRACK"
              active={settings.otrack}
              title="Object Snap Tracking (F11)"
              onClick={() => onToggleSetting('otrack')}
            />
          )}
          {vis.osnap && (
            <StatusSplitToggle
              label="OSNAP"
              active={settings.osnap}
              title="Object Snap (F3) — click arrow to toggle snap points"
              menuOpen={statusMenu?.id === 'osnap'}
              onToggle={() => onToggleSetting('osnap')}
              onToggleMenu={(el) => toggleStatusMenu('osnap', el)}
            />
          )}
          {vis.polar && (
            <StatusSplitToggle
              label={`POLAR ${settings.polarAngle}°`}
              active={settings.polar}
              title="Polar Tracking (F10) — click arrow to pick angle increment"
              menuOpen={statusMenu?.id === 'polar'}
              onToggle={() => onToggleSetting('polar')}
              onToggleMenu={(el) => toggleStatusMenu('polar', el)}
            />
          )}
          {vis.ortho && (
            <StatusToggleBtn
              label="ORTHO"
              active={settings.ortho}
              title="Ortho Mode 90° (F8)"
              onClick={() => onToggleSetting('ortho')}
            />
          )}
          {vis.grid && (
            <StatusToggleBtn
              label="GRID"
              active={
                inPaperLayout && isModelSpace && activePaperViewport
                  ? activePaperViewport.showGrid ?? settings.grid
                  : settings.grid
              }
              title={
                inPaperLayout && isModelSpace && activePaperViewport
                  ? `Viewport Grid Display (${activePaperViewport.name || 'Viewport'}) (F7)`
                  : 'Grid Display (F7)'
              }
              onClick={() => onToggleSetting('grid')}
            />
          )}
          {vis.snap && (
            <StatusSplitToggle
              label="SNAP"
              active={settings.snap}
              title="Grid Snap (F9) — click arrow for snap/grid spacing presets"
              menuOpen={statusMenu?.id === 'snap'}
              onToggle={() => onToggleSetting('snap')}
              onToggleMenu={(el) => toggleStatusMenu('snap', el)}
            />
          )}

          {vis.space && (
            <button
              type="button"
              dir="ltr"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleModelPaper();
              }}
              title="Switch Model / Paper Space (or toggle active Viewport MSPACE/PSPACE)"
              className={`px-2 py-0.5 rounded text-[10px] font-semibold border whitespace-nowrap shrink-0 transition-colors ${
                spaceBadgeLabel?.includes('VP')
                  ? 'bg-[#38bdf8]/20 hover:bg-[#38bdf8]/30 text-[#38bdf8] border-[#38bdf8]/70'
                  : 'bg-[#0e2036] hover:bg-[#132844] text-[#e2e8f0] border-[#23416b]'
              }`}
            >
              {spaceBadgeLabel || (isModelSpace ? 'MODEL' : 'PAPER')}
            </button>
          )}

          {vis.coords && (
            <>
              <div className="w-px h-3.5 bg-[#132844] mx-0.5 shrink-0" />
              <div
                ref={coordReadoutRef}
                dir="ltr"
                title="Live cursor world coordinates (X, Y, Z)"
                className="font-mono-cad tabular-nums text-[10.5px] text-[#cbd5e1] min-w-[152px] text-right pr-1 whitespace-nowrap shrink-0"
              >
                {formatLinearValue(cursorWorld.x, fmtOpts)}, {formatLinearValue(cursorWorld.y, fmtOpts)}, 0
              </div>
            </>
          )}
        </div>
      </div>
      )}

      {/* Upward Portal Dropdown for Status Bar Menus */}
      <PortalDropdown
        open={Boolean(statusMenu)}
        anchorEl={statusMenu?.anchor || null}
        placement="top-end"
        minWidth={statusMenu?.id === 'customize' || statusMenu?.id === 'workspace' ? 220 : 168}
        maxHeight={340}
        onClose={() => setStatusMenu(null)}
      >
        {renderStatusMenuBody()}
      </PortalDropdown>
    </div>
  );
};

const StatusToggleBtn: React.FC<{
  label: string;
  active: boolean;
  title: string;
  tone?: 'sky' | 'rose' | 'green';
  onClick: () => void;
}> = ({ label, active, title, tone = 'sky', onClick }) => {
  const activeCls =
    tone === 'rose'
      ? 'bg-[#f43f5e]/20 text-[#fda4af] border-[#f43f5e]/60'
      : tone === 'green'
        ? 'bg-[#22c55e]/20 text-[#4ade80] border-[#22c55e]/70'
        : 'bg-[#38bdf8]/20 text-[#38bdf8] border-[#38bdf8]/60';
  return (
    <button
      type="button"
      dir="ltr"
      aria-pressed={active}
      onMouseDown={(e) => e.preventDefault()}
      onClick={(e) => {
        e.currentTarget.blur();
        onClick();
      }}
      title={title}
      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold tracking-tight transition-colors whitespace-nowrap shrink-0 border ${
        active
          ? activeCls
          : 'bg-[#081323] text-[#64748b] border-[#1b3456] hover:text-[#cbd5e1]'
      }`}
    >
      {label}
    </button>
  );
};

const StatusSplitToggle: React.FC<{
  label: string;
  active: boolean;
  title: string;
  menuOpen: boolean;
  onToggle: () => void;
  onToggleMenu: (anchor: HTMLElement) => void;
}> = ({ label, active, title, menuOpen, onToggle, onToggleMenu }) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  return (
    <div
      ref={wrapRef}
      dir="ltr"
      className={`inline-flex items-stretch rounded border overflow-hidden shrink-0 transition-colors ${
        active
          ? 'bg-[#38bdf8]/20 text-[#38bdf8] border-[#38bdf8]/60'
          : 'bg-[#081323] text-[#64748b] border-[#1b3456] hover:text-[#cbd5e1]'
      } ${menuOpen ? 'ring-1 ring-[#38bdf8]/70' : ''}`}
    >
      <button
        type="button"
        aria-pressed={active}
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => {
          e.currentTarget.blur();
          onToggle();
        }}
        title={title}
        className="pl-1.5 pr-1 py-0.5 text-[10px] font-semibold tracking-tight whitespace-nowrap"
      >
        {label}
      </button>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-label={`${label} settings`}
        title={`${label} options`}
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => {
          e.stopPropagation();
          e.currentTarget.blur();
          onToggleMenu(wrapRef.current || e.currentTarget);
        }}
        className="px-0.5 flex items-center justify-center border-l border-current/20 hover:bg-white/10"
      >
        <ChevronUp size={9} />
      </button>
    </div>
  );
};

const StatusSplitPill: React.FC<{
  label: string;
  title: string;
  tone: 'amber' | 'slate' | 'sky';
  mono?: boolean;
  menuOpen: boolean;
  onClick: () => void;
  onToggleMenu: (anchor: HTMLElement) => void;
}> = ({ label, title, tone, mono, menuOpen, onClick, onToggleMenu }) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const cls =
    tone === 'amber'
      ? 'bg-[#0a1728] text-[#fde68a] border-[#f59e0b]/40'
      : tone === 'sky'
        ? 'bg-[#0a1728] text-[#7dd3fc] border-[#38bdf8]/40'
        : 'bg-[#0a1728] text-[#cbd5e1] border-[#23416b]';
  return (
    <div
      ref={wrapRef}
      dir="ltr"
      className={`inline-flex items-stretch rounded border overflow-hidden shrink-0 ${cls} ${
        menuOpen ? 'ring-1 ring-[#38bdf8]' : ''
      }`}
    >
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => {
          e.currentTarget.blur();
          onClick();
        }}
        title={title}
        className={`pl-1.5 pr-1 py-0.5 text-[10px] font-semibold whitespace-nowrap hover:bg-white/10 transition-colors ${
          mono ? 'font-mono-cad' : ''
        }`}
      >
        {label}
      </button>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-label={`${label} options`}
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => {
          e.stopPropagation();
          e.currentTarget.blur();
          onToggleMenu(wrapRef.current || e.currentTarget);
        }}
        className="px-0.5 flex items-center justify-center border-l border-current/20 hover:bg-white/10"
      >
        <ChevronUp size={9} />
      </button>
    </div>
  );
};
