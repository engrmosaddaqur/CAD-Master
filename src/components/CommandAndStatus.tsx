import React, { useEffect, useRef, useState } from 'react';
import { Settings, HelpCircle, ChevronUp, ChevronDown, Maximize } from 'lucide-react';
import { getCommandSuggestions, resolveCommandInput } from '../engine/commands';
import { formatLinearValue, getUnitDefinition } from '../engine/units';
import type { CadCommandId, CommandDefinition } from '../engine/commands';
import type { DraftingSettings, Point2D } from '../engine/types';

export interface CommandLogEntry {
  id: string;
  text: string;
  kind: 'command' | 'prompt' | 'info' | 'error';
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
  onToggleSetting: (key: keyof Pick<DraftingSettings, 'snap' | 'grid' | 'ortho' | 'polar' | 'osnap' | 'otrack' | 'dynInput' | 'lineweightDisplay' | 'selectionCycling' | 'lassoSelect'>) => void;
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
}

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
  onToggleSetting,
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
}) => {
  const [input, setInput] = useState('');
  const [historyIdx, setHistoryIdx] = useState(-1);
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [historyDrawerOpen, setHistoryDrawerOpen] = useState(false);
  const [selectedSuggestionIdx, setSelectedSuggestionIdx] = useState(0);
  const [suggestionNavigated, setSuggestionNavigated] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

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

  const statusButtons: Array<{
    key: keyof Pick<DraftingSettings, 'snap' | 'grid' | 'ortho' | 'polar' | 'osnap' | 'otrack' | 'dynInput' | 'lineweightDisplay'>;
    label: string;
    title: string;
  }> = [
    { key: 'snap', label: 'SNAP', title: 'Grid Snap (F9)' },
    { key: 'grid', label: 'GRID', title: 'Grid Display (F7)' },
    { key: 'ortho', label: 'ORTHO', title: 'Ortho Mode 90° (F8)' },
    { key: 'polar', label: 'POLAR', title: 'Polar Tracking (F10)' },
    { key: 'osnap', label: 'OSNAP', title: 'Object Snap (F3)' },
    { key: 'otrack', label: 'OTRACK', title: 'Object Snap Tracking (F11)' },
    { key: 'dynInput', label: 'DYN', title: 'Dynamic Input HUD (F12)' },
    { key: 'lineweightDisplay', label: 'LWT', title: 'Show/Hide Lineweight' },
  ];

  return (
    <div className="bg-[#1b1f27] border-t border-[#343b48] select-none shrink-0 relative">
      {/* Expandable Command History Log Drawer (AutoCAD F2 / chevron style) */}
      {showCommandLine && historyDrawerOpen && (
        <div className="absolute bottom-full left-0 right-0 z-30 max-h-44 overflow-y-auto cad-scroll bg-[#171b22]/96 border-t border-[#3d4657] shadow-2xl px-3 py-1.5 font-mono-cad text-[11px] space-y-0.5">
          {logs.slice(-14).map((entry) => (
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
      {showCommandLine && suggestions.length > 0 && (
        <div className="absolute bottom-full left-2 mb-1 z-40 w-72 bg-[#1e232d] border border-[#3d4657] rounded shadow-xl overflow-hidden">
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
                className={`w-full px-2.5 py-1.5 text-left text-xs flex items-center justify-between border-b border-[#2a303c] last:border-0 transition-colors ${
                  isActiveRow
                    ? 'bg-[#2c3442] border-l-2 border-l-[#38bdf8]'
                    : 'hover:bg-[#252c38]'
                }`}
              >
                <div>
                  <span className="font-semibold text-[#38bdf8]">{cmd.id}</span>
                  <span className="text-[#94a3b8] ml-2">{cmd.label}</span>
                </div>
                <span className="text-[10px] font-mono-cad text-[#64748b]">
                  {cmd.aliases[0]}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Active Command Input Bar */}
      {showCommandLine && (
        <div
          onClick={() => inputRef.current?.focus()}
          className="flex items-center gap-2 px-2.5 py-1 bg-[#171b22] border-b border-[#2d3340] cursor-text"
        >
          <span className="px-1.5 py-0.5 rounded-xs bg-[#232935] border border-[#384152] font-mono-cad text-[10px] font-bold text-[#38bdf8] shrink-0">
            &gt;_
          </span>
          <span className="font-mono-cad text-[11px] font-semibold text-[#cbd5e1] whitespace-nowrap shrink-0">
            {activeCommand ? `${activeCommand}:` : 'Type a command'}
          </span>
          {activeCommand && (
            <span className="text-[11px] text-[#e2e8f0] truncate max-w-[36vw]">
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
                  className="px-1.5 py-0.5 text-[10px] font-medium bg-[#2a313e] hover:bg-[#38bdf8] hover:text-[#0f172a] text-[#fde68a] border border-[#3e4758] rounded transition-colors whitespace-nowrap"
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
                : 'LINE, L, CIRCLE, MOVE, DLI, OP, Z...'
            }
            className="flex-1 min-w-0 bg-transparent text-xs font-mono-cad text-white placeholder-[#64748b] focus:outline-none"
          />
          {!compact && latestLog && !activeCommand && latestLog.kind === 'error' && (
            <span className="text-[10.5px] font-mono-cad text-[#f87171] truncate max-w-[30vw] shrink-0">
              {latestLog.text}
            </span>
          )}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.stopPropagation();
              setHistoryDrawerOpen((v) => !v);
            }}
            title={historyDrawerOpen ? 'Hide Command History' : 'Expand Command History'}
            className="p-0.5 rounded-xs text-[#94a3b8] hover:text-white hover:bg-[#2a313e] shrink-0"
          >
            {historyDrawerOpen ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
          </button>
        </div>
      )}

      {/* Bottom Status Bar */}
      <div className="flex items-center justify-between gap-2 px-2.5 py-1 bg-[#1e222a] text-[11px] overflow-x-auto cad-scroll">
        {/* Live Coordinates */}
        <div className="flex items-center gap-3 shrink-0">
          <div
            ref={coordReadoutRef}
            className="font-mono-cad tabular-nums text-[#cbd5e1] min-w-[165px]"
          >
            {formatLinearValue(cursorWorld.x, fmtOpts)}, {formatLinearValue(cursorWorld.y, fmtOpts)}, 0
          </div>

          <div className="flex items-center gap-1">
            {statusButtons.map((btn) => {
              const active = settings[btn.key];
              return (
                <button
                  key={btn.key}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleSetting(btn.key);
                  }}
                  title={btn.title}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold tracking-tight transition-colors whitespace-nowrap shrink-0 border ${
                    active
                      ? 'bg-[#38bdf8]/20 text-[#38bdf8] border-[#38bdf8]/60'
                      : 'bg-[#171a20] text-[#64748b] border-[#2e3440] hover:text-[#cbd5e1]'
                  }`}
                >
                  {btn.label}
                </button>
              );
            })}
            {onToggleMultiSelect && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMultiSelect();
                }}
                title="Auto Multi-Select Mode (ON: Click or box multiple objects to add/remove automatically)"
                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold tracking-tight transition-colors whitespace-nowrap shrink-0 border ${
                  multiSelectMode
                    ? 'bg-[#38bdf8]/25 text-[#38bdf8] border-[#38bdf8]'
                    : 'bg-[#171a20] text-[#94a3b8] border-[#2e3440] hover:text-[#e2e8f0]'
                }`}
              >
                {selectedCount > 0 ? `MULTI (${selectedCount})` : 'MULTI'}
              </button>
            )}
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleSetting('selectionCycling');
              }}
              title="Selection Cycling (SCYCLE): Shows overlapping object picker when clicking stacked entities"
              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold tracking-tight transition-colors whitespace-nowrap shrink-0 border ${
                settings.selectionCycling !== false
                  ? 'bg-[#38bdf8]/20 text-[#38bdf8] border-[#38bdf8]/60'
                  : 'bg-[#171a20] text-[#64748b] border-[#2e3440] hover:text-[#cbd5e1]'
              }`}
            >
              CYCLE
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleSetting('lassoSelect');
              }}
              title="Freehand Lasso Drag (LASSO): Press and drag to select with a freehand boundary (Space switches Box/Lasso while dragging)"
              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold tracking-tight transition-colors whitespace-nowrap shrink-0 border ${
                settings.lassoSelect
                  ? 'bg-[#38bdf8]/20 text-[#38bdf8] border-[#38bdf8]/60'
                  : 'bg-[#171a20] text-[#64748b] border-[#2e3440] hover:text-[#cbd5e1]'
              }`}
            >
              LASSO
            </button>
            {onToggleExtendedSetting && (
              <>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleExtendedSetting('pickStyleGroup');
                  }}
                  title="Group Selection (PICKSTYLE): Select entire group when clicking a member"
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold tracking-tight transition-colors whitespace-nowrap shrink-0 border ${
                    settings.pickStyleGroup !== false
                      ? 'bg-[#38bdf8]/20 text-[#38bdf8] border-[#38bdf8]/60'
                      : 'bg-[#171a20] text-[#64748b] border-[#2e3440] hover:text-[#cbd5e1]'
                  }`}
                >
                  GROUP
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleExtendedSetting('showMarkups');
                  }}
                  title="Show / Hide Review Markups"
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold tracking-tight transition-colors whitespace-nowrap shrink-0 border ${
                    settings.showMarkups !== false
                      ? 'bg-[#f43f5e]/20 text-[#fda4af] border-[#f43f5e]/60'
                      : 'bg-[#171a20] text-[#64748b] border-[#2e3440] hover:text-[#cbd5e1]'
                  }`}
                >
                  MARKUP
                </button>
              </>
            )}
            {onToggleTouchCrosshair && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleTouchCrosshair();
                }}
                title='Toggle 1-inch Offset Touch Cursor (lifts crosshair 1" above finger on touch screens)'
                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold tracking-tight transition-colors whitespace-nowrap shrink-0 border ${
                  touchCrosshairMode
                    ? 'bg-[#22c55e]/20 text-[#4ade80] border-[#22c55e]/70'
                    : 'bg-[#171a20] text-[#94a3b8] border-[#2e3440] hover:text-[#e2e8f0]'
                }`}
              >
                1&quot; TOUCH
              </button>
            )}
          </div>
        </div>

        {/* Right Status Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {onOpenSystemModal && (
            <>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenSystemModal('cannoscale');
                }}
                title="Annotation Scale (CANNOSCALE)"
                className="px-2 py-0.5 rounded text-[10px] font-mono-cad font-semibold bg-[#1c2330] hover:bg-[#38bdf8] text-[#fde68a] hover:text-[#0f172a] border border-[#f59e0b]/40 whitespace-nowrap transition-colors"
              >
                Anno {settings.annoScale || '1:1'}
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenSystemModal('visualstyles');
                }}
                title="Visual Styles Manager (VISUALSTYLES)"
                className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#1d222c] hover:bg-[#38bdf8] text-[#cbd5e1] hover:text-[#0f172a] border border-[#3d4554] whitespace-nowrap transition-colors"
              >
                {settings.visualStyle === 'shaded_fills'
                  ? 'Shaded'
                  : settings.visualStyle === 'technical_blueprint'
                    ? 'Blueprint'
                    : settings.visualStyle === 'monochrome_cad'
                      ? 'Mono'
                      : settings.visualStyle === 'xray'
                        ? 'X-Ray'
                        : settings.visualStyle === 'high_contrast'
                          ? 'Contrast'
                          : '2D Wire'}
              </button>
            </>
          )}
          {onOpenUnits && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenUnits();
              }}
              title="Drawing Units, Formats & Conversion (UNITS)"
              className="px-2 py-0.5 rounded text-[10px] font-mono-cad font-semibold bg-[#182230] hover:bg-[#38bdf8] text-[#7dd3fc] hover:text-[#0f172a] border border-[#38bdf8]/40 whitespace-nowrap transition-colors"
            >
              {unitBadgeText}
            </button>
          )}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleModelPaper();
            }}
            title="Switch Model / Paper Space (or toggle active Viewport MSPACE/PSPACE)"
            className={`px-2 py-0.5 rounded text-[10px] font-semibold border whitespace-nowrap transition-colors ${
              spaceBadgeLabel?.includes('VP')
                ? 'bg-[#38bdf8]/20 hover:bg-[#38bdf8]/30 text-[#38bdf8] border-[#38bdf8]/70'
                : 'bg-[#282e39] hover:bg-[#333b49] text-[#e2e8f0] border-[#3d4554]'
            }`}
          >
            {spaceBadgeLabel || (isModelSpace ? 'MODEL' : 'PAPER')}
          </button>
          <span
            title="Current Viewport Magnification"
            className="font-mono-cad tabular-nums text-[10px] text-[#94a3b8] px-1.5"
          >
            Zoom {(zoom * 100).toFixed(1)}%
          </span>
          {onOpenGuide && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenGuide();
              }}
              title="Toolbar & Command Usage Guide (F1)"
              className="p-1 rounded text-[#94a3b8] hover:text-[#38bdf8] hover:bg-[#2c3340]"
            >
              <HelpCircle size={13} />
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
            className="p-1 rounded text-[#94a3b8] hover:text-white hover:bg-[#2c3340]"
          >
            <Settings size={13} />
          </button>
          {onToggleCleanScreen && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleCleanScreen();
              }}
              title="Clean Screen (Ctrl+0)"
              className={`p-1 rounded transition-colors ${
                cleanScreen
                  ? 'bg-[#38bdf8]/20 text-[#38bdf8]'
                  : 'text-[#94a3b8] hover:text-white hover:bg-[#2c3340]'
              }`}
            >
              <Maximize size={13} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
