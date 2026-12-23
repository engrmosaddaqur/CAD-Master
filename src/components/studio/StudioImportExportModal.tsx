import React, { useEffect, useMemo, useState } from 'react';
import {
  CmCloseIcon,
  CmOpenFileIcon,
  CmSaveIcon,
} from './StudioIcons';
import { buildPreviewSvgForDoc } from '../../engine/openFileBrowser';
import type { DrawingDocument } from '../../engine/types';

export type UnifiedExchangeFormat =
  | 'dwg_2018'
  | 'dxf_2018'
  | 'dxf_r12'
  | 'cmd'
  | 'svg'
  | 'pdf'
  | 'png'
  | 'json'
  | 'cadmaster';

interface StudioImportExportModalProps {
  open: boolean;
  initialMode?: 'import' | 'export';
  doc: DrawingDocument;
  onClose: () => void;
  onTriggerOpenFile: () => void;
  onTriggerImportBlock: () => void;
  onExportFormat: (format: UnifiedExchangeFormat, filenameStem: string) => void;
  onOpenPlotPdf: () => void;
}

const EXPORT_TARGETS: Array<{
  id: UnifiedExchangeFormat;
  label: string;
  ext: string;
  desc: string;
}> = [
  { id: 'dwg_2018', label: 'AutoCAD DWG 2018', ext: '.dwg', desc: 'Binary drawing compatible with modern CAD tools.' },
  { id: 'dxf_2018', label: 'AutoCAD DXF 2018', ext: '.dxf', desc: 'Text vector exchange with layers, text, and dimensions.' },
  { id: 'dxf_r12', label: 'AutoCAD DXF R12', ext: '.dxf', desc: 'Legacy vector format for CNC, laser, and plotters.' },
  { id: 'cmd', label: 'CAD MASTER Native', ext: '.cmd', desc: 'Full-fidelity lossless native studio format.' },
  { id: 'pdf', label: 'Vector Plot PDF', ext: '.pdf', desc: 'Printable engineering sheet with lineweights.' },
  { id: 'svg', label: 'Scalable Vector SVG', ext: '.svg', desc: 'Clean web and illustration vector output.' },
  { id: 'png', label: 'High-Res PNG Image', ext: '.png', desc: 'Raster preview export for presentations.' },
  { id: 'json', label: 'CAD JSON Data', ext: '.json', desc: 'Structured readable drawing exchange data.' },
  { id: 'cadmaster', label: 'Legacy Project', ext: '.cadmaster', desc: 'Older JSON project archive format.' },
];

