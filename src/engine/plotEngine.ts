import { getDocumentBBox } from './math';
import { PAPER_DIMENSIONS_MM } from './pdfPrint';
import { getPaperSheetFitCamera, renderCadViewport } from './renderer';
import type { DrawingDocument, PageSetup } from './types';

function applyPlotStyleHex(hex: string, setup: PageSetup, lightSheet: boolean): string {
  const effectiveTable =
    setup.plotWithStyles === false
      ? 'none'
      : setup.plotStyleTable || (setup.colorMode === 'monochrome' ? 'monochrome' : 'acad');

  if (effectiveTable === 'monochrome' || (setup.colorMode === 'monochrome' && !setup.plotStyleTable)) {
    return '#111827';
  }
  const low = (hex || '#000000').toLowerCase();
  let normalized = hex;
  if (lightSheet && (low === '#ffffff' || low === '#fff' || low === '#f8fafc')) {
    normalized = '#0f172a';
  }
  if (effectiveTable === 'grayscale') {
    const m = /^#?([0-9a-f]{6})$/i.exec(normalized);
    if (!m) return '#334155';
    const r = parseInt(m[1].slice(0, 2), 16);
    const g = parseInt(m[1].slice(2, 4), 16);
    const b = parseInt(m[1].slice(4, 6), 16);
    const lum = Math.min(155, Math.round(0.299 * r + 0.587 * g + 0.114 * b));
    const hx = lum.toString(16).padStart(2, '0');
    return `#${hx}${hx}${hx}`;
  }
  if (effectiveTable === 'screening50') {
    const m = /^#?([0-9a-f]{6})$/i.exec(normalized);
    if (!m) return '#64748b';
    const r = Math.min(220, Math.round(110 + parseInt(m[1].slice(0, 2), 16) * 0.45));
    const g = Math.min(220, Math.round(110 + parseInt(m[1].slice(2, 4), 16) * 0.45));
    const b = Math.min(220, Math.round(110 + parseInt(m[1].slice(4, 6), 16) * 0.45));
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
  }
  return normalized;
}

