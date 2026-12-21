import type { DrawingDocument } from './types';
import { generateCmdPreviewSvg } from './cmdFormat';

export interface SheetSetEntry {
  index: number;
  total: number;
  layoutId: string;
  sheetNumber: string;
  title: string;
  paperSize: string;
  orientation: 'landscape' | 'portrait';
  scaleLabel: string;
  revision: string;
  date: string;
}

export function buildBatchSheetManifest(
  doc: DrawingDocument,
  options?: { revision?: string; projectTitle?: string }
): SheetSetEntry[] {
  const layouts = doc.layouts.filter((l) => !l.isModel);
  const effectiveLayouts = layouts.length > 0 ? layouts : doc.layouts;
  const date = new Date().toISOString().slice(0, 10);
  const rev = options?.revision || 'A';

  return effectiveLayouts.map((lay, i) => ({
    index: i + 1,
    total: effectiveLayouts.length,
    layoutId: lay.id,
    sheetNumber: `${String(i + 1).padStart(2, '0')} / ${String(effectiveLayouts.length).padStart(2, '0')}`,
    title: lay.name || options?.projectTitle || doc.metadata?.filename || `Sheet ${i + 1}`,
    paperSize: lay.paperSize || 'A3',
    orientation: lay.orientation || 'landscape',
    scaleLabel: lay.viewports?.[0]?.modelScale ? `1:${Math.round(1 / lay.viewports[0].modelScale)}` : 'NTS',
    revision: rev,
    date,
  }));
}

/**
 * Generates a self-contained multi-page vector HTML plot book ready for Save-as-PDF printing.
 */
export function generateBatchPlotBookHtml(
  doc: DrawingDocument,
  options?: { revision?: string; projectTitle?: string }
): string {
  const manifest = buildBatchSheetManifest(doc, options);
  const previewSvg = generateCmdPreviewSvg(doc, 920, 560);
  const project = options?.projectTitle || doc.metadata?.filename || 'CAD MASTER Project';

  const pages = manifest
    .map(
      (s) => `
    <section class="sheet">
      <div class="frame">
        <div class="canvas-area">${previewSvg}</div>
        <footer class="title-block">
          <div><small>PROJECT</small><strong>${project}</strong></div>
          <div><small>SHEET TITLE</small><strong>${s.title}</strong></div>
          <div><small>PAPER / SCALE</small><strong>${s.paperSize} ${s.orientation.toUpperCase()} · ${s.scaleLabel}</strong></div>
          <div><small>REV / DATE</small><strong>${s.revision} · ${s.date}</strong></div>
          <div><small>SHEET NO</small><strong>${s.sheetNumber}</strong></div>
        </footer>
      </div>
    </section>`
    )
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${project} — Batch Sheet Set</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: "Plus Jakarta Sans", system-ui, sans-serif; background: #e2e8f0; color: #0f172a; }
    .sheet { page-break-after: always; padding: 14mm; min-height: 100vh; display: flex; }
    .frame { flex: 1; background: #fff; border: 1.5px solid #0f172a; display: flex; flex-direction: column; }
    .canvas-area { flex: 1; display: flex; align-items: center; justify-content: center; padding: 8mm; }
    .canvas-area svg { width: 100%; height: 100%; max-height: 75vh; }
    .title-block { display: grid; grid-template-columns: 2fr 2fr 1.2fr 1fr 0.8fr; border-top: 1.5px solid #0f172a; }
    .title-block > div { padding: 4mm; border-right: 1px solid #cbd5e1; display: flex; flex-direction: column; gap: 2px; }
    .title-block > div:last-child { border-right: none; }
    small { font-size: 8px; letter-spacing: 0.08em; color: #64748b; font-weight: 600; }
    strong { font-size: 11px; }
    @media print { body { background: #fff; } .sheet { padding: 0; } }
  </style>
</head>
<body>${pages}</body>
</html>`;
}