export const StudioImportExportModal: React.FC<StudioImportExportModalProps> = ({
  open,
  initialMode = 'export',
  doc,
  onClose,
  onTriggerOpenFile,
  onTriggerImportBlock,
  onExportFormat,
  onOpenPlotPdf,
}) => {
  const [mode, setMode] = useState<'import' | 'export'>(initialMode);
  const [selectedFormat, setSelectedFormat] = useState<UnifiedExchangeFormat>('dxf_2018');
  const [stem, setStem] = useState(() =>
    (doc.metadata.filename || 'Drawing1').replace(/\.[^.]+$/, '')
  );
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setStem((doc.metadata.filename || 'Drawing1').replace(/\.[^.]+$/, ''));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, initialMode, doc.metadata.filename, onClose]);

  const svgText = useMemo(() => (open ? buildPreviewSvgForDoc(doc) : null), [open, doc]);
  useEffect(() => {
    if (!svgText) {
      setPreviewUrl(null);
      return;
    }
    const blob = new Blob([svgText], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [svgText]);

  if (!open) return null;

  const activeTarget = EXPORT_TARGETS.find((t) => t.id === selectedFormat) || EXPORT_TARGETS[0];

  return (
    <div
      className="fixed inset-0 z-[225] flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px] cad-anim-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Import and Export"
        className="w-full max-w-2xl max-h-[84vh] flex flex-col rounded-xl border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] text-[var(--cm-text)] shadow-[var(--cm-shadow)] overflow-hidden cad-anim-window"
      >
        <div className="h-11 px-4 flex items-center justify-between gap-2 border-b border-[var(--cm-border)] bg-[var(--cm-surface-muted)]/70 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <h2 className="text-[13px] font-semibold whitespace-nowrap">Import &amp; Export</h2>
            <div className="flex items-center gap-0.5 p-0.5 rounded-md bg-[var(--cm-surface-solid)] border border-[var(--cm-border)]">
              <button
                type="button"
                onClick={() => setMode('import')}
                className={`h-6 px-2.5 rounded text-[11.5px] font-medium transition-colors ${
                  mode === 'import'
                    ? 'bg-[var(--cm-accent)] text-[var(--cm-accent-fg)]'
                    : 'text-[var(--cm-text-muted)] hover:text-[var(--cm-text)]'
                }`}
              >
                Import
              </button>
              <button
                type="button"
                onClick={() => setMode('export')}
                className={`h-6 px-2.5 rounded text-[11.5px] font-medium transition-colors ${
                  mode === 'export'
                    ? 'bg-[var(--cm-accent)] text-[var(--cm-accent-fg)]'
                    : 'text-[var(--cm-text-muted)] hover:text-[var(--cm-text)]'
                }`}
              >
                Export
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Import and Export"
            className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]"
          >
            <CmCloseIcon size={14} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto cad-scroll p-4 min-h-0">
          {mode === 'import' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onTriggerOpenFile();
                }}
                className="p-4 text-left rounded-lg border border-[var(--cm-border)] hover:border-[var(--cm-accent)] hover:bg-[var(--cm-surface-hover)]/50 transition-colors space-y-1.5"
              >
                <div className="flex items-center gap-2 font-semibold text-[12.5px]">
                  <CmOpenFileIcon size={15} className="text-[var(--cm-cyan)]" />
                  <span>Open Drawing File</span>
                </div>
                <p className="text-[11.5px] text-[var(--cm-text-subtle)] leading-relaxed">
                  Browse and open .dwg, .dxf, .cmd, .dwt, .dws, .pdf, .svg, LandXML, GeoJSON, or JSON files with live preview.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onTriggerImportBlock();
                }}
                className="p-4 text-left rounded-lg border border-[var(--cm-border)] hover:border-[var(--cm-accent)] hover:bg-[var(--cm-surface-hover)]/50 transition-colors space-y-1.5"
              >
                <div className="flex items-center gap-2 font-semibold text-[12.5px]">
                  <CmOpenFileIcon size={15} className="text-[var(--cm-cyan)]" />
                  <span>Insert Block / Underlay</span>
                </div>
                <p className="text-[11.5px] text-[var(--cm-text-subtle)] leading-relaxed">
                  Insert an external drawing, DXF symbol, PDF sheet, or SVG reference directly into the current drawing canvas.
                </p>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-[1fr_200px] gap-4">
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-medium text-[var(--cm-text-subtle)] mb-1">
                    Output Filename
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={stem}
                      onChange={(e) => setStem(e.target.value)}
                      className="flex-1 h-8 px-2.5 rounded-md border border-[var(--cm-border-strong)] bg-[var(--cm-surface-muted)] text-[12px] focus:outline-none focus:border-[var(--cm-accent)]"
                    />
                    <span className="h-8 px-2.5 rounded-md border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] font-mono-cad text-[11.5px] flex items-center text-[var(--cm-text-subtle)]">
                      {activeTarget.ext}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[var(--cm-text-subtle)] mb-1">
                    Target Format
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-60 overflow-y-auto cad-scroll pr-1">
                    {EXPORT_TARGETS.map((fmt) => {
                      const active = fmt.id === selectedFormat;
                      return (
                        <button
                          key={fmt.id}
                          type="button"
                          onClick={() => setSelectedFormat(fmt.id)}
                          className={`p-2 text-left rounded-md border transition-colors ${
                            active
                              ? 'border-[var(--cm-accent)] bg-[var(--cm-accent-soft)]'
                              : 'border-[var(--cm-border)] hover:border-[var(--cm-border-strong)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[11.5px] font-semibold truncate">{fmt.label}</span>
                            <span className="font-mono-cad text-[10px] text-[var(--cm-text-subtle)] shrink-0">
                              {fmt.ext}
                            </span>
                          </div>
                          <p className="text-[10.5px] text-[var(--cm-text-subtle)] mt-0.5 line-clamp-1">
                            {fmt.desc}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-[11px] font-medium text-[var(--cm-text-subtle)]">Preview</span>
                <div className="aspect-[4/3] rounded-lg border border-[var(--cm-border)] bg-[#02060c] flex items-center justify-center overflow-hidden">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt="Drawing export preview"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <span className="text-[11px] text-slate-400">Empty drawing</span>
                  )}
                </div>
                <div className="text-[11px] text-[var(--cm-text-subtle)] tabular-nums space-y-0.5">
                  <div>Entities: {doc.entities.length}</div>
                  <div>Layers: {doc.layers.length}</div>
                  <div>Units: {doc.settings.units}</div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-[var(--cm-border)] bg-[var(--cm-surface-muted)]/60 flex items-center justify-end gap-2 shrink-0">
          {mode === 'export' && selectedFormat === 'pdf' && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenPlotPdf();
              }}
              className="h-8 px-3 rounded-md border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] text-[11.5px] font-medium hover:bg-[var(--cm-surface-hover)] mr-auto whitespace-nowrap"
            >
              Open Full Plot Setup…
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-3.5 rounded-md border border-[var(--cm-border)] text-[11.5px] font-medium hover:bg-[var(--cm-surface-hover)] whitespace-nowrap"
          >
            Close
          </button>
          {mode === 'export' && (
            <button
              type="button"
              onClick={() => {
                const cleanStem = stem.trim() || 'Drawing1';
                onExportFormat(selectedFormat, cleanStem);
                onClose();
              }}
              className="h-8 px-4 rounded-md bg-[var(--cm-accent)] text-[var(--cm-accent-fg)] text-[11.5px] font-medium flex items-center gap-1.5 hover:opacity-95 whitespace-nowrap"
            >
              <CmSaveIcon size={13} />
              <span>Export {activeTarget.ext}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