export function renderPlotSheetToCanvas(
  doc: DrawingDocument,
  setup: PageSetup,
  canvas: HTMLCanvasElement,
  widthPx: number,
  heightPx: number,
  overrideLayoutId?: string
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  canvas.width = widthPx;
  canvas.height = heightPx;
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, widthPx, heightPx);

  const targetLayout =
    doc.layouts.find((l) => l.id === (overrideLayoutId || doc.activeLayoutId)) || doc.layouts[0];
  const isPaperPreview = Boolean(targetLayout && !targetLayout.isModel && setup.plotArea !== 'window');

  const plotTrans = setup.plotTransparency !== false;
  const styledDoc: DrawingDocument = {
    ...doc,
    activeLayoutId: isPaperPreview ? targetLayout.id : 'model',
    layers: doc.layers.map((l) => {
      const layerCol = l.color === 'BYLAYER' ? '#ffffff' : l.color;
      return {
        ...l,
        color: applyPlotStyleHex(layerCol, setup, true),
        transparency: plotTrans ? l.transparency : 0,
      };
    }),
    entities: doc.entities.map((e) => ({
      ...e,
      color:
        e.color === 'BYLAYER' || e.color === 'BYBLOCK'
          ? e.color
          : applyPlotStyleHex(e.color, setup, true),
      transparency: plotTrans ? e.transparency : 0,
    })),
    layouts: doc.layouts.map((lay) => {
      if (lay.id !== targetLayout?.id || lay.isModel) return lay;
      return {
        ...lay,
        paperSize: setup.paperSize,
        orientation: setup.orientation,
        viewports: lay.viewports.map((vp) => ({
          ...vp,
          backgroundColor: '#ffffff',
          showGrid: false,
          visualStyle: '2d_wireframe',
        })),
        paperEntities: setup.hidePaperspaceObjects
          ? []
          : (lay.paperEntities || []).map((pe) => ({
              ...pe,
              color:
                pe.color === 'BYLAYER' || pe.color === 'BYBLOCK'
                  ? pe.color
                  : applyPlotStyleHex(pe.color, setup, true),
              transparency: plotTrans ? pe.transparency : 0,
            })),
      };
    }),
    settings: {
      ...doc.settings,
      backgroundColor: '#ffffff',
      paperBackgroundColor: '#ffffff',
      paperSheetColor: '#ffffff',
      grid: false,
      lineweightDisplay: setup.useLineweights,
    },
  };

  if (setup.plotUpsideDown) {
    ctx.translate(widthPx, heightPx);
    ctx.rotate(Math.PI);
  }

  const pxOffsetX = setup.centerPlot ? 0 : ((setup.offsetX ?? 0) * widthPx) / 420;
  const pxOffsetY = setup.centerPlot ? 0 : -((setup.offsetY ?? 0) * heightPx) / 297;

  const activeStyledLayout =
    styledDoc.layouts.find((l) => l.id === styledDoc.activeLayoutId) || styledDoc.layouts[0];

  const previewCam = isPaperPreview
    ? (() => {
        const baseCam = getPaperSheetFitCamera(activeStyledLayout, widthPx, heightPx, 10);
        return {
          ...baseCam,
          panX: baseCam.panX + pxOffsetX,
          panY: baseCam.panY + pxOffsetY,
        };
      })()
    : (() => {
        const bbox =
          setup.plotArea === 'window' && setup.windowMin && setup.windowMax
            ? {
                minX: Math.min(setup.windowMin.x, setup.windowMax.x),
                minY: Math.min(setup.windowMin.y, setup.windowMax.y),
                maxX: Math.max(setup.windowMin.x, setup.windowMax.x),
                maxY: Math.max(setup.windowMin.y, setup.windowMax.y),
              }
            : getDocumentBBox(styledDoc.entities, styledDoc.blocks) || {
                minX: 0,
                minY: 0,
                maxX: 1000,
                maxY: 1000,
              };
        const worldW = Math.max(1, bbox.maxX - bbox.minX);
        const worldH = Math.max(1, bbox.maxY - bbox.minY);
        const paper = PAPER_DIMENSIONS_MM[setup.paperSize] || PAPER_DIMENSIONS_MM.A3;
        const pageWmm = setup.orientation === 'landscape' ? paper.height : paper.width;
        const pageHmm = setup.orientation === 'landscape' ? paper.width : paper.height;
        const pxPerMm = Math.min(widthPx / pageWmm, heightPx / pageHmm);
        const zoom =
          setup.scaleMode === 'fit'
            ? Math.min((widthPx - 32) / worldW, (heightPx - 42) / worldH) * 0.9
            : Math.max(1e-6, setup.customScale) * pxPerMm;
        const cx = (bbox.minX + bbox.maxX) / 2;
        const cy = (bbox.minY + bbox.maxY) / 2;
        return {
          panX: widthPx / 2 - cx * zoom + pxOffsetX,
          panY: heightPx / 2 + cy * zoom + pxOffsetY,
          zoom,
        };
      })();

  renderCadViewport(ctx, widthPx, heightPx, 1, styledDoc, previewCam, {
    selectedIds: new Set(),
    hoveredId: null,
    cursorWorld: null,
    cursorScreen: null,
    snapResult: null,
    selectionBox: null,
    previewEntities: [],
    showCrosshair: false,
  });

  if (!isPaperPreview) {
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.strokeRect(8, 8, widthPx - 16, heightPx - 16);
  }

  if (setup.plotStampOn) {
    const scaleText =
      setup.scaleMode === 'fit' ? 'Fit' : `1:${Math.round(1 / Math.max(1e-6, setup.customScale))}`;
    const stampText = `${doc.metadata.filename || 'Drawing.dwg'} · ${targetLayout?.name || 'Model'} · ${setup.paperSize} (${scaleText}) · ${new Date().toISOString().slice(0, 10)}`;
    ctx.font = '500 9px "JetBrains Mono", monospace';
    ctx.fillStyle = '#475569';
    ctx.fillText(stampText, 12, heightPx - 10);
  }

  ctx.restore();
}

