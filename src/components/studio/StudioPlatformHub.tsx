import React, { useEffect, useMemo, useState } from 'react';
import {
  CmdFileIcon,
  LandXmlFileIcon,
  PdfFileIcon,
} from './StudioFileIcons';
import {
  CmCloseIcon,
  CmCorridorIcon,
  CmLayersIcon,
  CmPlotIcon,
  CmPlusIcon,
  CmRailIcon,
  CmSparkIcon,
  CmTrashIcon,
} from './StudioIcons';
import {
  analyzeDrawingInWorker,
  isComputeWorkerSupported,
  runScaleBenchmarkInWorker,
} from '../../engine/computeClient';
import { isWebGL2Supported } from '../../engine/webgl2Renderer';
import {
  idbDeleteRevision,
  idbGetStorageUsage,
  idbListRevisions,
  idbSaveDocument,
  idbSaveRevision,
  type StorageUsageSummary,
  type StoredRevisionRecord,
} from '../../engine/indexedDbStorage';
import {
  generateCmdPreviewSvg,
  serializeCmdBinaryV2,
} from '../../engine/cmdFormat';
import {
  CRS_PRESETS,
  crsToWgs84,
  exportEntitiesToGeoJson,
  importGeoJsonToEntities,
  wgs84ToCrs,
  type CrsPresetId,
} from '../../engine/crsProjection';
import {
  buildTsScCsStEntity,
  generateClothoidSpiral,
} from '../../engine/spiralTransitions';
import {
  exportDocumentToLandXml,
  importLandXml,
} from '../../engine/landXmlExchange';
import {
  buildBatchSheetManifest,
  generateBatchPlotBookHtml,
} from '../../engine/batchPlotBook';
import {
  buildDiffOverlayEntities,
  buildDiffRevisionClouds,
  compareDrawings,
  formatDiffReportCsv,
  formatDiffReportJson,
  type DrawingDiffReport,
} from '../../engine/drawingDiff';
import { importFromDxf, parseNativeDocument } from '../../engine/dxf';
import {
  loadCommandMacros,
  loadCustomShortcuts,
  saveCommandMacros,
  saveCustomShortcuts,
  type CommandMacroEntry,
  type CustomShortcutEntry,
} from '../../engine/macroShortcuts';
import { triggerBrowserDownload } from '../../engine/localFile';
import type { CadCommandId } from '../../engine/commands';
import type { CadEntity, DrawingDocument } from '../../engine/types';

export type PlatformHubTab =
  | 'performance'
  | 'storage'
  | 'crs'
  | 'spiral'
  | 'exchange'
  | 'diff'
  | 'macros';

interface StudioPlatformHubProps {
  open: boolean;
  initialTab?: PlatformHubTab;
  onClose: () => void;
  doc: DrawingDocument;
  onUpdateDocument: (updater: (prev: DrawingDocument) => DrawingDocument, pushHistory?: boolean) => void;
  onExecuteCommand: (cmd: CadCommandId) => void;
  onStatusToast: (msg: string) => void;
  onZoomToEntity?: (entity: CadEntity) => void;
  deltaStats: { undoDepth: number; redoDepth: number; storedEntityPatches: number };
}

const TABS: Array<{ id: PlatformHubTab; label: string }> = [
  { id: 'performance', label: 'Performance' },
  { id: 'storage', label: 'Storage & .cmd v2' },
  { id: 'crs', label: 'CRS & GeoJSON' },
  { id: 'spiral', label: 'Spirals & Cant' },
  { id: 'exchange', label: 'LandXML & Plot Book' },
  { id: 'diff', label: 'Revisions & Diff' },
  { id: 'macros', label: 'Shortcuts & Macros' },
];

