import React, { useEffect, useState } from 'react';
import {
  Cloud,
  CloudDownload,
  CloudUpload,
  FileDown,
  Hash,
  LogIn,
  LogOut,
  Plus,
  Printer,
  RefreshCw,
  Shapes,
  Spline,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { UniversalWindow } from './UniversalWindow';
import type {
  CadEntity,
  DrawingDocument,
  PolylineEntity,
  SplineEntity,
} from '../engine/types';
import {
  applyPeditToEntity,
  applySplineditToEntity,
  autoNumberSelectedTexts,
  buildPolarArrayEntities,
} from '../engine/advancedDrafting';
import { exportPublishPackagePdfAsync } from '../engine/exportClient';
import { saveLocalFileWithPicker } from '../engine/localFile';
import {
  deleteCloudProject,
  getCloudProjectById,
  listAccessibleCloudProjects,
  normalizeSharedEmails,
  CloudRevisionConflictError,
  saveDrawingToCloud,
  signInWithGooglePopup,
  signOutFirebase,
  subscribeToFirebaseAuth,
  updateCloudCollaborators,
  type CloudCadProjectRecord,
} from '../engine/firebaseClient';
import {
  enqueueSyncJob,
  flushSyncQueue,
  listPendingSyncJobs,
  removeSyncJob,
  type SyncJobRecord,
} from '../engine/syncQueue';
import { useCloudSaveConflict } from '../hooks/useCloudSaveConflict';

/* ============================================================================
 * 1. BATCH PUBLISH MULTI-SHEET PDF MODAL (PUBLISH)
 * ========================================================================== */
export const PublishModal: React.FC<{
  doc: DrawingDocument;
  onNotify: (msg: string, kind?: 'success' | 'error') => void;
  onClose: () => void;
}> = ({ doc, onNotify, onClose }) => {
  const [selectedLayoutIds, setSelectedLayoutIds] = useState<string[]>(() =>
    doc.layouts.map((l) => l.id)
  );
  const [colorMode, setColorMode] = useState<'color' | 'monochrome'>('color');
  const [includePlotStamp, setIncludePlotStamp] = useState(true);
  const [publishing, setPublishing] = useState(false);

  const toggleLayout = (id: string) => {
    setSelectedLayoutIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handlePublish = async () => {
    if (selectedLayoutIds.length === 0) {
      onNotify('Select at least one sheet/layout to publish.', 'error');
      return;
    }
    setPublishing(true);
    try {
      const { bytes: pdfBytes } = await exportPublishPackagePdfAsync(doc, {
        layoutIds: selectedLayoutIds,
        colorMode,
        includePlotStamp,
      });
      const baseName = doc.metadata.filename.replace(/\.(dwg|dxf|cadmaster|json)$/i, '');
      const res = await saveLocalFileWithPicker(
        `${baseName}_Package.pdf`,
        'pdf',
        () => ({ bytes: pdfBytes, mimeType: 'application/pdf' })
      );
      if (res.status === 'saved' || res.status === 'downloaded') {
        onNotify(
          `Published ${selectedLayoutIds.length} sheet(s) to multi-page Vector PDF (${res.fileName}).`,
          'success'
        );
        onClose();
      }
    } catch (err) {
      onNotify(
        `Publish failed: ${err instanceof Error ? err.message : String(err)}`,
        'error'
      );
    } finally {
      setPublishing(false);
    }
  };

  return (
    <UniversalWindow
      title="Batch Publish Multi-Sheet PDF (PUBLISH)"
      subtitle="Compile Model Space & Paper Space layouts into one engineering vector PDF package"
      width="max-w-lg"
      onClose={onClose}
      bodyClassName="p-3.5 text-xs space-y-3"
    >
      <div className="space-y-1.5 max-h-64 overflow-y-auto cad-scroll border border-[#1b3456] rounded bg-[#071120] p-2">
        {doc.layouts.map((lay) => {
          const checked = selectedLayoutIds.includes(lay.id);
          return (
            <label
              key={lay.id}
              className="flex items-center justify-between gap-2 px-2 py-1.5 rounded bg-[#081323] hover:bg-[#0a1728] cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleLayout(lay.id)}
                />
                <span className="font-medium text-white">{lay.name}</span>
              </span>
              <span className="text-[10.5px] font-mono-cad text-[#94a3b8]">
                {lay.isModel
                  ? 'Model Space (Extents)'
                  : `${lay.pageSetup?.paperSize || lay.paperSize || 'A3'} · ${lay.pageSetup?.orientation || lay.orientation || 'landscape'} (${lay.viewports.length} VP)`}
              </span>
            </label>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded bg-[#071120] border border-[#1b3456] px-2.5 py-2">
        <div className="flex items-center gap-2">
          <span className="text-[#94a3b8]">Plot Color:</span>
          <select
            value={colorMode}
            onChange={(e) => setColorMode(e.target.value as 'color' | 'monochrome')}
            className="bg-[#071120] border border-[#1b3456] rounded px-2 py-0.5 text-white"
          >
            <option value="color">Full CAD Color</option>
            <option value="monochrome">Monochrome (Black/White)</option>
          </select>
        </div>
        <label className="flex items-center gap-1.5 cursor-pointer text-[#cbd5e1]">
          <input
            type="checkbox"
            checked={includePlotStamp}
            onChange={(e) => setIncludePlotStamp(e.target.checked)}
          />
          <span>Include Plot Stamp</span>
        </label>
      </div>

      <div className="flex items-center justify-between pt-1">
        <span className="text-[#94a3b8] tabular-nums">
          {selectedLayoutIds.length} of {doc.layouts.length} sheets selected
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded bg-[#132844] text-[#cbd5e1]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={publishing}
            onClick={() => void handlePublish()}
            className="px-4 py-1.5 rounded bg-[#38bdf8] text-[#0b1018] font-semibold flex items-center gap-1.5 disabled:opacity-50"
          >
            <Printer size={13} /> {publishing ? 'Publishing...' : 'Publish Package PDF...'}
          </button>
        </div>
      </div>
    </UniversalWindow>
  );
};

/* ============================================================================
 * 2. GEOMETRIC TOLERANCE / GD&T FEATURE CONTROL FRAME BUILDER (TOLERANCE)
 * ========================================================================== */
const GDT_SYMBOLS: Array<{ sym: string; label: string }> = [
  { sym: '⌖', label: 'Position' },
  { sym: '⊥', label: 'Perpendicularity' },
  { sym: '∥', label: 'Parallelism' },
  { sym: '◎', label: 'Concentricity' },
  { sym: '▱', label: 'Flatness' },
  { sym: '○', label: 'Circularity' },
  { sym: '⌭', label: 'Cylindricity' },
  { sym: '∠', label: 'Angularity' },
  { sym: '⌓', label: 'Profile Surface' },
  { sym: '↗', label: 'Circular Runout' },
  { sym: '⌰', label: 'Total Runout' },
];

export type GdtFrameRow = {
  characteristic: string;
  diameterSymbol: boolean;
  toleranceValue: string;
  materialCondition: '' | 'M' | 'L';
  datum1: string;
  datum2: string;
  datum3: string;
};

export const ToleranceModal: React.FC<{
  onConfirmPlacement: (frames: GdtFrameRow[]) => void;
  onClose: () => void;
}> = ({ onConfirmPlacement, onClose }) => {
  const [rows, setRows] = useState<GdtFrameRow[]>([
    {
      characteristic: '⌖',
      diameterSymbol: true,
      toleranceValue: '0.05',
      materialCondition: 'M',
      datum1: 'A',
      datum2: 'B',
      datum3: 'C',
    },
  ]);

  return (
    <UniversalWindow
      title="Geometric Tolerance / GD&T Frame (TOLERANCE)"
      subtitle="Build ANSI Y14.5 / ISO 1101 Feature Control Frames and click canvas to place"
      width="max-w-3xl"
      onClose={onClose}
      bodyClassName="p-3.5 text-xs space-y-3"
    >
      <div className="space-y-2 max-h-64 overflow-y-auto cad-scroll">
        {rows.map((r, idx) => (
          <div
            key={idx}
            className="grid grid-cols-[1.2fr_auto_1fr_auto_0.7fr_0.7fr_0.7fr_auto] gap-1.5 items-center bg-[#071120] border border-[#1b3456] rounded p-2"
          >
            <select
              value={r.characteristic}
              onChange={(e) =>
                setRows((prev) =>
                  prev.map((row, i) => (i === idx ? { ...row, characteristic: e.target.value } : row))
                )
              }
              className="bg-[#071120] border border-[#1b3456] rounded px-1.5 py-1 text-white"
            >
              {GDT_SYMBOLS.map((s) => (
                <option key={s.sym} value={s.sym}>
                  {s.sym} {s.label}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-1 text-[#cbd5e1] px-1">
              <input
                type="checkbox"
                checked={r.diameterSymbol}
                onChange={(e) =>
                  setRows((prev) =>
                    prev.map((row, i) => (i === idx ? { ...row, diameterSymbol: e.target.checked } : row))
                  )
                }
              />
              <span>⌀</span>
            </label>
            <input
              type="text"
              placeholder="0.05"
              value={r.toleranceValue}
              onChange={(e) =>
                setRows((prev) =>
                  prev.map((row, i) => (i === idx ? { ...row, toleranceValue: e.target.value } : row))
                )
              }
              className="bg-[#071120] border border-[#1b3456] rounded px-2 py-1 font-mono-cad text-white"
            />
            <select
              value={r.materialCondition}
              onChange={(e) =>
                setRows((prev) =>
                  prev.map((row, i) =>
                    i === idx ? { ...row, materialCondition: e.target.value as '' | 'M' | 'L' } : row
                  )
                )
              }
              className="bg-[#071120] border border-[#1b3456] rounded px-1.5 py-1 text-white"
            >
              <option value="">RFS</option>
              <option value="M">Ⓜ MMC</option>
              <option value="L">Ⓛ LMC</option>
            </select>
            <input
              type="text"
              placeholder="Datum 1"
              value={r.datum1}
              onChange={(e) =>
                setRows((prev) =>
                  prev.map((row, i) => (i === idx ? { ...row, datum1: e.target.value.toUpperCase() } : row))
                )
              }
              className="bg-[#071120] border border-[#1b3456] rounded px-1.5 py-1 font-mono-cad text-center"
            />
            <input
              type="text"
              placeholder="Datum 2"
              value={r.datum2}
              onChange={(e) =>
                setRows((prev) =>
                  prev.map((row, i) => (i === idx ? { ...row, datum2: e.target.value.toUpperCase() } : row))
                )
              }
              className="bg-[#071120] border border-[#1b3456] rounded px-1.5 py-1 font-mono-cad text-center"
            />
            <input
              type="text"
              placeholder="Datum 3"
              value={r.datum3}
              onChange={(e) =>
                setRows((prev) =>
                  prev.map((row, i) => (i === idx ? { ...row, datum3: e.target.value.toUpperCase() } : row))
                )
              }
              className="bg-[#071120] border border-[#1b3456] rounded px-1.5 py-1 font-mono-cad text-center"
            />
            {rows.length > 1 ? (
              <button
                type="button"
                onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
                className="p-1 rounded text-[#fca5a5] hover:bg-[#3a1f28]"
              >
                <Trash2 size={12} />
              </button>
            ) : (
              <span className="w-5" />
            )}
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() =>
            setRows((prev) => [
              ...prev,
              {
                characteristic: '⊥',
                diameterSymbol: false,
                toleranceValue: '0.02',
                materialCondition: '',
                datum1: 'A',
                datum2: '',
                datum3: '',
              },
            ])
          }
          className="px-2.5 py-1 rounded bg-[#0a1728] hover:bg-[#132844] border border-[#1b3456] text-[#7dd3fc] flex items-center gap-1"
        >
          <Plus size={12} /> Add Tolerance Tier
        </button>
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded bg-[#132844] text-[#cbd5e1]">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirmPlacement(rows)}
            className="px-4 py-1.5 rounded bg-[#38bdf8] text-[#0b1018] font-semibold"
          >
            Place Frame on Canvas
          </button>
        </div>
      </div>
    </UniversalWindow>
  );
};

/* ============================================================================
 * 3. AUTO-NUMBER TEXT (TCOUNT) MODAL
 * ========================================================================== */
interface TCountModalConfig {
  start: number;
  increment: number;
  sortBy: 'x' | 'y' | 'selection';
  placement: 'prefix' | 'suffix' | 'overwrite';
  separator: string;
}

export const TCountModal: React.FC<{
  doc: DrawingDocument;
  selectedIds: Set<string>;
  onUpdateSpaceEntities: (updater: (entities: CadEntity[]) => CadEntity[], recordUndo?: boolean) => void;
  onNotify: (msg: string, kind?: 'success' | 'error') => void;
  onClose: () => void;
}> = ({ doc, selectedIds, onUpdateSpaceEntities, onNotify, onClose }) => {
  const [cfg, setCfg] = useState<TCountModalConfig>({
    start: 1,
    increment: 1,
    sortBy: 'y',
    placement: 'prefix',
    separator: '. ',
  });

  const textCount = doc.entities.filter(
    (e) =>
      (e.type === 'text' || e.type === 'mtext') &&
      (selectedIds.size === 0 || selectedIds.has(e.id))
  ).length;

  const handleApply = () => {
    if (textCount === 0) {
      onNotify('No Text or MText objects found in selection.', 'error');
      return;
    }
    const targetSet =
      selectedIds.size > 0
        ? selectedIds
        : new Set(
            doc.entities
              .filter((e) => e.type === 'text' || e.type === 'mtext')
              .map((e) => e.id)
          );
    onUpdateSpaceEntities(
      (ents) => autoNumberSelectedTexts(ents, targetSet, cfg).entities,
      true
    );
    onNotify(`Sequentially numbered ${textCount} text object(s).`, 'success');
    onClose();
  };

  return (
    <UniversalWindow
      title="Auto-Number Text (TCOUNT)"
      subtitle="Sequentially prefix, suffix, or overwrite selected Text / MText labels"
      width="max-w-md"
      onClose={onClose}
      bodyClassName="p-3.5 text-xs space-y-3"
    >
      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1">
          <span className="text-[#94a3b8]">Start Number</span>
          <input
            type="number"
            value={cfg.start}
            onChange={(e) => setCfg({ ...cfg, start: Number(e.target.value) || 0 })}
            className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1 font-mono-cad"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[#94a3b8]">Increment Step</span>
          <input
            type="number"
            value={cfg.increment}
            onChange={(e) => setCfg({ ...cfg, increment: Number(e.target.value) || 1 })}
            className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1 font-mono-cad"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[#94a3b8]">Sort Direction</span>
          <select
            value={cfg.sortBy}
            onChange={(e) => setCfg({ ...cfg, sortBy: e.target.value as TCountModalConfig['sortBy'] })}
            className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1 text-white"
          >
            <option value="y">Top → Bottom (Y Descending)</option>
            <option value="x">Left → Right (X Ascending)</option>
            <option value="selection">Drawing Order</option>
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-[#94a3b8]">Placement</span>
          <select
            value={cfg.placement}
            onChange={(e) => setCfg({ ...cfg, placement: e.target.value as TCountModalConfig['placement'] })}
            className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1 text-white"
          >
            <option value="prefix">Prefix Before Text</option>
            <option value="suffix">Suffix After Text</option>
            <option value="overwrite">Replace Existing Text</option>
          </select>
        </label>
        <label className="space-y-1 col-span-2">
          <span className="text-[#94a3b8]">Separator Text</span>
          <input
            type="text"
            value={cfg.separator}
            placeholder="e.g. .  or  - "
            onChange={(e) => setCfg({ ...cfg, separator: e.target.value })}
            className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1"
          />
        </label>
      </div>
      <div className="flex items-center justify-between pt-1">
        <span className="text-[#94a3b8]">Target labels: {textCount}</span>
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded bg-[#132844] text-[#cbd5e1]">
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="px-4 py-1.5 rounded bg-[#38bdf8] text-[#0b1018] font-semibold flex items-center gap-1"
          >
            <Hash size={12} /> Number Text
          </button>
        </div>
      </div>
    </UniversalWindow>
  );
};

/* ============================================================================
 * 4. POLYLINE EDITOR MODAL (PEDIT) & SPLINE EDITOR MODAL (SPLINEDIT)
 * ========================================================================== */
export const PeditModal: React.FC<{
  poly: PolylineEntity;
  onUpdateSpaceEntities: (updater: (entities: CadEntity[]) => CadEntity[], recordUndo?: boolean) => void;
  onNotify: (msg: string, kind?: 'success' | 'error') => void;
  onClose: () => void;
}> = ({ poly, onUpdateSpaceEntities, onNotify, onClose }) => {
  const [widthVal, setWidthVal] = useState<number>(poly.widths?.[0]?.start ?? 10);

  const runOp = (
    op: Parameters<typeof applyPeditToEntity>[1],
    msg: string
  ) => {
    onUpdateSpaceEntities(
      (ents) =>
        ents.map((e) =>
          e.id === poly.id && e.type === 'polyline' ? applyPeditToEntity(e, op) || e : e
        ),
      true
    );
    onNotify(msg, 'success');
  };

  return (
    <UniversalWindow
      title="Edit Polyline (PEDIT)"
      subtitle={`${poly.points.length} vertices · ${poly.closed ? 'Closed' : 'Open'}`}
      width="max-w-md"
      onClose={onClose}
      bodyClassName="p-3.5 text-xs space-y-3"
    >
      <div className="flex items-center gap-2">
        <span className="text-[#94a3b8]">Global Width:</span>
        <input
          type="number"
          min="0"
          step="5"
          value={widthVal}
          onChange={(e) => setWidthVal(Math.max(0, Number(e.target.value) || 0))}
          className="w-24 bg-[#071120] border border-[#1b3456] rounded px-2 py-1 font-mono-cad"
        />
        <button
          type="button"
          onClick={() => runOp({ kind: 'set_width', width: widthVal }, `Set Polyline width to ${widthVal}.`)}
          className="px-3 py-1 rounded bg-[#38bdf8] text-[#0b1018] font-semibold"
        >
          Apply Width
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => runOp({ kind: 'toggle_close' }, poly.closed ? 'Opened polyline.' : 'Closed polyline.')}
          className="px-3 py-1.5 rounded bg-[#0a1728] hover:bg-[#132844] border border-[#1b3456] text-white"
        >
          {poly.closed ? 'Open Boundary' : 'Close Boundary'}
        </button>
        <button
          type="button"
          onClick={() => runOp({ kind: 'reverse' }, 'Reversed polyline vertex order.')}
          className="px-3 py-1.5 rounded bg-[#0a1728] hover:bg-[#132844] border border-[#1b3456] text-white"
        >
          Reverse Direction
        </button>
        <button
          type="button"
          onClick={() => runOp({ kind: 'spline_smooth' }, 'Smoothed polyline with curve fit vertices.')}
          className="px-3 py-1.5 rounded bg-[#0a1728] hover:bg-[#132844] border border-[#1b3456] text-[#7dd3fc]"
        >
          Spline Curve Fit
        </button>
        <button
          type="button"
          onClick={() => runOp({ kind: 'decurve' }, 'Decurved polyline bulges.')}
          className="px-3 py-1.5 rounded bg-[#0a1728] hover:bg-[#132844] border border-[#1b3456] text-[#cbd5e1]"
        >
          Decurve Segments
        </button>
      </div>
      <div className="flex justify-end">
        <button type="button" onClick={onClose} className="px-4 py-1.5 rounded bg-[#132844] text-white">
          Done
        </button>
      </div>
    </UniversalWindow>
  );
};

export const SplineditModal: React.FC<{
  spline: SplineEntity;
  onUpdateSpaceEntities: (updater: (entities: CadEntity[]) => CadEntity[], recordUndo?: boolean) => void;
  onNotify: (msg: string, kind?: 'success' | 'error') => void;
  onClose: () => void;
}> = ({ spline, onUpdateSpaceEntities, onNotify, onClose }) => {
  const runOp = (
    op: Parameters<typeof applySplineditToEntity>[1],
    msg: string
  ) => {
    onUpdateSpaceEntities(
      (ents) => ents.map((e) => (e.id === spline.id && e.type === 'spline' ? applySplineditToEntity(e, op) : e)),
      true
    );
    onNotify(msg, 'success');
  };

  return (
    <UniversalWindow
      title="Edit Spline (SPLINEDIT)"
      subtitle={`${spline.controlPoints.length} vertices · Mode: ${spline.useFitPoints ? 'Fit Points' : 'Control Vertices (CV)'}`}
      width="max-w-md"
      onClose={onClose}
      bodyClassName="p-3.5 text-xs space-y-3"
    >
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => runOp({ kind: 'toggle_fit_cv' }, 'Toggled Fit Points / Control Vertices method.')}
          className="px-3 py-1.5 rounded bg-[#0a1728] hover:bg-[#132844] border border-[#1b3456] text-[#7dd3fc] flex items-center justify-center gap-1.5"
        >
          <Spline size={12} /> Switch Fit / CV Mode
        </button>
        <button
          type="button"
          onClick={() => runOp({ kind: 'toggle_close' }, spline.closed ? 'Opened spline.' : 'Closed spline.')}
          className="px-3 py-1.5 rounded bg-[#0a1728] hover:bg-[#132844] border border-[#1b3456] text-white"
        >
          {spline.closed ? 'Open Spline' : 'Close Spline'}
        </button>
        <button
          type="button"
          onClick={() => runOp({ kind: 'reverse' }, 'Reversed spline direction.')}
          className="px-3 py-1.5 rounded bg-[#0a1728] hover:bg-[#132844] border border-[#1b3456] text-white"
        >
          Reverse Spline
        </button>
        <button
          type="button"
          onClick={() => runOp({ kind: 'refine' }, 'Refined spline by inserting control midpoints.')}
          className="px-3 py-1.5 rounded bg-[#0a1728] hover:bg-[#132844] border border-[#1b3456] text-[#34d399]"
        >
          Refine (Insert Midpoints)
        </button>
      </div>
      <div className="flex justify-end">
        <button type="button" onClick={onClose} className="px-4 py-1.5 rounded bg-[#132844] text-white">
          Done
        </button>
      </div>
    </UniversalWindow>
  );
};

/* ============================================================================
 * 5. POLAR / PATH ARRAY OPTIONS MODAL
 * ========================================================================== */
export const PolarArrayModal: React.FC<{
  center: { x: number; y: number };
  sourceEntities: CadEntity[];
  onAppendEntities: (entities: CadEntity[]) => void;
  onNotify: (msg: string, kind?: 'success' | 'error') => void;
  onClose: () => void;
}> = ({ center, sourceEntities, onAppendEntities, onNotify, onClose }) => {
  const [count, setCount] = useState(6);
  const [fillAngleDeg, setFillAngleDeg] = useState(360);
  const [rotateItems, setRotateItems] = useState(true);

  const handleApply = () => {
    const copies = buildPolarArrayEntities(
      sourceEntities,
      center,
      count,
      fillAngleDeg,
      rotateItems
    );
    if (copies.length > 0) {
      onAppendEntities(copies);
      onNotify(`Created ${copies.length} polar array object(s) around (${center.x.toFixed(1)}, ${center.y.toFixed(1)}).`, 'success');
    }
    onClose();
  };

  return (
    <UniversalWindow
      title="Polar Array (ARRAYPOLAR)"
      subtitle={`Distribute ${sourceEntities.length} selected object(s) around center (${center.x.toFixed(1)}, ${center.y.toFixed(1)})`}
      width="max-w-sm"
      onClose={onClose}
      bodyClassName="p-3.5 text-xs space-y-3"
    >
      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1">
          <span className="text-[#94a3b8]">Total Items</span>
          <input
            type="number"
            min="2"
            max="360"
            value={count}
            onChange={(e) => setCount(Math.max(2, Number(e.target.value) || 6))}
            className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1 font-mono-cad"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[#94a3b8]">Fill Angle (°)</span>
          <input
            type="number"
            value={fillAngleDeg}
            onChange={(e) => setFillAngleDeg(Number(e.target.value) || 360)}
            className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1 font-mono-cad"
          />
        </label>
      </div>
      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          checked={rotateItems}
          onChange={(e) => setRotateItems(e.target.checked)}
        />
        <span>Rotate Items As They Are Copied</span>
      </label>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className="px-3 py-1.5 rounded bg-[#132844] text-[#cbd5e1]">
          Cancel
        </button>
        <button
          type="button"
          onClick={handleApply}
          className="px-4 py-1.5 rounded bg-[#38bdf8] text-[#0b1018] font-semibold flex items-center gap-1"
        >
          <Shapes size={12} /> Create Polar Array
        </button>
      </div>
    </UniversalWindow>
  );
};

/* ============================================================================
 * 6. FIREBASE CLOUD SYNC & TEAM SHARING MODAL (CLOUDSYNC)
 * ========================================================================== */
const TEAM_LEAD_EMAIL = 'info.mosaddaqur@gmail.com';

export const CloudCollabModal: React.FC<{
  doc: DrawingDocument;
  onLoadCloudDoc?: (doc: DrawingDocument) => void;
  onNotify?: (msg: string, kind?: 'success' | 'error') => void;
  onClose: () => void;
}> = ({ doc, onLoadCloudDoc, onNotify, onClose }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [projects, setProjects] = useState<CloudCadProjectRecord[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [saveName, setSaveName] = useState(doc.metadata.filename || 'Drawing1.dwg');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [newCollabEmail, setNewCollabEmail] = useState('');
  const [draftSharedEmails, setDraftSharedEmails] = useState<string[]>([]);
  const [pendingJobs, setPendingJobs] = useState<SyncJobRecord[]>(() => listPendingSyncJobs());
  const {
    activeConflict: conflictReport,
    checkRevision,
    clearConflict: clearConflictReport,
  } = useCloudSaveConflict();
  const [conflictMeta, setConflictMeta] = useState<{
    target: CloudCadProjectRecord;
    remote: CloudCadProjectRecord;
  } | null>(null);
  const activeConflict =
    conflictReport && conflictMeta
      ? { report: conflictReport, target: conflictMeta.target, remote: conflictMeta.remote }
      : null;
  const clearConflict = () => {
    clearConflictReport();
    setConflictMeta(null);
  };

  const loadProjects = async (activeUser: User) => {
    setLoadingList(true);
    setErrorMsg(null);
    try {
      const list = await listAccessibleCloudProjects(activeUser);
      setProjects(list);
      if (list.length > 0 && !list.some((p) => p.projectId === selectedProjectId)) {
        setSelectedProjectId(list[0].projectId);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to fetch cloud drawings.';
      setErrorMsg(msg);
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    const unsub = subscribeToFirebaseAuth((nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void loadProjects(nextUser);
      } else {
        setProjects([]);
      }
    });
    return unsub;
  }, []);

  const selectedProject = projects.find((p) => p.projectId === selectedProjectId) || null;

  const handleSignIn = async () => {
    setBusyAction('auth');
    setErrorMsg(null);
    try {
      await signInWithGooglePopup();
      onNotify?.('Signed in to CAD MASTER Cloud.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      setErrorMsg(msg);
      onNotify?.(msg, 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSignOut = async () => {
    setBusyAction('auth');
    try {
      await signOutFirebase();
      setProjects([]);
      setSelectedProjectId('');
      onNotify?.('Signed out from CAD MASTER Cloud.', 'success');
    } finally {
      setBusyAction(null);
    }
  };

  const handleFlushQueue = async (activeUser?: User | null) => {
    const u = activeUser ?? user;
    if (!u) return;
    setBusyAction('flush_queue');
    try {
      const res = await flushSyncQueue(
        async (job) => {
          const target = projects.find((p) => p.projectId === job.docKey);
          const updated = await saveDrawingToCloud(doc, u, {
            existingProject: target,
            nameOverride: job.filename,
          });
          setProjects((prev) =>
            prev.some((p) => p.projectId === updated.projectId)
              ? prev.map((p) => (p.projectId === updated.projectId ? updated : p))
              : [updated, ...prev]
          );
          return { ok: true, remoteRevision: updated.revision };
        },
        async (docKey) => {
          const remote = await getCloudProjectById(docKey, u.uid);
          return remote?.revision ?? 0;
        }
      );
      setPendingJobs(listPendingSyncJobs());
      if (res.conflicts.length > 0) {
        const c = res.conflicts[0];
        const target = projects.find((p) => p.projectId === c.docKey);
        const remote = await getCloudProjectById(c.docKey, u.uid);
        if (target && remote) {
          checkRevision({
            docKey: c.docKey,
            filename: c.filename,
            baseRevision: c.baseRevision,
            localRevision: c.localRevision,
            remoteRevision: remote.revision,
          });
          setConflictMeta({ target, remote });
        }
        onNotify?.(`${res.conflicts.length} sync conflict(s) detected. Review to continue.`, 'error');
      } else if (res.synced.length > 0) {
        onNotify?.(`Flushed ${res.synced.length} queued cloud sync job(s).`, 'success');
      } else if (res.failed.length > 0) {
        onNotify?.(res.failed[0].error, 'error');
      }
    } finally {
      setBusyAction(null);
    }
  };

  useEffect(() => {
    const onOnline = () => {
      if (user && listPendingSyncJobs().length > 0) {
        void handleFlushQueue(user);
      }
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [user, projects]);

  const isOfflineError = (err: unknown) => {
    const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
    return (
      (typeof navigator !== 'undefined' && navigator.onLine === false) ||
      msg.includes('offline') ||
      msg.includes('network') ||
      msg.includes('unavailable') ||
      msg.includes('failed to fetch')
    );
  };

  const handleSaveNew = async () => {
    if (!user) return;
    setBusyAction('save_new');
    setErrorMsg(null);
    try {
      const saved = await saveDrawingToCloud(doc, user, {
        nameOverride: saveName,
        sharedEmails: draftSharedEmails,
      });
      setProjects((prev) => [saved, ...prev]);
      setSelectedProjectId(saved.projectId);
      onNotify?.(`Saved "${saved.name}" (Rev ${saved.revision}) to Firestore Cloud.`, 'success');
    } catch (err) {
      if (isOfflineError(err)) {
        const queued = enqueueSyncJob({
          docKey: `new_${(saveName || doc.metadata.filename || 'Drawing').trim()}`,
          filename: saveName || doc.metadata.filename || 'Drawing1.dwg',
          baseRevision: 0,
          localRevision: 1,
        });
        setPendingJobs(queued);
        onNotify?.('Offline detected — queued drawing save for automatic retry.', 'error');
      } else {
        const msg = err instanceof Error ? err.message : 'Cloud save failed.';
        setErrorMsg(msg);
        onNotify?.(msg, 'error');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleOverwriteProject = async (target: CloudCadProjectRecord, forceKeepLocal = false) => {
    if (!user) return;
    setBusyAction(`overwrite_${target.projectId}`);
    setErrorMsg(null);
    try {
      if (!forceKeepLocal) {
        const remote = await getCloudProjectById(target.projectId, user.uid);
        if (remote) {
          const report = checkRevision({
            docKey: target.projectId,
            filename: target.name,
            baseRevision: target.revision,
            localRevision: target.revision + 1,
            remoteRevision: remote.revision,
          });
          if (report.hasConflict) {
            setConflictMeta({ target, remote });
            onNotify?.(
              `Revision conflict on "${target.name}" (local base Rev ${target.revision}, cloud Rev ${remote.revision}).`,
              'error'
            );
            return;
          }
        }
      }
      const baseTarget =
        forceKeepLocal && activeConflict?.target.projectId === target.projectId
          ? activeConflict.remote
          : target;
      const updated = await saveDrawingToCloud(doc, user, {
        existingProject: baseTarget,
        nameOverride: saveName.trim() || baseTarget.name,
        expectedRevision: baseTarget.revision,
        forceOverwrite: forceKeepLocal,
      });
      removeSyncJob(target.projectId);
      setPendingJobs(listPendingSyncJobs());
      clearConflict();
      setProjects((prev) => prev.map((p) => (p.projectId === updated.projectId ? updated : p)));
      onNotify?.(`Synced "${updated.name}" to Rev ${updated.revision}.`, 'success');
    } catch (err) {
      if (err instanceof CloudRevisionConflictError) {
        const latest = await getCloudProjectById(target.projectId, user.uid).catch(() => null);
        if (latest) {
          checkRevision({
            docKey: target.projectId,
            filename: target.name,
            baseRevision: err.expectedRevision,
            localRevision: err.expectedRevision + 1,
            remoteRevision: latest.revision,
          });
          setConflictMeta({ target, remote: latest });
        }
        onNotify?.(err.message, 'error');
        return;
      }
      if (isOfflineError(err)) {
        const queued = enqueueSyncJob({
          docKey: target.projectId,
          filename: saveName.trim() || target.name,
          baseRevision: target.revision,
          localRevision: target.revision + 1,
        });
        setPendingJobs(queued);
        onNotify?.(`Offline — queued "${target.name}" for sync when back online.`, 'error');
      } else {
        const msg = err instanceof Error ? err.message : 'Cloud sync update failed.';
        setErrorMsg(msg);
        onNotify?.(msg, 'error');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleLoadProject = async (target: CloudCadProjectRecord) => {
    if (!onLoadCloudDoc) return;
    let docToLoad = target.doc;
    if (target.storageMode === 'chunked' && target.doc.entities.length === 0 && target.entityCount > 0 && user) {
      setBusyAction(`load_${target.projectId}`);
      setErrorMsg(null);
      try {
        const hydrated = await getCloudProjectById(target.projectId, user.uid);
        if (hydrated) docToLoad = hydrated.doc;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to load chunked cloud drawing.';
        setErrorMsg(msg);
        onNotify?.(msg, 'error');
        setBusyAction(null);
        return;
      } finally {
        setBusyAction(null);
      }
    }
    onLoadCloudDoc(docToLoad);
    onNotify?.(`Loaded "${target.name}" (Rev ${target.revision}) from Cloud.`, 'success');
    onClose();
  };

  const handleAddCollaboratorToSelected = async (emailRaw: string) => {
    const clean = emailRaw.trim().toLowerCase();
    if (!clean || !clean.includes('@')) return;
    if (!selectedProject) {
      setDraftSharedEmails((prev) => normalizeSharedEmails([...prev, clean], user?.email));
      setNewCollabEmail('');
      return;
    }
    if (!selectedProject.isOwner) {
      onNotify?.('Only the project owner can edit collaborator permissions.', 'error');
      return;
    }
    setBusyAction(`share_${selectedProject.projectId}`);
    setErrorMsg(null);
    try {
      const nextShared = await updateCloudCollaborators(
        selectedProject.projectId,
        selectedProject.ownerEmail,
        [...selectedProject.sharedEmails, clean]
      );
      setProjects((prev) =>
        prev.map((p) => (p.projectId === selectedProject.projectId ? { ...p, sharedEmails: nextShared } : p))
      );
      setNewCollabEmail('');
      onNotify?.(`Shared "${selectedProject.name}" with ${clean}.`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to share drawing.';
      setErrorMsg(msg);
      onNotify?.(msg, 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRemoveCollaborator = async (email: string) => {
    if (!selectedProject) {
      setDraftSharedEmails((prev) => prev.filter((e) => e !== email));
      return;
    }
    if (!selectedProject.isOwner) return;
    setBusyAction(`share_${selectedProject.projectId}`);
    try {
      const nextShared = await updateCloudCollaborators(
        selectedProject.projectId,
        selectedProject.ownerEmail,
        selectedProject.sharedEmails.filter((e) => e !== email)
      );
      setProjects((prev) =>
        prev.map((p) => (p.projectId === selectedProject.projectId ? { ...p, sharedEmails: nextShared } : p))
      );
      onNotify?.(`Removed ${email} from collaborators.`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update collaborators.';
      setErrorMsg(msg);
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteProject = async (target: CloudCadProjectRecord) => {
    if (!target.isOwner) return;
    setBusyAction(`delete_${target.projectId}`);
    setErrorMsg(null);
    try {
      await deleteCloudProject(target.projectId);
      setProjects((prev) => {
        const remaining = prev.filter((p) => p.projectId !== target.projectId);
        if (selectedProjectId === target.projectId) {
          setSelectedProjectId(remaining[0]?.projectId || '');
        }
        return remaining;
      });
      onNotify?.(`Deleted "${target.name}" from Cloud.`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete project.';
      setErrorMsg(msg);
      onNotify?.(msg, 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const activeCollaborators = selectedProject ? selectedProject.sharedEmails : draftSharedEmails;

  return (
    <UniversalWindow
      title="Cloud Sync & Team Collaboration (CLOUDSYNC)"
      subtitle={`Active Drawing: ${doc.metadata.filename} • ${doc.entities.length} entities (${doc.settings.units})`}
      width="max-w-3xl"
      onClose={onClose}
      bodyClassName="p-3.5 text-xs space-y-3"
    >
      {/* Account Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 p-2.5 rounded bg-[#081323] border border-[#1b3456]">
        <div className="flex items-center gap-2.5 min-w-0">
          <Cloud size={20} className="text-[#38bdf8] shrink-0" />
          {user ? (
            <div className="min-w-0">
              <div className="font-semibold text-white truncate">
                {user.displayName || 'CAD Engineer'}{' '}
                <span className="text-[10.5px] font-normal text-[#38bdf8]">
                  ({user.email})
                </span>
              </div>
              <div className="text-[10.5px] text-[#94a3b8]">
                Connected to Cloud Firestore • Drawings persist across desktop, web & Android
              </div>
            </div>
          ) : (
            <div>
              <div className="font-semibold text-white">
                {authReady ? 'Sign in to Sync & Share CAD Drawings' : 'Checking cloud session...'}
              </div>
              <div className="text-[10.5px] text-[#94a3b8]">
                Authenticate with Google to upload drawings, restore revisions, and collaborate by email.
              </div>
            </div>
          )}
        </div>
        {user ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={loadingList}
              onClick={() => void loadProjects(user)}
              className="px-2.5 py-1 rounded bg-[#0e2036] hover:bg-[#132844] border border-[#1b3456] text-[#cbd5e1] flex items-center gap-1"
            >
              <RefreshCw size={12} className={loadingList ? 'animate-spin' : ''} /> Refresh
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleSignOut()}
              className="px-2.5 py-1 rounded bg-[#2a1c22] hover:bg-[#3b252f] border border-[#7f1d1d]/60 text-[#fca5a5] flex items-center gap-1"
            >
              <LogOut size={12} /> Sign Out
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={!authReady || busyAction === 'auth'}
            onClick={() => void handleSignIn()}
            className="px-3.5 py-1.5 rounded bg-[#38bdf8] hover:bg-[#0ea5e9] text-[#0b1018] font-semibold flex items-center gap-1.5"
          >
            <LogIn size={13} /> Sign in with Google
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="px-3 py-2 rounded bg-[#2b151a] border border-[#b91c1c]/60 text-[#fecaca] text-[11px] break-words">
          {errorMsg}
        </div>
      )}

      {pendingJobs.length > 0 && (
        <div className="px-3 py-2 rounded bg-[#1b2434] border border-[#f59e0b]/50 text-[#fde68a] text-[11px] flex flex-wrap items-center justify-between gap-2">
          <span>
            {pendingJobs.length} offline sync job{pendingJobs.length === 1 ? '' : 's'} queued — will retry automatically when online.
          </span>
          <div className="flex items-center gap-1.5">
            {user && (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleFlushQueue(user)}
                className="px-2 py-0.5 rounded bg-[#f59e0b] text-[#0b1018] font-semibold hover:bg-[#fbbf24]"
              >
                Retry Now
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                pendingJobs.forEach((j) => removeSyncJob(j.docKey));
                setPendingJobs([]);
              }}
              className="px-2 py-0.5 rounded border border-[#f59e0b]/40 text-[#fde68a] hover:bg-[#2a3346]"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {activeConflict && (
        <div
          role="alert"
          aria-label="Revision conflict detected"
          className="px-3 py-2.5 rounded bg-[#2b1d12] border border-[#f97316]/70 text-[#fed7aa] text-[11px] space-y-2"
        >
          <div className="font-semibold">
            Revision Conflict: “{activeConflict.report.filename}” changed remotely
          </div>
          <div className="grid grid-cols-2 gap-2 text-[10px] font-mono-cad">
            <div className="px-2 py-1 rounded bg-[#1c130c] border border-[#f97316]/30">
              <div className="text-[#fdba74] font-semibold">Local Copy</div>
              <div>Base Rev {activeConflict.report.baseRevision} → {doc.entities.length} entities</div>
            </div>
            <div className="px-2 py-1 rounded bg-[#0c1a2b] border border-[#38bdf8]/35">
              <div className="text-[#7dd3fc] font-semibold">Cloud Copy</div>
              <div>Rev {activeConflict.report.remoteRevision} → {activeConflict.remote.entityCount ?? '?'} entities</div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleOverwriteProject(activeConflict.target, true)}
              className="px-2.5 py-1 rounded bg-[#f97316] text-[#0b1018] font-semibold hover:bg-[#fb923c]"
            >
              Keep Local (Rev {activeConflict.report.remoteRevision + 1})
            </button>
            <button
              type="button"
              onClick={() => {
                handleLoadProject(activeConflict.remote);
                removeSyncJob(activeConflict.target.projectId);
                setPendingJobs(listPendingSyncJobs());
                clearConflict();
              }}
              className="px-2.5 py-1 rounded bg-[#0e2036] border border-[#38bdf8]/50 text-[#bae6fd] hover:bg-[#132844]"
            >
              Load Cloud (Rev {activeConflict.report.remoteRevision})
            </button>
            <button
              type="button"
              disabled={busyAction !== null || !user}
              onClick={async () => {
                if (!user) return;
                setBusyAction('save_conflict_copy');
                try {
                  const baseTitle = activeConflict.report.filename.replace(/\.[^.]+$/, '');
                  const copyName = `${baseTitle}_LocalCopy_${new Date().toISOString().slice(11, 16).replace(':', '')}.dwg`;
                  const saved = await saveDrawingToCloud(doc, user, {
                    nameOverride: copyName,
                    sharedEmails: draftSharedEmails,
                  });
                  setProjects((prev) => [saved, ...prev]);
                  setSelectedProjectId(saved.projectId);
                  removeSyncJob(activeConflict.target.projectId);
                  setPendingJobs(listPendingSyncJobs());
                  clearConflict();
                  onNotify?.(`Saved local version as "${saved.name}".`, 'success');
                } catch (err) {
                  onNotify?.(err instanceof Error ? err.message : 'Save copy failed.', 'error');
                } finally {
                  setBusyAction(null);
                }
              }}
              className="px-2.5 py-1 rounded bg-[#14532d]/80 border border-[#22c55e]/50 text-[#bbf7d0] hover:bg-[#166534]"
            >
              Save as Copy
            </button>
            <button
              type="button"
              onClick={clearConflict}
              className="px-2 py-1 rounded border border-[#94a3b8]/40 text-[#cbd5e1]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {user && (
        <div className="grid grid-cols-1 md:grid-cols-[1.2fr_1fr] gap-3">
          {/* Left: Cloud Projects List + Save New */}
          <div className="space-y-2.5">
            <div className="p-2.5 rounded bg-[#081323] border border-[#1b3456] space-y-2">
              <div className="text-[11px] font-semibold text-[#94a3b8]">Save Active Drawing to Cloud</div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  placeholder="Project / Drawing Name"
                  className="flex-1 min-w-0 bg-[#071120] border border-[#1b3456] rounded px-2 py-1 text-white"
                />
                <button
                  type="button"
                  disabled={busyAction !== null || !saveName.trim()}
                  onClick={() => void handleSaveNew()}
                  className="px-3 py-1 rounded bg-[#38bdf8] text-[#0b1018] font-semibold flex items-center gap-1 shrink-0 disabled:opacity-50"
                >
                  <CloudUpload size={13} /> Save New
                </button>
              </div>
            </div>

            <div className="rounded bg-[#081323] border border-[#1b3456] overflow-hidden">
              <div className="px-2.5 py-1.5 bg-[#0a1728] border-b border-[#1b3456] flex items-center justify-between text-[11px] font-semibold text-[#94a3b8]">
                <span>My & Shared Cloud Drawings ({projects.length})</span>
              </div>
              <div className="max-h-60 overflow-y-auto cad-scroll divide-y divide-[#1b3456]">
                {loadingList ? (
                  <div className="p-5 text-center text-[#94a3b8]">Loading cloud drawings...</div>
                ) : projects.length === 0 ? (
                  <div className="p-5 text-center text-[#64748b]">
                    No cloud drawings found yet. Click &ldquo;Save New&rdquo; above to upload your current workspace.
                  </div>
                ) : (
                  projects.map((p) => {
                    const active = p.projectId === selectedProjectId;
                    return (
                      <div
                        key={p.projectId}
                        onClick={() => setSelectedProjectId(p.projectId)}
                        className={`px-2.5 py-2 cursor-pointer space-y-1.5 transition-colors ${
                          active ? 'bg-[#0e2036]' : 'hover:bg-[#0a1728]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-semibold text-white truncate">
                              {p.name}{' '}
                              <span className="text-[10px] font-mono-cad text-[#38bdf8]">Rev {p.revision}</span>
                            </div>
                            <div className="text-[10px] text-[#94a3b8] truncate">
                              {p.entityCount} entities • {p.units} • {p.isOwner ? 'Owner' : `Shared by ${p.ownerEmail}`}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => handleLoadProject(p)}
                              title="Load into active CAD workspace"
                              className="px-2 py-1 rounded bg-[#0f2936] hover:bg-[#163d51] border border-[#0284c7]/60 text-[#7dd3fc] text-[10.5px] flex items-center gap-1"
                            >
                              <CloudDownload size={11} /> Load
                            </button>
                            <button
                              type="button"
                              disabled={busyAction !== null}
                              onClick={() => void handleOverwriteProject(p)}
                              title="Overwrite with current open drawing"
                              className="px-2 py-1 rounded bg-[#0e2036] hover:bg-[#132844] border border-[#16a34a]/50 text-[#86efac] text-[10.5px] flex items-center gap-1"
                            >
                              <CloudUpload size={11} /> Sync
                            </button>
                            {p.isOwner && (
                              <button
                                type="button"
                                disabled={busyAction !== null}
                                onClick={() => void handleDeleteProject(p)}
                                title="Delete cloud drawing"
                                className="p-1 rounded bg-[#2a1c22] hover:bg-[#3f222b] text-[#fca5a5]"
                              >
                                <Trash2 size={11} />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Right: Collaborator Sharing */}
          <div className="p-2.5 rounded bg-[#081323] border border-[#1b3456] flex flex-col justify-between gap-2.5">
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 font-semibold text-white">
                <Users size={13} className="text-[#38bdf8]" />
                <span>
                  {selectedProject
                    ? `Collaborators: ${selectedProject.name}`
                    : 'Pre-Share New Cloud Save'}
                </span>
              </div>
              <p className="text-[10.5px] text-[#94a3b8]">
                Granted engineers can open and sync drawing revisions directly inside CAD MASTER.
              </p>

              <div className="flex gap-1">
                <input
                  type="email"
                  value={newCollabEmail}
                  onChange={(e) => setNewCollabEmail(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleAddCollaboratorToSelected(newCollabEmail);
                    }
                  }}
                  placeholder="colleague@company.com"
                  className="flex-1 min-w-0 bg-[#071120] border border-[#1b3456] rounded px-2 py-1 text-white"
                />
                <button
                  type="button"
                  disabled={busyAction !== null || !newCollabEmail.includes('@')}
                  onClick={() => void handleAddCollaboratorToSelected(newCollabEmail)}
                  className="px-2.5 py-1 rounded bg-[#38bdf8] text-[#0b1018] font-semibold flex items-center gap-1 disabled:opacity-50"
                >
                  <UserPlus size={12} /> Share
                </button>
              </div>

              {user.email?.toLowerCase() !== TEAM_LEAD_EMAIL &&
                !activeCollaborators.includes(TEAM_LEAD_EMAIL) && (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleAddCollaboratorToSelected(TEAM_LEAD_EMAIL)}
                    className="w-full text-left px-2 py-1 rounded bg-[#0a1728] hover:bg-[#0e2036] border border-[#2d3e57] text-[10.5px] text-[#7dd3fc] flex items-center justify-between"
                  >
                    <span>+ Quick-add Lead Engineer ({TEAM_LEAD_EMAIL})</span>
                    <Plus size={11} />
                  </button>
                )}

              <div className="space-y-1 max-h-36 overflow-y-auto cad-scroll pt-1">
                {activeCollaborators.length === 0 ? (
                  <div className="text-[10.5px] text-[#64748b] italic">
                    Private drawing — only you{selectedProject && !selectedProject.isOwner ? ` & owner` : ''} have access.
                  </div>
                ) : (
                  activeCollaborators.map((email) => (
                    <div
                      key={email}
                      className="px-2 py-1 rounded bg-[#071120] border border-[#1b3456] flex items-center justify-between gap-2 text-[11px]"
                    >
                      <span className="truncate text-[#e2e8f0]">{email}</span>
                      {(!selectedProject || selectedProject.isOwner) && (
                        <button
                          type="button"
                          onClick={() => void handleRemoveCollaborator(email)}
                          className="text-[#fca5a5] hover:text-white text-[10px]"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            {selectedProject && (
              <div className="pt-2 border-t border-[#1b3456] text-[10px] text-[#64748b]">
                Last synced: {new Date(selectedProject.updatedAtIso).toLocaleString()}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className="px-4 py-1.5 rounded bg-[#132844] hover:bg-[#132844] text-white">
          Close
        </button>
      </div>
    </UniversalWindow>
  );
};
