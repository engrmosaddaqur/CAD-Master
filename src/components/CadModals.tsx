import React, { useEffect, useRef, useState } from 'react';
import { X, Download, Printer, Check, FileCode, Layers, Search, Play } from 'lucide-react';
import { generateVectorPdf, PAPER_DIMENSIONS_MM } from '../engine/pdfPrint';
import { renderCadViewport } from '../engine/renderer';
import { getDocumentBBox } from '../engine/math';
import { COMMAND_REGISTRY, type CadCommandId, type CommandDefinition } from '../engine/commands';
import { CadToolIcon } from './CadIcons';
import type { RecentFileEntry } from '../engine/storage';
import type {
  DimensionStyle,
  DrawingDocument,
  OSnapMode,
  PageSetup,
  PaperSizeName,
} from '../engine/types';

export type ActiveModalType =
  | null
  | 'dimstyle'
  | 'print'
  | 'settings'
  | 'templates'
  | 'dwg_notice'
  | 'save_as'
  | 'tool_guide'
  | 'text_prompt'
  | 'array_prompt'
  | 'about';

export const DimStyleModal: React.FC<{
  doc: DrawingDocument;
  onUpdate: (updater: (prev: DrawingDocument) => DrawingDocument) => void;
  onClose: () => void;
}> = ({ doc, onUpdate, onClose }) => {
  const [selectedId, setSelectedId] = useState(doc.activeDimStyleId);
  const style = doc.dimStyles.find((s) => s.id === selectedId) || doc.dimStyles[0];

  const updateStyle = (patch: Partial<DimensionStyle>) => {
    onUpdate((prev) => ({
      ...prev,
      dimStyles: prev.dimStyles.map((s) => (s.id === style.id ? { ...s, ...patch } : s)),
    }));
  };

  return (
    <ModalShell title="Dimension Style Manager" onClose={onClose} width="max-w-xl">
      <div className="grid grid-cols-1 sm:grid-cols-[170px_1fr] gap-4">
        <div className="space-y-2 border-r border-[#333a47] pr-3">
          <div className="text-[11px] font-semibold text-[#94a3b8]">STYLES</div>
          <div className="space-y-1">
            {doc.dimStyles.map((s) => (
              <button
                key={s.id}
                onClick={() => setSelectedId(s.id)}
                className={`w-full text-left px-2.5 py-1.5 rounded text-xs flex items-center justify-between ${
                  s.id === style.id
                    ? 'bg-[#38bdf8]/20 text-[#38bdf8] border border-[#38bdf8]/50'
                    : 'bg-[#1a1e26] text-[#cbd5e1] hover:bg-[#252a35]'
                }`}
              >
                <span className="truncate">{s.name}</span>
                {doc.activeDimStyleId === s.id && <Check size={12} />}
              </button>
            ))}
          </div>
          <button
            onClick={() =>
              onUpdate((prev) => ({ ...prev, activeDimStyleId: style.id }))
            }
            className="w-full py-1.5 px-2 bg-[#2c3442] hover:bg-[#38bdf8] hover:text-[#0f172a] rounded text-xs font-medium transition-colors"
          >
            Set Current
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <Field label="Text Height">
            <input
              type="number"
              step="any"
              value={style.textHeight}
              onChange={(e) => updateStyle({ textHeight: Math.max(1, parseFloat(e.target.value) || 10) })}
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1 text-white tabular-nums"
            />
          </Field>
          <Field label="Arrow Size">
            <input
              type="number"
              step="any"
              value={style.arrowSize}
              onChange={(e) => updateStyle({ arrowSize: Math.max(1, parseFloat(e.target.value) || 10) })}
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1 text-white tabular-nums"
            />
          </Field>
          <Field label="Ext Line Offset">
            <input
              type="number"
              step="any"
              value={style.extLineOffset}
              onChange={(e) => updateStyle({ extLineOffset: Math.max(0, parseFloat(e.target.value) || 0) })}
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1 text-white tabular-nums"
            />
          </Field>
          <Field label="Ext Line Extend">
            <input
              type="number"
              step="any"
              value={style.extLineExtend}
              onChange={(e) => updateStyle({ extLineExtend: Math.max(0, parseFloat(e.target.value) || 0) })}
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1 text-white tabular-nums"
            />
          </Field>
          <Field label="Precision (Decimals)">
            <input
              type="number"
              min={0}
              max={6}
              value={style.precision}
              onChange={(e) => updateStyle({ precision: Math.max(0, Math.min(6, parseInt(e.target.value, 10) || 0)) })}
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1 text-white tabular-nums"
            />
          </Field>
          <Field label="Scale Factor">
            <input
              type="number"
              step="0.1"
              value={style.scaleFactor}
              onChange={(e) => updateStyle({ scaleFactor: Math.max(0.001, parseFloat(e.target.value) || 1) })}
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1 text-white tabular-nums"
            />
          </Field>
          <Field label="Unit Format">
            <select
              value={style.unitFormat}
              onChange={(e) => updateStyle({ unitFormat: e.target.value as DimensionStyle['unitFormat'] })}
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1 text-white"
            >
              <option value="Decimal">Decimal</option>
              <option value="Architectural">Architectural</option>
              <option value="Engineering">Engineering</option>
            </select>
          </Field>
          <Field label="Decimal Separator">
            <select
              value={style.decimalSeparator}
              onChange={(e) => updateStyle({ decimalSeparator: e.target.value as '.' | ',' })}
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1 text-white"
            >
              <option value=".">Period (.)</option>
              <option value=",">Comma (,)</option>
            </select>
          </Field>
          <Field label="Unit Suffix">
            <input
              type="text"
              value={style.unitSuffix}
              onChange={(e) => updateStyle({ unitSuffix: e.target.value })}
              placeholder="e.g. mm"
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1 text-white"
            />
          </Field>
          <Field label="Text Placement">
            <select
              value={style.textPlacement}
              onChange={(e) => updateStyle({ textPlacement: e.target.value as 'above' | 'centered' })}
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1 text-white"
            >
              <option value="above">Above Line</option>
              <option value="centered">Centered</option>
            </select>
          </Field>
          <Field label="Dimension Color">
            <input
              type="color"
              value={style.color}
              onChange={(e) => updateStyle({ color: e.target.value })}
              className="w-full h-7 bg-[#13161c] border border-[#343b48] rounded cursor-pointer"
            />
          </Field>
        </div>
      </div>
    </ModalShell>
  );
};