export const StudioPlatformHub: React.FC<StudioPlatformHubProps> = ({
  open,
  initialTab = 'performance',
  onClose,
  doc,
  onUpdateDocument,
  onExecuteCommand,
  onStatusToast,
  onZoomToEntity,
  deltaStats,
}) => {
  const [tab, setTab] = useState<PlatformHubTab>(initialTab);
  const [scanResult, setScanResult] = useState<{
    entityCount: number;
    segmentCount: number;
    duplicateLineCount: number;
    durationMs: number;
    ranInWorker: boolean;
  } | null>(null);
  const [benchResult, setBenchResult] = useState<{
    segments: number;
    buildMs: number;
    cullMs: number;
    visibleCount: number;
    ranInWorker: boolean;
  } | null>(null);

  const [usage, setUsage] = useState<StorageUsageSummary | null>(null);
  const [cmdStats, setCmdStats] = useState<{ rawBytes: number; compressedBytes: number; ratio: number; compressed: boolean } | null>(null);

  const [crsId, setCrsId] = useState<CrsPresetId>('EPSG:32646');
  const [latInput, setLatInput] = useState('23.8103');
  const [lonInput, setLonInput] = useState('90.4125');

  const [radiusM, setRadiusM] = useState(400);
  const [spiralLenM, setSpiralLenM] = useState(80);
  const [speedKmh, setSpeedKmh] = useState(110);
  const [cantMm, setCantMm] = useState(110);
  const [turnDir, setTurnDir] = useState<'left' | 'right'>('right');

  const [revisions, setRevisions] = useState<StoredRevisionRecord[]>([]);
  const [revLabel, setRevLabel] = useState('');
  const [diffReport, setDiffReport] = useState<DrawingDiffReport | null>(null);
  const [diffFilter, setDiffFilter] = useState<'all' | 'added' | 'removed' | 'modified'>('all');
  const [diffIndex, setDiffIndex] = useState(0);

  const [shortcuts, setShortcuts] = useState<CustomShortcutEntry[]>(() => loadCustomShortcuts());
  const [macros, setMacros] = useState<CommandMacroEntry[]>(() => loadCommandMacros());
  const [newMacroName, setNewMacroName] = useState('');
  const [newMacroSteps, setNewMacroSteps] = useState('OVERKILL, ZOOM_EXTENTS');

  const webgl2Available = useMemo(() => isWebGL2Supported(), []);
  const workerAvailable = useMemo(() => isComputeWorkerSupported(), []);
  const previewSvg = useMemo(() => (open ? generateCmdPreviewSvg(doc, 220, 130) : ''), [open, doc]);
  const spiralSummary = useMemo(
    () =>
      generateClothoidSpiral({
        radiusM,
        spiralLengthM: spiralLenM,
        designSpeedKmh: speedKmh,
        appliedCantMm: cantMm,
        turnDirection: turnDir,
      }),
    [radiusM, spiralLenM, speedKmh, cantMm, turnDir]
  );
  const sheetManifest = useMemo(() => buildBatchSheetManifest(doc), [doc]);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      void idbGetStorageUsage().then(setUsage);
      void idbListRevisions(doc.metadata?.filename || 'Drawing1.dwg').then(setRevisions);
    }
  }, [open, initialTab, doc.metadata?.filename]);

  if (!open) return null;

  const convertedEN = wgs84ToCrs(Number(latInput) || 0, Number(lonInput) || 0, crsId);
  const roundtripLL = crsToWgs84(convertedEN.easting, convertedEN.northing, crsId);

  const handleSaveIdb = async () => {
    const res = await idbSaveDocument(doc.metadata?.filename || 'Drawing1.dwg', doc, previewSvg);
    setUsage(await idbGetStorageUsage());
    onStatusToast(`Saved to ${res.backend === 'indexeddb' ? 'IndexedDB' : 'local memory'} (${(res.byteEstimate / 1024).toFixed(1)} KB).`);
  };

  const handleDownloadCmdV2 = async () => {
    const res = await serializeCmdBinaryV2(doc, { includeThumbnail: true });
    setCmdStats(res);
    const outName = (doc.metadata?.filename || 'Drawing1').replace(/\.[^.]+$/, '') + '.cmd';
    const copy = new Uint8Array(res.bytes.byteLength);
    copy.set(res.bytes);
    triggerBrowserDownload(new Blob([copy.buffer], { type: res.mimeType }), outName);
    const pct = Math.max(0, Math.round((1 - res.ratio) * 100));
    onStatusToast(`Exported compressed ${outName} (${pct}% smaller).`);
  };

  const handleInsertSpiral = () => {
    const { entity } = buildTsScCsStEntity({
      radiusM,
      spiralLengthM: spiralLenM,
      designSpeedKmh: speedKmh,
      appliedCantMm: cantMm,
      turnDirection: turnDir,
      layerId: doc.activeLayerId,
    });
    onUpdateDocument((prev) => ({ ...prev, entities: [...prev.entities, entity] }), true);
    onStatusToast(`Inserted TS-SC-CS-ST spiral curve (R=${radiusM}m, Ls=${spiralLenM}m).`);
  };

  const handleExportLandXml = () => {
    const xml = exportDocumentToLandXml(doc);
    const outName = (doc.metadata?.filename || 'Project').replace(/\.[^.]+$/, '') + '.xml';
    triggerBrowserDownload(new Blob([xml], { type: 'application/xml' }), outName);
    onStatusToast(`Exported LandXML 1.2 (${outName}).`);
  };

  const handleImportLandXml = async (file: File) => {
    const text = await file.text();
    const res = importLandXml(text);
    onUpdateDocument(
      (prev) => ({
        ...prev,
        cogoPoints: [...(prev.cogoPoints || []), ...res.cogoPoints],
        civilAlignments: [...(prev.civilAlignments || []), ...res.alignments],
      }),
      true
    );
    onStatusToast(`Imported ${res.cogoPoints.length} COGO points & ${res.alignments.length} alignments from LandXML.`);
  };

  const handleDownloadBatchPlotBook = () => {
    const html = generateBatchPlotBookHtml(doc);
    const outName = (doc.metadata?.filename || 'SheetSet').replace(/\.[^.]+$/, '') + '_PlotBook.html';
    triggerBrowserDownload(new Blob([html], { type: 'text/html;charset=utf-8' }), outName);
    onStatusToast(`Generated multi-page Plot Book (${sheetManifest.length} sheet(s)).`);
  };

  const handleSaveRevision = async () => {
    const key = doc.metadata?.filename || 'Drawing1.dwg';
    await idbSaveRevision(key, revLabel || `Rev ${revisions.length + 1}`, doc);
    setRevLabel('');
    setRevisions(await idbListRevisions(key));
    setUsage(await idbGetStorageUsage());
    onStatusToast('Saved revision snapshot to IndexedDB.');
  };

  const handleCompareRevision = (rev: StoredRevisionRecord) => {
    const report = compareDrawings(rev.doc, doc);
    setDiffReport(report);
    setDiffIndex(0);
    setDiffFilter('all');
    onStatusToast(report.summary);
  };

  const handleApplyDiffOverlay = () => {
    if (!diffReport) return;
    const overlays = buildDiffOverlayEntities(diffReport, 'DIFF-COMPARE');
    onUpdateDocument((prev) => {
      const hasLayer = prev.layers.some((l) => l.id === 'DIFF-COMPARE');
      const layers = hasLayer
        ? prev.layers
        : [
            ...prev.layers,
            {
              id: 'DIFF-COMPARE',
              name: 'DIFF-COMPARE',
              color: '#f59e0b',
              linetype: 'Continuous' as const,
              lineweight: 0.35,
              transparency: 0,
              visible: true,
              frozen: false,
              locked: false,
              plot: true,
            },
          ];
      return {
        ...prev,
        layers,
        entities: [...prev.entities.filter((e) => e.layerId !== 'DIFF-COMPARE'), ...overlays],
      };
    }, true);
    onStatusToast(`Added ${overlays.length} diff overlay entities on DIFF-COMPARE layer.`);
  };

  const handleClearDiffOverlay = () => {
    onUpdateDocument(
      (prev) => ({
        ...prev,
        entities: prev.entities.filter((e) => e.layerId !== 'DIFF-COMPARE'),
        layers: prev.layers.filter((l) => l.id !== 'DIFF-COMPARE'),
      }),
      true
    );
    onStatusToast('Cleared DIFF-COMPARE overlay entities.');
  };

  const handleApplyDiffClouds = () => {
    if (!diffReport) return;
    const clouds = buildDiffRevisionClouds(diffReport, 'DIFF-CLOUDS');
    onUpdateDocument((prev) => {
      const hasLayer = prev.layers.some((l) => l.id === 'DIFF-CLOUDS');
      const layers = hasLayer
        ? prev.layers
        : [
            ...prev.layers,
            {
              id: 'DIFF-CLOUDS',
              name: 'DIFF-CLOUDS',
              color: '#10b981',
              linetype: 'Continuous' as const,
              lineweight: 0.35,
              transparency: 0,
              visible: true,
              frozen: false,
              locked: false,
              plot: true,
            },
          ];
      return {
        ...prev,
        layers,
        entities: [...prev.entities.filter((e) => e.layerId !== 'DIFF-CLOUDS'), ...clouds],
      };
    }, true);
    onStatusToast(`Added ${clouds.length} revision cloud(s) on DIFF-CLOUDS layer.`);
  };

  const handleClearDiffClouds = () => {
    onUpdateDocument(
      (prev) => ({
        ...prev,
        entities: prev.entities.filter((e) => e.layerId !== 'DIFF-CLOUDS'),
        layers: prev.layers.filter((l) => l.id !== 'DIFF-CLOUDS'),
      }),
      true
    );
    onStatusToast('Cleared DIFF-CLOUDS revision clouds.');
  };

  const handleExportDiffCsv = () => {
    if (!diffReport) return;
    const base = (doc.metadata?.filename || 'Drawing').replace(/\.[^.]+$/, '');
    triggerBrowserDownload(new Blob([formatDiffReportCsv(diffReport)], { type: 'text/csv;charset=utf-8' }), `${base}_diff.csv`);
    onStatusToast('Exported Drawing Compare CSV report.');
  };

  const handleExportDiffJson = () => {
    if (!diffReport) return;
    const base = (doc.metadata?.filename || 'Drawing').replace(/\.[^.]+$/, '');
    triggerBrowserDownload(new Blob([formatDiffReportJson(diffReport)], { type: 'application/json' }), `${base}_diff.json`);
    onStatusToast('Exported Drawing Compare JSON report.');
  };

  const handleCompareExternalFile = async (file: File) => {
    try {
      const lower = file.name.toLowerCase();
      let baseDoc: DrawingDocument | null = null;
      if (lower.endsWith('.cadmaster') || lower.endsWith('.json') || lower.endsWith('.cmd')) {
        baseDoc = parseNativeDocument(await file.text());
      } else if (lower.endsWith('.dxf')) {
        const rep = importFromDxf(await file.text(), file.name);
        baseDoc = rep.document ?? null;
      } else if (lower.endsWith('.dwg')) {
        const { importFromDwgAsync } = await import('../../engine/dwg');
        const rep = await importFromDwgAsync(await file.arrayBuffer(), file.name);
        baseDoc = rep.document ?? null;
      }
      if (!baseDoc) {
        onStatusToast(`Could not parse "${file.name}" for comparison.`);
        return;
      }
      const report = compareDrawings(baseDoc, doc);
      setDiffReport(report);
      setDiffIndex(0);
      setDiffFilter('all');
      onStatusToast(`Compared vs "${file.name}": ${report.summary}`);
    } catch (err) {
      onStatusToast(`Compare failed: ${err instanceof Error ? err.message : 'invalid file'}`);
    }
  };

  const handleExportGeoJson = () => {
    const geo = exportEntitiesToGeoJson(doc, crsId);
    const outName = (doc.metadata?.filename || 'Drawing').replace(/\.[^.]+$/, '') + '.geojson';
    triggerBrowserDownload(new Blob([geo], { type: 'application/geo+json' }), outName);
    onStatusToast(`Exported GeoJSON (${crsId}).`);
  };

  const handleImportGeoJson = async (file: File) => {
    const text = await file.text();
    const ents = importGeoJsonToEntities(text, doc.activeLayerId, crsId);
    onUpdateDocument((prev) => ({ ...prev, entities: [...prev.entities, ...ents] }), true);
    onStatusToast(`Imported ${ents.length} GeoJSON features into active layer.`);
  };

  return (
    <div
      className="cad-anim-backdrop fixed inset-0 z-[95] bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="cad-anim-window w-full max-w-4xl max-h-[86vh] rounded-2xl cm-surface-solid flex flex-col overflow-hidden text-[var(--cm-text)]">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[var(--cm-border)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[var(--cm-accent-soft)] text-[var(--cm-accent)] flex items-center justify-center">
              <CmSparkIcon size={17} />
            </div>
            <div>
              <h2 className="text-[14px] font-bold leading-tight">CAD MASTER Platform Hub</h2>
              <p className="text-[11px] text-[var(--cm-text-subtle)]">
                High-capacity storage, background workers, WebGL2, CRS/GIS, Clothoid spirals, LandXML 1.2, diff & macros
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Platform Hub"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--cm-text-muted)] hover:bg-[var(--cm-surface-hover)]"
          >
            <CmCloseIcon size={15} />
          </button>
        </div>

        {/* Navigation Strip */}
        <div className="px-4 py-2 border-b border-[var(--cm-border)] bg-[var(--cm-surface-muted)] flex gap-1 overflow-x-auto no-scrollbar shrink-0">
          {TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`h-8 px-3 rounded-lg text-[12px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[var(--cm-surface-solid)] text-[var(--cm-text)] shadow-sm border border-[var(--cm-border)]'
                    : 'text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] border border-transparent'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto cad-scroll p-5 space-y-4 text-[12.5px]">
          {tab === 'performance' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <StatCard label="WebGL2 2D Layer" value={webgl2Available ? 'Ready' : 'Canvas 2D'} sub="Instanced line/poly acceleration" />
                <StatCard label="Compute Worker" value={workerAvailable ? 'Enabled' : 'Main Thread'} sub="Off-thread geometry & stats" />
                <StatCard label="Delta Undo Patches" value={String(deltaStats.storedEntityPatches)} sub={`${deltaStats.undoDepth} undo · ${deltaStats.redoDepth} redo`} />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => setScanResult(await analyzeDrawingInWorker(doc.entities))}
                  className="h-9 px-4 rounded-xl bg-[var(--cm-accent)] hover:bg-[var(--cm-accent-hover)] text-[var(--cm-accent-fg)] font-semibold text-[12px] transition-colors"
                >
                  Analyze Active Drawing in Worker
                </button>
                <button
                  type="button"
                  onClick={async () => setBenchResult(await runScaleBenchmarkInWorker(50000))}
                  className="h-9 px-4 rounded-xl border border-[var(--cm-border-strong)] hover:bg-[var(--cm-surface-hover)] font-medium text-[12px] transition-colors"
                >
                  Run 50k-Segment Benchmark
                </button>
              </div>

              {scanResult && (
                <div className="p-3.5 rounded-xl bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono-cad">
                  <MiniMetric label="Entities" value={scanResult.entityCount.toLocaleString()} />
                  <MiniMetric label="Segments" value={scanResult.segmentCount.toLocaleString()} />
                  <MiniMetric label="Dup. Lines" value={String(scanResult.duplicateLineCount)} />
                  <MiniMetric label="Scan Time" value={`${scanResult.durationMs.toFixed(1)} ms`} />
                </div>
              )}

              {benchResult && (
                <div className="p-3.5 rounded-xl bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono-cad">
                  <MiniMetric label="Tested" value={benchResult.segments.toLocaleString()} />
                  <MiniMetric label="Buffer Build" value={`${benchResult.buildMs.toFixed(1)} ms`} />
                  <MiniMetric label="Viewport Cull" value={`${benchResult.cullMs.toFixed(1)} ms`} />
                  <MiniMetric label="Visible" value={benchResult.visibleCount.toLocaleString()} />
                </div>
              )}
            </div>
          )}

          {tab === 'storage' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <StatCard
                    label="Storage Backend"
                    value={usage?.backend === 'indexeddb' ? 'IndexedDB' : 'Fallback'}
                    sub="High-capacity database"
                  />
                  <StatCard
                    label="Saved Records"
                    value={`${usage?.documentCount ?? 0} docs`}
                    sub={`${usage?.revisionCount ?? 0} revisions`}
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSaveIdb()}
                    className="h-9 px-3.5 rounded-xl bg-[var(--cm-accent)] hover:bg-[var(--cm-accent-hover)] text-[var(--cm-accent-fg)] font-semibold text-[12px] flex items-center gap-2"
                  >
                    <CmLayersIcon size={15} />
                    Save to IndexedDB
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDownloadCmdV2()}
                    className="h-9 px-3.5 rounded-xl border border-[var(--cm-border-strong)] hover:bg-[var(--cm-surface-hover)] font-medium text-[12px] flex items-center gap-2"
                  >
                    <CmdFileIcon size={17} />
                    Export Compressed .cmd v2
                  </button>
                </div>
                {cmdStats && (
                  <div className="p-3 rounded-xl bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] font-mono-cad text-[11.5px] space-y-1">
                    <div>Raw JSON: {(cmdStats.rawBytes / 1024).toFixed(1)} KB</div>
                    <div>CMDZ Compressed: {(cmdStats.compressedBytes / 1024).toFixed(1)} KB</div>
                    <div className="text-[var(--cm-accent)] font-semibold">
                      Saved: {Math.max(0, Math.round((1 - cmdStats.ratio) * 100))}%
                    </div>
                  </div>
                )}
              </div>

              <div className="p-3 rounded-xl bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] flex flex-col items-center justify-center gap-2">
                <div className="text-[11px] font-medium text-[var(--cm-text-subtle)]">Embedded .cmd v2 Vector Thumbnail</div>
                <div
                  className="w-full max-w-[240px] rounded-lg overflow-hidden border border-[var(--cm-border)]"
                  // Safe: previewSvg is generated strictly by our own deterministic generateCmdPreviewSvg()
                  dangerouslySetInnerHTML={{ __html: previewSvg }}
                />
              </div>
            </div>
          )}

          {tab === 'crs' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-[var(--cm-text-muted)]">Coordinate System</span>
                  <select
                    value={crsId}
                    onChange={(e) => setCrsId(e.target.value as CrsPresetId)}
                    className="w-full h-9 px-2.5 rounded-lg bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] text-[12px]"
                  >
                    {CRS_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>{p.label}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-[var(--cm-text-muted)]">Latitude (WGS84)</span>
                  <input
                    type="number"
                    step="0.0001"
                    value={latInput}
                    onChange={(e) => setLatInput(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] font-mono-cad text-[12px]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-[var(--cm-text-muted)]">Longitude (WGS84)</span>
                  <input
                    type="number"
                    step="0.0001"
                    value={lonInput}
                    onChange={(e) => setLonInput(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] font-mono-cad text-[12px]"
                  />
                </label>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono-cad">
                <MiniMetric label="Projected Easting (X)" value={`${convertedEN.easting.toFixed(3)} m`} />
                <MiniMetric label="Projected Northing (Y)" value={`${convertedEN.northing.toFixed(3)} m`} />
                <MiniMetric label="Inverse Check Lat" value={roundtripLL.lat.toFixed(6)} />
                <MiniMetric label="Inverse Check Lon" value={roundtripLL.lon.toFixed(6)} />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleExportGeoJson}
                  className="h-9 px-3.5 rounded-xl bg-[var(--cm-accent)] hover:bg-[var(--cm-accent-hover)] text-[var(--cm-accent-fg)] font-semibold text-[12px] flex items-center gap-2"
                >
                  <CmCorridorIcon size={15} />
                  Export GeoJSON
                </button>
                <label className="h-9 px-3.5 rounded-xl border border-[var(--cm-border-strong)] hover:bg-[var(--cm-surface-hover)] font-medium text-[12px] flex items-center gap-2 cursor-pointer">
                  Import GeoJSON
                  <input
                    type="file"
                    accept=".geojson,.json"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleImportGeoJson(f);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>
          )}

          {tab === 'spiral' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <NumField label="Radius R (m)" value={radiusM} onChange={setRadiusM} />
                <NumField label="Spiral Ls (m)" value={spiralLenM} onChange={setSpiralLenM} />
                <NumField label="Speed (km/h)" value={speedKmh} onChange={setSpeedKmh} />
                <NumField label="Cant (mm)" value={cantMm} onChange={setCantMm} />
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-[var(--cm-text-muted)]">Direction</span>
                  <select
                    value={turnDir}
                    onChange={(e) => setTurnDir(e.target.value as 'left' | 'right')}
                    className="w-full h-9 px-2 rounded-lg bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] text-[12px]"
                  >
                    <option value="right">Right</option>
                    <option value="left">Left</option>
                  </select>
                </label>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono-cad">
                <MiniMetric label="Spiral Angle" value={`${spiralSummary.spiralAngleDeg.toFixed(2)}°`} />
                <MiniMetric label="Shift (p)" value={`${spiralSummary.shiftM.toFixed(3)} m`} />
                <MiniMetric label="Cant Ramp" value={`${spiralSummary.cantRampMmPerM.toFixed(2)} mm/m`} />
                <MiniMetric
                  label="Safety Check"
                  value={spiralSummary.safeCantRamp ? 'PASS' : 'EXCEEDS'}
                  accent={spiralSummary.safeCantRamp}
                />
              </div>

              <button
                type="button"
                onClick={handleInsertSpiral}
                className="h-9 px-4 rounded-xl bg-[var(--cm-accent)] hover:bg-[var(--cm-accent-hover)] text-[var(--cm-accent-fg)] font-semibold text-[12px] flex items-center gap-2"
              >
                <CmRailIcon size={16} />
                Insert TS-SC-CS-ST Spiral onto Canvas
              </button>
            </div>
          )}

          {tab === 'exchange' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] space-y-3">
                <div className="flex items-center gap-2 font-bold text-[13px]">
                  <LandXmlFileIcon size={19} />
                  LandXML 1.2 Round-Trip
                </div>
                <p className="text-[11.5px] text-[var(--cm-text-subtle)]">
                  Export or import COGO points, horizontal alignments, and vertical profiles in standard LandXML 1.2 format.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleExportLandXml}
                    className="h-9 px-3.5 rounded-xl bg-[var(--cm-accent)] hover:bg-[var(--cm-accent-hover)] text-[var(--cm-accent-fg)] font-semibold text-[12px]"
                  >
                    Export LandXML
                  </button>
                  <label className="h-9 px-3.5 rounded-xl border border-[var(--cm-border-strong)] hover:bg-[var(--cm-surface-hover)] font-medium text-[12px] flex items-center cursor-pointer">
                    Import LandXML
                    <input
                      type="file"
                      accept=".xml"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleImportLandXml(f);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] space-y-3">
                <div className="flex items-center gap-2 font-bold text-[13px]">
                  <PdfFileIcon size={19} />
                  Batch Sheet Set ({sheetManifest.length} sheets)
                </div>
                <p className="text-[11.5px] text-[var(--cm-text-subtle)]">
                  Generate a multi-page vector plot book with automatic sheet numbers, scales, dates, and title blocks.
                </p>
                <button
                  type="button"
                  onClick={handleDownloadBatchPlotBook}
                  className="h-9 px-3.5 rounded-xl bg-[var(--cm-accent)] hover:bg-[var(--cm-accent-hover)] text-[var(--cm-accent-fg)] font-semibold text-[12px] flex items-center gap-2"
                >
                  <CmPlotIcon size={15} />
                  Export Batch Plot Book
                </button>
              </div>
            </div>
          )}

          {tab === 'diff' && (
            <div className="space-y-4">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={revLabel}
                  onChange={(e) => setRevLabel(e.target.value)}
                  placeholder="Revision label (e.g. Rev A - Before realignment)..."
                  className="flex-1 h-9 px-3 rounded-xl bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] text-[12px]"
                />
                <button
                  type="button"
                  onClick={() => void handleSaveRevision()}
                  className="h-9 px-4 rounded-xl bg-[var(--cm-accent)] hover:bg-[var(--cm-accent-hover)] text-[var(--cm-accent-fg)] font-semibold text-[12px] whitespace-nowrap"
                >
                  Save Snapshot
                </button>
                <label
                  className="h-9 px-3 rounded-xl border border-[var(--cm-border-strong)] hover:bg-[var(--cm-surface-hover)] text-[12px] font-medium flex items-center whitespace-nowrap cursor-pointer"
                  title="Compare open drawing against a .cadmaster, .dxf, or .dwg file from disk"
                >
                  Compare File…
                  <input
                    type="file"
                    accept=".cadmaster,.json,.dxf,.dwg"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleCompareExternalFile(f);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>

              {diffReport && (() => {
                type DiffEntry =
                  | { kind: 'added'; id: string; type: string; entity: typeof diffReport.added[number] }
                  | { kind: 'removed'; id: string; type: string; entity: typeof diffReport.removed[number] }
                  | { kind: 'modified'; id: string; type: string; before: typeof diffReport.modified[number]['before']; after: typeof diffReport.modified[number]['after'] };
                const entries: DiffEntry[] = [
                  ...(diffFilter === 'all' || diffFilter === 'added'
                    ? diffReport.added.map((e) => ({ kind: 'added' as const, id: e.id, type: e.type, entity: e }))
                    : []),
                  ...(diffFilter === 'all' || diffFilter === 'removed'
                    ? diffReport.removed.map((e) => ({ kind: 'removed' as const, id: e.id, type: e.type, entity: e }))
                    : []),
                  ...(diffFilter === 'all' || diffFilter === 'modified'
                    ? diffReport.modified.map((m) => ({ kind: 'modified' as const, id: m.id, type: m.after.type, before: m.before, after: m.after }))
                    : []),
                ];
                const safeIdx = entries.length > 0 ? Math.min(diffIndex, entries.length - 1) : 0;
                const active = entries[safeIdx];
                const revertEntry = (item: DiffEntry) => {
                  onUpdateDocument((prev) => {
                    if (item.kind === 'added') {
                      return { ...prev, entities: prev.entities.filter((e) => e.id !== item.id) };
                    }
                    if (item.kind === 'removed') {
                      return prev.entities.some((e) => e.id === item.id)
                        ? prev
                        : { ...prev, entities: [...prev.entities, item.entity] };
                    }
                    return {
                      ...prev,
                      entities: prev.entities.map((e) => (e.id === item.id ? item.before : e)),
                    };
                  }, true);
                  onStatusToast(`Reverted ${item.kind} ${item.type.toUpperCase()} (${item.id}).`);
                };
                return (
                  <div className="p-3.5 rounded-xl bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-mono-cad text-[12px]">{diffReport.summary}</div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={handleApplyDiffOverlay}
                          className="h-7 px-2.5 rounded-lg bg-[var(--cm-surface-solid)] border border-[var(--cm-border-strong)] text-[11px] font-semibold hover:bg-[var(--cm-surface-hover)]"
                        >
                          Overlay
                        </button>
                        {doc.entities.some((e) => e.layerId === 'DIFF-COMPARE') && (
                          <button
                            type="button"
                            onClick={handleClearDiffOverlay}
                            className="h-7 px-2.5 rounded-lg bg-[var(--cm-surface-solid)] border border-rose-500/40 text-rose-400 text-[11px] font-semibold hover:bg-[var(--cm-surface-hover)]"
                          >
                            Clear Overlay
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleApplyDiffClouds}
                          className="h-7 px-2.5 rounded-lg bg-[var(--cm-surface-solid)] border border-emerald-500/40 text-emerald-400 text-[11px] font-semibold hover:bg-[var(--cm-surface-hover)]"
                          title="Add scalloped revision clouds around every changed entity"
                        >
                          Add Clouds
                        </button>
                        {doc.entities.some((e) => e.layerId === 'DIFF-CLOUDS') && (
                          <button
                            type="button"
                            onClick={handleClearDiffClouds}
                            className="h-7 px-2.5 rounded-lg bg-[var(--cm-surface-solid)] border border-rose-500/40 text-rose-400 text-[11px] font-semibold hover:bg-[var(--cm-surface-hover)]"
                          >
                            Clear Clouds
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleExportDiffCsv}
                          className="h-7 px-2 rounded-lg bg-[var(--cm-surface-solid)] border border-[var(--cm-border)] text-[10.5px] font-medium hover:bg-[var(--cm-surface-hover)]"
                        >
                          CSV
                        </button>
                        <button
                          type="button"
                          onClick={handleExportDiffJson}
                          className="h-7 px-2 rounded-lg bg-[var(--cm-surface-solid)] border border-[var(--cm-border)] text-[10.5px] font-medium hover:bg-[var(--cm-surface-hover)]"
                        >
                          JSON
                        </button>
                      </div>
                    </div>
                    {(diffReport.layerChanges.added.length > 0 ||
                      diffReport.layerChanges.removed.length > 0 ||
                      diffReport.layerChanges.modified.length > 0 ||
                      diffReport.blockChanges.added.length > 0 ||
                      diffReport.blockChanges.removed.length > 0 ||
                      diffReport.blockChanges.modified.length > 0) && (
                      <div className="flex flex-wrap gap-x-4 gap-y-1 px-2.5 py-1.5 rounded-lg border border-[var(--cm-border)] cm-surface-solid text-[10.5px] font-mono-cad">
                        {(diffReport.layerChanges.added.length > 0 ||
                          diffReport.layerChanges.removed.length > 0 ||
                          diffReport.layerChanges.modified.length > 0) && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[var(--cm-text-subtle)] uppercase">Layers:</span>
                            {diffReport.layerChanges.added.map((n) => (
                              <span key={`la_${n}`} className="text-emerald-400">+{n}</span>
                            ))}
                            {diffReport.layerChanges.removed.map((n) => (
                              <span key={`lr_${n}`} className="text-rose-400">-{n}</span>
                            ))}
                            {diffReport.layerChanges.modified.map((n) => (
                              <span key={`lm_${n}`} className="text-amber-400">~{n}</span>
                            ))}
                          </div>
                        )}
                        {(diffReport.blockChanges.added.length > 0 ||
                          diffReport.blockChanges.removed.length > 0 ||
                          diffReport.blockChanges.modified.length > 0) && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[var(--cm-text-subtle)] uppercase">Blocks:</span>
                            {diffReport.blockChanges.added.map((n) => (
                              <span key={`ba_${n}`} className="text-emerald-400">+{n}</span>
                            ))}
                            {diffReport.blockChanges.removed.map((n) => (
                              <span key={`br_${n}`} className="text-rose-400">-{n}</span>
                            ))}
                            {diffReport.blockChanges.modified.map((n) => (
                              <span key={`bm_${n}`} className="text-amber-400">~{n}</span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        {([
                          { id: 'all', label: `All (${diffReport.added.length + diffReport.removed.length + diffReport.modified.length})` },
                          { id: 'added', label: `Added (${diffReport.added.length})` },
                          { id: 'removed', label: `Removed (${diffReport.removed.length})` },
                          { id: 'modified', label: `Modified (${diffReport.modified.length})` },
                        ] as const).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => {
                              setDiffFilter(f.id);
                              setDiffIndex(0);
                            }}
                            className={`h-6 px-2 rounded border text-[10.5px] ${
                              diffFilter === f.id
                                ? 'border-[var(--cm-cyan)] bg-[var(--cm-accent-soft)] text-[var(--cm-cyan)] font-semibold'
                                : 'border-[var(--cm-border)] cm-surface-solid text-[var(--cm-text-muted)]'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                      {entries.length > 0 && (
                        <div className="flex items-center gap-1.5 text-[10.5px]">
                          <button
                            type="button"
                            onClick={() => setDiffIndex((i) => (i - 1 + entries.length) % entries.length)}
                            className="h-6 px-2 rounded border border-[var(--cm-border)] cm-surface-solid hover:bg-[var(--cm-surface-hover)]"
                          >
                            Prev
                          </button>
                          <span className="font-mono-cad tabular-nums text-[var(--cm-text-muted)]">
                            {safeIdx + 1} / {entries.length}
                          </span>
                          <button
                            type="button"
                            onClick={() => setDiffIndex((i) => (i + 1) % entries.length)}
                            className="h-6 px-2 rounded border border-[var(--cm-border)] cm-surface-solid hover:bg-[var(--cm-surface-hover)]"
                          >
                            Next
                          </button>
                        </div>
                      )}
                    </div>
                    {active && (
                      <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-[var(--cm-border)] cm-surface-solid text-[11px]">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9.5px] font-semibold uppercase ${
                              active.kind === 'added'
                                ? 'bg-emerald-500/20 text-emerald-400'
                                : active.kind === 'removed'
                                  ? 'bg-rose-500/20 text-rose-400'
                                  : 'bg-amber-500/20 text-amber-400'
                            }`}
                          >
                            {active.kind}
                          </span>
                          <span className="font-semibold uppercase">{active.type}</span>
                          <span className="font-mono-cad text-[10px] text-[var(--cm-text-subtle)] truncate">
                            {active.id}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {onZoomToEntity && (
                            <button
                              type="button"
                              onClick={() => {
                                const targetEnt = active.kind === 'modified' ? active.after : active.entity;
                                onZoomToEntity(targetEnt);
                              }}
                              className="h-6 px-2 rounded border border-[var(--cm-cyan)]/50 text-[var(--cm-cyan)] text-[10.5px] hover:bg-[var(--cm-accent-soft)]"
                              title="Pan and zoom canvas to this entity"
                            >
                              Zoom
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => revertEntry(active)}
                            className="h-6 px-2.5 rounded border border-[var(--cm-border)] text-[10.5px] hover:bg-[var(--cm-surface-hover)]"
                          >
                            Revert
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="space-y-1.5">
                {revisions.length === 0 ? (
                  <div className="py-6 text-center text-[12px] text-[var(--cm-text-subtle)]">
                    No saved revisions yet. Save a snapshot above to track changes and compare drawings.
                  </div>
                ) : (
                  revisions.map((rev) => (
                    <div
                      key={rev.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-surface-muted)]"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[12px] truncate">{rev.label}</div>
                        <div className="text-[10.5px] text-[var(--cm-text-subtle)] font-mono-cad">
                          {rev.entityCount} entities · {new Date(rev.createdAt).toLocaleString()}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCompareRevision(rev)}
                          className="h-7 px-2.5 rounded-lg bg-[var(--cm-accent-soft)] text-[var(--cm-accent)] text-[11px] font-semibold"
                        >
                          Compare
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await idbDeleteRevision(rev.id);
                            setRevisions(await idbListRevisions(doc.metadata?.filename || 'Drawing1.dwg'));
                          }}
                          className="w-7 h-7 flex items-center justify-center rounded-lg text-[var(--cm-danger)] hover:bg-[var(--cm-surface-hover)]"
                          title="Delete revision"
                        >
                          <CmTrashIcon size={13} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'macros' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <h3 className="font-bold text-[12.5px]">Custom Keyboard Shortcuts</h3>
                <div className="space-y-1.5 max-h-60 overflow-y-auto cad-scroll pr-1">
                  {shortcuts.map((sc, idx) => (
                    <div
                      key={sc.actionId}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--cm-surface-muted)] border border-[var(--cm-border)]"
                    >
                      <span className="text-[12px] truncate">{sc.label}</span>
                      <input
                        type="text"
                        value={sc.shortcut}
                        onChange={(e) => {
                          const next = shortcuts.map((item, i) =>
                            i === idx ? { ...item, shortcut: e.target.value } : item
                          );
                          setShortcuts(next);
                          saveCustomShortcuts(next);
                        }}
                        className="w-20 h-7 px-2 rounded-md bg-[var(--cm-surface-solid)] border border-[var(--cm-border)] font-mono-cad text-[11px] text-center"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="font-bold text-[12.5px]">Command Macros</h3>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newMacroName}
                    onChange={(e) => setNewMacroName(e.target.value)}
                    placeholder="Macro name..."
                    className="flex-1 h-8 px-2.5 rounded-lg bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] text-[11.5px]"
                  />
                  <input
                    type="text"
                    value={newMacroSteps}
                    onChange={(e) => setNewMacroSteps(e.target.value)}
                    placeholder="CMD1, CMD2"
                    className="flex-1 h-8 px-2.5 rounded-lg bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] font-mono-cad text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const name = newMacroName.trim();
                      const steps = newMacroSteps.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);
                      if (!name || steps.length === 0) return;
                      const next = [
                        { id: `m_${Date.now().toString(36)}`, name, steps, createdAt: new Date().toISOString() },
                        ...macros,
                      ];
                      setMacros(next);
                      saveCommandMacros(next);
                      setNewMacroName('');
                    }}
                    className="w-8 h-8 rounded-lg bg-[var(--cm-accent)] text-[var(--cm-accent-fg)] flex items-center justify-center shrink-0"
                  >
                    <CmPlusIcon size={14} />
                  </button>
                </div>

                <div className="space-y-1.5">
                  {macros.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--cm-surface-muted)] border border-[var(--cm-border)]"
                    >
                      <div className="min-w-0">
                        <div className="text-[12px] font-semibold truncate">{m.name}</div>
                        <div className="text-[10.5px] font-mono-cad text-[var(--cm-text-subtle)] truncate">
                          {m.steps.join(' → ')}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          for (const step of m.steps) {
                            onExecuteCommand(step as CadCommandId);
                          }
                          onStatusToast(`Ran macro "${m.name}".`);
                        }}
                        className="h-7 px-2.5 rounded-lg bg-[var(--cm-accent-soft)] text-[var(--cm-accent)] text-[11px] font-semibold shrink-0"
                      >
                        Run
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const StatCard: React.FC<{ label: string; value: string; sub: string }> = ({ label, value, sub }) => (
  <div className="p-3.5 rounded-xl bg-[var(--cm-surface-muted)] border border-[var(--cm-border)]">
    <div className="text-[11px] text-[var(--cm-text-subtle)]">{label}</div>
    <div className="font-mono-cad text-[17px] font-bold mt-0.5 tabular-nums">{value}</div>
    <div className="text-[10.5px] text-[var(--cm-text-muted)] mt-0.5">{sub}</div>
  </div>
);

const MiniMetric: React.FC<{ label: string; value: string; accent?: boolean }> = ({ label, value, accent }) => (
  <div>
    <div className="text-[10px] text-[var(--cm-text-subtle)]">{label}</div>
    <div className={`text-[13px] font-semibold tabular-nums ${accent ? 'text-[var(--cm-accent)]' : ''}`}>{value}</div>
  </div>
);

const NumField: React.FC<{ label: string; value: number; onChange: (n: number) => void }> = ({ label, value, onChange }) => (
  <label className="space-y-1">
    <span className="text-[11px] font-medium text-[var(--cm-text-muted)]">{label}</span>
    <input
      type="number"
      value={value}
      onChange={(e) => onChange(Number(e.target.value) || 0)}
      className="w-full h-9 px-2.5 rounded-lg bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] font-mono-cad text-[12px]"
    />
  </label>
);
