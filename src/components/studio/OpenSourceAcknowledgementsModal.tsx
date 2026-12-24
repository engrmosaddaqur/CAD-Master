import React, { useEffect } from 'react';
import { CmCloseIcon } from './StudioIcons';

interface OpenSourceCredit {
  name: string;
  version?: string;
  license: string;
  url: string;
  role: string;
  highlight?: boolean;
}

const DWG_CREDITS: OpenSourceCredit[] = [
  {
    name: 'GNU LibreDWG',
    license: 'GPL-3.0-or-later',
    url: 'https://www.gnu.org/software/libredwg/',
    role: 'Core open-source C library for decoding AutoCAD DWG/DXF binary drawing structures (R13–R2018+).',
    highlight: true,
  },
  {
    name: '@mlightcad/libredwg-web',
    version: '0.9.7',
    license: 'GPL-3.0',
    url: 'https://github.com/mlightcad/libredwg-web',
    role: 'WebAssembly build and TypeScript wrapper around GNU LibreDWG, run in an isolated Web Worker for client-side DWG/DXF viewing.',
    highlight: true,
  },
  {
    name: '@mlightcad/cad-viewer',
    license: 'MIT',
    url: 'https://github.com/mlightcad/cad-viewer',
    role: 'Open-source CAD viewer architectural reference for paper/blueprint backdrop adaptation, entity mapping, and inspection UX.',
    highlight: true,
  },
];

const PLATFORM_CREDITS: OpenSourceCredit[] = [
  { name: 'React & React DOM', version: '19.0.1', license: 'MIT', url: 'https://react.dev/', role: 'UI component runtime.' },
  { name: 'Three.js', version: '0.187.0', license: 'MIT', url: 'https://threejs.org/', role: '3D viewport and geometry utilities.' },
  { name: 'Tailwind CSS', version: '4.3.3', license: 'MIT', url: 'https://tailwindcss.com/', role: 'Styling system and design tokens.' },
  { name: 'Vite', version: '8.3.0', license: 'MIT', url: 'https://vite.dev/', role: 'Build tooling and dev server.' },
  { name: 'Electron', version: '35.7.5', license: 'MIT', url: 'https://www.electronjs.org/', role: 'Windows desktop shell.' },
  { name: 'Capacitor', version: '7.6.11', license: 'MIT', url: 'https://capacitorjs.com/', role: 'Android tablet and mobile runtime.' },
  { name: 'Lucide Icons', version: '0.546.0', license: 'ISC', url: 'https://lucide.dev/', role: 'General icon set outside Studio shell.' },
  { name: 'Plus Jakarta Sans & JetBrains Mono', license: 'SIL OFL 1.1', url: 'https://fonts.google.com/', role: 'UI and monospace CAD typography.' },
];

export interface OpenSourceAcknowledgementsModalProps {
  open: boolean;
  onClose: () => void;
}

export const OpenSourceAcknowledgementsModal: React.FC<OpenSourceAcknowledgementsModalProps> = ({
  open,
  onClose,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Open Source Acknowledgements"
      className="fixed inset-0 z-[260] flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[84vh] flex flex-col rounded-xl border border-[var(--cm-border-strong,#334155)] bg-[var(--cm-surface-solid,#0f1622)] text-[var(--cm-text,#e2e8f0)] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 flex items-center justify-between border-b border-[var(--cm-border,#1e293b)] shrink-0">
          <div className="min-w-0">
            <h2 className="text-[14px] font-semibold tracking-tight">
              Open Source Acknowledgements
            </h2>
            <p className="text-[11.5px] text-[var(--cm-text-muted,#94a3b8)] mt-0.5">
              Third-party open-source DWG/DXF engines, libraries, and notices used by CAD MASTER.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close acknowledgements"
            className="h-7 w-7 rounded-md flex items-center justify-center text-[var(--cm-text-muted,#94a3b8)] hover:text-[var(--cm-text,#f8fafc)] hover:bg-[var(--cm-surface-hover,#1e293b)] transition-colors shrink-0"
          >
            <CmCloseIcon size={14} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto cad-scroll px-5 py-4 space-y-5">
          {/* DWG Engine Section */}
          <section className="space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--cm-accent,#2dd4bf)]">
                Open-Source DWG / DXF Viewer Stack
              </h3>
              <span className="text-[10.5px] font-mono text-[var(--cm-text-subtle,#64748b)]">
                Isolated Web Worker
              </span>
            </div>

            <div className="rounded-lg border border-[var(--cm-border,#1e293b)] divide-y divide-[var(--cm-border,#1e293b)] overflow-hidden">
              {DWG_CREDITS.map((credit) => (
                <div key={credit.name} className="px-3.5 py-2.5 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <a
                        href={credit.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[12.5px] font-semibold text-[var(--cm-text,#f8fafc)] hover:text-[var(--cm-accent,#2dd4bf)] underline decoration-[var(--cm-border-strong,#334155)] underline-offset-2 transition-colors"
                      >
                        {credit.name}
                      </a>
                      {credit.version && (
                        <span className="text-[10.5px] font-mono text-[var(--cm-text-subtle,#64748b)]">
                          v{credit.version}
                        </span>
                      )}
                    </div>
                    <span className="text-[10.5px] font-mono font-medium text-[var(--cm-accent,#2dd4bf)] whitespace-nowrap">
                      {credit.license}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-[var(--cm-text-muted,#94a3b8)] leading-relaxed">
                    {credit.role}
                  </p>
                </div>
              ))}
            </div>

            <p className="text-[11px] text-[var(--cm-text-subtle,#64748b)] leading-relaxed">
              DWG and DXF decoding runs locally inside your browser/desktop via WebAssembly in a
              dedicated worker thread (`viewerParserWorker.ts`). Original drawing files are never
              uploaded or modified in read-only viewer mode.
            </p>
          </section>

          {/* Core Platform Section */}
          <section className="space-y-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--cm-text-muted,#94a3b8)]">
              Core Platform &amp; Typography
            </h3>
            <div className="rounded-lg border border-[var(--cm-border,#1e293b)] divide-y divide-[var(--cm-border,#1e293b)] overflow-hidden">
              {PLATFORM_CREDITS.map((credit) => (
                <div
                  key={credit.name}
                  className="px-3.5 py-2 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <a
                        href={credit.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[12px] font-medium text-[var(--cm-text,#f8fafc)] hover:text-[var(--cm-accent,#2dd4bf)] transition-colors truncate"
                      >
                        {credit.name}
                      </a>
                      {credit.version && (
                        <span className="text-[10px] font-mono text-[var(--cm-text-subtle,#64748b)] shrink-0">
                          v{credit.version}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[var(--cm-text-subtle,#64748b)] truncate">
                      {credit.role}
                    </p>
                  </div>
                  <span className="text-[10.5px] font-mono text-[var(--cm-text-muted,#94a3b8)] whitespace-nowrap shrink-0">
                    {credit.license}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 flex items-center justify-between gap-3 border-t border-[var(--cm-border,#1e293b)] bg-[var(--cm-surface,#0a0f18)] shrink-0">
          <span className="text-[11px] text-[var(--cm-text-subtle,#64748b)]">
            Full notices available in THIRD_PARTY_NOTICES.md
          </span>
          <button
            type="button"
            onClick={onClose}
            className="h-7 px-3.5 rounded-md bg-[var(--cm-accent,#14b8a6)] text-[#041016] text-[11.5px] font-semibold hover:opacity-90 transition-opacity"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
