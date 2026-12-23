import React from 'react';
import type { ViewerDocument, ViewerEntity } from '../types';
import { getEntityPropertyRows, type PropertyRow } from './viewerHitTest';
import { ViewerCloseIcon } from './ViewerIcons';

interface ViewerPropertiesPanelProps {
  doc: ViewerDocument;
  selectedEntity: ViewerEntity | null;
  onClearSelection: () => void;
  onSelectMode: () => void;
}

const RowTable: React.FC<{ title: string; rows: PropertyRow[] }> = ({ title, rows }) => (
  <div>
    <div className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-400 bg-[#131c2b]/70 border-y border-slate-800/80">
      {title}
    </div>
    <dl className="divide-y divide-slate-800/60">
      {rows.map((r) => (
        <div key={r.label} className="px-2.5 py-1.5 flex items-center justify-between gap-3 text-[11.5px]">
          <dt className="text-slate-400 whitespace-nowrap shrink-0">{r.label}</dt>
          <dd
            title={r.value}
            className={`text-right truncate min-w-0 ${
              r.mono ? 'font-mono tabular-nums text-slate-100' : 'text-slate-100'
            }`}
          >
            {r.value}
          </dd>
        </div>
      ))}
    </dl>
  </div>
);

export const ViewerPropertiesPanel: React.FC<ViewerPropertiesPanelProps> = ({
  doc,
  selectedEntity,
  onClearSelection,
  onSelectMode,
}) => {
  if (!selectedEntity) {
    const extW = doc.bbox ? (doc.bbox.maxX - doc.bbox.minX).toFixed(2) : '0.00';
    const extH = doc.bbox ? (doc.bbox.maxY - doc.bbox.minY).toFixed(2) : '0.00';
    const docRows: PropertyRow[] = [
      { label: 'File', value: doc.filename },
      { label: 'Format', value: doc.format.toUpperCase() },
      ...(doc.dwgVersion ? [{ label: 'Version', value: doc.dwgVersion, mono: true }] : []),
      { label: 'Units', value: doc.units || 'Drawing units' },
      { label: 'Mode', value: 'Read-Only' },
      { label: 'Entities', value: doc.entities.length.toLocaleString(), mono: true },
      { label: 'Layers', value: doc.layers.length.toLocaleString(), mono: true },
      { label: 'Extents W × H', value: `${extW} × ${extH}`, mono: true },
      { label: 'Size', value: `${Math.max(1, Math.round(doc.byteSize / 1024))} KB`, mono: true },
      { label: 'Parsed via', value: doc.parsedVia },
    ];

    return (
      <div className="flex flex-col flex-1 min-h-0 overflow-y-auto cad-scroll">
        <div className="px-2.5 py-2.5 border-b border-slate-800/80 space-y-2">
          <div className="text-[11.5px] text-slate-300 leading-relaxed">
            No object selected. Switch to Select and click any line, arc, circle, polyline, or text to inspect it.
          </div>
          <button
            type="button"
            onClick={onSelectMode}
            className="h-7 px-3 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11.5px] font-medium text-teal-300 transition-colors"
          >
            Activate Select Tool
          </button>
        </div>
        <RowTable title="Drawing Summary" rows={docRows} />
        <div className="px-2.5 py-2 border-t border-slate-800/80 mt-auto">
          <div className="text-[10.5px] text-slate-500">Integrity SHA-256</div>
          <div
            title={doc.sha256}
            className="font-mono text-[10px] text-slate-400 truncate mt-0.5 tabular-nums"
          >
            {doc.sha256}
          </div>
        </div>
      </div>
    );
  }

  const layer = doc.layers.find((l) => l.id === selectedEntity.layerId);
  const { general, geometry } = getEntityPropertyRows(selectedEntity, layer, doc.units);

  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-y-auto cad-scroll">
      <div className="px-2.5 py-1.5 flex items-center justify-between gap-2 bg-teal-500/10 border-b border-teal-500/25 shrink-0">
        <span className="text-[11.5px] font-semibold text-teal-200 truncate">
          1 object selected · {selectedEntity.type}
        </span>
        <button
          type="button"
          onClick={onClearSelection}
          title="Clear selection"
          className="text-teal-300/80 hover:text-white p-0.5 rounded"
        >
          <ViewerCloseIcon size={12} />
        </button>
      </div>
      <RowTable title="General" rows={general} />
      <RowTable title="Geometry" rows={geometry} />
    </div>
  );
};
