import React, { useMemo, useState } from 'react';
import type { ViewerLayer } from '../types';
import { ViewerEyeIcon, ViewerEyeOffIcon, ViewerSearchIcon } from './ViewerIcons';

interface ViewerLayersPanelProps {
  layers: readonly ViewerLayer[];
  visibleLayerIds: ReadonlySet<string>;
  onToggleLayer: (layerId: string) => void;
  onShowAll: () => void;
  onHideAll: () => void;
}

export const ViewerLayersPanel: React.FC<ViewerLayersPanelProps> = ({
  layers,
  visibleLayerIds,
  onToggleLayer,
  onShowAll,
  onHideAll,
}) => {
  const [filter, setFilter] = useState('');

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return layers;
    return layers.filter((l) => l.name.toLowerCase().includes(q));
  }, [layers, filter]);

  const visibleCount = useMemo(
    () => layers.reduce((acc, l) => acc + (visibleLayerIds.has(l.id) ? 1 : 0), 0),
    [layers, visibleLayerIds]
  );

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Search + quick All On / All Off */}
      <div className="p-2 border-b border-slate-800/90 space-y-1.5 shrink-0">
        <div className="relative">
          <ViewerSearchIcon
            size={12}
            className="text-slate-500 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none"
          />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter layers..."
            aria-label="Filter layers"
            className="w-full h-7 pl-6.5 pr-2 rounded bg-[#0b0f17] border border-slate-800 text-[11.5px] text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-teal-500/70"
          />
        </div>
        <div className="flex items-center justify-between text-[11px] px-0.5">
          <span className="text-slate-500 font-mono tabular-nums">
            {visibleCount}/{layers.length} on
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onShowAll}
              className="text-teal-300 hover:text-teal-200 transition-colors"
            >
              All On
            </button>
            <span className="text-slate-700" aria-hidden="true">
              ·
            </span>
            <button
              type="button"
              onClick={onHideAll}
              className="text-slate-400 hover:text-slate-200 transition-colors"
            >
              All Off
            </button>
          </div>
        </div>
      </div>

      {/* Layer rows */}
      <div className="flex-1 min-h-0 overflow-y-auto cad-scroll p-1.5 space-y-0.5">
        {filtered.length === 0 ? (
          <div className="px-2 py-6 text-center text-[11.5px] text-slate-500">
            No layers match "{filter}".
          </div>
        ) : (
          filtered.map((layer) => {
            const isVis = visibleLayerIds.has(layer.id);
            return (
              <button
                key={layer.id}
                type="button"
                onClick={() => onToggleLayer(layer.id)}
                title={`${isVis ? 'Hide' : 'Show'} layer ${layer.name}`}
                className={`w-full h-7 px-2 rounded flex items-center justify-between gap-2 text-[11.5px] transition-colors ${
                  isVis
                    ? 'text-slate-200 hover:bg-slate-800/80'
                    : 'text-slate-500 hover:bg-slate-800/40'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-[3px] shrink-0 border border-white/20"
                    style={{
                      backgroundColor: layer.color,
                      opacity: isVis ? 1 : 0.28,
                    }}
                  />
                  <span className={`truncate ${isVis ? 'font-medium' : 'line-through'}`}>
                    {layer.name}
                  </span>
                </span>
                <span className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-[10.5px] text-slate-500 tabular-nums">
                    {layer.entityCount}
                  </span>
                  {isVis ? (
                    <ViewerEyeIcon size={13} className="text-teal-300" />
                  ) : (
                    <ViewerEyeOffIcon size={13} className="text-slate-600" />
                  )}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
