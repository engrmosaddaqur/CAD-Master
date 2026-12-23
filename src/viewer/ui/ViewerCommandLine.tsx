import React, { useState } from 'react';
import { ViewerCommandIcon } from './ViewerIcons';

interface ViewerCommandLineProps {
  lastMessage: string;
  onExecute: (rawCommand: string) => void;
}

export const ViewerCommandLine: React.FC<ViewerCommandLineProps> = ({
  lastMessage,
  onExecute,
}) => {
  const [value, setValue] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState<number>(-1);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = value.trim();
    if (!cmd) return;
    setHistory((prev) => [cmd, ...prev.slice(0, 29)]);
    setHistIdx(-1);
    setValue('');
    onExecute(cmd);
  };

  return (
    <div className="bg-[#0c121d] border-t border-slate-800 px-2.5 py-1 flex flex-col gap-0.5 shrink-0">
      <div className="text-[10.5px] font-mono text-slate-400 truncate tabular-nums">
        {lastMessage}
      </div>
      <form onSubmit={submit} className="flex items-center gap-2 h-6">
        <span className="flex items-center gap-1 text-[11px] font-mono text-teal-300 whitespace-nowrap shrink-0">
          <ViewerCommandIcon size={12} />
          <span>Command:</span>
        </span>
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp' && history.length > 0) {
              e.preventDefault();
              const next = Math.min(history.length - 1, histIdx + 1);
              setHistIdx(next);
              setValue(history[next]);
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              if (histIdx <= 0) {
                setHistIdx(-1);
                setValue('');
              } else {
                const next = histIdx - 1;
                setHistIdx(next);
                setValue(history[next]);
              }
            }
          }}
          placeholder="OPEN, PAN, ZOOM, ZE, SELECT, DIST, AREA, LAYERS, PROPERTIES, HELP"
          aria-label="Command line"
          className="flex-1 bg-transparent text-[11.5px] font-mono text-slate-100 placeholder:text-slate-600 focus:outline-none min-w-0"
        />
      </form>
    </div>
  );
};