export async function renderPlotSheetToPngBlob(
  doc: DrawingDocument,
  setup: PageSetup,
  overrideLayoutId?: string
): Promise<Blob> {
  const basePaper = PAPER_DIMENSIONS_MM[setup.paperSize] || PAPER_DIMENSIONS_MM.A3;
  const pageWmm = setup.orientation === 'landscape' ? basePaper.height : basePaper.width;
  const pageHmm = setup.orientation === 'landscape' ? basePaper.width : basePaper.height;
  const aspect = pageWmm / Math.max(1, pageHmm);
  const dpiFactor =
    setup.quality === 'maximum' || (setup.dpi ?? 300) >= 600
      ? 2400
      : setup.quality === 'presentation'
        ? 2000
        : setup.quality === 'draft'
          ? 1200
          : 1650;
  const widthPx = aspect >= 1 ? dpiFactor : Math.round(dpiFactor * aspect);
  const heightPx = aspect >= 1 ? Math.round(dpiFactor / aspect) : dpiFactor;

  const canvas = document.createElement('canvas');
  renderPlotSheetToCanvas(doc, setup, canvas, widthPx, heightPx, overrideLayoutId);
  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to generate plot PNG image.'))),
      'image/png'
    );
  });
}

export async function triggerIframeSystemPrint(
  doc: DrawingDocument,
  setup: PageSetup
): Promise<{ printedPages: number }> {
  const basePaper = PAPER_DIMENSIONS_MM[setup.paperSize] || PAPER_DIMENSIONS_MM.A3;
  const pageWmm = setup.orientation === 'landscape' ? basePaper.height : basePaper.width;
  const pageHmm = setup.orientation === 'landscape' ? basePaper.width : basePaper.height;

  const layoutList = setup.batchAllLayouts
    ? doc.layouts.filter((l) => !l.isModel)
    : [doc.layouts.find((l) => l.id === doc.activeLayoutId) || doc.layouts[0]];
  const pages = layoutList.length > 0 ? layoutList : [doc.layouts[0]];

  const dataUrls: string[] = [];
  for (const lay of pages) {
    const canvas = document.createElement('canvas');
    const aspect = pageWmm / Math.max(1, pageHmm);
    const w = aspect >= 1 ? 1900 : Math.round(1900 * aspect);
    const h = aspect >= 1 ? Math.round(1900 / aspect) : 1900;
    renderPlotSheetToCanvas(doc, setup, canvas, w, h, lay?.id);
    dataUrls.push(canvas.toDataURL('image/png'));
  }

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';
  document.body.appendChild(iframe);

  const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!iframeDoc) {
    iframe.remove();
    throw new Error('Unable to initialize system print spool frame.');
  }

  const imgTags = dataUrls
    .map(
      (src) =>
        `<div class="plot-page"><img src="${src}" alt="CAD Plot Sheet" /></div>`
    )
    .join('\n');

  iframeDoc.open();
  iframeDoc.write(`<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>Plot - ${doc.metadata.filename || 'Drawing'}</title>
<style>
  @page { size: ${pageWmm.toFixed(1)}mm ${pageHmm.toFixed(1)}mm; margin: 0; }
  html, body { margin: 0; padding: 0; background: #fff; }
  .plot-page { width: ${pageWmm.toFixed(1)}mm; height: ${pageHmm.toFixed(1)}mm; page-break-after: always; display: flex; align-items: center; justify-content: center; overflow: hidden; }
  .plot-page:last-child { page-break-after: auto; }
  .plot-page img { width: 100%; height: 100%; object-fit: contain; display: block; }
</style>
</head>
<body>
${imgTags}
</body>
</html>`);
  iframeDoc.close();

  await new Promise<void>((resolve) => {
    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        setTimeout(() => {
          iframe.remove();
          resolve();
        }, 1200);
      }
    }, 180);
  });

  return { printedPages: pages.length };
}