export const PrintPlotModal: React.FC<{
  doc: DrawingDocument;
  onClose: () => void;
}> = ({ doc, onClose }) => {
  const [setup, setSetup] = useState<PageSetup>({
    paperSize: 'A3',
    orientation: 'landscape',
    plotArea: 'extents',
    scaleMode: 'fit',
    customScale: 0.02,
    colorMode: 'color',
    useLineweights: true,
  });
  const previewRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = 360;
    const h = 250;
    canvas.width = w;
    canvas.height = h;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    const bbox = getDocumentBBox(doc.entities, doc.blocks) || { minX: 0, minY: 0, maxX: 1000, maxY: 1000 };
    const worldW = Math.max(1, bbox.maxX - bbox.minX);
    const worldH = Math.max(1, bbox.maxY - bbox.minY);
    const zoom = Math.min((w - 36) / worldW, (h - 46) / worldH) * 0.9;
    const cx = (bbox.minX + bbox.maxX) / 2;
    const cy = (bbox.minY + bbox.maxY) / 2;

    const monoDoc: DrawingDocument = {
      ...doc,
      activeLayoutId: 'model',
      layers: doc.layers.map((l) => ({
        ...l,
        color:
          setup.colorMode === 'monochrome'
            ? '#111827'
            : l.color.toLowerCase() === '#ffffff'
              ? '#0f172a'
              : l.color,
      })),
      entities: doc.entities.map((e) => ({
        ...e,
        color:
          setup.colorMode === 'monochrome'
            ? '#111827'
            : e.color.toLowerCase() === '#ffffff'
              ? '#0f172a'
              : e.color,
      })),
      settings: {
        ...doc.settings,
        backgroundColor: '#ffffff',
        grid: false,
        lineweightDisplay: setup.useLineweights,
      },
    };

    renderCadViewport(
      ctx,
      w,
      h,
      1,
      monoDoc,
      { panX: w / 2 - cx * zoom, panY: h / 2 + cy * zoom, zoom },
      {
        selectedIds: new Set(),
        hoveredId: null,
        cursorWorld: null,
        cursorScreen: null,
        snapResult: null,
        selectionBox: null,
        previewEntities: [],
        showCrosshair: false,
      }
    );

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.strokeRect(10, 10, w - 20, h - 20);
  }, [doc, setup]);

  const handleExportPdf = () => {
    const bytes = generateVectorPdf(doc, setup);
    const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${doc.metadata.filename.replace(/\.[^.]+$/, '')}_${setup.paperSize}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <ModalShell title="Plot / Page Setup & Vector PDF Export" onClose={onClose} width="max-w-2xl">
      <div className="grid grid-cols-1 md:grid-cols-[1fr_360px] gap-4">
        <div className="space-y-2.5 text-xs">
          <Field label="Paper Size">
            <select
              value={setup.paperSize}
              onChange={(e) => setSetup({ ...setup, paperSize: e.target.value as PaperSizeName })}
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1.5 text-white"
            >
              {(Object.keys(PAPER_DIMENSIONS_MM) as PaperSizeName[]).map((sz) => (
                <option key={sz} value={sz}>
                  {sz} ({PAPER_DIMENSIONS_MM[sz].width} × {PAPER_DIMENSIONS_MM[sz].height} mm)
                </option>
              ))}
            </select>
          </Field>
          <Field label="Orientation">
            <div className="grid grid-cols-2 gap-1.5">
              {(['landscape', 'portrait'] as const).map((o) => (
                <button
                  key={o}
                  onClick={() => setSetup({ ...setup, orientation: o })}
                  className={`py-1.5 rounded border capitalize ${
                    setup.orientation === o
                      ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8]'
                      : 'bg-[#15181e] border-[#343b48] text-[#94a3b8]'
                  }`}
                >
                  {o}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Plot Scale">
            <select
              value={setup.scaleMode}
              onChange={(e) => setSetup({ ...setup, scaleMode: e.target.value as 'fit' | 'custom' })}
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1.5 text-white"
            >
              <option value="fit">Fit to Paper</option>
              <option value="custom">Custom Scale Factor</option>
            </select>
          </Field>
          {setup.scaleMode === 'custom' && (
            <Field label="Scale Ratio (mm/unit)">
              <input
                type="number"
                step="0.005"
                value={setup.customScale}
                onChange={(e) => setSetup({ ...setup, customScale: Math.max(0.0001, parseFloat(e.target.value) || 0.01) })}
                className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1 text-white tabular-nums"
              />
            </Field>
          )}
          <Field label="Plot Style">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => setSetup({ ...setup, colorMode: 'color' })}
                className={`py-1.5 rounded border ${
                  setup.colorMode === 'color'
                    ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8]'
                    : 'bg-[#15181e] border-[#343b48] text-[#94a3b8]'
                }`}
              >
                Color Plot
              </button>
              <button
                onClick={() => setSetup({ ...setup, colorMode: 'monochrome' })}
                className={`py-1.5 rounded border ${
                  setup.colorMode === 'monochrome'
                    ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8]'
                    : 'bg-[#15181e] border-[#343b48] text-[#94a3b8]'
                }`}
              >
                Monochrome
              </button>
            </div>
          </Field>
          <label className="flex items-center gap-2 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={setup.useLineweights}
              onChange={(e) => setSetup({ ...setup, useLineweights: e.target.checked })}
            />
            <span>Plot Object Lineweights</span>
          </label>

          <div className="pt-3 flex gap-2">
            <button
              onClick={handleExportPdf}
              className="flex-1 py-2 px-3 bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0f172a] font-semibold rounded flex items-center justify-center gap-1.5 transition-colors"
            >
              <Download size={14} />
              Export Vector PDF
            </button>
            <button
              onClick={() => window.print()}
              className="py-2 px-3 bg-[#2c3442] hover:bg-[#3b4556] text-white rounded flex items-center justify-center gap-1.5 border border-[#424c5f]"
            >
              <Printer size={14} />
              Print
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold text-[#94a3b8]">PRINT PREVIEW ({setup.paperSize})</div>
          <canvas
            ref={previewRef}
            className="w-full rounded border border-[#343b48] bg-white"
          />
          <div className="text-[11px] text-[#94a3b8]">
            Vector PDF 1.4 output preserves crisp geometry, lineweights, layers, and title block border at any zoom level.
          </div>
        </div>
      </div>
    </ModalShell>
  );
};

export const WorkspaceSettingsModal: React.FC<{
  doc: DrawingDocument;
  onUpdate: (updater: (prev: DrawingDocument) => DrawingDocument) => void;
  onClose: () => void;
}> = ({ doc, onUpdate, onClose }) => {
  const osnapList: Array<{ key: OSnapMode; label: string }> = [
    { key: 'endpoint', label: 'Endpoint' },
    { key: 'midpoint', label: 'Midpoint' },
    { key: 'center', label: 'Center' },
    { key: 'node', label: 'Node' },
    { key: 'quadrant', label: 'Quadrant' },
    { key: 'intersection', label: 'Intersection' },
    { key: 'perpendicular', label: 'Perpendicular' },
    { key: 'tangent', label: 'Tangent' },
    { key: 'nearest', label: 'Nearest' },
    { key: 'extension', label: 'Extension' },
    { key: 'parallel', label: 'Parallel' },
  ];

  const updateSettings = (patch: Partial<DrawingDocument['settings']>) => {
    onUpdate((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  };

  return (
    <ModalShell title="Drafting & Workspace Settings" onClose={onClose} width="max-w-xl">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div className="space-y-2.5">
          <div className="text-[11px] font-semibold text-[#94a3b8]">OBJECT SNAP MODES (F3)</div>
          <div className="grid grid-cols-2 gap-1.5 bg-[#161920] border border-[#2f3643] rounded p-2.5">
            {osnapList.map((item) => (
              <label key={item.key} className="flex items-center gap-1.5 cursor-pointer text-[#cbd5e1]">
                <input
                  type="checkbox"
                  checked={doc.settings.osnapModes[item.key]}
                  onChange={(e) =>
                    updateSettings({
                      osnapModes: { ...doc.settings.osnapModes, [item.key]: e.target.checked },
                    })
                  }
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="text-[11px] font-semibold text-[#94a3b8]">DISPLAY & CURSOR</div>
          <Field label="Model Space Background">
            <input
              type="color"
              value={doc.settings.backgroundColor}
              onChange={(e) => updateSettings({ backgroundColor: e.target.value })}
              className="w-full h-7 bg-[#13161c] border border-[#343b48] rounded cursor-pointer"
            />
          </Field>
          <Field label="Crosshair Color">
            <input
              type="color"
              value={doc.settings.crosshairColor}
              onChange={(e) => updateSettings({ crosshairColor: e.target.value })}
              className="w-full h-7 bg-[#13161c] border border-[#343b48] rounded cursor-pointer"
            />
          </Field>
          <Field label="Selection Color">
            <input
              type="color"
              value={doc.settings.selectionColor}
              onChange={(e) => updateSettings({ selectionColor: e.target.value })}
              className="w-full h-7 bg-[#13161c] border border-[#343b48] rounded cursor-pointer"
            />
          </Field>
          <Field label={`Crosshair Size (${doc.settings.crosshairSize}%)`}>
            <input
              type="range"
              min={10}
              max={100}
              value={doc.settings.crosshairSize}
              onChange={(e) => updateSettings({ crosshairSize: Number(e.target.value) })}
              className="w-full"
            />
          </Field>
        </div>
      </div>
    </ModalShell>
  );
};

export const TemplatesModal: React.FC<{
  recentFiles: RecentFileEntry[];
  onLoadTemplate: (key: 'dwg' | 'building' | 'blank' | 'flange' | 'railway') => void;
  onLoadRecent: (filename: string) => void;
  onClose: () => void;
}> = ({ recentFiles, onLoadTemplate, onLoadRecent, onClose }) => {
  const templates = [
    {
      key: 'dwg' as const,
      title: 'Blank .DWG Drawing (Model Space)',
      desc: 'Start immediately in Model Space with a clean .DWG workspace ready for drafting and DWG FastView.',
    },
    {
      key: 'building' as const,
      title: 'Architectural Ground Floor Plan (mm)',
      desc: 'Structural grid, 250mm RC walls, doors, windows, columns, hatches, and associative dims.',
    },
    {
      key: 'blank' as const,
      title: 'Blank Metric A3 Template (mm)',
      desc: 'Clean architectural/engineering layers, ISO-25 dimstyle, and A3 Layout sheets.',
    },
    {
      key: 'flange' as const,
      title: 'Mechanical Flange & Bolt Circle (mm)',
      desc: 'Precision concentric bores, 6-bolt PCD array, centerlines, and diameter callouts.',
    },
    {
      key: 'railway' as const,
      title: 'Railway 1676mm Broad Gauge Turnout (m)',
      desc: 'Double-rail MLine track geometry, centerline alignment, and 1-in-12 turnout curve.',
    },
  ];

  return (
    <ModalShell title="New Drawing Templates & Recent Files" onClose={onClose} width="max-w-xl">
      <div className="space-y-4 text-xs">
        <div>
          <div className="text-[11px] font-semibold text-[#94a3b8] mb-2">ENGINEERING TEMPLATES</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {templates.map((t) => (
              <button
                key={t.key}
                onClick={() => {
                  onLoadTemplate(t.key);
                  onClose();
                }}
                className="text-left p-2.5 rounded bg-[#181c23] hover:bg-[#232934] border border-[#313846] hover:border-[#38bdf8] transition-colors space-y-1"
              >
                <div className="font-semibold text-[#e2e8f0]">{t.title}</div>
                <div className="text-[11px] text-[#94a3b8] leading-snug">{t.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {recentFiles.length > 0 && (
          <div>
            <div className="text-[11px] font-semibold text-[#94a3b8] mb-2">RECENT DRAWINGS</div>
            <div className="space-y-1 max-h-40 overflow-y-auto cad-scroll">
              {recentFiles.map((rf) => (
                <button
                  key={rf.filename}
                  onClick={() => {
                    onLoadRecent(rf.filename);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded bg-[#181c23] hover:bg-[#232934] border border-[#2f3643] text-left"
                >
                  <div>
                    <div className="font-medium text-white">{rf.filename}</div>
                    <div className="text-[10px] text-[#94a3b8]">
                      {rf.entityCount} entities · {new Date(rf.modifiedAt).toLocaleString()}
                    </div>
                  </div>
                  <span className="text-[#38bdf8] text-[11px]">Open</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </ModalShell>
  );
};

export const DwgCompatibilityModal: React.FC<{
  onExportDxf: () => void;
  onExportSvg: () => void;
  onExportPng: () => void;
  onExportNative: () => void;
  onImportFile: () => void;
  onConvertDwgToDxf: () => void;
  onClose: () => void;
}> = ({
  onExportDxf,
  onExportSvg,
  onExportPng,
  onExportNative,
  onImportFile,
  onConvertDwgToDxf,
  onClose,
}) => (
  <ModalShell title="CAD File Formats & .DWG Converter" onClose={onClose} width="max-w-xl">
    <div className="space-y-3 text-xs text-[#cbd5e1] leading-relaxed">
      <div className="flex items-start gap-2.5 p-2.5 rounded bg-[#38bdf8]/10 border border-[#38bdf8]/40 text-[#bae6fd]">
        <FileCode size={18} className="shrink-0 mt-0.5 text-[#38bdf8]" />
        <div>
          <div className="font-semibold mb-0.5 text-white">AutoCAD .DWG Binary Import & .DXF Converter Ready</div>
          CAD MASTER runs an embedded LibreDWG WebAssembly engine directly in your workspace to parse binary <code>.dwg</code> files (R13–R2022+) with layers, blocks, hatches, dimensions, splines, and polylines, or convert <code>.dwg</code> files directly to <code>.dxf</code>.
        </div>
      </div>

      <div className="p-2.5 rounded bg-[#161a21] border border-[#2f3643] space-y-1.5">
        <div className="font-semibold text-white">Supported Drawing File Formats</div>
        <ul className="list-disc pl-4 space-y-1 text-[#94a3b8]">
          <li>
            <strong className="text-[#e2e8f0]">.DWG (AutoCAD Binary R13–R2022+)</strong> — Direct import onto the CAD canvas + 1-click <code>.DWG → .DXF</code> converter. (For exporting back to AutoCAD, use <code>.DXF</code>.)
          </li>
          <li>
            <strong className="text-[#e2e8f0]">.DXF (ASCII AC1015 &amp; Binary DXF)</strong> — Full bi-directional import/export preserving layers, blocks, units, bulges, splines, hatches, text, and dimensions.
          </li>
          <li>
            <strong className="text-[#e2e8f0]">.CADMASTER</strong> — Native lossless CAD MASTER project format with all styles, layouts, and associative dims.
          </li>
          <li>
            <strong className="text-[#e2e8f0]">.SVG / .PNG / Vector .PDF</strong> — Scalable layered SVG import &amp; export, high-resolution PNG blueprint image export, and Vector PDF 1.4 plotting.
          </li>
        </ul>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
        <button
          onClick={() => {
            onImportFile();
            onClose();
          }}
          className="py-2 px-3 bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0f172a] font-semibold rounded transition-colors"
        >
          Open / Import (.DWG, .DXF, .SVG, .CADMASTER)
        </button>
        <button
          onClick={() => {
            onConvertDwgToDxf();
            onClose();
          }}
          className="py-2 px-3 bg-[#2c3442] hover:bg-[#3b4556] text-[#38bdf8] border border-[#38bdf8]/40 rounded font-medium transition-colors"
        >
          Convert .DWG File → .DXF...
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <button
          onClick={() => {
            onExportDxf();
            onClose();
          }}
          className="py-1.5 px-2 bg-[#1c212b] hover:bg-[#2a3140] border border-[#363f50] rounded text-[#e2e8f0]"
        >
          Export .DXF
        </button>
        <button
          onClick={() => {
            onExportSvg();
            onClose();
          }}
          className="py-1.5 px-2 bg-[#1c212b] hover:bg-[#2a3140] border border-[#363f50] rounded text-[#e2e8f0]"
        >
          Export .SVG
        </button>
        <button
          onClick={() => {
            onExportPng();
            onClose();
          }}
          className="py-1.5 px-2 bg-[#1c212b] hover:bg-[#2a3140] border border-[#363f50] rounded text-[#e2e8f0]"
        >
          Export .PNG
        </button>
        <button
          onClick={() => {
            onExportNative();
            onClose();
          }}
          className="py-1.5 px-2 bg-[#1c212b] hover:bg-[#2a3140] border border-[#363f50] rounded text-[#e2e8f0]"
        >
          Save .CADMASTER
        </button>
      </div>
    </div>
  </ModalShell>
);

export type SaveAsFormat = 'dxf' | 'cadmaster' | 'svg' | 'pdf' | 'png';

export const SaveAsModal: React.FC<{
  filename: string;
  onSaveFormat: (format: SaveAsFormat, baseName: string, options: { background: 'dark' | 'light' }) => void;
  onConvertDwgToDxf: () => void;
  onClose: () => void;
}> = ({ filename, onSaveFormat, onConvertDwgToDxf, onClose }) => {
  const initialBase = filename.replace(/\.[^.]+$/, '') || 'Drawing';
  const defaultFmt: SaveAsFormat = filename.toLowerCase().endsWith('.dxf') || filename.toLowerCase().endsWith('.dwg')
    ? 'dxf'
    : 'cadmaster';
  const [baseName, setBaseName] = useState(initialBase);
  const [format, setFormat] = useState<SaveAsFormat>(defaultFmt);
  const [background, setBackground] = useState<'dark' | 'light'>('dark');

  const formatOptions: Array<{
    id: SaveAsFormat;
    ext: string;
    title: string;
    desc: string;
    badge?: string;
  }> = [
    {
      id: 'dxf',
      ext: '.DXF',
      title: 'AutoCAD Drawing Exchange (.dxf)',
      desc: 'Universal AutoCAD AC1015 format preserving layers, blocks, arcs, hatches, text & dimensions.',
      badge: 'AutoCAD Ready',
    },
    {
      id: 'cadmaster',
      ext: '.CADMASTER',
      title: 'CAD MASTER Native Project (.cadmaster)',
      desc: 'Lossless project archive with all dimension styles, associative refs, and paper layouts.',
    },
    {
      id: 'svg',
      ext: '.SVG',
      title: 'Scalable Vector Graphics (.svg)',
      desc: 'Layered vector CAD output for Illustrator, Inkscape, web publishing, and laser cutters.',
    },
    {
      id: 'pdf',
      ext: '.PDF',
      title: 'Vector Plot PDF (.pdf)',
      desc: 'Open Page Setup & Plot dialog to export scaled A0–A4 architectural/engineering PDF sheets.',
    },
    {
      id: 'png',
      ext: '.PNG',
      title: 'High-Res Blueprint Image (.png)',
      desc: 'Crisp 2400×1600 raster drawing snapshot for reports, WhatsApp/email sharing, and previews.',
    },
  ];

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanBase = baseName.trim().replace(/[\\/:*?"<>|]+/g, '_') || 'Drawing';
    onSaveFormat(format, cleanBase, { background });
    onClose();
  };

  return (
    <ModalShell title="Save Drawing As" onClose={onClose} width="max-w-xl">
      <form onSubmit={handleConfirm} className="space-y-3.5 text-xs">
        <Field label="File Name">
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              autoFocus
              value={baseName}
              onChange={(e) => setBaseName(e.target.value)}
              className="flex-1 bg-[#13161c] border border-[#343b48] rounded px-2.5 py-1.5 text-white focus:outline-none focus:border-[#38bdf8]"
            />
            <span className="px-2.5 py-1.5 rounded bg-[#181c23] border border-[#343b48] font-mono-cad text-[#38bdf8] font-semibold">
              .{format}
            </span>
          </div>
        </Field>

        <div className="space-y-1.5">
          <div className="text-[11px] text-[#94a3b8]">Save as type</div>
          <div className="space-y-1.5 max-h-64 overflow-y-auto cad-scroll pr-0.5">
            {formatOptions.map((opt) => {
              const selected = format === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFormat(opt.id)}
                  className={`w-full text-left p-2.5 rounded border transition-colors flex items-start justify-between gap-3 ${
                    selected
                      ? 'bg-[#38bdf8]/15 border-[#38bdf8] text-white'
                      : 'bg-[#181c23] border-[#313846] text-[#cbd5e1] hover:bg-[#222833]'
                  }`}
                >
                  <div className="space-y-0.5">
                    <div className="font-semibold flex items-center gap-2">
                      <span>{opt.title}</span>
                      {opt.badge && (
                        <span className="px-1.5 py-0.5 rounded bg-[#38bdf8]/20 text-[#38bdf8] text-[10px] font-medium">
                          {opt.badge}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#94a3b8] leading-snug">{opt.desc}</div>
                  </div>
                  <span className="font-mono-cad text-[11px] font-semibold text-[#38bdf8] shrink-0">
                    {opt.ext}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {(format === 'svg' || format === 'png') && (
          <div className="flex items-center justify-between p-2 rounded bg-[#181c23] border border-[#2f3643]">
            <span className="text-[#94a3b8]">Export Background Theme</span>
            <div className="flex items-center gap-1">
              {(['dark', 'light'] as const).map((bg) => (
                <button
                  key={bg}
                  type="button"
                  onClick={() => setBackground(bg)}
                  className={`px-2.5 py-1 rounded border capitalize ${
                    background === bg
                      ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8]'
                      : 'bg-[#13161c] border-[#343b48] text-[#94a3b8]'
                  }`}
                >
                  {bg}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="p-2 rounded bg-[#161a21] border border-[#2f3643] flex items-center justify-between gap-2 text-[11px] text-[#94a3b8]">
          <span>
            Need AutoCAD compatibility? Save as <strong className="text-[#e2e8f0]">.DXF</strong> (opens directly in AutoCAD) or convert an existing binary <strong className="text-[#e2e8f0]">.DWG</strong> file.
          </span>
          <button
            type="button"
            onClick={() => {
              onClose();
              onConvertDwgToDxf();
            }}
            className="px-2 py-1 rounded bg-[#2c3442] hover:bg-[#3b4556] text-[#38bdf8] whitespace-nowrap shrink-0"
          >
            .DWG → .DXF
          </button>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded bg-[#2c3340] hover:bg-[#374050] text-[#cbd5e1]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-1.5 rounded bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0f172a] font-semibold flex items-center gap-1.5"
          >
            <Download size={14} />
            {format === 'pdf' ? 'Continue to Plot Setup' : `Save as .${format.toUpperCase()}`}
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

export const ToolGuideModal: React.FC<{
  onRunCommand: (cmd: CadCommandId) => void;
  onClose: () => void;
}> = ({ onRunCommand, onClose }) => {
  const [cat, setCat] = useState<'all' | CommandDefinition['category']>('all');
  const [query, setQuery] = useState('');

  const categories: Array<{ id: 'all' | CommandDefinition['category']; label: string }> = [
    { id: 'all', label: `All (${COMMAND_REGISTRY.length})` },
    { id: 'draw', label: 'Draw Toolbar' },
    { id: 'modify', label: 'Modify Toolbar' },
    { id: 'dimension', label: 'Dimension Toolbar' },
    { id: 'view', label: 'View & Measure' },
    { id: 'file', label: 'File & Export' },
    { id: 'manage', label: 'Manage' },
  ];

  const filtered = COMMAND_REGISTRY.filter((cmd) => {
    if (cat !== 'all' && cmd.category !== cat) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      cmd.id.toLowerCase().includes(q) ||
      cmd.label.toLowerCase().includes(q) ||
      cmd.description.toLowerCase().includes(q) ||
      cmd.aliases.some((a) => a.toLowerCase().includes(q)) ||
      cmd.steps.some((s) => s.toLowerCase().includes(q))
    );
  });

  return (
    <ModalShell title="Toolbar & Command Usage Guide" onClose={onClose} width="max-w-3xl">
      <div className="space-y-3 text-xs">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search size={13} className="absolute left-2.5 top-2 text-[#64748b]" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search any tool, shortcut (L, M, DLI, DI, SS...), or step..."
              className="w-full bg-[#13161c] border border-[#343b48] rounded pl-8 pr-3 py-1.5 text-white placeholder-[#64748b] focus:outline-none focus:border-[#38bdf8]"
            />
          </div>
          <div className="flex flex-wrap gap-1">
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCat(c.id)}
                className={`px-2 py-1 rounded border text-[11px] transition-colors ${
                  cat === c.id
                    ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8] font-medium'
                    : 'bg-[#181c23] border-[#313846] text-[#94a3b8] hover:text-white'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <div className="max-h-[58vh] overflow-y-auto cad-scroll grid grid-cols-1 md:grid-cols-2 gap-2 pr-1">
          {filtered.map((cmd) => (
            <div
              key={cmd.id}
              className="bg-[#181c23] border border-[#2f3643] rounded p-2.5 flex flex-col justify-between gap-2"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 rounded bg-[#222834] border border-[#363e4d] flex items-center justify-center shrink-0">
                      <CadToolIcon command={cmd.id} size={16} />
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate">{cmd.label}</div>
                      <div className="text-[10px] font-mono-cad text-[#38bdf8] truncate">
                        {cmd.id} · Shortcuts: {cmd.aliases.join(', ')}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onRunCommand(cmd.id);
                    }}
                    title={`Activate ${cmd.label}`}
                    className="px-2 py-1 rounded bg-[#2a3240] hover:bg-[#38bdf8] text-[#38bdf8] hover:text-[#0f172a] text-[10px] font-semibold flex items-center gap-1 shrink-0 transition-colors"
                  >
                    <Play size={10} />
                    Use
                  </button>
                </div>
                <p className="text-[11px] text-[#cbd5e1] leading-snug">{cmd.description}</p>
                <ol className="list-decimal pl-4 space-y-0.5 text-[11px] text-[#94a3b8] leading-snug">
                  {cmd.steps.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ol>
                {cmd.tip && (
                  <div className="text-[10px] text-[#fde68a] bg-[#f59e0b]/10 border border-[#f59e0b]/25 rounded px-2 py-1">
                    Tip: {cmd.tip}
                  </div>
                )}
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="col-span-full py-8 text-center text-[#64748b]">
              No commands match "{query}".
            </div>
          )}
        </div>
      </div>
    </ModalShell>
  );
};

export const AboutModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <ModalShell title="About CAD MASTER" onClose={onClose} width="max-w-md">
    <div className="space-y-3 text-xs text-[#cbd5e1]">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded bg-[#141820] border border-[#38bdf8]/40 flex items-center justify-center">
          <Layers size={20} className="text-[#38bdf8]" />
        </div>
        <div>
          <div className="text-sm font-bold text-white">CAD MASTER</div>
          <div className="text-[11px] text-[#94a3b8]">
            Professional Cross-Platform 2D CAD Design & Drafting Software
          </div>
        </div>
      </div>
      <p className="text-[#94a3b8] leading-relaxed">
        Engineered with a shared precision 2D computational geometry core supporting Windows Desktop (Electron), Android Phone & Tablet (Capacitor), and Web. Features full OSNAP precision snapping, associative dimensions, layer management, block definitions, ASCII DXF interoperability, and Vector PDF plotting.
      </p>
    </div>
  </ModalShell>
);

const ModalShell: React.FC<{
  title: string;
  onClose: () => void;
  width?: string;
  children: React.ReactNode;
}> = ({ title, onClose, width = 'max-w-lg', children }) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-3"
    onClick={onClose}
  >
    <div
      className={`w-full ${width} bg-[#22262f] border border-[#3d4554] rounded-md shadow-2xl overflow-hidden`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between px-3.5 py-2 bg-[#181b22] border-b border-[#333a47]">
        <span className="text-xs font-semibold text-[#e2e8f0]">{title}</span>
        <button
          onClick={onClose}
          className="p-1 rounded text-[#94a3b8] hover:text-white hover:bg-[#2c3340]"
        >
          <X size={14} />
        </button>
      </div>
      <div className="p-4">{children}</div>
    </div>
  </div>
);

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <label className="block space-y-1">
    <span className="text-[11px] text-[#94a3b8] block">{label}</span>
    {children}
  </label>
);
